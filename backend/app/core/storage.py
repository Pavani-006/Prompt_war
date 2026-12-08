import io
import uuid
from pathlib import Path
from typing import Optional, Tuple
from fastapi import HTTPException, UploadFile, status
from PIL import Image

from app.core.config import get_settings
from app.core.security import init_firebase_admin

ALLOWED_MIME_TO_EXT = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}
MAX_IMAGE_BYTES = 5 * 1024 * 1024


async def validate_and_store_image(image: Optional[UploadFile]) -> Tuple[Optional[str], Optional[bytes], Optional[str]]:
    """Validate uploaded image bytes via MIME, size, and Pillow verification, then store it."""
    if image is None or not image.filename:
        return None, None, None

    content_type = (image.content_type or "").lower()
    if content_type not in ALLOWED_MIME_TO_EXT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Allowed formats: JPG, PNG, WebP.",
        )

    raw_bytes = await image.read()
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )

    if len(raw_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image exceeds the 5 MB maximum upload size.",
        )

    # Verify actual image signature & integrity with Pillow
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img:
            fmt = (img.format or "").upper()
            if fmt not in {"JPEG", "PNG", "WEBP"}:
                raise ValueError(f"Unsupported format {fmt}")
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is not a valid JPG, PNG, or WebP image.",
        )

    ext = ALLOWED_MIME_TO_EXT[content_type]
    object_name = f"item_{uuid.uuid4().hex}.{ext}"
    settings = get_settings()

    # Try Firebase Storage if configured
    fb_app = init_firebase_admin()
    if fb_app is not None and settings.firebase_storage_bucket:
        try:
            from firebase_admin import storage as fb_storage  # type: ignore[import-not-found]

            bucket = fb_storage.bucket(settings.firebase_storage_bucket)
            blob = bucket.blob(f"items/{object_name}")
            blob.upload_from_string(raw_bytes, content_type=content_type)
            blob.make_public()
            return blob.public_url, raw_bytes, content_type
        except Exception:
            # Fall back to local disk only if bucket upload fails unexpectedly
            pass

    upload_dir = Path(settings.local_upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    target = upload_dir / object_name
    target.write_bytes(raw_bytes)
    return f"/api/uploads/{object_name}", raw_bytes, content_type


def is_firebase_storage_active() -> bool:
    settings = get_settings()
    return bool(init_firebase_admin() is not None and settings.firebase_storage_bucket)
