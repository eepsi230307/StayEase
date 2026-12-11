from sqlalchemy import Column, Integer, String, ForeignKey, Boolean
from sqlalchemy.orm import relationship

from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)

    name = Column(String(100), nullable=False)
    email = Column(String(100), unique=True, nullable=False)
    password = Column(String(255), nullable=False)

    role = Column(String(20), nullable=False, default="user")

    hotel_id = Column(
        Integer,
        ForeignKey("hotels.id"),
        nullable=True
    )

    # Website Owner can deactivate or reactivate accounts
    is_active = Column(
        Boolean,
        nullable=False,
        default=True,
        server_default="true"
    )

    bookings = relationship(
        "Booking",
        back_populates="user"
    )

    reviews = relationship(
        "Review",
        back_populates="user"
    )