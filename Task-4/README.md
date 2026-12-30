# Task-04: Sudoku Solver

**Internship:** Prodigy InfoTech — Software Development Internship  
**Stack:** ReactJS (Vite) frontend · Python FastAPI backend (no database required)

## Task Description

> Create a program that solves Sudoku puzzles automatically. Take an input grid representing an unsolved Sudoku puzzle, apply backtracking or another suitable technique, and display the completed valid grid.

## Features

- **Fast Backtracking Engine:** Uses row/column/box **bitmask constraints** combined with the **Minimum Remaining Values (MRV)** heuristic to solve Easy through Expert puzzles in milliseconds.
- **Full Validation & Conflict Highlighting:** Detects duplicate digits across rows, columns, and 3×3 subgrids and highlights conflicting cells directly on the board.
- **Interactive 9×9 Grid:** Supports keyboard arrow navigation, digit keys `1–9`, `Backspace/Delete/0` erase, peer/same-digit highlighting, and an on-screen number pad.
- **Preset Difficulty Puzzles:** Includes *Easy*, *Medium*, *Hard*, and *Expert* puzzles, plus custom manual input.
- **Single-Cell Hint & Live Metrics:** Reveals one valid cell via `/api/hint`, and reports solve time (`ms`), recursive steps, and backtracks.

## Project Structure

```text
Task-4/
├── backend/
│   ├── solver.py            # Bitmask + MRV backtracking solver & preset puzzles
│   ├── main.py              # FastAPI app, API routes, CORS & SPA serving
│   ├── requirements.txt     # Backend Python dependencies
│   └── test_main.py         # Pytest suite
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js       # Dev proxy (/api -> http://127.0.0.1:8003)
│   └── src/
│       ├── api/sudoku.js
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── start_sudoku.bat         # Single-command Windows launcher
└── README.md
```

## API Endpoints

Interactive Swagger docs: `http://127.0.0.1:8003/docs`

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/puzzles` | Built-in preset puzzles (Easy, Medium, Hard, Expert) |
| `POST` | `/api/validate` | Checks board validity and returns conflict coordinates |
| `POST` | `/api/solve` | Solves a 9×9 grid and returns solution + metrics |
| `POST` | `/api/hint` | Returns one valid empty-cell hint |

## System Requirements

- **Python:** 3.10+ (using the shared root `.venv`)
- **Node.js:** 18+ and npm
- **Web Browser:** Any modern browser (Chrome, Edge, Firefox, Safari)

## How to Run

### Setup (first time, from repo root)

```powershell
# Shared root virtual environment
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r Task-4\backend\requirements.txt

# Frontend dependencies & production build
npm --prefix Task-4/frontend install
npm --prefix Task-4/frontend run build
```

### Option 1: One-Click Launcher (Windows)

```bat
Task-4\start_sudoku.bat
```

### Option 2: Manual Production Run

```powershell
.\.venv\Scripts\python.exe Task-4\backend\main.py
```

Open `http://127.0.0.1:8003`.

### Option 3: Development Mode (Hot Reload)

```powershell
# Terminal 1 — FastAPI backend (http://127.0.0.1:8003)
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir Task-4/backend --reload --port 8003

# Terminal 2 — React + Vite frontend (http://localhost:5176)
npm --prefix Task-4/frontend run dev
```

### Run Backend Tests

```powershell
$env:PYTHONPATH = "$PWD\Task-4\backend"
.\.venv\Scripts\python.exe -m pytest Task-4\backend\test_main.py -v
```
