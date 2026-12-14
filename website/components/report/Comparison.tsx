"use client";
/** Comparison of the student's results with published solutions. Rendered only after the references are unlocked. */
import { planetRadius, type Measurement } from "@/lib/astronomy/measurement";
import { primarySolution, sameDataSolution, type PublishedSolution, type References } from "@/lib/datasets/references";
import type { Progress } from "@/lib/state/store";
import { fx, signed, signedSig } from "./shared";

interface Row {
  label: string;
  note?: string;
  unit: string;
  yours: number | null;
  key: keyof PublishedSolution;
  digits: number;
  /** show the absolute difference in this more readable unit */
  absFormat?: (d: number) => string;
}

export function comparisonRowsFor(p: Progress, m: Measurement, rStar: number | null): Row[] {
  const seconds = (d: number) => `${signedSig(d * 86400)} s`;
  const rows: Row[] = [];
  if (p.manualPeriod != null) rows.push({ label: "Period — your manual estimate", note: "from the dips you marked by hand", unit: "d", yours: p.manualPeriod, key: "period_days", digits: 4, absFormat: (d) => `${signedSig(d * 1440)} min` });
  const bls = p.bls?.peaks[0]?.period ?? (p.candidate?.source === "bls" ? p.candidate.period : null);
  if (bls != null) rows.push({ label: "Period — your BLS search", note: "strongest peak of the periodogram", unit: "d", yours: bls, key: "period_days", digits: 5, absFormat: seconds });
  rows.push({ label: "Period — your fitted value", note: "straight line through individual transits", unit: "d", yours: m.periodDays, key: "period_days", digits: 6, absFormat: seconds });
  rows.push({ label: "Transit depth", unit: "%", yours: m.depth * 100, key: "depth_percent", digits: 3 });
  rows.push({ label: "Transit duration", unit: "h", yours: m.durationHours, key: "duration_hours", digits: 3, absFormat: (d) => `${signedSig(d * 60)} min` });
  rows.push({ label: "Radius ratio Rp/R★", unit: "", yours: m.radiusRatio, key: "radius_ratio", digits: 4 });
  rows.push({ label: "Planet radius", note: rStar ? `with R★ = ${rStar} R☉` : undefined, unit: "R_Jup", yours: rStar ? planetRadius(m.radiusRatio, rStar).jupiter : null, key: "planet_radius_jupiter", digits: 3 });
  return rows;
}

function SolutionTable({ rows, sol, caption }: { rows: Row[]; sol: PublishedSolution; caption: string }) {
  const usable = rows.filter((r) => r.yours != null && typeof sol[r.key] === "number");
  const missing = rows.filter((r) => r.yours != null && typeof sol[r.key] !== "number" && !r.label.startsWith("Period —"));
  return (
    <div className="print-avoid">
      <div className="overflow-x-auto rounded-xl border border-line-soft">
        <table className="sci min-w-[36rem]">
          <caption className="border-b border-line-soft px-3 py-3 text-left text-sm text-paper-dim">
            <span className="text-paper">
              Compared with{" "}
              <a className="link" href={sol.url} target="_blank" rel="noreferrer">
                {sol.citation}
              </a>
            </span>{" "}
            — {caption}
          </caption>
          <thead>
            <tr>
              <th scope="col">Quantity</th>
              <th scope="col" className="num">
                Yours
              </th>
              <th scope="col" className="num">
                Published
              </th>
              <th scope="col" className="num">
                Difference
              </th>
              <th scope="col" className="num">
                In percent
              </th>
            </tr>
          </thead>
          <tbody>
            {usable.map((r) => {
              const ref = sol[r.key] as number;
              const d = (r.yours as number) - ref;
              const pct = (100 * d) / ref;
              return (
                <tr key={r.label}>
                  <th scope="row" className="!font-sans !text-[0.9rem] !normal-case !tracking-normal !text-paper">
                    {r.label}
                    {r.note && <span className="block text-xs font-normal text-paper-mute">{r.note}</span>}
                  </th>
                  <td className="num text-paper">
                    {fx(r.yours, r.digits)} {r.unit}
                  </td>
                  <td className="num">
                    {ref} {r.unit}
                  </td>
                  <td className="num">{r.absFormat ? r.absFormat(d) : `${signedSig(d)} ${r.unit}`}</td>
                  <td className="num">{Math.abs(pct) < 0.01 ? signed(pct, 5) : signed(pct, 2)} %</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {missing.length > 0 && (
        <p className="mt-2 text-xs text-paper-mute">
          Not compared because this publication does not report it in the archive: {missing.map((r) => r.label.toLowerCase()).join(", ")}.
        </p>
      )}
    </div>
  );
}

export default function Comparison({ p, m, refs, rStar }: { p: Progress; m: Measurement; refs: References; rStar: number | null }) {
  const rows = comparisonRowsFor(p, m, rStar);
  return (
    <div className="grid gap-6">
      <SolutionTable rows={rows} sol={primarySolution(refs)} caption={refs.primary_solution_reason} />
      <SolutionTable rows={rows} sol={sameDataSolution(refs)} caption={refs.same_data_solution_reason} />
      <p className="text-xs text-paper-mute">
        Difference = yours − published. Published values from the {refs.source.split(",")[0]} (retrieved {refs.retrieved}).
      </p>
    </div>
  );
}
