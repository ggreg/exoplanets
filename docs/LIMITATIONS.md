# Limitations

## Science

- **Trapezoid transit model, no limb darkening.** The fitted depth is not exactly (Rp/R★)². The
  radius ratio (0.1024) is above the published range (0.0958–0.1018). Stated in the site, the
  notebook and the report.
- **Uncertainties are statistical.** They do not include the model choice or, for the radius ratio,
  limb darkening. The planet radius is dominated by the stellar radius uncertainty (about 5 %).
- **Phase curve and ellipsoidal variation not modelled.** WASP-18 b produces out-of-transit
  variations of a few hundredths of a percent; the 1-day running median partly absorbs them.
- **Running-median edge effects** within half a window of the ends of each data segment.
- **Vetting is partial.** Harmonic and odd/even checks only. No centroid test, no secondary-eclipse
  search, no contamination analysis beyond the pipeline's crowding correction.
- **One sector.** 27 days; the period uncertainty reflects that baseline.

## Website

- The default period search uses 10-minute averages for speed (BLS period 0.94155 d before
  refinement). Exploration mode can search every 2-minute point. The refined period comes from
  fits to the unbinned data in both cases.
- CSV import expects times in days and a simple column layout; it does not read FITS.
- PDF export uses the browser's print dialog; charts keep their dark plot areas on the page.
- The report date is in UTC.
- Progress is stored per browser. Clearing site data erases it unless exported.
- Tested in Chromium (automated). Firefox and Safari were not tested.
- Accessibility: keyboard paths, labels, reduced motion and data-table alternatives are
  implemented and partly covered by tests; no audit with a screen reader was done.

## Notebook

- **Google Colab execution was not tested.** The notebook was executed locally, offline and online.
- Requires Python 3.11 or 3.12 (pinned by the dependency set).

## Project specification differences

- The specification's approximate depth (0.9333 %) and duration do not match the NASA Exoplanet
  Archive entry; archive values are used.
- The site is not deployed anywhere; it is built as a static export ready for any host.

## Documentation

- The bibliographic details (journal, volume, page) in `docs/SCIENTIFIC_METHOD.md` were written from memory and not re-checked against ADS. The citations shown on the website come from the NASA Exoplanet Archive.
