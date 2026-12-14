"use client";
/**
 * Period search: BLS controls, the periodogram (drawn live while the search runs),
 * the table of competing peaks, and the linked phase-folded view.
 */
import { useEffect, useMemo, useState } from "react";
import FoldedChart from "@/components/charts/FoldedChart";
import Periodogram from "@/components/charts/Periodogram";
import { Segmented, Slider, Stat } from "@/components/ui/Controls";
import { allowedDurations, DEFAULT_DURATIONS_HOURS, defaultMaxPeriod, frequencyGrid, oddEvenDepths, type BLSPeak } from "@/lib/astronomy/bls";
import type { CleanResult } from "@/lib/astronomy/processing";
import { useBLS } from "@/lib/state/analysis";
import type { BLSSummary, Candidate } from "@/lib/state/store";

export interface PeriodSearchProps {
  cleaned: CleanResult;
  candidate: Candidate | null;
  onCandidate: (c: Candidate) => void;
  onSearched?: (summary: BLSSummary) => void;
  manualPeriod?: number | null;
  /** show advanced options (full-resolution search, durations) */
  advanced?: boolean;
  /** show the alias comparison (½P, P, 2P) under the folded view */
  showAliases?: boolean;
  foldHeight?: number;
}

const RES = [
  { value: "1", label: "Coarse" },
  { value: "2", label: "Medium" },
  { value: "5", label: "Fine" },
];

export default function PeriodSearch({ cleaned, candidate, onCandidate, onSearched, manualPeriod, advanced = false, showAliases = true, foldHeight = 300 }: PeriodSearchProps) {
  const span = cleaned.time[cleaned.time.length - 1] - cleaned.time[0];
  const maxAllowed = Math.max(1, Math.floor(span / 2));
  const [minP, setMinP] = useState(0.5);
  const [maxP, setMaxP] = useState(() => Math.round(defaultMaxPeriod(cleaned.time) * 10) / 10);
  const [res, setRes] = useState("2");
  const [bin, setBin] = useState("10");
  const [zoom, setZoom] = useState<"transit" | "orbit">("transit");
  const { run, start, peaks } = useBLS();

  const durations = allowedDurations(DEFAULT_DURATIONS_HOURS, minP);
  const nPeriods = useMemo(
    () => (durations.length && minP < maxP ? frequencyGrid(cleaned.time, minP, maxP, Math.min(...durations) / 24, Number(res)).length : 0),
    [cleaned.time, minP, maxP, res, durations],
  );

  const go = () => start(cleaned, { minPeriod: minP, maxPeriod: maxP, durationsHours: DEFAULT_DURATIONS_HOURS, oversample: Number(res) }, Number(bin));

  // when a search finishes: record it and select the strongest peak if nothing is selected in range
  useEffect(() => {
    if (run.status !== "done" || !run.result || !peaks.length) return;
    const s = run.result.settings;
    onSearched?.({
      minPeriod: s.minPeriod,
      maxPeriod: s.maxPeriod,
      durationsHours: s.durationsHours,
      oversample: s.oversample,
      nPeriods: s.nPeriods,
      nPoints: s.nPoints,
      binMinutes: run.binMinutes,
      algorithm: s.algorithm,
      peaks,
      ranAt: new Date().toISOString(),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.status, run.result]);

  const range: [number, number] = run.result ? [run.result.settings.minPeriod, run.result.settings.maxPeriod] : [minP, maxP];

  const pick = (p: number, pk?: BLSPeak) => {
    let tt = pk?.transitTime;
    let dur = pk?.duration;
    if ((tt === undefined || dur === undefined) && run.result) {
      // nearest trial period in the grid
      const per = run.result.period;
      let lo = 0;
      let hi = per.length - 1;
      while (lo < hi) {
        const m = (lo + hi) >>> 1;
        if (per[m] < p) lo = m + 1;
        else hi = m;
      }
      const i = lo > 0 && Math.abs(per[lo - 1] - p) < Math.abs(per[lo] - p) ? lo - 1 : lo;
      tt = run.result.transitTime[i];
      dur = run.result.duration[i];
      p = per[i];
    }
    if (tt === undefined || dur === undefined) return;
    onCandidate({ period: p, transitTime: tt, duration: dur || 2 / 24, source: "bls" });
  };

  const oddEven = useMemo(() => (candidate ? oddEvenDepths(cleaned.time, cleaned.flux, candidate.period, candidate.transitTime, candidate.duration) : null), [candidate, cleaned]);
  const selPeak = candidate ? peaks.find((p) => Math.abs(p.period / candidate.period - 1) < 1e-6) : undefined;
  const markers = manualPeriod && manualPeriod >= range[0] && manualPeriod <= range[1] ? [{ period: manualPeriod, label: "your manual estimate" }] : [];

  return (
    <div className="grid gap-5">
      <div className="no-print grid gap-4 rounded-xl border border-line-soft bg-ink-850/60 p-4 sm:grid-cols-2">
        <Slider label="Shortest period to try" value={minP} min={0.3} max={5} step={0.1} onChange={(v) => setMinP(Math.min(v, maxP - 0.5))} format={(v) => `${v.toFixed(1)} d`} hint="Below ~0.5 d a planet would orbit almost inside a Sun-like star." />
        <Slider label="Longest period to try" value={maxP} min={1} max={maxAllowed} step={0.1} onChange={(v) => setMaxP(Math.max(v, minP + 0.5))} format={(v) => `${v.toFixed(1)} d`} hint={`Data span ${span.toFixed(1)} d. Span ÷ 3 ≈ ${(span / 3).toFixed(1)} d guarantees about three transits.`} />
        <div className="grid gap-2">
          <Segmented label="Resolution" value={res} onChange={setRes} options={RES} />
          {advanced && (
            <Segmented
              label="Search on"
              value={bin}
              onChange={setBin}
              options={[
                { value: "10", label: "10-min averages" },
                { value: "0", label: "every 2-min point" },
              ]}
            />
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs leading-relaxed text-paper-mute">
            <span className="num text-paper">{nPeriods.toLocaleString("en")}</span> trial periods × durations of <span className="num text-paper">{durations.join(", ") || "—"}</span> h
          </p>
          <button type="button" className="btn btn-primary" onClick={go} disabled={run.status === "running" || nPeriods === 0}>
            {run.status === "running" ? `Searching… ${Math.round(run.progress * 100)}%` : run.status === "done" ? "Run search again" : "Run BLS search"}
          </button>
        </div>
      </div>

      {run.status === "error" && (
        <p role="alert" className="rounded-lg border border-rose/50 bg-rose/10 px-4 py-3 text-sm text-paper">
          The search stopped: {run.error}
        </p>
      )}

      <div>
        <Periodogram
          period={run.result?.period}
          power={run.result?.power}
          partial={run.partial}
          range={range}
          peaks={peaks}
          selected={candidate?.period ?? null}
          onSelect={(p) => pick(p)}
          markers={markers}
          ariaLabel={
            run.result
              ? `BLS periodogram from ${range[0]} to ${range[1].toFixed(1)} days. Strongest peak at ${peaks[0]?.period.toFixed(4)} days. The table below lists all peaks.`
              : "BLS periodogram. Empty until a search is run."
          }
        />
        <div className="mt-1.5 flex flex-wrap justify-between gap-2 text-xs text-paper-mute" aria-live="polite">
          <span>
            {run.status === "idle" && "Press “Run BLS search”. The periodogram is computed in your browser from the real light curve."}
            {run.status === "running" && "Computing — long periods first. Watch the peaks appear."}
            {run.status === "done" && run.result && `Done in ${run.seconds?.toFixed(1)} s · ${run.result.settings.nPeriods.toLocaleString("en")} periods · ${run.result.settings.nPoints.toLocaleString("en")} points${run.binMinutes ? ` (${run.binMinutes}-min averages)` : ""}. Click a peak to fold the data at that period.`}
          </span>
          {run.status === "done" && <span>Numbers on the curve = peak rank</span>}
        </div>
      </div>

      {peaks.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line-soft">
          <table className="sci">
            <caption className="sr-only">Strongest periodogram peaks</caption>
            <thead>
              <tr>
                <th>#</th>
                <th className="num">Period [d]</th>
                <th className="num">Significance (SDE)</th>
                <th className="num">Box depth</th>
                <th>Relation to #1</th>
                <th>
                  <span className="sr-only">Select</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {peaks.map((pk) => {
                const sel = candidate && Math.abs(pk.period / candidate.period - 1) < 1e-6;
                return (
                  <tr key={pk.rank} className={sel ? "bg-amber/[0.07]" : ""}>
                    <td className="num">{pk.rank}</td>
                    <td className="num text-paper">{pk.period.toFixed(5)}</td>
                    <td className="num">{pk.sde.toFixed(1)} σ</td>
                    <td className="num">{(pk.depth * 100).toFixed(3)} %</td>
                    <td>{pk.relation === "same signal" ? "strongest" : pk.relation === "unrelated" ? "no simple ratio" : `${pk.relation} the strongest period`}</td>
                    <td className="text-right">
                      <button type="button" className="btn btn-sm" aria-pressed={!!sel} onClick={() => pick(pk.period, pk)}>
                        {sel ? "Folded" : "Fold"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {candidate && (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-paper-dim">
              Folded at <span className="num text-amber">{candidate.period.toFixed(5)} d</span>
              {selPeak ? ` (peak #${selPeak.rank})` : candidate.source === "manual" ? " (your manual estimate)" : ""}
            </p>
            <Segmented
              label="View"
              value={zoom}
              onChange={setZoom}
              options={[
                { value: "transit", label: "±5 hours" },
                { value: "orbit", label: "Whole orbit" },
              ]}
            />
          </div>
          <FoldedChart
            time={cleaned.time}
            flux={cleaned.flux}
            period={candidate.period}
            t0={candidate.transitTime}
            windowHours={zoom === "transit" ? 5 : null}
            height={foldHeight}
            ariaLabel={`All ${cleaned.time.length} measurements folded at a period of ${candidate.period.toFixed(5)} days, centred on the dip.`}
          />
          {oddEven && Number.isFinite(oddEven.differenceSigma) && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Stat label="Odd transits" value={(oddEven.odd.depth * 100).toFixed(3)} unit="%" sub={`± ${(oddEven.odd.err * 100).toFixed(3)}`} />
              <Stat label="Even transits" value={(oddEven.even.depth * 100).toFixed(3)} unit="%" sub={`± ${(oddEven.even.err * 100).toFixed(3)}`} />
              <Stat
                label="Odd vs even"
                value={oddEven.differenceSigma.toFixed(1)}
                unit="σ apart"
                tone={oddEven.differenceSigma < 3 ? "cyan" : "amber"}
                sub={oddEven.differenceSigma < 3 ? "consistent: same depth" : "different! true period may be 2×"}
              />
            </div>
          )}
          {showAliases && (
            <div>
              <p className="mb-2 mt-3 text-sm text-paper-dim">
                The same data folded at half, exactly, and double this period. Colours separate <span className="text-cyan">odd</span> and <span className="text-rose">even</span> orbits.
              </p>
              <div className="grid gap-3 md:grid-cols-3">
                {[0.5, 1, 2].map((k) => (
                  <div key={k}>
                    <p className="num mb-1 text-xs text-paper-mute">
                      {k === 0.5 ? "½ ×" : k === 1 ? "1 ×" : "2 ×"} → {(candidate.period * k).toFixed(4)} d
                    </p>
                    <FoldedChart
                      time={cleaned.time}
                      flux={cleaned.flux}
                      period={candidate.period * k}
                      t0={candidate.transitTime}
                      windowHours={null}
                      showBins={false}
                      colorByParity={k === 1}
                      height={190}
                      ariaLabel={`Data folded at ${k} times the selected period.`}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
