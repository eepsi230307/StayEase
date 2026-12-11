
from datetime import datetime, timedelta, timezone
import calendar

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.booking import Booking
from app.models.payment import Payment
from app.models.room import Room
from app.models.user import User
from app.schemas.payment import PaymentCreate, PaymentResponse
from app.utils.token import get_current_user


router = APIRouter(prefix="/payments", tags=["Payments"])


# ---------------- CUSTOMER ROLE CHECK ----------------

def get_customer(
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "user":
        raise HTTPException(
            status_code=403,
            detail="Only customers can access this feature."
        )

    return current_user


# ---------------- CREATE PAYMENT ----------------

@router.post(
    "/bookings/{booking_id}/payment",
    response_model=PaymentResponse
)
def create_payment(
    booking_id: int,
    payment: PaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_customer)
):

    # Find the customer's booking.
    initial_booking = (
        db.query(Booking)
        .filter(
            Booking.id == booking_id,
            Booking.user_id == current_user.id
        )
        .first()
    )

    if initial_booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found."
        )

    # Lock the room first for successful payments.
    if payment.outcome == "success":

        room = (
            db.query(Room)
            .filter(Room.id == initial_booking.room_id)
            .with_for_update()
            .first()
        )

        if room is None:
            raise HTTPException(
                status_code=404,
                detail="Room not found."
            )

    # Lock the booking.
    booking = (
        db.query(Booking)
        .filter(
            Booking.id == booking_id,
            Booking.user_id == current_user.id
        )
        .with_for_update()
        .first()
    )

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found."
        )

    # ---------------- CHECK PAYMENT EXPIRY ----------------

    if booking.status == "pending":

        expiry_time = booking.expires_at

        if expiry_time is None and booking.created_at is not None:
            expiry_time = (
                booking.created_at + timedelta(minutes=15)
            )

        if expiry_time is not None:

            current_time = datetime.now(timezone.utc)

            if expiry_time <= current_time:

                booking.status = "expired"

                db.commit()

                raise HTTPException(
                    status_code=400,
                    detail=(
                        "Payment time expired. "
                        "Please create a new booking."
                    )
                )

    # Only pending bookings can receive payment.
    if booking.status != "pending":
        raise HTTPException(
            status_code=400,
            detail="This booking is not awaiting payment."
        )

    # ---------------- CHECK PREVIOUS PAYMENT ----------------

    existing_success = (
        db.query(Payment)
        .filter(
            Payment.booking_id == booking_id,
            Payment.status == "successful"
        )
        .first()
    )

    if existing_success:
        raise HTTPException(
            status_code=400,
            detail="This booking has already been paid."
        )

    # ---------------- CHECK ROOM AVAILABILITY ----------------

    if payment.outcome == "success":

        current_time = datetime.now(timezone.utc)

        overlapping_booking = (
            db.query(Booking)
            .filter(
                Booking.room_id == booking.room_id,
                Booking.id != booking.id,

                Booking.check_in < booking.check_out,
                Booking.check_out > booking.check_in,

                or_(
                    Booking.status == "confirmed",

                    (
                        (Booking.status == "pending")
                        & (Booking.expires_at > current_time)
                    )
                )
            )
            .first()
        )

        if overlapping_booking:

            raise HTTPException(
                status_code=409,
                detail=(
                    "This room has already been reserved "
                    "for the selected dates. Payment cannot "
                    "be completed. Please create a new booking."
                )
            )

    # ---------------- PROCESS PAYMENT ----------------

    # Always use the server-calculated booking amount.
    amount = booking.total_price

    payment_status = {
        "success": "successful",
        "failed": "failed",
        "cancelled": "cancelled"
    }[payment.outcome]

    new_payment = Payment(
        booking_id=booking.id,
        payment_mode=payment.payment_mode,
        status=payment_status,
        amount_paid=(
            amount if payment.outcome == "success" else 0
        )
    )

    # Confirm booking only after successful payment.
    if payment.outcome == "success":
        booking.status = "confirmed"

    db.add(new_payment)

    try:
        db.commit()
        db.refresh(new_payment)

    except Exception:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to process payment."
        )

    return new_payment


# ---------------- CUSTOMER PAYMENT HISTORY ----------------

@router.get(
    "/my-payments",
    response_model=list[PaymentResponse]
)
def get_my_payments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_customer)
):

    return (
        db.query(Payment)
        .join(Booking, Payment.booking_id == Booking.id)
        .filter(
            Booking.user_id == current_user.id
        )
        .order_by(Payment.done_at.desc())
        .all()
    )


# ---------------- HOTEL ADMIN PAYMENT HISTORY ----------------

@router.get(
    "/hotel-admin/payments",
    response_model=list[PaymentResponse]
)
def get_hotel_payments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # Only Hotel Admin can view hotel payments.
    if (
        current_user.role != "hotel_admin"
        or not current_user.hotel_id
    ):
        raise HTTPException(
            status_code=403,
            detail="Only hotel admins can view hotel payments."
        )

    # Fetch all payment records belonging to this hotel.
    payments = (
        db.query(Payment)
        .join(Booking, Payment.booking_id == Booking.id)
        .join(Room, Booking.room_id == Room.id)
        .filter(
            Room.hotel_id == current_user.hotel_id
        )
        .order_by(Payment.done_at.desc())
        .all()
    )

    return payments


# ---------------- HOTEL ADMIN REVENUE OVERVIEW ----------------

@router.get("/hotel-admin/revenue")
def get_hotel_revenue(
    period: str = "This Month",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # Only Hotel Admin can view their hotel's revenue.
    if (
        current_user.role != "hotel_admin"
        or not current_user.hotel_id
    ):
        raise HTTPException(
            status_code=403,
            detail="Only hotel admins can view hotel revenue."
        )

    if period not in ["This Month", "This Year", "All Time"]:
        raise HTTPException(
            status_code=400,
            detail="Invalid revenue period."
        )

    today = datetime.now(timezone.utc).date()

    # Fetch successful payments for this hotel only.
    payments = (
        db.query(Payment)
        .join(Booking, Payment.booking_id == Booking.id)
        .join(Room, Booking.room_id == Room.id)
        .filter(
            Room.hotel_id == current_user.hotel_id,
            Payment.status == "successful"
        )
        .all()
    )

    payment_records = [
        (payment.done_at.date(), float(payment.amount_paid or 0))
        for payment in payments
        if payment.done_at is not None
    ]

    if period == "This Month":

        days = calendar.monthrange(
            today.year,
            today.month
        )[1]

        totals = {
            day: 0.0
            for day in range(1, days + 1)
        }

        for payment_date, amount in payment_records:

            if (
                payment_date.year == today.year
                and payment_date.month == today.month
            ):
                totals[payment_date.day] += amount

        points = [
            {
                "label": str(day),
                "amount": round(amount, 2)
            }
            for day, amount in totals.items()
        ]

        total_revenue = sum(totals.values())

    elif period == "This Year":

        totals = {
            month: 0.0
            for month in range(1, 13)
        }

        for payment_date, amount in payment_records:

            if payment_date.year == today.year:
                totals[payment_date.month] += amount

        points = [
            {
                "label": calendar.month_abbr[month],
                "amount": round(amount, 2)
            }
            for month, amount in totals.items()
        ]

        total_revenue = sum(totals.values())

    else:

        monthly_totals = {}

        for payment_date, amount in payment_records:

            key = (
                payment_date.year,
                payment_date.month
            )

            monthly_totals[key] = (
                monthly_totals.get(key, 0.0) + amount
            )

        current_key = (
            today.year,
            today.month
        )

        if not monthly_totals:
            monthly_totals[current_key] = 0.0

        first_key = min(monthly_totals)

        year, month = first_key
        points = []

        while (year, month) <= current_key:

            key = (year, month)

            points.append({
                "label": f"{calendar.month_abbr[month]} {year}",
                "amount": round(
                    monthly_totals.get(key, 0.0), 2
                )
            })

            if month == 12:
                year += 1
                month = 1
            else:
                month += 1

        total_revenue = sum(
            monthly_totals.values()
        )

    return {
        "period": period,
        "total_revenue": round(total_revenue, 2),
        "points": points
    }


# ---------------- GET SINGLE PAYMENT ----------------

@router.get(
    "/{payment_id}",
    response_model=PaymentResponse
)
def get_payment(
    payment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_customer)
):

    payment = (
        db.query(Payment)
        .join(Booking, Payment.booking_id == Booking.id)
        .filter(
            Payment.id == payment_id,
            Booking.user_id == current_user.id
        )
        .first()
    )

    if payment is None:
        raise HTTPException(
            status_code=404,
            detail="Payment not found."
        )

    return payment
