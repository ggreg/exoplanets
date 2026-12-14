"""Verify the bundled real-data sample and the science it supports.

    uv run python scripts/verify_dataset.py            # offline checks
    uv run python scripts/verify_dataset.py --online   # also re-download from MAST and compare

Exit code 0 only if every check passes. The published reference values are opened at
the very end, after the discovery pipeline has produced its numbers.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import warnings
from pathlib import Path

import numpy as np

warnings.filterwarnings("ignore")
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))

from exoplanet_detective import data, pipeline  # noqa: E402

#: Tolerances, justified in docs/SCIENTIFIC_METHOD.md
PERIOD_TOL_FRACTION = 1e-3  # 0.1 % (spec asks < 1 %; the data easily support 10x tighter)
DURATION_TOL_HOURS = 0.15
MIN_SDE = 10.0


class Checker:
    def __init__(self):
        self.failed = 0

    def check(self, label: str, ok: bool, detail: str = ""):
        print(f"  [{'PASS' if ok else 'FAIL'}] {label}" + (f"  ({detail})" if detail else ""))
        self.failed += 0 if ok else 1


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--online", action="store_true", help="re-download the product from MAST and compare")
    args = ap.parse_args()
    c = Checker()

    print("Provenance")
    prov = json.loads(data.PROVENANCE_PATH.read_text())
    csv_info = prov["files"]["offline_csv"]
    digest = hashlib.sha256(data.OFFLINE_CSV.read_bytes()).hexdigest()
    c.check("offline CSV checksum matches provenance.json", digest == csv_info["sha256"])
    c.check("product is TIC 100100827 (WASP-18)", int(prov["product"]["tic_id"]) == 100100827)
    c.check("product is TESS Sector 2, SPOC, 120 s", prov["product"]["sector"] == 2 and prov["product"]["author"] == "SPOC" and abs(prov["product"]["exposure_seconds"] - 120) < 0.5)
    c.check("all identity checks recorded as passed", all(prov["identity_checks"].values()))

    print("Dataset")
    lc = data.load_offline()
    c.check("row count matches provenance", len(lc) == csv_info["n_rows"], f"{len(lc)} rows")
    t = lc.time[np.isfinite(lc.time)]
    c.check("timestamps strictly increasing", bool(np.all(np.diff(t) > 0)))
    c.check("time span is one TESS sector (25-29 d)", 25 < t[-1] - t[0] < 29, f"{t[-1] - t[0]:.2f} d")
    c.check("median cadence is 2 minutes", abs(np.median(np.diff(t)) * 1440 - 2.0) < 0.01)
    c.check("flux is physically plausible (positive e-/s)", bool(np.nanmin(lc.flux) > 0), f"median {np.nanmedian(lc.flux):.0f} e-/s")
    c.check("missing flux only on quality-flagged cadences", bool(np.all(lc.quality[np.isnan(lc.flux)] != 0)))

    if args.online:
        print("Archive comparison (online)")
        try:
            result = data.search_tess_lightcurves("WASP-18")
            live = data.download_lightcurve(data.select_product(result, sector=2))
            c.check("archive file has the same number of cadences", len(live) == len(lc))
            c.check("offline CSV equals archive PDCSAP flux", bool(np.allclose(live.flux, lc.flux, atol=1e-3, rtol=0, equal_nan=True)))
            c.check("archive file name matches provenance", live.meta["filename"] == prov["product"]["filename"])
        except data.DataUnavailableError as exc:
            c.check("MAST reachable", False, str(exc).splitlines()[0])

    print("Discovery pipeline (no reference values loaded yet)")
    star = pipeline.load_star()
    res = pipeline.discover(lc, stellar_radius_solar=star["adopted_radius"]["value_solar"])
    m = res["measured"]
    best = res["bls"]["best"]
    c.check("BLS peak is highly significant", best["sde"] > MIN_SDE, f"SDE {best['sde']:.1f}")
    c.check("many transits observed", m["n_transits"] >= 20, f"{m['n_transits']} transits")
    c.check("odd and even transits agree", res["odd_even"]["difference_sigma"] < 3, f"{res['odd_even']['difference_sigma']:.1f} sigma")
    c.check("clear folded transit", m["transit_snr"] > 100, f"S/N {m['transit_snr']:.0f}")
    saved = json.loads((data.PROCESSED_DIR / "pipeline_results.json").read_text())["measured"]
    c.check("results reproduce the saved pipeline_results.json", abs(saved["period_days"] - m["period_days"]) < 1e-9 and abs(saved["depth"] - m["depth"]) < 1e-9)

    print("Comparison with published values (answer book opened only now)")
    from exoplanet_detective import references

    refs = references.load_references(quiet=True)
    ref = references.primary(refs)
    spread = refs["spread_across_solutions"]
    dp = abs(best["period"] - ref["period_days"]) / ref["period_days"]
    c.check("BLS period within 0.1 % of published", dp < PERIOD_TOL_FRACTION, f"{best['period']:.5f} vs {ref['period_days']:.5f} d, {dp * 100:.4f} %")
    dp2 = abs(m["period_days"] - ref["period_days"])
    c.check("refined period within 5 sigma of published", dp2 < 5 * m["period_err_days"], f"{m['period_days']:.6f} +- {m['period_err_days']:.6f} d, diff {dp2 / m['period_err_days']:.1f} sigma")
    lo, hi = spread["depth_percent"]["min"], spread["depth_percent"]["max"]
    c.check("depth inside the range of published depths", lo <= m["depth"] * 100 <= hi, f"{m['depth'] * 100:.3f} % vs {lo}-{hi} %")
    dd = abs(m["duration_hours"] - ref["duration_hours"])
    c.check("duration within 0.15 h of published", dd < DURATION_TOL_HOURS, f"{m['duration_hours']:.3f} vs {ref['duration_hours']} h")
    lo, hi = spread["radius_ratio"]["min"], spread["radius_ratio"]["max"]
    c.check("radius ratio within 5 % of the published range", lo * 0.95 <= m["radius_ratio"] <= hi * 1.05, f"{m['radius_ratio']:.4f} vs {lo}-{hi}")
    rj = res["planet_radius"]["jupiter_radii"]
    lo, hi = spread["planet_radius_jupiter"]["min"], spread["planet_radius_jupiter"]["max"]
    c.check("planet radius inside the range of published radii", lo <= rj <= hi, f"{rj:.3f} vs {lo:.3f}-{hi:.3f} R_Jup")

    print(f"\n{'ALL CHECKS PASSED' if c.failed == 0 else str(c.failed) + ' CHECK(S) FAILED'}")
    return 0 if c.failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
