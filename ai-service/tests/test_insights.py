from datetime import datetime, timezone, timedelta

from app.services.insights_service import (
    analyze_shortages,
    recommend_reorders,
    suggest_menu_pricing,
    estimate_preparation_times,
    analyze_waste,
)


def recent_date():
    return datetime.now(timezone.utc).isoformat()


def sample_ingredient():
    return {
        "id": "ingredient-1",
        "name": "Tomato",
        "unit": "KG",
        "current_stock": 5,
        "low_stock_threshold": 2,
        "latest_unit_cost": 40,
        "movements": [
            {
                "type": "USAGE",
                "quantity": 30,
                "created_at": recent_date(),
            },
            {
                "type": "WASTE",
                "quantity": 5,
                "created_at": recent_date(),
            },
        ],
    }


def test_shortage_prediction_uses_stock_and_usage():
    result = analyze_shortages([sample_ingredient()])

    assert len(result) == 1
    assert result[0]["ingredient_name"] == "Tomato"
    assert result[0]["estimated_days_remaining"] is not None


def test_reorder_recommendation_is_positive():
    result = recommend_reorders([sample_ingredient()], coverage_days=14)

    assert len(result) == 1
    assert result[0]["recommended_order_quantity"] > 0


def test_menu_pricing_uses_recipe_cost():
    menu_items = [{
        "id": "menu-1",
        "name": "Tomato Soup",
        "current_price": 100,
        "prep_time_minutes": 10,
        "recipe": {
            "servings": 2,
            "preparation_time_minutes": 12,
            "ingredients": [{
                "ingredient_id": "ingredient-1",
                "name": "Tomato",
                "unit": "KG",
                "quantity": 1,
                "latest_unit_cost": 40,
            }],
        },
    }]

    result = suggest_menu_pricing(menu_items)

    assert result[0]["ingredient_cost_per_serving"] == 20
    assert result[0]["suggested_price"] == 66.67


def test_preparation_estimate_uses_recipe_time():
    menu_items = [{
        "id": "menu-1",
        "name": "Tomato Soup",
        "current_price": 100,
        "prep_time_minutes": 10,
        "recipe": {
            "servings": 2,
            "preparation_time_minutes": 12,
            "ingredients": [],
        },
    }]

    result = estimate_preparation_times(menu_items)

    assert result[0]["estimated_preparation_minutes"] == 12
    assert result[0]["source"] == "RECIPE_CONFIGURATION"


def test_waste_analysis_detects_recorded_waste():
    result = analyze_waste([sample_ingredient()])

    assert len(result) == 1
    assert result[0]["wasted_quantity"] == 5
    assert result[0]["waste_percentage"] > 0