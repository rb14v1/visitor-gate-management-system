# GateFlow — Visitor Gate Management System

Full-stack Visitor Gate Management platform built with **Python (FastAPI)**, **React (Vite)**, and **MongoDB**.

## Architecture

- **Backend (`backend/`)**: FastAPI REST API + PyMongo + JWT Authentication (`PyJWT`) + `bcrypt` password hashing + automatic MongoDB schema indexing & demo seed data.
- **Frontend (`frontend/`)**: React 19 + React Router + Lucide Icons + `qrcode.react` digital gate pass QR generation & printable visitor badges.
- **Database (`MongoDB`)**: `visitor_gate_db` with `users`, `visitors`, `gate_passes`, and `gate_logs` collections.

## Features

- **Role-Based Access Control**: `admin`, `security` (Gate Guard), and `host` (Employee) roles.
- **Command Dashboard**: Real-time counts for visitors inside, expected arrivals, pending approvals, overstay alerts, and traffic breakdowns.
- **Gate Check-In / Check-Out Terminal**: Instant lookup by pass code (`VG-YYYYMMDD-XXXX`), QR token, visitor name, phone, or badge number; badge assignment and exit collection.
- **Digital QR Visitor Pass & Printable Badge**: Generates a QR pass modal with print styling.
- **Self-Service Reception Kiosk (`/kiosk`)**: Public visitor arrival form and pass status checker.
- **Security Watchlist / Blacklist**: Blocks flagged visitors from receiving passes or checking in.
- **Audit Logs & CSV Export**: Chronological gate event trail with filtering and CSV download.

## Demo Accounts

| Role | Email | Password env var |
| :--- | :--- | :--- |
| Facility Admin | `admin@gateflow.io` | `SEED_ADMIN_PASSWORD` |
| Gate Security Guard | `guard@gateflow.io` | `SEED_GUARD_PASSWORD` |
| Employee Host | `priya@gateflow.io` | `SEED_HOST_PASSWORD` |

Seed passwords are read from the environment (or `backend/.env`) when the database is first seeded; if unset, a random password is generated. `JWT_SECRET` is required and must be provided via the environment (sourced from Azure Key Vault `kv-visitorgateman12-6398` in deployed environments). Never commit real values — see `backend/.env.example` for the variable names.

## Running Locally

### 1. Prerequisites
- Python 3.11+
- Node.js 20+
- MongoDB running on `mongodb://localhost:27017`

### 2. Backend
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### 3. Frontend
```powershell
cd frontend
npm run dev
```

Open `http://127.0.0.1:5173` in your browser (or `http://127.0.0.1:5173/kiosk` for the visitor self-check-in kiosk).

### 4. Run Backend Tests
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```
