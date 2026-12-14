"use client";
import Link from "next/link";
import { useState } from "react";
import Comparison from "@/components/report/Comparison";
import RangeStrips, { stripResults, type StripResult } from "@/components/report/RangeStrips";
import { chosenStellarRadius, MeasurementGate, useReferences, useStar } from "@/components/report/shared";
import { Callout, Stat } from "@/components/ui/Controls";
import Figure from "@/components/ui/Figure";
import { Prediction, Reflect } from "@/components/ui/Questions";
import { planetRadius, type Measurement } from "@/lib/astronomy/measurement";
import { primarySolution, type References } from "@/lib/datasets/references";
import { useDataset } from "@/lib/state/analysis";
import { updateProgress, useHydrated, useProgress, type Progress } from "@/lib/state/store";
import ChapterShell, { Section } from "./ChapterShell";

function YourResults({ m, rJup, title }: { m: Measurement; rJup: number | null; title: string }) {
  return (
    <div>
      <p className="eyebrow mb-3">{title}</p>
      <div className="not-prose grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Period" value={m.periodDays.toFixed(6)} unit="d" tone="amber" />
        <Stat label="Depth" value={(m.depth * 100).toFixed(3)} unit="%" />
        <Stat label="Duration" value={m.durationHours.toFixed(3)} unit="h" />
        <Stat label="Rp / R★" value={m.radiusRatio.toFixed(4)} />
        <Stat label="Planet radius" value={rJup != null ? rJup.toFixed(3) : "—"} unit="R_Jup" />
      </div>
    </div>
  );
}

function Interpretation({ m, refs, strips }: { m: Measurement; refs: References; strips: StripResult[] }) {
  const prim = primarySolution(refs);
  const get = (label: string) => strips.find((s) => s.label === label);
  const period = get("Orbital period");
  const depth = get("Transit depth");
  const dur = get("Transit duration");
  const k = get("Radius ratio Rp/R★");
  const rad = get("Planet radius");
  const dP = prim.period_days != null ? m.periodDays - prim.period_days : null;
  const sig = dP != null ? Math.abs(dP) / m.periodErrDays : null;
  const say = (s: StripResult) => (s.position === "inside" ? "inside the range of published values" : `${s.position} every published value`);
  return (
    <ul>
      {dP != null && sig != null && (
        <li>
          <strong>Period.</strong> Yours differs from {prim.citation} by <span className="num text-paper">{Math.abs(dP * 86400).toFixed(2)} s</span> — {(Math.abs(dP / prim.period_days!) * 1e6).toFixed(1)} parts per million. That is{" "}
          <span className="num text-paper">{sig.toFixed(1)}×</span> your own stated uncertainty.{" "}
          {sig < 2
            ? "A difference of that size is what honest error bars should produce."
            : sig < 3.5
              ? "A little more than your error bar suggests, but not alarming: real data are rarely perfectly behaved, and the published value rests on years of transits where yours rests on 27 days."
              : "That is more than your error bar allows for. Your uncertainty is probably too optimistic — worth investigating rather than explaining away."}
          {period && period.position !== "inside" && " It lies just outside the spread of published periods, which are pinned down by baselines of many years."}
        </li>
      )}
      {dur && (
        <li>
          <strong>Duration.</strong> <span className="num text-paper">{m.durationHours.toFixed(3)} h</span> is {say(dur)} (<span className="num">{dur.min}</span>–<span className="num">{dur.max} h</span>).
        </li>
      )}
      {depth && (
        <li>
          <strong>Depth.</strong> <span className="num text-paper">{(m.depth * 100).toFixed(3)} %</span> is {say(depth)} (<span className="num">{depth.min}</span>–<span className="num">{depth.max} %</span>). Notice how wide that published range is: “the depth” depends on the colour of light observed and on how each team defines it.
        </li>
      )}
      {k && (
        <li>
          <strong>Radius ratio.</strong> <span className="num text-paper">{m.radiusRatio.toFixed(4)}</span> is {say(k)} (<span className="num">{k.min}</span>–<span className="num">{k.max}</span>).{" "}
          {k.position === "above"
            ? "This is the bias Chapter 5 predicted: you took the square root of a depth measured with a flat-bottomed trapezoid, while published analyses fit limb-darkened models. A planet crossing the bright central part of the disk makes a dip deeper than (Rp/R★)², so √δ comes out too large. The disagreement is in your model, not in your data."
            : k.position === "below"
              ? "That is lower than published analyses, which is not the direction limb darkening alone would push it; your detrending or fit window may be removing part of the dip."
              : "Good agreement — though remember your trapezoid ignores limb darkening, so some of that agreement may be luck."}
        </li>
      )}
      {rad && (
        <li>
          <strong>Planet radius.</strong> <span className="num text-paper">{rad.yours.toFixed(3)} R_Jup</span> is {say(rad)} (<span className="num">{rad.min.toFixed(2)}</span>–<span className="num">{rad.max.toFixed(2)} R_Jup</span>). The published values themselves differ by{" "}
          {(((rad.max - rad.min) / ((rad.max + rad.min) / 2)) * 100).toFixed(0)} % from smallest to largest, mostly because different teams adopt different radii for the star.
        </li>
      )}
    </ul>
  );
}

function Revealed({ p, m, refs }: { p: Progress; m: Measurement; refs: References }) {
  const { star } = useStar();
  const rs = chosenStellarRadius(p, star);
  const rJup = rs ? planetRadius(m.radiusRatio, rs.value).jupiter : null;
  const strips = stripResults(m, refs, rs?.value ?? null);
  const prim = primarySolution(refs);
  const massSol = prim.planet_mass_jupiter != null ? prim : refs.solutions.find((s) => s.planet_mass_jupiter != null);
  const masses = refs.solutions.filter((s) => s.planet_mass_jupiter != null).map((s) => s.planet_mass_jupiter as number);
  const sorted = refs.solutions.slice().sort((a, b) => (a.published < b.published ? -1 : 1));
  return (
    <>
      <Section title="Side by side" kicker="The answer book is open">
        <p>
          The planet you have been studying is <strong>{refs.planet}</strong>, announced in {refs.discovery.year} by the {refs.discovery.facility} survey — found, like yours, by the {refs.discovery.method.toLowerCase()} method. Here is how your numbers compare with two published analyses.
        </p>
        <div className="not-prose">
          <Comparison p={p} m={m} refs={refs} rStar={rs?.value ?? null} />
        </div>
      </Section>

      <Section title="There is no single “right answer”" kicker={`${refs.solutions.length} published solutions`}>
        <p>{refs.note}</p>
        <Figure kind="real" title="Your values among the published ones" caption={<>Published values from the NASA Exoplanet Archive (retrieved {refs.retrieved}); your values from your own analysis of the TESS light curve.</>}>
          <RangeStrips results={strips} />
        </Figure>
      </Section>

      <Section title="What the comparison says" kicker="Read it honestly">
        <Interpretation m={m} refs={refs} strips={strips} />
        <Callout title="Agreement is not proof" tone="amber">
          <p>
            Matching the literature feels like getting full marks. Be a little suspicious of that feeling. Agreement shows your method is not badly broken; it does not show every step was right — two errors can cancel. And where you <em>disagree</em>, the interesting question is not “who is wrong?” but “what did we do differently?”.
          </p>
        </Callout>
      </Section>

      <Section title="Did you discover a planet?" kicker="Recovering ≠ confirming">
        <p>
          Be precise about what you have done. You <strong>independently recovered a known, periodic transit signal</strong> in public data and measured its properties. That is real science, done the real way.
        </p>
        <p>
          You have <strong>not</strong> independently confirmed that the signal is caused by a planet. Your light curve shows that something dark and roughly Jupiter-sized crosses the star every {m.periodDays.toFixed(2)} days. A dip like that can also be produced by impostors, and ruling them out takes evidence your analysis does not contain.
        </p>
        <h3>The other evidence astronomers use</h3>
        <ul>
          <li>
            <strong>Radial velocities — the mass.</strong> The star’s spectrum shifts back and forth as the companion pulls on it; the size of the wobble gives the companion’s mass.{" "}
            {massSol && (
              <>
                For this object the published mass is about <span className="num text-paper">{massSol.planet_mass_jupiter}</span> Jupiter masses (
                <a href={massSol.url} target="_blank" rel="noreferrer">
                  {massSol.citation}
                </a>
                {masses.length > 1 && (
                  <>
                    ; published values range from <span className="num">{Math.min(...masses)}</span> to <span className="num">{Math.max(...masses)}</span>
                  </>
                )}
                ) — very heavy for a planet, but below the roughly 13 Jupiter masses where astronomers conventionally start calling objects brown dwarfs. Nothing in your light curve could have told you this.
              </>
            )}
          </li>
          <li>
            <strong>Follow-up photometry.</strong> Other telescopes, with sharper images than TESS’s 21-arcsecond pixels, check that the dip really happens on <em>this</em> star and has the same depth in different colours of light. (A dip whose depth changes strongly with colour points to a blended star rather than a dark planet.)
          </li>
          <li>
            <strong>False-positive checks.</strong> Do odd- and even-numbered transits have the same depth (if not: probably two unequal stars eclipsing each other at twice the period)? Is there a deep secondary eclipse half an orbit later (a companion that shines by itself)? Does the star’s image shift on the detector during the dip (the dip belongs to a neighbour)? Does high-resolution imaging reveal a hidden companion star in the same pixel? Is the transit shape more V-like than U-like (a grazing stellar eclipse)?
          </li>
        </ul>
        <p>
          The first of these — odd against even transits — you can check yourself with the very same light curve (the notebook does it in section 11). The rest were done by other astronomers over many years. A “confirmed planet” is always the work of many people and several kinds of measurement.
        </p>
      </Section>

      <Section title="Every published solution" kicker="Sources">
        <div className="not-prose overflow-x-auto rounded-xl border border-line-soft">
          <table className="sci min-w-[40rem]">
            <thead>
              <tr>
                <th>Publication</th>
                <th className="num">Period [d]</th>
                <th className="num">Depth [%]</th>
                <th className="num">Duration [h]</th>
                <th className="num">Rp/R★</th>
                <th className="num">Rp [R_Jup]</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((s) => (
                <tr key={s.id}>
                  <td>
                    <a className="link" href={s.url} target="_blank" rel="noreferrer">
                      {s.citation}
                    </a>
                    {s.nasa_default_solution && <span className="ml-2 text-xs text-paper-mute">archive default</span>}
                  </td>
                  <td className="num">{s.period_days ?? "—"}</td>
                  <td className="num">{s.depth_percent ?? "—"}</td>
                  <td className="num">{s.duration_hours ?? "—"}</td>
                  <td className="num">{s.radius_ratio ?? "—"}</td>
                  <td className="num">{s.planet_radius_jupiter != null ? Number(s.planet_radius_jupiter.toFixed(3)) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-paper-mute">
          Source: {refs.source}; reference file version {refs.version}. “—” means that publication does not report the quantity in the archive. See the{" "}
          <a href={refs.source_url} target="_blank" rel="noreferrer">
            archive overview page
          </a>
          .
        </p>
      </Section>

      <Section title="Nothing changed when you looked" kicker="Integrity check">
        <p>Opening the published values did not touch your results. They were computed and stored before the reveal, and they are the same now:</p>
        <YourResults m={m} rJup={rJup} title="Your results, after the reveal" />
        <p>
          If you now feel the urge to go back and nudge a setting until the numbers agree better — notice that urge. Scientists call it <em>tuning to the answer</em>, and guarding against it is the whole reason the references stayed closed until now. If you do re-analyse, do it for a reason you can defend, and say so in your report.
        </p>
      </Section>

      <Prediction
        id="ch6-ten-years"
        prompt="Your period is off from the published one by a fraction of a second. If you used YOUR period to predict a transit ten years from now, the prediction would be wrong by roughly…"
        choices={[
          { value: "sec", label: "Still under a second" },
          { value: "min", label: "A few seconds" },
          { value: "tens", label: "Many minutes" },
          { value: "days", label: "Several days" },
        ]}
        correct="tens"
        explanation={
          <p>
            Ten years is about <span className="num">{Math.round(3652.5 / m.periodDays).toLocaleString()}</span> orbits. A period error is repeated on every orbit, so it adds up:{" "}
            {prim.period_days != null && (
              <>
                your difference of <span className="num">{Math.abs((m.periodDays - prim.period_days) * 86400).toFixed(2)} s</span> per orbit grows to about{" "}
                <span className="num text-paper">{Math.abs(((m.periodDays - prim.period_days) * 1440 * 3652.5) / m.periodDays).toFixed(0)} minutes</span>.{" "}
              </>
            )}
            This is not a failure of your analysis — your own uncertainty of <span className="num">±{(m.periodErrDays * 86400).toFixed(2)} s</span> per orbit predicts a drift of that order. It is why astronomers keep re-observing known planets: to keep their timetables fresh for telescopes like JWST.
          </p>
        }
      />

      <Reflect
        id="ch6-after-reveal"
        prompt="Which of your results agreed best with the literature, which worst, and what is your best explanation for the worst one?"
        hint="A good answer names a specific step of your method, not just “error”."
        rows={4}
      />

      <section className="panel not-prose mt-12 flex flex-wrap items-center gap-4 border-l-2 !border-l-amber p-6">
        <div className="min-w-[14rem] flex-1">
          <p className="font-display text-2xl text-paper">Write it up</p>
          <p className="mt-1 text-[0.95rem] text-paper-dim">A result is not finished until someone else could check it. Your research report gathers your data, choices, results, comparison and limitations — ready to save as a PDF or JSON.</p>
        </div>
        <Link href="/report/" className="btn btn-primary">
          Open my research report
        </Link>
      </section>
    </>
  );
}

function Locked({ p, m }: { p: Progress; m: Measurement }) {
  const { star } = useStar();
  const rs = chosenStellarRadius(p, star);
  const rJup = rs ? planetRadius(m.radiusRatio, rs.value).jupiter : null;
  const [sure, setSure] = useState(false);
  return (
    <>
      <Section title="Before you look" kicker="Freeze your results">
        <p>
          Up to now, nothing you have seen on this site came from a catalogue of planets. The period, depth, duration and size are <strong>yours</strong>, worked out from brightness measurements alone. These are the results you are about to put to the test:
        </p>
        <YourResults m={m} rJup={rJup} title="Your results, before the reveal" />
        <p>
          Professional astronomers have studied this star for years, with many telescopes. Their measurements are in the NASA Exoplanet Archive. Once you open them you cannot un-see them — so first, commit to an expectation.
        </p>
      </Section>
      <Reflect
        id="ch6-before-reveal"
        prompt="Before opening the published values: which of your numbers do you trust most, which least — and in which direction do you expect to be off?"
        hint="Think back to the assumptions in Chapter 5: limb darkening, the star’s radius, your detrending."
        rows={4}
      />
      <section className="panel not-prose my-8 p-6" aria-labelledby="unlock-title">
        <div className="eyebrow text-amber">Sealed</div>
        <h2 id="unlock-title" className="mt-2 font-display text-2xl text-paper">
          Published measurements of this system
        </h2>
        <p className="mt-2 text-[0.95rem] leading-relaxed text-paper-dim">
          The reference file has not been loaded by your browser yet. Opening it will not change any of your stored results — it only adds a comparison next to them.
        </p>
        <label className="mt-4 flex cursor-pointer items-start gap-3 text-[0.95rem] text-paper-dim">
          <input type="checkbox" className="mt-1 accent-amber" checked={sure} onChange={(e) => setSure(e.target.checked)} />
          <span>My analysis is finished. I want to compare my results as they are.</span>
        </label>
        <button type="button" className="btn btn-primary mt-4" disabled={!sure} onClick={() => updateProgress({ referencesUnlocked: true })}>
          Open the published measurements
        </button>
      </section>
    </>
  );
}

export default function Chapter6() {
  const p = useProgress();
  const hydrated = useHydrated();
  const { data } = useDataset();
  const m = hydrated ? p.measurement : null;
  const unlocked = hydrated && !!m && p.referencesUnlocked;
  const { refs, error } = useReferences(unlocked);
  return (
    <ChapterShell
      n={6}
      lede={
        <>
          You have a period, a depth and a size, each worked out from the data alone. Only now do you open the book of published measurements — and find out what agreeing, and disagreeing, with other scientists really means.
        </>
      }
    >
      {!hydrated ? (
        <p className="text-paper-mute">Loading your results…</p>
      ) : !m ? (
        <>
          <p>
            This chapter compares <strong>your</strong> measurements with published ones. The published values stay sealed until you have results of your own to compare — otherwise it would not be a test.
          </p>
          <MeasurementGate p={p} data={data} what="verify" />
        </>
      ) : !unlocked ? (
        <Locked p={p} m={m} />
      ) : error ? (
        <p className="text-rose">{error}</p>
      ) : !refs ? (
        <p className="text-paper-mute">Opening the published measurements…</p>
      ) : (
        <Revealed p={p} m={m} refs={refs} />
      )}
    </ChapterShell>
  );
}
