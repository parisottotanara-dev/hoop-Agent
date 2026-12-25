'use strict';
/* ================================================================== */
/* Lo staff del club (richiesta dell'utente del 26/12/2026)            */
/* Oltre all'allenatore il presidente assume quattro persone, ognuna   */
/* con un carattere e un livello da 1 a 5, pagate dalla cassa del      */
/* club. Il direttore sportivo decide da solo le proposte a cui non    */
/* rispondi, e il Mercato racconta sempre com'è finita (r.log).        */
/* Lo stato sta in r.staff[ruolo] = {k, lv, sal, up}: se manca, il     */
/* posto è libero.                                                     */
/* ================================================================== */
const CLUB_LV_MAX = 5;
const STAFF_ROLES = {
  ds: ['Direttore sportivo', 'Il tuo addetto al mercato: se non rispondi, decide lui.', 'deal'],
  prep: ['Preparatore atletico', 'Fa crescere i giocatori durante l\'estate.', 'dumbbell'],
  med: ['Medico', 'Rallenta il calo dei veterani e rimette in piedi i tuoi clienti.', 'bandage'],
  mkt: ['Marketing', 'Porta gente al palazzetto e soldi in cassa.', 'megaphone'],
};
/* ds. tight: attento agli stipendi; trade: voglia di scambiare; young: preferisce i giovani; loyal: tiene chi c'è già
   prep. kid: chi ha fino a 23 anni; adult: chi ne ha da 24 a 30
   med. old: quanto rallenta il calo; heal: quanto accorcia gli stop
   mkt. fill: spettatori; gain: tv, sponsor e magliette; fans: umore della curva */
const CLUB_STAFF = {
  ds: [
    { k: 'calcolatrice', n: 'Guido Calcolatrice', tight: 1, trade: 0, young: 0, loyal: 0, cost: 1, tags: [['g', 'Attento agli stipendi'], ['r', 'Perde qualche occasione']], x: 'Al ristorante divide il conto anche quando mangia da solo.', yes: 'Ho controllato la cifra tre volte. Si poteva fare.', no: 'Troppo caro. Mi è caduta la calcolatrice.', look: ['#e8bd96', 'short', 'none', '#6a6a6a'] },
    { k: 'doppione', n: 'Renzo Doppione', tight: 0, trade: 1, young: 0, loyal: -0.4, cost: 0.9, tags: [['g', 'Adora gli scambi'], ['r', 'Non si affeziona a nessuno']], x: 'Da bambino ha scambiato la bicicletta per una figurina. Dice che ci ha guadagnato.', yes: 'Affare fatto. Mi tremavano le mani dalla gioia.', no: 'Questo ce l\'ho già. Passo.', look: ['#d9a878', 'wavy', 'mustache', '#2a2a2a'] },
    { k: 'primavera', n: 'Ivo Primavera', tight: 0, trade: 0.2, young: 1, loyal: 0, cost: 1, tags: [['g', 'Occhio per i giovani'], ['r', 'I veterani li saluta']], x: 'Sopra i trent\'anni per lui sei un allenatore.', yes: 'Fidati, tra tre anni mi ringrazi.', no: 'Bravo, ma ha la mia età.', look: ['#c68642', 'buzz', 'stubble', '#1a1a1a'] },
    { k: 'bandiera', n: 'Nando Bandiera', tight: -0.3, trade: -0.6, young: 0, loyal: 1, cost: 0.9, tags: [['g', 'Tiene unito il gruppo'], ['r', 'Vende malvolentieri']], x: 'Ha ancora in ufficio la sedia di un giocatore andato via nel 2004.', yes: 'È uno di famiglia. Ho firmato e mi sono commosso.', no: 'Non me la sento. Sono fatto così.', look: ['#e8bd96', 'bald', 'full', '#bdbdbd'] },
  ],
  prep: [
    { k: 'trampolino', n: 'Duccio Trampolino', kid: 1.5, adult: 0, cost: 1, tags: [['g', 'Fa volare i ragazzi'], ['r', 'Ignora gli altri']], x: 'Fa saltare tutti, anche il pranzo.', look: ['#d9a878', 'wavy', 'none', '#4a2f1a'] },
    { k: 'ghisa', n: 'Ivan Ghisa', kid: 0, adult: 1.5, cost: 1, tags: [['g', 'Migliora chi è già forte'], ['r', 'Non ha pazienza con i ragazzi']], x: 'La sua idea di riposo è un peso più leggero.', look: ['#e8bd96', 'bald', 'full', '#5b3a1e'] },
    { k: 'fiatolungo', n: 'Elio Fiatolungo', kid: 0.7, adult: 0.7, cost: 0.85, tags: [['g', 'Lavora con tutti'], ['', 'Senza esagerare']], x: 'Corre mentre parla, così le riunioni durano poco.', look: ['#7a4a2a', 'short', 'none', '#3a3a3a'] },
  ],
  med: [
    { k: 'cerotti', n: 'Dottor Cerotti', old: 0.5, heal: 1.5, cost: 1, tags: [['g', 'Rimette in piedi chiunque'], ['', 'Con i veterani se la cava']], x: 'Una volta ha curato un arbitro. Non se lo perdona.', look: ['#d9a878', 'short', 'goatee', '#9a9a9a'] },
    { k: 'borsafredda', n: 'Professor Borsafredda', old: 1.5, heal: 0.5, cost: 1.05, tags: [['g', 'Allunga le carriere'], ['r', 'Lento con gli infortuni']], x: 'Mette il ghiaccio su tutto. Anche sulla minestra.', look: ['#e8bd96', 'wavy', 'full', '#e0e0e0'] },
    { k: 'brodo', n: 'Zio Brodo', old: 0.8, heal: 0.8, cost: 0.75, tags: [['g', 'Costa poco'], ['', 'Rimedi della nonna']], x: 'Non è ben chiaro di chi sia lo zio. Il brodo però funziona.', look: ['#c68642', 'bald', 'mustache', '#cfcfcf'] },
  ],
  mkt: [
    { k: 'slogan', n: 'Tullio Slogan', fill: 1.5, gain: 0, fans: 0.4, cost: 1, tags: [['g', 'Riempie il palazzetto'], ['', 'Parla solo in rima']], x: 'Vieni a vedere, porta il parroco e il barbiere. È tutto suo.', look: ['#e8bd96', 'short', 'stubble', '#8a4b1c'] },
    { k: 'gadget', n: 'Gaetano Gadget', fill: 0, gain: 1.5, fans: -0.5, cost: 1, tags: [['g', 'Vende di tutto'], ['r', 'Alla curva sembra un bazar']], x: 'Ha messo il logo del club sul tostapane. Il pane viene bene, il logo meno.', look: ['#8d5524', 'buzz', 'goatee', '#2a2a2a'] },
    { k: 'coro', n: 'Ciro Coro', fill: 0.5, gain: 0, fans: 1, cost: 0.85, tags: [['g', 'La curva lo adora'], ['r', 'Con i soldi si distrae']], x: 'Viene dalla curva. Alle riunioni porta il tamburo.', look: ['#c68642', 'wavy', 'full', '#1a1a1a'] },
  ],
};
const staffDef = (role, k) => CLUB_STAFF[role].find(x => x.k === k);
const staffSal = (t, d, lv) => Math.max(5000, presRnd(presVal(t) * (0.001 + 0.001 * lv) * d.cost));
// chi c'è in quel posto, con carattere e livello (null se è libero)
function clubStaff(tid, role) {
  const s = tid != null && presOn(tid) && S.pres && S.pres[tid] && (S.pres[tid].staff || {})[role], d = s && staffDef(role, s.k);
  return d ? { ...d, lv: s.lv, sal: s.sal, up: s.up } : null;
}
// quanto rende in una cosa: livello per carattere, 0 se il posto è libero
const staffK = (tid, role, f) => { const s = clubStaff(tid, role); return s ? s.lv * (s[f] || 0) : 0; };
const staffPay = tid => Object.keys(STAFF_ROLES).reduce((s, k) => s + ((clubStaff(tid, k) || {}).sal || 0), 0);
// i candidati cambiano livello ogni anno: ce n'è sempre uno alle prime armi e uno già pronto
const staffCands = (tid, role) => { const now = clubStaff(tid, role); return CLUB_STAFF[role].map((d, i) => ({ ...d, lv: 1 + (i + S.season + tid) % 3 })).filter(d => !now || d.k !== now.k).sort((a, b) => b.lv - a.lv); };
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
  (r.staff = r.staff || {})[role] = { k, lv: c.lv, sal: staffSal(t, c, c.lv), up: null };
  addNews(`🤝 <b>${esc(c.n)}</b> entra nello staff dei ${esc(teamName(t))}: ${STAFF_ROLES[role][0].toLowerCase()}.`, 'good');
  return { msg: `${c.n} è dei vostri.`, type: 'good', done: true };
}
/* I corsi: una volta a stagione per ciascuno, si paga dalla cassa del club e si sale di un livello.
   Vale anche per l'allenatore: r.coach.up conta i livelli presi con voi. */
const COACH_LV = { bozza: 1, vivaio: 2, pacca: 2, usato: 2, lavagnetta: 3, contropiede: 3, gloria: 3, zona: 3, cronometro: 4, urlovic: 4, vice: 1 };
const COACH_STEP = 0.3; // quanto migliora la squadra per ogni livello
const coachLv = r => Math.min(CLUB_LV_MAX, (COACH_LV[r.coach.k] || 1) + (r.coach.up || 0));
const staffLv = (tid, role) => role === 'coach' ? coachLv(pres(tid)) : (clubStaff(tid, role) || {}).lv || 0;
const courseCost = (tid, role) => presRnd(presVal(S.teams[tid]) * (role === 'coach' ? 0.006 : 0.003) * staffLv(tid, role));
function courseWhy(tid, role) {
  const r = pres(tid), o = role === 'coach' ? r.coach : (r.staff || {})[role];
  if (!o || o.k === 'vice') return 'Il vice è qui solo per ora.';
  if (staffLv(tid, role) >= CLUB_LV_MAX) return 'È già al massimo: i corsi ormai li tiene lui.';
  if ((role === 'coach' ? o.upS : o.up) === S.season) return 'Quest\'anno il corso l\'ha già fatto.';
  if (r.cash < courseCost(tid, role)) return `Nella cassa del club non ci sono ${fmt$(courseCost(tid, role))}.`;
  return '';
}
function staffCourse(tid, role) {
  const no = courseWhy(tid, role); if (no) return { msg: no, type: 'warn' };
  const r = pres(tid); r.cash -= courseCost(tid, role);
  if (role === 'coach') { r.coach.up = (r.coach.up || 0) + 1; r.coach.upS = S.season; }
  else { const o = r.staff[role]; o.lv++; o.up = S.season; o.sal = staffSal(S.teams[tid], staffDef(role, o.k), o.lv); }
  return { msg: `${role === 'coach' ? coachDef(r.coach.k).n : clubStaff(tid, role).n} torna dal corso con un attestato e sale al livello ${staffLv(tid, role)}.`, type: 'good', done: true };
}

/* ---------- Cosa cambia in campo e in cassa ---------- */
const staffSave = tid => { const s = clubStaff(tid, 'ds'); return s ? s.lv * (0.008 + 0.006 * Math.max(0, s.tight)) : 0; }; // sconto sugli stipendi che tratta lui
const staffKeep = tid => 0.15 * ((clubStaff(tid, 'ds') || {}).lv || 0);           // probabilità di convincere chi vogliono portarvi via
const growOdds = (tid, kid) => Math.min(0.6, 0.06 * staffK(tid, 'prep', kid ? 'kid' : 'adult'));
const staffGrow = p => p.team == null || p.age > 30 || p.ovr >= p.pot ? 0 : chance(growOdds(p.team, p.age <= 23)) ? 1 : 0;
const staffCare = p => p.team == null ? 1 : 1 - 0.04 * staffK(p.team, 'med', 'old');
const healOdds = tid => Math.min(0.8, 0.09 * staffK(tid, 'med', 'heal'));
const staffFill = tid => 0.006 * staffK(tid, 'mkt', 'fill');
const staffGain = tid => 0.0024 * staffK(tid, 'mkt', 'gain');
const staffFans = tid => Math.round(staffK(tid, 'mkt', 'fans'));
function staffWeek(tid) {
  const o = healOdds(tid); if (o) for (const p of rosterOf(tid)) if (p.injury > 1 && chance(o)) p.injury--;
}
// cosa sta facendo per voi, con i numeri veri
function clubFx(tid, role) {
  const pc = v => String(Math.round(v * 1000) / 10).replace('.', ',') + '%', out = [];
  if (role === 'ds') out.push(`Quando tratta lui gli stipendi scendono del ${pc(staffSave(tid))}`, `Se vogliono portarvi via qualcuno, lo convince il ${pc(staffKeep(tid))} delle volte`);
  if (role === 'prep') for (const [k, l] of [[true, 'fino a 23 anni'], [false, 'da 24 a 30 anni']]) { const v = growOdds(tid, k); if (v) out.push(`Ogni estate chi ha ${l} ha il ${pc(v)} di probabilità di crescere di un punto in più`); }
  if (role === 'med') out.push(`I giocatori calano il ${pc(0.04 * staffK(tid, 'med', 'old'))} in meno`, `Ogni settimana ha il ${pc(healOdds(tid))} di probabilità di accorciare uno stop`);
  if (role === 'mkt') { const f = staffFill(tid), g = staffGain(tid), n = staffFans(tid); if (f) out.push(`Spettatori: +${pc(f)} dei posti`); if (g) out.push(`Tv, sponsor e magliette: +${pc(g)}`); if (n) out.push(`Umore dei tifosi: ${n > 0 ? '+' : '−'}${Math.abs(n)}`); }
  return out;
}

/* ---------- Le proposte rimaste senza risposta ----------
   Con un direttore sportivo assunto decide lui, secondo carattere e livello. Senza, la proposta cade.
   In tutti e due i casi il Mercato racconta com'è finita. */
// quante settimane restano prima che quel mercato chiuda (0: è l'ultima)
const presWeeksLeft = (tid, k) => S.phase !== 'reg' ? 9 : (k === 'swap' ? TRADE_DEADLINE : isEuT(S.teams[tid]) ? EU_REG_WEEKS : SV_REG_WEEKS) - S.week;
function presLog(tid, txt, ok, by, say) { // ok: 1 fatto, 0 no, -1 caduta senza risposta
  const r = pres(tid);
  r.log = [{ turn: S.turn, t: txt, ok, by: by || null, say: say || null }, ...(r.log || [])].slice(0, 8); r.logN = Math.min(8, (r.logN || 0) + 1);
}
const presLogNow = tid => (pres(tid).log || []).filter(x => S.turn - x.turn < 6);
// cosa ne pensa il direttore sportivo: sopra zero dice sì. Più è bravo, meno va a caso
function dsScore(tid, x, d) {
  const p = P(x.pid), ros = rosterOf(tid).sort(rotCmp), low = ros[Math.min(ros.length - 1, 8)];
  let s = 0;
  if (x.k === 'sign') s = 0.3 + clamp((p.ovr - (low ? low.ovr : 50)) / 12, -0.3, 0.4) + (p.age <= 23 ? 0.3 : p.age >= 31 ? -0.45 : 0) * d.young - (x.sal > Math.max(presRoom(tid), salMin(tid)) * 0.6 ? 0.45 : 0.05) * d.tight + 0.1 * d.trade;
  if (x.k === 'renew') s = 0.35 + 0.4 * d.loyal - (p.age >= 31 ? 0.5 : 0) * d.young - (x.sal > p.salary * 1.2 ? 0.5 : 0) * d.tight;
  if (x.k === 'sell') s = 0.25 - 0.7 * d.loyal + 0.3 * d.tight + (p.age >= 30 ? 0.3 : p.age <= 23 ? -0.4 : 0) * d.young;
  if (x.k === 'swap') s = 0.1 + (p.ovr - P(x.xid).ovr) / 8 + 0.35 * d.trade - 0.3 * d.loyal + clamp((P(x.xid).age - p.age) / 10, -0.4, 0.4) * d.young;
  return s + gauss() * 0.5 * (1 - d.lv / 6);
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
  stLv: lv => `<span class="st-lv" aria-label="Livello ${lv} su ${CLUB_LV_MAX}">${'<i class="pip"></i>'.repeat(lv)}${'<i class="pip off"></i>'.repeat(CLUB_LV_MAX - lv)}<small>Livello ${lv}</small></span>`,
  stTags: l => `<div class="ptags">${l.map(([k, x]) => `<span class="ptag ${k}">${x}</span>`).join('')}</div>`,
  prStaff(tid) {
    if (this.presRole) return `<button class="pv-back" id="st-back" onclick="UI.presStaff(null)">‹ Staff</button>${this.presRole === 'coach' ? this.prCoach(tid) : this.prRole(tid, this.presRole)}`;
    const r = pres(tid), c = coachDef(r.coach.k), row = (role, l, av, n, lv) => `<button class="bx st-row" id="st-${role}" onclick="UI.presStaff('${role}')"><span class="rowp">${av}<span class="st-who"><span class="mu">${l}</span><b>${n}</b>${lv ? this.stLv(lv) : `<span class="ptag r">Posto libero</span>`}</span></span></button>`;
    return `<h2 class="pg">Staff</h2><p class="pg-sub">Chi lavora per il club. Tocca un posto per cambiarlo.</p>
      ${row('coach', 'Allenatore', coachAv(c), esc(c.n), coachLv(r))}
      ${Object.entries(STAFF_ROLES).map(([k, [l, , i]]) => { const s = clubStaff(tid, k); return row(k, l, s ? this.staffAv(s) : `<div class="pr-av st-no">${ic(i)}</div>`, s ? esc(s.n) : 'Da assumere', s && s.lv); }).join('')}
      <div class="bx"><div class="ln"><span>Stipendi dello staff</span><b>${fmt$(r.coach.sal + staffPay(tid))} l'anno</b></div><p class="mu">Li paga la cassa del club e non tolgono spazio ai giocatori.</p></div>`;
  },
  prCourse(tid, role) {
    const no = courseWhy(tid, role);
    return `<button class="btn" id="st-up" ${no ? 'disabled' : ''} onclick="UI.presDo(staffCourse(${tid},'${role}'),'Corso')">Mandalo a un corso${staffLv(tid, role) < CLUB_LV_MAX ? ` · ${fmt$(courseCost(tid, role))}` : ''}</button><p class="mu">${no || 'Sale di un livello. Un corso a stagione.'}</p>`;
  },
  prRole(tid, role) {
    const [l, sub] = STAFF_ROLES[role], s = clubStaff(tid, role), t = S.teams[tid], sev = staffSev(tid, role);
    return `<h2 class="pg">${l}</h2><p class="pg-sub">${sub}</p>
      ${s ? `<div class="bx"><div class="rowp">${this.staffAv(s)}<div><h3>${esc(s.n)}</h3>${this.stLv(s.lv)}<p class="mu">${fmt$(s.sal)} l'anno</p></div></div>${this.stTags(s.tags)}<p class="mu">${s.x}</p>
        ${clubFx(tid, role).map(x => `<div class="st-fx">${ic('check')}<span>${x}</span></div>`).join('')}
        ${this.prCourse(tid, role)}<button class="btn bad" id="st-fire" onclick="UI.presAskStaff(${tid},'${role}')">Mandalo via${sev ? ` · ${fmt$(sev)}` : ''}</button></div>` : ''}
      ${role === 'ds' ? qh('Lui ti porta le proposte e tu hai qualche settimana per dire sì o no. Se non rispondi decide da solo, secondo il suo <b>carattere</b>: c\'è chi guarda gli stipendi, chi scambia volentieri, chi vuole solo ragazzi. Più il <b>livello</b> è alto, meno sbaglia. Nel Mercato trovi scritto com\'è finita. I tuoi clienti non li tocca mai. Se il posto è libero, le proposte senza risposta cadono.', 'Come decide') : ''}
      <h3 class="tt">${s ? 'Se lo cambi' : 'Chi cerca lavoro'}</h3>
      ${staffCands(tid, role).map(c => `<div class="bx"><div class="rowp">${this.staffAv(c)}<div><h3>${esc(c.n)}</h3>${this.stLv(c.lv)}</div></div>${this.stTags(c.tags)}<p class="mu">${c.x}</p>
        <button class="btn primary st-hire" onclick="UI.presAskStaff(${tid},'${role}','${c.k}')">Assumilo · ${fmt$(staffSal(t, c, c.lv))} l'anno</button></div>`).join('')}`;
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
    return d ? `<button class="bx st-row" id="mk-ds" onclick="UI.presRole='ds';UI.presGo('coach',${tid})"><span class="rowp">${this.staffAv(d)}<span class="st-who"><b>${esc(d.n)}</b>${this.stLv(d.lv)}<span class="mu">Se non rispondi, decide lui.</span></span></span></button>`
      : `<div class="bx"><h3>Nessuno decide al posto tuo</h3><p class="mu">Se non rispondi, le proposte cadono. Un direttore sportivo le deciderebbe da solo.</p><button class="btn" id="mk-ds" onclick="UI.presRole='ds';UI.presGo('coach',${tid})">Assumi un direttore sportivo</button></div>`;
  },
  prLog(tid) {
    const L = presLogNow(tid); if (!L.length) return '';
    return `<h3 class="tt">Com'è finita</h3><div class="bx" id="pr-log">${L.slice(0, 5).map(x => { const d = x.by && staffDef('ds', x.by); return `<div class="st-log"><span class="ptag ${x.ok > 0 ? 'g' : x.ok < 0 ? '' : 'r'}">${x.ok > 0 ? 'Fatto' : x.ok < 0 ? 'Caduta' : 'No'}</span><div><p>${esc(x.t)}</p>${d ? `<p class="mu">${esc(d.n)}${x.say ? `: "${x.say}"` : ' ha deciso per te'}</p>` : ''}</div></div>`; }).join('')}</div>`;
  },
});
