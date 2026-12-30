from fastapi.testclient import TestClient

from main import app
from solver import generate_puzzle, is_complete_and_valid

client = TestClient(app)


def test_health():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_level_dimensions_and_solvability():
    expected = {
        "easy": (6, 2, 3),
        "medium": (9, 3, 3),
        "hard": (9, 3, 3),
        "expert": (12, 3, 4),
    }
    blanks_by_level = {}
    for level, (size, br, bc) in expected.items():
        gen_res = client.post("/api/generate", json={"difficulty": level})
        assert gen_res.status_code == 200
        puzzle = gen_res.json()
        assert puzzle["size"] == size
        assert puzzle["box_rows"] == br
        assert puzzle["box_cols"] == bc
        blanks_by_level[level] = puzzle["blanks"]

        solve_res = client.post("/api/solve", json={"grid": puzzle["grid"]})
        assert solve_res.status_code == 200, f"Failed solving {level} ({size}x{size})"
        solved = solve_res.json()["solved_grid"]
        assert is_complete_and_valid(solved)

        for r in range(size):
            for c in range(size):
                orig = puzzle["grid"][r][c]
                if orig != 0:
                    assert solved[r][c] == orig

    # Hard (9x9) must have more blank blocks than Medium (9x9)
    assert blanks_by_level["hard"] > blanks_by_level["medium"]


def test_generates_different_patterns_each_time():
    p1 = generate_puzzle("easy")["grid"]
    p2 = generate_puzzle("easy")["grid"]
    p3 = generate_puzzle("easy")["grid"]
    assert not (p1 == p2 == p3)

    m1 = generate_puzzle("medium")["grid"]
    m2 = generate_puzzle("medium")["grid"]
    assert m1 != m2


def test_conflict_detection_and_hint():
    puzzle = generate_puzzle("easy")
    grid = [row[:] for row in puzzle["grid"]]
    grid[0][0] = 4
    grid[0][1] = 4
    val_res = client.post("/api/validate", json={"grid": grid})
    assert val_res.status_code == 200
    assert val_res.json()["valid"] is False
    assert [0, 0] in val_res.json()["conflicts"]

    hint_res = client.post("/api/hint", json={"grid": puzzle["grid"]})
    assert hint_res.status_code == 200
    h = hint_res.json()
    assert 1 <= h["value"] <= 6
    assert puzzle["grid"][h["row"]][h["col"]] == 0
