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

/* Gli allenatori. win: quanto migliora la squadra; young: fa crescere i ragazzi (o li frena); bias: a chi dà i minuti;
   mood: come sta con lui lo spogliatoio; fans: quanto piace ai tifosi; cost: stipendio rispetto alla media */
const COACHES = [
  { k: 'lavagnetta', n: 'Ettore Lavagnetta', win: 0.3, young: 0, bias: 0, mood: 0.2, fans: 0, cost: 1, tags: [['g', 'Uomo d\'ordine'], ['', 'Niente sorprese']], x: 'Disegna schemi anche sul tovagliolo del ristorante. Il cameriere ormai difende a zona.', look: ['#d9a878', 'short', 'mustache', '#8d8d8d'] },
  { k: 'vivaio', n: 'Pino Vivaio', win: -0.4, young: 1, bias: 1, mood: 0.3, fans: 2, cost: 0.95, tags: [['g', 'Fa crescere i giovani'], ['r', 'Lento a vincere']], x: 'Se hai meno di 23 anni giochi. Se ne hai 34, porti le borracce.', look: ['#e8bd96', 'short', 'none', '#bdbdbd'] },
  { k: 'urlovic', n: 'Dragan Urlovic', win: 1.6, young: 0, bias: 0, mood: -1.2, fans: 1, cost: 1.6, tags: [['g', 'Vince subito'], ['r', 'Litiga con tutti']], x: 'Ha portato tre squadre al titolo e quattro giocatori dallo psicologo.', look: ['#d9a878', 'buzz', 'full', '#cfcfcf'] },
  { k: 'usato', n: 'Sandro Usatosicuro', win: 0.4, young: -1, bias: -1, mood: 1, fans: 0, cost: 0.8, tags: [['g', 'Spogliatoio unito'], ['r', 'Solo veterani']], x: 'I ragazzi li fa giocare volentieri. Al torneo di briscola.', look: ['#c68642', 'bald', 'goatee', '#9a9a9a'] },
  { k: 'zona', n: 'Gino Zonamista', win: 1, young: 0, bias: 0, mood: 0, fans: -5, cost: 1.1, tags: [['g', 'Difesa di ferro'], ['r', 'Partite noiose']], x: 'Il suo capolavoro è un 48 a 45. In curva qualcuno ha portato un libro.', look: ['#e8bd96', 'bald', 'mustache', '#7d7d7d'] },
  { k: 'contropiede', n: 'Mike Contropiede', win: -0.1, young: 0.4, bias: 0, mood: 0.5, fans: 7, cost: 1.05, tags: [['g', 'Partite spettacolari'], ['r', 'Difesa facoltativa']], x: 'Per lui la difesa è il tempo che passa tra due attacchi.', look: ['#7a4a2a', 'short', 'goatee', '#5a5a5a'] },
  { k: 'cronometro', n: 'Aleksandar Cronometrov', win: 1.1, young: 0, bias: 0, mood: -0.6, fans: 0, cost: 1.2, tags: [['g', 'Preciso al secondo'], ['r', 'Sveglia alle cinque']], x: 'L\'allenamento comincia alle sette. Chi arriva alle sette è in ritardo.', look: ['#e8bd96', 'short', 'full', '#a8a8a8'] },
  { k: 'pacca', n: 'Tonino Pacca', win: -0.3, young: 0.3, bias: 0, mood: 1.6, fans: 3, cost: 0.75, tags: [['g', 'Lo adorano tutti'], ['r', 'Non sgrida nessuno']], x: 'Dopo ogni sconfitta offre il gelato. Ultimamente ne mangiano parecchio.', look: ['#d9a878', 'wavy', 'full', '#c9c9c9'] },
  { k: 'bozza', n: 'Luca Primabozza', win: -0.5, young: 0.7, bias: 0.5, mood: 0.4, fans: 0, cost: 0.45, tags: [['g', 'Costa poco'], ['r', 'Prima esperienza']], x: 'Ha 31 anni, un portatile pieno di statistiche e la cravatta di suo padre.', look: ['#e8bd96', 'wavy', 'stubble', '#3b2a1a'] },
  { k: 'gloria', n: 'Rocco Bacheca', win: 0.1, young: 0, bias: -0.4, mood: 0.2, fans: 6, cost: 1, tags: [['g', 'Idolo della curva'], ['', 'Ex campione']], x: 'Racconta sempre la stessa finale. A ogni racconto segna due punti in più.', look: ['#8d5524', 'buzz', 'goatee', '#8a8a8a'] },
];
const COACH_VICE = { k: 'vice', n: 'Il vice allenatore', win: -0.8, young: 0, bias: 0, mood: 0, fans: -2, cost: 0.2, tags: [['r', 'Solo per ora']], x: 'Fino a ieri portava i coni. Oggi porta la squadra, e i coni.', look: ['#c68642', 'short', 'stubble', '#2a2a2a'] };
const coachDef = k => COACHES.find(c => c.k === k) || COACH_VICE;
const coachSal = (t, k) => presRnd(presVal(t) * PRES_COACH * coachDef(k).cost);
// settimane passate dall'inizio dell'annata (30 in tutto)
const yearWeek = () => S.phase === 'fa' ? S.week : S.phase === 'reg' ? FA_WEEKS + S.week : S.phase === 'po' ? TURNS_PER_YEAR - 1 : TURNS_PER_YEAR;
const presCoach = tid => tid != null && presOn(tid) && S.pres && S.pres[tid] ? coachDef(S.pres[tid].coach.k) : null;
const presBoost = tid => { const c = presCoach(tid); return c ? c.win : 0; };
// a chi dà i minuti l'allenatore: null se come tutti, cioè al più forte
function presCmp(tid) {
  const c = presCoach(tid); if (!c || !c.bias) return null;
  const v = p => p.ovr + (p.age <= 23 ? 4 * c.bias : p.age >= 31 ? -3 * c.bias : 0);
  return (a, b) => v(b) - v(a) || a.id - b.id;
}
const presGrow = p => { const c = presCoach(p.team); return !c || !c.young || p.age > 23 ? 0 : chance(Math.abs(c.young) * 0.6) ? Math.sign(c.young) : 0; };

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
  r.other = Math.max(V * 0.1, r.payRef * 1e6 + V * (PRES_COACH + PRES_RUN + PRES_GAIN) - home * presCap(t) * PRES_FILL * presRef(t));
  if (isEuT(t)) t.budget = r2(Math.max(r.payRef * 1.05, S.phase === 'fa' ? 0 : t.budget || 0));
}
function presCands(tid) {
  const r = S.pres[tid];
  r.cands = shuffle(COACHES.filter(c => c.k !== r.coach.k && !(r.gone || []).includes(c.k))).slice(0, 3).map(c => c.k);
  r.candT = S.turn;
}
const presReserve = t => presRnd(presVal(t) * PRES_RESERVE);
// quanto si può ancora spendere in stipendi: in Europa il budget più metà di quello che c'è in cassa oltre la riserva
function presRoom(tid) {
  const t = S.teams[tid], r = pres(tid);
  if (r.cash < 0) return 0;
  if (!isEuT(t)) { const pr = payroll(tid); return CAP - pr >= MIN_SAL ? r2(CAP - pr) : pr < CAP + 25 ? MID_LEVEL : MIN_SAL; }
  return Math.max(0, r2((t.budget || 4) + Math.max(0, r.cash - presReserve(t)) / 2e6 - payroll(tid)));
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
  return { v: PRES_FILL + (r.fans - 55) * 0.006 + o + form + r.day[1] - 0.62 * (price / presRef(t) - 1), o, form };
}
// la prossima partita in casa: quanta gente ci si aspetta e perché
function presNext(tid, price) {
  const t = S.teams[tid], r = pres(tid), g = S.phase === 'reg' && S.nextRound && S.nextRound[tid], opp = g && g.home ? g.opp : null;
  const cap = presCap(t), f = presFill(tid, opp, price);
  const at = k => Math.round(clamp(f.v + k, 0.08, 1) * cap / 50) * 50;
  const lo = at(-0.05), hi = at(0.05), q = price / presRef(t), tags = [];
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
      if (!g.home) continue;
      r.paid = r.price;
      const n = Math.round(clamp(presFill(tid, g.opp, r.price).v + gauss() * 0.035, 0.08, 1) * presCap(t));
      r.gate += n * r.price;
      r.att = [...(r.att || []), { opp: g.opp, n, rev: n * r.price, win: g.win, us: g.us, them: g.them }].slice(-8);
      if (n >= presCap(t) * 0.99) r.full = (r.full || 0) + 1;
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
    const cheap = Math.max(0, r.payRef * 0.95 - payroll(tid)) * 1.2e6;
    const inc = Math.max(0, r.other * (1 + (r.fans - 55) / 400) - cheap) / TURNS_PER_YEAR + (r.gate || 0);
    const out = (payroll(tid) * 1e6 + r.coach.sal + presVal(t) * PRES_RUN) / TURNS_PER_YEAR;
    r.last = { inc: Math.round(inc), out: Math.round(out), gate: r.gate || 0 };
    r.cash = Math.round(r.cash + inc - out); r.gate = 0;
    r.fans = clamp(r1(r.fans + (fanTarget(tid) - r.fans) * 0.1), 0, 100);
    r.acts = (r.acts || []).filter(a => S.turn - a.turn < 6);
    r.day = pick(PRES_DAYS);
    const mood = coachDef(r.coach.k).mood;
    if (mood) for (const p of clients()) if (p.team === tid) p.morale = clamp(Math.round(p.morale + mood), 0, 100);
    if (r.fans < 20 && S.phase === 'reg') { changeRep(-0.2); if (chance(0.25)) addNews(`📢 Striscione in curva dei ${esc(teamName(t))}: "Presidente, vendi e vattene".`, 'bad'); }
    // il contratto dell'allenatore scade con la stagione: se non decidi, resta un altro anno
    if (S.phase === 'fa' && r.coach.k !== 'vice' && r.coach.until < S.season) { r.coach.until = S.season; addNews(`📋 ${esc(coachDef(r.coach.k).n)} resta sulla panchina dei ${esc(teamName(t))} per un altro anno.`); }
    if (S.turn - r.candT >= 8) presCands(tid);
    presRed(tid);
    r.props = r.props.filter(x => x.exp > S.turn && presPropOk(tid, x) && !(x.sal && presCantPay(tid, P(x.pid), x.sal)));
    if (r.mode === 'ds') presPropose(tid);
  }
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
const presFee = p => p.team == null ? 0 : Math.round(p.salary * p.years * 350) * 1000; // la clausola per prenderlo da un altro club europeo
// quanto chiede un giocatore per venire da te: il suo valore, più o meno secondo la squadra e quello che cerca
function presAsk(p, tid) {
  const t = S.teams[tid], r = pres(tid), pr = prefOf(p), g = t.w + t.l;
  let k = 1.06;
  if (pr === 'vincere' && g > 5) k -= (winPct(t) - 0.5) * 0.3;
  if (pr === 'citta') k -= (t.market - 0.5) * 0.15;
  if (pr === 'soldi') k += 0.06;
  if (r.fans >= 70) k -= 0.04; else if (r.fans < 35) k += 0.06;
  if (p.team != null && p.team !== tid) k += 0.08;
  if (p.team === tid && coachDef(r.coach.k).mood > 0.8) k -= 0.04;
  return clamp(rs(marketValue(p, tid) * k, tid), salMin(tid), salMax(tid));
}
const presYears = p => p.age >= 33 ? 1 : p.age >= 30 ? 2 : p.age <= 23 ? 3 : 2;
// quanto è probabile che dica sì: è la percentuale vera
function presOdds(p, tid, sal, yrs) {
  const x = (sal / presAsk(p, tid) - 1) * 14 + 1.5 - Math.abs(yrs - presYears(p)) * 0.5;
  return sal >= salMax(tid) - 0.001 ? Math.max(0.8, 1 / (1 + Math.exp(-x))) : clamp(1 / (1 + Math.exp(-x)), 0.01, 0.97);
}
// chi si può prendere: svincolati e, in Europa, giocatori di altri club pagando la clausola
function presTargets(tid) {
  const eu = isEuT(S.teams[tid]);
  if (!tMktOpen(tid)) return [];
  const top = rosterOf(tid).map(p => p.ovr).sort((a, b) => b - a)[2] || 60, room = presRoom(tid), cash = pres(tid).cash;
  return Object.values(S.players).filter(p => {
    if (p.school || p.retired || isClient(p) || p.team === tid || p.injury > 8) return false;
    if (!eu) return p.team == null && p.ovr >= LG_FLOOR - 2 && !p.euLoyal;
    if (p.team == null) return p.ovr >= EU_FLOOR && (p.ovr < EU_CEIL + 2 || p.euLoyal);
    return isEuT(S.teams[p.team]) && !presOn(p.team) && !p.euLoyal && p.ovr <= top + 2 && p.ovr < EU_CEIL + 4 && presFee(p) <= Math.max(0, cash);
  }).map(p => ({ p, ask: presAsk(p, tid), f: p.ovr >= 54 ? dirFit(p, tid)[0] : -1 })).filter(x => x.ask <= Math.max(room, salMin(tid)) + 0.001)
    .sort((a, b) => (b.p.ovr + b.f * 9 - (b.p.team != null ? 2 : 0)) - (a.p.ovr + a.f * 9 - (a.p.team != null ? 2 : 0)));
}
const presExpiring = tid => rosterOf(tid).filter(p => p.years === 1).sort(rotCmp);
const presRenewOpen = () => S.phase === 'reg' || S.phase === 'po';
// perché non si può prendere nessuno adesso (vuoto se si può)
function presWhyNot(tid) {
  if (pres(tid).cash < 0) return 'La cassa del club è in rosso: prima si pagano i debiti.';
  if (!tMktOpen(tid)) return isEuT(S.teams[tid]) ? `Il mercato europeo ha chiuso dopo la ${EU_REG_WEEKS}ª settimana: riapre in estate.` : `Il mercato ha chiuso dopo la ${SV_REG_WEEKS}ª settimana: riapre in estate.`;
  if (rosterOf(tid).length >= presMax(tid)) return 'La rosa è piena: prima lascia andare qualcuno.';
  return '';
}
// perché il club non può permettersi questa firma (vuoto se può): si controlla prima di chiedere al giocatore, mai dopo il suo sì
function presCantPay(tid, p, sal) {
  if (p.team === tid) return isEuT(S.teams[tid]) && sal - p.salary > presRoom(tid) + 0.001 ? 'L\'aumento non sta nei conti del club.' : '';
  if (pres(tid).cash < presFee(p)) return `La clausola costa ${fmt$(presFee(p))} e in cassa non ci sono.`;
  return sal > Math.max(presRoom(tid), salMin(tid)) + 0.001 ? 'Non c\'è abbastanza spazio per il suo stipendio.' : '';
}
function presSign(tid, p, sal, yrs) {
  const r = pres(tid), renew = p.team === tid, fee = renew ? 0 : presFee(p), from = p.team;
  const no = (!renew && presWhyNot(tid)) || presCantPay(tid, p, sal); if (no) return { msg: no, type: 'warn' };
  r.cash -= fee;
  const cli = isClient(p); // per i clienti la notizia della firma la dà già signContract
  signContract(p, tid, sal, yrs);
  if (!renew) {
    p.presIn = S.season;
    const nice = p.ovr >= (isEuT(S.teams[tid]) ? 67 : 80);
    if (nice) fanAct(tid, `È arrivato ${p.name}`, 4);
    if (!cli) addNews(`✍️ I tuoi ${esc(teamName(S.teams[tid]))} prendono <b>${esc(p.name)}</b>${from != null ? ` dal ${esc(teamName(S.teams[from]))} pagando ${fmt$(fee)} di clausola` : ''}: ${fmtM(p.salary)} × ${yrs} ann${yrs > 1 ? 'i' : 'o'}.`, 'good');
  } else if (!cli) addNews(`✍️ <b>${esc(p.name)}</b> rinnova con i tuoi ${esc(teamName(S.teams[tid]))}: ${fmtM(p.salary)} per altri ${yrs === 1 ? '12 mesi' : yrs + ' anni'}.`, 'good');
  r.props = r.props.filter(x => x.pid !== p.id);
  return { msg: renew ? `${p.name} resta con voi.` : `${p.name} è dei vostri!`, type: 'good', done: true };
}
// proposta fatta da te: può dire no, e allora ci riprovi tra due settimane
const presCanTry = p => p.presT == null || S.turn - p.presT >= 2;
function presOffer(tid, pid, sal, yrs) {
  const p = P(pid);
  if (!presCanTry(p)) return { msg: `${p.name} ci sta ancora pensando: riprova la prossima settimana.`, type: 'warn' };
  const no = (p.team !== tid && presWhyNot(tid)) || presCantPay(tid, p, sal); if (no) return { msg: no, type: 'warn' };
  if (chance(presOdds(p, tid, sal, yrs))) return presSign(tid, p, sal, yrs);
  p.presT = S.turn; save();
  return { msg: pick([`${p.name} ha detto no. Per iscritto, con la faccina triste.`, `${p.name} vuole di più. Il suo agente ha riso.`, `${p.name} ringrazia e prende tempo.`]), type: 'bad', done: true };
}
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
  if (p.presOut === S.season) return 'Quest\'anno l\'hai mandato via: fino alla prossima estate non torna.';
  if (eu && !euReach(p)) return 'Un campione così in Europa ci viene solo se lo desidera lui.';
  if (eu && p.team != null && !isEuT(S.teams[p.team])) return 'È sotto contratto in America: può arrivare quando il contratto scade, o se rescinde dalla sua scheda.';
  if (!eu && p.euOnly === S.season) return 'Ha appena rescisso per tornare in Europa.';
  if (!eu && p.ovr < LG_FLOOR - 2 && !(p.age <= 22 && p.ovr >= ROOKIE_FLOOR)) return 'Per la lega americana non è ancora pronto.';
  if (presCliSwap(p, tid)) return tradeWhyNot(p);
  if (presNoMore(p)) return presNoMore(p);
  const no = presWhyNot(tid); if (no) return no;
  if (p.morale < PRES_TRUST) return 'Il vostro rapporto è ai minimi: da te, adesso, non firmerebbe nemmeno un autografo.';
  if (presFee(p) > r.cash) return `Il suo club vuole ${fmt$(presFee(p))} e nella cassa del club ce ne sono ${fmt$(r.cash)}.`;
  return '';
}
// quanto è probabile che un tuo cliente dica sì: è la percentuale vera
function presCliOdds(p, tid, sal, yrs) {
  const fit = prefOf(p) === 'soldi' ? 0 : teamFit(p, tid, sal)[0];
  const v = 1 / (1 + Math.exp(-((sal / presAsk(p, tid) - 1) * 14 + 1.5 - Math.abs(yrs - presYears(p)) * 0.5 + fit * 1.2 + (p.morale - 60) / 60)));
  return clamp(sal >= salMax(tid) - 0.001 && fit > -0.3 ? Math.max(0.8, v) : v, 0.01, fit <= -0.7 ? 0.75 : 0.97);
}
// quanto si arrabbiano i tifosi se lo paghi molto più di quello che vale
function presOver(p, tid, sal) {
  const q = sal / marketValue(p, tid);
  return q <= 1.2 ? 0 : clamp(Math.round((q - 1) * 10 * clamp(sal / (presPayRef(S.teams[tid]) / 11), 0.5, 1.3)), 1, 20);
}
function presCliOffer(tid, pid, sal, yrs) {
  const p = P(pid), no = presCliWhy(p, tid) || (presCliSwap(p, tid) ? '' : presCantPay(tid, p, sal));
  if (!isClient(p) || presCliSwap(p, tid)) return { msg: 'Per lui serve un\'altra strada.', type: 'warn' };
  if (no) return { msg: no, type: 'warn' };
  if (!presCanTry(p)) return { msg: `${p.name} ci sta ancora pensando: riprova tra una settimana o due.`, type: 'warn' };
  if (chance(presCliOdds(p, tid, sal, yrs))) {
    const v = presOver(p, tid, sal), res = presSign(tid, p, sal, yrs);
    if (!res.done) return res;
    p.over = v ? { tid, v } : null;
    if (v) fanAct(tid, `Hai strapagato ${p.name}`, -v);
    return res;
  }
  p.presT = S.turn; const cheap = sal < presAsk(p, tid) * 0.75, hit = cheap ? 8 : 4;
  p.presNoN = (p.presNoS === S.season ? p.presNoN : 0) + (cheap ? 2 : 1); p.presNoS = S.season;
  p.morale = clamp(p.morale - hit, 0, 100);
  return { msg: cheap ? `${p.name} ha letto la cifra due volte, poi ha chiesto se era lo stipendio o il rimborso benzina. Per quest'anno il discorso è chiuso.` : `${p.name} dice no, e ci è rimasto un po' male: il rapporto cala.`, type: 'bad', done: true };
}
/* Mandarlo via: si offende sempre, ma se la squadra nuova gli piace il danno è piccolo. */
const SEND_HIT = [[0.6, 6], [0.2, 12], [-0.3, 21], [-9, 38]], SEND_FREE = 42;
// chi era già scontento da voi se la prende meno
const presSendHit = (p, f) => { const h = p.team != null && happiness(p), k = h && h.tot < -0.35 ? 0.6 : 1; return Math.round((f == null ? SEND_FREE : SEND_HIT.find(x => f >= x[0])[1]) * k); };
const presLeave = m => m >= 40 ? 0 : clamp(0.15 + (40 - m) / 60, 0, 0.85); // con un rapporto così può cambiare agenzia
// le squadre che lo prenderebbero con il contratto che ha, quanto pagano al club e cosa ne pensa lui
function presSendTeams(p, tid) {
  const eu = isEuT(S.teams[tid]);
  const pool = eu ? presBuyers(p, tid) : tradeOpen() && p.presIn !== S.season ? LT().filter(t => t.id !== tid && !presOn(t.id) && rosterOf(t.id).length < 15 && capFree(t.id) >= p.salary) : [];
  const all = pool.map(t => ({ t, mv: marketValue(p, t.id), d: dirFit(p, t.id)[0] })).filter(x => p.salary <= x.mv * 1.25 && x.d > -0.35).map(({ t, mv, d }) => {
    const [f, why] = teamFit(p, t.id, p.salary), j = JUDGE.find(x => f >= x[0]), after = clamp(p.morale - presSendHit(p, f), 0, 100);
    return { t, f, why, word: j[1], cls: j[2], after, leave: presLeave(after), fee: Math.round(Math.min(eu ? 1e9 : 5e6, Math.min(p.salary, mv) * p.years * 1.2e5 * (1 + d * 0.3)) / 1000) * 1000 };
  });
  const a = [...all].sort((x, y) => y.f - x.f || y.fee - x.fee).slice(0, 3), b = all.filter(x => !a.includes(x)).sort((x, y) => y.fee - x.fee).slice(0, 3);
  return [...a, ...b].sort((x, y) => y.f - x.f || y.fee - x.fee);
}
function presSend(tid, pid, to) {
  const r = pres(tid), p = P(pid), t = S.teams[tid], ros = rosterOf(tid).sort(rotCmp), rank = ros.findIndex(x => x.id === pid);
  if (rank < 0 || !isClient(p)) return { msg: 'Non è più nella tua squadra.', type: 'warn' };
  if (ros.length <= presMin(tid)) return { msg: 'Siete già in pochi: prima prendi qualcuno.', type: 'warn' };
  if (to != null) {
    const o = presSendTeams(p, tid).find(x => x.t.id === to); if (!o) return { msg: 'Ci hanno ripensato.', type: 'warn' };
    p.morale = o.after; r.cash += o.fee; p.team = to; p.presIn = null; xferBonus(p, tid, to); fixNums();
    addNews(`🔁 Da presidente mandi <b>${esc(p.name)}</b> ai ${esc(teamName(o.t))} per ${fmt$(o.fee)}. ${o.f >= 0.2 ? 'Lui ci è rimasto male, ma la squadra gli piace.' : 'Lui non te lo perdona.'}`, o.f >= 0.2 ? 'info' : 'bad');
  } else {
    const c = Math.max(0, presCutCost(p));
    if (r.cash < c) return { msg: `Lasciarlo libero costa ${fmt$(c)}, e in cassa non ci sono.`, type: 'bad' };
    r.cash -= c; p.morale = clamp(p.morale - presSendHit(p, null), 0, 100); toFA(p);
    addNews(`✂️ Da presidente lasci libero <b>${esc(p.name)}</b>${c ? ` pagando ${fmt$(c)}` : ''}. Adesso, da procuratore, devi trovargli una squadra.`, 'bad');
  }
  p.presOut = S.season; p.over = null; p.mkt = null; S.offers = S.offers.filter(o => o.pid !== pid);
  fanAct(tid, `Se n'è andato ${p.name}`, rank < 2 ? -9 : rank < 5 ? -4 : 0);
  if (chance(presLeave(p.morale))) { lose(p); return { msg: `${p.name} ha cambiato squadra e agenzia, tutto in un pomeriggio.`, type: 'bad', done: true, lost: true }; }
  return { msg: `${p.name} ha svuotato l'armadietto senza salutarti.`, type: 'info', done: true };
}
// cosa aspetta il presidente: la prima cosa da fare in una squadra
function presTodo(tid) {
  const r = pres(tid), n = r.props.length, nm = esc(S.teams[tid].name);
  if (r.cash < 0) return { v: 'fans', n: 1, t: `La cassa dei ${nm} è in rosso`, s: 'Mettici soldi tuoi o taglia le spese' };
  if (r.coach.k === 'vice') return { v: 'coach', n: 1 + n, t: `Ai ${nm} serve un allenatore`, s: 'Per ora in panchina c\'è il vice' };
  if (n) return { v: 'mkt', n, t: 'Il tuo direttore sportivo ti cerca', s: n > 1 ? `Ha ${n} proposte per la squadra` : 'Ha una proposta per la squadra' };
  return null;
}
// lasciar andare un giocatore: in Europa un altro club paga qualcosa, altrimenti si paga metà di quello che gli resta
const presBuyers = (p, tid) => isEuT(S.teams[tid]) && tMktOpen(tid) && p.presIn !== S.season ? euTeams().filter(t => t.id !== tid && !presOn(t.id) && rosterOf(t.id).length < EU_ROSTER && r2((t.budget || 4) - payroll(t.id) - pendingOffers(t.id)) >= p.salary * 0.9) : [];
const presSellFee = p => Math.round(p.salary * p.years * 120) * 1000;
const presCutCost = p => Math.round(p.salary * (p.years - yearWeek() / TURNS_PER_YEAR) * 500) * 1000;
const presMin = tid => isEuT(S.teams[tid]) ? EU_ROSTER_MIN : 13;
function presLetGo(tid, pid) {
  const r = pres(tid), p = P(pid), t = S.teams[tid], b = presBuyers(p, tid), ros = rosterOf(tid).sort(rotCmp), rank = ros.findIndex(x => x.id === pid);
  if (isClient(p)) return { msg: 'È un tuo cliente: apri la sua pagina per decidere dove mandarlo.', type: 'warn' };
  if (ros.length <= presMin(tid)) return { msg: 'Siete già in pochi: prima prendi qualcuno.', type: 'warn' };
  if (b.length) {
    const to = pick(b), fee = presSellFee(p);
    p.team = to.id; p.presIn = null; r.cash += fee; fixNums();
    addNews(`🔁 I tuoi ${esc(teamName(t))} cedono <b>${esc(p.name)}</b> al ${esc(teamName(to))} per ${fmt$(fee)}.`);
  } else {
    const c = Math.max(0, presCutCost(p));
    if (r.cash < c) return { msg: `Lasciarlo libero costa ${fmt$(c)}, e in cassa non ci sono.`, type: 'bad' };
    r.cash -= c; toFA(p);
    addNews(`✂️ I tuoi ${esc(teamName(t))} lasciano libero <b>${esc(p.name)}</b>${c ? ` pagando ${fmt$(c)}` : ''}.`);
  }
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
  if (x.k === 'sell') return p.team === tid && rosterOf(tid).length > presMin(tid) && presBuyers(p, tid).length > 0;
  const y = P(x.xid); return !!y && p.team === x.from && y.team === tid && tradeOpen() && !isClient(p) && !isClient(y);
}
// il direttore sportivo sta attento ai conti: oltre gli stipendi di un club normale va solo se in cassa ci sono soldi in più
const presDsRoom = tid => Math.min(presRoom(tid), r2(pres(tid).payRef * 1.04 + Math.max(0, pres(tid).cash - presReserve(S.teams[tid]) * 1.5) / 2e6 - payroll(tid)));
function presPropose(tid) {
  const r = pres(tid), t = S.teams[tid], eu = isEuT(t), has = k => r.props.some(x => x.k === k), no = p => p.presNo === S.season;
  const add = o => r.props.push({ id: S.nextEv++, exp: S.turn + 3, say: pick(PRES_SAY[o.k]), ...o });
  if (!has('sign') && !presWhyNot(tid) && chance(0.75)) {
    const ros = rosterOf(tid).sort(rotCmp), low = ros[Math.min(ros.length - 1, 8)];
    const c = presTargets(tid).find(x => !no(x.p) && x.ask <= Math.max(presDsRoom(tid), salMin(tid)) + 0.001 && x.f > -0.2 && (x.p.ovr > (low ? low.ovr : 0) || (x.p.age <= 23 && x.p.pot >= (low ? low.ovr + 6 : 0))));
    if (c) add({ k: 'sign', pid: c.p.id, from: c.p.team, sal: c.ask, yrs: presYears(c.p), fee: presFee(c.p) });
  }
  if (!has('renew') && S.phase === 'reg' && S.week >= 6 && chance(0.6)) {
    const med = rosterOf(tid).sort(rotCmp)[Math.min(9, rosterOf(tid).length - 1)];
    const p = presExpiring(tid).find(x => !isClient(x) && !no(x) && x.ovr >= med.ovr);
    if (p) { const sal = presAsk(p, tid); if (sal - p.salary <= Math.max(0, presDsRoom(tid)) + 0.001) add({ k: 'renew', pid: p.id, sal, yrs: presYears(p) }); }
  }
  if (eu && !has('sell') && tMktOpen(tid) && rosterOf(tid).length > presMin(tid) && chance(0.25)) {
    const dc = depthChart(tid, false);
    const p = rosterOf(tid).filter(x => !isClient(x) && !no(x) && !x.euLoyal && ['third', 'deep'].includes((dc.get(x.id) || { slot: 'deep' }).slot) && x.salary > 0.12).sort((a, b) => b.salary - a.salary).find(x => presBuyers(x, tid).length);
    if (p) add({ k: 'sell', pid: p.id, fee: presSellFee(p) });
  }
  if (!eu && !has('swap') && tradeOpen() && chance(0.35)) {
    const mine = rosterOf(tid).filter(x => !isClient(x) && !no(x) && !x.injury && x.tradeDone !== S.season && x.ovr >= 70);
    for (const y of shuffle(mine).slice(0, 5)) {
      const x = Object.values(S.players).filter(p => p.team != null && p.team !== tid && !isEuT(S.teams[p.team]) && !presOn(p.team) && !p.retired && !isClient(p) && !no(p) && !p.injury && p.tradeDone !== S.season && Math.abs(tradeVal(p) - tradeVal(y)) < 1.5)
        .filter(p => dirFit(p, tid)[0] > dirFit(y, tid)[0] + 0.15 && p.ovr >= y.ovr - 2 && Math.max(p.salary, y.salary) <= Math.min(p.salary, y.salary) * 1.25 + 2)[0];
      if (x) { add({ k: 'swap', pid: x.id, from: x.team, xid: y.id }); break; }
    }
  }
}
function presAnswer(tid, id, yes) {
  const r = pres(tid), x = r.props.find(q => q.id === id); if (!x) return { msg: 'La proposta è scaduta.', type: 'warn' };
  const drop = () => { r.props = r.props.filter(q => q !== x); };
  if (!presPropOk(tid, x)) { drop(); return { msg: 'Troppo tardi: l\'affare è saltato.', type: 'warn' }; }
  const p = P(x.pid);
  if (!yes) {
    p.presNo = S.season; if (x.k === 'swap') P(x.xid).presNo = S.season; drop();
    return { msg: x.k === 'renew' ? `Va bene: ${p.name} a fine stagione sarà libero.` : 'Come vuoi tu, presidente.', type: 'info', done: true };
  }
  const res = x.k === 'sell' ? presLetGo(tid, x.pid) : x.k === 'swap' ? presSwap(tid, x.pid, x.xid) : presSign(tid, p, x.sal, x.yrs);
  if (res.done) drop();
  return res;
}
// a fine stagione: chi resta senza bisogno della tua firma. Con il direttore sportivo ci pensa lui, da solo decidi solo tu.
const presKeeps = p => { const r = pres(p.team); return r.mode === 'ds' && p.presNo !== S.season; };

/* ---------- Soldi tra te e il club ---------- */
const presMaxOut = tid => Math.max(0, Math.floor((pres(tid).cash - presReserve(S.teams[tid])) / 1000) * 1000);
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
const coachAv = c => {
  const [skin, hair, beard, hairColor] = c.look, i = COACHES.indexOf(c) + 1;
  const suit = ['#24324a', '#3b3b3b', '#5b1f2a', '#1f4a3a', '#4a3b22'][i % 5];
  return `<div class="pr-av">${avatarSVG({ id: 9100 + i * 7, num: 0, pos: 'SF', age: 55, ovr: 70, team: null, look: { skin, hair, beard, hairColor } }, 62)}<svg class="suit" viewBox="0 0 62 22"><path d="M0 22V15Q10 7 22 5L31 14 40 5Q52 7 62 15V22z" fill="${suit}"/><path d="M22 5L31 20 40 5 36 3 26 3z" fill="#fff"/><path d="M29 9h4l1.6 10L31 22l-3.6-3z" fill="#b3261e"/></svg></div>`;
};
const PresUI = {
  presT: null, presV: null, presL: 'cli', presPos: null, presP: null,
  presGo(v, tid) {
    if (tid != null) this.presT = tid;
    if (!presTeams().length) return;
    if (!presTeams().includes(this.presT)) this.presT = presTeams()[0];
    if (this.tab !== 'pres') this.agTab = this.tab;
    this.tab = 'pres'; this.presV = v || 'ros'; hideToast(); this.closeModal(); this.render(); window.scrollTo(0, 0);
  },
  presDo(r, title) { save(); this.render(); toast(r.msg, r.type, title); },
  presTid() { const own = presTeams(); if (!own.includes(this.presT)) this.presT = own[0]; return this.presT; },
  presPip: () => S && S.pres ? presTeams().reduce((s, tid) => s + ((presTodo(tid) || {}).n || 0), 0) : 0,
  presTabs() {
    const tid = this.presTid(), r = pres(tid), v = { cli: 'mkt', out: 'ros' }[this.presV] || this.presV;
    return [['ros', 'Squadra', 0, 'users'], ['mkt', 'Mercato', r.props.length, 'deal'], ['coach', 'Allenatore', r.coach.k === 'vice' ? 1 : 0, 'megaphone'], ['hall', 'Palazzetto', 0, 'building'], ['fans', 'Tifosi', r.cash < 0 ? 1 : 0, 'chat']]
      .map(([k, l, b, i]) => `<button id="ptab-${k}" class="${v === k ? 'on' : ''}" onclick="UI.presGo('${k}')">${ic(i)}<span>${l}</span>${b ? `<span class="badge">${b}</span>` : ''}</button>`).join('');
  },
  // il lato presidente: una scheda in basso per ogni parte del club
  v_pres() {
    const own = presTeams(), tid = this.presTid(), v = this.presV, p = this.presP != null ? P(this.presP) : null; pres(tid);
    if (v === 'cli' && p && isClient(p)) return `<button class="pv-back" onclick="UI.presGo('${p.team === tid ? 'ros' : 'mkt'}')">‹ ${p.team === tid ? 'La squadra' : 'Mercato'}</button><div class="pr">${this.prCli(tid, p)}</div>`;
    if (v === 'out' && p && isClient(p) && p.team === tid) return `<button class="pv-back" onclick="UI.presCli(${p.id},${tid})">‹ ${esc(p.name)}</button><div class="pr">${this.prOut(tid, p)}</div>`;
    const chips = own.length > 1 ? `<div class="pv-chips pr-own">${own.map(id => `<button class="${id === tid ? 'on' : ''}" onclick="UI.presGo('${v}',${id})">${esc(S.teams[id].name)}</button>`).join('')}</div>` : '';
    return `<div class="pr">${chips}${v === 'coach' ? this.prCoach(tid) : v === 'mkt' || v === 'cli' ? this.prMkt(tid) : v === 'hall' ? this.prHall(tid) : v === 'fans' ? this.prFans(tid) : this.prTeam(tid)}</div>`;
  },
  prBar: (v, c) => `<div class="pr-bar"><i style="width:${clamp(v, 0, 100)}%;background:${c}"></i></div>`,
  prTeam(tid) {
    const t = S.teams[tid], r = pres(tid), d = teamDir(tid), l5 = (t.last || []).slice(-5).map(x => x ? 'V' : 'P').join(' ');
    return `<h2 class="pg">La squadra</h2><p class="pg-sub">${teamPosTxt(t)}. Tocca un giocatore per rinnovarlo o lasciarlo andare.</p>
      <div class="bx club"><div class="nums"><div><small>Stipendi</small><b>${fmtM(payroll(tid))}</b></div><div><small>In rosa</small><b>${rosterOf(tid).length} su ${presMax(tid)}</b></div><div><small>Ultime 5</small><b>${l5 || 'si riparte'}</b></div></div></div>
      <div class="bx">${this.prRos(tid)}</div>
      <div class="bx"><h3>Progetto della squadra</h3><div class="pv-chips pr-dir">${[['titolo', 'Titolo'], ['alto', 'Stare in alto'], ['giovani', 'Giovani'], ['ricostruisce', 'Ricostruire']].map(([k, l]) => `<button class="${k === d ? 'on' : ''}" onclick="UI.presDo(presDirSet(${tid},'${k}'),'Progetto')">${l}</button>`).join('')}</div><p class="mu">${r.dirS === S.season ? 'Per questa stagione hai già deciso.' : 'Si cambia una volta a stagione.'}</p></div>
      ${qh('Da questa parte sei il presidente: i soldi in alto sono quelli del club, non i tuoi. I guadagni della squadra restano lì, al posto dei dividendi, e puoi prelevarli da Tifosi quando avanza qualcosa. Con quei soldi si pagano stipendi, allenatore e giocatori nuovi. Per tornare ai tuoi clienti tocca Procuratore in alto.')}`;
  },
  prCoach(tid) {
    const r = pres(tid), t = S.teams[tid], c = coachDef(r.coach.k), sev = coachSev(r), vice = r.coach.k === 'vice', tg = l => l.map(([k, x]) => `<span class="ptag ${k}">${x}</span>`).join('');
    const end = !vice && r.coach.until <= S.season;
    return `<h2 class="pg">Allenatore</h2><p class="pg-sub">Cambia la squadra, i minuti e l'umore di tutti.</p>
      <div class="bx"><div class="rowp">${coachAv(c)}<div><span class="ptag v">In panchina oggi</span><h3>${esc(c.n)}</h3><p class="mu">${r.coach.w + r.coach.l ? `${r.coach.w} vinte e ${r.coach.l} perse · ` : ''}${vice ? 'finché non scegli qualcuno' : `${fmt$(r.coach.sal)} l'anno · ${end ? 'contratto in scadenza' : `fino all'estate ${r.coach.until + 1}`}`}</p></div></div>
        <div class="ptags">${tg(c.tags)}</div><p class="mu">${c.x}</p>
        ${vice ? '' : `<div class="two">${end ? `<button class="btn primary" onclick="UI.presDo(presRenewCoach(${tid}))">Rinnova 2 anni</button>` : ''}<button class="btn bad" id="pr-fire" onclick="UI.presAskFire(${tid})">Esoneralo${sev ? ` · ${fmt$(sev)}` : ''}</button></div>`}</div>
      <h3 class="tt">${vice ? 'Chi vuole la panchina' : 'Se lo cambi'}</h3>
      ${r.cands.map(k => { const x = coachDef(k); return `<div class="bx"><div class="rowp">${coachAv(x)}<div><h3>${esc(x.n)}</h3><div class="ptags">${tg(x.tags)}</div></div></div><p class="mu">${x.x}</p>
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
    const t = S.teams[tid], r = pres(tid), ds = r.mode === 'ds', no = presWhyNot(tid), ros = rosterOf(tid).sort(rotCmp), exp = presExpiring(tid);
    const need = teamNeeds(tid).filter(n => n.lvl > 0)[0], room = presRoom(tid);
    const facts = `<div class="bx"><div class="ln"><span>Puoi spendere in stipendi</span><b class="${room > salMin(tid) ? 'good' : 'bad'}">${room > 0 ? fmtM(room) : 'niente'}</b></div><div class="ln"><span>Giocatori in rosa</span><b>${ros.length} su ${presMax(tid)}</b></div>${need ? `<div class="ln"><span>Vi manca</span><b>${POS_ART[need.pos]}</b></div>` : ''}</div>`;
    let body;
    const L = ['cli', 'buy', 'exp'].includes(this.presL) ? this.presL : 'cli';
    const cl = clients().filter(p => !p.school && !p.retired && p.team !== tid).map(p => [p, presCliWhy(p, tid)]).sort((a, b) => !!a[1] - !!b[1] || b[0].ovr - a[0].ovr);
    const mine = () => cl.length ? this.prCards(tid, cl.map(([p, w]) => [p, w ? 'Per ora no' : presCliSwap(p, tid) ? 'Serve uno scambio' : p.team == null ? 'Svincolato: firma subito' : `Al suo club ${fmt$(presFee(p))}`, !!w]), '') : '<div class="bx mu">I tuoi clienti giocano già tutti qui, o vanno ancora a scuola.</div>';
    if (ds) {
      body = `${facts}<h3 class="tt">Ti propone</h3>
        ${r.props.length ? r.props.map(x => this.prProp(tid, x)).join('') : `<div class="bx mu">${no && S.phase !== 'reg' ? no : 'Niente, per ora. È al telefono: di solito richiama entro una settimana.'}</div>`}
        <h3 class="tt">I tuoi clienti</h3>${mine()}`;
    } else {
      const tg = L === 'buy' ? (no ? [] : presTargets(tid)).filter(x => !this.presPos || x.p.pos === this.presPos) : [];
      const list = L === 'buy' ? tg.map(x => [x.p, `Chiede ${fmtM(x.ask)}${x.p.team != null ? ` + ${fmt$(presFee(x.p))}` : ''}`]) : exp.map(p => [p, `${fmtM(p.salary)}, ${p.years === 1 ? 'scade in estate' : `ancora ${p.years} anni`}`]);
      body = `${facts}<div class="pv-chips">${[['cli', 'I tuoi clienti'], ['buy', 'Da prendere'], ['exp', 'In scadenza']].map(([k, l]) => `<button id="pl-${k}" class="${k === L ? 'on' : ''}" onclick="UI.presL='${k}';UI.mkMore['pres:l']=0;UI.render()">${l}</button>`).join('')}</div>
        ${L === 'buy' && !no ? `<div class="pv-chips seen-chips">${POS_LIST.map(k => `<button class="${this.presPos === k ? 'on' : ''}" onclick="UI.presPos=UI.presPos==='${k}'?null:'${k}';UI.render()">${POS_NAME[k][0].toUpperCase() + POS_NAME[k].slice(1)}</button>`).join('')}</div>` : ''}
        ${L === 'cli' ? mine() : L === 'buy' && no ? `<div class="bx mu">${no}</div>` : this.prCards(tid, list, L === 'buy' ? 'Nessuno che possiate permettervi.' : 'Nessuno.')}`;
    }
    return `<h2 class="pg">Mercato della squadra</h2><p class="pg-sub">Compri con i soldi del club, non con i tuoi.</p>
      <div class="pr-sg"><button class="${ds ? '' : 'on'}" id="pr-io" onclick="UI.presMode('io')">Faccio io</button><button class="${ds ? 'on' : ''}" id="pr-ds" onclick="UI.presMode('ds')">Direttore sportivo</button></div>${body}`;
  },
  presMode(m) { const r = pres(this.presT); if (r.mode === m) return; r.mode = m; r.props = []; if (m === 'ds') presPropose(this.presT); save(); this.render(); },
  // le figurine con la richiesta al posto dell'agenzia; toccandone una si apre la proposta
  prCards(tid, list, empty) {
    if (!list.length) return `<div class="bx mu">${empty}</div>`;
    const n = this.mkMore['pres:l'] || 12;
    return `<div class="al-cards">${list.slice(0, n).map(([p, x, off]) => this.figura(p, 'award').replace('class="fg', off ? 'class="fg pr-off' : 'class="fg').replace(`UI.player(${p.id})`, `UI.presPlayer(${tid},${p.id})`).replace(/<span class="ag[^>]*>.*?<\/span>/, `<span class="ag">${isClient(p) ? 'Tuo cliente · ' : ''}${x}</span>`)).join('')}</div>
      ${list.length > n ? `<button class="btn" onclick="UI.mkMore['pres:l']=${n + 12};UI.render()">Mostra altri</button>` : ''}`;
  },
  prRos(tid) { return this.rosterCourt(tid, p => `UI.presPlayer(${tid},${p.id})`, p => `${fmtM(p.salary)}, ${p.years === 1 ? 'scade in estate' : `ancora ${p.years} anni`}`); },
// la pagina di un tuo cliente vista da presidente
  presCli(pid, tid) { this.presP = pid; this.presY = null; this.presS = null; this.presGo('cli', tid); },
  presOut(pid) { this.presP = pid; this.presGo('out'); },
  prCliHead: p => `<div class="rowp"><div class="pr-av">${avatarSVG(p, 62)}</div><div><h3>${esc(p.name)}</h3><p class="mu">${p.pos} · ${p.age} anni · valutazione ${p.ovr}<br>${p.team == null ? 'Svincolato' : esc(teamName(teamOf(p)))} · tuo cliente, rapporto ${Math.round(p.morale)}</p></div></div>`,
  prCli(tid, p) {
    const mine = p.team === tid, t = S.teams[tid], no = presCliWhy(p, tid), swap = !no && presCliSwap(p, tid), fee = mine ? 0 : presFee(p), [fit, why] = teamFit(p, tid, marketValue(p, tid));
    const head = `<div class="bx">${this.prCliHead(p)}<p class="mu">${mine ? `${fmtM(p.salary)} l'anno, ${p.years === 1 ? 'scade in estate' : `ancora ${p.years} anni`} · ${roleTxt(p, tid)}` : `Ruolo da voi: ${roleTxt(p, tid)}`}</p><p class="mu">Per lui conta <b>${PREFS[prefOf(p)][1]}</b>. ${fitIcon(fit)} Da voi: ${esc(why)}</p></div>`;
    const bye = `<div class="two">${mine ? `<button class="btn bad" id="pr-send" onclick="UI.presOut(${p.id})">Mandalo via</button>` : ''}<button class="btn" onclick="UI.player(${p.id})">Apri la scheda</button></div>`;
    if (no) return `${head}<div class="bx mu">${esc(no)}</div>${bye}`;
    if (swap) return `${head}<div class="bx"><h3>Serve uno scambio</h3><p>È sotto contratto con i ${esc(teamName(teamOf(p)))}: per portarlo da voi bisogna dargli qualcuno in cambio. Lo stipendio resta quello che ha, ${fmtM(p.salary)} l'anno.</p><button class="btn primary" id="pr-swap" onclick="UI.tradeModal(${p.id},${tid})">Prepara lo scambio</button></div>${bye}`;
    if (!presCanTry(p)) return `${head}<div class="bx mu">Ha appena detto no: ci sta ripensando. Riprova tra una settimana o due.</div>${bye}`;
    const ask = presAsk(p, tid), maxS = mine ? Math.max(ask, p.salary + presRoom(tid)) : Math.max(presRoom(tid), salMin(tid));
    if (this.presY == null) this.presY = presYears(p);
    setTimeout(() => { const el = document.getElementById('pr-sal'); if (el) { el.addEventListener('input', () => this.prCliShow(tid, p.id)); this.prCliShow(tid, p.id); } });
    return `${head}
      <div class="bx"><h3>${mine ? 'Quanto gli dai per restare' : 'Quanto gli dai all\'anno'}</h3>${salStepper('pr-sal', Math.min(this.presS != null ? this.presS : ask, maxS), tid, maxS)}
        <div class="pv-chips" id="pr-yrs">${[1, 2, 3].map(n => `<button class="${n === this.presY ? 'on' : ''}" onclick="UI.presY=${n};UI.prCliShow(${tid},${p.id})">${n} ann${n > 1 ? 'i' : 'o'}</button>`).join('')}</div>
        ${fee ? `<p class="mu">Ai ${esc(teamName(teamOf(p)))} il club paga <b>${fmt$(fee)}</b> di clausola.</p>` : ''}</div>
      <div id="pr-live">${this.prCliLive(tid, p, Math.min(this.presS != null ? this.presS : ask, maxS))}</div>
      <button class="btn primary" id="pr-offer" onclick="UI.presCliMake(${tid},${p.id})">${mine ? 'Proponi il rinnovo' : 'Fagli firmare'}</button>${bye}`;
  },
  // la parte che cambia mentre scegli la cifra
  prCliLive(tid, p, sal) {
    const v = presCliOdds(p, tid, sal, this.presY), mv = marketValue(p, tid), over = presOver(p, tid, sal), r = pres(tid), q = sal / mv, n = esc(p.name.split(' ')[0]), [fit] = teamFit(p, tid, sal), pc = Math.round(v * 100);
    const say = q >= 1.5 ? 'Presidente, dove firmo? Offro io la cena.' : v >= 0.8 ? 'Per me va bene. Dov\'è la penna?' : fit <= -0.3 && v < 0.6 ? 'Con tutto il rispetto, non è la squadra che sognavo.' : v >= 0.55 ? 'Si può fare. Ne parlo a casa e ti dico.' : v >= 0.25 ? 'Pensavo che tra noi ci fosse più confidenza.' : 'Scusa, ma da che parte stai?';
    return `<div class="say"><b>${n}:</b> "${say}"</div>
      <div class="bx"><div class="ln"><span>Probabilità che dica sì</span><b class="d big ${v >= 0.6 ? 'good' : v < 0.35 ? 'bad' : ''}" id="pr-odds">${pc}%</b></div>${this.prBar(pc, v >= 0.6 ? '#2e9e57' : v >= 0.35 ? '#e0962a' : '#d2553f')}<p class="mu">${sal < presAsk(p, tid) * 0.75 ? 'È un\'offerta offensiva: se dice no, per quest\'anno il discorso è chiuso.' : 'Se dice no, il rapporto con te cala.'}</p></div>
      <div class="two2"><div class="ag"><small>Da procuratore incassi</small><b>${fmt$(sal * 1e6 * p.comm / 100)}</b><small>l'anno</small></div><div class="pz1"><small>Il club paga</small><b>${fmtM(sal)}</b><small>l'anno, vale circa ${fmtM(mv)}</small></div></div>
      ${over ? `<div class="bx pr-warn"><h3>La curva mormora</h3><p>È molto più di quello che vale, ed è un tuo cliente. I tifosi se ne accorgeranno: umore da ${Math.round(r.fans)} a circa ${Math.max(0, Math.round(r.fans - over))}.</p></div>` : ''}`;
  },
  prCliShow(tid, pid) {
    const o = document.getElementById('pr-live'); if (!o) return;
    this.presS = salRead('pr-sal', tid); o.innerHTML = this.prCliLive(tid, P(pid), this.presS);
    document.querySelectorAll('#pr-yrs button').forEach((b, i) => b.classList.toggle('on', i + 1 === this.presY));
  },
  presCliMake(tid, pid) { const r = presCliOffer(tid, pid, salRead('pr-sal', tid), this.presY); if (r.done) { this.presS = this.presY = null; if (r.type === 'good') { this.presV = 'ros'; window.scrollTo(0, 0); } } this.presDo(r); },
  // mandarlo via: le squadre che lo vogliono, cosa incassa il club e cosa ne pensa lui
  prOut(tid, p) {
    const L = presSendTeams(p, tid), few = rosterOf(tid).length <= presMin(tid), now = Math.round(p.morale), c = Math.max(0, presCutCost(p)), free = clamp(p.morale - presSendHit(p, null), 0, 100);
    const rel = (a, l) => `Rapporto ${now} → ${Math.round(a)}${l ? `, ${Math.round(l * 100)}% che cambi agenzia` : ''}.`;
    const none = p.presIn === S.season ? 'È arrivato quest\'anno: fino alla prossima estate nessuno ve lo compra.' : p.salary > marketValue(p, tid) * 1.25 ? 'Con lo stipendio che prende non lo vuole nessuno.' : 'In questo momento nessuna squadra può prenderlo.';
    return `<h2 class="pg">Mandarlo via</h2><p class="pg-sub">Si offende comunque. Quanto, dipende da dove lo mandi.</p><div class="bx">${this.prCliHead(p)}</div>
      ${few ? '<div class="bx mu">Siete già in pochi: prima prendi qualcuno.</div>' : `${L.map(o => `<div class="bx pr-to"><div class="ln"><h3>${esc(teamName(o.t))}</h3><b class="good">${fmt$(o.fee)} al club</b></div><div><span class="ptag ${o.cls === 'good' ? 'g' : o.cls === 'bad' ? 'r' : ''}">${o.word}</span></div><p class="mu">${esc(o.why[0].toUpperCase() + o.why.slice(1))}. ${rel(o.after, o.leave)}</p><button class="btn" onclick="UI.presSendGo(${tid},${p.id},${o.t.id})">Mandalo qui</button></div>`).join('') || `<div class="bx mu">${none}</div>`}
      ${!isEuT(S.teams[tid]) && !tradeWhyNot(p) ? `<div class="bx"><h3>Oppure uno scambio</h3><p class="mu">In cambio arriva un altro giocatore. Anche qui conta quanto gli piace la squadra nuova.</p><button class="btn" onclick="UI.tradeModal(${p.id})">Cerca uno scambio</button></div>` : ''}
      <div class="bx"><div class="ln"><h3>Lascialo libero</h3><b class="${c ? 'bad' : ''}">${c ? `−${fmt$(c)} dalla cassa` : 'gratis'}</b></div><p class="mu">Resta senza squadra. ${rel(free, presLeave(free))}</p><button class="btn bad" id="pr-free" onclick="UI.presSendGo(${tid},${p.id},null)">Lascialo libero</button></div>`}`;
  },
  presSendGo(tid, pid, to) {
    const p = P(pid), o = to != null ? S.teams[to] : null;
    this.openModal(`<h3>${o ? `${esc(p.name)} ai ${esc(teamName(o))}?` : `Lasciare libero ${esc(p.name)}?`}</h3><p>Non si torna indietro: fino alla prossima estate non potrà tornare da voi.</p>
      <div class="actions"><button class="btn primary" id="pr-ok" onclick="UI.closeModal();UI.presSendOk(${tid},${pid},${to})">${o ? 'Sì, mandalo' : 'Sì, lascialo libero'}</button><button class="btn" onclick="UI.closeModal()">Ci ripenso</button></div>`);
  },
  presSendOk(tid, pid, to) { const r = presSend(tid, pid, to); if (r.done) { this.presV = 'ros'; window.scrollTo(0, 0); } this.presDo(r); },
  prProp(tid, x) {
    const p = P(x.pid), y = x.xid != null ? P(x.xid) : null, left = x.exp - S.turn;
    const [tag, cls, yes, nope] = { sign: ['Da prendere', 'g', 'Sì, prendilo', 'No'], renew: ['Da rinnovare', 'g', 'Sì, rinnova', 'No'], sell: ['Da lasciar andare', 'r', 'Va bene', 'Lui resta'], swap: ['Scambio', 'v', 'Sì, scambia', 'No'] }[x.k];
    const row = q => `<button class="rowp tap" onclick="UI.player(${q.id})">${`<div class="pr-av">${avatarSVG(q, 62)}</div>`}<div><h3>${esc(q.name)}</h3><p class="mu">${q.pos} · ${q.age} anni · valutazione ${q.ovr}${q.team != null && q.team !== tid ? ` · ${esc(teamName(S.teams[q.team]))}` : ''}</p></div></button>`;
    const cost = x.k === 'sign' ? `${fmtM(x.sal)} l'anno per ${x.yrs === 1 ? 'un anno' : x.yrs + ' anni'}${x.fee ? `, più ${fmt$(x.fee)} al suo club` : ''}` : x.k === 'renew' ? `${fmtM(x.sal)} l'anno per ${x.yrs === 1 ? 'un anno' : x.yrs + ' anni'} (oggi ${fmtM(p.salary)})` : x.k === 'sell' ? `Incassate ${fmt$(x.fee)} e risparmiate ${fmtM(p.salary)} l'anno` : 'In cambio date:';
    return `<div class="bx pr-prop"><div class="ln"><span class="ptag ${cls}">${tag}</span><span class="mu">${left <= 1 ? 'ultima settimana' : `ancora ${left} settimane`}</span></div>${row(p)}<p><b>${cost}</b></p>${y ? row(y) : ''}<p class="mu">"${x.say}"</p>
      <div class="two"><button class="btn primary pr-yes" onclick="UI.presDo(presAnswer(${tid},${x.id},true))">${yes}</button><button class="btn pr-no" onclick="UI.presDo(presAnswer(${tid},${x.id},false))">${nope}</button></div></div>`;
  },
  // la scheda per trattare da presidente: comprare, rinnovare, lasciar andare
  presPlayer(tid, pid) {
    if (isClient(P(pid))) return this.presCli(pid, tid);
    const p = P(pid), mine = p.team === tid, no = mine ? '' : presWhyNot(tid), canR = mine && p.years === 1 && presRenewOpen();
    const ask = presAsk(p, tid), yrs = presYears(p), fee = mine ? 0 : presFee(p), buyers = mine ? presBuyers(p, tid) : [];
    this.presY = yrs;
    const deal = (canR || !mine) && !no;
    const maxS = mine ? Math.max(ask, p.salary + presRoom(tid)) : Math.max(presRoom(tid), salMin(tid));
    this.openModal(`<div class="pr"><div class="rowp"><div class="pr-av">${avatarSVG(p, 62)}</div><div><h3>${esc(p.name)}</h3><p class="mu">${p.pos} · ${p.age} anni · valutazione ${p.ovr}, potenziale ${exact(p) ? p.pot : '~' + shownPot(p)}<br>${mine ? `${fmtM(p.salary)} l'anno, ${p.years === 1 ? 'scade in estate' : `ancora ${p.years} anni`}` : p.team != null ? esc(teamName(S.teams[p.team])) : 'Svincolato'}</p></div></div>
      <p class="mu">${mine ? roleTxt(p, tid) : `Da voi: ${roleTxt(p, tid)}`}</p>
      ${deal ? (presCanTry(p) ? `<p>${mine ? 'Per rinnovare' : 'Per venire'} vorrebbe circa <b>${fmtM(ask)}</b> l'anno.${fee ? ` Al suo club vanno <b>${fmt$(fee)}</b>.` : ''}</p>
        ${salStepper('pr-sal', Math.min(ask, maxS), tid, maxS)}
        <div class="pv-chips" id="pr-yrs">${[1, 2, 3].map(n => `<button class="${n === yrs ? 'on' : ''}" onclick="UI.presY=${n};UI.presOddsShow(${tid},${pid})">${n} ann${n > 1 ? 'i' : 'o'}</button>`).join('')}</div>
        <p>Probabilità che dica sì: <b id="pr-odds"></b></p>
        <button class="btn primary" id="pr-offer" onclick="UI.presMake(${tid},${pid})">${mine ? 'Proponi il rinnovo' : 'Fai la proposta'}</button>` : '<p class="mu">Ha appena detto no: ci sta ripensando. Riprova tra una settimana o due.</p>')
      : !mine && no ? `<p class="mu">${no}</p>` : mine && p.years === 1 ? '<p class="mu">Il rinnovo si tratta durante la stagione.</p>' : ''}
      <div class="actions">${mine ? `<button class="btn bad" id="pr-go" onclick="UI.closeModal();UI.presDo(presLetGo(${tid},${pid}))">${buyers.length ? `Cedilo · +${fmt$(presSellFee(p))}` : `Lascialo libero · −${fmt$(Math.max(0, presCutCost(p)))}`}</button>` : ''}<button class="btn" onclick="UI.player(${pid})">Apri la scheda</button></div></div>`);
    const el = document.getElementById('pr-sal'); if (el) { el.addEventListener('input', () => this.presOddsShow(tid, pid)); this.presOddsShow(tid, pid); }
  },
  presOddsShow(tid, pid) {
    const o = document.getElementById('pr-odds'); if (!o) return;
    const v = presOdds(P(pid), tid, salRead('pr-sal', tid), this.presY); o.textContent = Math.round(v * 100) + '%'; o.className = v >= 0.6 ? 'good' : v < 0.35 ? 'bad' : '';
    document.querySelectorAll('#pr-yrs button').forEach((b, i) => b.classList.toggle('on', i + 1 === this.presY));
  },
  presMake(tid, pid) { const r = presOffer(tid, pid, salRead('pr-sal', tid), this.presY); if (r.done) this.closeModal(); this.presDo(r); },
  prHall(tid) {
    const t = S.teams[tid], r = pres(tid), ref = presRef(t), lo = Math.max(2, Math.round(ref * 0.4)), hi = Math.round(ref * 2), a = (r.att || []).slice(-4).reverse();
    return `<h2 class="pg">Palazzetto</h2><p class="pg-sub">${presCap(t).toLocaleString('it-IT', { useGrouping: 'always' })} posti a ${esc(t.city)}.</p>
      <div class="bx"><div class="ln"><h3>Prezzo del biglietto</h3><b class="d big" id="pr-p">$${r.price}</b></div>
        <div class="pr-sl"><button type="button" class="btn" aria-label="Meno" onclick="UI.presPrice(${tid},pres(${tid}).price-1)">−</button><input type="range" id="pr-range" min="${lo}" max="${hi}" step="1" value="${r.price}" aria-label="Prezzo del biglietto" oninput="UI.presPrice(${tid},+this.value)" onchange="save()"><button type="button" class="btn" aria-label="Più" onclick="UI.presPrice(${tid},pres(${tid}).price+1)">+</button></div>
        <div class="ln mu"><span>popolare</span><span>da teatro</span></div></div>
      <div class="bx" id="pr-next">${this.prNext(tid)}</div>
      ${a.length ? `<div class="bx"><h3>Ultime in casa</h3>${a.map(x => `<div class="ln"><span>${esc(teamName(S.teams[x.opp]))} <small class="${x.win ? 'good' : 'bad'}">${x.us}-${x.them}</small></span><b>${x.n.toLocaleString('it-IT', { useGrouping: 'always' })} · ${fmt$(x.rev)}</b></div>`).join('')}</div>` : ''}`;
  },
  prNext(tid) {
    const r = pres(tid), n = presNext(tid, r.price), num = x => x.toLocaleString('it-IT', { useGrouping: 'always' }), f = Math.round(n.lo / n.cap * 60), m = Math.round(n.hi / n.cap * 60);
    return `<h3>${n.opp != null ? `Contro ${esc(teamName(S.teams[n.opp]))}` : 'Alla prossima in casa'}</h3>
      <div class="seats">${Array.from({ length: 60 }, (_, i) => `<i class="${i < f ? 'f' : i < m ? 'm' : ''}"></i>`).join('')}</div>
      <div class="ln"><span>Spettatori attesi</span><b>${n.lo >= n.cap ? 'tutto esaurito' : `${num(n.lo)}-${num(n.hi)}`}</b></div><div class="ln"><span>Incasso atteso</span><b class="good">${n.lo === n.hi ? fmt$(n.lo * r.price) : `${fmt$(n.lo * r.price)}-${fmt$(n.hi * r.price).replace('$', '')}`}</b></div>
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
        <p class="mu">${presMaxOut(tid) < 1000 ? `Sotto ${fmt$(presReserve(t))} non si preleva: servono per gli stipendi.` : 'Se prelevi, i tifosi lo vengono a sapere. Sempre.'}</p></div>`;
  },
  presMoney(tid, put) {
    const t = S.teams[tid], r = pres(tid), mx = Math.floor((put ? S.cash : presMaxOut(tid)) / 1000), st = isEuT(t) ? 25 : 1000;
    if (mx < 1) return toast(put ? 'In agenzia non ci sono soldi da spostare.' : 'Non c\'è niente da prelevare.', 'warn');
    this.openModal(`<div class="pr"><h3>${put ? 'Metti soldi nel club' : 'Preleva dal club'}</h3><p class="mu">In agenzia ${fmt$(S.cash)} · nel club ${fmt$(r.cash)}</p>
      ${stepper('pr-m', Math.min(mx, st * 4), st, 1, mx, 'k')}<p id="pr-mx" class="mu"></p>
      <div class="actions"><button class="btn primary" id="pr-ok" onclick="UI.presMove(${tid},${put})">${put ? 'Versa' : 'Preleva'}</button><button class="btn" onclick="UI.closeModal()">Annulla</button></div></div>`);
    const el = document.getElementById('pr-m'), f = () => { document.getElementById('pr-mx').textContent = put ? 'Con più soldi in cassa il club può prendere giocatori migliori.' : `Umore dei tifosi ${Math.round(r.fans)} → ${Math.max(0, Math.round(r.fans + presOutHit(tid, +el.value * 1000)))}`; };
    el.addEventListener('input', f); f();
  },
  presMove(tid, put) { const m = Math.round(+document.getElementById('pr-m').value * 1000), r = put ? presPut(tid, m) : presTake(tid, m); if (r.done) this.closeModal(); this.presDo(r); },
};
