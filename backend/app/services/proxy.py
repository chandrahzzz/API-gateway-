import time
import httpx
from fastapi import Request, Response
from app.core.config import settings


class ProxyService:
    def __init__(self):
        self._client: httpx.AsyncClient | None = None

    async def get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                timeout=httpx.Timeout(settings.PROXY_TIMEOUT),
                follow_redirects=True,
                limits=httpx.Limits(max_connections=200, max_keepalive_connections=50),
            )
        return self._client

    async def forward(
        self,
        request: Request,
        target_url: str,
    ) -> tuple[Response, float]:
        """Forward a request to target_url. Returns (response, latency_ms)."""
        client = await self.get_client()

        # Build headers - strip hop-by-hop
        headers = dict(request.headers)
        for h in ("host", "content-length", "transfer-encoding", "connection"):
            headers.pop(h, None)
        headers["X-Forwarded-For"] = request.client.host if request.client else "unknown"
        headers["X-Forwarded-Proto"] = request.url.scheme

        body = await request.body()

        start = time.perf_counter()
        try:
            upstream = await client.request(
                method=request.method,
                url=target_url,
                headers=headers,
                content=body,
                params=dict(request.query_params),
            )
            latency_ms = (time.perf_counter() - start) * 1000

            # Strip hop-by-hop headers from upstream response so Nginx doesn't choke
            HOP_BY_HOP = {
                "connection", "keep-alive", "transfer-encoding",
                "te", "trailers", "upgrade", "proxy-authenticate",
                "proxy-authorization", "content-encoding",
            }
            safe_headers = {
                k: v for k, v in upstream.headers.items()
                if k.lower() not in HOP_BY_HOP
            }

            return Response(
                content=upstream.content,
                status_code=upstream.status_code,
                headers=safe_headers,
                media_type=upstream.headers.get("content-type"),
            ), latency_ms

        except httpx.TimeoutException:
            latency_ms = (time.perf_counter() - start) * 1000
            return Response(
                content=b'{"detail":"Upstream timeout"}',
                status_code=504,
                media_type="application/json",
            ), latency_ms
        except Exception as e:
            latency_ms = (time.perf_counter() - start) * 1000
            return Response(
                content=f'{{"detail":"Upstream error: {str(e)}"}}'.encode(),
                status_code=502,
                media_type="application/json",
            ), latency_ms

    async def close(self):
        if self._client and not self._client.is_closed:
            await self._client.aclose()


proxy_service = ProxyService()
