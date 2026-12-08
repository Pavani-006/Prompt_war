import json
import time
from typing import Any, Dict, Optional
from jose import JWTError, jwt
from fastapi import HTTPException, status

from app.core.config import get_settings

_firebase_app = None
_firebase_init_error: Optional[str] = None


def init_firebase_admin() -> Optional[Any]:
    global _firebase_app, _firebase_init_error
    if _firebase_app is not None:
        return _firebase_app

    settings = get_settings()
    if not settings.is_firebase_configured:
        return None

    try:
        import firebase_admin  # type: ignore[import-not-found]
        from firebase_admin import credentials  # type: ignore[import-not-found]

        if firebase_admin._apps:
            _firebase_app = firebase_admin.get_app()
            return _firebase_app

        if settings.firebase_service_account_json:
            cert_dict = json.loads(settings.firebase_service_account_json)
            cred = credentials.Certificate(cert_dict)
        else:
            cred = credentials.Certificate(settings.google_application_credentials)

        options = {"projectId": settings.firebase_project_id}
        if settings.firebase_storage_bucket:
            options["storageBucket"] = settings.firebase_storage_bucket

        _firebase_app = firebase_admin.initialize_app(cred, options)
        return _firebase_app
    except Exception as exc:
        _firebase_init_error = str(exc)
        return None


def get_firebase_init_error() -> Optional[str]:
    return _firebase_init_error


def create_dev_token(uid: str, email: str, name: str, role: str = "user") -> str:
    settings = get_settings()
    now = int(time.time())
    payload = {
        "sub": uid,
        "uid": uid,
        "email": email,
        "name": name,
        "role": role,
        "auth_mode": "dev_fallback",
        "iat": now,
        "exp": now + 86400 * 7,
    }
    return jwt.encode(payload, settings.dev_jwt_secret, algorithm="HS256")


def verify_bearer_token(token: str) -> Dict[str, Any]:
    settings = get_settings()

    # 1. Try Firebase ID Token if Firebase Admin is initialized
    fb_app = init_firebase_admin()
    if fb_app is not None:
        try:
            from firebase_admin import auth as fb_auth  # type: ignore[import-not-found]

            decoded = fb_auth.verify_id_token(token)
            role = "admin" if decoded.get("admin") or decoded.get("role") == "admin" else "user"
            return {
                "uid": decoded["uid"],
                "email": decoded.get("email", ""),
                "name": decoded.get("name") or decoded.get("email", "User").split("@")[0],
                "role": role,
                "auth_mode": "firebase",
            }
        except Exception:
            if not settings.allow_dev_auth:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid or expired Firebase authentication token.",
                )

    # 2. Local Dev Auth fallback (strictly controlled by ALLOW_DEV_AUTH)
    if settings.allow_dev_auth:
        try:
            decoded = jwt.decode(token, settings.dev_jwt_secret, algorithms=["HS256"])
            return {
                "uid": decoded["uid"],
                "email": decoded["email"],
                "name": decoded["name"],
                "role": decoded.get("role", "user"),
                "auth_mode": "dev_fallback",
            }
        except JWTError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired authentication token.",
            )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication service is unavailable.",
    )


def mask_email(email: str) -> str:
    if not email or "@" not in email:
        return "Protected"
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        masked_local = local[0] + "*"
    else:
        masked_local = local[:2] + "***"
    return f"{masked_local}@{domain}"


def mask_contact_summary(name: str, email: str, reveal_full: bool = False) -> str:
    if reveal_full:
        return f"{name} ({email})"
    return f"{name} ({mask_email(email)})"
