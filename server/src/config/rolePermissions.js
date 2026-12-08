export const ROLE_PERMISSIONS = {
  dashboard: ["OWNER", "MANAGER"],

  // Staff
  staff: ["OWNER", "MANAGER"],

  // Menu
  menu: ["OWNER", "MANAGER", "CHEF"],
  manageMenu: ["OWNER", "MANAGER"],

  // Tables
  tables: ["OWNER", "MANAGER", "CHEF", "WAITER", "CASHIER"],
  manageTables: ["OWNER", "MANAGER"],

  // Orders
  orders: ["OWNER", "MANAGER", "CHEF", "WAITER", "CASHIER"],
  manageOrders: ["OWNER", "MANAGER", "WAITER"],
  updateOrderStatus: ["OWNER", "MANAGER", "CHEF"],

  // Inventory and ingredients
  inventory: ["OWNER", "MANAGER", "CHEF"],
  manageInventory: ["OWNER", "MANAGER"],
  ingredients: ["OWNER", "MANAGER", "CHEF"],
  manageIngredients: ["OWNER", "MANAGER"],

  // Recipes
  recipes: ["OWNER", "MANAGER", "CHEF"],
  manageRecipes: ["OWNER", "MANAGER", "CHEF"],

  // Suppliers
  suppliers: ["OWNER", "MANAGER"],
  manageSuppliers: ["OWNER", "MANAGER"],

  // Billing
  billing: ["OWNER", "MANAGER", "CASHIER"],
  processPayment: ["OWNER", "MANAGER", "CASHIER"],

  // Expenses
  expenses: ["OWNER", "MANAGER", "CASHIER"],
  manageExpenses: ["OWNER", "MANAGER"],

  // Purchases
  purchases: ["OWNER", "MANAGER"],
  managePurchases: ["OWNER", "MANAGER"],
};
