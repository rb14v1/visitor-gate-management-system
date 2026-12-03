import re
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, Query
from pymongo import DESCENDING
from pymongo.database import Database

from app.auth import get_current_user
from app.database import get_db, serialize_doc, utcnow

router = APIRouter(prefix="/api", tags=["dashboard-logs"])


@router.get("/dashboard/summary")
def get_dashboard_summary(
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    now = utcnow()
    start_of_day = datetime(now.year, now.month, now.day, tzinfo=timezone.utc)

    inside_passes = list(db.gate_passes.find({"status": "checked_in"}).sort("check_in_at", DESCENDING))
    overstays = []
    for item in inside_passes:
        valid_until = item.get("valid_until")
        if isinstance(valid_until, datetime):
            if valid_until.tzinfo is None:
                valid_until = valid_until.replace(tzinfo=timezone.utc)
            if valid_until < now:
                overstays.append(serialize_doc(item))

    expected_today = db.gate_passes.count_documents(
        {
            "status": {"$in": ["approved", "pending_approval"]},
            "expected_at": {"$gte": start_of_day},
        }
    )
    checked_out_today = db.gate_passes.count_documents(
        {
            "status": "checked_out",
            "check_out_at": {"$gte": start_of_day},
        }
    )
    pending_approvals = db.gate_passes.count_documents({"status": "pending_approval"})
    blacklisted_count = db.visitors.count_documents({"is_blacklisted": True})

    category_agg = list(
        db.gate_passes.aggregate(
            [
                {"$group": {"_id": "$category", "count": {"$sum": 1}}},
                {"$sort": {"count": -1}},
            ]
        )
    )
    gate_agg = list(
        db.gate_passes.aggregate(
            [
                {"$group": {"_id": "$gate_name", "count": {"$sum": 1}}},
                {"$sort": {"count": -1}},
            ]
        )
    )

    recent_logs = [serialize_doc(doc) for doc in db.gate_logs.find().sort("timestamp", DESCENDING).limit(15)]

    return {
        "metrics": {
            "inside_now": len(inside_passes),
            "expected_today": expected_today,
            "checked_out_today": checked_out_today,
            "pending_approvals": pending_approvals,
            "overstay_count": len(overstays),
            "blacklisted_count": blacklisted_count,
        },
        "inside_visitors": [serialize_doc(doc) for doc in inside_passes[:12]],
        "overstays": overstays,
        "category_breakdown": [{"name": row["_id"] or "Other", "count": row["count"]} for row in category_agg],
        "gate_breakdown": [{"name": row["_id"] or "Main Gate A", "count": row["count"]} for row in gate_agg],
        "recent_logs": recent_logs,
    }


@router.get("/logs")
def list_gate_logs(
    action: str | None = Query(default=None),
    search: str | None = Query(default=None),
    limit: int = Query(default=150, ge=1, le=500),
    db: Database = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    query: dict[str, Any] = {}
    if action and action != "all":
        query["action"] = action
    if search and search.strip():
        escaped = re.escape(search.strip())
        regex = {"$regex": escaped, "$options": "i"}
        query["$or"] = [
            {"visitor_name": regex},
            {"pass_code": regex},
            {"gate_name": regex},
            {"actor_name": regex},
            {"details": regex},
        ]
    cursor = db.gate_logs.find(query).sort("timestamp", DESCENDING).limit(limit)
    return [serialize_doc(doc) for doc in cursor]
