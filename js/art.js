// ---------- Boreal Fire Seasons: pixel art (all drawn in code) ----------
// Light comes from the upper left. Sprites are generated once and cached.

const ART = (() => {
  const cache = {};
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }
  function srand(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
  const P = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };

  // palettes: [outline, shadow, mid, light, highlight]
  const PAL = {
    // shadows lean to deep teal, lit sides to warm yellow-green: the light in the game is always a little golden
    spruce: { spring: ['#06242c', '#0e4040', '#1d6248', '#3f8a4c', '#a4c860'], summer: ['#05202a', '#0b3a3e', '#175844', '#357f46', '#94ba50'], autumn: ['#0c1f30', '#14383e', '#275440', '#57763e', '#c0a848'], winter: ['#16304c', '#24506a', '#4a7c90', '#c4d8ee', '#ffffff'] },
    pine: { spring: ['#0c2c30', '#175040', '#2f7a44', '#63a24a', '#c0d468'], summer: ['#0a2830', '#14483e', '#2a6e40', '#579644', '#b2c858'], autumn: ['#142634', '#244640', '#456a3c', '#84903c', '#dcb850'], winter: ['#1a344e', '#2c5870', '#528294', '#ccdef0', '#ffffff'] },
    aspen: { spring: ['#1c5a48', '#3f8e48', '#74b850', '#a8d85c', '#e4f490'], summer: ['#144c48', '#2f7e46', '#5ca84a', '#94c84e', '#d8ea78'], autumn: ['#7a2c2c', '#c2542a', '#ec8a2c', '#fcbc3c', '#ffec8c'] },
    scorch: ['#0a0806', '#1c1410', '#2e1e14', '#4a2a18', '#6a3a1c'],
    haze1: ['#4c848c', '#4c848c', '#5c9698', '#74aca4', '#8cc0ac'], haze1a: ['#8c5870', '#8c5870', '#a0687a', '#b87c78', '#d0947c'], haze1w: ['#6c88b8', '#6c88b8', '#809cc8', '#a4bce0', '#c4d4f0'],
    haze2: ['#1c5254', '#1c5254', '#286458', '#3c7c5c', '#589460'], haze2a: ['#4c3454', '#4c3454', '#644458', '#885c54', '#b07c50'],
    haze2w: ['#48649c', '#48649c', '#5c78ac', '#90a8d4', '#c0d0f0'], haze3w: ['#243c74', '#2c4680', '#40609c', '#90a8d8', '#dce8ff'],   // the same tree lines in snow
    haze3: ['#0a3038', '#0a3038', '#144440', '#286048', '#488050'], haze3a: ['#241c38', '#241c38', '#38303c', '#5c4c3c', '#94743c']
  };

  // distant trees are flat silhouettes: their trunks take the haze colour too, never bark brown or birch white
  for (const k of ['haze1', 'haze2', 'haze3', 'haze1a', 'haze2a', 'haze3a', 'haze1w', 'haze2w', 'haze3w']) PAL[k].mono = true;

  // one stand is never one green: v 0 as painted, 1 cooler and deeper, 2 warmer and sunnier, 3 (aspen in autumn) red
  const varied = new Map();
  function vary(pal, v) {
    if (!v || !pal || pal.mono || pal === PAL.scorch) return pal;
    let m = varied.get(pal); if (!m) varied.set(pal, m = {}); if (m[v]) return m[v];
    const [to, amt] = [0, ['#0a3a5c', .2], ['#c89a30', .17], ['#d8301c', .42]][v], T = to.match(/\w\w/g).map(h => parseInt(h, 16));
    return m[v] = pal.map((c, i) => '#' + c.slice(1).match(/\w\w/g).map((h, j) => Math.round(parseInt(h, 16) * (1 - amt) + T[j] * amt).toString(16).padStart(2, '0')).join(''));
  }

  // ---- black spruce: narrow spire with drooping branch tiers and a club top ----
  function spruce(h, pal, seed) {
    const v = seed % 5, key = 'sp' + h + pal.join() + v;
    if (cache[key]) return cache[key];
    const w = Math.max(5, Math.round(h * (v === 3 ? 0.36 : v === 4 ? 0.48 : 0.42))) | 1, [c, x] = mk(w + 2, h + 3), cx = (w + 2) >> 1, r = srand(v * 977 + h * 31 + 5);
    // trunk
    P(x, cx, h - 2, 1, 4, pal.mono ? pal[1] : '#4a2e1c'); P(x, cx + 1, h - 1, 1, 3, pal.mono ? pal[0] : '#24160c');
    // branch tiers: each one starts narrow, droops outward and ends in ragged tips; left and right differ a little
    const tier = h > 22 ? 4 : 3 + (v % 2);
    let jl = 0, jr = 0;
    for (let y = 0; y < h; y++) {
      const t = y % tier, depth = y / h;
      if (t === 0) { jl = r() < .3 ? 1 : 0; jr = r() < .3 ? 1 : 0; }
      const full = depth * w * 0.425 + t * 0.55;
      let hl = Math.floor(full) - (h > 12 ? jl : 0), hr = Math.floor(full) - (h > 12 ? jr : 0);
      if (y < 3) hl = hr = y === 0 ? 0 : 1; // club top
      hl = Math.max(0, hl); hr = Math.max(0, hr);
      for (let dx = -hl; dx <= hr; dx++) {
        const side = dx < 0 ? hl : hr, rel = side ? dx / side : 0;
        let tone = 2;
        if (rel < -0.3) tone = 3; if (rel < -0.55 && t < 2) tone = 4;
        if (rel > 0.3) tone = 1;
        if (t === 0 && y > 3 && Math.abs(rel) < .8) tone = Math.max(0, tone - 2);          // shadow under the tier above
        else if (t === tier - 1) tone = Math.max(1, tone - 1);
        if (Math.abs(dx) === side && side > 0) tone = rel < 0 ? (t === tier - 1 ? 3 : 2) : 0;   // lit tips left, dark edge right
        if (r() < 0.07) tone = Math.max(0, tone - 1);
        if (depth > .72 && !pal.mono && h > 12 && tone > 0 && (depth > .88 || (dx + y) % 2)) tone--;   // the foot of the tree stands in the shade of the stand
        P(x, cx + dx, y, 1, 1, pal[tone]);
      }
    }
    P(x, cx, 0, 1, 1, pal[4]);
    return cache[key] = c;
  }

  // ---- jack pine: tall bare trunk, clumpy crown ----
  function pine(h, pal, seed) {
    const key = 'pn' + h + pal.join() + (seed % 4);
    if (cache[key]) return cache[key];
    const w = Math.max(8, Math.round(h * 0.55)), [c, x] = mk(w + 4, h + 3), cx = (w + 4) >> 1, r = srand(seed * 7 + h);
    // trunk: 2-3 px wide with a lit left edge, bark flecks and a few bare branch stubs (jack pine self-prunes)
    const ty0 = Math.floor(h * 0.3), th = h - ty0 + 2, tw = h >= 24 ? 3 : 2, tl = cx - (tw >> 1);
    P(x, tl, ty0, tw, th, '#8e4430'); P(x, tl, ty0, 1, th, '#e08a4c'); P(x, tl + tw - 1, ty0, 1, th, '#4e2434');
    for (let y = ty0 + 2; y < h; y += 3 + Math.floor(r() * 3)) P(x, tl + Math.floor(r() * tw), y, 1, 1, '#4a2814');
    for (let y = ty0 + 3; y < h * 0.7; y += 4 + Math.floor(r() * 4)) { const s = r() < .5 ? -1 : 1; P(x, s < 0 ? tl - 1 : tl + tw, y, 1, 1, '#5e3018'); }
    // crown: several blobs
    const blobs = 3 + Math.floor(h / 8);
    for (let i = 0; i < blobs; i++) {
      const bx = cx + Math.round((r() - 0.5) * w * 0.7), by = Math.round(1 + r() * h * 0.45), br = 2 + Math.floor(r() * (w * 0.22));
      for (let yy = -br; yy <= br; yy++) for (let xx = -br - 1; xx <= br + 1; xx++) {
        const d = (xx * xx) / ((br + 1) * (br + 1)) + (yy * yy) / (br * br);
        if (d > 1) continue;
        let tone = 2; if (xx + yy < -br * 0.5) tone = 3; if (xx + yy < -br * 1.1) tone = 4; if (xx + yy > br * 0.6) tone = 1; if (d > 0.85) tone = Math.min(tone, 1);
        if (yy === br) tone = 0;
        if (r() < 0.07) tone = Math.max(0, tone - 1);
        P(x, bx + xx, by + yy, 1, 1, pal[tone]);
      }
    }
    return cache[key] = c;
  }

  // ---- aspen / birch: white trunk with black marks, round leafy crown ----
  function aspen(h, pal, seed) {
    const key = 'as' + h + pal.join() + (seed % 4);
    if (cache[key]) return cache[key];
    const w = Math.max(9, Math.round(h * 0.6)), [c, x] = mk(w + 2, h + 3), cx = (w + 2) >> 1, r = srand(seed * 3 + h);
    P(x, cx, h * 0.3, 1, h * 0.7 + 2, pal.mono ? pal[1] : '#f2f0e6'); P(x, cx + 1, h * 0.3, 1, h * 0.7 + 2, pal.mono ? pal[0] : '#b8b6ac');
    if (!pal.mono) for (let y = Math.floor(h * 0.35); y < h; y += 3 + Math.floor(r() * 2)) P(x, cx + (r() < .5 ? 0 : 1), y, 1, 1, '#1e1e1e');
    const br = Math.round(w * 0.42), cy = Math.round(h * 0.32);
    const inside = (xx, yy, k) => (xx * xx + yy * yy * 1.4) / (br * br) <= 1 + k;
    for (let yy = -br; yy <= br; yy++) for (let xx = -br; xx <= br; xx++) {
      const d = (xx * xx + yy * yy * 1.4) / (br * br);
      if (!inside(xx, yy, (r() - 0.5) * 0.25)) continue;
      let tone = 2; if (xx + yy < -br * 0.4) tone = 3; if (xx + yy > br * 0.5) tone = 1; if (d > 0.9) tone = Math.min(tone, 1);
      P(x, cx + xx, cy + yy, 1, 1, pal[tone]);
    }
    // trembling leaves: small lit clusters, each with a shadow below it
    for (let i = 0; i < br * 2.2; i++) {
      const a = r() * 6.28, q = Math.sqrt(r()) * br * .8, lx = Math.round(Math.cos(a) * q), ly = Math.round(Math.sin(a) * q * .8), up = lx + ly < br * .3;
      if (!inside(lx, ly + 1, -.15)) continue;
      P(x, cx + lx, cy + ly, 2, 1, pal[up ? 4 : 3]); P(x, cx + lx, cy + ly + 1, 2, 1, pal[up ? 2 : 0]);
    }
    return cache[key] = c;
  }

  // ---- aspen in winter: a white trunk with fine bare twigs ----
  function bare(h, seed) {
    const key = 'ba' + h + (seed % 4); if (cache[key]) return cache[key];
    const w = Math.max(9, Math.round(h * .55)) | 1, [c, x] = mk(w + 2, h + 2), cx = (w + 2) >> 1, r = srand((seed % 4) * 53 + h);
    for (let y = Math.round(h * .5); y > 1; y -= 2) for (const s of [-1, 1]) { const L = Math.round((1 - Math.abs(y / h - .28) * 2.4) * w * .5 * (.6 + r() * .5)); for (let i = 1; i <= L; i++) P(x, cx + s * i, y - i * .8, 1, 1, i > L * .6 ? '#c8d4dc' : '#7a6e64'); }
    P(x, cx, 1, 1, h + 1, '#f2f0e6'); P(x, cx + 1, Math.round(h * .3), 1, h, '#a8aeb4');
    for (let y = Math.round(h * .35); y < h; y += 3 + Math.floor(r() * 2)) P(x, cx + (r() < .5 ? 0 : 1), y, 1, 1, '#2a2a2a');
    return cache[key] = c;
  }

  // ---- burned snag ----
  function snag(h, seed) {
    const key = 'sn' + h + (seed % 4); if (cache[key]) return cache[key];
    const [c, x] = mk(9, h + 2), r = srand((seed % 4) * 71 + h);
    P(x, 4, 0, 1, h + 2, '#1c1714'); P(x, 5, 2, 1, h, '#0f0c0a'); if (h > 9) P(x, 3, Math.round(h * .45), 1, h, '#3c322a');   // charcoal trunk with an ash-grey lit side
    P(x, 4, 0, 1, 2, '#5a4e44');
    for (let y = 2; y < h - 3; y += 2 + Math.floor(r() * 3)) {   // broken branch stubs, longer lower down
      const s = r() < .5 ? -1 : 1, L = 1 + Math.floor(r() * (1.2 + y / h * 2));
      for (let i = 1; i <= L; i++) P(x, (s < 0 ? 4 : 5) + s * i, y - (i > 1 ? 1 : 0), 1, 1, i === L ? '#3c322a' : '#1c1714');
    }
    return cache[key] = c;
  }

  // ---- cabin in 3/4 view (log walls, shaded gable roof, lit window) ----
  function cabin(roof, prot, seed, snow) {
    const key = 'cb' + roof + prot + (seed % 2) + !!snow; if (cache[key]) return cache[key];
    const [c, x] = mk(22, 20);
    // walls: front face (lit) and side face (shade)
    P(x, 2, 9, 14, 10, '#a8734a'); P(x, 16, 9, 4, 10, '#7a4a2a');
    for (let y = 10; y < 19; y += 2) { P(x, 2, y, 14, 1, '#8a5a36'); P(x, 16, y, 4, 1, '#5e3820'); }
    P(x, 2, 9, 1, 10, '#c88a5a'); for (let y = 10; y < 19; y += 2) P(x, 1, y, 1, 1, '#c88a5a');
    P(x, 2, 9, 18, 1, '#5e3820');                                           // shadow under the eaves
    // roof: shingle courses in two shades, a lit ridge and a dark eave
    const rc = snow ? ['#e4edf3', '#b4c6d4', '#ffffff'] : prot ? ['#4a6fa8', '#36558a', '#7a9fd8'] : roof;
    for (let i = 0; i < 7; i++) {
      const y = 8 - i, x0 = 1 + i, w = 20 - 2 * i;
      P(x, x0, y, w, 1, rc[0]); P(x, 12 + Math.max(0, i - 2), y, Math.max(0, 9 - i), 1, rc[1]);
      if (prot && !snow) { for (let k = x0 + 1; k < x0 + w - 1; k += 3) P(x, k, y, 1, 1, rc[2]); }   // standing-seam metal
      else for (let k = x0 + (i % 2) * 2 + 1; k < x0 + w - 1; k += 4) P(x, k, y, 1, 1, i % 2 ? rc[1] : rc[2]);
    }
    P(x, 0, 8, 21, 1, rc[1]); P(x, 7, 2, 7, 1, rc[2]); P(x, 1, 8, 1, 1, rc[2]);
    // chimney, window with glow, door
    P(x, 15, 1, 3, 5, '#7a7a7a'); P(x, 15, 1, 1, 5, '#9a9a9a'); P(x, 14, 0, 5, 1, snow ? '#ffffff' : '#5a5a5a');
    P(x, 4, 12, 4, 3, '#ffe08a'); P(x, 4, 12, 2, 1, '#fff6c8'); P(x, 6, 12, 1, 3, '#a8734a'); P(x, 4, 15, 4, 1, '#6a4020');
    P(x, 10, 13, 3, 6, '#3a2416'); P(x, 10, 13, 1, 6, '#5a3a22'); P(x, 12, 16, 1, 1, '#d8b060'); P(x, 17, 12, 2, 2, '#d8b860');
    if (prot) { P(x, 0, 19, 22, 1, '#b8b8a8'); for (let i = 0; i < 22; i += 3) P(x, i, 18, 1, 1, '#d8d8c8'); }
    return cache[key] = c;
  }

  // ---- 3-tone cloud: shadowed base, mid body, lit top-left ----
  function cloud(w, seed, pal) {
    const key = 'cl' + w + (seed % 6) + pal.join(); if (cache[key]) return cache[key];
    const h = Math.round(w * 0.42), [c, x] = mk(w, h), r = srand(seed + w);
    // a row of round billows on a flat base, tallest in the middle; every billow keeps inside the picture so no side is cut straight
    const n = 3 + Math.floor(w / 11), blobs = [], base = h - 3;
    for (let i = 0; i < n; i++) { const q = i / (n - 1), mid = Math.sin(q * Math.PI), br = Math.max(2.5, h * (.16 + .2 * mid + r() * .1)); blobs.push([br + 1 + q * (w - 2 * br - 2), Math.max(br, base - br * (.45 + mid * (.5 + r() * .5))), br]); }
    blobs.push([w * (.4 + r() * .15), h * .42, h * .4]);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      let lit = -9, near = 9;
      for (const [bx, by, br] of blobs) { const d = ((xx - bx) ** 2 + (yy - by) ** 2) / (br * br); if (d <= 1 && yy <= base) { near = Math.min(near, d); lit = Math.max(lit, (-(xx - bx) - (yy - by) * 1.2) / br); } }
      if (near > 1) continue;
      P(x, xx, yy, 1, 1, pal[yy >= base - 1 || (yy > h * .62 && lit < .1 && (xx + yy) % 2) ? 0 : lit > .55 ? 2 : lit > .3 && (xx + yy) % 2 ? 2 : 1]);
    }
    return cache[key] = c;
  }

  // ---- pyroCb: one towering storm cloud, soot-dark, lit cold from the upper left and glowing from the fire below ----
  // The outline is a leaning column that spreads into a flat anvil. Round billows are stamped along it from back to
  // front; every pixel is shaded by the billow it belongs to plus its place in the whole cloud, so it reads as one mass.
  function pyrocb(h, seed) {
    h = Math.max(16, Math.round(h / 6) * 6);
    const key = 'pc' + h + (seed % 3); if (cache[key]) return cache[key];
    const w = Math.round(h * 1.5), [c, x] = mk(w, h), r = srand((seed % 3) * 17 + 91);
    const cold = ['#17141b', '#241f29', '#342d39', '#494150', '#645a69', '#82778a'], warm = ['#2a1210', '#4a1a10', '#702814', '#983c18', '#c0561e', '#e07a2a'];
    const ramps = [0, .28, .52, .76, 1].map(q => cold.map((c, i) => { const f = o => Math.round(parseInt(c.slice(o, o + 2), 16) * (1 - q) + parseInt(warm[i].slice(o, o + 2), 16) * q).toString(16).padStart(2, '0'); return '#' + f(1) + f(3) + f(5); }));
    const lum = new Float32Array(w * h).fill(-1), B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const axis = k => w * (.4 + (1 - k) * .1), half = k => h * (.17 + .05 * Math.sin(k * 9 + 1) - .1 * Math.pow(k, 2.2));   // k: 0 top, 1 bottom
    const stamp = (bx, by, br, flat = 1) => {
      for (let yy = Math.floor(-br * flat); yy <= br * flat; yy++) for (let xx = Math.floor(-br); xx <= br; xx++) {
        const u = xx / br, v = yy / (br * flat), d = u * u + v * v; if (d > 1) continue;
        const px = Math.round(bx + xx), py = Math.round(by + yy); if (px < 0 || py < 0 || px >= w || py >= h) continue;
        lum[py * w + px] = Math.max(0, .5 - (u + v) * .34 - d * d * .22);
      }
    };
    // anvil: streams away downwind, thin at its edge
    for (let i = 0; i < 26; i++) { const q = i / 25; stamp(w * (.2 + q * .74), h * (.1 + .02 * Math.sin(i)), h * (.085 - q * .035), .75 - q * .25); }
    for (let i = 0; i < 9; i++) stamp(axis(0) + (r() - .5) * h * .34, h * (.09 + r() * .05), h * (.06 + r() * .04));   // overshooting dome
    // column: rows of billows from the back (top) to the front (bottom)
    for (let k = .14; k < .98; k += .045) { const n = k > .75 ? 3 : 5, H = half(k); for (let j = 0; j < n; j++) { const o = (j + .5) / n * 2 - 1 + (r() - .5) * .5; stamp(axis(k) + o * H, h * k + (r() - .5) * h * .06, h * (.045 + .06 * r()) * (1.15 - Math.abs(o) * .3)); } }
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
      let L = lum[y * w + xx]; if (L < 0) continue;
      const k = y / h, dith = (B4[(y & 3) * 4 + (xx & 3)] / 16 - .5);
      L += (axis(k) - xx) / h * .45 - (k > .16 && k < .3 ? .1 : 0);                      // whole-cloud shading, shadow under the anvil
      // fire light climbs up from below and fades out in four dithered steps; lower-facing sides catch most of it
      const g = Math.max(0, Math.min(1, (k - .5) / .5 + (.32 - L) * .5 * (k > .45))) , step = Math.max(0, Math.min(4, Math.floor(g * 4 + dith * .9 + .3)));
      P(x, xx, y, 1, 1, ramps[step][Math.max(0, Math.min(5, Math.floor((L * (1 - g * .25) + g * .12) * 6 + dith * .8)))]);
    }
    return cache[key] = c;
  }

  // ---- fire lookout tower: timber legs with cross-bracing, a cab with windows and a roof ----
  function tower() {
    const key = 'tw'; if (cache[key]) return cache[key];
    const [c, x] = mk(15, 40);
    for (let y = 14; y < 40; y++) { const sp = Math.floor((y - 14) / 9); P(x, 3 - sp, y, 1, 1, '#c88a5a'); P(x, 11 + sp, y, 1, 1, '#7a4a2a'); }
    for (let i = 0; i < 3; i++) { const y0 = 16 + i * 8; for (let j = 0; j < 8; j++) { P(x, 3 + j, y0 + j, 1, 1, '#9a6a40'); P(x, 11 - j, y0 + j, 1, 1, '#7a4a2a'); } P(x, 2, y0, 11, 1, '#a8734a'); }
    P(x, 1, 7, 13, 7, '#a8734a'); P(x, 10, 7, 4, 7, '#7a4a2a');                // cab
    P(x, 3, 9, 3, 3, '#ffe08a'); P(x, 7, 9, 3, 3, '#ffe08a'); P(x, 11, 9, 2, 3, '#c8a860');
    P(x, 0, 13, 15, 1, '#6a3a20'); P(x, 0, 11, 1, 2, '#8a5a36'); P(x, 14, 11, 1, 2, '#5e3820');   // catwalk with railing
    P(x, 3, 9, 1, 1, '#fff6c8'); P(x, 7, 9, 1, 1, '#fff6c8'); for (let y = 15; y < 40; y += 2) P(x, 7, y, 1, 1, '#c8a060');   // window shine, ladder
    for (let i = 0; i < 4; i++) P(x, 3 - i, 3 + i, 9 + 2 * i, 1, i < 2 ? '#b23a3a' : '#8a2a2a');
    P(x, 7, 2, 1, 1, '#d25a4a'); P(x, 7, 0, 1, 2, '#5a5a5a');
    return cache[key] = c;
  }

  // ---- beavers: a lodge of sticks and mud, the dam, and the builder itself ----
  function lodge(snow) {
    const key = 'lodge' + !!snow; if (cache[key]) return cache[key];
    const [c, x] = mk(20, 13), r = srand(41), W2 = ['#4a3020', '#6e4a2c', '#96683c', '#c49458', '#e2bc80'];
    for (let y = 2; y < 12; y++) { const h = Math.round(9.4 * Math.sqrt(1 - Math.pow((12 - y) / 11, 2))); for (let i = -h; i < h; i++) { const l = .55 - i / h * .32 - (y - 2) * .028 + (r() - .5) * .3; P(x, 10 + i, y, 1, 1, W2[l > .82 ? 3 : l > .55 ? 2 : l > .28 ? 1 : 0]); } }
    for (let i = 0; i < 15; i++) { const a = 3 + r() * 13, b = 4 + r() * 7, d = r() < .5 ? 1 : -1, n = 3 + r() * 3; if (Math.pow((a - 10) / 9, 2) + Math.pow((12 - b) / 11, 2) > .8) continue; for (let j = 0; j < n; j++) P(x, a + j, b + d * Math.floor(j / 2), 1, 1, i % 3 ? W2[3] : W2[4]); }   // peeled branches, bright where the bark is gone
    for (const [a, b, d] of [[9, 0, 1], [12, 1, 1], [6, 2, -1]]) for (let j = 0; j < 4; j++) P(x, a + d * (j >> 1), b + j, 1, 1, W2[2]);
    if (snow) for (let i = -7; i < 8; i++) P(x, 10 + i, 2 + Math.round(i * i * .07), 1, 2, i > 3 ? '#c4d8e6' : '#f4fafc');
    P(x, 1, 12, 18, 1, '#24180f'); return cache[key] = c;
  }
  function dam(snow) {   // a low wall of branches with mud between them, bent toward the water it holds back
    const key = 'dam' + !!snow; if (cache[key]) return cache[key];
    const [c, x] = mk(32, 11), r = srand(17), top = i => 1 + Math.round(3 * Math.sin(i / 31 * Math.PI));
    for (let i = 0; i < 32; i++) for (let y = 0; y < 6; y++) P(x, i, top(i) + y, 1, 1, y < 1 ? '#b98a54' : ['#3e2818', '#5c3e26', '#7e5834'][Math.min(2, Math.floor(r() * 2 + (y < 3 ? 1 : 0)))]);
    for (let n = 0; n < 16; n++) { const a = r() * 27, l = 4 + r() * 4, q = r(); for (let j = 0; j < l; j++) P(x, a + j, top(Math.min(31, a + j)) + 1 + q * 4 + (n % 2 ? j * .3 : -j * .2), 1, 1, n % 4 ? '#a4744a' : '#e0b67a'); }
    for (const i of [9, 16, 17, 23]) for (let y = 2; y < 6; y++) P(x, i, top(i) + y, 1, 1, y % 2 ? '#bfe8f4' : '#7cc0dc');   // it always leaks a little
    if (snow) for (let i = 0; i < 32; i++) P(x, i, top(i) - 1 + (i % 7 === 0 ? 1 : 0), 1, 2, '#f0f7fb');
    return cache[key] = c;
  }
  const BVR = { swim: ['..........hh...', '........hbbbk..', '.dd.hbbbbbbbbn.', 'ddddbbbbbbbbs..'], sit: ['...hh....', '..hbbk...', '..bbbbn..', '.hbbsso..', '.bbbsss..', 'hbbbbso..', 'bbbbbbb..', 'dbbbbbdd.', '.kk.kk...'] };
  const BVC = { h: '#b0784a', b: '#7e4e2c', d: '#3a2a24', k: '#140c0a', n: '#2a1a14', s: '#a87850', o: '#5a3420' };
  function beaver(pose, stick) {   // facing right; stick: a fresh branch in the teeth
    const key = 'bv' + pose + !!stick; if (cache[key]) return cache[key]; const rows = BVR[pose], [c, x] = mk(20, 10), y0 = 10 - rows.length;
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (BVC[ch]) P(x, i, y0 + j, 1, 1, BVC[ch]); }));
    if (stick) { P(x, 11, y0 + 3, 9, 1, '#c8a064'); P(x, 17, y0 + 1, 2, 2, '#6cae48'); P(x, 19, y0 + 2, 1, 2, '#93cf62'); }
    return cache[key] = c;
  }

  // ---- crew tent: a classic triangular A-frame, lit from the left, with an open door flap ----
  function tent() {
    const key = 'tent'; if (cache[key]) return cache[key];
    const [c, x] = mk(22, 15);
    for (let y = 0; y < 13; y++) {
      const half = Math.round(y * 0.85) + 1, cx = 11;
      P(x, cx - half, y + 1, half, 1, y < 2 ? '#ffb070' : '#f08a3a');   // sunlit left face
      P(x, cx, y + 1, half, 1, '#c8602a');                                // shaded right face
      P(x, cx - half, y + 1, 1, 1, '#ffc890');                            // bright left edge
    }
    for (let y = 6; y < 13; y++) { const w = Math.round((y - 6) * 0.7) + 1; P(x, 11 - w, y + 1, w * 2 - 1, 1, '#3a1a0a'); }   // dark door opening
    P(x, 9, 9, 1, 5, '#f4d0a0');                                          // pinned-back flap
    P(x, 10, 0, 2, 2, '#6a4426');                                         // ridge pole tip
    P(x, 0, 14, 22, 1, '#2a3a1a');                                        // shadow line
    P(x, 0, 13, 1, 1, '#d8d0c0'); P(x, 21, 13, 1, 1, '#d8d0c0');          // pegs
    return cache[key] = c;
  }

  // ---- person sprite (ignition markers, cinematics) ----
  function person(col, torch) {
    const key = 'pp' + col + torch; if (cache[key]) return cache[key];
    const [c, x] = mk(9, 14), dk = shade(col);
    P(x, 3, 0, 3, 4, '#f0c8a0'); P(x, 5, 1, 1, 3, '#c8946a'); P(x, 2, 0, 4, 1, '#4a3020'); P(x, 2, 1, 1, 1, '#4a3020');   // head + hair
    P(x, 2, 4, 5, 4, col); P(x, 5, 4, 2, 4, dk); P(x, 1, 5, 1, 2, col); P(x, 7, 5, 1, 2, dk);                            // body + arms
    P(x, 1, 7, 1, 1, '#f0c8a0'); P(x, 7, 7, 1, 1, '#c8946a');                                                          // hands
    P(x, 2, 8, 5, 1, '#3a2a20'); P(x, 2, 9, 2, 3, '#46507a'); P(x, 5, 9, 2, 3, '#30385a'); P(x, 4, 9, 1, 1, '#30385a');   // belt, legs
    P(x, 1, 12, 3, 1, '#2a201a'); P(x, 5, 12, 3, 1, '#2a201a');
    if (torch) { P(x, 8, 2, 1, 5, '#6a4a2a'); P(x, 7, 0, 2, 2, '#ffd23f'); P(x, 8, 0, 1, 1, '#ff7a1a'); }
    return cache[key] = c;
  }
  function shade(hex) { const n = parseInt(hex.slice(1), 16); const f = v => Math.max(0, Math.floor(v * 0.7)); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join(''); }

  // ---- flame sprite frames ----
  // A teardrop with a hot core. The four frames are one smooth loop: the tongue licks from side to side instead of jumping.
  function flame(h, f) {
    const key = 'fl' + h + '_' + f; if (cache[key]) return cache[key];
    const w = Math.max(3, Math.round(h * 0.45)), [c, x] = mk(w + 4, h + 1), cx = (w + 4) / 2, ph = (f % 4) * Math.PI / 2, r = srand(h * 31 + (f % 4) * 7 + 1);
    for (let y = 0; y < h; y++) {
      const p = y / h, up = 1 - p;
      const hw = Math.max(0.4, (Math.pow(p, .8) * 1.15 - Math.pow(p, 5) * .45) * w / 2 + Math.sin(y * .9 + ph) * .45 * up);
      const off = Math.sin(y * (6 / h) * .9 + ph) * up * Math.min(2, h * .09);
      for (let dx = -Math.round(hw); dx <= Math.round(hw); dx++) {
        const rel = Math.abs(dx) / (hw + 0.3);
        let col = '#ff7a1a';
        if (rel > 0.72) col = p > .3 ? '#d8301a' : '#e8451a'; else if (rel < 0.48 && p > 0.32) col = '#ffc02e';
        if (rel < 0.3 && p > 0.5) col = '#ffe05a';
        if (rel < 0.22 && p > 0.66) col = '#fff6c4';
        P(x, cx + dx + off, y, 1, 1, col);
      }
    }
    if (h > 9) { const sx = cx + Math.sin(ph + 1) * w * .4; P(x, sx, Math.round(h * (.12 + r() * .12)), 1, 2, '#ff7a1a'); }   // a loose lick near the tip
    return cache[key] = c;
  }

  // ---- smoke puff: a small round billow, lit from the upper left, with a ragged rim ----
  function puff(rad, tone = 0) {
    const key = 'pf' + rad + tone; if (cache[key]) return cache[key];
    const [c, x] = mk(rad * 2 + 1, rad * 2 + 1), r = srand(rad * 13 + tone + 3), T = [['#5c5a5c', '#7c7a7a', '#9c9894', '#b8b2aa'], ['#b4bcc2', '#ccd4d8', '#e4eaec', '#ffffff'], ['#2e2826', '#443c38', '#5c524c', '#786c62']][tone];
    for (let yy = -rad; yy <= rad; yy++) for (let xx = -rad; xx <= rad; xx++) {
      const d = (xx * xx + yy * yy) / ((rad + .4) * (rad + .4)); if (d > 1 || (d > .7 && r() < .3)) continue;
      const l = -(xx + yy) / (rad + .1);
      P(x, xx + rad, yy + rad, 1, 1, T[l > .8 ? 3 : l > .1 ? 2 : l > -.7 ? 1 : 0]);
    }
    return cache[key] = c;
  }

  // ---- the shadow a sprite throws on the ground, falling away to the lower right ----
  const shadows = new WeakMap();
  function castShadow(img) {
    if (shadows.has(img)) return shadows.get(img);
    const w = img.width, h = img.height, sh = Math.max(3, Math.round(h * .42)), lean = Math.round(h * .5), [c, x] = mk(w + lean, sh);
    for (let y = 0; y < sh; y++) x.drawImage(img, 0, h - 1 - Math.floor(y / sh * h), w, 1, Math.round(y / sh * lean), y, w, 1);   // row 0 is the foot
    x.globalCompositeOperation = 'source-in'; x.fillStyle = '#041a2a'; x.fillRect(0, 0, w + lean, sh);
    shadows.set(img, c); return c;
  }

  // ---- soft light on the ground and in the air around a fire: dithered rings that fade out, no hard box ----
  function glow(rx, ry, col, strength = 1) {
    const key = 'gw' + rx + '_' + ry + col + strength; if (cache[key]) return cache[key];
    const [c, x] = mk(rx * 2, ry * 2), img = x.createImageData(rx * 2, ry * 2), n = parseInt(col.slice(1), 16), B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < ry * 2; y++) for (let xx = 0; xx < rx * 2; xx++) {
      const d = Math.hypot((xx + .5 - rx) / rx, (y + .5 - ry) / ry); if (d >= 1) continue;
      const a = Math.pow(1 - d, 1.3) * 5 + B4[(y & 3) * 4 + (xx & 3)] / 16 - .5, o = (y * rx * 2 + xx) * 4;
      img.data[o] = n >> 16; img.data[o + 1] = (n >> 8) & 255; img.data[o + 2] = n & 255; img.data[o + 3] = Math.max(0, Math.floor(a)) / 5 * 190 * strength;
    }
    x.putImageData(img, 0, 0);
    return cache[key] = c;
  }

  // ---- zombie (cinematic) ----
  // 16 x 26: a charred peat figure clawing its way up, glowing through the cracks, with a mane of flame
  function zombie(frame) {
    const f = frame % 2, key = 'zb' + f; if (cache[key]) return cache[key];
    const [c, x] = mk(20, 28), r = srand(f + 9), K = '#140c0a', B = '#2e1c14', L = '#5a3a28', G = '#ff7a1a', Y = '#ffd23f', D = '#c8321a';
    for (let i = 0; i < 8; i++) { const fx = 5 + i + (i > 3 ? 1 : 0), fh = 3 + Math.floor(r() * 4) + (i > 1 && i < 6 ? 2 : 0); P(x, fx, 8 - fh, 1, fh, D); P(x, fx, 9 - fh, 1, fh - 1, G); if (i > 1 && i < 6) P(x, fx, 11 - fh, 1, fh - 3, Y); }   // burning mane
    P(x, 6, 6, 8, 7, K); P(x, 7, 6, 6, 6, B); P(x, 7, 6, 2, 3, L);                                                   // skull
    P(x, 7, 8, 2, 2, Y); P(x, 11, 8, 2, 2, Y); P(x, 8, 9, 1, 1, '#ffffff'); P(x, 11, 9, 1, 1, '#ffffff');               // hollow burning eyes
    P(x, 8, 11, 4, 1 + f, G); P(x, 9, 11, 1, 1, K); P(x, 11, 11, 1, 1, K);                                             // jaw
    P(x, 5, 13, 10, 8, K); P(x, 6, 13, 8, 7, B); P(x, 6, 13, 2, 5, L);                                               // ribs with glowing cracks
    P(x, 7, 15, 3, 1, G); P(x, 11, 15, 2, 1, D); P(x, 8, 17, 4, 1, G); P(x, 10, 14, 1, 5, Y); P(x, 7, 19, 2, 1, D); P(x, 11, 19, 2, 1, G);
    const a = f, b = 1 - f;                                                                                          // arms reach up in turn
    P(x, 3, 12 - a, 3, 2, B); P(x, 2, 7 - a, 2, 6, B); P(x, 2, 7 - a, 1, 5, L); P(x, 1, 5 - a, 1, 2, G); P(x, 3, 4 - a, 1, 3, G); P(x, 2, 6 - a, 2, 1, Y);
    P(x, 14, 12 - b, 3, 2, K); P(x, 16, 7 - b, 2, 6, B); P(x, 18, 5 - b, 1, 2, G); P(x, 16, 4 - b, 1, 3, G); P(x, 16, 6 - b, 2, 1, Y);
    P(x, 6, 21, 3, 7, B); P(x, 11, 21, 3, 7, K); P(x, 6, 21, 1, 6, L); P(x, 7, 24, 1, 2, D); P(x, 12, 23, 1, 2, G);
    return cache[key] = c;
  }

  // ---- 10x10 card glyphs ----
  const GP = { k:'#1b1b1b', w:'#f4f4ee', y:'#ffd23f', o:'#ff7a1a', r:'#e0322a', b:'#3b8bd9', c:'#8fd3ff', g:'#4fae4a', d:'#2a6b34', n:'#8a5a2b', s:'#9aa3a8', p:'#e06aa8' };
  const GLYPH = {
    plane:['..........','....y.....','....yy....','kyyyyyyyy.','.yyyyyyyyy','....yy....','....y..c..','......c.c.','.....c.c..','..........'],
    shovel:['........n.','.......n..','......n...','.....n....','....n.....','..ss......','.sss......','.sss......','..s.......','..........'],
    drop:['....r.....','...rr.....','...rrr....','..rrrrr...','..rrrrr...','.rrrrrrr..','.rrrwrrr..','..rrrrr...','...rrr....','..........'],
    drop2:['....b.....','...bb.....','...bbb....','..bbbbb...','..bbbbb...','.bbbbbbb..','.bbbwbbb..','..bbbbb...','...bbb....','..........'],
    flame:['....o.....','...oo.....','...oyo....','..oyyo.o..','..oyyyoo..','.ooyyyyo..','.oyywyyo..','..oyyyo...','.nnnnnnn..','..........'],
    house:['..........','....rr....','...rrrr...','..rrrrrr..','.rrrrrrrr.','..nnnnnn..','..nccnkn..','..nccnkn..','..nnnnkn..','..........'],
    people:['..........','..nn..nn..','..nn..nn..','..........','.bbbb.rrr.','.bbbb.rrr.','.bbbb.rrr.','..b.b..r..','..b.b..r..','..........'],
    eye:['..........','..........','...kkkk...','..kwwwwk..','.kwwbbwwk.','.kwwbbwwk.','..kwwwwk..','...kkkk...','..........','..........'],
    leaf:['....g.....','...ggg....','..gggyg...','..ggggg...','.gggygg...','..ggggg...','...ggg....','....w.....','....w.....','...www....'],
    wave:['..........','..........','.b...b....','b.b.b.b.b.','...b...b..','..........','.nnnnnnnn.','nddnnddnnn','nnnnnnnnnn','..........'],
    shield:['..........','.kkkkkkkk.','.kbbbbbbk.','.kbbwbbbk.','.kbwwwbbk.','.kbbwbbbk.','..kbbbbk..','...kbbk...','....kk....','..........'],
    cards:['..........','.kkkk.....','.kwwkkkk..','.kwwkwwwk.','.kwwkwwwk.','.kkkkwwwk.','....kwwwk.','....kkkkk.','..........','..........'],
    bolt:['.....yy...','....yy....','...yy.....','..yyyyy...','....yy....','...yy.....','..yy......','.yy.......','..........','..........'],
    stripes:['..........','.nn.nn.nn.','..........','nnnnnnnnnn','.d.d.d.d.d','nnnnnnnnnn','..........','.nn.nn.nn.','..........','..........']
  };
  function glyph(cv, name) {
    const g = GLYPH[name], x = cv.getContext('2d'); cv.width = 10; cv.height = 10;
    g.forEach((row, y) => [...row].forEach((ch, i) => { if (ch !== '.') { x.fillStyle = GP[ch]; x.fillRect(i, y, 1, 1); } }));
  }

  return { mk, srand, P, PAL, vary, castShadow, spruce, pine, aspen, bare, snag, cabin, cloud, pyrocb, tower, lodge, dam, beaver, tent, person, flame, puff, glow, zombie, glyph, shade };
})();
