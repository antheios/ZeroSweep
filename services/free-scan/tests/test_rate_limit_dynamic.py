"""Operator rate limit (Platform Ops): engine reads shared JSON file."""
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import app as sg_app  # noqa: E402


def test_dynamic_limit_from_shared_file(tmp_path, monkeypatch):
    cfg = tmp_path / "rate.json"
    monkeypatch.setattr(sg_app, "_RATE_LIMIT_FILE", str(cfg))
    sg_app._hits.clear()
    # No file: safe default.
    assert sg_app._rate_limit() == 10
    # Operator raises to 3 for the test: bucket follows the file.
    cfg.write_text(json.dumps({"freeScanPerHour": 3}))
    assert sg_app._rate_limit() == 3
    assert [sg_app._rate_ok("203.0.113.9") for _ in range(4)] == [True, True, True, False]
    # Raising again admits more without restart.
    cfg.write_text(json.dumps({"freeScanPerHour": 5}))
    assert sg_app._rate_ok("203.0.113.9") is True
    # Corrupt / out-of-bounds values fall back to default 10.
    cfg.write_text("{nope")
    assert sg_app._rate_limit() == 10
    cfg.write_text(json.dumps({"freeScanPerHour": 9999}))
    assert sg_app._rate_limit() == 10
    sg_app._hits.clear()
