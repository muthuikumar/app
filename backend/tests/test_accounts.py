"""Usernames gate challenges; optional Clerk sign-in links device data and syncs progress."""
import json
import os
import secrets
import sys
import urllib.request

import pytest
import requests
from dotenv import load_dotenv

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from tests.test_solver import ORIGINAL  # noqa: E402
from tests.test_challenge_api import API  # noqa: E402

load_dotenv("/app/backend/.env")


def tok():
    return {"X-Guest-Token": secrets.token_urlsafe(32)}


def bapi(path, body):
    req = urllib.request.Request("https://api.clerk.com/v1" + path, data=json.dumps(body).encode(), method="POST",
                                 headers={"Authorization": "Bearer " + os.environ["CLERK_SECRET_KEY"], "Content-Type": "application/json", "User-Agent": "emergent-test"})
    return json.load(urllib.request.urlopen(req))


@pytest.fixture(scope="module")
def clerk_user():
    u = bapi("/users", {"email_address": [f"gd{secrets.token_hex(4)}+clerk_test@example.com"], "password": "Test-pass-12345!", "skip_password_checks": True})
    def token():
        s = bapi("/sessions", {"user_id": u["id"]})
        return bapi(f"/sessions/{s['id']}/tokens", {"expires_in_seconds": 600})["jwt"]
    return token


def test_username_rules_and_uniqueness():
    h = tok()
    assert requests.post(f"{API}/players/username", json={"username": "ab"}, headers=h).status_code == 422
    assert requests.post(f"{API}/players/username", json={"username": "bad name!"}, headers=h).status_code == 422
    assert requests.post(f"{API}/players/username", json={"username": "xxfuckxx"}, headers=h).status_code == 422
    name = "U_" + secrets.token_hex(4)
    assert requests.post(f"{API}/players/username", json={"username": name}, headers=h).status_code == 200
    assert requests.post(f"{API}/players/username", json={"username": name.upper()}, headers=tok()).status_code == 409
    assert requests.get(f"{API}/players/check", params={"username": name.lower()}).json()["available"] is False
    assert requests.get(f"{API}/players/me", headers=h).json()["username"] == name


def test_publish_and_play_require_username():
    h = tok()
    r = requests.post(f"{API}/challenges", json={"blackPlacements": ORIGINAL}, headers=h, timeout=20)
    assert r.status_code == 409 and r.json()["detail"]["status"] == "USERNAME_REQUIRED"
    name = "C_" + secrets.token_hex(4)
    requests.post(f"{API}/players/username", json={"username": name}, headers=h)
    pub = requests.post(f"{API}/challenges", json={"blackPlacements": ORIGINAL, "nickname": "spoof"}, headers=h, timeout=20)
    assert pub.status_code == 200 and pub.json()["challenge"]["creatorNickname"] == name
    sid = pub.json()["shareId"]
    assert requests.post(f"{API}/challenges/{sid}/attempts", json={}, headers=tok()).status_code == 409


def test_account_link_sync_and_mine(clerk_user):
    assert requests.put(f"{API}/account/progress", json={}).status_code == 401
    h = tok()
    name = "A_" + secrets.token_hex(4)
    requests.post(f"{API}/players/username", json={"username": name}, headers=h)
    sid = requests.post(f"{API}/challenges", json={"blackPlacements": ORIGINAL}, headers=h, timeout=20).json()["shareId"]
    auth = {**h, "Authorization": f"Bearer {clerk_user()}"}
    assert requests.post(f"{API}/account/link", headers=auth).json() == {"username": name, "signedIn": True}
    other = {**tok(), "Authorization": f"Bearer {clerk_user()}"}  # a new device, same account
    assert requests.get(f"{API}/players/me", headers=other).json()["username"] == name
    assert any(c["shareId"] == sid for c in requests.get(f"{API}/challenges/mine", headers=other).json()["challenges"])
    a = requests.put(f"{API}/account/progress", headers=auth, json={
        "progress": {"levels": {"l1": {"completed": True, "stars": 2, "bestTime": 50, "bestMoves": 9}}, "lastLevel": 1},
        "daily": {"streak": 2, "best": 2, "lastDate": "2026-06-01", "days": {"2026-06-01": {"stars": 3, "time": 40, "moves": 8}}}}).json()
    b = requests.put(f"{API}/account/progress", headers=other, json={
        "progress": {"levels": {"l1": {"completed": True, "stars": 3, "bestTime": 70, "bestMoves": 7}, "l2": {"completed": True, "stars": 1, "bestTime": 9, "bestMoves": 9}}, "lastLevel": 0},
        "daily": {"streak": 1, "best": 4, "lastDate": "2026-05-20", "days": {}}}).json()
    assert a["progress"]["levels"]["l1"]["stars"] == 2
    assert b["progress"]["levels"]["l1"] == {"completed": True, "stars": 3, "bestTime": 50, "bestMoves": 7}
    assert "l2" in b["progress"]["levels"] and b["progress"]["lastLevel"] == 1
    assert b["daily"]["streak"] == 2 and b["daily"]["best"] == 4 and "2026-06-01" in b["daily"]["days"]
