import hashlib
import hmac
import time

from fastapi import HTTPException, Request, Security
from fastapi.security import APIKeyHeader

from app.config import settings

api_key_header = APIKeyHeader(name="Authorization", auto_error=False)

SESSION_COOKIE = "usageos_session"
SESSION_MAX_AGE = 60 * 60 * 24 * 365  # one year


async def verify_api_key(authorization: str = Security(api_key_header)):
    """Bearer-key auth used by the browser extension (/sync)."""
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization header")
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Invalid Authorization format")
    token = authorization.split(" ")[1]
    if token != settings.server_api_key:
        raise HTTPException(status_code=401, detail="Invalid API key")
    return token


def dashboard_password() -> str:
    return settings.dashboard_password or settings.server_api_key


def _secret() -> bytes:
    material = f"usageos-session|{dashboard_password()}|{settings.server_api_key}"
    return hashlib.sha256(material.encode()).digest()


def make_session_token() -> str:
    exp = str(int(time.time()) + SESSION_MAX_AGE)
    sig = hmac.new(_secret(), exp.encode(), hashlib.sha256).hexdigest()
    return f"{exp}.{sig}"


def valid_session_token(token: str) -> bool:
    try:
        exp_s, sig = token.split(".", 1)
        exp = int(exp_s)
    except (ValueError, AttributeError):
        return False
    if exp < time.time() or not dashboard_password():
        return False
    expected = hmac.new(_secret(), exp_s.encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(sig, expected)


async def require_dashboard_auth(request: Request) -> str:
    """Dashboard auth: signed session cookie, or the Bearer API key (curl / scripts)."""
    token = request.cookies.get(SESSION_COOKIE)
    if token and valid_session_token(token):
        return "session"
    auth = request.headers.get("authorization", "")
    if (
        auth.startswith("Bearer ")
        and settings.server_api_key
        and hmac.compare_digest(auth[7:], settings.server_api_key)
    ):
        return "key"
    raise HTTPException(status_code=401, detail="Not authenticated")
