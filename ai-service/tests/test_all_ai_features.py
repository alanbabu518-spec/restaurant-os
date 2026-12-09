
from datetime import datetime, timezone

from app.services.insights_service import generate_insights


def recent_date():
    return datetime.now(timezone.utc).isoformat()


def test_all_five_ai_features_with_controlled_data():
    """
    Verify all five AI features together using synthetic data.
    No real database records are created or modified.
    """

    data = {
        "ingredients": [
            {
                "id": "ingredient-1",
                "name": "Tomato",
                "unit": "KG",
                "current_stock": 5,
                "low_stock_threshold": 2,
                "latest_unit_cost": 40,
                "movements": [
                    {
                        "type": "USAGE",
                        "quantity": 60,
                        "created_at": recent_date(),
                    },
                    {
                        "type": "WASTE",
                        "quantity": 15,
                        "created_at": recent_date(),
                    },
                ],
            }
        ],
        "menu_items": [
            {
                "id": "menu-1",
                "name": "Tomato Soup",
                "current_price": 180,
                "prep_time_minutes": 20,
                "recipe": {
                    "servings": 2,
                    "preparation_time_minutes": 18,
                    "ingredients": [
                        {
                            "ingredient_id": "ingredient-1",
                            "name": "Tomato",
                            "unit": "KG",
                            "quantity": 1,
                            "latest_unit_cost": 130,
                        }
                    ],
                },
            }
        ],
        "currency": "INR",
        "target_food_cost_percentage": 30,
        "reorder_coverage_days": 14,
    }

    result = generate_insights(data)

    # 1. Ingredient shortage prediction
    assert len(result["shortages"]) == 1

    shortage = result["shortages"][0]

    assert shortage["ingredient_name"] == "Tomato"
    assert shortage["risk"] == "CRITICAL"
    assert shortage["estimated_days_remaining"] == 2.5

    # 2. Stock reorder recommendation
    assert len(result["reorder_recommendations"]) == 1

    reorder = result["reorder_recommendations"][0]

    assert reorder["ingredient_name"] == "Tomato"
    assert reorder["recommended_order_quantity"] == 25
    assert reorder["estimated_cost"] == 1000

    # 3. Menu pricing suggestion
    assert len(result["pricing_suggestions"]) == 1

    pricing = result["pricing_suggestions"][0]

    assert pricing["menu_item_name"] == "Tomato Soup"
    assert pricing["ingredient_cost_per_serving"] == 65
    assert pricing["suggested_price"] == 216.67
    assert pricing["status"] == "REVIEW_PRICE"

    # 4. Food preparation time estimation
    assert len(result["preparation_estimates"]) == 1

    preparation = result["preparation_estimates"][0]

    assert preparation["estimated_preparation_minutes"] == 18
    assert preparation["source"] == "RECIPE_CONFIGURATION"

    # 5. Ingredient waste analysis
    assert len(result["waste_analysis"]) == 1

    waste = result["waste_analysis"][0]

    assert waste["used_quantity"] == 60
    assert waste["wasted_quantity"] == 15
    assert waste["waste_percentage"] == 20
    assert waste["severity"] == "HIGH"

    # Verify summary counts
    assert result["summary"] == {
        "ingredients_analyzed": 1,
        "menu_items_analyzed": 1,
        "shortage_alerts": 1,
        "reorder_suggestions": 1,
        "pricing_reviews": 1,
        "waste_alerts": 1,
    }


def test_missing_purchase_cost_is_reported():
    data = {
        "ingredients": [],
        "menu_items": [
            {
                "id": "menu-2",
                "name": "Chicken Curry",
                "current_price": 200,
                "prep_time_minutes": 15,
                "recipe": {
                    "servings": 2,
                    "preparation_time_minutes": 20,
                    "ingredients": [
                        {
                            "ingredient_id": "ingredient-2",
                            "name": "Chicken",
                            "unit": "KG",
                            "quantity": 1,
                            "latest_unit_cost": None,
                        }
                    ],
                },
            }
        ],
    }

    result = generate_insights(data)

    pricing = result["pricing_suggestions"][0]

    assert pricing["status"] == "MISSING_COST_DATA"
    assert pricing["suggested_price"] is None
    assert pricing["missing_ingredients"] == ["Chicken"]


def test_no_usage_or_waste_does_not_create_false_alerts():
    data = {
        "ingredients": [
            {
                "id": "ingredient-3",
                "name": "Salt",
                "unit": "KG",
                "current_stock": 100,
                "low_stock_threshold": 5,
                "latest_unit_cost": 20,
                "movements": [],
            }
        ],
        "menu_items": [],
    }

    result = generate_insights(data)

    assert result["shortages"] == []
    assert result["reorder_recommendations"] == []
    assert result["waste_analysis"] == []


def test_recipe_time_takes_priority_over_menu_time():
    data = {
        "ingredients": [],
        "menu_items": [
            {
                "id": "menu-3",
                "name": "Test Dish",
                "current_price": 100,
                "prep_time_minutes": 15,
                "recipe": {
                    "servings": 1,
                    "preparation_time_minutes": 25,
                    "ingredients": [],
                },
            }
        ],
    }

    result = generate_insights(data)

    estimate = result["preparation_estimates"][0]

    assert estimate["estimated_preparation_minutes"] == 25
    assert estimate["source"] == "RECIPE_CONFIGURATION"
