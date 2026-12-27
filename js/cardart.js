// ---------- Boreal Fire Seasons: card illustrations (128x80, painted in code) ----------
// One small painting per card (CARDS[*].g), composed with the painter in cardpaint.js: a dark near frame, a clear subject, forest and
// ranges sinking into haze, a lit sky. 1 canvas pixel = 1 art pixel. Results are cached. Also the little map sprites (CARDART.sprite).
// Usage: CARDART.draw(canvasElement, card.g)

const CARDART = (() => {
  const CW = PAINT.W, CH = PAINT.H, cache = {};
  let x = null;                                   // current 2D context while drawing a map sprite

  // ---------- low-level helpers for the map sprites ----------
  const R = Math.round;
  function P(px, py, w, h, c) { if (w <= 0 || h <= 0) return; x.fillStyle = c; x.fillRect(R(px), R(py), R(w), R(h)); }
  function px(a, b, c) { x.fillStyle = c; x.fillRect(R(a), R(b), 1, 1); }
  // sprite from strings; pal maps char -> colour; '.' is transparent
  function spr(rows, pal, ox, oy, flip) {
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = pal[r[i]]; if (c) px(ox + (flip ? r.length - 1 - i : i), oy + j, c); } });
  }
  const C = { skin: ['#f0c8a0', '#c8946a'], green: ['#4a6a3a', '#34502a'] };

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

  // ---------- vehicles ----------
  function mapScooper(ox, oy) {                         // CL-415 style amphibious bomber, facing right, ~26 x 12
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
  function mapTanker(ox, oy) {                          // large air tanker, facing right, ~32 x 11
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
  function mapCar(ox, oy, body) {                       // side view facing left, 12 x 7
    const [l, m, d] = body;
    P(ox + 3, oy, 6, 1, m); P(ox + 2, oy + 1, 8, 1, m); P(ox + 3, oy + 1, 2, 1, '#9ccbe0'); P(ox + 6, oy + 1, 3, 1, '#5a8aa8');
    P(ox, oy + 2, 12, 1, l); P(ox, oy + 3, 12, 2, m); P(ox, oy + 4, 12, 1, d);
    px(ox, oy + 3, '#ffe9a0'); px(ox + 11, oy + 3, '#d8402a');
    P(ox + 2, oy + 5, 3, 2, '#2a2626'); P(ox + 8, oy + 5, 3, 2, '#2a2626'); px(ox + 3, oy + 5, '#6a6462'); px(ox + 9, oy + 5, '#6a6462');
  }
  function mapDozer(ox, oy) {                           // bulldozer facing left, ~20 x 11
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

  // the vehicles and people of the card pictures, as stand-alone sprites for the animations on the map
  const SPR = {
    scooper: [26, 12, () => mapScooper(0, 0)], tanker: [33, 12, () => mapTanker(0, 0)], dozer: [20, 11, () => mapDozer(0, 0)], car: [12, 7, body => mapCar(0, 0, body)],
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


  // ---------- the hours and moods ----------
  const A = PAINT, { set, rect, line, poly, hull, limb, ball, disc, glow, mix, fig, handle, CL, rnd: rand, noise, bay } = A;
  const DAY = { sky: ['#1c6e96', '#3a94ac', '#74bcb8', '#b8dcb4', '#f4ecb0'], cloud: ['#6a9cb4', '#a4c8c8', '#e4ecc8', '#fffbe0'], far: ['#3c7a8c', '#5c9c9c', '#94c4a4', '#d8e8b8'], haze: '#a4d4b8', tree: ['#04181f', '#0a2f35', '#14503f', '#2f7a42', '#a4c84c'], needle: ['#0a2830', '#14483e', '#2a6e40', '#579644', '#c0d058'], leaf: ['#144c48', '#2f7e46', '#5ca84a', '#94c84e', '#e4f07a'],
    ground: ['#0c2e2c', '#1c5438', '#4c8a3c', '#b4d054'], rock: ['#1c3c48', '#3c5c5c', '#748c70', '#c0c088'], water: '#0f5a6c', glint: '#f4ffd8', sun: ['#fffbe0', '#ffe48a'], beam: '#fff2a8', front: '#03141a', rim: '#7ab048', smoke: ['#4c5a62', '#7a8482', '#b0b09c', '#e8dcb8'], shade: '#06303a', gold: '#ffe496' };
  const look = o => ({ ...DAY, ...o });
  const DAWN = look({ sky: ['#3c5c8c', '#6c84a8', '#b89cac', '#f0b898', '#ffdca0'], cloud: ['#7c7ca4', '#b494a8', '#f0b8a0', '#ffe8bc'], far: ['#5c7494', '#8490a4', '#c4a8a4', '#f8d0a8'], haze: '#e8c0a4', ground: ['#14302e', '#2c5440', '#6c8c48', '#d8cc68'], water: '#3c6880', glint: '#fff0c8', sun: ['#fff8d8', '#ffd08c'], beam: '#ffe0a0', rim: '#c89850', shade: '#142c48', gold: '#ffd098' });
  const GOLD = look({ sky: ['#2a6a88', '#5c98a0', '#b4b890', '#f4cc78', '#ffe08c'], cloud: ['#7c8c94', '#c0ac8c', '#f8d48c', '#fff4c4'], far: ['#4c7480', '#80947c', '#c4b478', '#f8dc90'], haze: '#ecc884', ground: ['#10302c', '#2c5a34', '#7c943c', '#f0d050'], tree: ['#04181f', '#0c3034', '#1c5038', '#5c7c34', '#e8c048'], needle: ['#0a2830', '#1c483a', '#3c6c38', '#849838', '#f0cc50'], sun: ['#fffce0', '#ffd668'], beam: '#ffe080', rim: '#d0a040', gold: '#ffd070', smoke: ['#5c5c60', '#8c8074', '#c8a87c', '#ffdc98'] });
  const SMOKE = look({ sky: ['#4c4854', '#7c5c58', '#b87850', '#e89c50', '#ffc468'], cloud: ['#5c4c54', '#8c645c', '#c88c60', '#f4b870'], far: ['#74605c', '#947058', '#bc8854', '#dca460'], haze: '#d89454', ground: ['#1a2428', '#3c4830', '#7c7438', '#e0a848'], tree: ['#0c161c', '#142a2e', '#2c4434', '#606438', '#e0a040'], needle: ['#0c161c', '#1c3230', '#3c5034', '#74703a', '#e8ac48'], water: '#5c4c50', glint: '#ffd890', sun: ['#fff0b0', '#ff9c48'], beam: '#ffb860', front: '#0a0e14', rim: '#d87830', smoke: ['#342c34', '#5c4a4a', '#8c6c5c', '#c89c70'], shade: '#1c2030', gold: '#ffb860', rock: ['#282c34', '#4c4844', '#8c7454', '#dca868'] });
  const BLAZE = look({ sky: ['#140e24', '#2c1430', '#581c38', '#9c3034', '#f0642c'], cloud: ['#1c1020', '#3c1a2a', '#7a2c2c', '#d85a30'], far: ['#2a162e', '#441c34', '#6c2a34', '#a84030'], haze: '#8c3430', ground: ['#0c0c18', '#201a28', '#4c2c2c', '#c05c2c'], tree: ['#06060e', '#0e101a', '#1c1a24', '#4c2c2a', '#e0642c'], needle: ['#06060e', '#141420', '#2a2028', '#60342a', '#e8742c'], water: '#2a1228', glint: '#ffb050', sun: ['#ffd890', '#e0502c'], beam: '#ff8c40', front: '#05050c', rim: '#d8582a', smoke: ['#180f1c', '#33202c', '#5c3434', '#9c5038'], shade: '#120c24', gold: '#ffa04c', rock: ['#14101c', '#2c2230', '#5c3c38', '#b8603c'] });
  const DUSK = look({ sky: ['#1c1c4c', '#443470', '#8c4c80', '#d8707c', '#ffb080'], cloud: ['#4c3868', '#844c78', '#d87480', '#ffc098'], far: ['#3c3468', '#5c4478', '#8c5c80', '#d08488'], haze: '#b86c84', ground: ['#0c1a30', '#1c3440', '#445848', '#b08c5c'], tree: ['#060c20', '#0c1e34', '#1c3440', '#4c4c50', '#d8885c'], needle: ['#060c20', '#122438', '#284044', '#5c5850', '#e09860'], water: '#3c3468', glint: '#ffd0b0', sun: ['#fff0c0', '#ff9c78'], beam: '#ffb088', front: '#050a1a', rim: '#c8686c', smoke: ['#2c2444', '#54385c', '#8c5470', '#d88880'], shade: '#141440', gold: '#ffb48c', rock: ['#141a34', '#2c3450', '#5c5468', '#b08080'] });
  const NIGHT = look({ sky: ['#050c26', '#0c1a40', '#16305c', '#28507c', '#4c7890'], cloud: ['#142448', '#243c64', '#406088', '#84a4b8'], far: ['#14284c', '#1c3860', '#305478', '#6c94a8'], haze: '#305c78', ground: ['#04121e', '#0a2430', '#164040', '#3c7060'], tree: ['#020a16', '#061826', '#0e2c38', '#1c4a4c', '#5c9080'], needle: ['#020a16', '#081e2a', '#12343c', '#245450', '#6ca08c'], water: '#0c2848', glint: '#c8e4f0', sun: ['#f8f8e4', '#88b0c4'], beam: '#a0c8d8', front: '#020814', rim: '#34645c', smoke: ['#141c30', '#28344c', '#4c5468', '#8c8c90'], shade: '#040c28', gold: '#ffe0a0', stars: 1, rock: ['#0a1828', '#1a3040', '#345460', '#6c9494'] });
  const STORM = look({ sky: ['#1c2440', '#343c5c', '#5c5c7c', '#988c94', '#e0c090'], cloud: ['#20283c', '#3c4460', '#686c88', '#b0a8ac'], far: ['#34485c', '#4c6070', '#6c8080', '#a4a890'], haze: '#8c9090', ground: ['#0c2428', '#1c4438', '#4c7038', '#b0b04c'], tree: ['#04121c', '#0a282e', '#184238', '#3c643a', '#a8a84c'], sun: ['#fff4d0', '#e8c08c'], water: '#2c4860', shade: '#0c1c38', gold: '#ffdc98', rim: '#8c9850' });
  const MIST = look({ sky: ['#5c98a0', '#80b0ac', '#a8c8b4', '#d0dcbc', '#ecf0cc'], cloud: ['#8cb4b0', '#b0ccbc', '#dce4c8', '#fcfce4'], far: ['#6ca09c', '#88b4a4', '#acccb0', '#d8e4c4'], haze: '#bcd8bc', ground: ['#12342e', '#34583a', '#7c8c40', '#dccc64'], water: '#3c7c80', glint: '#f8fff0', sun: ['#ffffff', '#fff8d0'], beam: '#f8ffd8', rim: '#8cac5c', shade: '#0c3c40', gold: '#fff0b8' });
  const AUT = look({ sky: ['#3c80a4', '#6ca8b4', '#a8c8b4', '#ecdca8', '#ffe8a4'], leaf: ['#7a2c2c', '#c2542a', '#ec8a2c', '#fcbc3c', '#ffec8c'], ground: ['#2c2428', '#6c4428', '#b87c30', '#f4c850'], far: ['#5c7c8c', '#8c9488', '#d0a878', '#f4d494'], haze: '#dcc894', rim: '#d89838', gold: '#ffd880', tree: ['#081a20', '#10302f', '#24503a', '#58783c', '#d8bc4c'] });

  // the far half of every picture: sky, clouds, ranges, rows of forest
  function back(look, o) {
    const l = o.light || [-.66, -.75]; A.begin(look, l[0], l[1]); A.sky(o.h, o.sun, o.halo, o.hk);
    if (o.sun && o.sun[2]) (o.moon ? A.moon : (x, y, r) => disc(x, y, r, look.sun[0]))(o.sun[0], o.sun[1], o.sun[2]);
    (o.streaks || []).forEach(s => A.streaks(s[0], s[1], s[2], look.cloud.slice(1), s[3])); (o.clouds || []).forEach(c => A.cloud(...c));
    (o.mts || []).forEach(m => A.range(o.h + (m[5] || 0), m[0], A.mixAll(look.far, look.tree[1], m[3] || 0), m[1], m[2], m[4] || 0));
    if (o.mid) o.mid(); (o.rows || []).forEach(r => A.stand(r[0], r[1], r[2], r[3], r[4], r[5]));
  }

  // ---------- machines ----------
  const YEL = ['#7a3c1c', '#c07818', '#f0ac20', '#ffd040', '#fff09c'], RED = ['#4a1220', '#8a1c24', '#d03a28', '#f87048'], WHI = ['#4c6474', '#8ca4a8', '#ccd8d0', '#f4f4e4', '#ffffff'], DRK = ['#0c1218', '#1e2a30', '#3a484c', '#6a7a78'], STL = ['#2a3c48', '#5c7078', '#9cb0b0', '#e0e8dc'], GLS = ['#12304a', '#2a6484', '#7cc0d0', '#e8fff4'];
  const prop = (x, y, r) => { for (let j = -r; j <= r; j++) { const w = Math.abs(j) < r * .8 ? 1 : 0; for (let i = 0; i <= w; i++) set(x + i, y + j, '#e8ecd8', .35 + .3 * bay(j, i)); } set(x, y, '#3a2a28'); };
  // the CL-415: boat hull, high wing with two engines, floats, yellow and red. x, y = middle of the hull; seen a little from above
  function scooper(x, y, d = 1, o = {}) {
    const X = a => x + a * d, B = o.bank == null ? 11 : o.bank, wing = (pts, up) => poly(pts.map(p => [X(p[0]), y + p[1]]), (a, b, u, v) => { const q = up ? 1 - v : v; return q > .78 ? RED[up ? 1 : 2] : (d > 0 ? u : 1 - u) > .82 ? YEL[4] : YEL[up ? 1 : bay(a, b) < .25 + v * .5 ? 2 : 3]; });
    wing([[1, -5], [10, -5], [19, -6 - B], [14, -6 - B]], 1); limb(X(5), y - 9, 1.6, X(15), y - 9, 1.3, YEL); prop(X(17), y - 9, 4);
    poly([[X(-25), y - 1], [X(-17), y - 2], [X(-20), y - 14], [X(-26), y - 14]], (a, b, u, v) => v < .22 ? RED[2] : v > .5 && v < .62 ? RED[1] : YEL[(d > 0 ? u : 1 - u) > .6 ? 3 : 2]);
    limb(X(-31), y - 8, .7, X(-18), y - 8, .9, YEL); 
    hull(x, y, [[-27, -1, 0], [-20, -2, 2], [-9, -4, 4], [2, -5, 6], [14, -5, 6], [19, -3, 6], [24, -1, 5], [27, 2, 3]], YEL, (a, v) => a > 13 && a < 20 && v < .45 && v > .08 ? [A.c3(GLS[a % 3 === 0 ? 1 : v < .25 ? 3 : 2])][0] : v > .5 && v < .66 ? RED.slice(1) : a > -12 && a < 10 && a % 4 === 0 && v > .28 && v < .44 ? A.c3('#2a3c50') : null, d);
    line(X(-16), y + 4, X(4), y + 7, '#5a2a1c'); 
    poly([[-3, -3], [9, -3], [-9, B * 1.25 - 2], [-17, B * 1.25 - 2]].map(p => [X(p[0]), y + p[1]]), YEL[0]); wing([[-3, -5], [10, -5], [-9, -5 + B * 1.35], [-18, -5 + B * 1.35]]); line(X(10), y - 5, X(-9), y - 5 + B * 1.35, YEL[4]);
    limb(X(-3), y, 2, X(9), y, 1.6, YEL, .08); limb(X(-1), y + 2, .8, X(6), y + 2, .6, DRK); prop(X(11), y, 5); limb(X(-15), y - 2 + B * 1.35, 1.2, X(-7), y - 2 + B * 1.35, .9, YEL, -.1);
  }
  // a land-based air tanker: white and red, low wing with four engines, tank doors under the belly
  function tanker(x, y, d = 1) {
    const X = a => x + a * d; poly([[2, -3], [11, -3], [19, -13], [15, -13]].map(p => [X(p[0]), y + p[1]]), (a, b) => WHI[bay(a, b) < .5 ? 1 : 2]); for (const [a, b] of [[11, -6], [15, -10]]) { limb(X(a - 3), y + b, 1.1, X(a + 4), y + b, 1, WHI); prop(X(a + 6), y + b, 3); }
    poly([[X(-30), y - 2], [X(-19), y - 3], [X(-25), y - 17], [X(-31), y - 17]], (a, b, u, v) => v > .42 && v < .55 ? WHI[3] : RED[(d > 0 ? u : 1 - u) > .55 ? 3 : 2]); limb(X(-35), y - 4, .7, X(-22), y - 4, 1, WHI);
    hull(x, y, [[-31, -3, -1], [-22, -4, 2], [-12, -5, 4], [18, -5, 4], [23, -3, 4], [27, -1, 3], [30, 1, 2]], WHI, (a, v) => a > 19 && a < 25 && v > .1 && v < .42 ? A.c3(GLS[v < .28 ? 2 : 1]) : v > .55 && v < .7 ? RED.slice(1) : a > -16 && a < 17 && a % 3 === 0 && v > .3 && v < .42 ? A.c3('#3c5464') : null, d);
    limb(X(-6), y + 5, 1.4, X(8), y + 5, 1.2, DRK);
    poly([[-4, 4], [9, 4], [-14, 17], [-21, 17]].map(p => [X(p[0]), y + p[1]]), WHI[0]); poly([[-4, 2], [9, 2], [-14, 15], [-21, 15]].map(p => [X(p[0]), y + p[1]]), (a, b, u, v) => v > .84 ? RED[2] : (d > 0 ? u : 1 - u) + v * .55 > .95 ? WHI[4] : WHI[bay(a, b) < v * .8 ? 2 : 3]); line(X(-4), y + 3, X(-21), y + 15, WHI[1]);
    for (const [a, b] of [[2, 5], [-7, 10]]) { limb(X(a - 3), y + b, 1.6, X(a + 5), y + b, 1.2, WHI, .05); prop(X(a + 7), y + b, 4); }
  }
  function birddog(x, y, d = 1) {   // small twin with a high wing and swept tail
    const X = a => x + a * d, W1 = ['#5c6c84', '#a0b0b8', '#e4e8dc', '#ffffff'], O = ['#6a2418', '#c04a1c', '#f48430', '#ffc470']; poly([[0, -3], [5, -3], [12, -11], [9, -11]].map(p => [X(p[0]), y + p[1]]), W1[1]); limb(X(5), y - 6, 1, X(10), y - 6, .8, W1); prop(X(12), y - 6, 2);
    poly([[X(-16), y - 1], [X(-11), y - 2], [X(-15), y - 10], [X(-19), y - 10]], (a, b, u, v) => O[v < .5 ? 2 : 1]); limb(X(-19), y - 2, .5, X(-12), y - 2, .7, W1); hull(x, y, [[-17, -1, 0], [-9, -2, 2], [4, -3, 3], [9, -2, 3], [14, 0, 2], [17, 1, 1]], W1, (a, v) => a > 4 && a < 11 && v < .5 && v > .1 ? A.c3(GLS[a % 3 ? 2 : 1]) : v > .5 && v < .75 ? O.slice(1) : null, d);
    poly([[-2, -3], [5, -3], [-6, 9], [-11, 9]].map(p => [X(p[0]), y + p[1]]), (a, b, u, v) => v > .8 ? O[2] : W1[(d > 0 ? u : 1 - u) > .65 ? 3 : 2]); limb(X(-3), y + 1, 1.2, X(4), y + 1, .9, W1); prop(X(6), y + 1, 3);
  }
  function heli(x, y, d = 1, t = 0) {   // medium red helicopter, x, y = middle of the cabin
    const X = a => x + a * d; limb(X(-7), y - 2, 2, X(-27), y - 4 - t, .9, RED); poly([[X(-26), y - 4], [X(-22), y - 4], [X(-28), y - 12], [X(-31), y - 12]], (a, b, u, v) => RED[v < .35 ? 3 : 2]); for (let i = -4; i <= 4; i++) set(X(-29) + i * .4, y - 9 + i, '#e8ecd8', .7);
    hull(x, y, [[-10, -4, 3], [-7, -6, 5], [5, -6, 6], [9, -4, 6], [12, -1, 5], [14, 2, 4]], RED, (a, v) => a > 5 && v < .62 && v > .1 ? A.c3(GLS[a > 10 ? 3 : v < .35 ? 2 : 1]) : a > -4 && a < 4 && v > .2 && v < .5 && a !== 0 ? A.c3(GLS[v < .35 ? 2 : 1]) : v > .62 && v < .72 ? A.c3('#fff4d0') : null, d);
    limb(X(-6), y - 7, 1.6, X(3), y - 7, 1.4, RED, -.1); rect(X(-1), y - 11, 2, 3, DRK[2]); for (let i = -25; i <= 25; i++) { set(x + i, y - 12 + Math.round(Math.abs(i) / 25 * -.6), i % 7 ? '#d8e0d0' : '#90a09c', Math.abs(i) < 4 ? 1 : .8); if (Math.abs(i) > 8) set(x + i, y - 11, '#ffffff', .22); }
    limb(X(-9), y + 10, .6, X(11), y + 10, .6, DRK, .2); line(X(-5), y + 6, X(-6), y + 9, DRK[1]); line(X(6), y + 6, X(7), y + 9, DRK[1]); set(X(12), y + 9, DRK[3]);
  }
  function bucket(x, y, tip = 0) { const O = ['#7a2c14', '#c85a18', '#f88c28', '#ffc868']; for (let j = 0; j < 9; j++) { const w = 4.6 - j * .16; for (let i = -Math.round(w); i <= w; i++) set(x + i + tip * (4 - j) * .25, y + j, j === 0 ? '#c8f0f0' : O[Math.max(0, Math.min(3, Math.floor((.62 - i / w * .4) * 4)))]); } }
  // water falling: dense at the top, torn into drops and mist below
  function fall(x0, y0, x1, y1, w0, w1, cols, seed, k = 1) { const r = rand(seed), n = y1 - y0; for (let y = Math.round(y0); y <= y1; y++) { const t = (y - y0) / n, cx = x0 + (x1 - x0) * Math.pow(t, .75), w = w0 + (w1 - w0) * Math.pow(t, .8); for (let i = -w / 2; i <= w / 2; i++) { const e = 1 - Math.abs(i / (w / 2)), v = noise((cx + i) * .55 - t * 3, y * .13 + seed) * .7 + e * .5 - t * .35 * (2 - k); if (v > bay(Math.round(cx + i), y) * .55 + .12) set(cx + i, y, cols[Math.max(0, Math.min(cols.length - 1, Math.floor((v * .9 + r() * .3 - .1) * cols.length)))], e < .25 ? .6 : .95); } } }
  const WATER = ['#4c94b0', '#8cc8d0', '#c8ece4', '#ffffff'], RTD = ['#6e1424', '#a82430', '#e04a40', '#ff9474'], FOAM = ['#8cb0c4', '#c4dce0', '#f0f8f0', '#ffffff'];
  const dozer = (x, by, d = 1) => A.worn(() => dozerRaw(x, by, d), { k: .3, seed: 5, grey: .1 });
  function dozerRaw(x, by, d = 1) {   // x = middle of the tracks, pushes toward d
    const X = a => x + a * d; limb(X(-13), by - 4, 4, X(11), by - 4, 4, ['#0e0e14', '#24242a', '#44423e', '#7c7460']); for (let a = -15; a < 14; a += 3) { set(X(a), by - 8, '#a89c78'); set(X(a + 1), by, '#5c5448'); } for (const a of [-12, -5, 2, 9]) disc(X(a), by - 3, 1.6, '#5c584c');
    hull(x, by, [[-16, -15, -9], [-8, -15, -8], [3, -16, -8], [14, -14, -8], [16, -12, -9]], YEL, (a, v) => a > 5 && a < 13 && a % 2 && v > .3 && v < .7 ? A.c3('#7a4418') : null, d);
    rect(Math.min(X(-11), X(2)), by - 27, 14, 2, YEL[3]); rect(Math.min(X(-11), X(2)), by - 25, 14, 1, YEL[0]); for (const a of [-11, -4, 2]) rect(X(a), by - 25, 1, 10, YEL[1]); for (let j = -24; j < -15; j++) for (let a = -10; a < 2; a++) if (a !== -4) set(X(a), by + j, GLS[(a + j + 60) % 9 < 2 ? 3 : j < -20 ? 2 : 1]); ball(X(-2), by - 20, 2, CL.white); limb(X(-3), by - 17, 1.6, X(-2), by - 16, 1.6, CL.yellow);
    rect(X(7), by - 22, 2, 7, DRK[2]); set(X(7), by - 23, DRK[3]); limb(X(4), by - 5, 1, X(18), by - 4, 1, YEL, -.15); poly([[X(18), by - 14], [X(21), by - 13], [X(20), by - 5], [X(23), by + 1], [X(19), by + 1], [X(17), by - 6]], (a, b, u, v) => v < .15 ? YEL[4] : v > .85 ? '#d8d8c8' : YEL[(d > 0 ? u : 1 - u) > .55 ? 1 : 2]);
  }
  const engine = (x, by, d = 1, wc) => A.worn(() => engineRaw(x, by, d, wc), { k: .42, seed: 7, shade: .12, grey: .22 });
  function engineRaw(x, by, d = 1, wc = '#ffe090') {   // fire engine, x = middle
    const X = a => x + a * d, r = (a, y, w, h, c) => rect(d > 0 ? X(a) : X(a + w - 1), by + y, w, h, c); r(-20, -16, 27, 12, RED[2]); r(-20, -17, 27, 1, RED[3]); r(-20, -6, 27, 2, RED[1]); r(8, -18, 13, 14, RED[2]); r(8, -19, 11, 1, RED[3]); r(20, -9, 2, 5, STL[2]); r(11, -16, 4, 6, GLS[1]); r(17, -16, 4, 6, GLS[2]); r(11, -16, 3, 2, GLS[3]); r(17, -16, 2, 3, GLS[3]); r(8, -8, 13, 1, '#c8a894'); r(-20, -8, 27, 1, '#b89484');
    for (const a of [-18, -11, -4]) { r(a, -15, 6, 6, STL[1]); for (let j = 0; j < 6; j += 2) r(a, -15 + j, 6, 1, STL[2]); } r(-19, -20, 24, 1, STL[3]); r(-19, -18, 24, 1, STL[1]); for (let a = -18; a < 5; a += 3) r(a, -19, 1, 1, STL[2]); r(10, -21, 5, 2, '#5cc0ff'); r(11, -21, 2, 1, '#ffffff'); r(21, -6, 1, 2, wc); r(-20, -4, 42, 1, DRK[1]);
    for (const a of [-13, 14]) { disc(X(a), by - 3, 3.7, DRK[0]); disc(X(a), by - 3, 2, STL[1]); set(X(a) - 1, by - 4, STL[3]); }
  }
  function car(x, by, c, d = 1, s = 1) { const X = a => x + a * d, p = CL[c]; hull(x, by, [[-10, -5, -2], [-8, -6, -2], [8, -6, -2], [11, -4, -2]], p, null, d); hull(x, by, [[-7, -9, -6], [-5, -11, -6], [3, -11, -6], [6, -7, -6]], p, (a, v) => v > .2 && v < .85 && a !== -1 && a > -6 ? A.c3(GLS[a < 1 ? 1 : 2]) : null, d); for (const a of [-6, 6]) { disc(X(a), by - 1, 2, DRK[0]); set(X(a), by - 1, STL[2]); } set(X(11), by - 4, '#fff4b0'); set(X(11), by - 3, '#fff4b0'); set(X(-10), by - 4, '#ff5030'); set(X(-10), by - 3, '#ff5030'); if (s > 1) { rect(Math.min(X(-7), X(3)), by - 14, 11, 3, '#8c5a34'); rect(Math.min(X(-7), X(3)), by - 14, 11, 1, '#c89054'); rect(Math.min(X(-3), X(0)), by - 14, 4, 3, '#4480a0'); } }

  // ---------- buildings ----------
  // a house in three-quarter view, worn by the weather and half in the shade of the trees. x = left corner, w = width of the front
  function house(x, by, w, o = {}) { A.worn(() => walls(x, by, w, o), { k: .16, dapple: 1, seed: w, shade: o.shade || .02 }); const r = rand(w + x); if (!o.gravel) for (let i = 0; i < w * 1.3; i++) { const X = x - 2 + r() * (w + (o.side || w * .42) + 4), h = 1 + r() * 3.4; if (X > x + w * .44 && X < x + w * .64) continue; for (let k = 0; k < h; k++) set(X, by + 1 - k, L0().ground[k > 1.6 ? 2 : r() < .5 ? 1 : 0]); } if (o.lamp > .7) glow(x + w * .45, by - w * .2, w * .6, w * .32, '#ffb050', .3); }
  const L0 = () => A.now();
  function walls(x, by, w, o) {
    const h = o.h || Math.round(w * .42), sd = o.side || Math.round(w * .42), rh = o.rh || Math.round(w * .42), wall = (o.wall || ['#4c2420', '#8c4c2c', '#c47c40', '#f0b468']).map(A.c3), roof = (o.roof || ['#3c2030', '#6c3034', '#a04c3c', '#d88458']).map(A.c3), ov = Math.max(2, Math.round(w * .07)), n = o.plain ? 99 : 3;
    for (let j = 0; j < h; j++) { for (let i = 0; i < w; i++) { const lg = j % n, v = .66 - i / w * .16 + (noise(i * .3 + j * 7, j) - .5) * .3 - (j < 3 ? .3 : 0); set(x + i, by - h + j, lg === n - 1 ? wall[1] : A.tone(wall, v + (lg === 0 ? .12 : 0), x + i, by - h + j, .6)); } for (let i = 0; i < sd; i++) set(x + w + i, by - h + j, j % n === n - 1 ? wall[0] : mix(wall[1], wall[0], .25 + i / sd * .4)); }
    const cx = x + w + sd / 2; for (let j = 0; j < rh; j++) { const hw = (sd / 2) * (j / rh); for (let i = -hw; i <= hw; i++) set(cx + i, by - h - rh + j, mix(wall[1], wall[0], j % n === n - 1 ? .8 : .4)); }
    poly([[x - ov, by - h + 1], [x + w + 1, by - h + 1], [cx + 1, by - h - rh - 1], [x + sd / 2 - ov, by - h - rh - 1]], (a, b, u, v) => { if (v < .07) return roof[3]; const sl = a - (1 - v) * sd * .5; if (o.metal) return roof[Math.abs(Math.round(sl)) % 4 === 0 ? 1 : v < .4 ? 3 : 2]; return A.tone(roof, .74 - v * .22 + (noise(Math.floor(a / 3 + (b & 1) * .5) * 1.7, b * 2.3) - .5) * .5, a, b, .5); });
    line(x + w + sd + 1, by - h + 1, cx + 1, by - h - rh - 1, roof[1], 2); line(x - ov, by - h + 1, x + w, by - h + 1, roof[0]); line(x - ov, by - h + 2, x + w, by - h + 2, wall[0], 1, .7);
    if (o.chim !== 0) { const X = x + w * .62; rect(X, by - h - rh - 4, 4, 7, '#8c8078'); rect(X, by - h - rh - 4, 1, 7, '#c8b8a0'); rect(X + 3, by - h - rh - 4, 1, 7, '#4c4850'); rect(X - 1, by - h - rh - 5, 6, 1, '#5c5458'); }
    const lit = o.lamp == null ? .5 : o.lamp, win = (X, Y, a, b) => { rect(X - 1, Y - 1, a + 2, b + 2, o.trim || '#a07c54'); for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) set(X + i, Y + j, mix(GLS[i + j < a * .7 ? 3 : i + j < a * 1.1 ? 2 : 1], j < b * .5 ? '#fff4b0' : '#ffb848', lit)); rect(X + (a >> 1), Y, 1, b, wall[1]); if (b > 5) rect(X, Y + (b >> 1), a, 1, wall[1]); };
    const wh = Math.max(4, Math.round(h * .42)), wy = by - h + Math.max(4, Math.round(h * .27)); win(Math.round(x + w * .12), wy, Math.round(w * .2), wh); win(Math.round(x + w * .74), wy, Math.round(w * .17), wh); const dw = Math.max(4, Math.round(w * .13)), dx = Math.round(x + w * .47); rect(dx - 1, by - Math.round(h * .76), dw + 2, Math.round(h * .76), wall[0]); rect(dx, by - Math.round(h * .72), dw, Math.round(h * .72), o.door || '#3c6c74'); rect(dx, by - Math.round(h * .72), 1, Math.round(h * .72), mix(o.door || '#3c6c74', '#ffffff', .3)); set(dx + dw - 1, by - h * .35, '#ffe080');
    if (sd > 10) { rect(x + w + sd * .32, wy, Math.round(sd * .28), wh - 1, mix(GLS[0], '#ffb848', lit * .9)); }
    for (let i = -2; i < w + sd + 3; i++) { set(x + i, by, A.F(), .5); if (i > 2) set(x + i + 2, by + 1, A.F(), .3); }
  }
  function tower(x, by, h, o = {}) {   // lookout: braced timber legs, a glazed cab with a walkway, a hipped roof. x = middle
    const c = ['#3c2424', '#7c4c30', '#b87c44', '#f0bc70'], w0 = o.w || 9, w1 = w0 * .62, top = by - h + 15, n = Math.max(2, Math.round((h - 15) / 11)); const at = (s, y) => x + s * (w1 + (w0 - w1) * (y - top) / (by - top));
    for (let i = 0; i < n; i++) { const a = top + (by - top) * i / n, b = top + (by - top) * (i + 1) / n; line(at(-1, a), a, at(1, b), b, c[1]); line(at(1, a), a, at(-1, b), b, c[1]); line(at(-1, b), b, at(1, b), b, c[2]); }
    line(at(-.35, top), top, at(-.25, by), by, c[0]); line(at(.35, top), top, at(.25, by), by, c[0]); for (let y = top; y < by; y += 2) set(x + 1, y, '#d8a868');
    line(at(-1, top), top, at(-1, by), by, c[3], h > 40 ? 2 : 1); line(at(1, top), top, at(1, by), by, c[1], h > 40 ? 2 : 1);
    const cw = Math.round(w0 * .95); rect(x - cw - 2, top - 1, cw * 2 + 5, 2, c[2]); rect(x - cw - 2, top + 1, cw * 2 + 5, 1, c[0]); for (let y = 0; y < 9; y++) for (let i = -cw; i <= cw; i++) set(x + i, top - 10 + y, y > 5 ? (i < cw * .3 ? c[2] : c[1]) : i % 4 === 0 ? c[1] : mix(GLS[(i + y + 40) % 7 < 2 ? 3 : i < 0 ? 2 : 1], '#ffd878', o.lamp || .15));
    for (let i = -cw - 2; i <= cw + 2; i += 2) set(x + i, top - 3, c[3]); line(x - cw - 2, top - 4, x + cw + 2, top - 4, c[3]); 
    if (o.man !== 0) { ball(x + 3, top - 8, 1.3, A.SK[0]); rect(x + 2, top - 6, 3, 2, '#f4c030'); set(x + 2, top - 9, '#c84030'); set(x + 3, top - 10, '#e85838'); set(x + 4, top - 9, '#c84030'); }
    for (let j = 0; j < 5; j++) for (let i = -cw - 3 + j * 1.9; i <= cw + 3 - j * 1.9; i++) set(x + i, top - 11 - j, RED[j === 4 ? 3 : i < 0 ? 2 : 1]); rect(x, top - 20, 1, 5, DRK[3]); if (o.lamp) set(x, top - 21, '#ff5040');
  }
  function tent(x, by, w, h, p = CL.orange, lit = 0) { poly([[x, by], [x + w * .38, by - h], [x + w * .74, by]], (a, b, u, v) => mix(p[u + (1 - v) * .3 < .55 ? 3 : 2], '#ffe8a0', lit * (.3 + v * .5))); poly([[x + w * .38, by - h], [x + w * .8, by - h * .96], [x + w, by], [x + w * .74, by]], (a, b, u, v) => mix(p[v < .15 ? 2 : 1], '#ffc060', lit * .3)); poly([[x + w * .24, by], [x + w * .38, by - h * .72], [x + w * .5, by]], lit ? '#ffe890' : p[0]); line(x + w * .38, by - h, x - 4, by + 1, '#d8c8a0', 1, .6); line(x + w * .8, by - h, x + w + 5, by + 1, '#d8c8a0', 1, .5); }

  // ---------- tools in hand ----------
  const shovel = f => (h, u, d) => { const q = handle(h[1], h[0], 3 * u, f * u); limb(q[0], q[1], 1 * u, q[0] + 1.2 * u * d, q[1] + 1.8 * u, .8 * u, STL, .1); };
  const pulaski = f => (h, u, d) => { const q = handle(h[1], h[0], 2.5 * u, f * u), l = Math.hypot(q[0] - h[1][0], q[1] - h[1][1]) || 1, a = -(q[1] - h[1][1]) / l, b = (q[0] - h[1][0]) / l, w = Math.max(1, Math.round(u * .9)); line(q[0] - a * 2.6 * u, q[1] - b * 2.6 * u, q[0] + a * 2.8 * u, q[1] + b * 2.8 * u, STL[2], w + 1); set(q[0] - a * 2.8 * u, q[1] - b * 2.8 * u, STL[3]); set(q[0] + a * 3 * u, q[1] + b * 3 * u, '#ffffff'); };
  const rake = f => (h, u, d) => { const q = handle(h[1], h[0], 5 * u, f * u); for (let i = -2; i <= 2; i++) line(q[0], q[1], q[0] + i * u, q[1] + 1.6 * u, '#d8a850'); line(q[0] - 2 * u, q[1] + 1.8 * u, q[0] + 2 * u, q[1] + 1.8 * u, '#f0c868'); };
  const torch = (h, u, d) => { const [a, b] = h[0], X = a + 1 * u * d; limb(X, b + 1.4 * u, 1.5 * u, X, b + 4 * u, 1.5 * u, CL.red); line(X, b, X + 3 * u * d, b - .5 * u, STL[2]); line(X + 3 * u * d, b - .5 * u, X + 5 * u * d, b + 1.6 * u, STL[2]); const t = [X + 5.4 * u * d, b + 2 * u]; ball(t[0], t[1], 1.3 * u, ['#ff7a1a', '#ffb82e', '#ffe05a', '#fff8cc']); for (let i = 0; i < 5; i++) set(t[0] + i * .3 * d, t[1] + 2 * u + i * 1.7 * u, i % 2 ? '#ffd23f' : '#ff7a1a'); };
  const path = (y0, y1, c0, c1, w0, w1, pal, seed = 3, bend = 0) => { for (let y = y0; y < y1; y++) { const t = (y - y0) / (y1 - y0), c = c0 + (c1 - c0) * t + Math.sin(t * 5) * bend, w = w0 + (w1 - w0) * Math.pow(t, 1.3); for (let i = -w; i <= w; i++) { const e = Math.abs(i / w); if (e > .86 && noise((c + i) * .4, y * .5 + seed) > .55) continue; set(c + i, y, A.tone(pal, .62 - e * .18 - i / w * .12 + (noise((c + i) * .25, y * .5 + seed) - .5) * .8, Math.round(c + i), y, .7)); } } };
  const SOIL = ['#4a2c28', '#7c4c34', '#b07c48', '#e4b870'], DUST = ['#5c4438', '#98704c', '#d0a468', '#f8dc98'], ASH = ['#14121a', '#2a262c', '#4a4444', '#7c7068'];

  // ---------- the pictures ----------
  const S = {};
  S.patrol = () => {   // two rangers on a forest trail find a lightning-struck snag that has just begun to smoke
    back(GOLD, { h: 42, sun: [22, 12, 4], clouds: [[52, 34, 80, 26, 4], [-14, 30, 40, 12, 9]], mts: [[20, 3, .03, 0, .1], [10, 8, .05, .3]], rows: [[42, 6, 11, .55, 3], [47, 10, 19, .28, 5]] });
    A.ground(x => 47 - Math.sin(x * .03) * 2, { seed: 11, grass: 90, lift: .12 }); path(48, 80, 80, 46, 2, 22, DUST, 3, 1);
    A.smoke(98, 40, 116, -4, 1.5, 8, 7, { n: 34, warm: .5, glow: '#ff9a40' }); A.snag(96, 56, 32, 5, .3); glow(98, 52, 12, 10, '#ff8a2a', .8); A.fire(92, 101, 57, 6, 3);
    A.pine(14, 66, 66, 3); A.aspen(116, 66, 48, A.mixAll(GOLD.leaf, '#ffd050', .2), 5);
    fig(50, 73, 32, { pose: 'walk', shirt: 'orange', pants: 'brown', hat: 'khaki', brim: 1, pack: 'red', sil: .15 }); fig(65, 62, 27, { shirt: 'red', pants: 'brown', hat: 'khaki', brim: 1, hands: [[7.6, -16.6], [-2.8, -10.6]], pack: 'blue', sil: .15 });
    
    A.beams([[-6, 9], [18, 5], [34, 12]], GOLD.beam, .3); A.nearGrass(7, 5, 16); A.bough(0, -3, 40, 1, 3, 9); A.finish();
  };
  S.crew = () => {   // ground crew cutting a fireguard down to mineral soil, the fire just beyond it
    back(SMOKE, { h: 40, light: [.6, -.7], sun: [30, 14, 4], mts: [[14, 5, .03]], rows: [[40, 6, 12, .5, 3]] });
    A.smoke(100, 40, 70, -8, 8, 20, 4, { n: 60, warm: .9 }); A.stand(48, 14, 26, .12, 8, { x0: 58 }); A.fire(70, 130, 50, 30, 4); A.flameLight(104, 40, 60, 40, .7); [76, 92, 112].forEach((x, i) => A.spruce(x, 52, 24 + i * 3, ['#0a0a10', '#140e14', '#2a1618', '#7a2c1a', '#ff8a2a'], i, { flat: 1 }));
    A.ground(x => 50 + Math.sin(x * .05), { seed: 7, grass: 60, lift: -.05 }); path(53, 80, 118, 60, 3, 34, SOIL, 5, 2); glow(118, 54, 50, 18, '#ff8a2a', .5);
    fig(26, 57, 31, { pose: 'swing', hat: 'red', pack: 'blue', tool: pulaski(6), sil: .4, rim: '#ffb060' }); fig(47, 61, 30, { pose: 'dig', hat: 'white', tool: shovel(6), sil: .36, rim: '#ffb060' }); fig(68, 58, 27, { pose: 'dig', hat: 'yellow', pack: 'orange', dir: -1, tool: pulaski(6), sil: .4, rim: '#ffb060' }); fig(112, 66, 25, { back: 1, pose: 'away', hat: 'red', pack: 'blue', sil: .55, tool: shovel(4) });
    
    for (const [a, b] of [[78, 66], [81, 63], [83, 67], [80, 60], [76, 62]]) set(a, b, SOIL[2]); A.embers(40, 40, 128, 4, 50, 3); A.nearGrass(6, 9, 14); A.trunk(1, 9, 3); A.finish();
  };
  S.bomber = () => {   // a CL-415 empties its tanks on the edge of a lakeside fire
    back(SMOKE, { h: 46, sun: [16, 16, 5], halo: 60, clouds: [[-20, 34, 60, 16, 3]], mts: [[18, 9, .026], [9, 2, .05, .3]], rows: [[46, 6, 11, .5, 6]] });
    A.smoke(112, 46, 92, -10, 9, 20, 8, { n: 70, warm: .9 }); A.stand(53, 13, 22, .15, 3, { x0: 52 }); A.fire(74, 130, 54, 25, 9); A.flameLight(104, 46, 50, 34, .6); [80, 98, 116].forEach((x, i) => A.spruce(x, 56, 19 + i * 2, ['#0a0a10', '#140e14', '#2a1618', '#7a2c1a', '#ff8a2a'], i, { flat: 1 }));
    A.ground(x => 54 + (x < 60 ? (60 - x) * .02 : 0), { seed: 3, y1: 60, grass: 20 }); A.water(58, 80, { sun: 96, glints: 90 });
    fall(56, 24, 84, 56, 6, 34, WATER, 3, 1.25); A.mist(48, 60, '#f4e8d8', .5, 5); scooper(54, 18, 1);
    A.rock(-6, 80, 30, 13, 3); A.rock(18, 81, 16, 7, 8); A.nearSpruce(6, 78, 46, 3); A.nearSpruce(18, 80, 30, 7); A.nearGrass(4, 3, 10); A.embers(30, 70, 128, 6, 50, 5); A.finish();
  };
  S.retard = () => {   // red long-term retardant from a land-based tanker, laid on green forest ahead of the fire
    back(DAY, { h: 46, sun: [119, 9, 4], light: [.66, -.75], clouds: [[-16, 38, 74, 28, 5], [78, 36, 60, 14, 9]], mts: [[24, 3, .025, 0, .2], [12, 8, .04, .3]], rows: [[46, 5, 9, .55, 3], [52, 9, 15, .3, 5]] });
    A.ground(56, { seed: 9, grass: 0 }); A.stand(60, 13, 22, .1, 14); fall(84, 24, 38, 66, 7, 60, RTD, 6, 1.5); tanker(84, 19, 1);
    A.stand(82, 20, 34, 0, 21, { gap: .36 }); A.stand(90, 16, 26, 0, 25, { gap: .4 }); { const r = rand(4); for (let i = 0; i < 800; i++) { const x = r() * 84 - 6, y = 48 + r() * 32, c = A.get(x, y); if (c[1] > 60 + r() * 60 && r() > Math.abs(x - 34) / 60) set(x, y, RTD[1 + Math.floor(r() * 2.9)]); } }
    A.nearSpruce(122, 84, 52, 4); A.nearSpruce(108, 84, 34, 9); A.beams([[92, 8], [112, 10]], DAY.beam, .22, -.6); A.finish();
  };
  S.brk = () => {   // a bulldozer opens a break down to mineral soil through dense spruce
    back(DAY, { h: 34, sun: [20, 8, 4], clouds: [[36, 26, 60, 22, 6]], mts: [[16, 6, .03, 0, .15]], rows: [[34, 5, 9, .5, 3]] });
    A.ground(34, { seed: 5, grass: 0, lift: -.4 }); for (let x = 40; x < 90; x++) for (let y = 30; y < 38; y++) set(x, y, mix('#0a2f35', '#14503f', noise(x * .3, y * .3))); path(34, 80, 62, 66, 3, 44, DUST, 3);
    [[40, 12, .3], [47, 19, .15], [56, 28, 0], [68, 40, 0]].forEach(([y, h, q], k) => { const e = (y - 34) / 46, hw = 3 + 41 * Math.pow(e, 1.3); A.stand(y, h * .8, h * 1.2, q, 10 + k, { x1: 60 - hw - h * .1, gap: .38, fill: 3 }); A.stand(y, h * .8, h * 1.2, q, 20 + k, { x0: 66 + hw + h * .16, gap: .38, fill: 3 }); });
    A.beams([[-10, 12], [16, 7], [34, 14]], DAY.beam, .34); A.log(20, 73, 34, 68, 2.4); A.log(16, 77, 36, 76, 2.6); dozer(64, 68, 1); { const r = rand(8); for (let i = 0; i < 60; i++) { const a = r(); set(86 + a * 9 + r() * 3, 69 - Math.sin(a * 3) * 6 * r(), SOIL[Math.floor(r() * 4)]); } } A.log(92, 71, 106, 64, 1.8); 
    A.mist(54, 74, '#ffe8b0', .28, 8); A.nearGrass(4, 6, 16); A.finish();
  };
  S.rx = () => {   // a planned burn: a line of low flame drawn with a drip torch under old jack pine, no fire in the crowns
    back(MIST, { h: 46, sun: [40, 14, 5], clouds: [[70, 34, 60, 18, 4]], rows: [[44, 12, 20, .72, 3], [48, 18, 30, .5, 5]] });
    A.ground(48, { seed: 3, grass: 120 }); for (const [x, y, h] of [[24, 54, 52], [52, 52, 46], [76, 55, 54], [100, 53, 50]]) A.pine(x, y, h, x);
    for (let y = 50; y < 80; y++) for (let x = 0; x < 128; x++) { const e = 40 + (y - 50) * 1.15 + Math.sin(y * .5) * 3 + noise(x * .2, y * .3) * 5; if (x < e) set(x, y, A.tone(ASH, .35 + noise(x * .3, y * .4) * .5 - (y - 50) * .006, x, y)); }
    A.smoke(30, 56, 66, 4, 5, 16, 5, { n: 30, cols: ['#8c9c9c', '#b4bcb0', '#dcdcc4', '#fffae0'], a: .55 }); A.fire(34, 80, x => 47 + (x - 34) * .78, x => 5 + (x - 34) * .2, 5, { even: 1 }); A.flameLight(58, 64, 46, 20, .45); 
    A.pine(8, 76, 84, 5); fig(91, 70, 33, { dir: -1, pose: 'walk', hat: 'orange', tool: torch, hands: [[4.4, -11.4], [-3, -11]], sil: .3 }); fig(114, 58, 21, { dir: -1, hat: 'yellow', pack: 'blue', tool: shovel(5), sil: .3 });
    
    A.beams([[4, 8], [26, 12], [52, 7], [70, 12]], '#fff8d0', .34); A.nearGrass(5, 8, 12); A.finish();
  };
  S.burnout = () => {   // burning out from a road at night fall: the lit strip runs toward the big fire and starves it
    back(BLAZE, { h: 38, light: [.5, -.8], mts: [[16, 4, .03]], mid: () => { A.smoke(84, 40, 44, -14, 14, 26, 3, { n: 80, warm: 1 }); A.stand(39, 7, 13, .2, 4); A.fire(30, 132, 39, 24, 7); glow(86, 34, 70, 40, '#ff7a24', .6); }, rows: [[43, 7, 12, 0, 9]] });
    A.ground(43, { seed: 5, grass: 40 }); path(44, 80, 34, 34, 2, 40, ['#141420', '#2a2830', '#4c3c3c', '#8c5a3c'], 3); for (let y = 48; y < 80; y += 7) rect(33, y, 1 + (y - 44) * .06, 2 + (y - 44) * .07, '#d8a040');
    A.fire(40, 74, x => 46 + (x - 40) * 1.05, x => 5 + (x - 40) * .42, 5, { even: 1 }); glow(82, 62, 60, 30, '#ff8a2a', .6);
    fig(86, 55, 34, { dir: -1, pose: 'walk', hat: 'yellow', tool: torch, hands: [[5.6, -11.6], [-3, -11]], sil: 1.05, rim: '#ff9038' }); fig(108, 50, 25, { dir: -1, hat: 'red', pack: 'blue', tool: shovel(6), hands: [[4, -12], [3, -15]], sil: 1.05, rim: '#ff9038' }); fig(14, 66, 29, { pose: 'away', back: 1, hat: 'red', pack: 'orange', sil: .5, rim: '#e8702c' });
    
    A.embers(70, 0, 128, 0, 60, 8); A.nearSpruce(122, 86, 60, 3); A.nearSpruce(108, 86, 36, 6); A.nearGrass(5, 4, 10); A.finish();
  };
  S.aspen = () => {   // planting aspen on a burn: green leaves between black trunks
    back(DAWN, { h: 44, sun: [30, 24, 5], clouds: [[60, 28, 70, 20, 6]], streaks: [[6, 6, 24, 4]], mts: [[20, 5, .026], [10, 8, .045, .15]], rows: [[44, 4, 8, .6, 3]] });
    A.ground(x => 46 + Math.sin(x * .04) * 2, { seed: 6, pal: ['#241c28', '#54403a', '#8c7448', '#ccb860'], grass: 60 }); for (const [x, y, h, s] of [[58, 50, 18, 3], [74, 48, 14, 5], [92, 52, 26, 7], [106, 49, 18, 9], [40, 49, 15, 2]]) A.snag(x, y, h, s); A.flowers(50, 74, 34, 3, ['#e0508c', '#f080ac', '#c03c80']);
    A.snag(116, 68, 60, 4); A.snag(8, 72, 66, 11);
    const sap = (x, y, h) => { line(x, y, x, y - h, '#d8d4bc'); A.crown(x + .5, y - h * .55, h * .27, h * .2, DAY.leaf, x, 5, .5); A.crown(x + .5, y - h * .92, h * .24, h * .32, DAY.leaf, x + 3, 7, .45); rect(x - 2, y, 5, 1, '#2c1c1c'); }; sap(26, 64, 13); sap(44, 58, 9); sap(94, 60, 10); sap(100, 74, 17); sap(28, 78, 15);
    fig(60, 68, 34, { pose: 'dig', shirt: 'orange', pants: 'jean', hat: 'white', pack: 'khaki', tool: shovel(5), sil: 0 }); fig(84, 57, 22, { dir: -1, pose: 'kneel', shirt: 'red', pants: 'brown', hat: 0, sil: .25 });
    sap(78, 72, 11);
    A.beams([[4, 10], [24, 6], [40, 14]], DAWN.beam, .28); A.nearGrass(4, 7, 10); A.finish();
  };
  S.peat = () => {   // a wooden dam blocks the old ditch: water stands behind it and spreads over the bog
    back(MIST, { h: 32, sun: [92, 12, 5], light: [.6, -.75], clouds: [[-10, 26, 60, 18, 5]], rows: [[30, 4, 8, .75, 3], [33, 6, 12, .5, 8]] });
    A.ground(33, { seed: 8, pal: ['#1c342c', '#4c5834', '#948c3c', '#e8c858'], grass: 160 });
    const pool = (cx, cy, rx, ry) => (x, y) => { const a = (x - cx) / rx, b = (y - cy) / ry; return a * a + b * b + (noise(x * .13, y * .3) - .5) * .7 < 1; }, ps = [pool(64, 48, 46, 9), pool(20, 41, 22, 3), pool(106, 39, 26, 3), pool(60, 38, 18, 3)], in1 = (x, y) => y < 57 && ps.some(p => p(x, y)); for (let y = 35; y < 58; y++) for (let x = 0; x < 128; x++) if (!in1(x, y) && in1(x, y - 1)) set(x, y, '#1c2c28'); A.water(34, 57, { bank: in1, sun: 90, squash: .95, k: .1 });
    for (const [x, y, h] of [[10, 44, 17], [30, 40, 11], [112, 46, 22], [96, 38, 10], [122, 41, 13]]) A.spruce(x, y, h, MIST.tree, x);
    for (let y = 58; y < 80; y++) { const w = 9 + (y - 58) * .55; for (let i = -w - 2; i <= w + 2; i++) { const e = Math.abs(i) / w; set(64 + i, y, e > .8 ? A.tone(['#1c1014', '#3c2420', '#6c4430'], .4 - i / w * .3 + noise(i, y * .5) * .4, 64 + i, y) : A.tone(['#140c14', '#241820', '#34302c'], noise(i * .3, y * .7), 64 + i, y)); } } rect(60, 60, 8, 1, '#7cb0b0'); rect(59, 66, 9, 1, '#5c8c90'); rect(61, 73, 7, 1, '#5c8c90');
    for (let i = 0; i < 40; i++) { const x = 44 + i, t = i % 5; for (let j = 0; j < 11; j++) set(x, 51 + j + (noise(Math.floor(i / 5), 3) * 3 | 0), t === 4 ? '#3c2424' : ['#f0c078', '#c88c50', '#a87040', '#8c5834'][Math.min(3, Math.floor(noise(i, j * .3) * 3) + (j > 8 ? 1 : 0))]); } rect(42, 55, 44, 2, '#7c4c30'); rect(42, 55, 44, 1, '#e8b468'); for (let i = 0; i < 3; i++) line(63 + i * 2, 53, 63 + i * 2, 64, i === 1 ? '#ffffff' : '#a8d8d8');
    { const r = rand(4); for (let i = 0; i < 26; i++) { const x = r() < .5 ? r() * 42 : 88 + r() * 40, y = 58 + r() * 18; line(x, y, x, y - 4, '#a8a050'); ball(x, y - 5, 1.2, ['#c8d0c0', '#f0f0dc', '#ffffff', '#ffffff']); } }
    fig(100, 63, 27, { dir: -1, pose: 'dig', shirt: 'orange', pants: 'brown', hat: 'khaki', brim: 1, tool: shovel(6), sil: .22 });
    
    A.mist(30, 44, '#f4fce4', .7, 6); A.nearGrass(5, 12, 12); A.finish();
  };
  S.beaver = () => {   // morning on a beaver pond: the lodge in still water, the dam, and the builder on its way home with a branch
    back(DAY, { h: 34, sun: [94, 11, 5], light: [.6, -.75], clouds: [[-8, 28, 62, 20, 5], [70, 26, 74, 16, 9]], mts: [[16, 5, .028, 0, .2]], rows: [[34, 7, 13, .7, 3], [38, 10, 18, .4, 8]] });
    for (const [x, h, s] of [[18, 24, 3], [30, 17, 5], [106, 26, 7], [117, 20, 2]]) A.snag(x, 48, h, s);
    A.water(39, 80, { sun: 94, glints: 90, k: .12 });
    const bark = ['#2c1c18', '#5c3a26', '#8c5e38', '#bc8c54', '#ecc48c'];
    for (let y = 26; y < 50; y++) { const h = 25 * Math.sqrt(1 - Math.pow((51 - y) / 26, 2)); for (let i = -h; i <= h; i++) set(66 + i, y, A.tone(bark, .42 + i / h * .3 - (y - 26) * .012 + (noise(i * .22 + y * .3, y * .5) - .5) * .8, 66 + i, y)); }
    { const r = rand(9); for (let n = 0; n < 46; n++) { const a = r() * 6.283, q = Math.sqrt(r()), x = 66 + Math.cos(a) * q * 21, y = 49 - Math.abs(Math.sin(a)) * q * 20, l = 5 + r() * 8, d = r() < .5 ? 1 : -1; line(x, y, x + l * d, y + l * .45, r() < .5 ? bark[3] : r() < .5 ? bark[4] : bark[1]); } for (const [a, b, c2, d] of [[60, 22, 66, 31], [73, 21, 68, 30], [53, 27, 60, 34]]) line(a, b, c2, d, bark[3]); }
    rect(40, 50, 53, 1, '#123c48'); for (let y = 51; y < 61; y++) for (let x = 42; x < 91; x++) if (noise(x * .2, y * .9) > .38 + (y - 51) * .04) set(x, y, y % 3 ? '#3c4438' : '#5c5a40', .55);
    const bv = [[35, 68, 9, 3.4], [41, 67, 8, 4], [27, 69, 7, 2.4]]; for (const [x, y, w, h] of bv) for (let j = -h; j < 2; j++) for (let i = -w; i <= w; i++) if ((i / w) ** 2 + (j / h) ** 2 < 1) set(x + i, y + j, A.tone(['#2c1814', '#5c3620', '#8c5830', '#c08a4c'], .5 + i / w * .12 - j / h * .42 + (noise(i * .7, j * .9) - .5) * .5, x + i, y + j));
    for (let j = -5; j < 3; j++) for (let i = -6; i <= 6; i++) if ((i / 6) ** 2 + (j / 5) ** 2 < 1) set(51 + i, 65 + j, A.tone(['#3c2018', '#6c4024', '#9c6434', '#d09a58'], .55 - j * .09 + i * .02 + (noise(i, j) - .5) * .3, 51 + i, 65 + j)); rect(47, 59, 2, 2, '#6c4024'); set(47, 59, '#c08a4c'); rect(53, 62, 2, 2, '#0c0808'); set(54, 62, '#fff4d0'); rect(56, 64, 2, 2, '#1c1010'); set(56, 64, '#8c6c5c');
    for (let x = 10; x < 22; x++) for (let y = 67; y < 70; y++) if (Math.abs(x - 15) < 6 - Math.abs(y - 68)) set(x, y, (x + y) % 2 ? '#3c3030' : '#5c4c44');
    line(46, 68, 72, 65, '#b88c54'); line(46, 67, 72, 64, '#e8c890'); for (const [x, y] of [[68, 62], [71, 60], [74, 63], [72, 66], [77, 61]]) { ball(x, y, 2.2, ['#1c5438', '#3c8a40', '#7cc04c', '#d0e878']); }
    for (let i = 0; i < 5; i++) { rect(4 - i * 2, 71 + i, 14, 1, '#d8f4e4', .7 - i * .1); rect(52 + i * 4, 70 + i, 16, 1, '#d8f4e4', .8 - i * .12); } rect(20, 70, 38, 1, '#c4ece0'); rect(24, 72, 30, 1, '#0c4454', .7);
    for (let x = 84; x < 128; x++) { const b = 60 + Math.sin((x - 84) * .06) * 3 - (x - 84) * .06; for (let y = Math.round(b); y < b + 13; y++) set(x, y, y - b < 1 ? '#f0cc90' : A.tone(bark, .5 - (y - b) * .03 + (noise(x * .18, y * .8) - .5) * .9, x, y)); } { const r = rand(5); for (let n = 0; n < 24; n++) { const x = 84 + r() * 42, y = 61 + r() * 9; line(x, y, x + 6 + r() * 6, y + r() * 5 - 2, r() < .6 ? bark[3] : bark[4]); } }
    A.mist(38, 47, '#f4fce0', .5, 6); A.nearGrass(5, 10, 12); A.beams([[52, 12], [80, 10]], DAY.beam, .22); A.finish();
  };
  S.edu = () => {   // a ranger and a few children by the fire danger dial at the edge of the forest
    back(DAY, { h: 44, sun: [16, 10, 4], clouds: [[40, 34, 84, 30, 7]], mts: [[16, 3, .03, 0, .15]], rows: [[44, 8, 14, .5, 3], [50, 12, 22, .2, 6]] }); A.stand(54, 20, 34, .04, 9, { x1: 34 });
    A.ground(x => 53 + Math.sin(x * .05), { seed: 2, grass: 90, lift: .2, dark: .5 }); A.flowers(58, 78, 30, 6, ['#fff4c0', '#f49cc8', '#ffd040']); A.aspen(8, 70, 66, DAY.leaf, 3); path(55, 80, 92, 66, 5, 26, DUST, 4, 2);
    A.worn(() => { for (const x of [34, 57]) { rect(x, 34, 2, 31, '#7c4c30'); rect(x, 34, 1, 31, '#a87848'); } rect(31, 31, 31, 21, '#5c3c2c'); rect(32, 32, 29, 19, '#c8b890'); poly([[28, 31], [65, 31], [61, 27], [32, 27]], (a, b, u, v) => v < .3 ? '#a86c48' : '#7c4834');
      for (let y = 34; y < 50; y++) for (let x = 33; x < 60; x++) { const a = x + .5 - 46.5, b = y + .5 - 49, d = Math.hypot(a, b); if (d < 13 && d > 5 && b < 0) { const q = Math.floor((Math.PI - Math.atan2(-b, a)) / Math.PI * 4.99); set(x, y, ['#4c8c50', '#4c84a4', '#d8b848', '#d07c34', '#b03c30'][q]); } } line(46, 48, 54, 40, '#2c1c1c'); rect(46, 48, 2, 2, '#2c1c1c'); }, { k: .22, seed: 4 });
    fig(72, 68, 32, { dir: -1, shirt: 'ranger', pants: 'brown', hat: 'khaki', brim: 1, hands: [[7.4, -17], [-3, -10.6]], sil: .2 }); fig(86, 65, 21, { dir: -1, back: 1, shirt: 'red', pants: 'jean', hat: 0, hair: 'brown', long: 1 }); fig(92, 67, 18, { dir: -1, back: 1, shirt: 'yellow', pants: 'jean', hat: 'blue' }); fig(105, 73, 24, { dir: -1, pose: 'walk', shirt: 'teal', pants: 'brown', hat: 0, hair: 'orange', pack: 'red' });
    A.beams([[-8, 10], [14, 6]], DAY.beam, .3); A.bough(127, -3, 44, -1, 4, 10); A.nearGrass(4, 14, 8); A.finish();
  };
  S.smart = () => {   // a FireSmart home: metal roof, gravel against the walls, mown lawn, aspen instead of spruce, pruned lower branches
    back(DAY, { h: 42, sun: [18, 12, 4], clouds: [[56, 32, 84, 30, 11]], mts: [[16, 7, .03, 0, .15]], rows: [[42, 7, 12, .5, 3], [47, 10, 17, .25, 8]] });
    A.ground(48, { seed: 6, lift: .2, grass: 30, dark: .2 }); A.aspen(108, 58, 50, DAY.leaf, 4); A.aspen(118, 66, 60, DAY.leaf, 7); A.aspen(8, 62, 54, DAY.leaf, 2);
    for (let y = 58; y < 74; y++) for (let x = 16; x < 104; x++) { const a = (x - 60) / 45, b = (y - 66) / 7; if (a * a + b * b + noise(x * .3, y) * .12 < 1) set(x, y, A.tone(['#6c7068', '#a09c84', '#ccc4a0', '#f4e8c0'], .7 + (noise(x * .9, y * 1.7) - .5) * 1.1 - (x - 30) / 260, x, y)); } path(70, 80, 53, 50, 4, 9, ['#8c8470', '#c0b48c', '#ecdcac'], 4);
    house(26, 66, 44, { metal: 1, gravel: 1, roof: ['#1c3450', '#345c80', '#5c94b0', '#b4e0dc'], lamp: .35, door: '#c04838' }); A.rock(96, 68, 6, 4, 3); A.rock(15, 67, 7, 4, 5); A.flowers(75, 80, 16, 4, ['#fff4c0', '#f49cc8']);
    fig(97, 71, 27, { dir: -1, shirt: 'red', pants: 'jean', hat: 'khaki', brim: 1, pose: 'dig', tool: rake(6), sil: .2 });
    for (let i = 0; i < 30; i++) set(82 + noise(i, 3) * 12, 75 - noise(i, 9) * 4, ['#c89048', '#8c5a34', '#e8b868'][i % 3]);
    A.beams([[-4, 10], [18, 7], [34, 12]], DAY.beam, .3); A.bough(0, -4, 34, 1, 5, 9); A.nearGrass(3, 8, 9); A.finish();
  };
  S.volunteer = () => {   // the village engine in the shade of the houses; two volunteers hold the hose against the glow
    back(DUSK, { h: 42, light: [.7, -.6], streaks: [[7, 8, 28, 3]], mts: [[16, 4, .03]], rows: [[42, 8, 14, .4, 3]] });
    A.smoke(108, 42, 74, -8, 8, 17, 6, { n: 50, warm: .8 }); A.stand(50, 14, 24, .08, 5, { x0: 58 }); A.fire(62, 134, 54, 33, 4, { even: 1 }); A.flameLight(98, 44, 74, 42, .75); for (const [x, h] of [[66, 18], [103, 25], [118, 28]]) A.spruce(x, 56, h, ['#0a0a14', '#180e18', '#30161c', '#80301c', '#ff8a2a'], x, { flat: 1 });
    A.ground(53, { seed: 5, grass: 30 }); house(-16, 60, 34, { lamp: 1, shade: .12 }); path(58, 80, 70, 60, 40, 76, ['#1c2038', '#30304c', '#5c4c60', '#b87c60'], 4); glow(104, 58, 52, 16, '#ff8a2a', .55);
    A.worn(() => engine(28, 72, 1), { k: .1, seed: 9, shade: 0, grey: 0 }); for (let y = 53; y < 70; y++) for (let x = 4; x < 52; x++) { const a = A.get(x, y), b = A.get(x + 1, y); if (a[0] > b[0] + 40 && x > 44) set(x, y, '#ff9a5c'); } glow(39, 50, 13, 9, '#5cb0ff', .5);
    for (let i = 0; i <= 40; i++) { const q = i / 40; rect(48 + q * 26, 71 - q * 9 + Math.sin(q * 7) * 2, 2, 1, '#c89c80'); }
    fig(76, 63, 31, { shirt: 'khaki', pants: 'khaki', hat: 'yellow', pose: 'dig', sh: [1.6, -17], hands: [[5, -12], [2, -11]], sil: 1.2, rim: '#ff9a48' }); fig(87, 62, 32, { pose: 'dig', shirt: 'khaki', pants: 'khaki', hat: 'yellow', hands: [[5.6, -13], [2.4, -11.4]], sh: [1.4, -17.4], sil: 1.2, rim: '#ffb060', tool: (h) => line(h[1][0] - 14, h[1][1] + 1, h[0][0] + 5, h[0][1] - 2, '#7c5c58') });
    for (let i = 0; i < 34; i++) { const q = i / 33, X = 96 + q * 24, Y = 47 - Math.sin(q * 2.7) * 13 + q * 5; for (let k = -q * 3; k <= q * 3 + 1; k++) if (noise(i, k + 9) > .3) set(X, Y + k, WATER[1 + ((i + k | 0) & 1) + (q < .5 ? 1 : 0)]); } A.mist(44, 58, '#ffc8a0', .3, 5);
    A.embers(40, 60, 128, 4, 50, 3); A.nearGrass(4, 5, 10); A.nearSpruce(2, 90, 44, 5); A.finish();
  };
  S.evac = () => {   // families drive out in good time on the marked road, smoke and fire behind the ridge
    back(SMOKE, { h: 38, light: [-.5, -.8], mts: [[12, 5, .03]], mid: () => { A.smoke(24, 38, 60, -14, 12, 22, 5, { n: 70, warm: 1 }); A.stand(40, 7, 13, .25, 5); A.fire(-6, 74, 40, 19, 6); A.flameLight(30, 32, 70, 36, .6); }, rows: [[43, 7, 13, .1, 7]] });
    A.ground(x => 43 + x * .02, { seed: 6, grass: 70 }); const rx = t => 22 + Math.pow(t, 1.25) * 66, rw = t => 2.4 + t * 34; for (let y = 44; y < 80; y++) { const t = (y - 44) / 36; for (let i = -rw(t) - 1; i <= rw(t) + 1; i++) { const e = i / rw(t), X = rx(t) + i; set(X, y, Math.abs(e) > .93 ? '#c8a868' : A.tone(['#242430', '#3c3a44', '#5c5458', '#8c7468'], .5 - e * .2 + (noise(X * .3, y * .7) - .5) * .4, Math.round(X), y)); if (Math.abs(i) < .5 + t * 1.2 && Math.floor(Math.pow(t, .6) * 11) % 2) set(X, y, '#f8c848'); } }
    const front = (x, by, s, c) => { const p = CL[c], w = Math.round(9 * s); rect(x - w * .72, by - 12 * s, w * 1.44, 5 * s, p[2]); rect(x - w * .72, by - 12 * s, w * 1.44, 1, p[3]); for (let j = 0; j < 3.6 * s; j++) for (let i = -w * .6; i <= w * .6; i++) set(x + i, by - 11 * s + j, GLS[i + j < -w * .2 ? 2 : 1]); rect(x - w, by - 7.4 * s, w * 2 + 1, 5.4 * s, p[2]); rect(x - w, by - 7.4 * s, w * 2 + 1, Math.ceil(s), p[3]); rect(x - w * .5, by - 4.6 * s, w, 1.6 * s, DRK[1]); rect(x - w, by - 2.6 * s, w * 2 + 1, Math.ceil(s), p[1]); rect(x - w * .9, by - 1.8 * s, 3 * s, 2 * s, DRK[0]); rect(x + w * .55, by - 1.8 * s, 3 * s, 2 * s, DRK[0]); for (const q of [-.86, .56]) { rect(x + w * q, by - 5.8 * s, 2.4 * s, 1.8 * s, '#fffbd8'); } if (s > .9) { rect(x - w * .66, by - 15.5 * s, w * .7, 3.4 * s, '#8c5a34'); rect(x - w * .66, by - 15.5 * s, w * .7, 1, '#d8a060'); rect(x + w * .1, by - 15 * s, w * .5, 3 * s, '#3c7c90'); rect(x + w * .1, by - 15 * s, w * .5, 1, '#8cc8c8'); } glow(x, by - 4 * s, w * 1.9, 7 * s, '#ffe8a0', .45); };
    A.worn(() => { front(30, 51, .42, 'white'); front(42, 58, .68, 'blue'); front(74, 73, 1.2, 'brown'); }, { k: .26, seed: 6, shade: .12 }); for (const [x, y, w] of [[66, 67, 3], [79, 67, 3]]) { rect(x, y, w, 2, '#fff0c0'); glow(x + 1, y + 1, 7, 5, '#ffd890', .4); }
    rect(105, 34, 2, 34, '#a8a49c'); rect(107, 34, 1, 34, '#4c4c54'); rect(94, 27, 24, 15, '#f4f4e4'); rect(95, 28, 22, 13, '#1c5c9c'); rect(95, 28, 22, 2, '#3c84c0'); rect(99, 34, 10, 2, '#ffffff'); poly([[108, 30.5], [114, 35], [108, 39.5]], '#ffffff');
    A.embers(36, 0, 90, 0, 40, 4); A.nearSpruce(123, 84, 56, 4); A.nearSpruce(4, 86, 40, 8); A.nearGrass(4, 6, 10); A.finish();
  };
  S.shelter = () => {   // smoke hangs over the village; one hall with filtered air is a clear, cool light in it
    back(SMOKE, { h: 46, sun: [26, 15, 5], halo: 44, hk: .6, rows: [[46, 10, 18, .75, 3], [52, 16, 28, .5, 6]] }); A.mist(16, 60, '#d8945c', .9, 4); for (const [x, y, w] of [[2, 57, 15], [108, 58, 16]]) { A.worn(() => walls(x, y, w, { lamp: .2, chim: 0 }), { shade: .3 }); } A.mist(30, 64, '#d08c58', .8, 9);
    A.ground(58, { seed: 4, grass: 50 }); path(60, 80, 66, 46, 7, 22, ['#34302c', '#5c4c40', '#947454', '#c89c68'], 3, 1);
    A.worn(() => { walls(40, 64, 44, { h: 15, side: 20, rh: 15, plain: 1, chim: 0, wall: ['#34363a', '#5c5c50', '#8c8468', '#c0a878'], roof: ['#2c3438', '#48544c', '#6c7460', '#b09868'], lamp: 0, trim: '#444840' }); rect(74, 34, 9, 6, '#5c645c'); rect(74, 34, 9, 1, '#a89c74'); for (let i = 0; i < 4; i++) rect(75 + i * 2, 36, 1, 3, '#24282c'); }, { k: .3, seed: 5, dapple: 1, shade: -.06, col: '#2c2830' });
    for (const [x, w] of [[45, 8], [73, 7]]) { for (let j = 0; j < 6; j++) for (let i = 0; i < w; i++) set(x + i, 53 + j, j < 2 ? '#c8fff0' : '#84dcd8'); rect(x + 3, 53, 1, 6, '#34403c'); } rect(60, 52, 7, 12, '#d8fff0'); rect(60, 60, 7, 4, '#a0ece4'); rect(49, 56, 2, 3, '#34585c'); rect(76, 57, 2, 2, '#34585c');
    glow(63, 58, 30, 22, '#58d8dc', .6); for (let y = 64; y < 80; y++) for (let x = 60 - (y - 64) * .9; x < 67 + (y - 64) * .35; x++) if (noise(x * .3, y * .5) > .25) set(x, y, '#90e8dc', .42 * (1 - (y - 64) / 17));
    fig(54, 72, 27, { pose: 'away', back: 1, shirt: 'blue', pants: 'jean', hat: 0, hair: 'grey', sil: .5, rim: '#8ce8dc', cast: [-.4, .5] }); fig(60, 70, 16, { pose: 'away', back: 1, shirt: 'red', pants: 'jean', hat: 0, sil: .45, rim: '#8ce8dc', hands: [[2, -14], [-6, -16]], cast: [-.2, .5] }); fig(34, 77, 29, { pose: 'walk', shirt: 'teal', pants: 'brown', hat: 0, long: 1, skirt: 1, sil: .62, rim: '#d89058', cast: [-.7, .3] }); fig(97, 70, 26, { dir: -1, pose: 'walk', shirt: 'brown', pants: 'brown', hat: 'grey', sil: .62, sh: [1.6, -17.4], cast: [.6, .3] });
    A.trunk(122, 10, 4); A.trunk(3, 8, 7); A.bough(127, 2, 34, -1, 5, 9); A.nearSpruce(112, 92, 40, 3); A.nearGrass(4, 12, 12); A.finish();
  };
  S.eplan = () => {   // the plan on the kitchen table: route map, packed bag, radio, torch; smoke still far beyond the window
    A.begin(GOLD, .3, -.9); for (let y = 0; y < 80; y++) for (let x = 0; x < 128; x++) set(x, y, A.tone(['#2c1c28', '#4c2c2c', '#74442f', '#a86c3c'], .52 - Math.abs(x - 64) / 210 - y * .001 + (x % 9 === 0 ? -.3 : 0) + (noise(x * .7, y * .12) - .5) * .3, x, y));
    { const D0 = look({ ...SMOKE, tree: SMOKE.tree }); A.begin; const wx0 = 34, wx1 = 96, wy1 = 42; for (let y = 5; y < wy1; y++) for (let x = wx0; x < wx1; x++) { const q = (y - 5) / 36; set(x, y, A.tone(D0.sky, q + .05 + (noise(x * .08, y * .16) - .5) * .25, x, y, .8)); } disc(48, 15, 4, '#fff0b4'); glow(48, 15, 24, 20, '#ffb860', .6);
      for (let i = 0; i < 26; i++) { const t = i / 25; ball(76 + t * 10 + Math.sin(i * 2) * 2, 32 - t * 24, 1.5 + t * 4.4, SMOKE.smoke, 0, .2); } for (let x = wx0; x < wx1; x++) for (let y = Math.round(33 - noise(x * .1, 2) * 6); y < wy1; y++) set(x, y, mix('#8c6448', '#d89858', (42 - y) / 14)); for (let x = wx0; x < wx1; x += 3) { const h = 7 + noise(x * .3, 8) * 8; A.spruce(x, 42, h, A.mixAll(SMOKE.tree, '#c88850', .2), x, { flat: 1 }); } glow(77, 34, 9, 6, '#ff7a24', .9); A.fire(75, 80, 34, 4, 2);
      for (let y = 0; y < 48; y++) for (let x = 24; x < 106; x++) if (x < wx0 || x >= wx1 || y < 5 || y >= wy1) if (x > 30 && x < 100 && y > 1 && y < 46) set(x, y, (x < 32 || y < 3) ? '#e8b878' : (x > 97 || y > 43) ? '#5c3428' : '#b07844'); rect(64, 5, 2, 37, '#b07844'); rect(66, 5, 1, 37, '#5c3428'); rect(34, 22, 62, 1, '#b07844'); rect(29, 45, 73, 3, '#d8a05c'); rect(29, 48, 73, 1, '#4c2828');
      for (const [x0, d] of [[23, 1], [106, -1]]) for (let y = 0; y < 50; y++) for (let i = 0; i < 12 - y * .08; i++) { const f = Math.sin(i * 1.25 + y * .03); set(x0 + (i - 2) * d, y, f > .4 ? '#d86048' : f > -.3 ? '#a83c3c' : '#6c2434'); } }
    for (let y = 53; y < 80; y++) for (let x = 0; x < 128; x++) set(x, y, A.tone(['#5c3028', '#8c5030', '#c07c40', '#f0b464'], .74 - (y - 53) * .014 - Math.abs(x - 58) / 190 + (noise(x * .06, y * .9) - .5) * .5, x, y, .6)); rect(0, 53, 128, 1, '#ffd080');
    poly([[34, 76], [42, 57], [88, 57], [94, 76]], (x, y, u, v) => { const riv = Math.abs(y - (64 + Math.sin(x * .13) * 4)) < 1.2; return riv ? '#5ca4b8' : v < .06 ? '#fffbe0' : Math.abs(x - 63.5 + (y - 66) * .02) < .6 ? '#c8b484' : noise(x * .14, y * .3) > .55 ? '#a8bc78' : '#f0e0b0'; }); { const p = [[50, 73], [56, 69], [55, 65], [66, 62], [77, 63], [83, 60]]; for (let i = 1; i < p.length; i++) line(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], '#d83828', 2); disc(50, 73, 2, '#d83828'); poly([[80, 60], [84, 55], [88, 60]], '#1c6c4c'); }
    limb(12, 65, 9, 20, 66, 9, CL.orange, 0, .2); limb(9, 56, 1, 22, 56, 1, CL.orange, -.2); limb(13, 53, 1, 18, 53, 1, CL.brown); rect(10, 65, 13, 8, CL.orange[1]); rect(10, 65, 13, 1, CL.orange[3]); rect(15, 66, 3, 2, '#ffe8a0'); line(5, 58, 5, 74, CL.orange[0]); rect(13, 59, 7, 4, '#f4f4e4'); rect(16, 59, 1, 4, '#d83828'); rect(14, 60, 5, 1, '#d83828');
    rect(104, 58, 17, 13, '#8c2c2c'); rect(104, 58, 17, 1, '#f08060'); rect(104, 58, 1, 13, '#d85040'); disc(110, 65, 3.4, '#34202c'); disc(110, 65, 1.6, '#8c6c60'); rect(115, 61, 4, 3, '#ffe890'); rect(115, 67, 2, 2, '#e8c870'); line(119, 58, 125, 44, '#d8d8c8'); limb(98, 77, 1.9, 110, 76, 1.9, CL.yellow); limb(111, 76, 2.6, 113, 76, 2.8, CL.grey); for (let i = 0; i < 12; i++) for (let k = -i * .4 - 1; k < i * .4 + 1; k++) set(115 + i, 76 + k, '#fff0b0', .5 - i * .035);
    glow(60, 60, 60, 26, '#ffd890', .2); A.finish({ vig: .45 });
  };
  S.sprink = () => {   // sprinklers on the roof and in the yard soak a cabin before the fire comes
    back(SMOKE, { h: 42, light: [.6, -.7], mts: [[12, 5, .03]], rows: [[42, 8, 13, .5, 3]] }); A.smoke(116, 42, 96, -8, 9, 18, 4, { n: 50, warm: .9 }); A.stand(50, 14, 26, .15, 6); A.fire(100, 134, 50, 20, 4); A.flameLight(116, 40, 46, 34, .6);
    A.ground(52, { seed: 3, grass: 90 }); house(34, 68, 40, { rh: 17, lamp: 1 }); for (let x = 30; x < 96; x++) if (noise(x * .3, 4) > .35) set(x, 51 - (x > 90 ? 0 : 0), '#a8dce0', .6);
    const jet = (x, y, d, v, h, k) => { const r = rand(k); for (let n = 0; n < 5; n++) { let X = x, Y = y, vx = d * v * (.72 + n * .13), vy = -h * (.8 + n * .07); for (let i = 0; i < 70 && Y < 74; i++) { X += vx * .55; Y += vy * .55; vy += .05; const q = i / 34; if (r() < 1.15 - q * .55) set(X + (r() - .5) * q * 2, Y + (r() - .5) * q * 2, i < 14 ? '#ffffff' : r() < .4 ? '#ffffff' : r() < .6 ? '#b8ecec' : '#70bcd0', i < 14 ? 1 : .8); } } };
    rect(62, 25, 2, 8, STL[2]); rect(60, 24, 6, 2, STL[3]); jet(63, 24, -1, .72, .95, 3); jet(63, 24, 1, .72, .95, 5); jet(63, 24, .4, .6, 1.05, 8);
    for (const [x, d] of [[16, 1], [112, -1]]) { line(x, 58, x - 5, 75, STL[1]); line(x, 58, x + 5, 75, STL[1]); line(x, 58, x, 76, STL[2]); rect(x - 2, 56, 5, 2, STL[3]); jet(x, 56, d, .74, .92, x); jet(x, 56, -d, .5, .8, x + 3); }
    for (let i = 0; i < 100; i++) { const q = i / 99, X = 6 + q * 114, Y = 76 + Math.sin(q * 11) * 1.6; set(X, Y, '#f0a048'); set(X, Y + 1, '#8c4424'); } A.mist(56, 78, '#c8f0f0', .42, 5); A.embers(24, 80, 128, 4, 46, 3); A.nearGrass(3, 6, 9); A.bough(0, 0, 32, 1, 4, 8); A.finish();
  };
  S.look = () => {   // a lookout on its hill at golden hour; far off the first thin smoke
    back(GOLD, { h: 50, sun: [24, 26, 6], halo: 64, clouds: [[-22, 20, 70, 16, 5], [66, 18, 74, 16, 8]], mts: [[26, 4, .022, 0, .2], [15, 9, .036, .12], [8, 14, .05, .35]], mid: () => A.smoke(100, 48, 112, 6, 1, 5, 4, { n: 30 }), rows: [[52, 4, 7, .6, 3], [58, 6, 11, .35, 5]] });
    A.ground(x => 58 + Math.abs(x - 90) * .06, { seed: 9, grass: 0 }); A.stand(68, 10, 18, .12, 12, { x0: 66 }); glow(100, 48, 5, 4, '#ff8a2a', .9);
    A.ground(x => 62 + Math.pow(Math.abs(x - 44) / 13, 1.8) * 1.4, { seed: 4, grass: 90, x1: 110 }); tower(46, 65, 58, { w: 12, lamp: .5 }); A.rock(58, 68, 12, 6, 4); A.rock(24, 69, 10, 5, 7); A.nearSpruce(118, 86, 48, 4); A.nearSpruce(104, 88, 34, 6); A.nearSpruce(6, 88, 44, 5);
    A.beams([[-2, 8], [18, 6]], GOLD.beam, .3, .9, 60); A.nearGrass(5, 6, 14); A.finish();
  };
  S.superlook = () => {   // a tall steel lookout on a bare peak above the clouds at first star
    back(DUSK, { h: 58, sun: [98, 46, 6], halo: 60, light: [.7, -.6], streaks: [[8, 8, 34, 5]], mts: [[34, 6, .02, 0, .3], [18, 12, .034, .2, .1]] }); { const r = rand(5); for (let i = 0; i < 26; i++) set(r() * 128, r() * 22, r() < .4 ? '#ffffff' : '#b8a8e0'); }
    for (let y = 58; y < 80; y++) for (let x = 0; x < 128; x++) set(x, y, A.tone(['#6c5088', '#a86c94', '#e8949c'], .7 - (y - 58) / 34 + (noise(x * .07, y * .2) - .5) * .7, x, y)); for (const [x, b, w, h, s] of [[-24, 84, 80, 26, 5], [50, 82, 100, 22, 8], [70, 92, 80, 26, 3]]) A.cloud(x, b, w, h, s, ['#5c4880', '#a06890', '#e8949c', '#ffd4ac']);
    A.mist(48, 70, '#e090a0', 1, 4); for (let x = 0; x < 96; x++) { const t = 54 + Math.pow(Math.abs(x - 42) / 9, 1.35) * 2.6 + (noise(x * .3, 4) - .5) * 5; for (let y = Math.round(t); y < 80; y++) { const v = .42 + (x - 42) / 110 + (noise(x * .16 + y * .1, y * .13) - .5) * 1.1 - (y - t) * .008; set(x, y, y - t < 1.4 ? (x > 38 ? '#ffc094' : '#8c6484') : A.tone(DUSK.rock, v, x, y, .6)); } }
    tower(42, 56, 54, { w: 11, lamp: .9 }); glow(42, 13, 26, 18, '#ffd070', .5); for (let i = 0; i < 80; i++) for (let k = -i * .1; k < i * .1; k++) if (i > 8) { const o = Math.max(0, .3 - i * .0036); set(42 + i, 12 + k + i * .12, '#ffe8a8', o); } A.spruce(16, 74, 17, DUSK.tree, 3); A.spruce(68, 72, 15, DUSK.tree, 5); A.nearSpruce(124, 88, 44, 6); A.nearSpruce(3, 88, 34, 5); A.finish();
  };
  S.aid = () => {   // mutual aid: at first light a crew from far away walks up from its plane toward the smoke on the horizon
    back(DAWN, { h: 42, sun: [84, 35, 7], halo: 72, light: [.2, -.95], clouds: [[-14, 24, 74, 20, 4]], streaks: [[7, 8, 30, 6]], mts: [[20, 6, .026, 0, .15], [10, 3, .045, .2]], mid: () => A.smoke(112, 42, 126, 4, 2, 8, 5, { n: 34, warm: .5 }), rows: [[43, 5, 11, .42, 3], [47, 8, 15, .18, 7]] });
    A.ground(47, { seed: 5, grass: 90, pal: ['#1c2438', '#3c4048', '#7c7454', '#e0b878'] }); path(48, 80, 84, 72, 5, 46, ['#54485a', '#84686c', '#b88c78', '#f0c090'], 6, 2); glow(82, 52, 40, 14, '#ffc080', .5);
    // the plane: a dark shape at the edge of the strip with the sunrise on its back
    const PL = ['#24283c', '#4c4c60', '#847884', '#d0b0a4']; A.worn(() => { limb(6, 39, 1, 24, 41, 1.2, PL); poly([[4, 40], [13, 40], [8, 23], [2, 23]], (x, y, u, v) => v < .35 ? '#a04440' : PL[1]); hull(28, 45, [[-26, -4, -2], [-14, -6, 3], [18, -6, 4], [25, -3, 3], [29, 0, 2]], PL, (a, v) => a > 18 && a < 23 && v < .4 && v > .1 ? A.c3('#34344c') : a > -12 && a < 15 && (a + 20) % 4 === 0 && v > .28 && v < .42 ? A.c3('#34344c') : null, 1); limb(18, 38, 1.2, 38, 38, 1.2, PL); limb(26, 41, 1.7, 36, 41, 1.4, PL); rect(26, 49, 1, 5, PL[0]); rect(47, 48, 1, 5, PL[0]); }, { k: .2, shade: .06 }); for (let k = 0; k < 9; k++) set(37 + (k > 6), 37 + k, '#8c7888', .7); for (let x = 15; x < 52; x++) set(x, 38 + (x > 46 ? (x - 46) * .5 : 0) + (x > 17 && x < 39 ? -2 : 1), '#ffc890', .85); line(2, 22, 7, 22, '#ffc890'); poly([[17, 48], [20, 48], [26, 57], [22, 57]], PL[1]); for (let x = 6; x < 60; x++) for (let k = 0; k < 3; k++) if (noise(x * .2, k) > .3) set(x - k * 2, 55 + k, '#1c2030', .55);
    const c = [-.42, .85], R = '#ffc484', B = { back: 1, pose: 'away', sil: .4, rim: R, cast: c, dim: .5 }; 
    fig(82, 51, 13, { ...B, hat: 'red' }); fig(91, 54, 17, { ...B, hat: 'yellow', pack: 'blue' }); fig(75, 57, 20, { ...B, hat: 'white', pack: 'red', pose: 'walk', back: 1 }); fig(100, 62, 26, { ...B, hat: 'blue', pack: 'orange', shirt: 'orange', tool: shovel(3) });
    fig(62, 66, 30, { ...B, hat: 'red', pack: 'teal', hands: [[3.4, -10.8], [-2, -17]] }); fig(84, 76, 38, { ...B, hat: 'yellow', pack: 'red', hands: [[4, -10], [-3.2, -11.4]], tool: (h, u) => rect(h[0][0] - 1, h[0][1] + 1, 4, 4, '#3c2c38') });
    A.nearSpruce(124, 88, 56, 5); A.nearSpruce(2, 92, 34, 3); A.nearGrass(4, 5, 11); A.finish();
  };
  S.dispatch = () => {   // the dispatch room late at night: headset, radio, map wall with fires and crews
    A.begin(NIGHT, .2, -.8); for (let y = 0; y < 80; y++) for (let x = 0; x < 128; x++) set(x, y, A.tone(['#0a1024', '#12203c', '#1c3450', '#2c4c64'], .5 - y / 170 + (noise(x * .05, y * .08) - .5) * .3, x, y));
    rect(20, 4, 74, 42, '#0c1420'); for (let y = 6; y < 44; y++) for (let x = 22; x < 92; x++) { const v = A.fbm(x * .06 + 3, y * .09), riv = Math.abs(noise(x * .04, 7) * 26 + 10 - y) < 1.1; set(x, y, riv || v < .3 ? '#2c8cb0' : (x % 10 === 2 || y % 10 === 6) ? '#1c6458' : v > .62 ? '#2c8458' : v > .46 ? '#1c6c50' : '#14544a'); } for (const [x, y, s] of [[40, 16, 3], [70, 28, 4], [60, 12, 2]]) { disc(x, y, s, '#d83820'); disc(x, y, s - 1, '#ff9a30'); set(x, y, '#fff4c0'); glow(x, y, 9, 8, '#ff6a24', .8); } for (const [x, y] of [[48, 22], [64, 33], [31, 30], [80, 15]]) { poly([[x, y + 2], [x - 2, y - 2], [x + 3, y - 2]], '#fff0a0'); } line(48, 22, 42, 17, '#fff0a0'); line(64, 33, 68, 30, '#fff0a0');
    rect(102, 6, 24, 34, '#4c3834'); rect(104, 8, 20, 30, '#0c1c40'); for (let i = 0; i < 12; i++) set(104 + noise(i, 2) * 20, 8 + noise(i, 7) * 14, '#d8e4ff'); disc(118, 14, 3, '#f8f4d8'); for (const [x, h] of [[106, 14], [112, 20], [119, 16], [123, 12]]) A.spruce(x, 38, h, NIGHT.tree, x, { flat: 1 }); rect(113, 8, 1, 30, '#4c3834'); 
    glow(57, 40, 66, 44, '#3cc8b8', .4); for (let y = 60; y < 80; y++) for (let x = 0; x < 128; x++) set(x, y, A.tone(['#1c1420', '#3c2828', '#6c4434', '#a87048'], .66 - (y - 60) * .024 - Math.abs(x - 62) / 180 + (noise(x * .08, y) - .5) * .35, x, y)); rect(0, 60, 128, 1, '#d09860');
    const scr = (x, y, w, h, f) => { rect(x - 2, y - 2, w + 4, h + 4, '#1c242c'); rect(x - 2, y - 2, w + 4, 1, '#5c7078'); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, f(i, j)); rect(x + w / 2 - 2, y + h + 2, 4, 4, '#1c242c'); }; scr(8, 42, 24, 14, (i, j) => j % 3 === 0 && i > 2 && i < 6 + noise(j, 3) * 18 ? (j % 2 ? '#ffd060' : '#8cf0d0') : '#0c4048'); scr(90, 40, 26, 15, (i, j) => { const v = 8 - Math.sin(i * .5) * 3 * noise(i * .3, 3) - i * .15; return Math.abs(j - v) < 1 ? '#ffb040' : j % 5 === 0 ? '#1c5870' : '#0c3450'; }); glow(20, 50, 24, 18, '#4ce0c8', .4); glow(103, 48, 24, 18, '#60b8e8', .4);
    
    rect(72, 57, 7, 4, '#24242c'); rect(72, 57, 7, 1, '#747e80'); rect(74, 46, 1, 12, '#a8b0ac'); disc(74, 45, 1.4, '#34444c');
    rect(36, 62, 14, 5, '#e8dcb8'); rect(37, 61, 14, 5, '#fff8e0'); for (let i = 0; i < 3; i++) rect(39, 62 + i, 9 - i * 2, 1, '#8c9c98'); limb(24, 66, 2.4, 24, 69, 2.2, CL.red); rect(22, 63, 5, 1, '#4c2420'); set(23, 61, '#c8d8d8', .6); set(25, 59, '#c8d8d8', .5); rect(84, 64, 20, 5, '#24242c'); for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) set(86 + i * 2, 65 + j * 2, '#5c7078'); disc(114, 66, 1, '#5cff80'); disc(118, 66, 1, '#ff5040'); rect(56, 63, 16, 12, '#141c28'); rect(56, 63, 16, 1, '#3c6c74'); fig(64, 77, 50, { back: 1, shirt: 'teal', pants: 'jean', hat: 0, pose: 'stand', hip: [0, -9], hands: [[6.4, -13.6], [-6, -13.4]], sil: .4, rim: '#6cd8c8', shadow: 0 }); rect(58, 69, 13, 11, '#101824'); rect(58, 69, 13, 1, '#4c8c8c'); rect(63, 78, 3, 2, '#101824'); fig(106, 66, 38, { dir: -1, shirt: 'white', pants: 'jean', hat: 0, hands: [[5, -15], [-3, -11]], sil: .6, rim: '#5cb8d0', shadow: 0 }); for (let x = 96; x < 114; x++) for (let y = 60; y < 66; y++) set(x, y, A.tone(['#1c1420', '#3c2828', '#6c4434'], .6 - (y - 60) * .03, x, y)); rect(96, 60, 18, 1, '#a87850'); A.finish({ vig: .5 });
  };
  S.ics = () => {   // the command post: three agencies bend over one map under the tent lamp
    back(NIGHT, { h: 46, sun: [108, 12, 5], moon: 1, light: [0, -.9], mts: [[18, 5, .03]], mid: () => { glow(30, 44, 44, 20, '#ff6a24', .5); A.smoke(24, 42, 44, 2, 3, 10, 5, { n: 30, warm: .9 }); }, rows: [[46, 7, 13, .2, 3], [52, 12, 20, .05, 6]] }); A.ground(53, { seed: 5, grass: 40 });
    poly([[0, 24], [16, 3], [112, 3], [127, 24]], (x, y, u, v) => { const f = noise(x * .07, y * .05) * .3; return A.tone(['#3c2420', '#8c5030', '#d89048', '#ffdc90'], .3 + (1 - Math.abs(x - 64) / 70) * .5 + f - (v < .1 ? .2 : 0), x, y); }); for (let x = 0; x < 128; x++) { const k = Math.round(2 + Math.abs(Math.sin(x * .2)) * 3); rect(x, 24, 1, k, x % 16 < 8 ? '#e0a058' : '#a86438'); } for (const x of [6, 120]) { rect(x, 26, 2, 52, '#c89058'); rect(x + 2, 26, 1, 52, '#4c2c28'); }
    for (let y = 26; y < 74; y++) for (let x = 0; x < 128; x++) { const d = Math.hypot((x - 64) / 54, (y - 40) / 40); if (d < 1) set(x, y, '#ffcc78', Math.floor((1 - d) * 7 + bay(x, y)) / 7 * .34); } line(64, 4, 64, 28, '#2c2020'); poly([[59, 32], [62, 27], [67, 27], [70, 32]], '#3c4c4c'); ball(64.5, 33, 2.4, ['#ffe090', '#fff4c0', '#ffffff', '#ffffff']); glow(64, 34, 26, 20, '#ffe0a0', .7);
    fig(36, 65, 45, { shirt: 'blue', pants: 'jean', hat: 0, hair: 'grey', vest: 'red', sh: [2.6, -16.6], hands: [[8, -9.6], [6, -9]], sil: .5, rim: '#ffd890' }); fig(58, 60, 36, { shirt: 'white', pants: 'khaki', hat: 0, long: 1, hands: [[3, -11], [-4, -10.6]], sil: .45, rim: '#ffd890' }); fig(77, 60, 38, { dir: -1, shirt: 'green', pants: 'khaki', hat: 'khaki', brim: 1, hands: [[5, -10.6], [-3, -11]], sil: .55, rim: '#ffd890' }); fig(97, 67, 44, { dir: -1, back: 1, shirt: 'yellow', pants: 'green', hat: 'white', pose: 'walk', sil: .5, rim: '#ffd890' });
    
    poly([[30, 55], [98, 55], [108, 65], [20, 65]], (x, y, u, v) => { const riv = Math.abs(y - 60 - Math.sin(x * .1) * 2.4) < .8; return v > .92 ? '#b08850' : riv ? '#5ca4c0' : noise(x * .11, y * .3) > .55 ? '#9cbc78' : '#f8ecc0'; }); for (const [x, y] of [[52, 59], [56, 61], [60, 58]]) disc(x, y, 2, '#e04424'); line(46, 63, 72, 57, '#2c5ca0'); disc(80, 60, 1.4, '#2c5ca0'); disc(86, 62, 1.4, '#2c9c5c'); disc(74, 63, 1.4, '#f0b430'); rect(20, 65, 89, 2, '#8c5834'); rect(20, 67, 89, 1, '#3c2424'); for (const x of [24, 103]) rect(x, 67, 2, 11, '#5c3828'); glow(64, 60, 46, 12, '#ffe8b0', .35);
    A.nearGrass(4, 6, 8); A.finish({ vig: .5 });
  };
  S.brief = () => {   // emergency funding: the strongbox stands open, and the money becomes pumps, hose and helmets
    back(SMOKE, { h: 40, sun: [20, 12, 5], light: [-.6, -.75], mts: [[14, 4, .03]], rows: [[40, 6, 11, .5, 3]] }); A.smoke(112, 38, 90, -8, 7, 15, 6, { n: 44, warm: .8 }); A.stand(46, 10, 18, .15, 6); A.fire(96, 132, 45, 14, 5); A.flameLight(114, 38, 40, 28, .6); A.ground(46, { seed: 4, grass: 40, y1: 60 });
    for (let y = 55; y < 80; y++) for (let x = 0; x < 128; x++) set(x, y, A.tone(['#4c2824', '#7c482c', '#b0703c', '#eca858'], .74 - (y - 55) * .016 - x / 520 + (noise(x * .05, Math.floor(y / 6) * 3 + (y % 6) * .3) - .5) * .4 - (y % 6 === 0 ? .4 : 0), x, y, .6)); rect(0, 55, 128, 1, '#ffd890');
    poly([[34, 47], [80, 47], [84, 26], [38, 26]], (x, y, u, v) => v < .08 || u < .06 ? '#a8c0b4' : A.tone(['#0c1c28', '#1c3440', '#2c4c54'], .7 - v * .7, x, y)); for (let y = 47; y < 71; y++) for (let x = 32; x < 82; x++) { const v = .78 - (x - 32) / 80 - (y - 47) / 60; set(x, y, x < 34 || y < 49 ? '#b4ccbc' : A.tone(['#14303c', '#285058', '#40787c', '#74a898'], v, x, y)); } rect(32, 58, 50, 1, '#14303c'); for (const x of [38, 72]) { rect(x, 52, 4, 3, '#d8b050'); rect(x, 52, 4, 1, '#fff0a8'); } disc(57, 60, 4.4, '#d8d8c0'); disc(57, 60, 3, '#4c6068'); line(55, 58, 59, 62, '#f8f8e0'); line(59, 58, 55, 62, '#f8f8e0'); rect(33, 71, 50, 2, '#2c1c20');
    { const r = rand(6); for (let i = 0; i < 120; i++) { const x = 37 + r() * 42, y = 47 - Math.pow(Math.sin((x - 36) / 44 * Math.PI), .7) * 9 * r(); rect(x - 1, y, 3, 1, ['#ffe880', '#f0b838', '#c07820'][i % 3]); set(x - 1, y - 1, '#fffbd0', .8); } } for (const [x, y] of [[42, 40], [56, 37], [68, 40]]) { poly([[x - 6, y + 4], [x - 3, y - 4], [x + 8, y - 4], [x + 6, y + 4]], (a, b, u, v) => v < .12 ? '#f0ffd0' : Math.abs(u - .5) < .14 && v > .25 && v < .8 ? '#d8f0b0' : b % 3 === 0 ? '#5c9c64' : '#8ccc80'); }
    for (const [x, n] of [[90, 6], [97, 9], [23, 7]]) for (let i = 0; i < n; i++) { rect(x - 3, 75 - i * 2, 7, 2, i % 2 ? '#f0b838' : '#ffd860'); rect(x - 3, 75 - i * 2, 2, 1, '#fff8c0'); rect(x + 3, 75 - i * 2, 1, 2, '#a86420'); rect(x - 3, 76 - i * 2, 7, 1, '#b87820'); } 
    limb(114, 60, 6, 114, 61, 6, CL.red, 0, .1); for (let i = -9; i < 10; i++) rect(114 + i, 65, 1, 2, CL.red[i < 0 ? 2 : 1]); line(110, 54, 116, 53, '#ffb090'); for (let k = 0; k < 4; k++) for (let a = 0; a < 6.28; a += .1) set(112 + Math.cos(a) * (3.5 + k * 1.7), 74 + Math.sin(a) * (1.4 + k * .8), ['#8c5c30', '#f0c878', '#c89048', '#ffe4a8'][k]); set(14, 60, '#ffffff'); limb(10, 66, 5, 10, 66, 5, CL.yellow); rect(3, 70, 16, 2, CL.yellow[1]);
    glow(58, 42, 34, 20, '#ffe080', .45); A.finish({ vig: .45 });
  };
  S.model = () => {   // a fire behaviour model: tomorrow's fire drawn as rings that run with the wind
    A.begin(NIGHT, -.6, -.75); const g = STORM; for (let y = 0; y < 80; y++) for (let x = 0; x < 128; x++) set(x, y, A.tone(['#101830', '#1c2c48', '#2c4860', '#44687c'], .5 - y / 200 + (noise(x * .05, y * .07) - .5) * .3, x, y));
    rect(6, 4, 88, 58, '#101820'); rect(6, 4, 88, 1, '#7c949c'); rect(6, 4, 1, 58, '#4c6470'); const cx = 34, cy = 40; for (let y = 6; y < 60; y++) for (let x = 8; x < 92; x++) { const dx = x - cx, dy = y - cy, a = dx * .87 - dy * .5, b = dx * .5 + dy * .87, w = noise(x * .12, y * .12) * 9, d = Math.hypot(a > 0 ? a * .42 : a * 1.5, b * 1.05) + w, t = noise(x * .06 + 5, y * .08), lake = noise(x * .05 + 11, y * .07 + 3) < .25; let c = lake ? '#2c7cac' : t > .58 ? '#2c7c4c' : t > .42 ? '#1c6444' : '#548c44'; if ((x + y * 2) % 13 === 0 && !lake) c = mix(c, '#d8f0a0', .2); for (const [R, col, q] of [[27, '#f8e060', .5], [21, '#ffb030', .65], [15, '#f06a24', .78], [9.5, '#b82420', .9]]) if (d < R) c = mix(c, col, q); for (const R of [27, 21, 15, 9.5]) if (Math.abs(d - R) < .55) c = mix('#fff8d0', c, .15); set(x, y, c); }
    disc(cx - 2, cy + 1, 1.6, '#ffffff'); for (const [x, y] of [[14, 14], [26, 19], [15, 25], [68, 50], [80, 44], [80, 54]]) { line(x, y, x + 6, y - 4, '#e8fcff'); set(x + 5, y - 4, '#e8fcff'); set(x + 4, y - 4, '#e8fcff'); set(x + 6, y - 3, '#e8fcff'); set(x + 6, y - 2, '#e8fcff'); } glow(50, 34, 70, 48, '#ff9a48', .24);
    for (let y = 65; y < 80; y++) for (let x = 0; x < 128; x++) set(x, y, A.tone(['#1c1828', '#34303c', '#645048', '#a47c58'], .7 - (y - 65) * .026 - x / 420 + (noise(x * .07, y) - .5) * .3, x, y)); rect(0, 65, 128, 1, '#dca468'); rect(42, 62, 14, 4, '#1c2830');
    for (let i = 0; i < 5; i++) { const h = [6, 9, 8, 14, 18][i]; rect(8 + i * 6, 77 - h * .55, 4, h * .55, ['#5cb05c', '#5ca4d8', '#f8d848', '#f09030', '#e04028'][i]); } rect(6, 77, 33, 1, '#d8d0b0');
    fig(86, 78, 52, { dir: -1, back: 1, shirt: 'white', pants: 'jean', hat: 0, long: 1, hands: [[7.6, -18.6], [-3, -11]], sil: .5, rim: '#ffb468' }); fig(107, 79, 47, { dir: -1, back: 1, shirt: 'teal', pants: 'brown', hat: 0, hair: 'grey', hands: [[2.6, -12.6], [1.6, -11]], sil: .5, rim: '#d89058' });
    A.light(.6, -.7);  A.finish({ vig: .5 });
  };
  S.hotshot = () => {   // an elite crew files up a burning ridge at dusk
    back(DUSK, { h: 50, sun: [30, 34, 9], halo: 70, light: [-.7, -.6], streaks: [[7, 6, 26, 6]], mts: [[26, 7, .024], [14, 3, .04, .3]], rows: [[52, 6, 11, .35, 3]] });
    A.smoke(116, 52, 84, -10, 8, 20, 5, { n: 56, warm: .9 }); A.stand(56, 12, 20, .05, 5, { x0: 80 }); A.fire(92, 134, 54, 24, 6); A.flameLight(114, 46, 54, 36, .7);
    const g = x => 76 - x * .2 - Math.sin(x * .045) * 4; for (let x = 0; x < 128; x++) for (let y = Math.round(g(x)); y < 80; y++) { const d = y - g(x); set(x, y, d < 1.4 ? mix('#d88868', '#ff9a3c', x / 128) : A.tone(['#080a1a', '#141830', '#2c2840', '#5c4450'], .5 - d * .02 + (noise(x * .15, y * .2) - .5) * .8, x, y)); }
    [[17, 'pulaski', 'red', 'blue', 0, 32], [30, 'shovel', 'white', 'red', 1, 29], [54, 'saw', 'yellow', 'orange', 0, 31], [68, 'pulaski', 'blue', 'green', 3, 26], [78, 'shovel', 'red', 'blue', 2, 27], [101, 'shovel', 'yellow', 'blue', 2, 22]].forEach(([x, k, h, p, s, sz], i) => { fig(x, g(x) + 1, sz, { pose: 'walk', hat: h, pack: p, skin: s, sil: .5, rim: '#ff9a68', hands: k === 'saw' ? [[2.6, -17], [4.2, -12]] : [[3.4, -13.4], [-2, -11]], tool: k === 'saw' ? (hh, u) => { limb(x - 4 * u, g(x) - 19 * u, 1.7 * u, x - 1 * u, g(x) - 19 * u, 1.7 * u, CL.orange); rect(x, g(x) - 20 * u, 9 * u, 1.6 * u, STL[2]); rect(x, g(x) - 20 * u, 9 * u, 1, STL[3]); } : (hh, u, d) => { const a = [hh[0][0] - 8.4 * u, hh[0][1] - 7 * u]; (k === 'shovel' ? shovel(1) : pulaski(1))([a, [hh[0][0] + 1.4 * u, hh[0][1] + 3 * u]], u, d); } }); });
    A.embers(60, 40, 128, 4, 56, 4); A.nearGrass(4, 4, 10); A.nearSpruce(3, 90, 40, 5); A.finish();
  };
  S.handline = () => {   // a hand line: bare soil between green and black, a pulaski biting into the duff in front
    back(SMOKE, { h: 26, sun: [22, 9, 4], light: [-.6, -.75], rows: [[26, 8, 14, .55, 3], [31, 12, 20, .25, 6]] }); A.smoke(104, 28, 84, -10, 7, 14, 6, { n: 36, warm: .7 });
    A.ground(31, { seed: 3, grass: 160, lift: .1 }); for (let y = 31; y < 80; y++) for (let x = 0; x < 128; x++) { const e = 70 + (y - 31) * .62 + Math.sin(y * .3) * 2 + noise(x * .3, y * .3) * 3; if (x > e) set(x, y, A.tone(ASH, .4 + (noise(x * .25, y * .4) - .5) * .9, x, y)); }
    for (let y = 31; y < 80; y++) { const t = (y - 31) / 49, c = 66 + t * 4, w = 3 + t * 32; for (let i = -w; i <= w; i++) { const e = i / w, X = c + i; if (Math.abs(e) > .9 && noise(X * .4, y * .4) > .5) continue; set(X, y, A.tone(['#3c2428', '#6c4030', '#a87044', '#dca868', '#f8d898'], .6 - e * .22 + (noise(X * .16, y * .32) - .5) * 1.1 - (Math.abs(e) > .8 ? .2 : 0), Math.round(X), y)); } }
    A.fire(72, 128, x => 34 + (x - 72) * .62, x => 5 + (x - 72) * .22, 6, { even: 1 }); A.flameLight(106, 46, 44, 30, .55); fig(58, 51, 25, { pose: 'dig', hat: 'yellow', pack: 'blue', tool: pulaski(5), sil: .4, rim: '#ffb060' }); fig(72, 42, 17, { pose: 'dig', hat: 'red', tool: shovel(5), sil: .5 }); fig(66, 38, 13, { pose: 'away', back: 1, hat: 'white', sil: .55 });
    
    // the pulaski, close: axe on one side, grub hoe on the other
    for (let i = 0; i <= 60; i++) { const q = i / 60, X = 14 + q * 42, Y = 28 + q * 40; for (let k = -2; k <= 2; k++) set(X + k * .7, Y - k * .7, k < -1 ? '#5c3024' : k > 1 ? '#ffe0a0' : k > 0 ? '#e8b060' : k === 0 ? '#c88848' : '#985830'); } 
    poly([[52, 63], [60, 57], [73, 46], [79, 53], [66, 65], [60, 71]], (x, y, u, v) => { const q = (x - 52 + (63 - y)) / 40; return q > .92 ? '#ffffff' : A.tone(['#34444c', '#647880', '#a0b4b4', '#e4ece0'], .3 + q * .6 + (noise(x * .3, y * .3) - .5) * .3, x, y, .5); }); poly([[53, 62], [60, 70], [48, 77], [42, 78], [45, 72]], (x, y, u, v) => A.tone(['#24343c', '#546870', '#8ca4a4', '#d0dcd0'], .85 - v * .6 - u * .1, x, y, .5)); rect(55, 63, 5, 4, '#5c3024'); line(74, 46, 79, 53, '#ffffff', 2);
    { const r = rand(9); for (let i = 0; i < 90; i++) { const a = r() * 6.28, q = r(); set(44 + Math.cos(a) * q * 13, 78 - Math.abs(Math.sin(a)) * q * 9 * r(), SOIL[Math.floor(r() * 4)]); } for (const [x, y] of [[33, 66], [30, 71], [36, 61], [58, 76]]) ball(x, y, 1.3, SOIL); } line(4, 76, 40, 70, '#5c3428'); line(60, 74, 98, 79, '#5c3428', 2);
    A.embers(36, 60, 128, 2, 50, 3); A.nearGrass(3, 6, 9); A.finish();
  };
  S.camp = () => {   // fire camp: tents glow under the tall trees, the crew is a few dark shapes round the fire
    back(DUSK, { h: 44, light: [.3, -.8], streaks: [[4, 24, 34, 6]], mts: [[20, 4, .028], [12, 9, .04, .25]], rows: [[45, 9, 15, .35, 3], [51, 16, 28, .1, 5]] }); { const r = rand(9); for (let i = 0; i < 40; i++) set(r() * 128, r() * r() * 26, r() < .4 ? '#ffffff' : '#a898d8'); }
    A.spruce(30, 56, 46, A.mixAll(DUSK.tree, '#0c1430', .3), 4, { flat: 1 }); A.spruce(108, 57, 50, A.mixAll(DUSK.tree, '#0c1430', .3), 8, { flat: 1 }); A.ground(53, { seed: 3, grass: 60, pal: ['#0c1428', '#1c2838', '#3c4040', '#8c7450'] });
    A.worn(() => { tent(4, 63, 25, 17, ['#3c1c28', '#7c3c2c', '#b86838', '#e89c50'], .55); tent(88, 60, 21, 13, ['#3c2c28', '#7c5c30', '#b88c40', '#e8c060'], .6); tent(44, 57, 14, 9, ['#3c1c28', '#6c342c', '#a05c38', '#d08848'], .3); }, { k: .26, seed: 6, shade: .08 }); glow(15, 56, 22, 15, '#ffa850', .45); glow(97, 55, 18, 12, '#ffb858', .45);
    glow(66, 66, 60, 24, '#ff8a30', .95); A.rock(57, 71, 6, 3, 2, DUSK.rock); A.rock(72, 72, 6, 3, 5, DUSK.rock); A.fire(60, 73, 70, 19, 4); line(59, 70, 74, 71, '#2c1820'); line(61, 72, 72, 69, '#4c2820'); A.smoke(67, 50, 76, 4, 1.5, 6, 6, { n: 22, a: .5 });
    A.log(33, 73, 50, 71, 2); const F0 = { sil: 1.2, rim: '#ffa850', cast: [-1.2, .2], dim: .6 }; fig(42, 73, 29, { ...F0, pose: 'sit', hat: 0 }); fig(51, 64, 31, { ...F0, pose: 'stand', hat: 'red', hands: [[4, -13], [-2.8, -10.6]], cast: [-.9, -.3] }); A.light(-.6, -.6); A.log(82, 74, 98, 75, 2); fig(86, 75, 29, { ...F0, dir: -1, pose: 'sit', hat: 0, long: 1, cast: [1.2, .2] }); fig(94, 76, 28, { ...F0, dir: -1, pose: 'sit', hat: 'yellow', sh: [.6, -12.4], cast: [1.2, .2] }); fig(76, 81, 32, { ...F0, back: 1, pose: 'sit', hat: 0, cast: [.1, .4] }); fig(112, 66, 27, { dir: -1, pose: 'walk', hat: 'red', pack: 'blue', sil: .7, rim: '#c87848', cast: [1, .1] });
    A.embers(34, 56, 80, 8, 56, 5); A.trunk(125, 8, 4); A.nearSpruce(2, 92, 46, 5); A.nearGrass(3, 6, 9); A.finish();
  };
  S.birddog = () => {   // the small lead plane shows the line; the big one follows
    back(GOLD, { h: 60, sun: [58, 12, 6], halo: 70, light: [.65, -.7], clouds: [[-24, 44, 84, 26, 5], [62, 50, 86, 26, 8]], mts: [[20, 6, .026, 0, .15], [12, 9, .04, .2]], rows: [[62, 4, 8, .5, 3], [68, 8, 14, .25, 5]] });
    A.smoke(122, 66, 128, 14, 4, 10, 5, { n: 40, warm: .8 }); A.fire(112, 132, 67, 9, 3); A.stand(80, 14, 24, .02, 9, { gap: .34 });
    for (let i = 0; i < 74; i++) { const q = i / 74, X = 72 - i, Y = 27 - Math.sin(q * 1.2) * 3; if (bay(Math.round(X), Math.round(Y)) > q * .8) { set(X, Y, '#fffbe0', .85); if (q > .1) set(X, Y + 1, '#fff0c0', .6); if (q > .4) set(X, Y - 1, '#fff0c0', .5); } }
    A.light(.5, -.8); birddog(90, 25, 1); scooper(32, 46, 1, { bank: 10 }); A.nearSpruce(3, 88, 34, 4); A.nearSpruce(124, 90, 30, 7); A.finish();
  };
  S.airboss = () => {   // from the right-hand seat of the lead plane: the fire below, a bomber turning in
    back(DAY, { h: 34, sun: [96, 9, 4], light: [.6, -.7], clouds: [[10, 26, 70, 18, 5], [84, 28, 60, 14, 8]], mts: [[12, 6, .026, 0, .2]] });
    for (let y = 33; y < 80; y++) for (let x = 0; x < 128; x++) { const k = 40 / (y - 26), v = A.fbm(x * k * .05 + 4, k * 5.5), w = noise((x - 64) * k * .028 + 9, k * 2.4); set(x, y, mix(w < .27 ? '#3c94a4' : A.tone(['#0c3438', '#14503f', '#2f7a42', '#7cac4c'], v + .02 + (noise(x * .7, y * 1.3) - .5) * .4, x, y), DAY.haze, A.clamp((46 - y) / 16))); }
    A.smoke(50, 50, 78, 4, 3, 11, 6, { n: 46, warm: .7 }); A.fire(30, 66, x => 52 - Math.sin((x - 30) / 11) * 2, 7, 3, { even: 1 }); A.flameLight(48, 50, 30, 12, .6); 
    { const x = 92, y = 40; poly([[x - 9, y + 7], [x + 5, y - 11], [x + 9, y - 9], [x - 4, y + 9]], YEL[3]); poly([[x + 3, y - 9], [x + 5, y - 11], [x + 9, y - 9], [x + 7, y - 6]], RED[2]); limb(x - 10, y - 4, 1, x + 8, y + 2, 2, YEL); line(x - 12, y - 1, x - 8, y - 7, YEL[2], 2); set(x + 8, y + 1, GLS[2]); }
    // the cockpit
    const K = ['#0c141c', '#1c2830', '#34444a', '#5c706c'], shell = (pts) => poly(pts, (x, y) => A.tone(K, .32 + (noise(x * .07, y * .09) - .5) * .3 + (x - 64) / 500, x, y, .5)); shell([[0, 0], [128, 0], [128, 5], [70, 3], [60, 3], [0, 6]]); shell([[60, 0], [68, 0], [71, 62], [64, 62]]); line(68, 3, 71, 60, '#8ca49c'); shell([[0, 0], [5, 0], [0, 40]]); shell([[122, 0], [128, 0], [128, 80], [114, 80]]); line(122, 4, 115, 66, '#8ca49c');
    for (let x = 0; x < 128; x++) { const t = 61 - Math.sin(x / 128 * 3.1) * 5; for (let y = Math.round(t); y < 80; y++) set(x, y, y - t < 1.2 ? '#a8b49c' : A.tone(K, .5 - (y - t) * .02 + (noise(x * .1, y * .2) - .5) * .2, x, y, .5)); } for (const [x, y, c, a] of [[14, 70, '#e8f0d0', .8], [28, 68, '#e8f0d0', 2.4], [42, 67, '#8cf0c0', 4.2]]) { disc(x, y, 5.6, '#5c706c'); disc(x, y, 4.7, '#0a1018'); for (let q = 0; q < 6.28; q += .7) set(x + Math.cos(q) * 4, y + Math.sin(q) * 4, c); line(x, y, x + Math.cos(a) * 3.4, y - Math.sin(a) * 3.4, '#ffb040'); } rect(52, 63, 17, 12, '#0a1018'); for (let y = 0; y < 10; y++) for (let x = 0; x < 15; x++) set(53 + x, 64 + y, noise(x * .3, y * .4) > .6 ? '#2c8cb0' : '#1c6450'); disc(59, 68, 1, '#ff7a24'); disc(64, 71, 1, '#ffe060'); 
    // the officer, seen from behind, with a headset and a map
    limb(98, 92, 15, 98, 73, 11, CL.blue, .02, .12); limb(98, 62, 4, 98, 58, 4, A.SK[1]); limb(97.5, 52, 7.6, 98.5, 50, 7.6, CL.brown, -.02, .15); limb(91, 55, 2.6, 91, 57, 2.6, CL.red); for (let a = 3.3; a < 6.2; a += .06) { set(98 + Math.cos(a) * 8.6, 51 + Math.sin(a) * 9, '#d8e0d0'); set(98 + Math.cos(a) * 7.8, 51 + Math.sin(a) * 8.2, '#5c706c'); } line(90, 59, 86, 62, '#d8e0d0'); set(85, 62, '#101820'); limb(89, 78, 4, 78, 73, 3, CL.blue, .1); limb(77, 72, 2.4, 73, 66, 1.6, A.SK[1], .1); line(73, 65, 71, 61, A.SK[1][2], 2); 
    A.finish({ vig: .4 });
  };
  S.scoop2 = () => {   // the second scoop: skimming a lake at sunset, ten seconds to fill the tanks
    back(DUSK, { h: 40, sun: [26, 28, 9], halo: 70, light: [-.6, -.7], clouds: [[54, 28, 90, 22, 5]], streaks: [[5, 6, 18, 9]], mts: [[20, 11, .026], [12, 4, .04, .25]], rows: [[41, 4, 9, .3, 3]] });
    A.water(42, 80, { sun: 26, glints: 150, k: .12 }); scooper(72, 38, 1, { bank: 9 });
    const r = rand(5); for (let i = 0; i < 90; i++) { const q = 1 - i / 90, X = 70 - q * 72, h = 3 + Math.sin(Math.min(1, q * 1.5) * 1.57) * 12 * (1 - q * .4); ball(X, 51 + q * 6 - h * r() * .7, 1.5 + q * 2.6 * (.5 + r() * .8), ['#a878a8', '#e0a8b4', '#ffe0d4', '#ffffff'], 0, .4); } for (let i = 0; i < 420; i++) { const q = Math.pow(r(), .8), X = 74 - q * 74, h = 6 + Math.sin(Math.min(1, q * 1.6) * 1.57) * 17 * (1 - q * .45), v = r(), Y = 52 + q * 7 - h * v; set(X + r() * 3, Y, ['#ffffff', '#ffe8dc', '#f0b8b8', '#b888b0'][Math.min(3, Math.floor(v * 2 + r() * 1.6))]); if (r() < .3) set(X + 1, Y, '#ffffff'); } for (let i = 0; i < 120; i++) { const q = r(); set(74 + q * 14, 50 - Math.sin(q * 3.1) * 5 * r() + q * 3, r() < .5 ? '#ffffff' : '#f0b8b8'); } for (let i = 0; i < 90; i++) { const X = i * .8, w = 1 + (74 - X) * .05; rect(X, 58 + w + noise(i, 2), 3, 1, '#ffe8dc', .8); rect(X, 53, 2, 1, '#c890b0', .7); }
    A.rock(100, 81, 26, 11, 4, DUSK.rock); A.rock(120, 82, 14, 16, 6, DUSK.rock); A.nearSpruce(121, 74, 34, 5); A.nearGrass(2, 5, 12); A.finish();
  };
  S.shuttle = () => {   // the shuttle: one plane fills up on the lake while the other is already on its way to the fire
    back(DAWN, { h: 42, sun: [64, 32, 7], halo: 60, light: [0, -.95], clouds: [[-20, 26, 64, 18, 4]], mts: [[24, 5, .024, 0, .2], [12, 8, .04, .2]], mid: () => A.smoke(116, 42, 100, -4, 3, 11, 5, { n: 44, warm: .8 }), rows: [[43, 4, 9, .4, 3]] }); A.fire(108, 126, 44, 9, 3); glow(116, 40, 24, 16, '#ff7a24', .6);
    A.water(45, 80, { sun: 64, glints: 130, k: .1 }); A.light(.3, -.9); scooper(82, 16, 1, { bank: 9 }); scooper(48, 52, 1, { bank: 8 });
    const r = rand(7); for (let i = 0; i < 60; i++) { const q = 1 - i / 60, X = 46 - q * 50, h = 2 + Math.sin(Math.min(1, q * 1.5) * 1.57) * 9; ball(X, 66 + q * 4 - h * r() * .6, 1.2 + q * 2 * (.5 + r() * .8), ['#7c90a8', '#d0b8b4', '#fff0dc', '#ffffff'], 0, .4); } for (let i = 0; i < 300; i++) { const q = Math.pow(r(), .8), X = 52 - q * 52, h = 2 + Math.sin(Math.min(1, q * 1.7) * 1.57) * 11 * (1 - q * .4), v = r(); set(X + r() * 3, 66 + q * 4 - h * v * v, ['#ffffff', '#fff0d8', '#f0c8b8', '#98a0b4'][Math.min(3, Math.floor(v * 2 + r() * 1.6))]); } for (let i = 0; i < 60; i++) rect(i * .9, 69 + noise(i, 1) * 2 + (60 - i) * .04, 3, 1, '#fff4e0', .8);
    A.nearSpruce(4, 84, 40, 3); A.nearSpruce(122, 86, 44, 6); A.nearSpruce(110, 86, 24, 8); A.rock(84, 82, 18, 8, 3); A.nearGrass(3, 5, 12); A.finish();
  };
  S.fuelmap = () => {   // a fuel survey: counting dead wood and crowded young spruce along a tape
    back(MIST, { h: 40, sun: [34, 8, 5], clouds: [], rows: [[40, 16, 28, .75, 3], [46, 22, 38, .5, 5], [52, 26, 44, .25, 8, { gap: .3 }]] }); A.ground(50, { seed: 5, grass: 130, pal: ['#12302c', '#34503a', '#747c3c', '#ccb858'] });
    A.spruce(112, 66, 58, MIST.tree, 4); A.spruce(98, 60, 44, MIST.tree, 7); A.log(74, 66, 112, 72, 3); A.log(92, 76, 122, 66, 2.4); line(100, 64, 104, 56, '#7c5038', 2); A.log(8, 60, 34, 64, 2.2); for (const [x, y] of [[88, 74], [80, 78], [96, 70]]) line(x, y, x + 9, y - 3, '#a87850');
    for (let i = 0; i <= 80; i++) { const q = i / 80, X = 12 + q * 100, Y = 73 - q * 9 + Math.sin(q * 3.1) * 2; set(X, Y, i % 8 < 4 ? '#ffe060' : '#e87028'); set(X, Y + 1, '#5c4c30', .5); } for (const [x, y] of [[12, 73], [112, 65]]) { line(x, y - 8, x, y + 2, '#e8e0c8'); rect(x + 1, y - 8, 5, 3, '#f06a28'); }
    fig(50, 68, 34, { shirt: 'orange', pants: 'brown', hat: 'white', pack: 'teal', hands: [[5.4, -12.6], [4, -12]], nod: .7, sil: .22, tool: h => rect(h[0][0], h[0][1] - 2, 4, 3, '#f8f0d0') }); fig(76, 70, 29, { pose: 'kneel', shirt: 'red', pants: 'jean', hat: 'orange', sil: .22 }); fig(26, 60, 22, { dir: -1, shirt: 'yellow', pants: 'brown', hat: 'red', hands: [[4, -20], [-3, -11]], sil: .35 });
    
    A.beams([[0, 8], [18, 12], [40, 7], [58, 12]], MIST.beam, .42); A.trunk(4, 10, 3); A.nearSpruce(124, 90, 50, 5); A.bough(8, 2, 36, 1, 4, 9); A.nearGrass(4, 6, 10); A.finish();
  };
  S.drone = () => {   // an ignition drone drops small spheres: a neat pattern of low fires
    back(DAY, { h: 48, sun: [18, 12, 5], clouds: [[60, 36, 84, 28, 6], [-10, 40, 40, 12, 3]], mts: [[16, 4, .028, 0, .15]], rows: [[48, 6, 12, .5, 3], [54, 9, 15, .22, 6]] }); A.ground(55, { seed: 4, grass: 110, lift: .05 });
    for (const [x, y, h] of [[84, 60, 6], [98, 66, 8], [66, 65, 7], [112, 60, 5], [80, 74, 11], [48, 72, 9]]) { for (let b = -3; b <= 2; b++) for (let a = -7; a <= 7; a++) if (a * a / 49 + b * b / 8 < 1) set(x + a, y + b, A.tone(ASH, .4 + noise(a * .5 + x, b) * .4, x + a, y + b)); A.smoke(x, y - 4, x + 12, y - 28, 1, 4, x, { n: 12, a: .55, cols: ['#8ca0a0', '#b4c0b4', '#d8dcc4', '#fff8dc'] }); A.fire(x - 5, x + 5, y, h, x); glow(x, y - 2, 13, 8, '#ff8a2a', .6); }
    const cx = 62, cy = 20; for (const [a, b, s] of [[-24, -5, .8], [24, -5, .8], [-15, -8, .6], [15, -8, .6]]) { line(cx + a * .3, cy - 1, cx + a, cy + b + 2, DRK[2], 2); rect(cx + a - 1, cy + b, 3, 3, DRK[1]); for (let i = -9 * s * 1.3; i <= 9 * s * 1.3; i++) set(cx + a + i, cy + b - 1, Math.abs(i) < 2 ? '#24343c' : '#e8f4e0', Math.abs(i) < 2 ? 1 : .75); } 
    hull(cx, cy, [[-11, -2, 3], [-7, -5, 5], [7, -5, 5], [11, -2, 3]], ['#1c2830', '#3c4c54', '#7c9094', '#dce8dc'], (a, v) => v > .42 && v < .6 ? CL.orange.slice(1) : null); set(cx - 9, cy + 1, '#ff5040'); set(cx + 9, cy + 1, '#60ff90'); limb(cx - 2, cy + 7, 3, cx + 3, cy + 7, 3, CL.orange); rect(cx - 1, cy + 10, 3, 2, DRK[1]); line(cx - 8, cy + 4, cx - 11, cy + 13, DRK[2]); line(cx + 8, cy + 4, cx + 11, cy + 13, DRK[2]); line(cx - 14, cy + 13, cx - 8, cy + 13, DRK[1]); line(cx + 8, cy + 13, cx + 14, cy + 13, DRK[1]);
    for (const [x, y] of [[62, 36], [63, 44], [65, 53]]) { disc(x, y, 1.3, '#ffffff'); set(x + 1, y + 1, '#c87850'); set(x, y - 4, '#ffffff', .5); set(x, y - 3, '#ffffff', .5); }
    fig(22, 71, 31, { hat: 'white', pack: 'blue', hands: [[4.6, -13], [4, -12.4]], tool: h => rect(h[0][0], h[0][1] - 1, 3, 2, DRK[1]), sil: .26 }); fig(33, 68, 26, { hat: 'red', hands: [[4, -18], [-2.8, -10.6]], sil: .3 });
    A.bough(127, -2, 34, -1, 6, 9); A.nearSpruce(124, 90, 36, 5); A.nearGrass(4, 6, 10); A.finish();
  };
  S.mosaic = () => {   // the patchwork from above: old spruce, young aspen, fresh burn, meadow and water side by side
    back(AUT, { h: 26, sun: [22, 9, 4], halo: 56, clouds: [[56, 22, 84, 18, 5]], mts: [[13, 5, .028, 0, .2]] });
    const T = (x, y) => { const k = 30 / (y - 14), u = (x - 64) * k * .042, v = k * 3.6; let best = 9, id = 0, sec = 9; for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) { const a = i + .15 + noise(i * 3.7 + 20, j * 5.3 + 20) * .8, b = j + .15 + noise(i * 7.1 + 9, j * 2.9 + 31) * .8, d = Math.hypot(u - a + (noise(x * .1, y * .15) - .5) * .25, v - b); if (d < best) { sec = best; best = d; id = Math.floor(noise(i * 5.9 + 3, j * 8.3 + 7) * 97) % 5; } else if (d < sec) sec = d; } return [id, sec - best]; };
    const G = [['#0c3034', '#14483e', '#1c5c40'], ['#5c7c34', '#8ca444', '#c0c858'], ['#24202c', '#40343a', '#645048'], ['#7c5c2c', '#b88434', '#e8b84c'], ['#144038', '#2c6c40', '#4c8c44']]; for (let y = 25; y < 80; y++) for (let x = 0; x < 128; x++) { const [id] = T(x, y); set(x, y, mix(A.tone(G[id], .45 + (A.fbm(x * .15, y * .3) - .5) * 1.3, x, y), AUT.haze, A.clamp((36 - y) / 12) * .8)); }
    const riv = y => 70 + Math.sin(y * .13) * 16 * (y - 20) / 40; const r = rand(8); for (let y = 27; y < 82; y += .5 + (y - 25) * .028) { const s = (y - 20) / 60, hz = A.clamp((40 - y) / 16) * .7; for (let x = -4 + r() * 4; x < 132; x += (2 + 5.4 * s) * (.6 + r() * .9)) { const yy = y + r() * 2, [id, e] = T(Math.max(0, Math.min(127, x)), Math.min(79, yy)); if (Math.abs(x - riv(yy)) < 2 + s * 7 + 2 || e < .07) continue; const h = 3 + s * 17; if (id === 0) A.spruce(Math.round(x), Math.round(yy), Math.max(4, h * (.8 + r() * .4)), A.mixAll(AUT.tree, AUT.haze, hz), Math.floor(r() * 99), { flat: 1 }); else if (id === 3 && r() < .8) A.crown(x, yy - h * .42, h * .27, h * .32, A.mixAll(AUT.leaf, AUT.haze, hz), Math.floor(r() * 99), 6, .6); else if (id === 4 && r() < .7) A.spruce(Math.round(x), Math.round(yy), Math.max(3, h * .5), A.mixAll(DAY.tree, AUT.haze, hz), Math.floor(r() * 99), { flat: 1, w: .5 }); else if (id === 2 && r() < .45) A.snag(x, yy, h * .7, Math.floor(r() * 99)); else if (id === 1 && r() < .3) A.crown(x, yy - 1, h * .16, h * .13, DAY.leaf, Math.floor(r() * 99), 4, .7); } }
    for (let y = 27; y < 80; y++) { const w = .7 + Math.pow((y - 25) / 55, 1.5) * 8, c = riv(y); for (let i = -w; i <= w; i++) set(c + i, y, Math.abs(i) > w - 1 ? '#e8d090' : A.tone(['#1c5c74', '#3c8c9c', '#7cc0b8', '#d8ecc8'], .5 - i / w * .2 + (noise((c + i) * .12, y * .7) - .5) * .9, Math.round(c + i), y)); }
    { const x = 34, y = 16; line(x - 8, y - 3, x - 2, y, '#2c2428', 2); line(x - 2, y, x + 5, y - 3, '#2c2428', 2); limb(x - 3, y, 1.2, x + 1, y + 1, 1, CL.brown); set(x + 2, y + 1, '#ffffff'); }
    A.beams([[-6, 8], [16, 12], [40, 8]], AUT.beam, .28); A.bough(127, -3, 34, -1, 4, 9); A.nearSpruce(3, 92, 36, 5); A.finish();
  };
  S.heli = () => {   // helitack: a bucket on a long line, filled in the lake, emptied on a spot fire
    back(GOLD, { h: 46, sun: [22, 14, 5], clouds: [[54, 36, 84, 26, 9]], mts: [[22, 8, .026, 0, .2], [10, 3, .045, .2]], rows: [[46, 5, 10, .5, 3]] }); A.smoke(108, 48, 122, -8, 5, 13, 5, { n: 44, warm: .8 }); A.stand(54, 12, 20, .12, 5, { x0: 70 }); A.ground(54, { seed: 3, x0: 60, grass: 40 });
    A.water(50, 72, { bank: (x, y) => x < 76 + (y - 50) * -.6 + noise(y * .3, 4) * 6, sun: 24, glints: 80 }); A.ground(x => 70 - Math.max(0, x - 58) * .14, { seed: 8, grass: 90 }); for (let y = 50; y < 70; y++) set(76 + (y - 50) * -.6 + noise(y * .3, 4) * 6, y, '#f8dc90');
    A.fire(84, 118, 60, 19, 5); A.flameLight(102, 52, 40, 24, .6); A.spruce(113, 62, 22, ['#0c1014', '#1c1418', '#38201c', '#8c3c1c', '#ff9a2a'], 4, { flat: 1 }); heli(56, 17, 1); line(58, 24, 86, 34, '#24242c'); line(84, 34, 82, 37, '#24242c'); line(86, 34, 90, 37, '#24242c'); fall(87, 45, 98, 60, 6, 24, WATER, 5, 1.4); bucket(86, 36, 1); A.mist(54, 64, '#fff4e0', .35, 5);
    A.nearSpruce(5, 88, 50, 3); A.nearSpruce(18, 88, 30, 8); A.rock(98, 82, 22, 10, 5); A.nearGrass(4, 7, 12); A.finish();
  };
  S.night = () => {   // the night shift: headlamps along a glowing edge under the stars
    back(NIGHT, { h: 46, sun: [24, 14, 7], moon: 1, halo: 40, light: [-.5, -.8], mts: [[20, 6, .026]], rows: [[46, 7, 12, .35, 3], [52, 12, 22, .1, 5]] }); A.smoke(112, 48, 86, -4, 6, 15, 5, { n: 44, warm: .8 });
    A.ground(53, { seed: 4, grass: 70 }); A.fire(78, 134, x => 56 + Math.max(0, 96 - x) * .5, x => 5 + (x - 78) * .3, 6, { even: 1 }); A.flameLight(110, 54, 60, 34, .75); A.spruce(118, 62, 30, ['#080a14', '#140e16', '#2c1818', '#80301c', '#ff8a2a'], 4, { flat: 1 }); for (let i = 0; i < 70; i++) { const X = 60 + noise(i, 3) * 66, Y = 62 + noise(i, 8) * 14; set(X, Y, i % 3 ? '#c83c1c' : '#ffa030'); }
    const lampy = (x, y, h, o, a, n) => { const f = fig(x, y, h, { lamp: 1, ...o }), lx = f.hd[0] + 2, ly = f.hd[1]; for (let i = 2; i < n; i++) for (let k = -i * .3; k <= i * .3; k++) set(lx + i * Math.cos(a) - k * Math.sin(a), ly + i * Math.sin(a) + k * Math.cos(a), '#fff0b0', (1 - i / n) * .34); glow(lx, ly, 5, 5, '#fff0b0', .8); set(lx, ly, '#ffffff'); }; A.light(.7, -.5); lampy(14, 69, 29, { pose: 'walk', hat: 'white', pack: 'orange', tool: shovel(5), sil: .5, rim: '#d88848' }, .35, 26); lampy(40, 71, 32, { pose: 'dig', hat: 'yellow', pack: 'blue', tool: pulaski(6), sil: .5, rim: '#f09848' }, .7, 24); lampy(62, 67, 29, { pose: 'dig', hat: 'red', tool: shovel(6), sil: .5, rim: '#ffa850' }, .75, 20); fig(92, 58, 24, { back: 1, pose: 'away', hat: 'yellow', sil: .8, rim: '#ff9a40', tool: shovel(5) });
    A.embers(44, 50, 128, 6, 54, 3); A.nearGrass(4, 6, 12); A.trunk(127, 6, 3); A.finish();
  };
  S.burnboss = () => {   // the burn boss: one small figure on a rise, under tall pines, watching the line creep the way it was planned
    back(GOLD, { h: 46, sun: [92, 24, 8], halo: 84, light: [.65, -.65], clouds: [[-16, 34, 60, 18, 4]], mts: [[14, 4, .03]], rows: [[46, 12, 20, .62, 3], [51, 18, 32, .4, 6]] }); A.ground(52, { seed: 4, grass: 70 });
    for (const [x, y, h] of [[52, 58, 50], [72, 57, 47], [90, 58, 54], [118, 60, 60]]) A.pine(x, y, h, x); A.smoke(80, 58, 48, 6, 4, 15, 7, { n: 30, a: .5, cols: ['#a89c84', '#ccb890', '#f0d8a0', '#fff4c8'] });
    for (let y = 58; y < 80; y++) for (let x = 40; x < 128; x++) if (y > 66 - (x - 40) * .07 + noise(x * .1, 3) * 3) set(x, y, A.tone(ASH, .42 + (noise(x * .16, y * .3) - .5) * .8, x, y)); A.fire(44, 132, x => 67 - (x - 40) * .07 + noise(x * .1, 3) * 3, 8, 5, { even: 1 }); A.flameLight(90, 62, 60, 18, .5); fig(101, 61, 22, { dir: -1, pose: 'walk', hat: 'red', tool: torch, hands: [[4.4, -11.4], [-3, -11]], sil: .45, rim: '#ffc070' }); fig(116, 59, 17, { dir: -1, hat: 'yellow', pack: 'blue', tool: shovel(5), sil: .5 });
    const g = x => 60 + Math.pow(Math.abs(x - 26) / 14, 1.7) * 2.6; A.ground(g, { seed: 8, grass: 0, x1: 70, lift: -.1, dark: .5 }); A.tufts(x => x > 66 ? 99 : g(x), 80, 60, 8, GOLD.ground, 0, 64); A.pine(9, 74, 86, 5); A.rock(40, 65, 9, 5, 4);
    fig(29, 62, 33, { hat: 'white', shirt: 'yellow', pack: 'orange', hands: [[4.8, -13], [3, -11.6]], sil: .3, rim: '#ffd880', cast: [-.9, .2], tool: h => { rect(h[0][0] - 1, h[0][1] - 2, 4, 5, '#8c5c3c'); rect(h[0][0], h[0][1] - 2, 3, 4, '#fff4d0'); } });
    A.beams([[66, 8], [88, 12], [112, 8]], GOLD.beam, .26, -.6); A.nearGrass(4, 6, 12); A.finish();
  };
  S.monitor = () => {   // a managed wildfire: far across the lake it does its work, and someone keeps watch
    back(DUSK, { h: 38, sun: [28, 26, 7], halo: 70, light: [-.65, -.65], streaks: [[6, 6, 22, 3]], mts: [[22, 9, .024, 0, .25], [11, 4, .04, .2]], mid: () => A.smoke(92, 36, 116, -6, 3, 11, 8, { n: 46, warm: .7 }), rows: [[39, 5, 10, .3, 3]] }); A.fire(76, 110, 40, 9, 5, { gap: 2.6 }); for (const [x, h] of [[79, 7], [84, 9], [90, 6], [97, 9], [103, 7]]) A.spruce(x, 41, h, ['#0c0c20', '#1c1428', '#34202c', '#6c3430', '#e0703c'], x, { flat: 1 }); glow(92, 36, 34, 14, '#ff7a24', .4); A.water(41, 80, { sun: 28, glints: 110, k: .12 }); { const r = rand(4); for (let i = 0; i < 50; i++) rect(78 + r() * 30, 42 + r() * 14, 1 + r() * 3, 1, r() < .5 ? '#ff9a3c' : '#e8602c', .8); }
    const g = x => 60 + Math.pow(Math.abs(x - 30) / 12, 1.5) * 1.1; for (let x = 0; x < 128; x++) for (let y = Math.round(g(x)); y < 80; y++) { const d = y - g(x); set(x, y, d < 1.3 ? '#ffb890' : A.tone(DUSK.rock, .5 - d * .012 + (noise(x * .12 + y * .06, y * .17) - .5) * .9 - (x - 30) / 260, x, y, .6)); } A.tufts(g, 80, 70, 4, ['#0c1a30', '#1c3440', '#5c5c50', '#d8a070']);
    fig(45, 62, 32, { shirt: 'ranger', pants: 'brown', hat: 'khaki', brim: 1, pack: 'red', hands: [[4.4, -19.6], [3.4, -18.6]], sil: .5, rim: '#ffb890', tool: h => rect(h[0][0], h[0][1] - 1, 3, 2, DRK[1]) });
    line(60, 71, 63, 59, '#8c5c40'); line(66, 72, 63, 59, '#4c3438'); line(63, 73, 63, 59, '#c88c60'); rect(60, 56, 7, 3, DRK[2]); rect(60, 56, 7, 1, DRK[3]); set(67, 57, '#8ce0f0');
    A.nearSpruce(8, 88, 66, 4); A.nearSpruce(122, 90, 46, 7); A.nearSpruce(108, 90, 28, 9); A.nearGrass(3, 5, 10); A.finish();
  };
  S.coord = () => {   // coordinated attack: water from above and a crew on the edge, the same fire at the same moment
    back(SMOKE, { h: 44, light: [-.6, -.75], sun: [14, 12, 4], mts: [[16, 6, .028]], rows: [[44, 7, 13, .5, 3]] }); A.smoke(76, 44, 118, -10, 8, 20, 6, { n: 66, warm: .9 }); A.stand(52, 14, 24, .14, 5); A.fire(52, 116, 56, 26, 7); A.flameLight(84, 46, 62, 40, .65); for (const [x, h] of [[62, 24], [94, 28], [108, 22]]) A.spruce(x, 58, h, ['#0a0a10', '#140e14', '#2a1618', '#7a2c1a', '#ff8a2a'], x, { flat: 1 });
    A.ground(56, { seed: 5, grass: 60 }); path(60, 80, 76, 66, 40, 60, SOIL, 4, 2); fall(63, 23, 86, 56, 6, 34, WATER, 4, 1.4); A.mist(48, 62, '#fff0e0', .45, 4); scooper(62, 17, 1);
    fig(17, 66, 32, { pose: 'dig', hat: 'red', pack: 'blue', tool: pulaski(6), sil: .4, rim: '#ffb468' }); fig(36, 62, 28, { pose: 'swing', hat: 'yellow', tool: pulaski(6), sil: .45, rim: '#ffb468' }); fig(46, 66, 29, { pose: 'dig', hat: 'white', pack: 'orange', tool: shovel(6), sil: .4, rim: '#ffb468' }); fig(114, 68, 29, { dir: -1, hat: 'white', pack: 'green', hands: [[7, -19.6], [-3, -11]], sil: .5, rim: '#ffb468' });
    
    for (const [a, b] of [[27, 64], [30, 61], [53, 64], [50, 62]]) set(a, b, SOIL[3]); A.embers(40, 40, 128, 2, 50, 4); A.nearGrass(4, 6, 12); A.finish();
  };
  S.sat = () => {   // a satellite over the night side: two hot spots glow in the dark forest
    A.begin(NIGHT, -.6, -.7); for (let y = 0; y < 80; y++) for (let x = 0; x < 128; x++) { const v = A.fbm(x * .03 + y * .02 + 4, y * .04 - x * .015); set(x, y, A.tone(['#040616', '#0a0f28', '#141c44', '#2c2c60', '#4c3c74'], v * 1.2 - .22, x, y)); } { const r = rand(6); for (let i = 0; i < 150; i++) { const q = r(); set(r() * 128, r() * 60, q < .1 ? '#ffffff' : q < .5 ? '#8c9cd0' : '#44548c'); } }
    const ex = 58, ey = 176, R = 128; for (let y = 40; y < 80; y++) for (let x = 0; x < 128; x++) { const d = R - Math.hypot(x - ex, y - ey); if (d < -9) continue; if (d < 0) { const q = Math.pow(1 + d / 9, 2) * .8; set(x, y, x < 60 ? '#8cf0e8' : '#5cb8e8', Math.floor(q * 8 + bay(x, y)) / 8); continue; } const k = 1 + d * .05, lat = Math.sqrt(d) * 2.4, u = (x - ex) / (4 + d * .1), v = A.fbm(u * .55 + 7, lat * .28 + 2), w = noise(u * .5 + 3, lat * .5 + 8), cl = A.fbm(u * .3 + 30, lat * .5); let c = w < .3 ? A.tone(['#0c2c5c', '#1c5488', '#3c88ac'], .6 - d / 60 + (v - .5), x, y) : A.tone(['#0a2830', '#14483e', '#24683c', '#5c9844'], v * 1.1 + .06 - (x - 20) / 260, x, y); if (cl > .6) c = mix(c, '#e8f4f0', cl > .68 ? .75 : .4); if (d < 2) c = '#d8fff0'; set(x, y, mix(c, '#04081c', A.clamp((x - 50) / 110))); }
    for (const [x, y, s] of [[76, 64, 2.4], [96, 71, 1.8]]) { glow(x, y, 15, 10, '#ff5a1c', 1); disc(x, y, s, '#ff7a1a'); disc(x, y, s - 1, '#ffe890'); set(x, y, '#ffffff'); for (let i = 0; i < 12; i++) set(x + 3 + i * 1.5, y - 2 - i * .6 + noise(i, x), '#a89c98', .6 - i * .04); }
    for (let i = 0; i < 40; i++) { const q = i / 40; for (let k = -q * 17; k <= q * 17; k++) { const e = Math.abs(k) > q * 17 - 1.2; if (e || (i % 5 === 0)) set(62 + q * 22 + k, 31 + q * 36, '#7cf0e0', e ? .55 : .3); } }
    { const T = (a, b) => [58 + a * .95 + b * .3, 22 + b * .95 - a * .28], quad = (a0, b0, a1, b1, c) => poly([T(a0, b0), T(a1, b0), T(a1, b1), T(a0, b1)], c), pan = (a0, a1) => { quad(a0 - .6, -7.6, a1 + .6, 7.6, '#c8d4d0'); quad(a0, -7, a1, 7, (x, y) => { const dx = x - 58, dy = y - 22, a = dx * .97 - dy * .29, b = dx * .27 + dy * .97; return Math.abs(b) < .6 || Math.abs(((a - a0) % 7 + 7) % 7) < .9 ? '#0c1c44' : A.tone(['#14347c', '#2458b0', '#4c90dc', '#b0e0f8'], .62 - (a - a0) * .012 - b * .035 + (noise(a * .4, b * .4) - .5) * .3, x, y); }); }; pan(-46, -13); pan(13, 46); line(...T(-14, 0), ...T(14, 0), '#a8b4b4', 2); quad(-8, -9, 8, 9, (x, y, u, v) => A.tone(['#7c4c1c', '#c88c2c', '#f0c850', '#fff4b0'], .85 - u * .5 - v * .22 + (noise(x * .6, y * .6) - .5) * .4, x, y)); quad(4, -9, 8, 9, (x, y) => (x + y) % 3 ? '#9c6420' : '#c88c2c'); quad(-6, -6, 2, -1, '#24343c'); quad(-5, -5, 1, -3, '#5c8c9c'); limb(...T(0, 10), 3.4, ...T(1, 12), 2.8, ['#24343c', '#5c7078', '#a8b8b4', '#f0f8ec']); disc(...T(1, 13), 1.6, '#0c1c2c'); line(...T(-3, -9), ...T(-5, -17), '#d8e4dc'); ball(...T(-5, -17), 1.8, WHI); }
    A.finish({ vig: .3 });
  };
  S.workday = () => {   // a community workday in autumn: raking, pruning and hauling around the houses
    back(AUT, { h: 42, sun: [20, 14, 5], clouds: [[46, 32, 80, 22, 7]], mts: [[16, 5, .028, 0, .15]], rows: [[42, 7, 12, .5, 3, { leafy: .3 }], [48, 10, 18, .25, 6, { leafy: .4 }]] }); A.ground(50, { seed: 5, grass: 80, lift: .12 }); house(62, 62, 32, { roof: ['#1c3c44', '#34646c', '#5c989c', '#b0e0cc'], metal: 1, lamp: .5 }); A.aspen(116, 66, 60, AUT.leaf, 4); A.aspen(10, 66, 62, AUT.leaf, 7); A.aspen(50, 58, 40, AUT.leaf, 3);
    A.flowers(56, 80, 90, 6, ['#f08a2c', '#fcbc3c', '#c84a2a']); { const r = rand(4); for (let i = 0; i < 560; i++) { const a = r() * 3.14, q = Math.sqrt(r()); set(46 + Math.cos(a) * q * 12, 75 - Math.sin(a) * q * 9, AUT.leaf[Math.min(4, Math.max(0, Math.floor(1.2 + Math.sin(a) * q * 2.6 - Math.cos(a) * q * 1 + r() * 1.2)))]); } }
    fig(26, 69, 31, { pose: 'dig', shirt: 'red', pants: 'jean', hat: 0, hair: 'orange', long: 1, tool: rake(7), sil: .2 }); fig(65, 71, 32, { dir: -1, pose: 'dig', shirt: 'teal', pants: 'brown', hat: 'khaki', brim: 1, tool: rake(7), sil: .25 }); fig(82, 68, 28, { pose: 'walk', shirt: 'yellow', pants: 'jean', hat: 0, sil: .22, tool: h => { line(h[0][0] - 3, h[0][1], h[0][0] + 5, h[0][1] - 2, '#5c3828'); rect(h[0][0] + 4, h[0][1] - 4, 4, 3, '#24503a'); } }); fig(120, 73, 31, { dir: -1, pose: 'walk', shirt: 'blue', pants: 'khaki', hat: 0, hair: 'grey', hands: [[4, -13], [3, -12]], sil: .3 });
    { hull(104, 73, [[-11, -9, 0], [-8, -9, 2], [6, -9, 2], [10, -9, -4]], CL.green, null, -1); disc(97, 75, 3, DRK[0]); disc(97, 75, 1, STL[2]); line(110, 66, 118, 64, A.WOOD[1], 2); line(111, 74, 112, 78, DRK[2]); for (let i = 0; i < 9; i++) line(94 + i * 2, 65, 91 + i * 2.6 + noise(i, 3) * 4, 56 + noise(i, 7) * 6, i % 2 ? '#7c4c30' : '#4c7c3c'); } 
    A.beams([[-6, 10], [16, 7], [34, 13]], AUT.beam, .3); { const r = rand(12); for (let i = 0; i < 26; i++) { const X = r() * 128, Y = r() * 60; rect(X, Y, 2, 1, AUT.leaf[2 + Math.floor(r() * 3)]); } } A.nearGrass(3, 6, 9); A.finish();
  };
  S.foam = () => {   // foam in the water: a white blanket that clings to the crowns
    back(DAY, { h: 46, sun: [18, 12, 5], clouds: [[70, 40, 80, 26, 8]], mts: [[22, 12, .026, 0, .2]], rows: [[46, 5, 10, .5, 3], [53, 9, 16, .25, 5]] }); A.ground(56, { seed: 3, grass: 0 }); A.stand(64, 14, 24, .08, 11); fall(68, 23, 58, 60, 9, 70, FOAM, 5, 1.7); A.stand(84, 24, 40, 0, 17, { gap: .3 });
    { const r = rand(5); for (let i = 0; i < 150; i++) { const x = 58 + (r() + r() - 1) * 56, y = 46 + r() * 34, e = 1 - Math.abs(x - 58) / 60, w = (2 + r() * 5) * e + 1; if (r() > e * 1.3) continue; for (let k = -w; k <= w; k++) { const h = (1 - Math.pow(k / w, 2)) * (1 + w * .3), X = x + k, Y = y + Math.abs(k) * .45; for (let q = -h; q <= 1; q++) set(X, Y + q, q > 0 ? '#5c98a8' : q > -1 ? '#a8d0d8' : q < 1 - h ? '#ffffff' : '#e0f4ec'); if (r() < .2) line(X, Y, X, Y + 2 + r() * 3, '#c4e4e0'); } } }
    scooper(66, 17, 1); A.beams([[-8, 10], [16, 8]], DAY.beam, .28); A.nearSpruce(122, 92, 58, 4); A.nearSpruce(2, 90, 44, 6); A.finish();
  };
  const WINTER = look({ sky: ['#080f30', '#101c4c', '#1c3468', '#34548a', '#7c84b4'], cloud: ['#28386a', '#3c5084', '#6478a8', '#a8b0d4'], far: ['#2c4478', '#48639a', '#90a8d4', '#e8ecff'], haze: '#6c80b8', tree: ['#060c26', '#0f1c40', '#203a62', '#8ca8d4', '#f0f6ff'], ground: ['#30488c', '#6c88c4', '#b8ccf0', '#f4f8ff'], rock: ['#131f48', '#24386c', '#4a649c', '#c4d4f4'], water: '#1c3470', glint: '#e0ecff', sun: ['#f6f8ff', '#a0b0e0'], front: '#040820', rim: '#8ca4dc', shade: '#08103c', gold: '#fff0d0', smoke: ['#3c4c80', '#5c70a4', '#8ca0cc', '#c8d4f0'], stars: 1 });
  S.radio = () => {   // the radio network: a repeater mast on a snowy ridge links the crews, even in the longest night
    back(WINTER, { h: 54, mts: [[26, 5, .024, 0, .5], [14, 9, .04, .2, .3]] }); for (const [q, c, ph, k] of [[22, '#38f0a0', 0, 1], [30, '#30c8c0', 2.2, .7], [15, '#8a6cff', 4.1, .7]]) for (let x = 0; x < 128; x++) { const y = q + 7 * Math.sin(x * .045 + ph) + 3 * Math.sin(x * .12 + ph), ray = noise(x * .28 + ph * 9, 2), h = 8 + 20 * ray; for (let j = 0; j < h; j++) { const X = x, Y = y - j; if (Y < 0) break; const o = A.get(X, Y), cc = A.c3(c), a = Math.floor(k * (.25 + .6 * ray) * Math.pow(1 - j / h, 1.3) * 7 + bay(x, Math.round(Y))) / 7; set(X, Y, o.map((v, i) => v + (255 - v) * cc[i] / 255 * a)); } } 
    A.range(54, 26, A.mixAll(WINTER.far, WINTER.tree[1], .1), 5, .024, .5); A.stand(56, 6, 11, .3, 3); A.stand(63, 10, 18, .1, 5);
    const g = x => 60 + Math.pow(Math.abs(x - 84) / 15, 1.5) * 1.7; A.ground(g, { seed: 4, grass: 0, lift: .12, dark: .35 }); for (const [x, y, h] of [[108, 68, 24], [120, 74, 32], [58, 68, 20], [46, 72, 26]]) A.spruce(x, y, h, WINTER.tree, x);
    { const x = 84, by = 61; line(x, 10, x - 26, 66, '#7c90b8', 1, .6); line(x, 24, x + 24, 66, '#7c90b8', 1, .6); for (let y = 6; y < by; y++) { const w = 1.6 + (y - 6) * .055; set(x - w, y, '#ffd0b0'); set(x + w, y, '#5c6c98'); if ((y - 6) % 6 === 0) line(x - w, y, x + w, y, '#a8b4d0'); const q = ((y - 6) % 6) / 6; set(x - w + q * 2 * w, y, '#d87048'); set(x + w - q * 2 * w, y, '#8c5060'); } rect(x, 0, 1, 7, '#e8f0ff'); disc(x, 5, 1.4, '#ff4030'); glow(x, 5, 16, 12, '#ff5040', .8); ball(x - 6, 20, 3.4, WHI); disc(x - 7, 20, 1.4, '#8ca4bc'); ball(x + 6, 27, 3, WHI, -.1); disc(x + 7, 27, 1.2, '#6c84a4'); rect(x - 3, 13, 7, 1, STL[3]); rect(x - 4, 11, 1, 5, STL[3]); rect(x + 4, 11, 1, 5, STL[2]);
      for (const R of [11, 17, 23]) for (let a = 0; a < 6.28; a += .03) if (Math.abs(Math.cos(a)) > .8) set(x + Math.cos(a) * R * 1.1, 7 + Math.sin(a) * R, '#8cf0ff', .95 - R * .025);
      rect(x + 8, 52, 17, 10, '#4c5c84'); rect(x + 8, 52, 9, 10, '#7c8cac'); rect(x + 10, 55, 4, 7, '#2c3860'); rect(x + 18, 55, 4, 3, '#ffd070'); poly([[x + 6, 52], [x + 27, 52], [x + 24, 48], [x + 9, 48]], '#f4f8ff'); rect(x + 7, 52, 20, 1, '#a8bce0'); glow(x + 20, 57, 11, 9, '#ffc060', .7); }
    fig(62, 65, 33, { shirt: 'orange', pants: 'jean', hat: 'red', pack: 'brown', hands: [[3.6, -18.4], [-2.8, -11]], sil: .3, rim: '#8cd8e0', tool: h => { rect(h[0][0], h[0][1] - 2, 2, 3, DRK[1]); line(h[0][0] + 1, h[0][1] - 3, h[0][0] + 1, h[0][1] - 7, DRK[3]); } });
    for (const R of [5, 8]) for (let a = -1.2; a < .6; a += .12) set(67 + Math.cos(a) * R, 41 + Math.sin(a) * R, '#8cf0ff', .9);
    { const r = rand(3); for (let i = 0; i < 70; i++) set(r() * 128, r() * 80, '#ffffff', .5 + r() * .5); } A.nearSpruce(3, 92, 60, 4); A.bough(0, -2, 30, 1, 6, 8); A.nearGrass(1, 6, 7); A.finish();
  };
  // ---------- one painting, made once ----------
  const ALIAS = { plane: 'bomber', shovel: 'crew', drop: 'retard', drop2: 'sprink', flame: 'rx', stripes: 'brk', leaf: 'aspen', wave: 'peat', people: 'edu', house: 'smart', shield: 'evac', eye: 'look', cards: 'aid', bolt: 'brief' };   // the old shared pictures
  const KEEP = new Set(['airboss', 'shuttle', 'peat', 'monitor', 'look', 'beaver']);   // painted with finer dithering; everything else in larger clusters of fewer colours
  const pick = g => S[g] ? g : S[ALIAS[g]] ? ALIAS[g] : 'patrol';
  // every card has its own picture now: point each card at the one with its name
  if (typeof CARDS !== 'undefined') for (const k in CARDS) if (S[k]) CARDS[k].g = k;
  function render(g) {
    const key = pick(g); if (cache[key]) return cache[key];
    const [c, cx] = ART.mk(CW, CH);
    A.quiet(!KEEP.has(key));
    try { S[key](); } catch (e) { if (typeof console !== 'undefined') console.warn('CARDART ' + g + ': ' + e.message); }
    cx.putImageData(A.image(), 0, 0);
    return cache[key] = c;
  }

  return {
    W: CW, H: CH, sprite,
    draw(canvas, g) {
      canvas.width = CW * 3; canvas.height = CH * 3;   // three pixels for one: the browser can then shrink it to any width and all art pixels stay equal
      const c = canvas.getContext('2d'); c.imageSmoothingEnabled = false;
      c.clearRect(0, 0, CW * 3, CH * 3);
      c.drawImage(render(g), 0, 0, CW * 3, CH * 3);
      return canvas;
    },
    ids: Object.keys(S)
  };
})();
