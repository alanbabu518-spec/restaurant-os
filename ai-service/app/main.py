from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI, File, Header, HTTPException, UploadFile

from app.config import verify_internal_token
from app.schemas.insights import InsightsRequest
from app.services.insights_service import generate_insights
from app.services.invoice_ocr import extract_invoice

app = FastAPI(
    title="RestaurantOS AI Service",
    description="Data-driven restaurant insights and supplier invoice OCR",
    version="1.1.0",
)


@app.get("/health")
def health():
    return {
        "success": True,
        "service": "RestaurantOS AI Service",
        "status": "healthy",
    }


def _verify_token(token):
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
    _verify_token(x_internal_token)
    try:
        return {
            "success": True,
            "data": generate_insights(payload.model_dump()),
        }
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Unable to generate AI insights",
        ) from exc


@app.post("/api/v1/invoices/extract")
async def extract_supplier_invoice(
    file: UploadFile = File(...),
    x_internal_token: str | None = Header(default=None),
):
    _verify_token(x_internal_token)
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Invoice file exceeds 10 MB")

    try:
        extraction = extract_invoice(content, file.filename or "invoice")
        return {"success": True, "data": extraction}
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=422,
            detail=(
                "Unable to read this invoice. Check that Tesseract OCR is installed "
                "and the file is a valid PDF or image."
            ),
        ) from exc