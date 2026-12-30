"""Flexible e-commerce & product web scraper with safe URL validation.

Supports:
- books.toscrape.com (and category pages) with pagination
- webscraper.io test e-commerce sites (laptops, tablets, phones)
- quotes.toscrape.com (author/quote demo)
- Any custom http/https URL via JSON-LD Product schema + generic product card selectors
"""

from __future__ import annotations

import csv
import io
import ipaddress
import json
import re
import socket
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urljoin, urlparse

import httpx
from bs4 import BeautifulSoup

DEFAULT_URLS: list[dict[str, str]] = [
    {
        "id": "books-all",
        "label": "Books to Scrape — All Books",
        "description": "Classic bookstore sandbox with titles, £ prices, star ratings & stock.",
        "url": "https://books.toscrape.com/",
        "category": "All Books",
    },
    {
        "id": "laptops",
        "label": "WebScraper.io — Laptops",
        "description": "E-commerce test store featuring laptops, $ prices & star ratings.",
        "url": "https://webscraper.io/test-sites/e-commerce/static/computers/laptops",
        "category": "Laptops",
    },
    {
        "id": "books-travel",
        "label": "Books to Scrape — Travel",
        "description": "Focused travel category listing from the bookstore sandbox.",
        "url": "https://books.toscrape.com/catalogue/category/books/travel_2/index.html",
        "category": "Travel",
    },
    {
        "id": "books-mystery",
        "label": "Books to Scrape — Mystery",
        "description": "Mystery fiction category listing with multi-page pagination.",
        "url": "https://books.toscrape.com/catalogue/category/books/mystery_3/index.html",
        "category": "Mystery",
    },
    {
        "id": "books-scifi",
        "label": "Books to Scrape — Sci-Fi",
        "description": "Science fiction catalog listing for quick rating comparison.",
        "url": "https://books.toscrape.com/catalogue/category/books/science-fiction_16/index.html",
        "category": "Science Fiction",
    },
    {
        "id": "quotes",
        "label": "Quotes to Scrape — Demo",
        "description": "Public scraping sandbox demonstrating generic text extraction.",
        "url": "https://quotes.toscrape.com/",
        "category": "Quotes",
    },
]

RATING_MAP = {
    "One": 1,
    "Two": 2,
    "Three": 3,
    "Four": 4,
    "Five": 5,
}

PRICE_RE = re.compile(r"(£|\$|€|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)")
NUMBER_RE = re.compile(r"([0-9]+(?:\.[0-9]+)?)")


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def validate_public_url(raw_url: str) -> str:
    """Ensure URL uses http/https and does not resolve to loopback/private addresses."""
    url = raw_url.strip()
    if not url:
        raise ValueError("Please enter a website URL.")
    if not url.startswith(("http://", "https://")):
        url = f"https://{url}"

    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise ValueError("Enter a valid http:// or https:// website URL.")

    host = parsed.hostname.lower()
    if host in ("localhost", "127.0.0.1", "::1", "0.0.0.0"):
        raise ValueError("Localhost and internal addresses are not allowed for scraping.")

    try:
        ip_str = socket.gethostbyname(host)
        ip_obj = ipaddress.ip_address(ip_str)
        if ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local or ip_obj.is_reserved:
            raise ValueError("Private or internal IP addresses are not allowed for scraping.")
    except socket.gaierror:
        # Let httpx surface a clear connection/DNS error when fetching
        pass

    return url


def parse_price(raw_price: str) -> tuple[str, float, str]:
    cleaned = raw_price.strip()
    m = PRICE_RE.search(cleaned)
    if m:
        symbol, num_str = m.group(1), m.group(2).replace(",", "")
        numeric = float(num_str)
        currency = {"£": "GBP", "$": "USD", "€": "EUR", "₹": "INR"}.get(symbol, "")
        return f"{symbol}{numeric:.2f}", numeric, currency
    num_match = NUMBER_RE.search(cleaned.replace(",", ""))
    if num_match:
        numeric = float(num_match.group(1))
        return f"{numeric:.2f}", numeric, ""
    return "N/A", 0.0, ""


def _label_for_url(page_url: str) -> str:
    for item in DEFAULT_URLS:
        if page_url.rstrip("/") == item["url"].rstrip("/"):
            return item["category"]
    host = (urlparse(page_url).hostname or "Custom Site").replace("www.", "")
    return host


def parse_books_toscrape(
    soup: BeautifulSoup, page_url: str, category_label: str, timestamp: str
) -> tuple[list[dict[str, Any]], Optional[str]]:
    items: list[dict[str, Any]] = []
    for article in soup.select("article.product_pod"):
        anchor = article.select_one("h3 a")
        if not anchor:
            continue
        name = (anchor.get("title") or anchor.get_text(strip=True)).strip()
        product_url = urljoin(page_url, str(anchor.get("href") or ""))

        price_el = article.select_one("p.price_color")
        price, price_value, currency = parse_price(price_el.get_text(strip=True) if price_el else "")

        rating_el = article.select_one("p.star-rating")
        rating_val = 0
        if rating_el:
            for cls in rating_el.get("class") or []:
                if cls in RATING_MAP:
                    rating_val = RATING_MAP[cls]
                    break
        avail_el = article.select_one("p.instock.availability")
        availability = " ".join(avail_el.get_text().split()) if avail_el else "In stock"

        items.append(
            {
                "name": name,
                "price": price,
                "price_value": price_value,
                "currency": currency,
                "rating": rating_val,
                "rating_label": f"{rating_val} / 5" if rating_val else "N/A",
                "availability": availability,
                "category": category_label,
                "product_url": product_url,
                "scraped_at": timestamp,
            }
        )

    next_link = soup.select_one("li.next a")
    next_url = (
        urljoin(page_url, str(next_link.get("href")))
        if next_link and next_link.get("href")
        else None
    )
    return items, next_url


def parse_webscraper_io(
    soup: BeautifulSoup, page_url: str, category_label: str, timestamp: str
) -> tuple[list[dict[str, Any]], Optional[str]]:
    items: list[dict[str, Any]] = []
    for card in soup.select("div.thumbnail, div.product-wrapper"):
        title_el = card.select_one("a.title")
        if not title_el:
            continue
        name = (title_el.get("title") or title_el.get_text(strip=True)).strip()
        product_url = urljoin(page_url, str(title_el.get("href") or ""))

        price_el = card.select_one(".price")
        price, price_value, currency = parse_price(price_el.get_text(strip=True) if price_el else "")

        rating_val = 0
        rating_el = card.select_one("p[data-rating]")
        if rating_el and rating_el.get("data-rating"):
            try:
                rating_val = max(0, min(5, int(rating_el["data-rating"])))
            except ValueError:
                rating_val = 0
        else:
            stars = card.select(".ws-icon-star")
            if stars:
                rating_val = min(5, len(stars))

        desc_el = card.select_one(".description")
        desc = " ".join(desc_el.get_text().split())[:60] if desc_el else "In stock"

        items.append(
            {
                "name": name,
                "price": price,
                "price_value": price_value,
                "currency": currency,
                "rating": rating_val,
                "rating_label": f"{rating_val} / 5" if rating_val else "N/A",
                "availability": desc or "In stock",
                "category": category_label,
                "product_url": product_url,
                "scraped_at": timestamp,
            }
        )

    next_link = soup.select_one('ul.pagination a[rel="next"], li.page-item a[rel="next"]')
    next_url = (
        urljoin(page_url, str(next_link.get("href")))
        if next_link and next_link.get("href")
        else None
    )
    return items, next_url


def parse_quotes_toscrape(
    soup: BeautifulSoup, page_url: str, timestamp: str
) -> tuple[list[dict[str, Any]], Optional[str]]:
    items: list[dict[str, Any]] = []
    for box in soup.select("div.quote"):
        text_el = box.select_one("span.text")
        author_el = box.select_one("small.author")
        if not text_el:
            continue
        tags = [t.get_text(strip=True) for t in box.select("a.tag")]
        items.append(
            {
                "name": text_el.get_text(strip=True)[:220],
                "price": "Free",
                "price_value": 0.0,
                "currency": "",
                "rating": 5,
                "rating_label": "5 / 5",
                "availability": ", ".join(tags[:3]) if tags else "Quote",
                "category": author_el.get_text(strip=True) if author_el else "Quotes",
                "product_url": page_url,
                "scraped_at": timestamp,
            }
        )
    next_link = soup.select_one("li.next a")
    next_url = (
        urljoin(page_url, str(next_link.get("href")))
        if next_link and next_link.get("href")
        else None
    )
    return items, next_url


def _extract_jsonld_products(
    soup: BeautifulSoup, page_url: str, category_label: str, timestamp: str
) -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = []
    for script in soup.select('script[type="application/ld+json"]'):
        raw = script.string or script.get_text()
        if not raw:
            continue
        try:
            data = json.loads(raw)
        except json.JSONDecodeError:
            continue
        nodes = data if isinstance(data, list) else [data]
        queue = list(nodes)
        while queue:
            node = queue.pop(0)
            if not isinstance(node, dict):
                continue
            if node.get("@type") == "ItemList" and isinstance(node.get("itemListElement"), list):
                for el in node["itemListElement"]:
                    if isinstance(el, dict):
                        queue.append(el.get("item") if isinstance(el.get("item"), dict) else el)
                continue
            if node.get("@type") == "Product" and node.get("name"):
                offers = node.get("offers") or {}
                if isinstance(offers, list):
                    offers = offers[0] if offers else {}
                raw_price = str(offers.get("price", ""))
                curr = str(offers.get("priceCurrency", ""))
                sym = {"USD": "$", "GBP": "£", "EUR": "€", "INR": "₹"}.get(curr, "")
                price_str, price_val, parsed_curr = parse_price(f"{sym}{raw_price}" if raw_price else "")
                agg = node.get("aggregateRating") or {}
                try:
                    rating_val = max(0, min(5, round(float(agg.get("ratingValue", 0)))))
                except (ValueError, TypeError):
                    rating_val = 0
                found.append(
                    {
                        "name": str(node["name"]).strip()[:220],
                        "price": price_str,
                        "price_value": price_val,
                        "currency": parsed_curr or curr,
                        "rating": rating_val,
                        "rating_label": f"{rating_val} / 5" if rating_val else "N/A",
                        "availability": str(offers.get("availability", "Available")).split("/")[-1],
                        "category": category_label,
                        "product_url": urljoin(page_url, str(node.get("url") or page_url)),
                        "scraped_at": timestamp,
                    }
                )
    return found


def parse_generic_ecommerce(
    soup: BeautifulSoup, page_url: str, category_label: str, timestamp: str
) -> list[dict[str, Any]]:
    jsonld_items = _extract_jsonld_products(soup, page_url, category_label, timestamp)
    if jsonld_items:
        return jsonld_items

    selectors = [
        '[itemtype*="schema.org/Product"]',
        "li.product",
        "div.product-card",
        "div.product-item",
        "article.product",
        "div.product",
        "article",
        "div.card",
    ]
    items: list[dict[str, Any]] = []
    seen_names: set[str] = set()

    for selector in selectors:
        candidates = soup.select(selector)
        if not candidates:
            continue
        for card in candidates:
            text = " ".join(card.get_text().split())
            if len(text) < 4:
                continue
            price_match = PRICE_RE.search(text)
            if not price_match:
                continue
            heading = card.select_one("h1, h2, h3, h4, .title, .product-title, .name, a[title]")
            if not heading:
                continue
            name = (heading.get("title") or heading.get_text(strip=True)).strip()[:220]
            if not name or name in seen_names:
                continue
            seen_names.add(name)

            link = card.select_one("a[href]")
            product_url = urljoin(page_url, str(link.get("href"))) if link else page_url
            price, price_value, currency = parse_price(price_match.group(0))

            rating_val = 0
            rating_el = card.select_one("[data-rating], [aria-label*='star' i], [aria-label*='rating' i]")
            if rating_el:
                raw_r = rating_el.get("data-rating") or rating_el.get("aria-label") or ""
                m = NUMBER_RE.search(str(raw_r))
                if m:
                    rating_val = max(0, min(5, round(float(m.group(1)))))

            items.append(
                {
                    "name": name,
                    "price": price,
                    "price_value": price_value,
                    "currency": currency,
                    "rating": rating_val,
                    "rating_label": f"{rating_val} / 5" if rating_val else "N/A",
                    "availability": "Listed",
                    "category": category_label,
                    "product_url": product_url,
                    "scraped_at": timestamp,
                }
            )
        if items:
            break

    return items


def parse_products_html(
    html: str, page_url: str, category_label: str = "Products"
) -> tuple[list[dict[str, Any]], Optional[str]]:
    """Route HTML parsing to the best extractor for the target website."""
    soup = BeautifulSoup(html, "html.parser")
    timestamp = utc_now_iso()
    host = (urlparse(page_url).hostname or "").lower()

    if "books.toscrape.com" in host or soup.select_one("article.product_pod"):
        return parse_books_toscrape(soup, page_url, category_label, timestamp)
    if "webscraper.io" in host or soup.select_one("div.thumbnail a.title"):
        return parse_webscraper_io(soup, page_url, category_label, timestamp)
    if "quotes.toscrape.com" in host or soup.select_one("div.quote span.text"):
        return parse_quotes_toscrape(soup, page_url, timestamp)

    return parse_generic_ecommerce(soup, page_url, category_label, timestamp), None


def scrape_url(target_url: str, max_pages: int = 1, timeout: float = 15.0) -> dict[str, Any]:
    """Safely fetch and extract items from a user-supplied website URL."""
    clean_url = validate_public_url(target_url)
    category_label = _label_for_url(clean_url)
    pages_limit = max(1, min(5, int(max_pages)))

    collected: list[dict[str, Any]] = []
    pages_scraped = 0
    current_url: Optional[str] = clean_url

    headers = {
        "User-Agent": "ProdigySDInternship-Scraper/2.0 (Educational Demo)"
    }

    with httpx.Client(timeout=timeout, follow_redirects=True, headers=headers) as client:
        while current_url and pages_scraped < pages_limit:
            response = client.get(current_url)
            response.raise_for_status()
            page_items, next_url = parse_products_html(
                response.text, str(response.url), category_label
            )
            collected.extend(page_items)
            pages_scraped += 1
            current_url = next_url

    return {
        "source_url": clean_url,
        "category": category_label,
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
