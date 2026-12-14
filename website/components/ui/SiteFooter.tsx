import { ANALYTICS_ENABLED } from "@/lib/analytics";
import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="site mt-24 border-t border-line-soft bg-ink-950/60">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm text-paper-mute sm:px-6 md:grid-cols-3">
        <div>
          <p className="font-display text-base text-paper">Exoplanet Detective</p>
          <p className="mt-2 leading-relaxed">A learning project. Every light curve labelled “real observations” is unmodified archive data; illustrations are labelled as such.</p>
        </div>
        <div className="leading-relaxed">
          <p className="eyebrow mb-2">Data credit</p>
          <p>
            Includes data collected by NASA’s TESS mission, obtained from the{" "}
            <a className="link" href="https://archive.stsci.edu/missions-and-data/tess" target="_blank" rel="noreferrer">
              MAST archive
            </a>{" "}
            at STScI. Light curve by the TESS Science Processing Operations Center (NASA Ames). Reference values from the{" "}
            <a className="link" href="https://exoplanetarchive.ipac.caltech.edu/overview/WASP-18" target="_blank" rel="noreferrer">
              NASA Exoplanet Archive
            </a>
            .
          </p>
        </div>
        <div className="leading-relaxed">
          <p className="eyebrow mb-2">Privacy</p>
          <p>
            {ANALYTICS_ENABLED
              ? "No account, no cookies, no ads. Page visits are counted anonymously; your notes and results stay in this browser unless you export them."
              : "No account, no tracking, no ads. Your notes and results stay in this browser unless you export them."}
          </p>
          <p className="mt-2">
            <Link className="link" href="/method/">
              Data sources &amp; method
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
