// ---------- Boreal Fire Seasons: good spots ----------
// goodSpots(card) gives up to 3 tiles where this card helps most right now: [{ t, why, r }]. why = a reason of at most 6 words,
// r = the direction for a fuel break. It only uses what the player can see: fires, markers, the forecast, fuel, homes and orders.
// When nothing is worth it (for example a prescribed burn in dangerous weather) the list is empty.
const goodSpots = (() => {
  const home = t => { const d = townDist(t); return t.type === 'town' ? 6 : d <= 1 ? 3 : d <= 2 ? 2 : d <= 3 ? 1.4 : 1; };   // how bad fire is here
  const peaty = t => t.type === 'peat' && !t.wet ? 2.2 : 1;
  const nearHomes = t => townDist(t) <= 3;
  let I = null;   // what is going on this turn, collected once per call
  function look() {
    const fc = new Map(spreadForecast(.05).map(o => [o.t, o.p]));
    for (const o of spotForecast()) fc.set(o.t, Math.max(fc.get(o.t) || 0, o.p));
    const mk = new Map(S.markers.map(m => [tile(m.x, m.y), igniteChance(tile(m.x, m.y), m.kind)]));
    return { fc, mk, crown: new Set(crownForecast()), crews: S.grid.filter(t => t.crew), posts: S.grid.filter(t => t.patrol), towers: S.grid.filter(t => t.tower), fires: S.grid.filter(t => t.fire > 0) };
  }
  const p = t => I.fc.get(t) || 0, mark = t => I.mk.get(t) || 0;
  function danger(t) { let v = t.fire * home(t) * peaty(t) + (I.crown.has(t) ? 1.5 : 0); for (const n of nbrs(t)) if (burnable(n)) v += .35 * t.fire * home(n) * peaty(n) * Math.min(1.5, flam(n)); return v; }
  const worth = t => nearHomes(t) || peaty(t) > 1 || I.crown.has(t) || t.fire === 3;   // a small fire in remote forest may be left to burn
  const fireWhy = t => nbrs(t).some(n => n.type === 'town') ? 'This fire is next to homes' : nearHomes(t) ? 'This fire is close to homes' : peaty(t) > 1 ? 'Burning peat costs the most climate' : t.fire === 3 ? 'A crown fire spreads very fast' : 'About to become a crown fire';
  // each rule: score (0 or less = no), reason. area cards look at every tile they touch
  const sum = (a, f) => a.reduce((n, t) => n + f(t), 0);
  const hit = (k, n) => t => {   // cards that cut one fire, by n
    if (!worth(t) || n < 9 && cutTo(t.fire, n) === t.fire) return 0;
    const ring = k === 'bomber' ? nbrs(t).filter(o => o.fire > 0) : [];
    return [danger(t) * (n >= 9 ? 1 : (t.fire - cutTo(t.fire, n)) / t.fire) + sum(ring, o => .5 * danger(o)), ring.length > 1 ? 'Hits {n} fires at once' : fireWhy(t), { n: ring.length + 1 }];
  };
  const burn = k => t => {
    if (rxRisk({ k }) > 0) return 0;
    const a = k === 'rx' ? areaOf('rx', t) : [t], v = sum(a, n => n.rxd > 0 ? -.5 : Math.max(0, n.fuel - 1) * (FT[n.type].crown ? 1 : .4) * (home(n) > 1 ? home(n) / 2 : .3) * (1 + 2 * p(n)) + 3 * mark(n));
    return [v, a.some(mark) ? 'A fire may start right here' : a.some(p) ? 'Fire may spread to this forest' : nearHomes(t) ? 'Much fuel close to homes' : 'Old forest with much fuel'];
  };
  const camp = t => {
    if (mark(t) || nbrs(t).filter(n => n.fire === 3).length > 1) return 0;   // not on a tile that may catch fire, and always with a way out
    const far = I.crews.some(c => cheb(c, t) <= 2) ? 1.5 : 0;
    if (I.duty.length) { let b = null, v = 0; for (const [x, w] of I.duty) if (w > v && cheb(x, t) <= 1) { v = w; b = x; } return [!b ? 0 : v * 2 - far * 2, !b ? '' : nearHomes(b) ? 'Next to the fire near homes' : 'Next to the most dangerous fire']; }
    let v = townDist(t) <= 1 ? 1 : 0, n = 0; for (const [m, c] of I.mk) if (cheb(m, t) <= 2 && (crewsFightAll() || townDist(m) <= ZONE_R + 1)) { v += c * home(m); n++; }
    return [townDist(t) > 2 ? 0 : v - far, n > 1 ? 'Close to {n} possible new fires' : n ? 'Close to a possible new fire' : 'Close to homes, ready for summer', { n }];
  };
  const RULES = {
    bomber: hit('bomber', 9), scoop2: hit('scoop2', 1),
    heli: (t, c) => hit('heli', c.up ? 2 : 1)(t), handline: (t, c) => hit('handline', lineCut(c, t))(t),
    crew: camp, hotshot: camp,
    patrol: t => { let v = 0, n = 0; for (const [m, c] of I.mk) if (cheb(m, t) <= 1) { v += 2 * c * home(m); n++; } v += townDist(t) <= 1 ? 1.5 : townDist(t) <= 2 ? .7 : 0; if (I.posts.some(o => cheb(o, t) <= patrolR(o) + 1)) v -= 2; return [v, n > 1 ? 'Covers {n} possible new fires' : n ? 'Covers a possible new fire' : 'People start fires near homes', { n }]; },
    rx: burn('rx'), drone: burn('drone'),
    retard: t => { const a = areaOf('retard', t).filter(n => burnable(n) && !n.retard); return [sum(a, n => (p(n) + mark(n)) * home(n) * peaty(n)) - .4, a.some(n => n.type === 'town' && p(n)) ? 'Protects homes from this fire' : a.some(p) ? 'Slows the fire on {n} tiles' : 'A fire may start here', { n: a.filter(p).length }]; },
    burnout: t => [t.type === 'peat' ? 0 : p(t) * home(t) * (anchored(t) ? 1.5 : 1) - .4, anchored(t) ? 'Starves the fire, no spot-fire risk' : nearHomes(t) ? 'Starves the fire near homes' : 'Takes the fuel from this fire'],
    brk: (t, c) => {   // the best direction for this tile: across the way to homes, on the side the wind comes from
      let b = [0]; for (let r = 0; r < 3; r++) {
        const a = areaOf('brk', t, r, c.up); if (a.length < 2 || a.some(n => n.type === 'peat')) continue;
        const v = sum(a, n => { const lee = nbrAt(n, S.preview ? S.preview.w.windTo : S.weather.windTo); return p(n) * home(n) * 2 + (lee && townDist(lee) < townDist(n) && townDist(n) <= 2 ? .5 * Math.max(0, n.fuel - 2) : 0); }) - .6;
        if (v > b[0]) b = [v, a.some(p) ? 'Stops the fire near homes' : 'Shields homes from the wind side', null, r]; } return b; },
    aspen: t => [townDist(t) <= 2 ? 3 - townDist(t) + (t.type === 'burned' ? .5 : 0) : 0, 'A green firebreak near homes'],
    peat: t => { const a = areaOf('peat', t).filter(n => !n.wet && !n.fire); return [a.length < 2 ? 0 : sum(a, n => 1 + 4 * (p(n) + mark(n))), a.some(n => p(n) + mark(n)) ? 'Fire may reach this peat' : 'Protects {n} peat tiles', { n: a.length }]; },
    beaver: t => { const a = areaOf('beaver', t).filter(burnable); return [t.type === 'burned' || a.some(pondNear) ? 0 : .5 + sum(a, n => (p(n) + mark(n)) * home(n) * .5 + (townDist(n) <= 2 ? .25 : 0) + (peaty(n) > 1 ? .2 : 0)), a.some(n => townDist(n) <= 1) ? 'A wet firebreak near homes' : a.some(n => peaty(n) > 1) ? 'Keeps the peat around it moist' : 'A wet firebreak for good']; },
    smart: t => [t.prot ? 0 : areaOf('smart', t).filter(o => !o.prot).length + 5 * p(t) + sum(nbrs(t), n => mark(n) + p(n)) + .1 * sum(nbrs(t), n => n.fuel), p(t) ? 'Fire may reach these homes' : 'These homes are not FireSmart yet'],
    sprink: t => { const a = areaOf('sprink', t).filter(n => !n.wetS); return [sum(a, n => (p(n) + .6 * mark(n)) * home(n)), a.some(p) ? 'Fire may reach these homes' : 'A fire may start close by']; },
    look: t => [townDist(t) !== 1 || I.towers.some(o => cheb(o, t) <= 3) ? 0 : 1 + I.posts.filter(o => cheb(o, t) <= 2).length + .1 * sum(S.grid.filter(o => o.type === 'town'), o => cheb(o, t) <= 2 ? 1 : 0), 'Cheaper cards around these homes'],
    radio: t => { const c = I.crews.concat(I.posts); return [c.length ? c.filter(o => cheb(o, t) <= RADIO_R).length / c.length + .1 * (nearHomes(t) ? 1 : 0) - .01 * (Math.abs(t.x - W / 2) + Math.abs(t.y - H / 2)) : 0, 'Reaches your crews and patrols']; },
    monitor: t => [t.type === 'peat' ? 0 : capFor(t) === 3 ? 2 : 1, 'Far from homes, good for nature']
  };
  return function goodSpots(card) {
    const rule = RULES[card.k]; if (!rule || !S || !S.weather) return [];
    I = look(); I.duty = ['crew', 'hotshot'].includes(card.k) ? crewFires().map(t => [t, danger(t)]) : [];   // the fires crews go to under their orders
    const L = [];
    for (const t of S.grid) { if (!validTarget(card.k, t)) continue; const r = rule(t, card); if (r && r[0] > .3) L.push({ t, v: r[0], why: r[1], n: r[2], r: r[3] }); }
    L.sort((a, b) => b.v - a.v);
    const out = [], fire = CARDS[card.k].target === 'fire';
    for (const o of L) {
      if (out.length === 3 || out.length && o.v < out[0].v * .4) break;   // only spots that are nearly as good as the best one
      if (out.some(q => cheb(q.t, o.t) <= (fire ? 0 : 2)) || costOf(card, o.t) > S.energy) continue;
      out.push({ t: o.t, why: T(o.why, o.n || {}), r: o.r });
    }
    return out;
  };
})();
