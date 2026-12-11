from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


BookingType = Literal["overnight", "hourly", "both"]


class HotelCreate(BaseModel):
    name: str
    location: str
    description: str | None = None

    extra_bed_price: float = Field(
        default=300,
        ge=0
    )

    booking_type: BookingType = "overnight"


class HotelResponse(BaseModel):
    id: int
    name: str
    location: str
    description: str | None = None

    extra_bed_price: float
    booking_type: BookingType

    model_config = ConfigDict(from_attributes=True)


class HotelUpdate(BaseModel):
    name: str | None = None
    location: str | None = None
    description: str | None = None

    extra_bed_price: float | None = Field(
        default=None,
        ge=0
    )

    booking_type: BookingType | None = None