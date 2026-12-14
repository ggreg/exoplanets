"""Synthetic-data tests of the measurement code, plus real-data measurement checks."""

import copy

import numpy as np
import pytest
from conftest import make_synthetic

from exoplanet_detective import export, measurement, references


def test_unit_conversions():
    assert measurement.convert_radius(1, "sun", "km") == 695700.0
    assert measurement.convert_radius(1, "jupiter", "earth") == pytest.approx(11.209, abs=0.001)
    assert measurement.convert_radius(1, "sun", "jupiter") == pytest.approx(9.731, abs=0.001)
    assert measurement.convert_radius(measurement.convert_radius(3.3, "earth", "sun"), "sun", "earth") == pytest.approx(3.3)
    with pytest.raises(ValueError):
        measurement.convert_radius(1, "sun", "parsec")


def test_depth_radius_relation():
    assert measurement.radius_ratio_from_depth(0.01) == pytest.approx(0.1)
    assert measurement.depth_from_radius_ratio(0.2) == pytest.approx(4 * measurement.depth_from_radius_ratio(0.1))
    r = measurement.planet_radius(0.1, 1.0)
    assert r["jupiter_radii"] == pytest.approx(0.9731, abs=1e-4)
    assert r["earth_radii"] == pytest.approx(10.908, abs=1e-3)
    with pytest.raises(ValueError):
        measurement.radius_ratio_from_depth(-0.01)


def test_fold_is_centred_on_transit():
    dt = measurement.fold(np.array([10.0, 12.0, 12.9, 13.1]), 2.0, 10.0)
    assert dt == pytest.approx([0.0, 0.0, 0.9, -0.9])


def test_trapezoid_shape():
    y = measurement.trapezoid(np.array([0.0, 0.04, 0.055, 0.06, 0.2]), 0.01, 0.12, 0.012)
    assert y == pytest.approx([0.99, 0.99, 0.99 + 0.01 * 7 / 12, 1.0, 1.0])


def test_fit_recovers_injected_transit():
    t, f, e, q = make_synthetic(period=2.345, t0=1.1, depth=0.004, duration=0.12, noise=3e-4)
    fit = measurement.fit_transit(t, f, 2.345, 1.1 + 0.01, 0.1)  # deliberately offset start
    assert fit.depth == pytest.approx(0.004, rel=0.03)
    assert fit.duration == pytest.approx(0.12, rel=0.03)
    assert fit.t0 == pytest.approx(1.1, abs=0.002)
    assert abs(fit.depth - 0.004) < 5 * fit.depth_err


def test_measure_refines_period_beyond_grid():
    t, f, e, q = make_synthetic(period=2.345, t0=1.1, depth=0.004, noise=3e-4)
    m = measurement.measure(t, f, 2.345 * 1.0008, 1.1, 0.1)  # start 0.08 % off, like a coarse grid
    assert m["period_days"] == pytest.approx(2.345, abs=5 * m["period_err_days"])
    assert m["period_err_days"] < 2e-4
    assert m["radius_ratio"] == pytest.approx(np.sqrt(0.004), rel=0.03)
    assert m["n_transits"] >= 8


def test_manual_period_from_clicked_dips():
    out = measurement.manual_period([10.02, 10.98, 13.01, 14.0])  # one dip skipped
    assert out["orbit_numbers"] == [0, 1, 3, 4]
    assert out["period"] == pytest.approx(1.0, abs=0.02)
    with pytest.raises(ValueError):
        measurement.manual_period([1.0])


def test_missing_transits_are_skipped_not_invented():
    t, f, e, q = make_synthetic(period=2.345, t0=1.1, gap=(5.0, 11.0))
    fit = measurement.fit_transit(t, f, 2.345, 1.1, 0.12)
    tr = measurement.individual_transits(t, f, fit)
    mids = np.array([x["t_mid"] for x in tr])
    assert not np.any((mids > 5.0) & (mids < 11.0))


# ------------------------------------------------------------------ real observations


def test_real_measurements_against_published(real_results):
    m = real_results["measured"]
    refs = references.load_references(quiet=True)
    ref = references.primary(refs)
    spread = refs["spread_across_solutions"]
    assert abs(m["period_days"] - ref["period_days"]) < 5 * m["period_err_days"]
    assert spread["depth_percent"]["min"] <= m["depth"] * 100 <= spread["depth_percent"]["max"]
    assert m["duration_hours"] == pytest.approx(ref["duration_hours"], abs=0.15)
    rj = real_results["planet_radius"]["jupiter_radii"]
    assert spread["planet_radius_jupiter"]["min"] <= rj <= spread["planet_radius_jupiter"]["max"]


def test_unlocking_references_does_not_change_results(real_results, real_lc):
    """Loading and using the reference file must leave the discovery numbers untouched."""
    from exoplanet_detective import pipeline

    before = copy.deepcopy(real_results["measured"])
    refs = references.load_references(quiet=True)
    references.comparison_table(real_results["measured"], references.primary(refs))
    again = pipeline.discover(real_lc, stellar_radius_solar=pipeline.load_star()["adopted_radius"]["value_solar"])
    for key in ("period_days", "depth", "duration_hours", "radius_ratio", "t0_btjd"):
        assert again["measured"][key] == before[key] == real_results["measured"][key]


def test_report_contains_the_calculated_values(real_results, real_lc):
    m = real_results["measured"]
    report = export.build_report(
        author="test",
        product_meta=real_lc.meta,
        processing_log=real_results["processing_log"],
        bls_settings=real_results["bls"]["settings"],
        bls_peaks=real_results["bls"]["peaks"],
        measured=m,
        stellar_radius={"value_solar": 1.0},
        planet_radius=real_results["planet_radius"],
    )
    assert report["measurements"]["period_days"] == m["period_days"]
    assert report["measurements"]["depth"] == m["depth"]
    assert report["target"]["tic_id"] == 100100827
    assert report["observations"]["sector"] == 2
    assert report["comparison_with_published"]["rows"] is None  # nothing leaks in by default
    assert len(report["individual_transits"]) == m["n_transits"]


def test_comparison_table_math():
    rows = references.comparison_table({"period_days": 1.01, "depth": 0.0099, "duration_hours": 2.0}, {"period_days": 1.0, "depth_percent": 1.0})
    assert rows[0]["difference"] == pytest.approx(0.01) and rows[0]["percent"] == pytest.approx(1.0)
    assert rows[1]["percent"] == pytest.approx(-1.0)
    assert len(rows) == 2  # duration not reported by this solution -> no row
