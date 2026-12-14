"use client";
/**
 * Chapter 1 — test the "double the radius" prediction.
 * A planet in front of a uniformly bright star blocks (Rp/R★)² of the light.
 * ILLUSTRATION: exact geometry, no data.
 */
import { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/components/charts/canvas";
import { Slider, Stat } from "@/components/ui/Controls";

export default function DepthChallenge() {
  const reduced = usePrefersReducedMotion();
  const [k, setK] = useState(0.08);
  const [before, setBefore] = useState<number | null>(null);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const doubleIt = () => {
    const from = k;
    const to = Math.min(from * 2, 0.3);
    setBefore(from);
    if (reduced) return setK(to);
    const t0 = performance.now();
    const step = (now: number) => {
      const u = Math.min((now - t0) / 900, 1);
      const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      setK(from + (to - from) * e);
      if (u < 1) raf.current = requestAnimationFrame(step);
    };
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(step);
  };

  const depth = k * k;
  const depthBefore = before ? before * before : null;
  // mini light curve: flat, dip, flat (depth axis fixed at 10 %)
  const W = 300;
  const H = 150;
  const y = (d: number) => 22 + (d / 0.1) * (H - 44);
  const path = `M 0 ${y(0)} L 92 ${y(0)} L 112 ${y(depth)} L 188 ${y(depth)} L 208 ${y(0)} L ${W} ${y(0)}`;
  const ghost = depthBefore !== null ? `M 0 ${y(0)} L 92 ${y(0)} L 112 ${y(depthBefore)} L 188 ${y(depthBefore)} L 208 ${y(0)} L ${W} ${y(0)}` : null;

  return (
    <div>
      <div className="grid items-center gap-6 sm:grid-cols-2">
        <svg viewBox="-110 -110 220 220" className="mx-auto w-full max-w-[280px]" role="img" aria-label={`A star's disk with a planet in front. The planet's radius is ${(k * 100).toFixed(1)} percent of the star's and it covers ${(depth * 100).toFixed(2)} percent of the disk.`}>
          <defs>
            <radialGradient id="dc-star">
              <stop offset="0" stopColor="#fff3d0" />
              <stop offset="0.55" stopColor="#f6c453" />
              <stop offset="1" stopColor="#c9781d" />
            </radialGradient>
          </defs>
          <circle r="100" fill="url(#dc-star)" />
          {before !== null && <circle cx="18" cy="8" r={before * 100} fill="none" stroke="#05070f" strokeDasharray="3 3" strokeWidth="1" opacity="0.7" />}
          <circle cx="18" cy="8" r={k * 100} fill="#05070f" />
          <line x1="0" y1="0" x2="100" y2="0" stroke="#05070f" strokeWidth="0.8" opacity="0.45" />
          <text x="60" y="-5" fontSize="9" textAnchor="middle" fill="#05070f" opacity="0.7" fontFamily="var(--font-mono)">
            R★
          </text>
        </svg>
        <div>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg bg-[#0b1022]" role="img" aria-label={`Sketch of the resulting light curve: a dip of ${(depth * 100).toFixed(2)} percent.`}>
            {[0, 0.025, 0.05, 0.075, 0.1].map((d) => (
              <g key={d}>
                <line x1="34" x2={W} y1={y(d)} y2={y(d)} stroke="rgba(140,150,190,0.13)" />
                <text x="30" y={y(d) + 3} fontSize="9" textAnchor="end" fill="#9ba0b6" fontFamily="var(--font-mono)">
                  {d === 0 ? "100%" : `−${(d * 100).toFixed(1)}`}
                </text>
              </g>
            ))}
            <g transform="translate(34 0) scale(0.887 1)">
              {ghost && <path d={ghost} fill="none" stroke="rgba(243,181,74,0.35)" strokeWidth="1.6" strokeDasharray="4 3" />}
              <path d={path} fill="none" stroke="#f3b54a" strokeWidth="2.2" strokeLinejoin="round" />
            </g>
            <text x={W - 6} y={H - 8} fontSize="9" textAnchor="end" fill="#9ba0b6" fontFamily="var(--font-mono)">
              time →
            </text>
          </svg>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Stat label="Rp / R★" value={k.toFixed(3)} sub={before !== null ? `was ${before.toFixed(3)}` : "radius ratio"} />
            <Stat label="Depth = (Rp/R★)²" value={(depth * 100).toFixed(2)} unit="%" tone="amber" sub={depthBefore !== null ? `was ${(depthBefore * 100).toFixed(2)} %` : "light blocked"} />
          </div>
        </div>
      </div>
      {depthBefore !== null && (
        <p className="mt-4 rounded-xl border border-line-soft bg-ink-850/70 px-4 py-3 text-sm text-paper-dim" aria-live="polite">
          Radius × <span className="num text-paper">{(k / before!).toFixed(2)}</span> → depth × <span className="num text-amber">{(depth / depthBefore).toFixed(2)}</span>. The planet’s shadow is an <em>area</em>, so it grows with the
          square of the radius.
        </p>
      )}
      <div className="mt-5 grid items-end gap-4 sm:grid-cols-[1fr_auto]">
        <Slider
          label="Planet radius Rp / R★"
          value={k}
          min={0.02}
          max={0.3}
          step={0.002}
          onChange={(v) => {
            setBefore(null);
            setK(v);
          }}
          format={(v) => v.toFixed(3)}
        />
        <button type="button" className="btn btn-primary" onClick={doubleIt} disabled={k > 0.15}>
          Double the radius
        </button>
      </div>
      {k > 0.15 && <p className="mt-2 text-xs text-paper-mute">Slide the radius below 0.15 to double it again.</p>}
    </div>
  );
}
