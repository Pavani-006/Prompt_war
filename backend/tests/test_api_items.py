from tests.conftest import make_png_bytes


def test_health_endpoints(client):
    r1 = client.get("/health")
    r2 = client.get("/api/health")
    assert r1.status_code == 200
    assert r2.status_code == 200
    data = r2.json()
    assert data["status"] == "ok"
    assert data["app"] == "Findora AI"
    assert set(data["services"].keys()) == {"auth", "database", "storage", "ai"}


def test_create_lost_and_found_with_privacy_and_idempotency(client, user_headers, finder_headers):
    lost_data = {
        "report_type": "lost",
        "item_name": "Blue HydroFlask Water Bottle",
        "category": "Other",
        "description": "32oz navy blue insulated water bottle with matte finish and rubber boot.",
        "color": "Navy Blue",
        "identifying_characteristics": "Mountain trail sticker on side",
        "private_identifying_details": "Engraved initials K.M. on the bottom cap",
        "location": "Sports Complex & Gym",
        "event_datetime": "2026-12-07T10:00",
        "contact_name": "Owner One",
        "contact_email": "owner@campus.edu",
        "idempotency_key": "idem-lost-bottle-1",
    }
    r_lost = client.post("/api/items", data=lost_data, headers=user_headers)
    assert r_lost.status_code == 201
    lost_item = r_lost.json()["item"]
    assert lost_item["owner_private_details"] == "Engraved initials K.M. on the bottom cap"

    # Duplicate submission with same idempotency_key should not create a second item
    r_dup = client.post("/api/items", data=lost_data, headers=user_headers)
    assert r_dup.status_code == 201
    assert r_dup.json()["duplicate_prevented"] is True
    assert r_dup.json()["item"]["id"] == lost_item["id"]

    # Other viewer should NOT see private details or raw email
    r_public = client.get(f"/api/items/{lost_item['id']}", headers=finder_headers)
    assert r_public.status_code == 200
    pub_item = r_public.json()["item"]
    assert pub_item["owner_private_details"] is None
    assert "owner@campus.edu" not in pub_item["masked_contact"]

    # Finder submits matching found item with PNG image
    png = make_png_bytes((20, 45, 110))
    found_data = {
        "report_type": "found",
        "item_name": "Navy Blue Insulated Bottle",
        "category": "Other",
        "description": "Found navy blue HydroFlask style bottle near gym lockers with sticker.",
        "color": "Navy Blue",
        "identifying_characteristics": "Mountain sticker on side, black rubber base",
        "private_identifying_details": "Bottom has engraved letters K.M.",
        "location": "Sports Complex & Gym",
        "event_datetime": "2026-12-07T11:30",
        "contact_name": "Finder Two",
        "contact_email": "finder@campus.edu",
        "idempotency_key": "idem-found-bottle-1",
    }
    r_found = client.post(
        "/api/items",
        data=found_data,
        files={"image": ("bottle.png", png, "image/png")},
        headers=finder_headers,
    )
    assert r_found.status_code == 201
    assert r_found.json()["matches_found"] >= 1
    assert r_found.json()["item"]["image_url"].startswith("/api/uploads/")

    # Image URL should be downloadable
    img_res = client.get(r_found.json()["item"]["image_url"])
    assert img_res.status_code == 200
    assert img_res.headers["content-type"].startswith("image/")


def test_browse_filters_and_sample_separation(client, user_headers):
    r_all = client.get("/api/items?include_sample=true")
    assert r_all.status_code == 200
    assert any(i["is_sample"] is True for i in r_all.json()["items"])

    r_real_only = client.get("/api/items?include_sample=false")
    assert r_real_only.status_code == 200
    assert all(i["is_sample"] is False for i in r_real_only.json()["items"])


def test_production_spa_root_serves_built_dist(client):
    res = client.get("/")
    assert res.status_code == 200
    assert "Findora AI" in res.text
