import prisma from "../../config/database.js";

const getLatestIngredientCosts = async (restaurantId) => {
  const purchaseItems = await prisma.purchaseItem.findMany({
    where: {
      purchase: { restaurantId },
    },
    select: {
      ingredientId: true,
      unitCost: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const costs = new Map();

  for (const item of purchaseItems) {
    if (!costs.has(item.ingredientId)) {
      costs.set(item.ingredientId, Number(item.unitCost));
    }
  }

  return costs;
};

const getAIInsights = async (restaurantId) => {
  const aiServiceUrl = process.env.AI_SERVICE_URL || "http://127.0.0.1:8000";
  const internalToken = process.env.AI_SERVICE_TOKEN;

  if (!internalToken) {
    throw Object.assign(new Error("AI service configuration is missing"), {
      statusCode: 503,
    });
  }

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const [ingredients, menuItems, latestCosts] = await Promise.all([
    prisma.ingredient.findMany({
      where: {
        restaurantId,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        unit: true,
        currentStock: true,
        lowStockThreshold: true,
        stockMovements: {
          where: {
            restaurantId,
            createdAt: { gte: thirtyDaysAgo },
            type: { in: ["USAGE", "WASTE"] },
          },
          select: {
            type: true,
            quantity: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { name: "asc" },
    }),

    prisma.menuItem.findMany({
      where: { restaurantId },
      select: {
        id: true,
        name: true,
        price: true,
        prepTimeMinutes: true,
        recipe: {
          select: {
            servings: true,
            preparationTimeMinutes: true,
            ingredients: {
              select: {
                quantity: true,
                ingredient: {
                  select: {
                    id: true,
                    name: true,
                    unit: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { name: "asc" },
    }),

    getLatestIngredientCosts(restaurantId),
  ]);

  const ingredientPayload = ingredients.map((ingredient) => ({
    id: ingredient.id,
    name: ingredient.name,
    unit: ingredient.unit,
    current_stock: Number(ingredient.currentStock),
    low_stock_threshold: Number(ingredient.lowStockThreshold),
    latest_unit_cost: latestCosts.get(ingredient.id) ?? null,
    movements: ingredient.stockMovements.map((movement) => ({
      type: movement.type,
      quantity: Number(movement.quantity),
      created_at: movement.createdAt.toISOString(),
    })),
  }));

  const menuItemPayload = menuItems.map((item) => ({
    id: item.id,
    name: item.name,
    current_price: Number(item.price),
    prep_time_minutes: item.prepTimeMinutes,
    recipe: item.recipe
      ? {
          servings: item.recipe.servings,
          preparation_time_minutes: item.recipe.preparationTimeMinutes,
          ingredients: item.recipe.ingredients.map((entry) => ({
            ingredient_id: entry.ingredient.id,
            name: entry.ingredient.name,
            unit: entry.ingredient.unit,
            quantity: Number(entry.quantity),
            latest_unit_cost: latestCosts.get(entry.ingredient.id) ?? null,
          })),
        }
      : null,
  }));

  let response;

  try {
    response = await fetch(`${aiServiceUrl}/api/v1/insights`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Internal-Token": internalToken,
      },
      body: JSON.stringify({
        ingredients: ingredientPayload,
        menu_items: menuItemPayload,
        currency: "INR",
        target_food_cost_percentage: 30,
        reorder_coverage_days: 14,
      }),
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw Object.assign(new Error("Unable to connect to the AI service"), {
      statusCode: 503,
    });
  }

  if (!response.ok) {
    throw Object.assign(
      new Error("The AI service could not generate insights"),
      { statusCode: 502 },
    );
  }

  const result = await response.json();

  if (!result.success || !result.data) {
    throw Object.assign(new Error("Invalid response from the AI service"), {
      statusCode: 502,
    });
  }

  return result.data;
};

export { getAIInsights };
