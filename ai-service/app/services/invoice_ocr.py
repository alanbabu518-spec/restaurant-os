import io
import re
from datetime import datetime
from pathlib import Path



ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".webp", ".tif", ".tiff"}


def _normalise_amount(value: str):
    try:
        return round(float(value.replace(",", "").replace("₹", "").strip()), 2)
    except (TypeError, ValueError):
        return None


def _find_date(text: str, labels):
    label_pattern = "|".join(labels)
    match = re.search(
        rf"(?:{label_pattern})\s*[:#-]?\s*(\d{{1,4}}[./-]\d{{1,2}}[./-]\d{{1,4}})",
        text,
        re.IGNORECASE,
    )
    if not match:
        return None
    raw = match.group(1)
    for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%d.%m.%Y", "%Y-%m-%d",
                "%Y/%m/%d", "%m/%d/%Y", "%d/%m/%y", "%d-%m-%y"):
        try:
            return datetime.strptime(raw, fmt).date().isoformat()
        except ValueError:
            continue
    return None


def parse_invoice_text(text: str, extraction_method="PDF_TEXT"):
    """Conservative invoice parser. Every result is marked for human review."""
    clean_lines = [re.sub(r"\s+", " ", line).strip() for line in text.splitlines()]
    clean_lines = [line for line in clean_lines if line]
    normalised = "\n".join(clean_lines)

    invoice_match = re.search(
        r"(?:invoice|inv)\s*(?:number|no\.?|#)\s*[:#-]?\s*([A-Z0-9][A-Z0-9./_-]{1,})",
        normalised,
        re.IGNORECASE,
    )

    supplier_name = None
    ignored = ("tax invoice", "invoice", "bill to", "ship to", "date", "gst")
    for line in clean_lines[:8]:
        if len(line) >= 3 and not any(word in line.lower() for word in ignored):
            if not re.search(r"\b\d{2,}\b", line):
                supplier_name = line[:160]
                break

    subtotal_matches = re.findall(
        r"(?:sub\s*total|taxable\s+amount|amount\s+before\s+tax)\s*[:\-]?\s*(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d{1,2})?)",
        normalised,
        re.IGNORECASE,
    )
    subtotal = _normalise_amount(subtotal_matches[-1]) if subtotal_matches else None

    tax_components = re.findall(
        r"\b(?:CGST|SGST|IGST)\b\s*(?:(?:@\s*)?\d+(?:\.\d+)?\s*%)?\s*[:\-]?\s*(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d{1,2})?)",
        normalised,
        re.IGNORECASE,
    )
    if tax_components:
        tax_amount = round(sum(_normalise_amount(value) or 0 for value in tax_components), 2)
    else:
        tax_match = re.search(
            r"(?:total\s+tax|tax\s+amount|GST\s+amount)\s*[:\-]?\s*(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d{1,2})?)",
            normalised,
            re.IGNORECASE,
        )
        tax_amount = _normalise_amount(tax_match.group(1)) if tax_match else None

    tax_rate_match = re.search(
        r"(?:\bGST\b|\btax\b)\s*(?:rate)?\s*[:@]?\s*(\d{1,2}(?:\.\d+)?)\s*%",
        normalised,
        re.IGNORECASE,
    )
    tax_rate = float(tax_rate_match.group(1)) if tax_rate_match else None

    total = None
    total_labels = (
        r"(?:grand\s+total|invoice\s+total|total\s+amount|net\s+payable|amount\s+due|"
        r"total\s+payable|total)"
    )
    total_matches = re.findall(
        rf"{total_labels}\s*[:\-]?\s*(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d{{1,2}})?)",
        normalised,
        re.IGNORECASE,
    )
    if total_matches:
        total = _normalise_amount(total_matches[-1])

    line_items = []
    row_pattern = re.compile(
        r"^(?P<description>[A-Za-z][A-Za-z0-9 ()&/.,_-]{1,70}?)\s+"
        r"(?P<quantity>\d+(?:\.\d+)?)\s+"
        r"(?:(?:kg|g|l|ml|pcs|pack|box|unit)\s+)?"
        r"(?P<unit_price>[\d,]+(?:\.\d{1,2})?)\s+"
        r"(?P<line_total>[\d,]+(?:\.\d{1,2})?)$",
        re.IGNORECASE,
    )
    for line in clean_lines:
        match = row_pattern.match(line)
        if not match:
            continue
        quantity = float(match.group("quantity"))
        unit_price = _normalise_amount(match.group("unit_price"))
        line_total = _normalise_amount(match.group("line_total"))
        if quantity > 0 and unit_price is not None:
            line_items.append({
                "description": match.group("description").strip(),
                "quantity": quantity,
                "unit_price": unit_price,
                "line_total": line_total,
            })

    warnings = [
        "Review every extracted value before saving. OCR can misread digits, dates and decimal points.",
        "Handwritten invoice text may not be recognised accurately by the OCR engine.",
        "Line items are suggestions only; map each one to a restaurant ingredient before saving.",
    ]
    if not invoice_match:
        warnings.append("Invoice number was not detected.")
    if not total:
        warnings.append("Invoice total was not detected.")
    if not line_items:
        warnings.append("No line items could be confidently detected. Add or correct items manually.")

    return {
        "supplier_name": supplier_name,
        "invoice_number": invoice_match.group(1) if invoice_match else None,
        "invoice_date": _find_date(normalised, [r"invoice\s+date", r"date"]),
        "due_date": _find_date(normalised, [r"due\s+date", r"payment\s+due"]),
        "subtotal": subtotal,
        "tax_amount": tax_amount,
        "tax_rate_percent": tax_rate,
        "total_amount": total,
        "currency": "INR",
        "line_items": line_items,
        "extraction_method": extraction_method,
        "manual_review_required": True,
        "warnings": warnings,
    }


def extract_invoice(file_bytes: bytes, filename: str):
    import fitz
    import pytesseract
    from PIL import Image
    import os

    tesseract_cmd = os.getenv("TESSERACT_CMD")
    if tesseract_cmd:
        pytesseract.pytesseract.tesseract_cmd = tesseract_cmd

    extension = Path(filename or "").suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise ValueError("Unsupported file type. Upload a PDF or image file.")

    text = ""
    method = "OCR"

    if extension == ".pdf":
        document = fitz.open(stream=file_bytes, filetype="pdf")
        pages_text = [page.get_text("text") for page in document]
        text = "\n".join(pages_text).strip()
        if len(text) >= 40:
            method = "PDF_TEXT"
        else:
            ocr_pages = []
            for page in document:
                pixmap = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
                image = Image.open(io.BytesIO(pixmap.tobytes("png")))
                ocr_pages.append(pytesseract.image_to_string(image, config="--psm 6"))
            text = "\n".join(ocr_pages).strip()
            method = "TESSERACT_OCR"
    else:
        image = Image.open(io.BytesIO(file_bytes)).convert("RGB")
        text = pytesseract.image_to_string(image, config="--psm 6").strip()
        method = "TESSERACT_OCR"

    if not text:
        raise ValueError(
            "No readable text was found. Try a clearer scan or enter the invoice manually."
        )

    result = parse_invoice_text(text, method)
    result["raw_text"] = text[:30000]
    return result