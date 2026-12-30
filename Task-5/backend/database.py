"""SQLAlchemy database setup for Task-05 Web Scraper."""

from __future__ import annotations

from collections.abc import Generator
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

DATA_DIR = Path(__file__).resolve().parent / "data"
DB_FILE = DATA_DIR / "scraper.db"
CSV_FILE = DATA_DIR / "products.csv"
DATABASE_URL = f"sqlite:///{DB_FILE.as_posix()}"


class Base(DeclarativeBase):
    """Base class for SQLAlchemy ORM models."""


def make_engine(database_url: str = DATABASE_URL):
    return create_engine(
        database_url,
        connect_args={"check_same_thread": False},
        future=True,
    )


engine = make_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def init_db(target_engine=engine) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=target_engine)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
