from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import settings
from src.core.database import get_db
from src.core.dependencies import get_current_user
from src.models.user import User
from src.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    LogoutRequest,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
)
from src.schemas.common import MessageResponse, SuccessResponse
from src.schemas.user import UserRead
from src.services import auth_service

router = APIRouter()

REFRESH_COOKIE = "gradia_refresh"


def _set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=REFRESH_COOKIE,
        value=token,
        httponly=True,
        secure=settings.ENVIRONMENT != "development",
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 3600,
        path="/",
    )


@router.post("/register")
async def register(
    data: RegisterRequest, response: Response, db: AsyncSession = Depends(get_db)
):
    result = await auth_service.register(db, data)
    _set_refresh_cookie(response, result["refresh_token"])
    return {
        "success": True,
        "message": "Registration successful",
        "data": {
            "access_token": result["access_token"],
            "refresh_token": result["refresh_token"],
            "token_type": "bearer",
            "tenant_id": str(result["tenant_id"]),
            "user": UserRead.model_validate(result["user"]),
        },
    }


@router.post("/login")
async def login(
    data: LoginRequest, response: Response, db: AsyncSession = Depends(get_db)
):
    result = await auth_service.login(db, data.email, data.password)
    _set_refresh_cookie(response, result["refresh_token"])
    return {
        "success": True,
        "message": "Login successful",
        "data": {
            "access_token": result["access_token"],
            "refresh_token": result["refresh_token"],
            "token_type": "bearer",
            "user": UserRead.model_validate(result["user"]),
        },
    }


@router.post("/refresh")
async def refresh(
    request: Request,
    response: Response,
    body: RefreshRequest | None = None,
    db: AsyncSession = Depends(get_db),
):
    token = body.refresh_token if body and body.refresh_token else None
    if not token:
        token = request.cookies.get(REFRESH_COOKIE)
    if not token:
        raise HTTPException(status_code=401, detail="Missing refresh token")
    result = await auth_service.refresh(db, token)
    _set_refresh_cookie(response, result["refresh_token"])
    return {
        "success": True,
        "message": "Token refreshed",
        "data": {
            "access_token": result["access_token"],
            "refresh_token": result["refresh_token"],
            "token_type": "bearer",
            "user": UserRead.model_validate(result["user"]),
        },
    }


@router.post("/logout", response_model=MessageResponse)
async def logout(
    body: LogoutRequest, response: Response, db: AsyncSession = Depends(get_db)
):
    await auth_service.logout(db, body.refresh_token)
    response.delete_cookie(REFRESH_COOKIE, path="/")
    return MessageResponse(message="Logged out")


@router.post("/forgot-password", response_model=MessageResponse)
async def forgot_password(
    body: ForgotPasswordRequest, db: AsyncSession = Depends(get_db)
):
    await auth_service.forgot_password(db, body.email)
    return MessageResponse(
        message="If that email exists, a reset link has been sent."
    )


@router.post("/reset-password", response_model=MessageResponse)
async def reset_password(
    body: ResetPasswordRequest, db: AsyncSession = Depends(get_db)
):
    await auth_service.reset_password(db, body.token, body.new_password)
    return MessageResponse(message="Password updated. Please log in.")


@router.get("/me", response_model=SuccessResponse[UserRead])
async def me(user: User = Depends(get_current_user)):
    return SuccessResponse(data=UserRead.model_validate(user), message="Current user")
