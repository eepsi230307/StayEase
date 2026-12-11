from sqlalchemy import Column, Integer, String, DateTime, Boolean
from app.database import Base


class PasswordResetOTP(Base):
    __tablename__ = "password_reset_otps"

    id = Column(Integer, primary_key=True, index=True)

    email = Column(String(100), nullable=False, index=True)

    otp_hash = Column(String(255), nullable=False)

    created_at = Column(DateTime(timezone=True), nullable=False)

    expires_at = Column(DateTime(timezone=True), nullable=False)

    attempts = Column(Integer, nullable=False, default=0)

    is_used = Column(Boolean, nullable=False, default=False)

    verified_at = Column(DateTime(timezone=True), nullable=True)