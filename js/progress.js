// ---------- Boreal Fire Seasons: what you are working toward ----------
// The boxes and pop-ups for growth.js: the goal of this decade, the strategies that level up, the forest this winter, climate levels and landscape codes.
const STRAT_ICON = { air: 'plane', crew: 'crew', burn: 'flame', intel: 'eye', community: 'house' };
const stars = (n, of = 2) => `<span class="stars" role="img" aria-label="${T('{n} of {m} stars', { n, m: of })}">${'<b>★</b>'.repeat(n)}${'<i>★</i>'.repeat(Math.max(0, of - n))}</span>`;

// ---- the goal ----
const goalStep = (g, i) => g.less ? g.n[i] ? T('{n} or fewer', { n: g.n[i] }) : T('none') : g.n[i];
function goalNumbers(k) {   // what each star asks for
  const g = GOALS[k], [a, b] = g.n;
  return g.less ? T('{a} or fewer for one star, {b} for two', { a, b: b === 0 ? T('none') : T('{n} or fewer', { n: b }) }) : T('{a} for one star, {b} for two', { a, b });
}
function goalBox() {
  if (S.practice || S.over) return '';
  const head = `<h3>${T('Goal of this decade')}</h3>`, total = `<span class="mute">${T('Stars in this run: {n}', { n: S.stars || 0 })}</span>`;
  if (!S.goal) return S.goalOpts ? `${head}<button class="linkbtn" data-goalpick>${T('Choose a goal')}</button>` : '';
  const k = S.goal.k, g = GOALS[k], v = g.v(), n = goalStars(k), mx = Math.max(...g.n) * (g.less ? 1.5 : 1), at = x => Math.min(100, x / mx * 100);
  return `${head}<div class="goal" title="${goalNumbers(k)}. ${T('Every star is worth {n} points at the end.', { n: STAR_PTS })}">${ICON(STRAT_ICON[g.s])}<div><b>${goalText(k, g.n[0])}</b><small>${T(g.h)}</small></div></div>
    <div class="goalbar${g.less ? ' less' : ''}"><i style="width:${at(v)}%"></i>${g.n.map(x => `<u style="left:${at(x)}%"></u>`).join('')}</div>
    <div class="goalline">${stars(g.less || g.end ? n : S.goal.paid)}<span>${T('Now {v}.', { v })} ${goalNumbers(k)}.${g.less || g.end ? ' ' + T('Counted in winter.') : ''}</span></div>${S.stars ? total : ''}`;
}
function goalChip() {   // the goal in short, always in view in the header; the box in the side panel (or the info sheet on a phone) has the rest
  const g = GOALS[S.goal.k], v = g.v(), n = goalStars(), next = g.less || g.end ? '' : '/' + (g.n.find(x => v < x) || g.n[1]);
  return `<button class="chip goalc" data-sheet="1" title="${goalText(S.goal.k, g.n[0])}">${stars(g.less || g.end ? n : S.goal.paid)} <span>${T('Goal')} ${v}${next}</span></button>`;
}
function goalModal() {
  const lead = deckStrat()[0].s;
  return `<h2>${T('Choose a goal for this decade')}</h2><p>${T('A goal has two stars. Every star is worth {n} points at the end and makes its strategy grow faster. You lose nothing if you miss it.', { n: STAR_PTS })}</p>
    <div class="choices">${S.goalOpts.map(k => { const g = GOALS[k]; return `<button class="pick goalpick" data-goal="${k}"><span class="strattag">${ICON(STRAT_ICON[g.s])}${T(STRATS[g.s].name)}</span><h4>${goalText(k, g.n[0])}</h4><p>${T(g.h)}</p><p class="nums"><span><span class="stars"><b>★</b></span> ${goalStep(g, 0)}</span><span><span class="stars"><b>★</b><b>★</b></span> ${goalStep(g, 1)}</span></p>${g.s === lead ? `<p class="tag">${T('Fits your deck')}</p>` : ''}</button>`; }).join('')}</div>`;
}
function goalResult(h) {   // in the winter review
  if (!h.goal || !GOALS[h.goal]) return '';
  return `<p class="goalres">${stars(h.stars || 0)} ${T(h.stars ? 'Goal: {g}. +{n} points.' : 'Goal missed: {g}. The next decade brings a new one.', { g: goalText(h.goal, GOALS[h.goal].n[Math.max(0, (h.stars || 1) - 1)]), n: (h.stars || 0) * STAR_PTS })}</p>`;
}

// ---- the strategies ----
function levelLine(s) {   // "12 of 24 points to level 2"
  const l = trackLv(s), p = trackPts(s);
  return l >= LEVEL_AT.length ? T('Level {n}, complete', { n: l }) : T('{p} of {n} points to level {l}', { p, n: LEVEL_AT[l], l: l + 1 });
}
function stratBox() {
  if (S.practice || !STRAT_KEYS.some(s => trackPts(s))) return '';
  return `<h3>${T('Your strategies')}</h3><p class="mute">${T('Every card you play makes its strategy grow. Click for the rewards.')}</p>${STRAT_KEYS.map(s => {
    const l = trackLv(s), p = trackPts(s), a = l ? LEVEL_AT[l - 1] : 0, b = LEVEL_AT[l];
    return `<button class="track" data-strat="${s}" title="${levelLine(s)}">${ICON(STRAT_ICON[s])}<span class="tn">${T(STRATS[s].name)}</span><span class="pips">${LEVEL_AT.map((n, i) => `<i class="${i < l ? 'on' : ''}"><u style="width:${i < l ? 100 : i === l ? Math.round((p - a) / (b - a) * 100) : 0}%"></u></i>`).join('')}</span></button>`;
  }).join('')}`;
}
function stratModal(hl) {
  return `<h2>${T('Your strategies')}</h2><p>${T('Every card you play gives its strategy 1 point, or 3 if it stays on the map for good. Goals give 2 points a star. At {a}, {b} and {c} points you gain something for the rest of the run. One run is enough to finish one or two strategies.', { a: LEVEL_AT[0], b: LEVEL_AT[1], c: LEVEL_AT[2] })}</p>
    <div class="tracks">${STRAT_KEYS.map(s => { const l = trackLv(s); return `<section class="${s === hl ? 'hl' : ''}"><h4>${ICON(STRAT_ICON[s])}${T(STRATS[s].name)}</h4><small>${levelLine(s)}</small><ol>${PERKS[s].map(([n, t], i) => `<li class="${i < l ? 'on' : i === l ? 'next' : ''}"><b>${T(n)}</b>${T(t)}</li>`).join('')}</ol></section>`; }).join('')}</div>
    <div class="modalfoot"><span></span><button class="primary" data-act="close">${T('Close')}</button></div>`;
}

// ---- the forest this winter ----
const AGE_NAMES = ['Young', 'Middle-aged', 'Old'];
function ecoAdvice(share) {   // one sentence: what the forest has too much or too little of
  const d = share.map((v, i) => v - MIX[i]), i = d.map(Math.abs).indexOf(Math.max(...d.map(Math.abs)));
  if (Math.abs(d[i]) < .06) return T('A good mix. Keep it this way.');
  if (d[0] < -.05 && (i === 0 || d[2] > 0)) return T('Too little young forest. Burn on purpose, or let a remote fire burn.');
  if (d[0] > .05) return T('Much has burned. Protect the older forest for now.');
  if (d[2] < -.05) return T('Old forest is scarce. It needs time without fire.');
  return T(d[1] < 0 ? 'Few middle-aged stands. Young forest needs time to grow up.' : 'Much of the forest has the same age. A few fires in the right places would vary it.');
}
function forestBox() {
  if (S.practice || S.winter || S.over) return '';
  const f = ecoForecast(), extra = [f.tend ? T('Planned fire: +{n}.', { n: f.tend }) : '', f.clear ? T('Fuel breaks: −{n}.', { n: f.clear }) : ''].filter(Boolean).join(' ');
  return `<h3>${ICON('tree')} ${T('Your forest this winter')}</h3><div class="ages" title="${T('The white line is the best share: 25% young, 35% middle-aged and 40% old.')}">${f.share.map((v, i) => `<span>${T(AGE_NAMES[i])}</span><div class="agebar"><i style="width:${v * 100 / .8}%;background:${AGE_C[i]}"></i><u style="left:${MIX[i] * 100 / .8}%"></u></div><b>${Math.round(v * 100)}%</b>`).join('')}</div>
    <p class="mute">${ecoAdvice(f.share)} ${extra} ${T('Ecosystem health if nothing else burns: {n}.', { n: f.score })}</p>`;
}

// ---- the winter review: one reason per score ----
function whyLines(h, prev) {
  const land = h.young + h.mid + h.old, L = h.lost || {}, src = { town: 'fire in homes −{n}', smoke: 'smoke −{n}', crew: 'a lost crew −{n}' };
  const comm = Object.keys(src).filter(k => L[k]).sort((a, b) => L[b] - L[a]).map(k => T(src[k], { n: Math.round(L[k]) })).join(', ');
  const eco = [ecoAdvice([h.young, h.mid, h.old].map(v => v / land)), h.tend ? T('Planned fire added {n}.', { n: h.tend }) : '', h.clear ? T('Fuel breaks cost {n}.', { n: Math.round(150 * h.clear / land) }) : ''].filter(Boolean).join(' ');
  const up = prev && h.clim > prev.clim;
  const clim = h.peat ? T('{n} km² of peat burned. Peat holds the most carbon.', { n: h.peat }) : h.crown ? T('{n} km² burned as crown fire, which releases a lot of carbon.', { n: h.crown }) : up ? T('Growing forest took carbon back up.') : h.wild ? T('Only surface fires and small losses.') : T('No carbon was lost to wildfire.');
  return `<ul class="why">${[['house', comm ? T('Lost to {l}.', { l: comm }) : T('Nothing hurt the communities.')], ['tree', eco], ['heat', clim]].map(([i, t]) => `<li>${ICON(i)}<span>${t}</span></li>`).join('')}</ul>`;
}

// ---- the end screen ----
function scoreSplit(s) {
  return `<div class="split"><span>${T('Land and people')} <b>${s.land}</b>/900</span><span>+</span><span>${T('Goals')} <b>${s.goals}</b>/100</span><span class="mute">${stars(Math.min(S.stars || 0, STARS_MAX), 0)} ${T('{n} stars', { n: S.stars || 0 })}</span></div>`;
}
// a code holds the region, the land and the climate level: M12345, or M12345-2 at level 2. C12345 is a classroom run
const codeText = () => classroom() ? 'C' + S.code : `${{ easy: 'S', medium: 'M', hard: 'L' }[S.diff]}${S.code}${S.lvl ? '-' + S.lvl : ''}`;
function readCode(s) {
  const c = s.trim().toUpperCase().match(/^C\s*(\d{1,8})$/); if (c && +c[1]) return classRun(+c[1]);
  const m = s.trim().toUpperCase().match(/^([SML])?\s*(\d{1,8})(?:-(\d))?$/); if (!m || !+m[2]) return null;
  return { diff: { S: 'easy', M: 'medium', L: 'hard' }[m[1] || 'M'], code: +m[2], lvl: Math.min(LEVELS.length, +(m[3] || 0)) };
}
function codeLine() {
  if (S.code == null) return '';
  return `<p class="codeline">${S.daily ? T('This was today\'s landscape.') : T('Landscape code: {c}.', { c: `<b>${codeText()}</b>` })} ${T('Anyone who enters it in the menu gets the same land, weather and card offers.')}</p>`;
}

// ---- the start menu ----
function levelPicker(open, cur) {   // climate levels: only once a first century is finished
  if (open < 1) return '';
  return `<div class="lvls"><span>${T('Climate level')}</span>${Array.from({ length: LEVELS.length + 1 }, (_, n) => `<button data-lvl="${n}" class="${n === cur ? 'cur' : ''}" ${n > open ? 'disabled' : ''} title="${n > open ? T('Score {n} on level {l} to open this one.', { n: LEVEL_UP, l: open }) : n ? T(LEVELS[n - 1][1]) : T('The normal game.')}">${n}</button>`).join('')}</div>
    <p class="lvltext">${cur ? LEVELS.slice(0, cur).map(([n, t]) => `<b>${T(n)}.</b> ${T(t)}`).join(' ') : T('Level 0 is the normal game. Every level adds one rule.')}</p>`;
}
function moreWays(daily) {
  const t = todayCode(), d = daily && daily.code === t ? daily.score : 0;
  return `<details class="pick more classpick"><summary><h4>${ICON('flag')}${T('Play the same landscape as others')}</h4></summary><p>${T('Everyone who plays it gets the same land, weather and card offers, so you can compare scores with friends or a class.')}</p>
    <div class="codes"><button data-act="daily">${T('Landscape of today')}${d ? `<small>${T('Your best: {n}', { n: d })}</small>` : ''}</button><label><span>${T('Code')}</span><input id="codeInput" maxlength="12" autocapitalize="characters" autocomplete="off" placeholder="M12345" aria-label="${T('Landscape code')}"></label><button data-act="code">${T('Play')}</button></div></details>`;
}

// ---- the classroom mode ----
// Five rounds, a small region, and after every round one question to talk about. The whole class can type the same code.
const classRun = code => ({ diff: 'easy', lvl: 0, code, rounds: CLASS_ROUNDS });
const CLASS_Q = [
  ['Which fires did you fight, and which did you leave? What did that cost, and what did it bring?', 'Crews and aircraft are limited, so fire agencies decide fire by fire. A remote fire that burns under watch makes room for young forest. A fire near homes is fought at once.', 'forest'],
  ['Some fires survive the winter under the snow. Where on your map could that happen again, and what could you do about it?', 'Peat is partly decayed plant material. When it is dry, fire smoulders in it for months, even under snow. Wet peat hardly burns, so rewetting it helps.', 'zombie'],
  ['Compare the young, middle-aged and old forest. What would happen if every fire were put out for fifty years?', 'Almost everything would grow old at the same time and fuel would pile up. The next fire is then harder to stop. A patchwork of ages slows fire down and gives a home to more species.', 'mosaic'],
  ['Summers are getting hotter. What changed in the fires, and what did you change in your plan?', 'Hot, dry weather dries out the fuel, so fires start more easily, spread faster and climb into the crowns. Preparing in spring becomes worth more.', 'climate'],
  ['Compare your three scores with another group on the same land. What would you tell the people who look after it after you?', 'There is no single best plan. Safe homes, a mixed forest and stored carbon pull in different directions, and the weakest of the three counts most.', 'carbon']
];
function classBox(r) {
  const q = classroom() && CLASS_Q[r - 1]; if (!q) return '';
  return `<div class="classq"><h4>${ICON('crew')}${T('Talk about it')}</h4><p>${T(q[0])}</p><details><summary>${T('What fire science says')}</summary><p>${T(q[1])}</p></details></div>`;
}
function classCard(code) {   // on the start menu
  return `<details class="pick classpick"><summary><h4>${ICON('book')}${T('Classroom')}</h4><span>${T('5 rounds, with a question to discuss after each')}</span></summary><p>${T('5 rounds on a small map, from {a} to {b}, with a question to discuss after each round. Everyone who types the same code gets the same land and weather.', { a: START_YEAR, b: START_YEAR + CLASS_ROUNDS * 10 })}</p>
    <div class="codes"><label><span>${T('Class code')}</span><input id="classCode" maxlength="9" value="C${code}" autocapitalize="characters" autocomplete="off" aria-label="${T('Class code')}"></label><button class="primary" data-act="class">${T('Start')}</button></div></details>`;
}
