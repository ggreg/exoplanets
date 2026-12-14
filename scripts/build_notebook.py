"""Generate notebooks/01_rediscover_wasp18b.ipynb from the cell definitions below.

    uv run python scripts/build_notebook.py        # writes the un-executed notebook
    uv run python scripts/validate_notebook.py     # executes it (online + offline) and checks results

Keeping the notebook source in a script makes it reviewable in git and guarantees the
committed, executed notebook was produced by a clean top-to-bottom run.
"""

from __future__ import annotations

from pathlib import Path

import nbformat as nbf

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "notebooks" / "01_rediscover_wasp18b.ipynb"

cells: list = []


def md(text: str):
    cells.append(nbf.v4.new_markdown_cell(text.strip("\n")))


def code(text: str):
    cells.append(nbf.v4.new_code_cell(text.strip("\n")))


# =============================================================================
md(r"""
# Exoplanet Detective — Rediscover WASP-18 b

**A real investigation with real telescope data.**

In this notebook you will take brightness measurements of the star **WASP-18** made by NASA's
*Transiting Exoplanet Survey Satellite* (TESS) and work out — from the data alone — that something
is orbiting it, how often it goes around, and how big it is. Only at the very end will you open the
"answer book" of published measurements and compare.

**How to use it.** Run the cells from top to bottom (`Shift`+`Enter`). Every section has a short idea,
code that really runs, a result, an interpretation, and a ✏️ question for you. Write your answers in
the notebook: a lab notebook with your own thinking in it is what scientists actually keep.

> **Honesty rules of this notebook**
> * Every light curve shown is a real observation. Nothing is simulated.
> * The search for the period never sees the published period.
> * If the data cannot be downloaded, the notebook says so and uses a bundled copy of the *same real
>   observations* — it never makes data up.
""")

# ----------------------------------------------------------------------------- 1
md(r"""
## 1. The scientific question and your hypothesis

**Question:** *Is there evidence in TESS's brightness measurements that a planet orbits the star WASP-18?
If so, what is its orbital period and how large is it compared with its star?*

A good investigation starts with a prediction you can be wrong about.

✏️ **Before you look at any data**, edit the next cell and record your hypothesis: what would the
brightness of a star with a transiting planet look like over a month? What would convince you — and
what would make you doubt?
""")
code(r'''
# ✏️ Edit these strings. They are saved into your research report at the end.
MY_NAME = "Isaure"
MY_HYPOTHESIS = (
    "If a planet crosses in front of WASP-18 as seen from TESS, the star's brightness should dip "
    "by the same small amount at perfectly regular intervals."
)
WHAT_WOULD_CHANGE_MY_MIND = "Dips that do not repeat on a regular schedule, or that have different depths each time."
''')

# ----------------------------------------------------------------------------- 2
md(r"""
## 2. What is an exoplanet transit?

Stars are so much brighter than planets, and so far away, that in a telescope the two blur into one
point of light. But if the planet's orbit happens to be lined up edge-on with our line of sight, once
per orbit the planet passes in front of the star and blocks a little of its light: a **transit**.

If the star were a uniformly bright disk of radius $R_\star$ and the planet a dark disk of radius
$R_p$, the fraction of light blocked — the **transit depth** $\delta$ — is just the ratio of the two
areas:

$$\delta \;=\; \frac{\pi R_p^2}{\pi R_\star^2} \;=\; \left(\frac{R_p}{R_\star}\right)^2 .$$

Three things can be read off a series of transits:

| What you measure | What it tells you |
|---|---|
| time between dips | the **orbital period** $P$ |
| how deep each dip is | the **size** of the planet relative to the star |
| how long each dip lasts | how fast the planet crosses, and across which part of the disk |

The next cell does a tiny calculation with this formula — no data yet.
""")
code(r'''
# Depth of a transit for planets of different sizes crossing a Sun-sized star.
R_SUN_KM, R_JUP_KM, R_EARTH_KM = 695_700.0, 71_492.0, 6_378.1

for name, radius_km in [("Earth", R_EARTH_KM), ("Neptune", 24_622.0), ("Jupiter", R_JUP_KM)]:
    depth = (radius_km / R_SUN_KM) ** 2
    print(f"{name:8s} in front of the Sun: depth = {depth * 100:.4f} %  = {depth * 1e6:,.0f} parts per million")
''')
md(r"""
**Interpretation.** Even Jupiter dims the Sun by only about 1 %; Earth by less than 0.01 %. Detecting
planets this way needs very precise, very steady brightness measurements — which is why TESS is in space.

✏️ **Question.** If you doubled a planet's radius, by what factor would the transit depth change?
Check your answer by editing the cell above.
""")

# ----------------------------------------------------------------------------- 3
md(r"""
## 3. Setup and dependencies

This notebook needs Python ≥ 3.11 and a handful of scientific packages:

* **lightkurve** — finds and downloads TESS light curves from the MAST archive
* **astropy** — provides the Box Least Squares period search
* **numpy / scipy / pandas / matplotlib** — numbers, fitting, tables, plots
* **exoplanet_detective** — this project's own small module (in `python/`), shared with the website

**Running locally:** follow the README (`uv sync`, then `uv run jupyter lab`).
**Running in Google Colab:** [open this notebook in Colab](https://colab.research.google.com/github/ggreg/exoplanets/blob/main/notebooks/01_rediscover_wasp18b.ipynb).
The cell below then fetches the project files from `REPO_URL` and installs the one missing package.

**Network:** section 4 downloads about 2 MB from `mast.stsci.edu`. Downloads are cached, so
re-running is fast. With no network, the notebook automatically uses the bundled real-data file.
""")
code(r'''
import os, sys, subprocess, warnings
from pathlib import Path

REPO_URL = "https://github.com/ggreg/exoplanets"   # only used in Colab, to fetch the project files
IN_COLAB = "google.colab" in sys.modules

def find_repo_root():
    """Walk upwards until we find the project's python/ package folder."""
    for folder in [Path.cwd(), *Path.cwd().parents]:
        if (folder / "python" / "exoplanet_detective").is_dir():
            return folder
    return None

REPO_ROOT = find_repo_root()
if REPO_ROOT is None and IN_COLAB:
    if not REPO_URL:
        raise SystemExit(
            "This notebook needs the Exoplanet Detective project files.\n"
            "Set REPO_URL (in this cell) to the project's git address and run the cell again."
        )
    subprocess.run(["git", "clone", "--depth", "1", REPO_URL, "/content/exoplanet-detective"], check=True)
    # Colab already ships numpy, scipy, pandas, matplotlib and astropy; only lightkurve is missing.
    subprocess.run([sys.executable, "-m", "pip", "install", "-q", "lightkurve==2.6.0"], check=True)
    REPO_ROOT = Path("/content/exoplanet-detective")
if REPO_ROOT is None:
    raise SystemExit(
        "Could not find the project folder (the one containing python/exoplanet_detective).\n"
        "Open this notebook from inside the project, e.g. `uv run jupyter lab` in the project root."
    )
sys.path.insert(0, str(REPO_ROOT / "python"))

warnings.filterwarnings("ignore")          # hide library deprecation chatter, not errors
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import astropy, scipy, lightkurve as lk

from exoplanet_detective import data, processing, detection, measurement, export, pipeline

np.random.seed(0)                           # nothing below is random, but be explicit
OUT_DIR = REPO_ROOT / "notebooks" / "outputs"
FIG_DIR = OUT_DIR / "figures"
FIG_DIR.mkdir(parents=True, exist_ok=True)

plt.rcParams.update({
    "figure.figsize": (11, 4), "figure.dpi": 110, "axes.grid": True, "grid.alpha": 0.25,
    "axes.spines.top": False, "axes.spines.right": False, "font.size": 11,
})
C_DATA, C_ACCENT, C_MODEL = "#3b4a6b", "#e8a13a", "#c2410c"

def savefig(name):
    """Save the current figure into notebooks/outputs/figures/ and return its path."""
    path = FIG_DIR / name
    plt.savefig(path, dpi=150, bbox_inches="tight")
    return str(path.relative_to(REPO_ROOT))

print(f"python {sys.version.split()[0]} | numpy {np.__version__} | scipy {scipy.__version__} | "
      f"astropy {astropy.__version__} | lightkurve {lk.__version__} | pandas {pd.__version__}")
print("project folder:", REPO_ROOT.name)
''')
md(r"""
**Interpretation.** The printed versions are part of your method: someone repeating your analysis
needs to know exactly which tools you used.

✏️ **Question.** Why might two scientists running "the same" analysis with different software
versions get slightly different numbers? Is that a problem?
""")

# ----------------------------------------------------------------------------- 4
md(r"""
## 4. Retrieve the TESS observations from MAST

TESS data are public. They live in **MAST**, the *Mikulski Archive for Space Telescopes*. One star
usually has *many* archived products: different observing **sectors** (27-day stares at one patch of
sky), different **pipelines** (teams that turned pixels into brightness), different **cadences**
(how often a measurement was saved).

We will not just grab "the first one". We list everything, then choose deliberately:

* **Sector 2** — the first time TESS observed WASP-18 (Aug–Sep 2018);
* **SPOC** — the mission's official Science Processing Operations Center pipeline (NASA Ames);
* **120-second cadence** — one brightness measurement every two minutes.

`MODE` controls where the data come from: `"auto"` tries the archive and falls back to the bundled
copy of the same observations; `"online"` and `"offline"` force one or the other.
""")
code(r'''
MODE = os.environ.get("EXODET_MODE", "auto")     # "auto" | "online" | "offline"
search_listing = None

def get_observations(mode):
    """Return (LightCurveData, listing-or-None). Never returns simulated data."""
    if mode in ("auto", "online"):
        try:
            result = data.search_tess_lightcurves("WASP-18")
            selected = data.select_product(result, sector=2, author="SPOC", exptime=120)
            lc = data.download_lightcurve(selected)      # cached under data/raw/
            lc.meta["loaded_from"] = "MAST archive (online)"
            return lc, data.search_table(result)
        except data.DataUnavailableError as problem:
            if mode == "online":
                raise SystemExit(f"Could not get the observations from MAST:\n{problem}")
            print("⚠️  The MAST archive could not be reached:\n   ", str(problem).splitlines()[0])
            print("    Using the bundled file instead. It contains the SAME real observations.\n")
    try:
        return data.load_offline(), None
    except data.DataUnavailableError as problem:
        raise SystemExit(f"No observations available:\n{problem}")

lc, search_listing = get_observations(MODE)
print("Observations loaded from:", lc.meta["loaded_from"])

if search_listing is not None:
    print(f"\nMAST holds {len(search_listing)} TESS light-curve products for WASP-18. By pipeline and cadence:")
    display(search_listing.groupby(["author", "exptime"]).size().rename("products").reset_index())
    print("The one we selected:")
    display(search_listing[(search_listing.author == "SPOC") & (search_listing.exptime == 120)
                           & search_listing.mission.str.contains("Sector 02")])
else:
    print("(Offline mode: the archive listing saved when the dataset was prepared is in "
          "data/metadata/mast_search_wasp18.csv)")
''')
md(r"""
**Interpretation.** Dozens of products match one star. Choosing one explicitly — and writing down
*which* and *why* — is the first step of reproducible science.

✏️ **Question.** WASP-18 was observed again in later sectors. Name one advantage and one
complication of analysing several sectors together instead of one.
""")

# ----------------------------------------------------------------------------- 5
md(r"""
## 5. Inspect the selected product and its metadata

Before trusting numbers, check what they are. Is this really WASP-18? Which units? Which clock?
""")
code(r'''
m = lc.meta
facts = {
    "Target (TESS Input Catalog ID)": f"TIC {m['tic_id']}",
    "Sky position (RA, Dec)": f"{m['ra_deg']:.4f}°, {m['dec_deg']:.4f}°",
    "TESS magnitude": m["tess_mag"],
    "Sector / camera / CCD": f"{m['sector']} / {m['camera']} / {m['ccd']}",
    "Observed (UTC)": f"{m['date_obs_start'][:16]}  →  {m['date_obs_end'][:16]}",
    "Pipeline": f"{m['author']} — {m['pipeline']} ({m['pipeline_version']})",
    "Exposure per measurement": f"{m['exposure_seconds']:.0f} s",
    "Brightness column": f"{m['flux_column']} [{m['flux_unit']}]",
    "Time stamps": f"{m['time_format']} ({m['time_system']})",
    "Fraction of aperture light from the target": m["crowdsap"],
    "Archive file": m["filename"],
}
display(pd.DataFrame({"value": facts}))

# Identity check: WASP-18 is TIC 100100827 in the TESS Input Catalog.
assert int(m["tic_id"]) == 100100827, "This is not WASP-18!"
assert int(m["sector"]) == 2 and abs(m["exposure_seconds"] - 120) < 1
print(f"{len(lc):,} cadences;  {np.isnan(lc.flux).sum()} have no flux value;  "
      f"{(lc.quality != 0).sum()} carry a quality flag.")
''')
md(r"""
**Interpretation.**

* **PDCSAP flux** is brightness in *electrons per second*: light summed over a small group of pixels
  (Simple Aperture Photometry), then corrected by the pipeline for known spacecraft effects
  (Pre-search Data Conditioning).
* **BTJD** time is days counted on a clock at the centre of mass of the Solar System, minus 2 457 000.
  Correcting to that point removes the up-to-8-minute light-travel wobble caused by Earth's (and TESS's)
  motion around the Sun.
* *Fraction of light from the target* ≈ 0.99 tells us almost no other star contaminates the
  measurement, and the pipeline has already corrected for the little there is.

✏️ **Question.** Why would timing transits with an ordinary Earth clock, uncorrected, be a
problem for an orbit measured over many years?
""")

# ----------------------------------------------------------------------------- 6
md(r"""
## 6. Plot the original light curve

A **light curve** is simply brightness against time. Here it is exactly as the pipeline delivered it —
no cleaning yet.
""")
code(r'''
fig, ax = plt.subplots(2, 1, figsize=(11, 6.5), sharex=True)
flagged = lc.quality != 0
ax[0].plot(lc.time, lc.sap_flux, ".", ms=1.5, color="#8a93a6")
ax[0].set_ylabel("SAP flux  [e⁻/s]")
ax[0].set_title("WASP-18 · TESS Sector 2 · raw aperture photometry (before systematics correction)", loc="left")
ax[1].plot(lc.time, lc.flux, ".", ms=1.5, color=C_DATA)
ax[1].set_ylabel("PDCSAP flux  [e⁻/s]")
ax[1].set_xlabel("Time  [BTJD = BJD − 2457000, days]")
ax[1].set_title("Pipeline-corrected light curve (PDCSAP) — the one we analyse", loc="left")
for a in ax:
    for t in lc.time[flagged][::8]:
        a.axvline(t, color=C_ACCENT, alpha=0.08, lw=1)
print("Saved", savefig("01_raw_light_curve.png"))
plt.show()
print(f"Median brightness: {np.nanmedian(lc.flux):,.0f} e⁻/s.  Orange bands: cadences flagged by the pipeline.")
''')
md(r"""
**Interpretation.** Three things stand out: (1) a band of points about 1 % wide with a forest of
narrow **downward spikes**; (2) a **gap** in the middle, where TESS turned to radio its data to Earth;
(3) slow wiggles in the raw SAP flux that the pipeline has largely removed in PDCSAP.

✏️ **Question.** Look at the downward spikes. Do they look randomly placed or evenly spaced? Roughly
how many are there in one day? (Do not compute anything yet — just look.)
""")

# ----------------------------------------------------------------------------- 7
md(r"""
## 7. Quality flags, missing values and outliers

Not every measurement is trustworthy. The pipeline attaches a **quality flag** to each cadence — a
number whose binary digits each mean something (thruster firing, scattered light, cosmic ray …).

Our cleaning recipe, in order:

1. **Drop** cadences with no flux or with any quality flag set.
2. **Normalise**: divide by the median, so "1.0" means "typical brightness". Now a dip to 0.99 is a 1 % dip.
3. **Remove isolated outliers**: points more than 5σ away from the median of their *immediate
   neighbours* (±18 minutes).

Step 3 hides a trap. A transit is *also* a set of low points. If we rejected everything far below the
overall average we would delete the very signal we are hunting. Comparing each point only with its
close neighbours is safe: in a real transit the neighbours are low too.
""")
code(r'''
# 1. quality flags
print("Quality flags present in this light curve:")
for value in np.unique(lc.quality[lc.quality != 0]):
    n = int((lc.quality == value).sum())
    print(f"   flag {int(value):4d}  ({n:3d} cadences): " + " + ".join(processing.describe_quality(value)))

good = processing.quality_mask(lc.flux, lc.quality)
t_good = lc.time[good]
f_norm, e_norm = processing.normalize(lc.flux[good], lc.flux_err[good])

# 3. isolated outliers
keep = processing.clip_outliers(t_good, f_norm, sigma=5.0, window_days=0.025)
print(f"\n{len(lc):,} cadences → {good.sum():,} after quality filter → {keep.sum():,} after outlier rejection "
      f"({(~keep).sum()} isolated outliers removed)")

# The trap, demonstrated: a naive "global" 5-sigma clip
naive_keep = np.abs(f_norm - np.median(f_norm)) < 5 * processing.mad_sigma(f_norm)
print(f"A naive global 5σ clip would have removed {(~naive_keep).sum():,} points — almost all of them inside dips!")

fig, ax = plt.subplots(1, 2, figsize=(11, 3.8), sharey=True)
window = (t_good > t_good[0] + 2.0) & (t_good < t_good[0] + 4.2)
for a, mask, title in [(ax[0], naive_keep, "Naive global clip: the dips are destroyed"),
                       (ax[1], keep, "Neighbour-based clip: only isolated glitches go")]:
    a.plot(t_good[window & mask], f_norm[window & mask], ".", ms=2.5, color=C_DATA, label="kept")
    a.plot(t_good[window & ~mask], f_norm[window & ~mask], "x", ms=5, color=C_MODEL, label="removed")
    a.set_title(title, loc="left", fontsize=10); a.set_xlabel("Time [BTJD]"); a.legend(loc="lower right", fontsize=8)
ax[0].set_ylabel("Normalised flux")
print("Saved", savefig("02_outlier_rejection.png"))
plt.show()
''')
md(r"""
**Interpretation.** All flagged cadences here turn out to be ones for which the pipeline produced no
flux at all, so the quality filter and the "missing value" filter remove the same 400 cadences. The
neighbour-based clip removes only a handful of genuinely isolated points.

✏️ **Question.** The left-hand panel shows how an innocent-looking cleaning step can erase a discovery.
How would you check, in general, that a cleaning step is not removing real signal?
""")

# ----------------------------------------------------------------------------- 8
md(r"""
## 8. Detrending

Stars slowly vary (spots rotating in and out of view) and instruments drift. These slow changes are
not what we are after and can confuse a period search, so we estimate the slow **trend** and divide
it out — *flattening* the light curve.

Our trend estimate is a **running median**: for each moment, the median brightness within ±12 hours.
The window length matters:

* **much longer than a transit** (hours) → the median barely notices the dips, the trend stays smooth ✔
* **comparable to a transit** → the median follows the dip down, and dividing by it *erases* the transit ✘
""")
code(r'''
clean1 = processing.clean(lc.time, lc.flux, lc.flux_err, lc.quality, detrend_window_days=1.0)
for step in clean1.log:
    print(f"• {step['step']:18s} {step['detail']}")

# What a badly chosen window does (same data, 1.5-hour window):
too_short, trend_short = processing.detrend(clean1.time, clean1.flux_norm, window_days=1.5 / 24)

fig, ax = plt.subplots(3, 1, figsize=(11, 8), sharex=True)
ax[0].plot(clean1.time, clean1.flux_norm, ".", ms=1.5, color=C_DATA)
ax[0].plot(clean1.time, clean1.trend, "-", color=C_ACCENT, lw=1.5, label="trend: running median, 1-day window")
ax[0].set_title("Normalised flux and estimated trend", loc="left"); ax[0].legend(loc="lower right")
ax[1].plot(clean1.time, clean1.flux, ".", ms=1.5, color=C_DATA)
ax[1].set_title("Flattened (flux ÷ trend), 1-day window — this is what we analyse", loc="left")
ax[2].plot(clean1.time, too_short, ".", ms=1.5, color=C_MODEL)
ax[2].set_title("Flattened with a 1.5-hour window — the transits are being erased (do NOT do this)", loc="left")
ax[2].set_xlabel("Time [BTJD]")
for a in ax: a.set_ylabel("Relative flux"); a.set_ylim(0.9865, 1.004)
print("Saved", savefig("03_detrending.png"))
plt.show()
print(f"Trend amplitude (peak to peak): {np.ptp(clean1.trend) * 100:.3f} %  — the pipeline had already removed most drift.")
''')
md(r"""
**Interpretation.** For this star and this pipeline the trend is tiny (a few hundredths of a percent),
so detrending changes little — but the bottom panel shows how a careless choice destroys the signal.
A blind running median is also pulled down *slightly* by the dips themselves; in section 13 we will
repeat the detrending while ignoring the in-transit points we have found by then.

✏️ **Question.** We chose a 1-day window before knowing anything about the dips. What would you check
after finding a transit to confirm that choice was safe?
""")

# ----------------------------------------------------------------------------- 9
md(r"""
## 9. Explore: do the dips repeat?

Zoom in. One dip could be anything — a glitch, a passing asteroid, a hiccup in the star. A planet
makes a very specific prediction: **the same dip, again and again, on a perfectly regular schedule.**

Below we zoom on five days, then use a deliberately simple "dip spotter" (points well below normal,
grouped into events) to list the times of dips, as you might by clicking on a plot.
""")
code(r'''
t, f, e = clean1.time, clean1.flux, clean1.flux_err
sigma = processing.mad_sigma(f)

# A simple dip spotter: smooth lightly (20-minute bins), flag bins more than 0.4 % below normal.
tb, fb, _, _ = processing.bin_lightcurve(t, f, 20 / 1440)
low = fb < 1 - 0.004
events, start = [], None
for i in range(len(tb)):
    if low[i] and start is None:
        start = i
    if start is not None and (not low[i] or i == len(tb) - 1 or tb[i] - tb[i - 1] > 0.1):
        seg = slice(start, i)
        if i - start >= 2:                              # at least 40 minutes long
            events.append(float(np.mean(tb[seg])))
        start = None
events = np.array(events)

fig, ax = plt.subplots(2, 1, figsize=(11, 6.5))
zoom = (t > t[0] + 1) & (t < t[0] + 6)
ax[0].plot(t[zoom], f[zoom], ".", ms=2.5, color=C_DATA)
for ev in events[(events > t[0] + 1) & (events < t[0] + 6)]:
    ax[0].axvline(ev, color=C_ACCENT, lw=1, ls="--")
ax[0].set_title("Five days of WASP-18 (dashed: dips found by the simple spotter)", loc="left")
ax[0].set_xlabel("Time [BTJD]"); ax[0].set_ylabel("Relative flux")

gaps = np.diff(events)
ax[1].stem(events[1:], gaps, linefmt=C_DATA, markerfmt="o", basefmt=" ")
ax[1].set_xlabel("Time of dip [BTJD]"); ax[1].set_ylabel("Days since previous dip")
ax[1].set_title("Spacing between consecutive dips", loc="left")
plt.tight_layout()
print("Saved", savefig("04_repeating_dips.png"))
plt.show()

manual = measurement.manual_period(events.tolist())
print(f"{len(events)} dips found. Typical noise per point: {sigma * 1e6:.0f} ppm; the dips are ~{(1 - fb[low].mean()) / sigma:.0f}× deeper.")
print(f"Smallest gap between dips: {gaps.min():.3f} d; largest: {gaps.max():.3f} d")
print(f"Straight-line estimate from the dip times: P ≈ {manual['period']:.4f} days  (this is our MANUAL estimate)")
''')
md(r"""
**Interpretation.** The dips are remarkably evenly spaced — a bit less than one day apart — except
where a gap in the data hides some (there the spacing is a whole multiple of the usual one). Counting
orbits and fitting a straight line through *dip number vs. time* already gives a decent period.

✏️ **Question.** A single dip is not enough to claim a planet. List two other things that could cause
*one* dip in a light curve. Why does exact repetition rule most of them out?
""")

# ---------------------------------------------------------------------------- 10
md(r"""
## 10. Box Least Squares: a systematic search for the period

Eyes are good at spotting deep dips. They are bad at shallow ones, and they cannot test a hundred
thousand possible periods. **Box Least Squares (BLS)** can.

The idea (Kovács, Zucker & Mazeh 2002): for each trial period,

1. **fold** the light curve — wrap time around so every orbit lies on top of the others;
2. slide a **box-shaped dip** of some width across the folded data;
3. record how much better "flat line + box" fits than "flat line" alone. That number is the **power**.

At the true period, all the transits stack at the same place and the box fits beautifully → a tall
peak. At a wrong period the dips smear out → low power.

**Our search grid — chosen from the data and from physics, not from any catalogue:**

| Setting | Value | Why |
|---|---|---|
| shortest period | 0.5 d | below this, a planet would orbit almost inside a Sun-like star |
| longest period | (time span)/3 ≈ 9 d | we want at least ~3 transits to believe a period |
| trial durations | 1, 1.5, 2 h | short-period planets cross Sun-like stars in roughly 1–3 h; the library requires every duration to be shorter than the shortest period, and we also cap it at 20 % of that period |
| period spacing | uniform in frequency | fine enough that the last transit shifts by less than ⅕ of the shortest duration between neighbouring trials |

Nothing in this cell knows the published period of WASP-18 b.
""")
code(r'''
bls = detection.run_bls(t, f, e, min_period=0.5, max_period=None)      # max_period=None → span/3
for key, value in bls.settings.items():
    print(f"{key:22s} {value}")

best = bls.best()
sde = detection.signal_detection_efficiency(bls.power)

fig, ax = plt.subplots(figsize=(11, 4))
ax.plot(bls.period, sde, color=C_DATA, lw=0.6)
ax.axvline(best["period"], color=C_ACCENT, lw=6, alpha=0.3)
ax.set_xscale("log"); ax.set_xlabel("Trial period [days]"); ax.set_ylabel("Signal detection efficiency (σ)")
ax.set_title("BLS periodogram of the real WASP-18 light curve", loc="left")
ax.set_xticks([0.5, 1, 2, 3, 5, 9]); ax.set_xticklabels(["0.5", "1", "2", "3", "5", "9"])
print("Saved", savefig("05_bls_periodogram.png"))
plt.show()

print(f"\nStrongest peak: P = {best['period']:.5f} d   (SDE = {best['sde']:.1f}σ above the periodogram average)")
print(f"   BLS box depth ≈ {best['depth'] * 100:.3f} %,  box duration = {best['duration'] * 24:.1f} h,  "
      f"first transit near BTJD {best['transit_time']:.3f}")
print(f"   Your manual estimate was {manual['period']:.4f} d  → difference {abs(manual['period'] - best['period']) * 1440:.1f} minutes")
BLS_PERIOD = best["period"]
''')
md(r"""
**Interpretation.** One peak towers over everything else, far above the level of the rest of the
periodogram. The systematic search and your by-eye estimate agree to within minutes.

✏️ **Question.** The periodogram has more than one peak. Before running the next section, predict:
at which other periods would you expect BLS to find *some* signal, and why?
""")

# ---------------------------------------------------------------------------- 11
md(r"""
## 11. Competing peaks and aliases

If dips repeat every $P$, they also line up when you fold at $2P$, $3P$, … (you just see two, three …
dips per fold), and partly at $P/2$. These related peaks are **harmonics** or **aliases**. Choosing
between them takes a little care:

* at **2P**, a true planet shows *two identical* dips half a cycle apart;
* at **P/2**, half the folded "transit" would contain no dip at all, so the average depth halves;
* if the true signal were an **eclipsing binary star** with period $2P$, alternate eclipses would
  usually differ in depth — so we compare **odd** and **even** transits.
""")
code(r'''
peaks = detection.find_peaks(bls, n_peaks=8)
peak_table = pd.DataFrame(peaks)[["rank", "period", "sde", "depth", "relation_to_strongest"]]
peak_table["depth"] = (peak_table["depth"] * 100).round(3)
display(peak_table.rename(columns={"period": "period [d]", "sde": "SDE [σ]", "depth": "depth [%]",
                                   "relation_to_strongest": "relation to strongest"}).round(4))

fig, ax = plt.subplots(1, 3, figsize=(12, 3.6), sharey=True)
t0_bls = best["transit_time"]
for a, factor, label in zip(ax, [0.5, 1, 2], ["½ × P", "P (strongest peak)", "2 × P"]):
    P_try = BLS_PERIOD * factor
    phase = ((t - t0_bls) / P_try + 0.25) % 1.0 - 0.25
    a.plot(phase, f, ".", ms=1.2, color=C_DATA, alpha=0.5)
    a.set_title(f"Folded at {label} = {P_try:.4f} d", loc="left", fontsize=10); a.set_xlabel("Orbital phase")
ax[0].set_ylabel("Relative flux")
print("Saved", savefig("06_aliases.png"))
plt.show()

odd_even = detection.odd_even_depths(t, f, BLS_PERIOD, t0_bls, best["duration"])
print(f"Odd transits : depth {odd_even['odd']['depth'] * 100:.3f} ± {odd_even['odd']['err'] * 100:.3f} %")
print(f"Even transits: depth {odd_even['even']['depth'] * 100:.3f} ± {odd_even['even']['err'] * 100:.3f} %")
print(f"Difference: {odd_even['difference_sigma']:.1f} σ  → " +
      ("consistent: no sign that the true period is twice as long." if odd_even["difference_sigma"] < 3
       else "they differ! The true period may be twice the candidate."))
''')
md(r"""
**Interpretation.** The other strong peaks sit at 2×, 3×, 4× … (and 3/2×) the strongest period: they are the
same signal seen through a different fold, not additional planets. Folding at ½P leaves a
half-depth, smeared dip (every other "transit" is empty); folding at 2P shows two equal dips. Odd and
even transits match. The simplest consistent choice is the strongest peak.

✏️ **Question.** Suppose odd and even dips had depths of 1.0 % and 0.6 %. What kind of system would
you suspect, and what would its real period be?
""")

# ---------------------------------------------------------------------------- 12
md(r"""
## 12. Phase-fold the light curve

Folding at the detected period stacks all 27 or so transits on top of each other. Individual
measurements are noisy; the *average* of many is not. Averaging $N$ points beats the noise down by
$\sqrt{N}$.
""")
code(r'''
dt_hours = measurement.fold(t, BLS_PERIOD, t0_bls) * 24
centres, mean, err, n = measurement.binned_fold(t, f, BLS_PERIOD, t0_bls, n_bins=300)

fig, ax = plt.subplots(1, 2, figsize=(12, 4))
ax[0].plot(dt_hours, f, ".", ms=1.2, color=C_DATA, alpha=0.35)
ax[0].set_title(f"All data folded at P = {BLS_PERIOD:.5f} d", loc="left"); ax[0].set_xlabel("Hours from transit centre")
ax[0].set_ylabel("Relative flux")
near = np.abs(dt_hours) < 4
ax[1].plot(dt_hours[near], f[near], ".", ms=1.5, color=C_DATA, alpha=0.3, label="individual 2-min measurements")
sel = np.abs(centres * 24) < 4
ax[1].errorbar(centres[sel] * 24, mean[sel], err[sel], fmt="o", ms=4, color=C_ACCENT, label="average in phase bins")
ax[1].set_title("Zoom on the transit", loc="left"); ax[1].set_xlabel("Hours from transit centre"); ax[1].legend(loc="lower left", fontsize=9)
print("Saved", savefig("07_phase_folded.png"))
plt.show()
print(f"Scatter of single points: {sigma * 1e6:.0f} ppm.  Typical uncertainty of a bin average: {np.nanmedian(err) * 1e6:.0f} ppm.")
''')
md(r"""
**Interpretation.** The folded transit is clean and sharp: a flat-ish bottom, steep sides (the
planet's disk sliding on and off the star's edge), and a flat baseline outside. The sharpness itself
is evidence the period is right — a slightly wrong period would smear the edges.

✏️ **Question.** Look closely at the bottom of the transit: it is gently *curved* rather than
perfectly flat. Real stars look darker towards their edge ("limb darkening"). How could that produce a
curved bottom?
""")

# ---------------------------------------------------------------------------- 13
md(r"""
## 13. Measure period, depth and duration

Now we turn the picture into numbers.

1. **Shape.** Fit a simple **trapezoid** to the folded transit: depth $\delta$, total duration
   $T_{14}$ (first to last contact) and ingress time.
2. **Timing.** Fit the mid-time of *each individual transit* with that shape.
3. **Period.** Fit a straight line to *transit number vs. mid-time*. Its slope is the period. This
   uses the whole 27-day baseline as a lever, so it is far more precise than the BLS grid.
4. **Second pass.** Re-do the detrending while *ignoring the in-transit points we have just located*
   (so the trend cannot be dragged down by the dips), then repeat 1–3.

Everything still comes from the data; the mask in step 4 is built from *our own* detection.
""")
code(r'''
first = measurement.measure(t, f, BLS_PERIOD, t0_bls, best["duration"])

# second pass: detrend again with our own transits masked
mask = pipeline.transit_mask(lc.time, first["period_days"], first["t0_btjd"], first["duration_days"])
clean2 = processing.clean(lc.time, lc.flux, lc.flux_err, lc.quality, detrend_window_days=1.0, transit_mask=mask)
t2, f2, e2 = clean2.time, clean2.flux, clean2.flux_err
result = measurement.measure(t2, f2, first["period_days"], first["t0_btjd"], first["duration_days"])
fit = result["fit"]

transits = pd.DataFrame(result["transits"])
eph = result["ephemeris"]

fig, ax = plt.subplots(1, 3, figsize=(13, 3.9))
dth = measurement.fold(t2, result["period_days"], result["t0_btjd"]) * 24
near = np.abs(dth) < 3.5
ax[0].plot(dth[near], f2[near], ".", ms=1.5, color=C_DATA, alpha=0.3)
xx = np.linspace(-3.5, 3.5, 600)
ax[0].plot(xx, measurement.trapezoid(xx / 24, fit["depth"], fit["duration"], fit["ingress"], fit["baseline"]), color=C_MODEL, lw=2, label="trapezoid fit")
ax[0].set_title("Shape: trapezoid fit", loc="left"); ax[0].set_xlabel("Hours from transit centre"); ax[0].set_ylabel("Relative flux"); ax[0].legend(fontsize=9)
ax[1].errorbar(transits.epoch, np.array(eph["residuals_minutes"]), transits.t_mid_err * 1440, fmt="o", ms=4, color=C_DATA)
ax[1].axhline(0, color=C_MODEL, lw=1)
ax[1].set_title("Timing: each transit vs. a perfect clock", loc="left"); ax[1].set_xlabel("Transit number"); ax[1].set_ylabel("Observed − predicted [min]")
ax[2].errorbar(transits.epoch, transits.depth * 100, transits.depth_err * 100, fmt="o", ms=4, color=C_DATA)
ax[2].axhline(fit["depth"] * 100, color=C_MODEL, lw=1)
ax[2].set_title("Depth of each individual transit", loc="left"); ax[2].set_xlabel("Transit number"); ax[2].set_ylabel("Depth [%]")
plt.tight_layout()
print("Saved", savefig("08_measurements.png"))
plt.show()

print(f"Individual transits measured : {result['n_transits']}")
print(f"Orbital period P             : {result['period_days']:.6f} ± {result['period_err_days']:.6f} d   (BLS grid value was {BLS_PERIOD:.5f})")
print(f"Transit depth δ (trapezoid)  : {result['depth'] * 100:.3f} %   (simple in/out average: {result['box_depth'] * 100:.3f} %)")
print(f"Transit duration T14         : {result['duration_hours']:.3f} h   (ingress ≈ {result['ingress_hours'] * 60:.0f} min)")
print(f"Mid-transit time T0          : BTJD {result['t0_btjd']:.5f}")
print(f"Transit timing scatter       : {result['timing_scatter_minutes'] * 60:.0f} seconds")
print(f"First pass (blind detrend) gave depth {first['depth'] * 100:.3f} %, duration {first['duration_hours']:.3f} h — "
      f"the second pass changed the depth by {(result['depth'] - first['depth']) * 1e6:+.0f} ppm.")
''')
md(r"""
**Interpretation.** Each transit arrives within a few tens of seconds of a perfectly regular
schedule — the signature of an orbit. All individual depths agree with one another. The straight-line
fit sharpens the period well beyond the BLS grid. The second detrending pass barely changes anything
here because the trend was so small; for a star with stronger variability it would matter.

✏️ **Question.** The period uncertainty is tiny (fractions of a second) even though each transit
time is uncertain by tens of seconds. Explain how using many transits spread over 27 days achieves that.
""")

# ---------------------------------------------------------------------------- 14
md(r"""
## 14. Radius ratio and planet radius

From the depth we get the **radius ratio** $k = R_p/R_\star = \sqrt{\delta}$.

To turn a *ratio* into a *radius* we need the size of the star — something a transit cannot tell us.
That comes from other kinds of astronomy (the star's spectrum, its distance from Gaia parallax, and
stellar models). We read it from a small file of **stellar** properties; it contains nothing about
the planet.

**Assumptions hidden in $\delta = k^2$** — keep them in mind:

1. the planet emits no light of its own (fine at this precision);
2. *all* the measured light comes from WASP-18 — no "third light" from neighbouring stars
   (the pipeline's crowding metric says ≈ 99 %, and corrects for the rest);
3. the star's disk is uniformly bright. It is not: stars are brighter at the centre (**limb darkening**),
   so a planet crossing near the centre blocks *more* than its share of light. Our depth, measured at
   mid-transit, therefore slightly **over**-estimates $k^2$.
""")
code(r'''
star = pipeline.load_star()            # properties of the STAR, from independent measurements
R_star = star["adopted_radius"]["value_solar"]
R_star_err = 0.5 * (star["adopted_radius"]["err_plus_solar"] + star["adopted_radius"]["err_minus_solar"])
print(f"Stellar radius used: {R_star} ± {R_star_err:.3f} R_sun   [{star['adopted_radius']['citation']}]")

k = measurement.radius_ratio_from_depth(result["depth"])
radius = measurement.planet_radius(k, R_star)
result["planet_radius_jupiter"] = radius["jupiter_radii"]

print(f"\nRadius ratio  k = √δ = √{result['depth']:.5f} = {k:.4f}   → the planet is about 1/{1 / k:.1f} the width of its star")
print(f"Planet radius = k × R_star = {radius['solar_radii']:.4f} R_sun")
print(f"              = {radius['jupiter_radii']:.3f} Jupiter radii")
print(f"              = {radius['earth_radii']:.1f} Earth radii")
print(f"              = {radius['km']:,.0f} km")

fig, ax = plt.subplots(figsize=(6.2, 3.2))
ax.set_aspect("equal"); ax.axis("off")
ax.add_patch(plt.Circle((0, 0), 1, color="#f4c95d"))
ax.add_patch(plt.Circle((0.35, 0.2), k, color="#1b2238"))
ax.add_patch(plt.Circle((1.6, 0.2), measurement.convert_radius(1, "jupiter", "sun") / R_star, color="#c98b5a"))
ax.add_patch(plt.Circle((2.0, 0.2), measurement.convert_radius(1, "earth", "sun") / R_star, color="#4f86c6"))
ax.text(0, -1.18, "WASP-18", ha="center"); ax.text(0.35, 0.2 + k + 0.05, "planet", ha="center", fontsize=8)
ax.text(1.6, 0.36, "Jupiter", ha="center", fontsize=8); ax.text(2.0, 0.27, "Earth", ha="center", fontsize=8)
ax.set_xlim(-1.1, 2.3); ax.set_ylim(-1.3, 1.1)
ax.set_title("To scale: star, our planet estimate, Jupiter and Earth", fontsize=10)
print("Saved", savefig("09_scale_diagram.png"))
plt.show()
''')
md(r"""
**Interpretation.** The transiting object is roughly a tenth the width of its star — larger than
Jupiter. With a period under one day, it is a giant planet skimming its star: a **hot Jupiter**.

Careful, though: a transit gives **size, not mass**. A 1.3-Jupiter-radius object could be a gas-giant
planet, a brown dwarf, or even a very small star — they are all about the same size! Telling them
apart needs the object's mass, measured from the star's wobble (radial velocities). And without mass
*and* radius we cannot compute a density, so the transit alone says little about composition.

✏️ **Question.** If the true stellar radius were 5 % larger than the value we used, how would our
planet radius change? What about the radius *ratio*?
""")

# ---------------------------------------------------------------------------- 15
md(r"""
## 15. Uncertainties and limitations

"How big is the planet?" always deserves the follow-up "…and how sure are you?". There are different
*kinds* of uncertainty, and mixing them up is a classic mistake:

* **Statistical (numerical) precision** — how much would the answer wobble if the same measurement
  were repeated with different random noise? We estimate it two ways: from the fit, and from the
  scatter between the individual transits.
* **Systematic uncertainty** — how much could the answer be *shifted* by our choices and assumptions?
  More data does not shrink these. We test three: the detrending window, the stellar radius, and limb
  darkening.
""")
code(r'''
# --- statistical
depth_stat_fit = result["depth_formal_err"]
depth_stat_scatter = result["depth_per_transit_err"]
print("STATISTICAL precision of the depth")
print(f"   from the fit covariance        : ± {depth_stat_fit * 1e6:.0f} ppm")
print(f"   from scatter between transits  : ± {depth_stat_scatter * 1e6:.0f} ppm  ({result['n_transits']} transits)")
print(f"   → radius ratio k = {k:.4f} ± {result['radius_ratio_err']:.4f} (statistical only)")

# --- systematic 1: detrending window
print("\nSYSTEMATIC 1 — detrending choice (same data, different running-median windows)")
rows = []
for window in (0.5, 0.75, 1.0, 1.5, 2.0):
    c = processing.clean(lc.time, lc.flux, lc.flux_err, lc.quality, detrend_window_days=window, transit_mask=mask)
    r = measurement.measure(c.time, c.flux, result["period_days"], result["t0_btjd"], result["duration_days"])
    rows.append({"window [d]": window, "depth [%]": r["depth"] * 100, "duration [h]": r["duration_hours"], "period [d]": r["period_days"]})
window_table = pd.DataFrame(rows)
display(window_table.round({"depth [%]": 4, "duration [h]": 4, "period [d]": 7}))
depth_sys_detrend = float(np.ptp(window_table["depth [%]"]) / 100 / 2)
print(f"   → depth changes by ± {depth_sys_detrend * 1e6:.0f} ppm depending on this choice")

# --- systematic 2: the stellar radius
print("\nSYSTEMATIC 2 — the stellar radius (published values for WASP-18)")
others = pd.DataFrame(star["other_published_radii"]).drop_duplicates(subset=["value_solar", "citation"])
lo, hi = others.value_solar.min(), others.value_solar.max()
rj = radius["jupiter_radii"]
print(f"   published stellar radii range from {lo} to {hi} R_sun ({len(others)} values)")
print(f"   → planet radius would range from {rj * lo / R_star:.3f} to {rj * hi / R_star:.3f} R_Jup "
      f"(± {(hi - lo) / 2 / R_star * 100:.0f} %)")
rj_err_star = rj * R_star_err / R_star
rj_err_stat = rj * result["radius_ratio_err"] / k

# --- systematic 3: limb darkening
print("\nSYSTEMATIC 3 — limb darkening (we assumed a uniformly bright star)")
print("   Mid-transit depth exceeds k² when the planet crosses the brighter central part of the disk.")
print(f"   Our own data show the size of the effect: the centre of the transit is {result['box_depth'] * 100:.3f} % deep,")
print(f"   while the best 'flat-bottomed' trapezoid has {result['depth'] * 100:.3f} % — a {(result['box_depth'] / result['depth'] - 1) * 100:.0f} % difference caused by the curved bottom.")
print("   A proper fit with a limb-darkened transit model would remove this bias (see the exercises).")

print("\nSUMMARY")
print(f"   R_p = {rj:.2f} R_Jup   ± {rj_err_stat:.3f} (statistical)   ± {rj_err_star:.2f} (stellar radius)   "
      f"and biased high by a few % (limb darkening)")
uncertainty_summary = {
    "depth_statistical_fit": depth_stat_fit, "depth_statistical_per_transit": depth_stat_scatter,
    "depth_systematic_detrending": depth_sys_detrend,
    "planet_radius_jupiter_err_statistical": rj_err_stat, "planet_radius_jupiter_err_stellar_radius": rj_err_star,
    "stellar_radius_range_solar": [float(lo), float(hi)],
}
''')
md(r"""
**Interpretation.** The statistical precision is superb: tens of parts per million. But the honest
uncertainty on the planet's radius is dominated by things *more data would not fix*: how well we know
the star, and the simplified physics in our model. That is typical of modern exoplanet science.

**Limitations of this analysis** (they go into your report):

1. A trapezoid ignores limb darkening, so the depth is not exactly $(R_p/R_\star)^2$.
2. The planet's radius is only as good as the externally supplied stellar radius.
3. One 27-day sector: the period is good to a fraction of a second, but predictions drift over years.
4. A transit gives no mass: by itself it cannot prove the object is a planet rather than a small star.
5. We used the pipeline's light curve and trusted its aperture, background and crowding corrections.
6. We assumed a perfectly periodic, circular-looking signal and did not model the planet's own glow
   or the star's tidal distortion, both of which are present at the ~0.01–0.03 % level in this system.

✏️ **Question.** Which of these limitations could *you* reduce with the tools you now have, and
which need a different telescope or instrument?
""")

# ---------------------------------------------------------------------------- 16
md(r"""
## 16. Reveal: compare with published measurements

Your analysis is finished and frozen. **Only now** do we open the reference file of published values
(from the NASA Exoplanet Archive). There is not one "official" answer: different teams, data and
models give slightly different numbers, so we compare with several.
""")
code(r'''
frozen = {key: result[key] for key in ("period_days", "depth", "duration_hours", "radius_ratio", "planet_radius_jupiter")}

from exoplanet_detective import references           # imported here, and nowhere earlier
refs = references.load_references()
primary = references.primary(refs)
same_data = next(s for s in refs["solutions"] if s["id"] == refs["same_data_solution"])

print(f"\nPrimary comparison: {primary['citation']} — {refs['primary_solution_reason']}")
comparison = references.comparison_table(result, primary)
display(pd.DataFrame(comparison).rename(columns={"measured": "ours", "reference": "published", "percent": "difference [%]"})
        .style.format({"ours": "{:.6g}", "published": "{:.6g}", "difference": "{:+.3g}", "difference [%]": "{:+.3f}"}))

print(f"Second comparison: {same_data['citation']} — {refs['same_data_solution_reason']}")
comparison_same = references.comparison_table(result, same_data)
display(pd.DataFrame(comparison_same).rename(columns={"measured": "ours", "reference": "published", "percent": "difference [%]"})
        .style.format({"ours": "{:.6g}", "published": "{:.6g}", "difference": "{:+.3g}", "difference [%]": "{:+.3f}"}))

print("Range across ALL published solutions in the archive:")
spread = pd.DataFrame(refs["spread_across_solutions"]).T
spread["ours"] = [result["period_days"], result["depth"] * 100, result["duration_hours"], result["radius_ratio"],
                  result["planet_radius_jupiter"], R_star]
display(spread[["min", "max", "n_solutions", "ours"]])

manual_vs_ref = references.compare(manual["period"], primary["period_days"])
bls_vs_ref = references.compare(BLS_PERIOD, primary["period_days"])
refined_vs_ref = references.compare(result["period_days"], primary["period_days"])
print(f"Period, three ways:   manual {manual['period']:.4f} d ({manual_vs_ref['percent']:+.3f} %)   |   "
      f"BLS {BLS_PERIOD:.5f} d ({bls_vs_ref['percent']:+.4f} %)   |   refined {result['period_days']:.6f} d ({refined_vs_ref['percent']:+.5f} %)")
print(f"Refined period differs from the published one by {abs(refined_vs_ref['difference']) * 86400:.2f} s "
      f"= {abs(refined_vs_ref['difference']) / result['period_err_days']:.1f} × our own uncertainty.")
print(f"Planet mass (from radial velocities, NOT from our data): {primary['planet_mass_jupiter']} Jupiter masses.")

# The reveal must not have changed anything we measured:
assert all(result[key] == value for key, value in frozen.items()), "Results changed after opening the references!"
print("\n✔ Discovery results are identical before and after opening the reference file.")
''')
md(r"""
**Interpretation.**

* **Period** — recovered to a few parts per million. Excellent.
* **Duration** — agrees within a few percent.
* **Depth and radius ratio** — our depth is inside the published range, and our radius ratio sits at
  (just above) its upper end. That is the direction predicted in sections 14–15: published analyses
  fit limb-darkened transit models; our trapezoid did not, and you can see in the fit plot that it
  cannot follow the curved bottom of the transit.
* **Planet radius** — within the spread of published values, which itself is ±10 %, mostly because
  different papers adopt different stellar radii.

**What we have and have not shown.** We *independently recovered a known periodic transit signal* in
public data and measured its properties. We did **not** independently *confirm that it is a planet*.
That conclusion rests on additional evidence gathered by other astronomers: the star's
radial-velocity wobble (which gives a mass of about 10 Jupiters — heavy, but planetary), follow-up
photometry from other telescopes, and checks that rule out impostors such as blended eclipsing
binaries.

✏️ **Question.** Our period differs from the published one by a tiny amount. After 10 years
(≈ 3 900 orbits), how many minutes early or late would a transit prediction based on *our* period be?
Is that a failure of our analysis?
""")

# ---------------------------------------------------------------------------- 17
md(r"""
## 17. Your research report

Science is not finished until it is written down so that someone else can check it. The cell below
gathers what you did — data, choices, results, comparison, limitations — into a summary figure and a
machine-readable JSON report.
""")
code(r'''
limitations = [
    "Trapezoid transit model without limb darkening: the measured depth slightly over-estimates (Rp/R*)^2.",
    "Planet radius depends on an externally published stellar radius (published values span about ±6 %).",
    "Single 27-day TESS sector: a short baseline for long-term transit predictions.",
    "Transit photometry gives no mass: on its own it cannot prove the companion is a planet.",
    "Pipeline (SPOC PDCSAP) aperture, background and crowding corrections were taken on trust.",
    "Planetary phase curve, secondary eclipse and stellar tidal distortion were not modelled.",
]
open_questions = [
    "How much does a limb-darkened transit model change the radius ratio?",
    "Do later TESS sectors give the same period, or is the orbit slowly changing (tidal decay)?",
    "Can the secondary eclipse (the planet passing behind the star) be detected in these data?",
]

# ---- summary figure
fig, ax = plt.subplots(2, 2, figsize=(12, 7.5))
ax[0, 0].plot(t2, f2, ".", ms=1, color=C_DATA); ax[0, 0].set_title("A · Cleaned TESS light curve (real data)", loc="left")
ax[0, 0].set_xlabel("Time [BTJD]"); ax[0, 0].set_ylabel("Relative flux")
ax[0, 1].plot(bls.period, sde, color=C_DATA, lw=0.6); ax[0, 1].set_xscale("log")
ax[0, 1].set_xticks([0.5, 1, 2, 3, 5, 9]); ax[0, 1].set_xticklabels(["0.5", "1", "2", "3", "5", "9"])
ax[0, 1].set_title(f"B · BLS periodogram — peak at {BLS_PERIOD:.4f} d", loc="left"); ax[0, 1].set_xlabel("Trial period [d]"); ax[0, 1].set_ylabel("SDE [σ]")
ax[1, 0].plot(dth[near], f2[near], ".", ms=1.5, color=C_DATA, alpha=0.3)
ax[1, 0].plot(xx, measurement.trapezoid(xx / 24, fit["depth"], fit["duration"], fit["ingress"], fit["baseline"]), color=C_MODEL, lw=2)
ax[1, 0].set_title(f"C · Folded transit: depth {result['depth'] * 100:.3f} %, duration {result['duration_hours']:.2f} h", loc="left")
ax[1, 0].set_xlabel("Hours from transit centre"); ax[1, 0].set_ylabel("Relative flux")
ax[1, 1].axis("off")
summary_text = (
    f"RESEARCH SUMMARY — {MY_NAME}\n\n"
    f"Target      WASP-18 (TIC {m['tic_id']})\n"
    f"Data        TESS Sector {m['sector']}, SPOC PDCSAP, 2-min cadence\n"
    f"Observed    {m['date_obs_start'][:10]} to {m['date_obs_end'][:10]}\n"
    f"Transits    {result['n_transits']} measured individually\n\n"
    f"Period      {result['period_days']:.6f} ± {result['period_err_days']:.6f} d\n"
    f"Depth       {result['depth'] * 100:.3f} %\n"
    f"Duration    {result['duration_hours']:.3f} h\n"
    f"Rp / R*     {k:.4f}\n"
    f"Rp          {rj:.2f} R_Jup  (R* = {R_star} R_sun)\n\n"
    f"vs. {primary['citation']}:\n"
    + "\n".join(f"  {row['quantity']:<20s} {row['percent']:+.3f} %" for row in comparison)
)
ax[1, 1].text(0, 1, summary_text, va="top", family="monospace", fontsize=9.5)
plt.tight_layout()
summary_figure = savefig("10_research_summary.png")
print("Saved", summary_figure)
plt.show()

# ---- machine-readable report
report = export.build_report(
    author=MY_NAME,
    product_meta=lc.meta,
    processing_log=clean2.log,
    bls_settings=bls.settings,
    bls_peaks=peaks,
    measured=result,
    stellar_radius={"value_solar": R_star, "err_solar": R_star_err, "citation": star["adopted_radius"]["citation"]},
    planet_radius=radius,
    manual_estimate={"period_days": manual["period"], "n_dips": manual["n_dips"], "method": "straight line through spotted dip times"},
    comparison=comparison + [dict(row, quantity=row["quantity"] + " (vs same-data solution)") for row in comparison_same],
    reference_source=f"{primary['citation']} and {same_data['citation']}, via {refs['source']} (retrieved {refs['retrieved']})",
    limitations=limitations,
    open_questions=open_questions,
    figures=sorted(str(p.relative_to(REPO_ROOT)) for p in FIG_DIR.glob("*.png")),
    notes=f"Hypothesis: {MY_HYPOTHESIS} | Would change my mind: {WHAT_WOULD_CHANGE_MY_MIND}",
)
report["uncertainties"] = uncertainty_summary
report["odd_even_check"] = odd_even
report_path = export.write_json(OUT_DIR / "research_report.json", report)
transits.to_csv(OUT_DIR / "individual_transits.csv", index=False)
pd.DataFrame({"time_btjd": t2, "flux": f2, "flux_err": e2}).to_csv(OUT_DIR / "cleaned_light_curve.csv", index=False, float_format="%.7f")
print("Report written to", report_path.relative_to(REPO_ROOT))
print("Also saved: individual_transits.csv, cleaned_light_curve.csv")
''')
md(r"""
**Interpretation.** The JSON report contains every number you computed, the exact data product, and
each processing choice. Someone else could repeat your work from it — the real test of a result.

✏️ **Question.** Read your hypothesis from section 1 again. Was it supported? Is there anything you
would now word differently?
""")

# ---------------------------------------------------------------------------- 18
md(r"""
## 18. Independent exercises and extension challenges

You now have every tool needed for real follow-up work. In rough order of difficulty:

1. **Another sector.** Change `sector=2` to `sector=3` in section 4 (online mode) and repeat. Do the
   period and depth agree within your uncertainties?
2. **Combine sectors.** Measure transit times in sectors 2, 3, 29 and 30 and fit one straight line
   through all of them. How much does the period uncertainty shrink with a two-year baseline?
3. **Another planet.** Try `"WASP-121"`, `"HAT-P-7"` or `"TOI-270"`. You will need to revisit the
   detrending window and the BLS grid. (TOI-270 has *three* planets — after finding one, mask its
   transits and search again.)
4. **Limb darkening.** Replace the trapezoid with a physically correct transit model (for example
   with the `batman` package) and fit the radius ratio and limb-darkening coefficients. Does $k$ move
   towards the published values?
5. **The planet's own light.** Fold the light curve and look half an orbit away from the transit.
   WASP-18 b is so hot that a tiny dip (a few hundredths of a percent) is visible when the planet
   passes *behind* the star. Can you find it?
6. **From pixels.** Download the *target pixel file* with `lk.search_targetpixelfile("WASP-18",
   sector=2)`, choose your own aperture and build your own light curve. How does its noise compare
   with the pipeline's?

The starter cell below shows the pattern for exercise 5 — it is yours to extend.
""")
code(r'''
# Starter for exercise 5: average the out-of-transit light curve in orbital-phase bins.
phase = ((t2 - result["t0_btjd"]) / result["period_days"]) % 1.0
out_of_transit = np.abs(phase - 0.5) < 0.42               # everything except the transit itself
bins = np.linspace(0.08, 0.92, 43)
which = np.digitize(phase[out_of_transit], bins)
centres_ph = np.array([phase[out_of_transit][which == i].mean() for i in range(1, len(bins))])
means_ph = np.array([f2[out_of_transit][which == i].mean() for i in range(1, len(bins))])
errs_ph = np.array([f2[out_of_transit][which == i].std() / np.sqrt((which == i).sum()) for i in range(1, len(bins))])

fig, ax = plt.subplots(figsize=(11, 3.6))
ax.errorbar(centres_ph, (means_ph - 1) * 1e6, errs_ph * 1e6, fmt="o", ms=4, color=C_DATA)
ax.axvline(0.5, color=C_ACCENT, ls="--", lw=1)
ax.set_xlabel("Orbital phase (transit at 0, planet behind star at 0.5)"); ax.set_ylabel("Relative flux − 1  [ppm]")
ax.set_title("Out-of-transit light curve, folded and binned (real data) — what do you see at phase 0.5?", loc="left")
print("Saved", savefig("11_exercise_phase_curve.png"))
plt.show()
print("Note: our 1-day running-median detrending was not designed to preserve signals that last a whole orbit,")
print("so treat this plot as a first look, not a measurement. Improving it is the exercise.")
''')
md(r"""
---
### What you did

You took public data from a NASA space telescope, cleaned it without destroying the signal, found a
periodic dip with a blind search, measured its period to better than a second, estimated the size of
the transiting body, quantified what you do and do not know, and checked yourself against the
literature. That is — genuinely — how transiting exoplanets are found and characterised.

**Data credit.** This notebook uses data collected by the TESS mission, obtained from the MAST archive
at the Space Telescope Science Institute. Funding for TESS is provided by NASA's Explorer Program. The
light curve was produced by the TESS Science Processing Operations Center at NASA Ames. Reference
values are from the NASA Exoplanet Archive. Analysis built with Lightkurve, Astropy, NumPy, SciPy,
pandas and Matplotlib.
""")

nb = nbf.v4.new_notebook()
nb["cells"] = cells
nb["metadata"] = {
    "kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
    "language_info": {"name": "python"},
    "colab": {"provenance": [], "toc_visible": True},
}
OUT.parent.mkdir(exist_ok=True)
nbf.write(nb, OUT)
print(f"wrote {OUT.relative_to(ROOT)} with {len(cells)} cells")
