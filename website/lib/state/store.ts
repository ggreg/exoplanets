"use client";
/**
 * Student progress: predictions, notes, marked dips, analysis results.
 *
 * Everything lives in the browser's localStorage (no account, no server, no tracking).
 * `exportProgress` / `importProgress` let a student move or back up their work as JSON.
 */
import { useSyncExternalStore } from "react";
import type { BLSPeak } from "@/lib/astronomy/bls";
import type { Measurement } from "@/lib/astronomy/measurement";

export const STORAGE_KEY = "exoplanet-detective/progress/v1";
export const PROGRESS_SCHEMA = "exoplanet-detective/progress/v1";

export interface Candidate {
  period: number;
  transitTime: number;
  /** days */
  duration: number;
  source: "bls" | "manual";
}

export interface BLSSummary {
  minPeriod: number;
  maxPeriod: number;
  durationsHours: number[];
  oversample: number;
  nPeriods: number;
  nPoints: number;
  binMinutes: number;
  algorithm: string;
  peaks: BLSPeak[];
  ranAt: string;
}

export interface Progress {
  schema: typeof PROGRESS_SCHEMA;
  name: string;
  /** free-text answers, keyed by question id */
  answers: Record<string, string>;
  /** multiple-choice predictions, keyed by question id */
  choices: Record<string, string>;
  /** which predictions have been checked ("revealed") */
  revealed: Record<string, boolean>;
  completed: Record<string, boolean>;
  /** BTJD times of dips the student clicked */
  markedDips: number[];
  manualPeriod: number | null;
  bls: BLSSummary | null;
  candidate: Candidate | null;
  measurement: Measurement | null;
  /** how the light curve was cleaned for the measurement */
  processing: { detrendWindowDays: number; clipSigma: number; secondPass: boolean } | null;
  stellarRadiusSolar: number | null;
  notes: string;
  hypotheses: string;
  referencesUnlocked: boolean;
  guided: boolean;
  updatedAt: string | null;
}

export const emptyProgress = (): Progress => ({
  schema: PROGRESS_SCHEMA,
  name: "",
  answers: {},
  choices: {},
  revealed: {},
  completed: {},
  markedDips: [],
  manualPeriod: null,
  bls: null,
  candidate: null,
  measurement: null,
  processing: null,
  stellarRadiusSolar: null,
  notes: "",
  hypotheses: "",
  referencesUnlocked: false,
  guided: true,
  updatedAt: null,
});

let state: Progress = emptyProgress();
let loaded = false;
const listeners = new Set<() => void>();
const SERVER_STATE = emptyProgress();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) state = { ...emptyProgress(), ...JSON.parse(raw) };
  } catch {
    /* unreadable storage: start fresh */
  }
}

function emit() {
  for (const l of listeners) l();
}

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
}

export function getProgress(): Progress {
  load();
  return state;
}

export function updateProgress(patch: Partial<Progress> | ((p: Progress) => Partial<Progress>)) {
  load();
  const p = typeof patch === "function" ? patch(state) : patch;
  state = { ...state, ...p, updatedAt: new Date().toISOString() };
  persist();
  emit();
}

export function resetProgress() {
  state = emptyProgress();
  persist();
  emit();
}

export function exportProgress(): string {
  return JSON.stringify(getProgress(), null, 2);
}

/** Replace progress from a JSON string. Throws a readable error for a wrong file. */
export function importProgress(json: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("That file is not valid JSON.");
  }
  if (!parsed || typeof parsed !== "object" || (parsed as Progress).schema !== PROGRESS_SCHEMA) {
    throw new Error("That file is not an Exoplanet Detective progress file.");
  }
  state = { ...emptyProgress(), ...(parsed as Progress) };
  loaded = true;
  persist();
  emit();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      loaded = false;
      load();
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** React hook: the whole progress object (re-renders on change). */
export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, getProgress, () => SERVER_STATE);
}

/** True once the component is mounted in the browser (stored values are available). */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export const setAnswer = (id: string, text: string) => updateProgress((p) => ({ answers: { ...p.answers, [id]: text } }));
export const setChoice = (id: string, value: string) => updateProgress((p) => ({ choices: { ...p.choices, [id]: value } }));
export const setRevealed = (id: string) => updateProgress((p) => ({ revealed: { ...p.revealed, [id]: true } }));
export const setCompleted = (id: string, done = true) => updateProgress((p) => ({ completed: { ...p.completed, [id]: done } }));

export function download(filename: string, text: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
