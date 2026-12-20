import io
import re
from pathlib import Path
from PIL import Image
import pymupdf
import pytesseract
from app.services.text_cleaner import clean_nepali_text

# Configure Tesseract path (Windows default install location)
TESSERACT_EXE = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
if Path(TESSERACT_EXE).exists():
    pytesseract.pytesseract.tesseract_cmd = TESSERACT_EXE


def is_text_corrupted_or_empty(text: str) -> bool:
    """
    Checks if extracted text is:
    1. Empty or nearly empty (scanned image PDF)
    2. Corrupted by font glyph mappings (extended ASCII like è, Ĥ, ǒ, Ƶ)
    3. Legacy 8-bit Nepali font (Preeti/Kantipur typed as ASCII: gcd,T{-.*)
    """
    stripped = text.strip()
    if len(stripped) < 20:
        return True

    total_len = len(stripped)
    devanagari_count = sum(1 for ch in stripped if 0x0900 <= ord(ch) <= 0x097F)
    corrupted_count = sum(1 for ch in stripped if ord(ch) > 127 and not (0x0900 <= ord(ch) <= 0x097F))

    # Case 1: Corrupted glyphs (ligature font encoding issues)
    if corrupted_count > 0 and (corrupted_count / total_len) > 0.015:
        return True

    # Case 2: Preeti / Legacy Nepali Font check
    if (devanagari_count / total_len) < 0.15:
        preeti_symbols = sum(1 for ch in stripped if ch in r"{}\+*~|`=[]")
        if preeti_symbols > 5 or (preeti_symbols / total_len) > 0.005:
            return True
        if devanagari_count == 0:
            return True

    return False


def remove_table_lines(pil_img: Image.Image) -> Image.Image:
    """
    Removes long horizontal and vertical table borders to prevent
    Tesseract from skipping rows or jumbling columns.
    """
    gray = pil_img.convert("L")
    bw = gray.point(lambda p: 0 if p < 200 else 255)

    w, h = bw.size
    raw = bw.tobytes()

    min_horiz = int(w * 0.20)
    h_pattern = rb"\x00{" + str(min_horiz).encode() + rb",}"
    rows = [
        re.sub(h_pattern, lambda m: b"\xff" * len(m.group(0)), raw[y * w : (y + 1) * w])
        for y in range(h)
    ]
    no_horiz = Image.frombytes("L", (w, h), b"".join(rows))

    rot = no_horiz.transpose(Image.Transpose.ROTATE_90)
    rw, rh = rot.size
    rraw = rot.tobytes()
    min_vert = int(rw * 0.10)
    v_pattern = rb"\x00{" + str(min_vert).encode() + rb",}"
    vrows = [
        re.sub(v_pattern, lambda m: b"\xff" * len(m.group(0)), rraw[y * rw : (y + 1) * rw])
        for y in range(rh)
    ]
    cleaned_rot = Image.frombytes("L", (rw, rh), b"".join(vrows))

    return cleaned_rot.transpose(Image.Transpose.ROTATE_270)


def ocr_page(page: pymupdf.Page) -> str:
    """
    Renders a PDF page at 300 DPI, cleans table gridlines, and runs Nepali+English OCR.
    """
    pix = page.get_pixmap(dpi=300)
    img = Image.open(io.BytesIO(pix.tobytes("png")))
    cleaned_img = remove_table_lines(img)

    text = pytesseract.image_to_string(cleaned_img, lang="nep+eng")
    return text.strip()


def extract_text_from_pdf(file_path: str) -> dict:
    """
    Main extraction service:
    1. Attempts direct PyMuPDF text extraction.
    2. Performs quality checks (scanned, legacy font, or corrupted encoding).
    3. Falls back to preprocessed Nepali OCR per page when necessary.
    4. Cleans and normalizes Nepali text per page and overall.
    """
    try:
        extracted_pages = []

        with pymupdf.open(file_path) as document:
            for page_number, page in enumerate(document, start=1):
                raw_text = page.get_text("text").strip()

                if is_text_corrupted_or_empty(raw_text):
                    page_text = ocr_page(page)
                    method = "ocr"
                else:
                    page_text = raw_text
                    method = "direct"

                cleaned_page_text = clean_nepali_text(page_text)

                extracted_pages.append({
                    "page": page_number,
                    "text": cleaned_page_text,
                    "method": method
                })

        full_text = "\n\n".join(page["text"] for page in extracted_pages if page["text"])

        if not full_text.strip():
            return {
                "success": False,
                "message": "PDF बाट पाठ निकाल्न सकिएन।",
                "text": "",
                "pages": []
            }

        return {
            "success": True,
            "message": "PDF बाट पाठ सफलतापूर्वक निकालियो।",
            "text": full_text,
            "pages": extracted_pages
        }

    except Exception as error:
        return {
            "success": False,
            "message": f"PDF प्रशोधन गर्दा त्रुटि भयो: {str(error)}",
            "text": "",
            "pages": []
        }
