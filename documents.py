"""Bounded document extraction. Reject unreadable pages rather than hide omissions."""

import io
import os

from fastapi import HTTPException

MAX_PIXELS = 20_000_000
MAX_TEXT = 200_000


def ocr(image):
    import pytesseract

    if image.width * image.height > MAX_PIXELS:
        raise HTTPException(413, "Image exceeds 20 million pixels.")
    return pytesseract.image_to_string(
        image, lang=os.getenv("IDA_OCR_LANGUAGES", "eng+tam"), timeout=20
    ).strip()


def read_document(data, filename, content_type):
    suffix = filename.lower().rsplit(".", 1)[-1]
    allowed = {
        "pdf": {"application/pdf", "application/octet-stream"},
        "txt": {"text/plain", "application/octet-stream"},
        "png": {"image/png"},
        "jpg": {"image/jpeg"},
        "jpeg": {"image/jpeg"},
    }
    if suffix not in allowed or content_type not in allowed[suffix]:
        raise HTTPException(
            415,
            "File extension and content type must identify PDF, PNG, JPEG or UTF-8 text.",
        )
    if len(data) > 12 * 1024 * 1024:
        raise HTTPException(413, "Maximum upload size is 12 MB.")
    if suffix == "pdf" and not data.startswith(b"%PDF-"):
        raise HTTPException(422, "Invalid PDF signature.")
    pages = []
    try:
        if filename.lower().endswith(".pdf") or content_type == "application/pdf":
            import pymupdf as fitz
            from PIL import Image

            with fitz.open(stream=data, filetype="pdf") as doc:
                if len(doc) > 50:
                    raise HTTPException(413, "Maximum PDF length is 50 pages.")
                for page in doc:
                    text = page.get_text().strip()
                    if not text:
                        if page.rect.width * page.rect.height * 4 > MAX_PIXELS:
                            raise HTTPException(
                                413, "Scanned page exceeds rendering limit."
                            )
                        pix = page.get_pixmap(matrix=fitz.Matrix(2, 2))
                        with Image.open(io.BytesIO(pix.tobytes("png"))) as image:
                            text = ocr(image)
                    if not text:
                        raise HTTPException(
                            422,
                            "A PDF page is unreadable. No partial document was accepted.",
                        )
                    pages.append(text)
                    if sum(map(len, pages)) > MAX_TEXT:
                        raise HTTPException(
                            413, "Extracted text exceeds 200,000 characters."
                        )
            text = "\f".join(pages)
        elif content_type.startswith("image/"):
            from PIL import Image

            with Image.open(io.BytesIO(data)) as image:
                expected = "PNG" if suffix == "png" else "JPEG"
                if image.format != expected or getattr(image, "n_frames", 1) != 1:
                    raise HTTPException(415, "Unsupported or mismatched image format.")
                text = ocr(image)
        elif filename.lower().endswith(".txt"):
            text = data.decode("utf-8-sig")
            if any(ord(c) < 32 and c not in "\n\r\t\f" for c in text):
                raise HTTPException(
                    422, "Text contains unsupported control characters."
                )
        else:
            raise HTTPException(415, "Upload a PDF, photo/scan, or UTF-8 text file.")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            422,
            "Could not read the file. For scans, check Tesseract and eng/tam language packs.",
        ) from exc
    if len(text) > MAX_TEXT:
        raise HTTPException(413, "Extracted text exceeds 200,000 characters.")
    if not text.strip():
        raise HTTPException(422, "No readable text was found.")
    return text, pages
