"""Generalized backtracking Sudoku solver & random puzzle generator.

Supports:
- Easy:   6x6  (2x3 subgrids)
- Medium: 9x9  (3x3 subgrids)
- Hard:   9x9  (3x3 subgrids, significantly more blank cells)
- Expert: 12x12 (3x4 subgrids)
"""

from __future__ import annotations

import random
import time
from typing import Any

Grid = list[list[int]]

LEVEL_CONFIGS: dict[str, dict[str, Any]] = {
    "easy": {
        "id": "easy",
        "difficulty": "Easy",
        "name": "Easy · 6×6 Grid",
        "size": 6,
        "box_rows": 2,
        "box_cols": 3,
        "min_blanks": 15,
        "max_blanks": 18,
    },
    "medium": {
        "id": "medium",
        "difficulty": "Medium",
        "name": "Medium · 9×9 Grid",
        "size": 9,
        "box_rows": 3,
        "box_cols": 3,
        "min_blanks": 38,
        "max_blanks": 42,
    },
    "hard": {
        "id": "hard",
        "difficulty": "Hard",
        "name": "Hard · 9×9 Grid (Extra Blanks)",
        "size": 9,
        "box_rows": 3,
        "box_cols": 3,
        "min_blanks": 52,
        "max_blanks": 56,
    },
    "expert": {
        "id": "expert",
        "difficulty": "Expert",
        "name": "Expert · 12×12 Grid",
        "size": 12,
        "box_rows": 3,
        "box_cols": 4,
        "min_blanks": 68,
        "max_blanks": 76,
    },
}


def get_box_dims(size: int) -> tuple[int, int]:
    if size == 6:
        return 2, 3
    if size == 9:
        return 3, 3
    if size == 12:
        return 3, 4
    raise ValueError(f"Unsupported grid size: {size}. Supported sizes are 6, 9, and 12.")


def _box_index(row: int, col: int, box_rows: int, box_cols: int, boxes_per_row: int) -> int:
    return (row // box_rows) * boxes_per_row + (col // box_cols)


def _full_mask(size: int) -> int:
    return ((1 << size) - 1) << 1  # bits 1..size


def validate_grid_shape(grid: Grid) -> tuple[int, int, int]:
    size = len(grid)
    box_rows, box_cols = get_box_dims(size)
    if any(len(row) != size for row in grid):
        raise ValueError(f"Grid must be exactly {size}x{size}.")
    for r in range(size):
        for c in range(size):
            v = grid[r][c]
            if isinstance(v, bool) or not isinstance(v, int) or v < 0 or v > size:
                raise ValueError(f"All cell values must be integers between 0 and {size}.")
    return size, box_rows, box_cols


def find_conflicts(grid: Grid) -> list[list[int]]:
    """Return sorted [row, col] pairs participating in row/column/box duplicates."""
    size, box_rows, box_cols = validate_grid_shape(grid)
    conflicts: set[tuple[int, int]] = set()

    # Rows
    for r in range(size):
        seen: dict[int, list[int]] = {}
        for c in range(size):
            v = grid[r][c]
            if v != 0:
                seen.setdefault(v, []).append(c)
        for cols in seen.values():
            if len(cols) > 1:
                for c in cols:
                    conflicts.add((r, c))

    # Columns
    for c in range(size):
        seen = {}
        for r in range(size):
            v = grid[r][c]
            if v != 0:
                seen.setdefault(v, []).append(r)
        for rows in seen.values():
            if len(rows) > 1:
                for r in rows:
                    conflicts.add((r, c))

    # Subgrids
    for br in range(0, size, box_rows):
        for bc in range(0, size, box_cols):
            seen_cells: dict[int, list[tuple[int, int]]] = {}
            for r in range(br, br + box_rows):
                for c in range(bc, bc + box_cols):
                    v = grid[r][c]
                    if v != 0:
                        seen_cells.setdefault(v, []).append((r, c))
            for coords in seen_cells.values():
                if len(coords) > 1:
                    for coord in coords:
                        conflicts.add(coord)

    return [[r, c] for r, c in sorted(conflicts)]


def is_complete_and_valid(grid: Grid) -> bool:
    size, _, _ = validate_grid_shape(grid)
    if any(grid[r][c] == 0 for r in range(size) for c in range(size)):
        return False
    return len(find_conflicts(grid)) == 0


def solve_sudoku(grid: Grid, step_limit: int | None = None) -> dict[str, Any]:
    """Solve a 6x6, 9x9, or 12x12 Sudoku puzzle via bitmask backtracking + MRV."""
    size, box_rows, box_cols = validate_grid_shape(grid)
    conflicts = find_conflicts(grid)
    if conflicts:
        return {
            "solvable": False,
            "valid": False,
            "size": size,
            "box_rows": box_rows,
            "box_cols": box_cols,
            "conflicts": conflicts,
            "message": "The board has conflicting duplicate digits. Fix highlighted cells first.",
            "solved_grid": None,
            "steps": 0,
            "backtracks": 0,
            "solve_time_ms": 0.0,
        }

    boxes_per_row = size // box_cols
    full_mask = _full_mask(size)

    board = [row[:] for row in grid]
    row_mask = [0] * size
    col_mask = [0] * size
    box_mask = [0] * size
    empties: list[tuple[int, int]] = []

    for r in range(size):
        for c in range(size):
            val = board[r][c]
            if val == 0:
                empties.append((r, c))
            else:
                bit = 1 << val
                row_mask[r] |= bit
                col_mask[c] |= bit
                box_mask[_box_index(r, c, box_rows, box_cols, boxes_per_row)] |= bit

    steps = 0
    backtracks = 0
    aborted = False
    start = time.perf_counter()

    def backtrack() -> bool:
        nonlocal steps, backtracks, aborted
        if step_limit is not None and steps >= step_limit:
            aborted = True
            return False

        best_idx = -1
        best_candidates = 0
        best_count = size + 1

        for idx, (r, c) in enumerate(empties):
            if board[r][c] != 0:
                continue
            b = _box_index(r, c, box_rows, box_cols, boxes_per_row)
            used = row_mask[r] | col_mask[c] | box_mask[b]
            candidates = full_mask & ~used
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
        b = _box_index(r, c, box_rows, box_cols, boxes_per_row)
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
            if aborted:
                return False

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
            "size": size,
            "box_rows": box_rows,
            "box_cols": box_cols,
            "conflicts": [],
            "message": "No valid solution exists for this Sudoku puzzle."
            if not aborted
            else "Solver step limit reached on this configuration.",
            "solved_grid": None,
            "steps": steps,
            "backtracks": backtracks,
            "solve_time_ms": elapsed_ms,
        }

    return {
        "solvable": True,
        "valid": True,
        "size": size,
        "box_rows": box_rows,
        "box_cols": box_cols,
        "conflicts": [],
        "message": f"Solved {size}×{size} puzzle in {elapsed_ms:.2f} ms using {steps:,} steps.",
        "solved_grid": board,
        "steps": steps,
        "backtracks": backtracks,
        "solve_time_ms": elapsed_ms,
    }


def _generate_complete_board(size: int, box_rows: int, box_cols: int, rng: random.Random) -> Grid:
    """Generate a guaranteed valid randomized complete Sudoku board via symmetry shuffling."""
    # Canonical cyclic Latin pattern valid for any box_rows * box_cols = size
    def pattern(r: int, c: int) -> int:
        return (box_cols * (r % box_rows) + r // box_rows + c) % size

    def shuffle_groups(group_count: int, group_size: int) -> list[int]:
        groups = list(range(group_count))
        rng.shuffle(groups)
        result: list[int] = []
        for g in groups:
            members = list(range(group_size))
            rng.shuffle(members)
            result.extend(g * group_size + m for m in members)
        return result

    row_bands = size // box_rows
    col_stacks = size // box_cols
    rows = shuffle_groups(row_bands, box_rows)
    cols = shuffle_groups(col_stacks, box_cols)
    digits = list(range(1, size + 1))
    rng.shuffle(digits)

    return [[digits[pattern(r, c)] for c in cols] for r in rows]


def generate_puzzle(difficulty_id: str) -> dict[str, Any]:
    """Generate a fresh random solvable Sudoku puzzle for the given difficulty level."""
    key = difficulty_id.strip().lower()
    if key not in LEVEL_CONFIGS:
        raise ValueError(f"Unknown difficulty '{difficulty_id}'. Choose easy, medium, hard, or expert.")

    cfg = LEVEL_CONFIGS[key]
    size = cfg["size"]
    box_rows = cfg["box_rows"]
    box_cols = cfg["box_cols"]
    rng = random.SystemRandom()

    full_board = _generate_complete_board(size, box_rows, box_cols, rng)
    target_blanks = rng.randint(cfg["min_blanks"], cfg["max_blanks"])

    puzzle = [row[:] for row in full_board]
    coords = [(r, c) for r in range(size) for c in range(size)]
    rng.shuffle(coords)

    # Keep at least 1 clue per row & column so boards remain pleasant and well-balanced
    row_counts = [size] * size
    col_counts = [size] * size
    removed = 0

    for r, c in coords:
        if removed >= target_blanks:
            break
        if row_counts[r] <= 2 or col_counts[c] <= 2:
            continue
        puzzle[r][c] = 0
        row_counts[r] -= 1
        col_counts[c] -= 1
        removed += 1

    # Top up blanks if the row/col guard stopped early
    if removed < target_blanks:
        for r, c in coords:
            if removed >= target_blanks:
                break
            if puzzle[r][c] != 0 and row_counts[r] > 1 and col_counts[c] > 1:
                puzzle[r][c] = 0
                row_counts[r] -= 1
                col_counts[c] -= 1
                removed += 1

    clues = size * size - removed
    seed_tag = rng.randint(1000, 9999)
    return {
        "id": f"{key}-{seed_tag}",
        "level": key,
        "difficulty": cfg["difficulty"],
        "name": f"{cfg['name']} #{seed_tag}",
        "size": size,
        "box_rows": box_rows,
        "box_cols": box_cols,
        "clues": clues,
        "blanks": removed,
        "grid": puzzle,
    }


def list_level_metadata() -> list[dict[str, Any]]:
    return [
        {
            "id": cfg["id"],
            "difficulty": cfg["difficulty"],
            "name": cfg["name"],
            "size": cfg["size"],
            "box_rows": cfg["box_rows"],
            "box_cols": cfg["box_cols"],
            "min_blanks": cfg["min_blanks"],
            "max_blanks": cfg["max_blanks"],
        }
        for cfg in LEVEL_CONFIGS.values()
    ]
