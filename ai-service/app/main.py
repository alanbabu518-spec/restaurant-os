
import logging

from dotenv import load_dotenv

load_dotenv()

from fastapi import (
    FastAPI,
    File,
    Header,
    HTTPException,
    UploadFile,
)

from app.config import verify_internal_token
from app.schemas.insights import InsightsRequest
from app.services.insights_service import generate_insights
from app.services.invoice_ocr import extract_invoice


logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


app = FastAPI(
    title="RestaurantOS AI Service",
    description="Restaurant intelligence and AI invoice processing",
    version="2.0.0",
)


@app.get("/health")
def health():
    return {
        "success": True,
        "service": "RestaurantOS AI Service",
        "status": "healthy",
    }


def verify_request(token):
    if not verify_internal_token(token):
        raise HTTPException(
            status_code=401,
            detail="Unauthorized internal service request",
        )


@app.post("/api/v1/insights")
def create_insights(
    payload: InsightsRequest,
    x_internal_token: str | None = Header(default=None),
):
    verify_request(x_internal_token)

    try:
        return {
            "success": True,
            "data": generate_insights(payload.model_dump()),
        }

    except Exception as exc:
        logger.exception("Restaurant insights generation failed")

        raise HTTPException(
            status_code=500,
            detail="Unable to generate restaurant insights",
        ) from exc


@app.post("/api/v1/invoices/extract")
async def extract_supplier_invoice(
    file: UploadFile = File(...),
    x_internal_token: str | None = Header(default=None),
):
    verify_request(x_internal_token)

    content = await file.read()

    if not content:
        raise HTTPException(
            status_code=400,
            detail="Uploaded invoice is empty",
        )

    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="Invoice exceeds the 10 MB limit",
        )

    try:
        extraction = extract_invoice(
            content,
            file.filename or "invoice.png",
        )

        return {
            "success": True,
            "data": extraction,
        }

    except ValueError as exc:
        logger.warning(
            "Invoice validation failed for %s: %s",
            file.filename,
            str(exc),
        )

        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc

    except Exception as exc:
        logger.exception(
            "Invoice extraction failed for %s",
            file.filename,
        )

        raise HTTPException(
            status_code=500,
            detail=(
                "Invoice extraction failed. "
                "Check the AI service logs, Gemini configuration "
                "and Tesseract installation."
            ),
        ) from exc
