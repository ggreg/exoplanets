"""Cleaning a light curve: quality flags, normalisation, outliers, detrending.

Every function takes and returns plain NumPy arrays and is deterministic. The website
re-implements exactly these steps in TypeScript (``website/lib/astronomy/processing.ts``)
and is tested against the numbers produced here.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

#: SPOC quality bits (TESS Science Data Products Description, SDPDD, section 9).
QUALITY_FLAGS: dict[int, str] = {
    1: "Attitude tweak",
    2: "Safe mode",
    4: "Coarse pointing",
    8: "Earth point",
    16: "Argabrightening (zero-crossing)",
    32: "Momentum dump (desaturation)",
    64: "Cosmic ray in aperture",
    128: "Manual exclude",
    256: "Discontinuity",
    512: "Impulsive outlier",
    1024: "Cosmic ray in collateral data",
    2048: "Stray light (straylight)",
    4096: "Scattered light (SPOC)",
    8192: "Poor PDC fit / bad calibration",
    16384: "Insufficient targets for systematics correction",
    32768: "Scattered light (manual)",
}


#: ~0.9 s; far above timestamp rounding (<= 1e-6 d), far below the cadence.
EDGE_TOLERANCE_DAYS = 1e-5
#: a point is only tested as an outlier if its neighbours span this fraction of the
#: half-window on each side (i.e. it is not next to a data gap)
MIN_WINDOW_REACH = 0.9


def describe_quality(value: int) -> list[str]:
    """Names of all quality bits set in ``value``."""
    return [name for bit, name in QUALITY_FLAGS.items() if int(value) & bit]


def quality_mask(flux: np.ndarray, quality: np.ndarray, bitmask: int | None = None) -> np.ndarray:
    """True where a cadence is usable: finite flux and no quality bit set.

    ``bitmask=None`` is the strictest choice (reject any flagged cadence). Pass an integer
    to reject only cadences that share a bit with it.
    """
    flux = np.asarray(flux, float)
    quality = np.asarray(quality, np.int64)
    bad = quality != 0 if bitmask is None else (quality & int(bitmask)) != 0
    return np.isfinite(flux) & ~bad


def normalize(flux: np.ndarray, flux_err: np.ndarray | None = None):
    """Divide by the median so the typical brightness is 1.0 (unitless relative flux)."""
    med = float(np.nanmedian(flux))
    if not np.isfinite(med) or med == 0:
        raise ValueError("Cannot normalise: the median flux is zero or undefined.")
    if flux_err is None:
        return flux / med
    return flux / med, flux_err / med


def mad_sigma(x: np.ndarray) -> float:
    """Robust standard deviation: 1.4826 x median absolute deviation."""
    x = np.asarray(x, float)
    med = np.nanmedian(x)
    return float(1.4826 * np.nanmedian(np.abs(x - med)))


def running_median(time: np.ndarray, flux: np.ndarray, window_days: float) -> np.ndarray:
    """Median of all points within +-window/2 *in time* of each point.

    Working in time (not in number of samples) keeps the filter honest across data gaps.
    ``time`` must be sorted.
    """
    time = np.asarray(time, float)
    flux = np.asarray(flux, float)
    # The default windows are exact multiples of the 2-minute cadence, so points sit
    # exactly on the window edge. A 1-second tolerance makes membership independent of
    # floating-point rounding (FITS vs CSV vs JSON copies of the same timestamps).
    half = window_days / 2.0 + EDGE_TOLERANCE_DAYS
    lo = np.searchsorted(time, time - half, side="left")
    hi = np.searchsorted(time, time + half, side="right")
    out = np.empty_like(flux)
    for i in range(len(time)):
        out[i] = np.median(flux[lo[i] : hi[i]])
    return out


def clip_outliers(
    time: np.ndarray,
    flux: np.ndarray,
    sigma: float = 5.0,
    window_days: float = 0.025,
) -> np.ndarray:
    """Mask of points to KEEP after rejecting *isolated* outliers.

    Each point is compared with the median of its immediate neighbours (within
    +-window/2, i.e. +-18 minutes by default). A cosmic-ray hit or glitch sticks out
    from its neighbours; a transit does not, because during a transit the neighbours
    are faint too. The window is therefore kept much shorter than the shortest transit
    we search for (1 hour), and real dips survive however deep they are.

    (A first version of this function compared against a 12-hour median and silently
    clipped the bottom out of every transit: a classic way to destroy the signal.)
    """
    time = np.asarray(time, float)
    resid = flux - running_median(time, flux, window_days)
    s = mad_sigma(resid)
    if not np.isfinite(s) or s == 0:
        return np.ones(len(flux), bool)
    # Next to a data gap the neighbours all lie on one side. During a transit ingress
    # that makes a perfectly good point look like an outlier, so a point is only
    # judged when its neighbours reach at least MIN_WINDOW_REACH of the half-window
    # on both sides.
    half = window_days / 2.0 + EDGE_TOLERANCE_DAYS
    first = np.searchsorted(time, time - half, side="left")
    last = np.searchsorted(time, time + half, side="right") - 1
    reach = MIN_WINDOW_REACH * window_days / 2.0 - EDGE_TOLERANCE_DAYS
    two_sided = (time - time[first] >= reach) & (time[last] - time >= reach)
    return (np.abs(resid) < sigma * s) | ~two_sided


def detrend(
    time: np.ndarray,
    flux: np.ndarray,
    window_days: float = 1.0,
    transit_mask: np.ndarray | None = None,
):
    """Remove slow brightness changes by dividing by a running-median trend.

    The window must be several times longer than a transit, otherwise the filter would
    follow the dip down and erase part of the signal. If ``transit_mask`` (True = in
    transit) is given, those points are ignored when building the trend, which is then
    interpolated across them: this is the "second pass" used once a period is known.

    Returns ``(flattened_flux, trend)``.
    """
    time = np.asarray(time, float)
    flux = np.asarray(flux, float)
    if transit_mask is None or not np.any(transit_mask):
        trend = running_median(time, flux, window_days)
    else:
        keep = ~np.asarray(transit_mask, bool)
        trend_keep = running_median(time[keep], flux[keep], window_days)
        trend = np.interp(time, time[keep], trend_keep)
    return flux / trend, trend


def bin_lightcurve(time: np.ndarray, flux: np.ndarray, bin_days: float):
    """Average points into fixed-width time bins. Returns (t, f, scatter-of-mean, n).

    Empty bins are dropped, so gaps in the data stay gaps.
    """
    time = np.asarray(time, float)
    flux = np.asarray(flux, float)
    idx = np.floor((time - time[0]) / bin_days).astype(int)
    n = np.bincount(idx)
    ok = n > 0
    t = np.bincount(idx, time)[ok] / n[ok]
    f = np.bincount(idx, flux)[ok] / n[ok]
    f2 = np.bincount(idx, flux**2)[ok] / n[ok]
    err = np.sqrt(np.maximum(f2 - f**2, 0) / np.maximum(n[ok], 1))
    return t, f, err, n[ok]


@dataclass
class CleanResult:
    """Output of :func:`clean`: the analysis-ready light curve and a processing log."""

    time: np.ndarray
    flux: np.ndarray  # normalised, outlier-clipped, detrended
    flux_err: np.ndarray
    flux_norm: np.ndarray  # normalised and clipped but NOT detrended
    trend: np.ndarray
    kept: np.ndarray  # boolean mask over the *input* arrays
    log: list[dict] = field(default_factory=list)


def clean(
    time: np.ndarray,
    flux: np.ndarray,
    flux_err: np.ndarray,
    quality: np.ndarray,
    *,
    quality_bitmask: int | None = None,
    clip_sigma: float = 5.0,
    clip_window_days: float = 0.025,
    detrend_window_days: float = 1.0,
    transit_mask: np.ndarray | None = None,
) -> CleanResult:
    """The documented default cleaning recipe, with a step-by-step log.

    1. drop cadences with missing flux or any quality flag;
    2. normalise by the median;
    3. reject isolated outliers (points > ``clip_sigma`` from the median of their neighbours);
    4. divide by a running-median trend (window ``detrend_window_days``).

    No knowledge of the planet is used. ``transit_mask`` (over the input arrays) is only
    for an optional second pass after *your own* detection.
    """
    time = np.asarray(time, float)
    n0 = len(time)
    log: list[dict] = []

    finite = np.isfinite(flux) & np.isfinite(time)
    good = quality_mask(flux, quality, quality_bitmask) & np.isfinite(time)
    log.append(
        {
            "step": "quality filter",
            "detail": "kept cadences with finite PDCSAP flux and "
            + ("quality == 0" if quality_bitmask is None else f"(quality & {quality_bitmask}) == 0"),
            "n_in": n0,
            "n_missing_flux": int(n0 - finite.sum()),
            "n_flagged_with_flux": int(finite.sum() - good.sum()),
            "n_out": int(good.sum()),
        }
    )
    t = time[good]
    order = np.argsort(t, kind="stable")
    idx = np.flatnonzero(good)[order]
    t = time[idx]
    median_flux = float(np.median(flux[idx]))
    f, e = normalize(flux[idx], flux_err[idx])
    log.append({"step": "normalise", "detail": "divided by median flux", "median_flux": median_flux})

    keep = clip_outliers(t, f, clip_sigma, clip_window_days)
    log.append(
        {
            "step": "outlier rejection",
            "detail": f"removed points more than {clip_sigma} robust sigma from the median of their "
            f"neighbours within +-{clip_window_days / 2 * 1440:.0f} min",
            "n_in": int(len(t)),
            "n_removed": int((~keep).sum()),
            "n_out": int(keep.sum()),
        }
    )
    idx, t, f, e = idx[keep], t[keep], f[keep], e[keep]

    tm = None if transit_mask is None else np.asarray(transit_mask, bool)[idx]
    flat, trend = detrend(t, f, detrend_window_days, tm)
    log.append(
        {
            "step": "detrend",
            "detail": f"divided by running median, window {detrend_window_days} d"
            + (" (in-transit points masked and interpolated)" if tm is not None and tm.any() else ""),
            "window_days": detrend_window_days,
            "scatter_before_ppm": round(mad_sigma(f) * 1e6, 1),
            "scatter_after_ppm": round(mad_sigma(flat) * 1e6, 1),
        }
    )
    kept = np.zeros(n0, bool)
    kept[idx] = True
    return CleanResult(time=t, flux=flat, flux_err=e / trend, flux_norm=f, trend=trend, kept=kept, log=log)
