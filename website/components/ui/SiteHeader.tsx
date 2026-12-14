"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CHAPTERS, chapterHref } from "@/lib/chapters";
import { useHydrated, useProgress } from "@/lib/state/store";

export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <radialGradient id="lg-star" cx="40%" cy="38%" r="70%">
          <stop offset="0" stopColor="#fff4d6" />
          <stop offset="0.55" stopColor="#f3b54a" />
          <stop offset="1" stopColor="#b9701a" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="12" fill="url(#lg-star)" />
      <circle cx="21.5" cy="18.5" r="3.4" fill="#080c1c" />
      <ellipse cx="16" cy="16" rx="15" ry="5.2" fill="none" stroke="#a895ff" strokeWidth="1" opacity="0.7" transform="rotate(-18 16 16)" />
    </svg>
  );
}

export default function SiteHeader() {
  const path = usePathname();
  // the mobile menu remembers which page it was opened on, so navigating closes it
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const setOpen = (next: boolean | ((v: boolean) => boolean)) => setOpenOn((typeof next === "function" ? next(open) : next) ? path : null);
  const p = useProgress();
  const hydrated = useHydrated();
  const done = hydrated ? CHAPTERS.filter((c) => p.completed[`ch${c.n}`]).length : 0;
  const is = (href: string) => path === href || path === href.replace(/\/$/, "");
  const link = (href: string, label: string) => (
    <Link href={href} aria-current={is(href) ? "page" : undefined} className={`rounded-full px-3 py-1.5 text-sm transition-colors ${is(href) ? "bg-ink-700 text-paper" : "text-paper-dim hover:text-paper"}`}>
      {label}
    </Link>
  );
  return (
    <header className="site sticky top-0 z-40 border-b border-line-soft bg-ink-900/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Exoplanet Detective home">
          <Logo />
          <span className="font-display text-[1.05rem] tracking-tight text-paper">Exoplanet Detective</span>
        </Link>
        <nav aria-label="Main" className="ml-auto hidden items-center gap-1 md:flex">
          <div className="group relative">
            <button type="button" className={`rounded-full px-3 py-1.5 text-sm ${path.startsWith("/chapter") ? "bg-ink-700 text-paper" : "text-paper-dim hover:text-paper"}`} aria-haspopup="true">
              Chapters <span className="num ml-1 text-xs text-paper-mute">{done}/7</span>
            </button>
            <div className="invisible absolute right-0 top-full w-[21rem] pt-2 opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
              <ol className="panel overflow-hidden !bg-ink-800 p-1.5 shadow-2xl">
                {CHAPTERS.map((c) => (
                  <li key={c.n}>
                    <Link href={chapterHref(c.n)} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-ink-700 ${is(chapterHref(c.n)) ? "bg-ink-700" : ""}`}>
                      <span className="num w-4 text-xs text-paper-mute">{c.n}</span>
                      <span className="text-paper">{c.title}</span>
                      {hydrated && p.completed[`ch${c.n}`] && <span className="ml-auto text-xs text-cyan">done</span>}
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          </div>
          {link("/explore/", "Explore")}
          {link("/mission-control/", "Mission Control")}
          {link("/report/", "Report")}
          {link("/method/", "Data & method")}
        </nav>
        <button type="button" className="btn btn-sm ml-auto md:hidden" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((o) => !o)}>
          Menu
        </button>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Main" className="border-t border-line-soft bg-ink-900 px-4 py-3 md:hidden">
          <ol className="grid gap-1">
            {CHAPTERS.map((c) => (
              <li key={c.n}>
                <Link href={chapterHref(c.n)} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm text-paper hover:bg-ink-700">
                  <span className="num w-4 text-xs text-paper-mute">{c.n}</span>
                  {c.title}
                </Link>
              </li>
            ))}
          </ol>
          <div className="mt-2 flex flex-wrap gap-1 border-t border-line-soft pt-2">
            {link("/explore/", "Explore")}
          {link("/mission-control/", "Mission Control")}
            {link("/report/", "Report")}
            {link("/method/", "Data & method")}
          </div>
        </nav>
      )}
    </header>
  );
}
