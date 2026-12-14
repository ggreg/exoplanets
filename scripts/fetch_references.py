"""Fetch published WASP-18 b parameters from the NASA Exoplanet Archive (TAP service)
and write the versioned reference + stellar metadata files.

    uv run python scripts/fetch_references.py

Nothing is typed in by hand: every number in the output files comes from the archive
response, together with the publication it is attributed to.
"""

from __future__ import annotations

import html
import json
import re
import sys
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
META = ROOT / "data" / "metadata"
TAP = "https://exoplanetarchive.ipac.caltech.edu/TAP/sync"
COLS = (
    "pl_name,default_flag,pl_orbper,pl_orbpererr1,pl_orbpererr2,pl_trandep,pl_trandeperr1,pl_trandeperr2,"
    "pl_trandur,pl_trandurerr1,pl_trandurerr2,pl_ratror,pl_ratrorerr1,pl_ratrorerr2,pl_radj,pl_radjerr1,"
    "pl_radjerr2,st_rad,st_raderr1,st_raderr2,pl_tranmid,pl_orbincl,pl_imppar,pl_bmassj,pl_bmassprov,"
    "st_teff,st_mass,pl_refname,st_refname,pl_pubdate,rowupdate,tic_id,hostname,disc_year,disc_facility,discoverymethod"
)
COMP_COLS = (
    "pl_name,pl_orbper,pl_trandep,pl_trandur,pl_ratror,pl_radj,st_rad,pl_bmassj,st_teff,st_mass,sy_dist,"
    "sy_vmag,sy_tmag,disc_year,disc_facility,discoverymethod,tic_id,hostname"
)


def tap(query: str) -> list[dict]:
    url = TAP + "?" + urllib.parse.urlencode({"query": query, "format": "json"})
    req = urllib.request.Request(url, headers={"User-Agent": "exoplanet-detective-education"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.loads(resp.read().decode())


def parse_ref(refname: str | None) -> dict | None:
    if not refname:
        return None
    href = re.search(r"href=(\S+)", refname)
    text = html.unescape(re.sub(r"<[^>]+>", "", refname)).strip()
    return {"citation": text, "url": href.group(1) if href else None}


def val(row, key, e1=None, e2=None):
    if row.get(key) is None:
        return None
    out = {"value": row[key]}
    if e1 and row.get(e1) is not None:
        out["err_plus"] = row[e1]
    if e2 and row.get(e2) is not None:
        out["err_minus"] = abs(row[e2])
    return out


def main() -> int:
    rows = tap(f"select {COLS} from ps where pl_name='WASP-18 b'")
    comp = tap(f"select {COMP_COLS} from pscomppars where pl_name='WASP-18 b'")
    if not rows or not comp:
        print("The archive returned no rows; nothing written.", file=sys.stderr)
        return 1

    solutions = []
    for r in rows:
        ref = parse_ref(r["pl_refname"])
        sid = re.sub(r"[^a-z0-9]+", "_", ref["citation"].lower()).strip("_")
        sol = {
            "id": sid,
            "citation": ref["citation"],
            "url": ref["url"],
            "published": r["pl_pubdate"],
            "archive_row_updated": r["rowupdate"],
            "nasa_default_solution": bool(r["default_flag"]),
            "period_days": r["pl_orbper"],
            "period_err_days": r["pl_orbpererr1"],
            "depth_percent": r["pl_trandep"],
            "depth_err_percent": r["pl_trandeperr1"],
            "duration_hours": r["pl_trandur"],
            "duration_err_hours": r["pl_trandurerr1"],
            "radius_ratio": r["pl_ratror"],
            "planet_radius_jupiter": r["pl_radj"],
            "planet_radius_err_jupiter": r["pl_radjerr1"],
            "stellar_radius_solar": r["st_rad"],
            "stellar_radius_err_solar": r["st_raderr1"],
            "stellar_reference": (parse_ref(r["st_refname"]) or {}).get("citation"),
            "transit_midpoint_bjd": r["pl_tranmid"],
            "inclination_deg": r["pl_orbincl"],
            "impact_parameter": r["pl_imppar"],
            "planet_mass_jupiter": r["pl_bmassj"],
        }
        solutions.append(sol)
    solutions.sort(key=lambda s: (s["published"], s["id"]))
    default = next(s for s in solutions if s["nasa_default_solution"])
    c = comp[0]

    def spread(key):
        v = [s[key] for s in solutions if s[key] is not None]
        return {"min": min(v), "max": max(v), "n_solutions": len(v)}

    refs = {
        "planet": "WASP-18 b",
        "version": f"{date.today().isoformat()}.1",
        "retrieved": date.today().isoformat(),
        "source": "NASA Exoplanet Archive, Planetary Systems (ps) and Composite Parameters (pscomppars) tables, via TAP",
        "source_url": "https://exoplanetarchive.ipac.caltech.edu/overview/WASP-18",
        "query": f"select ... from ps where pl_name='WASP-18 b'  ({TAP})",
        "usage": "For post-analysis validation ONLY. Never an input to the period search or the measurements.",
        "note": (
            "Several independent published solutions exist and they do not agree exactly: they use different "
            "data, stellar models and limb-darkening treatments. There is no single 'right' literature value."
        ),
        "primary_solution": default["id"],
        "primary_solution_reason": "Flagged as the default parameter set by the NASA Exoplanet Archive at retrieval time.",
        "same_data_solution": "shporer_et_al_2019",
        "same_data_solution_reason": "Shporer et al. 2019 analysed TESS Sectors 2 and 3, i.e. it includes the light curve used here.",
        "spread_across_solutions": {
            k: spread(k)
            for k in ("period_days", "depth_percent", "duration_hours", "radius_ratio", "planet_radius_jupiter", "stellar_radius_solar")
        },
        "nasa_composite": {
            "description": "NASA 'composite' row: a mix-and-match of values from different papers, not one self-consistent solution.",
            "period_days": c["pl_orbper"],
            "depth_percent": c["pl_trandep"],
            "duration_hours": c["pl_trandur"],
            "radius_ratio": c["pl_ratror"],
            "planet_radius_jupiter": c["pl_radj"],
            "stellar_radius_solar": c["st_rad"],
            "planet_mass_jupiter": c["pl_bmassj"],
        },
        "discovery": {
            "year": default_row(rows)["disc_year"],
            "facility": default_row(rows)["disc_facility"],
            "method": default_row(rows)["discoverymethod"],
        },
        "solutions": solutions,
    }
    META.mkdir(parents=True, exist_ok=True)
    (META / "wasp18b_references.json").write_text(json.dumps(refs, indent=2, ensure_ascii=False) + "\n")

    d = default_row(rows)
    radii = [
        {
            "value_solar": s["stellar_radius_solar"],
            "err_solar": s["stellar_radius_err_solar"],
            "citation": s["stellar_reference"] or s["citation"],
            "published": s["published"],
        }
        for s in solutions
        if s["stellar_radius_solar"] is not None
    ]
    star = {
        "star": d["hostname"],
        "tic_id": d["tic_id"],
        "retrieved": date.today().isoformat(),
        "source": refs["source"],
        "source_url": refs["source_url"],
        "purpose": (
            "Properties of the STAR, measured independently of our transit analysis (spectroscopy, parallax, "
            "stellar models). A stellar radius is the one external ingredient needed to turn Rp/R* into a planet radius."
        ),
        "adopted_radius": {
            "value_solar": d["st_rad"],
            "err_plus_solar": d["st_raderr1"],
            "err_minus_solar": abs(d["st_raderr2"]),
            "citation": parse_ref(d["st_refname"])["citation"],
            "url": parse_ref(d["st_refname"])["url"],
            "why": "Stellar radius of the NASA Exoplanet Archive default parameter set.",
        },
        "other_published_radii": radii,
        "effective_temperature_k": c["st_teff"],
        "mass_solar": c["st_mass"],
        "distance_pc": c["sy_dist"],
        "v_mag": c["sy_vmag"],
        "tess_mag": c["sy_tmag"],
    }
    (META / "wasp18_star.json").write_text(json.dumps(star, indent=2, ensure_ascii=False) + "\n")
    print(f"Wrote {len(solutions)} published solutions; default = {default['citation']}")
    print("Composite row:", {k: v for k, v in refs["nasa_composite"].items() if k != "description"})
    return 0


def default_row(rows):
    return next(r for r in rows if r["default_flag"])


if __name__ == "__main__":
    raise SystemExit(main())
