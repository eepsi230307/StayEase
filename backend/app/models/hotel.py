
from sqlalchemy import Column, Integer, String, Text, Float, Boolean
from sqlalchemy.orm import relationship

from app.database import Base


class Hotel(Base):
    __tablename__ = "hotels"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    location = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)

    extra_bed_price = Column(
        Float,
        nullable=False,
        default=300
    )

    booking_type = Column(
        String(20),
        nullable=False,
        default="overnight"
    )

    # True = Active hotel; False = Archived hotel
    is_active = Column(
        Boolean,
        nullable=False,
        default=True,
        server_default="true"
    )

    rooms = relationship(
        "Room",
        back_populates="hotel",
    )

    images = relationship(
        "HotelImage",
        back_populates="hotel",
        cascade="all, delete-orphan"
    )
