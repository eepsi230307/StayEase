from pydantic import BaseModel, ConfigDict, Field


class RoomCreate(BaseModel):
    room_number: str
    room_type: str
    ac_type: str

    # Normal capacity
    capacity: int = Field(gt=0)

    # Additional guests allowed
    max_extra_persons: int = Field(ge=0)

    # Extra-bed price per bed, per night
    extra_bed_price: float = Field(ge=0)

    # Price per hour for hourly bookings
    hourly_price: float = Field(default=0, ge=0)

    overnight_extra_beds_available: bool = True
    hourly_extra_beds_available: bool = False
    hourly_extra_bed_pricing: str = "free"
    hourly_extra_bed_price: float = Field(default=0, ge=0)

    # Price per night for overnight bookings
    price: float = Field(gt=0)

    hotel_id: int


class RoomResponse(BaseModel):
    id: int
    room_number: str
    room_type: str
    ac_type: str
    capacity: int
    max_extra_persons: int
    extra_bed_price: float
    overnight_extra_beds_available: bool = True
    hourly_extra_beds_available: bool = False
    hourly_extra_bed_pricing: str = "free"
    hourly_extra_bed_price: float = 0
    hourly_price: float
    price: float
    is_available: bool
    hotel_id: int

    model_config = ConfigDict(from_attributes=True)


class RoomUpdate(BaseModel):
    room_number: str | None = None
    room_type: str | None = None
    ac_type: str | None = None

    capacity: int | None = Field(default=None, gt=0)
    max_extra_persons: int | None = Field(default=None, ge=0)
    extra_bed_price: float | None = Field(default=None, ge=0)
    overnight_extra_beds_available: bool | None = None
    hourly_extra_beds_available: bool | None = None
    hourly_extra_bed_pricing: str | None = None
    hourly_extra_bed_price: float | None = Field(default=None, ge=0)

    # Optional hourly price update
    hourly_price: float | None = Field(default=None, ge=0)

    price: float | None = Field(default=None, gt=0)
    is_available: bool | None = None