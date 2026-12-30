"""Pydantic schemas and validation rules for the Contact Management System."""

from __future__ import annotations

import re
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

PHONE_ALLOWED_RE = re.compile(r"^[0-9+\-().\s]+$")

SortOption = Literal["name_asc", "name_desc", "newest", "oldest"]


def _validate_name(value: str) -> str:
    cleaned = " ".join(value.strip().split())
    if not cleaned:
        raise ValueError("Name cannot be empty.")
    if len(cleaned) > 100:
        raise ValueError("Name must be 100 characters or fewer.")
    return cleaned


def _validate_phone(value: str) -> str:
    cleaned = " ".join(value.strip().split())
    if not cleaned:
        raise ValueError("Phone number cannot be empty.")
    if len(cleaned) > 25:
        raise ValueError("Phone number must be 25 characters or fewer.")
    if not PHONE_ALLOWED_RE.match(cleaned):
        raise ValueError(
            "Phone number can only contain digits, spaces, +, -, parentheses, and dots."
        )
    digits = [ch for ch in cleaned if ch.isdigit()]
    if len(digits) < 7 or len(digits) > 15:
        raise ValueError("Phone number must contain between 7 and 15 digits.")
    return cleaned


class ContactBase(BaseModel):
    name: str = Field(..., description="Full name of the contact")
    phone: str = Field(..., description="Contact phone number")
    email: EmailStr = Field(..., description="Contact email address")

    @field_validator("name")
    @classmethod
    def check_name(cls, value: str) -> str:
        return _validate_name(value)

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value: str) -> str:
        return _validate_phone(value)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip().lower()
        return value


class ContactCreate(ContactBase):
    """Payload for creating a new contact."""


class ContactUpdate(BaseModel):
    """Payload for updating an existing contact (supports full or partial updates)."""

    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None

    @field_validator("name")
    @classmethod
    def check_name(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        return _validate_name(value)

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        return _validate_phone(value)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip().lower()
        return value


class Contact(ContactBase):
    id: str
    created_at: str
    updated_at: str


class ContactListResponse(BaseModel):
    contacts: list[Contact]
    total: int
    total_all: int
    storage_file: str


class DeleteResponse(BaseModel):
    deleted: Contact
    message: str
