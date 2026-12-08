import api from "./api.js";

// PRODUCTS / INGREDIENTS
export const getProducts = async () =>
  (await api.get("/ingredients")).data.data;

export const createProduct = async (data) =>
  (await api.post("/ingredients", data)).data.data;

export const updateProduct = async (id, data) =>
  (await api.patch(`/ingredients/${id}`, data)).data.data;

export const deleteProduct = async (id) =>
  (await api.delete(`/ingredients/${id}`)).data.data;

export const adjustProductStock = async (id, data) =>
  (await api.post(`/ingredients/${id}/stock-adjustments`, data)).data.data;

// CATEGORIES
export const getInventoryCategories = async () =>
  (await api.get("/inventory/categories")).data.data;

export const createInventoryCategory = async (data) =>
  (await api.post("/inventory/categories", data)).data.data;

export const updateInventoryCategory = async (id, data) =>
  (await api.patch(`/inventory/categories/${id}`, data)).data.data;

export const deleteInventoryCategory = async (id) =>
  (await api.delete(`/inventory/categories/${id}`)).data.data;

// WAREHOUSES
export const getWarehouses = async () =>
  (await api.get("/inventory/warehouses")).data.data;

export const createWarehouse = async (data) =>
  (await api.post("/inventory/warehouses", data)).data.data;

export const updateWarehouse = async (id, data) =>
  (await api.patch(`/inventory/warehouses/${id}`, data)).data.data;

export const deleteWarehouse = async (id) =>
  (await api.delete(`/inventory/warehouses/${id}`)).data.data;

// WAREHOUSE STOCK AND MOVEMENTS
export const getWarehouseStock = async (warehouseId) =>
  (await api.get(`/inventory/warehouses/${warehouseId}/stock`)).data.data;

export const getWarehouseMovements = async (warehouseId) =>
  (await api.get(`/inventory/warehouses/${warehouseId}/movements`)).data.data;

export const recordStockMovement = async (data) =>
  (await api.post("/inventory/stock-movements", data)).data.data;

export const getLowStock = async () =>
  (await api.get("/inventory/low-stock")).data.data;

// PURCHASE ORDERS
export const getPurchaseOrders = async () =>
  (await api.get("/purchase-orders")).data.data;

export const getPurchaseOrder = async (id) =>
  (await api.get(`/purchase-orders/${id}`)).data.data;

export const createPurchaseOrder = async (data) =>
  (await api.post("/purchase-orders", data)).data.data;

export const updatePurchaseOrderStatus = async (id, status) =>
  (await api.patch(`/purchase-orders/${id}/status`, { status })).data.data;

export const receivePurchaseOrder = async (id, data) =>
  (await api.post(`/purchase-orders/${id}/receive`, data)).data.data;
