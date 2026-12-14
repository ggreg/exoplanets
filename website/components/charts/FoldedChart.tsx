"use client";
/**
 * Phase-folded light curve: every orbit laid on top of the others.
 * When the period changes the points glide from their old phase to the new one, so
 * you can watch transits line up (or smear out).
 */
import { useEffect, useMemo, useRef } from "react";
import { foldOne, trapezoid, type TransitFit } from "@/lib/astronomy/measurement";
import { drawAxes, frame, linearTicks, mono, setupCanvas, THEME, usePrefersReducedMotion, useSize, type Margins } from "./canvas";

export interface FoldedChartProps {
  time: ArrayLike<number>;
  flux: ArrayLike<number>;
  period: number;
  t0: number;
  /** half-width of the view in hours; null = the whole orbit */
  windowHours?: number | null;
  fit?: TransitFit | null;
  showBins?: boolean;
  height?: number;
  ariaLabel: string;
  /** colour points by orbit number parity (odd/even check) */
  colorByParity?: boolean;
  yDomain?: [number, number] | null;
}

const M: Margins = { l: 64, r: 14, t: 16, b: 44 };

export default function FoldedChart({ time, flux, period, t0, windowHours = null, fit, showBins = true, height = 300, ariaLabel, colorByParity = false, yDomain = null }: FoldedChartProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { w } = useSize(wrap);
  const reduced = usePrefersReducedMotion();
  const n = time.length;
  const prev = useRef<Float32Array | null>(null);
  const current = useRef<Float32Array | null>(null);
  const raf = useRef(0);

  const target = useMemo(() => {
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) x[i] = foldOne(time[i], period, t0) * 24; // hours from transit
    return x;
  }, [time, period, t0, n]);

  const yRange = useMemo<[number, number]>(() => {
    if (yDomain) return yDomain;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < n; i++) {
      const v = flux[i];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    if (!Number.isFinite(lo)) return [0, 1];
    const pad = (hi - lo) * 0.06;
    return [lo - pad, hi + pad];
  }, [flux, n, yDomain]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || w < 50) return;
    const half = windowHours ?? period * 12;
    const f = frame(w, height, M);
    const xMap = (h: number) => f.x0 + ((h + half) / (2 * half)) * f.w;
    const yMap = (v: number) => f.y1 - ((v - yRange[0]) / (yRange[1] - yRange[0])) * f.h;
    const from = current.current && current.current.length === n ? Float32Array.from(current.current) : null;
    prev.current = from;
    const pos = new Float32Array(n);
    const start = performance.now();
    const duration = from && !reduced ? 650 : 0;
    const P24 = period * 24;

    const draw = (now: number) => {
      const k = duration ? Math.min((now - start) / duration, 1) : 1;
      const ease = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      for (let i = 0; i < n; i++) {
        if (from) {
          // shortest way round the orbit
          let d = target[i] - from[i];
          if (d > P24 / 2) d -= P24;
          else if (d < -P24 / 2) d += P24;
          pos[i] = from[i] + d * ease;
        } else pos[i] = target[i];
      }
      current.current = pos;
      const ctx = setupCanvas(c, w, height);
      if (!ctx) return;
      ctx.fillStyle = THEME.bg;
      ctx.fillRect(f.x0, f.y0, f.w, f.h);
      drawAxes(ctx, f, {
        xTicks: linearTicks(-half, half, Math.max(3, Math.floor(f.w / 90))),
        yTicks: linearTicks(yRange[0], yRange[1], Math.max(3, Math.floor(f.h / 55))),
        xMap,
        yMap,
        xLabel: "Hours from transit centre",
        yLabel: "Relative flux",
      });
      ctx.save();
      ctx.beginPath();
      ctx.rect(f.x0, f.y0, f.w, f.h);
      ctx.clip();
      const visible = windowHours ? Math.round((n * 2 * windowHours) / P24) : n;
      const size = visible > 6000 ? 1.3 : visible > 1500 ? 1.8 : 2.4;
      const alpha = visible > 6000 ? 0.4 : 0.55;
      if (colorByParity) {
        for (const parity of [0, 1]) {
          ctx.fillStyle = parity ? `rgba(99,210,232,${alpha + 0.15})` : `rgba(240,118,138,${alpha + 0.15})`;
          for (let i = 0; i < n; i++) {
            const e = Math.round((time[i] - t0) / period);
            if ((((e % 2) + 2) % 2) !== parity) continue;
            const h = pos[i];
            if (h < -half || h > half) continue;
            ctx.fillRect(xMap(h) - size / 2, yMap(flux[i]) - size / 2, size, size);
          }
        }
      } else {
        ctx.fillStyle = `rgba(185,198,255,${alpha})`;
        for (let i = 0; i < n; i++) {
          const h = pos[i];
          if (h < -half || h > half) continue;
          ctx.fillRect(xMap(h) - size / 2, yMap(flux[i]) - size / 2, size, size);
        }
      }
      if (k === 1 && showBins) {
        const nb = Math.max(20, Math.min(160, Math.floor(f.w / 7)));
        const s = new Float64Array(nb);
        const cnt = new Int32Array(nb);
        for (let i = 0; i < n; i++) {
          const h = pos[i];
          if (h < -half || h >= half) continue;
          const b = Math.floor(((h + half) / (2 * half)) * nb);
          s[b] += flux[i];
          cnt[b]++;
        }
        ctx.fillStyle = THEME.cyan;
        for (let b = 0; b < nb; b++) {
          if (cnt[b] < 3) continue;
          const x = xMap(-half + ((b + 0.5) * 2 * half) / nb);
          ctx.beginPath();
          ctx.arc(x, yMap(s[b] / cnt[b]), 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (k === 1 && fit) {
        ctx.strokeStyle = THEME.model;
        ctx.lineWidth = 2;
        ctx.beginPath();
        const steps = Math.floor(f.w);
        for (let j = 0; j <= steps; j++) {
          const h = -half + (j / steps) * 2 * half;
          const y = yMap(trapezoid(h / 24, fit.depth, fit.duration, fit.ingress, fit.baseline));
          if (j === 0) ctx.moveTo(xMap(h), y);
          else ctx.lineTo(xMap(h), y);
        }
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = THEME.text;
      ctx.font = mono(10.5);
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillText(`folded at P = ${period.toFixed(5)} d`, f.x1 - 6, f.y0 + 5);
      if (k < 1) raf.current = requestAnimationFrame(draw);
    };
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf.current);
  }, [w, height, target, flux, time, period, t0, windowHours, fit, showBins, colorByParity, yRange, n, reduced]);

  return (
    <div ref={wrap} style={{ height }} className="w-full overflow-hidden rounded-lg">
      <canvas ref={canvas} role="img" aria-label={ariaLabel} style={{ width: "100%", height }} />
    </div>
  );
}
