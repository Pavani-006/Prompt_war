from typing import Any, Dict
from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.api.routes_items import serialize_item_for_viewer
from app.core.database import get_repository
from app.models.schemas import RecoveryActionRequest, VerificationSubmitRequest
from app.services.verification_service import (
    confirm_recovery,
    get_or_create_verification_session,
    request_recovery,
    sanitize_verification_for_claimant,
    submit_verification_answers,
)

router = APIRouter(prefix="/api", tags=["verification"])


@router.get("/verification/{match_id}")
def get_verification(match_id: str):
    repo = get_repository()
    session = get_or_create_verification_session(repo, match_id)
    return {"verification": sanitize_verification_for_claimant(session)}


@router.post("/verification/{match_id}/submit")
def submit_verification(
    match_id: str,
    payload: VerificationSubmitRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    repo = get_repository()
    result = submit_verification_answers(
        repo=repo,
        match_id=match_id,
        user=user,
        answers=[a.model_dump() for a in payload.answers],
        claimant_note=payload.claimant_note,
    )
    match = result["match"]
    lost = repo.get_item(match["lost_item_id"])
    found = repo.get_item(match["found_item_id"])
    return {
        "verification": sanitize_verification_for_claimant(result["verification"]),
        "match": {
            **match,
            "lost_item": serialize_item_for_viewer(lost, user) if lost else None,
            "found_item": serialize_item_for_viewer(found, user) if found else None,
        },
    }


@router.post("/matches/{match_id}/request-recovery")
def request_item_recovery(
    match_id: str,
    payload: RecoveryActionRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    repo = get_repository()
    match = request_recovery(repo, match_id, user, payload.handoff_note)
    lost = repo.get_item(match["lost_item_id"])
    found = repo.get_item(match["found_item_id"])
    return {
        "match": {
            **match,
            "lost_item": serialize_item_for_viewer(lost, user) if lost else None,
            "found_item": serialize_item_for_viewer(found, user) if found else None,
        }
    }


@router.post("/matches/{match_id}/confirm-recovery")
def confirm_item_recovery(
    match_id: str,
    payload: RecoveryActionRequest,
    user: Dict[str, Any] = Depends(get_current_user),
):
    repo = get_repository()
    match = confirm_recovery(repo, match_id, user, payload.confirmation_note)
    lost = repo.get_item(match["lost_item_id"])
    found = repo.get_item(match["found_item_id"])
    return {
        "match": {
            **match,
            "lost_item": serialize_item_for_viewer(lost, user) if lost else None,
            "found_item": serialize_item_for_viewer(found, user) if found else None,
        }
    }
