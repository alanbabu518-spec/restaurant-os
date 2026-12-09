export const ROLE_PERMISSIONS = {
  dashboard: ["OWNER", "MANAGER"],

  staff: ["OWNER", "MANAGER"],

  menu: ["OWNER", "MANAGER", "CHEF", "WAITER", "CASHIER"],
  manageMenu: ["OWNER", "MANAGER"],

  tables: ["OWNER", "MANAGER", "CHEF", "WAITER", "CASHIER"],
  manageTables: ["OWNER", "MANAGER"],

  orders: ["OWNER", "MANAGER", "CHEF", "WAITER", "CASHIER"],
  manageOrders: ["OWNER", "MANAGER", "WAITER"],
  updateOrderStatus: ["OWNER", "MANAGER", "CHEF", "WAITER", "CASHIER"],

  inventory: ["OWNER", "MANAGER", "CHEF"],
  manageInventory: ["OWNER", "MANAGER"],
  ingredients: ["OWNER", "MANAGER", "CHEF"],
  manageIngredients: ["OWNER", "MANAGER"],

  recipes: ["OWNER", "MANAGER", "CHEF"],
  manageRecipes: ["OWNER", "MANAGER", "CHEF"],

  suppliers: ["OWNER", "MANAGER"],
  manageSuppliers: ["OWNER", "MANAGER"],

  billing: ["OWNER", "MANAGER", "CASHIER"],
  processPayment: ["OWNER", "MANAGER", "CASHIER"],

  expenses: ["OWNER", "MANAGER", "CASHIER"],
  manageExpenses: ["OWNER", "MANAGER"],

  purchases: ["OWNER", "MANAGER"],
  managePurchases: ["OWNER", "MANAGER"],

  aiInsights: ["OWNER", "MANAGER"],
};