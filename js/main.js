// Interactive figures. Every field is the exact population field from field.js; nothing is trained here.
(function () {
  "use strict";
  const F = window.BTMField;
  const ATOMS = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7]];
  const P0 = [0.3, 0.3, 0.15, 0.15, 0.1];
  const L = 3.3;          // half-width of the world shown in every disk canvas
  const RDISK = 3.15;     // radius of the drawn disk
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (id) => document.getElementById(id);

  // ---------- colours (read from CSS tokens so both themes work) ----------
  let C = {};
  function readColors() {
    const cs = getComputedStyle(document.documentElement), g = (n) => cs.getPropertyValue(n).trim();
    C = { bg: g("--canvas-bg"), ink: g("--ink"), muted: g("--muted"), rule: g("--rule"), panel: g("--panel"),
          rust: g("--rust"), atoms: ["--rust", "--navy", "--ochre", "--teal", "--olive"].map(g) };
  }
  const rgb = (hex) => { const h = hex.replace("#", ""); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };

  // ---------- canvas helpers ----------
  function setup(canvas, half) {
    const Lw = half || L, dpr = Math.min(window.devicePixelRatio || 1, 2), w = canvas.clientWidth || 300;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * dpr);
    const ctx = canvas.getContext("2d");
    const s = canvas.width / (2 * Lw);
    return { ctx, W: canvas.width, s, X: (x) => (x + Lw) * s, Y: (y) => (Lw - y) * s, dpr, Lw };
  }
  function toWorld(canvas, ev) {
    const r = canvas.getBoundingClientRect();
    return [((ev.clientX - r.left) / r.width) * 2 * L - L, L - ((ev.clientY - r.top) / r.height) * 2 * L];
  }
  const rdisk = (v) => (RDISK / L) * v.Lw;
  function diskClip(v) { v.ctx.save(); v.ctx.beginPath(); v.ctx.arc(v.X(0), v.Y(0), rdisk(v) * v.s, 0, 2 * Math.PI); v.ctx.clip(); }
  function diskOutline(v) {
    const c = v.ctx; c.restore(); c.save(); c.setLineDash([4 * v.dpr, 4 * v.dpr]); c.strokeStyle = C.muted; c.lineWidth = v.dpr;
    c.beginPath(); c.arc(v.X(0), v.Y(0), rdisk(v) * v.s, 0, 2 * Math.PI); c.stroke(); c.restore();
  }
  function drawAtoms(v, p, ring) {
    const c = v.ctx;
    ATOMS.forEach((a, j) => {
      const r = (5 + 22 * Math.sqrt(p[j])) * v.dpr;
      c.beginPath(); c.arc(v.X(a[0]), v.Y(a[1]), r, 0, 2 * Math.PI);
      if (ring) { c.lineWidth = 2 * v.dpr; c.strokeStyle = C.atoms[j]; c.stroke(); }
      else { c.fillStyle = C.atoms[j]; c.fill(); c.lineWidth = 2 * v.dpr; c.strokeStyle = C.bg; c.stroke(); }
    });
  }
  // Basin raster: colour = destination atom, intensity = Gaussian noise density, separatrices in background colour.
  function drawBasins(v, B, strength) {
    const m = B.m, img = new ImageData(m, m), bg = rgb(C.bg), cols = C.atoms.map(rgb), h = (2 * B.R) / m;
    for (let i = 0; i < m; i++) for (let k = 0; k < m; k++) {
      const o = i * m + k, j = B.lab[o], x = -B.R + (k + 0.5) * h, y = B.R - (i + 0.5) * h;
      const edge = (k > 0 && B.lab[o - 1] !== j) || (i > 0 && B.lab[o - m] !== j);
      const t = edge || j < 0 ? 0 : strength * (0.22 + 0.78 * Math.exp(-(x * x + y * y) / 2));
      const c = j < 0 ? bg : cols[j];
      for (let q = 0; q < 3; q++) img.data[4 * o + q] = bg[q] + (c[q] - bg[q]) * t;
      img.data[4 * o + 3] = 255;
    }
    const off = document.createElement("canvas"); off.width = m; off.height = m; off.getContext("2d").putImageData(img, 0, 0);
    v.ctx.imageSmoothingEnabled = true;
    const px = (L - B.R) * v.s; v.ctx.drawImage(off, px, px, 2 * B.R * v.s, 2 * B.R * v.s);
  }
  function drawStreamlines(v, G, color, alpha, n) {
    const c = v.ctx; c.strokeStyle = color; c.globalAlpha = alpha; c.lineWidth = 0.9 * v.dpr;
    for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
      const x0 = -RDISK + (2 * RDISK * (k + 0.5)) / n, y0 = -RDISK + (2 * RDISK * (i + 0.5)) / n;
      if (Math.hypot(x0, y0) > RDISK - 0.05) continue;
      const path = [[x0, y0]]; G.endpoint(x0, y0, path);
      const len = Math.min(path.length, 90);
      c.beginPath(); c.moveTo(v.X(x0), v.Y(y0));
      for (let q = 1; q < len; q++) c.lineTo(v.X(path[q][0]), v.Y(path[q][1]));
      c.stroke();
      if (len > 30) { // arrow head at the middle of the drawn segment
        const a = path[Math.floor(len / 2) - 2], b = path[Math.floor(len / 2)];
        const ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), hx = v.X(b[0]), hy = v.Y(b[1]), r = 4 * v.dpr;
        c.beginPath(); c.moveTo(hx - r * Math.cos(ang - 0.5), hy - r * Math.sin(ang - 0.5)); c.lineTo(hx, hy);
        c.lineTo(hx - r * Math.cos(ang + 0.5), hy - r * Math.sin(ang + 0.5)); c.stroke();
      }
    }
    c.globalAlpha = 1;
  }

  // ---------- bars ----------
  function makeBars(el, p) {
    el.innerHTML = "";
    const rows = p.map((pj, j) => {
      const row = document.createElement("div"); row.className = "bar-row";
      row.innerHTML = `<span class="lab">a<sub>${j + 1}</sub></span><span class="bar-track"><span class="bar-fill"></span><span class="bar-target"></span></span><span class="val"></span>`;
      el.appendChild(row); return row;
    });
    const scale = 0.62;
    return function update(vals, target) {
      const t = target || p;
      rows.forEach((row, j) => {
        row.querySelector(".bar-fill").style.width = `${(100 * vals[j]) / scale}%`;
        row.querySelector(".bar-fill").style.background = C.atoms[j];
        row.querySelector(".bar-target").style.left = `${(100 * t[j]) / scale}%`;
        row.querySelector(".val").textContent = `${vals[j].toFixed(3)} / ${t[j].toFixed(2)}`;
      });
    };
  }
  const mae = (m, p) => m.reduce((s, v, j) => s + Math.abs(v - p[j]), 0) / p.length;

  // ---------- cached exact fields ----------
  const cache = {};
  function grid(kind, par, p) {
    const key = `${kind}|${par}|${(p || P0).join(",")}`;
    if (!cache[key]) cache[key] = new F.Grid(ATOMS, p || P0, kind, par, L + 0.3, kind === "eqm" ? 221 : 111); // EqM basins are thin slivers: finer grid
    return cache[key];
  }
  const basinCache = new Map();
  function basins(G) { if (!basinCache.has(G)) basinCache.set(G, G.basins(L, 170)); return basinCache.get(G); }

  // =====================================================================
  // HERO: particles follow the exact BTM field (alpha_s = 1 - s) and freeze on the atoms.
  // =====================================================================
  function hero() {
    const canvas = $("hero"), G = grid("btm", 1), N = 2000;
    const upd = makeBars($("hero-bars"), P0);
    let v, bgLayer, parts, counts, done, t0, raf;
    const randn = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
    function staticLayer() {
      v = setup(canvas);
      bgLayer = document.createElement("canvas"); bgLayer.width = v.W; bgLayer.height = v.W;
      const keep = v.ctx; v.ctx = bgLayer.getContext("2d");
      v.ctx.fillStyle = C.bg; v.ctx.fillRect(0, 0, v.W, v.W);
      diskClip(v); drawStreamlines(v, G, C.ink, 0.11, 18); diskOutline(v);
      v.ctx = keep;
    }
    function reset() {
      parts = Array.from({ length: N }, () => { const x = randn(), y = randn(); return { x, y, j: -1 }; });
      counts = [0, 0, 0, 0, 0]; done = 0; t0 = performance.now();
    }
    function step() {
      for (const q of parts) {
        if (q.j >= 0) continue;
                const b = G.at(q.x, q.y); q.x += 0.007 * b[0]; q.y += 0.007 * b[1];
        for (let j = 0; j < 5; j++) {
          if ((q.x - ATOMS[j][0]) ** 2 + (q.y - ATOMS[j][1]) ** 2 < 0.0025) { q.j = j; counts[j]++; done++; break; }
        }
        if (Math.abs(q.x) > 8 || Math.abs(q.y) > 8) { q.j = 9; done++; }
      }
    }
    function draw() {
      const c = v.ctx; c.drawImage(bgLayer, 0, 0);
      c.fillStyle = C.ink; c.globalAlpha = 0.6; const r = 1.3 * v.dpr;
      for (const q of parts) if (q.j < 0) c.fillRect(v.X(q.x) - r, v.Y(q.y) - r, 2 * r, 2 * r);
      c.globalAlpha = 1;
      ATOMS.forEach((a, j) => {
        const r = (3 + 34 * Math.sqrt(counts[j] / N)) * v.dpr;
        c.beginPath(); c.arc(v.X(a[0]), v.Y(a[1]), (8 + 34 * Math.sqrt(P0[j])) * v.dpr, 0, 2 * Math.PI);
        c.setLineDash([3 * v.dpr, 3 * v.dpr]); c.strokeStyle = C.atoms[j]; c.lineWidth = 1.2 * v.dpr; c.stroke(); c.setLineDash([]);
        c.beginPath(); c.arc(v.X(a[0]), v.Y(a[1]), r, 0, 2 * Math.PI); c.fillStyle = C.atoms[j]; c.fill();
      });
      upd(counts.map((n) => n / N));
    }
    let finishedAt = 0;
    function frame(now) {
      if (done < N && now - t0 < 16000) step();
      else if (!finishedAt) finishedAt = now;
      else if (now - finishedAt > 2500) { reset(); finishedAt = 0; }
      draw(); raf = requestAnimationFrame(frame);
    }
    staticLayer(); reset();
    if (reduced) { while (done < N && parts.some((q) => q.j < 0)) { step(); if (performance.now() - t0 > 4000) break; } draw(); }
    else raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); staticLayer(); if (reduced) draw(); else raf = requestAnimationFrame(frame); };
  }

  // =====================================================================
  // 2. Basins with adjustable weights
  // =====================================================================
  function basinsSection() {
    const canvas = $("basins"), readout = $("basins-readout"), sl = $("weight-sliders");
    let p = P0.slice(), G, B, upd = makeBars($("basins-bars"), p), hover = -1;
    const raw = P0.map((x) => x * 100);
    sl.innerHTML = "";
    const inputs = P0.map((pj, j) => {
      const lab = document.createElement("label");
      lab.innerHTML = `<span><span class="sw" style="background:${C.atoms[j]}"></span>a<sub>${j + 1}</sub></span><input type="range" id="w${j}" min="5" max="60" step="1" value="${raw[j]}" aria-label="weight of atom ${j + 1}"><span class="num"></span>`;
      sl.appendChild(lab); return lab;
    });
    function compute() {
      const tot = raw.reduce((a, b) => a + b, 0); p = raw.map((r) => r / tot);
      inputs.forEach((lab, j) => { lab.querySelector(".num").textContent = p[j].toFixed(2); lab.querySelector(".sw").style.background = C.atoms[j]; });
      G = grid("btm", 1, p); B = basins(G);
    }
    function render() {
      const v = setup(canvas); v.ctx.fillStyle = C.bg; v.ctx.fillRect(0, 0, v.W, v.W);
      diskClip(v); drawBasins(v, B, 1); drawStreamlines(v, G, C.bg, 0.75, 15); diskOutline(v); drawAtoms(v, p, false);
      upd(Array.from(B.mass), p);
      if (hover >= 0) readout.innerHTML = `Basin of a<sub>${hover + 1}</sub>: noise mass μ<sub>0</sub>(B) = <strong>${B.mass[hover].toFixed(3)}</strong>, weight p = <strong>${p[hover].toFixed(3)}</strong>`;
      else readout.innerHTML = `Mean |μ<sub>0</sub>(B<sub>k</sub>) − p<sub>k</sub>| = ${mae(Array.from(B.mass), p).toFixed(3)} (grid resolution). Hover a basin to compare.`;
    }
    let pending = false;
    inputs.forEach((lab, j) => lab.querySelector("input").addEventListener("input", (e) => {
      raw[j] = +e.target.value;
      if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; compute(); render(); }); }
    }));
    $("reset-weights").addEventListener("click", () => { P0.forEach((x, j) => { raw[j] = x * 100; inputs[j].querySelector("input").value = raw[j]; }); compute(); render(); });
    canvas.addEventListener("mousemove", (e) => {
      const [x, y] = toWorld(canvas, e), m = B.m, k = Math.floor(((x + B.R) / (2 * B.R)) * m), i = Math.floor(((B.R - y) / (2 * B.R)) * m);
      const j = Math.hypot(x, y) < RDISK && k >= 0 && k < m && i >= 0 && i < m ? B.lab[i * m + k] : -1;
      if (j !== hover) { hover = j; render(); }
    });
    canvas.addEventListener("mouseleave", () => { hover = -1; render(); });
    compute(); render();
    window.__btm = Object.assign(window.__btm || {}, { basinMasses: () => Array.from(B.mass), weights: () => p });
    return render;
  }

  // =====================================================================
  // 3. Coulomb vs BTM
  // =====================================================================
  function coulombSection() {
    const pairs = [["coulomb", "coulomb", 0], ["btm-side", "btm", 1]];
    function render() {
      for (const [id, kind, par] of pairs) {
        const G = grid(kind, par), B = basins(G), v = setup($(id));
        v.ctx.fillStyle = C.bg; v.ctx.fillRect(0, 0, v.W, v.W);
        diskClip(v); drawBasins(v, B, 0.85); drawStreamlines(v, G, C.bg, 0.8, 16); diskOutline(v); drawAtoms(v, P0, false);
        $(`${id}-readout`).innerHTML = `basin masses ${Array.from(B.mass).map((m) => m.toFixed(2)).join(" · ")}<br>weights ${P0.map((m) => m.toFixed(2)).join(" · ")}`;
        if (kind === "coulomb") window.__btm = Object.assign(window.__btm || {}, { coulombMasses: () => Array.from(B.mass) });
      }
    }
    render(); return render;
  }

  // =====================================================================
  // 4. BTM vs EqM, kappa slider
  // =====================================================================
  function eqmSection() {
    const slider = $("kappa"), updB = makeBars($("eqm-btm-bars"), P0), updE = makeBars($("eqm-eqm-bars"), P0);
    function panel(id, G, upd) {
      const B = basins(G), v = setup($(id)), m = Array.from(B.mass);
      v.ctx.fillStyle = C.bg; v.ctx.fillRect(0, 0, v.W, v.W);
      diskClip(v); drawBasins(v, B, 0.9); drawStreamlines(v, G, C.bg, 0.75, 14); diskOutline(v); drawAtoms(v, P0, false);
      upd(m); const e = mae(m, P0);
      $(`${id}-readout`).innerHTML = `mass error <span class="chip ${e < 0.02 ? "good" : "bad"} num">MAE ${e.toFixed(3)}</span>`;
      return m;
    }
    function render() {
      const k = +slider.value;
      $("kappa-val").textContent = `κ = ${k.toFixed(1)}`;
      panel("eqm-btm", grid("btm", 1 + k), updB);
      const mE = panel("eqm-eqm", grid("eqm", k), updE);
      window.__btm = Object.assign(window.__btm || {}, { eqmMasses: () => mE });
    }
    let pending = false;  // a new kappa costs ~1 s of exact-field work: coalesce drag events
    slider.addEventListener("input", () => { if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; render(); }); } });
    render(); return render;
  }

  // =====================================================================
  // 5. Self-consistency: click to trace X_t(x) and its endpoint
  // =====================================================================
  function selfConsSection() {
    const canvas = $("selfcons"), G = grid("btm", 1), B = basins(G);
    let start = [-1.56, 2.01];
    function render() {
      const v = setup(canvas), c = v.ctx; c.fillStyle = C.bg; c.fillRect(0, 0, v.W, v.W);
      diskClip(v); drawBasins(v, B, 0.35); drawStreamlines(v, G, C.ink, 0.16, 17); diskOutline(v); drawAtoms(v, P0, false);
      const path = [start.slice()], j = G.endpoint(start[0], start[1], path);
      c.strokeStyle = C.rust; c.lineWidth = 3 * v.dpr; c.lineCap = "round"; c.beginPath();
      path.forEach((q, i) => (i ? c.lineTo(v.X(q[0]), v.Y(q[1])) : c.moveTo(v.X(q[0]), v.Y(q[1])))); c.stroke();
      const mark = (q, label, dx) => {
        c.beginPath(); c.arc(v.X(q[0]), v.Y(q[1]), 5 * v.dpr, 0, 2 * Math.PI); c.fillStyle = C.bg; c.fill();
        c.lineWidth = 2 * v.dpr; c.strokeStyle = C.ink; c.stroke();
        c.fillStyle = C.ink; c.font = `italic ${14 * v.dpr}px "Source Serif 4", Georgia, serif`;
        c.fillText(label, v.X(q[0]) + dx * v.dpr, v.Y(q[1]) - 8 * v.dpr);
      };
      const n = path.length;
      mark(path[0], "x", 9);
      if (n > 12) { mark(path[Math.floor(n / 3)], "X(t₁)", 9); mark(path[Math.floor((2 * n) / 3)], "X(t₂)", 9); }
      $("selfcons-readout").innerHTML = j >= 0
        ? `T(x) = T(X<sub>t₁</sub>) = T(X<sub>t₂</sub>) = <strong style="color:${C.atoms[j]}">a<sub>${j + 1}</sub></strong>. Click elsewhere to try another start.`
        : "This start sits on a separatrix (a basin boundary). Click elsewhere.";
    }
    canvas.addEventListener("click", (e) => { const w = toWorld(canvas, e); if (Math.hypot(w[0], w[1]) < RDISK) { start = w; render(); } });
    canvas.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const r = 0.5 + 2.4 * Math.random(), a = 2 * Math.PI * Math.random(); start = [r * Math.cos(a), r * Math.sin(a)]; render(); }
    });
    render(); return render;
  }

  // =====================================================================
  // 6. Learned map and its iterates (exported from scripts/fig2_iterated_map.py)
  // =====================================================================
  function iterSection() {
    const canvas = $("iterates"), upd = makeBars($("iter-bars"), P0), btns = Array.from(document.querySelectorAll("#iter-seg button"));
    let data = null, cur = null, k = 1, anim = 0;
    function stats(pts) {
      const m = [0, 0, 0, 0, 0], d = [];
      for (const q of pts) {
        let best = 0, bd = Infinity;
        ATOMS.forEach((a, j) => { const dd = Math.hypot(q[0] - a[0], q[1] - a[1]); if (dd < bd) { bd = dd; best = j; } });
        m[best]++; d.push(bd);
      }
      d.sort((a, b) => a - b);
      return { m: m.map((x) => x / pts.length), med: d[Math.floor(d.length / 2)] };
    }
    function draw(pts) {
      const v = setup(canvas, 2.3), c = v.ctx; c.fillStyle = C.bg; c.fillRect(0, 0, v.W, v.W);
      diskClip(v); diskOutline(v); drawAtoms(v, P0, true);
      c.fillStyle = C.ink; c.globalAlpha = 0.35;
      for (const q of pts) c.fillRect(v.X(q[0]) - v.dpr, v.Y(q[1]) - v.dpr, 2 * v.dpr, 2 * v.dpr);
      c.globalAlpha = 1;
    }
    function show(newK) {
      k = newK; btns.forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.k === k)));
      const target = data.iterates[k], from = cur || target, t0 = performance.now(), st = stats(target);
      upd(st.m);
      $("iter-readout").innerHTML = `${k === 0 ? "noise" : k === 1 ? "1 network call" : `${k} network calls`} · median distance to the data <strong class="num">${st.med.toFixed(3)}</strong> · mass error <span class="chip num">MAE ${mae(st.m, P0).toFixed(3)}</span>`;
      cancelAnimationFrame(anim);
      const tick = (now) => {
        const u = reduced ? 1 : Math.min(1, (now - t0) / 700), e = u * u * (3 - 2 * u);
        cur = target.map((q, i) => [from[i][0] + (q[0] - from[i][0]) * e, from[i][1] + (q[1] - from[i][1]) * e]);
        draw(cur); if (u < 1) anim = requestAnimationFrame(tick);
      };
      anim = requestAnimationFrame(tick);
    }
    btns.forEach((b) => b.addEventListener("click", () => show(+b.dataset.k)));
    fetch("data/map_iterates.json").then((r) => r.json()).then((d) => { data = d; show(1); })
      .catch(() => { $("iter-readout").textContent = "Could not load the learned-map samples (data/map_iterates.json)."; });
    return () => { if (cur) draw(cur); };
  }

  // ---------- BibTeX copy ----------
  $("copy-bib").addEventListener("click", () => {
    const text = $("bibtex").textContent, btn = $("copy-bib");
    const done = (msg) => { btn.textContent = msg; setTimeout(() => (btn.textContent = "Copy"), 1600); };
    navigator.clipboard.writeText(text).then(() => done("Copied"), () => {
      const r = document.createRange(); r.selectNodeContents($("bibtex")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); done("Selected");
    });
  });

  // ---------- boot ----------
  readColors();
  const renders = [];
  const jobs = [hero, basinsSection, eqmSection, coulombSection, selfConsSection, iterSection];
  (function next(i) {   // build figures one by one so the page stays responsive
    if (i >= jobs.length) { window.__btm = Object.assign(window.__btm || {}, { ready: true }); return; }
    renders.push(jobs[i]()); setTimeout(() => next(i + 1), 0);
  })(0);
  const rerender = () => { readColors(); renders.forEach((r) => r && r()); };
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", rerender);
  new MutationObserver(rerender).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => renders.forEach((r) => r && r()), 150); }).observe(document.body);
})();
