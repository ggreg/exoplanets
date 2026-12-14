"use client";
import Link from "next/link";
import { ACCENT_VAR, CHAPTERS, chapterHref } from "@/lib/chapters";
import { useHydrated, useProgress } from "@/lib/state/store";

export function StartButton() {
  const p = useProgress();
  const hydrated = useHydrated();
  const next = hydrated ? CHAPTERS.find((c) => !p.completed[`ch${c.n}`]) : CHAPTERS[0];
  const started = hydrated && Object.values(p.completed).some(Boolean);
  return (
    <Link href={chapterHref(next?.n ?? 1)} className="btn btn-primary !px-6 !py-3 !text-base">
      {started ? (next ? `Continue: Chapter ${next.n}` : "Review the chapters") : "Begin the investigation"} →
    </Link>
  );
}

export function ChapterGrid() {
  const p = useProgress();
  const hydrated = useHydrated();
  return (
    <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {CHAPTERS.map((c) => {
        const done = hydrated && p.completed[`ch${c.n}`];
        return (
          <li key={c.n} className={c.n === 7 ? "sm:col-span-2 lg:col-span-3" : ""}>
            <Link href={chapterHref(c.n)} className="panel group relative flex h-full flex-col overflow-hidden p-6 transition-all hover:-translate-y-0.5 hover:border-ink-500">
              <span aria-hidden="true" className="pointer-events-none absolute -right-3 -top-8 font-display text-[9rem] leading-none opacity-[0.07] transition-opacity group-hover:opacity-[0.13]" style={{ color: ACCENT_VAR[c.accent] }}>
                {c.n}
              </span>
              <span className="eyebrow" style={{ color: ACCENT_VAR[c.accent] }}>
                Chapter {c.n} {done && <span className="ml-2 text-cyan">· done</span>}
              </span>
              <span className="mt-3 font-display text-2xl leading-tight text-paper">{c.title}</span>
              <span className="mt-2 font-display text-[1.02rem] italic leading-snug text-paper-dim">{c.question}</span>
              <span className="mt-4 text-sm leading-relaxed text-paper-mute">{c.blurb}</span>
              <span className="mt-auto pt-5 text-xs text-paper-mute">about {c.minutes} min</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
