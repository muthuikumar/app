"""Iteration 6 regression: check difficulty labels, INVALID layouts (run_analysis blocked=0 fix), username gate, publish/play flow."""
import os
import secrets
import sys

import pytest
import requests

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from tests.test_solver import EXPERT_01, IMPOSSIBLE, ORIGINAL  # noqa: E402
from tests.test_challenge_api import API  # noqa: E402

EASY = [{"pieceId": "K1", "row": 0, "col": 0, "rotation": 0},
        {"pieceId": "K2", "row": 4, "col": 2, "rotation": 90},
        {"pieceId": "K3", "row": 0, "col": 7, "rotation": 0}]
# Solution for ORIGINAL is fetched via solver for completion test
import solver as S  # noqa: E402


def tok():
    return {"X-Guest-Token": secrets.token_urlsafe(32)}


def check(layout):
    return requests.post(f"{API}/challenges/check", json={"blackPlacements": layout}, timeout=20)


# --- check: difficulty labels ---
@pytest.mark.parametrize("layout,label,count", [(EXPERT_01, "Hard", 1), (ORIGINAL, "Medium", 12), (EASY, "Easy", None)])
def test_check_difficulty_labels(layout, label, count):
    r = check(layout)
    assert r.status_code == 200
    d = r.json()
    assert d["status"] == "SOLVABLE"
    assert d["difficulty"]["label"] == label
    assert d["difficulty"]["estimated"] is True
    if count:
        assert d["solutionCount"] == count and d["countKind"] == "exact"
    assert "_solution" not in d and "_blocked" not in d


def test_check_unsolvable_has_null_label():
    d = check(IMPOSSIBLE).json()
    assert d["status"] == "UNSOLVABLE" and d["difficulty"]["label"] is None and d["solutionCount"] is None


# --- check: INVALID never crashes ---
@pytest.mark.parametrize("layout", [
    [],
    ORIGINAL[:2],
    [*ORIGINAL[:2], {"pieceId": "K3", "row": 0, "col": 1, "rotation": 0}],
    [{"pieceId": "K1", "row": 0, "col": 6, "rotation": 0}, *ORIGINAL[1:]],
    [*ORIGINAL[:2], {"pieceId": "K3", "row": 4, "col": 7, "rotation": 90}],
    [*ORIGINAL[:2], {"pieceId": "K2", "row": 7, "col": 7, "rotation": 0}],
    [{"pieceId": "K1", "row": -1, "col": 0, "rotation": 0}, *ORIGINAL[1:]],
])
def test_check_invalid_layouts(layout):
    r = check(layout)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["status"] == "INVALID" and isinstance(d["error"], str) and d["error"]


def test_check_schema_rejects_bad_piece():
    assert check([{"pieceId": "K9", "row": 0, "col": 0, "rotation": 0}]).status_code == 422


# --- usernames ---
@pytest.mark.parametrize("name", ["ab", "a" * 17, "bad name", "bad-name", "héllo", "xAdminx", "GridDare1"])
def test_username_rejected(name):
    r = requests.post(f"{API}/players/username", json={"username": name}, headers=tok(), timeout=10)
    assert r.status_code == 422
    c = requests.get(f"{API}/players/check", params={"username": name}, timeout=10).json()
    assert c["available"] is False and c["reason"]


def test_username_requires_guest_token():
    assert requests.post(f"{API}/players/username", json={"username": "T_" + secrets.token_hex(3)}, timeout=10).status_code == 400


def test_username_duplicate_and_change():
    h = tok()
    name = "T6_" + secrets.token_hex(4)
    assert requests.get(f"{API}/players/check", params={"username": name}, timeout=10).json() == {"available": True, "reason": None}
    assert requests.post(f"{API}/players/username", json={"username": name}, headers=h, timeout=10).json()["username"] == name
    r = requests.post(f"{API}/players/username", json={"username": name.lower()}, headers=tok(), timeout=10)
    assert r.status_code == 409
    # same device may rename itself; re-claim own name in different case allowed
    new = name + "x"
    assert requests.post(f"{API}/players/username", json={"username": new}, headers=h, timeout=10).status_code == 200
    assert requests.get(f"{API}/players/me", headers=h, timeout=10).json() == {"username": new, "signedIn": False}
    # old name freed
    assert requests.get(f"{API}/players/check", params={"username": name}, timeout=10).json()["available"] is True


def test_players_me_without_username():
    assert requests.get(f"{API}/players/me", headers=tok(), timeout=10).json() == {"username": None, "signedIn": False}


def test_account_endpoints_need_auth():
    assert requests.put(f"{API}/account/progress", json={}, timeout=10).status_code == 401
    assert requests.post(f"{API}/account/link", headers=tok(), timeout=10).status_code == 401
    bad = {**tok(), "Authorization": "Bearer not-a-jwt"}
    assert requests.get(f"{API}/players/me", headers=bad, timeout=10).status_code == 401


# --- publish -> play full flow ---
def test_publish_gate_then_full_attempt_flow():
    h = tok()
    r = requests.post(f"{API}/challenges", json={"blackPlacements": ORIGINAL, "title": "TEST iter6"}, headers=h, timeout=20)
    assert r.status_code == 409 and r.json()["detail"]["status"] == "USERNAME_REQUIRED"
    name = "T6c_" + secrets.token_hex(3)
    requests.post(f"{API}/players/username", json={"username": name}, headers=h, timeout=10)
    pub = requests.post(f"{API}/challenges", json={"blackPlacements": ORIGINAL, "title": "TEST iter6"}, headers=h, timeout=20)
    assert pub.status_code == 200, pub.text
    sid = pub.json()["shareId"]
    assert pub.json()["path"] == f"/challenge/{sid}"
    pc = requests.get(f"{API}/challenges/{sid}", timeout=10).json()
    assert pc["creatorNickname"] == name and pc["difficulty"]["label"] == "Medium"
    assert not {"reference_solution", "solution_hash", "creator_hash", "_id", "owner_user_id"} & set(pc)
    # player without username blocked
    p = tok()
    r = requests.post(f"{API}/challenges/{sid}/attempts", json={}, headers=p, timeout=10)
    assert r.status_code == 409 and r.json()["detail"]["status"] == "USERNAME_REQUIRED"
    pname = "T6p_" + secrets.token_hex(3)
    requests.post(f"{API}/players/username", json={"username": pname}, headers=p, timeout=10)
    at = requests.post(f"{API}/challenges/{sid}/attempts", json={}, headers=p, timeout=10)
    assert at.status_code == 200 and at.json()["maxHints"] == 3
    aid = at.json()["attemptId"]
    hint = requests.post(f"{API}/attempts/{aid}/hint", json={"placements": [], "locked": []}, headers=p, timeout=15)
    assert hint.status_code == 200 and hint.json()["hintsLeft"] == 2 and hint.json()["target"]["id"] in S.PIECES
    sol = S.analyse(S.validate_black_layout(ORIGINAL)).solution
    done = requests.post(f"{API}/attempts/{aid}/complete", json={"placements": sol, "elapsedMs": 30000, "moves": 8}, headers=p, timeout=15)
    assert done.status_code == 200 and done.json()["valid"] is True and done.json()["hintsUsed"] == 1
    assert done.json()["challenge"]["creatorNickname"] == name
    cons = requests.post(f"{API}/attempts/{aid}/consent", json={"shareConsent": True}, headers=p, timeout=10).json()
    assert cons["nickname"] == pname
