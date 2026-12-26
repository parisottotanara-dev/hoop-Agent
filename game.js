/* Hoop Agent — gioco manageriale: sei un procuratore sportivo nel basket americano.
   Squadre e giocatori sono inventati. Tutto gira nel browser, salvataggio in localStorage. */
'use strict';

/* ================================================================== */
/* Utilità                                                             */
/* ================================================================== */
const SAVE_KEY = 'superAgenteNBA.save.v2';
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
const chance = p => Math.random() < p;
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// sotto il milione (gli stipendi europei) si scrive in migliaia: $450k
const fmtM = m => m < 1 ? '$' + Math.round(m * 1000) + 'k'
  : '$' + (Math.round(m * 100) % 10 ? r2(m).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : r1(m).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })) + 'M';
function fmt$(d) {
  const s = d < 0 ? '-' : ''; d = Math.abs(d);
  if (d >= 999500) return s + '$' + (d / 1e6).toLocaleString('it-IT', { maximumFractionDigits: 2 }) + 'M';
  if (d >= 1e3) return s + '$' + (d < 1e4 ? (d / 1e3).toLocaleString('it-IT', { maximumFractionDigits: 1 }) : Math.round(d / 1e3).toLocaleString('it-IT')) + 'k';
  return s + '$' + Math.round(d);
}

/* ================================================================== */
/* Costanti di gioco                                                   */
/* ================================================================== */
const CAP = 140;          // salary cap (milioni)
const MIN_SAL = 1.2;      // contratto minimo
const MID_LEVEL = 12;     // eccezione per squadre sopra il cap
const MAX_SAL = 50;
// stagione di 30 settimane: 4 di mercato, 24 di campionato (82 partite), playoff e Draft
const REG_WEEKS = 24, FA_WEEKS = 4;
const TURNS_PER_YEAR = FA_WEEKS + REG_WEEKS + 2;
// partite della lega nella settimana w: tre o quattro, 82 in tutto
const lgGamesIn = w => Math.floor(w * 82 / REG_WEEKS) - Math.floor((w - 1) * 82 / REG_WEEKS);
// Europa: stipendi bassi per quasi tutti (fino a EU_STD), e intorno ai giocatori europei girano meno soldi.
// Solo i campioni salgono oltre, fino a EU_MAX (scelta dell'utente del 22/12/2026: massimo 5 milioni)
const EU_MIN = 0.05, EU_STD = 1.15, EU_MAX = 5, EU_ROSTER = 13, EU_ROSTER_MIN = 11;
const EU_MONEY = 0.25;
const LEAGUE_REP = 34; // reputazione con cui la lega americana comincia a risponderti
const LEAGUE_DRAFT_REP = 30; // con un tuo cliente scelto al Draft basta un po' meno
const EU_NAT = { ESP: 'ESP', ITA: 'ITA', FRA: 'FRA', TUR: 'TUR', GRC: 'GRC' };
const EU_FOREIGN = ['SRB', 'SRB', 'LTU', 'SVN', 'DEU', 'GBR', 'ESP', 'ITA', 'FRA', 'GRC', 'TUR', 'NGA', 'SEN', 'CMR', 'BRA', 'ARG', 'AUS', 'USA', 'USA', 'USA'];
const EU_LG_ADJ = { ESP: 1.5, TUR: 1, GRC: 0.5, FRA: -0.5, ITA: -1 };
const EU_CEIL = 68; // chi vale di più non resta (o non va) in Europa: i club non se lo possono permettere
const JUMP_MIN = 68; // sotto questo valore nessuna squadra della lega cerca un giocatore che sta in Europa
const LG_FLOOR = 68; // sotto questo valore la lega americana non ti vuole: si gioca in Europa (nella lega si parte da 70 circa)
const ROOKIE_FLOOR = 58; // i ragazzi appena scelti al Draft possono stare più in basso: sotto questo vanno a farsi le ossa in Europa
const EU_FLOOR = 48; // in Europa si gioca da 50 circa in su (i ragazzi delle giovanili e i gemelli possono stare sotto)
const EU_SLOTS = [70, 67, 64, 62, 60, 58, 57, 56, 54, 53, 52]; // in Europa si gioca un gradino sotto la lega
const SPONSOR_CUT = 0.30; // percentuale dell'agente sugli sponsor (era 0.15: pesavano troppo poco, scelta dell'utente del 04/12/2026)
const POS = ['PG', 'SG', 'SF', 'PF', 'C'];
const POS_IT = { PG: 'Playmaker', SG: 'Guardia', SF: 'Ala piccola', PF: 'Ala grande', C: 'Centro' };

// Le agenzie rivali, con il loro peso: le quattro grandi hanno tanti clienti, le altre meno, le boutique pochi
const RIVAL_W = [
  ['Apex Sports Group', 16], ['Stellar Management', 14], ['Prime Hoops Agency', 12], ['Northline Talent', 10],
  ['Triple Double Partners', 6], ['Courtside Capital', 6], ['Big Apple Talent', 5],
  ['Pick & Roll Management', 3], ['Baseline Agency', 3], ['Full Court Press', 3], ['Fadeaway Group', 3], ['Westcoast Sports Union', 3], ['Golden Buzzer Sports', 3],
  ['Tre Punti Management', 2], ['Mediterráneo Sports', 2], ['Balkan Hoops', 2], ['Parquet & Partners', 1.5], ['Lighthouse Athletes', 1.5], ['Anello d\'Oro Agency', 1.5]];
const RIVALS = RIVAL_W.map(r => r[0]);
function pickRival() { let x = Math.random() * RIVAL_W.reduce((t, r) => t + r[1], 0); for (const [n, w] of RIVAL_W) if ((x -= w) < 0) return n; return RIVALS[0]; }
// TEAMS, BRANDS, CELEBS, STARS e VIP_PLAYERS sono in names.js; EVENTS in events.js; grafica in art.js
const COLLEGES = ['Univ. Bluewater', 'State Tech', 'Riverside College', 'Northern Pines', 'Coastal Univ.',
  'Lakeshore', 'Desert State', 'Mountain View U.', 'Ironwood College', 'Real Madrid B (Spagna)',
  'Olimpia Juniores (Italia)', 'Partizan Youth (Serbia)', 'ASVEL Espoirs (Francia)', 'G-League Ignite', 'Liceo Oak Ridge'];
const FIRST = ['Jalen', 'Marcus', 'Tyrese', 'DeShawn', 'Malik', 'Jordan', 'Caleb', 'Isaiah', 'Andre', 'Darius',
  'Trey', 'Kobe', 'Luca', 'Matteo', 'Nikola', 'Marko', 'Theo', 'Elijah', 'Cameron', 'Xavier', 'Brandon', 'Devin',
  'Zion', 'Amir', 'Jaylen', 'Omar', 'Tariq', 'Reggie', 'Kevin', 'Chris', 'Mason', 'Noah', 'Gabriel', 'Ousmane',
  'Lorenzo', 'Dante', 'Victor', 'Kai', 'Miles', 'Jamal', 'Terrence', 'Rashad', 'Quentin', 'Hugo', 'Aleksej', 'Pau'];
const LAST = ['Johnson', 'Williams', 'Carter', 'Brooks', 'Bennett', 'Harris', 'Coleman', 'Walker', 'Mitchell',
  'Rossi', 'Bianchi', 'Jovic', 'Petrovic', 'Diallo', 'Moreau', 'Okafor', 'Simmons', 'Hayes', 'Freeman', 'Reed',
  'Barnes', 'Fontana', 'Greene', 'Thompson', 'Wallace', 'Price', 'Holloway', 'Banks', 'Dalton', 'Ivanov', 'Silva',
  'Ndiaye', 'Morgan', 'Bryant', 'Kowalski', 'Ramirez', 'Lindqvist', 'Fischer', 'Okoro', 'Sullivan', 'Gatti', 'Marino'];

/* ================================================================== */
/* Stato                                                               */
/* ================================================================== */
let S = null; // stato di gioco

const P = id => S.players[id];
const clients = () => S.clients.map(P).filter(Boolean);
const teamOf = p => (p && p.team != null ? S.teams[p.team] : null);
const teamName = t => t ? (t.lg ? t.name : `${t.city} ${t.name}`) : '—';
/* ---------- Europa e lega americana ---------- */
const isEuT = t => !!(t && t.lg);
const LT = () => S.teams.filter(t => !t.lg);                     // squadre della lega americana
const euTeams = lg => S.teams.filter(t => t.lg && (!lg || t.lg === lg));
const lgName = lg => (EU_LEAGUES.find(x => x[0] === lg) || [, 'Europa'])[1];
const isEuYouth = p => !!(p.school && (p.eclub != null || /\(|^Giovanili/.test(p.school)));
// dove sta un giocatore: Europa ('E') o lega americana ('L'); gli svincolati restano dove giocavano
function zoneOf(p) {
  if (p.team != null) return isEuT(S.teams[p.team]) ? 'E' : 'L';
  if (p.school) return isEuYouth(p) ? 'E' : 'L';
  return p.fz || (p.ovr >= 70 ? 'L' : 'E');
}
const inEu = p => zoneOf(p) === 'E';
const lgOpen = () => !S || S.lgOpen !== false; // le partite iniziate prima dell'Europa hanno già la lega aperta
const zm = p => p && inEu(p) ? EU_MONEY : 1;
// negli imprevisti dell'agenzia (senza un giocatore) finché lavori in Europa girano soldi europei
const evZm = p => p ? zm(p) : lgOpen() ? 1 : EU_MONEY;
const salMin = tid => tid != null && isEuT(S.teams[tid]) ? EU_MIN : MIN_SAL;
const salMax = tid => tid != null && isEuT(S.teams[tid]) ? EU_MAX : MAX_SAL;
const salStep = tid => tid != null && isEuT(S.teams[tid]) ? 0.05 : 0.5;
const rs = (v, tid) => tid != null && isEuT(S.teams[tid]) ? r2(Math.round(v * 20) / 20) : r1(v);
// come rs, ma senza mai superare la cifra: serve quando v è tutto lo spazio che una squadra ha
const rsDown = (v, tid) => { const x = rs(v, tid); return x > v + 0.001 ? rs(x - (tid != null && isEuT(S.teams[tid]) ? 0.05 : 0.1), tid) : x; };
// un ragazzo europeo va al Draft solo dai 19 anni: prima cresce nelle giovanili del suo club
const draftReady = p => !(isEuYouth(p) && p.age < 19);
// quando un giocatore resta senza squadra si ricorda da dove viene
function toFA(p) {
  if (p.loan) { p.team = p.loan.from; p.loan = null; return; } // era in prestito: chi non lo vuole più lo rimanda al suo club
  p.fz = zoneOf(p); if (p.team != null) p.lt = p.team; p.team = null; p.years = 0; p.mktSay = null;
}
const rosterOf = tid => Object.values(S.players).filter(p => p.team === tid && !p.retired);
const payroll = tid => rosterOf(tid).reduce((s, p) => s + p.salary, 0);
const isClient = p => S.clients.includes(p.id);
const seasonLabel = () => `${S.season}-${String((S.season + 1) % 100).padStart(2, '0')}`;
// lo staff ha 10 livelli a passi piccoli: gli effetti contano mezzo livello "vecchio" per ogni livello
const STAFF_MAX = 10;
const sl = k => (S.staff[k] || 0) / 2;
const capacity = () => 4 + Math.floor((S.staff.office || 0) * 1.5);

// quanto piace alle squadre al di là dei numeri: fisso per ogni giocatore
const newAppeal = () => Math.round((Math.random() + Math.random() - 1) * 12) / 100;
/* ---------- Nazionalità ---------- */
// Nella realtà gli stranieri sono circa uno su quattro (125 a inizio 2026-27), e qui deve restare così anche dopo tanti anni
const FOREIGN = 0.25;
const isWorld = p => p.nat !== 'USA'; // gioca per il Mondo all'All-Star Game
// Quanti stranieri nella classe del college: meno quando nella lega sono già troppi, di più quando mancano
function foreignShare() {
  const l = Object.values(S.players).filter(p => p.team != null && !p.retired && !isEuT(teamOf(p)));
  return l.length ? l.filter(isWorld).length / l.length : FOREIGN;
}
const foreignCollege = () => clamp(0.08 + (FOREIGN - foreignShare()) * 2, 0.03, 0.4);
// i ragazzi delle giovanili europee: la prima classe è piena, poi ne nascono meno se in giro ce ne sono già
// (l'anno dopo la partenza arriverebbero al Draft due classi insieme) o se nella lega gli stranieri sono tanti
function euKids() {
  if (!S.turn) return 18;
  const now = Object.values(S.players).filter(p => p.school && !p.retired && isEuYouth(p)).length;
  return Math.round(clamp(Math.min(13 + (FOREIGN - foreignShare()) * 100, 26 - now), 5, 18));
}
// foreign: la parte di stranieri voluta; senza, valgono i pesi di NATIONS
function pickNat(foreign) {
  if (foreign != null && !chance(foreign)) return 'USA';
  const list = Object.entries(NATIONS).filter(([k, n]) => n.w > 0 && (foreign == null || k !== 'USA')), tot = list.reduce((s, [, n]) => s + n.w, 0);
  let x = Math.random() * tot;
  for (const [k, n] of list) { x -= n.w; if (x <= 0) return k; }
  return 'USA';
}
const natName = p => (NATIONS[p.nat] || NATIONS.USA).name;
// un nome non si ripete mai: né tra chi gioca adesso né tra i ritirati nei record (richiesta dell'utente del 23/12/2026)
const nameUsed = name => !!S && (Object.values(S.players).some(p => p.name === name) || !!(S.records && S.records.retired || []).some(r => r.name === name));
function nameFor(nat) {
  const n = NATIONS[nat] && NATIONS[nat].first.length ? NATIONS[nat] : NATIONS.USA;
  for (let i = 0; i < 60; i++) { const x = `${pick(n.first)} ${pick(n.last)}`; if (!nameUsed(x)) return x; }
  for (let i = 0; i < 200; i++) { const x = `${pick(n.first)} ${pick('ABCDEFGHJKLMNPRSTVZ'.split(''))}. ${pick(n.last)}`; if (!nameUsed(x)) return x; }
  return `${pick(n.first)} ${pick(n.last)}`;
}
// partite iniziate prima della v118: tra due omonimi il più conosciuto tiene il nome, l'altro ne prende uno nuovo (mai i tuoi clienti)
function fixTwinNames() {
  const by = {};
  for (const p of Object.values(S.players)) if (!p.retired) (by[p.name] = by[p.name] || []).push(p);
  const w = p => (isClient(p) ? 1e4 : 0) + (p.star || p.vip ? 5e3 : 0) + (p.bond || 0) * 10 + (S.talks && S.talks[p.id] ? 2e3 : 0) + p.ovr;
  for (const l of Object.values(by)) if (l.length > 1)
    for (const p of l.sort((a, b) => w(b) - w(a)).slice(1)) if (!isClient(p) && !p.star && !p.vip) p.name = nameFor(p.nat);
}
// due compagni non hanno lo stesso numero di maglia: lo tiene chi era già in squadra, chi arriva ne sceglie uno libero
function fixNums(news = true) {
  const by = {};
  for (const p of Object.values(S.players)) { if (p.team != null && !p.retired) (by[p.team] = by[p.team] || []).push(p); else p.numT = null; }
  const w = p => (p.numT === p.team ? 1e4 : 0) + (isClient(p) ? 1e3 : 0) + (p.star ? 500 : 0) + p.ovr;
  for (const l of Object.values(by)) {
    const used = new Set();
    for (const p of l.sort((a, b) => w(b) - w(a))) {
      if (used.has(p.num) || p.num == null) {
        const old = p.num, free = NUMBERS.filter(n => !used.has(n) && !l.some(x => x.num === n));
        p.num = pick(free.length ? free : NUMBERS.filter(n => !used.has(n)));
        if (news && isClient(p) && old != null) addNews(`👕 Il numero ${old} ai ${esc(teamName(teamOf(p)))} è già preso: <b>${esc(p.name)}</b> sceglie il ${p.num}.`);
      }
      used.add(p.num); p.numT = p.team;
    }
  }
}
function setNat(p, nat, rename = true) { p.nat = nat; if (rename && !p.star && !p.vip) p.name = nameFor(nat); }
const US_SCHOOLS = COLLEGES.filter(c => !CLUB_NAT[c]);
// dove gioca prima del Draft, coerente con il paese: gli europei spesso restano nei club di casa
function euYouth(p, t) { p.eclub = t.id; return `Giovanili ${t.name}`; }
function schoolFor(p) {
  if (S && S.teams && S.teams.some(t => t.lg)) {
    const home = euTeams().filter(t => EU_NAT[t.lg] === p.nat);
    if (home.length && chance(0.75)) return euYouth(p, pick(home));
    if (p.nat !== 'USA' && p.nat !== 'CAN' && chance(0.5)) return euYouth(p, pick(euTeams()));
    p.eclub = null;
  }
  const club = Object.keys(CLUB_NAT).find(c => CLUB_NAT[c] === p.nat);
  if (club && chance(0.55)) return club;
  return pick(US_SCHOOLS);
}
// salvataggi vecchi: la nazionalità si ricava da squadra giovanile, storia o cognome
function inferNat(p) {
  if (STAR_NAT[p.name]) return STAR_NAT[p.name];
  if (p.school && CLUB_NAT[p.school]) return CLUB_NAT[p.school];
  if (p.star || p.vip) return 'USA';
  if (p.story) for (const [k, n] of Object.entries(NATIONS)) if (k !== 'USA' && n.places.some(pl => p.story.includes(pl))) return k;
  const last = p.name.split(' ').slice(-1)[0];
  for (const [k, n] of Object.entries(NATIONS)) if (k !== 'USA' && n.last.includes(last)) return k;
  return 'USA';
}
function newPlayer(kind) {
  const age = kind === 'prospect' ? randi(18, 22) : randi(21, 34);
  const p = {
    id: S.nextId++, name: '', nat: 'USA', pos: pick(POS), age,
    ovr: 60, pot: 70, team: null, salary: 0, years: 0, comm: 3, morale: 70, hype: 10, appeal: newAppeal(),
    agency: null, noise: gauss(), noise2: gauss(), teamNoise: gauss(), scouted: false,
    injury: 0, sponsors: [], refusals: 0, lockedUntil: 0, lastPitch: -1, lastContact: -1,
    gp: 0, pts: 0, reb: 0, ast: 0, school: null, rookieSeason: null,
    career: { titles: 0, allstar: 0, mvp: 0, roy: 0, seasons: 0 },
    num: pick(NUMBERS), look: genLook(), traits: genTraits(),
  };
  setNat(p, pickNat());
  genBody(p);
  return p;
}
function growPot(p) {
  const room = Math.max(0, 27 - p.age);
  p.pot = clamp(Math.round(p.ovr + room * rand(0.6, 3.2)), p.ovr, 99);
}

/* Valore di mercato (stipendio annuo "giusto", in milioni): nella lega o in Europa, secondo la squadra o dove gioca */
function marketValue(p, tid) {
  return (tid != null ? isEuT(S.teams[tid]) : inEu(p)) ? euValue(p) : lgValue(p);
}
// in Europa i soldi sono pochi: una stella europea arriva a EU_STD, solo chi vale circa 80 o più va oltre
function euValue(p) {
  let o = p.ovr;
  if (p.age < 25) o += (p.pot - p.ovr) * 0.15;
  if (p.age > 31) o -= (p.age - 31) * 1.3;
  const x = clamp((o - 40) / 35, 0, 1.1);
  const fame = clamp(((p.hype || 0) - 25) / 500, -0.04, 0.12);
  const k = 1 + (p.appeal || 0) + fame, star = clamp((o - 78) / 14, 0, 1) * (EU_MAX - EU_STD);
  return clamp(r2(Math.min((0.05 + Math.pow(x, 2.2)) * k, EU_STD) + star * k), EU_MIN, EU_MAX);
}
function lgValue(p) {
  let o = p.ovr;
  if (p.age < 25) o += (p.pot - p.ovr) * 0.15;
  if (p.age > 31) o -= (p.age - 31) * 1.3;
  const x = clamp((o - 58) / 37, 0, 1.15);
  // conta anche quanto è famoso, come gioca davvero e quanto piace alle squadre (ognuno ha il suo mercato)
  const ppg = p.gp >= 10 ? p.pts / p.gp : null;
  const prod = ppg == null ? 0 : clamp((ppg - Math.max(2, (p.ovr - 45) * 0.42)) / 60, -0.08, 0.1);
  const fame = clamp(((p.hype || 0) - 25) / 500, -0.04, 0.12);
  return clamp(r1((MIN_SAL + 54 * Math.pow(x, 2.1)) * (1 + (p.appeal || 0) + prod + fame)), MIN_SAL, MAX_SAL);
}

function scoutSD() { return Math.max(1.5, 9 - sl('scout') * 1.5); }
function shownOvr(p) {
  if (p.team != null || isClient(p) || p.scouted || !p.school) return p.ovr;
  return clamp(Math.round(p.ovr + p.noise2 * scoutSD() * 0.5), 30, 99);
}
function shownPot(p) {
  if (!p.school) return p.pot;
  const k = isClient(p) || p.scouted ? 0.25 : 1;
  // se l'informatore ne sa più dello scout, vale la sua stima
  if (!isClient(p) && p.intelPot != null && p.intelSd < scoutSD() * k) return clamp(p.intelPot, shownOvr(p), 99);
  return clamp(Math.round(p.pot + p.noise * scoutSD() * k), shownOvr(p), 99);
}
const exact = p => isClient(p) || p.scouted || !p.school;
// rarità della figurina secondo la valutazione
const RARITY = [[94, 'opale'], [89, 'diamante'], [84, 'rubino'], [78, 'smeraldo'], [70, 'oro'], [60, 'argento'], [0, 'bronzo']];
const rarity = o => RARITY.find(([m]) => o >= m)[1];
// la valutazione nel colore della rarità (coperta se è solo una stima)
const ovrTier = p => exact(p) ? rarity(shownOvr(p)) : 'cov';
// valore come lo percepisci tu (per i prospetti si basa sulle stime dello scout)
const shownValue = p => exact(p) ? marketValue(p) : marketValue({ ...p, ovr: shownOvr(p), pot: shownPot(p) });

function newGame(agencyName, agentName) {
  S = {
    v: 2, namesV: 3, agency: agencyName || 'Hoop Dreams Agency', agent: agentName || 'Agente',
    cash: 50000, rep: 5, staffV: 2, season: 2026, phase: 'fa', week: 1, turn: 0,
    staff: { scout: 0, legal: 0, marketing: 0, office: 0, informer: 0, hq: 0, academy: 0, center: 0 }, intel: [],
    teams: TEAMS.map((t, i) => ({ id: i, city: t[0], name: t[1], abbr: t[2], market: t[3], color: t[4], color2: t[5], w: 0, l: 0 })),
    players: {}, clients: [], offers: [], inbox: [], news: [], nextId: 1, nextEv: 1,
    goals: {}, debtWeeks: 0, history: [], lastChampion: null, over: false,
    seasonIncome: 0, seasonExpense: 0, recentEv: [], tutorialDone: false, teamRel: {}, brandRel: {}, talks: {},
  };
  // squadre: prima le star (nomi parodia, nella loro squadra), poi giocatori inventati
  const slots = [84, 79, 76, 74, 73, 72, 71, 70, 70, 69, 69, 68, 68]; // nella lega anche l'ultimo della panchina è un giocatore vero
  for (const t of S.teams) {
    const boost = gauss() * 2.5;
    const stars = STARS.filter(x => x[1] === t.abbr);
    for (const [name, , pos, age, ovr, num] of stars) {
      const p = newPlayer('pro');
      Object.assign(p, { name, pos, age, ovr, num, team: t.id, star: true, nat: STAR_NAT[name] || 'USA' }); genBody(p);
      growPot(p);
      p.salary = clamp(r1(marketValue(p) * rand(0.9, 1.1)), MIN_SAL, MAX_SAL);
      p.years = randi(1, 4);
      p.agency = pickRival();
      p.hype = clamp(Math.round((ovr - 70) * 2.5), 10, 80);
      p.career.seasons = Math.max(0, age - 20);
      S.players[p.id] = p;
    }
    for (const base of slots.slice(stars.length)) {
      const p = newPlayer('pro');
      p.ovr = clamp(Math.round(base + boost + gauss() * 3), LG_FLOOR, 97);
      growPot(p);
      p.team = t.id;
      p.salary = clamp(r1(marketValue(p) * rand(0.75, 1.15)), MIN_SAL, MAX_SAL);
      p.years = randi(1, 4);
      p.agency = chance(0.85) ? pickRival() : null;
      p.career.seasons = Math.max(0, p.age - 21);
      S.players[p.id] = p;
    }
  }
  // free agent iniziali
  for (let i = 0; i < 45; i++) {
    const p = newPlayer('pro');
    p.ovr = clamp(Math.round(70 + gauss() * 3), LG_FLOOR - 2, 82);
    growPot(p);
    p.agency = chance(0.6) ? pickRival() : null;
    p.career.seasons = Math.max(0, p.age - 21); p.fz = 'L';
    S.players[p.id] = p;
  }
  // l'Europa: cinque campionati, i loro club e i loro svincolati
  addEuTeams();
  euFreeAgents(40);
  // personaggi famosi che giocano: metà free agent, metà prospetti
  const vips = shuffle([...VIP_PLAYERS]);
  const kidName = vips.pop();
  vips.forEach((name, i) => {
    const p = newPlayer(i % 2 ? 'prospect' : 'pro');
    p.name = name; p.vip = true; p.hype = 35; p.nat = STAR_NAT[name] || 'USA';
    if (i % 2) { p.ovr = randi(52, 66); p.pot = clamp(p.ovr + randi(8, 25), p.ovr + 3, 95); p.school = schoolFor(p); }
    else { p.ovr = randi(58, 74); growPot(p); p.career.seasons = Math.max(0, p.age - 21); p.fz = 'L'; }
    p.agency = chance(0.4) ? pickRival() : null;
    S.players[p.id] = p;
  });
  genDraftClass();
  // clienti iniziali: si comincia in Europa, con un veterano in un club di metà classifica e un ragazzo delle giovanili
  const vet = newPlayer('pro'), vt = pick(euTeams().filter(t => t.market <= 0.6));
  setNat(vet, chance(0.6) ? EU_NAT[vt.lg] : pick(EU_FOREIGN));
  Object.assign(vet, { age: randi(24, 29), ovr: randi(61, 65), team: vt.id, years: 2, comm: 3, morale: 75 });
  growPot(vet); vet.salary = rs(euValue(vet), vt.id); vet.career.seasons = 4;
  S.players[vet.id] = vet; S.clients.push(vet.id);
  const kid = newPlayer('prospect');
  Object.assign(kid, { name: kidName, vip: true, nat: STAR_NAT[kidName] || 'USA', hype: 35, age: 17, ovr: 56, pot: 78, comm: 3, morale: 80 });
  kid.school = euYouth(kid, pick(euTeams().filter(t => t.market >= 0.5)));
  S.players[kid.id] = kid; S.clients.push(kid.id);

  // prima stagione: il ragazzo esplode a metà stagione e un colpo di scena arriva entro l'undicesima settimana
  S.first = { kid: kid.id, rareAt: randi(6, 11) };
  S.unl = {}; S.unlNew = []; S.lgOpen = false;
  // i ragazzi che giocano in Europa arrivano al Draft dal secondo anno: la lega americana non si apre alla prima stagione
  for (const p of Object.values(S.players)) if (p.school && isEuYouth(p) && p.age > 18) { p.pot = Math.min(99, p.pot + (p.age - 18)); p.age = 18; }
  addNews(`🏢 Nasce <b>${esc(S.agency)}</b>! Primi clienti: ${esc(vet.name)} (${esc(teamName(vt))}) e il giovane ${esc(kid.name)}.`, 'gold');
  addNews('🌍 Si comincia dall\'<b>Europa</b>: i giocatori della lega americana ti risponderanno quando avrai un nome, o quando un tuo cliente arriverà al Draft.');
  addNews('📋 È iniziato il mercato estivo: guarda nel <b>Mercato</b> e firma nuovi clienti.');
  fixNums(false);
  makeOffersForClientFAs();
  newChallenges();
  recInit();
  save();
}

function genDraftClass() {
  const foreign = foreignCollege();
  for (let i = 0; i < 72; i++) {
    const p = newPlayer('prospect'); setNat(p, pickNat(foreign));
    const tier = Math.random();
    p.ovr = clamp(Math.round((tier < 0.08 ? 66 : tier < 0.3 ? 60 : 54) + gauss() * 4), 42, 74);
    p.pot = clamp(Math.round(p.ovr + rand(6, 28) - (p.age - 19) * 2), p.ovr + 3, 99);
    p.school = schoolFor(p);
    p.agency = chance(0.3) ? pickRival() : null;
    S.players[p.id] = p;
  }
  // ragazzi delle giovanili europee: i più piccoli arrivano al Draft solo a 19 anni
  if (S.teams.some(t => t.lg)) for (let i = euKids(); i > 0; i--) {
    const p = newPlayer('prospect');
    setNat(p, pick(EU_FOREIGN.filter(n => n !== 'USA')));
    p.age = randi(16, 20);
    p.ovr = clamp(Math.round((chance(0.1) ? 62 : 54) - (19 - p.age) * 2 + gauss() * 4), 40, 70);
    p.pot = clamp(Math.round(p.ovr + rand(8, 30) - (p.age - 19) * 2), p.ovr + 4, 99);
    const home = euTeams().filter(t => EU_NAT[t.lg] === p.nat);
    p.school = euYouth(p, pick(home.length ? home : euTeams()));
    p.agency = chance(0.2) ? pickRival() : null;
    S.players[p.id] = p;
  }
}
/* ---------- Club europei ---------- */
function euPlayer(t, ovr) {
  const p = newPlayer('pro');
  if (chance(0.55)) setNat(p, EU_NAT[t.lg]); else if (chance(0.6)) setNat(p, pick(EU_FOREIGN));
  p.ovr = clamp(Math.round(ovr), EU_FLOOR, 80); growPot(p);
  p.team = t.id; p.salary = clamp(rs(euValue(p) * rand(0.8, 1.15), t.id), EU_MIN, EU_MAX); p.years = randi(1, 3);
  p.agency = chance(0.7) ? pickRival() : null;
  p.career.seasons = Math.max(0, p.age - 20);
  S.players[p.id] = p;
  return p;
}
function addEuTeams() {
  const base = S.teams.length;
  EU_TEAMS.forEach(([lg, city, name, abbr, market, color, color2], i) => {
    const t = { id: base + i, lg, city, name, abbr, market, color, color2, w: 0, l: 0 };
    S.teams.push(t);
    const boost = (market - 0.5) * 5 + (EU_LG_ADJ[lg] || 0) + gauss() * 2;
    for (const b of EU_SLOTS) euPlayer(t, b + boost + gauss() * 3.5);
    t.budget = r2(payroll(t.id) * 1.2 + 0.4);
  });
  for (const [lg] of EU_LEAGUES) for (let i = 0; i < 2; i++) makeEuFlag(pick(euTeams(lg).filter(t => !rosterOf(t.id).some(p => p.euLoyal))), null);
}
/* Bandiere d'Europa: giocatori forti abbastanza per la lega americana che scelgono di restare a casa */
function makeEuFlag(t, p) {
  if (!t) return null;
  if (!p) { p = euPlayer(t, randi(70, 77)); setNat(p, EU_NAT[t.lg]); p.age = randi(24, 30); p.career.seasons = p.age - 20; p.pot = p.age >= 28 ? p.ovr : Math.max(p.ovr, Math.min(p.pot, p.ovr + 3, 82)); }
  p.pot = Math.max(p.pot, p.ovr); p.euLoyal = true; p.salary = clamp(rs(euValue(p) * 1.15, t.id), EU_MIN, EU_MAX); t.budget = r2((t.budget || 0) + 0.5);
  return p;
}
// a ogni estate, se le bandiere sono poche, un europeo forte del suo paese diventa una nuova bandiera
function euFlagsSeason() {
  const flags = euTeams().flatMap(t => rosterOf(t.id)).filter(p => p.euLoyal && p.ovr >= 68 && p.age <= 32); // quelle calate restano legate all'Europa ma non contano più
  for (let k = flags.length; k < 9; k++) {
    const c = euTeams().flatMap(t => rosterOf(t.id)).filter(p => !p.euLoyal && !isClient(p) && p.age <= 30 && p.ovr >= 64 && EU_NAT[teamOf(p).lg] === p.nat).sort((a, b) => b.ovr - a.ovr)[0];
    if (!c) break;
    if (c.ovr < 70) c.ovr = Math.min(c.ovr + randi(3, 6), 76); // la bandiera nasce da chi è esploso in casa sua
    makeEuFlag(teamOf(c), c);
  }
}
function euFreeAgents(n) {
  for (let i = 0; i < n; i++) {
    const p = newPlayer('pro');
    if (chance(0.7)) setNat(p, pick(EU_FOREIGN));
    p.ovr = clamp(Math.round(55 + gauss() * 4), EU_FLOOR, 67); growPot(p);
    p.agency = chance(0.5) ? pickRival() : null; p.fz = 'E';
    p.career.seasons = Math.max(0, p.age - 21);
    S.players[p.id] = p;
  }
}

/* ================================================================== */
/* Notizie, eventi, salvataggio                                        */
/* ================================================================== */
function phaseLabel() {
  return { fa: `Mercato estivo · sett. ${S.week}/${FA_WEEKS}`, reg: `Stagione regolare · sett. ${S.week}/${REG_WEEKS}`,
    po: lgOpen() ? 'Playoff' : 'Fine stagione', draft: lgOpen() ? 'Draft' : 'Estate' }[S.phase];
}
// finché la lega americana è chiusa playoff e Draft non si vedono: si parla di fine stagione ed estate
const phaseShort = () => ({ fa: 'Mercato', reg: 'Stagione', po: lgOpen() ? 'Playoff' : 'Fine stagione', draft: lgOpen() ? 'Draft' : 'Estate' }[S.phase]);
function addNews(text, cls = '') {
  S.news.unshift({ when: `${seasonLabel()} · ${phaseLabel()}`, text, cls });
  if (S.news.length > 80) S.news.length = 80;
}
function save() {
  if (!S) return;
  S.savedAt = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* storage pieno o bloccato */ }
  Cloud.schedule();
  Acct.schedule();
}
// salvataggi vecchi: aggiorna i nomi parodia che sono stati cambiati (giocatori, record, premi, notizie, tutto)
function fixNames() {
  if (!S || S.namesV >= 3) return;
  const keys = Object.keys(RENAMED).sort((a, b) => b.length - a.length);
  const re = new RegExp(keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
  try { S = JSON.parse(JSON.stringify(S).replace(re, m => RENAMED[m])); } catch (e) { /* lascia i nomi com'erano */ }
  S.namesV = 3;
}
function load() {
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) { S = JSON.parse(raw); fixNames(); return true; } } catch (e) { /* ignora */ }
  return false;
}
function hasLocalSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }

/* Salvataggio sul proprio account claude.ai, quando il gioco è aperto come Artifact.
   Fuori da claude.ai window.claude non esiste e resta solo il salvataggio locale. */
const Cloud = {
  doc: null, timer: null,
  async init() {
    if (!window.claude || !window.claude.use || typeof CompressionStream === 'undefined') return;
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return;
      const id = await user.id();
      this.doc = db.collection('data/users/' + id).doc('partita2');
      const snap = await this.doc.get();
      const d = snap && snap.exists ? snap.data() : null;
      if (d && d.data && (!S || (d.savedAt || 0) > (S.savedAt || 0))) {
        S = JSON.parse(await gunzip(d.data)); fixNames();
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* ignora */ }
        UI.render();
      } else if (S) this.schedule();
    } catch (e) { this.doc = null; }
  },
  schedule() {
    if (!this.doc) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.push(), 1500);
  },
  async push() {
    if (!this.doc || !S) return;
    try { await this.doc.set({ data: await gzip(JSON.stringify(S)), savedAt: S.savedAt, v: 1 }); } catch (e) { /* riprova al prossimo salvataggio */ }
  },
  async clear() { clearTimeout(this.timer); if (this.doc) try { await this.doc.delete(); } catch (e) { /* ignora */ } },
};
/* ================================================================== */
/* Account (Firebase): accesso con Google o con email e partita online */
/* ================================================================== */
// Niente librerie di Firebase: si parla direttamente con i suoi indirizzi, così il gioco resta leggero.
// La partita sta in Firestore in saves/{uid}, compressa. Le regole di Firestore fanno leggere a ognuno solo la sua.
const FB = {
  key: 'AIzaSyDWbKwWF2r4rGRCix4MS7usC7NFsHTfqyU',
  project: 'hoop-agent',
  // "ID client web" dell'accesso con Google (Firebase → Authentication → Google). Vuoto = pulsante Google nascosto.
  gClient: '70858337691-7lmaue8uitg07dnshs7ecu6tv7i0e1si.apps.googleusercontent.com',
};
const ACCT_KEY = 'hoopAgent.account', WELCOME_KEY = 'hoopAgent.benvenuto';
const Acct = {
  st: null, timer: null, busy: false,
  get enabled() { return /^https?:$/.test(location.protocol) && !window.claude && !/(^|\.)itch\.(zone|io)$/.test(location.hostname) && typeof CompressionStream !== 'undefined'; },
  get user() { return this.st && this.st.uid ? this.st : null; },
  read() { try { this.st = JSON.parse(localStorage.getItem(ACCT_KEY) || 'null'); } catch (e) { this.st = null; } return this.st; },
  write() { try { this.st ? localStorage.setItem(ACCT_KEY, JSON.stringify(this.st)) : localStorage.removeItem(ACCT_KEY); } catch (e) { /* ignora */ } },
  welcomeDone() { try { localStorage.setItem(WELCOME_KEY, '1'); } catch (e) { /* ignora */ } },
  showWelcome() { let seen = false; try { seen = !!localStorage.getItem(WELCOME_KEY); } catch (e) { /* ignora */ } return this.enabled && !this.user && !seen; },
  // errori di Firebase tradotti per chi gioca
  msg(code) {
    code = String(code || '');
    if (/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND/.test(code)) return 'Email o password sbagliate.';
    if (/EMAIL_EXISTS/.test(code)) return 'C\'è già un account con questa email: tocca "Entra".';
    if (/WEAK_PASSWORD/.test(code)) return 'La password deve avere almeno 6 caratteri.';
    if (/INVALID_EMAIL|MISSING_EMAIL/.test(code)) return 'Questa email non sembra giusta.';
    if (/MISSING_PASSWORD/.test(code)) return 'Scrivi la password.';
    if (/TOO_MANY_ATTEMPTS/.test(code)) return 'Troppi tentativi. Riprova tra qualche minuto.';
    if (/USER_DISABLED/.test(code)) return 'Questo account è stato bloccato.';
    if (/CREDENTIAL_TOO_OLD|TOKEN_EXPIRED|USER_NOT_FOUND/.test(code)) return 'Per sicurezza esci, rientra e riprova.';
    if (/NET/.test(code)) return 'Serve internet per farlo. Controlla la connessione.';
    return 'Qualcosa non ha funzionato. Riprova tra poco.';
  },
  async api(path, body) {
    let r;
    try { r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${path}?key=${FB.key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    catch (e) { throw new Error('NET'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((j.error && j.error.message) || 'HTTP_' + r.status);
    return j;
  },
  logged(j, how) {
    const old = this.st && this.st.uid === j.localId ? this.st : {};
    this.st = { uid: j.localId, email: j.email || old.email || '', how, idToken: j.idToken, refresh: j.refreshToken, exp: Date.now() + (+j.expiresIn || 3600) * 1000, syncT: old.syncT, dirty: old.dirty };
    this.write(); this.welcomeDone(); track('accesso-' + how);
  },
  async token() {
    if (!this.user) throw new Error('USER_NOT_FOUND');
    if (Date.now() < this.st.exp - 60000) return this.st.idToken;
    let r;
    try { r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${FB.key}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(this.st.refresh) }); }
    catch (e) { throw new Error('NET'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const m = (j.error && j.error.message) || 'TOKEN_EXPIRED'; if (/TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED|INVALID_REFRESH/.test(m)) this.signOut(true); throw new Error(m); }
    Object.assign(this.st, { idToken: j.id_token, refresh: j.refresh_token, exp: Date.now() + (+j.expires_in || 3600) * 1000 }); this.write();
    return this.st.idToken;
  },
  async signIn(email, pw) { this.logged(await this.api('signInWithPassword', { email, password: pw, returnSecureToken: true }), 'email'); },
  async signUp(email, pw) { this.logged(await this.api('signUp', { email, password: pw, returnSecureToken: true }), 'email'); },
  async resetPw(email) { await this.api('sendOobCode', { requestType: 'PASSWORD_RESET', email }); },
  // Google: si va alla pagina di Google e si torna qui con il lasciapassare nell'indirizzo (funziona anche con l'app installata)
  google() {
    if (!FB.gClient) return;
    const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
    const g = { state: rnd(), nonce: rnd() };
    try { localStorage.setItem('hoopAgent.google', JSON.stringify(g)); } catch (e) { /* ignora */ }
    const q = new URLSearchParams({ client_id: FB.gClient, redirect_uri: location.origin + '/', response_type: 'id_token', scope: 'openid email profile', nonce: g.nonce, state: g.state, prompt: 'select_account' });
    location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + q;
  },
  async googleBack() {
    if (!/id_token=|error=/.test(location.hash)) return false;
    const h = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, '', location.pathname + location.search);
    let g = null; try { g = JSON.parse(localStorage.getItem('hoopAgent.google') || 'null'); localStorage.removeItem('hoopAgent.google'); } catch (e) { /* ignora */ }
    const t = h.get('id_token');
    if (!t || !g || h.get('state') !== g.state) { if (h.get('error') !== 'access_denied') toast('L\'accesso con Google non è andato a buon fine. Riprova.', 'bad', 'Accesso'); return false; }
    try {
      const pl = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (pl.nonce !== g.nonce) throw new Error('NONCE');
      this.logged(await this.api('signInWithIdp', { postBody: `id_token=${t}&providerId=google.com`, requestUri: location.origin + '/', returnSecureToken: true, returnIdpCredential: true }), 'google');
      return true;
    } catch (e) { toast(this.msg(e.message), 'bad', 'Accesso con Google'); return false; }
  },
  signOut(quiet) {
    clearTimeout(this.timer); this.st = null; this.write();
    if (!quiet) { track('uscita'); toast('Sei uscito. La partita resta su questo telefono.', 'info', 'Account'); }
    UI.closeModal(); UI.render();
  },
  docUrl() { return `https://firestore.googleapis.com/v1/projects/${FB.project}/databases/(default)/documents/saves/${this.st.uid}`; },
  async pull() {
    const r = await fetch(this.docUrl(), { headers: { Authorization: 'Bearer ' + await this.token() } }).catch(() => { throw new Error('NET'); });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('HTTP_' + r.status);
    const f = (await r.json()).fields || {}, v = k => f[k] ? (f[k].stringValue != null ? f[k].stringValue : f[k].integerValue) : null;
    return { d: v('d'), t: +v('t') || 0, season: v('s') || '', agency: v('a') || '' };
  },
  async push() {
    if (!this.user || !S) return;
    clearTimeout(this.timer);
    const t = Date.now();
    const body = { fields: { d: { stringValue: await gzip(JSON.stringify(S)) }, t: { integerValue: String(t) }, s: { stringValue: seasonLabel() }, a: { stringValue: S.agency || '' }, v: { integerValue: '1' } } };
    const r = await fetch(this.docUrl(), { method: 'PATCH', headers: { Authorization: 'Bearer ' + await this.token(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw new Error('NET'); });
    if (!r.ok) throw new Error('HTTP_' + r.status);
    if (this.user) { this.st.syncT = t; this.st.dirty = false; this.write(); }
  },
  // dopo ogni salvataggio: la copia online parte qualche secondo dopo, così non si manda una copia a ogni tocco
  schedule() {
    if (!this.user || this.busy) return;
    if (!this.st.dirty) { this.st.dirty = true; this.write(); }
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.push().catch(() => { /* riprova al prossimo salvataggio */ }), 4000);
  },
  flush() { if (this.user && this.st.dirty && this.timer) this.push().catch(() => { /* ignora */ }); },
  async adopt(rem) {
    const obj = JSON.parse(await gunzip(rem.d));
    this.busy = true;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(obj)); } catch (e) { this.busy = false; throw new Error('SPACE'); }
    this.st.syncT = rem.t; this.st.dirty = false; this.write();
    try { sessionStorage.setItem('hoopAgent.ritrovata', obj.agency || '1'); } catch (e) { /* ignora */ }
    location.reload();
  },
  // all'avvio e dopo l'accesso: chi è più nuovo, la partita sul telefono o quella online?
  async sync(after) {
    if (!this.user) return;
    let rem;
    try { rem = await this.pull(); } catch (e) { return; }
    const st = this.st;
    if (!rem || !rem.d) { if (S) await this.push().catch(() => {}); return after && after(); }
    if (!S) return this.adopt(rem);
    if (rem.t === st.syncT) { if (st.dirty) await this.push().catch(() => {}); return after && after(); }
    if (st.syncT && rem.t > st.syncT && !st.dirty) return this.adopt(rem);
    UI.acctConflict(rem);
  },
  async init() {
    if (!this.enabled) return;
    this.read();
    try { const a = sessionStorage.getItem('hoopAgent.ritrovata'); if (a) { sessionStorage.removeItem('hoopAgent.ritrovata'); toast(`Bentornato! Ecco la partita di ${a}.`, 'good', 'Partita ritrovata'); } } catch (e) { /* ignora */ }
    const back = await this.googleBack();
    if (back) UI.render();
    if (this.user) await this.sync(back ? () => { UI.render(); toast('Da ora la partita si salva anche online.', 'good', 'Sei dentro'); } : null);
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.flush(); });
  },
  // cancella la partita online e l'account
  async remove() {
    const tok = await this.token();
    const r = await fetch(this.docUrl(), { method: 'DELETE', headers: { Authorization: 'Bearer ' + tok } }).catch(() => { throw new Error('NET'); });
    if (!r.ok && r.status !== 404) throw new Error('HTTP_' + r.status);
    await this.api('delete', { idToken: tok });
    track('account-cancellato'); this.signOut(true);
  },
};
/* ================================================================== */
/* Pareri, statistiche anonime e copia del salvataggio                 */
/* ================================================================== */
// Indirizzo del modulo per i pareri (Tally o Google Form). Vuoto = non ancora pronto.
const FEEDBACK_URL = 'https://tally.so/r/GezAle';
const GAME_VERSION = '1.0';
// Statistiche anonime senza cookie (GoatCounter): si caricano solo dal sito, non dalla chat.
function track(name) {
  try {
    whenCounter(() => window.goatcounter.count({ path: 'evento/' + name, title: name, event: true }));
  } catch (e) { /* le statistiche non devono mai bloccare il gioco */ }
}
// con una connessione lenta il contatore arriva tardi: si riprova per mezzo minuto
function whenCounter(fn, tries = 10) {
  if (window.goatcounter && window.goatcounter.count) { try { fn(); } catch (e) { /* ignora */ } }
  else if (tries > 0) setTimeout(() => whenCounter(fn, tries - 1), 3000);
}
// chi torna a giocare: il primo giorno e l'ultimo giorno di gioco restano solo su questo dispositivo
const VISIT_KEY = 'superAgenteNBA.visite';
function trackVisit() {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const v = JSON.parse(localStorage.getItem(VISIT_KEY) || 'null') || { first: today, last: null };
    if (v.last !== today) {
      const days = Math.round((new Date(today) - new Date(v.first)) / 864e5);
      if (v.last) track(days <= 1 ? 'ritorno-giorno-dopo' : days <= 7 ? 'ritorno-entro-7-giorni' : days <= 30 ? 'ritorno-entro-30-giorni' : 'ritorno-dopo-30-giorni');
      else track('prima-visita');
      track(matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'aperto-da-icona' : 'aperto-dal-browser');
      v.last = today; localStorage.setItem(VISIT_KEY, JSON.stringify(v));
      return true;
    }
  } catch (e) { /* ignora */ }
  return false;
}
// l'app rimasta aperta sul telefono non si ricarica: se la riprendi un altro giorno conta come una visita nuova
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && trackVisit()) whenCounter(() => window.goatcounter.count());
});
// chi gioca davvero, non solo chi apre: una volta al giorno, quando fa passare una settimana
function trackPlay() {
  try {
    const today = new Date().toISOString().slice(0, 10), v = JSON.parse(localStorage.getItem(VISIT_KEY) || 'null');
    if (!v || v.play === today) return;
    v.play = today; localStorage.setItem(VISIT_KEY, JSON.stringify(v));
    track('ha-giocato');
  } catch (e) { /* ignora */ }
}
function openFeedback() {
  track('parere-aperto');
  if (!FEEDBACK_URL) return toast('Il modulo per i pareri arriva a breve. Grazie per la pazienza!', 'info', 'Quasi pronto');
  const q = new URLSearchParams({ versione: GAME_VERSION, stagione: S ? seasonLabel() : 'nessuna', stagioni_giocate: S ? S.history.length : 0,
    clienti: S ? S.clients.length : 0, dispositivo: /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone/iPad' : /Android/.test(navigator.userAgent) ? 'Android' : 'computer' });
  window.open(FEEDBACK_URL + (FEEDBACK_URL.includes('?') ? '&' : '?') + q, '_blank', 'noopener');
}
// esporta: un file da tenere (o un codice da copiare) con tutta la partita
function saveFileName() { return `hoop-agent-${(S.agency || 'partita').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${S.season}.json`; }
async function exportSave() {
  save(); S.lastExport = S.season; save();
  // dentro la chat di Claude non si possono scaricare file: lì si usa il codice
  if (window.claude && window.claude.use) return copySaveCode();
  const text = JSON.stringify(S), name = saveFileName();
  track('salvataggio-esportato');
  try {
    const file = new File([text], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Salvataggio Hoop Agent' }); return { msg: 'Salvataggio pronto: tienilo in un posto sicuro (File, Drive, una mail a te stesso).', type: 'good' }; }
  } catch (e) { if (e && e.name === 'AbortError') return { msg: 'Esportazione annullata.', type: 'info' }; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  return { msg: `Ho scaricato il file ${name}. Tienilo da parte: con quello riprendi la partita anche su un altro telefono.`, type: 'good' };
}
async function copySaveCode() {
  save(); S.lastExport = S.season; save();
  const code = typeof CompressionStream !== 'undefined' ? 'SAN1:' + await gzip(JSON.stringify(S)) : JSON.stringify(S);
  try { await navigator.clipboard.writeText(code); track('codice-copiato'); return { msg: 'Codice copiato. Incollalo in una nota o mandalo a te stesso: serve per riprendere la partita.', type: 'good' }; }
  catch (e) {
    // copia automatica bloccata: mostro il codice da copiare a mano
    UI.openModal(`<h3>Il codice della tua partita</h3><p class="small">Tieni premuto nel riquadro, seleziona tutto e copia. Incollalo in una nota o mandalo a te stesso.</p>
      <textarea id="imp-code" rows="6" readonly>${esc(code)}</textarea><div class="actions"><button class="btn" onclick="UI.closeModal()">Fatto</button></div>`);
    const ta = document.getElementById('imp-code'); if (ta) { ta.focus(); ta.select(); }
    return { msg: 'Copia il codice dal riquadro.', type: 'info' };
  }
}
// importa: da file o da codice. Controlla che sia davvero una partita prima di sovrascrivere.
async function readSave(text) {
  text = String(text || '').trim();
  let obj = null;
  try {
    if (text.startsWith('SAN1:')) obj = JSON.parse(await gunzip(text.slice(5)));
    else obj = JSON.parse(text);
  } catch (e) { return null; }
  if (!obj || typeof obj !== 'object' || !obj.players || !obj.teams || !obj.clients || !obj.agency) return null;
  return obj;
}
function applyImport(obj) {
  obj.savedAt = Date.now(); // così vince anche sul salvataggio nel cloud
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(obj)); } catch (e) { return { msg: 'Il telefono non ha spazio per salvare la partita.', type: 'bad' }; }
  track('salvataggio-importato');
  setTimeout(() => location.reload(), 300);
  return { msg: `Partita di ${obj.agency} caricata (stagione ${obj.season}-${String(obj.season + 1).slice(2)}).`, type: 'good' };
}
async function gzip(str) {
  const buf = new Uint8Array(await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(bin);
}
async function gunzip(b64) {
  const bin = atob(b64), buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}

/* ================================================================== */
/* Economia agenzia                                                    */
/* ================================================================== */
const STAFF = {
  scout: { name: 'Rete di scout', icon: '🔭', desc: 'Stime più precise sul potenziale dei prospetti, e ogni livello fa costare meno le osservazioni (fino a 4 a settimana).' },
  legal: { name: 'Ufficio legale', icon: '⚖️', desc: 'Avvocati più bravi: le squadre finiscono per offrire qualcosa in più ai tuoi clienti.' },
  marketing: { name: 'Marketing', icon: '📣', desc: 'Il tuo nome gira di più: gli sponsor pagano meglio i tuoi clienti e i giocatori ti conoscono già quando li contatti.' },
  office: { name: 'Uffici', icon: '🏢', desc: 'Uffici più grandi e più collaboratori: puoi seguire più clienti.' },
  hq: { name: 'Sede', icon: '🏙️', desc: 'Una sede che fa colpo: i giocatori accettano più volentieri di incontrarti e il tuo nome resta sulla bocca di tutti.' },
  academy: { name: 'Accademia giovanile', icon: '🎓', desc: 'Ogni estate forma ragazzi che arrivano al Draft già legati a te. Un\'accademia più grande attira ragazzi migliori, e ogni tanto ci passa un talento generazionale da trasformare in campione.' },
  center: { name: 'Centro di allenamento', icon: '🏋️', desc: 'Palestre, piscina, medici e campi tutti per i tuoi clienti. Si fanno male meno spesso, guariscono prima e da veterani calano più piano.' },
  informer: { name: 'Informatore', icon: '🕵️', desc: 'Ti passa soffiate sui prospetti del prossimo Draft: potenziale, chi vuole essere seguito, chi sta per firmare con un rivale. All\'inizio è scarso e a volte sbaglia.' },
};
// Cosa dà davvero ogni reparto a un certo livello, in numeri (scelta dell'utente del 16/12/2026: "numeri veri negli aumenti dello staff").
// Usa le stesse formule del gioco (metà del livello, come sl(k)): se cambi un effetto, cambia anche qui.
const pctTxt = x => `${Math.round(x)}%`, numTxt = x => r1(x).toLocaleString('it-IT');
function staffFx(k, lvl) {
  const h = lvl / 2;
  if (k === 'scout') return [lvl ? `osservare un prospetto costa il ${pctTxt(h * 12)} in meno` : 'osservare un prospetto costa il prezzo pieno', `la stima del potenziale sbaglia di circa ${numTxt(Math.max(1.5, 9 - h * 1.5))} punti`];
  if (k === 'legal') return [lvl ? `le squadre offrono il ${pctTxt(h * 3)} in più ai tuoi clienti` : 'le squadre offrono il prezzo di mercato', `stima del valore con un margine di ±${pctTxt(Math.max(5, 18 - h * 2.6))}`];
  if (k === 'marketing') return !lvl ? ['gli sponsor pagano il prezzo base e i giocatori non ti conoscono'] : [lvl ? `gli sponsor pagano il ${pctTxt(h * 8)} in più` : 'gli sponsor pagano il prezzo base', `+${Math.round(h * 6)} punti di probabilità di trovare uno sponsor`, `+${Math.round(h * 3)} punti di probabilità di un incontro`];
  if (k === 'office') return [`puoi seguire fino a ${4 + Math.floor(lvl * 1.5)} clienti`];
  if (k === 'hq') return !lvl ? ['nessun aiuto con i giocatori, e la reputazione cala dello 0,25% a settimana'] : [`i giocatori ti chiedono ${Math.round(h * 2)} punti di reputazione in meno`, `+${Math.round(h * 4)} punti di probabilità di un incontro`, `la reputazione cala del ${r2(Math.max(0, 0.25 - h * 0.04)).toLocaleString('it-IT')}% a settimana invece dello 0,25%`];
  if (k === 'academy') return lvl ? [`ogni estate escono ${1 + Math.floor(h / 2)} ragazz${1 + Math.floor(h / 2) > 1 ? 'i' : 'o'} con potenziale ${Math.round(66 + h * 3)}-${Math.min(92, Math.round(76 + h * 3))}`, `${pctTxt(h * 6)} di probabilità di un talento generazionale`] : ['nessun ragazzo'];
  if (k === 'center') return lvl ? [`infortuni più corti del ${pctTxt(h * 10)}, e il ${pctTxt(h * 5)} li evita del tutto`, `da veterani calano il ${pctTxt(h * 10)} più piano`] : ['nessun aiuto contro infortuni e calo'];
  if (k === 'informer') return lvl ? [`una soffiata il ${pctTxt(Math.min(100, 20 + h * 7))} delle settimane`, `sul potenziale sbaglia di circa ${numTxt(Math.max(1.5, 9 - h * 1.6))} punti`] : ['nessuna soffiata'];
  return [];
}
// 10 livelli: i primi costano poco e fanno poco, gli ultimi sono da agenzia che conta
const UPGRADE_COSTS = {
  center: [3000000, 5500000, 8500000, 12000000, 17000000, 23000000, 30000000, 39000000, 50000000, 62000000],
  hq: [12000, 35000, 90000, 220000, 500000, 1100000, 2400000, 5000000, 10000000, 20000000],
  academy: [700000, 1400000, 2600000, 4300000, 6500000, 9500000, 14000000, 20000000, 28000000, 40000000] };
const STAFF_COSTS = [4000, 10000, 25000, 60000, 140000, 320000, 700000, 1500000, 3200000, 6500000];
const upgradeCost = (lvl, k) => (UPGRADE_COSTS[k] || STAFF_COSTS)[lvl] ?? Infinity;
// costi fissi: staff, sede, accademia e gestione dei clienti (dal quarto in poi)
// quanto aumentano le spese settimanali con un livello in più
const ACADEMY_REP = 45;
// reputazione che serve per il livello successivo: i professionisti migliori lavorano solo per agenzie con un nome
const STAFF_REP = { office: [0, 5, 10, 17, 25, 32, 40, 47, 55, 62], hq: [0, 10, 18, 26, 34, 42, 50, 57, 65, 72],
  marketing: [0, 8, 15, 22, 30, 37, 45, 52, 60, 67], legal: [0, 8, 15, 22, 30, 37, 45, 52, 60, 67],
  scout: [0, 0, 5, 10, 16, 23, 30, 37, 45, 52], informer: [0, 5, 10, 17, 25, 32, 40, 47, 55, 62],
  academy: [45, 48, 50, 53, 56, 59, 62, 66, 70, 75], center: [40, 45, 50, 55, 60, 65, 70, 75, 80, 85] };
const staffRepReq = (k, lvl = S.staff[k] || 0) => (STAFF_REP[k] || [])[lvl] || 0;
const STAFF_WHY = { office: 'i collaboratori bravi vogliono lavorare in un\'agenzia che conta', hq: 'i palazzi migliori non si affittano a chi non ha un nome',
  marketing: 'le agenzie di comunicazione top scelgono clienti famosi', legal: 'gli studi legali migliori non lavorano per chiunque',
  scout: 'gli osservatori più esperti vogliono un\'agenzia seria', informer: 'chi sa le cose le racconta solo a chi conta',
  academy: 'le famiglie affidano i figli solo a un agente con un nome', center: 'medici e preparatori di alto livello vogliono un\'agenzia famosa' };
// le spese sono pensate per 30 settimane l'anno; il primo livello costa meno, per chi comincia in Europa con pochi soldi
const STAFF_WEEK = { office: 3300, hq: 5000, academy: 10000, center: 21000 };
// con 10 livelli la spesa cresce piano all'inizio e forte alla fine (1º livello: un decimo, 10º: cinque volte e mezzo)
// quando si apre la lega le spese crescono man mano che arrivano clienti americani (con 4 si paga il prezzo pieno)
const lgShare = () => lgOpen() ? Math.min(1, clients().filter(p => !p.school && !inEu(p)).length / 4) : 0;
const zoneCost = () => 0.25 + 0.75 * lgShare();
const staffWeekly = (k, lvl = S.staff[k] || 0) => lvl ? Math.round((STAFF_WEEK[k] || 2500) * lvl * (lvl + 1) / 20 * zoneCost()) : 0;
// "Cosa fare ora" consiglia gli uffici solo se dopo restano soldi per tirare avanti
const officeTip = () => { const c = upgradeCost(S.staff.office, 'office'), gap = weeklyCost() + staffStep('office') - weeklyIncomeEstimate();
  return S.staff.office < STAFF_MAX && S.rep >= staffRepReq('office') && S.cash >= c * 2.5 && S.cash - c > Math.max(0, gap) * 40; };
const staffStep = k => staffWeekly(k, (S.staff[k] || 0) + 1) - staffWeekly(k);
// seguire un cliente costa: i primi tre sono compresi, poi un giocatore della lega costa più di uno europeo o di un ragazzo
const clientWeekly = p => !p.school && !inEu(p) ? 1000 : 60;
const clientsWeekly = () => clients().map(clientWeekly).sort((a, b) => a - b).slice(3).reduce((s, x) => s + x, 0);
// spese fisse: crescono con la reputazione (un'agenzia famosa ha uffici e spese da agenzia famosa)
// finché lavori solo in Europa l'agenzia è piccola e costa meno
const baseWeekly = () => Math.round(150 + 10 * S.rep + lgShare() * (850 + 40 * S.rep));
const weeklyCost = () => baseWeekly() + Object.keys(S.staff).reduce((s, k) => s + staffWeekly(k), 0) + pstaffWeekly() + clientsWeekly();
/* ---------- Prestiti della banca ----------
   Un prestito alla volta, da restituire a rate settimanali in 2-5 stagioni.
   Quanto ti prestano e a che tasso dipende da reputazione e incassi. */
function loanOffer() {
  const yearly = weeklyIncomeEstimate() * TURNS_PER_YEAR;
  const max = Math.round(clamp(150000 + S.rep * 12000 + yearly * 1.5, 150000, 8000000) / 50000) * 50000;
  const rate = r1(clamp(14 - S.rep * 0.08 - (S.loansRepaid || 0) * 0.5, 5, 14));
  return { max, rate };
}
// rata costante: ogni settimana paghi gli interessi sul debito che resta più una parte del capitale
function loanPlan(amount, years) {
  const { rate } = loanOffer(), n = years * TURNS_PER_YEAR, r = rate / 100 / TURNS_PER_YEAR;
  const perWeek = Math.ceil(amount * r / (1 - Math.pow(1 + r, -n)) / 10) * 10;
  return { rate, perWeek, total: perWeek * n };
}
function fixLoan() { // prestiti presi con la versione precedente
  const L = S.loan; if (!L || L.balance != null) return;
  L.balance = Math.round(L.amount * L.left / (L.total || L.left));
  L.weeksLeft = Math.max(1, Math.round(L.left / L.perWeek));
}
const loanRate = () => { if (!S.loan) return 0; fixLoan(); return Math.min(S.loan.perWeek, Math.round(S.loan.balance * (1 + S.loan.rate / 100 / TURNS_PER_YEAR))); };
function takeLoan(amount, years) {
  if (S.loan) return { msg: 'Hai già un prestito in corso: prima finisci di pagarlo.', type: 'bad' };
  const { max } = loanOffer();
  amount = clamp(Math.round(amount / 1000) * 1000, 50000, max); years = clamp(Math.round(years), 2, 5);
  const pl = loanPlan(amount, years);
  S.loan = { amount, years, rate: pl.rate, perWeek: pl.perWeek, balance: amount, weeksLeft: years * TURNS_PER_YEAR, season: S.season };
  S.cash += amount; // non è un guadagno: non conta nelle entrate della stagione
  changeRep(-0.5);
  addNews(`🏦 La banca ti presta ${fmt$(amount)} al ${pl.rate}% l'anno: rata di ${fmt$(pl.perWeek)} a settimana per ${years} stagioni.`, 'warn');
  return { msg: `Ricevuti ${fmt$(amount)}. Rata: ${fmt$(pl.perWeek)} a settimana.`, type: 'good' };
}
function payLoanWeek() {
  if (!S.loan) return;
  fixLoan();
  const L = S.loan, interest = L.balance * L.rate / 100 / TURNS_PER_YEAR, pay = loanRate();
  spend(pay); L.balance = Math.max(0, Math.round(L.balance + interest - pay)); L.weeksLeft--;
  if (L.balance <= 0) {
    S.loan = null; S.loansRepaid = (S.loansRepaid || 0) + 1; changeRep(0.5);
    addNews('🏦 Hai finito di pagare il prestito. In banca adesso ti salutano con un sorriso.', 'good');
  }
}
// chiuderlo prima: paghi il debito che resta più una piccola penale
const loanPayoff = () => { if (!S.loan) return 0; fixLoan(); return Math.round(S.loan.balance * 1.02 / 100) * 100; };
function repayLoan() {
  if (!S.loan) return;
  const cost = loanPayoff();
  if (S.cash < cost) return { msg: `Per chiudere il prestito servono ${fmt$(cost)}.`, type: 'bad' };
  spend(cost); S.loan = null; S.loansRepaid = (S.loansRepaid || 0) + 1; changeRep(0.5);
  addNews(`🏦 Hai chiuso in anticipo il prestito pagando ${fmt$(cost)}.`, 'good');
  return { msg: `Prestito chiuso con ${fmt$(cost)}.`, type: 'good' };
}
// quanto entra in una settimana: le commissioni sugli stipendi sono divise su tutte le settimane dell'anno,
// anche quelle di mercato, così d'estate non si va in rosso come se non si avessero giocatori
// se la cassa della tua squadra è in rosso, il club non paga nemmeno la tua commissione
const weeklyComm = p => p.team != null && !presBroke(p.team) ? p.salary * 1e6 * p.comm / 100 / TURNS_PER_YEAR : 0;
function weeklyIncomeIn(phase) {
  let inc = 0;
  for (const p of clients()) {
    inc += weeklyComm(p);
    for (const sp of p.sponsors) inc += sp.value * 1e6 * SPONSOR_CUT / TURNS_PER_YEAR;
  }
  return inc;
}
const weeklyNetIn = phase => weeklyIncomeIn(phase) - weeklyCost() - loanRate();
function weeklyIncomeEstimate() {
  let inc = 0;
  for (const p of clients()) {
    inc += weeklyComm(p);
    for (const sp of p.sponsors) inc += sp.value * 1e6 * SPONSOR_CUT / TURNS_PER_YEAR;
  }
  return inc;
}
function earn(amount, why) { S.cash += amount; S.seasonIncome += amount; }
function spend(amount) { S.cash -= amount; S.seasonExpense += amount; }
function changeRep(d) {
  if (d > 0) d *= Math.max(0.15, 1.15 - S.rep / 85); // più sei famoso, più è difficile crescere
  if (d > 0 && !lgOpen()) d *= 0.75; // finché lavori solo in Europa il tuo nome gira poco
  S.rep = clamp(r1(S.rep + d), 0, 100);
}

/* ================================================================== */
/* Squadre e partite                                                   */
/* ================================================================== */
function teamStrength(tid) {
  const r = rosterOf(tid).filter(p => !p.injury).map(p => p.ovr).sort((a, b) => b - a).slice(0, 8);
  if (!r.length) return 50;
  const w = [1.5, 1.35, 1.2, 1.05, 0.95, 0.75, 0.6, 0.5];
  let s = 0, ws = 0; r.forEach((o, i) => { s += o * w[i]; ws += w[i]; });
  return s / ws + presBoost(tid);
}
const winProb = (a, b) => 1 / (1 + Math.exp(-(a - b) / 3.2));

function pairRound(teams = LT()) {
  const ids = shuffle(teams.map(t => t.id)), m = {};
  for (let i = 0; i + 1 < ids.length; i += 2) { m[ids[i]] = { opp: ids[i + 1], home: true }; m[ids[i + 1]] = { opp: ids[i], home: false }; }
  return m;
}
// la prossima giornata: lega americana e campionati europei insieme
function nextRounds() { let m = pairRound(); for (const [lg] of EU_LEAGUES) Object.assign(m, pairRound(euTeams(lg))); return m; }
/* ---------- Coppa d'Europa: i 16 club più forti, una partita a settimana, poi la Final Four ---------- */
function cupInit() {
  const by = {};
  for (const t of euTeams()) (by[t.lg] = by[t.lg] || []).push(t);
  const top = [];
  for (const lg of Object.keys(by)) top.push(...by[lg].sort((a, b) => teamStrength(b.id) - teamStrength(a.id)).slice(0, 3));
  const rest = euTeams().filter(t => !top.includes(t)).sort((a, b) => teamStrength(b.id) - teamStrength(a.id));
  const teams = [...top, ...rest].slice(0, 16).map(t => t.id);
  S.cup = { season: S.season, teams, rec: Object.fromEntries(teams.map(id => [id, [0, 0]])), ff: null, champ: null };
  const mine = clients().filter(p => p.team != null && teams.includes(p.team));
  if (mine.length) addNews(`🇪🇺 Parte la <b>${EU_CUP}</b>: ci giocano i 16 club più forti d'Europa, tra cui quelli di ${mine.map(p => `<b>${esc(p.name)}</b>`).join(', ')}.`);
}
const cupOn = () => S.cup && S.cup.season === S.season;
const cupStandings = () => cupOn() ? [...S.cup.teams].sort((a, b) => S.cup.rec[b][0] - S.cup.rec[a][0] || S.cup.rec[a][1] - S.cup.rec[b][1] || teamStrength(b) - teamStrength(a)) : [];
function euGame(a, b, str) {
  const win = chance(winProb(str[a] + 1.2, str[b]));
  const base = randi(70, 86), diff = randi(1, 16);
  return { win, sa: win ? base + diff : base, sb: win ? base : base + diff };
}
// Voto di una partita: punti, rimbalzi e assist pesati, più un bonus se si vince.
function gameGrade(pts, reb, ast, win) {
  const gs = pts + reb * 0.5 + ast * 0.7 + (win ? 3 : 0);
  const T = [[46, 'A+'], [39, 'A'], [34, 'A-'], [29, 'B+'], [24, 'B'], [20, 'B-'], [16, 'C+'], [12, 'C'], [9, 'C-'], [6, 'D']];
  for (const [v, g] of T) if (gs >= v) return g;
  return 'F';
}
const gradeClass = g => g[0] === 'A' ? 'ga' : g[0] === 'B' ? 'gb' : g[0] === 'C' ? 'gc' : 'gd';
function simWeekGames() {
  const str = S.teams.map(t => teamStrength(t.id));
  if (!S.nextRound || !Object.keys(S.nextRound).some(id => isEuT(S.teams[id]))) S.nextRound = nextRounds();
  if (!cupOn()) cupInit();
  // lega: tre o quattro partite a settimana; Europa: una di campionato e, per i club della Coppa, una di Coppa
  const lg = new Set(LT().map(t => t.id)), first = {}, eu = {};
  for (const [id, g] of Object.entries(S.nextRound)) (lg.has(+id) ? first : eu)[id] = g;
  const rounds = [first];
  for (let i = 1; i < lgGamesIn(S.week); i++) rounds.push(pairRound());
  rounds.push(eu);
  const games = {}; // per ogni squadra: [{ opp, home, win, us, them, cup }]
  const add = (id, g) => (games[id] = games[id] || []).push(g);
  for (const rd of rounds) {
    for (const [a, g] of Object.entries(rd)) {
      if (!g.home) continue;
      const b = g.opp, ai = +a, euro = isEuT(S.teams[ai]);
      let win, sa, sb;
      if (euro) ({ win, sa, sb } = euGame(ai, b, str));
      else {
        win = chance(winProb(str[ai] + 1, str[b]));
        const base = randi(98, 116), diff = randi(1, 18);
        sa = win ? base + diff : base; sb = win ? base : base + diff;
      }
      if (win) { S.teams[ai].w++; S.teams[b].l++; } else { S.teams[b].w++; S.teams[ai].l++; }
      for (const [id, v] of [[ai, win], [b, !win]]) { const t = S.teams[id]; (t.last = t.last || []).push(v ? 1 : 0); if (t.last.length > 10) t.last.shift(); }
      const nat = g.xmas ? { xmas: true } : null;
      if (nat) { const x = S.xmas && S.xmas.games.find(m => m.h === ai); if (x) { x.sh = sa; x.sa = sb; } }
      add(ai, { opp: b, home: true, win, us: sa, them: sb, ...nat });
      add(b, { opp: ai, home: false, win: !win, us: sb, them: sa, ...nat });
    }
  }
  // Coppa d'Europa
  for (const [a, g] of Object.entries(pairRound(S.cup.teams.map(id => S.teams[id])))) {
    if (!g.home) continue;
    const ai = +a, b = g.opp, { win, sa, sb } = euGame(ai, b, str);
    S.cup.rec[ai][win ? 0 : 1]++; S.cup.rec[b][win ? 1 : 0]++;
    add(ai, { opp: b, home: true, win, us: sa, them: sb, cup: true });
    add(b, { opp: ai, home: false, win: !win, us: sb, them: sa, cup: true });
  }
  presGames(games);
  S.nextRound = nextRounds(); // il primo avversario della prossima settimana
  // statistiche individuali
  recInit();
  for (const p of clients()) p.week = null;
  rotationNews();
  for (const t of S.teams) {
    const r = rosterOf(t.id).filter(p => !p.injury).sort(rotCmp);
    const dc = depthChart(t.id);
    r.forEach((p, i) => {
      const e = dc.get(p.id), m = e ? e.min : 0; if (!m) return;
      const starter = e.slot === 'start';
      const f = m / 36, q = Math.max(1, p.ovr - 40);
      const rebK = { PG: .07, SG: .09, SF: .13, PF: .2, C: .24 }[p.pos];
      const astK = { PG: .2, SG: .11, SF: .09, PF: .06, C: .05 }[p.pos];
      const mine = isClient(p), euro = isEuT(t);
      if (mine) { p.week = []; p.weekN = (games[t.id] || []).length; }
      for (const g2 of games[t.id] || []) {
        // minuti: variano partita per partita (falli, partite già decise, supplementari)
        const blow = Math.abs(g2.us - g2.them) >= 18;
        const mins = clamp(Math.round(m * (1 + gauss() * 0.12) * (blow ? (starter ? 0.85 : e.slot === 'bench' ? 1.2 : 3) : 1) + (chance(0.04) ? 5 : 0)), 0, 48);
        if (!mins) continue;
        if (!g2.xmas && chance(p.age >= 31 ? 0.12 : 0.07)) continue; // riposo o acciacco: salta la partita (a Natale vogliono esserci tutti)
        const fg = mins / 36;
        let form = 1 + gauss() * 0.22;
        if (i < 3 && chance(0.012)) form *= rand(1.4, 1.9); // serata di grazia: può nascere un record
        const pts = Math.max(0, Math.round(q * 0.53 * fg * form));
        const reb = Math.max(0, Math.round(q * rebK * fg * (1 + gauss() * .25)));
        const ast = Math.max(0, Math.round(q * astK * fg * (1 + gauss() * .25)));
        p.gp++; p.min = (p.min || 0) + mins; p.pts += pts; p.reb += reb; p.ast += ast;
        if (!euro) { p.cgp = (p.cgp || 0) + 1; p.cpts = (p.cpts || 0) + pts; p.creb = (p.creb || 0) + reb; p.cast = (p.cast || 0) + ast; }
        if (!euro) recGame(p, t, pts, reb, ast); // i record sono quelli della lega
        if (mine) p.week.push({ opp: g2.opp, home: g2.home, win: g2.win, us: g2.us, them: g2.them, min: mins, pts, reb, ast, grade: gameGrade(pts, reb, ast, g2.win), ...(g2.cup ? { cup: true } : {}), ...(g2.xmas ? { xmas: true } : {}) });
      }
      if (mine && !p.week.length) p.week = null;
      if (mine && p.week) p.last = p.week[p.week.length - 1];
    });
  }
}
/* ---------- Gerarchie per ruolo: chi gioca e quanto ----------
   Ogni ruolo (play, guardia, ala piccola, ala grande, centro) ha 48 minuti a partita:
   il titolare è il migliore sano in quel ruolo, poi la riserva, poi il terzo.
   Se si fa male il centro titolare entra il centro di riserva, non un play.
   Se in un ruolo non c'è nessuno, si adatta chi gioca nel ruolo vicino. */
const rotCmp = (a, b) => b.ovr - a.ovr || a.id - b.id;
const POS_ADJ = { PG: ['SG'], SG: ['PG', 'SF'], SF: ['SG', 'PF'], PF: ['SF', 'C'], C: ['PF'] };
const POS_FILL = ['C', 'PG', 'PF', 'SG', 'SF']; // prima i ruoli più difficili da coprire
const POS_NAME = { PG: 'play', SG: 'guardia', SF: 'ala piccola', PF: 'ala grande', C: 'centro' };
const SLOT_RANK = { start: 0, bench: 1, third: 2, deep: 3 };
// pid → { slot: start|bench|third|deep, pos (ruolo che copre), min }. extra = giocatore che arriverebbe (offerte)
function depthChart(tid, healthy = true, extra = null) {
  let r = rosterOf(tid).filter(x => !extra || x.id !== extra.id);
  if (extra) r.push(extra);
  if (healthy) r = r.filter(x => !x.injury);
  r.sort(presCmp(tid) || rotCmp); // l'allenatore scelto dal presidente può preferire i giovani o i veterani
  const free = new Set(r), out = new Map(), st = {}, bk = {};
  const take = pos => {
    let c = r.find(x => free.has(x) && x.pos === pos);
    if (!c) c = r.find(x => free.has(x) && POS_ADJ[pos].includes(x.pos));
    if (c) free.delete(c);
    return c;
  };
  for (const pos of POS_FILL) st[pos] = take(pos);
  for (const pos of POS_FILL) if (!st[pos]) { const c = r.find(x => free.has(x)); if (c) { free.delete(c); st[pos] = c; } }
  for (const pos of POS_FILL) bk[pos] = take(pos);
  const thirds = {};
  for (const x of r) if (free.has(x)) (thirds[x.pos] = thirds[x.pos] || []).push(x);
  for (const pos of POS) {
    const s = st[pos], b = bk[pos]; if (!s) continue;
    const th = (thirds[pos] || []).slice(0, 2);
    const sm = b ? clamp(Math.round(30 + (s.ovr - b.ovr) * 0.35 + (s.ovr >= 85 ? 2 : 0)), 26, s.ovr >= 85 ? 37 : 35) : 42;
    out.set(s.id, { slot: 'start', pos, min: sm });
    if (b) out.set(b.id, { slot: 'bench', pos, min: Math.max(6, 48 - sm - th.length * 2) });
    th.forEach(x => out.set(x.id, { slot: 'third', pos, min: 2 }));
  }
  for (const x of r) if (!out.has(x.id)) out.set(x.id, { slot: 'deep', pos: x.pos, min: 0 });
  // una riserva forte ruba minuti nel ruolo vicino: prima alla riserva di quel ruolo, poi (se è più forte) anche al titolare
  const who = id => r.find(x => x.id === id);
  const benchers = r.filter(x => out.get(x.id).slot === 'bench').sort(rotCmp);
  for (const b of benchers) {
    const eb = out.get(b.id);
    for (const q of POS_ADJ[b.pos] || []) {
      if (q === eb.pos || eb.min >= 30) continue;
      let gain = 0;
      const donors = [...out.entries()].filter(([id, e]) => e.pos === q && (e.slot === 'bench' || e.slot === 'start') && id !== b.id)
        .sort((x, y) => SLOT_RANK[y[1].slot] - SLOT_RANK[x[1].slot]); // prima la riserva, poi il titolare
      for (const [id, e] of donors) {
        const d = who(id), diff = b.ovr - d.ovr;
        if (diff < (e.slot === 'start' ? 4 : 2)) continue;
        const floor = e.slot === 'start' ? 26 : 2;
        const t = Math.min(Math.round(diff * 1.3), e.min - floor, 30 - eb.min - gain);
        if (t <= 0) continue;
        e.min -= t; gain += t;
      }
      if (gain) { eb.min += gain; eb.also = (eb.also || []).concat(q); }
    }
  }
  return out;
}
function roleLabel(e, p) {
  if (!e) return 'fuori rotazione';
  const n = POS_NAME[e.pos], fem = e.pos === 'SG' || e.pos === 'SF' || e.pos === 'PF';
  const base = e.slot === 'start' ? `${n} titolare` : e.slot === 'bench' ? `${n} di riserva` : e.slot === 'third' ? `terz${fem ? 'a' : 'o'} ${n}` : 'fondo panchina';
  return base + (e.slot !== 'deep' && p && e.pos !== p.pos ? ` (adattato, è ${{ PG: 'un play', SG: 'una guardia', SF: 'un\'ala piccola', PF: 'un\'ala grande', C: 'un centro' }[p.pos]})` : '');
}
const roleWithMin = (e, p) => roleLabel(e, p) + (e && e.min ? ` · ~${e.min} min` : '') + (e && e.also ? ` (gioca anche da ${e.also.map(q => POS_NAME[q]).join(' e da ')})` : '');
// "centro di riserva · ~16 min", con la nota sugli infortuni dei compagni nello stesso ruolo
function roleTxt(p, tid) {
  const extra = p.team === tid ? null : p;
  const full = depthChart(tid, false, extra).get(p.id);
  if (p.injury) return `${roleWithMin(full, p)} quando rientra`;
  const now = depthChart(tid, true, extra).get(p.id);
  let s = roleWithMin(now, p);
  if (roleLabel(now, p) !== roleLabel(full, p) || Math.abs(now.min - full.min) >= 3) {
    const hurt = rosterOf(tid).filter(x => x.id !== p.id && x.injury && (x.pos === now.pos || x.pos === p.pos)).sort(rotCmp).map(x => x.name.split(' ').slice(-1)[0]);
    if (hurt.length) s += ` finché ${hurt.slice(0, 2).join(' e ')} ${hurt.length > 1 ? 'sono fermi' : 'è fermo'}, poi ${roleWithMin(full, p)}`;
  }
  return s;
}
// avvisa quando un tuo cliente sale (o torna giù) per un infortunio di un compagno di ruolo
function rotationNews() {
  for (const p of clients()) {
    if (p.team == null || p.injury) { p.roleKey = null; continue; }
    const now = depthChart(p.team, true).get(p.id), full = depthChart(p.team, false).get(p.id);
    const key = roleLabel(now, p), was = p.roleKey;
    if (was && key !== was) {
      const st = roleLabel(full, p), up = now.slot === 'start' && full.slot !== 'start'; // gli infortuni ora sono di tutti: si racconta solo chi entra o esce dal quintetto
      if (up) addNews(`🔥 Infortunio nei ${esc(teamOf(p).name)}: <b>${esc(p.name)}</b> ora è ${key} (circa ${now.min} minuti a partita).`, 'good');
      else if (key === st && now.slot !== 'start' && was.includes('titolare')) addNews(`🔁 Rientrano gli infortunati dei ${esc(teamOf(p).name)}: ${esc(p.name)} torna ${key}.`);
    }
    p.roleKey = key;
  }
}
const teamRank = tid => standings().findIndex(t => t.id === tid) + 1;
function nextGameTxt(p) {
  if (p.team == null || !S.nextRound || S.phase !== 'reg') return null;
  const g = S.nextRound[p.team]; if (!g) return null;
  return `${g.home ? 'vs' : '@'} ${teamOf(p).lg ? teamName(S.teams[g.opp]) : S.teams[g.opp].name}`;
}
const avg = (p, k) => p.gp ? p[k] / p.gp : 0;
const statLine = p => p.gp ? `${r1(avg(p, 'min'))} min · ${r1(avg(p, 'pts'))} pt · ${r1(avg(p, 'reb'))} rb · ${r1(avg(p, 'ast'))} as` : 'nessuna partita';
const winPct = t => (t.w + t.l) ? t.w / (t.w + t.l) : 0.5;
const standings = () => LT().sort((a, b) => winPct(b) - winPct(a) || b.w - a.w);
const euStandings = lg => euTeams(lg).sort((a, b) => winPct(b) - winPct(a) || b.w - a.w);
const euRank = tid => euStandings(S.teams[tid].lg).findIndex(t => t.id === tid) + 1;
const playerScore = p => p.ovr + avg(p, 'pts') * 0.45 + (teamOf(p) ? winPct(teamOf(p)) * 12 : 0);

/* ================================================================== */
/* Free agency e offerte                                               */
/* ================================================================== */
// per un campione un club europeo trova soldi fuori budget, ma per uno solo alla volta: quanti dipende dalla città
const euStarRoom = (t, p) => p && euValue(p) > EU_STD && !rosterOf(t.id).some(x => x.id !== p.id && x.salary > EU_STD) && !S.offers.some(o => o.teamId === t.id && !o.ext && o.pid !== p.id && P(o.pid) && euValue(P(o.pid)) > EU_STD) ? 1 + 4 * t.market : 0;
function affordable(tid, p) {
  const t = S.teams[tid];
  if (presOn(tid)) return Math.max(presRoom(tid), isEuT(t) ? 0.1 : MIN_SAL); // la squadra è tua: contano i soldi del club
  if (isEuT(t)) { const room = r2(Math.max(0, (t.budget || 4) - payroll(tid)) + euStarRoom(t, p)); return room >= EU_MIN ? room : 0.1; }
  const pr = payroll(tid), room = CAP - pr;
  if (room >= MIN_SAL) return room;
  return pr < CAP + 25 ? MID_LEVEL : MIN_SAL;
}
function preferredYears(p) {
  return p.age <= 24 ? randi(3, 5) : p.age <= 29 ? randi(2, 4) : p.age <= 32 ? randi(1, 3) : randi(1, 2);
}
// la lega americana guarda i giocatori europei solo se sono davvero forti, e i tuoi clienti solo quando ti conosce
const lgWants = p => !p.euLoyal && p.euOnly !== S.season && (!isClient(p) || lgOpen()) && (inEu(p) ? p.ovr >= JUMP_MIN && chance(clamp((p.ovr - 66) / 12, 0, 0.8)) : p.ovr >= LG_FLOOR);
function makeOffersFor(p, n, fromTeam = null, ext = fromTeam != null) {
  const existing = new Set(S.offers.filter(o => o.pid === p.id).map(o => o.teamId));
  const sz = rosterSizes(), free = t => sz[t.id] < (t.lg ? EU_ROSTER : 15) && !existing.has(t.id);
  // le squadre di cui sei presidente non fanno offerte da sole: decidi tu dal loro mercato
  let teams = fromTeam != null ? [S.teams[fromTeam]].filter(t => ext || tMktOpen(t.id)) : [
    ...(lgWants(p) ? shuffle(LT().filter(t => free(t) && !presOn(t.id))).sort((a, b) => stakeOf(b.id) - stakeOf(a.id)) : []),
    ...(euReach(p) ? shuffle(euTeams().filter(t => free(t) && !presOn(t.id))) : [])];
  let made = 0;
  for (const t of teams) {
    if (made >= n) break;
    if (!ext && !tMktOpen(t.id)) continue; // a mercato chiuso nessuno offre un contratto
    const eu = isEuT(t), val = marketValue(p, t.id);
    // solo i rinnovi possono superare il tetto salariale (come i "diritti Bird"); le altre offerte lo rispettano
    // soglia massima: per rinnovare si può superare il tetto salariale, ma non oltre $180M di monte ingaggi
    const APRON = CAP + 40;
    const room = fromTeam != null && ext
      ? Math.max(affordable(t.id, p), eu ? Math.min(p.salary * 1.3 + 0.1, EU_MAX) : Math.min(p.salary * 1.3, APRON - (payroll(t.id) - (p.team === t.id ? p.salary : 0))))
      : roomFor(p, t.id); // conta anche i soldi già promessi in altre offerte
    const rel = teamRel(t.id);
    if (fromTeam == null && rel < 25 && chance(0.6)) continue; // con te non vogliono trattare
    // il progetto della squadra: chi non c'entra con quello che cercano spesso non riceve offerte, e comunque paga meno
    const df = dirFit(p, t.id)[0], gm = gmStyle(t.id);
    if (fromTeam == null && df < -0.4 && chance(0.65)) continue;
    const max = rsDown(Math.min(val * rand(0.95, 1.22) * (1 + df * 0.15) * (gm === 'generoso' ? 1.05 : gm === 'duro' ? 0.97 : 1) * (1 + sl('legal') * 0.03) * (1 + (rel - 50) / 500) * (1 + stakeOf(t.id) / 400), room, salMax(t.id)), t.id);
    if (max < salMin(t.id)) continue;
    // un osso duro parte più vicino al suo massimo e lascia meno margine
    const salary = rs(Math.max(salMin(t.id), max * (gm === 'duro' ? rand(0.8, 0.92) : rand(0.68, 0.9))), t.id);
    const patience = clamp(3 + (rel >= 70 ? 1 : 0) - (rel < 30 ? 1 : 0) + (gm === 'generoso' ? 1 : gm === 'duro' ? -1 : 0), 2, 5);
    S.offers.push({ id: S.nextEv++, pid: p.id, teamId: t.id, salary, years: preferredYears(p),
      max, patience, pmax: patience, ext, expires: ext ? S.turn + 4 : offerUntil(randi(1, 3), t.id) });
    made++;
  }
  return made;
}
function offersCountFor(p) {
  const o = p.ovr;
  return o >= 82 ? randi(3, 5) : o >= 74 ? randi(2, 4) : o >= 66 ? randi(1, 3) : randi(0, 2);
}
function makeOffersForClientFAs() {
  for (const p of clients()) {
    if (p.team != null || p.school || p.retired) continue;
    const n = makeOffersFor(p, offersCountFor(p));
    if (n) addNews(`📨 ${n} nuov${n > 1 ? 'e offerte' : 'a offerta'} per <b>${esc(p.name)}</b>. Vai a negoziare dalla scheda Clienti.`);
  }
}

// Bonus trasferimento: quando un tuo cliente cambia squadra, la squadra che lo prende ti paga un premio una tantum,
// l'1% del suo nuovo stipendio annuo (circa un terzo di un anno di commissione). Una volta a stagione per giocatore,
// così gli scambi d'estate avanti e indietro non rendono. Il primo contratto e il rinnovo con la stessa squadra non contano.
const XFER_RATE = 0.01;
const xferFrom = p => p.team != null ? p.team : p.lt;
const xferAmt = (p, tid, sal) => Math.round((sal != null ? sal : p.salary) * 1e6 * XFER_RATE / 1000) * 1000;
const xferDue = (p, from, to) => isClient(p) && from != null && to != null && from !== to && p.xferS !== S.season;
function xferBonus(p, from, to) {
  if (!xferDue(p, from, to)) return 0;
  const v = xferAmt(p, to); if (v <= 0) return 0;
  p.xferS = S.season; earn(v, 'xfer');
  if (presOn(to)) pres(to).cash -= v; // se la squadra è tua, paga la sua cassa
  addNews(`💰 Bonus trasferimento: i ${esc(teamName(S.teams[to]))} ti versano ${fmt$(v)} per l'arrivo di <b>${esc(p.name)}</b>.`, 'good');
  return v;
}
function signContract(p, teamId, salary, years) {
  // rinnovo: gli anni nuovi partono dopo quello in corso
  if (p.team === teamId && p.years > 0) years += p.years;
  const newcomer = p.team !== teamId, from = xferFrom(p);
  if (newcomer && p.team != null && isClient(p) && isEuT(S.teams[p.team])) {
    const old = S.teams[p.team], hit = mktHit(p), own = presOn(old.id);
    if (own) presSale(old.id, presFee(p)); else changeTeamRel(old.id, -hit);
    if (!own) addNews(`💼 I ${esc(teamName(S.teams[teamId]))} pagano la clausola e portano via <b>${esc(p.name)}</b> ai ${esc(teamName(old))}, che non te lo perdonano facilmente.`, 'warn');
  }
  p.mkt = null; p.mktSay = null;
  p.team = teamId; p.salary = clamp(rs(salary, teamId), salMin(teamId), salMax(teamId)); p.years = years; p.school = null; p.eclub = null;
  // rosa piena: la squadra taglia il giocatore più debole (mai un tuo cliente)
  if (newcomer) {
    const r = rosterOf(teamId);
    if (r.length > (isEuT(S.teams[teamId]) ? EU_ROSTER : 15)) {
      const cut = r.filter(x => x.id !== p.id && !isClient(x)).sort((a, b) => a.ovr - b.ovr)[0];
      if (cut) toFA(cut);
    }
  }
  S.offers = S.offers.filter(o => o.pid !== p.id);
  if (isClient(p)) {
    const val = marketValue(p, teamId);
    const [fit, why] = teamFit(p, teamId, salary);
    let yrsNote = '';
    if (p.age >= 30 && years <= 1) { p.morale -= 6; yrsNote = ' Avrebbe voluto più sicurezza.'; }
    if (hasTrait(p, 'ambizioso') && p.age <= 25 && years >= 4) { p.morale -= 4; yrsNote = ' Avrebbe preferito un contratto corto per guadagnare di più dopo.'; }
    p.morale = clamp(Math.round(p.morale + 10 + (salary / val - 1) * 40 + fit * 12), 0, 100);
    p.signMood = `${PREFS[prefOf(p)][0]} ${fit >= 0.6 ? 'Felice' : fit >= 0 ? 'Abbastanza contento' : 'Non è contento'}: ${why}.${yrsNote}`;
    // nella tua squadra lo stipendio lo scegli tu: per la reputazione conta quello che il giocatore vale davvero
    const seen = presOn(teamId) ? Math.min(salary, val) : salary;
    changeRep(isEuT(S.teams[teamId]) ? clamp(seen / 3, 0.05, 0.35) : clamp(seen / 12, 0.2, 3));
    changeTeamRel(teamId, 4);
    addNews(`✍️ <b>${esc(p.name)}</b> firma con i ${esc(teamName(S.teams[teamId]))}: ${fmtM(salary)} × ${years} ann${years > 1 ? 'i' : 'o'}. ` +
      `Commissione: ${fmt$(salary * 1e6 * p.comm / 100)}/anno. ${esc(p.signMood)}`, 'good');
    checkGoal('bigdeal', seen >= 30);
    xferBonus(p, from, teamId);
    fixNums();
  }
}

function negotiate(offerId, ask, years) {
  const o = S.offers.find(x => x.id === offerId); if (!o) return { msg: 'Offerta non più disponibile.' };
  ask = rs(ask, o.teamId);
  const p = P(o.pid), gm = gmStyle(o.teamId), pmax = o.pmax || 3;
  const eff = o.max * (1 - Math.abs(years - o.years) * 0.04);
  const sign = () => { signContract(p, o.teamId, ask, years); return { done: true, msg: `Accordo raggiunto a ${fmtM(ask)} × ${years}!` }; };
  if (ask <= o.salary && ask <= eff) return sign();
  // "ultima offerta": a volte è vero, a volte è un bluff. Chiedere di più è un rischio.
  if (o.final) {
    if (o.bluff && ask <= eff && chance(0.55)) { o.final = false; o.bluff = false; const r = sign(); r.msg = `Era un bluff! Cedono: ${fmtM(ask)} × ${years}.`; return r; }
    o.patience -= 2; changeTeamRel(o.teamId, -3);
    if (o.patience <= 0 || chance(0.4)) return withdraw(o);
    return { msg: '"Ve l\'avevamo detto: è la nostra ultima offerta." Il direttore sportivo si è irritato.' };
  }
  const tension = 1 - o.patience / pmax;
  const counter = () => {
    o.patience--; changeTeamRel(o.teamId, -1); o.years = years;
    if (o.patience <= 0) return withdraw(o);
    // quando la corda è tesa dichiarano l'ultima offerta: chi ama bluffare lo dice spesso, e spesso non è vero
    if (o.patience <= 1 || chance(gm === 'bluff' ? 0.45 : 0.15)) {
      o.final = true; o.bluff = chance(gm === 'bluff' ? 0.7 : gm === 'duro' ? 0.1 : 0.3);
      if (!o.bluff) o.max = o.salary;
      return { msg: `La squadra rilancia a ${fmtM(o.salary)} × ${o.years}: "Questa è la nostra ultima offerta".` };
    }
    return { msg: `La squadra rilancia: ${fmtM(o.salary)} × ${o.years}. Pazienza in calo.` };
  };
  if (ask <= eff) {
    // dentro il loro limite il sì non è sicuro: più chiedi vicino al massimo, più ci pensano su
    const r = clamp((ask - o.salary) / Math.max(0.01, eff - o.salary), 0, 1);
    const yes = clamp(1 - Math.pow(Math.max(0, r - 0.1) / 0.9, 1.1) * 0.85 - tension * 0.15 + (gm === 'generoso' ? 0.1 : gm === 'duro' ? -0.1 : 0), 0.15, 1);
    if (chance(yes)) return sign();
    o.salary = rs(Math.min(eff, o.salary + (ask - o.salary) * rand(0.4, 0.75)), o.teamId);
    return counter();
  }
  if (ask <= eff * 1.12) {
    const eu = isEuT(S.teams[o.teamId]), st = eu ? 0.01 : 0.1;
    o.salary = rs(Math.min(eff, Math.max(o.salary + st, (o.salary + eff) / 2 + rand(-3, 3) * st)), o.teamId);
    return counter();
  }
  o.patience -= 2; changeTeamRel(o.teamId, -3);
  if (o.patience <= 0) return withdraw(o);
  return { msg: 'Richiesta fuori mercato: il direttore sportivo si irrigidisce.' };
}
function withdraw(o) {
  S.offers = S.offers.filter(x => x.id !== o.id);
  const p = P(o.pid);
  p.morale = clamp(p.morale - 6, 0, 100);
  changeTeamRel(o.teamId, -5);
  addNews(`🚪 I ${esc(teamName(S.teams[o.teamId]))} ritirano l'offerta per ${esc(p.name)}.`, 'bad');
  return { done: true, msg: 'La squadra ha abbandonato la trattativa.' };
}
// Un'offerta è una parola data: finché non scade, la squadra tiene da parte i soldi fino al suo massimo e quando dici sì
// firma sempre (richiesta dell'utente del 23/12/2026: prima le squadre spendevano altrove e l'offerta accettata saltava).
// Chi muove soldi di una squadra deve guardare roomFor o capFree, mai il solo monte ingaggi.
// Soldi già promessi in offerte ancora aperte (rinnovi esclusi); pid: il giocatore di cui si parla, che non toglie spazio a sé stesso
const pendingOffers = (tid, pid = null) => S.offers.filter(o => o.teamId === tid && !o.ext && o.pid !== pid).reduce((s, o) => s + Math.max(o.salary, o.max || 0), presHeld(tid));
const roomFor = (p, tid) => r2(affordable(tid, p) - pendingOffers(tid, p.id));
// spazio sotto il tetto della lega per scambi e altri movimenti
const capFree = tid => CAP - payroll(tid) - pendingOffers(tid);
// un'offerta estiva non può durare più del mercato estivo, che alla fine cancella tutto
// e in stagione non dura più del mercato di quella squadra: così non si firma mai a mercato chiuso
const offerUntil = (n, tid) => S.turn + Math.min(n, Math.max(0, (S.phase === 'fa' ? FA_WEEKS : isEuT(S.teams[tid]) ? EU_REG_WEEKS : SV_REG_WEEKS) - S.week));
function acceptOffer(offerId) {
  const o = S.offers.find(x => x.id === offerId); if (!o) return;
  signContract(P(o.pid), o.teamId, o.salary, o.years);
  return { done: true };
}

// quanti giocatori e quanto monte ingaggi ha ogni squadra (una passata sola su tutti i giocatori)
function rosterSizes() { const n = {}; for (const t of S.teams) n[t.id] = 0; for (const p of Object.values(S.players)) if (p.team != null && !p.retired) n[p.team]++; return n; }
function payrolls() { const m = {}; for (const t of S.teams) m[t.id] = 0; for (const p of Object.values(S.players)) if (p.team != null && !p.retired) m[p.team] += p.salary; return m; }
function aiFreeAgency(prob) {
  const fas = Object.values(S.players).filter(p => p.team == null && !p.school && !p.retired && !isClient(p))
    .sort((a, b) => b.ovr - a.ovr);
  const n = rosterSizes(), pay = payrolls();
  // i soldi promessi ai tuoi clienti non si toccano: finché l'offerta è aperta la squadra compra solo con quello che le avanza,
  // senza eccezioni al tetto (i posti vuoti li riempie comunque fillRosters)
  const prom = {}; for (const o of S.offers) if (!o.ext) prom[o.teamId] = (prom[o.teamId] || 0) + Math.max(o.salary, o.max || 0);
  for (const r of Object.values(S.pres || {})) for (const b of r.bids || []) if (P(b.pid)) prom[b.to] = (prom[b.to] || 0) + P(b.pid).salary; // e quelli offerti al presidente
  const freeOf = t => (isEuT(t) ? t.budget || 4 : CAP) - pay[t.id] - prom[t.id];
  const buys = t => !presOn(t.id) && (S.phase !== 'reg' || tMktOpen(t.id)) && (!prom[t.id] || freeOf(t) >= salMin(t.id));
  const roomOf = t => prom[t.id] ? freeOf(t) : isEuT(t) ? Math.max(r2((t.budget || 4) - pay[t.id]), 0.1) : (CAP - pay[t.id] >= MIN_SAL ? CAP - pay[t.id] : pay[t.id] < CAP + 25 ? MID_LEVEL : MIN_SAL);
  for (const p of fas) {
    if (!chance(prob)) continue;
    // prima la lega americana, se lo vuole; poi i club europei
    let c = null;
    if (lgWants(p)) {
      const val = lgValue(p);
      // ogni squadra cerca secondo il suo progetto: chi punta al titolo vuole giocatori pronti, chi ricostruisce i giovani
      const cands = LT().filter(buys).map(t => ({ t, room: roomOf(t), n: n[t.id], f: dirFit(p, t.id)[0] }))
        .filter(c => c.n < 15 && c.room >= Math.min(val * 0.8, MID_LEVEL) || (c.n < 13 && c.room >= MIN_SAL))
        .filter(c => c.f > -0.5 || c.n < 13);
      if (cands.length) { for (const c of cands) c.sc = c.n - c.f * 4 + rand(-2, 2); cands.sort((a, b) => a.sc - b.sc); c = cands[0]; c.sal = Math.max(MIN_SAL, Math.min(val * rand(0.85, 1.05) * (1 + c.f * 0.1), c.room)); }
    }
    if (!c && (p.ovr < EU_CEIL || p.euLoyal)) {
      const val = euValue(p);
      const cands = euTeams().filter(buys).map(t => ({ t, room: roomOf(t), n: n[t.id], f: dirFit(p, t.id)[0] }))
        .filter(c => c.n < EU_ROSTER && c.room >= val * 0.8 || c.n < EU_ROSTER_MIN);
      if (cands.length) { for (const c of cands) c.sc = c.n - c.f * 3 + rand(-2, 2) - c.t.market * 3 * (p.ovr - 60) / 10; cands.sort((a, b) => a.sc - b.sc); c = cands[0]; c.sal = Math.max(EU_MIN, Math.min(val * rand(0.85, 1.05) * (1 + c.f * 0.1), c.room)); }
    }
    if (!c) continue;
    signContract(p, c.t.id, c.sal, isEuT(c.t) ? randi(1, 3) : preferredYears(p));
    n[c.t.id]++; pay[c.t.id] += p.salary;
  }
}
function fillRosters(only) {
  const n = rosterSizes();
  for (const t of S.teams) {
    if (only != null && t.id !== only) continue;
    const eu = isEuT(t);
    while (n[t.id] < (eu ? EU_ROSTER_MIN : 13)) {
      // al presidente che non fa mercato non regalano i migliori svincolati al minimo: arrivano solo i rimasti
      const fa = Object.values(S.players).filter(p => p.team == null && !p.school && !p.retired && !isClient(p) && (eu ? p.ovr < EU_CEIL - 4 || p.euLoyal : !presOn(t.id) || p.ovr <= LG_FLOOR + 2))
        .sort((a, b) => b.ovr - a.ovr)[0];
      if (fa) signContract(fa, t.id, eu ? euValue(fa) * 0.8 : MIN_SAL, 1);
      else if (eu) { const p = euPlayer(t, randi(EU_FLOOR, EU_FLOOR + 5)); p.years = 1; }
      else {
        const p = newPlayer('pro'); p.ovr = randi(LG_FLOOR, LG_FLOOR + 3); growPot(p);
        p.team = t.id; p.salary = MIN_SAL; p.years = 1; p.agency = pickRival(); S.players[p.id] = p;
      }
      n[t.id]++;
    }
  }
}

/* ================================================================== */
/* Reclutamento                                                        */
/* ================================================================== */
/* ================================================================== */
/* Trattativa con un giocatore per diventare il suo agente             */
/* 1) gli chiedi un incontro: accetta solo se pensa che tu possa       */
/*    rappresentarlo; 2) offri commissione e bonus alla firma, lui     */
/*    risponde con una controfferta; 3) se tiri troppo perde pazienza. */
/* ================================================================== */
function starPower(p) { return p.school ? Math.max(p.ovr, (p.ovr + p.pot) / 2) : p.ovr; }
function pitchCost(p) { const z = inEu(p) ? 0.12 : 1; return Math.round(Math.max(Math.max(300, 1500 * z), (starPower(p) - 50) * 450 * z) / 100) * 100; }
// Probabilità che accetti di sedersi al tavolo: è qui che i campioni sono difficili
// jet privato, cena in un resort, la famiglia ospite: è difficile dire di no
const luxChance = p => { const o = openChance(p, 6); if (!o) return 0; return clamp(Math.min(o + 0.25, o * 2 + 0.05) + (hasTrait(p, 'vanitoso') || hasTrait(p, 'avido') ? 0.06 : 0), 0.05, 0.97); };
// Reputazione che un giocatore pretende dal suo agente: i campioni parlano solo con i nomi grossi.
// Il legame costruito con un prospetto e una sede che fa colpo abbassano l'asticella.
// In Europa i nomi contano meno: anche le stelle europee si accontentano di un agente con poca fama.
// la reputazione che si vede: arrotondata per difetto, così "tu hai 8" vuol dire davvero almeno 8
const repShow = () => Math.floor(S.rep + 1e-9);
function repNeeded(p) {
  // in Europa si parte più in basso, ma un campione resta un campione anche lì
  // in Europa: un ragazzo da 55 parla con chiunque, una stella da 72 di un club di vertice vuole un agente che si è fatto un nome
  const base = inEu(p) ? (starPower(p) - 55) * 2 : (starPower(p) - 64) * 3.8;
  // per i ragazzi conta di più il talento che si vede già: chi promette tanto vuole un agente con un nome
  const kid = p.school ? Math.max(0, p.pot - 80) * 2 : 0;
  return clamp(Math.round(base + kid - (p.bond || 0) * 0.35 - sl('hq') * 2), 0, 95);
}
// la lega americana: finché non ti conosce, i suoi giocatori e i ragazzi dei college non ti rispondono
const lgLocked = p => !lgOpen() && !inEu(p) && !isClient(p);
const lgLockTxt = p => `${p.name} ${p.school ? 'gioca in un college americano' : 'è un giocatore della lega americana'}: per ora quel mondo non ti conosce. Fatti un nome in Europa (reputazione ${LEAGUE_REP}), oppure porta un tuo cliente nella lega con il Draft quando hai almeno ${LEAGUE_DRAFT_REP} di reputazione.`;
const REP_GAP_MAX = 14; // oltre questa distanza non ti risponde nemmeno
function openChance(p, lux = 0) {
  if (lgLocked(p)) return 0;
  if (wantsYou(p)) return 0.97;
  const gap = repNeeded(p) - lux - S.rep;
  if (gap >= REP_GAP_MAX) return 0;
  let c = 0.55 + (S.rep - (starPower(p) - 55) * 1.6 + (inEu(p) ? 15 : 0)) / 80 + sl('marketing') * 0.03 + sl('hq') * 0.04 + (p.bond || 0) / 150;
  if (p.agency) c -= 0.15;
  c -= p.refusals * 0.12;
  if (gap > 0) c *= 1 - gap / REP_GAP_MAX; // sotto la sua soglia: più sei lontano, più è difficile
  return clamp(c, 0.03, 0.97);
}
// oggi si può davvero trattare con lui: ti risponde e non ti ha chiuso la porta fino alla prossima stagione
const canMeet = p => !(p.lockedUntil > S.season) && openChance(p) > 0;
const roundHalf = v => Math.round(v * 2) / 2;
const r5 = v => Math.round(v / 5) * 5;
// Cosa vuole davvero (segreto). Tutti stanno nella norma (2-4%): i campioni trattano un po' più duro e
// chiedono un bonus alla firma più alto; contano reputazione, legame e carattere, più un po' di umore del giorno.
function talkWants(p) {
  const st = starPower(p), bond = p.bond || 0, greedy = hasTrait(p, 'avido');
  const comm = clamp(roundHalf(3 - Math.max(0, st - 75) / 25 + (S.rep - 40) / 80 + bond / 100 - (greedy ? 0.5 : 0) + pick([-0.5, 0, 0, 0.5])), 2, 4);
  // in Europa gli stipendi sono piccoli e anche il bonus alla firma lo è
  const bonus = Math.max(0, r5(Math.max(0, st - 62) * 9 * (inEu(p) ? 0.12 : zm(p)) * (1 - bond / 150) * (p.agency ? 1.3 : 1) * (greedy ? 1.3 : 1)));
  return { comm, bonus };
}
// Promesse: valgono come moneta in trattativa, ma vanno mantenute entro fine stagione regolare
const PROMISES = {
  sponsor: { label: 'Gli trovo uno sponsor entro fine stagione', value: 14, likes: ['avido', 'vanitoso', 'festaiolo'] },
  contender: { label: 'Lo porto in una squadra da playoff', value: 14, likes: ['ambizioso', 'leader', 'professionista'] },
  camp: { label: 'Gli pago un camp con una leggenda quest\'anno', value: 10, likes: ['professionista', 'ambizioso'] },
};
// Si può davvero mantenere? Un ragazzo del college non può giocare in una squadra da playoff prima del Draft,
// e nessun marchio sponsorizza un giocatore troppo debole o ancora al college.
// i campionati europei non hanno i playoff: lì la promessa è un club tra i primi quattro
const promLabel = (p, k) => k === 'contender' && inEu(p) ? 'Lo porto in un club tra i primi quattro del campionato' : PROMISES[k].label;
const contenderOk = t => !!t && (isEuT(t) ? euRank(t.id) <= 4 : confRank(t.id) <= 8);
const promiseFeasible = (p, k) => k === 'camp' || (!p.school && (k === 'contender' || p.ovr >= 62));
const promiseValue = (p, keys) => keys.reduce((s, k) => s + PROMISES[k].value * (PROMISES[k].likes.some(t => hasTrait(p, t)) ? 1.6 : 1), 0);
const luxCost = p => Math.round(Math.max(80000 * zm(p), pitchCost(p) * 12) / 1000) * 1000;
// durante la prima missione di Coach Gigi la prima firma va sempre in porto
var missionEasy = null;
function startTalk(pid, lux = false) {
  const p = P(pid), easy = missionEasy === pid;
  if (clients().length >= capacity()) return { msg: 'Hai raggiunto il limite di clienti: amplia gli uffici.', type: 'bad' };
  if (S.talks[pid]) return { ok: true };
  if (p.lastPitch === S.turn) return { msg: 'Ti ha già detto di no questa settimana. Riprova la prossima.', type: 'warn' };
  if (p.lockedUntil > S.season) return { msg: 'Non vuole più sentirti fino alla prossima stagione.', type: 'bad' };
  if (lgLocked(p)) return { msg: lgLockTxt(p), type: 'bad' };
  if (!(lux ? luxChance(p) : openChance(p))) return { msg: `${p.name} non risponde nemmeno alle tue chiamate: lavora solo con agenti di reputazione ${repNeeded(p)} o più (tu hai ${repShow()}).`, type: 'bad' };
  const cost = lux ? luxCost(p) : pitchCost(p);
  if (S.cash < cost) return { msg: `Per organizzare l'incontro servono ${fmt$(cost)}.`, type: 'bad' };
  spend(cost); p.lastPitch = S.turn;
  if (!easy && !chance(lux ? luxChance(p) : openChance(p))) {
    p.refusals++;
    if (p.refusals >= 3) p.lockedUntil = S.season + 1;
    return { msg: `${p.name} non crede che tu possa rappresentarlo. ${p.refusals >= 3 ? 'Per un po\' non vuole più sentirti.' : 'Riprova più avanti.'}`, type: 'bad' };
  }
  const w = talkWants(p);
  const patience = clamp(3 + Math.floor((p.bond || 0) / 35) + (S.rep >= 60 ? 1 : 0) - (p.agency ? 1 : 0), 2, 5);
  // la prima richiesta è più dura di quello che accetterebbe davvero
  // quanto parte basso è imprevedibile: così non si può indovinare il suo limite a colpo sicuro
  const ask = { comm: Math.max(1.5, w.comm - pick([0.5, 1, 1, 1.5])), bonus: r5(w.bonus * rand(1.2, 1.5)) };
  S.talks[pid] = { want: w, ask, patience, max: patience, turn: S.turn, log: [`🤝 Ha accettato di incontrarti. Chiede ${talkTxt(ask)}.`] };
  return { ok: true };
}
const talkTxt = o => `${o.comm}% di commissione${o.bonus ? ` + ${fmt$(o.bonus * 1000)} alla firma` : ''}`;
// Probabilità che un'agenzia rivale si intrometta a ogni giro di trattativa
const rivalCut = p => 0.12 + (p.agency ? 0.08 : 0) + (starPower(p) >= 80 ? 0.08 : 0) + (Object.values(S.stakes || {}).some(v => v >= 100) ? 0.06 : 0);
// il posto in agenzia si controlla prima di trattare: un sì del giocatore non deve finire nel nulla
const NO_SEAT = 'Non hai più posti in agenzia: libera un posto o amplia gli uffici, poi riprendi la trattativa.';
function talkOffer(pid, comm, bonus, promises = []) {
  const p = P(pid), t = S.talks[pid]; if (!t) return;
  if (clients().length >= capacity()) return { msg: NO_SEAT, type: 'bad' };
  promises = promises.filter(k => promiseFeasible(p, k));
  comm = clamp(roundHalf(comm), 1, 4); bonus = Math.max(0, Math.round(bonus));
  if (bonus * 1000 > S.cash) return { msg: `Non hai ${fmt$(bonus * 1000)} da dare alla firma.`, type: 'bad' };
  t.log.push(`➡️ Offri ${talkTxt({ comm, bonus })}${promises.length ? ` e prometti: ${promises.map(k => promLabel(p, k).toLowerCase()).join(', ')}` : ''}.`);
  // quanto è lontana l'offerta da ciò che vuole davvero (le promesse accorciano la distanza)
  // un bonus sopra il suo minimo compensa un po' la commissione alta: al massimo mezzo punto (15)
  const commGap = Math.max(0, comm - t.want.comm) * 30;
  const credit = Math.min(15, commGap, Math.max(0, bonus - t.want.bonus) / Math.max(40, t.want.bonus) * 15);
  const gap = commGap - credit + Math.max(0, t.want.bonus - bonus) / Math.max(20, t.want.bonus) * 30 - promiseValue(p, promises);
  // anche dentro il suo limite il sì non è sicuro: se chiedi una commissione vicina al massimo che accetterebbe, ci pensa
  const near = t.want.comm > t.ask.comm ? clamp((comm - t.ask.comm) / (t.want.comm - t.ask.comm), 0, 1) : 0;
  const yes = near <= 0 ? 1 : clamp(1 - Math.max(0, near - 0.4) * 0.75 - (1 - t.patience / t.max) * 0.15 + Math.max(0, -gap) / 60, 0.35, 1);
  if (gap <= 0 && (missionEasy === pid || chance(yes))) return talkSign(pid, comm, bonus, promises);
  if (gap <= 0) {
    t.patience--;
    if (t.patience <= 0) return talkSign(pid, comm, bonus, promises); // alla fine cede: era dentro il suo limite
    t.ask = { comm: Math.max(t.ask.comm, roundHalf((t.ask.comm + comm) / 2)), bonus: t.ask.bonus };
    if (t.ask.comm >= comm) t.ask.comm = Math.max(1.5, comm - 0.5);
    t.log.push(`⬅️ 🤔 Ci sta quasi, ma prova a strappare qualcosa. Controfferta: ${talkTxt(t.ask)}.`);
    return { msg: `Controfferta: ${talkTxt(t.ask)}`, type: 'info' };
  }
  if (missionEasy === pid) {
    // missione guidata: alla seconda offerta firma; prima fa una controfferta ma non se ne va
    if (t.log.filter(l => l.startsWith('➡️')).length >= 2) return talkSign(pid, comm, bonus, promises);
    t.ask = { comm: Math.max(t.ask.comm, Math.min(t.want.comm, roundHalf((t.ask.comm + comm) / 2))), bonus: Math.min(t.ask.bonus, Math.max(t.want.bonus, r5((t.ask.bonus + bonus) / 2))) };
    t.log.push(`⬅️ 🤔 Ci pensa. Controfferta: ${talkTxt(t.ask)}.`);
    return { msg: `Controfferta: ${talkTxt(t.ask)}`, type: 'info' };
  }
  t.patience -= gap > 30 ? 2 : 1;
  // se superi il suo limite può alzarsi e andarsene: più lo superi, più è probabile
  const walk = clamp((commGap - credit) / 15 * 0.2 + (bonus < t.want.bonus ? 0.05 : 0), 0, 0.6);
  if (t.patience > 0 && chance(walk)) t.patience = 0;
  if (t.patience <= 0) {
    delete S.talks[pid];
    p.refusals++; p.bond = Math.max(0, (p.bond || 0) - 10);
    if (p.refusals >= 3) p.lockedUntil = S.season + 1;
    addNews(`🚪 ${esc(p.name)} ha chiuso la trattativa con te.`, 'bad');
    return { msg: `${p.name} si è stancato e ha chiuso la trattativa.`, type: 'bad', done: true };
  }
  let mood;
  if (gap > 30) {
    // tirare troppo la corda lo irrigidisce: ora chiede di più
    t.ask = { comm: Math.max(1.5, t.ask.comm - 0.5), bonus: r5(t.ask.bonus * 1.1) };
    t.want = { comm: Math.max(1.5, t.want.comm - 0.5), bonus: r5(t.want.bonus * 1.1) };
    mood = '😠 L\'offerta lo ha offeso: ora chiede di più.';
  } else {
    // si avvicina a te, ma mai oltre quello che vuole davvero
    t.ask = { comm: Math.max(t.ask.comm, Math.min(t.want.comm, roundHalf((t.ask.comm + comm) / 2))), bonus: Math.min(t.ask.bonus, Math.max(t.want.bonus, r5((t.ask.bonus + bonus) / 2))) };
    mood = credit > 0 ? '🤔 Il bonus lo tenta, ma la commissione gli sembra ancora alta.' : '🤔 Ci pensa.';
  }
  // un'agenzia rivale si intromette
  if (chance(rivalCut(p))) {
    const r = pickRival();
    t.ask = { comm: Math.max(1.5, t.ask.comm - 0.5), bonus: t.ask.bonus };
    t.want = { comm: Math.max(1.5, t.want.comm - 0.5), bonus: t.want.bonus };
    t.log.push(`🦈 ${r} gli ha offerto condizioni migliori. Ora vuole pagare meno commissione.`);
  }
  t.log.push(`⬅️ ${mood} Controfferta: ${talkTxt(t.ask)}.`);
  return { msg: `Controfferta: ${talkTxt(t.ask)}`, type: gap > 30 ? 'warn' : 'info' };
}
function talkAcceptAsk(pid) { const t = S.talks[pid]; if (!t) return; if (clients().length >= capacity()) return { msg: NO_SEAT, type: 'bad' }; if (t.ask.bonus * 1000 > S.cash) return { msg: `Non hai ${fmt$(t.ask.bonus * 1000)} da dare alla firma.`, type: 'bad' }; return talkSign(pid, t.ask.comm, t.ask.bonus, []); }
function talkSign(pid, comm, bonus, promises = []) {
  const p = P(pid);
  delete S.talks[pid];
  if (clients().length >= capacity()) return { msg: 'Non hai più posti in agenzia.', type: 'bad', done: true };
  if (bonus) spend(bonus * 1000);
  if (p.agency && p.agency !== S.agency) p.exAg = p.agency; // il vecchio agente se lo ricorda
  p.comm = comm; p.agency = S.agency; p.morale = clamp(60 + Math.round((p.bond || 0) / 4) + (bonus ? 8 : 0), 0, 100); p.scouted = true;
  p.rivalDeadline = null; p.bondTip = false;
  S.clients.push(p.id); pruneIntel();
  changeRep(clamp((p.ovr - 60) / 15, 0.1, 2) * (inEu(p) ? 0.5 : 1));
  // promesse da mantenere entro fine stagione regolare
  // promessa fatta tardi (dopo metà stagione regolare): c'è tempo fino alla fine della prossima
  const pSeason = S.phase === 'po' || S.phase === 'draft' || (S.phase === 'reg' && S.week > REG_WEEKS / 2) ? S.season + 1 : S.season;
  p.promises = promises.map(k => ({ k, season: pSeason, base: p.sponsorCount || 0 }));
  chalUpdate('sign', p.ovr, 'max');
  addNews(`🤝 <b>${esc(p.name)}</b> (${p.pos}, ${p.ovr}) è il tuo nuovo assistito! Commissione ${comm}%${bonus ? `, bonus alla firma ${fmt$(bonus * 1000)}` : ''}${promises.length ? `. Gli hai promesso: ${promises.map(k => promLabel(p, k).toLowerCase()).join(', ')}` : ''}.`, 'good');
  if (p.team == null && !p.school && S.phase === 'fa') {
    const n = makeOffersFor(p, offersCountFor(p));
    if (n) addNews(`📨 Già ${n} offert${n > 1 ? 'e' : 'a'} per ${esc(p.name)}!`);
  }
  checkGoals();
  return { msg: `${p.name} ha firmato con la tua agenzia: ${comm}%${bonus ? ` e ${fmt$(bonus * 1000)} alla firma` : ''}.`, type: 'good', done: true };
}
function talkQuit(pid) { delete S.talks[pid]; }
// osservare un prospetto: viaggio e biglietti costano, all'estero di più. La rete di scout fa risparmiare.
const SCOUT_MAX = 4;
// i ragazzi delle giovanili europee costano poco da vedere (sei in Europa), il college e la G-League di più
const scoutCost = p => Math.round((isEuYouth(p) ? 1500 : /G-League/.test(p.school || '') ? 12000 : 7000) * (1 - sl('scout') * 0.12) / 500) * 500;
const scoutsLeft = () => SCOUT_MAX - (S.scoutWeek === S.turn ? S.scoutN || 0 : 0);
// chi conviene far osservare: il più promettente tra chi ha buone probabilità di accettare un incontro, se i soldi bastano
const SCOUT_TIP_MIN = 0.3;
const scoutTip = () => scoutsLeft() <= 0 ? null : Object.values(S.players)
  .filter(p => p.school && !p.retired && !exact(p) && canMeet(p) && openChance(p) >= SCOUT_TIP_MIN && S.cash >= scoutCost(p))
  .sort((a, b) => shownPot(b) - shownPot(a))[0] || null;
function scout(pid) {
  const p = P(pid), cost = scoutCost(p);
  if (p.scouted) return `${p.name} lo hai già fatto osservare.`;
  if (scoutsLeft() <= 0) return `I tuoi scout sono già in viaggio per altri ${SCOUT_MAX} ragazzi: torna la prossima settimana.`;
  if (S.cash < cost) return `Servono ${fmt$(cost)} per mandare uno scout.`;
  spend(cost); p.scouted = true;
  if (S.scoutWeek !== S.turn) { S.scoutWeek = S.turn; S.scoutN = 0; }
  S.scoutN++;
  return `Rapporto dello scout su ${p.name}: valutazione ${shownOvr(p)}, potenziale ~${shownPot(p)}.`;
}
function releaseClient(pid) {
  const p = P(pid);
  S.clients = S.clients.filter(id => id !== pid);
  S.offers = S.offers.filter(o => o.pid !== pid);
  S.inbox = S.inbox.filter(e => e.pid !== pid);
  p.agency = pickRival(); p.refusals = 3; p.lockedUntil = S.season + 2;
  changeRep(-1);
  addNews(`👋 Hai lasciato andare ${esc(p.name)}.`, 'bad');
}
/* ---------- Regali e attenzioni ai clienti ----------
   Tenere contento un giocatore costa: più guadagna, più deve essere bello il regalo. */
const GIFTS = [
  { label: 'Cena in un ristorante di lusso', k: 1, mor: [4, 8], likes: ['festaiolo', 'gentile'] },
  { label: 'Regalo su misura', k: 4, mor: [9, 14], likes: ['vanitoso', 'avido'], hint: 'orologio, scarpe da collezione, una giacca fatta a mano' },
  { label: 'Vacanza pagata per tutta la famiglia', k: 12, mor: [16, 24], likes: ['festaiolo', 'leale'], loyal: true },
];
// prezzo di base: circa lo 0,05% dello stipendio, minimo $1.000 (i ragazzi del college si accontentano)
const giftBase = p => Math.round(clamp((p.salary || 0) * 1e6 * 0.0005, 1000 * zm(p), 25000) / 100) * 100;
const giftCost = (p, i) => giftBase(p) * GIFTS[i].k;
function giveGift(pid, i = 0) {
  const p = P(pid), gft = GIFTS[i], cost = giftCost(p, i);
  if (p.lastContact === S.turn) return { msg: `Hai già pensato a ${p.name} questa settimana.`, type: 'warn' };
  if (S.cash < cost) return { msg: `Servono ${fmt$(cost)}.`, type: 'bad' };
  spend(cost); p.lastContact = S.turn;
  let m = randi(gft.mor[0], gft.mor[1]);
  const loves = gft.likes.some(t => hasTrait(p, t));
  if (loves) m = Math.round(m * 1.5);
  if (hasTrait(p, 'professionista') && gft.loyal) m = Math.round(m * 0.6); // in vacanza pensa solo alla palestra
  p.morale = clamp(p.morale + m, 0, 100);
  if (gft.loyal) p.giftLoyal = S.season; // per un po' non ascolta le agenzie rivali
  if (p.school) p.bond = clamp((p.bond || 0) + Math.round(m / 2), 0, 100);
  const txt = i === 0 ? pick([`Cena con ${p.name}: è di ottimo umore.`, `Serata in un ristorante stellato con ${p.name} e la sua famiglia.`])
    : i === 1 ? `${p.name} ha aperto il regalo e ha fatto subito una storia sui social.${loves ? ' Lo ha adorato.' : ''}`
    : `${p.name} e la famiglia partono per una settimana al mare, tutto pagato da te.${loves ? ' Non smette di ringraziarti.' : ''}`;
  return { msg: txt, type: 'good' };
}
// compatibilità (bot di prova): l'attenzione più economica
function contact(pid) { const r = giveGift(pid, 0); return r.msg; }

/* ================================================================== */
/* Eventi settimanali dei clienti                                      */
/* ================================================================== */
function sponsorChance(p) { return clamp(0.2 + (p.ovr - 62) / 40 + p.hype / 200 + sl('marketing') * 0.06, 0.1, 0.9); }
function seekSponsor(pid) {
  const p = P(pid);
  if (p.school || p.ovr < 62) return { msg: 'I marchi non sono ancora interessati a lui: deve crescere (almeno 62 di valutazione).', type: 'warn' };
  if (p.sponsors.length >= 4) return { msg: 'Ha già 4 sponsor.', type: 'warn' };
  if (S.turn - (p.lastSponsorTry ?? -99) < 4) return { msg: `Hai già bussato alle porte dei marchi per lui: riprova tra ${4 - (S.turn - p.lastSponsorTry)} settimane.`, type: 'warn' };
  const cost = sponsorTryCost(p);
  if (S.cash < cost) return { msg: `Servono ${fmt$(cost)} per le presentazioni.`, type: 'bad' };
  spend(cost); p.lastSponsorTry = S.turn; p.spSearch = S.turn + randi(1, 2);
  addNews(`💼 Hai cominciato a cercare uno sponsor per <b>${esc(p.name)}</b>: i marchi rispondono tra 1-2 settimane.`);
  return { msg: `Hai cominciato a bussare alle porte dei marchi per ${p.name}. La risposta arriva tra 1-2 settimane: la trovi in Home.`, type: 'info', started: true };
}
// La ricerca di uno sponsor dura 1-2 settimane: quando i marchi rispondono, la risposta va in una casella in Home
function sponsorWeek() {
  for (const p of Object.values(S.players)) {
    if (p.spSearch == null || S.turn < p.spSearch) continue;
    p.spSearch = null;
    if (!isClient(p) || p.retired || p.sponsors.length >= 4) continue;
    const res = { pid: p.id, ok: false };
    if (chance(sponsorChance(p))) {
      const brand = pick(BRANDS.filter(b => !p.sponsors.some(x => x.brand === b)));
      const value = spRound(sponsorValue(p) * (0.8 + brandRel(brand) / 250) * rand(0.8, 1)), years = randi(1, 3);
      p.sponsors.push({ brand, value, years }); p.sponsorCount = (p.sponsorCount || 0) + 1;
      changeBrandRel(brand, 3); checkGoal('sponsor', true); chalUpdate('sponsors', 1);
      Object.assign(res, { ok: true, brand, value, years });
      addNews(`💼 Hai trovato uno sponsor a ${esc(p.name)}: ${esc(brand)}, ${fmtM(value)} l'anno.`, 'good');
      UI.goalQueue.push([`${brand} sponsorizza ${p.name}: ${fmtM(value)} l'anno`, 'goal', 'Sponsor trovato!']);
    } else addNews(`💼 Nessun marchio ha detto sì per ${esc(p.name)}, per ora.`, 'bad');
    (S.spRes = S.spRes || []).push(res);
  }
}
const sponsorTryCost = p => Math.round(10000 * zm(p) / 500) * 500;
// campagna d'immagine: uno studio di comunicazione lavora su di lui per una stagione
const campaignCost = p => Math.round(clamp((60000 + p.ovr * 1500) * zm(p) + (p.salary || 0) * 1e6 * 0.008, 120000 * zm(p), 900000) / 1000) * 1000;
function imageCampaign(pid) {
  const p = P(pid), cost = campaignCost(p);
  if (p.campaignSeason === S.season) return { msg: `La campagna per ${p.name} è già in corso in questa stagione.`, type: 'warn' };
  if (S.cash < cost) return { msg: `Servono ${fmt$(cost)}.`, type: 'bad' };
  spend(cost); p.campaignSeason = S.season;
  let h = randi(12, 22);
  if (hasTrait(p, 'vanitoso')) h += 6;
  if (hasTrait(p, 'timido')) h -= 5;
  p.hype = clamp(p.hype + h, 0, 100); p.morale = clamp(p.morale + 4, 0, 100);
  addNews(`📣 Campagna d'immagine per <b>${esc(p.name)}</b>: interviste, spot e un documentario sui social. Popolarità +${h}.`, 'good');
  return { msg: `Popolarità di ${p.name} +${h}: gli sponsor pagheranno di più.`, type: 'good' };
}
// sotto il milione si arrotonda a 5 mila dollari: in Europa uno sponsor vale poco, ma non zero
const spRound = v => v < 1 ? Math.max(0.005, Math.round(v * 200) / 200) : r1(v);
function sponsorValue(p) {
  const t = teamOf(p), mkt = t ? t.market : 0.3;
  const base = Math.pow(clamp((p.ovr - 60) / 33, 0.03, 1.2), 2) * 5 * (inEu(p) ? 0.12 : 1);
  return r2(Math.max(inEu(p) ? 0.02 : 0.1, base * (0.7 + mkt * 0.6) * (1 + p.hype / 100) * (1 + sl('marketing') * 0.08) * (p.campaignSeason === S.season ? 1.15 : 1)));
}
// Chi guadagna molto meno di quanto vale non si intristisce: un contratto firmato non si cambia (scelta dell'utente del 23/12/2026).
// Dice che alla scadenza vuole andare sul mercato da svincolato e vedere quanto può prendere.
const UNDERPAID = 0.825;
const wantsMarket = p => p.team != null && p.years > 0 && p.salary < marketValue(p, p.team) * UNDERPAID;
const endTxt = p => p.years <= 1 ? 'a fine stagione' : `tra ${p.years} anni`;
// Quanto è contento un giocatore sotto contratto: minuti, stipendio e squadra. Da -1 (scontento) a +1 (felice).
const expMin = p => p.ovr >= 84 ? 32 : p.ovr >= 78 ? 27 : p.ovr >= 72 ? 20 : p.ovr >= 66 ? 13 : 8;
function happiness(p) {
  const t = teamOf(p); if (!t) return null;
  const pr = prefOf(p), e = depthChart(t.id, false).get(p.id) || { slot: 'deep', min: 0 }, want = expMin(p);
  const mins = clamp((e.min - want) / 8, -1, 1);
  const mv = marketValue(p, t.id), ratio = p.salary / mv, eu = isEuT(t);
  const pay = clamp((ratio - 0.9) * 4, 0, 1), free = wantsMarket(p); // pagato poco non pesa mai sull'umore
  // in Europa conta la classifica del suo campionato (12 squadre), nella lega quella della conference (15)
  const cr = eu ? euRank(t.id) : confRank(t.id), early = t.w + t.l < 8;
  const winS = early ? clamp((teamStrength(t.id) - (eu ? 68 : 74)) / 4, -1, 1) : eu ? (cr <= 3 ? 1 : cr <= 6 ? 0.4 : cr <= 9 ? -0.3 : -1) : cr <= 4 ? 1 : cr <= 8 ? 0.4 : cr <= 11 ? -0.3 : -1;
  const cityS = t.market >= 0.75 ? 1 : t.market >= 0.5 ? 0.3 : t.market >= 0.3 ? -0.3 : -0.8;
  const euS = eu ? (EU_NAT[t.lg] === p.nat ? 1 : 0.5) : -1;
  const place = pr === 'europa' ? euS : pr === 'citta' ? cityS : pr === 'vincere' ? winS : winS * 0.6 + cityS * 0.4;
  const roleTxtShort = roleLabel(e, p) + (e.min ? `, circa ${e.min} minuti` : '');
  const rows = [
    { k: 'min', label: 'Minuti', v: mins, main: pr === 'minuti',
      txt: mins >= 0.3 ? `${roleTxtShort}: è il ruolo che si aspettava.` : mins >= -0.3 ? `${roleTxtShort}: gli va bene, ma non di più.` : `${roleTxtShort}: si sente da almeno ${want} minuti a partita.` },
    { k: 'pay', label: 'Stipendio', v: pay, main: pr === 'soldi',
      txt: pay >= 0.3 ? `Prende ${fmtM(p.salary)} e si sente pagato bene.` : !free ? `Prende ${fmtM(p.salary)}: giusto, niente di più.` : `Prende ${fmtM(p.salary)} e sa di valerne di più, ma i patti sono patti. «A fine contratto voglio andare sul mercato e vedere quanto posso prendere.»` },
    { k: 'place', label: 'Squadra', v: place, main: pr === 'vincere' || pr === 'citta' || pr === 'europa',
      txt: pr === 'europa' ? (euS >= 1 ? `Gioca a casa sua e non lo cambierebbe con niente.` : euS > 0 ? `È in Europa, dove vuole stare.` : `Gli manca l'Europa: qui non si sente a casa.`)
        : pr === 'citta' ? (cityS >= 0.3 ? `Gli piace vivere a ${t.city}.` : `${t.city} gli sta stretta: sogna una grande città.`)
        : winS >= 0.4 ? `I ${t.name} sono ${early ? 'una delle rose migliori' : eu ? `${cr}º nel ${lgName(t.lg).toLowerCase()}` : `${cr}ª a ${CONF_NAME[confOf(t)]}`}: si sente in una squadra vincente.`
        : winS >= -0.3 ? `I ${t.name} sono a metà classifica: spera in qualcosa di più.` : `I ${t.name} perdono troppo e lui ne soffre.` },
  ];
  const tot = rows.reduce((s, r) => s + r.v * (r.main ? 2 : 1), 0) / 4;
  const worst = [...rows].sort((a, b) => (a.v * (a.main ? 2 : 1)) - (b.v * (b.main ? 2 : 1)))[0];
  const own = presOn(t.id); // nella tua squadra decidi tu, da presidente
  let wish;
  if (free && worst.v >= -0.2) wish = `Il contratto scade ${endTxt(p)}: sarà il momento di farlo pagare quanto vale, e salirà anche la tua commissione.${eu && !own ? ' Se non vuoi aspettare, mettilo sul mercato: chi lo prende lo paga di più.' : ''}`;
  else if (worst.v >= 0.2) wish = 'Sta bene dov\'è: non toccare niente.';
  else if (worst.k === 'min') wish = `Vuole più spazio: una squadra che cerca ${POS_ART[p.pos]} potrebbe farlo giocare di più. ${own ? 'Da presidente puoi trovargliela tu.' : eu ? 'Puoi metterlo sul mercato.' : 'Puoi proporgli uno scambio.'}`;
  else if (worst.k === 'pay') wish = 'Per ora gli va bene così: al prossimo contratto punterà un po\' più in alto.';
  else {
    const move = own ? 'Da presidente puoi mandarlo in una squadra che' : eu ? 'Mettilo sul mercato e cercagli un club che' : 'Proponi uno scambio verso una squadra che';
    wish = pr === 'europa' ? 'Vuole giocare in Europa: può rescindere con "Torna in Europa" qui nella sua scheda, oppure aspetta la scadenza del contratto e cercagli un club europeo.'
      : pr === 'citta' ? `${move} gioca in una grande città.`
      : `${move} punta in alto.`;
  }
  // a mercato chiuso il consiglio dice anche quando si potrà fare
  if (!own && pr !== 'europa' && worst.v < 0.2 && worst.k !== 'pay' && !(free && worst.v >= -0.2) && S.phase === 'reg' && !(eu ? mktWindow() : tradeOpen())) wish += ' Il mercato è chiuso: se ne riparla in estate.';
  return { rows, tot, wish, pref: pr };
}
const MOODS = [[0.55, 'Felicissimo', 'good'], [0.2, 'Felice', 'good'], [-0.2, 'Neutro', 'warn'], [-0.5, 'Scontento', 'bad'], [-9, 'Molto scontento', 'bad']];
const moodOf = tot => MOODS.find(m => tot >= m[0]);
// il motivo, come in trattativa: quello che per lui conta e che qui non trova
function moodReason(p, h) {
  const worst = [...h.rows].sort((a, b) => (a.v * (a.main ? 2 : 1)) - (b.v * (b.main ? 2 : 1)))[0];
  return worst.k === 'min' ? 'vuole giocare più minuti' : h.pref === 'europa' ? 'vuole tornare in Europa' : h.pref === 'citta' ? 'vuole vivere in una grande città' : 'vuole vincere';
}
// Consiglio per il cliente scontento: perché lo è e cosa puoi fare (richiesta dell'utente del 21/12/2026)
const MOOD_WHY = { min: 'per i minuti', place: 'per la squadra' };
function moodTip(p) {
  const h = happiness(p); if (!h || h.tot >= -0.2) return null;
  const worst = [...h.rows].sort((a, b) => (a.v * (a.main ? 2 : 1)) - (b.v * (b.main ? 2 : 1)))[0];
  return { mood: moodOf(h.tot), why: MOOD_WHY[worst.k], txt: worst.txt, tip: h.wish };
}
// chi è molto scontento chiede di essere ceduto; la richiesta resta finché non lo scambi o non torna sereno.
// Lo chiede (e se la prende con te) solo quando si può fare qualcosa: a mercato chiuso aspetta l'estate
const canMove = p => presOn(p.team) || (buyoutable(p) && prefOf(p) === 'europa' && mktWindow()) || (tradeOpen() && p.tradeDone !== S.season);
function tradeRequests() {
  for (const p of clients()) {
    // lo dice una volta sola per contratto (p.mktSay si azzera alla firma)
    if (!p.mktSay && wantsMarket(p)) {
      p.mktSay = S.season;
      addNews(`💬 <b>${esc(p.name)}</b> guadagna meno di quanto vale, ma rispetta il contratto: «Quando scade, ${endTxt(p)}, voglio andare sul mercato e vedere quanto posso prendere».`);
    }
    const h = happiness(p);
    if (!h || isEuT(teamOf(p))) { p.tradeReq = null; continue; } // in Europa non ci sono scambi
    if (p.tradeReq && h.tot >= -0.2) { p.tradeReq = null; addNews(`🙂 <b>${esc(p.name)}</b> si è calmato: non chiede più di andarsene.`, 'good'); continue; }
    if (!p.tradeReq && h.tot < -0.5 && S.phase === 'reg' && canMove(p)) {
      const why = moodReason(p, h);
      p.tradeReq = { season: S.season, why };
      addNews(`📣 <b>${esc(p.name)}</b> ti chiede di essere ceduto: ${why}. ${h.pref === 'europa' ? 'Dalla sua scheda può rescindere e tornarci: accontentalo' : 'Trovagli una squadra con uno scambio'}, o il rapporto con te ne risentirà.`, 'bad');
      UI.pendingToast = UI.pendingToast || [`${p.name} chiede di essere ceduto: ${why}.`, 'warn', 'Vuole andarsene'];
    }
    if (p.tradeReq && canMove(p)) p.morale = clamp(p.morale - 1, 0, 100);
  }
}
function moraleDrift() {
  for (const p of clients()) {
    let d = 0;
    const t = teamOf(p);
    if (t) {
      d += (winPct(t) - 0.5) * 3;
      const ratio = p.salary / marketValue(p, t.id);
      if (ratio > 1.1) d += 0.5;
      const h = happiness(p);
      if (h) d += h.rows[0].v * (h.pref === 'minuti' ? 1.2 : 0.6) + (h.pref === 'citta' ? h.rows[2].v * 0.6 : 0);
    } else if (!p.school && S.phase === 'reg') d -= 3; // disoccupato
    d += (65 - p.morale) * 0.03; // ritorno verso la media
    p.morale = clamp(Math.round(p.morale + d), 0, 100);
  }
}

/* Imprevisti: non ogni settimana, e mai uno per ogni cliente. Più clienti hai, più è probabile che succeda qualcosa. */
function condOk(e, p) {
  const c = e.cond || {}, t = p ? teamOf(p) : null;
  if (!p) return !!e.any;
  if (e.any) return false;
  if (p.school ? !(e.college || COLLEGE_OK.has(e.id)) : e.college) return false; // al college solo imprevisti da college
  if (c.phases && !c.phases.includes(S.phase)) return false;
  if (c.ncaa && !isNcaa(p)) return false;
  if (c.minAge && p.age < c.minAge) return false;
  if (c.maxAge && p.age > c.maxAge) return false;
  if (c.invented && (p.vip || p.star)) return false; // i fatti più pesanti solo per giocatori inventati
  if (c.team && !t) return false;
  if (c.lg && (!t || isEuT(t))) return false; // All-Star e simili: solo nella lega americana
  // un ragazzo delle giovanili troppo giovane per il Draft non ha provini né previsioni
  if (p.school && !draftReady(p) && /draft|provino|direttore sportivo dei/i.test(e.title + e.text + JSON.stringify(e.choices))) return false;
  if (c.play && (S.phase !== 'reg' || !t || p.injury || !p.gp)) return false; // racconta una partita: deve poterla giocare
  if (c.weeks && (S.week < c.weeks[0] || S.week > c.weeks[1])) return false;
  if (c.every && S.season % c.every) return false;
  if (c.minGp && (p.gp || 0) < c.minGp) return false;
  if (c.minMin && avg(p, 'min') < c.minMin) return false;
  if (c.avg && (avg(p, 'pts') < c.avg[0] || avg(p, 'pts') > c.avg[1])) return false;
  if (c.bench) { const d = t && depthChart(t.id).get(p.id); if (!d || d.min > 14) return false; }
  if (c.away) { const h = t || (p.eclub != null ? S.teams[p.eclub] : null); if (h && h.lg === c.away) return false; }
  if (c.exAgent && !p.exAg) return false;
  if (c.noLook && Object.entries(c.noLook).some(([k, v]) => v.includes((p.look || {})[k]))) return false;
  if (EVENT_ONCE.has(e.id) && (p.evOnce || []).includes(e.id)) return false;
  if (e.id === 'gemello' && (p.twin != null || Object.values(S.players).some(x => x.twin === p.id))) return false; // un gemello solo, e il gemello non ne ha altri
  if (e.id === 'numero' && (rosterOf(p.team).some(x => x.num === 0 || x.num === 23))) return false; // i numeri proposti devono essere liberi
  if (!commOk(e, p)) return false;
  if (clubEvent(e) && t && presOn(t.id)) return false;
  if (e.id === 'vacanza' && asLikely(p)) return false; // chi è in odore di convocazione gioca l'All-Star Game
  if (e.id === 'scambio' && (p.loan || (isEuT(t) ? !euMktOpen() : !tradeOpen() || p.tradeDone === S.season))) return false; // si cambia squadra solo a mercato aperto
  if (c.healthy && p.injury) return false;
  if (c.inj && !p.injury) return false;
  if (c.ovr && p.ovr < c.ovr) return false;
  if (c.max && p.ovr > c.max) return false;
  if (c.star && p.ovr < 80) return false;
  if (c.young && p.age > 23) return false;
  if (c.vet && p.age < 31) return false;
  if (c.losing && (!t || t.w + t.l < 8 || winPct(t) >= 0.4)) return false;
  if (c.winning && (!t || t.w + t.l < 8 || winPct(t) <= 0.6)) return false;
  if (c.lowMor && p.morale >= 40) return false;
  if (c.sponsor && !p.sponsors.length) return false;
  const fxs = e.choices.map(ch => ch.fx);
  const has = k => fxs.some(f => f[k] || (f.odds && (f.odds[1][k] || f.odds[2][k])));
  if (has('sponsor') && (p.ovr < 60 || p.sponsors.length >= 4)) return false;
  return true;
}
// se la commissione è già quasi al minimo nessuna scelta può proporre di abbassarla
const commOk = (e, p) => { const d = Math.max(0, ...e.choices.map(ch => -(ch.fx.comm || 0))); return !d || p.comm - d >= 1; };
// imprevisti in cui tratti con la dirigenza: se il presidente sei tu non hanno senso
const clubEvent = e => ['intervista', 'spogliatoio', 'discorso_spogliatoio', 'coach_lite', 'panchina', 'scambio'].includes(e.id) || e.choices.some(ch => ch.ask === 'team');
function fillText(t, d) {
  return t.replace(/\{P\}/g, d.p || '').replace(/\{P1\}/g, (d.p || '').split(' ').pop()).replace(/\{T\}/g, d.t || '')
    .replace(/\{C\}/g, d.c).replace(/\{B\}/g, d.b).replace(/\{R\}/g, d.r).replace(/\{N\}/g, d.n)
    .replace(/\{age\}/g, d.age ?? '').replace(/\{num\}/g, d.num ?? '').replace(/\{TD\}/g, d.td || '').replace(/\{avg\}/g, d.avg || '');
}
// Quanto vale un giocatore per media e marchi: i guadagni degli imprevisti si adattano al suo livello.
function fameMult(p) { return p ? clamp(0.3 + (p.ovr - 60) / 22 + p.hype / 110, 0.25, 3) : 1; }

/* ---------- Rapporti ---------- */
const teamRel = tid => tid == null ? 50 : ((S.teamRel = S.teamRel || {})[tid] ?? 50);
const brandRel = b => (S.brandRel = S.brandRel || {})[b] ?? 50;
function changeTeamRel(tid, d) { if (tid == null || !d) return; S.teamRel[tid] = clamp(Math.round(teamRel(tid) + d), 0, 100); }
function changeBrandRel(b, d) { if (!b || !d) return; S.brandRel[b] = clamp(Math.round(brandRel(b) + d), 0, 100); }
// colore della barra del rapporto: rosso se va male, arancio a metà, verde se va bene; più è estremo, più è scuro
function relColor(v) {
  v = clamp(Math.round(v), 0, 100);
  if (v < 40) return `hsl(2, 72%, ${30 + v / 39 * 18}%)`;      // 0 rosso scuro → 39 rosso vivo
  if (v < 60) return `hsl(${26 + (v - 40) / 19 * 12}, 92%, ${52 - (v - 40) / 19 * 4}%)`; // arancio
  return `hsl(${105 + (v - 60) / 40 * 25}, ${55 + (v - 60) / 40 * 15}%, ${50 - (v - 60) / 40 * 26}%)`; // 60 verde chiaro → 100 verde scuro
}
const relBar = p => `<span class="pl-rel"><small>Rapporto</small><span class="relbar"><i style="width:${clamp(Math.round(p.morale), 0, 100)}%;background:${relColor(p.morale)}"></i></span><b>${Math.round(p.morale)}</b></span>`;
function relLabel(v) { return v >= 75 ? '😄 ottimo' : v >= 60 ? '🙂 buono' : v >= 40 ? '😐 neutro' : v >= 25 ? '😒 freddo' : '😠 pessimo'; }
function relOf(who, inst, p) {
  if (who === 'player') return p ? p.morale : 50;
  if (who === 'team') return p ? teamRel(p.team) : 50;
  if (who === 'brand') return brandRel(inst.data.b);
  return clamp(30 + S.rep * 0.6, 0, 100); // personaggi esterni: conta la tua reputazione
}
const WHO_TXT = { player: 'il giocatore', team: 'la squadra', brand: 'lo sponsor', other: 'loro' };
// Probabilità che la controparte accetti: base della scelta, corretta dal rapporto (±35 punti).
function askProb(base, who, inst, p) { return clamp(base + (relOf(who, inst, p) - 50) / 100 * 0.7, 0.05, 0.95); }

// i ragazzi delle giovanili europee non vanno al college
const youthText = (x, p) => p && p.school && isEuYouth(p) ? x.replace(/\bal college\b/g, 'nelle giovanili').replace(/\b([iI]l|[dD]el) college\b/g, (m, a) => a + ' club').replace(/\bcollege\b/g, 'club') : x;
function createEvent(e, p) {
  const leagueNames = new Set(Object.values(S.players).map(x => x.name));
  // l'avversario gioca nella sua stessa lega, in un'altra squadra: in Europa i più forti stanno sotto gli 80
  const mt = p ? teamOf(p) : null;
  let others = Object.values(S.players).filter(x => x.team != null && !x.retired && !isClient(x) && (!p || x.id !== p.id) && !x.injury
    && (mt ? x.team !== mt.id && isEuT(teamOf(x)) === isEuT(mt) : x.ovr >= 80));
  if (mt) others = others.sort((a, b) => b.ovr - a.ovr).slice(0, 40);
  // un personaggio famoso non compare mai nell'imprevisto di sé stesso, né se gioca nella lega
  const pool = e.celeb && CELEB_KIND[e.celeb] ? CELEB_KIND[e.celeb] : CELEBS;
  const celebs = pool.filter(c => !leagueNames.has(c) && (!p || c !== p.name));
  const d = {
    p: p ? p.name : '', t: p && teamOf(p) ? teamName(teamOf(p)) : '', c: pick(celebs.length ? celebs : CELEBS.filter(c => !leagueNames.has(c))), r: pickRival(),
    n: others.length ? pick(others).name : 'un avversario', age: p ? p.age : '', num: p ? p.num : '',
    b: pick(BRANDS.filter(b => !p || !p.sponsors.some(s => s.brand === b))), mult: r2(fameMult(p) * evZm(p)), zm: evZm(p),
    td: teamName(pick(p && inEu(p) && !p.school ? euTeams(teamOf(p) ? teamOf(p).lg : null) : LT())),
  };
  if (p) { d.avg = String(r1(avg(p, 'pts'))).replace('.', ','); d.sp = p.sponsors.length; }
  if (e.cond && e.cond.sponsor && p) d.b = pick(p.sponsors).brand;
  // il valore dello sponsor dipende dal livello del giocatore e dal rapporto col marchio
  if (p) { d.value = spRound(sponsorValue(p) * (0.8 + brandRel(d.b) / 250)); d.years = randi(1, 3); }
  const yt = x => youthText(x, p);
  S.inbox.push({ id: S.nextEv++, ev: e.id, rare: !!e.rare, pid: p ? p.id : null, ico: e.ico, title: yt(fillText(e.title, d)), text: yt(fillText(e.text, d)), data: d });
  S.recentEv.push(e.id);
  if (S.recentEv.length > 45) S.recentEv.shift();
  if (p) { p.lastEv = S.turn; if (EVENT_ONCE.has(e.id)) p.evOnce = [...(p.evOnce || []), e.id]; }
  if (e.id === 'vacanza' && p) p.asVac = S.season; // via per la pausa: niente gare
  if (e.id === 'assalto' || e.id === 'rivale') S.poachT = S.turn;
}
// Il carattere pesa sulla scelta: imprevisti "suoi" molto più probabili, altri più o meno probabili
function pickByTrait(pool, p) {
  const w = pool.map(e => {
    let x = e.trait ? 9 : 1;
    for (const t of (p && p.traits) || []) {
      if (TRAITS[t].boost.includes(e.id)) x *= 3;
      if (TRAITS[t].dampen.includes(e.id)) x *= 0.3;
    }
    return x;
  });
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return pool[i]; }
  return pool[pool.length - 1];
}
function genWeeklyEvents() {
  const k = clients().filter(p => !p.retired).length;
  const active = S.phase === 'reg' || S.phase === 'fa';
  const p1 = active ? 0.36 + Math.min(k, 12) * 0.02 : 0.2;           // 2 clienti ≈ 40%, 12 clienti ≈ 60%
  const p2 = active && k >= 5 ? 0.03 + Math.min(k, 15) * 0.01 : 0;   // 10 clienti ≈ 13%
  const p3 = active && k >= 12 ? 0.04 : 0;
  const n = chance(p1) ? 1 + (chance(p2) ? 1 : 0) + (chance(p3) ? 1 : 0) : 0;
  // colpo di scena: raro, una volta sola per giocatore e per tipo
  const forceRare = S.first && !S.first.rare && S.turn >= S.first.rareAt;
  if (active && k && (forceRare || chance(0.008 + 0.002 * Math.min(k, 12)))) {
    const cand = shuffle(clients().filter(p => !p.retired && !S.inbox.some(x => x.pid === p.id)));
    for (const p of cand) {
      const pool = EVENTS.filter(e => e.rare && condOk(e, p) && !(p.rareSeen || []).includes(e.id));
      if (pool.length) { const e = pick(pool); p.rareSeen = [...(p.rareSeen || []), e.id]; createEvent(e, p); if (S.first) S.first.rare = true; break; }
    }
  }
  for (let i = 0; i < n; i++) {
    // chi ha appena avuto un imprevisto aspetta qualche settimana
    const free = clients().filter(p => !p.retired && !S.inbox.some(x => x.pid === p.id) && S.turn - (p.lastEv ?? -99) >= 4);
    let p = null, pool = [];
    for (let tries = 0; tries < 6 && !pool.length; tries++) {
      p = free.length && !chance(0.1) ? pick(free) : null;
      if (p && p.morale < 35 && p.giftLoyal !== S.season && poachOk() && chance(hasTrait(p, 'leale') ? 0.15 : 0.5)) pool = EVENTS.filter(e => e.id === 'rivale' && commOk(e, p));
      else pool = EVENTS.filter(e => !e.rare && !e.manual && (e.id !== 'rivale' || poachOk()) && (!e.trait || hasTrait(p, e.trait)) && condOk(e, p) && !S.recentEv.includes(e.id));
    }
    if (pool.length) createEvent(pickByTrait(pool, p), p);
  }
}

const LOOK_TXT = {
  tattoo: v => v === 'face' ? 'tatuaggio sul viso' : 'tatuaggio sul braccio', hairColor: () => 'capelli colorati',
  hair: v => ({ mohawk: 'cresta', short: 'capelli corti', bald: 'testa rasata', braids: 'treccine' })[v],
  beard: v => v === 'long' ? 'barbone' : v === 'mustache' ? 'baffi' : 'barba', glasses: v => v === 'sun' ? 'occhiali da sole' : 'occhialoni',
  mask: () => 'maschera protettiva', headband: () => 'fascia in testa', number: v => 'maglia numero ' + v,
  chain: () => 'catena d\'oro', tooth: () => 'dente scheggiato',
};
// in Europa anche le spese degli imprevisti sono più piccole
const gain = (f, inst) => f.cash > 0 || f.scale ? Math.round(f.cash * (inst ? inst.data.mult || 1 : 1)) : Math.round(f.cash * (inst && inst.data.zm || 1));
// Testo breve degli effetti di una scelta, mostrato sotto il pulsante e nel risultato.
// now: i valori di oggi (rapporti, valutazione…), così sotto la scelta si legge "72 → 64" invece del solo "−8"
const fxD = (k, d, now, max = 100) => now && now[k] != null ? `${now[k]} → ${clamp(now[k] + d, 0, max)}` : `${d > 0 ? '+' : ''}${d}`;
function fxNow(inst, p) {
  const n = { rep: repShow(), br: inst && inst.data.b ? brandRel(inst.data.b) : null };
  if (p) Object.assign(n, { mor: Math.round(p.morale), tr: p.team != null ? teamRel(p.team) : null, hype: Math.round(p.hype || 0), ovr: p.ovr, pot: p.pot });
  return n;
}
function fxText(f, inst, now) {
  const o = [];
  if (f.cash) { const c = gain(f, inst); o.push(`${c > 0 ? '+' : '−'}${fmt$(Math.abs(c) * 1000)}`); }
  if (f.rep) o.push(`reputazione ${f.rep > 0 ? '+' : ''}${f.rep}${now ? ` (ora ${now.rep})` : ''}`);
  if (f.mor) o.push(f.all ? `rapporto con tutti i clienti ${f.mor > 0 ? '+' : ''}${f.mor}` : `rapporto col giocatore ${fxD('mor', f.mor, now)}`);
  if (f.tr) o.push(`rapporto con la squadra ${fxD('tr', f.tr, now)}`);
  if (f.xmas && inst && inst.data.fee) { const [him, me] = xmasFee(inst.data.fee * f.xmas); o.push(`compenso ${fmt$(him)} a lui, ${fmt$(me)} a te`); }
  if (f.br) o.push(`rapporto con lo sponsor ${fxD('br', f.br, now)}`);
  if (f.hype) o.push(`popolarità ${fxD('hype', f.hype, now)}`);
  if (f.ovr) o.push(`valutazione ${fxD('ovr', f.ovr, now, 99)}`);
  if (f.raise) o.push(`stipendio +${Math.round(f.raise * 100)}%`);
  if (f.height) o.push(`+${f.height} cm`);
  if (f.weight) o.push(`${f.weight > 0 ? '+' : ''}${f.weight} kg`);
  if (f.pot) o.push(`potenziale ${fxD('pot', f.pot, now, 99)}`);
  if (f.draftBoost) o.push(f.draftBoost > 0 ? 'sale nelle previsioni del Draft' : 'scende nelle previsioni del Draft');
  if (f.stayCollege) o.push('salta questo Draft');
  if (f.as) { const t = asFxText(f.as, inst, now); if (t) o.push(t); }
  if (f.inj) o.push(`fermo ${f.inj} sett.`);
  if (f.comm) o.push(`commissione ${f.comm > 0 ? '+' : ''}${f.comm}%`);
  if (f.leave) o.push('lascia l\'agenzia');
  if (f.trade) o.push('ceduto a una big');
  if (f.sponsor && inst && inst.data.value) {
    const v = r1(inst.data.value * f.sponsor);
    o.push(`sponsor ${fmtM(v)}/anno (tua quota ${fmt$(v * 1e6 * SPONSOR_CUT)})`);
  }
  if (f.sponsorCut) o.push('sponsor ridotto del 30%');
  if (f.dropSponsor && !(inst && inst.data.sp === 0)) o.push('perde lo sponsor');
  if (f.gem) o.push('scopri un talento nascosto');
  if (f.newSchool) o.push(`passa a ${inst && inst.data.newSchool || 'un college più grande'}`);
  if (f.look) o.push('👤 ' + Object.entries(f.look).map(([k, v]) => LOOK_TXT[k](v)).join(', '));
  if (f.odds) o.push(`${Math.round(f.odds[0] * 100)}%: ${fxText(f.odds[1], inst, now) || 'niente'} · altrimenti: ${fxText(f.odds[2], inst, now) || 'niente'}`);
  return o.join(' · ');
}
function applyFx(f, inst, p) {
  if (f.cash) { const c = gain(f, inst); c > 0 ? earn(c * 1000) : spend(-c * 1000); }
  if (f.rep) changeRep(f.rep);
  const targets = f.all ? clients() : p ? [p] : [];
  for (const x of targets) if (f.mor) x.morale = clamp(Math.round(x.morale + (f.mor < 0 && hasTrait(x, 'permaloso') ? f.mor * 1.4 : f.mor)), 0, 100);
  if (f.height && p) { if (!p.h) genBody(p); p.h += f.height; }
  if (f.weight && p) { if (!p.h) genBody(p); p.w += f.weight; }
  if (f.raise && p && p.team != null) p.salary = Math.min(salMax(p.team), r1(p.salary * (1 + f.raise)));
  if (f.br) changeBrandRel(inst.data.b, f.br);
  if (f.xmas && p && inst.data.fee) { const [him, me] = xmasFee(inst.data.fee * f.xmas); earn(me); if (S.xmas) S.xmas.deal = { pid: p.id, brand: inst.data.b, him }; }
  if (!p) { if (f.gem) findGem(); return; }
  if (f.tr) changeTeamRel(p.team, f.tr);
  if (f.hype) p.hype = clamp(p.hype + f.hype, 0, 100);
  if (f.ovr) { p.ovr = clamp(p.ovr + f.ovr, 35, 99); p.pot = Math.max(p.pot, p.ovr); }
  if (f.pot) p.pot = clamp(p.pot + f.pot, p.ovr, 99);
  if (f.pot || f.ovr) capPot(p);
  if (f.draftBoost) p.draftBoost = (p.draftBoost || 0) + f.draftBoost;
  if (f.stayCollege && p.school) p.skipDraft = S.season;
  if (f.inj) hurtPlayer(p, f.inj);
  if (f.comm) p.comm = clamp(p.comm + f.comm, 1, 4);
  if (f.look) { p.look = { ...(p.look || {}), ...f.look }; if (f.look.number != null) { p.num = f.look.number; p.numT = p.team; } }
  if (f.sponsor && inst.data.value) {
    if (p.sponsors.length >= 4) p.sponsors.sort((a, b) => a.value - b.value).shift();
    p.sponsors.push({ brand: inst.data.b, value: r1(inst.data.value * f.sponsor), years: inst.data.years });
    p.sponsorCount = (p.sponsorCount || 0) + 1;
    checkGoal('sponsor', true);
    chalUpdate('sponsors', 1);
  }
  if (f.sponsorCut) { const s = p.sponsors.find(x => x.brand === inst.data.b) || p.sponsors[0]; if (s) { s.value = r1(s.value * 0.7); } }
  if (f.dropSponsor && p.sponsors.length) {
    const i = Math.max(0, p.sponsors.findIndex(x => x.brand === inst.data.b));
    changeBrandRel(p.sponsors[i].brand, -8);
    p.sponsors.splice(i, 1);
  }
  if (f.trade && p.team != null) {
    const from = teamName(teamOf(p)), to = tradePlayer(p, true);
    p.tradeReq = null; if (S.phase === 'reg' && !isEuT(to)) p.tradeDone = S.season; // come per gli scambi: uno a stagione
    addNews(`🔁 ${esc(p.name)} passa ai ${esc(teamName(to))}.`);
    evAfter = { pid: p.id, title: 'Ceduto!', text: `I ${esc(from)} lo hanno accontentato: <b>${esc(p.name)}</b> ora gioca nei <b>${esc(teamName(to))}</b>, una squadra che punta in alto.` };
  }
  if (f.twin) makeTwin(p);
  if (f.newSchool && isNcaa(p)) { p.school = pick(US_SCHOOLS.filter(s => s !== p.school && !/G-League/.test(s))); inst.data.newSchool = p.school; }
  if (f.gem) findGem();
  if (f.as) asJoin(f.as[0], f.as[1], inst, p);
  if (f.leave && isClient(p)) lose(p);
}
// Quello che un imprevisto ha appena fatto succedere a un giocatore: dopo la scelta si apre una finestra che lo mostra
let evAfter = null;
// Lo scout trova un ragazzo vero: finché la lega americana è chiusa sta nelle giovanili di un club europeo,
// poi in un liceo americano. Sa che l'ha scoperto il tuo scout, quindi questa stagione accetta di incontrarti.
function findGem() {
  const g = newPlayer('prospect');
  Object.assign(g, { age: randi(16, 17), ovr: randi(54, 60), scouted: true, agency: null, bond: 30, hype: 15 });
  let where;
  if (lgOpen()) { setNat(g, 'USA'); g.school = 'Liceo di Akron, Ohio'; where = 'in un liceo dell\'Ohio'; }
  else {
    const t = pick(euTeams()); setNat(g, chance(0.7) ? EU_NAT[t.lg] : pick(EU_FOREIGN));
    g.school = euYouth(g, t); where = `nelle giovanili dei ${teamName(t)}`;
  }
  g.pot = randi(84, 94); g.wantsYou = S.season;
  S.players[g.id] = g;
  addNews(`🔭 Il tuo scout ha trovato <b>${esc(g.name)}</b>, ${g.age} anni, ${where}: potenziale ~${shownPot(g)}. Questa stagione accetta di incontrarti.`, 'good');
  evAfter = { pid: g.id, title: 'Lo scout l\'ha trovato!', text: `Il viaggio è servito: <b>${esc(g.name)}</b> ha ${g.age} anni, è ${POS_ART[g.pos]} e gioca ${where}. Oggi vale ${g.ovr}, ma lo scout giura che può arrivare a ${shownPot(g)}.<br><br>Sa che l'ha scoperto il tuo scout: <b>questa stagione accetta di incontrarti</b>. Vai a conoscerlo prima che lo scoprano anche le altre agenzie.` };
  return g;
}
// Il gemello che non sa palleggiare: se c'è posto in agenzia diventa tuo cliente, e a fine stagione, senza squadra, smette
function makeTwin(p) {
  if (clients().length >= capacity()) {
    evAfter = { pid: p.id, title: 'Niente posto in agenzia', text: `Vorresti rappresentare il gemello di <b>${esc(p.name)}</b>, ma l'agenzia è piena. Gli dai qualche consiglio da amico e ${esc(p.name)} apprezza lo stesso.` };
    return;
  }
  const t = newPlayer('pro'), n = NATIONS[p.nat] && NATIONS[p.nat].first.length ? NATIONS[p.nat] : NATIONS.USA;
  const last = p.name.split(' ').slice(1).join(' ') || p.name;
  const fr = n.first.filter(f => !nameUsed(`${f} ${last}`)), first = pick(fr.length ? fr : n.first);
  t.nat = p.nat; if (!p.h) genBody(p);
  Object.assign(t, { name: `${first} ${last}`, age: p.age, ovr: randi(38, 44), h: p.h, w: p.w, look: { ...(p.look || {}), face: faceOf(p) }, scouted: true,
    agency: S.agency, comm: 3, morale: 80, twin: p.id });
  t.pot = t.ovr + (t.age < 25 ? 2 : 0);
  S.players[t.id] = t; S.clients.push(t.id);
  addNews(`👯 <b>${esc(t.name)}</b>, il gemello di ${esc(p.name)}, è il tuo nuovo cliente. Nessuna squadra lo vuole, ma è di famiglia.`);
  evAfter = { pid: t.id, title: 'Il gemello è dei tuoi', text: `<b>${esc(t.name)}</b> è il tuo nuovo cliente: stessa faccia di ${esc(p.name)}, ma con il pallone in mano è un'altra storia e per ora nessuna squadra lo vuole. Occupa un posto in agenzia: se a fine stagione è ancora senza squadra, appende le scarpe al chiodo.` };
}
// Probabilità mostrata e usata per una scelta (null se non c'è nulla di incerto).
function choiceProb(ch, inst, p) {
  if (ch.fx.odds) return ch.ask ? askProb(ch.fx.odds[0], ch.ask, inst, p) : ch.fx.odds[0];
  if (ch.ask) return askProb(0.7, ch.ask, inst, p);
  return null;
}
// Il prezzo scritto nel nome della scelta è quello della lega: qui diventa quello vero (in Europa costa meno)
function chLabel(ch, inst) {
  const f = ch.fx.cash < 0 ? ch.fx : ch.fx.odds && ch.fx.odds[2] && ch.fx.odds[2].cash < 0 ? ch.fx.odds[2] : null;
  if (!f) return ch.label;
  return ch.label.replace('$' + -f.cash + 'k', fmt$(Math.abs(gain(f, inst)) * 1000));
}
function choiceHint(ch, inst, p) {
  const pr = choiceProb(ch, inst, p), now = fxNow(inst, p);
  let h;
  if (ch.fx.odds) {
    const f = { ...ch.fx }; delete f.odds;
    h = [fxText(f, inst, now), `${Math.round(pr * 100)}%: ${fxText(ch.fx.odds[1], inst, now) || 'niente'} · altrimenti: ${fxText(ch.fx.odds[2], inst, now) || 'niente'}`].filter(Boolean).join(' · ');
  } else {
    h = fxText(ch.fx, inst, now) || 'nessun effetto';
    if (ch.ask) h = `${Math.round(pr * 100)}% che ${WHO_TXT[ch.ask]} accetti: ${h}`;
  }
  const rel = [ch.tr && !(p && presOn(p.team)) ? `squadra ${fxD('tr', ch.tr, now)}` : '', ch.br ? `sponsor ${fxD('br', ch.br, now)}` : ''].filter(Boolean).join(', ');
  if (rel) h += ` · rapporto ${rel}`;
  if (ch.ask) h += ` · rapporto attuale con ${WHO_TXT[ch.ask]}: ${relLabel(relOf(ch.ask, inst, p))}`;
  if (ch.risk && !(ch.risk.fx.dropSponsor && p && !p.sponsors.length)) h += ` · ⚠️ ${Math.round(ch.risk.p * 100)}%: ${ch.risk.note}`;
  return h;
}
function resolveEvent(instId, idx) {
  const inst = S.inbox.find(e => e.id === instId); if (!inst) return;
  const e = EVENTS.find(x => x.id === inst.ev), ch = e && e.choices[idx];
  if (!ch) { S.inbox = S.inbox.filter(x => x.id !== instId); UI.render(); return; }
  const p = inst.pid != null ? P(inst.pid) : null;
  const cost = Math.max(0, -(ch.fx.cash ? gain(ch.fx, inst) : 0)) * 1000;
  if (cost && S.cash < cost) return toast(`Servono ${fmt$(cost)}: non hai abbastanza contanti.`);
  const f = { ...ch.fx }, pr = choiceProb(ch, inst, p);
  // cambia il rapporto con squadra e sponsor in base alla scelta
  applyFx({ tr: ch.tr, br: ch.br }, inst, p);
  // good: true è andata bene, false è andata male, null non c'era niente di incerto
  let good = null, fx;
  if (f.odds) {
    const [, win, bad] = f.odds; delete f.odds;
    good = chance(pr); const res = good ? win : bad;
    applyFx(f, inst, p); applyFx(res, inst, p);
    fx = [fxText(f, inst), fxText(res, inst)].filter(Boolean).join(' · ');
  } else if (ch.ask && !chance(pr)) {
    // la controparte dice di no: paghi comunque i costi e il rapporto peggiora
    const no = { cash: f.cash < 0 ? f.cash : 0 };
    if (ch.ask === 'player') no.mor = -5;
    if (ch.ask === 'team') no.tr = -3;
    if (ch.ask === 'brand') no.br = -3;
    applyFx(no, inst, p);
    good = false; fx = fxText(no, inst);
  } else {
    applyFx(f, inst, p);
    if (ch.ask) good = true;
    fx = fxText(f, inst);
  }
  // com'è andata, raccontato: ogni scelta ha la sua frase (end se era sicura, ok/ko se era incerta, endRisk se il rischio si avvera)
  const tell = t => youthText(fillText((Array.isArray(t) ? t[chance(t[0]) ? 1 : 2] : t) || '', inst.data), p);
  let story = tell(good == null ? ch.end : good ? ch.ok : inst.data.sp === 0 && ch.koNo || ch.ko)
    || (good == null ? '' : ch.ask && !ch.fx.odds ? (good ? 'Ha accettato!' : `${WHO_TXT[ch.ask].replace(/^./, c => c.toUpperCase())} non ha accettato.`)
      : good ? 'È andata bene!' : 'Non è andata come speravi.');
  let risk = '';
  if (ch.risk && p && !(ch.risk.fx.dropSponsor && !p.sponsors.length) && chance(ch.risk.p)) {
    applyFx(ch.risk.fx, inst, p);
    risk = fxText(ch.risk.fx, inst);
    if (good == null) {
      story = tell(ch.endRisk);
      // a volte la sorpresa è bella (il pubblico che apprezza): allora gli effetti stanno con gli altri, non in rosso
      good = !ch.risk.fx.inj && !ch.risk.fx.dropSponsor && Object.values(ch.risk.fx).every(v => v > 0);
      if (good) { fx = [fx, risk].filter(Boolean).join(' · '); risk = ''; }
    }
    else story += ' ' + tell(ch.endRisk);
  }
  S.inbox = S.inbox.filter(x => x.id !== instId);
  const label = chLabel(ch, inst);
  addNews(`${inst.ico} <b>${esc(inst.title)}</b> → ${esc(label)}. ${esc([story, fx, risk].filter(Boolean).join(' · '))}`);
  const after = evAfter && P(evAfter.pid) ? evAfter : null; evAfter = null;
  // l'esito resta scritto dove c'era l'imprevisto, finché non tocchi "Ho capito" o passa la settimana
  S.evDone = S.evDone || [];
  S.evDone.push({ id: inst.id, ico: inst.ico, title: inst.title, pid: inst.pid, rare: inst.rare, label, story, good, fx, risk, after });
  save(); UI.render();
}
function lose(p) {
  if (S.chal) for (const c of S.chal.list) if (c.id === 'loyal' && !c.done) c.failed = true;
  S.clients = S.clients.filter(id => id !== p.id);
  S.offers = S.offers.filter(o => o.pid !== p.id);
  S.inbox = S.inbox.filter(e => e.pid !== p.id);
  p.agency = pickRival(); p.lockedUntil = S.season + 2;
  changeRep(-clamp((p.ovr - 60) / 8, 0.5, 4));
  addNews(`💔 Hai perso ${esc(p.name)}, passato a un'agenzia rivale.`, 'bad');
}
function tradePlayer(p, toContender, dest = null) {
  const cur = p.team, eu = isEuT(S.teams[cur]);
  // in Europa si cambia club nello stesso campionato
  let pool = (eu ? euTeams(S.teams[cur].lg) : LT()).filter(t => t.id !== cur);
  if (toContender) pool = (eu ? euStandings(S.teams[cur].lg) : standings()).filter(t => t.id !== cur).slice(0, eu ? 5 : 12);
  // chi ha già promesso soldi in un'offerta non si carica un altro stipendio
  const calm = pool.filter(t => !pendingOffers(t.id)); if (calm.length) pool = calm; p.loan = null;
  pool = pool.filter(t => !presOn(t.id)); // la squadra di cui sei presidente si muove solo se lo decidi tu
  const to = dest != null ? S.teams[dest] : pick(pool);
  // contropartita: un giocatore di valore simile fa il viaggio opposto
  const back = rosterOf(to.id).filter(x => !isClient(x)).sort((a, b) => Math.abs(a.salary - p.salary) - Math.abs(b.salary - p.salary))[0];
  if (back) back.team = cur;
  p.team = to.id;
  S.offers = S.offers.filter(o => o.pid !== p.id); // il rinnovo della vecchia squadra non vale più
  xferBonus(p, cur, to.id);
  fixNums();
  return to;
}


/* ================================================================== */
/* Bisogni delle squadre e scambi                                      */
/* ================================================================== */
const POS_LIST = ['PG', 'SG', 'SF', 'PF', 'C'];
const POS_ART = { PG: 'un play', SG: 'una guardia', SF: 'un\'ala piccola', PF: 'un\'ala grande', C: 'un centro' };
const TRADE_DEADLINE = 17; // dopo questa settimana della stagione regolare il mercato degli scambi chiude
const TRADE_EVAL = 8;      // settimane dopo cui le squadre giudicano lo scambio
const tradeOpen = () => S.phase === 'fa' || (S.phase === 'reg' && S.week <= TRADE_DEADLINE);
let NEEDS = null;
// titolare e riserva di ogni ruolo (giocatori sani)
function slotsAt(tid) {
  const out = {};
  for (const [pid, e] of depthChart(tid, true)) {
    const o = out[e.pos] = out[e.pos] || {};
    if (e.slot === 'start') o.s = S.players[pid]; else if (e.slot === 'bench') o.b = S.players[pid];
  }
  return out;
}
function needData() {
  if (NEEDS && NEEDS.turn === S.turn && NEEDS.v === (S.tradeV || 0)) return NEEDS;
  const sl = S.teams.map(t => slotsAt(t.id)), med = {}, emed = {};
  // i club europei si confrontano con gli altri club europei, le squadre della lega con la lega
  const mid = (ts, pos) => { const v = ts.map(t => sl[t.id][pos] && sl[t.id][pos].s ? sl[t.id][pos].s.ovr : 60).sort((a, b) => a - b); return v[Math.floor(v.length / 2)] || 60; };
  for (const pos of POS_LIST) { med[pos] = mid(LT(), pos); emed[pos] = mid(euTeams(), pos); }
  return NEEDS = { turn: S.turn, v: S.tradeV || 0, sl, med, emed };
}
// in quali ruoli una squadra ha più bisogno: confronta titolare e riserva con il resto della lega
function teamNeeds(tid) {
  const nd = needData(), me = nd.sl[tid], med = isEuT(S.teams[tid]) ? nd.emed : nd.med;
  return POS_LIST.map(pos => {
    const s = me[pos] && me[pos].s ? me[pos].s.ovr : 52, b = me[pos] && me[pos].b ? me[pos].b.ovr : 50;
    const gap = (med[pos] - s) + Math.max(0, med[pos] - 9 - b) * 0.35;
    return { pos, gap, lvl: gap >= 5 ? 2 : gap >= 1.5 ? 1 : 0 };
  }).sort((a, b) => b.gap - a.gap);
}
const needOf = (tid, pos) => teamNeeds(tid).find(n => n.pos === pos);
// quanto un giocatore migliorerebbe quel ruolo (senza chi se ne va)
function fitGain(tid, inP, outP) {
  const me = needData().sl[tid][inP.pos] || {};
  let s = me.s; if (outP && s && s.id === outP.id) s = me.b;
  let cmp = s ? s.ovr : 52;
  if (outP && outP.pos === inP.pos) cmp = Math.max(cmp, outP.ovr); // se se ne va uno dello stesso ruolo, il confronto è con lui
  return inP.ovr - cmp;
}
function needBonus(tid, inP, outP) {
  const g = fitGain(tid, inP, outP), n = needOf(tid, inP.pos);
  return clamp(g * 0.3, -1, 4) + (g > -2 ? n.lvl : 0) + dirFit(inP, tid, outP)[0] * 2.5;
}
/* ---------- Livello e progetto delle squadre ----------
   Ogni squadra, a inizio stagione, guarda la sua rosa: quanto è forte rispetto alle altre del suo campionato e quanto
   è giovane. Da lì il progetto, che decide chi cerca sul mercato, quanto paga e chi scarta. */
const DIRS = {
  titolo: ['Punta al titolo', 'vuole giocatori pronti per vincere subito'],
  alto: ['Vuole stare in alto', 'cerca chi alzi il livello della rosa'],
  giovani: ['Punta sui giovani', 'cerca ragazzi da far crescere'],
  ricostruisce: ['Ricostruisce', 'cerca giovani, non veterani'],
};
function teamDirsCalc() {
  const pools = [LT(), ...EU_LEAGUES.map(l => euTeams(l[0]))];
  for (const pool of pools) {
    const ageOf = t => { const top = rosterOf(t.id).sort((a, b) => b.ovr - a.ovr).slice(0, 8); return top.length ? top.reduce((s, p) => s + p.age, 0) / top.length : 27; };
    const ranked = pool.map(t => ({ t, s: teamStrength(t.id), age: ageOf(t) })).sort((a, b) => b.s - a.s);
    // tra le squadre deboli, le più giovani puntano sui giovani che hanno, le più vecchie smontano e ricostruiscono
    const low = ranked.filter((x, i) => i / Math.max(1, ranked.length - 1) > 0.55).map(x => x.age).sort((a, b) => a - b);
    const midAge = low.length ? low[Math.floor((low.length - 1) / 2)] : 27;
    ranked.forEach(({ t, age }, i) => {
      const q = i / Math.max(1, ranked.length - 1); // 0 la più forte, 1 la più debole
      t.dir = q <= 0.25 ? 'titolo' : q <= 0.55 ? 'alto' : age <= midAge ? 'giovani' : 'ricostruisce';
      t.dirS = S.season;
    });
  }
}
function teamDir(tid) {
  const t = S.teams[tid];
  if (S.pres && S.pres[tid] && S.pres[tid].dir && presOn(tid)) return S.pres[tid].dir; // lo sceglie il presidente
  if (!t.dir || t.dirS !== S.season) teamDirsCalc();
  return t.dir || 'alto';
}
const dirLabel = tid => DIRS[teamDir(tid)][0];
// nazione e posto in classifica di una squadra: a stagione in corso quello di oggi, d'estate quello dell'anno scorso
const teamNation = t => t.lg ? NATIONS[EU_NAT[t.lg]].name : t.city === 'Toronto' ? 'Canada' : 'Stati Uniti';
function teamPosTxt(t) {
  const eu = isEuT(t), where = eu ? 'in campionato' : confOf(t) === 'E' ? 'a Est' : 'a Ovest';
  const pool = eu ? euTeams(t.lg) : LT().filter(x => confOf(x) === confOf(t));
  if (t.w + t.l > 0) return `${(eu ? euStandings(t.lg).findIndex(x => x.id === t.id) : confRank(t.id) - 1) + 1}ª ${where}`;
  if (t.pos && t.posS === S.season - 1) return `L'anno scorso ${t.pos}ª ${where}`;
  // prima stagione: il pronostico secondo la forza della rosa
  return `Pronostico ${pool.map(x => [x.id, teamStrength(x.id)]).sort((a, b) => b[1] - a[1]).findIndex(x => x[0] === t.id) + 1}ª ${where}`;
}
// Quanto un giocatore piace a una squadra per il suo progetto: da -1 (non lo vogliono) a 1 (è proprio quello che cercano)
function dirFit(p, tid, outP) {
  const d = teamDir(tid), g = clamp(fitGain(tid, p, outP), -8, 8), nd = needOf(tid, p.pos), n = nd ? nd.lvl : 0;
  const room = clamp((p.pot || p.ovr) - p.ovr, 0, 15), a = p.age;
  let f, why;
  if (d === 'titolo') {
    f = g * 0.07 + (g > -2 ? n * 0.15 : 0) - (a <= 22 ? 0.3 : 0) - (a >= 34 ? 0.2 : 0);
    why = a <= 22 && g < 2 ? 'per loro è ancora acerbo' : g >= 2 ? 'gli manca proprio uno come lui' : g >= -2 ? 'può aiutarli a vincere subito' : 'non è all\'altezza della loro rosa';
  } else if (d === 'alto') {
    f = g * 0.06 + (g > -3 ? n * 0.15 : 0) - (a >= 33 ? 0.25 : 0) + (a <= 24 && room >= 5 ? 0.1 : 0);
    why = g >= 2 ? 'migliorerebbe la loro rosa' : g >= -2 ? (n ? 'cercano qualcuno nel suo ruolo' : 'potrebbe servire') : 'è sotto il loro livello';
  } else if (d === 'giovani') {
    f = (a <= 24 ? 0.35 : a <= 27 ? 0 : a <= 30 ? -0.3 : -0.6) + room * 0.02 + g * 0.03 + n * 0.08;
    why = a <= 24 ? 'è giovane, come piace a loro' : a <= 27 ? 'va bene, ma cercano ragazzi più giovani' : 'per loro è troppo vecchio';
  } else {
    f = (a <= 23 ? 0.45 : a <= 26 ? 0.05 : a <= 29 ? -0.35 : -0.75) + room * 0.025 + g * 0.02;
    why = a <= 23 ? 'è il tipo di ragazzo su cui ricostruire' : a <= 26 ? 'potrebbe far parte del progetto' : 'stanno ricostruendo: un veterano non serve';
  }
  return [clamp(f, -1, 1), why];
}
// Il carattere del direttore sportivo: sempre lo stesso per ogni squadra
const GM_STYLES = {
  normale: 'nella media',
  generoso: 'di manica larga',
  duro: 'un osso duro',
  bluff: 'uno che ama bluffare',
};
const gmStyle = tid => ['normale', 'generoso', 'duro', 'bluff', 'normale', 'duro', 'generoso'][(tid * 5 + 3) % 7];
// valore di un giocatore per una squadra: talento, età, contratto
function tradeVal(p) {
  let v = p.ovr;
  if (p.age <= 24) v += (p.pot - p.ovr) * 0.35;
  if (p.age >= 31) v -= (p.age - 30) * 1.1;
  return v - clamp((p.salary - marketValue(p)) / 4, -3, 5);
}
// un giocatore che entra in un roster deve rispettare il tetto salariale (o pareggiare gli stipendi)
function tradeLegal(p, x, tid) {
  if (!x) return rosterOf(tid).length < 15 && capFree(tid) >= p.salary;
  const hi = Math.max(p.salary, x.salary), lo = Math.min(p.salary, x.salary);
  if (hi <= lo * 1.25 + 2) return true;
  const recv = p.salary > x.salary ? tid : p.team; // chi riceve lo stipendio più alto
  return capFree(recv) >= hi - lo;
}
// finché in America non ti conoscono (lega chiusa) gli scambi si possono fare, ma le squadre si fidano meno: un punto in meno, come un rapporto a 30
const LG_CLOSED_TRADE = 1;
const teamYes = (d, tid) => stakeOf(tid) >= 100 ? 1 : 1 / (1 + Math.exp(-(d + (teamRel(tid) - 50) / 20 - (lgOpen() ? 0 : LG_CLOSED_TRADE)) / 2.2));
// probabilità che le due squadre accettino
function tradeOdds(p, x, tid) {
  const a = p.team;
  const dB = tradeVal(p) + needBonus(tid, p, x) - (x ? tradeVal(x) : 64);
  const dA = x ? tradeVal(x) + needBonus(a, x, p) - tradeVal(p) : 64 + clamp((p.salary - marketValue(p)) / 3, 0, 4) - tradeVal(p);
  const pB = teamYes(dB, tid), pA = teamYes(dA, a);
  return { pA, pB, c: pA * pB }; // la percentuale mostrata è quella vera: dicono sì tutte e due
}
/* ---------- Scelte al Draft come merce di scambio ---------- */
// Ogni squadra ha la scelta del 1º e del 2º giro dei prossimi 3 Draft. S.picks registra solo quelle passate di mano:
// chiave "stagione:giro:squadra d'origine" → squadra che la possiede. Il Draft della stagione 2026 si chiama "Draft 2027".
const PICK_YEARS = 3;
const pickKey = (season, round, orig) => `${season}:${round}:${orig}`;
const pickParse = k => { const [season, round, orig] = k.split(':').map(Number); return { season, round, orig }; };
const pickOwner = (season, round, orig) => { const o = (S.picks || {})[pickKey(season, round, orig)]; return o == null ? orig : o; };
function teamPicks(tid) {
  const out = [];
  for (let s = S.season; s < S.season + PICK_YEARS; s++) for (let r = 1; r <= 2; r++)
    for (const t of LT()) if (pickOwner(s, r, t.id) === tid) out.push(pickKey(s, r, t.id));
  return out.sort((a, b) => { const x = pickParse(a), y = pickParse(b); return x.season - y.season || x.round - y.round || pickSlot(x) - pickSlot(y); });
}
// dove cadrebbe oggi la scelta: per il prossimo Draft dalla classifica, per quelli dopo dalla forza della rosa
function pickSlot(pk) {
  const { season, orig } = typeof pk === 'string' ? pickParse(pk) : pk;
  if (season === S.season && S.phase !== 'fa') return draftSlot(orig);
  return LT().sort((a, b) => teamStrength(a.id) - teamStrength(b.id)).findIndex(t => t.id === orig) + 1;
}
function pickLabel(k, withTeam = true) {
  const pk = pickParse(k), sl = pickSlot(pk), est = !(pk.season === S.season && S.phase !== 'fa');
  return `${pk.round}º giro ${pk.season + 1}${withTeam ? ` dei ${esc(S.teams[pk.orig].abbr)}` : ''} · ${est ? 'stima' : 'oggi'} #${pk.round === 1 ? sl : sl + 30}`;
}
// quanto vale una scelta in uno scambio: il primo giro di una squadra scarsa vale come un buon giocatore, il secondo poco
function pickVal(k) {
  const pk = pickParse(k), sl = pickSlot(pk);
  const v = pk.round === 1 ? clamp(12 - sl * 0.3, 3, 11.7) : 1.5;
  return v * Math.pow(0.9, pk.season - S.season);
}
const picksVal = ks => (ks || []).reduce((s, k) => s + pickVal(k), 0);
function prunePicks() { for (const k of Object.keys(S.picks || {})) if (pickParse(k).season < S.season) delete S.picks[k]; }
// valore di un pacchetto di giocatori: conta soprattutto il migliore, gli altri aggiungono quello che hanno sopra un rincalzo
function pkgVal(xs, picks) {
  const v = xs.map(tradeVal).sort((a, b) => b - a);
  let s = v.length ? v[0] : 64;
  for (const w of v.slice(1)) s += Math.max(0, w - 60) * 0.35;
  return s + picksVal(picks);
}
// il tetto salariale con più giocatori: chi riceve più stipendio di quanto ne cede deve avere spazio, salvo stipendi simili
function tradeLegalPkg(p, xs, tid) {
  const a = p.team, inA = xs.reduce((s, x) => s + x.salary, 0);
  if (rosterOf(tid).length + 1 - xs.length > 15 || rosterOf(a).length - 1 + xs.length > 15) return false;
  if (!xs.length) return capFree(tid) >= p.salary;
  const hi = Math.max(p.salary, inA), lo = Math.min(p.salary, inA);
  if (hi <= lo * 1.25 + 2) return true;
  const recv = p.salary > inA ? tid : a;
  return capFree(recv) >= hi - lo;
}
function tradeOddsPkg(p, xs, tid, bp = [], ap = []) {
  const a = p.team, x0 = xs[0] || null;
  const dB = tradeVal(p) + needBonus(tid, p, x0) + picksVal(ap) - pkgVal(xs, bp);
  const dA = pkgVal(xs, bp) + (x0 ? needBonus(a, x0, p) : clamp((p.salary - marketValue(p)) / 3, 0, 4)) - tradeVal(p) - picksVal(ap);
  const pB = teamYes(dB, tid), pA = teamYes(dA, a);
  return { pA, pB, c: pA * pB }; // la percentuale mostrata è quella vera: dicono sì tutte e due
}

// Le squadre si scambiano giocatori e scelte anche da sole: chi punta a vincere prende un giocatore forte e cede scelte,
// chi ricostruisce fa il contrario. I tuoi clienti non li muovono mai senza di te.
function aiTradeWeek() {
  if (!tradeOpen() || !chance(S.phase === 'fa' ? 0.5 : 0.22)) return;
  // compra chi punta in alto, vende chi ricostruisce o punta sui giovani
  const byStr = LT().filter(t => !presOn(t.id) && !pendingOffers(t.id)).sort((a, b) => teamStrength(b.id) - teamStrength(a.id));
  const buyers = byStr.filter(t => ['titolo', 'alto'].includes(teamDir(t.id))), sellers = byStr.filter(t => ['giovani', 'ricostruisce'].includes(teamDir(t.id)));
  const buyer = pick(buyers.length ? buyers : byStr.slice(0, 10)), seller = pick(sellers.length ? sellers : byStr.slice(-12));
  if (!buyer || !seller || buyer.id === seller.id) return;
  // un buon giocatore esperto del venditore, che al compratore serve
  const cands = rosterOf(seller.id).filter(x => !isClient(x) && !x.injury && x.ovr >= 70 && x.age >= 25 && x.tradeDone !== S.season && dirFit(x, buyer.id)[0] > -0.2)
    .sort((u, v) => (needOf(buyer.id, v.pos).lvl - needOf(buyer.id, u.pos).lvl) || v.ovr - u.ovr);
  const x = cands[0]; if (!x) return;
  // in cambio: scelte del compratore e, se serve per gli stipendi, un giocatore che pesa sul monte ingaggi
  const bPicks = teamPicks(buyer.id).filter(k => pickParse(k).orig === buyer.id);
  const give = [], need = tradeVal(x) - 60;
  for (const k of bPicks.sort((u, v) => pickVal(v) - pickVal(u))) { if (picksVal(give) >= need * 0.8 || give.length >= 3) break; give.push(k); }
  if (!give.length) return;
  let filler = null;
  if (CAP - payroll(buyer.id) < x.salary) {
    filler = rosterOf(buyer.id).filter(y => !isClient(y) && y.salary >= x.salary * 0.6 && y.salary <= x.salary * 1.25 + 2 && y.ovr < x.ovr)
      .sort((u, v) => u.ovr - v.ovr)[0];
    if (!filler) return;
  }
  if (rosterOf(buyer.id).length + 1 - (filler ? 1 : 0) > 15) return;
  x.team = buyer.id; x.tradeDone = S.season;
  if (filler) { filler.team = seller.id; filler.tradeDone = S.season; }
  for (const k of give) (S.picks = S.picks || {})[k] = seller.id;
  addNews(`🔁 Scambio in lega: i ${esc(teamName(buyer))} prendono <b>${esc(x.name)}</b> (${x.ovr}) dai ${esc(teamName(seller))}${filler ? `, che mandano ${esc(filler.name)} nell'altra direzione,` : ''} in cambio di ${give.map(k => pickLabel(k, false).split(' ·')[0]).join(', ')}.`);
}
function tradeCands(p, tid) {
  const out = rosterOf(tid).filter(x => !isClient(x) && !x.injury && tradeLegal(p, x, tid))
    .map(x => ({ x, ...tradeOdds(p, x, tid), g: fitGain(p.team, x, p) }))
    .sort((u, v) => v.c - u.c || v.g - u.g).slice(0, 6);
  if (tradeLegal(p, null, tid)) out.push({ x: null, ...tradeOdds(p, null, tid), g: 0 });
  return out;
}
// premio di una squadra contenta: cresce con il livello del giocatore arrivato, ma resta contenuto
const tradeFee = p => Math.round(clamp(Math.pow(Math.max(0, p.ovr - 60) / 25, 2) * 60000, 3000, 60000) / 1000) * 1000;
const gsOf = p => p.pts + p.reb * 0.5 + p.ast * 0.7;
// perché un cliente sotto contratto non si può scambiare adesso (vuoto se si può): si legge sotto il tasto (richiesta dell'utente del 21/12/2026)
function tradeWhyNot(p) {
  if (p.team == null || p.school) return '';
  if (!unl('scambi') && !p.tradeReq) return 'Gli scambi si aprono dalla 3ª settimana di stagione.';
  return tradeBlock(p);
}
// e perché un cliente di un club europeo non si può mettere sul mercato adesso
function mktWhyNot(p) {
  if (onMkt(p)) return '';
  if (!mktWindow()) return `Il mercato europeo ha chiuso dopo la ${EU_REG_WEEKS}ª settimana: riapre in estate.`;
  return '';
}
function tradeBlock(p) {
  if (!tradeOpen()) return S.phase === 'reg' ? `Il mercato degli scambi ha chiuso dopo la settimana ${TRADE_DEADLINE}. Riapre in estate.` : 'In questo momento le squadre non fanno scambi: riprovaci d\'estate o a inizio stagione.';
  if (p.tradeDone === S.season) return `${p.name} è già stato scambiato in questa stagione. Lascialo ambientare.`;
  if (p.lastRec === S.turn) return `Hai già proposto ${p.name} a una squadra questa settimana.`;
  return '';
}
function proposeTrade(pid, tid, xids, bp = [], ap = []) {
  const p = P(pid), a = p.team, A = S.teams[a], B = S.teams[tid];
  const xs = (Array.isArray(xids) ? xids : xids != null ? [xids] : []).map(P).filter(Boolean), x = xs[0] || null;
  const why = tradeWhyNot(p); if (why) return { msg: why, type: 'warn' };
  if (!B || isEuT(A) || isEuT(B)) return { msg: 'Gli scambi si fanno solo tra squadre della lega americana.', type: 'warn' };
  if (xs.some(y => y.team !== tid)) return { msg: 'Uno di quei giocatori non è più lì.', type: 'warn' };
  if (bp.some(k => pickOwner(...Object.values(pickParse(k))) !== tid) || ap.some(k => pickOwner(...Object.values(pickParse(k))) !== a)) return { msg: 'Una di quelle scelte non è più loro.', type: 'warn' };
  if (!tradeLegalPkg(p, xs, tid)) return { msg: 'Gli stipendi non tornano: con il tetto salariale questo scambio non si può fare.', type: 'warn' };
  p.lastRec = S.turn;
  const o = tradeOddsPkg(p, xs, tid, bp, ap);
  if (!chance(o.pB)) { changeTeamRel(tid, -3); return { msg: `I ${B.name} hanno detto di no: ${x ? 'non vogliono rinunciare a ' + x.name : 'non sono interessati'}. Il rapporto con loro cala un po'.`, type: 'bad' }; }
  if (!chance(o.pA)) { changeTeamRel(a, -2); return { msg: `I ${B.name} erano d'accordo, ma i ${A.name} hanno bloccato tutto: non vogliono perdere ${p.name}. Il rapporto con loro cala un po'.`, type: 'bad' }; }
  // si fa: prima la foto della situazione, per giudicare lo scambio più avanti
  const snap = q => q ? { gp: q.gp, gs: gsOf(q) } : null;
  (S.trades = S.trades || []).push({ season: S.season, pid, xid: x ? x.id : null, a, b: tid, wk: 0,
    rec: { a: [A.w, A.l], b: [B.w, B.l] }, sp: snap(p), sx: snap(x) });
  const fit = teamFit(p, tid, p.salary)[0], sent = presOn(a) && !p.tradeReq;
  // d'estate si può cambiare squadra più volte: il limite di uno scambio vale solo durante la stagione
  const lock = S.phase === 'fa' ? null : S.season;
  p.team = tid; for (const y of xs) { y.team = a; y.tradeDone = lock; }
  S.offers = S.offers.filter(o => o.pid !== pid); // il rinnovo della vecchia squadra non vale più
  xferBonus(p, a, tid);
  fixNums();
  S.picks = S.picks || {}; for (const k of bp) S.picks[k] = a; for (const k of ap) S.picks[k] = tid;
  p.tradeDone = lock; p.tradeReq = null; S.tradeV = (S.tradeV || 0) + 1;
  if (!lock) p.lastRec = null; // uno scambio riuscito d'estate non fa aspettare la settimana dopo
  p.morale = clamp(p.morale + 3 + Math.round(fit * 5), 0, 100);
  if (sent) { p.presOut = S.season; p.morale = clamp(p.morale - 3 - Math.round(fit * 5) - presSendHit(p, fit), 0, 100); } // l'hai mandato via tu, da presidente
  changeTeamRel(tid, 2); changeTeamRel(a, 1);
  addNews(`🔁 Scambio firmato grazie a te: <b>${esc(p.name)}</b> passa ai ${esc(B.name)}${xs.length ? `, ${xs.map(y => esc(y.name)).join(' e ')} fa${xs.length > 1 ? 'nno' : ''} il viaggio opposto` : ''}${bp.length + ap.length ? `, con ${[...bp, ...ap].map(k => pickLabel(k).split(' ·')[0]).join(', ')}` : ''}. Tra qualche settimana le squadre tireranno le somme.`, 'good');
  return { msg: `${p.name} ora gioca nei ${B.name}: ${roleTxt(p, tid)}.`, type: 'good' };
}
// dopo qualche settimana le squadre giudicano: chi ci ha guadagnato ti premia, chi ci ha perso se lo ricorda
function tradeWeek(final = false) {
  if (!S.trades || !S.trades.length) return;
  const keep = [];
  for (const T of S.trades) {
    if (!final) T.wk++;
    const p = S.players[T.pid], x = T.xid != null ? S.players[T.xid] : null;
    const gp = p ? p.gp - T.sp.gp : 0;
    if (!final && T.wk < TRADE_EVAL) { keep.push(T); continue; }
    if (!p || p.retired || T.season !== S.season || gp < 4) continue; // troppo presto o non più valutabile
    const perG = (q, s0) => q && s0 && q.gp - s0.gp > 0 ? (gsOf(q) - s0.gs) / (q.gp - s0.gp) : null;
    const gp1 = perG(p, T.sp), gx = x ? perG(x, T.sx) : null;
    const wp = (tid, r0) => { const t = S.teams[tid], w = t.w - r0[0], l = t.l - r0[1]; const before = r0[0] + r0[1] >= 8 ? r0[0] / (r0[0] + r0[1]) : 0.5; return (w + l ? w / (w + l) : 0.5) - before; };
    const sB = ((gp1 || 0) - (gx ?? 6)) / 6 + wp(T.b, T.rec.b) * 5;
    const sA = ((gx ?? 0) - (gp1 || 0)) / 6 + wp(T.a, T.rec.a) * 5 + (x ? 0 : 0.6);
    for (const [tid, sc, got] of [[T.b, sB, p], [T.a, sA, x]]) {
      const t = S.teams[tid];
      if (sc > 0.4) {
        const fee = got ? tradeFee(got) : 3000;
        earn(fee); changeTeamRel(tid, 5); changeRep(0.3);
        addNews(`🤝 I ${esc(t.name)} sono contenti dello scambio ${got ? 'per ' + esc(got.name) : 'di ' + esc(p.name)}: ti mandano un premio di ${fmt$(fee)} e ora si fidano di più di te.`, 'good');
        UI.pendingToast = UI.pendingToast || [`I ${t.name} ti ringraziano per lo scambio: premio di ${fmt$(fee)}.`, 'good', 'Scambio riuscito!'];
      } else if (sc < -0.4) {
        changeTeamRel(tid, -5);
        addNews(`😤 I ${esc(t.name)} sono delusi dallo scambio ${got ? 'per ' + esc(got.name) : 'di ' + esc(p.name)}: il rapporto con loro peggiora.`, 'bad');
      }
    }
  }
  S.trades = final ? [] : keep;
}

/* ================================================================== */
/* Informatore e legame con i prospetti del prossimo Draft             */
/* ================================================================== */
const INFORMER_LV = ['Non assunto', 'Scarso', 'Discreto', 'Buono', 'Ottimo', 'Leggendario'];
// l'informatore ha 10 livelli, ma il suo nome cambia ogni due
const infLv = () => Math.ceil((S.staff.informer || 0) / 2);
function informerWeek() {
  const lv = sl('informer');
  if (!lv || !chance(0.2 + lv * 0.07)) return;
  const pros = Object.values(S.players).filter(p => p.school && !p.retired && !isClient(p));
  if (!pros.length) return;
  // più è bravo, più le sue soffiate riguardano i veri talenti
  const noise = 14 - lv * 2.4;
  const ranked = pros.map(p => [p, p.pot + gauss() * noise]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const p = ranked[randi(0, Math.min(9, ranked.length - 1))];
  const sd = Math.max(1.5, 9 - lv * 1.6);
  const r = Math.random();
  let text, type = 'pot';
  if (r < 0.25 && !p.bondTip && !p.agency) {
    p.bondTip = true; type = 'bond';
    text = `${p.name} (${p.school}) cerca un agente che lo segua da vicino: se lo coltivi ora, il legame crescerà il doppio.`;
  } else if (r < 0.45 && !p.agency && p.rivalDeadline == null) {
    p.rivalDeadline = S.turn + randi(2, 5); p.rivalWho = pickRival(); type = 'rival';
    text = intelText({ type, pid: p.id });
  } else {
    let est = Math.round(p.pot + gauss() * sd);
    if (lv <= 2 && chance(0.3 - lv * 0.1)) est += pick([-1, 1]) * randi(5, 10); // l'informatore scarso a volte prende cantonate
    est = clamp(est, p.ovr, 99);
    if (p.intelSd == null || sd <= p.intelSd) { p.intelPot = est; p.intelSd = sd; }
    text = `${p.name} (${p.school}): secondo me il suo potenziale è ~${est}.`;
  }
  S.intel.unshift({ when: `${seasonLabel()} · ${phaseLabel()}`, pid: p.id, text, lv, type });
  pruneIntel();
  addNews(`🕵️ Soffiata dell'informatore: ${esc(text)}`);
  UI.pendingToast = UI.pendingToast || [text, 'intel'];
}
// Le agenzie rivali corteggiano i prospetti migliori: ci provano sempre di più man mano che il Draft si avvicina
const RIVAL_PITCH = ['gli ha regalato un orologio da 20.000 dollari', 'ha portato sua madre a cena in un ristorante stellato', 'gli ha promesso uno sponsor di scarpe prima ancora del Draft',
  'si è presentato a ogni sua partita in prima fila', 'ha assunto suo cugino come autista', 'gli ha fatto visitare la sede con l\'elicottero'];
function rivalCourtWeek() {
  if (!['fa', 'reg', 'po'].includes(S.phase)) return;
  const free = draftBoard().slice(0, 30).map((p, i) => [p, i]).filter(([p]) => !p.agency && !isClient(p) && p.rivalDeadline == null);
  if (!free.length) return;
  const heat = S.phase === 'fa' ? 0.15 : S.phase === 'reg' ? 0.2 + S.week / REG_WEEKS * 0.3 : 0.6;
  const n = (chance(heat) ? 1 : 0) + (chance(heat * 0.3) ? 1 : 0);
  for (let k = 0; k < n && free.length; k++) {
    // i primi della lista attirano più agenti
    let r = Math.random() * free.reduce((s, [, i]) => s + 1 / (i + 3), 0), j = 0;
    for (; j < free.length - 1; j++) { r -= 1 / (free[j][1] + 3); if (r <= 0) break; }
    const [p, i] = free.splice(j, 1)[0];
    const weeks = randi(2, 4);
    p.rivalDeadline = S.turn + weeks; p.rivalWho = pickRival();
    const mine = (p.bond || 0) > 0 || S.talks[p.id];
    addNews(`🦈 ${esc(p.rivalWho)} corteggia <b>${esc(p.name)}</b> (${esc(p.school)}, oggi #${i + 1} al Draft): ${pick(RIVAL_PITCH)}. Se non ti muovi, tra ${weeks} settimane firma con loro.`, mine ? 'bad' : '');
    if (mine || i < 10) { p.rivalAlert = true; if (openChance(p) > 0) UI.pendingToast = UI.pendingToast || [`${p.rivalWho} vuole ${p.name}: hai ${weeks} settimane per convincerlo.`, 'warn', 'Concorrenza!']; }
  }
}
// i ragazzi che un rivale ti sta per soffiare e di cui ti avevo avvisato: restano in alto finché la partita è aperta
const chaseList = () => Object.values(S.players).filter(p => p.rivalAlert && p.rivalDeadline != null && S.turn < p.rivalDeadline && !p.agency && !isClient(p) && !p.retired && p.school && canMeet(p)) // solo chi accetterebbe di parlarti
  .sort((a, b) => a.rivalDeadline - b.rivalDeadline);
const chaseWeeks = p => Math.max(1, p.rivalDeadline - S.turn);
// a che punto è un rivale con un prospetto: dipende da quante settimane mancano alla firma
function rivalStage(p) {
  const w = p.rivalDeadline - S.turn;
  return w >= 4 ? ['ancora agli inizi', 'l'] : w >= 2 ? ['in contatto ravvicinato', 'm'] : ['questione di firme', 'h'];
}
function intelText(r) {
  const p = S.players[r.pid];
  if (r.type === 'rival' && p.rivalDeadline != null) {
    const w = p.rivalDeadline - S.turn, st = rivalStage(p)[0];
    return `${p.rivalWho} è ${st === 'questione di firme' ? 'a un passo da' : st === 'ancora agli inizi' ? 'ancora agli inizi con' : 'in contatto ravvicinato con'} ${p.name} (${p.school}). ${w <= 1 ? 'È questione di firme: hai questa settimana per convincerlo.' : `Hai ${w} settimane per convincerlo.`}`;
  }
  return r.text;
}
// le soffiate scadono: via quelle su chi hai già preso, chi ha firmato con altri, chi è già stato scelto al Draft
function intelValid(r) {
  const p = S.players[r.pid];
  if (!p || p.retired || !p.school || isClient(p)) return false;
  if (r.type === 'rival') return !p.agency && p.rivalDeadline != null && S.turn < p.rivalDeadline;
  if (r.type === 'bond') return !p.agency && !!p.bondTip;
  return true;
}
function pruneIntel() {
  for (const r of S.intel || []) if (!r.type) r.type = /sta per far firmare/.test(r.text) ? 'rival' : /cerca un agente/.test(r.text) ? 'bond' : 'pot'; // soffiate dei salvataggi vecchi
  S.intel = (S.intel || []).filter(intelValid).slice(0, 20);
}
function rivalDeadlines() {
  for (const p of Object.values(S.players)) {
    if (p.rivalDeadline == null || S.turn < p.rivalDeadline) continue;
    if (!isClient(p) && !p.agency && p.school) {
      // chi ti è legato resiste: con un legame forte non cede mai, con uno medio a volte dice di no
      const b = p.bond || 0;
      if (b < 60 && chance(0.85 - b / 100)) {
        p.agency = p.rivalWho; p.bondTip = false;
        const talk = !!S.talks[p.id]; delete S.talks[p.id];
        addNews(`🦈 ${esc(p.rivalWho)} ha fatto firmare ${esc(p.name)} prima di te${talk ? ': la vostra trattativa salta' : ''}.`, b > 0 || talk ? 'bad' : '');
      } else {
        if (b > 0) p.bond = clamp(b + 5, 0, 100);
        addNews(`💪 ${esc(p.name)} ha detto no a ${esc(p.rivalWho)}${b >= 30 ? ': aspetta te' : ''}.`, b >= 30 ? 'good' : '');
      }
    }
    p.rivalDeadline = null;
  }
  pruneIntel();
}
const cultivateCost = p => Math.round(Math.max(1000 * zm(p), (starPower(p) - 50) * 180 * zm(p)) / 100) * 100;
function cultivate(pid) {
  const p = P(pid);
  if (p.lastBond === S.turn) return { msg: 'Lo hai già incontrato questa settimana.', type: 'warn' };
  const cost = cultivateCost(p);
  if (S.cash < cost) return { msg: `Servono ${fmt$(cost)}.`, type: 'bad' };
  spend(cost); p.lastBond = S.turn;
  let gain = randi(6, 12) + sl('informer') * 2;
  const tip = p.bondTip; if (tip) { gain *= 2; p.bondTip = false; }
  p.bond = clamp((p.bond || 0) + gain, 0, 100);
  const what = pick(['Hai visto una sua partita in prima fila', 'Cena con la sua famiglia', 'Gli hai regalato un paio di Naik',
    'Lo hai invitato al tuo camp estivo', 'Lunga chiacchierata dopo l\'allenamento', 'Hai conosciuto il suo allenatore del college']);
  return { msg: `${what}. Legame con ${p.name} ${p.bond}/100 (+${gain}${tip ? ', raddoppiato dalla soffiata' : ''}).`, type: 'good' };
}
// Prima del Draft i prospetti con cui hai un legame forte possono scegliere te
function bondedJoin() {
  const pros = Object.values(S.players).filter(p => p.school && !p.retired && !isClient(p) && (p.bond || 0) >= 70)
    .sort((a, b) => b.bond - a.bond);
  for (const p of pros) {
    if (clients().length >= capacity()) break;
    if (!chance(0.35 + (p.bond - 70) / 60)) continue;
    p.comm = 3; p.agency = S.agency; p.morale = clamp(60 + Math.round(p.bond / 3), 0, 100); p.scouted = true;
    p.rivalDeadline = null; p.bondTip = false;
    S.clients.push(p.id); pruneIntel();
    chalUpdate('sign', p.ovr, 'max');
    addNews(`🤝 <b>${esc(p.name)}</b> ti ha scelto come agente prima del Draft, grazie al legame che avete costruito!`, 'good');
    UI.pendingToast = [`${p.name} ti ha scelto come agente prima del Draft!`, 'good'];
  }
}

/* ================================================================== */
/* Consigliare un giocatore a una squadra                              */
/* ================================================================== */
// Posizione al Draft di ogni squadra se la stagione finisse oggi (le peggiori scelgono prima)
const draftSlot = tid => [...standings()].reverse().findIndex(t => t.id === tid) + 1;
const draftScore = p => p.ovr * 0.55 + p.pot * 0.45 + p.teamNoise * 3 + (p.draftBoost || 0) + (p.draftForm || 0);
// Dove lo sceglierebbero oggi le squadre
// classifica dei prospetti per il prossimo Draft
function draftBoard() { return Object.values(S.players).filter(x => x.school && !x.retired && x.skipDraft !== S.season && draftReady(x)).sort((a, b) => draftScore(b) - draftScore(a)); }
// l'anno del Draft di un ragazzo delle giovanili europee (a 19 anni)
const draftYear = p => S.season + 1 + Math.max(0, 19 - p.age);
// proiezione con il movimento della settimana: "#12 ↑6"
function projTxt(p) {
  if (p.school && !draftReady(p)) return `nel ${draftYear(p)}`;
  const now = draftProjection(p); if (!now) return '';
  const d = p.projWas ? p.projWas - now : 0;
  return `#${now}${d ? ` <span class="${d > 0 ? 'good' : 'bad'}">${d > 0 ? '↑' : '↓'}${Math.abs(d)}</span>` : ''}`;
}
/* Ogni settimana al college: partite buone e cattive, voci, osservatori. La proiezione si muove. */
const PROSPECT_NEWS = [
  { ph: ['reg'], b: 4, t: '{N} ({S}) segna 38 punti contro una delle migliori difese del campionato. Gli osservatori delle squadre prendono appunti.' },
  { ph: ['reg'], b: 3, t: 'Tripla doppia per {N} ({S}) in diretta nazionale. Il suo nome sale nelle liste di molte squadre.' },
  { ph: ['reg'], b: -3, t: 'Serata da dimenticare per {N} ({S}): 2 su 15 al tiro con venti osservatori in tribuna.' },
  { ph: ['reg'], b: -5, inj: true, t: '{N} ({S}) si rompe il polso: stagione finita. Le squadre della lega aspettano le visite mediche.' },
  { ph: ['reg'], b: -3, t: '{N} ({S}) sospeso per tre partite dopo una lite con il suo allenatore.' },
  { ph: ['reg'], b: 2, t: '{N} ({S}) è cresciuto di 3 centimetri in un anno. Alcuni scout lo vedono in un ruolo nuovo.', h: 3 },
  { ph: ['reg', 'po'], b: 4, ncaa: true, t: '{N} ({S}) trascina il suo college nel torneo di marzo con 27 punti di media.' },
  { ph: ['reg', 'po'], b: 4, ncaa: false, t: '{N} ({S}) è il migliore dei playoff del suo campionato: 24 punti di media contro uomini di 30 anni.' },
  { ph: ['po'], b: 3, t: 'Alla Combine {N} salta più in alto di tutti. Due squadre chiedono un provino privato.' },
  { ph: ['po'], b: -4, t: 'Alla Combine i medici trovano un problema al ginocchio di {N}. Alcune squadre lo tolgono dalla lista.' },
  { ph: ['po', 'draft'], b: -3, t: 'Colloquio disastroso di {N} con un direttore sportivo: è arrivato in ritardo e ha parlato solo di macchine.' },
  { ph: ['po', 'draft'], b: 2, t: 'Provino privato perfetto per {N}: si dice che una squadra della lotteria lo voglia a tutti i costi.' },
  { ph: ['fa', 'reg'], b: -2, t: 'Spuntano vecchi post di {N} di quando aveva 15 anni. La sua squadra lo difende, ma qualche squadra si raffredda.' },
];
// gioca in un college americano (non all'estero, non in G-League)
const isNcaa = p => !!p.school && !isEuYouth(p) && !/G-League/.test(p.school);
function prospectWeek() {
  if (!['fa', 'reg', 'po', 'draft'].includes(S.phase)) return;
  const board = draftBoard();
  board.forEach((p, i) => { p.projWas = i + 1; });
  for (const p of board) {
    // forma della stagione: alti e bassi che durano qualche settimana
    p.draftForm = r1((p.draftForm || 0) * 0.88 + gauss() * (S.phase === 'reg' ? 0.9 : 0.4));
  }
  // una notizia sui prospetti più seguiti (mai i tuoi: a loro capitano gli imprevisti)
  if (chance(0.55)) {
    const pool = board.slice(0, 40).filter(p => !isClient(p));
    const opts = PROSPECT_NEWS.filter(n => n.ph.includes(S.phase));
    if (pool.length && opts.length) {
      const p = pick(pool), n = pick(opts.filter(n => n.ncaa == null || n.ncaa === isNcaa(p)));
      p.draftBoost = (p.draftBoost || 0) + n.b;
      if (n.h) p.h = (p.h || 200) + n.h;
      if (n.inj) p.injury = Math.max(p.injury || 0, 6);
      p.hype = clamp((p.hype || 0) + (n.b > 0 ? 4 : -2), 0, 100);
      addNews(`${n.b > 0 ? '📈' : '📉'} ${esc(n.t.replace(/\{N\}/g, p.name).replace(/\{S\}/g, p.school))}`);
    }
  }
}
function draftProjection(p) {
  if (!p.school) return null;
  return draftBoard().indexOf(p) + 1;
}
function recChance(p, tid) {
  if (stakeOf(tid) >= 100) return 1; // è la tua squadra
  const rel = teamRel(tid);
  let c = (p.school ? 0.25 : p.team == null ? 0.2 : 0.08) + rel / 100 * 0.6;
  if (p.school) { // promettere una scelta molto più alta del suo valore è difficile
    const gap = draftSlot(tid) - (draftProjection(p) || 60);
    if (gap < 0) c -= Math.min(0.4, -gap * 0.03);
  } else if (p.team != null) c *= p.years > 1 ? 1 : 1.3;
  c += needOf(tid, p.pos).lvl * 0.06;
  return clamp(c, 0.03, 0.9);
}
function recommend(pid, tid) {
  const p = P(pid), t = S.teams[tid];
  if (p.lastRec === S.turn) return { msg: `Hai già parlato di ${p.name} con una squadra questa settimana.`, type: 'warn' };
  if (p.team === tid) return { msg: `${p.name} gioca già nei ${t.name}.`, type: 'warn' };
  // per chi ha già una squadra si propone uno scambio (i bot scelgono la contropartita migliore)
  if (p.team != null && !p.school) { const c = tradeCands(p, tid)[0]; return c ? proposeTrade(pid, tid, c.x ? c.x.id : null) : { msg: 'Nessuno scambio possibile con quella squadra.', type: 'warn' }; }
  if (p.team == null && !p.school && !tMktOpen(tid)) return { msg: 'Il mercato di quella squadra è chiuso: riapre in estate.', type: 'warn' };
  if (p.school && p.promise === tid) return { msg: `I ${t.name} l'hanno già messo nella loro lista.`, type: 'warn' };
  p.lastRec = S.turn;
  const ok = chance(recChance(p, tid));
  if (!ok) {
    changeTeamRel(tid, -2);
    return { msg: `I ${t.name} ti hanno ascoltato, ma non sono convinti. Il rapporto con loro cala un po'.`, type: 'bad' };
  }
  changeTeamRel(tid, 1);
  if (p.school) {
    // la spinta nelle previsioni e il legame arrivano solo la prima volta: dopo si può solo cambiare squadra
    const first = !p.recBoost;
    p.promise = tid;
    if (first) { p.recBoost = true; p.draftBoost = (p.draftBoost || 0) + 4; if (!isClient(p)) p.bond = clamp((p.bond || 0) + 10, 0, 100); }
    addNews(`📣 I ${esc(teamName(t))} hanno messo ${esc(p.name)} nella loro lista: se è libero al loro turno, lo sceglieranno.`, 'good');
    return { msg: `I ${t.name} lo sceglieranno se è ancora libero alla loro scelta (oggi la #${draftSlot(tid)}).`, type: 'good' };
  }
  if (p.team == null) {
    if (!makeOffersFor(p, 1, tid, false)) return { msg: `Ai ${t.name} piace, ma adesso non hanno posto o soldi per lui.`, type: 'warn' };
    return { msg: `I ${t.name} gli hanno fatto un'offerta: la trovi nelle trattative.`, type: 'good' };
  }
}


/* ================================================================== */
/* Trovare una squadra a un cliente svincolato: sondaggio, offerte, proposte */
/* ================================================================== */
// Si sondano fino a 5 squadre alla volta, ogni settimana; la stessa squadra una volta a settimana.
// Chi è molto interessato offre subito di più, chi lo è meno offre subito ma meno, chi non lo è per ora passa.
// A chi è tiepido puoi fare una proposta: proponi tu il contratto ed eventualmente spendi per convincerli.
// Chi resta senza squadra può firmare anche nelle prime settimane di stagione, sempre per meno.
// In Europa, come nella realtà, il mercato resta aperto quasi tutta la stagione: si chiude verso fine febbraio
// (EU_REG_WEEKS); la lega americana smette di cercare svincolati dopo le prime SV_REG_WEEKS settimane.
const SV_MAX = 5, SV_REG_WEEKS = 7, EU_REG_WEEKS = 18;
const fsMarketMult = tid => S.phase !== 'reg' ? 1 : tid != null && isEuT(S.teams[tid]) ? Math.max(0.7, 1 - 0.02 * S.week) : Math.max(0.6, 1 - 0.05 * S.week);
const lgMktOpen = () => S.phase === 'fa' || (S.phase === 'reg' && S.week <= SV_REG_WEEKS);
const euMktOpen = () => S.phase === 'fa' || (S.phase === 'reg' && S.week <= EU_REG_WEEKS);
const mktWindow = euMktOpen; // il mercato è aperto finché almeno l'Europa compra
const tMktOpen = tid => isEuT(S.teams[tid]) ? euMktOpen() : lgMktOpen();
const svOpen = p => (p.team == null || onMkt(p)) && !p.school && !p.retired && mktWindow();
// Un cliente sotto contratto con un club europeo si può mettere sul mercato, come nella realtà:
// chi lo prende paga la clausola al suo club, ma il club che lo perde non lo dimentica.
const euMktable = p => isClient(p) && !p.loan && p.team != null && !p.school && !p.retired && isEuT(S.teams[p.team]);
const onMkt = p => euMktable(p) && p.mkt === S.season && mktWindow();
// quanto cala il rapporto con il club se se ne va prima della fine del contratto
const mktHit = p => Math.min(25, 6 + 4 * (p.years || 1) + ((depthChart(p.team).get(p.id) || {}).slot === 'start' ? 4 : 0));
const MKT_LIST_HIT = 3;
// Tornare in Europa (richiesta dell'utente del 21/12/2026): un cliente della lega americana che viene dall'Europa
// può rescindere il contratto pagando di tasca sua una penale, una parte di quello che gli resta da prendere.
// Da svincolato cerca solo club europei per il resto della stagione (p.euOnly); la squadra che lascia se la lega al dito.
const BUYOUT_RATE = 0.2, BUYOUT_HIT = 8;
const EU_NATS = new Set(['FRA', 'SRB', 'ESP', 'DEU', 'ITA', 'GRC', 'LTU', 'TUR', 'SVN', 'GBR', 'LVA', 'MNE', 'FIN']);
// "restare in Europa" può contare anche per chi europeo non è (prefOf): se lo desidera, deve poterci andare
const wantsEu = p => prefOf(p) === 'europa' || EU_NATS.has(p.nat) || p.fz === 'E';
// un campione costa troppo per l'Europa, a meno che sia lui a volerci andare
const euReach = p => p.ovr < 80 || p.euOnly === S.season || prefOf(p) === 'europa';
const buyoutable = p => isClient(p) && p.team != null && !p.school && !p.retired && !isEuT(S.teams[p.team]) && wantsEu(p);
const buyoutCost = p => Math.round(p.salary * 1e6 * Math.max(1, p.years || 1) * BUYOUT_RATE / 1000) * 1000;
const buyoutWhyNot = p => mktWindow() ? '' : `Il mercato europeo ha chiuso dopo la ${EU_REG_WEEKS}ª settimana: potrà rescindere e tornare in Europa in estate.`;
function buyout(pid) {
  const p = P(pid);
  if (!buyoutable(p)) return { msg: 'Può andare in Europa solo un tuo cliente della lega americana che viene da lì o che ci vuole giocare.', type: 'warn' };
  const why = buyoutWhyNot(p); if (why) return { msg: why, type: 'warn' };
  const t = S.teams[p.team], cost = buyoutCost(p);
  changeTeamRel(t.id, -BUYOUT_HIT);
  S.offers = S.offers.filter(o => o.pid !== pid);
  toFA(p); p.fz = 'E'; p.euOnly = S.season; p.mkt = null; p.tradeReq = null;
  p.morale = clamp(p.morale + 5, 0, 100);
  addNews(`✈️ <b>${esc(p.name)}</b> rescinde con i ${esc(teamName(t))}: paga ${fmt$(cost)} di penale e torna sul mercato europeo.`, 'info');
  return { msg: `${p.name} è libero: ora cercagli un club europeo.`, type: 'good' };
}
function putOnMkt(pid, on) {
  const p = P(pid);
  if (!euMktable(p)) return { msg: 'Si possono mettere sul mercato solo i clienti dei club europei.', type: 'warn' };
  const t = S.teams[p.team];
  if (on && presOn(t.id)) return { msg: `${p.name} gioca nella tua squadra: decidi da presidente se mandarlo via.`, type: 'info' };
  if (!on) { p.mkt = null; S.offers = S.offers.filter(o => !(o.pid === pid && !o.ext)); return { msg: `${p.name} resta ai ${t.name}.`, type: 'info' }; }
  if (!mktWindow()) return { msg: 'Il mercato è chiuso: riapre in estate.', type: 'warn' };
  if (p.mkt === S.season) return { msg: `${p.name} è già sul mercato.`, type: 'info' };
  p.mkt = S.season; changeTeamRel(p.team, -MKT_LIST_HIT);
  addNews(`📣 Hai messo sul mercato <b>${esc(p.name)}</b>: ai ${esc(teamName(t))} la notizia non è piaciuta.`, 'warn');
  return { msg: `${p.name} è sul mercato. Ora cerca le squadre per lui.`, type: 'good' };
}
function svInterest(p, tid) {
  const room = roomFor(p, tid), val = marketValue(p, tid) * fsMarketMult(tid), eu = isEuT(S.teams[tid]);
  if (!eu && p.euOnly === S.season) return 0; // ha rescisso per tornare in Europa
  if (rosterOf(tid).length >= (eu ? EU_ROSTER : 15) || room < salMin(tid)) return 0.03;
  // la lega guarda gli europei solo se sono forti; in Europa un campione della lega costa troppo
  // dall'Europa alla lega americana il salto è difficile: lì non lo conoscono, lo vogliono solo se migliora davvero la squadra
  const jump = !eu && inEu(p);
  if (jump && p.ovr < JUMP_MIN) return 0.03;
  if (eu && !euReach(p)) return 0.03;
  if (stakeOf(tid) >= 100 && tMktOpen(tid) && p.team !== tid) return 0.95; // è la tua squadra: basta che ci sia posto, e in Europa i campioni non vengono se non lo desiderano
  if (!eu && !lgOpen()) return 0; // la lega americana ancora non ti conosce
  if (!tMktOpen(tid)) return 0; // la lega americana a stagione inoltrata non cerca più nessuno
  if (p.team === tid) return 0.03;
  const gain = jump ? fitGain(tid, p) : 0, need = jump && gain < -2 ? 0 : needOf(tid, p.pos).lvl; // un europeo che farebbe la riserva della riserva non serve, bisogno o no
  let c = 0.12 + teamRel(tid) / 100 * 0.45 + need * 0.12 + (room >= val ? 0.12 : room >= val * 0.7 ? 0.04 : -0.1) - (p.team != null ? 0.03 * (p.years || 1) : 0); // c'è da pagare la clausola
  c += dirFit(p, tid)[0] * 0.22; // il progetto della squadra: giovani, veterani pronti, il ruolo che manca
  if (jump) c += -0.3 + clamp(gain, -10, 8) * 0.025 + (p.ovr - 72) * 0.02 - (p.team != null ? 0.06 * (p.years || 1) : 0); // e la clausola europea pesa di più
  return clamp(c, 0.03, 0.95);
}
const svLevel = c => c >= 0.6 ? 'alto' : c >= 0.32 ? 'medio' : 'basso';
const SV_LV = { alto: ['Molto interessati', 'good'], medio: ['Interessati, ma non tanto', 'warn'], basso: ['Per ora no', 'bad'] };
// il giudizio del giocatore sulla squadra, secondo quello che conta per lui
const JUDGE = [[0.6, 'Ci andrebbe di corsa', 'good'], [0.2, 'Gli piace', 'good'], [-0.3, 'Indifferente', 'warn'], [-9, 'Non ci vuole andare', 'bad']];
function playerJudge(p, tid) {
  const [f, why] = teamFit(p, tid, marketValue(p, tid) * fsMarketMult(tid));
  const j = JUDGE.find(x => f >= x[0]);
  return { f, word: j[1], cls: j[2], why };
}
const svDone = (p, tid) => !!(p.svT && p.svT[tid] === S.turn);
const svRes = p => p.sv && p.sv.turn === S.turn ? p.sv.res : {};
function survey(pid, tids) {
  const p = P(pid);
  if (!svOpen(p)) return { msg: 'Adesso le squadre non cercano svincolati: il mercato riapre in estate.', type: 'warn' };
  p.svT = p.svT || {};
  tids = [...new Set(tids)].filter(t => !svDone(p, t)).slice(0, SV_MAX);
  if (!tids.length) return { msg: 'Scegli almeno una squadra (ognuna si sonda una volta a settimana).', type: 'warn' };
  const res = {};
  const makeOne = (tid, k) => {
    if (S.offers.some(o => o.pid === pid && o.teamId === tid)) return S.offers.find(o => o.pid === pid && o.teamId === tid);
    if (!makeOffersFor(p, 1, tid, false)) return null;
    const off = S.offers[S.offers.length - 1];
    const f = k * fsMarketMult(tid), top = Math.max(salMin(tid), Math.min(roomFor(p, tid), salMax(tid))); // mai più di quello che hanno
    off.salary = rsDown(clamp(off.salary * f, salMin(tid), top), tid); off.max = rsDown(clamp(off.max * f, off.salary, top), tid);
    if (S.phase === 'reg') off.expires = S.turn + 1;
    return off;
  };
  for (const tid of tids) {
    p.svT[tid] = S.turn;
    // chi ha già un'offerta sul tavolo non può rispondere che non è interessato
    const has = S.offers.some(o => o.pid === pid && o.teamId === tid);
    const c = clamp(svInterest(p, tid) * rand(0.85, 1.15), has ? 0.35 : 0.02, 0.97), lvl = svLevel(c);
    const off = lvl === 'basso' ? null : makeOne(tid, lvl === 'alto' ? rand(1, 1.08) : rand(0.75, 0.9));
    res[tid] = { c: Math.round(c * 100), lvl, oid: off ? off.id : null, sal: off ? off.salary : null };
  }
  // con Coach Gigi almeno un'offerta arriva sempre, se qualcuno ha spazio
  if (typeof Mission !== 'undefined' && Mission.on === 'team' && !Object.values(res).some(r => r.oid)) {
    const best = tids.sort((a, b) => res[b].c - res[a].c)[0], off = makeOne(best, 0.85);
    if (off) Object.assign(res[best], { lvl: 'medio', c: Math.max(res[best].c, 35), oid: off.id, sal: off.salary });
  }
  p.sv = { turn: S.turn, res: { ...svRes(p), ...res } };
  const n = Object.values(res).filter(r => r.oid).length;
  if (n) addNews(`📨 ${n} squadr${n > 1 ? 'e hanno' : 'a ha'} fatto un'offerta per <b>${esc(p.name)}</b> dopo il tuo sondaggio.`);
  return { msg: n ? `${n} offert${n > 1 ? 'e' : 'a'} per ${p.name}: guarda chi ha risposto${unl('asta') ? ' e, a chi è tiepido, puoi proporre tu un contratto' : ''}.` : `Per ora nessuna offerta per ${p.name}: ${unl('asta') ? 'prova a proporre tu un contratto o ' : ''}riprova la settimana prossima.`, type: n ? 'good' : 'info' };
}
// proposta: proponi tu il contratto; più chiedi poco rispetto al suo valore, più è facile che dicano sì
const pushCost = (p, tid) => Math.max(10000 * (tid != null && isEuT(S.teams[tid]) ? EU_MONEY : zm(p)), Math.round(marketValue(p, tid) * 1e6 * 0.01 / 1000) * 1000);
function pushChance(p, tid, salary, years, lavish) {
  const r = svRes(p)[tid]; if (!r) return 0;
  const val = marketValue(p, tid) * fsMarketMult(tid), room = roomFor(p, tid);
  if (!(salary >= salMin(tid)) || salary > room + 0.001 || salary > salMax(tid) || rosterOf(tid).length >= (isEuT(S.teams[tid]) ? EU_ROSTER : 15)) return 0;
  const c = r.c / 100 * 0.6 + (1 - salary / val) * 1.1 + (lavish ? 0.2 : 0) + (years === preferredYears(p) ? 0.03 : 0);
  // a un europeo la lega americana non apre la porta solo perché costa poco
  if (!isEuT(S.teams[tid]) && inEu(p)) return clamp(c * 0.6 - 0.05, 0.02, 0.6);
  return clamp(c, 0.02, 0.92);
}
function pushOffer(pid, tid, salary, years, lavish) {
  const p = P(pid), r = svRes(p)[tid], t = S.teams[tid];
  if (!r) return { msg: 'Prima sonda questa squadra.', type: 'warn' };
  if (r.pushed) return { msg: `Ai ${t.name} hai già fatto una proposta questa settimana.`, type: 'warn' };
  salary = rs(salary, tid);
  const c = pushChance(p, tid, salary, years, lavish);
  if (!c) return { msg: `I ${t.name} non hanno spazio per uno stipendio così.`, type: 'bad' };
  if (lavish) { const pc = pushCost(p, tid); if (S.cash < pc) return { msg: `Per convincerli servono ${fmt$(pc)}.`, type: 'bad' }; spend(pc); }
  r.pushed = true;
  if (chance(c)) {
    S.offers = S.offers.filter(o => !(o.pid === pid && o.teamId === tid));
    const id = S.nextEv++;
    S.offers.push({ id, pid, teamId: tid, salary, years, max: salary, patience: 2, pmax: 2, ext: false, expires: offerUntil(S.phase === 'reg' ? 1 : 2, tid) });
    Object.assign(r, { oid: id, sal: salary, lvl: 'alto' });
    changeTeamRel(tid, 1);
    addNews(`🤝 I ${esc(teamName(t))} hanno accettato la tua proposta per <b>${esc(p.name)}</b>: ${fmtM(salary)} × ${years}.`, 'good');
    return { msg: `Sì! I ${t.name} offrono ${fmtM(salary)} per ${years} ann${years > 1 ? 'i' : 'o'}: accetta prima che scada.`, type: 'good', ok: true };
  }
  changeTeamRel(tid, -2);
  return { msg: `I ${t.name} ci hanno pensato, ma non se la sentono. Il rapporto con loro cala un po'.`, type: 'bad' };
}

/* ================================================================== */
/* Mercato con le squadre: preferenze, valore stimato, asta e bluff    */
/* ================================================================== */
const PREFS = { soldi: ['💰', 'i soldi'], vincere: ['🏆', 'vincere'], citta: ['🌆', 'una grande città'], minuti: ['⏱️', 'giocare tanti minuti'], europa: ['🏠', 'restare in Europa'] };
function prefOf(p) {
  if (p.euLoyal) return 'europa';
  if (!p.pref) {
    p.pref = hasTrait(p, 'avido') ? 'soldi' : hasTrait(p, 'ambizioso') || hasTrait(p, 'leader') ? 'vincere'
      : hasTrait(p, 'vanitoso') || hasTrait(p, 'festaiolo') ? 'citta' : hasTrait(p, 'professionista') || hasTrait(p, 'permaloso') ? 'minuti'
        : pick(Object.keys(PREFS));
  }
  return p.pref;
}
// Quanto gli piace una squadra, da -1 a +1, e perché
function teamFit(p, tid, salary) {
  const t = S.teams[tid], pr = prefOf(p);
  if (pr === 'europa') return isEuT(t) ? (EU_NAT[t.lg] === p.nat ? [1, 'giocherebbe a casa sua'] : [0.5, 'resterebbe in Europa']) : [-1, 'dovrebbe lasciare l\'Europa'];
  if (pr === 'soldi') { const r = salary / marketValue(p, tid); return [clamp((r - 0.9) * 3, -1, 1), r >= 1 ? 'lo pagano bene' : 'lo pagano poco']; }
  if (pr === 'vincere' && isEuT(t)) {
    const early = t.w + t.l < 8;
    const k = early ? euTeams(t.lg).sort((a, b) => teamStrength(b.id) - teamStrength(a.id)).findIndex(x => x.id === tid) + 1 : euRank(tid);
    return [k <= 3 ? 1 : k <= 6 ? 0.3 : k <= 9 ? -0.4 : -1, `${k}ª ${early ? 'rosa' : 'squadra'} del ${lgName(t.lg).toLowerCase()}${cupOn() && S.cup.teams.includes(tid) ? ', gioca la Coppa' : ''}`];
  }
  if (pr === 'vincere') {
    // a inizio stagione la classifica non dice niente: conta la forza della rosa
    const early = t.w + t.l < 8;
    const k = early ? LT().sort((a, b) => teamStrength(b.id) - teamStrength(a.id)).findIndex(x => x.id === tid) + 1 : teamRank(tid);
    return [k <= 8 ? 1 : k <= 16 ? 0.3 : k <= 22 ? -0.4 : -1, early ? `${k}ª rosa più forte della lega` : `squadra ${k}ª della lega`];
  }
  if (pr === 'citta') return [t.market >= 0.75 ? 1 : t.market >= 0.5 ? 0.3 : t.market >= 0.3 ? -0.4 : -1, t.market >= 0.75 ? 'grande città' : t.market >= 0.5 ? 'città media' : 'città piccola'];
  const e = depthChart(tid, false, p.team === tid ? null : p).get(p.id) || { slot: 'deep', min: 0 };
  return [e.slot === 'start' ? 1 : e.slot === 'bench' ? (e.min >= 16 ? 0.4 : -0.2) : e.slot === 'third' ? -0.7 : -1, `sarebbe ${roleTxt(p, tid)}`];
}
const fitIcon = f => `<i class="dot ${f >= 0.6 ? 'good' : f >= 0 ? 'warn' : 'bad'}"></i>`;
// Il valore di mercato non si conosce con precisione: una forbice che l'ufficio legale restringe
function valRange(p, tid) {
  const v = marketValue(p, tid), e = Math.max(0.05, 0.18 - sl('legal') * 0.026);
  if (v * (1 + e) < 1) return `$${Math.round(v * (1 - e) * 100) * 10}–${Math.round(v * (1 + e) * 100) * 10}k`;
  const f = x => r1(x).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `$${f(v * (1 - e))}–${f(v * (1 + e))}M`;
}
// Asta: dici a una squadra che hai un'offerta migliore. Se bluffi possono scoprirti.
function leverage(offerId, claim) {
  const o = S.offers.find(x => x.id === offerId); if (!o) return { msg: 'Offerta non più disponibile.', type: 'warn', done: true };
  if (o.lev) return { msg: 'Hai già giocato questa carta con loro.', type: 'warn' };
  const p = P(o.pid), t = S.teams[o.teamId];
  claim = rs(claim, o.teamId);
  if (!(claim > o.salary)) return { msg: 'Devi citare una cifra più alta della loro offerta.', type: 'warn' };
  o.lev = true;
  const real = Math.max(0, ...S.offers.filter(x => x.pid === o.pid && x.id !== o.id).map(x => x.salary));
  const bluff = claim > real * 1.03;
  if (bluff && chance(clamp(0.3 + (real ? claim / real - 1 : 0.5), 0.3, 0.85))) {
    S.offers = S.offers.filter(x => x.id !== o.id); changeTeamRel(o.teamId, -6);
    addNews(`🃏 I ${esc(teamName(t))} hanno scoperto il tuo bluff su ${esc(p.name)} e hanno ritirato l'offerta.`, 'bad');
    return { msg: `Hanno scoperto il bluff! I ${t.name} ritirano l'offerta e il rapporto con loro peggiora.`, type: 'bad', done: true };
  }
  if (o.max >= claim) { o.salary = rs(Math.min(o.max, claim * rand(1, 1.04)), o.teamId); return { msg: `I ${t.name} rilanciano: ${fmtM(o.salary)} × ${o.years}.`, type: 'good' }; }
  if (o.max >= claim * 0.9) { o.salary = o.max; o.final = true; o.bluff = false; return { msg: `"Più di così non possiamo": ${fmtM(o.salary)} è la loro offerta finale.`, type: 'info' }; }
  S.offers = S.offers.filter(x => x.id !== o.id); changeTeamRel(o.teamId, -1);
  return { msg: `"Non possiamo competere": i ${t.name} si ritirano.`, type: 'bad', done: true };
}
function expireOffers() {
  const old = S.offers.filter(o => o.expires != null && o.expires < S.turn);
  if (!old.length) return;
  S.offers = S.offers.filter(o => !old.includes(o));
  for (const o of old) { const p = P(o.pid); if (p && isClient(p)) addNews(`⌛ È scaduta l'offerta dei ${esc(teamName(S.teams[o.teamId]))} per ${esc(p.name)}.`, 'warn'); }
}
const weeksLeft = o => o.expires == null ? null : Math.max(0, o.expires - S.turn + 1);

/* ================================================================== */
/* Sfide della stagione: 3 nuove ogni anno, sempre un po' più difficili */
/* ================================================================== */
const CHAL_TYPES = {
  sign: { t: n => `Porta in agenzia un giocatore da almeno ${n} di valutazione`, n: i => Math.min(88, 72 + i * 2) },
  playoff: { t: n => `Porta ${n} client${n > 1 ? 'i' : 'e'} ai playoff`, n: i => Math.min(4, 1 + Math.floor(i / 2)) },
  sponsors: { t: n => `Chiudi ${n} nuov${n > 1 ? 'i' : 'o'} sponsor`, n: i => Math.min(4, 1 + Math.floor(i / 2)) },
  income: { t: n => `Incassa ${fmt$(n * 1000)} in stagione`, n: () => Math.max(lgOpen() ? 300 : 60, Math.round((S.history.length ? S.history[S.history.length - 1].income : lgOpen() ? 250000 : 60000) * 1.15 / 10000) * 10) },
  draft: { t: n => `Un tuo cliente scelto tra i primi ${n} al Draft`, n: () => 10 },
  allstar: { t: n => `Porta ${n} client${n > 1 ? 'i' : 'e'} all'All-Star Game`, n: i => Math.min(3, 1 + Math.floor(i / 3)) },
  camp: { t: n => `Fai fare ${n} camp con le leggende`, n: i => Math.min(4, 1 + Math.floor(i / 2)) },
  loyal: { t: () => 'Non perdere nessun cliente per colpa delle agenzie rivali', n: () => 1 },
};
// premio delle sfide: cresce con le stagioni, ma finché lavori solo in Europa resta piccolo come i tuoi incassi
const chalReward = () => { const i = S.season - 2026; return { cash: lgOpen() ? Math.min(900, 100 + i * 50) : 40, rep: 1 }; };
/* ---------- Novità: le cose avanzate arrivano un po' alla volta ----------
   Si parte con l'essenziale (trovare clienti, trattare, offerte, imprevisti, sponsor). Il resto si sblocca strada facendo
   e Coach Gigi lo presenta in Home con due righe. Le partite iniziate prima di questa novità hanno già tutto (S.unl assente). */
// stagioni finite per chi gioca: la nuova comincia con la Free Agency, dopo la serata del Draft
const seasonsDone = () => S.history.length - (S.phase === 'draft' ? 1 : 0);
const UNLOCKS = [
  { k: 'lega', when: () => lgOpen(), h: 'Si apre la lega americana',
    x: 'I giocatori della lega e i ragazzi dei college americani ora rispondono alle tue chiamate. Ricorda: anche lo stipendio più basso della lega vale più di quello di una stella europea. Nel Mercato li trovi sotto <b>Lega americana</b>.' },
  { k: 'scambi', when: () => (lgOpen() || clients().some(p => p.team != null && !p.school && !isEuT(teamOf(p)))) && (seasonsDone() >= 1 || (S.phase === 'reg' && S.week >= 3) || clients().some(p => p.tradeReq)), h: 'Gli scambi',
    x: `Da oggi puoi proporre uno <b>scambio</b> per un cliente sotto contratto: dalla sua scheda scegli la squadra e cosa chiedere in cambio. Il mercato degli scambi chiude alla settimana ${TRADE_DEADLINE}.` },
  { k: 'asta', when: () => seasonsDone() >= 1, h: 'Asta e proposte',
    x: 'Nuovo mercato estivo, nuove armi. Con l\'<b>asta</b> dici a una squadra che hai un\'offerta migliore (occhio al bluff); e a chi è tiepido puoi <b>proporre tu</b> il contratto.' },
  { k: 'cura', when: () => seasonsDone() >= 1, h: 'Camp e cura dei clienti',
    x: 'Da quest\'estate puoi mandare i clienti al <b>camp</b> con una leggenda e curarne fisico e immagine con preparatori e campagne. Trovi tutto nella loro scheda.' },
  { k: 'promesse', when: () => seasonsDone() >= 2 || (seasonsDone() >= 1 && S.phase === 'reg'), h: 'Promesse e incontro di lusso',
    x: 'Per i giocatori più difficili ora hai due carte: le <b>promesse</b> in trattativa, da mantenere entro fine stagione, e l\'<b>incontro di lusso</b>, con jet privato e cena con la famiglia.' },
  { k: 'sede', when: () => S.rep >= 20, h: 'Una sede vera',
    x: 'Cominci ad avere un nome: nello Staff puoi prendere una <b>sede</b>. Fa colpo sui giocatori e aiuta a tenere alta la reputazione.' },
  { k: 'informatore', when: () => S.rep >= 25, h: 'L\'informatore',
    x: 'Qualcuno vuole lavorare per te: nello Staff puoi assumere un <b>informatore</b>. Ti passa soffiate sui prospetti e sulle agenzie rivali che li corteggiano.' },
  { k: 'centro', when: () => S.rep >= staffRepReq('center', 0), h: 'Il centro di allenamento',
    x: 'Ora puoi costruire un <b>centro di allenamento</b> tutto tuo: i clienti si fanno male meno spesso e da veterani calano più piano. Costa tanto, si trova nello Staff.' },
  { k: 'accademia', when: () => S.rep >= ACADEMY_REP, h: 'L\'accademia',
    x: 'Le famiglie ti affidano i figli: nello Staff puoi aprire un\'<b>accademia</b>. Ogni estate forma ragazzi che arrivano al Draft già legati a te.' },
  { k: 'traguardi', when: () => S.rep >= 60 || seasonsDone() >= 6, h: 'Traguardi da leggenda',
    x: 'Hai fatto tanta strada. Negli <b>Obiettivi</b> ora trovi i traguardi più grandi: la Hall of Fame della tua agenzia, le dinastie, i record. Roba per pochi.' },
  { k: 'assalti', when: () => S.rep >= 80 || UI.agencyRanking().findIndex(r => r.mine) <= 1, h: 'In cima tira vento',
    x: 'Sei tra le agenzie più forti e le rivali se ne sono accorte: da ora proveranno a portarti via i campioni con il contratto in scadenza. Tienili contenti.' },
  { k: 'investimenti', when: () => S.cash >= 1.5e6 || seasonsDone() >= 3, h: 'Investimenti',
    x: 'Hai messo da parte un bel gruzzolo: nello Staff puoi comprare <b>quote delle squadre</b> o aprire una fondazione benefica.' },
];
const unl = k => !S.unl || !!S.unl[k];
const STAFF_UNL = { hq: 'sede', informer: 'informatore', center: 'centro', academy: 'accademia' };
function checkUnlocks() {
  if (!S.unl) return;
  for (const u of UNLOCKS) if (!S.unl[u.k] && u.when()) {
    S.unl[u.k] = true; (S.unlNew = S.unlNew || []).push(u.k);
    addNews(`🆕 Novità: <b>${esc(u.h)}</b>. ${u.x}`, 'gold');
  }
}
const CHAL_BIG = { cash: 60, rep: 3 }; // premio della sfida facile della prima stagione
/* ---------- La porta della lega americana ----------
   Si comincia in Europa. La lega si apre quando hai un nome (reputazione LEAGUE_REP)
   o prima, se un tuo cliente arriva nella lega (scelto al Draft). */
/* ---------- La prima stella europea: verso la quinta stagione un big di un club di vertice ti cerca ---------- */
const EU_STAR_SEASON = 4; // stagioni già giocate
function euStarCall() {
  if (S.euStar || !S.unl || S.phase !== 'fa' || seasonsDone() < EU_STAR_SEASON) return;
  const top = new Set(euTeams().sort((a, b) => teamStrength(b.id) - teamStrength(a.id)).slice(0, 10).map(t => t.id));
  const cands = Object.values(S.players).filter(p => !p.retired && !isClient(p) && p.team != null && top.has(p.team) && p.ovr >= 68 && p.ovr <= 78 && p.age <= 31)
    .sort((a, b) => (a.agency ? 1 : 0) - (b.agency ? 1 : 0) || b.ovr - a.ovr);
  const p = cands[0]; if (!p) return;
  S.euStar = { pid: p.id, season: S.season }; p.wantsYou = S.season;
  const t = teamOf(p);
  addNews(`📞 <b>${esc(p.name)}</b>, ${p.ovr} di valutazione e stella dei ${esc(teamName(t))}, ha sentito parlare di te: <b>vuole che sia tu il suo agente</b>. Incontralo prima che cambi idea.`, 'gold');
  const m = [`${p.name} dei ${teamName(t)} vuole lavorare con te: incontralo questa stagione.`, 'goal', 'Ti cerca una stella!'];
  if (UI.advancing) UI.goalQueue.push(m); else toast(...m);
}
// chi ti cerca si siede al tavolo di sicuro, ma solo nella stagione in cui ti ha chiamato
const wantsYou = p => !!p && p.wantsYou === S.season && !isClient(p) && !p.retired;
function checkLeagueDoor() {
  if (S.lgOpen !== false) return;
  const drafted = S.rep >= LEAGUE_DRAFT_REP ? clients().find(p => p.team != null && !isEuT(teamOf(p))) : null;
  if (!drafted && S.rep < LEAGUE_REP) return;
  S.lgOpen = true; S.lgWhy = drafted ? drafted.name : null;
  addNews(drafted ? `🇺🇸 <b>${esc(drafted.name)}</b> ti ha aperto la porta: ora che segui un giocatore della lega, i dirigenti americani rispondono alle tue chiamate e i giocatori della lega ti ascoltano.`
    : '🇺🇸 Il tuo nome è arrivato oltreoceano: <b>la lega americana si apre</b>. I suoi giocatori e i ragazzi dei college ora rispondono alle tue chiamate.', 'gold');
  const m = [drafted ? `Merito di ${drafted.name}: ora puoi trattare con i giocatori della lega` : 'Ora puoi trattare con i giocatori della lega e dei college', 'goal', 'Si apre la lega americana!'];
  if (UI.advancing) UI.goalQueue.push(m); else toast(...m);
}
/* ---------- Fine stagione in Europa: campioni nazionali e Final Four ---------- */
function euSeasonEnd() {
  if (!S.teams.some(t => t.lg)) return false;
  const champs = {};
  for (const [lg, name] of EU_LEAGUES) {
    const c = euStandings(lg)[0]; if (!c) continue;
    champs[lg] = c.id;
    for (const p of clients()) if (p.team === c.id) {
      p.career.eutitles = (p.career.eutitles || 0) + 1; p.morale = clamp(p.morale + 8, 0, 100); p.hype = clamp(p.hype + 5, 0, 100);
      changeRep(1); addNews(`🏆 <b>${esc(p.name)}</b> vince il ${name.toLowerCase()} con il ${esc(c.name)}!`, 'gold');
    }
  }
  if (!cupOn()) { S.euHist = [...(S.euHist || []), { season: seasonLabel(), ...champs }].slice(-30); return false; }
  // Final Four: le prime quattro della Coppa, semifinali e finale in una sera
  // le partite si giocano qui, con il tabellino, e si possono rivedere in diretta (UI.openCup)
  const four = cupStandings().slice(0, 4);
  const host = S.teams[pick(four)];
  const play = (a, b) => { const G = euMatch(a, b); return { a, b, sa: G.hs, sb: G.as, w: G.hs > G.as ? a : b, G }; };
  const s1 = play(four[0], four[3]), s2 = play(four[1], four[2]), fin = play(s1.w, s2.w);
  const champ = fin.w;
  // il migliore della serata: chi ha fatto di più nella finale e in semifinale, nella squadra campione
  const tot = {};
  for (const g of [s1, s2, fin]) for (const sd of ['h', 'a']) if (g.G[sd] === champ) for (const l of g.G.box[sd]) tot[l.pid] = (tot[l.pid] || 0) + l.pts + l.reb * 0.5 + l.ast * 0.7 + (g === fin ? 6 : 0);
  const mvpId = Object.keys(tot).sort((x, y) => tot[y] - tot[x])[0], mvp = mvpId != null ? P(+mvpId) : rosterOf(champ).sort((x, y) => y.ovr - x.ovr)[0];
  S.cup.ff = { host: host.city, semis: [s1, s2], fin, mvp: mvp ? mvp.id : null, mvpName: mvp ? mvp.name : '' };
  S.cup.champ = champ;
  S.euHist = [...(S.euHist || []), { season: seasonLabel(), ...champs, cup: champ }].slice(-30);
  addNews(`🇪🇺 <b>${EU_CUP}</b>: alla Final Four di ${esc(host.city)} vince il <b>${esc(S.teams[champ].name)}</b> (${Math.max(fin.sa, fin.sb)}-${Math.min(fin.sa, fin.sb)} in finale contro il ${esc(S.teams[fin.w === fin.a ? fin.b : fin.a].name)}).`, 'gold');
  let mine = false;
  for (const p of clients()) {
    if (p.team == null || !four.includes(p.team)) continue;
    mine = true;
    if (p.team === champ) {
      p.career.cups = (p.career.cups || 0) + 1; p.morale = clamp(p.morale + 12, 0, 100); p.hype = clamp(p.hype + 10, 0, 100);
      changeRep(2.5); const me = awardBonus(p, 'cup', 'eu'); addNews(`🇪🇺 Il tuo cliente <b>${esc(p.name)}</b> vince la ${EU_CUP}! A te arrivano ${fmt$(me)} di premio.`, 'gold');
    } else changeRep(0.5);
  }
  if (mvp && isClient(mvp)) { mvp.hype = clamp(mvp.hype + 10, 0, 100); changeRep(1); }
  // la serata si guarda se hai clienti in Europa
  return mine || clients().some(p => p.team != null && isEuT(teamOf(p)));
}
function newChallenges() {
  // nella prima stagione una delle tre è facile e ha un premio speciale: trovare il primo sponsor
  const first = S.first && !S.history.length;
  // finché lavori in Europa niente sfide su playoff e All-Star della lega
  const types = Object.keys(CHAL_TYPES).filter(k => lgOpen() || (k !== 'playoff' && k !== 'allstar'));
  const ids = first ? ['sponsors', ...shuffle(types.filter(k => k !== 'sponsors')).slice(0, 2)] : shuffle(types).slice(0, 3);
  S.chal = { season: S.season, list: ids.map((id, i) => ({ id, n: CHAL_TYPES[id].n(S.season - 2026), prog: 0, done: false, failed: false, ...(first && !i ? { big: true } : {}) })) };
}
function chalUpdate(id, v, mode = 'add') {
  if (!S.chal) return;
  for (const c of S.chal.list) {
    if (c.id !== id || c.done || c.failed) continue;
    if (mode === 'add') c.prog += v; else if (mode === 'max') c.prog = Math.max(c.prog, v); else c.prog = v;
    const ok = id === 'draft' ? c.prog > 0 && c.prog <= c.n : c.prog >= c.n;
    if (ok) completeChal(c);
  }
}
function completeChal(c) {
  c.done = true;
  const r = c.big ? CHAL_BIG : chalReward();
  earn(r.cash * 1000); changeRep(r.rep);
  const txt = `${CHAL_TYPES[c.id].t(c.n)} · Premio: ${fmt$(r.cash * 1000)} e +${r.rep} reputazione`;
  addNews(`🎯 Sfida completata: <b>${esc(CHAL_TYPES[c.id].t(c.n))}</b>! Premio ${fmt$(r.cash * 1000)}.`, 'gold');
  const msg = [txt, 'goal', 'Sfida vinta!'];
  if (UI.advancing) UI.goalQueue.push(msg); else toast(...msg);
}
function closeChallenges() {
  if (!S.chal) return;
  for (const c of S.chal.list) {
    if (c.id === 'loyal' && !c.failed && !c.done) { completeChal(c); continue; }
    if (!c.done) addNews(`🎯 Sfida mancata: ${esc(CHAL_TYPES[c.id].t(c.n))}.`, 'warn');
  }
}
function chalProgressTxt(c) {
  if (c.done) return 'Completata ✅';
  if (c.failed) return 'Fallita ❌';
  if (c.id === 'draft') return c.prog ? `migliore scelta finora: #${c.prog}` : 'al Draft di fine stagione';
  if (c.id === 'loyal') return 'fino a fine stagione';
  if (c.id === 'income') return `${fmt$(c.prog * 1000)} / ${fmt$(c.n * 1000)}`;
  if (c.id === 'sign') return c.prog ? `migliore finora: ${c.prog}` : 'nessuno ancora';
  return `${c.prog} / ${c.n}`;
}

/* ================================================================== */
/* Accademia giovanile: ragazzi che arrivano al Draft già legati a te  */
/* ================================================================== */
function academyClass() {
  const lv = sl('academy'); if (!lv) return;
  const n = 1 + Math.floor(lv / 2), names = [];
  for (let i = 0; i < n; i++) {
    const p = newPlayer('prospect');
    Object.assign(p, { age: randi(18, 19), ovr: randi(52, 57) + Math.round(lv), school: `Accademia ${S.agency}`, scouted: true, agency: null, bond: clamp(55 + lv * 6 + randi(0, 8), 0, 100) });
    p.pot = clamp(Math.round(66 + lv * 3) + randi(0, 10), p.ovr + 6, 92); // di solito buoni giocatori: al massimo livello potenziale 81-91
    p.academy = true;
    S.players[p.id] = p; names.push(p.name);
  }
  addNews(`🎓 Dalla tua accademia escono ${names.map(n => `<b>${esc(n)}</b>`).join(', ')}: sono nel Mercato tra i prospetti, già legati a te.`, 'good');
  // ogni tanto nasce un talento generazionale: più l'accademia è grande, più è probabile
  if (chance(0.06 * lv)) {
    const g = newPlayer('prospect');
    Object.assign(g, { age: 18, ovr: randi(58, 63) + Math.round(lv), school: `Accademia ${S.agency}`, scouted: true, agency: null, academy: true, gem: true, bond: clamp(Math.round(70 + lv * 5), 0, 100), hype: 30 });
    g.pot = randi(92, 98);
    S.players[g.id] = g;
    addNews(`💎 Nella tua accademia è sbocciato un <b>talento generazionale</b>: <b>${esc(g.name)}</b>, 18 anni, potenziale ~${g.pot}. Non fartelo scappare!`, 'gold');
    UI.pendingToast = [`${g.name}, 18 anni, potenziale ~${g.pot}: è nel Mercato tra i prospetti.`, 'goal', 'Talento generazionale!'];
  }
}

/* ================================================================== */
/* Investimenti di lungo periodo: quote delle squadre (lega americana e club europei), fondazione */
/* ================================================================== */
// prezzo di un 5%: nella lega da $14M a $30M, un club europeo da $300k a $750k circa.
// il valore sale e scende con i risultati (t.val, aggiornato a fine stagione)
const STAKE_FEE = 0.1; // chi rivende lascia un decimo tra banche e avvocati
const stakeBase = t => isEuT(t) ? (0.15 + t.market * 0.6) * 1e6 : (10 + t.market * 20) * 1e6;
const stakePrice = t => Math.round(stakeBase(t) * (t.val || 1) / 1000) * 1000;
const stakeOf = tid => (S.stakes || {})[tid] || 0;
// dividendi di una stagione: dal 2% al 6% del valore secondo le vittorie, un punto in più per chi vince un titolo
const stakeYield = t => 0.02 + (t.pct != null ? t.pct : 0.5) * 0.04 + (t.champ ? 0.01 : 0);
const stakeDiv = t => Math.round(stakePrice(t) * stakeYield(t) / 1000) * 1000; // per ogni 5%
const stakeOpen = t => isEuT(t) || lgOpen() || stakeOf(t.id) > 0;
function buyStake(tid) {
  const t = S.teams[tid], cur = stakeOf(tid), price = stakePrice(t);
  if (cur >= 100) return { msg: 'Possiedi già tutta la squadra.', type: 'warn' };
  if (!stakeOpen(t)) return { msg: 'Nella lega americana non ti conoscono ancora: per ora puoi investire solo nei club europei.', type: 'warn' };
  if (S.cash < price) return { msg: `Servono ${fmt$(price)} per un altro 5%.`, type: 'bad' };
  spend(price); S.stakes = S.stakes || {}; S.stakes[tid] = cur + 5;
  S.teamRel[tid] = Math.max(teamRel(tid), Math.min(100, 60 + S.stakes[tid] / 2));
  addNews(`🏟️ Hai comprato il 5% dei ${esc(teamName(t))}: ora ne possiedi il <b>${S.stakes[tid]}%</b>.`, 'gold');
  checkGoal('owner', true);
  checkGoal('majority', S.stakes[tid] >= 51);
  if (S.stakes[tid] >= 100) {
    checkGoal('fullowner', true);
    // conflitto d'interessi: le altre squadre si fidano meno di te (in Europa quelle del suo campionato)
    for (const o of isEuT(t) ? euTeams(t.lg) : LT()) if (o.id !== tid) changeTeamRel(o.id, -8);
    addNews(`👑 <b>I ${esc(teamName(t))} sono tuoi al 100%.</b> Sei il <b>presidente</b>: l'ufficio ti aspetta: tocca <b>Presidente</b> in alto. Le altre squadre parlano di conflitto d'interessi.`, 'gold');
    pres(tid);
    S.inbox = S.inbox.filter(e => { const p = e.pid != null && P(e.pid), ev = EVENTS.find(x => x.id === e.ev); return !(p && p.team === tid && ev && clubEvent(ev)); }); // niente telefonate a te stesso
    S.offers = S.offers.filter(o => o.teamId !== tid); // da ora offerte e rinnovi li decidi tu, dal lato presidente
    return { msg: `I ${t.name} sono tuoi. L'ufficio del presidente ti aspetta.`, type: 'goal', pres: true };
  }
  return { msg: `Ora possiedi il ${S.stakes[tid]}% dei ${t.name}.`, type: 'good' };
}
function sellStake(tid) {
  const t = S.teams[tid], cur = stakeOf(tid);
  if (!cur) return { msg: 'Non hai quote di questa squadra.', type: 'warn' };
  let left = 0;
  // da presidente non si scappa dai debiti, e quello che avanza in cassa si preleva prima di lasciare l'ufficio
  if (presOn(tid)) {
    if (pres(tid).cash < 0) return { msg: `La cassa dei ${t.name} è in rosso di ${fmt$(-pres(tid).cash)}: nessuno compra finché non paghi i debiti.`, type: 'warn' };
    left = presMaxOut(tid); if (left > 0) presTake(tid, left);
  }
  const got = Math.round(stakePrice(t) * (1 - STAKE_FEE) / 1000) * 1000;
  S.cash += got; // è un rimborso, non un guadagno della stagione
  S.stakes[tid] = cur - 5; if (!S.stakes[tid]) delete S.stakes[tid];
  addNews(`🏟️ Hai venduto il 5% dei ${esc(teamName(t))} per ${fmt$(got)}${S.stakes[tid] ? `: ti resta il ${S.stakes[tid]}%` : ''}.`, 'info');
  return { msg: `Venduto il 5% dei ${t.name} per ${fmt$(got)}.${left ? ` Prima di lasciare l'ufficio hai ritirato ${fmt$(left)} dalla cassa del club.` : ''}`, type: 'good' };
}
// fine stagione: chi ha vinto vale di più, chi ha perso di meno (prima che si azzerino le vittorie)
function teamValues() {
  const lab = seasonLabel(), lgCh = S.po && S.po.season === lab ? S.po.champ : null;
  const eh = (S.euHist || []).slice(-1)[0], euCh = eh && eh.season === lab ? Object.entries(eh).filter(([k]) => k !== 'season').map(([, v]) => v) : [];
  for (const t of S.teams) {
    const g = t.w + t.l;
    t.pct = g ? r2(t.w / g) : 0.5; t.champ = t.id === lgCh || euCh.includes(t.id);
    t.pos = isEuT(t) ? euStandings(t.lg).findIndex(x => x.id === t.id) + 1 : confRank(t.id); t.posS = S.season;
    t.val = r2(clamp((t.val || 1) * 0.6 + (0.8 + t.pct * 0.4 + (t.champ ? 0.1 : 0)) * 0.4, 0.75, 1.3));
  }
}
function payDividends() {
  let tot = 0;
  for (const [tid, pct] of Object.entries(S.stakes || {})) { const t = S.teams[tid]; tot += pct / 5 * stakeDiv(t) * presDivShare(+tid); if (S.pres && S.pres[tid]) S.pres[tid].wk = 0; S.teamRel[tid] = Math.max(teamRel(+tid), Math.min(100, 60 + pct / 2)); }
  if (tot) { earn(tot); addNews(`🏟️ Dividendi dalle tue quote societarie: ${fmt$(tot)}.`, 'good'); }
}
function donate() {
  if (S.donated === S.season) return { msg: 'Hai già fatto una donazione in questa stagione.', type: 'warn' };
  if (S.cash < 1e6) return { msg: 'Servono $1M.', type: 'bad' };
  spend(1e6); S.donated = S.season; changeRep(3);
  for (const b of BRANDS) changeBrandRel(b, 3);
  addNews('💛 La tua fondazione ha donato $1M per i campetti nei quartieri difficili.', 'good');
  return { msg: 'Donazione fatta: +3 reputazione e +3 rapporto con tutti gli sponsor.', type: 'good' };
}

// Promesse fatte in trattativa: si controllano a fine stagione regolare
function promiseStatus(p, pr) {
  const t = teamOf(p);
  if (pr.k === 'sponsor') return (p.sponsorCount || 0) > pr.base ? '✅' : '<i class="dot warn"></i>';
  if (pr.k === 'camp') return p.campSeason === pr.season ? '✅' : '<i class="dot warn"></i>';
  return contenderOk(t) ? '<i class="dot good"></i>' : '⚠️';
}
function checkPromises() {
  for (const p of clients()) {
    if (!p.promises || !p.promises.length) continue;
    const keep = [];
    for (const pr of p.promises) {
      if (pr.season > S.season) { keep.push(pr); continue; }
      const t = teamOf(p);
      const ok = pr.k === 'sponsor' ? (p.sponsorCount || 0) > pr.base : pr.k === 'contender' ? contenderOk(t) : p.campSeason === pr.season;
      if (ok) { p.morale = clamp(p.morale + 10, 0, 100); changeRep(0.5); addNews(`🤝 Promessa mantenuta con ${esc(p.name)}: ${esc(promLabel(p, pr.k).toLowerCase())}.`, 'good'); }
      else { p.morale = clamp(p.morale - 25, 0, 100); changeRep(-1); addNews(`💔 Promessa mancata con ${esc(p.name)}: ${esc(promLabel(p, pr.k).toLowerCase())}. Si fida meno di te.`, 'bad'); }
    }
    p.promises = keep;
  }
}

/* ================================================================== */
/* Fisico dei giocatori: altezza e peso realistici per ruolo           */
/* ================================================================== */
const BODY = { PG: [183, 196, 24.2], SG: [190, 201, 24.6], SF: [198, 208, 25.0], PF: [203, 211, 25.6], C: [208, 221, 26.2] };
function genBody(p) {
  const [lo, hi, bmi] = BODY[p.pos] || BODY.SF;
  let h = Math.round(lo + (hi - lo) * Math.min(1, Math.max(0, 0.5 + gauss() * 0.28)));
  if (Math.random() < 0.03) h += randi(3, 6); // ogni tanto un gigante per il suo ruolo
  p.h = h;
  p.w = Math.round((h / 100) ** 2 * (bmi + gauss() * 1.2));
}
function bodyTxt(p) {
  if (!p.h) genBody(p);
  const inch = Math.round(p.h / 2.54), ft = Math.floor(inch / 12);
  return `${p.h} cm (${ft}'${inch % 12}") · ${p.w} kg`;
}

/* ================================================================== */
/* Record della lega: partono da quelli reali della NBA                */
/* ================================================================== */
const REC_LABEL = { pts: 'Punti', reb: 'Rimbalzi', ast: 'Assist', ppg: 'Punti a partita', rpg: 'Rimbalzi a partita', apg: 'Assist a partita',
  gp: 'Partite giocate', titles: 'Titoli', mvp: 'MVP', allstar: 'All-Star' };
const clone = o => JSON.parse(JSON.stringify(o));
// Prepara i record (una volta sola): record reali, leggende ritirate, numeri di carriera delle star in attività
function recInit() {
  if (!S.records) S.records = { game: {}, season: {}, retired: [] };
  const R = S.records;
  if (R.real) return;
  // salvataggi precedenti: quello che era stato registrato diventa "il migliore dal 2026"
  R.era = { game: R.game || {}, season: R.season || {} };
  R.game = clone(REAL_RECORDS.game); R.season = clone(REAL_RECORDS.season);
  for (const sec of ['game', 'season']) for (const [k, r] of Object.entries(R.era[sec])) if (r && r.v > R[sec][k].v) R[sec][k] = clone(r);
  R.retired = [...clone(REAL_LEGENDS), ...(R.retired || [])];
  for (const p of Object.values(S.players)) {
    if (!p.star || p.cgp) continue;
    const real = REAL_ACTIVE[p.name] || {};
    if (real.pts) { p.cpts = real.pts; p.creb = real.reb; p.cast = real.ast; p.cgp = real.gp; }
    else { // stima coerente con età e livello
      const seasons = clamp(p.age - 20, 0, 22), gp = Math.round(seasons * 63), ppg = Math.max(6, (p.ovr - 45) * 0.52);
      p.cgp = gp; p.cpts = Math.round(gp * ppg);
      p.creb = Math.round(gp * ppg * ({ PG: .18, SG: .2, SF: .3, PF: .42, C: .5 }[p.pos]));
      p.cast = Math.round(gp * ppg * ({ PG: .35, SG: .2, SF: .17, PF: .12, C: .1 }[p.pos]));
    }
    for (const k of ['titles', 'mvp', 'allstar']) if (real[k]) p.career[k] = Math.max(p.career[k] || 0, real[k]);
  }
  R.real = true;
}
// record di una singola partita: di sempre e dal 2026
function recGame(p, team, pts, reb, ast) {
  const R = S.records;
  p.hi = p.hi || {};
  for (const [k, v] of [['pts', pts], ['reb', reb], ['ast', ast]]) {
    if (v > (p.hi[k] || 0)) p.hi[k] = v; // il suo massimo in carriera
    const rec = { v, name: p.name, pid: p.id, team: team.abbr, season: seasonLabel() };
    if (!R.era.game[k] || v > R.era.game[k].v) {
      const had = !!R.era.game[k];
      R.era.game[k] = rec;
      if (v > R.game[k].v) { R.game[k] = clone(rec); recNews(p, `${v} ${REC_LABEL[k].toLowerCase()} in una partita`, true); }
      else if (had && v >= (k === 'pts' ? 50 : k === 'reb' ? 22 : 17)) recNews(p, `${v} ${REC_LABEL[k].toLowerCase()} in una partita`, false);
    }
  }
}
// record stagionali: a fine stagione regolare, minimo 40 partite
function recSeason() {
  recInit();
  const R = S.records;
  for (const p of Object.values(S.players)) {
    if (p.retired || p.team == null || p.gp < 40 || isEuT(teamOf(p))) continue;
    for (const [k, base] of [['ppg', 'pts'], ['rpg', 'reb'], ['apg', 'ast']]) {
      const v = r1(p[base] / p.gp), rec = { v, name: p.name, pid: p.id, team: teamOf(p).abbr, season: seasonLabel() };
      if (!R.era.season[k] || v > R.era.season[k].v) {
        const had = !!R.era.season[k];
        R.era.season[k] = rec;
        if (v > R.season[k].v) { R.season[k] = clone(rec); recNews(p, `${v} ${REC_LABEL[k].toLowerCase()} in una stagione`, true); }
        else if (had) recNews(p, `${v} ${REC_LABEL[k].toLowerCase()} in una stagione`, false);
      }
    }
  }
}
function recNews(p, what, allTime) {
  addNews(allTime ? `📜 <b>RECORD DI SEMPRE!</b> ${esc(p.name)}: ${esc(what)}. Battuto un primato della storia della lega!`
    : `📜 Migliore prestazione dal 2026: ${esc(p.name)}, ${esc(what)}.`, isClient(p) || allTime ? 'gold' : '');
  if (isClient(p)) { const m = [`${p.name}: ${what}${allTime ? ' · record di sempre!' : ' · il migliore dal 2026'}`, 'goal', allTime ? 'Record storico!' : 'Record!']; if (UI.advancing) UI.goalQueue.push(m); else toast(...m); }
}
const careerStat = (p, k) => k === 'titles' || k === 'mvp' || k === 'allstar' ? (p.career ? p.career[k] : p[k]) || 0 : k === 'gp' ? p.cgp || 0 : p['c' + k] || 0;
// classifica di sempre: giocatori in attività + leggende ritirate (reali e della tua era)
function careerBoard(k, n = 10) {
  recInit();
  const act = Object.values(S.players).filter(p => !p.retired && (careerStat(p, k) > 0)).map(p => ({ name: p.name, pid: p.id, v: careerStat(p, k), active: true }));
  const ret = S.records.retired.map(r => ({ name: r.name, v: r[k] || 0, active: false, until: r.until }));
  return [...act, ...ret].filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, n);
}
// quando un giocatore si ritira, i suoi numeri restano nella storia se sono tra i migliori
function recRetire(p) {
  recInit();
  if (!(p.cgp > 0)) return;
  const snap = { name: p.name, until: seasonLabel(), pts: p.cpts || 0, reb: p.creb || 0, ast: p.cast || 0, gp: p.cgp || 0,
    titles: p.career.titles, mvp: p.career.mvp, allstar: p.career.allstar, client: isClient(p) };
  const keys = ['pts', 'reb', 'ast', 'gp', 'titles', 'mvp', 'allstar'];
  const worthy = keys.some(k => { const b = careerBoard(k, 25); return snap[k] > 0 && (b.length < 25 || snap[k] > b[b.length - 1].v); });
  if (!worthy) return;
  S.records.retired.push(snap);
  if (S.records.retired.length > 90) {
    const keep = new Set();
    for (const k of keys) [...S.records.retired].sort((a, b) => (b[k] || 0) - (a[k] || 0)).slice(0, 25).forEach(r => keep.add(r));
    S.records.retired = S.records.retired.filter(r => keep.has(r));
  }
}

/* ================================================================== */
/* Avanzamento                                                         */
/* ================================================================== */
// un attimo di caricamento tra una settimana e l'altra: il pallone gira al posto di "Avanza settimana"
// (solo quando non si apre la schermata dei risultati delle partite)
function weekLoader() {
  if (UI.autoPo || typeof document === 'undefined') return false;
  const b = document.getElementById('t-adv'); if (!b) return false;
  const lbl = S.phase === 'reg' ? 'Settimana ' + S.week : phaseShort();
  b.classList.add('wk-loading'); b.disabled = true;
  b.innerHTML = `<span class="wk-ball"></span><span>${lbl}</span>`;
  return true;
}
function advance() {
  if (UI.wkNext) UI.wkNext(); // se il pallone gira ancora, la settimana di prima si chiude subito
  if (S.over) return;
  if (S.inbox.length) {
    UI.focusEvents(true);
    toast(`Hai ${S.inbox.length === 1 ? 'un imprevisto' : S.inbox.length + ' imprevisti'} da risolvere prima di andare avanti.`, 'warn', 'Prima decidi!');
    return;
  }
  S.evDone = [];
  // i playoff si giocano nella loro schermata; si va avanti solo a campione deciso
  // (finché la lega americana è chiusa si giocano da soli, senza schermata)
  if (S.phase === 'po' && lgOpen() && !UI.autoPo && !(S.po && S.po.season === seasonLabel() && S.po.champ != null)) return UI.openPlayoffs();
  trackPlay();
  S.turn++;
  UI.advancing = true; UI.goalQueue = [];
  expireOffers();
  let played = false, draftNight = false, cupNight = false, awardsNight = false, starNight = false;
  spend(weeklyCost());
  payLoanWeek();
  S.rep = r1(S.rep * (0.9975 + sl('hq') * 0.0004)); // la fama va mantenuta (una bella sede aiuta)
  for (const p of clients()) for (const sp of p.sponsors) earn(sp.value * 1e6 * SPONSOR_CUT / TURNS_PER_YEAR);
  for (const p of clients()) earn(weeklyComm(p));

  if (S.phase === 'fa') {
    for (const p of Object.values(S.players)) if (p.injury) p.injury--; // si guarisce anche d'estate
    aiFreeAgency(0.35);
    aiTradeWeek();
    if (S.week >= FA_WEEKS) {
      const expired = S.offers.filter(o => !o.ext).length;
      S.offers = S.offers.filter(o => o.ext);
      fillRosters();
      cupInit();
      if (expired) addNews(`⌛ Il mercato estivo è chiuso: ${expired} offert${expired > 1 ? 'e scadute' : 'a scaduta'}.`, 'warn');
      for (const p of clients()) if (p.team == null && !p.school) addNews(`⚠️ ${esc(p.name)} è ancora senza squadra.`, 'warn');
      S.phase = 'reg'; S.week = 1;
      addNews(`🏀 Inizia la stagione regolare ${seasonLabel()}!`, 'gold');
    } else { S.week++; makeOffersForClientFAs(); }
  } else if (S.phase === 'reg') {
    powerSnapshot();
    simWeekGames(); played = true;
    xmasNight();
    for (const p of Object.values(S.players)) {
      if (p.injury) p.injury--;
      else if (p.injDebt) { p.injDebt--; p.ovr = Math.min(99, p.ovr + 1); p.pot = Math.max(p.pot, p.ovr); if (!p.injDebt && isClient(p)) addNews(`💪 <b>${esc(p.name)}</b> è di nuovo al top della forma: valutazione ${p.ovr}.`, 'good'); } // torna in forma un punto a settimana
      p.hype = Math.max(0, p.hype * 0.98 + (p.team != null && p.gp ? (avg(p, 'pts') - 12) * 0.05 : 0));
    }
    hurtWeek();
    moraleDrift();
    aiFreeAgency(0.04);
    if (S.week === AS_WEEK) { allStar(); starNight = true; }
    if (S.week === 14) extensionOffers();
    if (S.week === 10 && S.first && !S.first.boom) firstBoom();
    rivalAssaultWeek();
    tradeWeek();
    aiTradeWeek();
    if (S.week === TRADE_DEADLINE) addNews('⏰ Chiude il mercato degli scambi: fino all\'estate le rose restano queste.');
    if (tradeOpen() && chance(0.25)) randomLeagueNews();
    if (S.week >= REG_WEEKS) { tradeWeek(true); recSeason(); checkPromises(); cupNight = euSeasonEnd(); S.phase = 'po'; S.week = 1; poInit(); addNews(lgOpen() ? '🏆 Stagione regolare finita: si va ai playoff! Le prime sei di ogni conference sono dentro, dalla settima alla decima passano dal play-in.' : '🏆 Stagione finita: i campionati europei hanno i loro campioni.', 'gold'); }
    else {
      S.week++;
      // guardano la settimana che comincia: se il mercato ha appena chiuso, niente offerte e niente richieste
      tradeRequests();
      for (const p of clients()) if (p.team == null && !p.school && !S.offers.some(o => o.pid === p.id) && chance(0.3)) {
        if (makeOffersFor(p, 1)) addNews(`📨 Offerta a stagione in corso per ${esc(p.name)}.`);
      }
    }
  } else if (S.phase === 'po') {
    if (!S.po || S.po.season !== seasonLabel() || S.po.champ == null) poSimAll();
    poFinish(); awardsNight = true;
    S.phase = 'draft'; S.week = 1;
  } else if (S.phase === 'draft') {
    bondedJoin();
    runDraft(); draftNight = true;
    offseason();
    S.phase = 'fa'; S.week = 1;
    makeOffersForClientFAs();
  }

  fixNums();
  chalUpdate('income', Math.round(S.seasonIncome / 1000), 'set');
  if (S.phase === 'fa' || S.phase === 'reg') informerWeek();
  presWeek();
  prospectWeek();
  rivalDeadlines();
  sponsorWeek();
  rivalCourtWeek();
  if (!S.over && S.phase === 'reg' && S.week === AS_WEEK) asCall(); // convocati e inviti: si gioca alla fine di questa settimana
  if (!S.over && !xmasWeek()) genWeeklyEvents();

  // bancarotta
  if (S.cash < 0) {
    S.debtWeeks++;
    if (S.debtWeeks >= 4) { S.over = true; addNews('☠️ Licenza revocata per insolvenza. Fine della carriera.', 'bad'); }
    else addNews(`⚠️ Conto in rosso! Hai ${4 - S.debtWeeks} settiman${4 - S.debtWeeks > 1 ? 'e' : 'a'} per rientrare${S.loan ? '' : ', oppure chiedi un prestito alla banca'}.`, 'bad');
  } else S.debtWeeks = 0;

  checkGoals();
  checkLeagueDoor();
  euStarCall();
  checkUnlocks();
  save(); UI.render();
  if (S.over) { UI.advancing = false; return UI.gameOver(); }
  const after = () => {
    UI.advancing = false;
    const goals = UI.goalQueue || []; UI.goalQueue = [];
    const busy = S.inbox.length || UI.pendingToast;
    // gli obiettivi arrivano subito dopo l'avviso degli imprevisti, uno alla volta
    if (goals.length) setTimeout(() => goals.length === 1 ? toast(...goals[0])
      : toast(goals.slice(0, 3).map(a => a[0]).join(' · ') + (goals.length > 3 ? ` e altri ${goals.length - 3}` : ''), 'goal', `${goals.length} traguardi!`), busy ? 3600 : 0);
    const down = UI.devDown; UI.devDown = null;
    if (down) setTimeout(() => toast(...down), (busy ? 3600 : 0) + (goals.length ? 3800 : 0));
    if (S.inbox.length) {
      UI.focusEvents(false);
      const rare = S.inbox.find(e => e.rare);
      if (rare) toast(rare.title, 'goal', 'Colpo di scena!');
      else toast(S.inbox.length === 1 ? S.inbox[0].title : `${S.inbox.length} imprevisti questa settimana: scegli cosa fare.`, 'event', 'Imprevisto!');
    } else if (UI.pendingToast) toast(...UI.pendingToast);
    UI.pendingToast = null;
  };
  const next = starNight && !UI.autoPo ? () => UI.showAllStar(after) : cupNight ? () => S.watchCup === false ? UI.showCup(after) : UI.openCup(after) : after;
  // la serata del Draft si vede con la lega americana aperta, o quando c'è in gioco un tuo cliente (richiesta dell'utente del 21/12/2026)
  if (awardsNight && !UI.autoPo) UI.showAwards(after);
  else if (draftNight && S.lastDraft && (lgOpen() || S.lastDraft.picks.some(x => x.mine) || (S.lastDraft.undrafted || []).length)) UI.showDraft(after);
  else if (played && S.showGames !== false) UI.showWeek(next); else if (weekLoader()) { UI.wkNext = () => { UI.wkNext = null; clearTimeout(UI.wkT); UI.render(); next(); }; UI.wkT = setTimeout(UI.wkNext, 700); } else next();
}

// In cima tira vento: chi guida la classifica delle agenzie si vede puntare i campioni con il contratto in scadenza
const POACH_SAFE = 75, POACH_GAP = 10; // chi ha un ottimo rapporto non si fa tentare; settimane di pace tra un tentativo dei rivali e l'altro
const poachOk = () => S.turn - (S.poachT ?? -99) >= POACH_GAP;
function rivalAssaultWeek() {
  if (S.phase !== 'reg' || S.week < 3 || S.week > 19 || !unl('assalti')) return;
  const rank = UI.agencyRanking().findIndex(r => r.mine) + 1;
  const heat = rank === 1 ? 1 : rank === 2 ? 0.6 : S.rep >= 80 ? 0.5 : 0;
  const e = heat && EVENTS.find(x => x.id === 'assalto');
  // uno solo a stagione in tutta l'agenzia, quanti che siano i campioni in scadenza: prima il tiro era per ogni cliente
  // e chi ne aveva tanti ne riceveva anche 8 l'anno (segnalato da un giocatore il 23/12/2026)
  if (!e || S.assaultS === S.season || !poachOk() || !chance(0.07 * heat)) return;
  const p = pick(clients().filter(p => p.ovr >= 80 && p.team != null && p.years === 1 && p.morale < POACH_SAFE && commOk(e, p)
    && S.season - (p.assault ?? -99) >= 3 && !S.inbox.some(x => x.pid === p.id)));
  if (!p) return;
  p.assault = S.assaultS = S.season; createEvent(e, p);
}
// prima stagione: il giovane con cui si comincia ha la sua esplosione a metà campionato
function firstBoom() {
  S.first.boom = true;
  const p = P(S.first.kid);
  if (!p || p.retired || !isClient(p)) return;
  const d = Math.min(4, p.pot - 2 - p.ovr);
  if (d < 2) return;
  p.ovr += d; if (p.school) p.draftBoost = (p.draftBoost || 0) + 2;
  p.dev = { season: S.season, d }; p.hype = Math.min(100, (p.hype || 0) + 10);
  addNews(`🚀 <b>${esc(p.name)}</b> è esploso: ${p.school ? `${isEuYouth(p) ? 'nelle giovanili' : 'al college'} segna più di tutti e` : 'in allenamento è un altro giocatore e'} la sua valutazione sale a <b>${p.ovr}</b> (+${d}).${p.school ? ' Le squadre cominciano a parlare di lui per il Draft.' : ''}`, 'gold');
  UI.goalQueue.push([`${p.name} +${d}: ora vale ${p.ovr}${p.school ? ' e sale nelle previsioni del Draft' : ''}`, 'goal', `${p.name} è cresciuto!`]);
}
/* ---------- Natale: tre partite di cartello, lo sponsor delle feste e gli imprevisti della settimana ----------
   S.xmas = { season, games: [{ h, a, sh, sa }], deal: { pid, brand, him } }: si crea quando comincia la settimana di Natale.
   Le partite ci sono solo se la lega americana conta qualcosa per te; gli imprevisti arrivano anche a chi gioca in Europa. */
const XMAS_WEEK = 10; // la stagione parte a fine ottobre: la decima settimana è quella di Natale
const XMAS_BONUS = 0.5; // premio dello sponsor per una gran partita, sul compenso già preso
const XMAS_AD = ['natale_scarpe', 'natale_spot', 'natale_canzone'], XMAS_EV = ['natale_babbo', 'natale_aereo', 'natale_regalo', 'natale_maglione'];
const isXmas = () => !!S && S.phase === 'reg' && S.week === XMAS_WEEK;
const xmasOn = () => !!S.xmas && S.xmas.season === S.season && S.xmas.games.length > 0;
const xmasTeam = tid => xmasOn() && S.xmas.games.some(g => g.h === tid || g.a === tid);
const xmasFee = him => [him, Math.round(him * SPONSOR_CUT / 100) * 100];
// quanto una squadra fa gola alla TV: le due facce più famose, la forza e un po' di capricci dei dirigenti
function xmasDraw(t) {
  const s = rosterOf(t.id).filter(p => !p.injury).map(p => p.ovr + p.hype * 0.08).sort((a, b) => b - a);
  return (s[0] || 0) + (s[1] || 0) * 0.6 + teamStrength(t.id) * 0.8 + gauss() * 4;
}
function xmasGames() {
  const draw = new Map(LT().map(t => [t.id, xmasDraw(t)]));
  const six = shuffle(LT().sort((a, b) => draw.get(b.id) - draw.get(a.id)).slice(0, 6)).map(t => t.id);
  const games = [0, 2, 4].map(i => ({ h: six[i], a: six[i + 1] }));
  // il primo avversario della settimana diventa quello di Natale, le altre squadre si riaccoppiano tra loro
  const m = S.nextRound || nextRounds();
  Object.assign(m, pairRound(LT().filter(t => !six.includes(t.id))));
  for (const g of games) { m[g.h] = { opp: g.a, home: true, xmas: true }; m[g.a] = { opp: g.h, home: false, xmas: true }; }
  S.nextRound = m;
  return games;
}
// Comincia la settimana di Natale: calendario, sponsor per il più famoso dei tuoi in campo, imprevisto delle feste.
// Vero se è arrivato qualcosa da decidere: in quel caso niente altri imprevisti.
function xmasWeek() {
  if (!isXmas() || (S.xmas && S.xmas.season === S.season)) return false;
  const lg = lgOpen() || clients().some(p => p.team != null && !isEuT(teamOf(p)));
  S.xmas = { season: S.season, games: lg ? xmasGames() : [], deal: null };
  const n0 = S.inbox.length, idle = p => !p.retired && !S.inbox.some(x => x.pid === p.id);
  const fresh = ids => { const l = EVENTS.filter(e => ids.includes(e.id)), f = l.filter(e => !S.recentEv.includes(e.id)); return f.length ? f : l; };
  const mine = clients().filter(p => p.team != null && xmasTeam(p.team));
  if (lg) addNews(`🎄 Ecco le partite di Natale: ${S.xmas.games.map(g => `${esc(S.teams[g.h].name)}-${esc(S.teams[g.a].name)}`).join(', ')}.${mine.length ? ` In campo ci va anche chi conosci: ${mine.map(p => `<b>${esc(p.name)}</b>`).join(', ')}.` : ''}`, mine.length ? 'gold' : '');
  const face = mine.filter(p => idle(p) && !p.injury && p.ovr >= 66 && (depthChart(p.team).get(p.id) || { min: 0 }).min >= 15)
    .sort((a, b) => b.ovr + b.hype / 5 - a.ovr - a.hype / 5)[0];
  if (face) {
    createEvent(pick(fresh(XMAS_AD)), face);
    S.inbox[S.inbox.length - 1].data.fee = Math.max(20000, Math.round(sponsorValue(face) * 1e6 * 0.12 / 5000) * 5000);
  }
  if (chance(face ? 0.3 : 0.8)) {
    for (const p of shuffle(clients().filter(idle))) {
      // chi gioca il 25 non può essere a casa per il cenone
      const l = fresh(XMAS_EV).filter(e => condOk(e, p) && !(e.id === 'natale_aereo' && xmasTeam(p.team)));
      if (l.length) { createEvent(pick(l), p); break; }
    }
  }
  return S.inbox.length > n0;
}
const XMAS_GREAT = ['{P} ha rovinato il cenone agli avversari: {L}. I bambini hanno chiesto la sua maglia, i genitori il prezzo.',
  'Il regalo più bello lo ha portato {P}: {L}, in diretta mondiale. Gli zii si sono svegliati dal divano per guardarlo.',
  '{L} il giorno di Natale: {P} ha giocato come uno che a pranzo si è tenuto leggero.'];
const XMAS_FLOP = ['{L}. Il titolo del giornale: «{P}, il pacco di Natale».',
  '{L}. «{P} in campo come dopo il terzo bis di lasagne», scrivono i giornali.',
  '{L}. Un giornale ha dato il voto a tutti: a {P} ha dato carbone.'];
// Com'è andata la partita di Natale: conta rispetto a quello che fa di solito, così una riserva non viene presa in giro perché gioca poco
function xmasNight() {
  if (!isXmas() || !xmasOn() || S.xmas.games.some(g => g.sh == null)) return;
  addNews(`🎄 Partite di Natale: ${S.xmas.games.map(g => `${esc(S.teams[g.h].name)}-${esc(S.teams[g.a].name)} ${g.sh}-${g.sa}`).join(', ')}.`);
  const deal = S.xmas.deal, sc = (a, b, c) => a + b * 0.5 + c * 0.7;
  let rep = false;
  const rows = clients().filter(p => p.week && p.week.some(g => g.xmas)).map(p => {
    const g = p.week.find(x => x.xmas), usual = sc(avg(p, 'pts'), avg(p, 'reb'), avg(p, 'ast')) || 1, k = sc(g.pts, g.reb, g.ast) / usual;
    return { p, g, k, how: g.min < 15 ? 0 : k >= 1.15 ? 1 : k <= 0.75 ? -1 : 0, deal: deal && deal.pid === p.id ? deal : null };
  }).sort((a, b) => !!b.deal - !!a.deal || b.p.ovr - a.p.ovr);
  let cards = 0;
  for (const r of rows) {
    const { p, g, how } = r, line = `${g.pts} punti, ${g.reb} rimbalzi e ${g.ast} assist`;
    const f = how > 0 ? { hype: 8, mor: 4, ...(rep ? {} : { rep: 0.6 }) } : how < 0 ? { hype: -4 } : { hype: 3 };
    if (how > 0) rep = true;
    applyFx(f, { data: {} }, p);
    const fx = [fxText(f)];
    if (r.deal && how > 0) { const [him, me] = xmasFee(Math.round(r.deal.him * XMAS_BONUS / 1000) * 1000); earn(me); fx.push(`premio di ${r.deal.brand}: ${fmt$(him)} a lui, ${fmt$(me)} a te`); }
    const story = (how ? pick(how > 0 ? XMAS_GREAT : XMAS_FLOP) : `{P} ha fatto il suo: {L}. Poi di corsa a casa, che il panettone non aspetta.`)
      .replace('{P}', p.name).replace('{L}', line).replace(/^./, c => c.toUpperCase());
    addNews(`🎄 ${esc(story)}`, how > 0 ? 'good' : how < 0 ? 'warn' : '');
    if ((r.deal || how) && cards++ < 2) (S.evDone = S.evDone || []).push({ id: S.nextEv++, ico: '🎄', title: `Il Natale di ${p.name}`, pid: p.id, label: '', story, good: how > 0 ? true : how < 0 ? false : null, fx: fx.join(' · '), risk: '', after: null });
  }
  const d = deal && !rows.some(r => r.deal) && P(deal.pid);
  if (d && isClient(d)) addNews(`🎄 ${esc(d.name)} alla fine il giorno di Natale non è sceso in campo: niente premio extra da ${esc(deal.brand)}, ma il compenso resta suo.`);
}
function extensionOffers() {
  for (const p of clients()) {
    if (p.team != null && p.years === 1 && presOn(p.team)) { addNews(`🖊️ Il contratto di <b>${esc(p.name)}</b> con i tuoi ${esc(teamName(teamOf(p)))} scade in estate: il rinnovo lo decidi tu, da presidente.`, 'info'); continue; }
    if (p.team == null || p.years !== 1 || p.ovr < 62) continue;
    if (chance(0.75) && makeOffersFor(p, 1, p.team))
      addNews(`🖊️ I ${esc(teamName(teamOf(p)))} propongono il rinnovo a ${esc(p.name)}. Trattativa aperta.`);
  }
}
function randomLeagueNews() {
  const p = pick(Object.values(S.players).filter(x => x.team != null && !isClient(x) && x.ovr >= 75 && !isEuT(teamOf(x)) && !presOn(x.team) && !pendingOffers(x.team)));
  if (!p) return;
  const to = tradePlayer(p, false);
  addNews(`🔁 Mercato: ${esc(p.name)} (${p.ovr}) passa ai ${esc(teamName(to))}.`);
}

/* ================================================================== */
/* Conference, power ranking e playoff                                 */
/* ================================================================== */
const EAST = new Set(['ATL', 'BOS', 'BKN', 'CHA', 'CHI', 'CLE', 'DET', 'IND', 'MIA', 'MIL', 'NYK', 'ORL', 'PHI', 'TOR', 'WAS']);
const confOf = t => EAST.has(t.abbr) ? 'E' : 'W';
const CONF_NAME = { E: 'Est', W: 'Ovest' };
const confStandings = c => standings().filter(t => confOf(t) === c);
const confRank = tid => confStandings(confOf(S.teams[tid])).findIndex(x => x.id === tid) + 1;
// partite di distanza dalla prima della conference
const gamesBehind = (t, lead) => ((lead.w - t.w) + (t.l - lead.l)) / 2;
const last10 = t => { const l = (t.last || []).slice(-10); return l.length ? `${l.filter(x => x).length}-${l.filter(x => !x).length}` : '-'; };
function streakTxt(t) {
  const l = t.last || []; if (!l.length) return '-';
  const v = l[l.length - 1]; let n = 0;
  for (let i = l.length - 1; i >= 0 && l[i] === v; i--) n++;
  return (v ? 'V' : 'P') + n;
}
// power ranking: a inizio stagione conta la rosa, poi sempre di più i risultati e la forma recente
function powerScore(t) {
  const g = t.w + t.l, k = Math.min(1, g / 30);
  const l = (t.last || []).slice(-10), form = l.length ? l.filter(x => x).length / l.length : 0.5;
  return (teamStrength(t.id) - 70) * 2.2 * (1 - k * 0.55) + winPct(t) * 45 * k + form * 12 * k;
}
const powerRanking = () => LT().sort((a, b) => powerScore(b) - powerScore(a));
function powerSnapshot() { S.powerPrev = {}; powerRanking().forEach((t, i) => S.powerPrev[t.id] = i + 1); }

const PO_ROUNDS = ['Play-in', 'Play-in, ultimo posto', 'Primo turno', 'Semifinali di conference', 'Finali di conference', 'Finali'];
const REAL_PO_RECORDS = {
  pts: { v: 63, name: 'Mitch Jumbo', team: 'CHI', season: '1985-86' },
  reb: { v: 41, name: 'Walt Ciambella', team: 'PHI', season: '1966-67' },
  ast: { v: 24, name: 'Merlin Jolly', team: 'LAL', season: '1983-84' },
};
function poRecInit() {
  recInit();
  if (!S.records.po) S.records.po = { game: clone(REAL_PO_RECORDS), era: {} };
  return S.records.po;
}
function mkSeries(po, conf, round, slot, a, b) {
  const s = { id: po.series.length, conf, round, slot, a, b, bo: round < 2 ? 1 : 7, wa: 0, wb: 0, g: [], w: null };
  po.series.push(s); return s;
}
function poInit() {
  const po = { season: seasonLabel(), round: 0, day: 1, series: [], seeds: {}, seed0: {}, stats: {}, champ: null, fmvp: null };
  for (const c of ['E', 'W']) {
    const st = confStandings(c);
    st.slice(0, 10).forEach((t, i) => po.seeds[t.id] = po.seed0[t.id] = i + 1);
    mkSeries(po, c, 0, 0, st[6].id, st[7].id);
    mkSeries(po, c, 0, 1, st[8].id, st[9].id);
  }
  S.po = po;
  poRecInit();
  return po;
}
const poOn = () => S.po && S.po.season === seasonLabel() && S.phase === 'po';
const poRound = (r = S.po.round) => S.po.series.filter(s => s.round === r);
const poActive = () => poRound().filter(s => s.w == null);
const poLoser = s => s.w == null ? null : s.w === s.a ? s.b : s.a;
const poWins = (s, tid) => tid === s.a ? s.wa : s.wb;
const poHome = s => s.bo === 1 || [0, 1, 4, 6].includes(s.g.length) ? s.a : s.b;
const isGame7 = s => s.bo === 7 && s.wa === 3 && s.wb === 3;
const myTeamIds = () => new Set(clients().filter(p => p.team != null).map(p => p.team));
// la serie da guardare oggi: prima quelle con i tuoi clienti, poi la più equilibrata
function poFeatured() {
  const my = myTeamIds();
  return [...poActive()].sort((x, y) => ((my.has(y.a) || my.has(y.b)) - (my.has(x.a) || my.has(x.b))) || (Math.min(y.wa, y.wb) - Math.min(x.wa, x.wb)))[0];
}

// tabellino di una squadra: i punti della squadra divisi tra chi gioca
function teamBox(tid, score, ot, len = 48) {
  const dc = depthChart(tid);
  const lines = rosterOf(tid).filter(p => !p.injury && dc.get(p.id) && dc.get(p.id).min).sort(rotCmp).map(p => {
    const e = dc.get(p.id), st = e.slot === 'start';
    // ai playoff i titolari giocano di più e la panchina si accorcia
    let min = e.min * len / 48 * (st ? 1.12 : e.slot === 'bench' ? 0.95 : 0.5) * (1 + gauss() * 0.08) + (st ? ot * randi(3, 5) : ot);
    min = clamp(Math.round(min), 0, len + ot * 5);
    const q = Math.max(1, p.ovr - 40), f = min * 48 / len / 36;
    let form = Math.max(0.25, 1 + gauss() * 0.24); // anche nella serata peggiore i punti non vanno sotto zero
    if (st && chance(0.035)) form *= rand(1.35, 1.8); // serata storica
    const rebK = { PG: .07, SG: .09, SF: .13, PF: .2, C: .24 }[p.pos], astK = { PG: .2, SG: .11, SF: .09, PF: .06, C: .05 }[p.pos];
    return { pid: p.id, min, w: q * f * form, pts: 0,
      reb: Math.max(0, Math.round(q * rebK * f * (1 + gauss() * .28))), ast: Math.max(0, Math.round(q * astK * f * (1 + gauss() * .28))) };
  }).filter(l => l.min > 0);
  const W = lines.reduce((s, l) => s + l.w, 0) || 1;
  let left = score;
  for (const l of lines) { l.pts = Math.floor(score * l.w / W); left -= l.pts; }
  while (left > 0 && lines.length) {
    let r = Math.random() * W, l = lines[0];
    for (const x of lines) { r -= x.w; if (r <= 0) { l = x; break; } }
    l.pts++; left--;
  }
  for (const l of lines) delete l.w;
  return lines;
}
// una partita dei playoff, completa di tabellino
function simMatch(h, a) {
  const sh = teamStrength(h), sa = teamStrength(a);
  const hw = chance(winProb(sh + 1.2, sa));
  const close = chance(0.35);
  let diff = close ? randi(1, 6) : randi(4, 22);
  const ot = close && chance(0.18) ? (chance(0.12) ? 2 : 1) : 0;
  if (ot) diff = randi(1, 8);
  const base = randi(94, 112) + ot * randi(8, 13);
  const hs = hw ? base + diff : base, as = hw ? base : base + diff;
  return { h, a, hs, as, ot, box: { h: teamBox(h, hs, ot), a: teamBox(a, as, ot) } };
}
// una partita della Final Four europea: campo neutro, quarti da 10 minuti, punteggi europei
function euMatch(h, a) {
  const hw = chance(winProb(teamStrength(h), teamStrength(a))), close = chance(0.35);
  let diff = close ? randi(1, 6) : randi(4, 18);
  const ot = close && chance(0.15) ? 1 : 0;
  if (ot) diff = randi(1, 7);
  const base = randi(70, 84) + ot * randi(6, 10);
  const hs = hw ? base + diff : base, as = hw ? base : base + diff;
  const G = { h, a, hs, as, ot, per: 600, box: { h: teamBox(h, hs, ot, 40), a: teamBox(a, as, ot, 40) } };
  for (const sd of ['h', 'a']) for (const l of G.box[sd]) l.grade = gameGrade(l.pts, l.reb, l.ast, sd === 'h' ? hs > as : as > hs);
  return G;
}
// record nei playoff: di sempre, dal 2026, e il massimo in carriera per i tuoi clienti
function poRecGame(p, team, l) {
  const R = poRecInit(), notes = [];
  p.hi = p.hi || {};
  for (const k of ['pts', 'reb', 'ast']) {
    const v = l[k], lab = REC_LABEL[k].toLowerCase();
    const rec = { v, name: p.name, pid: p.id, team: team.abbr, season: seasonLabel() };
    if (v > R.game[k].v) {
      const old = R.game[k];
      R.game[k] = rec; R.era[k] = clone(rec);
      notes.push({ gold: true, pid: p.id, t: `${p.name}: ${v} ${lab}, record di sempre nei playoff! Il vecchio primato era di ${old.name} (${old.v}).` });
      addNews(`📜 <b>RECORD DEI PLAYOFF!</b> ${esc(p.name)}: ${v} ${lab} in una partita. Battuto ${esc(old.name)} (${old.v}).`, 'gold');
    } else if (!R.era[k] || v > R.era[k].v) {
      const had = !!R.era[k];
      R.era[k] = rec;
      if (had && v >= (k === 'pts' ? 45 : k === 'reb' ? 20 : 16)) {
        notes.push({ pid: p.id, t: `${p.name}: ${v} ${lab}, la migliore partita di playoff dal 2026.` });
        addNews(`📜 Playoff: ${esc(p.name)} fa ${v} ${lab}, il massimo dal 2026.`, isClient(p) ? 'gold' : '');
      }
    }
    if (v > (p.hi[k] || 0)) {
      if (isClient(p) && v >= (k === 'pts' ? 20 : 10)) notes.push({ mine: true, pid: p.id, t: `${p.name}: ${v} ${lab}, il suo massimo in carriera.` });
      p.hi[k] = v;
    }
  }
  return notes;
}
// gioca la prossima gara di una serie e aggiorna statistiche, record e umore
function poPlay(s) {
  const po = S.po, n = s.g.length + 1, g7 = isGame7(s);
  const h = poHome(s), a = h === s.a ? s.b : s.a;
  const G = simMatch(h, a);
  const hw = G.hs > G.as;
  if ((hw ? h : a) === s.a) s.wa++; else s.wb++;
  const need = s.bo === 1 ? 1 : 4;
  if (s.wa === need) s.w = s.a; else if (s.wb === need) s.w = s.b;
  G.n = n; G.g7 = g7; G.sid = s.id; G.notes = [];
  s.g.push({ h, hs: G.hs, as: G.as, ot: G.ot });
  for (const side of ['h', 'a']) {
    const tid = G[side], win = side === 'h' ? hw : !hw, team = S.teams[tid];
    for (const l of G.box[side]) {
      const p = S.players[l.pid];
      const st = po.stats[p.id] = po.stats[p.id] || { gp: 0, min: 0, pts: 0, reb: 0, ast: 0, tid };
      st.gp++; st.min += l.min; st.pts += l.pts; st.reb += l.reb; st.ast += l.ast; st.tid = tid;
      if (s.round === 5) { const f = st.f = st.f || { gp: 0, pts: 0, reb: 0, ast: 0 }; f.gp++; f.pts += l.pts; f.reb += l.reb; f.ast += l.ast; }
      G.notes.push(...poRecGame(p, team, l));
      l.grade = gameGrade(l.pts, l.reb, l.ast, win);
      if (isClient(p)) {
        const gs = l.pts + l.reb * .5 + l.ast * .7;
        p.hype = clamp(p.hype + clamp((gs - 15) * 0.09, -1.5, 3) * (g7 ? 2 : 1), 0, 100);
        p.last = { opp: side === 'h' ? a : h, home: side === 'h', win, us: side === 'h' ? G.hs : G.as, them: side === 'h' ? G.as : G.hs, min: l.min, pts: l.pts, reb: l.reb, ast: l.ast, grade: l.grade, po: true };
      }
    }
  }
  if (s.w != null) poSeriesEnd(s, G);
  G.st = UI.poStatus(s);
  return G;
}
function poSeriesEnd(s, G) {
  const w = S.teams[s.w], l = S.teams[poLoser(s)];
  const score = s.bo === 1 ? `${Math.max(G.hs, G.as)}-${Math.min(G.hs, G.as)}` : `${Math.max(s.wa, s.wb)}-${Math.min(s.wa, s.wb)}`;
  G.result = s.bo === 1 ? `${teamName(w)} battono ${teamName(l)} ${score}` : `${teamName(w)} vincono la serie ${score}${s.g.length === 7 ? ' a gara 7' : ''}`;
  if (s.round >= 2 && clients().some(p => p.team === s.w)) changeRep(0.25); // una volta per serie, non per ogni cliente
  for (const p of clients()) {
    if (p.team === s.w) p.morale = clamp(p.morale + 3, 0, 100);
    if (p.team === poLoser(s) && s.round >= 2) addNews(`🏀 Finisce la stagione di <b>${esc(p.name)}</b>: i ${esc(teamName(l))} escono ${s.round === 5 ? 'in finale' : 'al ' + PO_ROUNDS[s.round].toLowerCase()} (${score}).`);
  }
  if (s.round >= 3 || s.g.length === 7) addNews(`🏆 ${PO_ROUNDS[s.round]}: i ${esc(G.result)}.`, s.round === 5 ? 'gold' : '');
}
// turno finito: si preparano le serie successive
function poNextRound() {
  const po = S.po, r = po.round;
  if (r === 5) return poChampion();
  if (r === 0) for (const c of ['E', 'W']) {
    const [x, y] = poRound(0).filter(s => s.conf === c).sort((p, q) => p.slot - q.slot);
    const lx = poLoser(x);
    po.seeds[x.w] = 7; po.seeds[lx] = 8; po.seeds[poLoser(y)] = 0;
    mkSeries(po, c, 1, 0, lx, y.w);
  }
  else if (r === 1) {
    for (const s of poRound(1)) { po.seeds[s.w] = 8; po.seeds[poLoser(s)] = 0; }
    for (const c of ['E', 'W']) {
      const by = {}; for (const [id, sd] of Object.entries(po.seeds)) if (sd >= 1 && sd <= 8 && confOf(S.teams[id]) === c) by[sd] = +id;
      [[1, 8], [4, 5], [3, 6], [2, 7]].forEach(([x, y], i) => mkSeries(po, c, 2, i, by[x], by[y]));
    }
    const ids = new Set(po.series.filter(s => s.round === 2).flatMap(s => [s.a, s.b]));
    chalUpdate('playoff', clients().filter(p => ids.has(p.team)).length, 'set');
  } else if (r < 4) for (const c of ['E', 'W']) {
    const prev = poRound(r).filter(s => s.conf === c).sort((x, y) => x.slot - y.slot);
    for (let i = 0; i < prev.length; i += 2) {
      const x = prev[i].w, y = prev[i + 1].w, [a, b] = po.seeds[x] <= po.seeds[y] ? [x, y] : [y, x];
      mkSeries(po, c, r + 1, i / 2, a, b);
    }
  } else {
    const [e, w] = ['E', 'W'].map(c => poRound(4).find(s => s.conf === c).w);
    const [a, b] = winPct(S.teams[e]) >= winPct(S.teams[w]) ? [e, w] : [w, e];
    mkSeries(po, 'F', 5, 0, a, b);
  }
  po.round++;
  if (r >= 1) poHurt();
}
function poChampion() {
  const po = S.po, fin = poRound(5)[0];
  po.champ = fin.w;
  S.lastChampion = fin.w;
  const fs = f => (f.pts + f.reb * .5 + f.ast * .7) / f.gp;
  const cands = Object.entries(po.stats).filter(([, st]) => st.tid === fin.w && st.f).sort((x, y) => fs(y[1].f) - fs(x[1].f));
  if (cands[0]) {
    const p = S.players[cands[0][0]], f = cands[0][1].f;
    po.fmvp = { pid: p.id, line: `${r1(f.pts / f.gp)} pt · ${r1(f.reb / f.gp)} rb · ${r1(f.ast / f.gp)} as` };
    p.career.fmvp = (p.career.fmvp || 0) + 1; p.hype = clamp(p.hype + 20, 0, 100);
    addNews(`🥇 MVP delle Finali: <b>${esc(p.name)}</b> (${esc(teamName(teamOf(p)))}).`, 'gold');
    if (isClient(p)) changeRep(4);
  }
}
// simula senza guardare: la giornata, il turno o tutto fino al titolo
function poDay(skip = null) {
  for (const s of poActive()) if (s.id !== skip) poPlay(s);
  S.po.day++;
  if (!poActive().length) poNextRound();
}
function poSimRound() { const r = S.po.round; while (S.po.champ == null && S.po.round === r) poDay(); }
function poSimAll() { if (!S.po || S.po.season !== seasonLabel()) poInit(); while (S.po.champ == null) poDay(); }

/* ---------- Premi di fine anno ----------
   Nella lega e in Europa: MVP, miglior difensore, primo e secondo quintetto dell'anno, primo e secondo quintetto difensivo
   (un giocatore per ruolo). Chi vince prende dal club un premio in percentuale sullo stipendio; all'agente ne va un decimo.
   Lo stesso premio in soldi c'è per il titolo della lega e per la Coppa d'Europa. */
const AWARDS = {
  mvp: { t: 'MVP', w: 'è l\'MVP della stagione', pct: 0.10, rep: 5, hype: 30, rel: 10 },
  def: { t: 'Miglior difensore', w: 'è il miglior difensore dell\'anno', pct: 0.06, rep: 3, hype: 15, rel: 8 },
  q1: { t: '1º quintetto', w: 'è nel primo quintetto dell\'anno', pct: 0.05, rep: 1.5, hype: 10, rel: 6 },
  q2: { t: '2º quintetto', w: 'è nel secondo quintetto dell\'anno', pct: 0.03, rep: 0.8, hype: 6, rel: 4 },
  d1: { t: '1º difensivo', w: 'è nel primo quintetto difensivo', pct: 0.03, rep: 1, hype: 6, rel: 4 },
  d2: { t: '2º difensivo', w: 'è nel secondo quintetto difensivo', pct: 0.02, rep: 0.5, hype: 4, rel: 3 },
  // reputazione, popolarità e rapporto di questi due si danno già dove si assegna il trofeo
  title: { t: 'Campione della lega', w: 'è campione della lega', pct: 0.06 },
  cup: { t: EU_CUP, w: `vince la ${EU_CUP}`, pct: 0.06 },
};
const AWARD_CUT = 0.10; // la parte dell'agente sui premi dei clienti
const AW_TEAMS = ['q1', 'q2', 'd1', 'd2'];
const awRec = () => {
  S.awards = S.awards || [];
  let r = S.awards.find(x => x.season === seasonLabel());
  if (!r) { r = { season: seasonLabel(), mine: [] }; S.awards = [...S.awards, r].slice(-10); }
  return r;
};
// quanto è portato per la difesa: talento suo (fisso), carattere e centimetri rispetto al ruolo
function defGift(p) {
  if (!p.h) genBody(p);
  const [lo, hi] = BODY[p.pos] || BODY.SF, has = k => (p.traits || []).includes(k);
  return hashRnd(p.id * 104729 + 31)() * 14 - 7 + clamp((p.h - (lo + hi) / 2) * 0.3, -3, 3)
    + (has('aggressivo') ? 2 : 0) + (has('professionista') ? 2 : 0) + (has('leader') ? 1 : 0) - (has('appagato') ? 2 : 0) - (has('festaiolo') ? 1 : 0);
}
const defWord = p => { const g = defGift(p); return g >= 6 ? 'un muro' : g >= 2 ? 'attento' : g >= -3 ? 'fa il suo' : 'distratto'; };
const defScore = p => p.ovr + defGift(p) + avg(p, 'min') * 0.15 + (teamOf(p) ? winPct(teamOf(p)) * 10 : 0);
// il premio in soldi: a lui dal club, a te la tua parte
function awardBonus(p, k, z) {
  const him = Math.round(p.salary * 1e6 * AWARDS[k].pct / 100) * 100, me = Math.round(him * AWARD_CUT / 100) * 100;
  earn(me);
  awRec().mine.push({ pid: p.id, n: p.name, k, z, him, me });
  return me;
}
function giveAwards(z) {
  const eu = z === 'eu', R = awRec();
  const pool = Object.values(S.players).filter(p => p.team != null && !p.retired && isEuT(teamOf(p)) === eu && p.gp > (eu ? 11 : 20));
  if (!pool.length) return;
  const row = (p, d) => ({ id: p.id, n: p.name, pos: p.pos, tid: p.team, s: d ? `${r1(avg(p, 'reb'))} rb · ${r1(avg(p, 'min'))} min` : `${r1(avg(p, 'pts'))} pt · ${r1(avg(p, 'reb'))} rb · ${r1(avg(p, 'ast'))} as` });
  const out = R[z] = {};
  const win = (p, k) => {
    const A = AWARDS[k], c = p.career;
    if (k === 'mvp' && !eu) c.mvp++; else { c.aw = c.aw || {}; const key = (eu ? 'e' : '') + k; c.aw[key] = (c.aw[key] || 0) + 1; }
    p.hype = clamp(p.hype + A.hype * (eu ? 0.5 : 1), 0, 100);
    if (!isClient(p)) return;
    p.morale = clamp(p.morale + A.rel, 0, 100);
    changeRep(A.rep * (eu ? 0.4 : 1));
    const me = awardBonus(p, k, z);
    addNews(`🏅 <b>${esc(p.name)}</b> ${A.w}${eu ? ' in Europa' : ''}! A te arrivano ${fmt$(me)} di premio.`, 'gold');
  };
  for (const [score, best, first, second, d] of [[playerScore, 'mvp', 'q1', 'q2', false], [defScore, 'def', 'd1', 'd2', true]]) {
    const sc = new Map(pool.map(p => [p.id, score(p)])), by = [...pool].sort((a, b) => sc.get(b.id) - sc.get(a.id));
    out[best] = row(by[0], d); win(by[0], best);
    [first, second].forEach((k, i) => {
      const five = POS.map(pos => by.filter(p => p.pos === pos)[i]).filter(Boolean);
      out[k] = five.map(p => row(p, d)); five.forEach(p => win(p, k));
    });
  }
  if (eu || lgOpen()) addNews(`🥇 Premi ${eu ? 'd\'Europa' : 'della lega'}: MVP <b>${esc(out.mvp.n)}</b> (${esc(teamName(S.teams[out.mvp.tid]))}, ${out.mvp.s}), miglior difensore <b>${esc(out.def.n)}</b> (${esc(teamName(S.teams[out.def.tid]))}).`, 'gold');
  if (!eu && isClient(P(out.mvp.id))) { checkGoal('mvp', true); ag().mvps++; checkGoal('mvp3', ag().mvps >= 3); }
}
// i premi nel palmarès della scheda
function awTxt(c) {
  const a = c.aw || {}, o = [], n = (k, one, many) => { if (a[k]) o.push(`${a[k]} ${a[k] > 1 ? many : one}`); };
  for (const [e, w] of [['', ''], ['e', ' in Europa']]) {
    if (e) n('emvp', 'MVP in Europa', 'MVP in Europa');
    n(e + 'def', 'volta miglior difensore' + w, 'volte miglior difensore' + w);
    const q = (a[e + 'q1'] || 0) + (a[e + 'q2'] || 0), d = (a[e + 'd1'] || 0) + (a[e + 'd2'] || 0);
    if (q) o.push(`${q} ${q > 1 ? 'volte' : 'volta'} nei quintetti dell'anno${w}`);
    if (d) o.push(`${d} ${d > 1 ? 'volte' : 'volta'} nei quintetti difensivi${w}`);
  }
  n('asm', 'volta MVP dell\'All-Star Game', 'volte MVP dell\'All-Star Game');
  return o.map(x => ' · ' + x).join('');
}

// fine dei playoff: titolo, premi, reputazione
function poFinish() {
  const po = S.po, champ = po.champ;
  const fin = poRound(5)[0];
  if (lgOpen()) addNews(`🏆 <b>Finali</b>: i ${esc(teamName(S.teams[champ]))} battono i ${esc(teamName(S.teams[poLoser(fin)]))} ${Math.max(fin.wa, fin.wb)}-${Math.min(fin.wa, fin.wb)}! Campioni ${seasonLabel()}.`, 'gold');
  const playoffTeams = new Set(po.series.filter(s => s.round >= 2).flatMap(s => [s.a, s.b]));
  if (clients().some(p => p.team === champ)) {
    const a = ag(); if (!a.titles.includes(S.season)) a.titles.push(S.season);
    checkGoal('titles5', a.titles.length >= 5);
    checkGoal('dynasty', [0, 1, 2].every(i => a.titles.includes(S.season - i)));
  }
  for (const p of clients()) {
    if (p.team === champ) {
      p.career.titles++; p.hype = clamp(p.hype + 12, 0, 100); p.morale = clamp(p.morale + 15, 0, 100);
      changeRep(4); const me = awardBonus(p, 'title', 'lg'); addNews(`💍 Il tuo cliente <b>${esc(p.name)}</b> è campione! A te arrivano ${fmt$(me)} di premio.`, 'gold'); checkGoal('ring', true);
    } else if (playoffTeams.has(p.team)) changeRep(0.3);
  }
  // premi
  const pool = Object.values(S.players).filter(p => p.team != null && !p.retired && p.gp > 20 && !isEuT(teamOf(p)));
  giveAwards('lg'); giveAwards('eu');
  const rookies = pool.filter(p => p.rookieSeason === S.season).sort((a, b) => avg(b, 'pts') - avg(a, 'pts'));
  if (rookies[0]) {
    const roy = rookies[0]; roy.career.roy++; roy.hype = clamp(roy.hype + 15, 0, 100);
    addNews(`🌱 Rookie of the Year: <b>${esc(roy.name)}</b> (${statLine(roy)}).`);
    if (isClient(roy)) changeRep(2.5);
  }
  // reputazione di fine stagione in base al portafoglio (finché lavori solo in Europa non si perde niente)
  const tot = clients().reduce((s, p) => s + (p.team != null ? p.salary : 0), 0);
  changeRep(tot / 90 - (lgOpen() ? 0.5 : 0));
  S.history.push({ season: seasonLabel(), income: S.seasonIncome, expense: S.seasonExpense, rep: S.rep, clients: S.clients.length });
  checkGoal('million', S.seasonIncome >= 1e6);
  checkGoal('income10', S.seasonIncome >= 1e7);
  const asg = ag().allstars;
  agRecords({ income: S.seasonIncome, stars: clients().filter(p => p.ovr >= 85).length, allstars: asg && asg.season === S.season ? asg.n : 0, clients: S.clients.length });
}

/* ---------- Telecronaca: la partita raccontata canestro per canestro ---------- */
const PER = 720, OTL = 300; // secondi di un quarto e di un supplementare
// divide i punti di un giocatore in tiri liberi, canestri da due e triple
function splitPts(pts, pos) {
  const share = { PG: .38, SG: .4, SF: .32, PF: .22, C: .08 }[pos] || .3;
  let t3 = Math.max(0, Math.round(pts * share / 3 * rand(.6, 1.4)));
  while (t3 * 3 > pts) t3--;
  let ft = Math.min(pts - t3 * 3, Math.round(pts * rand(.1, .24)));
  if ((pts - t3 * 3 - ft) % 2) ft++;
  if (ft > pts - t3 * 3) { ft = (pts - t3 * 3) % 2; }
  const t2 = (pts - t3 * 3 - ft) / 2;
  return [...Array(t3).fill(3), ...Array(t2).fill(2), ...Array(ft).fill(1)];
}
function playByPlay(G) {
  const PL = G.per || PER, end = 4 * PL + G.ot * OTL, ev = [];
  const sides = { h: [], a: [] };
  // i supplementari partono dal pareggio: i punti di ogni supplementare sono esatti
  const ties = [];
  if (G.ot) { let lv = Math.min(G.hs, G.as); for (let k = G.ot; k >= 1; k--) { lv -= randi(6, 12); ties.unshift(lv); } }
  for (const side of ['h', 'a']) {
    let pool = [];
    for (const l of G.box[side]) for (const v of splitPts(l.pts, S.players[l.pid].pos)) pool.push({ side, pid: l.pid, v });
    pool = shuffle(pool);
    const fin = side === 'h' ? G.hs : G.as, segs = [];
    for (let k = 0; k <= G.ot; k++) segs.push((k < G.ot ? ties[k] : fin) - (k ? ties[k - 1] : 0));
    const take = target => {
      const out = []; let need = target;
      for (let i = pool.length - 1; i >= 0 && need > 0; i--) if (pool[i].v <= need) { need -= pool[i].v; out.push(...pool.splice(i, 1)); }
      while (need > 0) { // spezza un canestro da due in due liberi
        const i = pool.findIndex(x => x.v === 2); if (i < 0) break;
        const b = pool.splice(i, 1)[0]; pool.push({ ...b, v: 1 }); out.push({ ...b, v: 1 }); need--;
      }
      return out;
    };
    for (let k = G.ot; k >= 1; k--) {
      const from = 4 * PL + (k - 1) * OTL;
      for (const b of take(segs[k])) ev.push({ ...b, t: from + Math.random() * (OTL - 2) });
    }
    for (const b of pool) ev.push({ ...b, t: Math.random() * (4 * PL - 2) });
    sides[side] = G.box[side];
  }
  ev.sort((x, y) => x.t - y.t);
  // assist: legati ai canestri dei compagni
  for (const side of ['h', 'a']) {
    const shots = ev.filter(e => e.side === side && e.v > 1);
    for (const l of sides[side]) {
      let k = l.ast;
      const opts = shuffle(shots.filter(e => e.pid !== l.pid && !e.ast));
      while (k-- > 0 && opts.length) opts.pop().ast = l.pid;
    }
    for (const l of sides[side]) for (let i = 0; i < l.reb; i++) ev.push({ side, pid: l.pid, v: 0, reb: true, t: Math.random() * (end - 2) });
  }
  ev.sort((x, y) => x.t - y.t);
  return { end, ev };
}

function runDraft() {
  const order = [...standings()].reverse().map(t => t.id);
  // lotteria: rimescola le prime 4 tra le 6 peggiori
  const top = shuffle(order.slice(0, 6));
  const draftOrder = [...top.slice(0, 4), ...order.filter(id => !top.slice(0, 4).includes(id))];
  const pros = Object.values(S.players).filter(p => p.school && !p.retired && p.skipDraft !== S.season && draftReady(p))
    .sort((a, b) => draftScore(b) - draftScore(a));
  const avail = [...pros];
  let n = 0;
  const mine = [];
  const picks = []; // per la schermata della serata del Draft
  for (let round = 1; round <= 2; round++) {
    for (const orig of draftOrder) {
      if (!avail.length) break;
      const tid = pickOwner(S.season, round, orig); // chi possiede la scelta, anche se è di un'altra squadra
      // una squadra mantiene la promessa se il ragazzo non è troppo indietro nella sua lista
      const pi = avail.findIndex(x => x.promise === tid);
      // ogni squadra ha la sua lista: guarda i migliori rimasti, il ruolo che le manca e il proprio gusto
      let k = 0;
      if (!(pi >= 0 && pi <= 14)) {
        const need = pos => rosterOf(tid).filter(x => x.pos === pos).length < 2 ? 1.2 : 0;
        const look = avail.slice(0, round === 1 ? 5 : 8);
        let best = -1e9;
        look.forEach((x, i) => { const v = draftScore(x) + need(x.pos) + gauss() * 1.6; if (v > best) { best = v; k = i; } });
      } else k = pi;
      const p = avail.splice(k, 1)[0];
      n++;
      if (pi >= 0 && pi <= 14 && isClient(p)) changeTeamRel(tid, 3);
      const sal = round === 1 ? r1(Math.max(2.2, 11 - (n - 1) * 0.3)) : MIN_SAL;
      picks.push({ n, round, tid, via: tid !== orig ? orig : null, pid: p.id, name: p.name, pos: p.pos, school: p.school, nat: p.nat, mine: isClient(p), proj: p.projWas || null, sal, promised: pi >= 0 && pi <= 14 && p.promise === tid });
      p.school = null; p.eclub = null; p.team = tid; p.salary = sal; p.years = round === 1 ? 4 : 2; p.rookieSeason = S.season + 1;
      p.draftPick = n; p.promise = null; p.draftBoost = 0; p.draftForm = 0; p.projWas = null;
      if (p.ovr < ROOKIE_FLOOR && !isClient(p)) { // ancora acerbo: lo mandano a farsi le ossa in Europa
        const club = shuffle(euTeams()).find(t => rosterOf(t.id).length < EU_ROSTER);
        if (club) { p.team = club.id; p.fz = 'E'; p.salary = clamp(rs(euValue(p), club.id), EU_MIN, EU_MAX); p.years = 2; }
      }
      if (isClient(p)) { mine.push(p); changeRep(round === 1 ? Math.max(0.5, (31 - n) / 5) : 0.3); p.morale = clamp(p.morale + (round === 1 ? 15 : 0), 0, 100); }
    }
  }
  const first = pros[0];
  if (first && lgOpen()) addNews(`🎓 Draft ${S.season + 1}: prima scelta assoluta <b>${esc(first.name)}</b> ai ${esc(teamName(teamOf(first)))}.`, 'gold');
  for (const p of mine) addNews(`🎓 Il tuo cliente <b>${esc(p.name)}</b> scelto con la #${p.draftPick} dai ${esc(teamName(teamOf(p)))} (${fmtM(p.salary)} × ${p.years}).`, 'good');
  if (mine.some(p => p.draftPick <= 5)) checkGoal('top5', true);
  if (mine.length) chalUpdate('draft', Math.min(...mine.map(p => p.draftPick)), 'set');
  // non scelti → free agent
  const undrafted = [];
  for (const p of Object.values(S.players)) if (p.school && !p.retired) {
    if (!draftReady(p)) continue; // troppo giovane: il suo Draft arriverà
    if (isClient(p)) undrafted.push({ pid: p.id, name: p.name, stay: p.skipDraft === S.season });
    if (p.skipDraft === S.season) { p.promise = null; continue; } // resta un altro anno al college
    const club = p.eclub != null && S.teams[p.eclub] ? S.teams[p.eclub] : null;
    p.fz = isEuYouth(p) ? 'E' : 'L'; p.school = null; p.eclub = null;
    if (club) { // dalle giovanili alla prima squadra del suo club
      p.fz = 'E'; p.team = club.id; p.salary = clamp(rs(euValue(p), club.id), EU_MIN, EU_MAX); p.years = 2;
      if (isClient(p)) addNews(`😕 ${esc(p.name)} non è stato scelto al Draft: resta in Europa e firma con la prima squadra del ${esc(club.name)} (${fmtM(p.salary)} × 2).`, 'warn');
      continue;
    }
    if (isClient(p)) addNews(`😕 ${esc(p.name)} non è stato scelto: ora è svincolato.`, 'warn');
  }
  S.lastDraft = { year: S.season + 1, picks, undrafted };
}

/* ================================================================== */
/* Carriera: età, potenziale, carattere, infortuni, camp con leggende  */
/* ================================================================== */
// Quanto può ancora crescere un giocatore in base all'età: da giovane tanto, dai 29 anni il tetto è il livello attuale
const potRoom = age => age <= 20 ? 38 : age <= 21 ? 33 : age <= 22 ? 27 : age <= 23 ? 21 : age <= 24 ? 15 : age <= 25 ? 10 : age <= 26 ? 6 : age <= 27 ? 3 : age <= 28 ? 1 : 0;
function capPot(p) { p.pot = clamp(Math.min(p.pot, p.ovr + potRoom(p.age)), p.ovr, 99); }
function careerPhase(p) {
  if (p.school || p.age <= 22) return p.pot - p.ovr >= 8 ? ['🌱', 'In crescita'] : ['🌱', 'Giovane'];
  if (p.age <= 26) return p.pot - p.ovr >= 4 ? ['📈', 'In ascesa'] : ['💪', 'Nel pieno'];
  if (p.age <= 29) return ['⭐', 'All\'apice'];
  if (p.age <= 32) return ['📉', 'Inizia il declino'];
  return ['🧓', 'Fine carriera'];
}
// Sviluppo di fine stagione (dopo il compleanno)
function developPlayer(p) {
  const pro = hasTrait(p, 'professionista'), amb = hasTrait(p, 'ambizioso'), sat = hasTrait(p, 'appagato');
  let d;
  if (p.age <= 22) d = (p.pot - p.ovr) * rand(0.15, 0.35);
  else if (p.age <= 26) d = (p.pot - p.ovr) * rand(0.15, 0.4) + rand(-1, 1);
  else if (p.age <= 29) d = rand(-1.5, 1.5);
  else if (p.age <= 32) d = rand(-3.5, 0.5);
  else d = rand(-6, -1.5);
  if (pro) d = d < 0 ? d * 0.5 : d + (chance(0.6) ? 1 : 0); // lavora come un matto: cresce di più, cala la metà
  if (amb && p.age <= 30 && chance(0.5)) d += 1;
  if (sat) d = d > 0 ? d * 0.6 : d * 1.3;
  if (hasTrait(p, 'festaiolo') && chance(0.3)) d -= 1;
  d += presGrow(p) + staffGrow(p); // l'allenatore e il preparatore scelti dal presidente
  // il camp estivo, il centro di allenamento e lo staff personale frenano il declino (ma nessuno ferma il tempo)
  if (p.loan && d > 0) d *= 1.3; // un anno in prestito a giocare davvero
  if (d < 0) d *= Math.max(0.35, careFactor(p) * staffCare(p) * (p.campBoost ? (p.campBoost === true ? 0.5 : p.campBoost) : 1));
  p.campBoost = false;
  p.ovr = clamp(Math.round(p.ovr + d), 35, 99);
  p.potNote = null;
  if (amb && p.age <= 29 && chance(0.45)) { p.pot += randi(1, 3); p.potNote = 'up'; }
  if (sat && (p.salary >= 12 || p.career.allstar || p.career.titles) && chance(0.5)) { p.pot -= randi(2, 5); p.potNote = 'down'; }
  capPot(p);
}
// Un infortunio lungo fa perdere un po' di forma, che si recupera piano piano. Lo stakanovista no.
// quanto un cliente è protetto: 1 = come tutti, più basso = meno infortuni e declino più lento
// staff personale (preparatore, fisioterapista, chef): costa ogni settimana, in base allo stipendio
const pstaffCost = p => Math.round((5000 * zm(p) + (p.salary || 0) * 1e6 * 0.00033) / 100) * 100;
const pstaffWeekly = () => S ? clients().filter(p => p.pstaff).reduce((s, p) => s + pstaffCost(p), 0) : 0;
function togglePstaff(pid) {
  const p = P(pid);
  p.pstaff = !p.pstaff;
  if (p.pstaff) p.morale = clamp(p.morale + 6, 0, 100);
  return { msg: p.pstaff ? `${p.name} ha un preparatore, un fisioterapista e uno chef tutti per sé (${fmt$(pstaffCost(p))} a settimana).` : `Hai tolto lo staff personale a ${p.name}.`, type: p.pstaff ? 'good' : 'info' };
}
function careFactor(p) {
  if (!isClient(p)) return 1;
  return (1 - 0.1 * sl('center')) * (p.pstaff ? 0.65 : 1);
}
/* ---------- Infortuni in campo (richiesta dell'utente del 26/12/2026) ----------
   Capitano a tutti, dalla stella al fondo panchina: rischia di più chi gioca tanto e chi non è più un ragazzo.
   Quasi sempre è roba da poco; ogni tanto salta la stagione. Chi si fa male in un imprevisto passa di qui anche lui. */
const HURT = [ // [quanto spesso, da, a, cosa si è fatto]
  [58, 1, 2, ['una caviglia girata', 'una contrattura', 'la schiena bloccata', 'un dito insaccato', 'una botta al ginocchio']],
  [29, 3, 6, ['una distorsione alla caviglia', 'uno stiramento', 'il ginocchio gonfio', 'una spalla lussata']],
  [10, 7, 12, ['una mano rotta', 'uno strappo al polpaccio', 'una frattura al piede']],
  [3, 18, 28, ['il crociato rotto', 'il tendine d\'Achille rotto']],
];
const HURT_ODDS = 0.027, HURT_FIT = 8; // probabilità a settimana di un titolare; con otto sani si stringono i denti e non si ferma più nessuno
const hurtOdds = (p, min) => HURT_ODDS * (0.35 + 0.65 * min / 32) * (p.age >= 35 ? 1.5 : p.age >= 31 ? 1.25 : p.age <= 23 ? 0.9 : 1) * (isEuT(teamOf(p)) ? 0.75 : 1); // in Europa si gioca meno spesso
// restituisce le settimane di stop, 0 se i medici ci hanno messo una pezza
function hurtPlayer(p, weeks, why = null) {
  if (chance(1 - staffSafe(p))) return 0; // il medico del club, se gioca in una tua squadra
  const k = careFactor(p);
  if (k < 1 && chance((1 - k) * 0.5)) return 0; // il centro medico dell'agenzia e lo staff personale
  const w = Math.max(1, Math.round(weeks * k));
  if (w > (p.injury || 0)) { p.injury = w; p.injWhy = why; }
  injuryHit(p, w);
  return w;
}
function hurtWeek(teams = S.teams, much = 1) {
  for (const t of teams) {
    const dc = depthChart(t.id), fit = rosterOf(t.id).filter(p => !p.injury);
    let left = fit.length - HURT_FIT;
    for (const p of shuffle(fit)) {
      if (left <= 0) break;
      if (!chance(hurtOdds(p, (dc.get(p.id) || { min: 0 }).min) * much)) continue;
      let x = rand(0, 100), h = HURT[0]; for (const q of HURT) { if (x < q[0]) { h = q; break; } x -= q[0]; }
      const w = hurtPlayer(p, randi(h[1], h[2]), pick(h[3])); if (!w) continue;
      left--;
      const own = presOn(t.id), stop = `${p.injWhy}, fermo ${weeksTxt(w)}`;
      if (isClient(p) || own) addNews(`🚑 <b>${esc(p.name)}</b> si è fatto male${own ? ` nei tuoi ${esc(t.name)}` : ''}: ${stop}.`, 'bad');
      else if (w >= 7 && !isEuT(t) && lgOpen() && p.ovr >= 86) addNews(`🚑 Tegola per i ${esc(teamName(t))}: ${esc(p.name)} ha ${stop}.`);
      if (own) { const r = pres(t.id); r.hurt = { turn: S.turn, ids: [...(r.hurt && r.hurt.turn === S.turn ? r.hurt.ids : []), p.id] }; }
    }
  }
}
const hurtTxt = p => `${p.injWhy ? p.injWhy[0].toUpperCase() + p.injWhy.slice(1) : 'Infortunato'}, fermo ${weeksTxt(p.injury)}`;
const weeksTxt = n => `${n} settiman${n > 1 ? 'e' : 'a'}`;
// ai playoff un turno dura un paio di settimane: qualcuno rientra, qualcuno si ferma
function poHurt() {
  for (const p of Object.values(S.players)) if (p.injury) p.injury = Math.max(0, p.injury - 2);
  hurtWeek([...new Set(poActive().flatMap(s => [s.a, s.b]))].map(id => S.teams[id]), 2);
}
function injuryHit(p, weeks) {
  if (weeks < 3 || hasTrait(p, 'professionista')) return;
  const k = Math.min(4, Math.ceil(weeks / 5));
  p.ovr = Math.max(35, p.ovr - k); p.injDebt = (p.injDebt || 0) + k;
  if (isClient(p)) addNews(`🩹 Lo stop pesa: <b>${esc(p.name)}</b> perde ${k} punt${k > 1 ? 'i' : 'o'} di valutazione (ora ${p.ovr}). Li recupera piano piano quando torna in campo.`, 'bad');
}

/* ---------- Camp estivo con una leggenda ---------- */
const LEGENDS = {
  PG: ['Merlin Jolly', 'Silas Nocciola', 'Archie Iceberg'], SG: ['Mitch Jumbo', 'Kade Brillantina', 'Dixon Waterpolo'],
  SF: ['Lyle Beccaccia', 'Sammy Pipistrello', 'Phil Pepperoni'], PF: ['Tad Dunkin', 'Dieter Novizio', 'Keith Gargamella'],
  C: ['Kalim Abdul-Jojoba', 'Sherman O\'Nutella', 'Hassan Olandese'],
};
const CAMPS = [
  { id: 0, label: 'Una settimana', cost: 60, base: 0.5 },
  { id: 1, label: 'Un mese', cost: 150, base: 1 },
  { id: 2, label: 'Tutta l\'estate', cost: 300, base: 2 },
];
// d'estate il camp lungo dura tutta l'estate; in stagione si allena con la leggenda nei giorni liberi
const campLabel = c => c.id === 2 && (S.phase === 'reg' || S.phase === 'po') ? 'Tre mesi' : c.label;
const legendFor = p => LEGENDS[p.pos][(p.id + S.season) % 3];
// Stima del camp: stessa formula del risultato vero, senza la parte casuale
function campPreview(p, c) {
  const mod = (hasTrait(p, 'professionista') || hasTrait(p, 'ambizioso') ? 1 : 0) - (hasTrait(p, 'appagato') ? 1 : 0) - (p.age >= 30 ? 1 : 0);
  const lo = Math.round(c.base - 0.5) + mod - (hasTrait(p, 'festaiolo') ? 1 : 0);
  const hi = Math.round(c.base + 1) + mod + (p.age <= 24 ? 1 : 0);
  return [Math.max(0, lo), Math.max(0, hi)];
}
// in Europa il camp costa meno: palestre più piccole, leggende del posto
const campCost = (p, c) => Math.round(c.cost * 1000 * (inEu(p) ? 0.4 : 1));
function legendCamp(pid, ci) {
  const p = P(pid), c = CAMPS[ci], cost = campCost(p, c);
  if (p.campSeason === S.season) return { msg: `${p.name} ha già fatto il camp questa stagione.`, type: 'warn' };
  if (S.cash < cost) return { msg: `Servono ${fmt$(cost)}.`, type: 'bad' };
  spend(cost); p.campSeason = S.season;
  chalUpdate('camp', 1);
  const lg = legendFor(p);
  // il camp fa crescere prima, ma non oltre il talento che ha: chi è già al suo massimo migliora poco
  const room = Math.max(0, p.pot - p.ovr);
  let gain = Math.round(c.base + rand(-0.5, 0.8));
  if (p.age <= 24 && room >= 6 && chance(0.4)) gain += 1; // un vero talento risponde meglio agli allenamenti
  if (hasTrait(p, 'professionista') || hasTrait(p, 'ambizioso')) gain += chance(0.5) ? 1 : 0;
  if (hasTrait(p, 'appagato')) gain -= 1;
  let note = '';
  if (hasTrait(p, 'festaiolo') && chance(0.3)) { gain -= 1; note = ' Ha saltato qualche allenamento per una festa.'; }
  gain = Math.min(Math.max(0, gain), room + (room === 0 && chance(0.15) ? 1 : 0));
  if (p.age >= 29) gain = Math.min(gain, chance(0.25) ? 1 : 0); // da veterano conta soprattutto non calare
  p.ovr = clamp(p.ovr + gain, 35, 99);
  let potUp = 0;
  if (p.age <= 24 && c.id === 2 && chance(0.2)) { potUp = 1; p.pot += potUp; }
  if (p.age >= 29) p.campBoost = [0.7, 0.55, 0.4][c.id]; // più lungo il camp, più frena il declino
  capPot(p);
  p.morale = clamp(p.morale + 5 + c.id * 2, 0, 100);
  const txt = `${campLabel(c)} con ${lg}: ${gain ? `+${gain} di valutazione` : 'nessun miglioramento visibile'}${potUp ? `, potenziale +${potUp}` : ''}${p.age >= 29 ? ', il declino rallenterà' : ''}.${note}`;
  addNews(`${ic('dumbbell')} Camp di <b>${esc(p.name)}</b> con la leggenda ${esc(lg)}: ${esc(txt)}`, gain ? 'good' : '');
  return { msg: txt, type: gain ? 'good' : 'info' };
}

// com'è andata l'estate dei tuoi giocatori: le crescite sono una festa, i cali un campanello d'allarme
const UP_TXT = ['ha passato l\'estate in palestra e si vede', 'è tornato dalle vacanze un altro giocatore', 'ha lavorato ogni giorno sul tiro', 'ha messo su muscoli dove servivano', 'ha fatto il salto che aspettavi'];
const DOWN_TXT = ['ha perso un passo', 'si è presentato al raduno fuori forma', 'comincia a sentire gli anni', 'non è più esplosivo come prima'];
function devNews(dev) {
  if (!dev.length) return;
  dev.sort((a, b) => (b[0].ovr - b[1]) - (a[0].ovr - a[1]));
  for (const [p, was] of dev) {
    const d = p.ovr - was;
    if (d > 0) addNews(`${d >= 4 ? '🚀' : '📈'} <b>${esc(p.name)}</b> ${pick(UP_TXT)}: valutazione da ${was} a <b>${p.ovr}</b> (+${d})${d >= 4 ? '. Che estate!' : '.'}`, d >= 3 ? 'gold' : 'good');
    else addNews(`📉 <b>${esc(p.name)}</b> ${pick(DOWN_TXT)}: valutazione da ${was} a <b>${p.ovr}</b> (−${-d}).${p.age >= 30 ? ' Il centro di allenamento e lo staff personale possono rallentare il declino.' : ''}`, 'bad');
  }
  const ups = dev.filter(([p, w]) => p.ovr > w), downs = dev.filter(([p, w]) => p.ovr < w);
  const fmtD = ([p, w]) => `${p.name} ${p.ovr > w ? '+' + (p.ovr - w) : '−' + (w - p.ovr)}`;
  if (ups.length) (UI.goalQueue = UI.goalQueue || []).push([ups.slice(0, 3).map(fmtD).join(' · ') + (ups.length > 3 ? ` e altri ${ups.length - 3}` : ''), 'goal', ups.length > 1 ? 'Sono cresciuti!' : `${ups[0][0].name} è cresciuto!`]);
  if (downs.length) UI.devDown = [downs.slice(0, 3).map(fmtD).join(' · ') + (downs.length > 3 ? ` e altri ${downs.length - 3}` : ''), 'warn', downs.length > 1 ? 'In calo' : `${downs[0][0].name} è in calo`];
}
const INJ_REST = 10; // settimane di riposo tra l'ultima partita e il mercato estivo
function offseason() {
  const played = S.history.length + 1;
  if ([1, 2, 3, 5, 10, 20, 30].includes(played)) track('stagioni-giocate-' + played);
  // promemoria: copia la partita ogni tanto
  if (played >= 2 && (S.lastExport == null || S.lastExport < S.season - 1)) addNews('💾 Hai giocato tante stagioni: in Home, sezione Impostazioni, puoi <b>esportare il salvataggio</b>. Se il telefono cancella i dati del sito, con quello riprendi da dove eri.', 'warn');
  const retiredNow = [], dev = [];
  // se nella lega gli stranieri sono già tanti, quelli forti dei club europei più spesso restano a casa
  const home = foreignShare() > FOREIGN - 0.02 ? clamp(0.7 + (foreignShare() - FOREIGN) * 3, 0.6, 0.9) : 0;
  for (const p of Object.values(S.players)) {
    if (p.retired) continue;
    p.age++;
    // sviluppo: età, carattere, camp estivo
    const before = p.ovr;
    developPlayer(p);
    // traguardi dei tuoi giocatori: un campione costruito da te
    if (isClient(p)) for (const lvl of [85, 90, 95]) if (before < lvl && p.ovr >= lvl) {
      addNews(`🌟 <b>${esc(p.name)}</b> è arrivato a <b>${lvl}</b> di valutazione${p.academy ? ', ed è cresciuto nella tua accademia' : ''}!`, 'gold');
      if (p.academy && lvl >= 90) checkGoal('homegrown', true);
    }
    if (isClient(p) && p.ovr !== before) { dev.push([p, before]); p.dev = { season: S.season + 1, d: p.ovr - before }; }
    if (isClient(p) && p.potNote === 'up') addNews(`🔥 ${esc(p.name)} vuole sempre migliorare: il suo potenziale è salito a ${p.pot}.`, 'good');
    if (isClient(p) && p.potNote === 'down') addNews(`😴 ${esc(p.name)} si è accontentato: il suo potenziale è sceso a ${p.pot}.`, 'warn');
    if (p.team != null) p.career.seasons++;
    // ritiro
    const ret = (p.twin != null && p.team == null) || (p.age >= 35 && chance(0.35 + (p.age - 35) * 0.2)) || (p.age >= 31 && p.ovr < 54 && chance(0.5)) ||
      (p.team == null && p.age >= 30 && p.ovr < 60 && chance(0.4));
    if (ret) { p.retired = true; p.team = null; retiredNow.push(p); continue; }
    // contratti
    if (p.team != null) {
      p.years--;
      if (p.years <= 0) {
        // i club europei tengono volentieri i loro giocatori (i tuoi clienti no: decidi tu)
        const t = S.teams[p.team];
        // chi è da lega americana prova il salto quando scade il contratto
        const own = presOn(t.id);
        if (own && !isClient(p) && !isEuT(t) && presKeeps(p) && p.age < 34 && chance(0.6)) { p.years = randi(1, 3); p.salary = clamp(rs(lgValue(p) * rand(0.95, 1.1), t.id), MIN_SAL, MAX_SAL); }
        else if (isEuT(t) && !isClient(p) && p.age < 33 && (!own || presKeeps(p)) && chance(p.euLoyal ? 0.95 : p.ovr >= 80 ? 0.2 : home && isWorld(p) && p.ovr >= JUMP_MIN ? home : p.ovr >= 70 ? 0.2 : 0.6)) { p.years = randi(1, 3); p.salary = clamp(rs(euValue(p) * rand(0.9, 1.1), t.id), EU_MIN, EU_MAX); }
        else toFA(p);
      }
    }
    p.gp = p.pts = p.reb = p.ast = p.min = 0;
    // tra la fine della stagione e il mercato passano un paio di mesi: un crociato rotto in primavera non è guarito in estate
    if (p.injury) { p.injury = Math.max(0, p.injury - INJ_REST); if (p.injury && isClient(p)) addNews(`🚑 <b>${esc(p.name)}</b> lavora ancora in palestra con i medici: fermo altre ${p.injury} settimane.`, 'warn'); }
    p.refusals = Math.max(0, p.refusals - 1);
    p.sponsors = p.sponsors.map(s => ({ ...s, years: s.years - 1 })).filter(s => s.years > 0);
    p.hype *= 0.6;
  }
  presLoansBack();
  devNews(dev.filter(([p]) => !p.retired));
  for (const p of retiredNow) {
    if (isClient(p)) {
      const c = p.career, bonus = c.titles * 2 + c.allstar * 0.8 + c.mvp * 4 + c.seasons * 0.2;
      changeRep(bonus);
      addNews(`🎖️ Il tuo cliente <b>${esc(p.name)}</b> si ritira dopo ${c.seasons} stagioni (${c.titles} titoli, ${c.allstar} All-Star).`, 'gold');
      hofCheck(p);
      S.clients = S.clients.filter(id => id !== p.id);
    }
  }
  // i free agent troppo scarsi escono dal giro
  for (const p of Object.values(S.players)) {
    if (p.team == null && !p.school && !p.retired && !isClient(p) && p.ovr < 54) { p.retired = true; retiredNow.push(p); }
  }
  // pulizia: rimuovi i ritirati non clienti per tenere leggero il salvataggio
  for (const p of retiredNow) recRetire(p);
  for (const p of retiredNow) delete S.players[p.id];
  // rose troppo lunghe
  for (const t of S.teams) {
    const r = rosterOf(t.id).sort((a, b) => a.ovr - b.ovr);
    while (r.length > (isEuT(t) ? EU_ROSTER : 15)) { const cut = r.shift(); toFA(cut); if (isClient(cut)) addNews(`✂️ ${esc(cut.name)} è stato tagliato dai ${esc(t.name)}.`, 'bad'); }
  }
  // i club europei aggiornano il budget ai soldi che girano davvero
  // il budget dipende dalla città, non da quanto hanno speso finora: così non vincono sempre le stesse
  for (const t of euTeams()) t.budget = r2(Math.max(payroll(t.id) * 1.02, 2.6 + t.market * 2.4 + rand(-0.3, 0.3)));
  euFlagsSeason();
  teamValues();
  presSeasonEnd();
  for (const t of S.teams) { t.w = 0; t.l = 0; t.last = []; if (S.teamRel[t.id] != null) S.teamRel[t.id] = Math.round(S.teamRel[t.id] + (50 - S.teamRel[t.id]) * 0.2); }
  for (const b of Object.keys(S.brandRel)) S.brandRel[b] = Math.round(S.brandRel[b] + (50 - S.brandRel[b]) * 0.2);
  closeChallenges();
  payDividends();
  // i free agent che non trovano squadra da anni si ritirano: la lega non si gonfia
  const fas = Object.values(S.players).filter(p => p.team == null && !p.school && !p.retired && !isClient(p));
  for (const p of fas) if ((p.age >= 28 && p.ovr < 62) || p.ovr < 50) { p.retired = true; delete S.players[p.id]; }
  const rest = Object.values(S.players).filter(p => p.team == null && !p.school && !p.retired && !isClient(p)).sort((a, b) => b.ovr - a.ovr);
  for (const p of rest.slice(240)) delete S.players[p.id];
  S.offers = [];
  S.talks = {};
  S.season++;
  prunePicks();
  S.seasonIncome = 0; S.seasonExpense = 0;
  genDraftClass();
  academyClass();
  newChallenges();
  const fa = clients().filter(p => p.team == null).length;
  addNews(`📅 Nuova stagione ${seasonLabel()}. ${fa ? `Hai ${fa} client${fa > 1 ? 'i' : 'e'} senza contratto: è il momento di trattare!` : ''}`, 'gold');
}

/* ================================================================== */
/* Obiettivi                                                           */
/* ================================================================== */
const GOALS = [
  ['five', 'Rappresenta 5 giocatori'],
  ['sponsor', 'Chiudi un contratto di sponsorizzazione'],
  ['allstar', 'Porta un cliente all\'All-Star Game'],
  ['top5', 'Un cliente scelto tra i primi 5 al Draft'],
  ['bigdeal', 'Firma un contratto da almeno $30M l\'anno'],
  ['million', 'Incassa $1M di commissioni in una stagione'],
  ['ring', 'Un cliente vince il titolo'],
  ['mvp', 'Un cliente vince l\'MVP'],
  ['rep50', 'Reputazione 50'],
  ['rich', 'Patrimonio di $10M'],
  ['legend', 'Reputazione 100: agente leggendario'],
  ['owner', 'Diventa socio di una squadra'],
  ['majority', 'Compra il 51% di una squadra: comandi tu'],
  ['fullowner', 'Compra un\'intera squadra: sei il presidente'],
  ['homegrown', 'Crea un campione: un ragazzo della tua accademia arriva a 90'],
  // traguardi da leggenda: si vedono dopo la novità "traguardi"
  ['hof', 'Un tuo cliente entra nella Hall of Fame dell\'agenzia'],
  ['allstar5', 'Cinque clienti all\'All-Star Game nella stessa stagione'],
  ['stars10', 'Dieci clienti da 85 in su nello stesso momento'],
  ['income10', 'Incassa $10M in una stagione'],
  ['mvp3', 'Tre MVP vinti dai tuoi clienti'],
  ['titles5', 'Cinque stagioni con un tuo cliente campione'],
  ['dynasty', 'Dinastia: un tuo cliente campione per tre stagioni di fila'],
  ['hof5', 'Cinque clienti nella Hall of Fame dell\'agenzia'],
];
const LONG_GOALS = new Set(['hof', 'allstar5', 'stars10', 'income10', 'mvp3', 'titles5', 'dynasty', 'hof5']);
// Ricompense degli obiettivi: più è difficile, più si vince
const GOAL_REWARDS = {
  five: { cash: 50 },
  sponsor: { cash: 40, brandRel: 5 },
  allstar: { cash: 100, rep: 2 },
  top5: { cash: 100, rep: 2, teamRel: 5 },
  bigdeal: { cash: 250, rep: 1 },
  million: { cash: 300, staff: 'informer' },
  ring: { cash: 500, rep: 5 },
  mvp: { cash: 750, rep: 5 },
  rep50: { cash: 200, staff: 'office' },
  rich: { rep: 3, staff: 'marketing' },
  legend: { cash: 1000, title: true },
  owner: { rep: 3, teamRel: 3 },
  majority: { cash: 500, badge: true }, // con i club europei il 51% costa pochi milioni
  fullowner: { rep: 5 },
  homegrown: { cash: 1500, rep: 5, star: true },
  // traguardi da leggenda: premi in soldi contenuti, a quel punto della carriera contano di più titoli e reputazione
  hof: { cash: 300, rep: 3 },
  allstar5: { cash: 750, rep: 3 },
  stars10: { cash: 1000, rep: 3 },
  income10: { rep: 3, brandRel: 10 },
  mvp3: { cash: 1000, rep: 5 },
  titles5: { cash: 1500, rep: 5 },
  dynasty: { cash: 1500, rep: 5, dynasty: true },
  hof5: { cash: 1500, rep: 5, hofBadge: true },
};
/* ---------- Storia dell'agenzia: Hall of Fame, titoli, MVP e record ---------- */
const ag = () => (S.ag = S.ag || { titles: [], mvps: 0, hof: [], best: {} });
// a fine carriera un cliente con una grande carriera entra nella Hall of Fame della tua agenzia
function hofCheck(p) {
  const c = p.career;
  if (!(c.allstar >= 3 || c.mvp >= 1 || c.titles >= 2)) return;
  const a = ag();
  a.hof.push({ name: p.name, pos: p.pos, season: seasonLabel(), allstar: c.allstar, mvp: c.mvp, titles: c.titles, seasons: c.seasons });
  changeRep(2);
  addNews(`🏛️ <b>${esc(p.name)}</b> entra nella Hall of Fame della tua agenzia: ${c.titles} titoli, ${c.allstar} All-Star, ${c.mvp} MVP.`, 'gold');
  checkGoal('hof', true); checkGoal('hof5', a.hof.length >= 5);
}
// record dell'agenzia: a fine stagione, se ne batti uno lo festeggi
const AG_RECORDS = [['income', 'Commissioni in una stagione', v => fmt$(v)], ['stars', 'Clienti da 85 in su', v => v], ['allstars', 'Clienti all\'All-Star nella stessa stagione', v => v], ['clients', 'Clienti in agenzia', v => v]];
function agRecords(vals) {
  const a = ag(), news = [];
  for (const [k, l, f] of AG_RECORDS) {
    const v = vals[k] || 0, old = a.best[k];
    if (old == null || v > old.v) {
      if (old && old.v > 0 && S.history.length >= 3) news.push(`${l}: ${f(v)} (prima ${f(old.v)})`);
      a.best[k] = { v, season: seasonLabel() };
    }
  }
  if (news.length) {
    addNews(`📈 Nuovo record dell'agenzia: ${esc(news.join(' · '))}.`, 'gold');
    if (UI.goalQueue) UI.goalQueue.push([news.join(' · '), 'goal', news.length > 1 ? 'Nuovi record dell\'agenzia!' : 'Record dell\'agenzia!']);
  }
}
function rewardText(r) {
  const o = [];
  if (r.cash) o.push(fmt$(r.cash * 1000));
  if (r.rep) o.push(`+${r.rep} reputazione`);
  if (r.teamRel) o.push(`+${r.teamRel} rapporto con tutte le squadre`);
  if (r.brandRel) o.push(`+${r.brandRel} rapporto con tutti gli sponsor`);
  if (r.staff) o.push(`${STAFF[r.staff].icon} ${STAFF[r.staff].name} +2 livelli gratis`);
  if (r.title) o.push('🏆 titolo di Agente leggendario');
  if (r.badge) o.push('👑 titolo di Presidente');
  if (r.star) o.push('🌟 titolo di Scopritore di talenti');
  if (r.dynasty) o.push('👑 titolo di Re delle dinastie');
  if (r.hofBadge) o.push('🏛️ titolo di Casa dei campioni');
  return o.join(' · ');
}
function giveReward(k) {
  const r = GOAL_REWARDS[k]; if (!r || (S.goalRewards || {})[k]) return '';
  S.goalRewards = S.goalRewards || {};
  S.goalRewards[k] = true;
  if (r.cash) earn(r.cash * 1000);
  if (r.rep) changeRep(r.rep);
  if (r.teamRel) for (const t of S.teams) changeTeamRel(t.id, r.teamRel);
  if (r.brandRel) for (const b of BRANDS) changeBrandRel(b, r.brandRel);
  let txt = rewardText(r);
  if (r.staff) {
    if ((S.staff[r.staff] || 0) < STAFF_MAX) S.staff[r.staff] = Math.min(STAFF_MAX, (S.staff[r.staff] || 0) + 2);
    else { earn(150000); txt = txt.replace(/[^·]*livelli gratis/, ' $150k (staff già al massimo)'); }
  }
  if (r.title) S.legend = true;
  if (r.badge) S.president = true;
  if (r.star) S.talentScout = true;
  if (r.dynasty) S.dynasty = true;
  if (r.hofBadge) S.hofBadge = true;
  return txt;
}
function checkGoal(k, cond) {
  if (!cond || S.goals[k]) return;
  S.goals[k] = seasonLabel();
  const g = GOALS.find(x => x[0] === k);
  const prize = giveReward(k);
  addNews(`🏅 Obiettivo raggiunto: <b>${esc(g[1])}</b>! Ricompensa: ${esc(prize)}.`, 'gold');
  const msg = [`${g[1]} · Ricompensa: ${prize}`, 'goal', 'Obiettivo!'];
  if (UI.advancing) UI.goalQueue.push(msg); else toast(...msg);
}
function checkGoals() {
  checkGoal('five', S.clients.length >= 5);
  checkGoal('rep50', S.rep >= 50);
  checkGoal('rich', S.cash >= 1e7);
  checkGoal('legend', S.rep >= 100);
  checkGoal('stars10', clients().filter(p => p.ovr >= 85).length >= 10);
}

/* ================================================================== */
/* Interfaccia                                                         */
/* ================================================================== */
// spiegazioni lunghe nascoste dietro un "?": si aprono e si chiudono toccandolo
let qhN = 0;
const qh = (html, label = 'Come funziona') => { const id = 'qh' + (++qhN); return `<div class="qh"><button class="qh-btn" onclick="UI.qhToggle('${id}', this)" aria-expanded="false"><span class="qh-i">?</span>${label}</button><p class="small muted qh-txt" id="${id}" hidden>${html}</p></div>`; };
let toastTimer = null;
function hideToast() { const el = document.getElementById('toast'); if (el && el.classList.contains('show')) el.classList.add('hidden'); }
// un tocco ovunque fa sparire il banner
let toastAt = 0;
// pulsanti − / + per le cifre: un tocco = un passo, tenendo premuto scorre veloce
let stepTimer = null;
// campo cifra con − e +: si può toccare i pulsanti oppure scrivere il numero.
// Il valore vero sta in un campo nascosto con l'id (in migliaia per 'k'); quello che si vede da 1000k in su
// si scrive in milioni ("1,2 M" e non "1200 k"; richiesta dell'utente del 16/12/2026).
const stepShow = (v, suf) => suf === 'k' && v >= 1000 ? [+(v / 1000).toFixed(4), 'M'] : [v, suf];
const stepTxt = n => String(n).replace('.', ',');
/* Menu a tendina in stile album (scelta dell'utente del 23/12/2026: niente <select>, che sul telefono apre il menu di iPhone o Android).
   Il valore sta in un campo nascosto con l'id, come negli altri campi: onchange scatta quando si sceglie una voce diversa.
   opts: coppie [valore, testo]; pre: parola fissa davanti nel pulsante ("Ordina: "). */
function dropdown(id, opts, cur, { on = '', label = '', pre = '' } = {}) {
  const c = opts.find(([k]) => String(k) === String(cur)) || opts[0], cap = x => x[0].toUpperCase() + x.slice(1);
  return `<div class="dd" id="${id}-dd"><input type="hidden" id="${id}" value="${c[0]}"${on ? ` onchange="${on}"` : ''}>
    <button type="button" class="dd-b" aria-haspopup="listbox" aria-expanded="false" aria-label="${label || pre || 'Scegli'} ${c[1]}" data-l="${label || pre || 'Scegli'}" onclick="ddOpen(this)"><span>${pre}<b>${pre ? c[1] : cap(c[1])}</b></span><i></i></button>
    <div class="dd-l" role="listbox" hidden>${opts.map(([k, x]) => `<button type="button" role="option" data-v="${k}" aria-selected="${k === c[0]}" onclick="ddPick(this)">${cap(x)}</button>`).join('')}</div></div>`;
}
function ddClose() {
  document.querySelectorAll('.dd.open').forEach(d => { d.classList.remove('open'); d.querySelector('.dd-l').hidden = true; d.querySelector('.dd-b').setAttribute('aria-expanded', 'false'); });
}
function ddOpen(b) {
  const d = b.closest('.dd'), was = d.classList.contains('open'), l = d.querySelector('.dd-l');
  ddClose(); if (was) return;
  d.classList.add('open'); l.hidden = false; b.setAttribute('aria-expanded', 'true');
  l.scrollIntoView({ block: 'nearest' });
}
function ddPick(o) {
  const d = o.closest('.dd'), i = d.querySelector('input'), b = d.querySelector('.dd-b'); ddClose();
  if (i.value === o.dataset.v) return b.focus();
  i.value = o.dataset.v;
  d.querySelectorAll('[role=option]').forEach(x => x.setAttribute('aria-selected', x === o));
  const pre = b.querySelector('span').firstChild.nodeType === 3; // con la parola davanti la voce resta minuscola
  b.querySelector('b').textContent = pre ? o.textContent[0].toLowerCase() + o.textContent.slice(1) : o.textContent;
  b.setAttribute('aria-label', b.dataset.l + ' ' + o.textContent);
  i.dispatchEvent(new Event('change', { bubbles: true }));
}
document.addEventListener('click', e => { if (!e.target.closest('.dd')) ddClose(); });
function stepper(id, v, step, min, max, suf) {
  const [dv, ds] = stepShow(v, suf);
  return `<div class="stepper" data-id="${id}" data-step="${step}" data-min="${min}" data-max="${max}" data-suf="${suf}">
    <button type="button" class="st-btn" data-d="-1" aria-label="Diminuisci" ${v <= min ? 'disabled' : ''}>−</button>
    <label class="st-mid"><span>$</span><input type="hidden" id="${id}" value="${v}"><input id="${id}-v" type="text" inputmode="decimal" value="${stepTxt(dv)}" style="width:${stepTxt(dv).length + 0.7}ch" oninput="stepType(this)" onchange="stepFix(this)"><span class="st-suf">${ds}</span></label>
    <button type="button" class="st-btn" data-d="1" aria-label="Aumenta" ${v >= max ? 'disabled' : ''}>+</button></div>`;
}
// stipendio con − e +: nella lega in milioni, in Europa in migliaia (da $50k a $1,15M)
function salStepper(id, v, tid, max) {
  if (tid != null && isEuT(S.teams[tid])) { const mx = Math.round(Math.min(max ?? EU_MAX, EU_MAX) * 1000 / 50) * 50; return stepper(id, clamp(Math.round(v * 1000 / 50) * 50, 50, Math.max(50, mx)), 50, 50, Math.max(50, mx), 'k'); }
  return stepper(id, r1(v), 0.5, MIN_SAL, Math.max(MIN_SAL, Math.min(MAX_SAL, r1(max ?? MAX_SAL))), 'M');
}
const salRead = (id, tid) => { const v = +document.getElementById(id).value; return tid != null && isEuT(S.teams[tid]) ? v / 1000 : v; };
// quello che si scrive nel campo, letto nell'unità che si vede (milioni o migliaia)
function stepTyped(vis) {
  const box = vis.closest('.stepper'), n = parseFloat(vis.value.replace(',', '.'));
  if (!isFinite(n)) return NaN;
  const unit = box.querySelector('.st-suf').textContent;
  // in un campo in migliaia, un numero piccolo scritto a mano ("1,2") vuol dire milioni
  return box.dataset.suf === 'k' && ((unit === 'M' && n < 1000) || (n < +box.dataset.min && n * 1000 <= +box.dataset.max)) ? n * 1000 : n;
}
function stepType(vis) {
  vis.style.width = (vis.value.length + 0.7) + 'ch';
  const v = stepTyped(vis), box = vis.closest('.stepper'), inp = document.getElementById(box.dataset.id);
  if (isFinite(v)) { inp.value = v; inp.dispatchEvent(new Event('input')); }
}
function stepSet(box, v) {
  const inp = document.getElementById(box.dataset.id), vis = document.getElementById(box.dataset.id + '-v'), min = +box.dataset.min, max = +box.dataset.max;
  v = clamp(Math.round(v * 10) / 10, min, max);
  inp.value = v;
  const [dv, ds] = stepShow(v, box.dataset.suf);
  if (vis) { vis.value = stepTxt(dv); vis.style.width = (vis.value.length + 0.7) + 'ch'; box.querySelector('.st-suf').textContent = ds; }
  inp.dispatchEvent(new Event('input'));
  box.querySelectorAll('.st-btn').forEach(b => { b.disabled = (+b.dataset.d < 0 && v <= min) || (+b.dataset.d > 0 && v >= max); });
  return v;
}
function stepFix(vis) { const box = vis.closest('.stepper'), v = stepTyped(vis); stepSet(box, isFinite(v) ? v : +box.dataset.min); }
function stepBy(btn) {
  const box = btn.closest('.stepper'), inp = document.getElementById(box.dataset.id);
  stepSet(box, (+inp.value || 0) + +box.dataset.step * +btn.dataset.d);
  if (btn.disabled) clearInterval(stepTimer);
}
document.addEventListener('pointerdown', e => {
  const btn = e.target.closest && e.target.closest('.st-btn'); if (!btn || btn.disabled) return;
  e.preventDefault(); stepBy(btn);
  let n = 0; clearInterval(stepTimer);
  stepTimer = setInterval(() => { if (++n > 4) stepBy(btn); }, 90);
});
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => clearInterval(stepTimer)));
// niente zoom: né con due dita né con il doppio tocco
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault(); }, { passive: false });
document.addEventListener('pointerdown', () => { if (Date.now() - toastAt > 500) hideToast(); }, true);
const TOAST_TITLES = { good: 'Grande!', bad: 'Ops!', warn: 'Attenzione!', goal: 'Obiettivo!', event: 'Imprevisto!', info: 'Info', intel: 'Soffiata!' };
function toast(msg, type, title) {
  const el = document.getElementById('toast');
  msg = String(msg);
  type = type || (/^✅/.test(msg) ? 'good' : /^❌/.test(msg) ? 'bad' : /^🏅/.test(msg) ? 'goal' : /insufficient|Servono|non hai abbastanza/i.test(msg) ? 'bad' : 'info');
  const modalOpen = !document.getElementById('modal').classList.contains('hidden');
  el.className = 'toast arc ' + type + (modalOpen ? ' low' : '');
  el.setAttribute('role', 'status');
  el.innerHTML = `<b>${esc(title || TOAST_TITLES[type])}</b><span>${esc(msg.replace(EMO_RE, ''))}</span>`;
  void el.offsetWidth; el.classList.add('show'); toastAt = Date.now();
  el.onclick = () => el.classList.add('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, type === 'warn' || type === 'event' || type === 'bad' ? 3400 : 2600);
}

const CALM = ['Nessun imprevisto. I tuoi clienti si sono comportati bene, o hanno imparato a nasconderlo meglio.',
  'Il telefono non ha squillato. Hai controllato tre volte che funzionasse.', 'Niente drammi questa settimana. Goditela, non durerà.',
  'Tutto calmo. Persino i paparazzi sono in ferie.', 'Nessuna rissa, nessun tatuaggio, nessuna intervista sbagliata. Strano.',
  'Settimana liscia. Sospetta, ma liscia.'];
const EMO_KEEP = { '✅': 'check', '❌': 'x', '⚠': 'alert', '▶': 'play' };
const EMO_RE = /(?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:\uFE0F|\u200D|\p{Extended_Pictographic}|\p{Regional_Indicator})*\s?/gu;
function deEmo(html) {
  return String(html).replace(/(^|>)([^<]+)/g, (m, a, t) => a + t.replace(EMO_RE, e => { const k = EMO_KEEP[[...e][0]]; return k ? ic(k, 'in') + (/\s$/.test(e) ? ' ' : '') : ''; }));
}
/* ---------- Mappa dei clienti: dove giocano e da dove vengono ---------- */
const US_STATE = { Atlanta: 'Georgia', Boston: 'Massachusetts', Brooklyn: 'New York', Charlotte: 'North Carolina', Chicago: 'Illinois',
  Cleveland: 'Ohio', Dallas: 'Texas', Denver: 'Colorado', Detroit: 'Michigan', 'Golden State': 'California', Houston: 'Texas',
  Indiana: 'Indiana', 'Los Angeles': 'California', Memphis: 'Tennessee', Miami: 'Florida', Milwaukee: 'Wisconsin', Minnesota: 'Minnesota',
  'New Orleans': 'Louisiana', 'New York': 'New York', 'Oklahoma City': 'Oklahoma', Orlando: 'Florida', Philadelphia: 'Pennsylvania',
  Phoenix: 'Arizona', Portland: 'Oregon', Sacramento: 'California', 'San Antonio': 'Texas', Utah: 'Utah', Washington: 'District of Columbia' };
const US_IT = { 'North Carolina': 'Carolina del Nord', 'South Carolina': 'Carolina del Sud', 'North Dakota': 'Dakota del Nord', 'South Dakota': 'Dakota del Sud',
  'New Mexico': 'Nuovo Messico', 'West Virginia': 'Virginia Occidentale', 'District of Columbia': 'Washington D.C.' };
const MAP_RAR = { bronzo: ['#f0bd8a', '#a35b22'], argento: ['#ffffff', '#9aa4ae'], oro: ['#fff3a8', '#e0b020'], smeraldo: ['#9af5c8', '#18a86a'],
  rubino: ['#ffb0bf', '#d81e45'], diamante: ['#e5f6ff', '#6fb5ff'], opale: ['#ffd6ef', '#9cffc7'] };
const MAP_VB = { W: [0, 20, 1000, 520], EU: [430, 95, 175, 115], US: [-5, 0, 985, 616] };
// dove sta un cliente: paese, Stato americano, città del club
function mapSpot(p, mode) {
  if (mode === 'from') return NATIONS[p.nat] ? { c: p.nat } : null;
  const t = teamOf(p);
  if (t && isEuT(t)) return { c: EU_NAT[t.lg], city: t.city };
  if (t) return t.city === 'Toronto' ? { c: 'CAN', city: 'Toronto' } : { c: 'USA', st: US_STATE[t.city] || null };
  if (p.school) {
    const club = p.eclub != null ? S.teams[p.eclub] : null;
    if (club && club.lg) return { c: EU_NAT[club.lg], city: club.city };
    if (isEuYouth(p)) return NATIONS[p.nat] ? { c: p.nat } : null;
    return { c: 'USA' }; // al college
  }
  return null; // senza squadra
}
const mapPlace = k => NATIONS[k] ? NATIONS[k].name : US_IT[k] || k;
// riquadro di un contorno: il pezzo più grande e quelli vicini (niente Alaska dentro gli Stati Uniti)
const MAP_BOX = {};
function mapBox(key, d) {
  if (MAP_BOX[key]) return MAP_BOX[key];
  const parts = d.split('M').filter(Boolean).map(s => {
    const n = (s.match(/-?\d+(\.\d+)?/g) || []).map(Number); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); }
    return [x0, y0, x1, y1];
  }).filter(b => b[0] < 1e9);
  const area = b => (b[2] - b[0]) * (b[3] - b[1]);
  const big = parts.reduce((a, b) => area(b) > area(a) ? b : a), w = big[2] - big[0], h = big[3] - big[1];
  const near = parts.filter(b => { const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; return cx > big[0] - w * 0.4 && cx < big[2] + w * 0.4 && cy > big[1] - h * 0.4 && cy < big[3] + h * 0.4; });
  return (MAP_BOX[key] = [Math.min(...near.map(b => b[0])), Math.min(...near.map(b => b[1])), Math.max(...near.map(b => b[2])), Math.max(...near.map(b => b[3]))]);
}
function mapFit([x0, y0, x1, y1], asp, minW) {
  let w = Math.max((x1 - x0) * 1.5, minW), h = Math.max((y1 - y0) * 1.5, minW / asp);
  if (w / h < asp) w = h * asp; else h = w / asp;
  return [(x0 + x1) / 2 - w / 2, (y0 + y1) / 2 - h / 2, w, h].map(v => Math.round(v * 10) / 10);
}

const UI = {
  tab: 'home', mkt: 'prospect', q: '', pos: '', sort: 'ovr',

  render() {
    const app = document.getElementById('app');
    if (this.tab === 'pres' && !(S && presTeams().length)) { this.tab = 'staff'; this.sub.staff = 'inv'; } // venduta la squadra, si torna procuratore
    const pz = this.tab === 'pres';
    document.body.classList.toggle('pz', pz);
    document.body.classList.toggle('nat', !pz && isXmas()); // neve e colori delle feste solo in quella settimana
    const hm = !!S && this.tab === 'home'; // la home è un menu: niente schede in alto, il pulsante per andare avanti sta in fondo
    document.body.classList.toggle('hm-on', hm);
    if (!S) { app.innerHTML = Acct.showWelcome() ? this.welcomeScreen() : this.startScreen(); return; }
    const inbox = S.inbox.length;
    const nOffers = S.offers.length;
    const advLabel = { fa: 'Avanza settimana ▶', reg: 'Gioca settimana ▶', po: !lgOpen() || S.po && S.po.champ != null && S.po.season === seasonLabel() ? 'Chiudi la stagione ▶' : 'Vai ai playoff ▶', draft: lgOpen() ? 'Vai al Draft ▶' : 'Vai all\'estate ▶' }[S.phase];
    const adv = `<button class="btn primary big ${inbox ? 'blocked' : ''}" id="t-adv" onclick="advance()" ${S.over ? 'disabled' : ''}>${inbox ? `Decidi ${inbox === 1 ? 'l\'imprevisto' : 'gli ' + inbox + ' imprevisti'}` : advLabel}</button>`;
    app.innerHTML = deEmo(`
      <header class="top">
        ${this.hat(pz)}
        <div class="top-row">
          <div class="brand">${ic('ball', 'logo')} <span>${esc(pz ? S.teams[this.presTid()].name : S.agency)}</span>${pz ? '' : `${S.legend ? ` <span class="legend" title="Agente leggendario">${ic('trophy')}</span>` : ''}${presTeams().length ? ` <span class="legend" title="Presidente">${ic('crown')}</span>` : ''}${S.talentScout ? ` <span class="legend" title="Scopritore di talenti">${ic('star')}</span>` : ''}${S.dynasty ? ` <span class="legend" title="Re delle dinastie">${ic('ring')}</span>` : ''}${S.hofBadge ? ` <span class="legend" title="Casa dei campioni">${ic('medal')}</span>` : ''}`}</div>
          <div class="spacer"></div>
          <div class="cash-pill ${pz ? 'club ' : ''}${(pz ? pres(this.presTid()).cash : S.cash) < 0 ? 'bad' : ''}" id="t-cash2" title="${pz ? 'Spazio salariale libero' : 'Cassa dell\'agenzia'}">${pz ? fmtM(presRoom(this.presTid())) : fmt$(S.cash)}</div>
          ${hm ? '' : `<button class="btn help" id="t-feedback" onclick="openFeedback()" aria-label="Dai un parere">${ic('chat')}</button>`}
          <button class="btn help" id="t-help" onclick="Tutorial.start()" aria-label="Rivedi il tutorial">?</button>
          ${hm ? `<button class="btn help" id="t-gear" onclick="UI.settingsModal()" aria-label="Impostazioni">${ic('gear')}</button>` : adv}
        </div>
        ${hm ? '' : `<nav class="tabs">
          ${pz ? this.presTabs() : [['home', 'Home', inbox, 'home'], ['clients', 'Clienti', nOffers, 'users'], ['market', 'Mercato', this.chasedN(), 'search'], ['league', 'Lega', 0, 'trophy'], ['staff', 'Staff', 0, 'building']]
            .map(([k, l, b, i]) => `<button id="tab-${k}" class="${this.tab === k || k === 'home' && this.tab === 'week' ? 'on' : ''}" onclick="UI.go('${k}')">${ic(i)}<span>${l}</span>${b ? `<span class="badge">${b}</span>` : ''}</button>`).join('')}
        </nav>`}
        ${pz ? '' : this.chasePill()}
      </header>
      <main${hm ? ' class="hm"' : ''}>${hm ? this.v_home(adv) : this['v_' + this.tab]()}</main>`);
  },
  chasedN: () => Object.values(S.players).filter(p => p.school && (p.bond || 0) >= 30 && p.rivalDeadline != null && !p.agency && !isClient(p) && canMeet(p)).length,
  // l'interruttore tra i due lavori: c'è solo se possiedi una squadra intera
  hat(pz) {
    if (!presTeams().length) return '';
    const n = pz ? S.inbox.length + S.offers.length + this.chasedN() : this.presPip(), pip = n ? `<i>${n}</i>` : '';
    return `<div class="hat"><button id="hat-ag" class="${pz ? '' : 'on'}" onclick="UI.setHat(0)">${ic('deal')} Procuratore${pz ? pip : ''}</button><button id="hat-pr" class="${pz ? 'on' : ''}" onclick="UI.setHat(1)">${ic('crown')} Presidente${pz ? '' : pip}</button></div>`;
  },
  setHat(pr) { if (pr === +(this.tab === 'pres')) return; if (pr) { this.agTab = this.tab; this.presGo(); } else { hideToast(); this.tab = this.agTab || 'home'; this.render(); window.scrollTo(0, 0); } },
  chasePill() {
    const L = chaseList(); if (!L.length) return '';
    const p = L[0], w = chaseWeeks(p);
    return `<button class="chase" id="t-chase" onclick="UI.chaseModal()">${ic('alert')}<span><b>${esc(p.rivalWho)}</b> vuole ${esc(p.name)} · ${w === 1 ? 'ultima settimana' : `${w} settimane`}${L.length > 1 ? ` · +${L.length - 1}` : ''}</span>${ic('play')}</button>`;
  },
  chaseModal() {
    const L = chaseList(); if (!L.length) return this.render();
    this.openModal(`<h3>Concorrenza!</h3>${L.map(p => { const w = chaseWeeks(p); return `<div class="card chase-card">
      <p>${esc(p.rivalWho)} vuole <b>${esc(p.name)}</b> (${esc(p.school)}): ${w === 1 ? 'è l\'ultima settimana per convincerlo' : `hai ${w} settimane per convincerlo`}.</p>
      <button class="btn primary" onclick="UI.closeModal(); UI.player(${p.id})">Vai da ${esc(p.name.split(' ')[0])}</button></div>`; }).join('')}
      <div class="actions"><button class="btn" onclick="UI.closeModal()">Chiudi</button></div>`);
  },
  go(t) { hideToast(); this.tab = t; this.sub[t] = null; this.render(); window.scrollTo(0, 0); },
  setCup(on) { S.watchCup = on; save(); toast(on ? 'A fine stagione guarderai la Final Four partita per partita.' : 'Della Final Four vedrai solo il riepilogo.', 'info', on ? 'Final Four accesa' : 'Final Four spenta'); },
  setGames(on) { S.showGames = on; save(); toast(on ? 'Dopo ogni settimana vedrai i risultati delle partite.' : 'I risultati delle partite non verranno più mostrati.', 'info', on ? 'Risultati accesi' : 'Risultati spenti'); },
  focusEvents(blocked) {
    this.closeModal();
    if (this.tab !== 'week') { this.tab = 'week'; this.render(); }
    const el = document.getElementById('t-ev'); if (!el) return;
    const head = document.querySelector('header.top'), hb = head ? head.getBoundingClientRect().bottom : 0;
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - hb - 10, behavior: smooth ? 'smooth' : 'auto' });
    el.classList.remove('nudge', 'shake'); void el.offsetWidth;
    el.classList.add('nudge'); if (blocked) el.classList.add('shake');
  },

  startScreen() {
    const has = hasLocalSave();
    return `<div class="start">
      <div class="start-hero">${heroSVG(null)}</div>
      <h1>Hoop <span>Agent</span></h1>
      <p class="tagline">Il gioco manageriale di basket</p>
      <p>Un telefono, due clienti in Europa e cinquantamila dollari. Il sogno è la lega americana.</p>
      ${UI.installHint()}
      <form onsubmit="event.preventDefault(); UI.start(this)">
        <label>Il tuo nome<input id="f-agent" name="agent" maxlength="30" placeholder="Es. Marco Rossi" required></label>
        <label>Nome dell'agenzia<input id="f-agency" name="agency" maxlength="34" placeholder="Es. Hoop Dreams Agency" required></label>
        <button class="btn primary big">Fonda l'agenzia</button>
      </form>
      <div class="rules"><p>Si comincia dai palazzetti d'Europa: scopri un ragazzo nelle giovanili prima di tutti, conquista la sua fiducia e portalo fino al Draft. Il giorno che un tuo cliente arriva nella lega americana, quelle porte si aprono anche per te.</p>
        <p>Firma i campioni che gli altri agenti non riescono nemmeno a incontrare, fai crescere la tua agenzia e prova a portare un tuo cliente oltre i record di Walt Ciambella e LeRoy Jambalaya.</p></div>
      ${has ? '<p class="small">C\'è una partita salvata: verrà sovrascritta.</p>' : ''}
      <p class="start-links">${Acct.enabled && !Acct.user ? '<button class="linkbtn" onclick="UI.acctModal()">Hai un account? Entra</button> · ' : ''}<button class="linkbtn" onclick="UI.importModal()">Hai un salvataggio? Caricalo</button> · <button class="linkbtn" onclick="openFeedback()">Dai un parere</button></p>
      <p class="small muted">Squadre, giocatori, sponsor e personaggi famosi sono parodie con nomi storpiati. <a href="privacy.html">Privacy</a></p>
    </div>`;
  },
  /* ---------- Account ---------- */
  welcomeScreen() {
    return `<div class="start welcome">
      <div class="start-hero">${heroSVG(null)}</div>
      <h1>Hoop <span>Agent</span></h1>
      <p class="tagline">Il gioco manageriale di basket</p>
      <p>Scopri talenti, tratta contratti, crea campioni. Con un account ritrovi la tua agenzia su ogni telefono.</p>
      <div class="acct-btns">
        ${FB.gClient ? `<button class="btn big acct-g" id="w-google" onclick="Acct.google()">${ic('google')}Entra con Google</button>` : ''}
        <button class="btn big" id="w-email" onclick="UI.acctModal()">${ic('mail')}Entra con l'email</button>
        <button class="btn primary big" id="w-guest" onclick="UI.acctGuest()">Gioca senza account</button>
      </div>
      <p class="small muted">Puoi entrare anche più tardi dalle Impostazioni: la partita che hai la porti con te. <a href="gioco.html">Come si gioca</a> · <a href="privacy.html">Privacy</a></p>
    </div>`;
  },
  acctGuest() { Acct.welcomeDone(); track('senza-account'); this.render(); window.scrollTo(0, 0); },
  acctModal(mode = 'in') {
    const reg = mode === 'up';
    this.openModal(`<h3>${reg ? 'Crea il tuo account' : 'Entra con l\'email'}</h3>
      <form class="acct-form" onsubmit="event.preventDefault(); UI.acctGo('${mode}')">
        <label>Email<input type="email" id="a-email" autocomplete="email" required value="${esc(this.acctMail || '')}"></label>
        <label>Password<input type="password" id="a-pw" autocomplete="${reg ? 'new-password' : 'current-password'}" minlength="6" required></label>
        ${reg ? '<p class="small muted">Almeno 6 caratteri.</p>' : ''}
        <p class="bad small" id="a-err" hidden></p>
        <div class="actions"><button class="btn primary" id="a-go">${reg ? 'Crea l\'account' : 'Entra'}</button><button type="button" class="btn" onclick="UI.closeModal()">Annulla</button></div>
      </form>
      <p class="small">${reg ? 'Hai già un account? <button class="linkbtn" onclick="UI.acctKeep(); UI.acctModal(\'in\')">Entra</button>'
        : 'Prima volta? <button class="linkbtn" id="a-new" onclick="UI.acctKeep(); UI.acctModal(\'up\')">Crea un account</button> · <button class="linkbtn" onclick="UI.acctReset()">Password dimenticata?</button>'}</p>`);
  },
  acctKeep() { const e = document.getElementById('a-email'); if (e) this.acctMail = e.value.trim(); },
  acctErr(t) { const e = document.getElementById('a-err'); if (e) { e.hidden = false; e.textContent = t; } const b = document.getElementById('a-go'); if (b) b.disabled = false; },
  async acctGo(mode) {
    const email = document.getElementById('a-email').value.trim(), pw = document.getElementById('a-pw').value;
    this.acctMail = email;
    const b = document.getElementById('a-go'); if (b) b.disabled = true;
    try { await (mode === 'up' ? Acct.signUp(email, pw) : Acct.signIn(email, pw)); }
    catch (e) { return this.acctErr(Acct.msg(e.message)); }
    this.closeModal();
    await Acct.sync(() => { this.render(); toast(S ? 'Da ora la partita si salva anche online.' : 'Fonda la tua agenzia: si salverà anche online.', 'good', mode === 'up' ? 'Account creato' : 'Sei dentro'); });
  },
  async acctReset() {
    const email = (document.getElementById('a-email') || {}).value;
    if (!email || !email.includes('@')) return this.acctErr('Scrivi qui sopra la tua email, poi tocca di nuovo "Password dimenticata?".');
    try { await Acct.resetPw(email.trim()); } catch (e) { if (!/EMAIL_NOT_FOUND/.test(e.message)) return this.acctErr(Acct.msg(e.message)); }
    this.closeModal(); toast('Se c\'è un account con questa email, ti arriva un messaggio per scegliere una password nuova. Guarda anche nella posta indesiderata.', 'info', 'Controlla la posta');
  },
  acctBox() {
    if (!Acct.enabled) return '';
    const u = Acct.user;
    if (!u) return `<div class="card savebox" id="set-acct"><b>Account</b>
      <span class="small muted">Entra per salvare la partita anche online e ritrovarla su ogni telefono.</span>
      <div class="actions">${FB.gClient ? `<button class="btn primary sm" onclick="Acct.google()">${ic('google')}Google</button>` : ''}<button class="btn ${FB.gClient ? '' : 'primary '}sm" onclick="UI.acctModal()">${ic('mail')}Email</button></div></div>`;
    return `<div class="card savebox" id="set-acct"><b>Account</b>
      <span class="small muted">Sei dentro come <b>${esc(u.email || 'giocatore Google')}</b>. La partita si salva anche online${u.dirty ? '; l\'ultima copia partirà appena c\'è internet' : ''}.</span>
      <div class="actions"><button class="btn sm" onclick="UI.acctSave()">Salva ora</button><button class="btn sm" onclick="Acct.signOut()">Esci</button></div>
      <button class="linkbtn small" onclick="UI.acctDelAsk()">Cancella l'account e la partita online</button></div>`;
  },
  async acctSave() { try { await Acct.push(); toast('Partita salvata online.', 'good', 'Fatto'); } catch (e) { toast(Acct.msg(e.message), 'bad', 'Non salvata'); } },
  acctDelAsk() {
    this.openModal(`<h3>Cancellare l'account?</h3><p>Spariscono l'account e la partita online. Quella su questo telefono resta.</p>
      <p class="bad small" id="a-err" hidden></p>
      <div class="actions"><button class="btn bad" id="a-go" onclick="UI.acctDel()">Sì, cancella</button><button class="btn" onclick="UI.closeModal()">No</button></div>`);
  },
  async acctDel() {
    const b = document.getElementById('a-go'); if (b) b.disabled = true;
    try { await Acct.remove(); } catch (e) { return this.acctErr(Acct.msg(e.message)); }
    toast('Account e partita online cancellati.', 'info', 'Fatto');
  },
  // la partita sul telefono e quella online sono diverse: decide chi gioca
  acctConflict(rem) {
    this.acctRem = rem;
    const when = t => t ? new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    this.openModal(`<h3>Due partite diverse</h3>
      <p class="small">Su questo telefono e online ci sono due partite diverse. Quale vuoi tenere? L'altra verrà sostituita.</p>
      <div class="card acct-pick"><b>Su questo telefono</b><span class="small">${esc(S.agency)} · stagione ${esc(seasonLabel())}${S.savedAt ? ' · ' + when(S.savedAt) : ''}</span>
        <button class="btn sm" id="a-local" onclick="UI.acctKeepLocal()">Tieni questa</button></div>
      <div class="card acct-pick"><b>Online</b><span class="small">${esc(rem.agency)} · stagione ${esc(rem.season)} · ${when(rem.t)}</span>
        <button class="btn primary sm" id="a-remote" onclick="UI.acctKeepRemote()">Tieni questa</button></div>`);
  },
  async acctKeepLocal() { this.closeModal(); try { await Acct.push(); toast('Hai tenuto la partita di questo telefono, ora è anche online.', 'good', 'Fatto'); } catch (e) { toast(Acct.msg(e.message), 'bad', 'Non salvata'); } },
  async acctKeepRemote() { this.closeModal(); try { await Acct.adopt(this.acctRem); } catch (e) { toast(Acct.msg(e.message), 'bad', 'Non caricata'); } },
  // Invito a installare l'app: solo nel browser del telefono, non quando è già installata
  installHint() {
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    let framed = true; try { framed = window.self !== window.top; } catch (e) { /* dentro un'altra pagina */ }
    if (standalone || framed || window.claude || !/^https?:/.test(location.protocol)) return '';
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    return `<div class="install"><b>${ic('phone')} Installa l'app</b><span>${ios
      ? 'In Safari tocca <b>Condividi</b> (il quadrato con la freccia) e poi <b>Aggiungi alla schermata Home</b>.'
      : 'Apri il menu del browser e scegli <b>Installa app</b> o <b>Aggiungi alla schermata Home</b>.'}
      Si aprirà a schermo intero e funzionerà anche senza internet.</span></div>`;
  },
  async doExport() { const r = await exportSave(); toast(r.msg, r.type, r.type === 'good' ? 'Salvataggio esportato' : undefined); this.render(); },
  async doCopyCode() { const r = await copySaveCode(); toast(r.msg, r.type, r.type === 'good' ? 'Codice copiato' : undefined); this.render(); },
  importModal() {
    this.openModal(`<h3>Carica un salvataggio</h3>
      <p class="small">Scegli il file che hai esportato, oppure incolla il codice copiato.${S ? ' <b>La partita di adesso verrà sostituita.</b>' : ''}</p>
      <label class="btn sm filebtn">Scegli il file<input type="file" accept=".json,application/json,text/plain" onchange="UI.importFile(this)" hidden></label>
      <textarea id="imp-code" rows="4" placeholder="Oppure incolla qui il codice (inizia con SAN1:)"></textarea>
      <p class="bad small" id="imp-err" hidden></p>
      <div class="actions"><button class="btn primary" onclick="UI.importCode()">Carica il codice</button><button class="btn" onclick="UI.closeModal()">Annulla</button></div>`);
  },
  async importFile(input) { const f = input.files && input.files[0]; if (f) this.importText(await f.text()); },
  importCode() { this.importText(document.getElementById('imp-code').value); },
  async importText(text) {
    const obj = await readSave(text), err = document.getElementById('imp-err');
    if (!obj) { if (err) { err.hidden = false; err.textContent = 'Questo non sembra un salvataggio di Hoop Agent. Controlla di aver copiato tutto il codice.'; } return; }
    const r = applyImport(obj); this.closeModal(); toast(r.msg, r.type, r.type === 'good' ? 'Partita caricata' : undefined);
  },
  start(f) { track('nuova-partita'); newGame(f.agency.value.trim(), f.agent.value.trim()); this.tab = 'home'; this.render(); window.scrollTo(0, 0); setTimeout(() => Tutorial.start(), 400); },

  /* ---------- Home ---------- */
  heroPlayer() {
    const cl = clients().filter(p => !p.retired);
    return cl.filter(p => p.team != null).sort((a, b) => b.salary - a.salary)[0] || cl.sort((a, b) => b.ovr - a.ovr)[0] || null;
  },
  // la home: il giocatore che schiaccia e sei caselle che portano dappertutto (scelta dell'utente del 26/12/2026)
  v_home(adv) {
    const cl = [...clients()].sort((a, b) => b.ovr - a.ovr), hp = this.heroPlayer(), hpT = hp && teamOf(hp);
    const net = weeklyNetIn(S.phase), pos = this.agencyRanking().findIndex(r => r.mine) + 1;
    const m = this.nextPick(), todo = S.inbox.length + S.offers.length + ((S.unlNew || []).length ? 1 : 0) + (S.spRes || []).length + this.hmTales().length;
    const tile = (id, on, art, t, s, n, cls = '') => `<button class="hm-t ${cls}" id="${id}" onclick="${on}"><span class="hm-a">${art}</span><span class="hm-l"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span>${n ? `<span class="hm-pip">${n}</span>` : ''}</button>`;
    return `<div class="hm-in">
      <div class="hero hm-hero">${heroSVG(hp).replace('<svg ', '<svg preserveAspectRatio="xMidYMin slice" ')}
        <div class="hero-txt" id="t-cash"><h1>${S.phase === 'reg' ? `${seasonLabel()} · sett. ${S.week}/${REG_WEEKS}` : phaseLabel()}</h1>
          <p>Reputazione ${repShow()}<span class="hm-w"> · ${pos}ª agenzia</span></p><p>Clienti ${cl.length}/${capacity()}<span class="hm-w"> · ${net >= 0 ? '+' : ''}${fmt$(net)} a sett.</span></p></div>
        ${hp ? `<button class="hero-tag" onclick="UI.player(${hp.id})"><b>${esc(hp.name)}</b>${hpT ? ` ${esc(hpT.name)}` : ''} ›</button>` : ''}
      </div>
      <div class="hm-2">
        ${tile('tab-clients', "UI.go('clients')", [0, 1].map(i => this.hmFig(cl[i])).join(''), 'Clienti', `${cl.length} su ${capacity()} posti`)}
        ${tile('tab-week', "UI.go('week')", this.hmNotes().map(([i, t, s, c]) => `<span class="hm-n"><i class="${c}">${ic(i)}</i><span><b>${t}</b><small>${s}</small></span></span>`).join(''), 'Settimana', S.phase === 'reg' ? `${S.week} di ${REG_WEEKS}` : phaseShort(), todo, 'ph')}
      </div>
      <div class="hm-4">
        ${tile('tab-market', "UI.go('market')", homeArt('cartella'), 'Mercato', '', this.chasedN())}
        ${tile('tab-league', "UI.go('league')", homeArt('coppa'), 'Lega')}
        ${tile('tab-staff', "UI.go('staff')", homeArt('chiavi'), 'Staff')}
        ${tile('t-goals', 'UI.goalsModal()', homeArt('medaglia'), 'Obiettivi')}
      </div></div>
      <div class="hm-bar"><div>
        <button class="next-move" id="t-next" onclick="${m[3]}"><span class="nm-ic">${ic(m[0])}</span><span class="nm-t"><small>Cosa fare ora</small><b>${m[3] === 'advance()' ? 'Tutto in ordine, vai avanti' : m[1]}</b></span><span class="go">›</span></button>
        ${adv}</div></div>`;
  },
  // figurina grande di un cliente sulla casella; senza cliente, il posto vuoto dell'album
  hmFig(p) {
    if (!p) return '<span class="hm-f no"><b>+</b><u>Libero</u></span>';
    const t = teamOf(p), last = p.name.split(' ').slice(1).filter(x => !/^(Jr\.?|Sr\.?|I{2,3}|IV)$/.test(x)).pop() || p.name;
    return `<span class="hm-f" style="--t1:${t ? t.color : p.school ? '#2f4a8a' : '#8b8778'}"><i class="t-${rarity(shownOvr(p))}">${shownOvr(p)}</i><span class="hm-v">${avatarSVG(p, 96)}</span><u${last.length > 9 ? ' class="lg"' : ''}>${esc(last)}</u></span>`;
  },
  // racconti arrivati da soli dopo una partita (Il Natale di...), non ancora letti: spariscono alla settimana dopo, quindi la home li segnala
  hmTales: () => (S.evDone || []).filter(d => !d.label),
  // le due notifiche più importanti sul telefono della casella Settimana
  hmNotes() {
    const L = [], cl = clients(), n = S.inbox.length, o = S.offers[0] && P(S.offers[0].pid), last = p => esc(p.name.split(' ').slice(1).join(' ') || p.name);
    const mood = cl.filter(p => p.tradeReq || p.team != null && moodTip(p)), play = cl.filter(p => p.team != null && !p.injury);
    if (n) L.push(['alert', n > 1 ? `${n} imprevisti` : 'Imprevisto', 'da decidere', 'r']);
    if (S.cash < 0) L.push(['coin', 'In rosso', 'rientra presto', 'r']);
    if (this.hmTales().length) L.push(['tree', 'Natale', 'com\'è andato', 'r']);
    if (o) L.push(['deal', S.offers.length > 1 ? `${S.offers.length} offerte` : 'Offerta', S.offers.length > 1 ? 'da leggere' : `per ${last(o)}`, 'r']);
    if ((S.spRes || []).length) L.push(['coin', 'Sponsor', 'ti ha risposto', 'r']);
    if ((S.unlNew || []).length) L.push(['star', 'Novità', 'da Coach Gigi', 'v']);
    if (poOn() && lgOpen()) L.push(['trophy', 'Playoff', S.po.champ != null ? 'finiti' : 'si gioca', 'v']);
    if (isXmas() && xmasOn()) L.push(['tree', 'Natale', 'si gioca', 'v']);
    if (mood.length) L.push(['heart', mood.length > 1 ? `${mood.length} scontenti` : 'Scontento', mood.length > 1 ? 'tra i clienti' : last(mood[0]), 'r']);
    if (S.phase === 'reg') L.push(['ball', 'Partite', play.length ? `${play.length} in campo` : 'nessuno gioca', 'g']);
    if (L.length < 2) L.push(['news', 'Notizie', 'dalla lega', 'g']);
    return L.slice(0, 2);
  },
  // tutto quello che succede: imprevisti, offerte, giocatori e notizie (era la Home fino alla v121)
  v_week() {
    const cl = clients();
    const stars = Math.round(S.rep / 20);
    const ranking = this.agencyRanking();
    const myPos = ranking.findIndex(r => r.mine) + 1;
    const netNow = weeklyNetIn(S.phase);
    const feed3 = S.news.slice(0, 3).map(n => this.newsItem(n)).join('');
    return `
      <button class="pv-back" onclick="UI.go('home')">‹ Home</button><h2 class="pg">Settimana</h2><p class="pg-sub">${seasonLabel()} · ${phaseLabel()}</p>
      <div class="chips">
        <div class="chip"><small>💰 Cassa</small><b class="${S.cash < 0 ? 'bad' : ''}">${fmt$(S.cash)}</b><span class="${netNow >= 0 ? 'good' : 'bad'}">${netNow >= 0 ? '+' : ''}${fmt$(netNow)}/sett.</span></div>
        <div class="chip"><small>Reputazione</small><b>${repShow()}</b><span class="stars">${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}</span></div>
        <div class="chip"><small>👥 Clienti</small><b>${cl.length} / ${capacity()}</b><span class="muted">${myPos}ª agenzia</span></div>
      </div>

      ${S.cash < 0 ? `<div class="debt-box">${ic('alert')}<div><b>Sei in rosso di ${fmt$(-S.cash)}</b>
        <span>${S.debtWeeks ? `Hai ${4 - S.debtWeeks} settiman${4 - S.debtWeeks > 1 ? 'e' : 'a'} per rientrare, poi ti ritirano la licenza.` : 'Se resti in rosso per 4 settimane ti ritirano la licenza.'}</span>
        ${S.loan ? `<span>Hai già un prestito in corso: la banca non ti dà altro.</span>` : `<button class="btn primary sm" onclick="UI.loanModal()">Chiedi un prestito</button>`}</div></div>` : ''}
      ${this.unlCard()}
      ${this.nextMove()}
      ${this.moodCards()}
      <div id="t-ev">
      ${poOn() && lgOpen() ? this.poHomeCard() : ''}
      ${isXmas() && xmasOn() ? this.xmasCard() : ''}
      <section class="box"><div class="box-h"><h2>Questa settimana</h2>${S.inbox.length ? `<span class="pill warn">${S.inbox.length} da decidere</span>` : ''}</div>
      ${(S.spRes || []).length ? `<div class="evs">${this.spCards()}</div>` : ''}
      ${S.inbox.length || (S.evDone || []).length ? `<div class="evs">${[...S.inbox, ...(S.evDone || [])].sort((a, b) => a.id - b.id).map(e => e.label != null ? this.evResCard(e) : this.eventCard(e)).join('')}</div>`
        : (S.spRes || []).length ? '' : `<div class="ev calm"><div class="ev-top"><div class="ev-ico">${ic('ball')}</div><div><h3>Settimana tranquilla</h3><p>${CALM[S.turn % CALM.length]} Premi <b>${{ fa: 'Avanza settimana', reg: 'Gioca settimana', po: 'Vai ai playoff', draft: 'Vai al Draft' }[S.phase]}</b> per andare avanti.</p></div></div></div>`}
      </section>
      </div>

      ${S.offers.length ? `<section class="box"><div class="box-h"><h2>Trattative aperte</h2></div><div class="rowlist">${[...new Set(S.offers.map(o => o.pid))].map(pid => {
        const p = P(pid), n = S.offers.filter(o => o.pid === pid).length;
        return `<button class="row" onclick="UI.negotiation(${pid})">${avatarSVG(p, 36)}<span class="row-t"><b>${esc(p.name)}</b><small>${n} offert${n > 1 ? 'e' : 'a'}${S.offers.some(o => o.pid === pid && o.ext) ? ' · rinnovo' : ''}</small></span><span class="go">Negozia ›</span></button>`;
      }).join('')}</div></section>` : ''}

      <section class="box" id="t-pls"><div class="box-h"><h2>I tuoi giocatori</h2><a href="#" onclick="UI.go('clients');return false">Tutti ›</a></div>
        <div class="rowlist">${[...cl].sort((a, b) => (b.team != null) - (a.team != null) || b.salary - a.salary || b.ovr - a.ovr).map(p => this.clientRow(p)).join('')}</div>
        ${cl.length < capacity() ? `<button class="btn add-row" onclick="UI.go('market')">＋ Trova un nuovo cliente</button>` : ''}</section>

      <section class="box"><div class="box-h"><h2>Dalla lega</h2><a href="#" onclick="UI.newsModal();return false">Tutte ›</a></div>
        <div class="feed">${feed3}</div></section>

      <div class="tiles">
        ${S.chal ? this.tile('target', 'Sfide della stagione', `${S.chal.list.filter(c => c.done).length} su ${S.chal.list.length} completate`, 'UI.chalModal()', 't-chal') : ''}
        ${this.tile('medal', 'Obiettivi', `${Object.keys(S.goals).length} su ${GOALS.length}`, 'UI.goalsModal()')}
        ${S.history.length ? this.tile('chart', 'Storico stagioni', `${S.history.length} giocat${S.history.length > 1 ? 'e' : 'a'}`, 'UI.historyModal()') : ''}
        ${this.tile('gear', 'Impostazioni', 'Salvataggio, risultati, tutorial', 'UI.settingsModal()')}
        ${this.tile('chat', 'Dai un parere', 'Due minuti per migliorarlo', 'openFeedback()')}
      </div>`;
  },
  tile(icon, label, sub, onclick, id = '') {
    return `<button class="tile" ${id ? `id="${id}"` : ''} onclick="${onclick}"><span class="tile-ic">${ic(icon)}</span><span class="tile-t"><b>${label}</b><small>${sub}</small></span><span class="go">›</span></button>`;
  },
  newsModal() {
    this.openModal(`<h3>Dalla lega</h3><div class="feed">${S.news.slice(0, 40).map(n => this.newsItem(n)).join('')}</div>`);
  },
  newsItem(n) {
    const m = n.text.match(/^(\p{Extended_Pictographic}️?)\s*/u);
    return `<div class="item ${n.cls}"><i>${ic(m ? emoIcon(m[1]) : 'ball')}</i><div>${m ? n.text.slice(m[0].length) : n.text}<small>${esc(n.when)}</small></div></div>`;
  },
  chalModal() {
    this.openModal(`<h3>Sfide della stagione</h3><p class="small muted">Premio di ${fmt$(chalReward().cash * 1000)} e +${chalReward().rep} reputazione per ognuna${S.chal.list.some(c => c.big) ? ', di più per quella speciale' : ''}.</p>
      <div class="chals">${S.chal.list.map(c => `<div class="chal ${c.done ? 'done' : c.failed ? 'failed' : ''}"><b>${esc(CHAL_TYPES[c.id].t(c.n))}</b><small>${c.big && !c.done ? `Premio speciale: ${fmt$(CHAL_BIG.cash * 1000)} e +${CHAL_BIG.rep} reputazione · ` : ''}${esc(chalProgressTxt(c))}</small></div>`).join('')}</div>`);
  },
  goalsModal() {
    const long = unl('traguardi'), G = GOALS.filter(([k]) => !LONG_GOALS.has(k) || long || S.goals[k]), a = ag();
    const row = ([k, l]) => `<div class="goal ${S.goals[k] ? 'done' : ''}"><span class="gi">${S.goals[k] ? ic('check') : '<i class="box"></i>'}</span>
        <span class="gt"><b>${esc(l)}</b><small>${S.goals[k] ? `Ricompensa ottenuta (${S.goals[k]}): ` : '🎁 '}${esc(rewardText(GOAL_REWARDS[k]))}</small></span></div>`;
    const done = G.filter(([k]) => S.goals[k]).length;
    this.openModal(`<h3>Obiettivi</h3><p class="small muted">${done} raggiunti su ${G.length}. Ognuno ha la sua ricompensa.</p>
      <div class="goals">${G.filter(([k]) => !LONG_GOALS.has(k)).map(row).join('')}</div>
      ${long ? `<h3 style="margin-top:16px">Traguardi da leggenda</h3><div class="goals">${G.filter(([k]) => LONG_GOALS.has(k)).map(row).join('')}</div>
      <h3 style="margin-top:16px">Hall of Fame dell'agenzia</h3>
      ${a.hof.length ? `<div class="goals">${a.hof.map(h => `<div class="goal done"><span class="gi">${ic('crown')}</span><span class="gt"><b>${esc(h.name)}</b><small>${h.pos} · ritirato nel ${h.season} · ${h.titles} titoli, ${h.allstar} All-Star, ${h.mvp} MVP</small></span></div>`).join('')}</div>`
        : '<p class="small muted">Ci entra chi chiude la carriera con te dopo almeno 3 All-Star, un MVP o 2 titoli.</p>'}
      <h3 style="margin-top:16px">Record dell'agenzia</h3>
      <div class="goals">${AG_RECORDS.map(([k, l, f]) => `<div class="goal"><span class="gi">${ic('medal')}</span><span class="gt"><b>${esc(l)}: ${a.best[k] ? f(a.best[k].v) : '-'}</b><small>${a.best[k] ? `stagione ${a.best[k].season}` : 'ancora nessuno'}</small></span></div>`).join('')}
        <div class="goal"><span class="gi">${ic('trophy')}</span><span class="gt"><b>Stagioni con un cliente campione: ${a.titles.length}</b><small>MVP dei tuoi clienti: ${a.mvps}</small></span></div></div>` : ''}`);
  },
  historyModal() {
    this.openModal(`<h3>Storico stagioni</h3><div class="tbl-wrap"><table><tr><th>Stagione</th><th class="num">Entrate</th><th class="num">Spese</th><th class="num">Clienti</th><th class="num">Rep.</th></tr>
        ${S.history.map(h => `<tr><td>${h.season}</td><td class="num good">${fmt$(h.income)}</td><td class="num bad">${fmt$(h.expense)}</td><td class="num">${h.clients}</td><td class="num">${h.rep.toFixed(1)}</td></tr>`).join('')}</table></div>`);
  },
  settingsModal() {
    this.openModal(`<h3>Impostazioni</h3>
      <div class="settings">
        <label class="switch-row" for="set-games">
          <span><b>Risultati delle partite</b><small>Dopo ogni settimana mostra le partite dei tuoi giocatori, con statistiche e voto.</small></span>
          <input type="checkbox" id="set-games" class="switch" ${S.showGames !== false ? 'checked' : ''} onchange="UI.setGames(this.checked)">
        </label>
        <label class="switch-row" for="set-cup">
          <span><b>Final Four da guardare</b><small>A fine stagione segui semifinali e finale della ${EU_CUP} in diretta. Spenta, vedi solo com'è andata.</small></span>
          <input type="checkbox" id="set-cup" class="switch" ${S.watchCup !== false ? 'checked' : ''} onchange="UI.setCup(this.checked)">
        </label>
      </div>
      ${this.acctBox()}
      <div class="card savebox"><b>Il tuo salvataggio</b>
        <span class="small muted">${Acct.user ? 'Oltre che online, puoi tenerne una copia in un file o in un codice.' : 'La partita è salvata solo su questo dispositivo, e Safari a volte cancella i dati dei siti che non apri da un po\'. Esportala ogni tanto: con il file (o il codice) la riprendi anche su un altro telefono.'}${S.lastExport != null ? ` Ultima esportazione: stagione ${S.lastExport}-${String(S.lastExport + 1).slice(2)}.` : ''}</span>
        <div class="actions"><button class="btn primary sm" onclick="UI.doExport()">Esporta file</button><button class="btn sm" onclick="UI.doCopyCode()">Copia codice</button><button class="btn sm" onclick="UI.importModal()">Importa</button></div></div>
      <div class="card savebox"><b>Ti piace il gioco? Cosa cambieresti?</b>
        <span class="small muted">È ancora in prova: ogni parere aiuta a migliorarlo. Bastano due minuti.</span>
        <div class="actions"><button class="btn primary sm" onclick="openFeedback()">Dai un parere</button></div></div>
      <p class="small muted">Il gioco conta le visite in forma anonima, senza cookie e senza dati personali, solo per sapere quante persone lo provano e quante ci tornano.</p>
      <p style="margin-top:20px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" onclick="UI.closeModal();Tutorial.start()">❓ Rivedi il tutorial</button><button class="btn bad sm" onclick="UI.reset()">Ricomincia da capo</button></p>`);
  },
  eventCard(e) {
    const def = EVENTS.find(x => x.id === e.ev);
    const p = e.pid != null ? P(e.pid) : null;
    if (!def) return '';
    return `<div class="ev ${e.rare ? 'rare' : ''}">${e.rare ? '<div class="rare-tag">Colpo di scena</div>' : ''}
      <div class="ev-top">${p ? `<div class="ev-av">${avatarSVG(p, 54)}<span>${ic(emoIcon(e.ico))}</span></div>` : `<div class="ev-ico">${ic(emoIcon(e.ico))}</div>`}
        <div><h3>${esc(e.title)}</h3><p>${esc(e.text)}</p>${def.trait && TRAITS[def.trait] ? `<span class="trait why">Succede perché è ${TRAITS[def.trait].label.toLowerCase()}</span>` : ''}</div></div>
      <div class="choices">${def.choices.map((ch, i) => {
        return `<button onclick="resolveEvent(${e.id}, ${i})">${esc(chLabel(ch, e))}<small>${esc(choiceHint(ch, e, p))}</small></button>`;
      }).join('')}</div></div>`;
  },
  // Com'è andato un imprevisto: resta al suo posto in Home con la scelta fatta, il racconto e gli effetti
  evResCard(r) {
    const p = r.pid != null ? P(r.pid) : null, a = r.after, tag = r.good === true ? 'ok' : r.good === false ? 'ko' : '';
    return `<div class="ev ev-res ${tag} ${r.rare ? 'rare' : ''}">
      <div class="ev-top">${p ? `<div class="ev-av">${avatarSVG(p, 54)}<span>${ic(emoIcon(r.ico))}</span></div>` : `<div class="ev-ico">${ic(emoIcon(r.ico))}</div>`}
        <div><span class="res-tag">${tag === 'ok' ? 'È andata bene' : tag === 'ko' ? 'È andata male' : 'Fatto'}</span><h3>${esc(r.title)}</h3>
        ${r.label ? `<p class="res-ch">Hai scelto: <b>${esc(r.label)}</b></p>` : ''}</div></div>
      ${r.story ? `<p class="res-story">${esc(r.story)}</p>` : ''}
      ${a ? `<p class="res-story"><b>${esc(a.title)}</b> ${a.text}</p>` : ''}
      ${r.fx ? `<p class="res-fx">${esc(r.fx)}</p>` : ''}
      ${r.risk ? `<p class="res-fx res-risk">${esc(r.risk)}</p>` : ''}
      <div class="actions">${a ? `<button class="btn primary sm" id="ev-go" onclick="UI.player(${a.pid})">Vai al giocatore</button>` : ''}<button class="btn sm ${a ? '' : 'primary'}" onclick="UI.evSeen(${r.id})">Ho capito</button></div></div>`;
  },
  // le partite di Natale: prima della settimana con chi gioca, dopo con i risultati
  xmasRows() {
    const av = tid => clients().filter(p => p.team === tid).sort((a, b) => b.ovr - a.ovr).slice(0, 2).map(p => avatarSVG(p, 28)).join('');
    const side = (tid, me, us, them) => `<span class="nat-t ${me ? 'mine' : ''} ${us > them ? 'w' : ''}">${av(tid)}<b>${esc(S.teams[tid].name)}</b></span>`;
    const has = tid => clients().some(p => p.team === tid);
    return S.xmas.games.map(g => `<div class="nat-g">${side(g.h, has(g.h), g.sh, g.sa)}<i>${g.sh != null ? `${g.sh}-${g.sa}` : 'vs'}</i>${side(g.a, has(g.a), g.sa, g.sh)}</div>`).join('');
  },
  xmasCard() {
    const mine = clients().filter(p => p.team != null && xmasTeam(p.team)), fit = mine.filter(p => !p.injury);
    const names = fit.map(p => `<b>${esc(p.name)}</b>`).join(', ').replace(/, ([^,]*)$/, ' e $1');
    return `<section class="box nat-box"><div class="box-h"><h2>${ic('tree')} Partite di Natale</h2></div>${this.xmasRows()}
      <p>${fit.length ? `${names} ${fit.length > 1 ? 'giocano' : 'gioca'} il 25, con tutto il mondo sul divano a guardare.` : mine.length ? 'La squadra di un tuo cliente gioca il 25, ma lui è infortunato e guarda dalla panchina.' : 'Quest\'anno nessuno dei tuoi in campo: a Natale giocano solo le squadre che la TV vuole vedere.'}</p></section>`;
  },
  evSeen(id) { S.evDone = (S.evDone || []).filter(x => x.id !== id); save(); this.render(); },
  agencyRanking() {
    const tot = {}; RIVALS.forEach(r => tot[r] = 0);
    let mine = 0;
    for (const p of Object.values(S.players)) {
      if (p.team == null) continue;
      if (isClient(p)) mine += p.salary; else if (p.agency && tot[p.agency] != null) tot[p.agency] += p.salary;
    }
    const rows = RIVALS.map(r => ({ name: r, sal: tot[r] }));
    rows.push({ name: S.agency, sal: mine, mine: true });
    return rows.sort((a, b) => b.sal - a.sal);
  },

  /* ---------- Clienti ---------- */
  /* ---------- Caselle e figurine (stile album) ---------- */
  // Ogni scheda mostra prima poche caselle per tema; toccandone una si apre la sua schermata (UI.sub[scheda]).
  sub: {},
  open(tab, k) { this.sub[tab] = k; this.render(); window.scrollTo(0, 0); },
  casella(o) {
    return `<button class="al-tile${o.wide ? ' wide' : ''}" ${o.id ? `id="${o.id}"` : ''} style="--c:${o.c}" onclick="${o.on}">${o.wide ? ic(o.ic)
      : `<span class="band">${ic(o.ic)}${o.n != null ? `<span class="n">${o.n}</span>` : ''}</span>`}${o.wide ? `<span class="wt"><b>${o.t}</b><small>${o.s}</small></span>${o.n != null ? `<span class="wn">${o.n}</span>` : ''}`
      : `<b>${o.t}</b><small>${o.s}</small>`}${o.pip ? `<span class="al-pip">${o.pip}</span>` : ''}</button>`;
  },
  caselle(list) {
    const l = list.filter(Boolean);
    return `<div class="al-grid">${l.map((o, i) => this.casella(i === l.length - 1 && l.filter(x => !x.wide).length % 2 && !o.wide ? { ...o, wide: true } : o)).join('')}</div>`;
  },
  backBar(tab, label) { return `<button class="pv-back" onclick="UI.open('${tab}', null)">‹ ${label}</button>`; },
  figura(p, mode) {
    const t = teamOf(p), ex = exact(p), o = shownOvr(p), tier = ex ? rarity(o) : 'cov';
    const t1 = t ? t.color : p.school ? '#2f4a8a' : '#8b8778';
    const t2 = t ? (t.color2.toLowerCase() === '#ffffff' ? '#f5f1e6' : t.color2) : p.school ? '#ffd23f' : '#cfc9b8';
    const where = t ? esc(teamName(t)) : p.school ? esc(p.school) : 'Senza squadra';
    const tags = [];
    let foot;
    if (mode === 'client') {
      const n = S.offers.filter(x => x.pid === p.id).length;
      if (n) tags.push(['hot', `${n} offert${n > 1 ? 'e' : 'a'}`]);
      if (p.tradeReq) tags.push(['bad', 'vuole essere ceduto']);
      if (p.injury) tags.push(['bad', `fermo ${p.injury} sett.`]);
      const prom = (p.promises || []).length;
      if (prom) tags.push(['', `${prom} promess${prom > 1 ? 'e' : 'a'}`]);
      if (t) { const m = moodOf(happiness(p).tot); foot = `<span class="ag mood-${m[2]}">${m[1]}</span>`; }
      else foot = `<span class="ag riv">${p.school ? 'Draft ' + projTxt(p) : 'Cerca squadra'}</span>`;
    } else if (mode === 'award') foot = `<span class="ag ${isClient(p) ? '' : 'riv'}">${isClient(p) ? 'Tuo cliente' : p.agency ? esc(p.agency) : 'Nessun agente'}</span>`;
    else {
      const dl = p.rivalDeadline != null && !p.agency ? p.rivalDeadline - S.turn : null;
      if (dl != null) tags.push(['bad', `${esc(p.rivalWho || 'un rivale')}: ${rivalStage(p)[0]}`]);
      if (!ex && p.intelPot != null) tags.push(['', 'soffiata sul potenziale']);
      if (p.bondTip) tags.push(['hot', 'vuole essere seguito']);
      if (lgLocked(p)) tags.push(['bad', `${ic('lock')}lega americana`]);
      else if (repNeeded(p) > S.rep) tags.push(openChance(p) ? ['', `vuole reputazione ${repNeeded(p)}`] : ['bad', `${ic('lock')}reputazione ${repNeeded(p)}`]);
      foot = `<span class="ag ${p.agency ? 'riv' : ''}">${p.agency ? esc(p.agency) : 'Nessun agente'}</span>`;
    }
    const open = mode === 'offers' ? `UI.negotiation(${p.id})` : `UI.player(${p.id})`;
    const locked = mode !== 'client' && mode !== 'offers' && mode !== 'award' && !isClient(p) && openChance(p) === 0;
    // figurina cromata (scelta dell'utente del 21/12/2026): cornice di metallo secondo la valutazione, numero di maglia dietro
    const holo = ['rubino', 'diamante', 'opale'].includes(tier);
    return `<button class="fg t-${tier}${locked ? ' locked' : ''}" style="--t1:${t1};--t2:${t2}" onclick="${open}"><span class="in">
      <span class="ph"><span class="big">${p.num ?? ''}</span>${holo ? '<span class="holo"></span>' : ''}${portraitSVG(p)}<span class="bo"><b>${ex ? '' : '~'}${o}</b><small>${p.pos}</small></span>${p.dev && p.dev.season === S.season && mode === 'client' ? `<span class="dv ${p.dev.d > 0 ? 'up' : 'down'}">${p.dev.d > 0 ? '↑' : '↓'}${Math.abs(p.dev.d)}</span>` : ''}</span>
      <span class="pl"></span><span class="nm">${esc(p.name)}</span>
      <span class="row"><span class="tm">${p.age} anni<br>${where}</span><span class="pt"><small>POT</small><b>${ex ? '' : '~'}${shownPot(p)}</b></span></span>
      ${p.school && mode !== 'client' ? `<span class="bond" title="Legame"><i style="width:${p.bond || 0}%"></i></span>` : ''}
      ${foot}${tags.length ? `<span class="tg">${tags.slice(0, 2).map(([c, x]) => `<i class="${c}">${x}</i>`).join('')}</span>` : ''}</span></button>`;
  },
  figure(list, tab, key, empty, mode) {
    if (!list.length) return `<div class="card muted">${empty}</div>`;
    const show = this.mkMore[tab + ':' + key] || 12;
    // durante una missione il giocatore scelto da Coach Gigi sta sempre in cima
    if (Mission.on && list.some(p => p.id === Mission.pid)) list = [P(Mission.pid), ...list.filter(p => p.id !== Mission.pid)];
    return `<div class="al-cards">${list.slice(0, show).map(p => this.figura(p, mode)).join('')}</div>
      ${list.length > show ? `<button class="btn add-row" onclick="UI.mkMore['${tab}:${key}']=${show + 12};UI.render()">Mostra altri (${list.length - show})</button>` : ''}`;
  },

  // le novità appena sbloccate, raccontate da Coach Gigi
  unlCard() {
    const list = (S.unlNew || []).map(k => UNLOCKS.find(u => u.k === k)).filter(Boolean);
    if (!list.length) return '';
    return `<div class="gigi-new"><span class="gn-coach">${COACH_SVG}</span><div class="gn-txt"><small>Coach Gigi · ${list.length > 1 ? 'novità' : 'una novità'}</small>
      ${list.map(u => `<b>${u.h}</b><p>${u.x}</p>`).join('')}<button class="btn sm primary" onclick="UI.unlSeen()">Ho capito</button></div></div>`;
  },
  unlSeen() { S.unlNew = []; save(); this.render(); },
  // la prossima mossa sensata, per chi non sa da dove cominciare
  nextMove() { const m = this.nextPick(); return `<button class="next-move" id="t-next" onclick="${m[3]}"><span class="nm-ic">${ic(m[0])}</span><span class="nm-t"><small>Cosa fare ora</small><b>${m[1]}</b><span>${m[2]}</span></span><span class="go">›</span></button>`; },
  nextPick() {
    const cl = clients(), adv = { fa: 'Avanza settimana', reg: 'Gioca settimana', po: lgOpen() ? 'Vai ai playoff' : 'Chiudi la stagione', draft: lgOpen() ? 'Vai al Draft' : 'Vai all\'estate' }[S.phase];
    const offer = S.offers[0] && P(S.offers[0].pid), unhappy = cl.find(p => p.tradeReq);
    const all = Object.values(S.players).filter(p => !p.retired && !isClient(p));
    const star = S.euStar && wantsYou(P(S.euStar.pid)) && canMeet(P(S.euStar.pid)) ? P(S.euStar.pid) : all.find(p => wantsYou(p) && p.school && canMeet(p)) || null;
    const chased = all.find(p => p.school && (p.bond || 0) >= 30 && p.rivalDeadline != null && !p.agency && canMeet(p));
    const toScout = scoutTip();
    const big = S.chal && S.chal.list.find(c => c.big && !c.done);
    const bigSp = big && S.cash >= 10000 && cl.filter(p => !p.school && p.ovr >= 62 && p.sponsors.length < 4 && S.turn - (p.lastSponsorTry ?? -99) >= 4).sort((a, b) => b.ovr - a.ovr)[0];
    let m;
    if (S.inbox.length) m = ['alert', S.inbox.length > 1 ? `Decidi i ${S.inbox.length} imprevisti` : "Decidi l'imprevisto", 'Prima di andare avanti devi scegliere cosa fare', 'UI.focusEvents()'];
    else if (S.cash < 0) m = ['coin', 'Sei in rosso', 'Chiedi un prestito o trova clienti più ricchi', 'UI.loanModal()'];
    else if (offer) m = ['deal', `Leggi l'offerta per ${esc(offer.name)}`, 'Una squadra lo vuole: tratta stipendio e anni', `UI.negotiation(${offer.id})`];
    else if (cl.find(p => svOpen(p) && p.twin == null && !S.offers.some(o => o.pid === p.id))) { const f = cl.find(p => svOpen(p) && p.twin == null && !S.offers.some(o => o.pid === p.id)); m = ['search', `Cerca una squadra per ${esc(f.name)}`, 'Senti fino a 5 squadre e guarda chi è interessato', `UI.player(${f.id})`]; }
    else if (unhappy) m = ['alert', `${esc(unhappy.name)} vuole essere ceduto`, prefOf(unhappy) === 'europa' && buyoutable(unhappy) ? (buyoutWhyNot(unhappy) ? 'Vuole l\'Europa: potrà tornarci in estate' : 'Vuole l\'Europa: può rescindere e tornarci') : tradeWhyNot(unhappy) ? 'Per ora non si può scambiare: rendilo più contento' : 'Proponi uno scambio o rendilo più contento', `UI.player(${unhappy.id})`];
    else if (star) m = ['star', star.school ? `Incontra ${esc(star.name)}` : `${esc(star.name)} vuole lavorare con te`, star.school ? 'Il ragazzo scoperto dal tuo scout ti aspetta' : 'Una stella europea ti ha cercato: incontralo', `UI.player(${star.id})`];
    else if (chased) m = ['target', `Un rivale vuole ${esc(chased.name)}`, 'Coltiva il legame prima che firmi con loro', `UI.player(${chased.id})`];
    else if (presTeams().some(id => presTodo(id))) { const id = presTeams().find(x => presTodo(x)), d = presTodo(id); m = ['crown', d.t, d.s, `UI.presGo('${d.v}',${id})`]; }
    else if (!cl.length || cl.length < capacity() && S.turn < 4) m = ['users', 'Trova un nuovo cliente', 'Nel Mercato gli svincolati firmano subito', "UI.go('market');UI.open('market','fa')"];
    else if (bigSp) m = ['star', `Sfida: trova uno sponsor a ${esc(bigSp.name)}`, `Premio speciale: ${fmt$(CHAL_BIG.cash * 1000)} e +${CHAL_BIG.rep} reputazione`, `UI.player(${bigSp.id})`];
    else if (cl.length < capacity() && toScout && S.phase !== 'draft') m = ['eye', `Osserva ${esc(toScout.name)}`, 'È alla tua portata: scopri quanto vale davvero', `UI.player(${toScout.id})`];
    else if (cl.length < capacity()) m = ['users', 'Hai ancora posti in agenzia', 'Cerca un cliente nel Mercato', "UI.go('market')"];
    else if (officeTip()) m = ['building', 'Amplia gli uffici', `L'agenzia è piena: più posti per nuovi clienti (${fmt$(upgradeCost(S.staff.office, 'office'))})`, "UI.go('staff');UI.open('staff','str')"];
    else m = ['play', adv, 'Tutto in ordine: fai passare la settimana', 'advance()'];
    return m;
  },
  // ordine dei clienti, scelto da chi gioca e ricordato nella partita
  CL_SORT: {
    ovr: ['valutazione', () => 0], pos: ['ruolo', (a, b) => POS_LIST.indexOf(a.pos) - POS_LIST.indexOf(b.pos)], pot: ['potenziale', (a, b) => b.pot - a.pot],
    age: ['più giovani', (a, b) => a.age - b.age], sal: ['stipendio', (a, b) => (b.team != null ? b.salary : 0) - (a.team != null ? a.salary : 0)],
    end: ['contratto in scadenza', (a, b) => (a.team != null ? a.years : 99) - (b.team != null ? b.years : 99)], rel: ['rapporto più basso', (a, b) => a.morale - b.morale],
  },
  clSort(k) { S.clSort = k; save(); this.render(); },
  clList(list, v) {
    const mode = v === 'offers' ? 'offers' : 'client', k = this.CL_SORT[S.clSort] ? S.clSort : 'ovr', none = 'Nessuno, per ora.';
    if (list.length < 2) return this.figure(list, 'clients', v, none, mode);
    const l = [...list].sort((a, b) => this.CL_SORT[k][1](a, b) || b.ovr - a.ovr);
    return `<div class="cl-sort">${dropdown('cl-sort', Object.entries(this.CL_SORT).map(([x, [t]]) => [x, t]), k, { on: 'UI.clSort(this.value)', label: 'Ordina i clienti:', pre: 'Ordina: ' })}</div>
      ${k === 'pos' ? POS_LIST.map(pos => [pos, l.filter(p => p.pos === pos)]).filter(([, ps]) => ps.length).map(([pos, ps]) => `<h3 class="tt cl-pos">${POS_NAME[pos][0].toUpperCase() + POS_NAME[pos].slice(1)}</h3>${this.figure(ps, 'clients', v + pos, none, mode)}`).join('')
        : this.figure(l, 'clients', v, none, mode)}`;
  },
  v_clients() {
    const cl = clients().sort((a, b) => b.ovr - a.ovr);
    if (!cl.length) return `<h2 class="pg">I tuoi clienti</h2><div class="card">Non hai ancora clienti. Vai al <a href="#" onclick="UI.go('market');return false">Mercato</a> per trovarne uno.</div>`;
    const unhappy = p => p.team != null && (p.tradeReq || moodOf(happiness(p).tot)[2] === 'bad');
    const G = {
      all: cl, offers: cl.filter(p => S.offers.some(o => o.pid === p.id)), unhappy: cl.filter(unhappy),
      team: cl.filter(p => p.team != null), free: cl.filter(p => p.team == null && !p.school), school: cl.filter(p => p.school),
    };
    const T = {
      all: ['users', 'Tutti i clienti', `${cl.length} su ${capacity()} posti in agenzia`, '#4b2c83'],
      offers: ['deal', 'Offerte da leggere', 'Squadre che vogliono un tuo cliente', '#ff5a36'],
      unhappy: ['alert', 'Da accontentare', 'Clienti scontenti o che vogliono cambiare', '#1d1530'],
      team: ['ball', 'In squadra', 'Sotto contratto con una squadra', '#f2b705'],
      free: ['search', 'Senza squadra', 'Aspettano un contratto', '#19a39b'],
      school: ['cap', 'Prospetti', 'Ragazzi che aspettano il Draft', '#4b2c83'],
    };
    const v = this.sub.clients;
    if (v === 'map') return `${this.backBar('clients', 'Clienti')}${this.v_map()}`;
    if (v && T[v]) {
      const [, l, s] = T[v];
      return `${this.backBar('clients', 'Clienti')}<h2 class="pg">${l}</h2><p class="pg-sub">${s}${v === 'offers' ? ' · tocca per trattare' : ''}</p>
        ${this.clList(G[v], v)}`;
    }
    const c = k => { const [i, l, s, col] = T[k]; return ({ id: 't-cl-' + k, ic: i, t: l, s, c: col, n: G[k].length, on: `UI.open('clients','${k}')`,
      pip: (k === 'offers' || k === 'unhappy') && G[k].length ? G[k].length : 0 }); };
    return `<h2 class="pg">I tuoi clienti</h2><p class="pg-sub">${cl.length} su ${capacity()} posti in agenzia.</p>
      ${this.caselle([...['all', 'offers', 'unhappy', 'team', 'free', 'school'].filter(k => k === 'all' || k === 'offers' || G[k].length).map(c),
        { id: 't-cl-map', ic: 'globe', t: 'Mappa dei clienti', s: 'Dove giocano e da dove vengono', c: '#2a6fdb', on: "UI.open('clients','map')" }])}`;
  },
  mapMode: 'play', mapView: 'W', mapSel: null, mapNow: null,
  v_map() {
    const mode = this.mapMode, cl = clients();
    if (mode === 'from' && this.mapView === 'US') this.mapView = 'W';
    const view = this.mapView, us = view === 'US', sel = this.mapSel;
    // raggruppa i clienti per paese, Stato e città
    const by = {}, byCity = {}, free = [], college = [];
    for (const p of cl) {
      const s = mapSpot(p, mode);
      if (!s) { free.push(p); continue; }
      const k = us ? s.st : s.c;
      if (us && s.c !== 'USA') continue;
      if (!k) { if (us) college.push(p); continue; }
      (by[k] = by[k] || []).push(p);
      if (s.city && !us) (byCity[s.city] = byCity[s.city] || { c: s.c, ps: [] }).ps.push(p);
    }
    const best = ps => rarity(Math.max(...ps.map(p => shownOvr(p))));
    const shapes = us ? MAP_US : MAP_WORLD, W0 = MAP_VB[view] || MAP_VB.W;
    const selShape = sel && shapes.find(s => s[0] === sel);
    const vb = selShape ? mapFit(mapBox((us ? 'us:' : '') + sel, selShape[1]), 1.6, us ? 170 : 55) : W0;
    const from = this.mapNow && this.mapNow.us === us ? this.mapNow.vb : vb;
    this.mapNow = { us, vb };
    const zoom = vb[2] / (us ? 985 : 1000), R = Math.max(vb[2] * (selShape || view === 'EU' ? 0.03 : us ? 0.024 : 0.021), 0.1);
    const fill = k => by[k] ? `url(#mg-${best(by[k])})` : '#fbecc6';
    const paths = [...shapes].sort((a, b) => (a[0] === sel) - (b[0] === sel)).map(([k, d]) => `<path d="${d}" data-k="${k}" fill="${fill(k)}" class="${by[k] ? 'has' : ''}${k && k === sel ? ' sel' : ''}"/>`).join('');
    // i bollini: per città quando guardi l'Europa da vicino, altrimenti per paese o Stato
    const cityMode = !us && mode === 'play' && (view === 'EU' || (sel && EU_LEAGUES.some(([lg]) => EU_NAT[lg] === sel)));
    let spots = [];
    const cities = cityMode ? Object.entries(byCity).filter(([c]) => MAP_CITY[c]) : [];
    for (const [c, o] of cities) spots.push({ x: MAP_CITY[c][0], y: MAP_CITY[c][1], n: o.ps.length, k: o.c });
    for (const [k, ps] of Object.entries(by)) {
      const n = ps.length - cities.filter(([, o]) => o.c === k).reduce((a, [, o]) => a + o.ps.length, 0);
      const at = us ? (MAP_US.find(s => s[0] === k) || []).slice(2, 4) : MAP_LBL[k];
      if (n > 0 && at && at.length) spots.push({ x: at[0], y: at[1], n, k });
    }
    // bollini troppo vicini diventano uno solo
    const merged = [];
    for (const s of spots.sort((a, b) => b.n - a.n)) {
      const m = merged.find(o => Math.hypot(o.x - s.x, o.y - s.y) < R * 1.7);
      if (m) m.n += s.n; else merged.push({ ...s });
    }
    const badges = merged.map(s => `<g class="mp-b" data-k="${s.k}"><circle cx="${s.x}" cy="${s.y}" r="${R}"/><text x="${s.x}" y="${s.y + R * 0.38}" font-size="${R * 1.15}">${s.n}</text></g>`).join('');
    const defs = `<defs>${Object.entries(MAP_RAR).map(([k, [a, b]]) => `<linearGradient id="mg-${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('')}</defs>`;
    const chips = (list, cur, fn) => `<div class="pv-chips mp-chips">${list.map(([k, l]) => `<button class="${cur === k ? 'on' : ''}" onclick="${fn}('${k}')">${l}</button>`).join('')}</div>`;
    const row = p => { const t = teamOf(p); return `<button class="mp-row" onclick="UI.player(${p.id})">${avatarSVG(p, 34)}<span class="mp-i"><b>${esc(p.name)}</b><small>${t ? esc(teamName(t)) : p.school ? esc(p.school) : 'Senza squadra'}${mode === 'from' ? '' : ` · ${esc(natName(p))}`}</small></span><span class="ovb t-${ovrTier(p)}">${shownOvr(p)}</span></button>`; };
    let list;
    if (sel) {
      const ps = (by[sel] || []).sort((a, b) => b.ovr - a.ovr);
      list = `<h3>${esc(mapPlace(sel))}${ps.length ? ` · ${ps.length} client${ps.length > 1 ? 'i' : 'e'}` : ''}</h3>${ps.map(row).join('') || `<p class="small muted">Qui non hai nessuno, per ora.</p>`}`;
    } else {
      const places = Object.entries(by).sort((a, b) => b[1].length - a[1].length);
      list = `<h3>${us ? 'Stati Uniti' : view === 'EU' ? 'Europa' : 'Nel mondo'}</h3>${places.map(([k, ps]) => `<button class="mp-row" onclick="UI.mapPick('${k}')"><span class="mp-dot" style="background:linear-gradient(135deg,${MAP_RAR[best(ps)].join(',')})"></span><span class="mp-i"><b>${esc(mapPlace(k))}</b><small>${ps.slice(0, 3).map(p => esc(p.name)).join(', ')}${ps.length > 3 ? '…' : ''}</small></span><b class="mp-n">${ps.length}</b></button>`).join('') || '<p class="small muted">Nessun cliente qui, per ora.</p>'}
        ${us && college.length ? `<h4>Al college</h4>${college.map(row).join('')}` : ''}`;
    }
    if (mode === 'play' && free.length && !sel) list += `<h4>Senza squadra</h4>${free.map(row).join('')}`;
    requestAnimationFrame(() => this.mapAnim(from, vb));
    return `<h2 class="pg">Mappa dei clienti</h2><p class="pg-sub">Tocca ${us ? 'uno Stato' : 'un paese'} per vedere chi hai lì.</p>
      ${chips([['play', 'Dove giocano'], ['from', 'Da dove vengono']], mode, 'UI.mapSetMode')}
      ${chips([['W', 'Mondo'], ...(mode === 'play' ? [['US', 'America']] : []), ['EU', 'Europa']], view, 'UI.mapSetView')}
      <div class="mp-card"><svg id="mp-svg" viewBox="${from.join(' ')}" style="aspect-ratio:${vb[2]} / ${vb[3]}" onclick="UI.mapTap(event)" role="img" aria-label="Mappa dei clienti">${defs}
        <rect x="-2000" y="-2000" width="5000" height="5000" class="mp-sea" data-k=""/>${paths}${badges}</svg>
        ${sel || us ? `<button class="mp-out" onclick="UI.mapSetView('${sel && !us ? view : 'W'}')">${ic('search')} ${sel ? 'Rimpicciolisci' : 'Torna al mondo'}</button>` : ''}</div>
      <p class="small mp-leg">Il colore è quello della figurina del tuo cliente più forte lì; il numero dice quanti ne hai.</p>
      <div class="mp-list">${list}</div>`;
  },
  mapAnim(from, to) {
    const svg = document.getElementById('mp-svg'); if (!svg) return;
    if (from.join() === to.join() || matchMedia('(prefers-reduced-motion: reduce)').matches) { svg.setAttribute('viewBox', to.join(' ')); return; }
    const t0 = performance.now(), D = 380, ease = x => 1 - Math.pow(1 - x, 3);
    const step = now => {
      if (!svg.isConnected) return;
      const k = ease(Math.min(1, (now - t0) / D));
      svg.setAttribute('viewBox', from.map((v, i) => v + (to[i] - v) * k).join(' '));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },
  mapTap(ev) {
    const el = ev.target.closest('[data-k]');
    this.mapPick(el ? el.dataset.k : '');
  },
  mapPick(k) {
    if (!k) { if (this.mapSel) { this.mapSel = null; this.render(); } return; }
    // dagli Stati Uniti si passa alla mappa degli Stati
    if (k === 'USA' && this.mapMode === 'play' && this.mapView !== 'US') { this.mapView = 'US'; this.mapSel = null; return this.render(); }
    this.mapSel = this.mapSel === k ? null : k; this.render();
  },
  mapSetMode(m) { this.mapMode = m; this.mapSel = null; this.render(); },
  mapSetView(v) { this.mapView = v; this.mapSel = null; this.render(); },
  mkMore: {},
  ovrClass: o => o >= 85 ? 't1' : o >= 77 ? 't2' : o >= 70 ? 't3' : '',
  playerCard(p) {
    const t = teamOf(p), offers = S.offers.filter(o => o.pid === p.id).length;
    const mc = p.morale >= 65 ? 'var(--good)' : p.morale >= 35 ? 'var(--warn)' : 'var(--bad)';
    const where = t ? `${esc(teamName(t))} · ${roleLabel(depthChart(t.id, true).get(p.id), null)}` : p.school ? `${esc(p.school)} · Draft ${projTxt(p)}` : 'Senza squadra';
    const prom = (p.promises || []).length;
    return `<div class="card cc">
      <button class="cc-head" onclick="UI.player(${p.id})">${avatarSVG(p, 48)}
        <span class="cc-t"><b>${esc(p.name)}</b><small>${POS_IT[p.pos]} · ${p.age} anni · potenziale ${shownPot(p)}</small></span>
        <span class="ovr ${this.ovrClass(p.ovr)}">${p.ovr}</span></button>
      <div class="cc-info">
        <span>${where}</span>
        ${t ? `<span>${fmtM(p.salary)} per ${p.years} ann${p.years > 1 ? 'i' : 'o'} · a te ${fmt$(p.salary * 1e6 * p.comm / 100)} l'anno</span>` : ''}
        ${p.injury ? `<span class="bad">${hurtTxt(p)}</span>` : ''}
        ${prom ? `<span class="warn">${prom} promess${prom > 1 ? 'e' : 'a'} da mantenere</span>` : ''}
        ${t ? (() => { const h = happiness(p), m = moodOf(h.tot); return `<span class="cc-hap"><b class="${m[2]}">${m[1]}</b>${p.tradeReq ? `<span class="bad">vuole essere ceduto</span>` : moodTip(p) ? `<span class="bad">${moodTip(p).why}</span>` : `<span>per lui conta ${PREFS[h.pref][1]}</span>`}</span>`; })() : ''}
        ${t && moodTip(p) ? `<span class="cc-tip">${ic('chat')} ${esc(moodTip(p).tip)}</span>` : ''}
        <span class="cc-mor">Rapporto ${p.morale}/100<span class="bar"><i style="width:${p.morale}%;background:${mc}"></i></span></span>
      </div>
      <div class="cc-act">
        ${offers ? `<button class="btn primary sm" onclick="UI.negotiation(${p.id})">Offerte (${offers})</button>` : ''}
        <button class="btn sm" onclick="UI.player(${p.id})">Scheda e azioni</button>
        <button class="btn sm" onclick="UI.giftModal(${p.id})" ${p.lastContact === S.turn ? 'disabled' : ''}>${ic('heart')} Regalo</button>
      </div></div>`;
  },
  doContact(pid) { toast(contact(pid)); save(); this.render(); },
  careModal(pid) {
    const p = P(pid), cc = campaignCost(p), done = p.campaignSeason === S.season;
    this.openModal(`<h3>Cura e immagine di ${esc(p.name)}</h3>
      <div class="card care"><b>Staff personale</b><span class="small muted">Preparatore, fisioterapista e chef solo per lui: si fa male meno spesso, guarisce prima e da veterano cala più piano.</span>
        <p>${p.pstaff ? `<span class="good">Attivo</span> · ${fmt$(pstaffCost(p))} a settimana` : `Costa ${fmt$(pstaffCost(p))} a settimana`}</p>
        <button class="btn sm ${p.pstaff ? 'bad' : 'primary'}" onclick="UI.doPstaff(${pid})">${p.pstaff ? 'Toglilo' : 'Assumilo'}</button></div>
      <div class="card care"><b>Campagna d'immagine</b><span class="small muted">Uno studio di comunicazione lavora su di lui per tutta la stagione: interviste, spot, un documentario. Sale la popolarità e gli sponsor pagano di più. Utile prima di un rinnovo.</span>
        <p>${done ? '<span class="good">Già fatta in questa stagione</span>' : `Costa ${fmt$(cc)}`}</p>
        <button class="btn sm primary" onclick="UI.doCampaign(${pid})" ${done || S.cash < cc ? 'disabled' : ''}>Lancia la campagna</button></div>
      <div class="actions"><button class="btn" onclick="UI.closeModal()">Chiudi</button></div>`);
  },
  doPstaff(pid) { const r = togglePstaff(pid); save(); this.render(); this.careModal(pid); toast(r.msg, r.type); },
  doCampaign(pid) { const r = imageCampaign(pid); save(); this.render(); this.careModal(pid); toast(r.msg, r.type, r.type === 'good' ? 'Campagna lanciata' : undefined); },
  giftModal(pid) {
    const p = P(pid);
    this.openModal(`<h3>Un pensiero per ${esc(p.name)}</h3>
      <p class="small">Il morale ora è <b>${p.morale}</b>. Un giocatore contento rinnova più volentieri e ascolta meno le altre agenzie.</p>
      <div class="gifts">${GIFTS.map((gft, i) => `<button class="gift" onclick="UI.doGift(${pid}, ${i})" ${S.cash < giftCost(p, i) ? 'disabled' : ''}>
        <b>${gft.label}</b>${gft.hint ? `<small>${gft.hint}</small>` : ''}${gft.likes.some(t => hasTrait(p, t)) ? '<small class="good">gli piacerà molto</small>' : ''}
        <span>${fmt$(giftCost(p, i))}</span></button>`).join('')}</div>
      <div class="actions"><button class="btn" onclick="UI.closeModal()">Non questa settimana</button></div>`);
  },
  doGift(pid, i) { const r = giveGift(pid, i); save(); this.closeModal(); this.render(); toast(r.msg, r.type, r.type === 'good' ? 'Regalo fatto' : undefined); },

  /* ---------- Mercato ---------- */
  v_market() {
    const all = Object.values(S.players).filter(p => !p.retired && !isClient(p));
    const G = {
      prospect: all.filter(p => p.school), target: all.filter(p => p.school && (p.bond || 0) >= 30 && p.agency !== S.agency),
      fa: all.filter(p => p.team == null && !p.school), pro: all.filter(p => p.team != null),
    };
    const T = {
      prospect: ['cap', 'Prospetti del Draft', 'I ragazzi da scoprire prima del Draft', '#4b2c83'],
      target: ['target', 'I tuoi obiettivi', 'Prospetti con cui hai già un legame', '#ff5a36'],
      fa: ['users', 'Svincolati', 'Senza squadra: firmano subito', '#1d1530'],
      pro: ['pen', 'Sotto contratto', 'Da strappare ad altre agenzie', '#f2b705'],
    };
    const full = clients().length >= capacity();
    const warn = full ? '<div class="note warn">Hai raggiunto il limite di clienti: amplia gli <b>Uffici</b> nello Staff.</div>' : '';
    const hot = G.target.filter(p => p.rivalDeadline != null && !p.agency && canMeet(p)).length;
    const v = this.sub.market;
    if (v && T[v]) {
      let list = G[v];
      if (this.pos) list = list.filter(p => p.pos === this.pos);
      // prospetti: tutti, solo quelli già osservati o solo quelli ancora da osservare
      const kids = v === 'prospect' || v === 'target';
      if (kids && this.seen === 'si') list = list.filter(p => exact(p)); else if (kids && this.seen === 'no') list = list.filter(p => !exact(p));
      // solo chi oggi accetterebbe di parlarti (niente lucchetto)
      if (this.talkOnly) list = list.filter(p => openChance(p) > 0);
      // zona: tutta, solo Europa (o un campionato), solo lega americana
      const zn = this.zone || '';
      if (zn === 'E') list = list.filter(inEu); else if (zn === 'L') list = list.filter(p => !inEu(p));
      else if (zn) list = list.filter(p => inEu(p) && ((teamOf(p) && teamOf(p).lg === zn) || (p.eclub != null && S.teams[p.eclub] && S.teams[p.eclub].lg === zn)));
      if (this.q) { const q = this.q.toLowerCase(); list = list.filter(p => p.name.toLowerCase().includes(q)); }
      const key = { ovr: p => shownOvr(p), pot: p => shownPot(p), age: p => -p.age, val: p => shownValue(p) }[this.sort] || (p => shownOvr(p));
      // prima chi accetterebbe di parlarti, poi (con il lucchetto) chi per ora vuole un agente più famoso
      const shut = new Map(list.map(p => [p.id, openChance(p) === 0]));
      list = [...list].sort((a, b) => shut.get(a.id) - shut.get(b.id) || key(b) - key(a));
      const [, l, s] = T[v];
      return `${this.backBar('market', 'Mercato')}<h2 class="pg">${l}</h2><p class="pg-sub">${s} · <span id="mk-n">${list.length === G[v].length ? `${G[v].length} giocatori` : `${list.length} su ${G[v].length}`}</span>${v === 'prospect' || v === 'target' ? ` · osservazioni rimaste: <b>${scoutsLeft()}</b>` : ''}</p>${warn}
        <div class="pv-chips">${['', ...POS].map(x => `<button class="${(this.pos || '') === x ? 'on' : ''}" onclick="UI.pos='${x}';UI.render()">${x || 'Tutti'}</button>`).join('')}</div>
        <div class="pv-chips seen-chips" id="f-seen"><button id="f-talk" class="${this.talkOnly ? 'on' : ''}" onclick="UI.talkOnly=!UI.talkOnly;UI.render()">${ic('chat')} Alla portata</button>${kids ? [['si', 'Osservati'], ['no', 'Da osservare']].map(([k, x]) => `<button class="${this.seen === k ? 'on' : ''}" onclick="UI.seen=UI.seen==='${k}'?'':'${k}';UI.render()">${ic(k === 'si' ? 'eye' : 'search')} ${x}</button>`).join('') : ''}</div>
        <div class="filters">
          ${dropdown('f-sort', [['ovr', 'valutazione'], ['pot', 'potenziale'], ['age', 'più giovani'], ['val', 'valore']], this.sort, { on: 'UI.sort=this.value;UI.render()', label: 'Ordina per', pre: 'Per ' })}
          <input id="f-q" placeholder="Cerca nome…" value="${esc(this.q)}" onchange="UI.q=this.value;UI.render()" aria-label="Cerca">
          ${dropdown('f-zone', [['', 'Ovunque'], ['E', 'Europa'], ...EU_LEAGUES.map(([lg]) => [lg, NATIONS[EU_NAT[lg]].name]), ['L', 'Lega americana' + (lgOpen() ? '' : ' (chiusa)')]], this.zone || '', { on: 'UI.zone=this.value;UI.render()', label: 'Dove:' })}
        </div>
        ${!lgOpen() ? `${qh(`I giocatori della lega americana e dei college per ora non ti rispondono: arriverà il momento quando avrai reputazione ${LEAGUE_REP}, o prima se un tuo cliente viene scelto al Draft quando hai già un po' di nome.`, 'Perché il lucchetto')}` : ''}
        ${this.figure(list, 'market', v, v === 'target' ? 'Nessun obiettivo ancora: apri un prospetto e premi <b>Coltiva</b> per creare un legame.' : 'Nessun giocatore con questi filtri.')}`;
    }
    const c = k => { const [i, l, s, col] = T[k]; return { ic: i, t: l, s, c: col, n: G[k].length, on: `UI.open('market','${k}')`, pip: k === 'target' ? hot : 0, id: k === 'fa' ? 't-mk-fa' : '' }; };
    const lv = S.staff.informer || 0;
    if (lv) pruneIntel();
    const urgent = lv ? S.intel.filter(r => r.type === 'rival').length : 0;
    return `<h2 class="pg">Mercato</h2><p class="pg-sub">Scegli dove cercare il tuo prossimo cliente.</p>${warn}
      ${this.caselle([c('prospect'), c('target'), c('fa'), c('pro'),
        ...(unl('informatore') || lv ? [{ wide: true, ic: 'eye', c: '#4b2c83', t: lv ? 'Soffiate dell\'informatore' : 'Nessun informatore', s: lv ? (S.intel.length ? `${S.intel.length} in corso${urgent ? ` · ${urgent} su rivali` : ''}` : 'Nessuna per ora') : 'Assumine uno nello Staff per avere soffiate', on: lv ? 'UI.intelModal()' : "UI.go('staff')", pip: urgent }] : []),
        { wide: true, ic: 'help', c: '#19a39b', t: 'Come funziona il Mercato', s: 'Osservare, coltivare, proporti', on: 'UI.mktHelp()' }])}`;
  },
  intelBox() {
    const lv = S.staff.informer || 0;
    if (!lv) return `<button class="tile" onclick="UI.go('staff')"><span class="tile-ic">${ic('eye')}</span><span class="tile-t"><b>Nessun informatore</b><small>Assumine uno nello Staff per avere soffiate sui prospetti</small></span><span class="go">›</span></button>`;
    pruneIntel();
    const urgent = S.intel.filter(r => r.type === 'rival').length;
    return `<button class="tile" onclick="UI.intelModal()"><span class="tile-ic">${ic('eye')}</span><span class="tile-t"><b>Soffiate dell'informatore</b><small>${S.intel.length ? `${S.intel.length} in corso${urgent ? ` · <span class="warn">${urgent} su rivali</span>` : ''}` : 'Nessuna per ora'}</small></span><span class="go">›</span></button>`;
  },
  intelModal() {
    const lv = infLv();
    this.openModal(`<h3>Il tuo informatore · ${INFORMER_LV[lv]}</h3><p class="small muted">${lv <= 2 ? 'È ancora alle prime armi: a volte sbaglia. Potenzialo nella scheda Staff.' : 'Le sue soffiate sono affidabili.'}</p>
      <div class="intel-box">${(pruneIntel(), S.intel.length) ? `<ul>${[...S.intel].sort((a, b) => (a.type === 'rival' ? S.players[a.pid].rivalDeadline - S.turn : 99) - (b.type === 'rival' ? S.players[b.pid].rivalDeadline - S.turn : 99)).map(r => { const p = S.players[r.pid], st = r.type === 'rival' ? rivalStage(p) : null;
        return `<li><a href="#" onclick="UI.player(${r.pid});return false">${st ? `<span class="rv-st ${st[1]}">${st[0]}</span> ` : ''}${esc(intelText(r))}</a><small>${esc(r.when)}</small></li>`; }).join('')}</ul>` : '<p class="small muted">Nessuna soffiata in corso: le prossime arriveranno nelle prossime settimane.</p>'}</div>`);
  },
  mktHelp() {
    this.openModal(`<h3>Come funziona il Mercato</h3><p>Le valutazioni dei prospetti sono stime (~). <b>Osserva</b> per vederli meglio: i tuoi scout possono seguirne ${SCOUT_MAX} a settimana, questa settimana ne restano ${scoutsLeft()}.</p>
      <p><b>Coltiva</b> per creare un legame prima del Draft: chi ti è legato accetta più facilmente, chiede meno reputazione e a volte sceglie te da solo.</p>
      <p>Occhio alle agenzie rivali: più si avvicina il Draft, più corteggiano i migliori, e solo un legame forte li tiene lontani.</p>
      <p>Gli svincolati che firmi d'estate ricevono subito offerte dalle squadre. Strappare un giocatore a un'agenzia rivale è più difficile.</p>`);
  },
  doCultivate(pid) { const r = cultivate(pid); toast(r.msg, r.type); save(); this.render(); },
  doScout(pid) { const m = scout(pid); toast(m + (P(pid).scouted && /^Rapporto/.test(m) ? ` Osservazioni rimaste questa settimana: ${scoutsLeft()}.` : ''), 'intel', 'Rapporto scout'); save(); this.render(); },

  /* ---------- Righe dei clienti in Home ---------- */
  clientRow(p) {
    const t = teamOf(p), L = p.last, ng = nextGameTxt(p);
    let meta;
    if (p.injury) meta = `🚑 Fermo ancora ${p.injury} sett.${p.injDebt ? ` · forma −${p.injDebt}` : ''}`;
    else if (p.injDebt) meta = `🩹 Sta tornando in forma (−${p.injDebt} di valutazione per qualche settimana)`;
    else if (p.school) { const pr = draftProjection(p); meta = `🎓 ${esc(p.school)} · proiezione Draft <b>${projTxt(p)}</b>${p.promise != null ? ` · 📣 promesso ai ${esc(S.teams[p.promise].name)}` : ''}`; }
    else if (!t) { const n = S.offers.filter(o => o.pid === p.id).length; meta = `🆓 Senza squadra${n ? ` · <b>${n} offert${n > 1 ? 'e' : 'a'}</b>` : ''}`; }
    else meta = `${roleLabel(depthChart(t.id, true).get(p.id), null)}${ng ? ` · ${esc(ng)}` : ''}`;
    if (onMkt(p)) { const n = S.offers.filter(o => o.pid === p.id && !o.ext).length; meta += ` · 📣 sul mercato${n ? ` · <b>${n} offert${n > 1 ? 'e' : 'a'}</b>` : ''}`; }
    const stats = '';
    const c1 = t ? t.color : p.school ? '#2f4a8a' : '#8b8778', c2 = t ? (t.color2.toLowerCase() === '#ffffff' ? '#f5f1e6' : t.color2) : p.school ? '#ffd23f' : '#cfc9b8';
    return `<button class="pl" style="--t1:${c1};--t2:${c2}" onclick="UI.player(${p.id})">
      ${avatarSVG(p, 44)}
      <span class="pl-main"><span class="pl-name"><b>${esc(p.name)}</b><span class="ov t-${rarity(p.ovr)}">${p.ovr}</span>${p.dev && p.dev.season === S.season ? `<span class="dv ${p.dev.d > 0 ? 'up' : 'down'}">${p.dev.d > 0 ? '↑' : '↓'}${Math.abs(p.dev.d)}</span>` : ''}</span>
        <span class="pl-sub">${p.pos} · ${p.age} anni${t ? ` · ${esc(t.name)}` : ''}${t && p.gp ? ` · ${r1(avg(p, 'pts'))} pt a partita` : ''}</span>
        <span class="pl-meta">${meta}</span>${stats}${relBar(p)}</span>
      ${L && t ? `<span class="pl-last"><span class="grade ${gradeClass(L.grade)}">${L.grade}</span><small>ultima</small></span>` : ''}
    </button>`;
  },

  /* ---------- Risultati della settimana ---------- */
  showDraft(after) {
    const D = S.lastDraft;
    let box = document.getElementById('weekres');
    if (!box) { box = document.createElement('div'); box.id = 'weekres'; document.body.appendChild(box); }
    const mine = D.picks.filter(x => x.mine);
 const row = (x, i) => `<div class="dn-row tap ${x.mine ? 'mine' : ''}" onclick="UI.player(${x.pid})" role="button" style="animation-delay:${Math.min(i, 30) * 70}ms">
        <span class="dn-n">#${x.n}</span><div class="dn-info"><b>${esc(x.name)}${x.mine ? ' <span class="tag fa">tuo</span>' : ''}</b>
        <span>${esc(S.teams[x.tid].name)}${x.via != null ? ` (scelta dei ${esc(S.teams[x.via].name)})` : ''} · ${x.pos} · ${esc(x.school || '')}</span></div>
        ${x.proj ? `<span class="dn-proj ${x.proj - x.n >= 3 ? 'good' : x.n - x.proj >= 3 ? 'bad' : ''}">prev. #${x.proj}</span>` : ''}</div>`;
    const summary = [
      ...mine.map(x => `<div class="dn-sum good">${ic('check')}<div><b>${esc(x.name)}</b> scelto con la <b>#${x.n}</b> dai ${esc(teamName(S.teams[x.tid]))}${x.promised ? ', come promesso' : ''}.
        <small>${x.round === 1 ? `Primo giro: contratto da ${fmtM(x.sal)} per 4 anni.` : 'Secondo giro: contratto al minimo per 2 anni.'}${x.proj ? ` Le previsioni lo davano alla #${x.proj}.` : ''}</small></div></div>`),
      ...D.undrafted.map(u => u.stay
        ? `<div class="dn-sum">${ic('cap')}<div><b>${esc(u.name)}</b> resta un altro anno a farsi le ossa.</div></div>`
        : `<div class="dn-sum bad">${ic('x')}<div><b>${esc(u.name)}</b> non è stato scelto. <small>Ora è svincolato: puoi trovargli una squadra tu.</small></div></div>`),
    ].join('');
    const first = D.picks.filter(x => x.round === 1), second = D.picks.filter(x => x.round === 2 && x.mine);
    box.innerHTML = deEmo(`<div class="wr-panel dn-panel" role="dialog" aria-label="Serata del Draft">
      <div class="wr-title">Draft ${D.year}</div>
      ${summary || '<div class="dn-sum">Nessun tuo cliente al Draft quest\'anno. Ecco chi è andato dove.</div>'}
      <div class="dn-head">Primo giro</div>
      <div class="dn-list">${first.map(row).join('')}</div>
      ${second.length ? `<div class="dn-head">Secondo giro</div><div class="dn-list">${second.map((x, i) => row(x, first.length + i)).join('')}</div>` : ''}
      <div class="wr-foot"><button class="btn primary wr-go" id="dn-go">Continua ▶</button></div></div>`);
    box.hidden = false;
    const m = box.querySelector('.dn-row.mine');
    if (m) setTimeout(() => m.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), Math.min(2200, (+m.style.animationDelay.replace('ms', '') || 0) + 300));
    document.getElementById('dn-go').onclick = () => { box.hidden = true; after && after(); };
  },
  /* ---------- Serata dei premi di fine anno ---------- */
  awZ: null, awQ: null, awI: null,
  awMoney(pid, k) {
    const m = ((S.awards || []).find(r => r.season === seasonLabel()) || { mine: [] }).mine.find(x => x.pid === pid && x.k === k);
    return m ? ` <small>Premio del club: ${fmt$(m.him)} a lui, <b>${fmt$(m.me)} a te</b>.</small>` : '';
  },
  // le zone da mostrare: la lega solo quando è aperta, o se c'è di mezzo un tuo cliente
  awZones(R) { return ['lg', 'eu'].filter(z => R[z] && (z === 'eu' || lgOpen() || R.mine.some(m => m.z === 'lg'))); },
  // si apre dove ha vinto qualcosa un tuo cliente
  awStart(R) {
    const zs = this.awZones(R), won = z => R.mine.filter(m => m.z === z && AW_TEAMS.includes(m.k));
    this.awZ = zs.find(z => won(z).length) || zs[0] || null;
    this.awQ = AW_TEAMS.find(k => won(this.awZ).some(m => m.k === k)) || 'q1';
  },
  awSet(k, v) {
    this[k] = v;
    if (k === 'awZ') { const R = this.awCur; this.awQ = AW_TEAMS.find(q => R.mine.some(m => m.z === v && m.k === q)) || 'q1'; }
    this.awSwap(k === 'awQ');
  },
  // al tocco cambiano solo i pezzi diversi: la pagina resta ferma e l'animazione d'ingresso non riparte
  awSwap(team) {
    const box = document.querySelector(this.awOpen ? '#weekres .aw-body' : '.aw-page .aw-body');
    if (!box) return this.awOpen ? this.awDraw() : this.render();
    const t = document.createElement('template');
    t.innerHTML = deEmo(this.awBody(this.awCur));
    const now = [...box.children], next = [...t.content.firstElementChild.children];
    if (now.length !== next.length) return box.replaceChildren(...next);
    now.forEach((el, i) => { if (team && el.classList.contains('aw-two')) return; if (el.outerHTML !== next[i].outerHTML) el.replaceWith(next[i]); });
  },
  awBody(R) {
    this.awCur = R;
    const zs = this.awZones(R), z = this.awZ, A = R[z]; if (!A) return '';
    const isMine = (id, k) => R.mine.some(m => m.pid === id && m.z === z && m.k === k);
    const tap = id => S.players[id] ? `class="tap" role="button" onclick="UI.player(${id})"` : '';
    const now = R === (S.awards || []).slice(-1)[0] && S.phase === 'draft';
    const big = k => { const x = A[k], p = S.players[x.id];
      return `<div class="aw-big ${isMine(x.id, k) ? 'mine' : ''}"><div class="aw-lbl">${ic(k === 'mvp' ? 'crown' : 'shield')} ${AWARDS[k].t}</div>
        ${now && p ? this.figura(p, 'award') : `<div class="aw-old"><b ${tap(x.id)}>${esc(x.n)}</b><small>${x.pos} · ${esc(teamName(S.teams[x.tid]))}</small></div>`}
        <small class="aw-st">${x.s}</small></div>`; };
    const spot = x => { const p = S.players[x.id], me = isMine(x.id, this.awQ), [first, ...rest] = x.n.split(' ');
      return `<button class="aw-p p-${x.pos} ${me ? 'mine' : ''}" ${p ? `onclick="UI.player(${x.id})"` : 'disabled'}>
        <span class="aw-av">${p ? avatarSVG(p, 52) : ic('users')}</span><b>${esc(rest.join(' ') || first)}</b><small>${esc(S.teams[x.tid].abbr)} · ${x.pos}</small></button>`; };
    return `<div class="aw-body">${zs.length > 1 ? `<div class="seg aw-seg">${zs.map(k => `<button class="${z === k ? 'on' : ''}" onclick="UI.awSet('awZ','${k}')">${k === 'lg' ? 'Lega americana' : 'Europa'}</button>`).join('')}</div>` : ''}
      <div class="aw-two">${big('mvp')}${big('def')}</div>
      <div class="pv-chips aw-chips">${AW_TEAMS.map(k => `<button class="${this.awQ === k ? 'on' : ''}" onclick="UI.awSet('awQ','${k}')">${AWARDS[k].t}${R.mine.some(m => m.z === z && m.k === k) ? ' <i class="po-dot"></i>' : ''}</button>`).join('')}</div>
      <div class="aw-court"><svg viewBox="0 0 100 86" preserveAspectRatio="none" aria-hidden="true"><path d="M1 1H99V85H1ZM34 85V52H66V85M34 52a16 13 0 0 1 32 0M8 85V66C8 30 92 30 92 66V85M42 80H58"/></svg>${A[this.awQ].map(spot).join('')}</div></div>`;
  },
  awMine(R) {
    if (!R.mine.length) return '<div class="dn-sum">Nessun premio per i tuoi clienti quest\'anno. Ecco chi se li è portati a casa.</div>';
    const by = new Map(); for (const m of R.mine) by.set(m.pid, [...(by.get(m.pid) || []), m]);
    const tot = R.mine.reduce((t, m) => t + m.me, 0);
    return `<div class="aw-mine">${[...by.values()].map(l => `<div class="dn-sum good">${ic('trophy')}<div><b>${esc(l[0].n)}</b>${l.some(m => m.z === 'eu') ? ' in Europa' : ''}
      <span class="aw-tags">${l.map(m => `<i>${AWARDS[m.k].t}</i>`).join('')}</span>
      <small>Premio del club: ${fmt$(l.reduce((t, m) => t + m.him, 0))} a lui, <b>${fmt$(l.reduce((t, m) => t + m.me, 0))} a te</b>.</small></div></div>`).join('')}
      ${by.size > 1 ? `<p class="aw-tot">In tutto a te: <b>${fmt$(tot)}</b></p>` : ''}</div>`;
  },
  showAwards(after) {
    const R = (S.awards || []).find(r => r.season === seasonLabel());
    if (!R || !this.awZones(R).length) { after && after(); return; }
    hideToast(); this.awStart(R); this.awCur = R; this.awOpen = true; this.awAfter = after;
    this.awDraw();
    document.querySelector('#weekres .wr-panel').scrollTop = 0;
  },
  awDraw() {
    let box = document.getElementById('weekres');
    if (!box) { box = document.createElement('div'); box.id = 'weekres'; document.body.appendChild(box); }
    const old = box.querySelector('.aw-panel'), y = old ? old.scrollTop : 0, R = this.awCur;
    box.innerHTML = deEmo(`<div class="wr-panel dn-panel aw-panel" role="dialog" aria-label="Premi di fine anno">
      <div class="wr-title">Premi ${esc(R.season)}</div>
      ${this.awMine(R)}${this.awBody(R)}
      <div class="wr-foot"><button class="btn primary wr-go" id="aw-go">Continua ▶</button></div></div>`);
    box.hidden = false; box.firstElementChild.scrollTop = y;
    document.getElementById('aw-go').onclick = () => { box.hidden = true; box.innerHTML = ''; this.awOpen = false; const f = this.awAfter; this.awAfter = null; f && f(); };
  },
  // Lega → Premi: gli ultimi dieci anni
  lgAw() {
    const L = (S.awards || []).filter(r => this.awZones(r).length || this.asYear(r));
    if (!L.length) return '<h2>Premi di fine anno</h2><p class="muted">I primi premi si assegnano a fine stagione: MVP, miglior difensore, quintetti dell\'anno e quintetti difensivi.</p>';
    const R = L.find(r => r.season === this.awI) || L[L.length - 1];
    if (this.awI !== R.season) { this.awI = R.season; this.awStart(R); }
    if (!R[this.awZ]) this.awStart(R);
    return `<h2>Premi ${esc(R.season)}</h2>
      ${L.length > 1 ? `<div class="pv-chips eu-tabs">${[...L].reverse().map(r => `<button class="${r === R ? 'on' : ''}" onclick="UI.awI='${r.season}';UI.awStart(S.awards.find(r=>r.season==='${r.season}'));UI.render()">${esc(r.season)}</button>`).join('')}</div>` : ''}
      ${this.awZones(R).length ? `<div class="aw-page">${this.awMine(R)}${this.awBody(R)}</div>` : '<p class="muted">MVP, difensore e quintetti si assegnano a fine stagione.</p>'}
      ${this.asYear(R)}
      ${qh(`Si assegnano dopo i playoff, nella lega americana e in Europa. Contano come ha giocato durante l'anno e i risultati della sua squadra; in difesa contano anche il carattere, i centimetri e quanta voglia ha di sbucciarsi le ginocchia. Se vince un tuo cliente il club gli paga un premio e una parte va a te, come per il titolo e per la ${EU_CUP}. In più diventa più famoso e il vostro rapporto migliora.`)}`;
  },
  showCup(after) {
    const C = S.cup, F = C && C.ff;
    if (!F) { after && after(); return; }
    let box = document.getElementById('weekres');
    if (!box) { box = document.createElement('div'); box.id = 'weekres'; document.body.appendChild(box); }
    const nm = id => esc(S.teams[id].name), mineT = id => clients().some(p => p.team === id);
    const game = (g, i) => `<div class="cup-g ${mineT(g.a) || mineT(g.b) ? 'mine' : ''}" style="animation-delay:${i * 400}ms">
        <span class="${g.w === g.a ? 'w' : ''}">${nm(g.a)}</span><b>${g.sa}-${g.sb}</b><span class="${g.w === g.b ? 'w' : ''}">${nm(g.b)}</span></div>`;
    const four = [F.semis[0].a, F.semis[0].b, F.semis[1].a, F.semis[1].b];
    const sum = clients().filter(p => p.team != null && four.includes(p.team)).sort((a, b) => (b.team === C.champ) - (a.team === C.champ)).map(p => p.team === C.champ
      ? `<div class="dn-sum good">${ic('trophy')}<div><b>${esc(p.name)}</b> vince la ${EU_CUP} con il ${nm(p.team)}!${F.mvp === p.id ? ' <small>Ed è lui il migliore della Final Four.</small>' : ''}${this.awMoney(p.id, 'cup')}</div></div>`
      : `<div class="dn-sum">${ic('star')}<div><b>${esc(p.name)}</b> si ferma ${F.fin.a === p.team || F.fin.b === p.team ? 'in finale' : 'in semifinale'} con il ${nm(p.team)}. <small>Arrivare fin qui fa comunque crescere il tuo nome.</small></div></div>`);
    const h = (S.euHist || []).slice(-1)[0] || {};
    const nat = EU_LEAGUES.filter(([lg]) => h[lg] != null).map(([lg]) => `<div class="cup-n ${mineT(h[lg]) ? 'mine' : ''}"><span>${esc(NATIONS[EU_NAT[lg]].name)}</span><b>${nm(h[lg])}</b></div>`).join('');
    box.innerHTML = deEmo(`<div class="wr-panel dn-panel cup-panel" role="dialog" aria-label="Final Four">
      <div class="wr-title">Final Four</div>
      <p class="cup-sub">${EU_CUP} · ${esc(F.host)}</p>
      ${sum.join('') || `<div class="dn-sum">Nessun tuo cliente tra le quattro migliori d'Europa. Ecco com'è andata.</div>`}
      <div class="dn-head">Semifinali</div>
      <div class="dn-list">${F.semis.map(game).join('')}</div>
      <div class="dn-head">Finale</div>
      <div class="dn-list">${game(F.fin, 2)}</div>
      <div class="cup-champ">${ic('trophy')}<div><small>Campione d'Europa</small><b>${nm(C.champ)}</b>${F.mvp != null && P(F.mvp) ? `<span class="tap" role="button" onclick="UI.player(${F.mvp})">Migliore della serata: <u>${esc(F.mvpName)}</u></span>` : ''}</div></div>
      ${nat ? `<div class="dn-head">Campioni nazionali</div><div class="cup-nats">${nat}</div>` : ''}
      <div class="wr-foot"><button class="btn primary wr-go" id="cup-go">Continua ▶</button></div></div>`);
    box.hidden = false;
    document.getElementById('cup-go').onclick = () => { box.hidden = true; after && after(); };
  },
  showWeek(after) {
    const rows = clients().filter(p => p.week && p.week.length).sort((a, b) => b.salary - a.salary);
    if (!rows.length) { after && after(); return; }
    let box = document.getElementById('weekres');
    if (!box) { box = document.createElement('div'); box.id = 'weekres'; document.body.appendChild(box); }
    const best = rows.reduce((m, p) => { const g = p.week.reduce((x, y) => (y.pts + y.reb * .5 + y.ast * .7) > (x.pts + x.reb * .5 + x.ast * .7) ? y : x); return !m || (g.pts + g.reb * .5 + g.ast * .7) > m.s ? { p, g, s: g.pts + g.reb * .5 + g.ast * .7 } : m; }, null);
    const nat = xmasOn() && S.week === XMAS_WEEK + 1 && rows.some(p => p.week.some(g => g.xmas));
    box.innerHTML = deEmo(`<div class="wr-panel ${nat ? 'nat-wr' : ''}" role="dialog" aria-label="Risultati della settimana">
      <div class="wr-title">${nat ? `${ic('tree')} Partite di Natale` : `Risultati · settimana ${S.week - 1 || REG_WEEKS}`}</div>
      ${nat ? `<div class="nat-res">${this.xmasRows()}</div>` : ''}
      ${best && best.g.grade[0] === 'A' ? `<div class="wr-top">Partita top: <b>${esc(best.p.name)}</b> ${best.g.pts} pt · ${best.g.reb} rb · ${best.g.ast} as <span class="grade ${gradeClass(best.g.grade)}">${best.g.grade}</span></div>` : ''}
      <div class="wr-list">${rows.map(p => {
        const L = p.week.find(g => g.xmas) || p.week[p.week.length - 1], w = p.week.filter(g => g.win).length, n = p.week.length;
        return `<div class="wr-row tap ${L.grade[0] === 'A' ? 'top' : ''}" onclick="clearTimeout(UI.wrTimer);UI.player(${p.id})" role="button">${avatarSVG(p, 40)}
          <div class="wr-info"><b>${esc(p.name)}</b><span>${L.win ? '<b class="good">V</b>' : '<b class="bad">P</b>'} ${L.us}-${L.them} ${L.home ? 'vs' : '@'} ${esc(S.teams[L.opp].name)} · settimana ${w}-${n - w}${n < (p.weekN || 4) ? ` (${(p.weekN || 4) - n} saltat${(p.weekN || 4) - n > 1 ? 'e' : 'a'})` : ''}${L.cup ? ' · Coppa' : L.xmas ? ' · Natale' : ''}</span>
          <span class="wr-line">${L.min != null ? `${L.min}' · ` : ''}${L.pts} pt · ${L.reb} rb · ${L.ast} as</span></div>
          <span class="grade big ${gradeClass(L.grade)}">${L.grade}</span></div>`;
      }).join('')}</div>
      <div class="wr-foot"><button class="btn primary wr-go" id="wr-go">Continua ▶</button>
      <button class="wr-off" id="wr-off">Non mostrare più i risultati</button></div></div>`);
    box.hidden = false;
    let closed = false;
    const close = () => { if (closed) return; closed = true; box.hidden = true; clearTimeout(this.wrTimer); after && after(); };
    document.getElementById('wr-go').onclick = close;
    document.getElementById('wr-off').onclick = () => { S.showGames = false; save(); close(); this.render(); toast('Non vedrai più i risultati dopo ogni settimana. Puoi riattivarli in Home, sezione Impostazioni.', 'info', 'Risultati spenti'); };
    box.onclick = e => { if (e.target === box) close(); };
    this.wrTimer = setTimeout(close, 6000 + rows.length * 600);
  },

  /* ---------- Trattativa per diventare suo agente ---------- */
  pitchModal(pid) {
    const p = P(pid), t = S.talks[pid];
    if (!t) {
      const c = openChance(p), cost = pitchCost(p);
      const blocked = p.lockedUntil > S.season ? 'Non vuole parlarti fino alla prossima stagione.' : p.lastPitch === S.turn ? 'Ti ha già detto di no questa settimana.' : '';
      return this.openModal(`
        <div class="tk-head">${avatarSVG(p, 64)}<div><h3>${esc(p.name)}</h3><p class="muted small">${p.pos} · ${p.age} anni · valutazione ${exact(p) ? '' : '~'}${shownOvr(p)} · potenziale ${exact(p) ? '' : '~'}${shownPot(p)}<br>${p.agency ? '🔒 assistito da ' + esc(p.agency) : '🟢 senza agente'}${p.school ? ` · legame ${p.bond || 0}/100` : ''}</p></div></div>
        <p>Prima di tutto deve credere che tu possa rappresentarlo. Se accetta l'incontro, si apre una trattativa: tu offri, lui fa la sua controfferta.</p>
        ${lgLocked(p) ? `<div class="rep-need bad">${ic('lock')}<span>${esc(lgLockTxt(p))}</span></div>` : repNeeded(p) > S.rep ? `<div class="rep-need ${c ? 'warn' : 'bad'}">${ic('lock')}<span>Lavora con agenti di reputazione <b>${repNeeded(p)}</b> o più, tu hai <b>${repShow()}</b>. ${c ? 'Sei vicino: può darti una possibilità, ma è dura.' : luxChance(p) && unl('promesse') ? 'Con le chiamate normali non ti risponde: solo un incontro di lusso può fargli cambiare idea.' : 'Per ora non ti risponde nemmeno.'}${p.school ? ' Coltivare il legame abbassa le sue pretese.' : ''}</span></div>` : ''}
        <div class="tk-odds"><span>Probabilità che accetti di incontrarti</span><b class="${c > .6 ? 'good' : c > .3 ? 'warn' : 'bad'}">${Math.round(c * 100)}%</b></div>
        <p class="small muted">Organizzare l'incontro costa ${fmt$(cost)}. Contano la tua reputazione, il legame con lui e se ha già un agente.</p>
        ${blocked ? `<p class="bad">${blocked}</p>` : ''}
        <div class="actions"><button class="btn primary" onclick="UI.doStartTalk(${pid})" ${blocked || !c ? 'disabled' : ''}>Chiedi un incontro (${fmt$(cost)})</button>
        <button class="btn" onclick="UI.closeModal()">Annulla</button></div>
        ${unl('promesse') ? `<div class="lux"><b>Incontro di lusso</b><span class="small muted">Lo vai a prendere con un jet privato e lo porti a cena in un resort con la famiglia.</span>
          <div class="tk-odds"><span>Probabilità che accetti</span><b class="${luxChance(p) > .6 ? 'good' : luxChance(p) > .3 ? 'warn' : 'bad'}">${Math.round(luxChance(p) * 100)}%</b></div>
          <button class="btn sm" onclick="UI.doStartTalk(${pid}, true)" ${blocked || !luxChance(p) || S.cash < luxCost(p) ? 'disabled' : ''}>Organizza (${fmt$(luxCost(p))})</button></div>` : ''}`);
    }
    const hearts = '<i class="pip"></i>'.repeat(Math.max(0, t.patience)) + '<i class="pip off"></i>'.repeat(Math.max(0, t.max - t.patience));
    const sug = { comm: Math.min(4, t.ask.comm + 0.5), bonus: Math.max(0, Math.round(t.ask.bonus * 0.8 / 5) * 5) };
    this.openModal(`
      <div class="tk-head">${avatarSVG(p, 64)}<div><h3>Trattativa con ${esc(p.name)}</h3><p class="muted small">${p.pos} · ${p.age} anni · valutazione ${exact(p) ? '' : '~'}${shownOvr(p)}${p.agency ? ' · 🔒 ' + esc(p.agency) : ''}</p></div></div>
      <div class="tk-pat"><span>Pazienza</span><span class="hearts">${hearts}</span></div>
      <div class="tk-ask"><small>La sua richiesta</small><b>${talkTxt(t.ask)}</b></div>
      <ul class="tk-log">${t.log.slice(-5).map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      <div class="neg-form">
        <label>Commissione che chiedi: <b id="tk-cv">${sug.comm}%</b><input id="tk-c" type="range" min="1" max="4" step="0.5" value="${sug.comm}" oninput="document.getElementById('tk-cv').textContent=this.value+'%'"></label>
        <div class="lbl">Bonus alla firma che offri${stepper('tk-b', sug.bonus, 5, 0, Math.max(100, Math.ceil(t.ask.bonus * 2 / 5) * 5), 'k')}<small>tocca − e + (passi di $5k, tieni premuto per andare veloce) oppure tocca la cifra e scrivila</small></div>
      </div>
      ${unl('promesse') ? `<div class="promises"><b>🤝 Promesse</b> <span class="small muted">possono convincerlo, ma poi vanno mantenute entro fine stagione regolare</span>
        ${Object.entries(PROMISES).filter(([k]) => promiseFeasible(p, k)).map(([k, pr]) => `<label class="pr-row"><input type="checkbox" id="tk-pr-${k}"><span>${promLabel(p, k)}${pr.likes.some(t => hasTrait(p, t)) ? ' <span class="good small">· gli piace molto</span>' : ''}</span></label>`).join('')}</div>` : ''}
      ${qh(`Più commissione chiedi, più guadagni ogni anno, ma più si irrita. Un bonus alla firma generoso lo rende più disponibile. Se tiri troppo si offende e chiede di più. Un'agenzia rivale può sempre intromettersi: non tirarla per le lunghe.`)}
      <div class="actions">
        <button class="btn primary" onclick="UI.doTalkOffer(${pid})">Fai l'offerta</button>
        <button class="btn good" onclick="UI.doTalkAccept(${pid})">Accetta la sua richiesta</button>
        <button class="btn bad" onclick="UI.doTalkQuit(${pid})">Lascia perdere</button>
      </div>`);
  },
  doStartTalk(pid, lux = false) {
    const r = startTalk(pid, lux); save(); this.render();
    if (r.ok) { toast(`${P(pid).name} ha accettato di incontrarti!`, 'good', 'Si tratta!'); this.pitchModal(pid); }
    else { this.closeModal(); toast(r.msg, r.type); }
  },
  doTalkOffer(pid) {
    const c = +document.getElementById('tk-c').value, b = +document.getElementById('tk-b').value || 0;
    const prom = Object.keys(PROMISES).filter(k => { const el = document.getElementById('tk-pr-' + k); return el && el.checked; });
    const r = talkOffer(pid, c, b, prom); save(); this.render();
    if (!r) return;
    if (r.done) { this.closeModal(); toast(r.msg, r.type, r.type === 'good' ? 'Firmato!' : undefined); }
    else { toast(r.msg, r.type); this.pitchModal(pid); }
  },
  doTalkAccept(pid) { const r = talkAcceptAsk(pid); save(); this.render(); if (!r) return; if (r.done) { this.closeModal(); toast(r.msg, r.type, 'Firmato!'); } else toast(r.msg, r.type); },
  doTalkQuit(pid) { talkQuit(pid); save(); this.closeModal(); this.render(); toast('Trattativa chiusa. Potrai riprovare più avanti.', 'info'); },

  /* ---------- Cercare una squadra: sondaggio e proposte ---------- */
  svModal(pid) {
    const p = P(pid);
    if (!svOpen(p)) return this.openModal(`<h3>Cerca una squadra per ${esc(p.name)}</h3><p>Adesso le squadre non cercano svincolati: il mercato riapre in estate.</p><div class="actions"><button class="btn" onclick="UI.closeModal()">Ok</button></div>`);
    const res = svRes(p), offers = S.offers.filter(o => o.pid === pid);
    // dove cercare: la lega americana (se ti conosce) o uno dei cinque campionati europei
    // i cinque campionati europei stanno insieme, divisi per nazione (scelta dell'utente del 21/12/2026)
    const zones = [...(lgOpen() && lgMktOpen() && p.euOnly !== S.season ? [['L', 'Lega americana']] : []), ['E', 'Europa']];
    if (this.svFor !== pid || !zones.some(z => z[0] === this.svZone)) {
      this.svFor = pid; this.svSel = null;
      this.svZone = zones.length > 1 && prefOf(p) !== 'europa' && (!inEu(p) || p.ovr >= 68) ? 'L' : 'E';
    }
    const inZone = t => this.svZone === 'L' ? !t.lg : !!t.lg;
    // filtro: quanto gli piace la squadra (0 tutte, 1 gli piace, 2 ci andrebbe di corsa)
    const like = this.svLike || 0, likeMin = [-99, JUDGE[1][0], JUDGE[0][0]][like];
    const all = S.teams.filter(t => inZone(t) && t.id !== p.team && !presOn(t.id) && !svDone(p, t.id)).map(t => ({ t, need: needOf(t.id, p.pos).lvl, room: roomFor(p, t.id), j: playerJudge(p, t.id) }));
    // filtro: spazio salariale (0 tutte, 1 ha spazio, 2 può pagarlo quanto vale)
    const room = this.svRoom || 0;
    const roomOk = x => room === 0 || (x.room >= salMin(x.t.id) && (room === 1 || x.room >= Math.min(marketValue(p, x.t.id) * 0.95, salMax(x.t.id))));
    const teams = all.filter(x => x.j.f >= likeMin && roomOk(x))
      .sort((a, b) => (b.room >= salMin(b.t.id)) - (a.room >= salMin(a.t.id)) || b.j.f - a.j.f || b.need - a.need || b.room - a.room);
    // le squadre scelte restano scelte anche cambiando paese; nessuna scelta già fatta, tranne nella missione di Gigi
    if (!this.svSel) this.svSel = new Set(Mission.on ? teams.filter(x => x.room >= salMin(x.t.id)).slice(0, SV_MAX).map(x => x.t.id) : []);
    for (const tid of [...this.svSel]) if (svDone(p, tid) || tid === p.team) this.svSel.delete(tid);
    const pre = this.svSel;
    const picked = [...pre].filter(tid => !inZone(S.teams[tid]));
    const pickedHtml = pre.size ? `<p class="small sv-sel">Scelte: ${[...pre].map(tid => `<b>${esc(teamName(S.teams[tid]))}</b>`).join(', ')}${picked.length ? ` <span class="muted">(${picked.length} in altri paesi)</span>` : ''}</p>` : '';
    const chips = `${zones.length < 2 ? '' : `<div class="pv-chips sv-zones">${zones.map(([k, l]) => `<button class="${this.svZone === k ? 'on' : ''}" onclick="UI.svZone='${k}';UI.svModal(${pid})">${l}</button>`).join('')}</div>`}
      <div class="pv-chips seen-chips sv-like"><span class="small muted">Quanto gli piace:</span>${['Tutte', 'Gli piace', 'Ci andrebbe di corsa'].map((l, i) => `<button class="${like === i ? 'on' : ''}" onclick="UI.svLike=${i};UI.svModal(${pid})">${l}</button>`).join('')}</div>
      <div class="pv-chips seen-chips sv-like sv-room"><span class="small muted">Spazio salariale:</span>${['Tutte', 'Ha spazio', 'Può pagarlo quanto vale'].map((l, i) => `<button class="${room === i ? 'on' : ''}" onclick="UI.svRoom=${i};UI.svModal(${pid})">${l}</button>`).join('')}</div>`;
    const row = ({ t, room, j }) => `<label class="sv-pick${room < salMin(t.id) ? ' off' : ''}"><input type="checkbox" class="sv-c" value="${t.id}" ${pre.has(t.id) ? 'checked' : ''} ${room < salMin(t.id) ? 'disabled' : ''} onchange="UI.svCount(this, ${pid})">
        <span class="sv-t"><b>${esc(teamName(t))}</b><span class="needs">${needChips(t.id, p.pos)}</span>
        <small>${t.lg ? '' : `${teamNation(t)} · `}${teamPosTxt(t)} · ${dirLabel(t.id)}</small>
        <small>${room >= salMin(t.id) ? `Spazio salariale <b>${fmtM(room)}</b>` : '<b class="bad">Niente spazio salariale</b>'} · <span class="sv-j ${j.cls}">${j.word}</span> <span class="muted">(${esc(j.why)})</span></small></span></label>`;
    // in Europa una nazione dopo l'altra, prima quella di casa sua
    const groups = this.svZone === 'L' ? [[null, teams]] : EU_LEAGUES.map(([lg]) => lg).sort((a, b) => (EU_NAT[b] === p.nat) - (EU_NAT[a] === p.nat))
      .map(lg => [lg, teams.filter(x => x.t.lg === lg)]).filter(([, g]) => g.length);
    const listHtml = groups.map(([lg, g]) => `${lg ? `<b class="sv-nat">${NATIONS[EU_NAT[lg]].name} <small class="muted">${g.length} squadr${g.length > 1 ? 'e' : 'a'}</small></b>` : ''}<div class="sv-list">${g.map(row).join('')}</div>`).join('');
    const jumpTxt = this.svZone === 'L' && inEu(p) ? `<p class="small warn">Dall'Europa la lega americana è un altro mondo: i dirigenti lo prendono solo se è più forte di chi hanno già in quel ruolo. Quando il suo contratto è scaduto è un po' più facile.</p>` : '';
    const late = S.phase === 'reg' ? `<p class="small warn">${!lgOpen() ? `La stagione è iniziata: i club europei comprano fino alla ${EU_REG_WEEKS}ª settimana, verso fine febbraio, ma ogni settimana offrono un po' meno.` : lgMktOpen() ? `La stagione è iniziata e le squadre offrono un po' meno ogni settimana. Nella lega americana si firma fino alla ${SV_REG_WEEKS}ª settimana, in Europa fino alla ${EU_REG_WEEKS}ª, verso fine febbraio.` : `Nella lega americana il mercato è chiuso. In Europa i club comprano fino alla ${EU_REG_WEEKS}ª settimana, verso fine febbraio, ma ogni settimana offrono un po' meno.`}</p>` : '';
    const done = Object.entries(res);
    this.openModal(`<h3>${ic('search')} Cerca una squadra per ${esc(p.name)}</h3>
      ${presTeams().filter(id => id !== p.team).map(id => `<button class="btn sv-own" onclick="UI.presCli(${pid},${id})">${ic('crown')} Portalo nei tuoi ${esc(S.teams[id].name)}</button>`).join('')}
      <p class="small">Senti fino a ${SV_MAX} squadre alla volta: vedi quanto sono interessate e cosa ne pensa lui. Chi è molto interessato offre subito, chi lo è meno offre meno.${unl('asta') ? ' A chi è tiepido puoi <b>proporre tu</b> un contratto.' : ''}</p>${late}
      ${jumpTxt}
      ${p.team != null ? `<p class="small warn">Ha ancora ${p.years} ann${p.years > 1 ? 'i' : 'o'} di contratto con i ${esc(S.teams[p.team].name)}: chi lo prende deve pagare la clausola, quindi qualcuno ci pensa due volte. Se se ne va, il rapporto con i ${esc(S.teams[p.team].name)} cala di ${mktHit(p)}.</p>` : ''}
      <div class="pref">${PREFS[prefOf(p)][0]} Per lui conta soprattutto <b>${PREFS[prefOf(p)][1]}</b>.</div>
      ${offers.length ? `<div class="actions"><button class="btn primary" onclick="UI.negotiation(${pid})">Vai alle offerte (${offers.length})</button></div>` : ''}
      ${done.length ? `<div class="sv-res"><b class="sv-h">Chi ha risposto questa settimana</b>${done.map(([tid, r]) => { const t = S.teams[tid], j = playerJudge(p, +tid);
        return `<div class="sv-row"><span class="sv-t"><b>${esc(teamName(t))}</b><small><span class="sv-lv ${SV_LV[r.lvl][1]}">${SV_LV[r.lvl][0]} · ${r.c}%</span> <span class="sv-j ${j.cls}">${j.word}</span></small>
          <small>${r.oid && S.offers.some(o => o.id === r.oid) ? `Offerta: <b>${fmtM(S.offers.find(o => o.id === r.oid).salary)}</b>` : r.lvl === 'basso' ? `Per ora non offrono niente${dirFit(p, +tid)[0] < 0 ? `: ${esc(dirFit(p, +tid)[1])}` : ''}` : r.oid ? 'Offerta non più valida' : 'Non hanno spazio nel monte ingaggi'}</small></span>
          ${r.lvl !== 'alto' && !r.pushed && unl('asta') ? `<button class="btn sm" onclick="UI.pushModal(${pid}, ${tid})">Proponi tu</button>` : r.pushed ? '<small class="muted">proposta fatta</small>' : ''}</div>`; }).join('')}</div>` : ''}
      <b class="sv-h">${done.length ? 'Senti altre squadre' : 'Scegli chi sentire'}</b>${chips}${pickedHtml}
      ${!lgOpen() ? '<p class="small muted">Le squadre della lega americana per ora non ti rispondono: prima fatti un nome in Europa.</p>' : ''}
      ${teams.length ? listHtml : all.length ? `<p class="small muted">Nessuna squadra con questi filtri: prova ad allargarli.</p>` : '<p class="small muted">Qui hai già sentito tutte le squadre questa settimana.</p>'}
      <div class="actions sv-go"><button class="btn primary" id="sv-go" onclick="UI.doSurvey(${pid})" ${pre.size ? '' : 'disabled'}>Senti le squadre scelte (<span id="sv-n">${pre.size}</span>/${SV_MAX})</button></div>`);
  },
  mktModal(pid) {
    const p = P(pid), t = teamOf(p), n = S.offers.filter(o => o.pid === pid && !o.ext).length;
    const head = `<div class="tk-head">${avatarSVG(p, 56)}<div><h3>${esc(p.name)} sul mercato</h3><p class="muted small">${POS_NAME[p.pos]} · ${p.age} anni · valutazione ${p.ovr} · ${fmtM(p.salary)} per ${p.years} ann${p.years > 1 ? 'i' : 'o'} · ${esc(teamName(t))}</p></div></div>`;
    if (onMkt(p)) return this.openModal(`${head}
      <p>È sul mercato: cerca le squadre per lui. Se una lo prende, paga la clausola ai ${esc(t.name)} e lui cambia maglia.</p>
      <p class="small">Il rapporto con i ${esc(t.name)} è <b>${relLabel(teamRel(t.id))}</b>; se se ne va cala di ${mktHit(p)}.</p>
      <div class="actions">${n ? `<button class="btn primary" onclick="UI.negotiation(${pid})">Offerte (${n})</button>` : ''}
        <button class="btn ${n ? '' : 'primary'}" onclick="UI.svModal(${pid})">${ic('search')} Cerca squadra</button>
        <button class="btn bad" onclick="UI.doMkt(${pid}, false)">Toglilo dal mercato</button></div>`);
    if (!mktWindow()) return this.openModal(`${head}<p>Adesso il mercato è chiuso. Riapre in estate e in Europa resta aperto fino alla ${EU_REG_WEEKS}ª settimana di stagione, verso fine febbraio.</p><div class="actions"><button class="btn" onclick="UI.closeModal()">Ok</button></div>`);
    this.openModal(`${head}
      <p>Ha ancora ${p.years} ann${p.years > 1 ? 'i' : 'o'} di contratto, ma in Europa si può cambiare squadra prima: la squadra che lo prende paga la clausola ai ${esc(t.name)}.</p>
      <p class="small">I ${esc(t.name)} non la prenderanno bene. Appena lo metti sul mercato il rapporto con loro cala di ${MKT_LIST_HIT}; se poi se ne va, cala di altri <b>${mktHit(p)}</b>, e un club arrabbiato ti offre meno e ti ascolta meno. Oggi il rapporto è <b>${relLabel(teamRel(t.id))}</b>.</p>
      <div class="pref">${PREFS[prefOf(p)][0]} Per lui conta soprattutto <b>${PREFS[prefOf(p)][1]}</b>.</div>
      <div class="actions"><button class="btn primary" onclick="UI.doMkt(${pid}, true)">Mettilo sul mercato</button><button class="btn" onclick="UI.closeModal()">Lascia stare</button></div>`);
  },
  buyoutModal(pid) {
    const p = P(pid), t = teamOf(p), cost = buyoutCost(p);
    const head = `<div class="tk-head">${avatarSVG(p, 56)}<div><h3>${esc(p.name)} torna in Europa</h3><p class="muted small">${POS_NAME[p.pos]} · ${p.age} anni · valutazione ${p.ovr} · ${fmtM(p.salary)} per ${p.years} ann${p.years > 1 ? 'i' : 'o'} · ${esc(teamName(t))}</p></div></div>`;
    this.openModal(`${head}
      <p>Rescinde il contratto con i ${esc(t.name)} e torna a giocare in Europa. La penale la paga lui: <b>${fmt$(cost)}</b>, il ${Math.round(BUYOUT_RATE * 100)}% di quello che gli resta da prendere.</p>
      ${qh(`Da svincolato lo cercano solo i club europei, fino alla fine di questa stagione. In Europa gli stipendi sono molto più bassi, quindi anche la tua commissione. I ${t.name} non la prenderanno bene: il rapporto con loro cala di ${BUYOUT_HIT} (oggi è ${relLabel(teamRel(t.id))}).`)}
      <div class="pref">${PREFS[prefOf(p)][0]} Per lui conta soprattutto <b>${PREFS[prefOf(p)][1]}</b>.</div>
      <div class="actions"><button class="btn primary" id="buyout-go" onclick="UI.doBuyout(${pid})">Rescindi e torna in Europa</button><button class="btn" onclick="UI.closeModal()">Lascia stare</button></div>`);
  },
  doBuyout(pid) {
    const r = buyout(pid); save(); this.render(); toast(r.msg, r.type);
    if (r.type === 'good') this.svModal(pid); else this.closeModal();
  },
  doMkt(pid, on) {
    const r = putOnMkt(pid, on); save(); this.render();
    toast(r.msg, r.type);
    if (on && r.type === 'good') this.svModal(pid); else this.closeModal();
  },
  svCount(el, pid) {
    const sel = this.svSel || (this.svSel = new Set()), tid = +el.value;
    if (el.checked && sel.size >= SV_MAX) { el.checked = false; return toast(`Al massimo ${SV_MAX} squadre alla volta.`, 'info'); }
    el.checked ? sel.add(tid) : sel.delete(tid);
    const box = document.querySelector('.modal-box'), y = box.scrollTop;
    this.svModal(pid); box.scrollTop = y;
  },
  doSurvey(pid) {
    const tids = [...(this.svSel || [])];
    if (!tids.length) return toast('Scegli almeno una squadra.', 'info');
    const r = survey(pid, tids); this.svSel = new Set(); save(); this.render(); this.svModal(pid);
    const box = document.querySelector('.sv-res'); if (box) box.scrollIntoView({ block: 'start' });
    toast(r.msg, r.type, r.type === 'good' ? 'Ti hanno risposto!' : undefined);
  },
  pushModal(pid, tid) {
    const p = P(pid), t = S.teams[tid], r = svRes(p)[tid], j = playerJudge(p, tid);
    const val = marketValue(p, tid) * fsMarketMult(tid), room = roomFor(p, tid);
    const v = rsDown(Math.max(salMin(tid), Math.min(room, val * 0.92)), tid);
    this.openModal(`<h3>Proponi un contratto ai ${esc(t.name)}</h3>
      <p class="small">Sono ${SV_LV[r.lvl][0].toLowerCase()}. Proponi tu il contratto: più chiedi poco rispetto al suo valore (<b>${valRange(p, tid)}</b>), più è facile che dicano sì. Se dicono no, il rapporto con loro cala un po'.</p>
      <p class="small">Lui: <span class="sv-j ${j.cls}">${j.word}</span> <span class="muted">(${esc(j.why)})</span>. Spazio nel loro monte ingaggi: <b>${fmtM(room)}</b>.</p>
      <div class="neg-form">
        <div class="lbl">Stipendio che proponi (all'anno)${salStepper('pu-s', v, tid, room)}</div>
        <div class="lbl">Anni${dropdown('pu-y', [1, 2, 3, 4, 5].map(y => [y, y === 1 ? '1 anno' : y + ' anni']), preferredYears(p), { on: `UI.pushCalc(${pid}, ${tid})`, label: 'Anni:' })}</div>
      </div>
      <label class="pr-row"><input type="checkbox" id="pu-l" onchange="UI.pushCalc(${pid}, ${tid})"><span>Convincili: cena con il direttore sportivo e un video dei suoi canestri migliori (${fmt$(pushCost(p, tid))})</span></label>
      <div class="tk-odds"><span>Probabilità che dicano sì</span><b id="pu-c">-</b></div>
      <div class="actions"><button class="btn primary" onclick="UI.doPush(${pid}, ${tid})">Proponi</button><button class="btn" onclick="UI.svModal(${pid})">Indietro</button></div>`);
    document.getElementById('pu-s').addEventListener('input', () => this.pushCalc(pid, tid));
    this.pushCalc(pid, tid);
  },
  pushCalc(pid, tid) {
    const el = document.getElementById('pu-c'); if (!el) return;
    const c = pushChance(P(pid), tid, rs(salRead('pu-s', tid), tid), +document.getElementById('pu-y').value, document.getElementById('pu-l').checked);
    el.textContent = Math.round(c * 100) + '%'; el.className = c > .6 ? 'good' : c > .3 ? 'warn' : 'bad';
  },
  doPush(pid, tid) {
    const r = pushOffer(pid, tid, salRead('pu-s', tid), +document.getElementById('pu-y').value, document.getElementById('pu-l').checked);
    save(); this.render();
    if (r.ok) this.negotiation(pid); else this.svModal(pid);
    toast(r.msg, r.type, r.ok ? 'Proposta accettata!' : undefined);
  },

  /* ---------- Consiglia a una squadra ---------- */
  recModal(pid) {
    const p = P(pid);
    if (p.team != null && !p.school) return this.tradeModal(pid);
    if (p.team == null && !p.school && isClient(p)) return this.svModal(pid);
    if (p.school && !draftReady(p)) return this.openModal(`<h3>${ic('megaphone')} Consiglia ${esc(p.name)}</h3><p>Ha ${p.age} anni: arriverà al Draft solo nel ${draftYear(p)}. Fino ad allora le squadre lo guardano crescere, ma non lo mettono in lista.</p><div class="actions"><button class="btn" onclick="UI.closeModal()">Ok</button></div>`);
    const teams = LT().filter(t => t.id !== p.team).map(t => ({ t, c: recChance(p, t.id), slot: draftSlot(t.id), rel: teamRel(t.id) }));
    teams.forEach(x => x.need = needOf(x.t.id, p.pos).lvl);
    teams.sort((a, b) => b.c - a.c || b.need - a.need || a.slot - b.slot);
    const done = p.lastRec === S.turn;
    const intro = p.school
      ? `Consiglia ${esc(p.name)} a una squadra: se ti ascoltano, lo sceglieranno al Draft se è ancora libero al loro turno.${p.recBoost ? ` Una squadra lo ha già messo in lista${p.promise != null ? ` (i ${esc(S.teams[p.promise].name)})` : ''}: puoi spostarlo da un'altra, ma nelle previsioni non salirà di più.` : ' La prima volta che ti ascoltano sale anche nelle previsioni.'} Oggi è proiettato alla <b>#${draftProjection(p)}</b>.`
      : p.team == null ? `Consiglia ${esc(p.name)} a una squadra: se ti ascoltano, gli fanno un'offerta.`
        : `Proponi ${esc(p.name)} a un'altra squadra: se ti ascoltano, organizzano uno scambio.`;
    this.openModal(`<h3>${ic('megaphone')} Consiglia ${esc(p.name)}</h3><p class="small">${intro}</p>
      ${qh(`Accanto a ogni squadra vedi i ruoli in cui ha più bisogno: se cerca proprio ${POS_ART[p.pos]}, ti ascolta più volentieri. Più è buono il tuo rapporto con la squadra, più ti danno retta. Se non ti ascoltano, il rapporto cala un po'. Puoi parlarne con una squadra a settimana.`)}
      ${done ? '<p class="warn">Ne hai già parlato con una squadra questa settimana.</p>' : ''}
      <div class="rec-list">${teams.map(({ t, c, slot, rel }) => `<div class="rec">
        <span class="rec-t"><b>${esc(teamName(t))}</b><span class="needs">${needChips(t.id, p.pos)}</span><small>${p.school ? `scelta #${slot} · ` : ''}rapporto ${relLabel(rel)}</small></span>
        <span class="rec-c ${c > .6 ? 'good' : c > .3 ? 'warn' : 'bad'}">${Math.round(c * 100)}%</span>
        <button class="btn sm primary" onclick="UI.doRecommend(${pid}, ${t.id})" ${done ? 'disabled' : ''}>Consiglia</button></div>`).join('')}</div>`);
  },
  campModal(pid) {
    const p = P(pid), lg = legendFor(p), done = p.campSeason === S.season;
    this.openModal(`<h3>${ic('dumbbell')} Camp con ${esc(lg)}</h3>
      <p class="small">La leggenda ${esc(lg)} può allenare ${esc(p.name)} (${careerPhase(p).join(' ').toLowerCase()}, ${p.age} anni, valutazione ${p.ovr}). I giovani migliorano di più, i veterani rallentano il declino. Contano anche il carattere e la voglia di lavorare.</p>
      ${done ? '<p class="warn">Ha già fatto il camp in questa stagione.</p>' : ''}
      <div class="rec-list">${CAMPS.map(c => { const [lo, hi] = campPreview(p, c); return `<div class="rec">
        <span class="rec-t"><b>${campLabel(c)}</b><small>Miglioramento previsto: ${lo === hi ? `+${lo}` : `da +${lo} a +${hi}`} di valutazione${p.age <= 25 && c.id === 2 ? ' · può alzare il potenziale' : ''}</small></span>
        <button class="btn sm primary" onclick="UI.doCamp(${pid}, ${c.id})" ${done || S.cash < campCost(p, c) ? 'disabled' : ''}>${fmt$(campCost(p, c))}</button></div>`; }).join('')}</div>`);
  },
  doCamp(pid, ci) { const r = legendCamp(pid, ci); save(); this.closeModal(); this.render(); toast(r.msg, r.type, r.type === 'good' ? 'Allenamento!' : undefined); },
  doSponsor(pid) {
    const r = seekSponsor(pid), p = P(pid); save(); this.render();
    if (!r.started) { toast(r.msg, r.type); return this.player(pid); }
    this.openModal(`<div class="tk-head">${avatarSVG(p, 56)}<div><h3>Caccia allo sponsor</h3><p class="muted small">${esc(p.name)}</p></div></div>
      <p>${esc(r.msg)}</p>
      <div class="actions"><button class="btn primary" onclick="UI.player(${pid})">Ok</button></div>`);
  },
  // in Home: chi è scontento, perché, e il consiglio per accontentarlo
  moodCards() {
    const list = clients().filter(p => p.team != null && !p.tradeReq).map(p => [p, moodTip(p)]).filter(x => x[1]).sort((a, b) => b[0].ovr - a[0].ovr);
    if (!list.length) return '';
    const shown = list.slice(0, 3);
    return `<section class="box mood-box"><div class="box-h"><h2>Clienti scontenti</h2><span class="pill warn">${list.length}</span></div><div class="rowlist">${shown.map(([p, m]) => `<button class="row mood-row" onclick="UI.player(${p.id})">${avatarSVG(p, 36)}<span class="row-t"><b>${esc(p.name)} <span class="${m.mood[2]}">${m.mood[1].toLowerCase()} ${m.why}</span></b><small>${esc(m.txt)}</small><small class="mood-tip"><b>Consiglio:</b> ${esc(m.tip)}</small></span><span class="go">›</span></button>`).join('')}</div>
      ${list.length > shown.length ? `<p class="small muted">E altri ${list.length - shown.length} in Clienti → Da accontentare.</p>` : ''}</section>`;
  },
  spCards() {
    return (S.spRes || []).map((r, i) => {
      const p = P(r.pid); if (!p) return '';
      return `<div class="ev sp-res"><div class="ev-top"><div class="ev-av">${avatarSVG(p, 54)}<span>${ic('coin')}</span></div>
        <div><h3>${r.ok ? `${esc(p.name)} ha uno sponsor!` : `Niente sponsor per ${esc(p.name)}, per ora`}</h3>
        <p>${r.ok ? `${esc(r.brand)} lo mette sotto contratto: ${fmtM(r.value)} l'anno per ${r.years} ann${r.years > 1 ? 'i' : 'o'}. A te va il ${Math.round(SPONSOR_CUT * 100)}%, cioè ${fmt$(r.value * 1e6 * SPONSOR_CUT)} l'anno.` : `I marchi hanno ascoltato, ma nessuno ha detto sì. Fra qualche settimana puoi riprovare: se cresce o diventa più famoso, è più facile.`}</p>
        <button class="btn sm primary" onclick="UI.spSeen(${i})">Ho capito</button></div></div></div>`;
    }).join('');
  },
  spSeen(i) { (S.spRes || []).splice(i, 1); save(); this.render(); },
  doRecommend(pid, tid) { const r = recommend(pid, tid); save(); this.closeModal(); this.render(); toast(r.msg, r.type, r.type === 'good' ? 'Ti hanno ascoltato!' : undefined); },

  /* ---------- Trattative ---------- */
  negotiation(pid, selId = null, msg = '') {
    const p = P(pid);
    const offers = S.offers.filter(o => o.pid === pid);
    if (!offers.length) { this.closeModal(); this.render(); return; }
    const sel = offers.find(o => o.id === selId) || offers[0];
    const pr = PREFS[prefOf(p)];
    const others = offers.filter(o => o.id !== sel.id);
    const best = others.length ? Math.max(...others.map(o => o.salary)) : 0;
    this.openModal(`
      <div class="tk-head">${avatarSVG(p, 56)}<div><h3>Trattative per ${esc(p.name)}</h3>
        <p class="muted small">${p.pos} · ${p.age} anni · valutazione ${p.ovr} · valore stimato <b>${valRange(p, sel.teamId)}</b>${isEuT(S.teams[sel.teamId]) && lgOpen() && p.ovr >= 66 ? ` (in Europa; nella lega ${valRange(p, LT()[0].id)})` : ''} · commissione ${p.comm}%</p></div></div>
      <div class="pref">${pr[0]} Per lui conta soprattutto <b>${pr[1]}</b>. Se firma dove non gli piace, il rapporto con te ne risente.</div>
      ${onMkt(p) && !sel.ext ? `<p class="small warn">È ancora sotto contratto con i ${esc(teamName(teamOf(p)))}: se firma qui, la sua nuova squadra paga la clausola e il tuo rapporto con i ${esc(teamOf(p).name)} cala di ${mktHit(p)}.</p>` : ''}
      ${offers.map(o => { const [f, why] = teamFit(p, o.teamId, o.salary); const wl = weeksLeft(o); return `<div class="offer ${o.id === sel.id ? 'sel' : ''}" onclick="UI.negotiation(${pid}, ${o.id})" style="cursor:pointer">
        <div class="of-top"><b>${esc(teamName(S.teams[o.teamId]))}</b>${o.ext ? '<span class="tag">rinnovo</span>' : ''}${o.final ? '<span class="tag inj">offerta finale</span>' : ''}<span class="fit">${fitIcon(f)} ${esc(why)}</span></div>
        <div>${fmtM(o.salary)} × ${o.years} ann${o.years > 1 ? 'i' : 'o'} · totale ${fmtM(o.salary * o.years)}</div>
        ${prefOf(p) === 'minuti' ? '' : `<div class="small role-line">Ruolo: <b>${roleTxt(p, o.teamId)}</b></div>`}
        <div class="small">${dirLabel(o.teamId)}: ${esc(dirFit(p, o.teamId)[1])}</div>
        ${xferDue(p, xferFrom(p), o.teamId) ? `<div class="small good">Bonus trasferimento per te: <b>${fmt$(xferAmt(p, o.teamId, o.salary))}</b></div>` : ''}
        <div class="small muted">Pazienza della squadra: <span class="patience">${'<i class="pip"></i>'.repeat(Math.max(0, o.patience))}${'<i class="pip off"></i>'.repeat(Math.max(0, (o.pmax || 3) - o.patience))}</span> · rapporto ${relLabel(teamRel(o.teamId))}${wl != null ? ` · <span class="${wl <= 1 ? 'warn' : ''}">⏳ ${wl <= 1 ? 'scade questa settimana' : `ancora ${wl} settimane`}</span>` : ''}</div>
      </div>`; }).join('')}
      ${msg ? `<p class="warn">${esc(msg)}</p>` : ''}
      <h3 style="margin-top:14px">Trattativa con ${esc(S.teams[sel.teamId].name)}</h3>
      <p class="small muted">Il loro direttore sportivo è ${GM_STYLES[gmStyle(sel.teamId)]}.</p>
      ${sel.final ? '<p class="small warn">Dicono che è la loro ultima offerta. Se chiedi di più rischi che se ne vadano, ma a volte è un bluff.</p>' : ''}
      <div class="neg-form">
        <div class="lbl">Stipendio che chiedi (all'anno)${salStepper('ask', sel.salary * (sel.final ? 1.06 : 1.12), sel.teamId)}</div>
        <div class="lbl">Anni${dropdown('yrs', [1, 2, 3, 4, 5].map(y => [y, y === 1 ? '1 anno' : y + ' anni']), sel.years, { label: 'Anni:' })}</div>
      </div>
      ${qh(`Ogni squadra ha un limite che non dice. Più chiedi vicino a quel limite, più ci pensano: a volte accettano, a volte rilanciano a metà strada. Ogni rilancio consuma la loro pazienza, e chiedere troppo la fa finire prima. Quando dicono "ultima offerta" possono bluffare, ma se dicono sul serio e insisti, se ne vanno. <b>Contratto corto</b>: se migliora, il prossimo sarà più ricco (e anche la tua commissione), ma rischi se si infortuna o cala. <b>Contratto lungo</b>: soldi sicuri. ${p.age >= 30 ? 'A questa età preferisce la sicurezza.' : hasTrait(p, 'ambizioso') && p.age <= 25 ? 'Da ambizioso preferirebbe un contratto corto.' : ''}`)}
      <div class="actions">
        <button class="btn good" onclick="UI.doAccept(${sel.id})">Accetta ${fmtM(sel.salary)} × ${sel.years}</button>
        <button class="btn primary" onclick="UI.doCounter(${pid}, ${sel.id})">${sel.final ? 'Insisti' : 'Controproposta'}</button>
        <button class="btn bad" onclick="UI.doReject(${pid}, ${sel.id})">Rifiuta</button>
      </div>
      ${svOpen(p) && isClient(p) ? `<div class="actions"><button class="btn" id="t-offri" onclick="UI.svModal(${pid})">${ic('search')} Offri ad altre squadre</button></div>` : ''}
      ${sel.lev || sel.final || !unl('asta') ? '' : `<div class="lev">
        <b>📢 Gioca la carta dell'asta</b>
        ${qh(`Dì ai ${esc(S.teams[sel.teamId].name)} che hai un'offerta più alta: possono rilanciare, fermarsi o ritirarsi. ${best ? `La tua offerta migliore vera è <b>${fmtM(best)}</b>.` : 'Non hai altre offerte: sarebbe un bluff.'} Se bluffi e ti scoprono, ritirano l'offerta. Una volta sola per squadra.`)}
        <div class="lev-row">${salStepper('claim', best > sel.salary ? best : sel.salary * 1.15, isEuT(S.teams[sel.teamId]) && best <= EU_MAX ? sel.teamId : null)}<button class="btn sm" onclick="UI.doLeverage(${pid}, ${sel.id})">Cita questa offerta</button></div>
      </div>`}`);
  },
  doLeverage(pid, oid) {
    const o = S.offers.find(x => x.id === oid), eu = o && isEuT(S.teams[o.teamId]) && document.querySelector('[data-id="claim"]').dataset.step === '50';
    const r = leverage(oid, +document.getElementById('claim').value / (eu ? 1000 : 1)); save(); this.render();
    toast(r.msg, r.type, r.type === 'good' ? 'Rilancio!' : r.type === 'bad' ? 'Ops!' : undefined);
    if (S.offers.some(o => o.pid === pid)) this.negotiation(pid, r.done ? null : oid); else this.closeModal();
  },
  doAccept(oid) { const r = acceptOffer(oid); save(); this.closeModal(); this.render(); if (r && r.msg) toast(r.msg, 'bad'); else toast('Contratto firmato!', 'good'); },
  doCounter(pid, oid) {
    const o = S.offers.find(x => x.id === oid); if (!o) return;
    const ask = rs(salRead('ask', o.teamId), o.teamId), yrs = +document.getElementById('yrs').value;
    if (!(ask >= salMin(o.teamId))) return toast(`Minimo ${fmtM(salMin(o.teamId))}.`);
    const r = negotiate(oid, Math.min(ask, salMax(o.teamId)), yrs);
    save();
    if (r.done && !S.offers.some(o => o.pid === pid)) { this.closeModal(); this.render(); toast(r.msg); return; }
    this.render(); this.negotiation(pid, r.done ? null : oid, r.msg);
  },
  doReject(pid, oid) {
    const o = S.offers.find(x => x.id === oid);
    S.offers = S.offers.filter(x => x.id !== oid);
    if (o) changeTeamRel(o.teamId, -2);
    if (o) addNews(`❌ Rifiutata l'offerta dei ${esc(teamName(S.teams[o.teamId]))} per ${esc(P(pid).name)}.`);
    save(); this.render(); this.negotiation(pid);
  },

  /* ---------- Scheda giocatore ---------- */
  happyBox(p) {
    const h = happiness(p); if (!h) return '';
    const cls = v => v >= 0.3 ? 'good' : v >= -0.3 ? 'warn' : 'bad';
    const m = moodOf(h.tot);
    return `<div class="happy"><div class="happy-h"><span class="mood ${m[2]}">${m[1]}</span><small>Per lui conta: <b>${PREFS[h.pref][1]}</b></small></div>
      ${p.tradeReq ? `<div class="treq">${ic('alert')}<span><b>Chiede di essere ceduto:</b> ${esc(p.tradeReq.why)}.</span>${h.pref === 'europa' && buyoutable(p) ? (buyoutWhyNot(p) ? `<span class="small treq-no">${esc(buyoutWhyNot(p))} Intanto prova a renderlo più contento.</span>` : `<button class="btn sm primary" id="t-eu" onclick="UI.buyoutModal(${p.id})">Torna in Europa</button>`) : tradeWhyNot(p) ? `<span class="small treq-no">Per ora non si può scambiare. ${esc(tradeWhyNot(p))} Intanto prova a renderlo più contento.</span>` : `<button class="btn sm primary" onclick="UI.tradeModal(${p.id})">Proponi uno scambio</button>`}</div>` : ''}
      ${h.rows.map(r => `<div class="happy-r"><span class="happy-l"><i class="dot ${cls(r.v)}"></i>${r.label}</span><small>${esc(r.txt)}</small></div>`).join('')}
      ${p.tradeReq ? '' : `<div class="happy-w">${ic('chat')}<span>${h.tot < -0.2 ? '<b>Consiglio:</b> ' : ''}${esc(h.wish)}</span></div>`}</div>`;
  },
  ptab: 'info',
  player(pid, tab) {
    const p = P(pid); if (!p) return toast('Questo giocatore non è più nella lega.', 'info');
    this.openPid = pid;
    const t = teamOf(p), mine = isClient(p), ex = exact(p);
    const c = p.career;
    if (tab) this.ptab = tab; else if (this.ptabPid !== pid) this.ptab = 'info';
    this.ptabPid = pid;
    const T = this.ptab;
    const offers = S.offers.filter(o => o.pid === p.id).length;
    const head = `<div class="pc-head">${avatarSVG(p, 64)}
        <div class="pc-ht"><div class="pc-name">${esc(p.name)} ${mine ? '<span class="tag fa">tuo cliente</span>' : ''}</div>
        <div class="pc-sub">${POS_IT[p.pos]} · ${p.age} anni · potenziale ${ex ? '' : '~'}${shownPot(p)}</div>
        <div class="phase">${careerPhase(p).join(' ')}${p.injDebt ? ` · forma −${p.injDebt}` : ''}</div></div>
        <div class="ovr ovb t-${ovrTier(p)}">${ex ? '' : '~'}${shownOvr(p)}</div></div>
      <div class="seg ptabs">${[['info', 'Sintesi'], ['car', 'Statistiche'], ['story', 'Storia']].map(([k, l]) => `<button class="${T === k ? 'on' : ''}" onclick="UI.player(${pid}, '${k}')">${l}</button>`).join('')}</div>`;
    let body = '';
    if (T === 'info') body = `<dl class="rows">
        <dt>Squadra</dt><dd>${t ? esc(teamName(t)) + ' · #' + p.num : p.school ? esc(p.school) : 'Free agent'}</dd>
        ${t ? `<dt>Ruolo</dt><dd>${roleTxt(p, t.id)}</dd>` : ''}
        ${p.school ? `<dt>Proiezione Draft</dt><dd>${projTxt(p)}</dd>` : ''}
        ${p.injury ? `<dt>Infortunio</dt><dd class="bad">${hurtTxt(p)}</dd>` : ''}
        ${t ? `<dt>Contratto</dt><dd>${fmtM(p.salary)} × ${p.years}</dd>` : ''}
        <dt>Agenzia</dt><dd>${mine ? esc(S.agency) : p.agency ? esc(p.agency) : 'Nessuna'}</dd>
        ${p.euLoyal ? `<dt>Cuore</dt><dd>Bandiera d'Europa: vuole giocare qui, non in America</dd>` : ''}
        ${mine ? `<dt>Commissione</dt><dd>${p.comm}%</dd><dt>Rapporto</dt><dd>${p.morale}/100</dd>` : ''}
        ${p.sponsors.length ? `<dt>Sponsor</dt><dd>${p.sponsors.map(s => `${esc(s.brand)} ${fmtM(s.value)} (${s.years}a)`).join('<br>')}</dd>` : ''}
        ${(p.promises || []).length ? `<dt>Promesse</dt><dd>${p.promises.map(pr => `${promiseStatus(p, pr)} ${esc(promLabel(p, pr.k))}${pr.season > S.season ? ' (prossima stagione)' : ''}`).join('<br>')}</dd>` : ''}
      </dl>
      ${mine && t ? this.happyBox(p) : ''}
      <div class="act-grid">
        ${mine ? `${offers ? `<button class="btn primary" onclick="UI.negotiation(${p.id})">Offerte (${offers})</button>` : ''}
          <button class="btn" onclick="UI.giftModal(${p.id})" ${p.lastContact === S.turn ? 'disabled' : ''}>${ic('heart')} Regalo</button>
          ${unl('cura') ? `<button class="btn" onclick="UI.careModal(${p.id})">${ic('star')} Cura e immagine</button>` : ''}
          ${p.team != null && !p.school && presOn(p.team) ? `<button class="btn" id="t-pres" onclick="UI.presCli(${p.id},${p.team})">${ic('crown')} Decidi da presidente</button>` : p.team != null && !p.school && isEuT(teamOf(p)) ? '' : p.team != null && !p.school && tradeWhyNot(p) ? `<button class="btn" disabled>${ic('swap')} Non scambiabile</button><p class="small muted trd-why">${esc(tradeWhyNot(p))}</p>` : `<button class="btn" onclick="UI.recModal(${p.id})">${p.team != null && !p.school ? ic('swap') + ' Scambio' : p.team == null && !p.school ? ic('search') + ' Cerca squadra' : ic('megaphone') + ' Consiglia'}</button>`}
          ${euMktable(p) && !presOn(p.team) ? (mktWhyNot(p) ? `<button class="btn" id="t-mkt" disabled>${ic('megaphone')} Non si può mettere sul mercato</button><p class="small muted trd-why">${esc(mktWhyNot(p))}</p>` : `<button class="btn" id="t-mkt" onclick="UI.mktModal(${p.id})">${ic('megaphone')} ${onMkt(p) ? 'Sul mercato' : 'Metti sul mercato'}</button>`) : ''}
          ${buyoutable(p) ? (buyoutWhyNot(p) ? `<button class="btn" id="t-buyout" disabled>${ic('globe')} Non può tornare in Europa ora</button><p class="small muted trd-why">${esc(buyoutWhyNot(p))}</p>` : `<button class="btn" id="t-buyout" onclick="UI.buyoutModal(${p.id})">${ic('globe')} Torna in Europa</button>`) : ''}
          ${unl('cura') ? `<button class="btn" onclick="UI.campModal(${p.id})" ${p.campSeason === S.season ? 'disabled' : ''}>${ic('dumbbell')} Camp</button>` : ''}
          ${p.spSearch != null ? `<button class="btn sp-wait" id="t-sp" disabled>${ic('coin')} Ricerca sponsor in corso · ${p.spSearch - S.turn > 1 ? 'risposta tra 1-2 settimane' : 'risposta la prossima settimana'}</button>` : !p.school && p.ovr >= 62 ? `<button class="btn" id="t-sp" onclick="UI.doSponsor(${p.id})" ${S.turn - (p.lastSponsorTry ?? -99) < 4 || p.sponsors.length >= 4 ? 'disabled' : ''}>${ic('coin')} Cerca sponsor (${fmt$(sponsorTryCost(p))})</button>` : ''}
          <button class="btn bad sm wide" onclick="UI.release(${p.id})">Interrompi rapporto</button>`
          : `<button class="btn primary" onclick="UI.pitchModal(${p.id})">${S.talks[p.id] ? 'Riprendi la trattativa' : 'Proponi agenzia'}</button>
          ${p.school ? `<button class="btn" onclick="UI.doCultivate(${p.id});UI.player(${p.id})" ${p.lastBond === S.turn ? 'disabled' : ''}>${ic('heart')} Coltiva (${fmt$(cultivateCost(p))})</button>` : ''}
          ${p.school ? `<button class="btn" onclick="UI.recModal(${p.id})">${ic('megaphone')} Consiglia</button>` : ''}
          ${!ex && p.school ? `<button class="btn" onclick="UI.doScout(${p.id});UI.player(${p.id})" ${scoutsLeft() <= 0 ? 'disabled' : ''}>${ic('eye')} Osserva (${fmt$(scoutCost(p))})</button>` : ''}`}
      </div>`;
    else if (T === 'car') body = `${t && p.gp ? `<div class="statbox"><span><b>${r1(avg(p, 'min'))}</b>min</span><span><b>${r1(avg(p, 'pts'))}</b>punti</span><span><b>${r1(avg(p, 'reb'))}</b>rimbalzi</span><span><b>${r1(avg(p, 'ast'))}</b>assist</span></div>
        <p class="small muted">Media in questa stagione, ${p.gp} partite.${p.last ? ` Ultima: ${p.last.pts} pt, ${p.last.reb} rb, ${p.last.ast} as, voto ${p.last.grade}.` : ''}</p>` : ''}
      <dl class="rows">
        ${p.cgp ? `<dt>In carriera</dt><dd>${p.cgp} gare · ${(p.cpts || 0).toLocaleString('it-IT')} pt · ${(p.creb || 0).toLocaleString('it-IT')} rb · ${(p.cast || 0).toLocaleString('it-IT')} as</dd>` : ''}
        ${p.hi && p.hi.pts ? `<dt>Massimi in una partita</dt><dd>${p.hi.pts} pt · ${p.hi.reb || 0} rb · ${p.hi.ast || 0} as</dd>` : ''}
        <dt>Palmarès</dt><dd>${c.seasons} stag. · ${c.titles} titoli · ${c.allstar} All-Star · ${c.mvp} MVP${c.eutitles ? ` · ${c.eutitles} ${c.eutitles > 1 ? 'titoli nazionali' : 'titolo nazionale'} in Europa` : ''}${c.cups ? ` · ${c.cups} ${EU_CUP}` : ''}${awTxt(c)}</dd>
        ${asCareer(c)}
        ${p.school ? '' : `<dt>In difesa</dt><dd>${defWord(p)}</dd>`}
        ${p.draftPick ? `<dt>Draft</dt><dd>scelta #${p.draftPick}</dd>` : ''}
        <dt>Valore di mercato</dt><dd>${ex ? '' : '~'}${fmtM(shownValue(p))}</dd>
        <dt>Popolarità</dt><dd>${Math.round(p.hype)}/100</dd>
      </dl>`;
    else body = `<p class="story">${esc(storyOf(p))}</p>
      <div class="traits">${traitChips(p)}</div>
      ${(p.traits || []).map(t => `<p class="small muted trait-desc"><b>${TRAITS[t].label}</b>: ${TRAITS[t].desc}</p>`).join('')}
      <dl class="rows"><dt>Nazionalità</dt><dd>${natName(p)}</dd><dt>Fisico</dt><dd>${bodyTxt(p)}</dd></dl>`;
    this.openModal(head + body);
  },

  release(pid) {
    this.ask(`Vuoi davvero interrompere il rapporto con <b>${esc(P(pid).name)}</b>? Perderai un po' di reputazione.`, 'Interrompi',
      () => { releaseClient(pid); save(); this.closeModal(); this.render(); });
  },
  // conferma dentro la pagina (confirm() del browser non funziona dentro claude.ai)
  ask(html, yesLabel, onYes) {
    this._yes = onYes;
    this.openModal(`<p>${html}</p><div class="actions"><button class="btn bad" onclick="UI._yes()">${yesLabel}</button>
      <button class="btn" onclick="UI.closeModal()">Annulla</button></div>`);
  },

  /* ---------- Lega ---------- */
  lgTab: null,
  // rosa di una squadra, ruolo per ruolo
  // la rosa come in palestra: metà campo con i titolari di oggi al loro posto, sotto la panchina (scelta dell'utente del 23/12/2026)
  /* La rosa si guarda in due modi (richiesta dell'utente del 26/12/2026, come la formazione e l'hub rosa nei giochi di calcio):
     in campo, oppure tutti in fila da ordinare. La scelta e l'ordine restano nella partita (S.rv).
     key: dove si trova, 'm' nella finestra della squadra, 'p' nella pagina del presidente */
  rvNow: {},
  rosterView(key, tid, tap = p => `UI.player(${p.id})`, note = null) {
    this.rvNow[key] = [tid, tap, note];
    return `<div class="rv" id="rv-${key}">${this.rvBody(key)}</div>`;
  },
  rvBody(key) {
    const [tid, tap, note] = this.rvNow[key], list = !!(S.rv && S.rv.list);
    return `<div class="pr-sg rv-sg"><button type="button" class="rv-court ${list ? '' : 'on'}" onclick="UI.rvSet('${key}',{list:0})">Formazione</button><button type="button" class="rv-list ${list ? 'on' : ''}" onclick="UI.rvSet('${key}',{list:1})">Lista</button></div>
      ${list ? this.rosterList(key, tid, tap) : this.rosterCourt(tid, tap, note)}`;
  },
  rvSet(key, o) { S.rv = { ...(S.rv || {}), ...o }; save(); document.getElementById('rv-' + key).innerHTML = this.rvBody(key); },
  // [voce del menu, valore da ordinare (prima il più basso), cosa mostra l'ultima colonna, titolo della colonna]
  RV_SORT: {
    ovr: ['valutazione', p => -p.ovr], pot: ['potenziale', p => -p.pot], sal: ['stipendio', p => -p.salary], age: ['età', p => p.age],
    pos: ['ruolo', p => POS_LIST.indexOf(p.pos)], end: ['scadenza del contratto', p => p.years, p => p.years === 1 ? 'estate' : p.years + ' anni', 'Scade'],
    min: ['minuti in campo', (p, m) => -m(p), (p, m) => m(p) ? '~' + m(p) : '-', 'Min.'], pts: ['punti a partita', p => p.gp ? -avg(p, 'pts') : 1, p => p.gp ? stepTxt(r1(avg(p, 'pts'))) : '-', 'Punti'],
  },
  // toccando un'altra voce si parte dal suo ordine normale, ritoccando la stessa si capovolge
  rvSort(key, k) { const v = S.rv || {}; this.rvSet(key, { by: k, rev: (v.by || 'ovr') === k && !v.rev ? 1 : 0 }); },
  rosterList(key, tid, tap) {
    const v = S.rv || {}, by = this.RV_SORT[v.by] ? v.by : 'ovr', [, val, show, head] = this.RV_SORT[by], now = depthChart(tid, true), min = p => (now.get(p.id) || {}).min || 0, ros = rosterOf(tid);
    if (!ros.length) return '<p class="muted">Nessuno in rosa.</p>';
    const l = [...ros].sort((a, b) => (val(a, min) - val(b, min)) * (v.rev ? -1 : 1) || b.ovr - a.ovr || a.id - b.id), mean = f => stepTxt(r1(ros.reduce((s, p) => s + f(p), 0) / ros.length));
    const sur = p => p.name.split(' ').slice(1).join(' ') || p.name; // con due cognomi uguali si aggiunge l'iniziale
    const th = (k, x, name) => `<button type="button" class="${by === k ? 'on' : ''}" onclick="UI.rvSort('${key}','${k}')" aria-label="Ordina per ${name || this.RV_SORT[k][0]}">${x}${by === k ? `<i>${v.rev ? '▴' : '▾'}</i>` : ''}</button>`;
    return `<div class="rv-dd">${dropdown('rv-by-' + key, Object.entries(this.RV_SORT).map(([k, x]) => [k, x[0]]), by, { on: `UI.rvSort('${key}',this.value)`, label: 'Ordina la rosa:', pre: 'Ordina: ' })}</div>
      <div class="rv-t"><div class="rv-h">${th('pos', 'Giocatore', 'ruolo')}${th('age', 'Età')}${th('ovr', 'Val')}${th('pot', 'Pot')}${show ? th(by, head) : th('sal', 'Stip.')}</div>
      ${l.map(p => { const c = k => by === k ? 'on' : ''; return `<button type="button" class="rv-r ${isClient(p) ? 'mine' : ''}" data-id="${p.id}" onclick="${tap(p)}" aria-label="${esc(p.name)}, ${POS_NAME[p.pos]}, ${p.age} anni, valutazione ${p.ovr}, potenziale ${p.pot}, ${fmtM(p.salary)} l'anno">
        <span class="rv-n">${avatarSVG(p, 28)}<span><b>${esc(ros.some(q => q !== p && sur(q) === sur(p)) ? p.name[0] + '. ' + sur(p) : sur(p))}</b><small>${p.pos}${p.injury ? ` <span class="bad">${ic('bandage')} ${p.injury} sett.</span>` : isClient(p) ? ' · tuo' : ''}</small></span></span>
        <span class="${c('age')}">${p.age}</span><span class="${c('ovr')}"><b class="ovb t-${ovrTier(p)}">${p.ovr}</b></span><span class="${c('pot')}">${p.pot}</span><span class="${show || by === 'sal' ? 'on' : ''}">${show ? show(p, min) : fmtM(p.salary)}</span></button>`; }).join('')}</div>
      <p class="small muted rv-f">${ros.length} giocatori · età media ${mean(p => p.age)} · valutazione media ${mean(p => p.ovr)}</p>`;
  },
  rosterCourt(tid, tap = p => `UI.player(${p.id})`, note = null) {
    const dc = depthChart(tid, false), now = depthChart(tid, true), roster = rosterOf(tid);
    const five = POS_LIST.map(pos => [pos, roster.find(p => { const e = now.get(p.id); return e && e.slot === 'start' && e.pos === pos; })]);
    const on = new Set(five.map(([, p]) => p && p.id)), min = p => (now.get(p.id) || {}).min || 0;
    const spot = ([pos, p]) => !p ? `<div class="rc-p p-${pos} none"><span class="rc-av">?</span><b>Nessuno</b><small>${pos}</small></div>`
      : `<button class="rc-p p-${pos} ${isClient(p) ? 'mine' : ''}" onclick="${tap(p)}" aria-label="${esc(p.name)}, ${POS_NAME[pos]}, valutazione ${p.ovr}">
        <span class="rc-av">${avatarSVG(p, 52)}<i class="ovb t-${ovrTier(p)}">${p.ovr}</i></span><b>${esc(p.name.split(' ').slice(1).join(' ') || p.name)}</b><small>${p.pos} · ~${min(p)} min</small></button>`;
    const row = p => {
      const e = now.get(p.id) || dc.get(p.id);
      return `<button class="tm-p ${isClient(p) ? 'mine' : ''}" onclick="${tap(p)}">${avatarSVG(p, 34)}
        <span class="tm-i"><b>${esc(p.name)}${isClient(p) ? ' <span class="tag fa">tuo</span>' : ''}${p.star || p.vip ? ' ' + ic('star', 'in star') : ''}</b>
          <small>${p.injury ? `<span class="bad">infortunato ${p.injury} sett.</span> · ` : ''}${roleLabel(e, p)}${e && e.min && !p.injury ? ` · ~${e.min} min` : ''}</small>
          <small>${p.age} anni · ${note ? note(p) : `${fmtM(p.salary)} per ${p.years} ann${p.years > 1 ? 'i' : 'o'}${p.gp ? ` · ${r1(avg(p, 'pts'))} pt` : ''}`}</small></span>
        <span class="tm-o"><small>VAL</small><b class="ovb t-${ovrTier(p)}">${p.ovr}</b></span></button>`;
    };
    const bench = roster.filter(p => !on.has(p.id)).sort((a, b) => min(b) - min(a) || rotCmp(a, b)), ok = bench.filter(p => !p.injury), out = bench.filter(p => p.injury);
    return `<div class="tm-pos">Quintetto titolare</div>
      <div class="rc-court"><svg viewBox="0 0 100 86" preserveAspectRatio="none" aria-hidden="true"><path d="M1 1H99V85H1ZM34 85V52H66V85M34 52a16 13 0 0 1 32 0M8 85V66C8 30 92 30 92 66V85M42 80H58"/></svg>${five.map(spot).join('')}</div>
      ${ok.length ? `<div class="tm-pos">Panchina</div>${ok.map(row).join('')}` : ''}${out.length ? `<div class="tm-pos">Infortunati</div>${out.map(row).join('')}` : ''}`;
  },
  teamModal(tid) {
    const t = S.teams[tid], pr = payroll(tid), stake = stakeOf(tid);
    const eu = isEuT(t), pw = eu ? 0 : powerRanking().findIndex(x => x.id === tid) + 1;
    const cupR = eu && cupOn() && S.cup.rec[tid];
    this.openModal(`<div class="tm-head">${teamChip(tid, true)}<div><h3>${esc(teamName(t))}</h3>
        <p class="small muted">${eu ? `${euRank(tid)}ª nel ${lgName(t.lg).toLowerCase()} · ${t.w}-${t.l} · ultime 10: ${last10(t)}${cupR ? ` · ${EU_CUP} ${cupR[0]}-${cupR[1]}` : ''}`
          : `${confRank(tid)}ª a ${CONF_NAME[confOf(t)]} · ${t.w}-${t.l} · ultime 10: ${last10(t)} · ${pw}ª nel power ranking`}</p></div></div>
      <div class="tm-facts"><span>Forza <b>${teamStrength(tid).toFixed(1)}</b></span><span>Monte ingaggi <b>${fmtM(pr)}</b></span>
        ${eu ? `<span>Liberi per stipendi <b class="${(presOn(tid) ? presRoom(tid) : t.budget - pr) >= EU_MIN ? 'good' : 'muted'}">${(presOn(tid) ? presRoom(tid) : t.budget - pr) >= EU_MIN ? fmtM(r2(presOn(tid) ? presRoom(tid) : t.budget - pr)) : 'nessuno'}</b></span>`
          : `<span>Spazio cap <b class="${CAP - pr > 0 ? 'good' : 'muted'}">${CAP - pr > 0 ? fmtM(CAP - pr) : 'nessuno'}</b></span>`}<span>Rapporto <b>${relLabel(teamRel(tid))}</b></span>${stake ? `<span>Tua quota <b class="gold">${stake}%</b></span>` : ''}</div>
      <p class="small"><b>${dirLabel(tid)}</b>: ${DIRS[teamDir(tid)][1]}. Direttore sportivo ${GM_STYLES[gmStyle(tid)]}.</p>
      <p class="small">Cercano: ${needChips(tid)}</p>
      ${this.rosterView('m', tid)}
      ${eu ? '' : `<div class="tm-pos">Scelte al Draft</div><div class="pks">${teamPicks(tid).map(k => `<span class="pk">${pickLabel(k)}</span>`).join('') || '<small class="muted">Le hanno cedute tutte.</small>'}</div>`}`);
  },
  // in Home durante i playoff: a che punto sono le squadre dei tuoi clienti
  poHomeCard() {
    const po = S.po, my = myTeamIds();
    const cur = tid => [...po.series].reverse().find(s => s.a === tid || s.b === tid);
    const rows = [...my].map(tid => {
      const s = cur(tid), t = S.teams[tid];
      if (!s) return `<li>${teamChip(tid)} <span class="muted">fuori dai playoff</span></li>`;
      const out = s.w != null && s.w !== tid, opp = S.teams[s.a === tid ? s.b : s.a].abbr, me = poWins(s, tid), them = poWins(s, s.a === tid ? s.b : s.a);
      const txt = po.champ === tid ? '<b class="gold">campioni!</b>' : out ? (s.round < 2 ? 'fuori al play-in' : s.round === 5 ? 'battuti in finale' : 'eliminati, ' + PO_ROUNDS[s.round].toLowerCase())
        : s.w === tid ? 'passano il turno' : s.bo === 1 ? `play-in contro ${opp}` : me > them ? `avanti <b>${me}-${them}</b> con ${opp}` : me < them ? `sotto <b>${me}-${them}</b> con ${opp}` : `<b>${me}-${them}</b> con ${opp}`;
      return `<li>${teamChip(tid)} <span class="${out ? 'muted' : ''}">${txt}</span></li>`;
    }).join('');
    return `<div class="po-banner live home">${ic('trophy')}<div><b>${po.champ != null ? 'Playoff finiti: ' + esc(teamName(S.teams[po.champ])) + ' campioni' : 'Playoff · ' + PO_ROUNDS[po.round]}</b>
      ${rows ? `<ul class="po-mylist">${rows}</ul>` : '<small>Nessun tuo cliente gioca i playoff, ma puoi seguirli lo stesso.</small>'}</div>
      <button class="btn sm primary" onclick="UI.openPlayoffs()">${po.champ != null ? 'Rivedi' : 'Tabellone'}</button></div>`;
  },
  v_conf(c, myTeams) {
    const st = confStandings(c), lead = st[0];
    return `<div class="tbl-wrap"><table class="conf-t">
        <tr><th>#</th><th>Squadra</th><th class="num">V</th><th class="num">P</th><th class="num">%</th><th class="num">Dist.</th><th class="num">Ult. 10</th><th class="num">Serie</th></tr>
        ${st.map((t, i) => { const gb = gamesBehind(t, lead); return `<tr class="${myTeams.has(t.id) ? 'mine' : ''}${i === 6 ? ' cutline' : ''}${i === 10 ? ' cutline out' : ''}"><td>${i + 1}</td><td><a class="tlink" href="#" onclick="UI.teamModal(${t.id});return false">${esc(teamName(t))}</a>${myTeams.has(t.id) ? ' <i class="po-dot"></i>' : ''}</td><td class="num">${t.w}</td><td class="num">${t.l}</td>
          <td class="num">${winPct(t).toFixed(3).replace(/^0/, '')}</td><td class="num">${gb ? String(gb).replace('.', ',') : '-'}</td><td class="num">${last10(t)}</td><td class="num">${streakTxt(t)}</td></tr>`; }).join('')}
      </table></div>
      ${qh(`Conference ${CONF_NAME[c]}. Le prime 6 vanno dritte ai playoff, dalla 7ª alla 10ª si giocano gli ultimi due posti nel play-in. Righe evidenziate: squadre con tuoi clienti. Tocca una squadra per vedere la rosa.`)}`;
  },
  v_power(myTeams) {
    const pw = powerRanking(), prev = S.powerPrev || {};
    return `<div class="tbl-wrap"><table>
        <tr><th>#</th><th></th><th>Squadra</th><th class="num">V-P</th><th class="num">Forza</th><th class="num">Monte ingaggi</th><th class="num">Spazio cap</th><th>Rapporto</th></tr>
        ${pw.map((t, i) => { const pr = payroll(t.id), was = prev[t.id], mv = was ? was - (i + 1) : 0;
          return `<tr class="${myTeams.has(t.id) ? 'mine' : ''}"><td>${i + 1}</td><td class="pw-mv ${mv > 0 ? 'good' : mv < 0 ? 'bad' : 'muted'}">${mv > 0 ? '↑' + mv : mv < 0 ? '↓' + (-mv) : '='}</td><td><a class="tlink" href="#" onclick="UI.teamModal(${t.id});return false">${esc(teamName(t))}</a> <small class="muted">${CONF_NAME[confOf(t)]}</small></td><td class="num">${t.w}-${t.l}</td>
          <td class="num">${teamStrength(t.id).toFixed(1)}</td><td class="num">${fmtM(pr)}</td><td class="num ${CAP - pr > 0 ? 'good' : 'muted'}">${CAP - pr > 0 ? fmtM(CAP - pr) : '-'}</td><td>${relLabel(teamRel(t.id))} <span class="muted">${teamRel(t.id)}</span></td></tr>`; }).join('')}
      </table></div>
      ${qh(`Le 30 squadre in ordine di forza vera: conta la rosa, ma con il passare delle settimane contano sempre di più i risultati e la forma delle ultime partite. Le frecce dicono quanti posti hanno guadagnato o perso dalla settimana scorsa. Tocca una squadra per vedere la rosa. Salary cap: ${fmtM(CAP)}.`)}`;
  },
  v_league() {
    if (!this.lgTab) { const t = clients().map(teamOf).find(t => t && !isEuT(t)); this.lgTab = t ? confOf(t) : 'E'; }
    const myTeams = new Set(clients().map(p => p.team));
    const rk = this.agencyRanking(), v = this.sub.league, agPos = rk.findIndex(r => r.mine) + 1;
    const myT = clients().map(teamOf).find(t => t && !isEuT(t)), myPos = myT ? confRank(myT.id) : 0;
    const myE = clients().map(teamOf).find(t => t && isEuT(t)), myEPos = myE ? euRank(myE.id) : 0;
    const euBox = { ic: 'globe', t: 'Europa', s: 'Cinque campionati e la Coppa', c: '#2a6fdb', n: myEPos ? myEPos + 'ª' : null, on: "UI.open('league','eu')" };
    return `
      ${S.po && lgOpen() ? `<div class="po-banner ${poOn() ? 'live' : ''}">${ic('trophy')}<div><b>${poOn() ? (S.po.champ != null ? 'Playoff finiti: ' + esc(teamName(S.teams[S.po.champ])) + ' campioni' : 'Playoff in corso: ' + PO_ROUNDS[S.po.round].toLowerCase()) : 'Playoff ' + esc(S.po.season)}</b>
        <small>${!poOn() && S.po.champ != null ? 'Campioni: ' + esc(teamName(S.teams[S.po.champ])) : 'Tabellone, risultati e partite in diretta'}</small></div><button class="btn sm primary" onclick="UI.openPlayoffs()">Tabellone</button></div>` : ''}
      ${!v ? `<h2 class="pg">Lega</h2><p class="pg-sub">${seasonLabel()} · ${phaseLabel()}</p>${this.caselle([
        ...(lgOpen() ? [] : [euBox]),
        { ic: 'trophy', t: 'Classifiche', s: lgOpen() ? 'Est, Ovest e power ranking' : 'La lega americana, che ti aspetta', c: '#4b2c83', n: myPos ? myPos + 'ª' : null, on: "UI.open('league','cls')" },
        ...(lgOpen() ? [euBox] : []),
        { ic: 'star', t: 'Migliori giocatori', s: 'I 15 più forti della lega', c: '#ff5a36', on: "UI.open('league','top')" },
        { ic: 'crown', t: 'Premi', s: 'MVP, quintetti e All-Star Weekend', c: '#b3261e', on: "UI.awI=null;UI.open('league','aw')" },
        { ic: 'medal', t: 'Record', s: 'Partita, stagione e carriera', c: '#f2b705', on: "UI.open('league','rec')" },
        { ic: 'building', t: 'Agenzie', s: `Sei la ${agPos}ª per stipendi gestiti`, c: '#1d1530', on: "UI.open('league','ag')" },
        { ic: 'deal', t: 'Sponsor', s: 'Il tuo rapporto con i marchi', c: '#19a39b', on: "UI.open('league','sp')" }])}`
      : `${this.backBar('league', 'Lega')}${v === 'cls' ? this.lgCls(myTeams) : v === 'eu' ? this.lgEu(myTeams) : v === 'top' ? this.lgTop() : v === 'aw' ? this.lgAw() : v === 'ag' ? this.lgAg(rk) : v === 'sp' ? this.lgSp() : `<div id="t-rec">${this.v_records()}</div>`}`}`;
  },
  euTab: null,
  // ogni tuo cliente in Europa: a che posto è la sua squadra in campionato e in Coppa
  euMine() {
    const L = clients().filter(p => p.team != null && isEuT(teamOf(p))); if (!L.length) return '';
    const st = cupStandings();
    const bar = (n, pos, gold) => `<div class="eu-pg" style="grid-template-columns:repeat(${n},1fr)" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${i + 1 === pos ? 'me' : i < gold ? 'g' : ''}">${i + 1 === pos || i === 0 || i === n - 1 ? i + 1 : ''}</i>`).join('')}</div>`;
    return `<div class="eu-cs">${L.map(p => {
      const t = teamOf(p), n = euTeams(t.lg).length, r = euRank(t.id), k = st.indexOf(t.id) + 1, played = t.w + t.l > 0, ff = cupOn() && S.cup.ff;
      const gap = k > 4 ? S.cup.rec[st[3]][0] - S.cup.rec[t.id][0] : 0, cg = k ? S.cup.rec[t.id][0] + S.cup.rec[t.id][1] : 0;
      const cup = !k ? 'non la gioca' : S.cup.champ === t.id ? 'campioni d\'Europa!' : ff ? (k <= 4 ? 'è arrivata alla Final Four' : `chiude ${k}ª`) : !cg ? 'sta per cominciare'
        : k <= 4 ? 'oggi è alla Final Four' : gap > 0 ? `a ${gap} vittori${gap > 1 ? 'e' : 'a'} dalla Final Four` : 'a un passo dalla Final Four';
      return `<div class="eu-c"><div class="eu-ch tap" role="button" onclick="UI.player(${p.id})" style="background:${t.color};color:${txtOn(t.color)}">${avatarSVG(p, 46)}<span><b>${esc(p.name)}</b><small>${esc(t.name)} · ${esc(NATIONS[EU_NAT[t.lg]].name)}</small></span>${this.stakeCrest(t, 38)}</div>
        <div class="eu-ln"><div><span>Campionato</span><b>${played ? `${r}ª su ${n} · ${t.w}-${t.l}` : 'sta per cominciare'}</b></div>${played ? bar(n, r, 1) : ''}</div>
        ${cupOn() ? `<div class="eu-ln"><div><span>${EU_CUP}</span><b>${cup}</b></div>${k && cg ? bar(st.length, k, 4) : ''}</div>` : ''}</div>`; }).join('')}</div>`;
  },
  // la Final Four come sarebbe oggi, con chi insegue; a stagione finita quella vera
  euCup() {
    if (!cupOn()) return '';
    const st = cupStandings(), ff = S.cup.ff, my = myTeamIds(), played = st.some(id => S.cup.rec[id][0] + S.cup.rec[id][1]);
    if (!played || st.length < 4) return '';
    const left = Math.max(0, REG_WEEKS - S.week + 1);
    return `<h2>${ff ? `Final Four di ${esc(ff.host)}` : 'Se la Coppa finisse oggi'}</h2><div class="eu-night">${ff ? this.cupBoard(ff.semis, ff.fin, 3) : this.cupBoard([{ a: st[0], b: st[3] }, { a: st[1], b: st[2] }], null, 0)}
      ${ff ? '' : `<div class="eu-chase"><small>Chi insegue, ${left > 1 ? `mancano ${left} partite` : left ? 'manca una partita' : 'è finita'}</small>${st.slice(4, 8).map((id, i) => `<div class="tap ${my.has(id) ? 'me' : ''}" role="button" onclick="UI.teamModal(${id})"><b>${i + 5}</b>${this.stakeCrest(S.teams[id], 20)}<span>${esc(S.teams[id].name)}</span><b>${S.cup.rec[id][0]}-${S.cup.rec[id][1]}</b></div>`).join('')}</div>`}</div>`;
  },
  lgEu(myTeams) {
    const myE = clients().map(teamOf).find(t => t && isEuT(t));
    if (!this.euTab) this.euTab = myE ? myE.lg : 'CUP';
    const tab = this.euTab, nat = lg => esc(NATIONS[EU_NAT[lg]].name), last = (S.euHist || []).slice(-1)[0];
    const chips = `<div class="pv-chips eu-tabs">${[['CUP', 'Coppa'], ...EU_LEAGUES.map(([lg]) => [lg, nat(lg)]), ['HIST', "Albo d'oro"]].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" onclick="UI.euTab='${k}';UI.render()">${l}</button>`).join('')}</div>`;
    const tl = id => `<a class="tlink" href="#" onclick="UI.teamModal(${id});return false">${esc(S.teams[id].name)}</a>`;
    let body = '';
    if (tab === 'CUP') {
      const st = cupStandings(), ff = cupOn() && S.cup.ff;
      body = st.length ? `<div class="tbl-wrap"><table><tr><th>#</th><th>Squadra</th><th>Paese</th><th class="num">V</th><th class="num">P</th></tr>
          ${st.map((id, i) => `<tr class="${myTeams.has(id) ? 'mine' : ''}${i === 4 ? ' cutline' : ''}"><td>${i + 1}</td><td>${tl(id)}${S.cup.champ === id ? ' ' + ic('trophy', 'in') : ''}</td><td>${nat(S.teams[id].lg)}</td><td class="num">${S.cup.rec[id][0]}</td><td class="num">${S.cup.rec[id][1]}</td></tr>`).join('')}</table></div>
        ${ff ? `<p>Final Four di ${esc(ff.host)}: campione il <b class="gold">${esc(S.teams[S.cup.champ].name)}</b>.</p>${ff.fin.G && [...ff.semis, ff.fin].every(g => UI.cupOk(g.G)) ? `<button class="btn sm" id="cup-again" onclick="UI.openCup(null, true)">${ic('play')} Rivedi la Final Four</button>` : ''}` : ''}
        ${qh(`Le 16 squadre più forti d'Europa: le prime tre di ogni campionato e la migliore delle altre. Le prime quattro vanno alla Final Four, una sera sola con semifinali e finale, quando nella lega americana partono i playoff.`)}`
        : `<p class="muted">La ${EU_CUP} parte con la stagione: per ora è tempo di mercato.</p>${last && last.cup != null ? `<p>Campione in carica: <b class="gold">${esc(S.teams[last.cup].name)}</b>.</p>` : ''}`;
    } else if (tab === 'HIST') {
      const h = [...(S.euHist || [])].reverse();
      body = h.length ? `<div class="eu-hist">${h.map(r => `<div class="card eu-h"><b>${esc(r.season)}</b>
          ${r.cup != null ? `<span>${ic('trophy', 'in')} ${EU_CUP}: <b>${esc(S.teams[r.cup].name)}</b></span>` : ''}
          <small>${EU_LEAGUES.filter(([lg]) => r[lg] != null).map(([lg]) => `${nat(lg)}: ${esc(S.teams[r[lg]].name)}`).join(' · ')}</small></div>`).join('')}</div>`
        : `<p class="muted">Ancora nessun campione: il primo albo d'oro si scrive alla fine di questa stagione.</p>`;
    } else {
      const st = euStandings(tab);
      body = `<div class="tbl-wrap"><table><tr><th>#</th><th>Squadra</th><th class="num">V</th><th class="num">P</th></tr>
          ${st.map((t, i) => `<tr class="${myTeams.has(t.id) ? 'mine' : ''}${i === 1 ? ' cutline' : ''}"><td>${i + 1}</td><td>${tl(t.id)}${cupOn() && S.cup.teams.includes(t.id) ? ' <span class="tag">Coppa</span>' : ''}</td><td class="num">${t.w}</td><td class="num">${t.l}</td></tr>`).join('')}</table></div>
        ${last && last[tab] != null ? `<p class="small">Campione in carica: <b class="gold">${esc(S.teams[last[tab]].name)}</b></p>` : ''}
        <p class="small muted">${esc(lgName(tab))}: dodici squadre, chi chiude prima è campione. Righe evidenziate: squadre con tuoi clienti. Tocca una squadra per vedere la rosa.</p>`;
    }
    return `<h2>Europa ${seasonLabel()}</h2>${this.euMine()}${this.euCup()}${chips}${body}`;
  },
  lgSec: 'cls',
  lgCls(myTeams) { return `      <h2>Classifiche ${seasonLabel()}</h2>
      ${S.lastChampion != null && !(S.po && S.po.champ != null && !poOn()) ? `<p class="small muted">Ultimi campioni: <b class="gold">${esc(teamName(S.teams[S.lastChampion]))}</b></p>` : ''}
      <div class="seg lg-seg">${[['E', 'Est'], ['W', 'Ovest'], ['P', 'Power ranking']].map(([k, l]) => `<button class="${this.lgTab === k ? 'on' : ''}" onclick="UI.lgTab='${k}';UI.render()">${l}</button>`).join('')}</div>
      ${this.lgTab === 'P' ? this.v_power(myTeams) : this.v_conf(this.lgTab, myTeams)}
`; },
  lgAg(rk) { return `      <h2>Classifica agenzie (stipendi gestiti)</h2>
      <div class="tbl-wrap"><table><tr><th>#</th><th>Agenzia</th><th class="num">Stipendi</th></tr>
        ${rk.map((r, i) => `<tr class="${r.mine ? 'mine' : ''}"><td>${i + 1}</td><td>${esc(r.name)}</td><td class="num">${fmtM(r.sal)}</td></tr>`).join('')}</table></div>
`; },
  lgSp() { return `      <h2>Rapporti con gli sponsor</h2>
      <p class="small muted">Un buon rapporto porta contratti più ricchi e più probabilità che accettino le tue richieste.</p>
      <div class="rels">${[...BRANDS].sort((a, b) => brandRel(b) - brandRel(a)).map(b => `<span class="rel">${esc(b)} <b>${relLabel(brandRel(b))}</b></span>`).join('')}</div>
`; },
  lgTop() { return `      <h2>Migliori giocatori</h2>
      <div class="tbl-wrap"><table><tr><th>Giocatore</th><th>Squadra</th><th class="num">Val.</th><th>Statistiche</th><th class="num">Stipendio</th></tr>
        ${Object.values(S.players).filter(p => p.team != null && !p.retired).sort((a, b) => playerScore(b) - playerScore(a)).slice(0, 15)
          .map(p => `<tr class="${isClient(p) ? 'mine' : ''}"><td><a class="pname" href="#" onclick="UI.player(${p.id});return false">${avatarSVG(p, 28)}${esc(p.name)}${p.star || p.vip ? ' ' + ic('star', 'in star') : ''}</a></td><td>${teamOf(p).abbr}</td><td class="num"><span class="ovb t-${ovrTier(p)}">${p.ovr}</span></td><td>${statLine(p)}</td><td class="num">${fmtM(p.salary)}</td></tr>`).join('')}
      </table></div>
`; },

  /* ---------- Record della lega ---------- */
  recTab: 'game',
  v_records() {
    recInit();
    const R = S.records, tab = this.recTab;
    const mine = clients().filter(p => !p.retired);
    const tuo = pid => pid != null && S.players[pid] && isClient(S.players[pid]) ? ' <span class="tag fa">tuo</span>' : '';
    let body = '';
    if (tab === 'po') {
      const P = poRecInit();
      body = `<div class="grid">${['pts', 'reb', 'ast'].map(k => {
        const r = P.game[k], era = P.era[k];
        const myv = mine.map(p => ({ name: p.name, v: (p.hi || {})[k] || 0 })).sort((a, b) => b.v - a.v)[0];
        return `<div class="card rec-card"><h3>${REC_LABEL[k]} in una partita di playoff</h3>
          <div class="rec-main"><b class="gold">${r.v}</b><span><b>${esc(r.name)}</b>${tuo(r.pid)}<small>${esc(r.team || '')} · ${esc(r.season)}</small></span></div>
          <p class="small muted">Migliore dal 2026: ${era ? `<b>${era.v}</b>, ${esc(era.name)}${tuo(era.pid)} (${esc(era.season)})` : 'ancora nessuno'}</p></div>`;
      }).join('')}</div>`;
    } else if (tab === 'game' || tab === 'season') {
      const keys = tab === 'game' ? ['pts', 'reb', 'ast'] : ['ppg', 'rpg', 'apg'];
      body = `<div class="grid">${keys.map(k => {
        const r = R[tab][k], era = R.era[tab][k];
        const myv = mine.map(p => ({ name: p.name, v: tab === 'game' ? ((p.hi || {})[k] || 0) : (p.gp >= 10 ? r1(p[{ ppg: 'pts', rpg: 'reb', apg: 'ast' }[k]] / p.gp) : 0) })).sort((a, b) => b.v - a.v)[0];
        const pct = myv ? Math.min(100, Math.round(myv.v / r.v * 100)) : 0;
        return `<div class="card rec-card"><h3>${REC_LABEL[k]} ${tab === 'game' ? 'in una partita' : 'in una stagione'}</h3>
          <div class="rec-main"><b class="gold">${r.v}</b><span><b>${esc(r.name)}</b>${tuo(r.pid)}<small>${esc(r.team || '')} · ${esc(r.season)}</small></span></div>
          <p class="small muted">Migliore dal 2026: ${era ? `<b>${era.v}</b>, ${esc(era.name)}${tuo(era.pid)} (${esc(era.season)})` : 'ancora nessuno'}</p>
          ${myv && myv.v ? `<div class="small">Il tuo migliore: <b>${esc(myv.name)}</b>, ${myv.v} <span class="muted">(${pct}% del record di sempre)</span><div class="bar"><i style="width:${pct}%;background:var(--accent)"></i></div></div>` : ''}</div>`;
      }).join('')}</div>
        <p class="small muted">${tab === 'game' ? '"Il tuo migliore" è il massimo in carriera di un tuo cliente in una partita.' : 'Per la stagione servono almeno 40 partite; "il tuo migliore" è la media attuale di un tuo cliente (almeno 10 gare).'}</p>`;
    } else {
      const keys = tab === 'career' ? ['pts', 'reb', 'ast', 'gp'] : ['titles', 'mvp', 'allstar'];
      body = `<div class="grid">${keys.map(k => {
        const board = careerBoard(k), top = board[0];
        const myBest = mine.map(p => ({ name: p.name, v: careerStat(p, k) })).sort((a, b) => b.v - a.v)[0];
        const pct = myBest && top ? Math.min(100, Math.round(myBest.v / top.v * 100)) : 0;
        return `<div class="card rec-card"><h3>${REC_LABEL[k]} in carriera</h3>
          ${myBest && myBest.v ? `<div class="small">Il tuo migliore: <b>${esc(myBest.name)}</b>, ${myBest.v.toLocaleString('it-IT')} <span class="muted">(${pct}% del record)</span><div class="bar"><i style="width:${pct}%;background:var(--accent)"></i></div></div>` : ''}
          <ol class="rec-list">${board.map(x => { const pl = x.pid != null ? S.players[x.pid] : null, cl = pl && isClient(pl);
            return `<li class="${cl ? 'mine' : ''}"><span>${esc(x.name)}${cl ? ' <span class="tag fa">tuo</span>' : ''}${x.active ? ' <small class="good">in attività</small>' : ` <small class="muted">ritirato ${esc(x.until || '')}</small>`}</span><b>${x.v.toLocaleString('it-IT')}</b></li>`; }).join('')}</ol></div>`;
      }).join('')}</div>`;
    }
    return `<h2>Record della lega</h2>
      ${qh(`Sono i grandi record della storia della lega. Le classifiche di carriera mettono insieme le leggende del passato e chi gioca oggi: i tuoi clienti possono scalarle stagione dopo stagione.`)}
      <div class="filters"><div class="seg">${[['game', 'Partita'], ['season', 'Stagione'], ['po', 'Playoff'], ['career', 'Carriera'], ['awards', 'Premi']].map(([k, l]) =>
        `<button class="${tab === k ? 'on' : ''}" onclick="UI.recTab='${k}';UI.tab='league';UI.render();document.getElementById('t-rec').scrollIntoView()">${l}</button>`).join('')}</div></div>
      ${body}`;
  },



  /* ---------- Staff ---------- */
  v_staff() {
    const net = weeklyIncomeEstimate() - weeklyCost() - loanRate();
    const sec = this.sub.staff;
    if (!sec) {
      const lv = Object.keys(STAFF).reduce((a, k) => a + (S.staff[k] || 0), 0), nst = Object.keys(S.stakes || {}).length;
      return `<h2 class="pg">Staff</h2><p class="pg-sub">Fai crescere l'agenzia: persone, sede, soldi.</p>${this.caselle([
        { ic: 'building', t: 'Staff e strutture', s: `Costi ${fmt$(weeklyCost())} a settimana`, c: '#4b2c83', n: lv, on: "UI.open('staff','str')", id: 't-st-str' },
        { ic: 'coin', t: 'Banca', s: S.loan ? `Rata ${fmt$(S.loan.perWeek)} a settimana` : 'Nessun prestito', c: '#ff5a36', on: "UI.open('staff','bank')" },
        ...(unl('investimenti') || nst ? [{ wide: true, ic: 'chart', t: 'Investimenti', s: nst ? `Quote in ${nst} squadr${nst > 1 ? 'e' : 'a'}` : 'Quote delle squadre e fondazione', c: '#19a39b', on: "UI.open('staff','inv')" }] : [])])}`;
    }
    return `${this.backBar('staff', 'Staff')}
      ${sec === 'str' ? `<h2>Staff e strutture</h2>
      <p class="muted small">Costi fissi attuali: <b>${fmt$(weeklyCost())}</b> a settimana · entrate medie sull'anno <b>${fmt$(weeklyIncomeEstimate())}</b> a settimana, tutto l'anno · saldo medio <b class="${net >= 0 ? 'good' : 'bad'}">${net >= 0 ? '+' : ''}${fmt$(net)}</b>. Ogni livello aumenta le spese settimanali.</p>
      ${net < 0 ? '<div class="note warn">⚠️ Stai spendendo più di quanto incassi: prima di potenziare, trova nuovi clienti o firma contratti più ricchi.</div>' : ''}
      <div class="grid">${Object.entries(STAFF).filter(([k]) => !STAFF_UNL[k] || unl(STAFF_UNL[k]) || S.staff[k]).map(([k, s]) => {
        const lvl = S.staff[k] || 0, cost = upgradeCost(lvl, k);
        return `<div class="card"><h3>${s.icon} ${s.name}</h3><div class="muted small">${s.desc}</div>
          <div class="st-fx"><p><b>Ora:</b> ${staffFx(k, lvl).join(' · ')}</p>${lvl < STAFF_MAX ? `<p class="good"><b>Livello ${lvl + 1}:</b> ${staffFx(k, lvl + 1).join(' · ')}</p>` : ''}</div>
          <p class="st-lv">${k === 'informer' && lvl ? `<b>${INFORMER_LV[Math.ceil(lvl / 2)]}</b> · ` : ''}Livello <b>${lvl}</b> / ${STAFF_MAX}<span class="st-pips">${'<i class="on"></i>'.repeat(lvl)}${'<i></i>'.repeat(STAFF_MAX - lvl)}</span></p>
          ${lvl < STAFF_MAX ? (() => { const after = net - staffStep(k), out = weeklyCost() + loanRate() + staffStep(k), left = S.cash - cost;
            return `<p class="small ${after < 0 ? 'bad' : 'muted'}">Dopo questo acquisto spendi ${fmt$(out)} a settimana e ne incassi ${fmt$(weeklyIncomeEstimate())}${after < 0 ? `: vai sotto di ${fmt$(-after)} a settimana${left < out * 10 ? `, e in cassa ti resterebbero ${fmt$(Math.max(0, left))}` : ''}` : ''}.</p>`; })() : ''}
          ${lvl < STAFF_MAX && S.rep < staffRepReq(k) ? `<p class="small warn">${ic('lock', 'in')} Per il livello ${lvl + 1} serve una reputazione di almeno ${staffRepReq(k)} (tu hai ${repShow()}): ${STAFF_WHY[k]}.</p>` : ''}
          ${lvl < STAFF_MAX ? `<button class="btn primary sm" onclick="UI.upgrade('${k}')" ${S.cash < cost || S.rep < staffRepReq(k) ? 'disabled' : ''}>${k === 'informer' && !lvl ? 'Assumi' : k === 'center' && !lvl ? 'Costruiscilo' : 'Potenzia'} (${fmt$(cost)})</button>` : '<span class="good">Al massimo!</span>'}</div>`;
      }).join('')}</div>
` : sec === 'bank' ? `      <h2>Banca</h2>
      <div class="card bank">${S.loan ? `<p>Prestito di <b>${fmt$(S.loan.amount)}</b> al ${S.loan.rate}% l'anno. Rata <b>${fmt$(S.loan.perWeek)}</b> a settimana. Debito che resta: <b>${fmt$((fixLoan(), S.loan.balance))}</b>.</p>
        <button class="btn sm" onclick="UI.doRepayLoan()" ${S.cash < loanPayoff() ? 'disabled' : ''}>Chiudilo subito (${fmt$(loanPayoff())})</button>`
        : `<p class="muted small">La banca ti può prestare fino a <b>${fmt$(loanOffer().max)}</b>, da restituire a rate in qualche stagione. Più sei famoso, meno interessi paghi.</p>
        <button class="btn sm" onclick="UI.loanModal()">Chiedi un prestito</button>`}</div>
` : `      <h2>Investimenti</h2>
      ${qh(`Compra una squadra un 5% alla volta. Un club europeo costa molto meno di una squadra della lega americana${lgOpen() ? '' : ', dove per ora non ti conoscono'}. A fine stagione ogni quota paga i dividendi, di più se la squadra ha vinto, e la squadra tratta meglio te e i tuoi clienti. La quota vale di più quando la squadra vince e di meno quando perde; se la rivendi lasci un decimo in spese. Con il 100% la squadra è tua e diventi presidente: hai il tuo ufficio, e i guadagni restano nella cassa del club. Le altre squadre però parlano di conflitto d'interessi.`)}
      ${UI.stakeHead()}
      ${Object.keys(S.stakes || {}).length ? `<h3 class="stk-h">Le tue squadre</h3><div class="stk-own">${Object.keys(S.stakes).map(tid => UI.stakeCard(S.teams[tid], true)).join('')}</div>` : ''}
      <h3 class="stk-h">Compra una quota</h3>
      ${UI.stakeShop()}
      <div class="card"><h3>Fondazione benefica</h3><div class="muted small">Dona $1M una volta a stagione: +3 reputazione e un rapporto migliore con tutti gli sponsor.</div>
        <div class="actions"><button class="btn sm" onclick="UI.doDonate()" ${S.donated === S.season || S.cash < 1e6 ? 'disabled' : ''}>Dona $1M</button></div></div>`}`;
  },
  qhToggle(id, b) { const el = document.getElementById(id); if (!el) return; el.hidden = !el.hidden; b.setAttribute('aria-expanded', String(!el.hidden)); },
  // Investimenti nello stile dell'album: ogni squadra è una figurina con i suoi colori, lo stemma e le quote a tacche
  stakeLg: null, // campionato scelto nella vetrina ('L' = lega americana)
  stakeCrest(t, size = 46) {
    const c1 = t.color || '#4b2c83', c2 = (t.color2 || '#fbecc6').toLowerCase() === '#ffffff' ? '#f5f1e6' : t.color2 || '#fbecc6';
    const ini = teamName(t).split(/\s+/).filter(w => /^[A-ZÀ-Ü0-9]/.test(w)).map(w => w[0]).join('').slice(0, 3) || t.name.slice(0, 2).toUpperCase();
    return `<svg class="stk-crest" viewBox="0 0 40 46" width="${size}" height="${Math.round(size * 1.15)}" aria-hidden="true"><path d="M3 4h34v18c0 11-8 18-17 21C11 40 3 33 3 22z" fill="${c1}" stroke="#1d1530" stroke-width="2.5" stroke-linejoin="round"/><path d="M3 15h34v6H3z" fill="${c2}"/><path d="M3 4h34v18c0 11-8 18-17 21C11 40 3 33 3 22z" fill="none" stroke="#1d1530" stroke-width="2.5" stroke-linejoin="round"/><text x="20" y="36" text-anchor="middle" font-family="BarlowC, Arial Narrow, sans-serif" font-weight="800" font-style="italic" font-size="${ini.length > 2 ? 11 : 13}" fill="${lum(c1) > 0.6 ? '#1d1530' : '#fff'}">${esc(ini)}</text></svg>`;
  },
  // in cima: quanto valgono le quote e quanto rendono, accanto alla cassa
  stakeHead() {
    const own = Object.entries(S.stakes || {}).map(([tid, pct]) => [S.teams[tid], pct]);
    const val = own.reduce((s, [t, pct]) => s + pct / 5 * stakePrice(t), 0), div = own.reduce((s, [t, pct]) => s + (pct < 100 ? pct / 5 * stakeDiv(t) : 0), 0);
    return `<div class="stk-head">${[['In cassa', fmt$(S.cash)], ['Le tue quote', own.length ? fmt$(val) : 'nessuna'], ['Dividendi', div ? '~' + fmt$(div) : own.length ? 'nel club' : '—']].map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>`;
  },
  // la figurina di una squadra: stemma, nome, quote a tacche (20 da 5%), prezzo, rendita e pulsanti
  stakeCard(t, own) {
    const pct = stakeOf(t.id), price = stakePrice(t), v = t.val || 1, sell = Math.round(price * (1 - STAKE_FEE) / 1000) * 1000;
    const c1 = t.color || '#4b2c83', c2 = (t.color2 || '#fbecc6').toLowerCase() === '#ffffff' ? '#f5f1e6' : t.color2 || '#fbecc6';
    const trend = v >= 1.08 ? '<i class="up">↑ vince, vale di più</i>' : v <= 0.92 ? '<i class="down">↓ perde, vale di meno</i>' : '';
    const title = pct >= 100 ? 'Presidente' : pct >= 51 ? 'Comandi tu' : '';
    const can = stakeOpen(t) && pct < 100, poor = S.cash < price;
    const top = own ? `<div class="stk-top">${UI.stakeCrest(t, 46)}<div class="stk-id"><b class="stk-nm" onclick="UI.teamModal(${t.id})">${esc(teamName(t))}</b><span>${teamPosTxt(t)}</span></div><span class="stk-pct">${pct}%</span></div>`
      : `<div class="stk-ph" onclick="UI.teamModal(${t.id})">${UI.stakeCrest(t, 40)}${pct ? `<span class="stk-pct">${pct}%</span>` : ''}</div><b class="stk-band" onclick="UI.teamModal(${t.id})">${esc(teamName(t))}</b><span class="stk-pos">${teamPosTxt(t)}</span>`;
    return `<div class="stk${own ? ' mine' : ''}" style="--t1:${c1};--t2:${c2}"><div class="stk-in">
      ${top}
      ${own ? `<div class="stk-bar" title="${pct}% su 100">${Array.from({ length: 20 }, (_, i) => `<i class="${i < pct / 5 ? 'on' : ''}${i === 10 ? ' half' : ''}"></i>`).join('')}</div>
      <p class="stk-lbl">${title ? `<b>${title}</b> · ` : ''}${pct < 100 ? 'al 100% diventi presidente' : 'la squadra è tutta tua'}</p>` : ''}
      <div class="stk-num"><span><small>${own ? 'Valgono' : 'Il 5% costa'}</small><b>${fmt$(own ? pct / 5 * price : price)}</b></span>${pct >= 100 ? `<span><small>Cassa del club</small><b>${fmt$(pres(t.id).cash)}</b></span>` : `<span><small>${own ? "Rende l'anno" : 'Ogni anno'}</small><b>~${fmt$(own ? pct / 5 * stakeDiv(t) : stakeDiv(t))}</b></span>`}</div>
      ${trend ? `<p class="stk-tr">${trend}</p>` : ''}
      <div class="stk-act">${pct >= 100 ? `<button class="btn primary sm" onclick="UI.presGo(null,${t.id})">Vai alla squadra</button>` : ''}${can ? `<button class="btn primary sm" onclick="UI.doStake(${t.id})" ${poor ? 'disabled' : ''}>${own ? `Compra un altro 5% (${fmt$(price)})` : 'Compra il 5%'}</button>` : ''}
        ${own ? `<button class="btn sm" onclick="UI.doSellStake(${t.id})">Vendi il 5% (${fmt$(sell)})</button>` : ''}</div>
      ${can && poor && !own ? `<p class="stk-poor">Ti mancano ${fmt$(price - S.cash)}</p>` : ''}
    </div></div>`;
  },
  // la vetrina: un campionato alla volta, le squadre come figurine dalla più economica
  stakeShop() {
    const lgs = (lgOpen() ? [['L', 'Lega americana']] : []).concat(EU_LEAGUES.map(([lg]) => [lg, NATIONS[EU_NAT[lg]].name]));
    if (!lgs.some(([k]) => k === this.stakeLg)) this.stakeLg = lgs[0][0];
    const ts = (this.stakeLg === 'L' ? LT() : euTeams(this.stakeLg)).filter(t => stakeOf(t.id) < 100).sort((x, y) => stakePrice(x) - stakePrice(y));
    return `<div class="pv-chips seen-chips stk-lgs">${lgs.map(([k, n]) => `<button class="${k === this.stakeLg ? 'on' : ''}" onclick="UI.stakeLg='${k}';UI.render()">${n}</button>`).join('')}</div>
      ${lgOpen() ? '' : `<p class="small muted">${ic('lock', 'in')} Le squadre della lega americana arrivano quando ti conoscono anche là.</p>`}
      <div class="stk-shop">${ts.length ? ts.map(t => UI.stakeCard(t, false)).join('') : '<div class="card muted">Possiedi già tutte queste squadre.</div>'}</div>`;
  },
  doStake(tid) { const r = buyStake(tid); save(); if (r.pres) { this.presGo(null, tid); return toast(r.msg, 'goal', 'Presidente!'); } this.render(); toast(r.msg, r.type, r.type === 'good' ? 'Investimento!' : undefined); },
  doSellStake(tid) { const r = sellStake(tid); save(); this.render(); toast(r.msg, r.type); },
  doDonate() { const r = donate(); save(); this.render(); toast(r.msg, r.type); },
  upgrade(k) {
    const cost = upgradeCost(S.staff[k] || 0, k);
    if (S.rep < staffRepReq(k)) return toast(`Serve una reputazione di almeno ${staffRepReq(k)}: ${STAFF_WHY[k]}.`, 'bad', 'Troppo presto');
    if (S.cash < cost) return toast('Fondi insufficienti.', 'bad');
    spend(cost); S.staff[k] = (S.staff[k] || 0) + 1;
    toast(k === 'informer' ? (S.staff[k] === 1 ? 'Hai assunto un informatore. È ancora scarso, ma ti passerà le prime soffiate.' : `Il tuo informatore ora è: ${INFORMER_LV[Math.ceil(S.staff[k] / 2)]} (livello ${S.staff[k]}).`) : `${STAFF[k].name}: livello ${S.staff[k]}.`, 'good', 'Potenziato!');
    addNews(`🔧 ${STAFF[k].name} potenziato al livello ${S.staff[k]}.`);
    save(); this.render();
  },

  /* ---------- Modale ---------- */
  openModal(html) { hideToast(); document.getElementById('modal-body').innerHTML = deEmo(html); document.getElementById('modal').classList.remove('hidden'); },
  closeModal() { document.getElementById('modal').classList.add('hidden'); },
  loanModal() {
    if (S.loan) return toast('Hai già un prestito in corso.', 'bad');
    const { max, rate } = loanOffer();
    const need = Math.max(50, Math.ceil((-S.cash + weeklyCost() * 6) / 50000) * 50);
    const v = Math.min(max / 1000, need);
    this.openModal(`<h3>Prestito dalla banca</h3>
      <p class="small">Con la tua reputazione la banca ti presta fino a <b>${fmt$(max)}</b> al <b>${rate}%</b> l'anno. Lo restituisci a rate ogni settimana e puoi chiuderlo prima quando vuoi.</p>
      <div class="neg-form">
        <div class="lbl">Quanto chiedi${stepper('loan-a', v, 50, 50, max / 1000, 'k')}</div>
        <div class="lbl">In quante stagioni lo restituisci${dropdown('loan-y', [2, 3, 4, 5].map(y => [y, y + ' stagioni']), 3, { on: 'UI.loanCalc()', label: 'Stagioni:' })}</div>
      </div>
      <p class="loan-sum" id="loan-sum"></p>
      <div class="actions"><button class="btn primary" onclick="UI.doLoan()">Firma il prestito</button><button class="btn" onclick="UI.closeModal()">Lascia stare</button></div>`);
    document.getElementById('loan-a').addEventListener('input', () => this.loanCalc());
    this.loanCalc();
  },
  loanCalc() {
    const a = (+document.getElementById('loan-a').value || 0) * 1000, y = +document.getElementById('loan-y').value;
    const pl = loanPlan(a, y), el = document.getElementById('loan-sum');
    if (el) el.innerHTML = `Rata: <b>${fmt$(pl.perWeek)}</b> a settimana per ${y} stagioni. In tutto restituisci <b>${fmt$(pl.total)}</b>, di cui ${fmt$(pl.total - a)} di interessi.`;
  },
  doLoan() {
    const r = takeLoan((+document.getElementById('loan-a').value || 0) * 1000, +document.getElementById('loan-y').value);
    save(); this.closeModal(); this.render(); toast(r.msg, r.type, r.type === 'good' ? 'Prestito firmato' : undefined);
  },
  doRepayLoan() { const r = repayLoan(); save(); this.render(); if (r) toast(r.msg, r.type); },
  gameOver() {
    this.openModal(`<h3>Licenza revocata</h3><p>La tua agenzia è rimasta in rosso troppo a lungo.</p>
      <p>Hai resistito fino alla stagione ${seasonLabel()} con reputazione ${S.rep.toFixed(1)} e ${Object.keys(S.goals).length} obiettivi raggiunti.</p>
      <div class="actions"><button class="btn primary" onclick="UI.reset(true)">Nuova carriera</button></div>`);
  },
  reset(force) {
    if (!force) return this.ask('Cancellare la partita e ricominciare da capo?', 'Cancella', () => this.reset(true));
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignora */ }
    Cloud.clear();
    S = null; this.closeModal(); this.render();
  },
};

document.getElementById('modal').addEventListener('click', e => { if (e.target.id === 'modal') UI.closeModal(); });
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (document.querySelector('.dd.open')) ddClose(); else UI.closeModal(); });

/* ================================================================== */
/* Tutorial con Coach Gigi                                             */
/* ================================================================== */
/* ---------- Playoff: tabellone, partite in diretta, campioni ---------- */
const txtOn = hex => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return r * .3 + g * .59 + b * .11 > 150 ? '#111' : '#fff'; };
const teamChip = (tid, big) => { const t = S.teams[tid]; return `<span class="po-chip${big ? ' big' : ''}" style="background:${t.color};color:${txtOn(t.color)};border-color:${t.color2}">${t.abbr}</span>`; };
const PO_SPEED = [['Lenta', 1.6], ['Normale', 0.75], ['Veloce', 0.2]]; // secondi veri per ogni minuto di partita
const SHOT_TXT = { 3: ['Tripla di {N}', 'Tripla di {N} dall\'angolo', 'Bomba di {N} da nove metri'], 2: ['Canestro di {N}', 'Entrata di {N}', 'Arresto e tiro di {N}', 'Schiacciata di {N}', 'Tiro dalla media di {N}'], 2.5: ['Gancio di {N}', 'Schiacciata di {N}', 'Canestro da sotto di {N}', 'Tap-in di {N}'], 1: ['Tiro libero di {N}'] };
Object.assign(UI, {
  poSpeed: 1, poLast: null,
  openPlayoffs() {
    if (S.phase === 'po' && (!S.po || S.po.season !== seasonLabel())) { poInit(); save(); }
    if (!S.po) return;
    let box = document.getElementById('poview');
    if (!box) { box = document.createElement('div'); box.id = 'poview'; document.body.appendChild(box); }
    box.hidden = false; box.classList.remove('cup-mode'); document.body.classList.add('po-open');
    hideToast();
    this.poDraw();
  },
  poClose() {
    clearInterval(this.poTimer); this.poTimer = null;
    if (this.poAnim) { this.poAnim = false; save(); }
    const box = document.getElementById('poview'); if (box) box.hidden = true;
    document.body.classList.remove('po-open');
    this.render();
  },
  poSeed(tid, s) { const v = s && s.round < 2 && S.po.seed0 ? S.po.seed0[tid] : S.po.seeds[tid]; return v || ''; },
  /* ---------- Tabellone intero (scelta dell'utente del 22/12/2026): Ovest in alto, Est in basso, Finali al centro ---------- */
  // la squadra di un cliente in questi playoff: quella con cui li ha giocati, anche se poi ha cambiato maglia
  poTeam(p) { const po = S.po, st = po.stats[p.id]; return st ? st.tid : po.season === seasonLabel() && S.phase === 'po' ? p.team : null; },
  poClients(tid) { return clients().filter(p => this.poTeam(p) === tid); },
  poMyIds() { return new Set(clients().map(p => this.poTeam(p)).filter(t => t != null)); },
  poCur(tid) { return [...S.po.series].reverse().find(s => s.a === tid || s.b === tid); },
  // ancora in corsa: chi perde la prima del play-in ha un'altra partita
  poAlive(tid) { const s = this.poCur(tid); return !!s && (s.w == null || s.w === tid || (s.round === 0 && s.slot === 0 && S.po.round === 0)); },
  poFind(c, r, slot) { return S.po.series.find(s => s.round === r && s.slot === slot && (r === 5 || s.conf === c)); },
  tbFaces(list, out) { return list.map(p => `<span class="${out ? 'out' : ''}">${avatarSVG(p, 26)}</span>`).join(''); },
  // chi può arrivare dall'altra parte del tabellone
  poNextTxt(tid) {
    const s = this.poCur(tid);
    if (S.po.champ === tid) return 'Campioni!';
    if (!this.poAlive(tid)) return 'Stagione finita';
    if (s.round === 5) return 'Si gioca il titolo';
    if (s.round === 0) return s.w === tid ? 'Entra nel tabellone' : s.slot === 0 ? 'Chi perde ha un\'altra partita' : 'Chi perde è fuori';
    if (s.round === 1) return 'In palio l\'ottavo posto';
    const o = s.round === 4 ? this.poFind(s.conf === 'E' ? 'W' : 'E', 4, 0) : this.poFind(s.conf, s.round, s.slot ^ 1);
    const where = s.round === 4 ? 'alle Finali' : s.round === 3 ? `nella finale ${CONF_NAME[s.conf]}` : 'in semifinale';
    if (!o) return '';
    const verb = s.w === tid ? 'Trova' : 'Se passa trova';
    return o.w != null ? `${verb} ${S.teams[o.w].abbr} ${where}` : `${verb} ${S.teams[o.a].abbr} o ${S.teams[o.b].abbr} ${where}`;
  },
  // in cima: dove gioca ogni tuo cliente, a che punto è e com'è andata l'ultima partita
  poMineCards() {
    const L = clients().map(p => [p, this.poTeam(p)]).filter(([, t]) => t != null && this.poCur(t)).sort((a, b) => this.poAlive(b[1]) - this.poAlive(a[1]));
    if (!L.length) return '';
    const last = this.poLast && this.poLast.po === S.po ? this.poLast.games : [];
    return `<div class="tb-mine ${L.length === 1 ? 'one' : ''}">${L.map(([p, t]) => {
      const s = this.poCur(t), ok = this.poAlive(t), opp = s.a === t ? s.b : s.a, me = poWins(s, t), th = poWins(s, opp), A = S.teams[opp].abbr;
      const R = s.round < 2 ? 'Play-in' : s.round === 2 ? 'Primo turno' : s.round === 5 ? 'Finali' : `${s.round === 3 ? 'Semifinale' : 'Finale'} ${CONF_NAME[s.conf]}`;
      const st = s.bo === 1 ? (s.w == null ? `contro ${A}` : s.w === t ? `batte ${A}` : `perde con ${A}`)
        : s.w != null ? (s.w === t ? `passa ${me}-${th} con ${A}` : `fuori ${me}-${th} con ${A}`)
        : me > th ? `avanti ${me}-${th} con ${A}` : me < th ? `sotto ${me}-${th} con ${A}` : `${me}-${th} con ${A}`;
      let l = null; for (const G of last) for (const sd of ['h', 'a']) l = G.box[sd].find(x => x.pid === p.id) || l;
      return `<button class="tb-c ${ok ? '' : 'out'}" onclick="UI.poGoTo(${s.id})">${avatarSVG(p, 44)}<b>${esc(p.name)}</b><span>${R}<br><strong>${S.teams[t].abbr} ${st}</strong></span>
        <small>${l ? `Ultima: ${l.pts} pt, ${l.reb} rb, ${l.ast} as<br>` : ''}${this.poNextTxt(t)}</small></button>`; }).join('')}</div>`;
  },
  // porta alla casella della serie e la fa lampeggiare
  poGoTo(id) {
    const el = document.getElementById('tbs-' + id); if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  },
  // due righe con stemma, sigla e vittorie (o punti, nella partita secca)
  tbRows(s, ids, my, sz) {
    return ids.map(t => `<span class="tb-t ${s.w != null && s.w !== t ? 'l' : ''} ${my.has(t) ? 'me' : ''}">${this.stakeCrest(S.teams[t], sz)}<b>${S.teams[t].abbr}</b><i>${s.bo === 1 ? (s.g[0] ? (t === s.g[0].h ? s.g[0].hs : s.g[0].as) : '') : poWins(s, t)}</i></span>`).join('');
  },
  tbCard(s, my, style, cls = '', ids = [s.a, s.b], sz = 17) {
    const mine = ids.filter(t => my.has(t));
    return `<button id="tbs-${s.id}" class="tb-s ${cls} ${s.w == null ? (mine.length ? 'mine' : 'live') : ''}" style="${style}" onclick="UI.poSheet(${s.id})" aria-label="${esc(S.teams[ids[0]].name)} contro ${esc(S.teams[ids[1]].name)}, ${this.poStatus(s)}">${isGame7(s) ? '<span class="po-g7">Gara 7</span>' : ''}${this.tbRows(s, ids, my, sz)}
      ${mine.map(t => this.poCur(t) === s ? `<span class="tb-av ${t === ids[1] ? 'low' : ''}">${this.tbFaces(this.poClients(t), !this.poAlive(t))}</span>` : '').join('')}</button>`;
  },
  poBoard() {
    const po = S.po, my = this.poMyIds(), H = 556, h = 50, Y5 = H / 2 - 38;
    const ys = { W: { 2: 14, 3: 88, 4: 162 }, E: { 2: H - 14 - h, 3: H - 88 - h, 4: H - 162 - h } }, xs = { 2: [12.5, 37.5, 62.5, 87.5], 3: [25, 75], 4: [50] };
    const lines = []; let cards = '';
    for (const c of ['W', 'E']) for (const r of [2, 3, 4]) xs[r].forEach((x, i) => {
      const s = this.poFind(c, r, i), nx = r === 4 ? 50 : xs[r + 1][i >> 1];
      const y1 = c === 'W' ? ys.W[r] + h : ys.E[r], y2 = r === 4 ? (c === 'W' ? Y5 : Y5 + 76) : c === 'W' ? ys.W[r + 1] : ys.E[r + 1] + h;
      // la strada dei tuoi: piena dove sono passati, a puntini dove possono arrivare
      const won = !!s && s.w != null && my.has(s.w), can = !!s && s.w == null && (my.has(s.a) || my.has(s.b));
      lines.push([won || can, `<path d="M${x} ${y1}V${(y1 + y2) / 2}H${nx}V${y2}" class="${won || can ? 'my' : ''}" ${can ? 'stroke-dasharray="3 6"' : ''}/>`]);
      const st = `left:${x}%;top:${ys[c][r]}px;height:${h}px;width:${r === 2 ? 23 : r === 3 ? 27 : 32}%`;
      if (s) cards += this.tbCard(s, my, st);
      else if (r === 2) { // prima della fine del play-in: si sa già chi aspetta
        const pair = [[1, 8], [4, 5], [3, 6], [2, 7]][i], id = sd => Object.keys(po.seeds).find(t => po.seeds[t] === sd && confOf(S.teams[t]) === c);
        cards += `<div class="tb-s" style="${st}">${pair.map(sd => sd < 7 ? `<span class="tb-t ${my.has(+id(sd)) ? 'me' : ''}">${this.stakeCrest(S.teams[id(sd)], 17)}<b>${S.teams[id(sd)].abbr}</b></span>` : `<span class="tb-t q">${sd}ª: play-in</span>`).join('')}
          ${pair.map((sd, k) => sd < 7 && my.has(+id(sd)) ? `<span class="tb-av ${k ? 'low' : ''}">${this.tbFaces(this.poClients(+id(sd)))}</span>` : '').join('')}</div>`;
      } else cards += `<div class="tb-s no" style="${st}">da<br>definire</div>`;
    });
    const f = this.poFind(null, 5, 0), st = `left:50%;top:${Y5}px;height:76px;width:44%`;
    cards += f ? this.tbCard(f, my, st, 'fin', confOf(S.teams[f.a]) === 'W' ? [f.a, f.b] : [f.b, f.a], 25) : `<div class="tb-s no fin" style="${st}"><span>${ic('trophy')}<br>Finali</span></div>`;
    lines.sort((a, b) => a[0] - b[0]);
    return `<div class="tb-board" style="height:${H}px"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">${lines.map(x => x[1]).join('')}</svg>
      <div class="tb-l" style="top:187px">Ovest</div><div class="tb-l" style="top:${H - 187}px">Est</div>${cards}</div>`;
  },
  poPlayin() {
    const my = this.poMyIds();
    return `<div class="tb-pin">${['W', 'E'].map(c => `<div><div class="po-ch">Play-in ${CONF_NAME[c]}</div><div class="tb-pin-l">${S.po.series.filter(s => s.round < 2 && s.conf === c).map(s => this.tbCard(s, my, 'position:relative;transform:none;height:50px;width:100%')).join('')}</div></div>`).join('')}</div>`;
  },
  // il foglio di una serie: partite giocate, i tuoi clienti e il pulsante per guardare la prossima
  poSheet(id) {
    if (this.poAnim) return;
    const s = S.po.series[id], my = this.poMyIds(), me = my.has(s.b) && !my.has(s.a) ? s.b : s.a, live = s.w == null && poOn() && S.po.champ == null;
    const side = t => `<div class="tap" role="button" onclick="UI.teamModal(${t})">${this.stakeCrest(S.teams[t], 52)}<b>${esc(teamName(S.teams[t]))}</b><small>${this.poSeed(t, s) ? `${this.poSeed(t, s)}ª a ${CONF_NAME[confOf(S.teams[t])]}` : ''}</small></div>`;
    const pts = s.bo === 1 ? (s.g[0] ? (s.g[0].h === s.a ? `${s.g[0].hs}-${s.g[0].as}` : `${s.g[0].as}-${s.g[0].hs}`) : 'vs') : `${s.wa}-${s.wb}`;
    const gs = s.bo === 1 ? '' : `<div class="tb-gs">${Array.from({ length: 7 }, (_, i) => { const g = s.g[i]; if (!g) return `<div class="todo">G${i + 1}<b>-</b></div>`;
      const hm = g.h === me, a = hm ? g.hs : g.as, b = hm ? g.as : g.hs; return `<div class="${a > b ? 'w' : 'x'}">G${i + 1}<b>${a}</b>${b}</div>`; }).join('')}</div>${s.g.length ? `<small class="tb-cap">Verde: vince ${S.teams[me].abbr}. In grande i suoi punti.</small>` : ''}`;
    const n = v => v.toFixed(1).replace('.', ',');
    const who = [...this.poClients(s.a), ...this.poClients(s.b)].map(p => { const st = S.po.stats[p.id];
      return `<div class="tb-who tap" role="button" onclick="UI.player(${p.id})">${avatarSVG(p, 44)}<span><b>${esc(p.name)}</b>${st && st.gp ? `Nei playoff: ${n(st.pts / st.gp)} punti, ${n(st.reb / st.gp)} rimbalzi, ${n(st.ast / st.gp)} assist` : p.injury ? 'Infortunato' : 'Non ha ancora giocato'}</span></div>`; }).join('');
    this.poSheetClose();
    const el = document.createElement('div'); el.id = 'tb-sheet';
    el.innerHTML = deEmo(`<div class="tb-dim" onclick="UI.poSheetClose()"></div><div class="tb-sheet" role="dialog" aria-label="Serie">
      <button class="btn help" onclick="UI.poSheetClose()" aria-label="Chiudi">${ic('x')}</button>
      <div class="tb-round">${PO_ROUNDS[s.round]} · ${this.poStatus(s)}</div>
      <div class="tb-vs">${side(s.a)}<strong>${pts}</strong>${side(s.b)}</div>${gs}${who}
      ${live ? `<button class="btn primary big" id="tb-watch" onclick="UI.poWatch(${s.id})">${ic('play')} Guarda ${s.bo === 1 ? 'la partita' : 'gara ' + (s.g.length + 1)} a ${esc(S.teams[poHome(s)].city)}</button>` : ''}</div>`);
    document.getElementById('poview').appendChild(el);
  },
  poSheetClose() { const el = document.getElementById('tb-sheet'); if (el) el.remove(); },
  // "Simula…": quanto andare avanti
  poSimMenu() {
    this.poSheetClose();
    const el = document.createElement('div'); el.id = 'tb-sheet';
    el.innerHTML = `<div class="tb-dim" onclick="UI.poSheetClose()"></div><div class="tb-sheet" role="dialog" aria-label="Simula">
      <button class="btn help" onclick="UI.poSheetClose()" aria-label="Chiudi">${ic('x')}</button><div class="tb-round">Vai avanti senza guardare</div>
      <button class="btn" id="sim-day" onclick="UI.poSim('day')">Simula la giornata</button><button class="btn" id="sim-round" onclick="UI.poSim('round')">Simula il turno</button>
      <button class="btn" id="sim-all" onclick="UI.poSim('all')">Salta fino al campione</button></div>`;
    document.getElementById('poview').appendChild(el);
  },
  poGameTxt(G) {
    const hw = G.hs > G.as;
    return `${teamChip(G.h)} <b class="${hw ? '' : 'muted'}">${G.hs}</b> - <b class="${hw ? 'muted' : ''}">${G.as}</b> ${teamChip(G.a)}${G.ot ? ` <small class="muted">${G.ot > 1 ? G.ot + ' supplementari' : 'dopo un supplementare'}</small>` : ''}`;
  },
  poStatus(s) {
    const A = S.teams[s.a].abbr, B = S.teams[s.b].abbr;
    if (s.bo === 1) return s.w != null ? `vince ${S.teams[s.w].abbr}` : '';
    if (s.w != null) return `${S.teams[s.w].abbr} vince ${Math.max(s.wa, s.wb)}-${Math.min(s.wa, s.wb)}`;
    if (s.wa === s.wb) return s.wa ? `serie pari ${s.wa}-${s.wb}` : 'si comincia';
    return `${s.wa > s.wb ? A : B} avanti ${Math.max(s.wa, s.wb)}-${Math.min(s.wa, s.wb)}`;
  },
  // righe dei tuoi clienti in una partita
  poMine(G) {
    const out = [];
    for (const side of ['h', 'a']) for (const l of G.box[side]) {
      const p = S.players[l.pid]; if (!p || !isClient(p)) continue;
      out.push(`<div class="po-me tap" onclick="UI.player(${p.id})" role="button">${avatarSVG(p, 30)}<span><b>${esc(p.name)}</b><small>${l.min}' · ${l.pts} pt · ${l.reb} rb · ${l.ast} as</small></span><span class="grade ${gradeClass(l.grade)}">${l.grade}</span></div>`);
    }
    return out.join('');
  },
  poNotes(G) { return (G.notes || []).map(n => `<div class="po-note tap ${n.gold ? 'gold' : n.mine ? 'mine' : ''}" ${n.pid != null ? `onclick="UI.player(${n.pid})" role="button"` : ''}>${ic(n.gold ? 'trophy' : 'star')}<span>${esc(n.t)}</span></div>`).join(''); },
  poDraw() {
    const po = S.po, box = document.getElementById('poview'); if (!box) return;
    clearInterval(this.poTimer); this.poTimer = null;
    const live = S.phase === 'po' && po.season === seasonLabel() && po.champ == null;
    const y = this.poAnim ? box.scrollTop : 0;
    let top = '', bar = '';
    if (po.champ != null) {
      const fin = po.series.find(s => s.round === 5), ct = S.teams[po.champ], mvp = po.fmvp && S.players[po.fmvp.pid];
      const rings = clients().filter(p => p.team === po.champ);
      top = `<div class="po-champ" style="--tc:${ct.color};--tc2:${ct.color2}">
        <div class="po-cup">${ic('trophy')}</div><small>Campioni ${esc(po.season)}</small><h2>${esc(teamName(ct))}</h2>
        <p>Finali vinte ${Math.max(fin.wa, fin.wb)}-${Math.min(fin.wa, fin.wb)} contro i ${esc(teamName(S.teams[poLoser(fin)]))}${fin.g.length === 7 ? ', a gara 7' : ''}.</p>
        ${mvp ? `<p class="small">MVP delle Finali: <b class="tap" onclick="UI.player(${mvp.id})">${esc(mvp.name)}</b>${isClient(mvp) ? ' <span class="tag fa">tuo</span>' : ''} · ${po.fmvp.line}</p>` : ''}
        ${rings.length ? `<p class="po-ring">${ic('ring')} ${rings.map(p => `<b class="tap" onclick="UI.player(${p.id})">${esc(p.name)}</b>`).join(', ')} ${rings.length > 1 ? 'vincono' : 'vince'} l'anello!</p>` : ''}
        </div>`;
      if (S.phase === 'po') bar = `<div class="tb-bar one"><button class="btn primary" id="po-go" onclick="UI.poClose();advance()">Continua la stagione ▶</button></div>`;
    } else if (live) {
      const feat = poFeatured();
      bar = this.poAnim ? `<div class="tb-bar one"><button class="btn primary" onclick="UI.poFast()">Vai subito al campione</button></div>`
        : `<div class="tb-bar"><button class="btn primary" id="po-watch" onclick="UI.poWatch(${feat.id})">${ic('play')} Guarda ${S.teams[feat.a].abbr}-${S.teams[feat.b].abbr}${isGame7(feat) ? ', gara 7' : ''}</button><button class="btn" id="po-sim" onclick="UI.poSimMenu()">Simula…</button></div>`;
    }
    const last = this.poLast && this.poLast.po === po ? this.poLast : null;
    const lastHtml = last && last.games.length ? `<div class="po-last"><div class="po-ch">${last.title}</div>
      ${last.games.map(G => `<div class="po-res ${G.mine ? 'mine' : ''}"><div class="po-rl">${G.g7 ? '<span class="po-g7">Gara 7</span>' : ''}${this.poGameTxt(G)}</div>
        <small class="muted">${G.result ? `<b class="gold">${esc(G.result)}</b>` : `${po.series[G.sid].bo === 1 ? 'Play-in' : 'Gara ' + G.n} · ${G.st}`}</small>${this.poMine(G)}${this.poNotes(G)}</div>`).join('')}</div>` : '';
    const pin = this.poPlayin();
    box.innerHTML = deEmo(`<div class="po-panel tb ${bar ? 'has-bar' : ''}" role="dialog" aria-label="Playoff">
      <div class="po-head"><div><div class="po-title">Playoff ${esc(po.season)}</div>
        <small>${po.champ != null ? 'Si è chiusa la stagione' : PO_ROUNDS[po.round] + (po.round >= 2 ? ' · al meglio delle 7 partite' : ' · partita secca')}</small></div>
        <button class="btn help" onclick="UI.poClose()" aria-label="Chiudi">${ic('x')}</button></div>
      ${top}${this.poMineCards()}${po.round < 2 ? pin : ''}${this.poBoard()}
      <p class="small muted po-legend">Tocca una serie per vedere le partite${this.poMyIds().size ? '. In arancione la strada dei tuoi clienti' : ''}.</p>
      ${lastHtml}${po.round < 2 ? '' : pin}</div>${bar}`);
    box.scrollTop = y;
  },
  // durante lo scorrimento si può andare subito alla fine
  poFast() { const po = S.po; this.poAnim = false; while (po.champ == null) { for (const s of poActive()) poPlay(s); po.day++; if (!poActive().length) poNextRound(); } save(); this.poLast = { po, title: 'Com\'è andata', games: [] }; this.poDraw(); },
  poSim(what) {
    const po = S.po, before = po.series.filter(s => s.w != null).length, games = [];
    const keep = G => { G.mine = [G.h, G.a].some(id => myTeamIds().has(id)); games.push(G); };
    const day = () => { for (const s of poActive()) keep(poPlay(s)); po.day++; if (!poActive().length) poNextRound(); };
    if (this.poAnim) return;
    const important = () => games.filter(G => (G.notes || []).some(n => n.gold || n.mine) || (G.result && (G.mine || G.g7 || po.series[G.sid].round >= 4)));
    if (what === 'day') day();
    else if (what === 'round') { const r = po.round; while (po.champ == null && po.round === r) day(); }
    else if (typeof document !== 'undefined' && !this.autoPo) {
      // si vedono scorrere le serie, una giornata alla volta: 1-0, 1-1, 1-2...
      this.poAnim = true; this.poLast = null;
      const step = () => {
        if (!this.poAnim || S.po !== po) { this.poAnim = false; return; }
        if (po.champ == null) { day(); this.poDraw(); this.poAnim = po.champ != null ? 'fine' : true; return setTimeout(step, po.round >= 3 ? 260 : 170); }
        this.poAnim = false; save();
        this.poLast = { po, title: 'Com\'è andata', games: important().slice(-14) };
        this.poDraw();
      };
      this.poDraw(); return setTimeout(step, 120);
    }
    else while (po.champ == null) day();
    save();
    // dopo una giornata si vede tutto; dopo un turno solo record, gare 7 e serie finite con i tuoi
    const shown = what === 'day' ? games : important();
    this.poLast = { po, title: what === 'day' ? 'Risultati di oggi' : 'Com\'è andata', games: shown.slice(-14) };
    this.poDraw();
  },
  /* partita in diretta */
  poWatch(sid) {
    if (this.poAnim) return;
    const po = S.po, s = po.series[sid];
    if (!s || s.w != null) return;
    const g7 = isGame7(s), round = s.round, n = s.g.length + 1;
    const pre = s.bo === 1 ? (s.round === 0 && s.slot === 0 ? 'Partita secca per il settimo posto' : 'Partita secca, chi perde va in vacanza') : `Gara ${n} · ${this.poStatus(s)}`;
    const G = poPlay(s);
    // le altre partite del giorno si giocano in contemporanea
    const others = [];
    for (const x of poActive()) others.push(poPlay(x));
    po.day++;
    if (!poActive().length) poNextRound();
    save();
    G.mine = true;
    this.poLast = { po, title: 'Risultati di oggi', games: [G, ...others.map(o => (o.mine = [o.h, o.a].some(id => myTeamIds().has(id)), o))] };
    this.liveView(G, { title: PO_ROUNDS[round], pre, badge: g7 ? '<span class="po-g7 big">Gara 7</span>' : '',
      top: () => G.result ? `<div class="po-sres">${ic('trophy')} <b>${esc(G.result)}</b></div>` : `<div class="po-sres small">${this.poStatus(po.series[sid])}</div>`,
      btn: '<button class="btn primary big" onclick="UI.poDraw()">Torna al tabellone</button>' });
  },
  /* ---------- Final Four europea: semifinali e finale da guardare ---------- */
  openCup(after, review) {
    const F = S.cup && S.cup.ff;
    if (!F || !F.fin.G) return this.showCup(after);
    const key = S.season + F.host;
    if (review || this.cupKey !== key) { this.cupKey = key; this.cupSeen = review ? 3 : 0; }
    this.cupAfter = after || null; this.cupReview = !!review;
    let box = document.getElementById('poview');
    if (!box) { box = document.createElement('div'); box.id = 'poview'; document.body.appendChild(box); }
    box.hidden = false; box.classList.add('cup-mode'); document.body.classList.add('po-open');
    hideToast();
    this.cupDraw();
  },
  cupGames() { const F = S.cup.ff; return [[F.semis[0], 'Prima semifinale'], [F.semis[1], 'Seconda semifinale'], [F.fin, 'Finale']]; },
  cupDraw() {
    const F = S.cup.ff, box = document.getElementById('poview'); if (!box) return;
    clearInterval(this.poTimer); this.poTimer = null;
    const seen = this.cupSeen, my = myTeamIds(), end = seen >= 3;
    const card = ([g, lbl], i) => {
      const done = i < seen;
      return `<div class="po-game cup-game ${my.has(g.a) || my.has(g.b) ? 'mine' : ''} ${i === 2 ? 'g7' : ''}">
        <div class="po-gm">${i === 2 ? '<span class="po-g7">Finale</span>' : lbl}${done ? ` · vince il <b>${esc(S.teams[g.w].name)}</b>` : ''}</div>
        <div class="cup-vs">${esc(S.teams[g.a].name)} <b>${done ? `${g.sa}-${g.sb}` : 'contro'}</b> ${esc(S.teams[g.b].name)}</div>
        ${done ? this.poMine(g.G) + (this.cupReview && this.cupOk(g.G) ? `<button class="btn sm" onclick="UI.cupWatch(${i})">${ic('play')} Rivedi</button>` : '')
          : clients().filter(p => p.team === g.a || p.team === g.b).map(p => `<div class="po-me tap" onclick="UI.player(${p.id})" role="button">${avatarSVG(p, 30)}<span><b>${esc(p.name)}</b><small>gioca nel ${esc(S.teams[p.team].name)}</small></span></div>`).join('')}</div>`;
    };
    // prima la partita da giocare, poi quelle già viste
    const all = this.cupGames(), list = end ? [2, 1, 0] : [seen, ...[1, 0].filter(i => i < seen)];
    const bar = end ? `<div class="tb-bar one"><button class="btn primary" id="cup-end" onclick="UI.cupEnd()">${this.cupReview ? 'Chiudi' : 'Il campione ▶'}</button></div>`
      : `<div class="tb-bar"><button class="btn primary" id="cup-w${seen}" onclick="UI.cupWatch(${seen})">${ic('play')} Guarda in diretta</button><button class="btn" id="cup-res" onclick="UI.cupSeen++;UI.cupDraw()">Solo il risultato</button></div>`;
    box.innerHTML = deEmo(`<div class="po-panel tb has-bar" role="dialog" aria-label="Final Four">
      <div class="po-head"><div><div class="po-title">Final Four</div><small>${EU_CUP} · ${esc(F.host)}</small></div>
        ${this.cupReview ? `<button class="btn help" onclick="UI.cupEnd()" aria-label="Chiudi">${ic('x')}</button>` : ''}</div>
      ${this.cupBoard(F.semis, F.fin, seen)}
      ${seen < 2 ? '<p class="small cup-intro">La finale si gioca tra le vincenti delle semifinali, la stessa sera.</p>' : ''}
      <div class="po-today">${list.map(i => card(all[i], i)).join('')}</div>
      ${end ? '' : `<div class="po-acts"><button class="btn sm po-skip" id="cup-skip" onclick="UI.cupEnd()">Salta al campione</button></div>
      <p class="small muted po-legend">Se non vuoi guardarla, puoi spegnere la Final Four nelle Impostazioni.</p>`}</div>${bar}`);
    box.scrollTop = 0;
  },
  // il tabellone della Final Four: le quattro squadre sotto, la finale sopra. seen = partite già scoperte
  cupBoard(semis, fin, seen) {
    const my = myTeamIds(), H = 384, xs = [12.5, 37.5, 62.5, 87.5], ids = [semis[0].a, semis[0].b, semis[1].a, semis[1].b], lines = [];
    const club = (id, st, sz, lost, score, extra) => { const mine = clients().filter(p => p.team === id);
      return `<div class="ff-club tap ${lost ? 'l' : ''} ${mine.length ? 'me' : ''}" style="${st}" role="button" onclick="UI.teamModal(${id})"><div class="ff-ring">${this.stakeCrest(S.teams[id], sz)}${mine.length ? `<span class="tb-av">${this.tbFaces(mine, lost)}</span>` : ''}</div>${score != null ? `<span class="sc">${score}</span>` : ''}<b>${esc(S.teams[id].name)}</b>${extra ? `<small>${esc(NATIONS[EU_NAT[S.teams[id].lg]].name)}</small>${mine.length ? `<span class="ff-me">${mine.map(p => esc(p.name.split(' ').pop())).join(', ')}</span>` : ''}` : ''}</div>`; };
    const low = ids.map((id, i) => {
      const g = semis[i >> 1], done = (i >> 1) < seen, w = done && g.w === id, me = my.has(id) && (!done || w);
      lines.push([me + w, `<path d="M${xs[i]} 214V186H${i < 2 ? 25 : 75}V136" class="${me ? 'my' : w ? 'won' : ''}" ${me && !w ? 'stroke-dasharray="3 6"' : ''}/>`]);
      return club(id, `left:${xs[i]}%;top:218px`, 46, done && !w, done ? (id === g.a ? g.sa : g.sb) : null, true);
    }).join('');
    const top = [0, 1].map(k => { const st = `left:${k ? 75 : 25}%;top:34px;width:44%`;
      if (k >= seen) return `<div class="ff-club" style="${st}"><svg width="58" height="67" viewBox="0 0 40 46" aria-hidden="true"><path d="M3 4h34v18c0 11-8 18-17 21C11 40 3 33 3 22z" fill="rgba(255,214,90,.12)" stroke="#ffd65a" stroke-width="2" stroke-dasharray="4 3"/><text x="20" y="30" text-anchor="middle" fill="#ffd65a" font-family="BarlowC, Arial Narrow, sans-serif" font-weight="800" font-size="20">?</text></svg></div>`;
      const id = semis[k].w; return club(id, st, 58, seen >= 3 && fin.w !== id, null, false); }).join('');
    lines.sort((a, b) => a[0] - b[0]);
    return `<div class="tb-board ff" style="height:${H}px"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">${lines.map(x => x[1]).join('')}</svg>
      <div class="ff-h">${ic('trophy')} Finale</div>${seen >= 3 ? `<div class="ff-sc">${semis[0].w === fin.a ? `${fin.sa}-${fin.sb}` : `${fin.sb}-${fin.sa}`}</div>` : ''}${top}${low}</div>`;
  },
  // si può rivedere solo se tutti i giocatori ci sono ancora (chi si ritira d'estate sparisce)
  cupOk(G) { return !!G && ['h', 'a'].every(sd => G.box[sd].every(l => S.players[l.pid])); },
  cupWatch(i) {
    const [g, lbl] = this.cupGames()[i], G = g.G;
    if (!this.cupOk(G)) return;
    const top = () => {
      if (i === 2) return `<div class="po-sres">${ic('trophy')} <b>${esc(S.teams[g.w].name)} campione d'Europa!</b></div>`;
      return `<div class="po-sres small">Il ${esc(S.teams[g.w].name)} va in finale.</div>`;
    };
    if (!this.cupReview && i === this.cupSeen) this.cupSeen++;
    this.liveView(G, { title: i === 2 ? 'Finale' : lbl, pre: `${EU_CUP} · Final Four di ${esc(S.cup.ff.host)}`, badge: i === 2 ? '<span class="po-g7 big">Finale</span>' : '',
      top, btn: `<button class="btn primary big" onclick="UI.cupDraw()">Torna alla Final Four</button>` });
  },
  cupEnd() {
    const after = this.cupAfter, review = this.cupReview;
    this.cupAfter = null; this.cupSeen = 3;
    this.poClose();
    if (review) return;
    this.showCup(after);
  },
  // una partita in diretta: telecronaca, punteggio, cronometro, i tuoi clienti (playoff e Final Four)
  liveView(G, o) {
    const pbp = playByPlay(G), PL = G.per || PER;
    const my = new Set(clients().map(p => p.id));
    const inBox = [...G.box.h, ...G.box.a];
    let follow = inBox.filter(l => my.has(l.pid)).map(l => l.pid);
    if (!follow.length) follow = ['h', 'a'].map(sd => [...G.box[sd]].sort((x, y) => S.players[y.pid].ovr - S.players[x.pid].ovr)[0].pid);
    const L = { t: 0, i: 0, hs: 0, as: 0, feed: [], st: {}, done: false, marks: {} };
    for (const l of inBox) L.st[l.pid] = { pts: 0, reb: 0, ast: 0 };
    const nm = pid => { const p = S.players[pid]; return `<b class="tap ${my.has(pid) ? 'me' : ''}" onclick="UI.player(${pid})">${esc(p.name)}</b>`; };
    const clockTxt = t => {
      const reg = 4 * PL, per = t < reg ? Math.min(3, Math.floor(t / PL)) : Math.floor((t - reg) / OTL);
      const len = t < reg ? PL : OTL, into = t < reg ? t - per * PL : t - reg - per * OTL, left = Math.max(0, Math.ceil(len - into));
      return [t < reg ? `${per + 1}° quarto` : per ? `${per + 1}° suppl.` : 'Supplementare', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`];
    };
    const perEnds = []; for (let k = 1; k <= 4 + G.ot; k++) perEnds.push(k <= 4 ? k * PL : 4 * PL + (k - 4) * OTL);
    let pe = 0;
    const box = o.box || document.getElementById('poview');
    const hT = S.teams[G.h], aT = S.teams[G.a];
    box.innerHTML = deEmo(`<div class="po-panel po-livep" role="dialog" aria-label="Partita in diretta">
      <div class="po-head"><div><div class="po-title">${o.title}</div><small>${o.pre}</small></div>${o.badge || ''}</div>
      <div class="po-board">
        <div class="po-tm">${teamChip(G.h, true)}<small>${esc(hT.name)}</small></div>
        <div class="po-sc"><b id="pl-hs">0</b><span>-</span><b id="pl-as">0</b><small id="pl-clk"></small></div>
        <div class="po-tm">${teamChip(G.a, true)}<small>${esc(aT.name)}</small></div></div>
      <div class="po-follow" id="pl-fol"></div>
      <div class="po-feed" id="pl-feed" aria-live="off"></div>
      <div class="po-ctl" id="pl-ctl"><div class="seg">${PO_SPEED.map(([l], i) => `<button data-sp="${i}" class="${this.poSpeed === i ? 'on' : ''}">${l}</button>`).join('')}</div>
        <button class="btn sm" id="pl-end">Vai alla fine</button></div>
      <div id="pl-final"></div></div>`);
    box.scrollTop = 0;
    const $ = id => document.getElementById(id);
    const drawFollow = () => {
      $('pl-fol').innerHTML = deEmo(follow.map(pid => {
        const p = S.players[pid], st = L.st[pid], l = inBox.find(x => x.pid === pid);
        return `<div class="po-me tap ${my.has(pid) ? '' : 'other'}" onclick="UI.player(${pid})" role="button">${avatarSVG(p, 30)}<span><b>${esc(p.name)}</b><small>${Math.round(l.min * Math.min(1, L.t / pbp.end))}' in campo · ${S.teams[p.team] ? S.teams[p.team].abbr : ''}</small></span>
          <span class="po-stat"><b>${st.pts}</b> pt <b>${st.reb}</b> rb <b>${st.ast}</b> as</span></div>`;
      }).join(''));
    };
    const push = (html, cls = '') => {
      const [q, c] = clockTxt(L.t);
      const f = $('pl-feed');
      f.insertAdjacentHTML('afterbegin', deEmo(`<div class="po-ev ${cls}"><small>${q.replace(' quarto', 'Q').replace('Supplementare', 'Suppl.').replace('° suppl.', '°S').replace('° ', '°')} ${c}</small><span>${html}</span></div>`));
      while (f.children.length > 9) f.lastElementChild.remove();
    };
    const step = until => {
      while (L.i < pbp.ev.length && pbp.ev[L.i].t <= until) {
        while (pe < perEnds.length - 1 && perEnds[pe] <= pbp.ev[L.i].t) { L.t = perEnds[pe] - 0.01; push(`Fine del ${pe < 4 ? ['primo', 'secondo', 'terzo', 'quarto'][pe] + ' quarto' : 'supplementare'}: <b>${hT.abbr} ${L.hs} - ${L.as} ${aT.abbr}</b>${pe === 3 && L.hs === L.as ? '. Si va al supplementare!' : ''}`, 'q'); pe++; }
        const e = pbp.ev[L.i++]; L.t = e.t;
        if (e.reb) { L.st[e.pid].reb++; if (follow.includes(e.pid)) push(`Rimbalzo di ${nm(e.pid)}`, my.has(e.pid) ? 'me' : ''); continue; }
        if (e.side === 'h') L.hs += e.v; else L.as += e.v;
        L.st[e.pid].pts += e.v;
        if (e.ast) L.st[e.ast].ast++;
        const p = S.players[e.pid];
        const pool = e.v === 2 && (p.pos === 'C' || p.pos === 'PF') ? SHOT_TXT[2.5] : SHOT_TXT[e.v];
        const big = follow.includes(e.pid) || follow.includes(e.ast) || e.v === 3 || chance(0.35);
        if (big) push(`${pick(pool).replace('{N}', nm(e.pid))}${e.ast ? `, assist di ${nm(e.ast)}` : ''} · <b>${L.hs}-${L.as}</b>`, my.has(e.pid) || my.has(e.ast) ? 'me' : '');
        const pts = L.st[e.pid].pts;
        for (const m of [20, 30, 40, 50, 60]) if (pts >= m && !L.marks[e.pid + ':' + m] && (m >= 30 || my.has(e.pid))) {
          L.marks[e.pid + ':' + m] = 1; push(`${nm(e.pid)} arriva a <b>${m} punti</b>!`, 'gold');
        }
      }
      L.t = Math.max(L.t, until);
    };
    const paint = () => {
      $('pl-hs').textContent = L.hs; $('pl-as').textContent = L.as;
      const [q, c] = clockTxt(Math.min(L.t, pbp.end - 0.01));
      $('pl-clk').textContent = L.done ? (G.ot ? 'Finale dopo ' + (G.ot > 1 ? G.ot + ' supplementari' : 'il supplementare') : 'Finale') : `${q} · ${c}`;
      drawFollow();
    };
    const finish = () => {
      clearInterval(this.poTimer); this.poTimer = null;
      step(pbp.end + 1); L.t = pbp.end; L.done = true;
      L.hs = G.hs; L.as = G.as;
      push(`<b>Finale: ${hT.abbr} ${G.hs} - ${G.as} ${aT.abbr}</b>`, 'q');
      paint();
      $('pl-ctl').hidden = true;
      const top = sd => [...G.box[sd]].sort((x, y) => y.pts - x.pts)[0];
      $('pl-final').innerHTML = deEmo(`<div class="po-endc">
        ${o.top()}
        ${this.poNotes(G)}
        <div class="po-ch">Migliori in campo</div>
        ${['h', 'a'].map(sd => { const l = top(sd), p = S.players[l.pid]; return `<div class="po-top tap" onclick="UI.player(${p.id})" role="button">${teamChip(G[sd])} <b>${esc(p.name)}</b> <span class="muted">${l.pts} pt · ${l.reb} rb · ${l.ast} as</span></div>`; }).join('')}
        ${this.poMine(G) ? `<div class="po-ch">I tuoi clienti</div>${this.poMine(G)}` : ''}
        ${o.btn}</div>`);
      $('pl-final').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    box.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { this.poSpeed = +b.dataset.sp; box.querySelectorAll('[data-sp]').forEach(x => x.classList.toggle('on', x === b)); });
    $('pl-end').onclick = finish;
    const TICK = 100;
    paint();
    this.poTimer = setInterval(() => {
      if (box.hidden) return finish();
      const adv = 60 / (PO_SPEED[this.poSpeed][1] * 1000 / TICK);
      step(L.t + adv);
      if (L.t >= pbp.end) return finish();
      paint();
    }, TICK);
  },
});

/* ---------- Scambi ---------- */
const needChips = (tid, hl) => {
  const n = teamNeeds(tid).filter(x => x.lvl);
  return n.length ? n.map(x => `<span class="need l${x.lvl} ${x.pos === hl ? 'hl' : ''}">${POS_NAME[x.pos]}</span>`).join('') : '<span class="need l0">rosa completa</span>';
};
Object.assign(UI, {
  tradeModal(pid, tid = null) {
    const p = P(pid), why = tradeWhyNot(p);
    const head = `<div class="tk-head">${avatarSVG(p, 56)}<div><h3>Scambio per ${esc(p.name)}</h3><p class="muted small">${POS_NAME[p.pos]} · ${p.age} anni · valutazione ${p.ovr} · ${fmtM(p.salary)} per ${p.years} ann${p.years > 1 ? 'i' : 'o'} · ${esc(teamOf(p).name)}</p></div></div>`;
    if (tid == null) {
      const rows = LT().filter(t => t.id !== p.team).map(t => {
        const n = needOf(t.id, p.pos), best = tradeCands(p, t.id)[0];
        return { t, n, c: best ? best.c : 0, role: roleLabel(depthChart(t.id, true, p).get(p.id), p) };
      }).sort((x, y) => y.n.lvl - x.n.lvl || y.c - x.c);
      return this.openModal(`${head}
        <p class="small">Scegli la squadra a cui proporlo. Accanto vedi i ruoli in cui hanno più bisogno: se cercano proprio ${POS_ART[p.pos]}, ti ascoltano più volentieri.</p>
        ${qh(`Dopo ${TRADE_EVAL} settimane le due squadre giudicano lo scambio. Chi ci ha guadagnato ti manda un premio (fino a ${fmt$(tradeFee(p))} per un giocatore come lui) e si fida di più di te; chi ci ha perso se lo ricorda. Se dicono di no, il rapporto cala un po'.`)}
        ${why ? `<p class="warn">${esc(why)}</p>` : ''}${!why && !lgOpen() ? `<p class="small muted">In America non ti conoscono ancora bene: le squadre accettano gli scambi più difficilmente.</p>` : ''}
        <div class="tr-list">${rows.map(({ t, c, role }) => `<div class="rec tr-team">
          <span class="rec-t"><b>${esc(teamName(t))}</b><span class="needs">${needChips(t.id, p.pos)}</span><small>Da loro sarebbe: ${role} · rapporto ${relLabel(teamRel(t.id))}</small></span>
          <span class="rec-c ${c > .5 ? 'good' : c > .25 ? 'warn' : 'bad'}">${c ? Math.round(c * 100) + '%' : '-'}</span>
          <button class="btn sm primary" onclick="UI.tradeModal(${pid}, ${t.id})" ${why || !c ? 'disabled' : ''}>Scegli</button></div>`).join('')}</div>`);
    }
    // si compone lo scambio: fino a 3 giocatori loro, le loro scelte al Draft, e le scelte della squadra del tuo cliente
    const t = S.teams[tid], A = teamOf(p), fit = teamFit(p, tid, p.salary);
    const k = this.trd && this.trd.pid === pid && this.trd.tid === tid ? this.trd : (this.trd = { pid, tid, xs: [], bp: [], ap: [] });
    k.xs = k.xs.filter(id => P(id) && P(id).team === tid); k.bp = k.bp.filter(x => teamPicks(tid).includes(x)); k.ap = k.ap.filter(x => teamPicks(A.id).includes(x));
    const xs = k.xs.map(P), legal = tradeLegalPkg(p, xs, tid), o = tradeOddsPkg(p, xs, tid, k.bp, k.ap);
    const roster = rosterOf(tid).filter(x => !isClient(x) && !x.injury).sort((u, v) => v.ovr - u.ovr);
    const chip = (key, side, on) => `<button class="pk ${on ? 'on' : ''}" onclick="UI.trdToggle('${side}', '${key}')">${pickLabel(key)}</button>`;
    const inSal = xs.reduce((s2, x) => s2 + x.salary, 0);
    this.openModal(`${head}
      <p class="small"><b>${esc(teamName(t))}</b> · cercano: ${needChips(tid, p.pos)}</p>
      <p class="small">Da loro sarebbe <b>${roleTxt(p, tid)}</b>. ${prefOf(p) === 'minuti' ? `Lui vuole giocare tanto, e ${fit[0] > 0.2 ? 'qui lo farebbe' : fit[0] < -0.2 ? 'qui giocherebbe poco' : 'qui avrebbe il suo spazio'}` : `A lui ${fit[0] > 0.2 ? 'piace l\'idea' : fit[0] < -0.2 ? 'non piace molto' : 'va bene'} (${esc(fit[1])})`}.</p>
      ${why ? `<p class="warn">${esc(why)}</p>` : ''}
      <b class="sv-h">Chi ti danno in cambio <small class="muted">(fino a 3)</small></b>
      <div class="sv-list">${roster.map(x => `<label class="sv-pick"><input type="checkbox" ${k.xs.includes(x.id) ? 'checked' : ''} onchange="UI.trdToggle('x', ${x.id}, this)">
        <span class="sv-t"><b>${esc(x.name)} <span class="ovb t-${ovrTier(x)}">${x.ovr}</span></b><small>${POS_NAME[x.pos]} · ${x.age} anni · ${fmtM(x.salary)} (${x.years}a) · ai ${esc(A.name)} sarebbe ${roleLabel(depthChart(A.id, true, x).get(x.id), x)}</small></span></label>`).join('')}</div>
      <b class="sv-h">Le loro scelte al Draft</b>
      <div class="pks">${teamPicks(tid).map(x => chip(x, 'bp', k.bp.includes(x))).join('') || '<small class="muted">Non hanno scelte da cedere.</small>'}</div>
      <b class="sv-h">Scelte dei ${esc(A.name)} da aggiungere</b>
      <div class="pks">${teamPicks(A.id).map(x => chip(x, 'ap', k.ap.includes(x))).join('') || '<small class="muted">Non hanno scelte da cedere.</small>'}</div>
      <div class="tr-sum">
        <span>Stipendi: parte ${fmtM(p.salary)}, arriva ${fmtM(inSal)} · ${legal ? '<b class="good">si può fare</b>' : '<b class="bad">il tetto salariale non lo permette</b>'}</span>
        ${xferDue(p, p.team, tid) ? `<span>Se si fa, i ${esc(t.name)} ti pagano un bonus trasferimento di <b class="good">${fmt$(xferAmt(p, tid))}</b></span>` : ''}
        <span>Sì dei ${esc(t.abbr)} <b>${Math.round(o.pB * 100)}%</b> · sì dei ${esc(A.abbr)} <b>${Math.round(o.pA * 100)}%</b></span>
        <span class="tk-odds"><span>Probabilità che si faccia</span><b class="${o.c > .5 ? 'good' : o.c > .25 ? 'warn' : 'bad'}">${legal ? Math.round(o.c * 100) + '%' : '-'}</b></span>
      </div>
      <div class="actions sv-go"><button class="btn primary" onclick="UI.doTrade(${pid}, ${tid})" ${why || !legal ? 'disabled' : ''}>Proponi lo scambio</button><button class="btn" onclick="UI.trd=null;UI.tradeModal(${pid})">‹ Altre squadre</button></div>`);
  },
  trdToggle(side, key, el) {
    const k = this.trd; if (!k) return;
    if (side === 'x') {
      const id = +key, i = k.xs.indexOf(id);
      if (i >= 0) k.xs.splice(i, 1); else if (k.xs.length >= 3) { if (el) el.checked = false; return toast('Al massimo 3 giocatori in cambio.', 'info'); } else k.xs.push(id);
    } else { const arr = k[side], i = arr.indexOf(key); if (i >= 0) arr.splice(i, 1); else arr.push(key); }
    const sc = document.querySelector('#modal .modal-box').scrollTop;
    this.tradeModal(k.pid, k.tid); document.querySelector('#modal .modal-box').scrollTop = sc;
  },
  doTrade(pid, tid, xid) { const k = this.trd && this.trd.pid === pid && this.trd.tid === tid ? this.trd : null; const r = k && xid === undefined ? proposeTrade(pid, tid, k.xs, k.bp, k.ap) : proposeTrade(pid, tid, xid); this.trd = null; save(); this.closeModal(); this.render(); toast(r.msg, r.type, r.type === 'good' ? 'Scambio fatto!' : r.type === 'bad' ? 'Niente da fare' : undefined); },
});

/* ---------- La voce di Coach Gigi ----------
   Ogni fumetto del tutorial e delle missioni ha la sua frase registrata in voice/<id>.mp3 (t1-t7, first1-8, team1-9).
   Parte da sola quando compare il fumetto; l'altoparlante sul fumetto la spegne e il gioco se lo ricorda. */
const Voice = {
  a: null, cur: null, KEY: 'hoopAgent.voce',
  on() { try { return localStorage.getItem(this.KEY) !== '0'; } catch (e) { return true; } },
  src(id) { return (typeof VOICE_DATA !== 'undefined' && VOICE_DATA[id]) || `voice/${id}.mp3`; },
  play(id) {
    if (id === this.cur && this.a && !this.a.paused) return;
    this.stop(); this.cur = id;
    if (!id || !this.on()) return;
    try { this.a = new Audio(this.src(id)); const pr = this.a.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { this.a = null; }
  },
  stop() { if (this.a) { try { this.a.pause(); } catch (e) {} } this.a = null; },
  toggle() {
    const on = !this.on();
    try { localStorage.setItem(this.KEY, on ? '1' : '0'); } catch (e) {}
    const id = this.cur; this.cur = null;
    if (on) this.play(id); else { this.stop(); this.cur = id; }
    const b = document.getElementById('vox'); if (b) b.outerHTML = this.btn();
  },
  btn() { const on = this.on(); return `<button class="vox" id="vox" onclick="Voice.toggle()" aria-label="${on ? 'Togli la voce' : 'Metti la voce'}" title="${on ? 'Togli la voce' : 'Metti la voce'}">${ic(on ? 'sound' : 'mute')}</button>`; },
};

const Tutorial = {
  i: 0, el: null,
  steps: [
    { t: null, h: 'Benvenuto, procuratore!', x: 'Sono <b>Coach Gigi</b> e ti do una mano a partire. Il tuo mestiere è scoprire giocatori bravi, convincerli a firmare con te e trovargli la squadra giusta. In cambio prendi una fetta dei loro <b>stipendi</b> e dei loro <b>sponsor</b>. Si parte dall\'<b>Europa</b>, ma il sogno è l\'America.' },
    { t: 't-adv', h: 'Fai passare la settimana', x: 'Ogni volta che tocchi qui passa una settimana: si giocano le partite, entrano i soldi ed esce lo stipendio dello staff. Se uno dei tuoi ne combina una, prima decidi tu: sotto ogni scelta c\'è scritto cosa può succedere.' },
    { t: 't-cash', t2: 't-cash2', h: 'Soldi e reputazione', x: 'Qui vedi i soldi in cassa, la tua <b>reputazione</b> e quanti clienti puoi ancora seguire. La tua parte sugli stipendi entra ogni settimana, anche d\'estate. E ricorda: i campioni parlano solo con chi si è fatto un nome.' },
    { t: 't-next', h: 'Cosa fare ora', x: 'Non sai da dove partire? Qui ti dico io la prossima mossa: tocchi e ti ci porto.' },
    { t: 'tab-market', h: 'Mercato', x: 'Qui cerchi nuovi clienti. Tocca una casella e poi una figurina: il numero dice quanto è forte, il colore va dal bronzo all\'opale. Nella sua scheda puoi <b>osservarlo</b>, <b>coltivarlo</b> per farti conoscere o <b>proporgli</b> di firmare con te.' },
    { t: 'tab-clients', h: 'Clienti', x: 'Questi sono i tuoi giocatori. Quando una squadra ne vuole uno ti arriva un\'<b>offerta</b>: tratti stipendio e anni prima che scada. Tienili contenti, se no ti chiedono di cambiare aria.' },
    { t: 't-help', h: 'Ora tocca a te!', x: 'Lega e Staff li scopri strada facendo. Se ti perdi, questi consigli li ritrovi nel pulsante <b>?</b>. Per prima cosa vai nel Mercato e trovati un cliente. In bocca al lupo!' },
  ],
  start() {
    if (!S) return;
    UI.closeModal();
    if (UI.tab !== 'home') { UI.tab = 'home'; UI.render(); }
    this.i = 0; this.build(); document.documentElement.classList.add('tut-on'); this.show();
  },
  build() {
    if (this.el) return;
    const el = document.createElement('div');
    el.id = 'tut'; el.hidden = true;
    el.innerHTML = `<div class="tut-block"></div><div class="spot" id="tut-spot"></div>
      <div class="coach" id="tut-coach">${COACH_SVG}<div class="bubble" id="tut-bubble" role="dialog" aria-live="polite"></div></div>`;
    document.body.appendChild(el);
    this.el = el;
    // blocca lo scorrimento col dito o con la rotella mentre il tutorial è aperto
    const block = e => { if (!this.el.hidden && !Mission.on) e.preventDefault(); };
    document.addEventListener('touchmove', block, { passive: false });
    document.addEventListener('wheel', block, { passive: false });
    window.addEventListener('resize', () => { if (!this.el.hidden) this.place(); });
  },
  show() {
    const st = this.steps[this.i], n = this.steps.length;
    this.el.hidden = false;
    document.getElementById('tut-bubble').innerHTML = deEmo(`<div class="who"><span>Coach Gigi · ${this.i + 1} di ${n}</span>${Voice.btn()}</div><h4>${st.h}</h4><p>${st.x}</p>
      <div class="nav">${this.i < n - 1 ? '<button class="skip" onclick="Tutorial.end()">Salta</button>' : '<span></span>'}
      <span class="btns">${this.i ? '<button class="back" onclick="Tutorial.go(-1)" aria-label="Indietro">‹</button>' : ''}<button class="next" onclick="Tutorial.go(1)">${this.i < n - 1 ? 'Avanti ›' : 'Prima missione ›'}</button></span></div>`);
    const tg = st.t && document.getElementById(st.t);
    if (tg && tg.closest('nav')) {
      window.scrollTo(0, 0);
      const nav = tg.closest('nav');
      nav.scrollLeft = tg.offsetLeft - (nav.clientWidth - tg.offsetWidth) / 2;
    } else if (tg && tg.closest('main')) {
      const head = document.querySelector('header.top'), hb = head ? head.getBoundingClientRect().bottom : 0;
      window.scrollTo(0, window.scrollY + tg.getBoundingClientRect().top - hb - 12);
    } else window.scrollTo(0, 0);
    Voice.play('t' + (this.i + 1));
    requestAnimationFrame(() => this.place());
  },
  place() {
    const st = this.steps[this.i]; if (!st || !this.el || this.el.hidden) return;
    const spot = document.getElementById('tut-spot'), coach = document.getElementById('tut-coach');
    const tg = st.t && document.getElementById(st.t);
    if (!tg) { Object.assign(spot.style, { left: '50%', top: '40%', width: '0px', height: '0px' }); spot.classList.add('none'); coach.className = 'coach mid'; return; }
    let r = tg.getBoundingClientRect(); const pad = 6, tg2 = st.t2 && document.getElementById(st.t2);
    if (tg2) { const q = tg2.getBoundingClientRect(), x = Math.min(r.left, q.left), y = Math.min(r.top, q.top); r = new DOMRect(x, y, Math.max(r.right, q.right) - x, Math.max(r.bottom, q.bottom) - y); }
    spot.classList.remove('none');
    const bh = coach.getBoundingClientRect().height || 240;
    const below = innerHeight - r.bottom, above = r.top;
    let h = r.height;
    // se il bersaglio è troppo alto, ne evidenzio solo la parte che lascia spazio al fumetto
    if (below < bh + 24 && above < bh + 24) h = Math.max(60, innerHeight - r.top - bh - 40);
    const L = Math.max(4, r.left - pad), R = Math.min(innerWidth - 4, r.right + pad);
    Object.assign(spot.style, { left: L + 'px', top: r.top - pad + 'px', width: Math.max(0, R - L) + 'px', height: h + pad * 2 + 'px' });
    coach.className = 'coach ' + (innerHeight - (r.top + h) >= bh + 24 || above < bh + 24 ? 'bottom' : 'top');
  },
  go(d) { this.i += d; if (this.i >= this.steps.length) { this.end(); return Mission.start('first'); } this.i = Math.max(0, this.i); this.show(); },
  end() { Voice.stop(); document.documentElement.classList.remove('tut-on'); if (this.el) this.el.hidden = true; if (S) { S.tutorialDone = true; save(); } },
};

/* ---------- Missioni guidate di Coach Gigi ----------
   Dopo il tutorial Gigi accompagna il giocatore nella partita vera: prima firma un cliente, poi gli trova una squadra.
   Durante una missione si può toccare solo quello che indica Gigi (più il fumetto); c'è sempre "Salta la missione". */
const Mission = {
  on: null, i: 0, pid: null, timer: null,
  $: sel => document.querySelector(sel),
  btn(match) { return [...document.querySelectorAll('#modal button')].find(b => (b.getAttribute('onclick') || '').includes(match)) || null; },
  modalOpen: () => !document.getElementById('modal').classList.contains('hidden'),
  pick() {
    return Object.values(S.players).filter(p => !p.retired && !isClient(p) && p.team == null && !p.school && !p.agency && openChance(p) > 0 && !S.talks[p.id])
      .sort((a, b) => (repNeeded(a) > S.rep) - (repNeeded(b) > S.rep) || b.ovr - a.ovr)[0];
  },
  M: {
    first: { title: 'Firma il primo cliente', steps: [
      { h: 'Si parte dal Mercato', x: 'È qui che trovi i giocatori da portare nella tua agenzia. Tocca <b>Mercato</b>.', t: () => document.getElementById('tab-market'), ok: () => UI.tab === 'market' },
      { h: 'Gli svincolati', x: 'Non hanno una squadra e firmano in fretta: sono perfetti per cominciare. Tocca la casella <b>Svincolati</b>.', t: () => document.getElementById('t-mk-fa'), ok: () => UI.sub.market === 'fa' },
      { h: 'Scegli la figurina', x: 'Il numero nel bollino dice quanto è forte, il colore quanto vale. Se c\'è scritto <b>Nessun agente</b>, è libero. Tocca questo ragazzo.',
        t: () => [...document.querySelectorAll('.al-cards .fg')].find(b => (b.getAttribute('onclick') || '').includes(`(${Mission.pid})`)), ok: () => Mission.modalOpen() && UI.openPid === Mission.pid },
      { h: 'La sua scheda', x: 'Qui c\'è tutto di lui: ruolo, età, carattere e cosa gli sta a cuore. Per portarlo da te tocca <b>Proponi agenzia</b>.', t: () => Mission.btn(`pitchModal(${Mission.pid})`), ok: () => !!Mission.btn(`doStartTalk(${Mission.pid})`) || !!S.talks[Mission.pid] },
      { h: 'Chiedi un incontro', x: 'Prima deve accettare di vederti: qui trovi le probabilità e quanto ti costa. I campioni non rispondono a chi ha poca reputazione, ma stavolta ci penso io: dirà di sì. Tocca <b>Chiedi un incontro</b>.',
        t: () => Mission.btn(`doStartTalk(${Mission.pid})`), ok: () => !!S.talks[Mission.pid] },
      { h: 'Si tratta!', x: 'In alto vedi cosa chiede e quanta <b>pazienza</b> gli resta: ogni offerta che non gli va bene gliene toglie un po\'. Tu decidi la <b>commissione</b>, cioè la tua percentuale sul suo stipendio (più è alta, più guadagni, ma lui si irrita), e il <b>bonus</b> alla firma. Poi tocca <b>Fai l\'offerta</b>.',
        t: () => Mission.btn(`doTalkOffer(${Mission.pid})`), area: '#modal .modal-box', ok: () => isClient(P(Mission.pid)) || ((S.talks[Mission.pid] || {}).log || []).length > 1, top: true },
      { h: 'La controfferta', x: 'Ti ha fatto una controproposta: vai un po\' incontro a lui oppure tocca <b>Accetta la sua richiesta</b>. Fuori dalle missioni, se tiri troppo la corda si offende e se ne va.',
        t: () => Mission.btn(`doTalkOffer(${Mission.pid})`), area: '#modal .modal-box', ok: () => isClient(P(Mission.pid)), top: true },
      { h: 'Firmato!', x: 'Ecco il tuo primo cliente: d\'ora in poi una parte del suo stipendio è tua. Però prima gli serve una squadra, e qualcuno si è già fatto avanti.', next: 'Seconda missione ›', done: () => Mission.start('team') },
    ] },
    team: { title: 'Trova una squadra', steps: [
      { h: 'I tuoi clienti', x: 'Adesso gli serve una squadra. Tocca <b>Clienti</b>.', t: () => document.getElementById('tab-clients'), ok: () => UI.tab === 'clients' },
      { h: 'Senza squadra', x: 'Qui trovi i clienti che aspettano un contratto. Tocca la casella.', t: () => document.getElementById('t-cl-free'), ok: () => UI.sub.clients === 'free' },
      { h: 'Il tuo cliente', x: 'Tocca la sua figurina.', t: () => [...document.querySelectorAll('.al-cards .fg')].find(b => (b.getAttribute('onclick') || '').includes(`(${Mission.pid})`)),
        ok: () => Mission.modalOpen() && UI.openPid === Mission.pid },
      { h: 'Cerca una squadra', x: 'Da qui chiedi alle squadre se lo vogliono. Tocca <b>Cerca squadra</b>.', t: () => Mission.btn(`recModal(${Mission.pid})`), ok: () => !!Mission.btn(`doSurvey(${Mission.pid})`) },
      { h: 'Senti le squadre', x: 'Ho già scelto 5 squadre che cercano uno nel suo ruolo. Accanto a ognuna c\'è <b>cosa ne pensa lui</b>: dove andrebbe volentieri, secondo quello che conta per lui. Puoi cambiare le scelte, poi tocca <b>Senti le squadre</b>.',
        t: () => Mission.btn(`doSurvey(${Mission.pid})`), area: '#modal .modal-box', ok: () => !!(P(Mission.pid).sv && P(Mission.pid).sv.turn === S.turn), top: true },
      { h: 'Chi ha risposto', x: 'Chi è <b>molto interessato</b> offre subito il massimo, chi lo è meno offre meno, chi non è interessato per ora non offre niente. Ogni settimana puoi sentirne altre. Adesso tocca <b>Vai alle offerte</b>.',
        t: () => Mission.btn(`negotiation(${Mission.pid})`), area: '#modal .modal-box', ok: () => !!Mission.btn('doAccept('), top: true },
      { h: 'Ogni riquadro è un\'offerta', x: 'Dentro trovi stipendio, anni, il posto che avrebbe in squadra e la pazienza del direttore sportivo. Le offerte <b>scadono</b>: non aspettare troppo.',
        t: () => Mission.$('#modal .offer.sel') || Mission.$('#modal .offer'), area: '#modal .modal-box', next: 'Avanti ›' },
      { h: 'Chiudi l\'affare', x: 'Puoi chiedere di più con una <b>Controproposta</b>, ma se esageri il direttore sportivo si tira indietro. Quando ti va bene, tocca <b>Accetta</b>.',
        t: () => Mission.btn('doAccept('), area: '#modal .modal-box', ok: () => P(Mission.pid).team != null, top: true },
      { h: 'Ce l\'hai fatta!', x: 'Adesso sai trattare con i giocatori e con le squadre. Ricorda: in agenzia hai pochi <b>posti</b> (li allarghi nello Staff) e i campioni vogliono <b>reputazione</b>. Il resto te lo spiego io strada facendo. Le missioni le ritrovi nel pulsante <b>?</b>.',
        next: 'Gioca!', done: () => Mission.end(true) },
    ] },
  },
  start(key) {
    if (!S) return;
    if (key === 'first') {
      // solo la prima volta è vera; i ripassi sono una prova: alla fine tutto torna com'era
      this.practice = !!S.missionsDone; this.snap = this.practice ? JSON.stringify(S) : null;
      const p = this.pick();
      if (!p || clients().length >= capacity()) { toast('Per ora non ci sono svincolati liberi o posti in agenzia: le missioni le trovi nel pulsante ?.', 'info', 'Coach Gigi'); return; }
      this.pid = p.id; missionEasy = p.id;
    } else if (key === 'team') {
      const p = P(this.pid);
      if (!p || !isClient(p) || p.team != null || !svOpen(p)) return this.end(true);
      // le offerte arrivate da sole alla firma le tengo, ma la missione insegna a cercarle
      S.offers = S.offers.filter(o => o.pid !== p.id); save(); UI.render();
    }
    this.on = key; this.i = 0;
    Tutorial.build(); UI.closeModal();
    if (key === 'first') UI.go('home');
    Tutorial.el.classList.add('mission'); Tutorial.el.hidden = false;
    if (!this.guard) {
      this.guard = e => {
        if (!this.on) return;
        const st = this.step(), x = e.target;
        if (x.closest('#tut-coach')) return;
        const tg = st.t && st.t(), area = st.area && document.querySelector(st.area);
        if ((tg && tg.contains(x)) || (area && area.contains(x) && !x.closest('.modal-x'))) return;
        e.preventDefault(); e.stopPropagation();
      };
      for (const ev of ['click', 'pointerdown', 'touchstart', 'mousedown']) document.addEventListener(ev, this.guard, { capture: true, passive: false });
    }
    clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 300);
    this.show();
  },
  step() { return this.M[this.on].steps[this.i]; },
  tick() {
    if (!this.on) return;
    const st = this.step();
    if (st.ok && st.ok()) { this.i++; save(); return this.show(); }
    this.place();
  },
  show() {
    const m = this.M[this.on], st = this.step(), n = m.steps.length, k = this.on === 'first' ? 1 : 2;
    document.getElementById('tut-bubble').innerHTML = deEmo(`<div class="who"><span>Coach Gigi · ${this.practice ? 'ripasso, alla fine torna tutto com\'era' : `missione ${k} di 2`}: ${m.title} · ${this.i + 1}/${n}</span>${Voice.btn()}</div><h4>${st.h}</h4><p>${st.x}</p>
      <div class="nav"><button class="skip" onclick="Mission.end(false)">Salta la missione</button>${st.next ? `<span class="btns"><button class="next" onclick="Mission.next()">${st.next}</button></span>` : '<span></span>'}</div>`);
    const tg = st.t && st.t();
    if (tg && !tg.closest('#modal') && !tg.closest('nav') && !tg.closest('header')) {
      const head = document.querySelector('header.top'), hb = head ? head.getBoundingClientRect().bottom : 0, r = tg.getBoundingClientRect();
      if (r.top < hb || r.bottom > innerHeight - 260) window.scrollTo(0, window.scrollY + r.top - hb - 12);
    } else if (tg && tg.closest('#modal')) tg.scrollIntoView({ block: 'center' });
    Voice.play(this.on + (this.i + 1));
    requestAnimationFrame(() => this.place());
  },
  place() {
    const st = this.step(); if (!st) return;
    const spot = document.getElementById('tut-spot'), coach = document.getElementById('tut-coach');
    const tg = st.t && st.t();
    if (!tg) { Object.assign(spot.style, { left: '50%', top: '40%', width: '0px', height: '0px' }); spot.classList.add('none'); coach.className = 'coach mid'; return; }
    // nelle schermate da compilare resta in luce tutta la finestra, il pulsante giusto è cerchiato
    document.querySelectorAll('.mis-target').forEach(e => e !== tg && e.classList.remove('mis-target'));
    const area = st.area && document.querySelector(st.area), box = area || tg;
    if (area) tg.classList.add('mis-target');
    const r = box.getBoundingClientRect(), pad = area ? 0 : 6;
    spot.classList.remove('none');
    Object.assign(spot.style, { left: Math.max(4, r.left - pad) + 'px', top: r.top - pad + 'px', width: Math.min(innerWidth - 8, r.width + pad * 2) + 'px', height: r.height + pad * 2 + 'px' });
    const bh = coach.getBoundingClientRect().height || 220, tr = tg.getBoundingClientRect();
    // il fumetto va dove c'è spazio; se non ce n'è né sopra né sotto, dalla parte più larga
    const below = innerHeight - tr.bottom, above = tr.top;
    const top = st.top || (below < bh + 24 && (above >= bh + 24 || above > below));
    coach.className = 'coach ' + (top ? 'top' : 'bottom');
    // il fumetto in alto non deve coprire l'inizio della finestra: le lascio spazio sopra
    const mb = document.querySelector('#modal .modal-box');
    if (mb) mb.style.paddingTop = area && coach.classList.contains('top') ? Math.max(14, coach.getBoundingClientRect().bottom - mb.getBoundingClientRect().top + 10) + 'px' : '';
    // e non deve mai coprire il pulsante da toccare: se lo copre, sposto la pagina quel tanto che basta.
    // Nelle finestre da compilare lo faccio una volta sola, per non disturbare chi scorre.
    const key = this.on + this.i;
    if (!area || this.fitted !== key) { this.unhide(tg, coach); this.fitted = key; }
  },
  unhide(tg, coach) {
    if (tg.closest('header')) return;
    const c = coach.getBoundingClientRect(), r = tg.getBoundingClientRect(), m = 12, inModal = !!tg.closest('#modal');
    const head = document.querySelector('header.top'), hb = !inModal && head ? head.getBoundingClientRect().bottom : 0;
    const isTop = coach.classList.contains('top'), box = inModal && tg.closest('.modal-box'), br = box ? box.getBoundingClientRect() : { top: 0, bottom: innerHeight };
    const lo = Math.max(isTop ? Math.max(c.bottom, hb) + m : hb + m, br.top + 4), hi = Math.min(isTop ? innerHeight - m : c.top - m, br.bottom - 4);
    if (r.top >= lo && r.bottom <= hi) return;
    if (hi - lo < Math.min(r.height, 44)) return;
    const d = r.top < lo || r.height > hi - lo ? r.top - lo : r.bottom - hi;
    if (box) box.scrollTop += d; else window.scrollBy(0, d);
  },
  next() { const st = this.step(); if (st.done) return st.done(); this.i++; this.show(); },
  end(done) {
    clearInterval(this.timer); this.on = null; missionEasy = null; Voice.stop(); Voice.cur = null;
    document.querySelectorAll('.mis-target').forEach(e => e.classList.remove('mis-target'));
    const mb = document.querySelector('#modal .modal-box'); if (mb) mb.style.paddingTop = '';
    if (Tutorial.el) { Tutorial.el.hidden = true; Tutorial.el.classList.remove('mission'); }
    document.documentElement.classList.remove('tut-on');
    if (this.practice && this.snap) {
      // ripasso: il giocatore firmato, i soldi spesi e le offerte spariscono
      S = JSON.parse(this.snap); this.snap = null; this.practice = false;
      S.missionsDone = true; save(); UI.closeModal(); UI.go('home');
      return toast('Era solo un ripasso: la tua partita è tornata com\'era.', 'info', 'Coach Gigi');
    }
    if (S) { S.missionsDone = true; save(); }
    if (done) toast('Buon lavoro, agente! Se ti serve, il pulsante "?" ti rimette con me.', 'good', 'Coach Gigi');
  },
};

load();
if (S && !S.staffV) { for (const k of Object.keys(S.staff || {})) S.staff[k] = Math.min(STAFF_MAX, (S.staff[k] || 0) * 2); S.staffV = 2; }
Object.assign(UI, PresUI); // l'ufficio del presidente (president.js)
Object.assign(UI, AsUI); // l'All-Star Weekend (allstar.js)
if (S) for (const tid of presTeams()) pres(tid); // chi aveva già una squadra intera trova l'ufficio pronto
if (S) { for (const p of Object.values(S.players)) { if (p.appeal == null) p.appeal = newAppeal(); if (!p.nat) p.nat = inferNat(p); } S.teamRel = S.teamRel || {}; S.brandRel = S.brandRel || {}; recInit(); S.staff.hq = S.staff.hq || 0; S.staff.academy = S.staff.academy || 0; if (!S.chal || S.chal.season !== S.season) newChallenges(); for (const p of Object.values(S.players)) capPot(p); S.goalRewards = S.goalRewards || {}; for (const k of Object.keys(S.goals || {})) if (!S.goalRewards[k]) { const t = giveReward(k); if (t) addNews(`🎁 Ricompensa per un obiettivo già raggiunto (${esc(GOALS.find(x => x[0] === k)[1])}): ${esc(t)}.`, 'gold'); } for (const p of Object.values(S.players)) if (!p.traits) p.traits = genTraits(); S.talks = S.talks || {}; S.staff.informer = S.staff.informer || 0; S.intel = S.intel || []; pruneIntel(); S.recentEv = S.recentEv || []; S.teamRel = S.teamRel || {}; S.brandRel = S.brandRel || {}; S.inbox = (S.inbox || []).filter(e => e.ev && e.data && e.data.mult); }
// salvataggi di prima dell'Europa: arrivano i campionati europei, la lega americana resta aperta
if (S && !S.teams.some(t => t.lg)) { addEuTeams(); euFreeAgents(40); S.nextRound = null; for (const p of Object.values(S.players)) if (p.team == null && !p.school && !p.fz) p.fz = 'L'; save(); }
if (S && S.unl && lgOpen()) S.unl.lega = true;
if (S) { fixTwinNames(); fixNums(false); }
// prima della v115 chi guadagnava poco chiedeva di essere ceduto per i soldi: ora aspetta la scadenza
if (S) for (const p of clients()) if (p.tradeReq && /soldi/.test(p.tradeReq.why || '')) p.tradeReq = null;
// il ragazzo del liceo dell'Ohio trovato dallo scout veniva preso per uno delle giovanili europee
if (S) for (const p of Object.values(S.players)) if (p.school === 'Liceo di Akron (Ohio)') p.school = 'Liceo di Akron, Ohio';
// gli scambi fatti d'estate prima della v77 bloccavano il giocatore fino alla stagione dopo: d'estate si sbloccano
if (S && S.phase === 'fa') for (const p of clients()) if (p.tradeDone === S.season) p.tradeDone = null;
UI.render();
Cloud.init();
Acct.init();
