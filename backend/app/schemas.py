from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


UserRole = Literal["admin", "security", "host"]
PassStatus = Literal[
    "pending_approval",
    "approved",
    "checked_in",
    "checked_out",
    "rejected",
    "cancelled",
]
VisitCategory = Literal[
    "Business",
    "Delivery",
    "Interview",
    "Maintenance",
    "Contractor",
    "VIP",
    "Personal",
]
IdType = Literal["National ID", "Passport", "Driving License", "Employee Badge", "Other"]


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=120)
    password: str = Field(..., min_length=4, max_length=128)


class UserCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=3, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)
    role: UserRole = "host"
    department: str = Field(default="Operations", max_length=80)
    phone: str = Field(default="", max_length=30)


class UserUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    role: UserRole | None = None
    department: str | None = Field(default=None, max_length=80)
    phone: str | None = Field(default=None, max_length=30)
    is_active: bool | None = None


class VisitorCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=5, max_length=30)
    email: str = Field(default="", max_length=120)
    company: str = Field(default="Walk-in / Independent", max_length=120)
    id_type: IdType = "National ID"
    id_number: str = Field(default="", max_length=60)
    vehicle_number: str = Field(default="", max_length=30)


class BlacklistToggle(BaseModel):
    is_blacklisted: bool
    reason: str = Field(default="", max_length=300)


class GatePassCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=5, max_length=30)
    email: str = Field(default="", max_length=120)
    company: str = Field(default="Independent", max_length=120)
    id_type: IdType = "National ID"
    id_number: str = Field(default="", max_length=60)
    vehicle_number: str = Field(default="", max_length=30)
    host_id: str = Field(..., min_length=1)
    gate_name: str = Field(default="Main Gate A", max_length=60)
    purpose: str = Field(..., min_length=2, max_length=250)
    category: VisitCategory = "Business"
    expected_at: datetime | None = None
    valid_hours: int = Field(default=8, ge=1, le=72)
    belongings: str = Field(default="", max_length=250)
    notes: str = Field(default="", max_length=400)
    immediate_check_in: bool = False
    badge_number: str = Field(default="", max_length=40)


class GatePassDecision(BaseModel):
    reason: str = Field(default="", max_length=300)


class GateCheckInRequest(BaseModel):
    gate_name: str = Field(default="Main Gate A", max_length=60)
    badge_number: str = Field(default="", max_length=40)
    id_type: IdType | None = None
    id_number: str | None = Field(default=None, max_length=60)
    vehicle_number: str | None = Field(default=None, max_length=30)
    belongings: str | None = Field(default=None, max_length=250)
    notes: str | None = Field(default=None, max_length=400)


class GateCheckOutRequest(BaseModel):
    gate_name: str = Field(default="Main Gate A", max_length=60)
    notes: str | None = Field(default=None, max_length=400)


class KioskCheckInCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=5, max_length=30)
    email: str = Field(default="", max_length=120)
    company: str = Field(default="Walk-in Visitor", max_length=120)
    id_type: IdType = "National ID"
    id_number: str = Field(default="", max_length=60)
    vehicle_number: str = Field(default="", max_length=30)
    host_id: str = Field(..., min_length=1)
    gate_name: str = Field(default="Reception Kiosk", max_length=60)
    purpose: str = Field(..., min_length=2, max_length=250)
    category: VisitCategory = "Business"
    belongings: str = Field(default="", max_length=250)
