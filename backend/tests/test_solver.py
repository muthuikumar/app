"""Solver correctness: solvable, unsolvable (exhaustive), timeout, validation and geometric win checks."""
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import solver as S  # noqa: E402

ORIGINAL = [
    {"pieceId": "K1", "row": 0, "col": 0, "rotation": 0},
    {"pieceId": "K2", "row": 4, "col": 2, "rotation": 90},
    {"pieceId": "K3", "row": 4, "col": 7, "rotation": 0},
]
# Legal layout (no isolated pockets) proven impossible by exhaustive search.
IMPOSSIBLE = [
    {"pieceId": "K1", "row": 2, "col": 4, "rotation": 0},
    {"pieceId": "K2", "row": 2, "col": 7, "rotation": 90},
    {"pieceId": "K3", "row": 4, "col": 0, "rotation": 0},
]
# Black Block Expert level 01 — the PDF states it has exactly one solution.
EXPERT_01 = [
    {"pieceId": "K1", "row": 0, "col": 7, "rotation": 90},
    {"pieceId": "K2", "row": 4, "col": 0, "rotation": 90},
    {"pieceId": "K3", "row": 6, "col": 4, "rotation": 0},
]


def brute_force_count(blocked):
    """Independent reference: top-left-anchor enumeration, no heuristics."""
    full = (1 << 64) - 1
    places = S.legal_placements(blocked)

    def rec(occ, used):
        if occ == full:
            return 1
        cell = (~occ & full & -(~occ & full)).bit_length() - 1
        total = 0
        for pid, lst in places.items():
            if pid in used:
                continue
            for pl in lst:
                if pl.mask & occ or not (pl.mask >> cell) & 1 or pl.r * 8 + pl.c != cell:
                    continue
                total += rec(occ | pl.mask, used | {pid})
        return total

    return rec(blocked, frozenset())


def test_geometry_areas():
    assert sum(w * h for w, h in S.PIECES.values()) == 58
    assert S.BLACK_AREA == 6


def test_black_rotation_swaps_dimensions():
    assert S.black_rect("K1", 0, 0, 0) == (0, 0, 3, 1)
    assert S.black_rect("K1", 0, 0, 90) == (0, 0, 1, 3)
    assert S.black_rect("K2", 4, 2, 90) == (4, 2, 1, 2)


@pytest.mark.parametrize("layout,reason", [
    (ORIGINAL[:2], "exactly"),
    ([*ORIGINAL[:2], {"pieceId": "K3", "row": 0, "col": 1, "rotation": 0}], "overlaps"),
    ([{"pieceId": "K1", "row": 0, "col": 6, "rotation": 0}, *ORIGINAL[1:]], "outside"),
    ([{"pieceId": "K1", "row": 7, "col": 0, "rotation": 90}, *ORIGINAL[1:]], "outside"),
    ([*ORIGINAL[:2], {"pieceId": "K3", "row": 4, "col": 7, "rotation": 90}], "rotation"),
    ([*ORIGINAL, {"pieceId": "K3", "row": 7, "col": 7, "rotation": 0}], "exactly"),
])
def test_invalid_layouts_rejected(layout, reason):
    with pytest.raises(S.LayoutError, match=reason):
        S.validate_black_layout(layout)


def test_known_solvable_fixture_and_exact_count():
    blocked = S.validate_black_layout(ORIGINAL)
    res = S.analyse(blocked)
    assert res.status == S.SOLVABLE
    ok, _ = S.validate_packing(blocked, res.solution)
    assert ok
    assert res.count_kind == "exact"
    assert res.solution_count == brute_force_count(blocked) == 12


def test_unique_expert_fixture():
    blocked = S.validate_black_layout(EXPERT_01)
    res = S.analyse(blocked)
    assert res.status == S.SOLVABLE and res.count_kind == "exact" and res.solution_count == 1
    assert S.difficulty_estimate(res)["estimated"] is True


def test_impossible_layout_is_unsolvable_after_exhaustive_search():
    blocked = S.validate_black_layout(IMPOSSIBLE)
    res = S.solve(blocked, time_limit=10)
    assert res.status == S.UNSOLVABLE
    assert brute_force_count(blocked) == 0


def test_timeout_is_unknown_never_unsolvable():
    for layout in (ORIGINAL, IMPOSSIBLE):
        res = S.solve(S.validate_black_layout(layout), node_limit=3)
        assert res.status == S.UNKNOWN_TIMEOUT
        assert res.count_kind == "unknown"


def test_count_lower_bound_when_capped():
    res = S.solve(S.validate_black_layout(ORIGINAL), max_solutions=5)
    assert res.solution_count == 5 and res.count_kind == "lower_bound"


def test_every_solution_is_a_valid_packing_and_distinct():
    blocked = S.validate_black_layout(ORIGINAL)
    res = S.solve(blocked, max_solutions=100)
    sols = [sorted((p.piece, p.r, p.c, p.w, p.h) for p in s) for s in res.extra["all"]]
    assert len({tuple(s) for s in sols}) == len(sols) == 12
    for s in res.extra["all"]:
        assert S.validate_packing(blocked, [p.as_dict() for p in s])[0]


def test_validate_packing_rejects_bad_boards():
    blocked = S.validate_black_layout(ORIGINAL)
    sol = S.solve(blocked).solution
    assert not S.validate_packing(blocked, sol[:-1])[0]
    moved = [dict(p) for p in sol]
    moved[0]["r"] = 0
    moved[0]["c"] = 0
    assert not S.validate_packing(blocked, moved)[0]
    wrong = [dict(p) for p in sol]
    wrong[0]["w"] = 1
    assert not S.validate_packing(blocked, wrong)[0]


def test_solver_with_fixed_pieces():
    blocked = S.validate_black_layout(ORIGINAL)
    sol = S.solve(blocked).solution
    fixed = S.to_placements(sol[:3])
    res = S.solve(blocked, fixed=fixed)
    assert res.status == S.SOLVABLE
    assert S.validate_packing(blocked, res.solution)[0]
