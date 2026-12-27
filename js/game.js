// ---------- Boreal Fire Seasons: rules engine ----------
// State lives in S (plain JSON so it survives reloads). UI and art read it; only this file changes the rules.

// Dice for the rules. The state sits in S.rs, so a landscape code gives everyone the same land and weather, and an undo never re-rolls. Drawing code uses vrnd.
const rnd = () => { if (!S || S.rs == null) return Math.random(); let t = S.rs = (S.rs + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const reseed = phase => { if (S.code != null) S.rs = hash3(S.code, S.tn || 0, phase); };   // a fresh start every turn: what you play does not change tomorrow's weather
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[Math.floor(rnd() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
let S = null, uid = 1;
const tile = (x, y) => S.grid[y * W + x];
const nbrAt = (t, d, n = 1) => { const [x, y] = hexStep(t.x, t.y, d, n); return inb(x, y) ? tile(x, y) : null; };   // the tile n steps away in direction d
const nbrs = t => [0, 1, 2, 3, 4, 5].map(d => nbrAt(t, d)).filter(Boolean);
const has = a => S.allies.includes(a);
const LONG_SEASONS = SEASONS.map(s => s.boss ? { ...s, turns: 2 } : s);
const seasons = () => S.practice ? PRACTICE_SEASONS : lvl(7) ? LONG_SEASONS : SEASONS;
const season = () => seasons()[S.si];
const isForest = t => ['spruce', 'pine', 'aspen', 'peat', 'grass'].includes(t.type);
// ---------- the century ----------
// A run is always ROUNDS rounds. Each round is one fire period that stands for a decade; in its winter the forest grows 10 years older.
// t.age counts decades, S.year counts rounds. Nothing ends a run early: every decade is scored, and the run ends after the last one.
// The classroom mode has 5 rounds instead of 10 (S.rounds). The climate, the crowds and the levels move along twice as fast there.
const START_YEAR = 2025, ZONE_R = 2, CLASS_ROUNDS = 5;
const classroom = () => !!S && S.rounds === CLASS_ROUNDS, live = (name, f) => Object.defineProperty(globalThis, name, { get: f });
live('ROUNDS', () => S && S.rounds || 10);
const stage = () => classroom() ? 2 * S.year - 1 : S.year;   // how far the story is, counted in the 10 rounds of a full century
const yearOf = r => START_YEAR + (r - 1) * 10;
const span = (r = S.year) => yearOf(r) + '\u2013' + yearOf(r + 1);
const climate = () => S.practice ? 0 : stage() >= (lvl(4) ? 6 : 8) ? 2 : stage() >= (lvl(4) ? 3 : 4) ? 1 : 0;   // the climate warms over the century: fire danger +1 from decade 4, +2 from decade 8
const dryness = () => S.practice ? 1 : (1 + .04 * Math.max(0, stage() - 3)) * (lvl(1) ? 1.1 : 1);        // and fire spreads a little more easily every decade from decade 4
const hotStart = () => false;
const cheb = (a, b) => { const q = hexQ(a.x, a.y) - hexQ(b.x, b.y), r = a.y - b.y; return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)); };   // distance in steps between two hexagons
// Fire physics on hexagons. SPREAD_K makes up for having 6 neighbours instead of 8, so a fire grows about as fast as on the square map.
const SPREAD_K = 1.25;
function windF(d, w) { const a = Math.min((d - w.windTo + 6) % 6, (w.windTo - d + 6) % 6); return [1 + .5 * w.ws, 1 + .25 * w.ws, 1 - .15 * w.ws, Math.max(.3, 1 - .22 * w.ws)][a]; }
const GAME = { hooks: [] };            // UI subscribes to events here
// The zones: within ZONE_R tiles of a community every fire matters; everything further out is remote forest.
const zoneCache = new WeakMap();
function zoneMap() {
  let z = zoneCache.get(S.grid);
  if (!z) { const towns = S.grid.filter(t => t.type === 'town'); z = S.grid.map(t => Math.min(99, ...towns.map(o => cheb(o, t)))); zoneCache.set(S.grid, z); }
  return z;
}
function remote(t) { return !S.practice && zoneMap()[t.y * W + t.x] > ZONE_R; }
// Standing order for stationed crews: 'zone' = only fires in or right next to the protection zone, 'all' = every fire on the map
function crewsFightAll() { return S.practice || S.policy === 'all' || has('ialead'); }
function crewFires() { const all = crewsFightAll(), z = zoneMap(); return S.grid.filter(f => f.fire > 0 && (all || z[f.y * W + f.x] <= ZONE_R + 1)); }
function emit(type, data) { for (const h of GAME.hooks) h(type, data); }
function bump() { S.ver = (S.ver || 0) + 1; }

function fuelFor(t) {   // age is in decades
  const f = FT[t.type];
  if (t.type === 'grass') return 1;
  if (t.type === 'peat') return Math.min(4, 2 + Math.floor(t.age / 4));
  if (t.type === 'town') return 2;
  if (!f.max) return 0;
  return Math.min(f.max, 1 + Math.floor(t.age / 2));
}

// ---------- map ----------
function genMap(opts = {}) {
  const nTowns = opts.towns ?? 3, avoid = opts.avoid; // avoid = {x0,y0,x1,y1}: keep new towns out of this rect
  const g = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    g.push({ x, y, type: 'spruce', origin: 'spruce', age: ri(2, 10), fuel: 0, fuel0: 0, fire: 0, seed: Math.floor(rnd() * 1e6), retard: 0, wet: 0, wetS: 0, prot: 0, zombie: 0, zFresh: 0, fresh: 0 });
  S.grid = g;
  const walk = (type, n) => { let x = ri(0, W - 1), y = ri(0, H - 1); for (let i = 0; i < n; i++) { const t = tile(x, y); t.type = type; t.origin = type; [x, y] = hexStep(x, y, ri(0, 5)); x = clamp(x, 0, W - 1); y = clamp(y, 0, H - 1); } };
  const ak = W * H / 260;
  walk('water', ri(7, 10)); walk('water', ri(5, 8)); walk('water', ri(3, 5)); if (ak > 1.3) walk('water', ri(5, 8));
  for (let pass = 0; pass < 2; pass++) for (const t of g) if (t.type === 'spruce' && nbrs(t).some(n => n.type === 'water' || (pass && n.type === 'peat')) && rnd() < .36) { t.type = 'peat'; t.origin = 'peat'; }
  for (const n of [12, 10, 8]) walk('pine', Math.round(n * ak)); for (const n of [8, 6, 5]) walk('aspen', Math.round(n * ak));
  for (const t of g) if (t.type === 'water') t.origin = 'water';
  // stands of similar age so the map reads as patches
  for (let i = 0; i < Math.round(10.5 * ak); i++) { const c = pick(g), a = ri(1, 12); for (const t of g) if (cheb(t, c) <= 2 && rnd() < .8) t.age = a + ri(-1, 1); }
  let placed = 0, tries = 0;
  while (placed < nTowns && tries < 600) {
    tries++; const x = ri(1, W - 2), y = ri(1, H - 2), t = tile(x, y);
    if (avoid && x >= avoid.x0 - 1 && x <= avoid.x1 + 1 && y >= avoid.y0 - 1 && y <= avoid.y1 + 1) continue;
    if (t.type === 'water' || g.some(o => o.type === 'town' && cheb(o, t) < 5)) continue;
    t.type = 'town'; t.origin = 'town';
    const n = nbrs(t).filter(n => n.type !== 'water'); if (n.length && rnd() < .75) { const m = pick(n); m.type = 'town'; m.origin = 'town'; }
    placed++;
  }
  for (const t of g) { t.age = Math.max(0, t.age); t.fuel = fuelFor(t); }
  if (!S.practice) { genRivers(); wildBeavers(); }
}
// ---------- beavers ----------
// A beaver pond is a water tile with t.beav = 1. It never burns, helicopters can fill a bucket there (a water bomber needs a real lake),
// and the six tiles around it catch fire half as easily. t.bage counts the decades; after two of them the young build one more pond.
const pondNear = t => t.type !== 'water' && nbrs(t).some(n => n.beav);
const canPond = t => t.fire === 0 && (isForest(t) || t.type === 'burned') && !t.crew && !t.patrol && !t.tower && !t.radioT && (!!t.riv || nbrs(t).some(n => n.type === 'water'));
function makePond(t, young) {
  for (const k of ['fuel', 'fuel0', 'bmax', 'burnt', 'rxd', 'retard', 'drop', 'wet', 'zombie', 'watch', 'watched', 'debt', 'age']) t[k] = 0;
  t.type = 'water'; t.origin = 'water'; t.beav = 1; t.bage = 0; t.byoung = young ? 1 : 0;
}
// the best site of a list, always the same one for the same land: no random numbers are used up
const pondSite = L => L.slice().sort((a, b) => a.seed - b.seed || a.y * W + a.x - b.y * W - b.x)[0];
function wildBeavers() {   // every region starts with one colony, on a river, away from homes and lakes
  const L = S.grid.filter(t => t.riv && canPond(t) && !nbrs(t).some(n => n.type === 'water' || n.type === 'town')), t = pondSite(L.filter(t => nbrs(t).length === 6 && t.y < H - 3)) || pondSite(L);
  if (t) makePond(t);
}
function beaverYears() {   // the nine years between two rounds
  for (const t of S.grid.filter(t => t.beav)) {
    if (++t.bage !== 2 || t.byoung) continue;
    const n = pondSite(S.grid.filter(o => o.riv && canPond(o) && o.type !== 'burned' && cheb(o, t) >= 2 && cheb(o, t) <= 4 && !nbrs(o).some(q => q.type === 'town' || q.type === 'water')));
    if (n) { makePond(n, 1); S.stats.kits = (S.stats.kits || 0) + 1; log(T('Young beavers left home and built a new pond.')); S.newPond = n.y * W + n.x; }
  }
}
// ---------- rivers ----------
// A river runs along the edges between tiles, never over a tile. t.riv has one bit per side d with a river, on both tiles of that side.
// S.rivers keeps every river as a list of corners [kx, ky] for the drawing: kx in half tile widths, ky in sixths of a tile height.
const CORNER = [[1, -1], [2, 1], [2, 5], [1, 7], [0, 5], [0, 1]], SIDE_C = d => [CORNER[d], CORNER[(d + 1) % 6]];   // side d runs from corner d to the next one, clockwise from the top
const riverAt = (t, d) => !!((t.riv || 0) >> d & 1);
function genRivers() {
  S.rivers = []; const key = (t, c) => (2 * t.x + (t.y & 1) + c[0]) + ',' + (6 * t.y + c[1]), V = new Map(), rim = new Map();
  const vert = k => { if (!V.has(k)) V.set(k, []); return V.get(k); };
  for (const t of S.grid) {
    if (t.type === 'water') { CORNER.forEach(c => { const k = key(t, c); if (!rim.has(k)) rim.set(k, t); }); continue; }
    for (let d = 0; d < 3; d++) {
      const n = nbrAt(t, d); if (!n || n.type === 'water' || (t.type === 'town' && n.type === 'town')) continue;
      const [a, b] = SIDE_C(d).map(c => key(t, c)), cost = 1 + rnd() * 2.2 + (t.type === 'town' || n.type === 'town' ? 1.2 : 0) + (t.type === 'peat' || n.type === 'peat' ? -.5 : 0);
      vert(a).push([b, cost, t, d]); vert(b).push([a, cost, t, d]);
    }
  }
  // the lakes, largest first
  const lakes = [], seen = new Set();
  for (const t of S.grid) if (t.type === 'water' && !seen.has(t)) { const L = [t]; seen.add(t); for (const o of L) for (const n of nbrs(o)) if (n.type === 'water' && !seen.has(n)) { seen.add(n); L.push(n); } lakes.push(L); }
  lakes.sort((a, b) => b.length - a.length); if (!lakes.length) return;
  const shore = L => L.flatMap(t => CORNER.map(c => key(t, c))).filter(k => V.has(k));
  const path = (from, goal) => {   // the cheapest way along the edges
    const D = new Map(from.map(k => [k, 0])), prev = new Map(), open = new Set(from);
    while (open.size) {
      let u = null; for (const k of open) if (u == null || D.get(k) < D.get(u)) u = k; open.delete(u);
      if (goal(u, prev.has(u))) { const out = [u]; while (prev.has(out[0])) out.unshift(prev.get(out[0])[0]); return out; }
      if (rim.has(u) && prev.has(u)) continue;   // a river that meets a lake ends there
      for (const [v, c] of V.get(u)) { const nd = D.get(u) + c; if (nd < (D.get(v) ?? 1e9)) { D.set(v, nd); prev.set(v, [u]); open.add(v); } }
    } return null;
  };
  const carve = P => {
    if (!P || P.length < 3) return false; S.rivers.push(P.map(k => k.split(',').map(Number)));
    for (let i = 1; i < P.length; i++) { const e = V.get(P[i - 1]).find(o => o[0] === P[i]); e[2].riv = (e[2].riv || 0) | 1 << e[3]; const n = nbrAt(e[2], e[3]); n.riv = (n.riv || 0) | 1 << (e[3] + 3) % 6; } return true;
  };
  const lakeOf = new Map(); lakes.forEach((L, i) => L.forEach(t => lakeOf.set(t, i)));
  const joined = new Set([0]), most = W * H > 340 ? 4 : 3;
  for (let i = 0; i < most && joined.size < lakes.length; i++) {   // from the lakes that already hang together to the nearest one that does not
    const P = path(shore(lakes.filter((L, j) => joined.has(j)).flat()), k => rim.has(k) && !joined.has(lakeOf.get(rim.get(k)))); if (!P) break;
    joined.add(lakeOf.get(rim.get(P[P.length - 1]))); carve(P);
  }
  // and one river leaves the map, on a side far from the largest lake
  const c = lakes[0].reduce((a, t) => [a[0] + t.x / lakes[0].length, a[1] + t.y / lakes[0].length], [0, 0]), far = [[c[0] / W, ([x]) => x <= 1], [1 - c[0] / W, ([x]) => x >= 2 * W], [c[1] / H, ([, y]) => y <= 1], [1 - c[1] / H, ([, y]) => y >= 6 * H - 1]].sort((a, b) => b[0] - a[0])[rnd() < .7 ? 0 : 1][1];
  const edge = k => far(k.split(',').map(Number)), src = shore(lakes[0]).filter(k => !edge(k));
  if (src.length) carve(path(src, (k, moved) => moved && edge(k)));
}
// Fire at a river: a low fire stops at the water. Intense and crown fires throw burning embers across, with or across the wind, but less easily than they spread over land.
const RIVER_JUMP = [0, 0, .3, .6];
function riverK(b, d, w) { const a = Math.min((d - w.windTo + 6) % 6, (w.windTo - d + 6) % 6); return w.ws && a > 1 ? 0 : RIVER_JUMP[b.fire]; }

const sizeK = () => Math.pow(W * H / (MAP_START[0] * MAP_START[1]), 0.6);

// ---------- weather & ignition markers ----------
const hot = () => S.boss === 'heat' || S.boss === FINAL_BOSS, parched = () => S.boss === 'drought' || S.boss === FINAL_BOSS;   // the last boss is both at once
function bossMod() { const b = S.boss; return (hot() ? 2 : parched() ? 1 : 0) + (b && S.hardBoss ? 1 : 0); }
function genWeather(prev) {
  const s = season();
  const fwi = clamp(s.fwi + climate() + bossMod() + ri(-1, 1), 0, 4);
  const windTo = S.seasonWind ?? ri(0, 5);   // one wind direction per season, so fuel breaks can be planned against it
  const ws = clamp(ri(0, 2) + (fwi >= 3 ? 1 : 0), 0, 3);
  const base = hot() ? 25 : parched() ? 20 : { spring: 10, summer: 22, autumn: 15 }[s.k];   // the autumn season is late summer: cooler, unless a boss brings the heat back
  return { fwi, windTo, ws, temp: base + fwi * 3 + ri(-2, 2), rh: clamp(65 - fwi * 11 + ri(-5, 5), 12, 95) };
}
function burnable(t) { return t.fire === 0 && flam(t) > 0 && t.fuel > 0; }
function nearTown(t, d = 2) { return zoneMap()[t.y * W + t.x] <= d; }
const crowd = () => S.practice ? 0 : CROWD.filter(y => stage() >= y).length;   // more people live and camp at the forest edge as the century goes on
function genMarkers() {
  const s = season(), m = [];
  if (s.plan) { S.markers = []; return; }   // nothing ignites while you plan; the first summer turn is rolled now but its markers only show once summer starts
  if (S.preview && S.turn === 1) { S.markers = S.preview.m; S.preview = null; return; }
  const land = S.grid.filter(t => burnable(t) && t.type !== 'town');
  const nt = land.filter(t => nearTown(t));
  let nl = Math.round((ri(...s.light) + climate()) * sizeK());
  if (has('lightres')) nl = Math.max(0, nl - 1); if (lvl(2)) nl++;
  const nh = Math.max(0, Math.round((ri(...s.human) + Math.floor(climate() / 2) + crowd()) * sizeK()) - S.humanMod - (perk('community', 1) ? 1 : 0));
  const used = new Set();
  const add = (arr, kind) => { const c = arr.filter(t => !used.has(t)); if (!c.length) return; const t = pick(c); used.add(t); m.push({ x: t.x, y: t.y, kind }); };
  // lightning prefers remote tiles
  const remote = land.filter(t => !nearTown(t, 3));
  for (let i = 0; i < nl; i++) add(remote.length ? remote : land, 'lightning');
  for (let i = 0; i < nh; i++) add(nt.length ? nt : land, 'human');
  if (S.boss === 'arson') for (let i = 0; i < 2 + bossTier(); i++) add(nt.length ? nt : land, 'arson');
  if (hot()) for (let i = 0; i < bossTier(); i++) add(remote.length ? remote : land, 'lightning');   // heat storms: extra strikes
  if (S.boss && S.hardBoss) add(remote.length ? remote : land, 'lightning');   // a hard boss brings one more strike
  S.markers = m;
}
// During spring planning, roll the first fire-season turn now so players can plan against it
function makePreview() {
  const si = S.si, boss = S.boss;
  S.si = si + 1; S.boss = !S.practice && seasons()[si + 1] && seasons()[si + 1].boss ? nextBoss() : null;
  const w = genWeather(null); S.preview = { w, m: [] }; genMarkers(); S.preview.m = S.markers;
  S.si = si; S.boss = boss;
}
function igniteChance(t, kind) {
  if (!burnable(t)) return 0;
  if (S.forceIgnite || kind === 'arson') return 1;   // an arsonist does not give up: only a patrol stops these
  const w = season().plan && S.preview ? S.preview.w : S.weather;
  // the marker says a strike or a careless spark WILL land here; the chance is whether the fuel on the ground catches.
  // Less fuel (young stand, prescribed burn, fuel break) or wetter fuel means a lower chance
  const fuelK = t.type === 'town' ? .8 : Math.min(1, .15 + .17 * t.fuel) * (t.rxd > 0 ? .5 : 1);
  let c = (kind === 'lightning' ? 0.5 : 0.65) * DRY[w.fwi] * Math.max(.3, flam(t)) * fuelK + 0.04;
  if (kind === 'lightning' && has('lightres')) c *= .75;
  if (superNear(t)) c *= .5;   // a super lookout spots smoke within minutes: most new starts are caught
  return clamp(c, 0, 1);
}

// ---------- fire physics ----------
function flam(t) {
  let f = FT[t.type].flam;
  if (t.type === 'peat' && t.wet > 0) return 0;   // rewetted peat cannot burn at all until it dries out again (5 years)
  if (t.type === 'peat') { if (parched()) f *= 2; if (has('peatsci')) f *= .5; if (lvl(5)) f *= 1.5; if (t.wet) f *= .25; }
  if (t.wetS) f *= .3;
  if (pondNear(t)) f *= .5;   // wet ground around a beaver pond
  if (t.retard > 0) f *= .15;
  if (guarded(t)) f *= .5;
  if (t.type === 'town' && t.prot) f *= .2;
  return f;
}
function capFor(t) {
  if (t.type === 'peat') return parched() ? 2 : 1;
  if (t.type === 'aspen') return has('ecolog') ? 1 : 2;
  if (FT[t.type].crown && t.fuel >= 4 && !(t.rxd > 0) && !t.watch && !youngNear(t)) return 3;   // no crown fire while the understorey is gone after a prescribed burn, or under watch
  return 2;
}
function ignite(t, str) {
  if (t.fire > 0) { t.fire = Math.min(capFor(t), t.fire + 1); return true; }
  if (!burnable(t)) return false;
  t.fire = Math.min(capFor(t), str); t.isNew = 1;
  if (!t.fuel0) t.fuel0 = t.fuel;
  if (FT[t.type].note && !S.practice) note(FT[t.type].note);
  return true;
}
function spreadStep() {
  const w = S.weather, burning = S.grid.filter(t => t.fire > 0);
  for (const t of S.grid) t.isNew = 0;
  for (const b of burning) {
    for (let d = 0; d < 6; d++) {
      const n = nbrAt(b, d); if (!n || n.fire > 0 || !burnable(n)) continue;
      const p = .11 * SPREAD_K * b.fire * flam(n) * Math.min(1, (n.fuel + 1) / 4) * DRY[w.fwi] * dryness() * windF(d, w), river = riverAt(b, d);
      if (rnd() < (river ? p * riverK(b, d, w) : p)) { ignite(n, 1); if (river) { S.events.push({ type: 'spot', x: n.x, y: n.y, from: [b.x, b.y], dist: 1, river: 1 }); note('spot'); S.ys.crossed = (S.ys.crossed || 0) + 1; log(T(b.fire === 3 ? 'A crown fire throws embers over the river and starts a new fire on the other side.' : 'An intense fire throws embers over the river and starts a new fire on the other side.')); } }
    }
    // spotting: embers jump downwind. Intense fires reach 2 tiles, crown fires 2-3 (3 in strong wind)
    const sp = b.fire === 3 ? .14 + .12 * w.ws : b.fire === 2 && w.ws >= 2 ? .05 + .03 * w.ws : 0;
    if (sp && rnd() < sp) {
      const dist = b.fire === 3 ? (w.ws >= 2 ? ri(2, 3) : 2) : 2;
      const [tx, ty] = hexStep(b.x, b.y, w.windTo, dist);
      if (inb(tx, ty)) { const n = tile(tx, ty); if (burnable(n)) { ignite(n, 1); S.events.push({ type: 'spot', x: n.x, y: n.y, from: [b.x, b.y], dist }); note('spot'); log(T(b.fire === 3 ? 'Embers from a crown fire jump {n} km downwind and start a spot fire.' : 'Embers from an intense fire jump {n} km downwind and start a spot fire.', { n: dist })); } }
    }
  }
  let crownShown = false;
  for (const b of burning) {
    const before = b.fire;
    if (w.fwi >= 2 && b.fuel >= 2) b.fire = Math.min(capFor(b), b.fire + 1);
    else if (w.fwi === 0) b.fire = Math.max(0, b.fire - 1);
    if (b.fire === 3 && before < 3) { note('crown'); if (!crownShown) { crownShown = true; S.events.push({ type: 'crown', x: b.x, y: b.y }); } }
  }
  return burning;
}
// Fire "intents": the chance that each unburned tile catches from its burning neighbours when this turn ends.
// Same numbers as spreadStep, so players see the threat before it happens.
function spreadForecast(min = .2) {
  const w = S.weather; if (!w || season().plan) return [];
  const p = new Map();
  for (const b of S.grid) if (b.fire > 0) for (let d = 0; d < 6; d++) {
    const n = nbrAt(b, d); if (!n || n.fire > 0 || !burnable(n) || riverAt(b, d)) continue;   // over a river only embers can go: spotForecast
    const q = .11 * SPREAD_K * b.fire * flam(n) * Math.min(1, (n.fuel + 1) / 4) * DRY[w.fwi] * dryness() * windF(d, w);
    p.set(n, 1 - (1 - (p.get(n) || 0)) * (1 - Math.min(1, q)));
  }
  return [...p].filter(([, q]) => q >= min).map(([t, q]) => ({ t, p: q }));
}
// home tiles that may catch fire when this turn ends, from a neighbour or from embers
function homesAtRisk() { return [...spreadForecast(.05), ...spotForecast()].filter((o, i, a) => o.t.type === 'town' && a.findIndex(q => q.t === o.t) === i); }
// Embers: tiles that a spot fire could land on when this turn ends (same rule as spreadStep)
function spotForecast() {
  const w = S.weather; if (!w || season().plan) return [];
  const out = new Map();
  for (const b of S.grid) {
    if (!b.fire) continue;
    if (b.riv && b.fire >= 2) for (let d = 0; d < 6; d++) if (riverAt(b, d)) {   // embers over the river, same numbers as spreadStep
      const n = nbrAt(b, d); if (!n || n.fire > 0 || !burnable(n)) continue;
      const q = .11 * SPREAD_K * b.fire * flam(n) * Math.min(1, (n.fuel + 1) / 4) * DRY[w.fwi] * dryness() * windF(d, w) * riverK(b, d, w); if (q < .02) continue;
      out.set(n, { t: n, p: 1 - (1 - ((out.get(n) || {}).p || 0)) * (1 - Math.min(1, q)), from: b });
    }
    const fire = b.fire === 2 && w.fwi >= 2 && b.fuel >= 2 && capFor(b) === 3 ? 3 : b.fire;   // a fire about to crown throws embers like a crown fire
    const sp = fire === 3 ? .14 + .12 * w.ws : fire === 2 && w.ws >= 2 ? .05 + .03 * w.ws : 0;
    if (!sp) continue;
    const dists = fire === 3 && w.ws >= 2 ? [2, 3] : [2];
    for (const dist of dists) {
      const [tx, ty] = hexStep(b.x, b.y, w.windTo, dist);
      if (!inb(tx, ty)) continue; const n = tile(tx, ty); if (!burnable(n) || n.fire) continue;
      const q = sp / dists.length; out.set(n, { t: n, p: 1 - (1 - ((out.get(n) || {}).p || 0)) * (1 - q), from: b });
    }
  }
  return [...out.values()];
}
// Fires that will flare into crown fire when this turn ends (strength 2 in heavy conifer, dry weather)
function crownForecast() {
  const w = S.weather; if (!w || season().plan || w.fwi < 2) return [];
  return S.grid.filter(t => t.fire === 2 && t.fuel >= 2 && capFor(t) === 3);
}
// pyroCb outlook: the biggest group of touching crown fires once the forecast crown fires have flared up
function pyroOutlook() {
  const soon = new Set([...S.grid.filter(t => t.fire === 3), ...crownForecast()]);
  const seen = new Set(); let best = [];
  for (const t of soon) {
    if (seen.has(t)) continue; const grp = [], q = [t]; seen.add(t);
    while (q.length) { const c = q.pop(); grp.push(c); for (const n of nbrs(c)) if (soon.has(n) && !seen.has(n)) { seen.add(n); q.push(n); } }
    if (grp.length > best.length) best = grp;
  }
  return best;
}
// where each stationed crew will walk when the turn ends (same rule as crewTurn)
function crewPlan() {
  const fires = crewFires(), out = [];
  if (!fires.length) return out;
  const taken = new Set(S.grid.filter(t => t.crew));
  for (const t0 of S.grid.filter(t => t.crew && t.fire === 0)) {
    const goal = fires.slice().sort((a, b) => cheb(a, t0) - cheb(b, t0))[0], path = [t0];
    let t = t0;
    for (let i = crewSteps(t0); i > 0 && t.fire === 0; i--) {   // same multi-step march as crewTurn
      const steps = nbrs(t).filter(n => n.type !== 'water' && n.fire < 3 && !taken.has(n)).sort((a, b) => cheb(a, goal) - cheb(b, goal));
      if (!(steps.length && cheb(steps[0], goal) < cheb(t, goal))) break;
      taken.delete(t); t = steps[0]; taken.add(t); path.push(t);
    }
    if (t !== t0) out.push({ from: t0, to: t, path });
  }
  return out;
}
// The boss opening is planned one season ahead and shown on the map, so the player can prepare for it
function planBoss(chosen) {
  S.bossPlan = null;
  if (S.practice) return;
  if (seasonsToBoss() !== 1) return;
  if (!chosen && !S.bossChoice) { S.bossChoice = { b: dueBoss(), hard: 0 }; emit('bossPick'); }
  const b = nextBoss(), land = S.grid.filter(t => burnable(t) && t.type !== 'town' && !t.fire);
  const far = land.filter(t => !nearTown(t, 3) && isForest(t)), tiles = [];
  if (b === 'heat' || b === FINAL_BOSS) { const c = (far.length ? far : land).slice(); for (let i = 0; i < bossTier() && c.length; i++) tiles.push(c.splice(Math.floor(rnd() * c.length), 1)[0]); }
  if (b === 'drought' || b === FINAL_BOSS) { const peat = land.filter(t => t.type === 'peat' && !t.wet); const c = (peat.length > bossTier() ? peat : peat.concat(far)).slice(); for (let i = 0; i < 1 + bossTier() && c.length; i++) tiles.push(c.splice(Math.floor(rnd() * c.length), 1)[0]); }
  if (b === 'arson') { const nt = land.filter(t => nearTown(t)); const t = planned(0, () => pick(nt.length ? nt : land)); if (t) tiles.push(t); }
  S.bossPlan = { boss: b, tiles: tiles.map(t => [t.x, t.y]) };
}
// Bosses come back stronger: after all three have appeared, the next round is level II, then III, ...
function bossTier() { return (S.year === ROUNDS && !S.practice ? 2 : Math.min(4, 1 + Math.floor((S.bossN || 0) / BOSS_ORDER.length))) + (lvl(8) ? 1 : 0); }   // the last boss hits with two forces of level II
const ROMAN = ['', '', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];
function dueBoss(n = S.bossN || 0) { return S.year === ROUNDS && !S.practice ? FINAL_BOSS : S.bossSeq && S.bossSeq[n] || BOSS_ORDER[n % BOSS_ORDER.length]; }   // every three decades bring all three bosses, in an order that differs per landscape
function bossName(b) { if (b === FINAL_BOSS) return BOSSES[b].name; const n = bossTier(); return BOSSES[b].name + (ROMAN[n] ?? ' ' + n); }
function planned(i, fallback) {   // the boss tile that was shown last season, if it can still burn
  const p = S.bossPlan && S.bossPlan.boss === S.boss && S.bossPlan.tiles[i];
  if (p) { const t = tile(p[0], p[1]); if (burnable(t) && !t.fire && t.type !== 'town') return t; }
  return fallback();
}
function burnStep(burning) {
  for (const b of burning) {
    if (b.fire === 0 || b.type === 'town') continue;
    b.bmax = Math.max(b.bmax || 0, b.fire);   // how hard this tile burned this decade: decides what grows back and how much carbon is lost
    b.fuel -= b.type === 'peat' ? .34 : b.fire >= 2 ? 1 : .5;
    if (b.fuel <= 0) { b.fire = 0; b.fuel = 0; b.type = 'burned'; b.fresh = 1; }
  }
}

// ---------- run / turns ----------
const newYs = () => ({ wild: 0, rx: 0, far: 0, peat: 0, crown: 0, homes: 0, clear: 0, lost: {}, carb: {} });
function newRun(opts = {}) {
  S = null; const code = opts.practice ? null : opts.code || newCode();
  S = { practice: !!opts.practice, year: opts.practice ? 0 : 1, si: 0, turn: 0, hp: 100, maxHp: 100, energy: 0, maxEnergy: 3, deck: [], draw: [], hand: [], discard: [], played: [], exhaust: [],
    grid: [], weather: null, next: null, markers: [], allies: [], humanMod: 0, wave: 1, seen: {}, notes: [], logs: [], boss: null, charge: 0, iaFree: 0,
    diff: DIFFS[opts.diff] ? opts.diff : 'medium', stats: { burned: 0 }, ys: newYs(), allyQ: Object.keys(ALLIES), passed: [], policy: 'zone', council: 0, film: [], hist: [], events: [], ver: 1, modal: null, orient: 0, code, rs: code == null ? null : hash3(code, 0, 0), tn: 0, lvl: opts.practice ? 0 : opts.lvl || 0, daily: opts.daily || 0, tr: {}, stars: 0, goals: [], goal: null, mapW: MAP_START[0], mapH: MAP_START[1], mode: 'century', rounds: opts.rounds === CLASS_ROUNDS ? CLASS_ROUNDS : 10 };
  shuffle(S.allyQ);
  if (!S.practice) { S.bossSeq = []; while (S.bossSeq.length < ROUNDS) S.bossSeq.push(...shuffle(BOSS_ORDER.slice())); if (S.bossSeq[0] === 'arson') [S.bossSeq[0], S.bossSeq[1]] = [S.bossSeq[1], S.bossSeq[0]]; }   // the arsonist never comes first: that is hard to face with a starting deck
  S.deck = (opts.practice ? PRACTICE_DECK : lvl(3) ? START_DECK.slice(0, -1) : START_DECK).map(k => ({ id: uid++, k }));
  if (S.practice) setMapSize(...MAP_START); else setMapSize(...DIFFS[S.diff].size);
  S.mapW = W; S.mapH = H;
  genMap(S.practice ? {} : { towns: DIFFS[S.diff].towns });
  if (!S.practice) S.film.push(filmFrame());
  if (!opts.noStart) startSeason();
}
// Every boss opens with a signature moment before you act, so a one-turn boss is felt right away
const PYRO_AT = 2;   // touching crown-fire tiles needed for a fire to build its own thunderstorm (pyroCb)...
const PYRO_RING = 2; // ...plus at least this many intense fires (strength 2+) right around them
function pyroRing(cl) { const set = new Set(cl); return S.grid.filter(t => !set.has(t) && t.fire >= 2 && cl.some(c => cheb(c, t) <= 1)).length; }
function pyroReady(cl) { return cl.length >= PYRO_AT && (pyroRing(cl) >= PYRO_RING || cl.length >= 3); }
// largest group of touching crown fires (strength 3) on the map
function crownCluster() {
  const seen = new Set(); let best = [];
  for (const t of S.grid) {
    if (t.fire !== 3 || seen.has(t)) continue;
    const grp = [], q = [t]; seen.add(t);
    while (q.length) { const c = q.pop(); grp.push(c); for (const n of nbrs(c)) if (n.fire === 3 && !seen.has(n)) { seen.add(n); q.push(n); } }
    if (grp.length > best.length) best = grp;
  }
  return best;
}
function bossOpening() {
  const land = S.grid.filter(t => burnable(t) && t.type !== 'town' && !t.fire);
  const far = land.filter(t => !nearTown(t, 3) && isForest(t));
  if (hot()) {   // everything already burning flares up in the heat
    let n = 0; for (const t of S.grid) if (t.fire > 0 && t.fire < capFor(t)) { t.fire++; n++; }
    for (let i = 0; i < bossTier(); i++) { const t = planned(i, () => pick((far.length ? far : land).filter(t => !t.fire))); if (t) { ignite(t, 2); S.events.push({ type: 'lightning', x: t.x, y: t.y }); } }
    log(T('The heat settles in: fires flare up, and a hot, dry storm starts new fire.'));
  }
  if (parched()) {   // dry lightning hits peat that the drought has dried out deep down, and it catches
    const peat = land.filter(t => t.type === 'peat' && !t.wet);
    for (let i = 0, j = hot() ? bossTier() : 0; i < 1 + bossTier(); i++) { const c = (peat.some(t => !t.fire) ? peat : far).filter(t => !t.fire); if (!c.length) break; const t = planned(i + j, () => pick(c)); ignite(t, 2); S.events.push({ type: 'lightning', x: t.x, y: t.y }, { type: 'smoulder', x: t.x, y: t.y }); }
    log(T('Dry lightning hits peat that the drought has dried out deep down, and it catches.'));
  }
  if (S.boss === 'arson') {   // the first fire is already lit when the season opens
    const nt = land.filter(t => nearTown(t)); const t = planned(0, () => pick(nt.length ? nt : land));
    if (t) { ignite(t, 2); S.events.push({ type: 'arson', x: t.x, y: t.y }); }
    log(T('The arsonist strikes before dawn: a fire is already burning near a community, and more are coming.'));
  }
}
function startSeason() {
  const s = season(); S.tn = (S.tn || 0) + 1; reseed(1);
  S.events = [];
  if (S.practice || S.seasonWind == null || (s.k === 'spring' && (S.year - 1) % WIND_YEARS === 0)) S.seasonWind = ri(0, 5);   // prevailing wind holds for several years
  if (s.k === 'summer') note('fwi');   // fire danger is introduced when fire season really starts
  S.boss = bossSeason(S.si, S.year) ? nextBoss() : null;
  S.hardBoss = S.boss && S.bossChoice ? S.bossChoice.hard : 0; if (S.boss) S.bossChoice = null;
  S.turn = 0; S.charge = 0;
  // the deck flows through the whole year: it is only reshuffled (and used-up cards come back) when a year starts
  if (S.si === 0 || !S.draw.length && !S.discard.length) {
    const cards = shuffle(S.deck.map(c => ({ ...c })));
    S.draw = cards.filter(c => !c.nw).concat(cards.filter(c => c.nw)); S.discard = []; S.played = []; S.exhaust = [];
    for (const c of S.deck) c.nw = 0;
  }
  S.hand = [];
  if (S.boss) {
    if (parched()) for (const t of S.grid) if (isForest(t)) t.fuel = Math.min(FT[t.type].max || 4, t.fuel + 1);
    note(BOSSES[S.boss].note);
    S.events.push({ type: 'boss', boss: S.boss });
    bossOpening();
  }
  S.bossPlan = null; planBoss();
  if (s.k === 'spring') { for (const t of S.grid) t.zombie = 0; if (S.btw && S.year > 1) wakeZombies(S.btw.wake); }
  if (s.k === 'spring' && has('keeper')) { S.grid.filter(t => isForest(t) && t.type !== 'grass' && !(t.rxd > 0) && nearTown(t, 3)).sort((a, b) => b.fuel - a.fuel).slice(0, 3).forEach(underburn); S.ys.rx += 3; log(T('A cultural burn near the communities clears the forest floor on 3 tiles.')); }
  S.weather = null; S.next = s.plan || S.practice ? null : S.preview ? S.preview.w : S.next;   // the forecast from last turn comes true
  if (s.plan) { S.preview = null; makePreview(); }
  log(S.practice ? T('Practice year, {s} begins.', { s: s.name }) : T('{y}, {s} begins (decade {n} of {m}).', { y: span(), s: s.name, n: S.year, m: ROUNDS }));
  if (s.k === 'spring' && !S.practice && !S.goal) { if (S.year === 1 || S.year === ROUNDS) setGoal(S.year === 1 ? 'camp' : 'last'); else { S.goalOpts = goalChoices(); emit('goalPick'); } }   // the first goal is given, so there is one choice less at the start. The last one is about what you leave behind
  emit('season', s.k);
  startTurn();
}
// Energy per turn (like Slay the Spire): refilled every turn, unspent energy is lost, so waiting is never free.
function energyMax() { return 3 + (sizeK() >= 1.3 ? 1 : 0) + (sizeK() >= 1.6 ? 1 : 0); }
// what a turn gives you, with the gains and prices of your experts
function budgetNow() { return Math.max(1, energyMax() + (has('manager') ? 1 : 0) + (perk('intel', 3) ? 1 : 0) + (perk('community', 3) && S.hp >= 80 ? 1 : 0) - (lvl(6) && season().plan ? 1 : 0) - (has('lightres') && season().plan ? 1 : 0) - (has('remote') && S.si === 2 ? 1 : 0)); }
function drawNow() { const f = S.weather.fwi; return HAND_MAX + (has('remote') ? 1 : 0) + (perk('intel', 2) ? 1 : 0) + (perk('intel', 1) && season().plan ? 1 : 0) + (perk('community', 3) && S.hp >= 80 ? 1 : 0) + pw('model') + (has('forecaster') && !season().plan ? (f >= 3 ? 1 : f <= 1 ? -1 : 0) : 0) - (has('smartco') && season().plan ? 1 : 0); }
function nextBoss() { return S.bossChoice ? S.bossChoice.b : dueBoss(); }
function altBoss() { const b = dueBoss(); return b === FINAL_BOSS ? b : BOSS_ORDER[(BOSS_ORDER.indexOf(b) + 1) % BOSS_ORDER.length]; }
// the player chooses next season's boss: the standard one, or a harder one with a better reward
function chooseBoss(hard) { S.bossChoice = { b: hard ? altBoss() : dueBoss(), hard: hard ? 1 : 0 }; planBoss(1); if (S.next && S.turn >= season().turns) S.next = nextWeather(); bump(); }
// how many seasons until the next boss season (0 = this season is a boss)
function bossSeason(si, year) { return !S.practice && !!(seasons()[si] && seasons()[si].boss); }
function seasonsToBoss() { const ss = seasons(); for (let i = 0; i < 12; i++) { if (S.year + Math.floor((S.si + i) / ss.length) > ROUNDS && !S.practice) return 99; if (bossSeason((S.si + i) % ss.length, S.year + Math.floor((S.si + i) / ss.length))) return i; } return 99; }
function pw(k) { return (S.pw && S.pw[k]) || 0; }   // how many copies of a Plan are active this year
// the weather of the next turn, also when that turn opens the next season. null: no more turns this decade.
function nextWeather() {
  if (S.turn < season().turns) return genWeather();
  if (season().plan) return S.preview ? S.preview.w : null;
  if (S.practice || !seasons()[S.si + 1]) return null;
  const { si, boss, hardBoss } = S; S.si++; S.boss = bossSeason(S.si, S.year) ? nextBoss() : null; S.hardBoss = S.boss && S.bossChoice ? S.bossChoice.hard : 0;
  const w = genWeather(); Object.assign(S, { si, boss, hardBoss }); return w;
}
function startTurn() {
  S.turn++; S.tn = (S.tn || 0) + 1; reseed(2);
  S.weather = S.next || genWeather(S.weather);
  S.next = nextWeather();
  if (S.pyroWind) { S.weather.ws = 3; S.weather.windTo = S.pyroWind - 1; S.pyroWind = 0; }
  if (S.weather.ws >= 2 && !season().plan) note('wind');
  S.energy = budgetNow();
  S.evac = 0;
  S.iaFree = has('ialead') ? 1 : 0; for (const t of S.grid) t.dousedT = 0; S.sel = null; S.pending = null;
  S.airFree = 0; S.airN = 0; S.swaps = 0; S.prevFree = 0; S.playsT = 0; S.noSmoke = 0;
  genMarkers();
  draw(drawNow());
  if (!S.practice && S.year === 1 && season().k === 'summer' && !S.hand.some(c => c.k === 'bomber')) {   // first summer: a Water Bomber on loan in every hand, so a new fire can always be answered
    S.hand.push({ id: uid++, k: 'bomber', loan: 1 });
    log(T('The province lends you a Water Bomber for this turn (first summer only).'));
  }
  bump();
  emit('turnStart', S.turn);
}
// Cards you play lie aside in S.played until you end the turn, so a reshuffle in the middle of a turn never brings them back.
// Every play therefore uses up one of the cards you have this turn, and no mix of draw cards and discounts can go on forever.
function draw(n) {
  for (let i = 0; i < n; i++) {
    if (!S.draw.length) { if (!S.discard.length) { if (S.played && S.played.length) log(T('No more cards to draw this turn: the cards you played come back when you end the turn.')); break; } S.draw = shuffle(S.discard); S.discard = []; }
    if (S.hand.length >= HAND_MAX + 2 + (perk('intel', 2) ? 1 : 0) + (perk('community', 3) ? 1 : 0) + (has('remote') ? 1 : 0) + pw('model') + (has('forecaster') ? 1 : 0)) break;
    S.hand.push(S.draw.pop());
  }
}
function endTurn() {
  if (S.over || S.modal || S.await) return;
  S.discard.push(...(S.played || []), ...S.hand.filter(c => !CARDS[c.k].token && !c.loan)); S.played = []; S.hand = []; S.sel = null; S.pending = null;
  S.events = []; reseed(3);
  if (season().plan) {   // planning turns: nothing spreads or ignites (zombie fires only smoulder), but stationed crews still march
    crewTurn(); bump(); emit('turnEnd', S.events);
    if (S.turn >= season().turns) endSeason(); else startTurn();
    return;
  }
  const burning = spreadStep();
  let lightningShown = 0;
  for (const m of S.markers) {
    const t = tile(m.x, m.y);
    if (rnd() < igniteChance(t, m.kind)) {
      const pt = S.grid.find(o => o.patrol && (o.dousedT || 0) < 1 + (perk('crew', 2) ? 1 : 0) + (radioNear(o) ? 1 : 0) + (o.patrolUp ? 1 : 0) + (lookoutNear(o) ? 1 : 0) && cheb(o, t) <= patrolR(o));
      if (pt) {   // the patrol runs over with buckets and drowns the new start
        pt.dousedT = (pt.dousedT || 0) + 1; S.stats.doused = (S.stats.doused || 0) + 1; S.ys.doused = (S.ys.doused || 0) + 1; if (perk('crew', 3)) S.ys.good = (S.ys.good || 0) + 1;
        S.events.push({ type: 'douse', x: t.x, y: t.y, from: [pt.x, pt.y], kind: m.kind });
        log(T(m.kind === 'lightning' ? 'Your ground patrol catches a new lightning fire and puts it out with buckets.' : 'Your ground patrol catches a new human-caused fire and puts it out with buckets.'));
        continue;
      }
      ignite(t, m.kind === 'arson' || hotStart() ? 2 : 1);
      note(m.kind === 'lightning' ? 'lightning' : m.kind === 'arson' ? 'arson' : 'human');
      if (m.kind === 'lightning') { if (lightningShown++ < 2) S.events.push({ type: 'lightning', x: m.x, y: m.y }); log(T('Lightning starts a fire.')); }
      else { S.events.push({ type: m.kind, x: m.x, y: m.y }); log(T(m.kind === 'arson' ? 'A fire is deliberately lit near a community.' : 'A human-caused fire starts near a community.')); }
    } else if (m.kind === 'lightning') log(T('A lightning strike fizzles out.'));
  }
  S.forceIgnite = 0;
  S.markers = [];
  crewTurn();
  // action, then reaction: each crew response plays right after the new fire it answers
  for (const a of S.events.filter(e => e.type === 'crewact')) {
    const i = S.events.findIndex(e => ['lightning', 'human', 'arson', 'spot'].includes(e.type) && cheb(e, a) <= 1);
    if (i < 0) continue;
    const mv = S.events.find(e => e.type === 'crewmove' && e.x === a.x && e.y === a.y);   // a crew that marched in first walks there before it attacks
    const ig = S.events[i], pair = mv ? [mv, a] : [a]; a.react = ig.type;
    for (const e of pair) S.events.splice(S.events.indexOf(e), 1);
    S.events.splice(S.events.indexOf(ig) + 1, 0, ...pair);
  }
  // pyroCb: not a boss but a consequence. When enough crown fire burns in one place, the fire builds its own thunderstorm
  const cl = crownCluster(); S.charge = cl.length;
  if (pyroReady(cl)) {
    const near = S.grid.filter(t => burnable(t) && !t.fire && cl.some(f => cheb(f, t) <= 3)), hits = [];
    for (let i = 0; i < 3 && near.length; i++) { const t = near.splice(Math.floor(rnd() * near.length), 1)[0]; ignite(t, 1); hits.push([t.x, t.y]); }
    S.pyroWind = ri(1, 6);
    const c = cl.reduce((a, t) => [a[0] + t.x, a[1] + t.y], [0, 0]);
    S.events.push({ type: 'pyrocb', x: Math.round(c[0] / cl.length), y: Math.round(c[1] / cl.length), hits });
    S.stats.pyrocb = (S.stats.pyrocb || 0) + 1;
    note('pyrocb'); log(T('PyroCb! {n} touching crown fires and the intense fire around them made their own thunderstorm: 3 strikes and violent winds.', { n: cl.length }));
  }
  // damage
  let dmg = 0; const hitTowns = [];
  for (const t of S.grid) if (t.type === 'town' && t.fire > 0) {
    const d = Math.ceil(HOME_HIT * t.fire * (has('smartco') ? .6 : 1) * Math.pow(.85, S.council || 0) / (t.prot ? 2 : 1));
    dmg += d; if (d) { hitTowns.push([t.x, t.y, d]); S.ys.homes++; }
    t.fire = 0;
  }
  if (S.evac) dmg = 0; else if (pw('eplan')) dmg = Math.ceil(dmg / 2);
  if (S.practice) dmg = Math.ceil(dmg / 2);
  // smoke drifts in from every fire on the map: a few fires do no harm, big and smouldering ones do
  const nb = smokeLoad(), smoke = S.noSmoke || pw('shelter') ? 0 : Math.floor(nb * (has('health') ? .5 : 1) * (perk('community', 2) ? .5 : 1));
  if (smoke) note('smoke');
  const total = dmg + smoke; S.hp = Math.max(0, S.hp - total); lost('town', dmg); lost('smoke', smoke); S.ys.dmg = (S.ys.dmg || 0) + total;
  if (S.crewLoss) { S.hp = Math.max(0, S.hp - S.crewLoss); lost('crew', S.crewLoss); S.events.push({ type: 'hurt', d: S.crewLoss, label: 'crew lost' }); S.crewLoss = 0; }
  for (const [x, y, d] of hitTowns) S.events.push({ type: 'town', x, y, d });
  if (dmg || smoke) log(T('Fire reaches communities ({d}) and smoke spreads ({s}).', { d: dmg, s: smoke }) + ' ' + T('Community health: -{n}.', { n: total }));
  if (total > 0) S.events.push({ type: 'hurt', d: total });
  burnStep(burning);
  for (const t of S.grid) { if (!t.fire) t.watch = 0; if (t.retard > 0 && --t.retard === 0) t.drop = 0; if (S.turn >= 1 && t.zFresh && t.fire === 0) t.zFresh = 0; }
  S.ys.maxF = Math.max(S.ys.maxF || 0, S.grid.filter(t => t.fire > 0).length); S.ys.acts = (S.ys.acts || 0) + S.events.filter(e => e.type === 'crewact').length; checkGoal();
  bump();
  emit('turnEnd', S.events);
  if (S.turn >= season().turns) endSeason(); else startTurn();
}
function smokeLoad() { return Math.max(0, S.grid.reduce((a, t) => a + (t.fire > 0 ? t.type === 'peat' ? 1.5 : t.fire === 3 ? 1.5 : 1 : 0), 0) / sizeK() - 6) / 5; }
function lost(src, n) { if (n > 0) { S.ys.lost[src] = (S.ys.lost[src] || 0) + n; const h = S.stats.hp = S.stats.hp || {}; h[src] = (h[src] || 0) + n; } }   // where HP went, for the end-of-run review
function endSeason() {
  const s = season();
  if (s.plan) {
    if (S.year === 1 && !S.practice && !S.firstPick) { S.firstPick = 1; S.await = 1; emit('reward', 'first'); return; }   // the first card, before the first fire season
    log(T('Planning is over. The fire season begins.')); S.si++; startSeason(); return;
  }
  S.await = 1;
  S.wave += S.practice ? 0 : 1;
  if (!S.practice && S.si === 2) { S.await = 0; S.si++; startSeason(); return; }   // straight on into late summer: cards come after early and late summer
  const yearEnd = !S.practice && S.si === seasons().length - 1;
  if (yearEnd) {   // crews and patrols that made it through the year gain experience
    for (const t of S.grid) if (t.crew) { const r0 = crewRank(t); t.cxp = (t.cxp || 0) + .5; if (crewRank(t) > r0) { S.events.push({ type: 'rankup', x: t.x, y: t.y, r: crewRank(t), up: true }); log(T('A crew has served two decades and is now {r}: it cuts fires by 1 more and marches {n} tiles a turn.', { r: T(CREW_RANKS[crewRank(t)]), n: crewSteps(t) })); } }
    for (const t of S.grid) if (t.patrol) { const r0 = patrolR(t); t.pyr = (t.pyr || 0) + 1; if (patrolR(t) > r0) log(T('A patrol knows its beat after {n} decades: it now covers {d}×{d} tiles.', { n: t.pyr, d: patrolR(t) * 2 + 1 })); }
  }
  for (const t of S.grid) if (S.practice) { t.patrol = 0; t.crew = 0; t.wetS = 0; }   // stationed crews and patrols stay for good (only the practice year clears them)
  if (S.practice && S.si === seasons().length - 1) { emit('practiceDone'); return; }
  const wasBoss = !!S.boss, allyNow = wasBoss && ALLY_ROUNDS.includes(S.year) && S.allyQ.length > 0;
  if (S.boss) { log(T('You outlasted the {b}.', { b: bossName(S.boss) })); S.boss = null; S.bossN = (S.bossN || 0) + 1; }
  S.lastBoss = wasBoss; if (wasBoss && S.hardBoss) { S.hardWon = 1; S.hardBoss = 0; S.stars = (S.stars || 0) + 1; emit('star', { hard: 1 }); }
  if (S.year === ROUNDS && S.si === seasons().length - 1) { afterReward(); return; }   // nothing left to prepare for
  emit('reward', allyNow ? 'ally' : 'card');
}
function afterReward() {
  S.await = 0;
  if (S.si === seasons().length - 1 && !S.practice) { const out = S.grid.filter(t => t.fire > 0).map(t => [t.x, t.y, t.fire]); winterTick(); emit('winter', out); }   // out: the fires the snow puts out
  else { S.si++; startSeason(); }
}
function smoulders() { return S.grid.filter(t => t.zombie); }   // fires that live on under the snow and come up in spring
// ---------- a decade passes ----------
// Carbon is kept as a debt per tile, in simple game units: what burned, minus what regrowth has taken back up since.
const CARB = { surf: 1, high: 2, crown: 3, young: 1, peat: 7, under: 2, rx: .5, clear: 1.5 }, REGROW = .4, PEAT_REGROW = .1, CLIM_K = 41;
function emitCarbon(t, src, n) { t.debt = (t.debt || 0) + n; S.ys.carb[src] = (S.ys.carb[src] || 0) + n; const c = S.stats.carb = S.stats.carb || {}; c[src] = (c[src] || 0) + n; }
function burnCarbon(t) { return !t.bmax ? 0 : t.type === 'peat' || t.origin === 'peat' ? CARB.peat : CARB[['', 'surf', 'high', 'crown'][t.bmax]]; }
function climateScore(live) { const land = S.grid.filter(t => t.type !== 'water' && t.type !== 'town'); return clamp(Math.round(100 - CLIM_K * land.reduce((a, t) => a + (t.debt || 0) + (live ? burnCarbon(t) : 0), 0) / land.length), 0, 100); }
function winterTick() {
  const tend = tendBonus(S.grid.filter(t => t.type !== 'water' && t.type !== 'town').length); checkGoal(1); reseed(4);
  let dried = 0; const Y = S.ys, land = S.grid.filter(t => t.type !== 'water' && t.type !== 'town').length;
  for (const t of S.grid) {
    if (t.fire > 0) {
      const p = t.type === 'peat' ? (has('peatsci') ? .3 : .8) : (FT[t.type].crown && t.fuel >= 2 ? .18 : 0);
      if (t.type !== 'town') t.bmax = Math.max(t.bmax || 0, t.fire);
      if (rnd() < p) t.zombie = 1;
      t.fire = 0;
    }
    if (t.bmax && t.type !== 'town' && t.type !== 'water') {   // this tile burned in a wildfire this decade
      const peat = t.type === 'peat' || t.origin === 'peat'; Y.wild++; S.stats.burned++; if (remote(t)) Y.far++;
      if (peat) { Y.peat++; emitCarbon(t, 'peat', CARB.peat + (t.zombie ? CARB.under : 0)); }
      else {
        emitCarbon(t, t.bmax === 3 ? 'crown' : 'other', CARB[['', 'surf', 'high', 'crown'][t.bmax]] + (t.zombie ? CARB.under / 2 : 0));
        if (t.age < 4 && t.type !== 'aspen' && t.bmax >= 2) emitCarbon(t, 'young', CARB.young);   // burned again while still young: old soil carbon is less protected
      }
      if (t.bmax === 3) Y.crown++;
      if (peat || t.bmax >= 2 || t.type === 'grass' || t.type === 'spruce') t.type = 'burned';   // the stand is replaced: it starts again from zero (black spruce has thin bark and dies even in a surface fire)
      else if (t.type !== 'burned') { t.age = Math.floor(t.age * .75); t.rxd = Math.max(t.rxd || 0, 1); }   // a surface fire: many pines and aspens survive
    }
    t.burnt = t.bmax || 0; t.bmax = 0;
    t.fuel0 = 0; t.wetS = 0; t.watch = 0; t.watched = 0;
    t.debt = Math.max(0, (t.debt || 0) - (t.origin === 'peat' ? PEAT_REGROW : REGROW));   // regrowth takes carbon back up; peat needs thousands of years
    t.age++;
    if (t.type === 'burned') { t.type = t.origin === 'peat' ? 'peat' : 'grass'; t.age = 0; if (t.origin !== 'peat') note('regrowth'); }
    else if (t.type === 'grass' && t.age >= 2) t.type = ['town', 'water'].includes(t.origin) ? 'grass' : t.origin;
    else if (t.type === 'brk') { t.type = 'grass'; t.age = 0; }
    t.fresh = 0; t.zFresh = 0; t.rxFresh = 0;
    t.fuel = fuelFor(t);
    if (t.wet > 0 && --t.wet === 0) dried++;
    if (t.rxd > 0) { t.rxd--; if (isForest(t)) t.fuel = Math.min(t.fuel, 2); }   // the understorey grows back after a prescribed burn
  }
  if (dried) log(T('Rewetted peat has dried out again on {n} tile(s). Rewet it to protect it.', { n: dried }));
  S.energy = 0; S.pw = {}; S.humanMod = 0;   // plans and education campaigns last one round
  const share = Y.wild / land, bonus = has('ecolog') && share >= .05 && share <= .15 ? 6 : 0;
  const e = ecosystem(), eco = clamp(Math.round(e.score - 150 * Y.clear / land + bonus + tend), 0, 100), clim = climateScore();
  S.hist.push({ r: S.year, y: yearOf(S.year + 1), wild: Y.wild, far: Y.far, peat: Y.peat, crown: Y.crown, homes: Y.homes, rx: Y.rx, clear: Y.clear, doused: Y.doused || 0, dmg: Y.dmg || 0, lost: Y.lost, carb: Y.carb, share, bonus, tend, stars: S.goals.length ? S.goals[S.goals.length - 1].stars : 0, goal: S.goals.length ? S.goals[S.goals.length - 1].k : null,
    comm: S.hp, eco, clim, young: e.young, mid: e.mid, old: e.old, score: total3(S.hp, eco, clim) });
  S.ys = newYs(); S.film.push(filmFrame());
  S.winterOpts = shuffle(['rest', 'train', 'grant', 'council', 'fuel']).slice(0, 2);
  if (S.grid.some(t => FT[t.type].crown && t.fuel >= 5)) note('fuel');
  if (clim < 85) note('carbon');
  bump();
}
// One score out of 1000 from three scores out of 100. They are multiplied (a geometric mean), so the weakest one counts most.
function total3(a, b, c) { return Math.round(10 * Math.cbrt(Math.max(1, a) * Math.max(1, b) * Math.max(1, c))); }
function runScore() {   // each of the three is a weighted average over the decades so far: the last decade counts 2.5 times as much as the first, because it is what you leave behind
  const w = h => 5 + h.r * 10 / ROUNDS, sum = S.hist.reduce((a, h) => a + w(h), 0) || 1, avg = k => S.hist.reduce((a, h) => a + w(h) * h[k], 0) / sum, comm = avg('comm'), eco = avg('eco'), clim = avg('clim');
  const land = Math.round(total3(comm, eco, clim) * .9), goals = starPoints();   // up to 900 for the land, up to 100 for your goals
  return { comm: Math.round(comm), eco: Math.round(eco), clim: Math.round(clim), land, goals, total: land + goals };
}
// ---------- the timelapse: one small picture of the land per decade, 4 characters per tile ----------
const FILM_T = ['spruce', 'pine', 'aspen', 'peat', 'grass', 'water', 'town', 'burned', 'brk'];
function filmFrame() { return S.grid.map(t => (t.beav ? 9 : FILM_T.indexOf(t.type)) + Math.min(35, t.age).toString(36) + (t.burnt || 0) + ((t.crew ? 1 : 0) + (t.patrol ? 2 : 0) + (t.tower ? t.bigTower ? 8 : 4 : 0) + (t.radioT ? 16 : 0)).toString(36)).join(''); }
function filmTile(f, i) { const s = f.substr(i * 4, 4), b = parseInt(s[3], 36); return { type: FILM_T[+s[0]] || 'water', beav: s[0] === '9' ? 1 : 0, age: parseInt(s[1], 36), burnt: +s[2], crew: b & 1, patrol: b & 2 ? 1 : 0, tower: b & 8 ? 4 : b & 4 ? 2 : 0, bigTower: b & 8 ? 1 : 0, radioT: b & 16 ? 1 : 0 }; }
// the land as it was in frame i; burning = show it on fire, just before it turns into frame i + 1
function filmGrid(i, burning) {
  const next = burning && S.film[i + 1];
  return S.grid.map((t, j) => { const f = filmTile(S.film[i], j), b = next ? filmTile(next, j).burnt : 0, n = { x: t.x, y: t.y, seed: t.seed, origin: t.origin, riv: t.riv, type: f.type, beav: f.beav, age: f.age, fuel0: 0, fire: b, retard: 0, wet: 0, wetS: 0, prot: 0, zombie: 0, crew: f.crew, patrol: f.patrol, tower: f.tower, bigTower: f.bigTower, radioT: f.radioT }; n.fuel = fuelFor(n); return n; });
}
const REBUILD = 10, HOME_HIT = 25, CROWD = [5, 8];   // HOME_HIT: community health lost per burning home tile and fire level
function nextYear() {
  if (S.year >= ROUNDS) { S.over = 1; S.await = 0; emit('over'); return; }
  S.btw = null; if (!S.practice) { betweenYears(); beaverYears(); }   // the nine years between two rounds (js/between.js)
  S.year++; S.si = 0;
  S.hp = Math.min(S.maxHp, S.hp + REBUILD * (perk('community', 2) ? 2 : 1));   // ten years of rebuilding
  note('climate');
  startSeason();
}

// ---------- cards ----------
function nearLake(t) { return S.grid.some(o => o.type === 'water' && !o.beav && cheb(o, t) <= 2); }
// a lookout tower makes fire-fighting and prevention cheaper around it: 2 tiles for a lookout, 4 for a super lookout (t.tower = radius)
function crewRank(t) { return !t.crew ? 0 : Math.min(2, Math.floor(t.cxp || 0)); }   // cxp grows by a half every decade served: 1 = experienced, 2 = veteran
function crewSteps(t) { return 1 + (perk('crew', 1) ? 1 : 0) + Math.min(2, Math.floor(t.cxp || 0)); }   // a crew marches 1 tile a turn, plus 1 per rank
function patrolR(t) { return 1 + Math.floor((t.pyr || 0) / 2); }   // a patrol's beat grows by 1 tile every 2 years it has walked it
function anchored(t) { return !!t.riv || nbrs(t).some(n => n.type === 'brk' || n.type === 'water' || (n.type === 'burned' && !n.fire)); }
function radioNear(t) { return S.grid.some(o => o.radioT && cheb(o, t) <= RADIO_R); }   // a radio tower links every crew and patrol in range
function lookoutNear(t) { return S.grid.some(o => o.tower && cheb(o, t) <= o.tower); }
function costOf(card, t) {
  const k = card.k; let c = CARDS[k].cost;
  if (k === 'bomber') { if (has('pilot')) c = 1; else if (t && nearLake(t)) c--; if (parched()) c++; }
  if (k === 'rx' && has('keeper')) c = 0;
  if (k === 'peat' && has('carbon')) c = 1;
  if (k === 'evac' && has('health')) c = 0;
  if (k === 'crew' && S.iaFree) c = 0;
  if (k === 'heli' && t && nearWater(t, 3)) c = 0;
  if (t && lookoutNear(t) && ['Suppress', 'Prevent'].includes(CARDS[k].cat)) c--;
  for (const p of prices(k, t)) c += p.d;
  if (CARDS[k].air) c -= pw('airboss');
  if ((CARDS[k].air && (S.airFree || perk('air', 3) && !S.airN)) || (CARDS[k].cat === 'Prevent' && S.prevFree)) c = 0;
  if (card.up) c--;   // upgraded in winter training
  return Math.max(0, c);
}
// extra costs: aircraft in remote forest, and the price of some experts
function prices(k, t) {
  const out = [], d = CARDS[k];
  if (t && d.cat === 'Suppress' && !d.crew && remote(t) && !(d.air && perk('air', 1))) out.push({ d: 1, why: T('remote') });
  if (t && d.cat === 'Suppress' && !d.crew && has('ecolog') && remote(t)) out.push({ d: 1, why: ALLIES.ecolog.name });
  if (k === 'bomber' && has('keeper')) out.push({ d: 1, why: ALLIES.keeper.name });
  if ((k === 'crew' || k === 'hotshot') && has('pilot')) out.push({ d: 1, why: ALLIES.pilot.name });
  if (k === 'brk' && has('peatsci')) out.push({ d: 1, why: ALLIES.peatsci.name });
  if (['rx', 'drone', 'burnout'].includes(k) && has('carbon')) out.push({ d: 1, why: ALLIES.carbon.name });
  return out;
}
// why a card costs what it does here: [{d: change, why}] (shown on the card and in the confirm bar)
function costWhy(card, t) {
  const k = card.k, out = [];
  if (k === 'bomber') { if (has('pilot')) out.push({ d: 1 - CARDS[k].cost, why: T('pilot') }); else if (t && nearLake(t)) out.push({ d: -1, why: T('lake nearby') }); if (parched()) out.push({ d: 1, why: T('drought') }); }
  if (k === 'rx' && has('keeper')) out.push({ d: -CARDS[k].cost, why: ALLIES.keeper.name });
  if (k === 'crew' && S.iaFree) out.push({ d: -CARDS[k].cost, why: T('crew boss') });
  if (k === 'heli' && t && nearWater(t, 3)) out.push({ d: -CARDS[k].cost, why: T('lake close') });
  if (t && lookoutNear(t) && ['Suppress', 'Prevent'].includes(CARDS[k].cat)) out.push({ d: -1, why: T('lookout') });
  if (k === 'peat' && has('carbon')) out.push({ d: 1 - CARDS[k].cost, why: ALLIES.carbon.name });
  if (k === 'evac' && has('health')) out.push({ d: -CARDS[k].cost, why: ALLIES.health.name });
  out.push(...prices(k, t));
  if (CARDS[k].air && pw('airboss')) out.push({ d: -pw('airboss'), why: T('air attack officer') });
  if (CARDS[k].air && !S.airFree && perk('air', 3) && !S.airN) out.push({ d: -9, why: T('first aircraft') });
  if ((CARDS[k].air && S.airFree) || (CARDS[k].cat === 'Prevent' && S.prevFree)) out.push({ d: -9, why: T(CARDS[k].air ? 'bird dog' : 'fuel survey') });
  if (card.up) out.push({ d: -1, why: T('trained') });
  return out;
}
// can this card be cheaper somewhere on the map right now?
function canDiscount(card) { return ['Suppress', 'Prevent'].includes(CARDS[card.k].cat) && S.grid.some(o => o.tower) || (card.k === 'bomber' && !has('pilot')) || card.k === 'heli'; }
function nearWater(t, d) { return S.grid.some(o => o.type === 'water' && cheb(o, t) <= d); }
// fire levels, named so players can tell them apart: 1 low intensity, 2 high intensity, 3 crown fire
const FIRE_LV = ['No fire', 'Low intensity', 'High intensity', 'Crown fire'];
function cutTo(f, n) { return f === 3 ? Math.max(0, 3 - (n - 1)) : Math.max(0, f - n); }
function fireCutText(t, n) { const a = t.fire, b = n >= 9 ? 0 : cutTo(a, n); return T('This fire: {f} ({a}) → {g} ({b}).', { f: T(FIRE_LV[a]), a, g: T(b ? FIRE_LV[b] : 'out'), b }) + (a === 3 && b === 3 ? ' ' + T('Crown fires are cut 1 less, so this card does nothing here.') : ''); }
function cut(t, n) { t.fire = t.fire === 3 ? Math.max(0, 3 - (n - 1)) : Math.max(0, t.fire - n); }
function lineCut(card, t) { return 1 + (card.up ? 1 : 0) + (S.grid.some(o => o.crew && crewRank(o) > 0 && cheb(o, t) <= 1) ? 1 : 0); }   // combo: an experienced crew leads the hand line
// Coordinated Attack: n cuts, always on the most dangerous fire (highest level, then closest to a community). A crown fire takes 2 cuts to bring down.
function townDist(t) { return zoneMap()[t.y * W + t.x]; }
function coordPlan(n) {
  const f = S.grid.filter(t => t.fire > 0).map(t => ({ t, f: t.fire, d: townDist(t) }));
  while (n > 0) { const c = f.filter(o => o.f > 0 && (o.f < 3 || n >= 2)).sort((a, b) => b.f - a.f || a.d - b.d)[0]; if (!c) break; n -= c.f === 3 ? 2 : 1; c.f--; }
  return f.filter(o => o.f < o.t.fire);
}
function coordN(card) { return (S.playsT || 0) + (card && card.up ? 2 : 0); }
// communities (groups of touching town tiles) that are FireSmart or under sprinklers
function readyTowns() {
  const seen = new Set(), out = [];
  for (const t of S.grid) { if (t.type !== 'town' || seen.has(t)) continue; const grp = [], q = [t]; seen.add(t); while (q.length) { const c = q.pop(); grp.push(c); for (const n of nbrs(c)) if (n.type === 'town' && !seen.has(n)) { seen.add(n); q.push(n); } } if (grp.some(o => o.prot || o.wetS)) out.push(grp); }
  return out;
}
function superNear(t) { return S.grid.some(o => o.bigTower && cheb(o, t) <= o.tower); }
function rxRisk(card) { const f = S.weather.fwi, safe = (has('keeper') ? 2 : 1) + (perk('burn', 1) ? 1 : 0) + (card && card.up ? 1 : 0) - (has('health') ? 1 : 0); return f <= safe ? 0 : f === safe + 1 ? .35 : .7; }
function burnoutRisk(card, t) { return card.up || anchored(t) ? 0 : S.weather.ws >= 2 ? .3 : .15; }   // combo: no risk with a fuel break, lake, river or burned ground right beside it
function validTarget(k, t) {
  switch (CARDS[k].target) {
    case 'fire': return t.fire > 0;
    case 'land': return t.type !== 'water';
    case 'unburned': return t.fire === 0 && isForest(t);
    case 'nearfire': return t.fire === 0 && isForest(t) && t.fuel > 0 && nbrs(t).some(n => n.fire > 0);
    case 'young': return t.fire === 0 && ['grass', 'burned', 'brk'].includes(t.type);
    case 'peat': return t.type === 'peat';
    case 'town': return t.type === 'town';
    case 'stream': return canPond(t);
    case 'marker': return S.markers.some(m => m.x === t.x && m.y === t.y);
    case 'tower': return t.fire === 0 && !t.tower && !t.radioT && !['water', 'town'].includes(t.type);
    case 'lookout': return t.tower > 0 && !t.bigTower;
    case 'farfire': return t.fire > 0 && t.fire < 3 && !t.watch && (S.practice ? townDist(t) >= 4 : remote(t));
    case 'crewfire': return t.fire > 0 && S.grid.some(o => (o.crew || o.patrol) && cheb(o, t) <= 1);
    case 'post': return !['water', 'town'].includes(t.type) && !t.patrol && !t.crew;
    case 'crewpost': return t.type !== 'water' && t.type !== 'town' && !t.fire && !t.crew && !t.patrol;   // crews set up camp next to fires, never on the flames
  }
  return false;
}
// Which tiles a card would touch if played on t (for the range preview)
function areaOf(k, t, orient = S.orient, up = 0) {
  if (!t) return [];
  switch (k) {
    case 'bomber': case 'sprink': case 'beaver': return [t, ...nbrs(t)];
    case 'retard': return [t, ...nbrs(t)];
    case 'brk': { const out = [t]; for (let i = 1; i < (up ? 3 : 2); i++) { const n = nbrAt(t, 1 + orient % 3, i); if (!n || !validTarget('brk', n)) break; out.push(n); } return out; }   // R turns it: east, south-east, south-west
    case 'rx': return [t, ...nbrs(t).filter(n => n.type === t.type && n.fire === 0)];
    case 'peat': return [t, ...nbrs(t).filter(n => n.type === 'peat')];
    case 'look': return S.grid.filter(o => cheb(o, t) <= 2);
    case 'radio': return S.grid.filter(o => cheb(o, t) <= RADIO_R);
    case 'superlook': return S.grid.filter(o => cheb(o, t) <= 4);
    case 'patrol': return S.grid.filter(o => cheb(o, t) <= 1);
    case 'smart': return S.grid.filter(o => o.type === 'town' && cheb(o, t) <= 1);
    default: return [t];
  }
}
// A number that says how much a card would do on t (shown as a badge on every valid target)
function impactOf(k, t) {
  switch (k) {
    case 'crew': return Math.min(t.fire, t.fire === 3 ? 1 : 2);
    case 'bomber': return t.fire + nbrs(t).reduce((a, n) => a + (n.fire > 0 ? 1 : 0), 0);
    case 'retard': case 'sprink': return areaOf(k, t).filter(n => n.fire === 0 && flam(n) > 0 && n.fuel > 0).length;
    case 'rx': case 'brk': case 'peat': case 'smart': return areaOf(k, t).length;
  }
  return null;
}
// ignition chance on the marker tiles a fuel card touches, before and after playing it (for the play preview)
function markerChanceAfter(card, t) {
  const k = card.k, area = areaOf(k, t, S.orient, card.up), out = [];
  if (!['rx', 'brk', 'retard', 'sprink', 'peat', 'smart', 'beaver'].includes(k)) return out;
  for (const m of S.markers) {
    const n = area.find(a => a.x === m.x && a.y === m.y); if (!n || m.kind === 'arson') continue;
    const before = igniteChance(n, m.kind), keep = { type: n.type, fuel: n.fuel, rxd: n.rxd, retard: n.retard, wetS: n.wetS, wet: n.wet, prot: n.prot };
    if (k === 'rx') { n.rxd = 4; n.fuel = Math.min(n.fuel, 1); } else if (k === 'brk') { n.type = 'brk'; n.fuel = 0; } else if (k === 'retard') n.retard = 2;
    else if (k === 'sprink') n.wetS = 1; else if (k === 'peat') n.wet = 3; else if (k === 'smart') n.prot = 1;
    const after = k === 'beaver' ? n === t ? 0 : pondNear(n) ? before : before / 2 : igniteChance(n, m.kind); Object.assign(n, keep); out.push([before, after]);
  }
  return out;
}
function describePlay(card, t) {
  const base = describePlay0(card, t), mc = t && t.x !== undefined ? markerChanceAfter(card, t) : [];
  return base + mc.map(([a, b]) => ' ' + T('Ignition marker here: chance it catches {a}% → {b}%.', { a: Math.round(a * 100), b: Math.round(b * 100) })).join('');
}
function describePlay0(card, t) {
  const k = card.k, d = CARDS[k], a = areaOf(k, t);
  switch (k) {
    case 'crew': case 'hotshot': return T('Station a {c} here for the rest of the game (the card leaves your deck for good). Each turn it marches toward the nearest fire and cuts it by {n} (crown fire by {m}).', { c: d.name, n: k === 'hotshot' ? 3 : 2, m: k === 'hotshot' ? 2 : 1 });
    case 'heli': case 'scoop2': case 'handline': return fireCutText(t, k === 'handline' ? lineCut(card, t) : (k === 'heli' && card.up ? 2 : 1) + (perk('air', 2) ? 1 : 0));
    case 'coord': { const n = coordN(card), c = coordPlan(n); return T('Coordinated Attack. Cuts from the cards you played this turn: {n}. Fires it weakens: {f}.', { n, f: c.length }); }
    case 'night': return T('Night Shift. Crews that march and fight right now: {n}.', { n: S.grid.filter(o => o.crew).length });
    case 'workday': return T('Community Workday. Communities with FireSmart homes or sprinklers: {n}. Community health: +{h}.', { n: readyTowns().length, h: readyTowns().length * (card.up ? 6 : 4) });
    case 'beaver': return T('Beavers build a pond here for good. It cannot burn. Tiles around it that catch fire half as easily: {n}.', { n: a.filter(n => n !== t && burnable(n)).length });
    case 'monitor': return T('Let this fire burn under watch: it can never become a crown fire. +1 budget, draw 1.');
    case 'smart': return T('FireSmart homes here for good: this community rarely catches fire, and fire does half the damage.');
    case 'bomber': return fireCutText(t, 9) + ' ' + T('It also cools {n} burning tile(s) nearby.', { n: a.filter(n => n !== t && n.fire > 0).length });
    case 'rx': { const r = rxRisk(card) * (anchored(t) ? .5 : 1); return T('Prescribed burn on {n} tile(s) of {f}.', { n: a.length, f: lc(FT[t.type].name) }) + ' ' + (r ? T('{p}% chance it escapes in this weather!', { p: Math.round(r * 100) }) : T('Weather is inside the prescription: safe.')); }
    case 'burnout': { const r = burnoutRisk(card, t); return T('Burn out this tile, so the fire finds nothing left here.') + ' ' + (r ? T('{p}% chance that it throws a spot fire.', { p: Math.round(r * 100) }) : T('No spot-fire risk here.')); }
    case 'peat': return T('Rewets {n} peat tile(s): they cannot burn at all for {y} years.', { n: a.length, y: has('carbon') ? 60 : 30 });
    case 'brk': return T('Fuel break across {n} tile(s). Press R to rotate.', { n: a.length });
    case 'retard': return T('Retardant on {n} tiles.', { n: a.length });
    case 'patrol': { const n = S.markers.filter(m => cheb(m, t) <= 1).length; return T('Ground patrol for the rest of the game (the card leaves your deck for good): puts out 1 new fire per turn on the highlighted tiles.') + (n ? ' ' + T('Ignition markers in range now: {n}.', { n }) : ''); }
    case 'superlook': return T('Upgrade this lookout to a super lookout: Suppress and Prevent cards within 4 tiles cost 1 less, and new fires there are half as likely to start.');
    case 'radio': return T('Build a radio tower here, for good. Crews within {n} tiles always get a warning to escape, and patrols there catch 2 fires per turn.', { n: RADIO_R });
    case 'look': return T('Build a lookout here for good. Suppress and Prevent cards on the highlighted tiles cost 1 less.');
    default: return t ? T('{c} on {f}.', { c: d.name, f: lc(FT[t.type].name) }) : `${d.name}: ${d.text}`;
  }
}
function play(card, t) {
  const k = card.k, def = CARDS[k];
  const cost = costOf(card, t);
  if (S.energy < cost) return false;
  S.energy -= cost;
  if (k === 'crew' && S.iaFree) S.iaFree = 0;
  S.hand = S.hand.filter(c => c.id !== card.id);
  S.sel = null; S.pending = null;
  if (def.note) { S.noteForce = 1; note(def.note); S.noteForce = 0; }   // first time a card is used, its explainer opens
  const fx = { type: 'card', k, x: t?.x, y: t?.y, area: t ? areaOf(k, t, S.orient, card.up).map(n => [n.x, n.y]) : [] };
  fx.before = fx.area.map(([x, y]) => tile(x, y).fire);   // fire strengths before the card, so the close-up can show them going out
  switch (k) {
    case 'hotshot': case 'crew': { t.crew = 1; t.crewP = k === 'hotshot' ? 1 : 0; t.cxp = card.up ? (k === 'hotshot' ? 2 : 1) : 0; if (has('ialead')) t.cxp++; fx.station = 1; log(T('A ground crew is stationed here for good. Each turn it marches toward the nearest fire and fights it.')); } break;
    case 'bomber': scorch(t); t.fire = 0; t.retard = Math.max(t.retard, 1); for (const n of nbrs(t)) n.fire = Math.max(0, n.fire - (card.up ? 2 : 1) - (perk('air', 2) ? 1 : 0)); foamOn(t); break;
    case 'retard': for (const n of areaOf(k, t)) { n.retard = card.up ? 3 : 2; n.drop = 1; } break;   // drop: 1 = red retardant, 2 = foam (only for the look of the ground)
    case 'brk': for (const n of areaOf(k, t, S.orient, card.up)) { n.type = 'brk'; n.fuel = 0; S.ys.clear++; emitCarbon(n, 'clear', CARB.clear); } break;
    case 'rx': {
      const set = areaOf(k, t);
      if (rnd() < rxRisk(card) * (anchored(t) ? .5 : 1)) { t.fire = Math.min(2, capFor(t)); fx.escaped = 1; log(T('The prescribed burn escaped in dry weather!')); }
      else { for (const n of set) underburn(n); S.ys.rx += set.length; log(T('Prescribed burn cleared the forest floor on {n} tiles: the trees stand, the fuel under them is gone.', { n: set.length })); }
      break;
    }
    case 'burnout': t.type = 'burned'; t.fuel = 0; t.fresh = 1; S.ys.rx++; emitCarbon(t, 'rx', CARB.rx * 2);
      if (rnd() < burnoutRisk(card, t)) { const c = nbrs(t).filter(burnable); if (c.length) { const n = pick(c); ignite(n, 1); log(T('The burnout threw a spot fire.')); } } break;
    case 'beaver': makePond(t); log(T('Beavers move in and dam the water. Their pond will never burn.')); break;
    case 'aspen': t.type = 'aspen'; t.origin = 'aspen'; t.age = 0; t.fuel = fuelFor(t); if (has('ecolog')) draw(1); break;
    case 'peat': for (const n of areaOf(k, t)) { n.wet = has('carbon') ? 6 : 3; n.zombie = 0; } break;
    case 'edu': S.markers = S.markers.filter(m => m.kind !== 'human'); if (S.preview) S.preview.m = S.preview.m.filter(m => m.kind !== 'human'); S.humanMod++; break;
    case 'smart': for (const o of areaOf(k, t)) o.prot = 1; break;
    case 'evac': S.evac = 1; if (card.up) S.noSmoke = 1; log(T('Evacuation plan in place: fire reaching a community does no damage this turn.')); break;
    case 'sprink': for (const n of areaOf(k, t)) n.wetS = 1; break;
    case 'radio': t.radioT = 1; log(T('A radio tower now links every crew and patrol within {n} tiles.', { n: RADIO_R })); break;
    case 'look': t.tower = 2; log(T('A fire lookout tower now watches over the area around it.')); break;
    case 'superlook': t.tower = 4; t.bigTower = 1; log(T('The lookout is now a super lookout: it watches a wide area and spots new fires early.')); break;
    case 'aid': draw(3); break;
    case 'brief': S.energy += 3; draw(1); break;
    case 'heli': case 'scoop2': fx.f0 = t.fire; cut(t, (k === 'heli' && card.up ? 2 : 1) + (perk('air', 2) ? 1 : 0)); foamOn(t); if (k === 'heli') draw(1); break;
    case 'birddog': S.airFree = 1; draw(1); break;
    case 'handline': fx.f0 = t.fire; cut(t, lineCut(card, t)); draw(1); break;
    case 'night': S.events = []; { const c = S.grid.find(o => o.crew); if (c) { fx.x = c.x; fx.y = c.y; } } crewTurn(); fx.then = S.events; S.events = []; log(T('Night shift: every stationed crew moves and fights now.')); break;
    case 'coord': { const c = coordPlan(coordN(card)); if (c.length) { fx.x = c[0].t.x; fx.y = c[0].t.y; } fx.area = c.map(o => [o.t.x, o.t.y]); fx.before = c.map(o => o.t.fire); for (const o of c) o.t.fire = o.f; log(T('Coordinated attack. Fires cut: {n}.', { n: c.length })); break; }
    case 'monitor': t.watch = 1; t.watched = 1; S.energy++; draw(1); S.stats.watched = (S.stats.watched || 0) + 1; log(T('This fire is left to burn under watch. It thins the forest without becoming a crown fire.')); break;
    case 'workday': { const c = readyTowns(), h = Math.min(S.maxHp - S.hp, c.length * (card.up ? 6 : 4)); S.hp += h; for (const g of c) for (const n of new Set(g.flatMap(o => nbrs(o)))) if (isForest(n) && !n.fire) n.fuel = Math.max(1, n.fuel - 1); fx.area = c.flat().map(o => [o.x, o.y]); fx.before = []; log(T('Community workday: brush cleared around the homes. Community health +{h}.', { h })); break; }
    case 'drone': if (rnd() < rxRisk(card) * .5) { t.fire = Math.min(2, capFor(t)); fx.escaped = 1; log(T('The drone burn escaped in dry weather!')); } else { underburn(t); S.ys.rx++; } draw(1); break;
    case 'fuelmap': S.prevFree = 1; draw(1); break;
    case 'sat': draw(2); if (S.grid.some(o => o.fire > 0)) S.energy++; break;
    case 'dispatch': { const n = S.hand.length; S.discard.push(...S.hand.filter(c => !CARDS[c.k].token && !c.loan)); S.hand = []; draw(n + 1); break; }
    case 'volunteer': { let n = 0; for (const o of S.grid) if (o.fire > 0 && S.grid.some(tw => tw.type === 'town' && cheb(tw, o) <= 2)) { cut(o, 1); n++; } log(T('Volunteer firefighters knock down {n} fire(s) near communities.', { n })); break; }
    case 'shelter': if (card.up) S.hp = Math.min(S.maxHp, S.hp + 5); log(T('Clean-air shelters open: smoke does no harm for the rest of this decade.')); break;
    case 'patrol': t.patrol = 1; t.pyr = 0; t.patrolUp = card.up ? 1 : 0; log(T('A ground patrol starts walking its beat. It stays for good.')); break;
  }
  if (pw('burnboss') && ['rx', 'drone', 'burnout'].includes(k)) { let n = 0; const done = new Set(); for (const [x, y] of fx.area) for (const o of nbrs(tile(x, y))) if (o.fire > 0 && !done.has(o) && !(fx.escaped && o === t)) { done.add(o); cut(o, pw('burnboss')); n++; } if (n) log(T('Burn Boss: the burn also takes the fuel from the fires next to it.')); }
  if (card.up && !UPGRADES[k]) draw(1);   // cards without a special upgrade draw 1 when trained
  if (CARDS[k].air && S.airFree && k !== 'birddog') S.airFree = 0;
  if (def.cat === 'Prevent' && S.prevFree) S.prevFree = 0;
  if (def.plan) { S.pw = S.pw || {}; S.pw[k] = (S.pw[k] || 0) + 1; log(T('New plan for the rest of this decade: {c}.', { c: def.name })); }
  if (def.cat === 'Prevent' && t && pw('mosaic')) draw(pw('mosaic'));
  if (def.air) S.airN = (S.airN || 0) + 1;
  if (perk('air', 3) && ['bomber', 'heli', 'scoop2'].includes(k)) fx.area.forEach(([x, y], j) => { if (fx.before[j] > 0) tile(x, y).wetS = 1; });   // Fleet on standby
  { const Y = S.ys, s = STRAT_OF[k]; if (AIR_HIT.includes(k)) Y.airhit = (Y.airhit || 0) + 1; if (['crew', 'hotshot', 'patrol'].includes(k)) Y.posts = (Y.posts || 0) + 1; if (s === 'community') Y.commP = (Y.commP || 0) + 1; Y.maxP = Math.max(Y.maxP || 0, (S.playsT || 0) + 1); addTrack(s, cardPts(k)); checkGoal(); }
  S.playsT = (S.playsT || 0) + 1; if (pw('ics') && S.playsT % 3 === 0) { S.energy += pw('ics'); log(T('Incident Command: +1 budget.')); }
  if (k === 'bomber' && pw('shuttle')) for (let i = 0; i < pw('shuttle'); i++) S.hand.push({ id: uid++, k: 'scoop2' });
  if ((fx.station || k === 'patrol' || def.perm) && !S.practice) S.deck = S.deck.filter(c => c.id !== card.id);   // what you place on the map stays for good, and its card leaves your deck
  else if (!def.token && !card.loan) (def.ex || def.plan || fx.station ? S.exhaust : S.played = S.played || []).push(card);   // runs saved before S.played existed do not have it yet
  if (k === 'rx') note('mosaic');
  bump();
  emit('played', fx);
  return true;
}
function foamOn(t) { if (pw('foam')) for (const n of [t, ...nbrs(t)]) if (n.type !== 'water') { n.retard = Math.max(n.retard, 2); n.drop = 2; } }

// ---------- stationed ground crews ----------
// A stationed crew stays for the rest of the game. Each turn it fights the fire on its tile, or marches
// 1 tile toward the nearest fire (never into a crown fire). Crews follow LCES: water, burned ground or a
// lookout's warning give them a way out. Without one, a crew surrounded by crown fire is lost.
function crewInDanger(t) {
  const land = nbrs(t).filter(n => n.type !== 'water');
  return land.filter(n => n.fire === 3).length >= 2 || (t.fire === 3);
}
function crewTrapped(t) {
  const nb = nbrs(t);
  if (t.riv || nb.some(n => n.type === 'water')) return false;      // a lake or a river is a safety zone
  const land = nb.filter(n => n.type !== 'water');
  return land.every(n => n.fire > 0) && land.filter(n => n.fire === 3).length >= 3;
}
function crewTurn() {
  const crews = S.grid.filter(t => t.crew), acts = [];
  for (const t0 of crews) {
    let t = t0;
    if (t.fire === 0) {
      const fires = crewFires();   // which fires they go to depends on their standing order
      if (fires.length) {
        const goal = fires.sort((a, b) => cheb(a, t) - cheb(b, t))[0], from = [t.x, t.y], path = [from];
        for (let i = crewSteps(t); i > 0 && t.fire === 0; i--) {   // experienced crews cover more ground each turn
          const steps = nbrs(t).filter(n => n.type !== 'water' && n.fire < 3 && !n.crew).sort((a, b) => cheb(a, goal) - cheb(b, goal));
          if (!(steps.length && cheb(steps[0], goal) < cheb(t, goal))) break;
          const n = steps[0]; n.crew = 1; n.crewP = t.crewP || 0; n.cxp = t.cxp || 0; t.crew = 0; t.crewP = 0; t.cxp = 0; t = n; path.push([t.x, t.y]);
        }
        if (t !== t0) { S.events.push({ type: 'crewmove', x: t.x, y: t.y, from, path, dist: cheb(t, goal), n: path.length - 1 }); bump(); }
      }
    }
    if (t.fire > 0 && t.fire < 3 || (t.fire === 3 && t === t0)) {
      const f0 = t.fire; scorch(t); cut(t, 2 + (t.crewP || 0) + pw('camp') + (perk('crew', 2) ? 1 : 0) + crewRank(t) + (t.retard ? 1 : 0));
      acts.push({ type: 'crewact', x: t.x, y: t.y, f0, f1: t.fire }); if (perk('crew', 3)) S.ys.good = (S.ys.good || 0) + 1;
      log(T('A ground crew fights the fire on its tile (level {a} → {b}).', { a: f0, b: t.fire }));
    }
  }
  // entrapment check (a lost crew gets no cheerful "crew attacks" moment first)
  for (const t of S.grid.filter(t => t.crew)) {
    if (!crewTrapped(t)) { const a = acts.find(a => a.x === t.x && a.y === t.y); if (a) S.events.push(a); continue; }
    if (lookoutNear(t) || radioNear(t)) {   // the lookout radios a warning in time and the crew walks out to safety
      const safe = S.grid.filter(o => o.fire === 0 && o.type !== 'water' && !o.crew && cheb(o, t) <= 3).sort((a, b) => cheb(a, t) - cheb(b, t))[0];
      if (safe) { t.crew = 0; safe.crew = 1; safe.crewP = t.crewP || 0; safe.cxp = t.cxp || 0; t.crewP = 0; t.cxp = 0; S.events.push({ type: 'crewout', x: safe.x, y: safe.y }); log(T('A lookout spotted the crown fire coming and radioed a warning. The crew pulled back to a safety zone in time.')); note('lces'); continue; }
    }
    t.crew = 0; t.crewP = 0; t.cxp = 0; t.memorial = 1; S.stats.lost = (S.stats.lost || 0) + 1;
    S.events.push({ type: 'crewlost', x: t.x, y: t.y });
    S.crewLoss = (S.crewLoss || 0) + 15;
    note('lces');
    log(T('A ground crew was surrounded by crown fire with no escape route and no safety zone. They did not survive.'));
  }
}

// A prescribed burn in the boreal is a surface fire: it eats litter, moss, deadfall and the small
// understorey trees (ladder fuels), while most mature trees survive. Fuel drops and crowning is impossible
// until the understorey grows back (20 years).
function underburn(t) { t.rxd = 2; emitCarbon(t, 'rx', CARB.rx); t.fuel = Math.min(t.fuel, 1); t.fresh = 0; t.rxFresh = 1; }

// knocking down an intense fire still leaves a scorched, thinner stand
function scorch(t) { if (t.fire >= 2 && t.type !== 'town') { t.fuel = Math.max(.5, t.fuel - (t.fire - 1) * .5); } }

// ---------- rewards ----------
function deckKeys() { const ks = S.deck.map(c => c.k); for (const t of S.grid) { if (t.crew) ks.push(t.crewP ? 'hotshot' : 'crew'); if (t.patrol) ks.push('patrol'); if (t.tower) ks.push('look'); } return ks; }   // your deck plus what it already put on the map
function linked(a, b) { return a !== b && ((LINKS[a] || []).includes(b) || (LINKS[b] || []).includes(a)); }
function worksWith(k) { return [...new Set(deckKeys())].filter(o => linked(k, o)); }
// which strategy the deck leans to: starting cards count for half, so the first real picks decide it
function deckStrat() {
  const score = {}; for (const s in STRATS) score[s] = 0;
  for (const k of deckKeys()) for (const s in STRATS) if (STRATS[s].cards.includes(k)) score[s] += START_DECK.includes(k) ? .5 : 1;
  return Object.keys(score).sort((a, b) => score[b] - score[a]).map(s => ({ s, n: score[s] }));
}
function rollRarity() { const r = rnd(); return S.wave <= 3 && !S.practice ? COMMON : r < .08 ? RARE : r < .4 ? UNCOMMON : COMMON; }   // rare 8%, uncommon 32%, common 60%; only common after the first two fire seasons, so there is less to learn at once
function cardChoices() {   // 3 offers (2 with the Fire Centre Manager). The first one always fits the deck: a card from its leading strategy, preferably one that combines with what you have
  const opts = [];
  if (!S.practice && deckStrat()[0].n >= 1) {
    const top = STRATS[deckStrat()[rnd() < .75 ? 0 : 1].s].cards;
    for (let i = 0; i < 6 && !opts.length; i++) { const c = rollRarity().filter(k => top.includes(k)), l = c.filter(k => worksWith(k).length); if (c.length) opts.push(pick(l.length ? l : c)); }
  }
  while (opts.length < (has('manager') ? 2 : 3)) { const k = pick(rollRarity()); if (!opts.includes(k)) opts.push(k); }
  return shuffle(opts);
}
const bonusDue = () => !S.practice && S.year === 1 && S.si === 1;   // the first decade gives a second pick, so the small starting deck grows quickly
function firstChoices() { return shuffle(Object.keys(FIRST_PICKS)).slice(0, 3).map(s => pick(FIRST_PICKS[s])); }
// a new card goes on top of the draw pile, so you can play it next turn
function gainCard(k) {
  const c = { id: uid++, k }; S.deck.push(c);
  if (S.winter || S.si === seasons().length - 1 && !season().plan) c.nw = 1; else S.draw.push({ ...c });
}
function rareChoices() { const pool = shuffle([...RARE, ...UNCOMMON]), i = pool.findIndex(k => worksWith(k).length); if (i > 0) pool.unshift(pool.splice(i, 1)[0]); return pool.slice(0, 3); }   // one of them fits your deck
// Experts are drawn from one shuffled list and every expert is offered once per run. Whoever you pass on does not come back.
live('ALLY_ROUNDS', () => classroom() ? [1, 2, 4] : [1, 3, 5, 7]);
function allyChoices() { return S.allyQ.splice(0, 3); }
function addAlly(a, offered = []) {
  S.passed.push(...offered.filter(o => o !== a));
  if (!a) { log(T('You go on without a new expert.')); return; }
  S.allies.push(a);
  if (a === 'carbon') gainCard('peat');
  if (a === 'health') gainCard('evac');
  if (a === 'ialead') for (const t of S.grid) if (t.crew) t.cxp = (t.cxp || 0) + 1;
  log(T('{a} joins you.', { a: ALLIES[a].name }));
}

// ---------- ecosystem ----------
// Share of young, middle-aged and old forest that scores best: roughly what a landscape with a fire every 100 years or so looks like.
const MIX = [.25, .35, .40], AGE_MID = 3, AGE_OLD = 8;   // ages in decades: young is under 30 years, old is 80 years and over
const ageClass = t => ['grass', 'burned', 'brk'].includes(t.type) || t.age < AGE_MID ? 0 : t.age < AGE_OLD ? 1 : 2;
function ecosystem() {
  const land = S.grid.filter(t => t.type !== 'water' && t.type !== 'town'), n = [0, 0, 0];
  for (const t of land) n[ageClass(t)]++;
  const off = n.reduce((a, v, i) => a + Math.abs(v / land.length - MIX[i]), 0);   // 0 = perfect mix, up to 1.5
  return { score: clamp(Math.round(108 - 130 * off), 0, 100), young: n[0], mid: n[1], old: n[2] };
}

// ---------- notes / log ----------
function note(k) {
  if (!S || S.seen[k]) return; S.seen[k] = 1; S.notes.unshift(k);
  emit('note', k);
}
function log(s) { S.logs.unshift(s); S.logs = S.logs.slice(0, 40); }
