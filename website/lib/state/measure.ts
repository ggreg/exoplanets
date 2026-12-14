"use client";
/**
 * The measurement chain shared by Chapter 4, Chapter 5 and Mission Control:
 *
 *   candidate (period, transit time, duration)
 *     → trapezoid fit + individual transit times + straight-line period   (first pass)
 *     → re-detrend with OUR OWN transits masked                           (second pass)
 *     → final fit
 *
 * Runs on the full-resolution cleaned light curve. No published value is involved.
 */
import { measure, transitMask, type Measurement } from "@/lib/astronomy/measurement";
import type { Dataset } from "@/lib/datasets/lightcurve";
import { cleanCached } from "./analysis";
import { updateProgress, type Candidate } from "./store";

export interface MeasureOptions {
  detrendWindowDays?: number;
  clipSigma?: number;
  secondPass?: boolean;
}

export function runMeasurement(data: Dataset, cand: Candidate, opts: MeasureOptions = {}): Measurement {
  const { detrendWindowDays = 1, clipSigma = 5, secondPass = true } = opts;
  const c1 = cleanCached(data, { detrendWindowDays, clipSigma });
  const m1 = measure(c1.time, c1.flux, cand.period, cand.transitTime, cand.duration);
  if (!secondPass) return m1;
  const mask = transitMask(data.time, m1.periodDays, m1.t0Btjd, m1.durationHours / 24);
  const c2 = cleanCached(data, { detrendWindowDays, clipSigma, transitMask: mask });
  return measure(c2.time, c2.flux, m1.periodDays, m1.t0Btjd, m1.durationHours / 24);
}

/** The cleaned light curve that matches a stored measurement (second-pass detrending). */
export function cleanedForMeasurement(data: Dataset, m: Measurement, opts: MeasureOptions = {}) {
  const { detrendWindowDays = 1, clipSigma = 5, secondPass = true } = opts;
  if (!secondPass) return cleanCached(data, { detrendWindowDays, clipSigma });
  const mask = transitMask(data.time, m.periodDays, m.t0Btjd, m.durationHours / 24);
  return cleanCached(data, { detrendWindowDays, clipSigma, transitMask: mask });
}

/** Measure a candidate and save both in the progress store. Returns an error message on failure. */
export function measureAndStore(data: Dataset, cand: Candidate, opts: MeasureOptions = {}): { measurement: Measurement | null; error: string | null } {
  try {
    const measurement = runMeasurement(data, cand, opts);
    updateProgress({
      candidate: cand,
      measurement,
      processing: { detrendWindowDays: opts.detrendWindowDays ?? 1, clipSigma: opts.clipSigma ?? 5, secondPass: opts.secondPass ?? true },
    });
    return { measurement, error: null };
  } catch (e) {
    return {
      measurement: null,
      error:
        (e instanceof Error ? e.message : "The measurement failed.") +
        " This usually means the chosen period does not line the dips up. Try the strongest peak of the periodogram.",
    };
  }
}
