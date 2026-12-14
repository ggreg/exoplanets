"use client";
/**
 * The real light curve with every viewing option the investigation needs:
 * raw pipeline values vs cleaned vs detrended, flux units, uncertainties, quality
 * flags, rejected outliers, dip marking and interval selection.
 */
import { useMemo, useState } from "react";
import LightCurveChart from "@/components/charts/LightCurveChart";
import { DataTable, Segmented, Stat, Toggle } from "@/components/ui/Controls";
import { binLightCurve, madSigma, median, type CleanResult } from "@/lib/astronomy/processing";
import type { Dataset } from "@/lib/datasets/lightcurve";

export type Version = "sap" | "raw" | "clean" | "flat";
export type Unit = "norm" | "rel" | "abs";

const VERSION_HELP: Record<Version, string> = {
  sap: "Simple aperture photometry: pixel sums before the pipeline corrects spacecraft systematics.",
  raw: "PDCSAP: the pipeline's corrected light curve, exactly as archived. Nothing removed.",
  clean: "Flagged cadences and isolated outliers removed, divided by the median. Not detrended.",
  flat: "Cleaned, then divided by a running-median trend to remove slow drifts.",
};

export interface ExplorerProps {
  data: Dataset;
  cleaned: CleanResult;
  marks?: number[];
  onMarksChange?: (m: number[]) => void;
  ephemeris?: { period: number; t0: number; duration: number } | null;
  height?: number;
  defaultVersion?: Version;
  versions?: Version[];
  tools?: ("pan" | "mark" | "select")[];
  defaultTool?: "pan" | "mark" | "select";
  showStats?: boolean;
  focusDomain?: [number, number] | null;
}

export default function LightCurveExplorer({
  data,
  cleaned,
  marks,
  onMarksChange,
  ephemeris,
  height = 380,
  defaultVersion = "raw",
  versions = ["sap", "raw", "clean", "flat"],
  tools = ["pan", "mark", "select"],
  defaultTool = "pan",
  showStats = true,
  focusDomain,
}: ExplorerProps) {
  const [version, setVersion] = useState<Version>(defaultVersion);
  const [unit, setUnit] = useState<Unit>(data.kind === "USER FILE" ? "norm" : "norm");
  const [errors, setErrors] = useState(false);
  const [showFlags, setShowFlags] = useState(true);
  const [showTrend, setShowTrend] = useState(true);
  const [showRejected, setShowRejected] = useState(true);
  const [selection, setSelection] = useState<[number, number] | null>(null);

  const rawMedian = useMemo(() => median(Array.from(data.flux).filter(Number.isFinite)), [data]);
  const sapMedian = useMemo(() => (data.sap ? median(Array.from(data.sap).filter(Number.isFinite)) : 1), [data]);

  const conv = useMemo(() => {
    const med = version === "sap" ? sapMedian : rawMedian;
    if (unit === "norm") return { f: (v: number) => v, e: (v: number) => v, label: "Normalised flux  (1 = median)", fmt: (v: number) => v.toFixed(5) };
    if (unit === "rel") return { f: (v: number) => (v - 1) * 100, e: (v: number) => v * 100, label: "Relative flux change  [%]", fmt: (v: number) => `${v.toFixed(3)} %` };
    return { f: (v: number) => v * med, e: (v: number) => v * med, label: "Flux  [e⁻/s]", fmt: (v: number) => `${v.toFixed(0)} e⁻/s` };
  }, [unit, version, rawMedian, sapMedian]);

  const series = useMemo(() => {
    const t: number[] = [];
    const f: number[] = [];
    const e: number[] = [];
    if (version === "raw" || version === "sap") {
      const src = version === "sap" && data.sap ? data.sap : data.flux;
      const med = version === "sap" ? sapMedian : rawMedian;
      for (let i = 0; i < data.time.length; i++) {
        if (!Number.isFinite(src[i])) continue;
        t.push(data.time[i]);
        f.push(conv.f(src[i] / med));
        e.push(conv.e(data.fluxErr[i] / med));
      }
    } else {
      const src = version === "clean" ? cleaned.fluxNorm : cleaned.flux;
      for (let i = 0; i < cleaned.time.length; i++) {
        t.push(cleaned.time[i]);
        f.push(conv.f(src[i]));
        e.push(conv.e(cleaned.fluxErr[i]));
      }
    }
    return { time: Float64Array.from(t), flux: Float64Array.from(f), err: Float64Array.from(e) };
  }, [version, data, cleaned, conv, rawMedian, sapMedian]);

  const flags = useMemo(() => {
    const t: number[] = [];
    const q: number[] = [];
    for (let i = 0; i < data.time.length; i++) {
      if (data.quality[i] !== 0) {
        t.push(data.time[i]);
        q.push(data.quality[i]);
      }
    }
    return { time: t, quality: q };
  }, [data]);

  const rejected = useMemo(() => {
    const t: number[] = [];
    const f: number[] = [];
    for (let i = 0; i < data.time.length; i++) {
      if (cleaned.status[i] === 2) {
        t.push(data.time[i]);
        f.push(conv.f(data.flux[i] / rawMedian));
      }
    }
    return { time: t, flux: f };
  }, [data, cleaned, conv, rawMedian]);

  const overlay = useMemo(() => {
    if (version !== "clean" || !showTrend) return null;
    return { time: cleaned.time, value: Float64Array.from(cleaned.trend, conv.f), label: "trend" };
  }, [version, showTrend, cleaned, conv]);

  const stats = useMemo(() => {
    const flat = cleaned.flux;
    return {
      n: data.time.length,
      missing: Array.from(data.flux).filter((v) => !Number.isFinite(v)).length,
      flagged: flags.time.length,
      clipped: rejected.time.length,
      used: cleaned.time.length,
      span: data.time[data.time.length - 1] - data.time[0],
      scatterPpm: madSigma(flat) * 1e6,
    };
  }, [data, cleaned, flags, rejected]);

  const selStats = useMemo(() => {
    if (!selection) return null;
    const v: number[] = [];
    for (let i = 0; i < series.time.length; i++) if (series.time[i] >= selection[0] && series.time[i] <= selection[1]) v.push(series.flux[i]);
    if (v.length < 2) return null;
    const m = median(v);
    return { n: v.length, median: m, min: Math.min(...v), max: Math.max(...v), scatter: madSigma(v), hours: (selection[1] - selection[0]) * 24 };
  }, [selection, series]);

  const table = useMemo(() => {
    const b = binLightCurve(series.time, series.flux, 0.25);
    return Array.from(b.time, (t, i) => [t.toFixed(3), conv.fmt(b.flux[i]), b.count[i]]);
  }, [series, conv]);

  return (
    <div>
      <div className="no-print mb-3 grid gap-2.5">
        <Segmented
          label="Version"
          value={version}
          onChange={setVersion}
          options={versions
            .filter((v) => v !== "sap" || data.sap)
            .map((v) => ({ value: v, label: { sap: "Before pipeline correction", raw: "Raw pipeline values", clean: "Cleaned", flat: "Cleaned + detrended" }[v] }))}
        />
        <Segmented
          label="Flux as"
          value={unit}
          onChange={setUnit}
          options={[
            { value: "norm", label: "Normalised" },
            { value: "rel", label: "Relative %" },
            ...(data.kind === "REAL OBSERVATIONS" ? [{ value: "abs" as Unit, label: "e⁻/s" }] : []),
          ]}
        />
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <Toggle label="Uncertainty bars (when zoomed in)" checked={errors} onChange={setErrors} />
          {flags.time.length > 0 && <Toggle label="Quality flags" checked={showFlags} onChange={setShowFlags} />}
          {version === "clean" && <Toggle label="Show trend" checked={showTrend} onChange={setShowTrend} />}
          {(version === "raw" || version === "clean") && rejected.time.length > 0 && <Toggle label="Mark rejected outliers" checked={showRejected} onChange={setShowRejected} />}
        </div>
        <p className="text-xs text-paper-mute">{VERSION_HELP[version]}</p>
      </div>
      <LightCurveChart
        series={series}
        rejected={showRejected && version === "raw" ? rejected : null}
        overlay={overlay}
        flags={showFlags ? flags : null}
        yLabel={conv.label}
        yFormat={conv.fmt}
        showErrors={errors}
        marks={marks}
        onMarksChange={onMarksChange}
        selection={selection}
        onSelectionChange={setSelection}
        ephemeris={ephemeris}
        height={height}
        tools={onMarksChange ? tools : tools.filter((t) => t !== "mark")}
        defaultTool={defaultTool}
        focusDomain={focusDomain}
        timeIsBtjd={data.kind === "REAL OBSERVATIONS"}
        ariaLabel={`Light curve of ${data.label}: ${stats.used} brightness measurements over ${stats.span.toFixed(1)} days. ${marks?.length ? `${marks.length} dips marked.` : ""} A data table follows the chart.`}
      />
      {selStats && selection && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-live="polite">
          <Stat label="Selected interval" value={selStats.hours.toFixed(1)} unit="hours" sub={`${selStats.n} points`} tone="cyan" />
          <Stat label="Median" value={conv.fmt(selStats.median)} />
          <Stat label="Lowest point" value={conv.fmt(selStats.min)} />
          <Stat label="Scatter (robust)" value={unit === "abs" ? selStats.scatter.toFixed(0) : unit === "rel" ? selStats.scatter.toFixed(3) : (selStats.scatter * 1e6).toFixed(0)} unit={unit === "abs" ? "e⁻/s" : unit === "rel" ? "%" : "ppm"} />
        </div>
      )}
      {showStats && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          <Stat label="Cadences" value={stats.n.toLocaleString("en")} sub={`${stats.span.toFixed(1)} days`} />
          <Stat label="No measurement" value={stats.missing} sub="gaps & flagged" />
          <Stat label="Quality-flagged" value={stats.flagged} />
          <Stat label="Outliers removed" value={stats.clipped} />
          <Stat label="Point scatter" value={stats.scatterPpm.toFixed(0)} unit="ppm" sub="after cleaning" />
        </div>
      )}
      <DataTable summary="View these measurements as a table (6-hour averages)" head={["time", "mean flux", "points"]} rows={table} note="Full-resolution data: see Data & method for the archive file and the CSV used by the notebook." />
    </div>
  );
}
