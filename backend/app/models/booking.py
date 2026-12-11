
from sqlalchemy import (
    Column,
    Integer,
    DateTime,
    ForeignKey,
    String,
    Float,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
    )

    room_id = Column(
        Integer,
        ForeignKey("rooms.id"),
        nullable=False,
    )

    booking_type = Column(
        String(20),
        nullable=False,
        default="overnight",
    )

    check_in = Column(DateTime, nullable=False)
    check_out = Column(DateTime, nullable=False)

    duration_hours = Column(Float, nullable=True)

    guest_count = Column(Integer, nullable=False, default=1)
    extra_beds = Column(Integer, nullable=False, default=0)

    total_price = Column(Float, nullable=False, default=0)

    status = Column(String(20), default="pending", nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
    )

    # Payment deadline: 15 minutes after booking creation
    expires_at = Column(
        DateTime(timezone=True),
        nullable=True,
    )

    user = relationship("User", back_populates="bookings")
    room = relationship("Room", back_populates="bookings")
    reviews = relationship("Review", back_populates="booking")
    payments = relationship("Payment", back_populates="booking")
