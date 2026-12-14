"use client";
import { ANALYTICS_ENABLED } from "@/lib/analytics";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Callout } from "@/components/ui/Controls";
import Equation from "@/components/ui/Equation";
import { CSV_SCHEMA_HELP, DATA_BASE } from "@/lib/datasets/lightcurve";
import { loadProvenance, type Provenance } from "@/lib/datasets/references";

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <tr>
      <td className="w-56 align-top !text-paper-mute">{k}</td>
      <td className="num break-words align-top text-[0.82rem] !text-paper">{children}</td>
    </tr>
  );
}

export default function MethodPage() {
  const [prov, setProv] = useState<Provenance | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadProvenance().then(setProv).catch((e: Error) => setError(e.message));
  }, []);
  const p = prov?.product as Record<string, string | number> | undefined;
  const a = prov?.archive;
  const csv = prov?.files.offline_csv;
  const logSteps = (prov as unknown as { analysis_processing_defaults?: { step: string; detail: string; n_in?: number; n_out?: number; n_removed?: number }[] })?.analysis_processing_defaults;

  return (
    <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <p className="eyebrow text-cyan">Provenance · processing · honesty</p>
      <h1 className="mt-3 font-display text-5xl font-medium tracking-tight text-paper">Data &amp; method</h1>
      <p className="lede mt-6 text-paper-dim">Where every number on this site comes from, what was done to it, and what was deliberately not done.</p>

      <div className="prose-sci mt-12">
        <h3>The observations</h3>
        <p>
          One archived data product is used throughout: the two-minute-cadence light curve of WASP-18 from TESS Sector 2, produced by the mission’s Science Processing Operations Center (SPOC) at NASA Ames and stored at the Mikulski Archive for Space
          Telescopes (MAST). MAST holds {a ? <span className="num">{String(a.n_products_matching_target)}</span> : "dozens of"} TESS light-curve products for this star, from different sectors, pipelines and cadences; this one was selected explicitly by the
          rule shown below.
        </p>
        {error && (
          <p role="alert" className="rounded-lg border border-rose/50 bg-rose/10 px-4 py-3 text-sm text-paper">
            The provenance record could not be loaded: {error}
          </p>
        )}
        {p && a && csv && (
          <div className="overflow-x-auto rounded-xl border border-line-soft">
            <table className="sci">
              <caption className="sr-only">Provenance of the dataset</caption>
              <tbody>
                <Row k="Target">
                  WASP-18 = TIC {p.tic_id} (RA {Number(p.ra_deg).toFixed(4)}°, Dec {Number(p.dec_deg).toFixed(4)}°, TESS mag {Number(p.tess_mag).toFixed(2)})
                </Row>
                <Row k="Mission / sector">
                  TESS Sector {p.sector}, camera {p.camera}, CCD {p.ccd}
                </Row>
                <Row k="Observed (UTC)">
                  {String(p.date_obs_start).slice(0, 16)} → {String(p.date_obs_end).slice(0, 16)}
                </Row>
                <Row k="Pipeline">
                  {p.author} ({p.pipeline}), {p.pipeline_version}, data release {p.data_release}
                </Row>
                <Row k="Brightness column">
                  {p.flux_column} [{p.flux_unit}]
                </Row>
                <Row k="Time stamps">
                  {p.time_format}, {p.time_system}, exposure {p.exposure_seconds} s
                </Row>
                <Row k="Archive file">
                  <a className="link" href={String(a.download_url)} target="_blank" rel="noreferrer">
                    {p.filename}
                  </a>
                </Row>
                <Row k="Selection rule">{String(a.selection_rule)}</Row>
                <Row k="Light from the target in the aperture">{Number(p.crowdsap).toFixed(4)} (pipeline crowding metric; PDCSAP is already corrected for it)</Row>
                <Row k="Bundled copy">
                  {csv.n_rows} rows, SHA-256 {csv.sha256.slice(0, 16)}…
                </Row>
                <Row k="Prepared">{prov.created_utc}</Row>
              </tbody>
            </table>
          </div>
        )}
        <p>
          The site loads a bundled copy of that file (
          <a href={`${DATA_BASE}/wasp18_s2_lightcurve.json`}>JSON</a>, every cadence, unfiltered) so it works without contacting MAST. The copy is checked against the archive by the project’s <code>verify_dataset.py --online</code> script. Browse the
          star at MAST:{" "}
          <a href="https://mast.stsci.edu/portal/Mashup/Clients/Mast/Portal.html?searchQuery=TIC%20100100827" target="_blank" rel="noreferrer">
            TIC 100100827
          </a>
          . Data-product documentation:{" "}
          <a href="https://heasarc.gsfc.nasa.gov/docs/tess/data-products.html" target="_blank" rel="noreferrer">
            TESS data products
          </a>
          .
        </p>
        {prov && <p className="text-sm text-paper-mute">{prov.attribution}</p>}

        <h3>What is real, what is illustrated</h3>
        <ul>
          <li>
            <strong>Real observations</strong> — the WASP-18 light curve (Chapters 3–6, Mission Control, the report) and the pixel images in Chapter 2. Never smoothed, never replaced. If a file fails to load, the page shows an error rather than a
            stand-in.
          </li>
          <li>
            <strong>Illustrations</strong> — the orbit and stellar-disk animations. They use exact geometry but are not measurements and are not drawn to scale.
          </li>
          <li>
            <strong>Simulated measurements</strong> — only the noise demonstration in Chapter 2, which is labelled as such.
          </li>
        </ul>

        <h3>Cleaning</h3>
        <p>The same four steps run in the browser and in the Python notebook, and are tested to keep the same points:</p>
        <ol>
          <li>Drop cadences with no brightness value or with any pipeline quality flag.</li>
          <li>Divide by the median brightness.</li>
          <li>Remove isolated outliers: points more than 5 robust σ from the median of their neighbours within ±18 minutes. (Not from the global average — that would delete transits.)</li>
          <li>Divide by a running median with a one-day window to remove slow drifts.</li>
        </ol>
        {logSteps && (
          <div className="overflow-x-auto rounded-xl border border-line-soft">
            <table className="sci">
              <caption className="sr-only">Cleaning log for the default settings</caption>
              <thead>
                <tr>
                  <th>Step</th>
                  <th>What was done</th>
                  <th className="num">Points left</th>
                </tr>
              </thead>
              <tbody>
                {logSteps.map((s) => (
                  <tr key={s.step}>
                    <td className="!text-paper">{s.step}</td>
                    <td>{s.detail}</td>
                    <td className="num">{s.n_out ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p>
          After a period has been found, the detrending is repeated with the in-transit points <em>that the student’s own analysis located</em> left out of the trend, so the trend cannot be pulled down by the dips. Within half a window of the ends of
          the data the running median is one-sided and less reliable.
        </p>

        <h3>Period search</h3>
        <p>
          Box Least Squares (Kovács, Zucker &amp; Mazeh 2002). The website runs its own TypeScript implementation of the phase-binned algorithm with the same likelihood objective and the same trial-period grid rule as{" "}
          <code>astropy.timeseries.BoxLeastSquares</code>, which the notebook uses. An automated test compares the two on this dataset: same grid size, same strongest period, same family of harmonics.
        </p>
        <Equation block tex="\Delta f \;=\; \frac{d_\text{min}}{q\,T^{2}}" label="Spacing of trial frequencies: shortest duration d, time span T, oversampling q (1 coarse, 2 medium, 5 fine)." />
        <ul>
          <li>
            Default range 0.5 d to one third of the time span; trial durations 1–4 h, limited to those shorter than 20 % of the shortest period.
          </li>
          <li>
            <strong>Fixed vs recomputed.</strong> Nothing is precomputed. Each press of “Run” computes the whole periodogram from the cleaned light curve in a background thread. In the chapters, and by default in Mission Control, the search runs on
            10-minute averages for speed; exploration mode can use every 2-minute point.
          </li>
          <li>The published period of WASP-18 b is not present anywhere in the search or measurement code, and the file of published values is only downloaded when you open it in Chapter 6.</li>
        </ul>

        <h3>Measurement</h3>
        <ol>
          <li>Fit a trapezoid (depth, total duration, ingress time, centre, baseline) to the folded transit by least squares.</li>
          <li>Fit the mid-time and depth of every complete individual transit with that shape.</li>
          <li>Fit a straight line to mid-time against transit number: the slope is the period, with an uncertainty from the scatter about the line.</li>
          <li>Radius ratio = √depth; planet radius = ratio × stellar radius (the stellar radius comes from the literature, with its citation).</li>
        </ol>
        <Callout title="Known simplifications" tone="amber">
          <p>
            A trapezoid has a flat floor; a real transit floor is curved by <strong>limb darkening</strong>. So the fitted depth is not exactly (R<sub>p</sub>/R<sub>★</sub>)², and the radius ratio from this site comes out a few percent larger than
            careful published analyses. The quoted uncertainties are statistical; the stellar radius (known to about ±5 %) and this model choice matter more. The planet’s own glow and the star’s tidal distortion (hundredths of a percent) are not
            modelled.
          </p>
        </Callout>

        <h3>Published values</h3>
        <p>
          Reference values were retrieved from the{" "}
          <a href="https://exoplanetarchive.ipac.caltech.edu/overview/WASP-18" target="_blank" rel="noreferrer">
            NASA Exoplanet Archive
          </a>{" "}
          programmatically, with each publication’s citation. Several independent solutions are kept because they do not agree exactly; the comparison in <Link href="/chapter/6/">Chapter 6</Link> shows the whole range.
        </p>

        <h3>Bring your own data</h3>
        <p>
          Mission Control (exploration mode) accepts a CSV file. {CSV_SCHEMA_HELP} Times must be in days. The file is read by your browser and never uploaded.
        </p>

        <h3>Images</h3>
        <p>
          Photographs in Chapter 2 are NASA images (credits and NASA IDs are shown with each; machine-readable list in <a href={`${DATA_BASE.replace(/data$/, "images")}/credits.json`}>credits.json</a>). All diagrams and animations were drawn for this
          project.
        </p>

        <h3>Privacy</h3>
        {ANALYTICS_ENABLED ? (
          <p>
            There are no accounts, cookies or adverts. Page visits are counted with{" "}
            <a href="https://www.goatcounter.com/help/privacy" target="_blank" rel="noreferrer">GoatCounter</a>, which records which page was opened, the referring site, and the browser, screen size and country, without cookies and without storing anything that identifies you. Notes, predictions and results are stored in your browser’s local storage and leave the device only if you export them; they are never sent to the counter.
          </p>
        ) : (
          <p>There are no accounts, cookies, analytics or adverts. Notes, predictions and results are stored in your browser’s local storage and leave the device only if you export them.</p>
        )}

        <h3>Reproduce it</h3>
        <p>
          The Python package, tests, data-preparation scripts and the notebook are in the{" "}
          <a href="https://github.com/ggreg/exoplanets" target="_blank" rel="noreferrer">
            project repository
          </a>
          .
        </p>
      </div>
    </article>
  );
}
