/// <reference lib="webworker" />
/** Runs the BLS search off the main thread and streams the periodogram as it forms. */
import { runBLS, type BLSSettings } from "./bls";

export interface BLSRequest {
  id: number;
  time: Float64Array;
  flux: Float64Array;
  fluxErr: Float64Array | null;
  settings: BLSSettings;
}

self.onmessage = (ev: MessageEvent<BLSRequest>) => {
  const { id, time, flux, fluxErr, settings } = ev.data;
  try {
    const result = runBLS(time, flux, fluxErr, settings, (p) => {
      self.postMessage({ id, type: "progress", done: p.done, total: p.total, period: p.period, power: p.power });
    });
    self.postMessage({ id, type: "done", result });
  } catch (err) {
    self.postMessage({ id, type: "error", message: err instanceof Error ? err.message : String(err) });
  }
};
