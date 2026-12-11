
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
from app.models.room import Room
from app.models.room_image import RoomImage
from app.models.user import User
from app.schemas.room_image import RoomImageResponse
from app.utils.token import get_current_hotel_admin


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

    return content, extension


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


# =========================================
# UPLOAD MULTIPLE ROOM IMAGES
# =========================================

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

            new_images.append(
                RoomImage(
                    image_url=f"/uploads/rooms/{filename}",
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

        for path in saved_paths:
            path.unlink(missing_ok=True)

        raise

    except Exception:
        db.rollback()

        for path in saved_paths:
            path.unlink(missing_ok=True)

        raise HTTPException(
            status_code=500,
            detail="Unable to upload room images."
        )


# =========================================
# VIEW ROOM GALLERY - PUBLIC
# =========================================

@router.get(
    "/rooms/{room_id}",
    response_model=list[RoomImageResponse]
)
def get_room_images(
    room_id: int,
    db: Session = Depends(get_db)
):
    room = db.query(Room).filter(
        Room.id == room_id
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


# =========================================
# REPLACE ROOM IMAGE
# =========================================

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

    content, extension = validate_image(file)

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid4().hex}{extension}"
    new_path = UPLOAD_DIR / filename

    new_path.write_bytes(content)

    old_url = image.image_url

    try:
        image.image_url = f"/uploads/rooms/{filename}"

        db.commit()
        db.refresh(image)

    except Exception:
        db.rollback()
        new_path.unlink(missing_ok=True)

        raise HTTPException(
            status_code=500,
            detail="Unable to replace room image."
        )

    old_path = UPLOAD_DIR / Path(old_url).name
    old_path.unlink(missing_ok=True)

    return image


# =========================================
# DELETE ROOM IMAGE
# =========================================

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

    old_path = UPLOAD_DIR / Path(image.image_url).name

    db.delete(image)
    db.commit()

    old_path.unlink(missing_ok=True)

    return {
        "message": "Room image deleted successfully."
    }
