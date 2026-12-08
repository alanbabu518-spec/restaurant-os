import prisma from "../../config/database.js";

const money = (value) => Number(value || 0);

const formatDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

export const getDashboard = async (restaurantId) => {
  const now = new Date();

  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );

  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const startOfPreviousMonth = new Date(
    now.getFullYear(),
    now.getMonth() - 1,
    1,
  );

  const startOfTrend = new Date(startOfToday);
  startOfTrend.setDate(startOfTrend.getDate() - 29);

  const [
    paidSales,
    todayOrders,
    activeOrders,
    tables,
    allIngredients,
    monthlyExpenses,
    previousExpenses,
    monthlyPurchases,
    previousPurchases,
    suppliers,
    monthlySalesOrders,
    trendOrders,
    totalOrders,
  ] = await Promise.all([
    // Total paid sales
    prisma.order.aggregate({
      where: {
        restaurantId,
        paymentStatus: "PAID",
        status: { not: "CANCELLED" },
      },
      _sum: { totalAmount: true },
    }),

    // Today's orders
    prisma.order.count({
      where: {
        restaurantId,
        createdAt: { gte: startOfToday },
        status: { not: "CANCELLED" },
      },
    }),

    // Active orders
    prisma.order.findMany({
      where: {
        restaurantId,
        status: {
          in: ["PLACED", "CONFIRMED", "PREPARING", "READY", "SERVED"],
        },
      },
      include: {
        table: {
          select: { tableNumber: true },
        },
        createdBy: {
          select: { name: true },
        },
        items: {
          include: {
            menuItem: {
              select: { name: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),

    // Table occupancy
    prisma.restaurantTable.groupBy({
      by: ["status"],
      where: { restaurantId },
      _count: { _all: true },
    }),

    // Ingredients for low-stock calculation
    prisma.ingredient.findMany({
      where: { restaurantId },
      orderBy: { name: "asc" },
    }),

    // Current month expenses
    prisma.expense.aggregate({
      where: {
        restaurantId,
        expenseDate: { gte: startOfMonth },
      },
      _sum: { amount: true },
    }),

    // Previous month expenses
    prisma.expense.aggregate({
      where: {
        restaurantId,
        expenseDate: {
          gte: startOfPreviousMonth,
          lt: startOfMonth,
        },
      },
      _sum: { amount: true },
    }),

    // Current month purchases
    prisma.purchase.aggregate({
      where: {
        restaurantId,
        purchaseDate: { gte: startOfMonth },
      },
      _sum: { totalAmount: true },
      _count: { _all: true },
    }),

    // Previous month purchases
    prisma.purchase.aggregate({
      where: {
        restaurantId,
        purchaseDate: {
          gte: startOfPreviousMonth,
          lt: startOfMonth,
        },
      },
      _sum: { totalAmount: true },
    }),

    // Supplier purchase summary
    prisma.supplier.findMany({
      where: { restaurantId },
      include: {
        _count: {
          select: { purchases: true },
        },
        purchases: {
          where: {
            purchaseDate: { gte: startOfMonth },
          },
          select: {
            totalAmount: true,
          },
        },
      },
      orderBy: { name: "asc" },
    }),

    // Current month paid sales
    prisma.order.findMany({
      where: {
        restaurantId,
        paymentStatus: "PAID",
        status: { not: "CANCELLED" },
        createdAt: { gte: startOfMonth },
      },
      select: {
        totalAmount: true,
        createdAt: true,
      },
    }),

    // Last 30 days paid sales
    prisma.order.findMany({
      where: {
        restaurantId,
        paymentStatus: "PAID",
        status: { not: "CANCELLED" },
        createdAt: { gte: startOfTrend },
      },
      select: {
        totalAmount: true,
        createdAt: true,
      },
    }),

    // All orders count
    prisma.order.count({
      where: { restaurantId },
    }),
  ]);

  // Low-stock ingredients
  const lowStockItems = allIngredients.filter(
    (ingredient) =>
      money(ingredient.currentStock) <= money(ingredient.lowStockThreshold),
  );

  // Table summary
  const tableSummary = {
    total: 0,
    available: 0,
    occupied: 0,
    reserved: 0,
    cleaning: 0,
  };

  for (const row of tables) {
    const count = row._count._all;

    tableSummary.total += count;
    tableSummary[row.status.toLowerCase()] = count;
  }

  // Current month sales
  const salesThisMonth = monthlySalesOrders.reduce(
    (sum, order) => sum + money(order.totalAmount),
    0,
  );

  // Sales trend for the last 30 days
  const salesTrend = Array.from({ length: 30 }, (_, index) => {
    const date = new Date(startOfTrend);
    date.setDate(date.getDate() + index);

    const key = formatDate(date);

    const sales = trendOrders
      .filter((order) => formatDate(order.createdAt) === key)
      .reduce((sum, order) => sum + money(order.totalAmount), 0);

    return {
      date: key,
      sales: Number(sales.toFixed(2)),
    };
  });

  // Monthly financial summaries
  const expensesThisMonth = money(monthlyExpenses._sum.amount);
  const purchasesThisMonth = money(monthlyPurchases._sum.totalAmount);

  const previousMonthExpenses = money(previousExpenses._sum.amount);
  const previousMonthPurchases = money(previousPurchases._sum.totalAmount);

  // Cash-flow estimate, not accounting profit
  const cashFlowEstimate = Number(
    (salesThisMonth - expensesThisMonth - purchasesThisMonth).toFixed(2),
  );

  // Top five suppliers by current-month purchase value
  const supplierSummary = suppliers
    .map((supplier) => ({
      id: supplier.id,
      name: supplier.name,
      phone: supplier.phone,

      totalPurchases: Number(
        supplier.purchases
          .reduce((sum, purchase) => sum + money(purchase.totalAmount), 0)
          .toFixed(2),
      ),

      purchaseCount: supplier._count.purchases,
    }))
    .sort((a, b) => b.totalPurchases - a.totalPurchases)
    .slice(0, 5);

  return {
    overview: {
      totalPaidSales: money(paidSales._sum.totalAmount),
      salesThisMonth: Number(salesThisMonth.toFixed(2)),
      todayOrders,
      totalOrders,
      activeOrdersCount: activeOrders.length,
    },

    activeOrders,

    tableSummary,

    lowStockItems,

    expenses: {
      thisMonth: expensesThisMonth,
      previousMonth: previousMonthExpenses,
    },

    purchases: {
      thisMonth: purchasesThisMonth,
      previousMonth: previousMonthPurchases,
      count: monthlyPurchases._count._all,
    },

    cashFlowEstimate,

    supplierSummary,

    salesTrend,
  };
};
