"""Iter7 security fixes: SEC-002 (Bearer-only auth, no CORS credentials) and SEC-003 (solver semaphore / 503 when busy)."""
import asyncio
import os
import secrets
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import pytest
import requests

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from tests.test_solver import ORIGINAL, IMPOSSIBLE, EXPERT_01  # noqa: E402
from tests.test_challenge_api import API  # noqa: E402
from tests.test_accounts import bapi, tok  # noqa: E402


@pytest.fixture(scope="module")
def clerk_jwt():
    u = bapi("/users", {"email_address": [f"gd7{secrets.token_hex(4)}+clerk_test@example.com"], "password": "Test-pass-12345!", "skip_password_checks": True})
    s = bapi("/sessions", {"user_id": u["id"]})
    return bapi(f"/sessions/{s['id']}/tokens", {"expires_in_seconds": 600})["jwt"]


# SEC-002: cookie-only auth must be rejected
class TestBearerOnly:
    def test_progress_cookie_only_401(self, clerk_jwt):
        r = requests.put(f"{API}/account/progress", json={}, cookies={"__session": clerk_jwt}, timeout=10)
        assert r.status_code == 401

    def test_link_cookie_only_401(self, clerk_jwt):
        r = requests.post(f"{API}/account/link", headers=tok(), cookies={"__session": clerk_jwt}, timeout=10)
        assert r.status_code == 401

    def test_progress_bearer_200(self, clerk_jwt):
        r = requests.put(f"{API}/account/progress", json={}, headers={"Authorization": f"Bearer {clerk_jwt}"}, timeout=10)
        assert r.status_code == 200, r.text
        assert "progress" in r.json()

    def test_link_bearer_200(self, clerk_jwt):
        h = tok()
        name = "S7_" + secrets.token_hex(4)
        assert requests.post(f"{API}/players/username", json={"username": name}, headers=h, timeout=10).status_code == 200
        r = requests.post(f"{API}/account/link", headers={**h, "Authorization": f"Bearer {clerk_jwt}"}, timeout=10)
        assert r.status_code == 200, r.text
        assert r.json()["signedIn"] is True

    def test_bearer_and_garbage_cookie_ok(self, clerk_jwt):
        r = requests.put(f"{API}/account/progress", json={}, headers={"Authorization": f"Bearer {clerk_jwt}"},
                         cookies={"__session": "garbage"}, timeout=10)
        assert r.status_code == 200


# SEC-002: CORS without credentials
class TestCors:
    def test_preflight_foreign_origin_no_credentials(self):
        r = requests.options(f"{API}/account/progress", headers={
            "Origin": "https://evil.example.com", "Access-Control-Request-Method": "PUT",
            "Access-Control-Request-Headers": "authorization,content-type"}, timeout=10)
        print("preflight", r.status_code, dict(r.headers))
        assert r.headers.get("access-control-allow-credentials", "").lower() != "true"

    def test_simple_get_foreign_origin_no_credentials(self):
        r = requests.get(f"{API}/players/check", params={"username": "abcde"}, headers={"Origin": "https://evil.example.com"}, timeout=10)
        assert r.headers.get("access-control-allow-credentials", "").lower() != "true"


# SEC-003: solver concurrency
class TestSolverConcurrency:
    def test_single_check_solvable(self):
        r = requests.post(f"{API}/challenges/check", json={"blackPlacements": ORIGINAL}, timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert d["status"] == "SOLVABLE" and d["difficulty"]["label"] == "Medium"

    def test_concurrent_checks_no_500(self):
        layouts = [ORIGINAL, IMPOSSIBLE, EXPERT_01] * 4

        def go(lay):
            t = time.time()
            r = requests.post(f"{API}/challenges/check", json={"blackPlacements": lay}, timeout=40)
            return r.status_code, round(time.time() - t, 2), r.text[:80]

        with ThreadPoolExecutor(12) as ex:
            res = list(ex.map(go, layouts))
        print("concurrent:", res)
        codes = [c for c, _, _ in res]
        assert all(c in (200, 503) for c in codes), res
        assert codes.count(200) >= 4
        # still responsive afterwards
        r = requests.post(f"{API}/challenges/check", json={"blackPlacements": ORIGINAL}, timeout=20)
        assert r.status_code in (200, 429)


# SEC-003: in-process semaphore saturation -> 503, slots released
def test_run_solver_saturation_unit():
    import challenges as C
    from fastapi import HTTPException

    async def main():
        C.SOLVER_SLOTS = asyncio.Semaphore(4)
        results = await asyncio.gather(*[C.run_solver(time.sleep, 6) for _ in range(5)], return_exceptions=True)
        busy = [r for r in results if isinstance(r, HTTPException)]
        assert len(busy) == 1 and busy[0].status_code == 503 and "busy" in busy[0].detail
        assert C.SOLVER_SLOTS._value == 4  # all slots released
        assert await C.run_solver(lambda: 42) == 42

    asyncio.run(main())
