
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from apscheduler.schedulers.background import BackgroundScheduler

from app.config import settings
from app.database import Base, engine

# Import models so SQLAlchemy registers all database tables
from app.models import (
    user,
    hotel,
    room,
    booking,
    hotel_image,
    room_image,
    password_reset_otp,
)

# Import routers
from app.routers.user import router as user_router
from app.routers.hotel import router as hotel_router
from app.routers.room import router as room_router
from app.routers.review import router as review_router
from app.routers import booking
from app.routers.payment import router as payment_router
from app.routers.password_reset import router as password_reset_router
from app.routers.hotel_image import router as hotel_image_router
from app.routers.room_image import router as room_image_router

# Import booking status update function
from app.utils.booking_expiry import process_booking_statuses


# =========================================
# IMAGE STORAGE CONFIGURATION
# =========================================

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"

HOTEL_UPLOAD_DIR = UPLOAD_DIR / "hotels"
ROOM_UPLOAD_DIR = UPLOAD_DIR / "rooms"

HOTEL_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
ROOM_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


# =========================================
# BOOKING STATUS SCHEDULER
# =========================================

scheduler = BackgroundScheduler()


@asynccontextmanager
async def lifespan(app: FastAPI):

    scheduler.add_job(
        process_booking_statuses,
        trigger="interval",
        minutes=1,
        id="booking_status_updates",
        replace_existing=True,
        max_instances=1,
        coalesce=True
    )

    scheduler.start()

    print("Booking status scheduler started.")

    yield

    scheduler.shutdown(wait=False)

    print("Booking status scheduler stopped.")


# =========================================
# FASTAPI APPLICATION
# =========================================

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.VERSION,
    lifespan=lifespan
)


# =========================================
# CORS
# =========================================

allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

if settings.FRONTEND_URL:
    configured_origins = [
        origin.strip().rstrip("/")
        for origin in settings.FRONTEND_URL.split(",")
        if origin.strip()
    ]
    allowed_origins.extend(configured_origins)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(set(allowed_origins)),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================================
# SERVE UPLOADED IMAGES
# =========================================

app.mount(
    "/uploads",
    StaticFiles(directory=str(UPLOAD_DIR)),
    name="uploads"
)


# =========================================
# CREATE DATABASE TABLES
# =========================================

Base.metadata.create_all(bind=engine)


# =========================================
# REGISTER ROUTERS
# =========================================

app.include_router(user_router)
app.include_router(hotel_router)
app.include_router(room_router)
app.include_router(booking.router)
app.include_router(review_router)
app.include_router(payment_router)
app.include_router(password_reset_router)
app.include_router(hotel_image_router)
app.include_router(room_image_router)


# =========================================
# HOME
# =========================================

@app.get("/")
def home():
    return {
        "message": f"Welcome to {settings.APP_NAME} 🚀"
    }
