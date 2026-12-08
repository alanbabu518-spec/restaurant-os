import api from "./api.js";

// ==========================================
// MENU
// ==========================================

export const getCategories = async () =>
  (await api.get("/menu/categories")).data.data;

export const createCategory = async (data) =>
  (await api.post("/menu/categories", data)).data.data;

export const updateCategory = async (id, data) =>
  (await api.patch(`/menu/categories/${id}`, data)).data.data;

export const deleteCategory = async (id) =>
  (await api.delete(`/menu/categories/${id}`)).data.data;

export const getMenuItems = async () =>
  (await api.get("/menu/items")).data.data;

export const createMenuItem = async (data) =>
  (await api.post("/menu/items", data)).data.data;

export const updateMenuItem = async (id, data) =>
  (await api.patch(`/menu/items/${id}`, data)).data.data;

export const deleteMenuItem = async (id) =>
  (await api.delete(`/menu/items/${id}`)).data.data;

// ==========================================
// INGREDIENTS
// ==========================================

export const getIngredients = async () =>
  (await api.get("/ingredients")).data.data;

export const createIngredient = async (data) =>
  (await api.post("/ingredients", data)).data.data;

export const updateIngredient = async (id, data) =>
  (await api.patch(`/ingredients/${id}`, data)).data.data;

export const deleteIngredient = async (id) =>
  (await api.delete(`/ingredients/${id}`)).data.data;

export const adjustStock = async (id, data) =>
  (await api.post(`/ingredients/${id}/stock-adjustments`, data)).data.data;

export const getStockMovements = async (id) =>
  (await api.get(`/ingredients/${id}/stock-movements`)).data.data;

// ==========================================
// SUPPLIERS
// ==========================================

export const getSuppliers = async () => (await api.get("/suppliers")).data.data;

export const createSupplier = async (data) =>
  (await api.post("/suppliers", data)).data.data;

export const updateSupplier = async (id, data) =>
  (await api.patch(`/suppliers/${id}`, data)).data.data;

export const deleteSupplier = async (id) =>
  (await api.delete(`/suppliers/${id}`)).data.data;

export const addSupplierIngredient = async (id, data) =>
  (await api.post(`/suppliers/${id}/ingredients`, data)).data.data;

export const removeSupplierIngredient = async (supplierId, ingredientId) =>
  (await api.delete(`/suppliers/${supplierId}/ingredients/${ingredientId}`))
    .data.data;

// ==========================================
// RECIPES
// ==========================================

export const getRecipes = async () => (await api.get("/recipes")).data.data;

export const createRecipe = async (data) =>
  (await api.post("/recipes", data)).data.data;

export const updateRecipe = async (id, data) =>
  (await api.patch(`/recipes/${id}`, data)).data.data;

export const deleteRecipe = async (id) =>
  (await api.delete(`/recipes/${id}`)).data.data;

// ==========================================
// ORDERS
// ==========================================

export const getOrders = async () => (await api.get("/orders")).data.data;

export const createOrder = async (data) =>
  (await api.post("/orders", data)).data.data;

export const updateOrderStatus = async (id, status) =>
  (await api.patch(`/orders/${id}/status`, { status })).data.data;

export const updatePaymentStatus = async (id, paymentStatus) =>
  (await api.patch(`/orders/${id}/payment`, { paymentStatus })).data.data;

// ==========================================
// EXPENSES
// ==========================================

export const getExpenses = async () => (await api.get("/expenses")).data.data;

export const createExpense = async (data) =>
  (await api.post("/expenses", data)).data.data;

export const updateExpense = async (id, data) =>
  (await api.patch(`/expenses/${id}`, data)).data.data;

export const deleteExpense = async (id) =>
  (await api.delete(`/expenses/${id}`)).data.data;

// ==========================================
// PURCHASES / SUPPLIER INVOICES
// ==========================================

export const getPurchases = async () => (await api.get("/purchases")).data.data;

export const getPurchaseById = async (id) =>
  (await api.get(`/purchases/${id}`)).data.data;

export const createPurchase = async (data) =>
  (await api.post("/purchases", data)).data.data;

export const recordPurchasePayment = async (id, data) =>
  (await api.post(`/purchases/${id}/payments`, data)).data.data;
