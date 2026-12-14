"use client";
import type { ReactNode } from "react";

export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format = (v) => String(v),
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-paper-dim">{label}</span>
        <span className="num text-paper">{format(value)}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} aria-valuetext={format(value)} />
      {hint && <span className="block text-xs text-paper-mute">{hint}</span>}
    </label>
  );
}

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-sm text-paper-mute">{label}</span>
      {options.map((o) => (
        <button key={o.value} type="button" className="btn btn-sm" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="group inline-flex items-center gap-2 text-sm text-paper-dim">
      <span className={`relative h-5 w-9 rounded-full border transition-colors ${checked ? "border-cyan-deep bg-cyan/25" : "border-line bg-ink-700"}`}>
        <span className={`absolute top-0.5 h-3.5 w-3.5 rounded-full transition-all ${checked ? "left-[18px] bg-cyan" : "left-0.5 bg-paper-mute"}`} />
      </span>
      {label}
    </button>
  );
}

export function Stat({ label, value, unit, sub, tone = "paper" }: { label: string; value: ReactNode; unit?: string; sub?: ReactNode; tone?: "paper" | "amber" | "cyan" | "violet" }) {
  const color = { paper: "text-paper", amber: "text-amber", cyan: "text-cyan", violet: "text-violet" }[tone];
  return (
    <div className="rounded-xl border border-line-soft bg-ink-850/70 px-4 py-3">
      <div className="eyebrow !text-[0.62rem]">{label}</div>
      <div className={`num mt-1 text-xl ${color}`}>
        {value}
        {unit && <span className="ml-1 text-sm text-paper-mute">{unit}</span>}
      </div>
      {sub && <div className="mt-0.5 text-xs text-paper-mute">{sub}</div>}
    </div>
  );
}

export function Callout({ title, children, tone = "violet" }: { title: string; children: ReactNode; tone?: "violet" | "cyan" | "amber" | "rose" }) {
  const border = { violet: "border-l-violet", cyan: "border-l-cyan", amber: "border-l-amber", rose: "border-l-rose" }[tone];
  const text = { violet: "text-violet", cyan: "text-cyan", amber: "text-amber", rose: "text-rose" }[tone];
  return (
    <aside className={`print-avoid my-7 rounded-r-xl border-l-2 ${border} bg-ink-800/60 px-5 py-4`}>
      <div className={`eyebrow ${text}`}>{title}</div>
      <div className="mt-2 text-[0.98rem] leading-relaxed text-paper-dim [&_strong]:text-paper [&>*+*]:mt-3">{children}</div>
    </aside>
  );
}

/** Collapsible data table: the accessible, text alternative to a chart. */
export function DataTable({ summary, head, rows, note }: { summary: string; head: string[]; rows: (string | number)[][]; note?: string }) {
  return (
    <details className="no-print mt-3 text-sm">
      <summary className="cursor-pointer text-paper-mute hover:text-paper">{summary}</summary>
      <div className="mt-2 max-h-72 overflow-auto rounded-lg border border-line-soft">
        <table className="sci">
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h} className="num sticky top-0 bg-ink-800">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j} className="num">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note && <p className="mt-1 text-xs text-paper-mute">{note}</p>}
    </details>
  );
}
