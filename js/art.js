// ---------- Boreal Fire Seasons: pixel art (all drawn in code) ----------
// Light comes from the upper left. Sprites are generated once and cached.

const ART = (() => {
  const cache = {};
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }
  function srand(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
  const P = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };

  // palettes: [outline, shadow, mid, light, highlight]
  const PAL = {
    spruce: { spring: ['#0b2416', '#143a22', '#1f5230', '#2f6e3e', '#4f8f55'], summer: ['#0b2416', '#123620', '#1b4c2c', '#2a663a', '#47864e'], autumn: ['#0b2416', '#173620', '#22492c', '#2f6138', '#4f7d4c'] },
    pine: { spring: ['#10261a', '#1c4a2a', '#2d6a38', '#3f8a46', '#6aac5e'], summer: ['#10261a', '#1a4428', '#2a6234', '#3b8042', '#5fa058'], autumn: ['#10261a', '#22442a', '#335e34', '#46783e', '#6e9656'] },
    aspen: { spring: ['#2a4a1a', '#4f8a32', '#6fae45', '#8ccf5a', '#b6e57c'], summer: ['#1f3a16', '#3f7a2e', '#5a9e3e', '#78bd52', '#9ad46a'], autumn: ['#6a3a0a', '#b0741a', '#d39a22', '#ecc23a', '#f8e070'] },
    scorch: ['#0a0806', '#1c1410', '#2e1e14', '#4a2a18', '#6a3a1c'],
    haze1: ['#5d7f88', '#5d7f88', '#6a8d95', '#7a9ca3', '#86a8ae'],
    haze2: ['#2f5a48', '#2f5a48', '#3a6a52', '#46785c', '#54866a'],
    haze3: ['#163a28', '#163a28', '#1d4a32', '#26583a', '#2f6644']
  };

  // ---- black spruce: narrow spire with drooping branch tiers and a club top ----
  function spruce(h, pal, seed) {
    const key = 'sp' + h + pal.join() + (seed % 3);
    if (cache[key]) return cache[key];
    const w = Math.max(5, Math.round(h * 0.42)) | 1, [c, x] = mk(w + 2, h + 3), cx = (w + 2) >> 1, r = srand(seed + h);
    // trunk
    P(x, cx, h - 2, 1, 4, '#3a2416'); P(x, cx + 1, h - 1, 1, 3, '#24160c');
    const tier = 3 + (seed % 2);
    for (let y = 0; y < h; y++) {
      const t = y % tier, depth = y / h;
      let hw = Math.floor((depth * w * 0.5) * 0.85 + t * 0.55);
      if (y < 3) hw = y === 0 ? 0 : 1; // club top
      for (let dx = -hw; dx <= hw; dx++) {
        let tone = 2;
        const rel = hw ? dx / hw : 0;
        if (rel < -0.35) tone = 3; if (rel < -0.7 && t < 2) tone = 4;
        if (rel > 0.3) tone = 1;
        if (t === tier - 1) tone = Math.max(1, tone - 1);          // underside of each tier is darker
        if (Math.abs(dx) === hw && hw > 0) tone = rel < 0 ? Math.max(1, tone - 1) : 0;
        if (r() < 0.08) tone = Math.max(0, tone - 1);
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
    P(x, tl, ty0, tw, th, '#8a4a2a'); P(x, tl, ty0, 1, th, '#c0784a'); P(x, tl + tw - 1, ty0, 1, th, '#5e3018');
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
    P(x, cx, h * 0.3, 1, h * 0.7 + 2, '#f2f0e6'); P(x, cx + 1, h * 0.3, 1, h * 0.7 + 2, '#b8b6ac');
    for (let y = Math.floor(h * 0.35); y < h; y += 3 + Math.floor(r() * 2)) P(x, cx + (r() < .5 ? 0 : 1), y, 1, 1, '#1e1e1e');
    const br = Math.round(w * 0.42), cy = Math.round(h * 0.32);
    for (let yy = -br; yy <= br; yy++) for (let xx = -br; xx <= br; xx++) {
      const d = (xx * xx + yy * yy * 1.4) / (br * br);
      if (d > 1 + (r() - 0.5) * 0.25) continue;
      let tone = 2; if (xx + yy < -br * 0.4) tone = 3; if (xx + yy < -br) tone = 4; if (xx + yy > br * 0.5) tone = 1; if (d > 0.9) tone = Math.min(tone, 1);
      if (r() < 0.12) tone = Math.min(4, tone + 1);
      P(x, cx + xx, cy + yy, 1, 1, pal[tone]);
    }
    return cache[key] = c;
  }

  // ---- burned snag ----
  function snag(h, seed) {
    const key = 'sn' + h + (seed % 4); if (cache[key]) return cache[key];
    const [c, x] = mk(7, h + 2), r = srand(seed);
    P(x, 3, 0, 1, h + 2, '#151210'); P(x, 4, 2, 1, h, '#2a221c');
    for (let y = 2; y < h - 2; y += 2 + Math.floor(r() * 3)) { const s = r() < .5 ? -1 : 1; P(x, 3 + s, y, 1, 1, '#151210'); if (r() < .4) P(x, 3 + 2 * s, y - 1, 1, 1, '#151210'); }
    return cache[key] = c;
  }

  // ---- cabin in 3/4 view (log walls, shaded gable roof, lit window) ----
  function cabin(roof, prot, seed) {
    const key = 'cb' + roof + prot + (seed % 2); if (cache[key]) return cache[key];
    const [c, x] = mk(22, 20);
    // walls: front face (lit) and side face (shade)
    P(x, 2, 9, 14, 10, '#a8734a'); P(x, 16, 9, 4, 10, '#7a4a2a');
    for (let y = 10; y < 19; y += 2) { P(x, 2, y, 14, 1, '#8a5a36'); P(x, 16, y, 4, 1, '#5e3820'); }
    P(x, 2, 9, 1, 10, '#c88a5a'); for (let y = 10; y < 19; y += 2) P(x, 1, y, 1, 1, '#c88a5a');
    // roof: two shades and a lit ridge
    const rc = prot ? ['#4a6fa8', '#36558a', '#7a9fd8'] : roof;
    for (let i = 0; i < 7; i++) P(x, 1 + i, 8 - i, 18 - 2 * i + 2, 1, rc[0]);
    for (let i = 0; i < 7; i++) P(x, 12 + Math.max(0, i - 2), 8 - i, Math.max(0, 9 - i), 1, rc[1]);
    P(x, 0, 8, 21, 1, rc[1]); P(x, 4, 4, 6, 1, rc[2]); P(x, 6, 2, 4, 1, rc[2]);
    // chimney, window with glow, door
    P(x, 15, 1, 3, 5, '#7a7a7a'); P(x, 15, 1, 1, 5, '#9a9a9a'); P(x, 14, 0, 5, 1, '#5a5a5a');
    P(x, 4, 12, 4, 3, '#ffe08a'); P(x, 4, 12, 2, 1, '#fff6c8'); P(x, 4, 15, 4, 1, '#6a4020');
    P(x, 10, 13, 3, 6, '#3a2416'); P(x, 12, 16, 1, 1, '#d8b060');
    if (prot) { P(x, 0, 19, 22, 1, '#b8b8a8'); for (let i = 0; i < 22; i += 3) P(x, i, 18, 1, 1, '#d8d8c8'); }
    return cache[key] = c;
  }

  // ---- 3-tone cloud: shadowed base, mid body, lit top-left ----
  function cloud(w, seed, pal) {
    const key = 'cl' + w + (seed % 6) + pal.join(); if (cache[key]) return cache[key];
    const h = Math.round(w * 0.42), [c, x] = mk(w, h), r = srand(seed + w);
    const blobs = []; for (let i = 0; i < 3 + Math.floor(w / 14); i++) { const bx = 4 + r() * (w - 8), br = 3 + r() * (h * 0.45); blobs.push([bx, h - br - 1, br]); }
    blobs.push([w * 0.5, h * 0.55, h * 0.42]);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      let inside = false, lit = 0;
      for (const [bx, by, br] of blobs) { const d = ((xx - bx) ** 2 + (yy - by) ** 2) / (br * br); if (d <= 1) { inside = true; lit = Math.max(lit, -(xx - bx) / br - (yy - by) / br); } }
      if (yy > h - 3 && (xx < 3 || xx > w - 4)) inside = false;
      if (!inside) continue;
      let tone = yy >= h - 4 ? 0 : lit > .7 ? 2 : 1;
      if (yy === h - 1) tone = 0;
      P(x, xx, yy, 1, 1, pal[tone]);
    }
    return cache[key] = c;
  }

  // ---- pyroCb: a towering cumulus of puffy clusters, but black with a fiery underside ----
  // Clusters are painted top to bottom so lower puffs overlap upper ones (cauliflower look); each is lit from the upper left.
  function pyrocb(h, seed) {
    h = Math.max(16, Math.round(h / 6) * 6);
    const key = 'pc' + h + (seed % 3); if (cache[key]) return cache[key];
    const w = Math.round(h * 1.5), [c, x] = mk(w, h), r = srand(seed * 17 + h), cx = w / 2;
    const T = ['#1e1a20', '#2e2830', '#433b44', '#5e5460', '#7c7280'];
    const blobs = [];
    // anvil: wide flat spreading top
    for (let i = 0; i < 9; i++) blobs.push([cx + (r() - .45) * w * .8, h * .08 + r() * h * .07, h * (.05 + r() * .05)]);
    // tower: clusters shrinking toward the top, leaning slightly downwind
    for (let y = h * .16; y < h * .92; y += h * .045) {
      const k = y / h, rad = h * (.07 + k * .1), spread = w * (.12 + k * .2);
      for (let j = 0; j < 2 + Math.floor(k * 3); j++) blobs.push([cx + (r() - .5) * spread * 2 + (1 - k) * w * .08, y + (r() - .5) * 4, rad * (.7 + r() * .5)]);
    }
    // each puff: dark body, a lit crescent on the upper left, and an under-side crescent that is
    // cold shadow high up but glows orange low down, where the fire lights the cloud from below
    const hexm = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
    for (const [bx, by, br] of blobs) {
      const g = Math.max(0, Math.min(1, (by / h - .55) / .4));
      const body = hexm('#2e2832', '#4a1c16', g), lit = hexm('#4e4656', '#6a3424', g), rim = hexm('#6a6274', '#8a4a30', g), under = g > .15 ? hexm('#6a2414', '#c8561c', g) : '#18141c';
      for (let yy = Math.floor(-br); yy <= br; yy++) for (let xx = Math.floor(-br); xx <= br; xx++) {
        if (xx * xx + yy * yy > br * br) continue;
        const px = Math.round(bx + xx), py = Math.round(by + yy); if (px < 0 || py < 0 || px >= w || py >= h) continue;
        const inA = (xx + br * .22) ** 2 + (yy + br * .22) ** 2 <= (br * .86) ** 2;   // not in the lower-right crescent
        const inB = (xx - br * .2) ** 2 + (yy - br * .2) ** 2 <= (br * .9) ** 2;      // not in the upper-left crescent
        let col = body;
        if (!inA) col = under; else if (!inB) col = (xx + yy < -br * .9) ? rim : lit;
        P(x, px, py, 1, 1, col);
      }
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
    P(x, 0, 13, 15, 1, '#6a3a20');                                               // catwalk
    for (let i = 0; i < 4; i++) P(x, 3 - i, 3 + i, 9 + 2 * i, 1, i < 2 ? '#b23a3a' : '#8a2a2a');
    P(x, 7, 2, 1, 1, '#d25a4a'); P(x, 7, 0, 1, 2, '#5a5a5a');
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
    const [c, x] = mk(9, 14);
    P(x, 3, 0, 3, 3, '#f0c8a0'); P(x, 3, 0, 3, 1, '#4a3020');                 // head + hair
    P(x, 2, 3, 5, 5, col); P(x, 2, 3, 1, 4, shade(col)); P(x, 1, 4, 1, 3, col); P(x, 7, 4, 1, 3, col); // body + arms
    P(x, 1, 7, 1, 1, '#f0c8a0'); P(x, 7, 7, 1, 1, '#f0c8a0');                 // hands
    P(x, 3, 8, 1, 4, '#3a3a5a'); P(x, 5, 8, 1, 4, '#3a3a5a'); P(x, 2, 12, 2, 1, '#222'); P(x, 5, 12, 2, 1, '#222'); // legs
    if (torch) { P(x, 8, 2, 1, 5, '#6a4a2a'); P(x, 7, 0, 2, 2, '#ffd23f'); P(x, 8, 0, 1, 1, '#ff7a1a'); }
    return cache[key] = c;
  }
  function shade(hex) { const n = parseInt(hex.slice(1), 16); const f = v => Math.max(0, Math.floor(v * 0.7)); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join(''); }

  // ---- portrait for allies (placeholder likeness) ----
  function portrait(look, size = 24) {
    const key = 'pt' + JSON.stringify(look); if (cache[key]) return cache[key];
    if (look.rows) { const [c, x] = mk(look.rows[0].length, look.rows.length); look.rows.forEach((r, y) => [...r].forEach((ch, i) => P(x, i, y, 1, 1, look.pal[ch] || '#000'))); return cache[key] = c; }
    const [c, x] = mk(24, 24);
    P(x, 0, 0, 24, 24, '#203a2c'); P(x, 0, 16, 24, 8, '#2a4a36');
    P(x, 5, 17, 14, 7, look.shirt); P(x, 5, 17, 3, 7, shade(look.shirt)); P(x, 10, 17, 4, 2, look.skin);
    P(x, 7, 5, 10, 11, look.skin); P(x, 15, 6, 2, 9, shade(look.skin));        // face
    P(x, 9, 9, 2, 2, '#1a1a1a'); P(x, 13, 9, 2, 2, '#1a1a1a'); P(x, 9, 9, 1, 1, '#fff');
    P(x, 10, 13, 4, 1, shade(look.skin));
    P(x, 6, 3, 12, 4, look.hair); P(x, 6, 3, 2, 7, look.hair); P(x, 16, 3, 2, 5, look.hair);
    if (look.long) { P(x, 5, 6, 2, 12, look.hair); P(x, 17, 6, 2, 12, look.hair); }
    if (look.beard) { P(x, 7, 13, 10, 3, look.hair); P(x, 9, 13, 6, 1, shade(look.skin)); }
    if (look.hat) { P(x, 5, 2, 14, 3, '#f2c230'); P(x, 4, 5, 16, 1, '#c99a20'); }
    return cache[key] = c;
  }

  // ---- flame sprite frames ----
  function flame(h, f) {
    const key = 'fl' + h + '_' + f; if (cache[key]) return cache[key];
    const w = Math.max(3, Math.round(h * 0.45)), [c, x] = mk(w + 2, h + 1), cx = (w + 2) / 2, r = srand(h * 31 + f * 7 + 1);
    for (let y = 0; y < h; y++) {
      const p = y / h, hw = Math.max(0.5, (Math.sin(p * Math.PI * 0.95) * 0.5 + p * 0.5) * w / 2 + (r() - .5));
      const off = Math.round(Math.sin(y * 0.6 + f) * (1 - p) * 1.2);
      for (let dx = -Math.round(hw); dx <= Math.round(hw); dx++) {
        const rel = Math.abs(dx) / (hw + 0.01);
        let col = '#ff7a1a';
        if (rel > 0.7) col = '#d8301a'; else if (rel < 0.35 && p > 0.35) col = '#ffd23f';
        if (rel < 0.2 && p > 0.6) col = '#fff3b0';
        if (p < 0.15) col = rel < 0.4 ? '#ff7a1a' : '#d8301a';
        P(x, cx + dx + off, y, 1, 1, col);
      }
    }
    return cache[key] = c;
  }

  // ---- zombie (cinematic) ----
  function zombie(frame) {
    const key = 'zb' + frame; if (cache[key]) return cache[key];
    const [c, x] = mk(16, 24), r = srand(frame + 9);
    const body = '#2a1a14', glow = '#ff7a1a';
    P(x, 5, 4, 6, 6, body); P(x, 6, 6, 1, 1, '#ffef7a'); P(x, 9, 6, 1, 1, '#ffef7a'); P(x, 7, 8, 2, 1, glow);  // head, eyes, mouth
    P(x, 4, 10, 8, 8, body); P(x, 6, 12, 1, 4, glow); P(x, 9, 11, 1, 5, '#d8301a'); P(x, 7, 14, 2, 1, glow);       // torso with cracks
    P(x, 1, 6 - (frame % 2), 3, 1, body); P(x, 1, 3 - (frame % 2), 1, 4, body); P(x, 12, 6 + (frame % 2), 3, 1, body); P(x, 14, 3 + (frame % 2), 1, 4, body); // raised arms
    P(x, 0, 2 - (frame % 2), 2, 1, glow); P(x, 14, 2 + (frame % 2), 2, 1, glow);
    for (let i = 0; i < 9; i++) { const fx = 4 + Math.floor(r() * 8), fh = 2 + Math.floor(r() * 4); P(x, fx, 4 - fh, 1, fh, r() < .5 ? '#ffd23f' : glow); } // flaming hair
    P(x, 4, 18, 3, 6, body); P(x, 9, 18, 3, 6, body);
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

  return { mk, srand, P, PAL, spruce, pine, aspen, snag, cabin, cloud, pyrocb, tower, tent, person, portrait, flame, zombie, glyph, shade };
})();
