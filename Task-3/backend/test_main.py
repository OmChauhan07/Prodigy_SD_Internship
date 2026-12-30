from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from database import get_db, make_engine
from main import app
from storage import init_database


def make_test_client(tmp_path: Path) -> TestClient:
    db_file = tmp_path / "test_contacts.db"
    test_engine = make_engine(f"sqlite:///{db_file.as_posix()}")
    init_database(test_engine, db_file=db_file, legacy_json=None, seed_if_new=True)
    TestingSession = sessionmaker(bind=test_engine, autoflush=False, autocommit=False)

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    return TestClient(app)


def test_contacts_crud(tmp_path: Path):
    client = make_test_client(tmp_path)
    try:
        # Initial seed contains 5 contacts
        res = client.get("/api/contacts")
        assert res.status_code == 200
        assert res.json()["total_all"] == 5

        # Create
        created = client.post(
            "/api/contacts",
            json={
                "name": "Ada Lovelace",
                "phone": "+44 20 7946 0958",
                "email": "ada@example.com",
            },
        )
        assert created.status_code == 201
        cid = created.json()["id"]

        # Duplicate email rejected
        dup = client.post(
            "/api/contacts",
            json={
                "name": "Ada Duplicate",
                "phone": "+44 20 7946 0000",
                "email": "ADA@example.com",
            },
        )
        assert dup.status_code == 409

        # Search
        search = client.get("/api/contacts?search=lovelace")
        assert search.status_code == 200
        assert len(search.json()["contacts"]) == 1

        # Update
        upd = client.put(f"/api/contacts/{cid}", json={"name": "Augusta Ada"})
        assert upd.status_code == 200
        assert upd.json()["name"] == "Augusta Ada"

        # Delete
        deleted = client.delete(f"/api/contacts/{cid}")
        assert deleted.status_code == 200
        missing = client.get(f"/api/contacts/{cid}")
        assert missing.status_code == 404
    finally:
        app.dependency_overrides.clear()
