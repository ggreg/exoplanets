"use client";
/**
 * The personalised Research Report. Every number is read from the student's stored
 * results; if there are none, the page says so instead of showing placeholders.
 */
import Link from "next/link";
import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import FoldedChart from "@/components/charts/FoldedChart";
import LightCurveChart from "@/components/charts/LightCurveChart";
import { planetRadius, type Measurement } from "@/lib/astronomy/measurement";
import type { Dataset } from "@/lib/datasets/lightcurve";
import type { Provenance, References, StarInfo } from "@/lib/datasets/references";
import { buildReport, DEFAULT_LIMITATIONS, DEFAULT_QUESTIONS, linesToList, listToLines } from "@/lib/report";
import { useDataset } from "@/lib/state/analysis";
import { cleanedForMeasurement } from "@/lib/state/measure";
import { download, exportProgress, importProgress, resetProgress, setAnswer, updateProgress, useHydrated, useProgress, type Progress } from "@/lib/state/store";
import Comparison from "./Comparison";
import { chosenStellarRadius, fx, MeasurementGate, useProvenance, useReferences, useStar } from "./shared";

function H({ n, children }: { n: number; children: ReactNode }) {
  return (
    <h2 className="mt-12 flex items-baseline gap-3 border-b border-line pb-2 font-display text-2xl font-medium text-paper">
      <span className="num text-sm text-amber">{n}</span>
      {children}
    </h2>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9.5rem_minmax(0,1fr)] gap-3 border-b border-line-soft py-2 text-[0.93rem] sm:grid-cols-[13rem_minmax(0,1fr)]">
      <dt className="text-paper-mute">{label}</dt>
      <dd className="text-paper [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function EditableList({ id, title, defaults, help }: { id: string; title: string; defaults: string[]; help: string }) {
  const p = useProgress();
  const hydrated = useHydrated();
  const stored = hydrated ? p.answers[id] : undefined;
  const value = stored ?? listToLines(defaults);
  const fid = useId();
  const items = linesToList(stored, defaults);
  return (
    <div className="print-avoid">
      <label htmlFor={fid} className="no-print mb-1.5 block text-sm text-paper-mute">
        {help}
      </label>
      <textarea id={fid} className="field no-print resize-y text-[0.93rem] leading-relaxed" rows={Math.max(5, items.length + 2)} value={value} onChange={(e) => setAnswer(id, e.target.value)} aria-label={title} />
      <div className="no-print mt-1.5 flex justify-end">
        <button type="button" className="btn btn-sm btn-ghost" disabled={stored === undefined} onClick={() => updateProgress((pp) => ({ answers: Object.fromEntries(Object.entries(pp.answers).filter(([k]) => k !== id)) }))}>
          Restore the suggested list
        </button>
      </div>
      {/* print version */}
      <ol className="hidden list-decimal space-y-1.5 pl-5 text-[0.93rem] leading-relaxed print:block">
        {items.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ol>
    </div>
  );
}

function TextField({ label, value, onChange, placeholder, rows = 3 }: { label: string; value: string; onChange: (v: string) => void; placeholder: string; rows?: number }) {
  const fid = useId();
  return (
    <div className="print-avoid">
      <label htmlFor={fid} className="mb-1.5 block text-sm text-paper-mute">
        {label}
      </label>
      <textarea id={fid} className="field no-print resize-y text-[0.93rem] leading-relaxed" rows={rows} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
      <p className="hidden whitespace-pre-wrap text-[0.93rem] leading-relaxed print:block">{value || "—"}</p>
    </div>
  );
}

function Toolbar({ p, canExport, onJson }: { p: Progress; canExport: boolean; onJson: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const stamp = new Date().toISOString().slice(0, 10);
  return (
    <div className="no-print panel sticky top-16 z-20 !bg-ink-800/95 p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary" disabled={!canExport} onClick={() => window.print()}>
          Save as PDF
        </button>
        <button type="button" className="btn" disabled={!canExport} onClick={onJson}>
          Download JSON report
        </button>
        <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            download(`exoplanet-detective-progress-${stamp}.json`, exportProgress());
            setMsg({ ok: true, text: "Progress file downloaded. Keep it to continue on another device." });
          }}
        >
          Export progress
        </button>
        <button type="button" className="btn btn-sm" onClick={() => file.current?.click()}>
          Import progress
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          aria-label="Choose a progress file to import"
          tabIndex={-1}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              importProgress(await f.text());
              setMsg({ ok: true, text: `Imported “${f.name}”. Your notes and results have been replaced with the ones in that file.` });
            } catch (err) {
              setMsg({ ok: false, text: `${err instanceof Error ? err.message : "That file could not be read."} Nothing was changed.` });
            }
          }}
        />
        {confirmReset ? (
          <span className="ml-auto flex flex-wrap items-center gap-2 text-sm text-paper-dim">
            Erase all notes and results on this device?
            <button
              type="button"
              className="btn btn-sm !border-rose/60 !text-rose"
              onClick={() => {
                resetProgress();
                setConfirmReset(false);
                setMsg({ ok: true, text: "Everything was reset." });
              }}
            >
              Yes, erase
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </span>
        ) : (
          <button type="button" className="btn btn-sm btn-ghost ml-auto" onClick={() => setConfirmReset(true)}>
            Reset
          </button>
        )}
      </div>
      {!canExport && <p className="mt-2 text-xs text-paper-mute">PDF and JSON export unlock once you have measured a transit — a report needs results.</p>}
      {canExport && <p className="mt-2 text-xs text-paper-mute">“Save as PDF” opens your browser’s print dialog: choose “Save as PDF” as the destination{p.name ? "" : " — and add your name below first"}.</p>}
      {msg && (
        <p role="status" className={`mt-2 text-sm ${msg.ok ? "text-cyan" : "text-rose"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}

function Body({ p, m, data, star, refs, refsError, prov }: { p: Progress; m: Measurement; data: Dataset; star: StarInfo | null; refs: References | null; refsError: string | null; prov: Provenance | null }) {
  const meta = data.meta;
  const cleaned = useMemo(() => cleanedForMeasurement(data, m, p.processing ?? {}), [data, m, p.processing]);
  const rs = chosenStellarRadius(p, star);
  const radius = rs ? planetRadius(m.radiusRatio, rs.value) : null;
  const proc = p.processing ?? { detrendWindowDays: 1, clipSigma: 5, secondPass: true };
  const removed = cleaned.log.find((l) => l.step === "outlier rejection")?.nRemoved;
  const kept = cleaned.time.length;
  const answered = Object.entries(p.answers).filter(([k, v]) => v && v !== "1" && !k.startsWith("report-") && !k.startsWith("ch7-can-"));
  return (
    <>
      <H n={1}>Target and observations</H>
      <dl className="mt-3">
        <Fact label="Target">
          {star?.star ?? "WASP-18"} <span className="text-paper-mute">(TIC {String(meta.tic_id ?? "")})</span>
          {meta.ra_deg != null && meta.dec_deg != null && (
            <span className="num text-paper-mute">
              {" "}
              · RA {meta.ra_deg.toFixed(4)}°, Dec {meta.dec_deg.toFixed(4)}°
            </span>
          )}
        </Fact>
        <Fact label="Telescope">NASA’s Transiting Exoplanet Survey Satellite (TESS){meta.sector != null && ` · Sector ${meta.sector}, camera ${meta.camera}, CCD ${meta.ccd}`}</Fact>
        <Fact label="Observation dates">
          <span className="num">
            {meta.date_obs_start?.slice(0, 16).replace("T", " ")} → {meta.date_obs_end?.slice(0, 16).replace("T", " ")} UTC
          </span>{" "}
          <span className="text-paper-mute">
            ({(data.time[data.time.length - 1] - data.time[0]).toFixed(1)} days, one measurement every {meta.exposure_seconds ?? "—"} s)
          </span>
        </Fact>
        <Fact label="Data product">
          <span className="num text-[0.85rem]">{meta.filename}</span>
          <span className="block text-paper-mute">
            {meta.flux_column} light curve by the {meta.author} pipeline ({meta.pipeline}
            {meta.pipeline_version ? `, ${meta.pipeline_version}` : ""})
          </span>
        </Fact>
        <Fact label="Data source">
          MAST archive, Space Telescope Science Institute
          {data.archive?.download_url && (
            <>
              {" · "}
              <a className="link no-print" href={data.archive.download_url} target="_blank" rel="noreferrer">
                archive file
              </a>
            </>
          )}
          <span className="block text-paper-mute">
            Analysed from the copy bundled with Exoplanet Detective
            {prov?.files?.offline_csv?.sha256 ? `, verified against the archive file (SHA-256 ${prov.files.offline_csv.sha256.slice(0, 12)}…)` : ""}. Real observations; no simulated data.
          </span>
        </Fact>
      </dl>

      <H n={2}>Processing choices</H>
      <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-[0.95rem] leading-relaxed text-paper-dim">
        <li>
          Removed cadences with no flux value or any pipeline quality flag ({data.time.length.toLocaleString()} cadences in the file).
        </li>
        <li>Normalised by the median brightness.</li>
        <li>
          Rejected isolated outliers more than <span className="num">{proc.clipSigma}σ</span> from the median of their neighbours within ±18 minutes{removed != null ? ` (${removed} points)` : ""}; <span className="num">{kept.toLocaleString()}</span> measurements remain.
        </li>
        <li>
          Divided by a running-median trend with a <span className="num">{proc.detrendWindowDays}</span>-day window
          {proc.secondPass ? ", rebuilt in a second pass with my own detected transits masked" : ""}.
        </li>
        {p.bls && (
          <li>
            Period search: Box Least Squares over <span className="num">{p.bls.nPeriods.toLocaleString()}</span> trial periods from <span className="num">{p.bls.minPeriod}</span> to <span className="num">{p.bls.maxPeriod.toFixed(2)}</span> days, trial durations{" "}
            <span className="num">{p.bls.durationsHours.join(", ")}</span> h{p.bls.binMinutes > 0 ? `, on ${p.bls.binMinutes}-minute averages` : ", on all 2-minute measurements"}. No published period was used.
          </li>
        )}
        <li>Transit model: symmetric trapezoid (no limb darkening), fitted by least squares; period from a straight-line fit to individual transit times.</li>
      </ol>

      <H n={3}>Results</H>
      <div className="mt-4 overflow-x-auto">
        <table className="sci">
          <thead>
            <tr>
              <th>Quantity</th>
              <th className="num">Value</th>
              <th>How it was obtained</th>
            </tr>
          </thead>
          <tbody>
            {p.manualPeriod != null && (
              <tr>
                <td>Period, manual estimate</td>
                <td className="num text-paper">{p.manualPeriod.toFixed(4)} d</td>
                <td>from {p.markedDips.length} dips marked by hand</td>
              </tr>
            )}
            {p.candidate && (
              <tr>
                <td>Period, {p.candidate.source === "bls" ? "BLS search" : "starting candidate"}</td>
                <td className="num text-paper">{p.candidate.period.toFixed(5)} d</td>
                <td>{p.candidate.source === "bls" ? "selected peak of the periodogram" : "manual candidate"}</td>
              </tr>
            )}
            <tr>
              <td>
                <strong className="text-paper">Orbital period</strong>
              </td>
              <td className="num text-paper">
                {m.periodDays.toFixed(6)} ± {m.periodErrDays.toFixed(6)} d
              </td>
              <td>straight line through {m.nTransits} individual transit times</td>
            </tr>
            <tr>
              <td>Mid-transit time T₀</td>
              <td className="num text-paper">BTJD {m.t0Btjd.toFixed(5)}</td>
              <td>BJD(TDB) − 2457000</td>
            </tr>
            <tr>
              <td>
                <strong className="text-paper">Transit depth</strong>
              </td>
              <td className="num text-paper">
                {(m.depth * 100).toFixed(3)} ± {(m.depthPerTransitErr * 100).toFixed(3)} %
              </td>
              <td>trapezoid fit; ± from transit-to-transit scatter (centre of transit: {(m.boxDepth * 100).toFixed(3)} %)</td>
            </tr>
            <tr>
              <td>
                <strong className="text-paper">Transit duration T₁₄</strong>
              </td>
              <td className="num text-paper">
                {m.durationHours.toFixed(3)} ± {m.durationFormalErrHours.toFixed(3)} h
              </td>
              <td>trapezoid fit, formal error; ingress {(m.ingressHours * 60).toFixed(0)} min</td>
            </tr>
            <tr>
              <td>
                <strong className="text-paper">Radius ratio Rp/R★</strong>
              </td>
              <td className="num text-paper">
                {m.radiusRatio.toFixed(4)} ± {m.radiusRatioErr.toFixed(4)}
              </td>
              <td>√depth; statistical error only</td>
            </tr>
            <tr>
              <td>
                <strong className="text-paper">Planet radius</strong>
              </td>
              <td className="num text-paper">
                {radius ? (
                  <>
                    {radius.jupiter.toFixed(3)} R_Jup
                    <span className="block text-paper-mute">
                      = {radius.earth.toFixed(1)} R⊕ = {Math.round(radius.km).toLocaleString()} km
                    </span>
                  </>
                ) : (
                  "—"
                )}
              </td>
              <td>
                {rs ? (
                  <>
                    with stellar radius {rs.value}
                    {rs.err != null ? ` ± ${fx(rs.err, 3)}` : ""} R☉ ({rs.citation}){rs.err != null && radius ? `; the stellar radius alone adds ± ${fx((radius.jupiter * rs.err) / rs.value, 2)} R_Jup` : ""}
                  </>
                ) : (
                  "stellar radius not loaded"
                )}
              </td>
            </tr>
            <tr>
              <td>Detection strength</td>
              <td className="num text-paper">S/N ≈ {m.transitSnr.toFixed(0)}</td>
              <td>
                {m.nPointsInTransit.toLocaleString()} in-transit points, scatter {m.pointScatterPpm.toFixed(0)} ppm per point; timing scatter {(m.timingScatterMinutes * 60).toFixed(0)} s
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <H n={4}>Figures</H>
      <figure className="print-avoid mt-5">
        <LightCurveChart
          series={{ time: cleaned.time, flux: cleaned.flux }}
          ephemeris={{ period: m.periodDays, t0: m.t0Btjd, duration: m.durationHours / 24 }}
          yLabel="Relative flux"
          height={300}
          ariaLabel={`Cleaned TESS light curve of the target with ${m.nTransits} predicted transits shaded, period ${m.periodDays.toFixed(4)} days.`}
        />
        <figcaption className="mt-2 text-sm text-paper-mute">
          <strong className="text-paper-dim">Figure 1.</strong> Cleaned and detrended TESS light curve (real observations). Shaded bands: transits predicted by my period and mid-transit time.
        </figcaption>
      </figure>
      <figure className="print-avoid mt-8">
        <FoldedChart
          time={cleaned.time}
          flux={cleaned.flux}
          period={m.periodDays}
          t0={m.t0Btjd}
          windowHours={4}
          fit={m.fit}
          height={300}
          ariaLabel={`Light curve folded at ${m.periodDays.toFixed(5)} days with trapezoid fit: depth ${(m.depth * 100).toFixed(3)} percent, duration ${m.durationHours.toFixed(2)} hours.`}
        />
        <figcaption className="mt-2 text-sm text-paper-mute">
          <strong className="text-paper-dim">Figure 2.</strong> All transits folded at my period (points), phase-bin averages (cyan) and the fitted trapezoid (orange).
        </figcaption>
      </figure>

      <div className="print-break" />
      <H n={5}>Comparison with published measurements</H>
      <div className="mt-4">
        {!p.referencesUnlocked ? (
          <div className="panel p-5 text-[0.95rem] text-paper-dim">
            <p>
              <strong className="text-paper">Not compared yet.</strong> The published values are still sealed, so this report contains only my own results.
            </p>
            <p className="no-print mt-2">
              Open them in{" "}
              <Link className="link" href="/chapter/6/">
                Chapter 6: Verify the Discovery
              </Link>{" "}
              when your analysis is finished; the comparison will then appear here.
            </p>
          </div>
        ) : refsError ? (
          <p className="text-rose">{refsError}</p>
        ) : !refs ? (
          <p className="text-paper-mute">Loading published values…</p>
        ) : (
          <>
            <Comparison p={p} m={m} refs={refs} rStar={rs?.value ?? null} />
            <p className="mt-3 text-sm leading-relaxed text-paper-mute">
              Published solutions differ from one another; there is no single reference value. Recovering this published transit signal is not an independent confirmation that the companion is a planet — that rests on radial-velocity masses, follow-up photometry and false-positive checks by other astronomers.
            </p>
          </>
        )}
      </div>

      <H n={6}>Limitations</H>
      <div className="mt-4">
        <EditableList id="report-limitations" title="Limitations of this analysis" defaults={DEFAULT_LIMITATIONS} help="One limitation per line. Edit, remove or add your own — a report in your own words is worth more." />
      </div>

      <H n={7}>Unanswered questions</H>
      <div className="mt-4">
        <EditableList id="report-questions" title="Unanswered questions" defaults={DEFAULT_QUESTIONS} help="One question per line. What would you investigate next?" />
      </div>

      <H n={8}>Hypotheses and notes</H>
      <div className="mt-4 grid gap-5">
        <TextField label="My hypothesis before the investigation, and what happened to it" value={p.hypotheses} onChange={(v) => updateProgress({ hypotheses: v })} placeholder="What did you expect to find? Was it supported?" />
        <TextField label="Scientific notes" value={p.notes} onChange={(v) => updateProgress({ notes: v })} placeholder="Anything a reader should know: choices you made, things that surprised you, doubts." rows={4} />
      </div>
      {answered.length > 0 && (
        <details className="mt-5 text-sm">
          <summary className="no-print cursor-pointer text-paper-mute hover:text-paper">
            Notebook answers from the chapters ({answered.length}) — included in the JSON report
          </summary>
          <dl className="mt-3 grid gap-3">
            {answered.map(([k, v]) => (
              <div key={k} className="print-avoid border-l border-line pl-3">
                <dt className="num text-xs text-paper-mute">{k}</dt>
                <dd className="whitespace-pre-wrap text-paper-dim">{v}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}

      <p className="mt-12 border-t border-line pt-4 text-xs leading-relaxed text-paper-mute">{data.attribution} Stellar and published planetary parameters: NASA Exoplanet Archive. Generated with Exoplanet Detective.</p>
    </>
  );
}

export default function ReportView() {
  const p = useProgress();
  const hydrated = useHydrated();
  const { data, error } = useDataset();
  const { star } = useStar();
  const prov = useProvenance();
  const m = hydrated ? p.measurement : null;
  const unlocked = hydrated && !!m && p.referencesUnlocked;
  const { refs, error: refsError } = useReferences(unlocked);
  const nameId = useId();
  const today = new Date().toISOString().slice(0, 10);

  const onJson = () => {
    if (!data) return;
    const report = buildReport({ progress: p, meta: data.meta, archive: data.archive, attribution: data.attribution, star, references: refs, provenance: prov });
    download(`exoplanet-detective-report-${today}.json`, JSON.stringify(report, null, 2));
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Toolbar p={p} canExport={!!m && !!data} onJson={onJson} />

      <article className="print-root mt-8">
        <header className="border-b border-line pb-8">
          <p className="eyebrow text-amber">Research report</p>
          <h1 className="mt-3 font-display text-[clamp(2rem,5vw,3.2rem)] font-medium leading-[1.08] tracking-tight text-paper">
            A periodic transit signal in TESS photometry of {star?.star ?? "WASP-18"}
          </h1>
          <div className="mt-6 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div>
              <label htmlFor={nameId} className="no-print mb-1.5 block text-sm text-paper-mute">
                Author — your name as it should appear on the report (stored only on this device)
              </label>
              <input id={nameId} className="field no-print max-w-sm" placeholder="Your name" value={hydrated ? p.name : ""} onChange={(e) => updateProgress({ name: e.target.value })} autoComplete="off" />
              <p className="hidden font-display text-xl print:block">{p.name || "Author: ______________________"}</p>
            </div>
            <p className="num text-sm text-paper-mute">{hydrated ? today : ""}</p>
          </div>
          {m && (
            <p className="mt-6 text-[1.02rem] leading-relaxed text-paper-dim">
              <strong className="text-paper">Summary.</strong> Using {m.nTransits} transits in one sector of public TESS data, I find a dip of <span className="num text-paper">{(m.depth * 100).toFixed(2)} %</span> lasting{" "}
              <span className="num text-paper">{m.durationHours.toFixed(2)} h</span> that repeats every <span className="num text-paper">{m.periodDays.toFixed(5)} d</span>. Interpreted as a transiting companion, its radius is{" "}
              <span className="num text-paper">{m.radiusRatio.toFixed(3)}</span> of the star’s. The period search used no published values.
            </p>
          )}
        </header>

        {error && <p className="mt-6 text-rose">{error}</p>}
        {!hydrated ? (
          <p className="mt-8 text-paper-mute">Loading your results…</p>
        ) : !m ? (
          <div className="no-print">
            <MeasurementGate p={p} data={data} what="report" />
            <p className="text-[0.95rem] leading-relaxed text-paper-dim">
              When you have measured a transit, this page becomes your report: target and observations, processing choices, period, depth, duration, radius ratio and planet radius, figures, the comparison with published values (after you open them in Chapter 6), and your limitations and open questions — ready to save as a PDF or a JSON file. Until then it stays empty rather than showing example numbers.
            </p>
            <p className="mt-3 text-[0.95rem] text-paper-dim">
              Start with{" "}
              <Link className="link" href="/chapter/1/">
                Chapter 1
              </Link>
              , or jump to{" "}
              <Link className="link" href="/chapter/3/">
                the real light curve in Chapter 3
              </Link>
              .
            </p>
          </div>
        ) : !data ? (
          <p className="mt-8 text-paper-mute">Loading the observations…</p>
        ) : (
          <Body p={p} m={m} data={data} star={star} refs={refs} refsError={refsError} prov={prov} />
        )}
      </article>
    </div>
  );
}
