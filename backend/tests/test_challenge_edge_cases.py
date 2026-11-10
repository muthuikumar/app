"""Edge cases for Create & Challenge API: auth token checks, illegal states, completion idempotency, no-leak on /mine."""
import os
import sys
import secrets

import pytest
import requests

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import solver as S  # noqa: E402
from tests.test_solver import ORIGINAL  # noqa: E402
from tests.test_challenge_api import API  # noqa: E402


def guest():
    h = {"X-Guest-Token": secrets.token_urlsafe(32), "X-Test-Name": "T_" + secrets.token_hex(5)}
    r = requests.post(f"{API}/players/username", json={"username": h["X-Test-Name"]}, headers=h, timeout=10)
    assert r.status_code == 200, r.text
    return h


@pytest.fixture(scope="module")
def creator():
    return guest()


@pytest.fixture(scope="module")
def share(creator):
    r = requests.post(f"{API}/challenges", json={"blackPlacements": ORIGINAL, "nickname": "TEST_edge", "title": "TEST_edge"}, headers=creator, timeout=20)
    assert r.status_code == 200, r.text
    return r.json()["shareId"]


def _solution():
    blocked = S.validate_black_layout(ORIGINAL)
    return S.solve(blocked).solution


# Invalid share ids / missing tokens
def test_invalid_ids_and_tokens(creator):
    assert requests.get(f"{API}/challenges/doesnotexist123", timeout=10).status_code == 404
    assert requests.get(f"{API}/challenges/abc%24%24def!!x", timeout=10).status_code == 404
    assert requests.get(f"{API}/challenges/mine", timeout=10).status_code == 400
    assert requests.get(f"{API}/challenges/mine", headers={"X-Guest-Token": "short"}, timeout=10).status_code == 400


# Attempt ownership, illegal hint board, consent before completion, invalid complete
def test_attempt_guards(share):
    me = guest()
    a = requests.post(f"{API}/challenges/{share}/attempts", json={"nickname": "TEST_p"}, headers=me, timeout=10).json()["attemptId"]
    other = guest()
    assert requests.post(f"{API}/attempts/{a}/hint", json={"placements": [], "locked": []}, headers=other, timeout=10).status_code == 404
    assert requests.post(f"{API}/attempts/{a}/consent", json={"shareConsent": True}, headers=me, timeout=10).status_code == 409
    bad = [{"id": "A", "r": 0, "c": 0, "w": 3, "h": 3}]  # overlaps K1 at row 0
    assert requests.post(f"{API}/attempts/{a}/hint", json={"placements": bad, "locked": []}, headers=me, timeout=10).status_code == 422
    sol = _solution()
    incomplete = sol[:-1]
    r = requests.post(f"{API}/attempts/{a}/complete", json={"placements": incomplete, "elapsedMs": 1000, "moves": 7}, headers=me, timeout=10)
    assert r.status_code == 422
    wrong = [dict(p) for p in sol]
    wrong[0]["w"], wrong[0]["h"] = 1, 1
    assert requests.post(f"{API}/attempts/{a}/complete", json={"placements": wrong, "elapsedMs": 1000, "moves": 7}, headers=me, timeout=10).status_code == 422


# Completion counts once; /mine never leaks solution or creator hash
def test_completion_idempotent_and_mine_no_leak(creator, share):
    me = guest()
    a = requests.post(f"{API}/challenges/{share}/attempts", json={"nickname": "TEST_twice"}, headers=me, timeout=10).json()["attemptId"]
    sol = _solution()
    for _ in range(2):
        r = requests.post(f"{API}/attempts/{a}/complete", json={"placements": sol, "elapsedMs": 5000, "moves": 8}, headers=me, timeout=10)
        assert r.status_code == 200 and r.json()["valid"] is True
    c = requests.post(f"{API}/attempts/{a}/consent", json={"shareConsent": True, "nickname": "TEST_twice"}, headers=me, timeout=10)
    assert c.status_code == 200
    mine = requests.get(f"{API}/challenges/mine", headers=creator, timeout=10)
    assert mine.status_code == 200
    text = mine.text
    assert "reference_solution" not in text and "creator_hash" not in text and "solution_hash" not in text
    entry = next(x for x in mine.json()["challenges"] if x["shareId"] == share)
    assert entry["stats"]["completions"] == 1
    assert any(p["nickname"] == me["X-Test-Name"] for p in entry["consentedPlayers"])
    # other guest cannot see creator's challenges
    other = requests.get(f"{API}/challenges/mine", headers=guest(), timeout=10).json()
    assert all(x["shareId"] != share for x in other["challenges"])
