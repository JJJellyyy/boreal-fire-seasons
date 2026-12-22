// ---------- Boreal Fire Seasons: animated field-note diagrams ----------
// DIAGRAMS[id](ctx, t) draws one frame of a looping pixel-art explainer on a 192x108 canvas.
// t = milliseconds since the diagram opened. Each function clears the whole canvas itself.
// Depends on ART (art.js). Only DIAGRAMS is global.

const DIAGRAMS = (() => {
  const W = 192, H = 108;
  const FIRE = ['#e0322a', '#ff7a1a', '#ffd23f', '#fff3b0'];
  const FWI = ['#3fae4a', '#2f7fd6', '#f2c230', '#f08a24', '#e0322a'];
  const DRYPAL = ['#2a1a0a', '#6a4a22', '#8a6230', '#a8783a', '#c89a52'];
  const PANEL = '#14201a', PANEL2 = '#22342a';

  // ---------- small helpers ----------
  const R = (c, x, y, w, h, col) => {
    w = Math.round(w); h = Math.round(h); if (w <= 0 || h <= 0) return;
    c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const ph = (t, L) => (((t % L) + L) % L) / L;
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
  const seg = (p, a, b) => cl((p - a) / (b - a), 0, 1);
  const ease = k => k * k * (3 - 2 * k);
  const lerp = (a, b, k) => a + (b - a) * k;
  const q = (k, n) => Math.round(cl(k, 0, 1) * n) / n;
  function hx(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function mix(a, b, k) {
    k = cl(k, 0, 1); const A = hx(a), B = hx(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
  }
  function rnd(i) { let n = (i * 374761393 + 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
  const pmix = (pal, to, k) => pal.map((col, i) => mix(col, to[i], q(k, 4)));
  function begin(c) { c.imageSmoothingEnabled = false; c.globalAlpha = 1; }

  function sky(c, top, bot, y0 = 0, y1 = H, band = 3) {
    for (let y = y0; y < y1; y += band) R(c, 0, y, W, Math.min(band, y1 - y), mix(top, bot, (y - y0) / Math.max(1, y1 - y0)));
  }
  function disc(c, cx, cy, r, col) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.max(0, Math.round(r));
    for (let dy = -r; dy <= r; dy++) { const hw = Math.floor(Math.sqrt(Math.max(0, (r + 0.35) * (r + 0.35) - dy * dy))); R(c, cx - hw, cy + dy, hw * 2 + 1, 1, col); }
  }
  // a round billow of smoke or cloud: dark lower right rim, body, lit upper left with a few ragged pixels between the tones
  function billow(c, cx, cy, r, col) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.max(1, Math.round(r));
    const T = [mix(col, '#1c1a20', 0.28), col, mix(col, '#ffffff', 0.16), mix(col, '#ffffff', 0.34)], lim = (r + 0.35) * (r + 0.35);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > lim) continue;
      const l = -(dx + dy * 1.2) / r + ((dx + dy) & 1 ? 0.16 : -0.16);
      R(c, cx + dx, cy + dy, 1, 1, T[l > 0.95 ? 3 : l > 0.3 ? 2 : l > -0.75 ? 1 : 0]);
    }
  }
  // smoke that has room to spread is a clump of three billows instead of one ball
  function clump(c, x, y, r, col) {
    if (r < 3) { billow(c, x, y, r, col); return; }
    billow(c, x - r * 0.75, y + r * 0.3, r * 0.65, col); billow(c, x + r * 0.8, y + r * 0.15, r * 0.7, col); billow(c, x, y - r * 0.15, r * 0.9, col);
  }
  function puff(c, x, y, r, col, shade) { disc(c, x + 1, y + 1, r, shade); disc(c, x, y, r, col); }
  function ground(c, y, top, body, y1 = H) {
    R(c, 0, y, W, y1 - y, body); R(c, 0, y, W, 2, top);
    const sp = mix(top, body, 0.55);
    for (let x = 0; x < W; x += 3) if (rnd(x * 13 + y) < 0.45) R(c, x, y + 3 + ((x * 7) % Math.max(1, Math.min(9, y1 - y - 4))), 1, 1, sp);
  }
  function far(c, y, col, s = 1) { // distant jagged treeline
    for (let x = 0; x < W; x += 3) { const h = 3 + Math.floor(rnd(x * 7 + s) * 6); R(c, x, y - h, 2, h, col); R(c, x + 1, y - h + 2, 2, h - 2, col); }
    R(c, 0, y - 2, W, 3, col);
  }
  function cloud(c, x, y, w, cols, r0 = 4) { // cols: [shadow, body, light]
    const n = Math.max(2, Math.round(w / (r0 + 5)));
    for (let i = 0; i < n; i++) { const cx = x + r0 + 1 + i * (w - 2 * r0 - 2) / (n - 1), r = r0 + (i > 0 && i < n - 1 ? Math.ceil(r0 / 2) : 0) + ((i * 5) % 2); disc(c, cx + 1, y + 1, r, cols[0]); }
    for (let i = 0; i < n; i++) { const cx = x + r0 + 1 + i * (w - 2 * r0 - 2) / (n - 1), r = r0 + (i > 0 && i < n - 1 ? Math.ceil(r0 / 2) : 0) + ((i * 5) % 2); disc(c, cx, y, r, cols[1]); }
    for (let i = 0; i < n; i++) { const cx = x + r0 + 1 + i * (w - 2 * r0 - 2) / (n - 1), r = r0 - 3 + (i > 0 && i < n - 1 ? 2 : 0); disc(c, cx - 2, y - 2, r, cols[2]); }
    R(c, x + 2, y + r0 - 1, w - 4, 3, cols[0]);
  }

  // shaded cumulus / cumulonimbus: puffy clusters lit from the upper left, flat dark base. Cached per size+palette.
  // pal: [base, shadow, body, lit, highlight]
  const CUC = {};
  function cumulus(c, x, y, w, h, seed, pal) {
    const key = w + '_' + h + '_' + seed + pal.join();
    let cv = CUC[key];
    if (!cv) {
      const mk = ART.mk(w, h); cv = mk[0]; const g = mk[1], r = ART.srand(seed * 13 + w * 7 + h);
      const mask = new Uint8Array(w * h), blobs = [];
      const n = Math.max(4, Math.round(w / 9));
      for (let i = 0; i < n; i++) { const k = i / (n - 1), br = h * (0.18 + r() * 0.12); blobs.push([3 + br * 0.5 + (w - 6 - br) * k + (r() - 0.5) * 3, h - br * 0.55 - 2, br]); }
      const m = Math.max(5, Math.round(w / 12));
      for (let i = 0; i < m; i++) {
        const k = i / (m - 1), lift = Math.exp(-(((k - 0.38) / 0.3) ** 2)), br = h * (0.16 + r() * 0.08) * (0.75 + lift * 0.6);
        blobs.push([6 + (w - 12) * k + (r() - 0.5) * 5, h * (0.66 - lift * 0.42) + (r() - 0.5) * 3, br]);
      }
      blobs.sort((a, b) => a[1] - b[1]);
      const Lx = -0.62, Ly = -0.62, Lz = 0.48;
      for (const [bx, by, br] of blobs) {
        const dk = cl(by / h - 0.3, 0, 1) * 0.5, cols = [1, 2, 3, 4].map(i => mix(pal[i], pal[0], i === 4 ? dk * 0.4 : dk));
        for (let py = Math.floor(by - br); py <= Math.ceil(by + br); py++) for (let px = Math.floor(bx - br); px <= Math.ceil(bx + br); px++) {
          const xx = px + 0.5 - bx, yy = py + 0.5 - by;
          if (xx * xx + yy * yy > br * br || px < 0 || py < 0 || px >= w || py >= h) continue;
          const nx = xx / br, ny = yy / br, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          const sh = nx * Lx + ny * Ly + nz * Lz + (rnd(px * 31 + py * 17 + seed) - 0.5) * 0.05;
          const col = sh > 0.78 ? cols[3] : sh > 0.42 ? cols[2] : sh > 0.0 ? cols[1] : cols[0];
          g.fillStyle = col; g.fillRect(px, py, 1, 1); mask[py * w + px] = 1;
        }
      }
      for (let px = 0; px < w; px++) { // fill holes between puffs
        let top = -1; for (let py = 0; py < h; py++) if (mask[py * w + px]) { top = py; break; }
        if (top >= 0) for (let py = top; py < h - 5; py++) if (!mask[py * w + px]) {
          let below = false; for (let qy = py + 1; qy < h; qy++) if (mask[qy * w + px]) { below = true; break; }
          if (below) { g.fillStyle = mix(pal[1], pal[0], 0.3); g.fillRect(px, py, 1, 1); mask[py * w + px] = 1; }
        }
      }
      for (let py = h - 5; py < h; py++) for (let px = 0; px < w; px++) if (mask[py * w + px]) {
        if (py === h - 1 && rnd(px >> 2) < 0.4) { g.clearRect(px, py, 1, 1); continue; }
        g.fillStyle = py >= h - 2 ? pal[0] : py === h - 5 ? mix(pal[0], pal[1], 0.7) : mix(pal[0], pal[1], 0.35); g.fillRect(px, py, 1, 1);
      }
      CUC[key] = cv;
    }
    c.drawImage(cv, Math.round(x), Math.round(y));
  }
  const CU_STORM = ['#1a1e28', '#2c3442', '#424c5e', '#5e6a80', '#8290a8'], CU_FLASH = ['#5a6070', '#7a8294', '#9aa2b4', '#bcc4d4', '#e4e8f0'];
  const CL_WHITE = ['#b8c8d4', '#f2f6f8', '#ffffff'], CL_STORM = ['#1c222c', '#3a4250', '#56606e'];

  // flames: ART sprite (upright) and a leaning hand-drawn flame
  function fl(c, x, base, h, t, s = 0) {
    h = Math.max(3, Math.min(40, Math.round(h)));
    const f = (((Math.floor(t / 90) + s) % 4) + 4) % 4, img = ART.flame(h, f);
    c.drawImage(img, Math.round(x - img.width / 2), Math.round(base - img.height + 1));
  }
  function lflame(c, x, base, h, lean, t, s = 0) {
    h = Math.max(3, Math.round(h));
    for (let j = 0; j < h; j++) {
      const p = j / h, w = Math.sin(t / 70 + j * 0.9 + s * 1.7);
      const hw = Math.max(0, Math.round((1 - p) * h * 0.22 + 0.4 + w * 0.6 * (1 - p)));
      const ox = Math.round(x + lean * p * p * h * 0.8 + w * p * 0.8), y = Math.round(base - j);
      R(c, ox - hw, y, hw * 2 + 1, 1, p > 0.75 ? FIRE[1] : FIRE[0]);
      if (hw >= 1) R(c, ox - hw + 1, y, hw * 2 - 1, 1, p > 0.55 ? FIRE[2] : FIRE[1]);
      if (hw >= 2 && p < 0.55) R(c, ox - hw + 2, y, hw * 2 - 3, 1, p < 0.25 ? FIRE[2] : FIRE[3]);
    }
  }
  function smokeCol(c, x, base, n, t, s, dark = '#4a4440', light = '#a8a29a', drift = 0.4, speed = 2600) {
    for (let i = 0; i < n; i++) {
      const a = ((t / speed) + i / n + rnd(s + i) * 0.1) % 1, r = 1 + Math.round(a * 4);
      clump(c, x + Math.sin(a * 6 + i) * 2 + a * 30 * drift, base - 4 - a * 34, r, mix(dark, light, a));
    }
  }

  function tree(c, kind, x, base, h, pal, seed = 1) {
    h = Math.max(4, Math.round(h)); let img, dy;
    if (kind === 'spruce') { img = ART.spruce(h, pal || ART.PAL.spruce.summer, seed); dy = h + 1; }
    else if (kind === 'pine') { img = ART.pine(h, pal || ART.PAL.pine.summer, seed); dy = h + 2; }
    else if (kind === 'aspen') { img = ART.aspen(h, pal || ART.PAL.aspen.summer, seed); dy = h + 2; }
    else { img = ART.snag(h, seed); dy = h + 1; }
    c.drawImage(img, Math.round(x - img.width / 2), Math.round(base - dy));
  }
  function person(c, x, base, col, torch, hat) {
    c.drawImage(ART.person(col, !!torch), Math.round(x - 4), Math.round(base - 12));
    if (hat) { R(c, x - 2, base - 13, 5, 2, '#f2c230'); R(c, x - 3, base - 12, 7, 1, '#c99a20'); }
  }
  function cabin(c, x, base, roof, seed = 0) { c.drawImage(ART.cabin(roof || ['#8a3a2a', '#6a2a1a', '#b05a3a'], false, seed), Math.round(x - 11), Math.round(base - 19)); }

  function bolt(c, x, y0, y1, s) {
    let cx = x; const pts = [];
    for (let y = y0; y <= y1; y++) {
      if (y > y0 && (y - y0) % 4 === 0) cx += (rnd(s * 31 + y) < 0.5 ? -1 : 1) * (rnd(s + y * 3) < 0.35 ? 2 : 1);
      pts.push([cx, y]);
    }
    pts.forEach(([px, py]) => R(c, px - 1, py, 3, 1, '#ffe680'));
    pts.forEach(([px, py]) => R(c, px, py, 1, 1, '#ffffff'));
    return cx;
  }
  function arrowH(c, x, y, len, col, dir = 1) { // shaft 2px tall at y..y+1, tip at x + dir*len
    len = Math.round(len); if (len < 2) return;
    R(c, dir > 0 ? x : x - len, y, len, 2, col);
    const tip = x + dir * len;
    for (let i = 0; i < 4; i++) R(c, tip - dir * i, y - i, 1, 2 + 2 * i, col);
  }
  function arrowV(c, x, y, len, col, dir = 1) { // shaft 2px wide at x..x+1, dir 1 = down
    len = Math.round(len); if (len < 2) return;
    R(c, x, dir > 0 ? y : y - len, 2, len, col);
    const tip = y + dir * len;
    for (let i = 0; i < 4; i++) R(c, x - i, tip - dir * i, 2 + 2 * i, 1, col);
  }
  function thermo(c, x, y, h, k) { // chunky panel gauge (same dark panels as the other meters), red fill rises with heat
    R(c, x - 2, y - 2, 9, h + 9, PANEL); R(c, x - 1, y - 1, 7, h + 7, PANEL2);
    R(c, x + 1, y + 1, 3, h, '#0e1612');
    const fh = Math.max(1, Math.round(h * cl(k, 0, 1)));
    R(c, x + 1, y + 1 + h - fh, 3, fh, '#e0322a'); R(c, x + 1, y + 1 + h - fh, 1, fh, '#ff6a50'); R(c, x + 3, y + 1 + h - fh, 1, fh, '#b02820');
    R(c, x + 1, y + h + 2, 3, 3, '#e0322a'); R(c, x + 1, y + h + 2, 1, 1, '#ff9a80');
    for (let i = 3; i < h - 1; i += 5) R(c, x + 5, y + 1 + i, 1, 1, '#5a7a68');
  }
  function drop(c, x, y, s, col = '#3b8bd9') { // shaded drop: round part centred at (x,y), radius s
    if (s < 1) return;
    const dk = mix(col, '#0a2050', 0.4), lt = mix(col, '#ffffff', 0.55);
    disc(c, x, y, s, dk);
    for (let r = 0; r < s + 1; r++) { const w = 1 + 2 * Math.floor(r * s / (s + 1)); R(c, x - (w >> 1), y - 2 * s - 1 + r, w, 1, r > 0 ? col : dk); if (w > 1) R(c, x + (w >> 1), y - 2 * s - 1 + r, 1, 1, dk); }
    if (s > 1) disc(c, x - 1, y - 1, s - 1, col);
    R(c, x - Math.ceil(s / 2), y - Math.floor(s / 3) - 1, 1, Math.max(1, Math.floor(s / 2)), lt);
    if (s > 2) R(c, x - Math.ceil(s / 2) + 1, y - Math.floor(s / 3) - 2, 1, 1, '#ffffff');
  }
  function sun(c, x, y, r, col, t) { // soft glowing halo + shaded disc, light from upper left
    const pulse = Math.floor(t / 400) % 2;
    c.globalAlpha = 0.2; disc(c, x, y, r + 3 + pulse, mix(col, '#ffffff', 0.5));
    c.globalAlpha = 0.35; disc(c, x, y, r + 1 + pulse, col); c.globalAlpha = 1;
    disc(c, x, y, r, mix(col, '#c04010', 0.3));
    disc(c, x - 1, y - 1, Math.max(1, r - 1), col);
    if (r > 3) disc(c, x - 2, y - 2, Math.max(1, r - 4), mix(col, '#ffffff', 0.5));
    if (r > 2) R(c, x - Math.floor(r / 2) - 1, y - Math.floor(r / 2) - 1, 2, 2, '#fffbe0');
  }
  function check(c, x, y, col = '#4fd65a') {
    [[0, 3], [1, 4], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1], [7, 0]].forEach(([dx, dy]) => { R(c, x + dx, y + dy, 2, 2, '#1f6a2a'); });
    [[0, 3], [1, 4], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1], [7, 0]].forEach(([dx, dy]) => R(c, x + dx, y + dy - 1, 2, 2, col));
  }
  function mflame(c, x, y) { // 5x7 flame icon
    R(c, x + 2, y, 1, 1, FIRE[1]); R(c, x + 1, y + 1, 3, 2, FIRE[1]); R(c, x, y + 3, 5, 3, FIRE[0]); R(c, x + 1, y + 3, 3, 3, FIRE[1]); R(c, x + 2, y + 3, 1, 3, FIRE[2]); R(c, x + 1, y + 6, 3, 1, FIRE[0]);
  }
  // pixel patterns
  function pix(c, x, y, rows, map) { rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const k = map[row[i]]; if (k) R(c, x + i, y + j, 1, 1, k); } }); }
  const FL7 = ['...a...', '...ba..', '..bab..', '..bccb.', '.bccdb.', '.bcddcb', '.acddca', '..acca.', '...aa..'];
  const FL5 = ['..a..', '.bab.', '.bcb.', 'bcdcb', 'acdca', '.aaa.'];
  const BOLT = ['..ly', '.ly.', 'lyye', '.ye.', 'ye..', 'e...'];
  const IGC = { a: '#c0301a', b: '#ff7a1a', c: '#ffd23f', d: '#fff3b0', l: '#fff3b0', y: '#ffd23f', e: '#c8961a' };
  // "fire started" icon, 13x13 box: bolt + new flame, a lit match, or a single flame with sparks
  function igIcon(c, x, y, kind) {
    if (kind === 'bolt') { pix(c, x + 1, y, BOLT, IGC); pix(c, x + 5, y + 5, FL5, IGC); R(c, x + 3, y + 11, 9, 1, '#6a4a2a'); R(c, x + 4, y + 11, 3, 1, '#8a6a3a'); }
    else if (kind === 'match') {
      pix(c, x + 3, y, FL7, IGC);
      R(c, x + 5, y + 8, 3, 2, '#a8302a'); R(c, x + 5, y + 8, 1, 1, '#d85a3a'); R(c, x + 7, y + 9, 1, 1, '#7a2018');
      R(c, x + 6, y + 10, 1, 3, '#e8c890'); R(c, x + 7, y + 10, 1, 3, '#a8885a');
    } else {
      pix(c, x + 3, y + 1, FL7, IGC);
      R(c, x + 1, y + 2, 1, 1, '#ffd23f'); R(c, x + 11, y + 4, 1, 1, '#ff7a1a'); R(c, x + 10, y + 1, 1, 1, '#fff3b0');
      R(c, x + 2, y + 10, 9, 2, '#6a4a2a'); R(c, x + 2, y + 10, 9, 1, '#8a6a3a'); R(c, x + 10, y + 10, 1, 2, '#c89a52');
    }
  }
  // "area burned" icon: a 4x3 map grid (17x13) with a blackened burned patch
  function mapIcon(c, x, y) {
    R(c, x, y, 17, 13, '#2a5a32');
    const burnt = { '1,0': 1, '1,1': 1, '2,1': 1, '2,2': 1 };
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
      const tx = x + 1 + i * 4, ty = y + 1 + j * 4;
      if (burnt[i + ',' + j]) { R(c, tx, ty, 3, 3, '#2a1e18'); R(c, tx, ty, 1, 1, '#5a4a40'); R(c, tx + 2, ty + 2, 1, 1, '#140e0a'); }
      else { R(c, tx, ty, 3, 3, (i + j) % 2 ? '#4f8f55' : '#5fa058'); R(c, tx, ty, 1, 1, '#8cc06a'); R(c, tx + 2, ty + 2, 1, 1, '#3b7042'); }
    }
    R(c, x + 5, y + 4, 3, 1, '#2a1e18'); R(c, x + 8, y + 5, 1, 3, '#2a1e18'); R(c, x + 9, y + 8, 3, 1, '#2a1e18');
    R(c, x + 10, y + 6, 1, 1, '#ff7a1a');
  }
  function snowflake(c, x, y, col = '#ffffff') { R(c, x + 3, y, 1, 7, col); R(c, x, y + 3, 7, 1, col); R(c, x + 1, y + 1, 1, 1, col); R(c, x + 5, y + 1, 1, 1, col); R(c, x + 1, y + 5, 1, 1, col); R(c, x + 5, y + 5, 1, 1, col); }

  // 3x5 pixel font for numbers and a few letters
  const FONT = {
    0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001011001111', 4: '101101111001001',
    5: '111100111001111', 6: '111100111101111', 7: '111001001010010', 8: '111101111101111', 9: '111101111001111',
    '%': '1100111010001000101110011', '.': '000000000000010', '+': '000010111010000', '!': '010010010000010', '-': '000000111000000',
    A: '010101111101101', C: '111100100100111', D: '110101101101110', F: '111100110100100', H: '101101111101101',
    J: '001001001101111', K: '101101110101101', M: '1000111011101011000110001', N: '110101101101101', O: '111101101101111',
    R: '110101110101101', S: '111100111001111', Y: '101101010010010', T: '111010010010010', E: '111100110100111', P: '110101110100100', U: '101101101101111', I: '111010010010111', L: '100100100100111', W: '1000110001101011010101010', G: '111100101101111', B: '110101110101110', V: '101101101101010', ' ': '000000000000000'
  };
  function txt(c, s, x, y, col, sc = 1, shadow) {
    s = String(s); let cx = Math.round(x);
    for (const ch of s) {
      const g = FONT[ch], gw = g && g.length === 25 ? 5 : 3;
      if (g) for (let i = 0; i < g.length; i++) if (g[i] === '1') {
        if (shadow) R(c, cx + (i % gw) * sc + sc, y + Math.floor(i / gw) * sc + sc, sc, sc, shadow);
        R(c, cx + (i % gw) * sc, y + Math.floor(i / gw) * sc, sc, sc, col);
      }
      cx += (gw + 1) * sc;
    }
  }
  const tw = (s, sc = 1) => [...String(s)].reduce((a, ch) => a + ((FONT[ch] && FONT[ch].length === 25) ? 6 : 4) * sc, 0) - sc;

  // split bars: fires vs area, lightning (yellow) vs people (orange)
  function splitBars(c, p, hiLightning) {
    R(c, 0, 68, W, 40, PANEL); R(c, 0, 68, W, 1, '#2f4a3a');
    const k = 0.2 + 0.8 * ease(seg(p, 0, 0.4)), rows = [[45, 0], [81, 1]];
    const LC = '#ffd23f', HC = '#ff7a1a', DIM = '#46564e';
    rows.forEach(([v, r]) => {
      const y = 75 + r * 17, bw = 124, x0 = 26;
      if (r === 0) igIcon(c, 6, y - 2, hiLightning ? 'bolt' : 'match'); else mapIcon(c, 4, y - 2);
      R(c, x0 - 1, y - 1, bw + 2, 11, '#0e1a14');
      const wl = Math.round(bw * v / 100 * k), wh = Math.round(bw * (100 - v) / 100 * k);
      const cl1 = hiLightning ? LC : DIM, cl2 = hiLightning ? DIM : HC;
      R(c, x0, y, wl, 9, cl1); R(c, x0, y, wl, 1, mix(cl1, '#ffffff', 0.4));
      R(c, x0 + bw - wh, y, wh, 9, cl2); R(c, x0 + bw - wh, y, wh, 1, mix(cl2, '#ffffff', 0.4));
      if (wl > 8) { const bx = x0 + 3; [[2, 0], [1, 1], [1, 2], [0, 3], [1, 3], [2, 3], [1, 4], [0, 5], [0, 6]].forEach(([dx, dy]) => R(c, bx + dx, y + 1 + dy, 1, 1, hiLightning ? '#5a4a10' : '#2a3a32')); }
      if (wh > 8) { const bx = x0 + bw - 7; R(c, bx + 1, y + 1, 2, 2, hiLightning ? '#2a3a32' : '#6a2a0a'); R(c, bx, y + 3, 4, 3, hiLightning ? '#2a3a32' : '#6a2a0a'); R(c, bx, y + 6, 1, 2, hiLightning ? '#2a3a32' : '#6a2a0a'); R(c, bx + 3, y + 6, 1, 2, hiLightning ? '#2a3a32' : '#6a2a0a'); }
      const num = Math.round((hiLightning ? v : 100 - v) * k);
      txt(c, num + '%', 154, y - 1, hiLightning ? LC : HC, 2);
    });
  }

  // labelled meter panel: TEMP (red, rising) and HUMIDITY (blue, falling). Words + numbers so nobody has to decode an icon.
  function meter(c, x, y, w, label, value, k, col, hi, lo, icon, t) {
    R(c, x, y, w, 52, PANEL); R(c, x + 1, y + 1, w - 2, 50, PANEL2);
    txt(c, label, x + Math.floor((w - tw(label)) / 2), y + 4, '#cfe0d4');
    txt(c, value, x + Math.floor((w - tw(value, 2)) / 2), y + 12, hi, 2);
    const bx = x + Math.floor(w / 2) - 4, by = y + 25, bh = 18;
    R(c, bx, by, 8, bh, '#0e1612');
    const fh = Math.max(1, Math.round(bh * cl(k, 0, 1)));
    R(c, bx, by + bh - fh, 8, fh, col); R(c, bx, by + bh - fh, 2, fh, hi); R(c, bx + 6, by + bh - fh, 2, fh, lo);
    icon(c, x + 6, by + bh - 3, t);
  }
  function humidity(c, x, y, L, t) {
    const rh = Math.round(85 - 70 * L);
    meter(c, x, y, 40, 'HUMIDITY', rh + '%', rh / 100, '#3b8bd9', '#8fd3ff', '#245a9a', (c, ix, iy) => drop(c, ix, iy, 3, '#3b8bd9'), t);
  }
  function tempMeter(c, x, y, L, t) {
    const tc = Math.round(12 + 23 * L);
    meter(c, x, y, 34, 'TEMP', tc + 'C', 0.15 + 0.8 * L, '#e0322a', '#ff8a6a', '#a01e18', (c, ix, iy) => { R(c, ix - 1, iy - 3, 3, 4, '#ff7a1a'); R(c, ix, iy - 5, 1, 2, '#ffd23f'); R(c, ix, iy - 2, 1, 2, '#ffd23f'); R(c, ix - 2, iy + 1, 5, 1, '#6a4a2a'); }, t);
  }

  // ---------- 1. Fire Weather Index ----------
  function fwi(c, t) {
    begin(c);
    const p = ph(t, 5200);
    let L = ease(seg(p, 0.06, 0.78)); if (p > 0.9) L = 1 - ease(seg(p, 0.9, 1));
    sky(c, mix('#6fb8e6', '#e88a4a', L), mix('#cfe9f4', '#f8d890', L), 0, 84);
    const sr = 4 + Math.round(L * 6);
    sun(c, 16, 16, sr, mix('#fff1a0', '#ff9a2a', L), t, mix('#ffe680', '#ffb040', L));
    tempMeter(c, 34, 4, L, t);
    humidity(c, 72, 4, L, t);
    const nw = Math.floor(L * 5 + 0.3);
    for (let i = 0; i < nw; i++) {
      const y = 46 + i * 6 - (i % 2) * 2, x = ((t / (14 - i) + i * 41) % 140) - 24;
      R(c, x, y, 14, 1, '#ffffff'); R(c, x + 10, y - 1, 5, 1, '#ffffff'); R(c, x + 15, y - 2, 1, 1, '#ffffff');
    }
    ground(c, 84, mix('#4f8f3a', '#a88a44', L), mix('#3a2a1a', '#5a4024', L));
    const pal = pmix(ART.PAL.spruce.summer, DRYPAL, L * 0.85);
    for (let i = 0; i < 7; i++) tree(c, 'spruce', 8 + i * 15 + (i % 2) * 3, 85, 16 + (i * 5) % 9, pal, i);
    // gauge
    R(c, 118, 4, 72, 102, PANEL); R(c, 119, 5, 70, 100, PANEL2);
    const li = Math.min(4, Math.floor(L * 5));
    for (let i = 0; i < 5; i++) {
      const y = 92 - (i + 1) * 17 + 3, lit = i <= li;
      R(c, 140, y, 24, 14, lit ? FWI[i] : mix(FWI[i], PANEL2, 0.72));
      if (lit) { R(c, 140, y, 24, 2, mix(FWI[i], '#ffffff', 0.35)); R(c, 140, y + 12, 24, 2, mix(FWI[i], '#000000', 0.2)); }
      if (i === li && Math.floor(t / 240) % 2) { R(c, 139, y - 1, 26, 1, '#ffffff'); R(c, 139, y + 14, 26, 1, '#ffffff'); R(c, 139, y, 1, 14, '#ffffff'); R(c, 164, y, 1, 14, '#ffffff'); }
    }
    const py = Math.round(91 - L * 80);
    for (let i = 0; i < 5; i++) R(c, 130 + i, py - (4 - i), 1, (4 - i) * 2 + 1, '#ffffff');
    R(c, 124, py - 1, 6, 3, '#ffffff');
    fl(c, 177, 96, 3 + L * 17, t);
    R(c, 168, 97, 18, 2, '#4a3020');
  }

  // ---------- 2. Wind ----------
  function wind(c, t) {
    begin(c);
    const p = ph(t, 5000), k = lerp(0.06, 1, seg(p, 0, 0.88));
    sky(c, '#7fbfe6', '#d6edf5', 0, 86);
    far(c, 74, '#5f8f8a', 2);
    ground(c, 86, '#4f8f3a', '#3a2a1a');
    const x0 = 62, xr = x0 + k * 122, xl = x0 - k * 24;
    if (k > 0) R(c, xl, 86, xr - xl, 2, '#2a2420');
    for (let i = 0; i < 21; i++) {
      const x = 4 + i * 9, burnt = k > 0 && x > xl + 1 && x < xr - 3;
      tree(c, burnt ? 'snag' : 'spruce', x, 86, 18 + (i * 7) % 8, null, i);
    }
    if (k > 0) for (let i = 0; i < 12; i++) {
      const a = ((t / 3000) + i / 12) % 1, sx = lerp(xl, xr, rnd(i)) + a * 40, sy = 66 - a * 44;
      clump(c, sx, sy, 2 + a * 4, mix('#4a4440', '#c0bab2', a));
    }
    if (k > 0) {
      for (let j = 0; j < 4; j++) lflame(c, xr - j * 5, 87, 15 + ((j * 5) % 7), 1, t, j);
      for (let j = 0; j < 2; j++) lflame(c, xl + j * 4, 87, 4 + j, 0.8, t, j + 7);
    }
    // wind arrow + streaks
    for (let i = 0; i < 5; i++) { const x = ((t / 7 + i * 53) % 220) - 20, y = 22 + i * 7; R(c, x, y, 10, 1, '#ffffff'); R(c, x + 10, y - 1, 3, 1, '#ffffff'); }
    arrowH(c, 70, 9, 46, '#ffffff', 1);
    // speed arrows
    R(c, x0 - 1, 94, 2, 10, '#ffffff');
    arrowH(c, x0 + 2, 98, Math.min(120, xr - x0 - 2), '#ff7a1a', 1);
    arrowH(c, x0 - 2, 98, x0 - xl - 2, '#ffd23f', -1);
  }

  // ---------- 2b. Spot fires: an ember jumps the river ----------
  function spot(c, t) {
    begin(c);
    const p = ph(t, 6000), gy = 84, rx0 = 70, rx1 = 98, lx = 144;
    const fly = seg(p, 0.1, 0.46), landed = p >= 0.46, g = ease(seg(p, 0.54, 0.96));
    sky(c, '#8a9aa4', '#f0c08a', 0, gy);
    far(c, gy - 4, '#7a7a6a', 12);
    // big smoke plume leaning downwind
    for (let i = 0; i < 12; i++) { const a = ((t / 3200) + i / 12) % 1; clump(c, 30 + a * 70 + Math.sin(a * 7 + i) * 3, 52 - a * 46, 3 + a * 7, mix('#3a3430', '#9a928a', a)); }
    // ground with a river gap
    R(c, 0, gy, W, H - gy, '#3a2a1a'); R(c, 0, gy, W, 2, '#4f7a34'); R(c, 0, gy, 66, 2, '#241c16');
    for (let x = 0; x < W; x += 3) if (rnd(x * 13) < 0.45) R(c, x, gy + 4 + (x * 7) % 9, 1, 1, '#4a3622');
    R(c, rx0 - 3, gy, rx1 - rx0 + 6, 3, '#c8b070'); R(c, rx0, gy, rx1 - rx0, 9, '#2f6fa8'); R(c, rx0, gy, rx1 - rx0, 1, '#8fd3ff');
    for (let i = 0; i < 4; i++) R(c, rx0 + 2 + ((t / 70 + i * 9) % (rx1 - rx0 - 6)), gy + 3 + (i % 3) * 2, 4, 1, '#4f8fc8');
    txt(c, 'RIVER', rx0 + 4, gy + 11, '#c8e4f4');
    // crown fire on the left
    for (let i = 0; i < 9; i++) tree(c, 'spruce', 4 + i * 7, gy + 1, 26 + (i * 5) % 8, ART.PAL.scorch, i);
    for (let i = 0; i < 6; i++) lflame(c, 6 + i * 10 + (i & 1) * 2, gy + 1, (i & 1 ? 20 : 30) + ((i * 7) % 6) + Math.sin(t / 200 + i) * 2, 0.45, t, i);
    for (let i = 0; i < 12; i++) fl(c, 3 + i * 5, gy + 1, 5 + (i * 3) % 4, t, i + 40);
    // right forest; trees near the landing spot scorch as the spot fire grows
    for (let i = 0; i < 11; i++) {
      const x = 104 + i * 8, d = Math.abs(x - lx), burnt = landed && d < g * 22 - 4;
      tree(c, 'spruce', x, gy + 1, 20 + (i * 5) % 7, burnt ? ART.PAL.scorch : null, i + 3);
    }
    // small embers swirling up off the main fire
    for (let i = 0; i < 10; i++) {
      const a = ((t / 1700) + i / 10) % 1, x = 20 + rnd(i) * 40 + a * 46, y = 50 - a * 40 + Math.sin(a * 9 + i) * 3;
      R(c, x, y, 1, 1, a < 0.5 ? '#ffd23f' : a < 0.8 ? '#ff7a1a' : '#a8301a');
    }
    // the firebrand: lofted in the plume, carried over the river, lands in the forest
    const path = k => [lerp(46, lx, k), (1 - k) * (1 - k) * 46 + 2 * (1 - k) * k * -14 + k * k * (gy - 2)];
    if (p > 0.1 && !landed) {
      for (let j = 8; j >= 1; j--) {
        const k = fly - j * 0.018; if (k < 0) continue;
        const [x, y] = path(k); R(c, x, y, 1, 1, j < 3 ? '#ff7a1a' : j < 6 ? '#a8301a' : '#6a5a50');
      }
      const [x, y] = path(fly), fr = Math.floor(t / 100) % 2;
      R(c, x - 1, y - 1, 4, 4, fr ? '#a8301a' : '#c0401a'); R(c, x, y, 2, 2, '#ffd23f'); R(c, x, y, 1, 1, '#fff3b0');
    }
    if (landed) {
      const gl = (Math.floor(t / 120) % 2) ? '#ff7a1a' : '#ffd23f';
      if (p < 0.6) { R(c, lx - 1, gy - 1, 3, 2, '#a8301a'); R(c, lx, gy - 1, 1, 1, gl); smokeCol(c, lx, gy + 2, 2, t, 5, '#8a847c', '#d0ccc6', 0.3, 1600); }
      if (p >= 0.54) {
        const hw = Math.round(2 + g * 20), n = Math.max(1, Math.round(hw / 5));
        for (let j = -n; j <= n; j++) { const x = lx + j * Math.round(hw / Math.max(1, n)), e = 1 - Math.abs(j) / (n + 1); lflame(c, x, gy + 1, 3 + g * 16 * e + (j & 1), 0.4, t, j + 20); }
        if (g > 0.2) smokeCol(c, lx + 4, gy - 10 - g * 10, 5, t, 7, '#3a3430', '#9a928a', 0.5);
      }
    }
    // landing marker: dashed line from the fire front to the new spot fire
    if (landed) { for (let x = 60; x < lx - 4; x += 4) R(c, x, gy + 19, 2, 1, '#ffd23f'); arrowH(c, lx - 6, gy + 19, 4, '#ffd23f', 1); }
    // wind
    txt(c, 'WIND', 130, 5, '#ffffff', 1, '#3a4a52');
    arrowH(c, 150, 7, 34, '#ffffff', 1);
    for (let i = 0; i < 4; i++) { const x = ((t / 8 + i * 61) % 230) - 30, y = 16 + i * 8; R(c, x, y, 9, 1, '#ffffff'); R(c, x + 9, y - 1, 3, 1, '#ffffff'); }
  }

  // ---------- 3. Lightning ----------
  function lightning(c, t) {
    begin(c);
    const p = ph(t, 5000);
    const strikes = [[0.08, 30, 1], [0.2, 62, 2], [0.32, 94, 3]];
    let flash = 0; strikes.forEach(([ts]) => { if (p >= ts && p < ts + 0.025) flash = 1; });
    sky(c, flash ? '#8a9ab0' : '#2e3a4c', flash ? '#c8d0d8' : '#6a7a88', 0, 60);
    far(c, 56, flash ? '#4a6a5a' : '#2a3e38', 5);
    ground(c, 60, '#3f6f34', '#2f2418', 68);
    R(c, 130, 60, 62, 2, '#6a9a4a');
    for (let i = 0; i < 22; i++) tree(c, 'spruce', 3 + i * 6, 61, 10 + (i * 3) % 5, ART.PAL.spruce.summer, i);
    cabin(c, 150, 61, null, 0); cabin(c, 172, 61, ['#3a5a8a', '#2a4a6a', '#5a7aa8'], 1);
    smokeCol(c, 148, 50, 3, t, 9, '#9a9a9a', '#d8d8d8', 0.2, 3000);
    // "far away" dashed measure between forest and town
    for (let x = 108; x < 138; x += 4) R(c, x, 64, 2, 1, '#c8d8c8');
    strikes.forEach(([ts, x, s]) => {
      if (p >= ts && p < ts + 0.05) bolt(c, x, 25, 58, s);
      const g = seg(p, ts + 0.01, ts + 0.5);
      if (g > 0) {
        smokeCol(c, x, 50 - g * 6, 4, t, s * 11, '#3a3430', '#8a847c', 0.3, 2400);
        const n = 1 + Math.floor(g * 3);
        for (let j = 0; j < n; j++) fl(c, x + (j - (n - 1) / 2) * 5, 61, 4 + g * 7 - (j % 2) * 2, t, j + s);
      }
    });
    cumulus(c, 2, 0, 124, 30, 4, flash ? CU_FLASH : CU_STORM);
    strikes.forEach(([ts, x, s]) => { if (p >= ts && p < ts + 0.05) bolt(c, x, 25, 36, s); });
    splitBars(c, p, true);
  }

  // ---------- 4. Human-caused ----------
  function human(c, t) {
    begin(c);
    const p = ph(t, 5600), gy = 60, cx = 50, land = 66;
    sky(c, '#7fbfe6', '#d6edf5', 0, gy);
    cloud(c, 112, 12, 30, CL_WHITE);
    far(c, 56, '#5f8f8a', 3);
    ground(c, gy, '#4f8f3a', '#3a2a1a', 68);
    R(c, 57, gy, 50, 2, '#a89048'); R(c, 57, gy + 1, 50, 1, '#7a6a30');
    const lit = p >= 0.22, burn = seg(p, 0.24, 0.6), xr = lerp(land, 104, burn), xl = lerp(land, 58, seg(p, 0.24, 0.5));
    if (lit) { R(c, xl, gy, xr - xl, 2, '#2a2420'); for (let x = Math.ceil(xl); x < xr - 3; x += 4) R(c, x, gy + 1, 1, 1, '#6a6460'); }
    // dry grass tufts
    for (let x = 57; x < 107; x += 2) {
      if (lit && x >= xl && x < xr - 2) { R(c, x, gy - 1, 1, 1, '#2a2420'); continue; }
      const h = 2 + (rnd(x) < 0.4 ? 1 : 0);
      R(c, x, gy - h, 1, h, '#b89a48'); R(c, x, gy - h, 1, 1, '#e0c870'); R(c, x + 1, gy - 1, 1, 1, '#7a6a30');
    }
    for (let i = 0; i < 5; i++) tree(c, 'spruce', 4 + i * 7, 61, 14 + (i * 3) % 5, null, i);
    // forest edge that catches
    [[110, 17], [118, 21], [127, 16]].forEach(([x, h], i) => {
      const k = seg(p, 0.6 + i * 0.05, 0.8 + i * 0.05);
      tree(c, 'spruce', x, 61, h, pmix(ART.PAL.spruce.summer, ART.PAL.scorch, k * 0.8), i + 3);
      if (k > 0) { const ch = k * h; for (let y = 0; y < ch; y += 4) fl(c, x + ((y / 4) % 2 ? 2 : -2), gy + 1 - y, 5 + (y % 3), t, y + i); if (k > 0.6) fl(c, x, gy + 1 - ch + 4, 6 + k * 6, t, i); }
    });
    cabin(c, 142, 61, null, 0); cabin(c, 161, 61, ['#3a5a8a', '#2a4a6a', '#5a7aa8'], 1); cabin(c, 180, 61, null, 1);
    person(c, 39, 61, '#3b7fc4');
    // campfire: glow, logs, flame, stone ring
    c.globalAlpha = 0.25; disc(c, cx, gy - 4, 7, '#ffb040'); c.globalAlpha = 1;
    R(c, cx - 4, gy - 3, 8, 1, '#8a6a3a'); R(c, cx - 3, gy - 2, 7, 1, '#5a3a20'); R(c, cx + 3, gy - 3, 1, 1, '#c89a52');
    fl(c, cx, gy - 2, 8 + (Math.floor(t / 180) % 2), t, 1);
    [-7, -4, 2, 5].forEach(s => { R(c, cx + s, gy - 2, 3, 2, '#7a7a72'); R(c, cx + s, gy - 2, 2, 1, '#a8a8a0'); R(c, cx + s + 2, gy - 1, 1, 1, '#55554e'); });
    // embers float up and drift sideways
    for (let i = 0; i < 5; i++) {
      const per = 1500 + i * 170, a = ((t + i * 397) / per) % 1;
      const ex = cx + Math.round(Math.sin(a * 9 + i * 2) * 1.5 + a * a * (i % 3 === 0 ? -8 : 12)), ey = gy - 9 - Math.round(a * 22);
      R(c, ex, ey, 1, 1, a < 0.3 ? '#fff3b0' : a < 0.6 ? '#ffd23f' : a < 0.85 ? '#ff7a1a' : '#a8301a');
      if (a < 0.5) R(c, ex, ey + 1, 1, 1, '#c0501a');
    }
    // one big ember jumps out and lands in the dry grass
    if (p > 0.05 && p < 0.25) {
      const k = seg(p, 0.05, 0.19), ex = Math.round(lerp(cx + 1, land, k)), ey = Math.round(lerp(gy - 10, gy - 2, k) - Math.sin(k * Math.PI) * 12);
      if (k < 1) {
        const k0 = Math.max(0, k - 0.08), px = Math.round(lerp(cx + 1, land, k0)), py = Math.round(lerp(gy - 10, gy - 2, k0) - Math.sin(k0 * Math.PI) * 12);
        R(c, px, py, 1, 1, '#a8301a');
        R(c, ex, ey, 2, 2, '#ff7a1a'); R(c, ex, ey, 1, 1, '#fff3b0');
      } else {
        const bl = Math.floor(t / 110) % 2;
        R(c, land, gy - 2, 2, 2, bl ? '#ffd23f' : '#ff7a1a');
        R(c, land, gy - 5 - Math.round(seg(p, 0.19, 0.25) * 4), 1, 2, '#c8c4be');
      }
    }
    // ground fire creeping through the grass
    if (lit) {
      for (let x = Math.ceil(xl) + 3; x < xr - 6; x += 3) if ((Math.floor(t / 150) + x) % 3) R(c, x, gy - 1, 1, 1, (x + Math.floor(t / 90)) % 2 ? '#ff7a1a' : '#a8301a');
      if (burn < 1) for (let j = 0; j < 3; j++) lflame(c, Math.round(xr) - j * 4, gy + 1, 4 + (j % 2) + (j === 0 ? 1 : 0), 0.6, t, j);
      if (xl > 59) lflame(c, Math.round(xl), gy + 1, 3, -0.3, t, 5);
      smokeCol(c, Math.round((xl + xr) / 2), gy - 2, 4, t, 3, '#5a5450', '#b0aaa2', 0.5);
    }
    splitBars(c, p, false);
  }

  // ---------- 5. Crown fire ----------
  function crown(c, t) {
    begin(c);
    const p = ph(t, 6400);
    const s1 = seg(p, -0.03, 0.26), s2 = seg(p, 0.3, 0.55), s3 = seg(p, 0.58, 0.8);
    const heat = s1 * 0.15 + s2 * 0.3 + s3 * 0.55;
    sky(c, mix('#7fbfe6', '#b85a30', heat), mix('#d6edf5', '#f0a858', heat), 0, 92);
    if (s3 > 0) for (let i = 0; i < 8; i++) { const a = ((t / 4000) + i / 8) % 1; clump(c, 70 + i * 9 + a * 20, 30 - a * 26, 5 + a * 6, mix('#4a3c34', '#8a7a6e', a)); }
    ground(c, 92, s1 > 0.5 ? '#3a3a26' : '#4a7a30', '#3a2a1a');
    const trees = [[16, 34], [42, 44], [96, 66], [148, 50], [176, 38]];
    const sf = 106; // the surface fire is already burning under the trees; the story is how it climbs
    trees.forEach(([x, h], i) => {
      const center = i === 2, burnt = center ? s3 > 0.65 : s3 > 0.9;
      const pal = burnt ? ART.PAL.scorch : pmix(ART.PAL.spruce.summer, ART.PAL.scorch, center ? s3 * 0.8 : s3 * 0.5);
      tree(c, 'spruce', x, 93, h, pal, i + 1);
    });
    // ladder fuels: dead lower branches on the big tree
    for (let y = 0; y < 30; y += 4) {
      const lit = s2 > 0 && y < s2 * 40, col = lit ? '#ff7a1a' : '#7a6a58';
      const side = (y / 4) % 2 ? 1 : -1;
      for (let d = 0; d < 6; d++) R(c, 96 + side * (2 + d), 88 - y - Math.floor(d / 2), 1, 1, col);
    }
    // surface fire
    for (let x = 30; x < sf; x += 6) {
      const h = 4 + ((x * 7) % 3);
      fl(c, x, 93, x > sf - 10 ? h + 1 : h - 1, t, x);
    }
    // climbing
    if (s2 > 0) { const ch = s2 * 40; for (let y = 0; y < ch; y += 5) fl(c, 96 + ((y / 5) % 2 ? 4 : -4), 92 - y, 7 + (y % 3), t, y); }
    // crowning
    const crownT = (x, h, k, s) => {
      if (k <= 0) return;
      const top = h * lerp(0.4, 1, k);
      for (let y = 4; y < top; y += 6) {
        const hw = Math.round((1 - y / h) * h * 0.18);
        fl(c, x - hw * 0.6, 93 - y, 8 + (y % 4), t, s + y); fl(c, x + hw * 0.6, 93 - y, 8 + ((y + 2) % 4), t, s + y + 1);
      }
      fl(c, x, 93 - top + 6, 8 + k * h * 0.25, t, s);
    };
    crownT(96, 66, s3, 0);
    crownT(42, 44, seg(s3, 0.35, 1), 5); crownT(148, 50, seg(s3, 0.5, 1), 9);
    // a wildland firefighter (yellow shirt, helmet) can still fight the low surface fire with a hose...
    const back = seg(s3, 0.15, 0.95) * 90;
    [[134, 0], [120, 3]].forEach(([x0, ph]) => {
      const fx = x0 + back;
      if (fx > W + 6) return;
      person(c, fx, 93, '#e8b020', false, true);
      if (s3 <= 0.05) {
        R(c, fx - 6, 85, 3, 2, '#3a3a3a');                            // hose nozzle
        for (let i = 0; i < 7; i++) { const q = ((t / 500) + i / 7 + ph * .1) % 1, xx = fx - 7 - q * (fx - 7 - sf), yy = 85 - Math.sin(q * Math.PI) * (ph ? 15 : 6) + q * 5; R(c, xx, yy, 2, 2, i % 2 ? '#8fd3ff' : '#3b8bd9'); }
      } else { R(c, fx - 1, 66, 3, 7, '#e0322a'); R(c, fx - 1, 74, 3, 2, '#e0322a'); }   // ...a crown fire is too intense: pull back
    });
    // stage labels: which kind of fire is burning now
    const st = [['SURFACE', 18], ['LADDER', 84], ['CROWN', 152]], cur = s3 > 0 ? 2 : s2 > 0 ? 1 : 0;
    R(c, 0, 96, W, 12, '#2a1e14');
    st.forEach(([w, x], i) => txt(c, w, x, 99, i === cur ? '#ffd23f' : '#6a5a48'));
  }

  // ---------- 6. Prescribed burn ----------
  function rxburn(c, t) {
    begin(c);
    const p = ph(t, 6400), A = p < 0.5, a = ease(seg(p, 0.04, 0.44)), b = seg(p, 0.52, 0.94);
    const hot = A ? 0 : seg(p, 0.5, 0.56);
    sky(c, mix('#86c4ec', '#e8965a', hot), mix('#dcf0f8', '#f6d08a', hot), 0, 88);
    if (A) { cloud(c, 40, 14, 28, CL_WHITE); cloud(c, 112, 22, 20, CL_WHITE); }
    else sun(c, 40, 16, 7, '#ffb040', t, '#ff8a2a');
    thermo(c, 6, 6, 24, A ? 0.2 : 0.9);
    if (A) snowflake(c, 14, 8, '#e8f6ff');
    ground(c, 88, '#5a8a3a', '#3a2a1a');
    const xf = A ? 96 + a * 96 : 192, xw = A ? 0 : Math.min(112, b * 134);
    R(c, 96, 88, xf - 96, 3, '#3a3026');
    if (!A) R(c, 0, 88, Math.min(xw, 96), 3, '#1e1814');
    // ground fuel: litter tufts
    for (let x = 0; x < W; x += 2) {
      const left = x < 96;
      const has = left ? (A || x > xw) : x >= xf;
      if (has) R(c, x, 85 + (rnd(x) < 0.5 ? 0 : 1), 1, 3 + (left ? 1 : 0), (x % 4) ? '#8a6a3a' : '#a88a4a');
    }
    // treated stand marker line
    for (let y = 30; y < 88; y += 4) R(c, 96, y, 1, 2, '#ffffff');
    for (let i = 0; i < 12; i++) { const x = 4 + i * 8; const burnt = !A && x < xw - 2; tree(c, burnt ? 'snag' : 'spruce', x, 89, 17 + (i * 5) % 6, null, i); }
    for (let i = 0; i < 6; i++) tree(c, 'pine', 106 + i * 15, 89, 22 + (i * 3) % 4, null, i);
    if (A && a > 0 && a < 1) {
      for (let j = 0; j < 3; j++) fl(c, xf - 2 - j * 5, 89, 4 + (j % 2), t, j);
      person(c, xf - 18, 89, '#c0563a', true, true);
    }
    if (!A) {
      if (xw < 96) { for (let j = 0; j < 5; j++) lflame(c, xw - j * 6, 89, 18 + ((j * 3) % 5), 0.4, t, j); }
      else {
        const h = lerp(16, 3, seg(xw, 96, 112)) * (1 - seg(b, 0.82, 0.94));
        if (h > 2) for (let j = 0; j < 3; j++) lflame(c, xw - j * 6, 89, h * (1 - j * 0.15), 0.3, t, j);
      }
      if (xw > 4) smokeCol(c, Math.min(xw, 96) - 20, 70, 6, t, 4, '#3a3430', '#9a948c', 0.5);
    }
    // fuel bar (treated stand)
    R(c, 172, 4, 16, 50, PANEL); R(c, 173, 5, 14, 48, PANEL2);
    const fu = A ? 1 - 0.75 * a : 0.25;
    const fh = Math.round(44 * fu);
    R(c, 175, 51 - fh, 10, fh, mix('#3fae4a', '#e0322a', fu));
    R(c, 175, 51 - fh, 10, 1, '#ffffff');
    R(c, 174, 56, 12, 3, '#8a5a2b'); R(c, 174, 56, 12, 1, '#a8783a'); R(c, 185, 56, 1, 3, '#c89a52');
  }

  // ---------- 7. Regrowth: a simple, linear 0-60 year timeline ----------
  function regrowth(c, t) {
    begin(c);
    const p = ph(t, 10000), Y = 60 * seg(p, 0.08, 0.9);         // years since the fire
    const smoke = 1 - seg(p, 0, 0.1), green = seg(Y, 0.3, 3);
    sky(c, mix('#7fbfe6', '#a09890', smoke), mix('#d6edf5', '#d8c8b0', smoke), 0, 84);
    far(c, 80, mix('#6a9a8a', '#7a7068', smoke), 7);
    ground(c, 84, mix('#2a2420', '#5a9a3a', green), mix('#1c1410', '#3a2a1a', green), 90);
    if (green < 1) for (let i = 0; i < 40; i++) if (rnd(i + 5) > green) R(c, rnd(i) * 190, 84 + rnd(i + 9) * 5, 1, 1, '#8a8480');
    // snags fall over during the first ~15 years
    const snags = [20, 52, 88, 122, 158, 182];
    snags.forEach((x, i) => {
      const fall = 4 + i * 2.2;
      if (Y < fall) tree(c, 'snag', x, 85, 20 + (i * 7) % 8, null, i);
      else if (Y < 30) { R(c, x - 6, 83, 12, 2, '#2a221c'); R(c, x - 6, 83, 12, 1, '#3a302a'); }
    });
    if (p < 0.05) for (let i = 0; i < 12; i++) fl(c, 6 + i * 16, 86, (8 + (i * 5) % 6) * (1 - seg(p, 0.02, 0.05)), t, i);
    if (smoke > 0) for (let i = 0; i < 3; i++) smokeCol(c, 30 + i * 60, 80, 2, t, i * 7, '#6a6460', '#b8b2aa', 0.2, 3400);
    // fireweed: blooms in years 1-10, shaded out by year ~20
    const fw = seg(Y, 0.5, 2.5) * (1 - seg(Y, 10, 22));
    for (let i = 0; i < 24; i++) {
      const x = Math.round(4 + i * 8 + rnd(i) * 4), h = Math.round(fw * (5 + rnd(i + 30) * 4));
      if (h < 1) continue;
      R(c, x, 85 - h, 1, h, '#3f7a2e'); R(c, x - 1, 85 - Math.ceil(h / 2), 1, 1, '#5a9e3e'); R(c, x + 1, 85 - Math.ceil(h / 3), 1, 1, '#5a9e3e');
      if (h > 3) { R(c, x - 1, 85 - h - 1, 3, 2, '#e06aa8'); R(c, x, 85 - h - 2, 1, 1, '#f8a8d0'); }
    }
    // trees: aspen & birch resprout from roots in year 1 and shoot up fast; pine and spruce start as seedlings and grow slowly,
    // ending as the tallest trees of a mature mixed forest
    const TR = [[10, 'aspen'], [26, 'pine'], [40, 'aspen'], [54, 'spruce'], [68, 'pine'], [82, 'aspen'], [96, 'spruce'], [110, 'pine'], [124, 'aspen'], [138, 'spruce'], [152, 'pine'], [166, 'aspen'], [180, 'spruce']];
    TR.forEach(([x, kind], i) => {
      let h;
      if (kind === 'aspen') { if (Y < 1) return; h = lerp(3, 22 + (i % 3) * 2, 1 - (1 - seg(Y, 1, 18)) ** 2); }
      else { if (Y < 2) return; h = lerp(2, 32 + (i % 3) * 3, seg(Y, 2, 60) ** 1.15); }
      h = Math.round(h);
      if (h < 8) {
        const leaf = kind === 'aspen' ? ['#78bd52', '#5a9e3e'] : ['#2a663a', '#1b4c2c'];
        R(c, x, 85 - h, 1, h, '#5a3a20'); R(c, x - 1, 85 - h, 3, 1, leaf[0]); if (h > 4) R(c, x - 1, 85 - h + 2, 3, 1, leaf[1]);
        if (kind === 'aspen' && h > 3) { R(c, x + 3, 84 - (h >> 1), 1, (h >> 1) + 1, '#5a3a20'); R(c, x + 2, 84 - (h >> 1), 3, 1, leaf[0]); } // root suckers
      } else tree(c, kind, x, 85, h, null, i);
    });
    // cone inset during the fire's first year: heat opens the cones, seeds fall onto the ash
    if (p < 0.13) {
      R(c, 146, 4, 42, 40, '#5a6a62'); R(c, 147, 5, 40, 38, '#1e2c26');
      const o = seg(p, 0.0, 0.07), cx = 167;
      if (p < 0.07) { fl(c, cx - 8, 42, 6, t, 1); fl(c, cx + 8, 42, 7, t, 2); }
      R(c, cx, 8, 1, 4, '#5a3a20');
      for (let r = 0; r < 7; r++) {
        const y = 12 + r * 3, hw = [2, 3, 4, 4, 4, 3, 2][r], gap = Math.round(o * (r % 2 ? 2 : 1));
        R(c, cx - hw - gap, y, hw + 1, 2, r % 2 ? '#8a5a2b' : '#a8703a');
        R(c, cx + 1 + gap, y, hw, 2, r % 2 ? '#6a4020' : '#8a5a2b');
        if (o > 0.3) { R(c, cx - gap, y, gap, 2, '#2a1a10'); R(c, cx + 1, y, gap, 2, '#2a1a10'); }
        if (o < 0.5) R(c, cx - hw, y, 1, 1, '#c8b070');
      }
      for (let i = 0; i < 4; i++) {
        const a = seg(p, 0.04 + i * 0.015, 0.085 + i * 0.015);
        if (a > 0 && a < 1) { const sx = cx - 6 + i * 4 + Math.sin(a * 10 + i) * 2, sy = 30 + a * 10; R(c, sx, sy, 1, 1, '#3a2010'); R(c, sx + 1, sy - 1, 2, 1, '#d8c890'); }
      }
    }
    // stage label + year counter
    const stage = p < 0.05 ? 'FIRE' : Y < 1 ? 'ASH' : Y < 10 ? 'FIREWEED' : Y < 45 ? 'YOUNG FOREST' : 'MATURE FOREST';
    txt(c, 'YEAR ' + Math.floor(Y), 4, 4, '#ffffff', 1, '#2a3a32');
    txt(c, stage, 4, 12, '#ffd23f', 1, '#2a3a32');
    // linear timeline 0..60 years
    R(c, 0, 90, W, 18, PANEL);
    const X0 = 12, X1 = 168, yx = y => Math.round(lerp(X0, X1, y / 60));
    R(c, X0, 96, X1 - X0, 1, '#5a6a62');
    R(c, X0, 95, Math.max(0, yx(Y) - X0), 3, '#4f8f3a');
    for (let y = 0; y <= 60; y += 10) { const x = yx(y); R(c, x, 94, 1, 5, '#8a9a92'); txt(c, y, x - Math.floor(tw(y) / 2), 101, '#c8d8d0'); }
    txt(c, 'YR', 176, 101, '#8a9a92');
    const tx = yx(Y);
    for (let i = 0; i < 4; i++) R(c, tx - 3 + i, 91 + i, 7 - 2 * i, 1, '#ffd23f');
  }

  // ---------- 8. Fuel build-up ----------
  function fuel(c, t) {
    begin(c);
    const p = ph(t, 6400), g = seg(p, 0.02, 0.68), f = seg(p, 0.72, 0.92);
    sky(c, mix('#7fbfe6', '#c8502a', f), mix('#d6edf5', '#f0a050', f), 0, 86);
    far(c, 76, mix('#6a9a8a', '#8a5a40', f), 4);
    ground(c, 86, f > 0 ? '#3a3020' : '#4a7a30', '#3a2a1a');
    const xf = f * 230 - 20;
    for (let i = 0; i < 14; i++) { // dead logs on the ground
      const thr = 0.1 + rnd(i + 100) * 0.8; if (g < thr) continue;
      const x = Math.round(rnd(i + 200) * 160);
      R(c, x, 84, 7, 2, '#6a4a2a'); R(c, x, 84, 7, 1, '#8a6a3a'); R(c, x + 6, 84, 1, 2, '#a8885a');
    }
    const slots = [];
    for (let i = 0; i < 26; i++) slots.push({ x: 4 + i * 6.3 + rnd(i) * 3, thr: i % 4 === 0 ? 0 : 0.05 + rnd(i * 3 + 1) * 0.85, i });
    slots.sort((a, b) => a.thr - b.thr);
    slots.forEach(s => {
      if (g < s.thr) return;
      const h = Math.min(26, 10 + Math.round((g - s.thr) * 22) + (s.i % 3));
      const burnt = f > 0 && s.x < xf - 16;
      tree(c, burnt ? 'snag' : (s.i % 5 === 3 && g > 0.5 ? 'snag' : 'spruce'), s.x, 87, h, null, s.i);
    });
    if (f > 0) {
      for (let x = Math.max(-10, xf - 60); x < Math.min(W + 10, xf); x += 6) lflame(c, x, 88, 20 + ((x * 7) % 9) + (x > xf - 15 ? 6 : 0), 0.35, t, x);
      for (let i = 0; i < 6; i++) { const a = ((t / 2600) + i / 6) % 1; clump(c, xf - 40 + i * 6, 52 - a * 40, 4 + a * 6, mix('#3a3430', '#7a7068', a)); }
    }
    if (p > 0.92) smokeCol(c, 96, 80, 8, t, 2, '#3a3430', '#9a948c', 0.3);
    // year counter
    const yr = Math.round(g * 80);
    txt(c, 'YR', 4, 4, '#ffffff', 2, '#1a2a22');
    txt(c, yr, 24, 4, '#ffd23f', 2, '#1a2a22');
    // fuel bar
    R(c, 174, 4, 16, 80, PANEL); R(c, 175, 5, 14, 78, PANEL2);
    const fu = f > 0 ? 1 - f * 0.8 : 0.1 + 0.9 * g, fh = Math.round(72 * fu);
    R(c, 177, 80 - fh, 10, fh, mix('#3fae4a', '#e0322a', fu)); R(c, 177, 80 - fh, 10, 1, '#ffffff');
    R(c, 176, 86, 12, 3, '#8a5a2b'); R(c, 176, 86, 12, 1, '#a8783a');
  }

  // ---------- 9. Zombie fire ----------
  function zombie(c, t) {
    begin(c);
    const p = ph(t, 7600), melt = seg(p, 0.44, 0.58), pop = seg(p, 0.56, 0.74), ign = seg(p, 0.72, 0.96), sy = 42, tgx = 132;
    sky(c, mix('#7a8ea4', '#7fbfe6', melt), mix('#c4d0dc', '#d6edf5', melt), 0, sy);
    const cx = 56 + seg(p, 0, 0.56) * 56;
    if (pop > 0.25) { const rise = seg(pop, 0.25, 0.6); c.drawImage(ART.zombie(Math.floor(t / 200) % 2), cx - 10, Math.round(sy - 26 * rise)); }
    const snowy = melt < 0.5;
    [14, 36, tgx, 158, 178].forEach((x, i) => {
      const h = 22 + (i * 5) % 6, hit = x === tgx && ign > 0.25;
      tree(c, 'spruce', x, sy, h, hit ? pmix(ART.PAL.spruce.summer, ART.PAL.scorch, seg(ign, 0.25, 0.9)) : null, i);
      if (snowy && !hit) for (let y = 3; y < h - 2; y += 4) { const hw = Math.floor(y / h * h * 0.18); R(c, x - hw, sy - h - 1 + y, hw + 1, 1, '#f4f8fb'); }
    });
    // peat cross-section
    R(c, 0, sy, W, 54, '#3a2618');
    for (let y = sy + 5; y < sy + 52; y += 6) for (let x = 0; x < W; x += 2) if (rnd(x + y * 7) < 0.5) R(c, x, y + Math.round(Math.sin(x / 9 + y) * 1), 2, 1, '#4a3020');
    for (let i = 0; i < 8; i++) { const x = rnd(i + 3) * 190; for (let j = 0; j < 10; j++) R(c, x + j * (i % 2 ? 1 : -1) * 0.6, sy + 4 + j, 1, 1, '#5a4030'); }
    R(c, 0, 96, W, 12, '#5a5048'); for (let x = 0; x < W; x += 5) R(c, x + (x % 3), 99 + (x % 7), 2, 1, '#6e6458');
    // smoulder trail + embers
    R(c, 50, 58, cx - 50, 12, '#24160e');
    disc(c, cx, 64, 10, '#4a1c10'); disc(c, cx, 64, 6, '#6a2410');
    for (let i = 0; i < 16; i++) {
      const ex = cx + rnd(i) * 22 - 11, ey = 64 + rnd(i + 50) * 14 - 7, pu = (Math.sin(t / 180 + i * 1.7) + 1) / 2;
      R(c, ex, ey, 2, 2, pu > 0.7 ? '#ffd23f' : pu > 0.35 ? '#ff7a1a' : '#a8301a');
    }
    // snow / grass surface
    const sd = Math.round(7 * (1 - melt));
    R(c, 0, sy, W, 2, melt > 0.5 ? '#5a9a3a' : '#4a5a3a');
    if (sd > 0) { R(c, 0, sy - sd, W, sd, '#eef4f8'); R(c, 0, sy - sd, W, 1, '#ffffff'); for (let x = 0; x < W; x += 7) R(c, x, sy - 1, 3, 1, '#c8d8e4'); }
    // steam wisp through snow in winter
    if (p < 0.6) for (let i = 0; i < 4; i++) { const a = ((t / 1400) + i / 4) % 1; R(c, cx + Math.sin(a * 8) * 2, sy - sd - 2 - a * 16, 1 + (a < 0.5 ? 1 : 0), 1, mix('#9a9a9a', '#e0e0e0', a)); }
    // snowfall
    if (melt < 0.6) for (let i = 0; i < 28; i++) {
      const x = (rnd(i) * W + t / (60 + rnd(i + 9) * 60)) % W, y = (rnd(i + 3) * sy + t / 45) % (sy - 4);
      R(c, x, y, 1, 1, '#ffffff');
    }
    if (pop > 0) { fl(c, cx - 9, sy + 1, 4 + pop * 9, t, 1); fl(c, cx + 9, sy + 1, 3 + pop * 7, t, 2); }
    // the surface fire creeps through the dry spring grass and sets the nearest spruce alight
    if (ign > 0) {
      const fx = Math.round(lerp(cx + 12, tgx - 2, seg(ign, 0, 0.3)));
      R(c, cx + 9, sy, fx - cx - 9, 2, '#2a2018');
      fl(c, fx, sy + 1, 6, t, 3); if (fx > cx + 16) fl(c, fx - 6, sy + 1, 4, t, 4);
      const up = seg(ign, 0.25, 0.8), th = 26, fh = Math.round(up * th);
      for (let y = 0; y < fh; y += 5) fl(c, tgx + ((y / 5) % 2 ? 2 : -2), sy - y, 7 + (y % 3) + Math.round(up * 4), t, y + 11);
      if (up > 0.6) fl(c, tgx, sy - th + 6, 10 + up * 6, t, 13);
      if (up > 0.1) smokeCol(c, tgx + 2, sy - fh - 2, 5, t, 6, '#3a3430', '#8a847c', 0.4);
    }
    // season icon
    R(c, 3, 3, 13, 13, '#1e2c34');
    if (melt < 0.5) snowflake(c, 6, 6, '#cfeaff'); else sun(c, 9, 9, 2, '#ffd23f', t);
    // month bar: winter (blue) then spring (green)
    R(c, 20, 7, 60, 5, '#1e2c34'); R(c, 21, 8, 29, 3, '#5a8ac8'); R(c, 50, 8, 29, 3, '#5aa83a');
    R(c, 21 + Math.round(p * 57), 6, 1, 7, '#ffffff');
  }

  // ---------- 10. PyroCb ----------
  function pyrocb(c, t) {
    begin(c);
    const p = ph(t, 6000), g = ease(seg(p, 0.02, 0.5)), an = ease(seg(p, 0.35, 0.62));
    sky(c, mix('#6fb0e0', '#46566a', an), mix('#cfe6f2', '#b0a494', an), 0, 94);
    far(c, 90, '#3a5a50', 6);
    ground(c, 94, '#3a5a2a', '#2a2018');
    for (let i = 0; i < 32; i++) tree(c, 'spruce', 2 + i * 6, 95, 9 + (i * 3) % 4, null, i);
    const bx = 46, top = Math.round(92 - g * 70);
    for (let y = 92; y >= top; y -= 3) {
      const hg = 92 - y, r = Math.round(4 + hg * 0.15), ox = Math.round(Math.sin(y * 0.15 + t / 400) * 2 + hg * 0.06);
      const col = mix('#5a4a44', '#e8eaee', cl(hg / 60, 0, 1));
      for (const [d, k] of [[-0.55, 0.75], [0.6, 0.7], [0, 0.85]]) billow(c, bx + ox + d * r + (rnd(y * 3 + d * 9) - 0.5) * 3, y + (rnd(y + d) - 0.5) * 3, r * k, y > 78 ? mix(col, '#c8501a', (y - 78) / 26) : col);
    }
    if (an > 0) { // anvil: the cloud top hits the stable layer and spreads out flat, mostly downwind
      const x0 = Math.round(bx - 8 - an * 14), x1 = Math.round(bx + 10 + an * 96), ay = top - 1;
      const AV = ['#ffffff', '#eef1f5', '#d6dbe3', '#b4bbc6', '#959daa', '#7e8694'];
      for (let x = x0; x <= x1; x++) {
        const u = (x - x0) / (x1 - x0), stem = Math.exp(-(((x - bx - 4) / 16) ** 2));
        const th = Math.max(2, Math.round(an * (3 + 15 * Math.pow(1 - u, 1.3) * Math.min(1, u * 3.5) + 4 * stem)));
        const yt = ay - 4 - (rnd(x >> 2) < 0.4 ? 1 : 0) + (u > 0.95 ? 1 : 0);
        const yb = yt + th + (th > 4 ? Math.round(Math.abs(Math.sin(x * 0.45)) * 1.6) : 0);
        for (let y = yt; y <= yb; y++) {
          const d = y - yt, fromB = yb - y, rel = d / Math.max(1, yb - yt);
          let k = d === 0 ? 0 : rel < 0.3 ? 1 : rel < 0.6 ? 2 : 3;
          if (fromB === 0) k = 5; else if (fromB === 1) k = 4;
          if (u < 0.03 && k < 2) k = 2;
          R(c, x, y, 1, 1, AV[k]);
        }
        // mammatus pouches hanging under the overhang
        if (u > 0.25 && u < 0.7 && an > 0.6 && (x - x0) % 7 === 3) { R(c, x - 1, yb + 1, 3, 1, AV[4]); R(c, x, yb + 2, 1, 1, AV[5]); R(c, x - 1, yb + 1, 1, 1, AV[3]); }
      }
      // billows on the anvil top over the updraft (overshooting top)
      if (an > 0.3) { const ox = bx + 2; disc(c, ox + 1, ay - 4, 4, AV[3]); disc(c, ox, ay - 5, 4, AV[1]); disc(c, ox - 1, ay - 6, 2, AV[0]); }
    }
    if (g > 0.2) for (let i = 0; i < 3; i++) {
      const span = Math.max(10, 92 - top - 10), ay = 88 - ((t / 14 + i * span / 3) % span);
      for (let k = 0; k < 3; k++) R(c, bx + 2 - k + Math.round((92 - ay) * 0.06), ay + k, 1 + 2 * k, 1, '#ffffff');
      R(c, bx + 2 + Math.round((92 - ay) * 0.06), ay + 3, 1, 3, '#ffffff');
    }
    for (let j = 0; j < 6; j++) fl(c, 26 + j * 8, 95, 8 + (j % 3) * 3, t, j);
    const st = [[0.62, 128, 1], [0.73, 104, 2], [0.84, 146, 3]];
    st.forEach(([ts, x, s]) => {
      if (p >= ts && p < ts + 0.04) { R(c, 0, 0, W, 2, '#ffffff'); bolt(c, x, top + 6, 92, s); }
      const gg = seg(p, ts + 0.02, ts + 0.3);
      if (gg > 0) { fl(c, x, 95, 3 + gg * 7, t, s); if (gg > 0.5) fl(c, x + 5, 95, 3 + gg * 4, t, s + 1); }
    });
  }

  // ---------- 11. Heat dome ----------
  function heat(c, t) {
    begin(c);
    const p = ph(t, 5600);
    let k = ease(seg(p, 0.02, 0.8)); if (p > 0.92) k = 1 - seg(p, 0.92, 1);
    sky(c, mix('#86c4ec', '#f0a860', k), mix('#dcf0f8', '#f8e0a0', k), 0, 88);
    sun(c, 176, 14, 5, '#ffd23f', t, '#ffb040');
    const cx = 84, cy = 88, rx = 72, ry = 74;
    c.globalAlpha = 0.12 + 0.3 * k;
    for (let y = cy - ry; y < cy; y++) { const hw = Math.round(rx * Math.sqrt(1 - ((cy - y) / ry) ** 2)); R(c, cx - hw, y, hw * 2, 1, '#ff7a1a'); }
    c.globalAlpha = 1;
    for (let a = 0; a <= Math.PI; a += 0.012) R(c, Math.round(cx + rx * Math.cos(a)) - 1, Math.round(cy - ry * Math.sin(a)) - 1, 2, 2, '#c0302a');
    txt(c, 'H', cx - 5, 22, '#ffffff', 3, '#8a2a1a');
    // sinking air
    for (let i = 0; i < 2; i++) { const x = cx + (i ? 30 : -32), y = 26 + ((t / 30 + i * 16) % 26); arrowV(c, x, y, 8, '#ffe0c0', 1); }
    ground(c, 88, mix('#5a9a3a', '#b09048', k), mix('#3a2a1a', '#5a3a20', k));
    const sp = pmix(ART.PAL.spruce.summer, DRYPAL, k * 0.9), as = pmix(ART.PAL.aspen.summer, DRYPAL, k * 0.85);
    for (let i = 0; i < 11; i++) { const x = 22 + i * 12; if (i % 3 === 1) tree(c, 'aspen', x, 89, 18 + (i % 2) * 3, as, i); else tree(c, 'spruce', x, 89, 18 + (i * 5) % 7, sp, i); }
    if (k > 0.2) for (let i = 0; i < 7; i++) {
      const x = 26 + i * 18, a = ((t / 1300) + i / 7) % 1, y = 84 - a * 36;
      for (let j = 0; j < 5; j++) R(c, x + ((j + Math.floor(t / 150)) % 2), y - j, 1, 1, '#fff0c0');
    }
    thermo(c, 174, 36, 46, 0.2 + 0.75 * k);
    const days = Math.floor(k * 7);
    for (let i = 0; i < days; i++) { R(c, 4 + i * 6, 4, 4, 4, '#ffd23f'); R(c, 4 + i * 6, 4, 4, 1, '#fff3b0'); }
  }

  // ---------- 12. Drought ----------
  function drought(c, t) {
    begin(c);
    const p = ph(t, 6400), d = ease(seg(p, 0.02, 0.62)), rain = seg(p, 0.8, 0.98);
    const wl = d * (1 - rain), sy = 38;
    sky(c, rain > 0 ? '#7a8a9a' : mix('#86c4ec', '#e8b070', wl), rain > 0 ? '#b0bcc8' : mix('#dcf0f8', '#f8dca0', wl), 0, sy);
    if (rain > 0) { cloud(c, 20, 8, 60, ['#6a7480', '#9aa4b0', '#c0c8d0']); cloud(c, 110, 10, 50, ['#6a7480', '#9aa4b0', '#c0c8d0']); }
    else sun(c, 22, 14, 4 + Math.round(d * 4), mix('#fff1a0', '#ff9a2a', d), t);
    const sp = pmix(ART.PAL.spruce.summer, DRYPAL, wl * 0.85);
    [44, 72, 136, 166].forEach((x, i) => tree(c, 'spruce', x, sy, 20 + (i * 5) % 6, sp, i));
    // soil layers
    const wty = Math.round(44 + wl * 50);
    R(c, 0, sy, W, 36, '#2e1e12');
    R(c, 0, sy, W, Math.min(wty, 74) - sy, mix('#3a2618', '#9a7a50', wl));
    for (let y = sy + 4; y < 74; y += 5) for (let x = 0; x < W; x += 3) if (rnd(x * 3 + y) < 0.35) R(c, x, y, 2, 1, y < wty ? mix('#4a3020', '#b08a5a', wl) : '#3a2618');
    R(c, 0, 74, W, 34, '#5a4e42');
    for (let i = 0; i < 30; i++) R(c, rnd(i) * 190, 76 + rnd(i + 4) * 30, 2, 1, '#7a6e60');
    c.globalAlpha = 0.45; R(c, 0, wty, W, H - wty, '#2f6fd0'); c.globalAlpha = 1;
    for (let x = 0; x < W; x += 4) R(c, x, wty + ((x / 4 + Math.floor(t / 200)) % 2), 3, 1, '#8fd3ff');
    // water-table marker
    R(c, 0, 40, 10, 68, '#14201a');
    for (let i = 0; i < 4; i++) R(c, 2 + i, wty - 3 + i, 7 - 2 * i, 1, '#8fd3ff');
    arrowV(c, 4, 44, Math.max(2, wty - 50), wl > 0.05 && rain === 0 ? '#5a8ac8' : '#14201a', 1);
    // surface
    R(c, 0, sy, W, 2, mix('#5a9a3a', '#b0904a', wl));
    if (wl > 0.3) {
      const cd = Math.round((wl - 0.3) / 0.7 * 20);
      [30, 58, 98, 120, 150, 180].forEach((x, i) => { for (let j = 0; j < cd; j++) R(c, x + ((Math.floor(j / 3) + i) % 2) - (j < 3 ? 1 : 0), sy + j, j < 3 ? 3 : 1, 1, '#1a120c'); });
    }
    // deep smoulder once peat is dry
    const sm = seg(p, 0.6, 0.66) * (1 - seg(p, 0.8, 0.9));
    if (sm > 0) {
      for (let i = 0; i < 10; i++) { const pu = (Math.sin(t / 160 + i * 2) + 1) / 2; R(c, 100 + rnd(i) * 24, 46 + rnd(i + 9) * 20, 2, 2, pu > 0.6 ? '#ffd23f' : pu > 0.3 ? '#ff7a1a' : '#a8301a'); }
      fl(c, 112, sy + 1, 3 + sm * 6, t);
    }
    if (rain > 0) for (let i = 0; i < 26; i++) { const x = rnd(i) * W, y = (rnd(i + 7) * sy + t / 6) % sy; R(c, x, y, 1, 3, '#a8c8f0'); }
  }

  // ---------- 13. Arson ----------
  function arson(c, t) {
    begin(c);
    const p = ph(t, 6400), gy = 80;
    sky(c, '#7fbfe6', '#d6edf5', 0, gy);
    far(c, 74, '#5f8f8a', 7);
    ground(c, gy, '#4f8f3a', '#3a2a1a');
    for (let i = 0; i < 6; i++) tree(c, 'spruce', 92 + i * 9, gy + 1, 16 + (i * 5) % 6, null, i);
    cabin(c, 12, gy + 1, null, 0); cabin(c, 32, gy + 1, ['#3a5a8a', '#2a4a6a', '#5a7aa8'], 1);
    let ax = null;
    if (p < 0.14) ax = lerp(-6, 62, p / 0.14); else if (p < 0.22) ax = 62; else if (p < 0.34) ax = lerp(62, -12, (p - 0.22) / 0.12);
    if (ax !== null) person(c, ax, gy + 1, '#3a3a3a', p < 0.22);
    const fx = 72, grow = seg(p, 0.2, 0.48), out = seg(p, 0.64, 0.84), s = grow * (1 - out);
    if (p > 0.23 && p < 0.92) smokeCol(c, fx, gy - 4, 5, t, 2, out > 0 ? '#c8c8c8' : '#4a4440', '#d0ccc6', 0.2);
    if (s > 0.02) { fl(c, fx, gy + 1, 3 + s * 7, t); if (s > 0.4) fl(c, fx + 5, gy + 1, 3 + s * 4, t, 2); }
    // lookout tower
    const tx = 166;
    R(c, tx - 8, 34, 1, gy - 34, '#6a4a2a'); R(c, tx + 8, 34, 1, gy - 34, '#6a4a2a');
    for (let y = 38; y < gy; y += 10) for (let i = 0; i < 16; i++) { if (y + Math.round(i * 10 / 16) >= gy) break; R(c, tx - 8 + i, y + Math.round(i * 10 / 16), 1, 1, '#8a6a3a'); R(c, tx + 8 - i, y + Math.round(i * 10 / 16), 1, 1, '#8a6a3a'); }
    R(c, tx - 11, 24, 23, 11, '#8a5a36'); R(c, tx - 13, 20, 27, 4, '#6a2a1a'); R(c, tx - 13, 20, 27, 1, '#9a4a2a');
    R(c, tx - 9, 27, 19, 5, '#ffe08a');
    const spot = seg(p, 0.32, 0.36);
    R(c, tx - 7, 28, 4, 3, '#f4f4ee'); R(c, tx - 7 + (spot > 0 ? 0 : 2), 29, 2, 2, '#1a1a1a');
    if (p > 0.34 && p < 0.55) {
      if (Math.floor(t / 200) % 2) txt(c, '!', tx - 2, 6, '#ffd23f', 2, '#5a3a00');
      const n = 26;
      for (let i = 0; i < n; i++) { if ((i + Math.floor(t / 100)) % 3) continue; const k = i / n; R(c, lerp(tx - 9, fx + 4, k), lerp(29, gy - 22, k), 1, 1, '#ffffff'); }
    }
    // crew
    if (p > 0.48) {
      const cx = lerp(200, 92, seg(p, 0.48, 0.62));
      person(c, cx, gy + 1, '#c0563a', false, true); person(c, cx + 10, gy + 1, '#c0563a', false, true);
      if (p > 0.62 && p < 0.86) for (let i = 0; i < 8; i++) { const a = ((t / 500) + i / 8) % 1; R(c, lerp(cx - 4, fx + 2, a), gy - 6 - Math.sin(a * Math.PI) * 9 + a * 4, 1, 1, i % 2 ? '#8fd3ff' : '#3b8bd9'); }
    }
    if (p > 0.86) check(c, fx - 4, gy - 22);
  }

  // ---------- 14. Aspen firebreak ----------
  function aspenD(c, t) {
    begin(c);
    const p = ph(t, 5600), f = seg(p, 0.03, 0.55), g = seg(p, 0.55, 0.85);
    const xf = lerp(-4, 98, f) + g * 14, ht = p < 0.55 ? 18 : lerp(15, 0, g);
    sky(c, '#86c0e0', '#e0ecd8', 0, 88);
    far(c, 76, '#6a9a8a', 8);
    ground(c, 88, '#4f8f3a', '#3a2a1a');
    if (xf > 0) R(c, 0, 88, xf, 3, '#1e1814');
    for (let i = 0; i < 12; i++) { const x = 4 + i * 8; tree(c, x < xf - 4 ? 'snag' : 'spruce', x, 89, 18 + (i * 5) % 7, null, i); }
    for (let i = 0; i < 5; i++) { const x = 106 + i * 10; tree(c, 'aspen', x, 89, 20 + (i * 3) % 5, x < xf ? ART.PAL.aspen.autumn : null, i); }
    for (let i = 0; i < 4; i++) tree(c, 'spruce', 162 + i * 8, 89, 18 + (i * 3) % 6, null, i + 4);
    if (ht > 0.8 && f > 0) for (let j = 0; j < 4; j++) lflame(c, xf - j * 6, 89, ht * (1 - j * 0.12), 0.35, t, j);
    if (xf > 10) smokeCol(c, Math.max(10, Math.min(xf, 100) - 24), 70, 6, t, 3, '#3a3430', '#9a948c', 0.4);
    // labelled gauge: water held in the leaves, broadleaf (aspen) vs needles (spruce)
    R(c, 104, 3, 85, 32, PANEL); R(c, 105, 4, 83, 30, PANEL2);
    disc(c, 112, 10, 3, '#3f7a2e'); disc(c, 111, 9, 2, '#78bd52'); R(c, 110, 8, 1, 1, '#b6e57c'); R(c, 113, 13, 1, 2, '#5a3a20'); drop(c, 116, 12, 2, '#3b8bd9');
    txt(c, 'LEAF WATER', 124, 7, '#cfe0d4');
    const lw = 0.85 + Math.sin(t / 400) * 0.03;
    txt(c, 'ASPEN', 108, 17, '#9ad46a'); R(c, 133, 16, 52, 7, '#0e1612'); R(c, 134, 17, Math.round(50 * lw), 5, '#3b8bd9'); R(c, 134, 17, Math.round(50 * lw), 1, '#8fd3ff');
    txt(c, 'SPRUCE', 108, 26, '#6aac5e'); R(c, 133, 25, 52, 7, '#0e1612'); R(c, 134, 26, 14, 5, '#c89a52'); R(c, 134, 26, 14, 1, '#e8c890');
    R(c, 0, 100, 100, 4, '#1b4c2c'); R(c, 100, 100, 56, 4, '#9ad46a'); R(c, 156, 100, 36, 4, '#1b4c2c');
    R(c, 0, 100, W, 1, '#123620');
  }

  // ---------- 15. Smoke ----------
  function smoke(c, t) {
    begin(c);
    const p = ph(t, 6400), hz = seg(p, 0.4, 0.85);
    sky(c, mix('#7fbfe6', '#b0a088', hz * 0.6), mix('#d6edf5', '#e0d0b0', hz * 0.6), 0, 88);
    sun(c, 176, 14, 5, mix('#fff1a0', '#e0402a', hz), t, mix('#ffe680', '#e06030', hz));
    far(c, 80, '#7a9a8a', 9);
    ground(c, 88, '#4f7a3a', '#3a2a1a');
    for (let i = 0; i < 9; i++) tree(c, 'spruce', 4 + i * 6, 89, 10 + (i * 3) % 4, null, i);
    const blds = [[138, 7, 16], [146, 8, 26], [155, 6, 14], [162, 9, 32], [172, 7, 20], [180, 8, 12], [186, 6, 18]];
    blds.forEach(([x, w, h], i) => {
      R(c, x, 89 - h, w, h, i % 2 ? '#5a6a7a' : '#4a5a6a'); R(c, x, 89 - h, 1, h, '#6a7a8a');
      for (let y = 89 - h + 3; y < 86; y += 4) for (let xx = x + 2; xx < x + w - 1; xx += 3) R(c, xx, y, 1, 2, rnd(xx * 5 + y) < 0.6 ? '#ffe08a' : '#2a3440');
    });
    for (let j = 0; j < 4; j++) fl(c, 14 + j * 7, 89, 6 + (j % 2) * 3, t, j);
    const n = 46;
    for (let i = 0; i < n; i++) {
      const e = i / n * 0.75, a = (p - e) / 0.42; if (a < 0 || a > 1) continue;
      const x = 24 + a * 160; let y = 84 - 62 * Math.min(1, a * 3.5) + Math.sin(a * 9 + i) * 3;
      if (x > 130) y += (x - 130) * 0.55;
      clump(c, x, y, 2 + a * 4, mix('#4a4038', '#a89a88', Math.min(1, a * 2)));
    }
    smokeCol(c, 22, 82, 5, t, 1, '#3a3430', '#6a625a', 0.6, 1800);
    if (hz > 0) for (let y = 20; y < 89; y++) for (let x = 112 + (y % 2); x < W; x += 2) if (rnd(x * 7 + y * 131) < hz * 0.55 * seg(y, 20, 50)) R(c, x, y, 1, 1, '#c0a888');
    R(c, 0, 96, W, 12, PANEL);
    for (let x = 32; x < 136; x += 4) R(c, x, 100, 2, 1, '#c8d8d0');
    arrowH(c, 136, 100, 6, '#c8d8d0', 1);
    txt(c, '1000S KM', 58, 102, '#ffd23f');
    R(c, 26, 98, 1, 6, '#ff7a1a'); R(c, 160, 98, 1, 6, '#8a9aaa');
  }

  // ---------- 16. FireSmart ----------
  function topTree(c, x, y, r, mid, light) { disc(c, x + 1, y + 1, r, '#0e2a16'); disc(c, x, y, r, mid); if (r > 2) disc(c, x - 1, y - 1, r - 2, light); }
  function dashedRect(c, x, y, w, h, col) {
    for (let i = 0; i < w; i += 4) { R(c, x + i, y, 2, 1, col); R(c, x + i, y + h - 1, 2, 1, col); }
    for (let i = 0; i < h; i += 4) { R(c, x, y + i, 1, 2, col); R(c, x + w - 1, y + i, 1, 2, col); }
  }
  function firesmart(c, t) {
    begin(c);
    const p = ph(t, 5000);
    R(c, 0, 0, W, H, '#16361f');
    for (let y = 2; y < H; y += 8) for (let x = 2 + ((y / 8) % 2) * 4; x < W; x += 8) topTree(c, x + Math.round(rnd(x * 3 + y) * 2), y, 4, '#1f5230', '#2f6e3e');
    // zone 3: reduced fuel (10–30 m)
    R(c, 44, 2, 124, 104, '#2c5a2c');
    for (let y = 10; y < 104; y += 16) for (let x = 52; x < 166; x += 16) if (!(x > 66 && x < 142 && y > 18 && y < 92)) topTree(c, x + Math.round(rnd(x + y) * 4), y, 3, '#2a663a', '#47864e');
    // zone 2: thinned (1.5–10 m)
    R(c, 68, 20, 76, 70, '#5a9a42');
    for (let i = 0; i < 40; i++) R(c, 68 + rnd(i) * 75, 20 + rnd(i + 3) * 69, 1, 1, '#6aac4f');
    [[76, 28], [134, 30], [78, 82], [136, 80]].forEach(([x, y]) => topTree(c, x, y, 2, '#3b8042', '#5fa058'));
    // zone 1: non-combustible (0–1.5 m)
    R(c, 90, 40, 32, 30, '#c8b898');
    for (let i = 0; i < 30; i++) R(c, 90 + rnd(i + 7) * 31, 40 + rnd(i + 11) * 29, 1, 1, '#a89878');
    // house (metal roof)
    R(c, 97, 47, 18, 16, '#3a3a40'); R(c, 98, 48, 16, 14, '#8a8e96'); R(c, 98, 54, 16, 2, '#6a6e76'); R(c, 98, 48, 16, 1, '#b0b4ba'); R(c, 109, 44, 3, 4, '#6a6a6a');
    dashedRect(c, 44, 2, 124, 104, '#e8f0e0'); dashedRect(c, 68, 20, 76, 70, '#ffffff'); dashedRect(c, 90, 40, 32, 30, '#ffffff');
    txt(c, '30M', 47, 5, '#e8f0e0'); txt(c, '10M', 71, 23, '#ffffff'); txt(c, '1.5M', 97, 64, '#3a3020');
    // fire in the forest on the left
    for (let y = 10; y < H; y += 14) for (let x = 6; x < 34; x += 10) fl(c, x + ((y / 14) % 2) * 5, y + 6, 7 + ((x + y) % 4), t, x + y);
    // embers
    for (let i = 0; i < 11; i++) {
      const a = ((p * 2) + i / 11) % 1, sx = 26, sy = 8 + i * 9, tx = 54 + rnd(i) * 104, ty = 8 + rnd(i + 40) * 92;
      if (i === 3) { /* one lands on the roof */ }
      const ex = i === 3 ? 106 : tx, ey = i === 3 ? 52 : ty;
      if (a < 0.55) { const k = a / 0.55; const x = lerp(sx, ex, k), y = lerp(sy, ey, k) - Math.sin(k * Math.PI) * 10; R(c, x, y, 2, 2, '#ff7a1a'); R(c, x, y, 1, 1, '#ffd23f'); R(c, x - 2, y + 1, 1, 1, '#a8301a'); }
      else if (a < 0.75) { const bl = Math.floor(t / 120 + i) % 2; R(c, ex, ey, 2, 2, bl ? '#ff7a1a' : '#a8301a'); }
      else { const k = (a - 0.75) / 0.25; R(c, ex - 1, ey - Math.round(k * 5), 3, 2, mix('#9a9a9a', '#d8d8d8', k)); R(c, ex, ey, 2, 2, '#3a3a3a'); }
    }
    arrowH(c, 4, 2, 14, '#ffffff', 1);
  }

  // ---------- 17. Water bomber ----------
  function plane(c, px, py, t) {
    const x = Math.round(px) - 11, y = Math.round(py) - 4;
    R(c, x, y, 3, 6, '#f2c230'); R(c, x, y, 3, 1, '#c0302a'); R(c, x - 1, y + 2, 6, 1, '#d8a820');
    R(c, x + 2, y + 4, 18, 4, '#f2c230'); R(c, x + 3, y + 8, 16, 1, '#c99a20'); R(c, x + 2, y + 6, 18, 1, '#c0302a');
    R(c, x + 20, y + 5, 2, 3, '#f2c230'); R(c, x + 17, y + 4, 3, 1, '#3b5a8a');
    R(c, x + 5, y + 2, 15, 2, '#d8a820'); R(c, x + 5, y + 2, 15, 1, '#f8d860');
    R(c, x + 8, y + 1, 3, 2, '#c99a20'); R(c, x + 14, y + 1, 3, 2, '#c99a20');
    const fr = Math.floor(t / 60) % 2;
    R(c, x + 11, y - 1 + fr, 1, 3, '#e8e8e8'); R(c, x + 17, y - 1 + fr, 1, 3, '#e8e8e8');
    R(c, x + 6, y + 9, 2, 1, '#c99a20'); R(c, x + 16, y + 9, 2, 1, '#c99a20');
  }
  function bomber(c, t) {
    begin(c);
    const p = ph(t, 6400);
    sky(c, '#7fbfe6', '#d6edf5', 0, 80);
    far(c, 76, '#5f8f8a', 10);
    R(c, 0, 80, 86, 28, '#2f6fa8'); R(c, 0, 80, 86, 1, '#8fd3ff');
    for (let i = 0; i < 12; i++) { const x = (rnd(i) * 80 + t / 60) % 80, y = 84 + rnd(i + 2) * 22; R(c, x, y, 4, 1, '#4f8fc8'); }
    R(c, 86, 80, 106, 28, '#3a2a1a'); R(c, 86, 80, 106, 2, '#4a7a30'); R(c, 84, 80, 2, 28, '#c8b070');
    const s = 1 - 0.8 * seg(p, 0.52, 0.68);
    for (let i = 0; i < 13; i++) { const x = 92 + i * 8; tree(c, x > 120 && x < 176 && s < 0.5 ? 'snag' : 'spruce', x, 82, 14 + (i * 5) % 5, null, i); }
    if (s > 0.25) smokeCol(c, 148, 66, 6, t, 4, '#3a3430', '#9a948c', 0.3);
    else smokeCol(c, 148, 72, 3, t, 4, '#c8c8c8', '#f0f0f0', 0.2);
    for (let j = 0; j < 7; j++) { const h = (10 + (j % 3) * 4) * s; if (h >= 3) fl(c, 124 + j * 8, 82, h, t, j); }
    if (p > 0.52 && p < 0.82) for (let i = 0; i < 6; i++) { const a = ((t / 900) + i / 6) % 1; clump(c, 126 + i * 9, 74 - a * 22, 2 + a * 3, mix('#d8dce0', '#ffffff', a)); }
    let px, py;
    if (p < 0.32) { const k = p / 0.32; px = lerp(-24, 78, k); py = lerp(58, 76, ease(seg(k, 0, 0.45))); }
    else if (p < 0.5) { const k = (p - 0.32) / 0.18; px = lerp(78, 120, k); py = lerp(76, 36, ease(k)); }
    else if (p < 0.68) { const k = (p - 0.5) / 0.18; px = lerp(120, 172, k); py = 36; }
    else { const k = (p - 0.68) / 0.32; px = lerp(172, 224, k); py = lerp(36, 12, k); }
    // scooping: the hull skims the lake and two small probes under the belly ram water into the tanks,
    // throwing a spray plume and leaving a white wake (no bucket: the CL-415 fills on the move)
    const skim = p > 0.14 && p < 0.315;
    if (skim) {
      const prx = Math.round(px) - 2;
      R(c, Math.max(0, prx - 46), 80, Math.min(46, prx), 1, '#e8f6ff');
      for (let x = Math.max(0, prx - 46); x < prx; x += 3) if (rnd(x + Math.floor(t / 120)) < 0.5) R(c, x, 81, 2, 1, '#bfe6ff');
      for (let i = 0; i < 30; i++) {
        const a = ((t / 520) + i / 30) % 1, hgt = 6 + rnd(i) * 9;
        const x = prx - 10 - a * (12 + rnd(i + 9) * 18), y = 80 - Math.sin(Math.min(1, a * 1.15) * Math.PI) * hgt * (0.6 + 0.4 * a);
        if (a < 0.65) { R(c, x + 1, y + 1, 2, 2, '#5fa8e0'); R(c, x, y, 2, 2, '#ffffff'); } else R(c, x, y, 1, 1, a < 0.8 ? '#bfe6ff' : '#5fa8e0');
      }
      R(c, prx - 13, 76, 4, 4, '#ffffff'); R(c, prx - 12, 79, 3, 1, '#8fd3ff'); R(c, prx - 16, 77, 3, 3, '#e8f6ff');
    }
    plane(c, px, py, t);
    if (skim) { const prx = Math.round(px) - 2; R(c, prx, 80, 1, 2, '#3a3a42'); R(c, prx + 1, 80, 1, 1, '#6a6a72'); R(c, prx - 2, 81, 5, 1, '#ffffff'); }
    // tank gauge
    const tank = p < 0.12 ? 0 : p < 0.32 ? (p - 0.12) / 0.2 : p < 0.5 ? 1 : p < 0.68 ? 1 - (p - 0.5) / 0.18 : 0;
    drop(c, 8, 9, 3, '#3b8bd9');
    R(c, 14, 4, 36, 8, PANEL); R(c, 15, 5, 34, 6, PANEL2); R(c, 15, 5, Math.round(34 * tank), 6, '#3b8bd9'); R(c, 15, 5, Math.round(34 * tank), 1, '#8fd3ff');
    if (skim) txt(c, 'SCOOP', 54, 6, '#ffffff', 1, '#2f5a78'); else if (p > 0.5 && p < 0.68) txt(c, 'DROP', 54, 6, '#ffffff', 1, '#2f5a78');
  }

  // ---------- 18. Initial attack ----------
  function ia(c, t) {
    begin(c);
    const p = ph(t, 5600);
    const lane = (y0, gy) => {
      for (let y = y0; y < gy; y += 3) R(c, 0, y, 128, Math.min(3, gy - y), mix('#7fbfe6', '#d6edf5', (y - y0) / (gy - y0)));
      R(c, 0, gy, 128, y0 + 52 - gy, '#3a2a1a'); R(c, 0, gy, 128, 2, '#4f8f3a');
    };
    lane(0, 44); lane(54, 98);
    // lane 1: caught early
    for (let i = 0; i < 14; i++) tree(c, 'spruce', 4 + i * 9, 45, 11 + (i * 3) % 4, null, i);
    const g1 = seg(p, 0.04, 0.22), out = seg(p, 0.3, 0.42), s1 = (0.3 + 0.7 * g1) * (1 - out);
    if (p > 0.04 && s1 > 0.05) fl(c, 50, 45, 3 + s1 * 4, t);
    if (out > 0 && p < 0.6) smokeCol(c, 50, 42, 2, t, 1, '#c8c8c8', '#f0f0f0', 0.1, 1500);
    if (p > 0.1) person(c, lerp(132, 60, seg(p, 0.1, 0.26)), 45, '#c0563a', false, true);
    if (p > 0.45) check(c, 46, 16);
    // lane 2: not caught
    const g2 = ease(seg(p, 0.04, 0.85)), L = 50 - g2 * 50, Rr = 50 + g2 * 80;
    for (let i = 0; i < 14; i++) { const x = 4 + i * 9; tree(c, g2 > 0.05 && x > L + 4 && x < Rr - 6 ? 'snag' : 'spruce', x, 99, 11 + (i * 3) % 4, null, i + 3); }
    if (g2 > 0.2) for (let i = 0; i < 5; i++) { const a = ((t / 2600) + i / 5) % 1; clump(c, lerp(L, Rr, (i + 0.5) / 5) + a * 10, 88 - a * 30, 2 + a * 4 + g2 * 2, mix('#3a3430', '#8a847c', a)); }
    if (p > 0.04) for (let x = L; x <= Rr; x += 6) { const edge = x < L + 8 || x > Rr - 8; fl(c, x, 99, (3 + g2 * 10) * (edge ? 1 : 0.7) + ((x * 7) % 3), t, x | 0); }
    R(c, 0, 52, 128, 2, PANEL);
    // stats panel: 3% of fires make 97% of area
    R(c, 128, 0, 64, H, PANEL);
    const k = 0.2 + 0.8 * ease(seg(p, 0, 0.45)), hk = Math.round(66 * k);
    [[3, 138], [97, 166]].forEach(([v, x]) => {
      R(c, x - 1, 87 - 66, 18, 68, '#0e1a14');
      const rh = Math.max(k > 0.05 ? 1 : 0, Math.round(hk * v / 100));
      R(c, x, 88 - hk, 16, hk - rh, '#5a6a62'); R(c, x, 88 - rh, 16, rh, '#e0322a');
      if (hk > 0) R(c, x, 88 - hk, 16, 1, '#8a9a92');
      if (k > 0.95) txt(c, v + '%', x + 8 - Math.floor(tw(v + '%') / 2), 13, '#e0322a');
    });
    igIcon(c, 140, 92, 'flame');
    mapIcon(c, 166, 92);
  }

  // ---------- 19. Climate ----------
  function climate(c, t) {
    begin(c);
    const p = ph(t, 6400);
    R(c, 0, 0, W, H, PANEL);
    const rows = [['1980', 4.6, 7.4], ['2000', 4.2, 7.8], ['2020', 3.6, 8.4], ['2040', 3.0, 9.2]];
    const M = 'JFMAMJJASOND', x0 = 52, cw = 11;
    for (let i = 0; i < 12; i++) txt(c, M[i], x0 + i * cw + 4, 4, i < 2 || i === 11 ? '#8fb8e0' : '#a8b8b0');
    let shown = 0;
    rows.forEach(([yr, s, e], r) => {
      const y = 16 + r * 22, k = ease(seg(p, r * 0.19 - 0.04, 0.12 + r * 0.19));
      if (k <= 0) return;
      shown += k;
      txt(c, yr, 30, y + 4, r === 3 ? '#a8b8b0' : '#e8f0e8');
      for (let i = 0; i < 12; i++) R(c, x0 + i * cw, y, cw - 1, 13, i < 3 || i > 9 ? '#2a4258' : '#2a4234');
      const mid = (s + e) / 2, ss = lerp(mid, s, k), ee = lerp(mid, e, k);
      const col = mix('#f08a24', '#e0322a', r / 3);
      R(c, x0 + ss * cw, y + 2, (ee - ss) * cw, 9, col); R(c, x0 + ss * cw, y + 2, (ee - ss) * cw, 1, mix(col, '#ffffff', 0.4));
      if (r === 3) for (let i = 0; i < 4; i++) R(c, x0 + ss * cw + 4 + i * 20, y + 4, 4, 1, '#ffffff'); // projection hatching
      if (k > 0.9 && r > 0) { arrowH(c, Math.round(x0 + rows[r - 1][1] * cw), y + 6, Math.round((rows[r - 1][1] - s) * cw), '#ffd23f', -1); arrowH(c, Math.round(x0 + rows[r - 1][2] * cw), y + 6, Math.round((e - rows[r - 1][2]) * cw), '#ffd23f', 1); }
      if (k > 0.5) mflame(c, Math.round(x0 + mid * cw) - 2, y + 3);
    });
    thermo(c, 10, 10, 82, 0.15 + 0.2 * shown);
  }

  // ---------- 20. Mosaic ----------
  const MCOL = { young: '#9ad46a', mid: '#4f8f55', old: '#1b4c2c' };
  function mosaic(c, t) {
    begin(c);
    const N = 18, step = Math.floor(t / 540), sub = (t % 540) / 540, cw = 16, chh = 18, cols = 9, rows = 6;
    const cnt = { young: 0, mid: 0, old: 0 };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const id = j * cols + i, base = (id * 7 + j * 5 + Math.floor(rnd(id) * 3)) % N, age = (base + step) % N;
      const x = i * cw, y = j * chh;
      const cls = age < 2 ? 'burn' : age < 6 ? 'young' : age < 12 ? 'mid' : 'old';
      if (cls !== 'burn') cnt[cls]++;
      if (age === 0) {
        R(c, x, y, cw, chh, '#3a1a10');
        fl(c, x + 5, y + 16, 9, t, id); fl(c, x + 11, y + 16, 7 + Math.round(sub * 3), t, id + 1);
      } else if (age === 1) {
        R(c, x, y, cw, chh, '#2a2420');
        for (let k = 0; k < 6; k++) R(c, x + rnd(id + k) * 15, y + rnd(id + k + 9) * 17, 1, 1, '#7a7470');
        if (sub < 0.6) R(c, x + 7, y + 6 - Math.round(sub * 6), 2, 2, '#8a8480');
      } else if (cls === 'young') {
        R(c, x, y, cw, chh, '#6aa84f');
        for (let k = 0; k < 7; k++) R(c, x + 1 + rnd(id * 3 + k) * 13, y + 1 + rnd(id * 5 + k) * 15, 2, 2, k % 2 ? '#e06aa8' : '#9ad46a');
      } else if (cls === 'mid') {
        R(c, x, y, cw, chh, '#3a7a3a');
        for (let k = 0; k < 4; k++) topTree(c, x + 3 + (k % 2) * 8 + Math.round(rnd(id + k) * 2), y + 4 + Math.floor(k / 2) * 9, 2, '#4f8f55', '#6aac5e');
      } else {
        R(c, x, y, cw, chh, '#123620');
        for (let k = 0; k < 4; k++) topTree(c, x + 4 + (k % 2) * 8, y + 4 + Math.floor(k / 2) * 9, 3, '#1b4c2c', '#2a663a');
      }
      R(c, x + cw - 1, y, 1, chh, 'rgba(0,0,0,0.25)'); R(c, x, y + chh - 1, cw, 1, 'rgba(0,0,0,0.25)');
    }
    // balance panel
    R(c, 144, 0, 48, H, PANEL);
    const tot = cnt.young + cnt.mid + cnt.old || 1;
    ['young', 'mid', 'old'].forEach((k, i) => {
      const x = 150 + i * 14, h = Math.round(70 * cnt[k] / tot * 1.6);
      R(c, x - 1, 18, 12, 72, '#0e1a14'); R(c, x, 89 - h, 10, h, MCOL[k]); R(c, x, 89 - h, 10, 1, mix(MCOL[k], '#ffffff', 0.4));
    });
    // icons: young sprout, mid tree, old tree
    R(c, 154, 96, 1, 4, '#5a3a20'); R(c, 153, 95, 3, 1, '#9ad46a'); R(c, 152, 97, 1, 1, '#e06aa8');
    R(c, 168, 98, 1, 3, '#5a3a20'); disc(c, 168, 95, 2, '#4f8f55');
    R(c, 182, 99, 1, 3, '#5a3a20'); disc(c, 182, 95, 3, '#1b4c2c');
    check(c, 162, 6);
  }

  // ---------- 21. Peatlands ----------
  function peat(c, t) {
    begin(c);
    const p = ph(t, 6400), dry = ease(seg(p, 0.04, 0.4)), burn = seg(p, 0.3, 0.62), wet = ease(seg(p, 0.64, 0.86));
    const wl = dry * (1 - wet), sy = 38, wty = Math.round(40 + wl * 44);
    const fire = burn * (1 - seg(p, 0.64, 0.74));
    sky(c, mix('#86c4ec', '#c8a880', fire * 0.7), mix('#dcf0f8', '#e8d8b8', fire * 0.7), 0, sy);
    [30, 54, 148, 172].forEach((x, i) => tree(c, 'spruce', x, sy, 12 + (i * 5) % 6, pmix(ART.PAL.spruce.summer, DRYPAL, wl * 0.5), i));
    for (let x = 0; x < W; x += 5) R(c, x, sy - 2, 3, 2, mix('#7a9a3a', '#a89050', wl));
    // peat layers
    for (let y = sy; y < 100; y += 4) R(c, 0, y, W, 4, mix(mix('#4a3020', '#1e140c', (y - sy) / 62), '#9a7a50', y < wty ? wl * 0.7 : 0));
    R(c, 0, 100, W, 8, '#5a5048');
    // carbon dots (stored C)
    const ex0 = 90, ex1 = 150, eaten = burn * (1 - wet * 0.2);
    for (let i = 0; i < 70; i++) {
      const x = 4 + rnd(i) * 184, y = sy + 4 + rnd(i + 99) * 56;
      const inFire = x > ex0 && x < ex1 && y < wty && y < sy + 4 + eaten * 30;
      if (inFire) continue;
      R(c, x, y, 2, 2, '#0e0a06'); R(c, x, y, 1, 1, '#3a3a3a');
    }
    // ditch draining (left)
    R(c, 8, sy, 12, 24, '#1e140c'); R(c, 9, sy + 24 - Math.round(20 * (1 - wl)), 10, Math.round(20 * (1 - wl)) + 1, '#2f6fd0');
    if (wet > 0) { R(c, 6, sy - 6, 16, 8, '#8a5a2b'); R(c, 6, sy - 6, 16, 1, '#a8783a'); for (let i = 0; i < 4; i++) R(c, 8 + i * 4, sy - 5, 1, 6, '#6a4020'); }
    // water table
    c.globalAlpha = 0.42; R(c, 0, wty, W, 100 - wty, '#2f6fd0'); c.globalAlpha = 1;
    for (let x = 0; x < W; x += 4) R(c, x, wty + ((x / 4 + Math.floor(t / 200)) % 2), 3, 1, '#8fd3ff');
    // smouldering + carbon release
    if (fire > 0) {
      for (let i = 0; i < 16; i++) { const pu = (Math.sin(t / 160 + i * 1.9) + 1) / 2, ey = sy + 4 + rnd(i + 3) * Math.max(4, Math.min(wty - sy - 4, eaten * 30)); R(c, ex0 + rnd(i) * (ex1 - ex0), ey, 2, 2, pu > 0.6 ? '#ffd23f' : pu > 0.3 ? '#ff7a1a' : '#a8301a'); }
      fl(c, 110, sy + 1, 3 + fire * 5, t, 1); fl(c, 132, sy + 1, 3 + fire * 4, t, 2);
    }
    if (burn > 0 && p < 0.8) for (let i = 0; i < 6; i++) {
      const a = ((t / 2200) + i / 6) % 1, x = ex0 + 6 + i * 9 + Math.sin(a * 6 + i) * 3, y = sy - 4 - a * 30;
      disc(c, x, y, 3, mix('#5a5450', '#a8a29a', a)); txt(c, 'C', x - 1, y - 2, '#1a1410');
    }
    if (wet > 0 && wet < 1 && p < 0.86) for (let i = 0; i < 4; i++) { const a = ((t / 900) + i / 4) % 1; disc(c, 104 + i * 9, sy - 2 - a * 14, 2, '#e8eef0'); }
    // carbon store meter
    R(c, 176, 2, 14, 36, PANEL); const chh = Math.round(24 * (1 - 0.35 * burn));
    R(c, 178, 34 - chh, 10, chh, '#3a3a3a'); R(c, 178, 34 - chh, 10, 1, '#8a8a8a'); txt(c, 'C', 181, 3, '#ffffff');
  }

  // ---------- 22. Fuel close-up: black spruce (ladder fuels -> crown fire) ----------
  function f_spruce(c, t) {
    begin(c);
    const p = ph(t, 6400), gy = 94, tx = 84, th = 76;
    const arrive = seg(p, 0, 0.24), climb = seg(p, 0.26, 0.56), crownK = seg(p, 0.56, 0.66);
    const torch = p >= 0.56 && p < 0.86, after = p >= 0.84;
    const heat = cl(arrive * 0.25 + climb * 0.35 + (p >= 0.56 ? 0.4 : 0), 0, 1) * (after ? 0.4 : 1);
    sky(c, mix('#7fbfe6', '#c0683a', heat), mix('#d6edf5', '#f2b070', heat), 0, gy);
    far(c, gy - 4, mix('#6a9a8a', '#7a5a48', heat), 21);
    const bg = pmix(ART.PAL.spruce.summer, ART.PAL.haze2, 0.5);
    [[14, 30], [36, 38], [128, 34], [144, 26]].forEach(([x, h], i) => tree(c, 'spruce', x, gy + 1, h, bg, i + 4));
    // moss + needle litter
    R(c, 0, gy, W, H - gy, '#3a2a1a');
    for (let x = 0; x < W; x += 2) { R(c, x, gy, 2, 1, (x >> 1) % 3 ? '#5a8a3a' : '#6aa040'); R(c, x, gy + 1, 2, 1, '#4a6a2a'); if (rnd(x) < 0.5) R(c, x, gy - 1, 1, 1, '#7aa848'); }
    for (let x = 0; x < W; x += 3) R(c, x + (x % 2), gy + 3 + (x * 7) % 9, 2, 1, '#4a3622');
    const xs = Math.round(p < 0.26 ? lerp(-14, tx + 4, ease(arrive)) : lerp(tx + 4, 170, seg(p, 0.26, 0.8)));
    if (xs > 6) { R(c, 0, gy - 1, xs - 6, 3, '#1e1814'); for (let x = 1; x < xs - 6; x += 5) R(c, x, gy, 1, 1, '#6a6460'); }
    // the big spruce: green sprite, scorched from the bottom up as fire climbs
    const imgG = ART.spruce(th, ART.PAL.spruce.summer, 2), imgS = ART.spruce(th, ART.PAL.scorch, 2);
    const iw = imgG.width, ih = imgG.height, dx = tx - (iw >> 1), dy = gy - th;
    c.drawImage(imgG, dx, dy);
    const ch = p < 0.56 ? climb * th * 0.42 : th * 0.42 + crownK * th * 0.6;
    const burnH = after ? th + 3 : Math.max(0, ch - 8);
    if (burnH > 0) { const sr = Math.max(0, Math.round(ih - burnH - 3)); c.drawImage(imgS, 0, sr, iw, ih - sr, dx, dy + sr, iw, ih - sr); }
    const hwAt = y => Math.floor(cl((y - dy) / th, 0, 1) * 33 * 0.425);
    // dead lower branches = ladder fuels
    for (let j = 0; j < 7; j++) {
      const y = gy - 3 - j * 4, side = j % 2 ? 1 : -1, bx = tx + side * (hwAt(y) - 2), len = 6 - (j >> 1), hy = gy - y;
      for (let d = 0; d <= len; d++) {
        const px = bx + side * d, py = y + (d >> 1);
        let col = d % 2 ? '#8a8070' : '#a89c8a';
        if (ch > hy + 8 || after) col = '#2a201a'; else if (ch > hy - 2) col = (d + Math.floor(t / 90)) % 2 ? '#ff7a1a' : '#ffd23f';
        R(c, px, py, 1, 1, col); if (col === '#8a8070' || col === '#a89c8a') R(c, px, py + 1, 1, 1, '#5a5048');
      }
    }
    // surface fire in the moss and litter
    if (p < 0.84) for (let x = Math.max(-4, xs - 28); x <= xs; x += 5) fl(c, x, gy + 1, 4 + (((x * 7 + 300) % 3)) + (x > xs - 8 ? 2 : 0), t, x + 40);
    // flames climbing the ladder
    if (p >= 0.24 && p < 0.56) {
      const top = gy - Math.max(4, ch);
      for (let y = gy; y >= top + 5; y -= 5) {
        const band = y - top; if (band > 24) continue;
        const hw = hwAt(y);
        fl(c, tx - hw + 2, y, 7 + (y % 3), t, y); fl(c, tx + hw - 2, y, 7 + ((y + 1) % 3), t, y + 3);
        if (band < 14) fl(c, tx, y, 6, t, y + 7);
      }
    }
    // crown fire: the whole tree torches
    if (torch) {
      const f = 1 - seg(p, 0.78, 0.86), topY = gy - ch;
      for (let y = gy - 4; y > topY + 6; y -= 6) {
        const hw = hwAt(y), hg = (10 + ((y * 3) % 5)) * f;
        if (hg >= 3) { fl(c, tx - Math.round(hw * 0.5), y, hg, t, y); fl(c, tx + Math.round(hw * 0.5), y, hg, t, y + 2); fl(c, tx, y - 2, hg + 4, t, y + 5); }
      }
      const tall = (14 + crownK * 22) * f; if (tall >= 3) fl(c, tx, Math.round(topY + 12), tall, t, 5);
      for (let i = 0; i < 12; i++) { const a = ((t / 1300) + i / 12) % 1; R(c, tx - 10 + Math.round(rnd(i) * 20 + a * 30), Math.round(topY + 4 - a * 40), 1, 1, a < 0.4 ? '#ffd23f' : a < 0.7 ? '#ff7a1a' : '#a8301a'); }
    }
    if (p > 0.3 && !after) smokeCol(c, tx + 6, Math.round(gy - ch - 2), 5, t, 3, '#3a3430', '#8a847c', 0.6);
    if (after) {
      smokeCol(c, tx, dy + 8, 3, t, 5, '#6a6460', '#b8b2aa', 0.3);
      for (let i = 0; i < 6; i++) if ((Math.floor(t / 160) + i) % 3) R(c, tx - 8 + i * 3, gy - 1, 1, 1, i % 2 ? '#ff7a1a' : '#a8301a');
    }
    // stage panel: surface -> ladder -> crown
    const on = [p < 0.86, climb > 0.02 && p < 0.86, torch];
    const ON = '#ff7a1a', OFF = '#46564e';
    R(c, 156, 4, 34, 100, PANEL); R(c, 157, 5, 32, 98, PANEL2);
    // crown icon
    tree(c, 'spruce', 172, 34, 24, on[2] ? pmix(ART.PAL.spruce.summer, ART.PAL.scorch, 0.5) : ART.PAL.spruce.summer, 1);
    if (on[2]) { fl(c, 169, 26, 8, t, 1); fl(c, 175, 22, 10, t, 2); }
    arrowV(c, 171, 44, 6, on[2] ? ON : OFF, -1);
    // ladder icon: rungs light up as fire climbs
    R(c, 165, 46, 2, 24, '#a8885a'); R(c, 166, 46, 1, 24, '#7a5a30'); R(c, 177, 46, 2, 24, '#a8885a'); R(c, 178, 46, 1, 24, '#7a5a30');
    for (let i = 0; i < 5; i++) {
      const y = 66 - i * 5, litR = on[1] && (p >= 0.56 || climb * 5 > i + 0.3);
      R(c, 167, y, 10, 1, litR ? '#ffd23f' : '#c8a870'); R(c, 167, y + 1, 10, 1, litR ? '#d8501a' : '#6a4a2a');
    }
    arrowV(c, 171, 80, 6, on[1] ? ON : OFF, -1);
    // surface icon: moss and litter
    R(c, 160, 92, 26, 3, '#6a4a2a'); R(c, 160, 92, 26, 1, '#8a6a3a'); for (let x = 161; x < 186; x += 3) R(c, x, 90, 1, 2, '#6aa040');
    if (on[0] && p > 0.02) { fl(c, 165, 92, 5, t, 1); fl(c, 172, 92, 6, t, 2); fl(c, 179, 92, 5, t, 3); }
  }

  // jack pine drawn for the close-up: tall straight trunk, short side branches ending in clumpy needle tufts
  const JP = ['#10261a', '#1a4428', '#2a6234', '#3b8042', '#5fa058'];
  const JP_TUFTS = [[1, 1, 5, 4], [-7, 8, 6, 4], [7, 10, 7, 4], [-1, 15, 5, 3], [-14, 17, 6, 4], [13, 20, 7, 4], [3, 24, 6, 3], [-9, 28, 7, 3], [15, 31, 5, 3], [-2, 34, 5, 3]];
  const jpTrunkX = (tx, gy, y) => tx + Math.round(Math.sin((gy - y) * 0.035) * 1.2);
  function jpTuft(c, x, y, rx, ry, s) {
    for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx - 1; xx <= rx + 1; xx++) {
      const d = (xx * xx) / (rx * rx) + (yy * yy) / (ry * ry), jag = (rnd(s * 37 + xx * 5 + yy * 11) - 0.5) * 0.5;
      if (d > 1 + jag) continue;
      const rel = xx / rx + yy / ry;
      let k = 2; if (rel < -0.4) k = 3; if (rel < -1.0 && d < 0.8) k = 4; if (rel > 0.5) k = 1; if (yy === ry || (d > 0.85 && rel > 0)) k = Math.min(k, 1);
      if (rnd(s * 13 + xx * 7 + yy * 3) < 0.08) k = Math.max(1, k - 1);
      R(c, x + xx, y + yy, 1, 1, JP[k]);
    }
    // needle tips poking out of the clump
    for (let i = 0; i < 4; i++) { const a = rnd(s * 3 + i) * Math.PI * 2; R(c, x + Math.round(Math.cos(a) * (rx + 1)), y + Math.round(Math.sin(a) * (ry + 1)), 1, 1, i % 2 ? JP[3] : JP[2]); }
  }
  function jackPine(c, tx, gy, top) {
    // trunk: 3 px wide below, 2 px in the crown; lit left edge, bark flecks, a few dead stubs (self-pruned)
    for (let y = top + 4; y <= gy; y++) {
      const x = jpTrunkX(tx, gy, y), wide = y > top + 30;
      R(c, x - 1, y, 1, 1, '#c0784a'); R(c, x, y, 1, 1, '#8a4a2a'); if (wide) R(c, x + 1, y, 1, 1, '#5e3018');
      if (y % 4 === 0) R(c, x, y, 1, 1, '#6a3a20');
      if (y % 7 === 3) R(c, x - 1, y, 1, 1, '#a8643a');
    }
    [[-1, 0.55], [1, 0.68], [-1, 0.8]].forEach(([sd, k]) => { const y = Math.round(lerp(top, gy, k)), x = jpTrunkX(tx, gy, y); R(c, sd < 0 ? x - 3 : x + 2, y, 2, 1, '#6a5a4a'); R(c, sd < 0 ? x - 4 : x + 4, y - 1, 1, 1, '#6a5a4a'); });
    // branches first, then tufts (back to front: top first)
    JP_TUFTS.forEach(([ox, oy, rx], i) => {
      if (ox === 1) return;
      const ty = top + oy, sx = jpTrunkX(tx, gy, ty + 4), ex = tx + ox, n = Math.abs(ex - sx);
      for (let j = 0; j <= n; j++) { const bx = sx + Math.sign(ex - sx) * j, by = ty + 4 - Math.round(j * 3 / Math.max(1, n)); R(c, bx, by, 1, 1, j < n / 2 ? '#7a4424' : '#5e3018'); }
    });
    JP_TUFTS.forEach(([ox, oy, rx, ry], i) => jpTuft(c, tx + ox, top + oy, rx, ry, i + 3));
  }
  // small curved serotinous cone on a branch: closed (resin-sealed, grey-brown) or open (scales flared)
  function jpCone(c, x, y, sd, open) {
    if (open < 0.5) {
      R(c, x, y, 2, 3, '#7a6448'); R(c, x + sd, y + 2, 1, 2, '#6a5438'); R(c, x, y, 1, 1, '#a8906a'); R(c, x + (sd > 0 ? 1 : 0), y + 3, 1, 1, '#4e4030');
      R(c, x + (sd > 0 ? 0 : 1), y + 1, 1, 1, '#e8dca0');
    } else {
      R(c, x - 1, y, 4, 4, '#5a3418'); R(c, x - 1, y, 1, 1, '#c0905a'); R(c, x + 2, y, 1, 1, '#9a6a3a'); R(c, x - 1, y + 2, 1, 1, '#c0905a'); R(c, x + 2, y + 2, 1, 1, '#9a6a3a');
      R(c, x, y + 1, 2, 1, '#9a6a3a'); R(c, x, y + 3, 2, 1, '#9a6a3a');
    }
  }

  // ---------- 23. Fuel close-up: jack pine (bare trunk, cones open in heat) ----------
  function f_pine(c, t) {
    begin(c);
    const p = ph(t, 6400), gy = 96, tx = 52, th = 84;
    const fire = seg(p, 0.04, 0.44), xs = Math.round(lerp(-12, 118, fire)), burning = p > 0.04 && p < 0.47;
    const heat = ease(seg(p, 0.1, 0.4)) * (1 - seg(p, 0.6, 0.8));
    const open = ease(seg(p, 0.4, 0.55)), seedT = seg(p, 0.54, 0.84), sprout = seg(p, 0.82, 0.97);
    sky(c, mix('#86c4ec', '#d89060', heat * 0.6), mix('#dcf0f8', '#f4d0a0', heat * 0.6), 0, gy);
    far(c, gy - 4, mix('#6a9a8a', '#8a6a58', heat * 0.5), 31);
    R(c, 0, gy, W, H - gy, '#3a2a1a');
    for (let x = 0; x < 108; x++) { const b = x < xs - 4; R(c, x, gy, 1, 2, b ? ((x % 5) ? '#221a16' : '#6a6460') : ((x % 4) ? '#8a6a3a' : '#a8803e')); if (!b && x % 3 === 0) R(c, x, gy - 1, 1, 1, '#6aa040'); }
    // tall, bare (self-pruned) trunk, so ground fire cannot climb into the open crown
    jackPine(c, tx, gy, gy - th);
    if (xs > tx + 4) { R(c, tx - 1, gy - 10, 3, 10, '#2a1e18'); R(c, tx - 1, gy - 10, 1, 10, '#4a3a30'); R(c, tx, gy - 12, 1, 2, '#2a1e18'); }
    // serotinous cones sit on the branches, just inside the tufts
    const cones = [[tx - 11, gy - th + 9, -1], [tx + 9, gy - th + 11, 1], [tx - 16, gy - th + 18, -1], [tx + 15, gy - th + 20, 1], [tx - 6, gy - th + 28, -1]];
    cones.forEach(([x, y, sd]) => jpCone(c, x, y, sd, open));
    // surface fire passes under the bare trunk
    if (burning) {
      for (let x = xs - 24; x <= xs; x += 5) fl(c, x, gy + 1, 6 + ((x * 7 + 300) % 3) + (x > xs - 8 ? 2 : 0), t, x + 50);
      if (Math.abs(xs - tx) < 14) fl(c, tx, gy + 1, 12, t, 9);
    }
    if (heat > 0.1) { // heat rising into the crown
      c.globalAlpha = 0.6;
      for (let i = 0; i < 8; i++) { const a = ((t / 900) + i / 8) % 1; R(c, tx - 14 + i * 4 + Math.round(Math.sin(a * 8 + i) * 1.5), Math.round(gy - 12 - a * 40), 1, 2, mix('#fff0c0', '#ffd890', a)); }
      c.globalAlpha = 1;
    }
    if (burning && xs > 10) smokeCol(c, Math.max(10, xs - 16), gy - 6, 4, t, 2, '#4a4440', '#a8a29a', 0.4);
    // seeds spin down onto the fresh ash, then sprout
    for (let i = 0; i < 8; i++) {
      const [sx, sy] = cones[i % 5], lx = 8 + i * 12, k = seg(seedT, i * 0.06, i * 0.06 + 0.5);
      if (k <= 0) continue;
      if (k < 1) {
        const x = Math.round(lerp(sx, lx, k) + Math.sin(k * 12 + i) * 2), y = Math.round(lerp(sy + 3, gy - 1, k)), fr = Math.floor(t / 100 + i) % 2;
        R(c, x, y, 1, 1, '#3a2010'); R(c, fr ? x + 1 : x - 2, y - 1, 2, 1, '#e0d0a0');
      } else if (sprout <= 0) R(c, lx, gy - 1, 1, 1, '#3a2010');
      else { const h = 1 + Math.round(sprout * 4); R(c, lx, gy - h, 1, h, '#4f8f3a'); if (h >= 3) { R(c, lx - 1, gy - h, 3, 1, '#6aac5e'); R(c, lx - 1, gy - h + 1, 1, 1, '#2a663a'); } }
    }
    // close-up inset of one cone
    const ix = 110, iy = 4, iw = 79, ih = 100, ccx = 140, y0 = 22;
    R(c, ix, iy, iw, ih, '#3a4a42'); R(c, ix + 1, iy + 1, iw - 2, ih - 2, mix('#1e2c26', '#3a2418', heat));
    R(c, ix + 1, 14, 52, 3, '#7a4a2a'); R(c, ix + 1, 14, 52, 1, '#a86a3e'); R(c, ix + 1, 16, 52, 1, '#4e2e18');
    for (let i = 0; i < 6; i++) { R(c, ix + 3 + i * 3, 9 + (i % 2), 1, 5, i % 2 ? '#2a663a' : '#47864e'); R(c, ix + 4 + i * 3, 11, 1, 3, '#1b4c2c'); }
    R(c, ccx, 17, 2, 5, '#6a3a20'); R(c, ccx, 17, 1, 5, '#8a5a30');
    // the cone: curved and lopsided, scales sealed shut with resin; in heat the resin melts and the scales flare open
    const HW = [3, 4, 5, 6, 6, 6, 6, 5, 4, 3, 2], CLO = ['#a8987a', '#86745a', '#5e4e3a', '#3e3226'], OPN = ['#d8a868', '#a87440', '#7a4a24', '#3a2414'];
    const pc = CLO.map((col, i) => mix(col, OPN[i], open)), gap = Math.round(open * 1.6);
    HW.forEach((hw, r) => {
      const cxr = ccx + 1 - Math.round(7 * (r / 10) ** 2), y = y0 + r * (3 + gap), hl = (r > 3 ? hw - 1 : hw) + Math.round(open * 2), hr = hw + Math.round(open * 2);
      if (gap > 0) { R(c, cxr - 2, y + 3, 4, gap, '#2a1a10'); if (seedT < 0.6 && r > 1 && r < 9 && open > 0.4) { R(c, cxr - 3, y + 3, 1, 1, '#3a2010'); R(c, cxr - 2, y + 3, 3, 1, '#d8c890'); } }
      for (let px = cxr - hl; px < cxr + hr; px++) {
        const u = px - cxr + 40 + (r % 2) * 2, qq = u % 4, right = px >= cxr;
        for (let d = 0; d < 3; d++) {
          let k = d === 0 ? 0 : d === 1 ? 1 : 2; if (right) k = Math.min(3, k + 1);
          if (qq === 3) k = open > 0.3 ? 3 : 2; else if (open < 0.3 && d === 2) k = right ? 2 : 1;
          let col = pc[k];
          if (open < 0.3 && qq === 3 && d === 1 && rnd(px * 7 + r) < 0.5) col = '#e8dca0';
          R(c, px, y + d, 1, 1, col);
        }
      }
      if (open > 0.3) { R(c, cxr - hl - 1, y - 1, 2, 1, pc[0]); R(c, cxr + hr - 1, y - 1, 2, 1, pc[1]); }
    });
    thermo(c, 178, 14, 56, 0.1 + 0.85 * heat);
    if (heat > 0.05) {
      fl(c, 124, 101, 4 + heat * 8, t, 1); fl(c, 140, 101, 5 + heat * 10, t, 2); fl(c, 156, 101, 4 + heat * 7, t, 3);
      c.globalAlpha = 0.6;
      for (let i = 0; i < 6; i++) { const a = ((t / 800) + i / 6) % 1; R(c, 124 + i * 6 + Math.round(Math.sin(a * 8 + i) * 1.5), Math.round(86 - a * 28), 1, 2, '#ffe0a0'); }
      c.globalAlpha = 1;
    }
    if (heat > 0.35 && open < 0.7) for (let i = 0; i < 3; i++) { const a = ((t / 700) + i / 3) % 1, x = ccx - 5 + i * 6, y = Math.round(28 + i * 7 + a * 14); R(c, x, y, 1, 2, '#e8b040'); R(c, x, y, 1, 1, '#fff0a0'); }
    for (let i = 0; i < 5; i++) {
      const k = seg(seedT, i * 0.1, i * 0.1 + 0.5); if (k <= 0 || k >= 1) continue;
      const x = Math.round(ccx + (i % 2 ? 6 : -5) + (i - 2) * 8 * k + Math.sin(k * 10 + i) * 2), y = Math.round(lerp(30 + i * 5, 98, k)), fr = Math.floor(t / 100 + i) % 2;
      R(c, x, y, 2, 2, '#3a2010'); R(c, x, y, 1, 1, '#6a4020'); R(c, fr ? x + 2 : x - 3, y - 1, 3, 1, '#e0d0a0'); R(c, fr ? x + 2 : x - 3, y, 1, 1, '#b8a878');
    }
  }

  // ---------- 24. Fuel close-up: aspen & birch (fire drops to a creep) ----------
  function f_aspen(c, t) {
    begin(c);
    const p = ph(t, 6000), gy = 94;
    const xf = Math.round(lerp(34, 126, seg(p, 0, 0.6)));
    const hf = p < 0.62 ? 16 * (1 - ease(seg(xf, 38, 112))) : 0, out = hf < 1.5;
    sky(c, '#86c0e0', '#e0ecd8', 0, gy);
    far(c, gy - 6, '#6a9a8a', 8);
    R(c, 0, gy, W, H - gy, '#3a2a1a');
    for (let x = 0; x < W; x++) { const sp = x < 40, b = x < xf - 3; R(c, x, gy, 1, 2, sp ? (b ? '#1e1814' : ((x % 3) ? '#6a5030' : '#8a6a3a')) : (b ? ((x % 3) ? '#5a4a30' : '#6a5a38') : ((x % 4) ? '#5a9a3a' : '#6aac4f'))); }
    for (let x = 0; x < W; x += 3) R(c, x + (x % 2), gy + 3 + (x * 7) % 9, 2, 1, '#4a3622');
    // spruce stand on the left, already crowning
    const sf = 1 - seg(p, 0.22, 0.42);
    [[6, 46], [20, 52], [33, 42]].forEach(([x, h], i) => {
      tree(c, 'spruce', x, gy + 1, h, pmix(ART.PAL.spruce.summer, ART.PAL.scorch, 0.4 + 0.6 * (1 - sf)), i);
      if (sf > 0.1) for (let y = 6; y < h; y += 7) fl(c, x + ((y / 7) % 2 ? 2 : -2), gy - y + 4, (8 + (y % 4)) * sf + 2, t, y + i * 9);
    });
    if (sf > 0.1) smokeCol(c, 20, gy - 40, 5, t, 1, '#3a3430', '#8a847c', 0.5);
    // aspens: leafy crowns high above a bare white trunk, leaves full of water
    const AS = [[62, 60], [100, 64], [140, 58]];
    AS.forEach(([x, h], i) => {
      tree(c, 'aspen', x, gy + 1, h, null, i + 1);
      const cy = gy - h - 1 + Math.round(h * 0.32);
      if (i === 0) { // the first tree takes the hit: charred bark low on the trunk, scorched leaves on the fire side
        const dmg = seg(xf, 48, 72), chh = Math.round(dmg * 24);
        for (let y = 0; y < chh; y++) { const ragged = (y > chh - 5) && rnd(y + 3) < 0.5; if (!ragged) { R(c, x - 1, gy - y, 1, 1, y % 4 ? '#3a2a20' : '#5a4a40'); R(c, x, gy - y, 1, 1, y % 3 ? '#2a2018' : '#4a3a30'); R(c, x + 1, gy - y, 1, 1, '#1a1410'); } }
        const br = Math.round(Math.max(9, Math.round(h * 0.6)) * 0.42);
        for (let k = 0; k < 46; k++) {
          const xx = Math.round((rnd(k + 300) - 0.95) * br), yy = Math.round((rnd(k + 400) - 0.15) * br);
          if ((xx * xx + yy * yy * 1.4) > br * br * 0.8 || rnd(k + 500) > dmg) continue;
          R(c, x + xx, cy + yy, 2, 2, ['#b07a2a', '#8a5a1a', '#6a3a12', '#c8963a'][k % 4]);
        }
        if (dmg > 0 && dmg < 1 && !out) { fl(c, x, gy, 4 + dmg * 6, t, 31); fl(c, x + 2, gy - 4, 3 + dmg * 4, t, 32); }
        if (dmg >= 1 && p < 0.8) for (let k = 0; k < 3; k++) if ((Math.floor(t / 150) + k) % 3) R(c, x + (k & 1), gy - 2 - k * 4, 1, 1, k % 2 ? '#ff7a1a' : '#a8301a');
      }
      [[-6, -3], [4, -6], [-2, 4], [7, 2], [-9, 3]].forEach(([ox, oy], j) => { const b = (Math.floor(t / 260) + j + i * 2) % 5; if (b < 2) { R(c, x + ox, cy + oy, 1, 1, b ? '#8fd3ff' : '#e8f6ff'); R(c, x + ox, cy + oy + 1, 1, 1, '#3b8bd9'); } });
      // a flame tongue tries to climb the trunk but falls back
      if (!out && Math.abs(xf - x) < 10) { const tg = hf * 1.3 * (0.6 + 0.4 * Math.sin(t / 120 + i)); if (tg >= 3) fl(c, x + 1, gy, tg, t, i + 20); }
    });
    // green ground plants
    for (let x = 42; x < 168; x += 3) { const b = x < xf - 3; const h = 2 + ((x * 7) % 3); R(c, x, gy - h, 1, h, b ? '#7a6a3a' : '#4f8f3a'); R(c, x + 1, gy - h + 1, 1, 1, b ? '#8a7a48' : '#78bd52'); }
    // the fire front shrinks to a creep and goes out
    if (!out) {
      for (let j = 0; j < 4; j++) { const h = hf * (1 - j * 0.18); if (h >= 2) lflame(c, xf - j * 5, gy + 1, h, 0.3, t, j); }
      for (let x = Math.max(0, xf - 16); x < xf - 4; x += 3) if ((Math.floor(t / 140) + x) % 3) R(c, x, gy - 1, 1, 1, '#ff7a1a');
      if (xf > 44) for (let i = 0; i < 3; i++) { const a = ((t / 900) + i / 3) % 1; clump(c, xf - 2 + i * 3 + Math.round(a * 4), Math.round(gy - 6 - a * 14), 1 + Math.round(a), mix('#e8eef0', '#c8d4d8', a)); }
      smokeCol(c, Math.max(30, xf - 10), gy - 6, 4, t, 3, '#4a4440', '#b0aaa2', 0.4);
    } else if (p < 0.9) smokeCol(c, 112, gy - 2, 3, t, 4, '#b8b4ae', '#e8e6e2', 0.2, 3200);
    // flame-height meter: the dashed line is the height needed to reach the crowns
    R(c, 170, 6, 18, 90, PANEL); R(c, 171, 7, 16, 88, PANEL2);
    const hh = Math.round(70 * hf / 16);
    if (hh > 0) { const col = mix('#ffd23f', '#e0322a', hf / 16); R(c, 174, 84 - hh, 10, hh, col); R(c, 174, 84 - hh, 10, 1, mix(col, '#ffffff', 0.4)); R(c, 183, 84 - hh, 1, hh, mix(col, '#5a1a0a', 0.3)); }
    for (let x = 173; x < 186; x += 3) R(c, x, 22, 2, 1, '#9ad46a');
    disc(c, 179, 13, 4, '#3f7a2e'); disc(c, 178, 12, 3, '#5a9e3e'); R(c, 177, 11, 1, 1, '#9ad46a'); R(c, 179, 17, 1, 3, '#f2f0e6');
    pix(c, 175, 86, FL7, IGC);
  }

  // ---------- 25. Fuel close-up: peatland (smoulders underground) ----------
  function f_peat(c, t) {
    begin(c);
    const p = ph(t, 6400), sy = 32, wty = 70, xf = Math.round(lerp(20, 182, p));
    const dn = (1 - Math.cos(p * Math.PI * 4)) / 2, skyB = mix('#dcf0f8', '#34466a', dn);
    sky(c, mix('#86c4ec', '#16203a', dn), skyB, 0, sy);
    if (dn > 0.55) for (let i = 0; i < 14; i++) R(c, Math.round(rnd(i + 40) * W), Math.round(rnd(i + 80) * (sy - 8)), 1, 1, mix('#34466a', '#ffffff', (dn - 0.55) / 0.45));
    if (dn < 0.5) sun(c, 26, 10, 4, '#ffe680', t); else { disc(c, 26, 10, 4, '#a8a890'); disc(c, 25, 9, 3, '#f0f0dc'); R(c, 24, 8, 1, 1, '#ffffff'); }
    // layers: living moss, fibric, hemic, sapric peat, mineral soil
    const LAY = [[sy, 4, '#7a9a3a', '#a85a4a'], [sy + 4, 14, '#9a7444', '#b8925e'], [sy + 18, 22, '#6a4a2c', '#7a5a38'], [sy + 40, 22, '#3e2a1a', '#4e3622']];
    LAY.forEach(([y, h, b, f], li) => {
      R(c, 0, y, W, h, b); R(c, 0, y + h - 1, W, 1, mix(b, '#1a0e06', 0.25));
      for (let yy = y + 1; yy < y + h - 1; yy += 2) for (let x = (yy * 3) % 5; x < W; x += 5) if (rnd(x * 7 + yy * 13) < 0.55) R(c, x, yy, li ? 3 : 1, 1, f);
    });
    R(c, 0, 94, W, 14, '#6a6258'); for (let i = 0; i < 24; i++) R(c, Math.round(rnd(i + 5) * 188), 96 + Math.round(rnd(i + 9) * 10), 3, 2, i % 2 ? '#8a8276' : '#544c44');
    // water table
    c.globalAlpha = 0.4; R(c, 0, wty, W, 94 - wty, '#2f6fd0'); c.globalAlpha = 1;
    for (let x = 0; x < W; x += 4) R(c, x, wty + ((x / 4 + Math.floor(t / 200)) % 2), 3, 1, '#8fd3ff');
    // burned-out cavity behind the smoulder front; the surface sinks into it
    for (let x = 0; x < xf - 5; x++) {
      const bot = Math.min(sy + 18 + Math.round(4 * Math.sin(x * 0.21)) + (x < xf - 30 ? 4 : 0), wty - 3);
      R(c, x, sy, 1, 2, skyB); R(c, x, sy + 2, 1, 2, '#2a2420');
      R(c, x, sy + 4, 1, bot - sy - 6, (x + (x >> 2)) % 7 ? '#2e2018' : '#3e3028'); R(c, x, bot - 2, 1, 2, '#7a7470');
      if (x % 4 === 0) R(c, x, sy + 2, 1, 1, '#8a8480');
      if (x > xf - 34 && rnd(x * 5) < 0.2 && (Math.floor(t / 150) + x) % 3) R(c, x, bot - 3, 1, 1, '#a8301a');
    }
    // the glowing smoulder front (no flames)
    disc(c, xf, sy + 12, 8, '#5a2010'); disc(c, xf - 1, sy + 11, 6, '#8a3014'); disc(c, xf - 1, sy + 11, 3, '#c8501a');
    for (let i = 0; i < 16; i++) {
      const ex = xf + Math.round(rnd(i) * 16 - 8), ey = sy + 12 + Math.round(rnd(i + 50) * 14 - 7), pu = (Math.sin(t / 170 + i * 1.7) + 1) / 2;
      R(c, ex, ey, 1 + (i % 2), 1, pu > 0.7 ? '#ffd23f' : pu > 0.35 ? '#ff7a1a' : '#a8301a');
    }
    // surface: sphagnum and stunted spruce
    for (let x = xf - 4; x < W; x += 3) if (x >= 0) R(c, x, sy - 1, 2, 1, x % 2 ? '#8aaa48' : '#b8604a');
    [[40, 14], [76, 18], [112, 12], [150, 16], [176, 14]].forEach(([x, h], i) => tree(c, x < xf - 8 ? 'snag' : 'spruce', x, x < xf - 8 ? sy + 2 : sy, x < xf - 8 ? h - 4 : h, null, i));
    // thin smoke seeping out of the ground, day and night
    for (let i = 0; i < 7; i++) {
      const a = ((t / 1600) + i / 7) % 1, sx = Math.round(xf - 2 - i * 5 + Math.sin(a * 9 + i) * 1.5 + a * 6), sy0 = Math.round(sy - 1 - a * 22);
      if (sx < 0) continue;
      const col = mix('#8a8480', '#d8d4d0', a); R(c, sx, sy0, 1, 2, col); R(c, sx + 1, sy0 - 2, 1, 1, col);
    }
  }

  // ---------- 26. Fuel close-up: regrowth (fireweed burns fast but weakly) ----------
  function f_grass(c, t) {
    begin(c);
    const p = ph(t, 5200), gy = 86;
    const run = seg(p, 0.1, 0.42), xf = Math.round(lerp(-14, 214, run)), active = p > 0.1 && p < 0.44;
    const regrow = ease(seg(p, 0.46, 0.92)), started = p > 0.1;
    sky(c, '#86c4ec', '#e0ecd8', 0, gy);
    far(c, gy - 6, '#6a9a8a', 41);
    R(c, 0, gy, W, H - gy, '#3a2a1a');
    for (let x = 0; x < W; x++) R(c, x, gy, 1, 2, started && x < xf - 6 ? mix(x % 4 ? '#221a16' : '#5a5450', '#5a8a3a', regrow) : (x % 4 ? '#5a8a3a' : '#6a9a42'));
    for (let x = 0; x < W; x += 3) R(c, x + (x % 2), gy + 3 + (x * 7) % 15, 2, 1, '#4a3622');
    [[22, 26], [66, 30], [118, 22], [160, 28]].forEach(([x, h], i) => tree(c, 'snag', x, gy + 1, h, null, i));
    const plant = (x, i, s) => {
      const r = rnd(i + 17);
      if (r < 0.45) { // fireweed
        const h = Math.round((7 + rnd(i + 3) * 5) * s); if (h < 1) return;
        R(c, x, gy - h, 1, h, '#3f7a2e');
        for (let j = 1; j < h; j += 2) R(c, x + (j % 4 === 1 ? -1 : 1), gy - j, 1, 1, j % 4 === 1 ? '#5a9e3e' : '#2f6024');
        if (h >= 5 && s > 0.6) { R(c, x, gy - h - 3, 1, 4, '#e06aa8'); R(c, x - 1, gy - h - 1, 1, 2, '#f08ac0'); R(c, x + 1, gy - h, 1, 2, '#a83a78'); R(c, x, gy - h - 4, 1, 1, '#f8b8d8'); }
      } else if (r < 0.85) { // grass
        const h = Math.round((3 + rnd(i + 5) * 2) * s); if (h < 1) return;
        R(c, x, gy - h, 1, h, '#a8b048'); if (h > 1) R(c, x + 1, gy - h + 1, 1, h - 1, '#7a8a30'); R(c, x, gy - h, 1, 1, '#d8d870');
      } else { // seedling
        const h = Math.round(5 * s); if (h < 1) return;
        R(c, x, gy - h, 1, h, '#6a4a2a'); if (h > 1) R(c, x - 1, gy - h + 1, 3, 1, i % 2 ? '#2a663a' : '#78bd52'); if (h > 3) R(c, x - 1, gy - h + 3, 3, 1, i % 2 ? '#1b4c2c' : '#5a9e3e'); R(c, x, gy - h, 1, 1, i % 2 ? '#47864e' : '#9ad46a');
      }
    };
    for (let i = 0; i < 64; i++) {
      const x = 2 + i * 3 + Math.floor(rnd(i) * 2);
      if (started && x < xf - 6) { if (regrow < 0.6) { R(c, x, gy - 1, 1, 1, '#2a2420'); if (i % 3 === 0) R(c, x, gy - 2, 1, 1, '#3a302a'); } if (p >= 0.46) plant(x, i, 0.3 + 0.7 * regrow); }
      else if (!(active && x < xf + 1)) plant(x, i, 1);
    }
    if (active) {
      for (let x = xf - 10; x <= xf; x += 3) lflame(c, x, gy + 1, 5 + ((x * 5 + 300) % 3), 0.9, t, x + 30);
      for (let i = 0; i < 3; i++) R(c, xf - 30 - i * 12, gy - 14 - i * 3, 8, 1, '#ffffff');
    }
    if (started && p < 0.62) for (let i = 0; i < 5; i++) { const a = ((t / 1500) + i / 5) % 1, x = Math.min(xf, 200) - 14 - i * 9 + Math.round(a * 10); if (x > 0) clump(c, x, Math.round(gy - 6 - a * 20), 1 + Math.round(a * 2), mix('#8a8480', '#d0ccc6', a)); }
    arrowH(c, 6, 8, 26, '#ffffff', 1);
    // gauges: spread speed high, flame intensity low
    const k = ease(seg(p, 0.08, 0.24)) * (1 - ease(seg(p, 0.5, 0.58)));
    R(c, 130, 3, 59, 25, PANEL); R(c, 131, 4, 57, 23, PANEL2);
    for (let i = 0; i < 3; i++) { R(c, 134 + i, 8 + i, 1, 1, '#ffd23f'); R(c, 134 + i, 12 - i, 1, 1, '#ffd23f'); R(c, 138 + i, 8 + i, 1, 1, '#ffd23f'); R(c, 138 + i, 12 - i, 1, 1, '#ffd23f'); }
    R(c, 144, 8, 40, 5, '#0e1814'); const s1 = Math.round(40 * 0.9 * k); R(c, 144, 8, s1, 5, '#ffd23f'); R(c, 144, 8, s1, 1, '#fff3b0');
    pix(c, 135, 17, FL5, IGC);
    R(c, 144, 18, 40, 5, '#0e1814'); const s2 = Math.round(40 * 0.22 * k); R(c, 144, 18, s2, 5, '#ff7a1a'); R(c, 144, 18, s2, 1, '#ffb060');
  }


  // ground crew: two firefighters scrape a fireguard down to bare mineral soil; the surface fire reaches it and stops
  function crewD(c, t) {
    begin(c);
    const p = ph(t, 6400), gy = 84, dig = ease(seg(p, 0.05, 0.4)), adv = ease(seg(p, 0.2, 0.7)), out = seg(p, 0.72, 0.9);
    sky(c, '#8cc6ea', '#e6f2f4', 0, gy);
    far(c, gy - 18, '#5f8f6e');
    ground(c, gy, '#5a8a3a', '#3a2a1a');
    for (let i = 0; i < 6; i++) tree(c, 'spruce', 8 + i * 14, gy, 20 + (i * 7) % 9, null, i + 1);
    for (let i = 0; i < 4; i++) tree(c, 'spruce', 132 + i * 16, gy, 18 + (i * 5) % 8, null, i + 9);
    // the fireguard: a strip of bare mineral soil
    const lx = 100, lw = Math.round(20 * dig);
    R(c, lx, gy, lw, 3, '#a8845a'); R(c, lx, gy + 3, lw, 1, '#8a6a42');
    // the surface fire creeps in from the right, then dies at the line
    const front = Math.round(186 - adv * (186 - (lx + 21)));
    R(c, front, gy, 192 - front, 2, '#1e1814');
    if (out < 1) for (let x = front; x < 192; x += 5) lflame(c, x, gy, Math.round((4 + ((x * 3) % 4)) * (1 - out) * (x < front + 16 ? 1 : 0.6)), -0.3, t, x);
    if (out > 0) smokeCol(c, lx + 30, gy, 4, t, 3);
    // two crew members swing their tools
    for (let j = 0; j < 2; j++) { const x = 80 + j * 12 + Math.round(dig * 12), sw = Math.floor(t / 220 + j) % 2; person(c, x, gy, '#f2c230', false, true); R(c, x + 4, gy - 10 + sw * 2, 1, 9, '#8a5a2e'); R(c, x + 3, gy - 2 + sw * 2, 3, 1, '#b8bcc0'); }
    if (out >= 1) check(c, lx + 6, gy - 20);
  }

  // helitack: a helicopter dips its bucket in a lake (it fills), flies over and drops on the fire
  function heliD(c, t) {
    begin(c);
    const p = ph(t, 6400), gy = 84;
    sky(c, '#8cc6ea', '#e6f2f4', 0, gy);
    far(c, gy - 16, '#5f8f6e');
    ground(c, gy, '#5a8a3a', '#3a2a1a');
    for (let y = gy; y < gy + 8; y++) R(c, 6, y, 56 - (y - gy) * 2, 1, y === gy ? '#8fd0f0' : '#3d82bf');   // the lake
    for (let i = 0; i < 4; i++) tree(c, 'spruce', 130 + i * 15, gy, 18 + (i * 5) % 7, null, i + 4);
    const out = ease(seg(p, 0.74, 0.92));
    if (out < 1) for (let x = 128; x < 186; x += 6) lflame(c, x, gy, Math.round((7 + (x * 3) % 5) * (1 - out)), -0.2, t, x);
    if (out > 0) smokeCol(c, 156, gy, 4, t, 2);
    // flight path: hover over the lake, dip, climb, cross, drop, hold
    const k1 = ease(seg(p, 0.08, 0.2)), dip = Math.sin(Math.PI * seg(p, 0.2, 0.42)), k2 = ease(seg(p, 0.44, 0.66));
    const hx = Math.round(lerp(lerp(-20, 34, k1), 152, k2)), hy = 18, line = Math.round(30 + dip * 26);
    const fill = seg(p, 0.28, 0.4), tip = p > 0.68 && p < 0.86, left = tip ? 1 - seg(p, 0.68, 0.84) : fill;
    // helicopter
    R(c, hx - 6, hy, 13, 7, '#d8322a'); R(c, hx - 6, hy + 6, 13, 1, '#9a2220'); R(c, hx + 2, hy + 1, 4, 3, '#bfe6ff');
    R(c, hx - 18, hy + 2, 12, 2, '#c02a24'); R(c, hx - 19, hy - 1, 2, 5, '#c02a24'); R(c, hx - 5, hy + 8, 11, 1, '#3a3a3a');
    const r = Math.floor(t / 50) % 2; R(c, hx - (r ? 16 : 8), hy - 2, r ? 32 : 16, 1, '#e4e8ea'); R(c, hx, hy - 1, 1, 1, '#3a3a3a');
    // long line and bucket with its water level
    R(c, hx, hy + 9, 1, line - 9, '#2a2a2a');
    const by = hy + line; R(c, hx - 4, by, 9, 7, '#f08a24'); R(c, hx - 4, by, 9, 1, '#ffb050');
    const h = Math.round(left * 5); if (h > 0 && !tip) R(c, hx - 3, by + 6 - h, 7, h, '#5fb0ff');
    if (dip > 0.85) for (let i = 0; i < 5; i++) R(c, hx - 6 + Math.round(rnd(i + Math.floor(t / 90)) * 12), gy - 1 - Math.round(rnd(i * 7 + Math.floor(t / 90)) * 3), 1, 1, '#ffffff');
    if (tip) for (let y = by + 7; y < gy; y += 2) for (let i = 0; i < 4; i++) if (rnd(y * 13 + i + Math.floor(t / 60)) < 0.7) R(c, hx - 4 + Math.round(rnd(y + i * 31 + Math.floor(t / 60)) * 9) + Math.round((y - by) * 0.1), y, 1, 2, i % 2 ? '#bfe6ff' : '#5fb0ff');
    if (out >= 1) check(c, 156, gy - 26);
  }
  return {
    fwi, wind, spot, lightning, human, crown, rxburn, regrowth, fuel, zombie, pyrocb, heat, drought,
    arson, aspen: aspenD, crew: crewD, heli: heliD, smoke, firesmart, bomber, ia, climate, mosaic, peat,
    f_spruce, f_pine, f_aspen, f_peat, f_grass
  };
})();
