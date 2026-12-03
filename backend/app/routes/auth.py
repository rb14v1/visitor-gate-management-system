from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.database import Database

from app.auth import (
    create_access_token,
    get_current_user,
    hash_password,
    require_roles,
    verify_password,
)
from app.database import get_db, parse_object_id, serialize_doc, utcnow
from app.schemas import LoginRequest, UserCreate, UserUpdate

router = APIRouter(prefix="/api", tags=["auth-users"])


@router.post("/auth/login")
def login(payload: LoginRequest, db: Database = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is disabled. Contact facility administration.",
        )

    user_doc = serialize_doc(user)
    assert user_doc is not None
    user_doc.pop("password_hash", None)
    token = create_access_token(user_doc["id"], user_doc["role"], user_doc["email"])
    return {"access_token": token, "token_type": "bearer", "user": user_doc}


@router.get("/auth/me")
def get_me(current_user: dict = Depends(get_current_user)):
    return current_user


@router.get("/hosts")
def list_hosts(db: Database = Depends(get_db), current_user: dict = Depends(get_current_user)):
    cursor = db.users.find(
        {"is_active": True},
        {"password_hash": 0},
    ).sort("name", 1)
    return [serialize_doc(doc) for doc in cursor]


@router.get("/users")
def list_users(
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_roles("admin")),
):
    cursor = db.users.find({}, {"password_hash": 0}).sort("created_at", -1)
    return [serialize_doc(doc) for doc in cursor]


@router.post("/users", status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreate,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_roles("admin")),
):
    email = payload.email.strip().lower()
    if db.users.find_one({"email": email}):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email already exists.",
        )
    doc = {
        "name": payload.name.strip(),
        "email": email,
        "password_hash": hash_password(payload.password),
        "role": payload.role,
        "department": payload.department.strip() or "Operations",
        "phone": payload.phone.strip(),
        "is_active": True,
        "created_at": utcnow(),
    }
    res = db.users.insert_one(doc)
    created = db.users.find_one({"_id": res.inserted_id}, {"password_hash": 0})
    return serialize_doc(created)


@router.patch("/users/{user_id}")
def update_user(
    user_id: str,
    payload: UserUpdate,
    db: Database = Depends(get_db),
    current_user: dict = Depends(require_roles("admin")),
):
    oid = parse_object_id(user_id)
    if oid is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    updates = {k: v for k, v in payload.model_dump(exclude_none=True).items()}
    if not updates:
        existing = db.users.find_one({"_id": oid}, {"password_hash": 0})
        if not existing:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
        return serialize_doc(existing)

    res = db.users.update_one({"_id": oid}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    updated = db.users.find_one({"_id": oid}, {"password_hash": 0})
    return serialize_doc(updated)
