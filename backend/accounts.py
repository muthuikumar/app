"""Usernames (required before creating or playing a challenge) and optional account sync."""
from __future__ import annotations

import hashlib
import re
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, Field
from pymongo import ASCENDING, IndexModel
from pymongo.errors import DuplicateKeyError

from clerk_auth import require_user

USERNAME_RE = re.compile(r"^[A-Za-z0-9_]{3,16}$")
BLOCKED = {"fuck", "shit", "bitch", "cunt", "dick", "pussy", "nigg", "fag", "slut", "whore", "rape", "nazi", "porn", "asshole", "bastard", "admin", "griddare", "moderator"}

INDEXES = {
    "players": [
        IndexModel([("username_lower", ASCENDING)], name="username_lower", unique=True),
        IndexModel([("guest_hash", ASCENDING)], name="guest_hash"),
        IndexModel([("user_id", ASCENDING)], name="user_id", unique=True, partialFilterExpression={"user_id": {"$type": "string"}}),
    ],
    "user_progress": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True)],
}


def guest_hash(token: str | None) -> str:
    if not token or not (16 <= len(token) <= 128):
        raise HTTPException(400, "Missing or invalid guest token.")
    return hashlib.sha256(token.encode()).hexdigest()


def optional_user(request: Request) -> dict | None:
    if not request.headers.get("authorization", "").lower().startswith("bearer "):
        return None
    return require_user(request)


def username_problem(name: str) -> str | None:
    if not USERNAME_RE.fullmatch(name):
        return "Use 3–16 letters, numbers or underscores."
    low = name.lower()
    if any(b in low for b in BLOCKED):
        return "That username isn't allowed — try another."
    return None


async def find_player(db, guest: str, user: dict | None) -> dict | None:
    if user:
        doc = await db.players.find_one({"user_id": user["user_id"]})
        if doc:
            return doc
    return await db.players.find_one({"guest_hash": guest, "user_id": None}) or (
        None if user else await db.players.find_one({"guest_hash": guest}))


async def require_username(db, guest: str, user: dict | None) -> dict:
    doc = await find_player(db, guest, user)
    if not doc:
        raise HTTPException(409, {"status": "USERNAME_REQUIRED", "message": "Create a username first."})
    return doc


# ---------- progress merge ----------
def merge_levels(a: dict, b: dict) -> dict:
    out = dict(a)
    for k, r in b.items():
        p = out.get(k)
        if not isinstance(r, dict):
            continue
        out[k] = r if not p else {
            "completed": bool(p.get("completed") or r.get("completed")),
            "stars": max(p.get("stars", 0), r.get("stars", 0)),
            "bestTime": min(p.get("bestTime", 10**9), r.get("bestTime", 10**9)),
            "bestMoves": min(p.get("bestMoves", 10**9), r.get("bestMoves", 10**9)),
        }
    return out


def merge_days(a: dict, b: dict) -> dict:
    out = dict(a)
    for k, r in b.items():
        p = out.get(k)
        out[k] = r if not p else {"stars": max(p["stars"], r["stars"]), "time": min(p["time"], r["time"]), "moves": min(p["moves"], r["moves"])}
    return out


def merge_daily(a: dict, b: dict) -> dict:
    la, lb = a.get("lastDate") or "", b.get("lastDate") or ""
    lead = a if (la, a.get("streak", 0)) >= (lb, b.get("streak", 0)) else b
    return {"streak": lead.get("streak", 0), "lastDate": lead.get("lastDate"),
            "best": max(a.get("best", 0), b.get("best", 0), lead.get("streak", 0)),
            "days": merge_days(a.get("days") or {}, b.get("days") or {})}


class UsernameIn(BaseModel):
    username: str = Field(max_length=32)


class SyncIn(BaseModel):
    progress: dict = Field(default_factory=dict)
    daily: dict = Field(default_factory=dict)


def build_accounts_router(db) -> APIRouter:
    r = APIRouter(prefix="/api")

    def me_out(doc: dict | None, user: dict | None) -> dict:
        return {"username": doc["username"] if doc else None, "signedIn": bool(user)}

    @r.get("/players/check")
    async def check(username: str = ""):
        username = username.strip()
        problem = username_problem(username)
        if problem:
            return {"available": False, "reason": problem}
        taken = await db.players.find_one({"username_lower": username.lower()}, {"_id": 1})
        return {"available": not taken, "reason": "That username is taken." if taken else None}

    @r.get("/players/me")
    async def me(user: dict | None = Depends(optional_user), x_guest_token: str | None = Header(None)):
        return me_out(await find_player(db, guest_hash(x_guest_token), user), user)

    @r.post("/players/username")
    async def claim(body: UsernameIn, user: dict | None = Depends(optional_user), x_guest_token: str | None = Header(None)):
        guest = guest_hash(x_guest_token)
        name = body.username.strip()
        problem = username_problem(name)
        if problem:
            raise HTTPException(422, problem)
        doc = await find_player(db, guest, user)
        fields = {"username": name, "username_lower": name.lower()}
        try:
            if doc:
                await db.players.update_one({"_id": doc["_id"]}, {"$set": fields})
            else:
                await db.players.insert_one({**fields, "guest_hash": guest, "user_id": user["user_id"] if user else None,
                                             "created_at": datetime.now(timezone.utc)})
        except DuplicateKeyError:
            raise HTTPException(409, "That username is taken.")
        return {"username": name, "signedIn": bool(user)}

    @r.post("/account/link")
    async def link(user: dict = Depends(require_user), x_guest_token: str | None = Header(None)):
        guest = guest_hash(x_guest_token)
        uid = user["user_id"]
        mine = await db.players.find_one({"user_id": uid})
        device = await db.players.find_one({"guest_hash": guest, "user_id": None})
        if not mine and device:
            await db.players.update_one({"_id": device["_id"]}, {"$set": {"user_id": uid}})
            mine = {**device, "user_id": uid}
        elif mine and device:
            await db.players.delete_one({"_id": device["_id"]})  # the account's username wins
        await db.challenges.update_many({"creator_hash": guest, "owner_user_id": None}, {"$set": {"owner_user_id": uid}})
        if mine:
            await db.challenges.update_many({"owner_user_id": uid}, {"$set": {"creator_nickname": mine["username"]}})
        return me_out(mine, user)

    @r.put("/account/progress")
    async def sync(body: SyncIn, user: dict = Depends(require_user)):
        uid = user["user_id"]
        saved = await db.user_progress.find_one({"user_id": uid}) or {}
        sp, sd = saved.get("progress") or {}, saved.get("daily") or {}
        progress = {"levels": merge_levels(sp.get("levels") or {}, body.progress.get("levels") or {}),
                    "lastLevel": max(int(sp.get("lastLevel") or 0), int(body.progress.get("lastLevel") or 0))}
        daily = merge_daily(sd, body.daily)
        await db.user_progress.update_one({"user_id": uid}, {"$set": {"progress": progress, "daily": daily,
                                          "updated_at": datetime.now(timezone.utc)}}, upsert=True)
        return {"progress": progress, "daily": daily}

    return r
