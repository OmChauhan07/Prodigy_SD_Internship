# Task-05: E-Commerce Web Scraper

**Internship:** Prodigy InfoTech — Software Development Internship  
**Stack:** ReactJS (Vite) frontend · Python FastAPI backend · **SQLAlchemy ORM + SQLite** · **CSV Export**

## Task Description

> Create a program that extracts product information — such as names, prices, and ratings — from an online e-commerce website and stores the data in a structured format like a CSV file.

## Features

- **Live E-Commerce Scraping:** Extracts product **name**, **price**, **rating** (`1–5`), **availability**, **category**, and **product URL** from [`https://books.toscrape.com/`](https://books.toscrape.com/) (a dedicated public scraping sandbox) using `httpx` and `BeautifulSoup`.
- **Category & Multi-Page Support:** Choose from 10 storefront categories and scrape `1–5` pages per run.
- **SQLAlchemy + SQLite Storage:** Persists scrape runs (`scrape_runs`) and extracted products (`products`) in `backend/data/scraper.db` via SQLAlchemy ORM.
- **Automatic CSV Export & Download:** Writes `backend/data/products.csv` on every scrape and provides instant filtered downloads via `/api/export/csv`.
- **Interactive Dashboard:** Displays live KPI cards (total items, average price, average rating, scrape runs), search, minimum star-rating filter, run filter, and sorting.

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
│       └── products.csv     # Sample / latest exported CSV file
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
| `GET` | `/api/health` | Health check, DB engine, and target URL |
| `GET` | `/api/categories` | Available storefront categories |
| `POST` | `/api/scrape` | Scrape `{ "category": "all", "pages": 1 }` into SQLite + CSV |
| `GET` | `/api/runs` | List scrape run history |
| `GET` | `/api/products?search=&min_rating=&sort=&run_id=` | Query persisted products with summary metrics |
| `GET` | `/api/export/csv` | Download filtered products as `products.csv` |
| `DELETE` | `/api/products` | Clear stored products, runs, and CSV |

## System Requirements

- **Python:** 3.10+ (using the shared root `.venv`)
- **Node.js:** 18+ and npm
- **Database:** SQLite (built into Python — zero external DB setup)
- **Network:** Internet access required when running a live scrape against `books.toscrape.com`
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
