from typing import Any, Optional


def success_response(
    data: Any = None, message: str = "Success"
) -> dict:
    return {"success": True, "data": data, "message": message}


def error_response(message: str, detail: Optional[str] = None) -> dict:
    return {"success": False, "message": message, "detail": detail}
