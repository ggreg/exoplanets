# Changelog

## Unreleased

- "From a dip to a world" (`/first-principles/`): a map of the 71 concepts the investigation relies on, each traced back to its prerequisites, with deep links such as `#concept=kepler`. Linked from Explore.
- Chapter 1 builds the "billion times fainter" claim from first principles; the homepage is one linear path; new Explore page.
- Optional, cookieless page-view counting with GoatCounter, off unless `NEXT_PUBLIC_GOATCOUNTER_CODE` is set at build time; the privacy text states it when on.

## 1.0.0 (2026-12-13)

First release: a complete, tested learning experience for rediscovering WASP-18 b in real TESS data.

### Website
- Seven chapters, from "why you cannot photograph the planet" to follow-up research projects, each
  with predictions that must be committed before the answer is shown.
- Interactive models: orbit lab with linked outside/telescope views, depth challenge, transit odds,
  noise lab (labelled simulated), stellar-disk and limb-darkening explorer, planet size comparison.
- Detector lab on **real TESS pixels** of WASP-18: choose an aperture and build the light curve.
- Real light-curve explorer: pan, zoom, hover, quality flags, raw/cleaned/detrended views, units,
  dip marking, interval statistics, accessible data table.
- Box Least Squares period search running live in a Web Worker, with harmonic labelling, odd/even
  check, alias folds and an animated phase fold.
- Transit measurement: trapezoid fit, per-transit timing, refined period, radius ratio and radius.
- Mission Control workspace with guided and exploration modes, adjustable processing, CSV import.
- Research report with print/PDF and JSON export; progress saved locally with export/import.
- Published values stay sealed (not even downloaded) until the student opens them in Chapter 6.
- Keyboard access, reduced-motion support, responsive layout, print styles.

### Notebook and Python package
- `notebooks/01_rediscover_wasp18b.ipynb`: 18 sections, executed, with 11 figures and a JSON report.
- `exoplanet_detective` package: MAST access with explicit product selection, cleaning, BLS,
  measurement, late-loaded references, report export.
- Offline fallback to a bundled copy of the same archive file, always announced.

### Science and data
- Blind recovery of the period: 0.941459 ± 0.000004 d (published 0.94145223 d).
- Provenance record with archive URI, DOI, pipeline version and SHA-256 of the bundled copy.
- Reference values for 19 published solutions retrieved from the NASA Exoplanet Archive.
- Outlier rejection compares each point with its neighbours, so transits are never clipped, and
  does not judge points beside data gaps.
- Running-median windows are robust to timestamp rounding, so online and offline runs agree exactly.

### Quality
- 42 Python tests, a 22-point dataset verification, notebook validation in offline and online modes.
- TypeScript pipeline tested against Python/Astropy on the real data (same grid, same period).
- 9 browser end-to-end tests, including "opening the published values does not change the results".
- Continuous integration on GitHub Actions.
