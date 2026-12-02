// Exact population fields for mu_0 = N(0, I_2) and mu_1 = sum_j p_j delta_{a_j}  (port of btm/exact.py).
// BTM:  j(x) = sum_j p_j (a_j - x) int alpha^{-3} phi((x - (1-alpha) a_j)/alpha) dalpha,  b = j / nu.
// Coulomb (nu = 1): closed form, no training.
(function () {
  "use strict";
  const K = 80, AMIN = 1e-5;
  const TAU = new Float64Array(K), W = new Float64Array(K);
  for (let k = 0; k < K; k++) {
    TAU[k] = Math.log(AMIN) * (1 - k / (K - 1));
    W[k] = Math.log((-Math.log(AMIN) / (K - 1)) * (k === 0 || k === K - 1 ? 0.5 : 1));
  }
  const ALPHA = TAU.map(Math.exp);

  // Field at (x, y). kind: "btm" (par = schedule exponent a, sets speed only) or "coulomb".
  function field(x, y, atoms, p, kind, par) {
    const J = atoms.length;
    if (kind === "coulomb") {
      const r2 = x * x + y * y, g = r2 > 1e-12 ? (1 - Math.exp(-r2 / 2)) / r2 : 0.5;
      let bx = x * g, by = y * g;
      for (let j = 0; j < J; j++) {
        const dx = x - atoms[j][0], dy = y - atoms[j][1], d2 = Math.max(dx * dx + dy * dy, 1e-12);
        bx -= p[j] * dx / d2; by -= p[j] * dy / d2;
      }
      return [bx / (2 * Math.PI), by / (2 * Math.PI)];
    }
    const a = par || 1;
    const lk = new Float64Array(J * K);
    let mx = -Infinity;
    for (let j = 0; j < J; j++) {
      for (let k = 0; k < K; k++) {
        const al = ALPHA[k], dx = x - (1 - al) * atoms[j][0], dy = y - (1 - al) * atoms[j][1];
        const v = -2 * TAU[k] - (dx * dx + dy * dy) / (2 * al * al) + W[k] + Math.log(p[j]);
        lk[j * K + k] = v; if (v > mx) mx = v;
      }
    }
    let den = 0; const num = new Float64Array(J);
    for (let j = 0; j < J; j++) {
      for (let k = 0; k < K; k++) {
        const e = Math.exp(lk[j * K + k] - mx), t = TAU[k];
        num[j] += e; den += e * Math.exp(t / a) / a;
      }
    }
    let bx = 0, by = 0;
    for (let j = 0; j < J; j++) { const c = num[j] / den; bx += c * (atoms[j][0] - x); by += c * (atoms[j][1] - y); }
    return [bx, by];
  }

  // Field sampled on an n x n grid over [-L, L]^2, with bilinear lookup.
  function Grid(atoms, p, kind, par, L, n) {
    const bx = new Float32Array(n * n), by = new Float32Array(n * n), h = (2 * L) / (n - 1);
    for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
      const v = field(-L + k * h, -L + i * h, atoms, p, kind, par);
      bx[i * n + k] = v[0]; by[i * n + k] = v[1];
    }
    this.L = L; this.n = n; this.h = h; this.bx = bx; this.by = by; this.atoms = atoms; this.p = p; this.kind = kind; this.par = par;
  }
  // Rebuild a grid from pre-saved arrays (data/precomputed.js) without recomputing the field.
  Grid.fromArrays = function (atoms, p, kind, par, L, n, bx, by) {
    const g = Object.create(Grid.prototype);
    Object.assign(g, { atoms, p, kind, par, L, n, h: (2 * L) / (n - 1), bx, by });
    return g;
  };
  Grid.prototype.at = function (x, y) {
    if (Math.abs(x) > this.L || Math.abs(y) > this.L) return field(x, y, this.atoms, this.p, this.kind, this.par);
    const n = this.n, u = Math.min(Math.max((x + this.L) / this.h, 0), n - 1.001);
    const v = Math.min(Math.max((y + this.L) / this.h, 0), n - 1.001);
    const k = Math.floor(u), i = Math.floor(v), fu = u - k, fv = v - i, o = i * n + k;
    const lerp = (A) => (A[o] * (1 - fu) + A[o + 1] * fu) * (1 - fv) + (A[o + n] * (1 - fu) + A[o + n + 1] * fu) * fv;
    return [lerp(this.bx), lerp(this.by)];
  };
  // Follow the streamline (unit-speed steps: only the endpoint matters). Returns atom index or -1.
  Grid.prototype.endpoint = function (x, y, path) {
    const A = this.atoms, step = 0.02;
    for (let s = 0; s < 1500; s++) {
      for (let j = 0; j < A.length; j++) {
        const dx = x - A[j][0], dy = y - A[j][1];
        if (dx * dx + dy * dy < 0.0016) { if (path) path.push([A[j][0], A[j][1]]); return j; }
      }
      const b = this.at(x, y), nb = Math.hypot(b[0], b[1]);
      if (nb < 1e-9) return -1;
      const h = step * Math.max(1, Math.hypot(x, y) - 2);  // longer steps far out, where Coulomb lines loop wide
      x += h * b[0] / nb; y += h * b[1] / nb;
      if (path) path.push([x, y]);
    }
    return -1;
  };
  // Basin labels on an m x m raster of [-R, R]^2 and the Gaussian mass of each basin.
  Grid.prototype.basins = function (R, m) {
    const lab = new Int8Array(m * m), J = this.atoms.length, mass = new Float64Array(J), h = (2 * R) / m;
    let tot = 0;
    for (let i = 0; i < m; i++) for (let k = 0; k < m; k++) {
      const x = -R + (k + 0.5) * h, y = R - (i + 0.5) * h, j = this.endpoint(x, y);
      lab[i * m + k] = j;
      const w = Math.exp(-(x * x + y * y) / 2);
      tot += w; if (j >= 0) mass[j] += w;
    }
    for (let j = 0; j < J; j++) mass[j] /= tot;
    return { lab, mass, m, R };
  };

  window.BTMField = { field, Grid };
})();
