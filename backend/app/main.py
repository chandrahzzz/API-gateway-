from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.database import create_tables
from app.core.redis_client import get_redis, close_redis
from app.core.config import settings
from app.core.security import hash_password
from app.models.models import User
from app.routers import auth, services, api_keys, analytics, gateway
from sqlalchemy import select


@asynccontextmanager
async def lifespan(app: FastAPI):
    # ── Startup ───────────────────────────────────────────────────────────────
    await create_tables()
    await _seed_admin()
    await get_redis()   # warm up connection
    print("✅  API Gateway started")
    yield
    # ── Shutdown ──────────────────────────────────────────────────────────────
    await close_redis()
    print("👋  API Gateway stopped")


async def _seed_admin():
    """Create admin user if none exists."""
    from app.core.database import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(User).where(User.is_admin == True))
        if result.scalar_one_or_none():
            return
        admin = User(
            email=settings.ADMIN_EMAIL,
            hashed_password=hash_password(settings.ADMIN_PASSWORD),
            full_name="Administrator",
            is_admin=True,
        )
        db.add(admin)
        await db.commit()
        print(f"🔑  Admin created: {settings.ADMIN_EMAIL}")


app = FastAPI(
    title="API Gateway",
    description="Adaptive rate-limiting API Gateway",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth.router, prefix="/api/v1")
app.include_router(services.router, prefix="/api/v1")
app.include_router(api_keys.router, prefix="/api/v1")
app.include_router(analytics.router, prefix="/api/v1")
app.include_router(gateway.router)   # /gateway/{service}/{path}


@app.get("/health")
async def health():
    return {"status": "ok"}
