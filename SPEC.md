# Exoplanet Detective — Product and Engineering Specification

## 1. Mission

Build a polished, scientifically rigorous, interactive learning experience called **Exoplanet Detective: Discover a World Hidden in Starlight**.

The intended student is Isaure, a curious 15-year-old interested in physics, astronomy, aerospace engineering, design, and scientific discovery.

The application must help her reproduce the detection of a **confirmed exoplanet using real telescope observations**, understand how astronomers infer the presence and properties of an unseen planet, and develop confidence performing actual scientific analysis.

Primary target: **WASP-18 b**, observed by NASA's Transiting Exoplanet Survey Satellite (TESS).

Deliver two integrated experiences:

1. **Interactive website:** A visually compelling, chapter-based astronomy investigation, including animations, manipulable plots, scientific explanations, questions, and an interactive analysis workspace.
2. **Jupyter notebook:** A reproducible Python analysis that downloads real TESS observations, discovers the periodic transit signal, estimates physical parameters, and compares them with published measurements.

The website and notebook must share scientific algorithms, reference definitions, and, where practical, data. The website is not merely a landing page for the notebook: it must support a complete guided investigation, including an interactive analysis mode.

The final experience should feel like a combination of a beautiful science book, a real research lab, and a NASA mission investigation.

## 2. Non-negotiable principles

- Use **real telescope data** in the scientific investigation.
- Never quietly substitute synthetic data when real-data retrieval fails.
- Clearly distinguish illustrative animations, simulated measurements, and real observations.
- Allow the student to make predictions before revealing the answers.
- Derive the orbital period from the measured light curve rather than hardcoding it into the discovery algorithm.
- Teach the scientific reasoning behind each computation.
- Provide explanations accessible to an ambitious high-school student without oversimplifying important physics.
- Support both visual exploration and hands-on Python programming.
- Do not invent observational results, numerical uncertainties, research claims, or telescope imagery.
- Build a working application, not a static mockup.
- Verify both the website and notebook by actually executing them.

## 3. Scientific target and data

### Primary mission: WASP-18 b

WASP-18 b is a confirmed hot Jupiter, discovered in 2009, with a short orbital period and relatively deep transit signal.

Use the following published numbers as **reference values for post-analysis validation only**, not as algorithm inputs:

| Parameter | Approximate reference |
|---|---|
| Orbital period | 0.9414522 days |
| Transit depth | 0.9333% |
| Transit duration | 2.179 hours |
| Planet radius | 1.24 Jupiter radii |
| Stellar radius | ~1.32 solar radii |

Read reference values from a versioned metadata file, with source references and dates. Different published sources may use different stellar parameters or orbital solutions; never imply there is only one valid literature estimate.

Official sources:
- NASA Exoplanet Archive: https://exoplanetarchive.ipac.caltech.edu/overview/WASP-18
- Exo.MAST: https://exo.mast.stsci.edu/exomast_planet.html?planet=WASP18b
- TESS documentation: https://heasarc.gsfc.nasa.gov/docs/tess/data-products.html

### Data selection

Use `lightkurve` to retrieve archived TESS light curves from MAST.

Prefer the SPOC processed light curve from TESS Sector 2 as the first reproducible dataset, subject to actual archive verification.

The implementation agent must:

1. Query MAST and enumerate available matching light curves.
2. Verify the target identifier, sector, observation cadence, pipeline, and data provenance.
3. Select and document an appropriate archived light curve.
4. Handle multiple matching products explicitly.
5. Preserve source and product metadata.
6. Apply documented data-quality filtering.
7. Store a small, correctly attributed, preprocessed dataset for reliable offline website demonstrations.

Do not fabricate a successful download or claim that a dataset has been validated unless the retrieval and analysis actually completed.

The offline dataset must be derived from real observations, with recorded processing steps and provenance.

## 4. Student experience and curriculum

Organize the website into seven chapters.

### Chapter 1 — The Invisible Planet

**Question:** How can astronomers discover a planet that they cannot see?

Create an animated star and orbiting exoplanet.

Let Isaure:
- Rotate the viewing perspective.
- Change orbital inclination.
- Adjust planet size.
- See when the planet crosses the star.
- Observe how the star's brightness changes.

The animations must demonstrate that transits depend on viewing geometry.

Explain:
- Why most exoplanets cannot be directly photographed.
- Why a planet passing in front of a star reduces observed brightness.
- How the shape and repetition of the signal contain information.

Interactive challenge: Ask Isaure to predict how doubling the planet's radius changes transit depth, then let her test her prediction.

### Chapter 2 — Meet the Telescope

**Question:** How does TESS measure the brightness of distant stars?

Introduce the TESS spacecraft with accurate mission context and licensed or correctly attributed imagery.

Explain:
- Photons and detectors.
- Pixels and exposure time.
- Measuring stellar brightness over time.
- Light curves.
- Measurement noise.
- Why spacecraft observations differ from ground-based observations.

Create an interactive visualization of a telescope detector showing a star's point-spread function, a photometric aperture, background pixels, and an extracted brightness signal.

Explain that the principal mission dataset uses a pipeline-processed light curve. Raw pixel photometry is an optional advanced activity.

Include links to the NASA archive and the exact data product used.

### Chapter 3 — A Strange Signal

**Question:** Is there evidence of something orbiting the star?

Show the **real WASP-18 TESS light curve**.

Build an interactive time-series chart supporting:

- Zoom and pan.
- Hover to inspect time and flux.
- A selectable observation interval.
- Identification of potential transit dips.
- Toggle between normalized and relative flux.
- Plot of flux uncertainty, when available.
- Data-quality flags.
- A toggle between raw pipeline values and documented cleaned/detrended values.

Let Isaure click on apparent dips and record their times.

Ask her to explain why a single brightness dip is insufficient to confirm an exoplanet.

Teach:
- Instrument noise.
- Stellar variability.
- Outliers.
- Missing observations.
- Alternative explanations for transit-like signals.

### Chapter 4 — Find the Hidden Rhythm

**Question:** Do the dips repeat regularly?

Introduce orbital periods and the idea of searching for a repeating signal.

First, let Isaure manually estimate the period from observed dips.

Then introduce **Box Least Squares (BLS)**.

Implement a real BLS search over a documented, scientifically sensible period and duration grid.

Interactive features:
- Adjustable search-period range.
- Search-resolution options.
- Periodogram visualization.
- Selection of candidate periods.
- Display of the phase-folded light curve.
- Comparison of candidate solutions.
- Diagnostic view of competing peaks and possible harmonics.

The BLS search must operate on actual measured data, independently of known WASP-18 b reference parameters.

Do not preselect the published period or use it to set the BLS solution.

Explain period aliases and how repeated events strengthen the evidence.

### Chapter 5 — Measure the Planet

**Question:** What can the transit tell us about the planet?

Guide Isaure through estimating:

1. Orbital period.
2. Transit depth.
3. Transit duration.
4. Radius ratio.
5. Approximate planetary radius using an externally sourced stellar radius.

Use:

`transit depth ≈ (planet radius / star radius)²`

Clearly state the assumptions behind this approximation, including negligible third-light contamination and the simplifying treatment of stellar limb darkening.

Include an interactive stellar disk where Isaure can modify planet radius and observe the approximate depth change.

Convert radii between solar, Jupiter, and Earth units.

Explain why a transit alone does not directly measure the planet's mass or uniquely establish its composition.

For uncertainty estimates, distinguish numerical fit precision from physical and systematic uncertainties.

### Chapter 6 — Verify the Discovery

**Question:** Did our investigation recover the known planet?

Only now reveal the reference values for WASP-18 b.

Compare:

- Her manual estimate.
- Her BLS result.
- Her fitted transit parameters.
- Published scientific measurements.

Show absolute and percentage differences where meaningful.

Avoid arbitrary claims of certainty. Explain that rediscovering a published transit signal is not equivalent to independently confirming its planetary nature.

Include a short section about other evidence astronomers use, including radial velocities, follow-up photometry, and false-positive checks.

End with a personalized **Research Report** including:
- Target name.
- Telescope and observations.
- Observation dates.
- Data source and processing choices.
- Estimated orbital period.
- Transit depth and duration.
- Estimated radius ratio and planetary radius.
- Figures.
- Differences from published measurements.
- Limitations and unanswered questions.

Support export to a clean PDF and a machine-readable JSON report.

### Chapter 7 — Become an Exoplanet Researcher

Offer a progression of real next steps.

**Project A:** Repeat the investigation on a different confirmed exoplanet.

**Project B:** Understand detrending, instrumental effects, and uncertainty.

**Project C:** Work from TESS target pixel data and extract a light curve.

**Project D:** Explore NASA Exoplanet Watch and analyze available observation data.

**Project E:** Investigate an unclassified candidate while learning why additional evidence is required before declaring a planet discovery.

Provide links to legitimate research and citizen-science opportunities.

Explain that scientific contributions require validation and appropriate submission or review procedures.

## 5. Interactive scientific workspace

Develop a dedicated web workspace named **Mission Control**.

It should include:

- Main light curve.
- Candidate-transit markers.
- Period search controls.
- BLS periodogram.
- Phase-folded transit visualization.
- Parameter measurement panel.
- Scientific notes panel.
- Hypotheses and predictions.
- Final report builder.

Use linked plots so selecting a candidate period immediately updates the folded light curve.

Include a student-friendly guided mode and a more capable exploration mode.

The default experience should load a verified real-data sample locally without requiring access to MAST at runtime.

Optional advanced mode may accept a user-provided CSV in a documented schema.

Use a proper numerical BLS implementation on the web, or precalculate a genuine scientifically derived diagnostic grid and clearly explain which operations are fixed versus recomputed. Do not silently replace BLS with an unrelated heuristic.

## 6. Jupyter notebook

Create:

`notebooks/01_rediscover_wasp18b.ipynb`

It must run in Google Colab and locally using a documented Python environment.

Structure the notebook as a scientific investigation, not merely a code demonstration.

### Notebook sections

1. The scientific question and initial hypothesis.
2. What is an exoplanet transit?
3. Setup and dependencies.
4. Retrieve the TESS observations from MAST.
5. Inspect the selected observation product and metadata.
6. Plot the original light curve.
7. Handle quality flags, missing values, and outliers.
8. Apply and explain appropriate detrending.
9. Explore and identify repeated dips.
10. Use Astropy BLS to search for the orbital period.
11. Inspect alternative BLS peaks and aliases.
12. Phase-fold the light curve.
13. Measure transit depth, duration, and period.
14. Calculate the radius ratio and approximate planetary radius.
15. Estimate uncertainties and discuss limitations.
16. Reveal and compare published measurements.
17. Generate a scientific research report.
18. Independent exercises and extension challenges.

Every section should provide:
- A short conceptual introduction.
- Real executable Python.
- A plot or measurable result where relevant.
- An explanation of the interpretation.
- One question or short exercise.

### Coding requirements

Use:
- Python 3.11+ where compatible.
- `lightkurve` for light-curve access and manipulation.
- `astropy.timeseries.BoxLeastSquares` for detection.
- NumPy and SciPy for numerical analysis.
- Matplotlib for figures.
- Pandas for tabular exports where appropriate.

Avoid unnecessary dependencies.

Important: the BLS period search must not receive the known literature period. Reference values should only be loaded after the discovery analysis.

Use a documented, physically sensible transit-duration grid, including duration-to-period constraints required by the selected library API.

The notebook must:
- Run from top to bottom without manual patches.
- Work in a fresh Colab environment.
- Use deterministic numerical settings where applicable.
- Cache downloads when possible.
- Explain network requirements.
- Save results and figures.
- Show useful errors rather than opaque tracebacks when data is missing.

Provide an offline option using the included, real observation-derived dataset.

Use a shared Python module for reusable processing and analysis logic.

## 7. Visual design

The visual quality should be exceptional, with an editorial, scientific, space-exploration aesthetic.

Visual inspiration:
- NASA scientific visualization.
- High-quality illustrated physics books.
- Interactive scientific journalism.
- Modern planetarium interfaces.

### Design system

- Deep midnight-blue and charcoal backgrounds.
- Warm white text.
- Restrained violet, cyan, and amber scientific accents.
- Large, beautifully typeset chapter introductions.
- Elegant mathematical equations.
- Real telescope and spacecraft imagery where available.
- Accurate, clearly labeled orbital diagrams.
- Animated transitions between physical intuition and measured plots.
- Clean scientific graph typography.
- Strong visual hierarchy.
- Excellent desktop and tablet usability.
- Functional mobile layout.

Avoid generic dashboard aesthetics, excessive glowing effects, decorative fake data, or visualizations that interfere with scientific readability.

The website should feel inspiring without compromising scientific credibility.

### Essential animations

1. Planet crossing a stellar disk.
2. Transit geometry from multiple viewpoints.
3. A light curve forming as brightness measurements accumulate.
4. Repeated transits aligning during phase folding.
5. A periodogram forming from candidate-period searches.
6. Transit depth changing as planet radius changes.
7. Detection noise and signal-to-noise comparison.

Prefer Canvas, SVG, and performant browser-native animation techniques.

Support reduced-motion preferences.

Mathematical diagrams must be geometrically and scientifically meaningful, even when not drawn to scale.

## 8. Suggested technology stack

### Website

- Next.js with TypeScript.
- Tailwind CSS.
- React.
- D3 or another suitable performant scientific plotting library.
- KaTeX for equations.
- Three.js / React Three Fiber only where meaningful 3D visuals improve scientific understanding.
- Local JSON or columnar datasets.
- No external database required for v1.

### Python

- JupyterLab / Google Colab.
- NumPy.
- Astropy.
- Lightkurve.
- SciPy.
- Pandas.
- Matplotlib.
- Pytest.

Pin tested dependency versions rather than assuming the latest packages are mutually compatible.

Use accessible, maintainable architecture with minimal unnecessary complexity.

No authentication or user accounts are necessary.

### Persistence

Save interactive progress and notes in browser local storage.

Allow JSON export/import so students can transfer or preserve their progress.

No backend service is required for normal operation.

## 9. Repository structure

```text
exoplanet-detective/
  README.md
  pyproject.toml
  uv.lock
  package.json

  website/
    app/
    components/
      astronomy/
      charts/
      mission-control/
      lessons/
      report/
    lib/
      astronomy/
      datasets/
      state/
    public/
      images/
      data/
    tests/

  notebooks/
    01_rediscover_wasp18b.ipynb
    02_from_pixels_to_lightcurve.ipynb   # optional

  python/
    exoplanet_detective/
      data.py
      processing.py
      detection.py
      measurement.py
      references.py
      export.py

  data/
    raw/                 # documented download/cache
    processed/
    metadata/
    provenance.json

  scripts/
    prepare_data.py
    verify_dataset.py
    validate_notebook.py

  tests/
    test_processing.py
    test_detection.py
    test_measurements.py
    test_data_provenance.py

  docs/
    SCIENTIFIC_METHOD.md
    DATA_SOURCES.md
    ARCHITECTURE.md
    PEDAGOGY.md
```

Adapt the structure when justified, but maintain a clear boundary between scientific computations, web presentation, and teaching content.

## 10. Scientific correctness and validation

This is a critical acceptance requirement.

### Dataset validation

- Verify that the selected TESS product is genuinely associated with WASP-18.
- Document its archive identifiers, product type, sector, and processing pipeline.
- Preserve units, timestamp conventions, quality filtering, and provenance.
- Ensure the normalized light curve is derived from actual observations.
- Label all non-observational illustrative content.

### Detection validation

The complete scientific pipeline must recover the known transit signal within justified tolerances.

Initial target:
- Orbital period error below approximately 1%, with a preferred tighter threshold based on actual data quality.
- Transit depth within a scientifically justified tolerance.
- Clear, repeatable phase-folded transit signal.

Do not change the target period or artificially tune the result to satisfy the test.

A failed recovery should trigger investigation of data quality, pipeline choices, aliases, or algorithm configuration, not fabrication.

### Synthetic-data unit testing

Use a separate synthetic-data test suite with known injected transits to verify:
- Flux normalization.
- Detrending behavior.
- Period recovery.
- Transit depth calculation.
- Unit conversions.
- Handling of missing data.
- Noise sensitivity.

Synthetic data is appropriate for automated tests but must remain explicitly separate from the student-facing real-data investigation.

### Integration tests

- Execute the notebook in a clean environment.
- Test both online and offline modes.
- Verify the real WASP-18 dataset and derived plots.
- Verify the website builds successfully.
- Exercise the major website interactions.
- Verify that exported reports contain the actual calculated values.
- Confirm that unlocking reference values does not modify discovery results.
- Verify accessibility, responsive layouts, and reduced-motion behavior.

## 11. Privacy, safety, and accessibility

- No student account required.
- No tracking or advertising.
- No personally identifying information collected.
- All student progress stored locally unless explicitly exported.
- Strong keyboard navigation and visible focus states.
- Accessible chart descriptions and data tables.
- Sufficient contrast.
- Reduced-motion support.
- Accessible mathematical explanations.
- Error messages understandable by a teenage learner.

## 12. Deliverables

Produce:

1. A working, locally runnable website.
2. A complete, executed Jupyter notebook.
3. A verified real-data demonstration dataset.
4. Reusable Python analysis modules.
5. Automated scientific and application tests.
6. A Colab-compatible notebook link or instructions for publishing one.
7. A clear README with exact installation and execution commands.
8. Scientific provenance and methodology documentation.
9. A sample exported research report derived from the verified dataset.
10. A short walkthrough of the student experience.

Do not present unfinished mockups as completed deliverables.

## 13. Implementation sequence

### Phase 1 — Prove the science

Before implementing the website, build a minimal Python analysis that:

- Retrieves the target observations.
- Validates the dataset.
- Produces a usable light curve.
- Runs an independent BLS search.
- Recovers a credible orbital period.
- Folds and measures the transit.
- Compares measured results with a published reference.

Save the outputs and provenance.

**Gate:** Do not proceed to a full scientific user interface until this pipeline works with real data.

### Phase 2 — Build the notebook

Create the complete notebook with explanations, exercises, plots, and reproducible execution.

Add automated execution and verification.

### Phase 3 — Build the educational website

Implement the design system, seven chapters, scientific illustrations, and explanatory animations.

Populate interactive examples using the verified dataset and validated numerical methods.

### Phase 4 — Build Mission Control

Implement the real-data analysis workspace with linked visualizations, parameter estimation, notes, and scientific report generation.

### Phase 5 — Integrate and polish

Connect the curriculum, notebook, Mission Control, progress storage, and report export.

Perform scientific, usability, accessibility, and browser tests.

### Phase 6 — Deliver

Run the complete quality checks.

Provide:

- Working source code.
- Setup and run instructions.
- Screenshot evidence of key pages.
- Notebook execution results.
- Scientific validation results.
- A list of limitations and possible improvements.

## 14. Definition of done

The project is complete only when a student can:

1. Explain how the transit method works.
2. Explore a geometrically meaningful star/planet animation.
3. Inspect real TESS brightness measurements.
4. Identify candidate transit signals.
5. Recover a period independently using actual BLS computation.
6. Visualize the phase-folded transit.
7. Estimate the planet's relative size.
8. Compare her results against published measurements.
9. Export a genuine scientific research report.
10. Run the accompanying notebook in Google Colab.
11. Explain at least three limitations of the analysis.
12. Identify a realistic next step toward further exoplanet research.

**Final instruction to the coding agent:** Implement the project end-to-end. Prioritize scientific correctness, pedagogical clarity, reliable execution, and visual excellence. Do not substitute visual mockups for scientific functionality. When documentation and implementation disagree, validate against official scientific references and current library APIs. Record any scientifically relevant assumptions or compromises.
