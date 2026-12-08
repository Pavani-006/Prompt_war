import hashlib
from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.security import create_dev_token, init_firebase_admin
from app.models.schemas import DevLoginRequest

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/dev-login")
def dev_login(payload: DevLoginRequest):
    settings = get_settings()
    if not settings.allow_dev_auth or init_firebase_admin() is not None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Dev login is disabled when Firebase Auth is active or ALLOW_DEV_AUTH=false.",
        )

    email = payload.email.strip().lower()
    if "@" not in email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Valid email is required.")

    # Stable deterministic UID for demo convenience
    if email == "alex@campus.edu":
        uid = "demo_user_alex"
    elif email == "admin@findora.ai":
        uid = "demo_admin_01"
    else:
        uid = "dev_" + hashlib.sha256(email.encode("utf-8")).hexdigest()[:12]

    token = create_dev_token(uid=uid, email=email, name=payload.name.strip(), role=payload.role)
    return {
        "token": token,
        "user": {
            "uid": uid,
            "email": email,
            "name": payload.name.strip(),
            "role": payload.role,
            "auth_mode": "dev_fallback",
        },
    }


@router.get("/me")
def get_me(user: Dict[str, Any] = Depends(get_current_user)):
    return {"user": user}
