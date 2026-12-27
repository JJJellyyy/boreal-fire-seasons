// ---------- Boreal Fire Seasons: portraits of the experts who join you ----------
// 48 x 48 pixel art, drawn in code. The people stand for a job and carry no real names.
// Shapes are described on a 64 x 64 sheet and sampled at 48 x 48; eyes, nose, mouth, glasses and beards are placed pixel by pixel.
// Every figure is built from shaded shapes (light from the upper left, cool shadows, a coloured rim light from the scene
// behind them), then gets a dark outline. PORTRAITS.get('pilot') returns a cached canvas.

const PORTRAITS = (() => {
  const N = 48, U = 64, K = N / U, cache = {}, { mk, srand } = ART;
  // skin: [deep shadow, shadow, base shade, base, light, highlight]
  const SKIN = {
    fair: ['#5e2c3c', '#9c5550', '#cf8a6c', '#ebb38e', '#f9d0ac', '#ffe8cc'], tan: ['#4a2430', '#844538', '#b3714c', '#d69a6a', '#ebba8a', '#fad8ac'],
    olive: ['#44242c', '#7a4434', '#a56c48', '#c48e62', '#dcae80', '#efcda2'], brown: ['#301820', '#5a2e28', '#824a34', '#a56643', '#c08458', '#dcaa7c'],
    dark: ['#1e1018', '#3c2020', '#5a3228', '#784834', '#946046', '#b98262'], deep: ['#180c14', '#301a1c', '#482820', '#62392a', '#7e4e38', '#a4704e']
  };
  const HAIR = {
    black: ['#0c0a12', '#1a1620', '#2c2632', '#463e4c', '#6a6070'], brown: ['#1c0e12', '#3a2018', '#5a3422', '#7e4e30', '#a87448'], auburn: ['#2a0e12', '#58201a', '#8a3a20', '#b45a2c', '#dc8848'],
    blond: ['#4a3020', '#8a6232', '#bc9048', '#e0ba6a', '#f8e09c'], grey: ['#2e323c', '#565c66', '#868c94', '#b2b8bc', '#dce0e0'], silver: ['#3e4450', '#747c88', '#a4acb4', '#ccd2d6', '#f2f4f4']
  };
  const CLOTH = {
    blue: ['#101e38', '#1c3660', '#2c5490', '#4478bc', '#74a4dc'], teal: ['#0c2a2e', '#164a4c', '#266c6a', '#42928a', '#76bcae'], red: ['#340f18', '#641c22', '#982e2c', '#c44c3a', '#e67c5a'],
    yellow: ['#4a2a10', '#8a5814', '#c48a1c', '#ecb82c', '#ffe06c'], green: ['#10241c', '#1e402c', '#325f3c', '#4e8450', '#80b070'], navy: ['#0a1020', '#161f38', '#263254', '#3c4c74', '#6074a0'],
    plum: ['#20142e', '#3c2650', '#5c3e78', '#8060a0', '#ac8cc8'], white: ['#5a6478', '#8c98a8', '#b8c4ce', '#dce4e8', '#ffffff'], orange: ['#4a1a0c', '#8c3a10', '#cc6018', '#f28a2a', '#ffb862'], khaki: ['#30281c', '#584a30', '#80704a', '#a89668', '#ccbc8c'], grey: ['#1c2028', '#343a44', '#525a66', '#788290', '#a4aeb8']
  };
  const DARK = '#120c16', BAY = [0, 2, 3, 1];

  function make(paint) {
    const [c, x] = mk(N, N), back = new Array(N * N).fill('#000000'), fig = new Array(N * N).fill(null);
    const inb = (px, py) => px >= 0 && py >= 0 && px < N && py < N;
    const A = {
      r: srand(7),
      put(buf, x, y, w, h, col) { const x0 = Math.round(x * K), y0 = Math.round(y * K), x1 = Math.max(x0 + 1, Math.round((x + w) * K)), y1 = Math.max(y0 + 1, Math.round((y + h) * K)); for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) if (inb(i, j)) buf[j * N + i] = col; },
      bg(x, y, w, h, col) { A.put(back, x, y, w, h, col); },
      px(x, y, w, h, col) { A.put(fig, x, y, w, h, col); },
      dot(x, y, w, h, col) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (inb(i, j)) fig[j * N + i] = col; },   // real pixels
      raw: (x, y) => inb(x, y) ? fig[y * N + x] : null,
      at: (x, y) => A.raw(Math.floor(x * K), Math.floor(y * K)),
      // vertical bands from cols, dithered where they meet
      sky(cols, a = 0, b = U) { const y0 = Math.round(a * K), y1 = Math.round(b * K); for (let y = y0; y < y1; y++) for (let X = 0; X < N; X++) { const f = (y - y0) / (y1 - y0) * cols.length - .5, i = Math.floor(f), d = (BAY[(y & 1) * 2 + (X & 1)] + .5) / 4; back[y * N + X] = cols[Math.max(0, Math.min(cols.length - 1, f - i > d ? i + 1 : i))]; } },
      // a shaded region: inside(x, y) gives null or [nx, ny] (surface direction, -1..1). tex adds to the light value
      shape(inside, ramp, o = {}) {
        const put = o.back ? back : fig;
        for (let y = 0; y < N; y++) for (let X = 0; X < N; X++) {
          const u = (X + .5) / K, t = (y + .5) / K, q = inside(u, t); if (!q) continue;
          const nx = q[0], ny = q[1], nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          let v = (-.56 * nx - .46 * ny + .69 * nz) * .5 + .42 + (o.bias || 0) + (o.tex ? o.tex(Math.floor(u), Math.floor(t), nx, ny) : 0);
          v = v * ramp.length + (BAY[(y & 1) * 2 + (X & 1)] / 4 - .375) * (o.dither ?? .22);
          put[y * N + X] = ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v)))];
        }
      },
      ball(cx, cy, rx, ry, ramp, o) { A.shape((X, Y) => { const a = (X - cx) / rx, b = (Y - cy) / ry; return a * a + b * b <= 1 && (!o || !o.clip || o.clip(X, Y)) ? [a, b] : null; }, ramp, o); },
      line(x0, y0, x1, y1, col, w = 1, toBack) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * K)); for (let i = 0; i <= n; i++) (toBack ? A.bg : A.px)(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, w, 1, col); }
    };
    const rim = paint(A) || {};
    // rim light on the side away from the sun, then the outline
    const out = fig.slice();
    for (let y = 0; y < N; y++) for (let X = 0; X < N; X++) {
      const i = y * N + X; if (!fig[i]) continue;
      if (rim.col && X > N / 2 && inb(X + 1, y) && !fig[i + 1] && y > (rim.from || 0) * K) out[i] = rim.col;
    }
    for (let y = 0; y < N; y++) for (let X = 0; X < N; X++) { const i = y * N + X; if (fig[i]) continue; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => A.raw(X + a, y + b))) out[i] = DARK; }
    for (let i = 0; i < N * N; i++) { x.fillStyle = out[i] || back[i]; x.fillRect(i % N, Math.floor(i / N), 1, 1); }
    return c;
  }

  // ---------- parts of a person ----------
  const CX = 31, TOP = 15, CHIN = 44;   // the head looks slightly to the left, toward the light
  function body(A, ramp, o = {}) {
    const w = o.w || 25, y0 = o.y || 50;
    A.shape((X, Y) => { const d = Math.abs(X - 32), e = Y - y0 - Math.pow(d / w, 2.6) * 9 - (d < 7 ? 0 : 0); return e >= 0 && d < w + 2 + (Y - y0) * .25 ? [(X - 32) / (w + 6), Math.max(-.9, -.75 + e * .09)] : null; }, ramp, { bias: .0, tex: (X, Y) => (Math.sin(X * .55 + Y * .2) > .93 ? -.14 : 0) });
  }
  function neck(A, s, w = 6) { A.shape((X, Y) => Y > 38 && Y < 54 && Math.abs(X - 32) < w + Math.max(0, Y - 47) * .9 ? [(X - 32) / (w + 3), .1] : null, s, { bias: -.14, tex: (X, Y) => Y < 48 && X > 27 ? -.17 : 0 }); }
  // face outline: round forehead, cheekbones, and a jaw that narrows to the chin. jaw: 0 soft .. 1 square
  function halfW(Y, f) { const m = 31; if (Y < m) return f.w * Math.sqrt(Math.max(0, 1 - Math.pow((m - Y) / (m - TOP), 2.3))); const t = (Y - m) / (f.chin - m); return t > 1 ? 0 : f.w * (1 - t * (.16 + .12 * (1 - f.jaw))) * Math.pow(1 - Math.pow(t, 3.4 + f.jaw * 1.6), .55); }
  function head(A, s, o = {}) {
    const f = { w: o.w || 11.5, jaw: o.jaw ?? .4, chin: o.chin || CHIN };
    if (!o.noEars) for (const sd of [-1, 1]) A.ball(32 + sd * (f.w + .3), 32.5, 2.3, 3.8, s, { bias: sd > 0 ? -.24 : -.02 });
    A.shape((X, Y) => { const h = halfW(Y, f); if (Y < TOP || Y > f.chin || Math.abs(X - 32) > h) return null; return [(X - 32) / (h + 1.6) * .95, (Y - 31) / 17]; }, s, {
      bias: .03, tex: (X, Y) => {
        const dx = X - CX; let v = 0;
        if (Y >= 28 && Y <= 32 && Math.abs(Math.abs(dx) - 5) < 3.4) v -= .1;                               // eye sockets
        if (Y >= 34 && Y <= 37 && Math.abs(dx + 7) < 2.6) v += .07;                                         // lit cheekbone
        if (Y > 41 && Math.abs(dx) < 3) v += .05; if (Y === 41 && Math.abs(dx) < 4) v -= .06;             // chin
        return v;
      } });
    return f;
  }
  const FX = 23;   // middle of the face in real pixels
  function eyes(A, s, o = {}) {
    const y = 22, iris = o.iris || '#4a2e1e', br = o.brow || '#2a1a18';
    for (const sd of [-1, 1]) {
      const x = FX + (sd < 0 ? -6 : 2), out = sd < 0 ? x - 1 : x + 4;
      A.dot(x, y, 4, 1, '#1c1016'); if (o.lash) A.dot(out, y, 1, 1, '#1c1016');
      A.dot(x, y + 1, 4, 2, '#f4ece4'); A.dot(x + 1, y + 1, 2, 2, iris); A.dot(x + 2, y + 1, 1, 2, '#140c10'); A.dot(x + 1, y + 1, 1, 1, '#ffffff'); if (!o.wide) A.dot(sd < 0 ? x : x + 3, y + 2, 1, 1, s[2]);
      if (o.age) { A.dot(x + 1, y + 3, 2, 1, s[2]); A.dot(out, y + 2, 1, 1, s[2]); }
      A.dot(sd < 0 ? x : x - 0, y - 2, 4, 1, br); A.dot(out, y - 1, 1, 1, br); if (o.thick) A.dot(sd < 0 ? x : x + 2, y - 1, 2, 1, br);
    }
  }
  function nose(A, s, o = {}) {
    const y = 28, w = o.wide ? 1 : 0;
    A.dot(FX - 1, 24, 1, 3, s[4]); A.dot(FX, 24, 1, 3, s[2]); A.dot(FX - 1, y - 1, 1, 1, s[5]);
    A.dot(FX - 2 - w, y, 4 + w * 2, 1, s[2]); A.dot(FX - 2, y, 1, 1, s[1]); A.dot(FX + 1, y, 1, 1, s[1]);
  }
  function mouth(A, s, o = {}) {
    const y = 30, lip = o.lip || s[1];
    if (o.big) { A.dot(FX - 5, y - 1, 1, 1, s[1]); A.dot(FX + 4, y - 1, 1, 1, s[1]); A.dot(FX - 4, y, 8, 1, '#4a1c24'); A.dot(FX - 3, y, 6, 1, '#fff8f0'); A.dot(FX - 3, y + 1, 6, 1, '#4a1c24'); A.dot(FX - 2, y + 1, 4, 1, '#e8dcd4'); A.dot(FX - 2, y + 2, 4, 1, lip); }
    else if (o.grin) { A.dot(FX - 4, y - 1, 1, 1, s[1]); A.dot(FX + 3, y - 1, 1, 1, s[1]); A.dot(FX - 3, y, 6, 1, '#3a141c'); A.dot(FX - 2, y, 4, 1, '#fff8f0'); A.dot(FX - 2, y + 1, 4, 1, lip); }
    else { A.dot(FX - 3, y - 1, 1, 1, s[1]); A.dot(FX + 2, y - 1, 1, 1, s[1]); A.dot(FX - 2, y, 4, 1, '#6a2830'); A.dot(FX - 1, y + 1, 2, 1, lip); }
    if (o.age) { A.dot(FX - 5, y - 2, 1, 2, s[2]); A.dot(FX + 4, y - 2, 1, 2, s[1]); }
  }
  // stubble or a short beard over the lower face. where(d, y): d = distance from the middle of the face
  function beard(A, s, cols, where) { for (let y = 27; y < 35; y++) for (let x = 13; x < 35; x++) { const i = s.indexOf(A.raw(x, y)); if (i > 0 && where(Math.abs(x + .5 - FX), y)) { const c = cols((x + y) % 2, i); if (c) A.dot(x, y, 1, 1, c); } } }
  // hair: a mask, shaded as a rounded mass, with strands that follow dir(x, y)
  function hair(A, ramp, inside, o = {}) {
    const f = o.freq || 1.25, cx = o.cx || 32, cy = o.cy || 24;
    A.shape((X, Y) => inside(X, Y) ? [Math.max(-.92, Math.min(.92, (X - cx) / (o.rx || 17))), Math.max(-.92, Math.min(.92, (Y - cy) / (o.ry || 20)))] : null, ramp, { bias: o.bias ?? -.04, dither: .1, tex: (X, Y) => { const u = o.dir ? o.dir(X, Y) : (X - cx) * 1.1 / Math.max(.35, 1 - Math.pow((Y - cy) / 30, 2)); return Math.sin(u * f) * .1 + Math.sin(u * f * 2.3 + 1) * .07; } });
  }
  const el = (cx, cy, rx, ry) => (X, Y) => ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 <= 1;
  // hairline: y of the lower edge of the fringe at x
  const crown = (edge, rx = 14.2, top = 10.5, low = 32) => (X, Y) => { const d = Math.abs(X - 32) / rx; if (d > 1 || Y < top || Y > low) return false; return Y >= top + 13 * (1 - Math.sqrt(1 - d * d)) && Y < edge(X); };
  function glasses(A, col, lens) {
    for (const x of [FX - 7, FX + 1]) { if (lens) { A.dot(x + 1, 22, 4, 3, lens[0]); A.dot(x + 1, 22, 4, 1, lens[1]); A.dot(x + 1, 22, 1, 1, '#ffffff'); } A.dot(x + 1, 21, 4, 1, col); A.dot(x + 1, 25, 4, 1, col); A.dot(x, 22, 1, 3, col); A.dot(x + 5, 22, 1, 3, col); }
    A.dot(FX - 1, 22, 2, 1, col); A.dot(FX - 9, 22, 2, 1, col); A.dot(FX + 7, 22, 2, 1, col);
  }
  // ---------- things in the background ----------
  function firs(A, y, h, cols, seed, gap = 6) { const r = srand(seed); for (let x = -2; x < U + 4; x += gap * (.6 + r() * .8)) { const hh = h * (.65 + r() * .5); for (let j = 0; j < hh; j++) { const w = Math.floor((j % 4 + 1) * .5 + j / hh * hh * .22); A.bg(x - w, y - hh + j, w * 2 + 1, 1, cols[0]); A.bg(x - w, y - hh + j, Math.max(1, w), 1, cols[1]); } } A.bg(0, y, U, U - y, cols[0]); }
  function puffs(A, list, cols) { for (const [x, y, r] of list) A.ball(x, y, r, r * .72, cols, { back: true, dither: .5 }); }
  const lapels = (A, shirt, tie) => { for (let j = 0; j < 14; j++) { const w = Math.max(0, 6 - j * .45); A.px(32 - w, 50 + j, w * 2, 1, j < 1 ? shirt[2] : shirt[3]); } if (tie) { A.px(31, 51, 3, 2, tie[3]); for (let j = 0; j < 11; j++) A.px(31 - (j > 4 ? 0 : 0), 53 + j, 2 + (j > 3), 1, tie[j % 4 === 3 ? 4 : 2]); } };
  const collar = (A, ramp) => { for (let j = 0; j < 7; j++) { A.px(25 - j * .3, 47 + j, 5 - j * .4, 1, ramp[j < 1 ? 4 : 3]); A.px(34 + j * .5, 47 + j, 5 - j * .4, 1, ramp[j < 1 ? 3 : 2]); } A.px(30 - 1, 53, 1, 1, ramp[1]); };

  // ---------- the people ----------
  const WHO = {
    lightres(A) {   // storm behind him; brown curls, a big smile with stubble, green field jacket
      A.sky(['#171a36', '#22284c', '#343c68', '#4e5684', '#74749a']);
      puffs(A, [[8, 8, 13], [26, 5, 15], [50, 9, 17], [62, 16, 10], [2, 16, 8]], ['#14162c', '#22263f', '#343a58', '#4c5272', '#6c7290']);
      for (const [p, c, w] of [[[54, 14, 51, 21, 55, 25, 52, 33, 55, 37, 53, 50], '#8a8cf0', 3], [[55, 14, 52, 21, 56, 25, 53, 33, 56, 37, 54, 50], '#fffbe0', 1]]) for (let i = 0; i + 3 < p.length; i += 2) A.line(p[i], p[i + 1], p[i + 2], p[i + 3], c, w, true);
      A.line(56, 25, 62, 32, '#b8b8ff', 1, true); firs(A, 55, 15, ['#101828', '#1a2438'], 5);
      const s = SKIN.tan, h = HAIR.brown;
      neck(A, s, 7); body(A, CLOTH.green, { w: 26 }); for (let j = 0; j < 6; j++) A.px(27 + j * .6, 49 + j, 10 - j * 1.2, 1, CLOTH.navy[2]); collar(A, CLOTH.green); A.px(31, 55, 2, 9, '#c8ccd4'); A.px(41, 56, 8, 5, CLOTH.green[1]); A.px(41, 56, 8, 1, CLOTH.green[4]);
      head(A, s, { jaw: .55, w: 11.6 }); eyes(A, s, { iris: '#5a4028', brow: h[1], thick: 1 }); nose(A, s);
      beard(A, s, (d, i) => d ? null : i > 2 ? '#b88058' : '#74402e', (d, y) => y > 31 || d > 6 || y === 29 && d < 4); mouth(A, s, { big: 1, lip: '#b0584c' });
      const curls = [[19, 22, 4], [18, 17, 4.5], [22, 12.5, 5], [28, 10, 5.5], [35, 9.5, 5.5], [41, 12, 5], [45, 17, 4.5], [45.5, 23, 4], [25, 17, 4.5], [31, 15, 4.5], [37, 15.5, 4.5], [42, 19, 4], [18.5, 27, 2.6], [45.5, 28, 2.6]];
      hair(A, h, crown(X => 20 + Math.sin(X * .9) * 1.2 + (Math.abs(X - 32) > 10.5 ? 8 : 0), 14.5, 9), { dir: X => X * .6 });
      for (const [x, y, r] of curls) A.ball(x, y, r, r * .92, h, { bias: x > 38 ? -.16 : x > 30 ? -.06 : .02, dither: .1, tex: (X, Y) => { const d = Math.hypot(X + .5 - x, Y + .5 - y) / r; return d > .8 ? -.2 : d < .35 ? -.06 : .06; } });
      return { col: '#a8a4ff', from: 10 };
    },
    forecaster(A) {   // a satellite-style weather map with pressure lines and a front
      A.sky(['#12344a', '#174258', '#1c5068']); A.ball(12, 50, 22, 24, ['#1e5a48', '#24664e', '#2c7656'], { back: true }); A.ball(62, 14, 15, 13, ['#1e5a48', '#24664e', '#2c7656'], { back: true });
      for (const [cx, cy, r] of [[50, 20, 6], [50, 20, 11], [50, 20, 16], [50, 20, 22], [8, 12, 6], [8, 12, 11]]) for (let a = 0; a < 6.283; a += .06) A.bg(cx + Math.cos(a) * r * 1.15, cy + Math.sin(a) * r * .85, 1, 1, '#7ab4c4');
      A.bg(48, 17, 2, 7, '#ff6a5a'); A.bg(48, 23, 5, 1, '#ff6a5a'); A.bg(6, 9, 1, 7, '#8fd3ff'); A.bg(9, 9, 1, 7, '#8fd3ff'); A.bg(6, 12, 4, 1, '#8fd3ff');
      for (let i = 0; i < 12; i++) { const x = 2 + i * 1.4, y = 28 + i * 2.6; A.bg(x, y, 2, 3, '#5fb4ff'); if (i % 3 === 1) A.bg(x + 2, y, 2, 2, '#5fb4ff'); }
      const s = SKIN.dark, h = HAIR.black;
      hair(A, h, (X, Y) => el(32, 28, 19, 19)(X, Y) || el(17, 38, 7, 10)(X, Y) || el(47, 38, 7, 10)(X, Y), { rx: 22, ry: 26, bias: -.02, dither: .9, dir: (X, Y) => Math.sin(X * 1.1) * 3 + Math.sin(Y * 1.2) * 3 });   // full natural curls
      neck(A, s); body(A, CLOTH.plum); lapels(A, CLOTH.white); for (let j = 0; j < 14; j++) { A.px(24 + j * .45, 49 + j, 3, 1, CLOTH.plum[3]); A.px(37 - j * .45, 49 + j, 3, 1, CLOTH.plum[1]); }
      head(A, s, { jaw: .15, w: 11.3, noEars: 1 }); eyes(A, s, { iris: '#3a2016', brow: '#140c12', lash: 1, up: 0 }); nose(A, s, { wide: 1 }); mouth(A, s, { grin: 1, lip: '#a8484c' });
      hair(A, h, crown(X => 20 + Math.sin(X * 1.3) * .8 + Math.pow(Math.abs(X - 32) / 10, 3) * 5), { dither: .9, dir: (X, Y) => Math.sin(X * 1.1) * 3 + Math.sin(Y * 1.2) * 3 });
      A.px(20, 38, 1, 1, '#ffe06c'); A.px(19, 39, 2, 2, '#ecb82c'); A.px(43, 38, 1, 1, '#ecb82c'); A.px(43, 39, 2, 2, '#c48a1c'); return { col: '#5a9ab0', from: 10 };
    },
    keeper(A) {   // evening light, a low, calm grass fire behind her; two long braids, work shirt, beaded earrings
      A.sky(['#4a3a62', '#8a5068', '#c8705a', '#eca058', '#f8cc7c'], 0, 46); firs(A, 42, 16, ['#3a2a3c', '#4a3644'], 9, 7); A.bg(0, 44, U, 20, '#6a5230'); for (let x = 0; x < U; x++) { A.bg(x, 44 - A.r() * 3, 1, 4, A.r() < .5 ? '#8a6c38' : '#a88644'); }
      for (let x = 0; x < U; x += 3) { const h = 3 + A.r() * 5; A.bg(x, 50 - h, 2, h, '#e8541a'); A.bg(x, 51 - h * .7, 2, h * .7, '#ff9a2a'); A.bg(x, 51 - h * .35, 1, h * .35, '#ffe27a'); } A.bg(0, 51, U, 13, '#2a201c');
      puffs(A, [[6, 34, 5], [10, 27, 4], [56, 32, 6], [60, 24, 5]], ['#9a7078', '#b88884', '#d4a894', '#ecc8a8']);
      const s = SKIN.olive, h = HAIR.black;
      neck(A, s); body(A, CLOTH.red); collar(A, CLOTH.red); A.px(31, 54, 1, 10, CLOTH.red[1]); for (const y of [56, 61]) A.px(32, y, 1, 1, '#f0e0b8');
      for (let y = 51; y < 64; y += 5) for (let x = 6; x < 60; x += 6) if (A.at(x, y) && A.at(x + 1, y)) A.px(x, y, 2, 1, CLOTH.red[1]);   // plaid
      for (let x = 9; x < 58; x += 6) for (let y = 48; y < 64; y++) if (CLOTH.red.includes(A.at(x, y))) A.px(x, y, 1, 1, CLOTH.red[Math.max(0, CLOTH.red.indexOf(A.at(x, y)) - 1)]);
      head(A, s, { jaw: .3, w: 11.4 }); eyes(A, s, { iris: '#3a2016', brow: '#1a1418', lash: 1, age: 1 }); nose(A, s, { wide: 1 }); mouth(A, s, { lip: '#a4524a', shine: '#cc7e68' });
      hair(A, h, crown(X => 17 + Math.pow(Math.abs(X - 31.5), 1.5) * .2 + (Math.abs(X - 32) > 11 ? 8 : 0), 14.2, 11), { dir: X => (X - 31.5) * 1.6 }); A.px(31, 11, 1, 6, h[0]);
      for (const x of [16, 45]) for (let j = 0; j < 7; j++) { const y = 32 + j * 4; A.ball(x + 1.5, y + 2, 3, 2.7, h, { bias: x > 30 ? -.14 : .04, tex: (X, Y) => (X + Y) % 3 === 0 ? .1 : 0 }); } for (const x of [15, 44]) { A.px(x, 58, 5, 1, '#e8f0f0'); A.px(x, 59, 5, 1, '#3aa0a8'); A.px(x, 60, 5, 1, '#f2c230'); }
      return { col: '#ffb060', from: 12 };
    },
    ialead(A) {   // hard hat, yellow fire shirt, stubble; smoke and fire glow behind
      A.sky(['#5c4a52', '#7a5a54', '#a06c50', '#cc8044', '#ee9c40']); puffs(A, [[10, 10, 12], [28, 4, 13], [52, 8, 15], [60, 22, 9], [4, 24, 8]], ['#3a3038', '#54464a', '#72605c', '#94806f', '#b8a288']); firs(A, 56, 22, ['#241a22', '#34242a'], 3, 7);
      for (let x = 44; x < 64; x += 3) { const h = 6 + A.r() * 13; A.bg(x, 56 - h, 3, h, '#e0401a'); A.bg(x, 57 - h * .7, 2, h * .7, '#ff8a24'); A.bg(x, 57 - h * .35, 2, h * .35, '#ffe06a'); }
      const s = SKIN.fair, h = HAIR.auburn;
      neck(A, s, 7); body(A, CLOTH.yellow, { w: 27 }); collar(A, CLOTH.yellow); A.px(31, 54, 1, 10, CLOTH.yellow[1]);
      for (const x of [15, 46]) { for (let y = 50; y < 64; y++) A.px(x + (x < 30 ? (y - 50) * .25 : -(y - 50) * .25), y, 4, 1, y % 4 ? '#3a4048' : '#525a66'); } A.px(43, 56, 6, 8, '#1c2028'); A.px(44, 57, 4, 2, '#58c068'); A.px(47, 50, 1, 6, '#1c2028');   // harness and radio
      head(A, s, { jaw: 1, w: 12 }); eyes(A, s, { iris: '#3f78a8', brow: h[1], thick: 1 }); nose(A, s); mouth(A, s, { age: 1 });
      beard(A, s, (d, i) => d ? null : i > 2 ? '#c07a54' : '#7a4034', (d, y) => y > 31 || d > 6 || y === 29 && d < 4);   // stubble
      A.px(20, 25, 2, 6, h[2]); A.px(42, 25, 2, 6, h[1]);
      A.shape((X, Y) => el(32, 21, 15, 14)(X, Y) && Y < 23 ? [(X - 32) / 16, (Y - 20) / 13] : null, CLOTH.red); A.shape((X, Y) => Math.abs(X - 31.5) < 18 - Math.abs(Y - 23) && Y >= 22 && Y < 25 ? [(X - 32) / 20, -.3 + (Y - 23) * .4] : null, CLOTH.red);
      A.px(16, 25, 32, 1, s[1]); A.px(30, 7, 3, 14, CLOTH.red[4]); A.px(33, 7, 1, 14, CLOTH.red[1]); A.px(27, 16, 9, 5, '#f4ece0'); A.px(28, 17, 7, 3, '#ff7a1a'); A.px(31, 17, 1, 3, '#ffe06a');
      return { col: '#ff9a3a', from: 8 };
    },
    peatsci(A) {   // misty bog with cotton grass; sun hat, box braids, waders strap, a peat core in hand
      A.sky(['#7ab0b8', '#9cc8c4', '#c4dccc', '#e4ead0'], 0, 40); firs(A, 34, 10, ['#6a9490', '#7aa29a'], 12, 8); A.bg(0, 36, U, 28, '#6a7a44'); for (let i = 0; i < 9; i++) { const y = 38 + i * 3, x = (i * 23) % 60; A.bg(x - 6, y, 12 + i, 2, '#3f6470'); A.bg(x - 4, y, 7, 1, '#a8ccd0'); } for (let i = 0; i < 26; i++) { const x = A.r() * U, y = 38 + A.r() * 24; A.bg(x, y - 4, 1, 5, '#94944e'); A.bg(x, y - 5, 1, 1, '#ffffff'); A.bg(x + 1, y - 4, 1, 1, '#e8e8dc'); }
      const s = SKIN.deep, h = HAIR.black;
      hair(A, h, (X, Y) => Y > 22 && Y < 50 && Math.abs(X - 32) < 16 - Math.max(0, Y - 40) * .4 && Math.abs(X - 32) > 6, { freq: 2, dir: X => X * 1.2, bias: -.02, ry: 40 });
      neck(A, s); body(A, CLOTH.teal); for (let j = 0; j < 9; j++) A.px(27 + j * .5, 49 + j, 10 - j, 1, CLOTH.white[j < 1 ? 2 : 3]); for (const x of [18, 42]) for (let y = 48; y < 64; y++) if (A.at(x, y)) A.px(x, y, 4, 1, CLOTH.khaki[x < 30 ? 3 : 2]); A.px(18, 58, 4, 2, '#d8dce0'); A.px(42, 58, 4, 2, '#a8b0b8');
      head(A, s, { jaw: .2, w: 11.2, noEars: 1 }); eyes(A, s, { iris: '#2e1a14', brow: '#0e080c', lash: 1 }); nose(A, s, { wide: 1 }); mouth(A, s, { grin: 1, lip: '#8e3e44' });
      for (const x of [18, 21, 42, 45]) for (let y = 26; y < 51; y++) A.px(x, y, 2, 1, h[(y % 3 === 0 ? 1 : 3) - (x > 30 ? 1 : 0)]); for (const x of [18, 42]) A.px(x, 47, 2, 2, '#f2c230');
      A.shape((X, Y) => el(32, 21, 13.5, 13)(X, Y) && Y < 21 ? [(X - 32) / 15, (Y - 19) / 13] : null, CLOTH.khaki); A.px(18, 18, 28, 3, CLOTH.teal[2]); A.px(18, 18, 10, 1, CLOTH.teal[3]);
      A.shape((X, Y) => el(32, 22.5, 22, 3.6)(X, Y) ? [(X - 32) / 24, (Y - 22) / 6] : null, CLOTH.khaki); for (let x = 20; x < 44; x++) if (s.includes(A.at(x, 26))) A.px(x, 26, 1, 1, s[1]);
      return { col: '#cfe8d8', from: 10 };
    },
    smartco(A) {   // a cabin with a cleared yard; grey hair and beard, vest over a shirt
      A.sky(['#5a9cd0', '#82b8de', '#b0d4e8', '#d8e8e4'], 0, 44); firs(A, 38, 17, ['#2c5a40', '#3c7050'], 21, 7); A.bg(0, 40, U, 24, '#7cac50'); for (let i = 0; i < 40; i++) A.bg(A.r() * U, 41 + A.r() * 22, 2, 1, i % 2 ? '#8ec060' : '#6a9a44');
      A.bg(43, 28, 20, 14, '#a8734a'); for (let y = 29; y < 42; y += 2) A.bg(43, y, 20, 1, '#8a5a36'); for (let j = 0; j < 9; j++) A.bg(41 + (8 - j), 19 + j, 30, 1, j % 3 === 2 ? '#36558a' : '#4a6fa8'); A.bg(54, 32, 6, 5, '#ffe27a'); A.bg(56, 32, 1, 5, '#5e3820'); A.bg(1, 38, 12, 2, '#d0a878'); A.bg(2, 34, 1, 8, '#b8905e'); A.bg(9, 34, 1, 8, '#b8905e');
      const s = SKIN.tan, h = HAIR.grey;
      neck(A, s, 7); body(A, CLOTH.white, { w: 26 }); for (const sd of [-1, 1]) A.shape((X, Y) => { const d = (X - 32) * sd; return A.at(Math.floor(X), Math.floor(Y)) && Y > 47 && d > 3 + (60 - Y) * .3 && d < 19 ? [(X - 32) / 26, -.3] : null; }, CLOTH.orange); collar(A, CLOTH.white); for (const x of [14, 42]) A.px(x, 57, 8, 2, '#f8f4d0');
      head(A, s, { jaw: .8, w: 12 }); eyes(A, s, { iris: '#4a5a6a', brow: h[1], thick: 1, age: 1 }); nose(A, s);
      hair(A, h, (X, Y) => { const d = Math.abs(X - 31.5); return Y > 33 && Y < 47.5 - d * d * .035 && d < 12.2 - Math.max(0, Y - 40) * .7 && (d > 9.2 - Math.max(0, Y - 35) * 1.1 || Y > 41.5) || Y >= 38 && Y < 40 && d < 5.5; }, { cy: 38, ry: 14, dir: (X, Y) => X * 1.5 + Y * .5 }); mouth(A, s, {}); A.px(CX - 4, 39, 9, 1, h[3]); A.px(CX - 1, 39, 3, 1, h[2]);
      hair(A, h, crown(X => X < 27 ? 20 + (27 - X) * .5 + (X < 21 ? 9 : 0) : 17.5 + (X - 27) * .22 + (X > 42.5 ? 11 : 0), 13.6, 10.5), { dir: (X, Y) => (X - 24) * .55 + Y * 1.3 });
      return { col: '#f4f0d0', from: 12 };
    },
    pilot(A) {   // cockpit: window frame, lake and sky; headset and aviator glasses, flight jacket
      A.sky(['#3f8ed0', '#68aae0', '#98c8ec', '#cfe6f0'], 0, 34); puffs(A, [[10, 14, 8], [18, 17, 6], [56, 9, 8]], ['#a8c8e0', '#c8deec', '#e8f2f8', '#ffffff']); firs(A, 34, 6, ['#2c5a4a', '#3a6c56'], 4, 4); A.bg(0, 35, U, 15, '#2f78b4'); for (let i = 0; i < 18; i++) A.bg(A.r() * 58, 36 + A.r() * 12, 5, 1, '#7ec0ea');
      A.bg(0, 49, U, 15, '#262c36'); A.bg(0, 49, U, 1, '#525a66'); for (let i = 0; i < 9; i++) { A.bg(2 + i * 7, 53, 5, 5, '#0e1218'); A.bg(3 + i * 7, 54, 3, 3, i % 3 ? '#4ab060' : '#e0a030'); } A.bg(0, 0, U, 3, '#262c36'); A.bg(0, 3, U, 1, '#525a66'); for (let y = 0; y < 50; y++) { A.bg(3 - y * .08, y, 3, 1, '#262c36'); A.bg(56 + y * .08, y, 3, 1, '#262c36'); }
      const s = SKIN.brown, h = HAIR.black;
      hair(A, h, (X, Y) => Y > 20 && Y < 49 && Math.abs(X - 32) < 14.5 + Math.sin(Y * .4) && Math.abs(X - 32) > 7, { ry: 34, dir: (X, Y) => X * 1.3 + Math.sin(Y * .4) * 1.5 });
      neck(A, s); body(A, CLOTH.khaki); for (const sd of [-1, 1]) for (let j = 0; j < 9; j++) A.px(sd < 0 ? 20 + j * .6 : 38 - j * .6, 46 + j, 6, 1, CLOTH.white[j % 3 === 1 ? 2 : sd < 0 ? 4 : 3]); A.px(31, 55, 2, 9, '#c8ccd4'); A.px(40, 58, 9, 3, '#1c3660'); A.px(43, 59, 3, 1, '#ffe06c'); A.px(41, 58, 7, 1, '#ecb82c');
      head(A, s, { jaw: .25, w: 11.2, noEars: 1 }); eyes(A, s, { iris: '#2e1a14', brow: '#140c12' }); nose(A, s); mouth(A, s, { grin: 1, lip: '#a84a48' });
      hair(A, h, crown(X => 18.5 + Math.abs(X - 36) * .28 + (Math.abs(X - 32) > 11 ? 9 : 0)), { dir: (X, Y) => (X - 36) * .9 + Y * .6 }); glasses(A, '#e0b850', ['#3a3048', '#6a5470']);
      for (let a = 3.3; a < 6.2; a += .03) { A.px(32 + Math.cos(a) * 16, 26 + Math.sin(a) * 17, 2, 2, '#2c323c'); } A.ball(17, 32, 4, 6, CLOTH.grey, { bias: .05 }); A.ball(47, 32, 4, 6, CLOTH.grey, { bias: -.1 }); A.px(15, 31, 2, 3, '#f28a2a'); A.line(18, 38, 24, 43, '#2c323c'); A.px(24, 42, 4, 2, '#1c2028');
      return { col: '#cfeaff', from: 10 };
    },
    ecolog(A) {   // aspens in autumn; toque, blond hair, field vest, a hand lens on a cord
      A.sky(['#8cc0dc', '#b0d4dc', '#d8e2c8'], 0, 50); firs(A, 46, 20, ['#5c8a6c', '#6c9a78'], 31, 9); puffs(A, [[6, 8, 12], [22, 3, 10], [48, 6, 13], [61, 15, 9], [2, 20, 7]], ['#a8781c', '#cc9a24', '#e8bc38', '#f8dc6c']); A.bg(0, 48, U, 16, '#8c8a44');
      for (const x of [4, 13, 50, 59]) { A.bg(x, 8, 4, 56, '#e8e6dc'); A.bg(x + 3, 8, 1, 56, '#a8a8a0'); for (let y = 12 + x % 5; y < 62; y += 7) { A.bg(x, y, 2, 1, '#34302e'); A.bg(x + 2, y + 3, 1, 1, '#5a5450'); } } for (let i = 0; i < 26; i++) A.bg(A.r() * U, 10 + A.r() * 52, 1, 1, '#f8d850');
      const s = SKIN.fair, h = HAIR.blond;
      hair(A, h, (X, Y) => Y > 22 && Y < 55 - Math.abs(X - 32) * .1 && Math.abs(X - 32) < 14.5 + Math.sin(Y * .35) * .9 && Math.abs(X - 32) > 6, { ry: 40, dir: (X, Y) => X * 1.2 + Math.sin(Y * .35) });
      neck(A, s); body(A, CLOTH.green); for (let j = 0; j < 7; j++) A.px(27 + j * .6, 49 + j, 10 - j * 1.2, 1, CLOTH.khaki[j < 1 ? 2 : 3]); A.px(31, 56, 1, 8, CLOTH.green[1]); A.px(38, 57, 9, 6, CLOTH.green[1]); A.px(38, 57, 9, 1, CLOTH.green[4]); A.line(26, 48, 30, 57, '#5a3422'); A.line(38, 48, 33, 57, '#3a2018'); A.ball(31.5, 60, 3, 3, ['#8ab0c0', '#c4e4ec', '#ffffff']);
      for (const sd of [0, 1]) for (let y = 40; y < 58; y++) A.px((sd ? 42 : 17) + Math.sin(y * .35), y, 5, 1, h[(y + sd) % 5 === 0 ? 2 : sd ? 2 : 3]);
      head(A, s, { jaw: .2, w: 11, noEars: 1 }); eyes(A, s, { iris: '#4a90a8', brow: h[1], lash: 1 }); nose(A, s); mouth(A, s, { lip: '#c86a62', shine: '#f0a090' }); for (const x of [23, 38]) for (let i = 0; i < 5; i++) A.px(x + (i * 2) % 5, 34 + i % 3, 1, 1, s[2]);   // freckles
      hair(A, h, (X, Y) => Y > 21 && Y < 24 + Math.pow(Math.abs(X - 29), 1.5) * .16 && Math.abs(X - 32) < 12.5, { dir: (X, Y) => (X - 29) * 1.1 });
      A.shape((X, Y) => el(32, 20, 14, 14)(X, Y) && Y < 19 ? [(X - 32) / 15, (Y - 17) / 14] : null, CLOTH.red, { tex: X => X % 3 === 0 ? -.13 : .02 }); A.shape((X, Y) => Math.abs(X - 32) < 14.5 && Y >= 17 && Y < 23 ? [(X - 32) / 17, -.2 + (Y - 19) * .12] : null, CLOTH.red, { bias: .06, tex: X => X % 3 === 0 ? -.2 : .04 }); A.ball(32, 5.5, 4, 3.6, CLOTH.white, { dither: 1 });
      return { col: '#fff0b0', from: 8 };
    },
    remote(A) {   // night side of the Earth with hotspots, a satellite; square glasses, short hair, hoodie
      A.sky(['#080a1c', '#0c1028', '#121836']); for (let i = 0; i < 34; i++) A.bg(A.r() * U, A.r() * 40, 1, 1, i % 4 ? '#5a6490' : '#ffffff');
      A.shape((X, Y) => (X - 40) ** 2 + (Y - 82) ** 2 < 56 * 56 ? [(X - 40) / 58, (Y - 82) / 58] : null, ['#0c2448', '#143a68', '#1e5488', '#3478ac', '#6cb0d8'], { back: true, tex: (X, Y) => Math.sin(X * .25) + Math.sin(Y * .35 + X * .1) > .7 ? -.2 : 0 }); for (const [x, y] of [[8, 44], [12, 41], [56, 36], [60, 41], [53, 41], [4, 50]]) { A.bg(x - 1, y - 1, 3, 3, '#a83a14'); A.bg(x, y, 1, 1, '#ffd23f'); }
      A.bg(50, 11, 5, 5, '#c8ccd4'); A.bg(50, 11, 2, 5, '#f4f4f4'); A.bg(41, 12, 8, 3, '#2f66b0'); A.bg(56, 12, 7, 3, '#24508c'); for (let x = 41; x < 63; x += 3) A.bg(x, 12, 1, 3, '#7ab0e8'); A.line(52, 17, 47, 30, '#5fe0ff', 1, true); A.line(53, 17, 60, 32, '#5fe0ff', 1, true);
      const s = SKIN.dark, h = HAIR.black;
      neck(A, s, 7); body(A, CLOTH.grey, { w: 26 }); for (let j = 0; j < 7; j++) { A.px(21 - j * .4, 46 + j, 7, 1, CLOTH.grey[j < 2 ? 4 : 3]); A.px(36 + j * .4, 46 + j, 7, 1, CLOTH.grey[j < 2 ? 3 : 1]); } for (let j = 0; j < 5; j++) A.px(28 + j * .5, 50 + j, 8 - j, 1, CLOTH.orange[3]); A.px(27, 54, 1, 8, '#f4f4f4'); A.px(37, 54, 1, 7, '#c8ccd4');
      head(A, s, { jaw: .7, w: 11.8 }); eyes(A, s, { iris: '#2a1812', brow: '#0e080c', thick: 1 }); nose(A, s, { wide: 1 }); mouth(A, s, { age: 0 });
      beard(A, s, d => d ? h[1] : h[2], (d, y) => y > 32 || d > 6.4 || d > 4 && y > 29 || y === 29 && d < 4);   // short beard
      hair(A, h, crown(X => 19.5 + (Math.abs(X - 32) > 9.5 ? 3 : 0) + (Math.abs(X - 32) > 11 ? 7 : 0), 12.9, 11.5), { dither: 1.3, dir: (X, Y) => X * 2.4 + Y * 1.9 }); glasses(A, '#1a1c26');
      return { col: '#4f9ad8', from: 12 };
    },
    manager(A) {   // wall of screens in the fire centre; silver hair, shirt and tie, headset
      A.sky(['#141a22', '#1a222c']); for (const [x, y, w, h, c] of [[1, 3, 19, 14, '#16382c'], [22, 1, 19, 12, '#3a2418'], [43, 3, 20, 14, '#14304a'], [1, 20, 15, 13, '#14304a'], [48, 20, 15, 13, '#16382c'], [1, 36, 13, 11, '#3a2418'], [50, 36, 13, 11, '#14304a']]) { A.bg(x - 1, y - 1, w + 2, h + 2, '#4a5462'); A.bg(x, y, w, h, c); for (let i = 0; i < 5; i++) A.bg(x + 1 + A.r() * (w - 5), y + 1 + A.r() * (h - 3), 2 + A.r() * 3, 1, c === '#3a2418' ? '#ff8a2a' : c === '#14304a' ? '#5fb4ff' : '#58c068'); A.bg(x + w - 4, y + 2, 2, 2, '#ff5a3a'); }
      A.bg(0, 50, U, 14, '#10151c');
      const s = SKIN.olive, h = HAIR.silver;
      neck(A, s, 7); body(A, CLOTH.navy, { w: 26 }); lapels(A, CLOTH.white, CLOTH.red); for (let j = 0; j < 15; j++) { A.px(22 + j * .5, 48 + j, 4, 1, CLOTH.navy[4]); A.px(38 - j * .5, 48 + j, 4, 1, CLOTH.navy[1]); } A.px(43, 56, 5, 2, '#f4f4f4');
      head(A, s, { jaw: .75, w: 11.8 }); eyes(A, s, { iris: '#3a4a3a', brow: h[1], thick: 1, age: 1 }); nose(A, s); mouth(A, s, { age: 1 });
      A.px(27, 23, 9, 1, s[2]); A.px(28, 26, 7, 1, s[2]);   // lines on the forehead
      hair(A, h, crown(X => X > 37 ? 19 + (X - 37) * .6 + (X > 42 ? 10 : 0) : 17 + (37 - X) * .12 + (X < 21.5 ? 11 : 0), 13.2, 11), { dir: (X, Y) => (X - 40) * .5 - Y * 1.3 });
      for (let a = 3.5; a < 6; a += .03) A.px(32 + Math.cos(a) * 14.5, 26 + Math.sin(a) * 16.5, 1, 1, '#2c323c'); A.ball(45.5, 32, 2.6, 4, CLOTH.grey); A.line(44, 36, 37, 42, '#2c323c'); A.px(35, 41, 3, 2, '#1c2028');
      return { col: '#7ab4e0', from: 12 };
    },
    carbon(A) {   // a bog at dusk with a peat core; grey curls, round glasses, rain jacket
      A.sky(['#3c5878', '#6c88a0', '#a8b8b0', '#d8d0a8'], 0, 40); firs(A, 38, 10, ['#2c4a48', '#3a5c56'], 21, 8); A.bg(0, 38, U, 26, '#6a6a3a');
      for (let i = 0; i < 60; i++) A.bg(A.r() * U, 39 + A.r() * 24, 2, 1, i % 3 ? '#86824a' : '#4c5430'); for (const [x, y, w] of [[2, 44, 12], [50, 42, 13], [48, 54, 16]]) { A.bg(x, y, w, 3, '#7ca0b4'); A.bg(x + 1, y, w - 3, 1, '#c4d8dc'); }
      const s = SKIN.dark, h = HAIR.grey;
      hair(A, h, (X, Y) => ((X - 32) / 17) ** 2 + ((Y - 22) / 15) ** 2 < 1 + Math.sin(X * 1.1) * Math.cos(Y * .9) * .07, { dir: (X, Y) => Math.sin(X * .9) * 3 + Y * 1.4 });
      neck(A, s); body(A, CLOTH.orange, { w: 25 }); collar(A, CLOTH.orange); A.px(31, 54, 2, 10, CLOTH.orange[1]);
      A.px(50, 40, 6, 24, '#c8ccd4'); A.px(51, 41, 4, 23, '#4a3022'); for (let y = 43; y < 63; y += 4) A.px(51, y, 4, 1, y % 8 ? '#6e4a30' : '#2c1a14'); A.px(50, 40, 6, 1, '#f4f4f4');
      head(A, s, { jaw: .3, w: 11.2, noEars: 1 }); eyes(A, s, { iris: '#2a1812', brow: h[1], lash: 1, age: 1 }); nose(A, s, { wide: 1 }); mouth(A, s, { grin: 1, lip: '#8a4038' });
      hair(A, h, crown(X => 19.5 + Math.abs(X - 32) * .22 + (Math.abs(X - 32) > 11 ? 7 : 0), 13.4, 9), { dir: (X, Y) => Math.sin(X * .9) * 3 + Y * 1.4 }); glasses(A, '#e8c860');
      return { col: '#ffe0a0', from: 10 };
    },
    health(A) {   // a town street in orange smoke; short dark hair, navy blazer, a clean-air mask at the chin
      A.sky(['#8a4a2c', '#b8683a', '#d88c50', '#e8ac70'], 0, 52); A.ball(12, 14, 6, 6, ['#ffb060', '#ffd890', '#fff0c0'], { back: true });
      for (const [x, y, w] of [[0, 34, 15], [46, 32, 18]]) { A.bg(x, y, w, 24, '#5a3a34'); A.bg(x, y - 3, w, 3, '#442a2a'); for (let i = 2; i < w - 3; i += 5) { A.bg(x + i, y + 5, 3, 4, '#ffd88a'); A.bg(x + i, y + 13, 3, 4, '#ffd88a'); } } A.bg(0, 52, U, 12, '#6a4434'); puffs(A, [[50, 18, 12], [30, 8, 14]], ['#a86844', '#bc7c50', '#cc9060']);
      const s = SKIN.olive, h = HAIR.black;
      hair(A, h, (X, Y) => Y > 18 && Y < 44 && Math.abs(X - 32) < 14.4 && Math.abs(X - 32) > 7, { ry: 34, dir: X => X * 1.3 });
      neck(A, s); body(A, CLOTH.navy); lapels(A, CLOTH.teal); A.px(41, 55, 7, 5, '#f4f4f4'); A.px(44, 56, 1, 3, '#d04038'); A.px(43, 57, 3, 1, '#d04038');
      head(A, s, { jaw: .3, w: 11.2, noEars: 1 }); eyes(A, s, { iris: '#3a2418', brow: '#140c12', lash: 1 }); nose(A, s); mouth(A, s, { lip: '#b0544c' });
      A.shape((X, Y) => Math.abs(X - 32) < 8 - Math.abs(Y - 46) * .5 && Y > 42.5 && Y < 49 ? [(X - 32) / 10, (Y - 46) / 6] : null, CLOTH.white); for (const sd of [-1, 1]) A.line(32 + sd * 7, 44, 32 + sd * 11.5, 33, '#e8eef2');
      hair(A, h, crown(X => 18 + Math.max(0, 40 - X) * .16 + (Math.abs(X - 32) > 11 ? 9 : 0)), { dir: (X, Y) => (X - 41) * .8 + Y * .5 });
      return { col: '#ffc080', from: 10 };
    }
  };
  function get(k) { return cache[k] || (cache[k] = make(WHO[k] || WHO.ecolog)); }
  return { get, keys: Object.keys(WHO) };
})();
