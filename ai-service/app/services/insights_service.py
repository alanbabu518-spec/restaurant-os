from datetime import datetime, timedelta, timezone
from typing import Any


def _as_datetime(value: str) -> datetime | None:
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed
    except (TypeError, ValueError):
        return None


def _recent_movements(ingredient: dict, days: int = 30) -> list[dict]:
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    result = []

    for movement in ingredient.get("movements", []):
        created_at = _as_datetime(movement.get("created_at"))
        if created_at and created_at >= cutoff:
            result.append(movement)

    return result


def _round(value: float, digits: int = 2) -> float:
    return round(float(value), digits)


def analyze_shortages(ingredients: list[dict]) -> list[dict]:
    results = []

    for ingredient in ingredients:
        movements = _recent_movements(ingredient, 30)

        usage = sum(
            float(item["quantity"])
            for item in movements
            if item["type"] == "USAGE"
        )

        daily_usage = usage / 30
        stock = float(ingredient["current_stock"])
        threshold = float(ingredient["low_stock_threshold"])

        days_remaining = (
            stock / daily_usage if daily_usage > 0 else None
        )

        if stock <= threshold and threshold > 0:
            risk = "CRITICAL"
        elif days_remaining is not None and days_remaining <= 3:
            risk = "CRITICAL"
        elif days_remaining is not None and days_remaining <= 7:
            risk = "HIGH"
        elif threshold > 0 and stock <= threshold * 1.25:
            risk = "MEDIUM"
        else:
            risk = "LOW"

        if risk != "LOW":
            results.append({
                "ingredient_id": ingredient["id"],
                "ingredient_name": ingredient["name"],
                "current_stock": _round(stock, 3),
                "unit": ingredient["unit"],
                "low_stock_threshold": _round(threshold, 3),
                "average_daily_usage": _round(daily_usage, 3),
                "estimated_days_remaining": (
                    _round(days_remaining, 1)
                    if days_remaining is not None else None
                ),
                "risk": risk,
                "data_period_days": 30,
                "has_usage_history": usage > 0,
            })

    priority = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2}
    return sorted(
        results,
        key=lambda item: (
            priority[item["risk"]],
            item["estimated_days_remaining"]
            if item["estimated_days_remaining"] is not None
            else 9999,
        ),
    )


def recommend_reorders(
    ingredients: list[dict],
    coverage_days: int = 14,
) -> list[dict]:
    results = []

    for ingredient in ingredients:
        movements = _recent_movements(ingredient, 30)

        usage = sum(
            float(item["quantity"])
            for item in movements
            if item["type"] == "USAGE"
        )

        daily_usage = usage / 30
        stock = float(ingredient["current_stock"])
        threshold = float(ingredient["low_stock_threshold"])

        if daily_usage <= 0:
            continue

        target_stock = (daily_usage * coverage_days) + threshold
        reorder_quantity = max(0, target_stock - stock)

        if reorder_quantity <= 0:
            continue

        results.append({
            "ingredient_id": ingredient["id"],
            "ingredient_name": ingredient["name"],
            "current_stock": _round(stock, 3),
            "unit": ingredient["unit"],
            "average_daily_usage": _round(daily_usage, 3),
            "coverage_days": coverage_days,
            "recommended_order_quantity": _round(reorder_quantity, 3),
            "estimated_cost": (
                _round(
                    reorder_quantity * float(ingredient["latest_unit_cost"]),
                    2,
                )
                if ingredient.get("latest_unit_cost") is not None
                else None
            ),
            "currency": "INR",
            "basis": (
                f"30-day usage average, {coverage_days}-day coverage "
                "and configured low-stock threshold"
            ),
        })

    return sorted(
        results,
        key=lambda item: item["recommended_order_quantity"],
        reverse=True,
    )


def suggest_menu_pricing(
    menu_items: list[dict],
    target_food_cost_percentage: float = 30,
) -> list[dict]:
    results = []
    target_ratio = target_food_cost_percentage / 100

    for item in menu_items:
        recipe = item.get("recipe")
        if not recipe or not recipe.get("ingredients"):
            continue

        servings = max(1, int(recipe.get("servings") or 1))
        total_recipe_cost = 0.0
        missing_costs = []

        for ingredient in recipe["ingredients"]:
            unit_cost = ingredient.get("latest_unit_cost")

            if unit_cost is None:
                missing_costs.append(ingredient["name"])
                continue

            total_recipe_cost += (
                float(ingredient["quantity"]) * float(unit_cost)
            )

        if missing_costs:
            results.append({
                "menu_item_id": item["id"],
                "menu_item_name": item["name"],
                "current_price": _round(item["current_price"]),
                "ingredient_cost_per_serving": None,
                "suggested_price": None,
                "food_cost_percentage": None,
                "status": "MISSING_COST_DATA",
                "missing_ingredients": missing_costs,
                "message": "Add purchase costs for all recipe ingredients.",
            })
            continue

        cost_per_serving = total_recipe_cost / servings
        suggested_price = (
            cost_per_serving / target_ratio
            if target_ratio > 0 else 0
        )

        current_price = float(item["current_price"])
        actual_ratio = (
            (cost_per_serving / current_price) * 100
            if current_price > 0 else None
        )

        if actual_ratio is None:
            status = "PRICE_NOT_SET"
        elif actual_ratio > target_food_cost_percentage:
            status = "REVIEW_PRICE"
        else:
            status = "ON_TARGET"

        results.append({
            "menu_item_id": item["id"],
            "menu_item_name": item["name"],
            "current_price": _round(current_price),
            "ingredient_cost_per_serving": _round(cost_per_serving),
            "suggested_price": _round(suggested_price),
            "food_cost_percentage": (
                _round(actual_ratio) if actual_ratio is not None else None
            ),
            "target_food_cost_percentage": target_food_cost_percentage,
            "status": status,
            "currency": "INR",
            "message": (
                "Suggested price is based on ingredient cost only. "
                "It excludes labour, rent, utilities, tax and other overheads."
            ),
        })

    return results


def estimate_preparation_times(menu_items: list[dict]) -> list[dict]:
    results = []

    for item in menu_items:
        recipe = item.get("recipe") or {}

        recipe_time = recipe.get("preparation_time_minutes")
        menu_time = item.get("prep_time_minutes")

        if recipe_time is not None:
            estimate = int(recipe_time)
            source = "RECIPE_CONFIGURATION"
        elif menu_time is not None:
            estimate = int(menu_time)
            source = "MENU_CONFIGURATION"
        else:
            estimate = None
            source = "INSUFFICIENT_DATA"

        results.append({
            "menu_item_id": item["id"],
            "menu_item_name": item["name"],
            "estimated_preparation_minutes": estimate,
            "source": source,
            "message": (
                "Estimate uses the preparation time configured in the recipe/menu."
                if estimate is not None
                else "Add a preparation time to this menu item or its recipe."
            ),
        })

    return results


def analyze_waste(ingredients: list[dict]) -> list[dict]:
    results = []

    for ingredient in ingredients:
        movements = _recent_movements(ingredient, 30)

        used = sum(
            float(item["quantity"])
            for item in movements
            if item["type"] == "USAGE"
        )

        wasted = sum(
            float(item["quantity"])
            for item in movements
            if item["type"] == "WASTE"
        )

        total = used + wasted
        waste_percentage = (wasted / total * 100) if total > 0 else 0

        if wasted <= 0:
            continue

        if waste_percentage >= 15:
            severity = "HIGH"
            recommendation = (
                "Review storage conditions, portion sizes and purchasing "
                "frequency. Investigate the recorded waste reasons."
            )
        elif waste_percentage >= 5:
            severity = "MEDIUM"
            recommendation = (
                "Monitor this ingredient weekly and review preparation "
                "and storage practices."
            )
        else:
            severity = "LOW"
            recommendation = (
                "Continue monitoring waste and maintain accurate stock records."
            )

        results.append({
            "ingredient_id": ingredient["id"],
            "ingredient_name": ingredient["name"],
            "used_quantity": _round(used, 3),
            "wasted_quantity": _round(wasted, 3),
            "unit": ingredient["unit"],
            "waste_percentage": _round(waste_percentage),
            "severity": severity,
            "recommendation": recommendation,
            "data_period_days": 30,
        })

    return sorted(
        results,
        key=lambda item: item["waste_percentage"],
        reverse=True,
    )


def generate_insights(data: dict[str, Any]) -> dict:
    ingredients = data.get("ingredients", [])
    menu_items = data.get("menu_items", [])

    shortages = analyze_shortages(ingredients)
    reorders = recommend_reorders(
        ingredients,
        int(data.get("reorder_coverage_days", 14)),
    )
    pricing = suggest_menu_pricing(
        menu_items,
        float(data.get("target_food_cost_percentage", 30)),
    )
    preparation = estimate_preparation_times(menu_items)
    waste = analyze_waste(ingredients)

    recommendations = []

    for item in shortages:
        recommendations.append({
            "category": "SHORTAGE",
            "severity": item["risk"],
            "title": f"Stock risk: {item['ingredient_name']}",
            "description": (
                f"Current stock is {item['current_stock']} {item['unit']}. "
                f"Estimated remaining days: "
                f"{item['estimated_days_remaining'] if item['estimated_days_remaining'] is not None else 'unknown'}."
            ),
            "recommendation": (
                "Review stock and arrange replenishment."
                if item["has_usage_history"]
                else "Stock is at or below its configured threshold. "
                     "Record usage movements to improve forecasting."
            ),
            "entity_id": item["ingredient_id"],
            "entity_name": item["ingredient_name"],
        })

    for item in pricing:
        if item["status"] == "REVIEW_PRICE":
            recommendations.append({
                "category": "PRICING",
                "severity": "MEDIUM",
                "title": f"Review price: {item['menu_item_name']}",
                "description": (
                    f"Current ingredient food-cost percentage is "
                    f"{item['food_cost_percentage']}%."
                ),
                "recommendation": (
                    f"Compare the current price with the suggested price "
                    f"of {item['suggested_price']}."
                ),
                "entity_id": item["menu_item_id"],
                "entity_name": item["menu_item_name"],
            })

    for item in waste:
        recommendations.append({
            "category": "WASTE",
            "severity": item["severity"],
            "title": f"Waste detected: {item['ingredient_name']}",
            "description": (
                f"{item['waste_percentage']}% of recorded usage plus waste "
                "was marked as waste in the last 30 days."
            ),
            "recommendation": item["recommendation"],
            "entity_id": item["ingredient_id"],
            "entity_name": item["ingredient_name"],
        })

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "summary": {
            "ingredients_analyzed": len(ingredients),
            "menu_items_analyzed": len(menu_items),
            "shortage_alerts": len(shortages),
            "reorder_suggestions": len(reorders),
            "pricing_reviews": sum(
                1 for item in pricing
                if item["status"] == "REVIEW_PRICE"
            ),
            "waste_alerts": len(waste),
        },
        "shortages": shortages,
        "reorder_recommendations": reorders,
        "pricing_suggestions": pricing,
        "preparation_estimates": preparation,
        "waste_analysis": waste,
        "recommendations": recommendations,
    }