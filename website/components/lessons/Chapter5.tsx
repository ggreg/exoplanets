"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import RadiusCompare from "@/components/astronomy/RadiusCompare";
import StellarDisk from "@/components/astronomy/StellarDisk";
import FoldedChart from "@/components/charts/FoldedChart";
import { chosenStellarRadius, fx, MeasurementGate, useStar } from "@/components/report/shared";
import TimingChart from "@/components/report/TimingChart";
import { Callout, DataTable, Stat } from "@/components/ui/Controls";
import Equation from "@/components/ui/Equation";
import Figure from "@/components/ui/Figure";
import { Prediction, Reflect, Reveal } from "@/components/ui/Questions";
import { binnedFold, convertRadius, planetRadius, type Measurement } from "@/lib/astronomy/measurement";
import type { Dataset } from "@/lib/datasets/lightcurve";
import type { StarInfo } from "@/lib/datasets/references";
import { useDataset } from "@/lib/state/analysis";
import { cleanedForMeasurement, runMeasurement } from "@/lib/state/measure";
import { updateProgress, useHydrated, useProgress, type Progress } from "@/lib/state/store";
import ChapterShell, { Section } from "./ChapterShell";

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="!mt-14">
      <div className="flex items-baseline gap-4">
        <span className="num text-sm text-cyan">0{n}</span>
        <h3 className="!mt-0 font-display text-[1.7rem] font-medium leading-tight text-paper">{title}</h3>
      </div>
      <div className="mt-4 [&>*+*]:mt-[1.15em]">{children}</div>
    </section>
  );
}

function StellarRadiusPicker({ p, star }: { p: Progress; star: StarInfo }) {
  const a = star.adopted_radius;
  const options = useMemo(() => {
    const seen = new Set<string>();
    const out: { value: number; err: number | null; citation: string }[] = [{ value: a.value_solar, err: 0.5 * (a.err_plus_solar + a.err_minus_solar), citation: `${a.citation} (default)` }];
    seen.add(String(a.value_solar));
    for (const r of star.other_published_radii) {
      if (seen.has(String(r.value_solar))) continue;
      seen.add(String(r.value_solar));
      out.push({ value: r.value_solar, err: r.err_solar, citation: r.citation });
    }
    return out;
  }, [star, a]);
  const current = p.stellarRadiusSolar ?? a.value_solar;
  const isListed = options.some((o) => o.value === current);
  const [custom, setCustom] = useState(isListed ? "" : String(current));
  return (
    <div className="panel p-5">
      <p className="eyebrow">The one outside ingredient</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <label className="block text-sm text-paper-dim">
          Published radius of the star WASP-18
          <select
            className="field mt-1.5"
            value={isListed ? String(current) : "custom"}
            onChange={(e) => {
              if (e.target.value === "custom") return;
              setCustom("");
              const v = parseFloat(e.target.value);
              updateProgress({ stellarRadiusSolar: v === a.value_solar ? null : v });
            }}
          >
            {options.map((o) => (
              <option key={o.value} value={String(o.value)}>
                {o.value} R☉{o.err != null ? ` ± ${o.err}` : ""} — {o.citation}
              </option>
            ))}
            {!isListed && <option value="custom">{current} R☉ — your own value</option>}
          </select>
        </label>
        <label className="block text-sm text-paper-dim">
          …or try your own value (R☉)
          <input
            className="field num mt-1.5"
            inputMode="decimal"
            placeholder="e.g. 1.30"
            value={custom}
            aria-describedby="rstar-help"
            onChange={(e) => {
              setCustom(e.target.value);
              const v = parseFloat(e.target.value);
              if (Number.isFinite(v) && v > 0.05 && v < 100) updateProgress({ stellarRadiusSolar: v });
            }}
          />
        </label>
      </div>
      <p id="rstar-help" className="mt-3 text-xs leading-relaxed text-paper-mute">
        These are measurements of the <em>star</em> — from its spectrum, its distance and stellar models — taken from the{" "}
        <a className="link" href={star.source_url} target="_blank" rel="noreferrer">
          NASA Exoplanet Archive
        </a>{" "}
        (retrieved {star.retrieved}). The default is the stellar radius of the archive’s default parameter set (
        <a className="link" href={a.url} target="_blank" rel="noreferrer">
          {a.citation}
        </a>
        ). R☉ means “radii of the Sun”.
      </p>
    </div>
  );
}

function DetrendTest({ data, p, m }: { data: Dataset; p: Progress; m: Measurement }) {
  const [rows, setRows] = useState<{ window: number; depth: number; duration: number }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = () => {
    setBusy(true);
    setError(null);
    setTimeout(() => {
      try {
        const cand = { period: m.periodDays, transitTime: m.t0Btjd, duration: m.durationHours / 24, source: "bls" as const };
        const out = [0.5, 1, 2].map((window) => {
          const r = runMeasurement(data, cand, { detrendWindowDays: window, clipSigma: p.processing?.clipSigma ?? 5, secondPass: true });
          return { window, depth: r.depth, duration: r.durationHours };
        });
        setRows(out);
      } catch (e) {
        setError(e instanceof Error ? e.message : "The test could not run.");
      }
      setBusy(false);
    }, 30);
  };
  const spread = rows ? (Math.max(...rows.map((r) => r.depth)) - Math.min(...rows.map((r) => r.depth))) / 2 : null;
  return (
    <div className="panel p-5">
      <p className="text-[0.95rem] text-paper-dim">
        <strong className="text-paper">Test a choice you made.</strong> The slow trend was removed with a running median over a 1-day window. Was that choice important? Re-measure the same transit with a shorter and a longer window:
      </p>
      <button type="button" className="btn mt-3" onClick={run} disabled={busy}>
        {busy ? "Re-measuring three times…" : rows ? "Run again" : "Re-measure with 0.5, 1 and 2-day windows"}
      </button>
      {error && <p className="mt-3 text-sm text-rose">{error}</p>}
      {rows && spread != null && (
        <div className="mt-4" aria-live="polite">
          <table className="sci">
            <thead>
              <tr>
                <th>Detrending window</th>
                <th className="num">Depth</th>
                <th className="num">Duration</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.window}>
                  <td>{r.window} day</td>
                  <td className="num">{(r.depth * 100).toFixed(4)} %</td>
                  <td className="num">{r.duration.toFixed(3)} h</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-sm text-paper-dim">
            The depth moves by about <span className="num text-paper">±{(spread * 1e6).toFixed(0)} ppm</span> depending on this choice — compared with a statistical precision of{" "}
            <span className="num text-paper">±{(m.depthPerTransitErr * 1e6).toFixed(0)} ppm</span>. {spread > m.depthPerTransitErr ? "Your choice matters more than the noise does." : "Here the choice matters less than the noise."}
          </p>
        </div>
      )}
    </div>
  );
}

function Measured({ p, m, data, star }: { p: Progress; m: Measurement; data: Dataset | null; star: StarInfo | null }) {
  const cleaned = useMemo(() => (data ? cleanedForMeasurement(data, m, p.processing ?? {}) : null), [data, m, p.processing]);
  const bins = useMemo(() => {
    if (!cleaned) return [];
    const b = binnedFold(cleaned.time, cleaned.flux, m.periodDays, m.t0Btjd, Math.round((m.periodDays * 24) / 0.25));
    const rows: (string | number)[][] = [];
    for (let i = 0; i < b.x.length; i++) {
      const h = b.x[i] * 24;
      if (Math.abs(h) <= 3 && b.count[i] > 0) rows.push([h.toFixed(2), b.y[i].toFixed(5), (b.e[i] * 1e6).toFixed(0), b.count[i]]);
    }
    return rows;
  }, [cleaned, m]);
  const rs = chosenStellarRadius(p, star);
  const radius = rs ? planetRadius(m.radiusRatio, rs.value) : null;
  const k = m.radiusRatio;
  const blsPeriod = p.candidate?.period ?? null;
  const periodErrSec = m.periodErrDays * 86400;
  const crowd = data?.meta.crowdsap;
  const radii = star ? [star.adopted_radius.value_solar, ...star.other_published_radii.map((r) => r.value_solar)] : [];
  const rLo = radii.length ? Math.min(...radii) : null;
  const rHi = radii.length ? Math.max(...radii) : null;
  const centreExcess = (m.boxDepth / m.depth - 1) * 100;

  return (
    <>
      <div className="not-prose grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Orbital period" value={m.periodDays.toFixed(6)} unit="d" tone="amber" />
        <Stat label="Transit depth" value={(m.depth * 100).toFixed(3)} unit="%" tone="cyan" />
        <Stat label="Duration" value={m.durationHours.toFixed(3)} unit="h" tone="violet" />
        <Stat label="Transits measured" value={m.nTransits} sub="one by one" />
      </div>
      <p className="text-sm text-paper-mute">
        Every number on this page was computed in your browser from the real TESS measurements, starting from the period <em>you</em> chose. Nothing here comes from a catalogue of planets.
      </p>

      <Step n={1} title="Orbital period — from 27 clocks instead of one">
        <p>
          The period search tried a grid of periods and picked the best: {blsPeriod ? <span className="num text-paper">{blsPeriod.toFixed(5)} d</span> : "your candidate"}. But a grid has a finite spacing. To do better, the transit shape was fitted to{" "}
          <strong>each of your {m.nTransits} transits separately</strong>, giving {m.nTransits} mid-times. If the object really orbits, those times must fall on a straight line: transit number × period. The slope of that line <em>is</em> the period.
        </p>
        <Equation block tex={String.raw`t_n = T_0 + n \, P`} label="Mid-time of transit number n. Fitting a straight line through all the transits gives P and T₀." />
        <Figure
          kind="real"
          title="Does the planet keep time?"
          caption={
            <>
              Each point is one real transit: how early or late it arrived compared with a perfectly regular schedule (the orange line). Bars are the timing uncertainty of each transit. The scatter is{" "}
              <span className="num">{(m.timingScatterMinutes * 60).toFixed(0)} s</span>.
            </>
          }
        >
          <TimingChart m={m} />
          <DataTable
            summary="Show the transit times as a table"
            head={["Transit n", "Mid-time [BTJD]", "± [min]", "Observed − predicted [min]"]}
            rows={m.transits.map((t, i) => [t.epoch, t.tMid.toFixed(5), (t.tMidErr * 1440).toFixed(2), m.ephemeris.residualsMinutes[i].toFixed(2)])}
          />
        </Figure>
        <div className="not-prose grid gap-3 sm:grid-cols-3">
          <Stat label="Period from the search grid" value={blsPeriod ? blsPeriod.toFixed(5) : "—"} unit="d" />
          <Stat label="Period from the straight line" value={m.periodDays.toFixed(6)} unit="d" tone="amber" sub={`± ${m.periodErrDays.toFixed(6)} d`} />
          <Stat label="That uncertainty is" value={periodErrSec < 10 ? periodErrSec.toFixed(2) : periodErrSec.toFixed(0)} unit="seconds" sub={`on an orbit of ${(m.periodDays * 24).toFixed(2)} hours`} />
        </div>
        <Reveal label="Why is the period so much more precise than any single transit time?">
          <p>
            Each mid-time is only good to a fraction of a minute. But the first and last transits are {fx((m.transits[m.transits.length - 1].epoch - m.transits[0].epoch) * m.periodDays, 1)} days apart, and that gap contains{" "}
            {m.transits[m.transits.length - 1].epoch - m.transits[0].epoch} orbits. An error of a few seconds on the total, shared between that many orbits, becomes a tiny error per orbit. The longer you watch, the better you know the period — which is why astronomers love long baselines.
          </p>
        </Reveal>
      </Step>

      <Step n={2} title="Transit depth — how much light goes missing">
        <p>
          Now fold every orbit on top of the others using your refined period, and fit the simplest sensible shape: a <strong>trapezoid</strong> — flat outside, sloping sides while the planet slides onto the disk, and a flat bottom. Its depth is your transit depth <Equation tex={String.raw`\delta`} />.
        </p>
        <Figure
          kind="real"
          title="Your folded transit and the fitted shape"
          caption={
            <>
              Grey-blue: all {m.nPointsInTransit.toLocaleString()} in-transit measurements plus their surroundings, folded at your period. Cyan dots: averages. Orange: the fitted trapezoid. Look closely at the bottom: the data are <em>curved</em>, the trapezoid is not.
            </>
          }
        >
          {cleaned ? (
            <FoldedChart
              time={cleaned.time}
              flux={cleaned.flux}
              period={m.periodDays}
              t0={m.t0Btjd}
              windowHours={4}
              fit={m.fit}
              height={340}
              ariaLabel={`Phase-folded real light curve within four hours of transit, with a trapezoid fit of depth ${(m.depth * 100).toFixed(3)} percent and duration ${m.durationHours.toFixed(2)} hours.`}
            />
          ) : (
            <p className="py-16 text-center text-sm text-paper-mute">Loading the observations…</p>
          )}
          <DataTable summary="Show the folded, averaged transit as a table" head={["Hours from centre", "Mean relative flux", "± [ppm]", "points"]} rows={bins} note="Averages in 15-minute phase bins." />
        </Figure>
        <div className="not-prose grid gap-3 sm:grid-cols-3">
          <Stat label="Depth of the fitted trapezoid" value={(m.depth * 100).toFixed(3)} unit="%" tone="cyan" sub={`= ${(m.depth * 1e6).toFixed(0)} parts per million`} />
          <Stat label="Depth at the very centre" value={(m.boxDepth * 100).toFixed(3)} unit="%" sub="mean of the central half of the transit" />
          <Stat label="Centre is deeper by" value={centreExcess.toFixed(1)} unit="%" sub="the curved bottom the trapezoid cannot follow" />
        </div>
        <p>
          Two honest estimates of “the depth” that differ by {Math.abs(centreExcess).toFixed(0)} %. Neither is wrong; they answer slightly different questions. Hold on to that discrepancy — it is a clue about the star, and it comes back in step 4.
        </p>
      </Step>

      <Step n={3} title="Transit duration — how long the crossing takes">
        <div className="not-prose grid gap-3 sm:grid-cols-3">
          <Stat label="Total duration T₁₄" value={m.durationHours.toFixed(3)} unit="h" tone="violet" sub="first contact to last contact" />
          <Stat label="Ingress (and egress)" value={(m.ingressHours * 60).toFixed(0)} unit="min" sub="planet sliding onto the disk" />
          <Stat label="Fraction of the orbit in transit" value={((m.durationHours / 24 / m.periodDays) * 100).toFixed(1)} unit="%" />
        </div>
        <p>
          The duration is set by how fast the planet moves and how long its path across the disk is — across the middle takes longer than a cut near the edge. The <strong>ingress</strong> time is the time the planet’s own disk takes to cross the star’s edge, so it depends on the planet’s size: a bigger planet takes longer to slide on.
        </p>
        <p>
          Spending {((m.durationHours / 24 / m.periodDays) * 100).toFixed(0)} % of every orbit in transit is a lot. It tells you, before any further calculation, that this object orbits <em>very</em> close to its star.
        </p>
      </Step>

      <Step n={4} title="Radius ratio — the planet compared with its star">
        <p>If the star were a uniformly bright disk and the planet a dark disk in front of it, the fraction of light blocked would simply be the ratio of the two areas:</p>
        <Equation block tex={String.raw`\delta \approx \left(\frac{R_p}{R_\star}\right)^{2} \qquad\Longrightarrow\qquad k \equiv \frac{R_p}{R_\star} \approx \sqrt{\delta}`} label="Transit depth is approximately the radius ratio squared." />
        <div className="not-prose grid gap-3 sm:grid-cols-3">
          <Stat label="Your depth δ" value={m.depth.toFixed(5)} sub={`${(m.depth * 100).toFixed(3)} %`} />
          <Stat label="Radius ratio k = √δ" value={k.toFixed(4)} tone="amber" sub={`± ${m.radiusRatioErr.toFixed(4)} (noise only)`} />
          <Stat label="In words" value={`1 / ${(1 / k).toFixed(1)}`} sub="of the star’s width" />
        </div>
        <Callout title="Three assumptions hiding in that ≈ sign" tone="amber">
          <ol className="space-y-2">
            <li>
              <strong>The planet is dark.</strong> It adds no light of its own. Fine at this precision.
            </li>
            <li>
              <strong>No “third light”.</strong> All the measured light comes from WASP-18. If a neighbouring star leaked into the same pixels, the dip would look shallower than it is. The pipeline estimates that{" "}
              {crowd != null ? <span className="num text-paper">{(crowd * 100).toFixed(1)} %</span> : "almost all"} of the light in the aperture is from the target (its “crowding metric”) and has already corrected the light curve for the rest.
            </li>
            <li>
              <strong>The star is uniformly bright.</strong> It is not. Stars look brighter at the centre of their disk and dimmer at the edge — <em>limb darkening</em>. A planet crossing the bright middle blocks more than its “fair share”. That is the curved bottom you saw in step 2, and it means √δ is only approximately the radius ratio.
            </li>
          </ol>
        </Callout>
        <Prediction
          id="ch5-limb-darkening"
          prompt="A planet crosses near the centre of a limb-darkened star. Compared with the simple formula (Rp/R*)², its mid-transit depth will be…"
          choices={[
            { value: "deeper", label: "Deeper than the formula" },
            { value: "same", label: "Exactly the formula" },
            { value: "shallower", label: "Shallower than the formula" },
            { value: "depends", label: "It cannot be predicted" },
          ]}
          correct="deeper"
          explanation={
            <>
              <p>
                <strong>Deeper.</strong> The centre of the disk is the brightest part, so covering a patch there removes more light than covering the same area of an “average” patch. Near the edge it is the other way round. Test it below: switch limb darkening on, then move the crossing from the centre (b = 0) towards the edge (b → 1).
              </p>
              <p>So a depth measured near mid-transit, pushed through √δ, gives a radius ratio that is a little too large. Professional analyses fit a limb-darkened transit model instead of a trapezoid for exactly this reason.</p>
            </>
          }
        />
        <Figure
          kind="illustration"
          title="A star you can adjust"
          caption="Exact geometry, not data: the depth a dark disk produces in front of a uniform or a limb-darkened star. The limb-darkening strength is an illustrative value, not a measurement of WASP-18."
        >
          <StellarDisk measuredK={k} />
        </Figure>
      </Step>

      <Step n={5} title="Planet radius — from a ratio to a real size">
        <p>
          A ratio is not a size. To know how big the planet <em>is</em>, you need to know how big the star is — and the transit cannot tell you that. This is the one place where your investigation borrows a number from other astronomers.
        </p>
        {star ? <StellarRadiusPicker p={p} star={star} /> : <p className="text-sm text-paper-mute">Loading stellar properties…</p>}
        {rs && radius && (
          <>
            <Equation block tex={String.raw`R_p = k \times R_\star = ${k.toFixed(4)} \times ${rs.value}\,R_\odot = ${radius.solar.toFixed(4)}\,R_\odot`} label={`Using the stellar radius from ${rs.citation}.`} />
            <div className="not-prose overflow-x-auto">
              <table className="sci" aria-label="Your planet radius in different units">
                <thead>
                  <tr>
                    <th>Unit</th>
                    <th className="num">Your planet</th>
                    <th>How the conversion works</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Solar radii</td>
                    <td className="num text-paper">{radius.solar.toFixed(4)} R☉</td>
                    <td>k × R★</td>
                  </tr>
                  <tr>
                    <td>Jupiter radii</td>
                    <td className="num text-amber">{radius.jupiter.toFixed(3)} R_Jup</td>
                    <td>
                      1 R☉ = <span className="num">{convertRadius(1, "sun", "jupiter").toFixed(3)}</span> R_Jup
                    </td>
                  </tr>
                  <tr>
                    <td>Earth radii</td>
                    <td className="num text-paper">{radius.earth.toFixed(1)} R⊕</td>
                    <td>
                      1 R_Jup = <span className="num">{convertRadius(1, "jupiter", "earth").toFixed(2)}</span> R⊕
                    </td>
                  </tr>
                  <tr>
                    <td>Kilometres</td>
                    <td className="num text-paper">{Math.round(radius.km).toLocaleString()} km</td>
                    <td>
                      1 R☉ = <span className="num">{convertRadius(1, "sun", "km").toLocaleString()}</span> km
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <Figure kind="illustration" title="To scale" caption="Drawn to scale from your radius ratio and the chosen stellar radius. Sizes only — the distances between the bodies are not to scale.">
              <RadiusCompare stellarRadiusSolar={rs.value} radiusRatio={k} />
            </Figure>
            <p>
              An object {radius.jupiter >= 1 ? "larger than" : "about the size of"} Jupiter, circling its star in {(m.periodDays * 24).toFixed(1)} hours. Astronomers call this kind of world a <strong>hot Jupiter</strong>: a giant planet on a scorchingly close orbit. Nothing like it exists in our Solar System.
            </p>
          </>
        )}
      </Step>

      <Section title="What the transit cannot tell you" kicker="Know the limits">
        <p>
          It is tempting to say “a planet {radius ? radius.jupiter.toFixed(1) : "about one"} times the size of Jupiter — so, a gas giant”. Careful. You have measured a <strong>size</strong>. You have not measured a <strong>mass</strong>.
        </p>
        <p>
          That matters more than it sounds. Because of the way matter squeezes under its own gravity, a gas-giant planet, a <em>brown dwarf</em> dozens of times heavier, and even the very smallest stars are all <em>roughly the size of Jupiter</em>. A transit alone cannot tell them apart.
        </p>
        <ul>
          <li>
            <strong>Mass</strong> comes from a different measurement: the star’s tiny back-and-forth wobble as the companion tugs on it, seen as a shifting of the star’s spectral lines (the <em>radial-velocity</em> method).
          </li>
          <li>
            <strong>Density</strong> = mass ÷ volume. Only with both mass and radius can you say whether something is puffy gas or dense rock.
          </li>
          <li>
            <strong>Composition</strong> is harder still: even a known density does not single out one recipe of gas, ice and rock.
          </li>
        </ul>
        <Callout title="So what have you actually shown?" tone="violet">
          <p>
            That something dark, about a tenth the width of WASP-18, passes in front of it every {m.periodDays.toFixed(3)} days, like clockwork. Calling it a <em>planet</em> needs more evidence — the subject of the next chapter.
          </p>
        </Callout>
      </Section>

      <Section title="How sure are you?" kicker="Two kinds of uncertainty">
        <p>
          Every measurement deserves the follow-up question: <em>…give or take how much?</em> There are two very different answers, and confusing them is one of the most common mistakes in science.
        </p>
        <h3>1 · Numerical precision — the noise</h3>
        <p>If you could repeat the same observation with different random noise, how much would the answer wobble? More data shrinks this kind of uncertainty.</p>
        <div className="not-prose grid gap-3 sm:grid-cols-3">
          <Stat label="Depth, from the fit" value={`± ${(m.depthFormalErr * 1e6).toFixed(0)}`} unit="ppm" sub="formal error of the least-squares fit" />
          <Stat label="Depth, transit to transit" value={`± ${(m.depthPerTransitErr * 1e6).toFixed(0)}`} unit="ppm" sub={`scatter of ${m.nTransits} individual depths ÷ √${m.nTransits}`} />
          <Stat label="Period" value={`± ${periodErrSec < 10 ? periodErrSec.toFixed(2) : periodErrSec.toFixed(0)}`} unit="s" sub="from the straight-line fit" />
        </div>
        <p>
          On a depth of {(m.depth * 1e6).toFixed(0)} ppm, that is a precision of about {((m.depthPerTransitErr / m.depth) * 100).toFixed(1)} %. Superb. And misleading, if you stop here.
        </p>
        <Figure kind="real" title="Do all transits agree?" caption="The depth of each individual transit (points, with uncertainties) against the depth fitted to all of them together (orange line). If transits differed from one another by more than their error bars, something would be changing — or wrong.">
          <TimingChart m={m} quantity="depth" height={220} />
        </Figure>
        <h3>2 · Physical and systematic uncertainty — the assumptions</h3>
        <p>How much could the answer be <em>shifted</em> by the choices and simplifications in the method? More data of the same kind does not help.</p>
        <ul>
          <li>
            <strong>The star’s radius.</strong>{" "}
            {rLo != null && rHi != null && rs ? (
              <>
                Published values for WASP-18 run from <span className="num text-paper">{rLo}</span> to <span className="num text-paper">{rHi}</span> R☉. With your radius ratio, that alone moves the planet from{" "}
                <span className="num text-paper">{planetRadius(k, rLo).jupiter.toFixed(2)}</span> to <span className="num text-paper">{planetRadius(k, rHi).jupiter.toFixed(2)}</span> R_Jup — about ±
                {(((rHi - rLo) / 2 / rs.value) * 100).toFixed(0)} %, dozens of times larger than the noise.
              </>
            ) : (
              "Published values differ by several percent, and the planet’s radius inherits that directly."
            )}
          </li>
          <li>
            <strong>Limb darkening.</strong> The trapezoid ignores it. Your own data show the size of the effect: the centre of the transit is {Math.abs(centreExcess).toFixed(0)} % deeper than the best flat-bottomed fit. The radius ratio is uncertain at the level of a few percent because of the model, not the noise.
          </li>
          <li>
            <strong>Detrending.</strong> You removed a slow trend before measuring. A different window gives a slightly different depth.
          </li>
        </ul>
        {data && <DetrendTest data={data} p={p} m={m} />}
        <Callout title="The lesson" tone="cyan">
          <p>
            Your <strong>precision</strong> is a fraction of a percent. Your <strong>accuracy</strong> is limited to several percent by what you assumed about the star. Quoting only the small number would be honest arithmetic and dishonest science.
          </p>
        </Callout>
      </Section>

      <Prediction
        id="ch5-star-bigger"
        prompt="Suppose the star is really 10 % larger than the value you used. What happens to your planet’s radius, and to the radius ratio k?"
        choices={[
          { value: "both", label: "Both grow by 10 %" },
          { value: "radius", label: "Planet radius grows 10 %; k stays the same" },
          { value: "k", label: "k grows 10 %; planet radius stays the same" },
          { value: "neither", label: "Neither changes" },
        ]}
        correct="radius"
        explanation={
          <p>
            The ratio <strong>k comes straight from the light curve</strong> and does not care how big the star is. The planet’s radius is k × R★, so it scales exactly with the star. This is why exoplanet astronomers say “know thy star”: every planet radius ever published is really a statement about the star as well. Try it with the stellar-radius menu in step 5.
          </p>
        }
      />

      <Reflect
        id="ch5-biggest-uncertainty"
        prompt="Which single improvement would make your planet radius most trustworthy — more TESS data, a better stellar radius, or a better transit model? Why?"
        hint="Use the numbers from “How sure are you?” to argue your case."
        rows={4}
      />

      <p>
        You now have a period, a depth, a duration, a radius ratio and a radius — each with an honest account of how well you know it. Time to find out how they compare with what professional astronomers have published.{" "}
        <Link href="/chapter/6/">Chapter 6: Verify the Discovery →</Link>
      </p>
    </>
  );
}

export default function Chapter5() {
  const p = useProgress();
  const hydrated = useHydrated();
  const { data, error } = useDataset();
  const { star } = useStar();
  const m = hydrated ? p.measurement : null;
  return (
    <ChapterShell
      n={5}
      lede={
        <>
          You found a dip that repeats. Now make it give up its numbers: how often, how deep, how long — and from those, how big the hidden object is. Along the way you will meet the difference between being <em>precise</em> and being <em>right</em>.
        </>
      }
    >
      {error && <p className="text-rose">{error}</p>}
      {!hydrated ? <p className="text-paper-mute">Loading your results…</p> : m ? <Measured p={p} m={m} data={data} star={star} /> : <Unmeasured p={p} data={data} />}
    </ChapterShell>
  );
}

function Unmeasured({ p, data }: { p: Progress; data: Dataset | null }) {
  return (
    <>
      <p>
        This chapter turns <strong>your</strong> transit into five numbers: orbital period, transit depth, transit duration, the planet-to-star radius ratio, and finally the planet’s radius. All five are computed from the real TESS light curve, starting from the period you found.
      </p>
      <MeasurementGate p={p} data={data} what="measure" />
      <Section title="What you will do here">
        <ol>
          <li>Refine the period by timing every individual transit.</li>
          <li>Fit a transit shape to the folded light curve and read off its depth.</li>
          <li>Measure how long the crossing lasts.</li>
          <li>
            Turn depth into a radius ratio with <Equation tex={String.raw`\delta \approx (R_p/R_\star)^2`} /> — and learn what that formula assumes.
          </li>
          <li>Use an independently measured stellar radius to get the planet’s size in Jupiter and Earth radii.</li>
        </ol>
        <p>While you are here, you can already explore how a planet’s size and path set the depth of its transit:</p>
        <Figure kind="illustration" title="A star you can adjust" caption="Exact geometry, not data. The limb-darkening strength is an illustrative value.">
          <StellarDisk />
        </Figure>
      </Section>
    </>
  );
}
