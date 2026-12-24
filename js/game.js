// ---------- Boreal Fire Seasons: rules engine ----------
// State lives in S (plain JSON so it survives reloads). UI and art read it; only this file changes the rules.

const rnd = Math.random, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[Math.floor(rnd() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
let S = null, uid = 1;
const tile = (x, y) => S.grid[y * W + x];
const nbrs = (t, dirs = D8) => dirs.map(([dx, dy]) => inb(t.x + dx, t.y + dy) ? tile(t.x + dx, t.y + dy) : null).filter(Boolean);
const has = a => S.allies.includes(a);
const seasons = () => S.practice ? PRACTICE_SEASONS : SEASONS;
const season = () => seasons()[S.si];
const isForest = t => ['spruce', 'pine', 'aspen', 'peat', 'grass'].includes(t.type);
// How a run gets harder is counted in waves (fire seasons survived), not in years
const climate = () => S.practice ? 0 : Math.floor((S.wave + 1) / CLIMATE_EVERY);
const CLIMATE_EVERY = 5;   // every 5 fire seasons, starting at wave 4, the fire weather gets a step harsher: +1 fire danger (up to Extreme) and +1 lightning strike
const dryness = () => S.practice ? 1 : Math.pow(1 + DRY_STEP, Math.max(0, S.wave - DRY_FROM));   // later on: fire also spreads more easily, so a strong deck keeps being tested
const HOT_WAVE = 15, hotStart = () => !S.practice && S.wave >= HOT_WAVE;   // from wave 15 on, new fires start at high intensity right away
const DRY_STEP = .08, DRY_FROM = 9;   // from wave 10 (year 4) on, 8% more every fire season
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const GAME = { hooks: [] };            // UI subscribes to events here
function emit(type, data) { for (const h of GAME.hooks) h(type, data); }
function bump() { S.ver = (S.ver || 0) + 1; }

function fuelFor(t) {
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
  const walk = (type, n) => { let x = ri(0, W - 1), y = ri(0, H - 1); for (let i = 0; i < n; i++) { const t = tile(x, y); t.type = type; t.origin = type; const d = pick(D4); x = clamp(x + d[0], 0, W - 1); y = clamp(y + d[1], 0, H - 1); } };
  const ak = W * H / 260;
  walk('water', ri(7, 10)); walk('water', ri(5, 8)); walk('water', ri(3, 5)); if (ak > 1.3) walk('water', ri(5, 8));
  for (let pass = 0; pass < 2; pass++) for (const t of g) if (t.type === 'spruce' && nbrs(t, D4).some(n => n.type === 'water' || (pass && n.type === 'peat')) && rnd() < .5) { t.type = 'peat'; t.origin = 'peat'; }
  for (const n of [12, 10, 8]) walk('pine', Math.round(n * ak)); for (const n of [8, 6, 5]) walk('aspen', Math.round(n * ak));
  for (const t of g) if (t.type === 'water') t.origin = 'water';
  // stands of similar age so the map reads as patches
  for (let i = 0; i < Math.round(8 * ak); i++) { const c = pick(g), a = ri(1, 12); for (const t of g) if (cheb(t, c) <= 2 && rnd() < .8) t.age = a + ri(-1, 1); }
  let placed = 0, tries = 0;
  while (placed < nTowns && tries < 600) {
    tries++; const x = ri(1, W - 2), y = ri(1, H - 2), t = tile(x, y);
    if (avoid && x >= avoid.x0 - 1 && x <= avoid.x1 + 1 && y >= avoid.y0 - 1 && y <= avoid.y1 + 1) continue;
    if (t.type === 'water' || g.some(o => o.type === 'town' && Math.abs(o.x - x) + Math.abs(o.y - y) < 6)) continue;
    t.type = 'town'; t.origin = 'town';
    const n = nbrs(t, D4).filter(n => n.type !== 'water'); if (n.length && rnd() < .75) { const m = pick(n); m.type = 'town'; m.origin = 'town'; }
    placed++;
  }
  for (const t of g) { t.age = Math.max(0, t.age); t.fuel = fuelFor(t); }
}

// The map grows every year: new forest (and one new community) appears around the old one.
function growMap() {
  const nw = Math.min(MAP_MAX[0], W + MAP_GROW[0]), nh = Math.min(MAP_MAX[1], H + MAP_GROW[1]);
  if (nw === W && nh === H) return false;
  const old = S.grid, ow = W, oh = H, ox = Math.floor((nw - ow) / 2), oy = nh - oh;
  setMapSize(nw, nh);
  genMap({ towns: 1, avoid: { x0: ox, y0: oy, x1: ox + ow - 1, y1: oy + oh - 1 } });
  for (const t of old) { t.x += ox; t.y += oy; S.grid[t.y * W + t.x] = t; }
  S.mapW = W; S.mapH = H;
  log(T('The region you protect grows to {w} × {h} km, with more forest and another community.', { w: W, h: H }) + (energyMax() > 3 ? ' ' + T('You now get a budget of {n} per turn.', { n: energyMax() }) : ''));
  return true;
}
const sizeK = () => Math.pow(W * H / (MAP_START[0] * MAP_START[1]), 0.6);

// ---------- weather & ignition markers ----------
function bossMod() { const b = S.boss; return (b === 'heat' ? 2 : b === 'drought' ? 1 : 0) + (b && S.hardBoss ? 1 : 0); }
function genWeather(prev) {
  const s = season();
  const fwi = clamp(s.fwi + climate() + bossMod() + ri(-1, 1), 0, 4);
  const windTo = S.seasonWind ?? ri(0, 7);   // one wind direction per season, so fuel breaks can be planned against it
  const ws = clamp(ri(0, 2) + (fwi >= 3 ? 1 : 0), 0, 3);
  const base = { spring: 10, summer: 22, boss: 24, autumn: 8 }[s.k];
  return { fwi, windTo, ws, temp: base + fwi * 3 + ri(-2, 2), rh: clamp(65 - fwi * 11 + ri(-5, 5), 12, 95) };
}
function burnable(t) { return t.fire === 0 && flam(t) > 0 && t.fuel > 0; }
function nearTown(t, d = 2) { return S.grid.some(o => o.type === 'town' && cheb(o, t) <= d); }
function genMarkers() {
  const s = season(), m = [];
  if (s.plan) { S.markers = []; return; }   // nothing ignites while you plan; the first summer turn is rolled now but its markers only show once summer starts
  if (S.preview && S.turn === 1) { S.markers = S.preview.m; S.preview = null; return; }
  const land = S.grid.filter(t => burnable(t) && t.type !== 'town');
  const nt = land.filter(t => nearTown(t));
  let nl = Math.round((ri(...s.light) + climate()) * sizeK());
  if (has('lightres')) nl = Math.max(0, nl - 1);
  const nh = Math.max(0, Math.round((ri(...s.human) + Math.floor(climate() / 2)) * sizeK()) - S.humanMod);
  const used = new Set();
  const add = (arr, kind) => { const c = arr.filter(t => !used.has(t)); if (!c.length) return; const t = pick(c); used.add(t); m.push({ x: t.x, y: t.y, kind }); };
  // lightning prefers remote tiles
  const remote = land.filter(t => !nearTown(t, 3));
  for (let i = 0; i < nl; i++) add(remote.length ? remote : land, 'lightning');
  for (let i = 0; i < nh; i++) add(nt.length ? nt : land, 'human');
  if (S.boss === 'arson') for (let i = 0; i < 2 + bossTier(); i++) add(nt.length ? nt : land, 'arson');
  if (S.boss === 'heat') for (let i = 0; i < bossTier(); i++) add(remote.length ? remote : land, 'lightning');   // heat storms: extra strikes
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
  if (t.type === 'peat') { if (S.boss === 'drought') f *= 2; if (has('peatsci')) f *= .5; if (t.wet) f *= .25; }
  if (t.wetS) f *= .3;
  if (t.retard > 0) f *= .15;
  if (t.type === 'town' && t.prot) f *= .2;
  return f;
}
function capFor(t) {
  if (t.type === 'peat') return S.boss === 'drought' ? 2 : 1;
  if (t.type === 'aspen') return has('ecolog') ? 1 : 2;
  if (FT[t.type].crown && t.fuel >= 4 && !t.rxd && !t.rxEver) return 3;   // a prescribed-burned plot never crowns again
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
    D8.forEach(([dx, dy], di) => {
      if (!inb(b.x + dx, b.y + dy)) return; const n = tile(b.x + dx, b.y + dy);
      if (n.fire > 0 || !burnable(n)) return;
      const d = Math.min((di - w.windTo + 8) % 8, (w.windTo - di + 8) % 8);
      const wf = [1 + .5 * w.ws, 1 + .25 * w.ws, 1, 1 - .15 * w.ws, Math.max(.3, 1 - .22 * w.ws)][d];
      const p = .11 * b.fire * flam(n) * Math.min(1, (n.fuel + 1) / 4) * DRY[w.fwi] * dryness() * wf * (dx && dy ? .7 : 1);
      if (rnd() < p) ignite(n, 1);
    });
    // spotting: embers jump downwind. Intense fires reach 2 tiles, crown fires 2-3 (3 in strong wind)
    const sp = b.fire === 3 ? .14 + .12 * w.ws : b.fire === 2 && w.ws >= 2 ? .05 + .03 * w.ws : 0;
    if (sp && rnd() < sp) {
      const dist = b.fire === 3 ? (w.ws >= 2 ? ri(2, 3) : 2) : 2;
      const [dx, dy] = D8[w.windTo], tx = b.x + dx * dist, ty = b.y + dy * dist;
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
function spreadForecast() {
  const w = S.weather; if (!w || season().plan) return [];
  const p = new Map();
  for (const b of S.grid) if (b.fire > 0) D8.forEach(([dx, dy], di) => {
    if (!inb(b.x + dx, b.y + dy)) return; const n = tile(b.x + dx, b.y + dy);
    if (n.fire > 0 || !burnable(n)) return;
    const d = Math.min((di - w.windTo + 8) % 8, (w.windTo - di + 8) % 8);
    const wf = [1 + .5 * w.ws, 1 + .25 * w.ws, 1, 1 - .15 * w.ws, Math.max(.3, 1 - .22 * w.ws)][d];
    const q = .11 * b.fire * flam(n) * Math.min(1, (n.fuel + 1) / 4) * DRY[w.fwi] * dryness() * wf * (dx && dy ? .7 : 1);
    p.set(n, 1 - (1 - (p.get(n) || 0)) * (1 - Math.min(1, q)));
  });
  return [...p].filter(([, q]) => q >= .2).map(([t, q]) => ({ t, p: q }));
}
// Embers: tiles that a spot fire could land on when this turn ends (same rule as spreadStep)
function spotForecast() {
  const w = S.weather; if (!w || season().plan) return [];
  const out = new Map();
  for (const b of S.grid) {
    if (!b.fire) continue;
    const fire = b.fire === 2 && w.fwi >= 2 && b.fuel >= 2 && capFor(b) === 3 ? 3 : b.fire;   // a fire about to crown throws embers like a crown fire
    const sp = fire === 3 ? .14 + .12 * w.ws : fire === 2 && w.ws >= 2 ? .05 + .03 * w.ws : 0;
    if (!sp) continue;
    const dists = fire === 3 && w.ws >= 2 ? [2, 3] : [2];
    for (const dist of dists) {
      const [dx, dy] = D8[w.windTo], tx = b.x + dx * dist, ty = b.y + dy * dist;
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
  const fires = S.grid.filter(f => f.fire > 0), out = [];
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
  if (!chosen && !S.bossChoice) { S.bossChoice = { b: BOSS_ORDER[(S.bossN || 0) % BOSS_ORDER.length], hard: 0 }; emit('bossPick'); }
  const b = nextBoss(), land = S.grid.filter(t => burnable(t) && t.type !== 'town' && !t.fire);
  const far = land.filter(t => !nearTown(t, 3) && isForest(t)), tiles = [];
  if (b === 'heat') { const c = (far.length ? far : land).slice(); for (let i = 0; i < bossTier() && c.length; i++) tiles.push(c.splice(Math.floor(rnd() * c.length), 1)[0]); }
  else if (b === 'drought') { const peat = land.filter(t => t.type === 'peat' && !t.wet); const c = (peat.length > bossTier() ? peat : peat.concat(far)).slice(); for (let i = 0; i < 1 + bossTier() && c.length; i++) tiles.push(c.splice(Math.floor(rnd() * c.length), 1)[0]); }
  else if (b === 'arson') { const nt = land.filter(t => nearTown(t)); const t = planned(0, () => pick(nt.length ? nt : land)); if (t) tiles.push(t); }
  S.bossPlan = { boss: b, tiles: tiles.map(t => [t.x, t.y]) };
}
// Bosses come back stronger: after all three have appeared, the next round is level II, then III, ...
function bossTier() { return 1 + Math.floor((S.bossN || 0) / BOSS_ORDER.length); }
const ROMAN = ['', '', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];
function bossName(b) { const n = bossTier(); return BOSSES[b].name + (ROMAN[n] ?? ' ' + n); }
function planned(i, fallback) {   // the boss tile that was shown last season, if it can still burn
  const p = S.bossPlan && S.bossPlan.boss === S.boss && S.bossPlan.tiles[i];
  if (p) { const t = tile(p[0], p[1]); if (burnable(t) && !t.fire && t.type !== 'town') return t; }
  return fallback();
}
function burnStep(burning) {
  for (const b of burning) {
    if (b.fire === 0 || b.type === 'town') continue;
    b.fuel -= b.type === 'peat' ? .34 : b.fire >= 2 ? 1 : .5;
    if (b.fuel <= 0) { b.fire = 0; b.fuel = 0; b.type = 'burned'; b.fresh = 1; S.stats.burned++; S.ys.wild++; }
  }
}

// ---------- run / turns ----------
function newRun(opts = {}) {
  S = { practice: !!opts.practice, year: opts.practice ? 0 : 1, si: 0, turn: 0, hp: 50, maxHp: 50, energy: 0, maxEnergy: 3, deck: [], draw: [], hand: [], discard: [], played: [], exhaust: [],
    grid: [], weather: null, next: null, markers: [], allies: [], humanMod: 0, wave: 1, seen: {}, notes: [], logs: [], boss: null, charge: 0, iaFree: 0,
    diff: DIFFS[opts.diff] ? opts.diff : 'easy', stats: { burned: 0 }, ys: { wild: 0, rx: 0 }, hist: [], events: [], ver: 1, modal: null, orient: 0, mapW: MAP_START[0], mapH: MAP_START[1], mode: opts.mode === 'grow' ? 'grow' : 'season' };
  S.deck = (opts.practice ? PRACTICE_DECK : START_DECK).map(k => ({ id: uid++, k }));
  if (S.mode === 'grow' || S.practice) setMapSize(...MAP_START); else setMapSize(...DIFFS[S.diff].size);
  S.mapW = W; S.mapH = H;
  genMap(S.mode === 'grow' || S.practice ? {} : { towns: DIFFS[S.diff].towns });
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
  if (S.boss === 'heat') {   // everything already burning flares up in the heat
    let n = 0; for (const t of S.grid) if (t.fire > 0 && t.fire < capFor(t)) { t.fire++; n++; }
    for (let i = 0; i < bossTier(); i++) { const t = planned(i, () => pick((far.length ? far : land).filter(t => !t.fire))); if (t) { ignite(t, 2); S.events.push({ type: 'lightning', x: t.x, y: t.y }); } }
    log(T('The heat dome settles in: fires flare up, and a hot, dry storm starts new fire.'));
  } else if (S.boss === 'drought') {   // dry lightning hits peat that the drought has dried out deep down, and it catches
    const peat = land.filter(t => t.type === 'peat' && !t.wet);
    for (let i = 0; i < 1 + bossTier(); i++) { const c = (peat.some(t => !t.fire) ? peat : far).filter(t => !t.fire); if (!c.length) break; const t = planned(i, () => pick(c)); ignite(t, 2); S.events.push({ type: 'lightning', x: t.x, y: t.y }, { type: 'smoulder', x: t.x, y: t.y }); }
    log(T('Dry lightning hits peat that the flash drought has dried out deep down, and it catches.'));
  } else if (S.boss === 'arson') {   // the first fire is already lit when the season opens
    const nt = land.filter(t => nearTown(t)); const t = planned(0, () => pick(nt.length ? nt : land));
    if (t) { ignite(t, 2); S.events.push({ type: 'arson', x: t.x, y: t.y }); }
    log(T('The arsonist strikes before dawn: a fire is already burning near a community, and more are coming.'));
  }
}
function startSeason() {
  const s = season();
  S.events = [];
  if (S.practice || S.seasonWind == null || (s.k === 'spring' && (S.year - 1) % WIND_YEARS === 0)) S.seasonWind = ri(0, 7);   // prevailing wind holds for several years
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
    if (S.boss === 'drought') for (const t of S.grid) if (isForest(t)) t.fuel = Math.min(FT[t.type].max || 4, t.fuel + 1);
    note(BOSSES[S.boss].note);
    S.events.push({ type: 'boss', boss: S.boss });
    bossOpening();
  }
  S.bossPlan = null; planBoss();
  if (s.k === 'spring' && S.year > 1) {
    for (const t of S.grid) if (t.zombie) {
      t.zombie = 0; t.fire = 1; t.zFresh = 1; note('zombie');
      S.events.push({ type: 'zombie', x: t.x, y: t.y });
      log(T('A zombie fire breaks out of the ground!'));
    }
  }
  S.weather = null; S.next = S.preview && !s.plan ? S.preview.w : null;
  if (s.plan) { S.preview = null; makePreview(); }
  log(S.practice ? T('Practice year, {s} begins.', { s: s.name }) : T('Year {y}, {s} begins (wave {w}).', { y: S.year, s: s.name, w: S.wave }));
  emit('season', s.k);
  startTurn();
}
// Energy per turn (like Slay the Spire): refilled every turn, unspent energy is lost, so waiting is never free.
function energyMax() { return 3 + (sizeK() >= 1.3 ? 1 : 0) + (sizeK() >= 1.6 ? 1 : 0); }
function nextBoss() { return S.bossChoice ? S.bossChoice.b : BOSS_ORDER[(S.bossN || 0) % BOSS_ORDER.length]; }
function altBoss() { const n = BOSS_ORDER[(S.bossN || 0) % BOSS_ORDER.length]; return BOSS_ORDER[((S.bossN || 0) + 1) % BOSS_ORDER.length] === n ? BOSS_ORDER[0] : BOSS_ORDER[((S.bossN || 0) + 1) % BOSS_ORDER.length]; }
// the player chooses next season's boss: the standard one, or a harder one with a better reward
function chooseBoss(hard) { S.bossChoice = { b: hard ? altBoss() : BOSS_ORDER[(S.bossN || 0) % BOSS_ORDER.length], hard: hard ? 1 : 0 }; planBoss(1); bump(); }
// how many seasons until the next boss season (0 = this season is a boss)
const FIRST_BOSS = 3;   // the first two fire seasons are for learning the basics: the first boss comes in late summer of year 1
function bossSeason(si, year) { return !S.practice && !!(seasons()[si] && seasons()[si].boss) && (year - 1) * 3 + si >= FIRST_BOSS; }
function seasonsToBoss() { const ss = seasons(); for (let i = 0; i < 12; i++) { if (bossSeason((S.si + i) % ss.length, S.year + Math.floor((S.si + i) / ss.length))) return i; } return 99; }
function pw(k) { return (S.pw && S.pw[k]) || 0; }   // how many copies of a Plan are active this year
function startTurn() {
  S.turn++;
  S.weather = S.next || genWeather(S.weather);
  S.next = genWeather(S.weather);
  if (S.pyroWind) { S.weather.ws = 3; S.weather.windTo = S.pyroWind - 1; S.pyroWind = 0; }
  if (S.weather.ws >= 2 && !season().plan) note('wind');
  S.energy = energyMax() + (has('manager') ? 1 : 0);
  S.evac = 0;
  S.iaFree = has('ialead') ? 1 : 0; for (const t of S.grid) t.dousedT = 0; S.sel = null; S.pending = null;
  S.airFree = 0; S.prevFree = 0; S.playsT = 0; S.noSmoke = 0;
  genMarkers();
  draw(HAND_MAX + (has('remote') ? 1 : 0) + pw('model') + (has('forecaster') && S.weather.fwi >= 3 ? 1 : 0));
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
    if (S.hand.length >= HAND_MAX + 2 + (has('remote') ? 1 : 0) + pw('model') + (has('forecaster') ? 1 : 0)) break;
    S.hand.push(S.draw.pop());
  }
}
function endTurn() {
  if (S.over || S.modal || S.await) return;
  S.discard.push(...(S.played || []), ...S.hand.filter(c => !CARDS[c.k].token && !c.loan)); S.played = []; S.hand = []; S.sel = null; S.pending = null;
  S.events = [];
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
      const pt = S.grid.find(o => o.patrol && (o.dousedT || 0) < 1 + (radioNear(o) ? 1 : 0) + (o.patrolUp ? 1 : 0) + (lookoutNear(o) ? 1 : 0) && cheb(o, t) <= patrolR(o));
      if (pt) {   // the patrol runs over with buckets and drowns the new start
        pt.dousedT = (pt.dousedT || 0) + 1; S.stats.doused = (S.stats.doused || 0) + 1; S.ys.doused = (S.ys.doused || 0) + 1;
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
    const i = S.events.findIndex(e => ['lightning', 'human', 'arson', 'spot'].includes(e.type) && Math.abs(e.x - a.x) <= 1 && Math.abs(e.y - a.y) <= 1);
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
    S.pyroWind = ri(1, 8);
    const c = cl.reduce((a, t) => [a[0] + t.x, a[1] + t.y], [0, 0]);
    S.events.push({ type: 'pyrocb', x: Math.round(c[0] / cl.length), y: Math.round(c[1] / cl.length), hits });
    S.stats.pyrocb = (S.stats.pyrocb || 0) + 1;
    note('pyrocb'); log(T('PyroCb! {n} touching crown fires and the intense fire around them made their own thunderstorm: 3 strikes and violent winds.', { n: cl.length }));
  }
  // damage
  let dmg = 0; const hitTowns = [];
  for (const t of S.grid) if (t.type === 'town' && t.fire > 0) {
    const d = Math.ceil(Math.max(0, 3 * t.fire - (has('smartco') ? 2 : 0)) / (t.prot ? 2 : 1));
    dmg += d; if (d) hitTowns.push([t.x, t.y, d]);
    t.fire = 0;
  }
  if (S.evac) dmg = 0; else if (pw('eplan')) dmg = Math.ceil(dmg / 2);
  if (S.practice) dmg = Math.ceil(dmg / 2);
  const nb = S.grid.filter(t => t.fire > 0).length, smoke = S.noSmoke || pw('shelter') ? 0 : Math.floor(nb / (10 * sizeK()));
  if (smoke) note('smoke');
  const total = dmg + smoke; S.hp -= total; lost('town', dmg); lost('smoke', smoke); S.ys.dmg = (S.ys.dmg || 0) + total;
  if (S.crewLoss) { S.hp -= S.crewLoss; lost('crew', S.crewLoss); S.events.push({ type: 'hurt', d: S.crewLoss, label: 'crew lost' }); S.crewLoss = 0; }
  for (const [x, y, d] of hitTowns) S.events.push({ type: 'town', x, y, d });
  if (dmg || smoke) log(T('Fire reaches communities ({d}) and smoke spreads ({s}).', { d: dmg, s: smoke }) + ' -' + total + ' HP.');
  if (total > 0) S.events.push({ type: 'hurt', d: total });
  burnStep(burning);
  for (const t of S.grid) { if (!t.fire) t.watch = 0; if (t.retard > 0 && --t.retard === 0) t.drop = 0; if (S.turn >= 1 && t.zFresh && t.fire === 0) t.zFresh = 0; }
  bump();
  emit('turnEnd', S.events);
  if (S.hp <= 0) { S.over = 1; emit('over'); return; }
  if (S.turn >= season().turns) endSeason(); else startTurn();
}
function lost(src, n) { if (n > 0) { const h = S.stats.hp = S.stats.hp || {}; h[src] = (h[src] || 0) + n; } }   // where HP went, for the end-of-run review
function endSeason() {
  const s = season();
  if (s.plan) {
    if (S.year === 1 && !S.practice && !S.firstPick) { S.firstPick = 1; S.await = 1; emit('reward', 'first'); return; }   // the first card, before the first fire season
    log(T('Planning is over. The fire season begins.')); S.si++; startSeason(); return;
  }
  S.await = 1;
  S.wave += S.practice ? 0 : 1;
  if (!S.practice && S.mode === 'season' && S.wave === UNLOCK_WAVE) emit('unlock', S.diff);   // the next difficulty opens up
  const yearEnd = !S.practice && S.si === seasons().length - 1;
  if (yearEnd) {   // crews and patrols that made it through the year gain experience
    for (const t of S.grid) if (t.crew) { const r0 = crewRank(t); t.cxp = (t.cxp || 0) + 1; S.events.push({ type: 'rankup', x: t.x, y: t.y, r: crewRank(t), up: crewRank(t) > r0 }); log(crewRank(t) > r0 ? T('A crew survived the year and is now {r}: it cuts fires by 1 more and marches {n} tiles a turn.', { r: T(CREW_RANKS[crewRank(t)]), n: crewSteps(t) }) : T('A crew survived another year: it now marches {n} tiles a turn.', { n: crewSteps(t) })); }
    for (const t of S.grid) if (t.patrol) { const r0 = patrolR(t); t.pyr = (t.pyr || 0) + 1; if (patrolR(t) > r0) log(T('A patrol knows its beat after {n} years: it now covers {d}×{d} tiles.', { n: t.pyr, d: patrolR(t) * 2 + 1 })); }
  }
  for (const t of S.grid) if (S.practice) { t.patrol = 0; t.crew = 0; t.wetS = 0; }   // stationed crews and patrols stay for good (only the practice year clears them)
  if (!S.practice && S.si === seasons().length - 1) {   // ecosystem health is judged once a year
    const e = ecosystem().score;
    if (e < ECO_MIN) {
      const loss = Math.ceil((ECO_MIN - e) / 3);
      S.hp -= loss; lost('eco', loss); note('mosaic');
      log(T('Ecosystem health is {e}, below the minimum of {m}: the damaged forest costs {n} HP.', { e, m: ECO_MIN, n: loss }));
      emit('ecoHit', loss);
      if (S.hp <= 0) { S.over = 1; S.await = 0; emit('over'); return; }
    }
  }
  if (S.practice && S.si === seasons().length - 1) { emit('practiceDone'); return; }
  const allyLeft = Object.keys(ALLIES).some(a => !S.allies.includes(a)), wasBoss = !!S.boss;
  if (S.boss) { log(T('You outlasted the {b}.', { b: bossName(S.boss) })); S.boss = null; S.bossN = (S.bossN || 0) + 1; }
  S.lastBoss = wasBoss; if (wasBoss && S.hardBoss) { S.hardWon = 1; S.hardBoss = 0; }
  emit('reward', allyLeft && wasBoss ? 'ally' : 'card');
}
function afterReward() {
  S.await = 0;
  if (S.si === seasons().length - 1 && !S.practice) { const out = S.grid.filter(t => t.fire > 0).map(t => [t.x, t.y, t.fire]); winterTick(); emit('winter', out); }   // out: the fires the snow puts out
  else { S.si++; startSeason(); }
}
function smoulders() { return S.grid.filter(t => t.zombie); }   // fires that live on under the snow and come up in spring
function winterTick() {
  let dried = 0;
  for (const t of S.grid) {
    if (t.fire > 0) {
      const p = t.type === 'peat' ? (has('peatsci') ? .3 : .8) : (FT[t.type].crown && t.fuel >= 2 ? .18 : 0);
      if (rnd() < p) t.zombie = 1;
      t.fire = 0;
    }
    if (t.fuel0 && isForest(t) && t.type !== 'grass') { const ch = 1 - t.fuel / t.fuel0; if (ch > .3) t.age = Math.floor(t.age * (1 - ch)); }
    t.fuel0 = 0; t.wetS = 0;
    t.age++;
    if (t.type === 'burned') { t.type = t.origin === 'peat' ? 'peat' : 'grass'; t.age = 0; if (t.origin !== 'peat') note('regrowth'); }
    else if (t.type === 'grass' && t.age >= 2) { t.type = ['town', 'water'].includes(t.origin) ? 'grass' : t.origin; t.age = 1; }
    else if (t.type === 'brk') { t.type = 'grass'; t.age = 0; }
    t.fresh = 0; t.zFresh = 0; t.rxFresh = 0;
    t.fuel = fuelFor(t);
    if (t.wet > 0 && --t.wet === 0) dried++;
    if (t.rxd > 0) { t.rxd--; if (isForest(t)) t.fuel = Math.min(t.fuel, 1 + (4 - t.rxd)); }   // the understorey grows back after a prescribed burn
  }
  if (dried) log(T('Rewetted peat has dried out again on {n} tile(s). Rewet it to protect it.', { n: dried }));
  S.energy = 0; S.pw = {}; S.humanMod = 0;   // plans and education campaigns last one year
  S.hist.push({ y: S.year, wild: S.ys.wild, rx: S.ys.rx, eco: ecosystem().score, doused: S.ys.doused || 0, dmg: S.ys.dmg || 0 }); S.ys = { wild: 0, rx: 0 };
  S.winterOpts = shuffle(['rest', 'train', 'grant', 'council', 'fuel']).slice(0, 2);
  if (S.grid.some(t => FT[t.type].crown && t.fuel >= 5)) note('fuel');
  bump();
}
function nextYear() {
  S.year++; S.si = 0;
  if (S.mode === 'grow' && !S.practice) growMap();   // growing-region mode: the region gets bigger every year
  note('climate');
  startSeason();
}

// ---------- cards ----------
function nearLake(t) { return S.grid.some(o => o.type === 'water' && cheb(o, t) <= 2); }
// a lookout tower makes fire-fighting and prevention cheaper around it: 5x5 for a lookout, 9x9 for a super lookout (t.tower = radius)
function crewRank(t) { return !t.crew ? 0 : Math.min(2, t.cxp || 0); }   // cxp = years survived: 0 rookie, 1 experienced, 2+ veteran
function crewSteps(t) { return 1 + Math.min(3, t.cxp || 0); }   // a crew marches 1 tile a turn, plus 1 for every year it has survived
function patrolR(t) { return 1 + Math.floor((t.pyr || 0) / 2); }   // a patrol's beat grows by 1 tile every 2 years it has walked it
function anchored(t) { return nbrs(t).some(n => n.type === 'brk' || n.type === 'water' || (n.type === 'burned' && !n.fire)); }
function radioNear(t) { return S.grid.some(o => o.radioT && cheb(o, t) <= RADIO_R); }   // a radio tower links every crew and patrol in range
function lookoutNear(t) { return S.grid.some(o => o.tower && cheb(o, t) <= o.tower); }
function costOf(card, t) {
  const k = card.k; let c = CARDS[k].cost;
  if (k === 'bomber') { if (has('pilot')) c = 1; else if (t && nearLake(t)) c--; if (S.boss === 'drought') c++; }
  if (k === 'rx' && has('keeper')) c = 0;
  if (k === 'crew' && S.iaFree) c = 0;
  if (k === 'heli' && t && nearWater(t, 3)) c = 0;
  if (t && lookoutNear(t) && ['Suppress', 'Prevent'].includes(CARDS[k].cat)) c--;
  if (CARDS[k].air) c -= pw('airboss');
  if ((CARDS[k].air && S.airFree) || (CARDS[k].cat === 'Prevent' && S.prevFree)) c = 0;
  if (k === 'burnout' && t && anchored(t)) c = 0;   // combo: a burnout anchored on a barrier
  if (card.up) c--;   // upgraded in winter training
  return Math.max(0, c);
}
// why a card costs what it does here: [{d: change, why}] (shown on the card and in the confirm bar)
function costWhy(card, t) {
  const k = card.k, out = [];
  if (k === 'bomber') { if (has('pilot')) out.push({ d: 1 - CARDS[k].cost, why: T('pilot') }); else if (t && nearLake(t)) out.push({ d: -1, why: T('lake nearby') }); if (S.boss === 'drought') out.push({ d: 1, why: T('drought') }); }
  if (k === 'rx' && has('keeper')) out.push({ d: -CARDS[k].cost, why: ALLIES.keeper.name });
  if (k === 'crew' && S.iaFree) out.push({ d: -CARDS[k].cost, why: T('crew boss') });
  if (k === 'heli' && t && nearWater(t, 3)) out.push({ d: -CARDS[k].cost, why: T('lake close') });
  if (t && lookoutNear(t) && ['Suppress', 'Prevent'].includes(CARDS[k].cat)) out.push({ d: -1, why: T('lookout') });
  if (CARDS[k].air && pw('airboss')) out.push({ d: -pw('airboss'), why: T('air attack officer') });
  if ((CARDS[k].air && S.airFree) || (CARDS[k].cat === 'Prevent' && S.prevFree)) out.push({ d: -9, why: T(CARDS[k].air ? 'bird dog' : 'fuel survey') });
  if (k === 'burnout' && t && anchored(t)) out.push({ d: -CARDS[k].cost, why: T('anchor point') });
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
function townDist(t) { let d = 99; for (const o of S.grid) if (o.type === 'town') d = Math.min(d, cheb(o, t)); return d; }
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
function rxRisk(card) { const f = S.weather.fwi, safe = (has('keeper') ? 2 : 1) + (card && card.up ? 1 : 0); return f <= safe ? 0 : f === safe + 1 ? .35 : .7; }
function validTarget(k, t) {
  switch (CARDS[k].target) {
    case 'fire': return t.fire > 0;
    case 'land': return t.type !== 'water';
    case 'unburned': return t.fire === 0 && isForest(t);
    case 'nearfire': return t.fire === 0 && isForest(t) && t.fuel > 0 && nbrs(t).some(n => n.fire > 0);
    case 'young': return t.fire === 0 && ['grass', 'burned', 'brk'].includes(t.type);
    case 'peat': return t.type === 'peat';
    case 'town': return t.type === 'town';
    case 'marker': return S.markers.some(m => m.x === t.x && m.y === t.y);
    case 'tower': return t.fire === 0 && !t.tower && !t.radioT && !['water', 'town'].includes(t.type);
    case 'lookout': return t.tower > 0 && !t.bigTower;
    case 'farfire': return t.fire > 0 && t.fire < 3 && !t.watch && townDist(t) >= 4;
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
    case 'bomber': case 'sprink': return [t, ...nbrs(t)];
    case 'retard': return [t, ...nbrs(t, D4)];
    case 'brk': { const d = orient ? [0, 1] : [1, 0], out = [t]; for (let i = 1; i < (up ? 3 : 2); i++) { const x = t.x + d[0] * i, y = t.y + d[1] * i; if (!inb(x, y) || !validTarget('brk', tile(x, y))) break; out.push(tile(x, y)); } return out; }
    case 'rx': return [t, ...nbrs(t, D4).filter(n => n.type === t.type && n.fire === 0)];
    case 'peat': return [t, ...nbrs(t).filter(n => n.type === 'peat')];
    case 'look': return S.grid.filter(o => cheb(o, t) <= 2);
    case 'radio': return S.grid.filter(o => cheb(o, t) <= RADIO_R);
    case 'superlook': return S.grid.filter(o => cheb(o, t) <= 4);
    case 'patrol': return S.grid.filter(o => cheb(o, t) <= 1);
    case 'smart': return S.grid.filter(o => o.type === 'town' && (o === t || Math.abs(o.x - t.x) + Math.abs(o.y - t.y) === 1));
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
  if (!['rx', 'brk', 'retard', 'sprink', 'peat', 'smart'].includes(k)) return out;
  for (const m of S.markers) {
    const n = area.find(a => a.x === m.x && a.y === m.y); if (!n || m.kind === 'arson') continue;
    const before = igniteChance(n, m.kind), keep = { type: n.type, fuel: n.fuel, rxd: n.rxd, retard: n.retard, wetS: n.wetS, wet: n.wet, prot: n.prot };
    if (k === 'rx') { n.rxd = 4; n.fuel = Math.min(n.fuel, 1); } else if (k === 'brk') { n.type = 'brk'; n.fuel = 0; } else if (k === 'retard') n.retard = 2;
    else if (k === 'sprink') n.wetS = 1; else if (k === 'peat') n.wet = 5; else n.prot = 1;
    const after = igniteChance(n, m.kind); Object.assign(n, keep); out.push([before, after]);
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
    case 'heli': case 'scoop2': case 'handline': return fireCutText(t, k === 'handline' ? lineCut(card, t) : k === 'heli' && card.up ? 2 : 1);
    case 'coord': { const n = coordN(card), c = coordPlan(n); return T('Coordinated Attack. Cuts from the cards you played this turn: {n}. Fires it weakens: {f}.', { n, f: c.length }); }
    case 'night': return T('Night Shift. Crews that march and fight right now: {n}.', { n: S.grid.filter(o => o.crew).length });
    case 'workday': return T('Community Workday. Communities with FireSmart homes or sprinklers: {n}. HP healed: {h}.', { n: readyTowns().length, h: readyTowns().length * (card.up ? 5 : 3) });
    case 'monitor': return T('Let this fire burn under watch: it can never become a crown fire. +1 budget, draw 1.');
    case 'smart': return T('FireSmart homes here for good: this community rarely catches fire, and fire costs half the HP.');
    case 'bomber': return fireCutText(t, 9) + ' ' + T('It also cools {n} burning tile(s) nearby.', { n: a.filter(n => n !== t && n.fire > 0).length });
    case 'rx': { const r = rxRisk(card) * (anchored(t) ? .5 : 1); return T('Prescribed burn on {n} tile(s) of {f}.', { n: a.length, f: lc(FT[t.type].name) }) + ' ' + (r ? T('{p}% chance it escapes in this weather!', { p: Math.round(r * 100) }) : T('Weather is inside the prescription: safe.')); }
    case 'peat': return T('Rewets {n} peat tile(s): they cannot burn at all for 5 years.', { n: a.length });
    case 'brk': return T('Fuel break across {n} tile(s). Press R to rotate.', { n: a.length });
    case 'retard': return T('Retardant on {n} tiles.', { n: a.length });
    case 'patrol': { const n = S.markers.filter(m => cheb(m, t) <= 1).length; return T('Ground patrol for the rest of the game (the card leaves your deck for good): puts out 1 new fire per turn in the highlighted 3×3 area.') + (n ? ' ' + T('Ignition markers in range now: {n}.', { n }) : ''); }
    case 'superlook': return T('Upgrade this lookout to a super lookout: Suppress and Prevent cards within 4 tiles cost 1 less, and new fires there are half as likely to start.');
    case 'radio': return T('Build a radio tower here, for good. Crews within {n} tiles always get a warning to escape, and patrols there catch 2 fires per turn.', { n: RADIO_R });
    case 'look': return T('Build a lookout here for good. Suppress and Prevent cards in the highlighted 5×5 area cost 1 less.');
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
    case 'hotshot': case 'crew': { t.crew = 1; t.crewP = k === 'hotshot' ? 1 : 0; t.cxp = card.up ? (k === 'hotshot' ? 2 : 1) : 0; fx.station = 1; log(T('A ground crew is stationed here for good. Each turn it marches toward the nearest fire and fights it.')); } break;
    case 'bomber': scorch(t); t.fire = 0; t.retard = Math.max(t.retard, 1); for (const n of nbrs(t)) n.fire = Math.max(0, n.fire - (card.up ? 2 : 1)); foamOn(t); break;
    case 'retard': for (const n of areaOf(k, t)) { n.retard = card.up ? 3 : 2; n.drop = 1; } break;   // drop: 1 = red retardant, 2 = foam (only for the look of the ground)
    case 'brk': for (const n of areaOf(k, t, S.orient, card.up)) { n.type = 'brk'; n.fuel = 0; } break;
    case 'rx': {
      const set = areaOf(k, t);
      if (rnd() < rxRisk(card) * (anchored(t) ? .5 : 1)) { t.fire = Math.min(2, capFor(t)); fx.escaped = 1; log(T('The prescribed burn escaped in dry weather!')); }
      else { for (const n of set) underburn(n); S.ys.rx += set.length; log(T('Prescribed burn cleared the forest floor on {n} tiles: the trees stand, the fuel under them is gone.', { n: set.length })); }
      break;
    }
    case 'burnout': t.type = 'burned'; t.fuel = 0; t.fresh = 1; S.ys.rx++;
      if (!card.up && rnd() < (S.weather.ws >= 2 ? .3 : .15)) { const c = nbrs(t).filter(burnable); if (c.length) { const n = pick(c); ignite(n, 1); log(T('The burnout threw a spot fire.')); } } break;
    case 'aspen': t.type = 'aspen'; t.origin = 'aspen'; t.age = 0; t.fuel = fuelFor(t); if (has('ecolog')) draw(1); break;
    case 'peat': for (const n of areaOf(k, t)) { n.wet = 5; n.zombie = 0; } break;
    case 'edu': S.markers = S.markers.filter(m => m.kind === 'lightning'); if (S.preview) S.preview.m = S.preview.m.filter(m => m.kind === 'lightning'); S.humanMod++; break;
    case 'smart': for (const o of areaOf(k, t)) o.prot = 1; break;
    case 'evac': S.evac = 1; if (card.up) S.noSmoke = 1; log(T('Evacuation plan in place: fire reaching a community costs no HP this turn.')); break;
    case 'sprink': for (const n of areaOf(k, t)) n.wetS = 1; break;
    case 'radio': t.radioT = 1; log(T('A radio tower now links every crew and patrol within {n} tiles.', { n: RADIO_R })); break;
    case 'look': t.tower = 2; log(T('A fire lookout tower now watches over the area around it.')); break;
    case 'superlook': t.tower = 4; t.bigTower = 1; log(T('The lookout is now a super lookout: it watches a wide area and spots new fires early.')); break;
    case 'aid': draw(3); break;
    case 'brief': S.energy += 3; draw(1); break;
    case 'heli': case 'scoop2': fx.f0 = t.fire; cut(t, k === 'heli' && card.up ? 2 : 1); foamOn(t); if (k === 'heli') draw(1); break;
    case 'birddog': S.airFree = 1; draw(1); break;
    case 'handline': fx.f0 = t.fire; cut(t, lineCut(card, t)); draw(1); break;
    case 'night': S.events = []; { const c = S.grid.find(o => o.crew); if (c) { fx.x = c.x; fx.y = c.y; } } crewTurn(); fx.then = S.events; S.events = []; log(T('Night shift: every stationed crew moves and fights now.')); break;
    case 'coord': { const c = coordPlan(coordN(card)); if (c.length) { fx.x = c[0].t.x; fx.y = c[0].t.y; } fx.area = c.map(o => [o.t.x, o.t.y]); fx.before = c.map(o => o.t.fire); for (const o of c) o.t.fire = o.f; log(T('Coordinated attack. Fires cut: {n}.', { n: c.length })); break; }
    case 'monitor': t.watch = 1; t.rxEver = 1; S.energy++; draw(1); S.stats.watched = (S.stats.watched || 0) + 1; log(T('This fire is left to burn under watch. It thins the forest without becoming a crown fire.')); break;
    case 'workday': { const c = readyTowns(), h = Math.min(S.maxHp - S.hp, c.length * (card.up ? 5 : 3)); S.hp += h; for (const g of c) for (const n of new Set(g.flatMap(o => nbrs(o)))) if (isForest(n) && !n.fire) n.fuel = Math.max(1, n.fuel - 1); fx.area = c.flat().map(o => [o.x, o.y]); fx.before = []; log(T('Community workday: brush cleared around the homes. +{h} HP.', { h })); break; }
    case 'drone': if (rnd() < rxRisk(card) * .5) { t.fire = Math.min(2, capFor(t)); fx.escaped = 1; log(T('The drone burn escaped in dry weather!')); } else { underburn(t); S.ys.rx++; } draw(1); break;
    case 'fuelmap': S.prevFree = 1; draw(1); break;
    case 'sat': draw(2); if (S.grid.some(o => o.fire > 0)) S.energy++; break;
    case 'dispatch': { const n = S.hand.length; S.discard.push(...S.hand.filter(c => !CARDS[c.k].token && !c.loan)); S.hand = []; draw(n + 1); break; }
    case 'volunteer': { let n = 0; for (const o of S.grid) if (o.fire > 0 && S.grid.some(tw => tw.type === 'town' && cheb(tw, o) <= 2)) { cut(o, 1); n++; } log(T('Volunteer firefighters knock down {n} fire(s) near communities.', { n })); break; }
    case 'shelter': if (card.up) S.hp = Math.min(S.maxHp, S.hp + 4); log(T('Clean-air shelters open: smoke costs no HP for the rest of the year.')); break;
    case 'patrol': t.patrol = 1; t.pyr = 0; t.patrolUp = card.up ? 1 : 0; log(T('A ground patrol starts walking its beat. It stays for good.')); break;
  }
  if (pw('burnboss') && ['rx', 'drone', 'burnout'].includes(k)) { let n = 0; const done = new Set(); for (const [x, y] of fx.area) for (const o of nbrs(tile(x, y))) if (o.fire > 0 && !done.has(o) && !(fx.escaped && o === t)) { done.add(o); cut(o, pw('burnboss')); n++; } if (n) log(T('Burn Boss: the burn also takes the fuel from the fires next to it.')); }
  if (card.up && !UPGRADES[k]) draw(1);   // cards without a special upgrade draw 1 when trained
  if (CARDS[k].air && S.airFree && k !== 'birddog') S.airFree = 0;
  if (def.cat === 'Prevent' && S.prevFree) S.prevFree = 0;
  if (def.plan) { S.pw = S.pw || {}; S.pw[k] = (S.pw[k] || 0) + 1; log(T('New plan for the rest of the year: {c}.', { c: def.name })); }
  if (def.cat === 'Prevent' && t && pw('mosaic')) draw(pw('mosaic'));
  S.playsT = (S.playsT || 0) + 1; if (pw('ics') && S.playsT % 3 === 0) { S.energy += pw('ics'); log(T('Incident Command: +1 budget.')); }
  if (k === 'bomber' && pw('shuttle')) for (let i = 0; i < pw('shuttle'); i++) S.hand.push({ id: uid++, k: 'scoop2' });
  if ((fx.station || k === 'patrol' || def.perm) && !S.practice) S.deck = S.deck.filter(c => c.id !== card.id);   // what you place on the map stays for good, and its card leaves your deck
  else if (!def.token && !card.loan) (def.ex || def.plan || fx.station ? S.exhaust : S.played = S.played || []).push(card);   // runs saved before S.played existed do not have it yet
  if (k === 'rx') note('mosaic');
  bump();
  emit('played', fx);
  return true;
}
function foamOn(t) { if (pw('foam')) for (const n of [t, ...nbrs(t, D4)]) if (n.type !== 'water') { n.retard = Math.max(n.retard, 2); n.drop = 2; } }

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
  if (nb.some(n => n.type === 'water')) return false;               // a lake is a safety zone
  const land = nb.filter(n => n.type !== 'water');
  return land.every(n => n.fire > 0) && land.filter(n => n.fire === 3).length >= 3;
}
function crewTurn() {
  const crews = S.grid.filter(t => t.crew), acts = [];
  for (const t0 of crews) {
    let t = t0;
    if (t.fire === 0) {
      const fires = S.grid.filter(f => f.fire > 0);   // crews head for the nearest fire anywhere on the map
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
      const f0 = t.fire; scorch(t); cut(t, 2 + (t.crewP || 0) + pw('camp') + crewRank(t) + (t.retard ? 1 : 0));
      acts.push({ type: 'crewact', x: t.x, y: t.y, f0, f1: t.fire });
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
    S.crewLoss = (S.crewLoss || 0) + 10;
    note('lces');
    log(T('A ground crew was surrounded by crown fire with no escape route and no safety zone. They did not survive.'));
  }
}

// A prescribed burn in the boreal is a surface fire: it eats litter, moss, deadfall and the small
// understorey trees (ladder fuels), while most mature trees survive. Fuel drops and crowning is impossible
// until the understorey grows back (a few years).
function underburn(t) { t.rxd = 4; t.rxEver = 1; t.fuel = Math.min(t.fuel, 1); t.fresh = 0; t.rxFresh = 1; }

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
function cardChoices() {   // 3 offers. The first one always fits the deck: a card from its leading strategy, preferably one that combines with what you have
  const opts = [];
  if (!S.practice && deckStrat()[0].n >= 1) {
    const top = STRATS[deckStrat()[rnd() < .75 ? 0 : 1].s].cards;
    for (let i = 0; i < 6 && !opts.length; i++) { const c = rollRarity().filter(k => top.includes(k)), l = c.filter(k => worksWith(k).length); if (c.length) opts.push(pick(l.length ? l : c)); }
  }
  while (opts.length < 3) { const k = pick(rollRarity()); if (!opts.includes(k)) opts.push(k); }
  return shuffle(opts);
}
const BONUS_YEARS = 3;
function bonusDue() { return !S.practice && (S.year <= BONUS_YEARS || season().bonus); }   // a second card pick: after every fire season in the first years, later only after midsummer
function firstChoices() { return shuffle(Object.keys(FIRST_PICKS)).slice(0, 3).map(s => pick(FIRST_PICKS[s])); }
// a new card goes on top of the draw pile, so you can play it next turn
function gainCard(k) {
  const c = { id: uid++, k }; S.deck.push(c);
  if (S.winter || S.si === seasons().length - 1 && !season().plan) c.nw = 1; else S.draw.push({ ...c });
}
function rareChoices() { const pool = shuffle([...RARE, ...UNCOMMON]), i = pool.findIndex(k => worksWith(k).length); if (i > 0) pool.unshift(pool.splice(i, 1)[0]); return pool.slice(0, 3); }   // one of them fits your deck
function allyChoices() {
  const left = Object.keys(ALLIES).filter(a => !S.allies.includes(a));
  // the two featured scientists show up early so players meet them
  const featured = left.filter(a => ALLIES[a].person);
  const rest = shuffle(left.filter(a => !ALLIES[a].person));
  return shuffle([...featured.slice(0, 1), ...rest]).slice(0, 3);
}
function addAlly(a) {
  S.allies.push(a);
  if (a === 'smartco') { S.maxHp += 10; S.hp = Math.min(S.maxHp, S.hp + 10); }
  log(T('{a} joins you.', { a: ALLIES[a].name }));
}

// ---------- ecosystem ----------
function ecosystem() {
  const land = S.grid.filter(t => t.type !== 'water' && t.type !== 'town');
  const young = land.filter(t => ['grass', 'burned', 'brk'].includes(t.type) || t.fuel <= 2).length;
  const old = land.filter(t => t.fuel >= 5 || (t.type === 'peat' && t.fuel >= 4)).length;
  const mid = land.length - young - old;
  const p = [young, mid, old].map(v => v / land.length);
  const bal = 1 - p.reduce((a, v) => a + Math.abs(v - 1 / 3), 0) * .75;
  const cover = land.filter(t => !['burned', 'brk'].includes(t.type)).length / land.length;
  return { score: Math.round(100 * bal * (.5 + .5 * cover)), young, mid, old };
}

// ---------- notes / log ----------
function note(k) {
  if (!S || S.seen[k]) return; S.seen[k] = 1; S.notes.unshift(k);
  emit('note', k);
}
function log(s) { S.logs.unshift(s); S.logs = S.logs.slice(0, 40); }
