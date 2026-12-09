from pydantic import BaseModel, Field
from typing import Optional


class StockMovement(BaseModel):
    type: str
    quantity: float = Field(ge=0)
    created_at: str


class IngredientInput(BaseModel):
    id: str
    name: str
    unit: str
    current_stock: float = Field(ge=0)
    low_stock_threshold: float = Field(default=0, ge=0)
    movements: list[StockMovement] = Field(default_factory=list)
    latest_unit_cost: Optional[float] = Field(default=None, ge=0)


class RecipeIngredientInput(BaseModel):
    ingredient_id: str
    name: str
    unit: str
    quantity: float = Field(ge=0)
    latest_unit_cost: Optional[float] = Field(default=None, ge=0)


class RecipeInput(BaseModel):
    servings: int = Field(default=1, ge=1)
    preparation_time_minutes: Optional[int] = Field(default=None, ge=0)
    ingredients: list[RecipeIngredientInput] = Field(default_factory=list)


class MenuItemInput(BaseModel):
    id: str
    name: str
    current_price: float = Field(ge=0)
    prep_time_minutes: Optional[int] = Field(default=None, ge=0)
    recipe: Optional[RecipeInput] = None


class InsightsRequest(BaseModel):
    ingredients: list[IngredientInput] = Field(default_factory=list)
    menu_items: list[MenuItemInput] = Field(default_factory=list)
    currency: str = "INR"
    target_food_cost_percentage: float = Field(default=30, gt=0, le=100)
    reorder_coverage_days: int = Field(default=14, ge=1, le=90)


class InsightItem(BaseModel):
    category: str
    severity: str
    title: str
    description: str
    recommendation: str
    entity_id: Optional[str] = None
    entity_name: Optional[str] = None


class InsightsResponse(BaseModel):
    generated_at: str
    summary: dict
    shortages: list[dict]
    reorder_recommendations: list[dict]
    pricing_suggestions: list[dict]
    preparation_estimates: list[dict]
    waste_analysis: list[dict]
    recommendations: list[InsightItem]