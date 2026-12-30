"""SQLAlchemy-backed contact repository using SQLite."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from sqlalchemy import asc, desc, select
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from database import Base, DATA_DIR, DB_FILE
from models import ContactModel
from schemas import Contact, ContactCreate, ContactUpdate, SortOption

LEGACY_JSON_FILE = DATA_DIR / "contacts.json"


class ContactNotFoundError(Exception):
    """Raised when a contact ID does not exist."""


class DuplicateContactError(Exception):
    """Raised when a contact with the same email already exists."""


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _default_seed_records() -> list[dict[str, str]]:
    now = _utc_now_iso()
    samples = [
        ("Aarav Mehta", "+91 98201 44512", "aarav.mehta@example.com"),
        ("Clara Bennett", "+1 (415) 555-0194", "clara.bennett@example.com"),
        ("Kenji Takahashi", "+81 90-1234-5678", "kenji.takahashi@example.com"),
        ("Maya Lin", "+1 (212) 555-0148", "maya.lin@example.com"),
        ("Rohan Kulkarni", "+91 97654 21089", "rohan.kulkarni@example.com"),
    ]
    return [
        {
            "id": uuid.uuid4().hex[:12],
            "name": name,
            "phone": phone,
            "email": email,
            "created_at": now,
            "updated_at": now,
        }
        for name, phone, email in samples
    ]


def _load_legacy_json_records(json_path: Path) -> list[dict[str, str]]:
    if not json_path.is_file():
        return []
    try:
        data = json.loads(json_path.read_text(encoding="utf-8"))
        if isinstance(data, list):
            return [item for item in data if isinstance(item, dict) and item.get("email")]
    except Exception:
        return []
    return []


def init_database(
    target_engine: Engine,
    db_file: Path = DB_FILE,
    legacy_json: Optional[Path] = LEGACY_JSON_FILE,
    seed_if_new: bool = True,
) -> None:
    """Create SQLite schema and seed once when creating a fresh database."""
    db_file.parent.mkdir(parents=True, exist_ok=True)
    is_new_db = not db_file.exists() or db_file.stat().st_size == 0

    Base.metadata.create_all(bind=target_engine)

    if is_new_db and seed_if_new:
        legacy_records = _load_legacy_json_records(legacy_json) if legacy_json else []
        initial = legacy_records if legacy_records else _default_seed_records()
        factory = sessionmaker(bind=target_engine, autoflush=False, autocommit=False)
        with factory() as session:
            seen_emails: set[str] = set()
            for item in initial:
                email = str(item.get("email", "")).strip().lower()
                if not email or email in seen_emails:
                    continue
                seen_emails.add(email)
                now = _utc_now_iso()
                session.add(
                    ContactModel(
                        id=str(item.get("id") or uuid.uuid4().hex[:12]),
                        name=str(item.get("name") or "").strip(),
                        phone=str(item.get("phone") or "").strip(),
                        email=email,
                        created_at=str(item.get("created_at") or now),
                        updated_at=str(item.get("updated_at") or now),
                    )
                )
            session.commit()


def _to_schema(model: ContactModel) -> Contact:
    return Contact(
        id=model.id,
        name=model.name,
        phone=model.phone,
        email=model.email,
        created_at=model.created_at,
        updated_at=model.updated_at,
    )


def _matches_search(model: ContactModel, query: str) -> bool:
    if not query:
        return True
    q = query.lower()
    q_digits = "".join(ch for ch in q if ch.isdigit())
    phone_digits = "".join(ch for ch in model.phone if ch.isdigit())
    if q in model.name.lower() or q in model.email.lower() or q in model.phone.lower():
        return True
    if q_digits and len(q_digits) >= 3 and q_digits in phone_digits:
        return True
    return False


class ContactRepository:
    """Data access helpers operating on a SQLAlchemy Session."""

    @staticmethod
    def list_contacts(
        db: Session,
        search: Optional[str] = None,
        sort: SortOption = "name_asc",
    ) -> tuple[list[Contact], int]:
        stmt = select(ContactModel)
        if sort == "name_asc":
            stmt = stmt.order_by(asc(ContactModel.name), asc(ContactModel.email))
        elif sort == "name_desc":
            stmt = stmt.order_by(desc(ContactModel.name), desc(ContactModel.email))
        elif sort == "newest":
            stmt = stmt.order_by(desc(ContactModel.created_at), desc(ContactModel.updated_at))
        else:
            stmt = stmt.order_by(asc(ContactModel.created_at), asc(ContactModel.updated_at))

        rows = list(db.scalars(stmt).all())
        if sort == "name_asc":
            rows.sort(key=lambda r: (r.name.lower(), r.email))
        elif sort == "name_desc":
            rows.sort(key=lambda r: (r.name.lower(), r.email), reverse=True)

        total_all = len(rows)
        query = (search or "").strip()
        filtered = [r for r in rows if _matches_search(r, query)]
        return [_to_schema(r) for r in filtered], total_all

    @staticmethod
    def get_contact(db: Session, contact_id: str) -> Contact:
        record = db.get(ContactModel, contact_id)
        if record is None:
            raise ContactNotFoundError(f"Contact '{contact_id}' was not found.")
        return _to_schema(record)

    @staticmethod
    def create_contact(db: Session, payload: ContactCreate) -> Contact:
        email_lower = str(payload.email).lower()
        existing = db.scalar(select(ContactModel).where(ContactModel.email == email_lower))
        if existing is not None:
            raise DuplicateContactError(
                f"A contact with email '{payload.email}' already exists."
            )

        now = _utc_now_iso()
        record = ContactModel(
            id=uuid.uuid4().hex[:12],
            name=payload.name,
            phone=payload.phone,
            email=email_lower,
            created_at=now,
            updated_at=now,
        )
        db.add(record)
        try:
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            raise DuplicateContactError(
                f"A contact with email '{payload.email}' already exists."
            ) from exc
        db.refresh(record)
        return _to_schema(record)

    @staticmethod
    def update_contact(db: Session, contact_id: str, payload: ContactUpdate) -> Contact:
        record = db.get(ContactModel, contact_id)
        if record is None:
            raise ContactNotFoundError(f"Contact '{contact_id}' was not found.")

        updates = payload.model_dump(exclude_unset=True)
        if "email" in updates and updates["email"] is not None:
            new_email = str(updates["email"]).lower()
            duplicate = db.scalar(
                select(ContactModel).where(
                    ContactModel.email == new_email,
                    ContactModel.id != contact_id,
                )
            )
            if duplicate is not None:
                raise DuplicateContactError(
                    f"Another contact with email '{new_email}' already exists."
                )
            record.email = new_email

        if "name" in updates and updates["name"] is not None:
            record.name = updates["name"]
        if "phone" in updates and updates["phone"] is not None:
            record.phone = updates["phone"]

        record.updated_at = _utc_now_iso()
        try:
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            raise DuplicateContactError("Email already belongs to another contact.") from exc
        db.refresh(record)
        return _to_schema(record)

    @staticmethod
    def delete_contact(db: Session, contact_id: str) -> Contact:
        record = db.get(ContactModel, contact_id)
        if record is None:
            raise ContactNotFoundError(f"Contact '{contact_id}' was not found.")
        snapshot = _to_schema(record)
        db.delete(record)
        db.commit()
        return snapshot
