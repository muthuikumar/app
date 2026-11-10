"""Create & Challenge API: check, publish (server revalidated), public fetch, guest attempts, hints, completion."""
from __future__ import annotations

import asyncio
import hashlib
import json
import re
import secrets
import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, Field
from pymongo import ASCENDING, DESCENDING, IndexModel, ReturnDocument

import solver as S
from accounts import guest_hash, optional_user, require_username

SCHEMA_VERSION = "1.1"
CHECK_TIME_LIMIT = 4.0
HINT_TIME_LIMIT = 2.0
SOLVER_SLOTS = asyncio.Semaphore(4)


async def run_solver(fn, *args, **kwargs):
    try:
        async with asyncio.timeout(5):
            await SOLVER_SLOTS.acquire()
    except TimeoutError:
        raise HTTPException(503, "The puzzle checker is busy. Please try again in a moment.")
    try:
        return await asyncio.to_thread(fn, *args, **kwargs)
    finally:
        SOLVER_SLOTS.release()
MAX_HINTS = 3
TEXT_LIMITS = {"nickname": 24, "title": 48, "message": 160}

INDEXES = {
    "challenges": [
        IndexModel([("share_id", ASCENDING)], name="share_id", unique=True),
        IndexModel([("creator_hash", ASCENDING), ("created_at", DESCENDING)], name="creator_created"),
        IndexModel([("owner_user_id", ASCENDING), ("created_at", DESCENDING)], name="owner_created"),
    ],
    "attempts": [
        IndexModel([("attempt_id", ASCENDING)], name="attempt_id", unique=True),
        IndexModel([("share_id", ASCENDING), ("status", ASCENDING)], name="share_status"),
    ],
    "events": [
        IndexModel([("share_id", ASCENDING), ("type", ASCENDING), ("session_key", ASCENDING)], name="share_type_session"),
    ],
}


# ---------- models ----------
class BlackPlacement(BaseModel):
    pieceId: Literal["K1", "K2", "K3"]
    row: int = Field(ge=-20, le=20)
    col: int = Field(ge=-20, le=20)
    rotation: int = 0


class CheckIn(BaseModel):
    blackPlacements: list[BlackPlacement] = Field(max_length=6)


class PublishIn(CheckIn):
    nickname: str = ""
    title: str = ""
    message: str = ""
    remixOf: str | None = None
    creatorTimeMs: int | None = Field(default=None, ge=0, le=86_400_000)


class PiecePlacement(BaseModel):
    id: Literal["A", "B", "C", "D", "E", "F", "G", "H"]
    r: int = Field(ge=-20, le=20)
    c: int = Field(ge=-20, le=20)
    w: int = Field(ge=1, le=8)
    h: int = Field(ge=1, le=8)


class AttemptIn(BaseModel):
    nickname: str = ""


class HintIn(BaseModel):
    placements: list[PiecePlacement] = Field(default_factory=list, max_length=8)
    locked: list[str] = Field(default_factory=list, max_length=8)


class CompleteIn(BaseModel):
    placements: list[PiecePlacement] = Field(max_length=8)
    elapsedMs: int = Field(ge=0, le=86_400_000)
    moves: int = Field(ge=0, le=100_000)
    revealed: bool = False


class ConsentIn(BaseModel):
    shareConsent: bool
    nickname: str = ""


# ---------- helpers ----------
_CTRL = re.compile(r"[\x00-\x1f\x7f<>]")


def clean_text(value: str, kind: str) -> str:
    value = _CTRL.sub("", value or "")
    value = re.sub(r"\s+", " ", value).strip()
    return value[: TEXT_LIMITS[kind]]


def now() -> datetime:
    return datetime.now(timezone.utc)


def iso(dt: datetime | None) -> str | None:
    return dt.isoformat() if dt else None


class RateLimiter:
    def __init__(self) -> None:
        self.hits: dict[str, deque] = defaultdict(deque)

    def check(self, request: Request, bucket: str, limit: int, window: float = 60.0) -> None:
        # The ingress appends the real client address last; earlier entries are client-supplied.
        fwd = request.headers.get("x-forwarded-for")
        ip = fwd.split(",")[-1].strip() if fwd else (request.client.host if request.client else "?")
        q = self.hits[f"{bucket}:{ip}"]
        t = time.monotonic()
        while q and t - q[0] > window:
            q.popleft()
        if len(q) >= limit:
            raise HTTPException(429, "Too many requests — please wait a moment and try again.")
        q.append(t)


limiter = RateLimiter()


def layout_key(placements: list[BlackPlacement]) -> str:
    return "|".join(f"{p.pieceId}:{p.row},{p.col},{p.rotation}" for p in sorted(placements, key=lambda p: p.pieceId))


def obstacles_of(placements: list[dict]) -> list[dict]:
    out = []
    for p in placements:
        r, c, w, h = S.black_rect(p["pieceId"], p["row"], p["col"], p["rotation"])
        out.append({"id": p["pieceId"], "r": r, "c": c, "w": w, "h": h})
    return out


async def run_analysis(placements: list[BlackPlacement]) -> dict:
    blocked = 0
    try:
        blocked = S.validate_black_layout([p.model_dump() for p in placements])
    except S.LayoutError as e:
        return {"status": "INVALID", "error": str(e), "layoutKey": layout_key(placements)}
    res = await run_solver(S.analyse, blocked, time_limit=CHECK_TIME_LIMIT)
    return {
        "status": res.status,
        "layoutKey": layout_key(placements),
        "solutionCount": res.solution_count if res.status == S.SOLVABLE else None,
        "countKind": res.count_kind if res.status == S.SOLVABLE else None,
        "difficulty": S.difficulty_estimate(res),
        "elapsedMs": res.elapsed_ms,
        "nodes": res.nodes,
        "_solution": res.solution,
        "_blocked": blocked,
    }


def public_check(result: dict) -> dict:
    return {k: v for k, v in result.items() if not k.startswith("_")}


def public_challenge(doc: dict) -> dict:
    """Public-safe fields only — never the reference solution or creator identity hash."""
    return {
        "shareId": doc["share_id"],
        "schemaVersion": doc["schema_version"],
        "board": {"rows": doc["board_rows"], "cols": doc["board_cols"]},
        "blackPlacements": doc["black_placements"],
        "obstacles": obstacles_of(doc["black_placements"]),
        "pieces": [{"id": k, "w": w, "h": h} for k, (w, h) in S.PIECES.items()],
        "title": doc.get("title") or "",
        "creatorNickname": doc.get("creator_nickname") or "",
        "message": doc.get("message") or "",
        "difficulty": doc.get("difficulty"),
        "solutionCount": doc.get("solution_count"),
        "remixOf": doc.get("remix_of"),
        "creatorTimeMs": doc.get("creator_time_ms"),
        "createdAt": iso(doc.get("created_at")),
    }


def to_solver_placements(items: list[PiecePlacement]) -> list[S.Placement]:
    return S.to_placements([i.model_dump() for i in items])


def legal_partial(blocked: int, items: list[PiecePlacement]) -> bool:
    occ = blocked
    seen = set()
    for i in items:
        w0, h0 = S.PIECES[i.id]
        if i.id in seen or (i.w, i.h) not in {(w0, h0), (h0, w0)}:
            return False
        if i.r < 0 or i.c < 0 or i.r + i.h > S.ROWS or i.c + i.w > S.COLS:
            return False
        m = S.rect_mask(i.r, i.c, i.w, i.h)
        if m & occ:
            return False
        occ |= m
        seen.add(i.id)
    return True


def build_router(db) -> APIRouter:
    r = APIRouter(prefix="/api")

    async def get_challenge(share_id: str) -> dict:
        if not re.fullmatch(r"[A-Za-z0-9_-]{8,32}", share_id):
            raise HTTPException(404, "Challenge not found.")
        doc = await db.challenges.find_one({"share_id": share_id, "status": "published"})
        if not doc:
            raise HTTPException(404, "Challenge not found.")
        return doc

    async def get_attempt(attempt_id: str, token: str | None) -> dict:
        doc = await db.attempts.find_one({"attempt_id": attempt_id})
        if not doc or doc["player_hash"] != guest_hash(token):
            raise HTTPException(404, "Attempt not found.")
        return doc

    async def log_event(share_id: str, kind: str, session_hash: str) -> bool:
        res = await db.events.update_one(
            {"share_id": share_id, "type": kind, "session_key": session_hash[:24]},
            {"$setOnInsert": {"created_at": now()}}, upsert=True)
        return res.upserted_id is not None

    @r.post("/challenges/check")
    async def check(body: CheckIn, request: Request):
        limiter.check(request, "check", 30)
        return public_check(await run_analysis(body.blackPlacements))

    @r.post("/challenges")
    async def publish(body: PublishIn, request: Request, x_guest_token: str | None = Header(None), user: dict | None = Depends(optional_user)):
        limiter.check(request, "publish", 8)
        creator = guest_hash(x_guest_token)
        player = await require_username(db, creator, user)
        result = await run_analysis(body.blackPlacements)  # never trust a client-side check
        if result["status"] != S.SOLVABLE:
            raise HTTPException(422, {"status": result["status"], "message": result.get("error") or {
                S.UNSOLVABLE: "This layout has no solution — it cannot be published.",
                S.UNKNOWN_TIMEOUT: "The solver could not finish in time — adjust the blocks and try again.",
            }.get(result["status"], "Invalid layout.")})
        remix_of = None
        if body.remixOf and re.fullmatch(r"[A-Za-z0-9_-]{8,32}", body.remixOf):
            if await db.challenges.find_one({"share_id": body.remixOf}, {"_id": 1}):
                remix_of = body.remixOf
        solution = result["_solution"]
        doc = {
            "share_id": secrets.token_urlsafe(12),
            "schema_version": SCHEMA_VERSION,
            "board_rows": S.ROWS,
            "board_cols": S.COLS,
            "black_placements": [p.model_dump() for p in sorted(body.blackPlacements, key=lambda p: p.pieceId)],
            "reference_solution": solution,
            "solution_hash": hashlib.sha256(json.dumps(solution, sort_keys=True).encode()).hexdigest(),
            "solution_count": {"value": result["solutionCount"], "kind": result["countKind"]},
            "difficulty": result["difficulty"],
            "creator_hash": creator,
            "creator_nickname": player["username"],
            "owner_user_id": user["user_id"] if user else None,
            "title": clean_text(body.title, "title"),
            "message": clean_text(body.message, "message"),
            "remix_of": remix_of,
            "creator_time_ms": body.creatorTimeMs,
            "status": "published",
            "stats": {"opens": 0, "starts": 0, "completions": 0},
            "created_at": now(),
        }
        await db.challenges.insert_one(doc)
        return {"shareId": doc["share_id"], "path": f"/challenge/{doc['share_id']}", "challenge": public_challenge(doc)}

    @r.get("/challenges/mine")
    async def mine(x_guest_token: str | None = Header(None), user: dict | None = Depends(optional_user)):
        creator = guest_hash(x_guest_token)
        query = {"$or": [{"creator_hash": creator}, {"owner_user_id": user["user_id"]}]} if user else {"creator_hash": creator}
        docs = await db.challenges.find(query).sort("created_at", -1).to_list(100)
        out = []
        for d in docs:
            names = await db.attempts.find(
                {"share_id": d["share_id"], "status": "completed", "share_consent": True, "player_nickname": {"$ne": ""}},
                {"player_nickname": 1, "elapsed_ms": 1, "hints_used": 1, "_id": 0}).sort("completed_at", -1).to_list(20)
            out.append({**public_challenge(d), "stats": d.get("stats", {}),
                        "consentedPlayers": [{"nickname": n["player_nickname"], "elapsedMs": n.get("elapsed_ms"), "hintsUsed": n.get("hints_used")} for n in names]})
        return {"challenges": out}

    @r.get("/challenges/{share_id}")
    async def get_public(share_id: str, x_guest_token: str | None = Header(None)):
        doc = await get_challenge(share_id)
        if x_guest_token and 16 <= len(x_guest_token) <= 128 and await log_event(share_id, "opened", guest_hash(x_guest_token)):
            await db.challenges.update_one({"share_id": share_id}, {"$inc": {"stats.opens": 1}})
        return public_challenge(doc)

    @r.post("/challenges/{share_id}/attempts")
    async def start_attempt(share_id: str, body: AttemptIn, request: Request, x_guest_token: str | None = Header(None), user: dict | None = Depends(optional_user)):
        limiter.check(request, "attempt", 30)
        player = guest_hash(x_guest_token)
        profile = await require_username(db, player, user)
        await get_challenge(share_id)
        attempt = {
            "attempt_id": secrets.token_urlsafe(16), "share_id": share_id, "player_hash": player,
            "player_nickname": profile["username"], "status": "started", "started_at": now(),
            "completed_at": None, "elapsed_ms": None, "server_elapsed_ms": None, "moves": 0, "hints_used": 0,
            "hint_pieces": [], "revealed": False, "share_consent": False,
        }
        await db.attempts.insert_one(attempt)
        if await log_event(share_id, "started", player):
            await db.challenges.update_one({"share_id": share_id}, {"$inc": {"stats.starts": 1}})
        return {"attemptId": attempt["attempt_id"], "startedAt": iso(attempt["started_at"]), "maxHints": MAX_HINTS}

    @r.post("/attempts/{attempt_id}/hint")
    async def hint(attempt_id: str, body: HintIn, request: Request, x_guest_token: str | None = Header(None)):
        limiter.check(request, "hint", 40)
        att = await get_attempt(attempt_id, x_guest_token)
        if att["status"] != "started":
            raise HTTPException(409, "This attempt is already finished.")
        if att["hints_used"] >= MAX_HINTS:
            raise HTTPException(409, "No hints left.")
        ch = await get_challenge(att["share_id"])
        blocked = S.validate_black_layout(ch["black_placements"])
        if not legal_partial(blocked, body.placements):
            raise HTTPException(422, "Board state is not legal.")
        placed = {p.id: p for p in body.placements}
        locked = [i for i in body.locked if i in placed]

        target, evict = None, []
        # 1) Extend the player's own arrangement if it can still be completed.
        res = await run_solver(S.solve, blocked, fixed=to_solver_placements(body.placements), time_limit=HINT_TIME_LIMIT)
        if res.status == S.SOLVABLE:
            target = next((p for p in res.solution if p["id"] not in placed), None)
        if target is None:
            # 2) Otherwise complete around the locked pieces only, moving conflicting pieces back.
            fixed = to_solver_placements([placed[i] for i in locked])
            res = await run_solver(S.solve, blocked, fixed=fixed, time_limit=HINT_TIME_LIMIT)
            sol = res.solution if res.status == S.SOLVABLE else ch["reference_solution"]
            pending = [p for p in sol if p["id"] not in locked and not (p["id"] in placed and placed[p["id"]].model_dump() == p)]
            if not pending:
                raise HTTPException(409, "Every piece is already placed.")

            def blockers(p):
                m = S.rect_mask(p["r"], p["c"], p["w"], p["h"])
                return [q.id for q in body.placements if q.id != p["id"] and S.rect_mask(q.r, q.c, q.w, q.h) & m]
            target = next((p for p in pending if p["id"] not in placed and not blockers(p)), None) or pending[0]
            evict = [i for i in blockers(target) if i not in locked]
        await db.attempts.update_one({"attempt_id": attempt_id}, {"$inc": {"hints_used": 1}, "$push": {"hint_pieces": target["id"]}})
        return {"target": target, "evict": evict, "hintsUsed": att["hints_used"] + 1, "hintsLeft": MAX_HINTS - att["hints_used"] - 1}

    @r.post("/attempts/{attempt_id}/reveal")
    async def reveal(attempt_id: str, x_guest_token: str | None = Header(None)):
        att = await get_attempt(attempt_id, x_guest_token)
        ch = await get_challenge(att["share_id"])
        await db.attempts.update_one({"attempt_id": attempt_id}, {"$set": {"revealed": True}})
        return {"solution": ch["reference_solution"]}

    @r.post("/attempts/{attempt_id}/complete")
    async def complete(attempt_id: str, body: CompleteIn, x_guest_token: str | None = Header(None)):
        att = await get_attempt(attempt_id, x_guest_token)
        ch = await get_challenge(att["share_id"])
        if att["status"] == "completed":  # idempotent: the first recorded result is final
            return {
                "valid": True, "elapsedMs": att["elapsed_ms"], "serverElapsedMs": att["server_elapsed_ms"], "moves": att["moves"],
                "hintsUsed": att["hints_used"], "revealed": att["revealed"], "verified": False, "alreadyCompleted": True,
                "timingPolicy": "Timer starts when you tap Play and pauses while the app is in the background. Guest times are friendly/unverified.",
                "challenge": {"title": ch.get("title"), "creatorNickname": ch.get("creator_nickname"), "shareId": ch["share_id"]},
            }
        blocked = S.validate_black_layout(ch["black_placements"])
        ok, reason = S.validate_packing(blocked, [p.model_dump() for p in body.placements])
        if not ok:
            raise HTTPException(422, reason)
        first = True
        done = now()
        started = att["started_at"].replace(tzinfo=timezone.utc) if att["started_at"].tzinfo is None else att["started_at"]
        update = {"status": "completed", "completed_at": done, "elapsed_ms": body.elapsedMs, "moves": body.moves,
                  "server_elapsed_ms": int((done - started).total_seconds() * 1000), "revealed": att["revealed"] or body.revealed,
                  "final_placements": [p.model_dump() for p in body.placements]}
        new = await db.attempts.find_one_and_update({"attempt_id": attempt_id}, {"$set": update}, return_document=ReturnDocument.AFTER)
        if first:
            await db.challenges.update_one({"share_id": att["share_id"]}, {"$inc": {"stats.completions": 1}})
        return {
            "valid": True, "elapsedMs": new["elapsed_ms"], "serverElapsedMs": new["server_elapsed_ms"], "moves": new["moves"],
            "hintsUsed": new["hints_used"], "revealed": new["revealed"], "verified": False,
            "timingPolicy": "Timer starts when you tap Play and pauses while the app is in the background. Guest times are friendly/unverified.",
            "challenge": {"title": ch.get("title"), "creatorNickname": ch.get("creator_nickname"), "shareId": ch["share_id"]},
        }

    @r.post("/attempts/{attempt_id}/consent")
    async def consent(attempt_id: str, body: ConsentIn, x_guest_token: str | None = Header(None)):
        att = await get_attempt(attempt_id, x_guest_token)
        if att["status"] != "completed":
            raise HTTPException(409, "Finish the challenge first.")
        nickname = att.get("player_nickname", "")
        await db.attempts.update_one({"attempt_id": attempt_id}, {"$set": {"share_consent": body.shareConsent, "player_nickname": nickname}})
        return {"shareConsent": body.shareConsent, "nickname": nickname}

    return r
