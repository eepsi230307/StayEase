import smtplib
import ssl
from email.message import EmailMessage

from app.config import settings


def send_otp_email(to_email: str, otp: str):
    message = EmailMessage()

    message["Subject"] = "StayEase Password Reset OTP"
    message["From"] = settings.SMTP_FROM_EMAIL
    message["To"] = to_email

    message.set_content(
        f"""
Hello,

Your StayEase password reset OTP is: {otp}

This OTP is valid for 60 seconds.

If you did not request this, please ignore this email.

Regards,
StayEase Support
"""
    )

    context = ssl.create_default_context()

    with smtplib.SMTP_SSL(
        settings.SMTP_HOST,
        settings.SMTP_PORT,
        context=context,
        timeout=20
    ) as server:

        server.login(
            settings.SMTP_USERNAME,
            settings.SMTP_PASSWORD
        )

        server.send_message(message)