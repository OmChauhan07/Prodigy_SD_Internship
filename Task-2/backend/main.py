"""FastAPI backend for Task-02 Cipher Wheel — Number Guessing Game."""

from __future__ import annotations

import random
import secrets
import threading
from pathlib import Path
from typing import Any, Optional

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

DEFAULT_DIFFICULTY = "easy"
DIFFICULTY_LEVELS: dict[str, tuple[int, int, int]] = {
    "easy": (1, 100, 6),
    "medium": (1, 1000, 9),
    "hard": (1, 10000, 13),
}

GAMES: dict[str, dict[str, Any]] = {}
GAMES_LOCK = threading.Lock()
MAX_GAMES = 200


class NewGameRequest(BaseModel):
    difficulty: str = Field(default=DEFAULT_DIFFICULTY)


class GuessRequest(BaseModel):
    game_id: str = Field(..., description="Active game session ID")
    guess: Any = Field(..., description="Integer guess within the active range")


def create_game(difficulty: str = DEFAULT_DIFFICULTY) -> tuple[str, dict[str, Any]]:
    min_val, max_val, max_attempts = DIFFICULTY_LEVELS[difficulty]
    game_id = secrets.token_hex(8)
    state: dict[str, Any] = {
        "target": random.randint(min_val, max_val),
        "difficulty": difficulty,
        "min": min_val,
        "max": max_val,
        "possible_low": min_val,
        "possible_high": max_val,
        "max_attempts": max_attempts,
        "attempts": 0,
        "won": False,
        "lost": False,
    }
    with GAMES_LOCK:
        if len(GAMES) >= MAX_GAMES:
            oldest_key = next(iter(GAMES))
            del GAMES[oldest_key]
        GAMES[game_id] = state
    return game_id, state


app = FastAPI(
    title="Cipher Wheel Game API",
    description="FastAPI backend managing secret number generation and guess validation.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:8001",
        "http://127.0.0.1:8001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "task-2-cipher-wheel"}


@app.post("/api/new")
def new_game(payload: Optional[NewGameRequest] = None) -> dict[str, Any]:
    raw_difficulty = payload.difficulty if payload else DEFAULT_DIFFICULTY
    difficulty = raw_difficulty.strip().lower()
    if difficulty not in DIFFICULTY_LEVELS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid difficulty. Choose easy, medium, or hard.",
        )

    game_id, state = create_game(difficulty)
    return {
        "game_id": game_id,
        "difficulty": state["difficulty"],
        "min": state["min"],
        "max": state["max"],
        "possible_low": state["possible_low"],
        "possible_high": state["possible_high"],
        "attempts": state["attempts"],
        "max_attempts": state["max_attempts"],
        "remaining_attempts": state["max_attempts"],
        "status": "playing",
    }


@app.post("/api/guess")
def submit_guess(payload: GuessRequest) -> JSONResponse:
    game_id = payload.game_id
    raw_guess = payload.guess

    with GAMES_LOCK:
        state = GAMES.get(game_id)
        if state is None:
            return JSONResponse(
                status_code=status.HTTP_404_NOT_FOUND,
                content={"error": "Game not found. Start a new round.", "detail": "Game not found. Start a new round."},
            )

        if state["won"] or state["lost"]:
            remaining = max(0, state["max_attempts"] - state["attempts"])
            error_msg = (
                "This round is already won. Play again to start a new one."
                if state["won"]
                else "No attempts left! Restart to try again."
            )
            return JSONResponse(
                status_code=status.HTTP_400_BAD_REQUEST,
                content={
                    "error": error_msg,
                    "detail": error_msg,
                    "status": "won" if state["won"] else "lost",
                    "won": state["won"],
                    "lost": state["lost"],
                    "attempts": state["attempts"],
                    "max_attempts": state["max_attempts"],
                    "remaining_attempts": remaining,
                    "possible_low": state["possible_low"],
                    "possible_high": state["possible_high"],
                    "target": state["target"],
                },
            )

        if isinstance(raw_guess, bool) or not isinstance(raw_guess, int):
            msg = "Please enter a valid whole number."
            return JSONResponse(status_code=status.HTTP_400_BAD_REQUEST, content={"error": msg, "detail": msg})

        if raw_guess < state["min"] or raw_guess > state["max"]:
            msg = f"Number must be between {state['min']:,} and {state['max']:,}."
            return JSONResponse(status_code=status.HTTP_400_BAD_REQUEST, content={"error": msg, "detail": msg})

        if raw_guess < state["possible_low"] or raw_guess > state["possible_high"]:
            msg = f"Already eliminated! Pick between {state['possible_low']:,} and {state['possible_high']:,}."
            return JSONResponse(status_code=status.HTTP_400_BAD_REQUEST, content={"error": msg, "detail": msg})

        state["attempts"] += 1
        attempts = state["attempts"]
        max_attempts = state["max_attempts"]
        remaining = max(0, max_attempts - attempts)
        target = state["target"]

        if raw_guess < target:
            direction = "low"
            result = "low"
            state["possible_low"] = max(state["possible_low"], raw_guess + 1)
            message = "Try a higher number."
            game_status = "playing"
        elif raw_guess > target:
            direction = "high"
            result = "high"
            state["possible_high"] = min(state["possible_high"], raw_guess - 1)
            message = "Try a lower number."
            game_status = "playing"
        else:
            direction = "correct"
            result = "correct"
            state["possible_low"] = raw_guess
            state["possible_high"] = raw_guess
            state["won"] = True
            message = "You cracked the code!"
            game_status = "won"

        if not state["won"] and attempts >= max_attempts:
            state["lost"] = True
            result = "lost"
            game_status = "lost"
            message = f"Better luck next time! The secret number was {target:,}."

        response: dict[str, Any] = {
            "result": result,
            "direction": direction,
            "status": game_status,
            "message": message,
            "guess": raw_guess,
            "attempts": attempts,
            "max_attempts": max_attempts,
            "remaining_attempts": remaining,
            "difficulty": state["difficulty"],
            "min": state["min"],
            "max": state["max"],
            "possible_low": state["possible_low"],
            "possible_high": state["possible_high"],
            "won": state["won"],
            "lost": state["lost"],
        }
        if state["won"] or state["lost"]:
            response["target"] = target

    return JSONResponse(status_code=status.HTTP_200_OK, content=response)


if FRONTEND_DIST.is_dir():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str) -> FileResponse:
        if full_path.startswith("api/"):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
        candidate = (FRONTEND_DIST / full_path).resolve()
        if (
            full_path
            and candidate.is_file()
            and str(candidate).startswith(str(FRONTEND_DIST.resolve()))
        ):
            return FileResponse(str(candidate))
        return FileResponse(str(FRONTEND_DIST / "index.html"))


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8001)
