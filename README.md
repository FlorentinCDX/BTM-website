# BTM project page

Static site for *Beckmann Transport Models: From Autonomous Flows to One-Step Maps* (NeurIPS 2026). No build step.

```bash
python -m http.server 8000      # then open http://localhost:8000
```

To publish with GitHub Pages: push this folder to a repository and enable Pages on the `main` branch, root folder.

- `js/field.js` computes the exact population fields (BTM, EqM, Coulomb) for a Gaussian source and five weighted atoms. It is a port of `btm/exact.py` from the code repository.
- `js/main.js` drives the interactive figures.
- `data/map_iterates.json` holds samples of a learned one-step map and its iterates, exported by `scripts/fig2_iterated_map.py`.
- `img/` holds figures 4 and 9 from the code repository and the ImageNet samples from the paper.

Before publishing, replace `OWNER` in `index.html` with the GitHub owner of the code repository.
