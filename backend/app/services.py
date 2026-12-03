import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

from bson import ObjectId
from fastapi import HTTPException, status
from pymongo.database import Database

from app.database import parse_object_id, serialize_doc, utcnow


def normalize_phone(phone: str) -> str:
    return "".join(ch for ch in phone.strip() if ch.isdigit() or ch == "+")


def generate_pass_code(db: Database) -> str:
    date_part = utcnow().strftime("%Y%m%d")
    for _ in range(10):
        suffix = secrets.token_hex(2).upper()
        code = f"VG-{date_part}-{suffix}"
        if not db.gate_passes.find_one({"pass_code": code}, {"_id": 1}):
            return code
    return f"VG-{date_part}-{secrets.token_hex(3).upper()}"


def log_gate_event(
    db: Database,
    *,
    action: str,
    visitor_name: str,
    gate_name: str,
    details: str,
    actor: dict[str, Any] | None = None,
    pass_id: ObjectId | str | None = None,
    pass_code: str = "",
) -> None:
    doc = {
        "pass_id": str(pass_id) if pass_id else "",
        "pass_code": pass_code,
        "visitor_name": visitor_name,
        "action": action,
        "gate_name": gate_name,
        "actor_id": actor["id"] if actor else "kiosk",
        "actor_name": actor["name"] if actor else "Self-Service Kiosk",
        "actor_role": actor["role"] if actor else "visitor",
        "details": details,
        "timestamp": utcnow(),
    }
    db.gate_logs.insert_one(doc)


def upsert_visitor_and_check_watchlist(
    db: Database,
    *,
    full_name: str,
    phone: str,
    email: str = "",
    company: str = "",
    id_type: str = "National ID",
    id_number: str = "",
    vehicle_number: str = "",
) -> dict[str, Any]:
    norm_phone = normalize_phone(phone)
    if len(norm_phone) < 5:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please provide a valid phone number.",
        )

    existing = db.visitors.find_one({"phone": norm_phone})
    now = utcnow()
    if existing:
        if existing.get("is_blacklisted"):
            reason = existing.get("blacklist_reason") or "Flagged on gate watchlist."
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Visitor is on the gate watchlist and cannot be issued a pass: {reason}",
            )
        updates: dict[str, Any] = {"updated_at": now}
        if full_name:
            updates["full_name"] = full_name.strip()
        if email:
            updates["email"] = email.strip()
        if company:
            updates["company"] = company.strip()
        if id_type:
            updates["id_type"] = id_type
        if id_number:
            updates["id_number"] = id_number.strip()
        if vehicle_number:
            updates["vehicle_number"] = vehicle_number.strip().upper()
        db.visitors.update_one({"_id": existing["_id"]}, {"$set": updates})
        updated = db.visitors.find_one({"_id": existing["_id"]})
        assert updated is not None
        return updated

    new_visitor = {
        "full_name": full_name.strip(),
        "phone": norm_phone,
        "email": email.strip(),
        "company": company.strip() or "Independent",
        "id_type": id_type,
        "id_number": id_number.strip(),
        "vehicle_number": vehicle_number.strip().upper(),
        "is_blacklisted": False,
        "blacklist_reason": "",
        "visit_count": 0,
        "last_visit_at": None,
        "created_at": now,
        "updated_at": now,
    }
    res = db.visitors.insert_one(new_visitor)
    new_visitor["_id"] = res.inserted_id
    return new_visitor


def resolve_host(db: Database, host_id: str) -> dict[str, Any]:
    oid = parse_object_id(host_id)
    if oid is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected host was not found.")
    host = db.users.find_one({"_id": oid, "is_active": True})
    if not host:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected host is inactive or missing.")
    return host


def create_gate_pass_record(
    db: Database,
    *,
    visitor: dict[str, Any],
    host: dict[str, Any],
    gate_name: str,
    purpose: str,
    category: str,
    expected_at: datetime | None,
    valid_hours: int,
    belongings: str,
    notes: str,
    initial_status: str,
    actor: dict[str, Any] | None = None,
    immediate_check_in: bool = False,
    badge_number: str = "",
) -> dict[str, Any]:
    now = utcnow()
    exp = expected_at or now
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    valid_until = exp + timedelta(hours=valid_hours)
    pass_code = generate_pass_code(db)

    status_value = "checked_in" if immediate_check_in else initial_status
    check_in_at = now if immediate_check_in else None
    assigned_badge = badge_number.strip() or (f"B-{secrets.randbelow(900) + 100}" if immediate_check_in else "")

    pass_doc = {
        "pass_code": pass_code,
        "qr_token": secrets.token_urlsafe(16),
        "visitor_id": str(visitor["_id"]),
        "visitor_snapshot": {
            "full_name": visitor["full_name"],
            "phone": visitor["phone"],
            "email": visitor.get("email", ""),
            "company": visitor.get("company", ""),
            "id_type": visitor.get("id_type", "National ID"),
            "id_number": visitor.get("id_number", ""),
            "vehicle_number": visitor.get("vehicle_number", ""),
        },
        "host_id": str(host["_id"]),
        "host_name": host["name"],
        "host_department": host.get("department", "General"),
        "host_phone": host.get("phone", ""),
        "gate_name": gate_name.strip() or "Main Gate A",
        "purpose": purpose.strip(),
        "category": category,
        "status": status_value,
        "expected_at": exp,
        "valid_until": valid_until,
        "check_in_at": check_in_at,
        "check_out_at": None,
        "badge_number": assigned_badge,
        "belongings": belongings.strip(),
        "notes": notes.strip(),
        "approved_by": actor["name"] if (actor and status_value in ("approved", "checked_in")) else "",
        "checked_in_by": actor["name"] if (actor and immediate_check_in) else "",
        "checked_out_by": "",
        "created_by": actor["name"] if actor else "Self-Service Kiosk",
        "created_at": now,
        "updated_at": now,
    }
    res = db.gate_passes.insert_one(pass_doc)
    pass_doc["_id"] = res.inserted_id

    if immediate_check_in:
        db.visitors.update_one(
            {"_id": visitor["_id"]},
            {"$inc": {"visit_count": 1}, "$set": {"last_visit_at": now}},
        )
        log_gate_event(
            db,
            action="checked_in",
            visitor_name=visitor["full_name"],
            gate_name=pass_doc["gate_name"],
            details=f"Walk-in registered and checked in immediately (Badge {assigned_badge}).",
            actor=actor,
            pass_id=res.inserted_id,
            pass_code=pass_code,
        )
    else:
        log_gate_event(
            db,
            action="created",
            visitor_name=visitor["full_name"],
            gate_name=pass_doc["gate_name"],
            details=f"Pass created with status '{status_value}' for {category} visit to {host['name']}.",
            actor=actor,
            pass_id=res.inserted_id,
            pass_code=pass_code,
        )

    serialized = serialize_doc(pass_doc)
    assert serialized is not None
    return serialized
