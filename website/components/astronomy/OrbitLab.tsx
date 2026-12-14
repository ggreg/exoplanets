"use client";
/**
 * Chapter 1 — two linked views of one star–planet system plus the brightness it produces.
 *
 *  left   "from outside": an orthographic view you can rotate by dragging. The arrow
 *         shows the direction towards the telescope.
 *  right  "what the telescope would see if it could resolve the star": the planet
 *         crossing the disk (hidden when it is behind the star).
 *  below  brightness against orbital phase (uniform stellar disk: exact circle-overlap
 *         geometry from lib/astronomy/geometry.ts).
 *
 * ILLUSTRATION, not data. Distances are in stellar radii; the planet is drawn enlarged
 * in the outside view so it stays visible.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { drawAxes, frame, linearTicks, mono, setupCanvas, THEME, useAnimationFrame, usePrefersReducedMotion, useSize } from "@/components/charts/canvas";
import { Segmented, Slider, Stat } from "@/components/ui/Controls";
import { impactParameter, orbitPosition, systemFlux, transits } from "@/lib/astronomy/geometry";

const STAR_CORE = "#fff3d0";
const STAR_MID = "#f6c453";
const STAR_EDGE = "#c9781d";
const PLANET = "#05070f";

export function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, STAR_CORE);
  g.addColorStop(0.55, STAR_MID);
  g.addColorStop(1, STAR_EDGE);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

const N_CURVE = 720;

export default function OrbitLab() {
  const reduced = usePrefersReducedMotion();
  const [inc, setInc] = useState(88);
  const [k, setK] = useState(0.1);
  const [a, setA] = useState(5);
  const [speed, setSpeed] = useState<"0.5" | "1" | "2">("1");
  // null = follow the motion preference (autoplay unless reduced motion is requested)
  const [userPlaying, setPlaying] = useState<boolean | null>(null);
  const playing = userPlaying ?? !reduced;
  const [phase, setPhase] = useState(-0.12);
  const [az, setAz] = useState(58);
  const [el, setEl] = useState(22);
  const phaseRef = useRef(phase);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { w } = useSize(wrap);
  const stacked = w < 620;
  const viewH = stacked ? 250 : 300;
  const curveH = 190;
  const height = (stacked ? viewH * 2 : viewH) + curveH + 12;
  const drag = useRef<{ x: number; y: number; az: number; el: number } | null>(null);

  useAnimationFrame((_, dt) => {
    let p = phaseRef.current + dt * 0.11 * parseFloat(speed);
    if (p > 0.5) p -= 1;
    phaseRef.current = p;
    setPhase(p);
  }, playing);

  const curve = useMemo(() => {
    const y = new Float64Array(N_CURVE + 1);
    for (let i = 0; i <= N_CURVE; i++) y[i] = systemFlux(-0.5 + i / N_CURVE, a, inc, k);
    return y;
  }, [a, inc, k]);

  const b = impactParameter(a, inc);
  const doesTransit = transits(a, inc, k);
  const depth = 1 - Math.min(...curve);
  const now = systemFlux(phase, a, inc, k);

  const draw = useCallback(() => {
    const c = canvas.current;
    if (!c || w < 50) return;
    const ctx = setupCanvas(c, w, height);
    if (!ctx) return;
    const vw = stacked ? w : (w - 12) / 2;
    const boxes = [
      { x: 0, y: 0, w: vw, h: viewH },
      { x: stacked ? 0 : vw + 12, y: stacked ? viewH + 12 : 0, w: vw, h: viewH },
    ];
    const pos = orbitPosition(phase, a, inc);

    // ------------------------------------------------ outside view
    {
      const B = boxes[0];
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(B.x, B.y, B.w, B.h, 10);
      ctx.clip();
      ctx.fillStyle = THEME.bg;
      ctx.fillRect(B.x, B.y, B.w, B.h);
      const cx = B.x + B.w / 2;
      const cy = B.y + B.h / 2 + 8;
      const s = (Math.min(B.w, B.h) / 2 - 26) / (a + 0.6);
      const ca = Math.cos((az * Math.PI) / 180);
      const sa = Math.sin((az * Math.PI) / 180);
      const ce = Math.cos((el * Math.PI) / 180);
      const se = Math.sin((el * Math.PI) / 180);
      const proj = (p: { x: number; y: number; z: number }) => {
        const x1 = p.x * ca - p.z * sa;
        const z1 = p.x * sa + p.z * ca;
        return { X: cx + s * x1, Y: cy - s * (p.y * ce - z1 * se), Z: p.y * se + z1 * ce };
      };
      const N = 180;
      const pts = Array.from({ length: N + 1 }, (_, i) => proj(orbitPosition(i / N, a, inc)));
      const strokeHalf = (front: boolean) => {
        ctx.beginPath();
        let pen = false;
        for (let i = 0; i <= N; i++) {
          const mid = i < N ? (pts[i].Z + pts[i + 1].Z) / 2 : pts[i].Z;
          if (mid >= 0 === front) {
            if (!pen) ctx.moveTo(pts[i].X, pts[i].Y);
            else ctx.lineTo(pts[i].X, pts[i].Y);
            pen = true;
            if (i < N) ctx.lineTo(pts[i + 1].X, pts[i + 1].Y);
          } else pen = false;
        }
        ctx.stroke();
      };
      const rStar = Math.max(s, 5);
      const pp = proj(pos);
      const rP = Math.max(k * s, 3.2);
      const planet = () => {
        ctx.fillStyle = "#8fa2d8";
        ctx.beginPath();
        ctx.arc(pp.X, pp.Y, rP, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = THEME.bg;
        ctx.lineWidth = 1;
        ctx.stroke();
      };
      // line of sight (towards +z in the observer frame)
      const o = proj({ x: 0, y: 0, z: 0 });
      const tip = proj({ x: 0, y: 0, z: a + 0.45 });
      const sightBehind = tip.Z < 0;
      const sight = () => {
        ctx.strokeStyle = THEME.cyan;
        ctx.fillStyle = THEME.cyan;
        ctx.lineWidth = 1.3;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(o.X, o.Y);
        ctx.lineTo(tip.X, tip.Y);
        ctx.stroke();
        ctx.setLineDash([]);
        const ang = Math.atan2(tip.Y - o.Y, tip.X - o.X);
        const len = Math.hypot(tip.X - o.X, tip.Y - o.Y);
        if (len > 10) {
          ctx.beginPath();
          ctx.moveTo(tip.X, tip.Y);
          ctx.lineTo(tip.X - 9 * Math.cos(ang - 0.4), tip.Y - 9 * Math.sin(ang - 0.4));
          ctx.lineTo(tip.X - 9 * Math.cos(ang + 0.4), tip.Y - 9 * Math.sin(ang + 0.4));
          ctx.closePath();
          ctx.fill();
          ctx.font = mono(10);
          ctx.textAlign = tip.X > cx ? "right" : "left";
          ctx.textBaseline = tip.Y > cy ? "top" : "bottom";
          ctx.fillText("to telescope", tip.X + (tip.X > cx ? -4 : 4), tip.Y + (tip.Y > cy ? 6 : -6));
        } else {
          ctx.beginPath();
          ctx.arc(o.X, o.Y, rStar + 5, 0, Math.PI * 2);
          ctx.stroke();
        }
      };
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "rgba(168,149,255,0.32)";
      strokeHalf(false);
      if (sightBehind) sight();
      if (pp.Z < 0) planet();
      drawStar(ctx, o.X, o.Y, rStar);
      ctx.strokeStyle = "rgba(168,149,255,0.85)";
      ctx.lineWidth = 1.4;
      strokeHalf(true);
      if (!sightBehind) sight();
      if (pp.Z >= 0) planet();
      ctx.fillStyle = THEME.text;
      ctx.font = mono(10.5);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("VIEW FROM OUTSIDE · drag to rotate", B.x + 12, B.y + 10);
      ctx.textBaseline = "bottom";
      ctx.fillText(`orbit radius a = ${a.toFixed(1)} R★ · planet enlarged`, B.x + 12, B.y + B.h - 9);
      ctx.restore();
    }

    // ---------------------------------------------- telescope view
    {
      const B = boxes[1];
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(B.x, B.y, B.w, B.h, 10);
      ctx.clip();
      ctx.fillStyle = "#04060e";
      ctx.fillRect(B.x, B.y, B.w, B.h);
      const cx = B.x + B.w / 2;
      const cy = B.y + B.h / 2 + 6;
      const R = Math.min(B.w / 2 / 1.75, (B.h / 2 - 30) / 1.25);
      // the planet's path across the sky (an ellipse seen nearly edge-on)
      ctx.strokeStyle = "rgba(168,149,255,0.3)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, a * R, Math.max(b * R, 0.01), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const px = cx + pos.x * R;
      const py = cy - pos.y * R;
      const planet = () => {
        ctx.fillStyle = pos.z > 0 ? PLANET : "#59688f";
        ctx.beginPath();
        ctx.arc(px, py, Math.max(k * R, 1.2), 0, Math.PI * 2);
        ctx.fill();
        if (pos.z > 0 && Math.hypot(pos.x, pos.y) > 1) {
          ctx.strokeStyle = "rgba(143,162,216,0.7)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      };
      if (pos.z <= 0) planet();
      drawStar(ctx, cx, cy, R);
      if (pos.z > 0) planet();
      // impact parameter marker
      if (b < 1.6) {
        ctx.strokeStyle = "rgba(4,6,14,0.55)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy + b * R);
        ctx.stroke();
      }
      ctx.fillStyle = THEME.text;
      ctx.font = mono(10.5);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("VIEW FROM THE TELESCOPE", B.x + 12, B.y + 10);
      ctx.textBaseline = "bottom";
      ctx.fillStyle = doesTransit ? THEME.amber : THEME.text;
      ctx.fillText(doesTransit ? `crosses the disk · b = ${b.toFixed(2)}` : `misses the disk · b = ${b.toFixed(2)}`, B.x + 12, B.y + B.h - 9);
      ctx.restore();
    }

    // -------------------------------------------------- light curve
    {
      const top = height - curveH;
      const f = frame(w, curveH, { l: 58, r: 12, t: 14, b: 40 });
      f.y0 += top;
      f.y1 += top;
      ctx.fillStyle = THEME.bg;
      ctx.fillRect(f.x0, f.y0, f.w, f.h);
      const yLo = 0.955;
      const yHi = 1.004;
      const xMap = (p: number) => f.x0 + (p + 0.5) * f.w;
      const yMap = (v: number) => f.y1 - ((v - yLo) / (yHi - yLo)) * f.h;
      ctx.save();
      ctx.translate(0, 0);
      drawAxes(ctx, f, {
        xTicks: [-0.5, -0.25, 0, 0.25, 0.5],
        yTicks: linearTicks(yLo, yHi, 4),
        xMap,
        yMap,
        xFormat: (v) => (v === 0 ? "0 (planet in front)" : v.toFixed(2)),
        yFormat: (v) => v.toFixed(2),
      });
      ctx.fillStyle = THEME.text;
      ctx.font = mono(10.5);
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText("Orbital phase  (one full orbit)", (f.x0 + f.x1) / 2, top + curveH - 2);
      ctx.save();
      ctx.translate(13, (f.y0 + f.y1) / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textBaseline = "middle";
      ctx.fillText("Brightness", 0, 0);
      ctx.restore();
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.rect(f.x0, f.y0, f.w, f.h);
      ctx.clip();
      // whole curve, faint; travelled part, bright
      const stroke = (upTo: number, style: string, lw: number) => {
        ctx.strokeStyle = style;
        ctx.lineWidth = lw;
        ctx.beginPath();
        const last = Math.round((upTo + 0.5) * N_CURVE);
        for (let i = 0; i <= last; i++) {
          const x = xMap(-0.5 + i / N_CURVE);
          const y = yMap(curve[i]);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };
      stroke(0.5, "rgba(243,181,74,0.25)", 1.5);
      stroke(phase, THEME.amber, 2.2);
      const x = xMap(phase);
      ctx.strokeStyle = "rgba(244,239,228,0.3)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, f.y0);
      ctx.lineTo(x, f.y1);
      ctx.stroke();
      ctx.fillStyle = THEME.textStrong;
      ctx.beginPath();
      ctx.arc(x, yMap(now), 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }, [w, height, stacked, viewH, phase, a, inc, k, az, el, b, doesTransit, curve, now]);

  useEffect(draw, [draw]);

  const onDown = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const vw = stacked ? w : (w - 12) / 2;
    if (x > vw || y > viewH) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, az, el };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    setAz(Math.max(0, Math.min(90, d.az + (e.clientX - d.x) * 0.45)));
    setEl(Math.max(0, Math.min(90, d.el + (e.clientY - d.y) * 0.45)));
  };

  const scrub = (p: number) => {
    phaseRef.current = p;
    setPhase(p);
  };

  return (
    <div>
      <div ref={wrap} style={{ height }} className="w-full">
        <canvas
          ref={canvas}
          role="img"
          tabIndex={0}
          aria-label={`Illustration of a planet orbiting a star at ${a.toFixed(1)} stellar radii, inclination ${inc.toFixed(1)} degrees. Seen from the telescope the planet ${
            doesTransit ? `crosses the star's disk and the brightness dips by ${(depth * 100).toFixed(2)} percent once per orbit` : "passes above or below the star's disk, so the brightness never changes"
          }. Arrow keys rotate the outside view.`}
          style={{ width: "100%", height, touchAction: "pan-y", cursor: "grab" }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") setAz((v) => Math.max(0, v - 6));
            else if (e.key === "ArrowRight") setAz((v) => Math.min(90, v + 6));
            else if (e.key === "ArrowUp") setEl((v) => Math.min(90, v + 6));
            else if (e.key === "ArrowDown") setEl((v) => Math.max(0, v - 6));
            else return;
            e.preventDefault();
          }}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Transits?" value={doesTransit ? "yes" : "no"} tone={doesTransit ? "amber" : "paper"} sub={doesTransit ? "planet crosses the disk" : "planet misses the disk"} />
        <Stat label="Impact parameter b" value={b.toFixed(2)} unit="R★" sub="needs b < 1 + Rp/R★" />
        <Stat label="Depth of the dip" value={(depth * 100).toFixed(2)} unit="%" />
        <Stat label="Brightness now" value={(now * 100).toFixed(2)} unit="%" tone="cyan" />
      </div>

      <div className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2">
        <Slider label="Orbit inclination i" value={inc} min={60} max={90} step={0.1} onChange={setInc} format={(v) => `${v.toFixed(1)}°`} hint="90° = seen exactly edge-on" />
        <Slider label="Planet size Rp / R★" value={k} min={0.02} max={0.2} step={0.005} onChange={setK} format={(v) => v.toFixed(3)} hint="Jupiter / Sun ≈ 0.10 · Earth / Sun ≈ 0.009" />
        <Slider label="Orbit radius a / R★" value={a} min={2.5} max={12} step={0.1} onChange={setA} format={(v) => v.toFixed(1)} hint="distance from the star, in stellar radii" />
        <Slider label="Orbital phase" value={phase} min={-0.5} max={0.5} step={0.001} onChange={scrub} format={(v) => v.toFixed(3)} hint="drag to step through the orbit by hand" />
        <Slider label="Outside view: turn" value={az} min={0} max={90} step={1} onChange={setAz} format={(v) => `${v.toFixed(0)}°`} hint="0° = looking along the telescope's line of sight" />
        <Slider label="Outside view: look from above" value={el} min={0} max={90} step={1} onChange={setEl} format={(v) => `${v.toFixed(0)}°`} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary" aria-pressed={playing} onClick={() => setPlaying(!playing)}>
          {playing ? "Pause" : "Play orbit"}
        </button>
        <Segmented label="Speed" value={speed} onChange={setSpeed} options={[{ value: "0.5", label: "½×" }, { value: "1", label: "1×" }, { value: "2", label: "2×" }]} />
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            setAz(0);
            setEl(0);
          }}
        >
          Match the telescope’s view
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            setAz(58);
            setEl(22);
          }}
        >
          Reset view
        </button>
      </div>
    </div>
  );
}
