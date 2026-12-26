'use strict';
/* ================================================================== */
/* Lo staff del club (richieste dell'utente del 26/12/2026)            */
/* Come in NBA 2K ogni persona ha delle voci, ma qui sono solo tre     */
/* per ruolo. Dalle voci nasce tutto: la valutazione è la loro media,  */
/* lo stipendio segue la valutazione, e ogni voce fa una cosa sola.    */
/* Il direttore sportivo decide da solo le proposte a cui non          */
/* rispondi, e il Mercato racconta sempre com'è finita (r.log).        */
/* Lo stato sta in r.staff[ruolo] = {k, v, sal, up}: se manca, il      */
/* posto è libero. L'allenatore resta in r.coach (president.js).       */
/* ================================================================== */
const VOCE_MAX = 95, CORSO_UP = 5;
const STAFF_ROLES = {
  ds: ['Direttore sportivo', 'Il tuo addetto al mercato: se non rispondi, decide lui.', 'deal'],
  prep: ['Preparatore atletico', 'Fa crescere i giocatori e li fa arrivare in fondo alla stagione.', 'dumbbell'],
  med: ['Medico', 'Meno infortuni, più corti, e carriere più lunghe.', 'bandage'],
  mkt: ['Marketing', 'Porta gente al palazzetto e soldi in cassa.', 'megaphone'],
};
// le tre voci di ogni ruolo e quanto contano nella valutazione
const VOCI = { coach: ['Tattica', 'Giovani', 'Gruppo'], ds: ['Fiuto', 'Trattativa', 'Rapporti'], prep: ['Ragazzi', 'Esperti', 'Fiato'], med: ['Prevenzione', 'Recupero', 'Longevità'], mkt: ['Biglietti', 'Sponsor', 'Tifosi'] };
const staffOvr = (role, v) => Math.round(role === 'coach' ? (v[0] * 2 + v[1] + v[2]) / 4 : (v[0] + v[1] + v[2]) / 3); // per l'allenatore la Tattica conta doppio
/* v: le voci nell'ordine di VOCI. Il direttore sportivo ha anche un carattere, che decide cosa gli piace:
   tight attento agli stipendi, trade voglia di scambiare, young preferisce i giovani, loyal tiene chi c'è già */
const CLUB_STAFF = {
  ds: [
    { k: 'calcolatrice', n: 'Guido Calcolatrice', v: [64, 84, 55], tight: 1, trade: 0, young: 0, loyal: 0, tag: ['', 'Attento agli stipendi'], x: 'Al ristorante divide il conto anche quando mangia da solo.', yes: 'Ho controllato la cifra tre volte. Si poteva fare.', no: 'Troppo caro. Mi è caduta la calcolatrice.', look: ['#e8bd96', 'short', 'none', '#6a6a6a'] },
    { k: 'doppione', n: 'Renzo Doppione', v: [71, 72, 52], tight: 0, trade: 1, young: 0, loyal: -0.4, tag: ['', 'Adora gli scambi'], x: 'Da bambino ha scambiato la bicicletta per una figurina. Dice che ci ha guadagnato.', yes: 'Affare fatto. Mi tremavano le mani dalla gioia.', no: 'Questo ce l\'ho già. Passo.', look: ['#d9a878', 'wavy', 'mustache', '#2a2a2a'] },
    { k: 'primavera', n: 'Ivo Primavera', v: [82, 58, 64], tight: 0, trade: 0.2, young: 1, loyal: 0, tag: ['', 'Vuole solo giovani'], x: 'Sopra i trent\'anni per lui sei un allenatore.', yes: 'Fidati, tra tre anni mi ringrazi.', no: 'Bravo, ma ha la mia età.', look: ['#c68642', 'buzz', 'stubble', '#1a1a1a'] },
    { k: 'bandiera', n: 'Nando Bandiera', v: [60, 57, 87], tight: -0.3, trade: -0.6, young: 0, loyal: 1, tag: ['', 'Vende malvolentieri'], x: 'Ha ancora in ufficio la sedia di un giocatore andato via nel 2004.', yes: 'È uno di famiglia. Ho firmato e mi sono commosso.', no: 'Non me la sento. Sono fatto così.', look: ['#e8bd96', 'bald', 'full', '#bdbdbd'] },
  ],
  prep: [
    { k: 'trampolino', n: 'Duccio Trampolino', v: [85, 50, 64], x: 'Fa saltare tutti, anche il pranzo.', look: ['#d9a878', 'wavy', 'none', '#4a2f1a'] },
    { k: 'ghisa', n: 'Ivan Ghisa', v: [50, 85, 66], x: 'La sua idea di riposo è un peso più leggero.', look: ['#e8bd96', 'bald', 'full', '#5b3a1e'] },
    { k: 'fiatolungo', n: 'Elio Fiatolungo', v: [60, 60, 86], x: 'Corre mentre parla, così le riunioni durano poco.', look: ['#7a4a2a', 'short', 'none', '#3a3a3a'] },
  ],
  med: [
    { k: 'cerotti', n: 'Dottor Cerotti', v: [58, 86, 56], x: 'Una volta ha curato un arbitro. Non se lo perdona.', look: ['#d9a878', 'short', 'goatee', '#9a9a9a'] },
    { k: 'borsafredda', n: 'Professor Borsafredda', v: [62, 54, 86], x: 'Mette il ghiaccio su tutto. Anche sulla minestra.', look: ['#e8bd96', 'wavy', 'full', '#e0e0e0'] },
    { k: 'brodo', n: 'Zio Brodo', v: [80, 60, 58], x: 'Non è ben chiaro di chi sia lo zio. Il brodo però funziona.', look: ['#c68642', 'bald', 'mustache', '#cfcfcf'] },
  ],
  mkt: [
    { k: 'slogan', n: 'Tullio Slogan', v: [86, 58, 58], x: 'Vieni a vedere, porta il parroco e il barbiere. È tutto suo.', look: ['#e8bd96', 'short', 'stubble', '#8a4b1c'] },
    { k: 'gadget', n: 'Gaetano Gadget', v: [58, 87, 50], x: 'Ha messo il logo del club sul tostapane. Il pane viene bene, il logo meno.', look: ['#8d5524', 'buzz', 'goatee', '#2a2a2a'] },
    { k: 'coro', n: 'Ciro Coro', v: [62, 50, 87], x: 'Viene dalla curva. Alle riunioni porta il tamburo.', look: ['#c68642', 'wavy', 'full', '#1a1a1a'] },
  ],
};
const staffDef = (role, k) => CLUB_STAFF[role].find(x => x.k === k);
const staffSal = (t, v) => Math.max(5000, presRnd(presVal(t) * 0.0042 * Math.exp((staffOvr('ds', v) - 70) / 20)));
// chi c'è in quel posto, con le voci di oggi (null se è libero)
function clubStaff(tid, role) {
  const s = tid != null && presOn(tid) && S.pres && S.pres[tid] && (S.pres[tid].staff || {})[role], d = s && staffDef(role, s.k);
  return d ? { ...d, v: s.v || d.v, sal: s.sal, up: s.up } : null;
}
// quanto rende una voce, da 0 (sotto 40, o posto libero) a 1 (il massimo)
const voceK = v => clamp((v - 40) / (VOCE_MAX - 40), 0, 1);
const staffK = (tid, role, i) => { const s = clubStaff(tid, role); return s ? voceK(s.v[i]) : 0; };
const staffPay = tid => Object.keys(STAFF_ROLES).reduce((s, k) => s + ((clubStaff(tid, k) || {}).sal || 0), 0);
// i candidati cambiano ogni anno: ce n'è sempre uno agli inizi e uno già esperto
const staffCands = (tid, role) => { const now = clubStaff(tid, role); return CLUB_STAFF[role].map((d, i) => ({ ...d, v: d.v.map(x => clamp(x + ((i + S.season + tid) % 3 - 1) * 8, 30, VOCE_MAX)) })).filter(d => !now || d.k !== now.k).sort((a, b) => staffOvr(role, b.v) - staffOvr(role, a.v)); };
const staffSev = (tid, role) => { const s = clubStaff(tid, role); return s ? presRnd(s.sal * Math.max(0, 1 - yearWeek() / TURNS_PER_YEAR)) : 0; };
function staffFire(tid, role) {
  const r = pres(tid), s = clubStaff(tid, role), c = staffSev(tid, role); if (!s) return { msg: 'Il posto è già libero.', type: 'warn' };
  if (r.cash < c) return { msg: `Gli spetta lo stipendio fino a fine stagione, ${fmt$(c)}, e nella cassa del club non ci sono.`, type: 'bad' };
  r.cash -= c; delete r.staff[role];
  return { msg: `${s.n} ha restituito il badge.${c ? ` Gli avete pagato ${fmt$(c)}.` : ''}`, type: 'info', done: true };
}
function staffHire(tid, role, k) {
  const r = pres(tid), t = S.teams[tid], c = staffCands(tid, role).find(x => x.k === k), old = clubStaff(tid, role); if (!c) return { msg: 'Ha trovato un altro lavoro.', type: 'warn' };
  if (r.cash < staffSev(tid, role) || r.cash < 0) return { msg: old ? 'In cassa non ci sono i soldi per salutare quello di prima.' : 'La cassa del club è in rosso: prima si pagano i debiti.', type: 'bad' };
  if (old) staffFire(tid, role);
  (r.staff = r.staff || {})[role] = { k, v: c.v, sal: staffSal(t, c.v), up: null };
  addNews(`🤝 <b>${esc(c.n)}</b> entra nello staff dei ${esc(teamName(t))}: ${STAFF_ROLES[role][0].toLowerCase()}.`, 'good');
  return { msg: `${c.n} è dei vostri.`, type: 'good', done: true };
}
/* I corsi: uno a stagione per ciascuno, si sceglie quale voce migliorare. Si paga dalla cassa del club.
   Vale anche per l'allenatore. Con la voce salgono valutazione e stipendio. */
const staffV = (tid, role) => role === 'coach' ? coachV(pres(tid)) : (clubStaff(tid, role) || {}).v;
const courseCost = (tid, role) => presRnd(presVal(S.teams[tid]) * (role === 'coach' ? 0.015 : 0.006) * Math.exp((staffOvr(role, staffV(tid, role)) - 70) / 14));
const courseTo = v => Math.min(VOCE_MAX, v + CORSO_UP);
function courseWhy(tid, role, i) {
  const r = pres(tid), o = role === 'coach' ? r.coach : (r.staff || {})[role];
  if (!o || o.k === 'vice') return 'Il vice è qui solo per ora: niente corsi.';
  if (o.upS === S.season) return 'Quest\'anno il corso l\'ha già fatto.';
  if (i != null && staffV(tid, role)[i] >= VOCE_MAX) return 'Più di così non si migliora: i corsi li tiene lui.';
  if (r.cash < courseCost(tid, role)) return `Per un corso servono ${fmt$(courseCost(tid, role))} e nella cassa del club non ci sono.`;
  return '';
}
function staffCourse(tid, role, i) {
  const no = courseWhy(tid, role, i); if (no) return { msg: no, type: 'warn' };
  const r = pres(tid), t = S.teams[tid], o = role === 'coach' ? r.coach : r.staff[role], v = [...staffV(tid, role)];
  r.cash -= courseCost(tid, role); v[i] = courseTo(v[i]); o.v = v; o.upS = S.season; o.sal = role === 'coach' ? Math.max(o.sal, coachSal(t, o.k, v)) : staffSal(t, v);
  return { msg: `${(role === 'coach' ? coachDef(o.k) : staffDef(role, o.k)).n} torna dal corso con un attestato: ${VOCI[role][i]} a ${v[i]}.`, type: 'good', done: true };
}

/* ---------- Cosa fa ogni voce ---------- */
const coachWin = v => (v[0] - 70) / 15;                      // Tattica: punti di forza della squadra
const coachKids = v => clamp((v[1] - 65) / 30, -1, 1) * 0.6; // Giovani: probabilità di un punto in più (o in meno) d'estate
const coachMood = v => (v[2] - 70) / 16;                     // Gruppo: umore dei tuoi clienti, a settimana
// Fiuto: tra quanti giocatori adatti pesca la proposta (1: porta sempre il migliore). Senza direttore sportivo è il segretario a chiamare
const staffWide = tid => clubStaff(tid, 'ds') ? 1 + Math.round(4 * (1 - staffK(tid, 'ds', 0))) : 5;
const staffSave = tid => 0.07 * staffK(tid, 'ds', 1);        // Trattativa: sconto sugli stipendi
const staffKeep = tid => 0.75 * staffK(tid, 'ds', 2);        // Rapporti: trattenere chi vogliono portarvi via
const growOdds = (tid, kid) => 0.45 * staffK(tid, 'prep', kid ? 0 : 1);
const staffGrow = p => p.team == null || p.age > 30 || p.ovr >= p.pot ? 0 : chance(growOdds(p.team, p.age <= 23)) ? 1 : 0;
const LEGS = 0.8, staffLate = () => S.phase === 'po' || (S.phase === 'reg' && S.week > REG_WEEKS / 2);
const staffLegs = tid => staffLate() ? LEGS * staffK(tid, 'prep', 2) : 0; // Fiato: la squadra regge nella seconda metà
const staffSafe = p => p.team == null ? 1 : 1 - 0.4 * staffK(p.team, 'med', 0);
const healOdds = tid => 0.6 * staffK(tid, 'med', 1);
const staffCare = p => p.team == null ? 1 : 1 - 0.6 * staffK(p.team, 'med', 2);
const staffFill = tid => 0.045 * staffK(tid, 'mkt', 0);
const staffGain = tid => 0.018 * staffK(tid, 'mkt', 1);
const staffFans = tid => Math.round(6 * staffK(tid, 'mkt', 2));
function staffWeek(tid) {
  const o = healOdds(tid); if (o) for (const p of rosterOf(tid)) if (p.injury > 1 && chance(o)) p.injury--;
}
// l'effetto di ogni voce, con i numeri veri, nello stesso ordine di VOCI
function clubFx(tid, role) {
  const n = v => stepTxt(Math.round(v * 10) / 10), pc = v => n(v * 100) + '%', sg = v => (v < 0 ? '−' : '+') + n(Math.abs(v));
  if (role === 'coach') { const v = coachV(pres(tid)), g = coachKids(v); return [`Forza della squadra ${sg(coachWin(v))}`, Math.abs(g) < 0.02 ? 'I ragazzi crescono come al solito' : `D'estate, fino a 23 anni: ${pc(Math.abs(g))} di probabilità di ${g < 0 ? 'perdere un punto' : 'un punto in più'}`, `Umore dei tuoi clienti ${sg(coachMood(v))} a settimana`]; }
  if (role === 'ds') return [staffWide(tid) === 1 ? 'Vi propone sempre il migliore disponibile' : `Vi propone uno dei primi ${staffWide(tid)} disponibili, non sempre il migliore`, `Stipendi più bassi del ${pc(staffSave(tid))}`, `Convince a restare chi volete tenere il ${pc(staffKeep(tid))} delle volte`];
  if (role === 'prep') return [`D'estate, fino a 23 anni: ${pc(growOdds(tid, true))} di probabilità di un punto in più`, `D'estate, dai 24 ai 30: ${pc(growOdds(tid, false))} di probabilità di un punto in più`, `Forza della squadra ${sg(LEGS * staffK(tid, 'prep', 2))} da metà stagione`];
  if (role === 'med') return [`Infortuni in squadra meno frequenti del ${pc(1 - staffSafe({ team: tid }))}`, `${pc(healOdds(tid))} di probabilità a settimana di accorciare uno stop`, `Il calo dell'età rallenta del ${pc(1 - staffCare({ team: tid }))}`];
  return [`Spettatori: ${pc(staffFill(tid))} di posti pieni in più`, `Tv, sponsor e magliette: +${pc(staffGain(tid))}`, `Umore dei tifosi +${staffFans(tid)}`];
}

/* ---------- Le proposte rimaste senza risposta ----------
   Con un direttore sportivo assunto decide lui, secondo carattere e fiuto. Senza, la proposta cade.
   In tutti e due i casi il Mercato racconta com'è finita. */
// quante settimane restano prima che quel mercato chiuda (0: è l'ultima)
const presWeeksLeft = (tid, k) => S.phase !== 'reg' ? 9 : (k === 'swap' ? TRADE_DEADLINE : isEuT(S.teams[tid]) ? EU_REG_WEEKS : SV_REG_WEEKS) - S.week;
function presLog(tid, txt, ok, by, say) { // ok: 1 fatto, 0 no, -1 caduta senza risposta
  const r = pres(tid);
  r.log = [{ turn: S.turn, t: txt, ok, by: by || null, say: say || null }, ...(r.log || [])].slice(0, 8); r.logN = Math.min(8, (r.logN || 0) + 1);
}
const presLogNow = tid => (pres(tid).log || []).filter(x => S.turn - x.turn < 6);
// cosa ne pensa il direttore sportivo: sopra zero dice sì. Più ha fiuto, meno va a caso
function dsScore(tid, x, d) {
  const p = P(x.pid), ros = rosterOf(tid).sort(rotCmp), low = ros[Math.min(ros.length - 1, 8)];
  let s = 0;
  if (x.k === 'sign') s = 0.3 + clamp((p.ovr - (low ? low.ovr : 50)) / 12, -0.3, 0.4) + (p.age <= 23 ? 0.3 : p.age >= 31 ? -0.45 : 0) * d.young - (x.sal > Math.max(presRoom(tid), salMin(tid)) * 0.6 ? 0.45 : 0.05) * d.tight + 0.1 * d.trade;
  if (x.k === 'renew') s = 0.35 + 0.4 * d.loyal - (p.age >= 31 ? 0.5 : 0) * d.young - (x.sal > p.salary * 1.2 ? 0.5 : 0) * d.tight;
  if (x.k === 'sell') s = 0.25 - 0.7 * d.loyal + 0.3 * d.tight + (p.age >= 30 ? 0.3 : p.age <= 23 ? -0.4 : 0) * d.young;
  if (x.k === 'swap') s = 0.1 + (p.ovr - P(x.xid).ovr) / 8 + 0.35 * d.trade - 0.3 * d.loyal + clamp((P(x.xid).age - p.age) / 10, -0.4, 0.4) * d.young;
  return s + gauss() * 0.5 * (1 - 0.85 * voceK(d.v[0]));
}
// perché una proposta non si può più fare
function presGone(tid, x) {
  const p = P(x.pid), n = p ? p.name : 'Il giocatore';
  if (!p || p.retired) return `${n} ha smesso di giocare.`;
  if (x.k === 'renew' || x.k === 'sell') return p.team !== tid ? `${n} non è più nella vostra squadra.` : x.k === 'renew' ? p.years > 1 ? `${n} ha già un contratto nuovo.` : `Il tempo per il rinnovo di ${n} è finito.` : rosterOf(tid).length <= presMin(tid) ? `${n} resta: siete già in pochi.` : `${n} resta: il mercato ha chiuso.`;
  if (p.team !== x.from) return p.team == null ? `${n} si è liberato dal suo club e l'affare è saltato.` : `${n} ha firmato con i ${teamName(teamOf(p))}.`;
  if (x.k === 'swap') return tradeOpen() ? `Lo scambio per ${n} è saltato: un giocatore non è più disponibile.` : `Lo scambio per ${n} è saltato: il mercato ha chiuso.`;
  return `${n} non arriva. ${presWhyNot(tid) || 'Non c\'è più spazio salariale.'}`;
}
const PROP_WHAT = { sign: p => `Prendere ${p.name}`, renew: p => `Rinnovo di ${p.name}`, sell: p => `Vendita di ${p.name}`, swap: (p, y) => `Scambio tra ${y.name} e ${p.name}` };
function propLapse(tid, x) {
  const p = P(x.pid), y = x.xid != null ? P(x.xid) : null, d = clubStaff(tid, 'ds'), t = S.teams[tid], what = PROP_WHAT[x.k](p, y);
  if (!d) {
    const end = x.k === 'sign' ? `nessuno ha risposto a ${p.name} e la proposta è caduta.` : x.k === 'renew' ? `il rinnovo di ${p.name} è rimasto sulla scrivania. Il contratto scade in estate.` : x.k === 'sell' ? `i ${teamName(S.teams[x.to])} si sono stancati di aspettare. ${p.name} resta.` : `i ${teamName(S.teams[p.team])} hanno ritirato lo scambio: ${y.name} resta, ${p.name} non arriva.`;
    presLog(tid, end[0].toUpperCase() + end.slice(1), -1); addNews(`⌛ ${esc(teamName(t))}: ${esc(end)}`); return;
  }
  if (dsScore(tid, x, d) > 0) {
    const res = presAnswer(tid, x.id, true);
    if (res.done) return presLog(tid, { sign: `${p.name} è arrivato: ${fmtM(p.salary)} l'anno.`, renew: `${p.name} ha rinnovato: ${fmtM(p.salary)} l'anno.`, sell: `${p.name} è andato ai ${teamName(S.teams[x.to])}.`, swap: `Scambio fatto: arriva ${p.name}, parte ${y && y.name}.` }[x.k], 1, d.k, d.yes);
    presLog(tid, `${what}: niente da fare. ${res.msg}`, 0, d.k); return;
  }
  presAnswer(tid, x.id, false);
  presLog(tid, `${what}: ha detto no.`, 0, d.k, d.no);
  addNews(`🗂️ ${esc(d.n)}, direttore sportivo dei tuoi ${esc(teamName(t))}, ha deciso: ${esc(what[0].toLowerCase() + what.slice(1))}, no.`);
}
function propsWeek(tid) {
  const r = pres(tid);
  for (const x of [...r.props]) {
    if (!r.props.includes(x)) continue; // una decisione presa qui sopra l'ha già tolta
    if (!presPropOk(tid, x) || (x.sal && presCantPay(tid, P(x.pid), x.sal))) presLog(tid, presGone(tid, x), -1);
    else if (x.exp > S.turn) continue;
    else propLapse(tid, x);
    r.props = r.props.filter(q => q !== x);
  }
}
// le offerte per chi hai messo sul mercato: accettate dal direttore sportivo se non rispondi, mai per un tuo cliente
function bidsWeek(tid) {
  const r = pres(tid), d = clubStaff(tid, 'ds');
  for (const b of r.bids.filter(b => b.exp <= S.turn).sort((a, c) => c.fee - a.fee)) {
    const p = P(b.pid), to = teamName(S.teams[b.to]); if (!r.bids.includes(b) || !p || p.team !== tid) continue;
    if (b.k === 'clause') {
      if (d && b.keep - p.salary <= presRoom(tid) + 0.001 && chance(staffKeep(tid))) { presBidKeep(tid, b.id); presLog(tid, `${p.name} resta: l'ha convinto con ${fmtM(b.keep)} l'anno.`, 1, d.k); }
      else { presBidYes(tid, b.id); presLog(tid, `${p.name} se n'è andato ai ${to}${d ? ': non è riuscito a trattenerlo' : ' e nessuno l\'ha fermato'}.`, d ? 0 : -1, d && d.k); }
      continue;
    }
    const best = r.bids.some(q => q !== b && q.pid === b.pid && q.exp > S.turn && q.fee > b.fee);
    if (!d || isClient(p) || best) {
      presLog(tid, best ? `${p.name}: lasciata cadere l'offerta dei ${to}, ce n'è una migliore.` : isClient(p) && d ? `I ${to} non aspettano più ${p.name}. È un tuo cliente: decidi solo tu.` : `I ${to} si sono stancati di aspettare: ${p.name} resta sul mercato.`, best ? 0 : -1, best && d ? d.k : null);
      continue;
    }
    const res = presBidYes(tid, b.id);
    presLog(tid, res.done ? `${p.name} ${b.k === 'loan' ? 'va in prestito' : 'è stato venduto'} ai ${to}.` : `${p.name} non parte. ${res.msg}`, res.done ? 1 : 0, d.k, res.done ? d.yes : null);
  }
}

/* ---------- Schermate ---------- */
Object.assign(PresUI, {
  staffAv: d => personAv(d.look, 40 + Object.values(CLUB_STAFF).flat().findIndex(x => x.k === d.k)),
  stOvr: (role, v) => { const o = staffOvr(role, v); return `<span class="st-ov"><b class="ovb t-${ovrTier({ ovr: o })}">${o}</b></span>`; },
  stTag: c => c.tag ? `<span class="ptag ${c.tag[0]}">${c.tag[1]}</span>` : '',
  // le tre voci: per chi lavora già da voi anche l'effetto e il corso
  stVoci(role, v, tid) {
    const fx = tid != null ? clubFx(tid, role) : null, up = fx && !courseWhy(tid, role);
    return `<div class="st-vv">${v.map((x, i) => `<div class="st-v"><span>${VOCI[role][i]}</span><i class="st-b"><i class="${x >= 80 ? 'hi' : x < 60 ? 'lo' : ''}" style="width:${x}%"></i></i><b>${x}</b>${up ? `<button type="button" class="st-up" ${x >= VOCE_MAX ? 'disabled' : ''} onclick="UI.presAskCourse(${tid},'${role}',${i})" aria-label="Corso di ${VOCI[role][i]}">+${Math.max(0, courseTo(x) - x)}</button>` : ''}${fx ? `<small>${fx[i]}</small>` : ''}</div>`).join('')}</div>
      ${fx ? `<p class="mu">${courseWhy(tid, role) || `Puoi mandarlo a un corso: tocca il + della voce che vuoi. Uno a stagione, ${fmt$(courseCost(tid, role))}.`}</p>` : ''}`;
  },
  presAskCourse(tid, role, i) {
    const v = staffV(tid, role), to = v.map((x, j) => j === i ? courseTo(x) : x), t = S.teams[tid], old = role === 'coach' ? pres(tid).coach.sal : clubStaff(tid, role).sal, sal = role === 'coach' ? Math.max(old, coachSal(t, pres(tid).coach.k, to)) : staffSal(t, to);
    this.openModal(`<div class="pr"><h3>Corso di ${VOCI[role][i]}?</h3><div class="ln"><span>${VOCI[role][i]}</span><b>${v[i]} → ${to[i]}</b></div><div class="ln"><span>Valutazione</span><b>${staffOvr(role, v)} → ${staffOvr(role, to)}</b></div><div class="ln"><span>Stipendio</span><b>${fmt$(old)} → ${fmt$(sal)}</b></div><div class="ln"><span>Costo del corso</span><b>${fmt$(courseCost(tid, role))}</b></div><p class="mu">Un corso solo a stagione. Paga la cassa del club, che ha ${fmt$(pres(tid).cash)}.</p>
      <div class="actions"><button class="btn primary" id="pr-ok" onclick="UI.closeModal();UI.presDo(staffCourse(${tid},'${role}',${i}),'Corso')">Sì, iscrivilo</button><button class="btn" onclick="UI.closeModal()">Lascia stare</button></div></div>`);
  },
  stHelp: role => qh(`Ogni persona ha tre voci da 0 a 99 e ognuna fa una cosa sola, scritta lì sotto. La <b>valutazione</b> è la media delle tre${role === 'coach' ? ', con la Tattica che conta doppio' : ''}, e lo stipendio la segue. Per migliorarlo mandalo a un corso: scegli tu la voce, una volta a stagione.${role === 'ds' ? ' Quando arriva una proposta hai qualche settimana per rispondere. Se non lo fai decide lui: il <b>carattere</b> dice cosa gli piace, il <b>Fiuto</b> quanto ci prende. Nel Mercato trovi com\'è finita. I tuoi clienti non li tocca mai.' : ''}`, 'Come funzionano le voci'),
  prStaff(tid) {
    if (this.presRole) return `<button class="pv-back" id="st-back" onclick="UI.presStaff(null)">‹ Staff</button>${this.presRole === 'coach' ? this.prCoach(tid) : this.prRole(tid, this.presRole)}`;
    const r = pres(tid), c = coachDef(r.coach.k), row = (role, l, av, n, v) => `<button class="bx st-row" id="st-${role}" onclick="UI.presStaff('${role}')"><span class="rowp">${av}<span class="st-who"><span class="mu">${l}</span><b>${n}</b>${v ? `<span class="mu">${VOCI[role].map((x, i) => `${x} ${v[i]}`).join(' · ')}</span>` : `<span class="ptag r">Posto libero</span>`}</span>${v ? this.stOvr(role, v) : ''}</span></button>`;
    return `<h2 class="pg">Staff</h2><p class="pg-sub">Chi lavora per il club. Tocca un posto per cambiarlo.</p>
      ${row('coach', 'Allenatore', coachAv(c), esc(c.n), coachV(r))}
      ${Object.entries(STAFF_ROLES).map(([k, [l, , i]]) => { const s = clubStaff(tid, k); return row(k, l, s ? this.staffAv(s) : `<div class="pr-av st-no">${ic(i)}</div>`, s ? esc(s.n) : 'Da assumere', s && s.v); }).join('')}
      <div class="bx"><div class="ln"><span>Stipendi dello staff</span><b>${fmt$(r.coach.sal + staffPay(tid))} l'anno</b></div><p class="mu">Li paga la cassa del club e non tolgono spazio ai giocatori.</p></div>`;
  },
  prRole(tid, role) {
    const [l, sub] = STAFF_ROLES[role], s = clubStaff(tid, role), t = S.teams[tid], sev = staffSev(tid, role);
    return `<h2 class="pg">${l}</h2><p class="pg-sub">${sub}</p>
      ${s ? `<div class="bx"><div class="rowp">${this.staffAv(s)}<div><h3>${esc(s.n)}</h3><p class="mu">${fmt$(s.sal)} l'anno</p>${this.stTag(s)}</div>${this.stOvr(role, s.v)}</div>${this.stVoci(role, s.v, tid)}<p class="mu">${s.x}</p>
        <button class="btn bad" id="st-fire" onclick="UI.presAskStaff(${tid},'${role}')">Mandalo via${sev ? ` · ${fmt$(sev)}` : ''}</button></div>` : ''}
      ${this.stHelp(role)}
      <h3 class="tt">${s ? 'Se lo cambi' : 'Chi cerca lavoro'}</h3>
      ${staffCands(tid, role).map(c => `<div class="bx"><div class="rowp">${this.staffAv(c)}<div><h3>${esc(c.n)}</h3>${this.stTag(c)}</div>${this.stOvr(role, c.v)}</div>${this.stVoci(role, c.v)}<p class="mu">${c.x}</p>
        <button class="btn primary st-hire" onclick="UI.presAskStaff(${tid},'${role}','${c.k}')">Assumilo · ${fmt$(staffSal(t, c.v))} l'anno</button></div>`).join('')}`;
  },
  presStaff(role) { this.presRole = role; this.render(); window.scrollTo(0, 0); },
  // cambiare o mandare via: si conferma solo se costa qualcosa
  presAskStaff(tid, role, k) {
    const s = clubStaff(tid, role), sev = staffSev(tid, role), go = k ? `staffHire(${tid},'${role}','${k}')` : `staffFire(${tid},'${role}')`;
    if (!s) return this.presDo(staffHire(tid, role, k), STAFF_ROLES[role][0]);
    this.openModal(`<h3>${k ? `${esc(staffDef(role, k).n)} al posto di ${esc(s.n)}?` : `Mandare via ${esc(s.n)}?`}</h3><p>${sev ? `A ${esc(s.n)} va lo stipendio fino a fine stagione, <b>${fmt$(sev)}</b>. In cassa ci sono ${fmt$(pres(tid).cash)}.` : 'La stagione è finita: non gli dovete niente.'}</p>
      <div class="actions"><button class="btn primary" id="pr-ok" onclick="UI.closeModal();UI.presDo(${go},'${STAFF_ROLES[role][0]}')">Sì</button><button class="btn" onclick="UI.closeModal()">Lascia stare</button></div>`);
  },
  // nel Mercato: chi decide se non rispondi, e com'è finita
  prDs(tid) {
    const d = clubStaff(tid, 'ds');
    return d ? `<button class="bx st-row" id="mk-ds" onclick="UI.presRole='ds';UI.presGo('coach',${tid})"><span class="rowp">${this.staffAv(d)}<span class="st-who"><b>${esc(d.n)}</b><span class="mu">Se non rispondi, decide lui.</span></span>${this.stOvr('ds', d.v)}</span></button>`
      : `<div class="bx"><h3>Nessuno decide al posto tuo</h3><p class="mu">Se non rispondi, le proposte cadono. Un direttore sportivo le deciderebbe da solo.</p><button class="btn" id="mk-ds" onclick="UI.presRole='ds';UI.presGo('coach',${tid})">Assumi un direttore sportivo</button></div>`;
  },
  prLog(tid) {
    const L = presLogNow(tid); if (!L.length) return '';
    return `<h3 class="tt">Com'è finita</h3><div class="bx" id="pr-log">${L.slice(0, 5).map(x => { const d = x.by && staffDef('ds', x.by); return `<div class="st-log"><span class="ptag ${x.ok > 0 ? 'g' : x.ok < 0 ? '' : 'r'}">${x.ok > 0 ? 'Fatto' : x.ok < 0 ? 'Caduta' : 'No'}</span><div><p>${esc(x.t)}</p>${d ? `<p class="mu">${esc(d.n)}${x.say ? `: "${x.say}"` : ' ha deciso per te'}</p>` : ''}</div></div>`; }).join('')}</div>`;
  },
});
