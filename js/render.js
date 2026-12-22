// ---------- Boreal Fire Seasons: world rendering, camera, particles, event cinematics ----------
// The world is drawn at native pixel resolution (1 art pixel = 1 world pixel) and scaled to the screen by the camera.

const RENDER = (() => {
  const { mk, srand, P, PAL } = ART;
  let world, wx, terrain, tx, sizeKey = '';
  const view = document.getElementById('view'), vx = view.getContext('2d');
  let terrainVer = -1, terrainKey = '';
  const cam = { x: 0, y: 0, z: 1 }, camT = { x: 0, y: 0, z: 1 }, user = { x: 0, y: 0, z: 1.6 };
  let particles = [], floats = [], queue = [], cur = null, veil = new Set(), flash = 0, shake = 0;
  const settings = { camera: true };
  const keys = new Set();                    // held pan keys (WASD / arrows)
  let batchIdx = 0, fast = false;             // events played in the current batch; fast-forward toggle
  const tileX = x => x * TW, tileY = y => BOARD_Y + y * TH;
  const tcx = x => x * TW + TW / 2, tcy = y => BOARD_Y + y * TH + TH / 2;
  const seasonKey = () => S.winter ? 'winter' : (season().k === 'boss' ? 'summer' : season().k);
  const FONT = '"VT323", "Noto Sans SC", "Microsoft YaHei", "PingFang SC", sans-serif';

  function ensureSize() {
    const k = WORLD_W + 'x' + WORLD_H;
    if (k === sizeKey) return;
    const first = !sizeKey; sizeKey = k;
    [world, wx] = mk(WORLD_W, WORLD_H);
    [terrain, tx] = mk(WORLD_W, WORLD_H);
    terrainVer = -1; bgKey = '';
    user.x = WORLD_W / 2; user.y = BOARD_Y + H * TH / 2;
    if (first) { cam.x = camT.x = user.x; cam.y = camT.y = user.y; cam.z = camT.z = user.z; }
    else { camT.x = user.x; camT.y = user.y; }
  }

  // ---------- terrain (cached, redrawn when the map changes) ----------
  function groundCols(k) {
    return { spring: ['#4f8a3a', '#5c9a44', '#3f7330', '#6aa84e'], summer: ['#3f7a33', '#4a8a3a', '#336a2b', '#589a44'], autumn: ['#6a7432', '#7a843a', '#56602a', '#8a9446'], winter: ['#dfe8ee', '#eef4f8', '#c8d4dc', '#ffffff'] }[k];
  }
  function charOf(t) { return t.fuel0 && isForest(t) ? clamp(1 - t.fuel / t.fuel0, 0, 1) : 0; }
  function drawGround(t, k) {
    const ox = tileX(t.x), oy = tileY(t.y), r = srand(t.seed), g = groundCols(k);
    let base = g[0], spots = [g[1], g[2], g[3]];
    if (t.type === 'water') { base = k === 'winter' ? '#a8c8dc' : '#2a68a0'; spots = k === 'winter' ? ['#c8e0ee', '#98b8cc', '#e0f0f8'] : ['#3478b0', '#245a8c', '#3d86bf']; }
    if (t.type === 'peat') { base = k === 'winter' ? '#d0dad8' : '#5d6a3a'; spots = k === 'winter' ? ['#e0e8e8', '#b8c4c0', '#fff'] : ['#6e7b44', '#4c5730', '#7d8a4c']; }
    if (t.type === 'burned') { base = '#2b2724'; spots = ['#3a3532', '#1c1a18', '#4a4440']; }
    if (t.type === 'brk') { base = '#8a6a3f'; spots = ['#9a7a4c', '#7a5a32', '#a88a5a']; }
    if (t.type === 'town') { base = k === 'winter' ? '#e8eef2' : '#6a8a44'; }
    P(tx, ox, oy, TW, TH, base);
    for (let i = 0; i < 44; i++) P(tx, ox + Math.floor(r() * TW), oy + Math.floor(r() * TH), 1 + (r() < .4 ? 1 : 0), 1, spots[Math.floor(r() * 3)]);
    const ch = charOf(t);   // charred ground under a partly burned stand
    if (ch > .15) { tx.globalAlpha = Math.min(.8, ch); for (let i = 0; i < 30; i++) P(tx, ox + Math.floor(r() * TW), oy + Math.floor(r() * TH), 2, 1, r() < .5 ? '#2b2724' : '#1c1a18'); tx.globalAlpha = 1; }
    if (t.type === 'water') {
      for (const n of nbrs(t, D4)) if (n.type !== 'water') {
        const dx = n.x - t.x, dy = n.y - t.y;
        if (dy < 0) { P(tx, ox, oy, TW, 3, '#1c4a74'); P(tx, ox, oy, TW, 1, '#c9b98a'); }
        if (dy > 0) { P(tx, ox, oy + TH - 2, TW, 2, '#c9b98a'); P(tx, ox, oy + TH - 3, TW, 1, '#7ab0d0'); }
        if (dx < 0) P(tx, ox, oy, 2, TH, '#c9b98a');
        if (dx > 0) P(tx, ox + TW - 2, oy, 2, TH, '#c9b98a');
      }
    }
    if (t.type === 'peat') for (let i = 0; i < 4; i++) { const px = 3 + Math.floor(r() * (TW - 10)), py = 3 + Math.floor(r() * (TH - 7)); P(tx, px + ox, py + oy, 6, 2, t.wet ? '#3d82bf' : k === 'winter' ? '#b0c4cc' : '#34502f'); P(tx, px + ox + 1, py + oy, 4, 1, t.wet ? '#7ec1f0' : '#3f5a36'); }
    if (t.type === 'town') { P(tx, ox, oy + TH - 6, TW, 4, k === 'winter' ? '#c8b89a' : '#b99a6a'); P(tx, ox, oy + TH - 6, TW, 1, '#d8ba8a'); P(tx, ox, oy + TH - 2, TW, 1, '#8a7048'); }
    if (t.type === 'brk') for (let i = 0; i < 4; i++) P(tx, ox, oy + 3 + i * 6, TW, 1, '#6e5232');
    if (t.rxd && k !== 'winter') {   // under-burned floor: black ash this year, then a fresh green carpet of fireweed
      const fresh = t.rxFresh;
      for (let i = 0; i < (fresh ? 70 : 24); i++) P(tx, ox + Math.floor(r() * TW), oy + Math.floor(r() * TH), 2, 1, fresh ? (r() < .6 ? '#2b2724' : '#4a4440') : (r() < .5 ? '#7ac25a' : '#c86aa8'));
    }
  }
  function objectsFor(t, k) {
    // sprites [{img, x, y, by, t}] with by = base line, for painter's order
    const out = [], r = srand(t.seed * 13 + 7), ox = tileX(t.x), oy = tileY(t.y);
    const pk = k === 'winter' ? 'autumn' : k;
    const scorch = t.fire >= 2, ch = charOf(t);
    const add = (img, bx, by, keep) => { if (t.crew && !keep && bx < 22) return; out.push({ img, x: Math.round(ox + bx - img.width / 2), y: Math.round(oy + by - img.height), by: oy + by, t }); };
    // a crew's tile keeps a small clearing; the tent itself is drawn with the crew (drawCrew), so it never runs ahead of a marching crew
    if (t.tower) { add(ART.tower(), TW / 2, TH - 4); return out; }
    if (t.radioT) return out;   // the radio tower stands in a small clearing (drawn on top, with its animation)   // the lookout stands in a small clearing
    if (t.type === 'spruce' || t.type === 'pine' || t.type === 'peat') {
      const fs = t.rxd ? fuelFor(t) : t.fuel0 ? t.fuel0 : t.fuel;
      const n = t.type === 'peat' ? 2 : 2 + Math.min(6, Math.round(fs * 1.2)) - (t.rxd ? 2 : 0);   // an under-burned stand has no small understorey trees
      for (let i = 0; i < n; i++) {
        const bx = 5 + r() * (TW - 10), by = 6 + r() * (TH - 6), dead = r() < ch;
        if (t.type === 'peat') { add(dead ? ART.snag(8, t.seed + i) : ART.spruce(9 + Math.floor(r() * 6), scorch ? PAL.scorch : PAL.spruce[pk], t.seed + i), bx, by); continue; }
        const h = (t.type === 'spruce' ? 14 : 16) + Math.floor(fs * 3.6) + Math.floor(r() * 5);
        if (dead) { add(ART.snag(Math.round(h * .75), t.seed + i), bx, by); continue; }
        const pal = scorch ? PAL.scorch : t.type === 'spruce' ? PAL.spruce[pk] : PAL.pine[pk];
        add(t.type === 'spruce' ? ART.spruce(h, pal, t.seed + i) : ART.pine(h, pal, t.seed + i), bx, by);
      }
    } else if (t.type === 'aspen') {
      const af = t.rxd ? fuelFor(t) : t.fuel, n = 2 + Math.min(3, Math.round(af));
      for (let i = 0; i < n; i++) {
        const bx = 6 + r() * (TW - 12), by = 7 + r() * (TH - 7), h = 13 + af * 5 + Math.floor(r() * 4);
        add(k === 'winter' || r() < ch ? ART.snag(h - 3, t.seed + i) : ART.aspen(h, scorch ? PAL.scorch : PAL.aspen[pk], t.seed + i), bx, by);
      }
    } else if (t.type === 'burned') {
      for (let i = 0; i < 4; i++) add(ART.snag(7 + Math.floor(r() * 10), t.seed + i), 5 + r() * (TW - 10), 7 + r() * (TH - 7));
    } else if (t.type === 'grass') {
      if (t.age >= 1) add(ART.spruce(7, PAL.spruce[pk], t.seed), 7 + r() * 26, 12 + r() * 10);
      if (t.age >= 1 && r() < .6) add(ART.aspen(9, PAL.aspen[pk], t.seed), 7 + r() * 26, 12 + r() * 10);
    } else if (t.type === 'town') {
      const roofs = [['#b23a3a', '#8a2a2a', '#d25a4a'], ['#3a5a8a', '#2a4a6a', '#5a7aaa'], ['#5a4a3a', '#3a2a1a', '#7a6a5a']];
      add(ART.cabin(roofs[t.seed % 3], t.prot, t.seed), 12, 18);
      add(ART.cabin(roofs[(t.seed >> 2) % 3], t.prot, t.seed + 1), 29, 23);
    }
    return out;
  }
  function drawFlowers(t, k) {
    if (t.type !== 'grass' || k === 'winter') return;
    const r = srand(t.seed + 5), ox = tileX(t.x), oy = tileY(t.y);
    for (let i = 0; i < 16; i++) { const px = ox + 2 + Math.floor(r() * (TW - 4)), py = oy + 4 + Math.floor(r() * (TH - 6)); P(tx, px, py, 1, 3, '#5aa83e'); if (r() < .6 && k !== 'autumn') { P(tx, px, py - 2, 1, 2, '#e06aa8'); P(tx, px, py - 2, 1, 1, '#f4a0cc'); } }
  }
  // front edge of the board: a cross-section that shows what is under each bottom-row tile
  function drawFront(k) {
    const fy = BOARD_Y + H * TH, wint = k === 'winter';
    for (let x = 0; x < W; x++) {
      const t = tile(x, H - 1), ox = tileX(x), r = srand(t.seed + 99);
      if (t.type === 'water') {
        const cols = wint ? ['#cfe4f0', '#9ec0d4', '#7aa0b8', '#5a8098'] : ['#4a90c8', '#2a68a0', '#1f5486', '#173f68'];
        for (let i = 0; i < 4; i++) P(tx, ox, fy + i * 5, TW, 6, cols[i]);
        P(tx, ox, fy, TW, 1, wint ? '#ffffff' : '#a8daf8');
        P(tx, ox, fy + FRONT - 4, TW, 4, '#4a3a2a'); P(tx, ox, fy + FRONT - 4, TW, 1, '#6a5a40');
        for (let i = 0; i < 4; i++) P(tx, ox + Math.floor(r() * TW), fy + 4 + Math.floor(r() * 14), 1, 1, '#bfe6ff');
      } else if (t.type === 'peat') {
        P(tx, ox, fy, TW, FRONT, '#2a1e14');
        P(tx, ox, fy, TW, 3, wint ? '#dfe8ee' : '#6e7b44'); P(tx, ox, fy + 3, TW, 2, '#4a3a22');
        for (let i = 0; i < 26; i++) P(tx, ox + Math.floor(r() * TW), fy + 5 + Math.floor(r() * 14), 3 + Math.floor(r() * 4), 1, r() < .5 ? '#3e2c1c' : '#1a120c');
        P(tx, ox, fy + 19, TW, 1, '#3d6a8a');   // water table
        P(tx, ox, fy + 20, TW, FRONT - 20, '#1e2a2e');
      } else {
        const top = wint ? '#dfe8ee' : t.type === 'burned' ? '#2b2724' : t.type === 'brk' ? '#8a6a3f' : '#2f5a28';
        P(tx, ox, fy, TW, FRONT, '#5a3e2a');
        P(tx, ox, fy, TW, 3, top); P(tx, ox, fy + 3, TW, 4, t.type === 'burned' ? '#1c1a18' : '#3a2416');
        P(tx, ox, fy + 12, TW, 1, '#4a3222'); P(tx, ox, fy + 18, TW, FRONT - 18, '#6a5a4a');
        for (let i = 0; i < 10; i++) P(tx, ox + Math.floor(r() * TW), fy + 8 + Math.floor(r() * 14), 2, 1, r() < .5 ? '#7a5e44' : '#2e1e12');
        for (let i = 0; i < 3; i++) P(tx, ox + Math.floor(r() * (TW - 4)), fy + 19 + Math.floor(r() * 4), 3, 2, '#8a8a80');   // stones
        if (isForest(t) && t.type !== 'grass') for (let i = 0; i < 3; i++) { let rx = ox + 4 + Math.floor(r() * (TW - 8)); for (let j = 0; j < 7; j++) { P(tx, rx, fy + 3 + j, 1, 1, '#2a180c'); rx += r() < .5 ? -1 : 1; } }   // roots
      }
    }
    P(tx, 0, fy + FRONT - 1, WORLD_W, 1, '#140c08');
  }
  function drawTerrain() {
    const k = seasonKey();
    tx.clearRect(0, 0, WORLD_W, WORLD_H);
    for (const t of S.grid) drawGround(t, k);
    for (const t of S.grid) drawFlowers(t, k);
    const objs = [];
    for (const t of S.grid) objs.push(...objectsFor(t, k));
    tx.globalAlpha = .28;
    for (const o of objs) P(tx, o.x + o.img.width / 2 - 1, o.by - 2, Math.max(3, o.img.width * .7), 2, '#06140c');
    tx.globalAlpha = 1;
    objs.sort((a, b) => a.by - b.by);
    // trees standing just in front of a community are see-through so homes stay visible
    const townBehind = t => [1, 2].some(d => t.y - d >= 0 && tile(t.x, t.y - d).type === 'town');
    for (const o of objs) {
      if (o.t.type !== 'town' && townBehind(o.t) && o.img.height > (o.by - tileY(o.t.y)) + 4) tx.globalAlpha = .45;
      tx.drawImage(o.img, o.x, o.y);
      tx.globalAlpha = 1;
    }
    if (k === 'winter') {
      const r = srand(42);
      tx.globalCompositeOperation = 'source-atop'; tx.globalAlpha = .35; P(tx, 0, BOARD_Y - 40, WORLD_W, H * TH + 40, '#eef6ff'); tx.globalAlpha = 1; tx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < W * H * 3; i++) P(tx, Math.floor(r() * WORLD_W), BOARD_Y - 20 + Math.floor(r() * (H * TH + 20)), 1, 1, '#ffffff');
    }
    drawFront(k);
    terrainVer = S.ver; terrainKey = k;
  }

  // ---------- backdrop: dithered sky, 3-tone clouds, shaded mountains, staggered forest (cached) ----------
  let bgKey = '', skyC, foreC;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  function skyCols(k) {
    if (S.boss === 'heat') return ['#b85a3a', '#c86a40', '#d8804a', '#e8a060', '#f0b870', '#f4cc84'];
    if (S.boss === 'drought') return ['#6a5a5a', '#7a6660', '#8e7466', '#a8866e', '#c09a78', '#d4b088'];
    return { spring: ['#5a9cc8', '#6eaad2', '#86badc', '#a0cae4', '#bcdaea', '#d6e8ec'], summer: ['#3a86c4', '#4c94cc', '#64a6d6', '#80b8e0', '#a2cce6', '#c4e0ec'],
      autumn: ['#6a86a4', '#7e94ac', '#96a4b0', '#b0b4b0', '#ccbea6', '#e2c69c'], winter: ['#86a2b8', '#98b0c4', '#acc0d0', '#c2d2de', '#d6e2ea', '#eaf0f4'] }[k];
  }
  function buildBackdrop(k) {
    const SH = SKY + 12;
    [skyC] = mk(WORLD_W, SH); const sx = skyC.getContext('2d');
    // 6-stop vertical gradient with ordered dithering between stops: smooth, but still pixel art
    const cols = skyCols(k).map(hex), img = sx.createImageData(WORLD_W, SH);
    for (let y = 0; y < SH; y++) {
      const f = y / (SH - 1) * (cols.length - 1), i = Math.min(cols.length - 2, Math.floor(f)), fr = f - i;
      for (let x = 0; x < WORLD_W; x++) {
        const c = fr * 16 > BAYER[(y & 3) * 4 + (x & 3)] ? cols[i + 1] : cols[i], o = (y * WORLD_W + x) * 4;
        img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
      }
    }
    sx.putImageData(img, 0, 0);
    // sun: soft halo and a shaded disc, no rays
    const sunc = S.boss === 'heat' ? ['#ff5a2a', '#ff8a4a', '#ffc070'] : ['#ffe680', '#fff2b0', '#fffbe0'], scx = WORLD_W - 90, scy = 26;
    for (const [rr, a] of [[22, .08], [16, .12], [11, .18]]) { sx.globalAlpha = a; sx.fillStyle = sunc[1]; sx.beginPath(); sx.arc(scx, scy, rr, 0, 7); sx.fill(); }
    sx.globalAlpha = 1;
    for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (x * x + y * y <= 50) P(sx, scx + x, scy + y, 1, 1, x + y < -4 ? sunc[2] : x + y > 5 ? sunc[0] : sunc[1]);
    // two shaded mountain ranges and three staggered tree lines
    [foreC] = mk(WORLD_W, BOARD_Y + 2); const fx = foreC.getContext('2d');
    const r = srand(1234 + WORLD_W);
    const ranges = [
      { base: SKY - 14, amp: 30, f: [.011, .037, .09], cols: k === 'winter' ? ['#9ab0c0', '#b4c6d4', '#86a0b2'] : ['#7f98a8', '#98b0bc', '#6a8494'], snow: 26 },
      { base: SKY - 6, amp: 20, f: [.017, .051, .13], cols: k === 'winter' ? ['#7c96a8', '#9ab0c0', '#6a8496'] : ['#5f7f88', '#7896a0', '#4e6c76'], snow: 99 }
    ];
    ranges.forEach((R, ri) => {
      const ph = r() * 10, hgt = x => R.amp * (.55 + .3 * Math.sin(x * R.f[0] + ph) + .12 * Math.sin(x * R.f[1] + ph * 2) + .05 * Math.sin(x * R.f[2] + ri));
      for (let x = 0; x < WORLD_W; x++) {
        const h = Math.round(hgt(x)), top = R.base - h, slope = hgt(x + 1) - hgt(x - 1);
        // faces rising toward the light (upper left) are lit, the others are in shade
        P(fx, x, top, 1, BOARD_Y - top, slope < 0 ? R.cols[2] : R.cols[0]);
        P(fx, x, top, 1, 2, slope < 0 ? R.cols[0] : R.cols[1]);
        if (h > R.snow || k === 'winter') { const sd = Math.max(2, Math.round((h - R.snow) * .5) + (k === 'winter' ? 4 : 0)); P(fx, x, top, 1, sd, slope < 0 ? '#c8d6e0' : '#f0f6fa'); }
      }
      fx.globalAlpha = .25; P(fx, 0, R.base - 6, WORLD_W, BOARD_Y, skyCols(k)[4]); fx.globalAlpha = 1;   // haze at the foot
    });
    const layers = [
      { base: SKY - 16, pal: PAL.haze1, h: [10, 17], gap: [3, 9], jit: 3 },
      { base: SKY - 4, pal: PAL.haze2, h: [13, 22], gap: [4, 10], jit: 3 },
      { base: SKY + 9, pal: PAL.haze3, h: [16, 27], gap: [4, 11], jit: 2 }
    ];
    layers.forEach((L, li) => {
      const ground = x => L.base + Math.round(Math.sin(x * .021 + li * 2) * 3 + Math.sin(x * .07 + li) * 1.5);
      for (let x = 0; x < WORLD_W; x++) P(fx, x, ground(x), 1, BOARD_Y + 2 - ground(x), L.pal[1]);
      let x = -6 + r() * 6;
      while (x < WORLD_W + 8) {
        // trees grow in clumps with small openings, never a regular comb
        const clump = 1 + Math.floor(r() * 5);
        for (let i = 0; i < clump && x < WORLD_W + 8; i++) {
          const hh = Math.round(L.h[0] + r() * (L.h[1] - L.h[0])), by = ground(Math.round(x)) + Math.round((r() - .5) * L.jit * 2) + 2;
          const img = r() < .15 && li > 0 ? ART.aspen(Math.round(hh * .8), L.pal, Math.floor(x)) : ART.spruce(hh, L.pal, Math.floor(x) + li);
          fx.drawImage(img, Math.round(x - img.width / 2), by - img.height);
          x += L.gap[0] + r() * (L.gap[1] - L.gap[0]) * .5;
        }
        x += L.gap[0] + r() * L.gap[1] * 1.6;
      }
    });
    bgKey = k + S.boss + WORLD_W;
  }
  const CLOUDS = [[0, 12, 46, 1], [210, 30, 34, .7], [420, 8, 58, .85], [640, 22, 38, .6], [900, 14, 50, .9]];
  function drawBackdrop(time) {
    const k = seasonKey(), fires = S.grid.filter(t => t.fire > 0).length;
    if (bgKey !== k + S.boss + WORLD_W) buildBackdrop(k);
    wx.clearRect(0, 0, WORLD_W, WORLD_H);
    wx.drawImage(skyC, 0, 0);
    const cpal = S.boss === 'heat' ? ['#d89a7a', '#f0c8a8', '#fff0e0'] : k === 'autumn' || S.boss ? ['#a8a8b0', '#d8d8dc', '#f4f4f4'] : ['#b8cce0', '#e8f2f8', '#ffffff'];
    for (const [ox, oy, w, sp] of CLOUDS) {
      const img = ART.cloud(w, ox, cpal), span = WORLD_W + 120, x = ((time / 260 * sp + ox) % span) - 60;
      wx.drawImage(img, Math.round(x), oy);
    }
    if ((S.charge || 0) >= 2 || (cur && cur.type === 'pyrocb')) {
      if (!(cur && cur.type === 'pyrocb')) {
        const ch = Math.min(1, (S.charge || 0) / PYRO_AT), img = ART.pyrocb(30 + ch * 60, 1);
        wx.drawImage(img, Math.round(WORLD_W * .22 - img.width / 2), SKY + 8 - img.height);
      }
    }
    wx.drawImage(foreC, 0, 0);
    if (fires) {
      wx.globalAlpha = Math.min(.5, fires * .02); P(wx, 0, 0, WORLD_W, SKY + 8, '#8a7a6a'); wx.globalAlpha = 1;
      for (let y = SKY - 16; y < SKY + 10; y++) { wx.globalAlpha = Math.min(.35, fires * .02) * (y - SKY + 16) / 26; P(wx, 0, y, WORLD_W, 1, '#ff6a1a'); }
      wx.globalAlpha = 1;
    }
  }

  // ---------- dynamic layer ----------
  function drawWater(time) {
    if (seasonKey() === 'winter') return;
    for (const t of S.grid) if (t.type === 'water') {
      const r = srand(t.seed + Math.floor(time / 700)), ox = tileX(t.x), oy = tileY(t.y);
      for (let i = 0; i < 3; i++) { const px = ox + 3 + Math.floor(r() * (TW - 10)), py = oy + 4 + Math.floor(r() * (TH - 9)); P(wx, px, py, 5, 1, '#7ec1f0'); P(wx, px + 1, py - 1, 3, 1, '#a8daf8'); }
    }
  }
  function drawFires(time) {
    for (const t of S.grid) {
      if (t.fire <= 0 || veil.has(t.x + ',' + t.y)) continue;
      const ox = tileX(t.x), oy = tileY(t.y), f = t.fire, r = srand(t.seed + Math.floor(time / 120));
      wx.globalAlpha = .18 + f * .1; P(wx, ox - 2, oy - (f === 3 ? 20 : 5), TW + 4, TH + (f === 3 ? 22 : 7), f === 3 ? '#ff3a10' : '#ff7a1a'); wx.globalAlpha = 1;
      const n = f === 1 ? 4 : f === 2 ? 7 : 11, hmax = f === 1 ? 9 : f === 2 ? 17 : 36;
      const pts = [];
      for (let i = 0; i < n; i++) pts.push([ox + 3 + r() * (TW - 6), oy + 6 + r() * (TH - 6), Math.max(4, Math.floor(hmax * (.5 + r() * .5)))]);
      pts.sort((a, b) => a[1] - b[1]);
      for (const [px, py, h] of pts) { const img = ART.flame(h, Math.floor(time / 110 + px) % 4); wx.drawImage(img, Math.round(px - img.width / 2), Math.round(py - img.height)); }
      if (t.type === 'peat' && f === 1) for (let i = 0; i < 8; i++) P(wx, ox + Math.floor(r() * TW), oy + Math.floor(r() * TH), 1, 1, '#ffb84a');
      if (rnd() < .25 * f) particles.push({ x: ox + rnd() * TW, y: oy + 4 - (f === 3 ? 24 : 4), vx: 0, vy: -.25 - rnd() * .2, life: 60 + rnd() * 50, max: 110, kind: 'smoke', s: 2 + f });
      if (f >= 2 && rnd() < .3 * f) particles.push({ x: ox + rnd() * TW, y: oy - (f === 3 ? 22 : 4), vx: (rnd() - .5) * .6, vy: -.6 - rnd() * .6, life: 25 + rnd() * 20, max: 45, kind: 'ember', s: 1 });
    }
  }
  function stepParticles() {
    const w = S.weather || { windTo: 0, ws: 0 }, [dx, dy] = D8[w.windTo], wv = .12 * w.ws;
    for (const p of particles) {
      p.life--; p.x += p.vx + dx * wv; p.y += p.vy + dy * wv * .5;
      if (p.kind === 'smoke') { wx.globalAlpha = Math.max(0, Math.min(.45, p.life / p.max)); P(wx, p.x, p.y, p.s + (1 - p.life / p.max) * 4, p.s, '#8a8f94'); }
      else if (p.kind === 'ember') { P(wx, p.x, p.y, 1, 1, p.life > 15 ? '#ffd23f' : '#ff7a1a'); }
      else if (p.kind === 'water') { P(wx, p.x, p.y, 1, 2, '#bfe6ff'); p.vy += .05; }
      else if (p.kind === 'spark') { P(wx, p.x, p.y, 1, 1, p.c || '#fff6a0'); p.vy += .04; }
      else if (p.kind === 'snow') { P(wx, p.x, p.y, 1, 1, '#ffffff'); }
      wx.globalAlpha = 1;
    }
    particles = particles.filter(p => p.life > 0);
    if (particles.length > 1200) particles.splice(0, particles.length - 1200);
    if (S.winter && rnd() < .9) particles.push({ x: rnd() * WORLD_W, y: 0, vx: (rnd() - .5) * .3, vy: .4 + rnd() * .3, life: 500, max: 500, kind: 'snow', s: 1 });
  }
  function drawMarker(m, time) {
    const ox = tileX(m.x), oy = tileY(m.y), on = Math.floor(time / 400) % 2, t = tile(m.x, m.y);
    const ch = igniteChance(t, m.kind);
    wx.globalAlpha = .5; P(wx, ox + 1, oy + 1, TW - 2, TH - 2, '#0a0a0a'); wx.globalAlpha = 1;
    if (m.kind === 'lightning') {
      const col = on ? '#ffe066' : '#fff7c2';
      [[9, 0], [8, 1], [7, 2], [6, 3], [6, 4], [7, 4], [8, 4], [9, 4], [8, 5], [7, 6], [6, 7], [5, 8]].forEach(([x, y]) => P(wx, ox + 6 + x - 4, oy - 6 + y * 2, 3, 2, col));
      P(wx, ox + 4, oy - 10, 13, 3, '#c8c8d0'); P(wx, ox + 6, oy - 12, 8, 2, '#e0e0e8'); P(wx, ox + 4, oy - 8, 13, 1, '#9a9aa8');
    } else {
      const img = ART.person(m.kind === 'arson' ? '#8a1a1a' : '#d86a1a', m.kind === 'arson');
      wx.drawImage(img, ox + 7, oy + TH - 18 - (on ? 1 : 0));
      if (m.kind === 'human') { P(wx, ox + 18, oy + TH - 6, 6, 1, '#6a4a2a'); P(wx, ox + 19, oy + TH - 9 - on, 4, 3, '#ff7a1a'); P(wx, ox + 20, oy + TH - 10 - on, 2, 2, '#ffd23f'); }
    }
    // chance that the strike or spark actually catches in the fuel here, as a number (it drops after a prescribed burn, fuel break, ...)
    const pc = Math.round(ch * 100), col = ch > .6 ? '#e0322a' : ch > .35 ? '#f08a24' : ch > .15 ? '#f2c230' : '#8fe08a', s = String(Math.min(99, pc));
    const w = s.length * 4 + 5; P(wx, ox + TW - w - 2, oy + TH - 10, w + 1, 8, '#111'); P(wx, ox + TW - w - 1, oy + TH - 9, w - 1, 6, '#2a2a2a');
    [...s].forEach((d, i) => digit(ox + TW - w + i * 4, oy + TH - 8, +d, col)); P(wx, ox + TW - 5, oy + TH - 8, 1, 1, col); P(wx, ox + TW - 3, oy + TH - 4, 1, 1, col); P(wx, ox + TW - 4, oy + TH - 7, 1, 3, col);   // tiny % sign
    if (on) { wx.strokeStyle = m.kind === 'lightning' ? '#ffe066' : '#ff7a1a'; wx.lineWidth = 1; wx.strokeRect(ox + .5, oy + .5, TW - 1, TH - 1); }
  }
  function drawSelection(time, ui) {
    if (!ui.card) return;
    const k = ui.card.k, pulse = Math.floor(time / 300) % 2;
    // valid targets get an outline only (no numbers), so the map stays calm
    wx.strokeStyle = pulse ? '#ffd23f' : '#fff3b0'; wx.lineWidth = 1;
    const base = costOf(ui.card);
    for (const t of S.grid) if (validTarget(k, t)) {
      if (costOf(ui.card, t) < base) { wx.strokeStyle = pulse ? '#5fe0ff' : '#c8f6ff'; wx.strokeRect(tileX(t.x) + 1.5, tileY(t.y) + 1.5, TW - 3, TH - 3); wx.strokeRect(tileX(t.x) + 2.5, tileY(t.y) + 2.5, TW - 5, TH - 5); wx.strokeStyle = pulse ? '#ffd23f' : '#fff3b0'; }
      else wx.strokeRect(tileX(t.x) + 1.5, tileY(t.y) + 1.5, TW - 3, TH - 3);
    }
    const focus = ui.pending || ui.hover;
    if (focus && focus !== 'self' && validTarget(k, focus)) {
      for (const a of areaOf(k, focus)) { wx.globalAlpha = .35; P(wx, tileX(a.x), tileY(a.y), TW, TH, CARDS[k].c); wx.globalAlpha = 1; wx.strokeStyle = '#ffffff'; wx.strokeRect(tileX(a.x) + .5, tileY(a.y) + .5, TW - 1, TH - 1); }
    }
  }

  // ---------- speech bubbles, wildlife and clickable surprises ----------
  const sayBubble = (...a) => say(...a);   // lets code that shadows 'say' still open a speech bubble
  function say(x, y, text, life = 280, small = 0) {   // small: half-size bubble for unprompted chatter
    floats = floats.filter(f => !(f.bubble && Math.abs(f.x - x) < 30 && Math.abs(f.y - y) < 20));
    floats.push({ bubble: 1, small, text, x, y, life, col: '#1d2a22' }); if (!small) sfx('babble');
  }
  const LINES = {
    town: ['Is that smoke over the ridge?', 'We raked the needles off our roof!', 'My dog hates thunder.', 'Firewood: 10 metres from the house. Done!', 'Grandma says big fires came every 60 years.', 'Smells like summer... and smoke.', 'Our go-bag is packed!'],
    townMad: ['Please stop poking my cabin.', 'I am calling the fire centre!', '...is this a game to you?', 'OK, OK, I will clean the gutters!'],
    lookout: ['Smoke spotted! ...no wait, a cloud.', 'Best view in the boreal!', 'So many stairs. Every day.', 'Lightning to the west. Logging it.', 'Binoculars: clean. Coffee: hot.'],
    patrol: ['All quiet on my beat.', 'Campfire? Drown it, stir it, feel it.', 'Bucket full, boots dry.', 'Bears want my sandwich more than fire does.', 'Saw a lightning scar on that snag.'],
    crew: ['Shovels ready!', 'Stay hydrated!', 'Escape route: that way.', 'Who packed the marshmallows?', 'Lookouts, comms, escape, safety zone.', 'Mineral soil or bust!'],
    burned: ['Fireweed will be pink here next summer.', 'Morel mushrooms love burned ground.', 'Woodpeckers will feast on these snags.'],
    pine: ['Jack pine cones need heat to open.', 'Ssshh... the pines are listening.'],
    spruce: ['Black spruce cones open after fire.', 'Branches all the way down: a ladder for flames.'],
    aspen: ['Aspen leaves tremble in the faintest breeze.', 'Aspen burns poorly: a natural firebreak.'],
    peat: ['Squelch.', 'Thousands of years of carbon under your boots.'],
    grass: ['Bzzz... (bees on the fireweed)', 'A hare darts into the grass.'],
    fire: ['Hot hot hot!', '(crackle crackle)'],
    crown: ['Crown fire. Everyone stay back.'],
    moose: ['Moose: *chews*', 'Moose: ...', 'Moose: MRRRUH.', 'Moose: (stares at you)', 'Moose: (walks away, offended)'],
    loon: ['Hoo-hoo-hoooo!', '(the loon dives)', 'Loon: this lake also fills water bombers.']
  };
  const pokes = {};
  function line(kind) { const L = LINES[kind], n = pokes[kind] = (pokes[kind] || 0) + 1; return kind === 'moose' ? L[Math.min(L.length - 1, n - 1)] : L[Math.floor(rnd() * L.length)]; }
  let spVer = -1, spCache = [], crCache = [], pyCache = [], cpCache = [];
  let wild = [], wildKey = '', lastChat = 0, nextChat = 60000 + Math.random() * 120000;
  function initWild() {
    wildKey = sizeKey; wild = [];
    const land = S.grid.filter(t => ['grass', 'aspen', 'peat'].includes(t.type)), lake = S.grid.filter(t => t.type === 'water');
    if (land.length) { const t = land[Math.floor(rnd() * land.length)]; wild.push({ k: 'moose', x: tcx(t.x), y: tcy(t.y) + 6, tx: tcx(t.x), ty: tcy(t.y) + 6, wait: 0, flip: 1 }); }
    if (lake.length) { const t = lake[Math.floor(rnd() * lake.length)]; wild.push({ k: 'loon', x: tcx(t.x), y: tcy(t.y) + 4, dive: 0 }); }
  }
  function updWild(now, dt) {
    if (wildKey !== sizeKey) initWild();
    for (const a of wild) {
      if (a.k === 'moose') {
        const tl = tileAt(a.x, a.y);
        if (tl && tl.fire > 0) a.wait = 0;   // moose leave burning ground in a hurry
        if (a.wait > 0) { a.wait -= dt; continue; }
        const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy), sp = (tl && tl.fire > 0 ? .08 : .015) * dt;
        if (d < 1) { const c = S.grid.filter(t => cheb(t, tl || t) <= 2 && t.type !== 'water' && t.type !== 'town' && t.fire === 0 && !t.tower && !t.radioT); const n = c[Math.floor(rnd() * c.length)]; if (n) { a.tx = tcx(n.x) + (rnd() - .5) * 20; a.ty = tcy(n.y) + 6; } a.wait = 2000 + rnd() * 6000; }
        else { a.x += dx / d * Math.min(d, sp); a.y += dy / d * Math.min(d, sp); a.flip = dx > 0 ? 1 : -1; }
      } else if (a.k === 'loon' && a.dive <= 0 && rnd() < .0008 * dt) a.dive = 1500;
      if (a.dive > 0) a.dive -= dt;
    }
  }
  function tileAt(x, y) { const tx = Math.floor(x / TW), ty = Math.floor((y - BOARD_Y) / TH); return inb(tx, ty) ? tile(tx, ty) : null; }
  function drawWild(now) {
    for (const a of wild) {
      const x = Math.round(a.x), y = Math.round(a.y);
      if (a.k === 'moose') {
        const f = a.flip, X = (o, w) => f > 0 ? x + o : x - o - w, step = a.wait > 0 ? 0 : Math.floor(now / 180) % 2;
        P(wx, X(-6, 12), y - 9, 12, 5, '#5a3a22'); P(wx, X(-6, 12), y - 9, 12, 1, '#7a5432');                 // body
        P(wx, X(5, 4), y - 11, 4, 3, '#4a2e1a'); P(wx, X(8, 2), y - 9, 2, 2, '#3a2414');                     // head and snout
        P(wx, X(4, 1), y - 13, 1, 2, '#c8b08a'); P(wx, X(3, 3), y - 14, 3, 1, '#c8b08a'); P(wx, X(7, 3), y - 14, 3, 1, '#c8b08a');   // antlers
        P(wx, X(-5, 1), y - 4, 1, 4 - step, '#3a2414'); P(wx, X(-2, 1), y - 4, 1, 3 + step, '#3a2414'); P(wx, X(2, 1), y - 4, 1, 4 - step, '#3a2414'); P(wx, X(4, 1), y - 4, 1, 3 + step, '#3a2414');
      } else if (a.k === 'loon' && !S.winter && a.dive <= 0) {
        const bob = Math.floor(now / 500) % 2;
        P(wx, x - 3, y - 2 + bob, 6, 2, '#1a1a1a'); P(wx, x - 2, y - 2 + bob, 1, 1, '#f4f4ee'); P(wx, x + 0, y - 2 + bob, 1, 1, '#f4f4ee');
        P(wx, x + 2, y - 4 + bob, 2, 2, '#1a1a1a'); P(wx, x + 4, y - 3 + bob, 1, 1, '#3a3a3a'); P(wx, x - 4, y + bob, 9, 1, '#5a9ad0');
      }
    }
  }
  // clicking the map with no card selected: people, animals and places answer back
  function poke(t, x, y) {
    for (const a of wild) if (Math.hypot(a.x - x, a.y - 6 - y) < 12 && !(a.k === 'loon' && (S.winter || a.dive > 0))) {
      if (a.k === 'moose') { say(a.x, a.y - 16, line('moose')); sfx('moose'); if ((pokes.moose || 0) >= 5) { pokes.moose = 0; a.wait = 0; a.tx = a.x + 80 * -a.flip; } }
      else { say(a.x, a.y - 8, line('loon')); sfx('loon'); a.dive = 1600; }
      return true;
    }
    if (!t) return false;
    const top = tileY(t.y) - 8, cxx = tcx(t.x);
    if (t.memorial) { floats.push({ text: 'In memory of a ground crew. LCES saves lives.', x: cxx, y: top, col: '#f4f4ee', life: 160, slow: 1 }); return true; }
    if (t.patrol || S.grid.some(o => o.patrol && cheb(o, t) <= 1 && o === t)) { say(cxx, top, line('patrol')); return true; }
    if (t.crew) { say(cxx + 8, top, line('crew')); return true; }
    if (t.tower) { say(cxx, top - 30, line('lookout')); return true; }
    const m = S.markers.find(m => m.x === t.x && m.y === t.y && m.kind === 'human');
    if (m) { say(cxx, top, pick(['Just a small campfire, it is fine!', 'Fire ban? What fire ban?', 'Marshmallow time!'])); return true; }
    if (t.type === 'town') { const n = (pokes.townN = (pokes.townN || 0) + 1); say(cxx, top, n > 4 ? line('townMad') : line('town')); if (n > 7) pokes.townN = 0; return true; }
    if (t.fire === 3) { say(cxx, top, line('crown')); return true; }
    if (t.fire > 0) { say(cxx, top, line('fire')); return true; }
    const kind = { burned: 'burned', pine: 'pine', spruce: 'spruce', aspen: 'aspen', peat: 'peat', grass: 'grass' }[t.type];
    if (kind && rnd() < .7) { say(cxx, top, line(kind)); return true; }
    return false;
  }
  // now and then someone on the map talks to themselves
  function chatter(now) {   // every 1 to 3 minutes someone (or something) on the map says a line in a small bubble
    if (!lastChat) { lastChat = now; return; }
    if (busy() || now - lastChat < nextChat) return; lastChat = now; nextChat = 60000 + Math.random() * 120000;
    const who = [];
    for (const t of S.grid) { if (t.patrol) who.push(['patrol', t]); if (t.crew) who.push(['crew', t]); if (t.tower) who.push(['lookout', t]); }
    const town = S.grid.filter(t => t.type === 'town'); if (town.length) who.push(['town', town[Math.floor(rnd() * town.length)]]);
    const KIND = { burned: 'burned', pine: 'pine', spruce: 'spruce', aspen: 'aspen', peat: 'peat' };
    const land = S.grid.filter(t => KIND[t.type] && !t.fire); for (let i = 0; i < 2 && land.length; i++) { const t = land[Math.floor(rnd() * land.length)]; who.push([KIND[t.type], t]); }
    if (!who.length) return;
    const [k, t] = who[Math.floor(rnd() * who.length)];
    say(tcx(t.x) + (k === 'crew' ? 8 : 0), tileY(t.y) - (k === 'lookout' ? 38 : 8), line(k), 360, 1);
  }


  // ---------- little people ----------
  function bucket(x, y, full) { P(wx, x, y, 3, 3, '#9aa4ac'); P(wx, x, y, 3, 1, '#c8d0d6'); if (full) P(wx, x + 1, y, 1, 1, '#5fb0ff'); }
  // ---------- radio network: a repeater mast on the map and walkie-talkies on crews and patrols ----------
  // a radio watchtower: timber lookout legs and cab with a satellite dish and whip antenna on the roof
  function drawMast(t, now, grow = 1) {
    const x = Math.round(tcx(t.x)), base = Math.round(tileY(t.y) + TH - 4), h = Math.round(40 * grow);
    if (h < 2) return;
    P(wx, x - 7, base - 1, 15, 2, '#5a5a52');                                         // footings
    for (let i = 0; i < Math.min(h, 28); i++) {                                       // splayed steel legs with cross bracing
      const w = Math.round(7 - i / 28 * 3);
      P(wx, x - w, base - i, 1, 1, '#8a8e92'); P(wx, x + w, base - i, 1, 1, '#6a6e72');
      if (i % 7 === 3) { P(wx, x - w, base - i, w * 2 + 1, 1, '#9aa0a6'); }
      if (i % 7 === 5) { P(wx, x - w + 2, base - i, 1, 1, '#7a7e82'); P(wx, x + w - 2, base - i - 1, 1, 1, '#7a7e82'); }
    }
    if (grow < .7) return;
    const top = base - 28;
    for (let i = 0; i < 28; i += 3) P(wx, x + 1, base - i, 1, 1, '#c8a060');                    // ladder
    P(wx, x - 6, top - 1, 13, 2, '#6a4426'); P(wx, x - 7, top - 3, 15, 1, '#8a5a36');           // deck with railing
    P(wx, x - 5, top - 10, 11, 8, '#d8d0bc'); P(wx, x - 5, top - 10, 11, 1, '#f0e8d4');         // cab
    P(wx, x - 4, top - 8, 9, 3, '#3a5a7a'); P(wx, x - 3, top - 8, 2, 1, '#8fc8f0'); P(wx, x + 2, top - 8, 2, 1, '#8fc8f0');   // windows
    if (Math.floor(now / 900) % 2) P(wx, x - 1, top - 7, 1, 1, '#5fff7a');                       // radio set glowing inside
    P(wx, x - 7, top - 12, 15, 2, '#7a2a1e'); P(wx, x - 5, top - 13, 11, 1, '#a8402a');         // roof
    if (grow < 1) return;
    // satellite dish on the roof, tilted at the sky, with its feed horn
    const dx = x - 7, dy = top - 22;
    P(wx, dx + 4, dy + 7, 2, 3, '#9aa0a6'); P(wx, dx + 2, dy + 9, 6, 1, '#7a7e82');               // mount
    const rows = [[3, 3], [1, 6], [0, 8], [0, 8], [1, 7], [2, 5], [4, 2]];                         // tilted dish face
    rows.forEach(([o, w], i) => { P(wx, dx + o, dy + i, w, 1, i < 2 ? '#f4f4f8' : '#e2e6ea'); P(wx, dx + o + w - 1, dy + i, 1, 1, '#b8bcc2'); });
    P(wx, dx + 3, dy + 2, 2, 2, '#c8ccd0');
    P(wx, dx + 4, dy + 3, 4, 1, '#9aa0a6'); P(wx, dx + 8, dy + 2, 2, 2, '#5a5a5a');               // feed arm and horn
    // whip antenna with a blinking beacon
    P(wx, x + 4, top - 26, 1, 13, '#c8ccd0'); P(wx, x + 3, top - 20, 3, 1, '#9aa0a6');
    if (Math.floor(now / 600) % 2) { P(wx, x + 3, top - 28, 3, 2, '#ff3a2a'); P(wx, x + 4, top - 29, 1, 1, '#ffb0a0'); }
    const q = (now % 2400) / 2400;                                                    // signal rings pulse out from the antenna
    for (const k of [q, (q + .5) % 1]) { wx.globalAlpha = .7 * (1 - k); wx.strokeStyle = '#8fe0ff'; wx.beginPath(); wx.ellipse(x + 4, top - 26, 6 + k * TW * 2.2, 3 + k * TH * 1.4, 0, Math.PI * 1.05, Math.PI * 1.95); wx.stroke(); }
    wx.globalAlpha = 1;
  }
  const DIG = { 0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['110', '001', '010', '100', '111'], 3: ['110', '001', '010', '001', '110'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '110', '001', '110'], 6: ['011', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '110'] };
  function digit(x, y, n, col) { (DIG[n] || []).forEach((r, j) => { for (let i = 0; i < 3; i++) if (r[i] === '1') P(wx, x + i, y + j, 1, 1, col); }); }   // tiny 3x5 pixel digits
  function drawWalkie(x, y, now, seed = 0) {   // little handheld radio that blinks green, with a crackle of signal
    x = Math.round(x); y = Math.round(y);
    P(wx, x, y - 6, 1, 3, '#2a2a2a'); P(wx, x - 1, y - 3, 3, 5, '#1e1e1e'); P(wx, x, y - 2, 1, 1, Math.floor(now / 500 + seed) % 2 ? '#5fff7a' : '#2a6a34'); P(wx, x, y, 1, 1, '#5a5a5a');
    if (Math.floor(now / 700 + seed) % 3 === 0) { P(wx, x + 2, y - 7, 1, 1, '#8fe0ff'); P(wx, x + 3, y - 8, 1, 2, '#8fe0ff'); P(wx, x + 4, y - 9, 1, 3, '#8fe0ff'); }
  }
  function drawRanger(x, y, now, flip, carry = true) {
    const img = ART.person('#3f7a4a'), bob = Math.floor(now / 180) % 2 ? -1 : 0;
    wx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height + bob));
    P(wx, Math.round(x - 4), Math.round(y - 15 + bob), 9, 1, '#8a6a3a'); P(wx, Math.round(x - 2), Math.round(y - 16 + bob), 5, 1, '#8a6a3a');   // ranger hat
    if (carry) bucket(Math.round(x + (flip ? -6 : 4)), Math.round(y - 7 + bob), true);
  }
  function drawCrew(t, now) {
    const ox = tileX(t.x), oy = tileY(t.y), by = oy + TH - 3;
    // a small orange tent and two wildland firefighters in yellow
    { const tent = ART.tent(); wx.drawImage(tent, Math.round(ox + 11 - tent.width / 2), by - tent.height); }
    for (let j = 0; j < 2; j++) {
      const img = ART.person('#f2c230'), x = ox + 22 + j * 8;
      {
        const sw = Math.floor(now / 400 + j) % 2;
        wx.drawImage(img, x, by - img.height);
        P(wx, x + 8, by - 13 + sw, 1, 10, '#8a5a2e'); P(wx, x + 7, by - 4 + sw, 3, 2, '#b8bcc0');   // shovel
      }
      P(wx, x + 2, by - 15, 5, 1, '#f4f4ee');   // white hard hat
    }
    const r = crewRank(t);   // experience chevrons over the crew: 1 = experienced, 2 = veteran
    for (let i = 0; i < r; i++) { const cx = ox + 32, cy = by - 22 - i * 4; P(wx, cx - 3, cy, 2, 1, '#ffd23f'); P(wx, cx - 1, cy - 1, 2, 1, '#ffd23f'); P(wx, cx + 1, cy, 2, 1, '#ffd23f'); P(wx, cx - 4, cy + 1, 1, 1, '#c99a20'); P(wx, cx + 3, cy + 1, 1, 1, '#c99a20'); }
  }

  // ---------- cinematics ----------
  const DUR = { crewlost: 4800, crewout: 2400, crewmove: 1700, rankup: 1600, cardplay: 3400, douse: 4400, crewact: 1800, lightning: 2600, zombie: 4600, smoulder: 2600, crown: 2400, human: 2800, arson: 2600, town: 2200, pyrocb: 4400, spot: 1700, boss: 2800, hurt: 900 };
  let fly = null;
  function burst(e) {
    for (const [ax, ay] of e.area) {
      const x0 = tileX(ax), y0 = tileY(ay);
      const kind = ['bomber', 'sprink'].includes(e.k) ? 'water' : ['rx', 'burnout'].includes(e.k) ? 'ember' : 'spark';
      for (let i = 0; i < 14; i++) particles.push({ x: x0 + rnd() * TW, y: y0 - 14 + rnd() * 14, vx: (rnd() - .5) * .4, vy: kind === 'ember' ? -1 : .3, life: 34, max: 34, kind, s: 1, c: CARDS[e.k].c });
    }
  }
  function cardFx(e) {
    // every card that lands on the map gets a close-up of the people doing the work
    {
      let x = e.x, y = e.y;
      if (x == null && e.k === 'sat') { const f = S.grid.filter(t => t.fire > 0).sort((a, b) => b.fire - a.fire)[0]; if (f) { x = f.x; y = f.y; } }
      if (x == null) { const town = S.grid.find(t => t.type === 'town'); if (town) { x = town.x; y = town.y; } }
      if (x != null) { if (!cur && !queue.length) { batchIdx = 0; fast = false; } queue.push({ type: 'cardplay', k: e.k, x, y, f0: e.f0, area: e.area, before: e.before }); if (!cur) nextEvent(); }
    }
    if (e.k !== 'bomber') sfx({ sprink: 'splash', rx: 'ignite', burnout: 'ignite', crew: 'dig', look: 'tower', superlook: 'tower', radio: 'tower', patrol: 'click' }[e.k] || 'click');
    if (e.escaped) floats.push({ text: 'The burn escaped!', x: tcx(e.x), y: tileY(e.y) - 22, col: '#ff6b2a', life: 90 });
  }
  const sfx = n => { if (window.SFX) SFX.play(n); };
  function play(events) {
    events.filter(e => e.type === 'card').forEach(cardFx);
    events = events.filter(e => e.type !== 'card');
    if (!events.length) return;
    if (!cur && !queue.length) { batchIdx = 0; fast = false; }
    queue = queue.concat(events);
    for (const e of queue) if (['lightning', 'zombie', 'smoulder', 'human', 'arson', 'spot', 'crewact'].includes(e.type)) veil.add(e.x + ',' + e.y);
    if (!cur) nextEvent();
  }
  function nextEvent() {
    cur = queue.shift() || null;
    if (!cur) { camT.x = user.x; camT.y = user.y; camT.z = user.z; fast = false; return; }
    batchIdx++;
    cur.t0 = performance.now(); cur.dur = (cur.type === 'cardplay' && cur.k === 'bomber' ? 7000 : cur.type === 'cardplay' && cur.k === 'heli' ? 6400 : cur.type === 'crewmove' ? 1100 + 600 * Math.max(1, cur.n || 1) : DUR[cur.type] || 1200) * (settings.camera ? 1 : .55);
    if (cur.type === 'hurt') sfx('hurt');
    if (cur.type === 'cardplay' && cur.k === 'crew' && cur.f0) veil.add(cur.x + ',' + cur.y);
    if (cur.type === 'crewlost') sfx('rumble');
    if (cur.type === 'douse') setTimeout(() => sfx('splash'), cur.dur * .4);
    if (cur.type === 'boss') sfx('horn');
    if (cur.type === 'zombie') sfx('zombie');
    if (cur.type === 'crown') sfx('crown');
    if (cur.type === 'town') sfx('alarm');
    if (cur.type === 'pyrocb') sfx('bigthunder');
    if (cur.type === 'lightning') sfx('rumble');
    if (cur.type === 'hurt') { floats.push({ text: `-${cur.d} ${T('HP')}${cur.label ? ': ' + T(cur.label) : ''}`, x: camT.x, y: camT.y - 10, col: '#ff6b6b', life: 100, big: 1 }); shake = cur.label === 'crew lost' ? 0 : 8; return; }
    if (settings.camera && cur.x != null) {
      camT.x = tcx(cur.x); camT.y = tcy(cur.y) - 12; camT.z = Math.max(user.z, cur.type === 'pyrocb' ? 1.6 : cur.type === 'cardplay' ? 2.2 : 2.6);
      if (cur.type === 'douse' && cur.from) { camT.x = (tcx(cur.x) + tcx(cur.from[0])) / 2; camT.y = (tcy(cur.y) + tcy(cur.from[1])) / 2 - 12; }
      if (cur.type === 'spot' && cur.from) { camT.x = (tcx(cur.x) + tcx(cur.from[0])) / 2; camT.y = (tcy(cur.y) + tcy(cur.from[1])) / 2 - 12; camT.z = Math.max(user.z, 2.2); }
      if (cur.type === 'pyrocb') { camT.y = tcy(cur.y) - 70; camT.z = Math.max(user.z, 1.8); }
    }
  }
  function busy() { return !!cur || queue.length > 0; }
  // the first two events of a batch always play in full; from the third on players can fast-forward or skip
  function canSkip() { return busy() && (batchIdx > 2 || !settings.camera || (cur && cur.type === 'cardplay')); }
  function skip() { if (!canSkip()) return false; for (const e of [cur, ...queue]) if (e && e.x != null) veil.delete(e.x + ',' + e.y); queue = []; cur = null; camT.x = user.x; camT.y = user.y; camT.z = user.z; fast = false; return true; }
  function toggleFast() { if (canSkip()) fast = !fast; return fast; }
  function bolt(x0, y0, x1, y1, seed, col, branch = true) {
    const r = srand(seed); let px = x0, py = y0; const steps = 14;
    for (let i = 1; i <= steps; i++) {
      const nx = x0 + (x1 - x0) * i / steps + (i < steps ? (r() - .5) * 16 : 0), ny = y0 + (y1 - y0) * i / steps;
      const n = Math.max(1, Math.abs(nx - px), Math.abs(ny - py));
      for (let j = 0; j < n; j++) { P(wx, px + (nx - px) * j / n - .5, py + (ny - py) * j / n, 3, 2, col); P(wx, px + (nx - px) * j / n, py + (ny - py) * j / n, 1, 1, '#ffffff'); }
      if (branch && i > 3 && i < steps - 2 && r() < .3) bolt(nx, ny, nx + (r() - .5) * 40, ny + 16 + r() * 16, seed + i * 7, col, false);
      px = nx; py = ny;
    }
  }
  function drawEvent(now) {
    if (!cur) return;
    const e = cur;
    if (fast) e.t0 -= 16;                                    // fast-forward: time runs about twice as quickly
    let p = Math.min(1, (now - e.t0) / e.dur);
    const ox = e.x != null ? tileX(e.x) : 0, oy = e.x != null ? tileY(e.y) : 0, cx = ox + TW / 2, by = oy + TH - 3;
    const reveal = () => veil.delete(e.x + ',' + e.y);
    switch (e.type) {
      case 'lightning': {
        // the storm darkens, two warning flickers, then the strike and ignition
        wx.globalAlpha = .55 * Math.min(1, p * 3) * (p > .8 ? (1 - p) * 5 : 1); P(wx, 0, 0, WORLD_W, WORLD_H, '#0a0a24'); wx.globalAlpha = 1;
        if ((p > .22 && p < .25) || (p > .33 && p < .35)) { bolt(cx + 50, 0, cx + 30, oy - 30, e.x * 17 + e.y + Math.floor(p * 10), '#d8d8ff', false); flash = 2; }
        if (p > .45 && p < .58) { bolt(cx + 24, 0, cx, by - 4, e.x * 31 + e.y, '#fff6a0'); flash = 5; shake = Math.max(shake, 5); if (!e.th) { e.th = 1; sfx('thunder'); } }
        if (p >= .55) { reveal(); if (!e.sp) { e.sp = 1; for (let i = 0; i < 36; i++) particles.push({ x: cx, y: by - 4, vx: (rnd() - .5) * 2.4, vy: -rnd() * 2.4, life: 36, max: 36, kind: 'spark' }); floats.push({ text: 'Lightning strike!', x: cx, y: oy - 20, col: '#ffe066', life: 80 }); } }
        break;
      }
      case 'human': case 'arson': {
        // walks in, crouches by the campfire, walks off: the fire is left behind and takes hold
        const walkIn = Math.min(1, p / .3), out = Math.max(0, (p - .62) / .38);
        const px = ox - 26 + walkIn * 26 - out * 46, crouch = p > .3 && p < .6;
        const img = ART.person(e.type === 'arson' ? '#8a1a1a' : '#d86a1a', e.type === 'arson');
        if (crouch) wx.drawImage(img, 0, 0, img.width, img.height - 4, Math.round(px), by - 11, img.width, img.height - 4);
        else wx.drawImage(img, Math.round(px), by - 15 + (Math.floor(now / 120) % 2 ? -1 : 0));
        if (p > .3 && !e.lit) { e.lit = 1; sfx(e.type === 'arson' ? 'arson' : 'campfire'); }
        if (p > .3) { const g = Math.min(1, (p - .3) / .4); P(wx, cx + 4, by - 1, 8, 2, '#6a4a2a'); const fh = Math.round(3 + g * 10); const img2 = ART.flame(fh, Math.floor(now / 110) % 4); wx.drawImage(img2, Math.round(cx + 8 - img2.width / 2), by - fh); }
        if (p > .62) { reveal(); if (!e.sp) { e.sp = 1; floats.push({ text: e.type === 'arson' ? 'Arson!' : 'Campfire left burning!', x: cx, y: oy - 16, col: '#ffa040', life: 90 }); } }
        if (p > .4 && p < .9 && rnd() < .5) particles.push({ x: cx + 8, y: by - 6, vx: (rnd() - .5) * .6, vy: -rnd() * 1.4, life: 26, max: 26, kind: 'ember', s: 1 });
        break;
      }
      case 'smoulder': {   // drought: lightning-lit peat starts to smoulder, smoke seeping out of cracks in the ground
        const crack = Math.min(1, p / .4);
        for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + .4, L = 3 + crack * 9; for (let j = 0; j < L; j++) P(wx, cx + Math.cos(a) * j, by - 3 + Math.sin(a) * j * .45, 1, 1, j % 2 ? '#c0461a' : '#ff8a2a'); }
        if (rnd() < .8) particles.push({ x: cx + (rnd() - .5) * 18, y: by - 3, vx: (rnd() - .5) * .3, vy: -.4 - rnd() * .5, life: 60, max: 60, kind: 'smoke', s: 3 });
        if (p > .3 && !e.sp) { e.sp = 1; floats.push({ text: 'Lightning sets the dry peat smouldering!', x: cx, y: oy - 22, col: '#ffa040', life: 120 }); }
        if (p > .6) reveal();
        break;
      }
      case 'zombie': {
        const crack = Math.min(1, p / .25);
        wx.globalAlpha = .65 * (p > .85 ? (1 - p) * 6.6 : 1); P(wx, 0, 0, WORLD_W, WORLD_H, '#100608'); wx.globalAlpha = 1;
        for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, L = 4 + crack * 13; for (let j = 0; j < L; j++) P(wx, cx + Math.cos(a) * j, by - 2 + Math.sin(a) * j * .5, 1, 1, j % 3 ? '#ff7a1a' : '#ffd23f'); }
        if (p > .1 && p < .3) shake = Math.max(shake, 2);
        if (p > .25) {
          const rise = Math.min(1, (p - .25) / .45), img = ART.zombie(Math.floor(now / 160) % 2), vis = Math.max(1, Math.round(img.height * rise));
          wx.drawImage(img, 0, 0, img.width, vis, Math.round(cx - img.width / 2), Math.round(by - vis), img.width, vis);
          if (rnd() < .7) particles.push({ x: cx + (rnd() - .5) * 14, y: by - 2, vx: (rnd() - .5), vy: -1 - rnd(), life: 34, max: 34, kind: 'ember', s: 1 });
          if (!e.sp) { e.sp = 1; floats.push({ text: 'ZOMBIE FIRE', x: cx, y: oy - 30, col: '#ff5a2a', life: 140, big: 1 }); shake = 7; }
        }
        if (p > .8) reveal();
        break;
      }
      case 'crown': {
        // flames race up into the canopy: a tall column with a pulsing glow
        const g = Math.min(1, p / .4), pulse = .5 + .5 * Math.sin(now / 90);
        wx.globalAlpha = .25 + .2 * pulse; P(wx, ox - 6, oy - 40 * g, TW + 12, TH + 40 * g, '#ff3a10'); wx.globalAlpha = 1;
        for (let i = 0; i < 6; i++) { const h = Math.max(4, Math.round((18 + (i * 7) % 16) * (.4 + g))), img = ART.flame(h, Math.floor(now / 90 + i) % 4); wx.drawImage(img, Math.round(ox + 4 + i * 6 - img.width / 2), by - h); }
        if (rnd() < .8) particles.push({ x: cx + (rnd() - .5) * 26, y: oy - 20 * g, vx: (rnd() - .5) * 1.2, vy: -1.2 - rnd() * 1.4, life: 40, max: 40, kind: 'ember', s: 1 });
        if (!e.sp) { e.sp = 1; floats.push({ text: 'Crown fire!', x: cx, y: oy - 44, col: '#ff5a2a', life: 100, big: 1 }); shake = 4; }
        break;
      }
      case 'spot': {
        // embers arc downwind from the source fire to where the spot fire starts
        if (e.from) {
          const x0 = tcx(e.from[0]), y0 = tcy(e.from[1]) - 16, x1 = cx, y1 = by - 2;
          for (let i = 0; i < 7; i++) {
            const q = Math.min(1, p * 1.4 - i * .05); if (q <= 0) continue;
            const qx = x0 + (x1 - x0) * q, qy = y0 + (y1 - y0) * q - Math.sin(q * Math.PI) * 30;
            P(wx, qx + (i % 3) - 1, qy + (i % 2), 2, 2, i % 2 ? '#ffd23f' : '#ff7a1a');
          }
        }
        if (p > .7) { reveal(); if (!e.sp) { e.sp = 1; sfx('spot'); floats.push({ text: T('Spot fire: embers jumped {n} km', { n: e.dist || 2 }), x: cx, y: oy - 18, col: '#ffb040', life: 90 }); } }
        break;
      }
      case 'town': {
        if (Math.floor(now / 140) % 2) { wx.globalAlpha = .35; P(wx, ox, oy - 12, TW, TH + 12, '#ff2020'); wx.globalAlpha = 1; }
        if (rnd() < .6) particles.push({ x: ox + rnd() * TW, y: oy - 4, vx: 0, vy: -.4 - rnd() * .3, life: 70, max: 70, kind: 'smoke', s: 4 });
        if (!e.sp) { e.sp = 1; floats.push({ text: T('Fire reaches homes') + ` -${e.d}`, x: cx, y: oy - 20, col: '#ff6b6b', life: 100 }); shake = 7; }
        break;
      }
      case 'pyrocb': {
        // the fire's own thunderstorm boils up, black with a fire-lit base, then throws lightning and embers
        wx.globalAlpha = .45 * Math.min(1, p * 3); P(wx, 0, 0, WORLD_W, WORLD_H, '#140c10'); wx.globalAlpha = 1;
        const img = ART.pyrocb(40 + Math.min(1, p / .45) * 110, 2), base = tcy(e.y) - 6, x0 = Math.round(tcx(e.x) - img.width / 2);
        wx.drawImage(img, x0, base - img.height);
        if (rnd() < .9) particles.push({ x: tcx(e.x) + (rnd() - .5) * img.width * .5, y: base - img.height * .3, vx: (rnd() - .5) * 1.6, vy: -.5 - rnd() * 1.2, life: 50, max: 50, kind: 'ember', s: 1 });
        if (p > .3 && rnd() < .08) { bolt(x0 + img.width * (.3 + rnd() * .4), base - img.height * .7, x0 + img.width * (.2 + rnd() * .6), base - img.height * .35, Math.floor(now), '#e8d8ff', false); flash = 2; }
        if (p > .4) e.hits.forEach(([hx, hy], i) => { if (p > .45 + i * .14 && p < .56 + i * .14) { bolt(tcx(e.x), base - img.height * .4, tcx(hx), tcy(hy), i * 99 + hx, '#fff6a0'); flash = 5; shake = Math.max(shake, 6); if (!e['th' + i]) { e['th' + i] = 1; sfx('thunder'); } } });
        if (!e.sp) { e.sp = 1; floats.push({ text: 'PyroCb thunderstorm!', x: tcx(e.x), y: SKY - 30, col: '#ffe066', life: 150, big: 1 }); }
        break;
      }
      case 'douse': {
        // first the start (a strike, or a camper's fire), then the patrol's reaction
        if (p < .3) {
          if (e.kind === 'lightning') { wx.globalAlpha = .4; P(wx, 0, 0, WORLD_W, WORLD_H, '#0a0a24'); wx.globalAlpha = 1; if (p > .12 && p < .2) { bolt(cx + 24, 0, cx, by - 4, e.x * 31 + e.y, '#fff6a0'); flash = 4; if (!e.th) { e.th = 1; sfx('thunder'); } } }
          else { const img = ART.person('#d86a1a'); wx.drawImage(img, 0, 0, img.width, img.height - 4, Math.round(cx - 16), by - 11, img.width, img.height - 4); if (!e.cs) { e.cs = 1; say(cx - 12, by - 18, pick(['Just a little campfire...', 'Marshmallow time!'])); } }
          const g = Math.min(1, p / .3), f = ART.flame(Math.round(2 + g * 5), Math.floor(now / 100) % 4); wx.drawImage(f, Math.round(cx - f.width / 2), by - Math.round(2 + g * 5));
          break;
        }
        if (e.kind !== 'lightning' && p < .85) { const run = Math.max(0, (p - .5) / .3), img = ART.person('#d86a1a'); wx.drawImage(img, Math.round(cx - 16 - run * 50), by - img.height + (run > 0 && Math.floor(now / 90) % 2 ? -1 : 0)); if (p > .5 && !e.sorry) { e.sorry = 1; say(cx - 20, by - 20, 'Sorry!! Sorry!'); } }
        if (!e.yell) { e.yell = 1; const [fx1, fy1] = [tcx(e.from[0]), tcy(e.from[1])]; say(fx1, fy1 - 12, e.kind === 'lightning' ? pick(['Smoke! On my way!', 'Strike! Grab the bucket!']) : pick(['Hey! There is a fire ban!', 'Hey! Not in this weather!'])); }
        p = (p - .3) / .7;
        const [fx0, fy0] = [tcx(e.from[0]), tcy(e.from[1]) + 6], run = Math.min(1, p / .35);
        const rx = fx0 + (cx - 10 - fx0) * run, ry = fy0 + (by - fy0) * run, flip = cx < fx0;
        const alive = p < .78, fh = alive ? 4 + Math.round(4 * Math.sin(now / 90) ** 2) : 0;
        if (alive) { const img = ART.flame(fh, Math.floor(now / 100) % 4); wx.drawImage(img, Math.round(cx - img.width / 2), by - fh); if (rnd() < .3) particles.push({ x: cx, y: by - fh, vx: (rnd() - .5) * .4, vy: -.8, life: 20, max: 20, kind: 'ember', s: 1 }); }
        if (p < .35) drawRanger(rx, ry + (Math.floor(now / 90) % 2 ? -2 : 0), now, flip);   // running, hopping
        else {
          const hop = Math.floor(now / 120) % 2 ? -2 : 0; drawRanger(cx - 10, by + hop, now, false, false);
          for (let i = 0; i < 3; i++) { const q = (p - .38 - i * .13) / .13; if (q < 0 || q > 1) continue;
            bucket(Math.round(cx - 6), by - 10 + hop, false);
            for (let j = 0; j < 6; j++) { const qq = Math.min(1, q + j * .05), wx0 = cx - 5 + 10 * qq, wy0 = by - 10 - Math.sin(qq * Math.PI) * 10 + qq * 8; P(wx, wx0, wy0, 2, 1, j % 2 ? '#5fb0ff' : '#bfe6ff'); }
            if (q > .8 && rnd() < .6) particles.push({ x: cx + (rnd() - .5) * 6, y: by - 3, vx: (rnd() - .5) * 1.4, vy: -rnd() * 1.4, life: 20, max: 20, kind: 'water', s: 1 });
          }
        }
        if (p > .78) { if (rnd() < .5) particles.push({ x: cx + (rnd() - .5) * 8, y: by - 4, vx: (rnd() - .5) * .3, vy: -.5, life: 40, max: 40, kind: 'smoke', s: 2 }); }
        if (p > .5 && !e.sp) { e.sp = 1; floats.push({ text: pick(['Splash! Fire out.', 'Got it early!', 'Bucket brigade!']), x: cx, y: oy - 22, col: '#8fe0ff', life: 90 }); }
        if (p > .82 && !e.done) { e.done = 1; say(cx - 10, by - 18, pick(['Phew.', 'Drown, stir, feel. Done.', 'Too easy.'])); }
        break;
      }
      case 'crewact': if (!e.yl) { e.yl = 1; say(cx + 8, oy - 6, { lightning: 'Whoa, close one! Go!', human: 'Is that a campfire?!', arson: 'Someone lit that on purpose!', spot: 'Spot fire! Move!' }[e.react] || pick(['On it!', 'Smoke ahead, crew!', 'Tools up!'])); } cardPlayCrew(e, p, now, ox, oy, cx, by, true); break;
      case 'crewmove': {   // a stationed crew marches tile by tile toward the nearest fire, carrying its camp
        const pts = (e.path || [e.from, [e.x, e.y]]).map(([x, y]) => [tileX(x), tileY(y)]), q = Math.min(1, p / .85), img = ART.person('#f2c230');
        const at = k => { const f = Math.max(0, Math.min(1, k)) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), r = f - i; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r]; };
        // dotted trail along the tiles they walked
        wx.strokeStyle = '#ffd23f'; wx.globalAlpha = .6; wx.setLineDash([2, 3]); wx.beginPath(); wx.moveTo(pts[0][0] + TW / 2, pts[0][1] + TH / 2 + 6);
        for (let k = 0; k <= 20; k++) { if (k / 20 > q) break; const [x, y] = at(k / 20); wx.lineTo(x + TW / 2, y + TH / 2 + 6); }
        wx.stroke(); wx.setLineDash([]); wx.globalAlpha = 1;
        for (let j = 0; j < 2; j++) {
          const [px, py] = at(q - j * .06), x = px + 22 + j * 8, y = py + TH - 3;
          wx.drawImage(img, Math.round(x), Math.round(y) - img.height + (q < 1 && Math.floor(now / 140 + j) % 2 ? -1 : 0)); P(wx, Math.round(x) + 2, Math.round(y) - 15, 5, 1, '#f4f4ee');
          P(wx, Math.round(x) + 8, Math.round(y) - 13, 1, 10, '#8a5a2e');
          if (j === 1) P(wx, Math.round(x) - 3, Math.round(y) - 11, 4, 5, '#d0641e');   // the folded tent on the back
          if (q < 1 && Math.floor(now / 90 + j) % 3 === 0) P(wx, Math.round(x) + 1, Math.round(y) - 1, 2, 1, '#c8b890');   // dust from boots
        }
        if (q >= 1) { const tent = ART.tent(); wx.drawImage(tent, Math.round(ox + 11 - tent.width / 2), by - tent.height); }   // camp pitched on arrival
        if (!e.sp) { e.sp = 1; say(tcx(e.from[0]) + 8, tileY(e.from[1]) - 6, e.dist <= 1 ? 'Fire ahead! Tools out!' : pick(['Moving up!', 'Marching to the smoke!', 'On our way, keep the escape route open!'])); }
        break;
      }
      case 'rankup': {   // a crew that survived another year gains experience
        if (!e.sp) { e.sp = 1; floats.push({ text: T(e.up === false ? 'Crew survived the year: marches 1 tile further' : e.r === 2 ? 'Crew is now Veteran!' : 'Crew is now Experienced!'), x: cx, y: oy - 20, col: '#ffd23f', life: 110 }); sfx('click'); }
        break;
      }
      case 'crewout': {   // a lookout's radio warning: the crew walks out to a safety zone
        const img = ART.person('#f2c230');
        for (let j = 0; j < 2; j++) { const x = ox - 14 + Math.min(1, p / .6) * (14 + j * 10); wx.drawImage(img, Math.round(x), by - img.height + (Math.floor(now / 140 + j) % 2 ? -1 : 0)); P(wx, Math.round(x) + 2, by - 15, 5, 1, '#f4f4ee'); }
        if (!e.sp) { e.sp = 1; floats.push({ text: 'Lookout warning: crew pulls back to safety', x: cx, y: oy - 18, col: '#8fd3ff', life: 110 }); }
        break;
      }
      case 'crewlost': {
        // deliberately quiet: the screen dims, the fire is the only light, a cairn appears. No jokes, no shake.
        const d = Math.min(1, p / .3);
        wx.globalAlpha = .7 * d * (p > .9 ? (1 - p) * 10 : 1); P(wx, 0, 0, WORLD_W, WORLD_H, '#05050a'); wx.globalAlpha = 1;
        for (let i = 0; i < 5; i++) { const h = 14 + ((i * 7) % 9), img = ART.flame(h, Math.floor(now / 140 + i) % 4); wx.globalAlpha = .85; wx.drawImage(img, Math.round(ox - 4 + i * 10 - img.width / 2), by - h); wx.globalAlpha = 1; }
        if (p > .45) { const x = ox + 6, y = oy + TH - 4; wx.globalAlpha = Math.min(1, (p - .45) / .2); P(wx, x, y - 2, 7, 2, '#7a7a74'); P(wx, x + 1, y - 4, 5, 2, '#9a9a92'); P(wx, x + 2, y - 6, 3, 2, '#b4b4ac'); P(wx, x + 3, y - 12, 1, 6, '#6a4426'); P(wx, x + 4, y - 12, 2, 2, '#f4f4ee'); wx.globalAlpha = 1; }
        if (p > .2 && !e.sp) { e.sp = 1; floats.push({ text: 'A ground crew was lost', x: cx, y: oy - 26, col: '#f4f4ee', life: 200, big: 1, slow: 1 }); }
        break;
      }
      case 'cardplay': cardPlay(e, p, now, ox, oy, cx, by); break;
      case 'boss': {
        wx.globalAlpha = .3 * Math.sin(p * Math.PI); P(wx, 0, 0, WORLD_W, WORLD_H, '#401010'); wx.globalAlpha = 1;
        if (!e.sp) { e.sp = 1; floats = floats.filter(f => !f.bossF); floats.push({ bossF: 1, text: T('BOSS WAVE') + ': ' + bossName(e.boss), x: camT.x, y: camT.y - 30, col: '#ff6b6b', life: 150, big: 2 }); shake = 6; }
        break;
      }
    }
    if (p >= 1) { if (e.x != null) veil.delete(e.x + ',' + e.y); nextEvent(); }
  }

  // ---------- card close-ups ----------
  function cardPlayCrew(e, p, now, ox, oy, cx, by, stationed) {
    const walk = stationed ? 1 : Math.min(1, p / .3);
    for (let j = 0; j < 2; j++) {
      const img = ART.person('#f2c230'), x = ox - 20 + walk * (16 + j * 10) + (stationed ? 0 : 0);
      wx.drawImage(img, Math.round(x), by - img.height + (walk < 1 && Math.floor(now / 120 + j) % 2 ? -1 : 0)); P(wx, Math.round(x) + 2, by - 15, 5, 1, e.hot ? '#e0322a' : '#f4f4ee');
      const sw = walk >= 1 ? Math.floor(now / 160 + j) % 2 : 0;
      P(wx, Math.round(x) + 8, by - 13 + sw * 2, 1, 10, '#8a5a2e'); P(wx, Math.round(x) + 7, by - 4 + sw * 2, 3, 2, '#b8bcc0');
      if (walk >= 1 && rnd() < .25) particles.push({ x: x + 9, y: by - 2, vx: .6 + rnd() * .6, vy: -1 - rnd(), life: 18, max: 18, kind: 'spark', c: '#86603a' });
    }
    if (e.f0) {   // the fire shrinks from its old strength to the new one
      const f = e.f0 + ((e.f1 ?? (e.f0 === 3 ? 2 : Math.max(0, e.f0 - 2))) - e.f0) * Math.min(1, Math.max(0, (p - .3) / .5));
      for (let i = 0; i < 3; i++) { const h = Math.round(f * (5 + i * 2)); if (h < 2) continue; const img = ART.flame(h, Math.floor(now / 100 + i) % 4); wx.drawImage(img, Math.round(cx + 4 + i * 5 - img.width / 2), by - h); }
    }
    if (p > .45 && !e.sp) { e.sp = 1; floats.push({ text: e.hot ? (e.f0 ? 'Hotshots cut a fireguard and stay on' : 'Hotshot crew stationed for good') : e.f0 ? (stationed ? 'Stationed crew attacks!' : 'Crew digs a fireguard') : 'Crew stationed for good', x: cx, y: oy - 16, col: '#ffd23f', life: 90 }); }
  }
  // the water bomber's run: comes in, skims the nearest lake to scoop, climbs, drops on the fire and leaves
  function drawPlane(x, y, dir, scoop) {
    const X = (a, w) => dir > 0 ? x + a : x - a - w;
    P(wx, X(0, 22), y, 22, 5, '#ffd23f'); P(wx, X(0, 22), y + 4, 22, 1, '#c99a20');   // fuselage, belly
    P(wx, X(9, 5), y - 1, 5, 2, '#f0c030'); P(wx, X(6, 12), y - 2, 12, 1, '#e8b422');  // high wing
    P(wx, X(-1, 3), y - 4, 3, 5, '#e8b422');                                            // tail fin
    P(wx, X(17, 3), y + 1, 3, 2, '#3a5a7a');                                            // cockpit
    P(wx, X(8, 1), y - 3, 1, 2, '#3a3a3a'); P(wx, X(14, 1), y - 3, 1, 2, '#3a3a3a');    // engines
    P(wx, X(3, 2), y + 1, 2, 1, '#b23a3a'); P(wx, X(12, 3), y + 2, 3, 1, '#b23a3a');    // red stripe
    if (scoop) for (let i = 0; i < 4; i++) P(wx, X(-2 - i * 3 - rnd() * 3, 2), y + 5 - rnd() * 4, 2, 1, rnd() < .5 ? '#ffffff' : '#bfe6ff');
  }
  function bomberRun(e, p, now) {
    if (!e.path) {   // plan the flight once
      const T = [tcx(e.x), tcy(e.y)], lakes = S.grid.filter(t => t.type === 'water');
      const L = lakes.length ? lakes.sort((a, b) => Math.hypot(tcx(a.x) - T[0], tcy(a.y) - T[1]) - Math.hypot(tcx(b.x) - T[0], tcy(b.y) - T[1]))[0] : null;
      const Lp = L ? [tcx(L.x), tcy(L.y)] : [T[0] - 160, T[1]];
      const dir = T[0] >= Lp[0] ? 1 : -1;
      e.path = { T, L: Lp, lake: !!L, dir, start: [Lp[0] - dir * 220, Lp[1] - 70], end: [T[0] + dir * 260, T[1] - 80] };
    }
    const { T, L, lake, dir, start, end } = e.path, lerp = (a, b, q) => a + (b - a) * q, ease = q => q * q * (3 - 2 * q);
    let x, y, alt, phase;
    if (p < .3) { const q = ease(p / .3); x = lerp(start[0], L[0] - dir * 24, q); y = lerp(start[1], L[1], q); alt = lerp(60, 2, q); phase = 'in'; }
    else if (p < .45) { const q = (p - .3) / .15; x = lerp(L[0] - dir * 24, L[0] + dir * 24, q); y = L[1]; alt = 2; phase = lake ? 'scoop' : 'in'; }
    else if (p < .78) { const q = ease((p - .45) / .33); x = lerp(L[0] + dir * 24, T[0] - dir * 12, q); y = lerp(L[1], T[1], q); alt = 2 + Math.sin(q * Math.PI) * 40 + q * 20; phase = 'cruise'; }
    else if (p < .88) { const q = (p - .78) / .1; x = lerp(T[0] - dir * 12, T[0] + dir * 20, q); y = T[1]; alt = 22; phase = 'drop'; }
    else { const q = (p - .88) / .12; x = lerp(T[0] + dir * 20, end[0], q); y = lerp(T[1], end[1], q); alt = 22 + q * 40; phase = 'out'; }
    // fires keep burning until the drop lands
    if (p < .84) e.area.forEach(([ax, ay], i) => { const f = (e.before || [])[i]; if (f > 0) for (let j = 0; j < 3; j++) { const h = Math.round(f * (4 + j * 2)); const img = ART.flame(h, Math.floor(now / 100 + j + i) % 4); wx.drawImage(img, Math.round(tileX(ax) + 8 + j * 10 - img.width / 2), tileY(ay) + TH - 3 - h); } });
    if (phase === 'scoop') { if (!e.sc) { e.sc = 1; sfx('splash'); floats.push({ text: 'Scooping water from the lake', x: L[0], y: L[1] - 30, col: '#8fe0ff', life: 110 }); } if (rnd() < .8) particles.push({ x: x - dir * 4, y: y + 2, vx: -dir * (.5 + rnd()), vy: -rnd() * 1.2, life: 22, max: 22, kind: 'water', s: 1 }); }
    if (phase === 'drop') { for (let i = 0; i < 10; i++) P(wx, x - dir * (rnd() * 20), y - alt + 6 + rnd() * (alt - 4), 1, 3, rnd() < .5 ? '#bfe6ff' : '#5fb0ff'); if (!e.dr) { e.dr = 1; sfx('splash'); floats.push({ text: 'Water drop!', x: T[0], y: T[1] - 40, col: '#8fe0ff', life: 100 }); } }
    if (p > .84 && !e.bu) { e.bu = 1; burst(e); for (const [ax, ay] of e.area) for (let i = 0; i < 4; i++) particles.push({ x: tileX(ax) + rnd() * TW, y: tileY(ay) + TH - 6, vx: (rnd() - .5) * .3, vy: -.4, life: 50, max: 50, kind: 'smoke', s: 3 }); }
    if (!e.snd) { e.snd = 1; sfx('plane'); }
    // shadow on the ground, then the aircraft
    wx.globalAlpha = .25; P(wx, x - (dir > 0 ? 0 : 22), y + 4, 22, 2, '#000'); wx.globalAlpha = 1;
    drawPlane(Math.round(x), Math.round(y - alt - 4), dir, phase === 'scoop');
    camT.x = x; camT.y = y - 20; camT.z = Math.max(user.z, 2);
  }

  // the helitack run: a helicopter with a bucket on a long line flies to the nearest lake, dips the bucket so it
  // visibly fills, carries it over the fire and opens it
  function drawHeli(x, y, dir, now) {
    const X = (a, w) => dir > 0 ? x + a : x - a - w;
    P(wx, X(4, 12), y, 12, 6, '#e0322a'); P(wx, X(12, 4), y + 1, 4, 3, '#bfe6ff');       // body, bubble window
    P(wx, X(-10, 14), y + 2, 14, 2, '#c0302a'); P(wx, X(-11, 2), y - 1, 2, 4, '#c0302a');   // tail boom and fin
    P(wx, X(5, 10), y + 7, 10, 1, '#3a3a3a');                                               // skids
    P(wx, X(9, 1), y - 2, 1, 2, '#3a3a3a');
    const r = Math.floor(now / 40) % 2; P(wx, X(r ? -4 : 2, r ? 26 : 14), y - 3, r ? 26 : 14, 1, '#d8d8d8');   // spinning rotor
    if (Math.floor(now / 60) % 2) P(wx, X(-12, 1), y - 2, 1, 5, '#d8d8d8');
  }
  function drawHeliBucket(x, y, fill, tip) {   // an orange collapsible bucket; fill 0..1 shows the water level
    x = Math.round(x); y = Math.round(y);
    P(wx, x - 4, y, 9, 7, '#f08a24'); P(wx, x - 4, y, 9, 1, '#c86a14'); P(wx, x - 3, y + 7, 7, 1, '#c86a14');
    const h = Math.round(fill * 5); if (h > 0 && !tip) P(wx, x - 3, y + 6 - h, 7, h, '#5fb0ff');
    if (h > 0 && !tip) P(wx, x - 3, y + 6 - h, 7, 1, '#bfe6ff');
  }
  function heliRun(e, p, now) {
    if (!e.path) {
      const T = [tcx(e.x), tcy(e.y)], lakes = S.grid.filter(t => t.type === 'water');
      const L = lakes.length ? lakes.sort((a, b) => Math.hypot(tcx(a.x) - T[0], tcy(a.y) - T[1]) - Math.hypot(tcx(b.x) - T[0], tcy(b.y) - T[1]))[0] : null;
      const Lp = L ? [tcx(L.x), tcy(L.y)] : [T[0] - 120, T[1]], dir = T[0] >= Lp[0] ? 1 : -1;
      e.path = { T, L: Lp, dir, start: [Lp[0] - dir * 160, Lp[1] - 80], end: [T[0] + dir * 200, T[1] - 90] };
    }
    const { T, L, dir, start, end } = e.path, lerp = (a, b, q) => a + (b - a) * q, ease = q => q * q * (3 - 2 * q);
    let x, y, alt, line = 26, fill = 0, tip = false;
    if (p < .22) { const q = ease(p / .22); x = lerp(start[0], L[0], q); y = lerp(start[1], L[1], q); alt = lerp(70, 40, q); }
    else if (p < .5) { const q = (p - .22) / .28; x = L[0] + Math.sin(now / 300) * 1.5; y = L[1]; alt = 40; line = 26 + Math.sin(Math.min(1, q * 1.4) * Math.PI) * 10; fill = Math.min(1, Math.max(0, (q - .25) / .45));
      if (q > .25 && q < .7 && rnd() < .6) particles.push({ x: x + (rnd() - .5) * 10, y: y - 2, vx: (rnd() - .5) * .8, vy: -rnd() * 1.2, life: 18, max: 18, kind: 'water', s: 1 });
      if (q > .3 && !e.sc) { e.sc = 1; sfx('splash'); floats.push({ text: 'Filling the bucket at the lake', x: L[0], y: L[1] - 40, col: '#8fe0ff', life: 110 }); } }
    else if (p < .78) { const q = ease((p - .5) / .28); x = lerp(L[0], T[0], q); y = lerp(L[1], T[1], q); alt = 40 + Math.sin(q * Math.PI) * 14; fill = 1;
      if (rnd() < .3) particles.push({ x: x, y: y - alt + line + 8, vx: 0, vy: .6, life: 14, max: 14, kind: 'water', s: 1 }); }
    else if (p < .9) { x = T[0]; y = T[1]; alt = 40; tip = true; fill = 1 - (p - .78) / .12;
      for (let i = 0; i < 8; i++) P(wx, x - 4 + rnd() * 9, y - alt + line + 8 + rnd() * (alt - line - 8), 1, 3, rnd() < .5 ? '#bfe6ff' : '#5fb0ff');
      if (!e.dr) { e.dr = 1; sfx('splash'); floats.push({ text: 'Bucket drop!', x: T[0], y: T[1] - 50, col: '#8fe0ff', life: 100 }); } }
    else { const q = ease((p - .9) / .1); x = lerp(T[0], end[0], q); y = lerp(T[1], end[1], q); alt = 40 + q * 30; }
    if (p < .86 && e.f0) for (let j = 0; j < 3; j++) { const h = Math.round(e.f0 * (4 + j * 2)), img = ART.flame(h, Math.floor(now / 100 + j) % 4); wx.drawImage(img, Math.round(T[0] - 10 + j * 8 - img.width / 2), T[1] + TH / 2 - 3 - h); }
    if (p > .86 && !e.bu) { e.bu = 1; for (let i = 0; i < 5; i++) particles.push({ x: T[0] - 10 + rnd() * 20, y: T[1] + 6, vx: (rnd() - .5) * .3, vy: -.4, life: 50, max: 50, kind: 'smoke', s: 3 }); }
    if (!e.snd) { e.snd = 1; sfx('plane'); }
    const hy = Math.round(y - alt);
    wx.globalAlpha = .25; P(wx, Math.round(x) - 8, Math.round(y) + 4, 16, 2, '#000'); wx.globalAlpha = 1;
    P(wx, Math.round(x), hy + 8, 1, Math.round(line), '#3a3a3a');   // the long line
    drawHeliBucket(x, hy + 8 + line, fill, tip);
    drawHeli(Math.round(x) - (dir > 0 ? 8 : -8) * 0 - 8, hy, dir, now);
    camT.x = x; camT.y = y - 24; camT.z = Math.max(user.z, 2.2);
  }
  function cardPlay(e, p, now, ox, oy, cx, by) {
    if (e.k === 'bomber') { bomberRun(e, p, now); return; }
    if (e.k === 'heli') { heliRun(e, p, now); return; }
    p = Math.max(0, Math.min(1, (p - .12) / .7));   // start once the camera has arrived, hold the end so it can be seen
    if (p > .5 && !e.bu) { e.bu = 1; burst(e); }
    const k = e.k, say = (text, col = '#f4f4ee') => { if (p > .35 && !e.sp) { e.sp = 1; floats.push({ text, x: cx, y: oy - 18, col, life: 90 }); } };
    const area = (e.area || []).map(([x, y]) => [tileX(x), tileY(y)]);
    switch (k) {
      case 'crew': cardPlayCrew(e, p, now, ox, oy, cx, by, false); if (p > .95) veil.delete(e.x + ',' + e.y); break;
      case 'patrol': {
        const g = Math.min(1, p / .6);   // the 3x3 beat is paced out, then the ranger takes up the walk
        wx.strokeStyle = '#7fe08a'; wx.setLineDash([2, 3]); const L = TW * 3, H3 = TH * 3, x0 = tileX(e.x - 1), y0 = tileY(e.y - 1);
        wx.beginPath(); const per = 2 * (L + H3) * g; let left = per; const seg = [[L, 0], [0, H3], [-L, 0], [0, -H3]]; let px = x0 + .5, py = y0 + .5; wx.moveTo(px, py);
        for (const [dx, dy] of seg) { const len = Math.abs(dx + dy), u = Math.min(1, left / len); px += dx * u; py += dy * u; wx.lineTo(px, py); left -= len; if (left <= 0) break; }
        wx.stroke(); wx.setLineDash([]);
        drawRanger(x0 + (px - x0) , py + 6, now, false);
        say('Patrol on duty for good', '#7fe08a'); break;
      }
      case 'bomber': {
        if (p > .35 && p < .75) for (const [ax, ay] of area) for (let i = 0; i < 6; i++) P(wx, ax + rnd() * TW, ay - 20 + rnd() * (TH + 16), 1, 4, rnd() < .5 ? '#bfe6ff' : '#5fb0ff');
        say('Water drop!', '#8fe0ff'); break;
      }
      case 'retard': {
        if (p > .3 && p < .7) for (const [ax, ay] of area) for (let i = 0; i < 6; i++) P(wx, ax + rnd() * TW, ay - 20 + rnd() * (TH + 16), 1, 4, rnd() < .5 ? '#e05a5a' : '#b23a3a');
        say('Retardant line', '#ff8a8a'); break;
      }
      case 'rx': case 'burnout': {
        // a crew member with a drip torch walks across, leaving a low line of flame on the forest floor
        const wxp = ox - 8 + p * (TW + 16), img = ART.person('#f2c230', true);
        wx.drawImage(img, Math.round(wxp), by - img.height);
        for (let x = ox; x < Math.min(ox + TW, wxp); x += 4) { const h = 3 + ((x + Math.floor(now / 100)) % 3); const f = ART.flame(h, Math.floor(now / 110 + x) % 4); wx.drawImage(f, Math.round(x), by - h); }
        say(k === 'rx' ? 'Burning the forest floor' : 'Burnout lit', '#ffb040'); break;
      }
      case 'brk': {
        // a small bulldozer pushes through, leaving bare soil
        for (const [ax, ay] of area) { const q = Math.min(1, p * 1.3), dx = ax - 6 + q * (TW + 4), dy = ay + TH - 10;
          P(wx, ax, dy + 3, Math.max(0, dx - ax), 5, '#8a6a3f');
          P(wx, dx, dy, 12, 6, '#e8b422'); P(wx, dx + 2, dy - 4, 5, 4, '#c89a1a'); P(wx, dx + 3, dy - 3, 3, 2, '#bfe6ff'); P(wx, dx, dy + 6, 12, 2, '#2a2a2a'); P(wx, dx + 12, dy - 1, 2, 9, '#8a8a8a'); }
        say('Fuel break cut', '#e8c070'); break;
      }
      case 'look': case 'superlook': {
        const rr = (k === 'look' ? 2 : 4) * Math.min(1, p / .7);
        wx.strokeStyle = '#8fd3ff'; wx.globalAlpha = 1 - p * .6; wx.beginPath(); wx.ellipse(cx, by - 4, (rr + .5) * TW, (rr + .5) * TH, 0, 0, Math.PI * 2); wx.stroke(); wx.globalAlpha = 1;
        if (Math.floor(now / 200) % 2) P(wx, cx - 1, by - 36, 3, 2, '#ffe08a');   // the lookout's binocular glint
        say(k === 'look' ? 'Lookout staffed' : 'Super lookout: eyes everywhere', '#8fd3ff'); break;
      }
      case 'sprink': {
        for (const [ax, ay] of area) for (let i = 0; i < 3; i++) { const a = now / 200 + i * 2.1; for (let j = 0; j < 8; j++) P(wx, ax + TW / 2 + Math.cos(a) * j * 2, ay + TH / 2 - 8 + j * .4 - Math.sin(j / 8 * Math.PI) * 5, 1, 1, '#bfe6ff'); }
        say('Sprinklers on', '#8fe0ff'); break;
      }
      case 'aspen': {
        const g = Math.min(1, p / .7); for (let i = 0; i < 6; i++) { const x = ox + 5 + i * 5, h = Math.round(g * (3 + (i % 3) * 2)); P(wx, x, by - h, 1, h, '#5a8a3a'); if (h > 2) { P(wx, x - 1, by - h, 3, 2, '#8fd06a'); } }
        say('Aspen planted', '#a8e07a'); break;
      }
      case 'peat': {
        const g = Math.min(1, p / .6); for (const [ax, ay] of area) { wx.globalAlpha = .55 * g; P(wx, ax + 4, ay + 6, TW - 8, TH - 10, '#3d82bf'); wx.globalAlpha = 1; }
        say('Peat rewetted', '#8fc8ff'); break;
      }
      case 'edu': {
        // a ranger talks to a few kids next to the fire danger sign
        P(wx, cx - 14, by - 16, 1, 16, '#6a4426'); P(wx, cx - 20, by - 22, 13, 8, '#efe4c8'); ['#3fae4a', '#f2c230', '#f08a24', '#e0322a'].forEach((c, i) => P(wx, cx - 19 + i * 3, by - 20, 3, 3, c)); P(wx, cx - 14 + Math.floor(now / 400) % 3, by - 18, 1, 3, '#222');
        drawRanger(cx - 2, by, now, false, false);
        ['#e05a8a', '#3b7fc4', '#f2c230'].forEach((c, i) => { const img = ART.person(c); wx.drawImage(img, 0, 0, img.width, 11, cx + 6 + i * 6, by - 11 + (Math.floor(now / 250 + i) % 2 ? -1 : 0), img.width, 11); });
        if (Math.floor(now / 300) % 2) { P(wx, cx - 4, by - 24, 7, 5, '#ffffff'); P(wx, cx - 1, by - 23, 1, 2, '#222'); P(wx, cx - 1, by - 20, 1, 1, '#222'); }
        say('Fire-safety talk', '#ffd23f'); break;
      }
      case 'smart': {
        for (const [ax, ay] of area) { if (Math.floor(now / 150 + ax) % 3 === 0) P(wx, ax + 6 + rnd() * (TW - 12), ay + rnd() * TH, 1, 1, '#fff6a0'); }
        drawRanger(cx + 14, by, now, true, false); P(wx, cx + 18, by - 12, 1, 12, '#8a5a2e'); P(wx, cx + 16, by - 1, 5, 1, '#8a8a8a');   // raking needles off the roof line
        say('FireSmart homes', '#ffd23f'); break;
      }
      case 'evac': {
        for (let i = 0; i < 3; i++) { const x = cx - 10 + ((p * 70 + i * 16) % 60) - 10; P(wx, x, by - 5 - i * 3, 8, 3, ['#c0563a', '#3b7fc4', '#e8e4d8'][i]); P(wx, x + 2, by - 7 - i * 3, 4, 2, '#bfe6ff'); P(wx, x + 1, by - 2 - i * 3, 2, 1, '#222'); P(wx, x + 5, by - 2 - i * 3, 2, 1, '#222'); }
        say('Evacuation plan ready', '#ffd23f'); break;
      }
      case 'radio': {
        const t = tileAt(tcx(e.x), tcy(e.y)) || S.grid.find(o => o.x === e.x && o.y === e.y);
        if (t) drawMast(t, now, Math.min(1, p / .5));
        if (p > .5) { drawRanger(cx - 16, by, now, false, false); drawWalkie(cx - 11, by - 8, now, 1); }
        if (p > .62 && !e.rc) { e.rc = 1; sayBubble(cx - 16, by - 20, 'Radio check: all crews, do you copy?'); }
        if (p > .82 && !e.rc2) { e.rc2 = 1; sayBubble(cx + 34, by - 62, 'Loud and clear!'); }
        say('Radio network online', '#8fe0ff'); break;
      }
      case 'hotshot': e.hot = 1; cardPlayCrew(e, p, now, ox, oy, cx, by, false); if (p > .95) veil.delete(e.x + ',' + e.y); break;
      case 'handline': {
        // one firefighter scrapes a line of bare soil with a Pulaski toward the fire, which shrinks to nothing
        const q = Math.min(1, p / .7), x = Math.round(ox - 6 + q * (TW - 4)), img = ART.person('#f2c230'), sw = Math.floor(now / 140) % 2;
        P(wx, ox - 6, by - 1, Math.max(0, x - ox + 8), 2, '#6a4a2a');
        wx.drawImage(img, x, by - img.height); P(wx, x + 2, by - 15, 5, 1, '#f4f4ee'); P(wx, x + 8, by - 12 + sw * 2, 1, 9, '#8a5a2e'); P(wx, x + 6, by - 4 + sw * 2, 4, 1, '#b8bcc0');
        if (sw && rnd() < .5) particles.push({ x: x + 9, y: by - 2, vx: -.5 - rnd() * .5, vy: -1 - rnd(), life: 16, max: 16, kind: 'spark', c: '#86603a' });
        if (e.f0) { const f = e.f0 - Math.min(1, Math.max(0, (p - .4) / .4)); for (let i = 0; i < 2; i++) { const h = Math.round(f * (5 + i * 2)); if (h < 2) continue; const im = ART.flame(h, Math.floor(now / 100 + i) % 4); wx.drawImage(im, Math.round(cx + 10 + i * 5 - im.width / 2), by - h); } }
        say('Hand line scraped to mineral soil', '#e8c070'); break;
      }
      case 'drone': {
        // a quadcopter crosses the tile dropping small ignition spheres; each one starts a low, gentle flame
        const x = ox - 10 + p * (TW + 20), y = oy - 22 + Math.sin(now / 200) * 2, spin = Math.floor(now / 60) % 2;
        P(wx, x - 5, y, 11, 3, '#3a3a3a'); P(wx, x - 1, y + 3, 3, 2, '#e03a2a');
        P(wx, x - 8 + spin, y - 1, 5, 1, '#c8c8c8'); P(wx, x + 4 - spin, y - 1, 5, 1, '#c8c8c8');
        if (!e.drops) e.drops = [];
        if (p > .1 && p < .85 && (!e.lastDrop || now - e.lastDrop > 260)) { e.lastDrop = now; e.drops.push({ x: Math.round(x), y: y + 5, t: now }); }
        for (const d of e.drops) { const g = Math.min(1, (now - d.t) / 300), yy = d.y + g * (by - d.y - 2); if (g < 1) P(wx, d.x, Math.round(yy), 2, 2, '#ffffff'); else if (d.x >= ox && d.x < ox + TW) { const h = 3 + (d.x + Math.floor(now / 110)) % 3, f = ART.flame(h, Math.floor(now / 110 + d.x) % 4); wx.drawImage(f, d.x, by - h); } }
        say('Drone lights the forest floor', '#ffb040'); break;
      }
      case 'heli': heliRun(e, p, now); break;
      case 'scoop2': case 'shuttle': {
        // the water bomber comes round again, skimming the lake to refill
        const dir = 1, x = ox - 80 + p * 200, alt = 16 + Math.abs(p - .5) * 60;
        wx.globalAlpha = .25; P(wx, x, by + 2, 22, 2, '#000'); wx.globalAlpha = 1;
        drawPlane(Math.round(x), Math.round(by - alt), dir, p > .35 && p < .65);
        if (k === 'scoop2' && e.f0 && p > .6) { for (let i = 0; i < 8; i++) P(wx, cx - 8 + rnd() * 16, by - 30 + rnd() * 28, 1, 3, rnd() < .5 ? '#bfe6ff' : '#5fb0ff'); }
        say(k === 'scoop2' ? 'Second scoop and drop' : 'Scooper shuttle: planes keep cycling', '#8fe0ff'); break;
      }
      case 'birddog': case 'airboss': {
        // a small spotter plane circles high above, talking the air tankers in
        const a = now / 700, rx = 34, ry = 12, x = cx + Math.cos(a) * rx, y = oy - 40 + Math.sin(a) * ry, dir = -Math.sin(a) > 0 ? 1 : -1;
        const X = (o, w) => dir > 0 ? x + o : x - o - w;
        P(wx, X(0, 12), y, 12, 3, k === 'airboss' ? '#e8e4d8' : '#ff8a2a'); P(wx, X(4, 4), y - 2, 4, 1, '#c8c8c8'); P(wx, X(-1, 2), y - 2, 2, 3, '#c8c8c8'); P(wx, X(9, 2), y, 2, 1, '#3a5a7a');
        if (Math.floor(now / 400) % 2) for (let i = 1; i <= 3; i++) P(wx, X(14 + i * 2, 1), y - i, 1, i * 2, '#8fe0ff');
        say(k === 'birddog' ? 'Bird dog leads the air tankers in' : 'Air attack officer directs the aircraft', '#8fe0ff'); break;
      }
      case 'sat': {
        // a satellite crosses the sky; its scan beam sweeps the ground and hotspots light up as red pixels
        const sx = ox - 60 + p * (TW + 120), sy = oy - 70;
        P(wx, sx - 2, sy - 2, 5, 5, '#d8d8d0'); P(wx, sx - 11, sy - 1, 8, 3, '#3a6ab0'); P(wx, sx + 4, sy - 1, 8, 3, '#3a6ab0'); P(wx, sx, sy + 3, 1, 2, '#888');
        wx.globalAlpha = .18; wx.fillStyle = '#ff5a3a'; wx.beginPath(); wx.moveTo(sx, sy + 4); wx.lineTo(sx - 18, by); wx.lineTo(sx + 18, by); wx.closePath(); wx.fill(); wx.globalAlpha = 1;
        if (!e.hs) { e.hs = []; for (const t of S.grid) if (t.fire > 0 && Math.abs(t.x - e.x) <= 3 && Math.abs(t.y - e.y) <= 2) e.hs.push([tcx(t.x), tcy(t.y)]); if (!e.hs.length) e.hs.push([cx, by - 6]); }
        for (const [hx, hy] of e.hs) if (sx > hx - 18) { const on = Math.floor(now / 250) % 2; P(wx, hx - 2, hy - 2, 4, 4, on ? '#ff2a1a' : '#ffd23f'); wx.strokeStyle = '#ff5a3a'; wx.globalAlpha = .7; wx.strokeRect(hx - 5.5, hy - 5.5, 11, 11); wx.globalAlpha = 1; }
        say('Satellite spots the hotspots', '#ff8a6a'); break;
      }
      case 'aid': case 'volunteer': {
        // a truck drives in with firefighters from elsewhere (mutual aid) or local volunteers in red
        const q = Math.min(1, p / .55), x = Math.round(ox - 70 + q * 70), col = k === 'aid' ? '#c8c8c0' : '#c0302a';
        P(wx, x, by - 9, 22, 7, col); P(wx, x + 16, by - 13, 6, 5, col); P(wx, x + 17, by - 12, 4, 2, '#bfe6ff'); P(wx, x + 2, by - 2, 4, 2, '#222'); P(wx, x + 15, by - 2, 4, 2, '#222');
        if (k === 'volunteer') P(wx, x + 3, by - 11, 10, 2, '#e8e4d8'); else P(wx, x + 2, by - 7, 12, 2, '#3b7fc4');
        if (Math.floor(now / 250) % 2) P(wx, x + 18, by - 15, 2, 2, k === 'aid' ? '#ffd23f' : '#ff3a2a');
        if (q >= 1) for (let j = 0; j < 3; j++) { const img = ART.person(k === 'aid' ? '#f2c230' : '#c0302a'), px = x + 24 + Math.min(1, (p - .55) / .3) * (6 + j * 7); wx.drawImage(img, Math.round(px), by - img.height + (Math.floor(now / 140 + j) % 2 ? -1 : 0)); }
        say(k === 'aid' ? 'Mutual aid crews arrive from other regions' : 'Volunteer firefighters turn out', '#ffd23f'); break;
      }
      case 'brief': {
        // emergency money comes in: coins drop into a pile, a ranger with a clipboard signs off
        drawRanger(cx - 12, by, now, false, false); P(wx, cx - 8, by - 10, 4, 5, '#efe4c8');
        const n = Math.floor(Math.min(1, p / .6) * 6);
        for (let i = 0; i < 6; i++) { const lx = cx + 2 + (i % 3) * 5, ly = by - 3 - Math.floor(i / 3) * 3; if (i < n) { P(wx, lx, ly, 4, 2, '#ffd23f'); P(wx, lx, ly + 2, 4, 1, '#c99a20'); } else if (i === n) { const fy = by - 30 + ((now / 4) % 26); P(wx, lx, Math.round(Math.min(fy, ly)), 4, 2, '#ffd23f'); } }
        say('Emergency funding approved', '#ffd23f'); break;
      }
      case 'fuelmap': {
        // a ranger lays out a survey plot with a tape and stakes to measure the fuel on the ground
        const q = Math.min(1, p / .6); P(wx, ox + 4, by - 2, Math.round((TW - 8) * q), 1, '#ffd23f');
        for (let i = 0; i < 3; i++) if (q > i / 3) { P(wx, ox + 4 + i * 15, by - 7, 1, 6, '#8a5a2e'); P(wx, ox + 3 + i * 15, by - 8, 3, 2, '#ff5a8a'); }
        drawRanger(ox + 4 + (TW - 8) * q, by, now, false, false); P(wx, Math.round(ox + 8 + (TW - 8) * q), by - 10, 4, 5, '#efe4c8');
        say('Fuel survey plot measured', '#e8c070'); break;
      }
      case 'dispatch': {
        // a dispatcher with a headset at a radio console, lights blinking as orders go out
        P(wx, cx - 14, by - 8, 28, 8, '#6a4426'); P(wx, cx - 12, by - 16, 12, 8, '#2a2a2a'); P(wx, cx - 11, by - 15, 10, 6, Math.floor(now / 300) % 2 ? '#3fae4a' : '#2a6a34');
        for (let i = 0; i < 4; i++) P(wx, cx + 2 + i * 3, by - 11, 2, 2, Math.floor(now / 180 + i) % 3 ? '#ff5a3a' : '#5fff7a');
        const img = ART.person('#3b7fc4'); wx.drawImage(img, cx + 14, by - img.height); P(wx, cx + 14, by - 15, 1, 3, '#222'); P(wx, cx + 14, by - 15, 7, 1, '#222');
        if (Math.floor(now / 700) % 3 === 0) for (let i = 1; i <= 3; i++) P(wx, cx + 23 + i * 2, by - 14 - i, 1, i * 2, '#8fe0ff');
        say('Dispatch reassigns everyone', '#8fe0ff'); break;
      }
      case 'shelter': {
        // a community hall turns into a clean-air shelter: doors open, the air filter fan spins, people walk in
        P(wx, cx - 14, by - 18, 28, 18, '#b89a6a'); P(wx, cx - 16, by - 21, 32, 4, '#6a4a3a'); P(wx, cx - 3, by - 10, 6, 10, '#2a2a2a');
        P(wx, cx + 5, by - 15, 7, 7, '#e8e4d8'); const a = Math.floor(now / 80) % 2; P(wx, cx + 8, by - 15 + a * 3, 1, 4 - a * 3, '#3a3a3a'); P(wx, cx + 5 + a * 3, by - 12, 4 - a * 3 + 3, 1, '#3a3a3a');
        P(wx, cx - 12, by - 16, 6, 4, '#5fb0ff');
        for (let j = 0; j < 3; j++) { const q = Math.min(1, Math.max(0, (p - j * .15) / .5)); if (q >= 1) continue; const img = ART.person(['#e05a8a', '#3b7fc4', '#8a6aa0'][j]); wx.drawImage(img, Math.round(cx - 40 + q * 38), by - img.height); }
        say('Clean-air shelter open', '#8fe0ff'); break;
      }
      case 'camp': {
        // a fire camp springs up: tents, a flag, smoke from the cook stove
        for (let i = 0; i < 3; i++) { const g = Math.min(1, Math.max(0, (p - i * .15) / .3)); if (!g) continue; const tx = ox + 2 + i * 12, h = Math.round(7 * g); for (let r = 0; r < h; r++) P(wx, tx + 5 - Math.round(r * .7), by - r - 1, 1 + Math.round(r * 1.4), 1, i === 1 ? '#3b7fc4' : '#f08a24'); }
        P(wx, ox + TW - 2, by - 18, 1, 18, '#8a8a8a'); P(wx, ox + TW - 1, by - 18, 6, 4, Math.floor(now / 300) % 2 ? '#e0322a' : '#c0302a');
        if (rnd() < .2) particles.push({ x: ox + 20, y: by - 3, vx: .1, vy: -.4, life: 40, max: 40, kind: 'smoke', s: 2 });
        say('Fire camp set up', '#ffd23f'); break;
      }
      case 'night': {
        // dusk falls over the map, headlamps come on and the crew moves out
        wx.globalAlpha = .5 * Math.min(1, p / .3); P(wx, 0, 0, WORLD_W, WORLD_H, '#0a1030'); wx.globalAlpha = 1;
        for (const [j, a, w] of [[0, 3, 4], [1, 1, 4], [2, 0, 4], [3, 0, 3], [4, 0, 3], [5, 0, 3], [6, 0, 4], [7, 1, 5], [8, 3, 5]]) P(wx, cx + 14 + a, by - 58 + j, w, 1, '#f4f0d0');   // crescent moon
        for (let j = 0; j < 3; j++) { const x = Math.round(ox - 14 + p * 30 + j * 11), img = ART.person('#f2c230'); wx.drawImage(img, x, by - img.height + (Math.floor(now / 140 + j) % 2 ? -1 : 0)); wx.globalAlpha = .35; for (let i = 0; i < 9; i++) P(wx, x + 7 + i, by - 14 - i * .4, 1, 2 + i * .8, '#fff2b0'); wx.globalAlpha = 1; P(wx, x + 5, by - 15, 2, 1, '#ffffff'); }
        say('Night shift: moving out!', '#fff2b0'); break;
      }
      case 'coord': {
        // arrows close in on every fire that gets cut, one after another
        for (let i = 0; i < area.length; i++) { const [ax, ay] = area[i], q = Math.min(1, Math.max(0, (p - i * .08) / .5)), d = Math.round((1 - q) * 26) + 4, mx = ax + TW / 2, my = ay + TH / 2;
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { P(wx, mx + dx * d - 2, my + dy * d - 2, 4, 4, '#8fd3ff'); P(wx, mx + dx * (d + 5) - 1, my + dy * (d + 5) - 1, 2, 2, '#ffffff'); }
          if (q > .8 && rnd() < .4) particles.push({ x: mx + (rnd() - .5) * 20, y: my, vx: 0, vy: -.5, life: 26, max: 26, kind: 'smoke', s: 2 }); }
        say(area.length ? 'All together: now!' : 'Nothing to attack yet', '#8fd3ff'); break;
      }
      case 'monitor': {
        // a ranger watches from a distance with binoculars and takes notes
        drawRanger(cx - 24, by, now, false, false); P(wx, cx - 18, by - 14, 4, 2, '#2a2a2a');
        wx.strokeStyle = '#ffd23f'; wx.setLineDash([2, 3]); wx.beginPath(); wx.moveTo(cx - 14, by - 13); wx.lineTo(cx - 14 + 16 * Math.min(1, p * 2), by - 10); wx.stroke(); wx.setLineDash([]);
        say('Watching this one burn', '#ffd23f'); break;
      }
      case 'workday': {
        // neighbours rake needles and carry brush away from the cabins
        for (const [ax, ay] of area.length ? area : [[ox, oy]]) for (let j = 0; j < 2; j++) { const x = Math.round(ax + 4 + j * 20 + Math.sin(now / 500 + j) * 3), y = ay + TH - 1, img = ART.person(['#e05a8a', '#3b7fc4'][j]); wx.drawImage(img, x, y - img.height); const sw = Math.floor(now / 200 + j) % 2; P(wx, x + 8, y - 11 + sw, 1, 10, '#8a5a2e'); P(wx, x + 6, y - 2 + sw, 5, 1, '#c8a060'); if (rnd() < .15) particles.push({ x: x + 8, y: y - 2, vx: .5, vy: -.7, life: 18, max: 18, kind: 'spark', c: '#8a9a4a' }); }
        say(area.length ? 'Many hands clear the brush' : 'No community is ready yet', '#8fd06a'); break;
      }
      case 'foam': {
        // a test drop: the plane flies over and lays a white curtain of foam behind it
        const y = by - 52, x = Math.round(cx - 90 + p * 180);
        for (let i = 0; i < 90; i++) { const back = rnd() * Math.min(70, p * 180), fall = Math.min(34, back * .6) * rnd(); P(wx, x - back, y + 6 + fall, rnd() < .4 ? 2 : 1, 1, rnd() < .6 ? '#ffffff' : '#cfe2ec'); }
        drawPlane(x, y, 1, false);
        say('Foam loaded', '#d8f0ff'); break;
      }
      case 'burnboss': {
        drawRanger(cx - 16, by, now, false, false); P(wx, cx - 2, by - 18, 12, 14, '#efe4c8'); P(wx, cx - 2, by - 18, 12, 2, '#6a4426');
        for (let i = 0; i < Math.floor(Math.min(1, p / .6) * 4); i++) { P(wx, cx, by - 14 + i * 3, 2, 2, '#3fae4a'); P(wx, cx + 3, by - 14 + i * 3, 6, 1, '#6a6a6a'); }
        for (let i = 0; i < 3; i++) { const f = ART.flame(4, Math.floor(now / 110 + i) % 4); wx.drawImage(f, cx + 13 + i * 4, by - 4); }
        say('Burn plan approved', '#ffb040'); break;
      }
      case 'mosaic': case 'model': case 'ics': case 'eplan': {
        // planning cards: people around a planning table, with the plan drawn on a board behind them
        P(wx, cx - 16, by - 26, 32, 18, '#efe4c8'); P(wx, cx - 16, by - 26, 32, 1, '#6a4426'); P(wx, cx - 12, by - 8, 1, 8, '#6a4426'); P(wx, cx + 11, by - 8, 1, 8, '#6a4426');
        const g = Math.min(1, p / .6), bx = cx - 14, bt = by - 24;
        if (k === 'mosaic') { const cols = ['#3d6b35', '#8fd06a', '#c89a4a', '#5a8a3a']; for (let i = 0; i < Math.floor(g * 12); i++) P(wx, bx + (i % 4) * 7, bt + Math.floor(i / 4) * 5, 6, 4, cols[(i * 3 + Math.floor(i / 4)) % 4]); }
        if (k === 'model') { for (let i = 0; i < Math.floor(g * 26); i++) P(wx, bx + i, bt + 12 - Math.round(Math.sin(i / 4) * 4 + i / 5), 1, 1, '#e0322a'); P(wx, bx, bt + 14, 27, 1, '#3a3a3a'); }
        if (k === 'ics') { P(wx, bx + 11, bt + 1, 6, 3, '#3b7fc4'); for (let i = 0; i < Math.min(3, Math.floor(g * 4)); i++) { P(wx, bx + 2 + i * 9, bt + 9, 6, 3, '#f2c230'); P(wx, bx + 5 + i * 9, bt + 5, 1, 4, '#3a3a3a'); } P(wx, bx + 5, bt + 5, 19, 1, '#3a3a3a'); }
        if (k === 'eplan') { for (let i = 0; i < Math.floor(g * 5); i++) { P(wx, bx + 2 + i * 5, bt + 8, 4, 1, '#3fae4a'); P(wx, bx + 5 + i * 5, bt + 7, 1, 3, '#3fae4a'); } P(wx, bx + 26, bt + 5, 3, 6, '#e0322a'); }
        drawRanger(cx - 20, by, now, false, false); const img = ART.person('#3b7fc4'); wx.drawImage(img, cx + 17, by - img.height + (Math.floor(now / 400) % 2 ? -1 : 0));
        say({ mosaic: 'Mosaic plan: burn patches of different ages', model: 'Forecast model running', ics: 'Incident command set up', eplan: 'Emergency plan drawn up' }[k], '#ffd23f'); break;
      }
      default: say(CARDS[k] ? CARDS[k].name : '');
    }
  }

  // ---------- scale bar (1 tile = 1 km) ----------
  function scaleBar(s, dpr, I) {
    const pxKm = TW * s / dpr, opts = [1, 2, 5, 10, 20];
    let km = opts.find(k => k * pxKm >= 60) || 20;
    if (km * pxKm > 170 && km > 1) km = opts[Math.max(0, opts.indexOf(km) - 1)];
    const w = Math.round(km * pxKm * dpr), x0 = Math.round((16 + I.l) * dpr), y0 = view.height - Math.round((18 + I.b) * dpr), h = Math.round(6 * dpr);
    vx.fillStyle = '#0a120ecc'; vx.fillRect(x0 - 8 * dpr, y0 - 24 * dpr, w + 16 * dpr, 36 * dpr);
    vx.fillStyle = '#f4f4ee'; vx.fillRect(x0, y0, w, h);
    vx.fillStyle = '#1d2a22'; vx.fillRect(x0 + Math.round(w / 2), y0 + dpr, Math.round(w / 2) - dpr, h - 2 * dpr);
    vx.fillStyle = '#f4f4ee'; vx.fillRect(x0, y0 - 3 * dpr, 2 * dpr, h + 3 * dpr); vx.fillRect(x0 + w - 2 * dpr, y0 - 3 * dpr, 2 * dpr, h + 3 * dpr);
    vx.font = `${Math.round(20 * dpr)}px ${FONT}`; vx.textAlign = 'left'; vx.textBaseline = 'alphabetic';
    vx.fillText(`${km} km`, x0, y0 - 7 * dpr);
  }

  // ---------- frame ----------
  let ui = {}, lastT = 0, fcVer = -1, fcCache = [];
  function frame(now) {
    if (!S) return;
    ensureSize();
    const dt = Math.min(50, now - (lastT || now)); lastT = now;
    if (keys.size) {
      const sp = dt * .9 / Math.max(1, cam.z);
      let dx = 0, dy = 0;
      if (keys.has('l')) dx -= sp; if (keys.has('r')) dx += sp; if (keys.has('u')) dy -= sp; if (keys.has('d')) dy += sp;
      user.x += dx; user.y += dy; if (!busy()) { camT.x = cam.x = user.x; camT.y = cam.y = user.y; }
    }
    if (terrainVer !== S.ver || terrainKey !== seasonKey()) drawTerrain();
    drawBackdrop(now);
    wx.drawImage(terrain, 0, 0);
    drawWater(now);
    drawFires(now);
    if (!S.winter) for (const m of S.markers) drawMarker(m, now);
    if (!S.winter) for (const t of S.grid) {
      if (t.patrol && !(cur && cur.type === 'douse' && cur.from && cur.from[0] === t.x && cur.from[1] === t.y) && !(cur && cur.type === 'cardplay' && cur.k === 'patrol' && cur.x === t.x && cur.y === t.y)) {
        // ground patrol: a ranger in green walks a loop around its 3x3 beat, bucket in hand
        wx.globalAlpha = .45; wx.strokeStyle = '#7fe08a'; wx.setLineDash([2, 3]); const pr = patrolR(t); wx.strokeRect(tileX(t.x - pr) + .5, tileY(t.y - pr) + .5, TW * (pr * 2 + 1) - 1, TH * (pr * 2 + 1) - 1); wx.setLineDash([]); wx.globalAlpha = 1;
        const a = now / 2600 + t.seed, px = tcx(t.x) + Math.cos(a) * TW * .95 * patrolR(t), py = tcy(t.y) + Math.sin(a) * TH * .8 * patrolR(t) + 6;
        drawRanger(px, py, now, Math.sin(a) > 0);
      }
      if (t.crew && !(cur && (cur.type === 'crewact' || cur.type === 'cardplay' || cur.type === 'crewout' || cur.type === 'crewmove') && cur.x === t.x && cur.y === t.y) && !queue.some(q => q.type === 'crewmove' && q.x === t.x && q.y === t.y)) {
        drawCrew(t, now);
        if (crewInDanger(t)) {   // LCES warning: crown fire close to a crew
          wx.strokeStyle = Math.floor(now / 250) % 2 ? '#ff4040' : '#ffb0b0'; wx.lineWidth = 1;
          wx.strokeRect(tileX(t.x) + .5, tileY(t.y) + .5, TW - 1, TH - 1); wx.strokeRect(tileX(t.x) + 1.5, tileY(t.y) + 1.5, TW - 3, TH - 3);
          P(wx, tileX(t.x) + TW - 7, tileY(t.y) + 2, 5, 9, '#c02020'); P(wx, tileX(t.x) + TW - 5, tileY(t.y) + 3, 1, 4, '#ffffff'); P(wx, tileX(t.x) + TW - 5, tileY(t.y) + 9, 1, 1, '#ffffff');
        }
      }
    }
    for (const t of S.grid) if (t.memorial) {   // a small stone cairn with a white ribbon where a crew was lost
      const x = tileX(t.x) + 6, y = tileY(t.y) + TH - 4;
      P(wx, x, y - 2, 7, 2, '#7a7a74'); P(wx, x + 1, y - 4, 5, 2, '#9a9a92'); P(wx, x + 2, y - 6, 3, 2, '#b4b4ac'); P(wx, x + 3, y - 7, 1, 1, '#c8c8c0');
      P(wx, x + 3, y - 12, 1, 6, '#6a4426'); P(wx, x + 4, y - 12, 2, 2, '#f4f4ee');
    }
    // fire forecast ("intents"): tiles likely to catch when the turn ends
    if (!S.winter && !busy()) {
      if (fcVer !== S.ver) { fcVer = S.ver; fcCache = spreadForecast(); }
      for (const { t, p } of fcCache) {
        const ox = tileX(t.x), oy = tileY(t.y), n = p > .6 ? 3 : p > .4 ? 2 : 1;
        wx.globalAlpha = .45 + .45 * p; wx.strokeStyle = Math.floor(now / 400) % 2 ? '#ff8a2a' : '#ffc070'; wx.setLineDash([3, 2]);
        wx.strokeRect(ox + 2.5, oy + 2.5, TW - 5, TH - 5); wx.setLineDash([]); wx.globalAlpha = 1;
        for (let i = 0; i < n; i++) { const fx0 = ox + 4 + i * 6, fy0 = oy + 4; P(wx, fx0 + 1, fy0, 2, 1, '#ffd23f'); P(wx, fx0, fy0 + 1, 4, 2, '#ff7a1a'); P(wx, fx0 + 1, fy0 + 3, 2, 1, '#c03a10'); }
      }
      // embers: where a spot fire could land (dotted arc from the fire, glowing embers on the target)
      if (spVer !== S.ver) { spVer = S.ver; spCache = spotForecast(); crCache = crownForecast(); pyCache = pyroOutlook(); cpCache = crewPlan(); }
      for (const { t, p, from } of spCache) {
        const ox = tileX(t.x), oy = tileY(t.y), x0 = tcx(from.x), y0 = tcy(from.y) - 6, x1 = tcx(t.x), y1 = tcy(t.y) - 4;
        wx.globalAlpha = .35 + .4 * Math.min(1, p * 2); wx.strokeStyle = '#ffb040'; wx.setLineDash([2, 3]);
        wx.beginPath(); wx.moveTo(x0, y0); wx.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 18, x1, y1); wx.stroke(); wx.setLineDash([]);
        const on = Math.floor(now / 300 + t.x) % 2;
        P(wx, ox + TW - 12, oy + 3, 2, 2, on ? '#ffd23f' : '#ff7a1a'); P(wx, ox + TW - 8, oy + 6, 2, 2, on ? '#ff7a1a' : '#ffd23f'); P(wx, ox + TW - 11, oy + 8, 1, 1, '#ffe8a0');
        wx.globalAlpha = 1;
      }
      // fire level badge on every burning tile: 1 low intensity (yellow), 2 high intensity (orange), 3 crown fire (red)
      for (const t of S.grid) if (t.fire > 0) { const x = tileX(t.x) + 2, y = tileY(t.y) + 2, col = ['', '#ffd23f', '#ff8a2a', '#ff3a2a'][t.fire];
        P(wx, x - 1, y - 1, 9, 11, '#0a0a0a'); P(wx, x, y, 7, 9, col); P(wx, x + 1, y + 1, 5, 7, '#1a0e08'); digit(x + 2, y + 2, t.fire, col); }
      // fires about to crown: a small red up-arrow over the flames
      for (const t of crCache) { const x = tcx(t.x) + 12, y = tileY(t.y) + 2 - (Math.floor(now / 350) % 2); P(wx, x, y, 1, 1, '#ff3a2a'); P(wx, x - 1, y + 1, 3, 1, '#ff3a2a'); P(wx, x - 2, y + 2, 5, 1, '#ff3a2a'); P(wx, x - 1, y + 3, 3, 3, '#ff3a2a'); }
      // pyroCb outlook: 3+ touching crown fires next turn -> thunderstorm. Outline the cluster in violet
      if (pyCache.length >= 2) {
        const pr = pyroReady(pyCache);
        wx.strokeStyle = pr ? (Math.floor(now / 300) % 2 ? '#d080ff' : '#ffffff') : '#a070d0'; wx.lineWidth = pr ? 2 : 1; wx.setLineDash([4, 2]);
        for (const t of pyCache) wx.strokeRect(tileX(t.x) + 1.5, tileY(t.y) + 1.5, TW - 3, TH - 3);
        wx.setLineDash([]); wx.lineWidth = 1;
      }
      // stationed crews: dotted footsteps toward the tile they will march to
      for (const { path } of cpCache) for (let s = 1; s < path.length; s++) {   // one row of footsteps per tile they will walk this turn
        const a = path[s - 1], b = path[s], x0 = tcx(a.x), y0 = tcy(a.y), x1 = tcx(b.x), y1 = tcy(b.y);
        for (let i = 1; i <= 4; i++) { const k = i / 5, on = Math.floor(now / 250) % 5 === i; P(wx, Math.round(x0 + (x1 - x0) * k), Math.round(y0 + (y1 - y0) * k), 2, 2, on ? '#ffffff' : '#f2c230'); }
        if (s === path.length - 1) { wx.strokeStyle = '#f2c230'; wx.globalAlpha = .7; wx.setLineDash([2, 2]); wx.strokeRect(tileX(b.x) + 3.5, tileY(b.y) + 3.5, TW - 7, TH - 7); wx.setLineDash([]); wx.globalAlpha = 1; }   // where they will camp
      }
    }
    // the boss opening planned for next season: red pulsing target with the boss's icon
    if (S.bossPlan && !S.boss && !S.winter && !busy()) {
      const pulse = (Math.sin(now / 260) + 1) / 2;
      for (const [x, y] of S.bossPlan.tiles) {
        const ox = tileX(x), oy = tileY(y);
        wx.globalAlpha = .25 + .3 * pulse; P(wx, ox + 1, oy + 1, TW - 2, TH - 2, '#c01818'); wx.globalAlpha = 1;
        wx.strokeStyle = '#ff4a4a'; wx.lineWidth = 2; wx.strokeRect(ox + 2, oy + 2, TW - 4, TH - 4); wx.lineWidth = 1;
        const cx = ox + TW / 2, cy = oy + TH / 2;   // skull-like boss glyph
        P(wx, cx - 4, cy - 5, 8, 6, '#f4f4ee'); P(wx, cx - 3, cy + 1, 6, 2, '#f4f4ee'); P(wx, cx - 3, cy - 3, 2, 2, '#1a0a0a'); P(wx, cx + 1, cy - 3, 2, 2, '#1a0a0a'); P(wx, cx - 1, cy + 1, 1, 2, '#1a0a0a'); P(wx, cx + 1, cy + 1, 1, 2, '#1a0a0a');
      }
    }
    updWild(now, dt); drawWild(now); if (!S.winter) chatter(now);
    {
      const playing = cur && cur.type === 'cardplay' && cur.k === 'radio' ? cur : null;
      for (const r of S.grid) if (r.radioT && !(playing && playing.x === r.x && playing.y === r.y)) drawMast(r, now);
      if (!S.winter) for (const t of S.grid) { if (!radioNear(t)) continue; if (t.crew) drawWalkie(tcx(t.x) + 9, tcy(t.y) - 2, now, t.x + t.y); if (t.patrol) { const a = now / 2600 + t.seed; drawWalkie(tcx(t.x) + Math.cos(a) * TW * .95 + 4, tcy(t.y) + Math.sin(a) * TH * .8 - 4, now, t.x * 3); } }
    }
    if (window.SFX) SFX.ambient(S.grid.reduce((n, t) => n + (t.fire > 0 ? 1 : 0), 0), now);
    for (const o of S.grid) if (o.radioT && ui.hover && cheb(o, ui.hover) === 0) { wx.strokeStyle = '#8fe0ff'; wx.setLineDash([4, 3]); wx.strokeRect(tileX(Math.max(0, o.x - RADIO_R)) + .5, tileY(Math.max(0, o.y - RADIO_R)) + .5, TW * (Math.min(W - 1, o.x + RADIO_R) - Math.max(0, o.x - RADIO_R) + 1) - 1, TH * (Math.min(H - 1, o.y + RADIO_R) - Math.max(0, o.y - RADIO_R) + 1) - 1); wx.setLineDash([]); }
    for (const o of S.grid) if (o.tower && ui.hover && cheb(o, ui.hover) === 0) { wx.strokeStyle = '#8fd3ff'; wx.setLineDash([3, 2]); { const r = o.tower; wx.strokeRect(tileX(o.x - r) + .5, tileY(o.y - r) + .5, TW * (2 * r + 1) - 1, TH * (2 * r + 1) - 1); } wx.setLineDash([]); }
    if (settings.fuel) {   // fuel map: green = little fuel (recently burned), red = heavy build-up
      const FC = ['#6a6a6a', '#3fae4a', '#a8c83a', '#f2c230', '#f08a24', '#e0322a'];
      for (const t of S.grid) { if (t.type === 'water') continue; wx.globalAlpha = .6; P(wx, tileX(t.x), tileY(t.y), TW, TH, t.type === 'town' ? '#5a7aaa' : FC[Math.min(5, Math.ceil(t.fuel))]); }
      wx.globalAlpha = 1;
    }
    drawSelection(now, ui);
    if (ui.hover && !ui.card) { wx.strokeStyle = '#ffffff'; wx.lineWidth = 1; wx.strokeRect(tileX(ui.hover.x) + .5, tileY(ui.hover.y) + .5, TW - 1, TH - 1); }
    stepParticles();
    drawEvent(now);
    if (fly) { const p = (now - fly.t0) / 1300, px = -30 + p * (WORLD_W + 60); P(wx, px, fly.y, 22, 5, '#ffd23f'); P(wx, px + 7, fly.y - 5, 5, 15, '#ffd23f'); P(wx, px + 19, fly.y + 1, 3, 2, '#3a3a3a'); P(wx, px, fly.y + 4, 22, 1, '#c99a20'); if (p > 1) fly = null; }
    if (flash > 0) { wx.globalAlpha = flash / 7; P(wx, 0, 0, WORLD_W, WORLD_H, '#ffffff'); wx.globalAlpha = 1; flash--; }
    // camera eases toward its target; at rest the scale snaps to whole screen pixels so art pixels stay square
    cam.x += (camT.x - cam.x) * .1; cam.y += (camT.y - cam.y) * .1; cam.z += (camT.z - cam.z) * .1;
    const dpr = window.devicePixelRatio || 1, cw = view.clientWidth, chh = view.clientHeight;
    if (view.width !== Math.round(cw * dpr) || view.height !== Math.round(chh * dpr)) { view.width = Math.round(cw * dpr); view.height = Math.round(chh * dpr); }
    // in the full-screen layout panels float over the map: fit the world into the uncovered part (inset),
    // but let players pan it under the panels
    const I = settings.inset || { l: 0, t: 0, r: 0, b: 0 };
    const ew = Math.max(100, view.width - (I.l + I.r) * dpr), eh = Math.max(100, view.height - (I.t + I.b) * dpr);
    const CX = I.l * dpr + ew / 2, CY = I.t * dpr + eh / 2;
    const base = Math.min(ew / WORLD_W, eh / WORLD_H);
    let s = base * cam.z;
    if (Math.abs(cam.z - camT.z) < .01 && s >= 2) s = Math.round(s);
    const lim = (v, half, size) => size <= half * 2 ? size / 2 : clamp(v, half, size - half);
    const hw = ew / s / 2, hh = eh / s / 2;
    const cxx = lim(cam.x, hw, WORLD_W), cyy = lim(cam.y, hh, WORLD_H);
    if (!busy()) { user.x = lim(user.x, hw, WORLD_W); user.y = lim(user.y, hh, WORLD_H); }
    let sx = 0, sy = 0; if (shake > 0) { sx = (rnd() - .5) * shake; sy = (rnd() - .5) * shake; shake *= .86; if (shake < .5) shake = 0; }
    vx.imageSmoothingEnabled = false;
    vx.setTransform(1, 0, 0, 1, 0, 0); vx.fillStyle = '#0d1a14'; vx.fillRect(0, 0, view.width, view.height);
    vx.setTransform(s, 0, 0, s, Math.round(CX - cxx * s + sx * s), Math.round(CY - cyy * s + sy * s));
    vx.drawImage(world, 0, 0);
    vx.setTransform(1, 0, 0, 1, 0, 0);
    const toScreen = (x, y) => [CX + (x - cxx) * s, CY + (y - cyy) * s];
    RENDER.toWorld = (px, py) => [cxx + (px * dpr - CX) / s, cyy + (py * dpr - CY) / s];
    const nowF = performance.now();
    for (const f of floats) {
      if (!f.tr) { f.tr = 1; f.text = T(f.text); }
      if (!f.t0) { f.t0 = nowF; f.l0 = f.life; } else if (nowF - f.t0 > f.l0 * 17 + 800 && f.life > 15) f.life = Math.min(f.life, 15);   // floats expire in real time too, so an old label never lingers into a later event
      if (f.bubble) {   // speech bubble anchored to whoever is talking
        f.life--; const [bx, by2] = toScreen(f.x, f.y);
        vx.globalAlpha = Math.max(0, Math.min(1, f.life / 15));
        const k = f.small ? .5 : 1, d = dpr * k;
        vx.font = `${Math.round(22 * d)}px ${FONT}`; vx.textAlign = 'center'; vx.textBaseline = 'middle';
        const w = vx.measureText(f.text).width + 16 * d, h = 26 * d, x0 = clamp(bx - w / 2, I.l * dpr + 4, view.width - I.r * dpr - w - 4), y0 = by2 - h - 10 * d;
        vx.fillStyle = '#1d2a22'; vx.fillRect(x0 - 2 * d, y0 - 2 * d, w + 4 * d, h + 4 * d); vx.fillRect(bx - 5 * d, y0 + h, 10 * d, 6 * d);
        vx.fillStyle = '#fffbe8'; vx.fillRect(x0, y0, w, h); vx.fillRect(bx - 3 * d, y0 + h, 6 * d, 4 * d); vx.fillRect(bx - 1 * d, y0 + h + 4 * d, 2 * d, 2 * d);
        vx.fillStyle = f.col; vx.fillText(f.text, x0 + w / 2, y0 + h / 2 + d); vx.globalAlpha = 1; vx.textBaseline = 'alphabetic';
        continue;
      }
      f.life--; f.y -= f.slow ? .06 : .22;
      const [fx, fy] = toScreen(f.x, f.y);
      vx.globalAlpha = Math.max(0, Math.min(1, f.life / 20));
      vx.font = `${Math.round((f.big ? 36 : 28) * dpr)}px ${FONT}`; vx.textAlign = 'center'; vx.textBaseline = 'alphabetic';
      const hw2 = vx.measureText(f.text).width / 2 + 6 * dpr, fx2 = clamp(fx, I.l * dpr + hw2, view.width - I.r * dpr - hw2);
      vx.lineWidth = 5 * dpr; vx.lineJoin = 'round'; vx.strokeStyle = '#0a0a0a'; vx.strokeText(f.text, fx2, fy); vx.fillStyle = f.col; vx.fillText(f.text, fx2, fy);
      vx.globalAlpha = 1;
    }
    floats = floats.filter(f => f.life > 0);
    scaleBar(s, dpr, I);
    if (settings.fuel) {
      const lx = view.width - (250 + I.r) * dpr, ly = view.height - (70 + I.b) * dpr, FC = ['#3fae4a', '#a8c83a', '#f2c230', '#f08a24', '#e0322a'];
      vx.fillStyle = '#0a120ecc'; vx.fillRect(lx - 8 * dpr, ly - 26 * dpr, 240 * dpr, 52 * dpr);
      FC.forEach((c, i) => { vx.fillStyle = c; vx.fillRect(lx + i * 30 * dpr, ly, 30 * dpr, 12 * dpr); });
      vx.fillStyle = '#f4f4ee'; vx.font = `${Math.round(19 * dpr)}px ${FONT}`; vx.textAlign = 'left'; vx.fillText(T('Fuel map (V): low → high'), lx, ly - 6 * dpr);
    }
    if (canSkip()) {
      const msg = T(fast ? 'Fast-forward on · Space: skip all' : 'F: fast-forward · Space or click: skip all');
      vx.font = `${Math.round(22 * dpr)}px ${FONT}`; vx.textAlign = 'right';
      const tw = vx.measureText(msg).width;
      vx.fillStyle = '#0a120ecc'; vx.fillRect(view.width - tw - (28 + I.r) * dpr, view.height - (38 + I.b) * dpr, tw + 18 * dpr, 28 * dpr);
      vx.fillStyle = '#ffe9b0'; vx.fillText(msg, view.width - (18 + I.r) * dpr, view.height - (17 + I.b) * dpr);
    }
  }
  function setUI(u) { ui = u; }
  function zoomBy(f, wxp, wyp) {
    const z0 = user.z; user.z = clamp(user.z * f, 1, 4.5); f = user.z / z0;
    if (wxp != null) { user.x = wxp + (user.x - wxp) / f; user.y = wyp + (user.y - wyp) / f; }
    if (!busy()) { camT.x = user.x; camT.y = user.y; camT.z = user.z; }
  }
  function pan(dx, dy) { user.x -= dx; user.y -= dy; if (!busy()) { camT.x = cam.x = user.x; camT.y = cam.y = user.y; } }
  function tileAtScreen(px, py) {
    if (!RENDER.toWorld) return null;
    const [x, y] = RENDER.toWorld(px, py), tx = Math.floor(x / TW), ty = Math.floor((y - BOARD_Y) / TH);
    return inb(tx, ty) ? tile(tx, ty) : null;
  }
  function invalidate() { terrainVer = -1; }
  return { frame, play, busy, skip, canSkip, toggleFast, setUI, zoomBy, pan, tileAtScreen, settings, invalidate, keys, toWorld: null, cam, user, floats: f => floats.push(f), poke, say, get wild() { return wild; } };
})();
