# Iteration 13: azp (authorized party) check in clerk_auth.require_user, XFF last-hop, /api/status removal
import os
import sys

import pytest
import requests
from fastapi import HTTPException
from starlette.requests import Request

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import clerk_auth  # noqa: E402

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
SITE = BASE_URL.split("://", 1)[1]


def make_request(headers: dict) -> Request:
    raw = [(k.lower().encode(), v.encode()) for k, v in headers.items()]
    return Request({"type": "http", "method": "GET", "path": "/", "headers": raw, "client": ("10.0.0.9", 1234)})


@pytest.fixture
def fake_verify(monkeypatch):
    monkeypatch.setenv("CLERK_SECRET_KEY", os.environ.get("CLERK_SECRET_KEY") or "sk_test_dummy")
    holder = {}
    monkeypatch.setattr(clerk_auth, "verify_session_token", lambda t: holder["claims"])
    return holder


# require_user azp checks
def test_azp_matches_xfh(fake_verify):
    fake_verify["claims"] = {"sub": "user_1", "sid": "s", "azp": f"https://{SITE}"}
    u = clerk_auth.require_user(make_request({"authorization": "Bearer x", "x-forwarded-host": SITE, "host": "internal:8001"}))
    assert u["user_id"] == "user_1"


def test_azp_trailing_slash_ok(fake_verify):
    fake_verify["claims"] = {"sub": "user_1", "azp": f"https://{SITE}/"}
    assert clerk_auth.require_user(make_request({"authorization": "Bearer x", "host": SITE}))["user_id"] == "user_1"


def test_azp_mismatch_rejected(fake_verify):
    fake_verify["claims"] = {"sub": "user_1", "azp": f"https://{SITE}"}
    with pytest.raises(HTTPException) as e:
        clerk_auth.require_user(make_request({"authorization": "Bearer x", "x-forwarded-host": "evil.example.com"}))
    assert e.value.status_code == 401
    assert e.value.detail == "Session was issued for a different site"


def test_no_azp_accepted(fake_verify):
    fake_verify["claims"] = {"sub": "user_2"}
    assert clerk_auth.require_user(make_request({"authorization": "Bearer x", "host": "anything"}))["user_id"] == "user_2"


def test_missing_bearer_401(fake_verify):
    with pytest.raises(HTTPException) as e:
        clerk_auth.require_user(make_request({}))
    assert e.value.status_code == 401


# X-Forwarded-For: last hop
def test_client_ip_last_hop():
    assert clerk_auth._client_ip(make_request({"x-forwarded-for": "1.1.1.1, 2.2.2.2, 3.3.3.3"})) == "3.3.3.3"
    assert clerk_auth._client_ip(make_request({})) == "10.0.0.9"


# Demo endpoints removed
def test_status_endpoints_removed():
    assert requests.get(f"{BASE_URL}/api/status").status_code in (404, 405)
    assert requests.post(f"{BASE_URL}/api/status", json={"client_name": "TEST_x"}).status_code in (404, 405)
    r = requests.get(f"{BASE_URL}/api/")
    assert r.status_code == 200 and r.json()["message"] == "Hello World"
