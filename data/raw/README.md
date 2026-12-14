# data/raw — archive download cache

FITS files downloaded from MAST by `lightkurve` land here (in a `mastDownload/`
sub-folder). They are **not** committed to git: they can be re-created exactly with

    uv run python scripts/prepare_data.py

The file used by this project and its checksum are recorded in `data/provenance.json`.
