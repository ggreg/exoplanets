"use client";
import Link from "next/link";
import { useState } from "react";
import DipList from "@/components/mission-control/DipList";
import LightCurveExplorer from "@/components/mission-control/LightCurveExplorer";
import { Callout } from "@/components/ui/Controls";
import Figure from "@/components/ui/Figure";
import { Prediction, Reflect, Reveal } from "@/components/ui/Questions";
import { describeQuality } from "@/lib/astronomy/processing";
import { useCleaned, useDataset } from "@/lib/state/analysis";
import { updateProgress, useHydrated, useProgress } from "@/lib/state/store";
import ChapterShell, { Section } from "./ChapterShell";
import { DataLoading } from "./Loading";

export default function Chapter3() {
  const { data, error } = useDataset();
  const cleaned = useCleaned(data);
  const p = useProgress();
  const hydrated = useHydrated();
  const marks = hydrated ? p.markedDips : [];
  const [focus, setFocus] = useState<[number, number] | null>(null);
  const setMarks = (m: number[]) => updateProgress({ markedDips: m });

  const flagCounts = (() => {
    if (!data) return [];
    const m = new Map<number, number>();
    for (let i = 0; i < data.quality.length; i++) if (data.quality[i]) m.set(data.quality[i], (m.get(data.quality[i]) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  })();

  return (
    <ChapterShell
      n={3}
      lede={
        <>
          Between 23 August and 20 September 2018, TESS measured the brightness of the star WASP-18 every two minutes. Those measurements are below — all 18,699 of them, exactly as they sit in NASA’s archive. Your job is to look, carefully, before
          anyone tells you what is there.
        </>
      }
    >
      <Section title="The evidence" kicker="Real observations">
        <p>
          This is a <strong>light curve</strong>: brightness on the vertical axis, time on the horizontal. Each dot is one two-minute exposure. Time is counted in days on a clock called <strong>BTJD</strong> — days since a fixed moment, corrected so
          that it does not matter where TESS was in its orbit when the light arrived.
        </p>
        <p>Start with the raw pipeline values. Zoom in. Hover over points. Switch versions and units. Take your time — astronomers call this “getting to know your data”, and it is never skipped.</p>

        <Figure
          kind="real"
          wide
          title="WASP-18 · TESS Sector 2"
          caption={
            data ? (
              <>
                {data.meta.flux_column} from the SPOC pipeline, file <span className="num">{data.meta.filename}</span>, TIC {data.meta.tic_id}, observed {String(data.meta.date_obs_start).slice(0, 10)} to {String(data.meta.date_obs_end).slice(0, 10)}. Source: NASA
                TESS / MAST. <Link href="/method/">Provenance and processing</Link>.
              </>
            ) : null
          }
        >
          {data && cleaned ? (
            <LightCurveExplorer data={data} cleaned={cleaned} marks={marks} onMarksChange={setMarks} focusDomain={focus} height={400} />
          ) : (
            <DataLoading error={error} height={400} />
          )}
        </Figure>

        <Prediction
          id="ch3-first-look"
          prompt="Before you mark anything: what is the most striking feature of this light curve?"
          choices={[
            { value: "flat", label: "It is flat: nothing but random scatter" },
            { value: "dips", label: "Narrow downward spikes, far below the main band" },
            { value: "wave", label: "A slow wave that rises and falls over weeks" },
            { value: "up", label: "Sudden upward flashes" },
          ]}
          correct="dips"
          explanation={
            <>
              <p>
                Most points sit in a band about 0.2 % wide — that band is <strong>noise</strong>. But dozens of narrow features plunge roughly <strong>1 % below it</strong>, five to ten times further than the noise can explain, and they all reach about
                the same depth.
              </p>
              <p>There is also a gap in the middle with no data at all, and — if you switch to “Before pipeline correction” — slow drifts that the pipeline removed. We will come back to both.</p>
            </>
          }
        />
      </Section>

      <Section title="Mark what looks suspicious">
        <p>
          Choose <strong>Mark dips</strong> above the chart and click on every dip you can find. Zoom in to be precise — aim for the middle of each one. Your marks are saved; you will use them in the next chapter to work out a rhythm by hand.
        </p>
        <p>Try to mark at least five. Do not worry about getting all of them.</p>
        <Figure kind="real" title="Your marked dips" caption="Times you clicked on the real light curve above. Nothing here is computed for you except the differences.">
          <DipList marks={marks} onChange={setMarks} onFocus={(t) => setFocus([t - 0.6, t + 0.6])} />
        </Figure>
        <Callout title="Look closer" tone="cyan">
          <p>
            Use <strong>Select interval</strong> and drag across a single dip. How many hours does it last? How deep is the lowest point compared with the median? Then select a quiet stretch between dips and compare the scatter.
          </p>
        </Callout>
      </Section>

      <Section title="Why isn’t one dip enough?">
        <Reflect
          id="ch3-one-dip"
          prompt="Suppose you had seen only ONE of these dips. Why would that not be enough to claim you had found a planet?"
          hint="Think about what else could make a star look fainter for two hours, once."
        />
        <Reveal label="Compare with how astronomers think about it">
          <p>
            A single dip tells you <em>something</em> dimmed the measurement once. It does not tell you what. A planet makes a much sharper prediction: the same dip — same depth, same duration, same shape — must come back <strong>on a strict schedule</strong>
            , again and again. Random glitches and one-off events cannot do that.
          </p>
          <p>This is why transit surveys usually require at least two or three events before even calling something a candidate.</p>
        </Reveal>
      </Section>

      <Section title="Everything that is not a planet" kicker="Know your enemies">
        <p>Real data are never just “signal”. Five things are mixed into this light curve, and a detective needs to tell them apart.</p>

        <h3>1 · Instrument noise</h3>
        <p>
          Light arrives as individual photons, at random. Counting them twice never gives exactly the same answer, so every point jitters. For WASP-18 the jitter is about <span className="num">{cleaned ? Math.round(cleaned.log[3]?.extra?.scatterAfterPpm ?? 0) : "…"} ppm</span>{" "}
          (parts per million) per two-minute point — the width of the main band. Switch on <em>uncertainty bars</em> and zoom in: the pipeline’s own error estimate for each point is about that size.
        </p>

        <h3>2 · Stellar variability</h3>
        <p>
          Stars are not perfectly steady. Spots rotate into view, the surface seethes. These changes are usually <strong>slow</strong> (days) and <strong>smooth</strong>. Switch to “Cleaned” with the trend shown: the orange line is our estimate of
          everything slow. For this star it wanders by only a few hundredths of a percent.
        </p>

        <h3>3 · Outliers</h3>
        <p>
          Now and then a single point jumps away from its neighbours — a cosmic ray striking the detector, a momentary pointing jitter. In the raw view, crosses mark the{" "}
          <span className="num">{cleaned?.log[2]?.nRemoved ?? "…"}</span> points our cleaning removes. The rule: a point is an outlier only if it disagrees with the points <em>right next to it</em>.
        </p>
        <Callout title="A trap we fell into" tone="rose">
          <p>
            The first version of this project’s cleaning code removed every point far below the <em>overall</em> average. That sounds reasonable — and it silently deleted the bottom of every dip, because dips are far below average. The measured depth
            came out half of what it should be. A real transit is not an outlier: its neighbours are faint too.
          </p>
        </Callout>

        <h3>4 · Missing observations</h3>
        <p>
          The gap near the middle is real: once per orbit TESS turns its antenna to Earth to send data home, and cannot observe. The pipeline also sets a <strong>quality flag</strong> on cadences it does not trust — the red ticks along the top of the
          chart (hover over them).
        </p>
        {flagCounts.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-line-soft">
            <table className="sci">
              <caption className="sr-only">Quality flags in this light curve</caption>
              <thead>
                <tr>
                  <th className="num">Flag value</th>
                  <th className="num">Cadences</th>
                  <th>Meaning (flags can combine)</th>
                </tr>
              </thead>
              <tbody>
                {flagCounts.map(([q, c]) => (
                  <tr key={q}>
                    <td className="num">{q}</td>
                    <td className="num">{c}</td>
                    <td>{describeQuality(q).join(" + ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p>In this light curve every flagged cadence has no brightness value at all, so nothing is hidden from you: a missing dip in the gap is simply unobserved, not absent.</p>

        <h3>5 · Impostors</h3>
        <p>Even a perfectly repeating dip is not automatically a planet. Other things repeat too:</p>
        <ul>
          <li>
            <strong>Eclipsing binary stars</strong> — two stars orbiting each other. Usually far deeper dips, but a <em>grazing</em> eclipse can look planet-sized.
          </li>
          <li>
            <strong>Blended binaries</strong> — a faint eclipsing pair hiding in the same pixels as a bright star. TESS pixels are big, so this is common.
          </li>
          <li>
            <strong>Small stars and brown dwarfs</strong> — about the same <em>size</em> as Jupiter, but tens of times heavier.
          </li>
          <li>
            <strong>Spacecraft events</strong> that recur with the spacecraft’s own routines, such as thruster firings every few days.
          </li>
        </ul>
        <p>Keep this list. In Chapter 6 you will see which of them your analysis can rule out — and which it cannot.</p>

        <Prediction
          id="ch3-binary-clue"
          prompt="Two stars eclipse each other, alternately. If one star is hotter than the other, how would the dips in the light curve look?"
          choices={[
            { value: "same", label: "All dips identical" },
            { value: "alt", label: "Alternating deep and shallow dips" },
            { value: "grow", label: "Dips getting steadily deeper" },
            { value: "none", label: "No dips at all" },
          ]}
          correct="alt"
          explanation={
            <p>
              When the cooler star covers the hotter one, more light is lost than the other way round, so deep and shallow dips <strong>alternate</strong>. A planet is dark, so every transit is the same. Comparing odd- and even-numbered dips is one of
              the standard checks you will run in the next chapter.
            </p>
          }
        />
      </Section>

      <Section title="What you have so far">
        <p>
          A star whose brightness is steady to a fraction of a percent, interrupted by brief, similar-looking dips of about 1 %. You have marked some of them. The next question decides everything: <strong>do they keep time?</strong>
        </p>
      </Section>
    </ChapterShell>
  );
}
