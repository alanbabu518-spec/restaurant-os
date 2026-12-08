
const HOME = {
  OWNER: "/dashboard",
  MANAGER: "/dashboard",
  CHEF: "/orders",
  WAITER: "/orders",
  CASHIER: "/orders",
};

export const getHomePath = (role) => HOME[role] || "/orders";
