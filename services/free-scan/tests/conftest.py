"""Isolate tests from any operator rate-limit file on this machine:
the engine reads FREESCAN_RATE_LIMIT_FILE per scan, and a leftover
file from the API tests would change the limit under test."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import app as _sg_app  # noqa: E402

_sg_app._RATE_LIMIT_FILE = os.path.join(
    os.path.dirname(__file__), ".no-operator-rate-limits.json")
