"use client";
/** The dips the student has marked, the gaps between them, and the period they imply. */
import { useMemo } from "react";
import { manualPeriod } from "@/lib/astronomy/measurement";
import { formatBtjdDate } from "@/lib/datasets/lightcurve";

export function manualEstimate(marks: number[]) {
  if (marks.length < 2) return null;
  try {
    return manualPeriod(marks);
  } catch {
    return null;
  }
}

export default function DipList({ marks, onChange, onFocus, showDates = true }: { marks: number[]; onChange: (m: number[]) => void; onFocus?: (t: number) => void; showDates?: boolean }) {
  const est = useMemo(() => manualEstimate(marks), [marks]);
  if (marks.length === 0) {
    return <p className="rounded-xl border border-dashed border-line px-4 py-5 text-sm text-paper-mute">No dips marked yet. Choose “Mark dips” above the chart, then click on each dip you can see. Click a marker again to remove it.</p>;
  }
  return (
    <div className="grid gap-3">
      <div className="overflow-x-auto rounded-xl border border-line-soft">
        <table className="sci">
          <caption className="sr-only">Dips you marked</caption>
          <thead>
            <tr>
              <th>#</th>
              <th className="num">Time [BTJD]</th>
              {showDates && <th>Date</th>}
              <th className="num">Gap to previous</th>
              <th className="num">Orbits apart</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {marks.map((t, i) => (
              <tr key={t}>
                <td className="num">{i + 1}</td>
                <td className="num text-paper">{t.toFixed(3)}</td>
                {showDates && <td className="num text-xs">{formatBtjdDate(t)}</td>}
                <td className="num">{i ? `${(t - marks[i - 1]).toFixed(3)} d` : "—"}</td>
                <td className="num">{i && est ? est.orbitNumbers[i] - est.orbitNumbers[i - 1] : "—"}</td>
                <td className="whitespace-nowrap text-right">
                  {onFocus && (
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => onFocus(t)}>
                      Show
                    </button>
                  )}{" "}
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => onChange(marks.filter((m) => m !== t))} aria-label={`Remove dip ${i + 1}`}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-paper-dim" aria-live="polite">
          {est ? (
            <>
              Straight line through your {est.nDips} dips: one orbit every <span className="num text-amber">{est.period.toFixed(4)} days</span>
              <span className="text-paper-mute"> (shortest gap {Math.min(...est.gaps).toFixed(3)} d taken as one orbit)</span>
            </>
          ) : (
            "Mark at least two dips to estimate the time between them."
          )}
        </p>
        <button type="button" className="btn btn-sm" onClick={() => onChange([])}>
          Clear all
        </button>
      </div>
    </div>
  );
}
