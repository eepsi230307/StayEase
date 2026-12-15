
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.room import Room
from app.models.hotel import Hotel
from app.models.booking import Booking
from app.models.user import User
from app.utils.token import (
    get_current_hotel_admin,
)
from app.schemas.room import (
    RoomCreate,
    RoomResponse,
    RoomUpdate,
)

router = APIRouter(
    prefix="/rooms",
    tags=["Rooms"]
)


# ---------------- HOTEL OWNERSHIP CHECK ----------------

def check_hotel_access(current_admin: User, hotel_id: int):
    if current_admin.hotel_id != hotel_id:
        raise HTTPException(
            status_code=403,
            detail="You can manage rooms only in your assigned hotel."
        )


# ---------------- CREATE ROOM ----------------

@router.post("/", response_model=RoomResponse)
def create_room(
    room: RoomCreate,
    current_admin: User = Depends(get_current_hotel_admin),
    db: Session = Depends(get_db)
):
    hotel = db.query(Hotel).filter(
        Hotel.id == room.hotel_id,
        Hotel.is_active.is_(True)
    ).first()

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found."
        )

    check_hotel_access(current_admin, hotel.id)

    if room.hourly_extra_bed_pricing not in (
        "free", "per_hour", "flat"
    ):
        raise HTTPException(
            status_code=422,
            detail="Hourly extra-bed pricing must be free, per_hour, or flat."
        )

    new_room = Room(
        room_number=room.room_number,
        room_type=room.room_type,
        ac_type=room.ac_type,
        capacity=room.capacity,
        max_extra_persons=room.max_extra_persons,
        extra_bed_price=room.extra_bed_price,
        overnight_extra_beds_available=room.overnight_extra_beds_available,
        hourly_extra_beds_available=room.hourly_extra_beds_available,
        hourly_extra_bed_pricing=room.hourly_extra_bed_pricing,
        hourly_extra_bed_price=room.hourly_extra_bed_price,
        hourly_price=room.hourly_price,
        price=room.price,
        hotel_id=current_admin.hotel_id
    )

    db.add(new_room)
    db.commit()
    db.refresh(new_room)

    return new_room


# ---------------- GET ONE ROOM - PUBLIC ----------------

@router.get("/{room_id}", response_model=RoomResponse)
def get_room(
    room_id: int,
    db: Session = Depends(get_db)
):
    room = db.query(Room).join(Hotel).filter(
        Room.id == room_id,
        Hotel.is_active.is_(True)
    ).first()

    if room is None:
        raise HTTPException(
            status_code=404,
            detail="Room not found."
        )

    return room


# ---------------- UPDATE ROOM ----------------

@router.patch("/{room_id}", response_model=RoomResponse)
def update_room(
    room_id: int,
    room_data: RoomUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_hotel_admin),
):
    room = db.query(Room).filter(
        Room.id == room_id,
        Room.hotel_id == current_admin.hotel_id
    ).first()

    if room is None:
        raise HTTPException(
            status_code=404,
            detail="Room not found in your hotel."
        )

    if room_data.room_number is not None:
        room.room_number = room_data.room_number

    if room_data.room_type is not None:
        room.room_type = room_data.room_type

    if room_data.ac_type is not None:
        room.ac_type = room_data.ac_type

    if room_data.capacity is not None:
        room.capacity = room_data.capacity

    if room_data.max_extra_persons is not None:
        room.max_extra_persons = room_data.max_extra_persons

    if room_data.extra_bed_price is not None:
        room.extra_bed_price = room_data.extra_bed_price

    if room_data.overnight_extra_beds_available is not None:
        room.overnight_extra_beds_available = (
            room_data.overnight_extra_beds_available
        )

    if room_data.hourly_extra_beds_available is not None:
        room.hourly_extra_beds_available = (
            room_data.hourly_extra_beds_available
        )

    if room_data.hourly_extra_bed_pricing is not None:
        if room_data.hourly_extra_bed_pricing not in (
            "free", "per_hour", "flat"
        ):
            raise HTTPException(
                status_code=422,
                detail="Hourly extra-bed pricing must be free, per_hour, or flat."
            )

        room.hourly_extra_bed_pricing = (
            room_data.hourly_extra_bed_pricing
        )

    if room_data.hourly_extra_bed_price is not None:
        room.hourly_extra_bed_price = (
            room_data.hourly_extra_bed_price
        )

    if room_data.hourly_price is not None:
        room.hourly_price = room_data.hourly_price

    if room_data.price is not None:
        room.price = room_data.price

    if room_data.is_available is not None:
        room.is_available = room_data.is_available

    db.commit()
    db.refresh(room)

    return room


# ---------------- DELETE ROOM ----------------

@router.delete("/{room_id}")
def delete_room(
    room_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_hotel_admin),
):
    room = db.query(Room).filter(
        Room.id == room_id,
        Room.hotel_id == current_admin.hotel_id
    ).first()

    if room is None:
        raise HTTPException(
            status_code=404,
            detail="Room not found in your hotel."
        )

    # Check whether this room has any booking history.
    existing_booking = db.query(Booking).filter(
        Booking.room_id == room_id
    ).first()

    if existing_booking:
        raise HTTPException(
            status_code=400,
            detail=(
                "This room cannot be permanently deleted because "
                "it has booking history. You can mark it as unavailable instead."
            )
        )

    db.delete(room)
    db.commit()

    return {
        "message": "Room deleted successfully."
    }
