from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_health():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_states():
    res = client.get("/api/states")
    assert res.status_code == 200
    data = res.json()
    assert len(data["states"]) == 7
    assert 20 in data["presets_c"]


def test_convert_celsius_to_all():
    res = client.post("/api/convert", json={"value": 0, "unit": "c"})
    assert res.status_code == 200
    data = res.json()
    assert data["celsius"] == 0
    assert data["fahrenheit"] == 32
    assert data["kelvin"] == 273.15
    assert data["state"]["id"] == "cold"


def test_convert_fahrenheit_boiling():
    res = client.post("/api/convert", json={"value": 212, "unit": "f"})
    assert res.status_code == 200
    data = res.json()
    assert abs(data["celsius"] - 100) < 1e-4
    assert abs(data["kelvin"] - 373.15) < 1e-4
    assert data["state"]["id"] == "apocalyptic-heat"


def test_convert_absolute_zero_accepted():
    res = client.post("/api/convert", json={"value": -459.67, "unit": "f"})
    assert res.status_code == 200
    data = res.json()
    assert abs(data["celsius"] - (-273.15)) < 1e-3
    assert data["state"]["id"] == "extreme-freezing"


def test_convert_below_absolute_zero_rejected():
    res = client.post("/api/convert", json={"value": -274, "unit": "c"})
    assert res.status_code == 422
    assert "absolute zero" in res.json()["detail"].lower()


def test_convert_negative_kelvin_rejected():
    res = client.post("/api/convert", json={"value": -1, "unit": "k"})
    assert res.status_code == 422
