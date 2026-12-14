/**
 * Box Least Squares transit search (Kovács, Zucker & Mazeh 2002), in TypeScript.
 *
 * Same method and same objective as astropy.timeseries.BoxLeastSquares (the "fast"
 * phase-binned algorithm with the likelihood objective):
 *
 *   for each trial period
 *     fold the data and histogram it into phase bins of width (shortest duration / 10)
 *     for each trial duration and each starting bin
 *        compare the weighted mean inside the box with the mean outside
 *        power = ½ · depth² / σ_depth²          (log-likelihood gain over a flat line)
 *
 * Nothing here knows about any published planet. tests/parity.test.ts cross-checks
 * the result against Astropy on the real WASP-18 light curve.
 */

export const DEFAULT_DURATIONS_HOURS = [1, 1.5, 2, 2.5, 3, 4];
export const DEFAULT_MIN_PERIOD = 0.5;
const PHASE_OVERSAMPLE = 10;

export interface BLSSettings {
  minPeriod: number;
  maxPeriod: number;
  durationsHours: number[];
  /** frequency oversampling: 1 = coarse, 2 = medium, 5 = fine (matches the notebook) */
  oversample: number;
}

export interface BLSResult {
  period: Float64Array;
  power: Float64Array;
  depth: Float64Array;
  duration: Float64Array;
  transitTime: Float64Array;
  depthSnr: Float64Array;
  settings: BLSSettings & { nPeriods: number; nPoints: number; algorithm: string; grid: string };
}

export function timeSpan(time: ArrayLike<number>): number {
  return time[time.length - 1] - time[0];
}

/** Longest period searched by default: a third of the time span (≥ ~3 transits). */
export function defaultMaxPeriod(time: ArrayLike<number>): number {
  return timeSpan(time) / 3;
}

/** Durations allowed for a given shortest period: shorter than 20 % of it. */
export function allowedDurations(durationsHours: number[], minPeriod: number): number[] {
  return durationsHours.filter((d) => d / 24 < 0.2 * minPeriod);
}

/**
 * Trial periods, uniform in frequency with df = minDuration / (oversample · span²):
 * between neighbouring trials the last transit shifts by less than minDuration/oversample.
 */
export function frequencyGrid(time: ArrayLike<number>, minPeriod: number, maxPeriod: number, minDuration: number, oversample: number): Float64Array {
  const span = timeSpan(time);
  const df = minDuration / (oversample * span * span);
  const f0 = 1 / maxPeriod;
  const n = Math.floor((1 / minPeriod + df - f0) / df) + 1;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[n - 1 - i] = 1 / (f0 + i * df);
  return out;
}

export interface BLSProgress {
  done: number;
  total: number;
  /** periods and powers computed since the last progress message */
  period: Float64Array;
  power: Float64Array;
}

/**
 * Run the search. `onProgress` is called with each finished chunk so a chart can draw
 * the periodogram as it forms. Chunks are computed from long periods to short.
 */
export function runBLS(
  time: ArrayLike<number>,
  flux: ArrayLike<number>,
  fluxErr: ArrayLike<number> | null,
  settings: BLSSettings,
  onProgress?: (p: BLSProgress) => void,
  chunk = 2000,
): BLSResult {
  const n = time.length;
  const { minPeriod, maxPeriod, oversample } = settings;
  if (!(minPeriod > 0 && minPeriod < maxPeriod)) throw new Error("The shortest period must be positive and smaller than the longest period.");
  const durHours = allowedDurations(settings.durationsHours, minPeriod);
  if (durHours.length === 0) throw new Error("All trial durations are too long for the shortest trial period.");
  const durations = durHours.map((d) => d / 24);
  const minDur = Math.min(...durations);
  const periods = frequencyGrid(time, minPeriod, maxPeriod, minDur, oversample);
  const np = periods.length;

  // weights = 1/σ²; subtract the weighted mean so numbers stay small
  const w = new Float64Array(n);
  let sw = 0;
  let swy = 0;
  for (let i = 0; i < n; i++) {
    const e = fluxErr ? fluxErr[i] : 1;
    w[i] = Number.isFinite(e) && e > 0 ? 1 / (e * e) : 0;
    sw += w[i];
    swy += w[i] * flux[i];
  }
  const ybar = swy / sw;
  const wy = new Float64Array(n);
  let sumWy = 0;
  for (let i = 0; i < n; i++) {
    wy[i] = w[i] * (flux[i] - ybar);
    sumWy += wy[i];
  }
  const tRef = time[0];
  const binDur = minDur / PHASE_OVERSAMPLE;
  const maxBins = Math.ceil(maxPeriod / binDur) + 2;
  const maxDurBins = Math.round(Math.max(...durations) / binDur);
  const hw = new Float64Array(maxBins + maxDurBins + 1);
  const hy = new Float64Array(maxBins + maxDurBins + 1);
  const cw = new Float64Array(maxBins + maxDurBins + 2);
  const cy = new Float64Array(maxBins + maxDurBins + 2);
  const durBins = durations.map((d) => Math.max(1, Math.round(d / binDur)));

  const power = new Float64Array(np);
  const depth = new Float64Array(np);
  const duration = new Float64Array(np);
  const transitTime = new Float64Array(np);
  const depthSnr = new Float64Array(np);

  let lastReported = np;
  for (let ip = np - 1; ip >= 0; ip--) {
    const P = periods[ip];
    const nb = Math.max(Math.ceil(P / binDur), 2);
    const bw = P / nb;
    hw.fill(0, 0, nb + maxDurBins + 1);
    hy.fill(0, 0, nb + maxDurBins + 1);
    for (let i = 0; i < n; i++) {
      const ph = (time[i] - tRef) % P;
      let b = Math.floor(ph / bw);
      if (b >= nb) b = nb - 1;
      hw[b] += w[i];
      hy[b] += wy[i];
    }
    // wrap around so a box may straddle phase 0
    for (let b = 0; b < maxDurBins; b++) {
      hw[nb + b] = hw[b % nb];
      hy[nb + b] = hy[b % nb];
    }
    cw[0] = 0;
    cy[0] = 0;
    const tot = nb + maxDurBins;
    for (let b = 0; b < tot; b++) {
      cw[b + 1] = cw[b] + hw[b];
      cy[b + 1] = cy[b] + hy[b];
    }
    let best = -1;
    let bDepth = 0;
    let bDur = 0;
    let bStart = 0;
    let bSnr = 0;
    for (let k = 0; k < durBins.length; k++) {
      const db = durBins[k];
      if (db >= nb) continue;
      for (let s = 0; s < nb; s++) {
        const hin = cw[s + db] - cw[s];
        const hout = sw - hin;
        if (hin <= 0 || hout <= 0) continue;
        const yin = (cy[s + db] - cy[s]) / hin;
        const yout = (sumWy - (cy[s + db] - cy[s])) / hout;
        const d = yout - yin;
        if (d <= 0) continue;
        const snr2 = (d * d * hin * hout) / (hin + hout);
        if (snr2 > best) {
          best = snr2;
          bDepth = d;
          bDur = db * bw;
          bStart = s;
          bSnr = Math.sqrt(snr2);
        }
      }
    }
    power[ip] = best > 0 ? 0.5 * best : 0;
    depth[ip] = bDepth;
    duration[ip] = bDur;
    transitTime[ip] = tRef + bStart * bw + 0.5 * bDur;
    depthSnr[ip] = bSnr;
    if (onProgress && (lastReported - ip >= chunk || ip === 0)) {
      onProgress({ done: np - ip, total: np, period: periods.slice(ip, lastReported), power: power.slice(ip, lastReported) });
      lastReported = ip;
    }
  }
  return {
    period: periods,
    power,
    depth,
    duration,
    transitTime,
    depthSnr,
    settings: {
      ...settings,
      durationsHours: durHours,
      nPeriods: np,
      nPoints: n,
      algorithm: "Box Least Squares, phase-binned, likelihood objective (TypeScript port of the Astropy method)",
      grid: "uniform in frequency, df = minDuration / (oversample · span²)",
    },
  };
}

/** SDE = (power − mean) / standard deviation over the whole periodogram. */
export function signalDetectionEfficiency(power: ArrayLike<number>): Float64Array {
  const n = power.length;
  let s = 0;
  for (let i = 0; i < n; i++) s += power[i];
  const m = s / n;
  let v = 0;
  for (let i = 0; i < n; i++) v += (power[i] - m) ** 2;
  const sd = Math.sqrt(v / n) || 1;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = (power[i] - m) / sd;
  return out;
}

const RATIOS: [number, number][] = [
  [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [9, 1], [10, 1],
  [1, 2], [1, 3], [1, 4], [3, 2], [2, 3], [5, 2], [4, 3], [5, 3], [3, 4],
];

/** Is `period` a simple multiple or fraction of `base`? e.g. "2 ×", "1/2 ×". */
export function classifyRatio(period: number, base: number, tol = 0.01): string | null {
  for (const [num, den] of RATIOS) {
    if (Math.abs(period / base - num / den) < (tol * num) / den) {
      if (num === 1 && den === 1) return "same signal";
      return den === 1 ? `${num} ×` : `${num}/${den} ×`;
    }
  }
  return null;
}

export interface BLSPeak {
  rank: number;
  period: number;
  power: number;
  sde: number;
  depth: number;
  duration: number;
  transitTime: number;
  depthSnr: number;
  relation: string;
}

/** The strongest mutually distinct peaks, labelled by their relation to the strongest. */
export function findPeaks(result: BLSResult, nPeaks = 8, exclusion = 0.02): BLSPeak[] {
  const power = Float64Array.from(result.power);
  const sde = signalDetectionEfficiency(result.power);
  const peaks: BLSPeak[] = [];
  for (let k = 0; k < nPeaks; k++) {
    let bi = -1;
    let bv = -Infinity;
    for (let i = 0; i < power.length; i++) {
      if (power[i] > bv) {
        bv = power[i];
        bi = i;
      }
    }
    if (bi < 0 || !Number.isFinite(bv)) break;
    const p = result.period[bi];
    peaks.push({
      rank: k + 1,
      period: p,
      power: result.power[bi],
      sde: sde[bi],
      depth: result.depth[bi],
      duration: result.duration[bi],
      transitTime: result.transitTime[bi],
      depthSnr: result.depthSnr[bi],
      relation: "",
    });
    for (let i = 0; i < power.length; i++) if (Math.abs(result.period[i] / p - 1) < exclusion) power[i] = -Infinity;
  }
  const base = peaks[0]?.period ?? 1;
  for (const pk of peaks) pk.relation = classifyRatio(pk.period, base) ?? "unrelated";
  return peaks;
}

/** Depth of odd- and even-numbered transits measured separately (eclipsing-binary check). */
export function oddEvenDepths(time: ArrayLike<number>, flux: ArrayLike<number>, period: number, t0: number, duration: number) {
  const acc = [0, 1].map(() => ({ sin: 0, sin2: 0, nin: 0, sout: 0, sout2: 0, nout: 0 }));
  for (let i = 0; i < time.length; i++) {
    const e = Math.round((time[i] - t0) / period);
    const dt = Math.abs(time[i] - t0 - e * period);
    const a = acc[((e % 2) + 2) % 2];
    if (dt < 0.25 * duration) {
      a.sin += flux[i];
      a.sin2 += flux[i] ** 2;
      a.nin++;
    } else if (dt > duration && dt < 3 * duration) {
      a.sout += flux[i];
      a.sout2 += flux[i] ** 2;
      a.nout++;
    }
  }
  const part = (a: (typeof acc)[number]) => {
    if (a.nin < 3 || a.nout < 3) return { depth: NaN, err: NaN, n: a.nin };
    const mi = a.sin / a.nin;
    const mo = a.sout / a.nout;
    const vi = a.sin2 / a.nin - mi * mi;
    const vo = a.sout2 / a.nout - mo * mo;
    return { depth: mo - mi, err: Math.sqrt(vi / a.nin + vo / a.nout), n: a.nin };
  };
  const even = part(acc[0]);
  const odd = part(acc[1]);
  const e = Math.hypot(odd.err, even.err);
  return { odd, even, differenceSigma: e > 0 ? Math.abs(odd.depth - even.depth) / e : NaN };
}
