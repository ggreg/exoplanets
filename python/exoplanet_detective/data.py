"""Finding, downloading and loading TESS light curves.

Two routes lead to the same :class:`LightCurveData` container:

* **online**  -- query the MAST archive with ``lightkurve`` and download a FITS file;
* **offline** -- read the small CSV shipped in ``data/processed/`` which was derived
  from the same archive product by ``scripts/prepare_data.py``.

There is deliberately no synthetic fallback: if neither route works a
:class:`DataUnavailableError` with a plain-language explanation is raised.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import numpy as np

REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = REPO_ROOT / "data"
RAW_DIR = DATA_DIR / "raw"
PROCESSED_DIR = DATA_DIR / "processed"
METADATA_DIR = DATA_DIR / "metadata"
PROVENANCE_PATH = DATA_DIR / "provenance.json"
OFFLINE_CSV = PROCESSED_DIR / "wasp18_tess_s0002_spoc_120s.csv"

#: TESS times are "BTJD": Barycentric TESS Julian Date = BJD(TDB) - 2457000.0
BTJD_OFFSET = 2457000.0


class DataUnavailableError(RuntimeError):
    """Raised with a human-readable message when real observations cannot be obtained."""


@dataclass
class LightCurveData:
    """A light curve as plain NumPy arrays plus its provenance.

    ``time`` is in BTJD days. ``flux``/``flux_err`` are the pipeline's PDCSAP flux in
    electrons per second, ``sap_flux`` is the simple-aperture flux before systematics
    correction, ``quality`` is the SPOC quality bit-mask (0 = no known problem).
    Cadences the pipeline could not measure are kept, with NaN flux.
    """

    time: np.ndarray
    flux: np.ndarray
    flux_err: np.ndarray
    quality: np.ndarray
    sap_flux: np.ndarray | None = None
    meta: dict[str, Any] = field(default_factory=dict)

    def __len__(self) -> int:
        return len(self.time)


# --------------------------------------------------------------------------- online


def search_tess_lightcurves(target: str = "WASP-18"):
    """Return a lightkurve ``SearchResult`` listing every TESS light curve MAST holds
    for ``target`` (all sectors, pipelines and cadences)."""
    try:
        import lightkurve as lk

        result = lk.search_lightcurve(target, mission="TESS")
    except Exception as exc:  # network / archive problems
        raise DataUnavailableError(
            f"Could not query the MAST archive for {target!r}. This step needs an internet "
            f"connection and the archive to be online. Original problem: {exc}\n"
            "You can continue with the offline sample: load_offline()."
        ) from exc
    if len(result) == 0:
        raise DataUnavailableError(f"MAST returned no TESS light curves for {target!r}.")
    return result


def search_table(result) -> "Any":
    """A compact pandas view of a SearchResult: one row per archived product."""
    t = result.table.to_pandas()
    cols = ["mission", "author", "exptime", "target_name", "productFilename", "distance"]
    out = t[[c for c in cols if c in t.columns]].copy()
    out.insert(0, "row", range(len(out)))
    return out


def select_product(result, sector: int = 2, author: str = "SPOC", exptime: float = 120.0):
    """Pick exactly one product from a search, explicitly.

    Several products usually match one star (different sectors, pipelines, cadences).
    We filter on all three and insist on a unique answer rather than taking "the first".
    """
    t = result.table
    keep = [
        i
        for i in range(len(t))
        if str(t["author"][i]) == author
        and abs(float(t["exptime"][i]) - exptime) < 1e-6
        and f"Sector {sector:02d}" in str(t["mission"][i])
    ]
    if len(keep) == 0:
        raise DataUnavailableError(
            f"No {author} light curve with {exptime:.0f}-second cadence found for sector {sector}. "
            "Print search_table(result) to see what is available."
        )
    if len(keep) > 1:
        names = [str(t["productFilename"][i]) for i in keep]
        raise DataUnavailableError(f"Selection is ambiguous, {len(keep)} products match: {names}")
    return result[keep[0]]


def download_lightcurve(selected, download_dir: Path | str | None = None) -> LightCurveData:
    """Download (or reuse the cached copy of) one selected product and convert it.

    All cadences are kept (``quality_bitmask="none"``) so that quality filtering is an
    explicit, visible step in :mod:`processing` rather than something hidden here.
    """
    download_dir = Path(download_dir) if download_dir else RAW_DIR
    download_dir.mkdir(parents=True, exist_ok=True)
    try:
        lc = selected.download(
            download_dir=str(download_dir), quality_bitmask="none", flux_column="pdcsap_flux"
        )
    except Exception as exc:
        raise DataUnavailableError(
            f"Downloading the light curve failed: {exc}\n"
            "Check your connection, or continue with the offline sample: load_offline()."
        ) from exc
    if lc is None:
        raise DataUnavailableError("MAST returned no file for the selected product.")
    return from_lightkurve(lc, selected)


def _plain(values) -> np.ndarray:
    """Quantity / masked column -> plain float array with NaN for missing values."""
    arr = getattr(values, "value", values)
    if hasattr(arr, "filled"):
        arr = arr.filled(np.nan)
    return np.asarray(arr, dtype=float)


def from_lightkurve(lc, selected=None) -> LightCurveData:
    """Convert a lightkurve TessLightCurve into :class:`LightCurveData` with metadata."""
    m = lc.meta
    meta: dict[str, Any] = {
        "target": m.get("OBJECT"),
        "tic_id": m.get("TICID"),
        "mission": "TESS",
        "sector": m.get("SECTOR"),
        "camera": m.get("CAMERA"),
        "ccd": m.get("CCD"),
        "pipeline": m.get("ORIGIN"),
        "pipeline_version": m.get("PROCVER"),
        "data_release": m.get("DATA_REL"),
        "author": m.get("AUTHOR", "SPOC"),
        "flux_column": "PDCSAP_FLUX",
        "flux_unit": "electron / s",
        "time_format": "BTJD = BJD(TDB) - 2457000.0",
        "time_system": m.get("TIMESYS"),
        "time_reference": m.get("TIMEREF"),
        "exposure_seconds": round(float(m.get("TIMEDEL", np.nan)) * 86400.0, 3),
        "ra_deg": m.get("RA_OBJ"),
        "dec_deg": m.get("DEC_OBJ"),
        "tess_mag": m.get("TESSMAG"),
        "date_obs_start": m.get("DATE-OBS"),
        "date_obs_end": m.get("DATE-END"),
        "crowdsap": m.get("CROWDSAP"),
        "flfrcsap": m.get("FLFRCSAP"),
        "cdpp_1hr_ppm": m.get("CDPP1_0"),
        "filename": Path(str(m.get("FILENAME", ""))).name or None,
    }
    if selected is not None:
        t = selected.table
        for key in ("obs_id", "obsid", "dataURI", "productFilename", "proposal_id", "provenance_name"):
            if key in t.colnames:
                meta[f"mast_{key}"] = str(t[key][0])
    sap = _plain(lc["sap_flux"]) if "sap_flux" in lc.colnames else None
    return LightCurveData(
        time=_plain(lc.time.value),
        flux=_plain(lc["pdcsap_flux"] if "pdcsap_flux" in lc.colnames else lc.flux),
        flux_err=_plain(lc["pdcsap_flux_err"] if "pdcsap_flux_err" in lc.colnames else lc.flux_err),
        quality=np.asarray(lc.quality, dtype=np.int64),
        sap_flux=sap,
        meta=meta,
    )


# -------------------------------------------------------------------------- offline


def _read_csv(path) -> dict[str, np.ndarray]:
    """Read a CSV with '#' comment lines and a header row into float columns."""
    import pandas as pd

    table = pd.read_csv(path, comment="#")
    return {str(c).strip(): table[c].to_numpy(dtype=float) for c in table.columns}


def load_offline(path: Path | str | None = None) -> LightCurveData:
    """Load the bundled, real-observation-derived sample (no network needed).

    The CSV holds every cadence of the archived product, unfiltered, in the documented
    schema ``time_btjd,pdcsap_flux,pdcsap_flux_err,sap_flux,quality``. Its provenance
    is recorded in ``data/provenance.json``.
    """
    path = Path(path) if path else OFFLINE_CSV
    if not path.exists():
        raise DataUnavailableError(
            f"The offline dataset {path} is missing. Re-create it with "
            "`uv run python scripts/prepare_data.py` (needs internet), or restore it from git."
        )
    raw = _read_csv(path)
    meta: dict[str, Any] = {}
    if PROVENANCE_PATH.exists():
        meta = dict(json.loads(PROVENANCE_PATH.read_text()).get("product", {}))
    meta["loaded_from"] = f"offline sample {path.name}"
    return LightCurveData(
        time=raw["time_btjd"],
        flux=raw["pdcsap_flux"],
        flux_err=raw["pdcsap_flux_err"],
        quality=raw["quality"].astype(np.int64),
        sap_flux=raw["sap_flux"],
        meta=meta,
    )


def load_csv(path: Path | str) -> LightCurveData:
    """Load a user-provided CSV with a header row and at least ``time,flux`` columns.

    Optional columns: ``flux_err``, ``quality``. The same schema is accepted by
    Mission Control's "bring your own data" mode on the website.
    """
    raw = _read_csv(path)
    names = tuple(raw)
    if "time" not in names or "flux" not in names:
        raise DataUnavailableError(
            f"{path} needs a header row with at least the columns 'time' and 'flux'; found {names}."
        )
    n = len(raw["time"])
    return LightCurveData(
        time=raw["time"],
        flux=raw["flux"],
        flux_err=raw["flux_err"] if "flux_err" in names else np.full(n, np.nan),
        quality=raw["quality"].astype(np.int64) if "quality" in names else np.zeros(n, np.int64),
        meta={"loaded_from": str(path)},
    )


def load(mode: str = "auto", target: str = "WASP-18", sector: int = 2) -> LightCurveData:
    """Convenience loader. ``mode`` is 'online', 'offline' or 'auto' (online, then offline).

    In 'auto' mode a failed download falls back to the bundled *real* sample and says so
    in ``meta['loaded_from']`` -- never to simulated data.
    """
    if mode not in {"online", "offline", "auto"}:
        raise ValueError("mode must be 'online', 'offline' or 'auto'")
    if mode == "offline":
        return load_offline()
    try:
        result = search_tess_lightcurves(target)
        data = download_lightcurve(select_product(result, sector=sector))
        data.meta["loaded_from"] = "MAST archive (online)"
        return data
    except DataUnavailableError as exc:
        if mode == "online":
            raise
        print(f"[online retrieval failed -> using the bundled real-data sample]\n  {exc}")
        return load_offline()
