
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.booking import Booking
from app.models.room import Room
from app.models.user import User
from app.models.payment import Payment
from app.schemas.booking import (
    BookingCreate,
    BookingResponse,
    AdminBookingResponse,
    normalize_datetime,
)
from app.utils.token import (
    get_current_user,
    get_current_hotel_admin,
)


router = APIRouter(
    prefix="/bookings",
    tags=["Bookings"],
)


# ---------------- CUSTOMER ACCESS ----------------

def get_customer(current_user=Depends(get_current_user)):
    if current_user.role != "user":
        raise HTTPException(
            status_code=403,
            detail="Only customers can access this feature",
        )
    return current_user


# ---------------- HOTEL ADMIN ACCESS ----------------

def get_booking_admin(
    current_admin: User = Depends(get_current_hotel_admin),
):
    # Platform Admin is intentionally not allowed here.
    return current_admin


# ---------------- REFUND HELPER ----------------

def refund_booking_payment(db: Session, booking_id: int):
    successful_payments = (
        db.query(Payment)
        .filter(
            Payment.booking_id == booking_id,
            Payment.status == "successful",
        )
        .all()
    )

    for payment in successful_payments:
        payment.status = "refunded"


# ---------------- CREATE BOOKING ----------------

@router.post("/", response_model=BookingResponse)
def create_booking(
    booking: BookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_customer),
):
    # Lock the room row to prevent simultaneous booking requests.
    room = (
        db.query(Room)
        .filter(Room.id == booking.room_id)
        .with_for_update()
        .first()
    )

    if room is None:
        raise HTTPException(
            status_code=404,
            detail="Room not found",
        )

    # Do not allow bookings for unavailable rooms.
    if not room.is_available:
        raise HTTPException(
            status_code=400,
            detail="This room is currently unavailable.",
        )

    hotel = room.hotel

    if hotel is None:
        raise HTTPException(
            status_code=400,
            detail="This room is not associated with a hotel.",
        )

    # Do not allow bookings at archived hotels.
    if not hotel.is_active:
        raise HTTPException(
            status_code=404,
            detail="This hotel is currently unavailable.",
        )

    # Check supported booking type.
    if hotel.booking_type not in (booking.booking_type, "both"):
        raise HTTPException(
            status_code=400,
            detail=(
                f"This hotel does not support "
                f"{booking.booking_type} bookings."
            ),
        )

    if booking.check_in <= datetime.now():
        raise HTTPException(
            status_code=400,
            detail="Check-in must be in the future.",
        )

    if booking.check_out <= booking.check_in:
        raise HTTPException(
            status_code=400,
            detail="Check-out must be after check-in.",
        )

    # Check overlapping confirmed and active pending bookings.
    now = datetime.now(timezone.utc)

    existing_booking = (
        db.query(Booking)
        .filter(
            Booking.room_id == booking.room_id,
            Booking.check_in < booking.check_out,
            Booking.check_out > booking.check_in,
            or_(
                Booking.status == "confirmed",
                and_(
                    Booking.status == "pending",
                    Booking.expires_at > now,
                ),
            ),
        )
        .first()
    )

    if existing_booking:
        raise HTTPException(
            status_code=409,
            detail=(
                "Room is already reserved for the selected time. "
                "Please choose another time or date."
            ),
        )

    # ---------------- HOURLY BOOKING ----------------

    if booking.booking_type == "hourly":

        if booking.duration_hours is None:
            raise HTTPException(
                status_code=400,
                detail="Duration is required for hourly bookings.",
            )

        if not 0 < booking.duration_hours <= 24:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Hourly booking duration must be over 0 "
                    "and at most 24 hours."
                ),
            )

        actual_duration = (
            booking.check_out - booking.check_in
        ).total_seconds() / 3600

        if abs(actual_duration - booking.duration_hours) > 0.01:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Duration does not match the check-in "
                    "and check-out times."
                ),
            )

        if room.hourly_price <= 0:
            raise HTTPException(
                status_code=400,
                detail="Hourly booking is not available for this room.",
            )

        max_guests = room.capacity + (
            room.max_extra_persons
            if room.hourly_extra_beds_available
            else 0
        )

        if booking.guest_count > max_guests:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"This room allows a maximum of {max_guests} "
                    "guests for hourly bookings."
                ),
            )

        extra_beds = max(
            0,
            booking.guest_count - room.capacity,
        )

        if extra_beds and not room.hourly_extra_beds_available:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Extra beds are not available for "
                    "hourly bookings in this room."
                ),
            )

        total_price = room.hourly_price * actual_duration

        if extra_beds:
            if room.hourly_extra_bed_pricing == "per_hour":
                total_price += (
                    extra_beds
                    * room.hourly_extra_bed_price
                    * actual_duration
                )

            elif room.hourly_extra_bed_pricing == "flat":
                total_price += (
                    extra_beds * room.hourly_extra_bed_price
                )

        duration_hours = actual_duration

    # ---------------- OVERNIGHT BOOKING ----------------

    else:

        if booking.check_in.date() >= booking.check_out.date():
            raise HTTPException(
                status_code=400,
                detail="Overnight check-out must be on a later date.",
            )

        max_guests = room.capacity + (
            room.max_extra_persons
            if room.overnight_extra_beds_available
            else 0
        )

        if booking.guest_count > max_guests:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"This room allows a maximum of {max_guests} guests, "
                    "including extra beds."
                ),
            )

        extra_beds = max(
            0,
            booking.guest_count - room.capacity,
        )

        if extra_beds and not room.overnight_extra_beds_available:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Extra beds are not available for "
                    "overnight bookings in this room."
                ),
            )

        nights = (
            booking.check_out.date() - booking.check_in.date()
        ).days

        total_price = (
            room.price + extra_beds * room.extra_bed_price
        ) * nights

        duration_hours = None

    # ---------------- SAVE BOOKING ----------------

    now = datetime.now(timezone.utc)

    new_booking = Booking(
        user_id=current_user.id,
        room_id=booking.room_id,
        booking_type=booking.booking_type,
        check_in=booking.check_in,
        check_out=booking.check_out,
        duration_hours=duration_hours,
        guest_count=booking.guest_count,
        extra_beds=extra_beds,
        total_price=total_price,
        status="pending",
        created_at=now,
        expires_at=now + timedelta(minutes=15),
    )

    db.add(new_booking)

    try:
        db.commit()
        db.refresh(new_booking)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to create booking.",
        )

    return new_booking


# ---------------- CHECK ROOM AVAILABILITY ----------------

@router.get("/availability")
def check_room_availability(
    room_id: int,
    booking_type: str,
    check_in: datetime,
    check_out: datetime,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_customer),
):
    if booking_type not in ("hourly", "overnight"):
        raise HTTPException(
            status_code=400,
            detail="Invalid booking type.",
        )

    # Keep query datetimes consistent with the database model.
    check_in = normalize_datetime(check_in)
    check_out = normalize_datetime(check_out)

    room = (
        db.query(Room)
        .filter(Room.id == room_id)
        .first()
    )

    if room is None:
        raise HTTPException(
            status_code=404,
            detail="Room not found.",
        )

    if room.hotel is None:
        raise HTTPException(
            status_code=400,
            detail="Room is not associated with a hotel.",
        )

    if not room.hotel.is_active:
        raise HTTPException(
            status_code=404,
            detail="This hotel is currently unavailable.",
        )

    if not room.is_available:
        return {
            "available": False,
            "message": "This room is currently unavailable.",
        }

    if room.hotel.booking_type not in (booking_type, "both"):
        raise HTTPException(
            status_code=400,
            detail=f"This hotel does not support {booking_type} bookings.",
        )

    if check_in <= datetime.now():
        raise HTTPException(
            status_code=400,
            detail="Check-in must be in the future.",
        )

    if check_out <= check_in:
        raise HTTPException(
            status_code=400,
            detail="Check-out must be after check-in.",
        )

    if booking_type == "overnight" and check_in.date() >= check_out.date():
        raise HTTPException(
            status_code=400,
            detail="Overnight check-out must be on a later date.",
        )

    now = datetime.now(timezone.utc)

    existing_booking = (
        db.query(Booking)
        .filter(
            Booking.room_id == room_id,
            Booking.check_in < check_out,
            Booking.check_out > check_in,
            or_(
                Booking.status == "confirmed",
                and_(
                    Booking.status == "pending",
                    Booking.expires_at > now,
                ),
            ),
        )
        .first()
    )

    if existing_booking:
        return {
            "available": False,
            "message": (
                "This room is already reserved for the selected dates. "
                "Please choose another date or time."
            ),
        }

    return {
        "available": True,
        "message": "Great! This room is available for your selected dates.",
    }


# ---------------- CUSTOMER: MY BOOKINGS ----------------

@router.get(
    "/my-bookings",
    response_model=list[BookingResponse],
)
def get_my_bookings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_customer),
):
    return (
        db.query(Booking)
        .filter(Booking.user_id == current_user.id)
        .all()
    )


# ---------------- HOTEL ADMIN: ALL BOOKINGS ----------------

@router.get(
    "/admin/all",
    response_model=list[AdminBookingResponse],
)
def get_all_bookings(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_booking_admin),
):
    return (
        db.query(Booking)
        .join(Room)
        .filter(Room.hotel_id == current_admin.hotel_id)
        .all()
    )


# ---------------- HOTEL ADMIN: CANCEL BOOKING ----------------

@router.patch(
    "/admin/{booking_id}/cancel",
    response_model=AdminBookingResponse,
)
def admin_cancel_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_booking_admin),
):
    booking = (
        db.query(Booking)
        .join(Room)
        .filter(
            Booking.id == booking_id,
            Room.hotel_id == current_admin.hotel_id,
        )
        .with_for_update()
        .first()
    )

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found.",
        )

    if booking.status not in ("pending", "confirmed"):
        raise HTTPException(
            status_code=400,
            detail="Only pending or confirmed bookings can be cancelled.",
        )

    booking.status = "cancelled"

    refund_booking_payment(db, booking.id)

    db.commit()
    db.refresh(booking)

    return booking


# ---------------- CUSTOMER: GET SINGLE BOOKING ----------------

@router.get(
    "/{booking_id}",
    response_model=BookingResponse,
)
def get_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_customer),
):
    booking = (
        db.query(Booking)
        .filter(
            Booking.id == booking_id,
            Booking.user_id == current_user.id,
        )
        .first()
    )

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found.",
        )

    return booking


# ---------------- CUSTOMER: CANCEL BOOKING ----------------

@router.patch(
    "/{booking_id}/cancel",
    response_model=BookingResponse,
)
def cancel_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_customer),
):
    booking = (
        db.query(Booking)
        .filter(
            Booking.id == booking_id,
            Booking.user_id == current_user.id,
        )
        .with_for_update()
        .first()
    )

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found.",
        )

    if booking.status not in ("pending", "confirmed"):
        raise HTTPException(
            status_code=400,
            detail="Only pending or confirmed bookings can be cancelled.",
        )

    booking.status = "cancelled"

    refund_booking_payment(db, booking.id)

    db.commit()
    db.refresh(booking)

    return booking
