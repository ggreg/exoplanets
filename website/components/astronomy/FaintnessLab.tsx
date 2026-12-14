"use client";
/**
 * Two small calculators for Chapter 1, both illustrations (exact geometry, no data):
 *  - LightCatcher: what fraction of a star's light a planet intercepts and reflects
 *  - SeparationLab: how small the star–planet gap looks from far away
 */
import { useState } from "react";
import { Slider, Stat } from "@/components/ui/Controls";

const R_EARTH_KM = 6371;
const AU_KM = 149.6e6;
const LY_KM = 9.461e12;
const ARCSEC_PER_RAD = 206265;

/** "1 in N" written the way you would say it. */
export function oneIn(n: number): string {
  const r = (x: number) => (x >= 100 ? Math.round(x / 10) * 10 : x >= 10 ? Math.round(x) : Math.round(x * 10) / 10).toLocaleString("en-US");
  if (n >= 1e12) return `${r(n / 1e12)} trillion`;
  if (n >= 1e9) return `${r(n / 1e9)} billion`;
  if (n >= 1e6) return `${r(n / 1e6)} million`;
  if (n >= 1e3) return `${r(n / 1e3)} thousand`;
  return r(n);
}

/** Standard form as [mantissa, exponent]. */
export function standardForm(x: number): [string, number] {
  const e = Math.floor(Math.log10(x));
  return [(x / 10 ** e).toFixed(1), e];
}

function Sci({ x }: { x: number }) {
  const [m, e] = standardForm(x);
  return (
    <>
      {m} × 10<sup>{e}</sup>
    </>
  );
}

const logSlider = (min: number, max: number) => ({
  toPos: (v: number) => Math.log10(v / min) / Math.log10(max / min),
  fromPos: (p: number) => min * (max / min) ** p,
});

const fmtAu = (v: number) => `${v < 1 ? v.toFixed(2) : v.toFixed(1)} AU`;

function Presets({ items, onPick }: { items: { label: string; apply: () => void }[]; onPick?: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-paper-mute">Try</span>
      {items.map((it) => (
        <button
          key={it.label}
          type="button"
          className="btn btn-sm"
          onClick={() => {
            it.apply();
            onPick?.();
          }}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

export function LightCatcher() {
  const [radius, setRadius] = useState(11); // Earth radii
  const [dist, setDist] = useState(5.2); // AU
  const [refl, setRefl] = useState(50); // percent
  const d = logSlider(0.02, 30);

  const caught = ((radius * R_EARTH_KM) / (2 * dist * AU_KM)) ** 2;
  const reflected = caught * (refl / 100);
  // marker on a log strip from 1 in 10^2 to 1 in 10^12
  const pos = Math.min(1, Math.max(0, (-Math.log10(Math.max(reflected, 1e-13)) - 2) / 10));

  // diagram: star at left, planet at a distance that follows the slider (log scale)
  const px = 70 + d.toPos(dist) * 250;
  const pr = 2 + (radius / 22) * 7;

  return (
    <div className="grid gap-5 p-4 sm:p-5">
      <svg viewBox="0 0 360 150" className="w-full" role="img" aria-label={`Diagram: light spreads out from a star in all directions. A planet at ${fmtAu(dist)} catches only the light that hits its small disk.`}>
        {[40, 75, 110, 145, 180, 215, 250].map((r, i) => (
          <circle key={r} cx="40" cy="75" r={r} fill="none" stroke="#f3b54a" strokeOpacity={0.3 - i * 0.035} strokeWidth="1" />
        ))}
        <line x1="40" y1="75" x2={px} y2={75 - pr} stroke="#63d2e8" strokeOpacity="0.55" strokeWidth="0.8" />
        <line x1="40" y1="75" x2={px} y2={75 + pr} stroke="#63d2e8" strokeOpacity="0.55" strokeWidth="0.8" />
        <circle cx="40" cy="75" r="16" fill="#ffd98a" />
        <circle cx={px} cy="75" r={pr} fill="#7f8ab8" stroke="#c9d0f0" strokeWidth="0.6" />
        <text x={px} y={75 + pr + 14} textAnchor="middle" fontSize="9" fill="#a0a8c8" fontFamily="ui-monospace, monospace">
          planet
        </text>
        <text x="40" y="112" textAnchor="middle" fontSize="9" fill="#a0a8c8" fontFamily="ui-monospace, monospace">
          star
        </text>
        <text x="352" y="14" textAnchor="end" fontSize="8.5" fill="#8f93a6" fontFamily="ui-monospace, monospace">
          not to scale
        </text>
      </svg>

      <div className="grid gap-4 md:grid-cols-3">
        <Slider label="Planet radius" value={radius} min={0.5} max={22} step={0.5} onChange={setRadius} format={(v) => `${v.toFixed(1)} × Earth`} hint="Jupiter is about 11 × Earth" />
        <Slider label="Distance from its star" value={d.toPos(dist)} min={0} max={1} step={0.005} onChange={(p) => setDist(d.fromPos(p))} format={() => fmtAu(dist)} hint="1 AU = Earth–Sun distance" />
        <Slider label="Light it reflects" value={refl} min={5} max={100} step={5} onChange={setRefl} format={(v) => `${v.toFixed(0)} %`} hint="the rest is absorbed and warms the planet" />
      </div>

      <Presets
        items={[
          { label: "Earth", apply: () => (setRadius(1), setDist(1), setRefl(30)) },
          { label: "Jupiter", apply: () => (setRadius(11), setDist(5.2), setRefl(50)) },
          { label: "A giant very close to its star", apply: () => (setRadius(11), setDist(0.03)) },
        ]}
      />

      <div className="grid gap-2 sm:grid-cols-2" aria-live="polite">
        <Stat label="Starlight the planet catches" value={<>1 part in {oneIn(1 / caught)}</>} sub={<Sci x={caught} />} tone="cyan" />
        <Stat label="Starlight it sends back out" value={<>1 part in {oneIn(1 / reflected)}</>} sub={<Sci x={reflected} />} tone="amber" />
      </div>

      <div>
        <div className="relative h-2 rounded-full bg-gradient-to-r from-amber/70 via-violet/50 to-ink-600">
          <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink-900 bg-paper" style={{ left: `${pos * 100}%` }} />
        </div>
        <div className="num mt-2 flex justify-between text-[0.68rem] text-paper-mute">
          <span>1 in 100</span>
          <span>1 in a million</span>
          <span>1 in a billion</span>
          <span>1 in a trillion</span>
        </div>
        <p className="mt-2 text-xs text-paper-mute">Each step to the right on this bar is ten times fainter.</p>
      </div>
    </div>
  );
}

export function SeparationLab() {
  const [ly, setLy] = useState(10);
  const [orbit, setOrbit] = useState(5.2);
  const sLy = logSlider(4, 1000);
  const sAu = logSlider(0.02, 30);

  const angleRad = (orbit * AU_KM) / (ly * LY_KM);
  const arcsec = angleRad * ARCSEC_PER_RAD;
  const BLUR = 0.05; // arcsec: sharpest detail of a 2.4 m space telescope in visible light
  const coinKm = 0.02 / angleRad / 1000; // distance at which a 2 cm coin looks this small
  const ratio = arcsec / BLUR;
  const merged = ratio < 1;

  // picture: star blur blob at the centre, planet offset by ratio × blob radius (clamped to the frame)
  const blob = 16;
  const off = Math.min(150, ratio * blob);

  return (
    <div className="grid gap-5 p-4 sm:p-5">
      <svg viewBox="0 0 360 110" className="w-full rounded-xl bg-ink-950" role="img" aria-label={merged ? "Sketch of the telescope image: the planet lies inside the star's blur, so the two cannot be told apart." : "Sketch of the telescope image: the planet lies outside the star's blur, but next to an enormously brighter star."}>
        <defs>
          <radialGradient id="sep-glare">
            <stop offset="0" stopColor="#fff6dc" />
            <stop offset="0.25" stopColor="#ffd98a" stopOpacity="0.9" />
            <stop offset="1" stopColor="#f3b54a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="120" cy="55" r={blob * 2.6} fill="url(#sep-glare)" opacity="0.5" />
        <circle cx="120" cy="55" r={blob} fill="url(#sep-glare)" />
        <circle cx="120" cy="55" r={blob} fill="none" stroke="#f4efe4" strokeOpacity="0.35" strokeDasharray="2 3" />
        <circle cx={120 + off} cy="55" r="2.2" fill="#63d2e8" />
        <text x="120" y="98" textAnchor="middle" fontSize="8.5" fill="#8f93a6" fontFamily="ui-monospace, monospace">
          dashed: the star’s blur
        </text>
        <text x="352" y="14" textAnchor="end" fontSize="8.5" fill="#8f93a6" fontFamily="ui-monospace, monospace">
          {ratio > 150 / blob ? "planet is further right than shown" : "planet drawn far brighter than real"}
        </text>
      </svg>

      <div className="grid gap-4 md:grid-cols-2">
        <Slider label="How far away the star is" value={sLy.toPos(ly)} min={0} max={1} step={0.005} onChange={(p) => setLy(sLy.fromPos(p))} format={() => `${ly < 20 ? ly.toFixed(1) : ly.toFixed(0)} light-years`} hint="the nearest stars are about 4 light-years away" />
        <Slider label="Planet’s distance from its star" value={sAu.toPos(orbit)} min={0} max={1} step={0.005} onChange={(p) => setOrbit(sAu.fromPos(p))} format={() => fmtAu(orbit)} hint="Jupiter: 5.2 AU" />
      </div>

      <Presets
        items={[
          { label: "Jupiter, 10 light-years away", apply: () => (setLy(10), setOrbit(5.2)) },
          { label: "Close-in giant, 400 light-years away", apply: () => (setLy(400), setOrbit(0.03)) },
        ]}
      />

      <div className="grid gap-2 sm:grid-cols-3" aria-live="polite">
        <Stat label="Gap as an angle" value={arcsec >= 0.01 ? arcsec.toFixed(2) : <Sci x={arcsec} />} unit="arcsec" sub="1 arcsec = 1/3600 of a degree" tone="cyan" />
        <Stat label="Same as a 2 cm coin seen from" value={coinKm >= 100 ? Math.round(coinKm).toLocaleString("en-US") : coinKm.toFixed(1)} unit="km" tone="amber" />
        <Stat label="Compared with the blur" value={merged ? "inside it" : `${ratio >= 10 ? ratio.toFixed(0) : ratio.toFixed(1)} × wider`} sub={merged ? "star and planet merge into one dot" : "separate, but in the star’s glare"} tone={merged ? "amber" : "violet"} />
      </div>
    </div>
  );
}
