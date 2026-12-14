"""Shared fixtures.

SYNTHETIC DATA LIVES ONLY HERE AND IN THE TESTS. It is used to check the algorithms
against a known injected answer and is never shown to the student or shipped to the
website.
"""

import sys
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))

from exoplanet_detective import data, measurement  # noqa: E402


def make_synthetic(
    period=2.345,
    t0=1.1,
    depth=0.004,
    duration=0.12,
    span=27.0,
    cadence=2 / 1440,
    noise=4e-4,
    trend_amp=0.0,
    gap=(12.0, 14.0),
    seed=42,
    flux_level=1.0,
):
    """A fake light curve with a known injected trapezoid transit (tests only)."""
    rng = np.random.default_rng(seed)
    t = np.arange(0.0, span, cadence)
    if gap:
        t = t[(t < gap[0]) | (t > gap[1])]
    model = measurement.trapezoid(measurement.fold(t, period, t0), depth, duration, 0.1 * duration)
    trend = 1.0 + trend_amp * np.sin(2 * np.pi * t / 9.0) + trend_amp * 0.5 * (t / span)
    flux = flux_level * (model * trend + rng.normal(0, noise, len(t)))
    err = np.full(len(t), noise * flux_level)
    return t, flux, err, np.zeros(len(t), np.int64)


@pytest.fixture
def synthetic():
    return make_synthetic()


@pytest.fixture(scope="session")
def real_lc():
    return data.load_offline()


@pytest.fixture(scope="session")
def real_results(real_lc):
    from exoplanet_detective import pipeline

    star = pipeline.load_star()
    return pipeline.discover(real_lc, stellar_radius_solar=star["adopted_radius"]["value_solar"])
