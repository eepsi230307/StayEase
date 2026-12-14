
import smtplib
from app.config import settings

try:
    with smtplib.SMTP_SSL(
        "smtp.gmail.com", 465, timeout=20
    ) as server:

        server.ehlo()

        server.user = settings.SMTP_USERNAME
        server.password = settings.SMTP_PASSWORD

        server.auth(
            "LOGIN",
            server.auth_login,
            initial_response_ok=False
        )

        print("GMAIL LOGIN AUTH SUCCESS")

except Exception as error:
    print("ERROR TYPE:", type(error).__name__)
    print("ERROR:", error)
