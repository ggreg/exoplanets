/**
 * Stellar properties (needed in Chapter 5) and published planet values (Chapter 6 only).
 *
 * The published values live in a separate file that is fetched ONLY when
 * `loadReferences()` is called, i.e. after the student chooses to open them.
 */
import { DATA_BASE } from "./lightcurve";

export interface StarInfo {
  star: string;
  tic_id: string;
  retrieved: string;
  source: string;
  source_url: string;
  adopted_radius: { value_solar: number; err_plus_solar: number; err_minus_solar: number; citation: string; url: string; why: string };
  other_published_radii: { value_solar: number; err_solar: number | null; citation: string; published: string }[];
  effective_temperature_k: number | null;
  mass_solar: number | null;
  distance_pc: number | null;
  v_mag: number | null;
  tess_mag: number | null;
}

export interface PublishedSolution {
  id: string;
  citation: string;
  url: string;
  published: string;
  nasa_default_solution: boolean;
  period_days: number | null;
  period_err_days: number | null;
  depth_percent: number | null;
  depth_err_percent: number | null;
  duration_hours: number | null;
  duration_err_hours: number | null;
  radius_ratio: number | null;
  planet_radius_jupiter: number | null;
  planet_radius_err_jupiter: number | null;
  stellar_radius_solar: number | null;
  stellar_radius_err_solar: number | null;
  stellar_reference: string | null;
  inclination_deg: number | null;
  impact_parameter: number | null;
  planet_mass_jupiter: number | null;
}

export interface References {
  planet: string;
  version: string;
  retrieved: string;
  source: string;
  source_url: string;
  note: string;
  primary_solution: string;
  primary_solution_reason: string;
  same_data_solution: string;
  same_data_solution_reason: string;
  spread_across_solutions: Record<string, { min: number; max: number; n_solutions: number }>;
  discovery: { year: number; facility: string; method: string };
  solutions: PublishedSolution[];
}

export interface Provenance {
  attribution: string;
  created_utc: string;
  product: Record<string, unknown>;
  archive: Record<string, string | number>;
  identity_checks: Record<string, boolean>;
  files: Record<string, { name?: string; path?: string; sha256: string; n_rows?: number }>;
  contents: Record<string, unknown>;
  transformations_from_fits_to_csv: string[];
}

async function getJson<T>(name: string): Promise<T> {
  const r = await fetch(`${DATA_BASE}/${name}`);
  if (!r.ok) throw new Error(`Could not load ${name} (HTTP ${r.status}). Try reloading the page.`);
  return r.json();
}

let star: Promise<StarInfo> | null = null;
export const loadStar = () => (star ??= getJson<StarInfo>("wasp18_star.json"));

let refs: Promise<References> | null = null;
/** Published planet values. Call only after the student has unlocked them. */
export const loadReferences = () => (refs ??= getJson<References>("wasp18b_references.json"));

let prov: Promise<Provenance> | null = null;
export const loadProvenance = () => (prov ??= getJson<Provenance>("provenance.json"));

export const primarySolution = (r: References) => r.solutions.find((s) => s.id === r.primary_solution)!;
export const sameDataSolution = (r: References) => r.solutions.find((s) => s.id === r.same_data_solution)!;

export interface ComparisonRow {
  quantity: string;
  unit: string;
  measured: number;
  reference: number;
  difference: number;
  percent: number;
}

/** Measured minus published, for the quantities a solution actually reports. */
export function compare(measured: number, reference: number) {
  const difference = measured - reference;
  return { measured, reference, difference, percent: (100 * difference) / reference };
}
