"use client";
/**
 * Interactive stellar disk: change the planet's size and where it crosses, and see the
 * depth it would produce — for a uniform disk and for a limb-darkened one.
 * An ILLUSTRATION built from exact geometry (lib/astronomy/geometry.ts), not data.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { limbDarkenedFlux, uniformFlux } from "@/lib/astronomy/geometry";
import { Slider, Stat, Toggle } from "@/components/ui/Controls";
import { drawAxes, frame, linearTicks, mono, setupCanvas, THEME, useSize, type Margins } from "@/components/charts/canvas";

const M: Margins = { l: 58, r: 12, t: 14, b: 42 };
const LIMB_U = 0.45;

export default function StellarDisk({ measuredK = null }: { measuredK?: number | null }) {
  const [k, setK] = useState(measuredK && measuredK > 0.02 && measuredK < 0.2 ? Math.round(measuredK * 1000) / 1000 : 0.1);
  const [b, setB] = useState(0.3);
  const [limb, setLimb] = useState(false);
  const [x, setX] = useState(0); // planet position along its chord, stellar radii
  const diskWrap = useRef<HTMLDivElement>(null);
  const diskCanvas = useRef<HTMLCanvasElement>(null);
  const curveWrap = useRef<HTMLDivElement>(null);
  const curveCanvas = useRef<HTMLCanvasElement>(null);
  const ds = useSize(diskWrap);
  const cs = useSize(curveWrap);

  const flux = (xx: number, limbOn: boolean) => {
    const d = Math.hypot(xx, b);
    return limbOn ? limbDarkenedFlux(k, d, LIMB_U, 28) : uniformFlux(k, d);
  };
  const curve = useMemo(() => {
    const n = 161;
    const xs = new Float64Array(n);
    const uni = new Float64Array(n);
    const ld = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      xs[i] = -1.5 + (3 * i) / (n - 1);
      const d = Math.hypot(xs[i], b);
      uni[i] = uniformFlux(k, d);
      ld[i] = limbDarkenedFlux(k, d, LIMB_U, 20);
    }
    return { xs, uni, ld };
  }, [k, b]);

  const geometric = k * k;
  const midUniform = 1 - uniformFlux(k, b);
  const midLimb = 1 - limbDarkenedFlux(k, b, LIMB_U, 40);
  const mid = limb ? midLimb : midUniform;
  const grazing = b > 1 - k;

  // the disk
  useEffect(() => {
    const c = diskCanvas.current;
    if (!c || ds.w < 50) return;
    const h = Math.min(ds.w, 300);
    const ctx = setupCanvas(c, ds.w, h);
    if (!ctx) return;
    const cx = ds.w / 2;
    const cy = h / 2;
    const R = Math.min(ds.w / 3.3, h / 2 - 14);
    if (limb) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      for (let i = 0; i <= 12; i++) {
        const r = i / 12;
        const mu = Math.sqrt(Math.max(1 - r * r, 0));
        const I = 1 - LIMB_U * (1 - mu);
        g.addColorStop(r, `rgb(${Math.round(255 * I)},${Math.round(214 * I)},${Math.round(128 * I)})`);
      }
      ctx.fillStyle = g;
    } else ctx.fillStyle = "rgb(246,203,116)";
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    // chord
    ctx.strokeStyle = "rgba(8,12,28,0.45)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(cx - 1.5 * R, cy - b * R);
    ctx.lineTo(cx + 1.5 * R, cy - b * R);
    ctx.stroke();
    ctx.setLineDash([]);
    // measured size marker
    if (measuredK) {
      ctx.strokeStyle = THEME.violet;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(cx + x * R, cy - b * R, measuredK * R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = "#070a18";
    ctx.beginPath();
    ctx.arc(cx + x * R, cy - b * R, k * R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = THEME.text;
    ctx.font = mono(10.5);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(limb ? "limb-darkened star" : "uniformly bright star", 6, 4);
    if (measuredK) {
      ctx.fillStyle = THEME.violet;
      ctx.fillText("dashed ring: your measured size", 6, 20);
    }
  }, [ds.w, k, b, x, limb, measuredK]);

  // the light curve
  useEffect(() => {
    const c = curveCanvas.current;
    if (!c || cs.w < 50) return;
    const h = 220;
    const ctx = setupCanvas(c, cs.w, h);
    if (!ctx) return;
    const f = frame(cs.w, h, M);
    const yLo = 1 - Math.max(midLimb, midUniform, geometric) * 1.25 - 0.0005;
    const yHi = 1 + (1 - yLo) * 0.12;
    const xMap = (v: number) => f.x0 + ((v + 1.5) / 3) * f.w;
    const yMap = (v: number) => f.y1 - ((v - yLo) / (yHi - yLo)) * f.h;
    ctx.fillStyle = THEME.bg;
    ctx.fillRect(f.x0, f.y0, f.w, f.h);
    drawAxes(ctx, f, {
      xTicks: [-1.5, -1, -0.5, 0, 0.5, 1, 1.5],
      yTicks: linearTicks(yLo, yHi, 4),
      xMap,
      yMap,
      xLabel: "Planet position along its path  [stellar radii]",
      yLabel: "Relative brightness",
    });
    const line = (ys: Float64Array, color: string, width: number, dash: number[]) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.beginPath();
      for (let i = 0; i < ys.length; i++) {
        if (i === 0) ctx.moveTo(xMap(curve.xs[i]), yMap(ys[i]));
        else ctx.lineTo(xMap(curve.xs[i]), yMap(ys[i]));
      }
      ctx.stroke();
      ctx.setLineDash([]);
    };
    line(limb ? curve.uni : curve.ld, "rgba(155,160,182,0.55)", 1.2, [4, 4]);
    line(limb ? curve.ld : curve.uni, THEME.amber, 2, []);
    // k² level
    ctx.strokeStyle = THEME.cyan;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(f.x0, yMap(1 - geometric));
    ctx.lineTo(f.x1, yMap(1 - geometric));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = THEME.cyan;
    ctx.font = mono(10);
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText("1 − (Rp/R*)²", f.x0 + 6, yMap(1 - geometric) - 3);
    // cursor
    const fx = flux(x, limb);
    ctx.fillStyle = THEME.textStrong;
    ctx.beginPath();
    ctx.arc(xMap(x), yMap(fx), 4.5, 0, Math.PI * 2);
    ctx.fill();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cs.w, curve, x, limb, geometric, midLimb, midUniform]);

  return (
    <div>
      <div className="grid gap-5 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div ref={diskWrap} className="overflow-hidden rounded-lg bg-[#0b1022]">
          <canvas
            ref={diskCanvas}
            role="img"
            aria-label={`A star's disk with a dark planet ${(k * 100).toFixed(1)} percent of its width, crossing ${b.toFixed(2)} stellar radii from the centre. ${limb ? "The star is drawn darker towards its edge." : "The star is drawn uniformly bright."}`}
            style={{ width: "100%", height: Math.min(ds.w || 300, 300) }}
          />
        </div>
        <div ref={curveWrap} className="overflow-hidden rounded-lg">
          <canvas
            ref={curveCanvas}
            role="img"
            aria-label={`Brightness as the planet crosses. Mid-transit depth ${(mid * 100).toFixed(3)} percent; the simple formula gives ${(geometric * 100).toFixed(3)} percent.`}
            style={{ width: "100%", height: 220 }}
          />
          <p className="mt-1 text-xs text-paper-mute">
            Solid: {limb ? "limb-darkened" : "uniform"} star · dashed grey: {limb ? "uniform" : "limb-darkened"} star · dotted cyan: the formula’s depth
          </p>
        </div>
      </div>
      <div className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2">
        <Slider label="Planet radius  Rp / R*" value={k} min={0.02} max={0.2} step={0.001} onChange={setK} format={(v) => v.toFixed(3)} />
        <Slider label="Where it crosses (impact parameter b)" value={b} min={0} max={1.1} step={0.01} onChange={setB} format={(v) => v.toFixed(2)} hint="0 = across the centre · 1 = along the edge" />
        <Slider label="Slide the planet across" value={x} min={-1.5} max={1.5} step={0.01} onChange={setX} format={(v) => v.toFixed(2)} />
        <div className="flex flex-wrap items-center gap-3">
          <Toggle label="Limb darkening (realistic star)" checked={limb} onChange={setLimb} />
          {measuredK ? (
            <button type="button" className="btn btn-sm" onClick={() => setK(Math.round(measuredK * 1000) / 1000)}>
              Use my measured size
            </button>
          ) : null}
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3" aria-live="polite">
        <Stat label="Formula (Rp/R*)²" value={(geometric * 100).toFixed(3)} unit="%" tone="cyan" />
        <Stat label={`Mid-transit depth, ${limb ? "limb-darkened" : "uniform"}`} value={(mid * 100).toFixed(3)} unit="%" tone="amber" sub={grazing ? "grazing: the planet never fully covers the disk" : undefined} />
        <Stat
          label="Depth vs formula"
          value={geometric > 0 ? `${mid / geometric >= 1 ? "+" : "−"}${Math.abs((mid / geometric - 1) * 100).toFixed(1)}` : "—"}
          unit="%"
          sub={limb ? `linear limb darkening, u = ${LIMB_U} (illustrative value)` : "exact for a uniform disk, unless grazing"}
        />
      </div>
    </div>
  );
}
