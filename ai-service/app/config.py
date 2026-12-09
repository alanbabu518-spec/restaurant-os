
import os


AI_SERVICE_TOKEN = os.getenv("AI_SERVICE_TOKEN", "")


def verify_internal_token(token: str | None) -> bool:
    return bool(AI_SERVICE_TOKEN) and token == AI_SERVICE_TOKEN
