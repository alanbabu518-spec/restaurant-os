import base64
import io
import json
import logging
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {
    ".pdf", ".png", ".jpg", ".jpeg",
    ".webp", ".tif", ".tiff",
}

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")


# ---------------------------------------------------------
# NORMALIZATION HELPERS
# ---------------------------------------------------------

def normalize_amount(value):
    """Normalize amounts such as 6 860,45 and 1,250.50."""

    if value is None or value == "":
        return None

    if isinstance(value, (int, float)):
        return float(value)

    value = str(value).strip()

    value = re.sub(r"[^\d,.\-\s]", "", value)
    value = value.replace(" ", "")

    if not value:
        return None

    if "," in value and "." in value:
        if value.rfind(",") > value.rfind("."):
            value = value.replace(".", "").replace(",", ".")
        else:
            value = value.replace(",", "")

    elif "," in value:
        if re.search(r",\d{1,2}$", value):
            value = value.replace(",", ".")
        else:
            value = value.replace(",", "")

    try:
        return float(value)
    except ValueError:
        return None


def normalize_date(value):
    """Convert common invoice date formats into YYYY-MM-DD."""

    if not value:
        return None

    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d")

    value = str(value).strip()

    # Day-first formats stay ahead of month-first formats
    # because Indian invoices normally use DD/MM/YYYY.
    formats = [
        "%Y-%m-%d",
        "%d-%m-%Y",
        "%d/%m/%Y",
        "%m/%d/%Y",
        "%d.%m.%Y",
        "%Y/%m/%d",
        "%d %b %Y",
        "%d %B %Y",
        "%b %d, %Y",
        "%B %d, %Y",
        "%d-%b-%Y",
        "%d/%b/%Y",
        "%d/%m/%y",
        "%d-%m-%y",
        "%d %b, %Y",
    ]

    for date_format in formats:
        try:
            return datetime.strptime(
                value,
                date_format,
            ).strftime("%Y-%m-%d")
        except ValueError:
            continue

    return None


def get_first(data, *keys):
    """Return the first available non-empty dictionary value."""

    if not isinstance(data, dict):
        return None

    for key in keys:
        value = data.get(key)

        if value is not None and value != "":
            return value

    return None


def normalize_line_items(items):
    """Normalize extracted invoice line items."""

    normalized = []

    if not isinstance(items, list):
        return normalized

    for item in items:
        if not isinstance(item, dict):
            continue

        description = get_first(
            item,
            "description",
            "item_description",
            "product_name",
            "item_name",
            "name",
            "product",
        )

        quantity = normalize_amount(
            get_first(
                item,
                "quantity",
                "qty",
                "units",
            )
        )

        unit_price = normalize_amount(
            get_first(
                item,
                "unit_price",
                "unit_cost",
                "price_per_unit",
                "rate",
                "price",
            )
        )

        total = normalize_amount(
            get_first(
                item,
                "total",
                "line_total",
                "total_amount",
                "amount",
                "line_amount",
            )
        )

        # Derive a missing value using plain arithmetic on printed
        # values. This is safer than asking Gemini to calculate.
        if unit_price is None and quantity and total is not None:
            unit_price = round(total / quantity, 2)

        if total is None and quantity is not None and unit_price is not None:
            total = round(quantity * unit_price, 2)

        normalized.append({
            "description": str(description or "").strip(),
            "quantity": quantity,
            "unit": get_first(
                item,
                "unit",
                "uom",
                "measurement",
            ),
            "unit_price": unit_price,
            "total": total,
        })

    return normalized


# ---------------------------------------------------------
# DOCUMENT PREPARATION
# ---------------------------------------------------------

def prepare_document(file_bytes, filename):
    """Convert PDF or image files into PNG pages."""

    extension = Path(filename).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise ValueError(
            f"Unsupported invoice file type: {extension or 'unknown'}"
        )

    if not file_bytes:
        raise ValueError("The uploaded invoice file is empty.")

    pages = []

    if extension == ".pdf":
        try:
            import fitz
        except ImportError as exc:
            raise RuntimeError(
                "PyMuPDF is not installed. "
                "Install it using: pip install pymupdf"
            ) from exc

        try:
            pdf = fitz.open(
                stream=file_bytes,
                filetype="pdf",
            )

            if pdf.page_count == 0:
                raise ValueError(
                    "The uploaded PDF contains no pages."
                )

            for page in pdf:
                pixmap = page.get_pixmap(
                    matrix=fitz.Matrix(2, 2),
                    alpha=False,
                )

                pages.append({
                    "data": pixmap.tobytes("png"),
                    "mime_type": "image/png",
                })

            pdf.close()

        except Exception:
            logger.exception("Failed to prepare PDF invoice")
            raise

    else:
        try:
            from PIL import Image

            image = Image.open(
                io.BytesIO(file_bytes)
            ).convert("RGB")

            output = io.BytesIO()
            image.save(output, format="PNG")

            pages.append({
                "data": output.getvalue(),
                "mime_type": "image/png",
            })

        except Exception as exc:
            raise ValueError(
                "Unable to read the uploaded invoice image."
            ) from exc

    return pages


# ---------------------------------------------------------
# GEMINI AI EXTRACTION
# ---------------------------------------------------------

def gemini_extract(pages):
    """Extract invoice information using the Gemini API."""

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        logger.warning(
            "GEMINI_API_KEY is not configured. "
            "Using Tesseract fallback."
        )
        return None

    model = GEMINI_MODEL.strip()

    if model.startswith("models/"):
        model = model.replace("models/", "", 1)

    if not model:
        raise RuntimeError(
            "GEMINI_MODEL is not configured correctly."
        )

    prompt = """
You are an expert supplier invoice data extraction system.

Carefully inspect EVERY page of the uploaded invoice.

Return ONLY valid JSON. Do not include Markdown or explanations.

Use exactly this JSON structure:

{
    "supplier_name": null,
    "customer_name": null,
    "invoice_number": null,
    "invoice_date": null,
    "due_date": null,
    "subtotal": null,
    "tax": null,
    "total": null,
    "currency": null,
    "line_items": [
        {
            "description": null,
            "quantity": null,
            "unit": null,
            "unit_price": null,
            "total": null
        }
    ]
}

IMPORTANT SUPPLIER RULES:
- supplier_name means the company SELLING or ISSUING the goods.
- Look for Supplier, Seller, Vendor, From, Sold By,
  and the supplier's business details.
- customer_name means the company BUYING the goods.
- Look for Bill To, Buyer, Customer, Ship To and Delivery To.
- NEVER use the customer or restaurant name as supplier_name.
- Do not assume a company name in the heading is the supplier.
- If the supplier cannot be identified confidently, return null.

IMPORTANT AMOUNT RULES:
- subtotal means the amount before tax.
- tax means the actual tax amount, including GST, VAT,
  CGST, SGST or IGST where applicable.
- If separate tax amounts are shown, add them to obtain
  the total tax amount.
- total means the final payable invoice amount after tax
  and adjustments.
- Prefer Grand Total, Net Payable, Amount Due,
  Balance Due and Total Payable labels.
- Do not confuse subtotal with final invoice total.
- Do not use a previous balance or payment amount as
  the current invoice total.
- Do not calculate missing amounts unless the invoice
  explicitly provides enough information and the result
  is unambiguous.
- Do not invent missing values.

IMPORTANT LINE ITEM RULES:
- Extract every identifiable product or service row.
- Read description, quantity, unit, unit price and
  line total separately.
- Do not confuse unit price with line total.
- Preserve the product description as printed.
- Include products such as coffee, cups, packaging,
  ingredients and other invoice items.
- Do not include subtotal, tax or grand total as line items.
- Do not invent quantities or prices.

GENERAL RULES:
- Read printed and handwritten details carefully.
- Inspect tables and summary sections, including the
  bottom of each invoice page.
- Preserve the original invoice number.
- Invoice number may be labelled Invoice No, Inv #,
  Bill No or Invoice Number.
- invoice_date may be labelled Date, Invoice Date or Dated.
  due_date may be labelled Due Date or Payment Due.
- If only one date is printed near the invoice number,
  use it as invoice_date.
- Return dates in YYYY-MM-DD format where possible.
- Return monetary values as numbers without currency symbols.
- Use null when a value is missing or cannot be read.
- Do not guess.
"""

    parts = [{"text": prompt}]

    for page in pages:
        encoded_image = base64.b64encode(
            page["data"]
        ).decode("utf-8")

        parts.append({
            "inline_data": {
                "mime_type": page["mime_type"],
                "data": encoded_image,
            }
        })

    payload = {
        "contents": [
            {
                "parts": parts,
            }
        ],
        "generationConfig": {
            "temperature": 0,
            "responseMimeType": "application/json",
        },
    }

    encoded_model = urllib.parse.quote(
        model,
        safe="-._",
    )

    url = (
        "https://generativelanguage.googleapis.com/v1beta/"
        f"models/{encoded_model}:generateContent"
        f"?key={api_key}"
    )

    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
        },
        method="POST",
    )

    response_data = None

    for attempt in range(3):
        try:
            with urllib.request.urlopen(
                request,
                timeout=90,
            ) as response:
                response_data = json.loads(
                    response.read().decode("utf-8")
                )

            break

        except urllib.error.HTTPError as exc:
            detail = exc.read().decode(
                "utf-8",
                errors="replace",
            )

            if exc.code in (429, 500, 502, 503, 504) and attempt < 2:
                logger.warning(
                    "Gemini temporarily unavailable "
                    "(HTTP %s). Retry %s/2.",
                    exc.code,
                    attempt + 1,
                )

                time.sleep(2 ** (attempt + 1))
                continue

            logger.error(
                "Gemini API HTTP error %s: %s",
                exc.code,
                detail,
            )

            raise RuntimeError(
                f"Gemini API returned HTTP {exc.code}: {detail}"
            ) from exc

        except urllib.error.URLError as exc:
            logger.exception(
                "Unable to connect to Gemini API"
            )

            raise RuntimeError(
                f"Could not connect to Gemini API: {exc.reason}"
            ) from exc

    if response_data is None:
        raise RuntimeError(
            "Gemini did not return a response."
        )

    candidates = response_data.get("candidates", [])

    if not candidates:
        raise RuntimeError(
            "Gemini returned no extraction result."
        )

    response_parts = (
        candidates[0]
        .get("content", {})
        .get("parts", [])
    )

    text = "\n".join(
        part.get("text", "")
        for part in response_parts
        if part.get("text")
    ).strip()

    if not text:
        raise RuntimeError(
            "Gemini returned an empty response."
        )

    text = re.sub(
        r"^```(?:json)?\s*",
        "",
        text,
    )

    text = re.sub(
        r"\s*```$",
        "",
        text,
    )

    try:
        extraction = json.loads(text)

    except json.JSONDecodeError as exc:
        logger.error(
            "Gemini returned invalid JSON: %s",
            text,
        )

        raise RuntimeError(
            "Gemini returned an invalid JSON response."
        ) from exc

    if not isinstance(extraction, dict):
        raise RuntimeError(
            "Gemini returned an unexpected data format."
        )

    return extraction


# ---------------------------------------------------------
# TESSERACT OCR FALLBACK
# ---------------------------------------------------------

def tesseract_extract(pages):
    """Extract invoice text using Tesseract OCR."""

    try:
        import pytesseract
        from PIL import Image

    except ImportError as exc:
        raise RuntimeError(
            "Tesseract Python dependencies are missing. "
            "Install using: pip install pytesseract pillow"
        ) from exc

    tesseract_cmd = os.getenv("TESSERACT_CMD")

    if tesseract_cmd:
        pytesseract.pytesseract.tesseract_cmd = (
            tesseract_cmd.strip().strip('"')
        )

    texts = []

    for page in pages:
        image = Image.open(
            io.BytesIO(page["data"])
        ).convert("RGB")

        candidates = []

        for psm in (4, 6, 3):
            try:
                text = pytesseract.image_to_string(
                    image,
                    config=f"--oem 3 --psm {psm}",
                ).strip()

                if text:
                    candidates.append(text)

            except Exception:
                logger.exception(
                    "Tesseract failed with PSM mode %s",
                    psm,
                )

        if candidates:
            best_text = max(
                candidates,
                key=lambda value: len(value),
            )

            texts.append(best_text)

    return "\n".join(texts).strip()


# ---------------------------------------------------------
# BASIC TEXT-BASED EXTRACTION
# ---------------------------------------------------------

def parse_invoice_text(text):
    """Extract basic invoice fields from OCR text."""

    result = {
        "supplier_name": None,
        "invoice_number": None,
        "invoice_date": None,
        "due_date": None,
        "subtotal": None,
        "tax": None,
        "total": None,
        "currency": None,
        "line_items": [],
    }

    if not text:
        return result

    text = text.replace("\r", "\n")

    lines = [
        line.strip()
        for line in text.splitlines()
        if line.strip()
    ]

    supplier_match = re.search(
        r"(?:seller|supplier|vendor)\s*:\s*([^\n]+)",
        text,
        re.IGNORECASE,
    )

    if supplier_match:
        result["supplier_name"] = (
            supplier_match.group(1).strip()[:150]
        )

    invoice_number_patterns = [
        r"(?:invoice\s*(?:no|number|#)\s*[:\-]?\s*)"
        r"([A-Z0-9\-\/]+)",

        r"(?:bill\s*(?:no|number|#)\s*[:\-]?\s*)"
        r"([A-Z0-9\-\/]+)",
    ]

    for pattern in invoice_number_patterns:
        match = re.search(
            pattern,
            text,
            re.IGNORECASE,
        )

        if match:
            result["invoice_number"] = (
                match.group(1).strip()
            )
            break

    date_patterns = [
        r"(?:invoice\s*date|date\s*of\s*issue|"
        r"issue\s*date|date)\s*[:\-]?\s*"
        r"(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})",

        r"(?:invoice\s*date|date\s*of\s*issue|"
        r"issue\s*date|date)\s*[:\-]?\s*"
        r"(\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})",
    ]

    for pattern in date_patterns:
        match = re.search(
            pattern,
            text,
            re.IGNORECASE,
        )

        if match:
            result["invoice_date"] = normalize_date(
                match.group(1)
            )

            if result["invoice_date"]:
                break

    due_date_match = re.search(
        r"(?:due\s*date|payment\s*due)\s*[:\-]?\s*"
        r"(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})",
        text,
        re.IGNORECASE,
    )

    if due_date_match:
        result["due_date"] = normalize_date(
            due_date_match.group(1)
        )

    amount_pattern = r"([\d][\d\s,]*(?:\.\d{1,2})?)"

    subtotal_patterns = [
        rf"(?:sub\s*total|subtotal|net\s*worth|"
        rf"taxable\s*amount)\s*[:\-]?\s*"
        rf"(?:₹|Rs\.?|INR|\$|€|£)?\s*{amount_pattern}",
    ]

    for pattern in subtotal_patterns:
        match = re.search(
            pattern,
            text,
            re.IGNORECASE,
        )

        if match:
            result["subtotal"] = normalize_amount(
                match.group(1)
            )
            break

    tax_patterns = [
        rf"(?:total\s*GST|GST\s*amount|tax\s*amount|"
        rf"tax|VAT)\s*[:\-]?\s*"
        rf"(?:₹|Rs\.?|INR|\$|€|£)?\s*{amount_pattern}",
    ]

    for pattern in tax_patterns:
        match = re.search(
            pattern,
            text,
            re.IGNORECASE,
        )

        if match:
            result["tax"] = normalize_amount(
                match.group(1)
            )
            break

    total_patterns = [
        rf"(?:grand\s*total|total\s*amount|"
        rf"invoice\s*total|gross\s*worth|"
        rf"total\s*payable|net\s*payable)"
        rf"\s*[:\-]?\s*"
        rf"(?:₹|Rs\.?|INR|\$|€|£)?\s*{amount_pattern}",

        rf"(?:total)\s*[:\-]?\s*"
        rf"(?:₹|Rs\.?|INR|\$|€|£)?\s*{amount_pattern}",
    ]

    for pattern in total_patterns:
        matches = list(
            re.finditer(
                pattern,
                text,
                re.IGNORECASE,
            )
        )

        if matches:
            result["total"] = normalize_amount(
                matches[-1].group(1)
            )
            break

    if "₹" in text or re.search(
        r"\b(?:INR|Rs\.?)\b",
        text,
        re.IGNORECASE,
    ):
        result["currency"] = "INR"

    elif "$" in text or re.search(
        r"\bUSD\b",
        text,
        re.IGNORECASE,
    ):
        result["currency"] = "USD"

    elif "€" in text or re.search(
        r"\bEUR\b",
        text,
        re.IGNORECASE,
    ):
        result["currency"] = "EUR"

    elif "£" in text or re.search(
        r"\bGBP\b",
        text,
        re.IGNORECASE,
    ):
        result["currency"] = "GBP"

    return result


# ---------------------------------------------------------
# MAIN INVOICE EXTRACTION
# ---------------------------------------------------------

def extract_invoice(file_bytes, filename):
    """Extract invoice information using Gemini with OCR fallback."""

    pages = prepare_document(
        file_bytes,
        filename,
    )

    extraction = None
    raw_text = ""
    extraction_method = None
    warnings = []

    # First attempt: Gemini AI.
    try:
        extraction = gemini_extract(pages)

        if extraction:
            extraction_method = "gemini"

    except Exception as exc:
        logger.exception(
            "Gemini invoice extraction failed"
        )

        warnings.append(
            "Gemini extraction failed. "
            f"OCR fallback was attempted: {exc}"
        )

    # Second attempt: Tesseract OCR.
    if not extraction:
        try:
            raw_text = tesseract_extract(pages)

            if not raw_text:
                raise ValueError(
                    "Tesseract could not extract readable text "
                    "from the invoice."
                )

            extraction = parse_invoice_text(raw_text)
            extraction_method = "tesseract"

        except Exception as exc:
            logger.exception(
                "Tesseract invoice extraction failed"
            )

            raise RuntimeError(
                "Both Gemini and Tesseract invoice extraction failed. "
                f"OCR error: {exc}"
            ) from exc

    # Normalize extracted values.
    supplier_name = get_first(
        extraction,
        "supplier_name",
        "vendor_name",
        "seller_name",
        "supplier",
        "vendor",
    )

    invoice_number = get_first(
        extraction,
        "invoice_number",
        "invoice_no",
        "bill_number",
        "bill_no",
    )

    invoice_date = get_first(
        extraction,
        "invoice_date",
        "date_of_issue",
        "issue_date",
    )

    due_date = get_first(
        extraction,
        "due_date",
        "payment_due_date",
    )

    subtotal = normalize_amount(
        get_first(
            extraction,
            "subtotal",
            "subtotal_amount",
            "sub_total",
            "taxable_amount",
            "net_amount",
        )
    )

    tax = normalize_amount(
        get_first(
            extraction,
            "tax",
            "tax_amount",
            "total_tax",
            "gst_amount",
            "vat_amount",
        )
    )

    total = normalize_amount(
        get_first(
            extraction,
            "total",
            "total_amount",
            "grand_total",
            "invoice_total",
            "total_payable",
            "amount_due",
            "net_payable",
        )
    )

    supplier_name = (
        str(supplier_name).strip() if supplier_name else None
    )

    customer_name = get_first(
        extraction,
        "customer_name",
        "buyer_name",
        "bill_to",
    )

    customer_name = (
        str(customer_name).strip() if customer_name else None
    )

    # Safety check: the supplier must never be the buyer.
    if (
        supplier_name
        and customer_name
        and supplier_name.casefold() == customer_name.casefold()
    ):
        warnings.append(
            "Supplier and customer names are identical; "
            "supplier was cleared."
        )
        supplier_name = None

    line_items = normalize_line_items(
        get_first(
            extraction,
            "line_items",
            "items",
            "products",
        ) or []
    )

    # Arithmetic cross-checks to help the user spot bad extraction.
    tolerance = 0.02
    line_sum = sum(item["total"] or 0 for item in line_items)

    if (
        subtotal is not None
        and line_items
        and abs(line_sum - subtotal) > tolerance
    ):
        warnings.append(
            "Line item totals do not match the subtotal."
        )

    if (
        None not in (subtotal, tax, total)
        and abs(subtotal + tax - total) > tolerance
    ):
        warnings.append(
            "Subtotal + tax does not match the invoice total."
        )

    extraction = {
        "supplier_name": supplier_name,
        "customer_name": customer_name,
        "invoice_number": (
            str(invoice_number).strip()
            if invoice_number is not None
            else None
        ),
        "invoice_date": normalize_date(invoice_date),
        "due_date": normalize_date(due_date),
        "subtotal": subtotal,
        "tax": tax,
        "tax_amount": tax,
        "total": total,
        "total_amount": total,
        "currency": get_first(
            extraction,
            "currency",
            "currency_code",
        ),
        "line_items": line_items,
    }

    required_fields = [
        extraction["supplier_name"],
        extraction["invoice_number"],
        extraction["invoice_date"],
        extraction["total"],
    ]

    manual_review_required = (
        any(value is None for value in required_fields)
        or not extraction["line_items"]
    )

    if manual_review_required:
        warnings.append(
            "Some invoice information could not be extracted. "
            "Please review the fields before saving."
        )

    return {
        **extraction,
        "extraction_method": extraction_method,
        "manual_review_required": manual_review_required,
        "warnings": warnings,
        "raw_text": raw_text,
    }