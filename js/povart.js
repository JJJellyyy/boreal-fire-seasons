// ---------- Boreal Fire Seasons: large pixel sprites for the first-person views (js/pov.js) ----------
// Everything is painted in code, like the map: needles, leaves and bark stroke by stroke, into plain colour arrays (one
// 32-bit colour per art pixel, 0 = empty). Every sprite carries smaller copies of itself, so a far tree is still clean pixel art.

const POVART = (() => {
  const { srand, PAL, vary } = ART, B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const col = h => { const n = parseInt(h.slice(1), 16); return (0xff000000 | (n & 255) << 16 | (n & 0xff00) | n >> 16) >>> 0; };
  const mixC = (a, b, q) => { let o = 0xff000000; for (let i = 0; i < 24; i += 8) { const u = a >>> i & 255, v = b >>> i & 255; o |= Math.round(u + (v - u) * q) << i; } return o >>> 0; };
  const ramp = (stops, n = 10) => Uint32Array.from({ length: n }, (_, i) => { const f = i / (n - 1) * (stops.length - 1), a = Math.min(stops.length - 2, Math.floor(f)); return mixC(col(stops[a]), col(stops[a + 1]), f - a); });
  const spr = (w, h) => ({ w: Math.ceil(w), h: Math.ceil(h), d: new Uint32Array(Math.ceil(w) * Math.ceil(h)) });
  const dot = (s, x, y, c) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < s.w && y < s.h) s.d[y * s.w + x] = c; };
  const tone = (R, v, x, y) => { const i = Math.floor(v * R.length + (B4[(y & 3) * 4 + (x & 3)] / 16 - .47) * .8); return R[i < 0 ? 0 : i >= R.length ? R.length - 1 : i]; };
  const dab = (s, x, y, R, v) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < s.w && y < s.h) s.d[y * s.w + x] = tone(R, v, x, y); };
  const box = (s, x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(s, x + i, y + j, c); };
  // a filled, softly curved outline; paint(x, y, u, v) gives the colour, u and v run 0..1 over the shape's box
  function shape(s, pts, paint, smooth = 6) {
    let p = pts; if (smooth) { p = []; const n = pts.length, g = i => pts[(i + n) % n]; for (let i = 0; i < n; i++) for (let k = 0; k < smooth; k++) { const t = k / smooth, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); p.push([f(0), f(1)]); } }
    let y0 = 1e9, y1 = -1e9, x0 = 1e9, x1 = -1e9; for (const [x, y] of p) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(s.h - 1, y1); y++) {
      const X = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if ((a[1] <= y + .5) !== (b[1] <= y + .5)) X.push(a[0] + (y + .5 - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      X.sort((a, b) => a - b);
      for (let i = 0; i + 1 < X.length; i += 2) for (let x = Math.max(0, Math.round(X[i])); x < Math.min(s.w, X[i + 1]); x++) { const c = paint(x, y, (x - x0) / (x1 - x0), (y - y0) / (y1 - y0), (x - X[i]) / Math.max(1, X[i + 1] - X[i])); if (c) s.d[y * s.w + x] = c; }
    }
  }
  function spans(q) { q.d = new Int32Array(q.d.buffer); q.lo = new Int16Array(q.h); q.hi = new Int16Array(q.h); for (let y = 0; y < q.h; y++) { let a = 0, b = q.w - 1; while (a < q.w && !q.d[y * q.w + a]) a++; while (b >= a && !q.d[y * q.w + b]) b--; q.lo[y] = a; q.hi[y] = b; } }   // where every row begins and ends; whole signed numbers copy fastest
  // smaller copies: each is half the size, averaged, and pulled back to the sprite's own colours
  function finish(s, metres) {
    s.m = metres; s.lv = [s]; let a = s;
    while (a.h > 9 && a.w > 5) {
      const b = spr(Math.max(1, a.w >> 1), Math.max(1, a.h >> 1));
      for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
        let n = 0, r = 0, g = 0, l = 0, hi = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const c = a.d[Math.min(a.h - 1, y * 2 + j) * a.w + Math.min(a.w - 1, x * 2 + i)]; if (c) { n++; r += c & 255; g += c >> 8 & 255; l += c >> 16 & 255; hi = c >>> 24; } }
        if (n >= 2) b.d[y * b.w + x] = (hi << 24 | Math.round(l / n) << 16 | Math.round(g / n) << 8 | Math.round(r / n)) >>> 0;
      }
      s.lv.push(b); a = b;
    }
    for (const q of s.lv) spans(q); return s;   // whole signed numbers are the fastest to copy
  }
  const cache = new Map(), memo = (k, f) => { let v = cache.get(k); if (!v) cache.set(k, v = f()); return v; };
  const line = (s, x0, y0, x1, y1, w0, w1, f) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) { const q = i / n, w = Math.max(1, w0 + (w1 - w0) * q), x = x0 + (x1 - x0) * q, y = y0 + (y1 - y0) * q; for (let j = 0; j < w; j++) { const c = f(j / w, q, x, y); if (Math.abs(x1 - x0) > Math.abs(y1 - y0)) dot(s, x, y - w / 2 + j, c); else dot(s, x - w / 2 + j, y, c); } } };

  // ---------- trees ----------
  const BARK = { spruce: ['#1c1218', '#3c2620', '#5e3e2c', '#8a6040'], pine: ['#341a20', '#6e3426', '#a8583a', '#d88850', '#f4b87a'], aspen: ['#5c6a6c', '#9ca6a0', '#d8dace', '#f8f6e8'], snag: ['#0a0809', '#191416', '#2c2526', '#554b49', '#8c8480'], snow: ['#86a0c4', '#d0dff2', '#ffffff'] };
  function trunk(s, cx, y0, y1, w0, w1, R, seed, mark) {
    const r = srand(seed + 5);
    for (let y = Math.floor(y0); y < y1; y++) {
      const q = (y - y0) / (y1 - y0), flare = Math.pow(Math.max(0, q - .93) / .07, 2) * .5, w = Math.max(1, (w0 + (w1 - w0) * q) * (1 + flare)), x0 = cx(q) - w / 2;
      for (let i = 0; i < w; i++) { const u = (i + .5) / w; dab(s, x0 + i, y, R, mark ? mark(u, y, w) : .75 - u * .62 + ((Math.imul(Math.floor(i / 2) * 31 + Math.floor(y / 5 + i * .6) * 17, 2654435761) >>> 28) / 16 - .5) * .34); }
    }
  }
  function spruce(H, pal, seed, snow) {
    const r = srand(seed * 977 + 13), W = H * (.155 + .05 * r()), s = spr(W * 2 + 16, H + 1), cx = s.w / 2, R = ramp(pal, 11), lean = (r() - .5) * H * .02;
    trunk(s, q => cx + lean * (1 - q), H * .03, H, 1, H * .03, ramp(BARK.spruce, 7), seed);
    const gap = H * .042;
    for (let y = H * .9; y > H * .03; y -= gap * (.3 + .75 * y / H)) {
      const q = y / H, hw = W * Math.pow(q, .78) * (.72 + .45 * r()) * (q > .82 ? .82 : 1) + 1, n = 7 + Math.floor(q * 8), B = [];
      for (let i = 0; i < n; i++) B.push((i + r()) / n * 6.283); B.sort((a, b) => Math.cos(a) - Math.cos(b));
      for (const a of B) {
        const sx = Math.sin(a), f = Math.cos(a), L = hw * (.7 + .42 * r()), dx = L * sx, dy = L * (.36 + .2 * f), steps = Math.max(4, Math.ceil(L * .95)), base = .48 - sx * .24 + f * .1 - Math.max(0, q - .5) * .46 - (f < -.1 ? .2 : 0) + (r() - .5) * .1;
        for (let k = 1; k <= steps; k++) {
          const t = k / steps, px = cx + lean * (1 - q) + dx * t, py = y + dy * (1.3 * t - .42 * t * t), wd = L * .2 * (1 - t * .6) * (1 - Math.abs(sx) * .6), len = Math.max(2, gap * (.45 + .7 * (1 - Math.abs(t - .45))) * (.45 + .75 * r()));
          for (let e = 0; e < 2; e++) {
            const ox = (r() - .5) * 2 * wd, v0 = base + t * .14 + (r() - .5) * .14;
            for (let j = 0; j < len; j++) dab(s, px + ox + j * sx * .3, py + j + Math.abs(ox) * .25, R, v0 + (j < 2 ? (snow ? .5 : .2) : 0) - j / len * .3);
          }
        }
      }
    }
    for (let y = 0; y < H * .06; y++) { dab(s, cx + lean, y, R, .6); if (y > 2 && y % 3 < 2) { dab(s, cx + lean - 1 - (y > 7 ? 1 : 0), y, R, .8); dab(s, cx + lean + 1, y, R, .35); } }
    return s;
  }
  function clump(s, bx, by, rx, ry, R, seed, base, kind, snow) {   // a cushion of needles or leaves, lit from the upper left
    const r = srand(seed), n = Math.round(rx * ry * (kind === 'leaf' ? .75 : .85));
    for (let i = 0; i < n; i++) {
      const order = i / n, a = r() * 6.283, q = Math.sqrt(r()), x = Math.cos(a) * q, y = Math.sin(a) * q, z = Math.sqrt(1 - Math.min(1, x * x + y * y));
      const v = base - (x * .26 + y * .34) + (z - .5) * .14 - (1 - order) * .22 + (r() - .5) * .2, X = bx + x * rx, Y = by + y * ry;
      if (kind === 'leaf') { const w = r() < .5 ? 2 : 3; for (let j = 0; j < w; j++) dab(s, X + j, Y, R, v + .06); dab(s, X, Y + 1, R, v - .1); dab(s, X + 1, Y + 1, R, v - .16); }
      else { const L = 2 + r() * 4, k = (r() - .5) * 2; for (let j = 0; j < L; j++) { dab(s, X + j * k, Y - j, R, v + j * .03 + (snow && y < 0 ? .3 : 0)); dab(s, X - j * .8, Y - j * .5, R, v - .06); } }
    }
  }
  function pine(H, pal, seed, snow) {
    const r = srand(seed * 71 + 5), W = H * .23, s = spr(W * 2 + 14, H + 1), cx = s.w / 2, R = ramp(pal, 11), bend = (r() - .5) * H * .06, X = q => cx + bend * Math.sin(q * 2.6), T = ramp(BARK.pine, 9);
    trunk(s, X, H * .06, H, H * .008, H * .036, T, seed);
    const C = []; const n = 12 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) { const q = .05 + .5 * i / n + r() * .03, side = i % 2 ? 1 : -1, wide = Math.sin(Math.min(1, q / .42 + .2) * 2.2) * W * .62, dx = side * wide * (.25 + .75 * r()); C.push([X(q) + dx, H * q, H * (.05 + .045 * r()) * (.6 + q), q]); }
    for (const [x, y, , q] of C) line(s, X(q + .08), H * (q + .07), x, y + 3, H * .014, 2, u => tone(T, .5 - u * .4, 0, 0));
    for (let i = 0; i < 7; i++) { const q = .56 + r() * .3, d = (r() < .5 ? -1 : 1) * H * (.02 + r() * .06); line(s, X(q), H * q, X(q) + d, H * q - r() * 7, 2, 1, () => T[1]); }   // dead stubs: jack pine drops its lower branches
    C.sort((a, b) => b[1] - a[1]); C.forEach(([x, y, w], i) => clump(s, x, y, w * 1.45, w * .72, R, seed * 91 + i, .5 - Math.max(0, y / H - .3) * .6, 'needle', snow));
    return s;
  }
  function aspenTrunk(s, X, H, seed, top) {
    const r = srand(seed + 3), T = ramp(BARK.aspen, 8), eyes = Array.from({ length: 16 }, () => [H * (.3 + r() * .68), r(), 1 + r() * 3]);
    trunk(s, X, H * top, H, H * .008, H * .03, T, seed, (u, y, w) => { let v = 1 - u * .72 - (y / H > .9 ? (y / H - .9) * 5 : 0); for (const [ey, eu, eh] of eyes) { const d = Math.abs(y - ey), k = Math.abs(u - eu); if (d < eh * .5 && k < .42) return -1; if (d < eh && k < .3) v -= .45; } return v; });
    for (const [y, u, h] of eyes) { const w = H * .008 + (y / H - top) / (1 - top) * H * .022, x0 = X((y / H - top) / (1 - top)) - w / 2; for (let j = 0; j < h; j++) for (let i = 0; i < w * .7; i++) if (r() < .85) dot(s, x0 + Math.floor(u * w * .4) + i, y + j, col(j ? '#2a2c34' : '#474a52')); }
  }
  function aspen(H, pal, seed) {
    const r = srand(seed * 53 + 9), W = H * .27, s = spr(W * 2 + 12, H + 1), cx = s.w / 2, R = ramp(pal, 11), bend = (r() - .5) * H * .07, X = q => cx + bend * Math.sin(q * 2.4), n = 17 + Math.floor(r() * 5), C = [];
    for (let i = 0; i < n; i++) { const q = i / n, y = .07 + .47 * q, w = Math.sin(Math.min(1, .16 + q * 1.05) * 2.75) * W * .74; C.push([cx + bend * .4 + (r() - .5) * 2 * w, H * y, H * (.055 + .04 * r())]); }
    aspenTrunk(s, X, H, seed, .1); const T = ramp(BARK.aspen, 8);
    for (const [x, y] of C) line(s, X(y / H + .1), Math.min(H * .72, y + H * .13), x, y, H * .011, 1, u => T[u < .5 ? 5 : 1]);
    C.sort((a, b) => b[1] - a[1]); C.forEach(([x, y, w], i) => clump(s, x, y, w * 1.15, w * .82, R, seed * 37 + i, .54 - Math.max(0, y / H - .22) * .75, 'leaf'));
    return s;
  }
  function bare(H, seed, snow) {
    const r = srand(seed * 41 + 7), W = H * .22, s = spr(W * 2 + 8, H + 1), cx = s.w / 2, bend = (r() - .5) * H * .05, X = q => cx + bend * Math.sin(q * 2.4), T = ramp(['#4c4654', '#7e7680', '#b8b4b4', '#dcdcd8'], 6);
    const twig = (x, y, a, L, w, d) => { const x1 = x + Math.cos(a) * L, y1 = y + Math.sin(a) * L; line(s, x, y, x1, y1, w, Math.max(1, w * .5), u => T[Math.max(0, Math.floor((1 - u) * 4) - d + 1)]); if (snow && d < 2) line(s, x, y - w / 2 - 1, x1, y1 - 1, 1, 1, () => 0xfffff4e8); if (d < 3 && L > 5) for (let i = 0; i < 2 + (d < 1); i++) { const q = .35 + r() * .6; twig(x + (x1 - x) * q, y + (y1 - y) * q, a + (r() < .5 ? -1 : 1) * (.35 + r() * .4), L * (.4 + r() * .25), Math.max(1, w * .6), d + 1); } };
    for (let i = 0; i < 15; i++) { const q = .1 + .52 * i / 15; twig(X(q), H * q, -1.57 + (i % 2 ? 1 : -1) * (.45 + .4 * r()), H * (.07 + .13 * Math.sin(Math.min(1, q * 2.2) * 2.4)), H * .01, 0); }
    aspenTrunk(s, X, H, seed, .04); return s;
  }
  function snag(H, seed, snow) {
    const r = srand(seed * 29 + 3), s = spr(H * .3, H + 1), cx = s.w / 2, bend = (r() - .5) * H * .06, X = q => cx + bend * q, T = ramp(BARK.snag, 9), top = r() * .12;
    for (let i = 0; i < 16; i++) { const q = top + .04 + r() * .72, a = (r() < .5 ? -1 : 1), L = H * (.02 + r() * .1 * (.4 + q)); line(s, X(q), H * q, X(q) + a * L, H * q + L * (r() * .7 - .15), 2.4, 1, u => T[u < .5 ? 3 : 1]); if (snow) line(s, X(q), H * q - 2, X(q) + a * L * .8, H * q + L * .1 - 2, 1, 1, () => 0xfffff4e8); }
    trunk(s, X, H * top, H, H * .009, H * .032, T, seed, (u, y, w) => { const c = (Math.imul(Math.floor(u * w / 2.2) * 131 + Math.floor(y / 6 + u * 3) * 71 + seed, 2654435761) >>> 28) / 16; return .78 - u * .85 + (c - .5) * .5; });
    return s;
  }
  // ---------- a dark row of far trees, one map tile wide ----------
  function strip(kind, set, seed, dense = 1) {
    const s = spr(168, 64), r = srand(seed * 17 + 1), n = Math.round(26 * dense);
    for (let i = 0; i < n; i++) { const src = set[Math.floor(r() * set.length)], lv = src.lv[Math.min(src.lv.length - 1, 3)], k = (.62 + .38 * i / n) * (40 + r() * 20) / 60, h = Math.min(62, lv.h * k * 1.45), w = lv.w * h / lv.h, x0 = r() * (s.w - w), y0 = 64 - h; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = lv.d[Math.min(lv.h - 1, Math.floor(y / h * lv.h)) * lv.w + Math.min(lv.w - 1, Math.floor(x / w * lv.w))]; if (c) dot(s, x0 + x, y0 + y, c); } }
    return finish(s, 18.5);
  }

  // ---------- the undergrowth, 44 art pixels to a metre ----------
  const LEAF = { spring: ['#123c34', '#2f7a3e', '#6cb04a', '#c4e470'], summer: ['#0e3a38', '#28704a', '#5a9c42', '#b8d45c'], autumn: ['#5c1f2c', '#b03c26', '#e8842c', '#ffd460'], winter: ['#4c5a74', '#8c94a4', '#c8d2e4', '#ffffff'] };
  const GRASS = { spring: ['#1c5040', '#3f8c46', '#84bc50', '#dcee84'], summer: ['#1a4c40', '#3c7c42', '#7ca448', '#e0dc74'], autumn: ['#5a3a30', '#a06c38', '#d8a048', '#fce08c'], winter: ['#7a6a62', '#ac9880', '#d8ccb8', '#ffffff'] };
  function blades(w, h, n, R, seed, spread = .5, tip) {
    const s = spr(w, h), r = srand(seed);
    for (let i = 0; i < n; i++) { const q = i / n, x0 = w * (.32 + .36 * r()), L = h * (.5 + .5 * r()), dx = (r() - .5) * w * spread * 1.7, v = .2 + q * .45 + (r() - .5) * .25; for (let j = 0; j < L; j++) { const t = j / L, x = x0 + dx * t * t; dab(s, x, h - 1 - j, R, v + t * .4 - .1); if (t < .55) dab(s, x + 1, h - 1 - j, R, v - .16 + t * .3); } if (tip) tip(s, x0 + dx, h - 1 - L, r, i); }
    return s;
  }
  function bush(w, h, R, seed, o = {}) {
    const s = spr(w, h), r = srand(seed), st = col(o.stem || '#4a3430');
    for (let i = 0; i < (o.stems || 7); i++) { const x1 = w * (.12 + .76 * r()), y1 = h * (.1 + .4 * r()); line(s, w / 2 + (r() - .5) * w * .2, h - 1, x1, y1, 2, 1, () => st); if (!o.bare) for (let k = 0; k < (o.n || 22); k++) { const q = .3 + r() * .75, x = w / 2 + (x1 - w / 2) * q + (r() - .5) * w * .2, y = h - 1 + (y1 - h) * q + (r() - .5) * h * .16; if (y > h - 3) continue; const v = .62 - (x / w - .5) * .3 - (y / h - .4) * .55 + (r() - .5) * .3; for (let j = 0; j < 3; j++) { dab(s, x + j, y - (j === 1 ? 1 : 0), R, v + .1); dab(s, x + j, y + 1, R, v - .14); } } else if (o.snow) for (let k = 0; k < 5; k++) { const q = .5 + r() * .5; box(s, w / 2 + (x1 - w / 2) * q - 1, h - 1 + (y1 - h) * q - 1, 3, 2, 0xffffffff); } }
    if (o.fruit) for (let i = 0; i < o.fruitN; i++) { const x = w * (.15 + .7 * r()), y = h * (.25 + .5 * r()); box(s, x, y, 2, 2, col(o.fruit)); dot(s, x, y, col(o.fruit2 || '#ffffff')); }
    return s;
  }
  function rock(w, h, seed, k) {
    const s = spr(w, h), r = srand(seed), R = ramp(k === 'winter' ? ['#2c3858', '#50648c', '#8498bc', '#b8c8e0'] : ['#1a2a36', '#3a4a52', '#6c7a78', '#a8ac98', '#d4d0b0'], 9), M = ramp(LEAF[k === 'winter' ? 'winter' : 'summer'], 8);
    const P = Array.from({ length: 9 }, (_, i) => { const a = Math.PI + i / 8 * Math.PI, q = .82 + r() * .2; return [w / 2 + Math.cos(a) * w * .48 * q, h - 1 + Math.sin(a) * (h - 2) * q]; }); P.push([w * .95, h], [w * .05, h]);
    const facet = Array.from({ length: 5 }, () => [r(), r(), r()]);
    shape(s, P, (x, y, u, v) => { let b = 9, t = 0; for (const [fx, fy, ft] of facet) { const d = Math.hypot(u - fx, v - fy); if (d < b) { b = d; t = ft; } } const n = ((x * 7 + y * 13 + x * y) % 11) / 11; if (v < .24 + .16 * Math.sin(u * 9 + seed)) return tone(M, .75 - v - u * .3 + n * .2, x, y); return tone(R, .74 - u * .4 - v * .34 + (t - .5) * .34 + (n - .5) * .1, x, y); }, 2);
    return s;
  }
  function log(w, h, seed, k, burnt) {
    const s = spr(w, h), r = srand(seed), T = ramp(burnt ? BARK.snag : ['#22161c', '#4c3028', '#7a5038', '#a87c54'], 8), M = ramp(LEAF[k === 'winter' ? 'winter' : 'summer'], 8), y0 = h * .36, R = h * .3;
    for (let x = 4; x < w - 5; x++) for (let j = -R; j < R; j++) { const v = .74 - (j / R + 1) * .36 + ((x * 3 + Math.floor(j) * 11) % 7 - 3) * .03, y = h * .62 + j + x / w * h * .06; if (!burnt && j < -R * .1 && Math.sin(x * .13 + seed) + Math.sin(x * .31) > -.1 + (j + R) / R) dab(s, x, y, M, v + .1); else dab(s, x, y, T, v); }
    for (let j = -R; j < R; j++) for (let i = -h * .16; i < h * .16; i++) { const d = Math.hypot(i / (h * .16), j / R); if (d < 1) dot(s, w - 5 + i, h * .68 + j, col(burnt ? '#2a2322' : Math.floor(d * 4) % 2 ? '#c89a62' : '#e8c48c')); }
    for (let i = 0; i < 3; i++) { const x = w * (.15 + .6 * r()); line(s, x, y0 + 4, x + (r() - .5) * 14, y0 - 4 - r() * 5, 3, 1, () => T[2]); }
    return s;
  }
  function fireweed(w, h, seed, dry) {
    const G = ramp(dry ? LEAF.autumn : ['#1c4c3c', '#3c8444', '#80b850'], 7), F = ramp(dry ? ['#a89888', '#e0d4c4', '#ffffff'] : ['#7a2470', '#c84ea0', '#f490c8', '#ffd0e8'], 7);
    const s = spr(w, h), r = srand(seed);
    for (let i = 0; i < 6; i++) { const x0 = w * (.15 + .7 * r()), L = h * (.6 + .4 * r()), dx = (r() - .5) * 8; for (let j = 0; j < L; j++) { const t = j / L, x = x0 + dx * t, y = h - 1 - j; dab(s, x, y, G, .3 + t * .3); if (t < .62) { if (j % 3 === 0) for (const e of [-1, 1]) for (let q = 1; q < 6 - t * 4; q++) dab(s, x + e * q, y - q * .4, G, .5 - e * .2); } else { const ww = (1 - t) * 9 + 1; for (let q = -ww; q <= ww; q++) if (r() < .72) dab(s, x + q, y, F, .55 - q / ww * .3 + (r() - .5) * .4); } } }
    return s;
  }
  function fern(w, h, R, seed) { const s = spr(w, h), r = srand(seed); for (let i = 0; i < 8; i++) { const a = -Math.PI * (.1 + .8 * (i + r() * .5) / 8), L = w * (.36 + .12 * r()); for (let j = 0; j < L; j++) { const t = j / L, x = w / 2 + Math.cos(a) * j, y = h - 2 + Math.sin(a) * j * 1.1 * (1 - t * .35) + t * t * h * .14; dab(s, x, y, R, .3); const q = Math.sin(Math.min(1, t * 1.1) * 2.9) * w * .1; if (j % 2) for (let k = 1; k < q; k++) { dab(s, x + k * .3, y - k * .75, R, .5 + t * .3 - Math.cos(a) * .15 + k * .03); dab(s, x - k * .2, y + k * .7, R, .3 + t * .2); } } } return s; }
  function mushroom(w, h, seed) { const s = spr(w, h), r = srand(seed); for (const [x, y, q] of [[.32, .45, 1], [.68, .25, .7]]) { const X = w * x, Y = h * y, R = w * .26 * q; box(s, X - 1, Y, Math.max(2, 4 * q), h - Y, col('#e8dcc0')); box(s, X + 2 * q, Y, 1, h - Y, col('#a8987c')); for (let j = -R; j < 2; j++) { const hw = Math.sqrt(Math.max(0, 1 - Math.pow(j / R, 2))) * R * 1.15; for (let i = -hw; i < hw; i++) dot(s, X + i + 1, Y + j, col(j > -1 ? '#7a2a20' : i < -hw * .3 ? '#f07040' : i > hw * .4 ? '#a03020' : '#d8482c')); } for (let k = 0; k < 4 * q; k++) dot(s, X + (r() - .5) * R * 1.4, Y - r() * R * .7, 0xffffffff); } return s; }
  function drift(w, h, seed) { const s = spr(w, h), R = ramp(['#7c98cc', '#b0c8ec', '#e4eefc', '#ffffff'], 8), r = srand(seed), a = r() * 6; for (let x = 0; x < w; x++) { const q = x / w, t = h - Math.pow(Math.sin(q * Math.PI), .8) * h * (.7 + .3 * Math.sin(q * 7 + a)); for (let y = Math.floor(t); y < h; y++) dab(s, x, y, R, .95 - q * .4 - (y - t) / h * .6); } return s; }
  const U = 44, fin = (s, m) => finish(s, m || s.h / U);
  function under(k, kind, i) {   // i: which variant
    return memo('u' + k + kind + i, () => {
      const R = ramp(GRASS[k], 9), L = ramp(LEAF[k], 9), wint = k === 'winter';
      switch (kind) {
        case 'grass': return fin(blades(46, 34 + i % 3 * 6, wint ? 12 : 26, R, 11 + i * 7, .5));
        case 'tall': return fin(blades(44, 58 + i % 3 * 8, wint ? 9 : 22, R, 31 + i * 7, .42, (s, x, y, r) => { for (let j = 0; j < 6; j++) dab(s, x + (r() < .5 ? 0 : 1), y + j, R, .85 - j * .05); }));
        case 'cotton': return finish(blades(84, 88, 17, ramp(['#4a4c34', '#7c8048', '#b8b068'], 7), 41 + i, .4, (s, x, y, r, n) => {   // a silky tuft that hangs to one side of its stalk
          if (n % 2) return; const C = ramp(['#8c9c98', '#c4ccbc', '#f0ecd4', '#fffdf0'], 8), le = r() < .5 ? -1 : 1, R = 3.4 + r() * 1.8; for (let a = -R * 1.3; a <= R * 1.5; a++) for (let b = -R; b <= R; b++) { const X = b - a * .28 * le, q = Math.hypot(X / (R * (a > 0 ? .85 : 1)), a / (R * 1.35)); if (q > 1 || q > .66 && r() < (q - .6) * 1.7) continue; dab(s, x + b, y + a + 2, C, .92 - (b / R + 1) * .2 - (a / R + 1) * .17 + (r() - .5) * .22); } }), 1);
        case 'reed': return fin(blades(48, 84, 15, ramp(k === 'autumn' || wint ? ['#6a5434', '#a88c4c', '#dcc478'] : ['#1c4c40', '#4a8444', '#a4c45c'], 8), 51 + i, .3, (s, x, y, r, n) => { if (n % 3 === 0) box(s, x - 1, y + 5, 3, 9, col('#6a3e28')); }));
        case 'berry': return fin(wint ? drift(64, 20, i + 3) : bush(58, 28, L, 61 + i, { stems: 8, n: 26, fruit: k === 'summer' ? '#4a64c8' : k === 'autumn' ? '#d82c34' : '#f4b8c8', fruitN: k === 'spring' ? 9 : 14, fruit2: '#c0d0ff' }));
        case 'fern': return wint ? under(k, 'berry', i) : fin(fern(76, 42, L, 71 + i));
        case 'willow': return fin(bush(84, 92 + i % 3 * 14, L, 81 + i, wint ? { stems: 14, bare: 1, snow: 1, stem: '#7a4838' } : { stems: 12, n: 34, stem: '#6a4638' }));
        case 'sucker': return fin(wint ? bare(110, 90 + i, 1) : aspen(120, PAL.aspen[k], 90 + i), 2.6 + i % 3 * .5);
        case 'sapling': return fin(spruce(100, PAL.spruce[k], 101 + i, wint), 2 + i % 3 * .7);
        case 'rock': return fin(rock(50 + i % 3 * 22, 30 + i % 3 * 12, 111 + i, k));
        case 'log': return fin(log(150, 34, 121 + i, k, false));
        case 'char': return fin(log(130, 30, 131 + i, k, true));
        case 'weed': return wint ? under(k, 'tall', i) : fin(fireweed(56, 72 + i % 2 * 12, 141 + i, k === 'autumn'));
        case 'shroom': return wint ? under(k, 'berry', i) : fin(mushroom(20, 16, 151 + i), .34);
        case 'drift': return fin(drift(90, 22, 161 + i));
        case 'lichen': return fin(wint ? drift(60, 14, i) : bush(54, 18, ramp(['#4c6a5c', '#8ca884', '#d0dcb0', '#f4f8dc'], 8), 171 + i, { stems: 10, n: 16, stem: '#6c8470' }));
      }
    });
  }

  // ---------- fire and smoke ----------
  const FLAME = ['#8c1c14', '#c8301a', '#f05a1a', '#ff8c22', '#ffbc30', '#ffe268', '#fffad0'].map(h => (col(h) & 0xffffff | 0xfe000000) >>> 0);   // 254: gives light, haze hardly touches it
  const flames = v => memo('fl' + v, () => Array.from({ length: 8 }, (_, f) => {   // a sheet of flame with several tongues; eight frames, one loop
    const w = 84, h = 120, s = spr(w, h), r = srand(v * 77 + 5), T = Array.from({ length: 7 }, (_, i) => ({ x: w * (.2 + .6 * (i + r() * .7) / 7), h: h * (.38 + .6 * r()) * (1 - Math.abs(i - 3) * .1), w: w * (.09 + .06 * r()), p: r() * 6.28, d: .7 + r() * .6 })), ph = f / 8 * 6.283;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let e = 0; const up = h - 1 - y;
      for (const t of T) { const q = up / (t.h * (.88 + .14 * Math.sin(ph + t.p))); if (q > 1.05) continue; const sway = Math.sin(q * 5 - ph + t.p) * 5 * q + Math.sin(q * 11 - ph * 2 + t.p) * 2 * q, ww = t.w * (Math.pow(1 - Math.min(1, q), .62) * 1.25 + .05) * (1 + .3 * Math.sin(q * 9 - ph * 1 + t.p)), d = Math.abs(x - t.x - sway) / ww; if (d < 1) e += (1 - d * d) * (1.05 - q * .72); }
      const lick = (Math.sin(x * .55 + Math.sin(up * .14 - ph) * 2) * Math.sin(up * .21 - ph + x * .11)) * .16; e += e > 0 ? lick : 0; if (up < 20) e -= Math.pow(1 - up / 20, 1.6) * (.35 + 1.5 * Math.pow(Math.abs(x / w * 2 - 1), 1.4) + .8 * Math.max(0, Math.sin(x * .31 + v * 2) * Math.sin(x * .83 + ph)));   // the foot is round and ragged, never a straight edge
     
      if (e > .16) { const i = Math.floor((e - .16) * 4 + (B4[(y & 3) * 4 + (x & 3)] / 16 - .5) * .7); s.d[y * w + x] = FLAME[Math.max(0, Math.min(6, i))]; }
    }
    return finish(s, 1);
  }));
  // smoke: a round billow. The top byte says how thick it is (1..16); thin smoke lets a pattern of pixels through
  const smoke = (warm, v, pal) => memo('sm' + pal + warm + v, () => {
    const C = { d: ['#1c161c', '#342a30', '#564a4c', '#807270', '#aa9c90'], g: ['#4c4a5a', '#74727e', '#9c9a9c', '#c8c2b4', '#ece2c8'], w: ['#8494b0', '#a8b4c8', '#ccd4dc', '#ecf0ec', '#ffffff'], a: ['#4a90b4', '#7cc0d8', '#b4e4ee', '#e4fafc', '#ffffff'], r: ['#6c1418', '#a82a20', '#d84a30', '#f4825c', '#ffbc98'], k: ['#10142a', '#1e2440', '#343c5c', '#565e80', '#8c98b8'] }[pal], F = ['#3a141a', '#742420', '#b8442a', '#f08038', '#ffbc5c'];
    const R = ramp(C.map((c, i) => { const m = mixC(col(c), col(F[i]), warm); return '#' + [m & 255, m >> 8 & 255, m >> 16 & 255].map(q => q.toString(16).padStart(2, '0')).join(''); }), 9), n = 72, s = spr(n, n), r = srand(v * 19 + 3), lum = new Float32Array(n * n).fill(-1);
    const L = Array.from({ length: 22 }, () => { const a = r() * 6.283, q = Math.pow(r(), .6) * .62; return [n / 2 + Math.cos(a) * q * n / 2, n / 2 + Math.sin(a) * q * n / 2, n * (.1 + .13 * r())]; }).sort((a, b) => b[2] - a[2]);
    for (const [bx, by, br] of L) for (let y = Math.max(0, Math.floor(by - br)); y < Math.min(n, by + br); y++) for (let x = Math.max(0, Math.floor(bx - br)); x < Math.min(n, bx + br); x++) { const a = (x - bx) / br, b = (y - by) / br, d = a * a + b * b; if (d < 1) lum[y * n + x] = Math.max(d > .8 ? lum[y * n + x] : 0, .56 - a * .24 - b * .34 - d * d * .2); }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let l = lum[y * n + x]; if (l < 0) continue; const X = x / n * 2 - 1, Y = y / n * 2 - 1, d = Math.hypot(X, Y); l += -X * .14 - Y * .2; const a = Math.max(1, Math.min(16, Math.round((1 - Math.pow(d, 3)) * 40))); s.d[y * n + x] = (tone(R, l, x, y) & 0xffffff | a << 24) >>> 0; }
    s.m = 1; s.lv = [s]; let a = s; while (a.h > 9) { const b = spr(a.w >> 1, a.h >> 1); for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) b.d[y * b.w + x] = a.d[y * 2 * a.w + x * 2]; s.lv.push(b); a = b; }
    for (const q of s.lv) spans(q); return s;
  });

  // ---------- buildings, people, animals ----------
  const cabin = (v, snow, prot) => memo('cb' + v + snow + prot, () => {
    const s = spr(150, 112), W1 = ramp(['#4a2820', '#7e4a2c', '#b8783e', '#e8b068'], 8), W2 = ramp(['#241620', '#442a28', '#6a4230'], 6), roofs = [['#4a1a22', '#8c2f2a', '#c8503a', '#f08a58'], ['#1c2c4a', '#2f5078', '#5a88ac', '#a4c8d4'], ['#2a2024', '#54403a', '#8a6c54', '#c0a07c']], RF = ramp(snow ? ['#88a4d8', '#c8dcf4', '#ffffff', '#ffffff'] : prot ? ['#24405c', '#4a7090', '#8cb4c4', '#d8ecec'] : roofs[v % 3], 9);
    for (let y = 56; y < 110; y++) for (let x = 10; x < 128; x++) { const side = x > 84, j = (y - 56) % 7; if (side) dab(s, x, y, W2, .75 - j / 7 * .6 - (y < 62 ? .3 : 0)); else dab(s, x, y, W1, (j < 1 ? .95 : j > 5 ? .08 : .68 - j * .06) - (y < 63 ? .35 : 0) + ((x * 13 + y * 7) % 17 < 2 ? -.12 : 0)); }
    for (let y = 56; y < 110; y += 7) { box(s, 7, y + 1, 4, 5, W1[6]); box(s, 83, y + 1, 4, 5, W1[4]); }
    for (let y = 16; y < 62; y++) { const q = (y - 16) / 46, x0 = 28 - q * 25, x1 = 104 - q * 12; for (let x = Math.floor(x0); x < x1; x++) { const c = Math.floor((y - 16) / 5), j = (y - 16) % 5; dab(s, x, y, RF, snow ? .85 - q * .25 + Math.sin(x * .2 + y) * .05 : (j === 4 ? .2 : .72 - q * .25) + ((x + c * 5) % 9 === 0 ? -.2 : 0)); } for (let x = Math.floor(x1); x < x1 + q * 46; x++) if (y < 60) dab(s, x, y, W2, .42 - (x - x1) / 60 + (x % 6 === 0 ? -.2 : 0)); }
    line(s, 104, 16, 141, 62, 5, 5, u => RF[u < .5 ? 6 : 2]); for (let x = 3; x < 92; x++) { dot(s, x, 62, RF[1]); dot(s, x, 63, 0xff1c1218); } for (let x = 28; x < 105; x++) dot(s, x, 16, RF[8]);
    box(s, 68, 2, 12, 26, col('#6c6468')); box(s, 68, 2, 4, 26, col('#9c9490')); box(s, 66, 1, 16, 4, col(snow ? '#ffffff' : '#4c464e')); for (let y = 6; y < 26; y += 5) box(s, 69 + y % 2 * 4, y, 5, 1, col('#4c464e'));
    const win = (x, y, w, h) => { box(s, x - 2, y - 2, w + 4, h + 4, col('#3a2024')); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(s, x + i, y + j, (col(i + j < w * .7 ? '#fff4c0' : j > h * .6 ? '#e08a34' : '#ffcc58') & 0xffffff | 0xfe000000) >>> 0); box(s, x + w / 2 - 1, y, 2, h, col('#5e3424')); box(s, x, y + h / 2, w, 1, col('#5e3424')); };
    win(18, 72, 17, 15); win(98, 74, 13, 13); box(s, 48, 70, 21, 40, col('#2c1a20')); for (let x = 50; x < 67; x++) for (let y = 72; y < 110; y++) dot(s, x, y, col(x % 4 === 0 ? '#38201e' : x < 58 ? '#6a4028' : '#54321f')); box(s, 63, 91, 2, 2, col('#ffd868'));
    if (snow) { box(s, 14, 89, 25, 3, 0xffffffff); for (let i = 0; i < 9; i++) box(s, 6 + i * 10, 63, 2, 3 + i * 7 % 6, col('#d4e8ff')); }
    return Object.assign(finish(s, 7.4), { firm: 1 });
  });
  const lookout = snow => memo('lk' + snow, () => {
    const s = spr(96, 330), L = ramp(['#4c2c24', '#8a5636', '#c88c54', '#f0c080'], 8), D = ramp(['#241822', '#4a3028', '#74482e'], 6);
    for (let y = 72; y < 330; y++) { const q = (y - 72) / 258; for (const [a, b, R] of [[30, 25, D], [66, 71, D]]) box(s, a + (b - a) * q, y, 4, 1, R[y % 9 ? 3 : 1]); }
    for (let k = 0; k < 5; k++) { const y0 = 74 + k * 51, y1 = y0 + 51, q0 = k / 5, q1 = (k + 1) / 5, a0 = 20 - 15 * q0, a1 = 20 - 15 * q1; line(s, a0, y0, 96 - a1, y1, 4, 4, u => D[u < .5 ? 5 : 2]); line(s, 96 - a0, y0, a1, y1, 4, 4, u => L[u < .5 ? 5 : 2]); box(s, a0, y0, 96 - 2 * a0, 4, L[5]); box(s, a0, y0 + 3, 96 - 2 * a0, 2, L[1]); }
    for (let y = 72; y < 330; y++) { const q = (y - 72) / 258; for (let i = 0; i < 6; i++) { dot(s, 18 - 15 * q + i, y, L[Math.max(0, 7 - i)]); dot(s, 73 + 15 * q + i, y, L[Math.max(0, 4 - i)]); } }
    for (let y = 76; y < 330; y += 4) box(s, 44, y, 9, 1, L[6]); box(s, 43, 72, 1, 258, L[3]); box(s, 53, 72, 1, 258, L[2]);
    box(s, 4, 66, 88, 6, L[3]); box(s, 4, 66, 88, 2, L[6]); for (let x = 5; x < 92; x += 8) box(s, x, 52, 2, 14, L[5]); box(s, 4, 51, 88, 2, L[7]);
    box(s, 15, 24, 66, 42, L[4]); for (let x = 15; x < 81; x += 5) box(s, x, 24, 1, 42, L[2]); box(s, 64, 24, 17, 42, D[4]);
    for (const x of [19, 34, 49, 67]) { box(s, x, 31, 12, 16, col('#2a1c24')); for (let j = 0; j < 14; j++) for (let i = 0; i < 10; i++) dot(s, x + 1 + i, 32 + j, (col(i + j < 8 ? '#fff6d0' : j < 8 ? '#a8dcd4' : '#4c94a4') & 0xffffff | 0xfe000000) >>> 0); }
    const R = ramp(snow ? ['#98b0dc', '#e4eefc', '#ffffff'] : ['#4a1a22', '#a0342c', '#dc5c3c', '#ff9c64'], 8); for (let j = 0; j < 17; j++) for (let x = 40 - j * 1.9; x < 57 + j * 1.9; x++) dab(s, x, 8 + j, R, .9 - (x / 96) * .6 - (j % 4 === 3 ? .25 : 0)); box(s, 7, 25, 82, 2, col('#241822')); box(s, 47, 0, 2, 9, col('#50545c'));
    return Object.assign(finish(s, 34), { firm: 1 });
  });
  const mast = lamp => memo('ms' + lamp, () => {
    const s = spr(80, 400), A = ['#e8e8e0', '#a8aeb4', '#6a7480'].map(col), B = ['#f07850', '#c8402c', '#84282a'].map(col), cx = 40;
    for (let k = 0; k < 16; k++) { const y0 = 46 + k * 22, y1 = y0 + 22, C = Math.floor(k / 2) % 2 ? A : B, a = 5 + k * 1.35, b = 5 + (k + 1) * 1.35; line(s, cx - a, y0, cx + b, y1, 2, 2, () => C[2]); line(s, cx + a, y0, cx - b, y1, 2, 2, () => C[1]); box(s, cx - a, y0, a * 2, 2, C[1]); line(s, cx - a, y0, cx - b, y1, 4, 4, u => C[u < .5 ? 0 : 1]); line(s, cx + a, y0, cx + b, y1, 4, 4, u => C[u < .5 ? 1 : 2]); }
    box(s, cx - 15, 40, 30, 5, col('#6a7480')); box(s, cx - 15, 40, 30, 1, col('#d8dcdc')); for (let x = -15; x <= 15; x += 6) box(s, cx + x, 28, 1, 12, A[1]); box(s, cx - 15, 28, 31, 1, A[0]);
    for (let j = -9; j <= 9; j++) { const w = Math.sqrt(81 - j * j) * .75; box(s, cx - 20 - w, 66 + j, w * 2, 1, A[j < 0 ? 0 : 1]); } box(s, cx + 11, 62, 5, 18, A[0]); box(s, cx + 14, 62, 2, 18, A[2]);
    box(s, cx - 1, 6, 3, 34, A[1]); box(s, cx - 1, 6, 1, 34, A[0]); box(s, cx - 2, 0, 5, 7, lamp ? (0xfe000000 | col('#ff6a4a') & 0xffffff) >>> 0 : col('#7a2424')); if (lamp) box(s, cx - 1, 1, 2, 3, (0xfe000000 | col('#ffe0c8') & 0xffffff) >>> 0);
    return Object.assign(finish(s, 46), { firm: 1 });
  });
  const person = (kind, f) => memo('pp' + kind + f, () => {   // kind: ranger or crew; f: 0, 1 walking, 2 at work
    const s = spr(44, 78), C = kind === 'crew' ? ['#9c7414', '#e0b02a', '#ffe06a'] : ['#1f4a34', '#3a7a44', '#78b058'], T = kind === 'crew' ? ['#2c3c34', '#4a6048', '#6c8458'] : ['#4a3a2c', '#7a6242', '#a88c5c'], S1 = col('#f0bc90'), S2 = col('#b87a58'), c = i => col(C[i]), t = i => col(T[i]);
    const leg = (x0, x1) => line(s, x0, 42, x1, 72, 7, 5, u => t(u < .4 ? 2 : u < .75 ? 1 : 0)); const st = f === 1 ? 6 : f === 0 ? 2 : 4; leg(24, 24 + st); box(s, 22 + st, 72, 9, 5, col('#2a1c1c')); leg(19, 19 - st); box(s, 17 - st, 72, 9, 5, col('#3c2824'));
    shape(s, [[15, 20], [28, 20], [31, 32], [29, 45], [14, 45], [12, 32]], (x, y, u) => c(u < .4 ? 2 : u < .72 ? 1 : 0), 3); box(s, 14, 42, 16, 3, col('#3c2824'));
    if (kind === 'ranger') { box(s, 26, 20, 8, 19, col('#7a4a2c')); box(s, 26, 20, 8, 2, col('#b87c48')); box(s, 26, 28, 8, 1, col('#54301f')); }
    if (f === 2) { line(s, 15, 24, 9, 36, 6, 5, u => c(u < .5 ? 2 : 1)); line(s, 9, 36, 3, 42, 4, 3, () => S1); line(s, 13, 22, 1, 70, 2, 2, () => col('#a87c48')); box(s, 0, 64, 7, 8, col('#8c98a0')); } else { line(s, 15, 23, 13 - st, 38, 6, 5, u => c(u < .5 ? 2 : 1)); box(s, 11 - st, 38, 4, 4, S1); }
    box(s, 18, 15, 7, 6, S2); shape(s, [[15, 5], [26, 5], [27, 14], [22, 19], [16, 17]], (x, y, u) => u < .6 ? S1 : S2, 3); box(s, 16, 11, 2, 2, col('#2a1c24')); box(s, 25, 8, 3, 9, col('#5a3424'));
    if (kind === 'crew') { box(s, 14, 1, 14, 6, col('#d83c2c')); box(s, 15, 0, 9, 2, col('#ff8060')); box(s, 11, 6, 18, 2, col('#8c2424')); } else { box(s, 15, 0, 13, 6, col('#8c6a40')); box(s, 15, 0, 5, 5, col('#c09c60')); box(s, 9, 6, 24, 2, col('#5c4228')); }
    return finish(s, 1.85);
  });
  const moose = (f, antler) => memo('mo' + f + antler, () => {   // side view, facing left; f: 0, 1 walking, 2 head down
    const s = spr(150, 128), F = ramp(['#1a1018', '#38211e', '#5e3a28', '#8a5c3a', '#c08c58'], 10), Lg = ramp(['#4a3a38', '#8c7462', '#c0a88c'], 6), fur = (b = 0) => (x, y, u, v) => tone(F, .74 - v * .55 - u * .1 + b + ((x * 5 + y * 11 + (x * y >> 2)) % 7 - 3) * .025, x, y);
    const leg = (x, d, far) => { const k = x + d * .4; shape(s, [[x - 6, 68], [x + 6, 68], [k + 4, 96], [x + d + 3, 122], [x + d - 3, 122], [k - 3, 96]], (px, py, u, v) => v < .42 ? tone(F, (far ? .18 : .42) - v * .2, px, py) : tone(Lg, (far ? .2 : .8) - u * .5, px, py), 3); box(s, x + d - 5, 121, 9, 6, col('#120c12')); };
    const a = f === 1 ? 10 : f === 0 ? -8 : 0; leg(66, -a, 1); leg(126, a, 1);
    shape(s, [[56, 40], [66, 22], [80, 24], [104, 30], [128, 34], [138, 44], [138, 66], [128, 76], [100, 74], [74, 80], [58, 68]], fur()); leg(58, a); leg(130, -a * .8);
    const X = f === 2 ? -4 : 0, Y = f === 2 ? 44 : 0;
    shape(s, f === 2 ? [[56, 36], [70, 34], [68, 62], [46, 78], [36, 72], [48, 54]] : [[58, 26], [72, 30], [68, 62], [54, 58], [42, 38], [46, 24]], fur(-.04));
    shape(s, [[48, 18], [54, 28], [46, 38], [30, 48], [22, 56], [12, 56], [9, 48], [18, 36], [32, 20]].map(([x, y]) => [x + X, y + Y]), fur(.04)); shape(s, [[44, 38], [50, 38], [48, 56], [43, 50]].map(([x, y]) => [x + X, y + Y]), fur(-.2), 3);
    box(s, 12 + X, 49 + Y, 3, 2, col('#120c12')); box(s, 33 + X, 27 + Y, 3, 3, col('#120c12')); dot(s, 33 + X, 27 + Y, 0xffffffff); shape(s, [[48, 20], [62, 10], [66, 14], [54, 26]].map(([x, y]) => [x + X, y + Y]), fur(-.12), 3);
    if (antler) { const A = ramp(antler === 2 ? ['#5c4034', '#94704c', '#c09868'] : ['#7a5a3c', '#c8a068', '#f4dca0'], 7); shape(s, [[44, 20], [50, 10], [66, 8], [82, -2 + 6], [80, 14], [62, 20]].map(([x, y]) => [x + X, y + Y]), (x, y, u, v) => tone(A, .85 - v * .5, x, y), 3); for (let i = 0; i < 5; i++) line(s, 54 + i * 6 + X, 9 + Y - i * .5, 50 + i * 8 + X, Math.max(0, 0 + Y), 3, 1, () => A[5]); shape(s, [[40, 20], [34, 10], [24, 6], [28, 14]].map(([x, y]) => [x + X, y + Y]), (x, y) => A[3], 3); }
    return finish(s, 2.3);
  });
  const loon = f => memo('lo' + f, () => {   // on the water, facing left
    const s = spr(78, 40), K = col('#10141c'), W = 0xfff0f4f4, G = col('#283440');
    shape(s, [[16, 30], [24, 23], [44, 21], [64, 25], [75, 30], [62, 39], [24, 39]], (x, y, u, v) => v > .62 ? (v > .85 ? col('#8ca4b0') : W) : (Math.floor(x / 3) + Math.floor(y / 2)) % 3 === 0 && u > .14 ? W : v < .2 ? G : K);
    shape(s, [[17, 32], [15, 18], [10, 12], [12, 4], [20, 2], [27, 7], [26, 18], [30, 30]], (x, y, u, v) => u < .3 ? col('#2c4848') : K); for (let x = 16; x < 27; x++) if (x % 2) box(s, x, 17, 1, 5, W); shape(s, [[13, 6], [0, 11], [1, 13], [13, 11]], (x, y, u, v) => col(v < .4 ? '#6c7884' : '#1c242c'), 0); box(s, 14, 6, 3, 3, col('#e03424')); dot(s, 14, 6, 0xffc8d8ff);
    return finish(s, .5);
  });
  const goose = f => memo('go' + f, () => {   // seen from behind and a little to the side; f: wing position 0..3
    const s = spr(120, 76), B = ramp(['#2a2028', '#5a463e', '#94785e', '#c8ac88'], 8), K = col('#17141c'), up = [-30, -8, 20, 0][f], cx = 60, cy = 42;
    for (const e of [-1, 1]) { shape(s, [[cx + e * 6, cy - 4], [cx + e * 26, cy - 6 + up * .45], [cx + e * 56, cy + up], [cx + e * 46, cy + 6 + up * .8], [cx + e * 24, cy + 7 + up * .4], [cx + e * 6, cy + 7]], (x, y, u, v) => { const q = Math.abs(x - cx) / 56; return q > .62 ? K : tone(B, .72 - v * .5 + (e < 0 ? .12 : -.1) + (Math.floor(x / 3) % 2 ? -.1 : 0), x, y); }); }
    shape(s, [[cx - 9, cy - 4], [cx, cy - 10], [cx + 9, cy - 4], [cx + 8, cy + 8], [cx, cy + 14], [cx - 8, cy + 8]], (x, y, u, v) => v > .6 ? 0xfff0f4f4 : tone(B, .7 - u * .5, x, y)); box(s, cx - 2, cy - 19, 5, 12, K); box(s, cx - 3, cy - 23, 7, 6, K); box(s, cx - 3, cy - 20, 2, 2, 0xfff0f4f4); box(s, cx - 6, cy + 11, 12, 3, K);
    return finish(s, .95);
  });
  const lodge = snow => memo('ld' + snow, () => {   // a beaver lodge: branches and mud in the water
    const s = spr(140, 76), B = ramp(['#2a1a14', '#5e3e28', '#94683e', '#cca068', '#f0d29c'], 9); shape(s, [[4, 74], [18, 46], [42, 20], [68, 8], [94, 18], [120, 44], [136, 74]], (x, y, u, v) => tone(B, .72 - v * .3 - u * .28 + ((x * 7 + y * 13) % 11 < 4 ? .12 : 0), x, y), 4);
    let q = 77; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, C = ['#e8c890', '#b88a54', '#4a2e1e', '#8a6038'].map(col);
    for (let n = 0; n < 90; n++) { const x = 12 + r() * 104, y = 22 + r() * 50, l = 10 + r() * 22, a = (r() - .5) * 1.4; if (((x - 70) / 62) ** 2 + ((76 - y) / 66) ** 2 > .86) continue; for (let j = 0; j < l; j++) { const X = Math.round(x + Math.cos(a) * j), Y = Math.round(y + Math.sin(a) * j); if (X > 0 && Y > 0 && X < 139 && Y < 75 && ((X - 70) / 66) ** 2 + ((76 - Y) / 70) ** 2 < 1.05) box(s, X, Y, 1, 2, C[n % 4]); } }
    if (snow) shape(s, [[26, 40], [48, 16], [68, 6], [92, 15], [112, 38], [90, 32], [68, 24], [46, 32]], (x, y, u) => col(u > .6 ? '#c4d6e4' : '#f4fafc'), 4); return finish(s, 2.6);
  });
  const beaver = f => memo('bv' + f, () => {   // swimming to the left, only the back and the head above the water
    const s = spr(84, 26), B = ramp(['#2c1a12', '#6a4226', '#9c6a3c', '#caa068'], 7); shape(s, [[26, 24], [34, 13], [50, 9], [66, 14], [76, 24]], (x, y, u, v) => tone(B, .8 - v * .5 + ((x + y * 3) % 5 < 2 ? .1 : 0), x, y)); shape(s, [[6, 22], [8, 12], [16, 6], [26, 8], [32, 18], [28, 24]], (x, y, u, v) => tone(B, .85 - v * .45, x, y));
    box(s, 22, 4, 4, 4, col('#7a4c2c')); box(s, 12, 11, 3, 3, col('#0c0808')); dot(s, 12, 11, 0xffffffff); box(s, 5, 15, 4, 3, col('#1c100c')); if (f) { box(s, 0, 20, 26, 2, col('#c8a064')); box(s, 0, 15, 7, 5, col('#6cae48')); } return finish(s, .5);
  });
  const tent = snow => memo('te' + snow, () => { const s = spr(90, 56), A = ramp(['#a8401c', '#f0843a', '#ffc078'], 7), D = ramp(['#5c2020', '#a84824', '#d87434'], 6); shape(s, [[30, 2], [70, 6], [88, 54], [54, 55]], (x, y, u, v) => tone(D, .75 - v * .5, x, y), 0); shape(s, [[30, 2], [54, 55], [4, 55]], (x, y, u, v) => tone(A, .95 - v * .4 - u * .2, x, y), 0); shape(s, [[31, 16], [42, 55], [20, 55]], () => col('#34161c'), 0); shape(s, [[31, 16], [20, 55], [13, 55]], () => col('#ffd8a0'), 0); return finish(s, 2); });
  const fish = f => memo('fi' + f, () => { const s = spr(44, 18), R = ramp(['#1c4c54', '#3f8c84', '#8cccac', '#ecf8d0'], 7); shape(s, [[1, 9], [10, 3], [24, 3], [34, 8], [24, 14], [10, 14]], (x, y, u, v) => tone(R, .3 + v * .5 + (x % 4 === 0 ? -.2 : 0), x, y)); shape(s, [[32, 8], [42, 2 + f * 2], [39, 9], [42, 15 - f * 2]], (x, y) => R[2], 0); box(s, 6, 6, 2, 2, 0xff101010); dot(s, 6, 6, 0xffffffff); return finish(s, .25); });

  // ---------- a whole stand: the sprites for one kind of tree in one season ----------
  const HT = 300;
  const trees = (kind, k, v) => memo('t' + kind + k + v, () => {
    const wint = k === 'winter';
    if (kind === 'snag') return finish(snag(260, v * 7 + 1, wint), 12);
    if (kind === 'scorch') return finish(spruce(HT, ['#080607', '#1a1112', '#33201a', '#5c3420', '#9c5c2c'], v * 11 + 2), 14);
    if (kind === 'aspen') return finish(wint ? bare(HT, v * 5 + 1, true) : aspen(HT, vary(PAL.aspen[k], [0, 2, 1, k === 'autumn' ? 3 : 0][v % 4]), v * 5 + 1), 14);
    if (kind === 'pine') return finish(pine(HT, vary(PAL.pine[k], v % 3), v * 7 + 3, wint), 16);
    return finish(spruce(HT, vary(PAL.spruce[k], v % 3), v * 13 + 4, wint), 14);
  });
  const NV = { spruce: 6, pine: 5, aspen: 5, snag: 4, scorch: 3 };
  const strips = (kind, k, v) => memo('st' + kind + k + v, () => strip(kind, kind === 'burned' ? [0, 1, 2].map(i => trees('snag', k, i)) : Array.from({ length: 4 }, (_, i) => trees(kind, k, i)), v * 3 + 1, kind === 'burned' ? .5 : 1));

  // ---------- the ranger seen from behind: hat, pack and stick, no face. Eight steps, about 46 pixels a metre ----------
  const ranger = (f, wint) => memo('rb' + f + wint, () => {   // f: 0..7 walking, 8 standing still
    const s = spr(54, 92), a = f / 8 * 6.283, L = f > 7 ? 0 : Math.sin(a), up = f > 7 ? 0 : Math.round(Math.abs(Math.cos(a)) * 1.6), sw = f > 7 ? 0 : Math.round(Math.sin(a) * 1.2), X = 26 + sw, Y = 2 - up + 1;
    const J = ramp(wint ? ['#1c2444', '#34507c', '#6c94b8', '#c8dcec'] : ['#10241c', '#24503a', '#4c8448', '#a8c468'], 10), T = ramp(['#241a1c', '#4c3a30', '#7c6444', '#b89c68'], 9), P = ramp(['#381c18', '#743c26', '#b46c38', '#eca858'], 11), Rl = ramp(['#10343c', '#246870', '#50a098', '#b0dcb8'], 8), Hh = ramp(['#38241c', '#74502f', '#b48848', '#f0cc80'], 10), B = ramp(['#140e10', '#38241e', '#644030'], 5);
    // legs: the one that swings back shows the sole of its boot
    const leg = (x, q, far) => { const lift = Math.max(0, q) * 7, w = 8, y0 = Y + 50, y1 = 82 - lift; for (let y = y0; y < y1; y++) { const k = (y - y0) / (y1 - y0), cx = x + (k > .5 ? q * (k - .5) * 2 : 0), ww = w * (1 - k * .22); for (let i = 0; i < ww; i++) dab(s, cx - ww / 2 + i, y, T, .74 - i / ww * .6 - (far ? .12 : 0) - k * .1 + (Math.abs(k - .52) < .04 ? -.14 : 0)); } for (let y = 0; y < 8; y++) for (let i = 0; i < 8; i++) if (!(y < 1 && (i < 1 || i > 6))) dab(s, x - 4 + i + q, y1 + y - 1, B, q > .3 && y > 4 ? .95 : .62 - i * .06 - (y > 5 ? .4 : 0)); };
    leg(X - 5, L, L > 0); leg(X + 5, -L, L < 0);
    // arms, then the jacket that shows on both sides of the pack
    const arm = (x, q, d) => { for (let j = 0; j < 27; j++) { const k = j / 27, cx = x + d * Math.sin(k * 2.2) * 2.4, y = Y + 21 + j * (1 - Math.max(0, q) * .16); for (let i = 0; i < 7; i++) if (i || k > .12) dab(s, cx - 3 + i, y, J, (d < 0 ? .78 : .5) - i * .06 - k * .12 + (j % 8 === 6 ? -.12 : 0)); } for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) dot(s, x - 1 + i + d * 1.6, Y + 47 + j - Math.max(0, q) * 4, col(i < 2 && d < 0 ? '#e8ac7c' : '#9c6448')); };
    line(s, X + 18, Y + 30, X + 17 + L * 1.5, 88, 2, 2, u => col(u < .5 ? '#c89c5c' : '#6c4828')); arm(X - 13, -L, -1); arm(X + 13, L, 1);
    shape(s, [[X - 13, Y + 19], [X - 6, Y + 15], [X + 6, Y + 15], [X + 13, Y + 19], [X + 12, Y + 38], [X + 9, Y + 53], [X - 9, Y + 53], [X - 12, Y + 38]], (x, y, u, v) => tone(J, .8 - u * .52 - v * .2, x, y), 3); box(s, X - 9, Y + 49, 18, 2, B[2]);
    // the pack with its flap, two pockets, a rolled blanket and a tin cup
    shape(s, [[X - 9, Y + 22], [X + 9, Y + 22], [X + 11, Y + 30], [X + 10, Y + 47], [X - 10, Y + 47], [X - 11, Y + 30]], (x, y, u, v) => tone(P, .8 - u * .46 - v * .3, x, y), 3);
    shape(s, [[X - 10, Y + 21], [X + 10, Y + 21], [X + 10, Y + 31], [X, Y + 34], [X - 10, Y + 31]], (x, y, u, v) => tone(P, v > .82 ? .12 : .98 - u * .44 - v * .18, x, y), 2); for (const q of [-6, 4]) { box(s, X + q, Y + 24, 2, 18, B[1]); box(s, X + q, Y + 33, 2, 2, col('#ffe098')); }
    shape(s, [[X - 8, Y + 38], [X + 7, Y + 38], [X + 7, Y + 46], [X - 8, Y + 46]], (x, y, u, v) => tone(P, v < .14 ? .2 : .66 - u * .4 - v * .16, x, y), 0);
    for (let y = 0; y < 7; y++) for (let i = -13; i <= 13; i++) if (!((y < 1 || y > 5) && Math.abs(i) > 11)) dab(s, X + i, Y + 15 + y, Rl, .88 - y * .1 - (i + 13) * .014 + (i % 5 === 0 ? -.1 : 0)); for (const q of [-7, 6]) box(s, X + q, Y + 15, 2, 7, B[1]); box(s, X + 11, Y + 36, 4, 4, col('#a8b4b0')); box(s, X + 11, Y + 36, 1, 4, col('#f0f4e0'));
    // neck, hair and the wide hat
    box(s, X - 3, Y + 10, 7, 5, col('#6c4030')); box(s, X - 3, Y + 11, 3, 4, col('#c88c64')); shape(s, [[X - 7, Y + 8], [X - 6, Y + 1], [X - 2, Y - 1], [X, Y + 1], [X + 3, Y - 1], [X + 7, Y + 2], [X + 8, Y + 8]], (x, y, u, v) => tone(Hh, .92 - u * .6 - v * .1, x, y), 3); box(s, X - 7, Y + 6, 15, 2, col('#3c2018'));
    for (let y = 0; y < 5; y++) { const w = [11, 15, 16, 14, 9][y]; for (let i = -w; i <= w; i++) dab(s, X + i, Y + 7 + y + (Math.abs(i) > 12 ? -1 : 0), Hh, y < 2 ? .96 - (i + w) / w * .22 : .42 - y * .07 - (i + w) / w * .1); }
    return finish(s, 2);
  });
  // ---------- aircraft as clouds of painted points around a real shape, so they are right from every side ----------
  // each point: x forward, y up, z to the right, its normal, and a ramp of colour
  const model = name => memo('md' + name, () => {
    const P = [], cols = {}, R = c => cols[c] || (cols[c] = Int32Array.from(ramp(c.split(' '), 12))), add = (x, y, z, a, b, c, r) => P.push([x, y, z, a, b, c, R(r)]);
    const tube = (x0, x1, prof, y0, z0, paint, st = .3) => { for (let x = x0; x <= x1; x += st) { const q = (x - x0) / (x1 - x0), [r, up = 0, sy = 1] = prof(q), n = Math.max(6, Math.ceil(r * 6.283 / st)); for (let i = 0; i < n; i++) { const a = i / n * 6.283, c = Math.cos(a), s = Math.sin(a), k = paint(q, s, c); add(x, y0 + up + s * r * sy, z0 + c * r, q > .88 ? .7 : q < .12 ? -.5 : 0, s, c, k); } } };
    const slab = (x0, x1, y, z0, z1, paint, sweep = 0, st = .3) => { for (let z = z0; z <= z1; z += st) for (let x = x0; x <= x1; x += st) { const e = Math.abs(z) / Math.max(1, Math.abs(z1)), X = x - e * sweep; for (const s of [1, -1]) add(X, y + s * .16, z, x > x1 - st ? .8 : 0, s, 0, paint(z, x, s)); } };
    const fin = (x0, x1, y0, y1, lean, paint, st = .26) => { for (let y = y0; y <= y1; y += st) for (let x = x0; x <= x1; x += st) { const X = x - (y - y0) * lean; if (X > x1) continue; for (const s of [1, -1]) add(X, y, s * .13, x > x1 - st ? .7 : 0, .1, s, paint(y)); } };
    const Y = '#7c4a08 #d08c10 #ffc820 #fff08c', D = '#4c0c14 #a81e1c #e8402c #ff9068', W = '#4c586c #a0acb4 #e8e8dc #ffffff', G = '#0c1c30 #1c4860 #5ca8bc #e4fcf4', K = '#080a10 #20242c #4c525a';
    if (name === 'scooper' || name === 'tanker') {
      const t = name === 'tanker', A = t ? W : Y, L = t ? 12.5 : 10;
      tube(-L, L, q => [q > .82 ? 1.5 * Math.sqrt(Math.max(.04, 1 - ((q - .82) / .18) ** 2)) : q < .45 ? .35 + 1.15 * Math.pow(q / .45, .7) : 1.5, q < .45 ? (1 - q / .45) * 1.1 : 0, 1.08], 0, 0, (q, s, c) => q > .78 && q < .9 && s > .38 ? G : s < -.35 ? D : !t && s < -.1 && s > -.3 ? W : q < .1 && t ? D : A);
      if (!t) tube(-3, 8, q => [.8 * Math.min(1, (1 - q) * 5 + .2), -1.1, .7], 0, 0, () => D);   // the keel of the flying boat
      slab(-.6, 3, 1.75, -14.3, 14.3, (z, x, s) => Math.abs(z) > 11.6 ? D : s < 0 && Math.abs(z) < 3 ? W : A, t ? 1.6 : 0); for (const z of [-4, 4]) { tube(-1.4, 5.4, q => [.78 * Math.min(1, q * 3 + .3, (1 - q) * 5 + .45)], 1.6, z, (q, s) => q > .9 ? K : s < -.3 ? D : A, .28); }
      if (!t) for (const z of [-11.8, 11.8]) { tube(-.4, 3.4, q => [.45 * Math.sqrt(Math.max(.05, 1 - (q * 2 - 1) ** 2))], -.3, z, () => W, .26); for (let y = 0; y < 1.8; y += .25) add(1.4, y, z, 0, 0, 1, R ? D : D); }
      fin(-L - .2, -L + 3.6, 1, 6, .42, y => y > 4.7 ? A : D); slab(-L - .4, -L + 1.8, t ? 5.8 : 3.4, -5, 5, (z, x, s) => Math.abs(z) > 4 ? D : A);
      P.props = [[5.6, 1.6, -4, 2], [5.6, 1.6, 4, 2]];
    } else if (name === 'heli') {
      tube(-2.6, 3.4, q => [1.35 * Math.pow(Math.max(.02, 1 - Math.abs(q * 2 - 1) ** 2.6), .5), 0, 1.02], 0, 0, (q, s) => q > .66 && s > -.2 ? G : s < -.62 ? K : s < -.3 ? W : D, .24); tube(-9, -2, q => [.2 + .4 * q, .5 - q * .2], .1, 0, (q, s) => q < .16 ? W : D, .26); fin(-9.8, -8.2, .2, 2.6, .4, () => D, .22); slab(-7.2, -6.2, .5, -1.4, 1.4, () => W, 0, .24);
      tube(-1.6, 1, q => [.5], 1.5, 0, () => D, .26); for (let y = 1.4; y < 2.5; y += .2) add(0, y, 0, 0, 0, 1, K); for (const z of [-1.2, 1.2]) { for (let x = -2; x < 2.6; x += .22) add(x, -2, z, 0, 1, 0, K); for (const x of [-1, 1.2]) for (let y = -2; y < -1; y += .22) add(x, y, z * .95, 0, 0, 1, K); }
      P.rotor = [0, 2.5, 6.6];
    } else { tube(0, 1.3, () => [0], 0, 0, () => D); for (let y = 0; y < 1.5; y += .16) { const r = .55 + y * .3; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; add(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), y > 1.3 ? K : '#8c3408 #e87818 #ffb448'); } } }
    const n = P.length, o = { n, p: new Float32Array(n * 6), c: P.map(q => q[6]), props: P.props, rotor: P.rotor }; P.forEach((q, i) => o.p.set(q.slice(0, 6), i * 6)); return o;
  });
  // ---------- the thunderstorm that a very strong fire makes: a boiling column that spreads into an anvil ----------
  const pyro = () => memo('pyro', () => {
    const w = 380, h = 300, s = spr(w, h), r = srand(41), lum = new Float32Array(w * h).fill(-1), B = [], R = ramp(['#17131f', '#2c2434', '#4c3e4c', '#7c6464', '#b8927c', '#f0c898', '#fff2cc'], 15), hot = ramp(['#3a141a', '#8c2c20', '#e06428', '#ffc060'], 8);
    for (let i = 0; i < 210; i++) { const y = r(), half = y < .16 ? .34 - y * .3 : y < .62 ? .27 + (y - .16) * .24 : .38 + (y - .62) * .3, x = (r() * 2 - 1) * half * .82, q = .1 + .06 * Math.sin(y * 9); B.push([w * (.5 + x + y * .04), h * (1 - y * .84) - 6, h * (.045 + .075 * r()) * (y > .6 ? 1.25 : 1), Math.abs(x) / half]); }
    B.sort((a, b) => b[3] - a[3] + (a[1] - b[1]) * .002);
    for (const [bx, by, br, e] of B) for (let y = Math.max(0, Math.floor(by - br)); y < Math.min(h, by + br); y++) for (let x = Math.max(0, Math.floor(bx - br)); x < Math.min(w, bx + br); x++) { const a = (x - bx) / br, b = (y - by) / br, n = ((Math.sin(x * .7 + bx) + Math.sin(y * .9 + x * .4 + by)) * .06), d = a * a + b * b + n; if (d < 1) lum[y * w + x] = .52 - a * .27 - b * .4 - d * .16 - (bx / w - .5) * .3; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let l = lum[y * w + x]; if (l < 0 && l !== -1) l = .02; if (l === -1) continue; const low = Math.max(0, (y / h - .72) / .28); l = l * (1 - low * .55) + (1 - y / h) * .22 - .02; let c = tone(R, l, x, y); if (low > .1) c = mixC(c, tone(hot, l * 1.1 + .2, x, y), Math.floor(low * .85 * 6 + B4[(y & 3) * 4 + (x & 3)] / 16) / 6); s.d[y * w + x] = c; }
    return finish(s, 100);
  });
  // small things on the forest floor: needles, tufts, pebbles, twigs and roots, each a few pixels in size
  const litter = (k, i) => memo('lt' + k + i, () => {
    const r = srand(i * 31 + 5), wint = k === 'winter', aut = k === 'autumn', G = wint ? ramp(['#7c90bc', '#b8c8e4', '#ffffff'], 6) : GRASS[k] || GRASS.summer, g = Array.isArray(G) ? ramp(G, 8) : G;
    if (i < 6) { const s = spr(26, 17); for (let b = 0; b < 13; b++) { const x0 = 9 + r() * 8, h = 6 + r() * 10, le = (x0 - 13) * .5 + (r() - .5) * 7, v = .3 + r() * .6; for (let j = 0; j < h; j++) { const q = j / h; dab(s, x0 + le * q * q, 16 - j, g, v * (.55 + q * .6)); } } return finish(s, .26); }
    if (i < 9) { const n = 14 + i * 3, h = 8 + i % 3 * 2, s = spr(n, h), S2 = ramp(wint ? ['#54648c', '#a0b0cc', '#ffffff'] : ['#28282c', '#5c5c58', '#98948a', '#d8d0b4'], 9), pts = Array.from({ length: 9 }, (_, j) => { const a = Math.PI + j / 8 * Math.PI, q = .8 + r() * .2; return [n / 2 + Math.cos(a) * n * .48 * q, h - 1 + Math.sin(a) * (h - 1) * q]; }); shape(s, pts, (x, y, u, v) => tone(S2, .95 - u * .4 - v * .5 + (r() - .5) * .12, x, y), 2); return finish(s, .1 + i % 3 * .05); }
    if (i < 12) { const s = spr(34, 9), T = ramp(wint ? ['#46506c', '#98a4bc', '#e8f0fc'] : ['#2c1c18', '#64422c', '#a87c50'], 7), a = r() * 3; for (let x = 2; x < 32; x++) { const y = 6 - Math.sin(x * .13 + a) * 2; dab(s, x, y, T, .85); dab(s, x, y + 1, T, .3); if (x === 12 || x === 21) for (let j = 1; j < 5; j++) dab(s, x + j, y - j * .8, T, .7); } return finish(s, .16); }
    { const s = spr(20, 9), L = ramp(aut ? ['#7c2c1c', '#d86c24', '#ffd058'] : wint ? ['#8ca0c8', '#ffffff'] : ['#1c4030', '#4c8444', '#b8d468'], 7); for (let b = 0; b < 9; b++) { const x = 2 + r() * 15, y = 3 + r() * 5, v = .3 + r() * .7; dab(s, x, y, L, v); dab(s, x + 1, y, L, v - .1); dab(s, x + 1, y - 1, L, v + .1); if (b % 2) dab(s, x + 2, y, L, v - .3); } return finish(s, .13); }
  });
  function toCanvas(s) { const [c, x] = ART.mk(s.w, s.h), img = x.createImageData(s.w, s.h), d = new Uint32Array(img.data.buffer); for (let i = 0; i < d.length; i++) if (s.d[i]) d[i] = (s.d[i] | 0xff000000) >>> 0; x.putImageData(img, 0, 0); return c; }
  return { col, mixC, ramp, spr, dot, dab, box, shape, line, tone, finish, trees, strips, NV, under, flames, smoke, cabin, lookout, mast, person, moose, loon, goose, tent, lodge, beaver, fish, ranger, model, pyro, litter, toCanvas, LEAF, GRASS, B4 };
})();
