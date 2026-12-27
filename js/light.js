// ---------- Boreal Fire Seasons: light and air over the map ----------
// The land itself is painted in js/render.js. This file adds what makes a painting of it: drifting cloud shade and pools of sun,
// haze in the distance, dark edges, sunbeams, mist, lit windows, fire light, and the small things that float in the air.
// Every layer is made once per mood, in whole art pixels with ordered dithering, and then only moved. Looks only: no dice of the rules.

const LIGHT = (() => {
  const { mk, srand } = ART, B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], N = 512;
  // all: colour over everything. shade / sun: cloud shadows and the sunlit places between them. haze: far edge. edge: frame of the picture.
  const MOODS = {
    spring: { all: ['#fff4dc', .4], shade: ['#4a6f9a', .37], sun: ['#ffe9a0', .4], haze: ['#bfe6dc', .08], edge: ['#0a2a38', .38], beam: ['#fff0b0', .26], mist: ['#e4f4f0', .12], air: 'pollen' },
    summer: { all: ['#fff6e0', .32], shade: ['#3a6890', .4], sun: ['#ffe48a', .46], haze: ['#9cdcd0', .06], edge: ['#062430', .41], beam: ['#fff0a0', .22], mist: null, air: 'pollen' },
    golden: { all: ['#ffe6b4', .56], shade: ['#54549a', .39], sun: ['#ffca62', .52], haze: ['#ffd890', .07], edge: ['#1c1634', .41], beam: ['#ffd270', .29], mist: null, air: 'pollen' },
    autumn: { all: ['#ffdcb0', .64], shade: ['#64488c', .37], sun: ['#ffb454', .52], haze: ['#ffb87c', .08], edge: ['#2a1230', .53], beam: ['#ffb450', .3], mist: ['#ffe2c4', .08], air: 'leaves' },
    heat: { all: ['#ffc48c', .68], shade: ['#8a3c58', .39], sun: ['#ff9a48', .5], haze: ['#ff9a6a', .13], edge: ['#360e1c', .56], beam: ['#ffa860', .2], mist: null, air: 'ash' },
    winter: { all: ['#9db4ea', .82], shade: ['#4a5cae', .5], sun: ['#ffd8c0', .36], haze: ['#e8c8dc', .09], edge: ['#0e1a48', .56], beam: null, mist: ['#dfe8ff', .1], air: null }
  };
  const moodKey = () => S.winter ? 'winter' : hot() || parched() ? 'heat' : season().k === 'autumn' || season().k === 'boss' ? 'autumn' : season().k === 'spring' ? 'spring' : S.si >= 2 ? 'golden' : 'summer';
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };

  // tiling cloud noise
  let field = null;
  function clouds() {
    if (field) return field;
    field = new Float32Array(N * N); const sm = q => q * q * (3 - 2 * q);
    [[128, .56], [64, .28], [32, .16]].forEach(([cell, amp], j) => {
      const n = N / cell, r = srand(331 + j * 17), g = Array.from({ length: n * n }, () => r());
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const gx = Math.floor(x / cell), gy = Math.floor(y / cell), fx = sm(x / cell - gx), fy = sm(y / cell - gy), a = (i, k) => g[((gy + k) % n) * n + (gx + i) % n];
        field[y * N + x] += amp * ((a(0, 0) * (1 - fx) + a(1, 0) * fx) * (1 - fy) + (a(0, 1) * (1 - fx) + a(1, 1) * fx) * fy);
      }
    });
    return field;
  }
  const made = {};
  function paint(key, w, h, col, alpha, n = 6) {   // alpha(x, y): 0..1, laid down in n dithered steps
    if (made[key]) return made[key];
    const [c, x] = mk(w, h), img = x.createImageData(w, h), D = img.data, [r, g, b] = rgb(col);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = Math.max(0, Math.min(1, alpha(i, j))); if (!a) continue;
      const o = (j * w + i) * 4; D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = Math.min(n, Math.floor(a * n + B4[(j & 3) * 4 + (i & 3)] / 16)) / n * 255;
    }
    x.putImageData(img, 0, 0); return made[key] = c;
  }
  const ramp = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
  const shadeTex = (k, m) => paint('sh' + k, N, N, m.shade[0], (x, y) => ramp(clouds()[y * N + x], .5, .64));
  const sunTex = (k, m) => paint('su' + k, N, N, m.sun[0], (x, y) => ramp(clouds()[y * N + x], .5, .36));
  function tiled(wx, img, ox, oy) { const x0 = -(((Math.round(ox) % N) + N) % N), y0 = -(((Math.round(oy) % N) + N) % N); for (let y = y0; y < WORLD_H; y += N) for (let x = x0; x < WORLD_W; x += N) wx.drawImage(img, x, y); }
  const hazeTex = (k, m) => paint('hz' + k + WORLD_H, 64, WORLD_H, m.haze[0], (x, y) => y < BOARD_Y - 26 ? 0 : Math.pow(1 - ramp(y, BOARD_Y - 26, BOARD_Y + H * TH * .52), 1.5) * ramp(y, BOARD_Y - 26, BOARD_Y - 4), 20);
  const edgeTex = (k, m) => paint('ed' + k + WORLD_W + 'x' + WORLD_H, WORLD_W, WORLD_H, m.edge[0], (x, y) => {
    const u = Math.min(x, WORLD_W - x) / WORLD_W, v = (WORLD_H - y) / WORLD_H;
    return Math.max(Math.pow(1 - ramp(u, 0, .17), 2) * ramp(y, SKY * .5, BOARD_Y + 40), Math.pow(1 - ramp(v, 0, .36), 1.7));
  }, 14);
  // sunbeams: slanted bars from the top of the sky down onto the land, brightest where they enter, each with its own slow breath
  const BEAMS = [[.06, 30, 0], [.13, 12, 2.1], [.3, 44, 4.2], [.42, 14, 1.2], [.6, 34, 3.1], [.7, 16, 5.3], [.88, 40, .7]];
  function beamTex(k, m, i) {
    const w = BEAMS[i][1], h = Math.round(BOARD_Y + H * TH * .82), lean = .62;
    return paint('bm' + k + i + h, Math.round(w + h * lean), h, m.beam[0], (x, y) => { const u = (x - (h - y) * lean) / w; if (u < 0 || u > 1) return 0; return Math.pow(1 - y / h, 1.15) * Math.min(1, Math.min(u, 1 - u) * 4.5) * (.75 + .25 * Math.sin(u * 9 + i)); }, 12);
  }
  const at = (wx, op, a, f) => { if (a <= 0) return; wx.globalCompositeOperation = op; wx.globalAlpha = Math.min(1, a); f(); wx.globalCompositeOperation = 'source-over'; wx.globalAlpha = 1; };

  // the small things in the air: their place follows from the clock, so nothing has to be stored
  const LEAF = ['#ffcf4a', '#f49a2c', '#e0602a', '#c83c2a'];
  function air(wx, kind, now) {
    if (!kind) return;
    const n = Math.round(WORLD_W * (WORLD_H - BOARD_Y) / (kind === 'pollen' ? 7000 : 9000)), h = WORLD_H - BOARD_Y;
    for (let i = 0; i < n; i++) {
      const r = srand(i * 7919 + 11), a = r(), b = r(), c = r(), d = r();
      if (kind === 'pollen') {
        const x = (a * WORLD_W + now * (.003 + c * .004) + Math.sin(now / 1900 + i) * 9) % WORLD_W, y = BOARD_Y + (b * h + Math.sin(now / 2600 + i * 2.3) * 14 - now * .0015 * d % h + h) % h, g = Math.sin(now / 700 + i * 1.9);
        if (g < -.1) continue; wx.globalAlpha = .35 + .5 * g; wx.fillStyle = c > .5 ? '#fff6c0' : '#ffe08a'; wx.fillRect(Math.round(x), Math.round(y), 1, 1);
        if (g > .85) { wx.globalAlpha = .28; wx.fillRect(Math.round(x) - 1, Math.round(y), 3, 1); wx.fillRect(Math.round(x), Math.round(y) - 1, 1, 3); }
      } else {
        const v = kind === 'ash' ? .008 + c * .008 : .013 + c * .012, x = (a * WORLD_W + now * v * 1.3 + Math.sin(now / 800 + i) * 10) % WORLD_W, y = BOARD_Y - 30 + (b * (h + 30) + now * v) % (h + 30), t = Math.floor(now / 160 + i) % 4;
        wx.globalAlpha = kind === 'ash' ? .6 : .95; wx.fillStyle = kind === 'ash' ? (i % 5 ? '#d8c8c0' : '#ff9a4a') : LEAF[i % 4];
        if (kind === 'ash') wx.fillRect(Math.round(x), Math.round(y), 1, 1); else wx.fillRect(Math.round(x), Math.round(y), t % 2 ? 1 : 2, t === 1 ? 2 : 1);
      }
    }
    wx.globalAlpha = 1;
  }
  // geese in a V now and then, high over the forest, with their shadow on the crowns
  let honks = -1e9; const G0 = 52000;
  function flock(now) {   // where every bird is right now. After a honk the V closes up and hurries on
    const q = (now % G0) / 17000; if (q > 1 || typeof S === 'undefined' || !S || S.winter) return [];
    const run = Math.floor(now / G0), r = srand(run * 131 + 7), dir = run % 2 ? -1 : 1, y0 = BOARD_Y + 30 + r() * H * TH * .5, cx = dir > 0 ? -50 + q * (WORLD_W + 100) : WORLD_W + 50 - q * (WORLD_W + 100);
    const h = Math.max(0, 1 - (now - honks) / 3500), out = [];
    for (let i = 0; i < 9; i++) { const s = i ? (i % 2 ? 1 : -1) : 0, n = Math.ceil(i / 2); out.push([Math.round(cx - dir * n * (7 + 4 * Math.sin(h * Math.PI))), Math.round(y0 - q * 26 + s * n * (4 + 3 * Math.sin(h * Math.PI)) + Math.sin(now / 500 + i) - (h ? Math.abs(Math.sin(now / 90 + i)) * 3 * h : 0)), dir, i, h]); }
    return out;
  }
  const honk = now => { honks = now; }, gooseAt = (x, y, now, z = 0) => flock(now).find(g => Math.abs(g[0] - x) < 9 + z && Math.abs(g[1] - y) < 7 + z) || null;
  function geese(wx, now) {
    for (const [x, y, dir, i, h] of flock(now)) {
      const f = Math.floor(now / (h ? 80 : 150) + i * .7) % 4;
      wx.globalAlpha = .22; wx.fillStyle = '#04141c'; wx.fillRect(x + 12, y + 26, 5, 1); wx.globalAlpha = 1;
      wx.fillStyle = '#2a2430'; wx.fillRect(x - 2, y, 4, 1); wx.fillStyle = '#6a5a50'; wx.fillRect(x - 1, y + 1, 3, 1); wx.fillStyle = '#1c1822'; wx.fillRect(x + (dir > 0 ? 2 : -4), y, 2, 1); wx.fillStyle = '#f4f0e4'; wx.fillRect(x + dir * 2, y + 1, 1, 1); wx.fillStyle = '#5a5058';
      if (f === 0) { wx.fillRect(x, y - 2, 1, 2); wx.fillRect(x - 1, y - 4, 1, 2); } else if (f === 2) { wx.fillRect(x, y + 1, 1, 2); wx.fillRect(x - 1, y + 3, 1, 1); } else wx.fillRect(x - 2, y - 1, 4, 1);
    }
  }

  // Drawn over the land, the trees, the people and the flames, and under every marker and outline of the rules.
  // A slow device keeps the colours and drops the costliest extras: first beams and floating things, then the sunlit patches.
  let prev = 0, slow = 0, seen = 0, calm = 0;
  function pace(now) {
    const dt = now - prev; prev = now; if (dt <= 0 || dt > 250) return;   // a tab that was asleep says nothing
    seen++; if (dt > 30) slow++; if (seen >= 120) { if (slow > 70 && calm < 2) calm++; seen = slow = 0; }
  }
  function over(wx, now) {
    pace(now);
    const k = moodKey(), m = MOODS[k], [dx, dy] = DIRV[(S.weather || { windTo: 0 }).windTo] || [1, 0], t = now * .0065;
    const from = (y, h, f) => { wx.save(); wx.beginPath(); wx.rect(0, y, WORLD_W, h); wx.clip(); f(); wx.restore(); };
    const soft = (op, a, f) => { for (let i = 0; i < 5; i++) from(BOARD_Y - 26 + i * 5, 5, () => at(wx, op, a * (i + 1) / 6, f)); from(BOARD_Y - 1, WORLD_H, () => at(wx, op, a, f)); };   // the shade fades out toward the hills behind the map
    at(wx, 'multiply', m.all[1], () => { wx.fillStyle = m.all[0]; wx.fillRect(0, S.winter ? 0 : BOARD_Y - 40, WORLD_W, WORLD_H); });
    soft('multiply', m.shade[1], () => tiled(wx, shadeTex(k, m), -dx * t, -dy * t));
    if (calm < 2) soft('overlay', m.sun[1], () => tiled(wx, sunTex(k, m), -dx * t, -dy * t));
    if (m.mist) at(wx, 'source-over', 1, () => {
      for (const o of S.grid) if (o.type === 'water' || o.type === 'peat') {
        const g = ART.glow(34, 9, m.mist[0]), a = m.mist[1] * (.6 + .4 * Math.sin(now / 3100 + o.seed));
        wx.globalAlpha = a; wx.drawImage(g, Math.round(o.x * TW + (o.y & 1) * TW / 2 + TW / 2 - 34 + Math.sin(now / 5200 + o.seed) * 12), BOARD_Y + o.y * TH + TH / 2 - 11);
      }
    });
    at(wx, 'source-over', m.haze[1], () => { const c = hazeTex(k, m); for (let x = 0; x < WORLD_W; x += 64) wx.drawImage(c, x, 0); });
    if (m.beam && !calm) at(wx, 'screen', 1, () => BEAMS.forEach(([q, w, ph], i) => { const a = m.beam[1] * (.55 + .45 * Math.sin(now / 4300 + ph)); wx.globalAlpha = a; const c = beamTex(k, m, i); wx.drawImage(c, Math.round(q * WORLD_W - c.width * .4), 0); }));
    at(wx, 'multiply', m.edge[1], () => wx.drawImage(edgeTex(k, m), 0, 0));
    // light that people and fires make themselves
    at(wx, 'screen', 1, () => {
      const dusk = k === 'winter' ? 1 : k === 'autumn' || k === 'heat' ? .6 : 0;
      for (const o of S.grid) {
        const x = o.x * TW + (o.y & 1) * TW / 2, y = BOARD_Y + o.y * TH;
        if (o.type === 'town') for (const [a, b] of [[7, 12], [24, 17]]) {   // lamplight falls out of the windows, onto the ground in front of the house
          const br = .06 * Math.sin(now / 420 + o.seed + a); wx.globalAlpha = Math.max(.22, dusk * .7 + br); wx.drawImage(ART.glow(20, 12, '#d87a24'), x + a - 17, y + b - 5); wx.globalAlpha = Math.max(.1, dusk * .8 + br); wx.drawImage(ART.glow(7, 5, '#ffd070'), x + a - 7, y + b - 5);
        }
        if (o.fire > 0) { const R = 26 + o.fire * 14, g = ART.glow(R, Math.round(R * .72), o.fire === 3 ? '#c83a10' : '#b84a14'); wx.globalAlpha = .34 + .1 * o.fire + .05 * Math.sin(now / 130 + o.seed) + .04 * Math.sin(now / 57 + o.seed); wx.drawImage(g, x + TW / 2 - R, y + TH / 2 - Math.round(R * .72) - 4); }
      }
    });
    if (k === 'winter' || k === 'autumn' || k === 'heat') for (const o of S.grid) if (o.type === 'town' && !o.fire) for (const [a, b] of [[5, 10], [22, 15]]) { const x = o.x * TW + (o.y & 1) * TW / 2 + a, y = BOARD_Y + o.y * TH + b; wx.fillStyle = '#ffdc7a'; wx.fillRect(x, y, 4, 3); wx.fillStyle = '#fffbd8'; wx.fillRect(x, y, 2, 2); wx.fillStyle = '#e08a3a'; wx.fillRect(x + 2, y, 1, 3); }
    if (!calm) air(wx, m.air, now); geese(wx, now);
  }
  return { over, moodKey, MOODS, gooseAt, honk };
})();
