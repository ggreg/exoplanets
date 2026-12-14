"use client";
/**
 * Landing-page illustration: a planet crossing a limb-darkened star while the
 * brightness curve is traced underneath. Geometry and brightness come from the same
 * formulas used in Chapter 1 (lib/astronomy/geometry.ts). Illustration, not data.
 */
import { useRef, useState } from "react";
import { setupCanvas, useAnimationFrame, usePrefersReducedMotion, useSize } from "@/components/charts/canvas";
import { limbDarkenedFlux } from "@/lib/astronomy/geometry";

const K = 0.13; // planet/star radius ratio of the drawing
const B = 0.32; // impact parameter of the drawing

export default function HeroTransit() {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { w, h } = useSize(wrap);
  const reduced = usePrefersReducedMotion();
  const [paused, setPaused] = useState(false);
  const phase = useRef(0.36);

  const draw = (dt: number) => {
    const c = canvas.current;
    if (!c || w < 40 || h < 40) return;
    const ctx = setupCanvas(c, w, h);
    if (!ctx) return;
    phase.current = (phase.current + dt * 0.055) % 1;
    const span = 3.4; // planet travels from -span/2 to +span/2 stellar radii
    const R = Math.min(w * 0.27, h * 0.3);
    const cx = w / 2;
    const cy = h * 0.37;
    const xAt = (ph: number) => (ph - 0.5) * span;
    const px = xAt(phase.current);

    // star
    const g = ctx.createRadialGradient(cx - R * 0.15, cy - R * 0.15, R * 0.05, cx, cy, R);
    g.addColorStop(0, "#fff6dc");
    g.addColorStop(0.45, "#ffd98a");
    g.addColorStop(0.85, "#eea03c");
    g.addColorStop(1, "#b9651a");
    const halo = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.9);
    halo.addColorStop(0, "rgba(243,181,74,0.16)");
    halo.addColorStop(1, "rgba(243,181,74,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    // planet
    ctx.beginPath();
    ctx.arc(cx + px * R, cy + B * R, K * R, 0, Math.PI * 2);
    ctx.fillStyle = "#070a17";
    ctx.fill();
    ctx.strokeStyle = "rgba(168,149,255,0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // brightness trace
    const y0 = h * 0.9;
    const amp = h * 0.11;
    const x0 = w * 0.08;
    const x1 = w * 0.92;
    const flux = (ph: number) => limbDarkenedFlux(K, Math.hypot(xAt(ph), B), 0.45, 14);
    const depthMax = 1 - flux(0.5);
    ctx.strokeStyle = "rgba(160,168,200,0.25)";
    ctx.setLineDash([2, 5]);
    ctx.beginPath();
    ctx.moveTo(x0, y0 - amp);
    ctx.lineTo(x1, y0 - amp);
    ctx.stroke();
    ctx.setLineDash([]);
    const N = 160;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const ph = i / N;
      if (ph > phase.current) break;
      const y = y0 - amp + ((1 - flux(ph)) / depthMax) * amp;
      const x = x0 + ph * (x1 - x0);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "#63d2e8";
    ctx.lineWidth = 2;
    ctx.stroke();
    const yc = y0 - amp + ((1 - flux(phase.current)) / depthMax) * amp;
    const xc = x0 + phase.current * (x1 - x0);
    ctx.beginPath();
    ctx.arc(xc, yc, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#f4efe4";
    ctx.fill();
    // connector from planet to trace
    ctx.strokeStyle = "rgba(244,239,228,0.12)";
    ctx.beginPath();
    ctx.moveTo(cx + px * R, cy + B * R + K * R + 4);
    ctx.lineTo(xc, yc - 8);
    ctx.stroke();
    ctx.fillStyle = "#8f93a6";
    ctx.font = "10.5px ui-monospace, Menlo, monospace";
    ctx.textAlign = "left";
    ctx.fillText("brightness", x0, y0 - amp - 8);
    ctx.textAlign = "right";
    ctx.fillText("time →", x1, y0 + 16);
  };

  useAnimationFrame((_, dt) => draw(reduced || paused ? 0 : dt), true);

  return (
    <div className="relative">
      <div ref={wrap} className="aspect-[5/4] w-full">
        <canvas ref={canvas} role="img" aria-label="Illustration: a dark planet crosses the face of a star; underneath, a curve of the star's brightness dips while the planet is in front and returns to normal afterwards." style={{ width: "100%", height: "100%" }} />
      </div>
      <div className="absolute left-3 top-3">
        <span className="badge badge-illustration">Illustration · not data</span>
      </div>
      {!reduced && (
        <button type="button" className="btn btn-sm absolute right-3 top-3" onClick={() => setPaused((v) => !v)} aria-pressed={paused}>
          {paused ? "Play" : "Pause"}
        </button>
      )}
    </div>
  );
}
