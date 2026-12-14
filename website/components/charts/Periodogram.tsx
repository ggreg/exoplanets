"use client";
/** BLS periodogram: power vs trial period (log axis). Click a peak to select that period. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BLSPeak } from "@/lib/astronomy/bls";
import { drawAxes, frame, mono, setupCanvas, THEME, useSize, type Margins } from "./canvas";

export interface PeriodogramProps {
  /** finished periodogram (period ascending) */
  period?: ArrayLike<number> | null;
  power?: ArrayLike<number> | null;
  /** chunks received so far while the search runs */
  partial?: { period: ArrayLike<number>; power: ArrayLike<number> }[];
  /** search range, so the axis is stable while the curve forms */
  range: [number, number];
  peaks?: BLSPeak[];
  selected?: number | null;
  onSelect?: (period: number) => void;
  /** extra labelled vertical markers (e.g. the manual estimate) */
  markers?: { period: number; label: string; color?: string }[];
  height?: number;
  ariaLabel: string;
}

const M: Margins = { l: 58, r: 14, t: 16, b: 44 };

export default function Periodogram({ period, power, partial = [], range, peaks = [], selected, onSelect, markers = [], height = 280, ariaLabel }: PeriodogramProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { w } = useSize(wrap);
  const [hover, setHover] = useState<number | null>(null);
  const f = frame(w, height, M);
  const lx0 = Math.log(range[0]);
  const lx1 = Math.log(range[1]);
  const xMap = useCallback((p: number) => f.x0 + ((Math.log(p) - lx0) / (lx1 - lx0)) * f.w, [f.x0, f.w, lx0, lx1]);
  const xInv = useCallback((px: number) => Math.exp(lx0 + ((px - f.x0) / f.w) * (lx1 - lx0)), [f.x0, f.w, lx0, lx1]);

  // Column-wise maximum so narrow peaks survive down-sampling to screen pixels.
  const columns = useMemo(() => {
    const nc = Math.max(1, Math.floor(f.w));
    const col = new Float64Array(nc).fill(NaN);
    let max = 0;
    const add = (pp: ArrayLike<number>, pw: ArrayLike<number>) => {
      for (let i = 0; i < pp.length; i++) {
        const c = Math.floor(((Math.log(pp[i]) - lx0) / (lx1 - lx0)) * nc);
        if (c < 0 || c >= nc) continue;
        if (!(col[c] >= pw[i])) col[c] = pw[i];
        if (pw[i] > max) max = pw[i];
      }
    };
    if (period && power) add(period, power);
    else for (const ch of partial) add(ch.period, ch.power);
    return { col, max };
  }, [period, power, partial, f.w, lx0, lx1]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || w < 50) return;
    const ctx = setupCanvas(c, w, height);
    if (!ctx) return;
    ctx.fillStyle = THEME.bg;
    ctx.fillRect(f.x0, f.y0, f.w, f.h);
    const yMax = columns.max > 0 ? columns.max * 1.12 : 1;
    const yMap = (v: number) => f.y1 - (v / yMax) * f.h;
    const xt = [0.5, 0.7, 1, 1.5, 2, 3, 4, 5, 7, 10, 15, 20, 30].filter((t) => t >= range[0] && t <= range[1]);
    drawAxes(ctx, f, {
      xTicks: xt,
      yTicks: [0, 0.25, 0.5, 0.75, 1].map((v) => v * columns.max),
      xMap,
      yMap,
      xFormat: (v) => String(v),
      yFormat: (v) => (columns.max > 0 ? (v / columns.max).toFixed(2) : ""),
      xLabel: "Trial period  [days, log scale]",
      yLabel: "BLS power  (relative)",
    });
    ctx.save();
    ctx.beginPath();
    ctx.rect(f.x0, f.y0, f.w, f.h);
    ctx.clip();
    // filled curve
    const { col } = columns;
    const grad = ctx.createLinearGradient(0, f.y0, 0, f.y1);
    grad.addColorStop(0, "rgba(168,149,255,0.55)");
    grad.addColorStop(1, "rgba(168,149,255,0.02)");
    ctx.beginPath();
    let open = false;
    let lastX = f.x0;
    for (let i = 0; i < col.length; i++) {
      const x = f.x0 + i + 0.5;
      if (Number.isNaN(col[i])) {
        if (open) {
          ctx.lineTo(lastX, f.y1);
          open = false;
        }
        continue;
      }
      if (!open) {
        ctx.moveTo(x, f.y1);
        open = true;
      }
      ctx.lineTo(x, yMap(col[i]));
      lastX = x;
    }
    if (open) ctx.lineTo(lastX, f.y1);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.beginPath();
    open = false;
    for (let i = 0; i < col.length; i++) {
      if (Number.isNaN(col[i])) {
        open = false;
        continue;
      }
      const x = f.x0 + i + 0.5;
      if (!open) ctx.moveTo(x, yMap(col[i]));
      else ctx.lineTo(x, yMap(col[i]));
      open = true;
    }
    ctx.strokeStyle = THEME.violet;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    for (const mk of markers) {
      if (mk.period < range[0] || mk.period > range[1]) continue;
      const x = Math.round(xMap(mk.period)) + 0.5;
      ctx.strokeStyle = mk.color ?? THEME.cyan;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, f.y0);
      ctx.lineTo(x, f.y1);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = mk.color ?? THEME.cyan;
      ctx.font = mono(10);
      ctx.textAlign = x > f.x1 - 90 ? "right" : "left";
      ctx.textBaseline = "top";
      ctx.fillText(mk.label, x + (x > f.x1 - 90 ? -5 : 5), f.y0 + 4);
    }
    // peak labels
    ctx.font = mono(10);
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    peaks.forEach((pk) => {
      if (pk.period < range[0] || pk.period > range[1]) return;
      const x = xMap(pk.period);
      const y = yMap(pk.power);
      const isSel = selected != null && Math.abs(selected / pk.period - 1) < 1e-6;
      ctx.fillStyle = isSel ? THEME.amber : "rgba(244,239,228,0.75)";
      ctx.beginPath();
      ctx.arc(x, y, isSel ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(String(pk.rank), x, y - 6);
    });
    if (selected != null && selected >= range[0] && selected <= range[1]) {
      const x = Math.round(xMap(selected)) + 0.5;
      ctx.strokeStyle = THEME.amber;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, f.y0);
      ctx.lineTo(x, f.y1);
      ctx.stroke();
    }
    if (hover != null) {
      const x = Math.round(xMap(hover)) + 0.5;
      ctx.strokeStyle = "rgba(244,239,228,0.3)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, f.y0);
      ctx.lineTo(x, f.y1);
      ctx.stroke();
      ctx.fillStyle = THEME.textStrong;
      ctx.font = mono(10.5);
      ctx.textAlign = x > f.x1 - 80 ? "right" : "left";
      ctx.textBaseline = "top";
      ctx.fillText(`${hover.toFixed(4)} d`, x + (x > f.x1 - 80 ? -6 : 6), f.y0 + 18);
    }
    ctx.restore();
  }, [w, height, f, columns, peaks, selected, markers, hover, range, xMap]);

  /** Snap a clicked period to the strongest value within a few pixels. */
  const snap = (px: number): number => {
    const p = xInv(px);
    if (!period || !power) return p;
    const lo = xInv(px - 6);
    const hi = xInv(px + 6);
    let best = -1;
    let bv = -Infinity;
    // binary search for lo
    let a = 0;
    let b = period.length;
    while (a < b) {
      const m = (a + b) >>> 1;
      if (period[m] < lo) a = m + 1;
      else b = m;
    }
    for (let i = a; i < period.length && period[i] <= hi; i++) {
      if (power[i] > bv) {
        bv = power[i];
        best = i;
      }
    }
    return best >= 0 ? period[best] : p;
  };

  const step = (dir: number) => {
    if (!peaks.length || !onSelect) return;
    const sorted = peaks.slice().sort((a, b) => a.period - b.period);
    const idx = selected == null ? -1 : sorted.findIndex((p) => Math.abs(p.period / selected - 1) < 1e-6);
    const next = sorted[Math.min(sorted.length - 1, Math.max(0, idx + dir))];
    onSelect(next.period);
  };

  return (
    <div ref={wrap} style={{ height }} className="relative w-full overflow-hidden rounded-lg">
      <canvas
        ref={canvas}
        role="img"
        aria-label={ariaLabel}
        tabIndex={onSelect ? 0 : -1}
        style={{ width: "100%", height, cursor: onSelect && period ? "pointer" : "default" }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const x = e.clientX - r.left;
          setHover(x >= f.x0 && x <= f.x1 ? xInv(x) : null);
        }}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => {
          if (!onSelect || !period) return;
          const r = e.currentTarget.getBoundingClientRect();
          const x = e.clientX - r.left;
          if (x >= f.x0 && x <= f.x1) onSelect(snap(x));
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          else if (e.key === "ArrowLeft") step(-1);
          else return;
          e.preventDefault();
        }}
      />
    </div>
  );
}
