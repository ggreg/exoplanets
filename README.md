# Exoplanet Detective

**Discover a world hidden in starlight.** A hands-on scientific investigation in which a student
rediscovers the exoplanet **WASP-18 b** from real NASA TESS observations: first in an interactive
website, then in a Python notebook that reproduces every number.

**Live site: <http://greg.0x80.net/exoplanets/>**

![Landing page](docs/screenshots/01-landing.jpg)

| | |
|---|---|
| ![Mission Control](docs/screenshots/02-mission-control.jpg) | ![Comparison with published values](docs/screenshots/04-chapter6-verify.jpg) |

## What is in here

| Part | Where | What it is |
|---|---|---|
| Website | `website/` | Seven chapters, the **Mission Control** analysis workspace, and a research report with PDF/JSON export. Static site; everything is computed in the browser. |
| Notebook | `notebooks/01_rediscover_wasp18b.ipynb` | The same investigation in Python (Lightkurve + Astropy), committed with its outputs. |
| Python package | `python/exoplanet_detective/` | Data access, cleaning, BLS search, transit measurement, references, report export. |
| Data | `data/` | The bundled TESS light curve, its provenance record, and published reference values. |
| Docs | `docs/` | Method, data sources, architecture, pedagogy, walkthrough, limitations, screenshots, sample report. |

## The result

Found blind from one 27-day TESS sector (the period search is never given the published period):

| Quantity | This project | Published (Cortés-Zuleta et al. 2020, NASA Exoplanet Archive default) |
|---|---|---|
| Orbital period | 0.941459 ± 0.000004 d | 0.94145223 d |
| Transit depth | 1.049 % | 1.041 % |
| Transit duration | 2.179 h | 2.21 h |
| Radius ratio Rp/R★ | 0.1024 | 0.1018 |
| Planet radius | 1.31 R_Jup (with R★ = 1.319 R☉) | 1.24 R_Jup |

The radius ratio is slightly above every published value. That is expected and explained to the
student: the trapezoid model ignores limb darkening. See [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

## Run the website

Requires Node.js 20.19+ (22 recommended).

```bash
cd website
npm ci
npm run dev            # http://localhost:3000
```

Build the static site (output in `website/out/`, deployable to any static host):

```bash
npm run build
python3 -m http.server 3000 -d out    # or any static file server
```

The site is deployed to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`
that touches `website/`. It builds with `NEXT_PUBLIC_BASE_PATH=/exoplanets`.

## Web analytics (optional)

The site can count page views with [GoatCounter](https://www.goatcounter.com): no cookies, no personal data, and nothing from the investigation (notes, predictions, results) is sent. It is off unless the site is built with `NEXT_PUBLIC_GOATCOUNTER_CODE` set to a GoatCounter site code. To turn it on for the deployed site:

1. Create a site at goatcounter.com; the code is the `mysite` in `mysite.goatcounter.com`.
2. `gh variable set GOATCOUNTER_CODE --body mysite`
3. `gh workflow run deploy.yml`

The footer and the Data & method page describe the counting whenever it is switched on. Delete the variable and redeploy to switch it off.

## Run the notebook

Requires [uv](https://docs.astral.sh/uv/) (it installs Python 3.12 and the dependencies).

```bash
uv sync
uv run jupyter lab notebooks/01_rediscover_wasp18b.ipynb
```

The notebook downloads the light curve from NASA's MAST archive. Without a network connection it
falls back, **with a visible message**, to the bundled copy of the same archive file. It never
substitutes simulated data.

It can also be opened in Google Colab:
<https://colab.research.google.com/github/ggreg/exoplanets/blob/main/notebooks/01_rediscover_wasp18b.ipynb>
(the first cell installs the dependencies; Colab execution has not been tested, see limitations).

## Tests

```bash
# Python: unit tests and real-data pipeline tests (42 offline, 1 network)
uv run pytest -m "not network"
uv run pytest -m network                       # re-downloads from MAST and compares

# Dataset integrity: bundled copy vs provenance record (add --online to compare with MAST)
uv run python scripts/verify_dataset.py --online

# Notebook: re-execute from a clean kernel, offline and online, and check the results
uv run python scripts/validate_notebook.py

# Website
cd website
npm run lint
npm test                                       # TypeScript pipeline vs Python/Astropy, report builder
npx playwright install chromium                # once
npm run test:e2e                               # builds the static site and drives it in a browser
```

`SCREENSHOTS=1 npm run test:e2e` regenerates `docs/screenshots/` and `docs/sample_report/`.

## Regenerate the data

```bash
uv run python scripts/fetch_references.py      # published values from the NASA Exoplanet Archive
uv run python scripts/prepare_data.py          # download from MAST, verify identity, write bundled copies
uv run python scripts/build_notebook.py        # rebuild and execute the notebook
```

## Documentation

- [Walkthrough](docs/WALKTHROUGH.md): the student's path, step by step
- [Scientific method](docs/SCIENTIFIC_METHOD.md): algorithms, equations, validation
- [Data sources](docs/DATA_SOURCES.md): products, provenance, citations, image credits
- [Architecture](docs/ARCHITECTURE.md): how the code is organised
- [Pedagogy](docs/PEDAGOGY.md): learning design
- [Limitations](docs/LIMITATIONS.md): what is simplified, untested or unknown
- [Sample report](docs/sample_report/): a report exported from the website (PDF and JSON)
- [Changelog](CHANGELOG.md)

## Credits

This project includes data collected by NASA's TESS mission, obtained from the MAST archive at the
Space Telescope Science Institute; the light curve was produced by the TESS Science Processing
Operations Center (NASA Ames). Published values come from the NASA Exoplanet Archive. Photographs
are NASA images (credits in `website/public/images/credits.json`). Full citations:
[docs/DATA_SOURCES.md](docs/DATA_SOURCES.md).
