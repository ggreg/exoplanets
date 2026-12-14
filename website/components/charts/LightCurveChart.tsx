"use client";
/**
 * Interactive time-series chart for light curves.
 *
 *  drag            pan            | wheel + Ctrl/⌘ or pinch   zoom
 *  double-click    zoom in        | ← → keys pan, + − zoom, 0 reset
 *  "Mark dips"     click to record a dip time
 *  "Select"        drag to choose an interval
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { describeQuality } from "@/lib/astronomy/processing";
import { formatBtjdDate } from "@/lib/datasets/lightcurve";
import { drawAxes, frame, linearTicks, mono, setupCanvas, THEME, useSize, type Margins } from "./canvas";

export interface LightCurveSeries {
  time: ArrayLike<number>;
  flux: ArrayLike<number>;
  err?: ArrayLike<number> | null;
}

export interface LightCurveChartProps {
  series: LightCurveSeries;
  /** points drawn in a warning colour (e.g. rejected outliers) */
  rejected?: { time: ArrayLike<number>; flux: ArrayLike<number> } | null;
  /** optional line overlaid on the data (e.g. the detrending trend) */
  overlay?: { time: ArrayLike<number>; value: ArrayLike<number>; label: string } | null;
  /** cadences with quality flags: shown as ticks along the top */
  flags?: { time: ArrayLike<number>; quality: ArrayLike<number> } | null;
  yLabel: string;
  /** format a flux value for the tooltip */
  yFormat?: (v: number) => string;
  /** show ±1σ error bars when few enough points are visible */
  showErrors?: boolean;
  marks?: number[];
  onMarksChange?: (marks: number[]) => void;
  selection?: [number, number] | null;
  onSelectionChange?: (sel: [number, number] | null) => void;
  /** shade predicted transits */
  ephemeris?: { period: number; t0: number; duration: number } | null;
  height?: number;
  ariaLabel: string;
  /** which tools to offer */
  tools?: ("pan" | "mark" | "select")[];
  defaultTool?: "pan" | "mark" | "select";
  /** called with the visible time range whenever it changes */
  onDomainChange?: (d: [number, number]) => void;
  /** set to jump the view to a range */
  focusDomain?: [number, number] | null;
  timeIsBtjd?: boolean;
}

const M: Margins = { l: 64, r: 14, t: 22, b: 44 };

function lowerBound(a: ArrayLike<number>, x: number): number {
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (a[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

const NO_FOCUS_SEEN = Symbol("no focus seen");

export default function LightCurveChart(props: LightCurveChartProps) {
  const {
    series,
    rejected,
    overlay,
    flags,
    yLabel,
    yFormat = (v) => v.toFixed(5),
    showErrors = false,
    marks = [],
    onMarksChange,
    selection = null,
    onSelectionChange,
    ephemeris,
    height = 360,
    ariaLabel,
    tools = ["pan"],
    defaultTool = "pan",
    onDomainChange,
    focusDomain,
    timeIsBtjd = true,
  } = props;
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { w } = useSize(wrap);
  const n = series.time.length;
  const full = useMemo<[number, number]>(() => {
    if (!n) return [0, 1];
    const pad = (series.time[n - 1] - series.time[0]) * 0.01;
    return [series.time[0] - pad, series.time[n - 1] + pad];
  }, [series.time, n]);
  const [domain, setDomainRaw] = useState<[number, number]>(full);
  const [tool, setTool] = useState(defaultTool);
  const [hover, setHover] = useState<{ i: number; px: number; py: number } | null>(null);
  const [hoverFlag, setHoverFlag] = useState<{ t: number; q: number; px: number } | null>(null);
  const drag = useRef<{ x: number; d: [number, number]; moved: boolean; sel?: number } | null>(null);
  const [dragSel, setDragSel] = useState<[number, number] | null>(null);

  const setDomain = useCallback(
    (d: [number, number]) => {
      const span = full[1] - full[0];
      let [a, b] = d;
      const minSpan = Math.min(span, 0.02);
      if (b - a < minSpan) {
        const c = (a + b) / 2;
        a = c - minSpan / 2;
        b = c + minSpan / 2;
      }
      if (b - a > span) [a, b] = full;
      if (a < full[0]) [a, b] = [full[0], full[0] + (b - a)];
      if (b > full[1]) [a, b] = [full[1] - (b - a), full[1]];
      setDomainRaw([a, b]);
    },
    [full],
  );

  // Reset the view when the data extent changes, and follow an externally requested focus.
  // (State adjusted during render, as React recommends, instead of in an effect.)
  const [seenFull, setSeenFull] = useState(full);
  if (seenFull !== full) {
    setSeenFull(full);
    setDomainRaw(full);
  }
  const [seenFocus, setSeenFocus] = useState<unknown>(NO_FOCUS_SEEN);
  if (seenFocus !== focusDomain) {
    setSeenFocus(focusDomain);
    if (focusDomain) setDomain(focusDomain);
  }
  useEffect(() => onDomainChange?.(domain), [domain, onDomainChange]);

  // visible index range and y-domain
  const view = useMemo(() => {
    const i0 = Math.max(0, lowerBound(series.time, domain[0]) - 1);
    const i1 = Math.min(n, lowerBound(series.time, domain[1]) + 1);
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = i0; i < i1; i++) {
      const v = series.flux[i];
      if (!Number.isFinite(v)) continue;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    if (overlay) {
      const o0 = lowerBound(overlay.time, domain[0]);
      const o1 = lowerBound(overlay.time, domain[1]);
      for (let i = o0; i < o1; i++) {
        const v = overlay.value[i];
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
    if (!Number.isFinite(lo)) {
      lo = 0;
      hi = 1;
    }
    const pad = (hi - lo) * 0.08 || Math.abs(hi) * 0.001 || 1;
    return { i0, i1, y: [lo - pad, hi + pad] as [number, number] };
  }, [series, overlay, domain, n]);

  const f = frame(w, height, M);
  const xMap = useCallback((t: number) => f.x0 + ((t - domain[0]) / (domain[1] - domain[0])) * f.w, [f.x0, f.w, domain]);
  const xInv = useCallback((px: number) => domain[0] + ((px - f.x0) / f.w) * (domain[1] - domain[0]), [f.x0, f.w, domain]);
  const yMap = useCallback((v: number) => f.y1 - ((v - view.y[0]) / (view.y[1] - view.y[0])) * f.h, [f.y1, f.h, view.y]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || w < 50) return;
    const ctx = setupCanvas(c, w, height);
    if (!ctx) return;
    ctx.fillStyle = THEME.bg;
    ctx.fillRect(f.x0, f.y0, f.w, f.h);
    drawAxes(ctx, f, {
      xTicks: linearTicks(domain[0], domain[1], Math.max(3, Math.floor(f.w / 95))),
      yTicks: linearTicks(view.y[0], view.y[1], Math.max(3, Math.floor(f.h / 55))),
      xMap,
      yMap,
      xLabel: timeIsBtjd ? "Time  [BTJD days]" : "Time  [days]",
      yLabel,
    });
    ctx.save();
    ctx.beginPath();
    ctx.rect(f.x0, f.y0, f.w, f.h);
    ctx.clip();

    // predicted transits
    if (ephemeris && ephemeris.period > 0) {
      ctx.fillStyle = "rgba(243,181,74,0.10)";
      const { period, t0, duration } = ephemeris;
      const e0 = Math.ceil((domain[0] - t0) / period) - 1;
      const e1 = Math.floor((domain[1] - t0) / period) + 1;
      if (e1 - e0 < 400) {
        for (let e = e0; e <= e1; e++) {
          const c0 = xMap(t0 + e * period - duration / 2);
          const c1 = xMap(t0 + e * period + duration / 2);
          ctx.fillRect(c0, f.y0, Math.max(c1 - c0, 1), f.h);
        }
      }
    }
    // selection
    const sel = dragSel ?? selection;
    if (sel) {
      ctx.fillStyle = "rgba(99,210,232,0.10)";
      ctx.strokeStyle = "rgba(99,210,232,0.6)";
      const a = xMap(sel[0]);
      const b = xMap(sel[1]);
      ctx.fillRect(a, f.y0, b - a, f.h);
      ctx.strokeRect(a + 0.5, f.y0 + 0.5, b - a, f.h - 1);
    }

    const count = view.i1 - view.i0;
    const dense = count > 2500;
    // error bars
    if (showErrors && series.err && count < 700) {
      ctx.strokeStyle = "rgba(185,198,255,0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = view.i0; i < view.i1; i++) {
        const e = series.err[i];
        if (!Number.isFinite(e) || !Number.isFinite(series.flux[i])) continue;
        const x = xMap(series.time[i]);
        ctx.moveTo(x, yMap(series.flux[i] - e));
        ctx.lineTo(x, yMap(series.flux[i] + e));
      }
      ctx.stroke();
    }
    // points
    ctx.fillStyle = dense ? THEME.dataDim : THEME.data;
    const r = dense ? 0 : count < 400 ? 2.4 : 1.7;
    if (dense) {
      for (let i = view.i0; i < view.i1; i++) {
        const v = series.flux[i];
        if (!Number.isFinite(v)) continue;
        ctx.fillRect(xMap(series.time[i]) - 0.7, yMap(v) - 0.7, 1.4, 1.4);
      }
    } else {
      ctx.beginPath();
      for (let i = view.i0; i < view.i1; i++) {
        const v = series.flux[i];
        if (!Number.isFinite(v)) continue;
        const x = xMap(series.time[i]);
        const y = yMap(v);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    if (rejected) {
      ctx.strokeStyle = THEME.rose;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < rejected.time.length; i++) {
        const t = rejected.time[i];
        if (t < domain[0] || t > domain[1]) continue;
        const x = xMap(t);
        const y = yMap(rejected.flux[i]);
        ctx.moveTo(x - 3.5, y - 3.5);
        ctx.lineTo(x + 3.5, y + 3.5);
        ctx.moveTo(x + 3.5, y - 3.5);
        ctx.lineTo(x - 3.5, y + 3.5);
      }
      ctx.stroke();
    }
    if (overlay) {
      ctx.strokeStyle = THEME.amber;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      const o0 = Math.max(0, lowerBound(overlay.time, domain[0]) - 1);
      const o1 = Math.min(overlay.time.length, lowerBound(overlay.time, domain[1]) + 1);
      const stride = Math.max(1, Math.floor((o1 - o0) / (f.w * 2)));
      let pen = false;
      let prev = NaN;
      for (let i = o0; i < o1; i += stride) {
        const t = overlay.time[i];
        const x = xMap(t);
        const y = yMap(overlay.value[i]);
        if (!pen || t - prev > 0.2) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        pen = true;
        prev = t;
      }
      ctx.stroke();
    }
    // marks
    marks.forEach((t, k) => {
      const x = Math.round(xMap(t)) + 0.5;
      ctx.strokeStyle = THEME.amber;
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, f.y0);
      ctx.lineTo(x, f.y1);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = THEME.amber;
      ctx.font = mono(10);
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(String(k + 1), x, f.y1 - 4);
    });
    ctx.restore();

    // quality flags along the top edge
    if (flags) {
      ctx.fillStyle = THEME.rose;
      let lastX = -10;
      for (let i = 0; i < flags.time.length; i++) {
        const t = flags.time[i];
        if (t < domain[0] || t > domain[1]) continue;
        const x = Math.round(xMap(t));
        if (x === lastX) continue;
        lastX = x;
        ctx.fillRect(x, f.y0 - 9, 1.5, 7);
      }
    }
    // hover
    if (hover && hover.i >= view.i0 && hover.i < view.i1) {
      const x = xMap(series.time[hover.i]);
      const y = yMap(series.flux[hover.i]);
      ctx.strokeStyle = "rgba(244,239,228,0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, f.y0);
      ctx.lineTo(Math.round(x) + 0.5, f.y1);
      ctx.stroke();
      ctx.fillStyle = THEME.textStrong;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = THEME.bg;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }, [w, height, f, domain, view, series, rejected, overlay, flags, marks, selection, dragSel, ephemeris, hover, showErrors, xMap, yMap, yLabel, timeIsBtjd]);

  const zoom = useCallback(
    (factor: number, centre?: number) => {
      const c = centre ?? (domain[0] + domain[1]) / 2;
      setDomain([c - (c - domain[0]) * factor, c + (domain[1] - c) * factor]);
    },
    [domain, setDomain],
  );

  // wheel zoom needs a non-passive listener
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const rect = c.getBoundingClientRect();
      zoom(Math.exp(e.deltaY * 0.004), xInv(e.clientX - rect.left));
    };
    c.addEventListener("wheel", onWheel, { passive: false });
    return () => c.removeEventListener("wheel", onWheel);
  }, [zoom, xInv]);

  const nearest = (px: number, py: number) => {
    const t = xInv(px);
    const j = lowerBound(series.time, t);
    let best = -1;
    let bd = 30 * 30;
    for (let i = Math.max(view.i0, j - 40); i < Math.min(view.i1, j + 40); i++) {
      if (!Number.isFinite(series.flux[i])) continue;
      const dx = xMap(series.time[i]) - px;
      const dy = yMap(series.flux[i]) - py;
      const d = dx * dx + dy * dy * 0.25;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x, d: domain, moved: false, sel: tool === "select" ? xInv(x) : undefined };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const d = drag.current;
    if (d) {
      if (Math.abs(x - d.x) > 3) d.moved = true;
      if (tool === "select" && d.sel !== undefined) {
        const t = xInv(x);
        setDragSel([Math.min(d.sel, t), Math.max(d.sel, t)]);
      } else if (d.moved) {
        const dt = ((x - d.x) / f.w) * (d.d[1] - d.d[0]);
        setDomain([d.d[0] - dt, d.d[1] - dt]);
      }
      return;
    }
    if (flags && y < f.y0 && y > f.y0 - 14) {
      const t = xInv(x);
      const j = lowerBound(flags.time, t);
      let bi = -1;
      for (const k of [j - 1, j]) if (k >= 0 && k < flags.time.length && (bi < 0 || Math.abs(flags.time[k] - t) < Math.abs(flags.time[bi] - t))) bi = k;
      if (bi >= 0 && Math.abs(xMap(flags.time[bi]) - x) < 6) {
        setHoverFlag({ t: flags.time[bi], q: flags.quality[bi], px: x });
        setHover(null);
        return;
      }
    }
    setHoverFlag(null);
    const i = x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1 ? nearest(x, y) : -1;
    setHover(i >= 0 ? { i, px: xMap(series.time[i]), py: yMap(series.flux[i]) } : null);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (tool === "select") {
      if (dragSel && dragSel[1] - dragSel[0] > (domain[1] - domain[0]) * 0.005) onSelectionChange?.(dragSel);
      else onSelectionChange?.(null);
      setDragSel(null);
      return;
    }
    if (!d.moved && tool === "mark" && onMarksChange && x >= f.x0 && x <= f.x1) {
      const t = xInv(x);
      const tolerance = (domain[1] - domain[0]) * 0.012;
      const existing = marks.findIndex((m) => Math.abs(m - t) < tolerance);
      const next = existing >= 0 ? marks.filter((_, k) => k !== existing) : [...marks, t];
      onMarksChange(next.sort((a, b) => a - b));
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    const span = domain[1] - domain[0];
    if (e.key === "ArrowLeft") setDomain([domain[0] - span * 0.15, domain[1] - span * 0.15]);
    else if (e.key === "ArrowRight") setDomain([domain[0] + span * 0.15, domain[1] + span * 0.15]);
    else if (e.key === "+" || e.key === "=") zoom(0.6);
    else if (e.key === "-" || e.key === "_") zoom(1 / 0.6);
    else if (e.key === "0") setDomain(full);
    else return;
    e.preventDefault();
  };

  const tip = hover
    ? {
        left: Math.min(Math.max(hover.px + 12, 8), Math.max(w - 220, 8)),
        top: Math.max(hover.py - 78, 4),
      }
    : null;
  const zoomed = domain[1] - domain[0] < (full[1] - full[0]) * 0.995;
  const cursor = tool === "mark" ? "crosshair" : tool === "select" ? "col-resize" : "grab";

  return (
    <div className="relative select-none">
      <div className="no-print mb-2 flex flex-wrap items-center gap-2">
        {tools.length > 1 && (
          <div className="flex gap-1" role="group" aria-label="Chart tool">
            {tools.map((t) => (
              <button key={t} type="button" className="btn btn-sm" aria-pressed={tool === t} onClick={() => setTool(t)}>
                {t === "pan" ? "Pan" : t === "mark" ? "Mark dips" : "Select interval"}
              </button>
            ))}
          </div>
        )}
        <div className="ml-auto flex items-center gap-1" role="group" aria-label="Zoom">
          <button type="button" className="btn btn-sm" onClick={() => zoom(0.5)} aria-label="Zoom in">
            +
          </button>
          <button type="button" className="btn btn-sm" onClick={() => zoom(2)} aria-label="Zoom out">
            −
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setDomain(full)} disabled={!zoomed}>
            Reset
          </button>
        </div>
      </div>
      <div ref={wrap} style={{ height }} className="relative w-full overflow-hidden rounded-lg">
        <canvas
          ref={canvas}
          role="img"
          aria-label={ariaLabel}
          tabIndex={0}
          style={{ width: "100%", height, cursor, touchAction: "pan-y" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={() => {
            setHover(null);
            setHoverFlag(null);
          }}
          onDoubleClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            zoom(0.4, xInv(e.clientX - rect.left));
          }}
          onKeyDown={onKey}
        />
        {hover && tip && (
          <div className="panel num pointer-events-none absolute z-10 px-3 py-2 text-[11px] leading-5 text-paper" style={{ left: tip.left, top: tip.top }}>
            <div>
              <span className="text-paper-mute">time </span>
              {series.time[hover.i].toFixed(4)}
            </div>
            {timeIsBtjd && <div className="text-paper-mute">{formatBtjdDate(series.time[hover.i])}</div>}
            <div>
              <span className="text-paper-mute">flux </span>
              {yFormat(series.flux[hover.i])}
              {series.err && Number.isFinite(series.err[hover.i]) && <span className="text-paper-mute"> ± {yFormat(series.err[hover.i])}</span>}
            </div>
          </div>
        )}
        {hoverFlag && (
          <div
            className="panel pointer-events-none absolute z-10 max-w-[240px] px-3 py-2 text-[11px] leading-5 text-paper"
            style={{ left: Math.min(Math.max(hoverFlag.px + 10, 8), Math.max(w - 250, 8)), top: 18 }}
          >
            <div className="num text-rose">quality flag {hoverFlag.q}</div>
            <div className="text-paper-dim">{describeQuality(hoverFlag.q).join(" + ") || "flagged"}</div>
            <div className="num text-paper-mute">t = {hoverFlag.t.toFixed(4)}</div>
          </div>
        )}
      </div>
      <p className="no-print mt-1.5 text-xs text-paper-mute">
        Drag to pan · double-click or <kbd className="num">+</kbd>/<kbd className="num">−</kbd> to zoom · <kbd className="num">Ctrl</kbd>+scroll or pinch to zoom · hover for values
        {flags ? " · red ticks on top: quality-flagged cadences" : ""}
      </p>
    </div>
  );
}
