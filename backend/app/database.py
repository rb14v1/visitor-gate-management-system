from datetime import datetime, timezone
from typing import Any
from bson import ObjectId
from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.database import Database

from app.config import settings

_client: MongoClient | None = None


def get_client() -> MongoClient:
    global _client
    if _client is None:
        _client = MongoClient(settings.mongodb_uri, serverSelectionTimeoutMS=5000)
    return _client


def close_client() -> None:
    global _client
    if _client is not None:
        _client.close()
        _client = None


def get_db() -> Database:
    return get_client()[settings.mongodb_db]


def ensure_indexes(db: Database | None = None) -> None:
    database = db if db is not None else get_db()
    database.users.create_index([("email", ASCENDING)], unique=True)
    database.users.create_index([("role", ASCENDING)])

    database.visitors.create_index([("phone", ASCENDING)], unique=True)
    database.visitors.create_index([("full_name", ASCENDING)])
    database.visitors.create_index([("is_blacklisted", ASCENDING)])

    database.gate_passes.create_index([("pass_code", ASCENDING)], unique=True)
    database.gate_passes.create_index([("status", ASCENDING)])
    database.gate_passes.create_index([("expected_at", DESCENDING)])
    database.gate_passes.create_index([("host_id", ASCENDING)])
    database.gate_passes.create_index([("visitor_id", ASCENDING)])

    database.gate_logs.create_index([("timestamp", DESCENDING)])
    database.gate_logs.create_index([("pass_id", ASCENDING)])


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def serialize_doc(doc: dict[str, Any] | None) -> dict[str, Any] | None:
    if doc is None:
        return None
    out: dict[str, Any] = {}
    for key, value in doc.items():
        target_key = "id" if key == "_id" else key
        if isinstance(value, ObjectId):
            out[target_key] = str(value)
        elif isinstance(value, datetime):
            if value.tzinfo is None:
                value = value.replace(tzinfo=timezone.utc)
            out[target_key] = value.isoformat()
        elif isinstance(value, dict):
            out[target_key] = serialize_doc(value)
        elif isinstance(value, list):
            out[target_key] = [
                serialize_doc(item) if isinstance(item, dict) else (str(item) if isinstance(item, ObjectId) else item)
                for item in value
            ]
        else:
            out[target_key] = value
    return out


def parse_object_id(raw_id: str) -> ObjectId | None:
    if not ObjectId.is_valid(raw_id):
        return None
    return ObjectId(raw_id)
