from tests.conftest import make_png_bytes


def _create_pair(client, user_headers, finder_headers):
    r_lost = client.post(
        "/api/items",
        data={
            "report_type": "lost",
            "item_name": "Black Leather Backpack",
            "category": "Bags & Backpacks",
            "description": "Black leather commuter backpack with padded laptop compartment.",
            "color": "Black",
            "identifying_characteristics": "Brass zipper pull and small enamel pin",
            "private_identifying_details": "Inside front pocket has red flash drive labeled THESIS",
            "location": "Engineering Block B — Lab Corridor",
            "event_datetime": "2026-12-07T09:00",
            "contact_name": "Owner One",
            "contact_email": "owner@campus.edu",
        },
        headers=user_headers,
    )
    assert r_lost.status_code == 201
    lost_id = r_lost.json()["item"]["id"]

    r_found = client.post(
        "/api/items",
        data={
            "report_type": "found",
            "item_name": "Black Leather Backpack with Pin",
            "category": "Bags & Backpacks",
            "description": "Found black leather backpack in Engineering Block B hallway.",
            "color": "Black",
            "identifying_characteristics": "Brass zipper and small enamel pin on flap",
            "private_identifying_details": "Red USB flash drive labeled THESIS inside front pocket",
            "location": "Engineering Block B — Lab Corridor",
            "event_datetime": "2026-12-07T10:15",
            "contact_name": "Finder Two",
            "contact_email": "finder@campus.edu",
        },
        files={"image": ("bag.png", make_png_bytes((20, 20, 20)), "image/png")},
        headers=finder_headers,
    )
    assert r_found.status_code == 201

    matches_res = client.get("/api/matches?include_sample=false", headers=user_headers)
    assert matches_res.status_code == 200
    real_matches = matches_res.json()["matches"]
    assert len(real_matches) == 1
    return lost_id, real_matches[0]["id"]


def test_full_agentic_verification_admin_and_recovery_flow(
    client, user_headers, finder_headers, admin_headers
):
    lost_id, match_id = _create_pair(client, user_headers, finder_headers)

    # Both parties should have match notifications
    notifs = client.get("/api/notifications", headers=user_headers).json()
    assert notifs["unread_count"] >= 1
    assert any(n["type"] == "potential_match" for n in notifs["notifications"])

    # Fetch verification questions and ensure secret answer is NOT leaked
    ver_res = client.get(f"/api/verification/{match_id}", headers=user_headers)
    assert ver_res.status_code == 200
    verification = ver_res.json()["verification"]
    assert "expected_facts" not in verification
    assert "private_reference_summary" not in verification
    questions = verification["questions"]
    assert len(questions) >= 2
    for q in questions:
        assert "thesis" not in q["prompt"].lower()

    # Submit partially matching / uncertain answers so Admin Review is triggered
    uncertain_res = client.post(
        f"/api/verification/{match_id}/submit",
        json={
            "answers": [
                {"question_id": questions[0]["id"], "answer": "There is a red flash drive inside"},
                {"question_id": questions[1]["id"], "answer": "Engineering Block B"},
                {"question_id": questions[2]["id"], "answer": "Black leather bag"},
            ],
            "claimant_note": "I think it had my drive in the front pouch.",
        },
        headers=user_headers,
    )
    assert uncertain_res.status_code == 200
    ver_after = uncertain_res.json()["verification"]
    assert ver_after["status"] in {"flagged_for_admin_review", "approved"}

    if ver_after["status"] == "flagged_for_admin_review":
        # Standard user cannot access admin endpoint
        assert client.get("/api/admin/overview", headers=user_headers).status_code == 403

        admin_ov = client.get("/api/admin/overview", headers=admin_headers).json()
        assert any(c["id"] == ver_after["id"] for c in admin_ov["flagged_cases"])

        dec_res = client.post(
            f"/api/admin/verifications/{ver_after['id']}/decision",
            json={"decision": "approve", "admin_notes": "Claimant correctly identified red USB drive."},
            headers=admin_headers,
        )
        assert dec_res.status_code == 200
        assert dec_res.json()["match"]["status"] == "verified_pending_recovery"
        assert dec_res.json()["verification"]["evaluation_summary"].startswith(
            "Approved by admin after review."
        )
        assert "Flagged for Admin Review" not in dec_res.json()["verification"]["evaluation_summary"]

        # Claimant received admin approval notification and step 5 is completed
        claimant_notifs = client.get("/api/notifications", headers=user_headers).json()["notifications"]
        assert any(
            n["type"] == "verification_result" and "Approved" in n["title"]
            for n in claimant_notifs
        )
        lost_mid = client.get(f"/api/items/{lost_id}", headers=user_headers).json()["item"]
        mid_stages = {s["stage"]: s for s in lost_mid["workflow_stages"]}
        assert mid_stages["user_notification"]["status"] == "completed"
        assert "admin approve decision" in mid_stages["user_notification"]["note"].lower()

    # Request recovery and confirm recovery
    req_rec = client.post(
        f"/api/matches/{match_id}/request-recovery",
        json={"handoff_note": "Meeting at campus desk at 4pm."},
        headers=user_headers,
    )
    assert req_rec.status_code == 200

    conf_rec = client.post(
        f"/api/matches/{match_id}/confirm-recovery",
        json={"confirmation_note": "Returned in person."},
        headers=finder_headers,
    )
    assert conf_rec.status_code == 200
    confirmed_match = conf_rec.json()["match"]
    assert confirmed_match["status"] == "recovered"
    assert confirmed_match["recovery_confirmed_by_name"] == "Finder Two"
    assert confirmed_match["recovery_confirmed_at"]
    assert confirmed_match["recovery_confirmation_note"] == "Returned in person."

    # Verify workflow stage 7 completed
    item_detail = client.get(f"/api/items/{lost_id}", headers=user_headers).json()["item"]
    assert item_detail["status"] == "recovered"
    stage_map = {s["stage"]: s["status"] for s in item_detail["workflow_stages"]}
    assert stage_map["recovery_confirmation"] == "completed"
