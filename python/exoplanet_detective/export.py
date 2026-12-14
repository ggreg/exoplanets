"""Writers: the machine-readable research report and the website dataset."""

from __future__ import annotations

import json
import math
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np

from . import __version__

REPORT_SCHEMA = "exoplanet-detective/report/v1"


def _clean(obj: Any) -> Any:
    """Make an object JSON-safe: NumPy -> Python, NaN/inf -> None."""
    if isinstance(obj, dict):
        return {str(k): _clean(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_clean(v) for v in obj]
    if isinstance(obj, np.ndarray):
        return _clean(obj.tolist())
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (float, np.floating)):
        v = float(obj)
        return v if math.isfinite(v) else None
    if isinstance(obj, (np.bool_,)):
        return bool(obj)
    return obj


def write_json(path: Path | str, obj: Any, indent: int | None = 2) -> Path:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(_clean(obj), indent=indent, allow_nan=False) + "\n")
    return path


def round_list(values, digits: int) -> list:
    """Round an array for compact JSON; NaN becomes None."""
    out = []
    for v in np.asarray(values, float):
        out.append(round(float(v), digits) if math.isfinite(v) else None)
    return out


def build_report(
    *,
    author: str,
    product_meta: dict,
    processing_log: list[dict],
    bls_settings: dict,
    bls_peaks: list[dict],
    measured: dict,
    stellar_radius: dict,
    planet_radius: dict,
    manual_estimate: dict | None = None,
    comparison: list[dict] | None = None,
    reference_source: str | None = None,
    limitations: list[str] | None = None,
    open_questions: list[str] | None = None,
    figures: list[str] | None = None,
    notes: str | None = None,
) -> dict:
    """Assemble the research report. Every number comes from the arguments, i.e. from
    the analysis that was actually run -- nothing is filled in from references."""
    slim = {k: v for k, v in measured.items() if k not in {"transits", "fit", "ephemeris"}}
    return {
        "schema": REPORT_SCHEMA,
        "generated_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "generator": f"exoplanet_detective {__version__} (Python)",
        "author": author,
        "target": {
            "name": product_meta.get("target"),
            "tic_id": product_meta.get("tic_id"),
            "ra_deg": product_meta.get("ra_deg"),
            "dec_deg": product_meta.get("dec_deg"),
        },
        "observations": {
            "telescope": "TESS (Transiting Exoplanet Survey Satellite), NASA",
            "sector": product_meta.get("sector"),
            "camera": product_meta.get("camera"),
            "ccd": product_meta.get("ccd"),
            "start_utc": product_meta.get("date_obs_start"),
            "end_utc": product_meta.get("date_obs_end"),
            "exposure_seconds": product_meta.get("exposure_seconds"),
            "pipeline": product_meta.get("pipeline"),
            "flux_column": product_meta.get("flux_column"),
            "product_file": product_meta.get("filename"),
            "archive": "MAST (Mikulski Archive for Space Telescopes)",
            "loaded_from": product_meta.get("loaded_from"),
        },
        "processing": processing_log,
        "period_search": {"settings": bls_settings, "peaks": bls_peaks},
        "manual_estimate": manual_estimate,
        "measurements": slim,
        "individual_transits": measured.get("transits"),
        "stellar_radius_input": stellar_radius,
        "planet_radius": planet_radius,
        "comparison_with_published": {"source": reference_source, "rows": comparison},
        "figures": figures or [],
        "limitations": limitations or [],
        "open_questions": open_questions or [],
        "notes": notes,
    }
