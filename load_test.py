import urllib.request
import urllib.error
import time

API_KEY = "gw_aojAms58POXZzvCg7l3pe2ImanQyBRKGYx9XMiXiTmQ"
URL     = "http://localhost/gateway/jsonplaceholder/posts/1"
TOTAL   = 80

ok = limited = err = 0

print("=" * 60)
print("  API Gateway Load Test — 80 requests")
print(f"  Target : {URL}")
print(f"  Key    : {API_KEY[:12]}...")
print("=" * 60)
print()

for i in range(1, TOTAL + 1):
    req = urllib.request.Request(URL, headers={"X-Api-Key": API_KEY})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            status    = r.status
            remaining = r.headers.get("X-RateLimit-Remaining", "-")
            limit_h   = r.headers.get("X-RateLimit-Limit",     "-")
            adaptive  = r.headers.get("X-Adaptive-Factor",     "-")
            ok += 1
            tag = "[OK ]"
    except urllib.error.HTTPError as e:
        status    = e.code
        remaining = e.headers.get("X-RateLimit-Remaining", "-")
        limit_h   = e.headers.get("X-RateLimit-Limit",     "-")
        adaptive  = e.headers.get("X-Adaptive-Factor",     "-")
        if status == 429:
            limited += 1; tag = "[429]"
        else:
            err += 1;     tag = "[ERR]"
    except Exception as ex:
        status = "EXC"; remaining = limit_h = adaptive = "-"
        err += 1; tag = "[EXC]"
        print(f"  {tag} #{i:02d}  {ex}")
        continue

    print(f"  {tag} #{i:02d}  status={status}  remaining={remaining}/{limit_h}  adaptive={adaptive}")

print()
print("=" * 60)
print("  SUMMARY")
print(f"  Total     : {TOTAL}")
print(f"  OK (2xx)  : {ok}")
print(f"  429       : {limited}  (rate-limited)")
print(f"  Errors    : {err}")
print("=" * 60)
