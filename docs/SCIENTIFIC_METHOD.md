# Scientific method

Everything below is implemented twice, in Python (`python/exoplanet_detective/`) and in TypeScript
(`website/lib/astronomy/`), and the two are tested against each other on the real data.

## 1. Data

One product: the TESS SPOC 2-minute light curve of WASP-18 (TIC 100100827), Sector 2. The analysis
uses `PDCSAP_FLUX`, the pipeline's systematics-corrected aperture photometry. Times are BTJD =
BJD(TDB) − 2457000. See [DATA_SOURCES.md](DATA_SOURCES.md).

## 2. Cleaning

| Step | Rule | Effect on this dataset |
|---|---|---|
| Quality filter | drop cadences with NaN flux or any non-zero `QUALITY` bit | 18,699 → 18,299 |
| Normalise | divide by the median flux | none removed |
| Outlier rejection | drop points more than 5 σ (σ = 1.4826 × MAD of residuals) from the running median of their neighbours within ±18 min | 3 removed |
| Detrend | divide by a running median, window 1 day | none removed |

Two design decisions matter:

- **Outliers are judged against neighbours, not the global level.** A global sigma clip removes the
  bottoms of transits (an early version did exactly that and halved the depth). A point is also not
  judged when its window does not extend on both sides, i.e. beside a data gap, because a one-sided
  median during ingress makes good points look bad.
- **The trend is refitted with the transits masked**, after the student's own search has located
  them. A running median is pulled down by dips; masking them recovers the depth. The mask comes
  only from the detected ephemeris, never from published values.

Window edges are compared with a tolerance of 10⁻⁵ d because the windows are exact multiples of
the cadence; without it, floating-point rounding of timestamps changes which points fall inside.

Known limitation: within half a window of the start, end, or the mid-sector gap the running median
is one-sided and biased.

## 3. Period search: Box Least Squares

Kovács, Zucker & Mazeh (2002). For each trial period and duration the data are folded and the
best-fitting box is found; the statistic is the log-likelihood gain of the box over a flat line,
which for depth δ with uncertainty σ_δ is ½(δ/σ_δ)².

- Grid uniform in frequency, Δf = d_min / (q · T²), with d_min the shortest duration, T the time
  span, q the oversampling factor (5 in the notebook: 170,396 trial periods).
- Period range 0.5 d to T/3 (three transits guaranteed). The lower bound is a physical choice, not
  tuned to the answer.
- Durations 1–4 h, restricted to less than 20 % of the shortest period.
- Significance: signal detection efficiency, SDE = (peak − mean) / standard deviation of the
  spectrum.

The published period is never passed to the search. In the Python package, `references.py` is
imported only after discovery; on the website the reference file is not even requested until the
student opens it (verified by an end-to-end test that watches the network).

Result: strongest peak at 0.94147 d, SDE 17. All other significant peaks are integer multiples or
simple fractions of it and are labelled as such.

## 4. Vetting

- **Harmonics**: fold at ½×, 1× and 2× the period. At 2× two equal dips appear; at ½× the dip is
  smeared.
- **Odd/even depth**: transits with odd and even numbers are measured separately. A difference
  would indicate an eclipsing binary at twice the period. Measured difference: 0.8 σ.
- **Individual transits**: 27 complete transits, mid-times scatter by 15 s about a linear
  ephemeris.

These checks do not rule out every false positive. The student is told that explicitly.

## 5. Measurement

1. Fold at the BLS period and fit a symmetric trapezoid (depth, total duration T14, ingress time,
   centre, baseline) by least squares.
2. Fit each complete transit with that shape, free mid-time and depth.
3. Fit mid-time against transit number with a straight line: slope = period, intercept = T0,
   uncertainties from the scatter about the line.
4. Refold with the refined ephemeris and refit.
5. k = Rp/R★ = √δ; Rp = k · R★ with IAU nominal radii for conversion.

Uncertainties: the period error is from the timing fit; the depth error is the standard error of
the per-transit depths (an empirical estimate that includes correlated noise); the radius error
propagates the stellar radius uncertainty, which dominates.

## 6. Results and comparison

| Quantity | Measured | Published range (NASA Exoplanet Archive) |
|---|---|---|
| Period | 0.941459 ± 0.000004 d | 0.941240 – 0.941453 d |
| Depth | 1.049 % | 0.875 – 1.145 % |
| Duration T14 | 2.179 h | 2.05 – 2.21 h |
| Rp/R★ | 0.1024 | 0.0958 – 0.1018 |
| Rp | 1.31 R_Jup | 1.11 – 1.37 R_Jup |

The period differs from the archive default by 0.6 s, 1.8 times the stated uncertainty. The radius
ratio is above the published range because √δ from a flat-bottomed model overestimates k for a
limb-darkened star. This is presented to the student as a model bias, not hidden.

## 7. Validation

- Synthetic injection tests for every stage (known period, depth, duration recovered).
- Real-data regression tests with tolerances.
- TypeScript vs Astropy: identical period grid, same best period, same harmonic family, matching
  measurements (`website/tests/parity.test.ts`).
- Notebook executed from a clean kernel in offline and online modes; results agree to 0.00 σ.

## References

- Kovács, G., Zucker, S., Mazeh, T. 2002, A&A 391, 369 (BLS)
- Ricker, G. R. et al. 2015, JATIS 1, 014003 (TESS)
- Jenkins, J. M. et al. 2016, Proc. SPIE 9913 (SPOC pipeline)
- Hellier, C. et al. 2009, Nature 460, 1098 (discovery of WASP-18 b)
- Shporer, A. et al. 2019, AJ 157, 178 (TESS phase curve of WASP-18 b, same sector)
- Cortés-Zuleta, P. et al. 2020, A&A 636, A98 (archive default parameters)
- Lightkurve Collaboration 2018, ascl:1812.013; Astropy Collaboration 2022, ApJ 935, 167
