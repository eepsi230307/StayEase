import secrets
import hashlib

from app.config import settings


def generate_otp() -> str:
    """
    Generate a random 6-digit OTP.
    """
    return f"{secrets.randbelow(1000000):06d}"


def hash_otp(otp: str) -> str:
    """
    Hash the OTP using our secret key.
    """
    data = f"{settings.SECRET_KEY}:{otp}"

    return hashlib.sha256(data.encode()).hexdigest()


def verify_otp(otp: str, stored_hash: str) -> bool:
    """
    Verify the entered OTP against the stored hash.
    """
    return hash_otp(otp) == stored_hash