from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    Boolean,
    ForeignKey,
)
from sqlalchemy.orm import relationship

from app.database import Base


class Room(Base):
    __tablename__ = "rooms"

    id = Column(Integer, primary_key=True, index=True)

    room_number = Column(String(20), nullable=False)
    room_type = Column(String(50), nullable=False)

    ac_type = Column(String(20), nullable=False, default="AC")

    # Normal occupancy included in the room price
    capacity = Column(Integer, nullable=False, default=2)

    # Additional guests allowed beyond normal capacity
    max_extra_persons = Column(
        Integer,
        nullable=False,
        default=0
    )

    # Charge per extra bed, per night
    extra_bed_price = Column(
        Float,
        nullable=False,
        default=300
    )

    # Price for one hour of booking
    hourly_price = Column(
        Float,
        nullable=False,
        default=0
    )

    # Hotel-configurable extra-bed policy for overnight bookings
    overnight_extra_beds_available = Column(Boolean, nullable=False, default=True)

    # Hotel-configurable extra-bed policy for hourly bookings
    hourly_extra_beds_available = Column(Boolean, nullable=False, default=False)
    # Supported: free, per_hour, flat (per extra person, one time)
    hourly_extra_bed_pricing = Column(String(20), nullable=False, default="free")
    hourly_extra_bed_price = Column(Float, nullable=False, default=0)

    # Price for one night of booking
    price = Column(Float, nullable=False)

    is_available = Column(Boolean, default=True)

    hotel_id = Column(Integer, ForeignKey("hotels.id"))

    hotel = relationship("Hotel", back_populates="rooms")

    bookings = relationship("Booking", back_populates="room")

    images = relationship("RoomImage",back_populates="room", cascade="all, delete-orphan")
        
       
    
    