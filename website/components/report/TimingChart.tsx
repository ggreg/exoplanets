"use client";
/** Observed − predicted mid-time of every individual transit (an "O−C" diagram), from the student's measurement. */
import { useEffect, useRef } from "react";
import type { Measurement } from "@/lib/astronomy/measurement";
import { drawAxes, frame, linearTicks, setupCanvas, THEME, useSize, type Margins } from "@/components/charts/canvas";

const M: Margins = { l: 64, r: 14, t: 16, b: 44 };

export default function TimingChart({ m, height = 240, quantity = "timing" }: { m: Measurement; height?: number; quantity?: "timing" | "depth" }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { w } = useSize(wrap);

  useEffect(() => {
    const c = canvas.current;
    if (!c || w < 50 || !m.transits.length) return;
    const ctx = setupCanvas(c, w, height);
    if (!ctx) return;
    const f = frame(w, height, M);
    const xs = m.transits.map((t) => t.epoch);
    const ys = quantity === "timing" ? m.ephemeris.residualsMinutes : m.transits.map((t) => t.depth * 100);
    const es = quantity === "timing" ? m.transits.map((t) => t.tMidErr * 1440) : m.transits.map((t) => t.depthErr * 100);
    const ref = quantity === "timing" ? 0 : m.depth * 100;
    let lo = ref;
    let hi = ref;
    ys.forEach((y, i) => {
      lo = Math.min(lo, y - es[i]);
      hi = Math.max(hi, y + es[i]);
    });
    const pad = (hi - lo) * 0.12 || 1;
    lo -= pad;
    hi += pad;
    const x0 = Math.min(...xs) - 1;
    const x1 = Math.max(...xs) + 1;
    const xMap = (v: number) => f.x0 + ((v - x0) / (x1 - x0)) * f.w;
    const yMap = (v: number) => f.y1 - ((v - lo) / (hi - lo)) * f.h;
    ctx.fillStyle = THEME.bg;
    ctx.fillRect(f.x0, f.y0, f.w, f.h);
    drawAxes(ctx, f, {
      xTicks: linearTicks(x0, x1, Math.max(3, Math.floor(f.w / 80))).filter((v) => Number.isInteger(v)),
      yTicks: linearTicks(lo, hi, 5),
      xMap,
      yMap,
      xFormat: (v) => String(v),
      xLabel: "Transit number (orbits since the reference transit)",
      yLabel: quantity === "timing" ? "Observed − predicted  [min]" : "Depth  [%]",
    });
    ctx.strokeStyle = THEME.model;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(f.x0, yMap(ref));
    ctx.lineTo(f.x1, yMap(ref));
    ctx.stroke();
    ctx.strokeStyle = "rgba(185,198,255,0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ys.forEach((y, i) => {
      const x = Math.round(xMap(xs[i])) + 0.5;
      ctx.moveTo(x, yMap(y - es[i]));
      ctx.lineTo(x, yMap(y + es[i]));
    });
    ctx.stroke();
    ctx.fillStyle = THEME.data;
    ys.forEach((y, i) => {
      ctx.beginPath();
      ctx.arc(xMap(xs[i]), yMap(y), 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }, [w, height, m, quantity]);

  const label =
    quantity === "timing"
      ? `Timing of ${m.nTransits} individual transits compared with a perfectly regular schedule. Scatter ${(m.timingScatterMinutes * 60).toFixed(0)} seconds.`
      : `Depth of each of ${m.nTransits} individual transits, compared with the depth fitted to all of them together.`;
  return (
    <div ref={wrap} style={{ height }} className="w-full overflow-hidden rounded-lg">
      <canvas ref={canvas} role="img" aria-label={label} style={{ width: "100%", height }} />
    </div>
  );
}
