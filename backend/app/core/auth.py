import base64
import hashlib
import hmac
import json
import os
import time
from typing import Iterable, Optional

from fastapi import Depends, Header, HTTPException

AUTH_SECRET = os.environ.get("AUTH_SECRET", "reliefsync-dev-signing-secret-change-in-prod")
TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 days


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * ((4 - len(data) % 4) % 4)
    return base64.urlsafe_b64decode(data + padding)


def create_access_token(user: dict) -> str:
    """Create an HMAC-SHA256 signed session token containing user id, email, and role."""
    payload = {
        "sub": str(user.get("id", "")),
        "email": str(user.get("email", "")),
        "role": str(user.get("role", "citizen")).lower(),
        "name": str(user.get("name", "")),
        "exp": int(time.time()) + TOKEN_TTL_SECONDS,
    }
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(AUTH_SECRET.encode("utf-8"), payload_b64.encode("ascii"), hashlib.sha256).digest()
    return f"{payload_b64}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> dict:
    """Verify HMAC-SHA256 signature and expiration of a session token."""
    try:
        payload_b64, sig_b64 = token.split(".", 1)
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid authorization token format")

    expected_sig = hmac.new(
        AUTH_SECRET.encode("utf-8"), payload_b64.encode("ascii"), hashlib.sha256
    ).digest()
    try:
        actual_sig = _b64url_decode(sig_b64)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or tampered authorization token")
    if not hmac.compare_digest(expected_sig, actual_sig):
        raise HTTPException(status_code=401, detail="Invalid or tampered authorization token")

    try:
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception:
        raise HTTPException(status_code=401, detail="Malformed authorization token")

    if int(payload.get("exp", 0)) < int(time.time()):
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    return payload


def get_current_user(authorization: Optional[str] = Header(default=None)) -> dict:
    """Require a valid Bearer token and return its verified user claims."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Authentication required")
    token = authorization.split(" ", 1)[1].strip()
    return decode_access_token(token)


def require_roles(*allowed_roles: str):
    """FastAPI dependency that enforces verified role membership on protected endpoints."""
    allowed = {r.lower() for r in allowed_roles}

    def _checker(user: dict = Depends(get_current_user)) -> dict:
        role = str(user.get("role", "")).lower()
        if role not in allowed:
            raise HTTPException(
                status_code=403,
                detail=f"Forbidden: role '{role}' does not have permission for this action.",
            )
        return user

    return _checker
