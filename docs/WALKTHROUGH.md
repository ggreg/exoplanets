# Walkthrough

About two hours for the website; the notebook is a separate session.

1. **Start** at the landing page and open Chapter 1.
2. **Chapter 1**: rotate the orbit until the planet crosses the star and watch the brightness dip.
   Predict what doubling the planet's radius does to the depth, then test it.
3. **Chapter 2**: pick pixels in the real TESS image of WASP-18 and see how the aperture changes
   the light curve. Use the noise lab to see when a dip becomes detectable.
4. **Chapter 3**: explore 27 days of real measurements. Switch between raw, cleaned and detrended
   views, inspect the quality flags, and mark the dips you see.
5. **Chapter 4**: estimate the period from your marks, fold the data by hand with a slider, then
   run the Box Least Squares search and watch the periodogram form. Check the ½× and 2× folds and
   the odd/even comparison. Adopt a period.
6. **Chapter 5**: read your period, depth, duration and radius ratio; choose a stellar radius and
   get the planet's size.
7. **Chapter 6**: declare your analysis finished and open the published values. See where your
   numbers sit among 19 published solutions, and why the radius ratio is slightly high.
8. **Report**: add your name, review, then *Save as PDF* or *Download JSON report*.
9. **Chapter 7**: choose a follow-up project.
10. **Mission Control** has all the tools on one page, for repeating the analysis with different
    settings or with your own CSV light curve.
11. **Notebook**: `uv run jupyter lab notebooks/01_rediscover_wasp18b.ipynb` and run the cells in
    order.

Screenshots of each stage are in [screenshots/](screenshots/); an exported report is in
[sample_report/](sample_report/) (produced by the automated end-to-end test, so its note is a test
string and the author field is empty).
