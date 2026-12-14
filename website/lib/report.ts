/**
 * The machine-readable research report (schema "exoplanet-detective/report/v1").
 *
 * Mirrors python/exoplanet_detective/export.py::build_report. Pure function: every
 * measured number is copied from the progress store (what the student actually
 * computed). Published values appear ONLY inside `comparison_with_published`, and only
 * when the student has unlocked them and the reference file is supplied.
 */
import { planetRadius } from "@/lib/astronomy/measurement";
import type { LightCurveMeta } from "@/lib/datasets/lightcurve";
import type { ComparisonRow, Provenance, PublishedSolution, References, StarInfo } from "@/lib/datasets/references";
import type { Progress } from "@/lib/state/store";

export const REPORT_SCHEMA = "exoplanet-detective/report/v1";

export const DEFAULT_LIMITATIONS = [
  "Trapezoid transit model without limb darkening: the measured depth is not exactly (Rp/R*)², so the radius ratio is biased.",
  "The planet radius depends on an externally published stellar radius, and published values differ by several percent.",
  "A single 27-day TESS sector: a short baseline for predicting transits years ahead.",
  "Transit photometry gives no mass: on its own it cannot prove the companion is a planet rather than a brown dwarf or small star.",
  "The pipeline's (SPOC PDCSAP) aperture, background and crowding corrections were taken on trust.",
  "The planet's own glow, its secondary eclipse and the star's tidal distortion were not modelled.",
];

export const DEFAULT_QUESTIONS = [
  "How much does a limb-darkened transit model change the radius ratio?",
  "Do later TESS sectors give the same period, or is the orbit slowly changing?",
  "Can the secondary eclipse (the planet passing behind the star) be detected in these data?",
];

/** One item per non-empty line. */
export function linesToList(text: string | undefined, fallback: string[]): string[] {
  if (text === undefined) return fallback;
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-•*\d.)]*\s*/, "").trim())
    .filter(Boolean);
}

export const listToLines = (items: string[]) => items.map((l) => `• ${l}`).join("\n");

export interface ArchiveInfo {
  data_uri?: string;
  download_url?: string;
  portal_url?: string;
  collection_doi?: string;
  n_products_matching_target?: number;
  selection_rule?: string;
}

export interface ReportInput {
  progress: Progress;
  meta: Partial<LightCurveMeta>;
  archive?: ArchiveInfo | null;
  attribution?: string | null;
  star: StarInfo | null;
  references: References | null;
  provenance: Provenance | null;
  now?: Date;
}

/** Stellar radius actually used: the student's choice, else the adopted value from the star file. */
export function stellarRadiusInput(progress: Progress, star: StarInfo | null) {
  if (progress.stellarRadiusSolar != null) {
    const match = star?.other_published_radii.find((r) => r.value_solar === progress.stellarRadiusSolar);
    const adopted = star && star.adopted_radius.value_solar === progress.stellarRadiusSolar ? star.adopted_radius : null;
    return {
      value_solar: progress.stellarRadiusSolar,
      err_solar: adopted ? 0.5 * (adopted.err_plus_solar + adopted.err_minus_solar) : (match?.err_solar ?? null),
      citation: adopted?.citation ?? match?.citation ?? "value entered by the student",
      chosen_by: "student",
    };
  }
  if (!star) return null;
  const a = star.adopted_radius;
  return { value_solar: a.value_solar, err_solar: 0.5 * (a.err_plus_solar + a.err_minus_solar), citation: a.citation, chosen_by: "default (NASA Exoplanet Archive default parameter set)" };
}

/** Measured minus published for every quantity the solution reports. */
export function comparisonRows(m: { periodDays: number; depth: number; durationHours: number; radiusRatio: number }, planetRadiusJupiter: number | null, sol: PublishedSolution): ComparisonRow[] {
  const rows: ComparisonRow[] = [];
  const add = (quantity: string, unit: string, ours: number | null, ref: number | null) => {
    if (ours == null || ref == null || !Number.isFinite(ours) || !Number.isFinite(ref)) return;
    const difference = ours - ref;
    rows.push({ quantity, unit, measured: ours, reference: ref, difference, percent: (100 * difference) / ref });
  };
  add("Orbital period", "days", m.periodDays, sol.period_days);
  add("Transit depth", "%", m.depth * 100, sol.depth_percent);
  add("Transit duration", "hours", m.durationHours, sol.duration_hours);
  add("Radius ratio Rp/R*", "", m.radiusRatio, sol.radius_ratio);
  add("Planet radius", "R_Jup", planetRadiusJupiter, sol.planet_radius_jupiter);
  return rows;
}

export function buildReport(input: ReportInput) {
  const { progress: p, meta, archive = null, star, references, provenance } = input;
  const m = p.measurement;
  const rstar = stellarRadiusInput(p, star);
  const radius = m && rstar ? planetRadius(m.radiusRatio, rstar.value_solar) : null;

  let comparison: { source: string | null; unlocked: boolean; solutions: { id: string; citation: string; url: string; role: string; rows: ComparisonRow[] }[] | null } = {
    source: null,
    unlocked: p.referencesUnlocked,
    solutions: null,
  };
  if (p.referencesUnlocked && references && m) {
    const pick = (id: string, role: string) => {
      const s = references.solutions.find((x) => x.id === id);
      return s ? [{ id: s.id, citation: s.citation, url: s.url, role, rows: comparisonRows(m, radius?.jupiter ?? null, s) }] : [];
    };
    comparison = {
      source: `${references.source} (retrieved ${references.retrieved}, file version ${references.version})`,
      unlocked: true,
      solutions: [...pick(references.primary_solution, references.primary_solution_reason), ...pick(references.same_data_solution, references.same_data_solution_reason)],
    };
  }

  return {
    schema: REPORT_SCHEMA,
    generated_utc: (input.now ?? new Date()).toISOString().slice(0, 19) + "Z",
    generator: "Exoplanet Detective website",
    author: p.name || null,
    target: {
      name: star?.star ?? (meta.target as string | undefined) ?? null,
      tic_id: meta.tic_id ?? null,
      ra_deg: meta.ra_deg ?? null,
      dec_deg: meta.dec_deg ?? null,
    },
    observations: {
      telescope: "TESS (Transiting Exoplanet Survey Satellite), NASA",
      sector: meta.sector ?? null,
      camera: meta.camera ?? null,
      ccd: meta.ccd ?? null,
      start_utc: meta.date_obs_start ?? null,
      end_utc: meta.date_obs_end ?? null,
      exposure_seconds: meta.exposure_seconds ?? null,
      pipeline: meta.pipeline ? `${meta.author ?? "SPOC"} — ${meta.pipeline}${meta.pipeline_version ? ` (${meta.pipeline_version})` : ""}` : null,
      flux_column: meta.flux_column ?? null,
      product_file: meta.filename ?? null,
      archive: "MAST (Mikulski Archive for Space Telescopes)",
      archive_download_url: archive?.download_url ?? null,
      archive_selection_rule: archive?.selection_rule ?? null,
      loaded_from: "bundled copy of the archive product (website)",
      bundled_file_sha256: provenance?.files?.offline_csv?.sha256 ?? null,
      attribution: input.attribution ?? provenance?.attribution ?? null,
    },
    processing: p.processing
      ? {
          quality_filter: "kept cadences with a flux value and no quality flag",
          normalisation: "divided by the median brightness",
          outlier_rejection: `removed points more than ${p.processing.clipSigma} robust sigma from the median of their neighbours (±18 min)`,
          detrending: `divided by a running median, window ${p.processing.detrendWindowDays} d`,
          second_pass: p.processing.secondPass ? "trend rebuilt with the student's own detected transits masked" : "not applied",
          ...p.processing,
        }
      : null,
    period_search: p.bls
      ? {
          settings: {
            algorithm: p.bls.algorithm,
            min_period_days: p.bls.minPeriod,
            max_period_days: p.bls.maxPeriod,
            durations_hours: p.bls.durationsHours,
            frequency_oversample: p.bls.oversample,
            n_periods: p.bls.nPeriods,
            n_points: p.bls.nPoints,
            pre_binning_minutes: p.bls.binMinutes,
            ran_at: p.bls.ranAt,
          },
          peaks: p.bls.peaks,
        }
      : null,
    candidate: p.candidate,
    manual_estimate: p.manualPeriod != null ? { period_days: p.manualPeriod, n_dips: p.markedDips.length, dip_times_btjd: p.markedDips, method: "straight line through hand-marked dip times" } : null,
    measurements: m
      ? {
          period_days: m.periodDays,
          period_err_days: m.periodErrDays,
          t0_btjd: m.t0Btjd,
          depth: m.depth,
          depth_formal_err: m.depthFormalErr,
          depth_per_transit_err: m.depthPerTransitErr,
          box_depth: m.boxDepth,
          duration_hours: m.durationHours,
          duration_formal_err_hours: m.durationFormalErrHours,
          ingress_hours: m.ingressHours,
          radius_ratio: m.radiusRatio,
          radius_ratio_err: m.radiusRatioErr,
          n_transits: m.nTransits,
          n_points_in_transit: m.nPointsInTransit,
          point_scatter_ppm: m.pointScatterPpm,
          transit_snr: m.transitSnr,
          timing_scatter_minutes: m.timingScatterMinutes,
          model: "symmetric trapezoid, no limb darkening",
        }
      : null,
    individual_transits: m ? m.transits.map((t) => ({ epoch: t.epoch, t_mid: t.tMid, t_mid_err: t.tMidErr, depth: t.depth, depth_err: t.depthErr, n_points: t.nPoints })) : null,
    stellar_radius_input: rstar,
    planet_radius: radius ? { solar_radii: radius.solar, jupiter_radii: radius.jupiter, earth_radii: radius.earth, km: radius.km } : null,
    comparison_with_published: comparison,
    figures: ["cleaned light curve with predicted transits", "phase-folded transit with trapezoid fit"],
    limitations: linesToList(p.answers["report-limitations"], DEFAULT_LIMITATIONS),
    open_questions: linesToList(p.answers["report-questions"], DEFAULT_QUESTIONS),
    hypotheses: p.hypotheses || null,
    notes: p.notes || null,
    answers: p.answers,
    predictions: p.choices,
  };
}

export type Report = ReturnType<typeof buildReport>;
