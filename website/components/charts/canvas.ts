"use client";
/** Shared canvas plumbing for the scientific charts: hi-dpi sizing, theme, axes. */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

export const THEME = {
  bg: "#0b1022",
  grid: "rgba(140,150,190,0.13)",
  axis: "rgba(160,168,200,0.45)",
  text: "#9ba0b6",
  textStrong: "#f4efe4",
  data: "#b9c6ff",
  dataDim: "rgba(185,198,255,0.55)",
  cyan: "#63d2e8",
  amber: "#f3b54a",
  violet: "#a895ff",
  rose: "#f0768a",
  model: "#f3b54a",
};

export interface Margins {
  l: number;
  r: number;
  t: number;
  b: number;
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

/** Tracks an element's CSS size. */
export function useSize(ref: RefObject<HTMLElement | null>): { w: number; h: number } {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setSize((s) => (Math.abs(s.w - r.width) < 0.5 && Math.abs(s.h - r.height) < 0.5 ? s : { w: r.width, h: r.height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

/** Prepare a canvas for crisp drawing at the device pixel ratio; returns a context in CSS pixels. */
export function setupCanvas(canvas: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D | null {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const pw = Math.max(1, Math.round(w * dpr));
  const ph = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return ctx;
}

let monoFont: string | null = null;
export function mono(size = 11): string {
  if (monoFont === null && typeof window !== "undefined") {
    const v = getComputedStyle(document.documentElement).getPropertyValue("--font-geist-mono").trim();
    monoFont = (v ? v + ", " : "") + "ui-monospace, Menlo, monospace";
  }
  return `${size}px ${monoFont ?? "monospace"}`;
}

export function linearTicks(lo: number, hi: number, count = 6): number[] {
  const span = hi - lo;
  if (!(span > 0)) return [lo];
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10) * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return out;
}

export function tickFormat(ticks: number[]): (v: number) => string {
  if (ticks.length < 2) return (v) => String(v);
  const step = Math.abs(ticks[1] - ticks[0]);
  const digits = Math.max(0, Math.min(8, -Math.floor(Math.log10(step) + 1e-9)));
  return (v) => v.toFixed(digits);
}

export interface Frame {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  w: number;
  h: number;
}

export function frame(w: number, h: number, m: Margins): Frame {
  return { x0: m.l, x1: w - m.r, y0: m.t, y1: h - m.b, w: w - m.l - m.r, h: h - m.t - m.b };
}

export interface AxisOpts {
  xTicks: number[];
  yTicks: number[];
  xMap: (v: number) => number;
  yMap: (v: number) => number;
  xFormat?: (v: number) => string;
  yFormat?: (v: number) => string;
  xLabel?: string;
  yLabel?: string;
}

/** Grid, tick labels and axis titles in the house style. */
export function drawAxes(ctx: CanvasRenderingContext2D, f: Frame, o: AxisOpts) {
  const xf = o.xFormat ?? tickFormat(o.xTicks);
  const yf = o.yFormat ?? tickFormat(o.yTicks);
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = THEME.grid;
  ctx.fillStyle = THEME.text;
  ctx.font = mono(10.5);
  ctx.textBaseline = "top";
  ctx.textAlign = "center";
  for (const t of o.xTicks) {
    const x = Math.round(o.xMap(t)) + 0.5;
    if (x < f.x0 - 1 || x > f.x1 + 1) continue;
    ctx.beginPath();
    ctx.moveTo(x, f.y0);
    ctx.lineTo(x, f.y1);
    ctx.stroke();
    ctx.fillText(xf(t), x, f.y1 + 7);
  }
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (const t of o.yTicks) {
    const y = Math.round(o.yMap(t)) + 0.5;
    if (y < f.y0 - 1 || y > f.y1 + 1) continue;
    ctx.beginPath();
    ctx.moveTo(f.x0, y);
    ctx.lineTo(f.x1, y);
    ctx.stroke();
    ctx.fillText(yf(t), f.x0 - 8, y);
  }
  ctx.strokeStyle = THEME.axis;
  ctx.beginPath();
  ctx.moveTo(f.x0 + 0.5, f.y0);
  ctx.lineTo(f.x0 + 0.5, f.y1 + 0.5);
  ctx.lineTo(f.x1, f.y1 + 0.5);
  ctx.stroke();
  ctx.fillStyle = THEME.text;
  ctx.font = mono(10.5);
  if (o.xLabel) {
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(o.xLabel, (f.x0 + f.x1) / 2, f.y1 + 38);
  }
  if (o.yLabel) {
    ctx.save();
    ctx.translate(13, (f.y0 + f.y1) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(o.yLabel, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

/** requestAnimationFrame loop that stops when the component unmounts. */
export function useAnimationFrame(cb: (tSeconds: number, dt: number) => void, active = true) {
  const ref = useRef(cb);
  useEffect(() => {
    ref.current = cb;
  });
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      ref.current(now / 1000, dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active]);
}
