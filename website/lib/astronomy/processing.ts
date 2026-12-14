/**
 * Cleaning a light curve: quality flags, normalisation, outliers, detrending.
 *
 * A line-for-line TypeScript port of python/exoplanet_detective/processing.py.
 * tests/parity.test.ts checks that both give the same numbers on the real data.
 */

export const QUALITY_FLAGS: Record<number, string> = {
  1: "Attitude tweak",
  2: "Safe mode",
  4: "Coarse pointing",
  8: "Earth point",
  16: "Argabrightening (zero-crossing)",
  32: "Momentum dump (desaturation)",
  64: "Cosmic ray in aperture",
  128: "Manual exclude",
  256: "Discontinuity",
  512: "Impulsive outlier",
  1024: "Cosmic ray in collateral data",
  2048: "Stray light (straylight)",
  4096: "Scattered light (SPOC)",
  8192: "Poor PDC fit / bad calibration",
  16384: "Insufficient targets for systematics correction",
  32768: "Scattered light (manual)",
};

export const EDGE_TOLERANCE_DAYS = 1e-5;
/** A point is only tested as an outlier if its neighbours span this fraction of the half-window on each side. */
export const MIN_WINDOW_REACH = 0.9;

export function describeQuality(value: number): string[] {
  return Object.entries(QUALITY_FLAGS)
    .filter(([bit]) => (value & Number(bit)) !== 0)
    .map(([, name]) => name);
}

export function median(values: ArrayLike<number>): number {
  const a = Float64Array.from(values as ArrayLike<number>).sort();
  const n = a.length;
  if (n === 0) return NaN;
  return n % 2 ? a[(n - 1) / 2] : 0.5 * (a[n / 2 - 1] + a[n / 2]);
}

export function mean(values: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < values.length; i++) s += values[i];
  return values.length ? s / values.length : NaN;
}

/** Robust standard deviation: 1.4826 × median absolute deviation. */
export function madSigma(values: ArrayLike<number>): number {
  const m = median(values);
  const dev = new Float64Array(values.length);
  for (let i = 0; i < values.length; i++) dev[i] = Math.abs(values[i] - m);
  return 1.4826 * median(dev);
}

function lowerBound(a: ArrayLike<number>, x: number): number {
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (a[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function upperBound(a: ArrayLike<number>, x: number): number {
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (a[mid] <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Median of all points within ±window/2 *in time* of each point (time must be sorted).
 * Uses a sorted sliding window, so cost is O(N·W) memory moves instead of O(N·W log W).
 */
export function runningMedian(time: ArrayLike<number>, flux: ArrayLike<number>, windowDays: number): Float64Array {
  const n = time.length;
  const out = new Float64Array(n);
  // 1-second tolerance: see EDGE_TOLERANCE_DAYS in processing.py
  const half = windowDays / 2 + EDGE_TOLERANCE_DAYS;
  const win: number[] = []; // sorted values currently in the window
  let lo = 0; // window covers indices [lo, hi)
  let hi = 0;
  for (let i = 0; i < n; i++) {
    const tLo = time[i] - half;
    const tHi = time[i] + half;
    while (hi < n && time[hi] <= tHi) {
      win.splice(lowerBound(win, flux[hi]), 0, flux[hi]);
      hi++;
    }
    while (lo < hi && time[lo] < tLo) {
      win.splice(lowerBound(win, flux[lo]), 1);
      lo++;
    }
    const m = win.length;
    out[i] = m % 2 ? win[(m - 1) / 2] : 0.5 * (win[m / 2 - 1] + win[m / 2]);
  }
  return out;
}

/** Keep-mask after rejecting points far from the median of their immediate neighbours. */
export function clipOutliers(time: ArrayLike<number>, flux: ArrayLike<number>, sigma = 5, windowDays = 0.025): Uint8Array {
  const rm = runningMedian(time, flux, windowDays);
  const resid = new Float64Array(flux.length);
  for (let i = 0; i < flux.length; i++) resid[i] = flux[i] - rm[i];
  const s = madSigma(resid);
  const keep = new Uint8Array(flux.length).fill(1);
  if (!Number.isFinite(s) || s === 0) return keep;
  // Beside a data gap the neighbours lie on one side only; an ingress point would then
  // look like an outlier. Only judge points whose neighbours reach far enough on both sides.
  const half = windowDays / 2 + EDGE_TOLERANCE_DAYS;
  const reach = (MIN_WINDOW_REACH * windowDays) / 2 - EDGE_TOLERANCE_DAYS;
  for (let i = 0; i < flux.length; i++) {
    const first = lowerBound(time, time[i] - half);
    const last = upperBound(time, time[i] + half) - 1;
    const twoSided = time[i] - time[first] >= reach && time[last] - time[i] >= reach;
    keep[i] = Math.abs(resid[i]) < sigma * s || !twoSided ? 1 : 0;
  }
  return keep;
}

function interp(x: number, xs: ArrayLike<number>, ys: ArrayLike<number>): number {
  const n = xs.length;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  const j = upperBound(xs, x);
  const t = (x - xs[j - 1]) / (xs[j] - xs[j - 1]);
  return ys[j - 1] + t * (ys[j] - ys[j - 1]);
}

/** Divide by a running-median trend. Optional transit mask (1 = in transit) is interpolated across. */
export function detrend(
  time: ArrayLike<number>,
  flux: ArrayLike<number>,
  windowDays = 1,
  transitMask?: ArrayLike<number> | null,
): { flat: Float64Array; trend: Float64Array } {
  const n = time.length;
  let trend: Float64Array;
  let any = false;
  if (transitMask) for (let i = 0; i < n; i++) if (transitMask[i]) any = true;
  if (!transitMask || !any) {
    trend = runningMedian(time, flux, windowDays);
  } else {
    const tk: number[] = [];
    const fk: number[] = [];
    for (let i = 0; i < n; i++) {
      if (!transitMask[i]) {
        tk.push(time[i]);
        fk.push(flux[i]);
      }
    }
    const trendKeep = runningMedian(tk, fk, windowDays);
    trend = new Float64Array(n);
    for (let i = 0; i < n; i++) trend[i] = interp(time[i], tk, trendKeep);
  }
  const flat = new Float64Array(n);
  for (let i = 0; i < n; i++) flat[i] = flux[i] / trend[i];
  return { flat, trend };
}

export interface RawLightCurve {
  time: ArrayLike<number>;
  /** raw flux; NaN where there is no measurement */
  flux: ArrayLike<number>;
  fluxErr: ArrayLike<number>;
  quality: ArrayLike<number>;
}

export interface ProcessingStep {
  step: string;
  detail: string;
  nIn?: number;
  nOut?: number;
  nRemoved?: number;
  extra?: Record<string, number>;
}

export interface CleanOptions {
  clipSigma?: number;
  clipWindowDays?: number;
  detrendWindowDays?: number;
  /** over the INPUT arrays, 1 = in transit (only for a second pass after your own detection) */
  transitMask?: ArrayLike<number> | null;
  /** skip detrending entirely (flat = normalised flux) */
  noDetrend?: boolean;
}

export interface CleanResult {
  time: Float64Array;
  /** normalised, clipped, detrended */
  flux: Float64Array;
  fluxErr: Float64Array;
  /** normalised and clipped, not detrended */
  fluxNorm: Float64Array;
  trend: Float64Array;
  /** index into the input arrays for each output point */
  index: Int32Array;
  /** per input cadence: 0 kept, 1 missing/flagged, 2 clipped as outlier */
  status: Uint8Array;
  medianFlux: number;
  log: ProcessingStep[];
}

/** The documented default cleaning recipe (same as processing.clean in Python). */
export function clean(lc: RawLightCurve, opts: CleanOptions = {}): CleanResult {
  const { clipSigma = 5, clipWindowDays = 0.025, detrendWindowDays = 1, transitMask = null, noDetrend = false } = opts;
  const n0 = lc.time.length;
  const status = new Uint8Array(n0);
  const log: ProcessingStep[] = [];
  const idx: number[] = [];
  let nMissing = 0;
  for (let i = 0; i < n0; i++) {
    const finite = Number.isFinite(lc.flux[i]) && Number.isFinite(lc.time[i]);
    if (!finite) nMissing++;
    if (finite && lc.quality[i] === 0) idx.push(i);
    else status[i] = 1;
  }
  log.push({
    step: "quality filter",
    detail: "kept cadences with a flux value and no quality flag",
    nIn: n0,
    nOut: idx.length,
    nRemoved: n0 - idx.length,
    extra: { nMissingFlux: nMissing },
  });
  const raw = idx.map((i) => lc.flux[i]);
  const med = median(raw);
  if (!Number.isFinite(med) || med === 0) throw new Error("Cannot normalise: the median brightness is zero or undefined.");
  const t1 = idx.map((i) => lc.time[i]);
  const f1 = raw.map((v) => v / med);
  log.push({ step: "normalise", detail: "divided by the median brightness", extra: { medianFlux: med } });

  const keep = clipOutliers(t1, f1, clipSigma, clipWindowDays);
  const index: number[] = [];
  for (let j = 0; j < idx.length; j++) {
    if (keep[j]) index.push(idx[j]);
    else status[idx[j]] = 2;
  }
  log.push({
    step: "outlier rejection",
    detail: `removed points more than ${clipSigma}σ from the median of their neighbours within ±${Math.round((clipWindowDays / 2) * 1440)} min`,
    nIn: idx.length,
    nOut: index.length,
    nRemoved: idx.length - index.length,
  });
  const n = index.length;
  const time = new Float64Array(n);
  const fluxNorm = new Float64Array(n);
  const err = new Float64Array(n);
  const tm = transitMask ? new Uint8Array(n) : null;
  for (let j = 0; j < n; j++) {
    const i = index[j];
    time[j] = lc.time[i];
    fluxNorm[j] = lc.flux[i] / med;
    err[j] = lc.fluxErr[i] / med;
    if (tm && transitMask) tm[j] = transitMask[i] ? 1 : 0;
  }
  let flat: Float64Array;
  let trend: Float64Array;
  if (noDetrend) {
    flat = fluxNorm.slice();
    trend = new Float64Array(n).fill(1);
    log.push({ step: "detrend", detail: "skipped" });
  } else {
    ({ flat, trend } = detrend(time, fluxNorm, detrendWindowDays, tm));
    log.push({
      step: "detrend",
      detail: `divided by a running median, window ${detrendWindowDays} d` + (tm ? " (in-transit points masked and interpolated)" : ""),
      extra: { scatterBeforePpm: madSigma(fluxNorm) * 1e6, scatterAfterPpm: madSigma(flat) * 1e6 },
    });
  }
  const fluxErr = new Float64Array(n);
  for (let j = 0; j < n; j++) fluxErr[j] = err[j] / trend[j];
  return { time, flux: flat, fluxErr, fluxNorm, trend, index: Int32Array.from(index), status, medianFlux: med, log };
}

/** Average into fixed-width time bins; empty bins are dropped. */
export function binLightCurve(time: ArrayLike<number>, flux: ArrayLike<number>, binDays: number) {
  const n = time.length;
  if (n === 0) return { time: new Float64Array(0), flux: new Float64Array(0), err: new Float64Array(0), count: new Int32Array(0) };
  const nb = Math.floor((time[n - 1] - time[0]) / binDays) + 1;
  const c = new Int32Array(nb);
  const st = new Float64Array(nb);
  const sf = new Float64Array(nb);
  const sf2 = new Float64Array(nb);
  for (let i = 0; i < n; i++) {
    const b = Math.floor((time[i] - time[0]) / binDays);
    c[b]++;
    st[b] += time[i];
    sf[b] += flux[i];
    sf2[b] += flux[i] * flux[i];
  }
  const t: number[] = [];
  const f: number[] = [];
  const e: number[] = [];
  const k: number[] = [];
  for (let b = 0; b < nb; b++) {
    if (!c[b]) continue;
    const m = sf[b] / c[b];
    t.push(st[b] / c[b]);
    f.push(m);
    e.push(Math.sqrt(Math.max(sf2[b] / c[b] - m * m, 0) / c[b]));
    k.push(c[b]);
  }
  return { time: Float64Array.from(t), flux: Float64Array.from(f), err: Float64Array.from(e), count: Int32Array.from(k) };
}
