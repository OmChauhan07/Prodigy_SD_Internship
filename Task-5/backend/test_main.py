from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

import main as scraper_main
from database import Base, get_db, make_engine
from scraper import parse_products_html, products_to_csv_string, validate_public_url

SAMPLE_BOOKS_HTML = """
<html><body>
  <ol class="row">
    <li>
      <article class="product_pod">
        <p class="star-rating Four"></p>
        <h3><a href="catalogue/clean-code_1/index.html" title="Clean Code">Clean Code</a></h3>
        <div class="product_price">
          <p class="price_color">£34.99</p>
          <p class="instock availability"><i class="icon-ok"></i> In stock</p>
        </div>
      </article>
    </li>
    <li>
      <article class="product_pod">
        <p class="star-rating Two"></p>
        <h3><a href="catalogue/pragmatic-book_2/index.html" title="Pragmatic Guide">Pragmatic...</a></h3>
        <div class="product_price">
          <p class="price_color">£19.50</p>
          <p class="instock availability">In stock</p>
        </div>
      </article>
    </li>
  </ol>
  <li class="next"><a href="page-2.html">next</a></li>
</body></html>
"""


def test_url_validation_blocks_localhost():
    try:
        validate_public_url("http://127.0.0.1:8000/secret")
        raise AssertionError("Should have rejected localhost")
    except ValueError:
        pass
    assert validate_public_url("https://books.toscrape.com/").startswith("https://")


def test_examples_endpoint():
    client = TestClient(scraper_main.app)
    res = client.get("/api/examples")
    assert res.status_code == 200
    assert len(res.json()["examples"]) >= 4


def test_parse_and_csv():
    items, next_url = parse_products_html(
        SAMPLE_BOOKS_HTML,
        "https://books.toscrape.com/catalogue/page-1.html",
        "All Books",
    )
    assert len(items) == 2
    assert items[0]["name"] == "Clean Code"
    assert items[0]["price"] == "£34.99"
    assert items[0]["rating"] == 4
    assert next_url == "https://books.toscrape.com/catalogue/page-2.html"

    csv_text = products_to_csv_string(items)
    assert "Name,Price,Rating,Availability,Category,URL,Scraped At" in csv_text
    assert "Clean Code,£34.99,4 / 5" in csv_text


def test_scrape_persistence_and_csv_export(tmp_path: Path, monkeypatch):
    db_file = tmp_path / "test_scraper.db"
    csv_file = tmp_path / "products.csv"
    test_engine = make_engine(f"sqlite:///{db_file.as_posix()}")
    Base.metadata.create_all(bind=test_engine)
    TestingSession = sessionmaker(bind=test_engine, autoflush=False, autocommit=False)

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    def fake_scrape(target_url: str, max_pages: int):
        items, _ = parse_products_html(SAMPLE_BOOKS_HTML, target_url, "All Books")
        return {
            "source_url": target_url,
            "category": "All Books",
            "pages_scraped": 1,
            "products": items,
        }

    scraper_main.app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr(scraper_main, "scrape_url", fake_scrape)
    monkeypatch.setattr(scraper_main, "CSV_FILE", csv_file)

    client = TestClient(scraper_main.app)
    try:
        res = client.post(
            "/api/scrape",
            json={"url": "https://books.toscrape.com/", "pages": 1},
        )
        assert res.status_code == 201
        assert res.json()["run"]["products_count"] == 2
        assert csv_file.exists()

        prods = client.get("/api/products?min_rating=4")
        assert prods.status_code == 200
        assert prods.json()["total"] == 1
        assert prods.json()["products"][0]["name"] == "Clean Code"

        csv_res = client.get("/api/export/csv")
        assert csv_res.status_code == 200
        assert "Clean Code" in csv_res.text

        clear_res = client.delete("/api/products")
        assert clear_res.status_code == 200
        assert client.get("/api/products").json()["total_all"] == 0
    finally:
        scraper_main.app.dependency_overrides.clear()
