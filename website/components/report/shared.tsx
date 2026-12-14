"use client";
/** Small shared pieces for Chapters 5–7 and the report: loaders, number formatting, the "no measurement yet" gate. */
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Dataset } from "@/lib/datasets/lightcurve";
import { loadProvenance, loadReferences, loadStar, type Provenance, type References, type StarInfo } from "@/lib/datasets/references";
import { measureAndStore } from "@/lib/state/measure";
import type { Progress } from "@/lib/state/store";

export const fx = (v: number | null | undefined, digits: number) => (v == null || !Number.isFinite(v) ? "—" : v.toFixed(digits));
export const signed = (v: number, digits: number) => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(digits);
/** Compact signed number with ~3 significant figures. */
export const signedSig = (v: number) => {
  if (v === 0) return "0";
  const a = Math.abs(v);
  const digits = Math.max(0, Math.min(8, 2 - Math.floor(Math.log10(a))));
  return (v > 0 ? "+" : "−") + a.toFixed(digits);
};

export function useStar(): { star: StarInfo | null; error: string | null } {
  const [star, setStar] = useState<StarInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    loadStar()
      .then((s) => alive && setStar(s))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, []);
  return { star, error };
}

/** Published planet values. Nothing is requested from the server until `unlocked` is true. */
export function useReferences(unlocked: boolean): { refs: References | null; error: string | null } {
  const [refs, setRefs] = useState<References | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!unlocked) return;
    let alive = true;
    loadReferences()
      .then((r) => alive && setRefs(r))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [unlocked]);
  return { refs: unlocked ? refs : null, error };
}

export function useProvenance(): Provenance | null {
  const [prov, setProv] = useState<Provenance | null>(null);
  useEffect(() => {
    let alive = true;
    loadProvenance()
      .then((r) => alive && setProv(r))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return prov;
}

/** The stellar radius in use and its uncertainty, if known. */
export function chosenStellarRadius(p: Progress, star: StarInfo | null): { value: number; err: number | null; citation: string } | null {
  if (!star) return p.stellarRadiusSolar != null ? { value: p.stellarRadiusSolar, err: null, citation: "your own value" } : null;
  const a = star.adopted_radius;
  if (p.stellarRadiusSolar == null || p.stellarRadiusSolar === a.value_solar) return { value: a.value_solar, err: 0.5 * (a.err_plus_solar + a.err_minus_solar), citation: a.citation };
  const match = star.other_published_radii.find((r) => r.value_solar === p.stellarRadiusSolar);
  return { value: p.stellarRadiusSolar, err: match?.err_solar ?? null, citation: match?.citation ?? "your own value" };
}

/**
 * Shown when there is no measurement yet. Never shows placeholder numbers: it either
 * sends the student to find a period, or measures the candidate she already has.
 */
export function MeasurementGate({ p, data, what }: { p: Progress; data: Dataset | null; what: string }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cand = p.candidate;
  return (
    <section className="panel my-8 border-l-2 !border-l-amber p-6" aria-live="polite">
      <div className="eyebrow text-amber">Nothing to {what} yet</div>
      {cand ? (
        <>
          <p className="mt-2 font-display text-xl leading-snug text-paper">
            You have a candidate period of <span className="num">{cand.period.toFixed(5)}</span> days. Measure it to continue.
          </p>
          <p className="mt-2 text-[0.95rem] text-paper-dim">
            This fits a transit shape to the real light curve, times every individual transit and refines the period. It takes a second or two and uses only the data.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!data || busy}
              onClick={() => {
                if (!data) return;
                setBusy(true);
                setError(null);
                // let the button repaint before the (synchronous) fit
                setTimeout(() => {
                  const r = measureAndStore(data, cand);
                  setError(r.error);
                  setBusy(false);
                }, 30);
              }}
            >
              {busy ? "Measuring…" : !data ? "Loading observations…" : "Measure my candidate"}
            </button>
            <Link href="/chapter/4/" className="link text-sm">
              or choose a different period in Chapter 4
            </Link>
          </div>
          {error && <p className="mt-3 text-sm text-rose">{error}</p>}
        </>
      ) : (
        <>
          <p className="mt-2 font-display text-xl leading-snug text-paper">First you need a candidate period — found by you, from the data.</p>
          <p className="mt-2 text-[0.95rem] text-paper-dim">
            This page works with <strong className="text-paper">your own</strong> results, so there is nothing to show until you have searched the light curve for a repeating dip. No example numbers are filled in for you.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/chapter/4/" className="btn btn-primary">
              Find the period in Chapter 4
            </Link>
            <Link href="/mission-control/" className="btn">
              Open Mission Control
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
