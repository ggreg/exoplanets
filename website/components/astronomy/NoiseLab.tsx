"use client";
/**
 * Chapter 2 — photon noise and signal-to-noise.
 *
 * SIMULATED MEASUREMENT (clearly badged where it is used): a box-shaped dip plus
 * Gaussian noise whose size follows the photon-counting rule σ/N = 1/√N.
 * A seeded generator makes the same settings always give the same picture.
 */
import { useEffect, useMemo, useRef } from "react";
import { drawAxes, frame, linearTicks, setupCanvas, THEME, useSize } from "@/components/charts/canvas";
import { Slider, Stat } from "@/components/ui/Controls";
import { useState } from "react";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const N_POINTS = 360;
const IN_START = 150;
const IN_END = 210;

export default function NoiseLab() {
  const [logN, setLogN] = useState(5.3);
  const [depthPct, setDepthPct] = useState(1);
  const [stack, setStack] = useState(1);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { w } = useSize(wrap);
  const height = 260;

  const photons = 10 ** logN;
  const sigma1 = 1 / Math.sqrt(photons); // one exposure
  const depth = depthPct / 100;

  // unit Gaussian deviates, fixed once: the sliders only rescale them
  const unit = useMemo(() => {
    const rnd = mulberry32(20180418);
    const g = new Float64Array(N_POINTS);
    for (let i = 0; i < N_POINTS; i++) g[i] = Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
    return g;
  }, []);

  const sim = useMemo(() => {
    const raw = new Float64Array(N_POINTS);
    for (let i = 0; i < N_POINTS; i++) raw[i] = 1 - (i >= IN_START && i < IN_END ? depth : 0) + unit[i] * sigma1;
    const nb = Math.floor(N_POINTS / stack);
    const x = new Float64Array(nb);
    const y = new Float64Array(nb);
    for (let b = 0; b < nb; b++) {
      let s = 0;
      for (let j = 0; j < stack; j++) s += raw[b * stack + j];
      y[b] = s / stack;
      x[b] = (b + 0.5) * stack;
    }
    return { x, y };
  }, [unit, sigma1, depth, stack]);

  const sigmaPoint = sigma1 / Math.sqrt(stack);
  const nIn = (IN_END - IN_START) / stack;
  const snrPoint = depth / sigmaPoint;
  const snrTransit = snrPoint * Math.sqrt(nIn);

  useEffect(() => {
    const c = canvas.current;
    if (!c || w < 50) return;
    const ctx = setupCanvas(c, w, height);
    if (!ctx) return;
    const f = frame(w, height, { l: 62, r: 12, t: 14, b: 44 });
    const span = Math.max(depth * 1.6, sigma1 * 4.5, 0.004);
    const yLo = 1 - Math.max(depth + sigma1 * 3.5, span * 0.8);
    const yHi = 1 + Math.max(sigma1 * 3.5, span * 0.25);
    const xMap = (i: number) => f.x0 + (i / N_POINTS) * f.w;
    const yMap = (v: number) => f.y1 - ((v - yLo) / (yHi - yLo)) * f.h;
    ctx.fillStyle = THEME.bg;
    ctx.fillRect(f.x0, f.y0, f.w, f.h);
    drawAxes(ctx, f, {
      xTicks: [0, 60, 120, 180, 240, 300, 360],
      yTicks: linearTicks(yLo, yHi, 5),
      xMap,
      yMap,
      xFormat: (v) => String(v),
      xLabel: "Exposure number",
      yLabel: "Relative brightness",
    });
    ctx.save();
    ctx.beginPath();
    ctx.rect(f.x0, f.y0, f.w, f.h);
    ctx.clip();
    // the true signal
    ctx.strokeStyle = THEME.amber;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(xMap(0), yMap(1));
    ctx.lineTo(xMap(IN_START), yMap(1));
    ctx.lineTo(xMap(IN_START), yMap(1 - depth));
    ctx.lineTo(xMap(IN_END), yMap(1 - depth));
    ctx.lineTo(xMap(IN_END), yMap(1));
    ctx.lineTo(xMap(N_POINTS), yMap(1));
    ctx.stroke();
    ctx.fillStyle = THEME.data;
    const r = stack > 6 ? 3 : 2;
    for (let i = 0; i < sim.x.length; i++) {
      ctx.beginPath();
      ctx.arc(xMap(sim.x[i]), yMap(sim.y[i]), r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }, [w, sim, depth, sigma1, stack]);

  const verdict = snrTransit >= 10 ? "unmistakable" : snrTransit >= 5 ? "detectable" : snrTransit >= 3 ? "doubtful" : "lost in the noise";

  return (
    <div>
      <div ref={wrap} style={{ height }} className="w-full overflow-hidden rounded-lg">
        <canvas
          ref={canvas}
          role="img"
          aria-label={`Simulated light curve of ${sim.x.length} points with a ${depthPct.toFixed(2)} percent dip. Noise per point is ${(sigmaPoint * 1e6).toFixed(0)} parts per million, giving a signal-to-noise ratio of ${snrTransit.toFixed(1)} for the whole dip: ${verdict}.`}
          style={{ width: "100%", height }}
        />
      </div>
      <p className="mt-2 text-xs text-paper-mute">Orange line: the dip that was put into the simulation. Dots: what a detector with photon noise would record.</p>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Photons / exposure" value={photons >= 1e6 ? `${(photons / 1e6).toFixed(1)}M` : `${Math.round(photons / 1000)}k`} sub="N" />
        <Stat label="Noise per point" value={(sigmaPoint * 1e6).toFixed(0)} unit="ppm" sub="1/√(N × stacked)" />
        <Stat label="Dip ÷ noise, one point" value={snrPoint.toFixed(1)} />
        <Stat label="S/N of the whole dip" value={snrTransit.toFixed(1)} tone={snrTransit >= 5 ? "cyan" : "amber"} sub={verdict} />
      </div>
      <div className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-3">
        <Slider label="Star brightness (photons per exposure)" value={logN} min={3} max={6.5} step={0.05} onChange={setLogN} format={(v) => `10^${v.toFixed(1)}`} hint="brighter star or longer exposure" />
        <Slider label="Depth of the dip" value={depthPct} min={0.05} max={2} step={0.05} onChange={setDepthPct} format={(v) => `${v.toFixed(2)} %`} hint="bigger planet → deeper dip" />
        <Slider label="Exposures averaged together" value={stack} min={1} max={30} step={1} onChange={setStack} format={(v) => `${v}`} hint="fewer, steadier points" />
      </div>
    </div>
  );
}
