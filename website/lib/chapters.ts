/** The seven chapters: titles, driving questions and routes. */

export interface ChapterInfo {
  n: number;
  slug: string;
  title: string;
  question: string;
  blurb: string;
  accent: "violet" | "cyan" | "amber";
  minutes: number;
}

export const CHAPTERS: ChapterInfo[] = [
  {
    n: 1,
    slug: "the-invisible-planet",
    title: "The Invisible Planet",
    question: "How can astronomers discover a planet that they cannot see?",
    blurb: "Build a star and a planet, tilt the orbit, and watch the starlight change.",
    accent: "violet",
    minutes: 15,
  },
  {
    n: 2,
    slug: "meet-the-telescope",
    title: "Meet the Telescope",
    question: "How does TESS measure the brightness of distant stars?",
    blurb: "Photons, pixels and apertures — with real TESS pixels of WASP-18.",
    accent: "cyan",
    minutes: 15,
  },
  {
    n: 3,
    slug: "a-strange-signal",
    title: "A Strange Signal",
    question: "Is there evidence of something orbiting the star?",
    blurb: "Explore 27 days of real measurements and mark what looks suspicious.",
    accent: "amber",
    minutes: 20,
  },
  {
    n: 4,
    slug: "find-the-hidden-rhythm",
    title: "Find the Hidden Rhythm",
    question: "Do the dips repeat regularly?",
    blurb: "Estimate the period by hand, then run a real Box Least Squares search.",
    accent: "violet",
    minutes: 25,
  },
  {
    n: 5,
    slug: "measure-the-planet",
    title: "Measure the Planet",
    question: "What can the transit tell us about the planet?",
    blurb: "Turn depth and duration into a radius — and learn what a transit cannot tell you.",
    accent: "cyan",
    minutes: 20,
  },
  {
    n: 6,
    slug: "verify-the-discovery",
    title: "Verify the Discovery",
    question: "Did our investigation recover the known planet?",
    blurb: "Open the published measurements, compare honestly, and write your report.",
    accent: "amber",
    minutes: 20,
  },
  {
    n: 7,
    slug: "become-a-researcher",
    title: "Become an Exoplanet Researcher",
    question: "What could you investigate next?",
    blurb: "Five real projects, from a second planet to citizen science.",
    accent: "violet",
    minutes: 10,
  },
];

export const chapterHref = (n: number) => `/chapter/${n}/`;
export const ACCENT_VAR: Record<ChapterInfo["accent"], string> = {
  violet: "var(--color-violet)",
  cyan: "var(--color-cyan)",
  amber: "var(--color-amber)",
};
