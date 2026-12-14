/**
 * Cross-validation: the TypeScript science code must reproduce what the Python
 * package (Astropy BLS + SciPy fits) found on the same real observations.
 * The expected numbers come from data/processed/pipeline_results.json.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { classifyRatio, defaultMaxPeriod, findPeaks, oddEvenDepths, runBLS, type BLSResult } from "@/lib/astronomy/bls";
import { measure, transitMask, type Measurement } from "@/lib/astronomy/measurement";
import { binLightCurve, clean, type CleanResult } from "@/lib/astronomy/processing";

const root = resolve(__dirname, "../..");
const web = JSON.parse(readFileSync(resolve(root, "website/public/data/wasp18_s2_lightcurve.json"), "utf8"));
const py = JSON.parse(readFileSync(resolve(root, "data/processed/pipeline_results.json"), "utf8"));
const nan = (a: (number | null)[]) => Float64Array.from(a, (v) => (v === null ? NaN : v));
const lc = { time: Float64Array.from(web.time as number[]), flux: nan(web.pdcsap), fluxErr: nan(web.err), quality: Int32Array.from(web.quality as number[]) };

let c1: CleanResult;
let bls: BLSResult;
let m2: Measurement;
let c2: CleanResult;

beforeAll(() => {
  c1 = clean(lc);
  bls = runBLS(c1.time, c1.flux, c1.fluxErr, { minPeriod: 0.5, maxPeriod: defaultMaxPeriod(c1.time), durationsHours: [1, 1.5, 2, 2.5, 3, 4], oversample: 5 });
  const best = findPeaks(bls, 1)[0];
  const m1 = measure(c1.time, c1.flux, best.period, best.transitTime, best.duration);
  const mask = transitMask(lc.time, m1.periodDays, m1.t0Btjd, m1.durationHours / 24);
  c2 = clean(lc, { transitMask: mask });
  m2 = measure(c2.time, c2.flux, m1.periodDays, m1.t0Btjd, m1.durationHours / 24);
}, 120_000);

describe("cleaning matches Python", () => {
  it("keeps the same number of cadences at each step", () => {
    const log = py.processing_log;
    expect(c1.log[0].nOut).toBe(log[0].n_out);
    expect(c1.log[2].nRemoved).toBe(log[2].n_removed);
    expect(c1.time.length).toBe(py.n_points_used);
    expect(c1.medianFlux).toBeCloseTo(log[1].median_flux, 0);
  });
});

describe("BLS matches Astropy", () => {
  it("uses the same search grid", () => {
    expect(bls.settings.nPeriods).toBe(py.bls.settings.n_periods);
    expect(bls.settings.durationsHours).toEqual(py.bls.settings.durations_hours);
    expect(bls.settings.maxPeriod).toBeCloseTo(py.bls.settings.max_period_days, 6);
  });
  it("finds the same strongest period", () => {
    const peaks = findPeaks(bls, 8);
    expect(Math.abs(peaks[0].period / py.bls.best.period - 1)).toBeLessThan(2e-4);
    expect(peaks[0].depth).toBeCloseTo(py.bls.best.depth, 3);
    expect(peaks[0].sde).toBeGreaterThan(10);
    // the same family of harmonics
    const rel = peaks.slice(0, 5).map((p) => p.relation);
    expect(rel).toEqual(py.bls.peaks.slice(0, 5).map((p: { relation_to_strongest: string }) => p.relation_to_strongest.replace(" x", " ×")));
  });
  it("coarser and binned searches still land on the same peak", () => {
    const b = binLightCurve(c1.time, c1.flux, 10 / 1440);
    const coarse = runBLS(b.time, b.flux, null, { minPeriod: 0.5, maxPeriod: defaultMaxPeriod(b.time), durationsHours: [1, 1.5, 2], oversample: 1 });
    expect(Math.abs(findPeaks(coarse, 1)[0].period / py.bls.best.period - 1)).toBeLessThan(1e-3);
  });
  it("reports progress chunks that add up to the whole periodogram", () => {
    let total = 0;
    const b = binLightCurve(c1.time, c1.flux, 30 / 1440);
    const r = runBLS(b.time, b.flux, null, { minPeriod: 1, maxPeriod: 5, durationsHours: [2], oversample: 1 }, (p) => (total += p.period.length), 500);
    expect(total).toBe(r.period.length);
  });
});

describe("measurements match Python", () => {
  it("period, depth, duration and radius ratio", () => {
    const ref = py.measured;
    expect(Math.abs(m2.periodDays - ref.period_days)).toBeLessThan(0.3 * ref.period_err_days);
    expect(m2.periodErrDays / ref.period_err_days).toBeCloseTo(1, 0);
    expect(Math.abs(m2.depth / ref.depth - 1)).toBeLessThan(0.005);
    expect(Math.abs(m2.durationHours / ref.duration_hours - 1)).toBeLessThan(0.005);
    expect(Math.abs(m2.radiusRatio / ref.radius_ratio - 1)).toBeLessThan(0.003);
    expect(m2.nTransits).toBe(ref.n_transits);
  });
  it("odd and even transits agree", () => {
    const oe = oddEvenDepths(c2.time, c2.flux, m2.periodDays, m2.t0Btjd, m2.durationHours / 24);
    expect(oe.differenceSigma).toBeLessThan(3);
    expect(oe.odd.depth).toBeCloseTo(py.odd_even.odd.depth, 4);
  });
});

describe("harmonic labels", () => {
  it("classifies simple ratios", () => {
    expect(classifyRatio(3, 1.5)).toBe("2 ×");
    expect(classifyRatio(0.75, 1.5)).toBe("1/2 ×");
    expect(classifyRatio(1.9, 1.5)).toBeNull();
  });
});
