// ---------- Boreal Fire Seasons: strategies that level up, decade goals, climate levels, landscape codes ----------
// Four small systems on top of the rules in game.js. Everything here is content plus the functions game.js asks.

// ---- strategies level up ----
// Every card you play gives its strategy 1 point, or 3 if it stays on the map for good. Points buy three permanent gains per strategy.
live('LEVEL_AT', () => classroom() ? [6, 15, 30] : [8, 24, 50]);
const PERKS = {
  air: [['Regional air base', 'Aircraft no longer cost extra over remote forest.'],
    ['Bigger drops', 'Water Bombers cool the 6 tiles around the fire by 1 more. Helitack Buckets and Second Scoops cut 1 more.'],
    ['Fleet on standby', 'Your first aircraft card each turn costs 0. Burning tiles that water hits stay wet until winter.']],
  crew: [['Packed and ready', 'Stationed crews march 1 tile farther each turn.'],
    ['Practised teams', 'Stationed crews cut fires by 1 more, and every patrol catches 1 more new fire a turn.'],
    ['Fire managers', 'Fire is half as likely to spread next to a crew or patrol. Fires they fight count as planned fire for ecosystem health.']],
  burn: [['Burn window', 'Planned burns stay safe at one danger level higher.'],
    ['Patchwork', 'No crown fire on a tile next to land that burned in the last 20 years.'],
    ['Tended land', 'Planned burns and watched fires count double for ecosystem health.']],
  intel: [['Early warning', 'You see tomorrow\'s weather, and draw 1 extra card in spring.'],
    ['Shared control room', 'Draw 1 extra card every turn.'],
    ['Fully staffed centre', '+1 budget every turn. The first card you swap each turn is free.']],
  community: [['Fire bans that work', '1 fewer human ignition every turn.'],
    ['Strong towns', 'Communities rebuild 20 health every decade, not 10. Smoke does half the harm.'],
    ['Public support', 'While community health is 80 or more: +1 budget and +1 card every turn.']]
};
const STRAT_KEYS = Object.keys(PERKS), STRAT_OF = { peat: 'burn', scoop2: 'air' };   // these two are in no list of STRATS
for (const s of STRAT_KEYS) for (const k of STRATS[s].cards) if (!STRAT_OF[k]) STRAT_OF[k] = s;   // a card in two strategies counts for the first
const cardPts = k => CARDS[k].perm || ['crew', 'hotshot', 'patrol'].includes(k) ? 3 : 1;
const trackPts = s => S.practice ? 0 : (S.tr && S.tr[s]) || 0;
function trackLv(s) { const p = trackPts(s); return LEVEL_AT.filter(n => p >= n).length; }
const perk = (s, n) => trackLv(s) >= n;
function addTrack(s, n) {
  if (S.practice || !s) return; S.tr = S.tr || {}; const l0 = trackLv(s); S.tr[s] = (S.tr[s] || 0) + n;
  for (let l = l0; l < trackLv(s); l++) { log(T('{s}, level {n}: {p}', { s: STRATS[s].name, n: l + 1, p: PERKS[s][l][1] })); emit('level', { s, n: l + 1 }); }
}
const guarded = t => perk('crew', 3) && [t, ...nbrs(t)].some(n => n.crew || n.patrol);   // Fire managers
const youngNear = t => perk('burn', 2) && nbrs(t).some(n => n.rxd > 0 || n.type === 'burned' || n.type === 'grass');   // Patchwork

// ---- swap a card ----
// Pay 1 budget: the card goes to the discard pile and you draw another. Budget you would lose becomes a choice.
const SWAP_COST = 1;
const swapCost = () => perk('intel', 3) && !S.swaps ? 0 : SWAP_COST;
const canSwap = () => !S.practice && !S.winter && !S.over && S.energy >= swapCost() && S.draw.length + S.discard.length > 0;
function swapCard(card) {
  if (!canSwap() || !S.hand.includes(card)) return false;
  S.energy -= swapCost(); S.swaps = (S.swaps || 0) + 1; S.hand = S.hand.filter(c => c !== card); draw(1);
  if (!CARDS[card.k].token && !card.loan) S.discard.push(card);
  log(T('You swap {c} for another card.', { c: CARDS[card.k].name })); bump(); return true;
}

// ---- planned fire counts for the ecosystem ----
// Low, planned fire brings light and nutrients to the forest floor: berries, browse for moose, open ground for seedlings.
const TEND_CAP = 10;
function tendBonus(land) { const n = (S.ys.rx || 0) + (S.ys.good || 0) + S.grid.filter(t => t.watched).length, k = perk('burn', 3) ? 2 : 1; return Math.min(TEND_CAP * k, Math.round(250 * k * n / land)); }

// ---- the ecosystem score this winter, if nothing else burns ----
function ecoForecast() {
  const land = S.grid.filter(t => t.type !== 'water' && t.type !== 'town'), n = [0, 0, 0]; let burned = 0;
  for (const t of land) {
    const b = Math.max(t.bmax || 0, t.fire || 0), peat = t.type === 'peat' || t.origin === 'peat'; let a = t.age + 1, young = ['grass', 'burned', 'brk'].includes(t.type) && a < AGE_MID;
    if (t.type === 'burned' || t.type === 'brk') young = true;
    if (b) { burned++; if (peat || b >= 2 || t.type === 'grass' || t.type === 'spruce') young = true; else a = Math.floor(t.age * .75) + 1; }
    n[young || a < AGE_MID ? 0 : a < AGE_OLD ? 1 : 2]++;
  }
  const share = n.map(v => v / land.length), off = share.reduce((a, v, i) => a + Math.abs(v - MIX[i]), 0), sh = burned / land.length;
  const tend = tendBonus(land.length), eco = has('ecolog') && sh >= .05 && sh <= .15 ? 6 : 0;
  return { score: clamp(Math.round(clamp(Math.round(108 - 130 * off), 0, 100) - 150 * S.ys.clear / land.length + tend + eco), 0, 100), share, tend, clear: Math.round(150 * S.ys.clear / land.length) };
}

// ---- decade goals ----
// One goal per decade: a star at the first number, a second star at the higher one. Each star is worth STAR_PTS points and 2 points for its strategy.
live('STAR_PTS', () => classroom() ? 10 : 5); live('STARS_MAX', () => classroom() ? 10 : 20);   // both ways 100 points at most
const burnedTiles = f => S.grid.filter(t => (t.bmax || t.fire) && t.type !== 'town' && f(t)).length;
const inDeck = ks => S.deck.some(c => ks.includes(c.k));
const AIR_HIT = ['bomber', 'heli', 'retard', 'scoop2'];
// end: judged in winter too. h: one line of help. v: where you stand now. less: you must stay at or below the number, judged in winter. ok: can it be done with your deck?
const GOALS = {
  camp: { s: 'crew', h: 'Ground crews, hotshots and patrols count. They stay for good.', n: [2, 3], t: 'Put {n} crews or patrols in place', v: () => S.ys.posts || 0, ok: () => S.deck.filter(c => ['crew', 'hotshot', 'patrol'].includes(c.k)).length >= 3 },
  crewact: { s: 'crew', h: 'Stationed crews fight by themselves when a fire is in reach.', n: [3, 8], t: 'Let your crews fight {n} fires', v: () => S.ys.acts || 0, ok: () => S.grid.some(t => t.crew) },
  douse: { s: 'crew', h: 'Every patrol puts out new fires in its area each turn.', n: [2, 5], t: 'Catch {n} new fires with patrols', v: () => S.ys.doused || 0, ok: () => S.grid.some(t => t.patrol) },
  air: { s: 'air', h: 'Water bombers, helicopters and retardant on burning tiles count.', n: [3, 7], t: 'Hit fires from the air {n} times', v: () => S.ys.airhit || 0, ok: () => inDeck(AIR_HIT) },
  rx: { s: 'burn', h: 'Planned fire removes fuel and brings light to the forest floor.', n: [4, 10], t: 'Burn {n} tiles on purpose', v: () => S.ys.rx || 0, ok: () => inDeck(['rx', 'drone', 'burnout']) },
  far: { s: 'burn', h: 'Fire far from people makes young forest, and you save your budget.', n: [5, 14], t: 'Let {n} remote tiles burn, away from homes', v: () => burnedTiles(remote), ok: () => true },
  peat: { s: 'burn', h: 'Peat stores carbon for thousands of years. Rewet it or fight fires close to it.', n: [2, 0], less: 1, t: 'Let no more than {n} peat tiles burn', t0: 'Let no peat burn', v: () => burnedTiles(t => t.type === 'peat' || t.origin === 'peat'), ok: () => S.grid.filter(t => t.type === 'peat').length > 9 },
  hurt: { s: 'community', h: 'Keep fire away from the homes and smoke low.', n: [10, 0], less: 1, t: 'Lose no more than {n} community health', t0: 'Lose no community health', v: () => S.ys.dmg || 0, ok: () => true },
  small: { s: 'intel', h: 'Many small fires at once are hard to manage. Stop them early.', n: [9, 5], less: 1, t: 'Never have more than {n} fires after a turn', v: () => S.ys.maxF || 0, ok: () => true },
  crown: { s: 'intel', h: 'Crown fires need a lot of fuel. Thin it out, or stop fires while they are small.', n: [3, 0], less: 1, t: 'Let no more than {n} tiles burn as crown fire', t0: 'Let no crown fire burn', v: () => burnedTiles(t => (t.bmax || t.fire) === 3), ok: () => S.year >= 3 },
  many: { s: 'intel', h: 'Cheap cards and extra draws help.', n: [4, 6], t: 'Play {n} cards in one turn', v: () => S.ys.maxP || 0, ok: () => S.deck.length >= 6 },
  last: { s: 'burn', h: 'The last goal is about what you leave behind: a mix of young, middle-aged and old forest.', n: [70, 85], end: 1, t: 'Hand over a healthy forest: ecosystem health {n}', v: () => ecoForecast().score, ok: () => false },
  comm: { s: 'community', h: 'FireSmart homes, sprinklers, education and evacuation plans count.', n: [2, 5], t: 'Play {n} community cards', v: () => S.ys.commP || 0, ok: () => S.deck.filter(c => STRAT_OF[c.k] === 'community').length >= 2 }
};
const goalText = (k, n) => { const g = GOALS[k]; return T(!n && g.t0 ? g.t0 : g.t, { n }); };
const goalStars = (k = S.goal && S.goal.k) => { const g = GOALS[k]; if (!g) return 0; const v = g.v(); return g.n.filter(n => g.less ? v <= n : v >= n).length; };
function goalChoices() {   // three different strategies, your leading one first
  const lead = deckStrat().map(o => o.s), last = (S.goals || []).slice(-2).map(g => g.k), out = [];
  const L = shuffle(Object.keys(GOALS).filter(k => GOALS[k].ok() && !last.includes(k) && !(k === 'peat' && S.year < 2)));
  for (const s of [lead[0], ...shuffle(lead.slice(1))]) { const k = L.find(k => GOALS[k].s === s); if (k && out.length < 3) out.push(k); }
  for (const k of L) if (out.length < 3 && !out.includes(k)) out.push(k);
  return out;
}
function setGoal(k) { S.goal = { k, paid: 0 }; S.goalOpts = null; bump(); }
function payStars(n) { for (; S.goal.paid < n; S.goal.paid++) { S.stars = (S.stars || 0) + 1; addTrack(GOALS[S.goal.k].s, 2); emit('star', { k: S.goal.k, n: S.goal.paid + 1 }); } }
function checkGoal(winter) {   // counting goals pay out at once, 'no more than' goals in winter
  if (S.practice || !S.goal) return; const g = GOALS[S.goal.k]; if (!g) return;
  if (!(g.less || g.end) || winter) payStars(goalStars());
  if (winter) { (S.goals = S.goals || []).push({ r: S.year, k: S.goal.k, stars: S.goal.paid }); S.goal = null; }
}
const starPoints = () => Math.min(STARS_MAX, S.stars || 0) * STAR_PTS;

// ---- climate levels: for players who want more ----
// Level n uses rules 1 to n. Each is one sentence and one thing that a warmer climate really brings, or a leaner start.
const LEVELS = [
  ['Drier forests', 'Fire spreads 10% more easily.'],
  ['More lightning', 'One extra lightning strike every fire-season turn.'],
  ['A small start', 'You start with 1 Ground Crew, not 2.'],
  ['Faster warming', 'Fire danger rises in decades 3 and 6, not 4 and 8.'],
  ['Thirsty peat', 'Peat burns 50% more easily.'],
  ['Tight budgets', '1 less budget in spring.'],
  ['Longer fire seasons', 'Late summer lasts 2 turns.'],
  ['Compound extremes', 'Every boss strikes one level stronger.']
];
const lvl = n => !S.practice && (S.lvl || 0) >= n;
const LEVEL_UP = 700;   // reach this score on your highest level to open the next one

// ---- landscape codes: the same code gives everyone the same land, weather and offers ----
const hash3 = (a, b, c) => { let h = 2166136261; for (const v of [a, b, c]) { h ^= v | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; h = Math.imul(h, 2654435761); h ^= h >>> 15; } return h | 0; };
const newCode = () => 10000 + Math.floor(Math.random() * 90000);
const todayCode = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
