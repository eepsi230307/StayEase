
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, and_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.hotel import Hotel
from app.models.room import Room
from app.models.user import User
from app.models.booking import Booking
from app.models.review import Review

from app.schemas.hotel import (
    HotelCreate,
    HotelResponse,
    HotelUpdate,
)
from app.schemas.room import RoomResponse

from app.utils.token import (
    get_current_admin,
    get_current_hotel_admin,
)


router = APIRouter(
    prefix="/hotels",
    tags=["Hotels"]
)


# =========================================
# REQUEST SCHEMA: HOTEL EXTRA-BED PRICE
# =========================================

class HotelExtraBedPriceUpdate(BaseModel):
    extra_bed_price: float = Field(gt=0)


# =========================================
# CREATE HOTEL - PLATFORM ADMIN
# =========================================

@router.post("/", response_model=HotelResponse)
def create_hotel(
    hotel: HotelCreate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    new_hotel = Hotel(
        name=hotel.name,
        location=hotel.location,
        description=hotel.description,
        extra_bed_price=hotel.extra_bed_price,
        booking_type=hotel.booking_type,
        is_active=True,
    )

    db.add(new_hotel)
    db.commit()
    db.refresh(new_hotel)

    return new_hotel


# =========================================
# GET / SEARCH ACTIVE HOTELS - PUBLIC
# =========================================

@router.get("/", response_model=list[HotelResponse])
def get_hotels(
    location: str | None = None,
    name: str | None = None,
    min_price: float | None = None,
    max_price: float | None = None,
    room_type: str | None = None,
    booking_type: str | None = None,
    sort: str | None = None,
    page: int = 1,
    limit: int = 10,
    db: Session = Depends(get_db)
):
    query = db.query(Hotel).filter(
        Hotel.is_active.is_(True)
    )

    if (
        min_price is not None
        and max_price is not None
        and min_price > max_price
    ):
        raise HTTPException(
            status_code=400,
            detail="Minimum price cannot be greater than maximum price"
        )

    if booking_type is not None and booking_type not in [
        "overnight",
        "hourly",
        "both"
    ]:
        raise HTTPException(
            status_code=400,
            detail="booking_type must be overnight, hourly, or both"
        )

    if location is not None:
        query = query.filter(
            Hotel.location.ilike(f"%{location}%")
        )

    if name is not None:
        query = query.filter(
            Hotel.name.ilike(f"%{name}%")
        )

    if booking_type is not None:
        if booking_type == "both":
            query = query.filter(
                Hotel.booking_type == "both"
            )
        else:
            query = query.filter(
                Hotel.booking_type.in_([booking_type, "both"])
            )

    needs_room = (
        min_price is not None
        or max_price is not None
        or room_type is not None
        or sort in ["low", "high"]
    )

    if needs_room:
        query = query.join(Room)

    if min_price is not None:
        query = query.filter(
            Room.price >= min_price
        )

    if max_price is not None:
        query = query.filter(
            Room.price <= max_price
        )

    if room_type is not None:
        query = query.filter(
            Room.room_type.ilike(f"%{room_type}%")
        )

    if sort == "low":
        query = (
            query
            .group_by(Hotel.id)
            .order_by(func.min(Room.price).asc())
        )

    elif sort == "high":
        query = (
            query
            .group_by(Hotel.id)
            .order_by(func.max(Room.price).desc())
        )

    elif sort == "rating":
        query = (
            query
            .outerjoin(Room)
            .outerjoin(Booking, Room.id == Booking.room_id)
            .outerjoin(Review, Booking.id == Review.booking_id)
            .group_by(Hotel.id)
            .order_by(
                func.avg(Review.rating).desc().nullslast()
            )
        )

    else:
        query = query.distinct()

    if page < 1:
        raise HTTPException(
            status_code=400,
            detail="Page must be greater than 0"
        )

    if limit < 1 or limit > 100:
        raise HTTPException(
            status_code=400,
            detail="Limit must be between 1 and 100"
        )

    offset = (page - 1) * limit

    query = query.offset(offset).limit(limit)

    return query.all()


# =========================================
# ADMIN: VIEW ARCHIVED HOTELS
# =========================================

@router.get(
    "/admin/archived",
    response_model=list[HotelResponse]
)
def get_archived_hotels(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    return db.query(Hotel).filter(
        Hotel.is_active.is_(False)
    ).all()


# =========================================
# ADMIN: RESTORE ARCHIVED HOTEL
# =========================================

@router.patch(
    "/admin/{hotel_id}/restore",
    response_model=HotelResponse
)
def restore_hotel(
    hotel_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    hotel = db.query(Hotel).filter(
        Hotel.id == hotel_id
    ).first()

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found"
        )

    if hotel.is_active:
        raise HTTPException(
            status_code=400,
            detail="Hotel is already active"
        )

    hotel.is_active = True

    db.commit()
    db.refresh(hotel)

    return hotel


# =========================================
# HOTEL ADMIN: VIEW ASSIGNED HOTEL
# =========================================

@router.get(
    "/hotel-admin/my-hotel",
    response_model=HotelResponse
)
def get_my_hotel(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_hotel_admin)
):
    hotel = db.query(Hotel).filter(
        Hotel.id == current_admin.hotel_id,
        Hotel.is_active.is_(True)
    ).first()

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Assigned hotel not found"
        )

    return hotel


# =========================================
# HOTEL ADMIN: UPDATE OWN HOTEL EXTRA-BED PRICE
# =========================================

@router.patch("/hotel-admin/my-hotel/extra-bed-price")
def update_my_hotel_extra_bed_price(
    price_data: HotelExtraBedPriceUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_hotel_admin)
):
    hotel = db.query(Hotel).filter(
        Hotel.id == current_admin.hotel_id,
        Hotel.is_active.is_(True)
    ).first()

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Assigned hotel not found or is archived."
        )

    hotel.extra_bed_price = price_data.extra_bed_price

    db.commit()
    db.refresh(hotel)

    return {
        "message": "Extra-bed price updated successfully.",
        "hotel_id": hotel.id,
        "extra_bed_price": hotel.extra_bed_price
    }


# =========================================
# HOTEL ADMIN: VIEW OWN HOTEL ROOMS
# =========================================

@router.get(
    "/hotel-admin/my-hotel/rooms",
    response_model=list[RoomResponse]
)
def get_my_hotel_rooms(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_hotel_admin)
):
    rooms = db.query(Room).join(Hotel).filter(
        Room.hotel_id == current_admin.hotel_id,
        Hotel.is_active.is_(True)
    ).all()

    return rooms


# =========================================
# GET A SINGLE ACTIVE HOTEL - PUBLIC
# =========================================

@router.get("/{hotel_id}", response_model=HotelResponse)
def get_hotel(
    hotel_id: int,
    db: Session = Depends(get_db)
):
    hotel = db.query(Hotel).filter(
        Hotel.id == hotel_id,
        Hotel.is_active.is_(True)
    ).first()

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found"
        )

    return hotel


# =========================================
# GET ALL ROOMS OF AN ACTIVE HOTEL - PUBLIC
# =========================================

@router.get(
    "/{hotel_id}/rooms",
    response_model=list[RoomResponse]
)
def get_rooms_of_hotel(
    hotel_id: int,
    db: Session = Depends(get_db)
):
    hotel = db.query(Hotel).filter(
        Hotel.id == hotel_id,
        Hotel.is_active.is_(True)
    ).first()

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found"
        )

    return hotel.rooms


# =========================================
# GET AVAILABLE ROOMS - OVERNIGHT BOOKINGS
# =========================================

@router.get(
    "/{hotel_id}/available-rooms",
    response_model=list[RoomResponse]
)
def get_available_rooms(
    hotel_id: int,
    check_in: date,
    check_out: date,
    db: Session = Depends(get_db)
):
    if check_out <= check_in:
        raise HTTPException(
            status_code=400,
            detail="Check-out date must be after check-in date."
        )

    hotel = db.query(Hotel).filter(
        Hotel.id == hotel_id,
        Hotel.is_active.is_(True)
    ).first()

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found"
        )

    if hotel.booking_type == "hourly":
        raise HTTPException(
            status_code=400,
            detail="This hotel only supports hourly bookings."
        )

    rooms = db.query(Room).filter(
        Room.hotel_id == hotel_id,
        Room.is_available.is_(True)
    ).all()

    booked_rooms = db.query(
        Booking.room_id
    ).join(Room).filter(
        Room.hotel_id == hotel_id,
        Booking.check_in < check_out,
        Booking.check_out > check_in,
        or_(
            Booking.status == "confirmed",
            and_(
                Booking.status == "pending",
                Booking.expires_at > func.now()
            )
        )
    ).all()

    booked_room_ids = {
        room_id for (room_id,) in booked_rooms
    }

    available_rooms = [
        room
        for room in rooms
        if room.id not in booked_room_ids
    ]

    return available_rooms


# =========================================
# UPDATE HOTEL - PLATFORM ADMIN
# =========================================

@router.patch("/{hotel_id}", response_model=HotelResponse)
def update_hotel(
    hotel_id: int,
    hotel_data: HotelUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    hotel = db.query(Hotel).filter(
        Hotel.id == hotel_id
    ).first()

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found"
        )

    if hotel_data.name is not None:
        hotel.name = hotel_data.name

    if hotel_data.location is not None:
        hotel.location = hotel_data.location

    if hotel_data.description is not None:
        hotel.description = hotel_data.description

    if hotel_data.booking_type is not None:
        hotel.booking_type = hotel_data.booking_type

    db.commit()
    db.refresh(hotel)

    return hotel


# =========================================
# ARCHIVE HOTEL - PLATFORM ADMIN
# Existing DELETE URL retained for frontend
# =========================================

@router.delete("/{hotel_id}")
def archive_hotel(
    hotel_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    hotel = db.query(Hotel).filter(
        Hotel.id == hotel_id
    ).first()

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found"
        )

    if not hotel.is_active:
        raise HTTPException(
            status_code=400,
            detail="Hotel is already archived"
        )

    hotel.is_active = False

    db.commit()

    return {
        "message": "Hotel archived successfully"
    }
