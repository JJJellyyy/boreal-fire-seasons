// ---------- Boreal Fire Seasons: interface, input, modals, explainers, tutorial ----------
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem('bfs-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('bfs-' + k, JSON.stringify(v)); } catch (e) { } } };
const prefs = Object.assign({ explain: true, camera: true, sound: true, music: true, vol: .7, mvol: .35, overlay: true }, store.get('prefs', {}));
RENDER.settings.camera = prefs.camera;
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
let best = store.get('best', 0), ever = store.get('seen', {});   // ever: field notes found in any run
const ui = { card: null, hover: null, pending: null };
const SAVE_V = 1;
let saveT = 0, inMenu = true;   // inMenu: the start screen is showing, so there is no run to save
let noteQueue = [], pendingModal = null, toastT, diagT0 = 0, diagId = null;

// [n] in a text becomes a numbered, clickable superscript (journal style); refList lists the cited sources
function cite(text) { return esc(text).replace(/\[(\d+)\]/g, (m, n) => REFS[n] ? `<sup class="ref"><a href="${REFS[n].u}" target="_blank" rel="noopener" title="${esc(REFS[n].t)}">${n}</a></sup>` : m); }
function refList(...texts) {
  const ns = [...new Set(texts.join(' ').match(/\[(\d+)\]/g)?.map(m => +m.slice(1, -1)) || [])].filter(n => REFS[n]).sort((a, b) => a - b);
  return ns.length ? `<ol class="refs">${ns.map(n => `<li value="${n}"><a href="${REFS[n].u}" target="_blank" rel="noopener">${esc(REFS[n].t)}</a></li>`).join('')}</ol>` : '';
}
function unlocked() { return Math.max(0, Math.min(Object.keys(DIFFS).length - 1, store.get('unlocked', 0))); }   // highest difficulty index opened
function curDiff() { const ks = Object.keys(DIFFS), d = store.get('diff', 'easy'); return ks.indexOf(d) >= 0 && ks.indexOf(d) <= unlocked() ? d : ks[unlocked()]; }
function keepNote(k) { if (!ever[k]) { ever[k] = 1; store.set('seen', ever); } }
function openNote(k) { if (!S.seen[k]) { S.seen[k] = 1; S.notes.unshift(k); keepNote(k); } openModal({ kind: 'note', k, manual: 1 }); }
function progressBox() {
  return `<div class="progress"><h4>${T('Your progress')}</h4><p class="mute">${T('Your run, best score, unlocked levels and field notes are saved automatically in this browser. To play on another device, or to share a computer, save them to a file and load it there.')}</p>
    <span class="cbtns"><button data-act="saveFile">${T('Save to a file')}</button><button data-act="loadFile">${T('Load a file')}</button></span><input type="file" id="saveInput" accept=".json,application/json" hidden></div>`;
}
function langPicker() { return `<label class="toggle">🌐 ${T('Language')} <select id="langSel">${Object.entries(LANGS).filter(([k]) => k === 'en' || I18N[k]).map(([k, n]) => `<option value="${k}" ${k === LANG ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`; }
function toast(s) { const e = $('toast'); e.textContent = s; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2200); }

// ---------- game hooks ----------
GAME.hooks.push((type, data) => {
  if (type === 'note') keepNote(data);
  if (type === 'note') {
    // at most one automatic explainer per turn, so players are not buried in pop-ups; the rest wait in the notes list
    // one explainer per turn at most: everything that happens between two presses of End turn shares one key
    const key = 'e' + (S.endN || 0);
    if (!prefs.explain || S.silentNotes) return;
    // a card's first use and safety notes open at once; other notes wait their turn, simplest first
    if (S.modal && S.modal.kind === 'note' && S.modal.list) { if (!S.modal.list.includes(data)) { S.modal.list.push(data); S.noteShownN = (S.noteShownN || 0) + 1; renderModal(); } return; }   // joins the open pop-up as another page
    if ((S.noteForce || NOTE_NOW.includes(data)) && !noteQueue.length && !(S.modal && S.modal.kind === 'note')) { S.explainKey = key; noteQueue.push(data); S.notePend = (S.notePend || []).filter(k => k !== data); }
    else S.notePend = (S.notePend || []).concat(data);   // shown in the next explainer pop-up, as an extra page
  }
  if (type === 'unlock') {
    const ks = Object.keys(DIFFS), i = ks.indexOf(data), have = store.get('unlocked', 0);
    if (i + 1 > have) { store.set('unlocked', i + 1); const nx = ks[i + 1]; toast(nx ? T('Wave {w} reached: {d} is now unlocked!', { w: UNLOCK_WAVE, d: T(DIFFS[nx].name) }) : T('Wave {w} reached on the hardest level. Well done!', { w: UNLOCK_WAVE })); log(nx ? T('Wave {w} reached: {d} is now unlocked!', { w: UNLOCK_WAVE, d: T(DIFFS[nx].name) }) : T('Wave {w} reached on the hardest level. Well done!', { w: UNLOCK_WAVE })); }
  }
  if (type === 'turnEnd') RENDER.play(S.events);
  if (type === 'season' && data === 'spring' && S.year > 1) S.events.unshift({ type: 'thaw', spots: S.events.filter(e => e.type === 'zombie').map(e => [e.x, e.y]) });   // the snow melts before anything else happens
  if (type === 'season' && S.events.length) RENDER.play(S.events.slice());
  if (type === 'ecoHit') { RENDER.play([{ type: 'hurt', d: data, label: T('forest too damaged') }]); toast(T('Ecosystem health below {m}: -{n} HP', { m: ECO_MIN, n: data })); }
  if (type === 'played') RENDER.play([data, ...(data.then || [])]);   // a night shift is followed by what the crews did
  if (type === 'reward') pendingModal = data === 'first' ? { kind: 'card', opts: firstChoices(), first: 1 } : data === 'ally' ? { kind: 'ally', opts: allyChoices() } : { kind: 'card', opts: cardChoices() };
  if (type === 'winter') { S.winter = 1; winterView(); RENDER.play([{ type: 'freeze', fires: data || [] }]); }   // the winter map stays open until the player asks for the review
  if (type === 'over') { const sc = S.wave - 1; if (!S.practice && sc > best) { best = sc; store.set('best', best); } pendingModal = { kind: 'over' }; }
  if (type === 'practiceDone') pendingModal = { kind: 'practiceDone' };
  if (type === 'bossPick') pendingModal = { kind: 'bosspick' };
  TUT.on(type, data);
});

// ---------- winter map ----------
// Snow covers the map and the tiles where fires smoulder underneath are marked. S.winter without a modal is this view,
// so it needs no state of its own and a saved run comes back to it.
let zoomBack = 0;
function winterView() {   // computers show the whole map; phones keep their zoom and look at the first smouldering tile
  const u = RENDER.user, z = smoulders()[0];
  if (!PH) { zoomBack = u.z; u.z = 1; } else if (z) { u.x = z.x * TW + TW / 2; u.y = BOARD_Y + z.y * TH + TH / 2; }
}
function winterOpen() { return !!S && !!S.winter && !S.modal && !S.over && !pendingModal && !RENDER.busy(); }
function renderWinter() {
  const on = winterOpen(), box = $('winterBar'), n = S && S.winter ? smoulders().length : 0;
  box.hidden = !on; $('endBtn').classList.toggle('go', on);
  if (S && S.winter) $('endBtn').disabled = !on;
  if (on) box.innerHTML = `<span>${n ? T('<b>Fires smouldering under the snow: {n}.</b> Each glowing tile comes up as a zombie fire in spring.', { n }) + ` <button class="linkbtn" data-note="zombie">${esc(NOTES.zombie[0])}</button>` : T('No fire survived under the snow this year, so no zombie fires will come up in spring.')}</span>`;
}
$('winterBar').addEventListener('click', e => { if (e.target.closest('[data-note]') && S && !S.modal) openNote('zombie'); });

// ---------- HUD and panels ----------
function render() {
  if (!S) return;
  document.body.classList.toggle('winter', !!S.winter); updateInsets();
  const eco = ecosystem(), s = season();
  const chip = (cls, tut, tip, html, how) => `<span class="chip ${cls}" data-tut="${tut}" data-how="${how ?? ''}" title="${esc(tip)} ${T('(click for more)')}">${html}</span>`;
  const ecoLow = eco.score < ECO_MIN;
  const w = S.weather;
  $('hud').innerHTML = [
    S.practice ? chip('', 'wave', T('This is a practice year. Nothing you do here counts.'), T('Practice year'), 0) : chip('', 'wave', T('Each season you survive is one wave. How many waves can you last?'), T('Wave') + ` <b>${S.wave}</b>`, 0),
    chip('', 'season', T('Year and season, and which turn of the season this is. End a turn and fires spread.'), `${S.practice ? '' : T('Year') + ' <b>' + S.year + '</b> · '}${S.winter ? T('Winter') : s.name}${S.winter || PH && s.turns === 1 ? '' : ` · ${T('turn')} <b>${Math.min(S.turn, s.turns)}/${s.turns}</b>`}`, 4),
    chip('hp', 'hp', T('HP: how safe the communities are. Fire in a town, heavy smoke, or a damaged ecosystem lowers it. At 0 the run ends.'), `${T('HP')} <b>${Math.max(0, S.hp)}/${S.maxHp}</b>`, 1),
    chip('', 'energy', T('Budget for playing cards: you get {n} fresh every turn and unspent budget is lost, so act on risks now.', { n: energyMax() }), `${T('Budget')} <b>${S.energy}</b>/${energyMax() + (has('manager') ? 1 : 0)}`, 2),
    S.evac ? chip('blk', 'energy', T('Evacuation plan: fire reaching a community costs no HP this turn.'), T('Evacuation plan'), 1) : '',
    chip(ecoLow ? 'warn' : '', 'eco', T('Ecosystem health: a balanced mix of young ({y}), middle-aged ({m}) and old ({o}) forest, with plenty left standing. Below {min} at the end of the year costs HP.', { y: eco.young, m: eco.mid, o: eco.old, min: ECO_MIN }), `${T('Ecosystem')} <b>${eco.score}</b>${ecoLow ? ' (min ' + ECO_MIN + ')' : ''}`, 3)
  ].join('') + (PH && w && !S.winter ? weatherChip(w, s) : '');
  if (w) {
    const nx = S.next;
    $('weather').innerHTML = `<h3>${T('Fire danger')}: <span style="color:${FWI_C[w.fwi]}">${FWI_N[w.fwi]}</span></h3>
      <div class="fwi">${FWI_C.map((c, i) => `<i style="background:${c}" class="${i === w.fwi ? 'on' : ''}"></i>`).join('')}</div>
      <div class="row"><span>${w.temp}°C · ${w.rh}% ${T('humidity')}</span><span>${T('Wind')} ${ARROW[w.windTo]} ${T(['calm', 'light', 'strong', 'gale'][w.ws])}</span></div>
      <div class="mute" title="${esc(T('Wind blows toward the {d} all season. Embers jump 2 km downwind from intense fires, up to 3 km from crown fires.', { d: DIRN[w.windTo] }))}">${T('Wind blows toward the {d} all season.', { d: DIRN[w.windTo] })}</div>
      ${has('forecaster') && nx ? `<div class="mute" style="margin-top:4px">${T('Tomorrow')}: <b style="color:${FWI_C[nx.fwi]}">${FWI_N[nx.fwi]}</b>, ${T('wind')} ${ARROW[nx.windTo]}</div>` : ''}`;
  }
  if (S.winter) $('weather').innerHTML = `<h3>${T('Winter')}</h3><div class="mute">${T('Snow puts out most fires. Forests age and fuel builds up, and burned land sprouts fireweed and aspen.')}</div>${smoulders().length ? `<div class="outlook"><ul><li><i class="lg lg-smoulder"></i><span>${T('Fires under the snow')}: <b>${smoulders().length}</b></span></li></ul></div>` : ''}`;
  if (w && s.plan) {
    const pv = S.preview && S.preview.w, nm = S.preview ? S.preview.m.length : 0;
    $('weather').innerHTML = `<h3>${T('Spring planning')}</h3><div class="mute">${T('No fires start while you plan. Use this calm, wet weather for prescribed burns, fuel breaks, lookouts and FireSmart work, and get crews and patrols in place.')}</div>${S.year === 1 && !S.practice ? `<div class="mute" style="margin-top:4px">${T('First summer: every turn you get a Water Bomber on loan, ready to use that same turn.')}</div>` : ''}
      ${pv ? `<div style="margin-top:6px">${T('<b>Forecast for the first fire-season turn:</b> danger {f}, wind toward the {d}.', { f: `<b style="color:${FWI_C[pv.fwi]}">${FWI_N[pv.fwi]}</b>`, d: `<b style="color:var(--ember)">${DIRN[pv.windTo]}</b> ${ARROW[pv.windTo]}` })} ${T('Ignition markers appear on the map when summer starts. Nothing can start a fire before you end that first summer turn.')}</div>` : ''}`;
  }
  if (w && !S.practice) {
    const sb = seasonsToBoss();
    $('weather').insertAdjacentHTML('beforeend', `<div class="mute" style="margin-top:6px">${S.boss ? '' : sb === 0 ? `<b style="color:#ff6b6b">${T('Boss this season: {b}', { b: bossName(nextBoss()) })}</b>` : sb === 1 ? `<b style="color:#ffb0a0">${T('Next season is a boss: {b}', { b: bossName(nextBoss()) })}</b>` : T('Next boss: {b} in {n} seasons.', { b: bossName(nextBoss()), n: sb })}</div>`);
  }
  if (w && !S.winter) {   // "when you end the turn": everything the map shows, as one short list
    const L = [], plan = s.plan;
    if (!plan) {
      const fc = spreadForecast().length, sp = spotForecast().length, cr = crownForecast().length, py = pyroOutlook().length;
      L.push(`<li><i class="lg lg-ign"></i><span>${T('New fires may start at {n} marker(s).', { n: S.markers.length })}</span></li>`);
      if (fc) L.push(`<li><i class="lg lg-spread"></i><span>${T('Fire will likely spread to {n} tile(s) (orange dashed outline).', { n: fc })}</span></li>`);
      if (sp) L.push(`<li><i class="lg lg-ember"></i><span>${T('Embers may jump to {n} tile(s) downwind (glowing arcs).', { n: sp })}</span></li>`);
      if (cr) L.push(`<li><i class="lg lg-crown"></i><span>${T('{n} fire(s) will flare into crown fire (red arrow).', { n: cr })}</span></li>`);
      if (py >= PYRO_AT && pyroReady(pyroOutlook())) L.push(`<li class="bad"><i class="lg lg-pyro"></i><span><b>${T('PyroCb warning: {n} touching crown fires with intense fire around them will build a thunderstorm (3 lightning strikes and wild wind).', { n: py })}</b></span></li>`);
      else if (py >= PYRO_AT) L.push(`<li><i class="lg lg-pyro"></i><span>${T('PyroCb watch: {n} crown fires touch. If 2 more intense fires burn right around them, they build their own thunderstorm.', { n: py })}</span></li>`);
    }
    const cp = crewPlan().length; if (cp) L.push(`<li><i class="lg lg-crew"></i><span>${T('{n} stationed crew(s) will march toward fire (yellow footsteps).', { n: cp })}</span></li>`);
    if (S.bossPlan) L.push(`<li class="bad"><i class="lg lg-boss"></i><span>${T('Next season: {b}. It strikes first on the red tiles with the skull.', { b: `<b>${esc(bossName(S.bossPlan.boss))}</b>` })}</span></li>`);
    if (L.length) $('weather').insertAdjacentHTML('beforeend', `<div class="outlook"><h4>${T(plan ? 'When spring ends' : 'When you end the turn')}</h4><ul>${L.join('')}</ul></div>`);
    if (S.grid.some(t => t.fire > 0)) $('weather').insertAdjacentHTML('beforeend', `<div class="firelv">${T('Fire levels on the map')}: ${[1, 2, 3].map(n => `<span class="fl fl${n}">${n}</span> ${T(FIRE_LV[n])}`).join(' · ')}<br><span class="mute">${T('Crown fires are cut 1 less by every card and crew.')}</span></div>`);
  }
  const bb = $('bossBox');
  if (S.boss) { bb.hidden = false; bb.innerHTML = `<h3>${T('Boss')}: ${bossName(S.boss)}</h3><div class="mute" style="color:#f0c0c0">${BOSSES[S.boss].text}${tierText()}</div><div class="mute">${T('Turns left to survive: {n}.', { n: s.turns - S.turn + 1 })}</div>`; }
  else bb.hidden = true;
  $('allies').innerHTML = S.allies.length ? S.allies.map(a => `<div class="ally" title="${esc(ALLIES[a].text)}"><canvas data-portrait="${a}"></canvas><div><b>${esc(ALLIES[a].name)}</b><div class="mute">${esc(ALLIES[a].role)}</div>${PH || TOUCH ? `<div class="allytext">${esc(ALLIES[a].text)}</div>` : ''}</div></div>`).join('') : `<span class="mute">${T('Experts join you every few years.')}</span>`;
  $('allies').querySelectorAll('canvas[data-portrait]').forEach(drawPortrait);
  const plans = Object.entries(S.pw || {}).filter(([, n]) => n > 0);
  $('plansBox').hidden = !plans.length;
  $('plans').innerHTML = plans.map(([k, n]) => `<div title="${esc(CARDS[k].text)}"><b style="color:${CARDS[k].c}">${esc(CARDS[k].name)}</b>${n > 1 ? ' ×' + n : ''}<div class="mute">${esc(CARDS[k].text.replace(/^[^:：]{1,20}[:：] ?/, ''))}</div></div>`).join('');
  $('notes').innerHTML = S.notes.length ? S.notes.slice(0, 5).map(k => `<button data-note="${k}">${esc(NOTES[k][0])}</button>`).join('') : `<p class="mute">${T('Notes appear as you discover how fire works. Click one to see its explainer again.')}</p>`;
  $('log').innerHTML = S.logs.slice(0, 10).map(l => `<div>${esc(l)}</div>`).join('');
  $('hand').innerHTML = S.hand.map(cardHTML).join(''); $('hand').style.setProperty('--n', Math.max(4, S.hand.length));
  $('hand').classList.toggle('many', S.hand.length > 4);
  { const h = $('hand'); h.classList.toggle('scrolls', PH && (h.scrollWidth > h.clientWidth + 4 || h.scrollHeight > h.clientHeight + 4)); }   // only a hand that does not fit scrolls; otherwise every swipe drags a card
  $('hand').querySelectorAll('canvas[data-g]').forEach(cv => CARDART.draw(cv, cv.dataset.g));
  $('sheetPiles').innerHTML = $('piles').innerHTML = `${T('Draw')} ${S.draw.length} · ${T('Discard')} ${S.discard.length}${S.played && S.played.length ? ` · ${T('Played')} ${S.played.length}` : ''} · ${T('Deck')} ${S.deck.length}`;
  $('endBtn').disabled = !!S.modal || S.over || S.await;
  $('endBtn').textContent = T(S.winter ? 'Winter review (E)' : s.plan ? 'Start fire season (E)' : 'End turn (E)'); $('endBtn').classList.toggle('long', $('endBtn').textContent.length > 20);
  renderConfirm(); renderWinter();
  TUT.apply(); if (PH) updateInsets();
  snapshot(); saveSoon();
}
// phones: fire danger, wind and the coming boss in one chip; it opens the info sheet
function weatherChip(w, s) {
  const pv = s.plan ? S.preview && S.preview.w : w, sb = S.practice ? 9 : seasonsToBoss();
  if (!pv) return '';
  return `<button class="chip wx" data-sheet="1" data-tut="weather"><b style="color:${FWI_C[pv.fwi]}">${FWI_N[pv.fwi]}</b> ${ARROW[pv.windTo]}${s.plan ? '' : ' ' + T(['calm', 'light', 'strong', 'gale'][w.ws])}${S.boss ? ` · <b style="color:#ff6b6b">${esc(bossName(S.boss))}</b>` : sb <= 1 ? ` · <b style="color:#ffb0a0">${esc(bossName(nextBoss()))}${sb ? ' →' : ''}</b>` : ''}</button>`;
}
function tierText() { const n = bossTier() - 1; return n ? ` <b style="color:#ff9a8a">${T('Round {r}: it is stronger now. Extra places it strikes: {n}.', { r: n + 1, n })}</b>` : ''; }
// live numbers for cards whose strength depends on the board or on this turn
function liveText(card) {
  if (card.k === 'coord') return T('Cuts now: {n}.', { n: coordN(card) });
  if (card.k === 'night') return T('Crews now: {n}.', { n: S.grid.filter(t => t.crew).length });
  if (card.k === 'workday') return T('HP now: +{n}.', { n: readyTowns().length * (card.up ? 5 : 3) });
  return '';
}
function worksText(k) {   // reward cards: which of your cards this one combines with
  const w = worksWith(k); if (!w.length) return '';
  return `<p class="works">⛓ ${T('Works with your {c}', { c: w.slice(0, 3).map(o => esc(CARDS[o].name)).join(', ') + (w.length > 3 ? ' +' + (w.length - 3) : '') })}</p>`;
}
function rewardCards(opts) { return `<div class="choices">${opts.map(k => `<div class="offer">${cardHTML({ id: 'r' + k, k }, 99).replace('class="card', 'data-pick="' + k + '" class="card')}${worksText(k)}</div>`).join('')}</div>`; }
const portraitImgs = {};
function drawPortrait(cv) {
  const look = ALLIES[cv.dataset.portrait].look;
  if (look.img) {
    let im = portraitImgs[look.img]; if (!im) { im = portraitImgs[look.img] = new Image(); im.src = look.img; }
    const paint = () => { cv.width = im.naturalWidth; cv.height = im.naturalHeight; cv.getContext('2d').drawImage(im, 0, 0); };
    if (im.complete && im.naturalWidth) paint(); else im.addEventListener('load', paint, { once: true });
    return;
  }
  const img = ART.portrait(look); cv.width = img.width; cv.height = img.height; cv.getContext('2d').drawImage(img, 0, 0);
}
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
  const more = COMBOS[card.k] || card.up || txt.replace(/<[^>]*>/g, '').length > (LANG === 'zh' ? 38 : 92);   // too long for the small card: hovering shows the full text
  return `<div class="card ${d.rare ? 'rare' : ''} ${more ? 'xtra' : ''} ${ui.card && ui.card.id === card.id ? 'sel' : ''} ${poor ? 'poor' : ''}" style="--c:${d.c}" data-id="${card.id}" data-k="${card.k}" tabindex="0" role="button" aria-label="${esc(d.name)}, ${T('cost')} ${cost}" title="${esc(fact.replace(/ ?\[\d+\]/g, ''))}">
    <div class="cost ${cost < d.cost ? 'down' : cost > d.cost ? 'up' : ''}">${cost !== d.cost && i < 99 ? `<s>${d.cost}</s>` : ''}${cost}</div>${i < 99 && canDiscount(card) && cost > 0 ? `<div class="disc" title="${esc(discWhy(card))}">−1 ${T(card.k === 'bomber' ? 'lake' : 'lookout')}</div>` : ''}<h4 class="${d.name.length > 15 || /[\u3400-\u9fff]/.test(d.name) && d.name.length > 6 ? 'long' : ''}">${esc(d.name)}${card.up ? '<span class="plus">+</span>' : ''}</h4><canvas data-g="${d.g}"></canvas>
    ${i < 9 ? `<div class="key" title="${T('Keyboard shortcut')}">${i + 1}</div>` : ''}<div class="ty">${d.rare ? '★ ' : ''}${T(d.cat)}${d.air ? ' · ' + T('Aircraft') : ''}${d.crew ? ' · ' + T('Crew') : ''}${d.plan ? ' · ' + T('1 year') : d.perm ? ' · ' + T('stays for good') : d.ex ? ' · ' + T('used up') : ''}${card.loan ? ' · <b>' + T('on loan') + '</b>' : ''}</div><p>${txt}</p>${more ? `<div class="more">${COMBOS[card.k] ? '⛓' : ''}${card.up ? '★' : ''} ${T('Hover or tap to read more')}</div>` : ''}
    <div class="fact">${cite(fact)}</div></div>`;
}
function discWhy(card) { return T(card.k === 'bomber' ? 'Costs 1 less on tiles within 2 km of a lake (cyan outline when you pick it).' : 'Costs 1 less near a fire lookout (cyan outline when you pick it).'); }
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
function renderConfirm() {
  const box = $('confirm'), hint = $('hint');
  hint.hidden = !(ui.card && !ui.pending && canDiscount(ui.card) && S.grid.some(t => validTarget(ui.card.k, t) && costOf(ui.card, t) < costOf(ui.card)));
  if (!hint.hidden) hint.innerHTML = T(ui.card.k === 'bomber' ? '<b style="color:#5fe0ff">Cyan outline</b>: {c} costs 1 less there (near a lake).' : '<b style="color:#5fe0ff">Cyan outline</b>: {c} costs 1 less there (near a lookout).', { c: esc(CARDS[ui.card.k].name) });
  if (ui.card) hideTip();
  if (PH && ui.card && !ui.pending) {   // phones show small cards in the hand, so the full rules appear here
    const d = CARDS[ui.card.k], off = !hint.hidden; hint.hidden = true;
    box.hidden = false; box.classList.add('rules');
    $('confirmText').innerHTML = `<b class="nm">${esc(d.name)}</b> <span class="mute">${costText(ui.card)}</span><br>${TUT.active ? '' : cardText(ui.card, 0) + '<br>'}<b class="go">${T('Tap an outlined tile on the map.')}</b>${off ? ` <span class="mute">${hint.innerHTML}</span>` : ''}`;
    $('rotBtn').hidden = true; $('okBtn').hidden = true; panelRoom(); return;
  }
  box.classList.remove('rules'); $('okBtn').hidden = false;
  if (!ui.card || !ui.pending) { box.hidden = true; panelRoom(); return; }
  const t = ui.pending === 'self' ? null : ui.pending, cost = costOf(ui.card, t);
  box.hidden = false;
  $('confirmText').innerHTML = `${PH && !t ? `<b class="nm">${esc(CARDS[ui.card.k].name)}</b><br>${cardText(ui.card, 0)}` : esc(describePlay(ui.card, t))} <b style="color:var(--ember)">${costText(ui.card, t)}.</b>`;
  $('rotBtn').hidden = ui.card.k !== 'brk';
  $('okBtn').disabled = S.energy < cost; panelRoom();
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
  if (!t) return;
  const f = FT[t.type], m = S.markers.find(m => m.x === t.x && m.y === t.y);
  const fire = t.fire ? `<b style="color:${['', '#ffd23f', '#ff8a2a', '#ff4a3a'][t.fire]}">${T(FIRE_LV[t.fire])} (${t.fire})</b>` : T('none');
  $('insp').innerHTML = `<b>${f.name}</b>${isForest(t) && t.type !== 'grass' ? ', ' + T('about {n} years since fire', { n: t.age * 10 }) : ''}<br>
    ${T('Fuel')} ${'▮'.repeat(Math.ceil(t.fuel))}${'▯'.repeat(Math.max(0, 5 - Math.ceil(t.fuel)))} · ${T('Fire')}: ${fire}<br>
    <span class="mute">${f.desc}${t.prot ? ' ' + T('FireSmart homes: rarely catches fire, and fire costs half the HP.') : ''}${t.wet > 0 && t.type === 'peat' ? ' <b style="color:#8fc8ff">' + T('Rewetted: cannot burn for {n} more year(s).', { n: t.wet }) + '</b>' : ''}${S.winter && t.zombie ? ' <b style="color:#ff8a2a">' + T('A fire is smouldering under the snow here. It comes up as a zombie fire in spring.') + '</b>' : ''}${t.wetS ? ' ' + T('Under sprinklers until winter.') : ''}${t.watch && t.fire ? ' ' + T('Left to burn under watch.') : ''}${t.retard ? ' ' + T('Covered in retardant.') : ''}${t.fuel0 && t.fuel < t.fuel0 * .7 ? ' ' + T('Partly burned: charred trees, less fuel.') : ''}${t.crew ? (crewInDanger(t) ? ' <b style="color:#ff6b6b">' + T('A ground crew is here and in danger: crown fire is close. Give them a way out: water, burned ground, or a lookout in view.') + '</b>' : ' ' + T('A ground crew is stationed here.')) : ''}${t.memorial ? ' ' + T('A cairn marks where a ground crew was lost.') : ''}${t.radioT ? ' ' + T('A radio tower stands here: crews within {n} tiles always get an escape warning.', { n: RADIO_R }) : ''}${t.tower ? ' ' + T('A fire lookout stands here: Suppress and Prevent cards within {n} tiles cost 1 less.', { n: t.tower }) : lookoutNear(t) ? ' ' + T('In view of a fire lookout: Suppress and Prevent cards here cost 1 less.') : ''}</span>
    <br><span class="mute" style="font-size:.85em">${T('Right-click for details.')}</span>
    ${f.note ? `<br><button class="linkbtn" data-note="${f.note}">${T('Learn about {f}', { f: esc(lc(f.name)) })}</button>` : ''}
    ${m ? `<br><span style="color:var(--ember)">${T(m.kind === 'lightning' ? 'Lightning will strike here. Chance it sets the fuel alight: {p}%.' : m.kind === 'arson' ? 'Someone will light a fire here on purpose. Only a patrol can stop it.' : 'Someone will be careless with fire here. Chance it catches in the fuel: {p}%.', { p: Math.round(igniteChance(t, m.kind) * 100) })} ${m.kind === 'arson' ? '' : T('Less fuel (a prescribed burn, fuel break or young forest) lowers this chance.')}</span>` : ''}`;
}

// full-screen layout: tell the renderer which parts of the map are covered by floating panels
function updateInsets() {
  if (!document.body.classList.contains('ov')) { RENDER.settings.inset = { l: 0, t: 0, r: 0, b: 0 }; return; }
  const v = $('viewwrap').getBoundingClientRect(), h = document.querySelector('header').getBoundingClientRect();
  const a = document.querySelector('aside').getBoundingClientRect(), hb = document.querySelector('.handbar').getBoundingClientRect();
  if (PH) {
    const land = document.body.classList.contains('land'), co = $('coach'), ch = co.hidden ? 0 : co.getBoundingClientRect().height + 6;
    RENDER.settings.inset = land ? { l: 0, t: Math.max(0, h.bottom - v.top), r: Math.max(0, v.right - hb.left), b: 0 } : { l: 0, t: Math.max(0, h.bottom - v.top), r: 0, b: Math.max(0, v.bottom - hb.top) };
    RENDER.settings.coach = ch;   // the tutorial box sits under the header
    document.body.style.setProperty('--top', Math.round(h.bottom) + 'px'); document.body.style.setProperty('--bot', Math.round(v.bottom - hb.top) + 'px');
    return;
  }
  RENDER.settings.coach = RENDER.settings.room = 0;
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
function clickTile(t) {
  if (!ui.card || ui.pending === 'self') return;
  if (!validTarget(ui.card.k, t)) { toast(T('Not a valid target for {c}', { c: CARDS[ui.card.k].name })); return; }
  if (ui.pending === t) { confirmPlay(); return; }
  ui.pending = t; TUT.on('pending'); render();
}
function confirmPlay() {
  if (!ui.card || !ui.pending) return;
  const t = ui.pending === 'self' ? null : ui.pending, card = ui.card;
  if (S.energy < costOf(card, t)) { toast(T('Not enough budget left this turn')); return; }
  ui.card = null; ui.pending = null;
  if (play(card, t)) TUT.on('play', card.k);
  render();
}
function cancel() { ui.card = null; ui.pending = null; render(); }
function doEndTurn() { if (winterOpen()) { hideTip(); openModal({ kind: 'winter' }); return; } if (!S || S.modal || S.over || S.winter || S.await || RENDER.busy()) return; ui.card = null; ui.pending = null; S.endN = (S.endN || 0) + 1; endTurn(); render(); }

// ---------- modals ----------
function openModal(m) {
  if (m.kind === 'note' && !m.manual) {   // one pop-up per turn, but it holds every note waiting (simplest first), paged with Back / Next
    const shown = S.noteShownN || 0, cap = 1 + (shown >= 3 ? 1 : 0) + (shown >= 6 ? 1 : 0);
    const more = noteQueue.concat((S.notePend || []).filter(k => (NOTE_TIER[k] || 2) <= cap + 1).sort((a, b) => (NOTE_TIER[a] || 2) - (NOTE_TIER[b] || 2)));
    m.list = [m.k, ...more.filter((k, i) => k !== m.k && more.indexOf(k) === i)]; m.i = 0; noteQueue = [];
    S.notePend = (S.notePend || []).filter(k => !m.list.includes(k)); S.noteShownN = shown + m.list.length;
  }
  S.modal = m; renderModal(); render();
}
// end of a run: which strategy you played and what cost you the most HP, with one tip to try next time
function overReview() {
  const st = deckStrat()[0], h = S.stats.hp || {}, src = Object.keys(h).sort((a, b) => h[b] - h[a]);
  const N = { town: T('fire in communities'), smoke: T('smoke'), eco: T('poor ecosystem health'), crew: T('crews lost') };
  const TIP = {
    town: T('Tip: FireSmart Homes, sprinklers and low-fuel forest around the cabins keep fire out of communities.'),
    smoke: T('Tip: smoke comes from many fires burning at once. Stop new fires early, or open Clean-Air Shelters.'),
    eco: T('Tip: a healthy forest needs young, middle-aged and old stands. Use fuel breaks and burnouts sparingly.'),
    crew: T('Tip: keep crews close to water or burned ground, or in view of a lookout, so they always have a way out.')
  };
  return `${st.n ? `<p>${T('Your strategy: <b>{s}</b>.', { s: T(STRATS[st.s].name) })}</p>` : ''}${src.length ? `<p>${T('Where your HP went')}: ${src.map(k => `${N[k]} <b>${h[k]}</b>`).join(' · ')}.</p><p class="mute">${TIP[src[0]]}</p>` : ''}`;
}
function closeModal() {
  if (S.over && S.modal && S.modal.kind !== 'over' && !pendingModal) { openModal({ kind: 'over' }); return; }   // notes read after a lost run lead back to its summary
  S.modal = null; $('overlay').classList.remove('on'); render();
}
function renderModal() {
  const o = $('overlay'), el = $('modal'), md = S.modal;
  if (!md) { o.classList.remove('on'); return; }
  o.classList.add('on'); document.body.classList.remove('sheet'); hideTip(); if (md !== renderModal.last) { renderModal.last = md; el.scrollTop = o.scrollTop = 0; }
  diagId = null;
  if (md.kind === 'intro') {
    const done = store.get('tutDone', false), sv = savedRun();
    el.innerHTML = `<h2>Boreal Fire Seasons</h2>
      <p>${T('You look after a stretch of Canadian boreal forest and the communities living in it. Every season is a wave of fire weather. Survive as many as you can, using crews, aircraft, prevention and people.')}</p>
      <div class="langpick">${langPicker()}</div>
      <p class="mute"><a href="wiki.html" target="_blank" rel="noopener">${T('Field notes wiki')}</a>: ${T('every explainer and animation in one place.')} · <a href="cards.html" target="_blank" rel="noopener">${T('All cards')}</a></p>
      <p class="mute">${T('Prototype. Move with WASD or the arrow keys, scroll to zoom.')} ${best ? T('Best run: wave {n}.', { n: best }) : ''}</p>
      <div class="choices">
        ${sv ? `<button class="pick cont" data-act="continue"><h4>▶ ${T('Continue your run')}</h4><p>${T('Wave {w}, year {y}, {d}, {hp} HP. Starting a new run replaces it.', { w: sv.S.wave, y: sv.S.year, d: T(sv.S.mode === 'grow' ? 'Start a run: Growing region' : DIFFS[sv.S.diff].name).replace(/^.*[:：] ?/, ''), hp: `${sv.S.hp}/${sv.S.maxHp}` })}</p></button>` : ''}
        <button class="pick" data-act="practice"><h4>${T('Practice year')}${done ? '' : ' ' + T('(recommended)')}</h4><p>${T('A short guided year that introduces one idea at a time.')}</p></button>
        <div class="pick diffpick"><h4>${T('Start a run: Seasons')}</h4><p>${T('A fixed region. Crews and patrols you station stay for good, but their cards leave your deck. A boss every 2 seasons. Pick a difficulty: a bigger region has more forest and more communities to protect.')}</p>
          <div class="diffs">${Object.entries(DIFFS).map(([k, d], i) => i > unlocked() ? `<button class="locked" disabled title="${esc(T('Reach wave {w} on {d} to unlock', { w: UNLOCK_WAVE, d: T(Object.values(DIFFS)[i - 1].name) }))}"><b>🔒 ${T(d.name)}</b><span>${T('Reach wave {w} on {d} to unlock', { w: UNLOCK_WAVE, d: T(Object.values(DIFFS)[i - 1].name) })}</span>` : `<button data-act="run" data-mode="season" data-diff="${k}"${k === curDiff() ? ' class="cur"' : ''}><b>${T(d.name)}</b><span>${T('{w}×{h} km, {n} communities', { w: d.size[0], h: d.size[1], n: d.towns })}</span></button>`).join('')}</div></div>
        ${unlocked() >= 1 ? `<button class="pick" data-act="run" data-mode="grow"><h4>${T('Start a run: Growing region')}</h4><p>${T('The region grows every year. Stationed crews and patrols stay for good, but their cards leave your deck.')}</p></button>` : `<button class="pick locked" disabled><h4>🔒 ${T('Start a run: Growing region')}</h4><p>${T('Reach wave {w} on {d} to unlock', { w: UNLOCK_WAVE, d: T(DIFFS.easy.name) })}</p></button>`}
      </div>${progressBox()}`;
  } else if (md.kind === 'bosspick') {   // pick next season's boss: standard, or harder with a better reward
    const a = BOSS_ORDER[(S.bossN || 0) % BOSS_ORDER.length], h = altBoss();
    el.innerHTML = `<h2>${T('Choose next season\'s boss')}</h2><p>${T('Take the expected boss, or face a harder one for a better reward.')}</p><div class="choices">
      <button class="pick" data-boss="0"><h4>${esc(bossName(a))}</h4><p>${esc(BOSSES[a].text)}${tierText()}</p><p class="tag">${T('Reward: an expert ally joins you.')}</p></button>
      <button class="pick" data-boss="1"><h4>${T('Hard')}: ${esc(bossName(h))}</h4><p>${esc(BOSSES[h].text)}${tierText()}</p><p style="color:#ff9a8a">${T('Harder: fire danger +1 and one extra lightning strike.')}</p><p class="tag">${T('Reward: an expert ally, plus a pick from 3 uncommon or rare cards.')}</p></button></div>`;
  } else if (md.kind === 'tile') {   // right-click: a detailed look at one tile, with its field note
    const t = S.grid.find(o => o.x === md.x && o.y === md.y); if (!t) { closeModal(); return; }
    inspect(t); const info = $('insp').innerHTML.replace(/<br>\s*<span class="mute" style="font-size:.85em">[^<]*<\/span>/, '').replace(/<br><button class="linkbtn"[^>]*>[^<]*<\/button>/, ''), f = FT[t.type], nk = f.note, nt = nk && NOTES[nk];
    const extra = [];
    if (S.winter && t.zombie) extra.push(T('A fire is smouldering under the snow here. It comes up as a zombie fire in spring.'));
    if (t.rxEver) extra.push(T('Burned at low intensity before: this tile can never become a crown fire.'));
    if (t.radioT) extra.push(T('A radio tower stands here: crews within {n} tiles always get an escape warning.', { n: RADIO_R }));
    if (t.patrol) extra.push(T('A ground patrol walks a {d}×{d} beat here and puts out 1 new fire per turn. Its beat grows every 2 years.', { d: patrolR(t) * 2 + 1 }));
    if (t.crew) extra.push(T('Crew: {r}. Marches {n} tiles a turn toward fire, 1 more for every year it survives.', { r: T(CREW_RANKS[crewRank(t)]), n: crewSteps(t) }));
    if (radioNear(t) && !t.radioT) extra.push(T('In radio range: crews here always get an escape warning.'));
    extra.push(T('Fire levels: 1 is low intensity (a surface fire), 2 is high intensity, 3 is a crown fire in the treetops. Crown fires are cut 1 less by every card and crew. More fuel means stronger fires and more embers.'));
    el.innerHTML = `<div class="explain"><div>${nt ? `<canvas id="diag" width="192" height="108"></canvas>${nt[3] ? `<div class="cap">${esc(nt[3])}</div>` : ''}` : ''}</div><div><div class="kicker">${T('Tile')} ${t.x + 1}, ${t.y + 1}</div><h2>${esc(f.name)}</h2><p>${info}</p>${extra.map(x => `<p class="mute">${x}</p>`).join('')}${nt ? `<h3>${esc(nt[0])}</h3><p>${cite(nt[1])}</p>` : ''}</div></div>${nt ? refList(nt[1]) : ''}
      <div class="modalfoot"><span class="mute">${T('Right-click any tile for details.')}</span><button class="primary" data-act="close">${T('Close')}</button></div>`;
    if (nt) { diagId = nt[2]; diagT0 = performance.now(); if (!S.seen[nk]) { S.seen[nk] = 1; S.notes.unshift(nk); keepNote(nk); } }
  } else if (md.kind === 'note') {
    if (md.list) md.k = md.list[md.i || 0];
    const [title, text, d, cap] = NOTES[md.k], n = md.list ? md.list.length : 1, i = md.i || 0;
    el.innerHTML = `<div class="explain"><div><canvas id="diag" width="192" height="108"></canvas>${cap ? `<div class="cap">${esc(cap)}</div>` : ''}</div><div><div class="kicker">${T('Field note')}</div><h2>${esc(title)}</h2><p>${cite(text)}</p></div></div>${refList(text)}
      <div class="modalfoot"><label class="toggle"><input type="checkbox" id="explainToggle" ${prefs.explain ? 'checked' : ''}> ${T('Pop up new field notes automatically')}</label><span class="notenav">${n > 1 ? `<span class="mute">${T('Note {i} of {n}', { i: i + 1, n })}</span>` : ''}${i > 0 ? `<button data-act="notePrev">${T('Back')}</button>` : ''}${i < n - 1 ? `<button class="primary" data-act="noteNext">${T('Next')}</button>` : `<button class="primary" data-act="closeNote">${T('Got it')}</button>`}</span></div>`;
    diagId = d; diagT0 = performance.now();
  } else if (md.kind === 'codex') {
    el.innerHTML = `<h2>${T('Field notes')}</h2><p class="mute">${T('You have discovered {a} of {b}. Locked notes unlock when they happen in play.', { a: Object.keys({ ...ever, ...S.seen }).filter(k => NOTES[k]).length, b: Object.keys(NOTES).length })}</p>
      <div class="codex">${Object.keys(NOTES).map(k => S.seen[k] || ever[k] ? `<button data-note="${k}">${esc(NOTES[k][0])}</button>` : `<button class="locked" disabled>???</button>`).join('')}</div>
      <details><summary>${T('All references')}</summary>${refList(REFS.map((r, i) => r ? '[' + i + ']' : '').join(' '))}</details>
      <div class="modalfoot"><span><button data-act="how">${T('How to play')}</button> <a href="wiki.html" target="_blank" rel="noopener">${T('Open the field notes wiki (all explainers)')}</a> <a href="cards.html" target="_blank" rel="noopener">${T('All cards')}</a></span><button data-act="close">${T('Close')}</button></div>`;
  } else if (md.kind === 'howto') {
    el.innerHTML = `<h2>${T('How to play')}</h2>
      <div class="how">${HOWTO.map(([h, p], i) => `<div class="${md.hl === i ? 'hl' : ''}"><h4>${esc(h)}</h4><p>${esc(p)}</p></div>`).join('')}</div>
      <div class="modalfoot"><span class="mute">${T('Reopen this any time with the ? button. Click a number at the top of the screen to jump here.')}</span><button class="primary" data-act="close">${T(md.first ? 'Start' : 'Close')}</button></div>`;
  } else if (md.kind === 'settings') {
    el.innerHTML = `<h2>${T('Settings')}</h2>
      <div class="langpick">${langPicker()}</div>
      <label class="toggle"><input type="checkbox" id="setExplain" ${prefs.explain ? 'checked' : ''}> ${T('Extended education: pop up a field-note explainer when you discover something new')}</label>
      <label class="toggle"><input type="checkbox" id="setCamera" ${prefs.camera ? 'checked' : ''}> ${T('Event camera: zoom in when something important happens')}</label>
      ${PH ? '' : `<label class="toggle"><input type="checkbox" id="setOverlay" ${prefs.overlay ? 'checked' : ''}> ${T('Full-screen map: panels and cards float over the map')}</label>`}
      <div class="sndset"><label class="toggle"><input type="checkbox" id="setSound" ${prefs.sound ? 'checked' : ''}> ${T('Sound effects')}</label><label class="toggle">${T('Volume')} <input type="range" id="setVol" min="0" max="1" step=".05" value="${prefs.vol}"></label>
      <label class="toggle"><input type="checkbox" id="setMusic" ${prefs.music ? 'checked' : ''}> ${T('Calm forest music')}</label><label class="toggle">${T('Volume')} <input type="range" id="setMVol" min="0" max="1" step=".05" value="${prefs.mvol ?? .35}"></label></div>
      <p class="mute">${T('You can always reopen any explainer with the ? button.')}</p>${progressBox()}
      <div class="modalfoot">${inMenu ? '<span></span>' : `<button data-act="restart">${T(S.practice || S.over ? 'Abandon run' : 'Save and go to the menu')}</button>`}<button class="primary" data-act="close">${T('Done')}</button></div>`;
  } else if (md.kind === 'card') {
    el.innerHTML = md.grant ? `<h2>${T('Research grant')}</h2><p>${T('Choose one card to add to your deck.')}</p>
      ${rewardCards(md.opts)}<div class="choices"><button data-act="skip">${T('Skip')}</button></div>` : `<h2>${md.first ? T('Choose your first card') : md.hard ? T('Hard boss beaten: pick a rare card') : md.bonus ? T('Bonus pick') : T('{s} survived', { s: esc(season().name) })}</h2>${md.bonus ? `<p>${T('In your first two years you get a second pick after every season.')}</p>` : ''}<p>${md.first ? T('Summer is coming. Each of these cards is the start of a different strategy. You can play it on your very first summer turn.') : T('A new card goes on top of your draw pile, so you can play it next turn. Look for the chain: it shows which of your cards it works with.')}</p>
      ${rewardCards(md.opts)}
      ${md.first ? '' : `<div class="choices"><button data-act="skip">${T('Skip and heal {n} HP', { n: SKIP_HEAL })}</button></div>`}`;
    el.querySelectorAll('canvas[data-g]').forEach(cv => CARDART.draw(cv, cv.dataset.g));
  } else if (md.kind === 'ally') {
    el.innerHTML = `<h2>${T(S.lastBoss ? 'Boss survived: an expert joins you' : 'An expert joins you')}</h2><p>${T('People who study and fight fire share what they know. Choose one ally for the rest of the run.')}</p>
      <div class="choices">${md.opts.map(a => `<button class="pick" data-ally="${a}"><div class="pickhead"><canvas class="portrait" data-portrait="${a}"></canvas><div><h4>${esc(ALLIES[a].name)}</h4><div class="role">${esc(ALLIES[a].role)}</div></div></div><p>${esc(ALLIES[a].text)}</p></button>`).join('')}</div>`;
    el.querySelectorAll('canvas[data-portrait]').forEach(drawPortrait);
  } else if (md.kind === 'winter') {
    const h = S.hist[S.hist.length - 1] || { wild: 0, rx: 0, eco: ecosystem().score, doused: 0, dmg: 0 }, prev = S.hist[S.hist.length - 2];
    const stat = (v, label, col, sub) => `<div class="stat"><b style="color:${col}">${v}</b><span>${label}</span>${sub ? `<i>${sub}</i>` : ''}</div>`;
    const de = prev ? h.eco - prev.eco : 0;
    const WIN = {
      rest: [T('Recover'), T('Heal {n} HP.', { n: Math.ceil(S.maxHp * .3) })],
      remove: [T('Retrain'), T('Remove a card from your deck. A lean deck draws its best cards more often.')],
      train: [T('Advanced training'), T('Upgrade a card: it costs 1 less and gets a stronger effect for the rest of the run.')],
      grant: [T('Research grant'), T('Choose 1 of 3 uncommon or rare cards.')],
      council: [T('Community council'), T('+8 max HP and heal 8. Communities are better prepared.')],
      fuel: [T('Fuel management crew'), T('Underburn the 3 most fuel-loaded forest tiles near communities.')]
    };
    const opts = ['remove', ...(S.winterOpts || ['rest', 'train'])];
    el.innerHTML = `<h2>${T('Winter review, year {y}', { y: S.year })}</h2><p class="mute">${T('Snow puts out most fires. Forests age and fuel builds up, and burned land sprouts fireweed and aspen.')}</p>
      <div class="stats">${stat(h.wild, T('km² wildfire'), '#ff6b4a')}${stat(h.rx, T('km² planned burns'), '#f2a23a')}${stat(h.doused, T('fires caught early'), '#8fe0ff')}${stat(h.dmg, T('HP lost'), '#ff6b6b')}${stat(smoulders().length, T('Fires under the snow'), '#ff8a2a')}${stat(h.eco, T('ecosystem health'), h.eco >= ECO_MIN ? '#7fe08a' : '#ff6b6b', prev ? (de >= 0 ? '+' : '') + de + ' ' + T('vs last year') : '')}</div>
      ${S.hist.length ? histChart(S.hist.slice(-12)) : ''}
      <h3 style="margin-top:10px">${T('Pick one for next year')}</h3>
      <div class="choices">${opts.map(o => `<button class="pick" data-win="${o}"><h4>${WIN[o][0]}</h4><p>${WIN[o][1]}</p></button>`).join('')}</div>
      <div class="choices"><button data-act="close">${T('Back to the map')}</button></div>`;
  } else if (md.kind === 'remove' || md.kind === 'train') {
    const list = md.kind === 'train' ? S.deck.filter(c => !c.up) : S.deck;
    el.innerHTML = `<h2>${T(md.kind === 'train' ? 'Advanced training: upgrade a card (cheaper and stronger)' : 'Retrain: remove a card')}</h2><div class="choices deckpick">${list.map(c => cardHTML(md.kind === 'train' ? { ...c, up: 1 } : c, 99).replace('class="card', `data-${md.kind === 'train' ? 'up' : 'rm'}="${c.id}" class="card`).replace(md.kind === 'train' && CARDS[c.k].cost > 0 ? '<div class="cost down">' : '\u0000', `<div class="cost down"><s>${CARDS[c.k].cost}</s>`)).join('')}</div>
      <div class="choices"><button data-win="back">${T('Back')}</button></div>`;
    el.querySelectorAll('canvas[data-g]').forEach(cv => CARDART.draw(cv, cv.dataset.g));   // card pictures (the upgrade and remove menus showed empty frames)
  } else if (md.kind === 'over') {
    el.innerHTML = `<h2>${T('The communities had to evacuate')}</h2><p>${T('You survived <b>{w}</b> waves, reaching year {y}, {s}. {b} tiles burned. Best: wave {best}.', { w: S.wave - 1, y: S.year, s: esc(lc(season().name)), b: S.stats.burned, best })}</p>
      ${overReview()}
      <p>${T('You discovered <b>{a}</b> of {b} field notes.', { a: Object.keys(S.seen).length, b: Object.keys(NOTES).length })}</p>
      <div class="choices"><button data-act="codex">${T('Review field notes')}</button><button class="primary" data-act="run">${T('Try again')}</button></div>`;
  } else if (md.kind === 'practiceDone') {
    el.innerHTML = `<h2>${T('Practice year complete')}</h2><p>${T('You know the basics. A real run gives every year a calm <b>spring planning</b> phase with no fires, a short fire season, a winter review, and a <b>boss fire season</b> every 2 seasons: heat domes, droughts and arsonists. Watch out when crown fires join up: they can build their own thunderstorm. Survive a boss and an expert ally joins you.')}</p>
      <p class="mute">${T('Tip: budget does not carry over, so use every turn. Calm spring turns are perfect for prescribed burns and fuel breaks; in the fire season, patrol ignition markers before they become fires.')}</p>
      <div class="choices"><button class="primary" data-act="run">${T('Start a real run')}</button></div>`;
  }
}
$('modal').addEventListener('click', e => {
  const b = e.target.closest('[data-boss],[data-act],[data-pick],[data-ally],[data-win],[data-rm],[data-up],[data-note]'); if (!b) return;
  const a = b.dataset.act;
  if (a === 'practice') { startPractice(); return; }
  if (a === 'run') {
    let mode = b.dataset.mode || store.get('mode', 'season'); if (mode === 'grow' && unlocked() < 1) mode = 'season'; store.set('mode', mode);
    const diff = b.dataset.diff || curDiff(); store.set('diff', diff);
    TUT.stop(); inMenu = false; S.modal = null; noteQueue = []; pendingModal = null; newRun({ mode, diff }); S.modal = null; phoneZoom(); $('overlay').classList.remove('on'); RENDER.invalidate();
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
    if (bonusPick()) return; closeModal(); afterReward(); render(); TUT.on('rewardDone'); return; }
  if (b.dataset.note) { openNote(b.dataset.note); return; }
  if (b.dataset.pick) { gainCard(b.dataset.pick); if (S.modal && S.modal.grant) { endWinter(); return; }
    if (bonusPick()) return;
    closeModal(); afterReward(); render(); TUT.on('rewardDone'); return; }
  if (b.dataset.boss) { chooseBoss(b.dataset.boss === '1'); closeModal(); render(); return; }
  if (b.dataset.ally) { addAlly(b.dataset.ally); if (S.hardWon) { S.hardWon = 0; openModal({ kind: 'card', opts: rareChoices(), hard: 1 }); return; } closeModal(); afterReward(); render(); return; }
  if (b.dataset.rm) { S.deck = S.deck.filter(c => c.id != +b.dataset.rm); endWinter(); return; }
  if (b.dataset.up) { const c = S.deck.find(c => c.id == +b.dataset.up); if (c) c.up = 1; endWinter(); return; }
  if (b.dataset.win) {
    const v = b.dataset.win;
    if (v === 'rest') { S.hp = Math.min(S.maxHp, S.hp + Math.ceil(S.maxHp * .3)); endWinter(); }
    else if (v === 'back') openModal({ kind: 'winter' });
    else if (v === 'train') openModal({ kind: 'train' });
    else if (v === 'remove') openModal({ kind: 'remove' });
    else if (v === 'council') { S.maxHp += 8; S.hp = Math.min(S.maxHp, S.hp + 8); endWinter(); }
    else if (v === 'fuel') { S.grid.filter(t => isForest(t) && t.type !== 'grass' && !t.rxd && nearTown(t, 3)).sort((a, b) => b.fuel - a.fuel).slice(0, 3).forEach(underburn); bump(); RENDER.invalidate(); endWinter(); }
    else if (v === 'grant') { const o = shuffle(UNCOMMON.concat(RARE, RARE)).filter((k, i, a) => a.indexOf(k) === i).slice(0, 3); S.grantPick = 1; openModal({ kind: 'card', opts: o, grant: 1 }); }
  }
});
$('modal').addEventListener('change', e => {
  if (e.target.id === 'saveInput') { const f = e.target.files[0]; if (f) loadFile(f); return; }
  if (e.target.id === 'langSel') { try { sessionStorage.setItem('bfs-resume', JSON.stringify({ S, uid, inMenu })); } catch (err) { } inMenu = true; setLang(e.target.value); return; }
  if (e.target.id === 'setExplain' || e.target.id === 'explainToggle') { prefs.explain = e.target.checked; store.set('prefs', prefs); }
  if (e.target.id === 'setCamera') { prefs.camera = e.target.checked; RENDER.settings.camera = prefs.camera; store.set('prefs', prefs); }
  if (e.target.id === 'setOverlay') { prefs.overlay = e.target.checked; applyLayout(); RENDER.invalidate(); store.set('prefs', prefs); }
  if (e.target.id === 'setSound') { prefs.sound = e.target.checked; if (window.SFX) { SFX.enabled = prefs.sound; SFX.play('chime'); } store.set('prefs', prefs); }
  if (e.target.id === 'setMusic') { prefs.music = e.target.checked; if (window.SFX) SFX.music = prefs.music; store.set('prefs', prefs); }
  if (e.target.id === 'setMVol') { prefs.mvol = +e.target.value; if (window.SFX) SFX.musicVolume = prefs.mvol; store.set('prefs', prefs); }
  if (e.target.id === 'setVol') { prefs.vol = +e.target.value; if (window.SFX) { SFX.volume = prefs.vol; SFX.play('click'); } store.set('prefs', prefs); }
});
function bonusPick() {   // early years: a second pick, so the small starting deck grows quickly
  const m = S.modal; if (!m || m.kind !== 'card' || m.bonus || m.hard || m.first || S.practice || S.year > 2) return false;
  openModal({ kind: 'card', opts: cardChoices(), bonus: 1 }); return true;
}
function endWinter() { S.winter = 0; if (zoomBack) { RENDER.user.z = zoomBack; zoomBack = 0; } closeModal(); nextYear(); RENDER.invalidate(); render(); }
function startPractice() {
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
  if (ui.pending === 'self') { confirmPlay(); return; }
  const r = view.getBoundingClientRect(), t = RENDER.tileAtScreen(e.clientX - r.left, ty - r.top);
  if (!t || !validTarget(ui.card.k, t)) { toast(t ? T('Not a valid target for {c}', { c: CARDS[ui.card.k].name }) : T('Drop the card on a tile')); cancel(); return; }
  ui.pending = t; TUT.on('pending');
  ui.hover = null;
  if (d.lift || ui.card.k === 'brk') { render(); return; }   // touch: a finger is less exact, so always confirm. Fuel breaks: keep the confirm bar so the break can be rotated
  confirmPlay();
});
addEventListener('pointercancel', () => { if (cardDrag && cardDrag.ghost) { cardDrag.ghost.remove(); document.body.classList.remove('dragging'); } cardDrag = null; });
$('hand').addEventListener('click', e => { if (performance.now() - dragEnded < 300) return; if (e.target.closest('a')) return; const c = e.target.closest('.card'); if (c) { selectCard(+c.dataset.id); } });
$('hand').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const c = e.target.closest('.card'); if (c) { e.preventDefault(); selectCard(+c.dataset.id); } } });
$('endBtn').addEventListener('click', doEndTurn);
$('view').addEventListener('contextmenu', e => {   // right-click a tile: detailed explanation
  e.preventDefault(); if (touches.size || performance.now() - heldAt < 800) return;   // a long press is handled by the touch code
  if (!S || S.modal || S.over) return;
  if (ui.card) { cancel(); return; }
  const r = $('view').getBoundingClientRect(), t = RENDER.tileAtScreen(e.clientX - r.left, e.clientY - r.top);
  if (t) openModal({ kind: 'tile', x: t.x, y: t.y });
});
$('okBtn').addEventListener('click', confirmPlay);
$('cancelBtn').addEventListener('click', cancel);
$('rotBtn').addEventListener('click', () => { S.orient ^= 1; render(); });
$('codexBtn').addEventListener('click', () => { if (S && !S.modal) openModal({ kind: 'codex' }); });
$('setBtn').addEventListener('click', () => { if (S && (!S.modal || S.modal.kind === 'intro')) openModal({ kind: 'settings', back: S.modal }); });
$('notes').addEventListener('click', e => { const b = e.target.closest('[data-note]'); if (b && !S.modal) openNote(b.dataset.note); });
$('insp').addEventListener('click', e => { const b = e.target.closest('[data-note]'); if (b && !S.modal) openNote(b.dataset.note); });
$('hud').addEventListener('click', e => { const c = e.target.closest('[data-how]'); if (c && c.dataset.how !== '' && S && !S.modal) openModal({ kind: 'howto', hl: +c.dataset.how }); });
$('howBtn').addEventListener('click', () => { if (S && !S.modal) openModal({ kind: 'howto' }); });
function toggleFuel() { RENDER.settings.fuel = !RENDER.settings.fuel; $('fuelBtn').classList.toggle('on', RENDER.settings.fuel); }
$('fuelBtn').addEventListener('click', toggleFuel);
function togglePanels() { document.body.classList.toggle('hidepanels'); updateInsets(); }
$('panBtn').addEventListener('click', togglePanels);
$('infoBtn').addEventListener('click', () => toggleSheet());
$('sheetClose').addEventListener('click', () => toggleSheet(false));
function toggleSheet(on) { if (S && S.modal) return; hideTip(); document.body.classList.toggle('sheet', on); }
$('hud').addEventListener('click', e => { if (e.target.closest('[data-sheet]')) toggleSheet(); });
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
});
view.addEventListener('pointerup', e => {
  const moved = drag && drag.moved; drag = null; liftFinger(e); if (moved) return;
  if (RENDER.busy()) { RENDER.skip(); return; }
  if (!S || S.modal) return;
  const r = view.getBoundingClientRect(), t = RENDER.tileAtScreen(e.clientX - r.left, e.clientY - r.top);
  if (t) inspect(t);
  if (!ui.card) { const [wxp, wyp] = RENDER.toWorld(e.clientX - r.left, e.clientY - r.top); if (RENDER.poke(t, wxp, wyp)) { hideTip(); return; } if (t) showTip(t); else hideTip(); }
  if (t) clickTile(t);
});
view.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') ui.hover = null; });
const PANK = { w: 'u', arrowup: 'u', s: 'd', arrowdown: 'd', a: 'l', arrowleft: 'l', d: 'r', arrowright: 'r' };
addEventListener('keyup', e => { const k = PANK[e.key.toLowerCase()]; if (k) RENDER.keys.delete(k); });
addEventListener('blur', () => RENDER.keys.clear());
view.addEventListener('wheel', e => { e.preventDefault(); const r = view.getBoundingClientRect(); const [x, y] = RENDER.toWorld(e.clientX - r.left, e.clientY - r.top); RENDER.zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15, x, y); }, { passive: false });
addEventListener('keydown', e => {
  if (!S) return;
  if (e.key === ' ' && RENDER.busy()) { e.preventDefault(); RENDER.skip(); return; }
  if ((e.key === 'f' || e.key === 'F') && RENDER.busy()) { RENDER.toggleFast(); return; }
  if (S.modal) { if (e.key === 'Escape' && ['note', 'tile', 'codex', 'settings', 'howto'].includes(S.modal.kind)) closeModal(); if (e.key === 'Enter' && S.modal.kind === 'note') { if (S.modal.list && (S.modal.i || 0) < S.modal.list.length - 1) { S.modal.i++; renderModal(); } else closeModal(); } return; }
  if (e.target.closest && e.target.closest('input,textarea')) return;
  const pk = PANK[e.key.toLowerCase()]; if (pk) { e.preventDefault(); RENDER.keys.add(pk); return; }
  if (e.key === 'e' || e.key === 'E') { doEndTurn(); return; }
  if (e.key === 'Escape') { cancel(); return; }
  if (e.key === 'Enter') { if (ui.pending) { e.preventDefault(); confirmPlay(); } return; }
  if (e.key === 'r' || e.key === 'R') { S.orient ^= 1; render(); return; }
  if ((e.key === 'h' || e.key === 'H') && document.body.classList.contains('ov')) { togglePanels(); return; }
  if (e.key === 'v' || e.key === 'V') { toggleFuel(); return; }
  const n = +e.key; if (n >= 1 && n <= 9 && S.hand[n - 1]) { selectCard(S.hand[n - 1].id); }
});

// ---------- tutorial: a guided practice year ----------
const TUT = (() => {
  let step = -1, active = false;
  const HIDE = ['wave', 'season', 'hp', 'energy', 'eco', 'weather', 'inspector', 'allies'];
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
    { show: ['hp'], focus: '[data-tut=hp]', get text() { return T('<b>HP</b> is how safe the communities are. Fire reaching a cabin, or lots of smoke, costs HP. At 0 the run is over.') }, wait: 'next' },
    { focus: '#viewwrap', get text() { return T('See the <b>person with a campfire</b> near a cabin? That is an <b>ignition marker</b>: when the turn ends, someone will be careless with fire right there. The <b>number</b> in the corner is the chance it catches in the fuel. Let\'s see what happens.') }, wait: 'next' },
    { focus: '#endBtn', get text() { return T('Press <b>End turn</b> (or the E key).') }, wait: 'turnStart' },
    { focus: '#hand', get text() { return T('A fire started! Pick the <b>Ground Crew</b> card from your hand (click it, or press its number key).') }, wait: 'select:crew', enter() { ensureInHand('crew', 2); const f = S.grid.find(t => t.fire > 0); if (PH && f) RENDER.lookAt(f.x, f.y, RENDER.user.z); } },
    { focus: '#viewwrap', get text() { return T('Ground crews never go onto the flames: they set up camp <b>next to</b> a fire. Tiles you can use are <b>outlined in yellow</b>. Click a tile right beside the burning one. When the turn ends, the crew marches onto the fire and cuts it.') }, wait: 'pending' },
    { focus: '#confirm', get text() { return T('The coloured area shows exactly what the card will hit. Press <b>Confirm</b> or Enter. (Clicking the same tile again also confirms.)') }, wait: 'play:crew' },
    { show: ['energy'], focus: '[data-tut=energy]', get text() { return T('That cost <b>1 budget</b> (the yellow number on each card). You get a fresh budget <b>every turn</b>, and whatever you do not spend is lost. So waiting is never free: deal with ignition risks before they become fires.') }, wait: 'next' },
    { show: ['inspector'], focus: '[data-tut=inspector]', get text() { return T('Hover any tile to see it in the <b>Inspector</b>: forest type, how much fuel it holds, and how long since it last burned. The link there opens a short explainer about that forest type.') }, wait: 'next' },
    { focus: '#viewwrap', get text() { return T('<b>Fuel load</b> is how much can burn on a tile: dead wood, needles, moss and small trees. Old, dense spruce and pine stands hold the most, young or recently burned forest the least. More fuel means fires start more easily, burn hotter and can become crown fires. Press <b>V</b> (or the ▦ button) to see the fuel load on the whole map; press V again to switch back.') }, wait: 'next' },
    { focus: '#hand', get text() { return T('Calm spring weather is perfect for a <b>Prescribed Burn</b>: a planned, controlled fire that removes fuel so future wildfires burn weaker. Select it.') }, wait: 'select:rx', enter() { S.weather.fwi = 1; ensureInHand('rx'); render(); } },
    { focus: '#viewwrap', get text() { return T('Hover an old, dense spruce or pine stand: the coloured area shows every tile that will burn. Click it, then confirm.') }, wait: 'play:rx' },
    { focus: '#endBtn', get text() { return T('Keep ending turns (E) until spring is over. After each season you pick a new card for your deck.') }, wait: 'rewardDone' },
    { show: ['weather'], focus: '[data-tut=weather]', get text() { return T('Summer is fire season. <b>Fire danger</b> is like a weather forecast for fire: hot, dry and windy days make fires start more easily and grow faster. The wind keeps one direction all season, so fires run that way.') }, wait: 'next', enter() { noteQueue.push('fwi'); } },
    { show: ['eco', 'wave'], focus: '[data-tut=eco]', get text() { return T('<b>Ecosystem health</b> rewards a healthy forest: a mix of young, middle-aged and old stands, with plenty left standing. Zero fire is <i>not</i> the goal, but neither is clearing everything with fuel breaks: below {m} at the end of the year costs HP.', { m: ECO_MIN }) }, wait: 'next', enter() { S.silentNotes = 0; } },
    { focus: '#viewwrap', get text() { return T('Summer brings <b>lightning</b> (the bolt markers), usually far from towns. <b>Water Bombers</b> cost 1 less near a lake. Survive the rest of summer!') }, wait: 'practiceDone' }
  ];
  function setStep(i) {
    step = i; const s = STEPS[i]; if (!s) { stop(); return; }
    (s.show || []).forEach(x => shown.add(x));
    if (s.enter) s.enter();
    $('coach').hidden = false;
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
    RENDER.frame(now);
    // show queued modals only once cinematics are done
    if ($('winterBar').hidden === winterOpen()) renderWinter();
    if (!RENDER.busy() && !S.modal) {
      if (pendingModal) { const m = pendingModal; pendingModal = null; openModal(m); }
      else if (S.winter) { }   // notes wait for spring, so nothing covers the winter map
      else if (noteQueue.length) { const k = noteQueue.shift(); openModal({ kind: 'note', k }); }
      else if (S.notePend && S.notePend.length && S.explainKey !== 'e' + (S.endN || 0) && prefs.explain && !S.silentNotes) {   // one waiting explainer per turn, lowest tier first
        const shown = S.noteShownN || 0, cap = 1 + (shown >= 3 ? 1 : 0) + (shown >= 6 ? 1 : 0);
        const ok = S.notePend.filter(k => (NOTE_TIER[k] || 2) <= cap).sort((a, b) => (NOTE_TIER[a] || 2) - (NOTE_TIER[b] || 2));
        if (ok.length) { const k = ok[0]; S.notePend = S.notePend.filter(o => o !== k); S.explainKey = 'e' + (S.endN || 0); openModal({ kind: 'note', k }); }
      }
    }
    if (diagId && S.modal && (S.modal.kind === 'note' || S.modal.kind === 'tile') && now - lastUI > 80) {
      lastUI = now; const cv = $('diag');
      if (cv) { const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; try { DIAGRAMS[diagId](x, now - diagT0); } catch (err) { } }
    }
  }
  requestAnimationFrame(loop);
}
function snapshot() { try { window.claude?.hot?.snapshot?.(() => JSON.parse(JSON.stringify({ S, uid }))); } catch (e) { } }
function boot(data) {
  try { const r = sessionStorage.getItem('bfs-resume'); if (r) { sessionStorage.removeItem('bfs-resume'); const d = JSON.parse(r); if (d && d.S && d.S.grid) data = d; } } catch (e) { }
  if (data && data.S && data.S.grid) { S = data.S; inMenu = data.inMenu ?? !!(S.modal && S.modal.kind === 'intro'); uid = data.uid || 1e5; setMapSize(S.mapW || MAP_START[0], S.mapH || MAP_START[1]); if (S.modal) renderModal(); }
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
  store.set('save', { v: SAVE_V, S, uid, pend: pendingModal, nq: noteQueue });
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });
addEventListener('pagehide', saveNow);
function goodSave(d) {
  try { return d && d.v === SAVE_V && Array.isArray(d.S.grid) && d.S.grid.length === d.S.mapW * d.S.mapH && d.S.grid.every(t => FT[t.type]) && ['deck', 'draw', 'hand', 'discard'].every(p => d.S[p].every(c => CARDS[c.k])) && d.S.allies.every(a => ALLIES[a]) ? d : null; } catch (e) { return null; }
}
function savedRun() { return goodSave(store.get('save', null)); }
function continueRun() {
  const d = savedRun(); if (!d) return;
  TUT.stop(); S = d.S; uid = d.uid; setMapSize(S.mapW, S.mapH);
  pendingModal = d.pend || null; noteQueue = (d.nq || []).filter(k => NOTES[k]); ui.card = ui.pending = ui.hover = null;
  if (S.modal && !['card', 'ally', 'winter', 'remove', 'train', 'bosspick'].includes(S.modal.kind)) S.modal = null;   // reopen choices, not things you were reading
  inMenu = false; S.ver = (S.ver || 0) + 1e4; RENDER.invalidate(); $('overlay').classList.remove('on'); if (S.modal) renderModal(); phoneZoom(); render();
}
function toMenu() { saveNow(); TUT.stop(); inMenu = true; pendingModal = null; noteQueue = []; ui.card = ui.pending = null; newRun({ noStart: true }); S.modal = { kind: 'intro' }; RENDER.invalidate(); renderModal(); render(); }
// one file per player: the run plus everything that outlasts it
const KEEP = ['best', 'unlocked', 'seen', 'tutDone', 'howtoSeen'];
function saveFile() {
  saveNow(); const d = { game: 'boreal-fire-seasons', v: SAVE_V, save: store.get('save', null) }; for (const k of KEEP) d[k] = store.get(k, null);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' })); a.download = 'boreal-fire-seasons-save.json';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
async function loadFile(f) {
  let d = null;
  try { d = JSON.parse(await f.text(), (k, v) => typeof v === 'string' ? v.replace(/[<>"`]/g, '') : v); } catch (e) { }   // a file can come from anyone: no markup gets in
  if (!d || d.game !== 'boreal-fire-seasons') { toast(T('This is not a saved game from Boreal Fire Seasons.')); return; }
  inMenu = true;   // from here on the loaded progress counts, not the run on screen
  store.set('best', Math.max(0, Math.floor(+d.best) || 0)); store.set('unlocked', Math.max(0, Math.floor(+d.unlocked) || 0));
  store.set('seen', Object.fromEntries(Object.keys(d.seen || {}).filter(k => NOTES[k]).map(k => [k, 1]))); store.set('tutDone', !!d.tutDone); store.set('howtoSeen', !!d.howtoSeen);
  store.set('save', goodSave(d.save)); best = store.get('best', 0); ever = store.get('seen', {});
  toMenu(); toast(T('Progress loaded.'));
}
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
window.__bfs = { get S() { return S; }, ui, openNote, selectCard, clickTile, confirmPlay, doEndTurn, TUT, RENDER, render, openModal, closeModal };
}
