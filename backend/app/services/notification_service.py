import uuid
from typing import Any, Dict, List, Optional
from app.models.schemas import utc_now_iso


def create_notification(
    repo: Any,
    recipient_uid: str,
    notif_type: str,
    title: str,
    message: str,
    link: Optional[str] = None,
) -> Dict[str, Any]:
    doc = {
        "id": f"notif_{uuid.uuid4().hex[:12]}",
        "recipient_uid": recipient_uid,
        "type": notif_type,
        "title": title,
        "message": message,
        "link": link,
        "is_read": False,
        "created_at": utc_now_iso(),
    }
    return repo.save_notification(doc)


def list_user_notifications(repo: Any, uid: str) -> Dict[str, Any]:
    items: List[Dict[str, Any]] = repo.list_notifications_for_user(uid)
    unread = sum(1 for n in items if not n.get("is_read"))
    return {"notifications": items, "unread_count": unread}
