// ---------- Boreal Fire Seasons: card illustrations (64x48, drawn in code) ----------
// One small framed vignette per card glyph id (CARDS[*].g). Same rules as the map art:
// light from the upper left, 3-4 tone ramps with hue shifting, no black outlines,
// 1 canvas pixel = 1 art pixel, integer coordinates only. Results are cached.
// Usage: CARDART.draw(canvasElement, card.g)

const CARDART = (() => {
  const CW = 64, CH = 48, cache = {};
  let x = null;                                   // current 2D context while painting

  // ---------- low-level helpers ----------
  const R = Math.round;
  function P(px, py, w, h, c) { if (w <= 0 || h <= 0) return; x.fillStyle = c; x.fillRect(R(px), R(py), R(w), R(h)); }
  function px(a, b, c) { x.fillStyle = c; x.fillRect(R(a), R(b), 1, 1); }
  function blit(cv, dx, dy) { x.drawImage(cv, R(dx), R(dy)); }
  function rnd(seed) { return ART.srand(seed); }
  function line(x0, y0, x1, y1, c) {               // Bresenham, 1px
    x0 = R(x0); y0 = R(y0); x1 = R(x1); y1 = R(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) { px(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  // sprite from strings; pal maps char -> colour; '.' is transparent
  function spr(rows, pal, ox, oy, flip) {
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = pal[r[i]]; if (c) px(ox + (flip ? r.length - 1 - i : i), oy + j, c); } });
  }
  // shaded ellipse lit from the upper left. ramp = [dark, mid, light, highlight]
  function blob(cx, cy, rx, ry, ramp, seed, rough) {
    const r = rnd(seed || 7);
    for (let yy = -ry; yy <= ry; yy++) for (let xx = -rx; xx <= rx; xx++) {
      const d = (xx * xx) / ((rx + .5) * (rx + .5)) + (yy * yy) / ((ry + .5) * (ry + .5));
      if (d > 1 - (rough ? r() * rough : 0)) continue;
      const s = xx / (rx + .5) + yy / (ry + .5);
      let t = s < -0.75 ? 3 : s < -0.05 ? 2 : s < 0.65 ? 1 : 0;
      if (d > 0.82 && t === 3) t = 2;
      px(cx + xx, cy + yy, ramp[Math.min(t, ramp.length - 1)]);
    }
  }
  // sky in horizontal bands; one checker row softens each band edge
  function sky(cols, y0, y1) {
    const n = cols.length, h = y1 - y0;
    for (let i = 0; i < n; i++) {
      const a = y0 + R(h * i / n), b = y0 + R(h * (i + 1) / n);
      P(0, a, CW, b - a, cols[i]);
      if (i > 0) for (let k = (a & 1) * 2; k < CW; k += 4) px(k, a, cols[i - 1]);
    }
  }
  // ground block with sparse texture specks
  function ground(y0, y1, base, specks, dens, seed, x0 = 0, x1 = CW) {
    P(x0, y0, x1 - x0, y1 - y0, base);
    const r = rnd(seed);
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) if (r() < dens) px(xx + (r() < .5 ? 0 : 1) * 0, yy, specks[Math.floor(r() * specks.length)]);
  }
  // row of black spruce whose bases sit on line y (with jitter)
  function spruces(y, x0, x1, hmin, hmax, pal, seed, gap) {
    const r = rnd(seed);
    for (let cx = x0; cx < x1; cx += Math.max(2, gap - 1 + Math.floor(r() * 3))) {
      const h = hmin + Math.floor(r() * (hmax - hmin + 1)), c = ART.spruce(h, pal, seed + cx);
      blit(c, cx - (c.width >> 1), y - c.height + 1 + Math.floor(r() * 2));
    }
  }
  // flame cluster: bases on y
  function fire(cx, y, w, hmax, seed) {
    const r = rnd(seed);
    for (let i = 0; i < w; i += 2 + Math.floor(r() * 2)) {
      const mid = 1 - Math.abs(i / w - 0.5) * 1.6, h = Math.max(3, R(hmax * (0.45 + 0.55 * mid) * (0.75 + r() * 0.35)));
      const f = ART.flame(h, Math.floor(r() * 6)); blit(f, cx - (w >> 1) + i - (f.width >> 1), y - f.height + 1);
    }
  }
  // drifting smoke: chain of puffs from (x0,y0) to (x1,y1), growing
  function smoke(x0, y0, x1, y1, n, r0, r1, ramp, seed) {
    for (let i = n - 1; i >= 0; i--) {
      const t = i / (n - 1), rr = R(r0 + (r1 - r0) * t);
      blob(R(x0 + (x1 - x0) * t + Math.sin(i * 1.7) * 1.5), R(y0 + (y1 - y0) * t), rr + 1, rr, ramp, seed + i, 0.25);
    }
  }
  function sun(cx, cy, cols) { blob(cx, cy, 3, 3, [cols[0], cols[1], cols[2], cols[2]]); px(cx - 1, cy - 1, cols[2]); }
  function frame(col) {
    P(0, 0, CW, 1, col); P(0, CH - 1, CW, 1, col); P(0, 0, 1, CH, col); P(CW - 1, 0, 1, CH, col);
  }

  // ---------- shared colours ----------
  const C = {
    skyDay: ['#5f9cc4', '#76b0cf', '#91c3d6', '#b2d7dc'],
    skySmoke: ['#6f8496', '#8c8f92', '#b09a84', '#cfa77c'],
    skyWarm: ['#7aa0b4', '#9db4b4', '#c4c0a4', '#e0c890'],
    skyGrey: ['#6e8290', '#82949e', '#97a8ac', '#adbcb8'],
    smoke: ['#625a58', '#82786f', '#a39789', '#c4b8a6'],
    smokeL: ['#8c8580', '#a89e94', '#c2b8aa', '#dcd2c2'],
    grass: ['#2c4a22', '#3e6a2c', '#56863a', '#76a04a'],
    floor: ['#3a2a1a', '#4e3a22', '#62502c', '#7a6a3a'],
    soil: ['#5a3c22', '#86603a', '#a8825a', '#c8a678'],
    water: ['#1c3c5a', '#285a7c', '#3a7ca0', '#68aac8', '#c8eaf0'],
    skin: ['#f0c8a0', '#c8946a'],
    yellow: ['#ffe27a', '#f2c230', '#c48a1c', '#7a4a14'],
    green: ['#4a6a3a', '#34502a'],
    frame: '#1a2620'
  };
  const SP = ART.PAL.spruce.summer, SPS = ART.PAL.spruce.spring, PN = ART.PAL.pine.summer, AS = ART.PAL.aspen.summer;

  // ---------- people ----------
  // front view, 7 wide x 12 tall (kid: 7 x 9)
  const STAND = ['..hhH..', '.hhhHH.', '..ssS..', '..sSS..', '.ttttT.', 'ttttTTT', 't.ttT.T', 's.ttT.S', '..pPP..', '..p.P..', '..p.P..', '.bb.bb.'];
  const HAIR = ['..aaA..', '.aasaA.', '.assSA.', '..sSS..'].concat(STAND.slice(4));
  const KID = ['..aaA..', '.aaaAA.', '..ssS..', '.ttttT.', 'ttttTTT', 's.ttT.S', '..pPP..', '..p.P..', '.bb.bb.'];
  const BACK = ['..hhH..', '.hhhHH.', '..aaA..', '..aAA..', '.ttttT.', 'ttttTTT', 't.ttT.T', 's.ttT.S', '..pPP..', '..p.P..', '..p.P..', '.bb.bb.'];
  // side view facing right, leaning over a tool, 9 x 12
  const DIG = ['...hhH...', '..hhhHH..', '...asS...', '..tttsS..', '.ttttTT..', '.tttTTTs.', '..tTT..s.', '..pPP....', '..pPP....', '.pP..P...', '.p...P...', 'bb...bb..'];
  // side view walking right, 8 x 12
  const PASS = ['..hhH...', '.hhhHHH.', '..asS...', '..ssS...', '.tttT...', '.tttT...', '.tsTT...', '.ttTT...', '..pPP...', '..pPP...', '..pPP...', '..bbb...'];   // the step in between: legs together
  const WALK = ['..hhH...', '.hhhHHH.', '..asS...', '..ssS...', '.tttT...', '.ttTTs..', '.ttTT...', '.sTT....', '..pPP...', '.pP.P...', '.p...P..', 'bb...bb.'];
  function person(rows, ox, oy, o, flip) {
    const pal = {
      h: o.hat ? o.hat[0] : o.hair || '#4a3020', H: o.hat ? o.hat[1] : ART.shade(o.hair || '#4a3020'),
      a: o.hair || '#4a3020', A: ART.shade(o.hair || '#4a3020'),
      s: o.skin ? o.skin[0] : C.skin[0], S: o.skin ? o.skin[1] : C.skin[1],
      t: o.shirt[0], T: o.shirt[1], p: (o.pants || C.green)[0], P: (o.pants || C.green)[1], b: o.boots || '#3a2a20'
    };
    spr(rows, pal, ox, oy, flip);
  }
  const FF = { hat: ['#e8e4d8', '#b8b0a0'], shirt: ['#f6d24a', '#c89a22'], pants: ['#4e6a3e', '#34482a'] }; // wildland firefighter

  // ---------- vehicles ----------
  function scooper(ox, oy) {                         // CL-415 style amphibious bomber, facing right, ~26 x 12
    const Y = '#ffe27a', y = '#f2c230', d = '#c48a1c', D = '#8a5a1a', r = '#d8402a', rr = '#a02a1a';
    // tail fin + T stabiliser
    P(ox, oy, 6, 1, y); P(ox + 1, oy, 4, 1, Y);
    P(ox + 2, oy + 1, 2, 1, Y); P(ox + 4, oy + 1, 1, 1, d); P(ox + 2, oy + 2, 3, 1, y); P(ox + 2, oy + 3, 4, 1, y); P(ox + 3, oy + 4, 3, 1, d);
    // fuselage
    P(ox + 2, oy + 5, 20, 1, Y); P(ox + 2, oy + 6, 21, 1, y); P(ox + 3, oy + 7, 21, 1, r); P(ox + 4, oy + 8, 19, 1, d); P(ox + 6, oy + 9, 15, 1, D);
    P(ox + 22, oy + 5, 1, 1, y); P(ox + 23, oy + 6, 1, 1, d); P(ox + 24, oy + 7, 1, 1, rr); P(ox + 23, oy + 8, 1, 1, D);
    P(ox + 2, oy + 7, 1, 1, rr); P(ox + 3, oy + 8, 1, 1, D);
    P(ox + 19, oy + 6, 3, 1, '#2e4a66'); px(ox + 19, oy + 6, '#8cc4e0');           // cockpit glass
    for (let i = 8; i < 17; i += 2) px(ox + i, oy + 6, d);                          // cabin windows
    // high wing + engines + props
    P(ox + 7, oy + 4, 13, 1, Y); P(ox + 8, oy + 3, 10, 1, y);
    P(ox + 13, oy + 2, 4, 1, '#d8d4c8'); P(ox + 13, oy + 3, 4, 1, '#a8a49a'); px(ox + 16, oy + 2, '#a8a49a');
    for (let i = 0; i < 6; i++) px(ox + 18, oy + i, i % 2 ? '#c8c8c0' : '#88887e');  // prop blur
    P(ox + 8, oy + 10, 1, 1, d); P(ox + 19, oy + 10, 1, 1, d);                       // wing floats hint
  }
  function tanker(ox, oy) {                          // large air tanker, facing right, ~32 x 11
    const W1 = '#f4f4ee', W2 = '#cdd2d0', W3 = '#9aa4a6', W4 = '#6a7478', r = '#d8402a', rr = '#9a2a1e';
    // tail
    P(ox + 1, oy, 2, 1, r); P(ox + 1, oy + 1, 3, 1, r); P(ox + 2, oy + 2, 3, 1, r); px(ox + 4, oy + 2, rr); P(ox + 2, oy + 3, 4, 1, rr);
    P(ox, oy + 4, 7, 1, W3);
    // body
    P(ox + 2, oy + 4, 26, 1, W1); P(ox + 1, oy + 5, 29, 1, W1); P(ox + 1, oy + 6, 30, 1, W2); P(ox + 2, oy + 7, 28, 1, r); P(ox + 4, oy + 8, 24, 1, W3);
    P(ox + 28, oy + 4, 1, 1, W2); P(ox + 30, oy + 5, 1, 1, W2); P(ox + 31, oy + 6, 1, 1, W3); P(ox + 30, oy + 7, 1, 1, rr);
    P(ox + 26, oy + 5, 3, 1, '#2e4a66'); px(ox + 26, oy + 5, '#8cc4e0');
    for (let i = 8; i < 24; i += 2) px(ox + i, oy + 5, W2);
    // low wing + engines
    P(ox + 10, oy + 8, 12, 1, W2); P(ox + 12, oy + 9, 8, 1, W4);
    P(ox + 13, oy + 7, 3, 2, W4); P(ox + 18, oy + 7, 3, 2, W4); px(ox + 13, oy + 7, W3); px(ox + 18, oy + 7, W3);
    for (let i = 5; i < 11; i++) { px(ox + 16, oy + i, i % 2 ? '#c8c8c0' : '#88887e'); px(ox + 21, oy + i, i % 2 ? '#88887e' : '#c8c8c0'); }
    // tank doors (retardant comes out here)
    P(ox + 8, oy + 9, 5, 1, W4);
  }
  function car(ox, oy, body) {                       // side view facing left, 12 x 7
    const [l, m, d] = body;
    P(ox + 3, oy, 6, 1, m); P(ox + 2, oy + 1, 8, 1, m); P(ox + 3, oy + 1, 2, 1, '#9ccbe0'); P(ox + 6, oy + 1, 3, 1, '#5a8aa8');
    P(ox, oy + 2, 12, 1, l); P(ox, oy + 3, 12, 2, m); P(ox, oy + 4, 12, 1, d);
    px(ox, oy + 3, '#ffe9a0'); px(ox + 11, oy + 3, '#d8402a');
    P(ox + 2, oy + 5, 3, 2, '#2a2626'); P(ox + 8, oy + 5, 3, 2, '#2a2626'); px(ox + 3, oy + 5, '#6a6462'); px(ox + 9, oy + 5, '#6a6462');
  }
  function dozer(ox, oy) {                           // bulldozer facing left, ~20 x 11
    const y = '#f2c230', Y = '#ffe27a', d = '#c48a1c', D = '#7a4a14';
    P(ox + 8, oy, 7, 1, '#3a3a3a'); P(ox + 8, oy, 1, 5, '#4a4a4a'); P(ox + 14, oy, 1, 5, '#4a4a4a');     // ROPS cage
    P(ox + 9, oy + 1, 5, 4, '#5a7a8a'); px(ox + 9, oy + 1, '#9ccbe0');
    P(ox + 4, oy + 4, 15, 1, Y); P(ox + 4, oy + 5, 15, 2, y); P(ox + 15, oy + 5, 4, 2, d);
    P(ox + 16, oy + 2, 1, 2, '#4a4a4a');                                                         // exhaust
    // tracks
    P(ox + 5, oy + 7, 14, 1, '#4a4644'); P(ox + 4, oy + 8, 16, 2, '#33302e'); P(ox + 5, oy + 10, 14, 1, '#4a4644');
    for (let i = 6; i < 19; i += 3) px(ox + i, oy + 9, '#6a6462');
    // blade
    P(ox, oy + 3, 2, 8, D); P(ox + 1, oy + 3, 1, 7, d); px(ox, oy + 3, y); P(ox + 2, oy + 7, 3, 1, D);
  }

  // ---------- buildings ----------
  function cabin(ox, oy, roof, firesmart) {          // 3/4-view log cabin, 26 x 18
    const wall = ['#c08a58', '#a8734a', '#8a5a36', '#6a4226'];
    // walls: front (lit) and side (shade)
    P(ox + 2, oy + 9, 16, 9, wall[1]); for (let y = oy + 10; y < oy + 18; y += 2) P(ox + 2, y, 16, 1, wall[2]);
    P(ox + 2, oy + 9, 16, 1, wall[0]);
    P(ox + 18, oy + 9, 7, 9, wall[2]); for (let y = oy + 10; y < oy + 18; y += 2) P(ox + 18, y, 7, 1, wall[3]);
    // gable on side
    for (let i = 0; i < 4; i++) P(ox + 19 + i, oy + 8 - i, 5 - 2 * i > 0 ? 5 - 2 * i : 1, 1, wall[2]);
    // roof
    const [rl, rm, rd] = roof;
    for (let i = 0; i < 6; i++) { P(ox + i, oy + 3 + i, 22, 1, i < 2 ? rl : rm); }
    P(ox + 6, oy + 2, 15, 1, rl); P(ox + 1, oy + 9, 21, 1, rd);
    for (let i = 0; i < 6; i++) px(ox + 21 + i % 2 + (i >> 1) - 1 + 1, oy + 3 + i, rd);
    if (firesmart) for (let i = ox + 3; i < ox + 21; i += 3) line(i - 1, oy + 4, i + 2, oy + 8, rd);   // metal seams
    // chimney, window, door
    P(ox + 15, oy, 3, 4, '#8a8a86'); P(ox + 15, oy, 3, 1, '#b4b2aa'); px(ox + 17, oy + 1, '#5e5e5a');
    P(ox + 4, oy + 11, 4, 3, '#ffe08a'); px(ox + 4, oy + 11, '#fff6c8'); P(ox + 6, oy + 11, 1, 3, '#a8734a');
    P(ox + 11, oy + 12, 3, 6, '#4a2c18'); px(ox + 13, oy + 15, '#c8a060');
    P(ox + 20, oy + 12, 3, 2, '#d8b860');
  }

  // ---------- scenes ----------
  const S = {};

  S.plane = () => {                                  // water bomber over a lake, dropping on fire
    sky(C.skySmoke, 0, 30);
    smoke(52, 26, 58, 4, 6, 3, 7, C.smoke, 3);
    spruces(30, 2, 64, 5, 8, ART.PAL.haze1, 11, 4);
    ground(29, 48, C.grass[1], [C.grass[0], C.grass[2]], 0.1, 4);
    // lake (left), shore curve
    const r = rnd(5);
    for (let y = 31; y < 48; y++) { const w = R(34 + (y - 31) * 0.9 - Math.max(0, 40 - y) * 0.4); P(0, y, w, 1, C.water[y < 36 ? 2 : 1]); px(w, y, C.soil[2]); }
    for (let i = 0; i < 18; i++) { const wy = 33 + Math.floor(r() * 14), wx = Math.floor(r() * 30); P(wx, wy, 2 + Math.floor(r() * 3), 1, C.water[3]); }
    // burning forest on the far right shore
    spruces(38, 42, 64, 7, 11, SP, 21, 4);
    fire(54, 39, 18, 10, 8);
    ground(39, 48, C.floor[1], [C.floor[0], C.floor[2]], 0.15, 9, 40, 64);
    for (let y = 39; y < 48; y++) px(40 - (47 - y) * 0 + R((y - 39) * -0.3) + 1, y, C.floor[2]);
    // water curtain falling from the plane onto the flames
    const rc = rnd(17);
    for (let y = 17; y < 37; y++) {
      const t = (y - 17) / 20, xa = R(30 + t * 12), w = R(4 + t * 10);
      for (let i = 0; i < w; i++) if (rc() < 0.75 - t * 0.35) px(xa + i, y, rc() < 0.3 ? C.water[4] : rc() < .5 ? '#a8d8ea' : C.water[3]);
    }
    for (let i = 0; i < 40; i++) px(40 + Math.floor(rc() * 22), 27 + Math.floor(rc() * 6), rc() < .5 ? '#eef2f0' : '#cfd8d8');  // steam
    scooper(20, 6);
    frame(C.frame);
  };

  S.heli = () => {                                  // helitack: a red helicopter with an orange bucket on a long line, dumping on a spot fire
    sky(C.skySmoke, 0, 30);
    smoke(48, 26, 60, 4, 6, 3, 7, C.smoke, 6);
    spruces(30, 2, 64, 5, 8, ART.PAL.haze1, 13, 4);
    ground(29, 48, C.grass[1], [C.grass[0], C.grass[2]], 0.1, 7);
    // small lake in the left foreground (where the bucket was filled)
    for (let y = 40; y < 48; y++) { const w = R(16 + (y - 40) * 1.2); P(0, y, w, 1, C.water[y < 42 ? 2 : 1]); px(w, y, C.soil[2]); }
    // burning spruces on the right
    spruces(36, 30, 64, 7, 11, SP, 27, 4);
    fire(48, 38, 14, 9, 9);
    // helicopter (body, bubble window, tail boom, skids, rotor)
    const hx = 22, hy = 7;
    P(hx, hy, 11, 6, '#d8322a'); P(hx, hy + 5, 11, 1, '#9a2220'); P(hx + 7, hy + 1, 4, 3, '#bfe6ff'); px(hx + 7, hy + 1, '#eef8ff');
    P(hx - 11, hy + 2, 11, 2, '#c02a24'); P(hx - 12, hy - 1, 2, 5, '#c02a24'); P(hx - 12, hy + 1, 1, 1, '#eeeeee');
    P(hx + 1, hy + 7, 10, 1, '#3a3a3a'); px(hx + 3, hy + 6, '#3a3a3a'); px(hx + 9, hy + 6, '#3a3a3a');
    P(hx + 5, hy - 2, 1, 2, '#3a3a3a'); P(hx - 8, hy - 3, 28, 1, '#cfd4d8');
    // long line and the orange bucket, tipping water onto the flames
    for (let y = hy + 8; y < 27; y++) px(hx + 6 + R((y - hy - 8) * 0.9), y, '#2a2a2a');
    const bx = hx + 22, by = 27;
    P(bx - 3, by, 7, 5, '#f08a24'); P(bx - 3, by, 7, 1, '#ffb050'); P(bx - 2, by + 5, 5, 1, '#c86a14');
    const rc = rnd(23);
    for (let y = by + 6; y < 40; y++) { const t = (y - by - 6) / 14, w = R(3 + t * 8); for (let i = 0; i < w; i++) if (rc() < 0.8 - t * 0.3) px(bx - R(w / 2) + i, y, rc() < 0.4 ? C.water[4] : '#a8d8ea'); }
    for (let i = 0; i < 24; i++) px(42 + Math.floor(rc() * 16), 32 + Math.floor(rc() * 5), rc() < .5 ? '#eef2f0' : '#cfd8d8');   // steam
    frame(C.frame);
  };

  S.shovel = () => {                                 // ground crew digging a fireguard
    sky(C.skySmoke, 0, 22);
    smoke(56, 20, 50, 2, 5, 3, 6, C.smoke, 4);
    spruces(25, -2, 66, 6, 9, ART.PAL.haze2, 31, 4);
    ground(24, 48, C.floor[2], [C.floor[1], C.floor[3], C.grass[1]], 0.25, 5);
    // fire on the far side of the guard
    spruces(30, 44, 66, 9, 13, SP, 41, 5);
    fire(56, 31, 16, 9, 12);
    // the fireguard: a strip of bare mineral soil
    for (let y = 37; y < 43; y++) { const t = y - 37; P(0, y, CW, 1, t === 0 ? C.soil[3] : t < 4 ? C.soil[2] : C.soil[1]); }
    const r = rnd(6); for (let i = 0; i < 26; i++) px(Math.floor(r() * 64), 38 + Math.floor(r() * 4), r() < .5 ? C.soil[1] : C.soil[3]);
    P(0, 43, CW, 1, C.floor[0]);
    // crew member 1: swinging a Pulaski overhead
    person(STAND, 12, 27, FF);
    line(13, 34, 9, 22, '#8a5a2e'); line(14, 34, 10, 22, '#6a4422'); P(7, 21, 5, 1, '#c8ccd0'); px(7, 22, '#8a9096'); px(11, 22, '#8a9096');
    // crew member 2: shovel in the dirt
    person(DIG, 28, 27, FF);
    line(36, 33, 39, 39, '#8a5a2e'); P(38, 39, 3, 2, '#b8bcc0'); px(40, 40, '#7a8086');
    // dirt being thrown
    px(43, 33, C.soil[2]); px(45, 32, C.soil[1]); px(44, 35, C.soil[3]);
    frame(C.frame);
  };

  S.drop = () => {                                   // red retardant from an air tanker
    sky(C.skyWarm, 0, 32);
    sun(9, 7, ['#f6d27a', '#fae49a', '#fff4c8']);
    smoke(58, 30, 62, 8, 5, 2, 5, C.smokeL, 2);
    spruces(33, -2, 66, 5, 8, ART.PAL.haze1, 51, 3);
    ground(32, 48, C.grass[1], [C.grass[0]], 0.1, 7);
    // retardant curtain: red cloud trailing behind and below the plane
    const r = rnd(23), red = ['#7e1e1e', '#b02c2c', '#d84a40', '#f0806a'];
    for (let y = 16; y < 40; y++) {
      const t = (y - 16) / 24, xa = R(18 - t * 10), w = R(6 + t * 18);
      for (let i = 0; i < w; i++) { const e = Math.abs(i / w - 0.5) * 2; if (r() < 0.95 - t * 0.35 - e * 0.35) px(xa + i, y, red[Math.min(3, Math.floor(r() * 2 + (1 - e) * 1.6))]); }
    }
    // spruce forest below, tops dusted red
    spruces(47, -2, 66, 10, 15, SP, 61, 5);
    for (let i = 0; i < 70; i++) { const xx = 2 + Math.floor(r() * 30), yy = 36 + Math.floor(r() * 11); if (r() < .7) px(xx, yy, r() < .5 ? red[1] : red[2]); }
    tanker(20, 8);
    frame(C.frame);
  };

  S.drop2 = () => {                                  // sprinkler line protecting a cabin
    sky(C.skySmoke, 0, 26);
    smoke(60, 24, 54, 3, 5, 3, 6, C.smoke, 5);
    spruces(27, -2, 66, 7, 11, ART.PAL.haze2, 71, 4);
    ground(26, 48, C.grass[2], [C.grass[1], C.grass[3]], 0.18, 8);
    cabin(19, 18, ['#8a5a4a', '#6a3e34', '#4a2a24'], false);
    // hose line feeding the sprinklers
    for (let xx = 6; xx < 58; xx++) px(xx, 44 + R(Math.sin(xx * 0.25) * 0.8), xx % 2 ? '#b0302a' : '#8a2420');
    // sprinkler heads (two on tripods, one on the roof ridge) with fans of spray
    // a jet: dense arc near the nozzle that breaks into droplets as it falls
    const jet = (sx, sy, vx, vy, k) => {
      const r = rnd(31 + k); let qx = sx, qy = sy, ux = vx, uy = vy;
      for (let i = 0; i < 40; i++) {
        qx += ux; qy += uy; uy += 0.07;
        if (qy > 46) break;
        const keep = i < 10 ? 1 : 0.8 - i * 0.012;
        if (r() < keep) px(qx, qy, i < 6 ? '#f0fbff' : r() < .5 ? '#b4e0f0' : '#7cc0dc');
        if (i > 10 && r() < 0.35) px(qx + (r() < .5 ? -1 : 1), qy + 1 + Math.floor(r() * 2), '#a8d8ec');
      }
    };
    [[7, 33, 1], [57, 33, -1]].forEach(([sx, sy, d], k) => {
      line(sx, sy, sx - 2, sy + 10, '#7a7a76'); line(sx, sy, sx + 2, sy + 10, '#5a5a56'); line(sx, sy, sx, sy + 10, '#9a9a94');
      P(sx - 1, sy - 1, 3, 1, '#c8ccd0');
      jet(sx, sy - 1, d * 0.55, -0.75, k); jet(sx, sy - 1, d * 0.35, -0.95, k + 2); jet(sx, sy - 1, -d * 0.3, -0.7, k + 4);
    });
    P(31, 17, 1, 3, '#8a8a86'); px(31, 16, '#c8ccd0');
    jet(31, 16, 0.55, -0.6, 7); jet(31, 16, -0.55, -0.6, 8); jet(31, 16, 0.25, -0.8, 9); jet(31, 16, -0.25, -0.8, 10);
    // wet ground under the spray
    const rw = rnd(40); for (let i = 0; i < 40; i++) px(2 + Math.floor(rw() * 60), 37 + Math.floor(rw() * 10), rw() < .5 ? '#4e8a6a' : '#5a9a7a');
    frame(C.frame);
  };

  S.flame = () => {                                  // prescribed burn in the understory
    sky(C.skyDay, 0, 26);
    sun(8, 6, ['#f6e08a', '#faeeb0', '#fffbe0']);
    spruces(27, -2, 66, 5, 7, ART.PAL.haze1, 81, 4);
    ground(26, 48, C.grass[2], [C.grass[1], C.grass[3], '#a89a4a'], 0.2, 10);
    // tall jack pines with bare trunks
    [[5, 40, 6], [19, 44, 4], [38, 42, 5], [56, 45, 7], [28, 34, 3]].forEach(([tx, by, top], i) => {
      P(tx, top + 4, 1, by - top - 4, '#b0623a'); P(tx + 1, top + 4, 1, by - top - 4, '#7a3e22');      // tall bare trunk
      const q = rnd(i + 50), ramp = [PN[1], PN[2], PN[3], PN[4]];
      for (let k = 0; k < 4; k++) blob(tx + R((q() - .5) * 8), top + 2 + k * 2 + Math.floor(q() * 2), 2 + Math.floor(q() * 2), 2, ramp, i * 9 + k, 0.2);
      line(tx, top + 9, tx + (i % 2 ? 3 : -3), top + 7, '#7a3e22');
    });
    // burned (black) ground behind the flame front
    const r = rnd(12);
    for (let y = 34; y < 48; y++) { const fx = R(34 - (y - 34) * 0.9 + Math.sin(y) * 1.5); P(0, y, fx, 1, y % 3 ? '#2a221c' : '#3a2e24'); for (let k = 0; k < 3; k++) px(Math.floor(r() * fx), y, '#5a4a3a'); }
    // low flame front along the diagonal
    for (let y = 35; y < 48; y += 2) { const fx = R(34 - (y - 34) * 0.9); const f = ART.flame(4 + Math.floor(r() * 3), y % 6); blit(f, fx - 1, y - f.height + 1); }
    for (let y = 36; y < 48; y += 4) { const fx = R(34 - (y - 34) * 0.9); for (let i = 0; i < 14; i++) if (r() < 0.6) px(fx + R(i * 0.45 + Math.sin(i * 0.8 + y)), y - 6 - i, i < 6 ? '#d8d0c4' : '#bab2a8'); }
    // igniter with drip torch, walking along the edge
    person(WALK, 44, 33, FF);
    P(50, 39, 3, 3, '#c8302a'); px(50, 39, '#e86a5a'); line(52, 39, 54, 37, '#8a8a86'); px(55, 37, '#ffd23f'); px(55, 38, '#ff7a1a'); px(54, 40, '#ff7a1a');
    frame(C.frame);
  };

  S.stripes = () => {                                // fuel break cut through spruce
    sky(C.skyGrey, 0, 18);
    spruces(20, -2, 66, 4, 6, ART.PAL.haze1, 91, 3);
    ground(19, 48, C.grass[1], [C.grass[0]], 0.1, 11);
    // the cleared strip: perspective band of mineral soil
    for (let y = 19; y < 48; y++) {
      const t = (y - 19) / 29, c = 30 + t * 4, hw = 2 + t * 13;
      P(c - hw, y, hw * 2, 1, C.soil[2]);
      px(c - hw, y, C.soil[3]); px(c + hw - 1, y, C.soil[1]);
    }
    const r = rnd(4); for (let i = 0; i < 60; i++) { const y = 20 + Math.floor(r() * 28), t = (y - 19) / 29, c = 30 + t * 4, hw = 2 + t * 13; px(c - hw + r() * hw * 2, y, r() < .5 ? C.soil[1] : C.soil[3]); }
    // forest walls on both sides, rows getting larger toward the viewer
    [[24, 5, 7, 4], [30, 7, 10, 5], [38, 10, 13, 5], [48, 13, 17, 6]].forEach(([y, a, b, g], k) => {
      const t = (y - 19) / 29, c = 30 + t * 4, hw = 2 + t * 13;
      spruces(y, -4, R(c - hw - 2), a, b, k > 1 ? SP : ART.PAL.haze3, 100 + k, g);
      spruces(y, R(c + hw + 3), 68, a, b, k > 1 ? SP : ART.PAL.haze3, 200 + k, g);
    });
    // windrow of pushed-over debris + dozer
    for (let i = 0; i < 8; i++) px(17 + i * 0.3, 37 + i, '#6a4a2a');
    dozer(25, 29);
    frame(C.frame);
  };

  S.leaf = () => {                                   // planting aspen seedlings on a burn
    sky(C.skyDay, 0, 24);
    sun(24, 6, ['#f6e08a', '#faeeb0', '#fffbe0']);
    spruces(25, -2, 66, 5, 7, ART.PAL.haze1, 13, 4);
    ground(24, 48, '#5a4a32', ['#4a3c28', '#6e5c3c', '#3e5a2a'], 0.25, 12);
    // standing burned snags
    [[6, 18], [48, 22], [58, 16]].forEach(([sx, h], i) => blit(ART.snag(h, i), sx, 26 - h));
    // fireweed tufts
    const r = rnd(3);
    for (let i = 0; i < 14; i++) { const fx = Math.floor(r() * 62), fy = 27 + Math.floor(r() * 8); px(fx, fy + 1, '#3e6a2c'); px(fx, fy, r() < .5 ? '#d85aa0' : '#b84888'); }
    // rows of seedlings
    for (let row = 0; row < 3; row++) for (let k = 0; k < 6 - row; k++) {
      const sx = 6 + k * (10 - row) + row * 4, sy = 46 - row * 6, s = 3 - row;
      px(sx, sy - 1, '#6a4a2a'); P(sx - 1, sy, 3, 1, '#3e2e1e');
      P(sx, sy - 1 - s, 1, s, '#8a7a5a');
      px(sx - 1, sy - 1 - s, AS[3]); px(sx + 1, sy - 2 - s, AS[2]); px(sx, sy - 2 - s, AS[4]); if (s > 1) { px(sx - 1, sy - s, AS[2]); px(sx + 1, sy - 1 - s, AS[1]); }
    }
    // tree planter with a seedling bag and shovel
    person(DIG, 40, 30, { hat: ['#e8e4d8', '#b8b0a0'], shirt: ['#5a9ad0', '#3a6aa0'], pants: ['#6a5a4a', '#4a3e32'] });
    P(39, 36, 3, 4, '#d8c890'); px(39, 36, '#f0e0b0'); px(40, 35, AS[3]); px(41, 34, AS[2]);
    line(48, 36, 50, 41, '#8a5a2e'); P(49, 41, 3, 2, '#b8bcc0');
    frame(C.frame);
  };

  S.wave = () => {                                   // rewetting peat: blocked ditch with pooled water
    sky(C.skyGrey, 0, 20);
    spruces(21, -2, 66, 3, 5, ART.PAL.haze1, 33, 3);
    ground(20, 48, '#6a6a34', ['#5a5a2c', '#7e7a3e', '#8a6a3a', '#4e5a2e'], 0.3, 13);
    // stunted black spruce dotted on the bog
    [[6, 30, 9], [14, 26, 6], [52, 28, 8], [60, 33, 11], [44, 24, 5], [22, 24, 4]].forEach(([sx, sy, h], i) => { const t = ART.spruce(h, SPS, i + 5); blit(t, sx - (t.width >> 1), sy - t.height + 1); });
    // ditch: perspective channel from the horizon toward the viewer
    const ditchX = y => 33 + (y - 20) * 0.15, ditchW = y => 1 + (y - 20) * 0.32, dy = 36;
    const r = rnd(8);
    // upstream of the dam the ditch is full and water spreads into flat pools over the bog
    for (let y = 21; y < dy; y++) { const c = ditchX(y), hw = ditchW(y) + 1; P(c - hw - 1, y, hw * 2 + 2, 1, '#4a4a26'); P(c - hw, y, hw * 2, 1, C.water[2]); }
    const pool = (cx, cy, rx, ry, seed) => {
      const q = rnd(seed);
      for (let yy = -ry; yy <= ry; yy++) {
        const hw = R(rx * Math.sqrt(1 - (yy * yy) / ((ry + .6) * (ry + .6))) + (q() - .5) * 3);
        P(cx - hw - 1, cy + yy, hw * 2 + 2, 1, '#4a4a26');
        P(cx - hw, cy + yy, hw * 2, 1, yy === -ry ? C.water[1] : C.water[2]);
        if (yy > -ry && (yy + ry) % 2 === 0 && hw > 3) P(cx - hw + 2 + Math.floor(q() * 3), cy + yy, Math.max(1, R(hw * 0.6)), 1, C.water[3]);
      }
      px(cx - rx + 3, cy, C.water[4]);
    };
    pool(34, 31, 15, 3, 1); pool(18, 27, 7, 1, 2); pool(50, 26, 6, 1, 3); pool(31, 24, 5, 1, 4); pool(9, 33, 4, 1, 5);
    // downstream: empty ditch, dark bare peat walls
    for (let y = dy; y < 48; y++) { const c = ditchX(y), hw = ditchW(y); P(c - hw, y, hw * 2, 1, '#4a3420'); P(c - hw, y, R(hw * 0.6), 1, '#2e2014'); px(c + hw - 1, y, '#6a4a2a'); if (y > 40 && y % 2) P(c - 1, y, 2, 1, '#3a5a6a'); }
    // the dam: a wall of boards across the ditch
    const dc = ditchX(dy), dw = ditchW(dy) + 4;
    P(dc - dw, dy - 2, dw * 2, 4, '#a87a48'); P(dc - dw, dy - 2, dw * 2, 1, '#d0a46a'); P(dc - dw, dy + 1, dw * 2, 1, '#6a4426');
    for (let i = R(dc - dw) + 3; i < dc + dw; i += 4) P(i, dy - 1, 1, 2, '#7a5430');
    P(dc - dw - 1, dy - 4, 2, 7, '#6a4426'); px(dc - dw - 1, dy - 4, '#8a5a36'); P(dc + dw - 1, dy - 4, 2, 7, '#6a4426'); px(dc + dw - 1, dy - 4, '#8a5a36');
    // moss tufts and cottongrass in the foreground
    for (let i = 0; i < 26; i++) { const tx = Math.floor(r() * 64), ty = 38 + Math.floor(r() * 9); if (Math.abs(tx - ditchX(ty)) < ditchW(ty) + 2) continue; P(tx, ty, 3, 1, r() < .5 ? '#8a8a3a' : '#a89a4a'); px(tx + 1, ty - 1, '#b8ac58'); if (r() < .35) px(tx + 1, ty - 2, '#f4f0e4'); }
    frame(C.frame);
  };

  S.patrol = () => {                                 // ground patrol: two rangers on a trail spot a smoking lightning snag
    sky(C.skyDay, 0, 24);
    spruces(24, -2, 66, 7, 11, SP, 52, 5);
    ground(24, 48, C.grass[2], [C.grass[1], C.grass[3]], 0.15, 21);
    // the trail winding toward the viewer
    for (let y = 30; y < 48; y++) { const w = 3 + (y - 30) * .6, c = 20 + Math.sin(y * .25) * 4 + (y - 30) * .5; P(c - w, y, w * 2, 1, C.soil[2]); px(c - w, y, C.soil[1]); if (y % 3 === 0) px(c + w * .3, y, C.soil[3]); }
    // lightning-struck snag with a thin wisp of smoke: the kind of tiny start patrols catch
    P(48, 14, 2, 18, '#5a4434'); px(48, 14, '#7a6450'); P(50, 18, 3, 1, '#5a4434'); P(46, 22, 2, 1, '#5a4434'); P(49, 26, 1, 6, '#3a2c22');
    P(45, 30, 8, 2, '#3a2c22'); px(47, 30, '#ff7a1a'); px(49, 31, '#ffd23f'); px(51, 30, '#ff7a1a');
    smoke(49, 28, 54, 4, 4, 1, 3, C.smoke, 9);
    // two rangers in green, the front one pointing at the smoke
    const RG = { hat: ['#8a6a3a', '#6a4e2a'], shirt: ['#4f8a5a', '#3a6a44'], pants: ['#4a4a3a', '#34342a'] };
    person(WALK, 10, 30, RG);
    person(STAND, 26, 31, RG);
    P(33, 35, 5, 1, '#4f8a5a'); px(38, 34, C.skin[0]); px(39, 33, C.skin[0]);
    P(12, 36, 1, 3, '#2a2a2a'); px(11, 35, '#5a5a5a');   // radio on the back ranger's belt
    frame(C.frame);
  };

  S.people = () => {                                 // ranger teaching kids next to a fire danger sign
    sky(C.skyDay, 0, 24);
    sun(40, 6, ['#f6e08a', '#faeeb0', '#fffbe0']);
    spruces(25, -2, 66, 7, 11, SP, 43, 5);
    ground(24, 48, C.grass[2], [C.grass[1], C.grass[3]], 0.15, 14);
    // fire danger rating sign: wooden board with a semicircle dial
    P(6, 30, 2, 14, '#6a4426'); P(26, 30, 2, 14, '#6a4426'); px(6, 30, '#8a5a36'); px(26, 30, '#8a5a36');
    P(4, 14, 26, 17, '#7a5430'); P(5, 15, 24, 15, '#efe4c8'); P(5, 15, 24, 1, '#fbf4e0'); P(28, 15, 1, 15, '#d4c6a4');
    const cx = 16.5, cy = 27;
    for (let yy = 17; yy < 28; yy++) for (let xx = 6; xx < 28; xx++) {
      const dx = xx + 0.5 - cx, dy = yy + 0.5 - cy, d = Math.hypot(dx, dy);
      if (d > 10.2 || d < 4.5 || dy > 0) continue;
      const a = Math.atan2(-dy, dx), s = Math.min(4, Math.floor((Math.PI - a) / Math.PI * 5));
      px(xx, yy, FWI_C[s]);
    }
    line(16, 26, 22, 20, '#3a2416'); px(16, 27, '#3a2416'); P(15, 26, 3, 2, '#3a2416');     // pointer at "High"
    // ranger
    person(STAND, 32, 31, { hat: ['#8a6a3a', '#6a4e2a'], shirt: ['#5e7a4a', '#46603a'], pants: ['#4a4a3a', '#34342a'] });
    P(29, 36, 3, 1, '#5e7a4a'); px(28, 35, C.skin[0]); px(32, 36, '#5e7a4a');       // arm pointing at the sign
    // kids, seen from behind, looking at the ranger
    const kids = [['#d8402a', '#a02a1e', '#3a2a1a'], ['#3b8bd9', '#2a62a0', '#c89a4a'], ['#f08a24', '#c0661a', '#1e1a18']];
    kids.forEach(([a, b, hair], i) => {
      spr(['..aaA..', '.aaaAA.', '..aAA..', '.ttttT.', 'ttttTTT', 'a.ttT.A', '..pPP..', '..p.P..', '.bb.bb.'],
        { a: hair, A: ART.shade(hair), t: a, T: b, p: '#3a4a6a', P: '#2a3450', b: '#3a2a20' }, 40 + i * 7, 36 + (i % 2));
    });
    frame(C.frame);
  };

  S.house = () => {                                  // FireSmart home
    sky(C.skyDay, 0, 22);
    sun(8, 6, ['#f6e08a', '#faeeb0', '#fffbe0']);
    spruces(23, -2, 66, 6, 9, ART.PAL.haze2, 53, 4);
    ground(22, 48, C.grass[2], [C.grass[1], C.grass[3]], 0.15, 15);
    // thinned spruce far back, aspen (fire-resistant) closer
    [[4, 30, 16], [60, 30, 14]].forEach(([tx, by, h], i) => { const t = ART.spruce(h, SP, i + 9); blit(t, tx - (t.width >> 1), by - t.height + 1); });
    [[13, 35, 14], [54, 37, 13]].forEach(([tx, by, h], i) => { const t = ART.aspen(h, AS, i + 2); blit(t, tx - (t.width >> 1), by - t.height + 1); });
    // gravel non-combustible zone around the home
    for (let y = 33; y < 46; y++) { const hw = R(17 + (y - 33) * 0.6 - Math.max(0, y - 42) * 1.6); P(32 - hw, y, hw * 2, 1, '#b4aea0'); }
    const r = rnd(19); for (let i = 0; i < 90; i++) { const y = 34 + Math.floor(r() * 11), xx = 16 + Math.floor(r() * 32); px(xx, y, r() < .5 ? '#d4cebe' : '#8a8478'); }
    // short mowed lawn edge + path
    P(29, 45, 4, 3, '#a89e8a');
    cabin(19, 19, ['#8ab0d0', '#5a80a8', '#3e5c80'], true);
    // cleared gutter detail: shiny edge
    P(20, 28, 21, 1, '#c8d8e4');
    frame(C.frame);
  };

  S.shield = () => {                                 // evacuation: cars leaving on a marked route
    sky(C.skySmoke, 0, 26);
    P(44, 18, 20, 8, '#d8a070');
    smoke(56, 26, 48, 4, 6, 4, 8, C.smoke, 6);
    spruces(27, -2, 66, 6, 9, ART.PAL.haze2, 63, 4);
    fire(56, 28, 14, 7, 21);
    ground(27, 48, C.grass[1], [C.grass[0], C.grass[2]], 0.12, 16);
    // road running across
    P(0, 34, CW, 8, '#5a5654'); P(0, 34, CW, 1, '#7a7472'); P(0, 41, CW, 1, '#3e3a38');
    for (let i = 2; i < CW; i += 8) P(i, 37, 4, 1, '#f2c230');
    // cars driving away (to the left)
    car(4, 30, ['#e86a5a', '#c8402a', '#8a2a1e']);
    car(22, 31, ['#8ac0e8', '#4a88c0', '#2e5a88']);
    car(40, 30, ['#f4f4ee', '#c4c8c6', '#8a9094']);
    // evacuation route sign with arrow
    P(53, 39, 1, 8, '#8a8a86'); P(54, 39, 1, 8, '#5e5e5a');
    P(47, 29, 14, 10, '#2a62a0'); P(48, 30, 12, 8, '#3b8bd9'); P(48, 30, 12, 1, '#6aaae8');
    P(51, 33, 7, 2, '#f4f4ee'); P(50, 32, 1, 4, '#f4f4ee'); P(49, 33, 1, 2, '#f4f4ee'); px(51, 31, '#f4f4ee'); px(51, 36, '#f4f4ee');
    frame(C.frame);
  };

  S.eye = () => {                                    // fire lookout tower spotting smoke
    sky(C.skyDay, 0, 30);
    sun(38, 6, ['#f6e08a', '#faeeb0', '#fffbe0']);
    // distant thin smoke column
    smoke(52, 27, 58, 8, 5, 1, 3, C.smokeL, 9);
    spruces(31, -2, 66, 5, 7, ART.PAL.haze1, 73, 3);
    ground(30, 48, C.grass[1], [C.grass[0]], 0.1, 17);
    fire(52, 30, 4, 3, 4);
    // hill
    for (let y = 26; y < 48; y++) { const hw = R(Math.sqrt(Math.max(0, (y - 26) * 34))); P(18 - hw, y, hw * 2, 1, C.grass[2]); P(18 - hw, y, Math.max(1, R(hw * 0.5)), 1, C.grass[3]); P(18 + R(hw * 0.4), y, R(hw * 0.6), 1, C.grass[1]); }
    spruces(48, 28, 66, 9, 13, SP, 83, 5);
    // tower: splayed legs + cross bracing, cab on top
    const leg = '#8a6a4a', legd = '#5e4632';
    line(14, 26, 11, 9, leg); line(22, 26, 25, 9, legd); line(18, 26, 18, 9, leg);
    for (let y = 12; y < 26; y += 5) { line(12, y, 24, y + 4, legd); line(24, y, 12, y + 4, leg); }
    P(9, 3, 19, 6, '#b08a5a'); P(9, 8, 19, 1, '#7a5a3a'); P(11, 4, 15, 3, '#4a7a98'); for (let i = 13; i < 26; i += 4) P(i, 4, 1, 3, '#b08a5a');
    px(11, 4, '#b8e0f0'); px(12, 4, '#8ccbe4');
    P(8, 1, 21, 2, '#a8402a'); P(10, 0, 17, 1, '#c8583a'); P(8, 2, 21, 1, '#7a2a1e');
    // spotter in the cab
    px(20, 5, C.skin[0]); px(21, 5, C.skin[1]); P(20, 6, 2, 1, '#f6d24a');
    frame(C.frame);
  };

  S.sat = () => {                                    // satellite passing over the forest at night, two hotspots glowing below
    P(0, 0, CW, 48, '#0a1026'); const r = rnd(12);
    for (let i = 0; i < 40; i++) px(Math.floor(r() * CW), Math.floor(r() * 26), r() < .3 ? '#ffffff' : '#5a6a9a');
    for (let y = 26; y < 48; y++) { const hw = R(Math.sqrt((y - 25) * 150)); P(32 - hw, y, hw * 2, 1, y < 28 ? '#6ab0e0' : y < 29 ? '#2f7a5a' : '#1c5a34'); }
    for (let i = 0; i < 170; i++) { const y = 30 + Math.floor(r() * 18), hw = Math.sqrt((y - 25) * 150) - 2; P(32 + R((r() * 2 - 1) * hw), y, 2, 1, r() < .5 ? '#17472a' : '#2a7040'); }
    P(8, 40, 14, 2, '#2a5a9a'); P(12, 42, 8, 1, '#2a5a9a');
    for (let y = 18; y < 40; y++) { const w = R((y - 18) * .55); for (let x = -w; x <= w; x++) if ((x + y) % 2 === 0) px(35 + x + R((y - 18) * .35), y, '#4a8a9a'); }   // scan beam
    for (const [x, y] of [[41, 38], [48, 42]]) { P(x - 2, y - 1, 5, 3, '#c8402a'); P(x - 1, y - 2, 3, 5, '#c8402a'); P(x - 1, y - 1, 3, 3, '#ff8a2a'); px(x, y, '#fff2b0'); }
    P(30, 9, 9, 8, '#c4c8c6'); P(30, 9, 9, 1, '#f4f4ee'); P(30, 16, 9, 1, '#8a9094'); P(33, 17, 3, 2, '#5a6066'); P(32, 11, 5, 3, '#f2c230');
    for (const x of [13, 41]) { P(x, 10, 15, 6, '#2a5aa0'); P(x, 10, 15, 1, '#6aa0e0'); for (let i = 3; i < 15; i += 4) P(x + i, 10, 1, 6, '#16325e'); P(x, 13, 15, 1, '#16325e'); }
    P(28, 12, 2, 1, '#8a9094'); P(39, 12, 2, 1, '#8a9094');
    frame(C.frame);
  };

  S.radio = () => {                                  // radio network: repeater mast on a ridge, a crew boss with a walkie-talkie
    sky(C.skyDay, 0, 30);
    spruces(30, -2, 66, 5, 7, ART.PAL.haze1, 41, 3);
    // ridge with the repeater site
    for (let y = 20; y < 48; y++) { const hw = R(Math.sqrt(Math.max(0, (y - 20) * 60))); P(44 - hw, y, hw * 2, 1, C.grass[2]); P(44 - hw, y, Math.max(1, R(hw * .4)), 1, C.grass[3]); }
    ground(36, 48, C.grass[1], [C.grass[0], C.grass[2]], 0.12, 23);
    // radio watchtower: steel legs, a timber cab, a satellite dish and a whip antenna on the roof
    x.save(); x.translate(0, 6);
    line(39, 22, 42, 9, '#8a8e92'); line(49, 22, 46, 9, '#6a6e72'); line(40, 18, 48, 13, '#9aa0a6'); line(48, 18, 40, 13, '#7a7e82');
    for (let y = 10; y < 22; y += 2) px(44, y, '#c8a060');                                       // ladder
    P(38, 21, 13, 2, '#6a6a62');                                                                 // footings
    P(39, 8, 11, 1, '#6a4426'); P(38, 7, 13, 1, '#8a5a36');                                       // deck
    P(40, 2, 9, 5, '#d8d0bc'); P(41, 3, 7, 2, '#3a5a7a'); px(42, 3, '#8fc8f0'); px(46, 3, '#8fc8f0'); px(44, 4, '#5fff7a');
    P(39, 1, 11, 1, '#a8402a'); P(38, 2, 1, 1, '#7a2a1e'); P(50, 2, 1, 1, '#7a2a1e');            // roof
    P(40, -2, 5, 1, '#f4f4f8'); P(39, -1, 6, 1, '#e2e6ea'); P(40, 0, 4, 1, '#c8ccd0'); px(45, -2, '#5a5a5a');   // dish
    P(48, -4, 1, 5, '#c8ccd0'); px(48, -5, '#ff3a2a');                                            // antenna and beacon
    P(50, 17, 6, 5, '#d8d4c8'); P(50, 17, 6, 1, '#f4f0e4'); px(52, 19, '#3a3a3a');                // equipment hut
    x.restore();
    // signal arcs radiating from the top
    for (const [r, c] of [[5, '#8fe0ff'], [9, '#5fb4ff'], [13, '#3a7ca0']]) for (let a = -2.4; a <= -0.7; a += 0.12) px(R(44 + Math.cos(a) * r), R(2 + Math.sin(a) * r * .7 + r * .5), c);
    // crew boss in the foreground with a walkie-talkie held to their face
    person(STAND, 10, 33, { hat: ['#f2c230', '#c48a1c'], shirt: ['#c0563a', '#8a3a26'], pants: ['#4a4a3a', '#34342a'] });
    P(18, 34, 3, 6, '#1e1e1e'); P(19, 31, 1, 3, '#2a2a2a'); px(19, 35, '#5fff7a'); px(17, 37, C.skin[0]);
    // a second, smaller handheld radio on a stump, crackling
    P(27, 42, 6, 4, '#6a4426'); P(27, 42, 6, 1, '#8a5a36'); P(29, 38, 3, 4, '#1e1e1e'); P(30, 35, 1, 3, '#2a2a2a'); px(30, 39, '#ffd23f');
    px(33, 35, '#8fe0ff'); P(34, 34, 1, 2, '#8fe0ff'); P(35, 33, 1, 3, '#8fe0ff');
    frame(C.frame);
  };

  S.cards = () => {                                  // mutual aid: crews and aircraft arriving
    sky(C.skyDay, 0, 26);
    spruces(27, -2, 66, 6, 9, ART.PAL.haze2, 93, 4);
    ground(26, 48, C.grass[2], [C.grass[1], C.grass[3]], 0.12, 18);
    P(0, 40, CW, 8, '#8a8470'); P(0, 40, CW, 1, '#a8a28c');                           // airstrip apron
    for (let i = 3; i < CW; i += 10) P(i, 44, 5, 1, '#e8e4d8');
    // flagpoles: home team and visitors
    const wf = '#f4f4ee', rd = '#e0322a', bl = '#2a4a8a';
    const flags = [
      [[rd, wf, wf, wf, rd], [rd, wf, rd, wf, rd], [rd, wf, rd, wf, rd], [rd, wf, wf, wf, rd]],   // Canada
      [[bl, bl, rd, rd, rd], [bl, bl, wf, wf, wf], [rd, rd, rd, rd, rd], [wf, wf, wf, wf, wf]],                                  // USA
      [[bl, wf, bl, bl, bl], [wf, rd, wf, bl, wf], [bl, wf, bl, bl, bl], [bl, bl, wf, bl, wf]]                                     // Australia
    ];
    flags.forEach((f, i) => {
      const fx = 6 + i * 11; P(fx, 13, 1, 15, '#b4b2aa'); P(fx + 1, 13, 1, 15, '#7e7c76'); px(fx, 12, '#e8e4d8');
      f.forEach((row, j) => row.forEach((c, k) => px(fx + 2 + k, 13 + j + (k > 2 ? 1 : 0), c)));            // waving: back half drops 1px
    });
    // helicopter bringing in another crew
    spr([
      'dddddddddddddddddddd....',
      '.........mm.............',
      '.....LLLLLLLL...........',
      '...LwwLLLLLLLLL.........',
      '..LwwwLLLLLLLLLLLLLLLLR.',
      '..LLLLLLLLLLLLLRRRRR..Rr',
      '...RRRRRRRRRRRRR.......r',
      '.....m.....m............',
      '...mmmmmmmmmmmmm........'
    ], { d: '#9aa0a4', m: '#5a5e62', L: '#e8503a', R: '#a82a1e', r: '#7a1e14', w: '#9ccbe0' }, 36, 5);
    px(38, 8, '#e8f6fc');
    // crews walking in, carrying gear, different shirt colours
    const crews = [['#f6d24a', '#c89a22'], ['#f08a24', '#c0661a'], ['#f6d24a', '#c89a22'], ['#d8402a', '#a02a1e']];
    crews.forEach((s, i) => person(WALK, 4 + i * 11, 30 + (i % 2), { hat: i % 2 ? ['#f2c230', '#c48a1c'] : ['#e8e4d8', '#b8b0a0'], shirt: s }));
    crews.forEach((s, i) => { P(2 + i * 11, 34 + (i % 2), 2, 4, '#5a6a8a'); px(2 + i * 11, 34 + (i % 2), '#7a8aa8'); });   // backpacks
    frame(C.frame);
  };

  S.bolt = () => {                                   // weather briefing: forecaster, chart and storm
    sky(['#4a5a78', '#5e6e88', '#7a8a98', '#9aa8a8'], 0, 30);
    // towering storm cloud
    const cl = ['#4a5068', '#6a7088', '#9aa0b0', '#d0d4dc'];
    blob(40, 10, 14, 6, cl, 1, 0.2); blob(30, 13, 9, 5, cl, 2, 0.2); blob(50, 13, 9, 5, cl, 3, 0.2); blob(42, 4, 8, 4, cl, 4, 0.2);
    P(22, 17, 38, 2, '#3e4458');
    // lightning bolt
    const B = '#fff3a0', b = '#ffd23f';
    spruces(31, -2, 66, 5, 7, ART.PAL.haze2, 103, 3);
    ground(30, 48, C.grass[1], [C.grass[0], C.grass[2]], 0.12, 19);
    spr(['...BBb', '..BBb.', '..BBb.', '.BBb..', '.BBBBb', '...BBb', '...Bb.', '..BBb.', '..Bb..', '.BB...', '.Bb...', 'BB....', 'B.....'], { B: '#fff3a0', b: '#ffd23f' }, 42, 19);
    // easel with forecast chart: rising red danger line over coloured bands
    line(6, 46, 9, 30, '#6a4426'); line(26, 46, 23, 30, '#6a4426'); line(16, 46, 16, 30, '#4a2e1a');
    P(4, 20, 25, 16, '#7a5430'); P(5, 21, 23, 14, '#f4f0e4'); P(5, 21, 23, 1, '#ffffff');
    for (let i = 0; i < 5; i++) P(6, 33 - i * 2.4, 21, 2, ['#cfe8c8', '#c8dcef', '#f6ecb8', '#f8d8b0', '#f4c0b8'][i]);
    const pts = [[7, 32], [11, 30], [14, 31], [18, 27], [22, 25], [26, 22]];
    for (let i = 1; i < pts.length; i++) line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], '#c8302a');
    // forecaster pointing at the chart
    person(HAIR, 32, 34, { hair: '#2a2a2a', skin: ['#c68a5a', '#9a6440'], shirt: ['#8a8ad8', '#5a5aa8'], pants: ['#3a3a5a', '#2a2a40'] });
    line(32, 39, 29, 35, '#8a8ad8'); px(28, 34, '#c68a5a');
    frame(C.frame);
  };

  const NIGHTSKY = ['#0c1230', '#141c42', '#1e2a56', '#2c3a66', '#4a4a6a'];
  const DARK = ['#0a1418', '#10201f', '#183028', '#204034', '#2a5040'];
  S.night = () => {                                  // night shift: a crew with headlamps works a glowing fire edge
    sky(NIGHTSKY, 0, 28);
    const r = rnd(61); for (let i = 0; i < 26; i++) px(Math.floor(r() * 64), Math.floor(r() * 20), r() < .4 ? '#ffffff' : '#8a9ad0');
    blob(12, 9, 5, 5, ['#d8d0a0', '#ece6c0', '#f8f4dc', '#ffffff']); for (let y = 3; y < 15; y++) for (let a = 6; a < 18; a++) if ((a - 14.5) ** 2 + (y - 7.5) ** 2 < 22) px(a, y, '#141c42');
    spruces(29, -2, 66, 6, 10, DARK, 31, 4);
    ground(28, 48, '#1a241e', ['#121a16', '#26342a'], 0.2, 5);
    fire(54, 34, 18, 8, 12); for (let y = 34; y < 40; y++) for (let a = 38; a < 64; a++) if (r() < .25) px(a, y, '#6a3418');
    [[8, 30], [23, 32]].forEach(([a, b], i) => {
      for (let k = 0; k < 15; k++) for (let v = -R(k * .28); v <= R(k * .28); v++) if ((k + v) % 2 === 0) px(a + 8 + k, b + 3 + v + R(k * .25), '#d8c878');
      person(i ? DIG : STAND, a, b, FF); P(a + 5, b + 2, 2, 1, '#ffffff');
    });
    line(31, 38, 34, 44, '#8a5a2e'); P(33, 44, 3, 2, '#b8bcc0');
    frame(C.frame);
  };
  S.coord = () => {                                  // coordinated attack: plane from above, crew from the side, one fire
    sky(C.skySmoke, 0, 28); smoke(40, 24, 48, 2, 5, 3, 6, C.smoke, 5);
    spruces(29, -2, 66, 5, 8, ART.PAL.haze1, 15, 4);
    ground(28, 48, C.grass[1], [C.grass[0], C.grass[2]], 0.12, 7);
    fire(39, 41, 16, 11, 9);
    const r = rnd(8); for (let y = 15; y < 32; y++) { const w = R(3 + (y - 15) * .5); for (let i = 0; i < w; i++) if (r() < .6) px(34 + i, y, r() < .4 ? C.water[4] : '#a8d8ea'); }
    scooper(12, 3);
    person(STAND, 6, 32, FF); person(DIG, 17, 33, FF); line(25, 39, 28, 45, '#8a5a2e'); P(27, 45, 3, 2, '#b8bcc0');
    [[56, 38], [57, 38]].forEach(([a, b]) => px(a, b, '#ffd23f'));
    person(STAND, 54, 32, { ...FF }, true);
    frame(C.frame);
  };
  S.monitor = () => {                                // managed wildfire: a small fire far across a lake, watched from a ridge
    sky(C.skyDay, 0, 24); smoke(46, 20, 52, 3, 5, 2, 5, C.smoke, 6);
    spruces(25, -2, 66, 5, 8, ART.PAL.haze2, 23, 3); fire(46, 25, 14, 5, 4);
    for (let y = 26; y < 36; y++) P(0, y, CW, 1, C.water[y < 29 ? 3 : y < 33 ? 2 : 1]);
    const r = rnd(9); for (let i = 0; i < 16; i++) P(Math.floor(r() * 60), 27 + Math.floor(r() * 8), 3, 1, C.water[3]); for (let i = 0; i < 9; i++) px(42 + Math.floor(r() * 9), 27 + Math.floor(r() * 5), '#f0a050');
    ground(36, 48, C.grass[2], [C.grass[1], C.grass[3]], 0.18, 8);
    person(STAND, 13, 31, { hair: '#3a2a1a', skin: ['#c68a5a', '#9a6440'], shirt: ['#5a9a6a', '#3a6a48'], pants: ['#4a4a3a', '#33332a'] });
    P(19, 33, 4, 2, '#2a2a2a'); px(23, 33, '#8fc8f0');
    P(27, 38, 1, 9, '#6a4426'); P(24, 35, 8, 5, '#efe4c8'); P(25, 36, 5, 1, '#6a6a6a'); P(25, 38, 4, 1, '#6a6a6a');
    frame(C.frame);
  };
  S.workday = () => {                                // community workday: neighbours rake around a cabin
    sky(C.skyDay, 0, 22); sun(54, 6, ['#f6e08a', '#faeeb0', '#fffbe0']);
    spruces(23, -2, 66, 6, 9, ART.PAL.haze2, 53, 4); ground(22, 48, C.grass[2], [C.grass[1], C.grass[3]], 0.15, 15);
    cabin(4, 16, ['#8ab0d0', '#5a80a8', '#3e5c80'], true);
    const p1 = { hair: '#5a3a22', skin: ['#e8c09a', '#b88a64'], shirt: ['#e05a8a', '#a83a62'], pants: ['#4a5a8a', '#343f62'] }, p2 = { hair: '#1a1210', skin: ['#7a5030', '#573820'], shirt: ['#f2c230', '#b88a18'], pants: ['#5a4a3a', '#3f3428'] };
    person(STAND, 33, 28, p1); line(41, 31, 45, 43, '#8a5a2e'); P(43, 43, 6, 1, '#c8a060');
    person(STAND, 52, 30, p2); line(52, 34, 48, 44, '#8a5a2e'); P(45, 44, 5, 1, '#c8a060');
    blob(40, 44, 5, 2, ['#5a4a24', '#7a6a34', '#9a8a4a', '#b0a060'], 5, .4);
    frame(C.frame);
  };
  S.foam = () => {                                   // foam injection: the bomber lays a white blanket over the trees
    sky(C.skyDay, 0, 28); spruces(29, -2, 66, 5, 8, ART.PAL.haze1, 17, 4);
    ground(28, 48, C.grass[1], [C.grass[0], C.grass[2]], 0.12, 9);
    spruces(44, 0, 66, 9, 14, SP, 33, 6);
    const r = rnd(27); for (let y = 17; y < 34; y++) { const w = R(8 + (y - 17) * 1.4); for (let i = 0; i < w; i++) if (r() < .45) px(24 + i - R((y - 17) * .2), y, r() < .5 ? '#ffffff' : '#dcecf4'); }
    for (let i = 0; i < 210; i++) { const a = 16 + Math.floor(r() * 40), b = 32 + Math.floor(r() * 13); P(a, b, 2, 1, r() < .6 ? '#ffffff' : '#cfe2ec'); }
    scooper(14, 5); frame(C.frame);
  };
  S.burnboss = () => {                               // burn boss with a checklist in front of a calm, low fire line
    sky(C.skyDay, 0, 26); spruces(27, -2, 66, 6, 10, ART.PAL.haze1, 81, 4);
    ground(26, 48, C.grass[2], [C.grass[1], C.grass[3], '#a89a4a'], 0.2, 10);
    P(0, 40, 36, 8, '#2a221c'); const r = rnd(5); for (let i = 0; i < 30; i++) px(Math.floor(r() * 36), 40 + Math.floor(r() * 8), '#5a4a3a');
    for (let i = 0; i < 8; i++) { const f = ART.flame(4 + (i % 3), i % 4); blit(f, 1 + i * 4, 41 - f.height); }
    person(STAND, 40, 29, FF); P(49, 27, 11, 14, '#6a4426'); P(50, 29, 9, 11, '#efe4c8'); P(52, 26, 5, 2, '#b8bcc0');
    for (let i = 0; i < 4; i++) { P(51, 31 + i * 2, 1, 1, '#3fae4a'); P(53, 31 + i * 2, 5, 1, '#8a8478'); }
    frame(C.frame);
  };

  S._fallback = () => {
    sky(C.skyDay, 0, 28);
    spruces(29, -2, 66, 5, 8, ART.PAL.haze1, 1, 4);
    ground(28, 48, C.grass[2], [C.grass[1], C.grass[3]], 0.12, 2);
    spruces(44, 4, 64, 10, 14, SP, 3, 8);
    frame(C.frame);
  };

  // One light for all pictures: deep teal in the shade, gold where the sun falls in from the upper left, darker corners.
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function light(d) {
    for (let y = 1; y < CH - 1; y++) for (let k = 1; k < CW - 1; k++) {
      const o = (y * CW + k) * 4, l = (d[o] * .3 + d[o + 1] * .59 + d[o + 2] * .11) / 255, dz = B4[(y & 3) * 4 + (k & 3)] / 16 - .5, shade = Math.pow(1 - l, 2) * .42;
      const u = (k + y * .62) / 26, ray = Math.max(0, Math.round((Math.max(0, Math.sin(u * 3.1 + .5)) * (1 - y / CH) * (1 - k / CW * .5) + dz * .3) * 4) / 4) * .2, corner = Math.max(0, Math.round((Math.pow(Math.hypot((k - CW / 2) / CW, (y - CH / 2) / CH) * 1.5, 3) + dz * .3) * 4) / 4) * .36;
      [[6, 255], [42, 226], [62, 150]].forEach(([dark, gold], j) => {
        let v = l * 255 + (d[o + j] - l * 255) * 1.16; v = (v - 118) * 1.1 + 118; v += (dark - v) * shade; v += (gold - v) * (ray + Math.max(0, l - .6) * .25); d[o + j] = Math.max(0, Math.min(255, v * (1 - corner)));
      });
    }
  }
  function render(g) {
    const key = S[g] && g !== '_fallback' ? g : '_fallback';
    if (cache[key]) return cache[key];
    const [c, cx] = ART.mk(CW, CH);
    const prev = x; x = cx;
    try { S[key](); }
    catch (e) { if (typeof console !== "undefined") console.warn("CARDART " + g + ": " + e.message); cx.clearRect(0, 0, CW, CH); x = cx; S._fallback(); }
    finally { x = prev; }
    // some scenes leave a see-through strip between the tree line and the ground: let the ground below grow up into it
    const im = cx.getImageData(0, 0, CW, CH), d = im.data;
    for (let k = 0; k < CW; k++) for (let y = CH - 2; y >= 0; y--) { const o = (y * CW + k) * 4, b = o + CW * 4; if (d[o + 3] < 255 && d[b + 3] === 255) for (let i = 0; i < 4; i++) d[o + i] = d[b + i]; }
    light(d);
    cx.putImageData(im, 0, 0);
    return cache[key] = c;
  }

  // the vehicles and people of the card pictures, as stand-alone sprites for the animations on the map
  const SPR = {
    scooper: [26, 12, () => scooper(0, 0)], tanker: [33, 12, () => tanker(0, 0)], dozer: [20, 11, () => dozer(0, 0)], car: [12, 7, body => car(0, 0, body)],
    stand: [7, 12, o => person(STAND, 0, 0, o)], kid: [7, 9, o => person(KID, 0, 0, o)], back: [7, 12, o => person(BACK, 0, 0, o)], dig: [9, 12, o => person(DIG, 0, 0, o)],
    walk: [8, 12, o => person(WALK, 0, 0, o)], pass: [8, 12, o => person(PASS, 0, 0, o)]
  };
  const HAIRED = { stand: 'hair' };
  SPR.hair = [7, 12, o => person(HAIR, 0, 0, o)];
  function sprite(name, o, flip) {
    if (o && !o.hat && HAIRED[name]) name = HAIRED[name];
    const key = 'spr' + name + (o ? JSON.stringify(o) : '') + !!flip;
    if (cache[key]) return cache[key];
    const [w, h, fn] = SPR[name], [c, cx] = ART.mk(w, h), prev = x;
    x = cx; if (flip) { cx.translate(w, 0); cx.scale(-1, 1); }
    try { fn(o); } finally { x = prev; }
    return cache[key] = c;
  }

  return {
    W: CW, H: CH, sprite,
    draw(canvas, g) {
      canvas.width = CW; canvas.height = CH;
      const c = canvas.getContext('2d'); c.imageSmoothingEnabled = false;
      c.clearRect(0, 0, CW, CH);
      c.drawImage(render(g), 0, 0);
      return canvas;
    },
    ids: Object.keys(S).filter(k => k[0] !== '_')
  };
})();
