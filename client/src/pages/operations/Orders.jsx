import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { getTables } from "../../services/tableService.js";
import {
  getOrders,
  getMenuItems,
  createOrder,
  updateOrderStatus,
  updatePaymentStatus,
} from "../../services/operationsService.js";

const orderStatuses = [
  "CONFIRMED",
  "PREPARING",
  "READY",
  "SERVED",
  "COMPLETED",
  "CANCELLED",
];

const paymentStatuses = ["PENDING", "PAID", "PARTIALLY_PAID", "REFUNDED"];

const emptyForm = {
  tableId: "",
  notes: "",
  discountAmount: "0",
  items: [{ menuItemId: "", quantity: "1", specialInstructions: "" }],
};

const currency = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const statusStyle = (status) => {
  const styles = {
    CONFIRMED: "bg-blue-50 text-blue-700",
    PREPARING: "bg-orange-50 text-orange-700",
    READY: "bg-green-50 text-green-700",
    SERVED: "bg-emerald-50 text-emerald-700",
    COMPLETED: "bg-stone-100 text-stone-700",
    CANCELLED: "bg-red-50 text-red-700",
    PENDING: "bg-orange-50 text-orange-700",
    PAID: "bg-green-50 text-green-700",
    PARTIALLY_PAID: "bg-blue-50 text-blue-700",
    REFUNDED: "bg-red-50 text-red-700",
  };

  return styles[status] || "bg-stone-100 text-stone-700";
};

const nextStatuses = (order, role) => {
  const currentStatus = order.status;

  if (["OWNER", "MANAGER"].includes(role)) {
    const transitions = {
      CONFIRMED: ["PREPARING", "CANCELLED"],
      PREPARING: ["READY", "CANCELLED"],
      READY: ["SERVED", "CANCELLED"],
      SERVED: [
        ...(order.paymentStatus === "PAID" ? ["COMPLETED"] : []),
        "CANCELLED",
      ],
    };

    return transitions[currentStatus] || [];
  }

  if (role === "CHEF") {
    const transitions = {
      CONFIRMED: ["PREPARING"],
      PREPARING: ["READY"],
    };

    return transitions[currentStatus] || [];
  }

  if (role === "WAITER" && currentStatus === "READY") {
    return ["SERVED"];
  }

  if (
    role === "CASHIER" &&
    currentStatus === "SERVED" &&
    order.paymentStatus === "PAID"
  ) {
    return ["COMPLETED"];
  }

  return [];
};

export default function Orders() {
  const { user } = useAuth();

  const role = user?.role;
  const canCreate = ["OWNER", "MANAGER", "WAITER"].includes(role);
  const canUpdatePayment = ["OWNER", "MANAGER", "CASHIER"].includes(role);
  const canDiscount = ["OWNER", "MANAGER"].includes(role);

  const [orders, setOrders] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [tables, setTables] = useState([]);

  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");

  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = async () => {
    try {
      setError("");

      const [orderData, menuData, tableData] = await Promise.all([
        getOrders(),
        getMenuItems(),
        getTables(),
      ]);

      setOrders(orderData);
      setMenuItems(menuData);
      setTables(tableData);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load orders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const activeOrders = orders.filter(
    (order) => !["COMPLETED", "CANCELLED"].includes(order.status),
  );

  const completedOrders = orders.filter(
    (order) => order.status === "COMPLETED",
  );

  const totalOrderValue = orders.reduce(
    (total, order) => total + Number(order.totalAmount || 0),
    0,
  );

  const availableMenuItems = menuItems.filter((item) => item.isAvailable);

  const filteredOrders = useMemo(() => {
    const term = search.toLowerCase();

    return orders.filter((order) => {
      const matchesSearch =
        order.orderNumber?.toLowerCase().includes(term) ||
        order.table?.tableNumber?.toString().toLowerCase().includes(term) ||
        order.createdBy?.name?.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === "ALL" || order.status === statusFilter;

      const matchesPayment =
        paymentFilter === "ALL" || order.paymentStatus === paymentFilter;

      return matchesSearch && matchesStatus && matchesPayment;
    });
  }, [orders, search, statusFilter, paymentFilter]);

  const resetForm = () => {
    setForm(emptyForm);
    setShowForm(false);
  };

  const changeOrderItem = (index, field, value) => {
    setForm((previous) => ({
      ...previous,
      items: previous.items.map((item, i) =>
        i === index ? { ...item, [field]: value } : item,
      ),
    }));
  };

  const addOrderItem = () => {
    setForm((previous) => ({
      ...previous,
      items: [
        ...previous.items,
        { menuItemId: "", quantity: "1", specialInstructions: "" },
      ],
    }));
  };

  const removeOrderItem = (index) => {
    setForm((previous) => ({
      ...previous,
      items: previous.items.filter((_, i) => i !== index),
    }));
  };

  const submitOrder = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload = {
        tableId: form.tableId || null,
        notes: form.notes.trim(),
        discountAmount: canDiscount ? Number(form.discountAmount) : 0,
        items: form.items.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: Number(item.quantity),
          specialInstructions: item.specialInstructions.trim(),
        })),
      };

      await createOrder(payload);

      resetForm();
      setSuccess("Order created successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to create order.");
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (order, status) => {
    setError("");
    setSuccess("");

    if (!nextStatuses(order, role).includes(status)) {
      setError("You are not allowed to make this status change.");
      return;
    }

    if (status === "COMPLETED" && order.paymentStatus !== "PAID") {
      setError("Payment must be marked as PAID before completing the order.");
      return;
    }

    try {
      await updateOrderStatus(order.id, status);
      setSuccess(`Order ${order.orderNumber} updated successfully.`);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update order status.");
    }
  };

  const changePayment = async (order, paymentStatus) => {
    setError("");
    setSuccess("");

    try {
      await updatePaymentStatus(order.id, paymentStatus);
      setSuccess(`Payment updated for ${order.orderNumber}.`);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update payment.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-orange-600">
            Restaurant operations
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-stone-900">
            Order Management
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Create customer orders and track preparation and payment progress.
          </p>
        </div>

        {canCreate && (
          <button
            onClick={() => {
              setForm(emptyForm);
              setShowForm((previous) => !previous);
            }}
            className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
          >
            {showForm ? "Close form" : "+ Create order"}
          </button>
        )}
      </div>

      {/* Feedback */}
      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button onClick={() => setError("")} className="font-semibold">
            ✕
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <span>{success}</span>
          <button onClick={() => setSuccess("")} className="font-semibold">
            ✕
          </button>
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-sm text-stone-500">Total orders</p>
          <p className="mt-2 text-3xl font-bold text-stone-900">
            {orders.length}
          </p>
          <p className="mt-1 text-xs text-stone-400">All recorded orders</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-sm text-stone-500">Active orders</p>
          <p className="mt-2 text-3xl font-bold text-orange-600">
            {activeOrders.length}
          </p>
          <p className="mt-1 text-xs text-stone-400">
            Orders still in progress
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-sm text-stone-500">Completed orders</p>
          <p className="mt-2 text-3xl font-bold text-emerald-600">
            {completedOrders.length}
          </p>
          <p className="mt-1 text-xs text-stone-400">Successfully completed</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-sm text-stone-500">Total order value</p>
          <p className="mt-2 text-2xl font-bold text-stone-900">
            {currency(totalOrderValue)}
          </p>
          <p className="mt-1 text-xs text-stone-400">Across all orders</p>
        </div>
      </div>

      {/* Create order form */}
      {showForm && canCreate && (
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-stone-900">Create new order</h2>
              <p className="mt-1 text-sm text-stone-500">
                Select a table and add the customer's order items.
              </p>
            </div>
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-stone-200 px-3 py-2 text-sm text-stone-600 hover:bg-stone-50"
            >
              Close
            </button>
          </div>

          <form onSubmit={submitOrder} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-stone-700">
                Restaurant table
                <select
                  value={form.tableId}
                  onChange={(e) =>
                    setForm({ ...form, tableId: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3 py-3 font-normal outline-none focus:border-orange-400"
                >
                  <option value="">Takeaway / No table</option>
                  {tables
                    .filter((table) => table.status !== "OCCUPIED")
                    .map((table) => (
                      <option key={table.id} value={table.id}>
                        {table.tableNumber} · {table.status}
                      </option>
                    ))}
                </select>
              </label>

              {canDiscount && (
                <label className="text-sm font-medium text-stone-700">
                  Discount amount
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.discountAmount}
                    onChange={(e) =>
                      setForm({ ...form, discountAmount: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-3 font-normal outline-none focus:border-orange-400"
                  />
                </label>
              )}

              <label className="text-sm font-medium text-stone-700">
                Order notes
                <input
                  maxLength={1000}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Optional order notes"
                  className="mt-1.5 w-full rounded-xl border border-stone-200 px-3 py-3 font-normal outline-none focus:border-orange-400"
                />
              </label>
            </div>

            {/* Order items */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-stone-900">Order items</h3>
                  <p className="mt-1 text-xs text-stone-500">
                    Select menu items and specify quantities.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addOrderItem}
                  className="rounded-lg border border-orange-200 px-3 py-2 text-sm font-semibold text-orange-700 hover:bg-orange-50"
                >
                  + Add item
                </button>
              </div>

              {form.items.map((item, index) => (
                <div
                  key={index}
                  className="grid gap-3 rounded-xl bg-stone-50 p-3 sm:grid-cols-[1fr_110px_1fr_auto]"
                >
                  <select
                    required
                    value={item.menuItemId}
                    onChange={(e) =>
                      changeOrderItem(index, "menuItemId", e.target.value)
                    }
                    className="min-w-0 rounded-lg border border-stone-200 bg-white px-3 py-3 text-sm outline-none focus:border-orange-400"
                  >
                    <option value="">Select menu item</option>
                    {availableMenuItems.map((menuItem) => (
                      <option key={menuItem.id} value={menuItem.id}>
                        {menuItem.name} · {currency(menuItem.price)}
                      </option>
                    ))}
                  </select>

                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    value={item.quantity}
                    onChange={(e) =>
                      changeOrderItem(index, "quantity", e.target.value)
                    }
                    aria-label="Quantity"
                    className="rounded-lg border border-stone-200 px-3 py-3 text-sm outline-none focus:border-orange-400"
                  />

                  <input
                    maxLength={500}
                    placeholder="Special instructions"
                    value={item.specialInstructions}
                    onChange={(e) =>
                      changeOrderItem(
                        index,
                        "specialInstructions",
                        e.target.value,
                      )
                    }
                    className="min-w-0 rounded-lg border border-stone-200 px-3 py-3 text-sm outline-none focus:border-orange-400"
                  />

                  <button
                    type="button"
                    disabled={form.items.length === 1}
                    onClick={() => removeOrderItem(index)}
                    className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            {availableMenuItems.length === 0 && (
              <p className="rounded-lg bg-orange-50 p-3 text-sm text-orange-700">
                No available menu items. Add or enable menu items before
                creating an order.
              </p>
            )}

            <button
              disabled={saving || availableMenuItems.length === 0}
              className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Creating order..." : "Create order"}
            </button>
          </form>
        </section>
      )}

      {/* Search and filters */}
      <section className="rounded-2xl border border-stone-200 bg-white p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order, table or staff..."
            className="min-w-0 rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-orange-400"
          >
            <option value="ALL">All order statuses</option>
            {orderStatuses.map((status) => (
              <option key={status} value={status}>
                {status.replaceAll("_", " ")}
              </option>
            ))}
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-orange-400"
          >
            <option value="ALL">All payment statuses</option>
            {paymentStatuses.map((status) => (
              <option key={status} value={status}>
                {status.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Orders list */}
      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 px-5 py-4">
          <div>
            <h2 className="font-semibold text-stone-900">Restaurant orders</h2>
            <p className="mt-1 text-xs text-stone-500">
              Showing {filteredOrders.length} of {orders.length} orders
            </p>
          </div>

          <button
            onClick={loadData}
            className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-stone-500">
            Loading orders...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-10 text-center">
            <h3 className="font-semibold text-stone-800">No orders found</h3>
            <p className="mt-1 text-sm text-stone-500">
              Try changing your search or filters.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {filteredOrders.map((order) => {
              const availableNextStatuses = nextStatuses(order, role);

              return (
                <article key={order.id} className="space-y-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-stone-900">
                        {order.orderNumber}
                      </h3>
                      <p className="mt-1 text-xs text-stone-500">
                        {new Date(order.createdAt).toLocaleString()}
                      </p>
                      <p className="mt-1 text-sm text-stone-500">
                        Table: {order.table?.tableNumber || "Takeaway"} ·
                        Created by: {order.createdBy?.name || "Staff"}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-xl font-bold text-stone-900">
                        {currency(order.totalAmount)}
                      </p>
                      <div className="mt-2 flex flex-wrap justify-end gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle(order.status)}`}
                        >
                          {order.status.replaceAll("_", " ")}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle(order.paymentStatus)}`}
                        >
                          {order.paymentStatus.replaceAll("_", " ")}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="border-t border-stone-100 pt-3">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
                      Order items
                    </p>

                    {order.items?.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap justify-between gap-2 py-1.5 text-sm"
                      >
                        <span className="text-stone-700">
                          {item.menuItem?.name || "Menu item"} × {item.quantity}
                          {item.specialInstructions && (
                            <span className="block text-xs text-stone-500">
                              {item.specialInstructions}
                            </span>
                          )}
                        </span>
                        <span className="font-medium text-stone-900">
                          {currency(item.lineTotal)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Totals and actions */}
                  <div className="flex flex-col justify-between gap-3 border-t border-stone-100 pt-3 sm:flex-row sm:items-center">
                    <div className="text-xs text-stone-500">
                      Subtotal: {currency(order.subtotal)} · Tax:{" "}
                      {currency(order.taxAmount)} · Discount:{" "}
                      {currency(order.discountAmount)}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {availableNextStatuses.length > 0 && (
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              changeStatus(order, e.target.value);
                            }
                          }}
                          aria-label={`Update status for ${order.orderNumber}`}
                          className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-orange-400"
                        >
                          <option value="">Update status</option>
                          {availableNextStatuses.map((status) => (
                            <option key={status} value={status}>
                              {status.replaceAll("_", " ")}
                            </option>
                          ))}
                        </select>
                      )}

                      {canUpdatePayment && (
                        <select
                          value={order.paymentStatus}
                          onChange={(e) => changePayment(order, e.target.value)}
                          aria-label={`Update payment for ${order.orderNumber}`}
                          className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-orange-400"
                        >
                          {paymentStatuses.map((status) => (
                            <option key={status} value={status}>
                              {status.replaceAll("_", " ")}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
