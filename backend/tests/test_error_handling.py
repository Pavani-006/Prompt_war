def test_unauthenticated_item_creation_rejected(client):
    res = client.post(
        "/api/items",
        data={
            "report_type": "lost",
            "item_name": "Keys",
            "category": "Keys",
            "description": "Silver house keys on blue lanyard.",
            "color": "Silver",
            "identifying_characteristics": "Blue lanyard",
            "location": "Library",
            "event_datetime": "2026-12-07T10:00",
            "contact_name": "Test",
            "contact_email": "test@example.com",
        },
    )
    assert res.status_code == 401


def test_found_item_requires_image_and_valid_file(client, user_headers):
    base_data = {
        "report_type": "found",
        "item_name": "Gold Watch",
        "category": "Jewelry & Watches",
        "description": "Found classic analog watch near science courtyard.",
        "color": "Gold",
        "identifying_characteristics": "Brown leather strap",
        "location": "Science Quad Courtyard",
        "event_datetime": "2026-12-07T10:00",
        "contact_name": "Finder",
        "contact_email": "finder@campus.edu",
    }

    # Missing image on found item -> 422
    r_missing = client.post("/api/items", data=base_data, headers=user_headers)
    assert r_missing.status_code == 422

    # Spoofed/corrupted PNG bytes -> 400
    r_bad_bytes = client.post(
        "/api/items",
        data=base_data,
        files={"image": ("fake.png", b"not-a-real-png-script", "image/png")},
        headers=user_headers,
    )
    assert r_bad_bytes.status_code == 400

    # Disallowed MIME type -> 400
    r_bad_mime = client.post(
        "/api/items",
        data=base_data,
        files={"image": ("doc.pdf", b"%PDF-1.4", "application/pdf")},
        headers=user_headers,
    )
    assert r_bad_mime.status_code == 400


def test_missing_resources_and_invalid_recovery_state(client, user_headers):
    assert client.get("/api/items/does_not_exist").status_code == 404
    assert client.get("/api/matches/does_not_exist").status_code == 404
    assert (
        client.post(
            "/api/matches/does_not_exist/request-recovery",
            json={"handoff_note": "test"},
            headers=user_headers,
        ).status_code
        == 404
    )
