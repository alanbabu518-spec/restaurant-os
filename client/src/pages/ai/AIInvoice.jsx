import { useState } from "react";
import api from "../../services/api.js";
import { createPurchase } from "../../services/operationsService.js";

const today = () => new Date().toISOString().slice(0, 10);

export default function AIInvoice({
  isOpen,
  suppliers = [],
  ingredients = [],
  onClose,
  onSaved,
  onError,
}) {
  const [importFile, setImportFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [documentId, setDocumentId] = useState("");
  const [extraction, setExtraction] = useState(null);

  const [invoice, setInvoice] = useState({
    supplierId: "",
    invoiceNumber: "",
    invoiceDate: "",
    dueDate: "",
    purchaseDate: today(),
  });

  const [items, setItems] = useState([]);

  // Tax is stored as a string so the input stays editable.
  const [taxAmount, setTaxAmount] = useState("");

  if (!isOpen) return null;

  const reset = () => {
    setImportFile(null);
    setDocumentId("");
    setExtraction(null);

    setInvoice({
      supplierId: "",
      invoiceNumber: "",
      invoiceDate: "",
      dueDate: "",
      purchaseDate: today(),
    });

    setItems([]);
    setTaxAmount("");
    setError("");
  };

  const close = () => {
    if (saving || importing) return;

    reset();
    onClose?.();
  };

  // Step 1: Upload invoice and extract information using AI.
  const handleExtract = async (event) => {
    event.preventDefault();

    if (!importFile) {
      setError("Choose a PDF or image invoice first.");
      return;
    }

    try {
      setImporting(true);
      setError("");
      onError?.("");

      const formData = new FormData();
      formData.append("invoice", importFile);

      const response = await api.post("/invoice-processing/extract", formData, {
        headers: {
          "Content-Type": undefined,
        },
      });

      // Support both single-document and documents-array responses.
      const responseData = response.data?.data;

      const result = Array.isArray(responseData?.documents)
        ? responseData.documents.find((document) => document.success)
        : responseData;

      if (!result?.documentId || !result?.extraction) {
        const failedDocument = responseData?.documents?.find(
          (document) => document.message,
        );

        throw new Error(
          failedDocument?.message ||
            response.data?.message ||
            "Invalid invoice extraction response.",
        );
      }

      const extracted = result.extraction;

      // Match supplier only when the names are exactly equal.
      const supplierName = (extracted.supplier_name || "").trim().toLowerCase();

      const matchedSupplier = suppliers.find(
        (supplier) =>
          (supplier.name || "").trim().toLowerCase() === supplierName &&
          supplierName !== "",
      );

      setDocumentId(result.documentId);
      setExtraction(extracted);

      setInvoice({
        supplierId: matchedSupplier?.id || "",
        invoiceNumber: extracted.invoice_number || "",
        invoiceDate: extracted.invoice_date || "",
        dueDate: extracted.due_date || "",
        purchaseDate: extracted.invoice_date || today(),
      });

      setTaxAmount(
        extracted.tax_amount != null ? String(extracted.tax_amount) : "",
      );

      // Never auto-map OCR descriptions to ingredients, and never invent
      // a quantity. Empty values force the user to review each line.
      const extractedItems = (extracted.line_items || []).map((item) => ({
        description: item.description || "",
        ingredientId: "",
        quantity: item.quantity != null ? String(item.quantity) : "",
        unitCost:
          item.unit_price != null
            ? String(item.unit_price)
            : item.unit_cost != null
              ? String(item.unit_cost)
              : "",
      }));

      setItems(extractedItems);
    } catch (err) {
      console.error("AI invoice extraction error:", err);
      console.error("Backend response:", err.response?.data);
      console.error("HTTP status:", err.response?.status);

      const message =
        err.response?.data?.message ||
        err.response?.data?.detail ||
        err.message ||
        "Unable to extract this invoice.";

      const displayMessage = Array.isArray(message)
        ? message.map((item) => item.msg || JSON.stringify(item)).join(", ")
        : message;

      setError(displayMessage);
      onError?.(displayMessage);
    } finally {
      setImporting(false);
    }
  };

  // Update an extracted invoice item.
  const updateItem = (index, field, value) => {
    setItems((previous) =>
      previous.map((item, i) =>
        i === index ? { ...item, [field]: value } : item,
      ),
    );
  };

  const addItem = () => {
    setItems((previous) => [
      ...previous,
      {
        description: "",
        ingredientId: "",
        quantity: "",
        unitCost: "",
      },
    ]);
  };

  const removeItem = (index) => {
    setItems((previous) => previous.filter((_, i) => i !== index));
  };

  // Reviewed totals: lines + tax, rounded to 2 decimals.
  const linesTotal = items.reduce(
    (sum, item) =>
      sum + Number(item.quantity || 0) * Number(item.unitCost || 0),
    0,
  );

  const tax = Number(taxAmount || 0);
  const reviewedTotal = Math.round((linesTotal + tax) * 100) / 100;
  const ocrTotal = extraction?.total_amount;

  const totalMismatch =
    ocrTotal != null && Math.abs(reviewedTotal - Number(ocrTotal)) > 0.01;

  const money = (value) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(Number(value || 0));

  // Step 2: Save the reviewed invoice as a purchase.
  const handleSave = async (event) => {
    event.preventDefault();

    if (!documentId || !invoice.supplierId || items.length === 0) {
      setError("Select a supplier and add at least one invoice item.");
      return;
    }

    const hasInvalidItems = items.some(
      (item) =>
        !item.ingredientId ||
        !Number.isFinite(Number(item.quantity)) ||
        Number(item.quantity) <= 0 ||
        !Number.isFinite(Number(item.unitCost)) ||
        Number(item.unitCost) <= 0,
    );

    if (hasInvalidItems) {
      setError(
        "Map every invoice line to an ingredient and enter a valid quantity and unit cost.",
      );
      return;
    }

    if (!invoice.purchaseDate) {
      setError("Select a valid purchase date.");
      return;
    }

    if (!Number.isFinite(tax) || tax < 0) {
      setError("Tax amount must be zero or more.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      onError?.("");

      const purchaseData = {
        invoiceDocumentId: documentId,
        supplierId: invoice.supplierId,
        purchaseDate: invoice.purchaseDate,
        invoiceNumber: invoice.invoiceNumber.trim() || null,
        invoiceDate: invoice.invoiceDate || null,
        dueDate: invoice.dueDate || null,
        notes: "Imported using AI OCR. Values reviewed by user.",
        taxAmount: tax,
        items: items.map((item) => ({
          ingredientId: item.ingredientId,
          quantity: Number(item.quantity),
          unitCost: Number(item.unitCost),
        })),
      };

      await createPurchase(purchaseData);

      reset();

      await onSaved?.();
      onClose?.();
    } catch (err) {
      console.error("Purchase save error:", err);
      console.error("Purchase validation response:", err.response?.data);
      console.error("Purchase HTTP status:", err.response?.status);

      const responseData = err.response?.data;

      let message =
        responseData?.message ||
        responseData?.detail ||
        err.message ||
        "Unable to save the imported invoice.";

      if (Array.isArray(message)) {
        message = message
          .map((item) => item.msg || JSON.stringify(item))
          .join(", ");
      }

      if (Array.isArray(responseData?.issues)) {
        message = responseData.issues
          .map((issue) => {
            const field = issue.path?.join(".");
            return field ? `${field}: ${issue.message}` : issue.message;
          })
          .join("; ");
      }

      setError(message);
      onError?.(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="AI invoice processing"
      subtitle="Upload a supplier invoice, review OCR results, then save it to purchases."
      onClose={close}
    >
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* STEP 1: Invoice upload */}
      {!extraction ? (
        <form onSubmit={handleExtract} className="space-y-5">
          <div className="rounded-xl border border-dashed border-orange-300 bg-orange-50/60 p-6 text-center">
            <p className="font-semibold text-stone-800">
              Upload supplier invoice
            </p>

            <p className="mt-1 text-sm text-stone-500">
              PDF, JPG, PNG, WEBP or TIFF · Maximum 10 MB
            </p>

            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,.tif,.tiff,application/pdf,image/*"
              required
              onChange={(event) =>
                setImportFile(event.target.files?.[0] || null)
              }
              className="mt-4 block w-full text-sm text-stone-600 file:mr-3 file:rounded-lg file:border-0 file:bg-orange-600 file:px-4 file:py-2 file:font-semibold file:text-white hover:file:bg-orange-700"
            />

            {importFile && (
              <p className="mt-3 text-sm font-medium text-stone-700">
                {importFile.name}
              </p>
            )}
          </div>

          <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
            OCR is an assistant, not an approval step. Verify supplier, invoice
            number, dates, quantities and prices before saving.
          </div>

          <Actions
            onCancel={close}
            saving={importing}
            submitLabel="Extract invoice"
            savingLabel="Reading invoice..."
          />
        </form>
      ) : (
        /* STEP 2: Review extracted invoice */
        <form onSubmit={handleSave} className="space-y-5">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="font-semibold text-amber-900">Review required</p>

            <p className="mt-1 text-sm text-amber-800">
              Extraction method: {extraction.extraction_method || "OCR"}.
              Confirm all fields and map each line to an ingredient.
            </p>

            {(extraction.warnings || []).map((warning, index) => (
              <p key={index} className="mt-2 text-xs text-amber-800">
                • {warning}
              </p>
            ))}
          </div>

          {/* Supplier and invoice information */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label>Supplier *</Label>

              <select
                required
                value={invoice.supplierId}
                onChange={(event) =>
                  setInvoice((previous) => ({
                    ...previous,
                    supplierId: event.target.value,
                  }))
                }
                className="form-control"
              >
                <option value="">Select supplier</option>

                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </select>

              {extraction.supplier_name && (
                <p className="mt-1 text-xs text-stone-500">
                  OCR supplier text: {extraction.supplier_name}
                </p>
              )}

              {extraction.customer_name && (
                <p className="mt-1 text-xs text-stone-500">
                  OCR customer (Bill To) text: {extraction.customer_name}
                </p>
              )}
            </div>

            <FormField
              label="Invoice number"
              value={invoice.invoiceNumber}
              onChange={(value) =>
                setInvoice((previous) => ({
                  ...previous,
                  invoiceNumber: value,
                }))
              }
            />

            <FormField
              label="Purchase date *"
              type="date"
              required
              value={invoice.purchaseDate}
              onChange={(value) =>
                setInvoice((previous) => ({
                  ...previous,
                  purchaseDate: value,
                }))
              }
            />

            <FormField
              label="Invoice date"
              type="date"
              value={invoice.invoiceDate}
              onChange={(value) =>
                setInvoice((previous) => ({
                  ...previous,
                  invoiceDate: value,
                }))
              }
            />

            <FormField
              label="Due date"
              type="date"
              value={invoice.dueDate}
              onChange={(value) =>
                setInvoice((previous) => ({
                  ...previous,
                  dueDate: value,
                }))
              }
            />
          </div>

          {/* Extracted line items */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-stone-900">Extracted line items</h4>

              <button
                type="button"
                onClick={addItem}
                className="text-sm font-semibold text-orange-600"
              >
                + Add row
              </button>
            </div>

            {items.map((item, index) => (
              <div
                key={index}
                className="space-y-3 rounded-xl border border-stone-200 p-3"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase text-stone-500">
                    Line {index + 1}: {item.description || "Manual item"}
                  </p>

                  <button
                    type="button"
                    disabled={items.length === 1}
                    onClick={() => removeItem(index)}
                    className="text-xs font-semibold text-red-600 disabled:opacity-30"
                  >
                    Remove
                  </button>
                </div>

                <div>
                  <Label>Restaurant ingredient *</Label>

                  <select
                    required
                    value={item.ingredientId}
                    onChange={(event) =>
                      updateItem(index, "ingredientId", event.target.value)
                    }
                    className="form-control"
                  >
                    <option value="">Map to ingredient</option>

                    {ingredients.map((ingredient) => (
                      <option key={ingredient.id} value={ingredient.id}>
                        {ingredient.name} ({ingredient.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    label="Quantity *"
                    type="number"
                    required
                    value={item.quantity}
                    onChange={(value) => updateItem(index, "quantity", value)}
                  />

                  <FormField
                    label="Unit cost (₹) *"
                    type="number"
                    required
                    value={item.unitCost}
                    onChange={(value) => updateItem(index, "unitCost", value)}
                  />
                </div>
              </div>
            ))}
          </section>

          {/* OCR totals and reviewed totals */}
          <div className="rounded-xl bg-orange-50 p-4">
            <AmountRow
              label="Taxable amount (OCR)"
              value={extraction.subtotal}
              money={money}
            />

            <AmountRow
              label="Tax amount (OCR)"
              value={extraction.tax_amount}
              money={money}
            />

            {extraction.tax_rate_percent != null && (
              <div className="mt-2 flex justify-between text-sm">
                <span className="text-stone-600">Detected tax rate</span>
                <strong>{extraction.tax_rate_percent}%</strong>
              </div>
            )}

            <AmountRow
              label="OCR invoice total"
              value={extraction.total_amount}
              money={money}
            />

            <div className="mt-2 flex justify-between border-t border-orange-200 pt-2 text-sm">
              <span className="text-stone-600">Reviewed line total</span>
              <strong>{money(linesTotal)}</strong>
            </div>

            <div className="mt-3">
              <FormField
                label="Tax amount (₹)"
                type="number"
                value={taxAmount}
                onChange={setTaxAmount}
              />
            </div>

            <div className="mt-2 flex justify-between text-sm">
              <span className="text-stone-600">Reviewed invoice total</span>
              <strong>{money(reviewedTotal)}</strong>
            </div>

            {totalMismatch && (
              <p className="mt-2 text-xs text-red-600">
                Reviewed total differs from the OCR invoice total. Check
                quantities, prices and tax.
              </p>
            )}
          </div>

          <Actions
            onCancel={close}
            saving={saving}
            submitLabel="Review complete — save invoice"
            savingLabel="Saving invoice..."
          />
        </form>
      )}
    </Modal>
  );
}

function AmountRow({ label, value, money }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-stone-600">{label}</span>
      <strong>{value == null ? "Not detected" : money(value)}</strong>
    </div>
  );
}

function Modal({ title, subtitle, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-stone-950/50 p-3 backdrop-blur-[2px] sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="my-auto max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold text-stone-900">{title}</h3>

            {subtitle && (
              <p className="mt-1 text-sm text-stone-500">{subtitle}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xl text-stone-500 hover:bg-stone-200"
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

function Label({ children }) {
  return (
    <label className="mb-1.5 block text-sm font-medium text-stone-700">
      {children}
    </label>
  );
}

function FormField({
  label,
  type = "text",
  value,
  onChange,
  required = false,
}) {
  return (
    <div>
      <Label>{label}</Label>

      <input
        type={type}
        step={type === "number" ? "any" : undefined}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="form-control"
      />
    </div>
  );
}

function Actions({ onCancel, saving, submitLabel, savingLabel }) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-stone-100 pt-5 sm:flex-row sm:justify-end">
      <button
        type="button"
        onClick={onCancel}
        disabled={saving}
        className="rounded-xl border border-stone-200 px-5 py-3 text-sm font-semibold text-stone-600 hover:bg-stone-50 disabled:opacity-50"
      >
        Cancel
      </button>

      <button
        type="submit"
        disabled={saving}
        className="rounded-xl bg-orange-600 px-5 py-3 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
      >
        {saving ? savingLabel : submitLabel}
      </button>
    </div>
  );
}
