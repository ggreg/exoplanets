"use client";
/**
 * Shared in-memory analysis state: the loaded dataset, its cleaned version, and the
 * BLS search (run in a Web Worker). Heavy arrays stay here; only small summaries are
 * persisted in the progress store.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { findPeaks, type BLSResult, type BLSSettings } from "@/lib/astronomy/bls";
import { binLightCurve, clean, type CleanOptions, type CleanResult } from "@/lib/astronomy/processing";
import { loadWasp18, type Dataset } from "@/lib/datasets/lightcurve";

export function useDataset(): { data: Dataset | null; error: string | null } {
  const [data, setData] = useState<Dataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    loadWasp18()
      .then((d) => alive && setData(d))
      .catch((e: Error) => alive && setError(`${e.message} Try reloading the page.`));
    return () => {
      alive = false;
    };
  }, []);
  return { data, error };
}

const cleanCache = new WeakMap<Dataset, Map<string, CleanResult>>();

/** Clean a dataset with the documented recipe; results are cached per option set. */
export function cleanCached(data: Dataset, opts: CleanOptions = {}): CleanResult {
  let m = cleanCache.get(data);
  if (!m) cleanCache.set(data, (m = new Map()));
  const maskKey = opts.transitMask ? Array.prototype.reduce.call(opts.transitMask, (s: unknown, v: unknown, i: number) => ((s as number) + (v ? i : 0)) % 1000003, 0) : "none";
  const key = JSON.stringify([opts.clipSigma ?? 5, opts.clipWindowDays ?? 0.025, opts.detrendWindowDays ?? 1, !!opts.noDetrend, maskKey]);
  let r = m.get(key);
  if (!r) m.set(key, (r = clean(data, opts)));
  return r;
}

export function useCleaned(data: Dataset | null, opts: CleanOptions = {}): CleanResult | null {
  const { clipSigma, clipWindowDays, detrendWindowDays, noDetrend, transitMask } = opts;
  return useMemo(
    () => (data ? cleanCached(data, { clipSigma, clipWindowDays, detrendWindowDays, noDetrend, transitMask }) : null),
    [data, clipSigma, clipWindowDays, detrendWindowDays, noDetrend, transitMask],
  );
}

export interface BLSRun {
  status: "idle" | "running" | "done" | "error";
  progress: number;
  /** periodogram so far (unordered chunks while running; complete when done) */
  partial: { period: Float64Array; power: Float64Array }[];
  result: BLSResult | null;
  error: string | null;
  seconds: number | null;
  binMinutes: number;
}

const idle: BLSRun = { status: "idle", progress: 0, partial: [], result: null, error: null, seconds: null, binMinutes: 0 };

// The most recent finished search is kept for the session so chapters and Mission Control share it.
let lastRun: BLSRun = idle;
const runListeners = new Set<(r: BLSRun) => void>();

/**
 * BLS in a worker. `binMinutes` > 0 averages the light curve first (documented speed-up:
 * the search then runs on fewer, less noisy points; measurements always use full-resolution data).
 */
export function useBLS() {
  const [run, setRun] = useState<BLSRun>(lastRun);
  const worker = useRef<Worker | null>(null);
  const idRef = useRef(0);

  useEffect(() => {
    const l = (r: BLSRun) => setRun(r);
    runListeners.add(l);
    return () => {
      runListeners.delete(l);
      worker.current?.terminate();
    };
  }, []);

  const publish = (r: BLSRun) => {
    lastRun = r;
    for (const l of runListeners) l(r);
  };

  const start = useCallback((cleaned: { time: Float64Array; flux: Float64Array; fluxErr: Float64Array }, settings: BLSSettings, binMinutes = 10) => {
    worker.current?.terminate();
    const w = new Worker(new URL("../astronomy/bls.worker.ts", import.meta.url), { type: "module" });
    worker.current = w;
    const id = ++idRef.current;
    const t0 = performance.now();
    let time = cleaned.time;
    let flux = cleaned.flux;
    let err: Float64Array | null = cleaned.fluxErr;
    if (binMinutes > 0) {
      const b = binLightCurve(cleaned.time, cleaned.flux, binMinutes / 1440);
      time = b.time;
      flux = b.flux;
      err = null; // equal weights for bin averages
    }
    let current: BLSRun = { ...idle, status: "running", binMinutes };
    publish(current);
    w.onmessage = (ev) => {
      const m = ev.data;
      if (m.id !== id) return;
      if (m.type === "progress") {
        current = { ...current, progress: m.done / m.total, partial: [...current.partial, { period: m.period, power: m.power }] };
        publish(current);
      } else if (m.type === "done") {
        current = { ...current, status: "done", progress: 1, result: m.result, partial: [], seconds: (performance.now() - t0) / 1000 };
        publish(current);
        w.terminate();
      } else if (m.type === "error") {
        current = { ...idle, status: "error", error: m.message };
        publish(current);
        w.terminate();
      }
    };
    w.onerror = (e) => {
      publish({ ...idle, status: "error", error: e.message || "The search could not start in this browser." });
    };
    w.postMessage({ id, time, flux, fluxErr: err, settings });
  }, []);

  const peaks = useMemo(() => (run.result ? findPeaks(run.result, 8) : []), [run.result]);
  return { run, start, peaks };
}
