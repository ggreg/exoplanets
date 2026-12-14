# Architecture

```
SPEC.md                       project specification
python/exoplanet_detective/   science package
  data.py                     MAST search/download, explicit product selection, offline fallback
  processing.py               quality mask, normalise, outlier clip, running-median detrend
  detection.py                BLS grid, search, SDE, harmonic labels, odd/even
  measurement.py              trapezoid fit, individual transits, ephemeris, radius
  pipeline.py                 two-pass discovery (search, then re-detrend with transits masked)
  references.py               published values (imported only after discovery)
  export.py                   JSON research report
scripts/                      fetch_references, prepare_data, verify_dataset, build/validate notebook
tests/                        pytest: synthetic, real-data, provenance
notebooks/                    the executed notebook and its outputs
data/                         bundled light curve, metadata, provenance
website/                      Next.js static site
docs/                         documentation, screenshots, sample report
```

## Website

Next.js (App Router) exported as a static site: no server, no database, no accounts.

```
app/                 routes: /, /chapter/[1-7], /mission-control, /report, /method
components/
  charts/            Canvas charts: LightCurveChart, Periodogram, FoldedChart
  astronomy/         interactive models (OrbitLab, DetectorLab, NoiseLab, StellarDisk, ...)
  lessons/           the seven chapters and their shell
  mission-control/   LightCurveExplorer, PeriodSearch, DipList, MissionControl
  report/            report view, comparison, timing chart
  ui/                controls, questions (Prediction / Reflect / Reveal), equations, figures
lib/
  astronomy/         processing.ts, bls.ts, measurement.ts, geometry.ts, bls.worker.ts
  datasets/          loaders for the light curve, star, references, provenance; CSV parser
  state/             localStorage store, shared analysis hooks, measurement runner
  report.ts          machine-readable report builder
tests/               vitest: parity with Python/Astropy, report builder
e2e/                 Playwright: the investigation driven through the UI
```

### Decisions

- **Compute in the browser.** The light curve (730 kB JSON) is cleaned, searched and fitted on the
  device. The BLS search runs in a Web Worker and streams partial periodograms so the student
  watches it form. Nothing is precomputed, so changing a setting really changes the result.
- **One implementation per language, cross-checked.** The TypeScript port follows the Python code
  function by function; `tests/parity.test.ts` runs both on the real data.
- **Charts are hand-written on Canvas** for 18,000-point pan/zoom performance, with keyboard
  controls, ARIA descriptions and a data-table alternative.
- **State** lives in one versioned localStorage record (`exoplanet-detective/progress/v1`) exposed
  through `useSyncExternalStore`; it can be exported and imported as JSON.
- **The answer book is gated in code.** `loadReferences()` is called only when
  `referencesUnlocked` is set; the report builder emits no comparison before that.
- **Content labels.** Every figure carries a badge: real observations, illustration, simulated
  measurement, or photograph.
- **Styling**: Tailwind v4 design tokens in `app/globals.css`; Fraunces for display, Geist for
  text and numbers; reduced-motion and print styles.

## Data flow

```
MAST ──prepare_data.py──▶ data/processed/*.csv ──▶ notebook (offline fallback)
                     └──▶ website/public/data/*.json ──▶ browser: clean → BLS → measure → report
NASA Exoplanet Archive ──fetch_references.py──▶ data/metadata/*.json ──▶ loaded after discovery
```
