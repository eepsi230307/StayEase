
from datetime import datetime, timezone

from app.database import SessionLocal
from app.models.booking import Booking


def process_booking_statuses():
    db = SessionLocal()

    try:
        current_time = datetime.now(timezone.utc)

        # ---------------------------------
        # 1. EXPIRE PENDING BOOKINGS
        # ---------------------------------

        expired_bookings = (
            db.query(Booking)
            .filter(
                Booking.status == "pending",
                Booking.expires_at.isnot(None),
                Booking.expires_at <= current_time
            )
            .all()
        )

        for booking in expired_bookings:
            booking.status = "expired"

        # ---------------------------------
        # 2. COMPLETE CONFIRMED BOOKINGS
        # ---------------------------------

        confirmed_bookings = (
            db.query(Booking)
            .filter(
                Booking.status == "confirmed",
                Booking.check_out.isnot(None)
            )
            .all()
        )

        completed_count = 0

        for booking in confirmed_bookings:

            checkout_time = booking.check_out

            # Handle database timestamps without timezone information.
            if checkout_time.tzinfo is None:
                checkout_due = (
                    checkout_time <= current_time.replace(tzinfo=None)
                )
            else:
                checkout_due = (
                    checkout_time.astimezone(timezone.utc)
                    <= current_time
                )

            if checkout_due:
                booking.status = "completed"
                completed_count += 1

        # ---------------------------------
        # SAVE CHANGES
        # ---------------------------------

        if expired_bookings or completed_count:

            db.commit()

            if expired_bookings:
                print(
                    f"Expired {len(expired_bookings)} pending booking(s)."
                )

            if completed_count:
                print(
                    f"Completed {completed_count} booking(s) after checkout."
                )

    except Exception as error:
        db.rollback()
        print(f"Booking status update error: {error}")

    finally:
        db.close()
