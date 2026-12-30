"""FastAPI backend for Task-05 Web Scraper (Custom URL + Examples + SQLAlchemy + CSV)."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Literal, Optional

import httpx
from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy import asc, desc, select
from sqlalchemy.orm import Session

from database import CSV_FILE, DB_FILE, get_db, init_db
from models import ProductModel, ScrapeRunModel
from scraper import (
    DEFAULT_URLS,
    products_to_csv_string,
    save_csv_file,
    scrape_url,
    utc_now_iso,
)

init_db()

SortOption = Literal["name_asc", "price_asc", "price_desc", "rating_desc", "newest"]


class ScrapeRequest(BaseModel):
    url: str = Field(..., description="Website URL to scrape (http:// or https://)")
    pages: int = Field(default=1, ge=1, le=5, description="Max pages to follow (1–5)")


app = FastAPI(
    title="E-Commerce Web Scraper API",
    description="Extracts product names, prices, and ratings from any supported website URL into SQLite and CSV.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5177",
        "http://127.0.0.1:5177",
        "http://localhost:8004",
        "http://127.0.0.1:8004",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"


def _serialize_product(p: ProductModel) -> dict[str, Any]:
    return {
        "id": p.id,
        "run_id": p.run_id,
        "name": p.name,
        "price": p.price,
        "price_value": p.price_value,
        "currency": p.currency,
        "rating": p.rating,
        "rating_label": p.rating_label,
        "availability": p.availability,
        "category": p.category,
        "product_url": p.product_url,
        "scraped_at": p.scraped_at,
    }


def _serialize_run(r: ScrapeRunModel) -> dict[str, Any]:
    return {
        "id": r.id,
        "source_url": r.source_url,
        "category": r.category,
        "pages_scraped": r.pages_scraped,
        "products_count": r.products_count,
        "csv_file": r.csv_file,
        "created_at": r.created_at,
    }


def _query_products(
    db: Session,
    search: Optional[str] = None,
    min_rating: int = 0,
    sort: SortOption = "newest",
    run_id: Optional[int] = None,
) -> list[ProductModel]:
    stmt = select(ProductModel)
    if run_id is not None:
        stmt = stmt.where(ProductModel.run_id == run_id)
    if min_rating > 0:
        stmt = stmt.where(ProductModel.rating >= min_rating)

    if sort == "name_asc":
        stmt = stmt.order_by(asc(ProductModel.name))
    elif sort == "price_asc":
        stmt = stmt.order_by(asc(ProductModel.price_value))
    elif sort == "price_desc":
        stmt = stmt.order_by(desc(ProductModel.price_value))
    elif sort == "rating_desc":
        stmt = stmt.order_by(desc(ProductModel.rating), asc(ProductModel.price_value))
    else:
        stmt = stmt.order_by(desc(ProductModel.id))

    rows = list(db.scalars(stmt).all())
    query = (search or "").strip().lower()
    if query:
        rows = [
            r
            for r in rows
            if query in r.name.lower() or query in r.category.lower() or query in r.price.lower()
        ]
    return rows


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "task-5-web-scraper",
        "storage": DB_FILE.name,
        "engine": "SQLite (SQLAlchemy)",
    }


@app.get("/api/examples")
def list_examples() -> dict[str, Any]:
    return {"examples": DEFAULT_URLS}


@app.post("/api/scrape", status_code=status.HTTP_201_CREATED)
def run_scrape(payload: ScrapeRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    try:
        scraped = scrape_url(target_url=payload.url, max_pages=payload.pages)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Could not fetch '{payload.url}': {exc}",
        ) from exc

    if not scraped["products"]:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=(
                "No recognizable product listings were found at that URL. "
                "Try one of the example URLs or a page containing product cards with prices."
            ),
        )

    run = ScrapeRunModel(
        source_url=scraped["source_url"],
        category=scraped["category"],
        pages_scraped=scraped["pages_scraped"],
        products_count=len(scraped["products"]),
        csv_file=CSV_FILE.name,
        created_at=utc_now_iso(),
    )
    db.add(run)
    db.flush()

    for item in scraped["products"]:
        db.add(ProductModel(run_id=run.id, **item))
    db.commit()
    db.refresh(run)

    save_csv_file(scraped["products"], CSV_FILE)

    return {
        "run": _serialize_run(run),
        "saved_csv": str(CSV_FILE.name),
        "message": (
            f"Extracted {len(scraped['products'])} items from "
            f"{scraped['pages_scraped']} page(s) of {scraped['source_url']}."
        ),
    }


@app.get("/api/runs")
def list_runs(db: Session = Depends(get_db)) -> dict[str, Any]:
    runs = list(db.scalars(select(ScrapeRunModel).order_by(desc(ScrapeRunModel.id))).all())
    return {"runs": [_serialize_run(r) for r in runs]}


@app.get("/api/products")
def list_products(
    search: Optional[str] = Query(default=None),
    min_rating: int = Query(default=0, ge=0, le=5),
    sort: SortOption = Query(default="newest"),
    run_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    all_rows = list(db.scalars(select(ProductModel)).all())
    filtered = _query_products(db, search=search, min_rating=min_rating, sort=sort, run_id=run_id)
    avg_price = (
        round(sum(r.price_value for r in filtered) / len(filtered), 2) if filtered else 0.0
    )
    avg_rating = (
        round(sum(r.rating for r in filtered) / len(filtered), 2) if filtered else 0.0
    )
    return {
        "products": [_serialize_product(p) for p in filtered],
        "total": len(filtered),
        "total_all": len(all_rows),
        "avg_price": avg_price,
        "avg_rating": avg_rating,
        "storage_file": DB_FILE.name,
        "csv_file": CSV_FILE.name,
    }


@app.delete("/api/products")
def clear_products(db: Session = Depends(get_db)) -> dict[str, str]:
    db.query(ProductModel).delete()
    db.query(ScrapeRunModel).delete()
    db.commit()
    if CSV_FILE.exists():
        save_csv_file([], CSV_FILE)
    return {"message": "Cleared all scraped products and run history."}


@app.get("/api/export/csv")
def export_csv(
    search: Optional[str] = Query(default=None),
    min_rating: int = Query(default=0, ge=0, le=5),
    sort: SortOption = Query(default="newest"),
    run_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
) -> Response:
    rows = _query_products(db, search=search, min_rating=min_rating, sort=sort, run_id=run_id)
    csv_text = products_to_csv_string([_serialize_product(p) for p in rows])
    return Response(
        content=("\ufeff" + csv_text).encode("utf-8"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="products.csv"'},
    )


if FRONTEND_DIST.is_dir():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str) -> FileResponse:
        if full_path.startswith("api/"):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
        candidate = (FRONTEND_DIST / full_path).resolve()
        if (
            full_path
            and candidate.is_file()
            and str(candidate).startswith(str(FRONTEND_DIST.resolve()))
        ):
            return FileResponse(str(candidate))
        return FileResponse(str(FRONTEND_DIST / "index.html"))


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8004)
