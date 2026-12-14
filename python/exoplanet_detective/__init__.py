"""Exoplanet Detective: shared analysis code for the notebook, scripts and website data.

Module map
----------
data         find, download and load TESS light curves (online from MAST, or the offline sample)
processing   quality filtering, normalisation, outlier rejection, detrending
detection    Box Least Squares period search and peak / alias diagnostics
measurement  phase folding, transit depth / duration / period, radii, uncertainties
references   published values -- only to be loaded AFTER the discovery analysis
export       research report and website dataset writers
"""

__version__ = "1.0.0"
