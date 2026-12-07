export const ROLE_PERMISSIONS = {
  dashboard: ["OWNER", "MANAGER"],
  staff: ["OWNER", "MANAGER"],
  menu: ["OWNER", "MANAGER", "CHEF"],
  tables: ["OWNER", "MANAGER", "WAITER"],
  orders: ["OWNER", "MANAGER", "CHEF", "WAITER"],
  billing: ["OWNER", "MANAGER", "CASHIER"],
  inventory: ["OWNER", "MANAGER", "CHEF"],
  suppliers: ["OWNER", "MANAGER"],
  expenses: ["OWNER", "MANAGER", "CASHIER"],
};
