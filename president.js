'use strict';
/* ================================================================== */
/* L'ufficio del presidente (scelte dell'utente del 22/12/2026)        */
/* Si apre comprando il 100% di una squadra. Lo stato sta in           */
/* S.pres[id della squadra]: cassa del club, tifosi, allenatore,       */
/* progetto, prezzo dei biglietti, proposte del direttore sportivo.    */
/* I conti sono tutti in proporzione al valore del club (presVal),     */
/* così un club europeo e una squadra della lega rendono allo stesso   */
/* modo: gestito normalmente un club guadagna dal 2 al 5% del valore    */
/* l'anno, come i dividendi che sostituisce.                           */
/* ================================================================== */
const PRES_RESERVE = 0.06;   // parte del valore che deve restare nella cassa del club: non si può prelevare
const PRES_FILL = 0.68;      // quanto si riempie il palazzetto in una partita normale
const PRES_COACH = 0.022, PRES_RUN = 0.03, PRES_GAIN = 0.05; // allenatore, spese e guadagno di un anno normale
const presOn = tid => stakeOf(tid) >= 100;
const presBroke = tid => presOn(tid) && !!S.pres && !!S.pres[tid] && S.pres[tid].cash < 0;
const presTeams = () => Object.keys((S && S.stakes) || {}).map(Number).filter(presOn);
const presVal = t => stakeBase(t) * 20;
const presCap = t => isEuT(t) ? Math.round((2800 + t.market * 5200) / 100) * 100 : Math.round((16500 + t.market * 3500) / 100) * 100;
const presRef = t => Math.round(isEuT(t) ? 10 + t.market * 22 : 50 + t.market * 70); // prezzo normale di un biglietto
const presPayRef = t => isEuT(t) ? 2.6 + t.market * 2.4 : 135; // stipendi di una squadra normale, in milioni
const presRnd = v => Math.round(v / 5000) * 5000;

/* Gli allenatori. v: le tre voci [Tattica, Giovani, Gruppo] da 0 a 99, da cui nascono valutazione, stipendio ed effetti (club_staff.js);
   tag: il carattere, uno solo; bias: a chi dà i minuti (più di zero ai ragazzi, meno ai veterani); fans: quanto piace ai tifosi */
const COACHES = [
  { k: 'lavagnetta', n: 'Ettore Lavagnetta', v: [74, 65, 73], bias: 0, fans: 0, tag: ['', 'Niente sorprese'], x: 'Disegna schemi anche sul tovagliolo del ristorante. Il cameriere ormai difende a zona.', look: ['#d9a878', 'short', 'mustache', '#8d8d8d'] },
  { k: 'vivaio', n: 'Pino Vivaio', v: [64, 94, 75], bias: 1, fans: 0, tag: ['g', 'Fa giocare i ragazzi'], x: 'Se hai meno di 23 anni giochi. Se ne hai 34, porti le borracce.', look: ['#e8bd96', 'short', 'none', '#bdbdbd'] },
  { k: 'urlovic', n: 'Dragan Urlovic', v: [94, 65, 51], bias: 0, fans: 0, tag: ['r', 'Urla anche a cena'], x: 'Ha portato tre squadre al titolo e quattro giocatori dallo psicologo.', look: ['#d9a878', 'buzz', 'full', '#cfcfcf'] },
  { k: 'usato', n: 'Sandro Usatosicuro', v: [76, 38, 86], bias: -1, fans: 0, tag: ['', 'Fa giocare i veterani'], x: 'I ragazzi li fa giocare volentieri. Al torneo di briscola.', look: ['#c68642', 'bald', 'goatee', '#9a9a9a'] },
  { k: 'zona', n: 'Gino Zonamista', v: [85, 60, 68], bias: 0, fans: -5, tag: ['r', 'Partite noiose'], x: 'Il suo capolavoro è un 48 a 45. In curva qualcuno ha portato un libro.', look: ['#e8bd96', 'bald', 'mustache', '#7d7d7d'] },
  { k: 'contropiede', n: 'Mike Contropiede', v: [68, 77, 76], bias: 0, fans: 7, tag: ['g', 'Partite spettacolari'], x: 'Per lui la difesa è il tempo che passa tra due attacchi.', look: ['#7a4a2a', 'short', 'goatee', '#5a5a5a'] },
  { k: 'cronometro', n: 'Aleksandar Cronometrov', v: [87, 64, 58], bias: 0, fans: 0, tag: ['', 'Sveglia alle cinque'], x: 'L\'allenamento comincia alle sette. Chi arriva alle sette è in ritardo.', look: ['#e8bd96', 'short', 'full', '#a8a8a8'] },
  { k: 'pacca', n: 'Tonino Pacca', v: [64, 70, 94], bias: 0, fans: 3, tag: ['g', 'Simpatico alla curva'], x: 'Dopo ogni sconfitta offre il gelato. Ultimamente ne mangiano parecchio.', look: ['#d9a878', 'wavy', 'full', '#c9c9c9'] },
  { k: 'bozza', n: 'Luca Primabozza', v: [60, 78, 70], bias: 0.5, fans: 0, tag: ['g', 'Fa giocare i ragazzi'], x: 'Ha 31 anni, un portatile pieno di statistiche e la cravatta di suo padre.', look: ['#e8bd96', 'wavy', 'stubble', '#3b2a1a'] },
  { k: 'gloria', n: 'Rocco Bacheca', v: [71, 63, 72], bias: 0, fans: 6, tag: ['g', 'Idolo della curva'], x: 'Racconta sempre la stessa finale. A ogni racconto segna due punti in più.', look: ['#8d5524', 'buzz', 'goatee', '#8a8a8a'] },
];
const COACH_VICE = { k: 'vice', n: 'Il vice allenatore', v: [58, 60, 64], bias: 0, fans: -2, tag: ['r', 'Solo per ora'], x: 'Fino a ieri portava i coni. Oggi porta la squadra, e i coni.', look: ['#c68642', 'short', 'stubble', '#2a2a2a'] };
const coachDef = k => COACHES.find(c => c.k === k) || COACH_VICE;
const coachV = r => r.coach.v || coachDef(r.coach.k).v; // i corsi cambiano le voci solo finché resta con voi
const coachSal = (t, k, v) => presRnd(presVal(t) * PRES_COACH * Math.exp((staffOvr('coach', v || coachDef(k).v) - 72) / 18));
// settimane passate dall'inizio dell'annata (30 in tutto)
const yearWeek = () => S.phase === 'fa' ? S.week : S.phase === 'reg' ? FA_WEEKS + S.week : S.phase === 'po' ? TURNS_PER_YEAR - 1 : TURNS_PER_YEAR;
const presCoach = tid => tid != null && presOn(tid) && S.pres && S.pres[tid] ? coachDef(S.pres[tid].coach.k) : null;
const presBoost = tid => presCoach(tid) ? coachWin(coachV(S.pres[tid])) + staffLegs(tid) + lifeBoost(tid) : 0;
// a chi dà i minuti l'allenatore: null se come tutti, cioè al più forte
function presCmp(tid) {
  const c = presCoach(tid), push = c && lifePush(tid); if (!c || !c.bias && push == null) return null;
  const up = push == null ? 0 : lifeUp(tid, push);
  const v = p => p.ovr + (p.id === push ? up : 0) + (p.age <= 23 ? 4 * c.bias : p.age >= 31 ? -3 * c.bias : 0);
  return (a, b) => v(b) - v(a) || a.id - b.id;
}
const presGrow = p => { if (p.age > 23 || !presCoach(p.team)) return 0; const g = coachKids(coachV(S.pres[p.team])); return chance(Math.abs(g)) ? Math.sign(g) : 0; };

function pres(tid) {
  S.pres = S.pres || {};
  if (!S.pres[tid]) {
    const t = S.teams[tid];
    S.pres[tid] = { cash: presRnd(presVal(t) * PRES_RESERVE), dep: 0, fans: 55, price: presRef(t), mode: 'ds', dir: null, dirS: null, props: [], att: [], acts: [], titles: [], red: 0, wk: 0,
      payRef: r2((presPayRef(t) + payroll(tid)) / 2), day: pick(PRES_DAYS), since: S.season,
      coach: { k: 'lavagnetta', sal: coachSal(t, 'lavagnetta'), until: S.season + 1, at: S.turn, w: 0, l: 0 } };
    S.pres[tid].dir = t.dir || teamDir(tid);
    presCands(tid); presSeason(tid);
  }
  return S.pres[tid];
}
// i soldi che un anno normale porta oltre ai biglietti (tv, sponsor, magliette): si rifà a ogni stagione
function presSeason(tid) {
  const t = S.teams[tid], r = S.pres[tid], V = presVal(t);
  if (r.season != null && r.season !== S.season) r.payRef = r2(r.payRef + (presPayRef(t) - r.payRef) * 0.5);
  r.season = S.season;
  const home = isEuT(t) ? REG_WEEKS / 2 * (cupOn() && S.cup.teams.includes(tid) ? 2 : 1) : 41;
  r.other = Math.max(V * 0.1, r.payRef * 1e6 + V * (PRES_COACH + PRES_RUN + PRES_GAIN - KIT_BASE / 100) - home * presCap(t) * PRES_FILL * presRef(t));
  lifeSeason(tid);
  if (isEuT(t)) t.budget = r2(Math.max(r.payRef * 1.05, S.phase === 'fa' ? 0 : t.budget || 0));
}
function presCands(tid) {
  const r = S.pres[tid];
  r.cands = shuffle(COACHES.filter(c => c.k !== r.coach.k && !(r.gone || []).includes(c.k))).slice(0, 3).map(c => c.k);
  r.candT = S.turn;
}
const presReserve = t => presRnd(presVal(t) * PRES_RESERVE);
// i tuoi giocatori in prestito altrove: tornano a fine stagione, quindi posto e stipendio restano prenotati
const presLoans = tid => Object.values(S.players).filter(p => p.loan && p.loan.from === tid && !p.retired);
const presPay = tid => r2(payroll(tid) + presLoans(tid).reduce((s, p) => s + p.salary, 0));
const presCount = tid => rosterOf(tid).length + presLoans(tid).length;
/* Nel mercato conta un numero solo, lo spazio salariale libero (richiesta dell'utente del 26/12/2026: cassa e clausole separate
   confondevano). In Europa dipende dal budget del club e cresce con metà dei soldi che avanzano in cassa oltre la riserva;
   quello che si incassa vendendo un giocatore diventa tutto spazio fino a fine stagione (r.ex, in milioni).
   d: per sapere come cambierebbe, { sale: soldi di una vendita, cut: buonuscita da pagare, free: stipendio che si libera }. */
const presEx = r => r.exS === S.season ? r.ex || 0 : 0;
function presSale(tid, fee) { const r = pres(tid); r.ex = presEx(r) + fee / 1e6; r.exS = S.season; r.cash += fee; }
function presRoom(tid, d = {}) {
  const t = S.teams[tid], r = pres(tid), sale = d.sale || 0, cash = r.cash + sale - (d.cut || 0), ex = presEx(r) + sale / 1e6;
  if (cash < 0) return 0;
  if (!isEuT(t)) { const pr = payroll(tid) - (d.free || 0); return CAP - pr >= MIN_SAL ? r2(CAP - pr) : pr < CAP + 25 ? MID_LEVEL : MIN_SAL; }
  return Math.max(0, r2((t.budget || 4) + ex + Math.max(0, cash - ex * 1e6 - presReserve(t)) / 2e6 - presPay(tid) + (d.free || 0)));
}

/* ---------- Tifosi ---------- */
const FAN_WORDS = [[85, 'Ti farebbero una statua'], [65, 'Ti vogliono bene'], [45, 'Aspettano di vedere'], [25, 'Cominciano a mugugnare'], [0, '"Vendi e vattene"']];
const fanWord = v => FAN_WORDS.find(x => v >= x[0])[1];
const fanColor = v => v >= 65 ? '#2e9e57' : v >= 45 ? '#e0962a' : '#d2553f';
const PRES_EXP = { titolo: 0.65, alto: 0.55, giovani: 0.45, ricostruisce: 0.36 }; // quante vittorie si aspettano i tifosi da ogni progetto
// quante vittorie si aspetta la gente: quelle del progetto, ma se la squadra è forte lo vedono tutti e chiamarla "ricostruzione" non basta
function presExp(tid) {
  const t = S.teams[tid], all = isEuT(t) ? euTeams(t.lg) : LT(), me = teamStrength(tid);
  return Math.max(PRES_EXP[teamDir(tid)], 0.3 + 0.27 * all.filter(x => x.id !== tid && teamStrength(x.id) < me).length / Math.max(1, all.length - 1));
}
// cosa pesa oggi sull'umore dei tifosi: [frase, quanto]
function fanWhy(tid) {
  const t = S.teams[tid], r = pres(tid), out = [], g = t.w + t.l, eu = isEuT(t), ros = rosterOf(tid);
  if (g) {
    const d = Math.round((winPct(t) - presExp(tid)) * 65 * Math.min(1, g / (eu ? 6 : 20)));
    if (d) out.push([d > 0 ? 'Risultati migliori del previsto' : 'Si aspettavano più vittorie', d]);
  }
  // conta il prezzo pagato all'ultima in casa: abbassarlo quando si gioca fuori non fa contento nessuno
  const pr = Math.round(-(Math.max(r.price, r.paid || 0) / presRef(t) - 1) * 30);
  if (pr) out.push([pr > 0 ? 'Biglietti alla portata di tutti' : 'Biglietti cari', pr]);
  const st = ros.filter(p => p.ovr >= (eu ? 68 : 84)).length;
  if (st) out.push([st > 1 ? 'Ci sono campioni da applaudire' : 'C\'è un campione da applaudire', Math.min(6, st * 3)]);
  const dc = depthChart(tid, false), kids = ros.filter(p => p.age <= 21 && ['start', 'bench'].includes((dc.get(p.id) || {}).slot)).length;
  if (kids) out.push([kids > 1 ? 'Ragazzi giovani in campo' : 'Un ragazzo giovane in campo', Math.min(4, kids * 2)]);
  const over = ros.reduce((s, p) => s + (p.over && p.over.tid === tid ? p.over.v : 0), 0);
  if (over) out.push(['Stipendi gonfiati ai tuoi clienti', -Math.min(30, over)]);
  const c = coachDef(r.coach.k).fans;
  if (c) out.push([c > 0 ? 'Gli piace l\'allenatore' : 'L\'allenatore non li scalda', c]);
  out.push(...lifeFans(tid));
  const k = staffFans(tid);
  if (k) out.push([k > 0 ? 'Il marketing sa come prenderli' : 'Troppi gadget, poco cuore', k]);
  return out;
}
const fanTarget = tid => clamp(52 + fanWhy(tid).reduce((s, x) => s + x[1], 0), 2, 98);
// una tua scelta che i tifosi giudicano subito
function fanAct(tid, txt, v) {
  const r = pres(tid); if (!v) return;
  r.fans = clamp(r1(r.fans + v), 0, 100);
  r.acts = [{ t: txt, v, turn: S.turn }, ...(r.acts || [])].slice(0, 6);
}

/* ---------- Biglietti e spettatori ---------- */
const PRES_DAYS = [['di domenica', 0.03], ['di sabato', 0.04], ['di venerdì', 0.01], ['di mercoledì', -0.03], ['di martedì', -0.04]];
function presFill(tid, opp, price) {
  const t = S.teams[tid], r = pres(tid), l = (t.last || []).slice(-5);
  const o = opp != null ? clamp((teamStrength(opp) - teamStrength(tid)) * 0.012, -0.06, 0.08) : 0;
  const form = l.length >= 3 ? (l.filter(x => x).length / l.length - 0.5) * 0.1 : 0;
  const d = opp != null && derbyWeek(tid) && !r.dby.done && r.riv.tid === opp ? 0.1 : 0;
  return { v: PRES_FILL + (r.fans - 55) * 0.006 + o + form + d + r.day[1] + staffFill(tid) + workSum(tid, 'fill') - 0.62 * (price / presRef(t) - 1), o, form, d };
}
// la prossima partita in casa: quanta gente ci si aspetta e perché
function presNext(tid, price) {
  const t = S.teams[tid], r = pres(tid), g = S.phase === 'reg' && S.nextRound && S.nextRound[tid], opp = g && g.home ? g.opp : null;
  const cap = presSeats(tid), f = presFill(tid, opp, price); // la gente dipende dalla città, i posti solo da quanti ce ne sono
  const at = k => Math.round(clamp((f.v + k) * presCap(t), cap * 0.08, cap) / 50) * 50;
  const lo = at(-0.05), hi = at(0.05), q = price / presRef(t), tags = [];
  if (f.d) tags.push(['r', 'Derby']);
  if (r.fans >= 65) tags.push(['g', 'Tifosi contenti']); else if (r.fans < 45) tags.push(['r', 'Tifosi arrabbiati']);
  if (f.o >= 0.03) tags.push(['g', 'Avversario di nome']); else if (f.o <= -0.03) tags.push(['r', 'Avversario debole']);
  if (f.form >= 0.03) tags.push(['g', 'Squadra che vince']); else if (f.form <= -0.03) tags.push(['r', 'Squadra che perde']);
  tags.push(q > 1.25 ? ['r', 'Prezzo alto'] : q < 0.8 ? ['g', 'Prezzo popolare'] : ['', 'Prezzo normale']);
  tags.push([r.day[1] > 0 ? 'g' : 'r', `Si gioca ${r.day[0]}`]);
  return { g, opp, cap, lo, hi, tags };
}
// chiamata a ogni settimana di partite (simWeekGames): spettatori, incasso e bilancio dell'allenatore
function presGames(games) {
  for (const tid of presTeams()) {
    const r = pres(tid), t = S.teams[tid]; r.gate = 0;
    for (const g of games[tid] || []) {
      if (g.win) r.coach.w++; else r.coach.l++;
      const dby = derbyWeek(tid) && !r.dby.done && r.riv.tid === g.opp && !g.cup, cap = presSeats(tid);
      if (!g.home) { if (dby) derbyPlayed(tid, g); continue; }
      r.paid = r.price;
      const n = Math.round(clamp((presFill(tid, g.opp, r.price).v + gauss() * 0.035) * presCap(t), cap * 0.08, cap)), rev = Math.round(n * r.price * lifeGate(tid));
      r.gate += rev;
      r.att = [...(r.att || []), { opp: g.opp, n, rev, win: g.win, us: g.us, them: g.them }].slice(-8);
      if (n >= cap * 0.99) r.full = (r.full || 0) + 1;
      if (dby) derbyPlayed(tid, g);
    }
  }
}

/* ---------- Ogni settimana ---------- */
function presWeek() {
  for (const tid of presTeams()) {
    const r = pres(tid), t = S.teams[tid];
    if (r.season !== S.season || (S.phase === 'reg' && S.week === 1)) presSeason(tid);
    r.wk++;
    // tv e sponsor seguono la gente, e pagano meno chi risparmia sugli stipendi: svuotare la rosa non conviene
    const cheap = Math.max(0, r.payRef * 0.95 - presPay(tid)) * 1.2e6;
    const inc = Math.max(0, r.other * (1 + (r.fans - 55) / 400 + staffGain(tid)) - cheap) / TURNS_PER_YEAR + (r.gate || 0) + lifeInc(tid);
    const out = (payroll(tid) * 1e6 + r.coach.sal + staffPay(tid) + presVal(t) * PRES_RUN) / TURNS_PER_YEAR;
    r.last = { inc: Math.round(inc), out: Math.round(out), gate: r.gate || 0 };
    r.cash = Math.round(r.cash + inc - out); r.gate = 0;
    r.fans = clamp(r1(r.fans + (fanTarget(tid) - r.fans) * 0.1), 0, 100);
    r.acts = (r.acts || []).filter(a => S.turn - a.turn < 6);
    r.day = pick(PRES_DAYS);
    const mood = coachMood(coachV(r)), rest = Math.abs(mood) % 1;
    if (mood) for (const p of clients()) if (p.team === tid) p.morale = clamp(Math.round(p.morale) + Math.sign(mood) * (Math.floor(Math.abs(mood)) + (chance(rest) ? 1 : 0)), 0, 100);
    if (r.fans < 20 && S.phase === 'reg') { changeRep(-0.2); if (chance(0.25)) addNews(`📢 Striscione in curva dei ${esc(teamName(t))}: "Presidente, vendi e vattene".`, 'bad'); }
    // il contratto dell'allenatore scade con la stagione: se non decidi, resta un altro anno
    if (S.phase === 'fa' && r.coach.k !== 'vice' && r.coach.until < S.season) { r.coach.until = S.season; addNews(`📋 ${esc(coachDef(r.coach.k).n)} resta sulla panchina dei ${esc(teamName(t))} per un altro anno.`); }
    if (S.turn - r.candT >= 8) presCands(tid);
    presRed(tid);
    staffWeek(tid);
    propsWeek(tid);
    presMarketWeek(tid);
    if (r.mode === 'ds') presPropose(tid);
    lifeWeek(tid);
  }
  lifeAfter();
}
// conti in rosso: dopo un mese la squadra deve cedere il giocatore che costa di più
function presRed(tid) {
  const r = pres(tid), t = S.teams[tid];
  if (r.cash >= 0) { r.red = 0; return; }
  r.red++;
  if (r.red === 1) addNews(`🏦 La cassa dei ${esc(teamName(t))} è in rosso. Mettici soldi tuoi o taglia le spese: tra un mese la squadra dovrà cedere qualcuno.`, 'bad');
  if (r.red < 5) return;
  const p = rosterOf(tid).sort((a, b) => b.salary - a.salary)[0]; if (!p) return; // anche se è un tuo cliente: i debiti non guardano in faccia nessuno
  r.cash += Math.round(Math.min(p.salary, marketValue(p, tid)) * 5e5); r.red = 1; r.forced = (r.forced || 0) + 1; toFA(p); p.presOut = S.season;
  if (isClient(p)) p.morale = clamp(p.morale - 25, 0, 100);
  fillRosters(tid); fanAct(tid, `Ceduto ${p.name} per far quadrare i conti`, -8);
  addNews(`🏦 Per pagare i debiti i ${esc(teamName(t))} hanno dovuto cedere <b>${esc(p.name)}</b>. I tifosi l'hanno saputo dal giornale.`, 'bad');
}
// fine stagione: i titoli vinti portano soldi e fanno innamorare la città (chiamata dopo teamValues)
function presSeasonEnd() {
  for (const tid of presTeams()) {
    const r = pres(tid), t = S.teams[tid];
    if (!t.champ) continue;
    const eh = (S.euHist || []).slice(-1)[0], what = !isEuT(t) ? ['Campioni della lega'] : [eh && eh[t.lg] === tid ? lgName(t.lg) : null, eh && eh.cup === tid ? EU_CUP : null].filter(Boolean);
    const m = presRnd(presVal(t) * 0.02 * what.length); r.cash += m;
    for (const w of what) r.titles = [...(r.titles || []), { season: seasonLabel(), w }];
    fanAct(tid, 'Hai vinto un titolo!', 15);
    addNews(`🏆 I tuoi ${esc(teamName(t))} hanno vinto: ${what.join(' e ')}! Nella cassa del club entrano ${fmt$(m)} di premi.`, 'gold');
  }
}
// i dividendi valgono solo per le settimane in cui la squadra non l'hai gestita tu: da presidente i guadagni stanno nella cassa del club
const presDivShare = tid => { const r = (S.pres || {})[tid]; if (!r) return 1; const k = clamp(1 - (r.wk + 1) / TURNS_PER_YEAR, 0, 1); return r.wk ? (k < 0.05 ? 0 : k) : 1; };

/* ---------- Allenatore ---------- */
const coachSev = r => r.coach.k === 'vice' ? 0 : presRnd(r.coach.sal * Math.max(0, r.coach.until - S.season + 1 - yearWeek() / TURNS_PER_YEAR));
function presFire(tid, quiet) {
  const r = pres(tid), t = S.teams[tid], sev = coachSev(r), c = coachDef(r.coach.k);
  if (r.coach.k === 'vice') return { msg: 'Il vice non si esonera: si sostituisce.', type: 'warn' };
  if (r.cash < sev) return { msg: `La buonuscita costa ${fmt$(sev)} e nella cassa del club non ci sono.`, type: 'bad' };
  r.cash -= sev;
  const bad = t.w + t.l > 5 && winPct(t) < presExp(tid) - 0.05;
  fanAct(tid, bad ? `Via ${c.n}: era ora` : `Via ${c.n}: non l'hanno capita`, (bad ? 4 : -5) - (c.fans >= 5 ? 4 : 0));
  r.gone = [c.k, ...(r.gone || [])].slice(0, 3);
  r.coach = { k: 'vice', sal: coachSal(t, 'vice'), until: S.season, at: S.turn, w: 0, l: 0 };
  if (!quiet) presCands(tid);
  addNews(`📋 I ${esc(teamName(t))} esonerano ${esc(c.n)}${sev ? `: buonuscita di ${fmt$(sev)}` : ''}.`, 'warn');
  return { msg: `${c.n} ha svuotato l'armadietto.${sev ? ` Buonuscita: ${fmt$(sev)}.` : ''} In panchina va il vice.`, type: 'info', done: true };
}
function presHire(tid, k) {
  const r = pres(tid), t = S.teams[tid], c = coachDef(k);
  if (!r.cands.includes(k)) return { msg: 'Ha trovato un\'altra panchina.', type: 'warn' };
  if (r.cash < coachSev(r)) return { msg: `Prima c'è da pagare la buonuscita di ${fmt$(coachSev(r))}, e in cassa non ci sono.`, type: 'bad' };
  if (r.coach.k !== 'vice') presFire(tid, true);
  r.coach = { k, sal: coachSal(t, k), until: S.season + 1, at: S.turn, w: 0, l: 0 };
  presCands(tid);
  addNews(`📋 <b>${esc(c.n)}</b> è il nuovo allenatore dei ${esc(teamName(t))}.`, 'gold');
  return { msg: `${c.n} firma per due anni.`, type: 'good', done: true };
}
function presRenewCoach(tid) {
  const r = pres(tid);
  if (r.coach.until > S.season) return { msg: 'Ha già il contratto anche per il prossimo anno.', type: 'info' };
  r.coach.until = S.season + 2;
  return { msg: `${coachDef(r.coach.k).n} rinnova per altri due anni.`, type: 'good' };
}

/* ---------- Progetto ---------- */
function presDirSet(tid, d) {
  const r = pres(tid);
  if (d === teamDir(tid)) return { msg: 'È già il progetto della squadra.', type: 'info' };
  if (r.dirS === S.season) return { msg: 'Il progetto si cambia una volta a stagione: la gente deve capirci qualcosa.', type: 'warn' };
  r.dir = d; r.dirS = S.season; r.props = r.props.filter(x => x.k === 'renew');
  fanAct(tid, d === 'titolo' ? 'Hai promesso il titolo' : d === 'ricostruisce' ? 'Hai detto che si ricostruisce' : 'Progetto nuovo', d === 'titolo' ? 4 : d === 'ricostruisce' ? -5 : 1);
  return { msg: { titolo: 'Si punta al titolo. I tifosi esultano, ma ora se lo aspettano.', alto: 'Obiettivo: stare in alto.', giovani: 'Largo ai ragazzi.', ricostruisce: 'Si ricomincia da capo. Ci vorrà pazienza, anche in curva.' }[d], type: 'good' };
}

/* ---------- Mercato della squadra ---------- */
const presMax = tid => isEuT(S.teams[tid]) ? EU_ROSTER : 15;
const presFee = p => p.team == null ? 0 : Math.round(p.salary * p.years * 350) * 1000; // la clausola: quanto vale il suo contratto per un altro club
// chi ha già un contratto in Europa per venire deve liberarsi dal suo club: lo mette in conto nello stipendio che chiede
const presExit = (p, tid) => p.team == null || p.team === tid || !isEuT(S.teams[p.team]) ? 0 : presFee(p) * 0.7 / 1e6 / presYears(p);
// quanto chiede un giocatore per venire da te: il suo valore, più o meno secondo la squadra e quello che cerca
function presAsk(p, tid) {
  const t = S.teams[tid], r = pres(tid), pr = prefOf(p), g = t.w + t.l;
  let k = 1.06;
  if (pr === 'vincere' && g > 5) k -= (winPct(t) - 0.5) * 0.3;
  if (pr === 'citta') k -= (t.market - 0.5) * 0.15;
  if (pr === 'soldi') k += 0.06;
  if (r.fans >= 70) k -= 0.04; else if (r.fans < 35) k += 0.06;
  if (p.team != null && p.team !== tid) k += 0.08;
  if (p.team === tid && coachV(r)[2] >= 83) k -= 0.04;
  return clamp(rs(marketValue(p, tid) * k + presExit(p, tid), tid), salMin(tid), salMax(tid));
}
const presYears = p => p.age >= 33 ? 1 : p.age >= 30 ? 2 : p.age <= 23 ? 3 : 2;
/* ---------- La trattativa (richiesta dell'utente del 26/12/2026: non un sì o un no alla prima offerta) ----------
   Il giocatore parte alto. A ogni offerta può dire sì, chiedere un po' meno, oppure, finita la pazienza, alzarsi dal tavolo.
   La sua richiesta è una parola data: se la accetti firma sempre. Le percentuali sono vere e tengono conto dei no già detti:
   ripetere la stessa cifra non serve a niente. */
const TALK_PAT = 3, TALK_CHEAP = 0.75, TALK_WEEKS = 3;
const presFit = (p, tid) => !isClient(p) || prefOf(p) === 'soldi' ? 0 : teamFit(p, tid, presAsk(p, tid))[0];
// il prezzo giusto per lui: con un tuo cliente contano anche la squadra e il vostro rapporto
const presBase = (p, tid) => clamp(rs(presAsk(p, tid) * (isClient(p) ? 1 - (presFit(p, tid) * 1.2 + (p.morale - 60) / 60) / 14 : 1), tid), salMin(tid), salMax(tid));
const presStep = tid => isEuT(S.teams[tid]) ? 0.05 : 0.1;
// come si apre: chiede più di quello che si aspetta. Se la squadra proprio non gli piace non fa cifre
function presOpen(tid, p) {
  const b = presBase(p, tid), cold = presFit(p, tid) <= -0.7, pat = cold ? TALK_PAT - 1 : TALK_PAT;
  const k = 1.08 + (p.id % 5) * 0.02 + (prefOf(p) === 'soldi' ? 0.04 : 0);
  return { from: p.team ?? null, s: S.season, at: S.turn, ask: cold ? null : b <= salMin(tid) ? b : clamp(Math.max(rs(b * k, tid), r2(b + presStep(tid))), salMin(tid), salMax(tid)), yrs: presYears(p), pat, pmax: pat, lo: 0, last: null, say: '' };
}
// la trattativa aperta con lui, o come comincerebbe. Dopo qualche settimana di silenzio rifà i conti
function presTalk(tid, p) {
  const t = (pres(tid).talks || {})[p.id];
  if (!t || t.from !== (p.team ?? null) || t.s !== S.season) return presOpen(tid, p);
  if (t.ask != null && S.turn - t.at >= TALK_WEEKS) { t.ask = clamp(Math.max(rs(presBase(p, tid) * t.k, tid), r2(t.last + presStep(tid))), salMin(tid), salMax(tid)); t.at = S.turn; }
  return t;
}
// la sua richiesta per quegli anni: se la durata non gli va, vuole qualcosa in più
const presAskAt = (t, tid, yrs) => t.ask == null ? null : clamp(rs(t.ask * (1 + Math.abs(yrs - t.yrs) * 0.05), tid), salMin(tid), salMax(tid));
// quanto gli piace una cifra, da 0 a 1, senza contare quello che vi siete già detti
function presLike(p, tid, sal, yrs) {
  const b = presBase(p, tid), x = (sal / b - 1) * 14 + (b * 0.12 < presStep(tid) ? 1 : 0.4) - Math.abs(yrs - presYears(p)) * 0.5;
  return clamp(1 / (1 + Math.exp(-x)), 0.01, presFit(p, tid) <= -0.7 ? 0.75 : 0.97);
}
// quanto è probabile che dica sì subito: è la percentuale vera
function presOdds(p, tid, sal, yrs) {
  const t = presTalk(tid, p), a = presAskAt(t, tid, yrs);
  if (a != null && sal >= a - 0.001) return 1;
  return Math.max(0, (presLike(p, tid, sal, yrs) - t.lo) / (1 - t.lo));
}
// il giocatore dice no: abbassa la richiesta, resta fermo, o se ne va. Torna null se la trattativa è saltata
function presCounter(tid, p, sal, yrs) {
  const r = pres(tid), t = presTalk(tid, p), b = presBase(p, tid), cheap = sal < b * TALK_CHEAP, st = presStep(tid), was = t.ask;
  t.lo = Math.max(t.lo, presLike(p, tid, sal, yrs)); t.pat -= cheap ? 2 : 1; t.at = S.turn; if (cheap) t.cheap = 1;
  if (t.pat <= 0) { delete (r.talks || {})[p.id]; return null; }
  if (t.ask != null && !cheap && (t.last == null || sal > t.last)) {
    const down = Math.min(rs(t.ask - (t.ask - sal) * rand(0.3, 0.5), tid), r2(t.ask - st));
    t.ask = Math.min(was, Math.max(b, r2(sal + st), down));
  }
  t.last = Math.max(t.last || 0, sal); t.lastY = yrs; t.k = t.ask == null ? 1 : t.ask / b;
  const a = t.ask != null && fmtM(t.ask), move = t.ask < was;
  t.say = t.ask == null ? pick(['Non è una questione di soldi. Cioè, un po\' sì, ma soprattutto non è la squadra che sognavo.', 'Ci devo pensare. Mia madre voleva vedermi in un altro palazzetto.'])
    : cheap ? pick([`Con questa cifra non ci pago nemmeno le scarpe. Ne chiedo sempre ${a}.`, `Era lo stipendio o il rimborso benzina? Io resto a ${a}.`])
    : t.pat === 1 ? move ? `Scendo a ${a}, ma più giù non vado. Un altro no e vado a cena.` : `${a[0].toUpperCase() + a.slice(1)}, non un soldo di meno. Un altro no e vado a cena.`
    : move ? pick([`Ti vengo incontro: ${a} e firmo.`, `Facciamo ${a} e non se ne parla più.`, `Ho sentito casa: a ${a} si può fare.`]) : `Io resto a ${a}. Tocca a te muoverti.`;
  (r.talks = r.talks || {})[p.id] = t;
  return t;
}
// chi si può prendere: svincolati e, in Europa, anche giocatori di altri club
function presTargets(tid) {
  const eu = isEuT(S.teams[tid]);
  if (!tMktOpen(tid)) return [];
  const top = rosterOf(tid).map(p => p.ovr).sort((a, b) => b - a)[2] || 60, room = Math.max(presRoom(tid), salMin(tid));
  return Object.values(S.players).filter(p => {
    if (p.school || p.retired || isClient(p) || p.team === tid || p.injury > 8 || p.loan) return false;
    if (!eu) return p.team == null && p.ovr >= LG_FLOOR - 2 && !p.euLoyal;
    if (p.team == null) return p.ovr >= EU_FLOOR && (p.ovr < EU_CEIL + 2 || p.euLoyal);
    return isEuT(S.teams[p.team]) && !presOn(p.team) && !p.euLoyal && p.ovr <= top + 2 && p.ovr < EU_CEIL + 4;
  }).map(p => ({ p, ask: presAsk(p, tid), f: p.ovr >= 54 ? dirFit(p, tid)[0] : -1 })).filter(x => x.ask <= room + 0.001)
    .sort((a, b) => (b.p.ovr + b.f * 9 - (b.p.team != null ? 2 : 0)) - (a.p.ovr + a.f * 9 - (a.p.team != null ? 2 : 0)));
}
const presExpiring = tid => rosterOf(tid).filter(p => p.years === 1).sort(rotCmp);
const presRenewOpen = () => S.phase === 'reg' || S.phase === 'po';
// perché non si può prendere nessuno adesso (vuoto se si può)
function presWhyNot(tid) {
  if (pres(tid).cash < 0) return 'La cassa del club è in rosso: prima si pagano i debiti.';
  if (!tMktOpen(tid)) return isEuT(S.teams[tid]) ? `Il mercato europeo ha chiuso dopo la ${EU_REG_WEEKS}ª settimana: riapre in estate.` : `Il mercato ha chiuso dopo la ${SV_REG_WEEKS}ª settimana: riapre in estate.`;
  if (presCount(tid) >= presMax(tid)) return presLoans(tid).length ? 'La rosa è piena, contando chi torna dal prestito: prima lascia andare qualcuno.' : 'La rosa è piena: prima lascia andare qualcuno.';
  return '';
}
// perché il club non può permettersi questa firma (vuoto se può): si controlla prima di chiedere al giocatore, mai dopo il suo sì
function presCantPay(tid, p, sal) {
  if (p.team === tid) return isEuT(S.teams[tid]) && sal - p.salary > presRoom(tid) + 0.001 ? 'Non c\'è abbastanza spazio salariale per l\'aumento.' : '';
  return sal > Math.max(presRoom(tid), salMin(tid)) + 0.001 ? 'Non c\'è abbastanza spazio salariale.' : '';
}
function presSign(tid, p, sal, yrs) {
  const r = pres(tid), renew = p.team === tid, from = p.team;
  const no = (!renew && presWhyNot(tid)) || presCantPay(tid, p, sal); if (no) return { msg: no, type: 'warn' };
  const cli = isClient(p); // per i clienti la notizia della firma la dà già signContract
  signContract(p, tid, sal, yrs);
  if (!renew) {
    p.presIn = S.season;
    const nice = p.ovr >= (isEuT(S.teams[tid]) ? 67 : 80);
    if (nice) fanAct(tid, `È arrivato ${p.name}`, 4);
    if (!cli) addNews(`✍️ I tuoi ${esc(teamName(S.teams[tid]))} prendono <b>${esc(p.name)}</b>${from != null ? ` dai ${esc(teamName(S.teams[from]))}` : ''}: ${fmtM(p.salary)} × ${yrs} ann${yrs > 1 ? 'i' : 'o'}.`, 'good');
  } else if (!cli) addNews(`✍️ <b>${esc(p.name)}</b> rinnova con i tuoi ${esc(teamName(S.teams[tid]))}: ${fmtM(p.salary)} per altri ${yrs === 1 ? '12 mesi' : yrs + ' anni'}.`, 'good');
  r.props = r.props.filter(x => x.pid !== p.id); if (r.talks) delete r.talks[p.id];
  return { msg: renew ? `${p.name} resta con voi.` : `${p.name} è dei vostri!`, type: 'good', done: true };
}
// proposta fatta da te: può dire no, e allora ci riprovi tra due settimane
const presCanTry = p => p.presT == null || S.turn - p.presT >= 2;
function presOffer(tid, pid, sal, yrs) {
  const p = P(pid);
  if (!presCanTry(p)) return { msg: `${p.name} ci sta ancora pensando: riprova la prossima settimana.`, type: 'warn' };
  const no = (p.team !== tid && presWhyNot(tid)) || presCantPay(tid, p, sal); if (no) return { msg: no, type: 'warn' };
  const v = presOdds(p, tid, sal, yrs); if (v <= 0) return { msg: TALK_SAME, type: 'warn' };
  if (chance(v)) return presSign(tid, p, sal, yrs);
  const t = presCounter(tid, p, sal, yrs);
  if (t) return { msg: t.ask == null ? `${p.name} non è convinto.` : `${p.name} risponde: ${fmtM(t.ask)}.`, type: 'info', done: true, talk: true };
  p.presT = S.turn;
  return { msg: pick([`${p.name} si è alzato dal tavolo. Ha lasciato lì anche il caffè.`, `Trattativa saltata: ${p.name} ha smesso di rispondere al telefono.`, `${p.name} saluta e se ne va. Riprova tra un paio di settimane.`]), type: 'bad', done: true };
}
const TALK_SAME = 'Una cifra così l\'ha già rifiutata: sali, oppure accetta la sua.';
/* ---------- I tuoi clienti nella tua squadra (scelte dell'utente del 23/12/2026) ----------
   Da presidente offri tu stipendio e anni a un tuo cliente. Lui può dire no, se è poco o se la squadra non gli piace.
   Se lo strapaghi la commissione è piena, ma paga la cassa del club e i tifosi se ne accorgono. */
// in America chi è sotto contratto con un'altra squadra arriva solo con uno scambio
const presCliSwap = (p, tid) => p.team != null && p.team !== tid && !isEuT(S.teams[p.team]) && !isEuT(S.teams[tid]);
const PRES_TRUST = 20;
// due no, o uno solo a un'offerta offensiva, e per quell'anno il discorso è chiuso: a forza di provare al ribasso firmavano tutti
const presNoMore = p => p.presNoS === S.season && p.presNoN >= 2 ? 'Ti ha già detto no: per quest\'anno il discorso è chiuso.' : '';
// perché non gli si può fare un'offerta adesso (vuoto se si può)
function presCliWhy(p, tid) {
  const eu = isEuT(S.teams[tid]), r = pres(tid);
  if (p.team === tid) return p.years > 1 ? `Ha ancora ${p.years} anni di contratto.` : !presRenewOpen() ? 'Il rinnovo si tratta durante la stagione.' : p.morale < PRES_TRUST ? 'Il vostro rapporto è ai minimi: con te non rinnova.' : presNoMore(p);
  if (p.loan) return `È in prestito ai ${teamName(teamOf(p))}: a fine stagione torna al suo club.`;
  if (p.presOut === S.season) return 'Quest\'anno l\'hai mandato via: fino alla prossima estate non torna.';
  if (eu && !euReach(p)) return 'Un campione così in Europa ci viene solo se lo desidera lui.';
  if (eu && p.team != null && !isEuT(S.teams[p.team])) return 'È sotto contratto in America: può arrivare quando il contratto scade, o se rescinde dalla sua scheda.';
  if (!eu && p.euOnly === S.season) return 'Ha appena rescisso per tornare in Europa.';
  if (!eu && p.ovr < LG_FLOOR - 2 && !(p.age <= 22 && p.ovr >= ROOKIE_FLOOR)) return 'Per la lega americana non è ancora pronto.';
  if (presCliSwap(p, tid)) return tradeWhyNot(p);
  if (presNoMore(p)) return presNoMore(p);
  const no = presWhyNot(tid); if (no) return no;
  if (p.morale < PRES_TRUST) return 'Il vostro rapporto è ai minimi: da te, adesso, non firmerebbe nemmeno un autografo.';
  return '';
}
// quanto si arrabbiano i tifosi se lo paghi molto più di quello che vale
function presOver(p, tid, sal) {
  const q = sal / (marketValue(p, tid) + presExit(p, tid));
  return q <= 1.2 ? 0 : clamp(Math.round((q - 1) * 10 * clamp(sal / (presPayRef(S.teams[tid]) / 11), 0.5, 1.3)), 1, 20);
}
function presCliOffer(tid, pid, sal, yrs) {
  const p = P(pid), no = presCliWhy(p, tid) || (presCliSwap(p, tid) ? '' : presCantPay(tid, p, sal));
  if (!isClient(p) || presCliSwap(p, tid)) return { msg: 'Per lui serve un\'altra strada.', type: 'warn' };
  if (no) return { msg: no, type: 'warn' };
  if (!presCanTry(p)) return { msg: `${p.name} ci sta ancora pensando: riprova tra una settimana o due.`, type: 'warn' };
  const odds = presOdds(p, tid, sal, yrs); if (odds <= 0) return { msg: TALK_SAME, type: 'warn' };
  if (chance(odds)) {
    const v = presOver(p, tid, sal), res = presSign(tid, p, sal, yrs);
    if (!res.done) return res;
    p.over = v ? { tid, v } : null;
    if (v) fanAct(tid, `Hai strapagato ${p.name}`, -v);
    return res;
  }
  // un rilancio fa parte del gioco; un'offerta offensiva o una trattativa saltata no
  const cheap = sal < presBase(p, tid) * TALK_CHEAP, bad = cheap || presTalk(tid, p).cheap, t = presCounter(tid, p, sal, yrs);
  p.morale = clamp(p.morale - (cheap ? 4 : 0) - (t ? 0 : 4), 0, 100);
  if (t) return { msg: cheap ? `${p.name} ci è rimasto male: il rapporto cala.` : t.ask == null ? `${p.name} non è convinto.` : `${p.name} risponde: ${fmtM(t.ask)}.`, type: cheap ? 'bad' : 'info', done: true, talk: true };
  p.presT = S.turn; p.presNoN = (p.presNoS === S.season ? p.presNoN : 0) + (bad ? 2 : 1); p.presNoS = S.season;
  return { msg: bad ? `${p.name} si è alzato dal tavolo. Per quest'anno il discorso è chiuso, e il rapporto cala.` : `Trattativa saltata: ${p.name} ci è rimasto male e il rapporto cala.`, type: 'bad', done: true };
}
/* Mandarlo via: si offende sempre, ma se la squadra nuova gli piace il danno è piccolo. */
const SEND_HIT = [[0.6, 6], [0.2, 12], [-0.3, 21], [-9, 38]], SEND_FREE = 42;
// chi era già scontento da voi se la prende meno
const presSendHit = (p, f) => { const h = p.team != null && happiness(p), k = h && h.tot < -0.35 ? 0.6 : 1; return Math.round((f == null ? SEND_FREE : SEND_HIT.find(x => f >= x[0])[1]) * k); };
const presLeave = m => m >= 40 ? 0 : clamp(0.15 + (40 - m) / 60, 0, 0.85); // con un rapporto così può cambiare agenzia
// cosa ne pensa lui di una squadra nuova, e quanto rapporto ti costa mandarcelo
function presSendInfo(p, t) {
  const [f, why] = teamFit(p, t.id, p.salary), j = JUDGE.find(x => f >= x[0]), after = clamp(p.morale - presSendHit(p, f), 0, 100);
  return { t, f, why, word: j[1], cls: j[2], after, leave: presLeave(after) };
}
// lega americana: le squadre che hanno spazio per il contratto che ha e quanto pagano al club. In Europa si passa dal mercato (presBids)
function presSendTeams(p, tid) {
  const pool = !isEuT(S.teams[tid]) && tradeOpen() && p.presIn !== S.season ? LT().filter(t => t.id !== tid && !presOn(t.id) && rosterOf(t.id).length < 15 && capFree(t.id) >= p.salary) : [];
  const all = pool.map(t => ({ t, mv: marketValue(p, t.id), d: dirFit(p, t.id)[0] })).filter(x => p.salary <= x.mv * 1.25 && x.d > -0.35)
    .map(({ t, mv, d }) => ({ ...presSendInfo(p, t), fee: Math.round(Math.min(5e6, Math.min(p.salary, mv) * p.years * 1.2e5 * (1 + d * 0.3)) / 1000) * 1000 }));
  const a = [...all].sort((x, y) => y.f - x.f || y.fee - x.fee).slice(0, 3), b = all.filter(x => !a.includes(x)).sort((x, y) => y.fee - x.fee).slice(0, 3);
  return [...a, ...b].sort((x, y) => y.f - x.f || y.fee - x.fee);
}
function presSend(tid, pid, to, bid) { // bid: l'offerta di un club europeo che hai accettato
  const r = pres(tid), p = P(pid), t = S.teams[tid], ros = rosterOf(tid).sort(rotCmp), rank = ros.findIndex(x => x.id === pid);
  if (rank < 0 || !isClient(p)) return { msg: 'Non è più nella tua squadra.', type: 'warn' };
  if (ros.length <= presMin(tid)) return { msg: 'Siete già in pochi: prima prendi qualcuno.', type: 'warn' };
  if (to != null) {
    const o = bid ? { ...presSendInfo(p, S.teams[to]), fee: bid.fee } : presSendTeams(p, tid).find(x => x.t.id === to); if (!o) return { msg: 'Ci hanno ripensato.', type: 'warn' };
    p.morale = o.after; presSale(tid, o.fee); p.presIn = null; presMove(p, to); xferBonus(p, tid, to);
    addNews(`🔁 Da presidente mandi <b>${esc(p.name)}</b> ai ${esc(teamName(o.t))}. ${o.f >= 0.2 ? 'Lui ci è rimasto male, ma la squadra gli piace.' : 'Lui non te lo perdona.'}`, o.f >= 0.2 ? 'info' : 'bad');
  } else {
    const c = Math.max(0, presCutCost(p));
    if (r.cash < c) return { msg: 'Il club non può permettersi la sua buonuscita.', type: 'bad' };
    r.cash -= c; p.morale = clamp(p.morale - presSendHit(p, null), 0, 100); toFA(p);
    addNews(`✂️ Da presidente lasci libero <b>${esc(p.name)}</b>. Adesso, da procuratore, devi trovargli una squadra.`, 'bad');
  }
  p.presOut = S.season; p.over = null; p.mkt = null; S.offers = S.offers.filter(o => o.pid !== pid);
  fanAct(tid, `Se n'è andato ${p.name}`, rank < 2 ? -9 : rank < 5 ? -4 : 0);
  if (chance(presLeave(p.morale))) { lose(p); return { msg: `${p.name} ha cambiato squadra e agenzia, tutto in un pomeriggio.`, type: 'bad', done: true, lost: true }; }
  return { msg: `${p.name} ha svuotato l'armadietto senza salutarti.`, type: 'info', done: true };
}
// chi si è fermato questa settimana
const hurtNew = tid => { const h = pres(tid).hurt; return h && h.turn === S.turn ? h.ids.map(P).filter(p => p && p.team === tid && p.injury) : []; };
// cosa aspetta il presidente: la prima cosa da fare in una squadra
function presTodo(tid) {
  const r = pres(tid), n = r.props.length, nm = esc(S.teams[tid].name);
  if (r.cash < 0) return { v: 'fans', n: 1, t: `La cassa dei ${nm} è in rosso`, s: 'Mettici soldi tuoi o taglia le spese' };
  const nb = (r.bids || []).length, cl = (r.bids || []).find(b => b.k === 'clause');
  if (cl) return { v: 'mkt', n: n + nb, t: `Vogliono portarti via ${esc(P(cl.pid).name)}`, s: 'Decidi subito se trattenerlo' };
  const lf = lifeTodo(tid); if (lf) return { ...lf, n: lf.n + n + nb };
  if (r.coach.k === 'vice') return { v: 'coach', n: 1 + n + nb, t: `Ai ${nm} serve un allenatore`, s: 'Per ora in panchina c\'è il vice' };
  if (nb) return { v: 'mkt', n: n + nb, t: nb > 1 ? `Hai ${nb} offerte per i tuoi giocatori` : `Hai un'offerta per ${esc(P(r.bids[0].pid).name)}`, s: 'Rispondi dal Mercato della squadra' };
  if (n) return { v: 'mkt', n, t: `${clubStaff(tid, 'ds') ? esc(clubStaff(tid, 'ds').n) : 'Il mercato della squadra'} ti cerca`, s: n > 1 ? `Ci sono ${n} proposte per la squadra` : 'C\'è una proposta per la squadra' };
  const h = hurtNew(tid);
  if (h.length) return { v: 'ros', n: h.length, t: h.length > 1 ? `Nei ${nm} si sono fatti male in ${h.length}` : `${esc(h[0].name)} si è fatto male`, s: h.length > 1 ? 'Guarda l\'infermeria della squadra' : hurtTxt(h[0]) };
  if (r.logN && presLogNow(tid).length) return { v: 'mkt', n: 1, t: 'Com\'è finita sul mercato', s: esc(r.log[0].t) };
  return kitTodo(tid);
}
/* ---------- Il mercato europeo, come nella realtà (richiesta dell'utente del 24/12/2026) ----------
   In Europa non ci sono scambi né tetto salariale. Un giocatore sotto contratto si muove in tre modi: un altro club paga
   per averlo, va in prestito, o risolve il contratto. Il presidente non vede le cifre pagate tra club, solo lo spazio salariale.
   Chi vende non sceglie dove: mette il giocatore sul mercato e aspetta le offerte. Le offerte arrivano solo da club
   dove lui ha già detto di voler andare, con i soldi già da parte: un sì è un sì. */
// i soldi che un club ha già promesso nelle offerte per i giocatori del presidente
const presHeld = to => !S.pres ? 0 : Object.values(S.pres).reduce((s, r) => s + (r.bids || []).filter(b => b.to === to && P(b.pid)).reduce((a, b) => a + P(b.pid).salary, 0), 0);
// quanto offre un club: parte della clausola, di più se gli serve e se il giocatore guadagna meno di quello che vale
const presWorth = (p, t) => Math.max(5000, presRnd(presFee(p) * clamp(0.48 + 0.3 * dirFit(p, t.id)[0] + 0.6 * (marketValue(p, t.id) / p.salary - 1), 0.2, 1)));
const presBuyers = (p, tid) => !isEuT(S.teams[tid]) || p.presIn === S.season || !tMktOpen(tid) ? [] : euTeams().filter(t => t.id !== tid && !presOn(t.id) && rosterOf(t.id).length < EU_ROSTER && r2((t.budget || 4) - payroll(t.id) - pendingOffers(t.id)) >= p.salary
  && p.salary <= marketValue(p, t.id) * 1.25 && dirFit(p, t.id)[0] > -0.35 && (isClient(p) || teamFit(p, t.id, p.salary)[0] > -0.6));
// in prestito vanno i giovani, dove giocano davvero: lo stipendio lo paga chi li prende e a fine stagione tornano
const LOAN_AGE = 23, LOAN_MAX = 3;
const presLoanWhy = (p, tid) => p.age > LOAN_AGE ? `In prestito vanno i giovani, fino a ${LOAN_AGE} anni.` : p.years < 2 ? 'Il contratto scade in estate: prima bisogna rinnovarlo.' : presLoans(tid).length >= LOAN_MAX ? `Ne hai già ${LOAN_MAX} in prestito.` : '';
const presLoaners = (p, tid) => !tMktOpen(tid) ? [] : euTeams().filter(t => {
  if (t.id === tid || presOn(t.id) || rosterOf(t.id).length >= EU_ROSTER || r2((t.budget || 4) - payroll(t.id) - pendingOffers(t.id)) < p.salary) return false;
  const e = depthChart(t.id, false, p).get(p.id); return !!e && (e.slot === 'start' || e.slot === 'bench' && e.min >= 14);
});
const presListed = (tid, pid) => (pres(tid).list || {})[pid];
// perché non si può mettere sul mercato (vuoto se si può)
function presListWhy(tid, p) {
  if (!isEuT(S.teams[tid])) return 'Nella lega americana i giocatori si scambiano.';
  if (!tMktOpen(tid)) return `Il mercato europeo ha chiuso dopo la ${EU_REG_WEEKS}ª settimana: riapre in estate.`;
  return '';
}
function presList(tid, pid, k) { // k: 'sell' vendita, 'loan' prestito, null per toglierlo dal mercato
  const r = pres(tid), p = P(pid); r.list = r.list || {}; r.bids = r.bids || [];
  const no = !p || p.team !== tid ? 'Non è più nella tua squadra.' : !k ? '' : presListWhy(tid, p) || (k === 'loan' ? presLoanWhy(p, tid) : p.presIn === S.season ? 'È arrivato quest\'anno: si può vendere dalla prossima estate.' : '');
  if (no) return { msg: no, type: 'warn' };
  r.bids = r.bids.filter(b => b.pid !== pid || b.k === 'clause');
  if (!k) { delete r.list[pid]; return { msg: `${p.name} resta con voi.`, type: 'info', done: true }; }
  r.list[pid] = { k, no: [] }; r.props = r.props.filter(x => x.pid !== pid && x.xid !== pid);
  return { msg: k === 'loan' ? `${p.name} cerca una squadra dove giocare. Le richieste arrivano nelle prossime settimane.` : `Gli altri club sanno che ${p.name} è in vendita. Le offerte arrivano nelle prossime settimane.`, type: 'good', done: true };
}
// il giocatore cambia club; se la rosa nuova è piena, quel club lascia libero il più debole
function presMove(p, to) {
  p.team = to; for (const r of Object.values(S.pres)) { r.bids = (r.bids || []).filter(b => b.pid !== p.id); if (r.list) delete r.list[p.id]; r.props = (r.props || []).filter(x => x.pid !== p.id && x.xid !== p.id); }
  const ros = rosterOf(to), cut = ros.length > presMax(to) && ros.filter(x => x.id !== p.id && !isClient(x) && !x.loan).sort((a, b) => a.ovr - b.ovr)[0]; if (cut) toFA(cut);
  fixNums();
}
function presMarketWeek(tid) {
  const r = pres(tid), t = S.teams[tid]; r.list = r.list || {}; r.bids = r.bids || [];
  // se non hai risposto decide il direttore sportivo; chi paga la clausola non aspetta e senza nessuno che lo trattenga parte
  bidsWeek(tid);
  r.bids = r.bids.filter(b => b.exp > S.turn && P(b.pid) && P(b.pid).team === tid);
  for (const id of Object.keys(r.list)) if (!P(id) || P(id).team !== tid) delete r.list[id];
  if (!isEuT(t)) return;
  if (!tMktOpen(tid)) {
    const left = Object.keys(r.list).map(P); if (left.length) addNews(`⏰ Mercato europeo chiuso: ${left.map(p => esc(p.name)).join(', ')} ${left.length > 1 ? 'restano' : 'resta'} ai tuoi ${esc(teamName(t))}.`);
    r.list = {}; r.bids = r.bids.filter(b => b.k === 'clause'); return;
  }
  const add = (p, to, k, o) => { const b = { id: S.nextEv++, pid: p.id, to: to.id, k, exp: S.turn + Math.min(3, presWeeksLeft(tid)), up: 0, ...o }; r.bids.push(b); return b; };
  if (presWeeksLeft(tid) > 0) for (const [id, l] of Object.entries(r.list)) {
    const p = P(id), mine = r.bids.filter(b => b.pid === p.id); if (mine.length >= 3 || p.injury > 8) continue;
    const L = (l.k === 'loan' ? presLoaners(p, tid) : presBuyers(p, tid)).filter(x => !l.no.includes(x.id) && !mine.some(b => b.to === x.id));
    if (!L.length || !chance(0.75)) continue;
    const to = pick(L); add(p, to, l.k, { fee: l.k === 'loan' ? 0 : Math.max(5000, presRnd(presWorth(p, to) * rand(0.85, 1))) });
    addNews(l.k === 'loan' ? `📨 I ${esc(teamName(to))} vogliono in prestito <b>${esc(p.name)}</b>.` : `📨 I ${esc(teamName(to))} vogliono comprare <b>${esc(p.name)}</b>.`, 'good');
  }
  // una volta a stagione, al massimo, un club più importante paga la clausola di uno dei tuoi migliori
  if (r.clauseS !== S.season && r.cash >= 0 && rosterOf(tid).length > presMin(tid) && chance(0.04)) {
    for (const p of rosterOf(tid).sort((a, b) => b.ovr - a.ovr).slice(0, 5)) {
      if (isClient(p) || p.euLoyal || p.injury || p.presIn === S.season || r.bids.some(b => b.pid === p.id)) continue;
      const to = presBuyers(p, tid).filter(x => (x.market > t.market || teamStrength(x.id) > teamStrength(tid)) && dirFit(p, x.id)[0] > 0.1 && teamFit(p, x.id, p.salary)[0] >= 0.3)[0]; if (!to) continue;
      const keep = clamp(rs(Math.max(p.salary * 1.2, marketValue(p, tid) * 1.1), tid), EU_MIN, EU_MAX);
      add(p, to, 'clause', { fee: presFee(p), keep, exp: S.turn + 2 }); r.clauseS = S.season;
      addNews(`🚨 I ${esc(teamName(to))} vogliono portarsi via <b>${esc(p.name)}</b> e hanno i soldi per farlo. Da presidente hai poco tempo per convincerlo a restare.`, 'warn'); break;
    }
  }
}
function presBidYes(tid, id) {
  const r = pres(tid), b = (r.bids || []).find(x => x.id === id); if (!b) return { msg: 'L\'offerta è scaduta.', type: 'warn' };
  const p = P(b.pid), to = S.teams[b.to], t = S.teams[tid];
  if (b.k !== 'clause' && rosterOf(tid).length <= presMin(tid)) return { msg: 'Siete già in pochi: prima prendi qualcuno.', type: 'warn' };
  if (b.k === 'loan') {
    p.loan = { from: tid, s: S.season }; presMove(p, b.to);
    addNews(`🎒 I tuoi ${esc(teamName(t))} mandano <b>${esc(p.name)}</b> in prestito ai ${esc(teamName(to))} fino a fine stagione.`);
    return { msg: `${p.name} va a giocare: torna in estate.`, type: 'good', done: true };
  }
  if (isClient(p)) return presSend(tid, p.id, b.to, b);
  const rank = rosterOf(tid).sort(rotCmp).findIndex(x => x.id === p.id);
  presSale(tid, b.fee); p.presIn = null; presMove(p, b.to);
  addNews(`🔁 I tuoi ${esc(teamName(t))} cedono <b>${esc(p.name)}</b> ai ${esc(teamName(to))}.`);
  fanAct(tid, b.k === 'clause' ? `Ti hanno portato via ${p.name}` : `Hai venduto ${p.name}`, rank < 2 ? -9 : rank < 5 ? -4 : 0);
  if (rosterOf(tid).length < presMin(tid)) fillRosters(tid);
  return { msg: `${p.name} va ai ${teamName(to)}. Spazio salariale libero: ${fmtM(presRoom(tid))}.`, type: 'good', done: true };
}
function presBidNo(tid, id) {
  const r = pres(tid), b = r.bids.find(x => x.id === id); if (!b || b.k === 'clause') return { msg: 'L\'offerta è scaduta.', type: 'warn' };
  r.bids = r.bids.filter(x => x !== b); if (r.list[b.pid]) r.list[b.pid].no.push(b.to);
  return { msg: `Offerta rifiutata. ${P(b.pid).name} resta sul mercato.`, type: 'info', done: true };
}
// chiedere di più: la probabilità è quella vera; se dicono no, una volta su due si ritirano
const BID_UP = [0.75, 0.55, 0.35];
const presBidAsk = b => Math.min(presFee(P(b.pid)), presRnd(b.fee * 1.2) + (b.fee < 25000 ? 5000 : 0));
// quanto spazio salariale libero resta se accetti
const presBidRoom = (tid, b, fee = b.fee) => presRoom(tid, { sale: fee, free: b.k === 'loan' ? 0 : P(b.pid).salary });
const presBidOdds = b => b.k === 'sell' && !b.stop && b.fee < presFee(P(b.pid)) ? BID_UP[b.up] || 0 : 0;
function presBidMore(tid, id) {
  const r = pres(tid), b = r.bids.find(x => x.id === id), c = b ? presBidOdds(b) : 0; if (!c) return { msg: 'Più di così non danno.', type: 'warn' };
  const n = teamName(S.teams[b.to]);
  if (chance(c)) { b.fee = presBidAsk(b); b.up++; return { msg: `I ${n} alzano l'offerta: spazio libero fino a ${fmtM(presBidRoom(tid, b))}.`, type: 'good', done: true }; }
  if (chance(0.5)) { presBidNo(tid, id); return { msg: `I ${n} si sono offesi e hanno ritirato l'offerta.`, type: 'bad', done: true }; }
  b.stop = true; return { msg: `I ${n} non aggiungono un soldo. L'offerta di prima resta.`, type: 'warn', done: true };
}
// clausola pagata da un altro club: lo trattieni solo con un aumento
function presBidKeep(tid, id) {
  const r = pres(tid), b = r.bids.find(x => x.id === id && x.k === 'clause'); if (!b) return { msg: 'Troppo tardi.', type: 'warn' };
  const p = P(b.pid); if (b.keep - p.salary > presRoom(tid) + 0.001) return { msg: 'Non c\'è abbastanza spazio salariale per l\'aumento.', type: 'warn' };
  p.salary = b.keep; r.bids = r.bids.filter(x => x !== b); fanAct(tid, `Hai convinto ${p.name} a restare`, 4);
  addNews(`💪 <b>${esc(p.name)}</b> dice no ai ${esc(teamName(S.teams[b.to]))} e resta ai tuoi ${esc(teamName(S.teams[tid]))} per ${fmtM(p.salary)} l'anno.`, 'good');
  return { msg: `${p.name} resta. Con uno stipendio più bello.`, type: 'good', done: true };
}
// fine stagione: chi era in prestito torna a casa
function presLoansBack() {
  for (const p of Object.values(S.players)) if (p.loan) {
    const from = p.loan.from, at = p.team; p.loan = null; if (p.retired || at == null) continue;
    p.team = from; if (presOn(from)) addNews(`🎒 <b>${esc(p.name)}</b> torna dal prestito ai ${esc(teamName(S.teams[at]))}: valutazione ${p.ovr}.`, 'good');
  }
  for (const r of Object.values(S.pres || {})) { r.list = {}; r.bids = []; r.talks = {}; delete r.deals; delete r.clubNo; }
}
const presCutCost = p => Math.round(p.salary * (p.years - yearWeek() / TURNS_PER_YEAR) * 500) * 1000;
const presMin = tid => isEuT(S.teams[tid]) ? EU_ROSTER_MIN : 13;
// risolvere il contratto: il club paga metà di quello che gli resta da prendere e lui torna libero
function presLetGo(tid, pid) {
  const r = pres(tid), p = P(pid), t = S.teams[tid], ros = rosterOf(tid).sort(rotCmp), rank = ros.findIndex(x => x.id === pid);
  if (isClient(p)) return { msg: 'È un tuo cliente: apri la sua pagina per decidere dove mandarlo.', type: 'warn' };
  if (rank < 0) return { msg: 'Non è più nella tua squadra.', type: 'warn' };
  if (ros.length <= presMin(tid)) return { msg: 'Siete già in pochi: prima prendi qualcuno.', type: 'warn' };
  const c = Math.max(0, presCutCost(p));
  if (r.cash < c) return { msg: 'Il club non può permettersi la sua buonuscita.', type: 'bad' };
  r.cash -= c; toFA(p); if (r.list) delete r.list[pid]; r.bids = (r.bids || []).filter(b => b.pid !== pid);
  addNews(`✂️ I tuoi ${esc(teamName(t))} risolvono il contratto di <b>${esc(p.name)}</b>.`);
  fanAct(tid, `Se n'è andato ${p.name}`, rank < 2 ? -9 : rank < 5 ? -4 : 0);
  r.props = r.props.filter(x => x.pid !== pid && x.xid !== pid);
  return { msg: `${p.name} ha salutato tutti.${rank < 2 ? ' In curva l\'hanno presa male.' : ''}`, type: 'info', done: true };
}
// scambio alla pari con una squadra della lega
const presSwapOdds = (tid, x, y) => teamYes(tradeVal(y) + needBonus(x.team, y, x) - tradeVal(x), x.team);
function presSwap(tid, xid, yid) {
  const x = P(xid), y = P(yid), to = x.team;
  x.team = tid; y.team = to; x.tradeDone = y.tradeDone = S.season; x.presIn = S.season; fixNums();
  pres(tid).props = pres(tid).props.filter(q => ![q.pid, q.xid].some(i => i === xid || i === yid));
  addNews(`🔁 Scambio: i tuoi ${esc(teamName(S.teams[tid]))} prendono <b>${esc(x.name)}</b> (${x.ovr}) e danno <b>${esc(y.name)}</b> (${y.ovr}) ai ${esc(teamName(S.teams[to]))}.`, 'good');
  return { msg: `${x.name} arriva, ${y.name} parte.`, type: 'good', done: true };
}

/* ---------- Le proposte del direttore sportivo ---------- */
const PRES_SAY = {
  sign: ['Ci manca uno così. Ho già parlato con la mamma, approva.', 'Costa il giusto e corre il doppio.', 'L\'ho visto giocare tre volte. Una ero persino sveglio.', 'Se non lo prendiamo noi lo prendono quelli là.', 'Fidati, questo ci cambia la panchina.'],
  renew: ['Se lo perdiamo, lo spogliatoio mi toglie il saluto.', 'Ha già arredato casa: vuole restare.', 'Meglio adesso, che tra un mese chiede di più.', 'Uno così in giro non lo ritroviamo.'],
  sell: ['Costa troppo per quello che gioca.', 'Bravo ragazzo. Ma il posto serve a un altro.', 'Lo stipendio è da titolare, il resto no.'],
  swap: ['Ci guadagniamo noi. Non dirlo a loro.', 'Le due squadre sono d\'accordo, manca solo la tua firma.', 'Cambio alla pari, come con le figurine.'],
};
function presPropOk(tid, x) {
  const p = P(x.pid); if (!p || p.retired) return false;
  if (x.k === 'sign') return p.team === x.from && !isClient(p) && !presWhyNot(tid);
  if (x.k === 'renew') return p.team === tid && p.years === 1 && presRenewOpen();
  if (x.k === 'sell') return x.to != null && p.team === tid && rosterOf(tid).length > presMin(tid) && tMktOpen(tid);
  const y = P(x.xid); return !!y && p.team === x.from && y.team === tid && tradeOpen() && !isClient(p) && !isClient(y);
}
// il direttore sportivo sta attento ai conti: oltre gli stipendi di un club normale va solo se in cassa ci sono soldi in più
const presDsRoom = tid => Math.min(presRoom(tid), r2(pres(tid).payRef * 1.04 + Math.max(0, pres(tid).cash - presReserve(S.teams[tid]) * 1.5) / 2e6 - presPay(tid)));
function presPropose(tid) {
  const r = pres(tid), t = S.teams[tid], eu = isEuT(t), has = k => r.props.some(x => x.k === k), no = p => p.presNo === S.season;
  const left = k => k === 'renew' ? 3 : presWeeksLeft(tid, k), add = o => r.props.push({ id: S.nextEv++, exp: S.turn + Math.min(3, left(o.k)), say: pick(PRES_SAY[o.k]), ...o });
  const deal = v => Math.max(salMin(tid), rs(v * (1 - staffSave(tid)), tid)); // un direttore sportivo bravo strappa stipendi più bassi
  if (!has('sign') && left('sign') > 0 && !presWhyNot(tid) && chance(0.75)) {
    const ros = rosterOf(tid).sort(rotCmp), low = ros[Math.min(ros.length - 1, 8)];
    const c = pick(presTargets(tid).filter(x => !no(x.p) && x.ask <= Math.max(presDsRoom(tid), salMin(tid)) + 0.001 && x.f > -0.2 && (x.p.ovr > (low ? low.ovr : 0) || (x.p.age <= 23 && x.p.pot >= (low ? low.ovr + 6 : 0)))).slice(0, staffWide(tid)));
    if (c) add({ k: 'sign', pid: c.p.id, from: c.p.team, sal: deal(c.ask), yrs: presYears(c.p) });
  }
  if (!has('renew') && S.phase === 'reg' && S.week >= 6 && chance(0.6)) {
    const med = rosterOf(tid).sort(rotCmp)[Math.min(9, rosterOf(tid).length - 1)];
    const p = presExpiring(tid).find(x => !isClient(x) && !no(x) && x.ovr >= med.ovr);
    if (p) { const sal = deal(presAsk(p, tid)); if (sal - p.salary <= Math.max(0, presDsRoom(tid)) + 0.001) add({ k: 'renew', pid: p.id, sal, yrs: presYears(p) }); }
  }
  if (eu && !has('sell') && left('sell') > 0 && tMktOpen(tid) && rosterOf(tid).length > presMin(tid) && chance(0.25)) {
    const dc = depthChart(tid, false);
    const p = rosterOf(tid).filter(x => !isClient(x) && !no(x) && !x.euLoyal && !presListed(tid, x.id) && ['third', 'deep'].includes((dc.get(x.id) || { slot: 'deep' }).slot) && x.salary > 0.12).sort((a, b) => b.salary - a.salary).find(x => presBuyers(x, tid).length);
    if (p) { const [to, fee] = presBuyers(p, tid).map(t => [t.id, presWorth(p, t)]).sort((a, b) => b[1] - a[1])[0]; add({ k: 'sell', pid: p.id, to, fee }); }
  }
  if (!eu && !has('swap') && left('swap') > 0 && tradeOpen() && chance(0.35)) {
    const mine = rosterOf(tid).filter(x => !isClient(x) && !no(x) && !x.injury && x.tradeDone !== S.season && x.ovr >= 70);
    for (const y of shuffle(mine).slice(0, 5)) {
      const x = Object.values(S.players).filter(p => p.team != null && p.team !== tid && !isEuT(S.teams[p.team]) && !presOn(p.team) && !p.retired && !isClient(p) && !no(p) && !p.injury && p.tradeDone !== S.season && Math.abs(tradeVal(p) - tradeVal(y)) < 1.5)
        .filter(p => dirFit(p, tid)[0] > dirFit(y, tid)[0] + 0.15 && p.ovr >= y.ovr - 2 && Math.max(p.salary, y.salary) <= Math.min(p.salary, y.salary) * 1.25 + 2)[0];
      if (x) { add({ k: 'swap', pid: x.id, from: x.team, xid: y.id }); break; }
    }
  }
}
// la vendita trovata dal direttore sportivo: stesso giro di un'offerta accettata
function presDsSell(tid, x) { const r = pres(tid); r.bids = r.bids || []; r.bids.push({ id: x.id, pid: x.pid, to: x.to, k: 'sell', fee: x.fee, exp: S.turn + 1, up: 0 }); return presBidYes(tid, x.id); }
function presAnswer(tid, id, yes) {
  const r = pres(tid), x = r.props.find(q => q.id === id); if (!x) return { msg: 'La proposta è scaduta.', type: 'warn' };
  const drop = () => { r.props = r.props.filter(q => q !== x); };
  if (!presPropOk(tid, x)) { drop(); return { msg: 'Troppo tardi: l\'affare è saltato.', type: 'warn' }; }
  const p = P(x.pid);
  if (!yes) {
    p.presNo = S.season; if (x.k === 'swap') P(x.xid).presNo = S.season; drop();
    return { msg: x.k === 'renew' ? `Va bene: ${p.name} a fine stagione sarà libero.` : 'Come vuoi tu, presidente.', type: 'info', done: true };
  }
  const res = x.k === 'sell' ? presDsSell(tid, x) : x.k === 'swap' ? presSwap(tid, x.pid, x.xid) : presSign(tid, p, x.sal, x.yrs);
  if (res.done) drop();
  return res;
}
// a fine stagione: chi resta senza bisogno della tua firma. Con il direttore sportivo ci pensa lui, da solo decidi solo tu.
const presKeeps = p => { const r = pres(p.team); return r.mode === 'ds' && p.presNo !== S.season; };

/* ---------- Soldi tra te e il club ---------- */
const presMaxOut = tid => Math.max(0, Math.floor((pres(tid).cash - presReserve(S.teams[tid]) - Math.max(0, presEx(pres(tid))) * 1e6) / 1000) * 1000);
const presOutHit = (tid, m) => m ? -Math.round(clamp(m / presVal(S.teams[tid]) * 250, 1, 30)) : 0;
function presPut(tid, m) {
  const r = pres(tid);
  if (m <= 0 || S.cash < m) return { msg: 'Non hai abbastanza soldi in agenzia.', type: 'bad' };
  S.cash -= m; r.cash += m; r.dep += m; // è un giro di soldi, non una spesa della stagione
  if (m >= presVal(S.teams[tid]) * 0.01) fanAct(tid, 'Hai messo soldi tuoi', 2);
  return { msg: `${fmt$(m)} nella cassa del club.`, type: 'good', done: true };
}
function presTake(tid, m) {
  const r = pres(tid);
  if (m <= 0 || m > presMaxOut(tid)) return { msg: 'Il resto serve per gli stipendi: non si può toccare.', type: 'warn' };
  const back = Math.min(r.dep, m), hit = presOutHit(tid, m);
  r.cash -= m; r.dep -= back; S.cash += back; if (m > back) earn(m - back);
  fanAct(tid, 'Hai prelevato dalla cassa del club', hit);
  return { msg: `${fmt$(m)} nella tua agenzia. In curva lo sanno già.`, type: 'good', done: true };
}

/* ================================================================== */
/* Schermate (aggiunte a UI in game.js)                                */
/* ================================================================== */
const coachAv = c => personAv(c.look, COACHES.indexOf(c) + 1);
const personAv = ([skin, hair, beard, hairColor], i) => {
  const suit = ['#24324a', '#3b3b3b', '#5b1f2a', '#1f4a3a', '#4a3b22'][i % 5];
  return `<div class="pr-av">${avatarSVG({ id: 9100 + i * 7, num: 0, pos: 'SF', age: 55, ovr: 70, team: null, look: { skin, hair, beard, hairColor } }, 62)}<svg class="suit" viewBox="0 0 62 22"><path d="M0 22V15Q10 7 22 5L31 14 40 5Q52 7 62 15V22z" fill="${suit}"/><path d="M22 5L31 20 40 5 36 3 26 3z" fill="#fff"/><path d="M29 9h4l1.6 10L31 22l-3.6-3z" fill="#b3261e"/></svg></div>`;
};
const PresUI = {
  presT: null, presV: null, presRole: null, presL: 'cli', presPos: null, presP: null,
  presGo(v, tid) {
    if (tid != null) this.presT = tid;
    if (!presTeams().length) return;
    if (!presTeams().includes(this.presT)) this.presT = presTeams()[0];
    if (this.tab !== 'pres') this.agTab = this.tab;
    this.tab = 'pres'; this.presV = v || 'ros'; hideToast(); if (this.presV === 'mkt') pres(this.presT).logN = 0; if (this.presV === 'ros') delete pres(this.presT).hurt; this.closeModal(); this.render(); window.scrollTo(0, 0);
  },
  presDo(r, title) { save(); this.render(); toast(r.msg, r.type, title); },
  presTid() { const own = presTeams(); if (!own.includes(this.presT)) this.presT = own[0]; return this.presT; },
  presPip: () => S && S.pres ? presTeams().reduce((s, tid) => s + ((presTodo(tid) || {}).n || 0), 0) : 0,
  presTabs() {
    const tid = this.presTid(), r = pres(tid), v = { cli: 'mkt', out: 'ros', giov: 'ros', trof: 'ros' }[this.presV] || this.presV;
    return [['ros', 'Squadra', hurtNew(tid).length + lifePip(tid, 'ros'), 'ball'], ['mkt', 'Mercato', r.props.length + (r.bids || []).length + (presLogNow(tid).length ? r.logN || 0 : 0), 'deal'], ['coach', 'Staff', r.coach.k === 'vice' ? 1 : 0, 'users'], ['hall', 'Palazzetto', lifePip(tid, 'hall'), 'building'], ['fans', 'Tifosi', r.cash < 0 ? 1 : 0, 'chat']]
      .map(([k, l, b, i]) => `<button id="ptab-${k}" class="${v === k ? 'on' : ''}" onclick="UI.presRole=null;UI.presGo('${k}')">${ic(i)}<span>${l}</span>${b ? `<span class="badge">${b}</span>` : ''}</button>`).join('');
  },
  // il lato presidente: una scheda in basso per ogni parte del club
  v_pres() {
    const own = presTeams(), tid = this.presTid(), v = this.presV, p = this.presP != null ? P(this.presP) : null; pres(tid);
    if (v === 'cli' && p && isClient(p)) return `<button class="pv-back" onclick="UI.presGo('${p.team === tid ? 'ros' : 'mkt'}')">‹ ${p.team === tid ? 'La squadra' : 'Mercato'}</button><div class="pr">${this.prCli(tid, p)}</div>`;
    if (v === 'out' && p && isClient(p) && p.team === tid) return `<button class="pv-back" onclick="UI.presCli(${p.id},${tid})">‹ ${esc(p.name)}</button><div class="pr">${this.prOut(tid, p)}</div>`;
    if (v === 'giov' || v === 'trof') return `<button class="pv-back" onclick="UI.presGo('ros')">‹ La squadra</button><div class="pr">${v === 'giov' && isEuT(S.teams[tid]) ? this.prKids(tid) : this.prTrof(tid)}</div>`;
    const chips = own.length > 1 ? `<div class="pv-chips pr-own">${own.map(id => `<button class="${id === tid ? 'on' : ''}" onclick="UI.presGo('${v}',${id})">${esc(S.teams[id].name)}</button>`).join('')}</div>` : '';
    return `<div class="pr">${chips}${v === 'coach' ? this.prStaff(tid) : v === 'mkt' || v === 'cli' ? this.prMkt(tid) : v === 'hall' ? this.prHall(tid) : v === 'fans' ? this.prFans(tid) : this.prTeam(tid)}</div>`;
  },
  prBar: (v, c) => `<div class="pr-bar"><i style="width:${clamp(v, 0, 100)}%;background:${c}"></i></div>`,
  prTeam(tid) {
    const t = S.teams[tid], r = pres(tid), d = teamDir(tid), l5 = (t.last || []).slice(-5).map(x => x ? 'V' : 'P').join(' ');
    return `<h2 class="pg">La squadra</h2><p class="pg-sub">${teamPosTxt(t)}. ${l5 ? `Ultime 5: ${l5}. ` : ''}Tocca un giocatore per rinnovarlo${isEuT(t) ? ', venderlo o prestarlo' : ' o lasciarlo andare'}.</p>
      ${this.lifeTop(tid)}${this.prMoney(tid)}
      ${this.prHurt(tid)}
      <div class="bx">${this.prRos(tid)}</div>
      ${this.lifeDoors(tid)}
      ${presLoans(tid).length ? `<div class="bx"><h3>In prestito</h3>${presLoans(tid).map(p => `<button class="ln tap" onclick="UI.player(${p.id})"><span>${esc(p.name)} (${p.ovr})</span><b>${esc(teamName(teamOf(p)))}</b></button>`).join('')}<p class="mu">Tornano a fine stagione.</p></div>` : ''}
      <div class="bx"><h3>Progetto della squadra</h3><div class="pv-chips pr-dir">${[['titolo', 'Titolo'], ['alto', 'Stare in alto'], ['giovani', 'Giovani'], ['ricostruisce', 'Ricostruire']].map(([k, l]) => `<button class="${k === d ? 'on' : ''}" onclick="UI.presDo(presDirSet(${tid},'${k}'),'Progetto')">${l}</button>`).join('')}</div><p class="mu">${r.dirS === S.season ? 'Per questa stagione hai già deciso.' : 'Si cambia una volta a stagione.'}</p></div>
      ${qh('Da questa parte sei il presidente: in alto c\'è lo spazio salariale libero, cioè quanto puoi ancora offrire di stipendio ai giocatori. I guadagni della squadra restano lì, al posto dei dividendi, e puoi prelevarli da Tifosi quando avanza qualcosa. Per tornare ai tuoi clienti tocca Procuratore in alto.')}`;
  },
  // l'infermeria: chi è fermo, per quanto e chi gioca al suo posto
  prHurt(tid) {
    const l = rosterOf(tid).filter(p => p.injury).sort(rotCmp); if (!l.length) return '';
    const full = depthChart(tid, false), now = depthChart(tid, true), sub = p => { const e = full.get(p.id); return e && e.slot === 'start' ? rosterOf(tid).find(x => { const q = now.get(x.id); return q && q.slot === 'start' && q.pos === e.pos; }) : null; };
    return `<div class="bx" id="pr-inf"><h3>${ic('bandage')} Infermeria</h3>${l.map(p => { const s = sub(p); return `<button class="ln tap" onclick="UI.presPlayer(${tid},${p.id})"><span>${esc(p.name)} (${p.ovr})<small class="mu">${p.injWhy ? p.injWhy[0].toUpperCase() + p.injWhy.slice(1) : 'Infortunato'}${s ? `. In quintetto va ${esc(s.name)} (${s.ovr})` : ''}</small></span><b class="bad">${weeksTxt(p.injury)}</b></button>`; }).join('')}</div>`;
  },
  // un numero solo: quanto spazio c'è per gli stipendi
  prMoney(tid) {
    const eu = isEuT(S.teams[tid]), pay = presPay(tid), room = presRoom(tid), tot = eu ? r2(pay + room) : CAP, n = presLoans(tid).length;
    return `<div class="bx pr-money"><div class="ln"><h3>Spazio salariale libero</h3><b class="d big ${room > salMin(tid) ? '' : 'bad'}">${room > 0 ? fmtM(room) : 'niente'}</b></div>
      ${this.prBar(tot ? pay / tot * 100 : 100, pay >= tot * 0.97 ? '#d2553f' : '#4b2c83')}
      <div class="ln mu"><span>Stipendi di oggi</span><b>${fmtM(pay)}</b></div>
      <div class="ln mu"><span>Giocatori in rosa</span><b>${rosterOf(tid).length}${n ? ` + ${n} in prestito` : ''} su ${presMax(tid)}</b></div></div>`;
  },
  // le offerte arrivate per i tuoi giocatori e chi è sul mercato
  prBids(tid) {
    const r = pres(tid), B = [...(r.bids || [])].sort((a, b) => (b.k === 'clause') - (a.k === 'clause')), L = Object.keys(r.list || {}).map(P).filter(Boolean), few = rosterOf(tid).length <= presMin(tid);
    const left = b => { const n = Math.min(b.exp - S.turn, S.phase === 'reg' && b.k !== 'clause' ? EU_REG_WEEKS - S.week + 1 : 9); return n <= 1 ? 'ultima settimana' : `ancora ${n} settimane`; };
    const card = b => {
      const p = P(b.pid), to = S.teams[b.to], cli = isClient(p), i = cli && b.k === 'sell' ? presSendInfo(p, to) : null, c = presBidOdds(b), cl = b.k === 'clause', [f, why] = teamFit(p, b.to, p.salary);
      return `<div class="bx pr-bid ${cl ? 'pr-warn' : ''}"><div class="ln"><span class="ptag ${cl ? 'r' : b.k === 'loan' ? 'v' : 'g'}">${cl ? 'Te lo portano via' : b.k === 'loan' ? 'Prestito' : 'Offerta'}</span><span class="mu">${left(b)}</span></div>
        <button class="rowp tap" onclick="UI.player(${p.id})"><div class="pr-av">${avatarSVG(p, 62)}</div><div><h3>${esc(p.name)}</h3><p class="mu">${p.pos} · ${p.age} anni · valutazione ${p.ovr}${cli ? ' · tuo cliente' : ''}</p></div></button>
        <p>${cl ? `I ${esc(teamName(to))} hanno i soldi per portarlo via e non puoi rifiutare. Puoi solo convincere lui, con <b>${fmtM(b.keep)}</b> l'anno invece di ${fmtM(p.salary)}. Se non rispondi, parte.` : b.k === 'loan' ? `I ${esc(teamName(to))} lo vogliono fino a fine stagione. Da loro ${esc(why)}. Lo stipendio lo pagano loro.` : `I ${esc(teamName(to))} lo vogliono comprare.`}</p>${b.k === 'loan' ? '' : this.prRoomTo(tid, presBidRoom(tid, b), 'Se parte')}
        ${i ? `<p class="mu">${i.word}: ${esc(i.why)}. Rapporto ${Math.round(p.morale)} → ${Math.round(i.after)}${i.leave ? `, ${Math.round(i.leave * 100)}% che cambi agenzia` : ''}.</p>` : ''}
        ${cl ? `<div class="two"><button class="btn primary pr-keep" onclick="UI.presDo(presBidKeep(${tid},${b.id}))" ${b.keep - p.salary > presRoom(tid) + 0.001 ? 'disabled' : ''}>Trattienilo</button><button class="btn pr-yes" onclick="UI.presDo(presBidYes(${tid},${b.id}))">Lascialo andare</button></div>${b.keep - p.salary > presRoom(tid) + 0.001 ? '<p class="mu">Non c\'è abbastanza spazio salariale per l\'aumento.</p>' : ''}`
        : `<div class="two"><button class="btn primary pr-yes" ${few ? 'disabled' : ''} onclick="UI.presDo(presBidYes(${tid},${b.id}))">Accetta</button><button class="btn pr-no" onclick="UI.presDo(presBidNo(${tid},${b.id}))">Rifiuta</button></div>${few ? '<p class="mu">Siete già in pochi: prima prendi qualcuno.</p>' : ''}
        ${c ? `<button class="btn pr-more" onclick="UI.presDo(presBidMore(${tid},${b.id}))">Chiedi di più, fino a ${fmtM(presBidRoom(tid, b, presBidAsk(b)))} liberi · ${Math.round(c * 100)}% che dicano sì</button><p class="mu">Se dicono no, una volta su due ritirano l'offerta.</p>` : ''}`}</div>`;
    };
    return `${B.length ? `<h3 class="tt">Offerte per i tuoi</h3>${B.map(card).join('')}` : ''}
      ${L.length ? `<h3 class="tt">Sul mercato</h3><div class="bx">${L.map(p => { const n = B.filter(b => b.pid === p.id).length; return `<div class="ln"><span>${esc(p.name)} <small class="mu">${r.list[p.id].k === 'loan' ? 'in prestito' : 'in vendita'}, ${n ? `${n} offert${n > 1 ? 'e' : 'a'}` : 'nessuna offerta ancora'}</small></span><button class="btn" onclick="UI.presDo(presList(${tid},${p.id},null))">Togli</button></div>`; }).join('')}</div>` : ''}`;
  },
  // lo spazio salariale prima e dopo una decisione
  prRoomTo: (tid, to, l) => `<div class="ln"><span>${l}, spazio libero</span><b>${fmtM(presRoom(tid))} → ${fmtM(to)}</b></div>`,
  prCoach(tid) {
    const r = pres(tid), t = S.teams[tid], c = coachDef(r.coach.k), sev = coachSev(r), vice = r.coach.k === 'vice', end = !vice && r.coach.until <= S.season;
    return `<h2 class="pg">Allenatore</h2><p class="pg-sub">Cambia la squadra, i minuti e l'umore di tutti.</p>
      <div class="bx"><div class="rowp">${coachAv(c)}<div><h3>${esc(c.n)}</h3><p class="mu">${r.coach.w + r.coach.l ? `${r.coach.w} vinte e ${r.coach.l} perse · ` : ''}${vice ? 'finché non scegli qualcuno' : `${fmt$(r.coach.sal)} l'anno · ${end ? 'contratto in scadenza' : `fino all'estate ${r.coach.until + 1}`}`}</p>${this.stTag(c)}</div>${this.stOvr('coach', coachV(r))}</div>
        ${this.stVoci('coach', coachV(r), tid)}<p class="mu">${c.x}</p>
        ${vice ? '' : `<div class="two">${end ? `<button class="btn primary" onclick="UI.presDo(presRenewCoach(${tid}))">Rinnova 2 anni</button>` : ''}<button class="btn bad" id="pr-fire" onclick="UI.presAskFire(${tid})">Esoneralo${sev ? ` · ${fmt$(sev)}` : ''}</button></div>`}</div>
      ${this.stHelp('coach')}
      <h3 class="tt">${vice ? 'Chi vuole la panchina' : 'Se lo cambi'}</h3>
      ${r.cands.map(k => { const x = coachDef(k); return `<div class="bx"><div class="rowp">${coachAv(x)}<div><h3>${esc(x.n)}</h3>${this.stTag(x)}</div>${this.stOvr('coach', x.v)}</div>${this.stVoci('coach', x.v)}<p class="mu">${x.x}</p>
        <button class="btn primary pr-hire" onclick="UI.presAskHire(${tid},'${k}')">Ingaggialo · ${fmt$(coachSal(t, k))} l'anno</button></div>`; }).join('')}`;
  },
  presAskFire(tid) {
    const r = pres(tid), sev = coachSev(r), n = coachDef(r.coach.k).n;
    this.openModal(`<h3>Esonerare ${esc(n)}?</h3><p>${sev ? `La buonuscita è di <b>${fmt$(sev)}</b> dalla cassa del club (${fmt$(r.cash)}). ` : ''}In panchina va il vice, finché non scegli qualcuno.</p>
      <div class="actions"><button class="btn primary" id="pr-ok" onclick="UI.closeModal();UI.presDo(presFire(${tid}))">Sì, esoneralo</button><button class="btn" onclick="UI.closeModal()">Lascia stare</button></div>`);
  },
  presAskHire(tid, k) {
    const r = pres(tid), sev = coachSev(r), c = coachDef(k), t = S.teams[tid];
    if (r.coach.k === 'vice') return this.presDo(presHire(tid, k), 'Nuovo allenatore');
    this.openModal(`<h3>${esc(c.n)} al posto di ${esc(coachDef(r.coach.k).n)}?</h3><p>Contratto di due anni a <b>${fmt$(coachSal(t, k))}</b> l'anno.${sev ? ` All'allenatore di oggi va una buonuscita di <b>${fmt$(sev)}</b>.` : ''} In cassa ci sono ${fmt$(r.cash)}.</p>
      <div class="actions"><button class="btn primary" id="pr-ok" onclick="UI.closeModal();UI.presDo(presHire(${tid},'${k}'),'Nuovo allenatore')">Sì, cambiamo</button><button class="btn" onclick="UI.closeModal()">Lascia stare</button></div>`);
  },
  prMkt(tid) {
    const t = S.teams[tid], r = pres(tid), ds = r.mode === 'ds', no = presWhyNot(tid), exp = presExpiring(tid);
    const need = teamNeeds(tid).filter(n => n.lvl > 0)[0];
    const facts = this.prMoney(tid) + this.prLog(tid) + this.prBids(tid), miss = need ? `<div class="bx"><div class="ln"><span>Vi manca</span><b>${POS_ART[need.pos]}</b></div></div>` : '';
    let body;
    const am = !isEuT(t), L = ['cli', 'buy', 'exp', ...(am ? ['tr'] : [])].includes(this.presL) ? this.presL : 'cli';
    const cl = clients().filter(p => !p.school && !p.retired && p.team !== tid).map(p => [p, presCliWhy(p, tid)]).sort((a, b) => !!a[1] - !!b[1] || b[0].ovr - a[0].ovr);
    const mine = () => cl.length ? this.prCards(tid, cl.map(([p, w]) => [p, w ? 'Per ora no' : presCliSwap(p, tid) ? 'Serve uno scambio' : `Chiede ${fmtM(presAsk(p, tid))} l'anno`, !!w]), '') : '<div class="bx mu">I tuoi clienti giocano già tutti qui, o vanno ancora a scuola.</div>';
    if (ds) {
      body = `${this.prDs(tid)}${facts}${miss}<h3 class="tt">Le proposte</h3>
        ${r.props.length ? r.props.map(x => this.prProp(tid, x)).join('') : `<div class="bx mu">${no && S.phase !== 'reg' ? no : 'Niente, per ora. Di solito qualcuno chiama entro una settimana.'}</div>`}
        <h3 class="tt">I tuoi clienti</h3>${mine()}`;
    } else {
      const tg = L === 'buy' ? (no ? [] : presTargets(tid)).filter(x => !this.presPos || x.p.pos === this.presPos) : [];
      const list = L === 'buy' ? tg.map(x => [x.p, `${fmtM(x.ask)} l'anno${x.p.team != null ? ' · sotto contratto' : ' · svincolato'}`]) : exp.map(p => [p, `${fmtM(p.salary)}, ${p.years === 1 ? 'scade in estate' : `ancora ${p.years} anni`}`]);
      body = `${facts}${miss}<div class="pv-chips">${[['cli', 'I tuoi clienti'], ['buy', 'Da prendere'], ['exp', 'In scadenza'], ...(am ? [['tr', 'Scambi']] : [])].map(([k, l]) => `<button id="pl-${k}" class="${k === L ? 'on' : ''}" onclick="UI.presL='${k}';UI.mkMore['pres:l']=0;UI.render()">${l}</button>`).join('')}</div>
        ${L === 'buy' && !no ? `<div class="pv-chips seen-chips">${POS_LIST.map(k => `<button class="${this.presPos === k ? 'on' : ''}" onclick="UI.presPos=UI.presPos==='${k}'?null:'${k}';UI.render()">${POS_NAME[k][0].toUpperCase() + POS_NAME[k].slice(1)}</button>`).join('')}</div>` : ''}
        ${L === 'cli' ? mine() : L === 'tr' ? this.prSwapList(tid) : L === 'buy' && no ? `<div class="bx mu">${no}</div>` : this.prCards(tid, list, L === 'buy' ? 'Nessuno che possiate permettervi.' : 'Nessuno.')}`;
    }
    return `<h2 class="pg">Mercato della squadra</h2><p class="pg-sub">Basta che lo stipendio stia nello spazio libero.</p>
      ${this.mktBox(tid)}
      ${isEuT(t) ? qh('Per prendere un giocatore conta una cosa sola: che il suo stipendio stia nello <b>spazio salariale libero</b>. In Europa puoi prendere sia gli svincolati sia chi gioca in un altro club, ma chi ha già un contratto chiede di più. Per vendere metti un tuo giocatore <b>sul mercato</b> dalla sua pagina e aspetti le offerte: quando parte si libera spazio. I giovani si possono mandare in <b>prestito</b> a giocare. Attento: anche gli altri possono portarti via i tuoi. Il mercato chiude a fine febbraio, alla ' + EU_REG_WEEKS + 'ª settimana.', 'Come funziona il mercato') : ''}
      <div class="pr-sg"><button class="${ds ? '' : 'on'}" id="pr-io" onclick="UI.presMode('io')">Faccio io</button><button class="${ds ? 'on' : ''}" id="pr-ds" onclick="UI.presMode('ds')">Direttore sportivo</button></div>${body}`;
  },
  // chi puoi scambiare: tocchi un tuo giocatore e vedi chi potrebbe arrivare
  prSwapList(tid) {
    const no = presTradeWhy(tid), l = rosterOf(tid).filter(p => !isClient(p)).sort(rotCmp).map(p => [p, presTradeWhy(tid, p) ? (p.injury ? '' : 'Appena arrivato') : `${fmtM(p.salary)}, ${p.years === 1 ? 'scade in estate' : `ancora ${p.years} anni`}`, !!presTradeWhy(tid, p)]);
    return no ? `<div class="bx mu">${no}</div>` : `<p class="pg-sub">Chi sei disposto a dare? Toccalo e guarda chi potrebbe arrivare.</p>${this.prCards(tid, l, 'Nessuno da scambiare.')}`;
  },
  presMode(m) { const r = pres(this.presT); if (r.mode === m) return; r.mode = m; r.props = []; if (m === 'ds') presPropose(this.presT); save(); this.render(); },
  // le figurine con la richiesta al posto dell'agenzia; toccandone una si apre la proposta
  prCards(tid, list, empty) {
    if (!list.length) return `<div class="bx mu">${empty}</div>`;
    const n = this.mkMore['pres:l'] || 12;
    return `<div class="al-cards">${list.slice(0, n).map(([p, x, off]) => this.figura(p, 'award').replace('class="fg', off ? 'class="fg pr-off' : 'class="fg').replace(`UI.player(${p.id})`, `UI.presPlayer(${tid},${p.id})`).replace(/<span class="ag[^>]*>.*?<\/span>/, `<span class="ag">${isClient(p) ? 'Tuo cliente · ' : ''}${p.injury ? `fermo ${p.injury} sett. · ` : ''}${x}</span>`)).join('')}</div>
      ${list.length > n ? `<button class="btn" onclick="UI.mkMore['pres:l']=${n + 12};UI.render()">Mostra altri</button>` : ''}`;
  },
  prRos(tid) { return this.rosterView('p', tid, p => `UI.presPlayer(${tid},${p.id})`, p => `${fmtM(p.salary)}, ${p.years === 1 ? 'scade in estate' : `ancora ${p.years} anni`}`); },
// la pagina di un tuo cliente vista da presidente
  presCli(pid, tid) { this.presP = pid; this.presY = null; this.presS = null; this.presGo('cli', tid); },
  prPat: (n, mx) => `<div class="ln"><span>Pazienza</span><span class="patience" aria-label="${n} su ${mx}">${'<i class="pip"></i>'.repeat(n)}${'<i class="pip off"></i>'.repeat(Math.max(0, mx - n))}</span></div>`,
  // il tavolo della trattativa: cosa chiede lui, la tua ultima offerta, la pazienza che resta
  prTable(tid, p) {
    const t = presTalk(tid, p), y = this.presY, a = presAskAt(t, tid, y), an = n => n === 1 ? 'un anno' : n + ' anni';
    return `${t.say ? `<div class="say"><b>${esc(p.name.split(' ')[0])}:</b> "${t.say}"</div>` : ''}
      <div class="ln"><span>Lui chiede${y !== t.yrs ? ` per ${an(y)}` : ''}</span><b class="d" id="pr-ask">${a == null ? 'non fa cifre' : fmtM(a)}</b></div>
      ${t.last != null ? `<div class="ln mu"><span>La tua ultima offerta</span><b>${fmtM(t.last)} per ${an(t.lastY)}</b></div>` : `<div class="ln mu"><span>Vorrebbe firmare per</span><b>${an(t.yrs)}</b></div>`}${this.prPat(t.pat, t.pmax)}`;
  },
  // la cifra da cui parte il pulsante: sotto la sua richiesta la prima volta, poi a metà strada
  prStart(tid, p, maxS) {
    const t = presTalk(tid, p), b = presBase(p, tid);
    return Math.min(maxS, t.last == null ? Math.max(salMin(tid), rs(b * 0.92, tid)) : Math.max(r2(t.last + presStep(tid)), rs((t.last + (t.ask ?? b * 1.15)) / 2, tid)));
  },
  // accettare la sua richiesta: firma sempre, se il club può permetterselo
  prTake(tid, p, go) {
    const a = presAskAt(presTalk(tid, p), tid, this.presY); if (a == null) return '';
    const no = presCantPay(tid, p, a);
    return `<button class="btn" id="pr-accept" ${no ? 'disabled' : ''} onclick="${go}(${tid},${p.id},${a})">Accetta la sua richiesta: ${fmtM(a)}</button>${no ? `<p class="mu">${esc(no)}</p>` : ''}`;
  },
  prTalkHelp: () => qh('Lui parte alto: di solito si accontenta di meno. Ogni volta che rifiuta la tua offerta perde un po\' di pazienza, ma se ti avvicini scende anche lui. Se accetti la sua richiesta firma di sicuro. Con un\'offerta offensiva la pazienza finisce in fretta, e quando è finita si alza dal tavolo.', 'Come funziona la trattativa'),
  // quanto spazio resta dopo la firma, prima di decidere
  prAfter(tid, p, sal) {
    const room = r2(presRoom(tid) - (p.team === tid ? sal - p.salary : sal)), no = presCantPay(tid, p, sal);
    return `<div class="ln mu"><span>Spazio libero dopo la firma</span><b>${room > 0 ? fmtM(room) : 'niente'}</b></div>${no ? `<p class="bad">${esc(no)}</p>` : ''}`;
  },
  presOut(pid) { this.presP = pid; this.presGo('out'); },
  prCliHead: p => `<div class="rowp"><div class="pr-av">${avatarSVG(p, 62)}</div><div><h3>${esc(p.name)}</h3><p class="mu">${p.pos} · ${p.age} anni · valutazione ${p.ovr}<br>${p.team == null ? 'Svincolato' : esc(teamName(teamOf(p)))} · tuo cliente, rapporto ${Math.round(p.morale)}</p></div></div>`,
  prCli(tid, p) {
    const mine = p.team === tid, t = S.teams[tid], no = presCliWhy(p, tid), swap = !no && presCliSwap(p, tid), [fit, why] = teamFit(p, tid, marketValue(p, tid));
    const head = `<div class="bx">${this.prCliHead(p)}<p class="mu">${mine ? `${fmtM(p.salary)} l'anno, ${p.years === 1 ? 'scade in estate' : `ancora ${p.years} anni`} · ${roleTxt(p, tid)}` : `Ruolo da voi: ${roleTxt(p, tid)}`}</p><p class="mu">Per lui conta <b>${PREFS[prefOf(p)][1]}</b>. ${fitIcon(fit)} Da voi: ${esc(why)}</p></div>`;
    const bye = `<div class="two">${mine ? `<button class="btn bad" id="pr-send" onclick="UI.presOut(${p.id})">Mandalo via</button>` : ''}<button class="btn" onclick="UI.player(${p.id})">Apri la scheda</button></div>`;
    if (no) return `${head}<div class="bx mu">${esc(no)}</div>${bye}`;
    if (swap) return `${head}<div class="bx"><h3>Serve uno scambio</h3><p>È sotto contratto con i ${esc(teamName(teamOf(p)))}: per portarlo da voi bisogna dargli qualcuno in cambio. Lo stipendio resta quello che ha, ${fmtM(p.salary)} l'anno.</p><button class="btn primary" id="pr-swap" onclick="UI.tradeModal(${p.id},${tid})">Prepara lo scambio</button></div>${bye}`;
    if (!presCanTry(p)) return `${head}<div class="bx mu">Ha appena detto no: ci sta ripensando. Riprova tra una settimana o due.</div>${bye}`;
    const ask = presAsk(p, tid), maxS = mine ? Math.max(ask, p.salary + presRoom(tid)) : Math.max(presRoom(tid), salMin(tid));
    if (this.presY == null) this.presY = presTalk(tid, p).lastY || presYears(p);
    if (this.presS == null) this.presS = this.prStart(tid, p, maxS);
    setTimeout(() => { const el = document.getElementById('pr-sal'); if (el) { el.addEventListener('input', () => this.prCliShow(tid, p.id)); this.prCliShow(tid, p.id); } });
    return `${head}
      <div class="bx"><h3>${mine ? 'Trattate il rinnovo' : 'Trattate lo stipendio'}</h3><div id="pr-tb">${this.prTable(tid, p)}</div>${salStepper('pr-sal', this.presS, tid, maxS)}
        <div class="pv-chips" id="pr-yrs">${[1, 2, 3].map(n => `<button class="${n === this.presY ? 'on' : ''}" onclick="UI.presY=${n};UI.prCliShow(${tid},${p.id})">${n} ann${n > 1 ? 'i' : 'o'}</button>`).join('')}</div>
</div>
      <div id="pr-live">${this.prCliLive(tid, p, Math.min(this.presS, maxS))}</div>
      <button class="btn primary" id="pr-offer" onclick="UI.presCliMake(${tid},${p.id})">${mine ? 'Proponi il rinnovo' : 'Proponi'}</button><div id="pr-tk">${this.prTake(tid, p, 'UI.presCliMake')}</div>${this.prTalkHelp()}${bye}`;
  },
  // la parte che cambia mentre scegli la cifra
  prCliLive(tid, p, sal) {
    const T = presTalk(tid, p), v = presOdds(p, tid, sal, this.presY), mv = marketValue(p, tid), over = presOver(p, tid, sal), r = pres(tid), q = sal / mv, n = esc(p.name.split(' ')[0]), [fit] = teamFit(p, tid, sal), pc = Math.round(v * 100);
    const say = q >= 1.5 ? 'Presidente, dove firmo? Offro io la cena.' : v >= 0.8 ? 'Per me va bene. Dov\'è la penna?' : fit <= -0.3 && v < 0.6 ? 'Con tutto il rispetto, non è la squadra che sognavo.' : v >= 0.55 ? 'Si può fare. Ne parlo a casa e ti dico.' : v >= 0.25 ? 'Pensavo che tra noi ci fosse più confidenza.' : 'Scusa, ma da che parte stai?';
    return `${T.say ? '' : `<div class="say"><b>${n}:</b> "${say}"</div>`}
      <div class="bx"><div class="ln"><span>Dice sì subito</span><b class="d big ${v >= 0.6 ? 'good' : v < 0.35 ? 'bad' : ''}" id="pr-odds">${pc}%</b></div>${this.prBar(pc, v >= 0.6 ? '#2e9e57' : v >= 0.35 ? '#e0962a' : '#d2553f')}<p class="mu">${v <= 0 ? TALK_SAME : v >= 1 ? 'È quello che chiede: firma di sicuro.' : sal < presBase(p, tid) * TALK_CHEAP ? 'È un\'offerta offensiva: se dice no il rapporto cala, e rischi di chiudere il discorso per quest\'anno.' : T.pat <= 1 ? 'È l\'ultima possibilità: se dice no si alza dal tavolo e il rapporto cala.' : 'Se dice no, risponde con la sua cifra.'}</p></div>
      <div class="two2"><div class="ag"><small>Da procuratore incassi</small><b>${fmt$(sal * 1e6 * p.comm / 100)}</b><small>l'anno</small></div><div class="pz1"><small>Il club paga</small><b>${fmtM(sal)}</b><small>l'anno, vale circa ${fmtM(mv)}</small></div></div>
      <div class="bx">${this.prAfter(tid, p, sal)}</div>
      ${over ? `<div class="bx pr-warn"><h3>La curva mormora</h3><p>È molto più di quello che vale, ed è un tuo cliente. I tifosi se ne accorgeranno: umore da ${Math.round(r.fans)} a circa ${Math.max(0, Math.round(r.fans - over))}.</p></div>` : ''}`;
  },
  prCliShow(tid, pid) {
    const o = document.getElementById('pr-live'); if (!o) return;
    this.presS = salRead('pr-sal', tid); o.innerHTML = this.prCliLive(tid, P(pid), this.presS); this.prTalkShow(tid, P(pid), 'UI.presCliMake');
    document.querySelectorAll('#pr-yrs button').forEach((b, i) => b.classList.toggle('on', i + 1 === this.presY));
  },
  prTalkShow(tid, p, go) { const a = document.getElementById('pr-tb'), b = document.getElementById('pr-tk'); if (a) a.innerHTML = this.prTable(tid, p); if (b) b.innerHTML = this.prTake(tid, p, go); },
  presCliMake(tid, pid, sal) { const r = presCliOffer(tid, pid, sal || salRead('pr-sal', tid), this.presY); if (r.done) { this.presS = null; if (!r.talk) this.presY = null; if (r.type === 'good') { this.presV = 'ros'; window.scrollTo(0, 0); } } this.presDo(r); },
  // mandarlo via: le squadre che lo vogliono, cosa incassa il club e cosa ne pensa lui
  prOut(tid, p) {
    const eu = isEuT(S.teams[tid]), L = presSendTeams(p, tid), few = rosterOf(tid).length <= presMin(tid), now = Math.round(p.morale), c = Math.max(0, presCutCost(p)), free = clamp(p.morale - presSendHit(p, null), 0, 100);
    const rel = (a, l) => `Rapporto ${now} → ${Math.round(a)}${l ? `, ${Math.round(l * 100)}% che cambi agenzia` : ''}.`;
    const none = p.presIn === S.season ? 'È arrivato quest\'anno: fino alla prossima estate nessuno ve lo compra.' : p.salary > marketValue(p, tid) * 1.25 ? 'Con lo stipendio che prende non lo vuole nessuno.' : 'In questo momento nessuna squadra può prenderlo.';
    return `<h2 class="pg">Mandarlo via</h2><p class="pg-sub">${eu ? 'Se lo vendi si offende, ma quanto dipende dalla squadra. In prestito no.' : 'Si offende comunque. Quanto, dipende da dove lo mandi.'}</p><div class="bx">${this.prCliHead(p)}</div>
      ${eu ? this.prSell(tid, p) + this.prBidsOf(tid, p) : ''}
      ${few ? eu ? '' : '<div class="bx mu">Siete già in pochi: prima prendi qualcuno.</div>' : `${eu ? '' : L.map(o => `<div class="bx pr-to"><div class="ln"><h3>${esc(teamName(o.t))}</h3></div>${this.prRoomTo(tid, presRoom(tid, { sale: o.fee, free: p.salary }), 'Se parte')}<div><span class="ptag ${o.cls === 'good' ? 'g' : o.cls === 'bad' ? 'r' : ''}">${o.word}</span></div><p class="mu">${esc(o.why[0].toUpperCase() + o.why.slice(1))}. ${rel(o.after, o.leave)}</p><button class="btn" onclick="UI.presSendGo(${tid},${p.id},${o.t.id})">Mandalo qui</button></div>`).join('') || (eu ? '' : `<div class="bx mu">${none}</div>`)}
      ${!isEuT(S.teams[tid]) && !tradeWhyNot(p) ? `<div class="bx"><h3>Oppure uno scambio</h3><p class="mu">In cambio arriva un altro giocatore. Anche qui conta quanto gli piace la squadra nuova.</p><button class="btn" onclick="UI.tradeModal(${p.id})">Cerca uno scambio</button></div>` : ''}
      <div class="bx"><h3>Risolvi il contratto</h3>${this.prRoomTo(tid, presRoom(tid, { cut: c, free: p.salary }), 'Se parte')}<p class="mu">Il club gli paga la buonuscita e lui è libero. ${rel(free, presLeave(free))}</p><button class="btn bad" id="pr-free" onclick="UI.presSendGo(${tid},${p.id},null)">Risolvi il contratto</button></div>`}`;
  },
  // vendere o prestare, come in Europa: si mette sul mercato e si aspettano le offerte
  prSell(tid, p) {
    const l = presListed(tid, p.id), no = presListWhy(tid, p), sell = p.presIn === S.season ? 'È arrivato quest\'anno: si può vendere dalla prossima estate.' : '', loan = presLoanWhy(p, tid), n = (pres(tid).bids || []).filter(b => b.pid === p.id).length;
    if (l) return `<div class="bx pr-sell"><h3>${l.k === 'loan' ? 'Cerca una squadra in prestito' : 'È sul mercato'}</h3><p class="mu">${n ? `${n} offert${n > 1 ? 'e' : 'a'}: rispondi dal Mercato della squadra.` : 'Le offerte arrivano nelle prossime settimane.'}</p><div class="two">${n ? `<button class="btn primary" onclick="UI.closeModal();UI.presGo('mkt',${tid})">Guarda le offerte</button>` : ''}<button class="btn" id="pr-unlist" onclick="UI.closeModal();UI.presDo(presList(${tid},${p.id},null))">Toglilo dal mercato</button></div></div>`;
    if (no) return `<div class="bx pr-sell"><h3>Sul mercato</h3><p class="mu">${no}</p></div>`;
    return `<div class="bx pr-sell"><h3>Sul mercato</h3><p class="mu">Gli altri club sanno che può partire e, se lo vogliono, fanno un'offerta. Se parte si libera spazio salariale.</p>
      <button class="btn primary" id="pr-list" ${sell ? 'disabled' : ''} onclick="UI.closeModal();UI.presDo(presList(${tid},${p.id},'sell'))">Mettilo in vendita</button>${sell ? `<p class="mu">${sell}</p>` : ''}
      ${p.age <= LOAN_AGE ? `<button class="btn" id="pr-loan" ${loan ? 'disabled' : ''} onclick="UI.closeModal();UI.presDo(presList(${tid},${p.id},'loan'))">Mandalo in prestito a giocare</button><p class="mu">${loan || 'Resta vostro, lo stipendio lo paga chi lo prende e a fine stagione torna.'}</p>` : ''}</div>`;
  },
  prBidsOf(tid, p) { const r = pres(tid), n = (r.bids || []).filter(b => b.pid === p.id).length; return n && !presListed(tid, p.id) ? `<button class="btn primary" onclick="UI.presGo('mkt',${tid})">Guarda ${n > 1 ? 'le offerte' : 'l\'offerta'}</button>` : ''; },
  presSendGo(tid, pid, to) {
    const p = P(pid), o = to != null ? S.teams[to] : null;
    this.openModal(`<h3>${o ? `${esc(p.name)} ai ${esc(teamName(o))}?` : `Lasciare libero ${esc(p.name)}?`}</h3><p>Non si torna indietro: fino alla prossima estate non potrà tornare da voi.</p>
      <div class="actions"><button class="btn primary" id="pr-ok" onclick="UI.closeModal();UI.presSendOk(${tid},${pid},${to})">${o ? 'Sì, mandalo' : 'Sì, lascialo libero'}</button><button class="btn" onclick="UI.closeModal()">Ci ripenso</button></div>`);
  },
  presSendOk(tid, pid, to) { const r = presSend(tid, pid, to); if (r.done) { this.presV = 'ros'; window.scrollTo(0, 0); } this.presDo(r); },
  prProp(tid, x) {
    const p = P(x.pid), y = x.xid != null ? P(x.xid) : null, left = x.exp - S.turn;
    const [tag, cls, yes, nope] = { sign: ['Da prendere', 'g', 'Sì, prendilo', 'No'], renew: ['Da rinnovare', 'g', 'Sì, rinnova', 'No'], sell: ['Da vendere', 'r', 'Va bene', 'Lui resta'], swap: ['Scambio', 'v', 'Sì, scambia', 'No'] }[x.k];
    if (x.k === 'swap') { // le due squadre sono già d'accordo: manca la tua firma
      const D = sxNew('pr', y.id, p.team, [p.id]);
      return `<div class="bx pr-prop sxx"><div class="ln"><span class="ptag ${cls}">${tag} con i ${esc(S.teams[p.team].name)}</span><span class="mu">${left <= 1 ? 'ultima settimana' : `ancora ${left} settimane`}</span></div>${this.sxSides(D, false)}${this.sxRows(D, null, '')}${this.sxRow('g', `I ${esc(S.teams[p.team].name)} hanno già detto di sì`, 'Se firmi, si fa.')}<p class="mu">"${x.say}"</p>
        <div class="two"><button class="btn primary pr-yes" onclick="UI.presDo(presAnswer(${tid},${x.id},true))">${yes}</button><button class="btn pr-no" onclick="UI.presDo(presAnswer(${tid},${x.id},false))">${nope}</button></div></div>`;
    }
    const row = q => `<button class="rowp tap" onclick="UI.player(${q.id})">${`<div class="pr-av">${avatarSVG(q, 62)}</div>`}<div><h3>${esc(q.name)}</h3><p class="mu">${q.pos} · ${q.age} anni · valutazione ${q.ovr}${q.team != null && q.team !== tid ? ` · ${esc(teamName(S.teams[q.team]))}` : ''}</p></div></button>`;
    const cost = x.k === 'sign' ? `${fmtM(x.sal)} l'anno per ${x.yrs === 1 ? 'un anno' : x.yrs + ' anni'}` : x.k === 'renew' ? `${fmtM(x.sal)} l'anno per ${x.yrs === 1 ? 'un anno' : x.yrs + ' anni'} (oggi ${fmtM(p.salary)})` : x.k === 'sell' ? `I ${esc(teamName(S.teams[x.to]))} lo comprano: spazio libero ${fmtM(presRoom(tid))} → ${fmtM(presRoom(tid, { sale: x.fee, free: p.salary }))}` : '';
    return `<div class="bx pr-prop"><div class="ln"><span class="ptag ${cls}">${tag}</span><span class="mu">${left <= 1 ? 'ultima settimana' : `ancora ${left} settimane`}</span></div>${row(p)}<p><b>${cost}</b></p><p class="mu">"${x.say}"</p>
      <div class="two"><button class="btn primary pr-yes" onclick="UI.presDo(presAnswer(${tid},${x.id},true))">${yes}</button><button class="btn pr-no" onclick="UI.presDo(presAnswer(${tid},${x.id},false))">${nope}</button></div></div>`;
  },
  // la scheda per trattare da presidente: comprare, rinnovare, lasciar andare
  presPlayer(tid, pid, keep) {
    if (isClient(P(pid))) return this.presCli(pid, tid);
    const p = P(pid), mine = p.team === tid, no = mine ? '' : presWhyNot(tid), canR = mine && p.years === 1 && presRenewOpen();
    const ask = presAsk(p, tid), yrs = presYears(p), eu = isEuT(S.teams[tid]);
    if (!keep) this.presY = presTalk(tid, p).lastY || yrs;
    const deal = (canR || !mine) && !no;
    const maxS = mine ? Math.max(ask, p.salary + presRoom(tid)) : Math.max(presRoom(tid), salMin(tid));
    this.openModal(`<div class="pr"><div class="rowp"><div class="pr-av">${avatarSVG(p, 62)}</div><div><h3>${esc(p.name)}</h3><p class="mu">${p.pos} · ${p.age} anni · valutazione ${p.ovr}, potenziale ${exact(p) ? p.pot : '~' + shownPot(p)}<br>${mine ? `${fmtM(p.salary)} l'anno, ${p.years === 1 ? 'scade in estate' : `ancora ${p.years} anni`}` : p.team != null ? esc(teamName(S.teams[p.team])) : 'Svincolato'}</p></div></div>
      ${p.injury ? `<p class="bad">${hurtTxt(p)}.</p>` : ''}<p class="mu">${mine ? roleTxt(p, tid) : `Da voi: ${roleTxt(p, tid)}`}</p>
      ${deal ? (presCanTry(p) ? `<div class="bx pr-tb"><h3>${mine ? 'Trattate il rinnovo' : 'Trattate lo stipendio'}</h3><div id="pr-tb">${this.prTable(tid, p)}</div>
        ${salStepper('pr-sal', this.prStart(tid, p, maxS), tid, maxS)}
        <div class="pv-chips" id="pr-yrs">${[1, 2, 3].map(n => `<button class="${n === this.presY ? 'on' : ''}" onclick="UI.presY=${n};UI.presOddsShow(${tid},${pid})">${n} ann${n > 1 ? 'i' : 'o'}</button>`).join('')}</div>
        <div class="ln"><span>Dice sì subito</span><b id="pr-odds"></b></div><div id="pr-after"></div>
        <button class="btn primary" id="pr-offer" onclick="UI.presMake(${tid},${pid})">${mine ? 'Proponi il rinnovo' : 'Fai la proposta'}</button><div id="pr-tk">${this.prTake(tid, p, 'UI.presMake')}</div>${this.prTalkHelp()}</div>` : '<p class="mu">Ha appena detto no: ci sta ripensando. Riprova tra una settimana o due.</p>')
      : !mine && no ? `<p class="mu">${no}</p>` : mine && p.years === 1 ? '<p class="mu">Il rinnovo si tratta durante la stagione.</p>' : ''}
      ${mine && eu ? this.prSell(tid, p) : mine ? `<div class="bx pr-sell"><h3>Scambialo</h3><p class="mu">${presTradeWhy(tid, p) || 'Lui parte e in cambio arriva qualcun altro: guarda chi potreste avere.'}</p>${presTradeWhy(tid, p) ? '' : `<button class="btn primary" id="pr-tr" onclick="UI.presSwapFor(${pid})">Guarda gli scambi</button>`}</div>` : ''}
      ${mine ? this.prRoomTo(tid, presRoom(tid, { cut: Math.max(0, presCutCost(p)), free: p.salary }), 'Se risolvi il contratto') : ''}<div class="actions">${mine ? `<button class="btn bad" id="pr-go" onclick="UI.closeModal();UI.presDo(presLetGo(${tid},${pid}))">Risolvi il contratto</button>` : ''}<button class="btn" onclick="UI.player(${pid})">Apri la scheda</button></div></div>`);
    const el = document.getElementById('pr-sal'); if (el) { el.addEventListener('input', () => this.presOddsShow(tid, pid)); this.presOddsShow(tid, pid); }
  },
  presOddsShow(tid, pid) {
    const o = document.getElementById('pr-odds'); if (!o) return;
    this.prTalkShow(tid, P(pid), 'UI.presMake');
    const v = presOdds(P(pid), tid, salRead('pr-sal', tid), this.presY), a = document.getElementById('pr-after'); if (a) a.innerHTML = this.prAfter(tid, P(pid), salRead('pr-sal', tid)); o.textContent = Math.round(v * 100) + '%'; o.className = v >= 0.6 ? 'good' : v < 0.35 ? 'bad' : '';
    document.querySelectorAll('#pr-yrs button').forEach((b, i) => b.classList.toggle('on', i + 1 === this.presY));
  },
  presMake(tid, pid, sal) { const r = presOffer(tid, pid, sal || salRead('pr-sal', tid), this.presY); if (r.done && !r.talk) this.closeModal(); this.presDo(r); if (r.talk) this.presPlayer(tid, pid, true); },
  prHall(tid) {
    const t = S.teams[tid], r = pres(tid), ref = presRef(t), lo = Math.max(2, Math.round(ref * 0.4)), hi = Math.round(ref * 2), a = (r.att || []).slice(-4).reverse();
    return `<h2 class="pg">Palazzetto</h2><p class="pg-sub">${nameNow(tid) ? hallName(tid) + ', ' : ''}${presSeats(tid).toLocaleString('it-IT', { useGrouping: 'always' })} posti a ${esc(t.city)}.</p>${this.hallChips(tid)}
      ${this.hallT === 'lav' ? this.prWorks(tid) : this.hallT === 'spo' ? this.prSpon(tid) : `<div class="bx"><div class="ln"><h3>Prezzo del biglietto</h3><b class="d big" id="pr-p">$${r.price}</b></div>
        <div class="pr-sl"><button type="button" class="btn" aria-label="Meno" onclick="UI.presPrice(${tid},pres(${tid}).price-1)">−</button><input type="range" id="pr-range" min="${lo}" max="${hi}" step="1" value="${r.price}" aria-label="Prezzo del biglietto" oninput="UI.presPrice(${tid},+this.value)" onchange="save()"><button type="button" class="btn" aria-label="Più" onclick="UI.presPrice(${tid},pres(${tid}).price+1)">+</button></div>
        <div class="ln mu"><span>popolare</span><span>da teatro</span></div></div>
      <div class="bx" id="pr-next">${this.prNext(tid)}</div>
      ${a.length ? `<div class="bx"><h3>Ultime in casa</h3>${a.map(x => `<div class="ln"><span>${esc(teamName(S.teams[x.opp]))} <small class="${x.win ? 'good' : 'bad'}">${x.us}-${x.them}</small></span><b>${x.n.toLocaleString('it-IT', { useGrouping: 'always' })} · ${fmt$(x.rev)}</b></div>`).join('')}</div>` : ''}`}`;
  },
  prNext(tid) {
    const r = pres(tid), n = presNext(tid, r.price), num = x => x.toLocaleString('it-IT', { useGrouping: 'always' }), f = Math.round(n.lo / n.cap * 60), m = Math.round(n.hi / n.cap * 60);
    return `<h3>${n.opp != null ? `Contro ${esc(teamName(S.teams[n.opp]))}` : 'Alla prossima in casa'}</h3>
      <div class="seats">${Array.from({ length: 60 }, (_, i) => `<i class="${i < f ? 'f' : i < m ? 'm' : ''}"></i>`).join('')}</div>
      <div class="ln"><span>Spettatori attesi</span><b>${n.lo >= n.cap ? 'tutto esaurito' : `${num(n.lo)}-${num(n.hi)}`}</b></div><div class="ln"><span>Incasso atteso</span><b class="good">${n.lo === n.hi ? fmt$(n.lo * r.price * lifeGate(tid)) : `${fmt$(n.lo * r.price * lifeGate(tid))}-${fmt$(n.hi * r.price * lifeGate(tid)).replace('$', '')}`}</b></div>
      <div class="ptags">${n.tags.map(([k, x]) => `<span class="ptag ${k}">${x}</span>`).join('')}</div>`;
  },
  presPrice(tid, v) {
    const r = pres(tid), i = document.getElementById('pr-range'); r.price = clamp(Math.round(v), +i.min, +i.max);
    i.value = r.price; document.getElementById('pr-p').textContent = '$' + r.price; document.getElementById('pr-next').innerHTML = this.prNext(tid);
    clearTimeout(this.presSv); this.presSv = setTimeout(save, 400);
  },
  prFans(tid) {
    const t = S.teams[tid], r = pres(tid), why = [...fanWhy(tid), ...(r.acts || []).map(a => [a.t, a.v])], sg = v => `${v > 0 ? '+' : '−'}${Math.abs(v)}`;
    return `<h2 class="pg">Tifosi e cassa</h2><p class="pg-sub">Dai cori per te agli striscioni contro di te.</p>
      <div class="bx"><div class="ln"><h3>${fanWord(r.fans)}</h3><b class="d big">${Math.round(r.fans)}</b></div>${this.prBar(r.fans, fanColor(r.fans))}<div class="ln mu"><span>"Vendi e vattene"</span><span>statua in piazza</span></div>
        ${why.length ? why.map(([x, v]) => `<div class="ln"><span>${esc(x)}</span><b class="${v > 0 ? 'good' : 'bad'}">${sg(v)}</b></div>`).join('') : '<p class="mu">Per ora ti studiano da lontano.</p>'}</div>
      <div class="bx"><div class="ln"><h3>Cassa del club</h3><b class="d big ${r.cash < 0 ? 'bad' : ''}">${fmt$(r.cash)}</b></div>
        ${r.last ? `<div class="ln"><span>Entrati la settimana scorsa</span><b class="good">+${fmt$(r.last.inc)}</b></div>${r.last.gate ? `<div class="ln mu"><span>di cui biglietti</span><span>${fmt$(r.last.gate)}</span></div>` : ''}<div class="ln"><span>Usciti la settimana scorsa</span><b class="bad">−${fmt$(r.last.out)}</b></div>` : ''}
        <div class="two"><button class="btn" id="pr-put" onclick="UI.presMoney(${tid},1)">Metti soldi tuoi</button><button class="btn bad" id="pr-take" onclick="UI.presMoney(${tid},0)" ${presMaxOut(tid) < 1000 ? 'disabled' : ''}>Preleva</button></div>
        <p class="mu">${presMaxOut(tid) < 1000 ? r.cash > presReserve(t) + 1000 ? 'I soldi delle vendite restano al club fino a fine stagione.' : `Sotto ${fmt$(presReserve(t))} non si preleva: servono per gli stipendi.` : 'Se prelevi, i tifosi lo vengono a sapere. Sempre.'}</p></div>`;
  },
  presMoney(tid, put) {
    const t = S.teams[tid], r = pres(tid), mx = Math.floor((put ? S.cash : presMaxOut(tid)) / 1000), st = isEuT(t) ? 25 : 1000;
    if (mx < 1) return toast(put ? 'In agenzia non ci sono soldi da spostare.' : 'Non c\'è niente da prelevare.', 'warn');
    this.openModal(`<div class="pr"><h3>${put ? 'Metti soldi nel club' : 'Preleva dal club'}</h3><p class="mu">In agenzia ${fmt$(S.cash)} · nel club ${fmt$(r.cash)}</p>
      ${stepper('pr-m', Math.min(mx, st * 4), st, 1, mx, 'k')}<p id="pr-mx" class="mu"></p>
      <div class="actions"><button class="btn primary" id="pr-ok" onclick="UI.presMove(${tid},${put})">${put ? 'Versa' : 'Preleva'}</button><button class="btn" onclick="UI.closeModal()">Annulla</button></div></div>`);
    const el = document.getElementById('pr-m'), f = () => { document.getElementById('pr-mx').textContent = put ? 'Con più soldi in cassa aumenta anche lo spazio salariale.' : `Umore dei tifosi ${Math.round(r.fans)} → ${Math.max(0, Math.round(r.fans + presOutHit(tid, +el.value * 1000)))}`; };
    el.addEventListener('input', f); f();
  },
  presMove(tid, put) { const m = Math.round(+document.getElementById('pr-m').value * 1000), r = put ? presPut(tid, m) : presTake(tid, m); if (r.done) this.closeModal(); this.presDo(r); },
};
