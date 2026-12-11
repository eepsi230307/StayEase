from datetime import datetime, timedelta, timezone
import secrets
import logging
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.password_reset_otp import PasswordResetOTP
from app.schemas.password_reset import (
    ForgotPasswordRequest,
    VerifyOTPRequest,
    ResetPasswordRequest,
)
from app.utils.otp import generate_otp, hash_otp, verify_otp
from app.utils.email import send_otp_email
from app.utils.password import get_password_hash

logger = logging.getLogger(__name__)
router = APIRouter(
    prefix="/password-reset",
    tags=["Password Reset"]
)


def utc_now():
    return datetime.now(timezone.utc)


def get_latest_otp(db: Session, email: str):
    return (
        db.query(PasswordResetOTP)
        .filter(PasswordResetOTP.email == email)
        .order_by(PasswordResetOTP.id.desc())
        .first()
    )


def invalidate_old_otps(db: Session, email: str):
    db.query(PasswordResetOTP).filter(
        PasswordResetOTP.email == email,
        PasswordResetOTP.is_used == False
    ).update(
        {"is_used": True},
        synchronize_session=False
    )


def can_request_otp(db: Session, email: str):
    now = utc_now()

    # 60-second resend cooldown
    latest = get_latest_otp(db, email)

    if latest and latest.created_at:
        if now - latest.created_at < timedelta(seconds=60):
            return False

    # Maximum 3 OTP requests per hour
    one_hour_ago = now - timedelta(hours=1)

    requests_in_last_hour = (
        db.query(PasswordResetOTP)
        .filter(
            PasswordResetOTP.email == email,
            PasswordResetOTP.created_at >= one_hour_ago
        )
        .count()
    )

    if requests_in_last_hour >= 3:
        return False

    return True


def create_and_send_otp(db: Session, email: str):
    otp = generate_otp()

    now = utc_now()

    invalidate_old_otps(db, email)

    otp_record = PasswordResetOTP(
        email=email,
        otp_hash=hash_otp(otp),
        created_at=now,
        expires_at=now + timedelta(seconds=60),
        attempts=0,
        is_used=False,
        verified_at=None,
    )

    db.add(otp_record)
    db.commit()

    send_otp_email(email, otp)


@router.post("/request")
def request_password_reset(
    request: ForgotPasswordRequest,
    db: Session = Depends(get_db)
):
    email = request.email.lower()

    user = db.query(User).filter(User.email == email).first()

    # Always return the same message to avoid revealing registered emails
    generic_message = (
        "If an account exists with this email, "
        "a password reset OTP will be sent."
    )

    if not user:
        return {"message": generic_message}

    if not user.is_active:
        return {"message": generic_message}

    if not can_request_otp(db, email):
        return {"message": generic_message}

    try:
        create_and_send_otp(db, email)

    except Exception as e:
        db.rollback()

        logger.exception("Failed to send password reset OTP email")

        return {"message": generic_message}
@router.post("/resend")
def resend_otp(
    request: ForgotPasswordRequest,
    db: Session = Depends(get_db)
):
    email = request.email.lower()

    user = db.query(User).filter(User.email == email).first()

    generic_message = (
        "If an account exists with this email, "
        "a new OTP will be sent when allowed."
    )

    if not user or not user.is_active:
        return {"message": generic_message}

    if not can_request_otp(db, email):
        return {"message": generic_message}

    try:
        create_and_send_otp(db, email)
    except Exception as e:
        db.rollback()
        logger.exception("Failed to resend password reset OTP")
    return {"message": generic_message}


@router.post("/verify")
def verify_reset_otp(
    request: VerifyOTPRequest,
    db: Session = Depends(get_db)
):
    email = request.email.lower()

    otp_record = get_latest_otp(db, email)

    error_message = "Invalid or expired OTP."

    if not otp_record or otp_record.is_used:
        return {"message": error_message}

    now = utc_now()

    if otp_record.expires_at <= now:
        otp_record.is_used = True
        db.commit()
        return {"message": error_message}

    if otp_record.attempts >= 5:
        otp_record.is_used = True
        db.commit()
        return {"message": error_message}

    if not verify_otp(request.otp, otp_record.otp_hash):
        otp_record.attempts += 1

        if otp_record.attempts >= 5:
            otp_record.is_used = True

        db.commit()

        return {"message": error_message}

    # OTP is correct. Record verification.
    otp_record.verified_at = now
    db.commit()

    return {
        "message": "OTP verified successfully. You may now reset your password."
    }


@router.post("/reset")
def reset_password(
    request: ResetPasswordRequest,
    db: Session = Depends(get_db)
):
    email = request.email.lower()

    if request.new_password != request.confirm_password:
        return {"message": "Passwords do not match."}

    if len(request.new_password.encode("utf-8")) > 72:
        return {"message": "Password must not exceed 72 bytes."}

    otp_record = get_latest_otp(db, email)

    if not otp_record or otp_record.is_used:
        return {"message": "Please request and verify a new OTP."}

    if not otp_record.verified_at:
        return {"message": "Please verify your OTP first."}

    now = utc_now()

    # OTP verification must have occurred within the previous 5 minutes
    if now - otp_record.verified_at > timedelta(minutes=5):
        otp_record.is_used = True
        db.commit()

        return {"message": "OTP verification expired. Please request a new OTP."}

    user = db.query(User).filter(User.email == email).first()

    if not user or not user.is_active:
        return {"message": "Unable to reset password."}

    # Hash the new password
    user.password = get_password_hash(request.new_password)

    # Mark OTP as used
    otp_record.is_used = True

    # Invalidate all other OTPs for this email
    invalidate_old_otps(db, email)

    db.commit()

    return {
        "message": "Password reset successfully. Please log in using your new password."
    }