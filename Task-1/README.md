# Task-01: Temperature Converter — Dynamic Environmental Window

**Internship:** Prodigy InfoTech — Software Development Internship  
**Stack:** ReactJS (Vite) frontend · Python FastAPI backend (no database required)

## Task Description

> Build a program that converts temperatures between Celsius, Fahrenheit, and Kelvin scales. Prompt the user to input a temperature value and its unit of measurement, then convert and display the equivalent values in the other two units.

## Features

- **Real-Time 3-Unit Conversion:** Edit Celsius (`°C`), Fahrenheit (`°F`), or Kelvin (`K`) to convert the other two via the FastAPI `/api/convert` endpoint.
- **Physical Validation:** Blocks impossible values below absolute zero (`−273.15°C` / `−459.67°F` / `0 K`) with floating-point tolerance.
- **Quick-Jump Presets:** One-click buttons (`−100°C`, `−15°C`, `5°C`, `20°C`, `32°C`, `48°C`, `120°C`).
- **7 Dynamic Environmental States:** Pixel-matched living-room window layers smoothly interpolate across *Extreme Freezing*, *Freezing Cold*, *Cold*, *Comfortable*, *Warm*, *Extreme Heat*, and *Apocalyptic Heat*, complete with frost growth, falling snow, sliding condensation droplets, rising embers, and SVG heat-wave distortion.
- **Accessibility & Performance:** Honors `prefers-reduced-motion` and pauses animation loops when idle.

## Project Structure

```text
Task-1/
├── backend/
│   ├── main.py              # FastAPI app, conversion API, CORS & SPA serving
│   ├── requirements.txt     # Backend Python dependencies
│   └── test_main.py         # Pytest suite
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js       # Dev proxy (/api -> http://127.0.0.1:8000)
│   ├── public/scene/        # Locked window photography (clear/cold/ice/heat.jpg)
│   └── src/
│       ├── api/convert.js
│       ├── utils/environment.js
│       ├── utils/format.js
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── start_temp_calc.bat      # Single-command Windows launcher
└── README.md
```

## API Endpoints

Interactive Swagger docs: `http://127.0.0.1:8000/docs`

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/states` | Returns presets and the 7 environmental state definitions |
| `POST` | `/api/convert` | Converts `{ "value": 20, "unit": "c" }` to C, F, K + state metadata |

## System Requirements

- **Python:** 3.10+ (using the shared root `.venv`)
- **Node.js:** 18+ and npm
- **Web Browser:** Any modern browser (Chrome, Edge, Firefox, Safari)

## How to Run

### Setup (first time, from repo root)

```powershell
# Shared root virtual environment
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r Task-1\backend\requirements.txt

# Frontend dependencies & production build
npm --prefix Task-1/frontend install
npm --prefix Task-1/frontend run build
```

### Option 1: One-Click Launcher (Windows)

```bat
Task-1\start_temp_calc.bat
```

### Option 2: Manual Production Run

```powershell
.\.venv\Scripts\python.exe Task-1\backend\main.py
```

Open `http://127.0.0.1:8000`.

### Option 3: Development Mode (Hot Reload)

```powershell
# Terminal 1 — FastAPI backend (http://127.0.0.1:8000)
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir Task-1/backend --reload --port 8000

# Terminal 2 — React + Vite frontend (http://localhost:5173)
npm --prefix Task-1/frontend run dev
```

### Run Backend Tests

```powershell
$env:PYTHONPATH = "$PWD\Task-1\backend"
.\.venv\Scripts\python.exe -m pytest Task-1\backend\test_main.py -v
```
