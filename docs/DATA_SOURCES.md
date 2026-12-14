# Data sources

## Light curve

| | |
|---|---|
| Target | WASP-18 = TIC 100100827 |
| Mission | TESS, Sector 2, camera 2, CCD 2 |
| Dates | 2018-08-23 to 2018-09-20 (UTC) |
| Product | SPOC 2-minute light curve, `tess2018234235059-s0002-0000000100100827-0121-s_lc.fits` |
| Archive | MAST, Space Telescope Science Institute |
| Collection DOI | [10.17909/t9-nmc8-f686](https://doi.org/10.17909/t9-nmc8-f686) |
| Column analysed | `PDCSAP_FLUX` (e⁻/s), with `PDCSAP_FLUX_ERR`, `QUALITY`, `SAP_FLUX` kept for comparison |
| Cadences | 18,699 (18,299 after the quality filter) |

MAST lists 51 TESS light-curve products for this star. The product is selected by an explicit rule
(`author == "SPOC"`, exposure 120 s, sector 2, must be unique), and the search table is saved in
`data/metadata/mast_search_wasp18.csv`. After download the script checks the header: TIC ID,
sector, coordinates, pipeline.

`data/provenance.json` records the archive URI, download URL, pipeline version, data release,
header values, selection rule, retrieval time and the SHA-256 of the bundled copy.
`scripts/verify_dataset.py --online` re-downloads the file and compares every cadence.

### Bundled copies

| File | Use |
|---|---|
| `data/processed/wasp18_tess_s0002_spoc_120s.csv` | notebook offline fallback (all cadences, unfiltered) |
| `website/public/data/wasp18_s2_lightcurve.json` | website (the same cadences, columnar JSON) |
| `website/public/data/wasp18_s2_tpf_sample.json` | Chapter 2 detector lab: real target-pixel frames from the same sector |

No value is altered. The raw FITS file is not committed (`data/raw/` explains how to fetch it).

## Stellar and planetary reference values

Retrieved programmatically from the NASA Exoplanet Archive TAP service (`ps` and `pscomppars`
tables) by `scripts/fetch_references.py`:

- `data/metadata/wasp18b_references.json`: 19 published solutions with citations; the archive's
  default (Cortés-Zuleta et al. 2020) is the primary comparison; Shporer et al. 2019 is flagged as
  the analysis of the same TESS data.
- `data/metadata/wasp18_star.json`: stellar parameters; adopted radius 1.319 +0.061/−0.062 R☉.

The project specification quoted approximate values (depth 0.9333 %, duration 2.179 h) that do not
match the archive's composite entry (1.041 %, 2.21 h). The archive is treated as the source of
truth and the specification's numbers are not used.

## Images

| File | NASA ID | Credit |
|---|---|---|
| `website/public/images/tess-cleanroom.jpg` | KSC-20180212-PH-JBS03_0088 | NASA/Ben Smegelsky |
| `website/public/images/tess-liftoff.jpg` | KSC-20180418-PH_KLS01_0041 | NASA/Kim Shiflett |

From images.nasa.gov, unmodified, used under NASA's media guidelines. Every diagram and animation
was drawn for this project and is labelled "illustration".

## Required acknowledgements

> This project includes data collected by the TESS mission, obtained from the MAST data archive at
> the Space Telescope Science Institute (STScI). Funding for the TESS mission is provided by the
> NASA Explorer Program. STScI is operated by the Association of Universities for Research in
> Astronomy, Inc., under NASA contract NAS 5–26555.

> This research has made use of the NASA Exoplanet Archive, which is operated by the California
> Institute of Technology, under contract with NASA under the Exoplanet Exploration Program.

Software: Lightkurve, Astropy, NumPy, SciPy, Matplotlib.
