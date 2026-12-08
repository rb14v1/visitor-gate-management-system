import os
import secrets
import pytest
from fastapi.testclient import TestClient

os.environ["MONGODB_DB"] = "visitor_gate_test_db"
os.environ.setdefault("JWT_SECRET", secrets.token_urlsafe(32))
ADMIN_PASSWORD = os.environ.setdefault("SEED_ADMIN_PASSWORD", secrets.token_urlsafe(16))
GUARD_PASSWORD = os.environ.setdefault("SEED_GUARD_PASSWORD", secrets.token_urlsafe(16))

from app.config import settings
settings.mongodb_db = "visitor_gate_test_db"

from app.database import close_client, get_db
from app.main import app


@pytest.fixture(scope="module")
def client():
    db = get_db()
    for coll in ("users", "visitors", "gate_passes", "gate_logs"):
        db[coll].drop()
    with TestClient(app) as test_client:
        yield test_client
    db = get_db()
    for coll in ("users", "visitors", "gate_passes", "gate_logs"):
        db[coll].drop()
    close_client()


def login_token(client: TestClient, email: str, password: str) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_health_and_seeded_dashboard(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    token = login_token(client, "admin@gateflow.io", ADMIN_PASSWORD)
    summary = client.get("/api/dashboard/summary", headers={"Authorization": f"Bearer {token}"})
    assert summary.status_code == 200
    data = summary.json()
    assert data["metrics"]["inside_now"] >= 2
    assert data["metrics"]["overstay_count"] >= 1
    assert data["metrics"]["blacklisted_count"] >= 1


def test_kiosk_register_approve_checkin_checkout_flow(client: TestClient):
    hosts_res = client.get("/api/kiosk/hosts")
    assert hosts_res.status_code == 200
    hosts = hosts_res.json()
    assert len(hosts) >= 3
    priya = next(h for h in hosts if "Priya" in h["name"])

    kiosk_res = client.post(
        "/api/kiosk/check-in",
        json={
            "full_name": "Neha Sharma",
            "phone": "+15558899001",
            "email": "neha@partner.io",
            "company": "Partner Labs",
            "id_type": "Passport",
            "id_number": "P-99881",
            "vehicle_number": "MH-12-AB-99",
            "host_id": priya["id"],
            "gate_name": "Main Gate A",
            "purpose": "Vendor security audit",
            "category": "Business",
            "belongings": "Laptop",
        },
    )
    assert kiosk_res.status_code == 201, kiosk_res.text
    created_pass = kiosk_res.json()
    assert created_pass["status"] == "pending_approval"
    pass_id = created_pass["id"]
    pass_code = created_pass["pass_code"]

    guard_token = login_token(client, "guard@gateflow.io", GUARD_PASSWORD)
    headers = {"Authorization": f"Bearer {guard_token}"}

    lookup = client.get(f"/api/passes/lookup?q={pass_code}", headers=headers)
    assert lookup.status_code == 200
    assert len(lookup.json()) == 1

    approve = client.post(f"/api/passes/{pass_id}/approve", json={"reason": "ID verified"}, headers=headers)
    assert approve.status_code == 200
    assert approve.json()["status"] == "approved"

    checkin = client.post(
        f"/api/passes/{pass_id}/check-in",
        json={"gate_name": "Main Gate A", "badge_number": "B-777"},
        headers=headers,
    )
    assert checkin.status_code == 200
    assert checkin.json()["status"] == "checked_in"
    assert checkin.json()["badge_number"] == "B-777"

    checkout = client.post(
        f"/api/passes/{pass_id}/check-out",
        json={"gate_name": "Main Gate A", "notes": "Badge returned"},
        headers=headers,
    )
    assert checkout.status_code == 200
    assert checkout.json()["status"] == "checked_out"


def test_watchlist_blocks_blacklisted_visitor(client: TestClient):
    guard_token = login_token(client, "guard@gateflow.io", GUARD_PASSWORD)
    headers = {"Authorization": f"Bearer {guard_token}"}
    hosts = client.get("/api/hosts", headers=headers).json()

    blocked = client.post(
        "/api/passes",
        json={
            "full_name": "Victor Slade",
            "phone": "+15552014499",
            "host_id": hosts[0]["id"],
            "purpose": "Attempted entry",
            "category": "Business",
        },
        headers=headers,
    )
    assert blocked.status_code == 403
    assert "watchlist" in blocked.json()["detail"].lower()
