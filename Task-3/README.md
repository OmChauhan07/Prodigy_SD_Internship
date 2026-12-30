# Task-03: Contact Management System

**Internship:** Prodigy InfoTech — Software Development Internship  
**Stack:** ReactJS (Vite) frontend · Python FastAPI backend · **SQLAlchemy ORM + SQLite**

## Task Description

> Develop a program that allows users to store and manage contact information (name, phone number, email address). Provide options to add, view, edit, and delete contacts with persistent storage.

## Features

- **Full CRUD:** Add, view, edit, and delete contacts through accessible modals with client- and server-side validation (`Pydantic` + `email-validator`).
- **SQLAlchemy + SQLite Persistence:** Stores records in `backend/data/contacts.db` via SQLAlchemy ORM (`ContactModel`) with unique email constraints. On first creation, automatically migrates any existing `backend/data/contacts.json` records or seeds 5 sample contacts once.
- **View Modes & Search:** Toggle between Card Grid and Table List (remembered in `localStorage`), live debounced search across name/phone/email, and sorting (`name_asc`, `name_desc`, `newest`, `oldest`).
- **Warm Editorial Theme:** Styled with the [`#FEF9E1` · `#E5D0AC` · `#A31D1D` · `#6D2323`](https://colorhunt.co/palette/fef9e1e5d0aca31d1d6d2323) palette (warm cream, sand, crimson red, deep burgundy).
- **Productivity Details:** One-click copy with toasts, keyboard shortcuts (`/` search, `n` new contact, `Escape` close modal), deterministic initials avatars, loading skeletons, and offline error banner.

## Project Structure

```text
Task-3/
├── backend/
│   ├── database.py          # SQLAlchemy engine, SessionLocal & get_db dependency
│   ├── models.py            # SQLAlchemy ORM ContactModel
│   ├── schemas.py           # Pydantic v2 schemas & validators
│   ├── storage.py           # Repository CRUD + one-time seed/migration
│   ├── main.py              # FastAPI app, REST routes, CORS & SPA serving
│   ├── requirements.txt     # Backend Python dependencies
│   ├── test_main.py         # Pytest suite (isolated temp SQLite DB)
│   └── data/
│       ├── contacts.db      # Auto-created SQLite database (git-ignored)
│       └── contacts.json    # Legacy JSON imported once when DB is newly created
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js       # Dev proxy (/api -> http://127.0.0.1:8002)
│   └── src/
│       ├── api/contacts.js
│       ├── components/
│       ├── utils/format.js
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── start_contacts.bat       # Single-command Windows launcher
└── README.md
```

## API Endpoints

Interactive Swagger docs: `http://127.0.0.1:8002/docs`

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check and database engine status |
| `GET` | `/api/contacts?search=&sort=` | List contacts (`name_asc`, `name_desc`, `newest`, `oldest`) |
| `GET` | `/api/contacts/{id}` | Retrieve a single contact |
| `POST` | `/api/contacts` | Create contact (`409` on duplicate email, `422` on invalid input) |
| `PUT` | `/api/contacts/{id}` | Update an existing contact |
| `DELETE` | `/api/contacts/{id}` | Delete a contact |

## System Requirements

- **Python:** 3.10+ (using the shared root `.venv`)
- **Node.js:** 18+ and npm
- **Database:** SQLite (built into Python — zero external DB setup)
- **Web Browser:** Any modern browser (Chrome, Edge, Firefox, Safari)

## How to Run

### Setup (first time, from repo root)

```powershell
# Shared root virtual environment
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r Task-3\backend\requirements.txt

# Frontend dependencies & production build
npm --prefix Task-3/frontend install
npm --prefix Task-3/frontend run build
```

### Option 1: One-Click Launcher (Windows)

```bat
Task-3\start_contacts.bat
```

### Option 2: Manual Production Run

```powershell
.\.venv\Scripts\python.exe Task-3\backend\main.py
```

Open `http://127.0.0.1:8002`.

### Option 3: Development Mode (Hot Reload)

```powershell
# Terminal 1 — FastAPI backend (http://127.0.0.1:8002)
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir Task-3/backend --reload --port 8002

# Terminal 2 — React + Vite frontend (http://localhost:5175)
npm --prefix Task-3/frontend run dev
```

### Run Backend Tests

```powershell
$env:PYTHONPATH = "$PWD\Task-3\backend"
.\.venv\Scripts\python.exe -m pytest Task-3\backend\test_main.py -v
```
