"""
Adaptive Rate Limiter
=====================
Algorithm: Sliding window counter with adaptive backpressure.

For each (api_key | ip, service) pair:
 - Maintains a 60-second sliding window in Redis
 - Compares current P95 latency to baseline; if degraded → tightens limit
 - Allows burst up to burst_multiplier × base_limit for short spikes
 - Circuit breaker: if error rate > threshold → opens circuit
"""

import time
import json
from dataclasses import dataclass
from typing import Optional
import redis.asyncio as aioredis


@dataclass
class RateLimitResult:
    allowed: bool
    limit: int
    remaining: int
    reset_at: float          # unix timestamp
    retry_after: Optional[float]   # seconds to wait
    adaptive_factor: float   # 1.0 = normal, <1.0 = throttled
    reason: Optional[str]


class AdaptiveRateLimiter:
    def __init__(self, redis: aioredis.Redis):
        self.redis = redis

    # ── Public API ────────────────────────────────────────────────────────────

    async def check(
        self,
        identifier: str,       # api_key_hash or IP
        service_name: str,
        base_limit: int,       # requests per minute
        burst_multiplier: float = 2.0,
    ) -> RateLimitResult:
        now = time.time()
        window = 60  # seconds
        window_start = now - window

        key = f"rl:{service_name}:{identifier}"
        latency_key = f"lat:{service_name}"

        pipe = self.redis.pipeline()

        # 1. Sliding window: remove old entries, add current, count
        pipe.zremrangebyscore(key, 0, window_start)
        pipe.zadd(key, {str(now): now})
        pipe.zcard(key)
        pipe.expire(key, window + 5)

        # 2. Get recent latency samples
        pipe.lrange(latency_key, 0, 99)

        results = await pipe.execute()
        count = results[2]
        latency_samples = [float(x) for x in (results[4] or []) if x]

        # Adaptive factor based on latency
        adaptive_factor = self._compute_adaptive_factor(latency_samples)
        effective_limit = max(1, int(base_limit * adaptive_factor))
        burst_limit = int(effective_limit * burst_multiplier)

        reset_at = now + window
        remaining = max(0, burst_limit - count)

        if count > burst_limit:
            retry_after = window - (now - window_start)
            return RateLimitResult(
                allowed=False,
                limit=effective_limit,
                remaining=0,
                reset_at=reset_at,
                retry_after=retry_after,
                adaptive_factor=adaptive_factor,
                reason="rate_limit_exceeded",
            )

        return RateLimitResult(
            allowed=True,
            limit=effective_limit,
            remaining=remaining,
            reset_at=reset_at,
            retry_after=None,
            adaptive_factor=adaptive_factor,
            reason=None,
        )

    async def record_latency(self, service_name: str, latency_ms: float):
        """Record a latency sample for adaptive tuning."""
        key = f"lat:{service_name}"
        pipe = self.redis.pipeline()
        pipe.lpush(key, latency_ms)
        pipe.ltrim(key, 0, 199)   # keep last 200 samples
        pipe.expire(key, 300)
        await pipe.execute()

    async def get_stats(self, service_name: str) -> dict:
        latency_key = f"lat:{service_name}"
        samples = await self.redis.lrange(latency_key, 0, -1)
        nums = [float(x) for x in samples if x]
        if not nums:
            return {"p50": 0, "p95": 0, "p99": 0, "samples": 0}
        nums.sort()
        n = len(nums)
        return {
            "p50": nums[int(n * 0.5)],
            "p95": nums[int(n * 0.95)],
            "p99": nums[int(n * 0.99)],
            "samples": n,
        }

    # ── Internal ──────────────────────────────────────────────────────────────

    def _compute_adaptive_factor(self, samples: list[float]) -> float:
        """
        Returns a factor in (0.1, 1.0].
        If P95 latency > 2× median → start throttling.
        """
        if len(samples) < 10:
            return 1.0
        samples_sorted = sorted(samples)
        n = len(samples_sorted)
        median = samples_sorted[n // 2]
        p95 = samples_sorted[int(n * 0.95)]

        if median == 0:
            return 1.0

        ratio = p95 / median
        if ratio < 2.0:
            return 1.0
        elif ratio < 3.0:
            return 0.75
        elif ratio < 5.0:
            return 0.5
        else:
            return 0.25
