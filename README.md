# API Gateway with Adaptive Rate Limiting

A production-ready API Gateway built with **FastAPI**, **PostgreSQL**, **Redis**, **React**, and **Docker**.

## What It Does

- **Proxies traffic** to upstream services via `/gateway/{service_prefix}/{path}`
- **Adaptive rate limiting** — tightens limits automatically when upstream latency degrades (P95 vs median analysis)
- **Token burst** — allows short traffic spikes up to `burst_multiplier × base_limit`
- **Circuit breaker** — marks services as unavailable after repeated failures
- **API key management** — per-key rate limit overrides, expiry, usage tracking
- **Full observability** — request logs, timeseries charts, latency percentiles
- **React dashboard** — dark terminal aesthetic with live charts

---

## Project Structure

```
api-gateway/
├── backend/
│   ├── app/
│   │   ├── core/           # Config, DB, Redis, Security
│   │   ├── models/         # SQLAlchemy models
│   │   ├── routers/        # FastAPI routes (auth, services, api-keys, analytics, gateway)
│   │   └── services/       # Rate limiter, proxy service
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── pages/          # Dashboard, Services, APIKeys, Logs, Login, Layout
│   │   ├── hooks/          # useAuth
│   │   └── lib/            # Axios client
│   ├── package.json
│   └── Dockerfile
├── nginx/
│   └── nginx.conf          # Reverse proxy (port 80)
├── scripts/
│   ├── init.sql            # PostgreSQL init
│   └── run.sh              # Helper script
├── docker-compose.yml
├── .env                    # ← Edit this before starting
└── README.md
```

---

## Prerequisites

- **Docker** ≥ 24  
- **Docker Compose** ≥ 2.x (bundled with Docker Desktop)

Check versions:
```bash
docker --version
docker compose version
```

---

## Quick Start

### 1. Clone / extract the project

```bash
cd api-gateway
```

### 2. Configure your environment

Open `.env` and change these values (especially passwords for production):

```env
POSTGRES_USER=gateway
POSTGRES_PASSWORD=gateway_secret_change_me    # ← CHANGE THIS
POSTGRES_DB=gateway_db

REDIS_PASSWORD=redis_secret_change_me         # ← CHANGE THIS

SECRET_KEY=supersecretkey_change_me_in_production_at_least_32_chars  # ← CHANGE THIS

ADMIN_EMAIL=admin@gateway.local
ADMIN_PASSWORD=admin1234                      # ← CHANGE THIS
```

The `DATABASE_URL` and `REDIS_URL` are **auto-constructed** from the above — you don't need to set them manually. They're injected by Docker Compose.

### 3. Start everything

```bash
bash scripts/run.sh start
```

Or manually:
```bash
docker compose up -d --build
```

First run downloads images and builds containers — takes ~2 minutes.

### 4. Open the dashboard

| URL | What |
|-----|------|
| http://localhost:3000 | React dashboard |
| http://localhost:8000/docs | FastAPI Swagger UI |
| http://localhost:8000/health | Health check |

**Default login:** `admin@gateway.local` / `admin1234`

---

## What to Type — Step by Step

### Add your first upstream service

Go to **Services → ADD SERVICE** and fill in:

| Field | Example |
|-------|---------|
| Name | `httpbin` |
| Base URL | `https://httpbin.org` |
| Path Prefix | `httpbin` |
| Rate Limit | `30` req/min |
| Burst Multiplier | `2.0` |

This registers `httpbin.org` behind your gateway at `/gateway/httpbin/`.

### Test the proxy

```bash
# Test proxying (no auth required by default)
curl http://localhost:8000/gateway/httpbin/get

# Or through nginx (port 80)
curl http://localhost/gateway/httpbin/get
```

### Create an API key

Go to **API Keys → CREATE KEY**, give it a name, optional service restriction, optional rate limit override. Copy the key shown (it won't appear again).

```bash
# Use the API key
curl -H "X-Api-Key: gw_your_key_here" http://localhost:8000/gateway/httpbin/get
```

### Check rate limiting

```bash
# Hit it 70 times fast (limit is 30/min, burst 60)
for i in $(seq 1 70); do
  curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8000/gateway/httpbin/get
done
# You'll see 200s then 429s
```

### View logs and analytics

Go to **Dashboard** for live charts, **Logs** for per-request log table.

---

## API Reference

### Auth
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/auth/login` | Login (form data: username, password) |
| POST | `/api/v1/auth/register` | Register user |
| GET  | `/api/v1/auth/me` | Current user |

### Services (admin only for write)
| Method | Path | Description |
|--------|------|-------------|
| GET    | `/api/v1/services/` | List services |
| POST   | `/api/v1/services/` | Create service |
| PATCH  | `/api/v1/services/{id}` | Update service |
| DELETE | `/api/v1/services/{id}` | Delete service |

### API Keys
| Method | Path | Description |
|--------|------|-------------|
| GET    | `/api/v1/api-keys/` | List your keys |
| POST   | `/api/v1/api-keys/` | Create key |
| DELETE | `/api/v1/api-keys/{id}` | Revoke key |

### Analytics
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/analytics/overview` | 24h stats |
| GET | `/api/v1/analytics/timeseries?hours=24` | Time series |
| GET | `/api/v1/analytics/by-service` | Per-service breakdown |
| GET | `/api/v1/analytics/logs?limit=100` | Request logs |

### Gateway Proxy
```
ANY /gateway/{service_prefix}/{path}
Header: X-Api-Key: gw_...   (optional)
```

---

## Rate Limit Response Headers

Every proxied response includes:

```
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 42
X-Adaptive-Factor: 0.75      # < 1.0 means throttled due to high latency
```

When limited:
```
HTTP/1.1 429 Too Many Requests
Retry-After: 45
```

---

## Managing the Stack

```bash
bash scripts/run.sh start    # Start all containers
bash scripts/run.sh stop     # Stop all containers
bash scripts/run.sh logs     # Tail backend logs
bash scripts/run.sh logs frontend  # Tail frontend logs
bash scripts/run.sh status   # Show container status
bash scripts/run.sh reset    # ⚠️  Delete ALL data (volumes)
```

---

## Connecting to PostgreSQL Directly

```bash
docker exec -it gateway_postgres psql -U gateway -d gateway_db
```

Useful queries:
```sql
-- See all services
SELECT name, path_prefix, rate_limit_per_minute, is_active FROM services;

-- Recent request logs
SELECT method, path, status_code, latency_ms, rate_limited, timestamp
FROM request_logs ORDER BY timestamp DESC LIMIT 20;

-- API keys
SELECT name, key_prefix, is_active, last_used_at FROM api_keys;
```

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Port 3000 in use | Change `"3000:80"` in docker-compose.yml |
| Port 8000 in use | Change `"8000:8000"` in docker-compose.yml |
| Backend crash on start | Check `docker logs gateway_backend` — usually a DB connection issue, wait 10s and retry |
| Can't login | Make sure `.env` `ADMIN_EMAIL`/`ADMIN_PASSWORD` match what you're typing |
| `address already in use` | Run `docker compose down` first |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | FastAPI 0.111, Python 3.12 |
| Database | PostgreSQL 16 |
| Cache / Rate Limiting | Redis 7 |
| ORM | SQLAlchemy 2.0 (async) |
| Auth | JWT (python-jose) + bcrypt |
| HTTP Proxy | httpx (async) |
| Frontend | React 18, Vite, TailwindCSS |
| Charts | Recharts |
| Container | Docker + Docker Compose |
| Reverse Proxy | Nginx |
