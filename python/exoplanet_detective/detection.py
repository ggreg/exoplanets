"""Box Least Squares (BLS) transit search and peak diagnostics.

BLS (Kovacs, Zucker & Mazeh 2002) slides a box-shaped dip of a given duration over the
light curve folded at each trial period and records how much better the box explains
the data than a flat line. We use the reference implementation in
``astropy.timeseries.BoxLeastSquares``.

Nothing in this module knows about any published planet: the search grid is defined
only by the time span of the data and by generic physical arguments.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from astropy.timeseries import BoxLeastSquares

#: Trial transit durations in days: 1 h to 4 h. Short-period planets around Sun-like
#: stars transit for roughly 1-4 hours (duration ~ 13 h x (P / 1 yr)^(1/3) for the Sun).
DEFAULT_DURATIONS = np.array([1.0, 1.5, 2.0, 2.5, 3.0, 4.0]) / 24.0
DEFAULT_MIN_PERIOD = 0.5
DEFAULT_OVERSAMPLE = 5.0


@dataclass
class BLSResult:
    period: np.ndarray
    power: np.ndarray
    depth: np.ndarray
    duration: np.ndarray
    transit_time: np.ndarray
    depth_snr: np.ndarray
    settings: dict

    @property
    def best_index(self) -> int:
        return int(np.nanargmax(self.power))

    @property
    def best_period(self) -> float:
        return float(self.period[self.best_index])

    def best(self) -> dict:
        i = self.best_index
        return {
            "period": float(self.period[i]),
            "power": float(self.power[i]),
            "depth": float(self.depth[i]),
            "duration": float(self.duration[i]),
            "transit_time": float(self.transit_time[i]),
            "depth_snr": float(self.depth_snr[i]),
            "sde": float(signal_detection_efficiency(self.power)[i]),
        }


def default_max_period(time: np.ndarray) -> float:
    """Longest period we search: a third of the time span, so that any reported signal
    is supported by at least ~3 events in the data."""
    span = float(np.nanmax(time) - np.nanmin(time))
    return span / 3.0


def frequency_grid(time, min_period: float, max_period: float, min_duration: float, oversample: float):
    """Trial periods, uniformly spaced in *frequency*.

    A period error dP shifts the last transit by about dP * T / P^2 (T = time span).
    Requiring that shift to stay below (shortest duration / oversample) gives a constant
    step in frequency: df = min_duration / (oversample * T^2).
    """
    span = float(np.max(time) - np.min(time))
    df = min_duration / (oversample * span**2)
    freq = np.arange(1.0 / max_period, 1.0 / min_period + df, df)
    return 1.0 / freq[::-1]  # increasing period


def run_bls(
    time: np.ndarray,
    flux: np.ndarray,
    flux_err: np.ndarray | None = None,
    *,
    min_period: float = DEFAULT_MIN_PERIOD,
    max_period: float | None = None,
    durations: np.ndarray | None = None,
    oversample: float = DEFAULT_OVERSAMPLE,
    objective: str = "likelihood",
) -> BLSResult:
    """Search for periodic box-shaped dips.

    The astropy API requires every trial duration to be shorter than the shortest trial
    period; we additionally drop durations longer than 20% of ``min_period`` because a
    planet cannot spend that much of its orbit in transit.
    """
    time = np.asarray(time, float)
    flux = np.asarray(flux, float)
    durations = np.asarray(DEFAULT_DURATIONS if durations is None else durations, float)
    if max_period is None:
        max_period = default_max_period(time)
    if not (0 < min_period < max_period):
        raise ValueError("Need 0 < min_period < max_period.")
    durations = durations[durations < 0.2 * min_period]
    if len(durations) == 0:
        raise ValueError("All trial durations are too long for the shortest trial period.")

    periods = frequency_grid(time, min_period, max_period, float(durations.min()), oversample)
    model = BoxLeastSquares(time, flux, dy=flux_err)
    res = model.power(periods, durations, objective=objective, oversample=10)
    settings = {
        "algorithm": "astropy.timeseries.BoxLeastSquares",
        "objective": objective,
        "min_period_days": float(min_period),
        "max_period_days": float(max_period),
        "n_periods": int(len(periods)),
        "durations_hours": [round(float(d) * 24, 4) for d in durations],
        "frequency_oversample": float(oversample),
        "phase_oversample": 10,
        "grid": "uniform in frequency, df = min_duration / (oversample * span^2)",
    }
    return BLSResult(
        period=np.asarray(res.period, float),
        power=np.asarray(res.power, float),
        depth=np.asarray(res.depth, float),
        duration=np.asarray(res.duration, float),
        transit_time=np.asarray(res.transit_time, float),
        depth_snr=np.asarray(res.depth_snr, float),
        settings=settings,
    )


def signal_detection_efficiency(power: np.ndarray) -> np.ndarray:
    """SDE = (power - mean) / standard deviation over the whole periodogram: how many
    "sigmas" a peak stands above the typical level."""
    power = np.asarray(power, float)
    return (power - np.nanmean(power)) / np.nanstd(power)


_RATIOS = [(1, 1), (2, 1), (3, 1), (4, 1), (5, 1), (6, 1), (7, 1), (8, 1), (9, 1), (10, 1), (1, 2), (1, 3), (1, 4), (3, 2), (2, 3), (5, 2), (4, 3), (5, 3), (3, 4)]


def classify_ratio(period: float, base: float, tol: float = 0.01) -> str | None:
    """Is ``period`` a simple multiple or fraction of ``base``? Returns e.g. '2 x', '1/2 x'."""
    for num, den in _RATIOS:
        if abs(period / base - num / den) < tol * num / den:
            if (num, den) == (1, 1):
                return "same signal"
            return f"{num} x" if den == 1 else f"{num}/{den} x"
    return None


def find_peaks(result: BLSResult, n_peaks: int = 8, exclusion: float = 0.02) -> list[dict]:
    """The ``n_peaks`` strongest, mutually distinct periodogram peaks.

    After each pick, trial periods within +-``exclusion`` (fractional) of it are
    excluded so that one broad peak is not reported several times. Each peak is
    labelled with its relation to the strongest one (harmonic / sub-harmonic).
    """
    power = result.power.copy()
    sde = signal_detection_efficiency(result.power)
    peaks: list[dict] = []
    for _ in range(n_peaks):
        if not np.any(np.isfinite(power)):
            break
        i = int(np.nanargmax(power))
        p = float(result.period[i])
        peaks.append(
            {
                "rank": len(peaks) + 1,
                "period": p,
                "power": float(result.power[i]),
                "sde": float(sde[i]),
                "depth": float(result.depth[i]),
                "duration": float(result.duration[i]),
                "transit_time": float(result.transit_time[i]),
                "depth_snr": float(result.depth_snr[i]),
            }
        )
        power[np.abs(result.period / p - 1.0) < exclusion] = np.nan
    base = peaks[0]["period"]
    for pk in peaks:
        pk["relation_to_strongest"] = classify_ratio(pk["period"], base) or "unrelated"
    return peaks


def odd_even_depths(time, flux, period: float, t0: float, duration: float) -> dict:
    """Depth of odd- and even-numbered transits measured separately.

    If the true period were twice the candidate (e.g. an eclipsing binary with unequal
    eclipses), odd and even events would differ in depth.
    """
    time = np.asarray(time, float)
    flux = np.asarray(flux, float)
    n = np.round((time - t0) / period)
    dt = time - t0 - n * period
    inside = np.abs(dt) < 0.25 * duration
    outside = (np.abs(dt) > duration) & (np.abs(dt) < 3 * duration)
    out: dict = {}
    for name, parity in (("odd", 1), ("even", 0)):
        sel = inside & (np.mod(n, 2) == parity)
        base = outside & (np.mod(n, 2) == parity)
        if sel.sum() < 3 or base.sum() < 3:
            out[name] = {"depth": float("nan"), "err": float("nan"), "n_points": int(sel.sum())}
            continue
        depth = float(np.mean(flux[base]) - np.mean(flux[sel]))
        err = float(np.sqrt(np.var(flux[sel]) / sel.sum() + np.var(flux[base]) / base.sum()))
        out[name] = {"depth": depth, "err": err, "n_points": int(sel.sum())}
    d = out["odd"]["depth"] - out["even"]["depth"]
    e = float(np.hypot(out["odd"]["err"], out["even"]["err"]))
    out["difference_sigma"] = float(abs(d) / e) if e > 0 else float("nan")
    return out
