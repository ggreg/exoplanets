"use client";
/**
 * Mission Control: the whole analysis on one screen, with linked plots.
 * Guided mode walks through the steps; exploration mode exposes every setting
 * and accepts your own CSV light curve.
 */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import FoldedChart from "@/components/charts/FoldedChart";
import { DataLoading } from "@/components/lessons/Loading";
import { Segmented, Slider, Stat, Toggle } from "@/components/ui/Controls";
import { planetRadius, type Measurement } from "@/lib/astronomy/measurement";
import { CSV_SCHEMA_HELP, parseCsv, type Dataset } from "@/lib/datasets/lightcurve";
import { loadStar, type StarInfo } from "@/lib/datasets/references";
import { useCleaned, useDataset } from "@/lib/state/analysis";
import { cleanedForMeasurement, runMeasurement } from "@/lib/state/measure";
import { updateProgress, useHydrated, useProgress, type BLSSummary, type Candidate } from "@/lib/state/store";
import DipList, { manualEstimate } from "./DipList";
import LightCurveExplorer from "./LightCurveExplorer";
import PeriodSearch from "./PeriodSearch";

function Panel({ n, title, children, aside, id }: { n?: number; title: string; children: React.ReactNode; aside?: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="panel scroll-mt-20 p-4 sm:p-5" aria-label={title}>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-baseline gap-3 font-display text-xl text-paper">
          {n !== undefined && <span className="num text-sm text-amber">{String(n).padStart(2, "0")}</span>}
          {title}
        </h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

const STEPS = [
  { id: "look", label: "Inspect the light curve", hint: "Zoom, hover, switch between raw and cleaned. What stands out?", href: "#lightcurve" },
  { id: "mark", label: "Mark at least three dips", hint: "Choose “Mark dips” and click on dips. The spacing gives a first period estimate.", href: "#lightcurve" },
  { id: "search", label: "Run the BLS search", hint: "Keep the default range, press “Run BLS search” and watch the periodogram form.", href: "#search" },
  { id: "pick", label: "Choose a candidate period", hint: "Click the strongest peak. Check the folds at ½× and 2× and the odd/even tile.", href: "#search" },
  { id: "measure", label: "Measure the transit", hint: "Press “Measure” to fit the depth, duration and a refined period.", href: "#measure" },
  { id: "notes", label: "Write down what you think", hint: "Record your hypothesis and notes: they go into your report.", href: "#notes" },
  { id: "report", label: "Build your report", hint: "Open the report to review, print or export your results.", href: "#report" },
] as const;

export default function MissionControl() {
  const real = useDataset();
  const p = useProgress();
  const hydrated = useHydrated();
  const guided = hydrated ? p.guided : true;
  const [userData, setUserData] = useState<Dataset | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const data = userData ?? real.data;
  const isReal = !userData;

  // processing options (exploration mode)
  const [detrendWindow, setDetrendWindow] = useState(1);
  const [clipSigma, setClipSigma] = useState(5);
  const [secondPass, setSecondPass] = useState(true);
  const opts = useMemo(() => (guided ? { detrendWindowDays: 1, clipSigma: 5, secondPass: true } : { detrendWindowDays: detrendWindow, clipSigma, secondPass }), [guided, detrendWindow, clipSigma, secondPass]);
  const cleaned = useCleaned(data, { detrendWindowDays: opts.detrendWindowDays, clipSigma: opts.clipSigma });

  // workspace state: persisted for the real dataset, in-memory for a user file
  const [local, setLocal] = useState<{ marks: number[]; candidate: Candidate | null; measurement: Measurement | null; bls: BLSSummary | null }>({ marks: [], candidate: null, measurement: null, bls: null });
  const marks = isReal ? (hydrated ? p.markedDips : []) : local.marks;
  const candidate = isReal ? (hydrated ? p.candidate : null) : local.candidate;
  const measurement = isReal ? (hydrated ? p.measurement : null) : local.measurement;
  const bls = isReal ? (hydrated ? p.bls : null) : local.bls;
  const setMarks = (m: number[]) => (isReal ? updateProgress({ markedDips: m, manualPeriod: manualEstimate(m)?.period ?? null }) : setLocal((s) => ({ ...s, marks: m })));
  const setCandidate = (c: Candidate) => (isReal ? updateProgress({ candidate: c }) : setLocal((s) => ({ ...s, candidate: c })));
  const setBls = (b: BLSSummary) => (isReal ? updateProgress({ bls: b }) : setLocal((s) => ({ ...s, bls: b })));

  const [measureError, setMeasureError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [star, setStar] = useState<StarInfo | null>(null);
  useEffect(() => {
    loadStar().then(setStar).catch(() => setStar(null));
  }, []);
  const [userRstar, setUserRstar] = useState(1);
  const rStar = isReal ? ((hydrated ? p.stellarRadiusSolar : null) ?? star?.adopted_radius.value_solar ?? null) : userRstar;

  const doMeasure = () => {
    if (!data || !candidate) return;
    setBusy(true);
    setMeasureError(null);
    setTimeout(() => {
      try {
        const m = runMeasurement(data, candidate, opts);
        if (isReal) updateProgress({ measurement: m, processing: { detrendWindowDays: opts.detrendWindowDays, clipSigma: opts.clipSigma, secondPass: opts.secondPass } });
        else setLocal((s) => ({ ...s, measurement: m }));
      } catch (e) {
        setMeasureError((e instanceof Error ? e.message : "The measurement failed.") + " Try the strongest peak of the periodogram, or a longer detrending window.");
      }
      setBusy(false);
    }, 30);
  };

  const measured = measurement && candidate && Math.abs(measurement.periodDays / candidate.period - 1) < 0.01 ? measurement : null;
  const stale = measurement && !measured;
  const fitCleaned = useMemo(() => (data && measured ? cleanedForMeasurement(data, measured, opts) : null), [data, measured, opts]);
  const manual = manualEstimate(marks);
  const radius = measured && rStar ? planetRadius(measured.radiusRatio, rStar) : null;

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setCsvError(null);
    try {
      const d = parseCsv(await file.text(), file.name);
      setLocal({ marks: [], candidate: null, measurement: null, bls: null });
      setUserData(d);
    } catch (e) {
      setCsvError(e instanceof Error ? e.message : "That file could not be read.");
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const stepDone: Record<string, boolean> = {
    look: !!cleaned,
    mark: marks.length >= 3,
    search: !!bls,
    pick: !!candidate,
    measure: !!measured,
    notes: isReal && hydrated ? (p.notes + p.hypotheses).trim().length > 0 : false,
    report: isReal && hydrated ? !!p.completed["report-opened"] : false,
  };
  const current = STEPS.find((s) => !stepDone[s.id]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-amber">Analysis workspace</p>
          <h1 className="mt-1 font-display text-4xl font-medium tracking-tight text-paper sm:text-5xl">Mission Control</h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-paper-dim">
            <span className={`badge ${isReal ? "badge-real" : "badge-simulated"}`}>{isReal ? "Real observations" : "Your file"}</span>
            {data?.label ?? "loading…"}
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-3">
          <Segmented
            label="Mode"
            value={guided ? "guided" : "explore"}
            onChange={(v) => updateProgress({ guided: v === "guided" })}
            options={[
              { value: "guided", label: "Guided" },
              { value: "explore", label: "Exploration" },
            ]}
          />
        </div>
      </header>

      {guided && (
        <nav aria-label="Guided steps" className="panel no-print mb-6 p-4">
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
            {STEPS.map((s, i) => {
              const done = stepDone[s.id];
              const isCur = current?.id === s.id;
              return (
                <li key={s.id}>
                  <a href={s.href} aria-current={isCur ? "step" : undefined} className={`flex h-full items-start gap-2 rounded-lg border px-3 py-2 text-[0.82rem] leading-snug transition-colors ${isCur ? "border-amber-deep bg-amber/10 text-paper" : done ? "border-line-soft text-paper-dim" : "border-line-soft text-paper-mute"}`}>
                    <span className={`num mt-px grid h-5 w-5 shrink-0 place-items-center rounded-full text-[0.65rem] ${done ? "bg-cyan/20 text-cyan" : isCur ? "bg-amber text-ink-900" : "bg-ink-600 text-paper-mute"}`}>{done ? "✓" : i + 1}</span>
                    <span>
                      {s.label}
                      <span className="sr-only">{done ? " (done)" : isCur ? " (current step)" : ""}</span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-sm text-paper-dim" aria-live="polite">
            {current ? (
              <>
                <span className="text-amber">Next:</span> {current.hint}
              </>
            ) : (
              "All steps done. Switch to Exploration mode to test how your choices change the answer."
            )}
          </p>
        </nav>
      )}

      {!guided && (
        <section className="panel no-print mb-6 grid gap-4 p-4 md:grid-cols-[1fr_1fr_auto]" aria-label="Processing and data options">
          <div className="grid gap-3">
            <p className="eyebrow">Cleaning (recomputed live)</p>
            <Slider label="Detrending window" value={detrendWindow} min={0.25} max={3} step={0.05} onChange={setDetrendWindow} format={(v) => `${v.toFixed(2)} d`} hint="Running-median length. Much longer than a transit, or the dips get erased." />
            <Slider label="Outlier threshold" value={clipSigma} min={3} max={10} step={0.5} onChange={setClipSigma} format={(v) => `${v.toFixed(1)} σ`} hint="Compared with the median of neighbours within ±18 min." />
          </div>
          <div className="grid content-start gap-3">
            <p className="eyebrow">Measurement</p>
            <Toggle label="Second pass: re-detrend with my transits masked" checked={secondPass} onChange={setSecondPass} />
            <p className="text-xs leading-relaxed text-paper-mute">
              Fixed in every mode: quality-flagged cadences are dropped; flux is divided by its median; the transit model is a trapezoid. Recomputed when you change a setting: cleaning, the BLS search (when you press Run) and the measurement (when you
              press Measure).
            </p>
          </div>
          <div className="grid content-start gap-2">
            <p className="eyebrow">Data</p>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" id="csv-file" onChange={(e) => onFile(e.target.files?.[0])} />
            <label htmlFor="csv-file" className="btn btn-sm cursor-pointer">
              Load my own CSV…
            </label>
            {userData && (
              <button type="button" className="btn btn-sm" onClick={() => setUserData(null)}>
                Back to WASP-18
              </button>
            )}
            <p className="max-w-[16rem] text-xs leading-relaxed text-paper-mute">{CSV_SCHEMA_HELP} The file stays in your browser.</p>
            {csvError && (
              <p role="alert" className="max-w-[16rem] text-xs text-rose">
                {csvError}
              </p>
            )}
          </div>
        </section>
      )}

      {!isReal && (
        <p className="mb-6 rounded-xl border border-amber-deep/60 bg-amber/10 px-4 py-3 text-sm text-paper-dim">
          You are analysing <strong className="text-paper">{userData?.label}</strong>. Results for your own file are not saved and do not appear in the WASP-18 research report.
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="grid min-w-0 gap-6">
          <Panel n={1} title="Light curve" id="lightcurve" aside={candidate && <span className="text-xs text-paper-mute">amber bands: predicted transits for the selected period</span>}>
            {data && cleaned ? (
              <>
                <LightCurveExplorer
                  key={data.label}
                  data={data}
                  cleaned={cleaned}
                  marks={marks}
                  onMarksChange={setMarks}
                  ephemeris={measured ? { period: measured.periodDays, t0: measured.t0Btjd, duration: measured.durationHours / 24 } : candidate ? { period: candidate.period, t0: candidate.transitTime, duration: candidate.duration } : null}
                  defaultVersion="flat"
                  height={330}
                  showStats={!guided}
                />
                <details className="mt-4" open={marks.length > 0 && marks.length < 8}>
                  <summary className="cursor-pointer text-sm text-paper-dim hover:text-paper">
                    Candidate-transit markers <span className="num text-paper-mute">({marks.length})</span>
                    {manual && <span className="num ml-2 text-amber">→ manual period {manual.period.toFixed(4)} d</span>}
                  </summary>
                  <div className="mt-3">
                    <DipList marks={marks} onChange={setMarks} showDates={isReal} />
                  </div>
                </details>
              </>
            ) : (
              <DataLoading error={real.error} height={330} />
            )}
          </Panel>

          <Panel n={2} title="Period search" id="search">
            {cleaned ? (
              <PeriodSearch key={data?.label} cleaned={cleaned} candidate={candidate} onCandidate={setCandidate} onSearched={setBls} manualPeriod={manual?.period ?? null} advanced={!guided} showAliases foldHeight={280} />
            ) : (
              <DataLoading error={real.error} height={280} />
            )}
          </Panel>
        </div>

        <aside className="grid content-start gap-6">
          <Panel n={3} title="Measurements" id="measure">
            {!candidate ? (
              <p className="text-sm text-paper-mute">Select a candidate period in the periodogram first. Measurements appear here.</p>
            ) : (
              <div className="grid gap-3">
                <button type="button" className="btn btn-primary" onClick={doMeasure} disabled={busy || !data}>
                  {busy ? "Measuring…" : measured ? "Measure again" : `Measure at ${candidate.period.toFixed(4)} d`}
                </button>
                {stale && <p className="text-xs text-amber">The values below belong to a different period. Press Measure to update them.</p>}
                {measureError && (
                  <p role="alert" className="rounded-lg border border-rose/50 bg-rose/10 px-3 py-2 text-xs leading-relaxed text-paper">
                    {measureError}
                  </p>
                )}
                {measured && (
                  <>
                    {fitCleaned && <FoldedChart time={fitCleaned.time} flux={fitCleaned.flux} period={measured.periodDays} t0={measured.t0Btjd} windowHours={3.5} fit={measured.fit} height={210} ariaLabel="Folded transit with the fitted trapezoid model." />}
                    <div className="grid grid-cols-2 gap-2" aria-live="polite">
                      <Stat label="Period" value={measured.periodDays.toFixed(6)} unit="d" sub={`± ${measured.periodErrDays.toFixed(6)}`} tone="amber" />
                      <Stat label="Transits used" value={measured.nTransits} sub={`timing scatter ${(measured.timingScatterMinutes * 60).toFixed(0)} s`} />
                      <Stat label="Depth" value={(measured.depth * 100).toFixed(3)} unit="%" sub={`± ${(measured.depthPerTransitErr * 100).toFixed(3)} (transit-to-transit)`} tone="cyan" />
                      <Stat label="Duration" value={measured.durationHours.toFixed(3)} unit="h" sub={`ingress ${(measured.ingressHours * 60).toFixed(0)} min`} />
                      <Stat label="Radius ratio Rp/R★" value={measured.radiusRatio.toFixed(4)} sub="√depth, uniform disk" tone="violet" />
                      <Stat label="Signal-to-noise" value={measured.transitSnr.toFixed(0)} sub={`${measured.pointScatterPpm.toFixed(0)} ppm per point`} />
                    </div>
                    <div className="rounded-xl border border-line-soft bg-ink-850/70 p-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="eyebrow !text-[0.62rem]">Planet radius</span>
                        <span className="text-xs text-paper-mute">needs the star’s radius</span>
                      </div>
                      {isReal ? (
                        <p className="mt-1 text-xs leading-relaxed text-paper-mute">
                          R★ = <span className="num text-paper">{rStar ?? "…"}</span> R☉ {star && p.stellarRadiusSolar == null ? `(${star.adopted_radius.citation})` : "(your choice in Chapter 5)"}
                        </p>
                      ) : (
                        <label className="mt-1 flex items-center gap-2 text-xs text-paper-mute">
                          R★ [R☉]
                          <input type="number" className="field num !w-24 !py-1" min={0.1} max={20} step={0.01} value={userRstar} onChange={(e) => setUserRstar(parseFloat(e.target.value) || 1)} />
                        </label>
                      )}
                      {radius && (
                        <p className="num mt-2 text-lg text-paper">
                          {radius.jupiter.toFixed(2)} <span className="text-sm text-paper-mute">R_Jup</span> · {radius.earth.toFixed(1)} <span className="text-sm text-paper-mute">R_Earth</span>
                        </p>
                      )}
                    </div>
                    {isReal && (
                      <Link href="/chapter/5/" className="link text-sm">
                        What do these numbers mean? → Chapter 5
                      </Link>
                    )}
                  </>
                )}
              </div>
            )}
          </Panel>

          {isReal && (
            <>
              <Panel n={4} title="Hypotheses & notes" id="notes">
                <label className="block text-sm text-paper-dim" htmlFor="mc-hyp">
                  Hypotheses and predictions
                </label>
                <textarea id="mc-hyp" className="field mt-1.5 resize-y text-sm leading-relaxed" rows={3} placeholder="What do you expect to find, and what would prove you wrong?" value={hydrated ? p.hypotheses : ""} onChange={(e) => updateProgress({ hypotheses: e.target.value })} />
                <label className="mt-3 block text-sm text-paper-dim" htmlFor="mc-notes">
                  Scientific notes
                </label>
                <textarea id="mc-notes" className="field mt-1.5 resize-y text-sm leading-relaxed" rows={5} placeholder="What you tried, what surprised you, what you are unsure about…" value={hydrated ? p.notes : ""} onChange={(e) => updateProgress({ notes: e.target.value })} />
                <p className="mt-1.5 text-xs text-paper-mute">Saved on this device. Included in your report.</p>
              </Panel>

              <Panel n={5} title="Report builder" id="report">
                <ul className="grid gap-1.5 text-sm">
                  {[
                    ["Dips marked by hand", marks.length >= 2],
                    ["BLS search recorded", !!bls],
                    ["Transit measured", !!measured],
                    ["Notes or hypotheses written", (p.notes + p.hypotheses).trim().length > 0],
                    ["Compared with published values (Chapter 6)", hydrated && p.referencesUnlocked],
                  ].map(([label, ok]) => (
                    <li key={label as string} className="flex items-center gap-2">
                      <span className={`num grid h-4 w-4 place-items-center rounded-full text-[0.6rem] ${ok ? "bg-cyan/20 text-cyan" : "bg-ink-600 text-paper-mute"}`}>{ok ? "✓" : ""}</span>
                      <span className={ok ? "text-paper-dim" : "text-paper-mute"}>{label}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href="/report/" className={`btn ${measured ? "btn-primary" : ""}`} onClick={() => updateProgress((s) => ({ completed: { ...s.completed, "report-opened": true } }))}>
                    Open research report
                  </Link>
                  {!p.referencesUnlocked && measured && (
                    <Link href="/chapter/6/" className="btn">
                      Verify in Chapter 6
                    </Link>
                  )}
                </div>
                <p className="mt-2 text-xs text-paper-mute">The report page exports a PDF and a machine-readable JSON file.</p>
              </Panel>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
