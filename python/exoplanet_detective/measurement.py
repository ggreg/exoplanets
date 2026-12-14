"""Measuring a transit: folding, depth, duration, period, radii and uncertainties."""

from __future__ import annotations

from dataclasses import dataclass, asdict

import numpy as np
from scipy.optimize import least_squares

# IAU 2015 nominal radii (Resolution B3), in kilometres.
R_SUN_KM = 695_700.0
R_JUP_KM = 71_492.0  # equatorial
R_EARTH_KM = 6_378.1  # equatorial


# ------------------------------------------------------------------ units and radii


def convert_radius(value: float, from_unit: str, to_unit: str) -> float:
    """Convert a radius between 'sun', 'jupiter', 'earth' and 'km'."""
    km = {"sun": R_SUN_KM, "jupiter": R_JUP_KM, "earth": R_EARTH_KM, "km": 1.0}
    try:
        return value * km[from_unit] / km[to_unit]
    except KeyError as exc:
        raise ValueError(f"Unknown unit {exc}; use one of {sorted(km)}") from None


def radius_ratio_from_depth(depth: float) -> float:
    """k = Rp / R* = sqrt(depth).

    Assumes a dark planet crossing a uniformly bright disk, with all of the measured
    light coming from the target star (no "third light").
    """
    if depth < 0:
        raise ValueError("A transit depth must be positive (a dip).")
    return float(np.sqrt(depth))


def depth_from_radius_ratio(k: float) -> float:
    return float(k) ** 2


def planet_radius(k: float, stellar_radius_solar: float) -> dict:
    """Planet radius from the radius ratio and an externally measured stellar radius."""
    r_sun = k * stellar_radius_solar
    return {
        "solar_radii": r_sun,
        "jupiter_radii": convert_radius(r_sun, "sun", "jupiter"),
        "earth_radii": convert_radius(r_sun, "sun", "earth"),
        "km": convert_radius(r_sun, "sun", "km"),
    }


# -------------------------------------------------------------------------- folding


def fold(time: np.ndarray, period: float, t0: float) -> np.ndarray:
    """Time since the nearest transit centre, in days, in [-P/2, +P/2)."""
    return (np.asarray(time, float) - t0 + 0.5 * period) % period - 0.5 * period


def epoch_number(time: np.ndarray, period: float, t0: float) -> np.ndarray:
    """Which orbit (integer count from t0) each observation belongs to."""
    return np.round((np.asarray(time, float) - t0) / period).astype(int)


def binned_fold(time, flux, period: float, t0: float, n_bins: int = 200):
    """Phase-fold and average in ``n_bins`` equal bins across one period.

    Returns (bin centre in days from transit, mean flux, standard error, count).
    """
    dt = fold(time, period, t0)
    edges = np.linspace(-0.5 * period, 0.5 * period, n_bins + 1)
    idx = np.clip(np.digitize(dt, edges) - 1, 0, n_bins - 1)
    n = np.bincount(idx, minlength=n_bins)
    s = np.bincount(idx, flux, minlength=n_bins)
    s2 = np.bincount(idx, np.asarray(flux) ** 2, minlength=n_bins)
    with np.errstate(invalid="ignore", divide="ignore"):
        mean = s / n
        err = np.sqrt(np.maximum(s2 / n - mean**2, 0) / n)
    return 0.5 * (edges[:-1] + edges[1:]), mean, err, n


# ------------------------------------------------------------------ trapezoid model


def trapezoid(dt: np.ndarray, depth: float, t14: float, tau: float, baseline: float = 1.0) -> np.ndarray:
    """A symmetric trapezoid transit.

    ``t14`` is the total duration (first to last contact) and ``tau`` the duration of
    ingress (= egress), so the flat bottom lasts ``t14 - 2 tau``. A trapezoid ignores
    limb darkening, which in reality rounds the bottom of the dip.
    """
    x = np.abs(np.asarray(dt, float))
    half = 0.5 * t14
    tau = max(min(tau, half), 1e-6)
    ramp = np.clip((half - x) / tau, 0.0, 1.0)
    return baseline - depth * ramp


@dataclass
class TransitFit:
    period: float
    t0: float
    depth: float
    duration: float  # T14, days
    ingress: float  # tau, days
    baseline: float
    depth_err: float
    duration_err: float
    t0_err: float
    rms_residual: float
    n_points: int

    def as_dict(self) -> dict:
        return asdict(self)


def fit_transit(time, flux, period: float, t0: float, duration: float, window: float = 3.0) -> TransitFit:
    """Least-squares trapezoid fit to the folded data near transit.

    Free parameters: centre offset, depth, total duration, ingress duration, baseline.
    The quoted errors are *formal* ones from the fit covariance scaled by the residual
    scatter: they describe numerical precision, not systematic effects.
    """
    time = np.asarray(time, float)
    flux = np.asarray(flux, float)
    dt = fold(time, period, t0)
    sel = np.abs(dt) < window * duration
    x, y = dt[sel], flux[sel]
    if len(x) < 20:
        raise ValueError("Too few points near the transit to fit a model.")
    out = np.abs(x) > duration
    base0 = float(np.median(y[out])) if out.sum() > 5 else 1.0
    centre = np.abs(x) < 0.25 * duration
    if centre.sum() < 3:
        raise ValueError("No data near the predicted transit centre: check the period and transit time.")
    depth0 = max(base0 - float(np.median(y[centre])), 1e-5)

    def resid(p):
        return trapezoid(x - p[0], p[1], p[2], p[3] * p[2], p[4]) - y

    p0 = [0.0, depth0, duration, 0.15, base0]
    lo = [-duration, 0.0, 0.2 * duration, 0.01, base0 - 0.05]
    hi = [duration, 1.0, 3.0 * duration, 0.5, base0 + 0.05]
    sol = least_squares(resid, p0, bounds=(lo, hi), x_scale=[1e-3, 1e-3, 1e-2, 1e-1, 1e-4])
    dof = max(len(x) - 5, 1)
    s2 = float(np.sum(sol.fun**2) / dof)
    try:
        cov = np.linalg.inv(sol.jac.T @ sol.jac) * s2
        err = np.sqrt(np.clip(np.diag(cov), 0, None))
    except np.linalg.LinAlgError:
        err = np.full(5, np.nan)
    return TransitFit(
        period=float(period),
        t0=float(t0 + sol.x[0]),
        depth=float(sol.x[1]),
        duration=float(sol.x[2]),
        ingress=float(sol.x[3] * sol.x[2]),
        baseline=float(sol.x[4]),
        depth_err=float(err[1]),
        duration_err=float(err[2]),
        t0_err=float(err[0]),
        rms_residual=float(np.sqrt(s2)),
        n_points=int(len(x)),
    )


def box_depth(time, flux, period: float, t0: float, duration: float) -> dict:
    """The simplest depth estimate: mean out-of-transit minus mean near mid-transit.

    "Near mid-transit" is the central half of the transit; "out of transit" is between
    1 and 3 durations away from the centre.
    """
    dt = np.abs(fold(time, period, t0))
    flux = np.asarray(flux, float)
    inside = dt < 0.25 * duration
    outside = (dt > duration) & (dt < 3.0 * duration)
    depth = float(np.mean(flux[outside]) - np.mean(flux[inside]))
    err = float(np.sqrt(np.var(flux[inside]) / inside.sum() + np.var(flux[outside]) / outside.sum()))
    return {"depth": depth, "err": err, "n_in": int(inside.sum()), "n_out": int(outside.sum())}


# -------------------------------------------------------- individual transit timing


def individual_transits(time, flux, fit: TransitFit, min_points: int = 30) -> list[dict]:
    """Fit the mid-time and depth of every single transit, keeping the shape fixed.

    Each transit gives an independent measurement, so the spread between them is an
    honest, empirical estimate of how well one transit pins things down.
    """
    time = np.asarray(time, float)
    flux = np.asarray(flux, float)
    n = epoch_number(time, fit.period, fit.t0)
    out: list[dict] = []
    for epoch in np.unique(n):
        centre = fit.t0 + epoch * fit.period
        sel = (n == epoch) & (np.abs(time - centre) < 2.0 * fit.duration)
        x, y = time[sel] - centre, flux[sel]
        n_in = int((np.abs(x) < 0.5 * fit.duration).sum())
        n_expected = fit.duration / np.median(np.diff(time))
        # need good coverage of the dip itself and of both shoulders
        if (
            len(x) < min_points
            or n_in < 0.8 * n_expected
            or (x < -0.6 * fit.duration).sum() < 5
            or (x > 0.6 * fit.duration).sum() < 5
        ):
            continue

        def resid(p):
            return trapezoid(x - p[0], p[1], fit.duration, fit.ingress, p[2]) - y

        sol = least_squares(resid, [0.0, fit.depth, 1.0], x_scale=[1e-3, 1e-3, 1e-4])
        dof = max(len(x) - 3, 1)
        s2 = float(np.sum(sol.fun**2) / dof)
        try:
            err = np.sqrt(np.clip(np.diag(np.linalg.inv(sol.jac.T @ sol.jac) * s2), 0, None))
        except np.linalg.LinAlgError:
            continue
        out.append(
            {
                "epoch": int(epoch),
                "t_mid": float(centre + sol.x[0]),
                "t_mid_err": float(err[0]),
                "depth": float(sol.x[1]),
                "depth_err": float(err[1]),
                "n_points": int(len(x)),
            }
        )
    return out


def linear_ephemeris(transits: list[dict]) -> dict:
    """Straight-line fit  t_mid = T0 + epoch x P  to individual transit times.

    The slope is the period. Because the lever arm is the whole observation span, this
    is far more precise than the BLS grid spacing. Uncertainties come from the scatter
    of the points around the line.
    """
    if len(transits) < 3:
        raise ValueError("Need at least 3 individual transits to fit an ephemeris.")
    e = np.array([t["epoch"] for t in transits], float)
    tm = np.array([t["t_mid"] for t in transits], float)
    e_ref = np.round(np.mean(e))
    A = np.vstack([np.ones_like(e), e - e_ref]).T
    coef, *_ = np.linalg.lstsq(A, tm, rcond=None)
    resid = tm - A @ coef
    s2 = float(np.sum(resid**2) / max(len(e) - 2, 1))
    cov = np.linalg.inv(A.T @ A) * s2
    return {
        "period": float(coef[1]),
        "period_err": float(np.sqrt(cov[1, 1])),
        "t0": float(coef[0]),
        "t0_err": float(np.sqrt(cov[0, 0])),
        "reference_epoch": int(e_ref),
        "n_transits": int(len(e)),
        "timing_scatter_minutes": float(np.sqrt(s2) * 1440.0),
        "residuals_minutes": [float(r * 1440.0) for r in resid],
    }


def per_transit_depth_scatter(transits: list[dict]) -> dict:
    """Mean depth over individual transits and the standard error of that mean."""
    d = np.array([t["depth"] for t in transits], float)
    return {
        "mean": float(d.mean()),
        "std": float(d.std(ddof=1)) if len(d) > 1 else float("nan"),
        "err_of_mean": float(d.std(ddof=1) / np.sqrt(len(d))) if len(d) > 1 else float("nan"),
        "n_transits": int(len(d)),
    }


def manual_period(times: list[float]) -> dict:
    """Period estimate from hand-picked dip times.

    The smallest gap is taken as one orbit; every other gap is rounded to a whole
    number of orbits, then a straight line through (orbit number, time) gives P.
    """
    t = np.sort(np.asarray(times, float))
    if len(t) < 2:
        raise ValueError("Mark at least two dips to estimate a period.")
    gaps = np.diff(t)
    p_guess = float(gaps.min())
    n = np.concatenate([[0], np.cumsum(np.maximum(np.round(gaps / p_guess), 1))])
    slope, intercept = np.polyfit(n, t, 1)
    return {"period": float(slope), "t0": float(intercept), "n_dips": int(len(t)), "orbit_numbers": n.astype(int).tolist()}


# ------------------------------------------------------------------- full pipeline


def measure(time, flux, period: float, t0: float, duration: float) -> dict:
    """Run the whole measurement chain for a detected candidate.

    BLS candidate -> trapezoid fit -> individual transit times -> refined period ->
    final fit at the refined ephemeris. Returns a plain dict ready for JSON.
    """
    fit0 = fit_transit(time, flux, period, t0, duration)
    transits = individual_transits(time, flux, fit0)
    eph = linear_ephemeris(transits)
    fit = fit_transit(time, flux, eph["period"], eph["t0"], fit0.duration)
    transits = individual_transits(time, flux, fit)
    eph = linear_ephemeris(transits)
    depth_scatter = per_transit_depth_scatter(transits)
    box = box_depth(time, flux, eph["period"], fit.t0, fit.duration)
    k = radius_ratio_from_depth(fit.depth)
    k_err = 0.5 * depth_scatter["err_of_mean"] / fit.depth * k
    resid = flux - trapezoid(fold(time, fit.period, fit.t0), fit.depth, fit.duration, fit.ingress, fit.baseline)
    cadence = float(np.median(np.diff(time)))
    dt = np.abs(fold(time, fit.period, fit.t0))
    n_in = int((dt < 0.5 * fit.duration).sum())
    noise = float(1.4826 * np.median(np.abs(resid - np.median(resid))))
    return {
        "period_days": eph["period"],
        "period_err_days": eph["period_err"],
        "t0_btjd": eph["t0"],
        "t0_err_days": eph["t0_err"],
        "depth": fit.depth,
        "depth_formal_err": fit.depth_err,
        "depth_per_transit_err": depth_scatter["err_of_mean"],
        "depth_per_transit_std": depth_scatter["std"],
        "box_depth": box["depth"],
        "duration_days": fit.duration,
        "duration_hours": fit.duration * 24.0,
        "duration_formal_err_hours": fit.duration_err * 24.0,
        "ingress_hours": fit.ingress * 24.0,
        "radius_ratio": k,
        "radius_ratio_err": k_err,
        "n_transits": eph["n_transits"],
        "n_points_in_transit": n_in,
        "point_scatter_ppm": noise * 1e6,
        "transit_snr": fit.depth / noise * np.sqrt(n_in),
        "cadence_minutes": cadence * 1440.0,
        "timing_scatter_minutes": eph["timing_scatter_minutes"],
        "fit": fit.as_dict(),
        "ephemeris": eph,
        "transits": transits,
    }
