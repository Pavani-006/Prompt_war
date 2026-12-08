from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import get_optional_user
from app.api.routes_items import serialize_item_for_viewer
from app.core.database import get_repository
from app.services.matching_engine import get_active_weights

router = APIRouter(prefix="/api/matches", tags=["matches"])


@router.get("")
def list_matches(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    min_score: float = Query(default=0.0, ge=0.0, le=1.0),
    include_sample: bool = Query(default=True),
    viewer: Optional[Dict[str, Any]] = Depends(get_optional_user),
):
    repo = get_repository()
    matches = repo.list_matches()
    items_map = {it["id"]: it for it in repo.list_items()}

    filtered = []
    for m in matches:
        if not include_sample and m.get("is_sample", False):
            continue
        if status_filter and status_filter != "all" and m.get("status") != status_filter:
            continue
        if float(m.get("confidence_score", 0.0)) < min_score:
            continue

        lost = items_map.get(m["lost_item_id"])
        found = items_map.get(m["found_item_id"])
        filtered.append(
            {
                **m,
                "lost_item": serialize_item_for_viewer(lost, viewer) if lost else None,
                "found_item": serialize_item_for_viewer(found, viewer) if found else None,
            }
        )

    filtered.sort(key=lambda x: x.get("confidence_score", 0.0), reverse=True)
    return {
        "matches": filtered,
        "weights": get_active_weights(repo).model_dump(),
    }


@router.get("/{match_id}")
def get_match(match_id: str, viewer: Optional[Dict[str, Any]] = Depends(get_optional_user)):
    repo = get_repository()
    match = repo.get_match(match_id)
    if not match:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found.")

    lost = repo.get_item(match["lost_item_id"])
    found = repo.get_item(match["found_item_id"])
    return {
        "match": {
            **match,
            "lost_item": serialize_item_for_viewer(lost, viewer) if lost else None,
            "found_item": serialize_item_for_viewer(found, viewer) if found else None,
        }
    }
