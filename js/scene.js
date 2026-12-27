// ---------- Boreal Fire Seasons: the painting behind the start screen ----------
// One place through the seasons: a lake under the mountains, a waterfall, a cabin, old trees in front. Each season is painted once
// (back, and frame of near trees), then only the light, the water and the air move. Looks only, drawn in code like everything else.

const SCENE = (() => {
  const { mk, srand } = ART, B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, q) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * q)); };
  const clamp01 = v => Math.max(0, Math.min(1, v)), sm = q => q * q * (3 - 2 * q);
  // [sky top to horizon], cloud [dark..light], far mountains [shade, mid, lit, top], cliff [..], far trees, near tree palette, ground, water tint, light
  const LOOKS = [
    { k: 'spring', sky: ['#4a86b8', '#7cb0cc', '#aed0d4', '#dcdcd0', '#f8d4c4', '#ffe4c8'], cloud: ['#8aa4c4', '#b8c4d4', '#eedcdc', '#fff6ec'], far: ['#5c80a4', '#84a4bc', '#b8ccd4', '#f8fbff'], cliff: ['#24404c', '#405c62', '#74887c', '#b8bc98'],
      haze: '#c8dcd8', tree: ['#07202a', '#12383c', '#25584a', '#5a9a4c', '#c4e070'], leaf: ['#1c5040', '#4c9a44', '#94cc50', '#dcf08c'], ground: ['#1c4438', '#3c7440', '#84b04c', '#d8e884'], water: '#2c6c84', glint: '#fff8ec', sun: ['#fffaf0', '#ffdcb0', .3, .4], beam: ['#fff0d0', .26], front: '#06161c', rim: '#8cb85c', air: 'fluff', geese: 1, flood: 1 },
    { k: 'summer', sky: ['#1c6e96', '#3a94ac', '#74bcb8', '#b8dcb4', '#f4ecb0', '#ffe49a'], cloud: ['#6a9cb4', '#a4c8c8', '#e4ecc8', '#fffbe0'], far: ['#3c7a8c', '#5c9c9c', '#94c4a4', '#d8e8b8'], cliff: ['#1c3c48', '#33585a', '#5e7e64', '#a0ac74'],
      haze: '#a4d4b8', tree: ['#04181f', '#0a2f35', '#14503f', '#2f7a42', '#a4c84c'], leaf: ['#0c3a34', '#1f6a3c', '#5aa442', '#b4d850'], ground: ['#0c2e2c', '#1c5438', '#4c8a3c', '#b4d054'], water: '#0f5a6c', glint: '#f4ffd8', sun: ['#fffbe0', '#ffe48a', .36, .3], beam: ['#fff2a8', .36], front: '#03141a', rim: '#6aa044', air: 'pollen' },
    { k: 'autumn', sky: ['#4a3a6a', '#8a4c70', '#cc6a5c', '#f0965a', '#ffc270', '#ffe6a0'], cloud: ['#7a4468', '#b8605e', '#f09c6a', '#ffe0a4'], far: ['#74446a', '#a05c68', '#d88a68', '#ffc88c'], cliff: ['#3a1f3c', '#64344a', '#a0564a', '#e09a58'],
      haze: '#f0a870', tree: ['#160c22', '#2a1a34', '#4a3438', '#80583a', '#e8a848'], leaf: ['#7a2430', '#c84a2a', '#f08a2c', '#ffd458'], ground: ['#2c1630', '#6c3430', '#b86a34', '#ffbc54'], water: '#6a3a5c', glint: '#fff0b4', sun: ['#fff6cc', '#ffc860', .3, .44], beam: ['#ffc664', .4], front: '#12081a', rim: '#e08038', air: 'leaves', geese: -1 },
    { k: 'winter', sky: ['#080f30', '#101c4c', '#1c3468', '#34548a', '#6a7cae', '#c49cc0'], cloud: ['#28386a', '#3c5084', '#6478a8', '#a8b0d4'], far: ['#2c4478', '#48639a', '#90a8d4', '#e8ecff'], cliff: ['#131f48', '#24386c', '#4a649c', '#c4d4f4'],
      haze: '#7c8cc0', tree: ['#060c26', '#0f1c40', '#203a62', '#8ca8d4', '#f0f6ff'], leaf: ['#4a5c94', '#90a4d0', '#d4e0f8', '#ffffff'], ground: ['#30488c', '#6c88c4', '#b8ccf0', '#f4f8ff'], water: '#1c3470', glint: '#e0ecff', sun: ['#f6f8ff', '#c0ccf0', .7, .13], beam: null, front: '#040820', rim: '#8ca4dc', air: 'snow', aurora: 1 },
    { k: 'fire', sky: ['#0c0a20', '#1e1030', '#46163a', '#8a2436', '#d84a2a', '#ff9a3c'], cloud: ['#1c1020', '#3c1a2a', '#7a2c2c', '#d85a30'], far: ['#22122c', '#381a34', '#5c2434', '#a03c30'], cliff: ['#0c0816', '#1c1024', '#3a1a2a', '#7a3030'],
      haze: '#7a2a30', tree: ['#06040e', '#0e0a18', '#1a1220', '#34202a', '#c04a28'], leaf: ['#140c18', '#2a1420', '#5c2424', '#c04a28'], ground: ['#0a0814', '#1c1220', '#3c1c24', '#a03c24'], water: '#2a1228', glint: '#ffb050', fall: '#d89a94', sun: null, beam: null, front: '#04030a', rim: '#d0522a', air: 'embers', blaze: 1 }
  ];
  // Everything that moves takes its time from these three. With LOOP set (moving wallpapers), each movement fits a whole number of times
  // into LOOP milliseconds, so the last picture runs into the first without a jump.
  let LOOP = 0;
  const wave = (now, per, ph = 0) => Math.sin(now * (LOOP ? Math.PI * 2 * Math.max(1, Math.round(LOOP / (Math.PI * 2 * per))) / LOOP : 1 / per) + ph);
  const turn = per => LOOP ? LOOP / Math.max(1, Math.round(LOOP / per)) : per;   // how long one round takes
  const flow = (now, v) => LOOP ? now * 64 * Math.max(1, Math.round(v * LOOP / 64)) / LOOP : now * v;   // steps through the noise, which repeats after 64
  const step = (now, ms, n) => LOOP ? Math.floor(now * n * Math.round(LOOP / ms / n) / LOOP) : Math.floor(now / ms);   // frames of a strip of n pictures
  const HOLD = 13000, FADE = 3200;
  let cv, cx, W = 0, H = 0, made = [], raf = 0, on = false, t0 = 0, grid1 = null;

  function noise2(x, y) {   // smooth value noise, 0..1
    if (!grid1) { const r = srand(97); grid1 = Float32Array.from({ length: 4096 }, () => r()); }
    const ix = Math.floor(x), iy = Math.floor(y), fx = sm(x - ix), fy = sm(y - iy), g = (a, b) => grid1[(((a & 63) + (b & 63) * 64) + 4096) & 4095];
    return (g(ix, iy) * (1 - fx) + g(ix + 1, iy) * fx) * (1 - fy) + (g(ix, iy + 1) * (1 - fx) + g(ix + 1, iy + 1) * fx) * fy;
  }
  const fbm = (x, y) => noise2(x, y) * .55 + noise2(x * 2.1 + 7, y * 2.1 + 3) * .3 + noise2(x * 4.3 + 1, y * 4.3 + 9) * .15;
  const P = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

  function build(L, i) {
    const yL = Math.round(H * (H > W ? .34 : .55)), yS = Math.round(H * (H > W ? .5 : .75)), r = srand(41), u = Math.min(1.25, Math.max(.7, H / 300));   // the lake's far shore, its near shore, and a size unit
    const [bs, xs] = mk(W, H), [b, xl] = mk(W, H); let x = xs; const img = x.createImageData(W, yL + 2), sky = L.sky.map(rgb), D = img.data;
    const sun = L.sun ? [L.sun[2] * W, L.sun[3] * yL * 1.4] : null, halo = L.sun ? rgb(L.sun[1]) : null;
    for (let y = 0; y < yL + 2; y++) for (let X = 0; X < W; X++) {
      const f = Math.pow(y / yL, 1.1) * (sky.length - 1), a = Math.min(sky.length - 2, Math.floor(f)), d = (B4[(y & 3) * 4 + (X & 3)] + .5) / 16; let c = f - a > d ? sky[a + 1] : sky[a];
      if (sun) { const q = 1 - Math.hypot(X - sun[0], (y - sun[1]) * 1.15) / (H * .42); if (q > 0) { const s = Math.floor(Math.pow(q, 1.8) * 7 + d) / 7 * .75; c = c.map((v, j) => v + (halo[j] - v) * s); } }
      const o = (y * W + X) * 4; D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    if (L.aurora || L.blaze) for (let n = 0; n < W * .4; n++) P(x, r() * W, r() * r() * yL * .8, 1, 1, n % 5 ? mix(L.sky[2], '#ffffff', .35) : '#ffffff');
    if (sun) { const R = (L.aurora ? 9 : 11) * u; for (let y = -R; y <= R; y++) { const w = Math.sqrt(R * R - y * y); P(x, sun[0] - w, sun[1] + y, w * 2, 1, L.sun[0]); } if (L.aurora) for (const [a, c, q] of [[-3, -2, 2.4], [3, 3, 1.8], [2, -4, 1.3], [-2, 4, 1.4]]) for (let y = -q; y <= q; y++) P(x, sun[0] + a - q, sun[1] + c + y, q * 2, 1, '#d4dcf4'); }
    // clouds: heaps of round billows, each pixel lit by the billow it belongs to
    const heap = (X0, base, w, h, seed) => {
      const q = srand(seed), c = L.cloud, lum = new Float32Array(Math.ceil(w) * Math.ceil(h)).fill(-1), cw = Math.ceil(w), ch = Math.ceil(h), blobs = [];
      for (let n = 0; n < 46; n++) { const a = q(), top = Math.pow(Math.sin(a * Math.PI), .8) * (.55 + .45 * noise2(a * 5 + seed, 2)), R = h * (.09 + .13 * q()) * (.6 + top * .6), y = ch - R * .7 - q() * Math.max(0, h * top - R * 1.7); blobs.push([R + a * (w - 2 * R), y, R]); }
      blobs.sort((a, b2) => a[1] - b2[1]);
      for (const [bx, by, R] of blobs) for (let y = Math.floor(by - R); y <= by + R; y++) for (let X = Math.floor(bx - R); X <= bx + R; X++) { if (X < 0 || y < 0 || X >= cw || y >= ch - 1) continue; const a = (X - bx) / R, e = (y - by) / R, d = a * a + e * e + (noise2(X * .5, y * .5) - .5) * .5; if (d < 1) lum[y * cw + X] = .55 - (a * .5 + e * .85) * .42 - d * .12; }
      for (let y = 0; y < ch; y++) for (let X = 0; X < cw; X++) { let l = lum[y * cw + X]; if (l < 0 && l > -.5) l = 0; if (l < 0) continue; l -= Math.pow(y / ch, 3) * .4; const s = Math.max(0, Math.min(3, Math.floor(l * 4 + (B4[(y & 3) * 4 + (X & 3)] / 16 - .5) * .7))); P(x, X0 + X, base - ch + y, 1, 1, c[s]); }
    };
    if (!L.aurora) { heap(W * .5, yL * .74, W * .5 + 40, yL * .62, 5); heap(-W * .1, yL * .74, W * .44, yL * .4, 9); heap(W * .34, yL * .3, W * .2, yL * .12, 14); }
    x = xl;
    // mountains: ridges with slanting faces, each face either in the light or in the shade
    const range = (base, amp, cols, seed, freq, snow) => {
      const top = X => base - amp * (.12 + .5 * noise2(X * freq + seed, seed) + .3 * (1 - Math.abs(noise2(X * freq * 2.3 + seed, seed + 4) * 2 - 1)) + .2 * fbm(X * freq * 7, seed));
      for (let X = 0; X < W; X++) { const t = top(X), sl = Math.max(-1, Math.min(1, (top(X + 13) - top(X - 13)) / 9)); for (let y = Math.round(t); y < yL + 2; y++) {
        const dep = (y - t) / amp, g1 = noise2((X + (y - t) * .6) * freq * 9 + seed, y * .018), g2 = noise2((X - (y - t) * .6) * freq * 9 + seed + 20, y * .018), v = fbm(X * freq * 8, y * .05) * .3 + (g1 * (.5 + sl * .5) + g2 * (.5 - sl * .5)) * .7, d = (B4[(y & 3) * 4 + (X & 3)] / 16 - .5) * .12, lit = v - sl * .13 + d;
        let c = lit > .62 ? cols[2] : lit > .46 ? cols[1] : cols[0]; if (dep < snow * (.6 + v) && lit > .45) c = cols[3];
        const hz = clamp01((y - base + amp * .5) / (amp * .8)) * .55; if (hz * 5 % 1 > (B4[(y & 3) * 4 + (X & 3)] + .5) / 16) c = mix(c, L.haze, Math.min(1, Math.ceil(hz * 5) / 5)); else c = mix(c, L.haze, Math.floor(hz * 5) / 5);
        P(x, X, y, 1, 1, c); } }
    };
    range(yL - 4, yL * .6, L.far, 3.3, .0145, L.aurora ? .5 : .16);
    range(yL, yL * .3, L.far.map(c => mix(c, L.aurora ? '#2a4488' : L.tree[1], .34)), 8.1, .019, L.aurora ? .3 : 0);
    // rows of forest, darker toward us
    const trees = (yy, h0, h1, q, seed, x0 = -6, x1 = W + 6, gap = .34) => {
      const e = srand(seed), pal = L.tree.map((c, j) => mix(c, L.haze, q * (j > 2 ? .85 : 1))); pal.mono = true;
      const g = X => (typeof yy === 'function' ? yy(X) : yy + Math.sin(X * .03 + seed) * 2.5);
      for (let X = Math.max(0, x0); X < Math.min(W, x1); X++) P(x, X, g(X), 1, yL + 1 - g(X) > 0 ? yL + 1 - g(X) : 2, pal[1]);
      for (let X = x0; X < x1; X += (h0 + e() * (h1 - h0)) * gap) { const hh = Math.round((h0 + e() * (h1 - h0)) * (.75 + .5 * noise2(X * .04, seed))), t = ART.spruce(hh, pal, Math.floor(X * 3 + seed)); x.drawImage(t, Math.round(X - t.width / 2), Math.round(g(X)) - hh + 2); }
    };
    trees(yL - 9, 7 * u, 12 * u, .58, 21); trees(yL - 4, 10 * u, 18 * u, .36, 22);
    // the cliff on the right with its waterfall
    const cl = W * (H > W ? .62 : .7), ct0 = X => yL - yL * .4 * sm(clamp01((X - cl) / (W * .07))) - 5 * fbm(X * .06, 4) - (X > W * .88 ? (X - W * .88) * .25 : 0), fall = [Math.round(W * (H > W ? .8 : .815)), Math.round(10 * u)], mid = fall[0] + fall[1] / 2;
    const notch = X => 1 - sm(clamp01((Math.abs(X - mid) - fall[1] * .5) / (fall[1] * .9))), ct = X => { const q = notch(X); return ct0(X) * (1 - q) + (ct0(mid) + 7 * u) * q; };   // the stream has cut a notch into the edge of the cliff
    for (let X = Math.floor(cl - 4); X < W; X++) for (let y = Math.round(ct(X)); y < yL + 3; y++) {
      const dep = y - ct(X), col = Math.floor(X / 5 + noise2(X * .2, y * .02) * 2.4), v = noise2(col * 1.7, y * .06) * .6 + fbm(X * .16, y * .05) * .5 + (B4[(y & 3) * 4 + (X & 3)] / 16 - .5) * .14;
      let c = L.cliff[v > .74 ? 3 : v > .56 ? 2 : v > .4 ? 1 : 0]; if (dep < 3 + 4 * noise2(X * .2, 8)) c = L.ground[dep < 1.5 ? 3 : 2]; else if (noise2(X * .13, y * .16) > .7) c = L.ground[noise2(X * .5, y * .5) > .5 ? 2 : 1];   // moss on the ledges
      P(x, X, y, 1, 1, c);
    }
    {   // the forest further back, where the stream comes from: it closes the gap in the trees above the fall
      const e = srand(41), pal = L.tree.map((c, j) => mix(c, L.haze, j > 2 ? .2 : .3)); pal.mono = true;
      for (let X = mid - fall[1] * 1.9; X < mid + fall[1] * 1.9; X += 3 + e() * 2.5) { const hh = Math.round((9 + e() * 8) * u), t = ART.spruce(hh, pal, Math.floor(e() * 90)), y = Math.round(Math.min(ct(X), ct(mid)) - 1); x.drawImage(t, Math.round(X - t.width / 2), y - hh + 3); }
    }
    { const e = srand(77), pal = L.tree.slice(); for (let X = cl + W * .05; X < W + 5; X += 4 + e() * 7) { if (Math.abs(X - mid) < fall[1] * .5 + 5 * u) continue; const hh = Math.round((13 + e() * 17) * u), t = ART.spruce(hh, pal, Math.floor(e() * 90)); x.drawImage(t, Math.round(X - t.width / 2), Math.round(ct(X)) - hh + 3); } }
    const fy = Math.round(ct(mid)) - 1, lip = i => fy + Math.round(Math.pow((i + .5 - fall[1] / 2) / (fall[1] / 2), 2) * 2.4 * u);   // the water bends over the edge: highest in the middle
    {
      const wet = mix(L.cliff[2], L.fall || L.glint, .7), up = mix(L.water, L.fall || L.glint, .5), top = mix(L.water, L.fall || L.glint, .85);
      for (let i = -3; i < fall[1] + 3; i++) P(x, fall[0] + i, lip(Math.max(0, Math.min(fall[1] - 1, i))) + 1, 1, yL - fy, L.cliff[0]);   // wet, dark rock on both sides
      for (let i = 0; i < fall[1]; i++) P(x, fall[0] + i, lip(i), 1, yL - lip(i), wet);
      for (let r = 0; r < 4 * u; r++) { const hw = fall[1] * .5 * (1 - r / (6 * u)); P(x, mid - hw + Math.sin(r * .9) * 1.2, fy - r, hw * 2, 1, r % 2 ? up : top); }   // the stream coming toward the edge
      const e = srand(93), stone = (X, y, w) => { w = Math.max(3, Math.round(w)); const h = Math.max(2, Math.round(w * .62)); for (let a = 0; a < w; a++) { const hh = Math.round(h * Math.sqrt(1 - Math.pow((a + .5) / w * 2 - 1, 2))); P(x, X - w / 2 + a, y - hh, 1, hh + 2, L.cliff[a < w * .55 ? 2 : 1]); P(x, X - w / 2 + a, y - hh, 1, 1, L.ground[e() < .6 ? 3 : 2]); if (hh > 2) P(x, X - w / 2 + a, y, 1, 2, L.cliff[0]); } };
      for (const [q, dy, w] of [[-.78, 1, 6], [-.6, 3.5, 4], [.8, 1, 7], [.6, 4, 4], [-1.25, -1.5, 5], [1.3, -2, 5]]) stone(mid + q * fall[1], ct(mid) + dy * u, w * u);   // boulders on the shoulders hold the water in
    }
    if (L.blaze) {   // the smoke of the burning shore towers up into a storm cloud of its own
      const c = ART.pyrocb(Math.round(yL * .98), 1), [d, dx] = mk(c.width, c.height); dx.drawImage(c, 0, 0); dx.globalCompositeOperation = 'source-atop'; dx.globalAlpha = .5; dx.fillStyle = '#4a1430'; dx.fillRect(0, 0, d.width, d.height);
      dx.globalAlpha = 1; dx.fillStyle = '#d8481c';   // lit from below, in dithered steps
      for (let y = Math.round(d.height * .4); y < d.height; y++) for (let X = 0; X < d.width; X++) { const a = Math.floor((y / d.height - .4) / .6 * 7 + B4[(y & 3) * 4 + (X & 3)] / 16) / 12; if (a > 0) { dx.globalAlpha = a; dx.fillRect(X, y, 1, 1); } }
      x.drawImage(d, Math.round(W * (H > W ? .5 : .36) - d.width * .42), Math.round(yL - 4 - d.height));
    }
    if (L.blaze) for (let n = 0; n < W * .8; n++) { const X = r() * W * .66, h = 4 + r() * 26 * noise2(X * .03, 5) * clamp01((W * .66 - X) / 30); P(x, X, yL - 4 - h, 2, h, '#e8481c'); P(x, X, yL - 4 - h * .6, 1, h * .6, '#ffb03c'); }
    const near = L.blaze ? mk(W, H) : null; if (near) x = near[1];   // black trees stand in front of the flames
    trees(yL + 1, 15 * u, 27 * u, L.blaze ? .04 : .2, 23, -6, cl + 12, L.blaze ? .5 : .3);
    if (near) { x = xl; x.drawImage(near[0], 0, 0); }
    // the lake is painted anew for every picture (function lake); what stands on the near bank goes on a sheet of its own, in front of it
    { const e = srand(58); for (const [q, w] of [[-.95, 6], [-.62, 4], [.72, 5], [1.05, 7], [-1.5, 3], [1.6, 4]]) { const X = mid + q * fall[1], ww = Math.max(3, Math.round(w * u)), h = Math.round(ww * (.55 + e() * .2)); for (let a = 0; a < ww; a++) { const hh = Math.round(h * Math.sqrt(1 - Math.pow((a + .5) / ww * 2 - 1, 2))); P(x, X - ww / 2 + a, yL + 1 - hh, 1, hh + 1, L.cliff[a < ww * .5 ? 1 : 0]); P(x, X - ww / 2 + a, yL + 1 - hh, 1, 1, L.cliff[2]); } } }   // wet rocks where the fall lands
    const [sh, xsh] = mk(W, H); x = xsh;
    // the near bank
    const bank = X => { const q = X / W; return yS + 7 - 24 * u * Math.pow(clamp01(1 - q / .46), 1.2) - 16 * u * Math.pow(clamp01((q - .64) / .36), 1.3) + 3 * noise2(X * .06, 31); };
    for (let X = 0; X < W; X++) for (let y = Math.round(bank(X)); y < H; y++) {
      const d = y - bank(X), v = .5 + (fbm(X * .035, y * .1) - .5) * (L.k === 'winter' ? .7 : .95) + (B4[(y & 3) * 4 + (X & 3)] / 16 - .5) * .2 - clamp01(d / (H - yS)) * .34 + .06; let c = L.ground[v > .66 ? 3 : v > .5 ? 2 : v > .34 ? 1 : 0]; if (d < 1.5) c = L.ground[3]; else if (d < 3) c = L.ground[0];
      if (L.flood && d > 4) { const m = noise2(X * .03 + 4, y * .16) * .75 + fbm(X * .12, y * .3) * .25 + (B4[(y & 3) * 4 + (X & 3)] / 16 - .5) * .035; if (m > .69) c = m > .745 ? '#eef4fa' : m > .71 ? '#b8cfe2' : '#7c9cb4'; }   // the last snow
      P(x, X, y, 1, 1, c);
    }
    { const e = srand(5); for (let n = 0; n < W * (L.k === 'winter' ? .4 : 1.6); n++) { const X = e() * W, y = bank(X) + 2 + e() * (H - yS), h = 2 + e() * 4; P(x, X, y - h, 1, h, L.ground[e() < .3 ? 3 : e() < .6 ? 2 : 1]); if ((L.k === 'summer' && e() < .06) || (L.flood && e() < .1)) P(x, X, y - h - 1, 2, 1, L.flood ? (e() < .55 ? '#b48cf0' : '#ffe860') : e() < .5 ? '#f49cc8' : '#fff4c0'); }
      for (let n = 0; n < 9; n++) { const X = e() * W, y = bank(X) + 1 + e() * 5, w = 6 + e() * 11, h = w * .55; for (let j = 0; j < h; j++) { const q = Math.sqrt(1 - Math.pow(1 - j / h, 2)) * w / 2; P(x, X - q, y - h + j, q * 2, 1, L.cliff[j < h * .3 ? 3 : j < h * .7 ? 2 : 1]); P(x, X + q * .2, y - h + j, q * .8, 1, L.cliff[j < h * .3 ? 2 : 1]); } P(x, X - w / 2, y, w + 3, 1, L.ground[0]); } }
    // the cabin on the left bank
    const c0 = [Math.round(W * (H > W ? .3 : .137)), 0]; c0[1] = Math.round(bank(c0[0]) + 9 * u);
    cabin(x, c0[0], c0[1], L);
    { const e = srand(15); for (const [q, h] of [[-26, 50], [-17, 36], [34, 40], [43, 27], [-38, 60]]) { const X = c0[0] + q * u + 9, hh = Math.round(h * u), t = ART.spruce(hh, L.tree, Math.floor(e() * 50)); x.drawImage(t, Math.round(X - t.width / 2), Math.round(bank(Math.max(0, Math.min(W - 1, X)))) + 4 - hh + (q > 0 ? 3 : 0)); } }
    // the frame: old trees close to us, almost black, with a thin edge of light
    const [f, g] = mk(W, H);
    const trunk = (X, w, lean, seed) => { for (let y = 0; y < H; y++) { const q = y / H, ww = w * (.72 + .28 * q) + Math.pow(Math.max(0, q - .84) / .16, 2) * w * .9, xx = X + lean * (1 - q) * 30 + Math.sin(y * .03 + seed) * 2; P(g, xx - ww / 2, y, ww, 1, L.front);
        for (let j = 0; j < ww; j++) { const v = noise2((xx - ww / 2 + j) * .55 + seed, y * .07); if (v > .62) P(g, xx - ww / 2 + j, y, 1, 1, mix(L.front, L.rim, X < W / 2 ? .1 + .34 * j / ww : .1 + .34 * (1 - j / ww))); }
        const e = X < W / 2 ? xx + ww / 2 - 1 : xx - ww / 2; if (noise2(y * .11, seed) > .3) P(g, e, y, 1, 1, mix(L.front, L.rim, .85)); if (noise2(y * .11, seed) > .55) P(g, e + (X < W / 2 ? -1 : 1), y, 1, 1, mix(L.front, L.rim, .5)); } };
    const bough = (X, y, len, dir, seed) => { const e = srand(seed); for (let n = 0; n < len; n++) { const px = X + n * dir, py = y + Math.pow(n / len, 1.6) * len * .3, hh = (1 - Math.pow(n / len, 2) * .8) * 15 * u * (.5 + .5 * Math.abs(Math.sin(n * .33 + seed))); P(g, px, py, 1, 2, L.front); for (let j = 0; j < hh; j++) if (e() > j / hh * .55) P(g, px - dir * j * .3, py + j, 1, 1, j < 2 && e() < .5 ? mix(L.front, L.leaf[3], .55) : j < hh * .4 && e() < .3 ? mix(L.front, L.leaf[2], .45) : e() < .12 ? mix(L.front, L.leaf[1], .5) : L.front); } };
    const nar = H > W ? .55 : 1;
    trunk(W * .015, 25 * u * nar, .25, 3); trunk(W * .985, 30 * u * nar, -.3, 9); if (H < W) { trunk(W * .075, 9 * u, .1, 5); trunk(W * .925, 7 * u, -.1, 12); }
    [[0, -4, .3, 1, 2], [0, 15, .2, 1, 5], [W, -6, .34, -1, 7], [W, 14, .22, -1, 4], [0, 44, .1, 1, 8], [W, 50, .1, -1, 6], [W * .3, -9, .16, 1, 11], [W * .72, -9, .14, -1, 13]].forEach(([X, y, l, d, s]) => bough(X, y * u, W * l, d, s));
    { const e = srand(63); for (let X = -4; X < W + 4; X += 3 + e() * 4) { const edge = Math.pow(Math.abs(X / W - .5) * 2, 1.6), h = (6 + edge * 26) * (.6 + e() * .6) * u, lean = (e() - .5) * 9, tone = e(); for (let j = 0; j < h; j++) { const q = j / h, px = X + lean * q * q, py = H - j, w = Math.max(0, (1 - q) * 3.4); P(g, px - w, py + w * .4, w * 2 + 1, 1, tone < .24 && q > .4 ? mix(L.front, L.rim, .55) : tone < .5 && q > .5 ? mix(L.front, L.leaf[1], .55) : L.front); } } }   // ferns and grass at our feet
    return { bs, b, sh, mid, near: near && near[0], f, yL, yS, fall: [fall[0], fy, fall[1]], lip, cab: c0, u, L, bank };
  }
  function cabin(x, X, Y, L) {   // logs, a deep roof, one lamp in the window
    const lamp = L.k === 'summer' ? .55 : 1, sh = L.k === 'fire' ? .6 : L.k === 'winter' ? .38 : L.k === 'autumn' ? .16 : .06, q = c => mix(c, L.front, sh), snow = L.k === 'winter';
    P(x, X - 14, Y, 46, 2, L.ground[0]);
    for (let j = 0; j < 15; j++) { P(x, X - 12, Y - 15 + j, 26, 1, q(j % 3 === 2 ? '#54301f' : j % 3 ? '#8c5230' : '#b8703c')); P(x, X + 14, Y - 15 + j, 14, 1, q(j % 3 === 2 ? '#2c1a1c' : j % 3 ? '#4e2c24' : '#603628')); }
    for (let j = 0; j < 15; j++) { P(x, X - 17 + j * .7, Y - 14 - j, 32 - j * .1, 1, q(snow ? (j % 4 ? '#dce8ff' : '#ffffff') : j % 3 === 0 ? '#8c4434' : j % 3 === 1 ? '#6c3230' : '#562a2c')); P(x, X + 14 + j * .55, Y - 14 - j, Math.max(1, 17 - j * 1.1), 1, q(snow ? '#8ca4d8' : '#341c24')); }
    P(x, X - 17, Y - 14, 33, 1, q('#2c161c')); P(x, X + 5, Y - 37, 5, 11, q('#6c6468')); P(x, X + 5, Y - 37, 2, 11, q('#948a88')); if (snow) P(x, X + 4, Y - 38, 7, 2, '#ffffff');
    P(x, X - 8, Y - 11, 7, 6, mix('#4a2a1c', '#ffd868', lamp)); P(x, X - 8, Y - 11, 3, 3, mix('#6a3a24', '#fff6c8', lamp)); P(x, X - 5, Y - 11, 1, 6, q('#54301f')); P(x, X - 8, Y - 8, 7, 1, q('#54301f'));
    P(x, X + 4, Y - 11, 6, 11, q('#3a1e1a')); P(x, X + 4, Y - 11, 1, 11, q('#6a3a24')); P(x, X + 9, Y - 6, 1, 1, '#ffd868'); P(x, X + 19, Y - 11, 4, 5, mix('#4a2a1c', '#f0a848', lamp));
  }

  function draw(c, M, now) {
    const { L, yL, yS, u, fall, cab } = M; c.globalAlpha = 1; c.drawImage(M.bs, 0, 0);
    if (L.aurora) {   // curtains of green light
      c.globalCompositeOperation = 'screen';
      for (const [q, col, ph, k] of [[.5, '#38f0a0', 0, 1], [.62, '#30c8c0', 2.2, .7], [.4, '#8a6cff', 4.1, .6]]) for (let X = 0; X < W; X += 2) {
        let y = yL * (q + .15 * wave(now, 6200, X * .011 + ph) + .05 * wave(now, 3900, ph - X * .031)), ray = noise2(X * .11 + 5 * wave(now, 6400) + ph * 9, 2 + 5 * wave(now, 6400, 1.57)), h = yL * (.16 + .36 * ray), a = k * (.25 + .5 * ray) * (.5 + .5 * wave(now, 5100, ph - X * .013));
        const y1 = y + (ray - .5) * 13; for (let j = 0; j < 4; j++) { c.globalAlpha = Math.max(0, a * (.62 - j * .17)); P(c, X, y1 + j * 2, 2, 2, col); }   // the lower edge is ragged and soft
        for (let j = 0; j < 7; j++) { c.globalAlpha = Math.max(0, a * Math.pow(1 - j / 7, 1.5)); P(c, X, y1 - h * (j + 1) / 7, 2, Math.ceil(h / 7), col); }
      }
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
    }
    c.drawImage(M.b, 0, 0);
    const [fx, fy, fw] = fall; waterfall(c, M, now);
    if (L.geese) geese(c, L, yL, u, now);
    if (L.blaze) for (let i = 0; i < W * .2; i++) { const r = srand(i * 53 + 3), X = r() * W * .64, h = (6 + r() * 22) * u * (.25 + noise2(X * .03, 5)) * (.3 + .7 * clamp01((W * .66 - X) / 40)), f = ART.flame(Math.max(3, Math.round(h * (.85 + .2 * wave(now, 160, i)))), (step(now, 110, 4) + i) % 4); c.drawImage(f, Math.round(X), Math.round(yL - 2 - f.height - r() * 6)); }
    if (M.near) c.drawImage(M.near, 0, 0);
    lake(c, M, now); splash(c, M, now);
    // glitter on the lake, thickest under the sun and the lamp
    const sx = L.sun ? L.sun[2] * W : W * .3;
    for (let i = 0; i < W * .55; i++) { const r = srand(i * 97 + 5), life = turn(1500 + r() * 2200), q = now / life + r() * 9, n = srand(i * 31 + (LOOP ? Math.floor(q) % Math.round(LOOP / life) : Math.floor(q)) * 7 + 1), a = Math.sin((q % 1) * Math.PI), near = n() < .5, y = yL + 3 + Math.pow(n(), 1.2) * (yS - yL + 6), X = near ? sx + (n() - .5) * (12 + (y - yL) * 1.6) : n() * W; if (y > M.bank(clamp01(X / W) * (W - 1)) - 2) continue; c.globalAlpha = a * (near ? .95 : .4); P(c, X, y, 1 + n() * (near ? 5 : 8), 1, L.glint); }
    c.globalAlpha = 1;
    c.drawImage(M.sh, 0, 0);
    c.globalCompositeOperation = 'screen';
    if (L.blaze) { const g = ART.glow(Math.round(W * .42), Math.round(yL * .5), '#b83414'); c.globalAlpha = .6 + .06 * wave(now, 300); c.drawImage(g, Math.round(-W * .1), Math.round(yL * .5)); }
    { const g = ART.glow(Math.round(26 * u), Math.round(17 * u), '#c87424'); c.globalAlpha = (L.k === 'summer' ? .3 : .75) + .05 * wave(now, 370); c.drawImage(g, Math.round(cab[0] - 4 - g.width / 2), Math.round(cab[1] - 6 - g.height / 2)); }
    if (L.beam) for (const [q, w, p] of [[.1, 30, 0], [.19, 12, 2], [.27, 46, 4], [.42, 18, 1], [.53, 34, 3], [.64, 12, 5]]) { const b = beam(M, w); c.globalAlpha = L.beam[1] * (.55 + .45 * wave(now, 3900, p)); c.drawImage(b, Math.round(q * W + (L.sun[2] - .3) * W * .5), 0); }
    c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 9; i++) { const q = (now / turn(5200) + i / 9) % 1, p = ART.puff(Math.round(1 + q * 4), L.k === 'fire' ? 2 : 1); c.globalAlpha = .5 * (1 - q) * Math.min(1, q * 8); c.drawImage(p, Math.round(cab[0] + 7 + q * 15 + Math.sin(q * 7 + i) * 2 - p.width / 2), Math.round(cab[1] - 39 - q * 34 - p.height / 2)); }
    c.globalAlpha = 1; c.drawImage(M.f, 0, 0);
    motes(c, L, now, u);
  }
  // ---- water ----
  // The stream falls faster the further it has fallen, so its strands grow longer on the way down; they fray at the foot.
  function waterfall(c, M, now) {
    const { L, yL, u } = M, [fx, fy, fw] = M.fall, ice = L.k === 'winter', fg = L.fall || L.glint, wc = [mix(L.water, fg, .42), mix(L.water, fg, .7), fg], ic = [mix(L.cliff[2], fg, .35), mix(L.cliff[3], fg, .4), fg], sc = flow(now, .0046), h1 = yL - fy;
    for (let i = L.flood ? -2 : -1; i < fw + (L.flood ? 2 : 1); i++) {
      const out = i < 0 || i >= fw, y0 = M.lip(Math.max(0, Math.min(fw - 1, i))) + (out ? 5 * u : 0), side = Math.abs((i + .5) / fw - .5) * 2, frozen = ice && side > .34, widen = Math.sin(i * 2.3) * .5;
      for (let y = y0; y <= yL; y++) {
        const h = y - y0, v = noise2(i * 1.3 + 3, Math.sqrt(h + 6) * 3.1 - (frozen ? 0 : sc)) * .72 + noise2(i * .45 + 30, Math.sqrt(h + 6) * 1.5 - (frozen ? 0 : sc)) * .28, thin = out ? .62 : side > .8 ? .4 : 0;
        if (v < thin && h > 2) continue; const end = clamp01((h / h1 - .8) / .2), t = B4[(y & 3) * 4 + ((fx + i) & 3)] / 16, b = v + end * .22 + (h < 3 * u ? .3 * (1 - h / (3 * u)) : 0) + (t - .5) * .1;
        P(c, fx + i + widen * end * 2 - (end > .6 ? .5 : 0), y, end > .6 ? 2 : 1, 1, (frozen ? ic : wc)[b > .62 ? 2 : b > .42 ? 1 : 0]);
      }
    }
    if (!ice) for (let i = 0; i < 5; i++) { const q = (now / turn(900) + i * .37) % 1; c.globalAlpha = 1 - q; P(c, fx + fw / 2 + (i - 2) * fw * .24, fy - 3 * u * (1 - q), 2, 1, fg); } c.globalAlpha = 1;   // ripples running toward the edge
  }
  // The lake mirrors the picture above it as it is at this moment. Small waves bend the mirror: they look low and narrow far away and larger near us.
  // Rings run out from the foot of the fall, and foam drifts away from it.
  let wv = null;
  function lake(c, M, now) {
    const { L, yL, yS, u, mid } = M, fw = M.fall[2], rows = yS - yL + 26, up = Math.min(yL, Math.ceil(rows * 1.4) + 22), src = c.getImageData(0, yL - up, W, up).data;
    if (!wv || wv.img.width !== W || wv.img.height !== rows) { const [cv2, x2] = mk(W, rows); wv = { cv: cv2, x: x2, img: x2.createImageData(W, rows), bank: null }; } const D = wv.img.data, wat = rgb(L.water), gl = rgb(L.fall || L.glint), f1 = flow(now, .0016), f2 = flow(now, .0013), f3 = flow(now, .003), rg = wave.bind(null, now, 230), calm = L.k === 'winter' ? .6 : 1, half = fw / 2, bankY = M.by || (M.by = Float32Array.from({ length: W }, (_, X) => M.bank(X) + 1 - yL)), big = L.flood ? 1.25 : L.k === 'winter' ? .7 : 1;
    for (let y = 0; y < rows; y++) {
      const q = Math.min(1.2, y / (yS - yL)), V = Math.log(1 + .05 * y) * 17, k1 = .1 / (1 + .03 * y), k2 = .21 / (1 + .035 * y), amp = (.6 + q * 8) * calm;
      for (let X = 0; X < W; X++) {
        if (y > bankY[X]) continue; const dx = X - mid, dist = Math.hypot(dx / half, y / (half * .42)), t = (B4[(y & 3) * 4 + (X & 3)] + .5) / 16;
        let sl = noise2(dx * k1 + 11, V * .8 - f1) + noise2(dx * k2 + 40, V * 1.3 + f2) - 1; if (dist < 13) sl += .75 * big * rg(-dist * 2.1) * Math.min(1, dist / 2.5) * (1 - dist / 13);
        let sy = up - 2 - Math.floor(y * 1.4 + sl * amp), sx = X + Math.round(sl * (1.4 + q * 6.5) * calm); if (sy > up - 1) sy = up - 1; if (sy < 0) sy = 0; if (sx < 0) sx = 0; else if (sx >= W) sx = W - 1;
        const s = (sy * W + sx) * 4, o = (y * W + X) * 4; let k = .2 + q * .44 + (Math.abs(dx) < half + 3 && sl < .1 ? Math.min(.24, y * .008) : 0) + (sl > .3 ? .16 : sl < -.32 ? -.1 : 0); k = Math.floor(k * 9 + t * .8) / 9; let g = y < 1 && noise2(X * .06, 3) > .45 ? .4 : 0;
        if (dist < 11) {   // foam: a white boil at the foot, torn into rafts further out
          const F = Math.exp(-dist * .3 / big) * 1.22, n = noise2(dx * .34 + 9, y * .9 + dist * .8 - f3) * .7 + noise2(dx * .8 + 3, y * 1.7 - f3) * .3 + (t - .5) * .12; if (n < F) g = n < F - .3 ? .96 : n < F - .12 ? .72 : .46;
        } else if (Math.abs(dx) < half * (1.6 + y * .07) && noise2(dx * .13 + 5, V * 1.5 - f1) > .8 - .1 * big * (1 - q)) g = Math.max(g, .34 * (1 - q * .6));   // thin lines of foam drift on with the current
        for (let j = 0; j < 3; j++) { const v = src[s + j] * (1 - k) + wat[j] * k; D[o + j] = v + (gl[j] - v) * g; } D[o + 3] = 255;
      }
    }
    wv.x.putImageData(wv.img, 0, 0); c.drawImage(wv.cv, 0, yL + 1);
  }
  // drops thrown up at the foot, and the mist that rises from it
  function splash(c, M, now) {
    const { L, yL, u, mid } = M, fw = M.fall[2], big = L.flood ? 1.3 : L.k === 'winter' ? .5 : 1, fg = L.fall || L.glint;
    for (let i = 0; i < 26 * big; i++) { const r = srand(i * 71 + 9), per = turn(620 + r() * 620), q = (now / per + r()) % 1, a = r() * 2 - 1, vx = (a * 9 + (r() - .5) * 8) * u, h = (3 + r() * 7) * u * big; c.globalAlpha = .95 - q * .5; P(c, mid + a * fw * .42 + vx * q, yL + 1 + q * 2 - h * 4 * q * (1 - q), r() < .3 ? 2 : 1, 1, fg); }
    const m = mix(L.haze, '#ffffff', L.blaze ? .15 : .55);
    for (let i = 0; i < 9; i++) { const r = srand(i * 37 + 2), q = (now / turn(4600) + i / 9) % 1, rx = Math.round((7 + q * 17) * u * (.8 + .2 * big)), g = ART.glow(rx, Math.round((4 + q * 8) * u), m); c.globalAlpha = .62 * big * Math.pow(Math.sin(Math.PI * Math.min(1, q * 1.15 + .02)) , 2) * (1 - q * .5); if (q < .86) c.drawImage(g, Math.round(mid + (r() - .5) * fw * (1 + q * 2.4) - g.width / 2), Math.round(yL - q * 17 * u * big - g.height / 2)); }
    c.globalAlpha = 1;
  }
  // a V of geese crosses the sky: north in spring, south in autumn
  function geese(c, L, yL, u, now) {
    const p = now / turn(40000) % 1, dir = L.geese, X0 = dir > 0 ? -70 + p * (W + 190) : W + 70 - p * (W + 190), y0 = yL * (.3 - .1 * p) + wave(now, 4200) * 3, col = mix(L.sky[0], '#10101c', .62);
    for (let i = 0; i < 11; i++) { const s = i % 2 ? 1 : -1, n = Math.ceil(i / 2), x = X0 - dir * n * 9 + wave(now, 1500, i) * 1.2, y = y0 + s * n * 3.4 + (s > 0 ? n * .8 : 0), f = [0, 1, 2, 1][(step(now, 120, 4) + i * 3) % 4], w = f === 1 ? 0 : f ? 1 : -1; P(c, x - 1, y, 4, 1, col); P(c, x + (dir > 0 ? 3 : -2), y - (n ? 0 : 0), 1, 1, col); P(c, x, y + w, 2, 1, col); P(c, x - (dir > 0 ? 1 : -1), y + w * 2, 2, 1, col); }
  }
  // One picture on any canvas, w x h art pixels; with loop (ms) everything comes round again after that time. Used for the moving wallpapers.
  const kept = {};
  function paint(canvas, k, w, h, now, loop = 0) {
    const old = [W, H, LOOP]; W = w; H = h; LOOP = loop; const c = canvas.ctx || (canvas.width = w, canvas.height = h, canvas.ctx = canvas.getContext('2d', { willReadFrequently: true })), id = k + w + 'x' + h;
    draw(c, kept[id] || (kept[id] = build(LOOKS.find(l => l.k === k), 0)), now); [W, H, LOOP] = old;
  }
  function beam(M, w) {
    const key = 'b' + w; if (M[key]) return M[key];
    const h = Math.round(H * .8), lean = .55, bw = Math.round(w + h * lean), [c, x] = mk(bw, h), img = x.createImageData(bw, h), [r, g, b] = rgb(M.L.beam[0]);
    for (let y = 0; y < h; y++) for (let X = 0; X < bw; X++) { const u = (X - y * lean) / w; if (u < 0 || u > 1) continue; const a = Math.pow(1 - y / h, 1.1) * Math.min(1, Math.min(u, 1 - u) * 4), o = (y * bw + X) * 4; img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = Math.floor(a * 12 + B4[(y & 3) * 4 + (X & 3)] / 16) / 12 * 255; }
    x.putImageData(img, 0, 0); return M[key] = c;
  }
  function motes(c, L, now, u) {
    const n = Math.round(W * H / (L.air === 'snow' ? 700 : 1500));
    for (let i = 0; i < n; i++) {
      const r = srand(i * 7919 + 13), a = r(), b = r(), d = r(), e = r();
      if (L.air === 'pollen') { const g = wave(now, 800, i * 2.1); if (g < 0) continue; c.globalAlpha = g * .85; P(c, a * W + wave(now, 2400, i) * 14, b * H + wave(now, 3100, i * 1.7) * 11, d > .85 ? 2 : 1, d > .85 ? 2 : 1, d > .5 ? '#fff8c0' : '#d8f088'); continue; }
      // things that fall or rise: p is how far along its way, x follows from p, so each one may start again unseen, above or below the picture
      const v = L.air === 'fluff' ? .004 + d * .006 : L.air === 'leaves' ? .012 + d * .016 : L.air === 'snow' ? .008 + d * .018 : .014 + d * .024, D = LOOP ? v * LOOP / Math.max(1, Math.floor(v * LOOP / (H + 8))) : H + 8, p = (b * D + now * v) % D - 4, X = (q, per, w) => (((a * W + p * q + wave(now, per, i) * w) % W) + W) % W;
      if (L.air === 'leaves') { const t = (step(now, 170, 4) + i) % 4; c.globalAlpha = 1; P(c, X(1.1, 900, 12), p, t % 2 ? 1 : 3, t === 1 ? 3 : 2, L.leaf[1 + i % 3]); }
      else if (L.air === 'fluff') { if (i % 3) continue; c.globalAlpha = .55 + e * .4; const w = d > .6 ? 2 : 1; P(c, X(2.2, 2100, 16), p + wave(now, 1700, i * 1.3) * 5, w, w, '#fffdf4'); if (w > 1) { c.globalAlpha = .3; P(c, X(2.2, 2100, 16) - 1, p + wave(now, 1700, i * 1.3) * 5 + 1, 4, 1, '#fffdf4'); } }
      else if (L.air === 'snow') { c.globalAlpha = .5 + e * .5; P(c, X(.4, 1500, 8), p, d > .8 ? 2 : 1, d > .8 ? 2 : 1, '#ffffff'); }
      else { const y = H - p; c.globalAlpha = clamp01(y / H * 1.4) * (.5 + .5 * wave(now, 130, i * 3)); P(c, X(.5, 700, 9), y, d > .8 ? 2 : 1, 1, e > .5 ? '#ffd23f' : '#ff7a2a'); }
    }
    c.globalAlpha = 1;
  }

  const get = i => made[i] || (made[i] = build(LOOKS[i], i));
  let [offC, offX] = mk(1, 1);
  function size() {
    const vw = innerWidth, vh = innerHeight, s = Math.max(2, Math.round(Math.min(vh / 290, Math.max(vw / 480, vh / 420)))), w = Math.ceil(vw / s), h = Math.ceil(vh / s);
    if (w === W && h === H) return;
    W = w; H = h; made = []; cv.width = W; cv.height = H; cv.style.width = W * s + 'px'; cv.style.height = H * s + 'px'; [offC, offX] = mk(W, H); cx = cv.getContext('2d', { willReadFrequently: true }); offX = offC.getContext('2d', { willReadFrequently: true });
  }
  let last = 0, still = false;
  function frame(now) {
    raf = 0; if (!on) return; if (!(S && S.modal && S.modal.kind === 'intro')) { show(false); return; } raf = requestAnimationFrame(frame);
    if (now - last < 40) return; last = now;   // 25 pictures a second is plenty for a painting
    size(); if (!t0) t0 = now;
    const t = still ? 0 : now - t0, n = LOOKS.length, i = Math.floor(t / HOLD) % n, q = clamp01((t % HOLD - (HOLD - FADE)) / FADE);
    draw(cx, get(i), now);
    if (q > 0) { draw(offX, get((i + 1) % n), now); cx.globalAlpha = sm(q); cx.drawImage(offC, 0, 0); cx.globalAlpha = 1; }
    else if (!still && t % HOLD > 1500) get((i + 1) % n);   // paint the next season ahead of time
  }
  function show(v, look) {
    cv = cv || document.getElementById('scene'); if (!cv) return;
    if (look != null) t0 = performance.now() - look * HOLD - 10;
    if (v === on) return; on = v; cv.hidden = !v; document.body.classList.toggle('title', v);
    still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    if (v) { if (look == null) t0 = 0; last = 0; if (!raf) raf = requestAnimationFrame(frame); }
  }
  return { show, paint, LOOKS };
})();
