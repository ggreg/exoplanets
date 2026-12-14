"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { Callout } from "@/components/ui/Controls";
import { Reflect } from "@/components/ui/Questions";
import { setAnswer, useHydrated, useProgress } from "@/lib/state/store";
import ChapterShell, { Section } from "./ChapterShell";

const NOTEBOOK = "https://github.com/ggreg/exoplanets/blob/main/notebooks/01_rediscover_wasp18b.ipynb";
const COLAB = "https://colab.research.google.com/github/ggreg/exoplanets/blob/main/notebooks/01_rediscover_wasp18b.ipynb";

function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

interface Project {
  letter: string;
  title: string;
  accent: string;
  difficulty: 1 | 2 | 3 | 4;
  time: string;
  tools: string;
  pitch: ReactNode;
  steps: ReactNode[];
  learn: string[];
  links: { href: string; label: string; internal?: boolean }[];
  caution?: ReactNode;
}

const PROJECTS: Project[] = [
  {
    letter: "A",
    title: "Repeat the investigation on a different planet",
    accent: "var(--color-violet)",
    difficulty: 1,
    time: "an afternoon",
    tools: "the project notebook (Python)",
    pitch: (
      <>
        The best test of a method is a second target. Choose another <em>confirmed</em> transiting planet observed by TESS and run the whole investigation again — without looking up its period first.
      </>
    ),
    steps: [
      <>
        Open the notebook (<Ext href={COLAB}>in Colab</Ext> or locally) and change the target name in section 4. Good first choices, also suggested in the notebook: <strong>WASP-121</strong>, <strong>HAT-P-7</strong>, or — harder — <strong>TOI-270</strong>, which has three planets.
      </>,
      <>List the available light curves and choose one sector and pipeline deliberately, as you did for WASP-18. Write down which and why.</>,
      <>Re-check the two choices that depended on the target: the detrending window (is the star more variable?) and the period range of the search.</>,
      <>Measure, estimate uncertainties, and only then compare with the NASA Exoplanet Archive.</>,
      <>For TOI-270: after finding one planet, mask its transits and search again. Does a second periodic signal appear?</>,
    ],
    learn: ["Which parts of your method were general and which were tuned to one star", "How shallower transits and noisier stars change the game", "Why multi-planet systems need the “mask and search again” loop"],
    links: [
      { href: NOTEBOOK, label: "Project notebook on GitHub" },
      { href: "https://exoplanetarchive.ipac.caltech.edu/", label: "NASA Exoplanet Archive" },
      { href: "https://lightkurve.github.io/lightkurve/", label: "Lightkurve documentation" },
    ],
  },
  {
    letter: "B",
    title: "Understand detrending, instrument effects and uncertainty",
    accent: "var(--color-cyan)",
    difficulty: 2,
    time: "a few sessions",
    tools: "Mission Control, then the notebook",
    pitch: (
      <>
        In Chapter 5 your <em>precision</em> was a fraction of a percent, but your <em>accuracy</em> was limited by choices and assumptions. This project turns those from a warning into measurements of your own.
      </>
    ),
    steps: [
      <>In Mission Control’s exploration mode, change the detrending window and the outlier threshold. Record depth and duration each time. How much do the results move, compared with their error bars?</>,
      <>Compare the pipeline’s corrected flux (PDCSAP) with the raw aperture flux (SAP) — the notebook plots both in section 6. What did the pipeline remove? Use the quality flags in Chapter 3 to find when the spacecraft fired its thrusters.</>,
      <>In the notebook, replace the trapezoid with a limb-darkened transit model (the exercise in section 18 suggests how). Does the radius ratio move towards the published values?</>,
      <>Estimate the uncertainty a third way: measure the first half and the second half of the sector separately. Do they agree within your error bars?</>,
    ],
    learn: ["The difference between statistical and systematic uncertainty — with your own numbers", "What a data-processing pipeline does for you, and what it can hide", "How model choice biases a result"],
    links: [
      { href: "/mission-control/", label: "Mission Control", internal: true },
      { href: "https://heasarc.gsfc.nasa.gov/docs/tess/", label: "TESS documentation (NASA HEASARC)" },
      { href: "/method/", label: "This project’s data & method notes", internal: true },
    ],
  },
  {
    letter: "C",
    title: "Go back to the pixels and extract your own light curve",
    accent: "var(--color-amber)",
    difficulty: 3,
    time: "a weekend",
    tools: "Python + Lightkurve",
    pitch: (
      <>
        You analysed a light curve the mission pipeline made for you. Underneath it is a tiny movie: a postage stamp of pixels, one frame every two minutes. Choosing which pixels to add up is the first decision in the whole chain — and you can make it yourself.
      </>
    ),
    steps: [
      <>
        Warm up in the <Link href="/chapter/2/">Chapter 2 detector lab</Link>: it uses real TESS pixels of WASP-18. Try a tiny aperture, the pipeline’s aperture, and a huge one, and watch the scatter change.
      </>,
      <>
        In Python, download the full target pixel file with Lightkurve (<code>search_targetpixelfile</code>) — the notebook’s last exercise shows the call.
      </>,
      <>Build a light curve from your own aperture, subtract the background, and compare its noise with the pipeline’s light curve.</>,
      <>Check whether the star’s position on the detector shifts during transits. For a true transit on the target it should not.</>,
    ],
    learn: ["What “aperture photometry” really means", "The trade-off between collecting more starlight and collecting more background noise", "Why the position of the light matters for spotting impostors"],
    links: [
      { href: "/chapter/2/", label: "Chapter 2 detector lab", internal: true },
      { href: "https://lightkurve.github.io/lightkurve/", label: "Lightkurve tutorials" },
      { href: "https://archive.stsci.edu/", label: "MAST archive (STScI)" },
    ],
  },
  {
    letter: "D",
    title: "Join NASA Exoplanet Watch",
    accent: "var(--color-violet)",
    difficulty: 2,
    time: "ongoing",
    tools: "a web browser; a telescope is optional",
    pitch: (
      <>
        Remember how a tiny period error grows into many minutes after ten years? Keeping transit timetables accurate takes regular new observations, and NASA runs a citizen-science project for exactly that. Participants analyse transit observations of known exoplanets — from their own telescopes or from data the project provides.
      </>
    ),
    steps: [
      <>Read the project’s “how to participate” pages and follow its introductory tutorial. You do not need your own telescope to begin.</>,
      <>Work through a practice data set with the project’s own analysis tools. You will recognise the ideas: comparison stars, a light curve, a transit fit, a mid-transit time.</>,
      <>Compare their way of fitting a transit with what you did here. What do they model that your trapezoid did not?</>,
      <>When — and only when — you follow the project’s procedure and quality checks, results can be submitted through the project’s official route (it uses the AAVSO’s exoplanet database).</>,
    ],
    learn: ["How ground-based transit photometry works", "Why mid-transit times are scientifically valuable", "What it takes for an observation to be accepted into a research database"],
    links: [
      { href: "https://exoplanets.nasa.gov/exoplanet-watch/", label: "NASA Exoplanet Watch" },
      { href: "https://www.aavso.org/", label: "AAVSO" },
    ],
  },
  {
    letter: "E",
    title: "Investigate an unclassified candidate",
    accent: "var(--color-cyan)",
    difficulty: 4,
    time: "a long-term project",
    tools: "the notebook, ExoFOP, patience",
    pitch: (
      <>
        TESS has flagged thousands of “TESS Objects of Interest” (TOIs): stars with transit-like dips that <em>might</em> be planets. Many are still unresolved. You can examine one with the tools you now have — as long as you are clear about what that can and cannot establish.
      </>
    ),
    steps: [
      <>Start by learning to spot transit-like events in unlabelled TESS light curves with Planet Hunters TESS, where volunteers’ classifications are combined and reviewed by the science team.</>,
      <>On ExoFOP-TESS, pick a TOI that is still listed as a candidate. Read everything already recorded about it: its reported period and depth, notes, and what follow-up observers have found.</>,
      <>Run your own analysis on its TESS light curve. Do you recover the reported signal? Then be your own sceptic: odd against even transits, a secondary eclipse, the shape of the dip, the other stars that share its pixels.</>,
      <>Write up what you found — including everything that makes you doubt — in the same format as your WASP-18 report.</>,
    ],
    learn: ["Why most transit-like signals are not planets", "How professionals vet a candidate, step by step", "How to write about a result you are not sure of"],
    links: [
      { href: "https://www.zooniverse.org/projects/nora-dot-eisner/planet-hunters-tess", label: "Planet Hunters TESS (Zooniverse)" },
      { href: "https://exofop.ipac.caltech.edu/tess/", label: "ExoFOP-TESS" },
      { href: "https://tess.mit.edu/", label: "TESS mission (MIT)" },
    ],
    caution: (
      <>
        A convincing dip in your notebook is <strong>not a discovery</strong>. A candidate becomes a planet only after independent evidence — follow-up photometry, spectroscopy, imaging, statistical validation — and review by other scientists. The honest outcomes of this project are “my analysis is consistent with the reported candidate” or “I found a reason for doubt”. Both are worth having; neither is an announcement.
      </>
    ),
  },
];

function Difficulty({ level }: { level: number }) {
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={`Difficulty ${level} of 4`}>
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className={`h-1.5 w-4 rounded-full ${i <= level ? "bg-amber" : "bg-ink-600"}`} />
      ))}
    </span>
  );
}

function ProjectCard({ p }: { p: Project }) {
  return (
    <article className="panel not-prose print-avoid relative overflow-hidden p-6 sm:p-7" aria-labelledby={`project-${p.letter}`}>
      <div aria-hidden="true" className="pointer-events-none absolute -right-3 -top-10 select-none font-display text-[9rem] leading-none opacity-[0.07]" style={{ color: p.accent }}>
        {p.letter}
      </div>
      <p className="eyebrow" style={{ color: p.accent }}>
        Project {p.letter}
      </p>
      <h3 id={`project-${p.letter}`} className="mt-2 max-w-[22ch] font-display text-[1.65rem] font-medium leading-tight text-paper">
        {p.title}
      </h3>
      <dl className="mt-4 flex flex-wrap gap-x-7 gap-y-2 text-xs text-paper-mute">
        <div className="flex items-center gap-2">
          <dt>Difficulty</dt>
          <dd>
            <Difficulty level={p.difficulty} />
          </dd>
        </div>
        <div className="flex gap-2">
          <dt>Time</dt>
          <dd className="text-paper-dim">{p.time}</dd>
        </div>
        <div className="flex gap-2">
          <dt>Tools</dt>
          <dd className="text-paper-dim">{p.tools}</dd>
        </div>
      </dl>
      <p className="mt-4 text-[1rem] leading-relaxed text-paper-dim [&_em]:text-paper">{p.pitch}</p>
      <div className="mt-5 grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <p className="eyebrow mb-2">First steps</p>
          <div role="list" className="grid gap-2.5 text-[0.95rem] leading-relaxed text-paper-dim [&_a]:text-cyan [&_a]:underline [&_a]:underline-offset-2 [&_code]:rounded [&_code]:bg-ink-700 [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.85em] [&_strong]:text-paper">
            {p.steps.map((s, i) => (
              <div role="listitem" key={i} className="flex gap-3">
                <span className="num mt-0.5 text-xs text-amber">{i + 1}</span>
                <span>{s}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="eyebrow mb-2">What you will learn</p>
          <div role="list" className="grid gap-2 text-[0.92rem] leading-relaxed text-paper-dim">
            {p.learn.map((l) => (
              <div role="listitem" key={l} className="border-l border-line pl-3">
                {l}
              </div>
            ))}
          </div>
          <p className="eyebrow mb-2 mt-5">Start here</p>
          <div role="list" className="grid gap-1.5 text-[0.92rem]">
            {p.links.map((l) => (
              <div role="listitem" key={l.href}>
                {l.internal ? (
                  <Link className="link" href={l.href}>
                    {l.label} →
                  </Link>
                ) : (
                  <a className="link" href={l.href} target="_blank" rel="noreferrer">
                    {l.label} ↗
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      {p.caution && (
        <div className="mt-5 rounded-r-lg border-l-2 border-l-rose bg-ink-850/70 px-4 py-3 text-[0.93rem] leading-relaxed text-paper-dim [&_strong]:text-paper">
          <span className="eyebrow mb-1 block text-rose">Read this first</span>
          {p.caution}
        </div>
      )}
    </article>
  );
}

const ABILITIES = [
  "Explain how the transit method works",
  "Explore a star–planet animation and say why geometry decides whether a transit is seen",
  "Inspect real TESS brightness measurements",
  "Identify candidate transit signals in a light curve",
  "Recover a period independently with a real BLS computation",
  "Visualise the phase-folded transit",
  "Estimate the planet’s size relative to its star",
  "Compare my results with published measurements",
  "Export a genuine research report",
  "Run the accompanying notebook in Google Colab",
  "Explain at least three limitations of my analysis",
  "Name a realistic next step towards further exoplanet research",
];

function Checklist() {
  const p = useProgress();
  const hydrated = useHydrated();
  const done = hydrated ? ABILITIES.filter((_, i) => p.answers[`ch7-can-${i + 1}`] === "1").length : 0;
  return (
    <section className="panel not-prose p-6" aria-labelledby="can-do">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 id="can-do" className="font-display text-2xl text-paper">
          What you can now do
        </h3>
        <span className="num text-sm text-paper-mute" aria-live="polite">
          {done} / {ABILITIES.length} ticked
        </span>
      </div>
      <p className="mt-1 text-sm text-paper-mute">Tick only what you could do again without help, or explain to a friend. Be as honest here as you were with your error bars.</p>
      <div role="list" className="mt-4 grid gap-1.5 sm:grid-cols-2">
        {ABILITIES.map((a, i) => {
          const id = `ch7-can-${i + 1}`;
          const checked = hydrated && p.answers[id] === "1";
          return (
            <div role="listitem" key={id}>
              <label className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-[0.93rem] leading-snug transition-colors ${checked ? "border-cyan-deep bg-cyan/10 text-paper" : "border-line-soft text-paper-dim hover:bg-ink-700/40"}`}>
                <input type="checkbox" className="mt-0.5 accent-cyan" checked={checked} onChange={(e) => setAnswer(id, e.target.checked ? "1" : "")} />
                <span>
                  <span className="num mr-2 text-xs text-paper-mute">{String(i + 1).padStart(2, "0")}</span>
                  {a}
                </span>
              </label>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function Chapter7() {
  return (
    <ChapterShell
      n={7}
      lede={
        <>
          You have done, start to finish, what exoplanet astronomers do: taken public data from a space telescope, found a signal, measured it and tested yourself against the literature. Here are five real ways to keep going.
        </>
      }
    >
      <Section title="From learner to contributor">
        <p>
          Nothing in this investigation was a simulation or a toy. The data are the same files professionals download; the method — clean, search, fold, fit, question — is the one in research papers. What separates your work from a published result is mostly <strong>depth</strong> (better models, more data) and <strong>review</strong> (other people checking it).
        </p>
        <p>The five projects below go step by step in that direction. Pick the one that makes you most curious, not the one that sounds most impressive.</p>
      </Section>

      <div className="!mt-10 grid gap-6 lg:-mx-16 xl:-mx-28">
        {PROJECTS.map((p) => (
          <ProjectCard key={p.letter} p={p} />
        ))}
      </div>

      <Section title="How results become science" kicker="Validation and review">
        <p>It is exciting to imagine finding a new world. It is worth knowing how the path actually runs, so that you can walk it properly:</p>
        <ol>
          <li>
            <strong>A signal is a candidate, not a planet.</strong> Catalogues such as the TOI list say “worth a closer look”, nothing more.
          </li>
          <li>
            <strong>Candidates are vetted.</strong> Astronomers around the world coordinate follow-up observations — and record them publicly on <Ext href="https://exofop.ipac.caltech.edu/tess/">ExoFOP-TESS</Ext> — to rule out eclipsing binary stars and other impostors.
          </li>
          <li>
            <strong>Results go through the proper channel.</strong> Citizen-science projects have defined procedures and quality checks for submissions. A measurement that skips them is not a contribution, however good it looks.
          </li>
          <li>
            <strong>Claims are reviewed.</strong> A planet is “confirmed” when the evidence has been written up, examined by other scientists and published — and it stays open to correction afterwards.
          </li>
        </ol>
        <Callout title="The habit that matters most" tone="violet">
          <p>
            Throughout this investigation you were asked to predict before looking, to keep the answer book closed, and to list what you do not know. Those habits — not the software — are what make a result trustworthy. Take them with you.
          </p>
        </Callout>
      </Section>

      <Section title="Take stock">
        <Checklist />
        <p>
          If “explain at least three limitations” is still unticked, revisit the uncertainty section of <Link href="/chapter/5/">Chapter 5</Link> and the limitations list in <Link href="/report/">your report</Link>. Knowing the limits of your result is not a weakness of the work. It <em>is</em> the work.
        </p>
      </Section>

      <Reflect
        id="ch7-next-step"
        prompt="Which project will you try first, and what is the very first concrete thing you will do?"
        placeholder="For example: “Project A with WASP-121 — on Saturday I will open the notebook in Colab and list its TESS light curves.”"
        hint="A next step you can do this week beats a grand plan."
        rows={3}
      />

      <Section title="Keep your tools close" kicker="Resources">
        <ul>
          <li>
            <Ext href={COLAB}>Run the project notebook in Google Colab</Ext> — or read it <Ext href={NOTEBOOK}>on GitHub</Ext>.
          </li>
          <li>
            <Link href="/mission-control/">Mission Control</Link> — the full analysis workspace on this site, including your own CSV files.
          </li>
          <li>
            <Ext href="https://exoplanetarchive.ipac.caltech.edu/">NASA Exoplanet Archive</Ext> — every confirmed planet and its published parameters.
          </li>
          <li>
            <Ext href="https://archive.stsci.edu/">MAST</Ext> — the archive holding TESS data, including the file you analysed.
          </li>
          <li>
            <Ext href="https://lightkurve.github.io/lightkurve/">Lightkurve</Ext> — the Python package used in the notebook, with tutorials.
          </li>
          <li>
            <Ext href="https://tess.mit.edu/">TESS at MIT</Ext> and <Ext href="https://heasarc.gsfc.nasa.gov/docs/tess/">TESS at NASA</Ext> — the mission itself.
          </li>
        </ul>
      </Section>
    </ChapterShell>
  );
}
