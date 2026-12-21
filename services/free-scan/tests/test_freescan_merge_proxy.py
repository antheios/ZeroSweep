"""Merge wiring guards (2026-12-21): the in-container front door must
route Free Scan paths to the engine BEFORE /api/*, and must not append
to X-Forwarded-For, or the per-IP rate limit keys on loopback and all
visitors share one bucket."""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[3]
PROXY = (ROOT / "hosting" / "proxy.mjs").read_text()
SUPERVISOR = (ROOT / "hosting" / "supervisord.conf").read_text()


def test_freescan_route_precedes_api_route():
    assert PROXY.index("FREESCAN_PATHS.has") < PROXY.index('p.startsWith("/api/")')
    for path in ("/api/scan", "/scan", "/vapt", "/poc", "/poc/pdf"):
        assert f'"{path}"' in PROXY
    assert "target: 8001" in PROXY


def test_proxy_does_not_append_xff():
    assert "x-forwarded-for" not in PROXY.lower().replace(
        "x-forwarded-for is not appended", "")


def test_supervisor_runs_engine_trust_proxy():
    assert "[program:free-scan]" in SUPERVISOR
    assert "127.0.0.1:8001" in SUPERVISOR
    assert 'SITEGUARD_TRUST_PROXY="1"' in SUPERVISOR
