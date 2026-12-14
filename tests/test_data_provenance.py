"""The bundled dataset is real, attributed, and matches its recorded provenance."""

import hashlib
import json

import numpy as np
import pytest

from exoplanet_detective import data, references

ROOT = data.REPO_ROOT


@pytest.fixture(scope="module")
def prov():
    return json.loads(data.PROVENANCE_PATH.read_text())


def test_checksum_matches(prov):
    assert hashlib.sha256(data.OFFLINE_CSV.read_bytes()).hexdigest() == prov["files"]["offline_csv"]["sha256"]


def test_product_identity(prov):
    p = prov["product"]
    assert int(p["tic_id"]) == 100100827
    assert (p["sector"], p["author"], p["flux_column"]) == (2, "SPOC", "PDCSAP_FLUX")
    assert p["filename"].startswith("tess2018234235059-s0002-0000000100100827") and p["filename"].endswith("_lc.fits")
    assert p["time_system"] == "TDB" and "2457000" in p["time_format"]
    assert all(prov["identity_checks"].values())
    assert "TESS mission" in prov["attribution"] and "MAST" in prov["attribution"]


def test_offline_dataset_shape(real_lc, prov):
    assert len(real_lc) == prov["contents"]["n_cadences"] == 18699
    assert int(np.isnan(real_lc.flux).sum()) == prov["contents"]["n_missing_flux"]
    t = real_lc.time
    assert np.all(np.diff(t) > 0)
    assert np.median(np.diff(t)) * 1440 == pytest.approx(2.0, abs=0.01)
    assert real_lc.meta["loaded_from"].startswith("offline sample")


def test_website_dataset_is_the_same_observations(real_lc):
    web = json.loads((ROOT / "website/public/data/wasp18_s2_lightcurve.json").read_text())
    assert web["kind"] == "REAL OBSERVATIONS" and web["n"] == len(real_lc)
    flux = np.array([np.nan if v is None else v for v in web["pdcsap"]])
    assert np.allclose(flux, real_lc.flux, atol=0.051, rtol=0, equal_nan=True)
    assert np.allclose(web["time"], real_lc.time, atol=1e-6, rtol=0)
    assert web["quality"] == real_lc.quality.tolist()
    for name in ("wasp18_star.json", "wasp18b_references.json", "provenance.json"):
        src = "provenance.json" if name == "provenance.json" else f"metadata/{name}"
        assert (ROOT / "website/public/data" / name).read_text() == (ROOT / "data" / src).read_text()


def test_missing_offline_file_gives_helpful_error(tmp_path):
    with pytest.raises(data.DataUnavailableError, match="prepare_data.py"):
        data.load_offline(tmp_path / "nope.csv")


def test_bad_csv_schema_gives_helpful_error(tmp_path):
    p = tmp_path / "x.csv"
    p.write_text("a,b\n1,2\n")
    with pytest.raises(data.DataUnavailableError, match="'time' and 'flux'"):
        data.load_csv(p)


def test_reference_file_is_versioned_and_sourced():
    refs = references.load_references(quiet=True)
    assert refs["version"] and refs["retrieved"] and "exoplanetarchive" in refs["source_url"]
    assert len(refs["solutions"]) > 5
    for s in refs["solutions"]:
        assert s["citation"] and s["url"].startswith("http")
    assert sum(s["nasa_default_solution"] for s in refs["solutions"]) == 1


@pytest.mark.network
def test_online_product_matches_offline(real_lc):
    result = data.search_tess_lightcurves("WASP-18")
    live = data.download_lightcurve(data.select_product(result, sector=2))
    assert np.allclose(live.flux, real_lc.flux, atol=1e-3, rtol=0, equal_nan=True)
