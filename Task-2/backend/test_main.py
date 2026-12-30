from fastapi.testclient import TestClient

import main as game_module

client = TestClient(game_module.app)


def test_health():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_new_game_difficulties():
    for diff, max_val, tries in [("easy", 100, 6), ("medium", 1000, 9), ("hard", 10000, 13)]:
        res = client.post("/api/new", json={"difficulty": diff})
        assert res.status_code == 200
        data = res.json()
        assert data["max"] == max_val
        assert data["max_attempts"] == tries
        assert data["status"] == "playing"


def test_invalid_difficulty():
    res = client.post("/api/new", json={"difficulty": "impossible"})
    assert res.status_code == 400


def test_win_flow_and_narrowing():
    res = client.post("/api/new", json={"difficulty": "easy"})
    gid = res.json()["game_id"]
    game_module.GAMES[gid]["target"] = 50

    low_res = client.post("/api/guess", json={"game_id": gid, "guess": 25})
    assert low_res.status_code == 200
    assert low_res.json()["direction"] == "low"
    assert low_res.json()["possible_low"] == 26

    # Guessing already eliminated number fails
    dup_res = client.post("/api/guess", json={"game_id": gid, "guess": 10})
    assert dup_res.status_code == 400

    win_res = client.post("/api/guess", json={"game_id": gid, "guess": 50})
    assert win_res.status_code == 200
    assert win_res.json()["won"] is True
    assert win_res.json()["target"] == 50


def test_loss_flow():
    res = client.post("/api/new", json={"difficulty": "easy"})
    gid = res.json()["game_id"]
    game_module.GAMES[gid]["target"] = 100

    for g in [1, 2, 3, 4, 5, 6]:
        r = client.post("/api/guess", json={"game_id": gid, "guess": g})
        assert r.status_code == 200
    final = r.json()
    assert final["lost"] is True
    assert final["target"] == 100
