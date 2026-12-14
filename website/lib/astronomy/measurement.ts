/**
 * Measuring a transit: folding, trapezoid fit, per-transit timing, period, radii.
 * TypeScript port of python/exoplanet_detective/measurement.py.
 */

// IAU 2015 nominal radii, km
export const R_SUN_KM = 695_700;
export const R_JUP_KM = 71_492;
export const R_EARTH_KM = 6_378.1;

export type RadiusUnit = "sun" | "jupiter" | "earth" | "km";
const KM: Record<RadiusUnit, number> = { sun: R_SUN_KM, jupiter: R_JUP_KM, earth: R_EARTH_KM, km: 1 };

export function convertRadius(value: number, from: RadiusUnit, to: RadiusUnit): number {
  return (value * KM[from]) / KM[to];
}

/** k = Rp/R* = √depth (dark planet, uniform stellar disk, no third light). */
export function radiusRatioFromDepth(depth: number): number {
  if (depth < 0) throw new Error("A transit depth must be positive (a dip).");
  return Math.sqrt(depth);
}

export function planetRadius(k: number, stellarRadiusSolar: number) {
  const sun = k * stellarRadiusSolar;
  return {
    solar: sun,
    jupiter: convertRadius(sun, "sun", "jupiter"),
    earth: convertRadius(sun, "sun", "earth"),
    km: convertRadius(sun, "sun", "km"),
  };
}

/** Time since the nearest transit centre, in days, in [−P/2, +P/2). */
export function foldOne(t: number, period: number, t0: number): number {
  const x = (t - t0 + 0.5 * period) % period;
  return (x < 0 ? x + period : x) - 0.5 * period;
}

export function fold(time: ArrayLike<number>, period: number, t0: number): Float64Array {
  const out = new Float64Array(time.length);
  for (let i = 0; i < time.length; i++) out[i] = foldOne(time[i], period, t0);
  return out;
}

/** Symmetric trapezoid: total duration t14, ingress time tau, flat bottom t14 − 2·tau. */
export function trapezoid(dt: number, depth: number, t14: number, tau: number, baseline = 1): number {
  const half = 0.5 * t14;
  const tt = Math.max(Math.min(tau, half), 1e-6);
  const ramp = Math.min(Math.max((half - Math.abs(dt)) / tt, 0), 1);
  return baseline - depth * ramp;
}

/** Phase-fold and average in equal bins across one period. */
export function binnedFold(time: ArrayLike<number>, flux: ArrayLike<number>, period: number, t0: number, nBins = 200) {
  const s = new Float64Array(nBins);
  const s2 = new Float64Array(nBins);
  const c = new Int32Array(nBins);
  for (let i = 0; i < time.length; i++) {
    const dt = foldOne(time[i], period, t0);
    let b = Math.floor(((dt + 0.5 * period) / period) * nBins);
    if (b >= nBins) b = nBins - 1;
    if (b < 0) b = 0;
    s[b] += flux[i];
    s2[b] += flux[i] * flux[i];
    c[b]++;
  }
  const x = new Float64Array(nBins);
  const y = new Float64Array(nBins);
  const e = new Float64Array(nBins);
  for (let b = 0; b < nBins; b++) {
    x[b] = -0.5 * period + ((b + 0.5) * period) / nBins;
    y[b] = c[b] ? s[b] / c[b] : NaN;
    e[b] = c[b] ? Math.sqrt(Math.max(s2[b] / c[b] - y[b] * y[b], 0) / c[b]) : NaN;
  }
  return { x, y, e, count: c };
}

// ---------------------------------------------------------------- least squares

function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-300) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

function invert(A: number[][]): number[][] | null {
  const n = A.length;
  const cols: number[][] = [];
  for (let j = 0; j < n; j++) {
    const e = new Array(n).fill(0);
    e[j] = 1;
    const x = solve(A, e);
    if (!x) return null;
    cols.push(x);
  }
  return cols[0].map((_, i) => cols.map((c) => c[i]));
}

interface LMResult {
  x: number[];
  cost: number;
  /** JᵀJ at the solution */
  jtj: number[][];
  nResiduals: number;
}

/** Levenberg–Marquardt with box bounds (by clamping) and a forward-difference Jacobian. */
function levenbergMarquardt(
  residuals: (p: number[]) => Float64Array,
  p0: number[],
  scale: number[],
  lo?: number[],
  hi?: number[],
  maxIter = 60,
): LMResult {
  const np = p0.length;
  const clamp = (p: number[]) => p.map((v, i) => Math.min(Math.max(v, lo ? lo[i] : -Infinity), hi ? hi[i] : Infinity));
  let x = clamp(p0);
  let r = residuals(x);
  const cost = (rr: Float64Array) => {
    let s = 0;
    for (let i = 0; i < rr.length; i++) s += rr[i] * rr[i];
    return s;
  };
  let c = cost(r);
  let lambda = 1e-3;
  let jtj: number[][] = [];
  const jac = (xx: number[], rr: Float64Array) => {
    const J: Float64Array[] = [];
    for (let j = 0; j < np; j++) {
      const h = scale[j] * 1e-4;
      const xp = xx.slice();
      xp[j] += hi && xp[j] + h > hi[j] ? -h : h;
      const rp = residuals(xp);
      const step = xp[j] - xx[j];
      const col = new Float64Array(rr.length);
      for (let i = 0; i < rr.length; i++) col[i] = (rp[i] - rr[i]) / step;
      J.push(col);
    }
    return J;
  };
  for (let it = 0; it < maxIter; it++) {
    const J = jac(x, r);
    jtj = Array.from({ length: np }, () => new Array(np).fill(0));
    const g = new Array(np).fill(0);
    for (let a = 0; a < np; a++) {
      for (let i = 0; i < r.length; i++) g[a] += J[a][i] * r[i];
      for (let b = a; b < np; b++) {
        let s = 0;
        for (let i = 0; i < r.length; i++) s += J[a][i] * J[b][i];
        jtj[a][b] = s;
        jtj[b][a] = s;
      }
    }
    let improved = false;
    for (let tries = 0; tries < 12; tries++) {
      const A = jtj.map((row, i) => row.map((v, j) => (i === j ? v * (1 + lambda) + 1e-30 : v)));
      const step = solve(A, g.map((v) => -v));
      if (!step) {
        lambda *= 10;
        continue;
      }
      const xn = clamp(x.map((v, i) => v + step[i]));
      const rn = residuals(xn);
      const cn = cost(rn);
      if (cn < c) {
        const rel = (c - cn) / c;
        x = xn;
        r = rn;
        c = cn;
        lambda = Math.max(lambda / 10, 1e-12);
        improved = true;
        if (rel < 1e-12) it = maxIter;
        break;
      }
      lambda *= 10;
    }
    if (!improved) break;
  }
  return { x, cost: c, jtj, nResiduals: r.length };
}

function formalErrors(res: LMResult): number[] {
  const np = res.x.length;
  const s2 = res.cost / Math.max(res.nResiduals - np, 1);
  const inv = invert(res.jtj);
  if (!inv) return new Array(np).fill(NaN);
  return inv.map((row, i) => Math.sqrt(Math.max(row[i] * s2, 0)));
}

// ------------------------------------------------------------------- transit fit

export interface TransitFit {
  period: number;
  t0: number;
  depth: number;
  /** T14 in days */
  duration: number;
  /** ingress time in days */
  ingress: number;
  baseline: number;
  depthErr: number;
  durationErr: number;
  t0Err: number;
  rms: number;
  nPoints: number;
}

/** Least-squares trapezoid fit to the folded data near transit. Errors are formal (numerical). */
export function fitTransit(time: ArrayLike<number>, flux: ArrayLike<number>, period: number, t0: number, duration: number, window = 3): TransitFit {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < time.length; i++) {
    const dt = foldOne(time[i], period, t0);
    if (Math.abs(dt) < window * duration) {
      xs.push(dt);
      ys.push(flux[i]);
    }
  }
  if (xs.length < 20) throw new Error("Too few measurements near the transit to fit a model.");
  const out: number[] = [];
  const centre: number[] = [];
  for (let i = 0; i < xs.length; i++) {
    if (Math.abs(xs[i]) > duration) out.push(ys[i]);
    if (Math.abs(xs[i]) < 0.25 * duration) centre.push(ys[i]);
  }
  if (centre.length < 3) throw new Error("No data near the predicted transit centre: check the period and transit time.");
  const sorted = (a: number[]) => a.slice().sort((p, q) => p - q);
  const med = (a: number[]) => {
    const s = sorted(a);
    return s.length % 2 ? s[(s.length - 1) / 2] : 0.5 * (s[s.length / 2 - 1] + s[s.length / 2]);
  };
  const base0 = out.length > 5 ? med(out) : 1;
  const depth0 = Math.max(base0 - med(centre), 1e-5);
  const resid = (p: number[]) => {
    const r = new Float64Array(xs.length);
    for (let i = 0; i < xs.length; i++) r[i] = trapezoid(xs[i] - p[0], p[1], p[2], p[3] * p[2], p[4]) - ys[i];
    return r;
  };
  const res = levenbergMarquardt(
    resid,
    [0, depth0, duration, 0.15, base0],
    [1e-3, 1e-3, 1e-2, 1e-1, 1e-4],
    [-duration, 0, 0.2 * duration, 0.01, base0 - 0.05],
    [duration, 1, 3 * duration, 0.5, base0 + 0.05],
  );
  const err = formalErrors(res);
  return {
    period,
    t0: t0 + res.x[0],
    depth: res.x[1],
    duration: res.x[2],
    ingress: res.x[3] * res.x[2],
    baseline: res.x[4],
    depthErr: err[1],
    durationErr: err[2],
    t0Err: err[0],
    rms: Math.sqrt(res.cost / Math.max(xs.length - 5, 1)),
    nPoints: xs.length,
  };
}

/** Simplest depth estimate: mean out-of-transit minus mean of the central half of the transit. */
export function boxDepth(time: ArrayLike<number>, flux: ArrayLike<number>, period: number, t0: number, duration: number) {
  let si = 0;
  let ni = 0;
  let so = 0;
  let no = 0;
  for (let i = 0; i < time.length; i++) {
    const dt = Math.abs(foldOne(time[i], period, t0));
    if (dt < 0.25 * duration) {
      si += flux[i];
      ni++;
    } else if (dt > duration && dt < 3 * duration) {
      so += flux[i];
      no++;
    }
  }
  return { depth: so / no - si / ni, nIn: ni, nOut: no };
}

export interface SingleTransit {
  epoch: number;
  tMid: number;
  tMidErr: number;
  depth: number;
  depthErr: number;
  nPoints: number;
}

/** Fit the mid-time and depth of every individual transit with the shape held fixed. */
export function individualTransits(time: ArrayLike<number>, flux: ArrayLike<number>, fit: TransitFit, minPoints = 30): SingleTransit[] {
  const n = time.length;
  const diffs: number[] = [];
  for (let i = 1; i < n; i++) diffs.push(time[i] - time[i - 1]);
  diffs.sort((a, b) => a - b);
  const cadence = diffs[Math.floor(diffs.length / 2)];
  const nExpected = fit.duration / cadence;
  const groups = new Map<number, { x: number[]; y: number[] }>();
  for (let i = 0; i < n; i++) {
    const e = Math.round((time[i] - fit.t0) / fit.period);
    const dx = time[i] - (fit.t0 + e * fit.period);
    if (Math.abs(dx) >= 2 * fit.duration) continue;
    let g = groups.get(e);
    if (!g) groups.set(e, (g = { x: [], y: [] }));
    g.x.push(dx);
    g.y.push(flux[i]);
  }
  const out: SingleTransit[] = [];
  for (const e of [...groups.keys()].sort((a, b) => a - b)) {
    const { x, y } = groups.get(e)!;
    const nIn = x.filter((v) => Math.abs(v) < 0.5 * fit.duration).length;
    const left = x.filter((v) => v < -0.6 * fit.duration).length;
    const right = x.filter((v) => v > 0.6 * fit.duration).length;
    if (x.length < minPoints || nIn < 0.8 * nExpected || left < 5 || right < 5) continue;
    const resid = (p: number[]) => {
      const r = new Float64Array(x.length);
      for (let i = 0; i < x.length; i++) r[i] = trapezoid(x[i] - p[0], p[1], fit.duration, fit.ingress, p[2]) - y[i];
      return r;
    };
    const res = levenbergMarquardt(resid, [0, fit.depth, 1], [1e-3, 1e-3, 1e-4]);
    const err = formalErrors(res);
    if (!err.every(Number.isFinite)) continue;
    out.push({ epoch: e, tMid: fit.t0 + e * fit.period + res.x[0], tMidErr: err[0], depth: res.x[1], depthErr: err[1], nPoints: x.length });
  }
  return out;
}

export interface Ephemeris {
  period: number;
  periodErr: number;
  t0: number;
  t0Err: number;
  nTransits: number;
  timingScatterMinutes: number;
  residualsMinutes: number[];
}

/** Straight-line fit t_mid = T0 + epoch × P. The slope is the period. */
export function linearEphemeris(transits: SingleTransit[]): Ephemeris {
  const n = transits.length;
  if (n < 3) throw new Error("At least 3 complete transits are needed to fit a period.");
  const eRef = Math.round(transits.reduce((s, t) => s + t.epoch, 0) / n);
  let sx = 0;
  let sxx = 0;
  let sy = 0;
  let sxy = 0;
  for (const t of transits) {
    const x = t.epoch - eRef;
    sx += x;
    sxx += x * x;
    sy += t.tMid;
    sxy += x * t.tMid;
  }
  const det = n * sxx - sx * sx;
  const slope = (n * sxy - sx * sy) / det;
  const icpt = (sy - slope * sx) / n;
  const res = transits.map((t) => t.tMid - (icpt + slope * (t.epoch - eRef)));
  const s2 = res.reduce((s, r) => s + r * r, 0) / Math.max(n - 2, 1);
  return {
    period: slope,
    periodErr: Math.sqrt((s2 * n) / det),
    t0: icpt,
    t0Err: Math.sqrt((s2 * sxx) / det),
    nTransits: n,
    timingScatterMinutes: Math.sqrt(s2) * 1440,
    residualsMinutes: res.map((r) => r * 1440),
  };
}

/** Period from hand-picked dip times: shortest gap = one orbit, then a straight line. */
export function manualPeriod(times: number[]) {
  const t = times.slice().sort((a, b) => a - b);
  if (t.length < 2) throw new Error("Mark at least two dips to estimate a period.");
  const gaps = t.slice(1).map((v, i) => v - t[i]);
  const guess = Math.min(...gaps);
  const orbit = [0];
  for (const g of gaps) orbit.push(orbit[orbit.length - 1] + Math.max(Math.round(g / guess), 1));
  const n = t.length;
  const mx = orbit.reduce((a, b) => a + b, 0) / n;
  const my = t.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    sxy += (orbit[i] - mx) * (t[i] - my);
    sxx += (orbit[i] - mx) ** 2;
  }
  const period = sxy / sxx;
  return { period, t0: my - period * mx, nDips: n, orbitNumbers: orbit, gaps };
}

export interface Measurement {
  periodDays: number;
  periodErrDays: number;
  t0Btjd: number;
  depth: number;
  depthFormalErr: number;
  depthPerTransitErr: number;
  boxDepth: number;
  durationHours: number;
  durationFormalErrHours: number;
  ingressHours: number;
  radiusRatio: number;
  radiusRatioErr: number;
  nTransits: number;
  nPointsInTransit: number;
  pointScatterPpm: number;
  transitSnr: number;
  timingScatterMinutes: number;
  fit: TransitFit;
  ephemeris: Ephemeris;
  transits: SingleTransit[];
}

/** Candidate (period, t0, duration) → trapezoid fit → transit times → refined period → final fit. */
export function measure(time: ArrayLike<number>, flux: ArrayLike<number>, period: number, t0: number, duration: number): Measurement {
  const fit0 = fitTransit(time, flux, period, t0, duration);
  let transits = individualTransits(time, flux, fit0);
  let eph = linearEphemeris(transits);
  const fit = fitTransit(time, flux, eph.period, eph.t0, fit0.duration);
  transits = individualTransits(time, flux, fit);
  eph = linearEphemeris(transits);
  const depths = transits.map((t) => t.depth);
  const dm = depths.reduce((a, b) => a + b, 0) / depths.length;
  const dsd = Math.sqrt(depths.reduce((s, d) => s + (d - dm) ** 2, 0) / Math.max(depths.length - 1, 1));
  const depthPerTransitErr = dsd / Math.sqrt(depths.length);
  const k = radiusRatioFromDepth(fit.depth);
  const resid = new Float64Array(time.length);
  let nIn = 0;
  for (let i = 0; i < time.length; i++) {
    const dt = foldOne(time[i], fit.period, fit.t0);
    resid[i] = flux[i] - trapezoid(dt, fit.depth, fit.duration, fit.ingress, fit.baseline);
    if (Math.abs(dt) < 0.5 * fit.duration) nIn++;
  }
  const sorted = Float64Array.from(resid).sort();
  const rmed = sorted[Math.floor(sorted.length / 2)];
  const dev = Float64Array.from(resid, (r) => Math.abs(r - rmed)).sort();
  const noise = 1.4826 * dev[Math.floor(dev.length / 2)];
  return {
    periodDays: eph.period,
    periodErrDays: eph.periodErr,
    t0Btjd: eph.t0,
    depth: fit.depth,
    depthFormalErr: fit.depthErr,
    depthPerTransitErr,
    boxDepth: boxDepth(time, flux, eph.period, fit.t0, fit.duration).depth,
    durationHours: fit.duration * 24,
    durationFormalErrHours: fit.durationErr * 24,
    ingressHours: fit.ingress * 24,
    radiusRatio: k,
    radiusRatioErr: ((0.5 * depthPerTransitErr) / fit.depth) * k,
    nTransits: eph.nTransits,
    nPointsInTransit: nIn,
    pointScatterPpm: noise * 1e6,
    transitSnr: (fit.depth / noise) * Math.sqrt(nIn),
    timingScatterMinutes: eph.timingScatterMinutes,
    fit,
    ephemeris: eph,
    transits,
  };
}

/** 1 for observations within pad × half-duration of a predicted transit. */
export function transitMask(time: ArrayLike<number>, period: number, t0: number, duration: number, pad = 1.2): Uint8Array {
  const out = new Uint8Array(time.length);
  for (let i = 0; i < time.length; i++) out[i] = Math.abs(foldOne(time[i], period, t0)) < 0.5 * pad * duration ? 1 : 0;
  return out;
}
