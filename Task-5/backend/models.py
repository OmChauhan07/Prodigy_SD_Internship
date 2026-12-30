"""SQLAlchemy ORM models for scraped e-commerce products and scrape runs."""

from __future__ import annotations

from sqlalchemy import Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


class ScrapeRunModel(Base):
    __tablename__ = "scrape_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    source_url: Mapped[str] = mapped_column(String(512), nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    pages_scraped: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    products_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    csv_file: Mapped[str] = mapped_column(String(255), nullable=False, default="products.csv")
    created_at: Mapped[str] = mapped_column(String(40), nullable=False)

    products: Mapped[list[ProductModel]] = relationship(
        back_populates="run",
        cascade="all, delete-orphan",
    )


class ProductModel(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("scrape_runs.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(512), nullable=False, index=True)
    price: Mapped[str] = mapped_column(String(40), nullable=False)
    price_value: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    currency: Mapped[str] = mapped_column(String(8), nullable=False, default="GBP")
    rating: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    rating_label: Mapped[str] = mapped_column(String(20), nullable=False)
    availability: Mapped[str] = mapped_column(String(80), nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    product_url: Mapped[str] = mapped_column(String(512), nullable=False)
    scraped_at: Mapped[str] = mapped_column(String(40), nullable=False)

    run: Mapped[ScrapeRunModel] = relationship(back_populates="products")
