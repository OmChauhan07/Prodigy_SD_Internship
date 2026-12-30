"""FastAPI backend for Task-03 Contact Management System (SQLAlchemy + SQLite)."""

from __future__ import annotations

from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from database import DB_FILE, engine, get_db
from schemas import (
    Contact,
    ContactCreate,
    ContactListResponse,
    ContactUpdate,
    DeleteResponse,
    SortOption,
)
from storage import (
    ContactNotFoundError,
    ContactRepository,
    DuplicateContactError,
    init_database,
)

init_database(engine, db_file=DB_FILE)

app = FastAPI(
    title="Contact Management System API",
    description="REST API for managing contacts with SQLAlchemy ORM & SQLite persistence.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5175",
        "http://127.0.0.1:5175",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8002",
        "http://127.0.0.1:8002",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "storage": DB_FILE.name,
        "engine": "SQLite (SQLAlchemy)",
    }


@app.get("/api/contacts", response_model=ContactListResponse)
def list_contacts(
    search: Optional[str] = Query(default=None, description="Filter by name, phone, or email"),
    sort: SortOption = Query(default="name_asc", description="Sort order"),
    db: Session = Depends(get_db),
) -> ContactListResponse:
    contacts, total_all = ContactRepository.list_contacts(db, search=search, sort=sort)
    return ContactListResponse(
        contacts=contacts,
        total=len(contacts),
        total_all=total_all,
        storage_file=DB_FILE.name,
    )


@app.get("/api/contacts/{contact_id}", response_model=Contact)
def get_contact(contact_id: str, db: Session = Depends(get_db)) -> Contact:
    try:
        return ContactRepository.get_contact(db, contact_id)
    except ContactNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@app.post("/api/contacts", response_model=Contact, status_code=status.HTTP_201_CREATED)
def create_contact(payload: ContactCreate, db: Session = Depends(get_db)) -> Contact:
    try:
        return ContactRepository.create_contact(db, payload)
    except DuplicateContactError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@app.put("/api/contacts/{contact_id}", response_model=Contact)
def update_contact(
    contact_id: str,
    payload: ContactUpdate,
    db: Session = Depends(get_db),
) -> Contact:
    if not payload.model_fields_set:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide at least one field to update.",
        )
    try:
        return ContactRepository.update_contact(db, contact_id, payload)
    except ContactNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except DuplicateContactError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@app.delete("/api/contacts/{contact_id}", response_model=DeleteResponse)
def delete_contact(contact_id: str, db: Session = Depends(get_db)) -> DeleteResponse:
    try:
        removed = ContactRepository.delete_contact(db, contact_id)
        return DeleteResponse(deleted=removed, message=f"Deleted '{removed.name}'.")
    except ContactNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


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

    uvicorn.run(app, host="127.0.0.1", port=8002)
