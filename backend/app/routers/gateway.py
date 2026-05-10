from fastapi import APIRouter, Depends, Request, Response, Header, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime, timezone
from typing import Optional
import hashlib
from app.core.database import get_db
from app.core.redis_client import get_redis
from app.models.models import Service, APIKey, RequestLog
from app.services.rate_limiter import AdaptiveRateLimiter
from app.services.proxy import proxy_service

router = APIRouter(prefix="/gateway", tags=["gateway"])


async def _get_api_key(
    x_api_key: Optional[str],
    db: AsyncSession,
) -> Optional[APIKey]:
    if not x_api_key:
        return None
    hashed = hashlib.sha256(x_api_key.encode()).hexdigest()
    result = await db.execute(
        select(APIKey).where(
            APIKey.key_hash == hashed,
            APIKey.is_active == True,
        )
    )
    key = result.scalar_one_or_none()
    if key and key.expires_at and key.expires_at < datetime.now(timezone.utc):
        return None
    return key


@router.api_route("/{service_prefix}/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"])
async def gateway_proxy(
    service_prefix: str,
    path: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    x_api_key: Optional[str] = Header(None),
):
    # 1. Resolve service
    result = await db.execute(
        select(Service).where(
            Service.path_prefix == service_prefix,
            Service.is_active == True,
        )
    )
    svc = result.scalar_one_or_none()
    if not svc:
        raise HTTPException(status_code=404, detail=f"No active service at /{service_prefix}")

    # 2. Circuit breaker
    if svc.circuit_open:
        return Response(
            content=b'{"detail":"Service circuit open - upstream unavailable"}',
            status_code=503,
            media_type="application/json",
        )

    # 3. Validate API key (if provided)
    api_key_obj = await _get_api_key(x_api_key, db)

    # 4. Rate limiting identifier
    client_ip = request.client.host if request.client else "unknown"
    identifier = api_key_obj.key_hash if api_key_obj else f"ip:{client_ip}"

    # 5. Determine limit
    base_limit = svc.rate_limit_per_minute
    if api_key_obj and api_key_obj.rate_limit_override:
        base_limit = api_key_obj.rate_limit_override

    # 6. Check rate limit
    redis = await get_redis()
    limiter = AdaptiveRateLimiter(redis)
    rl_result = await limiter.check(
        identifier=identifier,
        service_name=svc.name,
        base_limit=base_limit,
        burst_multiplier=svc.burst_multiplier,
    )

    rate_limited = not rl_result.allowed

    if rate_limited:
        # Log rate-limited request to DB and COMMIT before returning
        log = RequestLog(
            service_id=svc.id,
            api_key_id=api_key_obj.id if api_key_obj else None,
            method=request.method,
            path=f"/{service_prefix}/{path}",
            status_code=429,
            latency_ms=0,
            client_ip=client_ip,
            rate_limited=True,
        )
        db.add(log)
        await db.commit()  # ← explicit commit so dashboard sees it

        return Response(
            content=b'{"detail":"Rate limit exceeded","retry_after":' + str(int(rl_result.retry_after or 60)).encode() + b'}',
            status_code=429,
            media_type="application/json",
            headers={
                "X-RateLimit-Limit": str(rl_result.limit),
                "X-RateLimit-Remaining": "0",
                "Retry-After": str(int(rl_result.retry_after or 60)),
            },
        )

    # 7. Forward request
    target_url = f"{svc.base_url.rstrip('/')}/{path}"
    response, latency_ms = await proxy_service.forward(request, target_url)

    # 8. Record latency for adaptive tuning
    await limiter.record_latency(svc.name, latency_ms)

    # 9. Log request and COMMIT
    log = RequestLog(
        service_id=svc.id,
        api_key_id=api_key_obj.id if api_key_obj else None,
        method=request.method,
        path=f"/{service_prefix}/{path}",
        status_code=response.status_code,
        latency_ms=round(latency_ms, 2),
        client_ip=client_ip,
        user_agent=request.headers.get("user-agent"),
        rate_limited=False,
    )
    db.add(log)

    # 10. Update API key last used
    if api_key_obj:
        api_key_obj.last_used_at = datetime.now(timezone.utc)

    await db.commit()  # ← explicit commit so dashboard sees it

    # Add rate limit headers
    response.headers["X-RateLimit-Limit"] = str(rl_result.limit)
    response.headers["X-RateLimit-Remaining"] = str(rl_result.remaining)
    response.headers["X-Adaptive-Factor"] = str(rl_result.adaptive_factor)

    return response
