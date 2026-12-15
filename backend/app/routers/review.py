
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.booking import Booking
from app.models.hotel import Hotel
from app.models.review import Review
from app.models.room import Room
from app.models.user import User
from app.schemas.review import (
    ReviewCreate,
    ReviewCreateResponse,
    ReviewListResponse,
    HotelRatingResponse,
)
from app.utils.token import (
    get_current_user,
    get_current_hotel_admin,
)

router = APIRouter(tags=["Reviews"])


# =========================================================
# CUSTOMER ROLE CHECK
# =========================================================

def get_customer(
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "user":
        raise HTTPException(
            status_code=403,
            detail="Only customers can access this feature.",
        )

    return current_user


# =========================================================
# CUSTOMER: CREATE REVIEW
# =========================================================

@router.post(
    "/bookings/{booking_id}/review",
    response_model=ReviewCreateResponse,
)
def create_review(
    booking_id: int,
    review: ReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_customer),
):
    booking = (
        db.query(Booking)
        .filter(
            Booking.id == booking_id,
            Booking.user_id == current_user.id,
        )
        .first()
    )

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found.",
        )

    # Only completed bookings can be reviewed.
    if booking.status != "completed":
        raise HTTPException(
            status_code=400,
            detail="Only completed bookings can be reviewed.",
        )

    # Review is allowed only after checkout.
    if booking.check_out.date() > date.today():
        raise HTTPException(
            status_code=400,
            detail="Review cannot be given before checkout.",
        )

    # Only one review per booking.
    existing_review = (
        db.query(Review)
        .filter(Review.booking_id == booking_id)
        .first()
    )

    if existing_review:
        raise HTTPException(
            status_code=400,
            detail="A review has already been submitted for this booking.",
        )

    new_review = Review(
        user_id=current_user.id,
        booking_id=booking_id,
        rating=review.rating,
        comment=review.comment,
    )

    db.add(new_review)
    db.commit()
    db.refresh(new_review)

    return ReviewCreateResponse(
        message="Thank you for your review! We look forward to your next booking.",
        review=new_review,
    )


# =========================================================
# CUSTOMER: EDIT OWN REVIEW
# =========================================================

@router.put(
    "/reviews/{review_id}",
    response_model=ReviewCreateResponse,
)
def update_review(
    review_id: int,
    review_data: ReviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_customer),
):
    review = (
        db.query(Review)
        .filter(
            Review.id == review_id,
            Review.user_id == current_user.id,
        )
        .first()
    )

    if review is None:
        raise HTTPException(
            status_code=404,
            detail="Review not found.",
        )

    review.rating = review_data.rating
    review.comment = review_data.comment

    db.commit()
    db.refresh(review)

    return ReviewCreateResponse(
        message="Your review has been updated successfully.",
        review=review,
    )


# =========================================================
# CUSTOMER: DELETE OWN REVIEW
# =========================================================

@router.delete("/reviews/{review_id}")
def delete_review(
    review_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_customer),
):
    review = (
        db.query(Review)
        .filter(
            Review.id == review_id,
            Review.user_id == current_user.id,
        )
        .first()
    )

    if review is None:
        raise HTTPException(
            status_code=404,
            detail="Review not found.",
        )

    db.delete(review)
    db.commit()

    return {
        "message": "Your review has been deleted successfully."
    }


# =========================================================
# PUBLIC: GET HOTEL REVIEWS
# =========================================================

@router.get(
    "/hotels/{hotel_id}/reviews",
    response_model=list[ReviewListResponse],
)
def get_hotel_reviews(
    hotel_id: int,
    db: Session = Depends(get_db),
):
    hotel = (
        db.query(Hotel)
        .filter(
            Hotel.id == hotel_id,
            Hotel.is_active.is_(True),
        )
        .first()
    )

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found.",
        )

    reviews = (
        db.query(Review)
        .join(Booking, Review.booking_id == Booking.id)
        .join(Room, Booking.room_id == Room.id)
        .filter(Room.hotel_id == hotel_id)
        .order_by(Review.created_at.desc())
        .all()
    )

    return [
        ReviewListResponse(
            user_name=review.user.name,
            rating=review.rating,
            comment=review.comment,
            created_at=review.created_at,
        )
        for review in reviews
    ]


# =========================================================
# PUBLIC: HOTEL RATING
# =========================================================

@router.get(
    "/hotels/{hotel_id}/rating",
    response_model=HotelRatingResponse,
)
def get_hotel_rating(
    hotel_id: int,
    db: Session = Depends(get_db),
):
    hotel = (
        db.query(Hotel)
        .filter(
            Hotel.id == hotel_id,
            Hotel.is_active.is_(True),
        )
        .first()
    )

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found.",
        )

    result = (
        db.query(
            func.avg(Review.rating),
            func.count(Review.id),
        )
        .join(Booking, Review.booking_id == Booking.id)
        .join(Room, Booking.room_id == Room.id)
        .filter(Room.hotel_id == hotel_id)
        .first()
    )

    average_rating = result[0]
    total_reviews = result[1]

    return HotelRatingResponse(
        hotel_id=hotel_id,
        average_rating=(
            float(average_rating)
            if average_rating is not None
            else None
        ),
        total_reviews=total_reviews,
    )


# =========================================================
# HOTEL ADMIN: VIEW OWN HOTEL REVIEWS
# =========================================================

@router.get("/hotel-admin/my-hotel/reviews")
def get_my_hotel_reviews(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_hotel_admin),
):
    reviews = (
        db.query(Review)
        .join(Booking, Review.booking_id == Booking.id)
        .join(Room, Booking.room_id == Room.id)
        .filter(
            Room.hotel_id == current_admin.hotel_id
        )
        .order_by(Review.created_at.desc())
        .all()
    )

    return [
        {
            "id": review.id,
            "user_name": review.user.name,
            "rating": review.rating,
            "comment": review.comment,
            "created_at": review.created_at,
        }
        for review in reviews
    ]


# =========================================================
# HOTEL ADMIN: OWN HOTEL RATING
# =========================================================

@router.get("/hotel-admin/my-hotel/rating")
def get_my_hotel_rating(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_hotel_admin),
):
    result = (
        db.query(
            func.avg(Review.rating),
            func.count(Review.id),
        )
        .join(Booking, Review.booking_id == Booking.id)
        .join(Room, Booking.room_id == Room.id)
        .filter(
            Room.hotel_id == current_admin.hotel_id
        )
        .first()
    )

    return {
        "hotel_id": current_admin.hotel_id,
        "average_rating": (
            float(result[0])
            if result[0] is not None
            else None
        ),
        "total_reviews": result[1],
    }
