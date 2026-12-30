# Task-04: Sudoku Solver

**Internship:** Prodigy InfoTech — Software Development Internship  
**Stack:** ReactJS (Vite) frontend · Python FastAPI backend (no database required)

## Task Description

> Create a program that solves Sudoku puzzles automatically. Take an input grid representing an unsolved Sudoku puzzle, apply backtracking or another suitable technique, and display the completed valid grid.

## Features

- **Random Puzzle Every Time:** Starting a new round or switching difficulty generates a brand-new solvable pattern using symmetry-preserving Sudoku permutations.
- **Difficulty-Scaled Matrix Sizes:**

| Difficulty | Grid Size | Subgrid Box | Blank Cells |
| :--- | :---: | :---: | :---: |
| **Easy** | `6×6` | `2×3` | `15–18` |
| **Medium** | `9×9` | `3×3` | `38–42` |
| **Hard** | `9×9` | `3×3` | `52–56` (extra blanks) |
| **Expert** | `12×12` | `3×4` | `68–76` |

- **Fast Backtracking Engine:** Uses row/column/box **bitmask constraints** combined with the **Minimum Remaining Values (MRV)** heuristic across 6×6, 9×9, and 12×12 boards.
- **Full Validation & Conflict Highlighting:** Detects duplicate values across rows, columns, and subgrids and highlights conflicting cells on the board.
- **Interactive Grid & Number Pad:** Supports arrow-key navigation, keyboard input (`1–6`, `1–9`, and two-digit `10–12` on Expert), `Backspace/Delete/0` erase, peer/same-digit highlighting, and a dynamic on-screen number pad.
- **Pastel Theme & Clear Grid Borders:** Styled with the [`#F5F687` · `#FCFDD8` · `#E2BEBE` · `#B96B9F`](https://colorhunt.co/palette/f5f687fcfdd8e2bebeb96b9f) palette (butter yellow, cream, blush pink, berry plum), crisp white inner cell borders inside highlighted pink peer/same-value areas, and thick plum subgrid borders.
- **Single-Cell Hint & Live Metrics:** Reveals one valid cell via `/api/hint`, and reports matrix size, subgrid shape, clues, blanks left, solver-filled cells, and solve time (`ms`).

## Project Structure

```text
Task-4/
├── backend/
│   ├── solver.py            # Generalized 6×6 / 9×9 / 12×12 generator & bitmask MRV solver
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
| `GET` | `/api/levels` | Metadata for Easy (`6×6`), Medium (`9×9`), Hard (`9×9`), and Expert (`12×12`) |
| `GET` | `/api/puzzles` | Generates one fresh random puzzle for each difficulty level |
| `GET` | `/api/generate?difficulty=` | Generates a new random puzzle (`easy`, `medium`, `hard`, `expert`) |
| `POST` | `/api/generate` | Generates a new random puzzle from `{ "difficulty": "expert" }` |
| `POST` | `/api/validate` | Validates a `6×6`, `9×9`, or `12×12` grid and returns conflict coordinates |
| `POST` | `/api/solve` | Solves a `6×6`, `9×9`, or `12×12` grid and returns solution + metrics |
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
