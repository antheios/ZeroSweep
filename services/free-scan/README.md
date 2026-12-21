# Free Scan engine (merged SiteGuard)

The 42-check passive surface scanner behind the signed-out home page.
Merged into ZeroSweep 2026-12-21; formerly the separate SiteGuard repo
+ estate systemd service.

- Runs inside the ZeroSweep container under supervisord
  (`hosting/supervisord.conf`, program `free-scan`), gunicorn on
  127.0.0.1:8001 (8000 is the AI service).
- `hosting/proxy.mjs` routes `/api/scan /scan /vapt /poc /poc/pdf`
  here, before the `/api/*` Nest route. Headers forwarded untouched:
  Caddy appends the real client IP as the last X-Forwarded-For hop
  and the per-IP rate limit (10 scans/hour) keys on it.
  `SITEGUARD_TRUST_PROXY=1` is set in supervisord.
- Optional env: `FREESCAN_SECRET_KEY` (stable PoC signing key;
  random per boot if unset), `SITEGUARD_MAX_CONCURRENT_SCANS` (2).
- Free tier = results only via `/api/scan`. `/scan`, `/poc`,
  `/poc/pdf` answer 410 with the deep-scan pitch; PDF builder code
  stays for the paid tier. `/vapt` is the legacy page.
- Tests: `python -m pytest services/free-scan/tests -q`
  (needs requirements.txt + pytest).
