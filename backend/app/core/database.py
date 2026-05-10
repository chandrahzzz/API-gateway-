from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from app.core.config import settings
 
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
)
 
AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
    autocommit=False,
)
 
 
class Base(DeclarativeBase):
    pass
 
 
async def get_db() -> AsyncSession:
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
 
 
async def create_tables():
    import asyncio
    from app.models import models  # noqa: F401 - ensures all models are registered
 
    # Retry loop — Postgres may not be instantly ready even after healthcheck
    for attempt in range(10):
        try:
            async with engine.begin() as conn:
                await conn.run_sync(Base.metadata.create_all)
            print("✅  Database tables created/verified")
            return
        except Exception as e:
            print(f"⏳  DB not ready (attempt {attempt + 1}/10): {e}")
            await asyncio.sleep(3)
    raise RuntimeError("❌  Could not connect to database after 10 attempts")
