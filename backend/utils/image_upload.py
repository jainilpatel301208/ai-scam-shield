from contextlib import asynccontextmanager
from pathlib import Path
import tempfile
from typing import AsyncIterator

from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError

MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_IMAGE_TYPES = frozenset({"image/png", "image/jpeg", "image/jpg", "image/webp"})
EXTENSION_BY_MIME = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/webp": ".webp",
}
ALLOWED_EXTENSIONS = frozenset({".png", ".jpg", ".jpeg", ".webp"})


@asynccontextmanager
async def temporary_validated_image(file: UploadFile) -> AsyncIterator[tuple[Path, bytes, str]]:
    """Validate an uploaded image, yield a temp file path, and always delete it on exit."""
    content_type = (file.content_type or "").lower().strip()
    filename_ext = Path(file.filename or "").suffix.lower()

    if content_type and content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Upload a PNG, JPG, or WEBP image.",
        )

    if filename_ext and filename_ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file extension. Allowed formats: .png, .jpg, .jpeg, .webp.",
        )

    raw_bytes = await file.read(MAX_IMAGE_BYTES + 1)
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )

    if len(raw_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Image exceeds the 10 MB size limit.",
        )

    suffix = EXTENSION_BY_MIME.get(content_type) or filename_ext or ".png"
    temp_path: Path | None = None

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(raw_bytes)
            temp_path = Path(tmp.name)

        try:
            with Image.open(temp_path) as img:
                img.verify()
        except (UnidentifiedImageError, OSError) as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded file is not a valid PNG, JPG, or WEBP image.",
            ) from exc

        yield temp_path, raw_bytes, suffix
    finally:
        if temp_path is not None:
            temp_path.unlink(missing_ok=True)
