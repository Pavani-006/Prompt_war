from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user
from app.core.database import get_repository
from app.services.notification_service import list_user_notifications

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


@router.get("")
def get_notifications(user: Dict[str, Any] = Depends(get_current_user)):
    repo = get_repository()
    return list_user_notifications(repo, user["uid"])


@router.post("/{notification_id}/read")
def mark_read(notification_id: str, user: Dict[str, Any] = Depends(get_current_user)):
    repo = get_repository()
    notif = repo.get_notification(notification_id)
    if not notif or notif.get("recipient_uid") != user["uid"]:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    notif["is_read"] = True
    repo.save_notification(notif)
    return {"notification": notif}


@router.post("/read-all")
def mark_all_read(user: Dict[str, Any] = Depends(get_current_user)):
    repo = get_repository()
    items = repo.list_notifications_for_user(user["uid"])
    for n in items:
        if not n.get("is_read"):
            n["is_read"] = True
            repo.save_notification(n)
    return {"updated": len(items)}
