// ---------- Boreal Fire Seasons: the painter behind the card pictures ----------
// Paints straight into a small pixel buffer (128x80): skies with lit clouds, hazy ranges, spruce with drooping boughs, water that mirrors
// what stands above it, billowing smoke, fire with a hot core, people built from shaded limbs. Same light as on the map and the start
// screen: gold where the light falls, deep teal in the shade, tones mixed with ordered dithering. cardart.js composes the scenes with it.

const PAINT = (() => {
  const W = 128, H = 80, B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  let D = new Uint8ClampedArray(W * H * 4), LX = -.66, LY = -.75, L = null, mask = null, calm = false, still = new Uint8Array(W * H);

  // ---------- colour ----------
  const memo = new Map();
  function c3(h) { if (typeof h !== 'string') return h; let c = memo.get(h); if (!c) { const n = parseInt(h.slice(1), 16); memo.set(h, c = [n >> 16, (n >> 8) & 255, n & 255]); } return c; }
  function mix(a, b, q) { a = c3(a); b = c3(b); return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q]; }
  const mixAll = (p, c, q) => p.map((v, i) => mix(v, c, typeof q === 'function' ? q(i) : q));
  const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v, sm = q => q * q * (3 - 2 * q), bay = (x, y) => (B4[(y & 3) * 4 + (x & 3)] + .5) / 16;
  const rnd = s => { let v = ((s * 2654435761) >>> 0) || 1; const f = () => { v ^= v << 13; v ^= v >>> 17; v ^= v << 5; return ((v >>> 0) % 100000) / 100000; }; f(); f(); return f; };
  const grid = (() => { const r = rnd(97); return Float32Array.from({ length: 4096 }, () => r()); })();
  function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = sm(x - ix), fy = sm(y - iy), a = ix & 63, b = (iy & 63) * 64, a1 = (ix + 1) & 63, b1 = ((iy + 1) & 63) * 64;
    return (grid[a + b] * (1 - fx) + grid[a1 + b] * fx) * (1 - fy) + (grid[a + b1] * (1 - fx) + grid[a1 + b1] * fx) * fy;
  }
  const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 7, y * 2.1 + 3) * .3 + noise(x * 4.3 + 1, y * 4.3 + 9) * .15;

  // ---------- pixels ----------
  function set(x, y, c, a = 1) {
    x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; c = c3(c); const o = (y * W + x) * 4; if (mask) mask[o >> 2] = 1;
    if (a >= 1) { D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; } else { D[o] += (c[0] - D[o]) * a; D[o + 1] += (c[1] - D[o + 1]) * a; D[o + 2] += (c[2] - D[o + 2]) * a; }
  }
  const get = (x, y) => { const o = (Math.max(0, Math.min(H - 1, Math.round(y))) * W + Math.max(0, Math.min(W - 1, Math.round(x)))) * 4; return [D[o], D[o + 1], D[o + 2]]; };
  function rect(x, y, w, h, c, a = 1) { x = Math.round(x); y = Math.round(y); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c, a); }
  function line(x0, y0, x1, y1, c, w = 1, a = 1) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); for (let k = 0; k < w; k++) Math.abs(x1 - x0) > Math.abs(y1 - y0) ? set(x, y + k, c, a) : set(x + k, y, c, a); } }
  const tone = (p, v, x, y, k = .8) => p[Math.max(0, Math.min(p.length - 1, Math.floor(v * p.length + (bay(x, y) - .5) * (calm ? k * .3 : k))))];   // calm: hardly any dithering, so the tones lie in larger clusters
  // a filled polygon; col(x, y, u, v) gives the colour, u and v run 0..1 over its box
  function poly(pts, col) {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) {
      let inn = false; const X = x + .01, Y = y + .01; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, ay] = pts[i], [bx, by] = pts[j]; if ((ay > Y) !== (by > Y) && X < (bx - ax) * (Y - ay) / (by - ay) + ax) inn = !inn; }
      if (inn) { const c = typeof col === 'function' ? col(x, y, (x - x0) / Math.max(1, x1 - x0), (y - y0) / Math.max(1, y1 - y0)) : col; if (c) set(x, y, c); }
    }
  }
  // a rounded body lying along x: pts = [x, top, bottom], shaded from its lit back to its dark belly; over(x, v) may give another ramp
  function hull(ox, oy, pts, ramp, over, dir = 1) {
    for (let i = 0; i < pts.length - 1; i++) for (let x = pts[i][0]; x < pts[i + 1][0]; x++) {
      const q = (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0]), t = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * q, b = pts[i][2] + (pts[i + 1][2] - pts[i][2]) * q;
      for (let y = Math.round(t); y <= Math.round(b); y++) { const v = (y - t + .5) / (b - t + 1), rr = over && over(x, v, y) || ramp; if (rr.length === 3 && typeof rr[0] === 'number') set(ox + x * dir, oy + y, rr); else set(ox + x * dir, oy + y, rr[Math.max(0, Math.min(rr.length - 1, Math.floor((1 - Math.pow(v, .85)) * rr.length)))]); }
    }
  }
  // a limb or a ball: a thick rounded stroke, each pixel lit by where it lies on the round
  function limb(x0, y0, r0, x1, y1, r1, ramp, bias = 0, dith = 0) {
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-6, R = Math.max(r0, r1) + 1;
    for (let y = Math.floor(Math.min(y0, y1) - R); y <= Math.max(y0, y1) + R; y++) for (let x = Math.floor(Math.min(x0, x1) - R); x <= Math.max(x0, x1) + R; x++) {
      const t = clamp(((x - x0) * dx + (y - y0) * dy) / l2), cx = x0 + dx * t, cy = y0 + dy * t, r = r0 + (r1 - r0) * t, ex = x - cx, ey = y - cy, d = Math.hypot(ex, ey); if (d > r + .15) continue;
      if (typeof ramp[0] === 'number') { set(x, y, ramp, bias || 1); continue; }
      const v = .52 + (ex * LX + ey * LY) / (r + .4) * .5 + bias + (dith ? (bay(x, y) - .5) * dith : 0); set(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length)))]);
    }
  }
  const ball = (x, y, r, ramp, bias, dith) => limb(x, y, r, x, y, r, ramp, bias, dith);

  // ---------- light in the air ----------
  function glow(cx, cy, rx, ry, col, k = 1) {   // light added in dithered rings
    col = c3(col); for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(H, cy + ry); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(W, cx + rx); x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry); if (d >= 1) continue; const a = Math.floor(Math.pow(1 - d, 1.4) * 14 + bay(x, y)) / 14 * k, o = (y * W + x) * 4;
      for (let j = 0; j < 3; j++) D[o + j] += (255 - D[o + j]) * col[j] / 255 * a;
    }
  }
  function beams(list, col, k, slant = .6, y1 = 74) {   // slanting shafts of light: [x at the top, width]
    col = c3(col); for (const [bx, w] of list) for (let y = 0; y < y1; y++) for (let x = Math.floor(bx + y * slant); x < bx + y * slant + w * (1 + y / 90); x++) {
      if (x < 0 || x >= W) continue; const u = (x - bx - y * slant) / (w * (1 + y / 90)), a = Math.floor(Math.pow(1 - y / y1, .9) * Math.min(1, Math.min(u, 1 - u) * 5) * 14 + bay(x, y)) / 14 * k, o = (y * W + x) * 4; for (let j = 0; j < 3; j++) D[o + j] += (255 - D[o + j]) * col[j] / 255 * a;
    }
  }
  function mist(y0, y1, col, k, seed = 3) {   // banks of haze over the ground
    col = c3(col); for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) for (let x = 0; x < W; x++) { const q = Math.sin((y - y0) / (y1 - y0) * Math.PI) * (.35 + noise(x * .035 + seed, y * .13 + seed)) * k; set(x, y, col, Math.floor(clamp(q) * 12 + bay(x, y)) / 12 * .9); }
  }

  // ---------- sky ----------
  function sky(yH, sun, halo = 46, k = .8) {
    const s = L.sky.map(c3), hc = c3(L.sun[1]);
    for (let y = 0; y < yH + 2 && y < H; y++) for (let x = 0; x < W; x++) {
      const f = Math.pow(y / yH, 1.05) * (s.length - 1), a = Math.max(0, Math.min(s.length - 2, Math.floor(f))), d = bay(x, y); let c = s[a], p = f - a; c = mix(c, s[a + 1], Math.floor(p * 6 + d) / 6);
      if (sun) { const q = 1 - Math.hypot(x - sun[0], (y - sun[1]) * 1.15) / halo; if (q > 0) c = mix(c, hc, Math.floor(Math.pow(q, 1.7) * 12 + d) / 12 * k); }
      set(x, y, c);
    }
    if (L.stars) { const r = rnd(12); for (let i = 0; i < 90 * L.stars; i++) { const y = r() * r() * yH * .95, x = r() * W; set(x, y, i % 6 ? mix(L.sky[1], '#c8d8ff', .5) : '#ffffff'); if (i % 23 === 0) { const c = mix(L.sky[1], '#c8d8ff', .45); set(x - 1, y, c); set(x + 1, y, c); set(x, y - 1, c); set(x, y + 1, c); } } }
  }
  function disc(x, y, r, c) { for (let j = Math.ceil(-r); j <= r; j++) for (let i = Math.ceil(-r); i <= r; i++) if (i * i + j * j <= r * r + .4) set(x + i, y + j, c); }
  function moon(x, y, r) { disc(x, y, r, L.sun[0]); const c = mix(L.sun[0], L.sky[2], .28); for (const [a, b, q] of [[-.35, -.25, .28], [.3, .3, .24], [.2, -.45, .14], [-.2, .45, .16]]) disc(x + a * r, y + b * r, q * r, c); }
  const lum = new Float32Array(W * H);
  // heaps of round billows: every pixel is lit by the billow it belongs to
  function stampAll(blobs, soft = .5) {
    lum.fill(-1);
    for (const [bx, by, R, bias = 0] of blobs) for (let y = Math.max(0, Math.floor(by - R)); y <= by + R && y < H; y++) for (let x = Math.max(0, Math.floor(bx - R)); x <= bx + R && x < W; x++) {
      const a = (x - bx) / R, e = (y - by) / R, d = a * a + e * e + (noise(x * .5 + 9, y * .5) - .5) * soft; if (d < 1) lum[y * W + x] = Math.max(0, .5 + (a * LX * .75 + e * LY) * .46 - d * .1 + bias);
    }
  }
  function cloud(x0, base, w, h, seed, cols = L.cloud) {
    const q = rnd(seed), bl = []; for (let n = 0; n < 40; n++) { const a = q(), top = Math.pow(Math.sin(a * Math.PI), .8) * (.5 + .5 * noise(a * 5 + seed, 2)), R = Math.max(1.6, h * (.1 + .15 * q()) * (.55 + top * .7)), y = base - R * .6 - q() * Math.max(0, h * top - R * 1.6); bl.push([x0 + R + a * (w - 2 * R), y, R, 0]); }
    bl.sort((a, b) => a[1] - b[1]); stampAll(bl);
    for (let y = Math.max(0, Math.floor(base - h - 4)); y < Math.min(H, base); y++) for (let x = 0; x < W; x++) { let l = lum[y * W + x]; if (l < 0) continue; l -= Math.pow(clamp((y - base + h) / h), 3) * .42; set(x, y, tone(cols, l * 1.02, x, y, .7)); }
  }
  function streaks(n, y0, y1, cols, seed) { const r = rnd(seed); for (let i = 0; i < n; i++) { const y = Math.round(y0 + r() * (y1 - y0)), x = r() * W, w = 10 + r() * 34; for (let k = 0; k < w; k++) { const q = Math.sin(k / w * Math.PI), X = x + k - w / 2; if (q > bay(Math.round(X), y) * .9) set(X, y, cols[1]); if (q > .55 + bay(Math.round(X), y) * .4) set(X, y - 1, cols[2] || cols[1]); if (q > .8) set(X, y + 1, cols[0]); } } }
  // a leaning column of smoke, from a thin foot to wide billows; warm = how much fire light climbs into it from below
  function smoke(x0, y0, x1, y1, r0, r1, seed, o = {}) {
    const cols = (o.cols || L.smoke).map(c3), r = rnd(seed), n = Math.round((o.n || 46) * 1.9), bl = [];
    for (let i = 0; i < n; i++) { const t = Math.pow(i / (n - 1), .85), R = r0 + (r1 - r0) * t, X = x0 + (x1 - x0) * Math.pow(t, o.bend || 1.3), Y = y0 + (y1 - y0) * t; bl.push([X + (r() - .5) * R * 2.1, Y + (r() - .5) * R * .7, Math.max(1, R * (.26 + r() * .42)), (r() - .5) * .3]); }
    bl.reverse(); stampAll(bl, .5); const warm = c3(o.glow || '#e8641e'), a0 = o.a || 1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const l = lum[y * W + x]; if (l < 0) continue; let c = tone(cols, .5 + (l - .52) * 1.25, x, y, .4); const t = clamp((y - Math.min(y0, y1)) / Math.abs(y1 - y0 || 1)), g = (o.warm || 0) * Math.pow(t, 2) * (1.2 - l); if (g > 0) c = mix(c, warm, Math.floor(clamp(g) * 9 + bay(x, y)) / 9 * .85); set(x, y, c, a0 < 1 ? a0 * (.8 + bay(x, y) * .4) : 1); }
  }

  // ---------- land ----------
  function range(base, amp, cols, seed, freq, snow = 0, low = .5) {   // ridges with slanting faces, in the light or in the shade
    cols = cols.map(c3); const top = X => base - amp * (.12 + .5 * noise(X * freq + seed, seed) + .3 * (1 - Math.abs(noise(X * freq * 2.3 + seed, seed + 4) * 2 - 1)) + .2 * fbm(X * freq * 5, seed));
    for (let x = 0; x < W; x++) { const t = top(x), sl = Math.max(-1, Math.min(1, (top(x + 5) - top(x - 5)) / 5)) * -Math.sign(LX || -1); for (let y = Math.max(0, Math.round(t)); y < base + 3 && y < H; y++) {
      const dep = (y - t) / amp, g1 = noise((x + (y - t) * .7) * freq * 7 + seed, y * .05), g2 = noise((x - (y - t) * .7) * freq * 7 + seed + 20, y * .05), v = fbm(x * freq * 6, y * .1) * .3 + (g1 * (.5 + sl * .5) + g2 * (.5 - sl * .5)) * .7, d = (bay(x, y) - .5) * .14, lit = v - sl * .14 + d;
      let c = lit > .62 ? cols[2] : lit > .46 ? cols[1] : cols[0]; if (dep < snow * (.6 + v) && lit > .44) c = cols[3]; set(x, y, mix(c, L.haze, Math.floor(clamp((y - base + amp * .55) / (amp * .8)) * low * 9 + bay(x, y)) / 9)); } }
  }
  // black spruce: a narrow spire; upper boughs hang over the lower ones, each with a lit back and a dark hem
  function spruce(x, by, h, pal, seed = 1, o = {}) {
    pal = pal.map(c3); const r = rnd(seed * 31 + h), w = h * (o.w || (.34 + r() * .1)), s = -Math.sign(LX || -1), lit = o.lit == null ? 1 : o.lit;
    if (h < 15) { for (let y = 0; y < h; y++) { const t = y % 3, hw = y < 2 ? 0 : Math.floor(y / h * w * .5 + t * .5 - (r() < .25 ? 1 : 0)); for (let dx = -hw; dx <= hw; dx++) { const q = hw ? dx / hw * s : 0; let k = q < -.3 ? 3 : q > .3 ? 1 : 2; if (t === 0 && y > 2) k = Math.max(0, k - 1); if (q < -.6 && t < 2) k = 3 + (r() < .4 * lit); set(x + dx, by - h + y, pal[k]); } } return; }
    if (!o.flat) { rect(x, by - h * .2, h > 34 ? 3 : 2, h * .2 + 1, '#2a1a1a'); rect(s > 0 ? x : x + (h > 34 ? 2 : 1), by - h * .2, 1, h * .2 + 1, '#6a4028'); } else rect(x, by - h * .2, 2, h * .2 + 1, pal[0]);
    const step = Math.max(2.2, Math.min(5.2, h * .085)), n = Math.floor(h * .93 / step);
    for (let i = n; i >= 0; i--) { const q = i / n, ty = by - h + 2 + q * h * .86, wl = (.6 + q * w * .54);
      for (const sd of [-1, 1]) { const len = wl * (.72 + r() * .42), th = step * (1.15 + q * .35), warm = sd * s < 0;   // warm: the side of the light
        for (let j = 0; j <= len; j++) { const u = j / Math.max(1, len), X = x + sd * j + (sd > 0 ? 1 : 0) * (h > 34 ? 1 : 0), yt = ty + j * .42 + u * u * 1.2, hh = Math.max(1, th * (1.25 - u * .95) * (.75 + r() * .5)); for (let k = 0; k < hh; k++) { const v = k / hh; let t = warm ? (v < .3 ? 3 : v < .62 ? 2 : 1) : (v < .3 ? 2 : v < .6 ? 1 : 0); if (warm && k < 1 && u > .25 && r() < .62 * lit) t = 4; if (!warm && k < 1 && r() < .22 * lit) t = 3; if (v > .85) t = 0; if (r() < .1) t = Math.max(0, t - 1); set(X, yt + k, pal[t]); } } } }
    for (let k = 0; k < step + 1; k++) set(x, by - h - 1 + k, pal[k < 2 ? 3 : 2]);
  }
  function stand(yy, h0, h1, haze, seed, o = {}) {   // a row of forest with an uneven skyline
    const r = rnd(seed), pal = mixAll(o.pal || L.tree, L.haze, i => clamp(haze * (i > 2 ? .9 : 1))), g = typeof yy === 'function' ? yy : (x => yy + Math.sin(x * .05 + seed) * 1.6), x0 = o.x0 == null ? -5 : o.x0, x1 = o.x1 == null ? W + 5 : o.x1, fill = o.fill == null ? 16 : o.fill;
    for (let x = Math.max(0, Math.round(x0)); x < Math.min(W, x1); x++) for (let k = 0; k < fill; k++) set(x, g(x) - 1 + k, pal[k ? 0 : 1]);
    for (let x = x0; x < x1; x += (h0 + r() * (h1 - h0)) * (o.gap || .3) * (.6 + r() * .8)) { const h = Math.round((h0 + r() * (h1 - h0)) * (.65 + .7 * noise(x * .09 + seed, seed))); if (r() < (o.leafy || 0)) aspen(x, g(x) + 1, h * .9, mixAll(L.leaf, L.haze, haze), seed + Math.round(x), { small: 1 }); else spruce(Math.round(x), Math.round(g(x)) + 1, Math.max(4, h), pal, Math.round(x * 3) + seed, { flat: 1, lit: 1 - haze }); }
  }
  // a crown made of leafy clumps, back to front, each lit on its own
  function crown(cx, cy, rx, ry, pal, seed, n = 14, k = .42) {
    pal = pal.map(c3); const r = rnd(seed), bl = []; for (let i = 0; i < n; i++) { const a = r() * 6.28, q = Math.sqrt(r()); bl.push([cx + Math.cos(a) * q * rx * .8, cy + Math.sin(a) * q * ry * .8, Math.max(1.4, Math.min(rx, ry) * k * (.7 + r() * .6))]); }
    bl.sort((a, b) => (a[1] - b[1]) * -LY + (a[0] - b[0]) * LX * -.3);
    for (const [bx, by, R] of bl.reverse()) { const whole = ((bx - cx) / rx * LX + (by - cy) / ry * LY) * .2; for (let y = Math.floor(by - R); y <= by + R; y++) for (let x = Math.floor(bx - R - 1); x <= bx + R + 1; x++) { const a = (x - bx) / (R + .8), e = (y - by) / R, d = a * a + e * e; if (d > 1 - r() * .3) continue; const v = .46 + (a * LX + e * LY) * .42 + whole + (r() - .5) * .26 - (d > .75 && e > 0 ? .2 : 0); set(x, y, pal[Math.max(0, Math.min(4, Math.floor(v * 5)))]); } }
  }
  function aspen(x, by, h, pal, seed, o = {}) {   // white trunk with dark eyes, trembling crown
    const w = o.small ? 1 : h > 40 ? 4 : h > 26 ? 3 : 2, s = LX < 0; x = Math.round(x); const c = o.small ? [mix('#e8e4d4', L.haze, .4), mix('#a0a4a0', L.haze, .4)] : (o.bark || ['#fffbe8', '#dcd8c4', '#9aa69c', '#5c7a80']), r = rnd(seed);
    for (let y = by - h * .72; y <= by; y++) for (let i = 0; i < w; i++) { const q = w > 1 ? i / (w - 1) : 0; set(x + (s ? i : w - 1 - i), y, c[Math.min(c.length - 1, Math.floor(q * (c.length - .01)))]); }
    if (!o.small) for (let y = by - h * .6; y < by; y += 3 + r() * 5) { const i = Math.floor(r() * w); rect(x + i, y, r() < .5 ? 2 : 1, 1, '#1c2628'); }
    if (!o.bare) { if (o.small) crown(x, by - h * .68, h * .27, h * .33, pal, seed, 7, .55); else { crown(x + w / 2, by - h * .66, h * .25, h * .33, mixAll(pal, pal[0], .35), seed + 3, 20, .3); for (const [q, sd] of [[.42, 1], [.5, -1], [.6, 1]]) line(x + w / 2, by - h * q, x + w / 2 + sd * h * .13, by - h * (q + .14), c[1]); rect(x, by - h * .72, w, h * .3, c[1]); crown(x + w / 2 + LX * h * .02, by - h * .73, h * .27, h * .27, pal, seed, 24, .27); } };
  }
  function pine(x, by, h, seed, pal, o = {}) {   // jack pine: warm bare trunk, flat clumps of needles high up
    const w = h > 50 ? 4 : h > 30 ? 3 : 2, c = (o.bark || ['#ffb468', '#c8683a', '#8a4030', '#4a2434']).map(c3), r = rnd(seed), s = LX < 0; x = Math.round(x);
    for (let y = by - h * .85; y <= by; y++) for (let i = 0; i < w; i++) { const q = i / (w - 1); set(x + (s ? i : w - 1 - i) + Math.round(Math.sin(y * .05 + seed) * .8), y, c[Math.max(0, Math.min(3, Math.floor(q * 3.2 + (noise(i * 2 + seed, y * .35) - .5) * 1.8)))]); }
    for (let i = 0; i < 4; i++) { const y = by - h * (.45 + i * .1), sd = i % 2 ? 1 : -1; line(x + 1, y, x + 1 + sd * h * .1, y - 3, c[2]); }
    for (const [a, e, q] of [[-.1, .62, .13], [.12, .7, .15], [-.14, .8, .15], [.09, .88, .14], [-.02, .97, .13]]) crown(x + w / 2 + a * h + (r() - .5) * 3, by - h * e, h * q * 1.25, h * q * .55, pal || L.needle || L.tree, seed + Math.round(e * 99), 9, .55);
  }
  function snag(x, by, h, seed, ember = 0) {   // a burned trunk
    const r = rnd(seed), w = h > 30 ? 3 : 2, c = ['#5c5050', '#2a2024', '#120e14']; for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) set(x + i + Math.round(Math.sin(y * .1 + seed) * .7), by - y, c[Math.min(2, i + (r() < .2 ? 1 : 0) + (LX < 0 ? 0 : (i ? -i : 2)))]);
    for (let y = h * .25; y < h * .92; y += 2.5 + r() * 4) { const sd = r() < .5 ? -1 : 1, l = (1.5 + r() * 4.5) * (1.15 - y / h); for (let i = 1; i <= l + 1; i++) set(x + (sd > 0 ? w - 1 : 0) + sd * i, by - y - i * .5, c[i > l * .6 ? 0 : 1]); }
    if (ember) for (let i = 0; i < h * ember; i++) set(x + r() * w, by - r() * h * .7, r() < .5 ? '#ff7a1a' : '#ffd23f');
  }
  // open ground: patches of light and shade, thicker shade toward us, blades of grass along the way
  function ground(yy, o = {}) {
    const p = (o.pal || L.ground).map(c3), g = typeof yy === 'function' ? yy : () => yy, s = o.seed || 1, y1 = o.y1 || H, dark = o.dark == null ? .3 : o.dark, x0 = o.x0 || 0, x1 = o.x1 || W;
    for (let x = x0; x < x1; x++) { const t = g(x) + (noise(x * .35 + s, s) - .5) * 2.2; for (let y = Math.max(0, Math.round(t)); y < y1; y++) { const d = y - t, per = 1 / (1 + d * .05), v = (o.lift || 0) + .56 + (fbm(x * .07 * per + s * 3.7, y * .16 * per + s) - .5) * 1.25 + (bay(x, y) - .5) * (calm ? .04 : .2) - d / (H - t + 1) * dark; set(x, y, d < 1 ? p[noise(x * .13 + s, 4) > .5 ? 3 : 2] : p[v > .68 ? 3 : v > .5 ? 2 : v > .33 ? 1 : 0]); } }
    if (o.grass !== 0) tufts(g, y1, o.grass || 90, s, p, x0, x1);
  }
  function tufts(g, y1, n, seed, p, x0 = 0, x1 = W) { const r = rnd(seed + 40); if (calm) n *= .55; for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), t = g(x), y = t + 2 + r() * (y1 - t); if (t > y1 - 5) continue; const h = 1 + (y - t) / (H - t + 1) * 4 * r() + r() * 1.5, q = r(); for (let k = 0; k < h; k++) set(x + (k > 2 ? 1 : 0), y - k, p[q < .3 ? 3 : q < .6 ? 2 : q < .8 ? 1 : 0]); } }
  function flowers(g, y1, n, seed, cols, x0 = 0, x1 = W) { const r = rnd(seed); for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), t = typeof g === 'function' ? g(x) : g, y = t + 2 + r() * (y1 - t), c = cols[Math.floor(r() * cols.length)]; set(x, y, c); if (y > t + (H - t) * .4) { set(x, y - 1, c); set(x + 1, y - 1, mix(c, '#ffffff', .3)); set(x, y + 1, L.ground[1]); } } }
  function rock(x, by, w, h, seed = 1, cols) {   // a boulder with a lit crown and moss
    cols = (cols || L.rock).map(c3); for (let i = 0; i < w; i++) { const u = (i + .5) / w * 2 - 1, hh = h * Math.pow(1 - Math.pow(Math.abs(u), 2.4), .6) * (.82 + .3 * noise(i * .25 + seed, seed)); for (let j = 0; j < hh; j++) { const q = 1 - j / h, v = .66 + u * LX * .45 - q * .42 + (noise(i * .3 + seed, j * .4) - .5) * .5; set(x + i, by - j, j > hh - 1.3 && noise(i * .2 + seed, 5) > .42 ? L.ground[u * LX > 0 ? 3 : 2] : tone(cols, v, x + i, by - j, .6)); } } rect(x - 1, by, w + 3, 1, L.ground[0]);
  }
  function log(x0, y0, x1, y1, r) { limb(x0, y0, r, x1, y1, r * .8, ['#24161c', '#54342a', '#8c5a38', '#c89054']); disc(x0, y0, r * .8, '#d8a868'); disc(x0, y0, r * .35, '#94603c'); }
  // water: a mirror of what stands above y0, drawn out into rows and tinted
  function water(y0, y1, o = {}) {
    const src = D.slice(0), wat = c3(L.water), gl = c3(L.glint), bank = o.bank || (() => true), r = rnd(o.seed || 5), kk = o.k || .24;
    for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) { if (!bank(x, y)) continue; const q = (y - y0) / (y1 - y0), rip = Math.round(Math.sin(y * 1.9 + x * .08) * (.6 + q * 1.6) + (noise(x * .11, y * .8) - .5) * 5 * q), sy = Math.max(0, Math.round(y0 - 1 - (y - y0) * (o.squash || 1.15))), sx = Math.max(0, Math.min(W - 1, x + rip)), s = (sy * W + sx) * 4, k = Math.min(.85, kk + q * .42 + ((y + (x >> 3)) % 4 === 0 ? .14 : 0)); set(x, y, [src[s] + (wat[0] - src[s]) * k, src[s + 1] + (wat[1] - src[s + 1]) * k, src[s + 2] + (wat[2] - src[s + 2]) * k]); }
    for (let i = 0; i < (o.glints == null ? 60 : o.glints); i++) { const near = o.sun != null && r() < .7, y = Math.round(y0 + 1 + Math.pow(r(), 1.1) * (y1 - y0 - 1)), x = near ? o.sun + (r() - .5) * (6 + (y - y0) * 1.1) : r() * W, w = 1 + r() * (1 + (y - y0) * .14); for (let k = 0; k < w; k++) if (bank(Math.round(x + k), y)) set(x + k, y, gl, near ? .9 : .45); }
  }

  // ---------- fire ----------
  const FIRE = ['#8a1a1c', '#d0301a', '#f0561a', '#ff8a1e', '#ffb82e', '#ffe05a', '#fff8cc'].map(c3), heat = new Float32Array(W * H);
  function fire(x0, x1, by, h0, seed, o = {}) {   // many tongues melted into one body: red rims, orange, a white-yellow core low down
    const r = rnd(seed), g = typeof by === 'function' ? by : () => by, sp = o.gap || (typeof h0 === 'function' ? 1.6 : Math.max(1.3, h0 * .11)); heat.fill(0);
    for (let x = x0; x <= x1; x += sp * (.6 + r() * .8)) {
      const h = typeof h0 === 'function' ? h0(x) : h0, u = (x - x0) / Math.max(1, x1 - x0) * 2 - 1, env = o.even ? .55 + .45 * noise(x * .16 + seed, 3) : Math.pow(1 - Math.abs(u), .55), hh = Math.max(2.5, h * env * (.4 + .6 * Math.pow(r(), .7))), w = Math.max(1.5, hh * (o.fat || .24) * (.8 + r() * .5)), ph = r() * 6, B = g(x) + (r() - .5) * Math.min(4, 1 + h * .1), sway = o.wind || 0;
      for (let y = 0; y <= hh; y++) { const p = 1 - y / hh, hw = Math.max(.35, (Math.pow(p, .8) * 1.15 - Math.pow(p, 5) * .45) * w * .62 + Math.sin(y * .8 + ph) * .3 * (1 - p)), off = Math.sin(y * (5.5 / hh) + ph) * (1 - p) * Math.min(2.4, hh * .1) + sway * (1 - p) * hh; for (let dx = Math.floor(-hw - 1); dx <= hw + 1; dx++) { const X = Math.round(x + dx + off), Y = Math.round(B - y); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const rel = Math.abs(x + off - X) / (hw + .3); if (rel > 1.1) continue; const v = (1.12 - rel) * .62 + p * .42 - .02, i = Y * W + X; heat[i] = Math.max(heat[i], v) + (heat[i] ? .035 : 0); } }
    }
    for (let i = 0; i < W * H; i++) if (heat[i] > .06) { const x = i % W, y = i / W | 0; set(x, y, FIRE[Math.max(0, Math.min(6, Math.floor(heat[i] * 6.3 + (bay(x, y) - .5) * .5)))]); }
  }
  function embers(n, x0, x1, y0, y1, seed) { const r = rnd(seed); for (let i = 0; i < n; i++) { const y = y0 + r() * (y1 - y0), x = x0 + r() * (x1 - x0), q = r(); set(x, y, q < .35 ? '#ffe05a' : q < .7 ? '#ff9a2a' : '#e8481c'); if (q > .93) set(x + 1, y, '#ffb82e'); } }
  function flameLight(x, y, rx, ry, k = .7) { glow(x, y, rx, ry, '#ff7a24', k); }

  // ---------- frame of near things, almost in silhouette ----------
  const F = (q = 0) => mix(L.front, L.rim, q);
  function bough(x, y, len, dir, seed, th = 9) { const r = rnd(seed); for (let n = 0; n < len; n++) { const X = x + n * dir, Y = y + Math.pow(n / len, 1.6) * len * .3, hh = (1 - Math.pow(n / len, 2) * .8) * th * (.45 + .55 * Math.abs(Math.sin(n * .42 + seed))); set(X, Y, F(.25)); for (let j = 0; j < hh; j++) if (r() > j / hh * .5) set(X - dir * j * .35, Y + j, j < 2 && r() < .45 ? F(.6 + r() * .4) : j < hh * .5 && r() < .2 ? F(.3) : F()); } }
  function trunk(x, w, seed, y1 = H) { for (let y = 0; y < y1; y++) { const ww = w * (.8 + .2 * y / H) + Math.pow(Math.max(0, y / H - .84) / .16, 2) * w * .7, xx = x + Math.sin(y * .05 + seed) * 1.2; for (let i = 0; i < ww; i++) { const v = noise(i * .6 + seed, y * .1); set(xx - ww / 2 + i, y, v > .6 ? F(.08 + .3 * (x < W / 2 ? i / ww : 1 - i / ww)) : F()); } const e = x < W / 2 ? xx + ww / 2 - 1 : xx - ww / 2; if (noise(y * .16, seed) > .3) set(e, y, F(.8)); } }
  function nearGrass(h = 9, seed = 63, edge = 14, cols) { const r = rnd(seed); for (let x = -2; x < W + 2; x += 1.1 + r() * 1.7) { const e = Math.pow(Math.abs(x / W - .5) * 2, 1.8), hh = (h * .45 + e * edge) * (.5 + r() * .7), lean = (r() - .5) * 6, t = r(); for (let j = 0; j < hh; j++) { const q = j / hh, X = x + lean * q * q, c = t < .3 && q > .35 ? F(.35 + q * .6) : F(t < .5 ? .12 : 0); set(X, H - 1 - j, c); if (q < .45) set(X + 1, H - 1 - j, F()); } } }
  function nearSpruce(x, by, h, seed) { spruce(x, by, h, [F(), F(.04), F(.14), F(.38), F(.85)], seed, { flat: 1 }); }

  // ---------- people ----------
  const SK = [['#6e3a34', '#b8744e', '#e8b088', '#ffd8b0'], ['#3c2024', '#6e4030', '#9c6442', '#c88c5c'], ['#54302c', '#905838', '#c48a58', '#e8b880'], ['#26161c', '#4a2c26', '#6e4632', '#946244']];
  const CL = { yellow: ['#7a4420', '#c4861e', '#f4c030', '#ffec84'], green: ['#122a2c', '#25483a', '#41704a', '#6a9a58'], red: ['#4a1624', '#92282a', '#d8462e', '#ff8a58'], blue: ['#16264a', '#2a4c80', '#4480b8', '#88c0e0'], white: ['#5c7484', '#a0b0b4', '#e0e4dc', '#ffffff'], orange: ['#6a2a1c', '#b8501c', '#f08428', '#ffc060'], brown: ['#241820', '#4c3230', '#7c563c', '#ac8254'], teal: ['#0c2c38', '#1a5058', '#348078', '#74b894'], pink: ['#5a2044', '#a03c66', '#e06c8c', '#ffacb4'], grey: ['#20282e', '#444e54', '#747e80', '#a8b0ac'], jean: ['#141e38', '#263c60', '#40608a', '#6c90b0'], khaki: ['#3c3428', '#6c6040', '#a09060', '#ccc08c'], boot: ['#120e12', '#2a1c1c', '#4a3028', '#6c4a38'], ranger: ['#2c3a24', '#647048', '#a4a468', '#e0d494'] };
  // hip, shoulder, feet and hands in a frame where the person is 24 units tall and looks to the right
  const POSE = {
    stand: { hip: [0, -11.5], sh: [.2, -18], feet: [[1.9, -.6], [-1.8, -.6]], hands: [[3.2, -10.6], [-2.8, -10.6]] },
    walk: { hip: [0, -11.4], sh: [.9, -18], feet: [[4, -.6], [-3.9, -1]], hands: [[-1.8, -11.6], [4.2, -12]] },
    dig: { hip: [-1.6, -10.8], sh: [2.6, -16], feet: [[3.8, -.6], [-3.8, -.6]], hands: [[6.4, -9.2], [3.4, -11.8]] },
    swing: { hip: [-.4, -11.2], sh: [-.4, -17.8], feet: [[3.6, -.6], [-3.2, -.6]], hands: [[.4, -24.6], [2.6, -23]] },
    kneel: { hip: [-1.6, -7], sh: [.8, -13.2], feet: [[3.6, -.6], [-5.4, -.6]], hands: [[5.6, -8], [3.4, -6.8]], kneel: 1 },
    away: { hip: [0, -11.6], sh: [.2, -18.4], feet: [[1.7, -.4], [-1.5, -2.2]], hands: [[3.4, -10.8], [-3.2, -11.4]] },
    sit: { hip: [-1.4, -6.4], sh: [-.6, -12.8], feet: [[5.6, -.6], [4.4, -.6]], hands: [[4, -8.6], [2.4, -8]], sit: 1 }
  };
  // small, plain figures: a silhouette with a pose, two tones to a garment, no face, a warm edge where the light catches them. h = height in the
  // old drawing units; on the card a grown person is 13 to 19 pixels tall. o.sil: how deep they stand in the shade, o.cast: how the shadow falls
  function fig(x, by, h, o = {}) {
    const old = D, om = mask; D = new Uint8ClampedArray(old); mask = new Uint8Array(W * H); const res = figure(Math.round(x), Math.round(by), Math.max(8, Math.round(h * .66)), o), m = mask, nu = D; mask = om; D = old;
    const [kx, ky] = o.cast || [Math.sign(LX || -1) * -.8, .1]; if (o.shadow !== 0) { const sh = new Set(); for (let i = 0; i < W * H; i++) if (m[i]) { const up = by - (i / W | 0); if (up < 0) continue; for (const q of [0, .5]) { const X = Math.round(i % W + (up + q) * kx), Y = Math.round(by + 1 + (up + q) * ky); if (X >= 0 && X < W && Y < H) sh.add(Y * W + X); } } for (const i of sh) set(i % W, i / W | 0, L.front, o.dim || .45); }
    if (o.edge !== 0) for (let i = 0; i < W * H; i++) if (!m[i]) { const X = i % W; if ((X && m[i - 1]) || (X < W - 1 && m[i + 1]) || m[i + W] || m[i - W]) set(X, i / W | 0, L.front, o.edge || .5); }
    for (let i = 0; i < W * H; i++) if (m[i]) { still[i] = 1; for (let k = 0; k < 3; k++) D[i * 4 + k] = nu[i * 4 + k]; } return res;
  }
  function figure(x, by, h, o) {
    const u = h / 24, d = o.dir || 1, P = POSE[o.pose || 'stand'], ls = LX < 0 ? -1 : 1, T = p => [Math.round(x + p[0] * u * d), Math.round(by + p[1] * u)], hip = T(o.hip || P.hip), sh = T(o.sh || P.sh), feet = (o.feet || P.feet).map(T), hands = (o.hands || P.hands).map((p, i) => T(p || P.hands[i]));
    const sil = (o.sil == null ? .14 : o.sil) * .72, flat = p => { const dk = mix(p[0], L.front, sil > .6 ? .9 : .35); return [mix(mix(p[1], p[0], .25), dk, sil), mix(mix(p[2], p[1], .2), dk, sil), mix(mix(p[3], p[2], .4), dk, sil * .7)]; };   // shade, body, lit edge
    const skin = flat(o.skin == null ? SK[0] : SK[o.skin]), shirt = flat(CL[o.shirt || 'yellow']), pants = flat(CL[o.pants || 'green']), boot = mix(CL.boot[1], L.front, sil), rim = o.rim && c3(o.rim), big = h > 14, tw = h > 21 ? 5 : h > 15 ? 4 : 3;
    const bend = (a, b, s, len) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, n = Math.sqrt(Math.max(0, len * len - l * l / 4)); return [Math.round((a[0] + b[0]) / 2 + dy / l * n * s * d), Math.round((a[1] + b[1]) / 2 - dx / l * n * s * d)]; };
    const leg = (f, c, off) => { const a = [hip[0] + off, hip[1]], k = bend(a, f, 1, 5.7 * u); line(a[0], a[1], k[0], k[1], c, big ? 2 : 1); line(k[0], k[1], f[0], f[1] - 1, c, big ? 2 : 1); rect(d > 0 ? f[0] : f[0] - 1, f[1], h > 11 ? 2 : 1, 1, boot); };
    const arm = (t, c, hand) => { const s = [sh[0], sh[1] + 1], k = bend(s, t, -1, 4.2 * u); line(s[0], s[1], k[0], k[1], c); line(k[0], k[1], t[0], t[1], c); set(t[0], t[1], hand); };
    arm(hands[1], shirt[0], skin[0]); leg(feet[1], pants[0], d > 0 ? 0 : (big ? -1 : 0));
    if (o.pack) { const c = flat(CL[o.pack]), ph = Math.max(3, Math.round(6 * u)), pw = h > 13 ? 2 : 1, X = o.back ? sh[0] - (tw >> 1) + 1 : d > 0 ? sh[0] - 1 - pw : sh[0] + 2; if (!o.back) for (let k = 0; k < ph; k++) rect(X + Math.round((hip[0] - sh[0]) * k / (hip[1] - sh[1] || 1)), sh[1] + 1 + k, pw, 1, k ? c[0] : c[1]); }
    leg(feet[0], mix(pants[1], pants[2], .45), d > 0 ? 0 : (big ? -1 : 0));
    const n = Math.max(1, hip[1] - sh[1]); for (let k = 0; k <= n; k++) { const X = Math.round(sh[0] + (hip[0] - sh[0]) * k / n) - (tw >> 1) + (d < 0 && tw % 2 === 0 ? 1 : 0), w = k === 0 || k > n * .6 ? tw - (tw > 3 || k === 0 ? 1 : 0) : tw; for (let i = 0; i < w; i++) set(X + i, sh[1] + k, k === n ? pants[0] : (ls < 0 ? i === 0 : i === w - 1) && k < n - 1 ? shirt[2] : (ls < 0 ? i === w - 1 : i === 0) ? shirt[0] : shirt[1]); if (o.vest && k && k < n) rect(X + 1, sh[1] + k, Math.max(1, w - 2), 1, flat(CL[o.vest])[1]); if (o.skirt && k === n) for (let q = 1; q < 4 * u; q++) rect(X - (q > 1 ? 1 : 0), hip[1] + q, w + (q > 1 ? 2 : 0), 1, pants[1]); }
    if (o.pack && o.back) { const c = flat(CL[o.pack]), ph = Math.max(3, Math.round(6 * u)); rect(sh[0] - (tw >> 1) + (tw > 3 ? 1 : 0), sh[1] + 1, tw - 1, ph, c[0]); rect(sh[0] - (tw >> 1) + (tw > 3 ? 1 : 0), sh[1] + 1, tw - 1, 1, c[1]); }
    // the head: two or three flat pixels wide, hidden under a helmet, a hat or hair
    const wide = h > 23; const lean = Math.round(((o.sh || P.sh)[0] - (o.hip || P.hip)[0]) * .2 * u * d + (o.nod || 0) * d), hw = wide ? 4 : h > 15 ? 3 : 2, hh = wide ? 4 : h > 12 ? 3 : 2, hx = sh[0] - 1 + lean + (d > 0 && hw === 2 ? 1 : 0), hy = sh[1] - hh, hair = flat(CL[o.hair || 'brown']), hat = o.hat === 0 ? null : flat(CL[o.hat || 'red']);
    rect(hx, hy, hw, hh, o.back ? hair[0] : skin[1]); if (!o.back) rect(d > 0 ? hx : hx + hw - 1, hy, 1, hh, hat ? skin[0] : hair[0]);
    if (hat) { rect(hx, hy - 1, hw, 1, hat[1]); set(ls < 0 ? hx : hx + hw - 1, hy - 1, hat[2]); rect(d > 0 ? hx - (o.brim ? 1 : 0) : hx - 1, hy, hw + 1 + (o.brim ? 1 : 0), 1, hat[0]); if (h > 14) rect(hx + (d > 0 ? 0 : 1), hy - 2, hw - 1, 1, hat[1]); } else { rect(hx, hy - 1, hw, 1, hair[1]); set(ls < 0 ? hx : hx + hw - 1, hy - 1, hair[2]); if (o.long) rect(d > 0 ? hx - 1 : hx + hw, hy, 1, hh + 1, hair[0]); }
    if (o.lamp) set(d > 0 ? hx + hw : hx - 1, hy, '#fff8d0');
    if (o.tool) o.tool(hands, u, d);
    arm(hands[0], shirt[1], skin[1]);
    if (rim) { const m = mask; for (let i = 0; i < W * H; i++) if (m[i]) { const X = i % W, Y = i / W | 0; if (!m[i + ls] && m[i - ls] && m[i - 2 * ls] && Y < hip[1] + 2) set(X, Y, mix(get(X, Y), rim, .7)); else if (Y && !m[i - W] && Y <= sh[1] + 1 && m[i + W]) set(X, Y, mix(get(X, Y), rim, .55)); } }
    return { hands, hd: [hx + hw / 2, hy], sh, hip, u };
  }
  const WOOD = ['#5a3424', '#a8703c', '#e0ac64'];
  function handle(a, b, back, fwd) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, p = [a[0] - dx / l * back, a[1] - dy / l * back], q = [b[0] + dx / l * fwd, b[1] + dy / l * fwd]; line(p[0], p[1], q[0], q[1], WOOD[1]); if (Math.abs(dx) > Math.abs(dy)) line(p[0], p[1] - 1, q[0], q[1] - 1, WOOD[2], 1, .55); else line(p[0] + 1, p[1], q[0] + 1, q[1], WOOD[0], 1, .6); return q; }

  // ---------- finish ----------
  function finish(o = {}) {   // one last glaze: shade leans to the shade colour of the hour, light to its gold, corners sink back
    const dk = c3(L.shade), gd = c3(L.gold), vg = o.vig == null ? .34 : o.vig; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, l = (D[i] * .3 + D[i + 1] * .59 + D[i + 2] * .11) / 255, s = Math.pow(1 - l, 2.4) * .3, g = Math.max(0, l - .55) * .22, e = Math.pow(Math.hypot((x - 64) / 82, (y - 38) / 56), 3) * vg; for (let j = 0; j < 3; j++) { let v = D[i + j]; v = l * 255 + (v - l * 255) * 1.1; v += (dk[j] - v) * s; v += (gd[j] - v) * g; D[i + j] = v * (1 - e) + dk[j] * .35 * e; } D[i + 3] = 255; }
    if (calm) reduce(o.colours || 84);
  }
  // a thing that has stood outside for years: worn patches in clusters, grime toward the ground, the shade of the trees over it
  function worn(fn, o = {}) {
    const old = D, om = mask; D = new Uint8ClampedArray(old); mask = new Uint8Array(W * H); fn(); const m = mask, nu = D; mask = om; D = old; let y0 = H, y1 = 0; for (let i = 0; i < W * H; i++) if (m[i]) { y0 = Math.min(y0, i / W | 0); y1 = Math.max(y1, i / W | 0); }
    const k = o.k == null ? .3 : o.k, s = o.seed || 3, sh = o.shade || 0, col = c3(o.col || L.front); for (let i = 0; i < W * H; i++) if (m[i]) { const x = i % W, y = i / W | 0, n = noise(x * .3 + s, y * .42 + s) * .7 + noise(x * .8 + s, y * .9) * .3, dapple = noise(x * .09 + s * 2, y * .13 + s) > .52 ? .15 : 0, q = clamp((n > .6 ? k : n > .5 ? k * .45 : 0) + Math.pow((y - y0) / (y1 - y0 + 1), 2) * k * .6 + sh + (o.dapple ? dapple : 0)); let c = [nu[i * 4], nu[i * 4 + 1], nu[i * 4 + 2]]; const g = c[0] * .3 + c[1] * .59 + c[2] * .11; c = mix(c, [g, g, g], o.grey == null ? .18 : o.grey); set(x, y, mix(c, col, q)); }
  }
  // the whole picture in few colours, as if mixed from one small palette (median cut)
  function reduce(n = 60) {
    const px = []; for (let i = 0; i < W * H; i++) if (!still[i]) px.push(i); const boxes = [px], span = b => { const lo = [255, 255, 255], hi = [0, 0, 0]; for (const i of b) for (let j = 0; j < 3; j++) { const v = D[i * 4 + j]; if (v < lo[j]) lo[j] = v; if (v > hi[j]) hi[j] = v; } const w = [(hi[0] - lo[0]) * .8, hi[1] - lo[1], (hi[2] - lo[2]) * .7], ch = w.indexOf(Math.max(...w)); return [w[ch] * Math.pow(b.length, .32), ch, lo[ch], hi[ch]]; }, info = [span(px)];
    while (boxes.length < n) { let k = 0; for (let i = 1; i < info.length; i++) if (info[i][0] > info[k][0]) k = i; const [w, ch, lo, hi] = info[k]; if (w < 6) break; let sum = 0; for (const i of boxes[k]) sum += D[i * 4 + ch]; const cut = (sum / boxes[k].length + (lo + hi) / 2) / 2, a = [], b = []; for (const i of boxes[k]) (D[i * 4 + ch] <= cut ? a : b).push(i); if (!a.length || !b.length) { info[k][0] = 0; continue; } boxes[k] = a; info[k] = span(a); boxes.push(b); info.push(span(b)); }
    for (const b of boxes) { const c = [0, 0, 0]; for (const i of b) for (let j = 0; j < 3; j++) c[j] += D[i * 4 + j]; for (const i of b) for (let j = 0; j < 3; j++) D[i * 4 + j] = c[j] / b.length; }
  }
  const quiet = v => { calm = v; };
  function begin(look, lx = -.66, ly = -.75) { L = look; D.fill(0); still.fill(0); LX = lx; LY = ly; }
  const now = () => L, image = () => new ImageData(new Uint8ClampedArray(D), W, H);
  const light = (x, y) => { LX = x; LY = y; };
  // take a sprite canvas of the game into the picture, enlarged k times if asked
  function stamp(cv, x, y, flip) { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; for (let j = 0; j < cv.height; j++) for (let i = 0; i < cv.width; i++) { const o = (j * cv.width + i) * 4; if (d[o + 3] > 127) set(x + (flip ? cv.width - 1 - i : i), y + j, [d[o], d[o + 1], d[o + 2]]); } }

  return { W, H, c3, mix, mixAll, clamp, bay, rnd, noise, fbm, set, get, rect, line, tone, poly, hull, limb, ball, disc, moon, glow, beams, mist, sky, cloud, streaks, smoke, range, spruce, stand, crown, aspen, pine, snag, ground, tufts, flowers, rock, log, water, fire, embers, flameLight, F, bough, trunk, nearGrass, nearSpruce, fig, handle, CL, SK, WOOD, FIRE, now, finish, worn, quiet, begin, image, light, stamp };
})();
