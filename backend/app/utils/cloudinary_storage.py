
from io import BytesIO
from pathlib import Path
from urllib.parse import urlparse
import re

import cloudinary
import cloudinary.uploader

from app.config import settings


cloudinary.config(
    cloud_name=settings.CLOUDINARY_CLOUD_NAME,
    api_key=settings.CLOUDINARY_API_KEY,
    api_secret=settings.CLOUDINARY_API_SECRET,
    secure=True
)


def upload_image(content: bytes, folder: str) -> dict:
    return cloudinary.uploader.upload(
        BytesIO(content),
        folder=f"stayease/{folder}",
        resource_type="image"
    )


def get_public_id(image_url: str) -> str | None:
    if not image_url or "res.cloudinary.com" not in image_url:
        return None

    path_parts = urlparse(image_url).path.split("/")

    try:
        upload_index = path_parts.index("upload")
        image_parts = path_parts[upload_index + 1:]

        if image_parts and re.fullmatch(r"v\d+", image_parts[0]):
            image_parts = image_parts[1:]

        public_id = "/".join(image_parts)
        return re.sub(r"\.[^.]+$", "", public_id) or None

    except (ValueError, IndexError):
        return None


def delete_image(public_id: str) -> dict:
    return cloudinary.uploader.destroy(
        public_id,
        resource_type="image"
    )


def delete_stored_image(image_url: str, local_folder: Path):
    """
    Supports both old local uploads and new Cloudinary URLs.
    """
    if not image_url:
        return

    if image_url.startswith("/uploads/"):
        local_path = local_folder / Path(image_url).name
        local_path.unlink(missing_ok=True)
        return

    public_id = get_public_id(image_url)

    if public_id:
        return delete_image(public_id)
