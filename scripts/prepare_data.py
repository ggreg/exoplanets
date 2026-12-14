"""Download, verify and package the real TESS observations of WASP-18.

    uv run python scripts/prepare_data.py

What it does (and records in data/provenance.json):

1. asks MAST for every TESS light curve of WASP-18 and saves the listing;
2. explicitly selects the SPOC 120-second Sector 2 product and checks its identity;
3. downloads the FITS file (cached in data/raw/);
4. writes the unfiltered offline CSV used by the notebook's offline mode;
5. runs the discovery pipeline and saves the results;
6. writes the compact JSON files used by the website, including a small sample of the
   target-pixel file for the detector visualisation.

If any archive step fails, the script stops with an error. It never invents data.
"""

from __future__ import annotations

import hashlib
import json
import shutil
import sys
import warnings
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

warnings.filterwarnings("ignore")
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))

from exoplanet_detective import __version__, data, export, pipeline, processing  # noqa: E402

TARGET = "WASP-18"
EXPECTED_TIC = 100100827  # TESS Input Catalog ID of WASP-18 (NASA Exoplanet Archive: "TIC 100100827")
SECTOR = 2
WEB_DATA = ROOT / "website" / "public" / "data"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> int:
    import lightkurve as lk

    print(f"1. Searching MAST for TESS light curves of {TARGET} ...")
    result = data.search_tess_lightcurves(TARGET)
    listing = data.search_table(result)
    data.METADATA_DIR.mkdir(parents=True, exist_ok=True)
    listing.to_csv(data.METADATA_DIR / "mast_search_wasp18.csv", index=False)
    print(f"   {len(listing)} products found (listing saved to data/metadata/mast_search_wasp18.csv)")
    print(listing.to_string(index=False, max_rows=12))

    print(f"\n2. Selecting SPOC / 120 s / Sector {SECTOR} ...")
    selected = data.select_product(result, sector=SECTOR, author="SPOC", exptime=120.0)
    lc = data.download_lightcurve(selected)
    m = lc.meta

    print("3. Verifying product identity ...")
    checks = {
        "tic_id_matches_wasp18": int(m["tic_id"]) == EXPECTED_TIC,
        "sector_is_2": int(m["sector"]) == SECTOR,
        "cadence_is_120s": abs(m["exposure_seconds"] - 120.0) < 0.5,
        "pipeline_is_spoc": m["author"] == "SPOC" and "Ames" in str(m["pipeline"]),
        "time_system_is_tdb": m["time_system"] == "TDB",
        "has_observations": int(np.isfinite(lc.flux).sum()) > 10000,
    }
    for name, ok in checks.items():
        print(f"   {'ok ' if ok else 'FAIL'} {name}")
    if not all(checks.values()):
        print("Identity verification failed; nothing written.", file=sys.stderr)
        return 1

    fits_path = next(data.RAW_DIR.rglob(m["filename"]))
    print(f"   FITS file: {fits_path.relative_to(ROOT)}")

    print("4. Writing the offline CSV ...")
    data.PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    header = (
        f"# WASP-18 (TIC {EXPECTED_TIC}) - TESS Sector {SECTOR} - SPOC 2-minute light curve, ALL cadences, unfiltered.\n"
        f"# Source: NASA TESS mission / SPOC pipeline (NASA Ames), archived at MAST (STScI). File {m['filename']}\n"
        "# time_btjd = BJD(TDB) - 2457000 [days]; fluxes in electrons/second; quality = SPOC bit mask (0 = good).\n"
        "# Empty flux = the pipeline produced no measurement for that cadence. See data/provenance.json.\n"
    )
    with open(data.OFFLINE_CSV, "w") as fh:
        fh.write(header)
        fh.write("time_btjd,pdcsap_flux,pdcsap_flux_err,sap_flux,quality\n")
        for t, f, e, s, q in zip(lc.time, lc.flux, lc.flux_err, lc.sap_flux, lc.quality):
            fmt = lambda v, p: "nan" if not np.isfinite(v) else f"{v:.{p}f}"  # noqa: E731
            fh.write(f"{fmt(t, 7)},{fmt(f, 3)},{fmt(e, 3)},{fmt(s, 3)},{int(q)}\n")
    # round-trip check: the CSV must reproduce the FITS values
    back = data.load_offline()
    assert np.allclose(back.flux, lc.flux, rtol=0, atol=1e-3, equal_nan=True)
    ok_t = np.isfinite(lc.time)
    assert np.allclose(back.time[ok_t], lc.time[ok_t], rtol=0, atol=1e-7)
    print(f"   {data.OFFLINE_CSV.relative_to(ROOT)}  ({len(lc)} cadences, round-trip verified)")

    print("5. Running the discovery pipeline on the offline CSV ...")
    star = pipeline.load_star()
    results = pipeline.discover(back, stellar_radius_solar=star["adopted_radius"]["value_solar"])
    ms = results["measured"]
    print(f"   BLS best period   : {results['bls']['best']['period']:.5f} d")
    print(f"   refined period    : {ms['period_days']:.6f} +- {ms['period_err_days']:.6f} d")
    print(f"   depth / duration  : {ms['depth'] * 100:.3f} %  /  {ms['duration_hours']:.3f} h")
    print(f"   radius ratio      : {ms['radius_ratio']:.4f}")
    export.write_json(data.PROCESSED_DIR / "pipeline_results.json", results)

    quality_counts = {str(int(q)): int((lc.quality == q).sum()) for q in np.unique(lc.quality)}
    provenance = {
        "schema": "exoplanet-detective/provenance/v1",
        "created_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "created_by": f"scripts/prepare_data.py (exoplanet_detective {__version__}, lightkurve {lk.__version__})",
        "attribution": (
            "This project includes data collected by the TESS mission, obtained from the MAST data archive at "
            "the Space Telescope Science Institute (STScI). Funding for the TESS mission is provided by the "
            "NASA Explorer Program. Light curve produced by the TESS Science Processing Operations Center "
            "(SPOC) at NASA Ames Research Center (Jenkins et al. 2016)."
        ),
        "product": m,
        "archive": {
            "name": "MAST - Mikulski Archive for Space Telescopes",
            "data_uri": m.get("mast_dataURI"),
            "download_url": "https://mast.stsci.edu/api/v0.1/Download/file?uri=" + str(m.get("mast_dataURI")),
            "portal_url": "https://mast.stsci.edu/portal/Mashup/Clients/Mast/Portal.html?searchQuery=TIC%20100100827",
            "collection_doi": "10.17909/t9-nmc8-f686",
            "collection_doi_note": "MAST DOI for the TESS 2-minute light-curve collection (all sectors).",
            "n_products_matching_target": int(len(listing)),
            "selection_rule": f"author == 'SPOC' and exptime == 120 s and sector == {SECTOR} (must be unique)",
        },
        "identity_checks": checks,
        "files": {
            "fits": {"name": fits_path.name, "sha256": sha256(fits_path), "bytes": fits_path.stat().st_size, "kept_in_git": False},
            "offline_csv": {
                "path": str(data.OFFLINE_CSV.relative_to(ROOT)),
                "sha256": sha256(data.OFFLINE_CSV),
                "bytes": data.OFFLINE_CSV.stat().st_size,
                "n_rows": int(len(lc)),
                "columns": {
                    "time_btjd": "BJD(TDB) - 2457000.0, days, mid-cadence, barycentric-corrected by SPOC",
                    "pdcsap_flux": "Pre-search Data Conditioning SAP flux, e-/s (systematics-corrected, crowding-corrected)",
                    "pdcsap_flux_err": "1-sigma uncertainty of pdcsap_flux, e-/s",
                    "sap_flux": "Simple Aperture Photometry flux, e-/s (before systematics correction)",
                    "quality": "SPOC QUALITY bit mask; 0 means no known issue",
                },
            },
        },
        "contents": {
            "n_cadences": int(len(lc)),
            "n_missing_flux": int(np.isnan(lc.flux).sum()),
            "n_quality_flagged": int((lc.quality != 0).sum()),
            "quality_value_counts": quality_counts,
            "quality_bits_present": sorted({n for q in np.unique(lc.quality) for n in processing.describe_quality(q)}),
            "time_start_btjd": float(np.nanmin(lc.time)),
            "time_end_btjd": float(np.nanmax(lc.time)),
        },
        "transformations_from_fits_to_csv": [
            "Selected columns TIME, PDCSAP_FLUX, PDCSAP_FLUX_ERR, SAP_FLUX, QUALITY from the LIGHTCURVE extension.",
            "Kept every cadence (no quality filtering, no normalisation, no detrending).",
            "Rounded time to 1e-7 d and fluxes to 1e-3 e-/s (far below the measurement noise).",
        ],
        "analysis_processing_defaults": results["processing_log"],
    }
    export.write_json(data.PROVENANCE_PATH, provenance)

    print("6. Writing website data files ...")
    WEB_DATA.mkdir(parents=True, exist_ok=True)
    web = {
        "schema": "exoplanet-detective/lightcurve/v1",
        "kind": "REAL OBSERVATIONS",
        "attribution": provenance["attribution"],
        "meta": m,
        "archive": provenance["archive"],
        "columns": provenance["files"]["offline_csv"]["columns"],
        "n": int(len(lc)),
        "time": export.round_list(lc.time, 6),
        "pdcsap": export.round_list(lc.flux, 1),
        "err": export.round_list(lc.flux_err, 1),
        "sap": export.round_list(lc.sap_flux, 1),
        "quality": [int(q) for q in lc.quality],
    }
    export.write_json(WEB_DATA / "wasp18_s2_lightcurve.json", web, indent=None)
    shutil.copy(data.METADATA_DIR / "wasp18_star.json", WEB_DATA / "wasp18_star.json")
    shutil.copy(data.METADATA_DIR / "wasp18b_references.json", WEB_DATA / "wasp18b_references.json")
    shutil.copy(data.PROVENANCE_PATH, WEB_DATA / "provenance.json")

    print("7. Target-pixel sample for the detector visualisation ...")
    tsr = lk.search_targetpixelfile(TARGET, mission="TESS", sector=SECTOR, author="SPOC", exptime=120)
    if len(tsr) != 1:
        print(f"Expected exactly one target pixel file, found {len(tsr)}.", file=sys.stderr)
        return 1
    tpf = tsr.download(download_dir=str(data.RAW_DIR), quality_bitmask="default")
    assert int(tpf.meta["TICID"]) == EXPECTED_TIC
    flux = np.asarray(tpf.flux.value, float)  # (n, rows, cols) background-subtracted e-/s
    bkg = np.asarray(tpf.flux_bkg.value, float)
    t = np.asarray(tpf.time.value, float)
    # a ~3-day window, averaged in 10-minute bins (5 cadences)
    t_start = float(np.nanmin(t)) + 1.0
    sel = np.flatnonzero((t >= t_start) & (t < t_start + 3.0) & np.isfinite(flux).all(axis=(1, 2)))
    nb = len(sel) // 5
    sel = sel[: nb * 5]
    cube = flux[sel].reshape(nb, 5, *flux.shape[1:]).mean(axis=1)
    cube_bkg = bkg[sel].reshape(nb, 5, *flux.shape[1:]).mean(axis=1)
    tb = t[sel].reshape(nb, 5).mean(axis=1)
    tpf_fits = next(data.RAW_DIR.rglob(Path(str(tpf.path)).name))
    tpf_web = {
        "schema": "exoplanet-detective/tpf-sample/v1",
        "kind": "REAL OBSERVATIONS",
        "description": (
            "Real TESS pixels around WASP-18: a 3-day stretch of the Sector 2 target pixel file, averaged in "
            "10-minute bins (5 cadences each). 'flux' is the calibrated, background-subtracted pixel flux; "
            "'background' is the sky level the pipeline subtracted."
        ),
        "attribution": provenance["attribution"],
        "file": tpf_fits.name,
        "sha256": sha256(tpf_fits),
        "tic_id": int(tpf.meta["TICID"]),
        "sector": int(tpf.meta["SECTOR"]),
        "camera": int(tpf.meta["CAMERA"]),
        "ccd": int(tpf.meta["CCD"]),
        "shape": [int(flux.shape[1]), int(flux.shape[2])],
        "pixel_scale_arcsec": 21.0,
        "bin_minutes": 10,
        "unit": "electron / s",
        "pipeline_aperture": tpf.pipeline_mask.astype(int).tolist(),
        "median_image": np.round(np.nanmedian(flux, axis=0), 1).tolist(),
        "time": export.round_list(tb, 5),
        "flux": np.round(cube, 0).astype(int).tolist(),
        "background": np.round(cube_bkg.mean(axis=0), 1).tolist(),
    }
    export.write_json(WEB_DATA / "wasp18_s2_tpf_sample.json", tpf_web, indent=None)
    provenance["files"]["target_pixel_fits"] = {"name": tpf_fits.name, "sha256": sha256(tpf_fits), "kept_in_git": False}
    export.write_json(data.PROVENANCE_PATH, provenance)
    shutil.copy(data.PROVENANCE_PATH, WEB_DATA / "provenance.json")

    for p in sorted(WEB_DATA.glob("*.json")):
        print(f"   {p.relative_to(ROOT)}  {p.stat().st_size / 1024:.0f} kB")
    print("\nDone. Next: uv run python scripts/verify_dataset.py")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except data.DataUnavailableError as exc:
        print(f"\nCould not obtain the real observations:\n  {exc}", file=sys.stderr)
        raise SystemExit(2)
