"""Execute the notebook top-to-bottom in a fresh kernel and verify what it produced.

    uv run python scripts/validate_notebook.py                  # offline + online
    uv run python scripts/validate_notebook.py --modes offline  # no network needed

For each mode the notebook is run from a clean kernel with EXODET_MODE set, and the
research report it writes is checked against (a) the independent pipeline results and
(b) the published values. The last run's executed notebook is saved in place, so the
committed .ipynb always contains real outputs. With both modes, the online run is last.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

import nbformat
from nbclient import NotebookClient
from nbclient.exceptions import CellExecutionError

ROOT = Path(__file__).resolve().parents[1]
NB = ROOT / "notebooks" / "01_rediscover_wasp18b.ipynb"
OUT = ROOT / "notebooks" / "outputs"


def run(mode: str) -> dict:
    report_path = OUT / "research_report.json"
    if report_path.exists():
        report_path.unlink()
    nb = nbformat.read(NB, as_version=4)
    os.environ["EXODET_MODE"] = mode
    client = NotebookClient(nb, timeout=900, kernel_name="python3", resources={"metadata": {"path": str(NB.parent)}})
    t0 = time.time()
    try:
        client.execute()
    except CellExecutionError as exc:
        print(f"[{mode}] notebook execution FAILED:\n{exc}", file=sys.stderr)
        raise SystemExit(1)
    elapsed = time.time() - t0
    nbformat.write(nb, NB)

    n_code = sum(c.cell_type == "code" for c in nb.cells)
    n_err = sum(o.output_type == "error" for c in nb.cells if c.cell_type == "code" for o in c.outputs)
    n_img = sum("image/png" in o.get("data", {}) for c in nb.cells if c.cell_type == "code" for o in c.outputs)
    text = "\n".join(o.get("text", "") for c in nb.cells if c.cell_type == "code" for o in c.outputs if o.output_type == "stream")
    report = json.loads(report_path.read_text())
    return {"mode": mode, "seconds": elapsed, "n_code": n_code, "n_err": n_err, "n_img": n_img, "text": text, "report": report}


def check(label: str, ok: bool, detail: str = "") -> bool:
    print(f"  [{'PASS' if ok else 'FAIL'}] {label}" + (f"  ({detail})" if detail else ""))
    return ok


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--modes", nargs="+", default=["offline", "online"], choices=["offline", "online", "auto"])
    args = ap.parse_args()

    pipeline_results = json.loads((ROOT / "data/processed/pipeline_results.json").read_text())["measured"]
    refs = json.loads((ROOT / "data/metadata/wasp18b_references.json").read_text())
    ref = next(s for s in refs["solutions"] if s["id"] == refs["primary_solution"])
    ok = True
    reports = []
    for mode in args.modes:
        r = run(mode)
        m = r["report"]["measurements"]
        reports.append(m)
        print(f"\nNotebook executed in {mode} mode: {r['seconds']:.0f} s, {r['n_code']} code cells, {r['n_img']} figures")
        ok &= check("no cell raised an error", r["n_err"] == 0)
        ok &= check("at least 11 figures rendered", r["n_img"] >= 11, f"{r['n_img']}")
        expected_source = "offline sample" if mode == "offline" else "MAST archive (online)"
        ok &= check(f"data loaded from '{expected_source}'", expected_source in r["report"]["observations"]["loaded_from"], r["report"]["observations"]["loaded_from"])
        ok &= check("report is for TIC 100100827, sector 2", r["report"]["target"]["tic_id"] == 100100827 and r["report"]["observations"]["sector"] == 2)
        # Offline must match the saved pipeline run exactly. Online reads the FITS file
        # directly (the CSV is rounded to 1e-7 d / 1e-3 e-/s), so tiny differences far
        # below the measurement uncertainty are expected and allowed.
        p_tol = 1e-9 if mode == "offline" else 0.25 * m["period_err_days"]
        d_tol = 1e-9 if mode == "offline" else 0.25 * m["depth_per_transit_err"]
        dp = abs(m["period_days"] - pipeline_results["period_days"])
        dd = abs(m["depth"] - pipeline_results["depth"])
        ok &= check("report period agrees with the independent pipeline result", dp < p_tol, f"{m['period_days']:.7f} d, diff {dp / m['period_err_days']:.2f} sigma")
        ok &= check("report depth agrees with the independent pipeline result", dd < d_tol, f"{m['depth'] * 100:.4f} %, diff {dd / m['depth_per_transit_err']:.2f} sigma")
        ok &= check("period within 0.1 % of published", abs(m["period_days"] / ref["period_days"] - 1) < 1e-3)
        ok &= check("results unchanged by the reveal (notebook's own assertion ran)", "identical before and after opening the reference file" in r["text"])
        ok &= check("figures saved to disk", len(list((OUT / "figures").glob("*.png"))) >= 11)
        ok &= check("report lists limitations and comparison rows", len(r["report"]["limitations"]) >= 3 and len(r["report"]["comparison_with_published"]["rows"]) >= 4)
    if len(reports) == 2:
        a, b = reports
        same = (
            abs(a["period_days"] - b["period_days"]) < 0.25 * a["period_err_days"]
            and abs(a["depth"] - b["depth"]) < 0.25 * a["depth_per_transit_err"]
            and abs(a["duration_hours"] - b["duration_hours"]) < 0.25 * a["duration_formal_err_hours"]
        )
        print()
        ok &= check("online and offline runs agree to within 0.25 sigma on period, depth and duration", same)
    print("\nNOTEBOOK VALIDATION " + ("PASSED" if ok else "FAILED"))
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
