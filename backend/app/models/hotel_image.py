
from sqlalchemy import Column, Integer, String, ForeignKey, Boolean
from sqlalchemy.orm import relationship

from app.database import Base


class HotelImage(Base):
    __tablename__ = "hotel_images"

    id = Column(Integer, primary_key=True, index=True)

    image_url = Column(String(500), nullable=False)

    is_primary = Column(Boolean, nullable=False, default=False)

    hotel_id = Column(
        Integer,
        ForeignKey("hotels.id", ondelete="CASCADE"),
        nullable=False
    )

    hotel = relationship("Hotel", back_populates="images")
