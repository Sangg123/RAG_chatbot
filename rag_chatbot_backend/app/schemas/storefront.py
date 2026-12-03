from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.services.order_service import is_valid_phone, normalize_phone


class StorefrontProduct(BaseModel):
    id: str
    name: str
    description: str
    category: str
    price: int
    emoji: str
    badge: str | None = None


class StorefrontCustomer(BaseModel):
    id: UUID
    username: str
    email: str
    role: str
    is_active: bool

    model_config = {"from_attributes": True}


class StorefrontOrderItemCreate(BaseModel):
    product_id: str = Field(min_length=1, max_length=64)
    quantity: int = Field(default=1, ge=1, le=99)


class StorefrontOrderCreate(BaseModel):
    user_id: UUID
    customer_name: str = Field(min_length=2, max_length=255)
    customer_phone: str = Field(min_length=8, max_length=32)
    shipping_address: str = Field(min_length=5, max_length=500)
    payment_method: Literal["COD", "BANK_TRANSFER"] = "COD"
    note: str | None = Field(default=None, max_length=1000)
    items: list[StorefrontOrderItemCreate] = Field(min_length=1, max_length=50)

    @field_validator("customer_name", "shipping_address")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()

    @field_validator("customer_phone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        normalized = normalize_phone(value)
        if not is_valid_phone(normalized):
            raise ValueError("Số điện thoại phải là số Việt Nam 10 chữ số, ví dụ 0901234567.")
        return normalized


class StorefrontOrderItemResponse(BaseModel):
    product_name: str
    quantity: int
    unit_price: float
    line_total: float


class StorefrontOrderResponse(BaseModel):
    order_code: str
    user_id: UUID
    customer_username: str
    customer_name: str
    customer_phone: str
    shipping_address: str
    status: str
    status_label: str
    payment_method: str | None = None
    payment_status: str | None = None
    payment_status_label: str | None = None
    items: list[StorefrontOrderItemResponse]
    item_count: int
    subtotal: float
    shipping_fee: float
    total_amount: float
    currency: str = "VND"
    ordered_at: datetime
    estimated_delivery: datetime | None = None
    note: str | None = None
