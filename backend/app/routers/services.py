from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from pydantic import BaseModel
from typing import Optional
from app.core.database import get_db
from app.core.security import get_current_admin, get_current_user
from app.models.models import User, Service

router = APIRouter(prefix="/services", tags=["services"])


class ServiceCreate(BaseModel):
    name: str
    description: Optional[str] = None
    base_url: str
    path_prefix: str
    rate_limit_per_minute: int = 60
    burst_multiplier: float = 2.0
    adaptive_enabled: bool = True
    circuit_breaker_threshold: float = 0.5
    circuit_breaker_window: int = 60


class ServiceUpdate(BaseModel):
    description: Optional[str] = None
    base_url: Optional[str] = None
    rate_limit_per_minute: Optional[int] = None
    burst_multiplier: Optional[float] = None
    adaptive_enabled: Optional[bool] = None
    is_active: Optional[bool] = None
    circuit_breaker_threshold: Optional[float] = None


class ServiceOut(BaseModel):
    id: int
    name: str
    description: Optional[str]
    base_url: str
    path_prefix: str
    is_active: bool
    rate_limit_per_minute: int
    burst_multiplier: float
    adaptive_enabled: bool
    circuit_open: bool

    class Config:
        from_attributes = True


@router.get("/", response_model=list[ServiceOut])
async def list_services(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Service).order_by(Service.name))
    return result.scalars().all()


@router.post("/", response_model=ServiceOut, status_code=201)
async def create_service(
    data: ServiceCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    existing = await db.execute(select(Service).where(Service.name == data.name))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Service name already exists")

    svc = Service(**data.model_dump())
    db.add(svc)
    await db.flush()
    await db.refresh(svc)
    return svc


@router.get("/{service_id}", response_model=ServiceOut)
async def get_service(
    service_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    svc = await db.get(Service, service_id)
    if not svc:
        raise HTTPException(status_code=404, detail="Service not found")
    return svc


@router.patch("/{service_id}", response_model=ServiceOut)
async def update_service(
    service_id: int,
    data: ServiceUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    svc = await db.get(Service, service_id)
    if not svc:
        raise HTTPException(status_code=404, detail="Service not found")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(svc, k, v)
    await db.flush()
    await db.refresh(svc)
    return svc


@router.delete("/{service_id}", status_code=204)
async def delete_service(
    service_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    svc = await db.get(Service, service_id)
    if not svc:
        raise HTTPException(status_code=404, detail="Service not found")
    await db.delete(svc)
