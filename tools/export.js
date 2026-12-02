// Computes everything heavy once (exact fields, basins, streamlines) for data/precomputed.js.
// Run with: python tools/build_data.py
(function () {
  const F = window.BTMField;
  const ATOMS = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7]];
  const L = 3.3, RDISK = 3.15, GRID_L = L + 0.3, GRID_N = 111, M = 170, SEEDS = 16;
  const PRESETS = { paper: [0.3, 0.3, 0.15, 0.15, 0.1], uniform: [0.2, 0.2, 0.2, 0.2, 0.2],
                    heavy1: [0.6, 0.1, 0.1, 0.1, 0.1], heavy5: [0.15, 0.15, 0.1, 0.1, 0.5] };
  const b64 = (typed) => { let s = ""; const u = new Uint8Array(typed.buffer); for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
  const r2 = (x) => Math.round(x * 100) / 100;
  function lines(G) {
    const out = [];
    for (let i = 0; i < SEEDS; i++) for (let k = 0; k < SEEDS; k++) {
      const x0 = -RDISK + (2 * RDISK * (k + 0.5)) / SEEDS, y0 = -RDISK + (2 * RDISK * (i + 0.5)) / SEEDS;
      if (Math.hypot(x0, y0) > RDISK - 0.05) continue;
      const path = [[x0, y0]]; G.endpoint(x0, y0, path);
      const flat = [];
      for (let q = 0; q < Math.min(path.length, 90); q += 3) flat.push(r2(path[q][0]), r2(path[q][1]));
      out.push(flat);
    }
    return out;
  }
  function entry(G) {
    const B = G.basins(L, M);
    return { m: M, R: L, lab: b64(B.lab), mass: Array.from(B.mass, (x) => +x.toFixed(4)), lines: lines(G) };
  }
  const out = { grid: null, fields: {} };
  for (const [name, p] of Object.entries(PRESETS)) {
    const G = new F.Grid(ATOMS, p, "btm", 1, GRID_L, GRID_N);
    out.fields[name] = Object.assign(entry(G), { p });
    if (name === "paper") out.grid = { L: GRID_L, n: GRID_N, bx: b64(G.bx), by: b64(G.by) };
  }
  out.fields.coulomb = Object.assign(entry(new F.Grid(ATOMS, PRESETS.paper, "coulomb", 0, GRID_L, GRID_N)), { p: PRESETS.paper });
  window.__export = out;
})();
