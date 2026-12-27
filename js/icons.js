// ---------- Boreal Fire Seasons: small pixel icons and the start-screen picture ----------
// Each icon is 12 x 12 pixels, written as text (one letter per pixel) and turned into an image once.
// ICON('heart') gives the HTML for it; size it with CSS (.ic is 24 px, twice the pixel size).

const ICONS = (() => {
  const P = { k: '#140f14', w: '#ffffff', e: '#f0e4c8', r: '#f0523e', R: '#a82432', o: '#ff8a24', O: '#c4500e', y: '#ffd84a', Y: '#c8921c', g: '#6cc05c', G: '#2f7a44', b: '#5fb4ff', B: '#2a66b0', c: '#9cecff', n: '#a8703c', N: '#6a4024', s: '#c4d0d4', S: '#74848c', p: '#c088f0', P: '#7440a8' };
  const A = {
    heart: '............|.kkk..kkk...|krrrkkrrrk..|krwrrrrrrRk.|krrrrrrrrRk.|krrrrrrrrRk.|.krrrrrrRk..|..krrrrRk...|...krrRk....|....kRk.....|.....k......|............',
    coin: '...kkkkk....|..kyyyyyk...|.kywwyyyYk..|kywyyYyyyYk.|kywyYYYyyYk.|kyyyYyyyyYk.|kyyyYYYyyYk.|kyyyyyYyyYk.|kyyyYYYyyYk.|.kyyyYyyYk..|..kYYYYYk...|...kkkkk....',
    tree: '.....k......|....kgk.....|...kggGk....|...kggGk....|..kgggGGk...|...kgGGk....|..kgggGGk...|.kgggggGGk..|.kkgggGGkk..|kgggggGGGGk.|kkkkknkkkkk.|....knk.....',
    sprout: '............|..kk........|.kggkk.kkk..|.kgggkkgggk.|..kgggkgGGk.|...kkgkGGk..|....kGkkk...|....kGk.....|....kGk.....|..kkkGkkk...|.knnnnnnnk..|kNNNNNNNNNk.',
    sun: '.....yy.....|.y...yy...y.|..y......y..|....yyyy....|...yyyyyy...|yy.ywyyyo.yy|yy.yyyyyo.yy|...yyyyoo...|....yooo....|..y......y..|.y...yy...y.|.....yy.....',
    heat: '....kkk.....|...kwwwk....|...kwkwk....|...kwkwkrr..|...kwrwk....|...kwrwkrr..|...kwrwk....|...kwrwkrr..|..kwrrrwk...|.krrwrrrRk..|.krrrrrRRk..|..kkkkkkk...',
    leaf: '............|.......kkk..|.....kkoook.|...kkooyook.|..kooooyoOk.|.koooyyooOk.|.kooyoooOk..|.koyoooOOk..|.kyoooOOk...|.kykkkkk....|kyk.........|kk..........',
    snow: '.....cc.....|..c..cc..c..|...c.cc.c...|.c..cwwc..c.|..cccwwccc..|ccwwwwwwwwcc|ccwwwwwwwwcc|..cccwwccc..|.c..cwwc..c.|...c.cc.c...|..c..cc..c..|.....cc.....',
    skull: '..kkkkkkk...|.keeeeeeek..|keeeeeeeesk.|keeeeeeeesk.|kekkeeekksk.|kerkeeerksk.|keeeekeeesk.|.keeekeesk..|..keeeeesk..|..kekekesk..|..kekekesk..|...kkkkkk...',
    flame: '.....k......|....kok.....|....kook....|..k.kooOk...|.koksooOOk..|.kooooyoOOk.|koooyyyooOk.|kooyyyyyoOk.|kooyywyyoOk.|.kooywyoOk..|..kkooOkk...|....kkk.....',
    bolt: '......kkkk..|.....kyyyk..|....kyyyk...|...kyyyk....|..kyyykkkk..|.kyywyyyyk..|.kkkkyyyk...|...kyyyk....|...kyyk.....|..kyyk......|..kyk.......|..kk........',
    camp: '.....k......|....kok.....|...kyook....|...kyyook...|..koyywok...|..koywyok...|...kowok....|.kk.kkk.kk..|knnkknnkNNk.|.kknnnNNkk..|.knnkkkNNNk.|.kk.....kk..',
    spread: 'ooo..oo..ooo|o..........o|o....kk....o|....kook....|...kooOOk...|o..koyyOk..o|o..koywOk..o|....koOk....|.....kk.....|o..........o|o..........o|ooo..oo..ooo',
    ember: '....yyyy....|..yy....yy..|.y........y.|.y.........y|y..........y|..........kyk|.........kyok|..kk.....kok.|.kook.....k..|koywok......|koyyok......|.kkkk.......',
    crown: '.....kk.....|....krrk....|...krrrRk...|..krrorrRk..|.krrooorrRk.|krrrooorrrRk|kkkkrorrkkkk|...krrrRk...|...krrrRk...|...krrrRk...|...kRRRRk...|...kkkkkk...',
    storm: '...kkkk.....|..kssssk....|.ksswsssk...|kkssssssskk.|ksssssssSSSk|kSSSSSSSSSSk|.kkkkkyykkk.|....kyyk....|...kyyyyk...|....kkyk....|....kyk.....|....kk......',
    crew: '...kkkkk....|..kyyyyyk...|.kyywyyyYk..|kyyyyyyyyYk.|.keeeeeeek..|.kekeeekek..|.keeeeeeek..|..keenneek..|...keeek....|.kyykekyyk..|kyyyyyyyyYk.|kyykyyykyYk.',
    drop: '.....k......|....kbk.....|....kbk.....|...kbbbk....|...kbbbk....|..kbbbbBk...|.kbwbbbbBk..|.kbwbbbbBk..|.kbwbbbBBk..|.kbbbbbBBk..|..kbBBBBk...|...kkkkk....',
    axe: '..kkk.......|.kssskk.....|ksssssnk....|ksssSnnk....|.kSSknnnk...|..kk.knnnk..|......knnk..|......knnnk.|.......knnk.|.......knnnk|........knnk|.........kk.',
    eye: '............|...kkkkkk...|.kkwwwwwwkk.|kwwwbbbbwwwk|kwwbbkkbBwwk|kwwbkwkbBwwk|kwwbbkkbBwwk|.kwwbBBBwwk.|..kkwwwwkk..|....kkkk....|............|............',
    house: '.....kk.....|....krrk....|...krrrRk...|..krrrrrRk..|.krrrrrrrRk.|krrrrrrrrrRk|kkkeeeeeekkk|..keyyeNek..|..keyyeNek..|..keeeeNek..|..keeeeNek..|..kkkkkkkk..',
    plan: '...kkkkkk...|.kknSSSSnkk.|.kneeeeeenk.|.kneggkkenk.|.kneeeeeenk.|.knebbkkenk.|.kneeeeeenk.|.kneoookenk.|.kneeeeeenk.|.kneyykkenk.|.kneeeeeenk.|..kkkkkkkk..',
    book: '............|.kkkk..kkkk.|keeeekkeeeek|keSSeekeSSek|keeeeekeeeek|keSSSekeSSek|keeeeekeeeek|keSSeekeSSek|keeeeekeeeek|kReeeekeeeRk|.kRRRkkRRRk.|..kkk..kkk..',
    help: '...kkkkk....|..kyyyyyk...|.kyykkkyyk..|.kyyk.kyyk..|..kk..kyyk..|.....kyyk...|....kyyk....|....kyyk....|.....kk.....|....kyyk....|....kyyk....|.....kk.....',
    panel: 'kkkkkkkkkkkk|kSSSSSSkbbbk|kSSSSSSkbbbk|kSSSSSSkkkkk|kSSSSSSkbbbk|kSSSSSSkbbbk|kSSSSSSkbbbk|kSSSSSSkkkkk|kSSSSSSkbbbk|kSSSSSSkbbbk|kkkkkkkkkkkk|............',
    gear: '....kkkk....|.kk.kssk.kk.|ksskksskkssk|kssssssssssk|.kssskkssSk.|kkssk..kSSkk|kkssk..kSSkk|.kssskkSSSk.|kssssSSSSSSk|kSSkkSSkkSSk|.kk.kSSk.kk.|....kkkk....',
    info: '...kkkkkk...|..kbbbbbbk..|.kbbbwwbbBk.|kbbbbwwbbbBk|kbbbbbbbbbBk|kbbbwwwbbbBk|kbbbbwwbbbBk|kbbbbwwbbbBk|kbbbbwwbbbBk|.kbbwwwwbBk.|..kBBBBBBk..|...kkkkkk...',
    lock: '....kkkk....|...kssssk...|..kskkkkSk..|..ksk..kSk..|..ksk..kSk..|.kkkkkkkkkk.|.kyyyyyyyYk.|.kyyykkyyYk.|.kyyykkyyYk.|.kyyyykyyYk.|.kYYYYYYYYk.|.kkkkkkkkkk.',
    flag: '.kk.........|.kskkkk.....|.ksrrrrkkkk.|.ksrrrrrrrk.|.ksrrrrrrRk.|.ksrrrRRRRk.|.ksRRRRkkk..|.kskkkk.....|.ksk........|.ksk........|.ksk........|.kkk........',
    cards: '..kkkkkkk...|..kbbbbbkkk.|..kbbbbbkBk.|.kkkkkkkkBk.|.keeeeekBBk.|.keoooekBBk.|.keoyoekBBk.|.keoooekBBk.|.keeeeekBBk.|.kekkeekkkk.|.keeeeek....|.kkkkkkk....',
    note: '.kkkkkkkk...|.keeeeeekk..|.keSSSeeeek.|.keeeeeeeek.|.keSSSSSSek.|.keeeeeeeek.|.keSSSSSSek.|.keeeeeeeek.|.keSSSSeeek.|.keeeeeeeek.|.kkkkkkkkkk.|............',
    wind: '............|......cc....|.....c..c...|........c...|cccccccc....|............|ccccccccccc.|...........c|cccccc....c.|......c..c..|...c..c.....|....cc......',
    hand: '....kk......|...kwwk.....|...kwwk.....|...kwwkkk...|...kwwkwwkk.|.kkkwwkwwkwk|kwwkwwwwwwwk|kwwwwwwwwwwk|.kwwwwwwwwwk|..kwwwwwwwk.|...kwwwwwsk.|...kkkkkkkk.',
    plane: '............|.....kk.....|.....kyk....|kk...kyyk...|kyk..kyyyk..|kyykkkyyykk.|kyyyyyyyybwk|.kYyyyyyyyyk|..kkkkyyykk.|....kyyyk...|...kyyk.....|...kkk......',
    smoulder: '..s.....s...|.s..s..s....|..s..s..s...|.s..s..s....|............|..wwwwwwww..|.wwcwwwwcww.|wwcwooowwcww|wcwooyyoowcw|kNNNoyoNNNNk|kNNNNNNNNNNk|.kkkkkkkkkk.'
  };
  const url = {}, src = {};
  for (const k in A) {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 12;
    A[k].split('|').forEach((row, j) => [...row].forEach((ch, i) => { if (P[ch]) { x.fillStyle = P[ch]; x.fillRect(i, j, 1, 1); } }));
    src[k] = c; url[k] = c.toDataURL();
  }
  { const st = document.createElement('style'); st.textContent = Object.keys(url).map(k => `.ic-${k}{background-image:url(${url[k]})}`).join(''); document.head.appendChild(st); }
  return { src, names: Object.keys(A) };
})();
const ICON = (k, cls = '') => `<i class="ic ic-${k} ${cls}" aria-hidden="true"></i>`;
const CAT_ICON = { Suppress: 'drop', Prevent: 'axe', Detect: 'eye', Community: 'house', Plan: 'plan' };

// the picture behind the title: a lake at dusk with a fire on the far ridge. Drawn once, W x 90 pixels.
function heroArt(cv) {
  const W = 320, H = 90, x = cv.getContext('2d'), r = ART.srand(11), px = (a, b, w, h, c) => { x.fillStyle = c; x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
  cv.width = W; cv.height = H;
  const sky = ['#141a38', '#1c2448', '#2c3058', '#4a3c66', '#74486c', '#a4586a', '#d47258', '#f09a50', '#ffc868'], bay = [0, 2, 3, 1], yL = 66;
  for (let y = 0; y < yL; y++) for (let X = 0; X < W; X++) { const f = y / yL * sky.length - .5, i = Math.floor(f), d = (bay[(y & 1) * 2 + (X & 1)] + .5) / 4; px(X, y, 1, 1, sky[Math.max(0, Math.min(sky.length - 1, f - i > d ? i + 1 : i))]); }
  for (let i = 0; i < 60; i++) px(r() * W, r() * 26, 1, 1, i % 3 ? '#6a74a8' : '#f0ecff');
  const ridge = (X, a, b, p) => a + Math.sin(X * .021 + p) * b + Math.sin(X * .057 + p * 2) * b * .4;
  for (let i = 0; i < 26; i++) { const X = 262 + i * 2.2 + r() * 5, y = 44 - i * 1.55 + r() * 4, R = 4 + i * .42; for (let j = -R; j <= R; j++) { const w = Math.sqrt(R * R - j * j); px(X - w, y + j * .7, w * 2, 1, j < -R * .2 ? '#a87078' : j < R * .5 ? '#7c5468' : '#54405c'); } }   // smoke leaning with the wind
  for (let X = 0; X < W; X++) { px(X, ridge(X, 50, 6, 1), 1, 40, '#4a3458'); }
  for (let X = 0; X < W; X++) { const y = ridge(X, 57, 4, 4); px(X, y, 1, 40, '#2c2444'); }
  for (let i = 0; i < 70; i++) { const X = 234 + r() * 54, h = 2 + r() * 7 * (1 - Math.abs(X - 260) / 40), y = ridge(X, 57, 4, 4) + 1; px(X, y - h, 2, h, '#e8501c'); px(X, y - h * .6, 1, h * .6, '#ffb03c'); px(X, y - 1, 1, 1, '#fff0a0'); }
  const fir = (X, y, h, c1, c2) => { for (let j = 0; j < h; j++) { const w = Math.floor((j % 5 + 1) * .5 + j / h * h * .2); px(X - w, y - h + j, w * 2 + 1, 1, c1); px(X - w, y - h + j, Math.max(1, w * .8), 1, c2); } };
  for (let X = -2; X < W + 4; X += 3 + r() * 4) fir(X, ridge(X, 65, 1.5, 2), 7 + r() * 8, '#1a1a34', '#26244a');
  px(0, yL, W, H - yL, '#2a2a54');                                                                      // the lake mirrors the sky and the fire
  for (let y = yL; y < H; y++) for (let X = 0; X < W; X++) { const f = 1 - (y - yL) / (H - yL), n = Math.sin(X * .11 + y * 2.1) + Math.sin(X * .037 - y * 1.3); if (n > 1.5 - f * .9) px(X, y, 1, 1, f > .6 ? '#b8645e' : f > .3 ? '#6c4668' : '#40386a'); if (Math.abs(X - 260) < 15 - (y - yL) * .3 && n > .2) px(X, y, 1, 1, y % 2 ? '#ff9a3c' : '#e0602c'); }
  px(0, yL, W, 1, '#141428');
  for (const [a, b] of [[-6, 74], [284, 330]]) for (let X = a; X < b; X += 4 + r() * 5) { const e = a < 0 ? (74 - X) / 74 : (X - 284) / 40; fir(X, H + 3, 14 + e * 44 + r() * 10, '#0a1018', '#142028'); }   // dark trees frame the title
  px(0, H - 3, 84, 3, '#0a1018'); px(280, H - 3, 40, 3, '#0a1018');
  { const X = 60, y = H - 3; px(X, y - 8, 14, 8, '#241a1c'); for (let j = 0; j < 6; j++) px(X - 2 + j, y - 14 + j, 18 - j * 2 + (j ? 0 : 0), 1, '#18141c'); for (let j = 0; j < 6; j++) px(X + 5 - j, y - 14 + j, 4 + j * 2, 1, '#2c2028'); px(X + 3, y - 6, 3, 3, '#ffd86a'); px(X + 9, y - 6, 3, 6, '#120c10'); px(X + 3, y - 2, 5, 1, '#7a5030'); }   // a cabin with a light on
}
