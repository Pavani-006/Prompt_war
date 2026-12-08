from app.models.schemas import MatchingWeights
from app.services.matching_engine import find_matches_for_item, score_pair


def test_deterministic_weighted_scoring_and_breakdown():
    lost = {
        "id": "lost_1",
        "report_type": "lost",
        "item_name": "Silver MacBook Air M2",
        "category": "Electronics",
        "description": "13-inch silver MacBook Air in gray sleeve lost near library second floor.",
        "color": "Silver",
        "identifying_characteristics": "Small hexagonal sticker near trackpad",
        "location": "Main Library — 2nd Floor Study Hall",
        "event_datetime": "2026-12-07T14:00:00",
        "ai_analysis": {
            "item_type": "Laptop",
            "primary_colors": ["silver"],
            "visible_characteristics": ["hexagonal sticker", "gray sleeve"],
            "analysis_mode": "heuristic_fallback",
        },
        "is_sample": False,
        "status": "open",
    }
    found_match = {
        "id": "found_1",
        "report_type": "found",
        "item_name": "Silver MacBook Laptop in Gray Sleeve",
        "category": "Electronics",
        "description": "Found silver Apple MacBook laptop inside gray fabric sleeve on 2nd floor.",
        "color": "Silver",
        "identifying_characteristics": "Hexagonal sticker on palm rest",
        "location": "Main Library — 2nd Floor Study Hall",
        "event_datetime": "2026-12-07T15:30:00",
        "ai_analysis": {
            "item_type": "Laptop",
            "primary_colors": ["silver"],
            "visible_characteristics": ["hexagonal sticker", "gray sleeve"],
            "analysis_mode": "heuristic_fallback",
        },
        "is_sample": False,
        "status": "open",
    }
    found_unrelated = {
        "id": "found_2",
        "report_type": "found",
        "item_name": "Red Umbrella",
        "category": "Clothing & Accessories",
        "description": "Bright red compact folding umbrella found outside parking lot.",
        "color": "Red",
        "identifying_characteristics": "Wooden curved handle",
        "location": "Parking Lot C",
        "event_datetime": "2026-11-10T09:00:00",
        "ai_analysis": {
            "item_type": "Umbrella",
            "primary_colors": ["red"],
            "visible_characteristics": ["wooden handle"],
            "analysis_mode": "heuristic_fallback",
        },
        "is_sample": False,
        "status": "open",
    }

    weights = MatchingWeights()
    score_no_photo, bd_no_photo, mode_a = score_pair(lost, found_match, weights)
    score_no_photo_repeat, _, _ = score_pair(lost, found_match, weights)
    score_b, _, _ = score_pair(lost, found_unrelated, weights)

    # Reproducible & non-random; missing photo excludes Visual (0.0) and re-normalizes other weights
    assert score_no_photo == score_no_photo_repeat
    assert mode_a == "deterministic_fallback"
    assert bd_no_photo.visual == 0.0
    assert score_no_photo > 0.65
    assert score_b < 0.25
    assert bd_no_photo.category == 1.0
    assert bd_no_photo.location == 1.0

    # When both lost and found have photos, Visual score is computed
    lost_with_photo = {**lost, "image_url": "/api/uploads/lost.png"}
    found_with_photo = {**found_match, "image_url": "/api/uploads/found.png"}
    score_with_photo, bd_with_photo, _ = score_pair(lost_with_photo, found_with_photo, weights)
    assert bd_with_photo.visual > 0.5
    assert score_with_photo > 0.65


def test_sample_items_never_match_real_items(test_env):
    real_lost = {
        "id": "real_lost_1",
        "report_type": "lost",
        "item_name": "Sony WH-1000XM5 Wireless Headphones",
        "category": "Electronics",
        "description": "Matte black over-ear wireless headphones inside charcoal case.",
        "color": "Matte Black",
        "identifying_characteristics": "Blue silicone cable tie",
        "location": "Main Library — 2nd Floor Study Hall",
        "event_datetime": "2026-12-06T16:30:00",
        "reporter_uid": "u1",
        "reporter_name": "U1",
        "created_at": "2026-12-06T17:00:00Z",
        "updated_at": "2026-12-06T17:00:00Z",
        "is_sample": False,
        "status": "open",
    }
    sample_found = {
        **real_lost,
        "id": "sample_found_1",
        "report_type": "found",
        "is_sample": True,
    }
    test_env.save_item(real_lost)
    test_env.save_item(sample_found)

    matches = find_matches_for_item(test_env, real_lost)
    assert matches == []


def test_admin_weight_normalization(client, admin_headers):
    res = client.put(
        "/api/admin/weights",
        json={"visual": 2, "text": 2, "category": 1, "location": 0, "date": 0},
        headers=admin_headers,
    )
    # Validation enforces <= 1.0 per weight; send valid values and verify sum == 1.0
    assert res.status_code == 422

    res2 = client.put(
        "/api/admin/weights",
        json={"visual": 0.8, "text": 0.8, "category": 0.4, "location": 0.0, "date": 0.0},
        headers=admin_headers,
    )
    assert res2.status_code == 200
    w = res2.json()["weights"]
    assert round(sum(w.values()), 3) == 1.0
    assert w["visual"] == 0.4
