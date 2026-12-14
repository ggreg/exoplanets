"""Synthetic-data tests of the BLS search, plus the real-data recovery test."""

import inspect

import numpy as np
import pytest
from conftest import make_synthetic

from exoplanet_detective import detection, pipeline, processing


def _search(**kw):
    kw.setdefault("cadence", 10 / 1440)  # 10-minute sampling keeps the suite fast
    t, f, e, q = make_synthetic(**kw)
    c = processing.clean(t, f, e, q)
    return detection.run_bls(c.time, c.flux, c.flux_err)


@pytest.mark.parametrize("period", [0.87, 2.345, 5.61])
def test_recovers_injected_period(period):
    res = _search(period=period, t0=0.4)
    assert res.best_period == pytest.approx(period, rel=2e-3)


def test_recovers_period_with_gap_and_trend():
    res = _search(trend_amp=0.01, gap=(8.0, 13.0))
    assert res.best_period == pytest.approx(2.345, rel=2e-3)
    assert res.best()["depth"] == pytest.approx(0.004, rel=0.15)


def test_noise_sensitivity():
    """Detection significance must fall as noise rises, and vanish with no transit."""
    sde = [_search(noise=n, depth=0.002).best()["sde"] for n in (2e-4, 2e-3)]
    assert sde[0] > sde[1]
    assert _search(noise=2e-4, depth=0.002).best_period == pytest.approx(2.345, rel=2e-3)
    flat = _search(depth=0.0)
    assert flat.best()["depth_snr"] < 8  # nothing convincing in pure noise


def test_grid_is_documented_and_data_driven():
    res = _search()
    s = res.settings
    assert s["min_period_days"] == 0.5
    assert s["max_period_days"] == pytest.approx(27.0 / 3, rel=0.01)
    assert max(s["durations_hours"]) / 24 < 0.2 * s["min_period_days"]
    assert np.all(np.diff(res.period) > 0)


def test_peaks_and_harmonics():
    res = _search(period=1.5, depth=0.006)
    peaks = detection.find_peaks(res, n_peaks=6)
    assert peaks[0]["relation_to_strongest"] == "same signal"
    assert "2 x" in [p["relation_to_strongest"] for p in peaks]
    assert detection.classify_ratio(3.0, 1.5) == "2 x"
    assert detection.classify_ratio(0.75, 1.5) == "1/2 x"
    assert detection.classify_ratio(1.9, 1.5) is None


def test_odd_even_flags_alternating_depths():
    t, f, e, q = make_synthetic(period=2.0, t0=0.5, depth=0.004, noise=2e-4, gap=None)
    same = detection.odd_even_depths(t, f, 2.0, 0.5, 0.12)
    assert same["difference_sigma"] < 3
    # eclipsing-binary-like: every other eclipse shallower -> true period is 4 d
    n = np.round((t - 0.5) / 2.0)
    dip = 1.0 - f
    f2 = np.where(np.mod(n, 2) == 0, 1.0 - 0.5 * dip, f)
    diff = detection.odd_even_depths(t, f2, 2.0, 0.5, 0.12)
    assert diff["difference_sigma"] > 10


def test_invalid_period_range():
    t, f, e, q = make_synthetic()
    with pytest.raises(ValueError):
        detection.run_bls(t, f, min_period=5, max_period=2)


# ----------------------------------------------------------- independence from literature


def test_discovery_code_never_touches_reference_values():
    """The search and measurement code must not import or contain the published period."""
    for mod in (detection, processing, pipeline):
        src = inspect.getsource(mod)
        assert "references" not in src.replace("reference_epoch", ""), mod.__name__
        assert "0.9414" not in src and "0.94145" not in src, mod.__name__


# ------------------------------------------------------------------ real observations


def test_real_data_blind_recovery(real_results):
    """The gate: a blind BLS on the real TESS light curve finds one dominant period."""
    best = real_results["bls"]["best"]
    assert best["sde"] > 10
    assert real_results["measured"]["n_transits"] >= 20
    # only now compare with the literature
    from exoplanet_detective import references

    ref = references.primary(references.load_references(quiet=True))
    assert best["period"] == pytest.approx(ref["period_days"], rel=1e-3)
    relations = [p["relation_to_strongest"] for p in real_results["bls"]["peaks"][:4]]
    assert relations[0] == "same signal" and "2 x" in relations
