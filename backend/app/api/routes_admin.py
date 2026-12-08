from typing import Any, Dict
from fastapi import APIRouter, Depends

from app.api.deps import require_admin
from app.core.database import get_repository
from app.models.schemas import AdminDecisionRequest, MatchingWeights
from app.services.matching_engine import get_active_weights
from app.services.sample_data import seed_sample_demo_data
from app.services.verification_service import adjudicate_verification

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/overview")
def admin_overview(admin_user: Dict[str, Any] = Depends(require_admin)):
    repo = get_repository()
    verifications = repo.list_verifications()
    flagged = [
        v
        for v in verifications
        if v.get("status") in {"flagged_for_admin_review", "rejected"}
    ]
    return {
        "flagged_cases": flagged,
        "all_verifications": verifications,
        "weights": get_active_weights(repo).model_dump(),
        "total_items": len(repo.list_items()),
        "total_matches": len(repo.list_matches()),
    }


@router.post("/verifications/{verification_id}/decision")
def admin_decision(
    verification_id: str,
    payload: AdminDecisionRequest,
    admin_user: Dict[str, Any] = Depends(require_admin),
):
    repo = get_repository()
    result = adjudicate_verification(
        repo=repo,
        verification_id=verification_id,
        admin_user=admin_user,
        decision=payload.decision,
        admin_notes=payload.admin_notes,
    )
    return result


@router.put("/weights")
def update_matching_weights(
    weights: MatchingWeights,
    admin_user: Dict[str, Any] = Depends(require_admin),
):
    repo = get_repository()
    normalized = weights.normalized()
    repo.save_config("matching_weights", normalized.model_dump())
    return {"weights": normalized.model_dump()}


@router.post("/seed-sample")
def trigger_seed_sample(admin_user: Dict[str, Any] = Depends(require_admin)):
    repo = get_repository()
    res = seed_sample_demo_data(repo)
    return {
        "message": f"Sample demo check complete ({res['seeded_items']} items seeded, {res['seeded_matches']} matches).",
        **res,
    }
