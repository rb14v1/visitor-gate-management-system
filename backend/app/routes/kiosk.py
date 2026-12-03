from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.database import Database

from app.database import get_db, serialize_doc
from app.schemas import KioskCheckInCreate
from app.services import (
    create_gate_pass_record,
    resolve_host,
    upsert_visitor_and_check_watchlist,
)

router = APIRouter(prefix="/api/kiosk", tags=["kiosk"])


@router.get("/hosts")
def list_kiosk_hosts(db: Database = Depends(get_db)):
    cursor = db.users.find(
        {"is_active": True},
        {"name": 1, "department": 1, "role": 1},
    ).sort("name", 1)
    return [serialize_doc(doc) for doc in cursor]


@router.post("/check-in", status_code=status.HTTP_201_CREATED)
def kiosk_self_register(payload: KioskCheckInCreate, db: Database = Depends(get_db)):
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
    return create_gate_pass_record(
        db,
        visitor=visitor,
        host=host,
        gate_name=payload.gate_name,
        purpose=payload.purpose,
        category=payload.category,
        expected_at=None,
        valid_hours=8,
        belongings=payload.belongings,
        notes="Submitted via Self-Service Reception Kiosk",
        initial_status="pending_approval",
        actor=None,
        immediate_check_in=False,
    )


@router.get("/pass/{pass_code}")
def kiosk_pass_status(pass_code: str, db: Database = Depends(get_db)):
    doc = db.gate_passes.find_one({"pass_code": pass_code.strip().upper()})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pass code not found.")
    return serialize_doc(doc)
