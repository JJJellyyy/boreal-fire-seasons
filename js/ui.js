// ---------- Boreal Fire Seasons: interface, input, modals, explainers, tutorial ----------
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem('bfh-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('bfh-' + k, JSON.stringify(v)); } catch (e) { } } };
const prefs = Object.assign({ explain: true, camera: true, sound: true, music: true, vol: .7, mvol: .35, overlay: true, steps: true, spots: 'auto', anim: 'play', sides: false }, store.get('prefs', {}));
RENDER.settings.camera = prefs.camera; RENDER.settings.sides = !!prefs.sides; RENDER.settings.anim = prefs.anim || 'play';
if (window.SFX) { SFX.enabled = prefs.sound; SFX.volume = prefs.vol; SFX.music = prefs.music; SFX.musicVolume = prefs.mvol ?? .35; }
// phone layout (body.ph): small windows get a compact hand, a bottom or side bar and an info sheet; body.land is a phone on its side
const phoneMQ = matchMedia('(max-width:980px),(max-height:500px)'), landMQ = matchMedia('(min-aspect-ratio:13/10) and (max-height:600px)');
let PH = false;
function applyLayout() {
  PH = phoneMQ.matches;
  const c = document.body.classList;
  c.toggle('ph', PH); c.toggle('land', PH && landMQ.matches); c.toggle('ov', PH || !!prefs.overlay);
  if (!PH) c.remove('sheet');
}
applyLayout();
let best = store.get('best', {}), ever = store.get('seen', {});   // ever: field notes found in any run
const ui = { card: null, hover: null, pending: null, spots: [] };   // spots: good places for the selected card (js/advice.js)
const SAVE_V = 101;
const bestKey = () => classroom() ? 'class' : S.diff + (S.lvl ? ':' + S.lvl : '');   // every climate level has its own best score
let saveT = 0, inMenu = true;   // inMenu: the start screen is showing, so there is no run to save
let yearsNext = null;   // what the spring starts with, once the nine years have passed
let noteQueue = [], pendingModal = null, toastT, diagT0 = 0, diagId = null;

// [n] in a text becomes a numbered, clickable superscript (journal style); refList lists the cited sources
function cite(text) { return esc(text).replace(/\[(\d+)\]/g, (m, n) => REFS[n] ? `<sup class="ref"><a href="${REFS[n].u}" target="_blank" rel="noopener" title="${esc(REFS[n].t)}">${n}</a></sup>` : m); }
function refList(...texts) {
  const ns = [...new Set(texts.join(' ').match(/\[(\d+)\]/g)?.map(m => +m.slice(1, -1)) || [])].filter(n => REFS[n]).sort((a, b) => a - b);
  return ns.length ? `<ol class="refs">${ns.map(n => `<li value="${n}"><a href="${REFS[n].u}" target="_blank" rel="noopener">${esc(REFS[n].t)}</a></li>`).join('')}</ol>` : '';
}
function curDiff() { const d = store.get('diff', 'medium'); return DIFFS[d] ? d : 'medium'; }
const curLvl = () => Math.min(store.get('lvlOpen', 0), Math.max(0, store.get('lvl', 0)));
function keepNote(k) { if (!ever[k]) { ever[k] = 1; store.set('seen', ever); } }
function openNote(k) { if (!S.seen[k]) { S.seen[k] = 1; S.notes.unshift(k); keepNote(k); } openModal({ kind: 'note', k, manual: 1 }); }
function readNote(k) { if ((S.unread || []).includes(k)) { S.unread = S.unread.filter(o => o !== k); S.newNotes = Math.min(S.newNotes || 0, S.unread.length); } }
// at most one note per season opens by itself, only at the start of a turn. The simplest one goes first; the others wait in the book.
function popNote() {
  if (!S.notePend || !S.notePend.length || S.midTurn || ui.card || S.await || S.over || !prefs.explain || S.silentNotes) return;
  const rank = k => NOTE_NOW.includes(k) ? -1 : S.boss && k === BOSSES[S.boss].note ? 0 : NOTE_TIER[k] || 2, L = S.notePend.slice().sort((a, b) => rank(a) - rank(b)); S.notePend = [];
  if (S.noteSeason !== S.year * 10 + S.si) openModal({ kind: 'note', k: L[0] });
}
function progressBox() {
  return `<div class="progress"><h4>${T('Your progress')}</h4><p class="mute">${T('Your run, best scores and field notes are saved automatically in this browser. To play on another device, or to share a computer, save them to a file and load it there.')}</p>
    <span class="cbtns"><button data-act="saveFile">${T('Save to a file')}</button><button data-act="loadFile">${T('Load a file')}</button></span><input type="file" id="saveInput" accept=".json,application/json" hidden></div>`;
}
function langPicker() { return Object.keys(LANGS).length < 2 ? '' : `<label class="toggle">🌐 ${T('Language')} <select id="langSel">${Object.entries(LANGS).filter(([k]) => k === 'en' || I18N[k]).map(([k, n]) => `<option value="${k}" ${k === LANG ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`; }
function toast(s) { const e = $('toast'); e.textContent = s; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2200); }

// ---------- game hooks ----------
GAME.hooks.push((type, data) => {
  if (type === 'note') keepNote(data);
  if (type === 'note') {   // it waits in S.notePend: at most one opens by itself per season, at the start of a turn (see popNote). The rest goes to the book.
    S.unread = [data, ...(S.unread || [])]; if (!S.silentNotes) S.newNotes = (S.newNotes || 0) + 1;
    if (prefs.explain && !S.silentNotes) S.notePend = (S.notePend || []).concat(data);
  }
  if (type === 'played') S.midTurn = 1; if (type === 'turnStart') S.midTurn = 0;   // no pop-ups between two cards
  if (type === 'turnEnd') RENDER.play(S.events);
  if (type === 'season') RENDER.invalidate();
  if (type === 'season' && data === 'spring' && S.year > 1) S.events.unshift({ type: 'thaw', spots: S.events.filter(e => e.type === 'zombie').map(e => [e.x, e.y]) });   // the snow melts before anything else happens
  if (type === 'season' && data !== 'spring' && !S.practice && !inMenu) S.events.unshift({ type: 'season', name: season().name });   // step back and let the light change
  if (type === 'season' && S.events.length) { const ev = S.events.slice(); if (data === 'spring' && S.btw && !S.btw.shown) { S.btw.shown = 1; yearsNext = () => RENDER.play(ev); } else RENDER.play(ev); }
  if (type === 'played') RENDER.play([data, ...(data.then || [])]);   // a night shift is followed by what the crews did
  if (type === 'reward') pendingModal = data === 'first' ? { kind: 'card', opts: firstChoices(), first: 1 } : data === 'ally' ? { kind: 'ally', opts: allyChoices() } : { kind: 'card', opts: cardChoices() };
  if (type === 'winter') { S.winter = 1; winterView(); RENDER.play([{ type: 'freeze', fires: data || [] }]); }   // the winter map stays open until the player asks for the review
  if (type === 'over') {
    const n = runScore().total, open = store.get('lvlOpen', 0); S.oldBest = best[bestKey()] || 0; S.newBest = n > S.oldBest; if (S.newBest) { best[bestKey()] = n; store.set('best', best); }
    S.opened = 0; if (classroom()) { celebs.length = 0; FILM.start(() => openModal({ kind: 'over' })); return; }   // levels belong to the full century
    if (n >= LEVEL_UP && S.lvl === open - 1 && open <= LEVELS.length) S.opened = open + 1 > LEVELS.length ? 0 : open + 1;
    if (!open) S.opened = 1; if (S.opened) store.set('lvlOpen', S.opened);   // the first finished century opens level 1, a good score on the highest level opens the next
    if (S.daily) { const d = store.get('daily', {}); store.set('daily', { code: S.code, score: d.code === S.code ? Math.max(d.score, n) : n }); }
    celebs.length = 0; FILM.start(() => openModal({ kind: 'over' }));
  }
  if (type === 'goalPick') pendingModal = { kind: 'goal' };
  if (type === 'level' || type === 'star') celebs.push({ type, ...data });
  if (type === 'practiceDone') pendingModal = { kind: 'practiceDone' };
  if (type === 'bossPick') pendingModal = { kind: 'bosspick' };
  TUT.on(type, data);
});

// ---------- small celebrations ----------
// A level or a star shows for a few seconds at the top of the map. It never stops the game.
const celebs = []; let celebT = 0;
function showCeleb(now) {
  renderSpeed();
  const el = $('celeb');
  if (!el.hidden && (now > celebT || S.over || inMenu)) el.hidden = true;
  if (!el.hidden || !celebs.length || S.modal || S.over || inMenu || RENDER.busy()) return;
  const c = celebs.shift(), up = c.type === 'level';
  el.innerHTML = up ? `${ICON(STRAT_ICON[c.s], 'lgx')}<div><b>${T('{s}: level {n}', { s: T(STRATS[c.s].name), n: c.n })}</b><span>${T(PERKS[c.s][c.n - 1][1])}</span></div>`
    : `<span class="stars big">${'<b>★</b>'.repeat(c.n || 1)}</span><div><b>${T(c.hard ? 'Hard boss beaten' : c.n > 1 ? 'Second star' : 'Goal reached')}</b><span>${T('+{n} points.', { n: STAR_PTS })}${!c.hard && c.n === 1 && !GOALS[c.k].less ? ' ' + T('Keep going for a second star.') : ''}</span></div>`;
  el.className = up ? 'up' : ''; el.hidden = false; celebT = now + (up ? 5200 : 3200); if (window.SFX) SFX.play('chime');
}

// ---------- winter map ----------
// Snow covers the map and the tiles where fires smoulder underneath are marked. S.winter without a modal is this view,
// so it needs no state of its own and a saved run comes back to it.
let zoomBack = 0;
function winterView() {   // computers show the whole map; phones keep their zoom and look at the first smouldering tile
  const u = RENDER.user, z = smoulders()[0];
  if (!PH) { zoomBack = u.z; u.z = 1; } else if (z) { u.x = z.x * TW + TW / 2 * (1 + (z.y & 1)); u.y = BOARD_Y + z.y * TH + TH / 2; }
}
function winterOpen() { return !!S && !!S.winter && !S.modal && !S.over && !pendingModal && !RENDER.busy(); }
function renderWinter() {
  const on = winterOpen(), box = $('winterBar'), n = S && S.winter ? smoulders().length : 0;
  box.hidden = !on; $('endBtn').classList.toggle('go', on);
  if (S && S.winter) $('endBtn').disabled = !on;
  if (on) box.innerHTML = `<span>${n ? T('<b>Fires smouldering under the snow: {n}.</b> They burn deeper into the ground all winter, so extra carbon is lost there.', { n }) + ` <button class="linkbtn" data-note="zombie">${esc(NOTES.zombie[0])}</button>` : T('No fire survived under the snow at the end of this fire period.')}</span>`;
}
$('winterBar').addEventListener('click', e => { if (e.target.closest('[data-note]') && S && !S.modal) openNote('zombie'); });

// ---------- HUD and panels ----------
function render() {
  if (!S || YEARS.active) return;
  document.body.classList.toggle('winter', !!S.winter); document.body.classList.toggle('practice', !!S.practice); updateInsets();
  const eco = ecosystem(), s = season(), ecoNow = S.winter && S.hist.length ? S.hist[S.hist.length - 1].eco : eco.score;   // in winter: the score of this decade, with the points for planned fire
  const w = S.weather, hp = Math.max(0, S.hp), eMax = w ? budgetNow() : energyMax(), clim = climateScore(true);
  // a chip is an icon, a label with its value, and a bar underneath
  const chip = (cls, tut, icon, tip, label, value, bar, how) => `<span class="chip ${cls}" data-tut="${tut}" data-how="${how}" title="${esc(tip)} ${T('(click for more)')}">${ICON(icon)}<span class="cv"><span class="cl"><span>${label}</span>${value === '' ? '' : `<b>${value}</b>`}</span>${bar ? `<span class="bar">${bar}</span>` : ''}</span></span>`;
  const fill = p => `<i class="fill" style="width:${Math.max(0, Math.min(100, p))}%"></i>`;
  const now = S.winter ? seasons().length : S.si, bossAt = i => bossSeason(i, S.year);
  const track = [...seasons(), null].map((o, i) => `<i class="seg ${i < now ? 'past' : i === now ? 'now' : ''} ${bossAt(i) ? 'boss' : ''}" title="${esc(o ? o.name : T('Winter'))}">${i < now ? '' : ICON(bossAt(i) ? 'skull' : !o ? 'snow' : o.k === 'spring' ? 'sprout' : o.k === 'autumn' ? 'leaf' : 'sun')}</i>`).join('');
  { const pb = $('policyBtn'), all = crewsFightAll(), lock = has('ialead'); pb.hidden = !!S.practice || !!S.winter || !S.grid.some(t => t.crew); pb.disabled = lock; pb.innerHTML = `${ICON('crew')}<span>${T('Crews')}: <b>${T(all ? 'fight every fire' : 'protect communities')}</b></span>`; pb.title = T(lock ? 'The Initial Attack Leader sends crews to every fire.' : all ? 'Stationed crews go after every fire on the map. Click to keep them near the communities (C).' : 'Stationed crews only go to fires in or next to the protection zone; remote fires are monitored. Click to send them to every fire (C).'); }
  // One chip says when it is, one holds the three scores, one the goal. The budget comes right after the date.
  const when = S.practice ? T('Practice') : yearOf(S.year), coins = Array.from({ length: Math.max(eMax, S.energy) }, (_, i) => `<i class="${i < S.energy ? 'on' : ''}"></i>`).join('');
  const tipE = T('Budget for playing cards: you get {n} fresh every turn and unspent budget is lost. For 1 budget you can also swap a card for another one.', { n: eMax });
  const score = (cls, icon, label, v, tip, how, more = '') => `<span class="sc ${cls}" data-tut="${cls.split(' ')[0]}" data-how="${how}" title="${esc(tip)} ${T('(click for more)')}">${ICON(icon)}<span class="cv"><span class="cl"><span class="sl">${label}</span><b>${v}${more}</b></span><span class="bar">${fill(v)}</span></span></span>`;
  $('hud').innerHTML = [
    chip('season', 'season', S.winter ? 'snow' : bossAt(now) ? 'skull' : s.k === 'spring' ? 'sprout' : s.k === 'autumn' ? 'leaf' : 'sun', S.practice ? T('This is a practice round. Nothing you do here counts.') : T('Round {n} of {m}. Each round is one fire year. The nine years after it pass by as a timelapse.', { n: S.year, m: ROUNDS }),
      `${when} · ${S.winter ? T('Winter') : s.name}`, S.practice ? '' : `${S.year}/${ROUNDS}`, track, 7),
    !S.winter ? chip('energy', 'energy', 'coin', tipE, T('Budget'), `${S.energy}/${eMax}`, coins, 9) : '',
    S.evac ? chip('blk', 'evac', 'house', T('Evacuation plan: fire reaching a community does no damage this turn.'), T('Evacuation plan'), '', '', 2) : '',
    `<span class="chip scores">${score('hp' + (hp <= 30 ? ' warn' : ''), 'house', T('Community'), hp, T('Community health: fire in homes, heavy smoke and lost crews lower it. Scored at the end of every decade.'), 2)}${score('eco', 'tree', T('Ecosystem'), ecoNow, T('Ecosystem health: best with about 25% young, 35% middle-aged and 40% old forest. Now: {y} young, {m} middle-aged and {o} old tiles. Changes most in winter, when burned land regrows.', { y: eco.young, m: eco.mid, o: eco.old }), 3)}${S.practice ? '' : score('clim', 'heat', T('Climate'), clim, T('Climate: the carbon your land keeps. Burning peat and crown fires cost the most. Regrowth earns most of it back over the decades.'), 4)}</span>`,
    S.goal && !S.practice ? goalChip() : ''
  ].join('') + (PH && w && !S.winter ? weatherChip(w, s) : '');
  if (w) {
    const nx = S.next, plan = s.plan, pv = plan ? S.preview && S.preview.w : w, L = [], M = [], sb = S.practice || S.winter ? 99 : seasonsToBoss(), more = !!prefs.more;
    const gauge = n => `<div class="fwi">${FWI_C.map((c, i) => `<i style="--f:${c}" class="${i <= n ? 'lit' : ''}"></i>`).join('')}</div>`;
    const row = (icon, n, short, full) => M.push(`<li title="${esc(full)}">${ICON(icon)}<b>${n}</b><span>${T(short)}</span></li>`), wide = (cls, icon, html, to = L) => to.push(`<li class="wide ${cls}">${ICON(icon)}<span>${html}</span></li>`);
    let head = '';
    if (S.winter) head = `<h3>${T('Winter')}</h3><div class="wxnote">${T('Snow puts out most fires. The review of this decade comes next.')}</div>`;
    else {
      const wind = v => `<span class="wind" title="${esc(T('Wind blows toward the {d} for the whole round. Embers jump 2 km downwind from intense fires, up to 3 km from crown fires.', { d: DIRN[v.windTo] }))}"><span class="compass"><i style="transform:rotate(${DIRA[v.windTo]}deg)"></i></span>${T(['calm', 'light', 'strong', 'gale'][v.ws])}</span>`;
      if (pv) head = `<div class="wxhead"><span>${T(plan ? 'Fire danger in early summer' : 'Fire danger')}</span></div><div class="wxmain"><b style="color:${FWI_C[pv.fwi]}">${FWI_N[pv.fwi]}</b>${wind(pv)}</div>${gauge(pv.fwi)}`;
      else head = `<h3>${ICON('sprout')} ${T('Spring planning')}</h3>`;
    }
    if (!S.winter) {
      const woke = plan ? S.grid.filter(t => t.fire > 0).length : 0;
      if (woke) wide('bad', 'smoulder', T(woke === 1 ? '<b>1 zombie fire</b> came up. Put it out before summer.' : '<b>{n} zombie fires</b> came up. Put them out before summer.', { n: woke }));
      if (plan) M.push(`<li class="wide"><span></span><span class="mute">${T('No fires start while you plan. Use this calm, wet weather for prescribed burns, fuel breaks, lookouts and FireSmart work, and get crews and patrols in place.')}</span></li>`);
      if (!plan) {
        const fc = spreadForecast().length, sp = spotForecast().length, cr = crownForecast().length, po = pyroOutlook(), py = po.length;
        { const hs = homesAtRisk(), mx = Math.ceil(hs.reduce((a, o) => a + HOME_HIT * (has('smartco') ? .6 : 1) * Math.pow(.85, S.council || 0) / (o.t.prot ? 2 : 1), 0) / (S.practice || pw('eplan') ? 2 : 1));   // who is in danger comes first
          wide(hs.length ? 'homes bad' : 'homes calm', 'house', hs.length ? `<b>${T(hs.length === 1 ? '1 home at risk next turn' : '{n} homes at risk next turn', { n: hs.length })}</b>${S.evac ? T('Evacuation plan: no damage this turn.') : T(hs.length === 1 ? 'If it burns: −{n} community health.' : 'If they all burn: −{n} community health.', { n: mx })}` : T('No homes at risk next turn')); }
        if (py >= PYRO_AT && pyroReady(po)) wide('bad', 'storm', T('PyroCb warning: this big crown fire will build its own thunderstorm.'));
        else if (py >= PYRO_AT) wide('', 'storm', T('PyroCb watch: {n} crown fires touch. If 2 more intense fires burn right around them, they build their own thunderstorm.', { n: py }), M);
        row('camp', S.markers.length, 'places where a fire may start', T('New fires may start at {n} marker(s).', { n: S.markers.length }));
        if (fc) row('spread', fc, 'tiles fire may spread to', T('Fire will likely spread to {n} tile(s) (orange dashed outline).', { n: fc }));
        if (sp) row('ember', sp, 'tiles embers may reach', T('Embers may jump to {n} tile(s) downwind (glowing arcs).', { n: sp }));
        if (cr) row('crown', cr, 'fires becoming a crown fire', T('{n} fire(s) will flare into crown fire (red arrow).', { n: cr }));
      }
      const cp = crewPlan().length; if (cp) row('crew', cp, 'crews moving toward fire', T('{n} stationed crew(s) will march toward fire (yellow footsteps).', { n: cp }));
      if (S.bossPlan) wide('bad', 'skull', T('Next season: {b}It strikes first on the red tiles with the skull.', { b: `<b>${esc(bossName(S.bossPlan.boss))}</b>` }));
      else if (!S.boss && sb > 0 && sb < 9) wide('', 'skull', sb === 1 ? T('Next season is a boss: {b}', { b: bossName(nextBoss()) }) : T('Next boss: {b} in {n} seasons.', { b: bossName(nextBoss()), n: sb }), sb === 1 ? L : M);
      M.push(`<li class="wide">${ICON('heat')}<span>${T('{t} °C, {h}% humidity', { t: w.temp, h: w.rh })}${(has('forecaster') || perk('intel', 1)) && nx ? `. ${T('Tomorrow')}: <b style="color:${FWI_C[nx.fwi]}">${FWI_N[nx.fwi]}</b>, ${T('wind')} ${ARROW[nx.windTo]}` : ''}</span></li>`);
      if (S.grid.some(t => t.fire > 0)) M.push(`<li class="wide"><span></span><span class="firelv" title="${esc(T('Crown fires are cut 1 less by every card and crew.'))}">${[1, 2, 3].map(n => `<span><span class="fl fl${n}">${n}</span>${T(FIRE_LV[n])}</span>`).join('')}</span></li>`);
    }
    $('weather').innerHTML = head + (L.length ? `<div class="outlook"><ul>${L.join('')}</ul></div>` : '') + (M.length ? `<button class="morebtn" data-more aria-expanded="${more}">${T(more ? 'Fewer details' : 'More details')}</button>${more ? `<div class="outlook"><ul>${M.join('')}</ul></div>` : ''}` : '');
  }
  for (const [id, html] of [['goalBox', goalBox()], ['stratBox', stratBox()], ['forestBox', forestBox()]]) { const e = $(id); e.dataset.empty = !html || TUT.active ? 1 : ''; if (e.dataset.h !== html) { e.innerHTML = html; e.dataset.h = html; } }
  const bb = $('bossBox');
  if (S.boss) { bb.hidden = false; bb.innerHTML = `<h3>${ICON('skull')} ${T('Boss')}: ${bossName(S.boss)}</h3><div class="mute" style="color:#f0c0c0">${BOSSES[S.boss].text}${tierText()}</div><div class="mute">${T('Turns left: {n}.', { n: s.turns - S.turn + 1 })}</div>`; }
  else bb.hidden = true;
  $('allies').innerHTML = S.allies.length ? S.allies.map(a => `<div class="ally" title="${esc(ALLIES[a].role)}: ${esc(ALLIES[a].text)} ${T('Price')}: ${esc(ALLIES[a].price)}"><canvas data-portrait="${a}"></canvas><div><b>${esc(ALLIES[a].name)}</b><div class="allytext">${esc(firstLine(ALLIES[a].text))}</div><div class="allytext price">${esc(ALLIES[a].price)}</div></div></div>`).join('') : `<span class="mute">${T('Experts offer to join in decades 1, 3, 5 and 7. Each one asks only once.')}</span>`;
  $('allies').querySelectorAll('canvas[data-portrait]').forEach(drawPortrait);
  const plans = Object.entries(S.pw || {}).filter(([, n]) => n > 0);
  $('plansBox').dataset.empty = plans.length ? '' : 1; $('alliesBox').dataset.empty = S.practice ? 1 : '';
  $('plans').innerHTML = plans.map(([k, n]) => `<div title="${esc(CARDS[k].text)}"><b style="color:${CARDS[k].c}">${esc(CARDS[k].name)}</b>${n > 1 ? ' ×' + n : ''}<div class="mute">${esc(CARDS[k].text.replace(/^[^:：]{1,20}[:：] ?/, ''))}</div></div>`).join('');
  $('notes').innerHTML = S.notes.length ? S.notes.slice(0, 5).map(k => `<button data-note="${k}">${esc(NOTES[k][0])}</button>`).join('') : `<p class="mute">${T('Notes appear as you discover how fire works. Click one to see its explainer again.')}</p>`;
  { const n = S.newNotes || 0, b = $('codexBtn'); b.dataset.n = n > 9 ? '9+' : n || ''; b.title = n ? T('New field notes: {n}', { n }) : T('Field notes and references'); }
  sideTabs();
  $('log').innerHTML = S.logs.slice(0, 10).map(l => `<div>${esc(l)}</div>`).join('');
  $('hand').innerHTML = S.hand.map(cardHTML).join(''); $('hand').style.setProperty('--n', Math.max(4, S.hand.length));
  $('hand').classList.toggle('many', S.hand.length > 4);
  { const h = $('hand'); h.classList.toggle('scrolls', PH && (h.scrollWidth > h.clientWidth + 4 || h.scrollHeight > h.clientHeight + 4)); }   // only a hand that does not fit scrolls; otherwise every swipe drags a card
  $('hand').querySelectorAll('canvas[data-g]').forEach(cv => CARDART.draw(cv, cv.dataset.g));
  $('sheetPiles').innerHTML = $('piles').innerHTML = `<button class="linkbtn" data-deck title="${T('Draw')} ${S.draw.length} · ${T('Discard')} ${S.discard.length} · ${T('Played')} ${(S.played || []).length} · ${T('Deck')} ${S.deck.length}. ${T('See which cards are left')}">${ICON('cards')} ${T('{n} to draw', { n: S.draw.length })}</button>`;
  $('endBtn').disabled = !!S.modal || S.over || S.await;
  const canPlay = !S.winter && S.hand.some(playable), left = !S.winter && !S.practice && (canPlay || S.hand.length && canSwap()) ? S.energy : 0;
  $('endBtn').innerHTML = `${T(S.winter ? S.year === ROUNDS ? 'Last review (E)' : 'Winter review (E)' : s.plan ? 'Start fire season (E)' : 'End turn (E)')}${left && PH ? `<small>${T('{n} budget left', { n: left })}</small>` : ''}`;
  $('endBtn').classList.toggle('long', $('endBtn').firstChild.textContent.length > 20); $('endBtn').classList.toggle('ready', !canPlay && !S.winter && !$('endBtn').disabled);
  renderUndo(); renderConfirm(); renderSwap(); renderStep(canPlay); fitCards();
  renderWinter();
  TUT.apply(); if (PH) updateInsets();
  snapshot(); saveSoon();
}
// The other panels wait behind small buttons. One can be open at a time, and it stays open until you close it.
const TABS = [['goalBox', 'flag', 'Goal'], ['forestBox', 'tree', 'Forest'], ['stratBox', 'plan', 'Skills'], ['plansBox', 'cards', 'Plans'], ['alliesBox', 'crew', 'Experts'], ['logBox', 'book', 'Log']];
function sideTabs() {
  const has = ([id]) => !$(id).dataset.empty, on = TUT.active || S.winter ? [] : TABS.filter(has), cur = on.some(o => o[0] === prefs.tab) ? prefs.tab : null;
  $('sideTabs').hidden = !on.length;
  $('sideTabs').innerHTML = on.map(([id, icon, name]) => `<button data-tab="${id}" class="${id === cur ? 'on' : ''}" aria-pressed="${id === cur}">${ICON(icon)}<span>${T(name)}</span></button>`).join('');
  for (const [id] of TABS) $(id).hidden = id !== cur;
}
function setTab(id) { prefs.tab = prefs.tab === id ? null : id; store.set('prefs', prefs); render(); updateInsets(); }
function tileLine(t) {   // one line about the tile under the pointer
  const el = $('tileLine'), f = t && FT[t.type]; if (!t || PH) { el.dataset.on = ''; return; } el.dataset.on = 1;
  const m = S.markers.find(m => m.x === t.x && m.y === t.y), bits = [`<b>${t.beav ? T('Beaver pond') : f.name}</b>`];
  if (isForest(t) && t.type !== 'grass') bits.push(t.age ? T('about {n} years old', { n: t.age * 10 }) : T('burned recently'));
  if (f.max) bits.push(`${T('fuel')} <i class="fu">${'▮'.repeat(Math.ceil(t.fuel))}<u>${'▮'.repeat(Math.max(0, 5 - Math.ceil(t.fuel)))}</u></i>`);
  if (t.fire) bits.push(`<b style="color:${['', '#ffd23f', '#ff8a2a', '#ff4a3a'][t.fire]}">${T(FIRE_LV[t.fire])}</b>`);
  if (m && !S.winter) bits.push(`<span style="color:var(--ember)">${T(m.kind === 'lightning' ? 'lightning: {p}% chance of fire' : m.kind === 'arson' ? 'arson: will burn unless a patrol is there' : 'careless with fire: {p}% chance', { p: Math.round(igniteChance(t, m.kind) * 100) })}</span>`);
  if (t.wet > 0 && t.type === 'peat') bits.push(T('rewetted'));
  if (S.winter && t.zombie) bits.push(`<span style="color:#ff8a2a">${T('fire under the snow')}</span>`);
  if (t.riv && !t.beav) bits.push(T('on a river'));
  if (pondNear(t)) bits.push(T('wet ground by a beaver pond'));
  if (t.crew && crewInDanger(t)) bits.push(`<b style="color:#ff6b6b">${T('crew in danger')}</b>`);
  el.innerHTML = bits.join('<s>·</s>') + (S.year <= 1 ? `<s>·</s><span class="mute">${T('right-click for more')}</span>` : '');
}
function ecoMove(now) {   // where the score goes this winter if nothing else burns
  if (S.practice || S.winter || S.over || PH) return ''; const d = ecoForecast().score - now; return Math.abs(d) < 3 ? '' : `<small class="${d > 0 ? 'up' : 'down'}" title="${T('Where it is heading this winter')}">→${now + d}</small>`;
}
const firstLine = s => s.length <= 180 ? s : (s.match(/^.*?(?:[.!?](?= )|。)/) || [s])[0];   // what an ally does; long background stays in the tooltip and the pop-up
function playable(card) {   // is there anything this card can do with the budget that is left?
  if (CARDS[card.k].target === 'none') return costOf(card) <= S.energy;
  return S.grid.some(t => validTarget(card.k, t) && costOf(card, t) <= S.energy);
}
// one line that says what to do now
function renderStep(canPlay) {
  const el = $('step'), s = season(), fires = S.grid.some(t => t.fire > 0);
  const txt = !prefs.steps || !ui.card && S.year > 2 || TUT.active || S.modal || S.over || S.winter || inMenu ? '' :
    ui.card ? (PH || ui.pending ? '' : !S.grid.some(t => validTarget(ui.card.k, t)) ? T(noTarget()) : T(ui.spots.length ? canSwap() ? 'Click a tile on the map. Gold stars mark good spots. Or press X to swap this card.' : 'Click a tile on the map. Gold stars mark good spots. Esc puts the card back.' : canSwap() ? 'Click an outlined tile on the map. Or press X to swap this card.' : 'Click an outlined tile on the map. Esc puts the card back.')) :
    !canPlay && S.hand.length && canSwap() ? T('Nothing left to play. You can still swap a card for {n} budget, or end the turn.', { n: swapCost() }) :
    !canPlay ? T(s.plan ? 'Nothing left to play. Start the fire season.' : 'Nothing left to play. End the turn.') :
    s.plan && fires ? T('A zombie fire is awake. It only smoulders until summer, so put it out now.') :
    s.plan ? T('No fires can start in spring. Play cards to prepare, then start the fire season.') :
    fires ? T('Fires are burning. Play cards to stop them, then end the turn.') : T('New fires may start at the markers. Play cards to get ready, then end the turn.');
  el.dataset.on = txt ? 1 : ''; el.textContent = txt; el.hidden = !txt || !$('celeb').hidden || !$('hint').hidden || RENDER.busy();
}
// rules that do not fit on a card in the hand: first a slightly smaller font, then a fade (pointing at the card shows everything)
function fitCards(root = '#hand') {   // every title in a row of cards gets the same size: the largest that fits them all
  const H = [...document.querySelectorAll(root + ' .card h4')]; if (!H.length) return;
  H.forEach(h => { h.style.fontSize = ''; }); const top = Math.round(parseFloat(getComputedStyle(H[0]).fontSize));
  for (let z = top; z >= 11 && H.some(h => h.scrollWidth > h.clientWidth + 1); z--) H.forEach(h => { h.style.fontSize = z + 'px'; });
  if (PH || root !== '#hand') return;
  document.querySelectorAll('#hand .card').forEach(c => { const p = c.querySelector('p'); c.classList.toggle('clip', p.scrollHeight > p.clientHeight + 1); });
}
// phones: fire danger, wind and the coming boss in one chip; it opens the info sheet
function weatherChip(w, s) {
  const pv = s.plan ? S.preview && S.preview.w : w, sb = S.practice ? 9 : seasonsToBoss() || 9, homes = homesAtRisk().length;   // 0 seasons without a boss: this one was just beaten
  if (!pv) return '';
  return `<button class="chip wx" data-sheet="1" data-tut="weather"><span class="fwi">${FWI_C.map((c, i) => `<i style="--f:${c}" class="${i <= pv.fwi ? 'lit' : ''}"></i>`).join('')}</span><b style="color:${FWI_C[pv.fwi]}">${FWI_N[pv.fwi]}</b> <span>${ARROW[pv.windTo]}${s.plan ? '' : ' ' + T(['calm', 'light', 'strong', 'gale'][w.ws])}</span>${homes ? ` <b class="homes">${ICON('house')} ${T(homes === 1 ? '1 home at risk' : '{n} homes at risk', { n: homes })}</b>` : ''}${S.boss ? `<b class="end" style="color:#ff8a7a">${ICON('skull')} ${esc(bossName(S.boss))}</b>` : sb <= 1 ? `<b class="end" style="color:#ffb0a0">${ICON('skull')} → ${esc(bossName(nextBoss()))}</b>` : ''}</button>`;
}
function tierText() { const n = bossTier() - 1; return n && S.year < ROUNDS ? ` <b style="color:#ff9a8a">${T('Round {r}: it is stronger now. Extra places it strikes: {n}.', { r: n + 1, n })}</b>` : ''; }
// live numbers for cards whose strength depends on the board or on this turn
function liveText(card) {
  if (card.k === 'coord') return T('Cuts now: {n}.', { n: coordN(card) });
  if (card.k === 'night') return T('Crews now: {n}.', { n: S.grid.filter(t => t.crew).length });
  if (card.k === 'workday') return T('Now: +{n}.', { n: readyTowns().length * (card.up ? 6 : 4) });
  return '';
}
function worksText(k) {   // reward cards: which of your cards this one combines with
  const w = worksWith(k); if (!w.length) return '<p class="works none"></p>';
  return `<p class="works">⛓ ${T('Works with your {c}', { c: w.slice(0, 3).map(o => esc(CARDS[o].name)).join(', ') + (w.length > 3 ? ' +' + (w.length - 3) : '') })}</p>`;
}
// strategies: every card shows the first one it belongs to
const stratOf = k => STRAT_OF[k];
function stratTag(k) { const s = stratOf(k); return s ? `<div class="strat" title="${esc(T('Strategy: {s}', { s: T(STRATS[s].name) }))}">${ICON(STRAT_ICON[s] || 'plan')}<span>${esc(T(STRATS[s].name))}</span></div>` : ''; }
const staysOn = k => cardPts(k) === 3;   // on the map for the rest of the run; the card leaves the deck
function countCards(list) {   // [{ c, n }] sorted by name, the same cards counted together
  const m = new Map(); for (const c of list) { const key = c.k + (c.up ? '+' : ''), o = m.get(key) || { c, n: 0 }; o.n++; m.set(key, o); }
  return [...m.values()].sort((a, b) => CARDS[a.c.k].name.localeCompare(CARDS[b.c.k].name));
}
const cardName = c => esc(CARDS[c.k].name) + (c.up ? '+' : '');
function deckStrip() {   // under a card pick: what you already have, by strategy
  const L = countCards(S.deck), by = s => L.filter(o => stratOf(o.c.k) === s);
  return `<div class="deckstrip"><h4>${T('Your deck: {n} cards', { n: S.deck.length })}</h4>${[...Object.keys(STRATS), undefined].map(s => by(s).length ? `<div>${s ? `${ICON(STRAT_ICON[s] || 'plan')}<b>${esc(T(STRATS[s].name))}</b>` : ''} ${by(s).map(o => `<span title="${esc(CARDS[o.c.k].text)}">${cardName(o.c)} ×${o.n}</span>`).join(' ')}</div>` : '').join('')}</div>`;
}
function pileList(title, sub, list) {
  return `<section><h3>${title} <span class="mute">${list.length}</span></h3><p class="mute">${sub}</p><ul>${countCards(list).map(({ c, n }) => `<li><i class="cc">${costOf(c)}</i>${ICON(STRAT_ICON[stratOf(c.k)] || 'plan')}<div><b>${cardName(c)}${n > 1 ? ` ×${n}` : ''}</b><small>${esc(CARDS[c.k].text)}</small></div></li>`).join('')}</ul></section>`;
}
function rewardCards(opts) { return `<div class="choices">${opts.map(k => `<div class="offer">${cardHTML({ id: 'r' + k, k }, 99).replace('class="card', 'data-pick="' + k + '" class="card')}<p class="works lv">${trackPts(STRAT_OF[k]) ? `${ICON(STRAT_ICON[STRAT_OF[k]])}${T(STRATS[STRAT_OF[k]].name)}: ${levelLine(STRAT_OF[k])}` : ''}</p>${worksText(k)}</div>`).join('')}</div>`; }
function drawPortrait(cv) { const img = PORTRAITS.get(cv.dataset.portrait); cv.width = img.width; cv.height = img.height; cv.getContext('2d').drawImage(img, 0, 0); }
function cardText(card, i) {
  let txt = cite(CARDS[card.k].text);
  if (COMBOS[card.k]) txt += ` <span class="combo">${T(COMBOS[card.k])}</span>`;
  if (card.up) txt += ` <span class="upg">${T(UPGRADES[card.k] || UPGRADE_DEFAULT)}</span>`;
  if (card.k === 'rx' && S.weather) { const r = rxRisk(card); txt += r ? ` <b style="color:#b23a3a">${T('Now: {p}% escape risk.', { p: Math.round(r * 100) })}</b>` : ` <b style="color:#2f7a3a">${T('Now: safe.')}</b>`; }
  if (S.weather && i < 99) { const l = liveText(card); if (l) txt = `<b class="live">${l}</b> ` + txt; }
  return txt;
}
function cardHTML(card, i) {
  const d = CARDS[card.k], cost = costOf(card), poor = S.energy < cost && i < 99, txt = cardText(card, i);
  const fact = d.fact || (d.note ? NOTES[d.note][1].match(/^.*?\.(?: \[\d+\])?(?= |$)|^.*/)[0] : '');
  return `<div class="card ${d.rare ? 'rare' : ''} ${ui.card && ui.card.id === card.id ? 'sel' : ''} ${poor ? 'poor' : ''}" style="--c:${d.c}" data-id="${card.id}" data-k="${card.k}" tabindex="0" role="button" aria-label="${esc(d.name)}, ${T('cost')} ${cost}" title="${esc(fact.replace(/ ?\[\d+\]/g, ''))}">
    <div class="cost ${cost < d.cost ? 'down' : cost > d.cost ? 'up' : ''}">${cost !== d.cost && i < 99 ? `<s>${d.cost}</s>` : ''}${cost}</div>${i < 99 && canDiscount(card) && cost > 0 ? `<div class="disc" title="${esc(discWhy(card))}">${T(card.k === 'heli' && !S.grid.some(o => o.tower) ? 'free: lake' : card.k === 'bomber' ? '−1 lake' : '−1 lookout')}</div>` : ''}<h4>${esc(d.name)}${card.up ? '<span class="plus">+</span>' : ''}</h4><div class="art"><canvas data-g="${d.g}"></canvas>${staysOn(card.k) ? `<div class="stay" title="${esc(T('It stays on the map for the rest of the game, and its card leaves your deck.'))}">${T('Stays for good')}</div>` : ''}${stratTag(card.k)}</div>
    ${i < 9 ? `<div class="key" title="${T('Keyboard shortcut')}">${i + 1}</div>` : ''}<div class="ty">${ICON(CAT_ICON[d.cat] || 'plan')}<span>${d.rare ? '★ ' : ''}${T(d.cat)}${d.air ? ' · ' + T('Aircraft') : ''}${d.crew ? ' · ' + T('Crew') : ''}${d.plan ? ' · ' + T('1 decade') : d.ex ? ' · ' + T('used up') : ''}${card.loan ? ' · <b>' + T('on loan') + '</b>' : ''}</span></div><p>${txt}</p>
    <div class="fact">${cite(fact)}</div></div>`;
}
function discWhy(card) { return T(card.k === 'heli' ? 'Free on tiles within 3 km of a lake (cyan outline when you pick it).' : card.k === 'bomber' ? 'Costs 1 less on tiles within 2 km of a lake (cyan outline when you pick it).' : 'Costs 1 less near a fire lookout (cyan outline when you pick it).'); }
function costText(card, t) {
  const c = costOf(card, t), why = costWhy(card, t);
  return why.length ? `${T('Cost')} ${c} <span class="mute">(${CARDS[card.k].cost}${why.map(w => ` ${w.d < 0 ? '−' : '+'} ${Math.abs(w.d)} ${w.why}`).join('')})</span>` : `${T('Cost')} ${c}`;
}
// while aiming a card, its cost badge shows the price on the tile under the pointer
function hoverCost(t) {
  if (!ui.card) return;
  const c = t && t !== 'self' && validTarget(ui.card.k, t) ? costOf(ui.card, t) : costOf(ui.card), b = CARDS[ui.card.k].cost;
  document.querySelectorAll(`.card[data-id="${ui.card.id}"] .cost`).forEach(el => { el.className = 'cost ' + (c < b ? 'down' : c > b ? 'up' : ''); el.innerHTML = (c !== b ? `<s>${b}</s>` : '') + c; });
}
// burned area per year: wildfire (red) and planned burns (orange) side by side, with values on the bars
function histChart(H) {
  const W = 560, Hh = 150, pad = 26, bw = Math.min(16, (W - pad * 2) / H.length / 2.6), mx = Math.max(4, ...H.map(h => Math.max(h.wild, h.rx)));
  const y = v => Hh - 22 - (v / mx) * (Hh - 46), step = (W - pad * 2) / H.length;
  let g = `<line x1="${pad}" x2="${W - pad}" y1="${Hh - 22}" y2="${Hh - 22}" stroke="#3d5a48"/>`;
  H.forEach((h, i) => {
    const x = pad + step * i + step / 2;
    [['wild', '#e0322a', -bw - 1], ['rx', '#f2a23a', 1]].forEach(([k, c, off]) => { const v = h[k]; if (!v) return; g += `<rect x="${x + off}" y="${y(v)}" width="${bw}" height="${Hh - 22 - y(v)}" fill="${c}"/><text x="${x + off + bw / 2}" y="${y(v) - 3}" fill="${c}" font-size="15" text-anchor="middle">${v}</text>`; });
    g += `<text x="${x}" y="${Hh - 6}" fill="#9fb0a4" font-size="15" text-anchor="middle">${h.y}</text>`;
  });
  return `<div class="histwrap"><div class="legend"><i style="background:#e0322a"></i>${T('wildfire km²')} <i style="background:#f2a23a"></i>${T('planned burns km²')} <span class="mute">· ${T('press V on the map for the fuel map')}</span></div>
    <svg viewBox="0 0 ${W} ${Hh}" width="100%" style="font-family:var(--px);max-height:170px">${g}</svg></div>`;
}
const spotsOn = () => prefs.spots === 'always' || prefs.spots !== 'never' && (S.practice || S.year <= 2);   // auto: only while you learn
function renderConfirm() {
  ui.spots = ui.card && spotsOn() ? goodSpots(ui.card) : [];
  const box = $('confirm'), hint = $('hint');
  hint.hidden = !(ui.card && !ui.pending && canDiscount(ui.card) && S.grid.some(t => validTarget(ui.card.k, t) && costOf(ui.card, t) < costOf(ui.card)));
  if (!hint.hidden) hint.innerHTML = T(ui.card.k === 'heli' ? '<b style="color:#5fe0ff">Cyan outline</b>: {c} is cheaper there (within 3 km of a lake, or near a lookout).' : ui.card.k === 'bomber' ? '<b style="color:#5fe0ff">Cyan outline</b>: {c} costs 1 less there (near a lake).' : '<b style="color:#5fe0ff">Cyan outline</b>: {c} costs 1 less there (near a lookout).', { c: esc(CARDS[ui.card.k].name) });
  if (ui.card) hideTip();
  if (PH && ui.card && !ui.pending) {   // phones show small cards in the hand, so the full rules appear here
    const d = CARDS[ui.card.k], off = !hint.hidden; hint.hidden = true;
    box.hidden = false; box.classList.add('rules');
    $('confirmText').innerHTML = `<b class="nm">${esc(d.name)}</b> <span class="mute">${costText(ui.card)}</span><br>${TUT.active ? '' : cardText(ui.card, 0) + '<br>'}<b class="go">${T(!S.grid.some(t => validTarget(ui.card.k, t)) ? noTarget() : ui.spots.length ? 'Tap a tile on the map. Gold stars mark good spots.' : 'Tap an outlined tile on the map.')}</b>${off ? ` <span class="mute">${hint.innerHTML}</span>` : ''}`;
    $('rotBtn').hidden = $('okBtn').hidden = $('ordBtn').hidden = true; panelRoom(); return;
  }
  box.classList.remove('rules'); $('okBtn').hidden = false;
  if (!ui.card || !ui.pending) { box.hidden = true; panelRoom(); return; }
  const t = ui.pending === 'self' ? null : ui.pending, cost = costOf(ui.card, t);
  box.hidden = false;
  const good = ui.spots.find(o => o.t === t), wait = crewWaits(ui.card, t); $('ordBtn').hidden = !wait;
  $('confirmText').innerHTML = `${good ? `<b class="good">★ ${esc(good.why)}.</b> ` : ''}${wait ? `<b class="waits">${wait}</b> ` : ''}${PH && !t ? `<b class="nm">${esc(CARDS[ui.card.k].name)}</b><br>${cardText(ui.card, 0)}` : esc(describePlay(ui.card, t))} <b style="color:var(--ember)">${costText(ui.card, t)}.</b>`;
  $('rotBtn').hidden = ui.card.k !== 'brk';
  $('okBtn').disabled = S.energy < cost; panelRoom();
}
// a new crew that will not go to the nearest fire (or, before the fires, to fires around it) because of its orders
function crewWaits(card, t) {
  if (!t || !['crew', 'hotshot'].includes(card.k) || crewsFightAll()) return '';
  const fires = S.grid.filter(f => f.fire > 0), mine = new Set(crewFires()), near = fires.slice().sort((a, b) => cheb(a, t) - cheb(b, t))[0];
  if (near ? mine.has(near) : !remote(t)) return '';
  return mine.size ? T('The nearest fire is outside the protection zone. This crew will pass it by unless you order crews to fight every fire.')
    : remote(t) ? T('Outside the protection zone. This crew will wait unless you order crews to fight every fire.')
    : T('The fires are outside the protection zone. This crew will wait unless you order crews to fight every fire.');
}
// a panel at the bottom of a phone screen covers some map: let the map scroll that much further so every tile can be reached
function panelRoom() {
  const p = PH && !document.body.classList.contains('land') && (!$('confirm').hidden ? $('confirm') : !$('tip').hidden ? $('tip') : null);
  RENDER.settings.room = p ? p.offsetHeight + 12 : 0;
}
function showTip(t) {   // phones: what is on the tapped tile
  if (!PH || !t) return;
  ui.hover = t; $('tipText').innerHTML = $('insp').innerHTML.replace(/<br>\s*<span class="mute" style="font-size:.85em">[^<]*<\/span>/, '');
  $('tip').hidden = false; panelRoom();
}
function hideTip() { if (!$('tip').hidden) { $('tip').hidden = true; ui.hover = null; panelRoom(); } }
function tileDetails(t) { if (t && S && !S.modal && !S.over) { hideTip(); openModal({ kind: 'tile', x: t.x, y: t.y }); } }
function inspect(t) {
  tileLine(t); if (!t) return;
  const f = FT[t.type], m = S.markers.find(m => m.x === t.x && m.y === t.y);
  const fire = t.fire ? `<b style="color:${['', '#ffd23f', '#ff8a2a', '#ff4a3a'][t.fire]}">${T(FIRE_LV[t.fire])} (${t.fire})</b>` : T('none');
  $('insp').innerHTML = `<b>${t.beav ? T('Beaver pond') : f.name}</b>${isForest(t) && t.type !== 'grass' ? ', ' + (t.age ? T('about {n} years since fire', { n: t.age * 10 }) : T('burned in the last 10 years')) : ''}<br>${S.practice || t.type === 'water' ? '' : `<span class="zone">${T(remote(t) ? 'Remote forest: Suppress cards cost 1 more' : 'Protection zone')}</span><br>`}
    ${T('Fuel')} ${'▮'.repeat(Math.ceil(t.fuel))}${'▯'.repeat(Math.max(0, 5 - Math.ceil(t.fuel)))} · ${T('Fire')}: ${fire}<br>
    <span class="mute">${t.beav ? T('Beavers dammed the water here. The pond never burns, and the tiles around it catch fire half as easily. Helicopters can fill their bucket here.') : f.desc}${pondNear(t) ? ' <b style="color:#8fc8ff">' + T('Wet ground by a beaver pond: catches fire half as easily.') + '</b>' : ''}${t.prot ? ' ' + T('FireSmart homes: rarely catches fire, and fire does half the damage.') : ''}${t.wet > 0 && t.type === 'peat' ? ' <b style="color:#8fc8ff">' + T('Rewetted: cannot burn for {n} more years.', { n: t.wet * 10 }) + '</b>' : ''}${S.winter && t.zombie ? ' <b style="color:#ff8a2a">' + T('A fire is smouldering under the snow here. It burns deeper into the ground all winter, so extra carbon is lost.') + '</b>' : ''}${t.wetS ? ' ' + T('Kept wet until winter.') : ''}${t.watch && t.fire ? ' ' + T('Left to burn under watch.') : ''}${t.retard ? ' ' + T('Covered in retardant.') : ''}${t.fuel0 && t.fuel < t.fuel0 * .7 ? ' ' + T('Partly burned: charred trees, less fuel.') : ''}${t.crew ? (crewInDanger(t) ? ' <b style="color:#ff6b6b">' + T('A ground crew is here and in danger: crown fire is close. Give them a way out: water, burned ground, or a lookout in view.') + '</b>' : ' ' + T('A ground crew is stationed here.')) : ''}${t.memorial ? ' ' + T('A cairn marks where a ground crew was lost.') : ''}${t.radioT ? ' ' + T('A radio tower stands here: crews within {n} tiles always get an escape warning.', { n: RADIO_R }) : ''}${t.tower ? ' ' + T('A fire lookout stands here: Suppress and Prevent cards within {n} tiles cost 1 less.', { n: t.tower }) : lookoutNear(t) ? ' ' + T('In view of a fire lookout: Suppress and Prevent cards here cost 1 less.') : ''}</span>
    ${t.riv && !t.beav ? `<br><span class="mute">${T('On a river: a low fire cannot cross it. Embers from an intense or crown fire can.')}</span>` : ''}
    <br><span class="mute" style="font-size:.85em">${T('Right-click for details.')}</span>
    ${f.note || t.beav ? `<br><button class="linkbtn" data-note="${t.beav ? 'beaver' : f.note}">${T('Learn about {f}', { f: t.beav ? T('beavers') : esc(lc(f.name)) })}</button>` : ''}
    ${m ? `<br><span style="color:var(--ember)">${T(m.kind === 'lightning' ? 'Lightning will strike here. Chance it sets the fuel alight: {p}%.' : m.kind === 'arson' ? 'Someone will light a fire here on purpose. Only a patrol can stop it.' : 'Someone will be careless with fire here. Chance it catches in the fuel: {p}%.', { p: Math.round(igniteChance(t, m.kind) * 100) })} ${m.kind === 'arson' ? '' : T('Less fuel (a prescribed burn, fuel break or young forest) lowers this chance.')}</span>` : ''}`;
}

// full-screen layout: tell the renderer which parts of the map are covered by floating panels
function updateInsets() {
  if (!document.body.classList.contains('ov')) { RENDER.settings.inset = { l: 0, t: 0, r: 0, b: 0 }; return; }
  const v = $('viewwrap').getBoundingClientRect(), h = document.querySelector('header').getBoundingClientRect();
  const a = document.querySelector('aside').getBoundingClientRect(), hb = document.querySelector('.handbar').getBoundingClientRect();
  if (document.body.classList.contains('film')) { const fb = $('filmBar').getBoundingClientRect(); RENDER.settings.room = 0; RENDER.settings.inset = { l: 0, t: 8, r: 0, b: Math.max(0, v.bottom - fb.top + 6) }; return; }
  if (PH) {
    const land = document.body.classList.contains('land'), co = $('coach'), ch = co.hidden ? 0 : co.getBoundingClientRect().height + 6;
    RENDER.settings.inset = land ? { l: 0, t: Math.max(0, h.bottom - v.top), r: Math.max(0, v.right - hb.left), b: 0 } : { l: 0, t: Math.max(0, h.bottom - v.top), r: 0, b: Math.max(0, v.bottom - hb.top) };
    RENDER.settings.coach = ch;   // the tutorial box sits under the header
    document.body.style.setProperty('--top', Math.round(h.bottom) + 'px'); document.body.style.setProperty('--bot', Math.round(v.bottom - hb.top) + 'px');
    return;
  }
  document.body.style.setProperty('--hdr', Math.max(60, Math.round($('hud').getBoundingClientRect().bottom + 8)) + 'px');   // six chips can take two rows: the panels start below them
  RENDER.settings.coach = RENDER.settings.room = 0;
  document.documentElement.style.setProperty('--handh', (S && S.winter ? 20 : Math.max(20, Math.round(v.bottom - hb.top))) + 'px');
  RENDER.settings.inset = { l: 0, t: Math.max(0, h.bottom - v.top), r: a.width ? Math.max(0, v.right - a.left) : 0, b: S && S.winter ? 24 : Math.max(0, v.bottom - hb.top - 20) };   // no hand in winter, so the map gets its room
}
function relayout() { const was = PH; applyLayout(); if (!S) return; if (was !== PH) render(); updateInsets(); panelRoom(); }
addEventListener('resize', relayout); phoneMQ.addEventListener('change', relayout); landMQ.addEventListener('change', relayout);
// phones start zoomed in so a tile is big enough for a finger, looking at a community
function phoneZoom() {
  if (!PH) return;
  updateInsets(); const I = RENDER.settings.inset, v = $('viewwrap'), base = Math.min((v.clientWidth - I.l - I.r) / WORLD_W, (v.clientHeight - I.t - I.b) / WORLD_H);
  const m = S.winter ? smoulders()[0] : S.markers[0], t = m || S.grid.find(o => o.type === 'town');
  RENDER.lookAt(t && t.x, t && t.y, Math.max(1, Math.min(4, 40 / (TW * base))));
}

// ---------- card play ----------
function selectCard(id) {
  if (!S || S.modal || S.over || RENDER.busy()) return;
  const card = S.hand.find(c => c.id === id); if (!card) return;
  if (ui.card && ui.card.id === id && ui.pending) { confirmPlay(); return; }
  if (ui.card && ui.card.id === id) { cancel(); return; }
  ui.hover = null; ui.card = card; ui.pending = CARDS[card.k].target === 'none' ? 'self' : null;
  TUT.on('select', card.k);
  render();
}
// how fast the animations play: chosen with the buttons on the map, once the first few of a run have been seen
const ANIMS = [['play', 'Play'], ['fast', 'Fast'], ['skip', 'Skip all']];
function setAnim(k) {
  prefs.anim = k; RENDER.settings.anim = k; store.set('prefs', prefs); renderSpeed();
  if (k === 'skip') { if (YEARS.active) YEARS.stop(); else for (let i = 0; i < 40 && RENDER.busy() && RENDER.skip(); i++); }
}
function renderSpeed() {
  const on = !!S && RENDER.animOpen && !inMenu && !S.practice && !S.over && !FILM.active, el = $('speed'), key = on + prefs.anim; if (el.dataset.k === key) return; el.dataset.k = key;
  el.hidden = $('spdBtn').hidden = !on;
  el.innerHTML = `<span>${T('Animations')}</span>` + ANIMS.map(([k, n]) => `<button data-anim="${k}" class="${k === prefs.anim ? 'on' : ''}" aria-pressed="${k === prefs.anim}"><i class="sp ${k}"></i>${T(n)}</button>`).join('');
  $('spdBtn').innerHTML = `<i class="sp ${prefs.anim}"></i>`; $('spdBtn').setAttribute('aria-label', T('Animations') + ': ' + T(ANIMS.find(a => a[0] === prefs.anim)[1]));
}
$('speed').addEventListener('click', e => { const b = e.target.closest('[data-anim]'); if (b) { setAnim(b.dataset.anim); b.blur(); } });
$('spdBtn').addEventListener('click', () => { const i = ANIMS.findIndex(a => a[0] === prefs.anim), n = ANIMS[(i + 1) % ANIMS.length]; setAnim(n[0]); toast(T('Animations') + ': ' + T(n[1])); });
// a click next to a good tile (on the roof of a cabin, say) counts for that tile
function nearTile(k, t, at) {
  if (!t || validTarget(k, t) || !at) return t; const d = o => Math.hypot(o.x * TW + (o.y & 1) * TW / 2 + TW / 2 - at[0], BOARD_Y + o.y * TH + TH / 2 - at[1]);
  return nbrs(t).filter(o => validTarget(k, o)).sort((a, b) => d(a) - d(b)).find(o => d(o) < 34) || t;
}
function clickTile(t, at) {
  if (!ui.card) return;
  if (ui.pending === 'self') {   // cards for all communities, or for the whole region: a click on the map plays them, and the scene is set there
    const towns = CARDS[ui.card.k].cat === 'Community' ? S.grid.filter(o => o.type === 'town').sort((a, b) => cheb(a, t) - cheb(b, t)) : [];
    RENDER.settings.at = towns[0] ? [towns[0].x, towns[0].y] : null; confirmPlay(); RENDER.settings.at = null; return;
  }
  t = nearTile(ui.card.k, t, at);
  if (!validTarget(ui.card.k, t)) { toast(T('Not a valid target for {c}', { c: CARDS[ui.card.k].name })); return; }
  if (ui.pending === t) { confirmPlay(); return; }
  { const o = ui.spots.find(o => o.t === t); if (o && o.r !== undefined) S.orient = o.r; }   // a good spot for a fuel break also has a good direction
  ui.pending = t; TUT.on('pending'); render();
}
function confirmPlay() {
  if (!ui.card || !ui.pending) return;
  const t = ui.pending === 'self' ? null : ui.pending, card = ui.card;
  if (S.energy < costOf(card, t)) { toast(T('Not enough budget left this turn')); return; }
  ui.card = null; ui.pending = null;
  const was = { s: JSON.stringify(S), uid, no: undoStop(card, t), hand: S.hand.map(c => c.id), draw: S.draw.map(c => c.id).join() };
  if (play(card, t)) {
    if (!was.no && (S.draw.map(c => c.id).join() !== was.draw || S.hand.some(c => !was.hand.includes(c.id) && !CARDS[c.k].token))) was.no = 'You already saw new cards.';
    if (was.no) { undo.list = []; undo.why = was.no; } else undo.list.push(was);
    TUT.on('play', card.k);
  }
  render();
}
// ---------- undo ----------
// Takes back the cards played this turn, one by one, as long as they showed nothing new: no cards drawn, no dice rolled, no crews sent out.
const undo = { list: [], why: '' };
function undoStop(card, t) {   // why this card cannot be taken back once it is played
  const k = card.k, half = t && anchored(t) ? .5 : 1;
  if (k === 'night') return 'Your crews already moved.';
  if (k === 'rx' && rxRisk(card) * half > 0 || k === 'drone' && rxRisk(card) > 0) return 'You already saw if this burn escaped.';
  if (k === 'burnout' && burnoutRisk(card, t)) return 'You already saw if the burnout threw a spot fire.';
  return '';
}
function clearUndo() { undo.list = []; undo.why = ''; }
function undoPlay() {
  if (!S || S.modal || S.over || S.winter || TUT.active) return;
  if (!undo.list.length) { toast($('undoBtn').title); return; }
  for (let i = 0; i < 50 && RENDER.busy(); i++) if (!RENDER.skip()) return;
  const now = S, was = undo.list.pop(); celebs.length = 0; $('celeb').hidden = true;
  S = JSON.parse(was.s); uid = was.uid;
  for (const k of ['policy', 'orient', 'seen', 'notes', 'notePend', 'unread', 'newNotes', 'noteSeason', 'midTurn']) S[k] = now[k];   // what you read or ordered since then stays
  S.modal = null; S.ver = (now.ver || 0) + 1; ui.card = ui.pending = ui.hover = null; ui.spots = []; hideTip(); RENDER.invalidate(); render();
}
function renderUndo() {
  const b = $('undoBtn'), can = undo.list.length > 0;
  b.hidden = TUT.active || !!S.winter || !can; b.classList.toggle('off', !can); b.setAttribute('aria-disabled', !can);   // it can still be pressed, so a phone can show the reason too
  b.title = can ? T('Take back the last card you played (U)') : undo.why ? T('You cannot undo this. {why}', { why: T(undo.why) }) : T('Nothing to undo yet.');
}
// ---------- swap ----------
const noTarget = () => canSwap() ? 'There is nothing to use this card on right now. You can swap it for another one.' : 'There is nothing to use this card on right now.';
function doSwap() {
  if (!S || S.modal || S.over || S.winter || TUT.active || RENDER.busy()) return;
  if (!ui.card) { toast(T('Pick a card first, then press Swap to trade it for another one.')); return; }
  if (!canSwap()) { toast(T(S.energy < swapCost() ? 'Not enough budget left this turn' : 'There are no other cards to draw right now.')); return; }
  const c = ui.card; ui.card = ui.pending = null; swapCard(c); undo.list = []; undo.why = 'You already saw new cards.';
  if (window.SFX) SFX.play('click'); render(); const n = S.hand[S.hand.length - 1], el = n && document.querySelector(`#hand .card[data-id="${n.id}"]`); if (el) el.classList.add('fresh');
}
function renderSwap() {
  const a = $('swapBtn'), b = $('swapBtn2'), ok = canSwap(), n = S ? swapCost() : 1, off = !ok || !ui.card, tip = T(ui.card ? 'Put this card on the discard pile and draw another one (X). Costs {n} budget.' : 'Pick a card first. Then you can trade it for another one for {n} budget (X).', { n });
  b.hidden = TUT.active || !!S.winter || !!S.practice; a.hidden = b.hidden || !ui.card || !ok; if (!PH || !ui.card || ui.pending && ui.pending !== 'self') b.hidden = true;
  a.classList.toggle('off', off); a.setAttribute('aria-disabled', off); a.title = b.title = tip; b.disabled = !ok;
  a.innerHTML = b.innerHTML = `${T('Swap card')}${PH ? '' : ' (X)'}<i class="cc${n ? '' : ' free'}">${n}</i>`;
}
function cancel() { ui.card = null; ui.pending = null; render(); }
function doEndTurn() { if (winterOpen()) { hideTip(); openModal({ kind: 'winter' }); return; } if (!S || S.modal || S.over || S.winter || S.await || RENDER.busy()) return; ui.card = null; ui.pending = null; clearUndo(); S.endN = (S.endN || 0) + 1; endTurn(); render(); }

// ---------- modals ----------
function openModal(m) {
  if (m.kind === 'note') { if (!m.manual) S.noteSeason = S.year * 10 + S.si; readNote(m.k); }
  if (m.kind === 'codex') S.newNotes = 0;
  S.modal = m; renderModal(); render(); fitCards('#modal');
}
function closeModal() {
  if (S.over && S.modal && S.modal.kind !== 'over' && !pendingModal && !FILM.active) { openModal({ kind: 'over' }); return; }   // notes read after a lost run lead back to its summary
  S.modal = null; SCENE.show(false); $('overlay').classList.remove('on'); render();
}
function renderModal() {
  const o = $('overlay'), el = $('modal'), md = S.modal;
  SCENE.show(!!md && md.kind === 'intro');
  if (!md) { o.classList.remove('on'); return; }
  o.classList.add('on'); el.classList.toggle('start', md.kind === 'intro'); document.body.classList.remove('sheet'); hideTip(); if (md !== renderModal.last) { renderModal.last = md; el.scrollTop = o.scrollTop = 0; }
  diagId = null;
  if (md.kind === 'intro') {
    el.innerHTML = startMenu(md);
  } else if (md.kind === 'goal') {
    if (!S.goalOpts) { closeModal(); return; }
    el.innerHTML = goalModal();
  } else if (md.kind === 'strat') {
    el.innerHTML = stratModal(md.s);
  } else if (md.kind === 'bosspick') {   // pick next season's boss: standard, or harder with a better reward
    const a = dueBoss(), h = altBoss();
    el.innerHTML = `<h2>${T('What will late summer bring?')}</h2><p>${T('Take the expected boss, or face a harder one for a better reward.')}</p><div class="choices">
      <button class="pick" data-boss="0"><h4>${ICON('skull')}${esc(bossName(a))}</h4><p>${esc(BOSSES[a].text)}${tierText()}</p><p class="tag">${T(ALLY_ROUNDS.includes(S.year) ? 'Reward: experts offer to join you.' : S.year === ROUNDS ? 'The last decade: no reward, only your score.' : 'Reward: a new card.')}</p></button>
      <button class="pick" data-boss="1"><h4>${ICON('skull')}${T('Hard')}: ${esc(bossName(h))}</h4><p>${esc(BOSSES[h].text)}${tierText()}</p><p style="color:#ff9a8a">${T('Harder: fire danger +1 and one extra lightning strike.')}</p><p class="tag">${stars(1, 0)} ${T('One star, worth {n} points.', { n: STAR_PTS })}</p><p class="tag">${T(S.year === ROUNDS ? 'The last decade: no reward, only your score.' : ALLY_ROUNDS.includes(S.year) ? 'Reward: experts offer to join you, plus a pick from 3 uncommon or rare cards.' : 'Reward: a new card, plus a pick from 3 uncommon or rare cards.')}</p></button></div>`;
  } else if (md.kind === 'tile') {   // right-click: a detailed look at one tile, with its field note
    const t = S.grid.find(o => o.x === md.x && o.y === md.y); if (!t) { closeModal(); return; }
    inspect(t); const info = $('insp').innerHTML.replace(/<br>\s*<span class="mute" style="font-size:.85em">[^<]*<\/span>/, '').replace(/<br><button class="linkbtn"[^>]*>[^<]*<\/button>/, ''), f = FT[t.type], nk = t.beav ? 'beaver' : f.note, nt = nk && NOTES[nk];
    const extra = [];
    if (S.winter && t.zombie) extra.push(T('A fire is smouldering under the snow here. It burns deeper into the ground all winter, so extra carbon is lost.'));
    if (t.rxd > 0) extra.push(T('Recently burned at low intensity: no crown fire here for now.'));
    if (t.radioT) extra.push(T('A radio tower stands here: crews within {n} tiles always get an escape warning.', { n: RADIO_R }));
    if (t.patrol) extra.push(T('A ground patrol walks a {d}×{d} beat here and puts out 1 new fire per turn. Its beat grows every 2 decades.', { d: patrolR(t) * 2 + 1 }));
    if (t.crew) extra.push(T('Crew: {r}. Marches {n} tiles a turn toward fire, 1 more for every rank. It gains a rank every two decades.', { r: T(CREW_RANKS[crewRank(t)]), n: crewSteps(t) }));
    if (radioNear(t) && !t.radioT) extra.push(T('In radio range: crews here always get an escape warning.'));
    extra.push(T('Fire levels: 1 is low intensity (a surface fire), 2 is high intensity, 3 is a crown fire in the treetops. Crown fires are cut 1 less by every card and crew. More fuel means stronger fires and more embers.'));
    el.innerHTML = `<div class="explain"><div>${nt ? `<canvas id="diag" width="192" height="108"></canvas>${nt[3] ? `<div class="cap">${esc(nt[3])}</div>` : ''}` : ''}</div><div><div class="kicker">${T('Tile')} ${t.x + 1}, ${t.y + 1}</div><h2>${t.beav ? T('Beaver pond') : esc(f.name)}</h2><p>${info}</p>${extra.map(x => `<p class="mute">${x}</p>`).join('')}${nt ? `<h3>${esc(nt[0])}</h3><p>${cite(nt[1])}</p>` : ''}</div></div>${nt ? refList(nt[1]) : ''}
      <div class="modalfoot"><span class="mute">${T('Right-click any tile for details.')}</span><button class="primary" data-act="close">${T('Close')}</button></div>`;
    if (nt) { diagId = nt[2]; diagT0 = performance.now(); if (!S.seen[nk]) { S.seen[nk] = 1; S.notes.unshift(nk); keepNote(nk); } readNote(nk); }
  } else if (md.kind === 'note') {
    if (md.list) md.k = md.list[md.i || 0];
    const [title, text, d, cap] = NOTES[md.k], n = md.list ? md.list.length : 1, i = md.i || 0;
    el.innerHTML = `<div class="explain"><div><canvas id="diag" width="192" height="108"></canvas>${cap ? `<div class="cap">${esc(cap)}</div>` : ''}</div><div><div class="kicker">${T('Field note')}</div><h2>${esc(title)}</h2><p>${cite(text)}</p></div></div>${refList(text)}
      <div class="modalfoot"><label class="toggle"><input type="checkbox" id="explainToggle" ${prefs.explain ? 'checked' : ''}> ${T('Open one new field note per season by itself')}</label><span class="notenav">${n > 1 ? `<span class="mute">${T('Note {i} of {n}', { i: i + 1, n })}</span>` : ''}${i > 0 ? `<button data-act="notePrev">${T('Back')}</button>` : ''}${i < n - 1 ? `<button class="primary" data-act="noteNext">${T('Next')}</button>` : `<button class="primary" data-act="closeNote">${T('Got it')}</button>`}</span></div>`;
    diagId = d; diagT0 = performance.now();
  } else if (md.kind === 'codex') {
    const have = Object.keys({ ...ever, ...S.seen }).filter(k => NOTES[k]).length, all = Object.keys(NOTES).length;
    el.innerHTML = `<div class="kick">${ICON('book', 'lgx')}<h2>${T('Field notes')}</h2></div><div class="meter"><i style="width:${have / all * 100}%"></i></div><p class="mute">${T('You have discovered {a} of {b}. Locked notes unlock when they happen in play.', { a: have, b: all })}</p>
      <div class="codex">${Object.keys(NOTES).map(k => S.seen[k] || ever[k] ? `<button data-note="${k}"${(S.unread || []).includes(k) ? ' class="new"' : ''}>${esc(NOTES[k][0])}</button>` : `<button class="locked" disabled>???</button>`).join('')}</div>
      <details><summary>${T('All references')}</summary>${refList(REFS.map((r, i) => r ? '[' + i + ']' : '').join(' '))}</details>
      <div class="modalfoot"><span><button data-act="how">${T('How to play')}</button> <a href="wiki.html" target="_blank" rel="noopener">${T('Field notes wiki')}</a> <a href="cards.html" target="_blank" rel="noopener">${T('All cards')}</a></span><button data-act="close">${T('Close')}</button></div>`;
  } else if (md.kind === 'deck') {
    const pl = S.played || [], ex = S.exhaust || [];
    el.innerHTML = `<h2>${T('Your cards')}</h2><div class="pilecols">${pileList(T('Draw pile'), T('These come next, in a random order.'), S.draw)}${pileList(T('Discard pile'), T('Shuffled back in when the draw pile is empty.'), S.discard)}${pl.length ? pileList(T('Played this turn'), T('They go to the discard pile when you end the turn.'), pl) : ''}${ex.length ? pileList(T('Used up'), T('They come back in spring.'), ex) : ''}</div>
      <div class="modalfoot"><span class="mute">${T('Cards marked "stays for good" leave your deck when you play them.')}</span><button class="primary" data-act="close">${T('Close')}</button></div>`;
  } else if (md.kind === 'howto') {
    const stepBox = (n, icon, h, p) => `<div>${ICON(icon, 'lgx')}<span class="n">${n}</span><h4>${T(h)}</h4><p>${T(p)}</p></div>`, sign = (icon, t) => `<div>${icon}<span>${t}</span></div>`;
    el.innerHTML = `<h2>${T('How to play')}</h2>
      <div class="steps">${stepBox(1, 'eye', 'Look', 'Markers on the map show where a fire may start. Dashed outlines show where fire may spread.')}${stepBox(2, 'cards', 'Play cards', 'Every card costs budget. You get a fresh budget every turn and cannot save it.')}${stepBox(3, 'flame', 'End the turn', 'New fires start, and burning fires grow and spread with the wind.')}${stepBox(4, 'flag', 'Score a century', 'Every decade counts for communities, ecosystem and climate. The weakest of the three weighs most.')}</div>
      <h3>${T('What the map shows')}</h3>
      <div class="legend2">${sign(ICON('camp'), T('Someone may start a fire here'))}${sign(ICON('bolt'), T('Lightning will strike here'))}${sign('<b style="color:var(--ember);width:24px;text-align:center;font-size:26px;font-weight:400">%</b>', T('The chance that the fuel there catches fire'))}${sign(ICON('spread'), T('Fire may spread here'))}${sign(ICON('ember'), T('Embers may land here'))}${sign(ICON('crown'), T('This fire will become a crown fire'))}${[1, 2, 3].map(n => sign(`<span class="fl fl${n}" style="width:24px;margin:0">${n}</span>`, T(FIRE_LV[n]))).join('')}${sign(ICON('skull'), T('The next boss strikes here'))}${sign('<i class="zoneline"></i>', T('Edge of the protection zone'))}</div>
      <h3>${T('All rules')}</h3>
      <div class="rules2">${HOWTO.map(([h, p], i) => `<details class="${md.hl === i ? 'hl' : ''}" ${md.hl === i ? 'open' : ''}><summary>${esc(h)}</summary><p>${esc(p)}</p></details>`).join('')}</div>
      <div class="modalfoot"><span class="mute">${T('Reopen this any time with the ? button. Click a number at the top of the screen to jump here.')}</span><button class="primary" data-act="close">${T(md.first ? 'Start' : 'Close')}</button></div>`;
  } else if (md.kind === 'settings') {
    el.innerHTML = `<h2>${T('Settings')}</h2>
      <div class="set langpick">${langPicker()}</div>
      <div class="set"><label class="toggle"><input type="checkbox" id="setSteps" ${prefs.steps ? 'checked' : ''}> ${T('Show a hint about what to do next')}</label>
      <label class="toggle"><span>${T('Show good spots for a card (gold stars)')}</span> <select id="setSpots">${[['auto', 'In the first 2 decades'], ['always', 'Always'], ['never', 'Never']].map(([k, n]) => `<option value="${k}" ${k === (prefs.spots || 'auto') ? 'selected' : ''}>${T(n)}</option>`).join('')}</select></label>
      <label class="toggle"><input type="checkbox" id="setExplain" ${prefs.explain ? 'checked' : ''}> ${T('Open one new field note per season by itself. The others wait in the book at the top.')}</label>
      <label class="toggle"><input type="checkbox" id="setYears" ${prefs.years !== false ? 'checked' : ''}> ${T('Show the nine years between two rounds as a timelapse')}</label>
      <label class="toggle"><span>${T('Animations, after the first few of each run')}</span> <select id="setAnim">${ANIMS.map(([k, n]) => `<option value="${k}" ${k === prefs.anim ? 'selected' : ''}>${T(n)}</option>`).join('')}</select></label>
      <label class="toggle"><input type="checkbox" id="setSides" ${prefs.sides ? 'checked' : ''}> ${T('Mirrored forest to the left and right of the map')}</label>
      <label class="toggle"><input type="checkbox" id="setCamera" ${prefs.camera ? 'checked' : ''}> ${T('Event camera: zoom in when something important happens')}</label>
      ${PH ? '' : `<label class="toggle"><input type="checkbox" id="setOverlay" ${prefs.overlay ? 'checked' : ''}> ${T('Full-screen map: panels and cards float over the map')}</label>`}</div>
      <div class="set sndset"><label class="toggle"><input type="checkbox" id="setSound" ${prefs.sound ? 'checked' : ''}> ${T('Sound effects')}</label><label class="toggle"><span>${T('Volume')}</span> <input type="range" id="setVol" min="0" max="1" step=".05" value="${prefs.vol}"></label>
      <label class="toggle"><input type="checkbox" id="setMusic" ${prefs.music ? 'checked' : ''}> ${T('Calm forest music')}</label><label class="toggle"><span>${T('Volume')}</span> <input type="range" id="setMVol" min="0" max="1" step=".05" value="${prefs.mvol ?? .35}"></label></div>
      <p class="mute">${T('You can always reopen any explainer with the ? button.')}</p>${progressBox()}
      <div class="modalfoot">${inMenu ? '<span></span>' : `<button data-act="restart">${T(S.practice || S.over ? 'Abandon run' : 'Save and go to the menu')}</button>`}<button class="primary" data-act="close">${T('Done')}</button></div>`;
  } else if (md.kind === 'card') {
    el.innerHTML = md.grant ? `<h2>${T('Research grant')}</h2><p>${T('Choose one card to add to your deck.')}</p>
      ${rewardCards(md.opts)}${deckStrip()}<div class="choices"><button data-act="skip">${T('Skip')}</button></div>` : `<h2>${md.first ? T('Choose your first card') : md.hard ? T('Hard boss beaten: pick a rare card') : md.instead ? T('A card instead of an expert') : md.bonus ? T('Bonus pick') : T('{s} is over', { s: esc(season().name) })}</h2>${md.bonus ? `<p>${T('In the first decade you get a second pick, so your small deck grows quickly.')}</p>` : ''}<p>${md.first ? T('Summer is coming. Each of these cards is the start of a different strategy. You can play it on your very first summer turn.') : T('A new card goes on top of your draw pile, so you can play it next turn.') + (md.opts.some(k => worksWith(k).length) ? ' ' + T('The chain shows which of your cards it works with.') : '')}</p>
      ${rewardCards(md.opts)}${deckStrip()}
      ${md.first ? '' : `<div class="choices"><button data-act="skip">${S.hp >= S.maxHp ? T('Skip: keep the deck small') : T('Skip: community health +{n}', { n: Math.min(SKIP_HEAL, S.maxHp - S.hp) })}</button></div>`}`;
    el.querySelectorAll('canvas[data-g]').forEach(cv => CARDART.draw(cv, cv.dataset.g));
  } else if (md.kind === 'ally') {
    el.innerHTML = `<h2>${T('Three experts offer to join you')}</h2><p>${T('Choose one for the rest of the run. The other two will not ask again in this run, and every expert has a price.')} <span class="mute">${T('Offer {i} of {n}.', { i: ALLY_ROUNDS.indexOf(S.year) + 1, n: ALLY_ROUNDS.length })}</span></p>
      <div class="choices">${md.opts.map(a => `<button class="pick person" data-ally="${a}"><canvas class="portrait" data-portrait="${a}"></canvas><h4>${esc(ALLIES[a].name)}</h4><div class="role">${esc(ALLIES[a].role)}</div><p>${cite(ALLIES[a].text).replace(/<a [^>]*>(.*?)<\/a>/g, '$1')}</p><p class="price"><b>${T('Price')}:</b> ${esc(ALLIES[a].price)}</p></button>`).join('')}</div>
      <div class="choices"><button data-ally="">${T('Turn all three down and pick a strong card instead')}</button></div>`;
    el.querySelectorAll('canvas[data-portrait]').forEach(drawPortrait);
  } else if (md.kind === 'winter') {
    const h = S.hist[S.hist.length - 1], prev = S.hist[S.hist.length - 2], fin = S.year >= ROUNDS, run = runScore();
    const stat = (v, label, col) => `<div class="stat"><b style="color:${col}">${v}</b><span>${label}</span></div>`;
    const WIN = {
      rest: [T('Recover'), T('Community health +{n}, on top of the rebuilding.', { n: WIN_REST })],
      remove: [T('Retrain'), T('Remove a card from your deck. A lean deck draws its best cards more often.')],
      train: [T('Advanced training'), T('Upgrade a card: it costs 1 less and gets a stronger effect for the rest of the run.')],
      grant: [T('Research grant'), T('Choose 1 of 3 uncommon or rare cards.')],
      council: [T('Community council'), T('For good: fire in communities does 15% less damage.')],
      fuel: [T('Fuel management crew'), T('Underburn the 3 most fuel-loaded forest tiles near communities.')]
    };
    const opts = ['remove', ...(S.winterOpts || ['rest', 'train'])];
    el.innerHTML = `<div class="kick">${ICON('snow', 'lgx')}<h2>${T('Decade {n} of {m}: {y}', { n: S.year, m: ROUNDS, y: span() })}</h2></div>
      <div class="scorerow"><div class="big"><b>${h.score}</b><span>${T('this decade')}</span></div>${scoreBars(h, prev)}<div class="big run"><b>${run.total}</b><span>${T('score so far')}</span></div></div>
      ${whyLines(h, prev)}${goalResult(h)}${classBox(h.r)}
      <div class="stats">${stat(h.wild, T('km² wildfire'), '#ff6b4a')}${stat(h.far, T('of it remote'), '#ff9a6a')}${stat(h.peat, T('km² peat burned'), '#d8a070')}${stat(h.rx, T('km² planned burns'), '#f2a23a')}${stat(h.doused, T('fires caught early'), '#8fe0ff')}${stat(h.homes, T('home tiles hit'), '#ff6b6b')}</div>
      ${h.bonus ? `<p class="mute">${T('Your Forest Ecologist adds {n} to ecosystem health: a healthy amount of land burned.', { n: h.bonus })}</p>` : ''}
      ${fin ? `<p>${T(classroom() ? 'The five decades are over. Watch how your forest and its communities changed, then see your final score.' : 'The century is over. Watch how your forest and its communities changed, then see your final score.')}</p><div class="choices"><button data-act="close">${T('Back to the map')}</button><button class="primary" data-act="finish">${T(classroom() ? 'Watch the five decades' : 'Watch the century')}</button></div>` : `
      <h3 style="margin-top:10px">${T('Pick one for the next decade')}</h3>
      <div class="choices">${opts.map(o => `<button class="pick" data-win="${o}"><h4>${ICON({ rest: 'heart', remove: 'axe', train: 'crew', grant: 'cards', council: 'house', fuel: 'flame' }[o])}${WIN[o][0]}</h4><p>${WIN[o][1]}</p></button>`).join('')}</div>
      <details><summary>${T('Burned area so far')}</summary>${histChart(S.hist)}</details>
      <div class="choices"><button data-act="close">${T('Back to the map')}</button></div>`}`;
  } else if (md.kind === 'remove' || md.kind === 'train') {
    const list = md.kind === 'train' ? S.deck.filter(c => !c.up) : S.deck;
    el.innerHTML = `<h2>${T(md.kind === 'train' ? 'Advanced training: upgrade a card (cheaper and stronger)' : 'Retrain: remove a card')}</h2><div class="choices deckpick">${list.map(c => cardHTML(md.kind === 'train' ? { ...c, up: 1 } : c, 99).replace('class="card', `data-${md.kind === 'train' ? 'up' : 'rm'}="${c.id}" class="card`).replace(md.kind === 'train' && CARDS[c.k].cost > 0 ? '<div class="cost down">' : '\u0000', `<div class="cost down"><s>${CARDS[c.k].cost}</s>`)).join('')}</div>
      <div class="choices"><button data-win="back">${T('Back')}</button></div>`;
    el.querySelectorAll('canvas[data-g]').forEach(cv => CARDART.draw(cv, cv.dataset.g));   // card pictures (the upgrade and remove menus showed empty frames)
  } else if (md.kind === 'over') {
    const s = runScore(), b = best[bestKey()] || 0, nxR = RANKS.slice().reverse().find(r => r[0] > s.total);
    el.innerHTML = `<div class="final"><div class="big"><b>${s.total}</b><span>${T('out of 1000')}</span></div><div><h2>${T(rankOf(s.total))}</h2><p>${S.newBest ? T(classroom() ? 'Your best classroom run so far.' : 'Your best century in a {d} region so far.', { d: T(DIFFS[S.diff].name).toLowerCase() }) : T(classroom() ? 'Your best classroom run is {n}.' : 'Your best in a {d} region is {n}.', { d: T(DIFFS[S.diff].name).toLowerCase(), n: b })}</p>${nxR ? `<p class="mute">${T('{n} points to go for {r}.', { n: nxR[0] - s.total, r: T(nxR[1]) })}</p>` : ''}</div></div>
      ${S.opened ? `<p class="opened">${stars(1, 0)} ${T(S.opened === 1 ? 'You finished a century. Climate level 1 is open: {t}' : 'Climate level {n} is open: {t}', { n: S.opened, t: T(LEVELS[S.opened - 1][1]) })}</p>` : ''}
      ${scoreSplit(s)}${scoreBars(s)}<p class="mute">${T('Each of the three is an average over {n} decades, and later decades count more. They are multiplied into one score, so the weakest counts most.', { n: ROUNDS })}</p>
      <h3>${T('Your land, {a} and {b}', { a: START_YEAR, b: yearOf(ROUNDS + 1) })}</h3>${landCompare()}
      <h3>${T('What shaped your score')}</h3>${lessons()}
      ${scoreChart(S.hist)}
      <details><summary>${T('All decades in a table')}</summary>${decadeTable()}</details>
      ${S.allies.length ? `<p class="mute">${T('Your experts')}: ${S.allies.map(a => esc(ALLIES[a].name)).join(', ')}. ${T('Offered and passed on')}: ${S.passed.map(a => esc(ALLIES[a].name)).join(', ')}.</p>` : ''}
      ${codeLine()}
      <div class="choices"><button data-act="film">${T('Watch the timelapse again')}</button><button data-act="codex">${T('Review field notes')}</button><button data-act="menu">${T('Menu')}</button>${S.code != null ? `<button data-act="again">${T('Play this landscape again')}</button>` : ''}<button class="primary" data-act="run">${T(classroom() ? 'Play again on new land' : 'Play another century')}</button></div>`;
    el.querySelectorAll('canvas[data-land]').forEach(cv => landMap(cv, +cv.dataset.land)); chartHover(el);
  } else if (md.kind === 'practiceDone') {
    el.innerHTML = `<h2>${T('Practice round complete')}</h2><p>${T('You know the basics. A real run lasts a century: <b>10 rounds of 10 years</b>, each with a calm spring, a fire season with a boss in late summer, and a winter in which the forest grows ten years older. A pale line marks the <b>protection zone</b> around the communities. Outside it, you choose which fires to monitor and which to fight.')}</p>
      <p class="mute">${T('Your score combines communities, ecosystem and climate. Putting out every fire is not the best plan, and neither is leaving them all.')}</p>
      <div class="choices"><button class="primary" data-act="run">${T('Start a real run')}</button></div>`;
  }
}
$('modal').addEventListener('click', e => {
  if (S.modal && S.modal.kind === 'intro') {   // the start menu: one panel open at a time, and a click on the painting closes it
    const t = e.target.closest('[data-tab]'); if (t) { menuTab(t.dataset.tab); return; }
    if (!e.target.closest('.sheet,.bar4,.foot')) menuTab(null);
  }
  const b = e.target.closest('[data-boss],[data-goal],[data-lvl],[data-act],[data-pick],[data-ally],[data-win],[data-rm],[data-up],[data-note]'); if (!b) return;
  const a = b.dataset.act;
  if (a === 'practice') { startPractice(); return; }
  if (a === 'finish') { endWinter(); return; }
  if (a === 'film') { S.modal = null; $('overlay').classList.remove('on'); FILM.start(() => openModal({ kind: 'over' })); render(); return; }
  if (a === 'menu') { toMenu(); return; }
  if (b.dataset.goal) { setGoal(b.dataset.goal); closeModal(); return; }
  if (b.dataset.lvl) { store.set('lvl', +b.dataset.lvl); renderModal(); return; }
  if (['run', 'daily', 'code', 'again', 'class'].includes(a)) {
    const o = { diff: b.dataset.diff || (S.over ? S.diff : curDiff()), lvl: S.over ? S.lvl || 0 : curLvl() };
    if (S.over && classroom() && a !== 'code') o.rounds = CLASS_ROUNDS;
    if (a === 'class') { const c = readCode($('classCode').value); if (!c || !c.rounds) { toast(T('A class code looks like C12345. Check it and try again.')); $('classCode').focus(); return; } Object.assign(o, c); store.set('classCode', c.code); }
    if (a === 'daily') Object.assign(o, { diff: 'medium', lvl: 0, code: todayCode(), daily: 1 });
    if (a === 'again') Object.assign(o, { code: S.code, daily: S.daily });
    if (a === 'code') { const c = readCode($('codeInput').value); if (!c) { toast(T('A code looks like M12345. Check it and try again.')); $('codeInput').focus(); return; } Object.assign(o, c); }
    if (a === 'run' && !o.rounds) store.set('diff', o.diff);
    TUT.stop(); clearUndo(); inMenu = false; S.modal = null; noteQueue = []; pendingModal = null; celebs.length = 0; newRun(o); S.modal = null; phoneZoom(); $('overlay').classList.remove('on'); RENDER.invalidate();
    if (!store.get('howtoSeen', false)) { store.set('howtoSeen', true); openModal({ kind: 'howto', first: 1 }); } else render();
    return;
  }
  if (a === 'how') { openModal({ kind: 'howto' }); return; }
  if (a === 'close') { closeModal(); return; }
  if (a === 'codex') { openModal({ kind: 'codex' }); return; }
  if (a === 'restart') { toMenu(); return; }
  if (a === 'continue') { continueRun(); return; }
  if (a === 'saveFile') { saveFile(); return; }
  if (a === 'loadFile') { $('saveInput').click(); return; }
  if (a === 'noteNext' || a === 'notePrev') { S.modal.i = Math.max(0, Math.min(S.modal.list.length - 1, (S.modal.i || 0) + (a === 'noteNext' ? 1 : -1))); renderModal(); $('modal').scrollTop = 0; return; }
  if (a === 'closeNote') { const t = $('explainToggle'); if (t) { prefs.explain = t.checked; store.set('prefs', prefs); } closeModal(); return; }
  if (a === 'skip') { if (S.modal && S.modal.grant) { endWinter(); return; } S.hp = Math.min(S.maxHp, S.hp + SKIP_HEAL);
    if (nextPick()) return; closeModal(); afterReward(); render(); TUT.on('rewardDone'); return; }
  if (b.dataset.note) { openNote(b.dataset.note); return; }
  if (b.dataset.pick) { gainCard(b.dataset.pick); if (S.modal && S.modal.grant) { endWinter(); return; }
    if (nextPick()) return;
    closeModal(); afterReward(); render(); TUT.on('rewardDone'); return; }
  if (b.dataset.boss) { chooseBoss(b.dataset.boss === '1'); closeModal(); render(); return; }
  if (b.dataset.ally !== undefined) {
    addAlly(b.dataset.ally, S.modal.opts);
    if (!b.dataset.ally) { openModal({ kind: 'card', opts: rareChoices(), instead: 1 }); return; }
    if (nextPick()) return; closeModal(); afterReward(); render(); return;
  }
  if (b.dataset.rm) { S.deck = S.deck.filter(c => c.id != +b.dataset.rm); endWinter(); return; }
  if (b.dataset.up) { const c = S.deck.find(c => c.id == +b.dataset.up); if (c) c.up = 1; endWinter(); return; }
  if (b.dataset.win) {
    const v = b.dataset.win;
    if (v === 'rest') { S.hp = Math.min(S.maxHp, S.hp + WIN_REST); endWinter(); }
    else if (v === 'back') openModal({ kind: 'winter' });
    else if (v === 'train') openModal({ kind: 'train' });
    else if (v === 'remove') openModal({ kind: 'remove' });
    else if (v === 'council') { S.council = (S.council || 0) + 1; endWinter(); }
    else if (v === 'fuel') { S.grid.filter(t => isForest(t) && t.type !== 'grass' && !t.rxd && nearTown(t, 3)).sort((a, b) => b.fuel - a.fuel).slice(0, 3).forEach(underburn); bump(); RENDER.invalidate(); endWinter(); }
    else if (v === 'grant') { const o = shuffle(UNCOMMON.concat(RARE, RARE)).filter((k, i, a) => a.indexOf(k) === i).slice(0, 3); S.grantPick = 1; openModal({ kind: 'card', opts: o, grant: 1 }); }
  }
});
$('modal').addEventListener('change', e => {
  if (e.target.id === 'saveInput') { const f = e.target.files[0]; if (f) loadFile(f); return; }
  if (e.target.id === 'langSel') { try { sessionStorage.setItem('bfh-resume', JSON.stringify({ S, uid, inMenu })); } catch (err) { } inMenu = true; setLang(e.target.value); return; }
  if (e.target.id === 'setExplain' || e.target.id === 'explainToggle') { prefs.explain = e.target.checked; store.set('prefs', prefs); }
  if (e.target.id === 'setYears') { prefs.years = e.target.checked; store.set('prefs', prefs); }
  if (e.target.id === 'setSteps') { prefs.steps = e.target.checked; store.set('prefs', prefs); }
  if (e.target.id === 'setSpots') { prefs.spots = e.target.value; store.set('prefs', prefs); }
  if (e.target.id === 'setAnim') setAnim(e.target.value);
  if (e.target.id === 'setSides') { prefs.sides = e.target.checked; RENDER.settings.sides = prefs.sides; store.set('prefs', prefs); }
  if (e.target.id === 'setCamera') { prefs.camera = e.target.checked; RENDER.settings.camera = prefs.camera; store.set('prefs', prefs); }
  if (e.target.id === 'setOverlay') { prefs.overlay = e.target.checked; applyLayout(); RENDER.invalidate(); store.set('prefs', prefs); }
  if (e.target.id === 'setSound') { prefs.sound = e.target.checked; if (window.SFX) { SFX.enabled = prefs.sound; SFX.play('chime'); } store.set('prefs', prefs); }
  if (e.target.id === 'setMusic') { prefs.music = e.target.checked; if (window.SFX) SFX.music = prefs.music; store.set('prefs', prefs); }
  if (e.target.id === 'setMVol') { prefs.mvol = +e.target.value; if (window.SFX) SFX.musicVolume = prefs.mvol; store.set('prefs', prefs); }
  if (e.target.id === 'setVol') { prefs.vol = +e.target.value; if (window.SFX) { SFX.volume = prefs.vol; SFX.play('click'); } store.set('prefs', prefs); }
});
const WIN_REST = 20;
function nextPick() {   // is there another choice after this one?
  const m = S.modal; if (!m || m.first || m.grant || m.hard) return false;
  if (S.hardWon) { S.hardWon = 0; openModal({ kind: 'card', opts: rareChoices(), hard: 1 }); return true; }
  if (m.bonus || m.afterAlly || m.instead) return false;
  if (m.kind === 'ally') { if (S.year !== 1) return false; openModal({ kind: 'card', opts: cardChoices(), afterAlly: 1 }); return true; }   // the first expert comes while the deck is still small
  if (!bonusDue()) return false;
  openModal({ kind: 'card', opts: cardChoices(), bonus: 1 }); return true;
}
function endWinter() { S.winter = 0; if (zoomBack) { RENDER.user.z = zoomBack; zoomBack = 0; } closeModal(); nextYear(); RENDER.invalidate(); render(); if (yearsNext) { const f = yearsNext; yearsNext = null; if (prefs.years === false || prefs.anim === 'skip') f(); else { YEARS.start(() => { RENDER.invalidate(); updateInsets(); f(); render(); }); updateInsets(); } } }
function startPractice() {
  clearUndo();
  noteQueue = []; pendingModal = null;
  inMenu = false; newRun({ practice: true, noStart: true });
  noteQueue = []; S.modal = null; S.silentNotes = 1; $('overlay').classList.remove('on');
  RENDER.invalidate();
  TUT.start();
}

// ---------- input ----------
// ---------- drag a card onto the map to play it ----------
let cardDrag = null, dragEnded = 0;
$('hand').addEventListener('pointerdown', e => {
  if (e.button !== 0 || e.target.closest('a')) return;
  const c = e.target.closest('.card'); if (!c) return;
  cardDrag = { id: +c.dataset.id, x0: e.clientX, y0: e.clientY, on: false, ghost: null, src: c, pid: e.pointerId, lift: e.pointerType === 'mouse' ? 0 : 56 };   // lift: a finger hides the tile under it, so aim a little above
});
addEventListener('pointermove', e => {
  const d = cardDrag; if (!d || e.pointerId !== d.pid) return;
  if (!d.on) {
    if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 8) return;
    if (!S || S.modal || S.over || RENDER.busy()) { cardDrag = null; return; }
    if (d.lift) try { $('hand').setPointerCapture(e.pointerId); } catch (err) { }   // the hand is redrawn below: keep the finger's events coming
    if (!ui.card || ui.card.id !== d.id) selectCard(d.id);
    if (!ui.card || ui.card.id !== d.id) { cardDrag = null; return; }
    if (ui.pending !== 'self') ui.pending = null;
    d.on = true;
    const g = d.src.cloneNode(true); g.classList.add('ghost'); g.classList.remove('sel');
    g.querySelectorAll('canvas[data-g]').forEach(cv => CARDART.draw(cv, cv.dataset.g));
    document.body.appendChild(g); d.ghost = g; document.body.classList.add('dragging');
  }
  d.ghost.style.left = e.clientX + 'px'; d.ghost.style.top = e.clientY + 'px';
  const ty = e.clientY - d.lift, over = document.elementFromPoint(e.clientX, ty) === view;
  d.ghost.classList.toggle('over', over);
  if (over) { const r = view.getBoundingClientRect(), t = RENDER.tileAtScreen(e.clientX - r.left, ty - r.top); if (t !== ui.hover) { ui.hover = t; if (t) inspect(t); hoverCost(t); } }
});
addEventListener('pointerup', e => {
  const d = cardDrag; if (!d || e.pointerId !== d.pid) return; cardDrag = null; if (!d.on) return;
  d.ghost.remove(); document.body.classList.remove('dragging'); dragEnded = performance.now();
  if (!ui.card || ui.card.id !== d.id) return;
  const ty = e.clientY - d.lift;
  if (document.elementFromPoint(e.clientX, ty) !== view) { cancel(); return; }
  if (ui.pending === 'self') { const r = view.getBoundingClientRect(), t = RENDER.tileAtScreen(e.clientX - r.left, ty - r.top); if (t) clickTile(t); else confirmPlay(); return; }
  const r = view.getBoundingClientRect(), t = nearTile(ui.card.k, RENDER.tileAtScreen(e.clientX - r.left, ty - r.top), RENDER.toWorld(e.clientX - r.left, ty - r.top));
  if (!t || !validTarget(ui.card.k, t)) { toast(t ? T('Not a valid target for {c}', { c: CARDS[ui.card.k].name }) : T('Drop the card on a tile')); cancel(); return; }
  ui.pending = t; TUT.on('pending');
  ui.hover = null;
  if (d.lift || ui.card.k === 'brk') { render(); return; }   // touch: a finger is less exact, so always confirm. Fuel breaks: keep the confirm bar so the break can be rotated
  confirmPlay();
});
addEventListener('pointercancel', () => { if (cardDrag && cardDrag.ghost) { cardDrag.ghost.remove(); document.body.classList.remove('dragging'); } cardDrag = null; });
$('hand').addEventListener('click', e => { if (performance.now() - dragEnded < 300) return; if (e.target.closest('a')) return; const c = e.target.closest('.card'); if (c) { selectCard(+c.dataset.id); } });
$('hand').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const c = e.target.closest('.card'); if (c) { e.preventDefault(); selectCard(+c.dataset.id); } } });
$('hand').addEventListener('contextmenu', e => {   // right-click a card: the field note behind it
  const c = e.target.closest('.card'); if (!c) return; e.preventDefault(); if (!S || S.modal || S.over || RENDER.busy() || TUT.active) return;
  const d = CARDS[c.dataset.k]; if (d.note) openNote(d.note); else toast((d.fact || d.text).replace(/ ?\[\d+\]/g, ''));
});
$('endBtn').addEventListener('click', doEndTurn);
function togglePolicy() { if (!S || S.modal || S.over || S.winter || S.practice || has('ialead')) return; S.policy = S.policy === 'all' ? 'zone' : 'all'; bump(); render(); toast(T(S.policy === 'all' ? 'Crews now go after every fire.' : 'Crews now protect the communities. Remote fires are monitored.')); }
$('policyBtn').addEventListener('click', togglePolicy); $('ordBtn').addEventListener('click', togglePolicy);
$('view').addEventListener('contextmenu', e => {   // right-click a tile: detailed explanation
  e.preventDefault(); if (touches.size || performance.now() - heldAt < 800) return;   // a long press is handled by the touch code
  if (!S || S.modal || S.over) return;
  if (ui.card) { cancel(); return; }
  const r = $('view').getBoundingClientRect(), t = RENDER.tileAtScreen(e.clientX - r.left, e.clientY - r.top);
  if (t) openModal({ kind: 'tile', x: t.x, y: t.y });
});
$('okBtn').addEventListener('click', confirmPlay); $('undoBtn').addEventListener('click', undoPlay); $('swapBtn').addEventListener('click', doSwap); $('swapBtn2').addEventListener('click', doSwap);
$('cancelBtn').addEventListener('click', cancel);
$('rotBtn').addEventListener('click', () => { S.orient = (S.orient + 1) % 3; render(); });
$('codexBtn').addEventListener('click', () => { if (S && !S.modal) openModal({ kind: 'codex' }); });
$('setBtn').addEventListener('click', () => { if (S && (!S.modal || S.modal.kind === 'intro')) openModal({ kind: 'settings', back: S.modal }); });
$('notes').addEventListener('click', e => { const b = e.target.closest('[data-note]'); if (b && !S.modal) openNote(b.dataset.note); });
$('insp').addEventListener('click', e => { const b = e.target.closest('[data-note]'); if (b && !S.modal) openNote(b.dataset.note); });
$('hud').addEventListener('click', e => { if (!PH && e.target.closest('.goalc') && S && !S.modal) { setTab('goalBox'); return; } const c = e.target.closest('[data-how]'); if (c && c.dataset.how !== '' && S && !S.modal) openModal({ kind: 'howto', hl: +c.dataset.how }); });
for (const id of ['piles', 'sheetPiles']) $(id).addEventListener('click', e => { if (e.target.closest('[data-deck]') && S && !S.modal && !S.winter && !RENDER.busy()) openModal({ kind: 'deck' }); });
$('howBtn').addEventListener('click', () => { if (S && !S.modal) openModal({ kind: 'howto' }); });
function toggleFuel() { RENDER.settings.fuel = !RENDER.settings.fuel; $('fuelBtn').classList.toggle('on', RENDER.settings.fuel); }
$('fuelBtn').addEventListener('click', toggleFuel);
function togglePanels() { document.body.classList.toggle('hidepanels'); updateInsets(); }
$('sideTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b && S && !S.modal) setTab(b.dataset.tab); });
$('weather').addEventListener('click', e => { if (e.target.closest('[data-more]')) { prefs.more = !prefs.more; store.set('prefs', prefs); render(); } });
$('infoBtn').addEventListener('click', () => toggleSheet());
$('sheetClose').addEventListener('click', () => toggleSheet(false));
function toggleSheet(on) { if (S && S.modal) return; hideTip(); document.body.classList.toggle('sheet', on); }
$('hud').addEventListener('click', e => { if (!PH && e.target.closest('.goalc') && S && !S.modal) { setTab('goalBox'); return; } const b = e.target.closest('[data-sheet]'); if (!b) return; if (PH) toggleSheet(); else $('goalBox').scrollIntoView({ block: 'nearest' }); });
$('tipClose').addEventListener('click', hideTip);
$('tipMore').addEventListener('click', () => tileDetails(ui.hover));
$('tipText').addEventListener('click', e => { const b = e.target.closest('[data-note]'); if (b && !S.modal) openNote(b.dataset.note); });
$('zin').addEventListener('click', () => RENDER.zoomBy(1.4));
$('zout').addEventListener('click', () => RENDER.zoomBy(1 / 1.4));
const view = $('view');
let drag = null, pinch = null, holdT = 0, heldAt = -1e9;
const touches = new Map();   // fingers on the map: one drags, two pinch to zoom, one held still opens the tile's details
const twoFingers = () => { const [a, b] = [...touches.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) }; };
view.addEventListener('pointerdown', e => {
  document.body.classList.remove('sheet');
  drag = { x: e.clientX, y: e.clientY, moved: 0 }; try { view.setPointerCapture(e.pointerId); } catch (err) { }
  if (e.pointerType === 'mouse') return;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); clearTimeout(holdT);
  if (touches.size === 2) { pinch = twoFingers(); drag.moved = 1; return; }
  const x = e.clientX, y = e.clientY;
  holdT = setTimeout(() => {
    if (!drag || drag.moved || touches.size !== 1 || !S || S.modal || S.over || ui.card || RENDER.busy()) return;
    const r = view.getBoundingClientRect(); heldAt = performance.now(); drag.moved = 1; tileDetails(RENDER.tileAtScreen(x - r.left, y - r.top));
  }, 500);
});
const liftFinger = e => { clearTimeout(holdT); touches.delete(e.pointerId); if (touches.size < 2) pinch = null; if (touches.size === 1) { const [p] = touches.values(); drag = { x: p.x, y: p.y, moved: 1 }; } };
view.addEventListener('pointercancel', e => { liftFinger(e); if (!touches.size) drag = null; });
view.addEventListener('pointermove', e => {
  const f = touches.get(e.pointerId);
  if (f) {
    f.x = e.clientX; f.y = e.clientY;
    if (pinch && touches.size === 2) {
      const n = twoFingers(), r = view.getBoundingClientRect(), k = 1 / RENDER.scale, [wx, wy] = RENDER.toWorld(n.x - r.left, n.y - r.top);
      RENDER.pan((n.x - pinch.x) * k, (n.y - pinch.y) * k); RENDER.zoomBy(n.d / pinch.d, wx, wy, true); pinch = n; return;
    }
    if (touches.size > 2) return;
    if (drag && !drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return;   // fingers wobble: a small move is still a tap
    if (drag && !drag.moved) { drag.moved = 1; drag.x = e.clientX; drag.y = e.clientY; clearTimeout(holdT); return; }
  }
  if (drag && (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 4 || drag.moved)) {
    const r = view.getBoundingClientRect(), k = f ? 1 / RENDER.scale : WORLD_W / r.width / RENDER.user.z;
    RENDER.pan((e.clientX - drag.x) * k, (e.clientY - drag.y) * k); drag.x = e.clientX; drag.y = e.clientY; drag.moved = 1; return;
  }
  const r = view.getBoundingClientRect(); if (!RENDER.toWorld) return;
  const t = RENDER.tileAtScreen(e.clientX - r.left, e.clientY - r.top);
  if (t !== ui.hover) { ui.hover = t; inspect(t); if (!ui.pending) hoverCost(t); }
  view.style.cursor = !ui.card && !RENDER.busy() && RENDER.who(...RENDER.toWorld(e.clientX - r.left, e.clientY - r.top)) ? 'help' : '';
});
view.addEventListener('pointerup', e => {
  const moved = drag && drag.moved; drag = null; liftFinger(e); if (moved) return;
  if (RENDER.busy()) { RENDER.skip(); return; }
  if (YEARS.active) { YEARS.stop(); return; }
  if (!S || S.modal || FILM.active) return;
  const r = view.getBoundingClientRect(), t = RENDER.tileAtScreen(e.clientX - r.left, e.clientY - r.top);
  if (t) inspect(t);
  if (!ui.card) { const [wxp, wyp] = RENDER.toWorld(e.clientX - r.left, e.clientY - r.top); if (RENDER.poke(t, wxp, wyp)) { hideTip(); return; } if (t) showTip(t); else hideTip(); }
  if (t) clickTile(t, RENDER.toWorld(e.clientX - r.left, e.clientY - r.top));
});
view.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { ui.hover = null; tileLine(null); } });
const PANK = { w: 'u', arrowup: 'u', s: 'd', arrowdown: 'd', a: 'l', arrowleft: 'l', d: 'r', arrowright: 'r' };
addEventListener('keyup', e => { const k = PANK[e.key.toLowerCase()]; if (k) RENDER.keys.delete(k); });
addEventListener('blur', () => RENDER.keys.clear());
view.addEventListener('wheel', e => { e.preventDefault(); const r = view.getBoundingClientRect(); const [x, y] = RENDER.toWorld(e.clientX - r.left, e.clientY - r.top); RENDER.zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15, x, y); }, { passive: false });
addEventListener('keydown', e => {
  if (!S) return;
  if (YEARS.active) { if ([' ', 'Escape', 'Enter'].includes(e.key)) { e.preventDefault(); YEARS.stop(); } return; }
  if (FILM.active) { if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); FILM.toggle(); } if (e.key === 'Escape') FILM.stop(); return; }
  if (e.key === ' ' && RENDER.busy()) { e.preventDefault(); RENDER.skip(); return; }
  if ((e.key === 'f' || e.key === 'F') && RENDER.animOpen) { setAnim(prefs.anim === 'fast' ? 'play' : 'fast'); return; }
  if (S.modal) { if (e.key === 'Escape' && S.modal.kind === 'intro') menuTab(null); if (e.key === 'Escape' && ['note', 'tile', 'codex', 'settings', 'howto', 'deck'].includes(S.modal.kind)) closeModal(); if (e.key === 'Enter' && S.modal.kind === 'note') { if (S.modal.list && (S.modal.i || 0) < S.modal.list.length - 1) { S.modal.i++; renderModal(); } else closeModal(); } return; }
  if (e.target.closest && e.target.closest('input,textarea')) return;
  if (e.key.toLowerCase() === 'u' || e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); undoPlay(); return; }
  const pk = PANK[e.key.toLowerCase()]; if (pk) { e.preventDefault(); RENDER.keys.add(pk); return; }
  if (e.key === 'e' || e.key === 'E') { doEndTurn(); return; }
  if (e.key === 'Escape') { cancel(); return; }
  if (e.key === 'Enter') { if (ui.pending) { e.preventDefault(); confirmPlay(); } return; }
  if (e.key === 'r' || e.key === 'R') { S.orient = (S.orient + 1) % 3; render(); return; }
  if ((e.key === 'h' || e.key === 'H') && document.body.classList.contains('ov')) { togglePanels(); return; }
  if (e.key === 'c' || e.key === 'C') { togglePolicy(); return; }
  if (e.key === 'x' || e.key === 'X') { doSwap(); return; }
  if (e.key === 'v' || e.key === 'V') { toggleFuel(); return; }
  const n = +e.key; if (n >= 1 && n <= 9 && S.hand[n - 1]) { selectCard(S.hand[n - 1].id); }
});

// ---------- tutorial: a guided practice year ----------
const TUT = (() => {
  let step = -1, active = false;
  const HIDE = ['wave', 'season', 'hp', 'energy', 'eco', 'clim', 'weather', 'inspector', 'allies'];
  let shown = new Set();
  const townTile = () => S.grid.find(t => t.type === 'town');
  const ensureInHand = (k, n = 1) => {
    for (let i = 0; i < n; i++) {
      if (S.hand.filter(c => c.k === k).length > i) continue;
      let c = S.draw.find(c => c.k === k) || S.discard.find(c => c.k === k) || (S.played || []).find(c => c.k === k);
      if (!c) c = { id: uid++, k };
      S.draw = S.draw.filter(x => x !== c); S.discard = S.discard.filter(x => x !== c); S.played = (S.played || []).filter(x => x !== c);
      if (S.hand.length >= 5) S.draw.push(S.hand.shift());
      S.hand.push(c);
    }
  };
  const STEPS = [
    { show: ['season'], focus: '#viewwrap', get text() { return T('<b>Welcome to the boreal forest!</b> This is your patch of northern Canada: spruce, pine, aspen, peatlands, lakes, and the cabins of small communities. Move around with <b>WASD</b> or the <b>arrow keys</b> (or drag), and scroll to zoom. The scale bar shows kilometres.') }, wait: 'next' },
    { show: ['hp'], focus: '[data-tut=hp]', get text() { return T('<b>Community health</b> shows how the people are doing. Fire reaching a cabin, or lots of smoke, lowers it.') }, wait: 'next' },
    { focus: '#viewwrap', get text() { return T('See the <b>person with a campfire</b> near a cabin? That is an <b>ignition marker</b>: when the turn ends, someone will be careless with fire right there. The <b>number</b> in the corner is the chance it catches in the fuel. Let\'s see what happens.') }, wait: 'next' },
    { focus: '#endBtn', get text() { return T('Press <b>End turn</b> (or the E key).') }, wait: 'turnStart' },
    { focus: '#hand', get text() { return T('A fire started! Pick the <b>Ground Crew</b> card from your hand (click it, or press its number key).') }, wait: 'select:crew', enter() { ensureInHand('crew', 2); const f = S.grid.find(t => t.fire > 0); if (PH && f) RENDER.lookAt(f.x, f.y, RENDER.user.z); } },
    { focus: '#viewwrap', get text() { return T('Ground crews never go onto the flames: they set up camp <b>next to</b> a fire. You can use every tile <b>inside the yellow line</b>. Click a tile right beside the burning one: the gold star shows a good spot. When the turn ends, the crew marches onto the fire and cuts it.') }, wait: 'pending' },
    { focus: '#confirm', get text() { return T('The coloured area shows exactly what the card will hit. Press <b>Confirm</b> or Enter. (Clicking the same tile again also confirms.)') }, wait: 'play:crew' },
    { show: ['energy'], focus: '[data-tut=energy]', get text() { return T('That cost <b>1 budget</b> (the yellow number on each card). You get a fresh budget <b>every turn</b>, and whatever you do not spend is lost. So waiting is never free: deal with ignition risks before they become fires.') }, wait: 'next' },
    { show: ['inspector'], focus: '[data-tut=inspector]', get text() { return PH ? T('Tap any tile: a line at the bottom tells you the forest type, its age and how much fuel it holds.') : T('Point at any tile: a line at the <b>bottom left</b> tells you the forest type, its age and how much fuel it holds. Right-click a tile to see everything about it.') }, wait: 'next', enter() { tileLine(S.grid.find(t => t.type === 'spruce')); } },
    { focus: '#viewwrap', get text() { return T('<b>Fuel load</b> is how much can burn on a tile: dead wood, needles, moss and small trees. Old, dense spruce and pine stands hold the most, young or recently burned forest the least. More fuel means fires start more easily, burn hotter and can become crown fires. Press <b>V</b> (or the ▦ button) to see the fuel load on the whole map; press V again to switch back.') }, wait: 'next' },
    { focus: '#hand', get text() { return T('Calm spring weather is perfect for a <b>Prescribed Burn</b>: a planned, controlled fire that removes fuel so future wildfires burn weaker. Select it.') }, wait: 'select:rx', enter() { S.weather.fwi = 1; ensureInHand('rx'); render(); } },
    { focus: '#viewwrap', get text() { return T('Hover an old, dense spruce or pine stand: the coloured area shows every tile that will burn. Click it, then confirm.') }, wait: 'play:rx' },
    { focus: '#endBtn', get text() { return T('Keep ending turns (E) until spring is over. After each season you pick a new card for your deck.') }, wait: 'rewardDone' },
    { show: ['weather'], focus: '[data-tut=weather]', get text() { return T('Summer is fire season. <b>Fire danger</b> is like a weather forecast for fire: hot, dry and windy days make fires start more easily and grow faster. The wind keeps one direction, so fires run that way.') }, wait: 'next', enter() { noteQueue.push('fwi'); } },
    { show: ['eco', 'wave'], focus: '[data-tut=eco]', get text() { return T('<b>Ecosystem health</b> rewards a healthy forest: a mix of young, middle-aged and old stands, so some fire is good. In a real run it is one of your three scores, together with community health and climate.') }, wait: 'next', enter() { S.silentNotes = 0; } },
    { focus: '#viewwrap', get text() { return T('Summer brings <b>lightning</b> (the bolt markers), usually far from towns. <b>Water Bombers</b> cost 1 less near a lake. See how the rest of summer goes!') }, wait: 'practiceDone' }
  ];
  function setStep(i) {
    step = i; const s = STEPS[i]; if (!s) { stop(); return; }
    (s.show || []).forEach(x => shown.add(x));
    if (s.enter) s.enter();
    $('coach').hidden = false; $('coach').classList.toggle('aside', shown.has('inspector'));   // once the side panels are in use, the box moves off them
    $('coachText').innerHTML = s.text;
    $('coachNext').hidden = s.wait !== 'next';
    if (PH) hideTip();
    apply(); updateInsets();
  }
  function apply() {
    document.querySelectorAll('.tut-focus').forEach(e => e.classList.remove('tut-focus'));
    if (active) $('coach').hidden = !!(S && S.modal);
    for (const k of HIDE) document.querySelectorAll(`[data-tut=${k}]`).forEach(e => e.classList.toggle('tut-hide', active && !shown.has(k)));
    if (!active) return;
    const s = STEPS[step]; if (s && s.focus) document.querySelectorAll(s.focus).forEach(e => e.classList.add('tut-focus'));
  }
  function on(type, data) {
    if (!active) return;
    const w = STEPS[step] && STEPS[step].wait;
    if (w === type || w === type + ':' + data) setStep(step + 1);
    if (type === 'practiceDone') { store.set('tutDone', true); stop(); }
  }
  function start() {
    active = true; shown = new Set(); step = -1;
    startSeason();
    // scripted opening: one campfire next to a community, guaranteed to light
    const town = townTile();
    const c = S.grid.filter(t => burnable(t) && t.type !== 'town' && cheb(t, town) === 1 && t.type !== 'peat');
    const t = c[0] || S.grid.find(burnable);
    S.markers = [{ x: t.x, y: t.y, kind: 'human' }]; S.forceIgnite = 1;
    S.weather.fwi = 1;
    RENDER.user.z = 1; phoneZoom();
    setStep(0); render();
  }
  function stop() { active = false; $('coach').hidden = true; apply(); updateInsets(); }
  $('coachNext').addEventListener('click', () => setStep(step + 1));
  $('coachSkip').addEventListener('click', () => { store.set('tutDone', true); stop(); S.silentNotes = 0; render(); });
  return { start, stop, on, apply, get active() { return active; } };
})();

// ---------- main loop ----------
let lastUI = 0;
function loop(now) {
  if (S) {
    RENDER.setUI(ui);
    FILM.tick(now); YEARS.tick(now); RENDER.frame(now); if (YEARS.active) { requestAnimationFrame(loop); return; }
    // show queued modals only once cinematics are done
    if ($('winterBar').hidden === winterOpen()) renderWinter();
    showCeleb(now);
    { const st = $('step'), off = !st.dataset.on || !$('celeb').hidden || !$('hint').hidden || !$('confirm').hidden || !!S.modal || RENDER.busy(); if (st.hidden !== off) st.hidden = off; }
    if (!RENDER.busy() && !S.modal) {
      if (pendingModal) { const m = pendingModal; pendingModal = null; openModal(m); }
      else if (S.winter) { }   // notes wait for spring, so nothing covers the winter map
      else if (noteQueue.length) { const k = noteQueue.shift(); openModal({ kind: 'note', k }); }
      else popNote();
    }
    if (diagId && S.modal && (S.modal.kind === 'note' || S.modal.kind === 'tile') && now - lastUI > 80) {
      lastUI = now; const cv = $('diag');
      if (cv) { const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; try { DIAGRAMS[diagId](x, now - diagT0); } catch (err) { } }
    }
  }
  requestAnimationFrame(loop);
}
function snapshot() { try { window.claude?.hot?.snapshot?.(() => JSON.parse(JSON.stringify({ S: YEARS.active ? YEARS.saved() : FILM.active ? { ...S, grid: FILM.real } : S, uid }))); } catch (e) { } }
function boot(data) {
  try { const r = sessionStorage.getItem('bfh-resume'); if (r) { sessionStorage.removeItem('bfh-resume'); const d = JSON.parse(r); if (d && d.S && d.S.grid) data = d; } } catch (e) { }
  if (data && data.S && data.S.grid) { S = data.S; inMenu = data.inMenu ?? !!(S.modal && S.modal.kind === 'intro'); uid = data.uid || 1e5; setMapSize(S.mapW || MAP_START[0], S.mapH || MAP_START[1]); upgradeSave(); if (S.filming) S.filming = 0; if (S.over && !S.modal) S.modal = { kind: 'over' }; if (S.modal) renderModal(); }
  else { newRun({ noStart: true }); noteQueue = []; S.modal = { kind: 'intro' }; renderModal(); }
  render(); phoneZoom(); requestAnimationFrame(loop);
}
// ---------- saved progress ----------
// The current run is written to this browser (localStorage 'bfs-save') shortly after every change and when the page is
// hidden, so a closed tab or a phone that drops the page loses nothing. Practice years are not saved.
function saveSoon() { clearTimeout(saveT); if (S && !S.practice && !inMenu) saveT = setTimeout(saveNow, 400); }
function saveNow() {
  clearTimeout(saveT); if (!S || S.practice || inMenu) return;
  if (S.over) { store.set('save', null); return; }
  store.set('save', { v: SAVE_V, S: YEARS.active ? YEARS.saved() : S, uid, pend: pendingModal, nq: noteQueue });
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });
addEventListener('pagehide', saveNow);
function goodSave(d) {
  try { return d && d.v === SAVE_V && Array.isArray(d.S.grid) && d.S.grid.length === d.S.mapW * d.S.mapH && d.S.grid.every(t => FT[t.type]) && ['deck', 'draw', 'hand', 'discard'].every(p => d.S[p].every(c => CARDS[c.k])) && d.S.allies.every(a => ALLIES[a]) && Array.isArray(d.S.film) && DIFFS[d.S.diff] ? d : null; } catch (e) { return null; }
}
function savedRun() { return goodSave(store.get('save', null)); }
function upgradeSave() {   // a run saved before strategies, goals and codes existed
  for (const [k, v] of Object.entries({ tr: {}, stars: 0, goals: [], goal: null, lvl: 0 })) if (S[k] === undefined) S[k] = v;
  if (S.code === undefined) S.code = null;
}
function continueRun() {
  const d = savedRun(); if (!d) return;
  TUT.stop(); clearUndo(); S = d.S; uid = d.uid; setMapSize(S.mapW, S.mapH);
  pendingModal = d.pend || null; noteQueue = (d.nq || []).filter(k => NOTES[k]); ui.card = ui.pending = ui.hover = null;
  upgradeSave(); if (S.modal && !['card', 'ally', 'winter', 'remove', 'train', 'bosspick', 'goal'].includes(S.modal.kind)) S.modal = null;   // reopen choices, not things you were reading
  inMenu = false; S.ver = (S.ver || 0) + 1e4; RENDER.invalidate(); $('overlay').classList.remove('on'); if (S.modal) renderModal(); phoneZoom(); render();
}
// ---- the start menu: a slim row of buttons under the painting. The details open above it, one panel at a time ----
function startMenu(md) {
  const sv = savedRun(), lang = langPicker(), lv = curLvl(), open = store.get('lvlOpen', 0), code = store.get('classCode', 0) || newCode(); store.set('classCode', code);
  const tab = (k, cls, ic, name, sub) => `<button class="${cls}" data-tab="${k}" aria-expanded="${md.tab === k}">${ICON(ic)}<span><b>${T(name)}</b><small>${T(sub)}</small></span></button>`;
  const sheet = (k, html) => `<section class="sheet" data-sheet="${k}"${md.tab === k ? '' : ' hidden'}>${html}</section>`;
  const warn = sv ? `<p class="mute">${T('A new run replaces the one you saved.')}</p>` : '';
  const size = ([k, d]) => { const n = best[k + (lv ? ':' + lv : '')]; return `<button data-act="run" data-diff="${k}"><b>${T(d.name)}</b><span>${T('{w}×{h} km, {n} communities', { w: d.size[0], h: d.size[1], n: d.towns })}</span>${n ? `<span>${T('Best: {n}', { n })}</span>` : ''}</button>`; };
  return `<div class="hero">${lang ? `<div class="langpick">${lang}</div>` : ''}<h2>Boreal <em>Fire</em> Seasons</h2><p>${T('Which fires do you fight, and which do you monitor?')}</p></div>
    <div class="dock">
      ${sheet('class', `<h3>${T('Classroom')}</h3><p>${T('5 rounds on a small map, from {a} to {b}, with a question to discuss after each round. Everyone who types the same code gets the same land and weather.', { a: START_YEAR, b: START_YEAR + CLASS_ROUNDS * 10 })}</p>
        <div class="codes"><label><span>${T('Class code')}</span><input id="classCode" maxlength="9" value="C${code}" autocapitalize="characters" autocomplete="off" aria-label="${T('Class code')}"></label><button class="primary" data-act="class">${T('Start')}</button></div>${warn}`)}
      ${sheet('century', `<h3>${T('New century')}</h3><p>${T('10 rounds of 10 years, from {a} to {b}. How big is your region?', { a: START_YEAR, b: yearOf(ROUNDS + 1) })}</p>
        <div class="diffs three">${Object.entries(DIFFS).map(size).join('')}</div>${levelPicker(open, lv)}${warn}${open ? moreWays(store.get('daily', null)) : ''}`)}
      ${sheet('progress', `<h3>${T('Your progress')}</h3>${progressBox()}`)}
      <nav class="bar4">
        ${tab('class', 'primary', 'crew', 'Classroom', '5 rounds to play and discuss')}
        ${sv ? `<button data-act="continue">${ICON('camp')}<span><b>${T('Continue')}</b><small>${T('Decade {n} of {m}', { n: sv.S.year, m: sv.S.rounds || 10 })}</small></span></button>` : ''}
        ${tab('century', '', 'flame', 'New century', 'The full game')}
        <button data-act="practice">${ICON('book')}<span><b>${T('Practice')}</b><small>${T('Learn the basics')}</small></span></button>
      </nav>
      <div class="foot"><a href="wiki.html" target="_blank" rel="noopener">${T('Field notes wiki')}</a><a href="cards.html" target="_blank" rel="noopener">${T('All cards')}</a><button class="linkbtn" data-tab="progress" aria-expanded="${md.tab === 'progress'}">${T('Your progress')}</button></div>
    </div>`;
}
function menuTab(k) {   // open a panel of the start menu, or close it when it is open already
  const md = S.modal, el = $('modal'); md.tab = k === md.tab ? null : k;
  el.querySelectorAll('.sheet').forEach(p => { p.hidden = p.dataset.sheet !== md.tab; });
  el.querySelectorAll('[data-tab]').forEach(p => p.setAttribute('aria-expanded', p.dataset.tab === md.tab));
}
function toMenu() { saveNow(); clearUndo(); TUT.stop(); inMenu = true; pendingModal = null; noteQueue = []; ui.card = ui.pending = null; newRun({ noStart: true }); S.modal = { kind: 'intro' }; RENDER.invalidate(); renderModal(); render(); }
// one file per player: the run plus everything that outlasts it
const KEEP = ['best', 'seen', 'tutDone', 'howtoSeen', 'lvlOpen', 'daily'];
function saveFile() {
  saveNow(); const d = { game: 'boreal-fire-hexagons', v: SAVE_V, save: store.get('save', null) }; for (const k of KEEP) d[k] = store.get(k, null);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' })); a.download = 'boreal-fire-hexagons-save.json';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
async function loadFile(f) {
  let d = null;
  try { d = JSON.parse(await f.text(), (k, v) => typeof v === 'string' ? v.replace(/[<>"`]/g, '') : v); } catch (e) { }   // a file can come from anyone: no markup gets in
  if (!d || d.game !== 'boreal-fire-hexagons') { toast(T('This is not a saved game from this version.')); return; }
  inMenu = true;   // from here on the loaded progress counts, not the run on screen
  store.set('best', Object.fromEntries(Object.keys(DIFFS).flatMap(k => [k, ...LEVELS.map((_, i) => k + ':' + (i + 1))]).concat('class').filter(k => d.best && +d.best[k] > 0).map(k => [k, Math.min(1000, Math.floor(+d.best[k]))])));
  store.set('lvlOpen', Math.max(0, Math.min(LEVELS.length, Math.floor(+d.lvlOpen || 0)))); store.set('daily', d.daily && +d.daily.code ? { code: +d.daily.code, score: +d.daily.score || 0 } : {});
  store.set('seen', Object.fromEntries(Object.keys(d.seen || {}).filter(k => NOTES[k]).map(k => [k, 1]))); store.set('tutDone', !!d.tutDone); store.set('howtoSeen', !!d.howtoSeen);
  store.set('save', goodSave(d.save)); best = store.get('best', {}); ever = store.get('seen', {});
  toMenu(); toast(T('Progress loaded.'));
}
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
document.querySelector('aside').addEventListener('click', e => { const b = e.target.closest('[data-strat],[data-goalpick]'); if (b && S && !S.modal && !S.over) openModal(b.dataset.strat ? { kind: 'strat', s: b.dataset.strat } : { kind: 'goal' }); });
window.__bfs = { FILM, YEARS, undoPlay, undo, togglePolicy, doubleCheck: () => pendingModal, get S() { return S; }, ui, openNote, selectCard, clickTile, confirmPlay, doEndTurn, TUT, RENDER, render, openModal, closeModal };
}
