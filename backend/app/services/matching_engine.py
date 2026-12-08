import math
import re
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from app.core.config import get_settings
from app.models.schemas import MatchScoreBreakdown, MatchingWeights, utc_now_iso
from app.services.gemini_service import gemini_service


RELATED_CATEGORIES = {
    frozenset({"Electronics", "Bags & Backpacks"}): 0.25,
    frozenset({"Wallet & ID", "Documents & Books"}): 0.45,
    frozenset({"Wallet & ID", "Bags & Backpacks"}): 0.25,
    frozenset({"Jewelry & Watches", "Clothing & Accessories"}): 0.30,
}

STOPWORDS = {
    "the", "and", "with", "for", "from", "was", "were", "this", "that",
    "near", "inside", "lost", "found", "item", "has", "have", "are",
}


def _tokens(text: str) -> set:
    if not text:
        return set()
    return {t for t in re.findall(r"[a-z0-9]{2,}", text.lower()) if t not in STOPWORDS}


def _jaccard(a: set, b: set) -> float:
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def compute_visual_score(lost: Dict[str, Any], found: Dict[str, Any]) -> float:
    lost_ai = lost.get("ai_analysis") or {}
    found_ai = found.get("ai_analysis") or {}

    lost_colors = set(c.lower() for c in lost_ai.get("primary_colors", [])) | _tokens(lost.get("color", ""))
    found_colors = set(c.lower() for c in found_ai.get("primary_colors", [])) | _tokens(found.get("color", ""))
    color_sim = _jaccard(lost_colors, found_colors)

    lost_traits = (
        _tokens(" ".join(lost_ai.get("visible_characteristics", [])))
        | _tokens(lost_ai.get("item_type", ""))
        | _tokens(lost_ai.get("brand_or_model", ""))
        | _tokens(lost.get("identifying_characteristics", ""))
    )
    found_traits = (
        _tokens(" ".join(found_ai.get("visible_characteristics", [])))
        | _tokens(found_ai.get("item_type", ""))
        | _tokens(found_ai.get("brand_or_model", ""))
        | _tokens(found.get("identifying_characteristics", ""))
    )
    trait_sim = _jaccard(lost_traits, found_traits)

    # Slight boost when both items share specific multi-token color/trait overlap
    return round(min(1.0, 0.45 * color_sim + 0.55 * trait_sim), 4)


def compute_text_score(lost: Dict[str, Any], found: Dict[str, Any]) -> float:
    lost_text = " ".join(
        [
            lost.get("item_name", ""),
            lost.get("description", ""),
            lost.get("identifying_characteristics", ""),
            (lost.get("ai_analysis") or {}).get("summary", ""),
        ]
    )
    found_text = " ".join(
        [
            found.get("item_name", ""),
            found.get("description", ""),
            found.get("identifying_characteristics", ""),
            (found.get("ai_analysis") or {}).get("summary", ""),
        ]
    )
    lt = _tokens(lost_text)
    ft = _tokens(found_text)
    name_sim = _jaccard(_tokens(lost.get("item_name", "")), _tokens(found.get("item_name", "")))
    body_sim = _jaccard(lt, ft)
    return round(min(1.0, 0.45 * name_sim + 0.55 * body_sim), 4)


def compute_category_score(lost: Dict[str, Any], found: Dict[str, Any]) -> float:
    c1 = (lost.get("category") or "").strip()
    c2 = (found.get("category") or "").strip()
    if c1 and c1 == c2:
        return 1.0
    return RELATED_CATEGORIES.get(frozenset({c1, c2}), 0.0)


def compute_location_score(lost: Dict[str, Any], found: Dict[str, Any]) -> float:
    lat1, lon1 = lost.get("latitude"), lost.get("longitude")
    lat2, lon2 = found.get("latitude"), found.get("longitude")
    if lat1 is not None and lon1 is not None and lat2 is not None and lon2 is not None:
        dist_km = _haversine_km(float(lat1), float(lon1), float(lat2), float(lon2))
        return round(max(0.0, math.exp(-dist_km / 3.0)), 4)

    loc1 = (lost.get("location") or "").strip().lower()
    loc2 = (found.get("location") or "").strip().lower()
    if not loc1 or not loc2:
        return 0.0
    if loc1 == loc2:
        return 1.0
    return round(_jaccard(_tokens(loc1), _tokens(loc2)), 4)


def compute_date_score(lost: Dict[str, Any], found: Dict[str, Any]) -> float:
    try:
        t_lost = datetime.fromisoformat(str(lost["event_datetime"]).replace("Z", "+00:00"))
        t_found = datetime.fromisoformat(str(found["event_datetime"]).replace("Z", "+00:00"))
        # Strip tz for naive comparison if mixed
        t_lost = t_lost.replace(tzinfo=None)
        t_found = t_found.replace(tzinfo=None)
        diff_hours = (t_found - t_lost).total_seconds() / 3600.0
        # If found > 48 hours BEFORE lost, strongly penalize temporal impossibility
        if diff_hours < -48:
            return 0.05
        abs_days = abs(diff_hours) / 24.0
        return round(max(0.0, math.exp(-abs_days / 7.0)), 4)
    except Exception:
        return 0.3


def score_pair(
    lost: Dict[str, Any],
    found: Dict[str, Any],
    weights: MatchingWeights,
) -> Tuple[float, MatchScoreBreakdown, str]:
    w = weights.normalized()
    has_both_photos = bool(lost.get("image_url")) and bool(found.get("image_url"))

    visual_score = compute_visual_score(lost, found) if has_both_photos else 0.0
    breakdown = MatchScoreBreakdown(
        visual=visual_score,
        text=compute_text_score(lost, found),
        category=compute_category_score(lost, found),
        location=compute_location_score(lost, found),
        date=compute_date_score(lost, found),
    )

    if has_both_photos:
        confidence = (
            w.visual * breakdown.visual
            + w.text * breakdown.text
            + w.category * breakdown.category
            + w.location * breakdown.location
            + w.date * breakdown.date
        )
    else:
        # Re-normalize non-visual weights so reports without photos are not penalized or given fake visual scores
        non_visual_total = w.text + w.category + w.location + w.date
        if non_visual_total > 0:
            wt = w.text / non_visual_total
            wc = w.category / non_visual_total
            wl = w.location / non_visual_total
            wd = w.date / non_visual_total
        else:
            wt = wc = wl = wd = 0.25
        confidence = (
            wt * breakdown.text
            + wc * breakdown.category
            + wl * breakdown.location
            + wd * breakdown.date
        )

    confidence = round(max(0.0, min(1.0, confidence)), 4)

    lost_mode = (lost.get("ai_analysis") or {}).get("analysis_mode")
    found_mode = (found.get("ai_analysis") or {}).get("analysis_mode")
    scoring_mode = (
        "gemini_multimodal"
        if (gemini_service.is_available() and (lost_mode == "gemini" or found_mode == "gemini"))
        else "deterministic_fallback"
    )
    return confidence, breakdown, scoring_mode


def get_active_weights(repo: Any) -> MatchingWeights:
    stored = repo.get_config("matching_weights")
    if stored:
        try:
            return MatchingWeights(**stored).normalized()
        except Exception:
            pass
    settings = get_settings()
    return MatchingWeights(
        visual=settings.match_weight_visual,
        text=settings.match_weight_text,
        category=settings.match_weight_category,
        location=settings.match_weight_location,
        date=settings.match_weight_date,
    ).normalized()


def find_matches_for_item(
    repo: Any,
    item: Dict[str, Any],
    min_threshold: Optional[float] = None,
) -> List[Dict[str, Any]]:
    settings = get_settings()
    threshold = min_threshold if min_threshold is not None else settings.match_min_threshold
    weights = get_active_weights(repo)

    target_type = "found" if item["report_type"] == "lost" else "lost"
    all_items = repo.list_items()
    existing_matches = repo.list_matches()
    existing_by_pair = {
        (m["lost_item_id"], m["found_item_id"]): m for m in existing_matches
    }

    candidates = [
        other
        for other in all_items
        if other["report_type"] == target_type
        and other["status"] != "recovered"
        # Sample data ONLY matches sample data; never mix sample with real user reports
        and bool(other.get("is_sample", False)) == bool(item.get("is_sample", False))
    ]

    created_or_updated: List[Dict[str, Any]] = []
    for other in candidates:
        lost = item if item["report_type"] == "lost" else other
        found = other if item["report_type"] == "lost" else item

        confidence, breakdown, scoring_mode = score_pair(lost, found, weights)
        if confidence < threshold:
            continue

        pair_key = (lost["id"], found["id"])
        existing = existing_by_pair.get(pair_key)
        explanation = gemini_service.generate_match_explanation(lost, found, breakdown, confidence)
        now = utc_now_iso()

        if existing:
            existing["confidence_score"] = confidence
            existing["score_breakdown"] = breakdown.model_dump()
            existing["explanation"] = explanation
            existing["scoring_mode"] = scoring_mode
            existing["updated_at"] = now
            repo.save_match(existing)
            created_or_updated.append(existing)
        else:
            match_id = f"match_{lost['id'][:8]}_{found['id'][:8]}"
            match_doc = {
                "id": match_id,
                "lost_item_id": lost["id"],
                "found_item_id": found["id"],
                "confidence_score": confidence,
                "score_breakdown": breakdown.model_dump(),
                "explanation": explanation,
                "scoring_mode": scoring_mode,
                "status": "potential",
                "is_sample": bool(lost.get("is_sample", False)),
                "created_at": now,
                "updated_at": now,
            }
            repo.save_match(match_doc)
            created_or_updated.append(match_doc)

    created_or_updated.sort(key=lambda m: m["confidence_score"], reverse=True)
    return created_or_updated
