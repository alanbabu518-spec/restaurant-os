-- Store uploaded supplier invoice files and the OCR extraction for review.
CREATE TABLE "InvoiceDocument" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "purchaseId" TEXT,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileData" BYTEA NOT NULL,
    "extractedData" JSONB NOT NULL,
    "rawText" TEXT,
    "status" TEXT NOT NULL DEFAULT 'REVIEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InvoiceDocument_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InvoiceDocument_purchaseId_key" ON "InvoiceDocument"("purchaseId");
CREATE INDEX "InvoiceDocument_restaurantId_createdAt_idx" ON "InvoiceDocument"("restaurantId", "createdAt");
CREATE INDEX "InvoiceDocument_uploadedById_idx" ON "InvoiceDocument"("uploadedById");

ALTER TABLE "InvoiceDocument"
ADD CONSTRAINT "InvoiceDocument_restaurantId_fkey"
FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "InvoiceDocument"
ADD CONSTRAINT "InvoiceDocument_uploadedById_fkey"
FOREIGN KEY ("uploadedById") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "InvoiceDocument"
ADD CONSTRAINT "InvoiceDocument_purchaseId_fkey"
FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id")
ON DELETE SET NULL ON UPDATE CASCADE;