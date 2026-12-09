import { useEffect, useMemo, useState } from "react";
import api from "../../services/api.js";
import {
  getPurchases,
  getPurchaseById,
  createPurchase,
  recordPurchasePayment,
} from "../../services/operationsService.js";
import FinanceTabs from "../../components/finance/FinanceTabs.jsx";

const emptyItem = {
  ingredientId: "",
  quantity: "1",
  unitCost: "",
};

const emptyInvoice = {
  supplierId: "",
  invoiceNumber: "",
  invoiceDate: "",
  dueDate: "",
  purchaseDate: new Date().toISOString().slice(0, 10),
  notes: "",
};

const emptyPayment = {
  amount: "",
  paymentDate: new Date().toISOString().slice(0, 10),
  paymentMethod: "UPI",
  reference: "",
  notes: "",
};

const paymentMethods = [
  "CASH",
  "CARD",
  "UPI",
  "BANK_TRANSFER",
  "CHEQUE",
  "OTHER",
];

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

const statusStyles = {
  PENDING: "bg-red-50 text-red-700 ring-red-200",
  PARTIALLY_PAID: "bg-amber-50 text-amber-700 ring-amber-200",
  PAID: "bg-green-50 text-green-700 ring-green-200",
  REFUNDED: "bg-stone-100 text-stone-600 ring-stone-200",
};

export default function SupplierInvoices() {
  const [suppliers, setSuppliers] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [purchases, setPurchases] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [showImportForm, setShowImportForm] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importDocumentId, setImportDocumentId] = useState("");
  const [importExtraction, setImportExtraction] = useState(null);
  const [importInvoice, setImportInvoice] = useState({
    supplierId: "",
    invoiceNumber: "",
    invoiceDate: "",
    dueDate: "",
    purchaseDate: new Date().toISOString().slice(0, 10),
  });
  const [importItems, setImportItems] = useState([]);
  const [invoice, setInvoice] = useState(emptyInvoice);
  const [items, setItems] = useState([{ ...emptyItem }]);

  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [payment, setPayment] = useState(emptyPayment);

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [supplierResponse, ingredientResponse, purchaseData] =
        await Promise.all([
          api.get("/suppliers"),
          api.get("/ingredients"),
          getPurchases(),
        ]);

      setSuppliers(supplierResponse.data.data || []);
      setIngredients(ingredientResponse.data.data || []);
      setPurchases(Array.isArray(purchaseData) ? purchaseData : []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load supplier invoices.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const invoiceTotal = useMemo(
    () =>
      items.reduce(
        (total, item) =>
          total + Number(item.quantity || 0) * Number(item.unitCost || 0),
        0,
      ),
    [items],
  );

  const filteredPurchases = useMemo(() => {
    const query = search.trim().toLowerCase();

    return purchases.filter((purchase) => {
      const invoiceNumber = (
        purchase.invoiceNumber ||
        purchase.purchaseNumber ||
        ""
      ).toLowerCase();

      const supplierName = (purchase.supplier?.name || "").toLowerCase();

      const matchesSearch =
        !query || invoiceNumber.includes(query) || supplierName.includes(query);

      const matchesStatus =
        statusFilter === "ALL" ||
        (purchase.paymentStatus || "PENDING") === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [purchases, search, statusFilter]);

  const totalInvoices = purchases.length;

  const paidInvoices = purchases.filter(
    (purchase) => purchase.paymentStatus === "PAID",
  ).length;

  const pendingInvoices = purchases.filter(
    (purchase) =>
      purchase.paymentStatus === "PENDING" ||
      purchase.paymentStatus === "PARTIALLY_PAID",
  ).length;

  const outstandingAmount = purchases.reduce((total, purchase) => {
    const paid = (purchase.payments || []).reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0,
    );

    return total + Math.max(0, Number(purchase.totalAmount || 0) - paid);
  }, 0);

  const updateInvoice = (field, value) => {
    setInvoice((previous) => ({ ...previous, [field]: value }));
  };

  const updateItem = (index, field, value) => {
    setItems((previous) =>
      previous.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    );
  };

  const addItem = () => {
    setItems((previous) => [...previous, { ...emptyItem }]);
  };

  const removeItem = (index) => {
    setItems((previous) =>
      previous.filter((_, itemIndex) => itemIndex !== index),
    );
  };

  const closeInvoiceForm = () => {
    setShowInvoiceForm(false);
    setInvoice({ ...emptyInvoice });
    setItems([{ ...emptyItem }]);
  };

  const handleCreateInvoice = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        supplierId: invoice.supplierId,
        purchaseDate: invoice.purchaseDate,
        invoiceNumber: invoice.invoiceNumber.trim() || null,
        invoiceDate: invoice.invoiceDate || null,
        dueDate: invoice.dueDate || null,
        notes: invoice.notes.trim() || null,
        items: items.map((item) => ({
          ingredientId: item.ingredientId,
          quantity: Number(item.quantity),
          unitCost: Number(item.unitCost),
        })),
      };

      await createPurchase(payload);

      closeInvoiceForm();
      setSuccess("Supplier invoice created successfully.");
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to create supplier invoice.",
      );
    } finally {
      setSaving(false);
    }
  };

  const openPaymentForm = (purchase) => {
    setSelectedPurchase(purchase);
    setPayment({ ...emptyPayment });
    setShowPaymentForm(true);
    setError("");
    setSuccess("");
  };

  const closePaymentForm = () => {
    setShowPaymentForm(false);
    setSelectedPurchase(null);
    setPayment({ ...emptyPayment });
  };

  const handleRecordPayment = async (event) => {
    event.preventDefault();

    if (!selectedPurchase) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await recordPurchasePayment(selectedPurchase.id, {
        amount: Number(payment.amount),
        paymentDate: payment.paymentDate,
        paymentMethod: payment.paymentMethod,
        reference: payment.reference.trim() || null,
        notes: payment.notes.trim() || null,
      });

      closePaymentForm();
      setSuccess("Invoice payment recorded successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to record payment.");
    } finally {
      setSaving(false);
    }
  };

  const openInvoiceDetails = async (purchase) => {
    try {
      setError("");
      const details = await getPurchaseById(purchase.id);
      setSelectedPurchase(details);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load invoice details.",
      );
    }
  };

  const resetImport = () => {
    setImportFile(null);
    setImportDocumentId("");
    setImportExtraction(null);
    setImportInvoice({
      supplierId: "",
      invoiceNumber: "",
      invoiceDate: "",
      dueDate: "",
      purchaseDate: new Date().toISOString().slice(0, 10),
    });
    setImportItems([]);
  };

  const handleExtractInvoice = async (event) => {
    event.preventDefault();
    if (!importFile) {
      setError("Choose a PDF or image invoice first.");
      return;
    }

    try {
      setImporting(true);
      setError("");
      const formData = new FormData();
      formData.append("invoice", importFile);
      const response = await api.post("/invoice-processing/extract", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const result = response.data.data;
      const extraction = result.extraction || {};
      const supplierName = (extraction.supplier_name || "").toLowerCase();
      const matchedSupplier = suppliers.find((supplier) => {
        const name = supplier.name.toLowerCase();
        return (
          supplierName &&
          (name.includes(supplierName) || supplierName.includes(name))
        );
      });

      setImportDocumentId(result.documentId);
      setImportExtraction(extraction);
      setImportInvoice({
        supplierId: matchedSupplier?.id || "",
        invoiceNumber: extraction.invoice_number || "",
        invoiceDate: extraction.invoice_date || "",
        dueDate: extraction.due_date || "",
        purchaseDate:
          extraction.invoice_date || new Date().toISOString().slice(0, 10),
      });
      setImportItems(
        (extraction.line_items || []).map((item) => {
          const description = item.description || "";
          const match = ingredients.find(
            (ingredient) =>
              ingredient.name
                .toLowerCase()
                .includes(description.toLowerCase()) ||
              description.toLowerCase().includes(ingredient.name.toLowerCase()),
          );
          return {
            description,
            ingredientId: match?.id || "",
            quantity: String(item.quantity || 1),
            unitCost: String(item.unit_price || ""),
          };
        }),
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to extract this invoice.",
      );
    } finally {
      setImporting(false);
    }
  };

  const updateImportedItem = (index, field, value) => {
    setImportItems((previous) =>
      previous.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    );
  };

  const handleSaveImportedInvoice = async (event) => {
    event.preventDefault();
    if (
      !importDocumentId ||
      !importInvoice.supplierId ||
      importItems.length === 0
    ) {
      setError("Select a supplier and at least one invoice item.");
      return;
    }
    if (
      importItems.some(
        (item) =>
          !item.ingredientId ||
          Number(item.quantity) <= 0 ||
          Number(item.unitCost) <= 0,
      )
    ) {
      setError(
        "Map every invoice line to an ingredient and enter a valid quantity and unit cost.",
      );
      return;
    }

    try {
      setSaving(true);
      setError("");
      await createPurchase({
        invoiceDocumentId: importDocumentId,
        supplierId: importInvoice.supplierId,
        purchaseDate: importInvoice.purchaseDate,
        invoiceNumber: importInvoice.invoiceNumber.trim() || null,
        invoiceDate: importInvoice.invoiceDate || null,
        dueDate: importInvoice.dueDate || null,
        notes: "Imported using AI OCR. Values reviewed by user.",
        items: importItems.map((item) => ({
          ingredientId: item.ingredientId,
          quantity: Number(item.quantity),
          unitCost: Number(item.unitCost),
        })),
      });
      setShowImportForm(false);
      resetImport();
      setSuccess(
        "Invoice reviewed and saved. Inventory stock has been updated.",
      );
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to save the imported invoice.",
      );
    } finally {
      setSaving(false);
    }
  };

  const exportExpenseRegister = async () => {
    try {
      setError("");
      const response = await api.get("/invoice-processing/export", {
        responseType: "blob",
      });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = "RestaurantOS-Expense-Register.xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to export the Excel register.",
      );
    }
  };

  const downloadInvoiceDocument = async (documentId, fileName) => {
    try {
      const response = await api.get(
        `/invoice-processing/documents/${documentId}`,
        {
          responseType: "blob",
        },
      );
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName || "supplier-invoice";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to download the invoice document.",
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">
          Finance management
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-stone-900">
          Supplier Invoices
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          Track supplier purchases, invoice records and outstanding payments.
        </p>
      </div>

      <FinanceTabs />

      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button
            onClick={() => setError("")}
            className="font-semibold"
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          <span>{success}</span>
          <button
            onClick={() => setSuccess("")}
            className="font-semibold"
            aria-label="Dismiss success message"
          >
            ×
          </button>
        </div>
      )}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-stone-900">Invoice overview</h2>
          <p className="mt-1 text-sm text-stone-500">
            Review invoice performance and manage supplier payments.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setError("");
              setSuccess("");
              resetImport();
              setShowImportForm(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm font-semibold text-orange-700 transition hover:bg-orange-100"
          >
            Upload with AI
          </button>
          <button
            type="button"
            onClick={exportExpenseRegister}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
          >
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => {
              setError("");
              setSuccess("");
              setShowInvoiceForm(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700"
          >
            <span className="text-lg leading-none">+</span>
            Create Invoice
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total invoices"
          value={loading ? "..." : totalInvoices}
          description="All supplier invoices"
          icon="▤"
        />
        <SummaryCard
          label="Paid invoices"
          value={loading ? "..." : paidInvoices}
          description="Fully settled invoices"
          icon="✓"
        />
        <SummaryCard
          label="Awaiting payment"
          value={loading ? "..." : pendingInvoices}
          description="Pending or partially paid"
          icon="◷"
        />
        <SummaryCard
          label="Outstanding amount"
          value={loading ? "..." : money(outstandingAmount)}
          description="Remaining supplier balance"
          icon="₹"
          highlight
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-stone-200 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="font-bold text-stone-900">Invoice records</h3>
            <p className="mt-1 text-xs text-stone-500">
              {filteredPurchases.length} of {purchases.length} invoices
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400">
                ⌕
              </span>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search invoice or supplier..."
                className="w-full rounded-xl border border-stone-200 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-orange-500 sm:w-64"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-orange-500"
            >
              <option value="ALL">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="PARTIALLY_PAID">Partially paid</option>
              <option value="PAID">Paid</option>
              <option value="REFUNDED">Refunded</option>
            </select>

            <button
              onClick={loadData}
              disabled={loading}
              className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-600 transition hover:bg-stone-50 disabled:opacity-50"
            >
              {loading ? "Loading..." : "↻ Refresh"}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-14 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-stone-200 border-t-orange-600" />
            <p className="mt-3 text-sm text-stone-500">
              Loading supplier invoices...
            </p>
          </div>
        ) : filteredPurchases.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-2xl text-orange-600">
              ▤
            </div>
            <h3 className="mt-4 font-bold text-stone-800">
              {purchases.length === 0
                ? "No invoices yet"
                : "No matching invoices"}
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-stone-500">
              {purchases.length === 0
                ? "Create your first supplier invoice to start tracking purchases and payments."
                : "Try changing your search or payment status filter."}
            </p>
            {purchases.length === 0 && (
              <button
                onClick={() => setShowInvoiceForm(true)}
                className="mt-5 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
              >
                Create first invoice
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">Invoice</th>
                  <th className="px-5 py-4 font-semibold">Supplier</th>
                  <th className="px-5 py-4 font-semibold">Invoice date</th>
                  <th className="px-5 py-4 font-semibold">Due date</th>
                  <th className="px-5 py-4 font-semibold">Amount</th>
                  <th className="px-5 py-4 font-semibold">Payment status</th>
                  <th className="px-5 py-4 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-stone-100">
                {filteredPurchases.map((purchase) => {
                  const status = purchase.paymentStatus || "PENDING";

                  return (
                    <tr
                      key={purchase.id}
                      className="transition hover:bg-orange-50/30"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-stone-900">
                          {purchase.invoiceNumber ||
                            purchase.purchaseNumber ||
                            "—"}
                        </p>
                        <p className="mt-1 text-xs text-stone-400">
                          Purchase: {formatDate(purchase.purchaseDate)}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-medium text-stone-800">
                          {purchase.supplier?.name || "—"}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-stone-600">
                        {formatDate(
                          purchase.invoiceDate || purchase.purchaseDate,
                        )}
                      </td>

                      <td className="px-5 py-4 text-stone-600">
                        {formatDate(purchase.dueDate)}
                      </td>

                      <td className="px-5 py-4 font-bold text-stone-900">
                        {money(purchase.totalAmount)}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${
                            statusStyles[status] || statusStyles.PENDING
                          }`}
                        >
                          {status.replaceAll("_", " ")}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-3 whitespace-nowrap">
                          <button
                            onClick={() => openInvoiceDetails(purchase)}
                            className="text-xs font-semibold text-orange-600 hover:text-orange-700"
                          >
                            Details
                          </button>

                          {status !== "PAID" && status !== "REFUNDED" && (
                            <button
                              onClick={() => openPaymentForm(purchase)}
                              className="text-xs font-semibold text-green-700 hover:text-green-800"
                            >
                              Record payment
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showInvoiceForm && (
        <Modal
          title="Create supplier invoice"
          subtitle="Add supplier details and purchased ingredients."
          onClose={closeInvoiceForm}
        >
          <form onSubmit={handleCreateInvoice} className="space-y-5">
            <section className="space-y-4">
              <SectionTitle number="01" title="Invoice information" />

              <div>
                <FieldLabel>Supplier *</FieldLabel>
                <select
                  required
                  value={invoice.supplierId}
                  onChange={(event) =>
                    updateInvoice("supplierId", event.target.value)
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
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Invoice number"
                  value={invoice.invoiceNumber}
                  onChange={(value) => updateInvoice("invoiceNumber", value)}
                  placeholder="INV-001"
                />
                <FormField
                  label="Purchase date *"
                  type="date"
                  required
                  value={invoice.purchaseDate}
                  onChange={(value) => updateInvoice("purchaseDate", value)}
                />
                <FormField
                  label="Invoice date"
                  type="date"
                  value={invoice.invoiceDate}
                  onChange={(value) => updateInvoice("invoiceDate", value)}
                />
                <FormField
                  label="Due date"
                  type="date"
                  value={invoice.dueDate}
                  onChange={(value) => updateInvoice("dueDate", value)}
                />
              </div>
            </section>

            <section className="space-y-4 border-t border-stone-100 pt-5">
              <div className="flex items-center justify-between">
                <SectionTitle number="02" title="Purchased items" />
                <button
                  type="button"
                  onClick={addItem}
                  className="text-sm font-semibold text-orange-600 hover:text-orange-700"
                >
                  + Add item
                </button>
              </div>

              {items.map((item, index) => (
                <div
                  key={index}
                  className="space-y-3 rounded-xl border border-stone-200 bg-stone-50/70 p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-stone-500">
                      Item {index + 1}
                    </span>
                    <button
                      type="button"
                      disabled={items.length === 1}
                      onClick={() => removeItem(index)}
                      className="text-xs font-semibold text-red-600 disabled:opacity-30"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-6">
                      <FieldLabel>Ingredient *</FieldLabel>
                      <select
                        required
                        value={item.ingredientId}
                        onChange={(event) =>
                          updateItem(index, "ingredientId", event.target.value)
                        }
                        className="form-control bg-white"
                      >
                        <option value="">Select ingredient</option>
                        {ingredients
                          .filter(
                            (ingredient) =>
                              !items.some(
                                (other, otherIndex) =>
                                  otherIndex !== index &&
                                  other.ingredientId === ingredient.id,
                              ),
                          )
                          .map((ingredient) => (
                            <option key={ingredient.id} value={ingredient.id}>
                              {ingredient.name} ({ingredient.unit})
                            </option>
                          ))}
                      </select>
                    </div>

                    <div className="sm:col-span-3">
                      <FieldLabel>Quantity *</FieldLabel>
                      <input
                        required
                        type="number"
                        min="0.001"
                        step="any"
                        value={item.quantity}
                        onChange={(event) =>
                          updateItem(index, "quantity", event.target.value)
                        }
                        className="form-control bg-white"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <FieldLabel>Unit cost (₹) *</FieldLabel>
                      <input
                        required
                        type="number"
                        min="0.01"
                        step="any"
                        value={item.unitCost}
                        onChange={(event) =>
                          updateItem(index, "unitCost", event.target.value)
                        }
                        className="form-control bg-white"
                      />
                    </div>
                  </div>

                  <div className="flex justify-between border-t border-stone-200 pt-3 text-sm">
                    <span className="text-stone-500">Line total</span>
                    <strong className="text-stone-900">
                      {money(
                        Number(item.quantity || 0) * Number(item.unitCost || 0),
                      )}
                    </strong>
                  </div>
                </div>
              ))}
            </section>

            <section className="border-t border-stone-100 pt-5">
              <FieldLabel>Notes</FieldLabel>
              <textarea
                rows={3}
                maxLength={500}
                value={invoice.notes}
                onChange={(event) => updateInvoice("notes", event.target.value)}
                placeholder="Additional invoice information..."
                className="form-control resize-none"
              />
            </section>

            <div className="flex items-center justify-between rounded-xl bg-orange-50 p-4">
              <div>
                <p className="text-sm font-medium text-stone-600">
                  Invoice total
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  {items.length} item{items.length === 1 ? "" : "s"}
                </p>
              </div>
              <p className="text-2xl font-bold text-orange-700">
                {money(invoiceTotal)}
              </p>
            </div>

            <ModalActions
              onCancel={closeInvoiceForm}
              saving={saving}
              submitLabel="Create invoice"
              savingLabel="Creating..."
            />
          </form>
        </Modal>
      )}

      {showPaymentForm && selectedPurchase && (
        <Modal
          title="Record invoice payment"
          subtitle="Enter the payment details for this supplier invoice."
          onClose={closePaymentForm}
        >
          <form onSubmit={handleRecordPayment} className="space-y-5">
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-stone-500">
                Invoice
              </p>
              <p className="mt-1 font-bold text-stone-900">
                {selectedPurchase.invoiceNumber ||
                  selectedPurchase.purchaseNumber ||
                  "—"}
              </p>
              <p className="mt-2 text-sm text-stone-600">
                Total: {money(selectedPurchase.totalAmount)}
              </p>
            </div>

            <FormField
              label="Payment amount (₹) *"
              type="number"
              required
              value={payment.amount}
              onChange={(value) =>
                setPayment((previous) => ({ ...previous, amount: value }))
              }
              placeholder="Enter amount"
            />

            <FormField
              label="Payment date *"
              type="date"
              required
              value={payment.paymentDate}
              onChange={(value) =>
                setPayment((previous) => ({
                  ...previous,
                  paymentDate: value,
                }))
              }
            />

            <div>
              <FieldLabel>Payment method *</FieldLabel>
              <select
                required
                value={payment.paymentMethod}
                onChange={(event) =>
                  setPayment((previous) => ({
                    ...previous,
                    paymentMethod: event.target.value,
                  }))
                }
                className="form-control"
              >
                {paymentMethods.map((method) => (
                  <option key={method} value={method}>
                    {method.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            <FormField
              label="Transaction reference"
              value={payment.reference}
              onChange={(value) =>
                setPayment((previous) => ({
                  ...previous,
                  reference: value,
                }))
              }
              placeholder="Transaction ID (optional)"
            />

            <div>
              <FieldLabel>Notes</FieldLabel>
              <textarea
                rows={3}
                maxLength={500}
                value={payment.notes}
                onChange={(event) =>
                  setPayment((previous) => ({
                    ...previous,
                    notes: event.target.value,
                  }))
                }
                className="form-control resize-none"
              />
            </div>

            <ModalActions
              onCancel={closePaymentForm}
              saving={saving}
              submitLabel="Record payment"
              savingLabel="Saving..."
            />
          </form>
        </Modal>
      )}

      {selectedPurchase && !showPaymentForm && (
        <Modal
          title="Invoice details"
          subtitle="Review purchased items and payment history."
          onClose={() => setSelectedPurchase(null)}
        >
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Detail
                label="Invoice number"
                value={
                  selectedPurchase.invoiceNumber ||
                  selectedPurchase.purchaseNumber
                }
              />
              <Detail
                label="Supplier"
                value={selectedPurchase.supplier?.name}
              />
              <Detail
                label="Invoice date"
                value={formatDate(selectedPurchase.invoiceDate)}
              />
              <Detail
                label="Due date"
                value={formatDate(selectedPurchase.dueDate)}
              />
              <Detail
                label="Total amount"
                value={money(selectedPurchase.totalAmount)}
              />
              <Detail
                label="Payment status"
                value={selectedPurchase.paymentStatus?.replaceAll("_", " ")}
              />
            </div>

            {selectedPurchase.invoiceDocument?.id && (
              <button
                type="button"
                onClick={() =>
                  downloadInvoiceDocument(
                    selectedPurchase.invoiceDocument.id,
                    selectedPurchase.invoiceDocument.fileName,
                  )
                }
                className="rounded-lg border border-stone-200 px-3 py-2 text-sm font-semibold text-orange-700 hover:bg-orange-50"
              >
                Download original invoice
              </button>
            )}

            <section>
              <h4 className="mb-3 font-bold text-stone-900">Purchased items</h4>
              {(selectedPurchase.items || []).length === 0 ? (
                <p className="text-sm text-stone-500">No items available.</p>
              ) : (
                <div className="overflow-hidden rounded-xl border border-stone-200">
                  {selectedPurchase.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 p-4 last:border-0"
                    >
                      <div>
                        <p className="font-semibold text-stone-800">
                          {item.ingredient?.name || "Ingredient"}
                        </p>
                        <p className="mt-1 text-xs text-stone-500">
                          {item.quantity} × {money(item.unitCost)}
                        </p>
                      </div>
                      <strong className="text-stone-900">
                        {money(item.lineTotal)}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h4 className="mb-3 font-bold text-stone-900">Payment history</h4>
              {(selectedPurchase.payments || []).length === 0 ? (
                <div className="rounded-xl bg-stone-50 p-5 text-center text-sm text-stone-500">
                  No payments recorded yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedPurchase.payments.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 p-4"
                    >
                      <div>
                        <p className="font-semibold text-stone-800">
                          {item.paymentMethod?.replaceAll("_", " ")}
                        </p>
                        <p className="mt-1 text-xs text-stone-500">
                          {formatDate(item.paymentDate)}
                        </p>
                      </div>
                      <strong className="text-green-700">
                        {money(item.amount)}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <button
              onClick={() => setSelectedPurchase(null)}
              className="w-full rounded-xl border border-stone-200 py-3 text-sm font-semibold text-stone-600 transition hover:bg-stone-50"
            >
              Close details
            </button>
          </div>
        </Modal>
      )}

      {showImportForm && (
        <Modal
          title="AI invoice processing"
          subtitle="Upload a supplier invoice, review OCR results, then save it to purchases."
          onClose={() => {
            if (!saving && !importing) {
              setShowImportForm(false);
              resetImport();
            }
          }}
        >
          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
          {!importExtraction ? (
            <form onSubmit={handleExtractInvoice} className="space-y-5">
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
                OCR is an assistant, not an approval step. Verify the supplier,
                invoice number, dates, quantities and prices before saving.
                Handwritten text may require manual correction.
              </div>
              <ModalActions
                onCancel={() => {
                  setShowImportForm(false);
                  resetImport();
                }}
                saving={importing}
                submitLabel="Extract invoice"
                savingLabel="Reading invoice..."
              />
            </form>
          ) : (
            <form onSubmit={handleSaveImportedInvoice} className="space-y-5">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="font-semibold text-amber-900">Review required</p>
                <p className="mt-1 text-sm text-amber-800">
                  Extraction method:{" "}
                  {importExtraction.extraction_method || "OCR"}. Confirm all
                  fields and map each line to an ingredient.
                </p>
                {(importExtraction.warnings || []).map((warning) => (
                  <p key={warning} className="mt-2 text-xs text-amber-800">
                    • {warning}
                  </p>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <FieldLabel>Supplier *</FieldLabel>
                  <select
                    required
                    value={importInvoice.supplierId}
                    onChange={(event) =>
                      setImportInvoice((p) => ({
                        ...p,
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
                  {importExtraction.supplier_name && (
                    <p className="mt-1 text-xs text-stone-500">
                      OCR supplier text: {importExtraction.supplier_name}
                    </p>
                  )}
                </div>
                <FormField
                  label="Invoice number"
                  value={importInvoice.invoiceNumber}
                  onChange={(value) =>
                    setImportInvoice((p) => ({ ...p, invoiceNumber: value }))
                  }
                />
                <FormField
                  label="Purchase date *"
                  type="date"
                  required
                  value={importInvoice.purchaseDate}
                  onChange={(value) =>
                    setImportInvoice((p) => ({ ...p, purchaseDate: value }))
                  }
                />
                <FormField
                  label="Invoice date"
                  type="date"
                  value={importInvoice.invoiceDate}
                  onChange={(value) =>
                    setImportInvoice((p) => ({ ...p, invoiceDate: value }))
                  }
                />
                <FormField
                  label="Due date"
                  type="date"
                  value={importInvoice.dueDate}
                  onChange={(value) =>
                    setImportInvoice((p) => ({ ...p, dueDate: value }))
                  }
                />
              </div>

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-stone-900">
                    Extracted line items
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setImportItems((p) => [
                        ...p,
                        {
                          description: "",
                          ingredientId: "",
                          quantity: "1",
                          unitCost: "",
                        },
                      ])
                    }
                    className="text-sm font-semibold text-orange-600"
                  >
                    + Add row
                  </button>
                </div>
                {importItems.map((item, index) => (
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
                        disabled={importItems.length === 1}
                        onClick={() =>
                          setImportItems((p) => p.filter((_, i) => i !== index))
                        }
                        className="text-xs font-semibold text-red-600 disabled:opacity-30"
                      >
                        Remove
                      </button>
                    </div>
                    <div>
                      <FieldLabel>Restaurant ingredient *</FieldLabel>
                      <select
                        required
                        value={item.ingredientId}
                        onChange={(event) =>
                          updateImportedItem(
                            index,
                            "ingredientId",
                            event.target.value,
                          )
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
                        onChange={(value) =>
                          updateImportedItem(index, "quantity", value)
                        }
                      />
                      <FormField
                        label="Unit cost (₹) *"
                        type="number"
                        required
                        value={item.unitCost}
                        onChange={(value) =>
                          updateImportedItem(index, "unitCost", value)
                        }
                      />
                    </div>
                  </div>
                ))}
              </section>

              <div className="rounded-xl bg-orange-50 p-4">
                <div className="flex justify-between text-sm">
                  <span className="text-stone-600">Taxable amount (OCR)</span>
                  <strong>
                    {importExtraction.subtotal == null
                      ? "Not detected"
                      : money(importExtraction.subtotal)}
                  </strong>
                </div>
                <div className="mt-2 flex justify-between text-sm">
                  <span className="text-stone-600">Tax amount (OCR)</span>
                  <strong>
                    {importExtraction.tax_amount == null
                      ? "Not detected"
                      : money(importExtraction.tax_amount)}
                  </strong>
                </div>
                {importExtraction.tax_rate_percent != null && (
                  <div className="mt-2 flex justify-between text-sm">
                    <span className="text-stone-600">Detected tax rate</span>
                    <strong>{importExtraction.tax_rate_percent}%</strong>
                  </div>
                )}
                <div className="mt-2 flex justify-between text-sm">
                  <span className="text-stone-600">OCR invoice total</span>
                  <strong>
                    {importExtraction.total_amount == null
                      ? "Not detected"
                      : money(importExtraction.total_amount)}
                  </strong>
                </div>
                <div className="mt-2 flex justify-between border-t border-orange-200 pt-2 text-sm">
                  <span className="text-stone-600">Reviewed line total</span>
                  <strong>
                    {money(
                      importItems.reduce(
                        (sum, item) =>
                          sum +
                          Number(item.quantity || 0) *
                            Number(item.unitCost || 0),
                        0,
                      ),
                    )}
                  </strong>
                </div>
              </div>

              <ModalActions
                onCancel={() => {
                  setShowImportForm(false);
                  resetImport();
                }}
                saving={saving}
                submitLabel="Review complete — save invoice"
                savingLabel="Saving invoice..."
              />
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}

function SummaryCard({ label, value, description, icon, highlight = false }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-stone-500">{label}</p>
        <span
          className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg font-bold ${
            highlight
              ? "bg-orange-100 text-orange-700"
              : "bg-stone-100 text-stone-600"
          }`}
        >
          {icon}
        </span>
      </div>
      <p className="mt-4 break-words text-2xl font-bold tracking-tight text-stone-900">
        {value}
      </p>
      <p className="mt-1 text-xs text-stone-400">{description}</p>
    </div>
  );
}

function Modal({ title, subtitle, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-stone-950/50 p-3 backdrop-blur-[2px] sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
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
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xl text-stone-500 transition hover:bg-stone-200 hover:text-stone-800"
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

function SectionTitle({ number, title }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-50 text-xs font-bold text-orange-700">
        {number}
      </span>
      <h4 className="font-bold text-stone-900">{title}</h4>
    </div>
  );
}

function FieldLabel({ children }) {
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
  placeholder = "",
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <input
        type={type}
        required={required}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="form-control"
      />
    </div>
  );
}

function ModalActions({ onCancel, saving, submitLabel, savingLabel }) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-stone-100 pt-5 sm:flex-row sm:justify-end">
      <button
        type="button"
        onClick={onCancel}
        disabled={saving}
        className="rounded-xl border border-stone-200 px-5 py-3 text-sm font-semibold text-stone-600 transition hover:bg-stone-50 disabled:opacity-50"
      >
        Cancel
      </button>
      <button
        type="submit"
        disabled={saving}
        className="rounded-xl bg-orange-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {saving ? savingLabel : submitLabel}
      </button>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div className="rounded-xl bg-stone-50 p-3">
      <p className="text-xs font-medium text-stone-500">{label}</p>
      <p className="mt-1 break-words text-sm font-semibold text-stone-800">
        {value || "—"}
      </p>
    </div>
  );
}
