// ---------- Boreal Fire Seasons: the paint box of the field-note pictures ----------
// Skies with light in them, hazy hills, land cut open at the front like the map, trees, fire, smoke, water, light and the quiet
// panels that carry the meters. js/diagrams.js composes the pictures out of these. Still parts are painted once and kept.
// Depends on ART (art.js). Only DP is global.

const DP = (() => {
  const { mk, srand } = ART, W = 192, H = 108, B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, sm = q => q * q * (3 - 2 * q);
  const bay = (x, y) => (B4[(y & 3) * 4 + (x & 3)] + .5) / 16;
  const known = new Map();
  const rgb = h => { let v = known.get(h); if (!v) { const n = parseInt(h.slice(1), 16); known.set(h, v = [n >> 16, (n >> 8) & 255, n & 255]); } return v; };
  const hex = c => '#' + ((1 << 24) + (Math.round(cl(c[0], 0, 255)) << 16) + (Math.round(cl(c[1], 0, 255)) << 8) + Math.round(cl(c[2], 0, 255))).toString(16).slice(1);
  const mix = (a, b, k) => { k = cl(k); const A = rgb(a), B = rgb(b); return hex([A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k]); };
  const rnd = i => { let n = (i * 374761393 + 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967296; };
  const R = (c, x, y, w, h, col) => { w = Math.round(w); h = Math.round(h); if (w <= 0 || h <= 0) return; c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
  const kept = new Map(), memo = (k, f) => { let v = kept.get(k); if (v === undefined) kept.set(k, v = f()); return v; };

  let grid = null;
  function noise(x, y) {
    if (!grid) { const r = srand(97); grid = Float32Array.from({ length: 4096 }, () => r()); }
    const ix = Math.floor(x), iy = Math.floor(y), fx = sm(x - ix), fy = sm(y - iy), g = (a, b) => grid[((a & 63) + (b & 63) * 64)];
    return (g(ix, iy) * (1 - fx) + g(ix + 1, iy) * fx) * (1 - fy) + (g(ix, iy + 1) * (1 - fx) + g(ix + 1, iy + 1) * fx) * fy;
  }
  const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 7, y * 2.1 + 3) * .3 + noise(x * 4.3 + 1, y * 4.3 + 9) * .15;
  function buf(w = W, h = H) {   // a sheet to put single pixels on, quickly
    const [cv, x] = mk(w, h), im = x.createImageData(w, h), D = im.data;
    return { cv, x, w, h, set(X, Y, c, a = 255) { X = Math.round(X); Y = Math.round(Y); if (X < 0 || Y < 0 || X >= w || Y >= h) return; const o = (Y * w + X) * 4; if (typeof c === 'string') c = rgb(c); D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = a; }, has: (X, Y) => X >= 0 && Y >= 0 && X < w && Y < h && D[(Y * w + X) * 4 + 3] > 0, done() { x.putImageData(im, 0, 0); return cv; } };
  }

  // ---------- the light of a picture ----------
  // sky top to horizon, cloud dark to light, hills [shade, mid, lit], ground dark to light, tint of the trees, all: colour over everything, edge: dark frame
  const MOODS = {
    day: { sky: ['#1c6e96', '#3a94ac', '#74bcb8', '#b8dcb4', '#f4ecb0'], cloud: ['#6a9cb4', '#a4c8c8', '#e4ecc8', '#fffbe0'], hill: ['#3c7a8c', '#5c9c9c', '#94c4a4'], haze: '#a4d4b8', ground: ['#0c2e2c', '#1c5438', '#4c8a3c', '#b4d054'], sun: ['#fffbe0', '#ffe48a'], tint: null, all: ['#fff6e0', .3], pool: ['#ffe48a', .5], edge: ['#062430', .62], beam: '#fff0a0' },
    gold: { sky: ['#24628a', '#5698a4', '#a8c49c', '#f0d890', '#ffcc70'], cloud: ['#808a9c', '#c0b09c', '#f8dca4', '#fff4cc'], hill: ['#4a7480', '#84987e', '#dcc484'], haze: '#e4c88a', ground: ['#12302c', '#2e562f', '#748a34', '#e4cc50'], sun: ['#fffbe0', '#ffd860'], tint: ['#b89030', .1], all: ['#ffecc4', .5], pool: ['#ffca62', .6], edge: ['#1c1a34', .62], beam: '#ffd270' },
    heat: { sky: ['#7c4850', '#bc6c48', '#e89c54', '#fccc78', '#fff0b4'], cloud: ['#a06054', '#d08c5c', '#f8c080', '#ffe8b4'], hill: ['#a0665c', '#c88c60', '#f0c07c'], haze: '#eab070', ground: ['#3a2620', '#6e4c28', '#a87c38', '#ecca68'], sun: ['#fffbe0', '#ffd060'], tint: ['#a06a28', .3], all: ['#ffd8a8', .5], pool: ['#ff9a48', .45], edge: ['#360e1c', .6], beam: '#ffa860' },
    fire: { sky: ['#0c0a20', '#28142e', '#581e36', '#a43a2c', '#e8702c', '#ffb45a'], cloud: ['#1c1020', '#3c1a2a', '#7a2c2c', '#d85a30'], hill: ['#2a1630', '#4a2034', '#8a3830'], haze: '#8a3a30', ground: ['#0c0a14', '#28181e', '#4e2c26', '#b05a2c'], sun: ['#ffd090', '#ff7030'], tint: ['#1c0c1c', .42], all: ['#ffc0a0', .3], pool: ['#ff6a28', .4], edge: ['#1c0818', .6], beam: null },
    dusk: { sky: ['#122a44', '#1e4a60', '#3e7074', '#96886a', '#ec9c50', '#ffd084'], cloud: ['#3c5664', '#746e6a', '#bc8a64', '#f0b880'], hill: ['#264e60', '#446c70', '#a8906a'], haze: '#80857a', ground: ['#081c24', '#123a3a', '#305e3a', '#9c9a44'], sun: ['#fff0c0', '#ffb050'], tint: ['#0c2440', .24], all: ['#ffe0c0', .34], pool: ['#ffb050', .5], edge: ['#06101c', .66], beam: '#ffb45c' },
    storm: { sky: ['#121428', '#20244a', '#363a68', '#604c7c', '#a8648a', '#f0a078'], cloud: ['#181a2e', '#2a2c48', '#444468', '#746c90'], hill: ['#28305a', '#3c406c', '#6c5c84'], haze: '#54507c', ground: ['#081624', '#10303a', '#26523e', '#6c8c50'], sun: ['#fff0c0', '#ffb050'], tint: ['#141c40', .3], all: ['#dcd4ff', .4], pool: ['#c8a0ff', .22], edge: ['#080a20', .66], beam: null },
    night: { sky: ['#060a20', '#0a1838', '#123056', '#245074', '#4c7c8c'], cloud: ['#0c1c3a', '#1a3454', '#305272', '#5c8498'], hill: ['#0e2a48', '#184058', '#2c5c70'], haze: '#1e4c64', ground: ['#040e1c', '#08222e', '#123c40', '#3c7060'], sun: ['#f8f8e4', '#a8c8d8'], tint: ['#061434', .46], all: ['#b8c8f8', .4], pool: ['#80b0e0', .3], edge: ['#02040e', .7], beam: null },
    winter: { sky: ['#30508c', '#5c80b4', '#a0b0d4', '#e4c4d4', '#ffe4cc'], cloud: ['#7c8cb8', '#a8b4d4', '#e0d4e4', '#fff4ee'], hill: ['#5874ac', '#90a4d0', '#e8e0f0'], haze: '#a4b4dc', ground: ['#5c78b4', '#90acdc', '#ccdcf6', '#ffffff'], sun: ['#fffbf0', '#ffdcb4'], tint: null, all: ['#d8e0ff', .4], pool: ['#ffd8c0', .3], edge: ['#0e1a48', .5], beam: null },
    haze: { sky: ['#5c6468', '#8a8274', '#b49c7c', '#d8b688', '#f0cc98'], cloud: ['#7c7468', '#a09078', '#c4ac88', '#e4cca0'], hill: ['#8a8270', '#a8987c', '#c8b08c'], haze: '#ccb088', ground: ['#1e2c28', '#3e4e34', '#78804a', '#c8b868'], sun: ['#ffd0a0', '#f07840'], tint: ['#a08860', .2], all: ['#ffe4bc', .5], pool: ['#ffca82', .3], edge: ['#241a1c', .6], beam: null },
    rain: { sky: ['#2c4458', '#466070', '#6a8088', '#94a4a0', '#c0c8b8'], cloud: ['#3c5060', '#586c78', '#84949c', '#b4c0c0'], hill: ['#40606c', '#587880', '#80989a'], haze: '#80989a', ground: ['#0a2828', '#164836', '#357044', '#7ca454'], sun: ['#fff', '#fff'], tint: ['#10303c', .2], all: ['#dcecf4', .4], pool: ['#c0e0f0', .2], edge: ['#061c28', .6], beam: null }
  };
  const M = m => MOODS[m] || MOODS.day;

  // trees take the light of the picture; k: how dry (0..1), burnt: how scorched (0..1)
  const DRY = ['#2a1a18', '#5a3c22', '#8a6230', '#b4863c', '#e0b85c'];
  function pal(kind, mood, dry = 0, burnt = 0) {
    dry = Math.round(cl(dry) * 5) / 5; burnt = Math.round(cl(burnt) * 4) / 4;
    return memo('pl' + kind + mood + dry + '_' + burnt, () => {
      let p = ART.PAL[kind][mood === 'winter' && kind !== 'aspen' ? 'winter' : 'summer'].slice(); const tn = M(mood).tint;
      if (dry) p = p.map((c, i) => mix(c, DRY[i], dry * .85));
      if (burnt) p = p.map((c, i) => mix(c, ART.PAL.scorch[i], burnt));
      if (tn) p = p.map((c, i) => mix(c, tn[0], tn[1] * (i === 4 ? .5 : 1)));
      return p;
    });
  }
  const hazed = (mood, q, kind = 'spruce') => memo('hz' + mood + q + kind, () => { const m = M(mood), p = pal(kind, mood).map((c, i) => mix(c, m.haze, q * (i > 2 ? .85 : 1))); p.mono = true; return p; });
  function sprite(kind, h, p, s) {
    h = Math.max(4, Math.round(h)); if (p && !p.mono && h > 25) { const H2 = Math.round(h / 2) * 2, v = 1 + s % 5; if (kind === 'pine') return tallPine(H2, p, v); if (kind === 'aspen') return bigAspen(H2, p, v); if (h > 33 && kind === 'spruce') return bigSpruce(H2, p, v); }   // close by, trees show their branches
    return kind === 'pine' ? ART.pine(h, p, s) : kind === 'aspen' ? ART.aspen(h, p, s) : kind === 'snag' ? ART.snag(h, s) : kind === 'bare' ? ART.bare(h, s) : ART.spruce(h, p, s); }
  function tree(c, kind, x, base, h, p, s = 1, shade = .32) {
    const g = sprite(kind, h, p && ART.vary(p, [0, 1, 0, 2, 0, 1, 2][s % 7]), s), y = Math.round(base), X = Math.round(x - g.width / 2);
    if (shade) { const a = c.globalAlpha; c.globalAlpha = a * shade; c.drawImage(ART.castShadow(g), X + 1, y - 1); c.globalAlpha = a; }
    c.drawImage(g, X, y - g.height + 2);
  }

  // ---------- far away: sky, clouds, hills, rows of hazy forest ----------
  function heap(b, X0, base, w, h, seed, cols) {   // a cloud: round billows, each pixel lit by the billow it belongs to
    const q = srand(seed), cw = Math.ceil(w), ch = Math.ceil(h), lum = new Float32Array(cw * ch).fill(-1), blobs = [];
    for (let n = 0; n < 26 + w / 4; n++) { const a = q(), top = Math.pow(Math.sin(a * Math.PI), .8) * (.5 + .5 * noise(a * 5 + seed, 2)), r = Math.max(2, h * (.1 + .14 * q()) * (.6 + top * .6)), y = ch - r * .7 - q() * Math.max(0, h * top - r * 1.7); blobs.push([r + a * (w - 2 * r), y, r]); }
    blobs.sort((a, d) => a[1] - d[1]);
    for (const [bx, by, r] of blobs) for (let y = Math.floor(by - r); y <= by + r; y++) for (let X = Math.floor(bx - r); X <= bx + r; X++) { if (X < 0 || y < 0 || X >= cw || y >= ch - 1) continue; const a = (X - bx) / r, e = (y - by) / r, d = a * a + e * e + (noise(X * .5, y * .5) - .5) * .5; if (d < 1) lum[y * cw + X] = Math.max(0, .55 - (a * .5 + e * .85) * .42 - d * .12); }
    for (let y = 0; y < ch; y++) for (let X = 0; X < cw; X++) { let l = lum[y * cw + X]; if (l < 0) continue; l -= Math.pow(y / ch, 3) * .4; b.set(X0 + X, base - ch + y, cols[Math.max(0, Math.min(3, Math.floor(l * 4 + (bay(X, y) - .5) * .7)))]); }
  }
  function range(b, hor, base, amp, cols, seed, freq, haze, hz1 = .55) {
    const top = X => base - amp * (.12 + .5 * noise(X * freq + seed, seed) + .3 * (1 - Math.abs(noise(X * freq * 2.3 + seed, seed + 4) * 2 - 1)) + .2 * fbm(X * freq * 7, seed)), H1 = rgb(haze), C = cols.map(rgb);
    for (let X = 0; X < W; X++) {
      const t = top(X), sl = cl((top(X + 7) - top(X - 7)) / 6, -1, 1);
      for (let y = Math.round(t); y < hor + 3; y++) {
        const g1 = noise((X + (y - t) * .6) * freq * 9 + seed, y * .03), g2 = noise((X - (y - t) * .6) * freq * 9 + seed + 20, y * .03), v = fbm(X * freq * 8, y * .08) * .3 + (g1 * (.5 + sl * .5) + g2 * (.5 - sl * .5)) * .7, d = bay(X, y), lit = v - sl * .13 + (d - .5) * .12, col = lit > .6 ? C[2] : lit > .45 ? C[1] : C[0];
        const hz = Math.floor(cl((y - base + amp * .5) / (amp * .8)) * hz1 * 5 + d) / 5; b.set(X, y, [0, 1, 2].map(j => col[j] + (H1[j] - col[j]) * hz));
      }
    }
  }
  // o: { k: name for the store, sun: [x, y, r] or null, clouds: [[x, base, w, h, seed]], amp: height of the hills, lines: 0..3 rows of far forest, moon }
  function backdrop(mood, hor, o = {}) {
    return memo('bd' + mood + hor + (o.k || ''), () => {
      const m = M(mood), b = buf(), sky = []; m.sky.forEach((h, i) => { if (i) for (const q of [.33, .67]) sky.push(rgb(mix(m.sky[i - 1], h, q))); sky.push(rgb(h)); }); const halo = rgb(m.sun[1]), S = o.sun, HH = hor + 4;
      for (let y = 0; y < HH; y++) for (let X = 0; X < W; X++) {
        const f = Math.pow(Math.min(1, y / hor), 1.1) * (sky.length - 1), a = Math.min(sky.length - 2, Math.floor(f)), d = bay(X, y); let c = f - a > d ? sky[a + 1] : sky[a];
        if (S) { const q = 1 - Math.hypot(X - S[0], (y - S[1]) * 1.15) / 62; if (q > 0) { const s = Math.floor(Math.pow(q, 1.8) * 14 + d) / 14 * (mood === 'night' ? .45 : .8); c = [0, 1, 2].map(j => c[j] + (halo[j] - c[j]) * s); } }
        b.set(X, y, c);
      }
      if (mood === 'night' || o.stars) { const r = srand(9); for (let n = 0; n < 70; n++) b.set(r() * W, r() * r() * hor * .8, n % 5 ? '#6c90b0' : '#f0f8ff'); }
      if (S) { const r = S[2]; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= (r + .3) * (r + .3)) b.set(S[0] + x, S[1] + y, mood === 'night' && noise(x * .4 + 3, y * .4 + 9) > .62 ? '#c8d4d4' : m.sun[0]); }
      for (const [x, base, w, h, s] of o.clouds || []) heap(b, x, base, w, h, s, m.cloud);
      const amp = o.amp === undefined ? hor * .36 : o.amp, sd = o.seed || 3.3;
      if (amp) { range(b, hor, hor - 3, amp, m.hill.map(c => mix(c, m.haze, .25)), sd, .0145 * 1.3, m.haze); range(b, hor, hor, amp * .55, m.hill.map(c => mix(c, pal('spruce', mood)[1], .3)), sd + 5, .021, m.haze); }
      for (let y = hor - 1; y < HH; y++) for (let X = 0; X < W; X++) b.set(X, y, m.ground[1]);
      b.done(); const x = b.x, L = o.lines === undefined ? 3 : o.lines, u = o.u || 1;
      [[-6, 4, 7, .62, 21], [-3, 6, 11, .4, 22], [1, 9, 17, .2, 23]].slice(0, L).forEach(([dy, h0, h1, q, s]) => row(x, X => hor + dy + Math.sin(X * .05 + s) * 1.3, h0 * u, h1 * u, hazed(mood, q), s + sd, .36));
      return b.cv;
    });
  }
  function row(x, yy, h0, h1, p, seed, gap = .34, x0 = -4, x1 = W + 4) {   // one row of forest, thick and thin, tall and low
    const e = srand(Math.floor(seed * 100) + 7);
    for (let X = Math.max(0, x0); X < Math.min(W, x1); X++) R(x, X, yy(X) - 1, 1, 6, p[1]);
    for (let X = x0; X < x1; X += Math.max(1.6, (h0 + e() * (h1 - h0)) * gap)) { const hh = Math.max(4, Math.round((h0 + e() * (h1 - h0)) * (.7 + .6 * noise(X * .07, seed)))), g = ART.spruce(hh, p, Math.floor(X * 3 + seed + 400)); x.drawImage(g, Math.round(X - g.width / 2), Math.round(yy(X)) - hh + 2); }
  }

  // ---------- the land: a floor that lies in light and shade, cut open at the front ----------
  const SOIL = { lip: '#3e5c1e', gap: '#24100e', a: ['#84481f', '#6c381a', '#592c17'], b: ['#4c2516', '#3e1d13'], c: ['#80602f', '#694c27', '#523a22'], stone: ['#b8a474', '#85744e'], root: '#b4763a' };
  function soil(b, gy, y1, mood, x0 = 0, x1 = W, seed = 0) {
    const h = y1 - gy, m = M(mood), dim = mood === 'night' || mood === 'fire' || mood === 'storm' || mood === 'dusk' ? .38 : .08, S = (c) => rgb(mix(c, m.ground[0], dim)), lip = mix(mood === 'winter' ? '#dce8f8' : SOIL.lip, m.ground[1], .4), C = { gap: S(SOIL.gap), a: SOIL.a.map(S), b: SOIL.b.map(S), c: SOIL.c.map(S), st: SOIL.stone.map(S), rt: S(SOIL.root) };
    for (let X = x0; X < x1; X++) {
      const lp = (noise(X * .13 + seed, 3) > .55 ? 2 : 1), l1 = gy + h * (.44 + .1 * noise(X * .09, 5 + seed)), l2 = gy + h * (.72 + .08 * noise(X * .12, 9 + seed));
      for (let y = gy; y < y1; y++) {
        const d = y - gy, v = noise(X * .16 + Math.floor(y / 4) * 3.1 + seed, y * .1) + (bay(X, y) - .5) * .16; let c;
        if (d < lp) c = rgb(lip); else if (d < lp + 1 || (d < lp + 2 && noise(X * .4, 7) > .5)) c = C.gap; else if (y < l1) c = C.a[v > .62 ? 0 : v > .36 ? 1 : 2]; else if (y < l2 || h < 9) c = C.b[v > .5 ? 0 : 1]; else c = C.c[v > .62 ? 0 : v > .36 ? 1 : 2];
        if (y === y1 - 1 && y1 >= H) c = C.gap; b.set(X, y, c);
      }
    }
    const e = srand(31 + seed); for (let n = 0; n < (x1 - x0) / 7; n++) { let X = x0 + e() * (x1 - x0), y = gy + 3; const l = 2 + e() * h * .3; for (let j = 0; j < l; j++) { b.set(X, y + j, C.rt); if (e() < .45) X += e() < .5 ? -1 : 1; } }   // fine roots
    if (h > 11) for (let n = 0; n < (x1 - x0) / 9; n++) { const X = Math.round(x0 + e() * (x1 - x0 - 6)), y = Math.round(gy + h * (.74 + e() * .16)), w = 2 + Math.floor(e() * 5); for (let j = 0; j < w; j++) { b.set(X + j, y, C.st[0]); b.set(X + j, y + 1, C.st[1]); if (w > 4 && j > 0) b.set(X + j, y + 2, C.gap); } }
  }
  // o: { k, y1: end of the soil, x0, x1, ramp: other colours, seed, flat, grass: 0..1, light: [x, y, rx, ry] a pool of sun }
  function land(mood, y0, gy, o = {}) {
    return memo('ld' + mood + y0 + '_' + gy + (o.k || ''), () => {
      const b = buf(), m = M(mood), G = (o.ramp || m.ground).map(rgb), y1 = o.y1 || H, sd = o.seed || 0, x0 = o.x0 || 0, x1 = o.x1 || W;
      const top = X => y0 + 2.4 * noise(X * .05 + sd, 31) - 1, L = o.light || [W * .45, lerp(y0, gy, .55), 74, Math.max(8, (gy - y0) * .8)];
      for (let X = x0; X < x1; X++) for (let y = Math.round(top(X)); y < gy; y++) {
        const q = cl(1 - Math.hypot((X - L[0]) / L[2], (y - L[1]) / L[3])), v = .37 + (fbm(X * .05 + sd, y * .16) - .5) * .85 + q * .34 + (bay(X, y) - .5) * .22 - cl((y - gy + 5) / 5) * .14 - Math.pow(1 - cl((y - top(X)) / (3 + (gy - y0) * .1)), 1.2) * .36; b.set(X, y, G[v > .66 ? 3 : v > .47 ? 2 : v > .3 ? 1 : 0]);
      }
      const e = srand(5 + sd), n = (x1 - x0) * (gy - y0) * .035 * (o.grass === undefined ? 1 : o.grass);
      for (let i = 0; i < n; i++) { const X = x0 + e() * (x1 - x0), y = lerp(top(X) + 1, gy, e()), h = 1 + e() * 2.4 * (y - y0) / (gy - y0 + 1), c = G[e() < .3 ? 3 : e() < .6 ? 2 : 1]; for (let j = 0; j < h; j++) b.set(X, y - j, c); if (!o.ramp && mood !== 'winter' && e() < .05) b.set(X, y - h - 1, e() < .5 ? '#f49cc8' : '#fff4c0'); }
      if (!o.bare) for (let i = 0; i < 4; i++) { const X = Math.round(x0 + e() * (x1 - x0)), y = Math.round(lerp(y0 + 4, gy - 1, e())), w = 3 + Math.floor(e() * 3); for (let j = 0; j < w; j++) { b.set(X + j, y, mix('#8a9088', m.ground[0], .3)); if (j && j < w - 1) b.set(X + j, y - 1, mix('#c4c8b4', m.ground[1], .2)); } }
      if (y1 > gy) soil(b, gy, y1, mood, x0, x1, sd);
      return b.done();
    });
  }
  const ASH = ['#0c0a10', '#1c1718', '#352a28', '#6c5c54'];
  const strip = (c, img, x0, x1) => {   // only this part of a painted sheet, with a ragged edge where the burnt ground meets the green
    const y0 = 36; for (let y = y0; y < H; y += 2) { const a = x0 <= 0 ? 0 : Math.round(cl(x0 + (noise(y * .3, 5) - .5) * 9, 0, W)), b = x1 >= W ? W : Math.round(cl(x1 + (noise(y * .3, 9) - .5) * 9, 0, W)); if (b > a) c.drawImage(img, a, y, b - a, 2, a, y, b - a, 2); }
  };

  // a grove: rows of single trees from back to front, each with its own place, size and kind. rows: [[y, h0, h1, gap, kinds]]
  const KIND = { s: 'spruce', p: 'pine', a: 'aspen', n: 'snag' };
  function grove(k, x0, x1, rows) {
    return memo('gr' + k, () => { const e = srand(77 + k.length * 13 + x0 * 3 + x1); return rows.map(([y, h0, h1, gap, kinds], j) => { const list = []; for (let x = x0 + e() * gap * .6; x < x1; x += gap * (.55 + e() * .9)) list.push({ x: Math.round(x), y: Math.round(y + (e() - .5) * 2), h: Math.round(h0 + (h1 - h0) * e() * (.6 + .4 * noise(x * .06, j + 3))), k: KIND[kinds[Math.floor(e() * kinds.length)]], s: 1 + Math.floor(e() * 60), z: e() }); return { y, list }; }); });
  }
  // draws one row; burnt(tree) says how scorched it is: 0 green .. 1 black, 2 only a snag is left, -1 not there
  function trees(c, rw, mood, burnt, dry = 0, shade = .3) {
    for (const o of rw.list) { const b = burnt ? burnt(o) : 0; if (b < 0) continue; if (b >= 2) tree(c, 'snag', o.x, o.y, o.h * .85, null, o.s, 0); else tree(c, o.k, o.x, o.y, o.h, o.k === 'snag' ? null : pal(o.k, mood, dry, b), o.s, shade); }
  }

  // ---------- big trees for the close-ups ----------
  function bigSpruce(h, p, seed) {   // branches that droop and lift their tips, needles hanging from each of them
    return memo('BS' + h + p.join() + seed, () => {
      const w = Math.round(h * .5) | 1, b = buf(w + 8, h + 3), cx = (w + 8) >> 1, e = srand(seed * 131 + h), snow = p[4] === '#ffffff';
      for (let y = 3; y < h + 2; y++) { const q = y / h, hw = q > .82 ? 2 : q > .45 ? 1 : 0; for (let x = -hw; x <= hw; x++) b.set(cx + x, y, x < 0 ? '#7a4c30' : x ? '#24140e' : '#4a2c1c'); }
      const tiers = []; for (let y = h * .955; y > 4; y -= 1.3 + 1.1 * y / h) tiers.push(y + (e() - .5) * 1.4);
      for (const y of tiers) for (const s of e() < .5 ? [1, -1] : [-1, 1]) {
        const q = y / h, L = Math.max(1, Math.pow(q, .9) * w * .5 * (.5 + e() * .58)), hang = 1.8 + q * 3.4;
        for (let j = 0; j <= L; j++) {
          const a = j / L, py = y + a * L * .34 - Math.pow(a, 4) * 2.2, n = hang * (1.1 - a * .45) * (.7 + e() * .6), rel = s * j / (w * .5);
          for (let i = 0; i <= n; i++) { let t = i < .8 || (snow && i < 1.9) ? 3 : i < 1.8 ? 2 : i < n - .4 ? 1 : 0; if (rel < (snow ? .1 : -.14) && i < 1.2) t++; if (rel > .22) t--; if (i > 0 && e() < .13) t--; if (j < 2) t = Math.min(t, 2); if (q > .85 && t > 1) t--; b.set(cx + s * j, py + i, p[cl(t, 0, 4)]); }
        }
      }
      for (let y = 0; y < 6; y++) { b.set(cx, y, p[3]); if (y > 1) { b.set(cx - 1, y, p[4]); b.set(cx + 1, y, p[1]); } }
      return b.done();
    });
  }
  function clump(b, cx, cy, rx, ry, p, seed, dim = 0) {   // a mass of leaves or needles, lit from the upper left
    for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -Math.ceil(rx); x <= rx; x++) {
      const u = x / rx, v = y / ry, X = Math.round(cx) + x, Y = Math.round(cy) + y; if (u * u + v * v > .82 + (noise(X * .7 + seed, Y * .7) - .5) * .75) continue;
      const l = .52 - (u * .5 + v * .8) * .42 + (noise(X * .55 + seed * 3, Y * .9) - .5) * .5 - dim; b.set(X, Y, p[cl(Math.floor(l * 5 + bay(X, Y) * .5 - .2), 0, 4)]);
    }
  }
  function tallPine(h, p, seed) {   // a bare red trunk, flat clumps of needles on short limbs
    return memo('TP' + h + p.join() + seed, () => {
      const w = Math.round(h * .6) | 1, b = buf(w + 6, h + 3), cx = (w + 6) >> 1, e = srand(seed * 61 + h), L = [], burnt = p[4] === ART.PAL.scorch[4], tw = h > 40 ? 3 : 2;
      for (let i = 0; i < 8; i++) { const q = i / 7, s = i === 0 ? 0 : i % 2 ? 1 : -1; L.push([cx + s * w * (.12 + .24 * Math.sin(q * 2.6 + .5) * (.7 + e() * .5)), 3 + h * .47 * q + e() * 2, w * (.2 + e() * .07), h * (.055 + e() * .02)]); }
      L.forEach(([x, y, rx, ry], i) => i % 3 === 1 && clump(b, x + 1, y + ry, rx, ry, p, seed + i, .28));
      for (let y = 4; y < h + 2; y++) { const x0 = cx - (tw >> 1) + Math.round(Math.sin(y * .07 + seed) * .8), up = y < h * .55; for (let i = 0; i < tw; i++) b.set(x0 + i, y, burnt ? (i ? '#1c1214' : '#3c2e2c') : i === 0 ? (up ? '#ec9c58' : '#c47c50') : i === tw - 1 ? '#5c2c34' : '#a05a3c'); if (e() < .24) b.set(x0 + 1, y, '#4c2628'); }
      L.forEach(([x, y]) => { const n = Math.abs(x - cx); for (let j = 1; j < n; j++) b.set(cx + Math.sign(x - cx) * j, y + 4 - j / n * 3, burnt ? '#1c1214' : '#a8603a'); }); L.forEach(([x, y, rx, ry], i) => clump(b, x, y, rx, ry, p, seed * 7 + i)); return b.done();
    });
  }
  function bigAspen(h, p, seed) {
    return memo('BA' + h + p.join() + seed, () => {
      const w = Math.round(h * .62) | 1, b = buf(w + 6, h + 3), cx = (w + 6) >> 1, e = srand(seed * 97 + h), cy = h * .33, r = w * .5, tw = h > 44 ? 3 : 2;
      const cl0 = []; for (let i = 0; i < 26; i++) { const a = e() * 6.283, q = Math.sqrt(e()) * .72; cl0.push([cx + Math.cos(a) * q * r, cy + Math.sin(a) * q * h * .32, r * (.24 + e() * .16)]); } cl0.sort((a, d) => a[1] - d[1]);
      for (const [x, y, q] of cl0.filter((_, i) => i % 2)) clump(b, x + 1, y + 1, q * 1.15, q * .85, p, seed + x, .3);
      const limb = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let j = 0; j <= n; j++) { b.set(lerp(x0, x1, j / n), lerp(y0, y1, Math.pow(j / n, .8)), '#e8e2d0'); b.set(lerp(x0, x1, j / n) + 1, lerp(y0, y1, Math.pow(j / n, .8)), '#8c8c8c'); } };
      for (const s of [-.62, .6, -.3, .34]) limb(cx, h * (.62 - Math.abs(s) * .18), cx + s * r, h * (.3 + Math.abs(s) * .04));
      for (let y = Math.round(h * .2); y < h + 2; y++) { const k = tw + (y > h * .93 ? 1 : 0), x0 = cx - (tw >> 1) + Math.round(Math.sin(y * .06 + seed) * 1); for (let x = 0; x < k; x++) b.set(x0 + x, y, x === 0 ? '#fffaec' : x === k - 1 ? '#9ca0a0' : '#e0dccc'); if (y % 5 === seed % 5 || e() < .1) { const s = Math.floor(e() * 2); b.set(x0 + s, y, '#1c1a1e'); b.set(x0 + s + 1, y, '#3c383c'); } }
      for (const [x, y, q] of cl0.filter((_, i) => i % 2 === 0)) clump(b, x, y, q * 1.1, q * .8, p, seed + x);
      return b.done();
    });
  }

  // ---------- fire ----------
  const FC = ['#b4221a', '#f0441a', '#ff7a1a', '#ffb02e', '#ffe05a', '#fff8cc'];
  function flameImg(h, f, lean, deep) {   // one tongue of flame: white and yellow heart, red ragged edge, six frames that run into each other
    return memo('fl' + h + '_' + f + '_' + lean + (deep || ''), () => {
      const w = Math.max(3, h * .46), ext = Math.ceil(Math.abs(lean) * h * .75), b = buf(Math.ceil(w) + 6 + ext * 2, h + 1), cx = b.w / 2, a = f / 6 * 6.283;
      for (let y = 0; y < h; y++) {
        const p = y / h, up = 1 - p, hw = Math.max(.35, (Math.pow(p, .8) * 1.15 - Math.pow(p, 5) * .45) * w / 2 + Math.sin(y * .8 + a) * .5 * Math.min(1, h / 12) * up), off = Math.sin(y * 5.4 / h + a) * up * Math.min(2.4, h * .1) + lean * h * .72 * Math.pow(up, 1.5);
        for (let x = -Math.round(hw); x <= Math.round(hw); x++) { const r = Math.abs(x) / (hw + .3), q = p * 1.15 - r * .85 + (bay(x + 64, y) - .5) * .12 - (deep || 0) * .34; b.set(cx + x + off, y, FC[q > .62 ? 5 : q > .42 ? 4 : q > .14 ? 3 : q > -.18 ? 2 : (r > .75 && p > .35) || q < -.62 ? 0 : 1]); }
      }
      if (h > 9) for (const s of [1, -1]) { const y0 = Math.round(h * (.2 + .14 * Math.sin(a + s))), X = cx + s * w * .42 + lean * h * .7 * Math.pow(1 - y0 / h, 1.5); b.set(X, y0, FC[2]); b.set(X, y0 + 1, FC[1]); if (h > 18) b.set(X + s, y0 + 3, FC[2]); }
      return b.done();
    });
  }
  function flame(c, x, base, h, t, s = 0, lean = 0, deep = 0) {
    h = Math.round(h); if (h < 2) return; h = Math.min(60, Math.max(3, h)); lean = Math.round(cl(lean, -1.2, 1.2) * 5) / 5;
    const g = flameImg(h, (((Math.floor(t / 85 + s * 1.7)) % 6) + 6) % 6, lean, deep); c.drawImage(g, Math.round(x - g.width / 2), Math.round(base - h));
  }
  const glowImg = (rx, ry, col) => memo('gl' + rx + '_' + ry + col, () => {   // light that thins out softly in fine dithered steps
    const [cv, x] = mk(rx * 2, ry * 2), im = x.createImageData(rx * 2, ry * 2), D = im.data, C = rgb(col); for (let y = 0; y < ry * 2; y++) for (let X = 0; X < rx * 2; X++) { const d = Math.hypot((X + .5 - rx) / rx, (y + .5 - ry) / ry); if (d >= 1) continue; const o = (y * rx * 2 + X) * 4; D[o] = C[0]; D[o + 1] = C[1]; D[o + 2] = C[2]; D[o + 3] = Math.floor(Math.pow(1 - d, 1.35) * 14 + bay(X, y)) / 14 * 215; } x.putImageData(im, 0, 0); return cv;
  });
  function glow(c, x, y, rx, ry, col = '#c8501a', a = .6, op = 'screen') {
    if (a <= .01 || rx < 2 || ry < 2) return; rx = Math.max(4, Math.round(rx / 4) * 4); ry = Math.max(4, Math.round(ry / 4) * 4);
    c.globalCompositeOperation = op; c.globalAlpha = cl(a); c.drawImage(glowImg(rx, ry, col), Math.round(x - rx), Math.round(y - ry)); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  function lit(c, x, y, r, k, t = 0) { const w = 1 + .07 * Math.sin(t / 130 + x) + .05 * Math.sin(t / 57); glow(c, x, y, r * 1.5, r, '#ff9a3c', .75 * k * w, 'overlay'); glow(c, x, y, r * 1.1, r * .8, '#c8481a', .62 * k * w); }   // the fire lights what stands around it
  // a front of flames between x0 and x1, in three depths: tall dark red tongues behind, orange ones, and a low white-hot row at the foot.
  // the heights swell and sink together, so that a front has crests and gaps
  function blaze(c, x0, x1, base, h, t, s = 0, lean = 0, step = 4) {
    if (h < 1.5 || x1 <= x0) return; const mid = (x0 + x1) / 2, half = (x1 - x0) / 2 + 3;
    for (let r = h < 9 ? 1 : 0; r < 3; r++) {
      const st = Math.max(r === 2 ? step * .8 : step, h * [.36, .34, .22][r]);
      for (let x = x0 + (r === 1 ? st * .5 : 0); x <= x1 + .1; x += st) {
        const j = Math.round((x + 64) / st) + r * 40 + s * 17, w = noise(x * .085 + s * 5, t / 1500 + s); if (h < 13 && x1 - x0 > 44 && noise(x * .11 + s * 9, t / 3800 + r * .2) < .4) continue; const e = lean ? 1 : .55 + .45 * Math.sqrt(1 - Math.min(1, Math.pow((x - mid) / half, 2))), k = (r === 0 ? .42 + .8 * w : r === 1 ? .2 + .62 * w + rnd(j) * .22 : .16 + rnd(j) * .2) * e;
        flame(c, x + (rnd(j + 9) - .5) * st * .7, base + r - 1, h * k * (1 + .1 * Math.sin(t / 170 + j * 2.3)), t, j, lean, r === 0 ? 1.5 : r === 1 ? .55 : 0);
      }
    }
  }
  // a tree in flames: red tongues at the edges of the crown, bright ones along the trunk, one long one at the top. k: how far up
  function torch(c, x, base, h, k, t, s = 0, lean = 0, wide = .2) {
    if (k <= 0) return; const top = h * cl(k), g = .45 + .55 * cl(k * 1.6);
    flame(c, x + lean * 3, base - top + h * .14, (6 + h * .42) * g, t, s, lean, 1);
    for (let y = top * .9, i = 0; y >= 0; y -= Math.max(4, h * .15), i++) { const hw = (1 - y / h) * h * wide; for (const q of [-1, 1]) flame(c, x + q * hw * (.6 + rnd(i * 3 + s + q) * .5), base - y + rnd(i + s * 2 + q) * 3, (4 + h * .2) * (.6 + rnd(i + q * 5 + s + 40) * .6) * g, t, s + i * 2 + q, lean + q * .12, 1.2); }
    for (let y = top * .72, i = 0; y >= 0; y -= Math.max(5, h * .2), i++) flame(c, x + (rnd(i + s + 7) - .5) * h * .12, base - y, (5 + h * .24) * (.7 + rnd(i + s + 60) * .5) * g, t, s + i * 3, lean, i % 2 ? .3 : .7);
  }
  function embers(c, x0, x1, y, h, t, n, drift = 10, s = 0) {
    for (let i = 0; i < n; i++) { const a = (t / (1100 + rnd(i + s) * 1100) + rnd(i * 3 + s)) % 1, x = lerp(x0, x1, rnd(i * 7 + s)) + a * a * drift + Math.sin(a * 9 + i) * 2, Y = y - a * h * (.6 + rnd(i + 80) * .5); if (a > .92) continue; R(c, x, Y, a < .3 && i % 4 === 0 ? 2 : 1, 1, a < .3 ? '#fff3b0' : a < .55 ? '#ffd23f' : a < .8 ? '#ff7a1a' : '#a8301a'); }
  }

  // ---------- smoke, steam, cloud ----------
  const SMOKE = { soot: ['#141118', '#241e25', '#383037', '#544a4e', '#7c6e6c'], mid: ['#38343c', '#544e54', '#78706f', '#a0968e', '#ccc0b0'], pale: ['#7c8088', '#a0a2a4', '#c2c0ba', '#dedacc', '#f8f4e4'], white: ['#8ca0b4', '#b0c0cc', '#d4dde0', '#f0f2ec', '#ffffff'], hot: ['#4a1410', '#7c2412', '#b43c16', '#e8641e', '#ffa040'] };
  function puffImg(r, a, b, k, warm) {   // a round billow between two smokes, lit from the upper left and, if warm, from the fire below
    return memo('pu' + r + a + b + k + '_' + warm, () => {
      const g = buf(r * 2 + 3, r * 2 + 3), p = SMOKE[a].map((c, i) => mix(c, SMOKE[b][i], k / 5)), q = p.map((c, i) => mix(c, SMOKE.hot[i], .85)), o = r + 1;
      for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
        const u = x / (r + .4), v = y / (r + .4), d = u * u + v * v + (r > 2 ? (noise(x * .6 + r * 7, y * .6 + 5) - .5) * .5 : 0); if (d > 1) continue;
        const l = .5 - (u * .55 + v * .8) * .46 - d * .06 + (bay(x + 64, y + 64) - .5) * .2; const w = warm && v + (bay(x + 65, y + 66) - .5) * .7 > .75 - warm * .4; g.set(x + o, y + o, (w ? q : p)[cl(Math.floor((w ? .35 + v * .4 : l) * 5), 0, 4)]);
      }
      return g.done();
    });
  }
  function puff(c, x, y, r, a = 'soot', b = 'mid', k = 0, warm = 0) { r = Math.max(1, Math.round(r)); const g = puffImg(Math.min(20, r), a, b, Math.round(cl(k) * 5), Math.round(cl(warm) * 3) / 2); c.drawImage(g, Math.round(x - g.width / 2), Math.round(y - g.height / 2)); }
  // turn: ms since the fire was hit by water; smoke born after that is pale steam (the old smoke above it stays dark)
  // o: n billows, h height, dx drift, r0 r1 size, sp ms for one rise, a b kinds of smoke, warm: glow from below, al: density, s seed, bend
  function plume(c, x, y, t, o) {
    const n = o.n || 14, sp = o.sp || 3600, s = o.s || 0, list = memo('pm' + n, () => Array.from({ length: n }, (_, i) => i)), base = Math.floor(t / sp * n), f = (t / sp * n) % 1;
    for (const i of list) {   // oldest first, so that the young smoke stays in front
      const q = (n - 1 - i + f) / n, id = base - (n - 1 - i) + s * 31, e = rnd(id), g = rnd(id + 999), r = lerp(o.r0 || 2, o.r1 || 8, Math.pow(q, .7)) * (.8 + e * .4), X = x + (o.dx || 0) * Math.pow(q, o.bend || 1.4) + Math.sin(q * 6 + s) * 2 + (g - .5) * (o.w || 3) * (1 + q), Y = y - (o.h || 40) * Math.pow(q, .86);
      c.globalAlpha = cl(q * 9) * Math.pow(1 - q, .55) * (o.al || 1); const W1 = (o.warm || 0) * cl(1 - q * 2.2), wet = o.turn > q * sp, a = wet ? 'pale' : o.a, b = wet ? 'white' : o.b;
      if (r > 3) { puff(c, X + r * .7, Y + r * .25, r * .66, a, b, q, W1); puff(c, X - r * .7, Y + r * .35, r * .6, a, b, q, W1); } puff(c, X, Y, r, a, b, q, W1);
    }
    c.globalAlpha = 1;
  }

  // ---------- water ----------
  let scr = null; const scratch = () => scr || (scr = mk(W, H));
  // the water between x0(y) and x1(y) from y0 down to y1 mirrors what stands above it, in broken rows, and glitters
  function mirror(c, x0, x1, y0, y1, t, o = {}) {
    const [s, sx] = scratch(), f = v => typeof v === 'function' ? v : () => v, A = f(x0), B = f(x1); sx.globalCompositeOperation = 'copy'; sx.drawImage(c.canvas, 0, 0); const m = M(o.mood), deep = o.deep || '#0e6a78', hi = o.glint || '#f4ffd8';
    for (let y = y0; y < y1; y++) {
      const q = (y - y0) / (y1 - y0), a = Math.round(A(y)), b = Math.round(B(y)), w = b - a; if (w <= 0) continue;
      const rip = Math.round(Math.sin(y * 1.7 + t / 420) * (.6 + q * 1.6)); R(c, a, y, w, 1, deep); c.globalAlpha = lerp(.6, .16, q); const sy = Math.max(0, Math.round(y0 - 2 - (y - y0) * (o.k || 1.3))), xx = cl(a + rip, 0, W - w); c.drawImage(s, xx, sy, w, 1, a, y, w, 1); c.globalAlpha = 1;
      if (o.shore !== false) { R(c, a, y, 1, 1, '#5cc0a0'); R(c, b - 1, y, 1, 1, '#5cc0a0'); }
    }
    for (let i = 0; i < (o.n || 26); i++) { const life = 1300 + rnd(i) * 1900, q = (t + rnd(i + 5) * 9000) / life, id = i * 31 + Math.floor(q) * 7, y = Math.round(lerp(y0 + 1, y1 - 1, Math.pow(rnd(id), 1.1))), a = A(y) + 1, b = B(y) - 2, w = 1 + rnd(id + 3) * 5 * (.5 + (y - y0) / (y1 - y0)), x = lerp(a, b, rnd(id + 1)); if (x + w > b) continue; c.globalAlpha = Math.sin((q % 1) * Math.PI) * .75; R(c, x, y, w, 1, hi); }
    c.globalAlpha = 1;
  }

  // ---------- light over the whole picture ----------
  function over(mood, kind) {
    return memo('ov' + mood + kind, () => {
      const m = M(mood), [cv, x] = mk(W, H), im = x.createImageData(W, H), D = im.data, col = rgb(kind === 'edge' ? m.edge[0] : m.pool[0]);
      for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) {
        let a = 0; if (kind === 'edge') { const u = Math.min(X, W - 1 - X) / W, v = (H - y) / H, w = y / H; a = Math.max(Math.pow(1 - cl(u / .2), 2) * .85, Math.pow(1 - cl(v / .22), 1.6) * .7, Math.pow(1 - cl(w / .16), 2) * .45); } else a = cl((fbm(X * .022 + 4, y * .045 + 8) - .47) / .13) * cl((y - 40) / 22);
        const o = (y * W + X) * 4; D[o] = col[0]; D[o + 1] = col[1]; D[o + 2] = col[2]; D[o + 3] = Math.min(20, Math.floor(a * 20 + bay(X, y))) / 20 * 255;
      }
      x.putImageData(im, 0, 0); return cv;
    });
  }
  function beamImg(mood, w, h) {
    return memo('bm' + mood + w + h, () => { const lean = .6, bw = Math.round(w + h * lean), [cv, x] = mk(bw, h), im = x.createImageData(bw, h), D = im.data, c = rgb(M(mood).beam); for (let y = 0; y < h; y++) for (let X = 0; X < bw; X++) { const u = (X - y * lean) / w; if (u < 0 || u > 1) continue; const o = (y * bw + X) * 4, a = Math.pow(1 - y / h, 1.1) * Math.min(1, Math.min(u, 1 - u) * 4); D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = Math.floor(a * 10 + bay(X, y)) / 10 * 255; } x.putImageData(im, 0, 0); return cv; });
  }
  // o: beams [[x, w]], k: strength, y1: the painted part ends here
  function grade(c, mood, t = 0, o = {}) {
    const m = M(mood), k = o.k === undefined ? 1 : o.k, y1 = o.y1 || H; if (k <= 0) return; const put = (op, a, f) => { c.globalCompositeOperation = op; c.globalAlpha = cl(a * k); f(); };
    put('multiply', m.all[1], () => R(c, 0, 0, W, y1, m.all[0]));
    const py = Math.min(y1, o.py || H); put('overlay', m.pool[1], () => c.drawImage(over(mood, 'pool'), 0, 0, W, py, 0, 0, W, py));   // py: the pools of sun end here (they do not reach underground)
    if (m.beam && o.beams) o.beams.forEach(([x, w], i) => put('screen', .3 * (.65 + .35 * Math.sin(t / 2300 + i * 2)), () => c.drawImage(beamImg(mood, w, Math.min(y1, 92)), x, 0)));
    put('multiply', m.edge[1] * .82, () => c.drawImage(over(mood, 'edge'), 0, 0, W, H, 0, 0, W, y1)); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  function motes(c, t, kind, n, y0 = 0, y1 = H) {
    for (let i = 0; i < n; i++) {
      const a = rnd(i * 3 + 1), b = rnd(i * 5 + 2), d = rnd(i * 7 + 3), h = y1 - y0;
      if (kind === 'pollen') { const g = Math.sin(t / 700 + i * 2.1); if (g < 0) continue; c.globalAlpha = g * .8; R(c, (a * W + Math.sin(t / 1900 + i) * 9 + t * .003) % W, y0 + b * h + Math.sin(t / 2300 + i * 1.7) * 6, 1, 1, d > .5 ? '#fff8c0' : '#d8f088'); }
      else if (kind === 'snow') { c.globalAlpha = .55 + d * .45; const v = .008 + d * .014; R(c, (a * W + t * v * .5 + Math.sin(t / 1100 + i) * 5 + W) % W, y0 + (b * h + t * v) % h, d > .86 ? 2 : 1, d > .86 ? 2 : 1, '#ffffff'); }
      else { c.globalAlpha = .6; const v = .006 + d * .01; R(c, (a * W + t * v + Math.sin(t / 800 + i) * 5 + W) % W, y0 + (b * h + t * v) % h, 1, 1, i % 6 ? '#c8bcb4' : '#ff9a4a'); }
    }
    c.globalAlpha = 1;
  }
  function wind(c, t, x0, x1, y0, y1, n = 4, a = .5) {   // thin streaks of moving air that swell and fade
    for (let i = 0; i < n; i++) { const L = 2600 + rnd(i) * 1400, q = (t / L + rnd(i + 3)) % 1, id = Math.floor(t / L + rnd(i + 3)) * 17 + i, x = lerp(x0 - 20, x1, q), y = lerp(y0, y1, (i + rnd(id)) / n), w = 14 + rnd(id + 1) * 14; c.globalAlpha = a * Math.sin(q * Math.PI); for (let j = 0; j < w; j++) { const X = x + j; if (X >= x0 && X < x1) R(c, X, y + Math.sin(X * .13 + i) * 1.2, 1, 1, j > w - 4 ? '#ffffff' : '#dcecec'); } } c.globalAlpha = 1;
  }

  // ---------- quiet instruments: dark teal, a gold line, cream letters ----------
  const INK = { bg: '#0a2229', bg2: '#10323a', line: '#b08a3e', hi: '#e8c66a', text: '#f0e8cc', mute: '#8aa8a0', slot: '#051318', red: '#ec5030', blue: '#4aa8dc', green: '#7cc45a', orange: '#ff8a2a', gold: '#ffd23f' };
  function panel(c, x, y, w, h, a = .93) {
    c.globalAlpha = a; R(c, x + 1, y + 1, w - 2, h - 2, INK.bg); R(c, x + 1, y + 1, w - 2, Math.min(4, h - 2), mix(INK.bg, INK.bg2, .6)); c.globalAlpha = 1;
    R(c, x + 1, y, w - 2, 1, INK.line); R(c, x + 1, y + h - 1, w - 2, 1, mix(INK.line, INK.bg, .45)); R(c, x, y + 1, 1, h - 2, INK.line); R(c, x + w - 1, y + 1, 1, h - 2, mix(INK.line, INK.bg, .45)); R(c, x + 1, y + 1, 1, 1, INK.hi);
  }
  const FONT = {
    0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001011001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001010010', 8: '111101111101111', 9: '111101111001111',
    '%': '1100111010001000101110011', '.': '000000000000010', '+': '000010111010000', '!': '010010010000010', '-': '000000111000000', A: '010101111101101', C: '111100100100111', D: '110101101101110', F: '111100110100100', H: '101101111101101',
    J: '001001001101111', K: '101101110101101', M: '1000111011101011000110001', N: '110101101101101', O: '111101101101111', R: '110101110101101', S: '111100111001111', Y: '101101010010010', T: '111010010010010', E: '111100110100111', P: '110101110100100', U: '101101101101111',
    I: '111010010010111', L: '100100100100111', W: '1000110001101011010101010', G: '111100101101111', B: '110101110101110', V: '101101101101010', ' ': '000000000000000'
  };
  function txt(c, s, x, y, col = INK.text, sc = 1, shadow) {
    let cx = Math.round(x); y = Math.round(y);
    for (const ch of String(s)) { const g = FONT[ch], gw = g && g.length === 25 ? 5 : 3; if (g) for (let i = 0; i < g.length; i++) if (g[i] === '1') { const X = cx + (i % gw) * sc, Y = y + Math.floor(i / gw) * sc; if (shadow) R(c, X + 1, Y + 1, sc, sc, shadow); R(c, X, Y, sc, sc, col); } cx += (gw + 1) * sc; }
  }
  const tw = (s, sc = 1) => [...String(s)].reduce((a, ch) => a + ((FONT[ch] && FONT[ch].length === 25) ? 6 : 4) * sc, 0) - sc;
  const tag = (c, s, x, y, col = INK.text) => { panel(c, x, y, tw(s) + 8, 11); txt(c, s, x + 4, y + 3, col); };   // a word on its own little plate
  function bar(c, x, y, w, h, k, col, vert) {   // a groove with a level in it
    R(c, x, y, w, h, INK.slot); R(c, x, y, w, 1, '#02090c'); const lt = mix(col, '#fff4d0', .45), dk = mix(col, '#1a0c20', .32);
    if (vert) { const f = Math.round((h - 2) * cl(k)); if (f > 0) { R(c, x + 1, y + h - 1 - f, w - 2, f, col); R(c, x + 1, y + h - 1 - f, 1, f, lt); R(c, x + w - 2, y + h - 1 - f, 1, f, dk); R(c, x + 1, y + h - 1 - f, w - 2, 1, lt); } }
    else { const f = Math.round((w - 2) * cl(k)); if (f > 0) { R(c, x + 1, y + 1, f, h - 2, col); R(c, x + 1, y + 1, f, 1, lt); if (h > 4) R(c, x + 1, y + h - 2, f, 1, dk); } }
  }
  function thermo(c, x, y, h, k, own = true) {
    if (own) panel(c, x, y, 13, h + 14); const X = x + 5, Y = y + 4; R(c, X - 1, Y, 5, h, INK.slot); R(c, X, Y - 1, 3, 1, INK.slot); const f = Math.round((h - 1) * cl(k)), col = mix('#ec8a30', '#ec3c28', k); R(c, X, Y + h - f, 3, f, col); R(c, X, Y + h - f, 1, f, mix(col, '#ffffff', .4));
    disc(c, X + 1, Y + h + 2, 3, INK.slot); disc(c, X + 1, Y + h + 2, 2, col); R(c, X, Y + h + 1, 1, 1, '#ffd8c0'); for (let i = 3; i < h - 2; i += 5) R(c, X + 5, Y + i, 1, 1, INK.line);
  }
  function disc(c, cx, cy, r, col) { cx = Math.round(cx); cy = Math.round(cy); for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt((r + .35) * (r + .35) - y * y)); R(c, cx - w, cy + y, w * 2 + 1, 1, col); } }
  function arrow(c, x, y, len, ang, col = INK.hi) {   // ang 0 right, 1 down, 2 left, 3 up; a slim shaft with a dark edge, so it stands on any ground
    len = Math.round(len); if (len < 3) return; const d = [[1, 0], [0, 1], [-1, 0], [0, -1]][ang], n = [d[1], d[0]], dk = '#0a1c22', at = (a, b, col1) => R(c, x + d[0] * a + n[0] * b, y + d[1] * a + n[1] * b, 1, 1, col1), hd = Math.min(4, Math.floor(len / 2)), sh = len - hd;
    c.globalAlpha = .6; for (let a = -1; a <= sh; a++) for (const b of [-1, 0, 1, 2]) at(a, b, dk); for (let a = 0; a <= hd + 1; a++) for (let b = -(hd - a) - 1; b <= hd - a + 2; b++) at(sh + a - 1, b, dk); c.globalAlpha = 1;
    for (let a = 0; a < sh; a++) { at(a, 0, mix(col, '#ffffff', .25)); at(a, 1, col); } for (let a = 0; a < hd; a++) for (let b = -(hd - 1 - a); b <= hd - a; b++) at(sh + a, b, b > 0 ? col : mix(col, '#ffffff', .25));
  }
  function check(c, x, y) { const p = [[0, 3], [1, 4], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1], [7, 0]]; glow(c, x + 4, y + 3, 12, 10, '#4a9a3c', .7); p.forEach(([a, b]) => R(c, x + a - 1, y + b - 1, 4, 4, '#0a2229')); p.forEach(([a, b]) => { R(c, x + a, y + b, 2, 2, '#7ce05a'); R(c, x + a, y + b, 1, 1, '#e4ffb0'); }); }
  function drop(c, x, y, s, col = '#3b9bd9') { x = Math.round(x); y = Math.round(y); disc(c, x, y, s, mix(col, '#082040', .45)); for (let r = 0; r <= s; r++) { const w = 1 + 2 * Math.floor(r * s / (s + 1)); R(c, x - (w >> 1), y - 2 * s - 1 + r, w, 1, col); } if (s > 1) disc(c, x - 1, y - 1, s - 1, col); R(c, x - Math.ceil(s / 2), y - 1, 1, Math.max(1, s - 1), '#c8f0ff'); }
  function pix(c, x, y, rows, map) { rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const k = map[row[i]]; if (k) R(c, x + i, y + j, 1, 1, k); } }); }

  return { W, H, mk, srand, cl, lerp, sm, bay, rgb, mix, rnd, R, memo, noise, fbm, buf, M, pal, hazed, sprite, tree, heap, backdrop, row, soil, land, ASH, strip, grove, trees, bigSpruce, bigAspen, clump, flame, glow, lit, blaze, torch, embers, SMOKE, puff, plume, mirror, scratch, grade, motes, wind, INK, panel, txt, tw, tag, bar, thermo, disc, arrow, check, drop, pix };
})();
