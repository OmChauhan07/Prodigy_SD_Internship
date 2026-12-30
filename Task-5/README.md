# Task-05: E-Commerce Web Scraper

**Internship:** Prodigy InfoTech — Software Development Internship  
**Stack:** ReactJS (Vite) frontend · Python FastAPI backend · **SQLAlchemy ORM + SQLite** · **CSV Export**

## Task Description

> Create a program that extracts product information — such as names, prices, and ratings — from an online e-commerce website and stores the data in a structured format like a CSV file.

## Features

- **Website URL Prompt on Start:** Opens with a clean, compact prompt asking for the target website URL (`http://` or `https://`) alongside wrapped clickable **example URL pill chips** (with full URL tooltips) for instant testing:
  - `https://books.toscrape.com/` (Books · All)
  - `https://webscraper.io/test-sites/e-commerce/static/computers/laptops` (Laptops)
  - `https://books.toscrape.com/catalogue/category/books/travel_2/index.html` (Books · Travel)
  - `https://books.toscrape.com/catalogue/category/books/mystery_3/index.html` (Books · Mystery)
  - `https://books.toscrape.com/catalogue/category/books/science-fiction_16/index.html` (Books · Sci-Fi)
  - `https://quotes.toscrape.com/` (Quotes · Demo)
- **Clean Warm Theme:** Styled with the [`#FBEBDA` · `#F8BED7` · `#C092AD` · `#92745B`](https://colorhunt.co/palette/fbebdaf8bed7c092ad92745b) palette (peach cream, blossom pink, dusty mauve, cocoa brown) and collapsible URL prompt.
- **Flexible Extraction:** Dedicated parsers for `books.toscrape.com`, `webscraper.io`, and `quotes.toscrape.com`, plus a generic JSON-LD `Product` schema and HTML product-card fallback for custom URLs (with SSRF protection blocking localhost/private IPs).
- **SQLAlchemy + SQLite Storage:** Persists scrape runs (`scrape_runs`) and extracted items (`products`) in `backend/data/scraper.db` via SQLAlchemy ORM.
- **Automatic CSV Export & Download:** Writes `backend/data/products.csv` on every scrape and provides instant filtered downloads via `/api/export/csv`.
- **Interactive Dashboard:** Displays live KPI cards (items shown, average price, average rating, saved runs), search, minimum star-rating filter, run filter, and sorting.

## Output Format (`backend/data/products.csv`)

| Name | Price | Rating | Availability | Category | URL | Scraped At |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| A Light in the Attic | `£51.77` | `3 / 5` | In stock | All Books | `https://books.toscrape.com/...` | `2026-12-30T...Z` |

## Project Structure

```text
Task-5/
├── backend/
│   ├── database.py          # SQLAlchemy engine, SessionLocal & get_db
│   ├── models.py            # ScrapeRunModel & ProductModel ORM tables
│   ├── scraper.py           # httpx + BeautifulSoup scraper & CSV helpers
│   ├── main.py              # FastAPI app, REST routes, CSV export & SPA serving
│   ├── requirements.txt     # Backend Python dependencies
│   ├── test_main.py         # Pytest suite (mocked HTML + temp SQLite DB)
│   └── data/
│       ├── products.csv     # Sample / latest exported CSV file
│       └── scraper.db       # Auto-created SQLite database (git-ignored)
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js       # Dev proxy (/api -> http://127.0.0.1:8004)
│   └── src/
│       ├── api/scraper.js
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── start_scraper.bat        # Single-command Windows launcher
└── README.md
```

## API Endpoints

Interactive Swagger docs: `http://127.0.0.1:8004/docs`

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check and SQLite/SQLAlchemy status |
| `GET` | `/api/examples` | Returns the 6 clickable example default URLs |
| `POST` | `/api/scrape` | Scrapes `{ "url": "https://books.toscrape.com/", "pages": 1 }` into SQLite + CSV |
| `GET` | `/api/runs` | List scrape run history |
| `GET` | `/api/products?search=&min_rating=&sort=&run_id=` | Query persisted products with summary metrics |
| `GET` | `/api/export/csv` | Download filtered products as `products.csv` |
| `DELETE` | `/api/products` | Clear stored products, runs, and CSV |

## System Requirements

- **Python:** 3.10+ (using the shared root `.venv`)
- **Node.js:** 18+ and npm
- **Database:** SQLite (built into Python — zero external DB setup)
- **Network:** Internet access required when running a live scrape against external URLs
- **Web Browser:** Any modern browser (Chrome, Edge, Firefox, Safari)

## How to Run

### Setup (first time, from repo root)

```powershell
# Shared root virtual environment
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r Task-5\backend\requirements.txt

# Frontend dependencies & production build
npm --prefix Task-5/frontend install
npm --prefix Task-5/frontend run build
```

### Option 1: One-Click Launcher (Windows)

```bat
Task-5\start_scraper.bat
```

### Option 2: Manual Production Run

```powershell
.\.venv\Scripts\python.exe Task-5\backend\main.py
```

Open `http://127.0.0.1:8004`.

### Option 3: Development Mode (Hot Reload)

```powershell
# Terminal 1 — FastAPI backend (http://127.0.0.1:8004)
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir Task-5/backend --reload --port 8004

# Terminal 2 — React + Vite frontend (http://localhost:5177)
npm --prefix Task-5/frontend run dev
```

### Run Backend Tests

```powershell
$env:PYTHONPATH = "$PWD\Task-5\backend"
.\.venv\Scripts\python.exe -m pytest Task-5\backend\test_main.py -v
```
