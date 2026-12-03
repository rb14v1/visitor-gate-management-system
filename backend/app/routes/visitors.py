import re
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pymongo import DESCENDING
from pymongo.database import Database

from app.auth import get_current_user, require_roles
from app.database import get_db, parse_object_id, serialize_doc, utcnow
from app.schemas import BlacklistToggle, VisitorCreate
from app.services import log_gate_event, upsert_visitor_and_check_watchlist

router = APIRouter(prefix="/api/visitors", tags=["visitors"])


@router.get("")
def list_visitors(
    search: str | None = Query(default=None),
    blacklisted: bool | None = Query(default=None),
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    query: dict[str, Any] = {}
    if blacklisted is not None:
        query["is_blacklisted"] = blacklisted
    if search and search.strip():
        escaped = re.escape(search.strip())
        regex = {"$regex": escaped, "$options": "i"}
        query["$or"] = [
            {"full_name": regex},
            {"phone": regex},
            {"email": regex},
            {"company": regex},
            {"vehicle_number": regex},
        ]
    cursor = db.visitors.find(query).sort("updated_at", DESCENDING).limit(200)
    return [serialize_doc(doc) for doc in cursor]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_or_update_visitor(
    payload: VisitorCreate,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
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
    return serialize_doc(visitor)


@router.get("/{visitor_id}")
def get_visitor_profile(
    visitor_id: str,
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    oid = parse_object_id(visitor_id)
    if oid is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Visitor not found.")
    visitor = db.visitors.find_one({"_id": oid})
    if not visitor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Visitor not found.")
    passes = [
        serialize_doc(doc)
        for doc in db.gate_passes.find({"visitor_id": str(oid)}).sort("created_at", DESCENDING).limit(25)
    ]
    return {"visitor": serialize_doc(visitor), "passes": passes}


@router.patch("/{visitor_id}/blacklist")
def toggle_visitor_blacklist(
    visitor_id: str,
    payload: BlacklistToggle,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_roles("admin", "security")),
):
    oid = parse_object_id(visitor_id)
    if oid is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Visitor not found.")
    visitor = db.visitors.find_one({"_id": oid})
    if not visitor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Visitor not found.")

    now = utcnow()
    reason = payload.reason.strip() if payload.is_blacklisted else ""
    db.visitors.update_one(
        {"_id": oid},
        {
            "$set": {
                "is_blacklisted": payload.is_blacklisted,
                "blacklist_reason": reason,
                "updated_at": now,
            }
        },
    )
    action = "blacklisted" if payload.is_blacklisted else "unblacklisted"
    details = (
        f"Added to gate watchlist. Reason: {reason or 'Security flag'}"
        if payload.is_blacklisted
        else "Removed from gate watchlist."
    )
    log_gate_event(
        db,
        action=action,
        visitor_name=visitor["full_name"],
        gate_name="Security Watchlist",
        details=details,
        actor=current_user,
    )
    updated = db.visitors.find_one({"_id": oid})
    return serialize_doc(updated)
