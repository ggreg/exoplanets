import type { Metadata } from "next";
import Link from "next/link";
import { ChapterGrid } from "@/components/ui/HomeProgress";

export const metadata: Metadata = { title: "Explore", description: "Quick links to every chapter, experiment and tool." };

const EXPERIMENTS: [string, string, number][] = [
  ["Light catcher", "How faint is a planet next to its star?", 1],
  ["How far apart do they look?", "Star–planet separation seen from far away", 1],
  ["Orbit lab", "One system, two points of view", 1],
  ["Depth challenge", "Double the radius, watch the dip", 1],
  ["Detector lab", "Build a light curve from real TESS pixels", 2],
  ["Noise lab", "When does a dip become detectable?", 2],
  ["Light-curve explorer", "27 days of real measurements", 3],
  ["Fold it yourself", "Stack the dips with a slider", 4],
  ["BLS period search", "Watch the periodogram form", 4],
  ["A star you can adjust", "Depth, path and limb darkening", 5],
  ["Your values among the published ones", "Opens after your own measurement", 6],
];

const TOOLS: [string, string, string][] = [
  ["/mission-control/", "Mission Control", "The whole analysis on one screen, with guided and exploration modes."],
  ["/report/", "Research report", "Your results, ready to print or export. Also saves and restores your progress."],
  ["/first-principles/", "From a dip to a world", "A map of every idea the investigation relies on, traced back to first principles."],
  ["/method/", "Data & method", "Where the data come from and exactly what is done to them."],
];

export default function Explore() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <p className="eyebrow text-cyan">Free exploration</p>
      <h1 className="mt-3 font-display text-5xl font-medium tracking-tight text-paper">Explore</h1>
      <p className="lede mt-5 max-w-2xl text-paper-dim">Everything on the site, in any order. If this is your first visit, the investigation is best followed from the beginning.</p>

      <h2 className="mb-6 mt-14 font-display text-3xl text-paper">Chapters</h2>
      <ChapterGrid />

      <h2 className="mb-6 mt-16 font-display text-3xl text-paper">Tools</h2>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {TOOLS.map(([href, title, text]) => (
          <li key={href}>
            <Link href={href} className="panel block h-full p-6 transition-colors hover:border-ink-500">
              <span className="font-display text-2xl text-paper">{title}</span>
              <span className="mt-2 block text-sm leading-relaxed text-paper-mute">{text}</span>
            </Link>
          </li>
        ))}
      </ul>

      <h2 className="mb-6 mt-16 font-display text-3xl text-paper">Experiments</h2>
      <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {EXPERIMENTS.map(([title, text, n]) => (
          <li key={title} className="border-b border-line-soft">
            <Link href={`/chapter/${n}/`} className="group flex items-baseline gap-3 py-3">
              <span className="num text-xs text-paper-mute">Ch {n}</span>
              <span>
                <span className="text-paper group-hover:text-cyan">{title}</span>
                <span className="block text-sm text-paper-mute">{text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <h2 className="mb-6 mt-16 font-display text-3xl text-paper">Python notebook</h2>
      <div className="panel max-w-2xl p-6">
        <p className="leading-relaxed text-paper-dim">The same investigation in code: download the data from NASA’s archive yourself and reproduce every number with Lightkurve and Astropy.</p>
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <a className="link" href="https://colab.research.google.com/github/ggreg/exoplanets/blob/main/notebooks/01_rediscover_wasp18b.ipynb" target="_blank" rel="noreferrer">
            Open in Colab
          </a>
          <a className="link" href="https://github.com/ggreg/exoplanets/blob/main/notebooks/01_rediscover_wasp18b.ipynb" target="_blank" rel="noreferrer">
            View on GitHub
          </a>
        </p>
      </div>
    </div>
  );
}
