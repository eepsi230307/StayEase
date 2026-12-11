
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.database import get_db
from app.models.user import User
from app.models.hotel import Hotel

from app.schemas.user import (
    UserCreate,
    UserLogin,
    UserProfileResponse,
    UserProfileUpdate,
    HotelAdminCreate,
    ChangePasswordRequest,
)

from app.utils.password import (
    get_password_hash,
    verify_password,
)

from app.utils.token import (
    create_access_token,
    get_current_user,
    get_current_admin,
)


router = APIRouter()


# =========================================
# CUSTOMER SIGNUP
# =========================================

@router.post("/signup")
def signup(
    user: UserCreate,
    db: Session = Depends(get_db)
):

    email = str(user.email).strip().lower()

    existing_user = (
        db.query(User)
        .filter(User.email.ilike(email))
        .first()
    )

    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Email already exists"
        )

    new_user = User(
        name=user.name.strip(),
        email=email,
        password=get_password_hash(user.password),
        role="user",
        is_active=True
    )

    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)

        return {
            "message": "User created successfully",
            "id": new_user.id
        }

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=400,
            detail="Email already exists"
        )


# =========================================
# LOGIN
# =========================================

@router.post("/login")
def login(
    user: UserLogin,
    db: Session = Depends(get_db)
):

    email = str(user.email).strip().lower()

    db_user = (
        db.query(User)
        .filter(User.email.ilike(email))
        .first()
    )

    if (
        db_user is None
        or not verify_password(user.password, db_user.password)
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    if not db_user.is_active:
        raise HTTPException(
            status_code=403,
            detail="Your account has been deactivated"
        )

    access_token = create_access_token(
        data={
            "sub": str(db_user.id)
        }
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "role": db_user.role
    }


# =========================================
# GET PROFILE
# =========================================

@router.get(
    "/profile",
    response_model=UserProfileResponse
)
def get_profile(
    current_user: User = Depends(get_current_user)
):

    return current_user


# =========================================
# UPDATE PROFILE
# =========================================

@router.patch(
    "/profile",
    response_model=UserProfileResponse
)
def update_profile(
    profile: UserProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    updates = profile.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(
            status_code=400,
            detail="Please provide a name or email to update"
        )

    if "name" in updates:

        if updates["name"] is None:
            raise HTTPException(
                status_code=400,
                detail="Name cannot be empty"
            )

        current_user.name = updates["name"].strip()

    if "email" in updates:

        if updates["email"] is None:
            raise HTTPException(
                status_code=400,
                detail="Email cannot be empty"
            )

        new_email = str(updates["email"]).strip().lower()

        existing_user = (
            db.query(User)
            .filter(
                User.email.ilike(new_email),
                User.id != current_user.id
            )
            .first()
        )

        if existing_user:
            raise HTTPException(
                status_code=400,
                detail="Email already exists"
            )

        current_user.email = new_email

    try:
        db.commit()
        db.refresh(current_user)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=400,
            detail="Unable to update profile. This email may already be registered."
        )

    return current_user


# =========================================
# CHANGE PASSWORD
# =========================================

@router.patch("/profile/change-password")
def change_password(
    data: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    if not verify_password(
        data.current_password,
        current_user.password
    ):
        raise HTTPException(
            status_code=400,
            detail="Current password is incorrect"
        )

    if len(data.new_password.encode("utf-8")) > 72:
        raise HTTPException(
            status_code=400,
            detail="New password must not exceed 72 bytes"
        )

    current_user.password = get_password_hash(
        data.new_password
    )

    try:
        db.commit()

    except Exception:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to change password. Please try again."
        )

    return {
        "message": "Password changed successfully. Please log in again."
    }


# =========================================
# PLATFORM ADMIN: VIEW ALL USERS
# =========================================

@router.get("/admin/users")
def get_all_users(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):

    users = db.query(User).all()

    return [
        {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "hotel_id": user.hotel_id,
            "is_active": user.is_active
        }
        for user in users
    ]


# =========================================
# PLATFORM ADMIN: CREATE HOTEL ADMIN
# =========================================

@router.post("/admin/hotel-admins")
def create_hotel_admin(
    data: HotelAdminCreate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):

    hotel = (
        db.query(Hotel)
        .filter(Hotel.id == data.hotel_id)
        .first()
    )

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found"
        )

    email = str(data.email).strip().lower()

    existing_user = (
        db.query(User)
        .filter(User.email.ilike(email))
        .first()
    )

    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Email already exists"
        )

    new_admin = User(
        name=data.name.strip(),
        email=email,
        password=get_password_hash(data.password),
        role="hotel_admin",
        hotel_id=data.hotel_id,
        is_active=True
    )

    try:
        db.add(new_admin)
        db.commit()
        db.refresh(new_admin)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=400,
            detail="Email already exists"
        )

    return {
        "message": "Hotel Admin created successfully",
        "id": new_admin.id,
        "name": new_admin.name,
        "email": new_admin.email,
        "role": new_admin.role,
        "hotel_id": new_admin.hotel_id,
        "hotel_name": hotel.name
    }


# =========================================
# PLATFORM ADMIN: ACTIVATE / DEACTIVATE USER
# =========================================

@router.patch("/admin/users/{user_id}/status")
def update_user_status(
    user_id: int,
    is_active: bool,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):

    user = (
        db.query(User)
        .filter(User.id == user_id)
        .first()
    )

    if user is None:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    if user.id == current_admin.id:
        raise HTTPException(
            status_code=400,
            detail="You cannot change your own account status"
        )

    if user.role == "admin":
        raise HTTPException(
            status_code=400,
            detail="Website Admin accounts cannot be deactivated here"
        )

    user.is_active = is_active

    db.commit()
    db.refresh(user)

    return {
        "message": (
            "Account activated successfully"
            if is_active
            else "Account deactivated successfully"
        ),
        "id": user.id,
        "is_active": user.is_active
    }


# =========================================
# PLATFORM ADMIN: DELETE USER
# =========================================

@router.delete("/admin/users/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):

    user = (
        db.query(User)
        .filter(User.id == user_id)
        .first()
    )

    if user is None:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    if user.id == current_admin.id:
        raise HTTPException(
            status_code=400,
            detail="You cannot delete your own account"
        )

    if user.role == "admin":
        raise HTTPException(
            status_code=400,
            detail="Website Admin accounts cannot be deleted here"
        )

    if user.bookings or user.reviews:
        raise HTTPException(
            status_code=409,
            detail=(
                "This account has booking or review records. "
                "Deactivate the account instead to preserve records."
            )
        )

    db.delete(user)
    db.commit()

    return {
        "message": "User account deleted successfully"
    }
