import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import InventoryTabs from "../../components/inventory/InventoryTabs.jsx";
import {
  getPurchaseOrders,
  createPurchaseOrder,
  updatePurchaseOrderStatus,
  receivePurchaseOrder,
  getWarehouses,
  getProducts,
} from "../../services/inventoryService.js";
import { getSuppliers } from "../../services/operationsService.js";

const emptyItem = { ingredientId: "", quantity: "", unitCost: "" };

const statusStyle = {
  DRAFT: "bg-stone-100 text-stone-700",
  SENT: "bg-blue-50 text-blue-700",
  APPROVED: "bg-indigo-50 text-indigo-700",
  PARTIALLY_RECEIVED: "bg-orange-50 text-orange-700",
  RECEIVED: "bg-green-50 text-green-700",
  CANCELLED: "bg-red-50 text-red-700",
};

export default function PurchaseOrders() {
  const { user } = useAuth();
  const canManage = ["OWNER", "MANAGER"].includes(user?.role);

  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [receivingOrder, setReceivingOrder] = useState(null);
  const [supplierId, setSupplierId] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([{ ...emptyItem }]);
  const [warehouseId, setWarehouseId] = useState("");
  const [receivedItems, setReceivedItems] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setError("");
      const [orderData, supplierData, productData, warehouseData] =
        await Promise.all([
          getPurchaseOrders(),
          getSuppliers(),
          getProducts(),
          getWarehouses(),
        ]);

      setOrders(orderData);
      setSuppliers(supplierData);
      setProducts(productData);
      setWarehouses(warehouseData);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load purchase orders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addItem = () => setItems((current) => [...current, { ...emptyItem }]);

  const updateItem = (index, key, value) => {
    setItems((current) =>
      current.map((item, i) =>
        i === index ? { ...item, [key]: value } : item,
      ),
    );
  };

  const removeItem = (index) => {
    setItems((current) => current.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    setSupplierId("");
    setExpectedDate("");
    setNotes("");
    setItems([{ ...emptyItem }]);
    setShowForm(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      const payload = {
        supplierId,
        ...(expectedDate ? { expectedDate } : {}),
        notes: notes.trim(),
        items: items.map((item) => ({
          ingredientId: item.ingredientId,
          quantity: Number(item.quantity),
          unitCost: Number(item.unitCost),
        })),
      };

      await createPurchaseOrder(payload);
      resetForm();
      await load();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to create purchase order",
      );
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (order, status) => {
    try {
      setError("");
      await updatePurchaseOrderStatus(order.id, status);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update order status");
    }
  };

  const openReceive = (order) => {
    const defaultWarehouse =
      warehouses.find((warehouse) => warehouse.isDefault) || warehouses[0];

    setReceivingOrder(order);
    setWarehouseId(defaultWarehouse?.id || "");

    const initial = {};
    order.items.forEach((item) => {
      initial[item.id] = "";
    });
    setReceivedItems(initial);
  };

  const submitReceive = async (e) => {
    e.preventDefault();
    if (!receivingOrder) return;

    const received = receivingOrder.items
      .filter((item) => Number(receivedItems[item.id]) > 0)
      .map((item) => ({
        itemId: item.id,
        quantity: Number(receivedItems[item.id]),
      }));

    if (!received.length) {
      setError("Enter a quantity for at least one item.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await receivePurchaseOrder(receivingOrder.id, {
        warehouseId,
        items: received,
      });

      setReceivingOrder(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to receive stock");
    } finally {
      setSaving(false);
    }
  };

  const money = (value) =>
    Number(value || 0).toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    });

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-stone-500">Inventory management</p>
          <h2 className="mt-1 text-2xl font-bold text-stone-900">
            Purchase orders
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            Create supplier orders and receive stock into warehouses.
          </p>
        </div>

        {canManage && (
          <button
            onClick={() => setShowForm((value) => !value)}
            className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-600"
          >
            {showForm ? "Close form" : "Create purchase order"}
          </button>
        )}
      </div>

      <InventoryTabs />

      {error && (
        <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {showForm && canManage && (
        <form
          onSubmit={submit}
          className="mb-6 rounded-2xl border border-stone-200 bg-white p-5"
        >
          <h3 className="mb-4 font-semibold text-stone-900">
            New purchase order
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-stone-700">
              Supplier
              <select
                required
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
              >
                <option value="">Select supplier</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-medium text-stone-700">
              Expected delivery date
              <input
                type="date"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
              />
            </label>
          </div>

          <div className="mt-5">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-sm font-semibold text-stone-800">
                Order items
              </h4>
              <button
                type="button"
                onClick={addItem}
                className="text-sm font-semibold text-orange-600"
              >
                + Add item
              </button>
            </div>

            <div className="space-y-3">
              {items.map((item, index) => (
                <div
                  key={index}
                  className="grid gap-3 rounded-xl bg-stone-50 p-3 sm:grid-cols-4"
                >
                  <label className="text-xs font-medium text-stone-600 sm:col-span-2">
                    Product
                    <select
                      required
                      value={item.ingredientId}
                      onChange={(e) =>
                        updateItem(index, "ingredientId", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-normal"
                    >
                      <option value="">Select product</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name} ({product.unit})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="text-xs font-medium text-stone-600">
                    Quantity
                    <input
                      required
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={item.quantity}
                      onChange={(e) =>
                        updateItem(index, "quantity", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-normal"
                    />
                  </label>

                  <div className="flex items-end gap-2">
                    <label className="min-w-0 flex-1 text-xs font-medium text-stone-600">
                      Unit cost (₹)
                      <input
                        required
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={item.unitCost}
                        onChange={(e) =>
                          updateItem(index, "unitCost", e.target.value)
                        }
                        className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-normal"
                      />
                    </label>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        className="mb-2 text-sm font-medium text-red-600"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <label className="mt-4 block text-sm font-medium text-stone-700">
            Notes
            <textarea
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
              placeholder="Optional order notes"
            />
          </label>

          <button
            disabled={saving}
            className="mt-4 rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
          >
            {saving ? "Creating..." : "Create purchase order"}
          </button>
        </form>
      )}

      {receivingOrder && (
        <form
          onSubmit={submitReceive}
          className="mb-6 rounded-2xl border border-orange-200 bg-white p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-stone-900">Receive stock</h3>
              <p className="text-sm text-stone-500">
                {receivingOrder.orderNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReceivingOrder(null)}
              className="text-sm text-stone-500"
            >
              Close
            </button>
          </div>

          <label className="mb-4 block max-w-md text-sm font-medium text-stone-700">
            Receive into warehouse
            <select
              required
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-normal"
            >
              <option value="">Select warehouse</option>
              {warehouses
                .filter((warehouse) => warehouse.isActive)
                .map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>
                    {warehouse.name}
                  </option>
                ))}
            </select>
          </label>

          <div className="space-y-3">
            {receivingOrder.items.map((item) => {
              const remaining =
                Number(item.quantity) - Number(item.receivedQuantity);

              return (
                <div
                  key={item.id}
                  className="grid items-center gap-3 rounded-lg bg-stone-50 p-3 sm:grid-cols-3"
                >
                  <div>
                    <p className="text-sm font-medium text-stone-900">
                      {item.ingredient?.name}
                    </p>
                    <p className="text-xs text-stone-500">
                      Ordered: {item.quantity} · Received:{" "}
                      {item.receivedQuantity} · Remaining: {remaining}
                    </p>
                  </div>

                  <label className="text-xs font-medium text-stone-600 sm:col-span-2">
                    Quantity received now
                    <input
                      type="number"
                      min="0"
                      max={remaining}
                      step="0.01"
                      value={receivedItems[item.id] || ""}
                      onChange={(e) =>
                        setReceivedItems((current) => ({
                          ...current,
                          [item.id]: e.target.value,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-normal"
                    />
                  </label>
                </div>
              );
            })}
          </div>

          <button
            disabled={saving || !warehouseId}
            className="mt-4 rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
          >
            {saving ? "Receiving..." : "Confirm received stock"}
          </button>
        </form>
      )}

      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <div className="border-b border-stone-100 p-4">
          <h3 className="font-semibold text-stone-900">
            Purchase order history
          </h3>
        </div>

        {loading ? (
          <p className="p-6 text-sm text-stone-500">
            Loading purchase orders...
          </p>
        ) : orders.length === 0 ? (
          <p className="p-6 text-sm text-stone-500">
            No purchase orders found.
          </p>
        ) : (
          <div className="divide-y divide-stone-100">
            {orders.map((order) => (
              <div key={order.id} className="p-5">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-semibold text-stone-900">
                        {order.orderNumber}
                      </h4>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          statusStyle[order.status] ||
                          "bg-stone-100 text-stone-700"
                        }`}
                      >
                        {order.status?.replaceAll("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-stone-600">
                      {order.supplier?.name || "Supplier"} ·{" "}
                      {order.items?.length || 0} items
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      Created {new Date(order.createdAt).toLocaleDateString()}
                      {order.expectedDate &&
                        ` · Expected ${new Date(
                          order.expectedDate,
                        ).toLocaleDateString()}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <p className="font-semibold text-stone-900">
                      {money(order.totalAmount)}
                    </p>

                    {canManage && (
                      <>
                        {order.status === "DRAFT" && (
                          <>
                            <button
                              onClick={() => changeStatus(order, "SENT")}
                              className="rounded-lg border border-stone-300 px-3 py-2 text-xs font-medium hover:bg-stone-50"
                            >
                              Mark sent
                            </button>
                            <button
                              onClick={() => changeStatus(order, "CANCELLED")}
                              className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                            >
                              Cancel
                            </button>
                          </>
                        )}

                        {order.status === "SENT" && (
                          <>
                            <button
                              onClick={() => changeStatus(order, "APPROVED")}
                              className="rounded-lg bg-orange-500 px-3 py-2 text-xs font-medium text-white hover:bg-orange-600"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => changeStatus(order, "CANCELLED")}
                              className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600"
                            >
                              Cancel
                            </button>
                          </>
                        )}

                        {order.status === "APPROVED" && (
                          <button
                            onClick={() => changeStatus(order, "CANCELLED")}
                            className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600"
                          >
                            Cancel
                          </button>
                        )}

                        {["SENT", "APPROVED", "PARTIALLY_RECEIVED"].includes(
                          order.status,
                        ) && (
                          <button
                            onClick={() => openReceive(order)}
                            className="rounded-lg bg-orange-500 px-3 py-2 text-xs font-medium text-white hover:bg-orange-600"
                          >
                            Receive stock
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-stone-500">
                      <tr>
                        <th className="py-2 pr-4">Item</th>
                        <th className="py-2 pr-4">Ordered</th>
                        <th className="py-2 pr-4">Received</th>
                        <th className="py-2 pr-4">Unit cost</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.items?.map((item) => (
                        <tr key={item.id} className="border-t border-stone-100">
                          <td className="py-2 pr-4 font-medium text-stone-800">
                            {item.ingredient?.name || "Ingredient"}
                          </td>
                          <td className="py-2 pr-4">{item.quantity}</td>
                          <td className="py-2 pr-4">{item.receivedQuantity}</td>
                          <td className="py-2 pr-4">{money(item.unitCost)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
