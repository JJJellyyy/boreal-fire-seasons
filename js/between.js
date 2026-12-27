// ---------- Boreal Fire Seasons: the nine years between two rounds ----------
// You play the fire year that opens a decade. The nine years after it are worked out here, all at once, when the next round starts:
// lightning in remote forest, fires that come back up from under the snow, and what is left of the land. js/century.js shows them as a timelapse.
// Fires close to homes are always caught, so nothing in these years costs community health. What burns does change the forest and its carbon.
const GAP = 9;
function guardedStart(t) {   // your crews and patrols keep working in these years
  if (!remote(t)) return true;
  return S.grid.some(o => o.patrol && cheb(o, t) <= patrolR(o)) || crewsFightAll() && S.grid.some(o => o.crew && cheb(o, t) <= 2);
}
function burnedBetween(t, f) {   // what one fire does to one tile: the same as in winterTick
  const peat = t.type === 'peat' || t.origin === 'peat', young = t.age < 4 && t.type !== 'aspen';
  if (peat) emitCarbon(t, 'peat', CARB.peat); else { emitCarbon(t, f === 3 ? 'crown' : 'other', CARB[['', 'surf', 'high', 'crown'][f]]); if (young && f >= 2) emitCarbon(t, 'young', CARB.young); }
  if (peat) { t.type = 'peat'; t.age = 0; } else if (f >= 2 || t.type === 'spruce' || t.type === 'grass') { t.type = 'grass'; t.age = 0; } else { t.age = Math.floor(t.age * .75); t.rxd = Math.max(t.rxd || 0, 1); }
  t.fuel = fuelFor(t); if (t.rxd > 0 && isForest(t)) t.fuel = Math.min(t.fuel, 2);
}
// How likely it is that a peat fire of the last summer lives on until your next spring: more dry peat and a warmer climate raise it
const dryPeat = () => S.grid.filter(t => t.type === 'peat' && !t.wet && !t.fire);
function wakeChance(year = S.year) { const n = dryPeat().length; return !n ? 0 : year === 1 ? 1 : Math.min(.75, n / (28 * Math.pow(sizeK(), 1.6))) * (.8 + .15 * climate()) * (has('peatsci') ? .5 : 1); }
function betweenYears() {
  reseed(5);
  const years = [], done = new Set(), y0 = yearOf(S.year), rows = [], under = smoulders();
  const k = sizeK(), clim = climate();
  for (let y = 1; y <= GAP; y++) {
    const w = { windTo: ri(0, 5), ws: ri(0, 2) }, Y = { y: y0 + y, fires: [], stop: [], z: [] };
    const land = () => S.grid.filter(t => burnable(t) && t.type !== 'town' && !done.has(t)), run = (t0, size, zomb) => {
      const f = t => zomb || t.type === 'peat' ? 1 : capFor(t) === 3 && rnd() < .3 + .12 * clim ? 3 : rnd() < .65 ? 2 : 1, set = [[t0, f(t0)]]; done.add(t0);
      for (let i = 0; i < size * 5 && set.length < size; i++) {
        const [b, bf] = pick(set), d = ri(0, 5), n = nbrAt(b, d); if (!n || done.has(n) || !burnable(n) || !remote(n)) continue;
        if (rnd() < flam(n) * Math.min(1, (n.fuel + 1) / 4) * windF(d, w) * (riverAt(b, d) ? RIVER_JUMP[bf] : 1)) { set.push([n, f(n)]); done.add(n); }
      }
      set.forEach(([t, f], i) => { rows.push([t, f]); Y.fires.push([t.y * W + t.x, f, Math.min(2, Math.floor(i / set.length * 3)), zomb ? 1 : 0]); });
    };
    if (y === 1) for (const t of under) if (burnable(t) && !done.has(t)) { Y.z.push(t.y * W + t.x); if (guardedStart(t)) { Y.stop.push(t.y * W + t.x); continue; } run(t, 1 + (rnd() < .5 ? 1 : 0), 1); }   // zombie fires: the snow melts and they are back
    let starts = 0; const p = (.32 + .1 * clim) * k; for (let i = 0; i < Math.ceil(p); i++) if (rnd() < p / Math.ceil(p)) starts++;
    for (let i = 0; i < starts; i++) {
      const c = land(); if (!c.length) break; let t = pick(c); for (let j = 0; j < 3 && rnd() > flam(t) * .8; j++) t = pick(c);   // lightning strikes anywhere, but moist or young stands seldom catch
      if (guardedStart(t)) { if (Y.stop.length < 2) Y.stop.push(t.y * W + t.x); continue; }
      run(t, 1 + Math.floor(-Math.log(1 - rnd() * .97) * 1.25) + (rnd() < .05 + .05 * clim ? ri(2, 5) : 0));
    }
    years.push(Y);
  }
  // the last summer: lightning in dry peat. The fire goes under the snow and comes up in the spring you play
  const wake = [], q = wakeChance(), last = years[GAP - 1];
  for (let i = 0; i < 1 + (clim > 1 ? 1 : 0) + (lvl(5) ? 1 : 0); i++) {
    const c = dryPeat().filter(t => !done.has(t) && !wake.includes(t)); if (!c.length || rnd() >= (i ? q * .5 : q)) break;
    const near = c.filter(t => townDist(t) <= 5); wake.push(pick(near.length ? near : c));
  }
  for (const [t, f] of rows) burnedBetween(t, f);
  for (const t of wake) emitCarbon(t, 'peat', CARB.under);
  const km = rows.length; S.btw = { from: S.year, years, wake: wake.map(t => t.y * W + t.x), km };
  S.stats.between = (S.stats.between || 0) + km; const h = S.hist[S.hist.length - 1]; if (h) h.between = km;
  log(km ? T('{a} to {b}: {n} km² burned in remote forest.', { a: y0 + 1, b: y0 + GAP, n: km }) : T('{a} to {b}: nine quiet years.', { a: y0 + 1, b: y0 + GAP }));
  return wake;
}
// Spring: the snow melts, and the fires that slept in the peat climb out. They smoulder until summer, so you have this turn to answer
function wakeZombies(list) {
  for (const i of list || []) { const t = S.grid[i]; if (!t || !burnable(t)) continue; ignite(t, 1); t.zFresh = 1; S.stats.zombies = (S.stats.zombies || 0) + 1; S.events.push({ type: 'zombie', x: t.x, y: t.y }); note('zombie'); }
  if (S.events.some(e => e.type === 'zombie')) log(T('A zombie fire survived the winter in the peat and is burning again.'));
}
