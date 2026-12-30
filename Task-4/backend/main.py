"""FastAPI backend for Task-04 Sudoku Solver (6x6, 9x9, 12x12)."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from solver import (
    LEVEL_CONFIGS,
    find_conflicts,
    generate_puzzle,
    is_complete_and_valid,
    list_level_metadata,
    solve_sudoku,
    validate_grid_shape,
)


class GridRequest(BaseModel):
    grid: list[list[int]] = Field(
        ..., description="6x6, 9x9, or 12x12 Sudoku grid (0 represents empty cell)"
    )


class GenerateRequest(BaseModel):
    difficulty: str = Field(default="easy", description="easy | medium | hard | expert")


app = FastAPI(
    title="Sudoku Solver API",
    description="FastAPI backend generating & solving 6x6, 9x9, and 12x12 Sudoku puzzles.",
    version="2.0.0",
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


@app.get("/api/levels")
def get_levels() -> dict[str, list[dict[str, Any]]]:
    return {"levels": list_level_metadata()}


@app.get("/api/puzzles")
def list_puzzles() -> dict[str, list[dict[str, Any]]]:
    """Generate one fresh random puzzle per difficulty level."""
    return {"puzzles": [generate_puzzle(level_id) for level_id in LEVEL_CONFIGS]}


@app.get("/api/generate")
def generate_puzzle_get(
    difficulty: str = Query(default="easy", description="easy | medium | hard | expert"),
) -> dict[str, Any]:
    try:
        return generate_puzzle(difficulty)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.post("/api/generate")
def generate_puzzle_post(payload: GenerateRequest) -> dict[str, Any]:
    try:
        return generate_puzzle(payload.difficulty)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.post("/api/validate")
def validate_board(payload: GridRequest) -> dict[str, Any]:
    try:
        size, box_rows, box_cols = validate_grid_shape(payload.grid)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc)) from exc

    conflicts = find_conflicts(payload.grid)
    empty_count = sum(1 for row in payload.grid for v in row if v == 0)
    complete = is_complete_and_valid(payload.grid)
    return {
        "valid": len(conflicts) == 0,
        "complete": complete,
        "size": size,
        "box_rows": box_rows,
        "box_cols": box_cols,
        "empty_cells": empty_count,
        "conflicts": conflicts,
        "message": (
            f"Congratulations! The {size}×{size} Sudoku grid is complete and valid."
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
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc)) from exc

    if not result["valid"] or not result["solvable"]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=result)
    return result


@app.post("/api/hint")
def get_hint(payload: GridRequest) -> dict[str, Any]:
    try:
        result = solve_sudoku(payload.grid)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc)) from exc

    if not result["valid"] or not result["solvable"] or result["solved_grid"] is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=result["message"])

    solved = result["solved_grid"]
    size = len(solved)
    for r in range(size):
        for c in range(size):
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
