import prisma from "../../config/database.js";

const notFound = () =>
  Object.assign(new Error("Recipe not found"), { statusCode: 404 });

const verifyReferences = async (restaurantId, menuItemId, ingredients) => {
  if (menuItemId) {
    const menuItem = await prisma.menuItem.findFirst({
      where: { id: menuItemId, restaurantId },
    });

    if (!menuItem) {
      throw Object.assign(new Error("Menu item not found"), {
        statusCode: 404,
      });
    }
  }

  if (ingredients) {
    const ids = [...new Set(ingredients.map((item) => item.ingredientId))];

    if (ids.length !== ingredients.length) {
      throw Object.assign(new Error("Duplicate ingredients are not allowed"), {
        statusCode: 400,
      });
    }

    const count = await prisma.ingredient.count({
      where: { id: { in: ids }, restaurantId },
    });

    if (count !== ids.length) {
      throw Object.assign(new Error("One or more ingredients are invalid"), {
        statusCode: 400,
      });
    }
  }
};

const recipeInclude = {
  menuItem: true,
  ingredients: { include: { ingredient: true } },
};

export const getRecipes = (restaurantId) =>
  prisma.recipe.findMany({
    where: { restaurantId },
    include: recipeInclude,
    orderBy: { createdAt: "desc" },
  });

export const getRecipeById = async (restaurantId, id) => {
  const recipe = await prisma.recipe.findFirst({
    where: { id, restaurantId },
    include: recipeInclude,
  });

  if (!recipe) throw notFound();

  return recipe;
};

export const createRecipe = async (restaurantId, data) => {
  await verifyReferences(restaurantId, data.menuItemId, data.ingredients);

  return prisma.recipe.create({
    data: {
      restaurantId,
      menuItemId: data.menuItemId,
      instructions: data.instructions,
      preparationTimeMinutes: data.preparationTimeMinutes,
      servings: data.servings ?? 1,
      ingredients: {
        create: data.ingredients.map((item) => ({
          ingredientId: item.ingredientId,
          quantity: item.quantity,
        })),
      },
    },
    include: recipeInclude,
  });
};

export const updateRecipe = async (restaurantId, id, data) => {
  const existing = await prisma.recipe.findFirst({
    where: { id, restaurantId },
  });

  if (!existing) throw notFound();

  await verifyReferences(restaurantId, data.menuItemId, data.ingredients);

  return prisma.$transaction(async (tx) => {
    if (data.ingredients) {
      await tx.recipeIngredient.deleteMany({
        where: { recipeId: id },
      });
    }

    return tx.recipe.update({
      where: { id },
      data: {
        menuItemId: data.menuItemId,
        instructions: data.instructions,
        preparationTimeMinutes: data.preparationTimeMinutes,
        servings: data.servings,
        ...(data.ingredients && {
          ingredients: {
            create: data.ingredients.map((item) => ({
              ingredientId: item.ingredientId,
              quantity: item.quantity,
            })),
          },
        }),
      },
      include: recipeInclude,
    });
  });
};

export const deleteRecipe = async (restaurantId, id) => {
  const recipe = await prisma.recipe.findFirst({
    where: { id, restaurantId },
  });

  if (!recipe) throw notFound();

  return prisma.recipe.delete({ where: { id } });
};
