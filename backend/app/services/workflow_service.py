from typing import Any, Dict, List
from app.models.schemas import WORKFLOW_STAGES, utc_now_iso


def build_initial_workflow(ai_mode: str = "heuristic_fallback") -> List[Dict[str, Any]]:
    now = utc_now_iso()
    return [
        {
            "stage": "report_submitted",
            "status": "completed",
            "note": "Validated report and media stored securely.",
            "updated_at": now,
        },
        {
            "stage": "ai_analysis",
            "status": "completed",
            "note": f"Visual & metadata features extracted ({ai_mode}).",
            "updated_at": now,
        },
        {
            "stage": "candidate_matching",
            "status": "in_progress",
            "note": "Comparing against active opposite-type reports.",
            "updated_at": now,
        },
        {
            "stage": "ownership_verification",
            "status": "pending",
            "note": "Awaiting candidate match & ownership challenge.",
            "updated_at": None,
        },
        {
            "stage": "user_notification",
            "status": "pending",
            "note": "Users notified on match and verification milestones.",
            "updated_at": None,
        },
        {
            "stage": "admin_review",
            "status": "pending",
            "note": "Triggered automatically if verification is uncertain.",
            "updated_at": None,
        },
        {
            "stage": "recovery_confirmation",
            "status": "pending",
            "note": "Final handoff & return confirmation.",
            "updated_at": None,
        },
    ]


def update_workflow_stage(
    item: Dict[str, Any],
    stage: str,
    status: str,
    note: str = "",
) -> Dict[str, Any]:
    if stage not in WORKFLOW_STAGES:
        return item

    now = utc_now_iso()
    stages = item.get("workflow_stages") or build_initial_workflow()
    updated = False
    for s in stages:
        if s["stage"] == stage:
            s["status"] = status
            if note:
                s["note"] = note
            s["updated_at"] = now
            updated = True
            break

    if not updated:
        stages.append({"stage": stage, "status": status, "note": note, "updated_at": now})

    item["workflow_stages"] = stages
    item["updated_at"] = now
    return item
