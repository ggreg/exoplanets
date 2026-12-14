"use client";
/** Chapter 1 — how likely is it that a randomly tilted orbit transits? Exact geometry: (R★ + Rp) / a. */
import { useState } from "react";
import { Slider } from "@/components/ui/Controls";
import { transitProbability } from "@/lib/astronomy/geometry";

export default function TransitOdds() {
  const [a, setA] = useState(5);
  const p = transitProbability(a);
  const n = 100;
  const lit = Math.round(p * n);
  return (
    <div className="rounded-xl border border-line-soft bg-ink-850/70 p-4">
      <Slider label="Orbit radius a / R★" value={a} min={2} max={220} step={1} onChange={setA} format={(v) => v.toFixed(0)} hint="hot Jupiters: roughly 3–10 · Earth around the Sun: about 215" />
      <div className="mt-3 flex flex-wrap gap-[3px]" role="img" aria-label={`${lit} of 100 randomly oriented systems would show transits`}>
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className={`h-2.5 w-2.5 rounded-full ${i < lit ? "bg-amber" : "bg-ink-600"}`} />
        ))}
      </div>
      <p className="mt-3 text-sm text-paper-dim">
        About <span className="num text-amber">{(p * 100).toFixed(p < 0.1 ? 1 : 0)} %</span> of randomly oriented orbits at this distance cross the star as seen from Earth — roughly{" "}
        <span className="num text-paper">1 in {Math.round(1 / p)}</span>. The rest have planets too; we simply are not lined up to see them transit.
      </p>
    </div>
  );
}
