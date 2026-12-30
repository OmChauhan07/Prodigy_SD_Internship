"""FastAPI backend for Task-04 Sudoku Solver."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from solver import (
    PRESET_PUZZLES,
    find_conflicts,
    is_complete_and_valid,
    solve_sudoku,
    validate_grid_shape,
)


class GridRequest(BaseModel):
    grid: list[list[int]] = Field(..., description="9x9 Sudoku grid (0 represents empty cell)")


app = FastAPI(
    title="Sudoku Solver API",
    description="FastAPI backend solving 9x9 Sudoku puzzles via backtracking + MRV heuristic.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5176",
        "http://127.0.0.1:5176",
        "http://localhost:8003",
        "http://127.0.0.1:8003",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "task-4-sudoku-solver"}


@app.get("/api/puzzles")
def list_puzzles() -> dict[str, list[dict[str, Any]]]:
    puzzles = []
    for p in PRESET_PUZZLES:
        clues = sum(1 for row in p["grid"] for v in row if v != 0)
        puzzles.append(
            {
                "id": p["id"],
                "name": p["name"],
                "difficulty": p["difficulty"],
                "clues": clues,
                "grid": p["grid"],
            }
        )
    return {"puzzles": puzzles}


@app.post("/api/validate")
def validate_board(payload: GridRequest) -> dict[str, Any]:
    try:
        validate_grid_shape(payload.grid)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc

    conflicts = find_conflicts(payload.grid)
    empty_count = sum(1 for row in payload.grid for v in row if v == 0)
    complete = is_complete_and_valid(payload.grid)
    return {
        "valid": len(conflicts) == 0,
        "complete": complete,
        "empty_cells": empty_count,
        "conflicts": conflicts,
        "message": (
            "Congratulations! The Sudoku grid is complete and valid."
            if complete
            else "No conflicts detected."
            if not conflicts
            else f"Found {len(conflicts)} conflicting cell(s)."
        ),
    }


@app.post("/api/solve")
def solve_board(payload: GridRequest) -> dict[str, Any]:
    try:
        result = solve_sudoku(payload.grid)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc

    if not result["valid"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=result,
        )
    if not result["solvable"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=result,
        )
    return result


@app.post("/api/hint")
def get_hint(payload: GridRequest) -> dict[str, Any]:
    try:
        result = solve_sudoku(payload.grid)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc

    if not result["valid"] or not result["solvable"] or result["solved_grid"] is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=result["message"],
        )

    solved = result["solved_grid"]
    for r in range(9):
        for c in range(9):
            if payload.grid[r][c] == 0:
                return {
                    "row": r,
                    "col": c,
                    "value": solved[r][c],
                    "message": f"Hint placed {solved[r][c]} at row {r + 1}, column {c + 1}.",
                }

    return {"row": None, "col": None, "value": None, "message": "Puzzle is already complete!"}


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

    uvicorn.run(app, host="127.0.0.1", port=8003)
