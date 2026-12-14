/** The exported report must contain exactly the values the student calculated. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { Measurement } from "@/lib/astronomy/measurement";
import type { References, StarInfo } from "@/lib/datasets/references";
import { buildReport, DEFAULT_LIMITATIONS, linesToList, REPORT_SCHEMA } from "@/lib/report";
import { emptyProgress, type Progress } from "@/lib/state/store";

const data = resolve(__dirname, "../public/data");
const star: StarInfo = JSON.parse(readFileSync(resolve(data, "wasp18_star.json"), "utf8"));
const references: References = JSON.parse(readFileSync(resolve(data, "wasp18b_references.json"), "utf8"));

// Deliberately odd numbers (NOT the real planet) so a leak from the reference file would be obvious.
const measurement = {
  periodDays: 1.23456789,
  periodErrDays: 0.000012,
  t0Btjd: 1360.123,
  depth: 0.0064,
  depthFormalErr: 1e-5,
  depthPerTransitErr: 2e-5,
  boxDepth: 0.0066,
  durationHours: 3.21,
  durationFormalErrHours: 0.01,
  ingressHours: 0.4,
  radiusRatio: 0.08,
  radiusRatioErr: 0.0002,
  nTransits: 2,
  nPointsInTransit: 500,
  pointScatterPpm: 600,
  transitSnr: 120,
  timingScatterMinutes: 0.3,
  fit: { period: 1.23456789, t0: 1360.123, depth: 0.0064, duration: 3.21 / 24, ingress: 0.4 / 24, baseline: 1, depthErr: 1e-5, durationErr: 0.0004, t0Err: 1e-4, rms: 6e-4, nPoints: 3000 },
  ephemeris: { period: 1.23456789, periodErr: 0.000012, t0: 1360.123, t0Err: 1e-4, nTransits: 2, timingScatterMinutes: 0.3, residualsMinutes: [0.1, -0.1] },
  transits: [
    { epoch: 0, tMid: 1360.123, tMidErr: 2e-4, depth: 0.0063, depthErr: 1e-4, nPoints: 240 },
    { epoch: 1, tMid: 1361.3576, tMidErr: 2e-4, depth: 0.0065, depthErr: 1e-4, nPoints: 240 },
  ],
} satisfies Measurement;

const progress = (over: Partial<Progress> = {}): Progress => ({
  ...emptyProgress(),
  name: "Test Student",
  measurement,
  manualPeriod: 1.23,
  markedDips: [1360.1, 1361.33],
  candidate: { period: 1.2346, transitTime: 1360.12, duration: 0.125, source: "bls" },
  processing: { detrendWindowDays: 1, clipSigma: 5, secondPass: true },
  ...over,
});
const meta = { tic_id: 100100827, sector: 2, filename: "x_lc.fits", date_obs_start: "2018-08-23T14:38:25", date_obs_end: "2018-09-20T00:24:59" };
const now = new Date("2026-01-02T03:04:05Z");

describe("buildReport", () => {
  it("copies the measured values exactly", () => {
    const r = buildReport({ progress: progress(), meta, star, references: null, provenance: null, now });
    expect(r.schema).toBe(REPORT_SCHEMA);
    expect(r.generator).toBe("Exoplanet Detective website");
    expect(r.generated_utc).toBe("2026-01-02T03:04:05Z");
    expect(r.author).toBe("Test Student");
    expect(r.measurements?.period_days).toBe(measurement.periodDays);
    expect(r.measurements?.depth).toBe(measurement.depth);
    expect(r.measurements?.duration_hours).toBe(measurement.durationHours);
    expect(r.measurements?.radius_ratio).toBe(measurement.radiusRatio);
    expect(r.individual_transits).toHaveLength(2);
    expect(r.individual_transits?.[1].t_mid).toBe(1361.3576);
    expect(r.manual_estimate?.period_days).toBe(1.23);
    expect(r.target.tic_id).toBe(100100827);
    expect(r.observations.sector).toBe(2);
    expect(r.limitations).toEqual(DEFAULT_LIMITATIONS);
  });

  it("derives the planet radius from the student's k and the chosen stellar radius only", () => {
    const r = buildReport({ progress: progress(), meta, star, references: null, provenance: null });
    expect(r.stellar_radius_input?.value_solar).toBe(star.adopted_radius.value_solar);
    expect(r.planet_radius?.solar_radii).toBeCloseTo(0.08 * star.adopted_radius.value_solar, 12);
    const own = buildReport({ progress: progress({ stellarRadiusSolar: 2 }), meta, star, references: null, provenance: null });
    expect(own.planet_radius?.solar_radii).toBeCloseTo(0.16, 12);
    expect(own.stellar_radius_input?.chosen_by).toBe("student");
  });

  it("keeps published values out while locked, even if the reference file is supplied", () => {
    const r = buildReport({ progress: progress({ referencesUnlocked: false }), meta, star, references, provenance: null });
    expect(r.comparison_with_published.solutions).toBeNull();
    expect(r.comparison_with_published.unlocked).toBe(false);
    const primary = references.solutions.find((s) => s.id === references.primary_solution)!;
    expect(JSON.stringify(r)).not.toContain(String(primary.period_days));
  });

  it("adds comparison rows once unlocked, without touching the measurements", () => {
    const locked = buildReport({ progress: progress(), meta, star, references: null, provenance: null, now });
    const open = buildReport({ progress: progress({ referencesUnlocked: true }), meta, star, references, provenance: null, now });
    expect(open.measurements).toEqual(locked.measurements);
    expect(open.planet_radius).toEqual(locked.planet_radius);
    const sols = open.comparison_with_published.solutions!;
    expect(sols.map((s) => s.id)).toEqual([references.primary_solution, references.same_data_solution]);
    const row = sols[0].rows.find((x) => x.quantity === "Orbital period")!;
    expect(row.measured).toBe(measurement.periodDays);
    expect(row.difference).toBeCloseTo(row.measured - row.reference, 12);
    expect(row.percent).toBeCloseTo((100 * row.difference) / row.reference, 9);
    // only quantities the solution reports
    for (const s of sols) for (const x of s.rows) expect(Number.isFinite(x.reference)).toBe(true);
  });

  it("has no numbers at all without a measurement", () => {
    const r = buildReport({ progress: emptyProgress(), meta, star, references, provenance: null });
    expect(r.measurements).toBeNull();
    expect(r.planet_radius).toBeNull();
    expect(r.individual_transits).toBeNull();
    expect(r.comparison_with_published.solutions).toBeNull();
  });

  it("uses the student's edited limitations", () => {
    const r = buildReport({ progress: progress({ answers: { "report-limitations": "• one\n2. two\n\n- three" } }), meta, star, references: null, provenance: null });
    expect(r.limitations).toEqual(["one", "two", "three"]);
    expect(linesToList(undefined, ["x"])).toEqual(["x"]);
  });
});
