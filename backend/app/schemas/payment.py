
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class PaymentCreate(BaseModel):
    payment_mode: Literal["UPI", "Card", "Net Banking"]
    outcome: Literal["success", "failed", "cancelled"]


class PaymentResponse(BaseModel):
    id: int
    booking_id: int
    payment_mode: str
    status: str
    amount_paid: float
    done_at: datetime

    model_config = ConfigDict(from_attributes=True)
