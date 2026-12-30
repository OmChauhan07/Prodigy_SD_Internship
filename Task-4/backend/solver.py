"""Backtracking Sudoku solver with constraint bitmasks and MRV heuristic."""

from __future__ import annotations

import time
from typing import Any

Grid = list[list[int]]

FULL_MASK = 0b1111111110  # Bits 1..9

PRESET_PUZZLES: list[dict[str, Any]] = [
    {
        "id": "easy",
        "name": "Easy — Classic Warmup",
        "difficulty": "Easy",
        "grid": [
            [5, 3, 0, 0, 7, 0, 0, 0, 0],
            [6, 0, 0, 1, 9, 5, 0, 0, 0],
            [0, 9, 8, 0, 0, 0, 0, 6, 0],
            [8, 0, 0, 0, 6, 0, 0, 0, 3],
            [4, 0, 0, 8, 0, 3, 0, 0, 1],
            [7, 0, 0, 0, 2, 0, 0, 0, 6],
            [0, 6, 0, 0, 0, 0, 2, 8, 0],
            [0, 0, 0, 4, 1, 9, 0, 0, 5],
            [0, 0, 0, 0, 8, 0, 0, 7, 9],
        ],
    },
    {
        "id": "medium",
        "name": "Medium — Balanced Grid",
        "difficulty": "Medium",
        "grid": [
            [0, 0, 0, 2, 6, 0, 7, 0, 1],
            [6, 8, 0, 0, 7, 0, 0, 9, 0],
            [1, 9, 0, 0, 0, 4, 5, 0, 0],
            [8, 2, 0, 1, 0, 0, 0, 4, 0],
            [0, 0, 4, 6, 0, 2, 9, 0, 0],
            [0, 5, 0, 0, 0, 3, 0, 2, 8],
            [0, 0, 9, 3, 0, 0, 0, 7, 4],
            [0, 4, 0, 0, 5, 0, 0, 3, 6],
            [7, 0, 3, 0, 1, 8, 0, 0, 0],
        ],
    },
    {
        "id": "hard",
        "name": "Hard — Deep Backtrack",
        "difficulty": "Hard",
        "grid": [
            [0, 0, 0, 6, 0, 0, 4, 0, 0],
            [7, 0, 0, 0, 0, 3, 6, 0, 0],
            [0, 0, 0, 0, 9, 1, 0, 8, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 5, 0, 1, 8, 0, 0, 0, 3],
            [0, 0, 0, 3, 0, 6, 0, 4, 5],
            [0, 4, 0, 2, 0, 0, 0, 6, 0],
            [9, 0, 3, 0, 0, 0, 0, 0, 0],
            [0, 2, 0, 0, 0, 0, 1, 0, 0],
        ],
    },
    {
        "id": "expert",
        "name": "Expert — Arto Inkala Inspired",
        "difficulty": "Expert",
        "grid": [
            [8, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 3, 6, 0, 0, 0, 0, 0],
            [0, 7, 0, 0, 9, 0, 2, 0, 0],
            [0, 5, 0, 0, 0, 7, 0, 0, 0],
            [0, 0, 0, 0, 4, 5, 7, 0, 0],
            [0, 0, 0, 1, 0, 0, 0, 3, 0],
            [0, 0, 1, 0, 0, 0, 0, 6, 8],
            [0, 0, 8, 5, 0, 0, 0, 1, 0],
            [0, 9, 0, 0, 0, 0, 4, 0, 0],
        ],
    },
]


def _box_index(row: int, col: int) -> int:
    return (row // 3) * 3 + (col // 3)


def find_conflicts(grid: Grid) -> list[list[int]]:
    """Return sorted [row, col] pairs participating in row/column/box duplicates."""
    conflicts: set[tuple[int, int]] = set()

    # Rows
    for r in range(9):
        seen: dict[int, list[int]] = {}
        for c in range(9):
            v = grid[r][c]
            if v != 0:
                seen.setdefault(v, []).append(c)
        for cols in seen.values():
            if len(cols) > 1:
                for c in cols:
                    conflicts.add((r, c))

    # Columns
    for c in range(9):
        seen = {}
        for r in range(9):
            v = grid[r][c]
            if v != 0:
                seen.setdefault(v, []).append(r)
        for rows in seen.values():
            if len(rows) > 1:
                for r in rows:
                    conflicts.add((r, c))

    # 3x3 Subgrids
    for br in range(0, 9, 3):
        for bc in range(0, 9, 3):
            seen_cells: dict[int, list[tuple[int, int]]] = {}
            for r in range(br, br + 3):
                for c in range(bc, bc + 3):
                    v = grid[r][c]
                    if v != 0:
                        seen_cells.setdefault(v, []).append((r, c))
            for coords in seen_cells.values():
                if len(coords) > 1:
                    for coord in coords:
                        conflicts.add(coord)

    return [[r, c] for r, c in sorted(conflicts)]


def validate_grid_shape(grid: Grid) -> None:
    if len(grid) != 9 or any(len(row) != 9 for row in grid):
        raise ValueError("Grid must be exactly 9x9.")
    for r in range(9):
        for c in range(9):
            v = grid[r][c]
            if isinstance(v, bool) or not isinstance(v, int) or v < 0 or v > 9:
                raise ValueError("All cell values must be integers between 0 and 9.")


def is_complete_and_valid(grid: Grid) -> bool:
    if any(grid[r][c] == 0 for r in range(9) for c in range(9)):
        return False
    return len(find_conflicts(grid)) == 0


def solve_sudoku(grid: Grid) -> dict[str, Any]:
    """Solve a 9x9 Sudoku puzzle using backtracking with MRV heuristic."""
    validate_grid_shape(grid)
    conflicts = find_conflicts(grid)
    if conflicts:
        return {
            "solvable": False,
            "valid": False,
            "conflicts": conflicts,
            "message": "The board has conflicting duplicate digits. Fix highlighted cells first.",
            "solved_grid": None,
            "steps": 0,
            "backtracks": 0,
            "solve_time_ms": 0.0,
        }

    board = [row[:] for row in grid]
    row_mask = [0] * 9
    col_mask = [0] * 9
    box_mask = [0] * 9
    empties: list[tuple[int, int]] = []

    for r in range(9):
        for c in range(9):
            val = board[r][c]
            if val == 0:
                empties.append((r, c))
            else:
                bit = 1 << val
                row_mask[r] |= bit
                col_mask[c] |= bit
                box_mask[_box_index(r, c)] |= bit

    steps = 0
    backtracks = 0
    start = time.perf_counter()

    def backtrack() -> bool:
        nonlocal steps, backtracks

        best_idx = -1
        best_candidates = 0
        best_count = 10

        for idx, (r, c) in enumerate(empties):
            if board[r][c] != 0:
                continue
            used = row_mask[r] | col_mask[c] | box_mask[_box_index(r, c)]
            candidates = FULL_MASK & ~used
            count = candidates.bit_count()
            if count == 0:
                return False
            if count < best_count:
                best_count = count
                best_candidates = candidates
                best_idx = idx
                if count == 1:
                    break

        if best_idx == -1:
            return True

        r, c = empties[best_idx]
        b = _box_index(r, c)
        cand_mask = best_candidates

        while cand_mask:
            bit = cand_mask & -cand_mask
            cand_mask ^= bit
            digit = bit.bit_length() - 1

            steps += 1
            board[r][c] = digit
            row_mask[r] |= bit
            col_mask[c] |= bit
            box_mask[b] |= bit

            if backtrack():
                return True

            backtracks += 1
            board[r][c] = 0
            row_mask[r] ^= bit
            col_mask[c] ^= bit
            box_mask[b] ^= bit

        return False

    solved = backtrack()
    elapsed_ms = round((time.perf_counter() - start) * 1000.0, 3)

    if not solved:
        return {
            "solvable": False,
            "valid": True,
            "conflicts": [],
            "message": "No valid solution exists for this Sudoku puzzle.",
            "solved_grid": None,
            "steps": steps,
            "backtracks": backtracks,
            "solve_time_ms": elapsed_ms,
        }

    return {
        "solvable": True,
        "valid": True,
        "conflicts": [],
        "message": f"Puzzle solved in {elapsed_ms:.2f} ms using {steps:,} steps.",
        "solved_grid": board,
        "steps": steps,
        "backtracks": backtracks,
        "solve_time_ms": elapsed_ms,
    }
