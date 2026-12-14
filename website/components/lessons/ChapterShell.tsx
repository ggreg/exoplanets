"use client";
/** Shared frame for every chapter: hero with the driving question, prose column, completion and navigation. */
import Link from "next/link";
import type { ReactNode } from "react";
import { ACCENT_VAR, CHAPTERS, chapterHref } from "@/lib/chapters";
import { setCompleted, useHydrated, useProgress } from "@/lib/state/store";

export default function ChapterShell({ n, children, lede }: { n: number; children: ReactNode; lede: ReactNode }) {
  const ch = CHAPTERS[n - 1];
  const prev = CHAPTERS[n - 2];
  const next = CHAPTERS[n];
  const p = useProgress();
  const hydrated = useHydrated();
  const done = hydrated && !!p.completed[`ch${n}`];
  const accent = ACCENT_VAR[ch.accent];
  return (
    <article>
      <header className="relative overflow-hidden border-b border-line-soft">
        <div className="starfield opacity-60" aria-hidden="true" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-24 select-none font-display text-[22rem] leading-none opacity-[0.05]" style={{ color: accent }}>
          {n}
        </div>
        <div className="relative mx-auto max-w-3xl px-4 pb-14 pt-16 sm:px-6 sm:pt-24">
          <p className="eyebrow animate-rise" style={{ color: accent }}>
            Chapter {n} of 7 · about {ch.minutes} min
          </p>
          <h1 className="mt-4 animate-rise font-display text-[clamp(2.4rem,6vw,4.2rem)] font-medium leading-[1.04] tracking-tight text-paper">{ch.title}</h1>
          <p className="mt-6 animate-rise border-l-2 pl-5 font-display text-[clamp(1.2rem,2.4vw,1.55rem)] italic leading-snug text-paper-dim" style={{ borderColor: accent }}>
            {ch.question}
          </p>
          <div className="lede mt-8 animate-rise">{lede}</div>
          <ol className="mt-10 flex items-center gap-1.5" aria-label="Chapter progress">
            {CHAPTERS.map((c) => (
              <li key={c.n} className="flex-1">
                <Link href={chapterHref(c.n)} aria-label={`Chapter ${c.n}: ${c.title}`} aria-current={c.n === n ? "step" : undefined} className="block py-2">
                  <span className="block h-1 rounded-full transition-colors" style={{ background: c.n === n ? accent : hydrated && p.completed[`ch${c.n}`] ? "rgba(99,210,232,0.6)" : "var(--color-ink-600)" }} />
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="prose-sci">{children}</div>

        <section className="panel mt-16 flex flex-wrap items-center gap-4 p-5 sm:p-6" aria-label="Finish chapter">
          <div className="min-w-[12rem] flex-1">
            <p className="font-display text-xl text-paper">{done ? "Chapter complete" : "Finished this chapter?"}</p>
            <p className="mt-1 text-sm text-paper-mute">{done ? "Your progress is saved on this device." : "Mark it complete to track your investigation."}</p>
          </div>
          <button type="button" className={`btn ${done ? "" : "btn-primary"}`} aria-pressed={done} onClick={() => setCompleted(`ch${n}`, !done)}>
            {done ? "✓ Completed" : "Mark complete"}
          </button>
        </section>

        <nav className="mt-6 grid gap-3 sm:grid-cols-2" aria-label="Chapter navigation">
          {prev ? (
            <Link href={chapterHref(prev.n)} className="panel group p-5 transition-colors hover:border-ink-500">
              <span className="eyebrow">← Chapter {prev.n}</span>
              <span className="mt-1 block font-display text-lg text-paper">{prev.title}</span>
            </Link>
          ) : (
            <Link href="/" className="panel group p-5 transition-colors hover:border-ink-500">
              <span className="eyebrow">← Start</span>
              <span className="mt-1 block font-display text-lg text-paper">Mission briefing</span>
            </Link>
          )}
          {next ? (
            <Link href={chapterHref(next.n)} className="panel group p-5 text-right transition-colors hover:border-ink-500">
              <span className="eyebrow" style={{ color: ACCENT_VAR[next.accent] }}>
                Chapter {next.n} →
              </span>
              <span className="mt-1 block font-display text-lg text-paper">{next.title}</span>
            </Link>
          ) : (
            <Link href="/mission-control/" className="panel group p-5 text-right transition-colors hover:border-ink-500">
              <span className="eyebrow text-amber">Keep exploring →</span>
              <span className="mt-1 block font-display text-lg text-paper">Mission Control</span>
            </Link>
          )}
        </nav>
      </div>
    </article>
  );
}

/** Section heading inside a chapter. */
export function Section({ title, kicker, children }: { title: string; kicker?: string; children: ReactNode }) {
  return (
    <section className="!mt-16 first:!mt-0">
      {kicker && <p className="eyebrow mb-2">{kicker}</p>}
      <h2 className="font-display text-[clamp(1.7rem,3.4vw,2.3rem)] font-medium leading-tight tracking-tight text-paper">{title}</h2>
      <div className="mt-5 [&>*+*]:mt-[1.15em]">{children}</div>
    </section>
  );
}
