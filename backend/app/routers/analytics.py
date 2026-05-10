from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, text
from datetime import datetime, timedelta, timezone
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import User, RequestLog, Service
from app.core.redis_client import get_redis
from app.services.rate_limiter import AdaptiveRateLimiter

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/overview")
async def overview(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    since = datetime.now(timezone.utc) - timedelta(hours=24)

    total = await db.scalar(
        select(func.count(RequestLog.id)).where(RequestLog.timestamp >= since)
    )
    errors = await db.scalar(
        select(func.count(RequestLog.id)).where(
            and_(RequestLog.timestamp >= since, RequestLog.status_code >= 500)
        )
    )
    rate_limited = await db.scalar(
        select(func.count(RequestLog.id)).where(
            and_(RequestLog.timestamp >= since, RequestLog.rate_limited == True)
        )
    )
    avg_latency = await db.scalar(
        select(func.avg(RequestLog.latency_ms)).where(RequestLog.timestamp >= since)
    )

    return {
        "total_requests_24h": total or 0,
        "error_count_24h": errors or 0,
        "rate_limited_24h": rate_limited or 0,
        "avg_latency_ms": round(avg_latency or 0, 2),
        "error_rate": round((errors or 0) / max(total or 1, 1) * 100, 2),
    }


@router.get("/timeseries")
async def timeseries(
    hours: int = Query(24, ge=1, le=168),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    since = datetime.now(timezone.utc) - timedelta(hours=hours)
    rows = await db.execute(
        text("""
            SELECT
                date_trunc('hour', timestamp) AS hour,
                COUNT(*) AS total,
                COUNT(*) FILTER (WHERE status_code >= 500) AS errors,
                COUNT(*) FILTER (WHERE rate_limited = TRUE) AS rate_limited,
                ROUND(AVG(latency_ms)::numeric, 2) AS avg_latency
            FROM request_logs
            WHERE timestamp >= :since
            GROUP BY hour
            ORDER BY hour
        """),
        {"since": since},
    )
    return [dict(r._mapping) for r in rows]


@router.get("/by-service")
async def by_service(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    since = datetime.now(timezone.utc) - timedelta(hours=24)
    rows = await db.execute(
        text("""
            SELECT
                s.name AS service,
                s.path_prefix AS prefix,
                COUNT(rl.id) AS requests,
                COUNT(rl.id) FILTER (WHERE rl.status_code >= 500) AS errors,
                COUNT(rl.id) FILTER (WHERE rl.rate_limited = TRUE) AS rate_limited,
                COALESCE(ROUND(AVG(rl.latency_ms)::numeric, 2), 0) AS avg_latency
            FROM services s
            LEFT JOIN request_logs rl
                ON rl.service_id = s.id
                AND rl.timestamp >= :since
            WHERE s.is_active = TRUE
            GROUP BY s.id, s.name, s.path_prefix
            ORDER BY requests DESC
        """),
        {"since": since},
    )
    return [dict(r._mapping) for r in rows]


@router.get("/logs")
async def logs(
    limit: int = Query(100, le=500),
    offset: int = 0,
    service_id: int | None = None,
    status_code: int | None = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(RequestLog).order_by(RequestLog.timestamp.desc()).limit(limit).offset(offset)
    if service_id:
        q = q.where(RequestLog.service_id == service_id)
    if status_code:
        q = q.where(RequestLog.status_code == status_code)
    result = await db.execute(q)
    logs = result.scalars().all()
    return [
        {
            "id": l.id,
            "method": l.method,
            "path": l.path,
            "status_code": l.status_code,
            "latency_ms": l.latency_ms,
            "rate_limited": l.rate_limited,
            "client_ip": l.client_ip,
            "timestamp": l.timestamp.isoformat() if l.timestamp else None,
            "service_id": l.service_id,
        }
        for l in logs
    ]


@router.get("/latency/{service_name}")
async def latency_stats(
    service_name: str,
    _: User = Depends(get_current_user),
):
    redis = await get_redis()
    limiter = AdaptiveRateLimiter(redis)
    stats = await limiter.get_stats(service_name)
    return stats
