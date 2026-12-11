
from pathlib import Path
from uuid import uuid4

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
)
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.hotel import Hotel
from app.models.hotel_image import HotelImage
from app.models.user import User
from app.schemas.hotel_image import HotelImageResponse
from app.utils.token import get_current_hotel_admin


router = APIRouter(
    prefix="/hotel-images",
    tags=["Hotel Images"]
)

UPLOAD_DIR = (
    Path(__file__).resolve().parent.parent.parent
    / "uploads"
    / "hotels"
)

MAX_FILE_SIZE = 5 * 1024 * 1024

ALLOWED_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


def validate_image(file: UploadFile):
    extension = ALLOWED_TYPES.get(file.content_type)

    if extension is None:
        raise HTTPException(
            status_code=400,
            detail="Only JPG, PNG and WEBP images are allowed."
        )

    content = file.file.read(MAX_FILE_SIZE + 1)

    if not content:
        raise HTTPException(
            status_code=400,
            detail="Uploaded image is empty."
        )

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail="Each image must be smaller than 5 MB."
        )

    valid_signature = (
        (extension == ".jpg" and content.startswith(b"\xff\xd8\xff"))
        or (extension == ".png" and content.startswith(b"\x89PNG\r\n\x1a\n"))
        or (extension == ".webp" and content.startswith(b"RIFF")
            and content[8:12] == b"WEBP")
    )

    if not valid_signature:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is not a valid image."
        )

    return content, extension


def check_hotel_ownership(
    db: Session,
    hotel_id: int,
    current_admin: User
):
    hotel = db.query(Hotel).filter(
        Hotel.id == hotel_id,
        Hotel.id == current_admin.hotel_id
    ).first()

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found in your assigned account."
        )

    return hotel


# =========================================
# UPLOAD MULTIPLE HOTEL IMAGES
# =========================================

@router.post(
    "/hotels/{hotel_id}",
    response_model=list[HotelImageResponse]
)
def upload_hotel_images(
    hotel_id: int,
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_hotel_admin)
):
    check_hotel_ownership(db, hotel_id, current_admin)

    if not files:
        raise HTTPException(
            status_code=400,
            detail="Please select at least one image."
        )

    if len(files) > 10:
        raise HTTPException(
            status_code=400,
            detail="You can upload a maximum of 10 images at a time."
        )

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    saved_paths = []
    new_images = []

    try:
        for uploaded_file in files:
            content, extension = validate_image(uploaded_file)

            filename = f"{uuid4().hex}{extension}"
            file_path = UPLOAD_DIR / filename

            file_path.write_bytes(content)
            saved_paths.append(file_path)

            image = HotelImage(
                image_url=f"/uploads/hotels/{filename}",
                hotel_id=hotel_id,
                is_primary=False
            )

            new_images.append(image)

        # First uploaded photo becomes primary
        existing_primary = (
            db.query(HotelImage)
            .filter(
                HotelImage.hotel_id == hotel_id,
                HotelImage.is_primary == True
            )
            .first()
        )

        if existing_primary is None:
            new_images[0].is_primary = True

        db.add_all(new_images)
        db.commit()

        for image in new_images:
            db.refresh(image)

        return new_images

    except HTTPException:
        db.rollback()
        for path in saved_paths:
            path.unlink(missing_ok=True)
        raise

    except Exception:
        db.rollback()
        for path in saved_paths:
            path.unlink(missing_ok=True)

        raise HTTPException(
            status_code=500,
            detail="Unable to upload hotel images."
        )


# =========================================
# VIEW HOTEL GALLERY - PUBLIC
# =========================================

@router.get(
    "/hotels/{hotel_id}",
    response_model=list[HotelImageResponse]
)
def get_hotel_images(
    hotel_id: int,
    db: Session = Depends(get_db)
):
    hotel = db.query(Hotel).filter(
        Hotel.id == hotel_id
    ).first()

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found."
        )

    return (
        db.query(HotelImage)
        .filter(HotelImage.hotel_id == hotel_id)
        .order_by(HotelImage.is_primary.desc(), HotelImage.id.asc())
        .all()
    )


# =========================================
# SET MAIN HOTEL IMAGE
# =========================================

@router.patch(
    "/{image_id}/primary",
    response_model=HotelImageResponse
)
def set_primary_hotel_image(
    image_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_hotel_admin)
):
    image = db.query(HotelImage).filter(
        HotelImage.id == image_id
    ).first()

    if image is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel image not found."
        )

    check_hotel_ownership(db, image.hotel_id, current_admin)

    db.query(HotelImage).filter(
        HotelImage.hotel_id == image.hotel_id
    ).update(
        {HotelImage.is_primary: False},
        synchronize_session=False
    )

    image.is_primary = True

    db.commit()
    db.refresh(image)

    return image


# =========================================
# REPLACE HOTEL IMAGE
# =========================================

@router.put(
    "/{image_id}",
    response_model=HotelImageResponse
)
def replace_hotel_image(
    image_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_hotel_admin)
):
    image = db.query(HotelImage).filter(
        HotelImage.id == image_id
    ).first()

    if image is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel image not found."
        )

    check_hotel_ownership(db, image.hotel_id, current_admin)

    content, extension = validate_image(file)

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid4().hex}{extension}"
    new_path = UPLOAD_DIR / filename

    new_path.write_bytes(content)

    old_url = image.image_url

    try:
        image.image_url = f"/uploads/hotels/{filename}"

        db.commit()
        db.refresh(image)

    except Exception:
        db.rollback()
        new_path.unlink(missing_ok=True)

        raise HTTPException(
            status_code=500,
            detail="Unable to replace hotel image."
        )

    old_path = UPLOAD_DIR / Path(old_url).name
    old_path.unlink(missing_ok=True)

    return image


# =========================================
# DELETE HOTEL IMAGE
# =========================================

@router.delete("/{image_id}")
def delete_hotel_image(
    image_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_hotel_admin)
):
    image = db.query(HotelImage).filter(
        HotelImage.id == image_id
    ).first()

    if image is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel image not found."
        )

    check_hotel_ownership(db, image.hotel_id, current_admin)

    old_path = UPLOAD_DIR / Path(image.image_url).name
    was_primary = image.is_primary
    hotel_id = image.hotel_id

    db.delete(image)
    db.flush()

    if was_primary:
        next_image = (
            db.query(HotelImage)
            .filter(HotelImage.hotel_id == hotel_id)
            .order_by(HotelImage.id.asc())
            .first()
        )

        if next_image:
            next_image.is_primary = True

    db.commit()

    old_path.unlink(missing_ok=True)

    return {
        "message": "Hotel image deleted successfully."
    }
