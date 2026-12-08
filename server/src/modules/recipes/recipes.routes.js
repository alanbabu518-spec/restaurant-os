import { Router } from "express";
import authenticate from "../../middlewares/authenticate.js";
import authorizePermission from "../../middlewares/authorizePermission.js";
import validate from "../../middlewares/validate.js";
import * as controller from "./recipes.controller.js";
import { recipeSchema, updateRecipeSchema } from "./recipes.validation.js";

const router = Router();

router.use(authenticate);

router.get("/", authorizePermission("recipes"), controller.getRecipes);
router.get("/:id", authorizePermission("recipes"), controller.getRecipeById);
router.post(
  "/",
  authorizePermission("manageRecipes"),
  validate(recipeSchema),
  controller.createRecipe,
);
router.patch(
  "/:id",
  authorizePermission("manageRecipes"),
  validate(updateRecipeSchema),
  controller.updateRecipe,
);
router.delete(
  "/:id",
  authorizePermission("manageRecipes"),
  controller.deleteRecipe,
);

export default router;
