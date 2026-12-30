# Prodigy InfoTech — Software Development Internship

A collection of 5 standalone full-stack projects completed for the **Prodigy InfoTech Software Development Internship**.  
Every task folder is structured as its own independent project sharing a single root Python virtual environment (`.venv`).

## Tech Stack

- **Frontend (All Tasks):** ReactJS 19 + Vite 6
- **Backend (All Tasks):** Python + FastAPI + Uvicorn + Pydantic v2
- **ORM (Where Persistence Is Required):** SQLAlchemy 2.x
- **Database (Where Persistence Is Required):** SQLite

## Projects Overview

| Task | Project | Highlights & Theme | Database / Storage | Backend Port | Vite Dev Port | Launcher |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| [Task-1](Task-1/README.md) | **Temperature Converter** | 7-state dynamic window & ambient canvas effects | None (stateless) | `8000` | `5173` | `Task-1\start_temp_calc.bat` |
| [Task-2](Task-2/README.md) | **Cipher Wheel** | 8-bit SVG wheel game · `#F4F6FF` `#F3C623` `#EB8317` `#10375C` | In-memory sessions + `localStorage` | `8001` | `5174` | `Task-2\start_game.bat` |
| [Task-3](Task-3/README.md) | **Contact Management System** | Full CRUD, search, sort & views · `#FEF9E1` `#E5D0AC` `#A31D1D` `#6D2323` | **SQLAlchemy + SQLite** (`contacts.db`) | `8002` | `5175` | `Task-3\start_contacts.bat` |
| [Task-4](Task-4/README.md) | **Sudoku Solver** | Random `6×6` / `9×9` / `12×12` puzzles · `#F5F687` `#FCFDD8` `#E2BEBE` `#B96B9F` | None (stateless) | `8003` | `5176` | `Task-4\start_sudoku.bat` |
| [Task-5](Task-5/README.md) | **Product Extractor (Web Scraper)** | Custom URL prompt + 6 example chips · `#FBEBDA` `#F8BED7` `#C092AD` `#92745B` | **SQLAlchemy + SQLite** (`scraper.db`) + `products.csv` | `8004` | `5177` | `Task-5\start_scraper.bat` |

## Repository Structure

```text
Prodigy_SD_Internship/
├── .venv/                  # Single shared Python virtual environment (git-ignored)
├── .gitignore
├── README.md               # This repository guide
├── Task-1/                 # Temperature Converter (React + FastAPI)
│   ├── backend/
│   ├── frontend/
│   ├── start_temp_calc.bat
│   └── README.md
├── Task-2/                 # Cipher Wheel Game (React + FastAPI)
│   ├── backend/
│   ├── frontend/
│   ├── start_game.bat
│   └── README.md
├── Task-3/                 # Contact Management System (React + FastAPI + SQLAlchemy + SQLite)
│   ├── backend/
│   │   └── data/           # contacts.db (auto-created, git-ignored) + legacy contacts.json
│   ├── frontend/
│   ├── start_contacts.bat
│   └── README.md
├── Task-4/                 # Sudoku Solver (6×6 / 9×9 / 12×12 random generator + MRV solver)
│   ├── backend/
│   ├── frontend/
│   ├── start_sudoku.bat
│   └── README.md
└── Task-5/                 # E-Commerce Web Scraper (Custom URL + Examples + SQLite + CSV)
    ├── backend/
    │   └── data/           # products.csv + scraper.db (auto-created, git-ignored)
    ├── frontend/
    ├── start_scraper.bat
    └── README.md
```

## System Requirements

- **Python:** 3.10+ (tested with Python 3.12)
- **Node.js:** 18+ and npm
- **OS:** Windows (batch launchers included), macOS, or Linux
- **Web Browser:** Any modern browser (Chrome, Edge, Firefox, Safari)

## Quick Start (Shared Root `.venv`)

Run these commands once from the repository root (`Prodigy_SD_Internship/`):

### 1. Create the shared `.venv` and install all backend dependencies

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
foreach ($t in @("Task-1","Task-2","Task-3","Task-4","Task-5")) {
    .\.venv\Scripts\python.exe -m pip install -r "$t\backend\requirements.txt"
}
.\.venv\Scripts\python.exe -m pip install pytest
```

**macOS / Linux:**
```bash
python3 -m venv .venv
.venv/bin/python -m pip install --upgrade pip
for t in Task-1 Task-2 Task-3 Task-4 Task-5; do
    .venv/bin/python -m pip install -r "$t/backend/requirements.txt"
done
.venv/bin/python -m pip install pytest
```

### 2. Install & build frontends

**Windows (PowerShell):**
```powershell
foreach ($t in @("Task-1","Task-2","Task-3","Task-4","Task-5")) {
    npm --prefix "$t/frontend" install
    npm --prefix "$t/frontend" run build
}
```

### 3. Run any task

Each FastAPI server serves both its REST API (with Swagger docs at `/docs`) and its compiled React frontend (`frontend/dist`):

```bat
:: Windows one-click launchers
Task-1\start_temp_calc.bat
Task-2\start_game.bat
Task-3\start_contacts.bat
Task-4\start_sudoku.bat
Task-5\start_scraper.bat
```

Or run manually from the repo root:

```powershell
.\.venv\Scripts\python.exe Task-1\backend\main.py   # http://127.0.0.1:8000
.\.venv\Scripts\python.exe Task-2\backend\main.py   # http://127.0.0.1:8001
.\.venv\Scripts\python.exe Task-3\backend\main.py   # http://127.0.0.1:8002
.\.venv\Scripts\python.exe Task-4\backend\main.py   # http://127.0.0.1:8003
.\.venv\Scripts\python.exe Task-5\backend\main.py   # http://127.0.0.1:8004
```

### 4. Run all backend tests

All 5 test suites (`21` tests total across Task-1 through Task-5) run using the root `.venv`:

```powershell
foreach ($t in @("Task-1","Task-2","Task-3","Task-4","Task-5")) {
    $env:PYTHONPATH = "$PWD\$t\backend"
    .\.venv\Scripts\python.exe -m pytest "$t\backend\test_main.py" -v
}
```

## Individual Project Guides

- [Task-1 — Temperature Converter](Task-1/README.md)
- [Task-2 — Cipher Wheel Number Guessing Game](Task-2/README.md)
- [Task-3 — Contact Management System](Task-3/README.md)
- [Task-4 — Sudoku Solver](Task-4/README.md)
- [Task-5 — E-Commerce Web Scraper](Task-5/README.md)
