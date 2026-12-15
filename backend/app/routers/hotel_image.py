
from pathlib import Path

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
from app.utils.cloudinary_storage import (
    upload_image,
    delete_image,
    delete_stored_image,
)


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
        or (
            extension == ".webp"
            and content.startswith(b"RIFF")
            and content[8:12] == b"WEBP"
        )
    )

    if not valid_signature:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is not a valid image."
        )

    return content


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


def cleanup_cloudinary_assets(assets):
    for asset in assets:
        try:
            delete_image(asset["public_id"])
        except Exception:
            pass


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

    uploaded_assets = []
    new_images = []

    try:
        for uploaded_file in files:
            content = validate_image(uploaded_file)

            asset = upload_image(content, "hotels")
            uploaded_assets.append(asset)

            new_images.append(
                HotelImage(
                    image_url=asset["secure_url"],
                    hotel_id=hotel_id,
                    is_primary=False
                )
            )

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
        cleanup_cloudinary_assets(uploaded_assets)
        raise

    except Exception:
        db.rollback()
        cleanup_cloudinary_assets(uploaded_assets)

        raise HTTPException(
            status_code=500,
            detail="Unable to upload hotel images."
        )



@router.get(
    "/hotels/{hotel_id}",
    response_model=list[HotelImageResponse]
)
def get_hotel_images(
    hotel_id: int,
    db: Session = Depends(get_db)
):
    hotel = db.query(Hotel).filter(
        Hotel.id == hotel_id,
        Hotel.is_active.is_(True)
    ).first()

    if hotel is None:
        raise HTTPException(
            status_code=404,
            detail="Hotel not found."
        )

    return (
        db.query(HotelImage)
        .filter(HotelImage.hotel_id == hotel_id)
        .order_by(
            HotelImage.is_primary.desc(),
            HotelImage.id.asc()
        )
        .all()
    )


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

    content = validate_image(file)
    old_url = image.image_url
    asset = None

    try:
        asset = upload_image(content, "hotels")
        image.image_url = asset["secure_url"]

        db.commit()
        db.refresh(image)

    except Exception:
        db.rollback()

        if asset:
            cleanup_cloudinary_assets([asset])

        raise HTTPException(
            status_code=500,
            detail="Unable to replace hotel image."
        )

    try:
        delete_stored_image(old_url, UPLOAD_DIR)
    except Exception:
        pass

    return image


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

    old_url = image.image_url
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

    try:
        delete_stored_image(old_url, UPLOAD_DIR)
    except Exception:
        pass

    return {
        "message": "Hotel image deleted successfully."
    }
