from fastapi.testclient import TestClient

from main import app
from solver import PRESET_PUZZLES, is_complete_and_valid

client = TestClient(app)


def test_health():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_all_presets_solve_cleanly():
    for preset in PRESET_PUZZLES:
        res = client.post("/api/solve", json={"grid": preset["grid"]})
        assert res.status_code == 200, f"Failed preset {preset['id']}"
        data = res.json()
        assert data["solvable"] is True
        solved = data["solved_grid"]
        assert is_complete_and_valid(solved)
        # Ensure original clues are preserved
        for r in range(9):
            for c in range(9):
                orig = preset["grid"][r][c]
                if orig != 0:
                    assert solved[r][c] == orig


def test_conflict_detection():
    grid = [[0] * 9 for _ in range(9)]
    grid[0][0] = 5
    grid[0][5] = 5
    res = client.post("/api/validate", json={"grid": grid})
    assert res.status_code == 200
    assert res.json()["valid"] is False
    assert [0, 0] in res.json()["conflicts"]
    assert [0, 5] in res.json()["conflicts"]

    solve_res = client.post("/api/solve", json={"grid": grid})
    assert solve_res.status_code == 400


def test_unsolvable_grid():
    grid = [[0] * 9 for _ in range(9)]
    # Make cell (0, 8) have no legal digit without immediate row/col/box duplicate
    grid[0][:8] = [1, 2, 3, 4, 5, 6, 7, 8]
    grid[8][8] = 9
    res = client.post("/api/solve", json={"grid": grid})
    assert res.status_code == 400
    assert res.json()["detail"]["valid"] is True
    assert res.json()["detail"]["solvable"] is False


def test_hint_returns_valid_cell():
    grid = PRESET_PUZZLES[0]["grid"]
    res = client.post("/api/hint", json={"grid": grid})
    assert res.status_code == 200
    data = res.json()
    assert 0 <= data["row"] < 9
    assert 0 <= data["col"] < 9
    assert 1 <= data["value"] <= 9
    assert grid[data["row"]][data["col"]] == 0
