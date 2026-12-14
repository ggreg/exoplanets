"""Synthetic-data tests of the cleaning steps."""

import numpy as np
import pytest
from conftest import make_synthetic

from exoplanet_detective import measurement, processing


def test_normalize_sets_median_to_one():
    t, f, e, q = make_synthetic(flux_level=47000.0)
    fn, en = processing.normalize(f, e)
    assert np.median(fn) == pytest.approx(1.0, abs=1e-12)
    assert en[0] / fn[0] == pytest.approx(e[0] / f[0])


def test_normalize_rejects_zero_median():
    with pytest.raises(ValueError):
        processing.normalize(np.zeros(10))


def test_quality_mask_drops_flags_and_nans():
    f = np.array([1.0, np.nan, 1.0, 1.0])
    q = np.array([0, 0, 32, 0])
    assert processing.quality_mask(f, q).tolist() == [True, False, False, True]
    # a custom bitmask only rejects matching bits
    assert processing.quality_mask(f, q, bitmask=128).tolist() == [True, False, True, True]


def test_describe_quality():
    assert processing.describe_quality(160) == ["Momentum dump (desaturation)", "Manual exclude"]
    assert processing.describe_quality(0) == []


def test_running_median_respects_gaps():
    t = np.array([0.0, 0.1, 0.2, 5.0, 5.1, 5.2])
    f = np.array([1.0, 1.0, 1.0, 9.0, 9.0, 9.0])
    assert processing.running_median(t, f, 0.5).tolist() == f.tolist()


def test_outlier_clipping_removes_spikes_but_keeps_transits():
    t, f, e, q = make_synthetic(depth=0.01, noise=5e-4)
    spikes = [100, 2000, 7000]
    f = f.copy()
    f[spikes] += 0.02
    f[5000] -= 0.03
    keep = processing.clip_outliers(t, f)
    assert not keep[spikes].any() and not keep[5000]
    in_transit = np.abs(measurement.fold(t, 2.345, 1.1)) < 0.03
    # a 20-sigma-deep transit must survive essentially intact
    assert keep[in_transit].mean() > 0.995
    assert (~keep).sum() < 20


def test_detrend_removes_slow_trend_and_preserves_depth():
    t, f, e, q = make_synthetic(trend_amp=0.01, depth=0.004, noise=2e-4)
    flat, trend = processing.detrend(t, f, window_days=1.0)
    out = np.abs(measurement.fold(t, 2.345, 1.1)) > 0.2
    # away from the edges of each data segment the 1 % trend is gone: only noise is left
    edge = (t < 0.5) | (t > t[-1] - 0.5) | ((t > 11.5) & (t < 14.5))
    assert np.std(f[out]) > 0.005  # before: dominated by the injected trend
    assert np.std(flat[out & ~edge]) < 1.5 * 2e-4  # after: within 50 % of the pure noise level
    # known limitation: within half a window of an edge the median is one-sided and
    # lags a steep trend, leaving a small residual (documented in SCIENTIFIC_METHOD.md)
    assert np.std(flat[out & edge]) > np.std(flat[out & ~edge])
    assert np.abs(flat[out & edge] - 1).max() < 0.004
    # A blind running median is pulled down a little by the transit itself when the
    # trend is steep, so the depth comes out slightly too small ...
    blind = measurement.box_depth(t, flat, 2.345, 1.1, 0.12)["depth"]
    assert 0.85 * 0.004 < blind < 0.004
    # ... which is exactly why the pipeline re-detrends with the transits masked.
    mask = np.abs(measurement.fold(t, 2.345, 1.1)) < 0.6 * 0.12
    flat2, _ = processing.detrend(t, f, window_days=1.0, transit_mask=mask)
    masked = measurement.box_depth(t, flat2, 2.345, 1.1, 0.12)["depth"]
    # (the last transit sits on the edge of the data, where the trend is least reliable,
    # so even the masked version is not perfect under a 1 % trend)
    assert masked == pytest.approx(0.004, rel=0.05)
    assert abs(masked - 0.004) < abs(blind - 0.004)


def test_detrend_with_too_short_window_damages_transit():
    """Documents WHY the window must be much longer than the transit."""
    t, f, e, q = make_synthetic(depth=0.004, noise=2e-4)
    flat, _ = processing.detrend(t, f, window_days=0.1)
    box = measurement.box_depth(t, flat, 2.345, 1.1, 0.12)
    assert box["depth"] < 0.5 * 0.004


def test_detrend_transit_mask_interpolates():
    t, f, e, q = make_synthetic(trend_amp=0.005)
    mask = np.abs(measurement.fold(t, 2.345, 1.1)) < 0.08
    flat, trend = processing.detrend(t, f, 1.0, transit_mask=mask)
    assert np.all(np.isfinite(trend)) and len(trend) == len(t)


def test_clean_handles_missing_data_and_logs_steps():
    t, f, e, q = make_synthetic()
    f = f.copy()
    f[10:60] = np.nan
    q = q.copy()
    q[200:230] = 32
    res = processing.clean(t, f, e, q)
    assert [s["step"] for s in res.log] == ["quality filter", "normalise", "outlier rejection", "detrend"]
    assert res.log[0]["n_missing_flux"] == 50 and res.log[0]["n_flagged_with_flux"] == 30
    assert not res.kept[10:60].any() and not res.kept[200:230].any()
    assert np.all(np.isfinite(res.flux)) and len(res.flux) == res.kept.sum()


def test_bin_lightcurve_drops_empty_bins():
    t, f, e, q = make_synthetic(gap=(12.0, 14.0))
    tb, fb, eb, n = processing.bin_lightcurve(t, f, 0.5)
    assert not np.any((tb > 12.5) & (tb < 13.5))
    assert np.all(n > 0)


def test_outlier_clipping_spares_ingress_points_next_to_a_gap():
    """Regression: with a gap right before a transit, ingress points used to be clipped."""
    t, f, e, q = make_synthetic(depth=0.01, noise=3e-4, gap=None)
    centre = 1.1 + 2.345 * 3
    hole = (t > centre - 0.2) & (t < centre - 0.058)  # data resume in the middle of ingress
    t, f = t[~hole], f[~hole]
    keep = processing.clip_outliers(t, f)
    near = np.abs(t - centre) < 0.07
    assert keep[near].all()
