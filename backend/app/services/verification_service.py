import uuid
from typing import Any, Dict, List
from fastapi import HTTPException, status

from app.models.schemas import utc_now_iso
from app.services.gemini_service import gemini_service
from app.services.notification_service import create_notification
from app.services.workflow_service import update_workflow_stage


def sanitize_verification_for_claimant(verification: Dict[str, Any]) -> Dict[str, Any]:
    """Strip expected answers and private reference details before sending to claimant/public."""
    return {
        "id": verification["id"],
        "match_id": verification["match_id"],
        "claimant_uid": verification.get("claimant_uid"),
        "status": verification["status"],
        "questions": verification.get("questions", []),
        "evaluation_score": verification.get("evaluation_score"),
        "evaluation_summary": verification.get("evaluation_summary"),
        "admin_notes": verification.get("admin_notes"),
        "reviewed_by_name": verification.get("reviewed_by_name"),
        "reviewed_at": verification.get("reviewed_at"),
        "created_at": verification["created_at"],
        "updated_at": verification["updated_at"],
    }


def get_or_create_verification_session(repo: Any, match_id: str) -> Dict[str, Any]:
    match = repo.get_match(match_id)
    if not match:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found.")

    existing = repo.get_verification_by_match(match_id)
    if existing:
        return existing

    lost_item = repo.get_item(match["lost_item_id"])
    found_item = repo.get_item(match["found_item_id"])
    if not lost_item or not found_item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Related items not found.")
    if not lost_item or not found_item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Related items not found.")

    questions, expected_facts = gemini_service.generate_verification_questions(lost_item, found_item)
    now = utc_now_iso()
    private_ref = " | ".join(
        part
        for part in [
            found_item.get("private_identifying_details", "").strip(),
            lost_item.get("private_identifying_details", "").strip(),
        ]
        if part
    )

    verification = {
        "id": f"ver_{uuid.uuid4().hex[:12]}",
        "match_id": match_id,
        "lost_item_id": lost_item["id"],
        "found_item_id": found_item["id"],
        "lost_item_name": lost_item["item_name"],
        "found_item_name": found_item["item_name"],
        "claimant_uid": None,
        "status": "pending_answers",
        "questions": questions,
        "expected_facts": expected_facts,  # Private: NEVER exposed to claimant
        "private_reference_summary": private_ref,  # Private: Admin only
        "submitted_answers": [],
        "claimant_note": "",
        "evaluation_score": None,
        "evaluation_summary": None,
        "admin_notes": None,
        "created_at": now,
        "updated_at": now,
    }
    repo.save_verification(verification)

    # Transition workflow & notify reporter
    match["status"] = "verification_in_progress"
    match["updated_at"] = now
    repo.save_match(match)

    for item in (lost_item, found_item):
        update_workflow_stage(
            item,
            "ownership_verification",
            "in_progress",
            "Verification challenge generated for claimant.",
        )
        repo.save_item(item)

    return verification


def submit_verification_answers(
    repo: Any,
    match_id: str,
    user: Dict[str, Any],
    answers: List[Dict[str, str]],
    claimant_note: str = "",
) -> Dict[str, Any]:
    verification = get_or_create_verification_session(repo, match_id)
    if verification["status"] not in {"pending_answers", "flagged_for_admin_review"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Verification is already in status '{verification['status']}'.",
        )

    match = repo.get_match(match_id)
    lost_item = repo.get_item(match["lost_item_id"])
    found_item = repo.get_item(match["found_item_id"])
    if not lost_item or not found_item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Related items not found.")

    question_map = {q["id"]: q["prompt"] for q in verification.get("questions", [])}
    stored_answers = [
        {
            "question_id": a["question_id"],
            "question_prompt": question_map.get(a["question_id"], a["question_id"]),
            "answer": a["answer"],
        }
        for a in answers
    ]

    score, recommendation, summary = gemini_service.evaluate_verification_answers(
        questions=verification.get("questions", []),
        expected_facts=verification.get("expected_facts", []),
        private_reference_summary=verification.get("private_reference_summary", ""),
        submitted_answers=answers,
        claimant_note=claimant_note,
    )

    now = utc_now_iso()
    verification["claimant_uid"] = user["uid"]
    verification["submitted_answers"] = stored_answers
    verification["claimant_note"] = claimant_note
    verification["evaluation_score"] = score
    verification["evaluation_summary"] = summary
    verification["updated_at"] = now

    if recommendation == "pass":
        verification["status"] = "approved"
        match["status"] = "verified_pending_recovery"
        ver_stage_status = "completed"
        admin_stage_status = "skipped"
        admin_note = "Strong ownership verification passed; admin review not required."
        item_status = "verified_pending_recovery"
    elif recommendation == "uncertain":
        verification["status"] = "flagged_for_admin_review"
        match["status"] = "flagged_for_admin_review"
        ver_stage_status = "attention_needed"
        admin_stage_status = "in_progress"
        admin_note = "Uncertain verification score flagged for Admin adjudication."
        item_status = "flagged_admin"
    else:
        verification["status"] = "rejected"
        match["status"] = "verification_failed"
        ver_stage_status = "attention_needed"
        admin_stage_status = "in_progress"
        admin_note = "Low verification match; available for admin audit."
        item_status = "verifying"

    repo.save_verification(verification)
    match["updated_at"] = now
    repo.save_match(match)

    for item in (lost_item, found_item):
        item["status"] = item_status
        update_workflow_stage(item, "ownership_verification", ver_stage_status, summary)
        update_workflow_stage(item, "admin_review", admin_stage_status, admin_note)
        update_workflow_stage(
            item,
            "user_notification",
            "completed",
            f"Verification result ({verification['status']}) sent to participants.",
        )
        repo.save_item(item)

    # Notify claimant & opposite party
    create_notification(
        repo,
        recipient_uid=user["uid"],
        notif_type="verification_result",
        title=f"Verification Result: {verification['status'].replace('_', ' ').title()}",
        message=summary,
        link=f"/verify/{match_id}",
    )
    other_uids = {lost_item["reporter_uid"], found_item["reporter_uid"]} - {user["uid"]}
    for uid in other_uids:
        create_notification(
            repo,
            recipient_uid=uid,
            notif_type="verification_request",
            title=f"Claim Submitted for {found_item['item_name']}",
            message=f"A claimant completed ownership verification ({verification['status'].replace('_', ' ')}).",
            link=f"/verify/{match_id}",
        )

    return {"verification": verification, "match": match}


def adjudicate_verification(
    repo: Any,
    verification_id: str,
    admin_user: Dict[str, Any],
    decision: str,
    admin_notes: str = "",
) -> Dict[str, Any]:
    verification = repo.get_verification(verification_id)
    if not verification:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Verification case not found.")

    match = repo.get_match(verification["match_id"])
    if not match:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Related match not found.")
    lost_item = repo.get_item(match["lost_item_id"])
    found_item = repo.get_item(match["found_item_id"])
    if not lost_item or not found_item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Related items not found.")
    if not lost_item or not found_item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Related items not found.")
    now = utc_now_iso()

    clean_notes = admin_notes.strip()
    if decision == "approve":
        verification["status"] = "approved"
        match["status"] = "verified_pending_recovery"
        item_status = "verified_pending_recovery"
        verification["evaluation_summary"] = (
            f"Approved by admin after review. {clean_notes}".strip()
            if clean_notes
            else "Approved by admin after review."
        )
        stage_note = f"Approved by admin {admin_user['name']}" + (f": {clean_notes}" if clean_notes else ".")
        notif_title = f"Admin Approved Ownership: {found_item['item_name']}"
    else:
        verification["status"] = "rejected"
        match["status"] = "verification_failed"
        item_status = "open"
        verification["evaluation_summary"] = (
            f"Rejected by admin after review. {clean_notes}".strip()
            if clean_notes
            else "Rejected by admin after review."
        )
        stage_note = f"Rejected by admin {admin_user['name']}" + (f": {clean_notes}" if clean_notes else ".")
        notif_title = f"Admin Rejected Claim: {found_item['item_name']}"

    verification["admin_notes"] = clean_notes
    verification["reviewed_by_name"] = admin_user["name"]
    verification["reviewed_at"] = now
    verification["updated_at"] = now
    repo.save_verification(verification)

    match["updated_at"] = now
    repo.save_match(match)

    notify_note = f"Claimant and reporters notified of admin {decision} decision."
    for item in (lost_item, found_item):
        item["status"] = item_status
        update_workflow_stage(item, "ownership_verification", "completed" if decision == "approve" else "attention_needed", stage_note)
        update_workflow_stage(item, "user_notification", "completed", notify_note)
        update_workflow_stage(item, "admin_review", "completed", stage_note)
        repo.save_item(item)

    recipients = {lost_item["reporter_uid"], found_item["reporter_uid"]}
    if verification.get("claimant_uid"):
        recipients.add(verification["claimant_uid"])

    for uid in recipients:
        create_notification(
            repo,
            recipient_uid=uid,
            notif_type="verification_result",
            title=notif_title,
            message=verification["evaluation_summary"],
            link=f"/verify/{match['id']}",
        )

    return {"verification": verification, "match": match}


def request_recovery(
    repo: Any,
    match_id: str,
    user: Dict[str, Any],
    handoff_note: str = "",
) -> Dict[str, Any]:
    match = repo.get_match(match_id)
    if not match:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found.")

    if match["status"] != "verified_pending_recovery":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ownership must be verified before requesting recovery.",
        )

    lost_item = repo.get_item(match["lost_item_id"])
    found_item = repo.get_item(match["found_item_id"])
    if not lost_item or not found_item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Related items not found.")
    now = utc_now_iso()

    for item in (lost_item, found_item):
        update_workflow_stage(
            item,
            "recovery_confirmation",
            "in_progress",
            handoff_note or "Recovery handoff requested by verified claimant.",
        )
        repo.save_item(item)

    recipients = {lost_item["reporter_uid"], found_item["reporter_uid"]} - {user["uid"]}
    for uid in recipients:
        create_notification(
            repo,
            recipient_uid=uid,
            notif_type="recovery_request",
            title=f"Recovery Handoff Requested: {found_item['item_name']}",
            message=handoff_note or "Verified owner requested handoff coordination.",
            link=f"/verify/{match_id}",
        )

    match["recovery_requested_by_uid"] = user["uid"]
    match["recovery_requested_by_name"] = user["name"]
    match["recovery_requested_at"] = now
    match["recovery_handoff_note"] = handoff_note
    match["updated_at"] = now
    repo.save_match(match)
    return match


def confirm_recovery(
    repo: Any,
    match_id: str,
    user: Dict[str, Any],
    confirmation_note: str = "",
) -> Dict[str, Any]:
    match = repo.get_match(match_id)
    if not match:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match not found.")

    if match["status"] != "verified_pending_recovery":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Match must be verified before confirming recovery.",
        )

    lost_item = repo.get_item(match["lost_item_id"])
    found_item = repo.get_item(match["found_item_id"])
    if not lost_item or not found_item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Related items not found.")
    now = utc_now_iso()
    clean_note = confirmation_note.strip()
    note = clean_note or f"Recovery confirmed by {user['name']}."

    match["status"] = "recovered"
    match["recovery_confirmed_by_uid"] = user["uid"]
    match["recovery_confirmed_by_name"] = user["name"]
    match["recovery_confirmed_at"] = now
    match["recovery_confirmation_note"] = note
    match["updated_at"] = now
    repo.save_match(match)

    for item in (lost_item, found_item):
        item["status"] = "recovered"
        update_workflow_stage(item, "recovery_confirmation", "completed", note)
        repo.save_item(item)

    recipients = {lost_item["reporter_uid"], found_item["reporter_uid"]}
    verification = repo.get_verification_by_match(match_id)
    if verification and verification.get("claimant_uid"):
        recipients.add(verification["claimant_uid"])

    for uid in recipients:
        create_notification(
            repo,
            recipient_uid=uid,
            notif_type="recovery_confirmed",
            title=f"Item Recovered: {found_item['item_name']}",
            message=note,
            link=f"/verify/{match_id}",
        )

    return match
