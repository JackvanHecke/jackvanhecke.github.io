/* Memor · Beheer
   Dashboard voor beheerders en zorgpersoneel van een rusthuis.
   Leest en schrijft rechtstreeks in Supabase (schema memor) met de inlog van
   de gebruiker; de regels in de database (RLS) bepalen wat iemand ziet.
   Geen externe scripts, geen cookies. De sessie staat in localStorage. */
(() => {
'use strict';
const SB = 'https://lpcyhwsxqrcxvttjscrd.supabase.co';
const PK = 'sb_publishable_fDP00HnZ-cU_t8eziCAzkA_8n0g0DCX';
const SKEY = 'memor.beheer.sessie';
const HKEY = 'memor.beheer.huis';

/* ── helpers ─────────────────────────────────────────────────────────────── */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const dk = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const daysAgo = k => Math.round((fromKey(dk(new Date())) - fromKey(k)) / 864e5);
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const sd = a => { if (a.length < 2) return null; const m = avg(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
const nl = (v, dg = 0) => v == null ? '–' : Number(v).toFixed(dg).replace('.', ',');
const MO = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const WDS = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
const short = k => { const d = fromKey(k); return `${d.getDate()} ${MO[d.getMonth()]}`; };
const monday = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const uidRand = () => crypto.getRandomValues(new Uint32Array(2)).join('');

/* ── Supabase zonder SDK ─────────────────────────────────────────────────── */
let sess = null;
try { sess = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { sess = null; }
const AUTH_NL = [
  [/invalid login credentials/i, 'E-mailadres of wachtwoord klopt niet.'],
  [/email not confirmed/i, 'Bevestig eerst je e-mailadres via de mail die je kreeg.'],
  [/already registered|already been registered/i, 'ALREADY'],
  [/rate limit|too many/i, 'Te veel pogingen. Wacht een paar minuten.'],
  [/password should be|weak password/i, 'Kies een sterker wachtwoord van minstens 12 tekens.'],
  [/valid email|invalid email/i, 'Dit e-mailadres klopt niet.'],
];
async function auth(path, body) {
  const r = await fetch(`${SB}/auth/v1/${path}`, { method: 'POST', headers: { apikey: PK, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const raw = j.msg || j.error_description || j.message || j.error || `Fout ${r.status}`;
    const hit = AUTH_NL.find(([re]) => re.test(raw));
    throw new Error(hit ? hit[1] : 'Inloggen lukte niet. Probeer het later opnieuw.');
  }
  return j;
}
function keep(j) {
  sess = { at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000 - 60000, email: j.user?.email, uid: j.user?.id };
  localStorage.setItem(SKEY, JSON.stringify(sess));
}
function drop() { sess = null; localStorage.removeItem(SKEY); }
async function token() {
  if (!sess) throw new Error('Niet ingelogd');
  if (Date.now() > sess.exp) {
    try { keep(await auth('token?grant_type=refresh_token', { refresh_token: sess.rt })); }
    catch (e) { drop(); boot(); throw new Error('Je sessie is verlopen. Log opnieuw in.'); }
  }
  return sess.at;
}
const DB_NL = [
  [/Alleen een beheerder/i, 'Alleen een beheerder kan dat.'],
  [/minstens één beheerder/i, 'Er moet minstens één beheerder blijven.'],
  [/duplicate key.*residents_home_id_code/i, 'Er is al een bewoner met deze code.'],
  [/row-level security|permission denied/i, 'Dat mag je niet met jouw rol.'],
  [/photo/i, 'De foto is te groot.'],
];
async function api(path, { method = 'GET', body, schema = 'memor', prefer, range } = {}) {
  if (DEMO) { if (range && !range.startsWith('0-')) return []; return demoApi(path, { method, body }); }
  const h = { apikey: PK, Authorization: `Bearer ${await token()}`, 'Accept-Profile': schema, 'Content-Profile': schema };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (prefer) h.Prefer = prefer;
  if (range) { h.Range = range; h['Range-Unit'] = 'items'; }
  const r = await fetch(`${SB}/rest/v1/${path}`, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  if (r.status === 401) { drop(); boot(); throw new Error('Je sessie is verlopen. Log opnieuw in.'); }
  const t = await r.text();
  let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
  if (!r.ok) {
    const raw = (j && (j.message || j.details || j.hint)) || `Fout ${r.status}`;
    const hit = DB_NL.find(([re]) => re.test(raw));
    throw new Error(hit ? hit[1] : raw);
  }
  return j;
}
const rpc = (fn, args = {}, schema = 'memor') => api(`rpc/${fn}`, { method: 'POST', body: args, schema });

/* ── demo: ?demo laat het dashboard zien met verzonnen bewoners, zonder inlog.
   Alles blijft in het geheugen van dit tabblad; er gaat niets naar de server. */
const DEMO = new URLSearchParams(location.search).has('demo');
const DEMO_PR = new URLSearchParams(location.search).get('demo') === 'praktijk';
const MEM = {};
function demoData() {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const id = () => 'd' + Math.floor(rnd() * 1e12).toString(36);
  const home = DEMO_PR ? { id: 'h1', name: 'Geheugenpraktijk Dr. Peeters (voorbeeld)', kind: 'praktijk' } : { id: 'h1', name: 'WZC De Linde (voorbeeld)', kind: 'rusthuis' };
  const goalOf = i => ['geheugen', 'beroerte', 'parkinson', 'scherp', 'geheugen', 'dementie', 'beroerte', 'parkinson', 'geheugen', 'scherp', 'dementie', 'beroerte', 'geheugen', 'parkinson'][i];
  const names = ['Maria', 'Jef', 'Rosa', 'Frans', 'Lisette', 'Gaston', 'Annie', 'Roger', 'Godelieve', 'Marcel', 'Jeanne', 'Albert', 'Simonne', 'Leon'];
  const katz = ['O', 'A', 'A', 'B', 'B', 'B', 'C', 'C', 'Cd', 'Cd', 'D', 'B', null, 'A'];
  const residents = names.map((n, i) => ({ id: 'r' + i, home_id: 'h1', code: DEMO_PR ? 'P' + (101 + i) : 'K' + (11 + i), label: n, unit: DEMO_PR ? null : i < 7 ? 'Zonnebloem' : 'Klaproos', katz: DEMO_PR ? null : katz[i], active: true,
    settings: DEMO_PR ? goalSettings(goalOf(i)) : {}, created_at: '' }));
  const questions = [
    { id: 'q1', home_id: 'h1', resident_id: null, kind: 'dag', prompt: 'Hoe voelt u zich vandaag?', options: ['Goed', 'Gaat wel', 'Niet goed'], answer: null, alert: 2, active: true, position: 0 },
    { id: 'q2', home_id: 'h1', resident_id: null, kind: 'dag', prompt: 'Hebt u goed geslapen?', options: ['Ja', 'Een beetje', 'Nee'], answer: null, alert: 2, active: true, position: 1 },
    { id: 'q3', home_id: 'h1', resident_id: null, kind: 'orientatie', prompt: 'Hoe heet het huis waar u nu woont?', options: ['De Linde', 'Ter Heide', 'Hof ter Beke'], answer: 0, alert: null, active: true, position: 2 },
  ];
  const sessions = [], notes = [];
  residents.forEach((r, i) => {
    const decline = i === 3 || i === 8, stop = i === 10, fresh = i === 12, mood = i === 5 || i === 8;
    const ability = .55 + rnd() * .35 - (['C', 'Cd', 'D'].includes(r.katz) ? .15 : 0);
    let n = 0;
    for (let d = 100; d >= 0; d--) {
      if (fresh && d > 9) continue;
      if (stop && d < 8) continue;
      if (rnd() < .2) continue;
      const late = decline && d < 12 ? .22 : 0;
      const p = Math.min(1, n / 5); n++;
      const rt = Math.round(520 - 80 * p + (1 - ability) * 260 + late * 900 + (rnd() - .5) * 90);
      const ordN = 6, ordT = +(ordN * (2.2 - .4 * p + (1 - ability) * 1.6 + late * 4) + rnd() * 2).toFixed(1);
      const memN = 3, memF = Math.max(0, Math.min(3, Math.round(3 * ability + (rnd() - .5) * 1.4 - late * 6)));
      const rts = [...Array(5)].map(() => rt + Math.round((rnd() - .5) * (120 + late * 600)));
      const cv = +(sd(rts) / avg(rts)).toFixed(3);
      const sc = Math.round(Math.max(0, Math.min(100, avg([Math.max(0, Math.min(100, 100 - (rt - 280) / 6.5)), Math.max(0, Math.min(100, 100 - (ordT / ordN - .9) * 30)), memF / memN * 100]))));
      const spanMax = Math.max(0, Math.round(3 + ability * 2.4 + p * .6 - late * 8 + (rnd() - .5) * 1.4));
      const day = dk(addDays(new Date(), -d));
      const a1 = mood && d < 10 ? (rnd() < .6 ? 2 : 1) : (rnd() < .7 ? 0 : rnd() < .8 ? 1 : 2);
      const ok = rnd() < (ability - late * 2.5);
      sessions.push({ id: id(), home_id: 'h1', resident_id: r.id, day, played_at: day + 'T09:' + pad(Math.floor(rnd() * 59)) + ':00Z', score: sc,
        data: { rt, rtCV: cv, rts, ordT, ordN, ordE: Math.round(rnd() * 2), memFirst: memF, mem: memF, memN, hour: 9, answers: [{ q: 'q1', a: a1, p: 'Hoe voelt u zich vandaag?', t: questions[0].options[a1] }], orN: 1, orOK: ok ? 1 : 0, ...(DEMO_PR ? { spanMax, spanOK: spanMax ? 1 + Math.round(rnd()) : 0, spanN: 2, goal: r.settings.goal } : {}) } });
    }
  });
  notes.push({ id: id(), home_id: 'h1', resident_id: 'r3', day: dk(addDays(new Date(), -5)), tags: ['Slecht geslapen'], body: '', author: 'u1', created_at: '' });
  notes.push({ id: id(), home_id: 'h1', resident_id: 'r8', day: dk(addDays(new Date(), -3)), tags: ['Nieuwe medicatie'], body: 'Start pijnstilling.', author: null, created_at: '' });
  const cards = [{ id: id(), home_id: 'h1', resident_id: 'r0', name: 'Lies', relation: 'Je kleindochter', hint: 'Ze rijdt elke zaterdag paard.', photo: null, created_at: '1' }, { id: id(), home_id: 'h1', resident_id: 'r0', name: 'Marc', relation: 'Je zoon', hint: 'Hij komt op zondag.', photo: null, created_at: '2' }];
  Object.assign(MEM, { homes: [home], staff: [{ home_id: 'h1', user_id: 'u1', role: 'beheerder', homes: { name: home.name, kind: home.kind } }], residents, questions, sessions, notes, cards,
    tablets: DEMO_PR ? residents.slice(0, 9).map((r, i) => ({ id: 't' + i, home_id: 'h1', resident_id: r.id, name: 'Gsm ' + r.label, pair_code: null, pair_expires: null, last_seen: new Date(Date.now() - (i + 1) * 5e6).toISOString(), created_at: '' }))
      : [{ id: 't1', home_id: 'h1', resident_id: null, name: 'Tablet Zonnebloem', pair_code: null, pair_expires: null, last_seen: new Date(Date.now() - 36e5).toISOString(), created_at: '' }] });
}
function demoApi(path, { method = 'GET', body } = {}) {
  const [tp, qs] = path.split('?'); const params = new URLSearchParams(qs || '');
  if (tp.startsWith('rpc/')) {
    const fn = tp.slice(4);
    if (fn === 'team') return [{ user_id: 'u1', email: 'demo@voorbeeld.be', role: 'beheerder', name: null }, { user_id: 'u2', email: 'zorg@voorbeeld.be', role: 'zorg', name: null }];
    if (fn === 'create_pair_code') { const c = 'DEMO' + Math.floor(1000 + Math.random() * 8999); MEM.tablets.push({ id: 't' + Date.now(), home_id: 'h1', resident_id: body.p_resident || null, name: body.p_name || 'Tablet', pair_code: c, pair_expires: new Date(Date.now() + 9e5).toISOString(), last_seen: null }); return c; }
    if (fn === 'add_staff') return false;
    throw new Error('In de demo kan dat niet.');
  }
  const rows = MEM[tp] || [];
  const filters = [...params].filter(([k]) => !['select', 'order'].includes(k));
  const match = r => filters.every(([k, v]) => { const [op, ...rest] = v.split('.'); const val = rest.join('.'); return op === 'eq' ? String(r[k]) === val : op === 'gte' ? String(r[k]) >= val : op === 'is' ? r[k] == null : true; });
  if (method === 'GET') {
    let out = rows.filter(match);
    if (tp === 'sessions' && (params.get('select') || '').includes('rt:data')) out = out.map(s => ({ resident_id: s.resident_id, day: s.day, played_at: s.played_at, score: s.score, rt: s.data.rt, cv: s.data.rtCV, ordT: s.data.ordT, ordN: s.data.ordN, memF: s.data.memFirst, mem: s.data.mem, memN: s.data.memN, ans: s.data.answers, orN: s.data.orN, orOK: s.data.orOK, hour: s.data.hour, span: s.data.spanMax, spanN: s.data.spanN }));
    if (tp === 'sessions') out.sort((a, b) => a.played_at < b.played_at ? -1 : 1);
    return JSON.parse(JSON.stringify(out));
  }
  if (method === 'POST') { const list = (Array.isArray(body) ? body : [body]).map(b => ({ id: 'n' + Math.random().toString(36).slice(2), created_at: new Date().toISOString(), active: true, settings: {}, tags: [], ...b, author: b.author ?? 'u1' })); MEM[tp].push(...list); return list; }
  if (method === 'PATCH') { rows.filter(match).forEach(r => Object.assign(r, body)); return null; }
  if (method === 'DELETE') { MEM[tp] = rows.filter(r => !match(r)); if (tp === 'residents') ['sessions', 'notes', 'cards', 'questions'].forEach(t => { MEM[t] = MEM[t].filter(x => MEM.residents.some(r => r.id === x.resident_id) || x.resident_id == null); }); return null; }
}
async function all(path) {
  let out = [], from = 0;
  for (;;) {
    const page = await api(path, { range: `${from}-${from + 999}` });
    out = out.concat(page || []);
    if (!page || page.length < 1000) break;
    from += 1000;
  }
  return out;
}

/* ── tooltip ─────────────────────────────────────────────────────────────── */
const TIP = $('#tip');
function showTip(html, x, y) {
  TIP.innerHTML = html; TIP.classList.remove('hidden');
  const r = TIP.getBoundingClientRect();
  let left = x + 14, top = y + 14;
  if (left + r.width > innerWidth - 8) left = x - r.width - 14;
  if (top + r.height > innerHeight - 8) top = y - r.height - 14;
  TIP.style.left = `${Math.max(8, left)}px`; TIP.style.top = `${Math.max(8, top)}px`;
}
const hideTip = () => TIP.classList.add('hidden');
document.addEventListener('scroll', hideTip, true);
// Elk element met data-tip krijgt een tooltip bij hover en bij focus.
document.addEventListener('pointermove', e => {
  const t = e.target.closest?.('[data-tip]');
  if (t) showTip(t.dataset.tip, e.clientX, e.clientY); else if (!e.target.closest?.('.chart')) hideTip();
});
document.addEventListener('focusin', e => {
  const t = e.target.closest?.('[data-tip]');
  if (t) { const r = t.getBoundingClientRect(); showTip(t.dataset.tip, r.right, r.top); }
});
document.addEventListener('focusout', hideTip);

/* ── signal levels: icon + word, never colour alone ──────────────────────── */
const LEVELS = {
  aandacht: { label: 'Aandacht', cls: 'crit', icon: '<svg viewBox="0 0 16 16"><path d="M8 1.5 15 14H1z" class="f-crit"/><path d="M8 6v4" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="12" r="1" fill="#fff"/></svg>' },
  opvolgen: { label: 'Opvolgen', cls: 'warn', icon: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" class="f-warn"/><path d="M8 4.5v4l2.5 1.5" stroke="#1a1712" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>' },
  stabiel: { label: 'Stabiel', cls: 'good', icon: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" class="f-good"/><path d="m5 8.2 2 2 4-4.2" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
  weinig: { label: 'Te weinig rondes', cls: 'none', icon: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" class="st-soft" stroke-width="1.6" fill="none" stroke-dasharray="2.5 2"/></svg>' },
};
const LEVEL_ORDER = ['aandacht', 'opvolgen', 'stabiel', 'weinig'];
const chip = lv => `<span class="chip ${lv}"><i>${LEVELS[lv].icon}</i>${LEVELS[lv].label}</span>`;
const KATZ = ['O', 'A', 'B', 'C', 'Cd', 'D'];
const KATZ_INFO = { O: 'O · zelfstandig', A: 'A · licht', B: 'B · matig', C: 'C · zwaar', Cd: 'Cd · zwaar, dementie', D: 'D · dementie, desoriëntatie' };
const GROUPS = [
  { id: 'licht', label: 'Licht (O, A)', cls: 's1', has: k => k === 'O' || k === 'A' },
  { id: 'matig', label: 'Matig (B)', cls: 's2', has: k => k === 'B' },
  { id: 'zwaar', label: 'Zwaar (C, Cd, D)', cls: 's3', has: k => k === 'C' || k === 'Cd' || k === 'D' },
];

/* ── analyse ──────────────────────────────────────────────────────────────
   Zelfde regels als de app: iedereen wordt alleen met zichzelf vergeleken.
   Rondes 1–3 zijn oefening; basislijn = ronde 4 tot 13; recent = laatste 7.
   Een metriek "zakt" als het recente gemiddelde ≥ 1,5 SD slechter is.
   Daarnaast: deelname, de dagvraag (antwoord dat aandacht vraagt) en de
   oriëntatievragen. Het resultaat is een signaal om naar te kijken, geen
   diagnose. Basislijn uit de laatste 180 dagen. */
/* ── doelen ──────────────────────────────────────────────────────────────
   Dezelfde doelen als in de app (index.html, GOALS). In een praktijk kiest de
   arts of therapeut per patiënt een doel; dat zet de spelletjes, de oriëntatie
   en de lengte op de standaard waarvoor het meeste bewijs is. Daarna kan het
   nog per spel worden aangepast. Bronnen nagekeken op 8 december 2026. */
const GOALS = {
  scherp: { t: 'Scherp blijven', who: 'gezonde ouderen', games: ['lamp', 'volgorde', 'rij'], orient: false, kort: false,
    src: 'Edwards e.a., 2017 (ACTIVE): snelheidstraining, 29% minder dementie na 10 jaar. Ngandu e.a., 2015 (FINGER): combinatie van training, beweging, voeding en vaatrisico hield het denken beter op peil.' },
  geheugen: { t: 'Mijn geheugen', who: 'geheugenklachten of MCI', games: ['rij', 'wie', 'volgorde', 'lamp'], orient: false, kort: false,
    src: 'Hill e.a., 2017 (American Journal of Psychiatry): bij MCI g = 0,35 op het denken, werkgeheugen 0,74, verbaal geheugen 0,42, geen effect op denksnelheid.' },
  dementie: { t: 'Dementie', who: 'milde tot matige dementie', games: ['wie', 'lamp'], orient: true, kort: true,
    src: 'Woods e.a., 2023 (Cochrane): cognitieve stimulatie, kleine winst. Bahar-Fuchs e.a., 2019 (Cochrane): training klein tot matig effect tegenover niets, niet tegenover andere activiteiten. Clare e.a., 1999: foutloos gezicht-naam leren.' },
  beroerte: { t: 'Na een beroerte', who: 'herstel na beroerte of hersenletsel', games: ['lamp', 'volgorde', 'rij'], orient: false, kort: false,
    src: 'Loetscher e.a., 2019 (Cochrane): alleen verdeelde aandacht verbeterde op korte termijn, lage kwaliteit; effect op dagelijks leven niet aangetoond. Gebruik vooral als meting van het herstel.' },
  parkinson: { t: 'Parkinson', who: 'ziekte van Parkinson', games: ['rij', 'volgorde', 'lamp'], orient: false, kort: false,
    src: 'Leung e.a., 2015 (Neurology): 7 RCT’s, 272 patiënten, g = 0,23 globaal, werkgeheugen 0,74, denksnelheid 0,31, planning 0,30. Let op: de lamp meet ook motoriek.' },
};
const GAMES = [['lamp', 'De lamp', 'denksnelheid'], ['volgorde', 'Getallen op volgorde', 'aandacht'], ['rij', 'Onthoud de rij', 'werkgeheugen'], ['wie', 'Wie is het?', 'geheugen voor mensen']];
function goalSettings(g, base = {}) {
  const G = GOALS[g]; if (!G) return { ...base, goal: null };
  return { ...base, goal: g, games: Object.fromEntries(GAMES.map(([k]) => [k, G.games.includes(k)])), orient: G.orient, length: G.kort ? 'kort' : 'normaal' };
}
const PR = () => H?.kind === 'praktijk';
const METRICS = [
  { id: 'score', label: 'dagscore', get: s => s.score, hi: true },
  { id: 'rt', label: 'reactietijd', get: s => s.rt || null, hi: false },
  { id: 'cv', label: 'wisselvalligheid van de reactie', get: s => s.cv != null ? s.cv * 100 : null, hi: false },
  { id: 'per', label: 'tijd per getal', get: s => s.ordN ? s.ordT / s.ordN : null, hi: false },
  { id: 'mem', label: '"Wie is het?" meteen juist', get: s => s.memN ? (s.memF ?? s.mem) / s.memN * 100 : null, hi: true },
  { id: 'span', label: 'langste rij onthouden', get: s => s.spanN ? s.span : null, hi: true },
];
function analyse(r) {
  const list = D.byRes.get(r.id) || [];
  const out = { level: 'weinig', reasons: [], n: list.length, flags: [] };
  const last7 = list.filter(s => daysAgo(s.day) < 7).length;
  const prev14 = list.filter(s => { const a = daysAgo(s.day); return a >= 7 && a < 21; }).length;
  out.last7 = last7; out.prev14 = prev14;
  out.recent = avg(list.filter(s => daysAgo(s.day) < 7).map(s => s.score));
  out.last = list.length ? list[list.length - 1].day : null;
  if (list.length >= 15) {
    const base = list.slice(3, Math.min(13, list.length - 7)), rec = list.slice(-7);
    for (const m of METRICS) {
      const b = base.map(m.get).filter(v => v != null), c = rec.map(m.get).filter(v => v != null);
      if (b.length < 5 || c.length < 4) continue;
      const bs = sd(b) || 1e-9, z = (avg(c) - avg(b)) / bs, worse = m.hi ? z < 0 : z > 0;
      if (worse && Math.abs(z) >= 1.5) out.flags.push(m.label);
    }
  }
  // Dagvraag: de laatste 5 antwoorden op vragen met een "aandacht"-antwoord.
  const ans = [];
  for (let i = list.length - 1; i >= 0 && ans.length < 5; i--) {
    for (const a of list[i].ans || []) {
      const q = D.qById.get(a.q);
      if (q && q.kind === 'dag' && q.alert != null && ans.length < 5) ans.push({ hit: a.a === q.alert, q, a });
    }
  }
  out.mood = ans.length >= 3 ? ans.filter(x => x.hit).length : 0;
  const orl = list.filter(s => daysAgo(s.day) < 14 && s.orN);
  const orN = orl.reduce((x, s) => x + s.orN, 0), orOK = orl.reduce((x, s) => x + (s.orOK || 0), 0);
  out.or = orN >= 4 ? orOK / orN : null; out.orN = orN; out.orOK = orOK;
  const drop = prev14 >= 4 && last7 === 0, dip = prev14 >= 4 && last7 <= 1;
  const F = out.flags.length;
  if (F) out.reasons.push(`Aanhoudend lager dan het eigen begin: ${out.flags.join(', ')}.`);
  if (out.mood >= 2) out.reasons.push(`Dagvraag: ${out.mood} van de laatste ${ans.length} antwoorden vragen aandacht.`);
  if (drop) out.reasons.push(`Speelde de laatste 7 dagen niet (de 2 weken ervoor ${prev14} keer).`);
  else if (dip) out.reasons.push(`Speelt minder: ${last7} keer in 7 dagen, de 2 weken ervoor ${prev14} keer.`);
  if (out.or != null && out.or < .5) out.reasons.push(`Oriëntatievragen: ${orOK} van ${orN} meteen juist (14 dagen).`);
  if (F >= 2 || (F >= 1 && (out.mood >= 2 || dip)) || out.mood >= 3 || drop) out.level = 'aandacht';
  else if (F === 1 || out.mood >= 2 || dip || (out.or != null && out.or < .5)) out.level = 'opvolgen';
  else if (list.length >= 15) out.level = 'stabiel';
  if (out.level === 'weinig') out.reasons.push(`${list.length} van de 15 rondes die nodig zijn voor een eigen basislijn.`);
  return out;
}

/* ── state ───────────────────────────────────────────────────────────────── */
let H = null;           // { id, name, role }
let HOMES = [];
let D = null;           // geladen gegevens van het huis
let VIEW = { tab: 'overzicht', res: null, unit: '' };
const isAdmin = () => H?.role === 'beheerder';
const ROOT = $('#root');

async function load() {
  const since = dk(addDays(new Date(), -180));
  const sel = 'resident_id,day,played_at,score,rt:data->rt,cv:data->rtCV,ordT:data->ordT,ordN:data->ordN,memF:data->memFirst,mem:data->mem,memN:data->memN,ans:data->answers,orN:data->orN,orOK:data->orOK,hour:data->hour,span:data->spanMax,spanN:data->spanN';
  const [residents, sessions, notes, questions] = await Promise.all([
    api(`residents?home_id=eq.${H.id}&select=*&order=label`),
    all(`sessions?home_id=eq.${H.id}&day=gte.${since}&select=${sel}&order=played_at.asc`),
    api(`notes?home_id=eq.${H.id}&day=gte.${dk(addDays(new Date(), -60))}&select=*&order=day.desc,created_at.desc`),
    api(`questions?home_id=eq.${H.id}&select=*&order=kind,position,created_at`),
  ]);
  const byRes = new Map();
  for (const s of sessions) {
    if (!byRes.has(s.resident_id)) byRes.set(s.resident_id, new Map());
    byRes.get(s.resident_id).set(s.day, s); // laatste ronde van de dag telt
  }
  const flat = new Map([...byRes].map(([k, m]) => [k, [...m.values()].sort((a, b) => a.day < b.day ? -1 : 1)]));
  D = { residents, sessions, notes, questions, byRes: flat, qById: new Map(questions.map(q => [q.id, q])) };
  D.an = new Map(residents.map(r => [r.id, analyse(r)]));
}
const activeRes = () => D.residents.filter(r => r.active && (!VIEW.unit || (r.unit || '') === VIEW.unit));
const units = () => [...new Set(D.residents.map(r => r.unit || '').filter(Boolean))].sort();

/* ── charts (SVG, met hover en tabelweergave) ────────────────────────────── */
function tableView(head, rows) {
  return `<details class="tv"><summary>Als tabel</summary><div class="tablewrap"><table><thead><tr>${head.map((h, i) => `<th${i ? ' class="r"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${i ? ' class="r num"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}
const legend = items => `<div class="legend">${items.map(i => `<span>${i.icon ? `<i class="chip-i">${i.icon}</i>` : `<i class="${i.line ? 'line ' : ''}bg-${i.cls}"></i>`}${esc(i.label)}</span>`).join('')}</div>`;

// Horizontale gestapelde balken: rijen × segmenten (aantallen).
function stackBars(rows, segs, { names } = {}) {
  const W = 640, rowH = 34, gap = 14, left = 150, right = 40;
  const max = Math.max(1, ...rows.map(r => segs.reduce((x, s) => x + (r.v[s.id] || 0), 0)));
  const H = rows.length * (rowH + gap) + 26;
  const sx = v => v / max * (W - left - right);
  let out = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gestapelde balken">`;
  // rasterlijnen op hele aantallen
  const step = max <= 5 ? 1 : max <= 12 ? 2 : max <= 30 ? 5 : 10;
  out += '<g class="grid">';
  for (let v = 0; v <= max; v += step) out += `<line x1="${left + sx(v)}" x2="${left + sx(v)}" y1="0" y2="${H - 22}"/><text x="${left + sx(v)}" y="${H - 6}" text-anchor="middle">${v}</text>`;
  out += '</g>';
  rows.forEach((r, i) => {
    const y = i * (rowH + gap);
    out += `<text x="${left - 12}" y="${y + rowH / 2 + 4}" text-anchor="end" class="lbl">${esc(r.label)}</text>`;
    let x = left;
    const total = segs.reduce((t, s) => t + (r.v[s.id] || 0), 0);
    segs.forEach(s => {
      const v = r.v[s.id] || 0; if (!v) return;
      const w = Math.max(sx(v) - 2, 2);
      const who = names?.[r.id]?.[s.id] || [];
      const tip = `<b>${esc(r.label)} · ${esc(s.label)}</b><br>${v} ${v === 1 ? 'bewoner' : 'bewoners'}${who.length ? `<br>${esc(who.slice(0, 6).join(', '))}${who.length > 6 ? ` en ${who.length - 6} meer` : ''}` : ''}`;
      out += `<rect x="${x}" y="${y}" width="${w}" height="${rowH}" rx="4" class="${s.hatch ? 'hatch' : 'f-' + s.cls}" data-tip="${esc(tip)}" tabindex="0"/>`;
      if (w > 22) out += `<text x="${x + w / 2}" y="${y + rowH / 2 + 4}" text-anchor="middle" class="inlbl ${s.ink}" pointer-events="none">${v}</text>`;
      x += w + 2;
    });
    out += `<text x="${x + 6}" y="${y + rowH / 2 + 4}" class="lbl num">${total}</text>`;
  });
  return `<div class="chart">${out}</svg></div>`;
}

// Lijnen over weken of dagen; één y-as. series: [{label, cls, values:[n|null]}]
function lineChart(xLabels, series, { min = 0, max = 100, unit = '', band, height = 240, fmt = v => nl(v) } = {}) {
  const W = 640, Hh = height, l = 40, r = 96, t = 12, b = 28;
  const n = xLabels.length;
  const sx = i => l + (n <= 1 ? 0 : i / (n - 1) * (W - l - r));
  const sy = v => t + (1 - (v - min) / (max - min || 1)) * (Hh - t - b);
  let o = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Lijngrafiek">`;
  const ticks = 4;
  o += '<g class="grid">';
  for (let i = 0; i <= ticks; i++) { const v = min + (max - min) * i / ticks; o += `<line x1="${l}" x2="${W - r}" y1="${sy(v)}" y2="${sy(v)}"/><text x="${l - 8}" y="${sy(v) + 4}" text-anchor="end">${fmt(v)}</text>`; }
  o += '</g>';
  if (band) o += `<rect x="${l}" y="${sy(band.hi)}" width="${W - l - r}" height="${Math.max(0, sy(band.lo) - sy(band.hi))}" class="f-s1" opacity=".1"/><text x="${W - r + 6}" y="${sy(band.hi) + 12}" class="small">${esc(band.label)}</text>`;
  const every = Math.ceil(n / 8);
  xLabels.forEach((x, i) => { if (i % every === 0 || i === n - 1) o += `<text x="${sx(i)}" y="${Hh - 8}" text-anchor="middle">${esc(x)}</text>`; });
  o += `<line class="base" x1="${l}" x2="${W - r}" y1="${Hh - b}" y2="${Hh - b}"/>`;
  const ends = [];
  for (const s of series) {
    let d = '', pen = false;
    s.values.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`; pen = true; });
    o += `<path d="${d}" fill="none" class="st-${s.cls}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    s.values.forEach((v, i) => { if (v != null && (s.values[i - 1] == null && s.values[i + 1] == null)) o += `<circle cx="${sx(i)}" cy="${sy(v)}" r="4" class="f-${s.cls} ring" stroke-width="2"/>`; });
    s.marks?.forEach(i => { if (s.values[i] != null) o += `<circle cx="${sx(i)}" cy="${sy(s.values[i])}" r="5" class="f-crit ring" stroke-width="2"/>`; });
    let li = s.values.length - 1; while (li >= 0 && s.values[li] == null) li--;
    if (li >= 0) ends.push({ y: sy(s.values[li]), label: s.label, x: sx(li) });
  }
  // directe labels aan het eind, zonder overlap
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
  if (series.length > 1) ends.forEach(e => { o += `<text x="${W - r + 8}" y="${e.y + 4}" class="lbl">${esc(e.label)}</text>`; });
  o += `<line class="xh hidden st-axis" y1="${t}" y2="${Hh - b}" stroke-width="1"/>`;
  o += `<rect class="hit" x="${l}" y="0" width="${W - l - r}" height="${Hh}"/>`;
  const id = 'c' + uidRand();
  CHART_DATA[id] = { xLabels, series, sx, n, l, r, W, unit, fmt };
  return `<div class="chart" data-line="${id}">${o}</svg></div>`;
}
const CHART_DATA = {};
document.addEventListener('pointermove', e => {
  const c = e.target.closest?.('[data-line]'); if (!c) return;
  const d = CHART_DATA[c.dataset.line]; if (!d) return;
  const svg = c.querySelector('svg'), pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  if (p.x < d.l - 10 || p.x > d.W - d.r + 10) { hideTip(); c.querySelector('.xh').classList.add('hidden'); return; }
  const i = Math.max(0, Math.min(d.n - 1, Math.round((p.x - d.l) / ((d.W - d.l - d.r) / Math.max(1, d.n - 1)))));
  const xh = c.querySelector('.xh'); xh.classList.remove('hidden'); xh.setAttribute('x1', d.sx(i)); xh.setAttribute('x2', d.sx(i));
  const rows = d.series.map(s => `<div class="row"><i class="bg-${s.cls}"></i>${esc(s.label)}: <b>${s.values[i] == null ? '–' : d.fmt(s.values[i]) + d.unit}</b></div>`).join('');
  showTip(`<b>${esc(d.xLabels[i])}</b>${rows}`, e.clientX, e.clientY);
});
document.addEventListener('pointerleave', () => { hideTip(); $$('.xh').forEach(x => x.classList.add('hidden')); }, true);

// Heatmap: bewoners × dagen, kleur = dagscore.
const heatCls = s => s < 40 ? 'h1' : s < 55 ? 'h2' : s < 70 ? 'h3' : s < 85 ? 'h4' : 'h5';
function heatmap(rows, days) {
  const cell = 18, gap = 3, left = 170, top = 26, W = left + days.length * (cell + gap) + 10, Hh = top + rows.length * (cell + gap) + 4;
  let o = `<svg viewBox="0 0 ${W} ${Hh}" width="${W}" role="img" aria-label="Deelname per bewoner per dag">`;
  days.forEach((k, j) => { const d = fromKey(k); if (d.getDay() === 1 || j === 0) o += `<text x="${left + j * (cell + gap)}" y="14">${d.getDate()} ${MO[d.getMonth()]}</text>`; });
  rows.forEach((r, i) => {
    const y = top + i * (cell + gap);
    o += `<text x="${left - 10}" y="${y + 13}" text-anchor="end" class="lbl">${esc(r.label)}</text>`;
    const m = new Map((D.byRes.get(r.id) || []).map(s => [s.day, s]));
    days.forEach((k, j) => {
      const s = m.get(k), x = left + j * (cell + gap);
      const d = fromKey(k), when = `${WDS[d.getDay()]} ${d.getDate()} ${MO[d.getMonth()]}`;
      if (s) o += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" class="f-${heatCls(s.score)}" data-tip="${esc(`<b>${esc(r.label)}</b><br>${when}: dagscore <b>${s.score}</b>`)}"/>`;
      else o += `<rect x="${x + 6}" y="${y + 6}" width="6" height="6" rx="3" class="f-none" data-tip="${esc(`<b>${esc(r.label)}</b><br>${when}: niet gespeeld`)}"/>`;
    });
  });
  return `<div class="chart heat">${o}</svg></div>`;
}

// 100%-kolommen per week voor de antwoorden op één dagvraag.
const DIV = { 2: ['d1', 'd5'], 3: ['d1', 'd3', 'd5'], 4: ['d1', 'd2', 'd4', 'd5'], 5: ['d1', 'd2', 'd3', 'd4', 'd5'] };
function answerColumns(q, weeks) {
  const opts = q.options, cls = DIV[opts.length];
  const W = 640, Hh = 230, l = 40, r = 10, t = 10, b = 28, n = weeks.length;
  const bw = Math.min(46, (W - l - r) / n - 10);
  let o = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Antwoorden per week">`;
  o += '<g class="grid">';
  [0, 25, 50, 75, 100].forEach(v => { const y = t + (1 - v / 100) * (Hh - t - b); o += `<line x1="${l}" x2="${W - r}" y1="${y}" y2="${y}"/><text x="${l - 8}" y="${y + 4}" text-anchor="end">${v}%</text>`; });
  o += '</g>';
  const rows = [];
  weeks.forEach((w, i) => {
    const x = l + (i + .5) * ((W - l - r) / n) - bw / 2;
    const counts = opts.map(() => 0);
    for (const r of activeRes()) for (const s of D.byRes.get(r.id) || []) {
      if (s.day < w.from || s.day > w.to) continue;
      for (const a of s.ans || []) if (a.q === q.id && counts[a.a] != null) counts[a.a]++;
    }
    const tot = counts.reduce((x, y) => x + y, 0);
    rows.push([w.label, ...counts.map(c => String(c))]);
    o += `<text x="${x + bw / 2}" y="${Hh - 8}" text-anchor="middle">${esc(w.label)}</text>`;
    if (!tot) { o += `<text x="${x + bw / 2}" y="${Hh - b - 8}" text-anchor="middle" class="small">–</text>`; return; }
    let y = Hh - b;
    counts.forEach((c, j) => {
      if (!c) return;
      const h = c / tot * (Hh - t - b);
      const tip = `<b>${esc(w.label)}</b><br>${esc(opts[j])}: <b>${c}</b> van ${tot} (${Math.round(c / tot * 100)}%)`;
      o += `<rect x="${x}" y="${y - h + 1}" width="${bw}" height="${Math.max(h - 2, 1)}" rx="3" class="f-${cls[j]}" data-tip="${esc(tip)}" tabindex="0"/>`;
      y -= h;
    });
  });
  return { svg: `<div class="chart">${o}</svg></div>`, rows };
}
function lastWeeks(n) {
  const out = [], m = monday(new Date());
  for (let i = n - 1; i >= 0; i--) { const a = addDays(m, -7 * i), e = addDays(a, 6); out.push({ from: dk(a), to: dk(e), label: `${a.getDate()} ${MO[a.getMonth()]}` }); }
  return out;
}

/* ── shell ───────────────────────────────────────────────────────────────── */
const MARK = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 1l3.6 14.4L38 20l-14.4 3.6L20 39l-3.6-15.4L1 20l15.4-4.6z" class="f-ink"/><circle cx="20" cy="20" r="8" class="f-accent"/></svg>';
const TABS = [['overzicht', 'Overzicht'], ['bewoners', 'Bewoners'], ['vragen', 'Vragen'], ['team', 'Tablets & team'], ['methode', 'Methode']];
function shell() {
  ROOT.innerHTML = `<header class="bar"><div class="wrap">
    <a class="mark" href="#overzicht">${MARK}Memor <span>Beheer</span></a>
    <nav class="tabs" aria-label="Onderdelen">${TABS.map(([id, t]) => `<button data-tab="${id}">${t}</button>`).join('')}</nav>
    <div class="who">${HOMES.length > 1 ? `<select id="home" aria-label="Huis">${HOMES.map(h => `<option value="${h.id}"${h.id === H.id ? ' selected' : ''}>${esc(h.name)}</option>`).join('')}</select>` : `<b>${esc(H.name)}</b>`}
      <span class="soft">${isAdmin() ? 'beheerder' : 'zorg'}</span><button class="btn ghost sm" id="out">Uitloggen</button></div>
  </div></header>${DEMO ? '<div class="demo wrap">Voorbeeld met verzonnen bewoners. Wijzigingen blijven alleen in dit tabblad.</div>' : ''}<main class="wrap" id="main" tabindex="-1"></main>`;
  $$('[data-tab]').forEach(b => b.addEventListener('click', () => go(b.dataset.tab)));
  $('#out').onclick = async () => { if (DEMO) { location.search = ''; return; } try { await fetch(`${SB}/auth/v1/logout`, { method: 'POST', headers: { apikey: PK, Authorization: `Bearer ${sess.at}` } }); } catch (e) {} drop(); boot(); };
  $('#home')?.addEventListener('change', async e => { H = HOMES.find(h => h.id === e.target.value); localStorage.setItem(HKEY, H.id); await refresh(); });
}
/* In een praktijk heten bewoners patiënten en tablets gsm's. In plaats van elke
   tekst twee keer te schrijven, vervangen we die woorden in de getoonde tekst
   (alleen tekstknopen en placeholders, nooit ingevulde waarden). */
const SWAP = [[/\bBewoners\b/g, 'Patiënten'], [/\bbewoners\b/g, 'patiënten'], [/\bBewoner\b/g, 'Patiënt'], [/\bbewoner\b/g, 'patiënt'], [/\bbewonerslijst\b/g, 'patiëntenlijst'],
  [/\brusthuis\b/g, 'praktijk'], [/\bRusthuis\b/g, 'Praktijk'], [/\bhuis\b/g, 'praktijk'], [/\bHuis\b/g, 'Praktijk'], [/\bTablets\b/g, 'Gsm’s'], [/\btablets\b/g, 'gsm’s'], [/\bTablet\b/g, 'Gsm'], [/\btablet\b/g, 'gsm'],
  [/\bKamer of code\b/g, 'Code'], [/\bKamer\b/g, 'Code'], [/\bkamernummer\b/g, 'code'], [/\bzorgpersoneel\b/gi, 'collega’s']];
function wording(el) {
  if (!PR() || !el) return;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { if (n.parentElement.closest('input,textarea,select option[value],.nowrap-data')) continue; let t = n.nodeValue; for (const [re, b] of SWAP) t = t.replace(re, b); if (t !== n.nodeValue) n.nodeValue = t; }
  el.querySelectorAll('[placeholder]').forEach(i => { let t = i.placeholder; for (const [re, b] of SWAP) t = t.replace(re, b); i.placeholder = t.replace('Zonnebloem', 'Maandag').replace('K12', 'P101'); });
}
async function refresh() { $('#main').innerHTML = '<p class="soft">Gegevens laden…</p>'; await load(); shell(); route(); }
function go(tab, res = null) { location.hash = res ? `${tab}/${res}` : tab; }
addEventListener('hashchange', () => { if (D) route(); });
function route() {
  const [tab, res] = (location.hash.slice(1) || 'overzicht').split('/');
  VIEW.tab = TABS.some(t => t[0] === tab) ? tab : 'overzicht'; VIEW.res = res || null;
  $$('[data-tab]').forEach(b => b.setAttribute('aria-current', b.dataset.tab === VIEW.tab ? 'page' : 'false'));
  hideTip();
  const main = $('#main');
  ({ overzicht, bewoners, vragen, team, methode })[VIEW.tab](main);
  wording(main); wording($('header.bar')); wording($('.demo'));
  main.focus({ preventScroll: true });
}
function unitFilter() {
  const u = units(); if (!u.length) return '';
  return `<div class="filters"><div><label for="unit">Afdeling</label><select id="unit"><option value="">Alle afdelingen</option>${u.map(x => `<option${x === VIEW.unit ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div></div>`;
}
function bindUnit() { $('#unit')?.addEventListener('change', e => { VIEW.unit = e.target.value; route(); }); }

/* ── Overzicht ───────────────────────────────────────────────────────────── */
function overzicht(main) {
  const res = activeRes();
  if (!D.residents.length) {
    main.innerHTML = `<div class="head"><div><h2>Overzicht</h2><p class="soft">${esc(H.name)}</p></div></div>
      <div class="empty"><p><b>Nog geen bewoners.</b></p><p>${isAdmin() ? 'Voeg eerst bewoners toe en koppel daarna een tablet.' : 'Een beheerder voegt de bewoners toe.'}</p>${isAdmin() ? '<button class="btn" data-goto="bewoners">Bewoners toevoegen</button>' : ''}</div>`;
    main.querySelector('[data-goto]')?.addEventListener('click', () => go('bewoners'));
    return;
  }
  const an = r => D.an.get(r.id);
  const count = lv => res.filter(r => an(r).level === lv).length;
  const played7 = res.filter(r => an(r).last7 > 0).length;
  const rounds7 = res.reduce((x, r) => x + an(r).last7, 0);
  const roundsPrev = res.reduce((x, r) => x + (D.byRes.get(r.id) || []).filter(s => { const a = daysAgo(s.day); return a >= 7 && a < 14; }).length, 0);

  // Signaal per Katz-profiel (rusthuis) of per doel (praktijk)
  const gOf = r => GOALS[r.settings?.goal] ? r.settings.goal : null;
  const kRows = (PR() ? [...Object.keys(GOALS), null] : [...KATZ, null]).map(k => {
    const rs = res.filter(r => (PR() ? gOf(r) : (r.katz || null)) === k);
    const v = {}, names = {};
    LEVEL_ORDER.forEach(lv => { const who = rs.filter(r => an(r).level === lv); v[lv] = who.length; names[lv] = who.map(r => r.label); });
    return { id: k || 'geen', label: k ? (PR() ? GOALS[k].t : KATZ_INFO[k]) : (PR() ? 'Geen doel' : 'Geen profiel'), v, names, n: rs.length };
  }).filter(r => r.n);
  const segs = [
    { id: 'aandacht', label: 'Aandacht', cls: 'crit', ink: 'ink-w' },
    { id: 'opvolgen', label: 'Opvolgen', cls: 'warn', ink: 'ink-d' },
    { id: 'stabiel', label: 'Stabiel', cls: 'good', ink: 'ink-w' },
    { id: 'weinig', label: 'Te weinig rondes', hatch: true, ink: 'ink-i' },
  ];
  const names = Object.fromEntries(kRows.map(r => [r.id, r.names]));

  // Weekgemiddelde per zorgzwaarte
  const weeks = lastWeeks(12);
  const groups = PR() ? Object.keys(GOALS).map(k => ({ k, n: res.filter(r => gOf(r) === k).length })).filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 3)
      .map((x, i) => ({ id: x.k, label: GOALS[x.k].t, cls: 's' + (i + 1), has: (_, r) => gOf(r) === x.k })) : GROUPS;
  const gSeries = groups.map(g => {
    const rs = res.filter(r => g.has(r.katz, r));
    return { label: g.label, cls: g.cls, n: rs.length, values: weeks.map(w => { const v = rs.flatMap(r => (D.byRes.get(r.id) || []).filter(s => s.day >= w.from && s.day <= w.to).map(s => s.score)); return v.length ? Math.round(avg(v)) : null; }) };
  }).filter(s => s.n && s.values.some(v => v != null));

  // Heatmap
  const days = [...Array(28)].map((_, i) => dk(addDays(new Date(), i - 27)));
  const sorted = [...res].sort((a, b) => LEVEL_ORDER.indexOf(an(a).level) - LEVEL_ORDER.indexOf(an(b).level) || a.label.localeCompare(b.label));

  // Wie vraagt aandacht
  const watch = sorted.filter(r => ['aandacht', 'opvolgen'].includes(an(r).level));

  const dq = D.questions.filter(q => q.kind === 'dag');
  main.innerHTML = `<div class="head"><div><h2>Overzicht</h2><p class="soft">${esc(H.name)} · ${res.length} ${res.length === 1 ? 'bewoner' : 'bewoners'}${VIEW.unit ? ` op ${esc(VIEW.unit)}` : ''}</p></div></div>
  ${unitFilter()}
  <div class="grid g4">
    <div class="tile"><div class="k">Speelden deze week</div><div class="v num">${played7} <small>van ${res.length}</small></div><div class="d">laatste 7 dagen</div></div>
    <div class="tile"><div class="k">Rondes deze week</div><div class="v num">${rounds7}</div><div class="d">week ervoor ${roundsPrev}</div></div>
    <div class="tile"><div class="k"><i class="chip-i">${LEVELS.aandacht.icon}</i>Aandacht</div><div class="v num">${count('aandacht')}</div><div class="d">meerdere signalen samen</div></div>
    <div class="tile"><div class="k"><i class="chip-i">${LEVELS.opvolgen.icon}</i>Opvolgen</div><div class="v num">${count('opvolgen')}</div><div class="d">één signaal</div></div>
  </div>
  <div class="grid g2 mt16">
    <section class="panel"><h3>${PR() ? 'Signaal per doel' : 'Signaal per zorgprofiel'}</h3><p class="sub">${PR() ? 'Het doel dat je per patiënt koos, en hoe het verloop ten opzichte van het eigen begin is.' : 'Katz-profiel van de bewoner, en hoe het verloop ten opzichte van het eigen begin is.'}</p>
      ${legend(segs.map(s => ({ label: s.label, icon: LEVELS[s.id].icon })))}
      ${stackBars(kRows, segs, { names })}
      ${tableView([PR() ? 'Doel' : 'Zorgprofiel', ...segs.map(s => s.label)], kRows.map(r => [r.label, ...segs.map(s => String(r.v[s.id] || 0))]))}
    </section>
    <section class="panel"><h3>Wie vraagt aandacht</h3><p class="sub">Geen diagnose: een reden om even langs te gaan, de zorgnotities te bekijken of het met het team te bespreken.</p>
      ${watch.length ? `<ul class="alerts">${watch.map(r => `<li><button data-res="${r.id}">${esc(r.label)}</button>${chip(an(r).level)}<span class="why">Kamer ${esc(r.code)}${PR() && gOf(r) ? ` · ${esc(GOALS[gOf(r)].t)}` : r.katz ? ` · Katz ${esc(r.katz)}` : ''} — ${esc(an(r).reasons.join(' '))}</span></li>`).join('')}</ul>` : '<p class="empty">Niemand op dit moment.</p>'}
    </section>
    <section class="panel"><h3>Gemiddelde dagscore per week, per ${PR() ? 'doel' : 'zorgzwaarte'}</h3><p class="sub">Laatste 12 weken${PR() ? ', de drie doelen met de meeste patiënten' : ''}. Elke groep is het gemiddelde van haar bewoners; vergelijk een groep met zichzelf, niet met de andere.</p>
      ${gSeries.length ? `${legend(gSeries.map(s => ({ label: `${s.label} · ${s.n}`, cls: s.cls, line: true })))}${lineChart(weeks.map(w => w.label), gSeries, { min: 0, max: 100 })}
      ${tableView(['Week', ...gSeries.map(s => s.label)], weeks.map((w, i) => [w.label, ...gSeries.map(s => s.values[i] == null ? '–' : String(s.values[i]))]))}` : `<p class="empty">${PR() ? 'Nog geen patiënten met een doel en rondes. Kies het doel bij Patiënten.' : 'Nog geen bewoners met een Katz-profiel en rondes. Vul het profiel in bij Bewoners.'}</p>`}
    </section>
    <section class="panel"><h3>Dagvraag</h3><p class="sub">Hoe bewoners de dagvraag beantwoordden, per week.</p>
      ${dq.length ? `<div class="filters"><div><label for="dq">Vraag</label><select id="dq">${dq.map(q => `<option value="${q.id}">${esc(q.prompt)}${q.active ? '' : ' (uit)'}</option>`).join('')}</select></div></div><div id="dqc"></div>` : `<p class="empty">Nog geen dagvragen. ${isAdmin() ? 'Voeg ze toe bij Vragen.' : ''}</p>`}
    </section>
  </div>
  <section class="panel mt16"><h3>Deelname, laatste 28 dagen</h3><p class="sub">Elke rij is een bewoner, gesorteerd op signaal. Donkerder = hogere dagscore; een stip = niet gespeeld.</p>
    <div class="legend"><span><i class="bg-h1"></i>&lt; 40</span><span><i class="bg-h2"></i>40–54</span><span><i class="bg-h3"></i>55–69</span><span><i class="bg-h4"></i>70–84</span><span><i class="bg-h5"></i>85+</span><span><i class="bg-none"></i>niet gespeeld</span></div>
    ${heatmap(sorted, days)}
    ${tableView(['Bewoner', 'Gespeeld (28 d)', 'Gem. dagscore'], sorted.map(r => { const l = (D.byRes.get(r.id) || []).filter(s => daysAgo(s.day) < 28); return [r.label, String(l.length), l.length ? String(Math.round(avg(l.map(s => s.score)))) : '–']; }))}
  </section>`;
  bindUnit();
  $$('[data-res]', main).forEach(b => b.addEventListener('click', () => go('bewoners', b.dataset.res)));
  const paintDQ = () => { const q = D.qById.get($('#dq').value); const w = lastWeeks(8); const c = answerColumns(q, w);
    $('#dqc').innerHTML = legend(q.options.map((o, j) => ({ label: o + (q.alert === j ? ' (aandacht)' : ''), cls: DIV[q.options.length][j] }))) + c.svg + tableView(['Week', ...q.options], c.rows); };
  if (dq.length) { $('#dq').addEventListener('change', paintDQ); paintDQ(); }
}

/* ── Methode ──────────────────────────────────────────────────────────────
   Hoe het dashboard een bewoner inschat, en waarop elke regel steunt. De uitleg
   per spel en per ontwerpkeuze staat één keer, in de app zelf (../#waarom).
   Bronnen nagekeken op 8 december 2026; de zin bij een bron zegt wat die studie
   vond, niet meer. */
const SRC = {
  goldberg: ['Goldberg e.a., 2015', 'Alzheimer’s & Dementia: Diagnosis, Assessment & Disease Monitoring', 'Wie een test herhaalt, scoort de eerste keren beter door oefening alleen. Daarom tellen de eerste 3 rondes niet mee.'],
  jt: ['Jacobson & Truax, 1991', 'Journal of Consulting and Clinical Psychology', 'Een verandering telt pas als ze groter is dan wat meetruis kan verklaren. Daarom een strenge drempel (1,5 standaardafwijking) op een gemiddelde over 7 rondes, niet op één dag.'],
  bielak: ['Bielak e.a., 2010', 'Neuropsychology', 'Wisselvalligheid in reactietijd was een vroege aanwijzing voor cognitieve achteruitgang vijf jaar later. Daarom volgen we ook hoeveel de vijf reactietijden van een ronde onderling verschillen.'],
  katz: ['Katz e.a., 1963', 'JAMA', 'De Katz-index meet zelfstandigheid in dagelijkse activiteiten. De Belgische zorgprofielen O tot D bouwen erop voort; we groeperen ze in licht, matig en zwaar.'],
  woods: ['Woods e.a., 2023', 'Cochrane Database of Systematic Reviews', 'Cognitieve stimulatie, met oriëntatie als vast onderdeel, geeft bij milde tot matige dementie waarschijnlijk een kleine winst in denken en welzijn.'],
  birch: ['Birch, 2012', 'Journal of the Optical Society of America A', 'Ongeveer 8% van de mannen van Europese afkomst ziet rood en groen moeilijk uit elkaar. Daarom staat bij elke status ook een teken en een woord.'],
};
const goalSrc = g => GOALS[g] ? `<b>${esc(GOALS[g].t)}</b><span class="soft small">voor ${esc(GOALS[g].who)}</span><p>${esc(GOALS[g].src)}</p>` : '<p class="soft">Zonder doel speelt de patiënt de vaste ronde: de lamp, getallen op volgorde en Wie is het?.</p>';
const srcHTML = k => { const [a, j, d] = SRC[k]; return `<div class="src"><b>${a}</b><span class="soft small">${j}</span><p>${d}</p></div>`; };
function methode(main) {
  main.innerHTML = `<div class="head"><div><h2>Methode</h2><p class="soft">Hoe het dashboard een bewoner inschat, en waarom zo.</p></div></div>
  <div class="grid g2">
    <section class="panel"><h3>Vier niveaus</h3><p class="sub">Elke bewoner wordt alleen met zichzelf vergeleken, nooit met een norm of met andere bewoners.</p>
      <dl class="levels">
        <dt>${chip('aandacht')}</dt><dd>Twee of meer metingen aanhoudend lager dan het eigen begin, of één daarvan samen met twee zorgwekkende antwoorden op de dagvraag of minder spelen. Ook: drie of meer zorgwekkende antwoorden op de laatste vijf dagvragen, of een week niet gespeeld na een periode van regelmatig spelen.</dd>
        <dt>${chip('opvolgen')}</dt><dd>Eén meting aanhoudend lager, twee zorgwekkende antwoorden op de laatste vijf dagvragen, duidelijk minder spelen, of minder dan de helft van de oriëntatievragen meteen juist in 14 dagen.</dd>
        <dt>${chip('stabiel')}</dt><dd>Minstens 15 rondes en geen van de signalen hierboven.</dd>
        <dt>${chip('weinig')}</dt><dd>Minder dan 15 rondes: nog geen eigen basislijn.</dd>
      </dl>
    </section>
    <section class="panel"><h3>Hoe “lager dan het eigen begin” werkt</h3>
      <ol class="steps">
        <li>Rondes 1 tot 3 zijn oefening en tellen niet mee.</li>
        <li>De basislijn is het gemiddelde van ronde 4 tot 13.</li>
        <li>Recent is het gemiddelde van de laatste 7 rondes.</li>
        <li>Een meting zakt als dat recente gemiddelde minstens 1,5 standaardafwijking slechter is dan de basislijn.</li>
      </ol>
      <p class="sub">Gemeten: dagscore, reactietijd, wisselvalligheid van de reactie, tijd per getal, langste rij onthouden en “Wie is het?” meteen juist.</p>
      ${srcHTML('goldberg')}${srcHTML('jt')}${srcHTML('bielak')}
    </section>
    <section class="panel"><h3>Zorgprofiel en oriëntatie</h3>
      ${srcHTML('katz')}${srcHTML('woods')}
    </section>
    <section class="panel"><h3>Kleur in de grafieken</h3><p class="sub">De kleuren zijn getest op kleurenblindheid. Een status staat nooit alleen in kleur: er is altijd een teken en een woord, en elke grafiek kan als tabel.</p>
      ${srcHTML('birch')}
    </section>
  </div>
  <section class="panel mt16"><h3>Programma per doel</h3><p class="sub">In een praktijk kies je per patiënt een doel. Dat zet de spelletjes waarvoor bij die groep het meeste bewijs is. Het onderzoek zegt soms ook dat het effect klein of onbewezen is; dat staat er eerlijk bij.</p>
    <div class="grid g2">${Object.values(GOALS).map(G => `<div class="src"><b>${esc(G.t)}</b><span class="soft small">voor ${esc(G.who)} · ${G.orient ? 'oriëntatie, ' : ''}${G.games.map(g => GAMES.find(x => x[0] === g)[1]).join(', ')}</span><p>${esc(G.src)}</p></div>`).join('')}</div>
  </section>
  <section class="panel mt16"><h3>Waarom de spelletjes zo zijn</h3><p class="sub">Wat elk spel traint, waarom het zo ontworpen is (kleur, letters, knoppen, foutloos leren) en de studies erachter staan in de app zelf.</p>
    <p><a class="btn" href="../#waarom" target="_blank" rel="noopener">Open de onderbouwing</a></p>
  </section>
  <section class="note mt16"><b>Wat dit dashboard niet is.</b> Memor is geen medisch hulpmiddel en stelt geen diagnose. Een signaal is een reden om even langs te gaan, de zorgnotities te bekijken of het met het team en de huisarts te bespreken. Slaap, pijn, een infectie of nieuwe medicatie verklaren vaak een mindere week.</section>`;
}

/* ── Bewoners ────────────────────────────────────────────────────────────── */
function bewoners(main) {
  if (VIEW.res) return bewoner(main, VIEW.res);
  const res = D.residents.filter(r => !VIEW.unit || (r.unit || '') === VIEW.unit);
  const an = r => D.an.get(r.id);
  res.sort((a, b) => (b.active - a.active) || LEVEL_ORDER.indexOf(an(a).level) - LEVEL_ORDER.indexOf(an(b).level) || a.label.localeCompare(b.label));
  main.innerHTML = `<div class="head"><div><h2>Bewoners</h2><p class="soft">Klik op een bewoner voor het verloop, de kaarten, notities en instellingen.</p></div>
    ${isAdmin() ? '<button class="btn" id="addr">Bewoner toevoegen</button>' : ''}</div>
  ${unitFilter()}
  <div id="newres"></div>
  ${res.length ? `<div class="panel tablewrap"><table><thead><tr><th>Bewoner</th><th>Kamer</th>${PR() ? '<th>Doel</th>' : '<th>Afdeling</th><th>Katz</th>'}<th>Signaal</th><th class="r">Deze week</th><th class="r">Dagscore 7 d</th><th class="r">Laatst</th></tr></thead><tbody>
    ${res.map(r => { const a = an(r); return `<tr class="link" data-res="${r.id}" tabindex="0"><td><b>${esc(r.label)}</b>${r.active ? '' : ' <span class="soft small">(niet actief)</span>'}</td><td>${esc(r.code)}</td>${PR() ? `<td>${esc(GOALS[r.settings?.goal]?.t || '–')}</td>` : `<td>${esc(r.unit || '–')}</td><td>${esc(r.katz || '–')}</td>`}<td>${chip(a.level)}</td><td class="r num">${a.last7} / 7</td><td class="r num">${a.recent == null ? '–' : Math.round(a.recent)}</td><td class="r">${a.last ? short(a.last) : '–'}</td></tr>`; }).join('')}
  </tbody></table></div>` : '<p class="empty">Nog geen bewoners.</p>'}`;
  bindUnit();
  $$('[data-res]', main).forEach(tr => { tr.addEventListener('click', () => go('bewoners', tr.dataset.res)); tr.addEventListener('keydown', e => { if (e.key === 'Enter') go('bewoners', tr.dataset.res); }); });
  $('#addr')?.addEventListener('click', () => {
    $('#newres').innerHTML = `<div class="panel mb16"><h3>Nieuwe bewoner</h3>
      <p class="sub">Gebruik een roepnaam en een kamernummer, geen volledige naam. De roepnaam verschijnt in de begroeting op de tablet.</p>
      ${resFields({})}${PR() ? `<label for="f-goal">Doel</label><select id="f-goal">${goalOptions(null)}</select>` : ''}<div class="msg" id="nrmsg"></div>
      <div class="acts mt12"><button class="btn" id="nrsave">Bewaren</button><button class="btn sec" id="nrcancel">Annuleren</button></div></div>`;
    $('#nrcancel').onclick = () => { $('#newres').innerHTML = ''; };
    $('#nrsave').onclick = async () => {
      const v = readRes(); if (!v) return;
      const settings = PR() && $('#f-goal').value ? goalSettings($('#f-goal').value, DEFAULT_SETTINGS) : DEFAULT_SETTINGS;
      try { const [row] = await api('residents', { method: 'POST', body: { ...v, home_id: H.id, settings }, prefer: 'return=representation' }); await load(); go('bewoners', row.id); }
      catch (e) { $('#nrmsg').className = 'msg err'; $('#nrmsg').textContent = e.message; }
    };
    $('#f-label').focus();
  });
}
const goalOptions = cur => `<option value="">Geen doel: vaste ronde</option>${Object.entries(GOALS).map(([k, G]) => `<option value="${k}"${cur === k ? ' selected' : ''}>${G.t} · ${G.who}</option>`).join('')}`;
const DEFAULT_SETTINGS = { goal: null, games: { lamp: true, volgorde: true, rij: false, wie: true }, level: 'auto', length: 'normaal', orient: true, voice: false, big: false, msg: { text: '', from: '' } };
function resFields(r) {
  return `<div class="field-row">
    <div><label for="f-label">Roepnaam</label><input id="f-label" maxlength="40" value="${esc(r.label)}" placeholder="Maria"></div>
    <div><label for="f-code">Kamer of code</label><input id="f-code" maxlength="20" value="${esc(r.code)}" placeholder="K12"></div>
    <div${PR() ? ' class="hidden"' : ''}><label for="f-unit">Afdeling</label><input id="f-unit" maxlength="40" value="${esc(r.unit)}" placeholder="Zonnebloem" list="units"><datalist id="units">${units().map(u => `<option value="${esc(u)}">`).join('')}</datalist></div>
    <div${PR() ? ' class="hidden"' : ''}><label for="f-katz">Katz-profiel</label><select id="f-katz"><option value="">Onbekend</option>${KATZ.map(k => `<option value="${k}"${r.katz === k ? ' selected' : ''}>${KATZ_INFO[k]}</option>`).join('')}</select></div>
  </div>`;
}
function readRes() {
  const label = $('#f-label').value.trim(), code = $('#f-code').value.trim();
  const m = $('#nrmsg') || $('#rmsg');
  if (!label || !code) { m.className = 'msg err'; m.textContent = 'Vul minstens een roepnaam en een kamer of code in.'; return null; }
  return { label, code, unit: $('#f-unit').value.trim() || null, katz: $('#f-katz').value || null };
}

function bewoner(main, id) {
  const r = D.residents.find(x => x.id === id);
  if (!r) { main.innerHTML = '<p class="empty">Deze bewoner bestaat niet (meer).</p>'; return; }
  const a = D.an.get(r.id), list = D.byRes.get(r.id) || [];
  const st = { ...DEFAULT_SETTINGS, ...r.settings, games: { ...DEFAULT_SETTINGS.games, ...(r.settings?.games || {}) }, msg: { ...DEFAULT_SETTINGS.msg, ...(r.settings?.msg || {}) } };
  const notes = D.notes.filter(n => n.resident_id === r.id);
  // dagscore met basislijnband
  const last = list.slice(-60);
  const base = list.slice(3, Math.min(13, list.length - 7)).map(s => s.score);
  const band = list.length >= 15 && base.length >= 5 ? (() => { const m = avg(base), s = sd(base) || 0; return { lo: Math.max(0, m - 1.5 * s), hi: Math.min(100, m + 1.5 * s), label: 'eigen begin ±1,5 SD' }; })() : null;
  const noteDays = new Set(notes.map(n => n.day));
  const scoreChart = last.length ? lineChart(last.map(s => short(s.day)), [{ label: 'Dagscore', cls: 's1', values: last.map(s => s.score), marks: last.map((s, i) => noteDays.has(s.day) ? i : -1).filter(i => i >= 0) }], { min: 0, max: 100, band }) : '<p class="empty">Nog geen rondes.</p>';
  const rts = last.filter(s => s.rt);
  const rtMax = rts.length ? Math.ceil(Math.max(...rts.map(s => s.rt)) / 100) * 100 + 100 : 1000;
  const rtChart = rts.length ? lineChart(rts.map(s => short(s.day)), [{ label: 'Reactietijd', cls: 's2', values: rts.map(s => s.rt) }], { min: 0, max: rtMax, unit: ' ms', height: 200 }) : '';
  const spans = list.filter(s => s.spanN);
  const spanChart = spans.length >= 2 ? lineChart(spans.slice(-60).map(s => short(s.day)), [{ label: 'Langste rij', cls: 's3', values: spans.slice(-60).map(s => s.span) }], { min: 0, max: 9, unit: ' vakjes', height: 180 }) : '';
  const answers = [];
  for (const s of list.slice(-30)) for (const x of s.ans || []) { const q = D.qById.get(x.q); if (q) answers.push({ day: s.day, q, a: x.a }); }
  main.innerHTML = `<button class="crumb" id="back">← Alle bewoners</button>
  <div class="head"><div><h2>${esc(r.label)} ${chip(a.level)}</h2><p class="soft">Kamer ${esc(r.code)}${r.unit ? ` · ${esc(r.unit)}` : ''}${r.katz ? ` · Katz ${esc(KATZ_INFO[r.katz])}` : ''}${GOALS[st.goal] ? ` · doel: ${esc(GOALS[st.goal].t)}` : ''} · ${list.length} rondes (180 dagen)</p></div></div>
  ${a.reasons.length ? `<div class="note mb16 m0t">${esc(a.reasons.join(' '))} Dit is een spelresultaat, geen diagnose: slaap, pijn, een infectie of nieuwe medicatie spelen vaak mee.</div>` : ''}
  <div class="grid g4">
    <div class="tile"><div class="k">Deze week</div><div class="v num">${a.last7} <small>/ 7 dagen</small></div><div class="d">2 weken ervoor ${a.prev14} keer</div></div>
    <div class="tile"><div class="k">Dagscore 7 dagen</div><div class="v num">${a.recent == null ? '–' : Math.round(a.recent)}</div><div class="d">${band ? `eigen begin ${Math.round(avg(base))}` : 'basislijn na 15 rondes'}</div></div>
    ${spans.length || !a.orN ? `<div class="tile"><div class="k">Langste rij 7 rondes</div><div class="v num">${spans.length ? nl(avg(spans.slice(-7).map(s => s.span)), 1) : '–'}</div><div class="d">${spans.length >= 10 ? `eigen begin ${nl(avg(spans.slice(3, 13).map(s => s.span)), 1)}` : 'werkgeheugen · vakjes'}</div></div>`
      : `<div class="tile"><div class="k">Oriëntatie 14 dagen</div><div class="v num">${a.or == null ? '–' : Math.round(a.or * 100) + '%'}</div><div class="d">${a.orN ? `${a.orOK} van ${a.orN} meteen juist` : 'nog geen vragen beantwoord'}</div></div>`}
    <div class="tile"><div class="k">Laatst gespeeld</div><div class="v">${a.last ? short(a.last) : '–'}</div><div class="d">${a.last ? (daysAgo(a.last) === 0 ? 'vandaag' : daysAgo(a.last) === 1 ? 'gisteren' : `${daysAgo(a.last)} dagen geleden`) : ''}</div></div>
  </div>
  <div class="grid g2 mt16">
    <section class="panel"><h3>Dagscore</h3><p class="sub">Laatste ${last.length} rondes. De band is het eigen begin; een rode stip = er is die dag een zorgnotitie.</p>${scoreChart}
      ${last.length ? tableView(['Dag', 'Dagscore', 'Reactietijd (ms)', 'Wisselvalligheid (%)'], last.map(s => [short(s.day), String(s.score), s.rt ? String(s.rt) : '–', s.cv != null ? nl(s.cv * 100) : '–'])) : ''}</section>
    <section class="panel"><h3>Reactietijd</h3><p class="sub">Mediaan van de lamp per ronde, in milliseconden. Lager is sneller.${st.goal === 'parkinson' ? ' Bij Parkinson meet dit ook de motoriek.' : ''}</p>${rtChart || '<p class="empty">Nog geen rondes.</p>'}
      ${spanChart ? `<h3 class="mt16">Onthoud de rij</h3><p class="sub">Langste rij die helemaal juist was (werkgeheugen, zoals de Corsi-taak). Hoger is beter.</p>${spanChart}` : ''}
      <h3 class="mt16">Antwoorden op vragen</h3>
      ${answers.length ? `<div class="tablewrap"><table><thead><tr><th>Dag</th><th>Vraag</th><th>Antwoord</th></tr></thead><tbody>${answers.slice(-12).reverse().map(x => `<tr><td>${short(x.day)}</td><td>${esc(x.q.prompt)}</td><td>${esc(x.q.options[x.a] ?? '?')}${x.q.kind === 'dag' && x.q.alert === x.a ? ' <span class="chip aandacht"><i>' + LEVELS.aandacht.icon + '</i>aandacht</span>' : ''}${x.q.kind === 'orientatie' ? (x.q.answer === x.a ? ' ✓' : ' ✗') : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="soft small">Nog geen antwoorden.</p>'}
    </section>
    <section class="panel"><h3>Zorgnotities</h3><p class="sub">Helpt om een mindere dag te begrijpen. Zichtbaar voor het team.</p>
      <div class="field-row"><div><label for="n-day">Dag</label><input id="n-day" type="date" value="${dk(new Date())}" max="${dk(new Date())}"></div><div><label for="n-tags">Labels</label><select id="n-tags"><option value="">Kies een label</option>${['Goed geslapen', 'Slecht geslapen', 'Vrolijk', 'Onrustig', 'Moe', 'Pijn', 'Ziek', 'Bezoek gehad', 'Nieuwe medicatie', 'Gevallen'].map(t => `<option>${t}</option>`).join('')}</select></div></div>
      <label for="n-body">Notitie</label><input id="n-body" maxlength="300" placeholder="Bijvoorbeeld: koorts, andere kamer">
      <div class="msg" id="nmsg"></div><button class="btn sec sm" id="nadd">Notitie toevoegen</button>
      <ul class="notes mt12">${notes.length ? notes.map(n => `<li><b>${short(n.day)}</b> ${n.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')} ${esc(n.body)} ${n.author == null ? '<span class="soft small">(tablet)</span>' : ''}</li>`).join('') : '<li class="soft">Nog geen notities (60 dagen).</li>'}</ul>
    </section>
    <section class="panel"><h3>Herinneringen voor "Wie is het?"</h3><p class="sub">Familie of personeel: naam, wie het is en iets herkenbaars. Een foto maakt het sterker.</p>
      <ul class="cards" id="cards"><li class="soft">Laden…</li></ul>
      <div class="field-row"><div><label for="c-name">Naam</label><input id="c-name" maxlength="30" placeholder="Lies"></div><div><label for="c-rel">Wie is het?</label><input id="c-rel" maxlength="40" placeholder="Je kleindochter"></div></div>
      <label for="c-hint">Iets herkenbaars</label><input id="c-hint" maxlength="80" placeholder="Ze rijdt elke zaterdag paard.">
      <label for="c-photo">Foto (mag leeg)</label><input id="c-photo" type="file" accept="image/*">
      <div class="msg" id="cmsg"></div><button class="btn sec sm" id="cadd">Herinnering toevoegen</button>
    </section>
    <section class="panel"><h3>${PR() ? 'Programma' : 'Instellingen op de tablet'}</h3><p class="sub">${isAdmin() ? 'Geldt vanaf de volgende keer dat de tablet bijwerkt.' : 'Alleen een beheerder kan dit wijzigen; het familiebericht mag iedereen aanpassen.'}</p>
      <fieldset ${isAdmin() ? '' : 'disabled'} class="bare">
      <label for="s-goal">Doel of aandoening</label><select id="s-goal">${goalOptions(st.goal)}</select>
      <div class="src mt8" id="goalsrc">${goalSrc(st.goal)}</div>
      <p class="small soft mt8">Een doel kiest de spelletjes waarvoor bij die groep het meeste bewijs is. Je kunt ze daarna nog aan- of uitzetten.</p>
      <div class="games">${GAMES.map(([k, t, d]) => `<label class="check"><input type="checkbox" data-game="${k}"${st.games[k] ? ' checked' : ''}>${t} <span class="soft small">· ${d}</span></label>`).join('')}</div>
      <div class="field-row">
        <div><label for="s-level">Moeilijkheid</label><select id="s-level">${[['auto', 'Past zich aan (aanbevolen)'], ['makkelijk', 'Makkelijk'], ['normaal', 'Normaal'], ['moeilijk', 'Moeilijker']].map(([v, t]) => `<option value="${v}"${st.level === v ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
        <div><label for="s-length">Lengte</label><select id="s-length">${[['kort', 'Kort (±2 min)'], ['normaal', 'Normaal (±3 min)']].map(([v, t]) => `<option value="${v}"${st.length === v ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      </div>
      <label class="check"><input type="checkbox" id="s-orient"${st.orient ? ' checked' : ''}>Vraag elke dag naar seizoen en dag van de week</label>
      <label class="check"><input type="checkbox" id="s-voice"${st.voice ? ' checked' : ''}>Voorlezen</label>
      <label class="check"><input type="checkbox" id="s-big"${st.big ? ' checked' : ''}>Grotere letters</label>
      <h3 class="mt16">Bewoner</h3>${resFields(r)}
      <label class="check"><input type="checkbox" id="s-active"${r.active ? ' checked' : ''}>Actief (verschijnt op de tablet)</label>
      </fieldset>
      ${isAdmin() && PR() ? `<h3 class="mt16">Gsm van deze patiënt</h3><p class="sub">De patiënt speelt op de eigen gsm. Die ziet alleen het eigen programma, en jij ziet de rondes hier.</p>
      <div id="resdev" class="small soft">Laden…</div><button class="btn sec sm mt8" id="rpair">Koppelcode maken</button><div id="rcode"></div>` : ''}
      <h3 class="mt16">Bericht na de ochtendronde</h3>
      <div class="field-row"><div><label for="m-text">Bericht</label><input id="m-text" maxlength="200" value="${esc(st.msg.text)}" placeholder="Zondag kom ik langs met de kleinkinderen."></div><div><label for="m-from">Van</label><input id="m-from" maxlength="40" value="${esc(st.msg.from)}" placeholder="Marc"></div></div>
      <div class="msg" id="rmsg"></div>
      <div class="acts mt8"><button class="btn" id="rsave">Bewaren</button>${isAdmin() ? '<button class="btn danger" id="rdel">Bewoner verwijderen</button>' : ''}<button class="btn ghost" id="rcsv">Rondes als CSV</button></div>
      <div id="rconfirm"></div>
    </section>
  </div>`;
  $('#back').onclick = () => go('bewoners');
  // doel: zet spelletjes, oriëntatie en lengte op de standaard van dat doel
  $('#s-goal').addEventListener('change', e => { const g = e.target.value, S2 = goalSettings(g, st); $('#goalsrc').innerHTML = goalSrc(g);
    if (GOALS[g]) { $$('[data-game]').forEach(c => { c.checked = !!S2.games[c.dataset.game]; }); $('#s-orient').checked = S2.orient; $('#s-length').value = S2.length; } });
  // gsm van de patiënt
  const paintDev = async () => {
    if (!$('#resdev')) return;
    try { const ts = await api(`tablets?resident_id=eq.${r.id}&select=id,name,pair_code,pair_expires,last_seen&order=created_at`);
      $('#resdev').innerHTML = ts.length ? `<ul class="notes">${ts.map(t => `<li><b>${esc(t.name)}</b> · ${t.pair_code ? (new Date(t.pair_expires) > new Date() ? `wacht op code ${esc(t.pair_code)}` : 'code verlopen') : `gekoppeld, laatst gezien ${t.last_seen ? short(dk(new Date(t.last_seen))) : 'nog nooit'}`} <button class="btn ghost sm" data-deldev="${t.id}">${t.pair_code ? 'Verwijder' : 'Ontkoppel'}</button></li>`).join('')}</ul>` : 'Nog geen gsm gekoppeld.';
      $$('[data-deldev]').forEach(b => b.onclick = async () => { if (!confirm('Deze gsm ontkoppelen? Hij kan daarna niets meer insturen of ophalen.')) return; await api(`tablets?id=eq.${b.dataset.deldev}`, { method: 'DELETE' }); paintDev(); });
      wording($('#resdev'));
    } catch (e) { $('#resdev').textContent = e.message; }
  };
  paintDev();
  $('#rpair')?.addEventListener('click', async () => {
    try { const code = await rpc('create_pair_code', { p_home: H.id, p_name: 'Gsm ' + r.label, p_resident: r.id });
      $('#rcode').innerHTML = `<div class="code num" aria-label="Koppelcode">${esc(code.slice(0, 4))} ${esc(code.slice(4))}</div><p class="small">De patiënt installeert Memor, kiest <b>Met mijn arts of therapeut</b> en typt deze code. Ze is 15 minuten geldig en werkt één keer.</p>`;
      paintDev();
    } catch (e) { $('#rcode').innerHTML = `<p class="msg err">${esc(e.message)}</p>`; }
  });
  // kaarten
  const paintCards = async () => {
    try {
      const cards = await api(`cards?resident_id=eq.${r.id}&select=*&order=created_at`);
      $('#cards').innerHTML = cards.length ? cards.map(c => `<li><span class="face">${c.photo ? `<img src="${esc(c.photo)}" alt="">` : esc(c.name[0].toUpperCase())}</span><span><b>${esc(c.name)}</b><br><span class="small soft">${esc(c.relation)}${c.hint ? ' · ' + esc(c.hint) : ''}</span></span><button class="btn ghost sm" data-delcard="${c.id}" aria-label="Verwijder ${esc(c.name)}">Verwijder</button></li>`).join('') : '<li class="soft">Nog geen herinneringen. Minstens 2 nodig voor het spel.</li>';
      $$('[data-delcard]').forEach(b => b.onclick = async () => { await api(`cards?id=eq.${b.dataset.delcard}`, { method: 'DELETE' }); paintCards(); });
    } catch (e) { $('#cards').innerHTML = `<li class="msg err">${esc(e.message)}</li>`; }
  };
  paintCards();
  let photo = null;
  $('#c-photo').addEventListener('change', e => { photo = null; const f = e.target.files[0]; if (!f) return; const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => { const z = 192, c = document.createElement('canvas'), k = Math.max(z / img.width, z / img.height); c.width = c.height = z; c.getContext('2d').drawImage(img, (z - img.width * k) / 2, (z - img.height * k) / 2, img.width * k, img.height * k); photo = c.toDataURL('image/jpeg', .8); URL.revokeObjectURL(url); };
    img.onerror = () => { $('#cmsg').className = 'msg err'; $('#cmsg').textContent = 'Deze foto kan niet gelezen worden.'; }; img.src = url; });
  $('#cadd').onclick = async () => {
    const name = $('#c-name').value.trim(), relation = $('#c-rel').value.trim(), hint = $('#c-hint').value.trim();
    if (!name || !relation) { $('#cmsg').className = 'msg err'; $('#cmsg').textContent = 'Vul minstens een naam en wie het is in.'; return; }
    try { await api('cards', { method: 'POST', body: { home_id: H.id, resident_id: r.id, name, relation, hint, photo } }); ['#c-name', '#c-rel', '#c-hint', '#c-photo'].forEach(s => { $(s).value = ''; }); photo = null; $('#cmsg').className = 'msg ok'; $('#cmsg').textContent = 'Toegevoegd.'; paintCards(); }
    catch (e) { $('#cmsg').className = 'msg err'; $('#cmsg').textContent = e.message; }
  };
  // notities
  $('#nadd').onclick = async () => {
    const tag = $('#n-tags').value, body = $('#n-body').value.trim();
    if (!tag && !body) { $('#nmsg').className = 'msg err'; $('#nmsg').textContent = 'Kies een label of schrijf een notitie.'; return; }
    try { await api('notes', { method: 'POST', body: { home_id: H.id, resident_id: r.id, day: $('#n-day').value || dk(new Date()), tags: tag ? [tag] : [], body } }); await load(); route(); }
    catch (e) { $('#nmsg').className = 'msg err'; $('#nmsg').textContent = e.message; }
  };
  // instellingen
  $('#rsave').onclick = async () => {
    const msg = { text: $('#m-text').value.trim(), from: $('#m-from').value.trim() };
    try {
      if (isAdmin()) {
        const v = readRes(); if (!v) return;
        const games = Object.fromEntries($$('[data-game]').map(c => [c.dataset.game, c.checked]));
        if (!Object.values(games).some(Boolean)) { $('#rmsg').className = 'msg err'; $('#rmsg').textContent = 'Laat minstens één spel aan staan.'; return; }
        const settings = { goal: $('#s-goal').value || null, games, level: $('#s-level').value, length: $('#s-length').value, orient: $('#s-orient').checked, voice: $('#s-voice').checked, big: $('#s-big').checked, msg };
        await api(`residents?id=eq.${r.id}`, { method: 'PATCH', body: { ...v, active: $('#s-active').checked, settings } });
      } else {
        // Zorg mag het bericht niet via residents wijzigen (RLS). Dat loopt via een beheerder.
        $('#rmsg').className = 'msg err'; $('#rmsg').textContent = 'Vraag een beheerder om het bericht te bewaren.'; return;
      }
      await load(); route(); $('#rmsg').className = 'msg ok'; $('#rmsg').textContent = 'Bewaard.';
    } catch (e) { $('#rmsg').className = 'msg err'; $('#rmsg').textContent = e.message; }
  };
  $('#rdel')?.addEventListener('click', () => {
    $('#rconfirm').innerHTML = `<div class="note"><b>${esc(r.label)} verwijderen?</b><p>Alle rondes, kaarten, notities en vragen voor deze bewoner verdwijnen. Dit kan niet ongedaan worden. Wil je de gegevens bewaren, zet de bewoner dan op niet actief.</p><div class="acts"><button class="btn danger" id="rdelyes">Ja, verwijderen</button><button class="btn sec" id="rdelno">Nee</button></div></div>`;
    $('#rdelno').onclick = () => { $('#rconfirm').innerHTML = ''; };
    $('#rdelyes').onclick = async () => { try { await api(`residents?id=eq.${r.id}`, { method: 'DELETE' }); await load(); go('bewoners'); } catch (e) { $('#rmsg').className = 'msg err'; $('#rmsg').textContent = e.message; } };
  });
  $('#rcsv').onclick = async () => {
    const rows = await all(`sessions?resident_id=eq.${r.id}&select=day,played_at,score,data&order=played_at.asc`);
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = 'code,datum,tijd,doel,dagscore,reactie_mediaan_ms,reactie_cv,getallen,getallen_s,getallen_missers,rij_langste,rij_juist,rij_aantal,wie_meteen_juist,wie_vragen,tips,orientatie_juist,orientatie_vragen,antwoorden';
    const lines = rows.map(s => { const d = s.data || {}; return [q(r.code), s.day, new Date(s.played_at).toTimeString().slice(0, 5), d.goal ?? '', s.score, d.rt ?? '', d.rtCV ?? '', d.ordN ?? '', d.ordT ?? '', d.ordE ?? '', d.spanMax ?? '', d.spanOK ?? '', d.spanN ?? '', d.memFirst ?? '', d.memN ?? '', d.hints ?? '', d.orOK ?? '', d.orN ?? '', q((d.answers || []).map(x => `${x.p || ''}: ${x.t || x.a}`).join(' | '))].join(','); });
    const blob = new Blob([[head, ...lines].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `memor-${r.code}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}

/* ── Vragen ──────────────────────────────────────────────────────────────── */
const SEED = [
  { kind: 'dag', prompt: 'Hoe voelt u zich vandaag?', options: ['Goed', 'Gaat wel', 'Niet goed'], alert: 2 },
  { kind: 'dag', prompt: 'Hebt u goed geslapen?', options: ['Ja', 'Een beetje', 'Nee'], alert: 2 },
  { kind: 'dag', prompt: 'Hebt u ergens pijn?', options: ['Nee', 'Een beetje', 'Ja'], alert: 2, active: false },
  { kind: 'orientatie', prompt: 'Hoe heet het huis waar u nu woont?', options: ['__HUIS__', 'De Linde', 'Ter Heide'], answer: 0 },
];
function vragen(main) {
  const qs = D.questions;
  const sec = (kind, title, sub) => {
    const list = qs.filter(q => q.kind === kind);
    return `<section class="panel"><h3>${title}</h3><p class="sub">${sub}</p>
      ${list.length ? list.map(q => { const who = q.resident_id ? D.residents.find(r => r.id === q.resident_id)?.label : null;
        return `<div class="q${q.active ? '' : ' off'}"><div><b>${esc(q.prompt)}</b><div class="small soft">${who ? `Alleen voor ${esc(who)}` : 'Voor iedereen'}${q.active ? '' : ' · staat uit'}</div></div>
        <div class="acts">${isAdmin() ? `<button class="btn ghost sm" data-toggle="${q.id}">${q.active ? 'Zet uit' : 'Zet aan'}</button><button class="btn sec sm" data-edit="${q.id}">Wijzig</button><button class="btn ghost sm" data-delq="${q.id}" aria-label="Verwijder vraag">Verwijder</button>` : ''}</div>
        <div class="opts">${q.options.map((o, j) => `<span class="${kind === 'orientatie' && q.answer === j ? 'right' : kind === 'dag' && q.alert === j ? 'alert' : ''}">${esc(o)}${kind === 'orientatie' && q.answer === j ? ' ✓' : ''}${kind === 'dag' && q.alert === j ? ' · aandacht' : ''}</span>`).join('')}</div></div>`; }).join('') : '<p class="soft">Nog geen vragen.</p>'}
      ${isAdmin() ? `<button class="btn sec sm mt12" data-new="${kind}">Vraag toevoegen</button>` : ''}</section>`;
  };
  main.innerHTML = `<div class="head"><div><h2>Vragen</h2><p class="soft">Wat de tablet vraagt, naast de drie spelletjes. Kort houden: hoogstens drie dagvragen tegelijk.</p></div>
    ${isAdmin() && !qs.length ? '<button class="btn" id="seed">Standaardvragen toevoegen</button>' : ''}</div>
  <div id="qedit"></div>
  <div class="grid g2">
    ${sec('orientatie', 'Oriëntatievragen', 'Vóór de spelletjes, met één juist antwoord. Een fout antwoord valt weg; na twee keer mis licht het juiste op. Seizoen en dag van de week stelt de tablet zelf, als dat aanstaat bij de bewoner.')}
    ${sec('dag', 'Dagvragen', 'Na de spelletjes, zonder juist of fout. Zet het beste antwoord eerst en het zorgwekkende laatst, en duid aan welk antwoord aandacht vraagt: dat telt mee in het signaal.')}
  </div>
  <div class="panel mt16"><h3>Herinneringen en spelinstellingen</h3><p class="sub m0">Die staan per bewoner, bij <button class="btn ghost sm" data-goto="bewoners">Bewoners</button>.</p></div>`;
  main.querySelector('[data-goto]').onclick = () => go('bewoners');
  $('#seed')?.addEventListener('click', async () => {
    try { await api('questions', { method: 'POST', body: SEED.map((q, i) => ({ home_id: H.id, kind: q.kind, prompt: q.prompt, options: q.options.map(o => o === '__HUIS__' ? H.name : o), answer: q.answer ?? null, alert: q.alert ?? null, active: q.active ?? true, position: i })) }); await load(); route(); }
    catch (e) { alertBox(e.message); }
  });
  $$('[data-toggle]').forEach(b => b.onclick = async () => { const q = D.qById.get(b.dataset.toggle); await api(`questions?id=eq.${q.id}`, { method: 'PATCH', body: { active: !q.active } }); await load(); route(); });
  $$('[data-delq]').forEach(b => b.onclick = async () => { if (!confirm('Deze vraag verwijderen? Eerdere antwoorden blijven in de rondes staan, maar tellen niet meer mee.')) return; await api(`questions?id=eq.${b.dataset.delq}`, { method: 'DELETE' }); await load(); route(); });
  $$('[data-edit]').forEach(b => b.onclick = () => qEditor(D.qById.get(b.dataset.edit)));
  $$('[data-new]').forEach(b => b.onclick = () => qEditor({ kind: b.dataset.new, options: [], active: true }));
}
function alertBox(m) { const x = $('#qedit'); if (x) x.innerHTML = `<p class="msg err">${esc(m)}</p>`; }
function qEditor(q) {
  const box = $('#qedit');
  const isO = q.kind === 'orientatie';
  box.innerHTML = `<div class="panel mb16"><h3>${q.id ? 'Vraag wijzigen' : isO ? 'Nieuwe oriëntatievraag' : 'Nieuwe dagvraag'}</h3>
    <label for="q-prompt">Vraag</label><input id="q-prompt" maxlength="120" value="${esc(q.prompt)}" placeholder="${isO ? 'In welke gemeente woont u nu?' : 'Hoe voelt u zich vandaag?'}">
    <label for="q-opts">Antwoorden, één per regel (2 tot 5)</label><textarea id="q-opts" placeholder="${isO ? 'Grobbendonk\nAntwerpen\nGent' : 'Goed\nGaat wel\nNiet goed'}">${esc(q.options.join('\n'))}</textarea>
    <div class="field-row">
      <div><label for="q-mark">${isO ? 'Juist antwoord' : 'Antwoord dat aandacht vraagt'}</label><select id="q-mark"></select></div>
      <div><label for="q-who">Voor wie</label><select id="q-who"><option value="">Iedereen</option>${D.residents.filter(r => r.active).map(r => `<option value="${r.id}"${q.resident_id === r.id ? ' selected' : ''}>${esc(r.label)} (${esc(r.code)})</option>`).join('')}</select></div>
    </div>
    <label class="check"><input type="checkbox" id="q-active"${q.active ? ' checked' : ''}>Aan</label>
    <div class="msg" id="qmsg"></div>
    <div class="acts mt8"><button class="btn" id="qsave">Bewaren</button><button class="btn sec" id="qcancel">Annuleren</button></div></div>`;
  const paintMark = () => { const o = $('#q-opts').value.split('\n').map(s => s.trim()).filter(Boolean); const cur = isO ? q.answer : q.alert;
    $('#q-mark').innerHTML = (isO ? '' : '<option value="">Geen</option>') + o.map((x, j) => `<option value="${j}"${cur === j ? ' selected' : ''}>${esc(x)}</option>`).join(''); };
  paintMark(); $('#q-opts').addEventListener('input', paintMark);
  $('#qcancel').onclick = () => { box.innerHTML = ''; };
  $('#qsave').onclick = async () => {
    const prompt = $('#q-prompt').value.trim(), options = $('#q-opts').value.split('\n').map(s => s.trim()).filter(Boolean), mark = $('#q-mark').value;
    const m = $('#qmsg'); m.className = 'msg err';
    if (prompt.length < 3) { m.textContent = 'Schrijf een vraag.'; return; }
    if (options.length < 2 || options.length > 5) { m.textContent = 'Geef 2 tot 5 antwoorden.'; return; }
    if (options.some(o => o.length > 40)) { m.textContent = 'Houd elk antwoord korter dan 40 tekens.'; return; }
    if (isO && mark === '') { m.textContent = 'Kies het juiste antwoord.'; return; }
    const body = { prompt, options, active: $('#q-active').checked, resident_id: $('#q-who').value || null, answer: isO ? +mark : null, alert: !isO && mark !== '' ? +mark : null };
    try {
      if (q.id) await api(`questions?id=eq.${q.id}`, { method: 'PATCH', body });
      else await api('questions', { method: 'POST', body: { ...body, home_id: H.id, kind: q.kind, position: D.questions.length } });
      await load(); route();
    } catch (e) { m.textContent = e.message; }
  };
  $('#q-prompt').focus(); box.scrollIntoView({ block: 'nearest' });
}

/* ── Tablets & team ──────────────────────────────────────────────────────── */
async function team(main) {
  main.innerHTML = '<p class="soft">Laden…</p>';
  let tablets = [], people = [];
  try {
    [tablets, people] = await Promise.all([
      isAdmin() ? api(`tablets?home_id=eq.${H.id}&select=id,name,resident_id,pair_code,pair_expires,last_seen,created_at&order=created_at`) : Promise.resolve([]),
      rpc('team', { p_home: H.id }),
    ]);
  } catch (e) { main.innerHTML = `<p class="msg err">${esc(e.message)}</p>`; return; }
  const ago = t => { if (!t) return 'nog nooit'; const m = Math.round((Date.now() - new Date(t)) / 6e4); return m < 2 ? 'zonet' : m < 60 ? `${m} min geleden` : m < 1440 ? `${Math.round(m / 60)} uur geleden` : `${Math.round(m / 1440)} dagen geleden`; };
  main.innerHTML = `<div class="head"><div><h2>Tablets &amp; team</h2><p class="soft">${esc(H.name)}</p></div></div>
  <div class="grid g2">
    ${isAdmin() ? `<section class="panel"><h3>Tablets</h3><p class="sub">Een tablet logt niet in. Je koppelt hem één keer met een code; daarna kan hij alleen rondes en notities insturen en de bewoners van dit huis ophalen.</p>
      ${PR() ? '<p class="sub">De gsm van een patiënt koppel je bij die patiënt (Patiënten → patiënt → Gsm van deze patiënt). Hier kun je ook een gedeelde tablet voor de wachtzaal koppelen.</p>' : ''}
      <div class="tablewrap"><table><thead><tr><th>Naam</th><th>Voor</th><th>Status</th><th>Laatst gezien</th><th></th></tr></thead><tbody>
      ${tablets.length ? tablets.map(t => `<tr><td><b>${esc(t.name)}</b></td><td>${t.resident_id ? esc(D.residents.find(x => x.id === t.resident_id)?.label || '?') : 'iedereen'}</td><td>${t.pair_code ? (new Date(t.pair_expires) > new Date() ? `wacht op code <b class="num">${esc(t.pair_code)}</b>` : 'code verlopen') : 'gekoppeld'}</td><td>${ago(t.last_seen)}</td><td class="r"><button class="btn ghost sm" data-deltab="${t.id}">${t.pair_code ? 'Verwijder' : 'Ontkoppel'}</button></td></tr>`).join('') : '<tr><td colspan="4" class="soft">Nog geen tablets.</td></tr>'}
      </tbody></table></div>
      <div class="field-row mt6"><div><label for="t-name">Nieuwe tablet</label><input id="t-name" maxlength="40" placeholder="Tablet Zonnebloem"></div></div>
      <button class="btn mt10" id="tpair">Koppelcode maken</button><div id="tcode"></div></section>` : ''}
    <section class="panel"><h3>Team</h3><p class="sub">Beheerders beheren bewoners, vragen, tablets en het team. Zorgpersoneel ziet alles en voegt notities en herinneringen toe.</p>
      <div class="tablewrap"><table><thead><tr><th>E-mail</th><th>Rol</th><th></th></tr></thead><tbody>
      ${people.map(p => `<tr><td>${esc(p.email)}${p.user_id === sess.uid ? ' <span class="soft small">(jij)</span>' : ''}</td><td>${p.role}</td><td class="r">${isAdmin() && p.user_id !== sess.uid ? `<button class="btn ghost sm" data-delstaff="${p.user_id}">Verwijder</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>
      ${isAdmin() ? `<div class="field-row mt6"><div><label for="s-email">E-mailadres</label><input id="s-email" type="email" autocomplete="off" placeholder="naam@rusthuis.be"></div><div><label for="s-role">Rol</label><select id="s-role"><option value="zorg">Zorg</option><option value="beheerder">Beheerder</option></select></div></div>
      <button class="btn sec mt10" id="sadd">Toevoegen aan het team</button><p class="small soft mt8">Die persoon maakt eerst zelf een Memor-account op deze pagina.</p>` : ''}
      <div class="msg" id="smsg"></div>
    </section>
    ${isAdmin() ? `<section class="panel"><h3>Huis</h3><label for="h-name">Naam</label><input id="h-name" maxlength="80" value="${esc(H.name)}"><div class="msg" id="hmsg"></div><button class="btn sec sm mt8" id="hsave">Bewaren</button></section>` : ''}
    <section class="panel"><h3>Mijn account</h3><p class="sub">${esc(sess.email)}</p>
      <p class="small">Je account verwijderen haalt je uit elk team. Een huis waar dan geen beheerder meer is, verdwijnt met al zijn bewoners en resultaten.</p>
      <button class="btn danger sm" id="adel">Account verwijderen</button><div id="aconfirm"></div>
      <p class="small soft mt12">Privacy: <a href="/privacy-memor.html">wat Memor bewaart</a>. Spelresultaten, geen medische meting of diagnose.</p></section>
  </div>`;
  wording(main);
  $$('[data-deltab]').forEach(b => b.onclick = async () => { if (!confirm('Deze tablet ontkoppelen? Hij kan daarna niets meer insturen of ophalen.')) return; await api(`tablets?id=eq.${b.dataset.deltab}`, { method: 'DELETE' }); team(main); });
  $('#tpair')?.addEventListener('click', async () => {
    try { const code = await rpc('create_pair_code', { p_home: H.id, p_name: $('#t-name').value.trim() });
      $('#tcode').innerHTML = `<div class="code num" aria-label="Koppelcode">${esc(code.slice(0, 4))} ${esc(code.slice(4))}</div><p class="small">Open Memor op de tablet → <b>Op een tablet in een rusthuis</b> (of <b>Familie &amp; zorg</b> → <b>Koppelen met een code</b>) en typ deze code. Ze is 15 minuten geldig en werkt één keer.</p>`;
    } catch (e) { $('#tcode').innerHTML = `<p class="msg err">${esc(e.message)}</p>`; }
  });
  $$('[data-delstaff]').forEach(b => b.onclick = async () => { try { await rpc('remove_staff', { p_home: H.id, p_user: b.dataset.delstaff }); team(main); } catch (e) { $('#smsg').className = 'msg err'; $('#smsg').textContent = e.message; } });
  $('#sadd')?.addEventListener('click', async () => {
    const m = $('#smsg');
    try { const ok = await rpc('add_staff', { p_home: H.id, p_email: $('#s-email').value, p_role: $('#s-role').value });
      m.className = ok ? 'msg ok' : 'msg err'; m.textContent = ok ? 'Toegevoegd.' : 'Geen Memor-account gevonden met dit adres. Laat die persoon er eerst een maken.';
      if (ok) team(main);
    } catch (e) { m.className = 'msg err'; m.textContent = e.message; }
  });
  $('#hsave')?.addEventListener('click', async () => { try { await api(`homes?id=eq.${H.id}`, { method: 'PATCH', body: { name: $('#h-name').value.trim() } }); H.name = $('#h-name').value.trim(); shell(); route(); } catch (e) { $('#hmsg').className = 'msg err'; $('#hmsg').textContent = e.message; } });
  $('#adel').onclick = () => {
    $('#aconfirm').innerHTML = `<div class="note"><b>Account verwijderen?</b><p>Dit kan niet ongedaan worden.</p><div class="acts"><button class="btn danger sm" id="ayes">Ja, verwijderen</button><button class="btn sec sm" id="ano">Nee</button></div></div>`;
    $('#ano').onclick = () => { $('#aconfirm').innerHTML = ''; };
    $('#ayes').onclick = async () => { try { await rpc('delete_account'); await rpc('forget_app_account', { p_app: 'memor' }, 'public'); drop(); boot(); } catch (e) { $('#aconfirm').innerHTML = `<p class="msg err">${esc(e.message)}</p>`; } };
  };
}

/* ── inloggen, registreren, huis kiezen ─────────────────────────────────── */
function authView(mode = 'in', note = '') {
  hideTip();
  ROOT.innerHTML = `<div class="auth"><div class="panel">
    <div class="mark">${MARK}Memor <span>Beheer</span></div>
    <h1>${mode === 'in' ? 'Inloggen' : 'Account maken'}</h1>
    <p class="soft">Voor rusthuizen, artsen en therapeuten.</p>
    <label for="a-email">E-mailadres</label><input id="a-email" type="email" autocomplete="email" required>
    <label for="a-pw">Wachtwoord</label><input id="a-pw" type="password" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}" minlength="12" required>
    ${mode === 'up' ? '<p class="small soft mt6">Minstens 12 tekens.</p>' : ''}
    <div class="msg ${note ? 'ok' : ''}" id="amsg" aria-live="polite">${esc(note)}</div>
    <button class="btn wfull mt12" id="ago">${mode === 'in' ? 'Inloggen' : 'Account maken'}</button>
    <div class="switch">${mode === 'in' ? 'Nog geen account? <button id="aswitch">Maak er een</button>' : 'Al een account? <button id="aswitch">Log in</button>'}</div>
    <div class="note">Memor bewaart spelresultaten van bewoners op servers in de EU (Parijs). Bewoners staan er met een roepnaam en een kamer, niet met hun volledige naam. Geen diagnose, geen reclame, geen tracking.</div>
  </div></div>`;
  $('#aswitch').onclick = () => authView(mode === 'in' ? 'up' : 'in');
  const submit = async () => {
    const email = $('#a-email').value.trim(), pw = $('#a-pw').value, m = $('#amsg');
    m.className = 'msg'; m.textContent = mode === 'in' ? 'Inloggen…' : 'Account maken…'; $('#ago').disabled = true;
    try {
      if (mode === 'up' && pw.length < 12) throw new Error('Kies een wachtwoord van minstens 12 tekens.');
      if (mode === 'in') {
        keep(await auth('token?grant_type=password', { email, password: pw }));
        if (!(await rpc('claim_app_account', { p_app: 'memor' }, 'public'))) { drop(); throw new Error('Je hebt nog geen Memor-account met dit e-mailadres. Maak er een aan om verder te gaan.'); }
      } else {
        let j;
        try { j = await auth('signup', { email, password: pw, data: { app: 'memor' } }); }
        catch (e) {
          if (e.message !== 'ALREADY') throw e;
          // Het adres hoort al bij een andere JAVAC-app: het juiste wachtwoord maakt hier het account aan.
          try { keep(await auth('token?grant_type=password', { email, password: pw })); }
          catch (e2) { throw new Error('Er bestaat al een account met dit e-mailadres. Gebruik het wachtwoord dat erbij hoort.'); }
          await rpc('register_app_account', { p_app: 'memor' }, 'public');
          j = null;
        }
        if (j) {
          if (!j.access_token) { authView('in', 'Kijk in je mailbox en bevestig je e-mailadres. Log daarna hier in.'); return; }
          keep(j); await rpc('claim_app_account', { p_app: 'memor' }, 'public');
        }
      }
      boot();
    } catch (e) { m.className = 'msg err'; m.textContent = e.message === 'ALREADY' ? 'Er bestaat al een account met dit e-mailadres.' : e.message; $('#ago').disabled = false; }
  };
  $('#ago').onclick = submit;
  $('#a-pw').addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  $('#a-email').focus();
}
function newHomeView() {
  ROOT.innerHTML = `<div class="auth"><div class="panel">
    <div class="mark">${MARK}Memor <span>Beheer</span></div>
    <h1>Je rusthuis of praktijk</h1>
    <p class="soft">Je bent nog geen lid van een team. Maak je rusthuis of praktijk aan; je wordt er beheerder van. Hoor je bij een bestaand team, vraag dan een beheerder om je toe te voegen met ${esc(sess.email)}.</p>
    <fieldset class="bare"><legend class="lbl">Soort</legend>
      <label class="check"><input type="radio" name="h-kind" value="rusthuis" checked>Rusthuis: bewoners spelen op een gedeelde tablet</label>
      <label class="check"><input type="radio" name="h-kind" value="praktijk">Praktijk (arts, therapeut, geheugenkliniek): patiënten spelen op hun eigen gsm</label></fieldset>
    <label for="h-new">Naam</label><input id="h-new" maxlength="80" placeholder="WZC De Linde of Praktijk Dr. Peeters">
    <div class="msg" id="hmsg"></div>
    <button class="btn wfull mt12" id="hgo">Aanmaken</button>
    <div class="switch"><button id="hout">Uitloggen</button></div>
  </div></div>`;
  $('#hout').onclick = () => { drop(); boot(); };
  $('#hgo').onclick = async () => { const n = $('#h-new').value.trim(); if (n.length < 2) { $('#hmsg').className = 'msg err'; $('#hmsg').textContent = 'Geef een naam.'; return; }
    try { await rpc('create_home', { p_name: n, p_kind: $('input[name=h-kind]:checked').value }); boot(); } catch (e) { $('#hmsg').className = 'msg err'; $('#hmsg').textContent = e.message; } };
  $('#h-new').focus();
}
async function boot() {
  D = null;
  if (DEMO) { if (!MEM.residents) demoData(); sess = { uid: 'u1', email: 'demo@voorbeeld.be', at: 'demo' }; }
  if (!sess) return authView();
  try {
    const rows = await api(`staff?user_id=eq.${sess.uid}&select=role,home_id,homes(name,kind)`);
    HOMES = rows.map(r => ({ id: r.home_id, name: r.homes?.name || 'Rusthuis', kind: r.homes?.kind || 'rusthuis', role: r.role })).sort((a, b) => a.name.localeCompare(b.name));
    if (!HOMES.length) return newHomeView();
    H = HOMES.find(h => h.id === localStorage.getItem(HKEY)) || HOMES[0];
    ROOT.innerHTML = '<p class="wrap soft pt40">Gegevens laden…</p>';
    await load(); shell(); route();
  } catch (e) {
    if (!sess) return;
    ROOT.innerHTML = `<div class="auth"><div class="panel"><h1>Er ging iets mis</h1><p class="msg err">${esc(e.message)}</p><button class="btn" id="retry">Opnieuw</button></div></div>`;
    $('#retry').onclick = boot;
  }
}
boot();
})();
