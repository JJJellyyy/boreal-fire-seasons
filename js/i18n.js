// ---------- Boreal Fire Seasons: languages ----------
// English is written directly in the code. Every other language lives in js/lang/<code>.js and fills I18N[code].
// T('English text', { n: 3 }) returns the translation (or the English) with {n} filled in.
// applyLang() copies translated names and texts over the game data (cards, field notes, allies, ...).
const LANGS = { en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch', it: 'Italiano', zh: '中文', sv: 'Svenska', nb: 'Norsk', da: 'Dansk', ru: 'Русский' };
const I18N = {};
let touchSwap = null;   // set by js/lang/extra.js on touch screens
let LANG = (() => {
  try { const v = JSON.parse(localStorage.getItem('bfs-lang')); if (v && LANGS[v]) return v; } catch (e) { }
  const nav = (navigator.language || 'en').toLowerCase().slice(0, 2);
  return { no: 'nb', nn: 'nb' }[nav] || (LANGS[nav] ? nav : 'en');
})();
function T(s, vars) {
  const d = I18N[LANG];
  let r = (d && d.ui && d.ui[s]) || (touchSwap ? touchSwap(s) : s);
  if (vars) r = String(r).replace(/\{(\w+)\}/g, (m, k) => vars[k] !== undefined ? vars[k] : m);
  return r;
}
function setLang(code) {
  try { localStorage.setItem('bfs-lang', JSON.stringify(code)); } catch (e) { }
  location.reload();
}
function applyLang() {
  document.documentElement.lang = LANG === 'zh' ? 'zh-Hans' : LANG;
  document.documentElement.classList.toggle('cjk', LANG === 'zh'); document.documentElement.classList.toggle('cyr', LANG === 'ru');   // VT323 has no Cyrillic: Russian falls back to PT Sans Narrow, a compact font made for Cyrillic
  const d = I18N[LANG];
  // static page text: <el data-t>English</el> and title/aria-label via data-tt
  const page = () => {
    document.querySelectorAll('[data-t]').forEach(e => { e.dataset.t = e.dataset.t || e.textContent; e.textContent = T(e.dataset.t); });
    document.querySelectorAll('[data-tt]').forEach(e => { const k = e.dataset.tt || e.title; e.dataset.tt = k; e.title = T(k); if (e.hasAttribute('aria-label')) e.setAttribute('aria-label', T(k)); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', page); else page();
  if (!d || LANG === 'en') return;
  const put = (obj, tr, fields) => { if (!tr) return; for (const k in tr) if (obj[k]) fields.forEach((f, i) => { if (tr[k][i] != null && tr[k][i] !== '') obj[k][f] = tr[k][i]; }); };
  put(CARDS, d.cards, ['name', 'text', 'fact']);
  put(FT, d.ft, ['name', 'desc']);
  put(BOSSES, d.bosses, ['name', 'text']);
  put(ALLIES, d.allies, ['name', 'role', 'text']);
  if (d.notes) for (const k in d.notes) if (NOTES[k]) { const [t, x, c] = d.notes[k]; NOTES[k] = [t || NOTES[k][0], x || NOTES[k][1], NOTES[k][2], c || NOTES[k][3]]; if (!NOTES[k][3]) NOTES[k].length = 3; }
  if (d.howto) d.howto.forEach((h, i) => { if (HOWTO[i]) HOWTO[i] = [h[0], String(h[1]).replace(/\{eco\}/g, ECO_MIN)]; });
  if (d.seasons) SEASONS.forEach((s, i) => { if (d.seasons[i]) s.name = d.seasons[i]; });
  if (d.practice) PRACTICE_SEASONS.forEach((s, i) => { if (d.practice[i]) s.name = d.practice[i]; });
  if (d.fwi) d.fwi.forEach((v, i) => FWI_N[i] = v);
  if (d.dirn) d.dirn.forEach((v, i) => DIRN[i] = v);
}
const lc = s => LANG === 'de' ? s : s.toLowerCase();   // German nouns keep their capital letter
