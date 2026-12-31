"""Magic-byte and container validation for uploaded files."""

from __future__ import annotations

from io import BytesIO
from typing import Optional

from PIL import Image, UnidentifiedImageError

_EXECUTABLE_PREFIXES = (
    b"MZ",            # Windows PE / EXE / DLL
    b"\x7fELF",       # Linux ELF binary
    b"\xca\xfe\xba\xbe",  # Mach-O / Java class
    b"\xfe\xed\xfa\xce",  # Mach-O 32-bit
    b"\xfe\xed\xfa\xcf",  # Mach-O 64-bit
    b"\xcf\xfa\xed\xfe",  # Mach-O little-endian
    b"Salted__",      # OpenSSL encrypted payload
)

_IMAGE_FORMAT_MAP = {
    ".jpg": "JPEG",
    ".jpeg": "JPEG",
    ".png": "PNG",
    ".webp": "WEBP",
    ".gif": "GIF",
}


def _read_header(file_obj, size: int = 64) -> bytes:
    pos = file_obj.tell() if hasattr(file_obj, "tell") else 0
    try:
        file_obj.seek(0)
        return file_obj.read(size)
    finally:
        file_obj.seek(pos)


def _validate_video(header: bytes, ext: str) -> Optional[str]:
    if len(header) < 12:
        return "Uploaded file is too small or corrupted to be a valid video."

    if ext in (".mp4", ".m4v"):
        if header[4:8] != b"ftyp":
            return "Invalid MP4/M4V video signature. Encrypted, corrupted, or renamed files are not allowed."
        return None

    if ext == ".mov":
        atom = header[4:8]
        if atom not in (b"ftyp", b"moov", b"mdat", b"wide", b"free", b"skip"):
            return "Invalid MOV video signature. Encrypted, corrupted, or renamed files are not allowed."
        return None

    if ext in (".webm", ".mkv"):
        if not header.startswith(b"\x1a\x45\xdf\xa3"):
            return "Invalid WebM/MKV video signature. Encrypted, corrupted, or renamed files are not allowed."
        return None

    if ext == ".ogg":
        if not header.startswith(b"OggS"):
            return "Invalid OGG video signature. Encrypted, corrupted, or renamed files are not allowed."
        return None

    if ext == ".avi":
        if not (header[:4] == b"RIFF" and header[8:12] == b"AVI "):
            return "Invalid AVI video signature. Encrypted, corrupted, or renamed files are not allowed."
        return None

    return f'Unsupported video extension "{ext}".'


def _validate_image(file_obj, header: bytes, ext: str) -> Optional[str]:
    expected_fmt = _IMAGE_FORMAT_MAP.get(ext)
    if not expected_fmt:
        return f'Unsupported image extension "{ext}".'

    if expected_fmt == "JPEG" and not header.startswith(b"\xff\xd8\xff"):
        return "Invalid JPEG image signature. Renamed or corrupted files are not allowed."
    if expected_fmt == "PNG" and not header.startswith(b"\x89PNG\r\n\x1a\n"):
        return "Invalid PNG image signature. Renamed or corrupted files are not allowed."
    if expected_fmt == "GIF" and not (header.startswith(b"GIF87a") or header.startswith(b"GIF89a")):
        return "Invalid GIF image signature. Renamed or corrupted files are not allowed."
    if expected_fmt == "WEBP" and not (header[:4] == b"RIFF" and header[8:12] == b"WEBP"):
        return "Invalid WebP image signature. Renamed or corrupted files are not allowed."

    pos = file_obj.tell() if hasattr(file_obj, "tell") else 0
    try:
        file_obj.seek(0)
        raw = file_obj.read()
        with Image.open(BytesIO(raw)) as img:
            img.verify()
            if img.format != expected_fmt:
                return f"Image content ({img.format}) does not match extension {ext}."
    except (UnidentifiedImageError, OSError, ValueError):
        return "Invalid or corrupted image file."
    finally:
        file_obj.seek(pos)
    return None


def _validate_document_or_archive(file_obj, header: bytes, ext: str) -> Optional[str]:
    if ext == ".pdf":
        if not header.lstrip().startswith(b"%PDF-"):
            return "Invalid PDF signature. Renamed or encrypted non-PDF files are not allowed."
        return None

    if ext in (".zip", ".docx", ".xlsx", ".pptx", ".odp", ".key"):
        if not (header.startswith(b"PK\x03\x04") or header.startswith(b"PK\x05\x06")):
            return f"Invalid {ext} container signature. Renamed or corrupted files are not allowed."
        return None

    if ext in (".doc", ".xls", ".ppt", ".pps"):
        ole2 = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"
        if not (header.startswith(ole2) or header.startswith(b"PK\x03\x04")):
            return f"Invalid {ext} document signature. Renamed or corrupted files are not allowed."
        return None

    if ext == ".rtf":
        if not header.lstrip().startswith(b"{\\rtf"):
            return "Invalid RTF document signature."
        return None

    if ext == ".rar":
        if not header.startswith(b"Rar!\x1a\x07"):
            return "Invalid RAR archive signature."
        return None

    if ext == ".7z":
        if not header.startswith(b"7z\xbc\xaf\x27\x1c"):
            return "Invalid 7z archive signature."
        return None

    if ext == ".gz":
        if not header.startswith(b"\x1f\x8b"):
            return "Invalid GZIP archive signature."
        return None

    if ext in (".txt", ".csv", ".md"):
        pos = file_obj.tell() if hasattr(file_obj, "tell") else 0
        try:
            file_obj.seek(0)
            sample = file_obj.read(8192)
        finally:
            file_obj.seek(pos)
        if b"\x00" in sample:
            return f"Binary or encrypted content is not allowed in {ext} files."
        try:
            sample.decode("utf-8")
        except UnicodeDecodeError:
            return f"File content is not valid UTF-8 text for {ext}."
        return None

    return None


def validate_uploaded_file_signature(file_obj, ext: str, folder: str) -> Optional[str]:
    """Verify file magic bytes and structure match the declared extension.

    Returns an error message string if invalid, or None if valid.
    """
    header = _read_header(file_obj, 64)
    if not header:
        return "Uploaded file is empty."

    for prefix in _EXECUTABLE_PREFIXES:
        if header.startswith(prefix):
            return "Executable or encrypted binary files are not allowed."

    if folder == "videos":
        return _validate_video(header, ext)
    if folder == "images":
        return _validate_image(file_obj, header, ext)
    return _validate_document_or_archive(file_obj, header, ext)
