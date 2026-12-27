// ---------- Boreal Fire Seasons: scores, charts and the timelapse recap ----------
// Everything here only reads the run (S.hist: one record per decade, S.film: one picture of the land per decade).
const PILLARS = [
  { k: 'comm', name: 'Community health', short: 'Community', icon: 'house', c: '#c98500' },
  { k: 'eco', name: 'Ecosystem health', short: 'Ecosystem', icon: 'tree', c: '#199e70' },
  { k: 'clim', name: 'Climate', short: 'Climate', icon: 'heat', c: '#3987e5' }
];
const RANKS = [[850, 'Century steward'], [800, 'Landscape manager'], [740, 'Fire planner'], [650, 'Apprentice planner'], [0, 'Hard lessons']];
const rankOf = n => RANKS.find(r => n >= r[0])[1];

function scoreBars(r, prev) {   // the three scores behind the one score
  return `<div class="pillars">${PILLARS.map(p => { const d = prev ? r[p.k] - prev[p.k] : 0; return `<span class="pn">${ICON(p.icon)}${T(p.name)}</span><div class="meter"><i style="width:${r[p.k]}%;background:${p.c}"></i></div><b>${r[p.k]}${prev ? `<small>${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d)}</small>` : ''}</b>`; }).join('')}</div>`;
}
// three lines over all decades, labelled at their ends; pointing at a decade shows its numbers
function scoreChart(H) {
  const W0 = 640, H0 = 230, L = 38, R = 118, T0 = 14, B = 30, x = i => L + (W0 - L - R) * (H.length > 1 ? i / (H.length - 1) : 0), y = v => T0 + (H0 - T0 - B) * (1 - v / 100);
  let g = [0, 50, 100].map(v => `<line x1="${L}" x2="${W0 - R}" y1="${y(v)}" y2="${y(v)}" stroke="#3d5c66" stroke-width="1"/><text x="${L - 8}" y="${y(v) + 5}" text-anchor="end" class="ax">${v}</text>`).join('');
  H.forEach((h, i) => { if (H.length < 7 || i % 3 === 0) g += `<text x="${x(i)}" y="${H0 - 6}" text-anchor="middle" class="ax">${h.y}</text>`; });
  const ends = PILLARS.map(p => ({ p, v: H[H.length - 1][p.k], ly: y(H[H.length - 1][p.k]) })).sort((a, b) => a.ly - b.ly);
  for (let i = 1; i < 3; i++) ends[i].ly = Math.max(ends[i].ly, ends[i - 1].ly + 20);
  const over = ends[2].ly - (H0 - B + 4); if (over > 0) for (let i = 2, lim = H0 - B + 4; i >= 0; i--, lim -= 20) ends[i].ly = Math.min(ends[i].ly, lim);
  for (const p of PILLARS) g += `<polyline points="${H.map((h, i) => x(i) + ',' + y(h[p.k])).join(' ')}" fill="none" stroke="${p.c}" stroke-width="3" stroke-linejoin="round"/>`;
  for (const e of ends) g += `<circle cx="${x(H.length - 1)}" cy="${y(e.v)}" r="5" fill="${e.p.c}" stroke="#20363f" stroke-width="2"/><text x="${W0 - R + 12}" y="${e.ly + 6}" class="lb">${T(e.p.short)} ${e.v}</text>`;
  g += `<g class="cross" hidden><line y1="${T0}" y2="${H0 - B}" stroke="#f1f1e6" stroke-width="1"/></g>`;
  const w = (W0 - L - R) / Math.max(1, H.length - 1);
  g += H.map((h, i) => `<rect data-dec="${i}" data-x="${x(i)}" x="${x(i) - w / 2}" y="0" width="${w}" height="${H0}" fill="transparent"/>`).join('');
  return `<div class="cchart"><h4>${T('The three scores, decade by decade')}</h4><svg viewBox="0 0 ${W0} ${H0}" width="100%" role="img" aria-label="${T('Line chart of the three scores per decade. The same numbers are in the table below.')}">${g}</svg><div class="ctip" hidden></div></div>`;
}
function chartHover(root) {
  const box = root.querySelector('.cchart'); if (!box) return;
  const tip = box.querySelector('.ctip'), cross = box.querySelector('.cross');
  const off = () => { tip.hidden = true; cross.setAttribute('hidden', ''); };
  box.addEventListener('pointermove', e => {
    const r = e.target.closest('[data-dec]'); if (!r) { off(); return; }
    const h = S.hist[+r.dataset.dec], b = box.getBoundingClientRect(), q = r.getBoundingClientRect(), mid = (q.left + q.right) / 2 - b.left;
    cross.removeAttribute('hidden'); cross.firstChild.setAttribute('x1', r.dataset.x); cross.firstChild.setAttribute('x2', r.dataset.x);
    tip.hidden = false; tip.innerHTML = `<b>${span(h.r)}</b>${PILLARS.map(p => `<span><i style="background:${p.c}"></i>${T(p.short)} ${h[p.k]}</span>`).join('')}<span>${T('{n} km² burned', { n: h.wild })}</span>`;
    tip.style.left = Math.max(4, Math.min(b.width - tip.offsetWidth - 4, mid + (mid > b.width / 2 ? -tip.offsetWidth - 12 : 12))) + 'px';
  });
  box.addEventListener('pointerleave', off);
}
// a small map of the land in one frame: forest coloured by age
const AGE_C = ['#c9d77a', '#5f9f4a', '#1f5a36'], MAP_C = { water: '#2f70a8', town: '#ffd23f', peat: '#8a6a4a' };
function landMap(cv, f) {
  const k = 8, v = 7, X = i => (i % W) * k + (Math.floor(i / W) & 1) * k / 2, Y = i => Math.floor(i / W) * v; cv.width = W * k + k / 2; cv.height = H * v; const x = cv.getContext('2d');
  for (let i = 0; i < W * H; i++) { const t = filmTile(S.film[f], i); x.fillStyle = MAP_C[t.type] || AGE_C[ageClass(t)]; x.fillRect(X(i), Y(i), k, v); if (t.type === 'peat' && t.age < AGE_MID) { x.fillStyle = '#e0b070'; x.fillRect(X(i) + 2, Y(i) + 2, 4, 3); } }
  x.strokeStyle = MAP_C.water; x.lineWidth = 2; for (const R of S.rivers || []) { x.beginPath(); R.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * k / 2, b * v / 6)); x.stroke(); }
}
function filmMix(f) { const n = [0, 0, 0]; let all = 0; for (let i = 0; i < W * H; i++) { const t = filmTile(S.film[f], i); if (t.type === 'water' || t.type === 'town') continue; n[ageClass(t)]++; all++; } return n.map(v => Math.round(v / all * 100)); }
function landCompare() {
  const n = S.film.length - 1, one = (f, y) => { const m = filmMix(f); return `<figure><figcaption>${y}</figcaption><canvas data-land="${f}"></canvas><div class="mix">${m.map((v, i) => `<i style="flex:${Math.max(v, .5)};background:${AGE_C[i]}"></i>`).join('')}</div><p>${T('Young {a}%, middle-aged {b}%, old {c}%', { a: m[0], b: m[1], c: m[2] })}</p></figure>`; };
  return `<div class="landcmp">${one(0, START_YEAR)}${one(n, yearOf(n + 1))}</div><div class="landkey">${[['Young forest', AGE_C[0]], ['Middle-aged', AGE_C[1]], ['Old', AGE_C[2]], ['Peatland', MAP_C.peat], ['Peat that burned in the last 30 years', '#e0b070'], ['Lake and river', MAP_C.water], ['Community', MAP_C.town]].map(([t, c]) => `<span><i style="background:${c}"></i>${T(t)}</span>`).join('')}</div>`;
}
// what shaped the three scores, in plain words, from what really happened in this run
function lessons() {
  const H = S.hist, sum = k => H.reduce((a, h) => a + h[k], 0), L = [], hp = S.stats.hp || {}, worst = H.reduce((a, h) => h.comm < a.comm ? h : a), best = H.reduce((a, h) => h.score > a.score ? h : a);
  const src = Object.keys(hp).sort((a, b) => hp[b] - hp[a])[0];
  if (!src) L.push(['comm', T('No fire, smoke or accident hurt the communities in {n} years.', { n: ROUNDS * 10 })]);
  else if (worst.comm >= 85) L.push(['comm', T('The communities stayed safe. Their hardest decade was {y}, and most of the harm came from {s}.', { y: span(worst.r), s: T({ town: 'fire in homes', smoke: 'smoke', crew: 'a crew that did not come back' }[src]) })]);
  else L.push(['comm', T('{y} hit the communities hardest: health fell to {n}. Over the whole run most of the harm came from {s}.', { y: span(worst.r), n: worst.comm, s: T({ town: 'fire in homes', smoke: 'smoke', crew: 'a crew that did not come back' }[src]) })]);
  const m = filmMix(S.film.length - 1), far = sum('far'), wild = sum('wild');
  if (m[0] < 12) L.push(['eco', T('Only {a}% of the land is young forest at the end. Fire was kept out so well that nearly everything grew old together. Monitoring more remote fires would have brought young forest back.', { a: m[0] })]);
  else if (m[2] < 22 || m[0] > 40) L.push(['eco', T('{a}% of the land is young forest and only {c}% is old. So much burned that stands rarely reached 80 years, and it takes most of a century to grow them back.', { a: m[0], c: m[2] })]);
  else L.push(['eco', T('The forest is a real patchwork: {a}% young, {b}% middle-aged and {c}% old. Fire in the right places did that.', { a: m[0], b: m[1], c: m[2] })]);
  if (wild) L.push(['eco', T('{n} km² burned in wildfires, {p}% of it in remote forest, away from the communities.', { n: wild, p: Math.round(far / wild * 100) })]);
  const C = S.stats.carb || {}, ct = Object.values(C).reduce((a, v) => a + v, 0);
  if (ct) {
    const pp = Math.round((C.peat || 0) / ct * 100), pt = sum('peat');
    if (pp >= 30) L.push(['clim', T('Peat was {t} of the {w} km² that burned, but {p}% of all the carbon lost. Most of that will not come back for thousands of years.', { t: pt, w: wild, p: pp })]);
    else if ((C.crown || 0) / ct >= .35) L.push(['clim', T('Crown fires took {p}% of all the carbon that was lost. Less fuel in the forest keeps fires on the ground.', { p: Math.round(C.crown / ct * 100) })]);
    else L.push(['clim', T('Most of the carbon that burned was taken up again by young forest. Peat lost {t} km².', { t: pt })]);
    if ((C.young || 0) / ct >= .08) L.push(['clim', T('Some forest burned again while it was still young. That second fire can reach old soil carbon that a first fire leaves alone.')]);
  }
  const lead = PILLARS.slice().sort((a, b) => runScore()[a.k] - runScore()[b.k])[0];
  L.push(['all', T('Your best decade was {y}. {p} held your score back most, so start there next time.', { y: span(best.r), p: T(lead.name) })]);
  return `<ul class="lessons">${L.map(([k, t]) => { const p = PILLARS.find(p => p.k === k); return `<li>${ICON(p ? p.icon : 'flag')}<span>${t}</span></li>`; }).join('')}</ul>`;
}
function decadeTable() {
  return `<div class="tscroll"><table><thead><tr>${['Decade', 'Community', 'Ecosystem', 'Climate', 'Score', 'Burned km²', 'Peat km²', 'Homes hit'].map(h => `<th>${T(h)}</th>`).join('')}</tr></thead><tbody>${S.hist.map(h => `<tr><th>${span(h.r)}</th><td>${h.comm}</td><td>${h.eco}</td><td>${h.clim}</td><td>${h.score}</td><td>${h.wild}</td><td>${h.peat}</td><td>${h.homes}</td></tr>`).join('')}</tbody></table></div>`;
}

// ---------- the timelapse ----------
// Plays on the real map. Even steps show the land at the end of a decade, odd steps show that decade's fires burning.
const FILM = (() => {
  const $ = id => document.getElementById(id);
  let active = false, playing = false, k = 0, t0 = 0, real = null, done = null;
  const last = () => (S.film.length - 1) * 2, dur = i => i === 0 ? 1900 : i === last() ? 2600 : i % 2 ? 1300 : 1000;
  function show(i) {
    k = i; t0 = performance.now();
    const f = Math.floor(i / 2), burn = i % 2; S.grid = real; S.grid = filmGrid(f, burn); S.ver++;
    const m = filmMix(f), h = burn ? S.hist[f] : null;
    $('filmYear').textContent = burn ? span(f + 1) : yearOf(f + 1);
    $('filmText').textContent = h ? h.wild ? T('{n} km² burn', { n: h.wild }) : T('Hardly any fire') : T('Young {a}%, middle-aged {b}%, old {c}%', { a: m[0], b: m[1], c: m[2] });
    $('filmPos').value = i; $('filmPlay').textContent = playing ? T('Pause') : i === last() ? T('Again') : T('Play');
  }
  function start(cb) {
    if (active || !S.film || S.film.length < 2) { cb && cb(); return; }
    done = cb; active = playing = true; real = S.grid; S.filming = 1; S.winter = 0; S.si = 1; S.markers = []; S.bossPlan = null; S.boss = null;
    document.body.classList.add('film'); $('filmBar').hidden = false; $('filmPos').max = last(); RENDER.lookAt(null, null, 1);
    show(0);
  }
  function stop() {
    if (!active) return; active = playing = false; S.grid = real; S.filming = 0; S.ver++;
    document.body.classList.remove('film'); $('filmBar').hidden = true;
    const cb = done; done = null; cb && cb();
  }
  function tick(now) { if (!active || !playing || now - t0 < dur(k)) return; if (k >= last()) { stop(); return; } show(k + 1); }
  function toggle() { if (!active) return; if (!playing && k >= last()) k = 0; playing = !playing; show(k); }
  $('filmPlay').addEventListener('click', toggle);
  $('filmSkip').addEventListener('click', stop);
  $('filmPos').addEventListener('input', e => { playing = false; show(+e.target.value); });
  return { start, stop, tick, toggle, get active() { return active; }, get step() { return k; }, get real() { return real; } };
})();

// ---------- the nine years between two rounds ----------
// js/between.js has already worked them out. This plays them on the map: every year has its summer, autumn and winter, and its fires.
const YEARS = (() => {
  const $ = id => document.getElementById(id), KEEPS = ['si', 'winter', 'markers', 'bossPlan', 'boss', 'weather', 'grid'];
  let active = false, done = null, keep = null, plan = [], k = 0, t0 = 0, view = null, seen = 0;
  const saved = () => ({ ...S, ...keep, filming: 0 });   // the run as it really is, for saving
  function steps() {
    const B = S.btw, base = filmGrid(S.film.length - 1, false), out = []; seen++;
    const land = keep.grid.map((t, i) => ({ ...t, type: base[i].type, age: base[i].age, fuel: base[i].fuel, fire: 0, zombie: 0, isNew: 0 })), v = (seen > 1 ? .85 : 1), at = L => L.map(i => [i % W, Math.floor(i / W)]);
    const put = (ms, look, text, f, y) => out.push({ ms: ms * v, look, text, f, y });
    S.grid = land;
    B.years.forEach((Y, n) => {
      const big = Y.fires.filter(f => !f[3]).length, zf = Y.z.length, lastY = n === B.years.length - 1, wake = lastY ? B.wake : [];
      if (zf) put(2600, 'spring', T(zf > 1 ? 'Zombie fires! They lived on under the snow and climb out in spring' : 'A zombie fire! It lived on under the snow and climbs out in spring'), () => { S.pops = at(Y.z).map(([x, y]) => ({ x, y, t0: performance.now(), dur: 1900 * v })); if (window.SFX) SFX.play('zombie'); }, Y);
      // most fires stay small: in many quiet years one is seen for a moment. It is only a picture, and changes nothing on the map
      const spot = !big && !zf && !Y.stop.length && !wake.length && Math.random() < .65 ? land.filter(t => burnable(t) && t.type !== 'town' && t.type !== 'peat' && t.age > 2) : [], small = spot.length ? spot[Math.floor(Math.random() * spot.length)] : null;
      const text = big ? T(big > 1 ? 'Lightning. {n} km² of remote forest burn' : 'Lightning. 1 km² of remote forest burns', { n: big }) : Y.stop.length ? T('A new fire is put out early') : zf ? T('The zombie fire burns itself out') : wake.length ? T('Lightning strikes dry peat, and it catches') : small ? T('A small fire goes out by itself. Most fires stay small') : T('A quiet year');
      const fires = Y.fires.length || wake.length || Y.stop.length || small;
      put(fires ? 750 : 950, 'summer', text, () => { S.pops = null; Y.fires.forEach(([i, f, s]) => { if (!s) land[i].fire = f; }); Y.stop.forEach(i => { land[i].fire = 1; }); wake.forEach(i => { land[i].fire = 1; }); if (small) small.fire = 1; if (fires && !small && !zf && window.SFX) SFX.play('ignite'); }, Y);
      if (fires) { put(950, 'summer', text, () => { Y.fires.forEach(([i, f, s]) => { if (s === 1) land[i].fire = f; }); Y.stop.forEach(i => { land[i].fire = 0; }); if (small) small.fire = 0; }, Y); put(1200, 'summer', text, () => Y.fires.forEach(([i, f, s]) => { if (s === 2) land[i].fire = f; }), Y); }
      put(wake.length ? 1300 : 850, 'autumn', wake.length ? T('Late summer. The peat fire burns down into the ground') : text, () => Y.fires.forEach(([i, f]) => { const t = land[i], peat = t.type === 'peat'; t.fire = 0; t.age = f > 1 || peat ? 0 : t.age; if (f > 1 || peat || t.type === 'spruce' || t.type === 'grass') { t.was = peat ? 'peat' : 'grass'; t.type = 'burned'; t.fuel = 0; } else t.rxd = 1; }), Y);
      put(wake.length ? 2700 : 850, 'winter', wake.length ? T('Snow falls, but the fire smoulders on underneath') : text, () => { wake.forEach(i => { land[i].fire = 0; land[i].zombie = 1; }); }, Y);
      out.push({ ms: 0, look: 'winter', f: () => land.forEach(t => { if (t.was) { t.type = t.was; t.was = 0; t.fuel = 1; } }), y: Y, text: wake.length ? null : text });
    });
    return out;
  }
  function show(i) {
    k = i; t0 = performance.now(); const p = plan[i], L = { spring: 0, summer: 1, autumn: 3, winter: 3 };
    p.f && p.f(); S.si = L[p.look]; S.winter = p.look === 'winter' ? 1 : 0; S.ver++;
    if (p.text) $('filmText').textContent = p.text; $('filmYear').textContent = p.y.y;
    $('yearDots').querySelectorAll('i').forEach((d, j) => { const Y = S.btw.years[j]; d.className = (j < Y0(p) ? 'past' : j === Y0(p) ? 'now' : '') + (j <= Y0(p) && Y.fires.length ? ' fire' : ''); });
  }
  const Y0 = p => S.btw.years.indexOf(p.y);
  function start(cb) {
    if (active || !S.btw) { cb && cb(); return; }
    done = cb; keep = Object.fromEntries(KEEPS.map(n => [n, S[n]])); active = true; S.filming = 2; S.markers = []; S.bossPlan = null; S.boss = null;
    plan = steps(); document.body.classList.add('film', 'years'); $('filmBar').hidden = false; $('filmPos').hidden = true; $('filmPlay').hidden = true;
    $('yearDots').innerHTML = S.btw.years.map(() => '<i></i>').join(''); $('yearDots').hidden = false; $('filmSkip').textContent = T('Skip to {y}', { y: yearOf(S.year) });
    const u = RENDER.user; view = [u.x, u.y, u.z]; RENDER.clearHands(); RENDER.drift(1, WORLD_W / 2, WORLD_H / 2); show(0);
  }
  function stop() {
    if (!active) return; active = false; Object.assign(S, keep); S.filming = 0; S.pops = null; S.ver++; RENDER.drift(view[2], view[0], view[1]);
    document.body.classList.remove('film', 'years'); $('filmBar').hidden = true; $('yearDots').hidden = true; $('filmPos').hidden = $('filmPlay').hidden = false; $('filmSkip').textContent = T('To the score');
    const cb = done; done = null; cb && cb();
  }
  function tick(now) { if (!active) return; while (active && now - t0 >= plan[k].ms * (RENDER.settings.anim === 'fast' ? .4 : 1)) { if (k >= plan.length - 1) { stop(); return; } show(k + 1); if (plan[k].ms) return; } }
  $('filmSkip').addEventListener('click', stop);
  return { start, stop, tick, saved, get active() { return active; } };
})();
