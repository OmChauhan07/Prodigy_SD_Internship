# Task-02: Cipher Wheel — Number Guessing Game

**Internship:** Prodigy InfoTech — Software Development Internship
**Status:** Complete (Python backend + pure HTML, CSS & JavaScript frontend)

## Task Description

> Build a program that generates a random number and challenges the user to guess it. The program should prompt the user to input their guess, compare it to the generated number, and provide feedback if the guess is too high or too low. It should continue until the user correctly guesses the number and then display the number of attempts it took to win the game.

## Features

- [x] **Zero-Dependency Stack:** Python standard library backend (`server.py`) + vanilla HTML, CSS, and JavaScript frontend (`index.html`, `style.css`, `wheel.js`, `script.js`). No frameworks or build tools required.
- [x] **Interactive Spinning Number Wheel (SVG):**
  - Displays the selected range around the circumference with 100 radial ticks and 10 interval labels.
  - Fixed top pointer and smooth eased clockwise spin stopping directly on the guessed number.
  - **Dynamic range visualization:** eliminated numbers dim to muted slate, the remaining possible range lights up in warm amber gold, and the latest guessed number shines in sky blue (or emerald green on match).
  - Exact boundary cutoff lines mark the narrowed edges; losing reveals the secret number marker on the wheel.
  - Stationary center hub shows the latest guess, remaining range, and percentage left.
- [x] **8-Bit Arcade Style, Easy on the Eyes:**
  - Pixel fonts (**Press Start 2P** + **Silkscreen**) with crisp `monospace` fallbacks.
  - Calm dark-slate palette with warm amber gold, steel/sky blue, emerald green, and soft coral red accents (no harsh neon glare).
  - Viewport-fitted responsive layout (`100dvh` on desktop/laptop with internal scrolling for guess history).
- [x] **Three Difficulty Levels:**

| Difficulty | Number Range | Attempts Limit |
| :--- | :--- | :--- |
| **Easy** | `1–100` | `6` attempts |
| **Medium** | `1–1,000` | `9` attempts |
| **Hard** | `1–10,000` | `13` attempts |

- [x] **Server-Side Game Logic & Validation:**
  - Secret number is generated and kept strictly on the Python backend until the round ends.
  - Rejects non-integer, out-of-range, and already-eliminated guesses so every valid guess narrows the range.
  - Prevents duplicate submissions while the wheel is spinning.
  - Switching difficulty immediately starts a fresh round.
- [x] **Feedback & Guess History:**
  - Directional feedback below the wheel (*"Try a higher number."*, *"Try a lower number."*, *"You cracked the code!"*, *"Better luck next time! The secret number was X."*).
  - Right-side history panel listing attempts newest-first with higher/lower/match badges and remaining range after each guess.
- [x] **Best Score Persistence:** Saves the lowest attempt count per difficulty in `localStorage`.
- [x] **Result Modal:** Celebrates winning (**Play Again**) or reveals the secret on loss (**Restart**), with an **Inspect Wheel** option.

## Project Structure

* `server.py` — Lightweight Python HTTP & JSON API server (`http://localhost:8001`) managing secret generation, sessions, range narrowing, and validation
* `index.html` — Cipher Wheel UI structure, stats bar, SVG wheel container, history panel, and result modal
* `style.css` — Calm 8-bit arcade theme, pixel typography, responsive fit-to-screen layout, and spin/win animations
* `wheel.js` — Pure SVG geometry math and dynamic wheel renderer (eliminated vs possible range, ticks, labels, markers)
* `script.js` — Frontend state, backend API calls, spin animation timing, history rendering, modal logic, and `localStorage` best scores
* `start_game.bat` — Single-command Windows launcher

## Backend API Endpoints

| Method | Endpoint | Request Body | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/new` | `{ "difficulty": "easy" }` (`easy`, `medium`, `hard`) | Starts a fresh round and returns session ID, range, and attempt limits |
| `POST` | `/api/guess` | `{ "game_id": "...", "guess": 50 }` | Validates and checks a guess; returns narrowed range, direction, feedback, and win/loss state |

## System Requirements

* **Python:** Version 3.7 or higher (standard library only, no third-party packages)
* **Web Browser:** Any modern browser (Chrome, Edge, Firefox, Safari)

## How to Run

**On Windows (single command / double-click):**
```bat
Task-2\start_game.bat
```

**On macOS / Linux:**
```bash
cd Task-2
python3 server.py
```

The game opens automatically at `http://localhost:8001`.
