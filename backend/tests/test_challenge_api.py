"""End-to-end API workflow: check → publish (server revalidation) → public fetch (no leak) → guest attempt → hint → win → remix."""
import json
import os
import secrets
import sys
from pathlib import Path

import pytest
import requests

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import solver as S  # noqa: E402
from tests.test_solver import IMPOSSIBLE, ORIGINAL  # noqa: E402


def _base_url():
    url = os.environ.get("BLOCKFIT_API_URL")
    if not url:
        for line in Path("/app/frontend/.env").read_text().splitlines():
            if line.startswith("REACT_APP_BACKEND_URL="):
                url = line.split("=", 1)[1].strip()
    return url.rstrip("/") + "/api"


API = _base_url()


def guest():
    h = {"X-Guest-Token": secrets.token_urlsafe(32), "X-Test-Name": "T_" + secrets.token_hex(5)}
    r = requests.post(f"{API}/players/username", json={"username": h["X-Test-Name"]}, headers=h, timeout=10)
    assert r.status_code == 200, r.text
    return h


@pytest.fixture(scope="module")
def creator():
    return guest()


@pytest.fixture(scope="module")
def published(creator):
    r = requests.post(f"{API}/challenges", json={"blackPlacements": ORIGINAL, "nickname": "  Puzzle <b>Maker</b>\n", "title": "Beat My Brain", "message": "x" * 500}, headers=creator, timeout=20)
    assert r.status_code == 200, r.text
    return r.json()


def test_check_states():
    ok = requests.post(f"{API}/challenges/check", json={"blackPlacements": ORIGINAL}, timeout=20).json()
    assert ok["status"] == "SOLVABLE" and ok["solutionCount"] == 12 and ok["countKind"] == "exact"
    assert not set(ok) & {"solution", "_solution", "_blocked", "reference_solution"}
    bad = requests.post(f"{API}/challenges/check", json={"blackPlacements": IMPOSSIBLE}, timeout=20).json()
    assert bad["status"] == "UNSOLVABLE"
    inv = requests.post(f"{API}/challenges/check", json={"blackPlacements": ORIGINAL[:2]}, timeout=20).json()
    assert inv["status"] == "INVALID"


def test_publish_rejects_tampered_requests(creator):
    r = requests.post(f"{API}/challenges", json={"blackPlacements": IMPOSSIBLE}, headers=creator, timeout=20)
    assert r.status_code == 422 and r.json()["detail"]["status"] == "UNSOLVABLE"
    overlap = [*ORIGINAL[:2], {"pieceId": "K3", "row": 0, "col": 1, "rotation": 0}]
    r = requests.post(f"{API}/challenges", json={"blackPlacements": overlap}, headers=creator, timeout=20)
    assert r.status_code == 422 and r.json()["detail"]["status"] == "INVALID"
    r = requests.post(f"{API}/challenges", json={"blackPlacements": ORIGINAL}, timeout=20)
    assert r.status_code == 400  # no guest token


def test_published_text_sanitised_and_id_unguessable(creator, published):
    ch = published["challenge"]
    assert len(published["shareId"]) >= 16
    assert ch["creatorNickname"] == creator["X-Test-Name"]
    assert len(ch["message"]) == 160


def test_public_api_never_leaks_solution(published):
    r = requests.get(f"{API}/challenges/{published['shareId']}", headers=guest(), timeout=20)
    assert r.status_code == 200
    body = r.json()
    text = json.dumps(body).lower()
    assert "reference" not in text and "solution_hash" not in text and "creator_hash" not in text
    assert set(body) >= {"shareId", "obstacles", "blackPlacements", "pieces", "title"}
    assert requests.get(f"{API}/challenges/doesNotExist123", timeout=20).status_code == 404


def test_guest_attempt_hint_and_alternate_packing_wins(published):
    sid = published["shareId"]
    player = guest()
    a = requests.post(f"{API}/challenges/{sid}/attempts", json={"nickname": "Friend"}, headers=player, timeout=20).json()
    aid = a["attemptId"]
    # other guests cannot touch this attempt
    assert requests.post(f"{API}/attempts/{aid}/hint", json={}, headers=guest(), timeout=20).status_code == 404

    h = requests.post(f"{API}/attempts/{aid}/hint", json={"placements": [], "locked": []}, headers=player, timeout=20).json()
    assert h["hintsUsed"] == 1 and h["target"]["id"] in S.PIECES

    blocked = S.validate_black_layout(ORIGINAL)
    all_solutions = [[p.as_dict() for p in s] for s in S.solve(blocked, max_solutions=100).extra["all"]]
    ref = requests.post(f"{API}/attempts/{aid}/reveal", headers=player, timeout=20).json()["solution"]
    alt = next(s for s in all_solutions if sorted(map(json.dumps, s)) != sorted(map(json.dumps, ref)))

    bad = requests.post(f"{API}/attempts/{aid}/complete", json={"placements": alt[:-1], "elapsedMs": 1000, "moves": 7}, headers=player, timeout=20)
    assert bad.status_code == 422
    done = requests.post(f"{API}/attempts/{aid}/complete", json={"placements": alt, "elapsedMs": 154000, "moves": 9}, headers=player, timeout=20)
    assert done.status_code == 200, done.text
    res = done.json()
    assert res["valid"] and res["elapsedMs"] == 154000 and res["moves"] == 9 and res["hintsUsed"] == 1 and res["revealed"]
    again = requests.post(f"{API}/attempts/{aid}/complete", json={"placements": alt, "elapsedMs": 1000, "moves": 1}, headers=player, timeout=20).json()
    assert again["elapsedMs"] == 154000 and again["alreadyCompleted"]  # first result is final

    c = requests.post(f"{API}/attempts/{aid}/consent", json={"shareConsent": True, "nickname": "Friend"}, headers=player, timeout=20)
    assert c.status_code == 200


def test_hint_limit_enforced_server_side(published):
    player = guest()
    aid = requests.post(f"{API}/challenges/{published['shareId']}/attempts", json={}, headers=player, timeout=20).json()["attemptId"]
    for _ in range(3):
        assert requests.post(f"{API}/attempts/{aid}/hint", json={"placements": []}, headers=player, timeout=20).status_code == 200
    assert requests.post(f"{API}/attempts/{aid}/hint", json={"placements": []}, headers=player, timeout=20).status_code == 409


def test_remix_and_my_challenges(creator, published):
    friend = guest()
    remix_layout = [ORIGINAL[0], ORIGINAL[1], {"pieceId": "K3", "row": 7, "col": 7, "rotation": 0}]
    check = requests.post(f"{API}/challenges/check", json={"blackPlacements": remix_layout}, timeout=20).json()
    if check["status"] != "SOLVABLE":
        remix_layout = ORIGINAL
    r = requests.post(f"{API}/challenges", json={"blackPlacements": remix_layout, "remixOf": published["shareId"], "nickname": "Friend"}, headers=friend, timeout=20)
    assert r.status_code == 200 and r.json()["challenge"]["remixOf"] == published["shareId"]
    mine = requests.get(f"{API}/challenges/mine", headers=creator, timeout=20).json()["challenges"]
    entry = next(c for c in mine if c["shareId"] == published["shareId"])
    assert entry["stats"]["completions"] >= 1 and entry["stats"]["opens"] >= 1
    assert entry["consentedPlayers"] and all(p["nickname"].startswith("T_") for p in entry["consentedPlayers"])
    assert all(c["shareId"] != r.json()["shareId"] for c in mine)
