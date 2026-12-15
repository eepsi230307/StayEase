
from pathlib import Path

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
)
from sqlalchemy.orm import Session
from app.models.hotel import Hotel
from app.database import get_db
from app.models.room import Room
from app.models.room_image import RoomImage
from app.models.user import User
from app.schemas.room_image import RoomImageResponse
from app.utils.token import get_current_hotel_admin
from app.utils.cloudinary_storage import (
    upload_image,
    delete_image,
    delete_stored_image,
)


router = APIRouter(
    prefix="/room-images",
    tags=["Room Images"]
)

UPLOAD_DIR = (
    Path(__file__).resolve().parent.parent.parent
    / "uploads"
    / "rooms"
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


def get_owned_room(
    db: Session,
    room_id: int,
    current_admin: User
):
    room = db.query(Room).filter(
        Room.id == room_id,
        Room.hotel_id == current_admin.hotel_id
    ).first()

    if room is None:
        raise HTTPException(
            status_code=404,
            detail="Room not found in your assigned hotel."
        )

    return room


def cleanup_cloudinary_assets(assets):
    for asset in assets:
        try:
            delete_image(asset["public_id"])
        except Exception:
            pass


@router.post(
    "/rooms/{room_id}",
    response_model=list[RoomImageResponse]
)
def upload_room_images(
    room_id: int,
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_hotel_admin)
):
    get_owned_room(db, room_id, current_admin)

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

            asset = upload_image(content, "rooms")
            uploaded_assets.append(asset)

            new_images.append(
                RoomImage(
                    image_url=asset["secure_url"],
                    room_id=room_id
                )
            )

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
            detail="Unable to upload room images."
        )



@router.get(
    "/rooms/{room_id}",
    response_model=list[RoomImageResponse]
)
def get_room_images(
    room_id: int,
    db: Session = Depends(get_db)
):
    room = db.query(Room).join(Hotel).filter(
        Room.id == room_id,
        Hotel.is_active.is_(True)
    ).first()

    if room is None:
        raise HTTPException(
            status_code=404,
            detail="Room not found."
        )

    return (
        db.query(RoomImage)
        .filter(RoomImage.room_id == room_id)
        .order_by(RoomImage.id.asc())
        .all()
    )


@router.put(
    "/{image_id}",
    response_model=RoomImageResponse
)
def replace_room_image(
    image_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_hotel_admin)
):
    image = db.query(RoomImage).filter(
        RoomImage.id == image_id
    ).first()

    if image is None:
        raise HTTPException(
            status_code=404,
            detail="Room image not found."
        )

    get_owned_room(db, image.room_id, current_admin)

    content = validate_image(file)
    old_url = image.image_url
    asset = None

    try:
        asset = upload_image(content, "rooms")
        image.image_url = asset["secure_url"]

        db.commit()
        db.refresh(image)

    except Exception:
        db.rollback()

        if asset:
            cleanup_cloudinary_assets([asset])

        raise HTTPException(
            status_code=500,
            detail="Unable to replace room image."
        )

    try:
        delete_stored_image(old_url, UPLOAD_DIR)
    except Exception:
        pass

    return image


@router.delete("/{image_id}")
def delete_room_image(
    image_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_hotel_admin)
):
    image = db.query(RoomImage).filter(
        RoomImage.id == image_id
    ).first()

    if image is None:
        raise HTTPException(
            status_code=404,
            detail="Room image not found."
        )

    get_owned_room(db, image.room_id, current_admin)

    old_url = image.image_url

    db.delete(image)
    db.commit()

    try:
        delete_stored_image(old_url, UPLOAD_DIR)
    except Exception:
        pass

    return {
        "message": "Room image deleted successfully."
    }
