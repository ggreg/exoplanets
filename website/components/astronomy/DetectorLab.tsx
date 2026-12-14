"use client";
/**
 * Chapter 2 — aperture photometry on REAL TESS pixels of WASP-18.
 *
 * The data are a 3-day stretch of the Sector 2 target pixel file (10-minute averages),
 * prepared by scripts/prepare_data.py. Nothing here is simulated: the light curve is
 * the sum of the calibrated pixel values inside the aperture you choose.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { drawAxes, frame, linearTicks, mono, setupCanvas, THEME, useAnimationFrame, usePrefersReducedMotion, useSize } from "@/components/charts/canvas";
import { DataTable, Stat } from "@/components/ui/Controls";

interface TpfSample {
  description: string;
  attribution: string;
  file: string;
  tic_id: number;
  sector: number;
  camera: number;
  ccd: number;
  shape: [number, number];
  pixel_scale_arcsec: number;
  bin_minutes: number;
  unit: string;
  pipeline_aperture: number[][];
  median_image: number[][];
  time: number[];
  flux: number[][][];
  background: number[][];
}

const FAINT_LIMIT = 20; // e-/s: below this a pixel holds almost only sky (after background subtraction)

function medianOf(a: ArrayLike<number>): number {
  const s = Float64Array.from(a).sort();
  const n = s.length;
  return n ? (n % 2 ? s[(n - 1) / 2] : 0.5 * (s[n / 2 - 1] + s[n / 2])) : NaN;
}

// perceptual-ish dark → violet → amber → cream ramp
function ramp(t: number): string {
  const stops: [number, number[]][] = [
    [0, [8, 11, 28]],
    [0.25, [45, 40, 110]],
    [0.5, [128, 90, 190]],
    [0.75, [236, 150, 80]],
    [1, [255, 244, 214]],
  ];
  const x = Math.min(Math.max(t, 0), 1);
  for (let i = 1; i < stops.length; i++) {
    if (x <= stops[i][0]) {
      const [x0, c0] = stops[i - 1];
      const [x1, c1] = stops[i];
      const u = (x - x0) / (x1 - x0);
      return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * u)).join(",")})`;
    }
  }
  return "rgb(255,244,214)";
}

export default function DetectorLab() {
  const [tpf, setTpf] = useState<TpfSample | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/data/wasp18_s2_tpf_sample.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((j: TpfSample) => alive && setTpf(j))
      .catch((e: Error) => alive && setError(`The real pixel data could not be loaded (${e.message}). Try reloading the page.`));
    return () => {
      alive = false;
    };
  }, []);
  if (error) return <p className="rounded-lg border border-rose/40 bg-rose/10 px-4 py-3 text-sm text-paper">{error}</p>;
  if (!tpf) return <p className="py-10 text-center text-sm text-paper-mute">Loading real TESS pixels…</p>;
  return <Lab tpf={tpf} />;
}

/** Mounted only once the pixels are loaded, so the canvases can measure themselves. */
function Lab({ tpf }: { tpf: TpfSample }) {
  const [mask, setMask] = useState<Uint8Array>(() => Uint8Array.from(tpf.pipeline_aperture.flat()));
  const [frameIdx, setFrameIdx] = useState(tpf.time.length - 1);
  const [playing, setPlaying] = useState(false);
  const [cursor, setCursor] = useState<[number, number]>([5, 5]);
  const [focused, setFocused] = useState(false);
  const reduced = usePrefersReducedMotion();
  const acc = useRef(0);

  const rows = tpf.shape[0];
  const cols = tpf.shape[1];
  const nT = tpf.time.length;

  useAnimationFrame((_, dt) => {
    acc.current += dt * 60;
    if (acc.current < 1) return;
    const step = Math.floor(acc.current);
    acc.current -= step;
    setFrameIdx((i) => {
      if (i + step >= nT - 1) {
        setPlaying(false);
        return nT - 1;
      }
      return i + step;
    });
  }, playing && nT > 0);

  // --- the extracted light curve: sum of real pixel fluxes inside the chosen aperture
  const lc = useMemo(() => {
    const idx: number[] = [];
    mask.forEach((v, i) => v && idx.push(i));
    if (!idx.length) return { n: 0, raw: new Float64Array(0), norm: new Float64Array(0), med: NaN, scatter: NaN, dip: NaN, dipSig: NaN };
    const raw = new Float64Array(nT);
    for (let t = 0; t < nT; t++) {
      const fr = tpf.flux[t];
      let s = 0;
      for (const i of idx) s += fr[(i / cols) | 0][i % cols];
      raw[t] = s;
    }
    const med = medianOf(raw);
    const norm = Float64Array.from(raw, (v) => v / med);
    // robust point-to-point scatter (insensitive to the transits themselves)
    const d = new Float64Array(nT - 1);
    for (let t = 1; t < nT; t++) d[t - 1] = norm[t] - norm[t - 1];
    const dm = medianOf(d);
    const scatter = (1.4826 * medianOf(Float64Array.from(d, (v) => Math.abs(v - dm)))) / Math.SQRT2;
    const sorted = Float64Array.from(norm).sort();
    const kLow = Math.max(3, Math.floor(0.08 * nT));
    let low = 0;
    for (let i = 0; i < kLow; i++) low += sorted[i];
    const dip = 1 - low / kLow;
    return { n: idx.length, raw, norm, med, scatter, dip, dipSig: dip / scatter };
  }, [tpf, mask, nT, cols]);

  const brightest = useMemo(() => {
    const flat = tpf.median_image.flat();
    return flat.indexOf(Math.max(...flat));
  }, [tpf]);

  const toggle = useCallback(
    (r: number, c: number) =>
      setMask((m) => {
        const n = Uint8Array.from(m);
        n[r * cols + c] = n[r * cols + c] ? 0 : 1;
        return n;
      }),
    [cols],
  );

  // ------------------------------------------------------------- pixel image
  const imgWrap = useRef<HTMLDivElement>(null);
  const imgCanvas = useRef<HTMLCanvasElement>(null);
  const { w: iw } = useSize(imgWrap);
  const barW = 54;
  const cell = Math.max(8, Math.floor((iw - barW) / cols));
  const imgH = cell * rows;
  const vmax = useMemo(() => Math.max(...tpf.median_image.flat()), [tpf]);
  const stretch = (v: number) => Math.sqrt(Math.max(v, 0) / vmax);

  useEffect(() => {
    const c = imgCanvas.current;
    if (!c || iw < 50) return;
    const ctx = setupCanvas(c, iw, imgH);
    if (!ctx) return;
    const fr = tpf.flux[Math.min(frameIdx, nT - 1)];
    const X = (col: number) => col * cell;
    const Y = (row: number) => (rows - 1 - row) * cell; // row 0 at the bottom, like the detector
    for (let r = 0; r < rows; r++) {
      for (let cc = 0; cc < cols; cc++) {
        ctx.fillStyle = ramp(stretch(fr[r][cc]));
        ctx.fillRect(X(cc), Y(r), cell, cell);
        if (tpf.median_image[r][cc] < FAINT_LIMIT && !mask[r * cols + cc]) {
          ctx.fillStyle = "rgba(99,210,232,0.6)";
          ctx.fillRect(X(cc) + cell / 2 - 1, Y(r) + cell / 2 - 1, 2, 2);
        }
      }
    }
    ctx.strokeStyle = "rgba(5,8,20,0.55)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= cols; i++) {
      ctx.beginPath();
      ctx.moveTo(X(i) + 0.5, 0);
      ctx.lineTo(X(i) + 0.5, imgH);
      ctx.stroke();
    }
    for (let i = 0; i <= rows; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * cell + 0.5);
      ctx.lineTo(cols * cell, i * cell + 0.5);
      ctx.stroke();
    }
    // outline of a pixel set: draw every edge that separates "in" from "out"
    const outline = (inside: (r: number, c: number) => boolean, style: string, lw: number, dash: number[]) => {
      ctx.strokeStyle = style;
      ctx.lineWidth = lw;
      ctx.setLineDash(dash);
      ctx.beginPath();
      for (let r = 0; r < rows; r++) {
        for (let cc = 0; cc < cols; cc++) {
          if (!inside(r, cc)) continue;
          const x = X(cc);
          const y = Y(r);
          const seg = (x1: number, y1: number, x2: number, y2: number) => {
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
          };
          if (r === rows - 1 || !inside(r + 1, cc)) seg(x, y, x + cell, y);
          if (r === 0 || !inside(r - 1, cc)) seg(x, y + cell, x + cell, y + cell);
          if (cc === 0 || !inside(r, cc - 1)) seg(x, y, x, y + cell);
          if (cc === cols - 1 || !inside(r, cc + 1)) seg(x + cell, y, x + cell, y + cell);
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);
    };
    outline((r, cc) => !!tpf.pipeline_aperture[r][cc], "rgba(244,239,228,0.85)", 1.3, [4, 3]);
    outline((r, cc) => !!mask[r * cols + cc], THEME.cyan, 2.4, []);
    if (focused) {
      ctx.strokeStyle = THEME.amber;
      ctx.lineWidth = 2;
      ctx.strokeRect(X(cursor[1]) + 2, Y(cursor[0]) + 2, cell - 4, cell - 4);
    }
    // colour bar
    const bx = cols * cell + 12;
    const bh = imgH - 24;
    for (let i = 0; i < bh; i++) {
      ctx.fillStyle = ramp(1 - i / bh);
      ctx.fillRect(bx, 12 + i, 9, 1.5);
    }
    ctx.fillStyle = THEME.text;
    ctx.font = mono(9.5);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (const v of [vmax, vmax / 4, vmax / 16, 0]) {
      const y = 12 + (1 - stretch(v)) * bh;
      ctx.fillText(v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0), bx + 13, y);
    }
    ctx.save();
    ctx.translate(iw - 4, imgH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("e⁻/s (√ stretch)", 0, 0);
    ctx.restore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tpf, mask, frameIdx, iw, imgH, cell, cursor, focused, vmax]);

  const pick = (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const cc = Math.floor((e.clientX - r.left) / cell);
    const rr = rows - 1 - Math.floor((e.clientY - r.top) / cell);
    if (cc < 0 || cc >= cols || rr < 0 || rr >= rows) return;
    setCursor([rr, cc]);
    toggle(rr, cc);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const [r, c] = cursor;
    if (e.key === "ArrowUp") setCursor([Math.min(rows - 1, r + 1), c]);
    else if (e.key === "ArrowDown") setCursor([Math.max(0, r - 1), c]);
    else if (e.key === "ArrowLeft") setCursor([r, Math.max(0, c - 1)]);
    else if (e.key === "ArrowRight") setCursor([r, Math.min(cols - 1, c + 1)]);
    else if (e.key === " " || e.key === "Enter") toggle(r, c);
    else return;
    e.preventDefault();
  };

  // ------------------------------------------------------------- light curve
  const lcWrap = useRef<HTMLDivElement>(null);
  const lcCanvas = useRef<HTMLCanvasElement>(null);
  const { w: lw } = useSize(lcWrap);
  const lcH = 230;
  useEffect(() => {
    const c = lcCanvas.current;
    if (!c || lw < 50) return;
    const ctx = setupCanvas(c, lw, lcH);
    if (!ctx) return;
    const f = frame(lw, lcH, { l: 62, r: 12, t: 14, b: 44 });
    ctx.fillStyle = THEME.bg;
    ctx.fillRect(f.x0, f.y0, f.w, f.h);
    const t = tpf.time;
    let lo = 0.985;
    let hi = 1.004;
    if (lc.n) {
      const s = Float64Array.from(lc.norm).sort();
      lo = Math.min(lo, s[Math.floor(0.01 * s.length)] - 0.002);
      hi = Math.max(hi, s[Math.floor(0.99 * s.length)] + 0.002);
    }
    const xMap = (v: number) => f.x0 + ((v - t[0]) / (t[nT - 1] - t[0])) * f.w;
    const yMap = (v: number) => f.y1 - ((v - lo) / (hi - lo)) * f.h;
    drawAxes(ctx, f, { xTicks: linearTicks(t[0], t[nT - 1], 6), yTicks: linearTicks(lo, hi, 5), xMap, yMap, xLabel: "Time  [BTJD days]", yLabel: "Brightness ÷ median" });
    if (!lc.n) {
      ctx.fillStyle = THEME.text;
      ctx.font = mono(11);
      ctx.textAlign = "center";
      ctx.fillText("Select at least one pixel", (f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2);
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(f.x0, f.y0, f.w, f.h);
    ctx.clip();
    for (let i = 0; i < nT; i++) {
      ctx.fillStyle = i <= frameIdx ? THEME.data : "rgba(185,198,255,0.12)";
      ctx.beginPath();
      ctx.arc(xMap(t[i]), yMap(lc.norm[i]), 2, 0, Math.PI * 2);
      ctx.fill();
    }
    const x = Math.round(xMap(t[Math.min(frameIdx, nT - 1)])) + 0.5;
    ctx.strokeStyle = "rgba(243,181,74,0.8)";
    ctx.beginPath();
    ctx.moveTo(x, f.y0);
    ctx.lineTo(x, f.y1);
    ctx.stroke();
    ctx.restore();
  }, [tpf, lc, frameIdx, lw, nT]);

  const preset = (fn: (i: number) => boolean) => setMask(Uint8Array.from({ length: rows * cols }, (_, i) => (fn(i) ? 1 : 0)));
  const dipVisible = lc.n > 0 && lc.dipSig > 5;
  const tableRows = Array.from({ length: Math.ceil(nT / 12) }, (_, k) => k * 12).map((i) => [tpf.time[i].toFixed(4), lc.n ? lc.raw[i].toFixed(0) : "—", lc.n ? lc.norm[i].toFixed(5) : "—"]);

  return (
    <div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div>
          <div ref={imgWrap} className="w-full">
            <canvas
              ref={imgCanvas}
              role="img"
              tabIndex={0}
              aria-label={`Real TESS image of WASP-18: an ${rows} by ${cols} pixel stamp, each pixel ${tpf.pixel_scale_arcsec} arcseconds across. The star's light is spread over a blob about five pixels wide, brightest pixel ${vmax.toFixed(0)} electrons per second. ${lc.n} pixels are in your aperture. Use the arrow keys to move the cursor and space to add or remove a pixel.`}
              style={{ width: "100%", height: imgH, cursor: "pointer" }}
              onClick={pick}
              onKeyDown={onKey}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
            />
          </div>
          <ul className="mt-3 grid gap-1 text-xs text-paper-mute">
            <li>
              <span className="mr-2 inline-block h-0.5 w-5 bg-cyan align-middle" />
              your aperture (click a pixel to add or remove it)
            </li>
            <li>
              <span className="mr-2 inline-block w-5 border-t border-dashed border-paper align-middle" />
              the pipeline’s aperture
            </li>
            <li>
              <span className="mr-2 inline-block h-1 w-1 rounded-full bg-cyan align-middle" /> pixels holding almost only sky background (below {FAINT_LIMIT} e⁻/s)
            </li>
          </ul>
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Aperture presets">
            <button type="button" className="btn btn-sm" onClick={() => setMask(Uint8Array.from(tpf.pipeline_aperture.flat()))}>
              Pipeline aperture
            </button>
            <button type="button" className="btn btn-sm" onClick={() => preset((i) => i === brightest)}>
              Single brightest pixel
            </button>
            <button type="button" className="btn btn-sm" onClick={() => preset(() => true)}>
              Everything
            </button>
            <button type="button" className="btn btn-sm" onClick={() => preset(() => false)}>
              Clear
            </button>
          </div>
        </div>
        <div>
          <div ref={lcWrap} style={{ height: lcH }} className="w-full overflow-hidden rounded-lg">
            <canvas
              ref={lcCanvas}
              role="img"
              aria-label={
                lc.n
                  ? `Light curve extracted from your ${lc.n}-pixel aperture over three days: scatter ${(lc.scatter * 1e6).toFixed(0)} parts per million; ${dipVisible ? `three dips of about ${(lc.dip * 100).toFixed(1)} percent are visible` : "no clear dips are visible"}.`
                  : "No pixels selected, so there is no light curve."
              }
              style={{ width: "100%", height: lcH }}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                if (reduced) return setFrameIdx(nT - 1);
                if (frameIdx >= nT - 1) setFrameIdx(0);
                setPlaying((p) => !p);
              }}
            >
              {playing ? "Pause" : frameIdx >= nT - 1 ? "Replay the 3 days" : "Play"}
            </button>
            <label className="flex min-w-[10rem] flex-1 items-center gap-3 text-xs text-paper-mute">
              <span className="num whitespace-nowrap">
                frame {frameIdx + 1}/{nT}
              </span>
              <input
                type="range"
                min={0}
                max={nT - 1}
                step={1}
                value={frameIdx}
                aria-label="Time step shown"
                aria-valuetext={`frame ${frameIdx + 1} of ${nT}, time ${tpf.time[frameIdx].toFixed(3)} BTJD`}
                onChange={(e) => {
                  setPlaying(false);
                  setFrameIdx(parseInt(e.target.value, 10));
                }}
              />
            </label>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Stat label="Pixels in aperture" value={lc.n} sub={`${(lc.n * tpf.pixel_scale_arcsec ** 2 / 3600).toFixed(1)} arcmin² of sky`} />
            <Stat label="Brightness collected" value={lc.n ? Math.round(lc.med).toLocaleString("en-US") : "—"} unit="e⁻/s" sub="median over 3 days" />
            <Stat label="Scatter" value={lc.n ? (lc.scatter * 1e6).toFixed(0) : "—"} unit="ppm" tone="cyan" sub="point-to-point, 10-min averages" />
            <Stat label="Transit dips visible?" value={lc.n ? (dipVisible ? "yes" : "no") : "—"} tone={dipVisible ? "amber" : "paper"} sub={lc.n && dipVisible ? `≈ ${(lc.dip * 100).toFixed(2)} % deep` : "dips must exceed 5× the scatter"} />
          </div>
        </div>
      </div>
      <DataTable
        summary="Show the extracted light curve as a table (every 2 hours)"
        head={["time [BTJD]", "sum in aperture [e⁻/s]", "÷ median"]}
        rows={tableRows}
        note={`Source: ${tpf.file}, camera ${tpf.camera}, CCD ${tpf.ccd}. Pixel values are calibrated and background-subtracted by the SPOC pipeline; the subtracted sky level was about ${tpf.background[5][5].toFixed(0)} e⁻/s per pixel.`}
      />
    </div>
  );
}
