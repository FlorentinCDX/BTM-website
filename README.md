# BTM project page

Static site for *Beckmann Transport Models: From Autonomous Flows to One-Step Maps* (NeurIPS 2026). No build step.

```bash
python -m http.server 8000      # then open http://localhost:8000
```

To publish with GitHub Pages: push this folder to a repository and enable Pages on the `main` branch, root folder.

- `js/field.js` computes the exact population fields (BTM, Coulomb) for a Gaussian source and five weighted atoms. It is a port of `btm/exact.py` from the code repository.
- `data/precomputed.js` holds the basins, streamlines and field grid so the page draws instantly. Regenerate it with `python tools/build_data.py` (needs `pip install playwright`) after changing `js/field.js` or `tools/export.js`.
- `js/main.js` drives the interactive figures.
- `data/map_iterates.js` holds samples of a learned one-step map and its iterates, exported by `scripts/fig2_iterated_map.py`.
- `img/` holds the ImageNet samples from the paper and `og.png`, the link-preview card (regenerate with `python tools/build_og.py`).

Code repository: https://github.com/FlorentinCDX/Beckmann-Transport-Models
