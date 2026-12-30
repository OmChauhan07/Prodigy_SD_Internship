"""Web scraper targeting Books to Scrape (books.toscrape.com)."""

from __future__ import annotations

import csv
import io
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urljoin

import httpx
from bs4 import BeautifulSoup

BASE_URL = "https://books.toscrape.com/"

RATING_MAP = {
    "One": 1,
    "Two": 2,
    "Three": 3,
    "Four": 4,
    "Five": 5,
}

CATEGORIES: list[dict[str, str]] = [
    {"id": "all", "label": "All Books", "path": "catalogue/page-{page}.html"},
    {"id": "travel", "label": "Travel", "path": "catalogue/category/books/travel_2/"},
    {"id": "mystery", "label": "Mystery", "path": "catalogue/category/books/mystery_3/"},
    {"id": "historical-fiction", "label": "Historical Fiction", "path": "catalogue/category/books/historical-fiction_4/"},
    {"id": "classics", "label": "Classics", "path": "catalogue/category/books/classics_6/"},
    {"id": "science-fiction", "label": "Science Fiction", "path": "catalogue/category/books/science-fiction_16/"},
    {"id": "fantasy", "label": "Fantasy", "path": "catalogue/category/books/fantasy_19/"},
    {"id": "poetry", "label": "Poetry", "path": "catalogue/category/books/poetry_23/"},
    {"id": "science", "label": "Science", "path": "catalogue/category/books/science_22/"},
    {"id": "fiction", "label": "Fiction", "path": "catalogue/category/books/fiction_10/"},
]

CATEGORY_LOOKUP = {item["id"]: item for item in CATEGORIES}
PRICE_NUM_RE = re.compile(r"([0-9]+(?:\.[0-9]+)?)")


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def parse_price(raw_price: str) -> tuple[str, float, str]:
    cleaned = raw_price.strip()
    currency = "GBP" if "£" in cleaned else "USD" if "$" in cleaned else "EUR" if "€" in cleaned else ""
    match = PRICE_NUM_RE.search(cleaned)
    numeric = float(match.group(1)) if match else 0.0
    symbol = "£" if currency == "GBP" else "$" if currency == "USD" else "€" if currency == "EUR" else ""
    formatted = f"{symbol}{numeric:.2f}" if symbol else f"{numeric:.2f}"
    return formatted, numeric, currency


def parse_products_html(html: str, page_url: str, category_label: str) -> tuple[list[dict[str, Any]], Optional[str]]:
    """Extract product listings and optional next-page URL from a Books to Scrape HTML page."""
    soup = BeautifulSoup(html, "html.parser")
    timestamp = utc_now_iso()
    items: list[dict[str, Any]] = []

    for article in soup.select("article.product_pod"):
        title_anchor = article.select_one("h3 a")
        if not title_anchor:
            continue

        name = (title_anchor.get("title") or title_anchor.get_text(strip=True)).strip()
        href = str(title_anchor.get("href") or "")
        product_url = urljoin(page_url, href)

        price_el = article.select_one("p.price_color")
        raw_price = price_el.get_text(strip=True) if price_el else "£0.00"
        price, price_value, currency = parse_price(raw_price)

        rating_el = article.select_one("p.star-rating")
        rating_val = 0
        if rating_el:
            classes = rating_el.get("class") or []
            for cls in classes:
                if cls in RATING_MAP:
                    rating_val = RATING_MAP[cls]
                    break
        rating_label = f"{rating_val} / 5" if rating_val else "N/A"

        avail_el = article.select_one("p.instock.availability")
        availability = " ".join(avail_el.get_text().split()) if avail_el else "Unknown"

        items.append(
            {
                "name": name,
                "price": price,
                "price_value": price_value,
                "currency": currency,
                "rating": rating_val,
                "rating_label": rating_label,
                "availability": availability,
                "category": category_label,
                "product_url": product_url,
                "scraped_at": timestamp,
            }
        )

    next_link = soup.select_one("li.next a")
    next_url = urljoin(page_url, str(next_link.get("href"))) if next_link and next_link.get("href") else None
    return items, next_url


def scrape_books(category_id: str = "all", max_pages: int = 1, timeout: float = 15.0) -> dict[str, Any]:
    """Fetch 1..max_pages from books.toscrape.com for the selected category."""
    cat = CATEGORY_LOOKUP.get(category_id)
    if not cat:
        raise ValueError(f"Unsupported category: {category_id}")

    pages_limit = max(1, min(5, int(max_pages)))
    if category_id == "all":
        current_url: Optional[str] = urljoin(BASE_URL, "catalogue/page-1.html")
    else:
        current_url = urljoin(BASE_URL, f"{cat['path']}index.html")

    start_url = current_url
    collected: list[dict[str, Any]] = []
    pages_scraped = 0

    headers = {
        "User-Agent": "ProdigySDInternship-Scraper/1.0 (+https://books.toscrape.com/)"
    }

    with httpx.Client(timeout=timeout, follow_redirects=True, headers=headers) as client:
        while current_url and pages_scraped < pages_limit:
            response = client.get(current_url)
            response.raise_for_status()
            page_items, next_url = parse_products_html(response.text, str(response.url), cat["label"])
            collected.extend(page_items)
            pages_scraped += 1
            current_url = next_url

    return {
        "source_url": start_url,
        "category": cat["label"],
        "pages_scraped": pages_scraped,
        "products": collected,
    }


def products_to_csv_string(products: list[dict[str, Any]]) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(["Name", "Price", "Rating", "Availability", "Category", "URL", "Scraped At"])
    for item in products:
        writer.writerow(
            [
                item["name"],
                item["price"],
                item["rating_label"],
                item["availability"],
                item["category"],
                item["product_url"],
                item["scraped_at"],
            ]
        )
    return buffer.getvalue()


def save_csv_file(products: list[dict[str, Any]], csv_path: Path) -> Path:
    csv_path.parent.mkdir(parents=True, exist_ok=True)
    csv_content = products_to_csv_string(products)
    with csv_path.open("w", encoding="utf-8-sig", newline="") as f:
        f.write(csv_content)
    return csv_path
