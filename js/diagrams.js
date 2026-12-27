// ---------- Boreal Fire Seasons: animated field-note diagrams ----------
// DIAGRAMS[id](ctx, t) draws one frame of a looping pixel-art explainer on a 192x108 canvas.
// t = milliseconds since the diagram opened. Each picture covers the whole canvas and runs back into its own beginning.
// The paint (skies, land, trees, fire, smoke, light, panels) is in diagpaint.js, the sprites in art.js. Only DIAGRAMS is global.

const DIAGRAMS = (() => {
  const { W, H, mk, srand, cl, lerp, sm, bay, rgb, mix, rnd, R, memo, noise, fbm, buf, M, pal, tree, backdrop, soil, land, ASH, strip, grove, trees, bigSpruce, bigAspen, clump, flame, glow, lit, blaze, torch, embers, puff, plume, mirror, grade, motes, wind: air, INK, panel, txt, tw, tag, bar, thermo, disc, arrow, check, drop, pix } = DP;
  const ph = (t, L) => (((t % L) + L) % L) / L, seg = (p, a, b) => cl((p - a) / (b - a), 0, 1), ease = sm;
  const FIRE = ['#e0322a', '#ff7a1a', '#ffd23f', '#fff3b0'], FWI = ['#4fae4a', '#3b8ad0', '#f0c038', '#f08a2c', '#e0402c'];

  // every picture is a loop of L ms; its last moments melt into its first, so nothing jumps
  let sheet = null;
  const loop = (L, f) => (c, t) => {
    const clean = x => { x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false; x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }, p = ph(t, L), left = (1 - p) * L;
    clean(c); f(c, t, p); clean(c);
    if (left < 600) { sheet = sheet || mk(W, H); clean(sheet[1]); f(sheet[1], t, 0); c.globalAlpha = ease(1 - left / 600); c.drawImage(sheet[0], 0, 0); c.globalAlpha = 1; }
  };
  const veil = (c, k, img) => { if (k <= 0) return; c.globalAlpha = cl(k); c.drawImage(img, 0, 0); c.globalAlpha = 1; };
  const grades = (c, a, b, k, t, o = {}) => { grade(c, a, t, { ...o, k: 1 - k }); grade(c, b, t, { ...o, k }); };

  // ---------- figures, houses, machines ----------
  function person(c, x, base, col, torchOn, hat) {
    x = Math.round(x); base = Math.round(base); c.globalAlpha = .35; R(c, x - 2, base - 1, 9, 2, '#04141c'); c.globalAlpha = 1;
    c.drawImage(ART.person(col, !!torchOn), x - 4, base - 13);
    if (hat) { R(c, x - 2, base - 14, 5, 2, '#ffd23f'); R(c, x - 2, base - 14, 2, 1, '#fff0a0'); R(c, x - 3, base - 12, 7, 1, '#c99020'); }
  }
  const ROOF = [['#8a3a2a', '#5e241c', '#c4684a'], ['#3a5a8a', '#283e64', '#6c90bc'], ['#6c5030', '#4a3422', '#a07c4c']];
  function cabin(c, x, base, r = 0, warm = .5, seed = 0, t = 0) {
    c.globalAlpha = .35; R(c, x - 10, base - 1, 27, 3, '#04141c'); c.globalAlpha = 1; c.drawImage(ART.cabin(ROOF[r], false, seed), Math.round(x - 11), Math.round(base - 19));
    if (warm) glow(c, x - 5, base - 5, 16, 12, '#d88428', warm * (1 + .08 * Math.sin(t / 370 + x)));
  }
  const JET = { r: '#d23a28', y: '#ffc832', l: '#ffe88c', d: '#c08a1c', b: '#9fdcf4', k: '#33343c', w: '#fff8dc', g: '#7c5c14' };
  const PLANE = ['.rr.........................', 'rrry......kkk....kkk........', 'yyyy...llllllllllllllllll...', '.yyyy..yyyyyyyyyyyyyyyyyy...', '.yyyyyyyddyyyyyyydyyyybbyy..', '..llllllllllllllllllllbbyyy.', '..rrrrrrrrrrrrrrrrrrrrrrrrrr', '...ddddddddddddddddddddddd..', '......gggggggggggggggggg....', '.........k..........k.......'];
  function plane(c, x, y, t) { x = Math.round(x) - 14; y = Math.round(y) - 6; pix(c, x, y, PLANE, JET); const f = Math.floor(t / 60) % 2; for (const X of [13, 20]) { c.globalAlpha = .8; R(c, x + X, y - 1 + f, 1, 5 - f * 2, '#f4f8f0'); c.globalAlpha = 1; } }
  const HELI = ['.............kk.........', '...........krrrrk.......', 'r..........rrrrrbbb.....', 'rr........lrrrrrbwbb....', '.lllllllllrrrrrrrbbbb...', '..ddddddddrrrrrrrrbbr...', '..........wwwwwwwwwwr...', '...........dddddddddd...', '............k.....k.....', '..........kkkkkkkkkkkk..'];
  function heliS(c, x, y, t) {
    pix(c, Math.round(x) - 14, Math.round(y), HELI, { r: '#e03c2c', l: '#ff7a5c', d: '#8c1f20', b: '#8fd8f0', w: '#fff0d8', k: '#2c2e38' });
    const f = Math.floor(t / 45) % 3, w = [20, 13, 6][f]; c.globalAlpha = .75; R(c, x - w, y - 1, w * 2, 1, '#e8f0f0'); c.globalAlpha = 1; R(c, x - 15, y + (f ? 0 : 1), 1, f ? 5 : 3, '#e8f0f0');
  }
  function bolt(c, x, y0, y1, s) {
    let X = x; const pts = []; for (let y = y0; y <= y1; y++) { if (y > y0 && (y - y0) % 4 === 0) X += (rnd(s * 31 + y) < .5 ? -1 : 1) * (rnd(s + y * 3) < .4 ? 3 : 1); pts.push([X, y]); }
    glow(c, X, y1, 26, 18, '#c8b8ff', .9); glow(c, x, (y0 + y1) / 2, 16, (y1 - y0) * .7, '#8c7cff', .5); pts.forEach(([a, y]) => R(c, a - 1, y, 3, 1, '#b8a8ff')); pts.forEach(([a, y]) => R(c, a, y, 1, 1, '#ffffff'));
    for (const k of [.35, .6]) { const [a, y] = pts[Math.floor(pts.length * k)], d = rnd(s + k * 90) < .5 ? -1 : 1; for (let j = 0; j < 7; j++) R(c, a + d * j, y + j * (j % 2 ? 1 : .8), 1, 1, '#c8bcff'); }
  }
  function hose(c, x0, y0, x1, y1, t, arc, n = 9) { for (let i = 0; i < n; i++) { const q = (t / 480 + i / n) % 1, x = lerp(x0, x1, q), y = lerp(y0, y1, q) - Math.sin(q * Math.PI) * arc; R(c, x, y, 2, 1 + (i & 1), i % 3 ? '#8fd8f4' : '#f0fcff'); } glow(c, x1, y1, 8, 6, '#a8d8e0', .4); }

  // ---------- small signs ----------
  const FL7 = ['...a...', '...ba..', '..bab..', '..bccb.', '.bccdb.', '.bcddcb', '.acddca', '..acca.', '...aa..'], FL5 = ['..a..', '.bab.', '.bcb.', 'bcdcb', 'acdca', '.aaa.'], BOLT = ['..ly', '.ly.', 'lyye', '.ye.', 'ye..', 'e...'];
  const IGC = { a: '#c83418', b: '#ff7a1a', c: '#ffc838', d: '#fff6c4', l: '#fff3b0', y: '#ffd23f', e: '#c8961a' };
  function igIcon(c, x, y, kind) {   // how a fire starts, 13x13: a bolt with a new flame, a lit match, or one flame
    if (kind === 'bolt') { pix(c, x + 1, y, BOLT, IGC); pix(c, x + 5, y + 5, FL5, IGC); R(c, x + 3, y + 11, 9, 1, '#6a4a2a'); R(c, x + 4, y + 11, 3, 1, '#a07c48'); }
    else if (kind === 'match') { pix(c, x + 3, y, FL7, IGC); R(c, x + 5, y + 8, 3, 2, '#a8302a'); R(c, x + 5, y + 8, 1, 1, '#e87a5a'); R(c, x + 6, y + 10, 1, 3, '#f0d8a0'); R(c, x + 7, y + 10, 1, 3, '#a8885a'); }
    else { pix(c, x + 3, y + 1, FL7, IGC); R(c, x + 1, y + 2, 1, 1, '#ffd23f'); R(c, x + 11, y + 4, 1, 1, '#ff7a1a'); R(c, x + 2, y + 10, 9, 2, '#6a4a2a'); R(c, x + 2, y + 10, 9, 1, '#a07c48'); }
  }
  function mapIcon(c, x, y) {   // area burned, 17x13: a little map with a black patch
    R(c, x, y, 17, 13, INK.line); R(c, x + 1, y + 1, 15, 11, '#2c6e3e'); const burnt = (a, b) => Math.hypot((a - 8) / 6, (b - 6) / 4) < .7 + .5 * noise(a * .6, b * .7);
    for (let b = 1; b < 12; b++) for (let a = 1; a < 16; a++) R(c, x + a, y + b, 1, 1, burnt(a, b) ? ((a + b) % 3 ? '#1c1418' : '#4a3a34') : (a * 3 + b * 5) % 7 < 2 ? '#8cc050' : (a + b) % 2 ? '#3c8a44' : '#246038'); R(c, x + 11, y + 4, 1, 1, '#ff8a2a'); R(c, x + 5, y + 9, 1, 1, '#ff8a2a');
  }
  const flakeS = (c, x, y, col = '#ffffff') => { R(c, x + 3, y, 1, 7, col); R(c, x, y + 3, 7, 1, col); for (const [a, b] of [[1, 1], [5, 1], [1, 5], [5, 5]]) R(c, x + a, y + b, 1, 1, col); };
  const sunS = (c, x, y) => { disc(c, x + 3, y + 3, 2, '#ffd23f'); R(c, x + 2, y + 2, 1, 1, '#fffbe0'); for (const [a, b] of [[3, -1], [3, 7], [-1, 3], [7, 3], [0, 0], [6, 0], [0, 6], [6, 6]]) R(c, x + a, y + b, 1, 1, '#ffb83a'); };
  const logS = (c, x, y, w = 12) => { R(c, x, y, w, 3, '#6a4424'); R(c, x, y, w, 1, '#b4824a'); R(c, x + w - 2, y, 2, 3, '#e0b878'); R(c, x + w - 1, y + 1, 1, 1, '#8a5a2b'); };
  function shares(c, p, bolts) {   // two bars, fires started and area burned: lightning from the left, people from the right
    panel(c, 0, 68, W, 40, 1); const k = .2 + .8 * ease(seg(p, 0, .4)), DIM = '#35525a', col = bolts ? '#ffce3a' : '#ff8430';
    [[45, 0], [81, 1]].forEach(([v, r]) => {
      const y = 74 + r * 17, bw = 124, x0 = 26, a = Math.round(bw * v / 100 * k), b = Math.round(bw * (100 - v) / 100 * k), ca = bolts ? col : DIM, cb = bolts ? DIM : col;
      if (r) mapIcon(c, 4, y - 2); else igIcon(c, 6, y - 2, bolts ? 'bolt' : 'match'); R(c, x0 - 1, y - 1, bw + 2, 11, INK.slot);
      const fill = (x, w, q) => { R(c, x, y, w, 9, q); R(c, x, y, w, 1, mix(q, '#fff6d0', .5)); R(c, x, y + 7, w, 2, mix(q, '#401408', .22)); for (let i = 0; i < w; i += 2) R(c, x + i + (r & 1), y + 6, 1, 1, mix(q, '#401408', .14)); }; fill(x0, a, ca); fill(x0 + bw - b, b, cb);
      const i1 = bolts ? '#7a5210' : '#7c9a9c', i2 = bolts ? '#7c9a9c' : '#7a2c0c'; if (a > 8) [[2, 0], [1, 1], [1, 2], [0, 3], [1, 3], [2, 3], [1, 4], [0, 5], [0, 6]].forEach(([dx, dy]) => R(c, x0 + 3 + dx, y + 1 + dy, 1, 1, i1)); if (b > 8) { const X = x0 + bw - 7; R(c, X + 1, y + 1, 2, 2, i2); R(c, X, y + 3, 4, 3, i2); R(c, X, y + 6, 1, 2, i2); R(c, X + 3, y + 6, 1, 2, i2); }
      txt(c, Math.round((bolts ? v : 100 - v) * k) + '%', 154, y - 1, col, 2, '#04090c');
    });
  }
  function meter(c, x, y, w, label, value, k, col) { panel(c, x, y, w, 44); txt(c, label, x + Math.floor((w - tw(label)) / 2), y + 4, INK.text); txt(c, value, x + Math.floor((w - tw(value, 2)) / 2), y + 12, mix(col, '#fff4d0', .45), 2, '#04090c'); bar(c, x + 5, y + 27, w - 10, 6, k, col); for (let i = 0; i < 5; i++) R(c, x + 6 + Math.round(i * (w - 13) / 4), y + 35, 1, i % 2 ? 1 : 2, INK.line); }

  // ---------- fire that crosses a grove, row by row ----------
  // o: rows, mood, ash: burnt land, x(j): where the front stands in row j, back(j): the slow edge upwind, h(j): flames, lean, dry, state(o, j)
  function front(c, t, o) {
    const n = o.rows.length;
    o.rows.forEach((rw, j) => { const xr = o.x(j), xl = o.back ? o.back(j) : -5, ya = j ? Math.round((o.rows[j - 1].y + rw.y) / 2) : 0, yb = j < n - 1 ? Math.round((rw.y + o.rows[j + 1].y) / 2) : H; if (xr > xl && o.ash) { const a = Math.max(0, Math.round(xl)), b = Math.min(W, Math.round(xr)); if (b > a) c.drawImage(o.ash, a, ya, b - a, yb - ya, a, ya, b - a, yb - ya); } });
    o.rows.forEach((rw, j) => {
      const xr = o.x(j), xl = o.back ? o.back(j) : -99, h = o.h(j);
      trees(c, rw, o.mood, z => { if (o.state) { const s = o.state(z, j); if (s !== undefined) return s; } if (z.x > xr + 1 || z.x < xl - 1) return 0; const d = Math.min(xr - z.x, z.x - xl); return d < 5 ? .5 : d < 13 ? 1 : 2; }, o.dry || 0);
      if (o.back && xl > -6 && h > 1) blaze(c, xl, xl + 6, rw.y, Math.min(8, h * .45), t, j + 9, .1, 4);
      if (h > 1 && xr > -8 && xr < W + 24) { const w = (o.deep || 13) * (.6 + .4 * j / n); lit(c, xr - w * .4, rw.y - h * .3, h * 1.5, (o.lit || .55), t); blaze(c, xr - w, xr, rw.y, h, t, j + 1, o.lean || 0, 4); }
    });
  }

  // ---------- a wall of earth, for looks underground ----------
  // layers: [[lower edge, [dark, mid, light, fleck], grain]]; o: { stones: y, roots, water }
  function wall(k, y0, layers, o = {}) {
    return memo('wl' + k, () => {
      const b = buf(), e = srand(k.length * 57 + 5), y1 = layers[layers.length - 1][0];
      for (let X = 0; X < W; X++) for (let y = y0; y < y1; y++) {
        let i = 0; while (i < layers.length - 1 && y > layers[i][0] + 3 * (noise(X * .06, i * 7 + 2) - .5)) i++; const C = layers[i][1], g = layers[i][2] || .3, v = noise(X * .08 + i * 9, y * g) * .6 + noise(X * .31, y * g * 1.7 + 4) * .4 + (bay(X, y) - .5) * .2; b.set(X, y, C[v > .68 ? 2 : v > .4 ? 1 : 0]);
        if (C[3] && noise(X * .5 + 9, y * .9 + i * 5) > .8) b.set(X, y, C[3]);
      }
      if (o.roots) for (let n = 0; n < o.roots; n++) { let X = e() * W, y = y0 + 1; const l = 8 + e() * 16, d = e() < .5 ? -1 : 1; for (let j = 0; j < l; j++) { b.set(X, y + j, o.rootc || '#8a5c38'); if (j < l * .4) b.set(X + 1, y + j, '#5a3826'); if (e() < .4) X += d * (e() < .8 ? 1 : -1); if (j > 4 && e() < .12) for (let q = 1; q < 5; q++) b.set(X - d * q, y + j + q * .7, o.rootc || '#8a5c38'); } }
      if (o.stones) for (let n = 0; n < 34; n++) { const X = e() * W, y = o.stones + 2 + e() * (y1 - o.stones - 4), w = 2 + e() * 5, h = 1 + w * .4; for (let j = 0; j < h; j++) for (let q = -w * .5; q < w * .5; q++) if (Math.hypot(q / (w * .5), (j - h / 2) / (h * .7)) < 1) b.set(X + q, y + j, j < 1 ? '#c0b49c' : q < 0 ? '#8c8478' : '#5c5650'); b.set(X + w * .2, y + h, '#2c2420'); }
      return b.done();
    });
  }
  const wetOf = (k, img, y0) => memo('wt' + k, () => { const [s, x] = mk(W, H); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = .56; for (let y = y0; y < H; y++) R(x, 0, y, W, 1, mix('#2484ac', '#103c68', (y - y0) / (H - y0))); return s; });
  function waterline(c, y, t, x0 = 0, x1 = W) {   // the water table: a bright, softly rocking edge with light sinking below it
    for (let x = x0; x < x1; x++) { const w = Math.round(Math.sin(x * .16 + t / 520) * .7); R(c, x, y + w, 1, 1, (x + Math.floor(t / 300)) % 9 < 6 ? '#8fe0f4' : '#e0fcff'); c.globalAlpha = .35; R(c, x, y + w + 1, 1, 2, '#5cb8dc'); c.globalAlpha = 1; }
    for (let i = 0; i < 9; i++) { const q = (t / (2600 + i * 210) + rnd(i)) % 1; c.globalAlpha = .5 * Math.sin(q * Math.PI); R(c, x0 + rnd(i + 4) * (x1 - x0 - 8), y + 5 + rnd(i + 9) * Math.max(4, H - y - 16), 3 + rnd(i) * 5, 1, '#7cc8e8'); } c.globalAlpha = 1;
  }
  function coals(c, cx, cy, rx, ry, n, t, k = 1, s = 0) {   // smouldering: a heart of ember in the dark, no flames
    glow(c, cx, cy, rx * 1.9, ry * 1.9, '#b83c10', .6 * k); glow(c, cx, cy, rx * 1.2, ry * 1.2, '#ff7a20', (.5 + .12 * Math.sin(t / 240)) * k);
    for (let i = 0; i < n * k; i++) { const a = rnd(i + s) * 6.283, q = Math.sqrt(rnd(i + s + 50)), pu = .5 + .5 * Math.sin(t / 210 + i * 1.9); R(c, cx + Math.cos(a) * q * rx, cy + Math.sin(a) * q * ry, 1 + (i % 3 === 0), 1, pu > .75 ? '#fff0a0' : pu > .5 ? '#ffc030' : pu > .22 ? '#ff7a1a' : '#b02c14'); }
  }

  // ---------- 1. Fire Weather Index ----------
  const fwi = loop(5200, (c, t, p) => {
    let L = ease(seg(p, .06, .74)); if (p > .92) L = 1 - ease(seg(p, .92, 1));
    c.drawImage(backdrop('day', 50, { k: 'fwi', sun: [104, 20, 5], clouds: [[-8, 47, 70, 26, 5], [118, 50, 80, 30, 11]] }), 0, 0); veil(c, L, backdrop('heat', 50, { k: 'fwi', sun: [104, 20, 9] }));
    c.drawImage(land('day', 50, 96, { k: 'fwi' }), 0, 0); veil(c, L, land('heat', 50, 96, { k: 'fwi' }));
    const g = grove('fwi', -4, 196, [[56, 9, 14, 5, 'sssp'], [66, 14, 20, 12, 'ssap'], [80, 20, 28, 27, 'sspa'], [95, 28, 36, 44, 'sps']]); g.forEach((r, i) => trees(c, r, 'day', z => (i > 2 && z.x > 56 && z.x < 92 ? -1 : 0), L));
    air(c, t, 0, 146, 48, 78, 2 + Math.round(L * 5), .3 + .5 * L); grades(c, 'day', 'heat', L, t, { beams: [[20, 16], [64, 24]] }); motes(c, t, L > .5 ? 'ash' : 'pollen', 14, 40, 96);
    const tc = Math.round(12 + 23 * L), rh = Math.round(85 - 70 * L); meter(c, 4, 4, 36, 'TEMP', tc + 'C', .12 + .82 * L, '#ec5030'); meter(c, 43, 4, 42, 'HUMIDITY', rh + '%', rh / 100, '#3b9bd9');
    panel(c, 142, 3, 47, 102); const li = Math.min(4, Math.floor(L * 5));
    for (let i = 0; i < 5; i++) { const y = 85 - i * 19, on = i <= li, col = on ? FWI[i] : mix(FWI[i], INK.bg, .74); R(c, 154, y - 1, 18, 17, INK.slot); R(c, 155, y, 16, 15, col); R(c, 155, y, 16, 1, mix(col, '#fff6d0', on ? .55 : .15)); R(c, 155, y + 12, 16, 3, mix(col, '#1c0c20', .25)); if (on) for (let q = 0; q < 16; q += 2) R(c, 155 + q, y + 11, 1, 1, mix(col, '#1c0c20', .2)); if (i === li) { glow(c, 163, y + 7, 22, 18, FWI[i], .4 + .15 * Math.sin(t / 220)); } }
    const y = Math.round(96 - L * 82); for (let i = 0; i < 4; i++) R(c, 149 + i, y - 3 + i, 1, 7 - 2 * i, i ? INK.hi : '#fff4c8'); logS(c, 173, 98, 13); glow(c, 179, 92 - L * 10, 12 + L * 12, 14 + L * 18, '#c8501a', .7); flame(c, 179, 98, 5 + L * 26, t); flame(c, 176, 99, 3 + L * 12, t, 3); flame(c, 183, 99, 3 + L * 10, t, 6);
  });

  // ---------- 2. Wind ----------
  const wind = loop(5000, (c, t, p) => {
    const k = lerp(.06, 1, seg(p, 0, .88)), x0 = 62, xr = x0 + k * 122, xl = x0 - k * 24, gy = 90, F = [.55, .8, 1, .92];
    c.drawImage(backdrop('gold', 40, { k: 'wind', sun: [34, 20, 5], clouds: [[60, 38, 74, 22, 8], [-20, 36, 50, 14, 3], [140, 40, 70, 26, 21]] }), 0, 0); c.drawImage(land('gold', 40, gy, { k: 'wind' }), 0, 0);
    plume(c, xr - 12, 56, t, { n: 20, h: 58, dx: 96, r0: 4, r1: 13, a: 'soot', b: 'mid', warm: 1, sp: 3000, al: .85, bend: 1.1 });
    front(c, t, { rows: grove('wind', -2, 196, [[47, 9, 13, 5, 's'], [58, 13, 18, 9, 'sssp'], [72, 19, 26, 14, 'ssp'], [88, 25, 33, 21, 'sss']]), mood: 'gold', ash: land('gold', 40, gy, { k: 'windash', ramp: ASH }), x: j => x0 + (xr - x0) * F[j], back: j => x0 - (x0 - xl) * F[j], h: j => 12 + j * 6, lean: .8, deep: 18 });
    embers(c, xr - 14, xr, 74, 44, t, 16, 34); air(c, t, 0, W, 14, 66, 7, .6); grade(c, 'gold', t, { beams: [[4, 18]] }); lit(c, xr - 8, 78, 26, .5, t);
    tag(c, 'WIND', 78, 5); arrow(c, 107, 9, 34, 0, '#fff4d8');
    R(c, x0 - 1, 93, 3, 12, '#0a1c22'); R(c, x0, 94, 1, 10, '#fff4d8'); arrow(c, x0 + 3, 98, Math.min(122, xr - x0 - 3), 0, '#ff8a2a'); arrow(c, x0 - 3, 98, x0 - xl - 3, 2, '#ffd23f');
  });

  // ---------- 2b. Spot fires: an ember jumps the river ----------
  const spot = loop(6000, (c, t, p) => {
    const gy = 93, lx = 148, ly = 82, fly = seg(p, .1, .46), landed = p >= .46, g = ease(seg(p, .54, .94)), A = y => lerp(112, 62, Math.pow(seg(y, 46, gy), 1.15)) + Math.sin(y * .16) * 2.5, B = y => lerp(115, 106, seg(y, 46, gy)) + Math.sin(y * .13 + 1) * 3;
    c.drawImage(backdrop('dusk', 45, { k: 'spot', sun: [168, 34, 5], clouds: [[120, 40, 70, 18, 13]] }), 0, 0); c.drawImage(land('dusk', 45, gy, { k: 'spot' }), 0, 0); strip(c, land('dusk', 45, gy, { k: 'spotash', ramp: ASH }), 0, 62);
    plume(c, 34, 50, t, { n: 24, h: 52, dx: 120, r0: 7, r1: 16, a: 'soot', b: 'mid', warm: 1.5, sp: 5200, al: .9, bend: 1.05, w: 14 });
    const L = grove('spotL', -3, 104, [[50, 10, 14, 6, 's'], [62, 16, 22, 9, 's'], [76, 22, 30, 13, 's'], [91, 28, 36, 15, 's']]), Q = grove('spotR', 108, 196, [[50, 9, 13, 5, 's'], [60, 13, 19, 8, 'ssp'], [74, 19, 26, 13, 'ssp'], [91, 25, 34, 19, 's']]);
    lit(c, 28, 60, 52, .8, t);
    L.forEach((r, j) => { const r1 = { y: r.y, list: memo('sl' + j, () => r.list.filter(z => z.x < A(z.y) - 5)) }; for (const z of r1.list) if (z.z < .55) { tree(c, 'spruce', z.x, z.y, z.h, pal('spruce', 'dusk', 0, 1), z.s, 0); torch(c, z.x, z.y, z.h, .75 + z.z * .4, t, z.s, .4, .17); } trees(c, r1, 'dusk', z => (z.z < .55 ? -1 : 1), 0, 0); });
    blaze(c, 0, 56, gy - 1, 10, t, 4, .3, 6);
    Q.forEach((r, j) => {
      trees(c, { y: r.y, list: memo('sq' + j, () => r.list.filter(z => z.x > B(z.y) + 5)) }, 'dusk', z => (landed && Math.hypot(z.x - lx, (z.y - ly) * 2) < g * 26 - 5 ? 1 : 0));
      if (landed && j > 1) { const w = g * 21 * (j === 2 ? 1 : .62); if (p > .54) { lit(c, lx, ly - 8, 10 + g * 24, .7 * g, t); blaze(c, lx - w, lx + w, j === 2 ? 80 : 90, 4 + g * 20, t, 20 + j, .15, 5); } }
    });
    mirror(c, A, B, 48, H, t, { mood: 'dusk', deep: '#144a5c', glint: '#ffd8a0', n: 34, k: 1.05 });
    for (let y = 48; y < gy; y++) { R(c, A(y) - 1, y, 1, 1, '#c89a58'); R(c, B(y), y, 1, 1, '#a87c4c'); }
    if (landed) { if (p > .54) plume(c, lx + 3, ly - 8 - g * 10, t, { n: 12, h: 44, dx: 30, r0: 2 + g * 2, r1: 4 + g * 6, a: 'soot', b: 'mid', warm: g, s: 5, al: .9 }); else plume(c, lx, ly, t, { n: 6, h: 14, dx: 5, r0: 1, r1: 2, a: 'pale', b: 'white', sp: 1500 }); }
    grade(c, 'dusk', t); lit(c, 26, 66, 44, .45, t); embers(c, 6, 60, 60, 50, t, 26, 62);
    const at = k => [lerp(40, lx, k), (1 - k) * (1 - k) * 44 + 2 * (1 - k) * k * -22 + k * k * ly];
    if (landed) { for (let i = 2; i < 40; i++) if (i % 2) { const [x, y] = at(i / 40); c.globalAlpha = .75 * seg(p, .46, .52); R(c, x, y, 2, 1, '#ffd23f'); } c.globalAlpha = 1; if (p < .58) { glow(c, lx, ly, 12, 9, '#ff8a2a', .8); R(c, lx - 1, ly - 1, 3, 2, Math.floor(t / 120) % 2 ? '#ff7a1a' : '#ffd23f'); } }
    else if (p > .1) { for (let j = 12; j >= 1; j--) { const k = fly - j * .016; if (k < 0) continue; const [x, y] = at(k); R(c, x, y, j < 5 ? 2 : 1, 1, j < 3 ? '#ffb02e' : j < 6 ? '#ff6a1a' : j < 9 ? '#a8301a' : '#6a4a48'); } const [x, y] = at(fly); glow(c, x, y, 16, 14, '#ff7a20', .9); R(c, x - 1, y - 1, 4, 3, '#ff7a1a'); R(c, x, y - 1, 2, 2, '#fff0a0'); }
    tag(c, 'RIVER', 71, 96); tag(c, 'WIND', 127, 4); arrow(c, 156, 8, 28, 0, '#fff4d8'); air(c, t, 70, W, 14, 40, 4, .4);
  });

  // ---------- 3. Lightning ----------
  const lightning = loop(5000, (c, t, p) => {
    const ST = [[.08, 28, 1, 51], [.2, 64, 2, 56], [.32, 100, 3, 52]]; let fl = 0; ST.forEach(([s]) => { if (p >= s && p < s + .07) fl = Math.max(fl, 1 - (p - s) / .07); });
    c.drawImage(backdrop('storm', 42, { k: 'light', clouds: [[90, 38, 110, 22, 17], [-10, 27, 74, 34, 4], [44, 26, 84, 34, 9]], amp: 11 }), 0, 0); c.drawImage(land('storm', 42, 63, { k: 'light', y1: 68 }), 0, 0);
    for (let i = 0; i < 34; i++) { const q = (t / 520 + rnd(i)) % 1; c.globalAlpha = .22; R(c, rnd(i + 3) * 122 - q * 4, 26 + q * 30, 1, 3, '#c8d0f0'); } c.globalAlpha = 1;
    if (fl) { c.globalCompositeOperation = 'screen'; c.globalAlpha = fl * .4; R(c, 0, 0, W, 68, '#8c84d8'); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    const g = grove('light', -2, 128, [[47, 7, 10, 4.5, 's'], [54, 10, 14, 7, 'ssp'], [63, 13, 18, 11, 's']]);
    ST.forEach(([s, x, i, y]) => { if (p >= s && p < s + .06) bolt(c, x, 18, y, i); });
    g.forEach((r, j) => { trees(c, r, 'storm', z => { let b = 0; ST.forEach(([s, x]) => { const q = seg(p, s + .03, s + .55); if (Math.abs(z.x - x) < q * 11 - 1) b = 1; }); return b; }); ST.forEach(([s, x, i, y]) => { const q = seg(p, s + .01, s + .5); if (q > 0 && j === (y > 54 ? 1 : 0)) { lit(c, x, y - 4, 12 + q * 12, .8 * q, t); blaze(c, x - 2 - q * 8, x + 2 + q * 8, y + 2, 5 + q * 11, t, i, .15, 4); } }); });
    ST.forEach(([s, x, i, y]) => { const q = seg(p, s + .03, s + .3); if (q > 0) plume(c, x + 2, y - 8, t, { n: 9, h: 30, dx: 14, r0: 2, r1: 6, a: 'soot', b: 'mid', warm: 1, s: i, al: .8 * q }); });
    [[140, 2, 58], [174, 1, 57], [156, 0, 63]].forEach(([x, r, y], i) => cabin(c, x, y, r, .8, i, t)); plume(c, 161, 42, t, { n: 8, h: 26, dx: 9, r0: 1, r1: 3, a: 'mid', b: 'pale', s: 9, al: .6 }); tree(c, 'spruce', 187, 64, 18, pal('spruce', 'storm'), 5); tree(c, 'spruce', 131, 60, 14, pal('spruce', 'storm'), 8);
    grade(c, 'storm', t, { y1: 68 }); for (let x = 108; x < 142; x += 4) R(c, x, 65, 2, 1, INK.hi); R(c, 107, 63, 1, 5, INK.hi); R(c, 143, 63, 1, 5, INK.hi); shares(c, p, true);
  });

  // ---------- 4. Human-caused ----------
  const human = loop(5600, (c, t, p) => {
    const gy = 62, cx = 46, land0 = 66, on = p >= .22, burn = seg(p, .24, .6), xr = lerp(land0, 106, burn), xl = lerp(land0, 57, seg(p, .24, .5));
    c.drawImage(backdrop('dusk', 40, { k: 'human', sun: [96, 29, 5], clouds: [[-10, 34, 60, 15, 6], [124, 36, 80, 20, 12]], amp: 13 }), 0, 0); c.drawImage(land('dusk', 40, gy, { k: 'human', y1: 68, light: [80, 54, 60, 14] }), 0, 0); if (on) c.drawImage(land('dusk', 40, gy, { k: 'humash', ramp: ASH, y1: 68 }), Math.round(xl), 52, Math.max(0, Math.round(xr - xl)), 16, Math.round(xl), 52, Math.max(0, Math.round(xr - xl)), 16);
    const g = grove('human', -3, 40, [[48, 10, 14, 6, 's'], [56, 15, 21, 10, 'sp'], [63, 18, 26, 18, 's']]); g.forEach(r => trees(c, r, 'dusk', z => (z.x > 28 && z.y > 58 ? -1 : 0))); trees(c, grove('human2', 106, 196, [[48, 10, 15, 6, 's']])[0], 'dusk');
    for (let i = 0; i < 58; i++) { const x = 56 + rnd(i) * 51, y = 52 + rnd(i + 70) * 11, h = 2 + rnd(i + 9) * 3; if (on && x > xl && x < xr - 1) { R(c, x, y - 1, 1, 1, '#1c1414'); continue; } R(c, x, y - h, 1, h, i % 3 ? '#a08438' : '#6c6030'); R(c, x, y - h, 1, 1, '#f4d478'); }   // dry grass
    [[133, 0, 57], [152, 1, 60], [174, 2, 58]].forEach(([x, r, y], i) => cabin(c, x + 6, y, r, .8, i, t));
    [[109, 19, 57], [116, 24, 62], [125, 18, 59]].forEach(([x, h, y], i) => { const k = seg(p, .6 + i * .05, .8 + i * .05); tree(c, 'spruce', x, y, h, pal('spruce', 'dusk', 0, k * .8), i + 3); if (k > 0) { lit(c, x, y - 8, 16, k * .6, t); torch(c, x, y, h, k, t, i, .1, .16); } });
    lit(c, cx, gy - 5, 17, .85, t); person(c, 34, gy, '#3b7fc4'); R(c, 25, gy - 3, 6, 3, '#5a3a24'); R(c, 25, gy - 3, 6, 1, '#a8784a');
    R(c, cx - 4, gy - 2, 9, 1, '#8a5c34'); flame(c, cx - 2, gy - 1, 8, t, 4); flame(c, cx + 2, gy - 1, 7, t, 7); flame(c, cx, gy - 1, 12 + Math.sin(t / 200), t, 1); [-6, -3, 2, 5].forEach(s => { R(c, cx + s, gy - 2, 3, 2, '#5c5c60'); R(c, cx + s, gy - 2, 2, 1, '#c8b4a0'); }); embers(c, cx - 2, cx + 3, gy - 9, 26, t, 7, 9, 3);
    if (p > .05 && !on) { const k = seg(p, .05, .19), at = q => [lerp(cx + 1, land0, q), lerp(gy - 10, gy - 3, q) - Math.sin(q * Math.PI) * 13]; for (let j = 5; j > 0; j--) if (k < 1 && k - j * .035 > 0) { const [x, y] = at(k - j * .035); R(c, x, y, 1, 1, j > 3 ? '#8a2c1a' : '#ff7a1a'); } const [x, y] = at(k); glow(c, x, y, 10, 8, '#ff7a20', .8); R(c, x, y, 2, 2, '#ffb02e'); R(c, x, y, 1, 1, '#fffbe0'); }
    if (on) { lit(c, xr - 4, gy - 5, 17, .6 * (1 - .4 * burn), t); if (burn < 1) { blaze(c, xr - 9, xr, 56, 6, t, 2, .4, 3); blaze(c, xr - 8, xr + 1, gy, 9, t, 3, .4, 3); } if (xl > 58) blaze(c, xl, xl + 4, gy, 5, t, 5, -.2, 3); for (let i = 0; i < 9; i++) if (rnd(i + Math.floor(t / 260)) > .4) R(c, lerp(xl, xr, rnd(i + 30)), 54 + rnd(i + 60) * 8, 1, 1, i % 2 ? '#ff7a1a' : '#c03a18'); plume(c, (xl + xr) / 2, gy - 6, t, { n: 12, h: 46, dx: 34, r0: 2, r1: 8, a: 'mid', b: 'pale', warm: 1, s: 3, al: .75 * seg(p, .22, .4) }); }
    grade(c, 'dusk', t, { y1: 68 }); shares(c, p, false);
  });

  // ---------- 5. Crown fire ----------
  const crown = loop(6400, (c, t, p) => {
    const gy = 94, s2 = seg(p, .3, .55), s3 = seg(p, .58, .8), hot = s2 * .25 + s3 * .75, sf = 107;   // the surface fire already burns under the trees; the story is how it climbs
    c.drawImage(backdrop('dusk', 56, { k: 'crown', sun: [150, 34, 6], clouds: [[-6, 40, 70, 24, 6], [110, 44, 90, 22, 15]] }), 0, 0); veil(c, hot, backdrop('fire', 56, { k: 'crown', clouds: [[-6, 40, 90, 34, 6], [80, 40, 120, 36, 15]] })); c.drawImage(land('dusk', 56, gy, { k: 'crown', y1: 97 }), 0, 0); strip(c, land('dusk', 56, gy, { k: 'crownash', ramp: ASH, y1: 97 }), 0, sf - 8);
    if (s3 > 0) plume(c, 96, 44, t, { n: 20, h: 44, dx: 50, r0: 8, r1: 17, a: 'soot', b: 'mid', warm: 2, al: s3 * .85, w: 60, sp: 4200 });
    grove('crown', -2, 196, [[62, 14, 20, 6, 's'], [72, 20, 28, 12, 's']]).forEach((r, j) => { if (s3 > .3) { const w = seg(s3, .3, 1); blaze(c, 96 - w * 88, 96 + w * 88, r.y - 2, 26 * w, t, j, .1, 6); } trees(c, r, 'dusk', z => (s3 > .4 && Math.abs(z.x - 96) < (s3 - .3) * 130 ? 1 : 0)); });
    lit(c, 60, gy - 6, 44, .5 + .3 * s3, t); blaze(c, 14, 88, gy - 9, 6, t, 8, .2, 6);
    const T = [[18, 48, 91], [46, 60, 88], [146, 62, 88], [178, 52, 92], [96, 84, gy]];
    T.forEach(([x, h, y], i) => { const mid = i === 4, b = mid ? s2 * .3 + s3 : s3 > .75 ? 1 : s3 * .6, g = bigSpruce(h, pal('spruce', 'dusk', 0, Math.min(1, b)), i + 1); c.globalAlpha = .4; c.drawImage(ART.castShadow(g), x - (g.width >> 1), y - 1); c.globalAlpha = 1; c.drawImage(g, x - (g.width >> 1), y - g.height + 2); if (!mid) torch(c, x, y, h, seg(s3, [.55, .3, .4, .65][i], 1), t, i * 9, .1, .16); });
    for (let y = 0; y < 34; y += 4) { const s = (y / 4) % 2 ? 1 : -1, on = s2 > 0 && y < s2 * 40; for (let d = 0; d < 8; d++) { const X = 96 + s * (3 + d), Y = 90 - y + Math.floor(d / 3); R(c, X, Y, 1, 1, on ? (d + Math.floor(t / 90)) % 2 ? '#ff7a1a' : '#ffd23f' : d % 2 ? '#a09078' : '#c8b898'); } }   // dead lower branches
    if (s2 > 0) { lit(c, 96, 90 - s2 * 24, 26, .6 * s2, t); for (let y = 0; y < s2 * 42; y += 4) for (const s of [-1, 1]) flame(c, 96 + s * (5 + rnd(y) * 5) * (1 - y / 90), gy - y, 8 + rnd(y + s) * 6, t, y + s); } torch(c, 96, gy, 84, s3, t, 3, .05, .19); if (s3 > 0) lit(c, 96, 40, 62, s3 * .7, t);
    blaze(c, 22, sf, gy, 8, t, 2, .3, 4); const back = seg(s3, .15, .95) * 90;
    [[134, 0], [119, 2]].forEach(([x0, k]) => { const x = x0 + back; if (x > W + 6) return; if (s3 <= .05) hose(c, x - 6, 85 + k, sf - 2, gy - 3, t, k ? 11 : 6); person(c, x, gy + k - 1, '#e8b020', false, true); if (s3 <= .05) R(c, x - 6, 85 + k, 4, 2, '#34343c'); else { R(c, x - 1, 67, 3, 7, '#0a2229'); R(c, x, 67, 1, 5, '#ffd23f'); R(c, x, 73, 1, 1, '#ffd23f'); } });
    embers(c, 40, 150, 70, 60, t, Math.round(6 + s3 * 30), 24); grades(c, 'dusk', 'fire', hot, t, { y1: 97 });
    panel(c, 0, 96, W, 12, 1); const cur = s3 > 0 ? 2 : s2 > 0 ? 1 : 0; [['SURFACE', 18], ['LADDER', 84], ['CROWN', 152]].forEach(([w, x], i) => { txt(c, w, x, 100, i === cur ? '#ffd23f' : '#5c7c7c'); if (i < 2) for (let q = 0; q < 3; q++) R(c, [62, 125][i] + q * 4, 102, 2, 1, i < cur ? '#ff8a2a' : '#35525a'); });
  });

  // ---------- 6. Prescribed burn ----------
  const rxburn = loop(6400, (c, t, p) => {
    const A = p < .5, a = ease(seg(p, .04, .44)), b = seg(p, .52, .94), hot = seg(p, .49, .56), gy = 92, xf = A ? 98 + a * 98 : 196, xw = A ? -20 : lerp(-8, 112, cl(b * 1.2));
    c.drawImage(backdrop('day', 46, { k: 'rx', clouds: [[26, 38, 62, 20, 7], [104, 42, 62, 22, 16]] }), 0, 0); veil(c, hot, backdrop('heat', 46, { k: 'rx', sun: [44, 20, 7] })); c.drawImage(land('day', 46, gy, { k: 'rx' }), 0, 0); veil(c, hot, land('heat', 46, gy, { k: 'rx' }));
    const ash = land('day', 46, gy, { k: 'rxash', ramp: ['#1c2018', '#34301f', '#54492c', '#84703c'] }), blk = land('day', 46, gy, { k: 'rxblk', ramp: ASH }); if (xf > 98) { strip(c, ash, 98, xf); } if (xw > 0) strip(c, blk, 0, Math.min(98, xw));
    const L = grove('rxL', -2, 95, [[52, 11, 15, 5, 's'], [62, 15, 20, 8, 's'], [76, 20, 27, 11, 's'], [91, 25, 33, 15, 's']]), Q = grove('rxR', 102, 194, [[53, 14, 18, 13, 'p'], [64, 19, 24, 19, 'p'], [77, 25, 31, 24, 'p'], [90, 32, 38, 34, 'p']]);
    if (!A && xw > 4) plume(c, Math.min(xw, 92) - 14, 58, t, { n: 18, h: 56, dx: 60, r0: 5, r1: 14, a: 'soot', b: 'mid', warm: 1.5, al: .9 * (1 - seg(b, .86, .98)) + .1 });
    for (let i = 0; i < 70; i++) { const x = rnd(i) * W, y = lerp(56, gy - 1, rnd(i + 40)), here = x < 98 ? x > xw : x > xf; if (!here) continue; if (i % 7 === 0) { R(c, x, y, 6, 1, '#b48a58'); R(c, x, y + 1, 6, 1, '#4a3020'); } else { R(c, x, y - 2, 1, 2, '#c09a50'); R(c, x + 1, y - 1, 1, 1, '#7a5a34'); } }   // litter, dead wood
    [0, 1, 2, 3].forEach(j => {
      trees(c, L[j], 'day', z => (z.x < xw - 3 ? (z.x < xw - 12 ? 2 : 1) : 0), hot * .5); trees(c, Q[j], 'day', null, hot * .3); const y = L[j].y;
      if (A && a > 0 && a < 1) { lit(c, xf - 5, y - 2, 10, .4, t); blaze(c, xf - 9, xf, y, 6 + j, t, j, .2, 4); plume(c, xf - 6, y - 5, t, { n: 6, h: 20, dx: 9, r0: 1, r1: 4, a: 'pale', b: 'white', s: j, al: .4 }); }
      if (!A && b > 0) { const x = Math.min(xw, 96); if (xw < 98) { lit(c, x - 8, y - 14, 30, .55, t); blaze(c, x - 20, x, y, 20 + j * 7, t, j, .5, 4); } else { const h = lerp(20, 5, seg(xw, 97, 106)) * (1 - seg(b, .84, .96)); lit(c, xw - 4, y - 3, h * 1.6, .5, t); blaze(c, xw - 10, xw, y, h, t, j, .4, 4); } }
    });
    if (A && a > 0 && a < 1) { person(c, xf - 20, gy - 1, '#c0563a', true, true); glow(c, xf - 16, gy - 11, 9, 8, '#ff8a2a', .7); } if (!A) embers(c, xw - 20, xw, 66, 44, t, 20, 40);
    for (let y = 32; y < gy; y += 4) { R(c, 98, y, 1, 2, '#fff4d8'); R(c, 99, y, 1, 2, '#0a2229'); } grades(c, 'day', 'heat', hot, t, { beams: [[112, 18], [150, 10]] });
    thermo(c, 4, 4, 26, lerp(.2, .92, hot)); panel(c, 19, 4, 13, 13); if (hot < .5) flakeS(c, 22, 7, '#d8f4ff'); else sunS(c, 22, 7); const fu = A ? 1 - .75 * a : .25; panel(c, 170, 3, 18, 58); bar(c, 174, 7, 10, 42, fu, mix('#5aae4a', '#ec5030', fu), true); logS(c, 173, 53);
  });

  // ---------- 7. Regrowth: a simple, linear 0-60 year timeline ----------
  const GROW = [[8, 86, 'aspen'], [20, 62, 'spruce'], [29, 88, 'pine'], [38, 70, 'aspen'], [47, 82, 'spruce'], [56, 58, 'aspen'], [62, 74, 'pine'], [72, 88, 'aspen'], [80, 63, 'spruce'], [86, 78, 'aspen'], [98, 59, 'pine'], [103, 86, 'spruce'], [112, 70, 'aspen'], [121, 64, 'spruce'], [127, 88, 'pine'], [137, 76, 'aspen'], [145, 60, 'aspen'], [151, 84, 'spruce'], [160, 69, 'pine'], [168, 88, 'aspen'], [174, 62, 'spruce'], [181, 77, 'pine'], [189, 87, 'spruce'], [2, 72, 'spruce'], [92, 90, 'aspen'], [118, 57, 'spruce']].concat(Array.from({ length: 22 }, (_, i) => [Math.round(rnd(i + 400) * 190), Math.round(55 + rnd(i + 440) * 24), i % 5 < 3 ? 'spruce' : i % 5 === 3 ? 'pine' : 'aspen'])).sort((a, b) => a[1] - b[1]);
  const regrowth = loop(10000, (c, t, p) => {
    const Y = 60 * seg(p, .08, .9), smk = 1 - seg(p, .02, .13), green = seg(Y, .3, 4), old = seg(Y, 32, 58), gy = 89, hz = 46;   // Y: years since the fire
    const o = { k: 'grow', sun: [140, 24, 5], clouds: [[-8, 40, 80, 26, 5], [84, 42, 60, 20, 12], [142, 44, 70, 30, 19]] }; c.drawImage(backdrop('day', hz, o), 0, 0); veil(c, old * .8, backdrop('gold', hz, o)); veil(c, smk, backdrop('fire', hz, { k: 'grow', clouds: [[-8, 40, 120, 34, 5], [84, 42, 120, 34, 12]] }));
    c.drawImage(land('day', hz, gy, { k: 'growash', ramp: ASH, y1: 92 }), 0, 0); veil(c, green, land('day', hz, gy, { k: 'grow', y1: 92 })); veil(c, old * .7, land('gold', hz, gy, { k: 'grow', y1: 92 }));
    if (smk > 0) [30, 90, 150].forEach((x, i) => plume(c, x, 78, t, { n: 10, h: 60, dx: 24, r0: 2, r1: 11, a: 'mid', b: 'pale', s: i * 7, al: .7 * smk, warm: 1 - seg(p, .02, .07) }));
    const items = [];
    [[15, 80, 30], [50, 66, 22], [84, 86, 34], [116, 72, 26], [150, 90, 34], [178, 68, 24], [64, 90, 28], [134, 60, 18], [34, 58, 17]].forEach(([x, y, h], i) => items.push([y - .5, () => { const f = 5 + i * 1.7, k = ease(seg(Y, f, f + 1.6)), gone = seg(Y, f + 9, f + 18), a = (1 - gone); if (a <= 0) return; c.globalAlpha = a; if (k <= 0) tree(c, 'snag', x, y, h, null, i, 0); else { const g = ART.snag(h, i); c.save(); c.translate(x, y); c.rotate(k * 1.5 * (i % 2 ? 1 : -1)); c.drawImage(g, -5, -g.height + 1); c.restore(); } c.globalAlpha = 1; }]));
    const fw = seg(Y, .5, 2.8) * (1 - seg(Y, 11, 23));
    if (fw > 0) for (let i = 0; i < 120; i++) { const y = lerp(50, gy, Math.pow(rnd(i + 200), .8)), s = .4 + .6 * (y - 50) / 38, x = rnd(i) * W, h = Math.round(fw * (5 + rnd(i + 30) * 5) * s); if (h < 1 || noise(x * .05, y * .08) < .3) continue; items.push([y, () => { const X = Math.round(x + Math.sin(t / 700 + x * .1) * .5 * s); R(c, X, y - h, 1, h, '#3f7a3a'); if (s > .7) { R(c, X - 1, y - h * .4, 1, 1, '#6cb048'); R(c, X + 1, y - h * .3, 1, 1, '#2c5e34'); } if (h > 2) { R(c, X, y - h - 1, 1, Math.max(2, h * .55), '#d0489c'); R(c, X - (s > .6 ? 1 : 0), y - h, 1, Math.max(1, h * .4), '#f48cc8'); R(c, X, y - h - 2, 1, 1, '#ffd0ec'); if (s > .75) R(c, X + 1, y - h + 1, 1, h * .3, '#9c3080'); } }]); }
    GROW.forEach(([x, y, kind], i) => items.push([y, () => {   // aspen resprouts from roots in year 1 and shoots up; pine and spruce start as seedlings and end tallest
      const s = .45 + .55 * (y - 56) / 32, as = kind === 'aspen'; if (Y < (as ? 1 : 2) + rnd(i) * 2) return; const h = Math.round(s * (as ? lerp(3, 30 + i % 3 * 3, 1 - (1 - seg(Y, 1, 20)) ** 2) : lerp(2, 50 + i % 3 * 6, seg(Y, 2, 60) ** 1.1)));
      if (h > 7) { tree(c, kind, x, y, h, pal(kind, 'day'), i + 1); return; } const L = as ? ['#a8dc60', '#5ca84a'] : ['#5c9c54', '#1f5c40']; R(c, x, y - h, 1, h, '#5a3a24'); R(c, x - 1, y - h, 2, 1, L[0]); R(c, x + 1, y - h + 1, 1, 1, L[1]); if (h > 3) { R(c, x - 1, y - h + 2, 3, 1, L[1]); R(c, x - 1, y - h + 2, 1, 1, L[0]); } if (as && h > 3) for (const d of [-3, 3]) { R(c, x + d, y - h * .6, 1, h * .6, '#5a3a24'); R(c, x + d - 1, y - h * .6, 2, 1, L[0]); }
    }]));
    if (p < .06) { const f = 1 - seg(p, .025, .06); [56, 68, 88].forEach((y, j) => items.push([y + .1, () => { lit(c, 96, y - 6, 60, f * .6, t); blaze(c, -2, 194, y, (10 + j * 7) * f, t, j, .2, 7); }])); }
    items.sort((a, b) => a[0] - b[0]).forEach(i => i[1]());
    if (Y > 6) { for (let i = 0; i < 5; i++) { const x = (t * .012 + i * 7 + (i % 2) * 3) % 230 - 20, y = 16 + i * 2 + Math.sin(t / 900 + i) * 2, f = Math.floor(t / 170 + i) % 2; c.globalAlpha = seg(Y, 6, 9) * .8; R(c, x, y, 1, 1, '#1c3444'); R(c, x - 1, y - f, 1, 1, '#1c3444'); R(c, x + 1, y - f, 1, 1, '#1c3444'); } c.globalAlpha = 1; }
    if (smk > 0) grade(c, 'fire', t, { k: smk, y1: 92 }); grades(c, 'day', 'gold', old, t, { k: 1, y1: 92, beams: Y > 3 ? [[70, 16], [100, 26], [150, 12]] : null }); if (Y > 1.5) motes(c, t, 'pollen', 18, 40, 88);
    if (p < .15) {   // the fire's first year: heat opens the cones, seeds fall onto the ash
      c.globalAlpha = 1 - seg(p, .135, .15); const q = c.globalAlpha; panel(c, 143, 4, 45, 46, .95 * q); c.globalAlpha = q; const o1 = seg(p, 0, .07), cx = 165; R(c, 145, 9, 40, 2, '#7a4a2c'); R(c, 145, 9, 40, 1, '#b4784a'); cone(c, cx, 11, o1, 7); if (p < .075) { flame(c, cx - 11, 48, 9, t, 1); flame(c, cx + 11, 48, 11, t, 2); flame(c, cx + 2, 48, 8, t, 4); glow(c, cx, 44, 20, 12, '#c8501a', .6 * q); }
      c.globalAlpha = q; for (let i = 0; i < 5; i++) { const a = seg(p, .045 + i * .015, .095 + i * .012); if (a > 0 && a < 1) seedS(c, cx - 8 + i * 4 + Math.sin(a * 10 + i) * 2, 28 + a * 18, t, i); } c.globalAlpha = 1;
    }
    const stage = p < .05 ? 'FIRE' : Y < 1 ? 'ASH' : Y < 10 ? 'FIREWEED' : Y < 45 ? 'YOUNG FOREST' : 'MATURE FOREST'; panel(c, 3, 3, Math.max(tw(stage), tw('YEAR 60')) + 9, 19); txt(c, 'YEAR ' + Math.floor(Y), 7, 6); txt(c, stage, 7, 13, '#ffd23f');
    panel(c, 0, 91, W, 17, 1); const X0 = 12, X1 = 168, at = y => Math.round(lerp(X0, X1, y / 60)); bar(c, X0 - 1, 95, X1 - X0 + 3, 4, Y / 60, '#6cb84a'); for (let y = 0; y <= 60; y += 10) { const x = at(y); R(c, x, 94, 1, 6, INK.line); txt(c, y, x - Math.floor(tw(y) / 2), 102, INK.text); } txt(c, 'YR', 177, 102, INK.mute); for (let i = 0; i < 4; i++) R(c, at(Y) - 3 + i, 92 + i, 7 - 2 * i, 1, i ? '#ffd23f' : '#fff4c0');
  });
  function seedS(c, x, y, t, i) { const f = Math.floor(t / 100 + i) % 2; x = Math.round(x); y = Math.round(y); R(c, x, y, 2, 1, '#2c1810'); R(c, f ? x + 2 : x - 3, y - 1, 3, 1, '#f4e4b0'); R(c, f ? x + 2 : x - 2, y, 1, 1, '#c8a868'); }   // a winged seed, spinning
  // a jack pine cone, sealed with resin or with its scales flared open. rows: how many scales high (7 small, 11 large)
  function cone(c, cx, y0, open, rows) {
    const big = rows > 8, HW = big ? [4, 7, 9, 10, 10, 10, 9, 8, 6, 4, 2] : [2, 4, 5, 5, 4, 3, 2], CL = ['#dcc49c', '#b09468', '#806048', '#4c382c'], OP = ['#f4c07a', '#c47e3e', '#7c4422', '#341c12'], P = CL.map((a, i) => mix(a, OP[i], open)), rh = big ? 4 : 3, gap = Math.round(open * (big ? 1.7 : 1)), sw = big ? 5 : 4;
    R(c, cx, y0 - 1, big ? 3 : 2, 5, '#8a5a34'); R(c, cx, y0 - 1, 1, 5, '#d08c54');
    HW.forEach((hw, r) => {
      const X = cx + 1 - Math.round((big ? 10 : 2) * (r / (rows - 1)) ** 2), y = y0 + 2 + r * (rh + gap), w = hw + Math.round(open * (big ? 3 : 2)); if (gap) R(c, X - hw + 1, y + 2, hw * 2 - 2, gap + rh - 1, '#1c0e0a');
      for (let x = -w; x < w; x++) { const rt = x / hw; for (let d = 0; d < rh; d++) { const u = (x + 60 + (r % 2) * (sw >> 1) + (x < 0 ? d : sw - d) * (open < .5 && big ? 1 : 0)) % sw, tip = Math.abs(u - (sw - 1) / 2) < 1; let k = d === 0 ? (tip ? 0 : 1) : d < rh - 1 ? 1 : 2; if (rt > .35) k++; if (rt < -.55 && d < 2) k--; if (u === sw - 1) k = open > .3 ? 3 : Math.max(k, 2); if (open > .3 && u === sw - 1 && d >= rh - 2) continue; if (d === rh - 1 && !tip && u !== sw - 1) k++; R(c, X + x, y + d, 1, 1, P[cl(k, 0, 3)]); if (open < .35 && tip && d === rh - 2 && rnd(x * 7 + r + 50) < .4) R(c, X + x, y + d, 1, 1, '#fff0a8'); } }
      if (open > .3) { R(c, X - w - 1, y - 1, big ? 3 : 2, 1, P[0]); R(c, X + w - (big ? 2 : 1), y - 1, big ? 3 : 2, 1, P[1]); }
    });
  }

  // ---------- 8. Fuel build-up ----------
  const fuel = loop(6400, (c, t, p) => {
    const g = seg(p, .02, .68), f = seg(p, .72, .92), hot = seg(p, .7, .82), gy = 92, xf = f * 250 - 20, late = 1 - seg(p, .9, 1) * .3;
    const o = { k: 'fuel', sun: [120, 22, 5], clouds: [[60, 40, 80, 24, 7], [-20, 38, 60, 20, 3]] }; c.drawImage(backdrop('day', 44, o), 0, 0); veil(c, hot, backdrop('fire', 44, { k: 'fuel', clouds: [[-10, 40, 110, 32, 7], [90, 38, 120, 34, 3]] })); c.drawImage(land('day', 44, gy, { k: 'fuel', light: [90, 70, 90, 30] }), 0, 0);
    if (f > 0) plume(c, Math.min(xf, 190) - 26, 58, t, { n: 24, h: 66, dx: 50, r0: 8, r1: 18, a: 'soot', b: 'mid', warm: 2, w: 46, sp: 4000 });
    const G = grove('fuel', -2, 196, [[50, 11, 16, 5, 's'], [59, 15, 22, 7, 'sssp'], [70, 20, 29, 10, 's'], [81, 25, 34, 13, 'sssa'], [92, 29, 38, 18, 's']]), ash = land('day', 44, gy, { k: 'fuelash', ramp: ASH }); if (f > 0) strip(c, ash, 0, xf - 6);
    G.forEach((r, j) => {
      for (let i = 0; i < 9; i++) { const q = rnd(i + j * 20 + 100); if (g < .1 + q * .8) continue; const x = rnd(i + j * 31 + 7) * 184, y = r.y + 3 + rnd(i + j) * 5 - 4, w = 5 + rnd(i + 3) * 6; if (f > 0 && x < xf) continue; R(c, x, y - 1, w, 1, '#c49a68'); R(c, x, y, w, 1, '#6a4428'); R(c, x, y + 1, w, 1, '#1c1814'); if (i % 3 === 0) R(c, x + 2, y - 3, 1, 2, '#8a6440'); }   // dead logs
      if (f > 0 && f < 1) { lit(c, xf - 20, r.y - 18, 44, .5, t); blaze(c, Math.max(-6, xf - 54), Math.min(W + 6, xf), r.y - 1, 24 + j * 6, t, j, .3, 6); }
      for (const z of r.list) { const thr = z.z < .24 ? 0 : .04 + z.z * .8; if (g < thr) continue; const h = Math.max(4, z.h * cl(.42 + (g - thr) * 1.3)), st = f > 0 && z.x < xf - 2 ? (z.x < xf - 26 ? 2 : 1) : 0; if (st === 2 || (z.s % 9 === 4 && g > .5 && !st)) tree(c, 'snag', z.x, z.y, h, null, z.s, 0); else tree(c, z.k, z.x, z.y, h, pal(z.k, 'day', 0, st), z.s, .3); }
    });
    if (f >= 1) for (let i = 0; i < 26; i++) if (rnd(i + Math.floor(t / 240)) > .35) R(c, rnd(i) * W, 60 + rnd(i + 40) * 30, 1, 1, i % 2 ? '#ff7a1a' : '#ffc030'); if (f > 0) embers(c, Math.max(0, xf - 60), Math.min(W, xf), 70, 60, t, 34, 40); if (p > .9) [40, 100, 150].forEach((x, i) => plume(c, x, 84, t, { n: 8, h: 50, dx: 20, r0: 2, r1: 9, a: 'soot', b: 'mid', s: i, al: seg(p, .9, .94) * .8 }));
    grades(c, 'day', 'fire', hot * .9, t, { beams: [[60, 20], [104, 12]] }); if (!f) motes(c, t, 'pollen', 14, 44, 90);
    const yr = Math.round(g * 80); panel(c, 3, 3, 44, 18); txt(c, 'YR', 8, 7, INK.text, 2, '#04090c'); txt(c, yr, 28, 7, '#ffd23f', 2, '#04090c'); const fu = f > 0 ? 1 - f * .8 : .1 + .9 * g; panel(c, 170, 3, 18, 86); bar(c, 174, 7, 10, 70, fu, mix('#5aae4a', '#ec5030', fu), true); logS(c, 173, 81);
  });

  // ---------- 9. Zombie fire ----------
  const PEAT = [[58, ['#4a2c1e', '#5e3a26', '#744c30', '#94683e'], .5], [78, ['#301c16', '#40261c', '#523224', '#6c4630'], .4], [97, ['#1c1012', '#281816', '#38221c', '#4a3024'], .35], [108, ['#3c3634', '#544c46', '#6c6258', '#8a7e6c'], .3]];
  const zombie = loop(7600, (c, t, p) => {
    const melt = seg(p, .44, .58), pop = seg(p, .56, .74), ign = seg(p, .72, .96), sy = 46, tgx = 136, cx = 50 + seg(p, 0, .56) * 58, hz = 27;
    c.drawImage(backdrop('winter', hz, { k: 'zomb', sun: [148, 17, 4], clouds: [[6, 20, 70, 11, 5]], amp: 14, u: .8 }), 0, 0); veil(c, melt, backdrop('gold', hz, { k: 'zomb', sun: [148, 13, 4], clouds: [[6, 20, 70, 14, 5]], amp: 14, u: .8 })); c.drawImage(land('gold', hz, sy, { k: 'zomb', y1: sy }), 0, 0); veil(c, 1 - melt, land('winter', hz, sy, { k: 'zomb', y1: sy }));
    const G = grove('zomb', -2, 196, [[33, 8, 13, 7, 's'], [40, 13, 21, 15, 'ss']]); const T = (m, a) => { c.globalAlpha = a; G.forEach((r, j) => { for (const z of r.list) if (j === 0 || Math.abs(z.x - 108) > 14 && Math.abs(z.x - tgx) > 9) c.drawImage(DP.sprite('spruce', z.h, pal('spruce', m), z.s), z.x - 5, z.y - z.h - 1); }); c.globalAlpha = 1; }; if (melt < 1) T('winter', 1); if (melt > 0) T('gold', melt);
    c.drawImage(wall('zomb', sy, PEAT, { roots: 13, stones: 97 }), 0, 0);
    // the tunnel the fire has eaten: hollow, sooty, with a skin of ash
    for (let x = 30; x < cx; x++) { const q = seg(x, 30, 44), h = (5 + 2.5 * noise(x * .15, 3)) * q, y = 66 + Math.sin(x * .09) * 2.2; R(c, x, y - h, 1, h * 2, '#0c0608'); R(c, x, y - h - 1, 1, 1, '#4a2018'); R(c, x, y + h, 1, 1, '#8c7c74'); R(c, x, y + h - 1, 1, 1, '#4c4040'); if (cx - x < 30 && rnd(x + Math.floor(t / 300)) < .3 * (1 - (cx - x) / 30)) R(c, x, y + h - 1, 1, 1, '#ff6a1a'); }
    const Y = 66 + Math.sin(cx * .09) * 2.2, up = seg(pop, 0, .35); coals(c, cx, Y, 12, 10, 34, t); glow(c, cx, Y, 46, 30, '#c04414', .85); glow(c, cx, Y, 34, 24, '#ff9a3c', .8, 'overlay'); for (let i = 0; i < 9; i++) { const a = i * .7 + .3, l = 9 + rnd(i) * 8; for (let j = 6; j < l; j++) if ((j + Math.floor(t / 160) + i) % 4) R(c, cx + Math.cos(a) * j, Y + Math.sin(a) * j * .8 + (rnd(i * 9 + j) - .5) * 2, 1, 1, j > l - 3 ? '#a8301a' : '#ff7a1a'); }   // glowing cracks
    if (p > .4) for (let y = Y; y > lerp(Y, sy, Math.max(up, seg(p, .42, .58))); y--) { const x = cx + Math.sin(y * .5) * 1.6; R(c, x - 1, y, 3, 1, '#b8381a'); R(c, x, y, 1, 1, Math.floor(t / 90 + y) % 3 ? '#ffc030' : '#fff0a0'); }
    const sd = Math.round(6 * (1 - melt)); if (melt > 0) { R(c, 0, sy, W, 1, mix('#c8d8ec', '#8aa83c', melt)); R(c, 0, sy + 1, W, 1, '#3e5c1e'); } if (sd > 0) for (let x = 0; x < W; x++) { const n = Math.round(1.6 * noise(x * .08, 4)), dip = Math.max(0, Math.round((3 - Math.abs(x - cx) * .3) * seg(p, .1, .4))), y = sy - sd + n + Math.min(dip, sd - 1); R(c, x, y, 1, sy + 2 - y, '#dce8fa'); R(c, x, y, 1, 1, '#ffffff'); R(c, x, sy, 1, 2, '#90a8d4'); }
    if (melt < 1) { glow(c, cx, sy - 1, 22, 8, '#ff9a50', .55 * (1 - melt)); plume(c, cx, sy - sd - 1, t, { n: 9, h: 26, dx: 8, r0: 1, r1: 4, a: 'white', b: 'white', al: .7 * (1 - melt), sp: 2400 }); }
    if (pop > .2) { const rise = ease(seg(pop, .2, .62)), h = Math.round(27 * rise); glow(c, cx, sy - 12, 30, 24, '#c8481a', .7 * rise); if (h > 1) c.drawImage(ART.zombie(Math.floor(t / 200) % 2), 0, 0, 20, h, Math.round(cx - 10), sy + 1 - h, 20, h); for (let i = 0; i < 7; i++) R(c, cx - 10 + i * 3 + rnd(i) * 2, sy - rnd(i + 4) * 3 * rise, 3, 2, i % 2 ? '#4a2c1e' : '#2c1814'); }
    { const hit = seg(ign, .25, .9), put = (m, b) => { const g = bigSpruce(37, pal('spruce', m, 0, b), 4); c.drawImage(g, tgx - (g.width >> 1), sy - g.height + 2); }; if (melt < 1) put('winter', 0); c.globalAlpha = melt; if (melt > 0) put('gold', hit); c.globalAlpha = 1; }
    if (pop > 0) { lit(c, cx, sy - 4, 20, pop * .6, t); for (const [d, k, s] of [[-12, 9, 1], [12, 8, 2], [-7, 5, 3], [8, 5, 4]]) flame(c, cx + d, sy + 1, 2 + pop * k, t, s); }
    if (ign > 0) { const fx = lerp(cx + 12, tgx - 2, seg(ign, 0, .3)), k = seg(ign, .25, .8); R(c, cx + 9, sy, fx - cx - 9, 2, '#1c1412'); blaze(c, Math.max(cx + 14, fx - 10), fx, sy + 1, 7, t, 3, .3, 4); if (k > 0) { lit(c, tgx, sy - 12, 30, k * .7, t); plume(c, tgx + 2, sy - 22 * k, t, { n: 12, h: 34, dx: 26, r0: 3, r1: 8, a: 'soot', b: 'mid', warm: 1, al: k * .85 }); torch(c, tgx, sy, 36, k, t, 7, .1, .17); } embers(c, cx, tgx + 6, sy - 6, 34, t, 14, 14); }
    if (melt < .7) { const n = Math.round(46 * (1 - melt * 1.4)); motes(c, t, 'snow', n, 0, sy - 2); } grades(c, 'winter', 'gold', melt, t, { py: sy }); glow(c, cx, Y, 26, 18, '#c8481a', .45);
    panel(c, 3, 3, 84, 13); if (melt < .5) flakeS(c, 7, 6, '#d8f4ff'); else sunS(c, 7, 6); R(c, 19, 7, 64, 5, INK.slot); R(c, 20, 8, 31, 3, '#5c8ccc'); R(c, 20, 8, 31, 1, '#a8ccf0'); R(c, 51, 8, 31, 3, '#6cb04a'); R(c, 51, 8, 31, 1, '#c0e880'); R(c, 20 + p * 60, 5, 1, 9, '#fff4c8'); R(c, 19 + p * 60, 5, 3, 1, '#fff4c8');
  });

  // ---------- 10. PyroCb ----------
  // the cloud is a store of billows: each has its place, its size and the moment it swells up; they roll slowly and are drawn from back to front
  const PYRO = (() => { const r = srand(71), L = []; for (let i = 0; i < 62; i++) { const k = i / 61, h = k * 66, w = 6 + 9 * Math.pow(k, .8) + 4 * Math.sin(k * 7); for (const q of [r() * 2 - 1, r() * 2 - 1]) L.push({ y: 86 - h, x: q * w + h * .12, r: 4 + 7.4 * Math.pow(k, .7) * (.5 + r() * .75), k, v: 0, s: r() * 6 }); }
    for (let i = 0; i < 96; i++) { const u = Math.pow(r(), .85), d = r() < .27 ? -u * 34 : u * 104; L.push({ y: 17 + (r() - .5) * 8 * (1 - u * .5) + (d > 0 ? u * 1.5 : 0) + 1, x: 8 + d, r: (8.5 - u * 5) * (.7 + r() * .4), k: u, v: 1, s: r() * 6 }); } return L.sort((a, b) => a.v - b.v || (a.v ? a.y - b.y : a.k - b.k > 0 ? -1 : 1)); })();
  const pyrocb = loop(6000, (c, t, p) => {
    const g = ease(seg(p, .02, .5)), an = ease(seg(p, .35, .66)), gy = 96, bx = 50; let fl = 0; const ST = [[.66, 126, 1, 84], [.76, 104, 2, 90], [.86, 152, 3, 86]]; ST.forEach(([s]) => { if (p >= s && p < s + .06) fl = Math.max(fl, 1 - (p - s) / .06); });
    c.drawImage(backdrop('dusk', 74, { k: 'pyro', sun: [170, 62, -1], clouds: [[112, 70, 90, 16, 13]], amp: 16 }), 0, 0); veil(c, an * .75, backdrop('storm', 74, { k: 'pyro', amp: 16 })); c.drawImage(land('dusk', 74, gy, { k: 'pyro' }), 0, 0);
    glow(c, bx, 86, 60, 40, '#d8501a', .8 * (.4 + .6 * g));
    for (const b of PYRO) {   // white and gold where the evening light falls on it, violet in the shade, burning red below
      const k = b.v ? seg(an, b.k * .8, b.k * .8 + .2) : seg(g, b.k * .86, b.k * .86 + .14); if (k <= 0) continue; const x = bx + b.x + Math.sin(t / 900 + b.s) * 1.3, sd = cl((b.x - (b.v ? 40 : 2)) / (b.v ? 90 : 16)), y = b.y + (b.v ? 0 : (1 - k) * 8) + Math.cos(t / 1100 + b.s * 2) * .9, h = cl((88 - b.y) / 66), r = b.r * ease(k); if (r < 1) continue;
      if (h < .5) puff(c, x, y, r, 'soot', 'mid', h * 1.9 - sd * .6, 2.2 - h * 3.6); else puff(c, x, y, r, 'mid', 'pale', (b.v ? .8 : (h - .5) * 1.7) - sd * .75 + (b.s - 3) * .06, 0);
    }
    if (an > .4) { for (let i = 0; i < 9; i++) { const k = seg(an, .4, 1), d = Math.abs(i - 4); puff(c, bx + 7 + (i - 4) * 4 * k, 16 - (4 - d) * 1.8 * k + Math.sin(t / 800 + i), 4.6, 'mid', 'pale', .75 - i * .05); } for (let i = 0; i < 10; i++) { const k = seg(an, .5 + i * .04, .62 + i * .04); if (k > 0) puff(c, bx + 26 + i * 6.5, 24 - i * .45, 2.8 * k, 'mid', 'mid', 0); } }
    glow(c, bx + 2, 80, 40, 38, '#ff7a30', .75 * g, 'overlay'); glow(c, bx + 2, 84, 34, 28, '#d8501a', .6 * g); glow(c, bx - 8, 16, 34, 22, '#ffe0a8', .5 * an, 'overlay');
    if (fl) { glow(c, bx + 26, 34, 70, 36, '#a89cff', fl * .8); c.globalCompositeOperation = 'screen'; c.globalAlpha = fl * .25; R(c, 0, 0, W, H, '#8c84d8'); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    ST.forEach(([s, x, i, y]) => { if (p >= s && p < s + .05) bolt(c, x, 22, y, i + 4); }); lit(c, bx, 82, 40, .8, t);
    const G = grove('pyro', -2, 196, [[80, 8, 12, 4, 's'], [88, 11, 16, 7, 's'], [96, 14, 21, 11, 's']]);
    G.forEach((r, j) => { blaze(c, bx - 27 - j * 3, bx + 27 + j * 3, r.y - 1, 17 + j * 4, t, j, 0, 5); ST.forEach(([s, x, i, y]) => { const q = seg(p, s + .02, s + .16); if (q > 0 && Math.abs(r.y - y) < 5) { lit(c, x, y, 18 * q, .8, t); blaze(c, x - 7 * q, x + 7 * q, r.y, 7 + q * 11, t, i, 0, 4); } }); trees(c, r, 'dusk', z => (Math.abs(z.x - bx) < 28 + j * 3 ? (z.z < .35 ? 2 : 1) : 0), 0, .2); if (j === 2) blaze(c, bx - 30, bx + 30, 97, 7, t, 9, 0, 5); });
    embers(c, bx - 22, bx + 24, 74, 56, t, 26, 14); grades(c, 'dusk', 'storm', an * .8, t);
    if (g > .3) for (let i = 0; i < 3; i++) { const q = (t / 1900 + i / 3) % 1, y = lerp(76, 32, q); c.globalAlpha = Math.sin(q * Math.PI) * .95 * seg(g, .3, .7) ; const X = Math.round(bx + 3 + (86 - y) * .11), a = c.globalAlpha; for (let k = 0; k < 5; k++) { c.globalAlpha = a; R(c, X - k, y + k, 2 + 2 * k, 1, '#fff4d8'); } R(c, X, y + 5, 2, 5, '#fff4d8'); c.globalAlpha = 1; }
  });

  // ---------- 11. Heat dome ----------
  const domeImg = () => memo('dome', () => {   // a glassy lid of hot air: thin inside, thick and bright at its skin
    const b = buf(), cx = 80, cy = 92, rx = 77, ry = 84; for (let y = 4; y < cy; y++) for (let x = 0; x < W; x++) { const u = (x - cx) / rx, v = (y - cy) / ry, d = Math.hypot(u, v); if (d > 1) continue; const a = Math.pow(d, 5) * .75 + .16 + (u < -.2 && v < -.3 && d > .78 && d < .86 ? .35 : 0), q = Math.floor(a * 7 + bay(x, y)) / 7; b.set(x, y, d > .972 ? (u < .1 ? '#ffe8a8' : '#f0803c') : d > .86 ? '#ff9a4a' : '#ff7a30', 255 * Math.min(1, d > .972 ? .9 : q * .7)); } return b.done();
  });
  const heat = loop(5600, (c, t, p) => {
    let k = ease(seg(p, .02, .8)); if (p > .92) k *= 1 - ease(seg(p, .92, 1)); const gy = 94, o = { k: 'heat', sun: [150, 22, 7], clouds: [[134, 50, 70, 20, 11]] };
    c.drawImage(backdrop('day', 52, o), 0, 0); veil(c, k, backdrop('heat', 52, o)); c.drawImage(land('day', 52, gy, { k: 'heat' }), 0, 0); veil(c, k, land('heat', 52, gy, { k: 'heat' }));
    c.globalAlpha = .35 + .65 * k; c.drawImage(domeImg(), 0, 0); c.globalAlpha = 1;
    grove('heat', -4, 196, [[58, 9, 14, 6, 'ssa'], [68, 14, 20, 12, 'sap'], [80, 20, 27, 21, 'sas'], [93, 27, 35, 30, 'aspss']]).forEach(r => trees(c, r, 'day', null, k));
    if (k > .15) for (let i = 0; i < 9; i++) { const x = 16 + i * 16, a = (t / 1500 + rnd(i)) % 1, y = 86 - a * 34; c.globalAlpha = .6 * k * Math.sin(a * Math.PI); for (let j = 0; j < 9; j++) R(c, x + Math.sin(j * .8 + t / 200) * 1.6, y - j, 1, 1, '#fff4c0'); } c.globalAlpha = 1;   // shimmering air
    for (const [x, y0, s] of [[46, 34, 0], [80, 44, .5], [114, 34, .25]]) { const q = (t / 1700 + s) % 1; c.globalAlpha = Math.sin(q * Math.PI) * (.3 + .7 * k); const a = c.globalAlpha, y = y0 + q * 14; for (let j = 0; j < 5; j++) R(c, x - 4 + j, y + 7 + j, 10 - 2 * j, 1, '#fff0cc'); R(c, x, y, 2, 7, '#fff0cc'); c.globalAlpha = 1; }   // the air sinks and is squeezed
    grades(c, 'day', 'heat', k, t); motes(c, t, 'ash', Math.round(12 * k), 50, 94); panel(c, 71, 12, 19, 21); txt(c, 'H', 76, 15, '#ff9a5a', 3, '#04090c'); thermo(c, 174, 38, 40, .2 + .75 * k);
    panel(c, 3, 3, 47, 10); const days = Math.floor(k * 7 + .02); for (let i = 0; i < 7; i++) { R(c, 6 + i * 6, 6, 5, 4, i < days ? '#ffc030' : INK.slot); if (i < days) R(c, 6 + i * 6, 6, 5, 1, '#fff0a8'); }
  });

  // ---------- 12. Drought ----------
  const EARTH = [[52, ['#3c2418', '#4e3020', '#603e28', '#7c5436'], .4], [80, ['#2e1a14', '#3c241a', '#4c3022', '#64422c'], .35], [108, ['#3a322e', '#4e463e', '#645a4c', '#7c705c'], .3]], DUST = [[52, ['#7c5830', '#9c7440', '#bc9254', '#dcb878'], .4], [80, ['#6c4a2c', '#8c6438', '#a87e48', '#c49c60'], .35], [108, ['#6c5c48', '#887458', '#a48c68', '#bca47c'], .3]];
  const drought = loop(6400, (c, t, p) => {
    const d = ease(seg(p, .02, .62)), rain = seg(p, .8, .98), wl = d * (1 - rain), sy = 42, hz = 25, wty = Math.round(49 + wl * 48), wet = wall('dr', sy, EARTH, { roots: 12, stones: 82 }), dry = wall('drd', sy, DUST, { roots: 12, stones: 82, rootc: '#c8a070' });
    const o = { k: 'dr', sun: [30, 14, 5], clouds: [[96, 22, 70, 13, 5]], amp: 12, u: .8 }, kr = seg(p, .76, .84) * (1 - seg(p, .96, 1)); c.drawImage(backdrop('day', hz, o), 0, 0); veil(c, d, backdrop('heat', hz, o)); veil(c, kr, backdrop('rain', hz, { k: 'dr', clouds: [[-10, 20, 110, 24, 5], [80, 18, 124, 24, 9]], amp: 12, u: .8 }));
    c.drawImage(land('day', hz, sy, { k: 'dr', y1: sy }), 0, 0); veil(c, wl, land('heat', hz, sy, { k: 'dr', y1: sy }));
    grove('dr', -3, 196, [[31, 8, 12, 7, 'ssp'], [41, 15, 24, 24, 'ssap']]).forEach(r => trees(c, r, 'day', null, wl));
    c.drawImage(wet, 0, 0); if (wl > .02) { c.globalAlpha = Math.min(1, wl * 1.5); c.drawImage(dry, 0, sy, W, wty - sy, 0, sy, W, wty - sy); c.globalAlpha = 1; for (let x = 0; x < W; x++) if (bay(x, wty) > .5) R(c, x, wty - 3, 1, 2, '#3c241a'); }
    c.drawImage(wetOf('dr', wet, sy), 0, wty, W, H - wty, 0, wty, W, H - wty); waterline(c, wty, t);
    R(c, 0, sy, W, 1, mix('#8cb040', '#d8b050', wl)); R(c, 0, sy + 1, W, 1, mix('#3e5c1e', '#8a6428', wl)); if (wl > .3) { const cd = Math.round((wl - .3) / .7 * 24); [24, 54, 84, 126, 152, 182].forEach((x, i) => { let X = x; for (let j = 0; j < cd * (.7 + rnd(i) * .3); j++) { if (j % 3 === 2) X += rnd(i * 9 + j) < .5 ? -1 : 1; R(c, X - (j < 4 ? 1 : 0), sy + j, j < 4 ? 3 : j < 11 ? 2 : 1, 1, '#1c0e0a'); R(c, X + (j < 4 ? 2 : j < 11 ? 2 : 1), sy + j, 1, 1, '#dcb878'); if (j === 8) for (let q = 1; q < 6; q++) R(c, X + (i % 2 ? q : -q), sy + j + q * .6, 1, 1, '#2c1810'); } }); }
    const s = seg(p, .58, .66) * (1 - seg(p, .82, .92)); if (s > 0) { coals(c, 106, 58, 17, 11, 40, t, s); lit(c, 106, sy - 2, 18, s * .6, t); plume(c, 106, sy - 3, t, { n: 10, h: 36, dx: 22, r0: 2, r1: 7, a: 'mid', b: 'pale', al: s * .8 }); for (const [x, h, i] of [[106, 10, 1], [100, 6, 2], [112, 7, 3]]) flame(c, x, sy + 1, h * s, t, i); }
    if (kr > 0) for (let i = 0; i < 60; i++) { const q = (t / 420 + rnd(i)) % 1, x = rnd(i + 7) * 200 - q * 6; c.globalAlpha = .6 * kr; R(c, x, 12 + q * 30, 1, 4, '#d0e8f4'); if (q > .9) R(c, x - 2, sy - 1, 3, 1, '#e8fcff'); } c.globalAlpha = 1; grades(c, 'day', 'heat', wl, t, { py: sy });
    panel(c, 2, 45, 14, 61); R(c, 8, 48, 2, 55, INK.slot); R(c, 8, wty, 2, 103 - wty, '#3b9bd9'); R(c, 8, wty, 1, 103 - wty, '#a8e8f8'); for (let i = 0; i < 4; i++) R(c, 11 + i, wty - 3 + i > 48 ? wty - i : wty - i, 1, 1 + 2 * i, '#8fe0f4'); if (wl > .04 && rain === 0 && wty > 56) arrow(c, 5, 49, Math.min(wty - 50, 22), 1, '#7cc8e8');
  });

  // ---------- 13. Arson ----------
  const arson = loop(6400, (c, t, p) => {
    const gy = 92, fx = 78, fy = 84, grow = seg(p, .2, .48), out = seg(p, .64, .84), s = grow * (1 - out), hz = 46;
    c.drawImage(backdrop('gold', hz, { k: 'arson', sun: [58, 28, 6], clouds: [[70, 40, 76, 22, 17], [-14, 38, 50, 16, 2]] }), 0, 0); c.drawImage(land('gold', hz, gy, { k: 'arson', light: [76, 78, 62, 18] }), 0, 0);
    const G = grove('arson', -2, 196, [[53, 10, 15, 6, 's'], [63, 15, 22, 9, 'ssp'], [75, 21, 29, 13, 'ssp'], [91, 27, 35, 19, 's']]); [0, 1].forEach(i => trees(c, G[i], 'gold')); trees(c, G[2], 'gold', z => (z.x > 96 && z.x < 146 ? 0 : -1));
    cabin(c, 16, 72, 0, .4, 0, t); cabin(c, 38, 78, 1, .4, 1, t);
    const tx = 166, ty = 20;   // the lookout tower on its knoll
    for (let y = ty + 16; y < gy - 4; y++) { const q = (y - ty) / 70, w = 8 + q * 5; R(c, tx - w, y, 2, 1, '#c08a58'); R(c, tx + w - 1, y, 2, 1, '#6a4028'); } for (let i = 0; i < 4; i++) { const y = ty + 18 + i * 13, w = 9 + i * .9; R(c, tx - w, y, w * 2, 1, '#a87444'); for (let j = 0; j < 13; j++) { R(c, tx - w + j / 13 * w * 2, y + j, 1, 1, '#9a6840'); R(c, tx + w - 1 - j / 13 * w * 2, y + j, 1, 1, '#6a4028'); } }
    R(c, tx - 12, ty + 15, 25, 2, '#5c3420'); R(c, tx - 12, ty + 15, 25, 1, '#d09a60'); R(c, tx - 10, ty + 3, 21, 12, '#94603a'); R(c, tx + 4, ty + 3, 7, 12, '#64402a'); R(c, tx - 9, ty + 5, 18, 7, '#ffd878'); R(c, tx - 9, ty + 5, 18, 1, '#fff6c8'); for (const x of [-3, 3]) R(c, tx + x, ty + 5, 1, 7, '#64402a'); for (let i = 0; i < 5; i++) R(c, tx - 14 + i * 1.5, ty + 3 - i, 29 - i * 3, 1, i % 2 ? '#a84430' : '#843426'); R(c, tx - 14, ty + 3, 29, 1, '#d06a48'); R(c, tx, ty - 6, 1, 4, '#4a4a50');
    R(c, tx - 8 + (p > .32 ? 0 : 3), ty + 7, 3, 5, '#2c2430'); R(c, tx - 8 + (p > .32 ? 0 : 3), ty + 6, 2, 2, '#d8a078'); if (p > .32 && p < .62) R(c, tx - 11, ty + 7, 4, 1, '#1c1820'); glow(c, tx - 1, ty + 8, 22, 15, '#d88428', .5);
    trees(c, G[3], 'gold', z => (z.x > 112 && Math.abs(z.x - tx) > 9 || z.x < 8 ? 0 : -1));
    if (p > .22 && p < .94) plume(c, fx + 1, fy - 5 - s * 6, t, { n: 16, h: 62, dx: 20, r0: 1.5, r1: 3 + 7 * seg(p, .22, .5), a: 'mid', b: 'pale', turn: (p - .65) * 6400, warm: s, al: seg(p, .22, .3) * (1 - seg(p, .86, .94)) }); if (p > .5) { R(c, fx - 9, fy - 1, 19, 2, '#1c1414'); R(c, fx - 6, fy + 1, 13, 1, '#34282a'); }
    if (s > .02) { lit(c, fx, fy - 5, 12 + s * 14, .75 * s + .1, t); blaze(c, fx - 9 * s, fx + 9 * s, fy, 5 + s * 13, t, 2, .1, 4); embers(c, fx - 6, fx + 6, fy - 8, 32, t, Math.round(9 * s), 10); }
    let ax = null; if (p < .14) ax = lerp(-6, 68, p / .14); else if (p < .22) ax = 68; else if (p < .36) ax = lerp(68, -12, (p - .22) / .14); if (ax !== null) { person(c, ax, fy + 1, '#34343c', p < .22); if (p < .22) glow(c, ax + 4, fy - 11, 9, 8, '#ff8a2a', .8); }
    if (p > .48) { const x = lerp(204, 104, ease(seg(p, .48, .63))); if (p > .62 && p < .86) hose(c, x - 5, fy - 5, fx + 3, fy - 2, t, 10, 12); person(c, x, fy + 2, '#e8b020', false, true); person(c, x + 13, fy + 5, '#c0563a', false, true); if (p > .6) R(c, x - 7, fy - 5, 4, 2, '#34343c'); }
    grade(c, 'gold', t, { beams: [[10, 14], [50, 22]] }); motes(c, t, 'pollen', 14, 50, 92);
    if (p > .34 && p < .58) { for (let i = 1; i < 26; i++) if ((i + Math.floor(t / 110)) % 3 === 0) { const k = i / 26; R(c, lerp(tx - 12, fx + 8, k), lerp(ty + 7, fy - 30, k), 3, 1, '#fff4c0'); } if (Math.floor(t / 260) % 2) { panel(c, tx - 5, 1, 11, 13); txt(c, '!', tx - 2, 3, '#ffd23f', 2); } } if (p > .86) check(c, fx - 4, fy - 24);
  });

  // ---------- 14. Aspen firebreak ----------
  const aspenD = loop(5600, (c, t, p) => {
    const f = seg(p, .03, .55), g = seg(p, .55, .85), xf = lerp(-4, 98, f) + g * 14, ht = p < .55 ? 1 : lerp(.8, 0, g), gy = 92, hz = 44;
    c.drawImage(backdrop('day', hz, { k: 'asp', sun: [128, 26, 5], clouds: [[36, 40, 70, 24, 5], [132, 42, 80, 18, 12]] }), 0, 0); c.drawImage(land('day', hz, gy, { k: 'asp', light: [132, 78, 46, 26] }), 0, 0);
    const G = memo('aspG', () => grove('asp', -3, 98, [[51, 10, 15, 5, 's'], [61, 15, 21, 8, 's'], [75, 21, 29, 12, 's'], [91, 27, 36, 16, 's']]).map((r, j) => ({ y: r.y, list: [...r.list, ...grove('asp2', 104, 156, [[51, 12, 15, 7, 'a'], [61, 17, 22, 10, 'a'], [75, 25, 31, 14, 'a'], [91, 33, 40, 17, 'a']])[j].list, ...grove('asp3', 162, 198, [[51, 10, 15, 5, 's'], [61, 15, 21, 8, 's'], [75, 21, 29, 12, 's'], [91, 27, 36, 16, 's']])[j].list] })));
    if (ht > .1) plume(c, Math.min(xf, 100) - 16, 62, t, { n: 20, h: 62, dx: 54, r0: 5, r1: 14 * ht + 2, a: 'soot', b: 'mid', turn: (p - .58) * 5600, warm: ht * 1.6, al: Math.min(1, ht * 1.4) * .9 });
    front(c, t, { rows: G, mood: 'day', ash: land('day', hz, gy, { k: 'aspash', ramp: ASH }), x: () => xf, h: j => (22 + j * 7) * ht * (p > .55 ? .6 : 1), lean: .45, deep: 20, state: z => (z.k === 'aspen' ? (z.x < xf - 2 ? .25 : 0) : undefined) });
    if (p > .5) for (let i = 0; i < 5; i++) { const q = (t / 1300 + i / 5) % 1; c.globalAlpha = (1 - q) * seg(p, .5, .6) * (1 - seg(p, .9, 1)); puff(c, 104 + i * 3 + q * 4, 86 - q * 26, 1 + q * 3, 'white', 'white', 0); } c.globalAlpha = 1;
    embers(c, xf - 18, xf, 70, 44, t, Math.round(16 * ht), 24); grade(c, 'day', t, { beams: [[100, 18], [128, 12]] }); motes(c, t, 'pollen', 14, 46, 90);
    for (const [x, y, s] of [[112, 60, 1], [126, 54, 2], [140, 62, 3], [118, 70, 4], [148, 56, 5], [134, 70, 6]]) { const q = (t / 1700 + s * .37) % 1; if (q < .4) { c.globalAlpha = Math.sin(q / .4 * Math.PI); R(c, x, y, 1, 2, '#e4fcff'); R(c, x - 1, y + 1, 3, 1, '#a8e8f8'); c.globalAlpha = 1; } }   // water glinting in the leaves
    panel(c, 101, 3, 88, 32); drop(c, 110, 11, 2); txt(c, 'LEAF WATER', 118, 7); const lw = .85 + Math.sin(t / 700) * .02; txt(c, 'ASPEN', 106, 17, '#b8e070'); bar(c, 133, 16, 52, 7, lw, '#3b9bd9'); txt(c, 'SPRUCE', 106, 26, '#7cc08a'); bar(c, 133, 25, 52, 7, .27, '#c89a52');
    R(c, 0, 101, W, 4, '#0a1c1c'); for (const [a, b, q] of [[1, 100, '#1f6a48'], [101, 158, '#a8d850'], [159, 191, '#1f6a48']]) { R(c, a, 102, b - a, 2, q); R(c, a, 102, b - a, 1, mix(q, '#fff6d0', .35)); }
  });

  // ---------- 15. Smoke ----------
  const cityImg = () => memo('city', () => {
    const [s, x] = mk(W, H), B = [[128, 9, 15, 0], [135, 8, 26, 1], [142, 11, 20, 0], [150, 9, 40, 1], [158, 12, 30, 0], [167, 8, 48, 1], [174, 11, 34, 0], [183, 9, 22, 1], [146, 7, 12, 2], [162, 9, 16, 2], [177, 12, 14, 2]];
    B.forEach(([X, w, h, k], i) => { const y = 91 - h, C = [['#4c6478', '#36485c', '#8ca0a8'], ['#3c5468', '#2a3a50', '#7c98a4'], ['#2c3c50', '#1e2a3c', '#5c7484']][k]; R(x, X, y, w, h + 1, C[0]); R(x, X + w * .62, y, Math.ceil(w * .38), h + 1, C[1]); R(x, X, y, 1, h, C[2]); R(x, X, y, w, 1, C[2]); if (h > 30) { R(x, X + (w >> 1), y - 6, 1, 6, C[0]); R(x, X + 2, y - 2, w - 4, 2, C[1]); } for (let b = y + 3; b < 88; b += 3) for (let a = X + 2; a < X + w - 1; a += 2) R(x, a, b, 1, 2, rnd(a * 5 + b * 3 + i) < .5 ? (rnd(a + b) < .3 ? '#fff0b0' : '#f8c060') : '#22303f'); }); return s;
  });
  const smoke = loop(6400, (c, t, p) => {
    const hz = seg(p, .4, .85) * (1 - seg(p, .96, 1) * .4), gy = 92, o = { k: 'smoke', sun: [160, 30, 7], clouds: [[70, 52, 60, 13, 5]] };
    c.drawImage(backdrop('gold', 60, o), 0, 0); veil(c, hz, backdrop('haze', 60, o)); c.drawImage(land('gold', 60, gy, { k: 'smoke' }), 0, 0); c.drawImage(cityImg(), 0, 0);
    const G = grove('smoke', -3, 126, [[65, 8, 12, 5, 's'], [73, 12, 17, 8, 'ssp'], [82, 17, 23, 12, 's'], [92, 21, 28, 17, 's']]);
    glow(c, 24, 74, 46, 32, '#d04a14', .6);
    for (let i = 0; i < 84; i++) {   // the long plume: up, bent by the wind, thinner and paler, down on the city
      const e = i / 84 * .72, a = (p - e) / .5; if (a <= 0 || a >= 1) continue; const x = 24 + a * 164, y = 74 - 56 * Math.min(1, Math.pow(a * 2.6, .7)) + (rnd(i) - .5) * 15 * (.35 + a) + Math.sin(a * 5) * 3 + Math.max(0, a - .6) * 118 * (.5 + rnd(i + 9) * .6), r = 3.5 + Math.pow(a, .6) * 8 * (.7 + rnd(i + 4) * .5); c.globalAlpha = cl(a * 12) * (1 - Math.pow(a, 3) * .6) * .82; puff(c, x + r * .6, y + r * .3, r * .7, 'soot', 'pale', a * .85, cl(1 - a * 7) * 1.5); puff(c, x, y, r, 'soot', 'pale', a * .85, cl(1 - a * 7) * 1.5);
    }
    c.globalAlpha = 1; plume(c, 26, 76, t, { n: 16, h: 46, dx: 26, r0: 4, r1: 10, a: 'soot', b: 'mid', warm: 2, w: 16, sp: 2600 });
    G.forEach((r, j) => { trees(c, r, 'gold', z => (z.x > 6 && z.x < 46 ? 1 : 0)); if (j < 3) { lit(c, 24, r.y - 8, 30, .5, t); blaze(c, 6, 44, r.y, 13 + j * 6, t, j, .3, 5); } }); embers(c, 8, 44, 66, 40, t, 18, 26);
    if (hz > 0) { for (let y = 26; y < gy; y++) { const a = hz * .6 * seg(y, 26, 60); c.globalAlpha = a * .75; R(c, 118 + 7 * noise(y * .12, 3), y, 80, 1, '#c8a47c'); } c.globalAlpha = 1; glow(c, 160, 31, 26, 20, '#e8582c', .5 * hz); }
    grades(c, 'gold', 'haze', hz, t); motes(c, t, 'ash', Math.round(26 * hz), 20, 92);
    panel(c, 0, 94, W, 14, 1); flame(c, 24, 105, 9, t, 1); R(c, 34, 101, 26, 1, INK.line); R(c, 98, 101, 40, 1, INK.line); for (let i = 0; i < 3; i++) R(c, 139 - i, 101 - i, 1, 1 + 2 * i, INK.hi); for (let i = 0; i < 3; i++) { const q = (t / 1800 + i / 3) % 1, x = lerp(34, 138, q); if (x < 60 || x > 98) R(c, x, 100, 3, 1, '#fff0c0'); } txt(c, '1000S KM', 63, 99, '#ffd23f'); [[150, 4], [154, 7], [159, 5], [163, 8]].forEach(([x, h]) => { R(c, x, 105 - h, 3, h, '#8aa8b4'); R(c, x + 1, 106 - h, 1, 1, '#ffd878'); });
  });

  // ---------- 16. FireSmart ----------
  const TOPS = { deep: ['#04181c', '#0a2f30', '#145040', '#2c7644', '#74a848'], mid: ['#06221f', '#14483a', '#2c6e40', '#549a48', '#a8cc58'], leaf: ['#143c30', '#2c6c3c', '#5ca044', '#98cc50', '#e0f088'] };
  const homeImg = () => memo('home', () => {   // seen from above, light from the upper left
    const b = buf(), G = ['#0e3430', '#1d5838', '#3c7c3c', '#84a844'], Z = (x, y) => Math.max(Math.abs(x - 106) / 62, Math.abs(y - 54) / 51), Z2 = (x, y) => Math.max(Math.abs(x - 106) / 38, Math.abs(y - 54) / 34), Z1 = (x, y) => Math.max(Math.abs(x - 106) / 17, Math.abs(y - 54) / 16);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = fbm(x * .07, y * .09) + (bay(x, y) - .5) * .2; let q = v > .66 ? 3 : v > .5 ? 2 : v > .36 ? 1 : 0, c = Z(x, y) < 1 ? G[Math.min(3, q)] : ['#07201f', '#0c302c', '#143e34', '#1c4c38'][q]; if (Z2(x, y) < 1) c = ['#3c7c3a', '#5a9c40', '#84bc4c', '#b8d860'][q]; if (Z1(x, y) < 1) c = ['#94805c', '#b09a70', '#c8b488', '#dccba0'][q]; if (y > 60 && Math.abs(x - 112 - Math.sin(y * .07) * 4) < 4.5) c = ['#8a744c', '#a48c5e', '#bca474', '#ccb888'][q]; b.set(x, y, c); }
    const e = srand(12), top = (x, y, r, p, dim = 0) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) b.set(x + i + r * .6, y + j + r * .6, mix('#04161a', G[1], .2)); clump(b, x, y, r * 1.05, r, p, x * 3 + y, dim); };
    for (let y = -2; y < H + 6; y += 5.2) for (let x = -2; x < W + 6; x += 6.4) { const X = x + e() * 4, Y = y + e() * 3; if (Z(X, Y) < 1.07) continue; top(X, Y, 4 + e() * 2.4, e() < .16 ? TOPS.mid : TOPS.deep); }   // the closed forest
    for (let y = 9; y < 106; y += 14) for (let x = 51; x < 166; x += 14) { const X = x + e() * 6, Y = y + e() * 5; if (Z(X, Y) > .95 || Z2(X, Y) < 1.14 || Math.abs(X - 112) < 9 && Y > 60) continue; top(X, Y, 3.6 + e(), e() < .45 ? TOPS.leaf : TOPS.mid); }   // thinned: gaps between the crowns
    [[76, 27, 4], [137, 29, 3.4], [75, 80, 3.4], [138, 78, 4]].forEach(([x, y, r]) => top(x, y, r, TOPS.leaf)); for (let i = 0; i < 26; i++) b.set(70 + e() * 72, 22 + e() * 64, i % 3 ? '#e0f090' : '#f8a8d0');
    b.done(); const x = b.x; x.globalAlpha = .4; R(x, 99, 49, 20, 20, '#1c1c24'); x.globalAlpha = 1;   // the house: a metal roof
    R(x, 96, 45, 20, 9, '#a8bcc4'); R(x, 96, 54, 20, 9, '#5c7080'); for (let i = 0; i < 20; i += 3) { R(x, 96 + i, 45, 1, 9, '#d0e0e4'); R(x, 96 + i, 54, 1, 9, '#7890a0'); } R(x, 96, 53, 20, 1, '#f0fcfc'); R(x, 96, 62, 20, 1, '#34444f'); R(x, 109, 47, 4, 4, '#8a5444'); R(x, 109, 47, 3, 1, '#c88468'); R(x, 110, 48, 2, 2, '#241818'); R(x, 122, 70, 0, 0, '#000'); return b.cv;
  });
  const dashed = (c, x, y, w, h, col) => { const q = (a, b, k, l) => { R(c, a + 1, b + 1, k, l, '#0a1c1c'); R(c, a, b, k, l, col); }; for (let i = 0; i < w; i += 4) { q(x + i, y, 2, 1); q(x + i, y + h - 1, 2, 1); } for (let i = 0; i < h; i += 4) { q(x, y + i, 1, 2); q(x + w - 1, y + i, 1, 2); } };
  const firesmart = loop(5000, (c, t, p) => {
    c.drawImage(homeImg(), 0, 0); c.globalAlpha = .5; for (let x = 0; x < 40; x++) R(c, x, 0, 1, H, x < 30 ? '#1c0e10' : (x & 1) ? '#1c0e10' : '#0a2020'); c.globalAlpha = 1; glow(c, 12, 54, 46, 78, '#d0440f', .75); for (let y = 8; y < H + 8; y += 9) for (let x = 2; x < 34; x += 8) { const j = x * 3 + y, k = 1 - Math.abs(x - 16) / 30; flame(c, x + rnd(j) * 5, y + rnd(j + 1) * 5, (8 + rnd(j + 2) * 13) * k * (1 + .12 * Math.sin(t / 180 + j)), t, j, .3, j % 3 ? .8 : .1); }
    for (let i = 0; i < 7; i++) { const q = (t / 3000 + i / 7) % 1; c.globalAlpha = (1 - q) * .6 * cl(q * 6); puff(c, 14 + q * 50, 10 + i * 15 - q * 9, 3 + q * 6, 'soot', 'mid', q, 1 - q * 2); } c.globalAlpha = 1; grade(c, 'day', t, { k: .75 });
    dashed(c, 44, 3, 124, 102, '#d8e4b0'); dashed(c, 68, 20, 76, 68, '#f0ecc0'); dashed(c, 89, 38, 34, 32, '#fff8dc');
    for (let i = 0; i < 13; i++) {
      const a = (p * 2 + i / 13) % 1, x0 = 28, y0 = 6 + i * 8, ex = i === 3 ? 105 : i === 8 ? 92 : 52 + rnd(i) * 108, ey = i === 3 ? 50 : i === 8 ? 66 : 8 + rnd(i + 40) * 90, at = k => [lerp(x0, ex, k), lerp(y0, ey, k) - Math.sin(k * Math.PI) * 14];
      if (a < .55) { for (let j = 4; j >= 0; j--) { const k = a / .55 - j * .02; if (k < 0) continue; const [x, y] = at(k); if (!j) glow(c, x, y, 8, 7, '#ff7a20', .7); R(c, x, y, j ? 1 : 2, j ? 1 : 2, j > 2 ? '#a8301a' : j ? '#ff7a1a' : '#ffd870'); } } else if (a < .75) { const b = Math.floor(t / 130 + i) % 2; glow(c, ex, ey, 7, 6, '#ff6a1a', .6); R(c, ex, ey, 2, 2, b ? '#ff8a2a' : '#b03418'); } else { const k = (a - .75) / .25; c.globalAlpha = 1 - k; puff(c, ex, ey - 1 - k * 7, 1 + k * 2, 'pale', 'white', k); R(c, ex, ey, 2, 1, '#2c2424'); c.globalAlpha = 1; }   // it lands on bare ground or metal and goes out
    }
    tag(c, '30M', 47, 6, '#d8e4b0'); tag(c, '10M', 71, 23, '#f0ecc0'); tag(c, '1.5M', 95, 71, '#fff8dc'); arrow(c, 5, 4, 20, 0, '#fff4d8');
  });

  // ---------- 17. Water bomber ----------
  const bomber = loop(6400, (c, t, p) => {
    const hz = 62, gy = 96, s = 1 - .82 * seg(p, .52, .7), A = () => 0, B = y => 92 + Math.sin(y * .3) * 2 - (y - 66) * .28, water = 76;
    c.drawImage(backdrop('gold', hz, { k: 'bomb', sun: [70, 34, 6], clouds: [[-14, 54, 66, 24, 5], [116, 56, 90, 30, 14]] }), 0, 0); c.drawImage(land('gold', hz, gy, { k: 'bomb', x0: 82 }), 0, 0); DP.row(c, () => 66, 7, 12, pal('spruce', 'gold'), 5, .4, -3, 92);
    mirror(c, A, B, 67, H, t, { mood: 'gold', deep: '#0e6678', glint: '#fff0b4', n: 46, k: 1.25, shore: false }); for (let y = 67; y < H; y++) { const x = B(y); R(c, x, y, 3, 1, y < gy ? '#dcb878' : '#8c6a44'); R(c, x - 2, y, 2, 1, '#4cb0a0'); }
    const G = grove('bomb', 98, 196, [[68, 9, 14, 6, 's'], [76, 14, 20, 9, 'ssp'], [85, 19, 26, 13, 's'], [95, 24, 32, 18, 's']]), wet = p > .52 && p < .86;
    plume(c, 150, 62, t, { n: 20, h: 60, dx: 34, r0: 5, r1: 15, a: 'soot', b: 'mid', turn: (p - .56) * 6400, warm: s * 1.8, w: 26, al: .55 + .4 * s });
    G.forEach((r, j) => { trees(c, r, 'gold', z => (z.x > 122 && z.x < 182 ? (s < .5 ? 2 : 1) : 0)); if (j < 3) { lit(c, 151, r.y - 10, 40 * s, .6 * s, t); blaze(c, 124, 180, r.y + 1, (18 + j * 6) * s, t, j, .1, 5); } });
    if (wet) for (let i = 0; i < 9; i++) { const q = (t / 1100 + rnd(i * 7 + 2)) % 1; c.globalAlpha = (1 - q) * .8 * seg(p, .54, .6) * (1 - seg(p, .8, .86)); puff(c, 124 + i * 7, 80 - q * 34, 3 + q * 6, 'white', 'white', 0); } c.globalAlpha = 1; if (s > .3) embers(c, 124, 180, 72, 50, t, Math.round(24 * s), 24);
    let px, py, dv = 0; if (p < .32) { const k = p / .32; px = lerp(-24, 78, k); py = lerp(54, 80, ease(seg(k, 0, .45))); } else if (p < .5) { const k = (p - .32) / .18; px = lerp(78, 120, k); py = lerp(80, 32, ease(k)); } else if (p < .68) { const k = (p - .5) / .18; px = lerp(120, 172, k); py = 32; } else { const k = (p - .68) / .32; px = lerp(172, 224, k); py = lerp(32, 10, k); }
    // the water it drops: a heavy veil that fans out and falls
    if (p > .51 && p < .74) for (let i = 0; i < 120; i++) { const born = .51 + rnd(i) * .165, a = (p - born) / .065; if (a < 0 || a > 1) continue; const bx = lerp(120, 172, (born - .5) / .18), x = bx + a * (6 + rnd(i + 5) * 14), y = 37 + a * a * 46 + (rnd(i + 9) - .5) * 7 * a; c.globalAlpha = 1 - a * .5; R(c, x, y, a > .5 ? 1 : 2, 2 + a * 3, i % 3 ? '#a8dcec' : '#f4ffff'); if (i % 5 === 0) puff(c, x, y, 2 + a * 3, 'white', 'white', 1); } c.globalAlpha = 1;
    // scooping: the hull skims the lake and two small probes ram water into the tanks (the CL-415 fills on the move)
    const skim = p > .14 && p < .315;
    if (skim) { const X = px - 4; for (let x = Math.max(0, X - 58); x < X; x++) { const a = (X - x) / 58; c.globalAlpha = 1 - a; R(c, x, 85 - (rnd(x + Math.floor(t / 90)) < .4), 1, 1 + (1 - a) * 2, '#f4ffff'); if (x % 3) R(c, x, 88 + a * 5, 1, 1, '#a8e0ec'); } for (let i = 0; i < 46; i++) { const a = (t / 560 + i / 46) % 1, x = X - 4 - a * (14 + rnd(i + 9) * 22), y = 85 - Math.sin(Math.min(1, a * 1.15) * Math.PI) * (7 + rnd(i) * 11) * (.6 + .4 * a); c.globalAlpha = 1 - a * .7; if (a < .55 && i % 3 === 0) puff(c, x, y, 2 + a * 2, 'white', 'white', 1); else R(c, x, y, 1 + (i & 1), 1, '#ffffff'); } c.globalAlpha = 1; }
    plane(c, px, py, t); if (skim) { R(c, px - 2, 84, 1, 3, '#33343c'); R(c, px + 2, 84, 1, 3, '#33343c'); R(c, px - 5, 86, 12, 1, '#ffffff'); }
    grade(c, 'gold', t, { beams: [[34, 16], [70, 10]] });
    const tank = p < .12 ? 0 : p < .32 ? (p - .12) / .2 : p < .5 ? 1 : p < .68 ? 1 - (p - .5) / .18 : 0; panel(c, 3, 3, 52, 14); drop(c, 10, 11, 2); bar(c, 16, 6, 35, 8, tank, '#3b9bd9'); if (skim) tag(c, 'SCOOP', 58, 4); else if (p > .5 && p < .68) tag(c, 'DROP', 58, 4);
  });

  // ---------- 18. Initial attack ----------
  const ia = loop(5600, (c, t, p) => {
    const w = 128, lane = (y0, f) => { c.save(); c.beginPath(); c.rect(0, y0, w, 53); c.clip(); c.translate(0, y0); f(); c.restore(); }, set = (k, m) => { c.drawImage(backdrop(m, 23, { k: 'ia' + k, sun: [k ? 100 : 26, 11, 3], clouds: k ? [[8, 19, 56, 13, 9]] : [[56, 20, 60, 14, 5]], amp: 10, u: .75 }), 0, 0); c.drawImage(land(m, 23, 47, { k: 'ia' + k, y1: 53, seed: k * 9, light: [60, 40, 46, 13] }), 0, 0); };
    const tint = (m, k) => { c.globalCompositeOperation = 'multiply'; c.globalAlpha = k; R(c, 0, 0, w, 53, M(m).all[0]); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }, ROWS = [[28, 7, 10, 5, 's'], [35, 10, 14, 8, 'ssp'], [46, 15, 21, 15, 's']];
    lane(0, () => {   // caught early
      set(0, 'gold'); const g = grove('ia0', -2, 130, ROWS), g1 = seg(p, .04, .22), out = seg(p, .3, .42), s = (.3 + .7 * g1) * (1 - out); g.forEach((r, j) => trees(c, r, 'gold', z => (j === 2 && z.x > 38 && z.x < 84 ? -1 : 0)));
      if (p > .04 && p < .7) plume(c, 51, 38, t, { n: 9, h: 32, dx: 12, r0: 1, r1: 4, a: 'mid', b: 'pale', turn: (p - .31) * 5600, al: .8 * (1 - seg(p, .5, .7)), warm: s }); R(c, 47, 44, 9, 1, '#1c1414'); if (p > .04 && s > .05) { lit(c, 51, 41, 14, s * .8, t); blaze(c, 49 - s * 3, 52 + s * 3, 45, 5 + s * 7, t, 1, .1, 3); }
      if (p > .1) { const x = lerp(132, 64, seg(p, .1, .26)); if (p > .27 && p < .44) hose(c, x - 5, 40, 53, 43, t, 5, 7); person(c, x, 46, '#e8b020', false, true); } tint('gold', .45); if (p > .45) check(c, 47, 14);
    });
    lane(55, () => {   // not caught
      const g2 = ease(seg(p, .04, .85)), l = 50 - g2 * 56, r1 = 50 + g2 * 84, g = grove('ia1', -2, 130, ROWS); set(1, 'gold'); veil(c, g2 * .9, backdrop('fire', 23, { k: 'ia1', clouds: [[-4, 19, 80, 17, 9], [60, 20, 80, 17, 4]], amp: 10, u: .75 }));
      if (p > .04) for (const q of [.2, .5, .8]) plume(c, lerp(l, r1, q), 32, t, { n: 10, h: 34, dx: 22, r0: 2 + g2 * 2, r1: 4 + g2 * 8, a: 'soot', b: 'mid', warm: 1.5, s: q * 10, al: .85 * seg(p, .04, .2) }); strip(c, land('gold', 23, 47, { k: 'ia1a', y1: 53, ramp: ASH }), l + 3, Math.min(w, r1 - 3));
      g.forEach((r, j) => { if (p > .04) { lit(c, (l + r1) / 2, r.y - 6, 8 + g2 * 50, .6, t); blaze(c, Math.max(-4, l), Math.min(132, r1), r.y - 1, 5 + g2 * (11 + j * 4), t, j, .1, 6); } trees(c, r, 'gold', z => (z.x > l && z.x < r1 ? (z.z < .4 ? 2 : 1) : 0)); }); if (p > .04) blaze(c, Math.max(-4, l), Math.min(132, r1), 47, 3 + g2 * 5, t, 8, .1, 6); if (p > .04) embers(c, Math.max(0, l), Math.min(w, r1), 34, 34, t, Math.round(24 * g2), 14); tint('fire', g2 * .3);
    });
    R(c, 0, 53, w, 2, INK.bg); R(c, 0, 53, w, 1, INK.line); panel(c, 128, 0, 64, H, 1); const k = .2 + .8 * ease(seg(p, 0, .45));
    [[3, 137], [97, 165]].forEach(([v, x], i) => { const y0 = 21, h = 66, hk = Math.round(h * k), rh = Math.max(1, Math.round(hk * v / 100)); R(c, x - 1, y0 - 1, 18, h + 2, INK.slot); R(c, x, y0 + h - hk, 16, hk - rh, '#4c6c72'); R(c, x, y0 + h - hk, 2, hk - rh, '#7c9c9c'); R(c, x + 14, y0 + h - hk, 2, hk - rh, '#345058'); R(c, x, y0 + h - rh, 16, rh, '#e8442c'); R(c, x, y0 + h - rh, 2, rh, '#ff8a60'); R(c, x + 14, y0 + h - rh, 2, rh, '#a82820'); R(c, x, y0 + h - hk, 16, 1, i ? '#ffb48c' : '#b0c8c4'); if (i) for (let q = 0; q < rh; q += 3) R(c, x + 2 + (q % 2), y0 + h - q - 1, 12, 1, '#d83a28'); if (k > .95) { txt(c, v + '%', x + 8 - Math.floor(tw(v + '%', 1) / 2), 10, '#ff8a60'); } });
    igIcon(c, 139, 92, 'flame'); mapIcon(c, 165, 92);
  });

  // ---------- 19. Climate ----------
  const climate = loop(6400, (c, t, p) => {
    const rows = [['1980', 4.6, 7.4], ['2000', 4.2, 7.8], ['2020', 3.6, 8.4], ['2040', 3.0, 9.2]], MN = 'JFMAMJJASOND', x0 = 54, cw = 11, gy = 100, K = rows.map((_, r) => ease(seg(p, r * .19 - .04, .12 + r * .19))), sum = K.reduce((a, b) => a + b, 0), warm = cl((sum - 1) / 3);
    const o = { k: 'clim', sun: [30, 20, 7], clouds: [[70, 40, 90, 24, 9]] }; c.drawImage(backdrop('day', 58, o), 0, 0); veil(c, warm, backdrop('heat', 58, o)); c.drawImage(land('day', 58, gy, { k: 'clim' }), 0, 0); veil(c, warm, land('heat', 58, gy, { k: 'clim' })); grove('clim', -3, 196, [[66, 11, 16, 6, 'ssp'], [80, 18, 25, 13, 'ssap'], [99, 27, 37, 24, 'sp']]).forEach(r => trees(c, r, 'day', null, warm)); grades(c, 'day', 'heat', warm, t);
    thermo(c, 5, 5, 84, .15 + .2 * sum); panel(c, 24, 3, 166, 102, .92); for (let i = 0; i < 12; i++) txt(c, MN[i], x0 + i * cw + (MN[i] === 'M' ? 3 : 4), 8, i < 2 || i > 10 ? '#8cc0f0' : i > 3 && i < 9 ? INK.hi : INK.mute); R(c, 28, 15, 158, 1, mix(INK.line, INK.bg, .5));
    rows.forEach(([yr, s, e], r) => {
      const y = 19 + r * 21, k = K[r], al = .3 + .7 * Math.min(1, k * 3); c.globalAlpha = al; txt(c, yr, 31, y + 6, r === 3 ? INK.mute : INK.text);
      for (let i = 0; i < 12; i++) { const cold = i < 3 || i > 9, X = x0 + i * cw, q = cold ? (i < 2 || i > 10 ? '#3c6090' : '#2f5078') : i > 4 && i < 8 ? '#2c6448' : '#28544a'; R(c, X, y, cw - 1, 17, q); R(c, X, y + 13, cw - 1, 4, mix(q, cold ? '#e4f0ff' : '#0a2018', cold ? .75 : .4)); R(c, X, y, cw - 1, 1, mix(q, '#ffffff', .18)); for (const d of [2, 6]) { const g = ART.spruce(d === 2 ? 8 : 6, pal('spruce', cold ? 'winter' : 'day'), i + d); c.globalAlpha = .75 * al; c.drawImage(g, X + d - 2, y + 15 - g.height); c.globalAlpha = al; } } c.globalAlpha = 1; if (k <= 0) return;   // a year: snow, green, snow
      const mid = (s + e) / 2, a = Math.round(x0 + lerp(mid, s, k) * cw), b = Math.round(x0 + lerp(mid, e, k) * cw), col = mix('#f49a2c', '#e8402c', r / 3); c.globalAlpha = 1; glow(c, (a + b) / 2, y + 8, (b - a) * .7, 14, '#c8501a', .5); c.globalAlpha = r === 3 ? .78 : .92; R(c, a, y + 3, b - a, 11, col); c.globalAlpha = 1; R(c, a, y + 3, b - a, 1, mix(col, '#fff4c0', .6)); R(c, a, y + 12, b - a, 2, mix(col, '#5c1010', .4)); if (r === 3) for (let i = a + 2; i < b - 2; i += 6) for (let d = 0; d < 9; d++) if (i + d * .5 < b) R(c, i + d * .5, y + 12 - d, 1, 1, '#ffc09a');   // hatched: a projection
      for (let i = a + 3; i < b - 1; i += 5) flame(c, i, y + 14, 5 + rnd(i + r) * 4 + r * .8, t, i + r);
      if (k > .9 && r > 0) { const [, s0, e0] = rows[r - 1]; for (const [u, v, d] of [[s0, s, -1], [e0, e, 1]]) { const f = x0 + u * cw, g = Math.round(x0 + v * cw); R(c, Math.min(f, g), y + 1, Math.abs(g - f), 1, '#fff4c0'); for (let i = 0; i < 4; i++) R(c, g - d * i, y + 1 - i, 1, 1 + 2 * i, '#ffe27a'); } }
    }); c.globalAlpha = 1;
  });

  // ---------- 20. Mosaic ----------
  // the land as a patchwork: every patch ages, burns and starts again, each at its own time
  const PATCH = (() => { const L = []; for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) L.push({ i, j, n: j * 7 + i, x: i * 24 - 8 + (j % 2 ? 12 : 0), y: 4 + j * 20 }); return L; })(), CYC = 18;
  const SPOTS = (() => { const L = []; PATCH.forEach(o => { for (let q = 0; q < 8; q++) L.push({ o, q, s: o.n * 8 + q, x: Math.round(o.x + 3 + (q % 4) * 5.4 + rnd(o.n * 8 + q) * 3 + (q > 3 ? 2 : 0)), y: Math.round(o.y - 4 + (q > 3 ? 11 : 0) + rnd(o.n * 5 + q * 3) * 6) }); }); return L.sort((a, b) => a.y - b.y); })();
  const ageOf = (o, step) => ((o.n * 7 + o.j * 5 + Math.floor(rnd(o.n) * 3)) % CYC + step) % CYC;
  const patchAt = memo('patchAt', () => { const m = new Uint8Array(150 * H); for (let y = 0; y < H; y++) for (let x = 0; x < 150; x++) { const X = x + 7 * (noise(x * .14, y * .14) - .5), Y = y + 7 * (noise(x * .14 + 20, y * .14) - .5); let b = 0, d = 1e9; for (const o of PATCH) { const q = Math.hypot(X - o.x - 12, (Y - o.y - 5) * 1.15); if (q < d) { d = q; b = o.n; } } m[y * 150 + x] = b; } return m; });
  const PG = { burn: ['#1c0e10', '#3a1a14', '#5c2818', '#8c3c1c'], ash: ASH, young: ['#1f5a34', '#3f8a3c', '#74b044', '#bcd85c'], mid: ['#0f3c34', '#1f5e38', '#3a7c3c', '#6c9c40'], old: ['#07222a', '#0c3434', '#16483a', '#2c6440'] };
  const clsOf = a => (a === 0 ? 'burn' : a === 1 ? 'ash' : a < 6 ? 'young' : a < 12 ? 'mid' : 'old');
  const patchGround = step => memo('pg' + step, () => { const b = buf(), C = PATCH.map(o => PG[clsOf(ageOf(o, step))].map(rgb)); for (let y = 0; y < H; y++) for (let x = 0; x < 150; x++) { const v = fbm(x * .08, y * .12) + (bay(x, y) - .5) * .22; b.set(x, y, C[patchAt[y * 150 + x]][v > .64 ? 3 : v > .49 ? 2 : v > .35 ? 1 : 0]); } return b.done(); });
  function mosaicAt(c, step, sub) {
    const t = (step + sub) * 540, cnt = { young: 0, mid: 0, old: 0 }, S = pal('spruce', 'day'), A = pal('aspen', 'day'); c.drawImage(patchGround(step), 0, 0); const fires = [];
    for (const o of PATCH) { const k = clsOf(ageOf(o, step)); if (cnt[k] !== undefined) cnt[k]++; if (k === 'burn') { fires.push(o); glow(c, o.x + 12, o.y + 3, 26, 20, '#d8501a', .85 * Math.sin(Math.min(1, sub * 1.4 + .2) * Math.PI * .6)); } }
    for (const { o, q, s, x, y } of SPOTS) {
      const age = ageOf(o, step), k = clsOf(age), a = age + sub;
      if (k === 'burn') { tree(c, 'spruce', x, y, 15, pal('spruce', 'day', 0, sub > .4 ? 1 : .5), s, 0); flame(c, x + 1, y + 1, (10 + rnd(s) * 9) * Math.sin(Math.min(1, sub + .15) * Math.PI * .8), t, s, .1, q % 3 ? .6 : 0); }
      else if (k === 'ash') { if (q % 2) tree(c, 'snag', x, y, 9 + rnd(s) * 5, null, s, 0); }
      else if (k === 'young') { const g = (a - 2) / 4; if (q % 4 === 1 && g > .35) tree(c, 'aspen', x, y, 5 + g * 5, A, s, .25); for (let i = 0; i < 3; i++) { const X = x + rnd(s + i) * 6 - 3, Y = y + rnd(s + i * 3) * 6 - 1, h = 1 + 3 * Math.sin(cl(g * 1.1 + .15) * 2.6); R(c, X, Y - h, 1, h, '#3f7a3a'); if (g < .85) { R(c, X, Y - h - 1, 1, 2, '#f06cb8'); R(c, X, Y - h - 2, 1, 1, '#ffc0e4'); } } }
      else if (k === 'mid') { if (q % 2 === 0 || q === 5) tree(c, 'aspen', x, y, 11 + (a - 6) * .7 + rnd(s) * 3, A, s, .35); }
      else tree(c, 'spruce', x, y, 15 + (a - 12) * .6 + rnd(s) * 5, S, s, .4);
    }
    for (const o of PATCH) if (clsOf(ageOf(o, step)) === 'ash' && sub < .8) { c.globalAlpha = (1 - sub) * .8; puff(c, o.x + 12 + sub * 5, o.y - 6 - sub * 12, 3 + sub * 3, 'mid', 'pale', sub); c.globalAlpha = 1; }
    for (const o of fires) { c.globalAlpha = .75; puff(c, o.x + 13 + sub * 4, o.y - 13 - sub * 8, 3 + sub * 3, 'soot', 'mid', sub, 1); c.globalAlpha = 1; }
    return cnt;
  }
  let next = null;
  const mosaic = (c, t) => {
    t = Math.max(0, t); const clean = x => { x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false; x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }, step = Math.floor(t / 540) % CYC, sub = (t % 540) / 540, S = pal('spruce', 'day'), A = pal('aspen', 'day'); clean(c); const cnt = mosaicAt(c, step, sub);
    if (sub > .55) { next = next || mk(W, H); clean(next[1]); mosaicAt(next[1], (step + 1) % CYC, 0); veil(c, ease(seg(sub, .55, 1)), next[0]); }
    grade(c, 'day', t, { beams: [[10, 16], [60, 26]] });
    panel(c, 148, 0, 44, H, 1); const tot = cnt.young + cnt.mid + cnt.old || 1, prev = { young: 0, mid: 0, old: 0 }; PATCH.forEach(o => { const k = clsOf(ageOf(o, (step + 1) % CYC)); if (prev[k] !== undefined) prev[k]++; }); const t2 = prev.young + prev.mid + prev.old || 1;
    [['young', '#a8dc5c'], ['mid', '#4c9c54'], ['old', '#1f6a54']].forEach(([k, col], i) => bar(c, 153 + i * 13, 19, 10, 68, lerp(cnt[k] / tot, prev[k] / t2, ease(seg(sub, .5, 1))) * 1.55, col, true));
    R(c, 158, 98, 1, 5, '#3f7a3a'); R(c, 157, 95, 2, 3, '#f06cb8'); R(c, 158, 94, 1, 1, '#ffc0e4'); R(c, 155, 100, 1, 3, '#a8dc5c'); tree(c, 'aspen', 171, 103, 12, A, 1, 0); tree(c, 'spruce', 184, 103, 15, S, 1, 0); check(c, 166, 6);
  };

  // ---------- 21. Peatlands ----------
  const PWET = [[45, ['#5c5a24', '#7c7a30', '#a09c40', '#c06a48'], .8], [64, ['#4c2e1c', '#5e3c24', '#724c2e', '#8c6440'], .5], [84, ['#321c14', '#42281a', '#523422', '#684630'], .45], [100, ['#1e100c', '#2a1812', '#38221a', '#4a3024'], .4], [108, ['#4c4642', '#645c52', '#7c7262', '#948872'], .3]], PDRY = [[45, ['#6c5428', '#947436', '#bc984c', '#d8bc78'], .8], [64, ['#7c5834', '#9a7244', '#b48c58', '#ccaa74'], .5], [84, ['#64442a', '#7e5a38', '#987048', '#b08c5c'], .45], [100, ['#4c3422', '#62462e', '#785a3c', '#8c6e4c'], .4], [108, ['#4c4642', '#645c52', '#7c7262', '#948872'], .3]];
  const peat = loop(6400, (c, t, p) => {
    const dry = ease(seg(p, .04, .4)), burn = seg(p, .3, .62), wet = ease(seg(p, .64, .86)), wl = dry * (1 - wet), sy = 41, hz = 25, wty = Math.round(45 + wl * 44), fire = burn * (1 - seg(p, .64, .76)), W1 = wall('pw', sy, PWET, { roots: 9, stones: 101 }), W2 = wall('pd', sy, PDRY, { roots: 9, stones: 101 });
    const o = { k: 'peat', sun: [120, 15, 4], clouds: [[20, 21, 76, 13, 7]], amp: 9, u: .75 }; c.drawImage(backdrop('gold', hz, o), 0, 0); veil(c, fire * .75, backdrop('haze', hz, o)); c.drawImage(land('gold', hz, sy, { k: 'peat', y1: sy }), 0, 0);
    if (wl < .7) { c.globalAlpha = 1 - wl; for (const [x, y, w] of [[34, 35, 22], [70, 32, 15], [152, 36, 20], [112, 34, 12]]) for (let j = 0; j < 3; j++) R(c, x + j * 2, y + j, w - j * 3, 1, j ? '#5cb0bc' : '#e0f4e0'); c.globalAlpha = 1; }   // pools in the moss
    grove('peat', 26, 196, [[31, 6, 9, 9, 's'], [40, 11, 18, 22, 'ss']]).forEach(r => trees(c, r, 'gold', z => (burn > .6 && z.x > 92 && z.x < 150 && z.y > 35 ? 1 : 0), wl * .5));
    c.drawImage(W1, 0, 0); if (wl > .02) { c.globalAlpha = Math.min(1, wl * 1.4); c.drawImage(W2, 0, sy, W, wty - sy, 0, sy, W, wty - sy); c.globalAlpha = 1; } c.drawImage(wetOf('pw', W1, sy), 0, wty, W, 101 - wty, 0, wty, W, 101 - wty);
    const ex = [88, 152], eat = burn * (1 - wet * .2), deep = x => sy + 3 + eat * 27 * Math.pow(Math.max(0, Math.sin(seg(x, ex[0], ex[1]) * Math.PI)), .55) * (.7 + .5 * noise(x * .13, 4));
    if (eat > 0) for (let x = ex[0]; x < ex[1]; x++) { const y = Math.min(deep(x), 90); for (let Y = sy; Y < y; Y++) R(c, x, Y, 1, 1, noise(x * .3, Y * .4) > .6 ? '#34241f' : noise(x * .5, Y * .3) > .3 ? '#1c1212' : '#0e080a'); R(c, x, y, 1, 1, '#8c7c70'); if (fire > .1 && rnd(x + Math.floor(t / 280)) < .7 * fire) R(c, x, y - 1, 1, 1, rnd(x * 3 + Math.floor(t / 190)) < .4 ? '#ffc030' : '#ff6a1a'); }
    for (let i = 0; i < 74; i++) { const x = 28 + rnd(i) * 160, y = sy + 6 + rnd(i + 99) * 52; if (x > ex[0] - 1 && x < ex[1] && y < deep(x) + 2) continue; R(c, x, y, 2, 2, '#0a0608'); R(c, x, y, 1, 1, '#8c9094'); }   // stored carbon
    // the ditch that drains the bog, later closed by a log dam
    for (let y = sy - 1; y < sy + 27; y++) { const w = 17 - (y - sy) * .3; R(c, 13 - w / 2, y, w, 1, y < sy + 3 ? '#0e1a20' : '#0c0a0e'); R(c, 13 - w / 2, y, 1, 1, '#8c6444'); R(c, 13 + w / 2, y, 1, 1, '#4c3020'); } const dl = Math.round(lerp(4, 23, 1 - wl)); for (let y = sy + 27 - dl; y < sy + 27; y++) { const w = 15 - (y - sy) * .3; R(c, 13 - w / 2 + 1, y, w - 1, 1, y === sy + 27 - dl ? '#a8ecf8' : '#2474a4'); } if (wl > .1 && wet === 0) for (let i = 0; i < 4; i++) { const q = (t / 1100 + i / 4) % 1; R(c, 34 - q * 14, 52 + i * 6 + q * 3, 3, 1, '#7cc8e8'); }
    if (wet > 0) { const y = Math.round(lerp(-6, 0, ease(seg(wet, 0, .4)))); c.globalAlpha = seg(wet, 0, .15); for (let i = 0; i < 4; i++) { R(c, 2, sy - 5 + i * 5 + y, 23, 4, '#7c5030'); R(c, 2, sy - 5 + i * 5 + y, 23, 1, '#c08c58'); R(c, 2, sy - 2 + i * 5 + y, 23, 1, '#3c2418'); } R(c, 6, sy - 8 + y, 2, 24, '#a87444'); R(c, 19, sy - 8 + y, 2, 24, '#6c4428'); c.globalAlpha = 1; }
    waterline(c, wty, t, wty < sy + 26 ? 23 : 0);
    if (fire > 0) { coals(c, 120, Math.min(deep(120) - 3, 80), 24, 9, 44, t, fire); lit(c, 120, sy - 2, 26, fire * .7, t); blaze(c, 104, 138, sy + 1, 4 + fire * 8, t, 1, .1, 6); }
    if (burn > 0 && p < .8) for (let i = 0; i < 7; i++) { const a = (t / 2900 + i / 7) % 1, x = ex[0] + 8 + i * 8 + a * 14 + Math.sin(a * 6 + i) * 2, y = sy - 4 - a * 34; c.globalAlpha = cl(a * 6) * (1 - a * a) * seg(p, .3, .36) * (1 - seg(p, .72, .8)); puff(c, x, y, 5, 'mid', 'pale', a * .6, 1 - a * 3); txt(c, 'C', x - 1, y - 2, '#fff4d8', 1, '#1c1418'); } c.globalAlpha = 1; if (wet > 0 && p < .9) plume(c, 118, sy - 2, t, { n: 10, h: 30, dx: 16, r0: 2, r1: 7, w: 24, a: 'white', b: 'white', al: .8 * (1 - seg(p, .8, .9)) });
    grades(c, 'gold', 'haze', fire * .6, t, { py: sy }); panel(c, 174, 2, 16, 37); txt(c, 'C', 181, 5, INK.text); bar(c, 177, 12, 10, 24, 1 - .35 * burn, '#7c848c', true);
  });

  // ---------- 21b. Beavers: a fire runs into the wet ground around a pond ----------
  const beaver = loop(7600, (c, t, p) => {
    const gy = 95, hz = 42, run = seg(p, .12, .5), die = ease(seg(p, .56, .74)), fx = lerp(-26, 60, run), smoke = 1 - seg(p, .84, .97), A = y => 84 - (y - 74) * .55 + Math.sin(y * .4) * 2.5, B = y => 164 + (y - 74) * .5 + Math.sin(y * .34 + 2) * 3;
    c.drawImage(backdrop('gold', hz, { k: 'bvr', sun: [150, 20, 5], clouds: [[84, 36, 90, 24, 8]] }), 0, 0); c.drawImage(land('gold', hz, gy, { k: 'bvr' }), 0, 0);
    plume(c, fx - 6, 56, t, { n: 20, h: 54, dx: 62, r0: 4, r1: 13, a: 'soot', b: 'mid', warm: 1.4 * (1 - die), al: .9 * seg(p, .1, .2) * smoke * (1 - .5 * die), bend: 1 });
    const G = grove('bvr', -2, 196, [[50, 9, 14, 5, 's'], [60, 14, 20, 9, 'sssp'], [74, 20, 27, 13, 'ssa'], [91, 25, 33, 20, 'ssa']]);
    const wetZ = (x, y) => x > 66 && x < 184 && y > 55 && y < 98;
    for (let y = 56; y < 100; y += 2) for (let x = 64; x < 186; x += 3) if (noise(x * .2, y * .3) > .58) R(c, x, y, 2, 1, (x + y) % 2 ? '#8cc850' : '#4c9a48');   // green, wet ground
    front(c, t, { rows: G, mood: 'gold', ash: land('gold', hz, gy, { k: 'bvrash', ramp: ASH }), x: j => fx + [4, 0, -2, -6][j], h: j => p < .12 ? 0 : (9 + j * 5) * (1 - die), lean: .5, deep: 15, state: z => (z.y > 56 && z.y < 94 && z.x > A(z.y) - 5 && z.x < B(z.y) + 5 ? -1 : undefined) });
    mirror(c, A, B, 66, 89, t, { mood: 'gold', deep: '#0e6678', glint: '#fff0b4', n: 26, k: 1.1 });
    for (const [x, h, s] of [[100, 21, 3], [154, 24, 7], [145, 15, 5]]) c.drawImage(ART.snag(h, s), x, 72 - h);
    c.drawImage(ART.lodge(), 0, 0, 20, 13, 108, 58, 30, 19); for (let i = 0; i < 6; i++) R(c, 110 + i, 78 + i, 26 - i * 2, 1, i % 2 ? '#3c5c50' : '#1c4c54');
    for (let i = 0; i < 3; i++) c.drawImage(ART.dam(), 72 + i * 31, 85 + (i === 1 ? 1 : 0));
    const q = (t / 7600 * 2) % 1, bx = 152 - q * 62, by = 81 + Math.sin(q * 12) * .8; if (q < .96) { c.save(); c.translate(Math.round(bx) + 20, Math.round(by) - 9); c.scale(-1, 1); c.drawImage(ART.beaver('swim', true), 0, 0); c.restore(); for (let i = 1; i < 4; i++) { R(c, bx + 16 + i * 5, by + 1 + i * .6, 4, 1, '#d0f0e4'); R(c, bx + 16 + i * 5, by - i * .6, 4, 1, '#90ccc8'); } }
    if (p > .1 && die < 1) embers(c, fx - 14, fx + 2, 72, 40, t, Math.round(16 * (1 - die)), 30);
    grades(c, 'gold', 'haze', .45 * seg(p, .2, .5) * smoke, t, { beams: [[120, 16], [160, 20]] }); motes(c, t, 'pollen', 12, 46, 90);
    tag(c, 'WET GROUND', 104, 4); if (die >= 1 && smoke > 0) check(c, 70, 40);
  });

  // ---------- 22. Fuel close-up: black spruce (ladder fuels -> crown fire) ----------
  const f_spruce = loop(6400, (c, t, p) => {
    const gy = 95, tx = 78, th = 86, arrive = seg(p, 0, .24), climb = seg(p, .26, .56), crownK = seg(p, .56, .68), burning = p >= .56 && p < .88, after = p >= .84, fade = 1 - seg(p, .78, .88), hot = cl(climb * .3 + (p >= .56 ? .7 * seg(p, .56, .62) : 0)) * (1 - seg(p, .86, .98) * .7);
    c.drawImage(backdrop('dusk', 58, { k: 'fs', sun: [26, 34, 6], clouds: [[70, 46, 90, 26, 5]] }), 0, 0); veil(c, hot, backdrop('fire', 58, { k: 'fs', clouds: [[20, 44, 140, 36, 5]] })); c.drawImage(land('dusk', 58, gy, { k: 'fs' }), 0, 0);
    const xs = p < .26 ? lerp(-14, tx + 6, ease(arrive)) : lerp(tx + 6, 176, seg(p, .26, .8)); strip(c, land('dusk', 58, gy, { k: 'fsash', ramp: ASH }), 0, xs - 5);
    if (p > .28) plume(c, tx + 5, gy - (12 + climb * 30 + crownK * 34), t, { n: 18, h: 52, dx: 44, r0: 3 + crownK * 4, r1: 7 + crownK * 9, a: 'soot', b: 'mid', turn: (p - .82) * 6400, warm: burning ? 2 * fade : 1 - seg(p, .8, .88), al: seg(p, .28, .36) * (.9 - .3 * seg(p, .82, .95)) });
    grove('fs', -2, 160, [[64, 13, 19, 7, 's'], [74, 20, 28, 14, 's']]).forEach(r => trees(c, r, 'dusk')); [[18, 50, 88, 2], [130, 56, 87, 3], [150, 40, 91, 4]].forEach(([x, h, y, s]) => { const g = bigSpruce(h, pal('spruce', 'dusk'), s); c.drawImage(g, x - (g.width >> 1), y - g.height + 2); });
    if (p < .9) { lit(c, Math.min(xs, 160) - 10, gy - 10, 22, .5 * (1 - seg(p, .84, .9)), t); blaze(c, Math.max(-4, xs - 34), xs, gy - 7, 7 * (1 - seg(p, .84, .9)), t, 3, .2, 5); }
    const G = bigSpruce(th, pal('spruce', 'dusk'), 2), B = bigSpruce(th, pal('spruce', 'dusk', 0, 1), 2), dx = tx - (G.width >> 1), dy = gy - G.height + 2, ch = p < .56 ? climb * th * .45 : th * .45 + crownK * th * .57, bh = after ? G.height : cl(ch - 7, 0, G.height); c.globalAlpha = .4; c.drawImage(ART.castShadow(G), dx + 1, gy - 1); c.globalAlpha = 1; c.drawImage(G, dx, dy); if (bh > 0) { const sr = Math.round(G.height - bh); c.drawImage(B, 0, sr, G.width, G.height - sr, dx, dy + sr, G.width, G.height - sr); }
    for (let j = 0; j < 11; j++) {   // dead lower branches: the ladder
      const y = gy - 3 - j * 3.4, s = j % 2 ? 1 : -1, x = tx + s * (6 + rnd(j) * 3), len = 11 - j * .5; for (let d = 0; d <= len; d++) { const hy = gy - y, X = x + s * d, Y = y + d * .35 + (d > len - 2 ? -1 : 0), done = ch > hy + 10 || after, on = !done && ch > hy - 2 && p > .25, q = done ? '#1c1414' : on ? ((d + Math.floor(t / 90)) % 3 ? '#ff7a1a' : '#ffe05a') : d % 3 ? '#b8a88c' : '#d8c8a8'; R(c, X, Y, 1, 1, q); if (!on && !done) { R(c, X, Y + 1, 1, 1, '#54463c'); if (d % 3 === 1) R(c, X, Y - 1, 1, 1, '#a09078'); } }
    }
    if (p >= .24 && p < .58) { lit(c, tx, gy - ch * .6, 14 + climb * 26, .75, t); for (let y = 0; y < ch; y += 3.5) for (const s of [-1, 0, 1]) { if (ch - y > 34) continue; flame(c, tx + s * (4 + 8 * rnd(y * 7 + s + 9)) * (1 - y / 110), gy - y, 7 + rnd(y + s * 3) * 9, t, y + s * 5, .1 * s); } }
    if (burning) { lit(c, tx, gy - 46, 66, .85 * fade * seg(p, .56, .62), t); torch(c, tx, gy - 2, th * (.6 + .4 * fade), (.34 + crownK * .7) * fade, t, 3, .08, .2); embers(c, tx - 16, tx + 18, gy - 50, 66, t, 40, 44); }
    blaze(c, Math.max(-4, xs - 30), xs, gy, 9 * (1 - seg(p, .84, .9)), t, 1, .2, 4); if (after) for (let i = 0; i < 16; i++) if (rnd(i + Math.floor(t / 260)) > .4) R(c, tx - 16 + rnd(i + 20) * 34, gy - 1 - rnd(i + 40) * (i % 3 ? 3 : 44), 1, 1, i % 2 ? '#ff7a1a' : '#ffc030');
    grades(c, 'dusk', 'fire', hot, t);
    panel(c, 158, 3, 31, 102); const on = [p < .88, climb > .02 && p < .88, burning]; tree(c, 'spruce', 173, 34, 27, pal('spruce', 'day', 0, on[2] ? .5 : 0), 1, 0); if (on[2]) { glow(c, 173, 22, 20, 18, '#d8501a', .7); flame(c, 169, 33, 13, t, 1); flame(c, 177, 34, 12, t, 2); flame(c, 173, 24, 17, t, 4); } arrow(c, 172, 46, 8, 3, on[2] ? '#ff9a3c' : '#35525a');
    for (const x of [165, 179]) { R(c, x, 49, 2, 25, '#8a6238'); R(c, x, 49, 1, 25, '#d8ac70'); } for (let i = 0; i < 5; i++) { const y = 70 - i * 5, q = on[1] && (p >= .56 || climb * 5 > i + .3); if (q) glow(c, 173, y, 12, 4, '#ff7a1a', .6); R(c, 167, y, 12, 1, q ? '#ffe05a' : '#c49a60'); R(c, 167, y + 1, 12, 1, q ? '#e8501a' : '#5c3c24'); } arrow(c, 172, 86, 8, 3, on[1] ? '#ff9a3c' : '#35525a');
    R(c, 162, 98, 23, 3, '#5c3c24'); for (let x = 162; x < 185; x++) R(c, x, 97 - (x % 3 === 0), 1, 2, x % 4 ? '#5c9040' : '#a0c050'); if (on[0] && p > .02) { flame(c, 167, 98, 8, t, 1); flame(c, 173, 98, 10, t, 2); flame(c, 179, 98, 7, t, 3); }
  });

  // ---------- 23. Fuel close-up: jack pine (bare trunk, cones open in heat) ----------
  const TUFT = [[2, 3, 9, 6], [-9, 11, 10, 6], [11, 13, 11, 6], [0, 17, 9, 5], [-19, 21, 9, 5], [20, 25, 10, 5], [5, 29, 9, 5], [-13, 34, 10, 5], [21, 38, 7, 4], [-3, 41, 7, 4]], CONES = [[-14, 14], [13, 17], [-22, 25], [22, 29], [-9, 37], [3, 23], [16, 41]];
  const bigPine = () => memo('bigPine', () => {
    const b = buf(64, 94), cx = 31, P = pal('pine', 'gold'), X = y => cx + Math.sin((92 - y) * .035) * 1.8, e = srand(8);
    TUFT.forEach(([x, y, rx, ry], i) => i % 2 && clump(b, cx + x + 1, y + 4, rx * .95, ry, P, i + 3, .26));
    for (let y = 6; y < 94; y++) { const w = y > 60 ? 4 : y > 30 ? 3 : 2, x0 = Math.round(X(y) - w / 2), gold = y < 46; for (let i = 0; i < w; i++) b.set(x0 + i, y, i === 0 ? (gold ? '#f0a45c' : '#c88458') : i === w - 1 ? '#4c2630' : gold ? '#b8623a' : '#8a5040'); if (y % 4 === 1) b.set(x0 + 1, y, '#5c3028'); if (e() < .22) b.set(x0 + Math.floor(e() * w), y, '#e0b088'); }
    TUFT.forEach(([x, y]) => { const y1 = y + 8, n = Math.abs(x); for (let j = 0; j <= n; j++) { const q = j / Math.max(1, n), X1 = X(y1) + Math.sign(x) * j, Y1 = y1 - q * 5; b.set(X1, Y1, '#b8683c'); b.set(X1, Y1 + 1, '#5c3028'); } }); [[-1, 54], [1, 63], [-1, 72], [1, 49]].forEach(([s, y]) => { for (let j = 2; j < 7; j++) b.set(X(y) + s * j, y - j * .3, j > 4 ? '#a89484' : '#6c5048'); });
    TUFT.forEach(([x, y, rx, ry], i) => { if (i % 2) return clump(b, cx + x - 1, y, rx * .8, ry * .7, P, i + 40); clump(b, cx + x, y, rx, ry, P, i + 13); for (let k = 0; k < 9; k++) { const a = e() * 6.283; b.set(cx + x + Math.cos(a) * (rx + 1), y + Math.sin(a) * (ry + .6), P[Math.sin(a) < 0 ? 3 : 1]); } }); return b.done();
  });
  const coneBox = heat => memo('cb' + heat, () => { const b = buf(), A = [0, 1, 2, 3, 4, 5].map(v => rgb(v ? mix(mix(INK.bg, '#28606a', v / 7), '#b84a18', heat * v / 6) : INK.bg)); for (let y = 4; y < 104; y++) for (let x = 112; x < 188; x++) { const v = Math.floor((1 - Math.hypot((x - 142) / 46, (y - lerp(44, 92, heat)) / 60)) * 5 + bay(x, y)); if (v > 0) b.set(x, y, A[Math.min(5, v)]); } return b.done(); });
  const f_pine = loop(6400, (c, t, p) => {
    const gy = 96, tx = 52, top = gy - 91, fire = seg(p, .04, .44), xs = lerp(-12, 124, fire), burning = p > .04 && p < .48, heat = ease(seg(p, .1, .4)) * (1 - seg(p, .6, .8)), open = ease(seg(p, .4, .55)), seedT = seg(p, .54, .84), sprout = seg(p, .82, .97), o = { k: 'fp', sun: [88, 30, 5], clouds: [[-10, 44, 80, 24, 5], [84, 50, 60, 18, 9]] };
    c.drawImage(backdrop('gold', 60, o), 0, 0); veil(c, heat * .85, backdrop('heat', 60, o)); c.drawImage(land('gold', 60, gy, { k: 'fp' }), 0, 0); strip(c, land('gold', 60, gy, { k: 'fpash', ramp: ASH }), 0, xs - 4);
    grove('fp', -2, 112, [[66, 13, 18, 9, 'p'], [76, 20, 28, 19, 'p']]).forEach((r, j) => { trees(c, r, 'gold', z => (Math.abs(z.x - tx) < 7 ? -1 : 0)); if (burning) blaze(c, xs - 22, xs, r.y, 6 + j * 2, t, j, .3, 5); }); if (burning) plume(c, xs - 12, gy - 12, t, { n: 12, h: 48, dx: 40, r0: 2, r1: 9, a: 'mid', b: 'pale', warm: 1.5, al: .75 });
    if (burning) lit(c, xs - 10, gy - 6, 24, .6, t); const tree1 = bigPine(); c.globalAlpha = .4; c.drawImage(ART.castShadow(tree1), tx - 30, gy - 1); c.globalAlpha = 1; c.drawImage(tree1, tx - 31, top); if (xs > tx + 4) for (let y = 0; y < 15; y++) for (let i = 0; i < 4; i++) if (y < 10 || rnd(y * 5 + i) < .5) R(c, tx - 2 + i, gy - 1 - y, 1, 1, i ? '#1c1214' : '#4c3a38');
    CONES.forEach(([x, y]) => { const X = tx + x, Y = top + y; if (open < .5) { R(c, X, Y, 3, 4, '#5c4434'); R(c, X, Y, 2, 3, '#a48864'); R(c, X, Y, 1, 1, '#f0dcb0'); } else { R(c, X - 1, Y, 5, 5, '#54301c'); R(c, X - 1, Y, 2, 1, '#e8b070'); R(c, X + 2, Y + 1, 2, 1, '#c08448'); R(c, X - 1, Y + 2, 2, 1, '#d89c58'); R(c, X + 1, Y + 3, 2, 1, '#a86c38'); } });
    if (heat > .1) for (let i = 0; i < 12; i++) { const a = (t / 1100 + i / 12) % 1; c.globalAlpha = .7 * heat * Math.sin(a * Math.PI); for (let j = 0; j < 4; j++) R(c, tx - 22 + i * 4 + Math.sin(a * 8 + i + j * .7) * 1.6, gy - 14 - a * 50 + j, 1, 1, '#ffecb4'); } c.globalAlpha = 1;
    if (burning) { blaze(c, xs - 26, xs, gy, 10, t, 5, .3, 4); if (Math.abs(xs - tx - 4) < 16) { flame(c, tx - 3, gy, 13, t, 9); flame(c, tx + 4, gy, 15, t, 11); } embers(c, xs - 22, xs, gy - 10, 40, t, 14, 22); }
    for (let i = 0; i < 9; i++) { const [sx, sy] = CONES[i % 7], lx = 7 + i * 11, k = seg(seedT, i * .06, i * .06 + .5); if (k <= 0) continue; if (k < 1) seedS(c, lerp(tx + sx, lx, k) + Math.sin(k * 12 + i) * 3, lerp(top + sy + 4, gy - 3, k), t, i); else if (sprout <= 0) R(c, lx, gy - 3, 2, 1, '#2c1810'); else { const h = 1 + Math.round(sprout * 6); R(c, lx, gy - 2 - h, 1, h, '#5c8a3c'); if (h >= 3) { R(c, lx - 1, gy - 2 - h, 3, 1, '#b4d864'); R(c, lx - 2, gy - 1 - h, 2, 1, '#74a848'); R(c, lx + 1, gy - 1 - h, 2, 1, '#3c7a40'); } } }
    grades(c, 'gold', 'heat', heat, t, { beams: [[6, 14], [40, 20]] });
    const ix = 111, iy = 3, iw = 78, ih = 102, X = 141; panel(c, ix, iy, iw, ih, 1); c.drawImage(coneBox(Math.round(heat * 10) / 10), 0, 0);   // the cone up close, light around it
    R(c, ix + 1, 13, 54, 4, '#6c3c2c'); R(c, ix + 1, 13, 54, 1, '#d88c54'); R(c, ix + 1, 16, 54, 1, '#3c1e1c'); for (let i = 0; i < 9; i++) { const a = -2.5 + i * .3; for (let j = 0; j < 9; j++) R(c, ix + 12 + Math.cos(a) * j, 13 + Math.sin(a) * j, 1, 1, j > 6 ? '#b8d864' : i % 2 ? '#3f8a48' : '#6cac50'); } cone(c, X, 17, open, 11); thermo(c, 173, 8, 68, .1 + .85 * heat);
    if (heat > .05) { glow(c, X, 100, 34, 26, '#c8501a', .7 * heat); [[122, 11], [131, 8], [141, 13], [151, 9], [160, 12]].forEach(([x, h], i) => flame(c, x, 104, 4 + heat * h, t, i)); for (let i = 0; i < 8; i++) { const a = (t / 900 + i / 8) % 1; c.globalAlpha = .7 * Math.sin(a * Math.PI) * heat; for (let j = 0; j < 4; j++) R(c, 122 + i * 5 + Math.sin(a * 8 + i + j) * 1.5, 88 - a * 30 + j, 1, 1, '#ffe8b0'); } c.globalAlpha = 1; }
    if (heat > .35 && open < .7) for (let i = 0; i < 4; i++) { const a = (t / 900 + i / 4) % 1, x = X - 6 + i * 5, y = 26 + i * 6 + a * 18; R(c, x, y, 1, 3, '#e8a030'); R(c, x, y, 1, 1, '#fff4b0'); } for (let i = 0; i < 6; i++) { const k = seg(seedT, i * .09, i * .09 + .5); if (k > 0 && k < 1) { const x = X + (i % 2 ? 7 : -6) + (i - 2.5) * 6 * k + Math.sin(k * 10 + i) * 3, y = lerp(30 + i * 5, 100, k); seedS(c, x, y, t, i); R(c, x, y + 1, 2, 1, '#8a5a34'); } }
  });

  // ---------- 24. Fuel close-up: aspen & birch (fire drops to a creep) ----------
  const singed = (g, h, s, d) => memo('sg' + h + s + d, () => {   // the leaves on the fire side turn brown, leaf by leaf
    const a = bigAspen(h, pal('aspen', 'day', 1, .25), s), w = a.width, b = buf(w, a.height), D = a.getContext('2d').getImageData(0, 0, w, a.height).data; for (let y = 0; y < h * .62; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; if (D[o + 3] && x / w * 1.25 + noise(x * .28, y * .28) * .6 - y / h * .35 < d * .72) b.set(x, y, [D[o], D[o + 1], D[o + 2]]); } return b.done();
  });
  const f_aspen = loop(6000, (c, t, p) => {
    const gy = 95, xf = lerp(34, 128, seg(p, 0, .6)), hf = p < .62 ? 1 - ease(seg(xf, 38, 114)) : 0, out = hf < .08, sf = 1 - seg(p, .22, .44), hz = 58;
    c.drawImage(backdrop('day', hz, { k: 'fa', sun: [108, 26, 5], clouds: [[40, 48, 74, 26, 7], [118, 52, 70, 20, 11]] }), 0, 0); c.drawImage(land('day', hz, gy, { k: 'fa', light: [112, 84, 70, 22] }), 0, 0); strip(c, land('day', hz, gy, { k: 'faash', ramp: ['#14100f', '#2c2420', '#4a3e30', '#7c6c4c'] }), 0, xf - 3);
    grove('fa', 40, 196, [[63, 11, 16, 8, 'aas'], [72, 18, 25, 15, 'a']]).forEach(r => trees(c, r, 'day')); if (sf > .05) plume(c, 18, 40, t, { n: 16, h: 40, dx: 50, r0: 6, r1: 13, a: 'soot', b: 'mid', warm: 2, al: sf });
    [[7, 56, 90, 1], [36, 46, 86, 3], [21, 64, gy, 2]].forEach(([x, h, y, s], i) => { const g = bigSpruce(h, pal('spruce', 'day', 0, .5 + .5 * (1 - sf)), s); c.drawImage(g, x - (g.width >> 1), y - g.height + 2); if (sf > .05) torch(c, x, y, h * (.5 + .5 * sf), .95 * sf, t, i * 9, .15, .16); }); lit(c, 20, 56, 46, .75 * sf, t);
    const AS = [[70, 64, 1, 90], [146, 62, 3, 91], [108, 72, 2, gy]];
    AS.forEach(([x, h, s, y], i) => {
      const g = bigAspen(h, pal('aspen', 'day'), s), X = x - (g.width >> 1), Y = y - g.height + 2; c.globalAlpha = .35; c.drawImage(ART.castShadow(g), X + 1, y - 1); c.globalAlpha = 1; c.drawImage(g, X, Y);
      if (i === 0) {   // the first tree takes the hit: bark charred low down, leaves scorched on the fire side
        const d = seg(xf, 54, 80), hh = Math.round(d * 25); for (let j = 0; j < hh; j++) if (j < hh - 5 || rnd(j + 3) < .5) for (let q = -1; q < 3; q++) if (rnd(j * 3 + q) < .85) R(c, x + q - 1, y - j, 1, 1, q < 0 ? '#5c4a44' : '#1c1414'); if (d > 0) c.drawImage(singed(g, h, s, Math.round(d * 5) / 5), X, Y);
        if (d > 0 && !out) { flame(c, x - 2, y, 5 + 11 * hf, t, 31); flame(c, x + 3, y, 4 + 7 * hf, t, 32); } if (d >= 1 && p < .8) for (let k = 0; k < 6; k++) if ((Math.floor(t / 190) + k) % 3) R(c, x - 1 + k % 3, y - 2 - k * 3, 1, 1, k % 2 ? '#ff7a1a' : '#ffc030');
      }
      for (let j = 0; j < 8; j++) { const q = (t / 1900 + rnd(i * 8 + j)) % 1; if (q > .45) continue; const a = rnd(j + i * 20 + 5) * 6.283, k = Math.sqrt(rnd(j + 60)) * .7; c.globalAlpha = Math.sin(q / .45 * Math.PI); const x1 = x + Math.cos(a) * k * h * .3, y1 = y - h * .67 + Math.sin(a) * k * h * .24; R(c, x1, y1 - 1, 1, 3, '#d8fcff'); R(c, x1 - 1, y1, 3, 1, '#9ce4f8'); c.globalAlpha = 1; }   // water in the leaves
    });
    for (let i = 0; i < 74; i++) { const x = 44 + rnd(i) * 146, y = gy - rnd(i + 90) * 12, b = x < xf - 3, h = 2 + rnd(i + 5) * 4; R(c, x, y - h, 1, h, b ? '#7a6840' : i % 3 ? '#4c943c' : '#84bc48'); if (i % 4 === 0) { R(c, x - 1, y - h, 3, 1, b ? '#94805a' : '#b8dc60'); } }
    if (!out) { lit(c, xf - 8, gy - 8, 12 + hf * 22, .7, t); blaze(c, xf - 20, xf - 2, gy - 7, 4 + hf * 18, t, 4, .3, 4); blaze(c, xf - 18, xf, gy, 3.5 + hf * 22, t, 2, .3, 4); plume(c, xf - 6, gy - 8, t, { n: 12, h: 38, dx: 22, r0: 2, r1: 7, a: 'mid', b: 'pale', turn: (p - .2) * 6000, warm: hf, al: .75 }); } else if (p < .92) plume(c, 118, gy - 3, t, { n: 9, h: 26, dx: 10, r0: 1, r1: 5, a: 'white', b: 'white', al: .7 * (1 - seg(p, .8, .92)) });
    grade(c, 'day', t, { beams: [[64, 18], [96, 26], [140, 10]] }); motes(c, t, 'pollen', 18, 30, 92);
    panel(c, 171, 3, 18, 102); tree(c, 'aspen', 180, 26, 17, pal('aspen', 'day'), 1, 0); bar(c, 175, 30, 10, 60, hf * .97, mix('#ffc030', '#ec3c28', hf), true); for (let x = 173; x < 187; x += 3) R(c, x, 38, 2, 1, '#c8f080'); flame(c, 180, 103, 10, t);
  });

  // ---------- 25. Fuel close-up: peatland (smoulders underground) ----------
  const FEN = [[37, ['#54682c', '#788c38', '#a8b44c', '#c86c50'], .9], [52, ['#7c5830', '#98703e', '#b48c50', '#d0ac70'], .55], [73, ['#4e3020', '#64402a', '#7c5236', '#94683e'], .5], [94, ['#2c1812', '#3a2218', '#4c3022', '#604030'], .45], [108, ['#4c4642', '#645c52', '#7c7262', '#948872'], .3]];
  const f_peat = loop(6400, (c, t, p) => {
    const sy = 34, wty = 72, xf = lerp(20, 178, p), dn = ease((1 - Math.cos(p * Math.PI * 4)) / 2), hz = 21, wl = wall('fen', sy, FEN, { roots: 12, stones: 95 });
    c.drawImage(backdrop('day', hz, { k: 'fpt', sun: [30, 11, 4], clouds: [[70, 17, 66, 11, 5]], amp: 9, u: .7 }), 0, 0); veil(c, dn, backdrop('night', hz, { k: 'fpt', sun: [30, 10, 4], amp: 9, u: .7 })); c.drawImage(land('day', hz, sy, { k: 'fpt', y1: sy }), 0, 0); veil(c, dn, land('night', hz, sy, { k: 'fpt', y1: sy }));
    grove('fpt', 0, 196, [[27, 5, 9, 8, 's']]).forEach(r => { trees(c, r, 'day'); c.globalAlpha = dn; for (const z of r.list) tree(c, 'spruce', z.x, z.y, z.h, pal('spruce', 'night'), z.s, 0); c.globalAlpha = 1; });
    c.drawImage(wl, 0, 0); c.drawImage(wetOf('fen', wl, wty), 0, wty, W, 95 - wty, 0, wty, W, 95 - wty); waterline(c, wty, t);
    const bot = x => Math.min(sy + 24 + 7 * noise(x * .11, 3) + (x < xf - 30 ? 3 : 0), wty - 3), sk = x => 2 + 2.5 * noise(x * .09, 8);   // the hollow the fire leaves; the surface sinks into it
    for (let x = 0; x < xf - 4; x++) { const q = seg(xf - x, 4, 14), b = lerp(sy + 14, bot(x), q), s = sk(x) * q; c.drawImage(c.canvas, x, sy - 6, 1, 6, x, sy - 6 + s, 1, 6); R(c, x, sy + s, 1, 2, '#3a2c28'); R(c, x, sy + s, 1, 1, x % 5 ? '#544440' : '#9c8c84'); for (let y = Math.round(sy + s + 2); y < b; y++) { const v = noise(x * .45, y * .8) + (bay(x, y) - .5) * .2; R(c, x, y, 1, 1, v > .7 ? '#34221e' : v > .34 ? '#1c100e' : '#110a0b'); } R(c, x, b, 1, 2, x % 3 ? '#a09088' : '#d0c4b8'); if (xf - x < 44 && rnd(x + Math.floor(t / 300)) < .42 * (1 - (xf - x) / 44)) R(c, x, b - 1, 1, 1, rnd(x + 9) < .3 ? '#ffc030' : '#ff5a1a'); }
    coals(c, xf, sy + 15, 9, 12, 44, t); glow(c, xf, sy + 14, 40, 26, '#b03810', .45 + .2 * dn); for (let i = 0; i < 6; i++) { const a = -1 + i * .4; for (let j = 8; j < 13 + rnd(i) * 7; j++) if ((j + i + Math.floor(t / 180)) % 3) R(c, xf + Math.cos(a) * j, sy + 15 + Math.sin(a) * j, 1, 1, j > 14 ? '#a02c18' : '#ff7a1a'); }
    for (let i = 0; i < 64; i++) { const x = xf + 3 + rnd(i) * (W - xf), h = 1 + rnd(i + 5) * 2; if (x < W) R(c, x, sy - h, 1, h, ['#a8c050', '#688c38', '#d8785c', '#e8e4c8'][i % 4]); }
    [[14, 15], [44, 18], [74, 14], [104, 20], [130, 15], [158, 19], [182, 16]].forEach(([x, h], i) => { if (x < xf - 6) { const k = seg(xf - x, 6, 20), g = ART.snag(h - 2, i); c.save(); c.translate(x, sy + 2 + sk(x) * k); c.rotate((i % 2 ? 1 : -1) * .28 * k); c.drawImage(g, -5, -g.height + 1); c.restore(); } else tree(c, 'spruce', x, sy, h, pal('spruce', dn > .5 ? 'night' : 'day'), i, 0); });
    plume(c, xf - 10, sy, t, { n: 16, h: 30, dx: 20, r0: 1, r1: 5, w: 22, a: 'pale', b: 'white', al: .55, sp: 3600 }); lit(c, xf, sy - 3, 16, .3 + .4 * dn, t); grades(c, 'day', 'night', dn, t, { py: sy }); glow(c, xf, sy + 14, 24, 20, '#d04a14', .35 + .3 * dn);
  });

  // ---------- 26. Fuel close-up: regrowth (fireweed burns fast but weakly) ----------
  const FIELD = (() => { const L = []; for (let i = 0; i < 250; i++) { const y = lerp(56, 92, Math.pow(rnd(i + 900), .75)); L.push({ x: rnd(i + 300) * W, y, s: .4 + .6 * (y - 56) / 36, r: rnd(i + 17), h: rnd(i + 3), i }); } return L.sort((a, b) => a.y - b.y); })();
  const f_grass = loop(5200, (c, t, p) => {
    const gy = 93, run = seg(p, .1, .42), xf = lerp(-14, 222, run), active = p > .1 && p < .44, started = p > .1, re = ease(seg(p, .46, .92)), hz = 50, ash = land('day', hz, gy, { k: 'fgash', ramp: ASH });
    c.drawImage(backdrop('day', hz, { k: 'fg', sun: [64, 24, 5], clouds: [[-10, 44, 76, 28, 5], [70, 46, 90, 26, 13]] }), 0, 0); c.drawImage(land('day', hz, gy, { k: 'fg' }), 0, 0); if (started) { c.globalAlpha = 1 - re; strip(c, ash, 0, xf - 4); c.globalAlpha = 1; }
    const front1 = y => xf + 9 * Math.sin(y * .21) - (92 - y) * .35;
    if (started && p < .66) plume(c, Math.min(xf, 196) - 16, 66, t, { n: 16, h: 44, dx: 24, r0: 2, r1: 8, w: 40, a: 'pale', b: 'white', al: .75 * (1 - seg(p, .5, .66)), warm: active ? 1 : 0 });
    const sn = [[24, 74, 30], [62, 66, 22], [104, 90, 42], [150, 70, 26], [176, 86, 38]]; let si = 0;
    const plant = (o, k) => { const h = (o.r < .5 ? 9 + o.h * 8 : o.r < .86 ? 4 + o.h * 4 : 8) * o.s * k, X = Math.round(o.x + Math.sin(t / 520 + o.x * .09) * (o.s > .7 ? 1 : .4)), y = o.y; if (h < 1) return; if (o.r < .5) { R(c, X, y - h, 1, h, '#3f7a3a'); if (o.s > .65) for (let j = 1; j < h * .5; j += 2) R(c, X + (j % 4 === 1 ? -1 : 1), y - j, 1, 1, j % 4 === 1 ? '#7cbc48' : '#2c6438'); if (k > .6) { const f = h * .5; R(c, X, y - h - 1, 1, f, '#d0489c'); R(c, X - 1, y - h + 1, 1, f * .7, '#f894d0'); if (o.s > .6) R(c, X + 1, y - h + 2, 1, f * .7, '#a03484'); R(c, X, y - h - 2, 1, 1, '#ffd4ee'); } } else if (o.r < .86) { R(c, X, y - h, 1, h, '#b4b848'); R(c, X + 1, y - h * .7, 1, h * .7, '#74883a'); R(c, X, y - h, 1, 1, '#f0e890'); } else { R(c, X, y - h, 1, h, '#6a4a2e'); for (let j = 0; j < h - 1; j += 2) { const w = 1 + j * .4; R(c, X - w, y - h + j, w, 1, o.i % 2 ? '#5c9c54' : '#b4e060'); R(c, X, y - h + j, w + 1, 1, o.i % 2 ? '#1f5c40' : '#5ca84a'); } } };
    let row0 = 0; const lines = [60, 70, 80, 91];
    const fire1 = y => { const x = front1(y); if (active && x > -10 && x < W + 14) { lit(c, x - 6, y - 4, 15, .5, t); blaze(c, x - 14, x, y, 7 + (y - 56) * .13, t, y, .8, 3); } };
    for (const o of FIELD) { while (si < sn.length && [...sn].sort((a, b) => a[1] - b[1])[si][1] < o.y) { const [x, y, h] = [...sn].sort((a, b) => a[1] - b[1])[si]; tree(c, 'snag', x, y, h, null, si, 0); si++; } while (row0 < 4 && lines[row0] < o.y) fire1(lines[row0++]); if (started && o.x < front1(o.y) - 4) { if (re < .5) { c.globalAlpha = 1 - re * 2; R(c, o.x, o.y - 1, 1, 1 + (o.i % 3 === 0), '#141012'); c.globalAlpha = 1; } if (p > .46) plant(o, .15 + .85 * re); } else plant(o, 1); } while (row0 < 4) fire1(lines[row0++]);
    if (started && p < .56) for (let i = 0; i < 24; i++) { const x = rnd(i) * W; if (x < xf - 10 && rnd(i + Math.floor(t / 200)) > .5) R(c, x, 60 + rnd(i + 30) * 32, 1, 1, i % 2 ? '#ff7a1a' : '#c03a18'); } if (active) { embers(c, xf - 16, xf, 80, 30, t, 14, 34); } air(c, t, 0, W, 40, 80, 5, .55);
    grade(c, 'day', t, { beams: [[24, 20], [60, 14]] }); motes(c, t, 'pollen', 16, 40, 90); panel(c, 3, 3, 40, 13); arrow(c, 9, 9, 28, 0, '#fff4d8');
    const k = ease(seg(p, .08, .24)) * (1 - ease(seg(p, .5, .58))); panel(c, 124, 3, 65, 27); for (let i = 0; i < 3; i++) for (const d of [0, 4]) { R(c, 129 + i + d, 8 + i, 1, 1, '#ffd23f'); R(c, 129 + i + d, 12 - i, 1, 1, '#ffd23f'); } bar(c, 140, 7, 45, 7, .9 * k, '#ffc838'); pix(c, 131, 18, FL5, IGC); bar(c, 140, 18, 45, 7, .22 * k, '#ff7a2a');
  });

  // ground crew: two firefighters scrape a fireguard down to bare mineral soil; the surface fire reaches it and stops
  const crewD = loop(6400, (c, t, p) => {
    const gy = 92, hz = 44, dig = ease(seg(p, .05, .4)), adv = ease(seg(p, .2, .7)), out = seg(p, .72, .9), lx = 96, fy = y => lx + (y - 70) * .35;
    c.drawImage(backdrop('gold', hz, { k: 'crew', sun: [44, 26, 5], clouds: [[80, 40, 84, 24, 5], [-20, 38, 50, 16, 8]] }), 0, 0); c.drawImage(land('gold', hz, gy, { k: 'crew', light: [84, 80, 60, 20] }), 0, 0); const ft = lerp(196, lx + 17, adv);
    const ash = land('gold', hz, gy, { k: 'crewash', ramp: ASH }); for (let y = 54; y < gy; y += 2) { const x = Math.round(ft + (y - 70) * .35 + 4 * noise(y * .2, 3)); if (x < W) c.drawImage(ash, x, y, W - x, 2, x, y, W - x, 2); }
    for (let y = 54; y < gy + 3; y++) { const k = seg(dig, (y - 54) / 60, (y - 54) / 60 + .4), w = (3 + (y - 54) * .3) * k, x = fy(y); if (w < 1) continue; for (let i = 0; i < w; i++) { const v = noise((x + i) * .5, y * .5); R(c, x + i, y, 1, 1, i === 0 || i >= w - 1 ? '#6c4a30' : v > .62 ? '#ecca90' : v > .35 ? '#cc9c62' : '#a87848'); } if (y % 3 === 0) R(c, x - 2, y, 2, 1, '#8a5c38'); }   // the fireguard: bare mineral soil
    const G = grove('crew', -3, 198, [[51, 10, 15, 6, 's'], [61, 15, 22, 10, 'ssp'], [73, 21, 29, 16, 'ssp'], [90, 28, 37, 23, 's']]); plume(c, ft + 26, 58, t, { n: 16, h: 58, dx: 24, r0: 4, r1: 13, w: 40, a: 'mid', b: 'pale', turn: (p - .74) * 6400, warm: 1 - out, al: (.8 - .3 * out) * seg(p, .1, .3) });
    G.forEach((r, j) => { const x = ft + (r.y - 70) * .35; trees(c, r, 'gold', z => { if (z.y > 57 && z.x > lx - 40 - (z.y - 60) * .3 && z.x < lx + 14 + (z.y - 54) * .5) return -1; return z.x > x + 6 ? .5 : 0; }); if (j && out < 1) { const h = (6 + j * 2.4) * (1 - out); lit(c, x + 14, r.y - 4, 26, .55 * (1 - out), t); blaze(c, x + 1, x + 14, r.y, h * 1.25, t, j, -.35, 3); blaze(c, x + 16, W + 4, r.y, h * .7, t, j + 6, -.2, 7); } });
    if (out < 1) embers(c, ft + 6, W, 80, 40, t, Math.round(16 * (1 - out)), -14); else for (let i = 0; i < 12; i++) if (rnd(i + Math.floor(t / 300)) > .5) R(c, 126 + rnd(i + 5) * 60, 66 + rnd(i + 9) * 24, 1, 1, '#ff7a1a');
    for (let j = 0; j < 2; j++) { const y = [78, 90][j], x = lerp([70, 62][j], fy(y) - 4, .4 + .6 * dig), k = Math.sin(t / 190 + j * 2), work = p < .46; person(c, x, y, j ? '#c0563a' : '#f2c230', false, true); const a = work ? k * 3 : 0; for (let i = 0; i < 9; i++) R(c, x + 3 + i * .7, y - 9 + i * .95 + a * (i / 9), 1, 1, i > 6 ? '#c8d0d4' : '#c08a50'); R(c, x + 8, y - 1 + a, 4, 2, '#d8e0e4'); if (work && k > .6) for (let i = 0; i < 4; i++) R(c, x + 10 + rnd(i + Math.floor(t / 90)) * 7, y - 2 - rnd(i * 3 + Math.floor(t / 90)) * 6, 1, 1, i % 2 ? '#d8a868' : '#8a5c38'); }
    grade(c, 'gold', t, { beams: [[4, 18], [44, 26], [92, 10]] }); motes(c, t, 'pollen', 16, 46, 90); if (out >= 1) check(c, lx + 6, 40);
  });

  // helitack: a helicopter dips its bucket in a lake (it fills), flies over and drops on the fire
  const heliD = loop(6400, (c, t, p) => {
    const gy = 94, hz = 50, out = ease(seg(p, .74, .92)), A = y => 6 - (y - 62) * .3, B = y => 66 + Math.sin((y - 60) * .12) * 12 + (y - 74) * .1;
    c.drawImage(backdrop('gold', hz, { k: 'heli', sun: [82, 28, 6], clouds: [[-12, 44, 72, 26, 5], [94, 46, 100, 30, 14]] }), 0, 0); c.drawImage(land('gold', hz, gy, { k: 'heli' }), 0, 0); const G = grove('heli', -3, 198, [[56, 10, 15, 6, 's'], [66, 15, 22, 9, 'ssp'], [78, 20, 28, 14, 's'], [93, 26, 34, 20, 's']]); trees(c, G[0], 'gold');
    mirror(c, A, B, 62, 90, t, { mood: 'gold', deep: '#0e6678', glint: '#fff0b4', n: 34, k: 1.2 }); for (let y = 61; y < 91; y++) { R(c, B(y), y, 2, 1, '#e0bc7c'); R(c, B(y) - 2, y, 2, 1, '#4cb0a0'); } R(c, 0, 90, B(90) + 2, 1, '#e0bc7c');
    plume(c, 156, 58, t, { n: 18, h: 60, dx: 26, r0: 5, r1: 14, w: 26, a: 'soot', b: 'mid', turn: (p - .76) * 6400, warm: (1 - out) * 2, al: .9 - .35 * out });
    G.slice(1).forEach((r, j) => { trees(c, r, 'gold', z => (z.x < B(Math.min(90, z.y)) + 7 && z.y < 92 && z.y > 58 || (z.y > 86 && z.x > 8 && z.x < 66) ? -1 : z.x > 128 && z.x < 184 && j < 2 ? 1 : 0)); if (j < 2 && out < 1) { lit(c, 156, r.y - 8, 38, .65 * (1 - out), t); blaze(c, 130, 182, r.y + 1, (19 + j * 5) * (1 - out), t, j, .1, 5); } });
    const k1 = ease(seg(p, .01, .2)), dip = Math.sin(Math.PI * seg(p, .2, .42)), k2 = ease(seg(p, .44, .66)), hx = lerp(lerp(-24, 34, k1), 152, k2) + Math.sin(t / 700) * .8, hy = 14 + Math.sin(t / 520) * .8, line = Math.round(30 + dip * 26), fill = seg(p, .28, .4), tip = p > .68 && p < .88, left = tip ? 1 - seg(p, .68, .84) : p > .88 ? 0 : fill, sw = Math.sin(t / 430) * 1.2 - (p > .44 && p < .66 ? 5 * Math.sin(seg(p, .44, .66) * Math.PI) : 0), by = hy + line, bx = hx + sw;
    if (out > 0 || tip) for (let i = 0; i < 9; i++) { const q = (t / 1200 + rnd(i * 7 + 2)) % 1; c.globalAlpha = (1 - q) * .8 * seg(p, .7, .76) * (1 - seg(p, .9, .98)); puff(c, 134 + i * 5, 74 - q * 30, 3 + q * 5, 'white', 'white', 0); } c.globalAlpha = 1; if (out < 1) embers(c, 130, 182, 66, 44, t, Math.round(22 * (1 - out)), 18);
    if (dip > .6) { c.globalAlpha = seg(dip, .6, 1); for (let i = 0; i < 3; i++) { const q = (t / 900 + i / 3) % 1; c.globalAlpha = (1 - q) * seg(dip, .6, .9); R(c, bx - 6 - q * 12, 73, 5, 1, '#f0fff8'); R(c, bx + 2 + q * 12, 73, 5, 1, '#f0fff8'); R(c, bx - 4 - q * 8, 75 + q * 2, 8 + q * 16, 1, '#a8e4e4'); } c.globalAlpha = 1; }
    grade(c, 'gold', t, { beams: [[40, 18], [82, 12]] }); for (let i = 0; i <= line - 9; i++) { const q = i / (line - 9); R(c, hx - 1 + sw * q * q, hy + 9 + i, 1, 1, i % 2 ? '#1c1c24' : '#4c4c54'); }
    R(c, bx - 5, by, 10, 1, '#ffd08a'); for (let i = 0; i < 7; i++) R(c, bx - 5 + i * .3, by + 1 + i, 10 - i * .6, 1, i > 4 ? '#b8501c' : '#f0822a'); R(c, bx - 4, by + 1, 1, 5, '#ffc070'); const h = Math.round(left * 5); if (h > 0) { R(c, bx - 3, by + 6 - h, 6, h, '#4ab0e0'); R(c, bx - 3, by + 6 - h, 6, 1, '#d0f8ff'); }
    if (dip > .85) for (let i = 0; i < 9; i++) R(c, bx - 9 + rnd(i + Math.floor(t / 90)) * 17, 72 - rnd(i * 7 + Math.floor(t / 90)) * 6, 1 + i % 2, 1, '#ffffff'); if (p > .4 && p < .52) for (let i = 0; i < 6; i++) { const q = (t / 420 + i / 6) % 1; R(c, bx - 3 + i, by + 8 + q * 22, 1, 2, '#c8f0f8'); }
    if (tip && left > 0) for (let i = 0; i < 80; i++) { const a = (t / 520 + rnd(i)) % 1, y = by + 8 + a * a * (74 - by); c.globalAlpha = .95 - a * .35; R(c, bx - 3 + rnd(i + 5) * 6 + (rnd(i + 9) - .4) * a * 20, y, a > .5 ? 1 : 2, 2 + a * 3, i % 3 ? '#9cd8ec' : '#f4ffff'); } c.globalAlpha = 1;
    heliS(c, hx, hy, t); if (out >= 1) check(c, 152, 34);
  });
  return {
    fwi, wind, spot, lightning, human, crown, rxburn, regrowth, fuel, zombie, pyrocb, heat, drought,
    arson, aspen: aspenD, crew: crewD, heli: heliD, smoke, firesmart, bomber, ia, climate, mosaic, peat, beaver,
    f_spruce, f_pine, f_aspen, f_peat, f_grass
  };
})();
