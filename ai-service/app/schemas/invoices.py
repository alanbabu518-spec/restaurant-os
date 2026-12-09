from pydantic import BaseModel


class InvoiceExtractionResponse(BaseModel):
    success: bool
    data: dict