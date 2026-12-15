
from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


BookingType = Literal["overnight", "hourly"]


def normalize_datetime(value: datetime) -> datetime:
    """
    Convert timezone-aware datetimes to UTC-naive.
    Keep timezone-naive datetimes unchanged.
    """
    if value.tzinfo is not None:
        value = value.astimezone(timezone.utc).replace(tzinfo=None)

    return value


class HotelBookingResponse(BaseModel):
    id: int
    name: str
    location: str

    model_config = ConfigDict(from_attributes=True)


class RoomBookingResponse(BaseModel):
    id: int
    room_number: str
    room_type: str
    price: float
    hourly_price: float
    hotel: HotelBookingResponse

    model_config = ConfigDict(from_attributes=True)


class BookingCreate(BaseModel):
    room_id: int
    booking_type: BookingType = "overnight"

    check_in: datetime
    check_out: datetime

    duration_hours: float | None = Field(
        default=None,
        gt=0,
        le=24,
    )

    guest_count: int = Field(default=1, ge=1)

    @field_validator("check_in", "check_out")
    @classmethod
    def normalize_booking_dates(cls, value: datetime) -> datetime:
        return normalize_datetime(value)


class BookingResponse(BaseModel):
    id: int
    user_id: int
    booking_type: BookingType
    check_in: datetime
    check_out: datetime
    duration_hours: float | None
    guest_count: int
    extra_beds: int
    total_price: float
    status: str
    created_at: datetime
    expires_at: datetime | None

    room: RoomBookingResponse

    model_config = ConfigDict(from_attributes=True)


class BookingGuestResponse(BaseModel):
    id: int
    name: str
    email: str

    model_config = ConfigDict(from_attributes=True)


class AdminBookingResponse(BookingResponse):
    user: BookingGuestResponse
