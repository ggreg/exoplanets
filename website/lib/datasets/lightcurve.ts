/** Loading the bundled real observations (and user CSV files). */

import type { RawLightCurve } from "@/lib/astronomy/processing";

export interface LightCurveMeta {
  target: string;
  tic_id: number;
  sector: number;
  camera: number;
  ccd: number;
  pipeline: string;
  pipeline_version: string;
  author: string;
  flux_column: string;
  flux_unit: string;
  time_format: string;
  time_system: string;
  exposure_seconds: number;
  ra_deg: number;
  dec_deg: number;
  tess_mag: number;
  date_obs_start: string;
  date_obs_end: string;
  crowdsap: number;
  filename: string;
  [key: string]: unknown;
}

export interface Dataset extends RawLightCurve {
  time: Float64Array;
  flux: Float64Array;
  fluxErr: Float64Array;
  quality: Int32Array;
  sap: Float64Array | null;
  kind: "REAL OBSERVATIONS" | "USER FILE";
  label: string;
  attribution: string;
  meta: Partial<LightCurveMeta>;
  archive?: { data_uri?: string; download_url?: string; portal_url?: string; collection_doi?: string; n_products_matching_target?: number; selection_rule?: string };
}

const nanArray = (a: (number | null)[]) => Float64Array.from(a, (v) => (v === null ? NaN : v));

export const DATA_BASE = (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + "/data";

let cached: Promise<Dataset> | null = null;

/** The verified WASP-18 TESS Sector 2 light curve shipped with the site (no network to MAST needed). */
export function loadWasp18(): Promise<Dataset> {
  if (!cached) {
    cached = fetch(`${DATA_BASE}/wasp18_s2_lightcurve.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`The observation file could not be loaded (HTTP ${r.status}).`);
        return r.json();
      })
      .then((j) => ({
        time: Float64Array.from(j.time),
        flux: nanArray(j.pdcsap),
        fluxErr: nanArray(j.err),
        sap: nanArray(j.sap),
        quality: Int32Array.from(j.quality),
        kind: "REAL OBSERVATIONS" as const,
        label: `WASP-18 · TESS Sector ${j.meta.sector} · SPOC 2-min`,
        attribution: j.attribution,
        meta: j.meta,
        archive: j.archive,
      }));
    cached.catch(() => (cached = null));
  }
  return cached;
}

export const CSV_SCHEMA_HELP =
  "A CSV file with a header row. Required columns: time (days) and flux. Optional: flux_err, quality (0 = good). Lines starting with # are ignored.";

/** Parse a user-provided CSV in the documented schema. Throws a readable error if it does not fit. */
export function parseCsv(text: string, name = "your file"): Dataset {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
  if (lines.length < 2) throw new Error("The file has no data rows.");
  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const it = col("time", "time_btjd");
  const iflux = col("flux", "pdcsap_flux");
  const ie = col("flux_err", "pdcsap_flux_err");
  const iq = col("quality");
  if (it < 0 || iflux < 0) throw new Error(`The header must contain the columns "time" and "flux". Found: ${header.join(", ")}.`);
  const rows: [number, number, number, number][] = [];
  for (let i = 1; i < lines.length; i++) {
    const c = lines[i].split(",");
    const t = parseFloat(c[it]);
    if (!Number.isFinite(t)) continue;
    const f = parseFloat(c[iflux]);
    rows.push([t, f, ie >= 0 ? parseFloat(c[ie]) : NaN, iq >= 0 ? parseInt(c[iq], 10) || 0 : 0]);
  }
  if (rows.length < 50) throw new Error(`Only ${rows.length} usable rows were found; at least 50 are needed for a period search.`);
  rows.sort((a, b) => a[0] - b[0]);
  const flux = Float64Array.from(rows, (r) => r[1]);
  let err = Float64Array.from(rows, (r) => r[2]);
  if (!err.some(Number.isFinite)) err = new Float64Array(rows.length).fill(1);
  return {
    time: Float64Array.from(rows, (r) => r[0]),
    flux,
    fluxErr: err,
    quality: Int32Array.from(rows, (r) => r[3]),
    sap: null,
    kind: "USER FILE",
    label: name,
    attribution: "Data provided by you. Exoplanet Detective cannot vouch for where it came from.",
    meta: {},
  };
}

/** BTJD → calendar date (UTC, ignoring the ~minute-level TDB/UTC and barycentric offsets). */
export function btjdToDate(btjd: number): Date {
  return new Date((btjd + 2457000 - 2440587.5) * 86400_000);
}

export function formatBtjdDate(btjd: number): string {
  return btjdToDate(btjd).toISOString().slice(0, 16).replace("T", " ") + " UTC";
}
