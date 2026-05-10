from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from app.core.database import get_db
from app.core.security import get_current_user, get_current_admin, generate_api_key
from app.models.models import User, APIKey, Service

router = APIRouter(prefix="/api-keys", tags=["api-keys"])


class APIKeyCreate(BaseModel):
    name: str
    service_id: Optional[int] = None
    rate_limit_override: Optional[int] = None
    expires_at: Optional[datetime] = None


class APIKeyOut(BaseModel):
    id: int
    name: str
    key_prefix: str
    is_active: bool
    service_id: Optional[int]
    rate_limit_override: Optional[int]
    created_at: datetime
    expires_at: Optional[datetime]
    last_used_at: Optional[datetime]

    class Config:
        from_attributes = True


class APIKeyCreated(APIKeyOut):
    raw_key: str   # only returned once on creation


@router.get("/", response_model=list[APIKeyOut])
async def list_keys(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.is_admin:
        result = await db.execute(select(APIKey).order_by(APIKey.created_at.desc()))
    else:
        result = await db.execute(
            select(APIKey).where(APIKey.user_id == current_user.id).order_by(APIKey.created_at.desc())
        )
    return result.scalars().all()


@router.post("/", response_model=APIKeyCreated, status_code=201)
async def create_key(
    data: APIKeyCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if data.service_id:
        svc = await db.get(Service, data.service_id)
        if not svc:
            raise HTTPException(status_code=404, detail="Service not found")

    raw, hashed = generate_api_key()
    key = APIKey(
        name=data.name,
        key_hash=hashed,
        key_prefix=raw[:10],
        user_id=current_user.id,
        service_id=data.service_id,
        rate_limit_override=data.rate_limit_override,
        expires_at=data.expires_at,
    )
    db.add(key)
    await db.flush()
    await db.refresh(key)

    out = APIKeyCreated(
        **{c.name: getattr(key, c.name) for c in key.__table__.columns},
        raw_key=raw,
    )
    return out


@router.delete("/{key_id}", status_code=204)
async def revoke_key(
    key_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    key = await db.get(APIKey, key_id)
    if not key:
        raise HTTPException(status_code=404, detail="Key not found")
    if not current_user.is_admin and key.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your key")
    await db.delete(key)
