import re
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse

from app.api.deps import get_current_user, get_optional_user
from app.core.config import get_settings
from app.core.database import get_repository
from app.core.security import mask_contact_summary
from app.core.storage import validate_and_store_image
from app.models.schemas import ALLOWED_CATEGORIES, utc_now_iso
from app.services.gemini_service import gemini_service
from app.services.matching_engine import find_matches_for_item
from app.services.notification_service import create_notification
from app.services.workflow_service import build_initial_workflow, update_workflow_stage

router = APIRouter(prefix="/api", tags=["items"])


def serialize_item_for_viewer(item: Dict[str, Any], viewer: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    """Never expose private verification details or raw contact info to unauthorized viewers."""
    is_owner = bool(viewer and viewer.get("uid") == item.get("reporter_uid"))
    is_admin = bool(viewer and viewer.get("role") == "admin")
    can_see_private = is_owner or is_admin

    return {
        "id": item["id"],
        "report_type": item["report_type"],
        "item_name": item["item_name"],
        "category": item["category"],
        "description": item["description"],
        "color": item["color"],
        "identifying_characteristics": item["identifying_characteristics"],
        "location": item["location"],
        "latitude": item.get("latitude"),
        "longitude": item.get("longitude"),
        "event_datetime": item["event_datetime"],
        "image_url": item.get("image_url"),
        "status": item.get("status", "open"),
        "reporter_uid": item["reporter_uid"],
        "reporter_name": item["reporter_name"],
        "masked_contact": item.get(
            "masked_contact",
            mask_contact_summary(item.get("reporter_name", "User"), item.get("contact_email", "")),
        ),
        "ai_analysis": item.get("ai_analysis"),
        "workflow_stages": item.get("workflow_stages", []),
        "is_sample": bool(item.get("is_sample", False)),
        "created_at": item["created_at"],
        "updated_at": item["updated_at"],
        "owner_private_details": item.get("private_identifying_details") if can_see_private else None,
    }


@router.get("/dashboard/stats")
def dashboard_stats(viewer: Optional[Dict[str, Any]] = Depends(get_optional_user)):
    repo = get_repository()
    items = repo.list_items()
    matches = repo.list_matches()
    verifications = repo.list_verifications()

    item_map = {it["id"]: it for it in items}
    recent_matches = []
    for m in matches[:5]:
        lost = item_map.get(m["lost_item_id"])
        found = item_map.get(m["found_item_id"])
        recent_matches.append(
            {
                **m,
                "lost_item": serialize_item_for_viewer(lost, viewer) if lost else None,
                "found_item": serialize_item_for_viewer(found, viewer) if found else None,
            }
        )

    return {
        "total_lost": sum(1 for i in items if i["report_type"] == "lost"),
        "total_found": sum(1 for i in items if i["report_type"] == "found"),
        "potential_matches": len(matches),
        "recovered_items": sum(1 for i in items if i.get("status") == "recovered") // 2
        or sum(1 for m in matches if m.get("status") == "recovered"),
        "pending_verifications": sum(
            1 for v in verifications if v.get("status") in {"pending_answers", "flagged_for_admin_review"}
        ),
        "flagged_admin_cases": sum(
            1 for v in verifications if v.get("status") == "flagged_for_admin_review"
        ),
        "sample_count": sum(1 for i in items if i.get("is_sample")),
        "recent_matches": recent_matches,
        "recent_items": [serialize_item_for_viewer(i, viewer) for i in items[:6]],
    }


@router.get("/items")
def list_items(
    report_type: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    search: Optional[str] = Query(default=None),
    location: Optional[str] = Query(default=None),
    include_sample: bool = Query(default=True),
    mine: bool = Query(default=False),
    viewer: Optional[Dict[str, Any]] = Depends(get_optional_user),
):
    repo = get_repository()
    items = repo.list_items()

    if mine:
        if not viewer:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication required to view your reports.",
            )
        items = [i for i in items if i["reporter_uid"] == viewer["uid"]]

    if not include_sample:
        items = [i for i in items if not i.get("is_sample", False)]

    if report_type and report_type in {"lost", "found"}:
        items = [i for i in items if i["report_type"] == report_type]

    if category and category != "all":
        items = [i for i in items if i["category"] == category]

    if status_filter and status_filter != "all":
        items = [i for i in items if i.get("status") == status_filter]

    if location:
        loc_q = location.strip().lower()
        items = [i for i in items if loc_q in i.get("location", "").lower()]

    if search:
        q = search.strip().lower()
        items = [
            i
            for i in items
            if q in i.get("item_name", "").lower()
            or q in i.get("description", "").lower()
            or q in i.get("color", "").lower()
            or q in i.get("identifying_characteristics", "").lower()
            or q in i.get("location", "").lower()
        ]

    return {"items": [serialize_item_for_viewer(i, viewer) for i in items]}


@router.post("/items", status_code=status.HTTP_201_CREATED)
async def create_item(
    report_type: str = Form(...),
    item_name: str = Form(...),
    category: str = Form(...),
    description: str = Form(...),
    color: str = Form(...),
    identifying_characteristics: str = Form(...),
    private_identifying_details: str = Form(default=""),
    location: str = Form(...),
    event_datetime: str = Form(...),
    contact_name: str = Form(...),
    contact_email: str = Form(...),
    contact_phone: str = Form(default=""),
    latitude: Optional[float] = Form(default=None),
    longitude: Optional[float] = Form(default=None),
    idempotency_key: Optional[str] = Form(default=None),
    image: Optional[UploadFile] = File(default=None),
    user: Dict[str, Any] = Depends(get_current_user),
):
    rt = report_type.strip().lower()
    if rt not in {"lost", "found"}:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="report_type must be 'lost' or 'found'.",
        )

    if len(item_name.strip()) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="item_name must be at least 2 characters.",
        )
    if category not in ALLOWED_CATEGORIES:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="Invalid item category.")
    if len(description.strip()) < 10:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="description must be at least 10 characters.",
        )
    if len(color.strip()) < 2:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="color is required.")
    if len(identifying_characteristics.strip()) < 4:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="identifying_characteristics is required.",
        )
    if len(location.strip()) < 3:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="location is required.")
    try:
        datetime.fromisoformat(event_datetime.strip().replace("Z", "+00:00"))
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Invalid event_datetime ISO format.",
        )
    if len(contact_name.strip()) < 2:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="contact_name is required.")
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", contact_email.strip()):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="Valid contact_email is required.")

    repo = get_repository()

    # Duplicate submission prevention
    if idempotency_key:
        existing = repo.find_item_by_idempotency(user["uid"], idempotency_key.strip())
        if existing:
            return {
                "item": serialize_item_for_viewer(existing, user),
                "matches_found": 0,
                "duplicate_prevented": True,
            }

    if rt == "found" and (image is None or not image.filename):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="An item image is required when reporting a found item.",
        )

    image_url, image_bytes, mime_type = await validate_and_store_image(image)

    ai_result = gemini_service.analyze_item(
        image_bytes=image_bytes,
        mime_type=mime_type,
        item_name=item_name.strip(),
        category=category,
        description=description.strip(),
        color=color.strip(),
        identifying_characteristics=identifying_characteristics.strip(),
    )

    now = utc_now_iso()
    item_id = f"{rt}_{uuid.uuid4().hex[:12]}"
    item_doc: Dict[str, Any] = {
        "id": item_id,
        "report_type": rt,
        "item_name": item_name.strip(),
        "category": category,
        "description": description.strip(),
        "color": color.strip(),
        "identifying_characteristics": identifying_characteristics.strip(),
        "private_identifying_details": private_identifying_details.strip(),
        "location": location.strip(),
        "latitude": latitude,
        "longitude": longitude,
        "event_datetime": event_datetime.strip(),
        "image_url": image_url,
        "status": "open",
        "reporter_uid": user["uid"],
        "reporter_name": contact_name.strip(),
        "contact_email": contact_email.strip(),
        "contact_phone": contact_phone.strip(),
        "masked_contact": mask_contact_summary(contact_name.strip(), contact_email.strip()),
        "idempotency_key": idempotency_key.strip() if idempotency_key else None,
        "ai_analysis": ai_result.model_dump(),
        "workflow_stages": build_initial_workflow(ai_result.analysis_mode),
        "is_sample": False,
        "created_at": now,
        "updated_at": now,
    }
    repo.save_item(item_doc)

    # Run AI / Modular candidate matching
    matches = find_matches_for_item(repo, item_doc)
    if matches:
        item_doc["status"] = "matched"
        update_workflow_stage(
            item_doc,
            "candidate_matching",
            "completed",
            f"Identified {len(matches)} potential match(es).",
        )
        update_workflow_stage(
            item_doc,
            "user_notification",
            "completed",
            "Notified reporters of potential match.",
        )
        repo.save_item(item_doc)

        for m in matches[:3]:
            other_id = m["found_item_id"] if rt == "lost" else m["lost_item_id"]
            other_item = repo.get_item(other_id)
            if other_item:
                if other_item.get("status") == "open":
                    other_item["status"] = "matched"
                update_workflow_stage(
                    other_item,
                    "candidate_matching",
                    "completed",
                    f"Matched with {item_doc['item_name']} ({round(m['confidence_score'] * 100)}%).",
                )
                update_workflow_stage(
                    other_item,
                    "user_notification",
                    "completed",
                    "Notified reporter of potential match.",
                )
                repo.save_item(other_item)

                # Notify both parties
                create_notification(
                    repo,
                    recipient_uid=other_item["reporter_uid"],
                    notif_type="potential_match",
                    title=f"Potential Match ({round(m['confidence_score'] * 100)}%)",
                    message=f"'{item_doc['item_name']}' may match your report '{other_item['item_name']}'.",
                    link=f"/verify/{m['id']}",
                )
                create_notification(
                    repo,
                    recipient_uid=item_doc["reporter_uid"],
                    notif_type="potential_match",
                    title=f"Potential Match ({round(m['confidence_score'] * 100)}%)",
                    message=f"Your report '{item_doc['item_name']}' matched '{other_item['item_name']}'.",
                    link=f"/verify/{m['id']}",
                )
    else:
        update_workflow_stage(
            item_doc,
            "candidate_matching",
            "completed",
            "No existing candidate exceeded threshold yet; monitoring new reports.",
        )
        repo.save_item(item_doc)

    return {
        "item": serialize_item_for_viewer(item_doc, user),
        "matches_found": len(matches),
        "duplicate_prevented": False,
    }


@router.get("/items/{item_id}")
def get_item(item_id: str, viewer: Optional[Dict[str, Any]] = Depends(get_optional_user)):
    repo = get_repository()
    item = repo.get_item(item_id)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item report not found.")

    all_matches = repo.list_matches()
    all_items = {i["id"]: i for i in repo.list_items()}
    related = []
    for m in all_matches:
        if m["lost_item_id"] == item_id or m["found_item_id"] == item_id:
            lost = all_items.get(m["lost_item_id"])
            found = all_items.get(m["found_item_id"])
            related.append(
                {
                    **m,
                    "lost_item": serialize_item_for_viewer(lost, viewer) if lost else None,
                    "found_item": serialize_item_for_viewer(found, viewer) if found else None,
                }
            )

    return {
        "item": serialize_item_for_viewer(item, viewer),
        "matches": related,
    }


@router.post("/items/{item_id}/rematch")
def rematch_item(item_id: str, viewer: Optional[Dict[str, Any]] = Depends(get_optional_user)):
    repo = get_repository()
    item = repo.get_item(item_id)
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item report not found.")

    matches = find_matches_for_item(repo, item)
    if matches and item.get("status") == "open":
        item["status"] = "matched"
        update_workflow_stage(item, "candidate_matching", "completed", f"Found {len(matches)} match(es).")
        repo.save_item(item)

    return {
        "item": serialize_item_for_viewer(item, viewer),
        "matches_found": len(matches),
    }


@router.get("/uploads/{filename}")
def get_uploaded_image(filename: str):
    if not re.match(r"^[a-zA-Z0-9_.-]+$", filename):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid filename.")
    settings = get_settings()
    file_path = (Path(settings.local_upload_dir) / filename).resolve()
    upload_root = Path(settings.local_upload_dir).resolve()
    if not str(file_path).startswith(str(upload_root)) or not file_path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image not found.")
    return FileResponse(file_path)
