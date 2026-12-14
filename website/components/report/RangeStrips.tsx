"use client";
/**
 * "There is no single literature value": every published solution as a tick on a
 * number line, the published range as a band, and the student's value as a marker.
 */
import { planetRadius, type Measurement } from "@/lib/astronomy/measurement";
import type { PublishedSolution, References } from "@/lib/datasets/references";

interface Strip {
  label: string;
  unit: string;
  key: keyof PublishedSolution;
  yours: number | null;
  digits: number;
  /** leave out published values quoted without an uncertainty (rounded numbers used as inputs) */
  needsErr?: keyof PublishedSolution;
}

export interface StripResult {
  label: string;
  unit: string;
  digits: number;
  yours: number;
  min: number;
  max: number;
  n: number;
  excluded: number;
  position: "below" | "inside" | "above";
  values: { v: number; s: PublishedSolution }[];
}

export function stripResults(m: Measurement, refs: References, rStar: number | null): StripResult[] {
  const strips: Strip[] = [
    { label: "Orbital period", unit: "d", key: "period_days", yours: m.periodDays, digits: 6, needsErr: "period_err_days" },
    { label: "Transit depth", unit: "%", key: "depth_percent", yours: m.depth * 100, digits: 3 },
    { label: "Transit duration", unit: "h", key: "duration_hours", yours: m.durationHours, digits: 3 },
    { label: "Radius ratio Rp/R★", unit: "", key: "radius_ratio", yours: m.radiusRatio, digits: 4 },
    { label: "Planet radius", unit: "R_Jup", key: "planet_radius_jupiter", yours: rStar ? planetRadius(m.radiusRatio, rStar).jupiter : null, digits: 3 },
  ];
  const out: StripResult[] = [];
  for (const s of strips) {
    if (s.yours == null) continue;
    const all = refs.solutions.filter((x) => typeof x[s.key] === "number");
    const used = s.needsErr ? all.filter((x) => typeof x[s.needsErr!] === "number") : all;
    if (!used.length) continue;
    const values = used.map((x) => ({ v: x[s.key] as number, s: x }));
    const min = Math.min(...values.map((x) => x.v));
    const max = Math.max(...values.map((x) => x.v));
    out.push({ label: s.label, unit: s.unit, digits: s.digits, yours: s.yours, min, max, n: values.length, excluded: all.length - used.length, position: s.yours < min ? "below" : s.yours > max ? "above" : "inside", values });
  }
  return out;
}

export default function RangeStrips({ results }: { results: StripResult[] }) {
  return (
    <div className="grid gap-7">
      {results.map((r) => {
        const lo0 = Math.min(r.min, r.yours);
        const hi0 = Math.max(r.max, r.yours);
        const pad = (hi0 - lo0) * 0.12 || Math.abs(hi0) * 0.01;
        const lo = lo0 - pad;
        const hi = hi0 + pad;
        const x = (v: number) => 20 + ((v - lo) / (hi - lo)) * 560;
        const where = r.position === "inside" ? "inside the published range" : `${r.position} the published range`;
        return (
          <div key={r.label} className="print-avoid">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-display text-lg text-paper">{r.label}</span>
              <span className="num text-xs text-paper-mute">
                {r.n} published value{r.n === 1 ? "" : "s"}: {r.min.toFixed(r.digits)} – {r.max.toFixed(r.digits)} {r.unit}
              </span>
            </div>
            <svg
              viewBox="0 0 600 64"
              className="mt-1 h-auto w-full"
              role="img"
              aria-label={`${r.label}: ${r.n} published values from ${r.min.toFixed(r.digits)} to ${r.max.toFixed(r.digits)} ${r.unit}. Your value ${r.yours.toFixed(r.digits)} ${r.unit} is ${where}.`}
            >
              <line x1="20" y1="34" x2="580" y2="34" stroke="#2b3458" strokeWidth="1" />
              <rect x={x(r.min)} y="26" width={Math.max(x(r.max) - x(r.min), 2)} height="16" rx="3" fill="rgba(99,210,232,0.13)" stroke="rgba(99,210,232,0.45)" />
              {r.values.map(({ v, s }) => (
                <line key={s.id} x1={x(v)} y1={s.nasa_default_solution ? 20 : 24} x2={x(v)} y2={s.nasa_default_solution ? 48 : 44} stroke={s.nasa_default_solution ? "#f4efe4" : "#63d2e8"} strokeWidth={s.nasa_default_solution ? 2 : 1.4}>
                  <title>
                    {s.citation}: {v} {r.unit}
                  </title>
                </line>
              ))}
              <path d={`M ${x(r.yours)} 22 l -6 -10 l 12 0 z`} fill="#f3b54a" />
              <line x1={x(r.yours)} y1="22" x2={x(r.yours)} y2="46" stroke="#f3b54a" strokeWidth="2" />
              <text x={Math.min(Math.max(x(r.yours), 60), 540)} y="60" textAnchor="middle" fill="#f3b54a" fontSize="11" fontFamily="var(--font-mono)">
                yours {r.yours.toFixed(r.digits)}
              </text>
            </svg>
            {r.excluded > 0 && (
              <p className="text-xs text-paper-mute">
                {r.excluded} archive {r.excluded === 1 ? "entry is" : "entries are"} left off this line because {r.excluded === 1 ? "it quotes" : "they quote"} the value without an uncertainty (a rounded number used as an input, not a measurement).
              </p>
            )}
          </div>
        );
      })}
      <p className="text-xs text-paper-mute">
        <span className="text-cyan">│</span> one published solution · <span className="text-paper">│</span> the NASA Exoplanet Archive default · <span className="text-amber">▼</span> your value · band: full published range. Hover a tick for its source.
      </p>
    </div>
  );
}
