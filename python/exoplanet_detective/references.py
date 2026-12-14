"""Published reference values for the target.

These numbers must only be read AFTER the discovery analysis is finished. To make that
ordering visible (and testable), nothing else in the package imports this module, and
:func:`load_references` announces when the "answer book" is opened.
"""

from __future__ import annotations

import json
from pathlib import Path

from .data import METADATA_DIR

REFERENCE_FILE = METADATA_DIR / "wasp18b_references.json"


def load_references(path: Path | str | None = None, quiet: bool = False) -> dict:
    """Load the versioned reference file (several published solutions, with sources)."""
    path = Path(path) if path else REFERENCE_FILE
    if not path.exists():
        raise FileNotFoundError(
            f"Reference file {path} not found. Re-create it with `uv run python scripts/fetch_references.py`."
        )
    refs = json.loads(path.read_text())
    if not quiet:
        print(
            f"Opened published reference values for {refs['planet']} "
            f"(file version {refs['version']}, retrieved {refs['retrieved']}). "
            "Use them to CHECK your result, never to produce it."
        )
    return refs


def primary(refs: dict) -> dict:
    """The solution used for headline comparisons (see 'primary_solution' in the file)."""
    key = refs["primary_solution"]
    return next(s for s in refs["solutions"] if s["id"] == key)


def compare(measured: float, reference: float) -> dict:
    """Absolute and percentage difference, measured minus reference."""
    diff = measured - reference
    return {
        "measured": measured,
        "reference": reference,
        "difference": diff,
        "percent": 100.0 * diff / reference if reference else float("nan"),
    }


def comparison_table(measured: dict, solution: dict) -> list[dict]:
    """Rows comparing our measurements with one published solution.

    Only quantities the solution actually reports are included.
    """
    rows = []

    def add(label, unit, ours, key):
        ref = solution.get(key)
        if ref is None or ours is None:
            return
        rows.append({"quantity": label, "unit": unit, **compare(float(ours), float(ref))})

    add("Orbital period", "days", measured.get("period_days"), "period_days")
    add("Transit depth", "%", measured.get("depth", 0) * 100, "depth_percent")
    add("Transit duration", "hours", measured.get("duration_hours"), "duration_hours")
    add("Radius ratio Rp/R*", "", measured.get("radius_ratio"), "radius_ratio")
    add("Planet radius", "R_Jup", measured.get("planet_radius_jupiter"), "planet_radius_jupiter")
    return rows
