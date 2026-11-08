"""BlockFit packing solver: exact cover of the open cells by the eight coloured rectangles.

Pure and deterministic (no I/O). Cells are bits of a 64-bit int, index = row * cols + col.
"""
from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Iterable

ROWS = COLS = 8

# Coloured pieces (w, h) — from Phase1 level data. Rotation by 90° allowed for all.
PIECES: dict[str, tuple[int, int]] = {
    "A": (3, 3), "B": (2, 2), "C": (3, 4), "D": (5, 2),
    "E": (2, 4), "F": (3, 2), "G": (4, 1), "H": (5, 1),
}
PIECE_ROTATION_ALLOWED = True

# Black blocks: length at rotation 0 is horizontal (w=len, h=1); 90 makes it vertical.
BLACK_PIECES: dict[str, dict] = {
    "K1": {"length": 3, "rotations": (0, 90)},
    "K2": {"length": 2, "rotations": (0, 90)},
    "K3": {"length": 1, "rotations": (0,)},
}
BLACK_AREA = sum(p["length"] for p in BLACK_PIECES.values())

SOLVABLE, UNSOLVABLE, UNKNOWN_TIMEOUT = "SOLVABLE", "UNSOLVABLE", "UNKNOWN_TIMEOUT"


class LayoutError(ValueError):
    pass


def rect_mask(r: int, c: int, w: int, h: int, cols: int = COLS) -> int:
    m = 0
    for rr in range(r, r + h):
        for cc in range(c, c + w):
            m |= 1 << (rr * cols + cc)
    return m


def black_rect(piece_id: str, row: int, col: int, rotation: int) -> tuple[int, int, int, int]:
    length = BLACK_PIECES[piece_id]["length"]
    w, h = (length, 1) if rotation == 0 else (1, length)
    return row, col, w, h


def validate_black_layout(placements: Iterable[dict], rows: int = ROWS, cols: int = COLS) -> int:
    """Returns the blocked-cell mask or raises LayoutError with a user-facing reason."""
    placements = list(placements)
    ids = [p.get("pieceId") for p in placements]
    if sorted(ids) != sorted(BLACK_PIECES):
        raise LayoutError("Place exactly K1, K2 and K3 once each.")
    mask = 0
    for p in placements:
        pid, row, col, rot = p["pieceId"], p.get("row"), p.get("col"), p.get("rotation", 0)
        if not all(isinstance(v, int) and not isinstance(v, bool) for v in (row, col, rot)):
            raise LayoutError(f"{pid}: row, col and rotation must be integers.")
        if rot not in BLACK_PIECES[pid]["rotations"]:
            raise LayoutError(f"{pid}: rotation {rot} is not allowed.")
        r, c, w, h = black_rect(pid, row, col, rot)
        if r < 0 or c < 0 or r + h > rows or c + w > cols:
            raise LayoutError(f"{pid} is outside the board.")
        m = rect_mask(r, c, w, h, cols)
        if mask & m:
            raise LayoutError(f"{pid} overlaps another black block.")
        mask |= m
    if bin(mask).count("1") != BLACK_AREA:
        raise LayoutError("Black blocks must cover exactly 6 cells.")
    if rows * cols - BLACK_AREA != sum(w * h for w, h in PIECES.values()):
        raise LayoutError("Piece areas do not match the open cells.")
    return mask


@dataclass
class Placement:
    piece: str
    r: int
    c: int
    w: int
    h: int
    mask: int

    def as_dict(self) -> dict:
        return {"id": self.piece, "r": self.r, "c": self.c, "w": self.w, "h": self.h}


def legal_placements(blocked: int, pieces: dict[str, tuple[int, int]] = PIECES, rows: int = ROWS, cols: int = COLS,
                     allow_rotation: bool = PIECE_ROTATION_ALLOWED) -> dict[str, list[Placement]]:
    out: dict[str, list[Placement]] = {}
    for pid, (w0, h0) in pieces.items():
        dims = {(w0, h0)} | ({(h0, w0)} if allow_rotation else set())
        lst = []
        for w, h in sorted(dims):
            for r in range(rows - h + 1):
                for c in range(cols - w + 1):
                    m = rect_mask(r, c, w, h, cols)
                    if not m & blocked:
                        lst.append(Placement(pid, r, c, w, h, m))
        out[pid] = lst
    return out


@dataclass
class SolveResult:
    status: str
    solution: list[dict] | None = None
    solution_count: int = 0
    count_kind: str = "unknown"  # exact | lower_bound | unknown
    nodes: int = 0
    elapsed_ms: float = 0.0
    first_solution_nodes: int | None = None
    extra: dict = field(default_factory=dict)


class _Timeout(Exception):
    pass


def solve(blocked: int, *, fixed: list[Placement] | None = None, max_solutions: int = 1, time_limit: float = 5.0,
          node_limit: int = 5_000_000, rows: int = ROWS, cols: int = COLS) -> SolveResult:
    """Exact-cover backtracking with most-constrained-empty-cell (MRV) choice.

    status: SOLVABLE (≥1 solution found), UNSOLVABLE (exhaustive search found none),
    UNKNOWN_TIMEOUT (limit reached before any solution / before exhausting the search).
    """
    fixed = fixed or []
    start = time.perf_counter()
    deadline = start + time_limit
    full = (1 << (rows * cols)) - 1
    occupied = blocked
    for f in fixed:
        occupied |= f.mask
    remaining = [p for p in PIECES if p not in {f.piece for f in fixed}]
    by_piece = {pid: [pl for pl in lst if not pl.mask & occupied] for pid, lst in legal_placements(blocked, rows=rows, cols=cols).items() if pid in remaining}
    cell_cands: list[list[Placement]] = [[] for _ in range(rows * cols)]
    for lst in by_piece.values():
        for pl in lst:
            m = pl.mask
            while m:
                low = m & -m
                cell_cands[low.bit_length() - 1].append(pl)
                m ^= low

    state = {"nodes": 0, "found": [], "first_nodes": None}
    used: set[str] = set()
    path: list[Placement] = []

    def rec(occ: int) -> bool:
        state["nodes"] += 1
        if state["nodes"] & 1023 == 0 and time.perf_counter() > deadline:
            raise _Timeout
        if state["nodes"] > node_limit:
            raise _Timeout
        if occ == full:
            if len(used) == len(remaining):
                state["found"].append([*fixed, *path])
                if state["first_nodes"] is None:
                    state["first_nodes"] = state["nodes"]
                return len(state["found"]) >= max_solutions
            return False
        # MRV: the empty cell with the fewest fitting candidates.
        best_cell, best = -1, None
        free = ~occ & full
        m = free
        while m:
            low = m & -m
            cell = low.bit_length() - 1
            m ^= low
            cands = [pl for pl in cell_cands[cell] if pl.piece not in used and not pl.mask & occ]
            if not cands:
                return False
            if best is None or len(cands) < len(best):
                best_cell, best = cell, cands
                if len(cands) == 1:
                    break
        for pl in best:
            used.add(pl.piece)
            path.append(pl)
            if rec(occ | pl.mask):
                return True
            path.pop()
            used.discard(pl.piece)
        return False

    timed_out = False
    try:
        rec(occupied)
    except _Timeout:
        timed_out = True
    elapsed = (time.perf_counter() - start) * 1000
    found = state["found"]
    res = SolveResult(status=SOLVABLE if found else (UNKNOWN_TIMEOUT if timed_out else UNSOLVABLE), nodes=state["nodes"],
                      elapsed_ms=round(elapsed, 2), first_solution_nodes=state["first_nodes"], solution_count=len(found))
    if found:
        res.solution = [p.as_dict() for p in found[0]]
    exhaustive = not timed_out and len(found) < max_solutions
    res.count_kind = "exact" if exhaustive else ("lower_bound" if found else "unknown")
    res.extra["all"] = found
    return res


def analyse(blocked: int, *, time_limit: float = 4.0, count_cap: int = 200) -> SolveResult:
    """Find one solution, then (if affordable) count solutions up to count_cap within the same budget."""
    first = solve(blocked, max_solutions=1, time_limit=time_limit)
    if first.status != SOLVABLE:
        return first
    budget = max(0.2, time_limit - first.elapsed_ms / 1000)
    counted = solve(blocked, max_solutions=count_cap, time_limit=budget)
    first.solution_count = max(1, counted.solution_count)
    first.count_kind = counted.count_kind if counted.solution_count else "unknown"
    first.extra = {}
    return first


def difficulty_estimate(res: SolveResult) -> dict:
    """Heuristic band — an estimate only, refined later from real completion data."""
    if res.status != SOLVABLE:
        return {"label": None, "basis": None}
    n = res.solution_count
    exact = res.count_kind == "exact"
    if exact and n <= 2:
        label = "Hard"
    elif exact and n <= 12:
        label = "Medium"
    else:
        label = "Easy"
    return {"label": label, "basis": f"{'exactly' if exact else 'at least'} {n} solution{'s' if n != 1 else ''}", "estimated": True}


def validate_packing(blocked: int, placements: list[dict], rows: int = ROWS, cols: int = COLS) -> tuple[bool, str]:
    """Geometric win check: all eight pieces once each, legal dims, no overlap, every open cell covered."""
    ids = [p.get("id") for p in placements]
    if sorted(ids) != sorted(PIECES):
        return False, "Every coloured piece must be placed exactly once."
    occ = 0
    for p in placements:
        try:
            r, c, w, h = (int(p[k]) for k in ("r", "c", "w", "h"))
        except (KeyError, TypeError, ValueError):
            return False, "Malformed placement."
        w0, h0 = PIECES[p["id"]]
        if (w, h) not in {(w0, h0), (h0, w0)}:
            return False, f"{p['id']} has the wrong size."
        if r < 0 or c < 0 or r + h > rows or c + w > cols:
            return False, f"{p['id']} is outside the board."
        m = rect_mask(r, c, w, h, cols)
        if m & (occ | blocked):
            return False, f"{p['id']} overlaps."
        occ |= m
    if occ | blocked != (1 << (rows * cols)) - 1:
        return False, "Some open cells are still empty."
    return True, "ok"


def to_placements(items: list[dict]) -> list[Placement]:
    return [Placement(i["id"], i["r"], i["c"], i["w"], i["h"], rect_mask(i["r"], i["c"], i["w"], i["h"])) for i in items]
