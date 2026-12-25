import hmac
import time

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel

from app.auth import (
    SESSION_COOKIE,
    SESSION_MAX_AGE,
    dashboard_password,
    make_session_token,
    require_dashboard_auth,
)

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])

_attempts: dict[str, list[float]] = {}
MAX_ATTEMPTS_PER_MINUTE = 8


class LoginIn(BaseModel):
    password: str


def _client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for", "")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@router.post("/login")
async def login(body: LoginIn, request: Request, response: Response):
    expected = dashboard_password()
    if not expected:
        raise HTTPException(status_code=503, detail="No dashboard password is configured on the server")

    ip = _client_ip(request)
    now = time.time()
    recent = [t for t in _attempts.get(ip, []) if now - t < 60]
    if len(recent) >= MAX_ATTEMPTS_PER_MINUTE:
        raise HTTPException(status_code=429, detail="Too many attempts. Wait a minute and try again.")

    if not hmac.compare_digest(body.password.encode(), expected.encode()):
        recent.append(now)
        _attempts[ip] = recent
        raise HTTPException(status_code=401, detail="Wrong password")

    _attempts.pop(ip, None)
    secure = request.headers.get("x-forwarded-proto", "").startswith("https")
    response.set_cookie(
        SESSION_COOKIE,
        make_session_token(),
        max_age=SESSION_MAX_AGE,
        httponly=True,
        samesite="lax",
        secure=secure,
        path="/",
    )
    return {"ok": True}


@router.post("/logout")
async def logout(response: Response):
    response.delete_cookie(SESSION_COOKIE, path="/")
    return {"ok": True}


@router.get("/me", dependencies=[Depends(require_dashboard_auth)])
async def me():
    return {"ok": True}
