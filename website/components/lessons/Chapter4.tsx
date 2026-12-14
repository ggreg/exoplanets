"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import FoldedChart from "@/components/charts/FoldedChart";
import DipList, { manualEstimate } from "@/components/mission-control/DipList";
import LightCurveExplorer from "@/components/mission-control/LightCurveExplorer";
import PeriodSearch from "@/components/mission-control/PeriodSearch";
import { Callout, Slider, Stat } from "@/components/ui/Controls";
import Equation from "@/components/ui/Equation";
import Figure from "@/components/ui/Figure";
import { Prediction, Reflect } from "@/components/ui/Questions";
import { useCleaned, useDataset } from "@/lib/state/analysis";
import { measureAndStore } from "@/lib/state/measure";
import { updateProgress, useHydrated, useProgress } from "@/lib/state/store";
import ChapterShell, { Section } from "./ChapterShell";
import { DataLoading } from "./Loading";

/** Schematic of what BLS does at one trial period. Geometry is exact for the drawn numbers. */
function BoxDiagram() {
  const pts: [number, number][] = [];
  // deterministic pseudo-scatter so the drawing is identical on server and client
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647), s / 2147483647 - 0.5);
  for (let i = 0; i < 150; i++) {
    const x = i / 149;
    const inBox = x > 0.42 && x < 0.58;
    pts.push([x, (inBox ? 0.62 : 0.3) + rnd() * 0.12]);
  }
  const X = (x: number) => 30 + x * 440;
  const Y = (y: number) => 20 + y * 150;
  return (
    <svg viewBox="0 0 500 200" className="w-full" role="img" aria-label="Schematic: folded brightness points with a box-shaped dip fitted to them. Outside the box the level is high, inside it is lower by the depth.">
      <line x1="30" y1="170" x2="470" y2="170" stroke="rgba(160,168,200,0.45)" />
      <line x1="30" y1="20" x2="30" y2="170" stroke="rgba(160,168,200,0.45)" />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={X(x)} cy={Y(y)} r="2" fill="rgba(185,198,255,0.6)" />
      ))}
      <path d={`M${X(0)},${Y(0.3)} H${X(0.42)} V${Y(0.62)} H${X(0.58)} V${Y(0.3)} H${X(1)}`} fill="none" stroke="#f3b54a" strokeWidth="2.2" />
      <line x1={X(0.64)} y1={Y(0.3)} x2={X(0.64)} y2={Y(0.62)} stroke="#63d2e8" markerStart="url(#a)" markerEnd="url(#a)" />
      <text x={X(0.655)} y={Y(0.48)} fill="#63d2e8" fontSize="12" fontFamily="var(--font-mono)">
        depth
      </text>
      <line x1={X(0.42)} y1={Y(0.74)} x2={X(0.58)} y2={Y(0.74)} stroke="#a895ff" />
      <text x={X(0.5)} y={Y(0.86)} fill="#a895ff" fontSize="12" textAnchor="middle" fontFamily="var(--font-mono)">
        duration
      </text>
      <text x={X(0.02)} y={Y(0.16)} fill="#9ba0b6" fontSize="11" fontFamily="var(--font-mono)">
        brightness, folded at one trial period
      </text>
      <text x={X(0.5)} y="194" fill="#9ba0b6" fontSize="11" textAnchor="middle" fontFamily="var(--font-mono)">
        phase within the trial period →
      </text>
    </svg>
  );
}

export default function Chapter4() {
  const { data, error } = useDataset();
  const cleaned = useCleaned(data);
  const p = useProgress();
  const hydrated = useHydrated();
  const marks = useMemo(() => (hydrated ? p.markedDips : []), [hydrated, p.markedDips]);
  const est = useMemo(() => manualEstimate(marks), [marks]);
  const [trial, setTrial] = useState<number | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const candidate = hydrated ? p.candidate : null;
  const measurement = hydrated ? p.measurement : null;

  // remember the manual estimate
  useEffect(() => {
    if (!hydrated) return;
    const v = est ? est.period : null;
    if (v !== p.manualPeriod) updateProgress({ manualPeriod: v });
  }, [est, hydrated, p.manualPeriod]);

  const trialP = trial ?? est?.period ?? 1.0;
  const trialT0 = est?.t0 ?? marks[0] ?? (cleaned ? cleaned.time[0] : 0);

  const adopt = () => {
    if (!data || !candidate) return;
    setStatus("Measuring…");
    setTimeout(() => {
      const r = measureAndStore(data, candidate);
      setStatus(r.error);
    }, 30);
  };
  const measuredThis = measurement && candidate && Math.abs(measurement.periodDays / candidate.period - 1) < 0.01;

  return (
    <ChapterShell
      n={4}
      lede={
        <>
          A planet is a clock. It returns to the same point of its orbit after exactly one <strong>orbital period</strong>, every time, for millions of years. If the dips you marked come from a planet, they must keep perfect time. Let’s find out — first
          by hand, then with the algorithm astronomers actually use.
        </>
      }
    >
      <Section title="Estimate the period by hand" kicker="Step 1">
        <p>
          Here are the dips you marked in Chapter 3. Look at the <strong>gaps</strong> between consecutive ones. If something periodic is going on, the gaps should all be the same — or whole multiples of the same number, wherever you (or the telescope)
          missed a dip.
        </p>
        <Figure kind="real" title="Your dips and the gaps between them" caption="You can add or remove marks here as well: pick “Mark dips” and click on the light curve.">
          {data && cleaned ? (
            <>
              <LightCurveExplorer data={data} cleaned={cleaned} marks={marks} onMarksChange={(m) => updateProgress({ markedDips: m })} defaultVersion="flat" versions={["raw", "flat"]} tools={["pan", "mark"]} defaultTool="mark" showStats={false} height={260} />
              <div className="mt-5">
                <DipList marks={marks} onChange={(m) => updateProgress({ markedDips: m })} showDates={false} />
              </div>
            </>
          ) : (
            <DataLoading error={error} height={260} />
          )}
        </Figure>
        <p>
          The method in the table is simple: take the <em>shortest</em> gap as one orbit, count how many orbits separate each pair of dips, and draw the best straight line through “dip time against orbit number”. The slope of that line is the period.
        </p>
        <Prediction
          id="ch4-missed-dip"
          prompt="You skip one dip without noticing. What does the gap between its two neighbours look like?"
          choices={[
            { value: "same", label: "The same as every other gap" },
            { value: "double", label: "Twice the usual gap" },
            { value: "half", label: "Half the usual gap" },
            { value: "random", label: "Some random value" },
          ]}
          correct="double"
          explanation={
            <p>
              Skipping a dip leaves a gap of exactly <strong>two</strong> periods. That is useful, not harmful: a gap that is a whole multiple of the others is strong evidence of a clock. Look at the gap across the missing data in the middle of the
              light curve — it should be about three times the usual one.
            </p>
          }
        />
      </Section>

      <Section title="Fold the light curve" kicker="Step 2">
        <p>
          Here is a better test of a period than staring at gaps. Cut the light curve into pieces exactly one trial period long and <strong>stack them on top of each other</strong>. This is called <strong>phase folding</strong>.
        </p>
        <ul>
          <li>If the trial period is right, every dip lands at the same place: they pile up into one sharp, deep feature.</li>
          <li>If it is slightly wrong, each orbit lands a little further along, and the dips smear into a blur.</li>
        </ul>
        <p>Drag the slider slowly. Watch the points glide, and find the period that makes the transit snap into focus.</p>
        <Figure
          kind="real"
          title="Fold it yourself"
          caption="All cleaned measurements, wrapped at the trial period you choose. The cyan dots are averages. The starting value is your own manual estimate (or 1 day if you have not marked dips)."
        >
          {cleaned ? (
            <>
              <div className="mb-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                <Slider label="Trial period" value={trialP} min={Math.max(0.3, (est?.period ?? 1) - 0.1)} max={(est?.period ?? 1) + 0.1} step={0.0002} onChange={setTrial} format={(v) => `${v.toFixed(4)} days`} />
                <div className="flex gap-2">
                  <button type="button" className="btn btn-sm" onClick={() => setTrial(trialP * 2)}>
                    × 2
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => setTrial(trialP / 2)}>
                    ÷ 2
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => setTrial(null)} disabled={trial === null}>
                    Reset
                  </button>
                </div>
              </div>
              <FoldedChart time={cleaned.time} flux={cleaned.flux} period={trialP} t0={trialT0} windowHours={null} height={300} ariaLabel={`Light curve folded at a trial period of ${trialP.toFixed(4)} days.`} />
            </>
          ) : (
            <DataLoading error={error} />
          )}
        </Figure>
        <Callout title="How sensitive is it?" tone="cyan">
          <p>
            Move the slider by just <span className="num">0.002</span> days — under three minutes. Over the ~29 orbits in this dataset that error accumulates to more than an hour, and the dip visibly broadens. Many orbits make a period measurement very
            precise. That is the lever you will use in Chapter 5.
          </p>
        </Callout>
      </Section>

      <Section title="Let an algorithm do the folding" kicker="Step 3 · Box Least Squares">
        <p>
          You just tested a handful of periods by eye. A computer can test a hundred thousand, and judge each fairly. The standard tool is <strong>Box Least Squares</strong> (BLS), introduced by Kovács, Zucker and Mazeh in 2002. It does exactly what
          you did, systematically:
        </p>
        <ol>
          <li>Pick a trial period and fold the light curve.</li>
          <li>
            Slide a <strong>box-shaped dip</strong> across the folded data, trying several widths (transit durations).
          </li>
          <li>
            For the best box, measure how much better “flat line with a box cut out” fits than “flat line”. That number is the <strong>power</strong> at this period.
          </li>
          <li>Repeat for every trial period. Plot power against period: the result is a <strong>periodogram</strong>.</li>
        </ol>
        <Figure kind="illustration" title="What BLS fits at each trial period" caption="A schematic, not data: BLS replaces the folded points by two levels — inside the box and outside — and asks how significant the difference is.">
          <BoxDiagram />
        </Figure>
        <p>For a box, the score has a simple form. If the average brightness inside the box is lower than outside by a depth δ, and the uncertainty of that difference is σ, then</p>
        <Equation block tex="\text{power} \;=\; \tfrac{1}{2}\left(\frac{\delta}{\sigma_\delta}\right)^{2}" label="The more points fall in the box, and the deeper it is compared with the noise, the higher the power." />

        <h3>Choosing where to search</h3>
        <p>A search needs limits, and they should come from physics and from the data — never from the answer you hope for:</p>
        <ul>
          <li>
            <strong>Shortest period: 0.5 days.</strong> Much shorter and a planet would be orbiting practically inside a Sun-like star.
          </li>
          <li>
            <strong>Longest period: about a third of the observing time.</strong> You need at least three dips to believe a rhythm.
          </li>
          <li>
            <strong>Durations of 1 to 2 hours</strong> (longer ones are added automatically if you raise the shortest period). Close-in planets cross Sun-like stars in a few hours; a transit can never last more than a small fraction of the orbit.
          </li>
          <li>
            <strong>Resolution:</strong> trial periods are spaced so that, between neighbours, the last transit in the dataset shifts by only a fraction of the shortest duration. “Fine” is five times denser than “Coarse”.
          </li>
        </ul>
        <Callout title="What is fixed and what you control" tone="violet">
          <p>
            The search below is a real BLS computation running in your browser on the real measurements — the same method, grid rule and scoring as the Astropy implementation used in the notebook (and tested to give the same answer). To keep it fast
            it runs on <strong>10-minute averages</strong> of the cleaned light curve; Mission Control lets you run it on every 2-minute point. The algorithm has never been told anything about WASP-18.
          </p>
        </Callout>

        <Prediction
          id="ch4-peaks"
          prompt="If the true period is P, at which OTHER trial periods do you expect the periodogram to show peaks?"
          choices={[
            { value: "none", label: "None: only at P" },
            { value: "mult", label: "At 2P, 3P, 4P … (and weaker ones at fractions)" },
            { value: "random", label: "At random unrelated periods" },
            { value: "all", label: "Everywhere equally" },
          ]}
          correct="mult"
          explanation={
            <p>
              Fold at <strong>2P</strong> and the dips still line up — you just get two of them per fold. The same at 3P, 4P… These echoes are called <strong>harmonics</strong> or <strong>aliases</strong>. Folding at P/2 puts every transit at the same
              place too, but half the folded “orbits” contain no dip, so the average signal is diluted. Run the search and see.
            </p>
          }
        />

        <Figure
          kind="real"
          wide
          title="BLS period search"
          caption="Computed live from the real WASP-18 light curve. Click any peak (or a “Fold” button) to fold the data at that period; the folded view updates immediately."
        >
          {cleaned ? (
            <PeriodSearch cleaned={cleaned} candidate={candidate} onCandidate={(c) => updateProgress({ candidate: c })} onSearched={(s) => updateProgress({ bls: s })} manualPeriod={hydrated ? p.manualPeriod : null} />
          ) : (
            <DataLoading error={error} />
          )}
        </Figure>
      </Section>

      <Section title="Which peak is the real one?" kicker="Step 4 · Aliases">
        <p>After a search you will see a family of peaks at simple multiples of one period. They are one signal seen through different folds — not several planets. Choosing among them takes three checks, all visible in the figure above:</p>
        <ul>
          <li>
            <strong>Fold at twice the period.</strong> A true planet shows <em>two identical dips</em> half a cycle apart. That means the shorter period already explains everything.
          </li>
          <li>
            <strong>Fold at half the period.</strong> If dips appear at only <em>some</em> of the stacked positions and the feature becomes shallower and blurred, the half period is wrong.
          </li>
          <li>
            <strong>Compare odd and even transits.</strong> If the “planet” were really two stars eclipsing each other with a period twice as long, alternate dips would usually differ in depth. The <em>odd vs even</em> tile tells you how many σ apart
            they are; below 3σ is no difference.
          </li>
        </ul>
        <p>
          And one more, the strongest of all: <strong>count the repeats.</strong> One dip is an anecdote. Three is a candidate. Twenty-seven identical dips arriving on schedule to within seconds is a clock.
        </p>

        <div className="panel my-8 p-5 sm:p-6">
          <p className="eyebrow text-amber">Decision</p>
          <p className="mt-2 font-display text-xl text-paper">Adopt a candidate period</p>
          {candidate ? (
            <>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Selected period" value={candidate.period.toFixed(5)} unit="d" tone="amber" />
                <Stat label="Your manual estimate" value={p.manualPeriod ? p.manualPeriod.toFixed(4) : "—"} unit={p.manualPeriod ? "d" : undefined} sub={p.manualPeriod ? `${(Math.abs(p.manualPeriod - candidate.period) * 1440).toFixed(1)} min apart` : "mark dips above"} />
                <Stat label="Box duration" value={(candidate.duration * 24).toFixed(1)} unit="h" />
                <Stat label="Status" value={measuredThis ? "measured" : "not measured"} tone={measuredThis ? "cyan" : "paper"} />
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="button" className="btn btn-primary" onClick={adopt} disabled={!data || status === "Measuring…"}>
                  {measuredThis ? "Measure again" : "Adopt this period and measure the transit"}
                </button>
                {measuredThis && (
                  <Link href="/chapter/5/" className="btn">
                    Continue to Chapter 5 →
                  </Link>
                )}
              </div>
              {status && (
                <p role="status" className="mt-3 text-sm text-amber">
                  {status}
                </p>
              )}
              {measuredThis && measurement && (
                <p className="mt-3 text-sm text-paper-dim" aria-live="polite">
                  Measured <span className="num text-paper">{measurement.nTransits}</span> individual transits. Refined period:{" "}
                  <span className="num text-paper">
                    {measurement.periodDays.toFixed(6)} ± {measurement.periodErrDays.toFixed(6)} d
                  </span>
                  . Chapter 5 explains where these numbers come from.
                </p>
              )}
            </>
          ) : (
            <p className="mt-2 text-sm text-paper-mute">Run the search and select a peak first.</p>
          )}
        </div>

        <Reflect
          id="ch4-why-this-peak"
          prompt="Which period did you adopt, and what is your evidence that it is the true one rather than half or double?"
          hint="Mention what you saw when folding at ½× and 2×, and the odd/even comparison."
        />
      </Section>
    </ChapterShell>
  );
}
