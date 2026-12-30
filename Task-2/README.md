# Task-02: Cipher Wheel — Number Guessing Game

**Internship:** Prodigy InfoTech — Software Development Internship  
**Stack:** ReactJS (Vite) frontend · Python FastAPI backend (in-memory sessions + `localStorage` best scores)

## Task Description

> Build a program that generates a random number and challenges the user to guess it. Provide higher/lower feedback until the user guesses correctly, then display the number of attempts taken.

## Features

- **Interactive Spinning SVG Wheel:** Displays 100 radial ticks, interval labels, eliminated vs. possible range arcs, boundary cutoffs, previous guess markers, and secret reveal on loss.
- **8-Bit Arcade Aesthetic:** Styled with the [`#F4F6FF` · `#F3C623` · `#EB8317` · `#10375C`](https://colorhunt.co/palette/f4f6fff3c623eb831710375c) palette (deep navy, warm gold, amber orange, ice white) across both the UI and SVG wheel, paired with pixel typography (`Press Start 2P` + `Silkscreen`).
- **Three Difficulty Levels:**

| Difficulty | Number Range | Attempt Limit |
| :--- | :--- | :--- |
| **Easy** | `1–100` | `6` attempts |
| **Medium** | `1–1,000` | `9` attempts |
| **Hard** | `1–10,000` | `13` attempts |

- **Server-Side Game Logic:** Secret number stays on the FastAPI backend; rejects non-integers, out-of-range, and already-eliminated guesses.
- **Guess History & Best Scores:** Newest-first history panel with directional badges and persistent best score per difficulty in `localStorage`.
- **Result Modal:** Win/loss summary with **Play Again / Restart** and **Inspect Wheel** actions.

## Project Structure

```text
Task-2/
├── backend/
│   ├── main.py              # FastAPI app, session manager, API & SPA serving
│   ├── requirements.txt     # Backend Python dependencies
│   └── test_main.py         # Pytest suite
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js       # Dev proxy (/api -> http://127.0.0.1:8001)
│   └── src/
│       ├── api/game.js
│       ├── components/CipherWheel.jsx
│       ├── utils/wheelMath.js
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── start_game.bat           # Single-command Windows launcher
└── README.md
```

## API Endpoints

Interactive Swagger docs: `http://127.0.0.1:8001/docs`

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/new` | Start a round with `{ "difficulty": "easy" \| "medium" \| "hard" }` |
| `POST` | `/api/guess` | Submit `{ "game_id": "...", "guess": 50 }` for feedback & narrowed range |

## System Requirements

- **Python:** 3.10+ (using the shared root `.venv`)
- **Node.js:** 18+ and npm
- **Web Browser:** Any modern browser (Chrome, Edge, Firefox, Safari)

## How to Run

### Setup (first time, from repo root)

```powershell
# Shared root virtual environment
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r Task-2\backend\requirements.txt

# Frontend dependencies & production build
npm --prefix Task-2/frontend install
npm --prefix Task-2/frontend run build
```

### Option 1: One-Click Launcher (Windows)

```bat
Task-2\start_game.bat
```

### Option 2: Manual Production Run

```powershell
.\.venv\Scripts\python.exe Task-2\backend\main.py
```

Open `http://127.0.0.1:8001`.

### Option 3: Development Mode (Hot Reload)

```powershell
# Terminal 1 — FastAPI backend (http://127.0.0.1:8001)
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir Task-2/backend --reload --port 8001

# Terminal 2 — React + Vite frontend (http://localhost:5174)
npm --prefix Task-2/frontend run dev
```

### Run Backend Tests

```powershell
$env:PYTHONPATH = "$PWD\Task-2\backend"
.\.venv\Scripts\python.exe -m pytest Task-2\backend\test_main.py -v
```
