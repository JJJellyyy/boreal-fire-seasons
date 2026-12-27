// ---------- Boreal Fire Seasons: world rendering, camera, particles, event cinematics ----------
// The world is drawn at native pixel resolution (1 art pixel = 1 world pixel) and scaled to the screen by the camera.

const RENDER = (() => {
  const vrnd = Math.random, vpick = a => a[Math.floor(Math.random() * a.length)];   // looks only: never touch the dice of the rules
  const { mk, srand, P, PAL } = ART;
  let world, wx, terrain, tx, sizeKey = '';
  const view = document.getElementById('view'), vx = view.getContext('2d');
  let terrainVer = -1, terrainKey = '';
  const cam = { x: 0, y: 0, z: 1 }, camT = { x: 0, y: 0, z: 1 }, user = { x: 0, y: 0, z: 1.6 };
  let particles = [], floats = [], queue = [], cur = null, veil = new Set(), flash = 0, shake = 0;
  const settings = { camera: true, sides: false, anim: 'play' };   // sides: the forest goes on, mirrored, beside the map. anim: play, fast or skip
  const keys = new Set();                    // held pan keys (WASD / arrows)
  let batchIdx = 0, fast = false;             // events played in the current batch; fast-forward toggle
  const tileX = (x, y) => x * TW + (y & 1) * TW / 2, tileY = y => BOARD_Y + y * TH;   // top left of the 40 x 26 box around a hexagon's middle; its points stick out 4 px above and below
  const tcx = (x, y) => tileX(x, y) + TW / 2, tcy = y => BOARD_Y + y * TH + TH / 2;
  // ---------- hexagon shapes, pixel by pixel ----------
  const hexTop = (x, n = 0) => Math.floor(-4.33 + Math.abs(x + .5 - TW / 2) * .433 + n * 1.15);   // first row of column x, for a hexagon drawn n pixels inside its edge
  const inHex = (x, y) => x >= 0 && x < TW && y >= hexTop(x) && y < TH - hexTop(x);
  const hexArt = {};
  function hexImg(n, c, dash) {   // dash: [on, off] or nothing for a full line; 'fill' for a filled hexagon
    const key = n + c + (dash || ''); if (hexArt[key]) return hexArt[key];
    const [cv, x] = mk(TW, TH + 10), put = (i, px, py) => { if (!dash || i % (dash[0] + dash[1]) < dash[0]) P(x, px, py + 5, 1, 1, c); };
    if (dash === 'fill') { for (let i = n; i < TW - n; i++) P(x, i, hexTop(i, n) + 5, 1, TH - hexTop(i, n) * 2, c); return hexArt[key] = cv; }
    const pts = [], a = hexTop(n, n);
    for (let i = n; i < TW - n; i++) pts.push([i, hexTop(i, n)]);
    for (let j = a + 1; j < TH - a - 1; j++) pts.push([TW - 1 - n, j]);
    for (let i = TW - 1 - n; i >= n; i--) pts.push([i, TH - 1 - hexTop(i, n)]);
    for (let j = TH - a - 2; j > a; j--) pts.push([n, j]);
    pts.forEach(([px, py], i) => put(i, px, py)); return hexArt[key] = cv;
  }
  const hexLine = (t, n, c, dash) => wx.drawImage(hexImg(n, c, dash), tileX(t.x, t.y), tileY(t.y) - 5);
  const hexFill = (t, n, c) => hexLine(t, n, c, 'fill');
  // the outline around a group of tiles: every side where a tile in the group meets one that is not
  const SIDES = [0, 1, 2, 3, 4, 5].map(d => {   // the pixels of each side, clockwise from the top
    const out = [], up = d === 0 || d === 5, a = hexTop(0);
    if (d === 1 || d === 4) for (let y = a; y < TH - a; y++) out.push([d === 1 ? TW - 1 : 0, y]);
    else for (let i = 0; i < TW / 2; i++) { const x = d === 0 || d === 2 ? TW / 2 + i : i; out.push([x, up ? hexTop(x) : TH - 1 - hexTop(x)]); }
    return out;
  });
  function rim(inside, c, dash, w = 1, open = false) {   // open: also along the edge of the map
    for (const t of S.grid) if (inside(t)) SIDES.forEach((pts, d) => {
      const n = nbrAt(t, d); if (n ? inside(n) : !open) return; const X = tileX(t.x, t.y), Y = tileY(t.y), o = w >> 1;
      pts.forEach(([x, y], i) => { if (!dash || i % (dash[0] + dash[1]) < dash[0]) P(wx, X + x - o, Y + y - o, w, w, c); });
    });
  }
  const seasonKey = () => S.winter ? 'winter' : (season().k === 'boss' ? 'summer' : season().k);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];   // 4x4 ordered dithering
  const FONT = '"VT323", "Noto Sans SC", "Microsoft YaHei", "PingFang SC", sans-serif';

  function ensureSize() {
    const k = WORLD_W + 'x' + WORLD_H;
    if (k === sizeKey) return;
    const first = !sizeKey; sizeKey = k;
    [world, wx] = mk(WORLD_W, WORLD_H);
    [terrain, tx] = mk(WORLD_W, WORLD_H);
    terrainVer = -1; terrainKey = ''; bgKey = '';
    user.x = WORLD_W / 2; user.y = BOARD_Y + H * TH / 2;
    if (first) { cam.x = camT.x = user.x; cam.y = camT.y = user.y; cam.z = camT.z = user.z; }
    else { camT.x = user.x; camT.y = user.y; }
  }

  // ---------- terrain (cached, redrawn when the map changes) ----------
  // Ground is painted per pixel. Every pixel looks at the three nearest hexagons, weighs them, and takes the strongest kind of
  // ground. That rounds off corners and lets shores, bogs and burn scars run in natural curves instead of tile edges.
  const GROUND = {   // [dark, mid, light, highlight] per kind of ground and season
    spruce: { spring: ['#1f5a44', '#357c44', '#5a9c46', '#a4c45a'], summer: ['#1a4e40', '#2d6e40', '#4f8c40', '#98b44c'], autumn: ['#3a4a3c', '#6a6234', '#94783a', '#d0a048'] },
    pine: { spring: ['#3c7644', '#62944a', '#8cb050', '#ccd068'], summer: ['#36683e', '#5c8640', '#88a046', '#c8bc5a'], autumn: ['#66583a', '#947238', '#b88e42', '#e4b858'] },
    aspen: { spring: ['#2f8048', '#54a24a', '#86c252', '#c8e070'], summer: ['#28704a', '#489446', '#78b24a', '#bcd264'], autumn: ['#8a5434', '#b87838', '#d89a42', '#f8c860'] },
    grass: { spring: ['#4a9a4c', '#72b64e', '#a0cc58', '#dcea7c'], summer: ['#4c8e46', '#78a848', '#a8c052', '#e0dc74'], autumn: ['#a06c38', '#c88e40', '#e4ac50', '#fcd474'] },
    peat: { spring: ['#35584a', '#5a7244', '#7e8c48', '#b4aa5c'], summer: ['#345048', '#586a42', '#828446', '#b8a050'], autumn: ['#52443c', '#7e6038', '#a67e3e', '#d8aa50'] },
    town: { spring: ['#4a9a4c', '#70b050', '#98c65a', '#d0e078'], summer: ['#4a8c46', '#74a44a', '#9cb852', '#d4d470'], autumn: ['#8a6c3a', '#b08a42', '#cca24e', '#ecc868'] },
    burned: { spring: ['#17151f', '#262230', '#38303a', '#645660'] }, brk: { spring: ['#6a4436', '#8e6440', '#ac8250', '#d8ac6c'] },
    water: { spring: ['#0c3854', '#12546e', '#1f7486', '#62bcb8'] },
    snow: { spring: ['#c4d2dc', '#d8e3ea', '#e8f0f4', '#ffffff'] }, ice: { spring: ['#8fb4cc', '#a4c6da', '#b8d6e6', '#dceef6'] }, bog: { spring: ['#b8c6c8', '#ccd8d8', '#dee8e8', '#f6fafa'] }, ash: { spring: ['#6a6e72', '#90989e', '#bcc8d0', '#e8f0f4'] }
  };
  const KINDS = ['spruce', 'pine', 'aspen', 'grass', 'peat', 'town', 'burned', 'brk', 'water'], WATER = 8;
  const kindOf = t => Math.max(0, KINDS.indexOf(t.type));
  const NS = 240;   // tiling smooth noise, one table per feature size
  const noise = [5, 12, 30].map((cell, j) => {
    const n = NS / cell, r = srand(77 + j * 13), g = Array.from({ length: n * n }, () => r()), out = new Float32Array(NS * NS), sm = q => q * q * (3 - 2 * q);
    for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) {
      const gx = Math.floor(x / cell), gy = Math.floor(y / cell), fx = sm(x / cell - gx), fy = sm(y / cell - gy), a = (i, k) => g[((gy + k) % n) * n + (gx + i) % n];
      out[y * NS + x] = (a(0, 0) * (1 - fx) + a(1, 0) * fx) * (1 - fy) + (a(0, 1) * (1 - fx) + a(1, 1) * fx) * fy;
    }
    return out;
  });
  const nz = (j, x, y) => noise[j][(y % NS) * NS + x % NS];
  let groundC = null, gx2, foamC = [], foamX = [], gKeys = [], gKind = null, gSize = '';
  const charOf = t => t.fuel0 && isForest(t) ? clamp(1 - t.fuel / t.fuel0, 0, 1) : 0;
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  function groundPalette(k) {
    const wint = k === 'winter', W2 = { peat: 'bog', water: 'ice', burned: 'ash' };
    return KINDS.map(n => { const G = wint ? GROUND[W2[n] || 'snow'] : GROUND[n]; return (G[k] || G.spring).map(rgb); });
  }
  // ---------- rivers ----------
  // S.rivers holds the corners a river passes. Here they become one smooth, meandering line, and a map of how far every pixel is from the water.
  let rivKey = '', rivLines = [], rivD = null, rivSeen = [];
  function rivers() {
    const key = sizeKey + '|' + JSON.stringify(S.rivers || []); if (key === rivKey) return; rivKey = key; gKeys = [];
    rivLines = []; rivSeen = []; rivD = new Float32Array(WORLD_W * H * TH).fill(99);
    (S.rivers || []).forEach((R, ri) => {
      let p = R.map(([x, y]) => [x * TW / 2, y * TH / 6]);
      // into the lake at both ends, or off the map
      const ends = [[0, 1], [p.length - 1, p.length - 2]].map(([a, b]) => { const [x, y] = p[a]; let q = null, best = 1e9; for (const t of S.grid) if (t.type === 'water') { const cx = tcx(t.x, t.y), cy = tcy(t.y) - BOARD_Y, dd = Math.hypot(cx - x, (cy - y) * 1.5); if (dd < TW * .75 && dd < best) { best = dd; q = [x + (cx - x) * .7, y + (cy - y) * .7]; } } return q || [x + (x - p[b][0]), y + (y - p[b][1])]; });
      p = [ends[0], ...p, ends[1]];
      const r = srand(911 + ri * 37), jog = p.map((q, i) => i < 2 || i > p.length - 3 ? q : [q[0] + (r() - .5) * 5, q[1] + (r() - .5) * 4]);
      // the middles of the sides are fixed points; the corners only pull the line toward them
      const line = [], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let from = jog[0];
      for (let i = 1; i < jog.length; i++) { const last = i === jog.length - 1, to = last ? jog[i] : mid(jog[i], jog[i + 1]), c = jog[i]; for (let j = 0; j < 14; j++) { const q = j / 14; line.push([(1 - q) ** 2 * from[0] + 2 * q * (1 - q) * c[0] + q * q * to[0], (1 - q) ** 2 * from[1] + 2 * q * (1 - q) * c[1] + q * q * to[1]]); } from = to; }
      line.push(from); const L = line.map(([x, y], i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = Math.sin(i * .21 + ri * 2) * 1.5; return { x: x - (b[1] - a[1]) / n * m, y: y + (b[0] - a[0]) / n * m, w: 4.3 + Math.sin(i * .13 + ri) * .7 + (noise[0][(i * 5 + ri * 40) % NS] - .5) * 1.4, dx: (b[0] - a[0]) / n, dy: (b[1] - a[1]) / n }; });
      rivLines.push(L);
      for (const o of L) for (let y = Math.max(0, Math.floor(o.y - 12)); y <= Math.min(H * TH - 1, o.y + 12); y++) for (let x = Math.max(0, Math.floor(o.x - 12)); x <= Math.min(WORLD_W - 1, o.x + 12); x++) { const d = Math.hypot(x - o.x, (y - o.y) * 1.15) - o.w, j = y * WORLD_W + x; if (d < rivD[j]) rivD[j] = d; }
    });
  }
  // the places on the water that no tree hides: light plays there
  function seeRivers() {
    rivSeen = []; for (const L of rivLines) L.forEach((o, i) => { if (i % 2) return; const x = Math.round(o.x), y = Math.round(o.y) + BOARD_Y; if (kindAt(x, y) !== WATER) return; rivSeen.push({ ...o, x, y, i, open: !treesNow.some(q => q.by > y && q.y + q.img.height * .25 < y && Math.abs(q.x + q.img.width / 2 - x) < q.img.width * .36) }); });
  }
  function paintGround(k) {
    if (gSize !== sizeKey) { gSize = sizeKey; [groundC, gx2] = mk(WORLD_W, H * TH); foamC = []; foamX = []; for (let i = 0; i < 2; i++) { const [c, x] = mk(WORLD_W, H * TH); foamC.push(c); foamX.push(x); } gKeys = []; gKind = new Uint8Array(WORLD_W * H * TH); }
    rivers();
    const keysNow = S.grid.map(t => t.type + (t.beav ? 'b' : '') + k + (t.seed % 97)), dirty = new Set();
    for (const t of S.grid) if (keysNow[t.y * W + t.x] !== gKeys[t.y * W + t.x]) for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) if (inb(t.x + dx, t.y + dy)) dirty.add(tile(t.x + dx, t.y + dy));
    gKeys = keysNow;
    if (!dirty.size) return;
    const pal = groundPalette(k), wint = k === 'winter', kinds = S.grid.map(t => t.beav ? 9 : kindOf(t)), put = (n, w) => { if (n === 9) wgt[WATER] += w * 1.75; else wgt[n] += w; }, sm = q => q * q * (3 - 2 * q), wgt = new Float32Array(KINDS.length);
    const sand = (wint ? ['#c8d4dc', '#e4ecf0'] : ['#a8905e', '#cdb983']).map(rgb), singe = rgb(wint ? '#b4bcc2' : '#4e3e28'), foam = rgb(wint ? '#ffffff' : '#c8f0e4'), shoal = rgb(wint ? '#c4deea' : '#3f9c9a');
    const berm = (wint ? ['#ffffff', '#b8c4cc'] : ['#b8986a', '#5a4026']).map(rgb);
    for (const t of dirty) {
      // the first or last tile of a row also paints the half tile between it and the edge of the map
      const odd = t.y & 1, x0 = tileX(t.x, t.y) - (odd && !t.x ? TW / 2 : 0), wide = TW + ((odd ? !t.x : t.x === W - 1) ? TW / 2 : 0), y0 = t.y * TH, img = gx2.createImageData(wide, TH), f0 = foamX[0].createImageData(wide, TH), f1 = foamX[1].createImageData(wide, TH), D = img.data;
      for (let j = 0; j < TH; j++) for (let i = 0; i < wide; i++) {
        const px = x0 + i, py = y0 + j, o = (j * wide + i) * 4;
        const wob = (nz(1, px, py) - .5) * .5 + (nz(0, px, py) - .5) * .16, wob2 = (nz(1, px + 97, py + 51) - .5) * .55 + (nz(0, px + 40, py + 9) - .5) * .18;
        // the three hexagons whose middles form a triangle around this pixel, each weighing more the closer it is
        const gy = (py + .5) / TH - .5 + wob2, gx = (px + .5) / TW - .5 + wob - gy / 2, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy, far = fx + fy > 1;
        const kd = (q, r) => { const c = q + (r - (r & 1)) / 2; return kinds[clamp(r, 0, H - 1) * W + clamp(c, 0, W - 1)]; };
        const wa = sm(far ? fx + fy - 1 : 1 - fx - fy), wb = sm(far ? 1 - fy : fx), wc = sm(far ? 1 - fx : fy), ws = wa + wb + wc;
        wgt.fill(0); wgt[WATER] = -.04;
        put(far ? kd(ix + 1, iy + 1) : kd(ix, iy), wa / ws); put(kd(ix + 1, iy), wb / ws); put(kd(ix, iy + 1), wc / ws);   // a beaver pond floods a little more than its own tile
        let a = 0, b = -1; for (let q = 1; q < 9; q++) { if (wgt[q] > wgt[a]) { b = a; a = q; } else if (b < 0 || wgt[q] > wgt[b]) b = q; }
        let m = wgt[b] > 0 ? wgt[a] - wgt[b] : 1; const dith = BAYER[(py & 3) * 4 + (px & 3)] / 16, rd = rivD[py * WORLD_W + px] + (nz(0, px + 31, py + 87) - .5) * 1.6;
        if (rd < 0) { m = a === WATER ? Math.max(m, Math.min(1, -rd * .2)) : Math.min(1, .03 - rd * .2); if (a !== WATER) b = a; a = WATER; }
        else if (rd < 2.6 && a !== WATER) { b = WATER; m = Math.min(m, rd * .09 + (dith - .5) * .06); }   // sand and stones along the banks
        gKind[py * WORLD_W + px] = a;
        const big = nz(2, px, py) * .6 + nz(1, px + 13, py + 77) * .4, sp = ((px * 73856093) ^ (py * 19349663) ^ (px * py * 83492791)) >>> 0, r = (sp % 1000) / 1000;
        let tone = big + (dith - .5) * .16 > .57 ? 2 : big + (dith - .5) * .16 < .4 ? 0 : 1, col;
        if (r < .07) tone = Math.min(3, tone + 1); else if (r > .93) tone = Math.max(0, tone - 1);
        if (a === WATER) {
          const deep = m + (big - .5) * .3 + (dith - .5) * .12;
          col = m < .05 ? foam : deep < .22 ? shoal : pal[a][deep > .75 ? 0 : deep > .42 ? 1 : 2];
          if (r > .985 && m > .3) col = pal[a][3];
          if (!wint && m < .2) { const F = nz(0, px + 60, py) > .5 ? f0 : f1; if (m > .05 && m < .11) { F.data[o] = 190; F.data[o + 1] = 230; F.data[o + 2] = 244; F.data[o + 3] = 150; } }
        } else if (b === WATER && m < .3) col = sand[m < .12 ? 0 : 1];                                   // beach: wet sand, then dry
        else if (a === 6 && m < .16) col = dith > m * 5 ? singe : pal[a][1];                             // singed rim of a burn scar
        else if (b === 6 && m < .14) col = dith > .35 + m * 4 ? singe : pal[a][0];
        else if (a === 7 && m < .14) col = berm[(gy > iy + .5) === (gx > ix + .5) ? 0 : 1];                // earth pushed up at the sides
        else if (m < .16 && dith > .5 + m * 3) col = pal[b][tone];                                         // other borders blend into each other
        else col = pal[a][tone];
        D[o] = col[0]; D[o + 1] = col[1]; D[o + 2] = col[2]; D[o + 3] = 255;
      }
      gx2.putImageData(img, x0, y0); foamX[0].putImageData(f0, x0, y0); foamX[1].putImageData(f1, x0, y0);
    }
  }
  const kindAt = (x, y) => { x = Math.round(x); y = Math.round(y - BOARD_Y); return x < 0 || y < 0 || x >= WORLD_W || y >= H * TH || !gKind ? -1 : gKind[y * WORLD_W + x]; };
  // a pond with an irregular rim: rim colour, body and a glint
  function pool(cx, cy, rx, ry, rim, body, hi) {
    for (let y = -ry - 1; y <= ry + 1; y++) for (let x = -rx - 1; x <= rx + 1; x++) {
      const d = (x / (rx + .3)) ** 2 + (y / (ry + .3)) ** 2 + (nz(0, Math.round(cx + x) + 300, Math.round(cy + y) + 300) - .5) * .7;
      if (d < 1.35 && kindAt(cx + x, cy + y) === 4) P(tx, cx + x, cy + y, 1, 1, d > .95 ? rim : body);
    }
    P(tx, cx - Math.floor(rx * .5), cy - Math.max(0, ry - 1), Math.max(2, Math.round(rx * .8)), 1, hi);
  }
  // a fire still smouldering underground keeps the snow above it thin: wet, dark ground with a slushy rim
  function meltHole(t, me) {
    const cx = tcx(t.x, t.y), cy = tcy(t.y) + 3;
    for (let y = -11; y <= 9; y++) for (let x = -19; x <= 19; x++) {
      const px = Math.round(cx + x), py = Math.round(cy + y), d = (x / 17) ** 2 + (y / 9) ** 2 + (nz(0, px + 80, py + 200) - .5) * .9 + (nz(1, px + 20, py + 60) - .5) * .5;
      if (d > 1.1 || kindAt(px, py) !== me) continue;
      const v = nz(0, px + 11, py + 7) + (BAYER[(py & 3) * 4 + (px & 3)] / 16 - .5) * .3;
      P(tx, px, py, 1, 1, d > .96 ? '#ffffff' : d > .82 ? '#93a9b8' : d > .68 ? (v > .5 ? '#6f6a5e' : '#5a564c') : v > .62 ? '#4e3a28' : v > .4 ? '#38281c' : '#261a12');
    }
  }
  // the small things on the forest floor
  function drawGround(t, k) {
    const ox = tileX(t.x, t.y), oy = tileY(t.y), r = srand(t.seed), wint = k === 'winter', me = kindOf(t), G = (GROUND[t.type] || GROUND.grass)[k] || (GROUND[t.type] || GROUND.grass).spring;
    const spot = (n, fn, w = 3) => { for (let i = 0; i < n; i++) { const x = ox + 1 + Math.floor(r() * (TW - w - 1)), y = oy + 3 + Math.floor(r() * (TH - 4)); if (kindAt(x, y) === me && kindAt(x + w - 1, y) === me) fn(x, y, i); } };
    const tuft = (x, y, a, b) => { P(tx, x, y - 1, 1, 2, a); P(tx, x + 1, y - 2, 1, 3, b); P(tx, x + 2, y - 1, 1, 2, a); };
    const stone = (x, y) => { P(tx, x, y + 1, 4, 1, wint ? '#a8b8c4' : '#1e3018'); P(tx, x, y - 1, 3, 2, '#8c8c84'); P(tx, x + 1, y - 2, 2, 1, wint ? '#ffffff' : '#b0b0a6'); P(tx, x + 3, y, 1, 1, '#5c5c56'); };
    const log = (x, y, a = '#7a5636', b = '#4e341e', c = '#c8a070') => { P(tx, x, y, 7, 1, wint ? '#ffffff' : a); P(tx, x, y + 1, 7, 1, b); P(tx, x + 7, y, 1, 2, c); };
    // patches fade out toward a neighbour that is not in the same state, so they never end in a straight tile edge
    const fade = same => {   // 0 in the middle, rising toward every side with a different neighbour; outside the hexagon nothing is drawn
      const open = DIRV.filter((v, d) => { const n = nbrAt(t, d); return !(n && same(n)); });
      return (x, y) => { if (!inHex(x, y)) return 9; let f = 0; for (const [vx0, vy0] of open) f = Math.max(f, 1 - (.5 - (x + .5 - TW / 2) / TW * vx0 - (y + .5 - TH / 2) / TH * .866 * vy0) / .225); return f * .42; };
    };
    if (wint && t.type !== 'water' && t.type !== 'town') {
      spot(3, (x, y) => { const w = 7 + Math.floor(r() * 7); for (let j = 0; j < w; j++) { const yy = y - Math.round(Math.sin(j / w * Math.PI) * 2); if (kindAt(x + j, yy) !== me) continue; P(tx, x + j, yy, 1, 1, '#ffffff'); P(tx, x + j, yy + 1, 1, 1, '#b4c8d8'); if (j > 1 && j < w - 2) P(tx, x + j, yy + 2, 1, 1, '#c6d6e2'); } }, 5);   // drifts blown up by the wind: a bright crest over a blue shadow
      if (r() < .55) spot(3, (x, y) => { P(tx, x, y - 3, 1, 4, '#7a6650'); P(tx, x + 1, y - 2, 1, 1, '#7a6650'); P(tx, x + 2, y - 4, 1, 2, '#8c7860'); P(tx, x - 1, y - 4, 1, 2, '#8c7860'); P(tx, x + 2, y - 5, 1, 1, '#ffffff'); }, 3);   // twigs that stick out of the snow
      if (r() < .3) {   // hare tracks: two long prints beside each other, two small ones behind
        let x = ox + 4 + r() * 8, y = oy + 6 + r() * 12; const dy = (r() - .5) * 3;
        for (let j = 0; j < 5; j++) { if (kindAt(x, y) === me && kindAt(x + 4, y + 2) === me) { P(tx, x + 3, y, 2, 1, '#94aabe'); P(tx, x + 3, y + 2, 2, 1, '#94aabe'); P(tx, x, y + 1, 1, 1, '#a4b8c8'); P(tx, x - 2, y + 1, 1, 1, '#a4b8c8'); } x += 7; y += dy; }
      }
    }
    if (wint && t.zombie) meltHole(t, me);
    const ch = charOf(t), fc = fade(n => charOf(n) > .15 || n.type === 'burned');   // charred ground under a partly burned stand
    if (ch > .15) for (let y = -5; y < TH + 5; y++) for (let x = 0; x < TW; x++) if (nz(1, ox + x + 31, oy + y + 5) + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - .5) * .25 < ch * .85 - fc(x, y) && kindAt(ox + x, oy + y) === me) P(tx, ox + x, oy + y, 1, 1, nz(0, ox + x, oy + y) > .55 ? '#3a332e' : '#231f1c');
    if (t.rxd && !wint) {   // under-burned floor: black ash this year, then a fresh green carpet of fireweed
      const fresh = t.rxFresh, fr = fade(n => n.rxd && !!n.rxFresh === !!fresh);
      for (let y = -5; y < TH + 5; y++) for (let x = 0; x < TW; x++) { const v = nz(1, ox + x + 150, oy + y + 90) + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - .5) * .3 - fr(x, y); if (v > (fresh ? .33 : .56) && kindAt(ox + x, oy + y) === me) P(tx, ox + x, oy + y, 1, 1, fresh ? (nz(0, ox + x, oy + y) > .6 ? '#4a4440' : '#2b2724') : '#5fae48'); }
      if (!fresh) spot(14, (x, y) => { P(tx, x, y - 1, 1, 2, '#c86aa8'); P(tx, x, y - 2, 1, 1, '#eaa0cc'); P(tx, x, y + 1, 1, 1, '#3f7a33'); }, 1);
    }
    switch (t.type) {
      case 'spruce':
        if (!wint) { spot(5, (x, y) => tuft(x, y, G[0], G[3])); spot(4, (x, y) => { P(tx, x, y, 3, 1, '#7fa06a'); P(tx, x + 1, y - 1, 1, 1, '#a4bc88'); }); }   // moss and reindeer lichen
        if (r() < .4) spot(1, stone, 4); if (r() < .4) spot(1, (x, y) => log(x, y), 8); break;
      case 'pine':
        if (!wint) { spot(12, (x, y) => P(tx, x, y, 2, 1, r() < .5 ? '#a8804a' : '#8a6438'), 2); spot(4, (x, y) => tuft(x, y, G[0], G[3])); spot(2, (x, y) => { P(tx, x, y, 2, 2, '#6a4626'); P(tx, x, y, 1, 1, '#a07848'); }, 2); }   // needles and cones
        if (r() < .5) spot(1, stone, 4); break;
      case 'aspen':
        if (!wint) { spot(7, (x, y) => tuft(x, y, G[0], G[3])); if (k === 'autumn') spot(18, (x, y) => P(tx, x, y, 1, 1, r() < .5 ? '#ecc23a' : '#d38a22'), 1); else spot(5, (x, y) => { P(tx, x, y, 1, 1, '#f4f4ee'); P(tx, x, y + 1, 1, 1, G[0]); }, 1); }
        if (r() < .3) spot(1, (x, y) => log(x, y, '#e4e0d4', '#a09c90', '#c8b48a'), 8); break;
      case 'grass': if (!wint) spot(16, (x, y) => tuft(x, y, G[0], G[3])); if (r() < .4) spot(1, stone, 4); break;
      case 'burned':
        spot(7, (x, y) => { P(tx, x, y, 3, 1, wint ? '#e8f0f4' : '#6a635c'); P(tx, x + 1, y - 1, 1, 1, wint ? '#fff' : '#8a837a'); });                     // ash
        spot(2, (x, y) => log(x, y, '#2a221c', '#0e0b09', '#4a3c30'), 8);
        if (!wint && t.age >= 0) spot(5, (x, y) => { P(tx, x, y - 1, 1, 2, '#6aa84a'); P(tx, x + 1, y - 1, 1, 1, '#8cc862'); }, 2); break;                      // first green shoots
      case 'brk':
        for (let y = 6; y < TH - 3; y += 7) for (let x = 0; x < TW; x += 1) { const yy = oy + y + Math.round(Math.sin((ox + x) * .16 + y) * 1); if ((x + (y & 1)) % 3 < 2 && kindAt(ox + x, yy) === me) { P(tx, ox + x, yy, 1, 1, wint ? '#b4c2cc' : '#6a4e2e'); P(tx, ox + x, yy + 2, 1, 1, wint ? '#c4d0d8' : '#75583a'); } }   // track marks of the bulldozer
        spot(2, (x, y) => { P(tx, x, y - 2, 4, 3, '#7a5636'); P(tx, x, y - 3, 4, 1, wint ? '#ffffff' : '#d0a878'); P(tx, x + 1, y - 3, 1, 1, '#a07848'); P(tx, x, y + 1, 5, 1, '#5a4026'); }, 5);   // stumps
        if (r() < .5) spot(1, stone, 4); break;
      case 'peat':
        for (let i = 0; i < 4; i++) { const x = ox + 8 + Math.floor(r() * (TW - 16)), y = oy + 5 + Math.floor(r() * (TH - 10)), big = t.wet ? 2 : 0; pool(x, y, 3 + Math.floor(r() * 3) + big, 1 + Math.floor(r() * 2), wint ? '#a8bcc6' : t.wet ? '#2c4a34' : '#38462a', wint ? '#c4dae6' : t.wet ? '#3d82bf' : '#2f4a48', wint ? '#ffffff' : t.wet ? '#9ed6f8' : '#5a7a72'); }
        if (!wint) spot(7, (x, y) => { tuft(x, y, '#8a8a4a', '#b8b064'); if (r() < .6) P(tx, x + 1, y - 3, 1, 1, '#f8f8f0'); }); break;                      // cotton grass
      case 'town': {   // a dirt lane past the houses, joined to the next community, with a garden and a woodpile
        const L = inb(t.x - 1, t.y) && tile(t.x - 1, t.y).type === 'town', R = inb(t.x + 1, t.y) && tile(t.x + 1, t.y).type === 'town';
        for (let x = L ? 0 : 3; x < (R ? TW : TW - 3); x++) { const y = oy + TH - 6 + Math.round(Math.sin((ox + x) * .15) * .8), e = (!L && x < 6) || (!R && x > TW - 7) ? 1 : 0; P(tx, ox + x, y + e, 1, 5 - e * 2, wint ? '#d4d0c4' : '#b4966a'); P(tx, ox + x, y + e, 1, 1, wint ? '#f0ece0' : '#d2b684'); P(tx, ox + x, y + 4 - e, 1, 1, wint ? '#b0b4b0' : '#8a7048'); if ((ox + x) % 7 === 3) P(tx, ox + x, y + 2, 1, 1, '#97794f'); }
        for (let i = 0; i < 4; i++) { P(tx, ox + 1 + i * 2, oy + 4, 1, 1, wint ? '#dfe8ee' : '#8ac25a'); P(tx, ox + 1 + i * 2, oy + 6, 1, 1, wint ? '#dfe8ee' : i % 2 ? '#e0584a' : '#8ac25a'); if (!wint) P(tx, ox + 1 + i * 2, oy + 5, 1, 1, '#5a3e2a'); }
        P(tx, ox + 34, oy + 6, 5, 3, '#7a5636'); for (let i = 0; i < 3; i++) P(tx, ox + 34 + i * 2, oy + 6 + (i % 2), 1, 1, '#d0a878'); if (wint) P(tx, ox + 34, oy + 5, 5, 1, '#ffffff'); break;
      }
      case 'water': {
        const near = nbrs(t).filter(n => n.type !== 'water');
        if (wint) for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {   // snow lies on the ice in long wind-blown sheets
          const v = nz(2, (ox + x) >> 1, (oy + y) * 2 + 40) * .7 + nz(1, (ox + x) >> 1, (oy + y) * 2) * .3 + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - .5) * .1;
          if (v > .56 && kindAt(ox + x, oy + y) === WATER) P(tx, ox + x, oy + y, 1, 1, v > .6 ? '#e6f0f5' : '#cfe0ea');
        }
        if (wint) { for (let i = 0; i < 2; i++) { let x = ox + 6 + r() * 26, y = oy + 6 + r() * 12; for (let j = 0; j < 9; j++) { if (kindAt(x, y) === WATER) P(tx, x, y, 1, 1, '#eef8fc'); x += 1; y += r() < .4 ? (r() < .5 ? 1 : -1) : 0; } } break; }   // cracks in the ice
        if (!near.length) break;
        if (t.beav) break;   // the pond has its own drowned trees and lodge (objectsFor)
        const lily = 2 + Math.floor(r() * 3), lx = ox + 10 + Math.floor(r() * 18), ly = oy + 8 + Math.floor(r() * 9);
        if (r() < .7) for (let i = 0; i < lily; i++) { const x = lx + i * 4 - 4, y = ly + (i * 5) % 4; if (kindAt(x, y) !== WATER || kindAt(x + 2, y) !== WATER) continue; P(tx, x, y, 3, 1, '#5aa04a'); P(tx, x, y - 1, 2, 1, '#7cc05e'); P(tx, x, y + 1, 3, 1, '#1a4470'); if (i === 1) P(tx, x + 1, y - 2, 1, 1, '#f8e8f0'); }
        for (let i = 0; i < 26; i++) {   // reeds wherever shallow water meets the beach
          const x = ox + Math.floor(r() * TW), y = oy + 3 + Math.floor(r() * (TH - 4));
          if (kindAt(x, y) !== WATER || (kindAt(x, y + 3) === WATER && kindAt(x - 4, y) === WATER && kindAt(x + 4, y) === WATER)) continue;
          const h = 3 + Math.floor(r() * 3); P(tx, x, y - h, 1, h + 1, k === 'autumn' ? '#b09a4a' : '#6a9a44'); if (r() < .5) P(tx, x, y - h, 1, 2, '#7a4e2a');
        }
      }
    }
    if (t.retard > 0 && t.drop && t.type !== 'water') {   // retardant stays on the ground as a red stain, foam as a white one
      const c = t.drop === 2 ? ['#cfdde4', '#ffffff'] : ['#943030', '#b8463e'], fd = fade(n => n.retard > 0 && n.drop === t.drop);
      for (let y = -5; y < TH + 5; y++) for (let x = 0; x < TW; x++) { const v = nz(1, ox + x + 77, oy + y + 200) - fd(x, y); if (v + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - .5) * .5 > .52 && kindAt(ox + x, oy + y) === me) P(tx, ox + x, oy + y, 1, 1, c[v > .68 ? 1 : 0]); }
    }
  }
  const nearRiver = (x, y) => { x = Math.round(x); y = Math.round(y - BOARD_Y); return !!rivD && x >= 0 && y >= 0 && x < WORLD_W && y < H * TH && rivD[y * WORLD_W + x] < 2; };
  // Trees just in front of a river stay low and stand back from it, so the water can be seen
  const bankTop = t => t.riv && (riverAt(t, 5) || riverAt(t, 0)) || [5, 0].some(d => { const n = nbrAt(t, d); return n && n.beav; });
  function objectsFor(t, k) {
    // sprites [{img, x, y, by, t}] with by = base line, for painter's order
    const out = [], r = srand(t.seed * 13 + 7), r2 = srand(t.seed * 29 + 3), ox = tileX(t.x, t.y), oy = tileY(t.y);
    const pk = k, bank = bankTop(t), low = (h, by) => bank ? Math.min(h, Math.max(9, Math.round(by) + 1)) : h;
    const scorch = t.fire >= 2, ch = charOf(t);
    const add = (img, bx, by, keep) => { if (t.crew && !keep && bx < 22) return; if (k === 'winter' && t.zombie && by > 11) return;   // nothing hides the hole in the snow
     
      if (t.riv && bx - TW / 2) for (let i = 0; i < 9 && (nearRiver(ox + bx, oy + by - 1) || nearRiver(ox + bx, oy + by - 4)); i++) { by += by < TH * .55 ? 2 : -1.5; bx += Math.sign(TW / 2 - bx) * 1.4; }   // the banks stay open
      while (kindAt(ox + bx, oy + by - 1) === WATER && Math.abs(bx - TW / 2) > 3) bx += bx < TW / 2 ? 2 : -2;   // no tree stands in the lake
      out.push({ img, x: Math.round(ox + bx - img.width / 2), y: Math.round(oy + by - img.height), by: oy + by, t }); };
    // a crew's tile keeps a small clearing; the tent itself is drawn with the crew (drawCrew), so it never runs ahead of a marching crew
    if (t.beav) {   // a beaver pond: trees that drowned when the water rose, the lodge, and the dam in front
      const put = (img, bx, by) => out.push({ img, x: Math.round(ox + bx - img.width / 2), y: Math.round(oy + by - img.height), by: oy + by, t });
      for (const [bx, by, h] of [[7, 9, 15], [15, 6, 11], [34, 11, 13]]) put(ART.snag(h + Math.floor(r() * 4), t.seed + bx), bx, by);
      put(ART.lodge(k === 'winter'), 26, 13); put(ART.dam(k === 'winter'), 19, t.y < H - 1 ? TH + 5 : TH); return out;
    }
    if (t.tower && buildSite === t.x + ',' + t.y) return out;
    if (t.tower) { add(ART.tower(), TW / 2, TH - 4); return out; }
    if (t.radioT) return out;   // the radio tower stands in a small clearing (drawn on top, with its animation)   // the lookout stands in a small clearing
    if (t.type === 'spruce' || t.type === 'pine' || t.type === 'peat') {
      const tint = (bx, by) => { const q = nz(1, ox + Math.round(bx) + 60, oy + Math.round(by) + 30) + (r2() - .5) * .5; return q < .4 ? 1 : q > .62 ? 2 : 0; };
      const fs = t.rxd ? fuelFor(t) : t.fuel0 ? t.fuel0 : t.fuel;
      const n = t.type === 'peat' ? 2 : 2 + Math.min(6, Math.round(fs * 1.2)) - (t.rxd ? 2 : 0);   // an under-burned stand has no small understorey trees
      for (let i = 0; i < n; i++) {
        const bx = 5 + r() * (TW - 10), by = bank ? 13 + r() * (TH - 13) : 6 + r() * (TH - 6), dead = r() < ch;
        if (t.type === 'peat') { add(dead ? ART.snag(8, t.seed + i) : ART.spruce(9 + Math.floor(r() * 6), ART.vary(scorch ? PAL.scorch : PAL.spruce[pk], tint(bx, by)), t.seed + i), bx, by); continue; }
        const h = low((t.type === 'spruce' ? 14 : 16) + Math.floor(fs * 3.6) + Math.floor(r() * 5), by);
        if (dead) { add(ART.snag(Math.round(h * .75), t.seed + i), bx, by); continue; }
        const pal = ART.vary(scorch ? PAL.scorch : t.type === 'spruce' ? PAL.spruce[pk] : PAL.pine[pk], tint(bx, by));
        add(t.type === 'spruce' ? ART.spruce(h, pal, t.seed + i) : ART.pine(h, pal, t.seed + i), bx, by);
      }
    } else if (t.type === 'aspen') {
      const af = t.rxd ? fuelFor(t) : t.fuel, n = 2 + Math.min(3, Math.round(af));
      for (let i = 0; i < n; i++) {
        const bx = 6 + r() * (TW - 12), by = bank ? 14 + r() * (TH - 14) : 7 + r() * (TH - 7), h = low(13 + af * 5 + Math.floor(r() * 4), by);
        add(r() < ch ? ART.snag(h - 3, t.seed + i) : k === 'winter' ? ART.bare(h, t.seed + i) : ART.aspen(h, ART.vary(scorch ? PAL.scorch : PAL.aspen[pk], [0, 2, 0, k === 'autumn' ? 3 : 1][Math.floor(r2() * 4)]), t.seed + i), bx, by);
      }
    } else if (t.type === 'burned') {
      for (let i = 0; i < 4; i++) add(ART.snag(7 + Math.floor(r() * 12), t.seed + i), 5 + r() * (TW - 10), 7 + r() * (TH - 7));
    } else if (t.type === 'grass') {
      if (t.age >= 1) add(ART.spruce(7, PAL.spruce[pk], t.seed), 7 + r() * 26, 12 + r() * 10);
      if (t.age >= 1 && r() < .6) add(k === 'winter' ? ART.bare(9, t.seed) : ART.aspen(9, PAL.aspen[pk], t.seed), 7 + r() * 26, 12 + r() * 10);
    } else if (t.type === 'town') {
      const roofs = [['#b23a3a', '#8a2a2a', '#d25a4a'], ['#3a5a8a', '#2a4a6a', '#5a7aaa'], ['#5a4a3a', '#3a2a1a', '#7a6a5a']];
      add(ART.cabin(roofs[t.seed % 3], t.prot, t.seed, k === 'winter'), 12, 18);
      add(ART.cabin(roofs[(t.seed >> 2) % 3], t.prot, t.seed + 1, k === 'winter'), 29, 23);
    }
    return out;
  }
  function drawFlowers(t, k) {
    if (t.type !== 'grass' || k === 'winter') return;
    const r = srand(t.seed + 5), ox = tileX(t.x, t.y), oy = tileY(t.y);
    for (let i = 0; i < 16; i++) { const px = ox + 2 + Math.floor(r() * (TW - 4)), py = oy + 4 + Math.floor(r() * (TH - 6)); P(tx, px, py, 1, 3, '#5aa83e'); if (r() < .6 && k !== 'autumn') { P(tx, px, py - 2, 1, 2, '#e06aa8'); P(tx, px, py - 2, 1, 1, '#f4a0cc'); } }
  }
  // front edge of the board: a cross-section that shows what is under the bottom row. Lakes are bowls, not boxes.
  function drawFront(k) {
    const fy = BOARD_Y + H * TH, wint = k === 'winter', bot = [];
    for (let x = 0; x < WORLD_W; x++) bot.push(gKind[(H * TH - 1) * WORLD_W + x]);
    const shore = new Array(WORLD_W).fill(99);   // distance to the nearest dry column
    for (let x = 0, d = 99; x < WORLD_W; x++) { d = bot[x] === WATER ? d + 1 : 0; shore[x] = d; }
    for (let x = WORLD_W - 1, d = 99; x >= 0; x--) { d = bot[x] === WATER ? d + 1 : 0; shore[x] = Math.min(shore[x], d); }
    const top = wint ? { d: '#dfe8ee', 4: '#ccd8d8' } : { d: '#2f5a28', 4: '#6e7b44', 6: '#2b2724', 7: '#8a6a3f', 3: '#5c9040' };
    for (let x = 0; x < WORLD_W; x++) {
      const b = bot[x], n = nz(0, x, 50), n2 = nz(1, x, 120), peat = b === 4;
      const clay = 11 + Math.round(n2 * 4), rock = 17 + Math.round(nz(1, x, 20) * 5);
      for (let y = 0; y < FRONT; y++) {
        const sp = nz(0, x, y + 140), s2 = ((x * 7349 ^ y * 9151) >>> 0) % 100;
        let c = peat ? (y < rock ? (sp > .62 ? '#3e2c1c' : sp < .3 ? '#1a120c' : '#2a1e14') : '#1e2a2e') : y < clay ? (sp > .66 ? '#6a4a34' : s2 < 4 ? '#7a5e44' : '#5a3e2a') : y < rock ? (s2 < 5 ? '#6a4e36' : '#4a3222') : (sp > .62 ? '#7e7060' : sp < .32 ? '#57493c' : '#6a5a4a');
        const lip = 3 + (n > .55 ? 1 : 0);
        if (y < lip) c = top[b] || top.d; else if (y < lip + 2 + (n > .7 ? 1 : 0)) c = b === 6 ? '#1c1a18' : '#38241a';
        if (y === rock && peat) c = '#3d6a8a';   // water table
        if (b === WATER) {
          const depth = Math.min(FRONT - 4, 3 + Math.round(Math.sqrt(shore[x]) * 4.2 + n * 2));
          if (y < depth) { const q = y / (FRONT - 4); c = y === 0 ? (wint ? '#ffffff' : '#a8daf8') : wint ? (q < .25 ? '#cfe4f0' : q < .5 ? '#9ec0d4' : q < .75 ? '#7aa0b8' : '#5a8098') : q < .22 ? '#4a90c8' : q < .48 ? '#2a68a0' : q < .74 ? '#1f5486' : '#173f68'; if (y > 2 && s2 < 1) c = '#7ab8dc'; }
          else if (y < depth + 2) c = '#a08a5c';
        }
        P(tx, x, fy + y, 1, 1, c);
      }
    }
    for (let x = 0; x < W; x++) {
      const t = tile(x, H - 1), ox = tileX(x, H - 1), r = srand(t.seed + 99); if (t.type === 'water') continue;
      for (let i = 0; i < 3; i++) { const sx = ox + 2 + Math.floor(r() * (TW - 7)), sy = fy + 17 + Math.floor(r() * 5); if (bot[sx] === WATER) continue; P(tx, sx, sy, 4, 2, '#8a8a80'); P(tx, sx, sy, 3, 1, '#a8a89c'); P(tx, sx, sy + 2, 4, 1, '#463a30'); }   // stones
      if (isForest(t) && t.type !== 'grass') for (let i = 0; i < 3; i++) { let rx = ox + 4 + Math.floor(r() * (TW - 8)); for (let j = 0; j < 8; j++) { if (bot[clamp(rx, 0, WORLD_W - 1)] !== WATER) P(tx, rx, fy + 4 + j, 1, 1, j < 4 ? '#7a5a3c' : '#5e4530'); rx += r() < .5 ? -1 : 1; } }   // roots
    }
    P(tx, 0, fy + FRONT - 1, WORLD_W, 1, '#140c08');
  }
  // ---------- depth: what stands in front of what ----------
  // Everything on the map has a base line (by), the row its feet stand on. A lower base line is closer to the viewer.
  // treesNow holds every tree and house on the map, sorted by base line, so people and tents can be tucked in between them.
  let treesNow = [], floorC, floorX;
  const zombieBehind = t => [nbrAt(t, 5), nbrAt(t, 0), inb(t.x, t.y - 2) && tile(t.x, t.y - 2)].some(n => n && n.zombie);
  function objShadow(c, o, k) {   // the low sun throws every shape to the lower right, over a darker spot right at the foot
    const sh = ART.castShadow(o.img); c.globalAlpha = k === 'winter' ? .26 : .4; c.drawImage(sh, o.x, o.by - 1);
    const w = Math.max(4, Math.round(o.img.width * .7)), x0 = o.x + Math.round(o.img.width * .2);
    for (let j = -1; j <= 1; j++) P(c, x0 + Math.abs(j), o.by - 1 + j, w - Math.abs(j) * 2, 1, k === 'winter' ? '#24407a' : '#041a2a'); c.globalAlpha = 1;
  }
  // still water mirrors what stands behind it, broken up into rows
  let mirC = null, mirX, maskC, maskX;
  function drawMirror(objs, k) {
    if (k === 'winter' || !S.grid.some(t => t.type === 'water' || t.riv)) return;
    if (!mirC || mirC.width !== WORLD_W || mirC.height !== WORLD_H) { [mirC, mirX] = mk(WORLD_W, WORLD_H); [maskC, maskX] = mk(WORLD_W, H * TH); }
    const m = maskX.createImageData(WORLD_W, H * TH); for (let i = 0; i < gKind.length; i++) if (gKind[i] === WATER) m.data[i * 4 + 3] = 255; maskX.putImageData(m, 0, 0);
    mirX.globalCompositeOperation = 'source-over'; mirX.clearRect(0, 0, WORLD_W, WORLD_H);
    for (const o of objs) {
      const w = o.img.width, h = o.img.height, cx = o.x + (w >> 1); let gap = 0; while (gap < 13 && kindAt(cx, o.by + gap) !== WATER) gap++; if (gap >= 13) continue;
      for (let y = 0; y < h * .8; y++) if ((o.by + y) % 5 !== 4) mirX.drawImage(o.img, 0, h - 1 - y, w, 1, o.x + ((o.by + y) % 3 === 0 ? 1 : 0), o.by + y + 1, w, 1);
    }
    mirX.globalCompositeOperation = 'destination-in'; mirX.drawImage(maskC, 0, BOARD_Y);
    tx.globalAlpha = .5; tx.drawImage(mirC, 0, 0); tx.globalAlpha = 1;
  }
  function drawObj(c, o, a = 1) {
    c.globalAlpha = o.a * a; c.drawImage(o.img, o.x, o.y);
    if (o.t.retard > 0 && o.t.drop && o.t.type !== 'town') {   // retardant or foam clings to the crowns
      const r = srand(o.x * 31 + o.by), col = o.t.drop === 2 ? '#e8f2f6' : '#a83c36', hw = o.img.width * .22;
      for (let i = 0; i < o.img.height * .28; i++) P(c, o.x + o.img.width / 2 + (r() - .5) * hw * 2 * (.4 + i * 2 / o.img.height), o.y + 2 + i * 2.2, 1 + (r() < .5), 1, col);
    }
    c.globalAlpha = 1;
  }
  // Houses and crew camps stand in an open spot: a tree in front that would hide them grows a little closer to the viewer, or not at all.
  function openViews(objs) {
    const views = S.grid.filter(t => t.type === 'town' || t.crew).map(t => ({ t, x0: tileX(t.x, t.y) + 1, x1: tileX(t.x, t.y) + TW - 1, by: tileY(t.y) + (t.crew ? TH - 2 : TH - 3) }));
    return objs.filter(o => {
      if (o.t.type === 'town' || o.t.tower) return true;
      for (const v of views) {
        if (o.by <= v.by || o.x + o.img.width * .7 < v.x0 || o.x + o.img.width * .3 > v.x1) continue;
        const move = v.by - 4 - o.y; if (move <= 0) continue;
        if (o.by + move > tileY(o.t.y) + TH + 3) return false;
        o.y += move; o.by += move;
      }
      return true;
    });
  }
  // Two of every three trees that would hide a river are left out, so its course can be followed through the forest.
  function openRivers(objs) {
    const P0 = rivLines.flatMap(L => L.filter((o, i) => i % 5 === 0)); if (!P0.length) return objs;
    return objs.filter(o => o.t.type === 'town' || o.t.tower || (o.x * 7 + o.by * 3) % 3 === 0 || !P0.some(q => { const y = q.y + BOARD_Y; return o.by > y + 2 && o.y + o.img.height * .3 < y && Math.abs(o.x + o.img.width / 2 - q.x) < o.img.width * .3; }));
  }
  // Draws the trees and houses that stand in front of someone again, on top of them. a < 1: whoever walks behind still shows through.
  function cover(x0, y0, x1, by, a = 1) {
    if (turning()) return;
    const gone = cur && cur.gone; let lo = 0, hi = treesNow.length; while (lo < hi) { const m = (lo + hi) >> 1; if (treesNow[m].by > by) hi = m; else lo = m + 1; }
    x0 = Math.floor(x0); y0 = Math.floor(y0); x1 = Math.ceil(x1); by = Math.ceil(by);
    wx.save(); wx.beginPath(); wx.rect(x0, y0, x1 - x0, by + 3 - y0); wx.clip();
    for (let i = lo; i < treesNow.length && treesNow[i].by < by + 70; i++) { const o = treesNow[i]; if (o.y < by + 3 && o.x < x1 && o.x + o.img.width > x0 && !(gone && gone.has(o))) drawObj(wx, o, a); }
    wx.restore();
  }
  // Clearings: while people work, the trees standing where they work (or hiding them) make room. Trees behind stay whole.
  // Each scene names its clearing: middle, half width, half height, and the row of the nearest feet. grass: a mown meadow; road: with a dirt road
  const STAGES = { edu: [52, 17], brief: [52, 17], dispatch: [52, 17], burnboss: [54, 17], mosaic: [52, 17], model: [52, 17], ics: [52, 17], eplan: [52, 17], aid: [62, 17, 1], volunteer: [62, 17, 1], evac: [66, 17, 1], fuelmap: [54, 19], shelter: [58, 18], camp: [58, 19] };
  const stageY = e => Math.min(tileY(e.y) + TH + 9, BOARD_Y + H * TH - 9);
  function gladesOf(e) {
    if (e.x == null) return [];
    const ox = tileX(e.x, e.y), cx = ox + TW / 2, by = tileY(e.y) + TH - 3, k = e.type === 'cardplay' ? e.k : e.type, g = (x, y, rx, ry, feet = 3, more) => [{ cx: x, cy: y, rx, ry, feet: y + feet, ...more }];
    if (e.type === 'cardplay' && STAGES[k]) { const [rx, ry, road] = STAGES[k]; return g(cx, stageY(e), rx, ry, 11, { grass: 1, road: !!road }); }
    switch (k) {
      case 'crew': case 'hotshot': case 'crewact': return g(e.dir < 0 ? 2 * cx - ox - 14 : ox + 14, by - 1, 31, 10, 4);
      case 'foam': return g(cx, by + 6, 50, 13, 8, { grass: 1 });
      case 'handline': return g(e.dir < 0 ? 2 * cx - ox - 10 : ox + 10, by - 1, 29, 8, 2);
      case 'human': case 'arson': case 'douse': return g(ox + 14, by, 27, 8, 2);
      case 'monitor': return g(ox - 13, by, 17, 7, 3);
      case 'smart': return g(cx, by + 6, 36, 7, 2);
      case 'workday': return (e.area && e.area.length ? e.area : [[e.x, e.y]]).flatMap(([x, y]) => g(tileX(x, y) + 24, tileY(y) + TH + 4, 34, 8, 5));
      case 'radio': return g(cx - 8, by, 22, 7, 2);
      case 'look': return g(ox + 8, by, 18, 7, 2);
      case 'crewout': return g(cx, by, 34, 9, 3);
      case 'night': return g(cx, by + 9, 60, 10, 4);
      case 'coord': return g(e.dir < 0 ? 2 * cx - ox + 14 : ox - 14, by + 3, 26, 8, 3);
    }
    return [];
  }
  function buildGlade(e) {   // the piece of map around the scene, painted again without the trees that make room
    e.glVer = terrainStamp; e.gone = new Set(); e.gl = gladesOf(e);
    for (const g of e.gl) for (const o of treesNow) {
      if (o.t.type === 'town' || o.t.tower || o.y < BOARD_Y) continue;
      const mx = o.x + o.img.width / 2, u = (mx - g.cx) / g.rx, v = (o.by - g.cy) / g.ry;
      if (u * u + v * v < .92 || (o.by > g.cy && Math.abs(mx - g.cx) < g.rx * .9 && o.y < g.feet - 4)) e.gone.add(o);
    }
    for (const g of e.gl) {
      const x0 = Math.round(g.cx - g.rx - 30), y0 = Math.round(g.cy - g.ry - 60), w = Math.round(g.rx * 2 + 60), h = Math.round(g.ry * 2 + 110), [c, x] = mk(w, h);
      x.drawImage(floorC, -x0, -y0);
      if (g.grass) {
        const [m, mx] = mk(g.rx * 2, g.ry * 2), sx = Math.round(g.cx - g.rx), sy = Math.round(g.cy - g.ry); mx.drawImage(stageImg(g.rx, g.ry, g.road), 0, 0);
        for (let j = 0; j < m.height; j++) for (let i = 0; i < m.width; i++) if ([WATER, -1].includes(kindAt(sx + i, sy + j))) mx.clearRect(i, j, 1, 1);   // a meadow ends at the shore
        x.drawImage(m, sx - x0, sy - y0);
      }
      x.translate(-x0, -y0);
      const near = treesNow.filter(o => !e.gone.has(o) && o.x < x0 + w && o.x + o.img.width > x0 && o.y < y0 + h && o.by > y0);
      for (const o of near) objShadow(x, o, terrainKey); for (const o of near) drawObj(x, o);
      const fy = BOARD_Y + H * TH; if (y0 + h > fy) { x.clearRect(x0, fy, w, y0 + h - fy); x.drawImage(terrain, 0, fy, WORLD_W, WORLD_H - fy, 0, fy, WORLD_W, WORLD_H - fy); }   // the soil at the front edge
      Object.assign(g, { c, x0, y0 });
    }
  }
  function drawGlade(now) {
    const e = cur; if (!e || S.winter || isTurn(e) || S.filming) return;
    if (e.glVer !== terrainStamp) buildGlade(e);
    const p = (now - e.t0) / e.dur; wx.globalAlpha = clamp(Math.min(p / .08, (1 - p) / .05), 0, 1);
    for (const g of e.gl) wx.drawImage(g.c, g.x0, g.y0);
    wx.globalAlpha = 1;
  }
  // after a scene: trees, houses and flames closer to the viewer go back on top of it
  function coverScene(now) {
    const e = cur; if (!e || !e.gl || ['night', 'crewlost'].includes(e.k || e.type)) return;
    for (const g of e.gl) {
      const x0 = g.cx - g.rx - 14, x1 = g.cx + g.rx + 14; cover(x0, g.feet - 24, x1, g.feet);
      for (const t of S.grid) if (t.fire > 0 && !veil.has(t.x + ',' + t.y) && !(t.x === e.x && t.y === e.y) && tileY(t.y) + 8 > g.feet && tileY(t.y) < g.feet + 40 && tileX(t.x, t.y) < x1 && tileX(t.x, t.y) + TW > x0) fireOn(t, t.fire, now, 1, true);
    }
  }
  const byDepth = (n, y) => Array.from({ length: n }, (_, i) => i).sort((a, b) => y(a) - y(b));   // the order to draw a group in: furthest away first

  let terrainStamp = 0;
  function drawTerrain() {
    const k = seasonKey();
    tx.clearRect(0, 0, WORLD_W, WORLD_H);
    paintGround(k);
    tx.drawImage(groundC, 0, BOARD_Y);
    for (const t of S.grid) drawGround(t, k);
    for (const t of S.grid) drawFlowers(t, k);
    if (!floorC || floorC.width !== WORLD_W || floorC.height !== WORLD_H) [floorC, floorX] = mk(WORLD_W, WORLD_H);
    floorX.clearRect(0, 0, WORLD_W, WORLD_H); floorX.drawImage(terrain, 0, 0);
    let objs = [];
    for (const t of S.grid) objs.push(...objectsFor(t, k));
    objs = openRivers(openViews(objs)).sort((a, b) => a.by - b.by); treesNow = objs; seeRivers();
    drawMirror(objs, k);
    for (const o of objs) objShadow(tx, o, k);
    for (const o of objs) { o.a = k === 'winter' && o.t.type !== 'town' && zombieBehind(o.t) && o.img.height > (o.by - tileY(o.t.y)) + 4 ? .45 : 1; drawObj(tx, o); }
    if (k === 'winter') {
      const r = srand(42);
      tx.globalCompositeOperation = 'source-atop'; tx.globalAlpha = .1; P(tx, 0, BOARD_Y - 40, WORLD_W, H * TH + 40, '#dcecff'); tx.globalAlpha = 1; tx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < W * H * 3; i++) P(tx, Math.floor(r() * WORLD_W), BOARD_Y - 20 + Math.floor(r() * (H * TH + 20)), 1, 1, '#ffffff');
    }
    drawFront(k);
    terrainVer = S.ver; terrainKey = k; terrainStamp++;
  }

  // ---------- backdrop: dithered sky, 3-tone clouds, shaded mountains, staggered forest (cached) ----------
  let bgKey = '', skyC, foreC;
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  function skyCols(k) {
    if (hot()) return ['#4a1e3c', '#842c40', '#c4483a', '#ec7a3c', '#ffae58', '#ffd884'];
    if (parched()) return ['#5a4a6a', '#8a6070', '#b87c6c', '#dca06c', '#f4c480', '#ffe4a4'];
    return { spring: ['#2f86a4', '#5aa8b4', '#8cc8bc', '#bce0c0', '#e4f0c8', '#fff0bc'], summer: ['#1c6e9e', '#3890b4', '#64b2c0', '#98d0c4', '#ccE8c8', '#f8f0bc'],
      autumn: ['#5a4478', '#965a78', '#cc7464', '#f09a5c', '#ffc474', '#ffe6a4'], winter: ['#1c2c62', '#2c4480', '#486aa0', '#7490bc', '#b0a8cc', '#f0c4c8'] }[k].map(c => c.toLowerCase());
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
    const sunc = hot() ? ['#ff5a2a', '#ff8a4a', '#ffc070'] : ['#ffe680', '#fff2b0', '#fffbe0'], scx = WORLD_W - 90, scy = 26;
    for (const [rr, a] of [[22, .08], [16, .12], [11, .18]]) { sx.globalAlpha = a; sx.fillStyle = sunc[1]; sx.beginPath(); sx.arc(scx, scy, rr, 0, 7); sx.fill(); }
    sx.globalAlpha = 1;
    for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (x * x + y * y <= 50) P(sx, scx + x, scy + y, 1, 1, x + y < -4 ? sunc[2] : x + y > 5 ? sunc[0] : sunc[1]);
    // two shaded mountain ranges and three staggered tree lines
    [foreC] = mk(WORLD_W, BOARD_Y + 2); const fx = foreC.getContext('2d');
    const r = srand(1234 + WORLD_W);
    const ranges = [
      { base: SKY - 14, amp: 30, f: [.011, .037, .09], cols: k === 'winter' ? ['#7c94c4', '#b4c4e8', '#5c78ac'] : k === 'autumn' || S.boss ? ['#a8688c', '#d88c84', '#80507c'] : ['#6ca4ac', '#a4ccb8', '#4c8498'], snow: 26 },
      { base: SKY - 6, amp: 20, f: [.017, .051, .13], cols: k === 'winter' ? ['#5c78ac', '#90a8d4', '#445e94'] : k === 'autumn' || S.boss ? ['#7c4c70', '#a86470', '#5c3860'] : ['#44808c', '#74aca4', '#306878'], snow: 99 }
    ];
    ranges.forEach((R, ri) => {
      const ph = r() * 10, hgt = x => R.amp * (.55 + .3 * Math.sin(x * R.f[0] + ph) + .12 * Math.sin(x * R.f[1] + ph * 2) + .05 * Math.sin(x * R.f[2] + ri));
      for (let x = 0; x < WORLD_W; x++) {
        const h = Math.round(hgt(x)), top = R.base - h, slope = hgt(x + 1) - hgt(x - 1);
        // faces rising toward the light (upper left) are lit, the others are in shade
        P(fx, x, top, 1, BOARD_Y - top, slope < 0 ? R.cols[2] : R.cols[0]);
        P(fx, x, top, 1, 2, slope < 0 ? R.cols[0] : R.cols[1]);
        if (h > R.snow || k === 'winter') { const sd = Math.max(2, Math.round((h - R.snow) * .5) + (k === 'winter' ? 4 : 0)); P(fx, x, top, 1, sd, slope < 0 ? (k === 'winter' ? '#90a4d4' : '#c4d8dc') : (k === 'autumn' ? '#ffd8a8' : '#f8fae8')); }
      }
      fx.globalAlpha = .25; P(fx, 0, R.base - 6, WORLD_W, BOARD_Y, skyCols(k)[4]); fx.globalAlpha = 1;   // haze at the foot
    });
    const layers = [
      { base: SKY - 16, pal: k === 'autumn' || S.boss ? PAL.haze1a : k === 'winter' ? PAL.haze1w : PAL.haze1, h: [10, 17], gap: [3, 9], jit: 3 },
      { base: SKY - 4, pal: k === 'winter' ? PAL.haze2w : k === 'autumn' || S.boss ? PAL.haze2a : PAL.haze2, h: [13, 22], gap: [4, 10], jit: 3 },
      { base: SKY + 9, pal: k === 'winter' ? PAL.haze3w : k === 'autumn' || S.boss ? PAL.haze3a : PAL.haze3, h: [16, 27], gap: [4, 11], jit: 2 }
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
    const tr = turning(), old = tr && tr.bg, oa = !old ? 0 : tr === cur ? 1 - clamp((time - tr.t0) / tr.dur * 1.6 - .15, 0, 1) : 1;   // the sky and the hills fade into the new season
    wx.drawImage(skyC, 0, 0);
    if (oa) { wx.globalAlpha = oa; wx.drawImage(old[0], 0, 0); wx.globalAlpha = 1; }
    const cpal = hot() ? ['#d89a7a', '#f0c8a8', '#fff0e0'] : k === 'winter' ? ['#5a70a4', '#8c9cc8', '#dcc8dc'] : k === 'autumn' || S.boss ? ['#a8607c', '#e89474', '#ffe0a8'] : ['#84b4c4', '#d4ecd8', '#fffce4'];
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
    if (oa) { wx.globalAlpha = oa; wx.drawImage(old[1], 0, 0); wx.globalAlpha = 1; }
    if (fires) {
      wx.globalAlpha = Math.min(.5, fires * .02); P(wx, 0, 0, WORLD_W, SKY + 8, '#8a7a6a'); wx.globalAlpha = 1;
      for (let y = SKY - 16; y < SKY + 10; y++) { wx.globalAlpha = Math.min(.35, fires * .02) * (y - SKY + 16) / 26; P(wx, 0, y, WORLD_W, 1, '#ff6a1a'); }
      wx.globalAlpha = 1;
    }
  }

  // ---------- dynamic layer ----------
  function drawWater(time) {
    if (seasonKey() === 'winter' || !foamC.length) return;
    wx.globalAlpha = .45 + .45 * Math.sin(time / 900); wx.drawImage(foamC[0], 0, BOARD_Y);        // foam laps at the shore
    wx.globalAlpha = .45 - .45 * Math.sin(time / 900); wx.drawImage(foamC[1], 0, BOARD_Y); wx.globalAlpha = 1;
    for (const t of S.grid) if (t.type === 'water') {   // ripples slide slowly, each fading in and out at its own pace
      const ox = tileX(t.x, t.y), oy = tileY(t.y);
      for (let i = 0; i < 5; i++) {
        const life = 2600 + i * 370, q = ((time + t.seed * 7 + i * 977) % life) / life, r = srand(t.seed + i * 31 + Math.floor((time + t.seed * 7 + i * 977) / life)), a = Math.sin(q * Math.PI);
        const px = Math.round(ox + 3 + r() * (TW - 10) + q * 4), py = Math.round(oy + 3 + r() * (TH - 7)), w = 2 + Math.round(a * 4);
        if (kindAt(px - 1, py) !== WATER || kindAt(px + w, py) !== WATER) continue;
        wx.globalAlpha = a * .8; P(wx, px, py, w, 1, i % 2 ? '#5cb4b4' : '#9ce0d4'); if (w > 4) P(wx, px + 1, py - 1, w - 3, 1, '#f4ffe4');
      }
      wx.globalAlpha = 1;
    }
    for (const o of rivSeen) if (o.open) {   // the current: short bright strokes run downstream
      const q = (time / 1500 - o.i * .043) % 1, v = ((o.i * 7919) >>> 0) % 5; if (q < 0) continue;
      const a = Math.max(0, Math.sin(q * Math.PI * 2 + v)); if (a < .35) continue;
      const s = ((o.i >> 1) % 3 - 1) * o.w * .5, x = Math.round(o.x - o.dy * s), y = Math.round(o.y + o.dx * s);
      wx.globalAlpha = a * .85; const c = v < 2 ? '#d8f8ec' : '#7ccfc8'; if (Math.abs(o.dx) > .6) P(wx, x - 1, y, 3, 1, c); else P(wx, x, y - 1, 1, 2, c);
    }
    wx.globalAlpha = 1;
  }
  // Embers blow over a river: from every intense or crown fire on the bank, downwind. Most of them hiss out in the water.
  function drawCrossings(now) {
    if (S.winter || S.filming || !S.weather) return;
    for (const t of S.grid) if (t.fire >= 2 && t.riv && !veil.has(t.x + ',' + t.y)) for (let d = 0; d < 6; d++) {
      const n = riverAt(t, d) && nbrAt(t, d); if (!n || !riverK(t, d, S.weather)) continue;
      const x0 = tcx(t.x, t.y), y0 = tcy(t.y) - (t.fire === 3 ? 20 : 10), x1 = tcx(n.x, n.y), y1 = tcy(n.y) + 4, N = t.fire === 3 ? 9 : 4;
      for (let i = 0; i < N; i++) {
        const life = 1300 + i * 170, j = Math.floor((now + i * 733 + t.seed) / life), q = ((now + i * 733 + t.seed) % life) / life, r = srand(j * 131 + i * 17 + d), over = r() < (t.fire === 3 ? .45 : .2), reach = over ? .75 + r() * .3 : .42 + r() * .14, side = (r() - .5) * 18, top = 12 + r() * 16;
        const k = Math.min(1, q / .8), at = f => [x0 + (x1 - x0) * reach * f + side * f + Math.sin(f * 9 + i) * 1.5, y0 + ((over ? y1 : (y0 + y1) / 2 + 6) - y0) * f - Math.sin(f * Math.PI) * top];
        if (q < .8) for (let m = 4; m >= 0; m--) { const f = k - m * .035; if (f < 0) continue; const [x, y] = at(f); wx.globalAlpha = 1 - m * .17; P(wx, x, y, m ? 1 : 2, m ? 1 : 2, m === 0 ? '#fff2b0' : m < 3 ? '#ffa030' : '#c8401a'); }
        else { const [x, y] = at(1), f = (q - .8) / .2; wx.globalAlpha = 1 - f; if (over) { P(wx, x, y - 1, 2, 2, '#ff8a2a'); P(wx, x + 1, y - 2 - f * 4, 1, 1, '#ffd23f'); } else for (let m = 0; m < 3; m++) P(wx, x - 1 + m * 2 - f * 2, y - f * (5 + m * 3), 2, 2, '#e8f4f4'); }   // over: it glows on the far bank; otherwise a puff of steam
      }
    }
    wx.globalAlpha = 1;
  }
  // one flame that keeps its place and only licks and breathes
  function flameAt(x, by, h, time, i = 0) {
    h = Math.round(h * (.9 + .14 * Math.sin(time / 170 + i * 2.1))); if (h < 2) return;
    const img = ART.flame(h, Math.floor(time / 110 + i * 1.7) % 4); wx.drawImage(img, Math.round(x - img.width / 2), Math.round(by - h));
  }
  function glowAt(cx, cy, rx, ry, col, a) { const img = ART.glow(Math.round(rx), Math.round(ry), col); wx.globalAlpha = Math.max(0, Math.min(1, a)); wx.drawImage(img, Math.round(cx - img.width / 2), Math.round(cy - img.height / 2)); wx.globalAlpha = 1; }
  function fireOn(t, f, time, k = 1, flamesOnly = false) {   // k: 0..1 how far the fire has taken hold
    k = Math.max(0, Math.min(1, k));
    const ox = tileX(t.x, t.y), oy = tileY(t.y), r = srand(t.seed + 3), breathe = .06 * Math.sin(time / 260 + t.seed);
    if (!flamesOnly) glowAt(ox + TW / 2, oy + TH / 2 - (f === 3 ? 8 : 0), TW * (f === 3 ? .95 : f === 2 ? .8 : .66), TH * (f === 3 ? 1.35 : f === 2 ? .95 : .72), f === 3 ? '#ff3a10' : f === 2 ? '#ff5a14' : '#ff7a1a', (.5 + f * .14 + breathe) * k);
    const n = f === 1 ? 6 : f === 2 ? 9 : 12, hmax = (f === 1 ? 9 : f === 2 ? 18 : 34) * k, pts = [];
    for (let i = 0; i < n; i++) pts.push([ox + 3 + ((i + .2 + r() * .6) / n) * (TW - 6), oy + 7 + r() * (TH - 7), hmax * (.45 + r() * .55), i]);
    if (f === 3) for (let i = 0; i < 4; i++) pts.push([ox + 6 + i * 9 + r() * 3, oy + 2 + r() * 5 - 6, 14 + r() * 10, i + 20]);   // the crowns themselves
    pts.sort((a, b) => a[1] - b[1]);
    for (const [px, py, h0, i] of pts) { const h = i < 20 ? h0 * (1.15 - .55 * (py - oy) / TH) : h0; if (kindAt(px, py - 1) === WATER) continue; flameAt(px, py, h, time, i + t.seed % 7); }
    for (let i = 0; i < 5; i++) { const a = (Math.floor(time / 240) + i * 3 + t.seed) % 5; P(wx, ox + 3 + (i * 8 + t.seed) % (TW - 6), oy + TH - 4 - (i * 5) % (TH - 8), 1, 1, a < 2 ? '#ffd23f' : a < 4 ? '#ff7a1a' : '#a8301a'); }   // glowing embers in the litter
  }
  function drawFire(t, time) {
    {
      const ox = tileX(t.x, t.y), oy = tileY(t.y), f = t.fire;
      fireOn(t, f, time);
      if (vrnd() < .12 * f + .06) particles.push({ x: ox + 4 + vrnd() * (TW - 8), y: oy + 4 - (f === 3 ? 26 : f * 5), vx: 0, vy: -.25 - vrnd() * .2, life: 70 + vrnd() * 60, max: 130, kind: 'smoke', s: 1.5 + f, c: f === 3 ? 2 : t.type === 'peat' ? 1 : 0 });
      if (f >= 2 && vrnd() < .3 * f) particles.push({ x: ox + vrnd() * TW, y: oy - (f === 3 ? 22 : 4), vx: (vrnd() - .5) * .6, vy: -.6 - vrnd() * .6, life: 25 + vrnd() * 20, max: 45, kind: 'ember', s: 1 });
    }
  }
  function stepParticles() {
    const w = S.weather || { windTo: 0, ws: 0 }, [dx, dy] = DIRV[w.windTo], wv = .12 * w.ws;
    for (const p of particles) {
      p.life--; p.x += p.vx + dx * wv; p.y += p.vy + dy * wv * .5;
      if (p.kind === 'smoke') { const q = p.life / p.max, img = ART.puff(Math.round(clamp(p.s * .6 + (1 - q) * Math.min(3.4, p.s * 1.1), 1, 8)), p.c || 0); wx.globalAlpha = Math.max(0, Math.min(.5, q * .9)); wx.drawImage(img, Math.round(p.x - img.width / 2), Math.round(p.y - img.height / 2)); }
      else if (p.kind === 'ember') { P(wx, p.x, p.y, 1, 1, p.life > 15 ? '#ffd23f' : '#ff7a1a'); }
      else if (p.kind === 'water') { P(wx, p.x, p.y, 1, 2, '#bfe6ff'); p.vy += .05; }
      else if (p.kind === 'spark') { P(wx, p.x, p.y, 1, 1, p.c || '#fff6a0'); p.vy += .04; }
      else if (p.kind === 'snow') { wx.globalAlpha = Math.min(1, p.life / 25, (p.max - p.life) / 15); P(wx, p.x, p.y, p.s, p.s, '#ffffff'); }
      wx.globalAlpha = 1;
    }
    particles = particles.filter(p => p.life > 0);
    if (particles.length > 1200) particles.splice(0, particles.length - 1200);
    if (S.winter) {   // snow falls over the whole map; while winter arrives it is a storm
      const storm = cur && cur.type === 'freeze', n = storm ? 9 : vrnd() < WORLD_W / 1100 ? 1 : 0;
      for (let i = 0; i < n; i++) { const l = 90 + vrnd() * 160; particles.push({ x: vrnd() * (WORLD_W + 80) - (storm ? 80 : 0), y: vrnd() * WORLD_H - 40, vx: storm ? .7 + vrnd() * .8 : (vrnd() - .5) * .3, vy: storm ? .9 + vrnd() * .8 : .35 + vrnd() * .35, life: l, max: l, kind: 'snow', s: vrnd() < .25 ? 2 : 1 }); }
    }
  }
  function drawMarker(m, time) {
    const ox = tileX(m.x, m.y), oy = tileY(m.y), on = Math.floor(time / 400) % 2, t = tile(m.x, m.y);
    const ch = igniteChance(t, m.kind);
    wx.globalAlpha = .42; hexFill(m, 1, '#0a0a0a'); wx.globalAlpha = 1;
    if (m.kind === 'lightning') {
      const col = on ? '#ffe066' : '#fff7c2';
      wx.drawImage(ART.cloud(26, 2, ['#5a6078', '#868ca4', '#b8bdd0']), ox + 3, oy - 15);
      [[9, 0], [8, 1], [7, 2], [6, 3], [6, 4], [7, 4], [8, 4], [9, 4], [8, 5], [7, 6], [6, 7], [5, 8]].forEach(([x, y]) => P(wx, ox + 8 + x - 4, oy - 5 + y * 2, 3, 2, on ? '#c8961a' : '#e0b030')); [[9, 0], [8, 1], [7, 2], [6, 3], [6, 4], [7, 4], [8, 4], [9, 4], [8, 5], [7, 6], [6, 7], [5, 8]].forEach(([x, y]) => P(wx, ox + 8 + x - 4, oy - 5 + y * 2, 2, 2, col));
    } else {
      const bad = m.kind === 'arson', fx0 = ox + 12, fy0 = oy + TH - 5;
      if (bad) { fig('stand', fx0, fy0, ARSONIST); lineAt(fx0 + 4, fy0 - 6, fx0 + 5, fy0 - 11, '#8a5a2e'); flameAt(fx0 + 6, fy0 - 10, 5, time); glowAt(fx0 + 6, fy0 - 12, 7, 6, '#ff7a1a', .4); }
      else { fig(on ? 'stand' : 'dig', fx0, fy0, CAMPER); glowAt(ox + 24, fy0 - 2, 9, 6, '#ff7a1a', .5); lineAt(ox + 21, fy0, ox + 27, fy0 - 1, '#6a4a2a'); lineAt(ox + 27, fy0, ox + 21, fy0 - 1, '#8a5a2e'); flameAt(ox + 24, fy0, 6, time); }
    }
    // chance that the strike or spark actually catches in the fuel here (it drops after a prescribed burn, fuel break, ...)
    const pc = Math.round(ch * 100), col = ch > .6 ? '#e0322a' : ch > .35 ? '#f08a24' : ch > .15 ? '#f2c230' : '#8fe08a', s = String(Math.min(99, pc));
    labels.push({ x: ox + TW + 5, y: oy + TH + 2, text: s + '%', col });   // written on the screen, not in the world, so it is readable at every zoom
    if (on) hexLine(m, 0, m.kind === 'lightning' ? '#ffe066' : '#ff7a1a');
  }
  const FUEL_C = ['#6a6a6a', '#3fae4a', '#a8c83a', '#f2c230', '#f08a24', '#e0322a'], fuelCard = c => CARDS[c.k].cat === 'Prevent' && !['farfire', 'peat', 'young'].includes(CARDS[c.k].target);
  const STAR = ['.....k.....', '....kyk....', '....kyk....', 'kkkkywykkkk', 'kyyywwyyyYk', '.kyywyyyYk.', '..kyyyyYk..', '..kyyyyYk..', '.kyyYkYyYk.', '.kyYk.kYYk.', '.kkk...kkk.'].map(r => [...r]), STAR_C = { k: '#2a1604', y: '#ffd23f', w: '#fffbd8', Y: '#d8960e' };
  const starImg = (() => { const [c, x] = mk(11, 11); STAR.forEach((r, j) => r.forEach((k, i) => { if (k !== '.') P(x, i, j, 1, 1, STAR_C[k]); })); return c; })();
  function drawLabels(toScreen, s, dpr) {   // the ignition chances: about 20 screen pixels high on the whole map, larger when you zoom in
    const f = Math.round(clamp(TH * .62 * s, 20 * dpr, 40 * dpr)), h = Math.round(f * .78), pad = Math.round(f * .16);
    vx.font = `${f}px ${FONT}`; vx.textAlign = 'left'; vx.textBaseline = 'middle';
    for (const l of labels) {
      const [x, y] = toScreen(l.x, l.y);
      if (l.star) { const k = Math.max(Math.round(s), Math.round(2 * dpr)), up = Math.floor(performance.now() / 350) % 2; vx.drawImage(starImg, Math.round(x - 5.5 * k), Math.round(y - 5.5 * k) - up * k, 11 * k, 11 * k); continue; }   // a good spot for the selected card
      const w = Math.ceil(vx.measureText(l.text).width) + pad * 2, x0 = Math.round(x - w), y0 = Math.round(y - h);
      vx.fillStyle = '#0a0a0a'; vx.fillRect(x0 - dpr, y0 - dpr, w + 2 * dpr, h + 2 * dpr); vx.fillStyle = l.col; vx.fillRect(x0 - dpr, y0 + h, w + 2 * dpr, 2 * dpr);
      vx.fillText(l.text, x0 + pad, y0 + h / 2);
    }
    vx.textBaseline = 'alphabetic';
  }
  function drawSelection(time, ui) {
    if (!ui.card) return;
    const k = ui.card.k, pulse = Math.floor(time / 300) % 2;
    // few targets: an outline each. Many targets: one calm line around all of them. Prevent cards show how much fuel each tile holds.
    const base = costOf(ui.card), ok = CARDS[k].target === 'none' ? CARDS[k].cat === 'Community' ? S.grid.filter(t => t.type === 'town') : [] : S.grid.filter(t => validTarget(k, t)), few = ok.length <= 14, tint = fuelCard(ui.card), set = new Set(ok);
    if (tint) { wx.globalAlpha = .42; for (const t of ok) hexFill(t, 0, FUEL_C[Math.min(5, Math.ceil(t.fuel))]); wx.globalAlpha = 1; }
    if (!few) { wx.globalAlpha = .75; rim(t => set.has(t), '#ffe890', null, 1, true); wx.globalAlpha = 1; }
    for (const t of ok) {
      if (costOf(ui.card, t) < base) { wx.globalAlpha = few ? 1 : .55; hexLine(t, 1, pulse || !few ? '#5fe0ff' : '#c8f6ff'); if (few) hexLine(t, 2, pulse ? '#5fe0ff' : '#c8f6ff'); wx.globalAlpha = 1; }
      else if (few) hexLine(t, 1, pulse ? '#ffd23f' : '#fff3b0');
    }
    for (const { t } of ui.spots || []) if (t !== ui.pending) { glowAt(tcx(t.x, t.y), tcy(t.y), 14, 10, '#ffd23f', .5); labels.push({ x: tcx(t.x, t.y), y: tcy(t.y), star: 1 }); }
    const focus = ui.pending || ui.hover;
    if (focus && focus !== 'self' && validTarget(k, focus)) {
      for (const a of areaOf(k, focus, S.orient, ui.card.up)) { wx.globalAlpha = .35; hexFill(a, 0, CARDS[k].c); wx.globalAlpha = 1; hexLine(a, 0, '#ffffff'); }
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
    geese: ['Honk!', 'Honk honk! (they close the V)', 'Goose: next stop, James Bay!', 'Goose: your turn to lead.', 'Goose: smoke ahead, we go around.'],
    beaver: ['*SLAP!* (the tail means danger)', 'Beaver: dam good work.', 'Beaver: fire? Not on my pond.', 'Beaver: (carries a branch, very busy)', 'Beaver: my dam, my rules.'],
    loon: ['Hoo-hoo-hoooo!', '(the loon dives)', 'Loon: this lake also fills water bombers.']
  };
  const pokes = {};
  function line(kind) { const L = LINES[kind], n = pokes[kind] = (pokes[kind] || 0) + 1; return kind === 'moose' ? L[Math.min(L.length - 1, n - 1)] : L[Math.floor(vrnd() * L.length)]; }
  let spVer = -1, spCache = [], crCache = [], pyCache = [], cpCache = [];
  // While years or seasons pass, people and animals hurry: their clock runs faster than the one of the flames and the water.
  let lifeT = performance.now(), lifeOff = 0;
  const rush = () => S.filming === 2 ? 5 : isTurn(cur) && !S.winter ? 3.5 : 1;
  let wild = [], wildKey = '', lastChat = 0, nextChat = 60000 + Math.random() * 120000;
  const mapKey = () => sizeKey + S.grid[0].seed + '.' + S.grid[S.grid.length - 1].seed;   // a new run on a map of the same size is a new map
  function initWild() {
    wildKey = mapKey(); wild = [];
    const land = S.grid.filter(t => ['grass', 'aspen', 'peat'].includes(t.type)), lake = S.grid.filter(t => t.type === 'water');
    if (land.length) { const t = land[Math.floor(vrnd() * land.length)]; wild.push({ k: 'moose', x: tcx(t.x, t.y), y: tcy(t.y) + 6, tx: tcx(t.x, t.y), ty: tcy(t.y) + 6, wait: 0, flip: 1 }); }
    if (lake.length) { const t = lake[Math.floor(vrnd() * lake.length)]; wild.push({ k: 'loon', x: tcx(t.x, t.y), y: tcy(t.y) + 4, dive: 0 }); }
  }
  function updWild(now, dt) {
    const hurry = rush(); lifeT += dt * Math.min(hurry, 3); lifeOff = lifeT - now;
    if (wildKey !== mapKey()) initWild();
    const ponds = S.grid.filter(t => t.beav); wild = wild.filter(a => a.k !== 'beaver' || ponds.includes(a.t)); for (const t of ponds) if (!wild.some(a => a.t === t)) wild.push({ k: 'beaver', t, q: t.seed % 7, x: tcx(t.x, t.y), y: tcy(t.y), dive: 0, flip: 1 });
    for (const a of wild) {
      if (a.k === 'moose') {
        const tl = tileAt(a.x, a.y);
        if (tl && tl.fire > 0) a.wait = 0;   // moose leave burning ground in a hurry
        if (a.wait > 0) { a.wait -= dt * hurry * (hurry > 1 ? 2 : 1); continue; }
        const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy), sp = (tl && tl.fire > 0 ? .08 : .015 * hurry) * dt;
        if (d < 1) { const c = S.grid.filter(t => cheb(t, tl || t) <= 2 && t.type !== 'water' && t.type !== 'town' && t.fire === 0 && !t.tower && !t.radioT); const n = c[Math.floor(vrnd() * c.length)]; if (n) { a.tx = tcx(n.x, n.y) + (vrnd() - .5) * 20; a.ty = tcy(n.y) + 6; } a.wait = 2000 + vrnd() * 6000; }
        else { a.x += dx / d * Math.min(d, sp); a.y += dy / d * Math.min(d, sp); a.flip = dx > 0 ? 1 : -1; }
      } else if (a.k === 'beaver') {   // laps around the lodge, on some of them with a branch
        a.q += dt * .00022 * hurry; const X = tcx(a.t.x, a.t.y), Y = tcy(a.t.y) - 1, nx = X + Math.cos(a.q) * 12, ny = Y + 2 + Math.sin(a.q) * 4; a.flip = nx > a.x ? 1 : -1; a.x = nx; a.y = ny; if (a.dive <= 0 && vrnd() < .00006 * dt) a.dive = 2200;
      } else if (a.k === 'loon' && a.dive <= 0 && vrnd() < .0008 * dt) a.dive = 1500;
      if (a.dive > 0) a.dive -= dt;
    }
  }
  function tileAt(x, y) {   // the hexagon whose middle is nearest
    if (x < 0 || x >= WORLD_W || y < BOARD_Y - 4 || y >= BOARD_Y + H * TH) return null;
    let best = null, bd = 1e9; const r0 = Math.floor((y - BOARD_Y) / TH);
    for (let r = Math.max(0, r0 - 1); r <= Math.min(H - 1, r0 + 1); r++) { const c = clamp(Math.floor((x - (r & 1) * TW / 2) / TW), 0, W - 1), d = Math.hypot((x - tcx(c, r)) / TW, (y - tcy(r)) / TH * .866); if (d < bd) { bd = d; best = tile(c, r); } }
    return best;
  }
  // moose, 22 x 18, facing right: standing, two walking steps, or head down grazing
  const MB = ['......................', '......................', '......................', '...lllllhhh...........', '..lbbbbbbbbbl.........', '.dbbbbbbbbbbbb........', '.dbbbbbbbbbbbb........', '.dbbbbbbbbbbbd........', '..dbbbbbbbbdd.........', '..ddddbbbddd..........'];
  const MH = ['...........aa....aa...', '..........a.aa..aa.a..', '...........aaaaaaa....', '.............bb.......', '............lbbb......', '............bbkbb.....', '............bbbbbs....', '...........bbb.bbs....', '...........bb..n......', '...........b..........'];
  const ML = [['...d.b....d.b', '...d.b....d.b', '...d.b....d.b', '...d.b....d.b', '...d.b....d.b', '...k.k....k.k'], ['..d..b....d..b', '..d..b....d..b', '..d...b..d...b', '.d....b..d...b', '.d....b..d...b', '.k....k..k...k'], ['...db......db', '...db......db', '...db......bd', '...bd......bd', '...bd......bd', '...kk......kk']];
  const MP = { l: '#8a6240', h: '#9a7048', b: '#6a4628', d: '#4a2e1a', k: '#241610', a: '#d8c098', s: '#a88a68', n: '#4a2e1a' }, moose = {};
  function mooseImg(step, graze) {
    const key = step + '' + graze; if (moose[key]) return moose[key];
    const [c, x] = mk(22, 18), put = (rows, ox, oy) => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (MP[ch]) P(x, ox + i, oy + j, 1, 1, MP[ch]); }));
    put(ML[step], 0, 12); put(MB, 0, 3); put(MH, graze ? 1 : 0, graze ? 7 : 0);
    return moose[key] = c;
  }
  const LOON = ['........kk..', '.......krkbb', '.......kk...', '.......wk...', '.kwkwkkww...', 'kkkwkwkkw...', '.kwwwwwww...'], LP = { k: '#1c2024', w: '#eef0ea', r: '#d8322a', b: '#5a6068' };   // checkered back, white collar, red eye
  function drawWild(a, now) {
    {
      const x = Math.round(a.x), y = Math.round(a.y);
      if (a.k === 'moose') {
        const step = a.wait > 0 ? 0 : 1 + Math.floor(now / 180) % 2, graze = a.wait > 0 && Math.floor(now / 1700) % 3 === 0;
        shadowAt(x, y, 14); blitDir(mooseImg(step, graze), x - 11, y - 18, a.flip);
      } else if (a.k === 'beaver' && !S.winter) {
        if (a.dive > 0) { const q = 1 - Math.min(1, a.dive / 2200), s = 3 + q * 9; wx.globalAlpha = 1 - q; for (let i = 0; i < 6.28; i += .35) P(wx, x + Math.cos(i) * s, y + Math.sin(i) * s * .4, 1, 1, '#d4f0fa'); wx.globalAlpha = 1; return; }
        const w = Math.floor(now / 260) % 2; blitDir(ART.beaver('swim', Math.floor(a.q / 6.283) % 2), x - 10, y - 9, a.flip); P(wx, x - 9, y + 1, 18, 1, '#8fd0f0'); for (let i = 1; i < 4; i++) { P(wx, x - a.flip * (8 + i * 3 + w), y + 1 + (i >> 1), 2, 1, '#bfe6f6'); P(wx, x - a.flip * (8 + i * 3 + w), y - (i >> 1), 2, 1, '#7cbfe0'); }
      } else if (a.k === 'loon' && !S.winter && a.dive <= 0) {
        const bob = Math.floor(now / 500) % 2;
        LOON.forEach((r, j) => [...r].forEach((ch, i) => { if (LP[ch]) P(wx, x - 6 + i, y - 7 + j + bob, 1, 1, LP[ch]); }));
        P(wx, x - 7, y + bob, 13, 1, '#8fd0f0'); P(wx, x - 10 - bob, y + 1, 4, 1, '#5a9ad0'); P(wx, x + 5 + bob, y + 1, 3, 1, '#5a9ad0');
      }
    }
  }
  // clicking the map with no card selected: people, animals and places answer back
  const rangerAt = (t, now, clock) => { const a = (typeof clock === 'number' ? clock : lifeT) / 2600 + t.seed, r = patrolR(t); return [tcx(t.x, t.y) + Math.cos(a) * TW * .95 * r, tcy(t.y) + Math.sin(a) * TH * .8 * r + 6, a]; };
  // who is under the pointer: the figures themselves, not the tile they belong to
  function who(x, y) {
    const now = performance.now(), z = Math.max(0, 7 / (RENDER.scale || 1) - 3);   // zoomed out, a little more room to click
    const g = LIGHT.gooseAt(x, y, now, z); if (g) return { k: 'geese', x: g[0], y: g[1] };
    for (const a of wild) if (Math.hypot(a.x - x, a.y - 7 - y) < (a.k === 'moose' ? 12 : 9) + z && !(a.k !== 'moose' && (S.winter || a.dive > 0))) return { k: a.k, a, x: a.x, y: a.y };
    if (!S.winter) for (const t of S.grid) if (t.patrol) { const [px, py] = rangerAt(t, now); if (Math.abs(x - px) < 8 + z && y > py - 19 - z && y < py + 3 + z) return { k: 'patrol', t, x: px, y: py }; }
    return null;
  }
  function poke(t, x, y) {
    const w = who(x, y);
    if (w && w.k === 'geese') { say(w.x, w.y - 8, line('geese')); sfx('geese'); LIGHT.honk(performance.now()); return true; }
    if (w && w.k === 'patrol') { say(w.x, w.y - 20, line('patrol')); return true; }
    if (w && w.a) { const a = w.a;
      if (a.k === 'moose') { say(a.x, a.y - 16, line('moose')); sfx('moose'); if ((pokes.moose || 0) >= 5) { pokes.moose = 0; a.wait = 0; a.tx = a.x + 80 * -a.flip; } }
      else if (a.k === 'beaver') { say(a.x, a.y - 9, line('beaver')); sfx('splash'); a.dive = 2200; if (!S.seen.beaver && !S.practice) note('beaver'); }
      else { say(a.x, a.y - 8, line('loon')); sfx('loon'); a.dive = 1600; }
      return true;
    }
    if (!t || S.winter) return false;   // in winter a click only tells what is there
    const top = tileY(t.y) - 8, cxx = tcx(t.x, t.y);
    if (t.memorial) { floats.push({ text: 'In memory of a ground crew. LCES saves lives.', x: cxx, y: top, col: '#f4f4ee', life: 160, slow: 1 }); return true; }
    if (t.crew) { say(cxx + 8, top, line('crew')); return true; }
    if (t.tower) { say(cxx, top - 30, line('lookout')); return true; }
    const m = S.markers.find(m => m.x === t.x && m.y === t.y && m.kind === 'human');
    if (m) { say(cxx, top, vpick(['Just a small campfire, it is fine!', 'Fire ban? What fire ban?', 'Marshmallow time!'])); return true; }
    if (t.beav) { say(cxx, top, vpick(['A lodge: the door is under water.', 'Wet ground all around. Fire hates it.', 'Dead trees in the pond: woodpeckers love them.'])); return true; }
    if (t.type === 'town') { const n = (pokes.townN = (pokes.townN || 0) + 1); say(cxx, top, n > 4 ? line('townMad') : line('town')); if (n > 7) pokes.townN = 0; return true; }
    if (t.fire === 3) { say(cxx, top, line('crown')); return true; }
    if (t.fire > 0) { say(cxx, top, line('fire')); return true; }
    const kind = { burned: 'burned', pine: 'pine', spruce: 'spruce', aspen: 'aspen', peat: 'peat', grass: 'grass' }[t.type];
    if (kind && vrnd() < .7) { say(cxx, top, line(kind)); return true; }
    return false;
  }
  // now and then someone on the map talks to themselves
  function chatter(now) {   // every 1 to 3 minutes someone (or something) on the map says a line in a small bubble
    if (!lastChat) { lastChat = now; return; }
    if (busy() || now - lastChat < nextChat) return; lastChat = now; nextChat = 60000 + Math.random() * 120000;
    const who = [];
    for (const t of S.grid) { if (t.patrol) who.push(['patrol', t]); if (t.crew) who.push(['crew', t]); if (t.tower) who.push(['lookout', t]); }
    const town = S.grid.filter(t => t.type === 'town'); if (town.length) who.push(['town', town[Math.floor(vrnd() * town.length)]]);
    const KIND = { burned: 'burned', pine: 'pine', spruce: 'spruce', aspen: 'aspen', peat: 'peat' };
    const land = S.grid.filter(t => KIND[t.type] && !t.fire); for (let i = 0; i < 2 && land.length; i++) { const t = land[Math.floor(vrnd() * land.length)]; who.push([KIND[t.type], t]); }
    if (!who.length) return;
    const [k, t] = who[Math.floor(vrnd() * who.length)];
    say(tcx(t.x, t.y) + (k === 'crew' ? 8 : 0), tileY(t.y) - (k === 'lookout' ? 38 : 8), line(k), 360, 1);
  }


  // ---------- little people ----------
  const FF = { hat: ['#f6f2e6', '#c4bcac'], shirt: ['#f6d24a', '#c89a22'], pants: ['#4e6a3e', '#34482a'] };        // wildland firefighter, white hard hat
  const HOT = { hat: ['#e8443a', '#a82a22'], shirt: ['#f6d24a', '#c89a22'], pants: ['#3e4a56', '#28323c'] };       // hotshot, red hard hat
  const RANGER = { hat: ['#a8824a', '#74562c'], shirt: ['#5a9a5e', '#3a7042'], pants: ['#6a5a3e', '#4a3e2a'] };
  const VOLUNTEER = { hat: ['#f2f0e8', '#b8b4a8'], shirt: ['#d8443a', '#9a2a24'], pants: ['#3a3a44', '#26262e'] };
  const CAMPER = { hair: '#4a3020', shirt: ['#e8803a', '#b05a20'], pants: ['#4a5a8a', '#303c62'] }, ARSONIST = { hair: '#1e1614', shirt: ['#5a2a30', '#3a1a20'], pants: ['#2e2e38', '#1e1e26'] };
  const FOLK = [{ hair: '#6a3a1a', shirt: ['#e86a94', '#b04468'], pants: ['#4a5a8a', '#303c62'] }, { hair: '#2a1e18', skin: ['#a8744a', '#7a5030'], shirt: ['#4a90d0', '#2f66a0'], pants: ['#5a4a3a', '#3e3228'] }, { hair: '#c89a4a', shirt: ['#9a7ab8', '#6e5290'], pants: ['#3e4a56', '#28323c'] }, { hair: '#1e1a18', skin: ['#d8a070', '#a87448'], shirt: ['#f2c230', '#b88a1a'], pants: ['#4e6a3e', '#34482a'] }];
  function shadowAt(x, by, w, a = .28) { wx.globalAlpha = a; P(wx, x - w / 2, by - 1, w, 1, '#06140c'); P(wx, x - w / 2 + 1, by, w - 2, 1, '#06140c'); wx.globalAlpha = 1; }
  // a person with their feet on by, centred on x. pose: stand, back, walk, dig, kid
  function fig(pose, x, by, o, flip) { const img = CARDART.sprite(pose, o, flip); shadowAt(x, by, 7); wx.drawImage(img, Math.round(x - img.width / 2), Math.round(by - img.height)); }
  function walker(x, by, o, now, flip, ph = 0, ms = 130) { const s = Math.floor(now / ms + ph) % 2; fig(s ? 'walk' : 'pass', x, by - (s ? 0 : 1) + (s ? 0 : 1), o, flip); }
  function lineAt(x0, y0, x1, y1, c, w = 1) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) P(wx, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, w, 1, c); }
  // digging with a Pulaski: raised over the shoulder, then into the soil. Returns true on the stroke
  function digger(x, by, o, now, ph = 0, flip = false, ms = 210) {
    const s = Math.floor(now / ms + ph * 1.3) % 3, d = flip ? -1 : 1;
    if (s === 0) { fig('stand', x, by, o, flip); lineAt(x + 3 * d, by - 6, x - 1 * d, by - 16, '#8a5a2e'); P(wx, x - 1 * d - (d > 0 ? 3 : 1), by - 17, 5, 2, '#c8ccd0'); P(wx, x - 1 * d - (d > 0 ? 3 : 1), by - 15, 1, 1, '#7a8086'); }
    else { fig('dig', x, by, o, flip); lineAt(x + 3 * d, by - 6, x + 8 * d, by - 1, '#8a5a2e'); P(wx, x + 8 * d - 1, by - 2, 3, 2, '#c8ccd0'); P(wx, x + 8 * d - 1, by, 3, 1, '#7a8086'); if (s === 1 && vrnd() < .35) particles.push({ x: x + 8 * d, y: by - 2, vx: (.4 + vrnd() * .7) * d, vy: -.8 - vrnd() * .8, life: 20, max: 20, kind: 'spark', c: vrnd() < .5 ? '#86603a' : '#5a3e28' }); }
    return s === 1;
  }
  function bucket(x, y, full) { P(wx, x, y - 1, 3, 1, '#6a7278'); P(wx, x, y, 3, 3, '#9aa4ac'); P(wx, x + 2, y, 1, 3, '#707a82'); P(wx, x, y, 3, 1, full ? '#5fb0ff' : '#c8d0d6'); }
  // ---------- radio network: a repeater mast on the map and walkie-talkies on crews and patrols ----------
  // a radio watchtower: timber lookout legs and cab with a satellite dish and whip antenna on the roof
  function drawMast(t, now, grow = 1) {
    const x = Math.round(tcx(t.x, t.y)), base = Math.round(tileY(t.y) + TH - 4), h = Math.round(40 * grow);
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
  function drawRanger(x, y, now, flip, carry = true) {   // with the bucket in hand a ranger is on the move, otherwise standing
    if (carry) { walker(x, y, RANGER, now, flip, 0, 170); bucket(Math.round(x + (flip ? -7 : 4)), Math.round(y - 6 + Math.floor(now / 170) % 2), true); }
    else fig('stand', x, y, RANGER, flip);
  }
  function pitch(ox, by, g = 1) {   // the crew's tent, at the back left of their tile. g: 0..1 while it is being put up
    const tent = ART.tent(), h = Math.round(tent.height * Math.min(1, g)); if (h < 2) return; const y = by - 5;
    shadowAt(ox + 11, y, 20); wx.drawImage(tent, 0, 0, tent.width, tent.height, Math.round(ox + 10 - tent.width / 2), y - h, tent.width, h);
  }
  // A scene is drawn as if the fire is on the right. With the fire on the left the whole scene is turned round its middle, sparks and dust too.
  function mirrored(cx, dir, draw) {
    if (dir > 0) { draw(); return; }
    const n = particles.length; wx.save(); wx.translate(2 * Math.round(cx), 0); wx.scale(-1, 1); draw(); wx.restore();
    for (let i = n; i < particles.length; i++) { particles[i].x = 2 * cx - particles[i].x; particles[i].vx = -particles[i].vx; }
  }
  const faces = new Map(), side = (x, y, ox, oy) => tcx(x, y) >= tcx(ox, oy) ? 1 : -1;   // the side a crew came from, so that it keeps looking the way it went
  function faceOf(t) {   // 1: the fire is to the right of this crew, -1: to the left
    const k = t.x + ',' + t.y, f = S.grid.filter(o => o.fire > 0 && o !== t && cheb(o, t) <= 3).sort((a, b) => cheb(a, t) - cheb(b, t) || b.fire - a.fire)[0];
    if (f) faces.set(k, side(f.x, f.y, t.x, t.y)); return faces.get(k) || 1;
  }
  // the fire a crew works on: a wall of flames on the far side of the tile, drawn in front of the trees so that it can always be seen. f: 3 crown .. 0 out
  function workFire(cx, by, f, now) {
    if (f <= .05) return; const h = 5 + f * 9;
    glowAt(cx + 12, by - 6 - f * 3, 20 + f * 3, 13 + f * 4, f > 2 ? '#ff3a10' : '#ff6a14', Math.min(.75, .3 + f * .18));
    [[4, -9, .8], [13, -11, 1], [21, -8, .75], [8, -4, .7], [17, -5, .9], [6, 1, .55], [13, 2, .7], [20, 0, .5]].forEach(([x, y, q], i) => { if (i < 3 + f * 2.4) flameAt(cx + x, by + y, Math.max(4, h * q), now, i); });
    if (vrnd() < .16 * f) particles.push({ x: cx + 6 + vrnd() * 16, y: by - 10 - f * 5, vx: 0, vy: -.4, life: 50, max: 50, kind: 'smoke', s: 2 + f * .6, c: f > 2 ? 2 : 0 });
    if (vrnd() < .12 * f) particles.push({ x: cx + 4 + vrnd() * 18, y: by - 8, vx: (vrnd() - .5) * .5, vy: -.7 - vrnd() * .5, life: 26, max: 26, kind: 'ember', s: 1 });
  }
  // While the years pass, a crew leaves its tent, walks to the nearest fire, digs there, and comes home.
  let hands = new Map();
  function filmCrew(t, now, dt, act) {
    const key = t.x + ',' + t.y, hx = tileX(t.x, t.y) + 22, hy = tileY(t.y) + TH - 3; let L = hands.get(key);
    if (!L) hands.set(key, L = [0, 1, 2].map(i => ({ x: hx + i * 6, y: hy + i % 2, tx: hx, ty: hy, wait: i * 260, work: 0, flip: false })));
    act(tileY(t.y) + TH - 6, () => { pitch(tileX(t.x, t.y), tileY(t.y) + TH - 3); cover(tileX(t.x, t.y) - 2, tileY(t.y) - 2, tileX(t.x, t.y) + TW + 4, tileY(t.y) + TH - 2); });
    const dry = (x, y) => { const o = tileAt(x, y); return o && o.type !== 'water'; }, way = (m, x, y) => [.25, .5, .75, 1].every(q => dry(m.x + (x - m.x) * q, m.y + (y - m.y) * q));
    const fire = S.winter ? null : S.grid.filter(o => o.fire > 0 && cheb(o, t) <= 5).sort((a, b) => cheb(a, t) - cheb(b, t))[0];
    L.forEach((m, i) => {
      const goal = S.winter ? [hx + i * 5, hy] : fire ? [tcx(fire.x, fire.y) + (m.x < tcx(fire.x, fire.y) ? -13 : 13) + i * 3 - 3, tcy(fire.y) + 5 + i * 3] : null;
      if (goal && (m.fire !== (fire ? fire.x + ',' + fire.y : 'home'))) { m.fire = fire ? fire.x + ',' + fire.y : 'home'; if (way(m, goal[0], goal[1])) { m.tx = goal[0]; m.ty = goal[1]; m.wait = Math.min(m.wait, i * 90); m.work = fire ? 1 : 0; } }
      if (!goal && m.fire) { m.fire = null; m.work = 0; m.wait = 200 * i; }
      const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy); let walk = false;
      if (m.wait > 0) m.wait -= dt;
      else if (d > 1) { const sp = Math.min(d, .062 * dt); m.x += dx / d * sp; m.y += dy / d * sp; if (Math.abs(dx) > .5) m.flip = dx < 0; walk = true; }
      else if (!goal) for (let n = 0; n < 6; n++) { const a = vrnd() * 6.28, r = 24 + vrnd() * 50, x = n < 5 ? hx + Math.cos(a) * r : hx, y = n < 5 ? hy + Math.sin(a) * r * .7 : hy; if (way(m, x, y)) { m.tx = x; m.ty = y; m.wait = 300 + vrnd() * 900; m.work = vrnd() < .5 ? 1 : 0; break; } }
      if (S.winter && d <= 1.5) return;   // inside, by the stove
      act(m.y, () => { const x = Math.round(m.x), y = Math.round(m.y); if (walk) walker(x, y, FF, now, m.flip, i, 85); else if (m.work) digger(x, y, FF, now, i, m.flip, 260); else fig('stand', x, y, FF, m.flip); cover(x - 7, y - 16, x + 8, y, .6); });
    });
  }
  function drawCrew(t, now) { mirrored(tcx(t.x, t.y), faceOf(t), () => crewCamp(t, now)); }
  function crewCamp(t, now) {
    const ox = tileX(t.x, t.y), oy = tileY(t.y), by = oy + TH - 3;
    // a small orange tent and two wildland firefighters in yellow: one leans on a shovel, one keeps working
    pitch(ox, by);
    fig('stand', ox + 25, by - 1, FF); lineAt(ox + 30, by - 12, ox + 30, by - 3, '#8a5a2e'); P(wx, ox + 29, by - 3, 3, 3, '#b8bcc0'); P(wx, ox + 29, by - 13, 3, 1, '#6a4422');
    if (Math.floor(now / 2600 + t.seed) % 3 === 0) digger(ox + 34, by + 1, FF, now, t.seed % 5, false, 380); else { fig('stand', ox + 35, by + 1, FF, true); if (Math.floor(now / 500 + t.seed) % 5 === 0) P(wx, ox + 31, by - 7, 1, 2, '#f0c8a0'); }
    const r = crewRank(t);   // experience chevrons over the crew: 1 = experienced, 2 = veteran
    for (let i = 0; i < r; i++) chevron(ox + 31, by - 19 - i * 4);
  }
  function chevron(cx, cy, a = 1) { wx.globalAlpha = a; [[-3, 0], [-1, -1], [1, 0]].forEach(([x, y]) => { P(wx, cx + x, cy + y, 2, 1, '#ffd23f'); P(wx, cx + x, cy + y + 1, 2, 1, '#b8861a'); }); P(wx, cx - 4, cy + 1, 1, 1, '#ffd23f'); P(wx, cx + 3, cy + 1, 1, 1, '#ffd23f'); wx.globalAlpha = 1; }

  // ---------- staging: a clearing in front of the houses where people can be seen working ----------
  const stages = {};
  function stageImg(rx, ry, road) {
    const k = seasonKey(), key = rx + '_' + ry + k + !!road; if (stages[key]) return stages[key];
    const [c, x] = mk(rx * 2, ry * 2), G = GROUND.grass[k] || GROUND.snow.spring;
    for (let j = 0; j < ry * 2; j++) for (let i = 0; i < rx * 2; i++) {
      const u = (i + .5 - rx) / rx, v = (j + .5 - ry) / ry, d = Math.pow(Math.abs(u), 2.6) + Math.pow(Math.abs(v), 2.6) + (nz(1, i + 20, j + 160) - .5) * .5, b = BAYER[(j & 3) * 4 + (i & 3)] / 16;
      if (d > .72 + b * .26) continue;
      const n = nz(1, i, j + 40) * .6 + nz(0, i, j) * .4 + (b - .5) * .12;
      P(x, i, j, 1, 1, d > .7 ? G[0] : n > .6 ? G[2] : n < .38 ? G[0] : G[1]);
    }
    if (road) for (let i = 4; i < rx * 2 - 4; i++) { const y = ry + 2 + Math.round(Math.sin(i * .07) * 1); for (let j = 0; j < 9; j++) if (nz(0, i, j + 80) * .5 + BAYER[(j & 3) * 4 + (i & 3)] / 32 < Math.min(i - 3, rx * 2 - 4 - i) / 16) P(x, i, y + j, 1, 1, j === 0 ? '#cdb184' : j === 8 ? '#80663f' : (j === 3 || j === 6) ? '#9c7e52' : '#b4966a'); }
    const r = srand(rx * 7 + ry); for (let i = 0; i < rx * .7; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * .75, px = rx + Math.cos(a) * q * rx, py = ry + Math.sin(a) * q * ry; if (road && py > ry - 1 && py < ry + 13) continue; P(x, px, py, 1, 2, G[3]); }
    return stages[key] = c;
  }
  // the ground line for the actors (the clearing itself is painted by drawGlade)
  const stage = e => stageY(e) + 5;
  function board(x, by, w, h) {   // a wooden notice board, x = left edge; returns the top left of the paper
    shadowAt(x + w / 2, by, w - 4); P(wx, x + 3, by - 8, 2, 8, '#7a5232'); P(wx, x + w - 5, by - 8, 2, 8, '#5a3a22');
    P(wx, x, by - 8 - h, w, h, '#6a4426'); P(wx, x, by - 8 - h, w, 1, '#9a6a40'); P(wx, x + 1, by - 7 - h, w - 2, h - 2, '#f0e6cc'); P(wx, x + 1, by - 10, w - 2, 1, '#d4c6a4');
    return [x + 2, by - 6 - h];
  }
  function sparkle(x, y, now, ph = 0, c = '#fffbe0') { const s = Math.floor(now / 110 + ph) % 7; if (s > 3) return; P(wx, x, y, 1, 1, c); if (s === 1 || s === 2) { P(wx, x - 1, y, 3, 1, c); P(wx, x, y - 1, 1, 3, c); } }
  function radioWaves(x, y, now, c = '#8fe0ff') { const n = Math.floor(now / 160) % 5; for (let i = 0; i < Math.min(3, n); i++) { P(wx, x + 2 + i * 2, y - 1 - i, 1, 2 + i * 2, c); } }

  // ---------- cinematics ----------
  const DUR = { crewlost: 4800, crewout: 2400, crewmove: 1700, rankup: 1600, cardplay: 3400, douse: 4400, crewact: 1800, lightning: 2600, zombie: 4600, smoulder: 2600, crown: 2400, human: 2800, arson: 2600, town: 2200, pyrocb: 4400, spot: 1700, boss: 2800, hurt: 900, freeze: 7600, thaw: 5400, season: 3400 };
  let fly = null;
  function burst(e) {
    for (const [ax, ay] of e.area) {
      const x0 = tileX(ax, ay), y0 = tileY(ay);
      const kind = ['bomber', 'sprink'].includes(e.k) ? 'water' : ['rx', 'burnout'].includes(e.k) ? 'ember' : 'spark';
      for (let i = 0; i < 14; i++) particles.push({ x: x0 + vrnd() * TW, y: y0 - 14 + vrnd() * 14, vx: (vrnd() - .5) * .4, vy: kind === 'ember' ? -1 : .3, life: 34, max: 34, kind, s: 1, c: CARDS[e.k].c });
    }
  }
  function cardFx(e) {
    // every card that lands on the map gets a close-up of the people doing the work
    {
      let x = e.x, y = e.y;
      if (x == null && e.k === 'sat') { const f = S.grid.filter(t => t.fire > 0).sort((a, b) => b.fire - a.fire)[0]; if (f) { x = f.x; y = f.y; } }
      if (x == null && settings.at) { x = settings.at[0]; y = settings.at[1]; } settings.at = null;
      if (x == null) { const room = t => (t.y >= H - 2 ? 4 : 0) + [nbrAt(t, 2), nbrAt(t, 3), nbrAt(t, 1), nbrAt(t, 4)].reduce((n, o, i) => n + (!o ? 2 : o.fire ? 4 : o.crew || o.tower || o.radioT ? 3 : o.type === 'water' ? 3 : o.type === 'town' && i < 2 ? 3 : 0), 0), town = S.grid.filter(t => t.type === 'town').sort((a, b) => room(a) - room(b))[0]; if (town) { x = town.x; y = town.y; } }
      if (x != null) { if (!cur && !queue.length) { batchIdx = 0; fast = false; } 
        const o = { type: 'cardplay', k: e.k, x, y, f0: e.f0, area: e.area, before: e.before }, near = (list, f = o => side(o.x, o.y, x, y)) => { const n = list.sort((a, b) => Math.hypot(tcx(a.x, a.y) - tcx(x, y), tcy(a.y) - tcy(y)) - Math.hypot(tcx(b.x, b.y) - tcx(x, y), tcy(b.y) - tcy(y)))[0]; return n ? f(n) : 1; };
        if (['crew', 'hotshot'].includes(e.k)) o.dir = near(S.grid.filter(t => t.fire > 0 && cheb(t, { x, y }) <= 6));   // a new crew faces the nearest fire
        if (e.k === 'handline' || e.k === 'coord') o.dir = -near(S.grid.filter(t => (t.crew || t.patrol) && cheb(t, { x, y }) <= 3 && !(t.x === x && t.y === y)));   // they come from where they are stationed
        if (['crew', 'hotshot'].includes(e.k)) faces.set(x + ',' + y, o.dir);
        queue.push(o); if (!cur) nextEvent(); }
    }
    if (e.k !== 'bomber') sfx({ sprink: 'splash', rx: 'ignite', burnout: 'ignite', crew: 'dig', look: 'tower', superlook: 'tower', radio: 'tower', patrol: 'click' }[e.k] || 'click');
    if (e.escaped) floats.push({ text: 'The burn escaped!', x: tcx(e.x, e.y), y: tileY(e.y) - 22, col: '#ff6b2a', life: 90 });
  }
  const sfx = n => { if (window.SFX) SFX.play(n); };
  function play(events) {
    events.filter(e => e.type === 'card').forEach(cardFx);
    events = events.filter(e => e.type !== 'card');
    if (!events.length) return;
    if (!cur && !queue.length) { batchIdx = 0; fast = false; }
    for (const e of events) if (e.type === 'crewmove') { const P = e.path || [e.from, [e.x, e.y]], a = P[P.length - 2], d = side(e.x, e.y, a[0], a[1]); faces.set(e.x + ',' + e.y, d); for (const o of events) if (o.type === 'crewact' && o.x === e.x && o.y === e.y) o.dir = d; }
    for (const e of events) if (e.type === 'crewact' && !e.dir) e.dir = faceOf(tile(e.x, e.y));
    queue = queue.concat(events);
    for (const e of queue) if (['lightning', 'zombie', 'smoulder', 'human', 'arson', 'spot', 'crewact', 'crown'].includes(e.type)) veil.add(e.x + ',' + e.y);
    if (!cur) nextEvent();
  }
  const ANIM_FREE = 4, animOpen = () => (S.anims || 0) >= ANIM_FREE;   // the first few animations of every run play in full
  function settle(e) {   // an animation that is skipped still says in a few words what happened
    if (e.x != null) veil.delete(e.x + ',' + e.y);
    const at = e.x != null ? [tcx(e.x, e.y), tileY(e.y) - 10] : [camT.x, camT.y - 10], T2 = { crewlost: 'A ground crew was lost', zombie: 'ZOMBIE FIRE', pyrocb: 'PyroCb thunderstorm!', crewout: 'Lookout warning: crew pulls back to safety' }[e.type];
    const text = e.type === 'town' ? T('Fire reaches homes') + ` -${e.d}` : e.type === 'boss' ? T('BOSS WAVE') + ': ' + bossName(e.boss) : e.type === 'hurt' ? `-${e.d} ${T('community health')}` : T2;
    if (text) floats.push({ text, x: at[0], y: at[1] - floats.length % 4 * 14, col: ['town', 'hurt', 'crewlost'].includes(e.type) ? '#ff6b6b' : '#ffb040', life: 130 });
    if (e.type === 'cardplay') { e.x != null && poof(e); }
  }
  function poof(e) { for (const [x, y] of (e.area && e.area.length ? e.area : [[e.x, e.y]]).slice(0, 8)) for (let i = 0; i < 5; i++) particles.push({ x: tcx(x, y) + (vrnd() - .5) * 26, y: tcy(y) + vrnd() * 8, vx: (vrnd() - .5) * .5, vy: -.4 - vrnd() * .4, life: 24, max: 24, kind: 'spark', c: CARDS[e.k] ? CARDS[e.k].c : '#ffd23f' }); }
  function nextEvent() {
    if (settings.anim === 'skip' && animOpen() && queue.length) { for (const e of queue) settle(e); queue = []; }
    cur = queue.shift() || null;
    if (!cur) { camT.x = user.x; camT.y = user.y; camT.z = user.z; fast = false; return; }
    if (!isTurn(cur)) { batchIdx++; S.anims = (S.anims || 0) + 1; } fast = settings.anim === 'fast' && animOpen();
    if (cur.type === 'cardplay') for (const f of floats) if (f.bubble) f.life = Math.min(f.life, 14);   // the last speaker makes way for the new scene
    cur.t0 = performance.now(); cur.dur = (cur.type === 'cardplay' && cur.k === 'bomber' ? 7000 : cur.type === 'cardplay' && cur.k === 'scoop2' ? 5600 : cur.type === 'cardplay' && ['shuttle', 'birddog', 'airboss'].includes(cur.k) ? 4400 : cur.type === 'cardplay' && cur.k === 'heli' ? 6400 : cur.type === 'crewmove' ? 1100 + 600 * Math.max(1, cur.n || 1) : DUR[cur.type] || 1200) * (settings.camera ? 1 : .55);
    if (isTurn(cur)) {   // the whole map changes, so step back to see it
      if (cur.type === 'season') takePicture(performance.now(), 2600); else sfx(cur.type);   // the last frame still shows the old season
      if (settings.camera) { camT.x = WORLD_W / 2; camT.y = WORLD_H / 2; camT.z = view.clientWidth < 700 ? Math.max(1, Math.min(user.z, 2)) : 1; if (camT.z > 1) { camT.x = user.x; camT.y = user.y; } }
      return;
    }
    if (cur.type === 'hurt') sfx('hurt');
    if (cur.type === 'cardplay' && ['crew', 'hotshot', 'handline', 'scoop2'].includes(cur.k) && cur.f0) veil.add(cur.x + ',' + cur.y);
    if (cur.type === 'crewlost') sfx('rumble');
    if (cur.type === 'douse') setTimeout(() => sfx('splash'), cur.dur * .4);
    if (cur.type === 'boss') sfx('horn');
    if (cur.type === 'zombie') sfx('zombie');
    if (cur.type === 'crown') sfx('crown');
    if (cur.type === 'town') sfx('alarm');
    if (cur.type === 'pyrocb') sfx('bigthunder');
    if (cur.type === 'lightning') sfx('rumble');
    if (cur.type === 'hurt') { floats.push({ text: `-${cur.d} ${T('community health')}${cur.label ? ': ' + T(cur.label) : ''}`, x: camT.x, y: camT.y - 10, col: '#ff6b6b', life: 100, big: 1 }); shake = cur.label === 'crew lost' ? 0 : 8; return; }
    if (settings.camera && cur.x != null) {
      camT.x = tcx(cur.x, cur.y); camT.y = tcy(cur.y) - 12; camT.z = Math.max(user.z, cur.type === 'pyrocb' ? 1.6 : cur.type === 'cardplay' ? 2.2 : 2.6);
      if (cur.type === 'douse' && cur.from) { camT.x = (tcx(cur.x, cur.y) + tcx(cur.from[0], cur.from[1])) / 2; camT.y = (tcy(cur.y) + tcy(cur.from[1])) / 2 - 12; }
      if (cur.type === 'spot' && cur.from) { camT.x = (tcx(cur.x, cur.y) + tcx(cur.from[0], cur.from[1])) / 2; camT.y = (tcy(cur.y) + tcy(cur.from[1])) / 2 - 12; camT.z = Math.max(user.z, 2.2); }
      if (cur.type === 'pyrocb') { camT.y = tcy(cur.y) - 70; camT.z = Math.max(user.z, 1.8); }
    }
  }
  function busy() { return !!cur || queue.length > 0; }
  // the first two events of a batch always play in full; from the third on players can fast-forward or skip
  function canSkip() { return busy() && (animOpen() || isTurn(cur) || batchIdx > 2 || !settings.camera || (cur && cur.type === 'cardplay')); }
  function skip() { if (!canSkip()) return false; if (isTurn(cur)) { nextEvent(); return true; }   // skipping the snow or the thaw still shows what comes after it
    for (const e of [cur, ...queue]) if (e && e.x != null) veil.delete(e.x + ',' + e.y); queue = []; cur = null; camT.x = user.x; camT.y = user.y; camT.z = user.z; fast = false; return true; }
  function toggleFast() { if (canSkip()) fast = !fast; return fast; }
  function bolt(x0, y0, x1, y1, seed, col, branch = true) {
    const r = srand(seed); let px = x0, py = y0; const steps = 14;
    for (let i = 1; i <= steps; i++) {
      const nx = x0 + (x1 - x0) * i / steps + (i < steps ? (r() - .5) * (branch ? 15 : 11) : 0), ny = y0 + (y1 - y0) * i / steps;
      const n = Math.max(1, Math.abs(nx - px), Math.abs(ny - py));
      for (let j = 0; j < n; j++) { P(wx, px + (nx - px) * j / n - (branch ? 1 : 0), py + (ny - py) * j / n, branch ? 3 : 1, 1, col); if (branch) P(wx, px + (nx - px) * j / n, py + (ny - py) * j / n, 1, 1, '#ffffff'); }
      if (branch && i > 3 && i < steps - 2 && r() < .3) bolt(nx, ny, nx + (r() - .5) * 40, ny + 16 + r() * 16, seed + i * 7, col, false);
      px = nx; py = ny;
    }
  }
  // ---------- winter arrives, and the thaw ----------
  // The map is repainted for the new season at once. A picture of the old season lies on top of it and is taken away in
  // small blocks, in an order set by e.order: the snow front moves across the map, the thaw starts above the smouldering fires.
  const isTurn = e => !!e && (e.type === 'freeze' || e.type === 'thaw' || e.type === 'season'), turning = () => [cur, ...queue].find(isTurn), BL = 2;
  const FROM = .1, TO = .68;   // the part of the event in which the land changes
  function takeOld(e) {
    if (e.type !== 'season' && terrainKey && terrainKey !== seasonKey() && terrain.width === WORLD_W && terrain.height === WORLD_H) {
      const [c, x] = mk(WORLD_W, WORLD_H); x.drawImage(terrain, 0, 0);
      const cw = Math.ceil(WORLD_W / BL), n = cw * Math.ceil(WORLD_H / BL), v = new Uint8Array(n), start = new Uint32Array(257), hot = e.type === 'thaw' ? (e.spots || []) : [];
      for (let i = 0; i < n; i++) {
        const px = i % cw * BL, py = Math.floor(i / cw) * BL, q = nz(2, px, py) * .5 + nz(1, px, py) * .3 + ((i * 2654435761 >>> 0) % 997) / 997 * .2;
        let f = e.type === 'freeze' ? .7 * px / WORLD_W + .3 * q : .25 + .75 * q;
        for (const [hx, hy] of hot) { const d = Math.hypot((px - tcx(hx, hy)) / TW, (py - tcy(hy)) / TH); if (d < 4) f = Math.min(f, d * .2 + q * .15); }
        v[i] = clamp(Math.floor(f * 256), 0, 255); start[v[i] + 1]++;
      }
      for (let i = 0; i < 256; i++) start[i + 1] += start[i];
      const order = new Uint32Array(n), at = start.slice(); for (let i = 0; i < n; i++) order[at[v[i]]++] = i;
      Object.assign(e, { snap: c, sx: x, order, done: 0, cw, start, bg: skyC && skyC.width === WORLD_W ? [skyC, foreC] : null });
    }
    e.taken = 1;
  }
  let fadeD = 620;
  function takePicture(now, ms) {   // keeps the last frame, which then fades away over the new one
    if (!fadeC || fadeC.width !== WORLD_W || fadeC.height !== WORLD_H) [fadeC, fadeX] = mk(WORLD_W, WORLD_H);
    fadeX.clearRect(0, 0, WORLD_W, WORLD_H); fadeX.drawImage(world, 0, 0); fadeT = now; fadeD = ms;
  }
  const front = (e, now) => clamp(((now - e.t0) / e.dur - FROM) / (TO - FROM), 0, 1);   // 0..1: how far the new season has come
  function drawTurning(now) {
    const e = turning(); if (!e || !e.snap || e.snap.width !== WORLD_W) return;
    if (e === cur) { const f = front(e, now) * 256, i = Math.min(255, Math.floor(f)), upto = Math.floor(e.start[i] + (e.start[i + 1] - e.start[i]) * Math.min(1, f - i)); for (; e.done < upto; e.done++) { const b = e.order[e.done]; e.sx.clearRect(b % e.cw * BL, Math.floor(b / e.cw) * BL, BL, BL); } }
    if (e.done < e.order.length) wx.drawImage(e.snap, 0, 0);
  }
  // tiles where a fire lives on under the snow: glowing cracks, steam and a pulsing outline
  function drawSmoulders(now) {
    let list = S.winter ? smoulders() : isTurn(turning()) ? (turning().spots || []).map(([x, y]) => tile(x, y)) : queue.concat(cur || []).filter(e => e.type === 'zombie' && e !== cur).map(e => tile(e.x, e.y));
    if (!list.length) return;
    const e = isTurn(cur) ? cur : null, p = e ? (now - e.t0) / e.dur : 1, wait = !e && turning() && S.winter;   // not before the snow has come down
    if (wait) return;
    list.forEach((t, i) => {
      const k = e && e.type === 'freeze' ? clamp((p - .7 - Math.min(.12, i * .03)) / .1, 0, 1) : 1; if (!k) return;
      const ox = tileX(t.x, t.y), oy = tileY(t.y), cx = ox + TW / 2, cy = oy + TH / 2 + 3, pulse = .5 + .5 * Math.sin(now / 420 + t.seed);
      if (e && e.type === 'freeze' && !(e.lit || (e.lit = {}))[i]) { e.lit[i] = 1; sfx('campfire'); }
      glowAt(cx, cy, 22 + pulse * 3, 13 + pulse * 2, '#ff5a14', (.42 + .22 * pulse) * k);
      wx.globalAlpha = k; cracks(cx, cy, 5, 5 + 7 * k, now, t.seed % 991, true);
      hexLine(t, 1, pulse > .5 ? '#ff7a1a' : '#d8480e', [5, 3]); hexLine(t, 2, pulse > .5 ? '#ff7a1a' : '#d8480e', [5, 3]);
      if (k < 1) { wx.globalAlpha = 1 - k; wx.strokeStyle = '#ff7a1a'; wx.strokeRect(ox - 14 * (1 - k) + .5, oy - 10 * (1 - k) + .5, TW + 28 * (1 - k) - 1, TH + 20 * (1 - k) - 1); }   // a ring closes on it, so the eye finds it
      wx.globalAlpha = 1;
      if (vrnd() < .09 * k) particles.push({ x: cx + (vrnd() - .5) * 18, y: cy - 2, vx: (vrnd() - .5) * .1, vy: -.25 - vrnd() * .15, life: 90, max: 90, kind: 'smoke', s: 2.6, c: 0 });
      if (vrnd() < .025 * k) particles.push({ x: cx + (vrnd() - .5) * 12, y: cy, vx: (vrnd() - .5) * .3, vy: -.5 - vrnd() * .3, life: 30, max: 40, kind: 'ember', s: 1 });
    });
  }
  function drawWinter(now) {   // small life in the snow: smoke from the chimneys and glitter on the ground
    if (!S.winter || isTurn(cur) && front(cur, now) < 1) return;
    for (const t of S.grid) {
      if (t.type === 'town') { if (vrnd() < .035) particles.push({ x: tileX(t.x, t.y) + (vrnd() < .5 ? 15 : 32), y: tileY(t.y) + (vrnd() < .5 ? 0 : 4), vx: .05, vy: -.22, life: 110, max: 110, kind: 'smoke', s: 1.6, c: 0 }); continue; }
      const q = Math.floor(now / 700 + t.seed), r = srand(t.seed + q * 17); if (r() > .22) continue;
      const x = tileX(t.x, t.y) + 2 + Math.floor(r() * (TW - 4)), y = tileY(t.y) + 3 + Math.floor(r() * (TH - 5)); sparkle(x, y, now, t.seed % 7, '#ffffff');
    }
  }
  // the timelapse between two rounds: fires that climb out of the ground in spring
  function drawPops(now) {
    for (const o of S.pops || []) {
      const p = clamp((now - o.t0) / o.dur, 0, 1), cx = tcx(o.x, o.y), by = tileY(o.y) + TH - 4, img = ART.zombie(Math.floor(now / 160) % 2), vis = Math.max(1, Math.round(img.height * clamp((p - .12) / .35, 0, 1)));
      glowAt(cx, by - 4, 40, 24, '#ff4a10', .6); cracks(cx, by - 2, 6, 6 + Math.min(1, p * 4) * 14, now, o.x * 7 + o.y, true);
      if (p > .12) wx.drawImage(img, 0, 0, img.width, vis, Math.round(cx - img.width / 2), Math.round(by - vis), img.width, vis);
      for (let i = 0; i < 7; i++) P(wx, cx - 10 + i * 3, by - 2 + (i % 2), 3, 2, i % 3 ? '#3a2a1c' : '#5a4028');
      if (vrnd() < .5) particles.push({ x: cx + (vrnd() - .5) * 14, y: by - 2, vx: vrnd() - .5, vy: -1 - vrnd(), life: 34, max: 34, kind: 'ember', s: 1 });
      if (!o.sp) { o.sp = 1; if (floats.every(f => f.text !== 'ZOMBIE FIRE' || Math.hypot(f.x - cx, f.y - by + 34) > (view.clientWidth < 700 ? 260 : 110))) floats.push({ text: 'ZOMBIE FIRE', x: cx, y: by - 34, col: '#ff5a2a', life: 100, big: 1 }); }
    }
  }
  // glowing cracks that fork outward from a point in the ground
  function cracks(cx, cy, n, len, now, seed, thin) {
    // dry ground splitting open: jagged, forking, dark at the rim with the fire showing in places
    const r = srand(seed + 5), run = (a, x, y, len, fork) => {
      for (let j = 0; j < len; j++) {
        if (j % 3 === 0) a += (r() - .5) * 1.5; x += Math.cos(a); y += Math.sin(a) * .5;
        const hot = nz(0, Math.round(x) + 60, Math.round(y) + 60) + .22 * Math.sin(now / 170 + j * .5) - j / len * .3;
        if (!thin) P(wx, x, y + 1, 1, 1, '#140a06'); P(wx, x, y, 1, 1, hot > .55 ? '#ffd06a' : hot > .36 ? '#ff7a1a' : hot > .16 ? '#b83a14' : '#3a1a0e');
        if (fork && j > 3 && r() < .16) run(a + (r() < .5 ? -1 : 1), x, y, (len - j) * .6, false);
      }
    };
    for (let i = 0; i < n; i++) run(i / n * 6.283 + r() * .6, cx, cy, len, true);
  }
  function drawEvent(now) {
    if (!cur) return;
    const e = cur;
    if (fast) e.t0 -= settings.anim === 'fast' ? 34 : 16;                                    // fast-forward: time runs about twice as quickly
    let p = Math.min(1, (now - e.t0) / e.dur);
    const ox = e.x != null ? tileX(e.x, e.y) : 0, oy = e.x != null ? tileY(e.y) : 0, cx = ox + TW / 2, by = oy + TH - 3;
    const reveal = () => veil.delete(e.x + ',' + e.y);
    switch (e.type) {
      case 'season': {   // the light and the colours change over the whole map while people and animals hurry on
        if (!e.said) { e.said = 1; floats.push({ text: e.name, x: camT.x, y: camT.y - 30, col: '#ffe9a8', life: 140, big: 1, slow: 1 }); }
        break;
      }
      case 'freeze': {   // the snow front crosses the map from the west and puts the fires out one by one
        wx.globalAlpha = .28 * Math.sin(Math.min(1, p / .85) * Math.PI); P(wx, 0, 0, WORLD_W, WORLD_H, '#22405e'); wx.globalAlpha = 1;
        const f = front(e, now);
        for (const [x, y, lv] of e.fires || []) {
          const k = clamp(1 - (f - .7 * tcx(x, y) / WORLD_W - .12) * 7, 0, 1), t = tile(x, y);
          if (k > 0) fireOn(t, lv, now, k);
          if (k > 0 && k < 1 && vrnd() < .35) particles.push({ x: tcx(x, y) + (vrnd() - .5) * 26, y: tcy(y), vx: (vrnd() - .5) * .3, vy: -.5 - vrnd() * .3, life: 60, max: 60, kind: 'smoke', s: 3, c: 0 });
        }
        for (let i = 0; i < 26; i++) {   // gusts of blown snow along the front
          const gx = (f * 1.25 - .15) * WORLD_W + (srand(i * 7)() - .5) * 170, gy = (i / 26) * WORLD_H + Math.sin(now / 300 + i) * 6, w = 14 + (i * 13) % 30;
          wx.globalAlpha = .5 * Math.sin(Math.min(1, p / .8) * Math.PI); P(wx, gx, gy, w, 1, '#ffffff'); P(wx, gx + 6, gy + 1, w * .6, 1, '#e4f0f8');
        }
        wx.globalAlpha = 1;
        if (!e.said) { e.said = 1; floats.push({ text: 'Winter', x: camT.x, y: camT.y - 30, col: '#dff2ff', life: 150, big: 1, slow: 1 }); }
        break;
      }
      case 'thaw': {   // meltwater glints where the snow has just gone
        const f = front(e, now);
        if (f > 0 && f < 1 && e.order) for (let i = 0; i < 8; i++) { const b = e.order[Math.max(0, e.done - 1 - Math.floor(vrnd() * 900))], x = b % e.cw * BL, y = Math.floor(b / e.cw) * BL; if (y > BOARD_Y) { P(wx, x, y, 2, 1, '#bfe6ff'); if (vrnd() < .3) particles.push({ x, y, vx: 0, vy: .1, life: 16, max: 16, kind: 'water', s: 1 }); } }
        if (!e.said) { e.said = 1; floats.push({ text: 'The snow melts', x: camT.x, y: camT.y - 30, col: '#c8f0b0', life: 130, big: 1, slow: 1 }); }
        break;
      }
      case 'lightning': {
        // the storm darkens, two warning flickers, then the strike and ignition
        wx.globalAlpha = .55 * Math.min(1, p * 3) * (p > .8 ? (1 - p) * 5 : 1); P(wx, 0, 0, WORLD_W, WORLD_H, '#0a0a24'); wx.globalAlpha = 1;
        if ((p > .22 && p < .25) || (p > .33 && p < .35)) { bolt(cx + 50, 0, cx + 30, oy - 30, e.x * 17 + e.y + Math.floor(p * 10), '#d8d8ff', false); flash = 2; }
        { const img = ART.cloud(110, 3, ['#23263c', '#343852', '#4a4f6c']), a = Math.min(1, p * 4) * (p > .8 ? (1 - p) * 5 : 1); wx.globalAlpha = a; wx.drawImage(img, Math.round(cx - 34), oy - 96); wx.drawImage(ART.cloud(70, 5, ['#1c1f34', '#2c3048', '#3e4360']), Math.round(cx - 62), oy - 84); wx.globalAlpha = 1; }
        if (p > .45 && p < .58 && !(p > .5 && p < .52)) { glowAt(cx, by - 6, 46, 26, '#fff0a0', .7); bolt(cx + 24, oy - 58, cx, by - 4, e.x * 31 + e.y, '#fff6a0'); flash = 3; shake = Math.max(shake, 5); if (!e.th) { e.th = 1; sfx('thunder'); } }
        if (p >= .55) { reveal(); if (!e.sp) { e.sp = 1; for (let i = 0; i < 36; i++) particles.push({ x: cx, y: by - 4, vx: (vrnd() - .5) * 2.4, vy: -vrnd() * 2.4, life: 36, max: 36, kind: 'spark' }); floats.push({ text: 'Lightning strike!', x: cx, y: oy - 20, col: '#ffe066', life: 80 }); } }
        break;
      }
      case 'human': case 'arson': {
        // walks in, crouches by the campfire, walks off: the fire is left behind and takes hold
        const walkIn = Math.min(1, p / .3), out = Math.max(0, (p - .62) / .38);
        const px = ox - 26 + walkIn * 26 - out * 46, crouch = p > .3 && p < .6;
        const o = e.type === 'arson' ? ARSONIST : CAMPER, X = px + 5;
        if (crouch) { fig('dig', X, by, o); lineAt(X + 4, by - 5, X + 8, by - 2, '#8a5a2e'); if (e.type === 'arson') P(wx, X + 8, by - 4, 2, 2, Math.floor(now / 90) % 2 ? '#ffd23f' : '#ff7a1a'); }
        else { walker(X, by, o, now, out > 0, 0, out > 0 && e.type === 'arson' ? 80 : 130); if (e.type === 'arson' && p < .3) { lineAt(X + 4, by - 6, X + 5, by - 11, '#8a5a2e'); flameAt(X + 6, by - 10, 5, now); } else if (e.type !== 'arson') P(wx, X + (out > 0 ? 2 : -5), by - 10, 3, 5, '#4a7a4a'); }   // torch, or a backpack
        if (p > .3 && !e.lit) { e.lit = 1; sfx(e.type === 'arson' ? 'arson' : 'campfire'); }
        if (p > .3) { const g = Math.min(1, (p - .3) / .4); glowAt(cx + 8, by - 3, 8 + g * 14, 6 + g * 9, '#ff7a1a', .5); for (let i = 0; i < 5; i++) P(wx, cx + 3 + i * 3, by + (i % 2), 2, 1, '#8a8a84'); lineAt(cx + 4, by, cx + 11, by - 2, '#6a4a2a'); lineAt(cx + 12, by, cx + 5, by - 2, '#8a5a2e'); flameAt(cx + 8, by, 3 + g * 10, now); if (g > .5) { flameAt(cx + 13, by + 1, g * 6, now, 2); flameAt(cx + 3, by + 1, g * 5, now, 3); } }
        if (p > .62) { reveal(); if (!e.sp) { e.sp = 1; floats.push({ text: e.type === 'arson' ? 'Arson!' : 'Campfire left burning!', x: cx, y: oy - 16, col: '#ffa040', life: 90 }); } }
        if (p > .4 && p < .9 && vrnd() < .5) particles.push({ x: cx + 8, y: by - 6, vx: (vrnd() - .5) * .6, vy: -vrnd() * 1.4, life: 26, max: 26, kind: 'ember', s: 1 });
        break;
      }
      case 'smoulder': {   // drought: lightning-lit peat starts to smoulder, smoke seeping out of cracks in the ground
        const crack = Math.min(1, p / .4);
        for (let i = 0; i < 4; i++) cracks(cx - 12 + i * 8, by - 4 - (i * 5) % 11, 2, 2 + crack * 6, now, e.x * 7 + e.y + i, true); glowAt(cx, by - 5, 10 + crack * 10, 6 + crack * 6, '#ff5a14', .35 + .15 * Math.sin(now / 200));
        if (vrnd() < .8) particles.push({ x: cx + (vrnd() - .5) * 18, y: by - 3, vx: (vrnd() - .5) * .3, vy: -.4 - vrnd() * .5, life: 60, max: 60, kind: 'smoke', s: 3, c: 1 });
        if (p > .3 && !e.sp) { e.sp = 1; floats.push({ text: 'Lightning sets the dry peat smouldering!', x: cx, y: oy - 22, col: '#ffa040', life: 120 }); }
        if (p > .6) reveal();
        break;
      }
      case 'zombie': {
        const crack = Math.min(1, p / .25);
        wx.globalAlpha = .65 * (p > .85 ? (1 - p) * 6.6 : 1); P(wx, 0, 0, WORLD_W, WORLD_H, '#100608'); wx.globalAlpha = 1;
        glowAt(cx, by - 4, 14 + crack * 26, 9 + crack * 16, '#ff4a10', (.45 + .15 * Math.sin(now / 150)) * (p > .85 ? (1 - p) * 6.6 : 1)); cracks(cx, by - 2, 6, 5 + crack * 17, now, e.x * 7 + e.y, p > .5);
        for (let y = -3; y <= 3; y++) { const w = crack * 9 * Math.sqrt(1 - y * y / 12); P(wx, cx - w, by - 2 + y, w * 2, 1, y < -1 ? '#ff7a1a' : '#180a06'); }   // the hole it climbs out of
        if (p > .1 && p < .3) shake = Math.max(shake, 2);
        if (p > .25) {
          const rise = Math.min(1, (p - .25) / .45), img = ART.zombie(Math.floor(now / 160) % 2), vis = Math.max(1, Math.round(img.height * rise));
          wx.drawImage(img, 0, 0, img.width, vis, Math.round(cx - img.width / 2), Math.round(by - vis), img.width, vis);
          for (let i = 0; i < 7; i++) P(wx, cx - 10 + i * 3, by - 2 + (i % 2), 3, 2, i % 3 ? '#3a2a1c' : '#5a4028');   // lip of torn peat in front of it
          if (vrnd() < .3) particles.push({ x: cx + (vrnd() - .5) * 20, y: by - 4, vx: (vrnd() - .5) * .3, vy: -.5, life: 60, max: 60, kind: 'smoke', s: 3, c: 2 });
          if (vrnd() < .7) particles.push({ x: cx + (vrnd() - .5) * 14, y: by - 2, vx: (vrnd() - .5), vy: -1 - vrnd(), life: 34, max: 34, kind: 'ember', s: 1 });
          if (!e.sp) { e.sp = 1; floats.push({ text: 'ZOMBIE FIRE', x: cx, y: oy - 30, col: '#ff5a2a', life: 140, big: 1 }); shake = 7; }
        }
        if (p > .8) reveal();
        break;
      }
      case 'crown': {
        // flames race up into the canopy: a tall column with a pulsing glow
        const g = Math.min(1, p / .4), pulse = .5 + .5 * Math.sin(now / 90);
        glowAt(cx, by - 14 - g * 14, 24 + g * 16, 16 + g * 30, '#ff3a10', .45 + .2 * pulse);
        for (let i = 0; i < 5; i++) {   // each tree torches in turn, from the lower branches to the top
          const q = clamp((p - i * .05) / .3, 0, 1), x = ox + 4 + ((i * 3) % 5) * 8, y = by - 4 + (i % 2) * 4, top = 12 + (i * 11) % 22; if (!q) continue;
          for (let h = 0; h <= top * q; h += 9) flameAt(x + Math.sin(h + i) * 2, y - h - (i * 5) % 7, 17 + g * 5 - h * .25, now, i * 3 + h);
          flameAt(x + 3, y + 3, 7 + (i * 5) % 5, now, i + 12);
        }
        
        if (vrnd() < .5) particles.push({ x: cx + (vrnd() - .5) * 30, y: oy - 26 * g, vx: (vrnd() - .5) * .3, vy: -.7, life: 80, max: 80, kind: 'smoke', s: 5, c: 2 });
        if (vrnd() < .8) particles.push({ x: cx + (vrnd() - .5) * 26, y: oy - 20 * g, vx: (vrnd() - .5) * 1.2, vy: -1.2 - vrnd() * 1.4, life: 40, max: 40, kind: 'ember', s: 1 });
        if (p > .9) reveal();
        if (!e.sp) { e.sp = 1; floats.push({ text: 'Crown fire!', x: cx, y: oy - 44, col: '#ff5a2a', life: 100, big: 1 }); shake = 4; }
        break;
      }
      case 'spot': {
        // embers arc downwind from the source fire to where the spot fire starts
        if (e.from) {
          const x0 = tcx(e.from[0], e.from[1]), y0 = tcy(e.from[1]) - 16, x1 = cx, y1 = by - 2;
          if (e.river) { const g = Math.min(1, p * 5) * Math.min(1, (1 - p) * 4); glowAt((x0 + x1) / 2, (y0 + y1) / 2 + 12, 34, 16, '#ff7a1a', .5 * g); }   // the water mirrors the glow
          for (let i = 0; i < (e.river ? 16 : 7); i++) {
            const q = Math.min(1, p * 1.4 - i * (e.river ? .028 : .05)); if (q <= 0) continue;
            const qx = x0 + (x1 - x0) * q, qy = y0 + (y1 - y0) * q - Math.sin(q * Math.PI) * 30;
            for (let j = 5; j >= 0; j--) { const k = q - j * .02; if (k < 0 || q >= 1) continue; const tx0 = x0 + (x1 - x0) * k, ty = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * (26 + i * 3); P(wx, tx0 + Math.sin(now / 90 + i * 2) + (i % 3) * 2 - 2, ty + (i % 4), j ? 1 : 2, j ? 1 : 2, j === 0 ? '#fff0a0' : j < 3 ? '#ff9a2a' : '#a83a1a'); }
          }
        }
        if (p > .68) { const g = (p - .68) / .32; glowAt(cx, by - 4, 8 + g * 16, 6 + g * 9, '#ff7a1a', .6 * (1 - g * .4)); }
        if (p > .7) { reveal(); if (!e.sp) { e.sp = 1; sfx('spot'); for (let i = 0; i < 14; i++) particles.push({ x: cx, y: by - 3, vx: (vrnd() - .5) * 1.8, vy: -vrnd() * 1.6, life: 26, max: 26, kind: 'ember', s: 1 }); floats.push({ text: e.river ? T('Embers jumped the river') : T('Spot fire: embers jumped {n} km', { n: e.dist || 2 }), x: cx, y: oy - 18, col: '#ffb040', life: 90 }); } }
        break;
      }
      case 'town': {
        const g = Math.min(1, p / .25) * Math.min(1, (1 - p) / .15), pu = .5 + .5 * Math.sin(now / 130);   // fire at the edge of the community: flames behind the houses, embers over the roofs, a warning light
        glowAt(cx, oy + 8, 34, 24, '#ff3a14', g * (.4 + .3 * pu));
        [[-3, 6, 14], [1, 14, 11], [-4, 21, 16], [3, 26, 9], [40, 9, 13], [44, 17, 16], [39, 26, 11], [20, 28, 7], [27, 29, 6]].forEach(([x, y, h], i) => flameAt(ox + x, oy + y, g * h, now, i));   // the houses stay in view
        for (let i = 0; i < 2; i++) flameAt(ox + 7 + i * 17, oy + 3 + i * 5, g * 5, now, i + 11);
        if (vrnd() < .6) particles.push({ x: ox + vrnd() * TW, y: oy, vx: (vrnd() - .5) * .8, vy: -.8 - vrnd(), life: 34, max: 34, kind: 'ember', s: 1 });
        if (vrnd() < .6) particles.push({ x: ox + vrnd() * TW, y: oy - 4, vx: 0, vy: -.4 - vrnd() * .3, life: 70, max: 70, kind: 'smoke', s: 4, c: 2 });
        if (!e.sp) { e.sp = 1; floats.push({ text: T('Fire reaches homes') + ` -${e.d}`, x: cx, y: oy - 20, col: '#ff6b6b', life: 100 }); shake = 7; }
        break;
      }
      case 'pyrocb': {
        // the fire's own thunderstorm boils up, black with a fire-lit base, then throws lightning and embers
        wx.globalAlpha = .45 * Math.min(1, p * 3); P(wx, 0, 0, WORLD_W, WORLD_H, '#140c10'); wx.globalAlpha = 1;
        const img = ART.pyrocb(40 + Math.min(1, p / .45) * 110, 2), base = tcy(e.y) - 6, x0 = Math.round(tcx(e.x, e.y) - img.width / 2);
        glowAt(tcx(e.x, e.y) - 8, base - 4, img.width * .34, 22, '#ff4a10', .6);
        wx.drawImage(img, x0, base - img.height);
        for (let i = 0; i < 4; i++) { const s = ART.puff(6 + i % 3, 2); wx.globalAlpha = .55; wx.drawImage(s, Math.round(tcx(e.x, e.y) - 20 + i * 8 + Math.sin(now / 500 + i) * 3), Math.round(base - 12 - (now / 60 + i * 9) % 22)); wx.globalAlpha = 1; }   // smoke feeding the column
        if (p > .3 && Math.floor(now / 90) % 9 === 0) glowAt(x0 + img.width * (.35 + (Math.floor(now / 800) % 3) * .12), base - img.height * .62, 26, 18, '#d8c8ff', .7);   // sheet lightning inside
        if (vrnd() < .9) particles.push({ x: tcx(e.x, e.y) + (vrnd() - .5) * img.width * .5, y: base - img.height * .3, vx: (vrnd() - .5) * 1.6, vy: -.5 - vrnd() * 1.2, life: 50, max: 50, kind: 'ember', s: 1 });
        if (p > .3 && vrnd() < .08) { bolt(x0 + img.width * (.3 + vrnd() * .4), base - img.height * .7, x0 + img.width * (.2 + vrnd() * .6), base - img.height * .35, Math.floor(now), '#e8d8ff', false); }
        if (p > .4) e.hits.forEach(([hx, hy], i) => { if (p > .45 + i * .14 && p < .56 + i * .14) { bolt(tcx(e.x, e.y), base - img.height * .4, tcx(hx, hy), tcy(hy), i * 99 + hx, '#fff6a0'); glowAt(tcx(hx, hy), tcy(hy), 30, 18, '#fff0a0', .7); flash = 3; shake = Math.max(shake, 6); if (!e['th' + i]) { e['th' + i] = 1; sfx('thunder'); } } });
        if (!e.sp) { e.sp = 1; floats.push({ text: 'PyroCb thunderstorm!', x: tcx(e.x, e.y), y: SKY - 30, col: '#ffe066', life: 150, big: 1 }); }
        break;
      }
      case 'douse': {
        // first the start (a strike, or a camper's fire), then the patrol's reaction. The patrol stays on the side it came from, the camper on the other
        const dd = side(e.x, e.y, e.from[0], e.from[1]);
        if (p < .3) {
          if (e.kind === 'lightning') { wx.globalAlpha = .4; P(wx, 0, 0, WORLD_W, WORLD_H, '#0a0a24'); wx.globalAlpha = 1; if (p > .12 && p < .2) { glowAt(cx, by - 6, 36, 20, '#fff0a0', .6); bolt(cx + 24, Math.max(0, oy - 90), cx, by - 4, e.x * 31 + e.y, '#fff6a0'); flash = 3; if (!e.th) { e.th = 1; sfx('thunder'); } } }
          else { mirrored(cx, -dd, () => fig('dig', cx - 11, by, CAMPER)); if (!e.cs) { e.cs = 1; say(cx + dd * 12, by - 18, vpick(['Just a little campfire...', 'Marshmallow time!'])); } }
          const g = Math.min(1, p / .3), h = 2 + g * 6; glowAt(cx, by - 2, 6 + g * 8, 5 + g * 5, '#ff7a1a', .5); lineAt(cx - 4, by, cx + 4, by - 1, '#6a4a2a'); flameAt(cx, by, h, now);
          break;
        }
        if (e.kind !== 'lightning' && p < .85) { const run = Math.max(0, (p - .5) / .3), X = cx - 11 - run * 50; mirrored(cx, -dd, () => { if (run > 0) walker(X, by, CAMPER, now, true, 0, 80); else fig('stand', X, by, CAMPER); }); if (p > .5 && !e.sorry) { e.sorry = 1; say(cx + dd * 20, by - 20, 'Sorry!! Sorry!'); } }
        if (!e.yell) { e.yell = 1; const [fx1, fy1] = [tcx(e.from[0], e.from[1]), tcy(e.from[1])]; say(fx1, fy1 > by - 24 && Math.abs(fx1 - cx) < 70 ? by - 40 : fy1 - 12, e.kind === 'lightning' ? vpick(['Smoke! On my way!', 'Strike! Grab the bucket!']) : vpick(['Hey! There is a fire ban!', 'Hey! Not in this weather!']), 110); }
        p = (p - .3) / .7;
        const [fx0, fy0] = [tcx(e.from[0], e.from[1]), tcy(e.from[1]) + 6], run = Math.min(1, p / .35);
        const rx = fx0 + (cx - 10 * dd - fx0) * run, ry = fy0 + (by - fy0) * run, flip = cx < fx0;
        const alive = p < .78, fh = alive ? (p > .5 ? 5 : 8) : 0;
        for (let i = 0; i < 9; i++) P(wx, cx - 5 + (i * 4) % 11, by - 1 + i % 3, 2, 1, i % 3 ? '#2b2724' : '#4a4440');
        if (alive) { glowAt(cx, by - 2, 14, 9, '#ff7a1a', .45); flameAt(cx, by, fh, now); flameAt(cx + 4, by + 1, fh * .6, now, 2); if (vrnd() < .3) particles.push({ x: cx, y: by - fh, vx: (vrnd() - .5) * .4, vy: -.8, life: 20, max: 20, kind: 'ember', s: 1 }); }
        if (p < .35) { walker(rx, ry, RANGER, now, flip, 0, 80); bucket(Math.round(rx + (flip ? -7 : 4)), Math.round(ry - 6 + Math.floor(now / 80) % 2), true); }   // running
        else mirrored(cx, dd, () => {
          const hop = Math.floor(now / 120) % 2 ? -2 : 0; drawRanger(cx - 10, by + hop, now, false, false);
          for (let i = 0; i < 3; i++) { const q = (p - .38 - i * .13) / .13; if (q < 0 || q > 1) continue;
            bucket(Math.round(cx - 5), by - 10 + hop, false);
            for (let j = 0; j < 12; j++) { const qq = q * 1.3 - j * .035; if (qq < 0 || qq > 1) continue; P(wx, cx - 4 + 8 * qq + (j % 3) - 1, by - 10 - Math.sin(qq * Math.PI) * 9 + qq * 9 + (j % 2), j < 4 ? 2 : 1, 1, j % 3 ? '#5fb0ff' : '#e4f8ff'); }
            if (q > .8 && vrnd() < .6) particles.push({ x: cx + (vrnd() - .5) * 6, y: by - 3, vx: (vrnd() - .5) * 1.4, vy: -vrnd() * 1.4, life: 20, max: 20, kind: 'water', s: 1 });
          }
        });
        if (p > .78) { if (vrnd() < .5) particles.push({ x: cx + (vrnd() - .5) * 8, y: by - 4, vx: (vrnd() - .5) * .3, vy: -.5, life: 46, max: 46, kind: 'smoke', s: 2, c: 1 }); }
        if (p > .5 && !e.sp) { e.sp = 1; floats.push({ text: vpick(['Splash! Fire out.', 'Got it early!', 'Bucket brigade!']), x: cx, y: oy - 22, col: '#8fe0ff', life: 90 }); }
        if (p > .82 && !e.done) { e.done = 1; say(cx - 10 * dd, by - 18, vpick(['Phew.', 'Drown, stir, feel. Done.', 'Too easy.'])); }
        break;
      }
      case 'crewact': if (!e.yl) { e.yl = 1; say(cx + 8, oy - 6, { lightning: 'Whoa, close one! Go!', human: 'Is that a campfire?!', arson: 'Someone lit that on purpose!', spot: 'Spot fire! Move!' }[e.react] || vpick(['On it!', 'Smoke ahead, crew!', 'Tools up!'])); } mirrored(cx, e.dir, () => cardPlayCrew(e, p, now, ox, oy, cx, by, true)); break;
      case 'crewmove': {   // a stationed crew marches tile by tile toward the nearest fire, carrying its camp
        const pts = (e.path || [e.from, [e.x, e.y]]).map(([x, y]) => [tileX(x, y), tileY(y)]), q = Math.min(1, p / .85);
        const at = k => { const f = Math.max(0, Math.min(1, k)) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), r = f - i; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r]; };
        // dotted trail along the tiles they walked
        wx.strokeStyle = '#ffd23f'; wx.globalAlpha = .6; wx.setLineDash([2, 3]); wx.beginPath(); wx.moveTo(pts[0][0] + TW / 2, pts[0][1] + TH / 2 + 6);
        for (let k = 0; k <= 20; k++) { if (k / 20 > q) break; const [x, y] = at(k / 20); wx.lineTo(x + TW / 2, y + TH / 2 + 6); }
        wx.stroke(); wx.setLineDash([]); wx.globalAlpha = 1;
        if (q >= 1) pitch(ox, by, (p - .85) / .1);   // camp pitched on arrival, behind them
        for (let j = 0; j < 2; j++) {
          const [px, py] = at(q - j * 12 / Math.max(TW, Math.hypot(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]))), x = px + 22 + (q >= 1 ? j * 9 : 0), y = py + TH - 3 + j;
          const [nx0] = at(Math.min(1, q + .05)), left = nx0 < px - .5; if (q < 1) walker(x + 4, y, FF, now, left, j); else fig('stand', x + 4, y, FF, left);
          const d = left ? -1 : 1; if (j === 1) { P(wx, x + 4 - d * 5 - 1, y - 10, 4, 6, '#d0641e'); P(wx, x + 4 - d * 5 - 1, y - 10, 4, 1, '#f08a3a'); } else { lineAt(x + 4 - d * 4, y - 12, x + 4 + d * 4, y - 7, '#8a5a2e'); P(wx, x + 4 + d * 4 - 1, y - 8, 3, 2, '#c8ccd0'); }   // the folded tent on one back, tools over the other's shoulder
          if (q < 1 && Math.floor(now / 90 + j) % 3 === 0) particles.push({ x: x + 3, y: y - 1, vx: -.1, vy: -.12, life: 14, max: 14, kind: 'smoke', s: 1, c: 1 });   // dust from boots
          cover(x - 6, y - 20, x + 14, y, q < 1 ? .6 : 1);
        }
        if (!e.sp) { e.sp = 1; say(tcx(e.from[0], e.from[1]) + 8, tileY(e.from[1]) - 6, e.dist <= 1 ? 'Fire ahead! Tools out!' : vpick(['Moving up!', 'Marching to the smoke!', 'On our way, keep the escape route open!'])); }
        break;
      }
      case 'rankup': {   // a crew that survived another year gains experience: new chevrons drop in over a small gold burst
        const n = e.r || 0, g = clamp(p / .35, 0, 1);
        if (e.up !== false) { glowAt(ox + 31, by - 12, 24, 18, '#ffd23f', .5 * Math.sin(Math.min(1, p / .8) * Math.PI)); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + p, d = 8 + g * 9; if (p < .7) sparkle(ox + 31 + Math.cos(a) * d, by - 14 + Math.sin(a) * d * .7, now, i, '#ffe88a'); } }
        for (let i = 0; i < n; i++) chevron(ox + 31, by - 19 - i * 4 - (i === n - 1 ? Math.round((1 - g) ** 2 * 26) : 0));
        for (let j = 0; j < 2; j++) if (Math.floor(now / 180 + j) % 2 && p < .8) P(wx, ox + 21 + j * 18, by - 13, 1, 4, '#f6d24a');   // arms up
        if (!e.sp) { e.sp = 1; floats.push({ text: T(e.up === false ? 'Crew served a decade: marches 1 tile further' : e.r === 2 ? 'Crew is now Veteran!' : 'Crew is now Experienced!'), x: cx, y: oy - 20, col: '#ffd23f', life: 110 }); sfx('click'); }
        break;
      }
      case 'crewout': {   // a lookout's radio warning: the crew walks out to a safety zone
        const q = Math.min(1, p / .65);
        for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; if ((i + Math.floor(now / 120)) % 3) P(wx, cx + 4 + Math.cos(a) * 21, by - 5 + Math.sin(a) * 9, 2, 1, '#8fd3ff'); }   // the safety zone
        for (let j = 0; j < 2; j++) { const x = ox - 34 + q * 46 + j * 11, y = by - 1 + j * 2; if (q < 1) { walker(x, y, FF, now, false, j, 90); particles.length < 900 && vrnd() < .2 && particles.push({ x: x - 3, y, vx: -.2, vy: -.15, life: 16, max: 16, kind: 'smoke', s: 1, c: 1 }); } else fig('stand', x, y, FF, true); if (j) drawWalkie(x + 6, y - 7, now, 2); }
        if (!e.sp) { e.sp = 1; floats.push({ text: 'Lookout warning: crew pulls back to safety', x: cx, y: oy - 18, col: '#8fd3ff', life: 110 }); }
        break;
      }
      case 'crewlost': {
        // deliberately quiet: the screen dims, the fire is the only light, a cairn appears. No jokes, no shake.
        const d = Math.min(1, p / .3);
        wx.globalAlpha = .7 * d * (p > .9 ? (1 - p) * 10 : 1); P(wx, 0, 0, WORLD_W, WORLD_H, '#05050a'); wx.globalAlpha = 1;
        glowAt(cx, by - 8, 40, 26, '#ff4a14', .4 * d * (1 - p * .6)); wx.globalAlpha = .9; for (let i = 0; i < 6; i++) flameAt(ox - 4 + i * 9, by - (i % 2) * 3, (14 + ((i * 7) % 9)) * (1 - p * .75), now * .7, i); wx.globalAlpha = 1;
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
    coverScene(now); if (e.after) e.after();
    if (p >= 1) { if (e.x != null) veil.delete(e.x + ',' + e.y); nextEvent(); }
  }

  // ---------- card close-ups ----------
  function cardPlayCrew(e, p, now, ox, oy, cx, by, stationed) {
    const walk = stationed ? 1 : Math.min(1, p / .3), o = e.hot ? HOT : FF, dug = clamp((p - .3) / .5, 0, 1);
    if (e.f0) {   // the fire shrinks from its old strength to the new one, and never burns past the fireguard
      const f = e.f0 + ((e.f1 ?? (e.f0 === 3 ? 2 : Math.max(0, e.f0 - 2))) - e.f0) * clamp((p - .4) / .5, 0, 1);
      for (let i = 0; i < 12; i++) if (dug * 12 > i) P(wx, cx + 4 + (i * 7) % 19, by - 8 + (i * 5) % 11, 2, 1, i % 3 ? '#2b2724' : '#4a4440');   // ash where it burned
      e.after = () => mirrored(cx, e.dir, () => workFire(cx, by, f, now));
    }
    const gx = cx + 2, gl = Math.round((TH - 3) * dug);   // fireguard: a strip of bare mineral soil dug between the crew and the fire
    for (let j = 0; j < gl; j++) { const q = j / (TH - 3), w = 5 + Math.round(nz(0, j * 5, 40) * 2), x0 = gx + 3 - Math.round(Math.sin(q * Math.PI) * 8) + Math.round(nz(0, j * 3, 90) * 2); for (let i = 0; i < w; i++) { if ((i === 0 || i === w - 1) && nz(0, i * 40, j * 6) < .5) continue; P(wx, x0 + i, by + 2 - j, 1, 1, i === w - 1 ? '#4e3622' : nz(0, i * 9 + 30, j * 7) > .6 ? '#9a744a' : '#7a5632'); } }
    pitch(ox, by, stationed ? 1 : (p - .55) / .15);
    const n = e.hot && !stationed ? 3 : 2;
    const wy = j => by + [-1, 3, 1][j], wx1 = j => [20, 11, 2][j];   // side by side in front of the tent, facing the fire
    for (const j of byDepth(n, wy)) {
      const x = ox - 24 + walk * (24 + wx1(j)) - (1 - walk) * j * 8, y = wy(j);
      if (walk < 1) { walker(x, y, o, now, false, j); lineAt(x - 3, y - 11, x + 4, y - 7, '#8a5a2e'); P(wx, x + 4, y - 8, 3, 1, '#c8ccd0'); }
      else digger(x, y, o, now, j, false, stationed ? 170 : 200);
    }
    if (p > .45 && !e.sp) { e.sp = 1; floats.push({ text: e.hot ? (e.f0 ? 'Hotshots cut a fireguard and stay on' : 'Hotshot crew stationed for good') : e.f0 ? (stationed ? 'Stationed crew attacks!' : 'Crew digs a fireguard') : 'Crew stationed for good', x: cx, y: oy - 16, col: '#ffd23f', life: 90 }); }
  }
  // ---------- aircraft ----------
  function blitDir(img, x, y, dir) { x = Math.round(x); y = Math.round(y); if (dir > 0) wx.drawImage(img, x, y); else { wx.save(); wx.translate(x + img.width, y); wx.scale(-1, 1); wx.drawImage(img, 0, 0); wx.restore(); } }
  function prop(x, y, h, now, ph = 0) { const s = Math.floor(now / 35 + ph) % 3; if (s === 0) P(wx, x, y, 1, h, '#e8e8e0'); else if (s === 1) P(wx, x, y + 1, 1, h - 2, '#a8a89e'); else { P(wx, x, y, 1, 2, '#c8c8c0'); P(wx, x, y + h - 2, 1, 2, '#c8c8c0'); } }
  // x, y = top left of the aircraft
  function drawPlane(x, y, dir, scoop) {   // yellow amphibious water bomber
    const now = performance.now(), X = (a, w) => dir > 0 ? x + a : x + 26 - a - w;
    blitDir(CARDART.sprite('scooper'), x, y, dir); prop(X(18, 1), y, 7, now);
    if (Math.floor(now / 500) % 2) P(wx, X(3, 1), y - 1, 1, 1, '#ff5a4a');   // beacon on the tail
    if (scoop) for (let i = 0; i < 16; i++) { const b = vrnd() * 22; P(wx, X(6 - b, 1), y + 11 - Math.sin(Math.min(1, b / 14) * Math.PI) * 6 * vrnd(), 1 + (vrnd() < .4), 1, vrnd() < .55 ? '#ffffff' : '#a8dcf4'); }   // rooster tail behind the hull
  }
  function drawTanker(x, y, dir) { const now = performance.now(), X = a => dir > 0 ? x + a : x + 32 - a; blitDir(CARDART.sprite('tanker'), x, y, dir); prop(X(16), y + 5, 7, now); prop(X(21), y + 5, 7, now, 1); if (Math.floor(now / 500) % 2) P(wx, X(1), y - 1, 1, 1, '#ff5a4a'); }
  const SPOTTER = ['aa..............', 'aab.............', 'aabb...cggc.....', 'awwwwwwwggGww...', 'rrrrrrrrrrrrrrk.', '.WWWWWWWWWWWWWk.', '...WWsssssWW....', '......s..s......'];
  const spotters = {};
  function drawSpotter(x, y, dir, orange) {   // small high-wing spotter plane
    const key = +!!orange; if (!spotters[key]) { const [c, cx] = mk(16, 8), pal = orange ? { a: '#ff9a3a', b: '#c8641a', w: '#ffb45a', W: '#d8741e', r: '#ffffff', c: '#e8a050', g: '#8cc4e0', G: '#2e4a66', k: '#3a3a3a', s: '#8a4a14' } : { a: '#4a90d0', b: '#2f66a0', w: '#fbfaf4', W: '#c8ccd0', r: '#3b7fc4', c: '#e4e4de', g: '#8cc4e0', G: '#2e4a66', k: '#3a3a3a', s: '#8a9298' }; SPOTTER.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) P(cx, i, j, 1, 1, pal[ch]); })); P(cx, 5, 2, 7, 1, pal.w); spotters[key] = c; }
    blitDir(spotters[key], x, y, dir); prop(dir > 0 ? x + 15 : x, y + 2, 5, performance.now());
  }
  // a falling curtain of liquid behind and below an aircraft: dense and wavy near the tanks, breaking into drops lower down
  function curtain(x, top, bottom, dir, cols, now, spread = 16) {
    const n = bottom - top; if (n < 2) return;
    for (let y = 0; y < n; y++) {
      const t = y / n, w = 4 + t * spread, x0 = x - dir * (t * t * 14) - w / 2, d = Math.max(1, Math.round(w * (1.05 - t * .55)));
      for (let i = 0; i < d; i++) { const q = nz(0, Math.round(i * 7 + now * .02), Math.round(y * 3 - now * .16) + 4800); if (q < .28 + t * .16) continue; P(wx, x0 + (i / d) * w + (q - .5) * 3, top + y, 1, t > .5 ? 2 : 1, cols[q > .66 ? 2 : q > .48 ? 1 : 0]); }
    }
  }
  const WATERC = ['#3f8fd0', '#8fd0f4', '#f0fbff'], REDC = ['#8e2626', '#c83c34', '#f08070'], FOAMC = ['#b8d0dc', '#e4f0f4', '#ffffff'];
  function mist(x, y, w, n, c = 1) { for (let i = 0; i < n; i++) particles.push({ x: x + (vrnd() - .5) * w, y: y - vrnd() * 13, vx: (vrnd() - .5) * .5, vy: -.15 - vrnd() * .35, life: 36 + vrnd() * 24, max: 60, kind: 'smoke', s: 3, c }); }
  const nearLake = e => { const L = S.grid.filter(t => t.type === 'water').sort((a, b) => Math.hypot((a.x - e.x) * TW, (a.y - e.y) * TH) - Math.hypot((b.x - e.x) * TW, (b.y - e.y) * TH))[0]; return L ? [tcx(L.x, L.y), tcy(L.y)] : null; };
  // fires in the area, shown with their old strength until the drop (cut: 0..1 how far they have been knocked down)
  function oldFires(e, now, cut) { (e.area || [[e.x, e.y]]).forEach(([ax, ay], i) => { const f = (e.before || [e.f0])[i], t = tile(ax, ay), left = 1 - cut; if (f > 0 && left > .05 && t) { if (t.fire > 0 && veil.has(ax + ',' + ay) === false && cut > 0) return; fireOn(t, f, now, left); } }); }
  // the water bomber's run: comes in, skims the nearest lake to scoop, climbs, drops on the fire and leaves
  function bomberRun(e, p, now, dropText = 'Water drop!') {
    if (!e.path) {   // plan the flight once
      const T = [tcx(e.x, e.y), tcy(e.y)], L = nearLake(e), Lp = L || [T[0] - 160, T[1]], dir = T[0] >= Lp[0] ? 1 : -1;
      e.path = { T, L: Lp, lake: !!L, dir, start: [Lp[0] - dir * 220, Lp[1] - 70], end: [T[0] + dir * 260, T[1] - 80] };
    }
    const { T, L, lake, dir, start, end } = e.path, lerp = (a, b, q) => a + (b - a) * q, ease = q => q * q * (3 - 2 * q);
    let x, y, alt, phase;
    if (p < .3) { const q = ease(p / .3); x = lerp(start[0], L[0] - dir * 12, q); y = lerp(start[1], L[1], q); alt = lerp(60, 1, q); phase = 'in'; }
    else if (p < .45) { const q = (p - .3) / .15; x = lerp(L[0] - dir * 12, L[0] + dir * 12, q); y = L[1]; alt = 1; phase = lake ? 'scoop' : 'in'; }
    else if (p < .78) { const q = ease((p - .45) / .33); x = lerp(L[0] + dir * 12, T[0] - dir * 12, q); y = lerp(L[1], T[1], q); alt = 1 + Math.sin(q * Math.PI) * 40 + q * 27; phase = 'cruise'; }
    else if (p < .88) { const q = (p - .78) / .1; x = lerp(T[0] - dir * 12, T[0] + dir * 20, q); y = T[1]; alt = 28; phase = 'drop'; }
    else { const q = (p - .88) / .12; x = lerp(T[0] + dir * 20, end[0], q); y = lerp(T[1], end[1], q); alt = 28 + q * 40; phase = 'out'; }
    if (p < .9) oldFires(e, now, Math.max(0, (p - .83) / .07));   // fires keep burning until the drop lands
    if (phase === 'scoop') { if (!e.sc) { e.sc = 1; sfx('splash'); floats.push({ text: 'Scooping water from the lake', x: L[0], y: L[1] - 30, col: '#8fe0ff', life: 110 }); } if (vrnd() < .8) particles.push({ x: x - dir * 8, y: y + 2, vx: -dir * (.5 + vrnd()), vy: -vrnd() * 1.2, life: 22, max: 22, kind: 'water', s: 1 }); }
    const py = y - alt - 9;
    if (phase === 'drop' || (phase === 'out' && p < .91)) { const q = Math.min(1, (p - .78) / .05); curtain(x - dir * 3, py + 11, py + 11 + (T[1] + 8 - py - 11) * q, dir, WATERC, now, 30); if (!e.dr) { e.dr = 1; sfx('splash'); floats.push({ text: dropText, x: T[0], y: T[1] - 40, col: '#8fe0ff', life: 100 }); } if (p > .82 && vrnd() < .8) mist(T[0], T[1] + 8, 44, 1); }
    if (p > .84 && !e.bu) { e.bu = 1; for (const [ax, ay] of e.area || [[e.x, e.y]]) { mist(tcx(ax, ay), tcy(ay) + 8, TW * .8, 6); for (let i = 0; i < 8; i++) particles.push({ x: tcx(ax, ay) + (vrnd() - .5) * TW, y: tcy(ay) + 8, vx: (vrnd() - .5) * 1.6, vy: -vrnd() * 1.6, life: 24, max: 24, kind: 'water', s: 1 }); } }
    if (!e.snd) { e.snd = 1; sfx('plane'); }
    if (phase !== 'scoop') { const w = Math.max(8, 26 - alt * .2); wx.globalAlpha = .28 - Math.min(.14, alt * .002); P(wx, x - w / 2, y + 4, w, 2, '#000'); P(wx, x - w * .12, y + 2, w * .3, 6, '#000'); wx.globalAlpha = 1; }   // shadow on the ground, then the aircraft
    drawPlane(Math.round(x - 13), Math.round(py), dir, phase === 'scoop');
    camT.x = x; camT.y = y - 20; camT.z = Math.max(user.z, 2);
  }
  // the air tanker flies low along the line and lays red retardant, which stays on the ground
  const tankerX = (e, p) => { const xs = e.area.map(a => tileX(...a)), x0 = Math.min(...xs) - 6, x1 = Math.max(...xs) + TW + 6; return x0 - 90 + (p * 1.5 - .2) * (x1 - x0 + 180); };
  function tankerRun(e, p, now) {
    const xs = e.area.map(a => tileX(...a)), x0 = Math.min(...xs) - 6, x1 = Math.max(...xs) + TW + 6, y = tcy(e.y), x = tankerX(e, p), top = y - 46;
    wx.globalAlpha = .2; P(wx, x, y + 6, 30, 2, '#000'); wx.globalAlpha = 1;
    if (x > x0 - 6 && x < x1 + 14) { for (let i = 0; i < 3; i++) curtain(x + 8 - i * 7, top + 10, y + 8 - i * 2, 1, REDC, now + i * 300, 14); if (vrnd() < .5) particles.push({ x: x - 6, y: y + 4, vx: (vrnd() - .5) * .4, vy: -.2, life: 16, max: 16, kind: 'spark', c: '#d85048' }); }
    drawTanker(Math.round(x), Math.round(top), 1);
    if (!e.snd) { e.snd = 1; sfx('plane'); }
  }
  // the helitack run: a helicopter with a bucket on a long line flies to the nearest lake, dips the bucket so it
  // visibly fills, carries it over the fire and opens it
  function drawHeli(x, y, dir, now) {   // x = centre of the cabin
    const X = (a, w) => dir > 0 ? x + a : x - a - w;
    P(wx, X(-19, 14), y + 2, 14, 2, '#d8322a'); P(wx, X(-19, 14), y + 3, 14, 1, '#9a2220'); P(wx, X(-21, 3), y - 2, 3, 6, '#d8322a'); P(wx, X(-21, 3), y - 2, 1, 6, '#f4f4ee');   // tail boom and fin
    P(wx, X(-6, 13), y, 13, 7, '#e0382e'); P(wx, X(-5, 11), y, 11, 1, '#f4766a'); P(wx, X(-6, 13), y + 4, 13, 1, '#f4f4ee'); P(wx, X(-5, 11), y + 6, 11, 1, '#9a2220');            // body with a white stripe
    P(wx, X(3, 5), y + 1, 5, 4, '#7ab8d8'); P(wx, X(3, 5), y + 1, 5, 1, '#d4f0fc'); P(wx, X(5, 1), y + 1, 1, 4, '#9a2220'); P(wx, X(-3, 3), y + 1, 3, 2, '#7ab8d8');               // windows
    P(wx, X(-7, 15), y + 9, 15, 1, '#4a4a4a'); P(wx, X(-4, 1), y + 7, 1, 2, '#4a4a4a'); P(wx, X(4, 1), y + 7, 1, 2, '#4a4a4a'); P(wx, X(8, 1), y + 8, 1, 1, '#4a4a4a');          // skids
    P(wx, X(-1, 2), y - 2, 2, 2, '#5a5a5a');
    const r = Math.floor(now / 38) % 4, w = [32, 22, 10, 22][r]; P(wx, x - w / 2, y - 3, w, 1, r === 2 ? '#8a9098' : '#dfe4e8'); wx.globalAlpha = .25; P(wx, x - 16, y - 3, 32, 1, '#ffffff'); wx.globalAlpha = 1;   // main rotor
    const s = Math.floor(now / 45) % 2; if (s) P(wx, X(-20, 1), y - 4, 1, 9, '#dfe4e8'); else P(wx, X(-23, 7), y + 1, 7, 1, '#dfe4e8');   // tail rotor
  }
  function drawHeliBucket(x, y, fill, tip) {   // an orange collapsible bucket; fill 0..1 shows the water level
    x = Math.round(x); y = Math.round(y);
    lineAt(x, y - 4, x - 4, y, '#3a3a3a'); lineAt(x, y - 4, x + 4, y, '#3a3a3a');
    P(wx, x - 4, y, 9, 6, '#f08a24'); P(wx, x - 4, y, 3, 6, '#ffaa4a'); P(wx, x + 3, y, 2, 6, '#c86a14'); P(wx, x - 3, y + 6, 7, 1, '#c86a14'); P(wx, x - 4, y, 9, 1, '#8a4a10');
    const h = Math.round(fill * 5); if (h > 0 && !tip) { P(wx, x - 3, y + 6 - h, 7, h, '#5fb0ff'); P(wx, x - 3, y + 6 - h, 7, 1, '#d4f0ff'); }
  }
  function heliRun(e, p, now) {
    if (!e.path) {
      const T = [tcx(e.x, e.y), tcy(e.y)], Lp = nearLake(e) || [T[0] - 120, T[1]], dir = T[0] >= Lp[0] ? 1 : -1;
      e.path = { T, L: Lp, dir, start: [Lp[0] - dir * 160, Lp[1] - 80], end: [T[0] + dir * 200, T[1] - 90] };
    }
    const { T, L, dir, start, end } = e.path, lerp = (a, b, q) => a + (b - a) * q, ease = q => q * q * (3 - 2 * q);
    let x, y, alt, line = 17, fill = 0, tip = false;
    if (p < .22) { const q = ease(p / .22); x = lerp(start[0], L[0], q); y = lerp(start[1], L[1], q); alt = lerp(70, 40, q); }
    else if (p < .5) { const q = (p - .22) / .28; x = L[0] + Math.sin(now / 300) * 1.5; y = L[1]; alt = 40; line = 17 + Math.sin(Math.min(1, q * 1.4) * Math.PI) * 18; fill = Math.min(1, Math.max(0, (q - .25) / .45));
      if (q > .25 && q < .7 && vrnd() < .6) particles.push({ x: x + (vrnd() - .5) * 10, y: y - 2, vx: (vrnd() - .5) * .8, vy: -vrnd() * 1.2, life: 18, max: 18, kind: 'water', s: 1 });
      if (q > .3 && !e.sc) { e.sc = 1; sfx('splash'); floats.push({ text: 'Filling the bucket at the lake', x: L[0], y: L[1] - 40, col: '#8fe0ff', life: 110 }); } }
    else if (p < .78) { const q = ease((p - .5) / .28); x = lerp(L[0], T[0], q); y = lerp(L[1], T[1], q); alt = 40 + Math.sin(q * Math.PI) * 14; fill = 1;
      if (vrnd() < .3) particles.push({ x: x, y: y - alt + line + 8, vx: 0, vy: .6, life: 14, max: 14, kind: 'water', s: 1 }); }
    else if (p < .9) { x = T[0]; y = T[1]; alt = 40; tip = true; fill = 1 - (p - .78) / .12;
      curtain(x, y - alt + line + 14, T[1] + 8, dir, WATERC, now, 12); if (vrnd() < .6) mist(T[0], T[1] + 8, 26, 1);
      if (!e.dr) { e.dr = 1; sfx('splash'); floats.push({ text: 'Bucket drop!', x: T[0], y: T[1] - 50, col: '#8fe0ff', life: 100 }); } }
    else { const q = ease((p - .9) / .1); x = lerp(T[0], end[0], q); y = lerp(T[1], end[1], q); alt = 40 + q * 30; }
    if (p < .92) oldFires(e, now, Math.max(0, (p - .82) / .09));
    if (p > .86 && !e.bu) { e.bu = 1; mist(T[0], T[1] + 8, 26, 6); }
    if (!e.snd) { e.snd = 1; sfx('plane'); }
    const hy = Math.round(y - alt), sway = Math.round(Math.sin(now / 420) * 2) - (p > .5 && p < .78 ? dir * 4 : 0);   // the bucket trails behind in forward flight
    wx.globalAlpha = .25; P(wx, Math.round(x) - 8, Math.round(y) + 6, 16, 2, '#000'); P(wx, Math.round(x) - 14 - (dir < 0 ? -20 : 0), Math.round(y) + 6, 8, 1, '#000'); wx.globalAlpha = 1;
    lineAt(x, hy + 9, x + sway, hy + 8 + line - 3, '#3a3a3a');   // the long line
    drawHeliBucket(x + sway, hy + 9 + line, fill, tip);
    if (p > .22 && p < .5) for (let i = 0; i < 3; i++) { const q = (now / 900 + i / 3) % 1; wx.globalAlpha = 1 - q; for (let a = 0; a < 6.28; a += .35) P(wx, x + Math.cos(a) * (6 + q * 13), y + 5 + Math.sin(a) * (2 + q * 5), 2, 1, '#c4ecff'); wx.globalAlpha = 1; }   // rotor wash on the water
    drawHeli(Math.round(x), hy, dir, now);
    camT.x = x; camT.y = y - 24; camT.z = Math.max(user.z, 2.2);
  }
  function drawTruck(x, by, kind, now, moving) {   // fire engine for the volunteers, crew carrier for mutual aid; drives to the right
    const red = kind === 'volunteer', [l, m, d] = red ? ['#e8584a', '#c8302a', '#8e1e1c'] : ['#8ab46a', '#5f8a48', '#3f6230'], b = moving && Math.floor(now / 90) % 2 ? 1 : 0, y = by - 14 - b;
    shadowAt(x + 15, by, 30);
    P(wx, x, y + 3, 20, 8, m); P(wx, x, y + 3, 20, 1, l); P(wx, x, y + 10, 20, 1, d);
    if (red) { P(wx, x + 1, y, 18, 1, '#e8e8e0'); P(wx, x + 1, y + 2, 18, 1, '#a8a8a0'); for (let i = 2; i < 19; i += 3) P(wx, x + i, y + 1, 1, 1, '#c8c8c0'); P(wx, x + 2, y + 5, 5, 4, '#d8dcdc'); P(wx, x + 9, y + 5, 4, 4, '#8e1e1c'); P(wx, x + 15, y + 5, 3, 3, '#d8dcdc'); P(wx, x, y + 9, 20, 1, '#f4f0e0'); }
    else { for (let i = 0; i < 4; i++) { P(wx, x + 2 + i * 4, y + 4, 3, 3, '#7ab8d8'); P(wx, x + 2 + i * 4, y + 4, 3, 1, '#d4f0fc'); } P(wx, x, y + 8, 20, 1, '#f2c230'); }
    P(wx, x + 20, y + 1, 7, 10, m); P(wx, x + 20, y + 1, 7, 1, l); P(wx, x + 27, y + 6, 2, 5, m); P(wx, x + 22, y + 3, 5, 3, '#7ab8d8'); P(wx, x + 22, y + 3, 5, 1, '#d4f0fc'); P(wx, x + 20, y + 10, 9, 1, d); P(wx, x + 28, y + 7, 1, 2, '#fff2b0');
    for (const wxx of [3, 21]) { P(wx, x + wxx, by - 4, 5, 4, '#262424'); P(wx, x + wxx + 1, by - 5, 3, 1, '#262424'); P(wx, x + wxx + 2, by - 3, 1, 1, '#a8a8a0'); }
    const on = Math.floor(now / 160) % 2; P(wx, x + 21, y - 1, 2, 2, on ? '#ff4a3a' : '#7a2420'); P(wx, x + 24, y - 1, 2, 2, on ? '#24487a' : '#5fb0ff'); if (on) glowAt(x + 22, y, 9, 6, '#ff3a2a', .5);
    if (moving && vrnd() < .5) particles.push({ x: x - 1, y: by - 1, vx: -.4, vy: -.15, life: 24, max: 24, kind: 'smoke', s: 1.5, c: 1 });
  }
  function drawDozer(x, by, now) {   // pushes to the right
    const j = Math.floor(now / 80) % 2, img = CARDART.sprite('dozer', undefined, true); shadowAt(x + 10, by, 20); wx.drawImage(img, Math.round(x), by - 11 - j);
    for (let i = 0; i < 5; i++) P(wx, x + 2 + (i * 3 + Math.floor(now / 90)) % 14, by - 2, 1, 1, '#7a7472');   // moving track plates
    if (vrnd() < .3) particles.push({ x: x + 3, y: by - 13, vx: -.1, vy: -.4, life: 22, max: 22, kind: 'smoke', s: 1.5, c: 2 });
  }
  // a low surface fire creeping over the floor of a tile behind a slanting front; q: 0..1 how far it has come
  function creep(ax, ay, q, now, hmax = 7) {
    const ox = tileX(ax, ay), oy = tileY(ay), front = -8 + q * (TW + 18);
    const n = 7; for (let i = 0; i < n; i++) { const y = 4 + i / (n - 1) * (TH - 5), x = front - (y - TH / 2) * .4 + (nz(1, ox + 60 + i * 9, oy + 33) - .5) * 10; if (x > 1 && x < TW - 1 && q < .99) { if (i % 3 === 0) glowAt(ox + x, oy + y - 2, 9, 7, '#ff6a14', .45); flameAt(ox + x, oy + y + 1, hmax * (.6 + nz(0, i * 17, oy) * .6), now, i); } }
    if (q > 0 && q < 1 && vrnd() < .3) particles.push({ x: ox + clamp(front, 2, TW - 2), y: oy + vrnd() * TH - 4, vx: .05, vy: -.35, life: 70, max: 70, kind: 'smoke', s: 2.5, c: 1 });
    return ox + front;
  }
  function person2(i, x, by, now, flip, move) { const o = FOLK[i % FOLK.length]; if (move) walker(x, by, o, now, flip, i); else fig('stand', x, by, o, flip); }
  function cardPlay(e, p, now, ox, oy, cx, by) {
    if (e.k === 'bomber') { bomberRun(e, p, now); return; }
    if (e.k === 'scoop2') { bomberRun(e, p, now, 'Second scoop and drop'); return; }
    if (e.k === 'heli') { heliRun(e, p, now); return; }
    const raw = p, inOut = Math.min(1, raw / .08, (1 - raw) / .02);   // for things that fade in and out with the scene
    p = Math.max(0, Math.min(1, (p - .12) / .7));   // start once the camera has arrived, hold the end so it can be seen
    if (p > .5 && !e.bu) { e.bu = 1; if (e.area && ['aspen', 'smart'].includes(e.k)) burst(e); }
    const k = e.k, say = (text, col = '#f4f4ee') => { if (p > .35 && !e.sp) { e.sp = 1; floats.push({ text, x: cx, y: oy - 18, col, life: 90 }); } };
    const area = (e.area || []).map(([x, y]) => [tileX(x, y), tileY(y)]);
    switch (k) {
      case 'crew': mirrored(cx, e.dir, () => cardPlayCrew(e, p, now, ox, oy, cx, by, false)); if (p > .95) veil.delete(e.x + ',' + e.y); break;
      case 'patrol': {
        const g = Math.min(1, p / .8);   // the ring of six tiles is paced out, then the ranger takes up the walk
        const ring = [0, 1, 2, 3, 4, 5, 0].map(d => { const [x, y] = hexStep(e.x, e.y, d); return [tcx(x, y), tcy(y) + 4]; }), at = q => { const f = clamp(q, 0, .9999) * 6, i = Math.floor(f), a = ring[i], b = ring[i + 1]; return [a[0] + (b[0] - a[0]) * (f - i), a[1] + (b[1] - a[1]) * (f - i), b[0] < a[0]]; };
        for (let q = 0, i = 0; q < g; q += .023, i++) { const [x, y] = at(q); P(wx, x, y + (i % 2 ? 1 : -1), 2, 1, g - q < .05 ? '#ffffff' : '#8fe89a'); }   // footprints
        const [px, py, fl] = at(g); drawRanger(px, py, now, !!fl);
        if (p > .85) sparkle(px + 6, py - 12, now, 0, '#8fe89a');
        say('Patrol on duty for good', '#7fe08a'); break;
      }
      case 'retard': tankerRun(e, raw, now); say('Retardant line', '#ff8a8a'); break;
      case 'rx': case 'burnout': {
        // a crew member with a drip torch walks a strip; low flames creep over the forest floor behind them and leave black ash
        const list = e.area && e.area.length ? e.area : [[e.x, e.y]], q = Math.min(1, p / .9);
        list.forEach(([ax, ay], i) => creep(ax, ay, clamp(q * 1.25 - i * .06, 0, 1), now, k === 'rx' ? 7 : 10));
        const x = ox + 6 + q * (TW - 2), y = by - 1;
        if (q < 1) walker(x, y, FF, now, false, 0, 190); else fig('stand', x, y, FF, true);
        P(wx, x - 7, y - 7, 3, 4, '#d8443a'); P(wx, x - 7, y - 7, 1, 4, '#f07a6a'); P(wx, x - 6, y - 8, 1, 1, '#c8ccd0'); lineAt(x - 8, y - 6, x - 10, y - 4, '#4a4a4a');   // drip torch held behind
        if (q < 1) { const d = (now % 300) / 300; P(wx, x - 11, y - 4 + d * 4, 1, 2, '#ffd23f'); P(wx, x - 11, y - 3 + d * 4, 1, 1, '#ff7a1a'); }
        say(k === 'rx' ? 'Burning the forest floor' : 'Burnout lit', '#ffb040'); break;
      }
      case 'brk': {
        // a bulldozer clears each tile down to bare soil; young trees topple in front of the blade
        area.forEach(([ax, ay], i) => {
          const q = clamp(p * 1.15 - i * .05, 0, 1), edge = ax - 4 + q * (TW + 2);
          for (let j = 0; j < 3; j++) { const tx0 = ax + 12 + j * 11, d = edge + 18 - tx0; if (d < 0 || d > 26) continue; const a = Math.min(1.5, d * .08), base = ay + TH - 3 - j % 2 * 5; for (let r = 0; r < 14; r++) P(wx, tx0 + Math.sin(a) * r - (r < 3 ? 0 : (14 - r) * .22), base - Math.cos(a) * r, r < 3 ? 1 : 1 + (14 - r) * .45, 1, r < 3 ? '#4a2e1c' : r % 3 ? '#1f5230' : '#2f6e3e'); }
          if (q < 1) { for (let j = 0; j < 6; j++) P(wx, edge + 19 + (j * 3) % 5, ay + TH - 5 - j % 3 * 2, 3, 2, ['#9a7a4c', '#6e5232', '#4a3620'][j % 3]); drawDozer(Math.round(edge), ay + TH - 3, now + i * 60); if (vrnd() < .5) particles.push({ x: edge + 21, y: ay + TH - 6, vx: vrnd() * .7, vy: -.5 - vrnd() * .7, life: 18, max: 18, kind: 'spark', c: '#86603a' }); }
        });
        say('Fuel break cut', '#e8c070'); break;
      }
      case 'look': case 'superlook': {
        const up = k === 'superlook', build = Math.min(1, raw / .35), img = ART.tower(), base = tileY(e.y) + TH - 4;
        if (build < 1 && !up) {   // the tower goes up from the ground, timber by timber, while a carpenter hammers
          const vis = Math.max(2, Math.round(img.height * build));
          wx.drawImage(img, 0, img.height - vis, img.width, vis, Math.round(cx - img.width / 2), base - vis, img.width, vis); digger(ox + 5, by, FOLK[1], now, 0, false, 120); if (Math.floor(now / 120) % 3 === 1) sparkle(ox + 13, by - 4, now);
        } else {
          const rr = (up ? 4 : 2) + .5, q = clamp((p - .3) / .5, 0, 1), a0 = now / 900, R1 = rr * TW * q, R2 = rr * TH * q, ty = base - 28;
          for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283; P(wx, cx + Math.cos(a) * R1, by - 8 + Math.sin(a) * R2, i % 3 ? 2 : 1, 1, i % 2 ? '#8fd3ff' : '#d8f0ff'); }
          for (let d = 5; d < 60; d++) { const f = d / 60, w = 1 + d * .13; for (let j = -w; j <= w; j++) { const a = a0 + j * .012, px = cx + Math.cos(a) * R1 * f, py = ty + (by - 8 - ty) * f + Math.sin(a) * R2 * f; if ((Math.round(px) + Math.round(py)) % 2 === 0) { wx.globalAlpha = .5 * (1 - f * .6); P(wx, px, py, 1, 1, '#fff2b0'); } } } wx.globalAlpha = 1;   // the lookout's gaze sweeps round
          if (up) { P(wx, cx - 1, base - 50, 2, 10, '#8a8e92'); P(wx, cx + 1, base - 50, 8, 5, Math.floor(now / 200) % 2 ? '#8fd3ff' : '#6ab4e8'); P(wx, cx + 1, base - 48, 8, 1, '#ffffff'); if (vrnd() < .2) particles.push({ x: cx + (vrnd() - .5) * 14, y: base - 36, vx: (vrnd() - .5) * .6, vy: -.6, life: 22, max: 22, kind: 'spark', c: '#ffe08a' }); }   // promoted: a pennant on the roof
          sparkle(cx + Math.cos(a0) * 5, ty - 3, now, 0, '#ffffff');
        }
        say(k === 'look' ? 'Lookout staffed' : 'Super lookout: eyes everywhere', '#8fd3ff'); break;
      }
      case 'sprink': {
        const land = (e.area || [[e.x, e.y]]).filter(([x, y]) => tile(x, y).type !== 'water');
        land.forEach(([ax, ay], n) => {
          const sx = tileX(ax, ay) + TW / 2, sy = tileY(ay) + TH - 4, on = clamp((p - n * .03) / .15, 0, 1); if (!on) return;
          lineAt(sx, sy - 9, sx - 3, sy, '#6a7076'); lineAt(sx, sy - 9, sx + 3, sy, '#4a5056'); P(wx, sx - 1, sy - 11, 3, 2, '#d8443a'); P(wx, sx, sy - 9, 1, 9, '#8a9096');   // tripod with a red head
          const a = Math.sin(now / 420 + n * .9), dir = Math.cos(now / 420 + n * .9) > 0 ? 1 : -1;   // the jet sweeps from side to side
          for (const [m, h] of [[1, 15], [.62, 11]]) for (let j = 0; j < 22; j++) { const q = j / 21, x = sx + a * q * 19 * m, y = sy - 11 - Math.sin(q * Math.PI * .86) * h * on + q * q * 13; if (q > .45 && (j * 7 + Math.floor(now / 50)) % 3 === 0) continue; P(wx, x, y, q < .4 ? 1 : 1 + (j % 2), 1, q < .3 ? '#ffffff' : j % 2 ? '#a8dcf4' : '#6ab8e4'); }
          if (vrnd() < .25) particles.push({ x: sx + a * 19, y: sy, vx: a * .4, vy: -.5, life: 14, max: 14, kind: 'water', s: 1 });
          for (let i = 0; i < 6; i++) { const wxp = tileX(ax, ay) + 4 + (i * 13 + n * 7) % 32, wyp = tileY(ay) + 6 + (i * 7 + n * 5) % 17; if (p > .25 + i * .06) { P(wx, wxp, wyp, 3, 1, '#5fa8c8'); if (Math.floor(now / 200 + i + n) % 4 === 0) P(wx, wxp + 1, wyp, 1, 1, '#e4f8ff'); } }   // puddles
        });
        say('Sprinklers on', '#8fe0ff'); break;
      }
      case 'aspen': {
        // a planter works across the tile; young aspens stand behind them
        const g = Math.min(1, p / .85), x = ox + g * (TW + 4) - 4, y = by - 3 + Math.round(Math.sin(g * 9) * 3);
        for (let i = 0; i < 9; i++) { const q = g - i / 9 - .05; if (q > 0 && q < .3) sparkle(ox + 4 + i * 4, oy + 2 + (i * 7) % 17, now, i, '#d8f8a0'); }
        for (let i = 0; i < 3; i++) { const d = 8 + i * 6, h = 4 + i * 3; if (g >= 1 || x - d < ox + 1) continue; P(wx, x - d, y - h, 1, h, '#e8e4d8'); P(wx, x - d - 1, y, 4, 1, '#4a3420'); P(wx, x - d - 1, y - h - 1, 3, 2, '#8ccf5a'); P(wx, x - d, y - h - 2, 1, 1, '#b6e57c'); }   // the newest saplings, still growing
        if (g < 1) { digger(x, y, FOLK[1], now, 0, false, 190); P(wx, x - 5, y - 9, 4, 6, '#c89a5a'); P(wx, x - 5, y - 9, 4, 1, '#e4c088'); P(wx, x - 4, y - 12, 2, 3, '#8fd06a'); } else fig('stand', ox + TW + 3, by, FOLK[1], true);   // a bag of seedlings on the back
        say('Aspen planted', '#a8e07a'); break;
      }
      case 'peat': {
        // the drainage ditch is dammed and water seeps out into the bog, pool by pool
        const g = Math.min(1, p / .85);
        for (const [ax, ay] of (e.area || []).filter(([x, y]) => tile(x, y).type === 'peat')) { const x0 = tileX(ax, ay), y0 = tileY(ay); for (let i = 0; i < 3; i++) { const q = (now / 1100 + i / 3) % 1, rx = x0 + 9 + i * 11, ry = y0 + 8 + (i * 7) % 12; if (kindAt(rx, ry) !== 4) continue; wx.globalAlpha = (1 - q) * g; for (let a = 0; a < 6.28; a += .5) P(wx, rx + Math.cos(a) * q * 8, ry + Math.sin(a) * q * 3, 1, 1, '#b8e4ff'); wx.globalAlpha = 1; } for (let i = 0; i < 4; i++) sparkle(x0 + 6 + i * 9, y0 + 6 + (i * 9) % 16, now, i * 2, '#d8f4ff'); }
        const dx = ox + 24, dy = by - 4; for (let i = 0; i < Math.ceil(Math.min(1, p / .3) * 4); i++) { P(wx, dx, dy - i * 2, 13, 2, i % 2 ? '#8a5a36' : '#a8734a'); P(wx, dx, dy - i * 2, 13, 1, '#c89060'); } P(wx, dx - 1, dy - 7, 2, 9, '#6a4426'); P(wx, dx + 12, dy - 7, 2, 9, '#4e321e');   // plank dam
        if (p < .35) digger(ox + 12, by, FOLK[3], now, 0, false, 160); else fig('stand', ox + 12, by, FOLK[3]);
        say('Peat rewetted', '#8fc8ff'); break;
      }
      case 'beaver': {
        // the builder swims in with branches while the water rises behind the dam
        const q = Math.min(1, p / .8), X = ox + 20 + Math.cos(q * 9.4) * 13, Y = oy + 17 + Math.sin(q * 9.4) * 5;
        for (let i = 0; i < 4; i++) { const w = (now / 1300 + i / 4) % 1; wx.globalAlpha = (1 - w) * .8; for (let a = 0; a < 6.28; a += .3) P(wx, ox + 20 + Math.cos(a) * w * 19, oy + 14 + Math.sin(a) * w * 10, 1, 1, '#c4ecfa'); wx.globalAlpha = 1; }
        for (const [ax, ay] of (e.area || []).slice(1)) if (tile(ax, ay).type !== 'water') sparkle(tileX(ax, ay) + 10 + (ax * 7) % 20, tileY(ay) + 8, now, ax * 3 + ay, '#bfe8ff');
        blitDir(ART.beaver('swim', p < .6), X - 10, Y - 9, Math.sin(q * 9.4) > 0 ? -1 : 1); if (vrnd() < .25) particles.push({ x: X, y: Y - 2, vx: (vrnd() - .5) * .8, vy: -vrnd(), life: 16, max: 16, kind: 'water', s: 1 });
        say('Beavers move in', '#8fc8ff'); break;
      }
      case 'edu': {
        // a ranger talks to a few kids next to the fire danger sign; the needle swings from green to red
        const y = stage(e), [bx, bt] = board(cx - 34, y, 27, 17), a = Math.PI * (1 - clamp(.2 + p * .75 + Math.sin(now / 260) * .04, 0, 1)), mx = bx + 11, my = bt + 12;
        for (let i = 0; i <= 40; i++) { const t = Math.PI * (1 - i / 40), c = ['#3fae4a', '#3b82d8', '#f2c230', '#f08a24', '#e0322a'][Math.min(4, Math.floor(i / 8.2))]; for (let r = 7; r < 11; r++) P(wx, mx + Math.cos(t) * r, my - Math.sin(t) * r, 1, 1, c); }
        lineAt(mx, my, mx + Math.cos(a) * 8, my - Math.sin(a) * 8, '#2a1e14'); P(wx, mx - 1, my - 1, 3, 2, '#2a1e14');
        fig('stand', cx + 2, y, RANGER); lineAt(cx - 1, y - 7, cx - 6, y - 11, '#5a9a5e'); P(wx, cx - 7, y - 12, 1, 1, '#f0c8a0');
        for (const i of [0, 2, 1, 3]) { const hop = Math.abs(Math.sin(now / 190 + i * 1.7)) > .86 ? 1 : 0; fig('kid', cx + 14 + i * 8, y + 2 + (i % 2) * 3 - hop, FOLK[i], true); }
        const h = Math.floor(now / 700) % 4; P(wx, cx + 11 + h * 8, y - 9 + (h % 2) * 3, 1, 4, '#f0c8a0');   // a raised hand
        say('Fire-safety talk', '#ffd23f'); break;
      }
      case 'smart': {
        // roofs swept, needles raked away from the walls: every house in the area gets a shine
        for (const [i, [ax, ay]] of area.entries()) { const t = tile(...e.area[i]); if (t.type !== 'town') continue; const w = ((p * 1.4) % 1) * 60 - 8; for (let j = 0; j < 12; j++) if (w - j * .6 > 0 && w - j * .6 < 36) { wx.globalAlpha = .6; P(wx, ax + 2 + w - j * .6, ay + 1 + j, 3, 1, '#ffffff'); wx.globalAlpha = 1; } for (let i = 0; i < 4; i++) sparkle(ax + 6 + i * 9, ay + 2 + (i % 2) * 5, now, i * 2); }
        const y = by + 6, q = Math.min(1, p / .8);
        for (let j = 0; j < 2; j++) { const x = cx - 14 + j * 26 + Math.sin(now / 420 + j * 2) * 3, d = j ? -1 : 1, s = Math.floor(now / 210 + j) % 2; fig('dig', x, y, FOLK[j], !!j); lineAt(x + 3 * d, y - 6, x + (7 + s * 2) * d, y - 1, '#8a5a2e'); P(wx, x + (7 + s * 2) * d - 2, y - 1, 5, 1, '#c8a060'); const h = Math.round(2 + q * 3); for (let i = 0; i < h; i++) P(wx, x + 13 * d - (h - i) , y - i, (h - i) * 2, 1, i % 2 ? '#a8743a' : '#8a5a2a'); if (s && vrnd() < .3) particles.push({ x: x + 9 * d, y: y - 2, vx: .4 * d, vy: -.6, life: 16, max: 16, kind: 'spark', c: '#b07a3a' }); }   // raking needles into heaps
        say('FireSmart homes', '#ffd23f'); break;
      }
      case 'evac': {
        // cars leave the community in a calm row past a volunteer with a sign
        const y = stage(e), cols = [['#e87a5a', '#c0563a', '#8a3a26'], ['#6ab0e8', '#3b7fc4', '#285a90'], ['#f8f4e8', '#d8d4c6', '#a09c90'], ['#8fc87a', '#5a9a4a', '#3a6a30']];
        for (let i = 0; i < 4; i++) { const x = cx - 58 + (p * 1.25 - i * .2) * 128, a = Math.min(1, (x - cx + 58) / 10, (cx + 56 - x) / 10); if (a <= 0) continue; wx.globalAlpha = Math.max(0, a); shadowAt(x + 6, y + 3, 12); wx.drawImage(CARDART.sprite('car', cols[i], true), Math.round(x), y - 4 - (Math.floor(now / 110 + i) % 5 === 0 ? 1 : 0)); P(wx, x + 3, y - 6, 6, 2, i % 2 ? '#8a5a36' : '#4a6a8a'); wx.globalAlpha = 1; if (vrnd() < .06) particles.push({ x: x - 1, y: y + 1, vx: -.3, vy: -.15, life: 20, max: 20, kind: 'smoke', s: 1.5, c: 1 }); }
        fig('stand', cx - 6, y - 7, VOLUNTEER); P(wx, cx, y - 22, 13, 8, '#2f70b8'); P(wx, cx, y - 22, 13, 1, '#6aa8e0'); P(wx, cx + 2, y - 19, 7, 2, '#ffffff'); P(wx, cx + 8, y - 20, 1, 4, '#ffffff'); P(wx, cx + 9, y - 19, 2, 2, '#ffffff'); P(wx, cx + 6, y - 14, 1, 7, '#8a9096');
        say('Evacuation plan ready', '#ffd23f'); break;
      }
      case 'radio': {
        const t = tileAt(tcx(e.x, e.y), tcy(e.y)) || S.grid.find(o => o.x === e.x && o.y === e.y);
        if (t) drawMast(t, now, Math.min(1, p / .5));
        if (p < .5) digger(cx - 16, by, FOLK[1], now, 0, false, 130);
        else { drawRanger(cx - 16, by, now, false, false); drawWalkie(cx - 11, by - 7, now, 1); }
        if (p > .62 && !e.rc) { e.rc = 1; sayBubble(cx - 16, by - 20, 'Radio check: all crews, do you copy?'); }
        if (p > .82 && !e.rc2) { e.rc2 = 1; sayBubble(cx + 34, by - 62, 'Loud and clear!'); }
        say('Radio network online', '#8fe0ff'); break;
      }
      case 'hotshot': e.hot = 1; mirrored(cx, e.dir, () => cardPlayCrew(e, p, now, ox, oy, cx, by, false)); if (p > .95) veil.delete(e.x + ',' + e.y); break;
      case 'handline': {
        // one firefighter scrapes a line of bare soil with a Pulaski up to the edge of the fire and stops there; the fire burns down
        mirrored(cx, e.dir, () => { const q = Math.min(1, p / .7), x = Math.round(ox - 12 + q * 22);
        for (let i = 0; i < x - ox + 20; i++) { const y = by - 1 + Math.round(Math.sin(i * .22)); for (let j = -2; j < 3; j++) { if ((j === -2 || j === 2) && nz(0, i * 5, j * 9 + 60) < .5) continue; P(wx, ox - 12 + i, y + j, 1, 1, nz(0, i * 7, j * 11 + 30) > .6 ? '#9a744a' : j === 2 ? '#4e3622' : '#7a5632'); } }
        if (e.f0) { const f = e.f0 - clamp((p - .4) / .4, 0, 1); e.after = () => mirrored(cx, e.dir, () => workFire(cx, by, f, now)); }
        if (q < 1) digger(x, by, FF, now, 0, false, 150); else fig('stand', x, by, FF); });
        say('Hand line scraped to mineral soil', '#e8c070'); break;
      }
      case 'drone': {
        // a quadcopter flies a grid over the tile dropping small ignition spheres; each one starts a low, gentle flame that spreads
        const n = 9, spots = Array.from({ length: n }, (_, i) => { const row = Math.floor(i / 3), c = row % 2 ? 2 - i % 3 : i % 3; return [ox + 7 + c * 13, oy + 8 + row * 7]; });
        const f = clamp(p / .8, 0, .999) * n, i0 = Math.floor(f), a = spots[i0], b = spots[Math.min(n - 1, i0 + 1)], r = f - i0, x = Math.round(p < .85 ? a[0] + (b[0] - a[0]) * r : a[0] + (p - .85) * 260), y = Math.round(a[1] + (b[1] - a[1]) * r - 30 + Math.sin(now / 200) * 1.5);
        spots.forEach(([sx, sy], i) => { const g = clamp(f - i - .1, 0, 4); if (g <= 0) return; if (g < .5) { P(wx, sx - 1, sy - 26 + g * 52, 2, 2, '#ffffff'); P(wx, sx, sy - 25 + g * 52, 1, 1, '#c8c8d0'); return; } const s = Math.min(1, (g - .5) / 2.5), rad = 2 + s * 5; for (const d of [-1, 1]) flameAt(sx + d * rad * .8, sy + 1, 6 - s * 1.5, now, i + d); if (vrnd() < .04) particles.push({ x: sx, y: sy - 4, vx: 0, vy: -.35, life: 56, max: 56, kind: 'smoke', s: 2, c: 1 }); });
        wx.globalAlpha = .25; P(wx, x - 6, y + 32, 12, 2, '#000'); wx.globalAlpha = 1;
        P(wx, x - 4, y, 9, 3, '#4a5058'); P(wx, x - 3, y, 7, 1, '#8a929a'); P(wx, x - 8, y - 1, 17, 1, '#2e3238'); P(wx, x - 1, y + 3, 3, 2, '#e8443a'); P(wx, x + 3, y + 1, 1, 1, Math.floor(now / 250) % 2 ? '#5fff7a' : '#2a6a34'); P(wx, x - 4, y + 3, 1, 2, '#2e3238'); P(wx, x + 4, y + 3, 1, 2, '#2e3238');   // body, arms, sphere dispenser, lights, legs
        for (const [d, h] of [[-8, 0], [8, 1]]) { const s = Math.floor(now / 40 + h) % 2; P(wx, x + d, y - 3, 1, 2, '#2e3238'); P(wx, x + d - (s ? 4 : 2), y - 3, s ? 9 : 5, 1, s ? '#c8d0d6' : '#f0f4f6'); }
        say('Drone lights the forest floor', '#ffb040'); break;
      }
      case 'shuttle': {
        // two water bombers take turns skimming the nearest lake
        const L = nearLake(e) || [cx, by]; camT.x = L[0]; camT.y = L[1] - 22;
        for (let i = 0; i < 2; i++) { const q = raw * 1.7 - i * .55 - .12; if (q < 0 || q > 1.1) continue; const u = q * 2 - 1, x = L[0] + u * 130, alt = Math.max(1, (Math.abs(u) - .15) * 74), low = alt < 3; wx.globalAlpha = .22; if (!low) P(wx, x - 10, L[1] + 5, 20, 2, '#000'); wx.globalAlpha = 1; drawPlane(Math.round(x - 13), Math.round(L[1] - 8 - alt), 1, low); if (low && vrnd() < .8) particles.push({ x: x - 10, y: L[1] + 3, vx: -.6, vy: -vrnd() * 1.2, life: 22, max: 22, kind: 'water', s: 1 }); if (low && !e['w' + i]) { e['w' + i] = 1; sfx('splash'); } }
        if (p > .35 && !e.sp) { e.sp = 1; floats.push({ text: 'Scooper shuttle: planes keep cycling', x: L[0], y: L[1] - 46, col: '#8fe0ff', life: 90 }); } break;
      }
      case 'birddog': case 'airboss': {
        // a small spotter plane circles, marks the target, and talks the big aircraft in behind it
        const a = now / 800, x = cx + Math.cos(a) * 40, y = oy - 34 + Math.sin(a) * 11, dir = -Math.sin(a) > 0 ? 1 : -1, boss = k === 'airboss';
        const planes = [[x, y, () => drawSpotter(x - 8, y - 4, dir, !boss)]];
        if (raw > .35) { const q = (raw - .35) / .6, tx0 = cx - 120 + q * 240, ty0 = oy - 12 + Math.sin(q * Math.PI) * 6; planes.push([tx0, ty0 + 20, () => boss ? drawTanker(Math.round(tx0 - 16), Math.round(ty0 - 6), 1) : drawPlane(Math.round(tx0 - 13), Math.round(ty0 - 6), 1)]); if (boss) planes.push([tx0 - 46, ty0 + 10, () => drawHeli(tx0 - 44, ty0 - 18, 1, now)]); }
        wx.globalAlpha = .22; P(wx, x - 6, by + 2 + Math.sin(a) * 9, 12, 2, '#000'); wx.globalAlpha = 1;
        const s = Math.floor(now / 200) % 4; for (const [qx, qy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const d = 12 + s; P(wx, cx + qx * d - (qx > 0 ? 3 : 0), by - 8 + qy * (d * .6), 4, 1, '#8fe0ff'); P(wx, cx + qx * d, by - 8 + qy * (d * .6) - (qy > 0 ? 2 : 0), 1, 3, '#8fe0ff'); }   // target brackets
        planes.sort((q, r) => q[1] - r[1]).forEach(q => q[2]()); radioWaves(x + dir * 9, y - 3, now);
        say(k === 'birddog' ? 'Bird dog leads the air tankers in' : 'Air attack officer directs the aircraft', '#8fe0ff'); break;
      }
      case 'sat': {
        // a satellite crosses the sky; its scan beam sweeps the ground and hotspots light up
        const sx = Math.round(ox - 60 + p * (TW + 120)), sy = oy - 66;
        for (let y = sy + 6; y < by + 6; y++) { const q = (y - sy - 6) / (by - sy), w = Math.round(2 + q * 20); wx.globalAlpha = .3 - q * .12; P(wx, sx - w, y, w * 2 + 1, 1, '#ff9a5a'); wx.globalAlpha = .7 - q * .35; P(wx, sx - w, y, 1, 1, '#ffe0b0'); P(wx, sx + w, y, 1, 1, '#ffe0b0'); } wx.globalAlpha = 1;
        const line = (now / 9) % 22 - 11; wx.globalAlpha = .7; P(wx, sx - 20, by - 5 + line, 40, 1, '#ffe0b0'); wx.globalAlpha = 1;
        for (const d of [-1, 1]) { P(wx, sx + (d < 0 ? -17 : 6), sy - 3, 12, 7, '#1f3f7a'); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) P(wx, sx + (d < 0 ? -17 : 6) + i * 3, sy - 3 + j * 4, 2, 3, (i + j + Math.floor(p * 12)) % 5 ? '#4a80cc' : '#a8d0f8'); P(wx, sx + (d < 0 ? -5 : 4), sy, 2, 1, '#a8acb0'); }   // solar panels
        P(wx, sx - 3, sy - 4, 7, 9, '#d8dade'); P(wx, sx - 3, sy - 4, 7, 1, '#ffffff'); P(wx, sx + 2, sy - 4, 2, 9, '#a0a4aa'); P(wx, sx - 2, sy - 2, 4, 4, '#e8b83a'); P(wx, sx - 2, sy - 2, 4, 1, '#ffe08a'); P(wx, sx - 1, sy + 5, 3, 2, '#5a6068'); if (Math.floor(now / 400) % 2) P(wx, sx + 3, sy - 6, 1, 2, '#ff5a4a');
        if (!e.hs) { e.hs = []; for (const t of S.grid) if (t.fire > 0 && Math.abs(t.x - e.x) <= 3 && Math.abs(t.y - e.y) <= 2) e.hs.push([tcx(t.x, t.y), tcy(t.y)]); if (!e.hs.length) e.hs.push([cx, by - 6]); }
        for (const [hx, hy] of e.hs) if (sx > hx - 18) { const s = Math.floor(now / 250) % 2, d = 9 + s; for (const [qx, qy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { P(wx, hx + qx * d - (qx > 0 ? 3 : 0), hy + qy * (d - 2), 4, 1, '#ff6a4a'); P(wx, hx + qx * d, hy + qy * (d - 2) - (qy > 0 ? 3 : 0), 1, 4, '#ff6a4a'); } P(wx, hx - 1, hy - 1, 3, 3, s ? '#ff2a1a' : '#ffd23f'); }
        say('Satellite spots the hotspots', '#ff8a6a'); break;
      }
      case 'aid': case 'volunteer': {
        // a truck drives in with firefighters from elsewhere (mutual aid) or local volunteers in red
        const y = stage(e) + 2, q = Math.min(1, p / .5), ez = 1 - (1 - q) ** 2, x = Math.round(cx - 92 + ez * 54), n = k === 'aid' ? 4 : 3, a = Math.min(1, raw / .1);
        wx.globalAlpha = a; drawTruck(x, y, k, now, q < 1); wx.globalAlpha = 1;
        if (q >= 1) for (const j of byDepth(n, j => j % 2)) { const w = clamp((p - .5 - j * .07) / .28, 0, 1); if (!w) continue; const px = x + 30 + w * (6 + (n - j) * 9), py = y - 4 + (j % 2) * 5; if (w < 1) walker(px, py, k === 'aid' ? FF : VOLUNTEER, now, false, j); else { fig('stand', px, py, k === 'aid' ? FF : VOLUNTEER); if (j % 2) { P(wx, px + 5, py - 13, 1, 12, '#8a5a2e'); P(wx, px + 4, py - 14, 3, 2, '#c8ccd0'); } } }
        say(k === 'aid' ? 'Mutual aid crews arrive from other regions' : 'Volunteer firefighters turn out', '#ffd23f'); break;
      }
      case 'brief': {
        // emergency money comes in: coins drop into stacks while a ranger signs the papers
        const y = stage(e); fig('stand', cx - 20, y, RANGER); P(wx, cx - 16, y - 9, 5, 6, '#8a5a36'); P(wx, cx - 15, y - 9, 4, 5, '#f4ecd8'); lineAt(cx - 14, y - 7, cx - 14 + (Math.floor(now / 150) % 3), y - 7, '#3a5a8a');
        P(wx, cx - 6, y - 6, 36, 2, '#a8734a'); P(wx, cx - 6, y - 4, 36, 1, '#6a4426'); P(wx, cx - 4, y - 3, 2, 4, '#6a4426'); P(wx, cx + 26, y - 3, 2, 4, '#5a3a22');
        const n = Math.min(1, p / .75) * 15; for (let i = 0; i < 15; i++) { const st = i % 3, lv = Math.floor(i / 3), lx = cx - 2 + st * 10, ly = y - 8 - lv * 2, d = n - i; if (d <= 0) continue; const fy = d < 1 ? ly - (1 - d) * 26 : ly; P(wx, lx, fy, 8, 2, '#f2c230'); P(wx, lx, fy, 8, 1, '#ffe88a'); P(wx, lx + 7, fy, 1, 2, '#b88a1a'); P(wx, lx + 1, fy + 1, 6, 1, '#d8a424'); }
        sparkle(cx + 2 + (Math.floor(now / 770) % 3) * 10, y - 18, now); say('Emergency funding approved', '#ffd23f'); break;
      }
      case 'fuelmap': {
        // a ranger lays out a survey plot with a tape and stakes, and each square of the plot gets its fuel colour
        const y = stage(e), q = Math.min(1, p / .8), x0 = cx - 32, cols = ['#3fae4a', '#a8c83a', '#f2c230', '#f08a24', '#e0322a', '#a8c83a', '#f2c230', '#3fae4a'];
        for (let i = 0; i < 8; i++) if (q * 9 > i + 1) { const px = x0 + 1 + (i % 4) * 14, py = y - 13 + Math.floor(i / 4) * 8; wx.globalAlpha = .6; P(wx, px, py, 13, 7, cols[i]); wx.globalAlpha = 1; for (let g = 0; g < 1 + i % 4; g++) { P(wx, px + 2 + g * 3, py + 2, 1, 4, '#5a3e28'); P(wx, px + 1 + g * 3, py + 3, 3, 1, '#7a5636'); } }
        P(wx, x0, y - 14, Math.round(57 * q), 1, '#ffe04a'); P(wx, x0, y + 3, Math.round(57 * q), 1, '#ffe04a'); for (let i = 0; i < 57 * q; i += 5) { P(wx, x0 + i, y - 14, 1, 1, '#2a2a2a'); P(wx, x0 + i, y + 3, 1, 1, '#2a2a2a'); }
        for (let i = 0; i < 5; i++) if (q > i / 4.2) for (const yy of [y - 14, y + 3]) { P(wx, x0 + i * 14, yy - 5, 1, 7, '#8a5a2e'); P(wx, x0 + 1 + i * 14, yy - 5, 3, 2, '#ff5a8a'); }
        const rx = x0 + 6 + 57 * q; if (q < 1) walker(rx, y + 2, RANGER, now, false, 0, 180); else fig('stand', rx, y + 2, RANGER, true); P(wx, rx + 4, y - 7, 5, 6, '#8a5a36'); P(wx, rx + 5, y - 6, 4, 5, '#f4ecd8');
        say('Fuel survey plot measured', '#e8c070'); break;
      }
      case 'dispatch': {
        // a dispatcher at the radio desk: dots on the map screen move as orders go out
        const y = stage(e); P(wx, cx - 26, y - 27, 34, 20, '#3a4048'); P(wx, cx - 26, y - 27, 34, 1, '#7a828a'); P(wx, cx - 24, y - 25, 30, 16, '#12301f');
        for (let i = 0; i < 30; i += 6) P(wx, cx - 24 + i, y - 25, 1, 16, '#1c4a30'); for (let i = 0; i < 16; i += 5) P(wx, cx - 24, y - 25 + i, 30, 1, '#1c4a30');
        for (let i = 0; i < 4; i++) { const q = clamp(p * 1.6 - i * .18, 0, 1), sx = cx - 22 + (i * 7) % 26, sy = y - 23 + (i * 5) % 12, dx = cx - 8 + (i * 9) % 13, dy = y - 21 + (i * 7) % 9, px = sx + (dx - sx) * q, py = sy + (dy - sy) * q; for (let t = 0; t < q; t += .14) P(wx, sx + (dx - sx) * t, sy + (dy - sy) * t, 1, 1, '#3fae6a'); P(wx, px, py, 2, 2, ['#ffd23f', '#5fff9a', '#8fe0ff', '#ff8a5a'][i]); }
        P(wx, cx - 28, y - 7, 48, 2, '#a8734a'); P(wx, cx - 28, y - 5, 48, 5, '#7a5232'); P(wx, cx - 28, y - 7, 48, 1, '#d0a070');
        P(wx, cx + 10, y - 12, 9, 5, '#4a5058'); P(wx, cx + 10, y - 12, 9, 1, '#8a929a'); for (let i = 0; i < 3; i++) P(wx, cx + 11 + i * 3, y - 10, 2, 2, Math.floor(now / 180 + i) % 3 ? '#ff5a3a' : '#5fff7a'); P(wx, cx + 18, y - 19, 1, 7, '#c8ccd0');
        fig('stand', cx + 28, y, FOLK[1], true); P(wx, cx + 25, y - 13, 6, 1, '#2a2a2a'); P(wx, cx + 24, y - 12, 1, 3, '#2a2a2a'); P(wx, cx + 25, y - 9, 2, 1, '#2a2a2a'); radioWaves(cx + 19, y - 19, now);
        say('Dispatch reassigns everyone', '#8fe0ff'); break;
      }
      case 'shelter': {
        // a community hall turns into a clean-air shelter: smoke hangs outside, the filter fan hums, people walk in
        const y = stage(e), hx = cx - 6; for (let i = 0; i < 5; i++) { const s = ART.puff(6, 0); wx.globalAlpha = .3 * inOut; wx.drawImage(s, Math.round(cx - 56 + ((i * 25 + now / 90) % 112)), Math.round(y - 26 + Math.sin(i * 2 + now / 900) * 4)); } wx.globalAlpha = 1;
        shadowAt(hx + 18, y, 38); P(wx, hx, y - 19, 36, 19, '#c8a878'); for (let i = 2; i < 19; i += 3) P(wx, hx, y - 19 + i, 36, 1, '#b0905e'); P(wx, hx, y - 19, 1, 19, '#e4c898'); P(wx, hx + 35, y - 19, 1, 19, '#8a6c44');
        for (let i = 0; i < 6; i++) P(wx, hx - 3 + i, y - 20 - i, 42 - i * 2, 1, i > 4 ? '#7aa8c8' : '#4a7a9c'); P(wx, hx - 3, y - 19, 42, 1, '#2f5470');
        P(wx, hx + 5, y - 11, 8, 11, '#ffe9b0'); P(wx, hx + 5, y - 11, 8, 1, '#6a4426'); P(wx, hx + 4, y - 11, 1, 11, '#6a4426'); P(wx, hx + 13, y - 11, 1, 11, '#6a4426'); glowAt(hx + 9, y - 3, 10, 8, '#ffe08a', .35);   // open door, warm light
        P(wx, hx + 23, y - 15, 10, 10, '#e8ecee'); P(wx, hx + 23, y - 15, 10, 1, '#ffffff'); P(wx, hx + 32, y - 15, 1, 10, '#a8b0b4'); const a = now / 90; for (let i = 0; i < 3; i++) { const b = a + i * 2.09; lineAt(hx + 28, y - 10, hx + 28 + Math.cos(b) * 3.4, y - 10 + Math.sin(b) * 3.4, '#5a7a8c'); } P(wx, hx + 28, y - 10, 1, 1, '#2a3a44'); for (let i = 0; i < 3; i++) { const q = ((now / 700 + i / 3) % 1); wx.globalAlpha = 1 - q; P(wx, hx + 36 + q * 12, y - 13 + i * 3, 3, 1, '#c4ecff'); } wx.globalAlpha = 1;
        for (let j = 0; j < 4; j++) { const q = clamp((p - j * .16) / .42, 0, 1); if (q <= 0 || q >= 1) continue; wx.globalAlpha = Math.min(1, (1 - q) * 6, q * 6); walker(cx - 50 + q * (hx + 9 - cx + 50), y + 1, FOLK[j], now, false, j); wx.globalAlpha = 1; }
        say('Clean-air shelter open', '#8fe0ff'); break;
      }
      case 'camp': {
        // a fire camp springs up: tents, a flag, a cook stove and a crew sitting down to eat
        const y = stage(e); for (const i of [0, 2, 1, 3]) { const g = clamp((p - i * .1) / .22, 0, 1); if (!g) continue; const tent = ART.tent(), h = Math.max(1, Math.round(tent.height * (g < .8 ? g * 1.35 : 1.4 - g * .4))), tx0 = cx - 42 + i * 20 + (i % 2) * 2, ty = y - 6 + (i % 2) * 5; shadowAt(tx0 + 11, ty, 20); wx.drawImage(tent, 0, 0, tent.width, tent.height, Math.round(tx0), Math.round(ty - h), tent.width, h); }
        const fg = clamp(p / .3, 0, 1), fh = Math.round(24 * fg); P(wx, cx + 42, y - fh, 1, fh, '#c8ccd0'); for (let i = 0; i < 9; i++) P(wx, cx + 43 + i, y - fh + 1 + Math.round(Math.sin(now / 130 - i * .7) * (i / 7)), 1, 5, i < 3 || i > 5 ? '#d8443a' : '#f4f4ee');
        if (p > .4) { const sx = cx + 6; P(wx, sx - 4, y + 3, 9, 2, '#5a4a3e'); flameAt(sx, y + 3, 6, now, 1); glowAt(sx, y, 12, 8, '#ff8a2a', .4); P(wx, sx - 3, y - 6, 7, 4, '#6a7078'); P(wx, sx - 3, y - 6, 7, 1, '#a8b0b8'); if (vrnd() < .15) particles.push({ x: sx, y: y - 7, vx: .05, vy: -.35, life: 44, max: 44, kind: 'smoke', s: 1.5, c: 1 }); fig('stand', sx - 13, y + 5, FF); fig('stand', sx + 13, y + 6, FF, true); }
        say('Fire camp set up', '#ffd23f'); break;
      }
      case 'night': {
        // dusk falls over the map, stars and a crescent moon come out, headlamps go on and the crew moves out
        const d = Math.min(1, raw / .22, (1 - raw) / .1); wx.globalAlpha = .62 * d; P(wx, 0, 0, WORLD_W, WORLD_H, '#0a1030'); wx.globalAlpha = 1;
        const mx = cx + 48, my = by - 66; wx.globalAlpha = d; for (let i = 0; i < 26; i++) { const sx = cx - 90 + (i * 47) % 180, sy = by - 92 + (i * 29) % 46; if (Math.hypot(sx - mx, sy - my) > 13) P(wx, sx, sy, 1, 1, Math.floor(now / 400 + i) % 5 ? '#c8d4f8' : '#ffffff'); }
        glowAt(mx, my, 20, 20, '#f4f0d0', .25 * d); wx.globalAlpha = d; for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (x * x + y * y <= 52 && (x - 3.5) ** 2 + (y + 1.5) ** 2 > 38) P(wx, mx + x, my + y, 1, 1, x + y < -4 ? '#fffbe4' : '#e4dcb0'); wx.globalAlpha = 1;
        const y = by + 8; for (const j of [0, 2, 1, 3]) { const x = Math.round(cx - 52 + p * 62 + j * 13), yy = y + (j % 2) * 3; walker(x, yy, FF, now, false, j, 150); lineAt(x - 3, yy - 11, x + 3, yy - 7, '#8a5a2e'); for (let i = 1; i < 16; i++) { const w = 1 + i * .36; for (let v = -w; v <= w; v++) if ((i + Math.round(v)) % 2) { wx.globalAlpha = .6 * (1 - i / 17) * d; P(wx, x + 3 + i, yy - 10 + i * .32 + v, 1, 1, '#fff2b0'); } } wx.globalAlpha = 1; P(wx, x + 2, yy - 11, 2, 1, '#ffffff'); }
        say('Night shift: moving out!', '#fff2b0'); break;
      }
      case 'coord': {
        // crew, helicopter and engine hit each fire at the same moment: arrows close in, then steam
        for (let i = 0; i < area.length; i++) { const [ax, ay] = area[i], q = clamp((p - i * .08) / .5, 0, 1), d = (1 - q) * 30 + 7 + Math.sin(now / 160) * 1.2, mx = ax + TW / 2, my = ay + TH / 2;
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const hx = mx + dx * d, hy = my + dy * d * .8, c = q > .95 ? '#ffffff' : '#8fd3ff'; for (let s = 0; s < 4; s++) { if (dx) P(wx, hx + dx * s, hy - s, 1, s * 2 + 1, s === 0 ? '#ffffff' : c); else P(wx, hx - s, hy + dy * s, s * 2 + 1, 1, s === 0 ? '#ffffff' : c); } if (dx) P(wx, hx + (dx > 0 ? 4 : -10), hy - 1, 7, 3, '#4a90d0'); else P(wx, hx - 1, hy + (dy > 0 ? 4 : -10), 3, 7, '#4a90d0'); }
          if (q > .8 && vrnd() < .5) mist(mx, my + 6, 26, 1); }
        if (p > .5 && !e.cf && area.length) { e.cf = 1; flash = Math.max(flash, 1); }
        const hx = cx - 70 + (1 - (1 - Math.min(1, p / .58)) ** 2) * 70; drawHeli(hx, oy - 34, 1, now); lineAt(hx, oy - 25, hx, oy - 14, '#3a3a3a'); drawHeliBucket(hx, oy - 12, 1 - p, p > .6); if (p > .6 && p < .95) curtain(hx, oy - 5, by - 2, 1, WATERC, now, 10);
        mirrored(cx, e.dir, () => { for (let j = 0; j < 2; j++) { const x = ox - 34 + Math.min(1, p * 1.6) * 28 - j * 9; if (p < .62) walker(x, by + 2 + j * 2, FF, now, false, j); else digger(x, by + 2 + j * 2, FF, now, j); } });
        e.after = () => oldFires(e, now, clamp((p - .55) / .3, 0, 1));
        say(area.length ? 'All together: now!' : 'Nothing to attack yet', '#8fd3ff'); break;
      }
      case 'monitor': {
        // a ranger keeps a safe distance on a rock, looks through binoculars and writes it down
        const x = ox - 14, y = by + 1; shadowAt(x, y, 16); P(wx, x - 8, y - 4, 16, 5, '#7c7c76'); P(wx, x - 6, y - 6, 12, 2, '#9a9a92'); P(wx, x - 6, y - 6, 7, 1, '#b8b8ae'); P(wx, x + 4, y - 4, 4, 5, '#5c5c58');
        fig('stand', x, y - 5, RANGER); const look = Math.floor(now / 900) % 3; if (look) { P(wx, x + 2, y - 15, 4, 2, '#2a2a2a'); P(wx, x + 6, y - 15, 1, 2, '#8cc4e0'); P(wx, x + 1, y - 13, 2, 3, '#5a9a5e'); } else { P(wx, x + 3, y - 12, 5, 6, '#8a5a36'); P(wx, x + 4, y - 11, 4, 5, '#f4ecd8'); lineAt(x + 5, y - 9, x + 5 + Math.floor(now / 120) % 3, y - 9, '#3a5a8a'); }
        if (look) for (let d = 4; d < 30 * Math.min(1, p * 2); d++) if (d % 3) { wx.globalAlpha = .8 - d / 50; P(wx, x + 6 + d, y - 14 + d * .22 - d * .07, 1, 1, '#ffe88a'); P(wx, x + 6 + d, y - 14 + d * .22 + d * .1, 1, 1, '#ffe88a'); } wx.globalAlpha = 1;
        const s = Math.floor(now / 300) % 2; for (const [qx, qy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { P(wx, cx + qx * (17 + s) - (qx > 0 ? 4 : 0), by - 10 + qy * (11 + s), 5, 1, '#ffd23f'); P(wx, cx + qx * (17 + s), by - 10 + qy * (11 + s) - (qy > 0 ? 3 : 0), 1, 4, '#ffd23f'); }
        say('Watching this one burn', '#ffd23f'); break;
      }
      case 'workday': {
        // neighbours rake needles, carry brush and load it on a trailer
        const spots = (area.length ? area : [[ox, oy]]); spots.forEach(([ax, ay], n) => { const y = ay + TH + 4; for (const j of [0, 2, 1]) { const o = FOLK[(j + n) % 4];
          if (j === 1) { const q = (now / 2600 + n * .3) % 1, back = q > .5, x = ax + 4 + (back ? 2 - q * 2 : q * 2) * 30; walker(x, y + 3, o, now, back, 1); if (!back) { P(wx, x + 1, y - 7, 8, 3, '#7a5636'); P(wx, x, y - 9, 6, 2, '#5a8a3a'); P(wx, x + 5, y - 8, 5, 1, '#8ab45a'); } }
          else { const d = j ? -1 : 1, x = ax + 6 + j * 13 + Math.sin(now / 480 + j) * 2, s = Math.floor(now / 210 + j) % 2; fig('dig', x, y - 1, o, !!j); lineAt(x + 3 * d, y - 7, x + (7 + s * 2) * d, y - 2, '#8a5a2e'); P(wx, x + (7 + s * 2) * d - 2, y - 2, 5, 1, '#c8a060'); if (s && vrnd() < .15) particles.push({ x: x + 8 * d, y: y - 3, vx: .5 * d, vy: -.7, life: 18, max: 18, kind: 'spark', c: '#a88a4a' }); } }
          P(wx, ax + 34, y - 5, 14, 5, '#a8734a'); P(wx, ax + 34, y - 5, 14, 1, '#d0a070'); P(wx, ax + 38, y - 1, 4, 3, '#2a2626'); P(wx, ax + 39, y, 1, 1, '#8a8a84'); const h = Math.round(2 + p * 5); for (let i = 0; i < h; i++) P(wx, ax + 35 + (i % 3), y - 6 - i, 12 - i, 1, i % 2 ? '#5a8a3a' : '#7a5636'); });
        say(area.length ? 'Many hands clear the brush' : 'No community is ready yet', '#8fd06a'); break;
      }
      case 'foam': {
        // a test drop: the plane flies over and lays a white curtain that settles as a blanket of foam
        const y = by - 50, x = cx - 100 + p * 200, st = by + 6;
        for (let j = -8; j <= 8; j++) for (let i = -46; i <= 46; i++) { if (cx + i > x - 14) break; const d = (i / 46) ** 2 + (j / 8) ** 2 + (nz(1, cx + i, st + j) - .5) * .8 + Math.max(0, nz(1, i * 2 + 300, j * 3 + 140) - .52) * 2.6, age = Math.min(1, (x - 14 - cx - i) / 26), b = BAYER[(j & 3) * 4 + (i & 3)] / 16; if (d > .85 * age + b * .15) continue; P(wx, cx + i, st + j, 1, 1, d > .7 * age ? '#a8bcc8' : nz(0, i * 2 + 99, j * 3 + 60) > .62 ? '#ffffff' : (i * 7 + j * 5 + Math.floor(now / 260)) % 23 === 0 ? '#9ed6f8' : '#dfeaf0'); }
        if (x > cx - 44 && x < cx + 56) for (let i = 0; i < 3; i++) curtain(x - 6 - i * 7, y + 11, st - i, 1, FOAMC, now + i * 200, 16); if (p > .25 && p < .9 && vrnd() < .5) mist(x - 20, st, 30, 1);
        wx.globalAlpha = .2; P(wx, x - 12, st + 5, 24, 2, '#000'); wx.globalAlpha = 1; drawPlane(Math.round(x - 13), y, 1, false);
        say('Foam loaded', '#d8f0ff'); break;
      }
      case 'burnboss': {
        // the burn boss ticks the plan off point by point beside a small test fire
        const y = stage(e), [bx, bt] = board(cx - 12, y, 25, 24), n = Math.min(1, p / .7) * 5;
        for (let i = 0; i < 5; i++) { P(wx, bx, bt + 1 + i * 4, 3, 3, '#b8a884'); P(wx, bx + 1, bt + 2 + i * 4, 1, 1, '#f0e6cc'); P(wx, bx + 6, bt + 2 + i * 4, 12 - (i * 3) % 5, 1, '#7a6a52'); if (n > i + .5) { P(wx, bx, bt + 2 + i * 4, 1, 1, '#2f9a3a'); P(wx, bx + 1, bt + 3 + i * 4, 1, 1, '#2f9a3a'); P(wx, bx + 2, bt + 1 + i * 4, 1, 2, '#2f9a3a'); P(wx, bx + 3, bt + i * 4, 1, 1, '#2f9a3a'); } }
        fig('stand', cx - 20, y, { ...FF, hat: ['#e8443a', '#a82a22'] }); lineAt(cx - 17, y - 7, cx - 12, y - 10 - Math.min(4, n) * 2, '#c89a22');
        for (let i = 0; i < 20; i++) P(wx, cx + 20 + i, y + 1 - (i % 3 === 0 ? 1 : 0), 1, 2, '#2b2724'); glowAt(cx + 30, y - 2, 15, 9, '#ff7a1a', .5); for (let i = 0; i < 5; i++) flameAt(cx + 22 + i * 4, y + 1, 4 + (i % 3) * 2, now, i); if (vrnd() < .15) particles.push({ x: cx + 30, y: y - 8, vx: .1, vy: -.4, life: 50, max: 50, kind: 'smoke', s: 2, c: 1 });
        fig('stand', cx + 46, y + 2, FF, true); say('Burn plan approved', '#ffb040'); break;
      }
      case 'mosaic': case 'model': case 'ics': case 'eplan': {
        // planning cards: people around a board, with the plan being drawn on it
        const y = stage(e), [bx, bt] = board(cx - 21, y, 42, 24), g = Math.min(1, p / .7);
        if (k === 'mosaic') { const cols = [['#2f6b30', '#1f4e24'], ['#8fd06a', '#6aac4a'], ['#c89a4a', '#a87a34'], ['#4a4440', '#2b2724']]; for (let i = 0; i < Math.floor(g * 24.9); i++) { const c = cols[(i * 7 + Math.floor(i / 6) * 3) % 4], px = bx + 1 + (i % 6) * 6, py = bt + 1 + Math.floor(i / 6) * 5; P(wx, px, py, 5, 4, c[0]); P(wx, px + 1, py + 2, 2, 1, c[1]); P(wx, px + 3, py + 1, 1, 1, c[1]); } }
        if (k === 'model') { P(wx, bx + 1, bt, 1, 19, '#4a4a4a'); P(wx, bx + 1, bt + 19, 36, 1, '#4a4a4a'); for (let i = 0; i < 4; i++) P(wx, bx + 2, bt + 3 + i * 4, 35, 1, '#dccfae'); const f = i => bt + 14 - Math.sin(i / 5) * 3 - i * .22; for (let i = 0; i < Math.floor(g * 34); i++) { const u = Math.max(0, i - 18) * .28; if (i > 18) P(wx, bx + 3 + i, f(i) - u, 1, u * 2 + 2, '#f4b8a0'); P(wx, bx + 3 + i, f(i), 1, 2, i > 18 ? '#e8744a' : '#d8322a'); } if (g >= 1 && Math.floor(now / 300) % 2) P(wx, bx + 36, f(34) - 1, 2, 3, '#d8322a'); }
        if (k === 'ics') { const box = (x, yy, c, on) => { if (!on) return; P(wx, bx + x, bt + yy, 8, 5, c[0]); P(wx, bx + x, bt + yy, 8, 1, c[1]); P(wx, bx + x + 3, bt + yy + 2, 2, 1, '#ffffff'); }; if (g > .3) { P(wx, bx + 19, bt + 6, 1, 4, '#4a4a4a'); P(wx, bx + 5, bt + 10, 29, 1, '#4a4a4a'); } for (let i = 0; i < 4; i++) if (g > .4 + i * .12) P(wx, bx + 5 + i * 9.6, bt + 10, 1, 3, '#4a4a4a'); box(15, 1, ['#d8443a', '#f08070'], g > .05); [['#3b7fc4', '#7ab0e8'], ['#f2c230', '#ffe88a'], ['#3fae4a', '#7ad484'], ['#e88a34', '#ffb870']].forEach((c, i) => box(1 + i * 9.6, 13, c, g > .5 + i * .12)); }
        if (k === 'eplan') { P(wx, bx + 1, bt + 1, 36, 18, '#dce8c8'); P(wx, bx + 26, bt + 1, 11, 7, '#a8d0e8'); for (let i = 0; i < 3; i++) { P(wx, bx + 4 + i * 5, bt + 13, 4, 3, '#a8734a'); P(wx, bx + 4 + i * 5, bt + 12, 4, 1, '#c0402e'); } const path = i => [bx + 18 + i * .8, bt + 14 - (i > 8 ? Math.min(5, (i - 8) * .5) : 0)]; for (let i = 0; i < Math.floor(g * 20); i++) if (i % 3 < 2) { const [px, py] = path(i); P(wx, px, py, 1, 2, '#2f9a3a'); } if (g > .9) { P(wx, bx + 33, bt + 9, 4, 4, '#2f9a3a'); P(wx, bx + 34, bt + 10, 2, 2, '#ffffff'); } flameAt(bx + 7, bt + 9, 6, now, 0); }
        fig('stand', cx - 27, y + 1, RANGER); lineAt(cx - 24, y - 6, cx - 18, y - 12 - Math.sin(now / 300) * 2, '#8a5a2e'); const nod = Math.floor(now / 400) % 4 === 0 ? 1 : 0; fig('back', cx + 27, y + 1 + nod, FOLK[1]); fig('back', cx + 35, y + 4, k === 'ics' ? VOLUNTEER : FOLK[2]);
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
  // Cards that change the land: the old land stays visible until the work reaches it. Each entry gives, for progress p (0..1),
  // the x position (in pixels from the left of tile i) up to which the new land shows, or null for a slow cross-fade.
  const pace = raw => clamp((raw - .12) / .7, 0, 1);
  const WIPE = {
    rx: (p, i) => clamp(Math.min(1, p / .9) * 1.25 - i * .06, 0, 1) * (TW + 18) - 8, burnout: (p, i) => WIPE.rx(p, i),
    brk: (p, i) => -4 + clamp(p * 1.15 - i * .05, 0, 1) * (TW + 8), aspen: p => p / .85 * (TW + 6) - 3,
    retard: (p, i, e) => tankerX(e, p * .7 + .12) - 14 - tileX(...e.area[i]), drone: () => null, peat: () => null
  };
  function drawOld(now) {
    for (const e of [cur, ...queue]) {
      if (!e || !e.old || e.old.width !== WORLD_W || e.old.height !== WORLD_H) continue;
      const p = e === cur ? pace((now - e.t0) / e.dur) : 0, up = 34;
      (e.area && e.area.length ? e.area : [[e.x, e.y]]).forEach(([ax, ay], i) => {
        const w = e === cur ? WIPE[e.k](p, i, e) : -9, x0 = Math.max(0, tileX(ax, ay) - 8), x1 = Math.min(WORLD_W, tileX(ax, ay) + TW + 8), y0 = tileY(ay) - up, h = Math.min(WORLD_H - y0, TH + up + 6);
        if (w === null) { wx.globalAlpha = 1 - p; wx.drawImage(e.old, x0, y0, x1 - x0, h, x0, y0, x1 - x0, h); wx.globalAlpha = 1; return; }
        const from = Math.max(x0, Math.round(tileX(ax, ay) + w)); if (from < x1) wx.drawImage(e.old, from, y0, x1 - from, h, from, y0, x1 - from, h);
      });
    }
  }
  // the edge of the protection zone: a pale dashed line between the communities' surroundings and remote forest
  function drawZone() {
    if (S.practice || S.filming || S.winter) return;
    const near = t => !remote(t);
    wx.globalAlpha = .12; rim(near, '#0a1410', null, 3); wx.globalAlpha = .95; rim(near, '#dff4ff', [4, 2]); wx.globalAlpha = 1;
  }
  let buildSite = '';
  let fadeC = null, fadeX, fadeT = -1e9;
  let ui = {}, lastT = 0, fcVer = -1, fcCache = [], homeCache = [], labels = [];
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
    const site = cur && cur.type === 'cardplay' && cur.k === 'look' && (now - cur.t0) / cur.dur < .35 ? cur.x + ',' + cur.y : '';   // while a lookout is being built, the finished tower is not on the map yet
    if (site !== buildSite) { buildSite = site; terrainVer = -1; }
    { const e = turning(); if (e && !e.taken) takeOld(e); }
    if (terrainVer !== S.ver || terrainKey !== seasonKey()) {
      const e = [cur, ...queue].find(q => q && q.type === 'cardplay' && WIPE[q.k] && !q.old);   // keep a picture of the land as it was, so the work can be seen happening
      if (e && terrainVer >= 0 && terrainKey === seasonKey()) { const [c, x] = mk(WORLD_W, WORLD_H); x.drawImage(terrain, 0, 0); e.old = c; }
      if (terrainVer >= 0 && (S.filming === 2 || terrainKey && terrainKey !== seasonKey() && !(turning() && turning().snap))) takePicture(now, S.filming === 2 ? 620 : 2200);
      drawTerrain();
    }
    drawBackdrop(now);
    wx.drawImage(terrain, 0, 0);
    drawGlade(now);
    drawOld(now);
    drawWater(now);
    drawTurning(now);
    drawWinter(now);
    drawZone();
    labels = []; if (!S.winter) for (const m of S.markers) drawMarker(m, now);
    // fires, crews, rangers, masts and animals, from the back of the map to the front
    const acts = [], act = (by, draw) => acts.push({ by, draw });
    for (const t of S.grid) {
      if (t.fire > 0 && !veil.has(t.x + ',' + t.y)) act(tileY(t.y) + TH - 5, () => drawFire(t, now));
      if (t.patrol && !S.winter && !(cur && cur.type === 'douse' && cur.from && cur.from[0] === t.x && cur.from[1] === t.y) && !(cur && cur.type === 'cardplay' && cur.k === 'patrol' && cur.x === t.x && cur.y === t.y)) {
        // ground patrol: a ranger in green walks a loop around its beat, bucket in hand
        const pr = patrolR(t); wx.globalAlpha = S.filming ? 0 : .6; if (!S.filming) rim(o => cheb(o, t) <= pr, '#7fe08a', [2, 3], 1, true); wx.globalAlpha = 1;
        const [px, py, a] = rangerAt(t, now);
        act(py, () => { drawRanger(px, py, now, Math.sin(a) > 0); if (!S.winter && radioNear(t)) drawWalkie(px + 7, py - 9, now, t.x * 3); cover(px - 12, py - 20, px + 13, py, .6); });
      }
      if (t.crew && !(cur && (cur.type === 'crewact' || cur.type === 'cardplay' || cur.type === 'crewout' || cur.type === 'crewmove') && cur.x === t.x && cur.y === t.y) && !queue.some(q => q.type === 'crewmove' && q.x === t.x && q.y === t.y)) {
        if (S.filming === 2) { filmCrew(t, now, dt, act); continue; }
        act(tileY(t.y) + TH - 2, () => { drawCrew(t, now); if (!S.winter && radioNear(t)) drawWalkie(tcx(t.x, t.y) + 9, tcy(t.y) - 2, now, t.x + t.y); cover(tileX(t.x, t.y) - 2, tileY(t.y) - 2, tileX(t.x, t.y) + TW + 4, tileY(t.y) + TH - 2); });
        if (!S.filming && crewInDanger(t)) {   // LCES warning: crown fire close to a crew
          const c = Math.floor(now / 250) % 2 ? '#ff4040' : '#ffb0b0'; hexLine(t, 0, c); hexLine(t, 1, c);
          P(wx, tileX(t.x, t.y) + TW - 7, tileY(t.y) + 2, 5, 9, '#c02020'); P(wx, tileX(t.x, t.y) + TW - 5, tileY(t.y) + 3, 1, 4, '#ffffff'); P(wx, tileX(t.x, t.y) + TW - 5, tileY(t.y) + 9, 1, 1, '#ffffff');
        }
      }
    }
    for (const t of S.grid) if (t.memorial) act(tileY(t.y) + TH - 4, () => {   // a small stone cairn with a white ribbon where a crew was lost
      const x = tileX(t.x, t.y) + 6, y = tileY(t.y) + TH - 4;
      P(wx, x, y - 2, 7, 2, '#7a7a74'); P(wx, x + 1, y - 4, 5, 2, '#9a9a92'); P(wx, x + 2, y - 6, 3, 2, '#b4b4ac'); P(wx, x + 3, y - 7, 1, 1, '#c8c8c0');
      P(wx, x + 3, y - 12, 1, 6, '#6a4426'); P(wx, x + 4, y - 12, 2, 2, '#f4f4ee');
    });
    {
      const playing = cur && cur.type === 'cardplay' && cur.k === 'radio' ? cur : null;
      for (const r of S.grid) if (r.radioT && !(playing && playing.x === r.x && playing.y === r.y)) act(tileY(r.y) + TH - 4, () => { drawMast(r, now); cover(tcx(r.x, r.y) - 8, tileY(r.y) - 6, tcx(r.x, r.y) + 9, tileY(r.y) + TH - 4); });
    }
    updWild(now, dt); for (const w of wild) act(w.y, () => { drawWild(w, now); if (w.k === 'moose') cover(w.x - 12, w.y - 19, w.x + 12, w.y, .6); });
    acts.sort((a, b) => a.by - b.by).forEach(a => a.draw());
    LIGHT.over(wx, now);
    { const far = { winter: '#33488e', autumn: '#5a4038' }[seasonKey()] || '#24463f'; for (let i = 0; i < 9; i++) { wx.globalAlpha = .62 * (1 - i / 9) ** 1.5; P(wx, 0, BOARD_Y - 3 + i * 3, WORLD_W, 3, far); } wx.globalAlpha = 1; }   // the far edge of the map sinks into the shade of the hills
    for (const t of S.grid) if (t.fire > 0 && !veil.has(t.x + ',' + t.y)) fireOn(t, t.fire, now, 1, true);   // flames give light: no shade or haze lies over them
    drawCrossings(now); drawSmoulders(now); drawPops(now);
    // fire forecast ("intents"): tiles likely to catch when the turn ends
    if (!S.winter && !busy() && !S.filming) {
      if (fcVer !== S.ver) { fcVer = S.ver; fcCache = spreadForecast(); homeCache = homesAtRisk(); }
      for (const { t, p } of fcCache) {
        const ox = tileX(t.x, t.y), oy = tileY(t.y), n = p > .6 ? 3 : p > .4 ? 2 : 1;
        wx.globalAlpha = .16 + .3 * p; hexFill(t, 0, '#ff7a1a'); wx.globalAlpha = .7 + .3 * p; const c = Math.floor(now / 400) % 2 ? '#ff8a2a' : '#ffc070'; hexLine(t, 1, c, [4, 2]); hexLine(t, 2, c, [4, 2]); wx.globalAlpha = 1;
        for (let i = 0; i < n; i++) { const fx0 = ox + 4 + i * 6, fy0 = oy + 4; P(wx, fx0 + 1, fy0, 2, 1, '#ffd23f'); P(wx, fx0, fy0 + 1, 4, 2, '#ff7a1a'); P(wx, fx0 + 1, fy0 + 3, 2, 1, '#c03a10'); }
      }
      for (const { t } of homeCache) {   // homes in danger: a thick red outline that pulses
        const q = (Math.sin(now / 200) + 1) / 2; wx.globalAlpha = .15 + .25 * q; hexFill(t, 0, '#ff1a1a'); wx.globalAlpha = 1;
        for (const n of [0, 1, 2]) hexLine(t, n, q > .5 ? '#ff2a2a' : '#ffb0a0');
      }
      // embers: where a spot fire could land (dotted arc from the fire, glowing embers on the target)
      if (spVer !== S.ver) { spVer = S.ver; spCache = spotForecast(); crCache = crownForecast(); pyCache = pyroOutlook(); cpCache = crewPlan(); }
      for (const { t, p, from } of spCache) {
        const ox = tileX(t.x, t.y), oy = tileY(t.y), x0 = tcx(from.x, from.y), y0 = tcy(from.y) - 6, x1 = tcx(t.x, t.y), y1 = tcy(t.y) - 4;
        wx.globalAlpha = .35 + .4 * Math.min(1, p * 2); wx.strokeStyle = '#ffb040'; wx.setLineDash([2, 3]);
        wx.beginPath(); wx.moveTo(x0, y0); wx.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 18, x1, y1); wx.stroke(); wx.setLineDash([]);
        const on = Math.floor(now / 300 + t.x) % 2;
        P(wx, ox + TW - 12, oy + 3, 2, 2, on ? '#ffd23f' : '#ff7a1a'); P(wx, ox + TW - 8, oy + 6, 2, 2, on ? '#ff7a1a' : '#ffd23f'); P(wx, ox + TW - 11, oy + 8, 1, 1, '#ffe8a0');
        wx.globalAlpha = 1;
      }
      // fire level badge on every burning tile: 1 low intensity (yellow), 2 high intensity (orange), 3 crown fire (red)
      for (const t of S.grid) if (t.fire > 0) { const x = tileX(t.x, t.y) + 2, y = tileY(t.y) + 2, col = ['', '#ffd23f', '#ff8a2a', '#ff3a2a'][t.fire];
        P(wx, x - 1, y - 1, 9, 11, '#0a0a0a'); P(wx, x, y, 7, 9, col); P(wx, x + 1, y + 1, 5, 7, '#1a0e08'); digit(x + 2, y + 2, t.fire, col); }
      // fires about to crown: a small red up-arrow over the flames
      for (const t of crCache) { const x = tcx(t.x, t.y) + 12, y = tileY(t.y) + 2 - (Math.floor(now / 350) % 2); P(wx, x, y, 1, 1, '#ff3a2a'); P(wx, x - 1, y + 1, 3, 1, '#ff3a2a'); P(wx, x - 2, y + 2, 5, 1, '#ff3a2a'); P(wx, x - 1, y + 3, 3, 3, '#ff3a2a'); }
      // pyroCb outlook: 3+ touching crown fires next turn -> thunderstorm. Outline the cluster in violet
      if (pyCache.length >= 2) {
        const pr = pyroReady(pyCache);
        const c = pr ? (Math.floor(now / 300) % 2 ? '#d080ff' : '#ffffff') : '#a070d0';
        for (const t of pyCache) { hexLine(t, 1, c, [4, 2]); if (pr) hexLine(t, 2, c, [4, 2]); }
      }
      // stationed crews: dotted footsteps toward the tile they will march to
      for (const { path } of cpCache) for (let s = 1; s < path.length; s++) {   // one row of footsteps per tile they will walk this turn
        const a = path[s - 1], b = path[s], x0 = tcx(a.x, a.y), y0 = tcy(a.y), x1 = tcx(b.x, b.y), y1 = tcy(b.y);
        for (let i = 1; i <= 4; i++) { const k = i / 5, on = Math.floor(now / 250) % 5 === i; P(wx, Math.round(x0 + (x1 - x0) * k), Math.round(y0 + (y1 - y0) * k), 2, 2, on ? '#ffffff' : '#f2c230'); }
        if (s === path.length - 1) { wx.globalAlpha = .7; hexLine(b, 3, '#f2c230', [2, 2]); wx.globalAlpha = 1; }   // where they will camp
      }
    }
    // the boss opening planned for next season: red pulsing target with the boss's icon
    if (S.bossPlan && !S.boss && !S.winter && !busy()) {
      const pulse = (Math.sin(now / 260) + 1) / 2;
      for (const [x, y] of S.bossPlan.tiles) {
        const ox = tileX(x, y), oy = tileY(y);
        wx.globalAlpha = .25 + .3 * pulse; hexFill({ x, y }, 1, '#c01818'); wx.globalAlpha = 1;
        hexLine({ x, y }, 1, '#ff4a4a'); hexLine({ x, y }, 2, '#ff4a4a');
        const cx = ox + TW / 2, cy = oy + TH / 2;   // skull-like boss glyph
        P(wx, cx - 4, cy - 5, 8, 6, '#f4f4ee'); P(wx, cx - 3, cy + 1, 6, 2, '#f4f4ee'); P(wx, cx - 3, cy - 3, 2, 2, '#1a0a0a'); P(wx, cx + 1, cy - 3, 2, 2, '#1a0a0a'); P(wx, cx - 1, cy + 1, 1, 2, '#1a0a0a'); P(wx, cx + 1, cy + 1, 1, 2, '#1a0a0a');
      }
    }
    if (!S.winter) chatter(now);
    if (window.SFX) SFX.ambient(S.grid.reduce((n, t) => n + (t.fire > 0 ? 1 : 0), 0), now);
    for (const o of S.grid) if (o.radioT && ui.hover && cheb(o, ui.hover) === 0) rim(n => cheb(n, o) <= RADIO_R, '#8fe0ff', [4, 3], 1, true);
    for (const o of S.grid) if (o.tower && ui.hover && cheb(o, ui.hover) === 0) rim(n => cheb(n, o) <= o.tower, '#8fd3ff', [3, 2], 1, true);
    if (settings.fuel) {   // fuel map: green = little fuel (recently burned), red = heavy build-up
      for (const t of S.grid) { if (t.type === 'water') continue; wx.globalAlpha = .6; hexFill(t, 0, t.type === 'town' ? '#5a7aaa' : FUEL_C[Math.min(5, Math.ceil(t.fuel))]); }
      wx.globalAlpha = 1;
    }
    drawSelection(now, ui);
    if (ui.hover && !ui.card) hexLine(ui.hover, 0, '#ffffff');
    stepParticles();
    drawEvent(now);
    if (fly) { const p = (now - fly.t0) / 1300, px = -30 + p * (WORLD_W + 60); drawPlane(Math.round(px), Math.round(fly.y - 4), 1); if (p > 1) fly = null; }
    if (flash > 0) { wx.globalAlpha = Math.min(.42, flash / 9); P(wx, 0, 0, WORLD_W, WORLD_H, '#ffffff'); wx.globalAlpha = 1; flash--; }
    if (fadeC && now - fadeT < fadeD) { const q = (now - fadeT) / fadeD; wx.globalAlpha = 1 - q * q * (3 - 2 * q); wx.drawImage(fadeC, 0, 0); wx.globalAlpha = 1; }   // one season melts into the next: land, light and sky together
    // camera eases toward its target; at rest the scale snaps to whole screen pixels so art pixels stay square
    cam.x += (camT.x - cam.x) * .1; cam.y += (camT.y - cam.y) * .1; cam.z += (camT.z - cam.z) * .1;
    const dpr = TOUCH ? Math.min(2, window.devicePixelRatio || 1) : window.devicePixelRatio || 1, cw = view.clientWidth, chh = view.clientHeight;
    if (view.width !== Math.round(cw * dpr) || view.height !== Math.round(chh * dpr)) { view.width = Math.round(cw * dpr); view.height = Math.round(chh * dpr); }
    // in the full-screen layout panels float over the map: fit the world into the uncovered part (inset),
    // but let players pan it under the panels
    const I = settings.inset || { l: 0, t: 0, r: 0, b: 0 };
    const ew = Math.max(100, view.width - (I.l + I.r) * dpr), eh = Math.max(100, view.height - (I.t + I.b) * dpr);
    const coach = (settings.coach || 0) * dpr, panel = (settings.room || 0) * dpr, room = coach ? 0 : panel;   // phones: the tutorial box and the bottom panel float over the map
    const vh = Math.max(60, eh - coach - (coach ? panel : 0)), CX = I.l * dpr + ew / 2, CY = I.t * dpr + coach + vh / 2;
    const base = Math.min(ew / WORLD_W, eh / WORLD_H);
    let s = base * cam.z;
    if (Math.abs(cam.z - camT.z) < .01 && s >= 2) s = Math.round(s);
    const lim = (v, half, size) => size <= half * 2 ? size / 2 : clamp(v, half, size - half);
    const hw = ew / s / 2, hh = vh / s / 2;
    const cxx = lim(cam.x, hw, WORLD_W), limY = v => clamp(v, WORLD_H <= hh * 2 ? WORLD_H / 2 : hh, (WORLD_H <= hh * 2 ? WORLD_H / 2 : WORLD_H - hh) + Math.max(0, room - Math.max(0, vh - WORLD_H * s) / 2) / s), cyy = limY(cam.y);
    RENDER.scale = s / dpr;
    if (!busy()) { user.x = lim(user.x, hw, WORLD_W); user.y = limY(user.y); }
    let sx = 0, sy = 0; if (shake > 0) { sx = (vrnd() - .5) * shake; sy = (vrnd() - .5) * shake; shake *= .86; if (shake < .5) shake = 0; }
    vx.imageSmoothingEnabled = false;
    vx.setTransform(1, 0, 0, 1, 0, 0); vx.fillStyle = '#060d14'; vx.fillRect(0, 0, view.width, view.height);
    vx.setTransform(s, 0, 0, s, Math.round(CX - cxx * s + sx * s), Math.round(CY - cyy * s + sy * s));
    vx.drawImage(world, 0, 0);
    // the forest goes on beyond the map: mirrored, and sunk in shadow so nobody takes it for ground to play on
    const gapL = CX - cxx * s, gapR = view.width - (gapL + WORLD_W * s);
    if (!settings.sides && (gapL > 1 || gapR > 1)) {   // the map ends in a soft dark edge
      for (const x0 of [0, WORLD_W]) { const d = x0 ? -1 : 1, g = vx.createLinearGradient(x0, 0, x0 + d * TW * .7, 0); g.addColorStop(0, '#060d14'); g.addColorStop(1, '#060d1400'); vx.fillStyle = g; vx.fillRect(x0 ? x0 - TW * .7 : -1, 0, TW * .7 + 1, WORLD_H); }
    } else if (gapL > 1 || gapR > 1) {
      for (const [on, x0] of [[gapL > 1, 0], [gapR > 1, WORLD_W * 2]]) if (on) { vx.save(); vx.translate(x0, 0); vx.scale(-1, 1); vx.drawImage(world, 0, 0); vx.restore(); }
      for (const [on, x0, x1] of [[gapL > 1, 0, -WORLD_W], [gapR > 1, WORLD_W, WORLD_W * 2]]) if (on) {   // a soft edge: dusk falls within a few tiles
        const g = vx.createLinearGradient(x0, 0, x0 + Math.sign(x1 - x0) * TW * 4, 0); g.addColorStop(0, '#04101a88'); g.addColorStop(.35, '#04101ac0'); g.addColorStop(1, '#04101aec');
        vx.fillStyle = g; vx.fillRect(Math.min(x0, x1), 0, WORLD_W, WORLD_H);
      }
    }
    vx.setTransform(1, 0, 0, 1, 0, 0);
    const toScreen = (x, y) => [CX + (x - cxx) * s, CY + (y - cyy) * s];
    RENDER.toWorld = (px, py) => [cxx + (px * dpr - CX) / s, cyy + (py * dpr - CY) / s];
    drawLabels(toScreen, s, dpr);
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
      let fs = (f.big ? 36 : 28) * dpr; vx.font = `${Math.round(fs)}px ${FONT}`; vx.textAlign = 'center'; vx.textBaseline = 'alphabetic';
      { const tw = vx.measureText(f.text).width + 12 * dpr; if (tw > ew) vx.font = `${Math.floor(fs * ew / tw)}px ${FONT}`; }   // long labels shrink to fit a narrow screen
      const hw2 = vx.measureText(f.text).width / 2 + 6 * dpr, fx2 = clamp(fx, I.l * dpr + hw2, view.width - I.r * dpr - hw2);
      vx.lineWidth = 5 * dpr; vx.lineJoin = 'round'; vx.strokeStyle = '#0a0a0a'; vx.strokeText(f.text, fx2, fy); vx.fillStyle = f.col; vx.fillText(f.text, fx2, fy);
      vx.globalAlpha = 1;
    }
    floats = floats.filter(f => f.life > 0);
    scaleBar(s, dpr, I);
    if (settings.fuel || ui.card && fuelCard(ui.card)) {
      const lx = view.width - (250 + I.r) * dpr, ly = view.height - (70 + I.b + (settings.room || 0)) * dpr, FC = ['#3fae4a', '#a8c83a', '#f2c230', '#f08a24', '#e0322a'];
      vx.fillStyle = '#0a120ecc'; vx.fillRect(lx - 8 * dpr, ly - 26 * dpr, 240 * dpr, 52 * dpr);
      FC.forEach((c, i) => { vx.fillStyle = c; vx.fillRect(lx + i * 30 * dpr, ly, 30 * dpr, 12 * dpr); });
      vx.fillStyle = '#f4f4ee'; vx.font = `${Math.round(19 * dpr)}px ${FONT}`; vx.textAlign = 'left'; vx.fillText(T(settings.fuel ? 'Fuel map (V): low → high' : 'Fuel: low → high'), lx, ly - 6 * dpr);
    }
  }
  function setUI(u) { ui = u; }
  function drift(z, x, y) { ensureSize(); user.z = z; if (x != null) { user.x = x; user.y = y; } if (!busy()) { camT.x = user.x; camT.y = user.y; camT.z = z; } }   // like lookAt, but the camera glides there
  function lookAt(x, y, z) { ensureSize(); user.z = z; if (x != null) { user.x = tcx(x, y); user.y = tcy(y); } if (!busy()) { camT.x = cam.x = user.x; camT.y = cam.y = user.y; camT.z = cam.z = user.z; } }
  function zoomBy(f, wxp, wyp, now) {
    const z0 = user.z; user.z = clamp(user.z * f, 1, 4.5); f = user.z / z0;
    if (wxp != null) { user.x = wxp + (user.x - wxp) / f; user.y = wyp + (user.y - wyp) / f; }
    if (!busy()) { camT.x = user.x; camT.y = user.y; camT.z = user.z; if (now) { cam.x = user.x; cam.y = user.y; cam.z = user.z; } }   // now: follow the fingers without easing
  }
  function pan(dx, dy) { user.x -= dx; user.y -= dy; if (!busy()) { camT.x = cam.x = user.x; camT.y = cam.y = user.y; } }
  function tileAtScreen(px, py) {
    if (!RENDER.toWorld) return null;
    return tileAt(...RENDER.toWorld(px, py));
  }
  // a view of js/pov.js covers the map: its clock, animals, events and sounds go on as always, but nothing is painted
  let mute = null;
  function undrawn(now) {
    ensureSize(); const dt = Math.min(50, now - (lastT || now)), e = turning(), was = wx; lastT = now; if (e && !e.taken) takeOld(e);
    if (terrainVer !== S.ver || terrainKey !== seasonKey()) drawTerrain();
    updWild(now, dt); if (window.SFX) SFX.ambient(S.grid.reduce((n, t) => n + (t.fire > 0 ? 1 : 0), 0), now);
    wx = mute || (mute = mk(1, 1)[1]); try { drawEvent(now); } finally { wx = was; } particles.length = floats.length = 0; flash = shake = 0;
  }
  function invalidate() { terrainVer = -1; }
  return { frame, play, busy, skip, canSkip, toggleFast, setUI, zoomBy, lookAt, drift, get rush() { return rush(); }, clearHands() { hands = new Map(); floats = []; }, scale: 1, pan, tileAtScreen, settings, invalidate, keys, toWorld: null, cam, user, floats: f => floats.push(f), poke, who, say, get animOpen() { return animOpen(); }, get cur() { return cur; }, get wild() { return wild; },
    pov: { tick: undrawn, get queue() { return queue; }, get veil() { return veil; }, nearLake, tankerX, get floor() { return floorC; }, get kinds() { return gKind; }, rangerAt: (t, now) => rangerAt(t, now, now + lifeOff), charOf, GROUND, KINDS, ready() { ensureSize(); if (terrainVer !== S.ver || terrainKey !== seasonKey()) drawTerrain(); if (wildKey !== mapKey()) initWild(); return seasonKey(); } } };   // what js/pov.js needs: the land without trees, who walks where
})();
