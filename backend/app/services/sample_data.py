from typing import Any, Dict, List
from app.core.security import mask_contact_summary
from app.models.schemas import utc_now_iso
from app.services.gemini_service import gemini_service
from app.services.matching_engine import find_matches_for_item
from app.services.workflow_service import build_initial_workflow, update_workflow_stage


def seed_sample_demo_data(repo: Any) -> Dict[str, int]:
    """Seeds clearly labeled sample demo items (`is_sample: true`) if not already seeded."""
    existing_samples = [it for it in repo.list_items() if it.get("is_sample")]
    if existing_samples:
        return {"seeded_items": 0, "seeded_matches": 0}

    now = utc_now_iso()
    samples: List[Dict[str, Any]] = [
        {
            "id": "sample_lost_headphones_01",
            "report_type": "lost",
            "item_name": "Sony WH-1000XM5 Wireless Headphones",
            "category": "Electronics",
            "description": "Matte black over-ear wireless headphones inside a charcoal zip carrying case with USB-C cable.",
            "color": "Matte Black",
            "identifying_characteristics": "Tiny silver scratch on right earcup hinge, blue silicone cable tie",
            "private_identifying_details": "Inside pouch has a small yellow sticky note with initials A.R.",
            "location": "Main Library — 2nd Floor Study Hall",
            "latitude": 17.4451,
            "longitude": 78.3489,
            "event_datetime": "2026-12-06T16:30:00",
            "image_url": None,
            "status": "matched",
            "reporter_uid": "demo_user_alex",
            "reporter_name": "Alex Rivera",
            "contact_email": "alex@campus.edu",
            "contact_phone": "+1 555 201 8844",
            "masked_contact": mask_contact_summary("Alex Rivera", "alex@campus.edu"),
            "idempotency_key": "sample-seed-1",
            "is_sample": True,
            "created_at": now,
            "updated_at": now,
        },
        {
            "id": "sample_found_headphones_02",
            "report_type": "found",
            "item_name": "Black Sony Over-Ear Headphones in Case",
            "category": "Electronics",
            "description": "Found black Sony noise cancelling headphones inside charcoal zip case on desk 14.",
            "color": "Black",
            "identifying_characteristics": "Slight scuff on right hinge, blue cord wrap inside",
            "private_identifying_details": "Yellow sticky note inside mesh pocket marked A.R.",
            "location": "Main Library — 2nd Floor Study Hall",
            "latitude": 17.4452,
            "longitude": 78.3490,
            "event_datetime": "2026-12-06T18:10:00",
            "image_url": None,
            "status": "matched",
            "reporter_uid": "demo_finder_sam",
            "reporter_name": "Samira Patel",
            "contact_email": "samira@campus.edu",
            "contact_phone": "",
            "masked_contact": mask_contact_summary("Samira Patel", "samira@campus.edu"),
            "idempotency_key": "sample-seed-2",
            "is_sample": True,
            "created_at": now,
            "updated_at": now,
        },
        {
            "id": "sample_lost_wallet_03",
            "report_type": "lost",
            "item_name": "Tan Leather Minimalist Card Wallet",
            "category": "Wallet & ID",
            "description": "Slim tan leather wallet with magnetic money clip, lost near cafeteria seating area.",
            "color": "Tan Brown",
            "identifying_characteristics": "Embossed mountain logo on front corner",
            "private_identifying_details": "Contains green library punch card and silver metro token",
            "location": "Student Union Cafeteria",
            "latitude": 17.4460,
            "longitude": 78.3495,
            "event_datetime": "2026-12-07T12:45:00",
            "image_url": None,
            "status": "open",
            "reporter_uid": "demo_user_alex",
            "reporter_name": "Alex Rivera",
            "contact_email": "alex@campus.edu",
            "contact_phone": "",
            "masked_contact": mask_contact_summary("Alex Rivera", "alex@campus.edu"),
            "idempotency_key": "sample-seed-3",
            "is_sample": True,
            "created_at": now,
            "updated_at": now,
        },
    ]

    for item in samples:
        ai = gemini_service.analyze_item(
            image_bytes=None,
            mime_type=None,
            item_name=item["item_name"],
            category=item["category"],
            description=item["description"],
            color=item["color"],
            identifying_characteristics=item["identifying_characteristics"],
        )
        item["ai_analysis"] = ai.model_dump()
        item["workflow_stages"] = build_initial_workflow(ai.analysis_mode)
        update_workflow_stage(item, "candidate_matching", "completed", "Sample demo matching executed.")
        repo.save_item(item)

    matches = find_matches_for_item(repo, samples[0])
    return {"seeded_items": len(samples), "seeded_matches": len(matches)}
