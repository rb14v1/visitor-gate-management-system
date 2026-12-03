import re
import secrets
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pymongo import DESCENDING
from pymongo.database import Database

from app.auth import get_current_user, require_roles
from app.database import get_db, parse_object_id, serialize_doc, utcnow
from app.schemas import (
    GateCheckInRequest,
    GateCheckOutRequest,
    GatePassCreate,
    GatePassDecision,
)
from app.services import (
    create_gate_pass_record,
    log_gate_event,
    resolve_host,
    upsert_visitor_and_check_watchlist,
)

router = APIRouter(prefix="/api/passes", tags=["gate-passes"])


def _can_approve_or_reject(current_user: dict[str, Any], pass_doc: dict[str, Any]) -> bool:
    if current_user["role"] in ("admin", "security"):
        return True
    return current_user["role"] == "host" and pass_doc.get("host_id") == current_user["id"]


@router.get("")
def list_passes(
    status_filter: str | None = Query(default=None, alias="status"),
    category: str | None = Query(default=None),
    gate: str | None = Query(default=None),
    search: str | None = Query(default=None),
    only_mine: bool = Query(default=False),
    limit: int = Query(default=100, ge=1, le=300),
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    query: dict[str, Any] = {}
    if status_filter and status_filter != "all":
        query["status"] = status_filter
    if category and category != "all":
        query["category"] = category
    if gate and gate != "all":
        query["gate_name"] = gate
    if only_mine or current_user["role"] == "host":
        if only_mine:
            query["host_id"] = current_user["id"]
    if search and search.strip():
        escaped = re.escape(search.strip())
        regex = {"$regex": escaped, "$options": "i"}
        query["$or"] = [
            {"pass_code": regex},
            {"visitor_snapshot.full_name": regex},
            {"visitor_snapshot.phone": regex},
            {"visitor_snapshot.company": regex},
            {"visitor_snapshot.vehicle_number": regex},
            {"host_name": regex},
            {"badge_number": regex},
        ]

    cursor = db.gate_passes.find(query).sort("created_at", DESCENDING).limit(limit)
    return [serialize_doc(doc) for doc in cursor]


@router.get("/lookup")
def lookup_pass(
    q: str = Query(..., min_length=2, max_length=100),
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    term = q.strip()
    exact = db.gate_passes.find_one(
        {"$or": [{"pass_code": term.upper()}, {"qr_token": term}]}
    )
    if exact:
        return [serialize_doc(exact)]

    escaped = re.escape(term)
    regex = {"$regex": escaped, "$options": "i"}
    cursor = (
        db.gate_passes.find(
            {
                "$or": [
                    {"pass_code": regex},
                    {"visitor_snapshot.full_name": regex},
                    {"visitor_snapshot.phone": regex},
                    {"badge_number": regex},
                ]
            }
        )
        .sort("created_at", DESCENDING)
        .limit(12)
    )
    return [serialize_doc(doc) for doc in cursor]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_pass(
    payload: GatePassCreate,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if payload.immediate_check_in and current_user["role"] not in ("admin", "security"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Gate Security or Admin can perform immediate gate check-in.",
        )

    visitor = upsert_visitor_and_check_watchlist(
        db,
        full_name=payload.full_name,
        phone=payload.phone,
        email=payload.email,
        company=payload.company,
        id_type=payload.id_type,
        id_number=payload.id_number,
        vehicle_number=payload.vehicle_number,
    )
    host = resolve_host(db, payload.host_id)

    initial_status = "approved"
    if current_user["role"] == "host" and str(host["_id"]) != current_user["id"]:
        initial_status = "pending_approval"

    return create_gate_pass_record(
        db,
        visitor=visitor,
        host=host,
        gate_name=payload.gate_name,
        purpose=payload.purpose,
        category=payload.category,
        expected_at=payload.expected_at,
        valid_hours=payload.valid_hours,
        belongings=payload.belongings,
        notes=payload.notes,
        initial_status=initial_status,
        actor=current_user,
        immediate_check_in=payload.immediate_check_in,
        badge_number=payload.badge_number,
    )


@router.get("/{pass_id}")
def get_pass_detail(
    pass_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    oid = parse_object_id(pass_id)
    if oid is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gate pass not found.")
    pass_doc = db.gate_passes.find_one({"_id": oid})
    if not pass_doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gate pass not found.")
    logs = [
        serialize_doc(log)
        for log in db.gate_logs.find({"pass_id": str(oid)}).sort("timestamp", DESCENDING)
    ]
    return {"pass": serialize_doc(pass_doc), "logs": logs}


@router.post("/{pass_id}/approve")
def approve_pass(
    pass_id: str,
    payload: GatePassDecision | None = None,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    oid = parse_object_id(pass_id)
    if oid is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gate pass not found.")
    pass_doc = db.gate_passes.find_one({"_id": oid})
    if not pass_doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gate pass not found.")
    if not _can_approve_or_reject(current_user, pass_doc):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not permitted to approve this pass.")
    if pass_doc["status"] != "pending_approval":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot approve pass in '{pass_doc['status']}' state.",
        )

    now = utcnow()
    db.gate_passes.update_one(
        {"_id": oid},
        {
            "$set": {
                "status": "approved",
                "approved_by": current_user["name"],
                "updated_at": now,
            }
        },
    )
    note_text = f" Note: {payload.reason.strip()}" if payload and payload.reason.strip() else ""
    log_gate_event(
        db,
        action="approved",
        visitor_name=pass_doc["visitor_snapshot"]["full_name"],
        gate_name=pass_doc["gate_name"],
        details=f"Pass approved for entry.{note_text}",
        actor=current_user,
        pass_id=oid,
        pass_code=pass_doc["pass_code"],
    )
    updated = db.gate_passes.find_one({"_id": oid})
    return serialize_doc(updated)


@router.post("/{pass_id}/reject")
def reject_pass(
    pass_id: str,
    payload: GatePassDecision | None = None,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    oid = parse_object_id(pass_id)
    if oid is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gate pass not found.")
    pass_doc = db.gate_passes.find_one({"_id": oid})
    if not pass_doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gate pass not found.")
    if not _can_approve_or_reject(current_user, pass_doc):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not permitted to reject this pass.")
    if pass_doc["status"] not in ("pending_approval", "approved"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot reject pass in '{pass_doc['status']}' state.",
        )

    reason = payload.reason.strip() if payload and payload.reason else "Entry request declined."
    now = utcnow()
    db.gate_passes.update_one(
        {"_id": oid},
        {"$set": {"status": "rejected", "notes": reason, "updated_at": now}},
    )
    log_gate_event(
        db,
        action="rejected",
        visitor_name=pass_doc["visitor_snapshot"]["full_name"],
        gate_name=pass_doc["gate_name"],
        details=f"Pass rejected: {reason}",
        actor=current_user,
        pass_id=oid,
        pass_code=pass_doc["pass_code"],
    )
    updated = db.gate_passes.find_one({"_id": oid})
    return serialize_doc(updated)


@router.post("/{pass_id}/cancel")
def cancel_pass(
    pass_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    oid = parse_object_id(pass_id)
    if oid is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gate pass not found.")
    pass_doc = db.gate_passes.find_one({"_id": oid})
    if not pass_doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gate pass not found.")
    if not _can_approve_or_reject(current_user, pass_doc):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not permitted to cancel this pass.")
    if pass_doc["status"] in ("checked_in", "checked_out"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot cancel a pass that has already checked in.",
        )

    now = utcnow()
    db.gate_passes.update_one(
        {"_id": oid},
        {"$set": {"status": "cancelled", "updated_at": now}},
    )
    log_gate_event(
        db,
        action="cancelled",
        visitor_name=pass_doc["visitor_snapshot"]["full_name"],
        gate_name=pass_doc["gate_name"],
        details="Pass cancelled.",
        actor=current_user,
        pass_id=oid,
        pass_code=pass_doc["pass_code"],
    )
    updated = db.gate_passes.find_one({"_id": oid})
    return serialize_doc(updated)


@router.post("/{pass_id}/check-in")
def check_in_pass(
    pass_id: str,
    payload: GateCheckInRequest,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_roles("admin", "security")),
):
    oid = parse_object_id(pass_id)
    if oid is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gate pass not found.")
    pass_doc = db.gate_passes.find_one({"_id": oid})
    if not pass_doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gate pass not found.")
    if pass_doc["status"] not in ("approved", "pending_approval"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot check in pass in '{pass_doc['status']}' state.",
        )

    visitor_oid = parse_object_id(pass_doc["visitor_id"])
    if visitor_oid:
        visitor = db.visitors.find_one({"_id": visitor_oid})
        if visitor and visitor.get("is_blacklisted"):
            reason = visitor.get("blacklist_reason") or "Watchlist alert"
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Check-in blocked! Visitor is blacklisted: {reason}",
            )

    now = utcnow()
    badge = payload.badge_number.strip() or f"B-{secrets.randbelow(900) + 100}"
    gate_name = payload.gate_name.strip() or pass_doc["gate_name"]
    snapshot = dict(pass_doc["visitor_snapshot"])
    if payload.id_type:
        snapshot["id_type"] = payload.id_type
    if payload.id_number is not None:
        snapshot["id_number"] = payload.id_number.strip()
    if payload.vehicle_number is not None:
        snapshot["vehicle_number"] = payload.vehicle_number.strip().upper()

    update_fields: dict[str, Any] = {
        "status": "checked_in",
        "check_in_at": now,
        "gate_name": gate_name,
        "badge_number": badge,
        "checked_in_by": current_user["name"],
        "visitor_snapshot": snapshot,
        "updated_at": now,
    }
    if not pass_doc.get("approved_by"):
        update_fields["approved_by"] = current_user["name"]
    if payload.belongings is not None:
        update_fields["belongings"] = payload.belongings.strip()
    if payload.notes is not None:
        update_fields["notes"] = payload.notes.strip()

    db.gate_passes.update_one({"_id": oid}, {"$set": update_fields})
    if visitor_oid:
        db.visitors.update_one(
            {"_id": visitor_oid},
            {
                "$inc": {"visit_count": 1},
                "$set": {
                    "last_visit_at": now,
                    "id_type": snapshot.get("id_type", "National ID"),
                    "id_number": snapshot.get("id_number", ""),
                    "vehicle_number": snapshot.get("vehicle_number", ""),
                },
            },
        )

    log_gate_event(
        db,
        action="checked_in",
        visitor_name=snapshot["full_name"],
        gate_name=gate_name,
        details=f"Visitor checked in at {gate_name}. Issued badge {badge}.",
        actor=current_user,
        pass_id=oid,
        pass_code=pass_doc["pass_code"],
    )
    updated = db.gate_passes.find_one({"_id": oid})
    return serialize_doc(updated)


@router.post("/{pass_id}/check-out")
def check_out_pass(
    pass_id: str,
    payload: GateCheckOutRequest,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_roles("admin", "security")),
):
    oid = parse_object_id(pass_id)
    if oid is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gate pass not found.")
    pass_doc = db.gate_passes.find_one({"_id": oid})
    if not pass_doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gate pass not found.")
    if pass_doc["status"] != "checked_in":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Only checked-in passes can check out (current: '{pass_doc['status']}').",
        )

    now = utcnow()
    gate_name = payload.gate_name.strip() or pass_doc["gate_name"]
    updates: dict[str, Any] = {
        "status": "checked_out",
        "check_out_at": now,
        "checked_out_by": current_user["name"],
        "updated_at": now,
    }
    if payload.notes is not None and payload.notes.strip():
        updates["notes"] = payload.notes.strip()

    db.gate_passes.update_one({"_id": oid}, {"$set": updates})
    log_gate_event(
        db,
        action="checked_out",
        visitor_name=pass_doc["visitor_snapshot"]["full_name"],
        gate_name=gate_name,
        details=f"Badge {pass_doc.get('badge_number') or 'N/A'} returned. Checked out via {gate_name}.",
        actor=current_user,
        pass_id=oid,
        pass_code=pass_doc["pass_code"],
    )
    updated = db.gate_passes.find_one({"_id": oid})
    return serialize_doc(updated)
