from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import close_client, get_db
from app.routes import auth, dashboard, kiosk, passes, visitors
from app.seed import seed_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db = get_db()
    seed_database(db)
    yield
    close_client()


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    lifespan=lifespan,
)

origins = [origin.strip() for origin in settings.cors_origins.split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(passes.router)
app.include_router(visitors.router)
app.include_router(kiosk.router)


@app.get("/api/health")
def health_check():
    db = get_db()
    db.command("ping")
    return {"status": "ok", "database": settings.mongodb_db}
