"""The complete discovery pipeline in one call.

    raw light curve -> clean -> blind BLS search -> measure -> (re-detrend with our own
    transit mask) -> measure again -> planet radius

The notebook walks through these steps one at a time; scripts and tests call
:func:`discover`. No published planet parameter enters anywhere: the only external
input is the *stellar* radius used in the very last step.
"""

from __future__ import annotations

import json

import numpy as np

from . import detection, measurement, processing
from .data import METADATA_DIR, LightCurveData

STAR_FILE = METADATA_DIR / "wasp18_star.json"


def load_star(path=None) -> dict:
    """Independently measured properties of the host star (not of the planet)."""
    return json.loads((path or STAR_FILE).read_text())


def transit_mask(time, period: float, t0: float, duration: float, pad: float = 1.2) -> np.ndarray:
    """True for observations within ``pad`` x half-duration of a predicted transit."""
    return np.abs(measurement.fold(time, period, t0)) < 0.5 * pad * duration


def discover(lc: LightCurveData, stellar_radius_solar: float | None = None, **bls_kwargs) -> dict:
    """Run everything and return a JSON-friendly dict of results."""
    # pass 1: completely blind
    c1 = processing.clean(lc.time, lc.flux, lc.flux_err, lc.quality)
    bls = detection.run_bls(c1.time, c1.flux, c1.flux_err, **bls_kwargs)
    peaks = detection.find_peaks(bls)
    best = bls.best()
    m1 = measurement.measure(c1.time, c1.flux, best["period"], best["transit_time"], best["duration"])

    # pass 2: rebuild the trend ignoring the transits WE just found, then re-measure
    mask = transit_mask(lc.time, m1["period_days"], m1["t0_btjd"], m1["duration_days"])
    c2 = processing.clean(lc.time, lc.flux, lc.flux_err, lc.quality, transit_mask=mask)
    m2 = measurement.measure(c2.time, c2.flux, m1["period_days"], m1["t0_btjd"], m1["duration_days"])
    odd_even = detection.odd_even_depths(c2.time, c2.flux, m2["period_days"], m2["t0_btjd"], m2["duration_days"])

    out = {
        "processing_log": c2.log,
        "n_points_used": int(len(c2.time)),
        "time_span_days": float(c2.time[-1] - c2.time[0]),
        "bls": {"settings": bls.settings, "best": best, "peaks": peaks},
        "first_pass": {k: v for k, v in m1.items() if k not in {"transits", "fit", "ephemeris"}},
        "measured": m2,
        "odd_even": odd_even,
    }
    if stellar_radius_solar is not None:
        radius = measurement.planet_radius(m2["radius_ratio"], stellar_radius_solar)
        out["planet_radius"] = radius
        out["measured"]["planet_radius_jupiter"] = radius["jupiter_radii"]
    return out
