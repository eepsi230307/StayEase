
from pathlib import Path
import json
import sys

from sqlalchemy import select

from app.database import SessionLocal
from app.models.hotel_image import HotelImage
from app.models.room_image import RoomImage
from app.utils.cloudinary_storage import upload_image


BASE_DIR = Path(__file__).resolve().parent
REPORT_FILE = BASE_DIR / "cloudinary_migration_report.json"

IMAGES = [
    {
        "type": "hotel",
        "id": 1,
        "path": BASE_DIR / "uploads" / "hotels" /
                "0c38d323fd7c4ff9a39898ac3742215d.png",
        "folder": "hotels",
    },
    {
        "type": "hotel",
        "id": 2,
        "path": BASE_DIR / "uploads" / "hotels" /
                "6ba87cadf14743e7b6c4477b78aea720.png",
        "folder": "hotels",
    },
    {
        "type": "room",
        "id": 1,
        "path": BASE_DIR / "uploads" / "rooms" /
                "3e8f2479ece6486cbb27fbe63031d8ac.png",
        "folder": "rooms",
    },
    {
        "type": "room",
        "id": 3,
        "path": BASE_DIR / "uploads" / "rooms" /
                "582d89f25a9e4112b70d49fb4a7c6c74.png",
        "folder": "rooms",
    },
]


def get_model(image_type):
    return HotelImage if image_type == "hotel" else RoomImage


def dry_run():
    db = SessionLocal()

    try:
        print("\n--- CLOUDINARY MIGRATION: DRY RUN ---")

        for item in IMAGES:
            model = get_model(item["type"])
            record = db.get(model, item["id"])

            if not item["path"].is_file():
                print(f"ERROR: Missing file: {item['path']}")
                continue

            if record is None:
                print(
                    f"ERROR: Missing {item['type']} "
                    f"record ID {item['id']}"
                )
                continue

            if Path(record.image_url).name != item["path"].name:
                print(
                    f"ERROR: Filename mismatch for "
                    f"{item['type']} record {item['id']}"
                )
                continue

            print(
                f"OK: {item['type']} {item['id']} | "
                f"File exists | URL: {record.image_url}"
            )

        print("\nDry run complete. No changes made.")

    finally:
        db.close()


def migrate():
    db = SessionLocal()
    uploaded_assets = []

    try:
        print("\n--- CLOUDINARY MIGRATION: APPLY ---")

        # Validate all four records before uploading.
        updates = []

        for item in IMAGES:
            model = get_model(item["type"])
            record = db.get(model, item["id"])

            if record is None:
                raise RuntimeError(
                    f"Missing {item['type']} record {item['id']}"
                )

            if not item["path"].is_file():
                raise RuntimeError(
                    f"Missing file: {item['path']}"
                )

            if "res.cloudinary.com" in record.image_url:
                raise RuntimeError(
                    f"{item['type']} record {item['id']} "
                    "already uses Cloudinary. Stopping."
                )

            expected_prefix = f"/uploads/{item['folder']}/"

            if not record.image_url.startswith(expected_prefix):
                raise RuntimeError(
                    f"Unexpected existing URL: {record.image_url}"
                )

            if Path(record.image_url).name != item["path"].name:
                raise RuntimeError(
                    f"Filename mismatch for "
                    f"{item['type']} record {item['id']}"
                )

            updates.append((record, item))

        # Upload all images and collect their URLs.
        for record, item in updates:
            print(
                f"\nUploading {item['type']} record "
                f"{item['id']}..."
            )

            result = upload_image(
                item["path"].read_bytes(),
                item["folder"]
            )

            secure_url = result.get("secure_url")
            public_id = result.get("public_id")

            if not secure_url or not public_id:
                raise RuntimeError(
                    "Cloudinary did not return a valid URL "
                    "and public ID."
                )

            if "res.cloudinary.com" not in secure_url:
                raise RuntimeError(
                    f"Unexpected Cloudinary URL: {secure_url}"
                )

            record.image_url = secure_url

            uploaded_assets.append({
                "type": item["type"],
                "record_id": item["id"],
                "public_id": public_id,
                "secure_url": secure_url,
            })

            print(f"URL: {secure_url}")
            print(f"Public ID: {public_id}")

        # Update all four database rows together.
        db.commit()

        report = {
            "status": "success",
            "uploaded_assets": uploaded_assets,
        }

        REPORT_FILE.write_text(
            json.dumps(report, indent=4),
            encoding="utf-8"
        )

        print("\nSUCCESS: All four images migrated!")
        print(f"Migration report saved to: {REPORT_FILE}")

    except Exception as error:
        db.rollback()

        # Preserve the details of successful uploads for recovery.
        report = {
            "status": "failed",
            "error": str(error),
            "uploaded_assets": uploaded_assets,
        }

        REPORT_FILE.write_text(
            json.dumps(report, indent=4),
            encoding="utf-8"
        )

        print("\nMIGRATION FAILED.")
        print(f"Reason: {error}")
        print("Database transaction rolled back.")
        print(f"Recovery report saved to: {REPORT_FILE}")

        if uploaded_assets:
            print(
                "Some Cloudinary assets may have uploaded. "
                "They have NOT been deleted."
            )

        sys.exit(1)

    finally:
        db.close()


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in {
        "dry-run", "apply"
    }:
        print(
            "Usage:\n"
            "python migrate_images_to_cloudinary.py dry-run\n"
            "python migrate_images_to_cloudinary.py apply"
        )
        sys.exit(1)

    if sys.argv[1] == "dry-run":
        dry_run()
    else:
        migrate()
