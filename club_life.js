'use strict';
/* ================================================================== */
/* La vita del club (scelte dell'utente del 22/12/2026, via il 29/12): */
/* lavori al palazzetto, sponsor sulla maglia e sul palazzetto,        */
/* giovanili, scelta al Draft, presidente rivale e derby, imprevisti   */
/* da presidente, sala dei trofei, maglie ritirate e traguardi.        */
/* Tutto sta in pres(tid), con campi che possono mancare. I costi sono */
/* in percentuale del valore del club, così valgono in Europa e in     */
/* America. Le schermate (LifeUI) si uniscono a PresUI.                */
/* ================================================================== */
const lifePc = (tid, k) => presRnd(presVal(S.teams[tid]) * k / 100);

/* ---------- Lavori al palazzetto: uno alla volta ----------
   c: costo in % del valore · w: settimane · gate: incasso dei biglietti · fill: gente in più · seats: posti in più ·
   fans: umore · off: posti chiusi durante i lavori */
const WORKS = {
  bar: { n: 'Bar interno', c: 1.5, w: 4, gate: 0.03, x: 'I panini, finalmente, sono di oggi.', fx: 'incasso dei biglietti +3%' },
  tab: { n: 'Tabellone gigante', c: 2.5, w: 5, fill: 0.02, fans: 2, x: 'Si vede il replay anche dal parcheggio.', fx: 'spettatori +2%, tifosi +2' },
  curva: { n: 'Curva nuova', c: 3.5, w: 8, fill: 0.03, seats: 0.1, fans: 2, off: 0.1, x: 'Più posti per chi urla, meno per chi si siede.', fx: 'posti +10%, spettatori +3%, tifosi +2' },
  vip: { n: 'Tribuna vip', c: 5, w: 6, gate: 0.08, fans: -2, x: 'Poltrone, tartine e nessuno che guarda la partita.', fx: 'incasso dei biglietti +8%, tifosi −2' },
  anello: { n: 'Secondo anello', c: 8, w: 12, fill: 0.05, seats: 0.2, off: 0.15, need: 'curva', x: 'Dall\'ultima fila il pallone è una leggenda che si tramanda.', fx: 'posti +20%, spettatori +5%' },
};
const lifeR = tid => presOn(tid) && S.pres && S.pres[tid] || {};
const workHas = (tid, k) => !!(lifeR(tid).works || {})[k];
const workSum = (tid, f) => Object.keys(lifeR(tid).works || {}).reduce((s, k) => s + (WORKS[k] && WORKS[k][f] || 0), 0);
const presSeats = tid => { const now = lifeR(tid).work; return Math.round(presCap(S.teams[tid]) * (1 + workSum(tid, 'seats')) * (1 - (now && WORKS[now.k].off || 0)) / 50) * 50; };
const lifeGate = tid => 1 + workSum(tid, 'gate');
const workCost = (tid, k) => lifePc(tid, WORKS[k].c);
function workWhy(tid, k) {
  const r = pres(tid), w = WORKS[k];
  if (workHas(tid, k)) return 'Fatto.';
  if (r.work) return r.work.k === k ? `Pronto tra ${weeksTxt(r.work.left)}.` : 'Un cantiere alla volta.';
  if (w.need && !workHas(tid, w.need)) return `Prima serve: ${WORKS[w.need].n.toLowerCase()}.`;
  if (r.cash < workCost(tid, k)) return 'In cassa non ci sono i soldi.';
  return '';
}
function workStart(tid, k) {
  const no = workWhy(tid, k); if (no) return { msg: no, type: 'warn' };
  const r = pres(tid), w = WORKS[k];
  r.cash -= workCost(tid, k); r.work = { k, left: w.w, tot: w.w };
  addNews(`🏗️ Cominciano i lavori dai ${esc(teamName(S.teams[tid]))}: ${w.n.toLowerCase()}, pronto tra ${weeksTxt(w.w)}.`);
  return { msg: `Si parte: ${w.n.toLowerCase()} pronto tra ${weeksTxt(w.w)}.`, type: 'good', done: true };
}
function workWeek(tid) {
  const r = pres(tid), w = r.work; if (!w || --w.left > 0) return;
  (r.works = r.works || {})[w.k] = S.season; r.work = null;
  addNews(`🏗️ Lavori finiti dai ${esc(teamName(S.teams[tid]))}: ${WORKS[w.k].n.toLowerCase()}. ${WORKS[w.k].x}`, 'gold');
  if (w.k !== 'vip') fanAct(tid, `Inaugurazione: ${WORKS[w.k].n.toLowerCase()}`, 3);
}

/* ---------- Sponsor: più ti vergogni, più pagano ----------
   Quattro livelli per la maglia (un anno) e per il nome del palazzetto (tre anni). v: % del valore l'anno, f: umore dei tifosi */
const SPON_LV = [['Serio', 'g'], ['Simpatico', ''], ['Discutibile', ''], ['Imbarazzante', 'r']];
const KIT_FX = [[1, 2], [1.5, 0], [2.2, -3], [3.2, -6]], NAME_FX = [[0.45, 0], [0.75, -2], [1.1, -4], [1.6, -7]];
const KIT_BASE = 0.8, NAME_YEARS = 3; // la maglia sta già nei guadagni normali: quella parte ora la porti a casa tu
const SPONS = [
  [['Banca Risparmiotti', 'Risparmiotti Forum', 'Logo piccolo, grigio, elegante. Pagano anche in modo piccolo.'], ['Assicurazioni Forsechesì', 'Forsechesì Arena', 'Hanno letto il contratto tre volte. A voce alta.'], ['Studio Notarile Calamaio', 'PalaCalamaio', 'Una firma discreta sul petto. In triplice copia.']],
  [['Mozzarelle Nonna Pina', 'PalaMozzarella', 'La mucca sulla manica piace ai bambini. Due mozzarelle a partita per la panchina.'], ['Gelati Brividone', 'PalaBrividone', 'Un pinguino sul petto. A gennaio fa un po\' impressione.'], ['Pizzeria Quattro Falli', 'PalaQuattroFalli', 'Al quinto fallo offrono loro. Gli arbitri sono già clienti.']],
  [['Materassi Dormibene', 'Dormibene Arena', 'Scritta sul petto: "Noi sì che dormiamo in difesa".'], ['Spurghi Ermete', 'PalaErmete', 'Slogan sulla schiena: "Dove passiamo noi non resta niente".'], ['Parrucchini Mistral', 'PalaMistral', 'Promettono di resistere al contropiede. Nessuno ha chiesto cosa.']],
  [['Lassativi Lampo', 'PalaLampo', 'La scritta va sul retro dei pantaloncini. Non è trattabile.'], ['Pannoloni Quarto Tempo', 'Arena Quarto Tempo', 'Lo slogan è "Tranquillo anche ai supplementari".'], ['Pomata Prurigò', 'PalaPrurigò', 'Durante i time out un signore mostra come si applica.']],
];
const sponV = (tid, lv, name, k) => Math.round(presVal(S.teams[tid]) * (name ? NAME_FX : KIT_FX)[lv][0] / 100 * k / 1000) * 1000;
const sponNew = name => SPON_LV.map((_, lv) => ({ lv, i: randi(0, SPONS[lv].length - 1), k: Math.round(rand(0.9, 1.1) * 100) / 100 }));
const sponName = (o, name) => SPONS[o.lv][o.i][name ? 1 : 0];
const yearLeft = () => Math.max(1, TURNS_PER_YEAR - yearWeek());
const kitNow = tid => { const k = lifeR(tid).kit; return k && k.s === S.season ? k : null; };
const nameNow = tid => { const n = lifeR(tid).nam; return n && n.until >= S.season ? n : null; };
const hallName = tid => { const n = nameNow(tid); return n ? sponName(n, 1) : `Palazzetto di ${S.teams[tid].city}`; };
// quanto pagano: la maglia è per la stagione, e a stagione iniziata si paga solo quello che resta
const kitPay = (tid, o) => Math.round(sponV(tid, o.lv, 0, o.k) * Math.min(1, yearLeft() / TURNS_PER_YEAR) / 1000) * 1000;
function kitSign(tid, i, auto) {
  const r = pres(tid), o = (r.kitO || [])[i]; if (!o || kitNow(tid)) return { msg: 'Per questa stagione la maglia ha già uno sponsor.', type: 'warn' };
  const v = kitPay(tid, o); r.kit = { ...o, s: S.season, wk: Math.round(v / yearLeft()), v }; r.kitO = null;
  addNews(`👕 Sulla maglia dei ${esc(teamName(S.teams[tid]))} c'è scritto <b>${sponName(o)}</b>: ${fmt$(v)}${auto ? '. Ha firmato la segretaria, perché nessuno rispondeva' : ''}.`, o.lv === 3 ? 'warn' : 'good');
  return { msg: `${sponName(o)} sulla maglia fino a fine stagione.`, type: 'good', done: true };
}
function nameSign(tid, i) {
  const r = pres(tid), o = (r.namO || [])[i]; if (!o || nameNow(tid)) return { msg: 'Il palazzetto ha già un nome.', type: 'warn' };
  r.nam = { ...o, from: S.season, until: S.season + NAME_YEARS - 1, v: sponV(tid, o.lv, 1, o.k) }; r.namO = null;
  addNews(`🏟️ Da oggi i ${esc(teamName(S.teams[tid]))} giocano al <b>${sponName(o, 1)}</b>.`, o.lv === 3 ? 'warn' : 'good');
  return { msg: `Benvenuti al ${sponName(o, 1)}.`, type: 'good', done: true };
}
// i tifosi al nome nuovo si abituano: dopo il primo anno pesa la metà
const nameFans = n => Math.round(NAME_FX[n.lv][1] * (n.from === S.season ? 1 : 0.5));
const lifeInc = tid => { const k = kitNow(tid), n = nameNow(tid); return (k ? k.wk : 0) + (n ? n.v / TURNS_PER_YEAR : 0); };
// quello che i lavori e gli sponsor cambiano nell'umore dei tifosi (fanWhy)
function lifeFans(tid) {
  const out = [], k = kitNow(tid), n = nameNow(tid), w = workSum(tid, 'fans');
  if (k && KIT_FX[k.lv][1]) out.push([k.lv ? `Sulla maglia c'è "${sponName(k)}"` : 'Una maglia seria', KIT_FX[k.lv][1]]);
  if (n && nameFans(n)) out.push([`Si gioca al ${sponName(n, 1)}`, nameFans(n)]);
  if (w) out.push([w > 0 ? 'Il palazzetto è più bello' : 'Tribuna vip: troppe tartine', w]);
  return out;
}

/* ---------- Giovanili (Europa) ---------- */
const lifeKids = tid => Object.values(S.players).filter(p => p.school && p.eclub === tid && !p.retired).sort((a, b) => b.age - a.age || b.pot - a.pot);
const KID_SAY = ['Tira anche mentre dorme. Il compagno di stanza ha chiesto il trasferimento.', 'Buone mani, testa sulle nuvole. Le nuvole sono alla sua altezza.', 'Difende su tutti, anche sul bidello.', 'La mamma chiama l\'allenatore dopo ogni partita. Ha sempre ragione lei.', 'Salta così in alto che quando scende è già lunedì.', 'A scuola va male in tutto, tranne che in geometria del passaggio.', 'Mangia per tre. In mensa lo marcano a uomo.', 'Non ha mai perso a un due contro due in cortile. Il cortile è suo, però.'];
const kidSay = p => KID_SAY[p.id % KID_SAY.length];
const kidSal = (tid, p) => clamp(rs(euValue(p), tid), EU_MIN, EU_MAX);
function kidWhy(tid, p) {
  if (presCount(tid) >= presMax(tid)) return 'La rosa è piena: prima libera un posto.';
  if (kidSal(tid, p) > presRoom(tid) + 0.001) return 'Non c\'è spazio salariale per il suo primo stipendio.';
  return '';
}
function kidUp(tid, pid) {
  const p = P(pid), r = pres(tid); if (!p || !p.school || p.eclub !== tid) return { msg: 'Non è più nelle vostre giovanili.', type: 'warn' };
  const no = kidWhy(tid, p); if (no) return { msg: no, type: 'warn' };
  signContract(p, tid, kidSal(tid, p), 3); p.homeKid = tid; p.presIn = S.season; p.fz = 'E'; p.promise = null;
  if (r.kidF !== S.season) { r.kidF = S.season; fanAct(tid, `${p.name}, un ragazzo di casa, in prima squadra`, 2); }
  fixNums(false);
  return { msg: `${p.name} è in prima squadra. Ha già sbagliato spogliatoio.`, type: 'good', done: true };
}
function kidStay(tid, pid) { (pres(tid).kidW = pres(tid).kidW || {})[pid] = S.season; return { msg: 'Un altro anno con i ragazzi. Se ne riparla d\'estate.', type: 'info' }; }
const kidAsk = tid => isEuT(S.teams[tid]) ? lifeKids(tid).filter(p => p.age >= 17 && (pres(tid).kidW || {})[p.id] !== S.season) : [];
// ogni estate nelle giovanili ci sono almeno due ragazzi da guardare
function kidFill(tid) {
  const t = S.teams[tid]; if (!isEuT(t)) return;
  for (let n = lifeKids(tid).filter(p => p.age >= 17 && p.age <= 18).length; n < 2; n++) {
    const p = newPlayer('prospect'); setNat(p, chance(0.7) ? EU_NAT[t.lg] : pick(EU_FOREIGN.filter(x => x !== 'USA')));
    p.age = randi(17, 18); p.ovr = clamp(Math.round(53 - (19 - p.age) * 2 + gauss() * 4), 40, 66); p.pot = clamp(Math.round(p.ovr + rand(8, 28) + (19 - p.age) * 2), p.ovr + 4, 96);
    p.school = euYouth(p, t); p.agency = chance(0.2) ? pickRival() : null; S.players[p.id] = p;
  }
  for (const p of lifeKids(tid)) p.scouted = true; // i ragazzi di casa li vedi ogni giorno
}

/* ---------- Il Draft in diretta (America) ----------
   Le scelte prima della vostra si fanno davvero (S.dp, runDraft in game.js le ripete), poi tocca al presidente. */
const draftMine = tid => S.phase === 'draft' && S.dp && S.dp.s === S.season ? (S.dp.wait && S.dp.wait.tid === tid ? S.dp.wait : null) : null;
function lifeDraft() {
  if (S.phase !== 'draft' || S.dp && S.dp.s === S.season && S.dp.wait) return;
  if (!presTeams().some(id => !isEuT(S.teams[id]))) return;
  const dp = draftPlan(); dp.wait = draftRun(dp, tid => presOn(tid));
}
// il consiglio: tra i migliori rimasti, secondo le stime che vedi anche tu, con un occhio al ruolo che manca
function draftTip(tid) {
  const l = draftLeft(S.dp).slice(0, 12), nd = teamNeeds(tid).filter(n => n.lvl > 0)[0], v = p => shownPot(p) * 0.55 + shownOvr(p) * 0.45 + (nd && nd.pos === p.pos ? 2 : 0);
  const p = [...l].sort((a, b) => v(b) - v(a))[0]; return p ? { p, need: !!(nd && nd.pos === p.pos) } : null;
}
function draftTake(tid, pid) {
  const w = draftMine(tid), p = P(pid); if (!w || !p || !draftLeft(S.dp).includes(p)) return { msg: 'L\'hanno già preso.', type: 'warn' };
  S.dp.seq.push(pid); (S.dp.me = S.dp.me || []).push(pid); S.dp.wait = null;
  if (S.dp.seq.length < 60) S.dp.wait = draftRun(S.dp, id => presOn(id)) || { tid: null };
  return { msg: `Con la scelta ${w.n} i ${S.teams[tid].name} prendono ${p.name}. Il cappellino gli sta largo.`, type: 'good', done: true };
}

/* ---------- Il presidente rivale e il derby ---------- */
const DERBY = [5, 17], DERBY_F = 6;
const RIVS = [
  { n: 'Commendator Ottone Spocchia', x: 'Arriva al palazzetto in elicottero. Abita dall\'altra parte della strada.', say: 'Il derby? Pensavo fosse un\'amichevole di beneficenza.', look: ['#e8bd96', 'bald', 'mustache', '#cfcfcf'] },
  { n: 'Ersilio Tuttomio', x: 'Ha fatto stampare la sua faccia sui biglietti. Anche sui tuoi.', say: 'Ho mandato dei fiori alla loro panchina. Crisantemi.', look: ['#d9a878', 'wavy', 'full', '#7d7d7d'] },
  { n: 'Barone Fulgenzio Boriosi', x: 'Barone non lo è, ma il biglietto da visita dice così.', say: 'Loro hanno i tifosi. Noi abbiamo i congiuntivi.', look: ['#e8bd96', 'short', 'goatee', '#a8a8a8'] },
  { n: 'Chuck Portafoglio', x: 'Paga tutto in contanti e si fa sempre dare il resto.', say: 'Quanto costa il loro palazzetto? No, solo per il parcheggio.', look: ['#c68642', 'buzz', 'full', '#3b2a1a'] },
  { n: 'Duilio Sputasentenze', x: 'Commenta le vostre partite in televisione. Anche quelle che non ha visto.', say: 'Li rispetto molto. Come si rispettano i semafori.', look: ['#d9a878', 'short', 'stubble', '#5a5a5a'] },
  { n: 'Rocky Querela', x: 'Ha denunciato un arbitro, due giornali e un piccione.', say: 'Se perdiamo faccio ricorso. Il ricorso è già scritto.', look: ['#8d5524', 'bald', 'goatee', '#2a2a2a'] },
];
const rivFree = k => { const u = presTeams().map(id => (S.pres[id] || {}).riv).filter(Boolean).map(v => v.k); for (let i = 0; i < RIVS.length; i++) if (!u.includes((k + i) % RIVS.length)) return (k + i) % RIVS.length; return k; };
function lifeRival(tid) {
  const r = pres(tid), t = S.teams[tid];
  if (r.riv && !presOn(r.riv.tid)) return r.riv;
  const o = (isEuT(t) ? euTeams(t.lg) : LT().filter(x => confOf(x) === confOf(t))).filter(x => x.id !== tid && !presOn(x.id)); if (!o.length) return null;
  const d = x => (x.city === t.city ? -99 : 0) + Math.abs(teamStrength(x.id) - teamStrength(tid)) + Math.abs(x.market - t.market) * 8;
  return r.riv = { tid: o.sort((a, b) => d(a) - d(b))[0].id, k: rivFree((tid * 5 + S.season) % RIVS.length), w: 0, l: 0 };
}
const rivDef = tid => RIVS[lifeRival(tid).k];
const derbyWeek = tid => S.phase === 'reg' && (lifeR(tid).dby || {}).s === S.season && lifeR(tid).dby.w === S.week;
const derbyHome = (tid, w) => (DERBY.indexOf(w) + S.season + tid) % 2 === 0;
// la settimana del derby si giocano contro per forza, e chi doveva affrontarli gioca tra sé (come a Natale)
function derbySet(tid) {
  const v = lifeRival(tid), m = S.nextRound; if (!v || !m || !m[tid]) return;
  const b = v.tid, x = m[tid].opp, y = m[b] ? m[b].opp : null, h = derbyHome(tid, S.week);
  if (x !== b) { if (y != null) { m[x] = { opp: y, home: true }; m[y] = { opp: x, home: false }; } else delete m[x]; }
  m[tid] = { opp: b, home: h }; m[b] = { opp: tid, home: !h };
  pres(tid).dby = { s: S.season, w: S.week };
}
function derbyPlayed(tid, g) {
  const r = pres(tid), v = r.riv, d = rivDef(tid), k = g.win ? 1 : -1, bet = r.bet || 0, sc = `${Math.max(g.us, g.them)}-${Math.min(g.us, g.them)}`;
  r.dby.done = true; r.bet = 0; v[g.win ? 'w' : 'l']++;
  fanAct(tid, g.win ? 'Derby vinto' : 'Derby perso', k * (DERBY_F + bet));
  const s = g.win ? `${d.n} è uscito dalla porta di servizio. ${bet ? 'Con quello che gli avevi risposto, in città non si parla d\'altro.' : 'In città hanno suonato i clacson fino alle tre.'}` : `${d.n} ha fatto il giro del campo salutando. Due volte.${bet ? ' E ha citato la tua risposta, parola per parola.' : ''}`;
  r.evR = { ic: 'flame', t: `Derby ${g.win ? 'vinto' : 'perso'} ${sc}`, s, fx: `Tifosi ${k > 0 ? '+' : '−'}${DERBY_F + bet}: il derby vale doppio.`, ok: g.win, at: S.turn };
  addNews(`🔥 Derby: i ${esc(teamName(S.teams[tid]))} ${g.win ? 'battono' : 'perdono con'} i ${esc(teamName(S.teams[v.tid]))} ${sc}.`, g.win ? 'gold' : 'bad');
}

/* ---------- Imprevisti da presidente ----------
   when: quando può succedere · x: il racconto · ch: le scelte. In una scelta c è il costo in % del valore (la cassa deve averlo),
   p la probabilità vera che vada bene; ok e ko: f tifosi, m cassa in %, mor rapporto col cliente, t il racconto, go(tid, e) altro.
   Come quelli del procuratore vanno decisi prima di andare avanti (richiesta dell'utente del 29/12/2026): per questo una scelta è
   sempre gratis, d, e la usano da sola le simulazioni */
const PEV = [
  { k: 'pioggia', ic: 'home', t: 'Piove dentro il palazzetto', x: () => 'Una goccia cade sul cerchio di centrocampo. L\'arbitro ha chiesto un ombrello.', when: (tid, r) => !workHas(tid, 'anello'), d: 2, ch: [
    { l: 'Rifai il tetto', c: 0.8, ok: { f: 4, t: 'Il tetto è nuovo e la curva ha applaudito gli operai. Uno ha firmato autografi.' } },
    { l: 'Un secchio e via', p: 0.5, ok: { t: 'Il secchio ha retto e nessuno ci ha fatto caso. Alla fine è stato il migliore in campo.' }, ko: { f: -7, t: 'Il secchio si è rovesciato durante un contropiede. Il video ha fatto il giro del mondo.' } },
    { l: '"È una scenografia"', ok: { f: -2, t: 'Non ci ha creduto nessuno. Però ora la goccia ha un nome: Gina.' } }] },
  { k: 'dorme', ic: 'users', t: 'L\'allenatore dorme in panchina', x: r => `Nel terzo quarto le telecamere hanno inquadrato ${coachDef(r.coach.k).n} con gli occhi chiusi. Russava a tempo con l'inno.`, when: (tid, r) => r.coach.k !== 'vice', d: 1, ch: [
    { l: 'Multa pubblica', ok: { f: 3, t: 'La gente ha apprezzato. Lui un po\' meno: per un mese prepara le partite senza entusiasmo.', go: tid => lifeMood(tid, -0.6, 4) }, x: 'per 4 settimane la squadra rende un po\' meno' },
    { l: '"Stava visualizzando"', ok: { f: -2, t: 'Ora i tifosi portano le mascherine per dormire. Con i vostri colori, almeno.' } },
    { l: 'Regalagli un caffè in diretta', p: 0.6, ok: { f: 5, t: 'La scenetta è piaciuta a tutti. Il bar all\'angolo ha chiamato il caffè come lui.' }, ko: { f: -4, t: 'Il caffè era decaffeinato. Se ne sono accorti in diretta.' } }] },
  { k: 'invasore', ic: 'party', t: 'Un tifoso è entrato in campo', x: () => 'Ha rubato palla, ha segnato e ha salutato la nonna. Il canestro era più bello di molti dei vostri.', d: 0, ch: [
    { l: 'Fallo accompagnare fuori', ok: { f: -2, t: 'È uscito tra gli applausi. I fischi erano per te.' } },
    { l: 'Invitalo a tirare all\'intervallo', p: 0.65, ok: { f: 6, t: 'Ha segnato da metà campo. Adesso la nonna è abbonata.' }, ko: { f: -3, m: -0.2, t: 'Ha tirato giù il ferro. Il canestro nuovo lo avete pagato voi.' } },
    { l: 'Regalagli un abbonamento', c: 0.1, ok: { f: 3, t: 'Alla partita dopo ci hanno provato in undici. Ma con simpatia.' } }] },
  { k: 'doccia', ic: 'gear', t: 'Docce fredde', x: () => 'La caldaia si è rotta e i giocatori escono dallo spogliatoio blu. Uno ha chiesto asilo alla squadra ospite.', d: 2, ch: [
    { l: 'Cambia la caldaia', c: 0.5, ok: { t: 'Acqua calda per tutti e squadra riconoscente: per un mese corrono di più.', go: tid => lifeMood(tid, 0.6, 4) }, x: 'per 4 settimane la squadra rende un po\' di più' },
    { l: 'Fredda solo per gli ospiti', p: 0.55, ok: { f: 4, t: 'Gli ospiti sono usciti senza lavarsi. In curva cantano ancora la canzone dello shampoo.' }, ko: { f: -2, m: -0.4, t: 'La lega ha trovato il rubinetto e vi ha dato una multa.' } },
    { l: '"Fa bene alla circolazione"', ok: { t: 'La circolazione è migliorata. L\'umore no: per un mese la squadra rende meno.', go: tid => lifeMood(tid, -0.6, 4) }, x: 'per 4 settimane la squadra rende un po\' meno' }] },
  { k: 'giornale', ic: 'news', t: 'Un giornalista ha una domanda', x: () => '"Presidente, è vero che lei non conosce la regola dei tre secondi?" La sala stampa ha smesso di masticare.', d: 1, ch: [
    { l: 'Spiegagliela', p: 0.5, ok: { f: 5, t: 'Spiegazione perfetta, con esempio pratico in mezzo alla sala. Applausi.' }, ko: { f: -5, t: 'Hai spiegato il fuorigioco. Il titolo si è scritto da solo.' } },
    { l: '"Prossima domanda"', ok: { f: -1, t: 'La prossima domanda era la stessa, ma più lenta.' } },
    { l: 'Offri il buffet', c: 0.15, ok: { f: 2, t: 'L\'articolo parla per metà delle tartine. L\'altra metà è molto gentile.' } }] },
  { k: 'cugino', ic: 'users', t: 'Il cugino del sindaco vuole giocare', x: () => 'Ha 41 anni e un ginocchio in affitto. Il sindaco però decide i permessi del parcheggio.', d: 2, ch: [
    { l: 'Un minuto a partita finita', p: 0.6, ok: { f: 3, m: 0.3, t: 'Ha segnato un libero e pianto. Il Comune vi ha tolto la tassa sul parcheggio.' }, ko: { f: -4, t: 'La partita non era finita. Adesso sì.' } },
    { l: 'Mettilo alla cassa del bar', ok: { m: 0.1, t: 'Al bar è un fenomeno: dà il resto dietro la schiena. Gli incassi salgono.' } },
    { l: '"Le faremo sapere"', ok: { m: -0.1, t: 'Il lunedì dopo c\'erano dodici multe nel parcheggio. Tutte vostre.' } }] },
  { k: 'buio', ic: 'spark', t: 'Salta la luce durante la partita', x: () => 'Buio completo. Quando è tornata la luce, il punteggio era cambiato e nessuno sa come.', d: 2, ch: [
    { l: 'Rimborsa i biglietti', c: 0.6, ok: { f: 6, t: 'Rimborso a tutti, anche a chi era entrato gratis. In città sei un signore.' } },
    { l: 'Fai accendere i telefoni', p: 0.6, ok: { f: 5, t: 'Seimila lucine e un coro. Qualcuno si è fidanzato.' }, ko: { f: -3, t: 'I telefoni erano scarichi. Ultimo quarto giocato a memoria.' } },
    { l: 'Dai la colpa a un topo', ok: { f: -1, t: 'Il topo ha smentito. Ha più seguaci di voi.' } }] },
  { k: 'pullman', ic: 'map', t: 'Il pullman si è fermato in autostrada', x: () => 'La squadra è ferma in un\'area di servizio da quattro ore. Hanno finito i panini e cominciato i peluche.', d: 2, ch: [
    { l: 'Manda dei taxi', c: 0.25, ok: { t: 'Sono arrivati in orario e riposati. Un tassista ha dato due consigli sulla difesa, e funzionano.', go: tid => lifeMood(tid, 0.5, 3) }, x: 'per 3 settimane la squadra rende un po\' di più' },
    { l: 'Autostop con la divisa', p: 0.5, ok: { f: 5, t: 'Li ha caricati una comitiva di pensionati. La foto è diventata il poster dell\'anno.' }, ko: { f: -2, t: 'Si è fermato solo il pullman della squadra avversaria. Hanno chiesto il pedaggio.' } },
    { l: 'Aspettate il meccanico', ok: { t: 'Il meccanico è arrivato all\'alba. Per un mese la squadra sbadiglia.', go: tid => lifeMood(tid, -0.5, 4) }, x: 'per 4 settimane la squadra rende un po\' meno' }] },
  { k: 'stampa', ic: 'pen', t: 'Maglie con il nome sbagliato', x: (r, t) => `Sulle maglie nuove c'è scritto "${t.city.slice(0, -1)}${t.city.slice(-1) === 'o' ? 'a' : 'o'}". Diecimila pezzi, già pagati.`, d: 1, ch: [
    { l: 'Ristampale tutte', c: 0.4, ok: { f: 2, t: 'Stavolta è giusto. Avete controllato in sei.' } },
    { l: 'Vendile scontate', ok: { m: 0.2, f: -3, t: 'Sono finite in tre giorni. In città qualcuno si vergogna, ma con lo sconto.' } },
    { l: '"Edizione da collezione"', p: 0.5, ok: { m: 0.5, f: 2, t: 'I collezionisti ci sono cascati. Una maglia è finita all\'asta.' }, ko: { f: -5, t: 'I collezionisti sanno leggere.' } }] },
  { k: 'piccione', ic: 'home', t: 'Un piccione vive sul tabellone', x: () => 'Si chiama Ferruccio, dorme sopra il cronometro e quando tirate i liberi tuba. Tirate peggio.', d: 1, ch: [
    { l: 'Chiama chi se ne intende', c: 0.15, ok: { f: -1, t: 'Ferruccio vive in campagna e sta bene. In curva però c\'è una sedia vuota in suo onore.' } },
    { l: 'Lascialo stare', ok: { t: 'Tuba anche per i liberi degli altri. Pareggio.' } },
    { l: 'Fallo mascotte', p: 0.55, ok: { f: 5, m: 0.2, t: 'I bambini vogliono il peluche di Ferruccio. Tutti, subito.' }, ko: { f: -4, t: 'Durante la presentazione ha centrato il sindaco. Dall\'alto.' } }] },
  { k: 'influencer', ic: 'phone', t: 'Un influencer vuole la panchina', x: () => 'Due milioni di seguaci e nessuna idea di che sport sia. Vuole sedersi tra i giocatori e "vivere l\'esperienza".', d: 1, ch: [
    { l: 'Fallo sedere', p: 0.5, ok: { m: 0.4, f: 2, t: 'Ha fatto un video con la borsa del ghiaccio. Il negozio ha esaurito le borse del ghiaccio.' }, ko: { f: -5, t: 'Ha chiesto un time out per la luce. Gliel\'hanno dato.' } },
    { l: 'Digli di no', ok: { t: 'È andato dalla squadra di pallavolo. In bocca al lupo a loro.' } },
    { l: 'In curva, in piedi', ok: { f: 3, m: -0.05, t: 'È tornato senza voce e con una sciarpa. Dice che ha cambiato vita. La giacca gliel\'avete ripagata voi.' } }] },
  { k: 'panini', ic: 'alert', t: 'Sono finiti i panini', x: () => 'All\'intervallo il bar aveva solo sedani. La curva ha cominciato a guardare la mascotte in modo strano.', when: tid => !workHas(tid, 'bar'), d: 2, ch: [
    { l: 'Pizza per tutti', c: 0.3, ok: { f: 5, t: 'Quattrocento pizze in venti minuti. Il fattorino ha avuto un coro tutto suo.' } },
    { l: 'Apri ai venditori fuori', p: 0.6, ok: { f: 3, m: 0.1, t: 'Porchetta in tribuna. Qualcuno non è mai tornato a casa.' }, ko: { f: -3, t: 'Il fumo ha fatto scattare l\'allarme. Partita ferma venti minuti.' } },
    { l: 'Elogia il sedano', ok: { f: -3, t: 'Il sedano è volato in campo. Due punti per la mira.' } }] },
  { k: 'balbo', ic: 'sound', t: 'Il dj ha messo un liscio', x: () => 'Riscaldamento a tempo di mazurca. La vostra ala grande ha ballato con il quarto uomo.', d: 1, ch: [
    { l: 'Licenzialo in diretta', ok: { f: -3, t: 'Il pubblico ha fischiato te. Il dj ha un nuovo programma alla radio.' } },
    { l: 'Fai finta di niente', ok: { f: 1, t: 'Un signore di 80 anni ha rinnovato l\'abbonamento. Per due.' } },
    { l: 'Serata liscio ogni mese', p: 0.5, ok: { f: 4, m: 0.2, t: 'Tutto esaurito di nonni. Conoscono anche il regolamento.' }, ko: { f: -4, t: 'Il parquet non ha retto i tacchi. Nemmeno la curva.' } }] },
  { k: 'panchina', cli: true, when: tid => !!lifeBench(tid), pid: lifeBench, t: p => `${p.name} ti chiama`, x: () => '"Sono in panchina da settimane. Il presidente sei tu, il procuratore pure. Con chi devo parlare, con te o con te?"', d: 1, ch: [
    { l: 'Parli con l\'allenatore', ok: { mor: 8, t: 'Da oggi gioca di più. L\'allenatore ha detto "va bene" con una faccia che diceva altro.', go: (tid, e) => { pres(tid).push = { pid: e.pid, until: S.turn + 10 }; lifeMood(tid, -0.7, 10); } }, x: 'per 10 settimane lui gioca di più e la squadra rende un po\' meno' },
    { l: '"Decide il campo"', ok: { mor: -7, f: 2, t: 'Ti ha chiuso il telefono. In spogliatoio però la risposta è piaciuta.' } },
    { l: 'Chiedi di provarlo in allenamento', p: 0.45, ok: { mor: 5, t: 'Ha convinto l\'allenatore da solo: per un po\' giocherà di più.', go: (tid, e) => { pres(tid).push = { pid: e.pid, until: S.turn + 6 }; } }, ko: { mor: -10, t: 'In allenamento ha perso contro il magazziniere. Ora dà la colpa a te.' } }] },
  { k: 'provoca', riv: true, t: () => 'La settimana prossima c\'è il derby', d: 1, x: (r, t) => `${rivDef(t.id).n}, in televisione: "${rivDef(t.id).say}"`, ch: [
    { l: 'Rispondi a tono', ok: { t: 'Risposta perfetta. Adesso però bisogna vincere.', go: tid => { pres(tid).bet = 4; } }, x: 'il derby vale 4 punti in più, se vinci e se perdi' },
    { l: 'Non rispondere', ok: { f: -1, t: 'Silenzio elegante. In curva lo chiamano in un altro modo.' } },
    { l: 'Mandagli un posto dietro la colonna', p: 0.55, ok: { f: 4, t: 'C\'è andato davvero. Ha visto benissimo la colonna.' }, ko: { f: -4, t: 'Ha comprato la colonna. Adesso c\'è la sua foto.' } }] },
  { k: 'miliardo', big: true, t: () => 'Un miliardario vuole la squadra', d: 2, x: (r, t, e) => `Elio Muschiato offre ${fmt$(e.v)} per un club che ne vale ${fmt$(lifeWorth(t.id))}. Ha già scelto il nome nuovo: "${t.city} Yacht Club".`, ch: [
    { l: 'Vendi tutto', sell: true, ok: {}, x: 'i soldi vanno alla tua agenzia e la squadra non è più tua' },
    { l: 'Chiedi di più', p: 0.4, ok: { again: true, t: 'Ha detto sì senza guardare. La nuova offerta è sul tavolo.' }, ko: { t: 'Ha comprato uno yacht vero. Dice che discute meno.' }, x: 'se accetta, l\'offerta sale del 15%' },
    { l: '"Non è in vendita"', ok: { f: 12, t: 'Lo hai detto davanti alla curva. Hanno pianto anche gli steward.' } }] },
];
const pevDef = k => PEV.find(e => e.k === k);
const lifeWorth = tid => 20 * stakePrice(S.teams[tid]);
// per qualche settimana la squadra rende un po' di più o un po' di meno
function lifeMood(tid, v, w) { pres(tid).bst = { v, until: S.turn + w }; }
const lifeBoost = tid => { const b = lifeR(tid).bst; return b && b.until > S.turn ? b.v : 0; };
const lifePush = tid => { const p = lifeR(tid).push; return p && p.until > S.turn ? p.pid : null; };
// quanto lo deve preferire l'allenatore perché giochi davvero di più: da terzo diventa la prima riserva, da riserva parte titolare
function lifeUp(tid, pid) {
  const p = P(pid); if (!p) return 0;
  const l = rosterOf(tid).filter(x => x.pos === p.pos && x.id !== pid && !x.injury).sort((a, b) => b.ovr - a.ovr), o = l.filter(x => x.ovr >= p.ovr).length >= 2 ? l[1] : l[0];
  return Math.max(4, (o ? o.ovr : 0) - p.ovr + 5);
}
// un tuo cliente forte abbastanza da giocare, che invece guarda
function lifeBench(tid) {
  if (!presOn(tid)) return null;
  const dc = depthChart(tid, false), l = rosterOf(tid).sort(rotCmp).slice(0, 11);
  const p = l.find(p => isClient(p) && !p.injury && (dc.get(p.id) || { min: 0 }).min < 14 && p.id !== lifePush(tid)); return p ? p.id : null;
}
const pevC = (tid, c) => c.c ? lifePc(tid, c.c) : 0;
const pevTxt = (tid, e, f) => { const d = pevDef(e.k), v = d[f]; return typeof v !== 'function' ? v : f === 't' ? v(e.pid != null ? P(e.pid) : null) : v(pres(tid), S.teams[tid], e); };
// quello che cambia con una scelta, con i numeri veri
function pevFx(tid, e, o) {
  const r = pres(tid), p = e.pid != null ? P(e.pid) : null, out = [], cl = v => Math.round(clamp(v, 0, 100));
  if (o.m) out.push(`cassa ${o.m > 0 ? '+' : '−'}${fmt$(Math.abs(lifePc(tid, o.m)))}`);
  if (o.f) out.push(`tifosi ${cl(r.fans)} → ${cl(r.fans + o.f)}`);
  if (o.mor && p) out.push(`rapporto ${cl(p.morale)} → ${cl(p.morale + o.mor)}`);
  return out.join(', ');
}
function pevHint(tid, e, c) {
  const a = pevFx(tid, e, c.ok), b = c.ko ? pevFx(tid, e, c.ko) : '', pc = c.p && Math.round(c.p * 100), z = 'non cambia niente', x = c.x || '';
  if (c.p) return `${pc}%: ${a || x || z}. ${100 - pc}%: ${b || (pevDef(e.k).big ? 'se ne va' : z)}.`;
  const l = [a, x].filter(Boolean).join('; ') || (c.c ? '' : z); return l ? l[0].toUpperCase() + l.slice(1) + '.' : '';
}
function pevApply(tid, e, o) {
  const r = pres(tid), p = e.pid != null ? P(e.pid) : null, fx = pevFx(tid, e, o);
  if (o.m) r.cash = Math.max(Math.min(r.cash, 0), r.cash + lifePc(tid, o.m)); // un imprevisto non manda in rosso
  if (o.f) fanAct(tid, pevTxt(tid, e, 't'), o.f);
  if (o.mor && p) p.morale = clamp(p.morale + o.mor, 0, 100);
  if (o.go) o.go(tid, e);
  return fx;
}
function pevDo(tid, i) {
  const r = pres(tid), e = r.ev, d = e && pevDef(e.k), c = d && d.ch[i]; if (!c) return { msg: 'È già passata.', type: 'info' };
  const cost = pevC(tid, c); if (cost && r.cash < cost) return { msg: 'Nella cassa del club non ci sono abbastanza soldi.', type: 'warn' };
  if (c.sell) return lifeSell(tid);
  const ok = !c.p || chance(c.p), o = ok ? c.ok : c.ko, t = pevTxt(tid, e, 't'), fx = pevApply(tid, e, o); r.cash -= cost;
  r.evR = { ic: d.ic || (d.cli ? 'phone' : d.riv ? 'flame' : 'coin'), t, l: c.l, s: o.t, fx: [cost ? `cassa −${fmt$(cost)}` : '', fx].filter(Boolean).join(', '), ok: c.p ? ok : null, at: S.turn };
  if (o.again) { e.v = Math.round(e.v * 1.15 / 1000) * 1000; e.no = 1; } else r.ev = null;
  return { msg: o.t, type: c.p ? ok ? 'good' : 'bad' : 'info', done: true };
}
function lifeSell(tid) {
  const r = pres(tid), t = S.teams[tid], v = r.ev.v;
  if (r.cash < 0) return { msg: 'La cassa del club è in rosso: neanche lui compra i debiti.', type: 'warn' };
  const left = presMaxOut(tid); if (left > 0) presTake(tid, left);
  S.cash += v; delete S.stakes[tid]; r.ev = null; r.evR = null; r.props = []; r.bids = [];
  (S.soldTo = S.soldTo || {})[tid] = S.season + 5;
  addNews(`💰 Hai venduto i <b>${esc(teamName(t))}</b> a Elio Muschiato per ${fmt$(v)}. In curva hanno coperto la tua foto con un lenzuolo.`, 'gold');
  return { msg: `${fmt$(v)} alla tua agenzia. I ${t.name} non sono più tuoi.`, type: 'goal', done: true, sold: true };
}
// un solo imprevisto alla volta tra tutte le tue squadre, uno o due a stagione ("non tanto spesso", l'utente il 29/12/2026)
const PEV_GAP = 8, PEV_ODDS = 0.13;
// le squadre con un imprevisto da decidere: finché ce n'è una non si va avanti (advance)
function lifeWait() {
  if (!S || !S.pres) return [];
  return presTeams().filter(tid => { const r = pres(tid), e = r.ev; if (e && e.pid != null && (!P(e.pid) || P(e.pid).team !== tid)) r.ev = null; return !!r.ev; });
}
function lifeEvent(tid) {
  const r = pres(tid), v = r.riv;
  if (r.ev || S.phase !== 'reg' || presTeams().some(id => pres(id).ev)) return;
  const put = (k, o) => { r.ev = { k, ...o }; r.evT = S.turn; r.evOld = [k, ...(r.evOld || [])].slice(0, 9); };
  const old = presTeams().flatMap(id => (pres(id).evOld || []).slice(0, 7)), lastT = Math.max(...presTeams().map(id => pres(id).evT ?? -99));
  if (S.turn - lastT < PEV_GAP) return;
  if (v && DERBY.includes(S.week + 1) && chance(0.35)) return put('provoca'); // la settimana prima del derby
  if (S.season - (r.since || 0) >= 2 && r.cash >= 0 && S.season - (S.rich ?? -9) >= 5 && chance(0.012)) { S.rich = S.season; return put('miliardo', { v: Math.round(lifeWorth(tid) * rand(1.2, 1.4) / 10000) * 10000 }); }
  if (!chance(PEV_ODDS / presTeams().length)) return;
  if (S.season !== r.benS && lifeBench(tid) != null && chance(0.6)) { r.benS = S.season; return put('panchina', { pid: lifeBench(tid) }); }
  const l = PEV.filter(e => !e.cli && !e.riv && !e.big && !old.includes(e.k) && !(r.evOld || []).includes(e.k) && (!e.when || e.when(tid, r))); if (l.length) put(pick(l).k);
}

/* ---------- Trofei, maglie ritirate, traguardi ---------- */
const lifeAll = () => Object.entries((S && S.pres) || {});
const LIFE_GOALS = [
  { k: 'tit', n: 'Titoli da presidente', to: 3, rep: 4, v: () => lifeAll().reduce((s, [, r]) => s + (r.titles || []).length, 0) },
  { k: 'low', n: 'Dall\'ultimo posto al titolo in tre anni', to: 1, rep: 5, v: () => lifeAll().filter(([, r]) => r.miracle).length },
  { k: 'due', n: 'Campione in Europa e in America', to: 2, rep: 6, v: () => new Set(lifeAll().filter(([, r]) => (r.titles || []).length).map(([id]) => isEuT(S.teams[id]))).size },
  { k: 'full', n: 'Palazzetto tutto esaurito', to: 30, rep: 3, v: () => lifeAll().reduce((s, [, r]) => s + (r.full || 0), 0) },
  { k: 'kid', n: 'Ragazzi scelti da te diventati titolari', to: 5, rep: 4, v: () => lifeAll().reduce((s, [, r]) => s + (r.kidSt || []).length, 0) },
];
function lifeGoals() {
  const d = S.lifeG = S.lifeG || {};
  for (const g of LIFE_GOALS) if (!d[g.k] && g.v() >= g.to) {
    d[g.k] = seasonLabel(); changeRep(g.rep);
    addNews(`👑 Traguardo da presidente: <b>${g.n}</b>. La tua reputazione cresce.`, 'gold');
    if (UI.goalQueue) UI.goalQueue.push([g.n, 'goal', 'Traguardo da presidente']);
  }
}
const RET_MAX = 8, retCost = tid => lifePc(tid, 0.3), retNums = tid => (((S.pres || {})[tid] || {}).ret || []).map(x => x.num);
// chi merita la cerimonia: cinque stagioni con te, o tre con un titolo, e ormai non gioca più da voi
const retAble = tid => { const r = pres(tid), here = new Set(rosterOf(tid).map(p => p.id)); return Object.entries(r.leg || {}).filter(([id, x]) => !here.has(+id) && (x.s >= 5 || x.s >= 3 && x.ti) && !(r.ret || []).some(y => y.num === x.num)).map(([id, x]) => ({ id: +id, ...x })).sort((a, b) => b.ti - a.ti || b.s - a.s); };
function retDo(tid, id) {
  const r = pres(tid), x = retAble(tid).find(y => y.id === id); if (!x) return { msg: 'Il suo numero non si può ritirare.', type: 'warn' };
  if (r.retS === S.season) return { msg: 'Una cerimonia l\'anno: i parcheggiatori non reggerebbero la seconda.', type: 'warn' };
  if ((r.ret || []).length >= RET_MAX) return { msg: 'Il soffitto è pieno di maglie.', type: 'warn' };
  if (r.cash < retCost(tid)) return { msg: 'In cassa non ci sono i soldi per la cerimonia.', type: 'bad' };
  r.cash -= retCost(tid); r.retS = S.season; (r.ret = r.ret || []).push({ num: x.num, n: x.n, s: seasonLabel() }); delete r.leg[id];
  fanAct(tid, `Ritirata la maglia di ${x.n}`, 8); fixNums();
  addNews(`👕 I ${esc(teamName(S.teams[tid]))} ritirano la maglia numero <b>${x.num}</b> di ${esc(x.n)}. Hanno pianto anche i parcheggiatori.`, 'gold');
  return { msg: `Il ${x.num} di ${x.n} non lo indosserà più nessuno.`, type: 'goal', done: true };
}
// a playoff finiti, con le rose ancora intere: chi c'era, chi ha vinto, chi è arrivato ultimo
function lifeYear(tid) {
  const r = pres(tid), t = S.teams[tid]; if (r.legS === S.season) return; r.legS = S.season;
  const L = r.leg = r.leg || {};
  for (const p of rosterOf(tid)) { const x = L[p.id] = L[p.id] || { s: 0, ti: 0 }; x.s++; if (t.champ) x.ti++; x.n = p.name; x.num = p.num; x.y = S.season; }
  for (const id of Object.keys(L)) if (L[id].y < S.season && !(L[id].s >= 5 || L[id].s >= 3 && L[id].ti)) delete L[id];
  const pool = isEuT(t) ? euTeams(t.lg) : LT();
  if (t.champ && r.low != null && S.season - r.low <= 3) r.miracle = S.season;
  if (!pool.some(x => x.id !== tid && winPct(x) < winPct(t))) r.low = S.season;
}

/* ---------- Ogni settimana, ogni stagione ---------- */
function lifeSeason(tid) {
  const r = S.pres[tid]; lifeRival(tid);
  if (r.lifeS === S.season) return; r.lifeS = S.season;
  if (!kitNow(tid)) { r.kitO = sponNew(); r.kitX = S.turn + 6; }
  if (!nameNow(tid)) r.namO = sponNew(1);
  kidFill(tid);
}
function lifeWeek(tid) {
  const r = pres(tid);
  workWeek(tid);
  if (r.evR && r.evR.at < S.turn - 1) r.evR = null;
  if (r.kitO && !kitNow(tid) && S.phase === 'reg' && S.turn >= r.kitX) kitSign(tid, 0, true);
  if (S.phase === 'reg') {
    if (DERBY.includes(S.week)) derbySet(tid);
    const dc = depthChart(tid, true); for (const [id, e] of dc) { const p = P(id); if (e.slot === 'start' && p && p.homeKid === tid && !(r.kidSt || []).includes(id)) { (r.kidSt = r.kidSt || []).push(id); addNews(`🌱 <b>${esc(p.name)}</b>, un ragazzo scelto da te, è titolare nei ${esc(teamName(S.teams[tid]))}.`, 'good'); } }
    lifeEvent(tid);
  }
  if (S.phase === 'draft') lifeYear(tid);
}
// dopo tutte le squadre (presWeek)
function lifeAfter() { lifeDraft(); lifeGoals(); }
function lifeTodo(tid) {
  const r = pres(tid), nm = esc(S.teams[tid].name);
  if (r.ev) return { v: 'ros', n: 1, t: esc(pevTxt(tid, r.ev, 't')), s: `Imprevisto nei ${nm}: decidi prima di andare avanti` };
  const w = draftMine(tid); if (w) return { v: 'ros', n: 1, t: 'Draft: tocca a te', s: `I ${nm} hanno la scelta numero ${w.n}` };
  return null;
}
// la maglia può aspettare: si ricorda solo quando non c'è altro
function kitTodo(tid) {
  const r = pres(tid), nm = esc(S.teams[tid].name);
  if (r.kitO && !kitNow(tid)) return { v: 'hall', n: 1, t: `Chi mettiamo sulla maglia dei ${nm}?`, s: 'Quattro sponsor aspettano una firma' };
  return null;
}
const lifePip = (tid, v) => { const r = pres(tid); return v === 'hall' ? r.kitO && !kitNow(tid) ? 1 : 0 : (r.ev ? 1 : 0) + (draftMine(tid) ? 1 : 0); };

/* ================================================================== */
/* Schermate                                                           */
/* ================================================================== */
const LifeUI = {
  hallT: 'tic', sponT: 0, draftAll: false,
  // in cima alla pagina Squadra: quello che aspetta una risposta
  lifeTop(tid) {
    const r = pres(tid);
    return `${r.evR ? this.pevRes(tid, r.evR) : ''}${r.ev ? this.pevCard(tid, r.ev) : ''}${this.draftBox(tid)}${this.derbyBox(tid)}`;
  },
  pevRes: (tid, x) => `<div class="bx vc-res ${x.ok === true ? 'ok' : x.ok === false ? 'ko' : ''}" id="vc-res"><div class="vc-hd"><span class="vc-ic">${ic(x.ic)}</span><div><h3>${esc(x.t)}</h3>${x.l ? `<p class="mu">Hai scelto: ${esc(x.l)}</p>` : ''}</div></div>
    <p>${esc(x.s)}</p>${x.fx ? `<p class="mu"><b>${esc(x.fx[0].toUpperCase() + x.fx.slice(1))}</b></p>` : ''}<button class="btn" onclick="UI.pevSeen(${tid})">Ho capito</button></div>`,
  pevSeen(tid) { pres(tid).evR = null; save(); this.render(); },
  pevCard(tid, e) {
    const d = pevDef(e.k), r = pres(tid), p = e.pid != null ? P(e.pid) : null;
    return `<div class="bx vc-ev" id="vc-ev"><div class="vc-hd">${p ? `<div class="pr-av">${avatarSVG(p, 62)}</div>` : d.riv ? this.rivAv(tid) : `<span class="vc-ic">${ic(d.ic || 'coin')}</span>`}<div><h3>${esc(pevTxt(tid, e, 't'))}</h3><p class="mu">${esc(pevTxt(tid, e, 'x'))}</p></div></div>
      <div class="choices">${d.ch.map((c, i) => { if (c.ok.again && e.no) return ''; const k = pevC(tid, c), h = pevHint(tid, e, c); return `<button onclick="UI.pevGo(${tid},${i})" ${k > Math.max(0, r.cash) ? 'disabled' : ''}>${esc(c.l)}${k ? ` (${fmt$(k)})` : c.sell ? ` (${fmt$(e.v)})` : ''}${h ? `<small>${esc(h)}</small>` : ''}${k > Math.max(0, r.cash) ? '<small>Nella cassa del club non ci sono.</small>' : ''}</button>`; }).join('')}</div></div>`;
  },
  // ti porta davanti all'imprevisto da decidere, come focusEvents per il procuratore
  focusPev(blocked) {
    const tid = lifeWait()[0]; if (tid == null) return; this.presGo('ros', tid);
    const el = document.getElementById('vc-ev'), head = document.querySelector('header.top'); if (!el) return;
    window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - (head ? head.getBoundingClientRect().bottom : 0) - 10);
    el.classList.add('nudge'); if (blocked) el.classList.add('shake');
  },
  pevGo(tid, i) {
    const e = pres(tid).ev, c = e && pevDef(e.k).ch[i]; if (!c) return;
    if (c.sell) return this.openModal(`<h3>Vendere i ${esc(teamName(S.teams[tid]))}?</h3><p>Alla tua agenzia vanno <b>${fmt$(e.v)}</b>, più quello che puoi prelevare dalla cassa. Non sarai più il presidente e per cinque anni non potrai ricomprare quote.</p><div class="actions"><button class="btn primary" id="pr-ok" onclick="UI.closeModal();UI.pevEnd(${tid},${i})">Sì, vendi</button><button class="btn" onclick="UI.closeModal()">Lascia stare</button></div>`);
    this.pevEnd(tid, i);
  },
  pevEnd(tid, i) {
    const r = pevDo(tid, i);
    if (r.sold) { if (!presTeams().length) this.tab = 'home'; else this.presV = 'ros'; return this.presDo(r, 'Venduta'); }
    save(); this.render(); if (!r.done) return toast(r.msg, r.type);
    const el = document.getElementById('vc-res'); if (el) el.scrollIntoView({ block: 'center' });
  },
  /* Draft */
  draftBox(tid) {
    const w = draftMine(tid); if (!w) return S.phase === 'draft' && S.dp && S.dp.s === S.season && (S.dp.me || []).length && !isEuT(S.teams[tid]) ? `<div class="bx"><h3>Scelte fatte</h3>${S.dp.me.map(P).filter(Boolean).map(p => `<div class="ln"><span>${esc(p.name)}</span><b>${p.pos}, ${p.age} anni</b></div>`).join('')}<p class="mu">Il resto del Draft lo vedi stasera.</p></div>` : '';
    const tip = draftTip(tid), p = tip && tip.p, l = draftLeft(S.dp).slice(0, 12), ds = clubStaff(tid, 'ds'), est = q => `${exact(q) ? '' : 'circa '}${shownOvr(q)}, può arrivare a ${exact(q) ? '' : 'circa '}${shownPot(q)}`;
    const gone = S.dp.seq.slice(-3).map(P).filter(Boolean).map(q => esc(q.name)).join(', ');
    return p ? `<div class="bx" id="vc-dr"><div class="ln"><h3>Tocca a te</h3><span class="ptag">Scelta ${w.n}</span></div>${gone ? `<p class="mu">Appena scelti: ${gone}.</p>` : ''}
      <button class="rowp tap" onclick="UI.player(${p.id})"><div class="pr-av">${avatarSVG(p, 62)}</div><div><h3>${esc(p.name)}</h3><p class="mu">${p.pos} · ${p.age} anni${isClient(p) ? ' · tuo cliente' : ''}</p><p class="mu">Oggi ${est(p)}</p></div></button>
      <p>${ds ? esc(ds.n) : 'Il segretario'} ti consiglia lui${tip.need ? ': in quel ruolo vi manca qualcuno' : ''}.</p>
      <div class="two"><button class="btn primary" id="vc-take" onclick="UI.draftGo(${tid},${p.id})">Scegli lui</button><button class="btn" id="vc-all" onclick="UI.draftAll=!UI.draftAll;UI.render()">${this.draftAll ? 'Chiudi' : 'Vedi gli altri'}</button></div>
      ${this.draftAll ? l.filter(q => q !== p).map(q => `<div class="ln vc-pk"><button class="tap" onclick="UI.player(${q.id})"><b>${esc(q.name)}</b><small class="mu">${q.pos}, ${q.age} anni${isClient(q) ? ', tuo cliente' : ''}. ${est(q)}</small></button><button class="btn" onclick="UI.draftGo(${tid},${q.id})">Scegli</button></div>`).join('') : ''}
      <p class="mu">Se vai avanti senza scegliere, ci pensa ${ds ? 'il direttore sportivo' : 'il segretario'}.</p></div>` : '';
  },
  draftGo(tid, pid) { this.draftAll = false; const r = draftTake(tid, pid), w = S.dp && S.dp.wait; if (r.done && w && w.tid != null && w.tid !== tid) this.presT = w.tid; this.presDo(r, 'Draft'); },
  /* Rivale e derby */
  rivAv: tid => { const d = rivDef(tid); return personAv(d.look, RIVS.indexOf(d) + 20); },
  derbyBox(tid) {
    if (!derbyWeek(tid) || pres(tid).dby.done) return ''; const v = lifeRival(tid), h = derbyHome(tid, S.week);
    return `<div class="bx pr-warn" id="vc-derby"><div class="ln"><h3>Questa settimana c'è il derby</h3><span class="ptag r">Vale doppio</span></div><div class="rowp">${this.rivAv(tid)}<div><p><b>${esc(teamName(S.teams[v.tid]))}</b>, ${h ? 'in casa vostra' : 'in casa loro'}. Il presidente è ${rivDef(tid).n}.</p><p class="mu">Tifosi +${DERBY_F + (pres(tid).bet || 0)} se vincete, −${DERBY_F + (pres(tid).bet || 0)} se perdete.</p></div></div></div>`;
  },
  rivBox(tid) {
    const v = lifeRival(tid); if (!v) return ''; const d = rivDef(tid);
    return `<div class="bx" id="vc-riv"><div class="rowp">${this.rivAv(tid)}<div><h3>${d.n}</h3><p class="mu">I vostri rivali: ${esc(teamName(S.teams[v.tid]))}</p></div></div><p class="mu">${d.x}</p><div class="ln"><span>Derby da quando ci sei tu</span><b>${v.w + v.l ? `${v.w} vint${v.w === 1 ? 'o' : 'i'}, ${v.l} pers${v.l === 1 ? 'o' : 'i'}` : 'ancora nessuno'}</b></div></div>`;
  },
  // le porte della pagina Squadra: giovanili e sala dei trofei
  lifeDoors(tid) {
    const r = pres(tid), n = (r.titles || []).length, k = kidAsk(tid).length, eu = isEuT(S.teams[tid]);
    return this.caselle([eu ? { a: 'tocco', t: 'Giovanili', s: k ? `${k} ragazz${k > 1 ? 'i' : 'o'} da guardare` : 'Crescono con calma', on: `UI.presGo('giov',${tid})`, id: 'vc-giov' } : null,
      { a: 'coppa', t: 'Sala dei trofei', s: n ? `${n} titol${n > 1 ? 'i' : 'o'}` : 'La bacheca aspetta', on: `UI.presGo('trof',${tid})`, id: 'vc-trof' }]);
  },
  prKids(tid) {
    const l = lifeKids(tid), w = pres(tid).kidW || {};
    return `<h2 class="pg">Giovanili</h2><p class="pg-sub">I ragazzi cresciuti in casa.</p>
      ${l.length ? l.map(p => { const no = kidWhy(tid, p), stay = w[p.id] === S.season, last = p.age >= 19; return `<div class="bx vc-kid"><button class="rowp tap" onclick="UI.player(${p.id})"><div class="pr-av">${avatarSVG(p, 62)}</div><div><h3>${esc(p.name)}</h3><p class="mu">${p.pos} · ${p.age} anni${isClient(p) ? ' · tuo cliente' : ''}</p><p class="mu">Oggi ${shownOvr(p)}, può arrivare a circa ${shownPot(p)}</p></div></button><p class="mu">"${kidSay(p)}"</p>
        ${last ? '<div class="ptags"><span class="ptag r">In estate va al Draft</span></div>' : ''}
        ${p.age < 17 ? '<p class="mu">È troppo piccolo per la prima squadra.</p>' : `<div class="two"><button class="btn primary vc-up" ${no ? 'disabled' : ''} onclick="UI.presDo(kidUp(${tid},${p.id}),'Prima squadra')">In prima squadra</button>${last ? '' : `<button class="btn" ${stay ? 'disabled' : ''} onclick="UI.presDo(kidStay(${tid},${p.id}))">${stay ? 'Resta un anno' : 'Un altro anno'}</button>`}</div>${no ? `<p class="mu">${no}</p>` : `<p class="mu">Primo contratto: ${fmtM(kidSal(tid, p))} l'anno per 3 anni.</p>`}`}</div>`; }).join('') : '<div class="bx mu">In palestra per ora si allenano solo i genitori. Torna in estate.</div>'}
      ${qh('Chi porti in prima squadra occupa un posto e prende uno stipendio, ma si allena con il tuo allenatore e nessuno te lo può scegliere al Draft. Chi resta nelle giovanili a 19 anni va al Draft in America: se lì non lo sceglie nessuno, entra da solo in prima squadra.')}`;
  },
  /* Palazzetto: lavori e sponsor */
  hallChips(tid) { const w = lifePip(tid, 'hall'); return `<div class="pv-chips" id="vc-hall">${[['tic', 'Biglietti'], ['lav', 'Lavori'], ['spo', 'Sponsor']].map(([k, l]) => `<button id="vh-${k}" class="${this.hallT === k ? 'on' : ''}" onclick="UI.hallT='${k}';UI.render()">${l}${k === 'spo' && w ? ' <span class="badge">1</span>' : ''}</button>`).join('')}</div>`; },
  prWorks(tid) {
    const r = pres(tid), now = r.work;
    return `${now ? `<div class="bx"><div class="ln"><h3>${WORKS[now.k].n}</h3><b>${weeksTxt(now.left)}</b></div>${this.prBar((now.tot - now.left) / now.tot * 100, '#f2b705')}<p class="mu">Lavori in corso.${WORKS[now.k].off ? ` Per ora ci sono ${Math.round(WORKS[now.k].off * 100)} posti in meno ogni 100.` : ''}</p></div>` : ''}
      <div class="bx"><div class="ln"><h3>Lavori</h3><span class="mu">In cassa ${fmt$(r.cash)}</span></div>
      ${Object.entries(WORKS).map(([k, w]) => { const no = workWhy(tid, k), done = workHas(tid, k); return `<div class="ln vc-wk"><span><b>${w.n}</b><small class="mu">${w.x}</small><small class="vc-fx">${w.fx[0].toUpperCase() + w.fx.slice(1)}</small>${done || !no ? '' : `<small class="mu">${no}</small>`}</span>${done ? '<span class="ptag g">Fatto</span>' : `<button class="btn ${no ? '' : 'primary'}" id="vw-${k}" ${no ? 'disabled' : ''} onclick="UI.workAsk(${tid},'${k}')">${fmt$(workCost(tid, k))}</button>`}</div>`; }).join('')}</div>
      ${qh('I lavori si pagano dalla cassa del club, uno alla volta, e restano per sempre. Una curva nuova o un secondo anello chiudono una parte dei posti finché non sono pronti. Di solito un lavoro si ripaga tra i tre e i sei anni, prima se il palazzetto è pieno.')}`;
  },
  workAsk(tid, k) { const w = WORKS[k], r = pres(tid); this.openModal(`<h3>${w.n}</h3><p>${w.x}</p><p>Costa <b>${fmt$(workCost(tid, k))}</b> dalla cassa del club (${fmt$(r.cash)}) e sarà pronto tra ${weeksTxt(w.w)}.${w.off ? ` Nel frattempo ${Math.round(w.off * 100)} posti ogni 100 restano chiusi.` : ''}</p><div class="actions"><button class="btn primary" id="pr-ok" onclick="UI.closeModal();UI.presDo(workStart(${tid},'${k}'),'Lavori')">Comincia</button><button class="btn" onclick="UI.closeModal()">Lascia stare</button></div>`); },
  sponCard(tid, o, i, name) {
    const [n, arena, x] = SPONS[o.lv][o.i], f = (name ? NAME_FX : KIT_FX)[o.lv][1];
    return `<div class="bx vc-sp"><div class="ln"><h3>${name ? arena : n}</h3><span class="ptag ${SPON_LV[o.lv][1]}">${SPON_LV[o.lv][0]}</span></div><p class="mu">${name ? `Paga ${n}.` : x}</p>
      <div class="ln"><span>Al club <b>${fmt$(name ? sponV(tid, o.lv, 1, o.k) : kitPay(tid, o))}</b>${name ? ' l\'anno' : ''}</span><span>Tifosi <b class="${f > 0 ? 'good' : f < 0 ? 'bad' : ''}">${f ? (f > 0 ? '+' : '−') + Math.abs(f) : '='}</b></span></div>
      <button class="btn vc-sg" onclick="UI.presDo(${name ? 'nameSign' : 'kitSign'}(${tid},${i}),'Sponsor')">Firma</button></div>`;
  },
  prSpon(tid) {
    const r = pres(tid), k = kitNow(tid), n = nameNow(tid);
    const has = (o, name) => `<div class="bx"><div class="ln"><h3>${sponName(o, name)}</h3><span class="ptag ${SPON_LV[o.lv][1]}">${SPON_LV[o.lv][0]}</span></div><div class="ln"><span>${name ? `Fino all'estate ${o.until + 1}` : 'Fino a fine stagione'}</span><b class="good">${fmt$(o.v)}${name ? ' l\'anno' : ''}</b></div>${name && nameFans(o) ? '<p class="mu">Dopo il primo anno la gente si abitua un po\'.</p>' : ''}</div>`;
    const T = this.sponT;
    return `<div class="pr-sg">${['Maglia', 'Nome del palazzetto'].map((l, i) => `<button id="vs-${i}" class="${T === i ? 'on' : ''}" onclick="UI.sponT=${i};UI.render()">${l}</button>`).join('')}</div>${T ? '' : k ? has(k) : r.kitO ? r.kitO.map((o, i) => this.sponCard(tid, o, i)).join('') + '<p class="pg-sub">Vale per questa stagione. Se non scegli, firma la segretaria con quello serio.</p>' : '<div class="bx mu">Gli sponsor della maglia si presentano in estate.</div>'}
      ${!T ? '' : n ? has(n, 1) : r.namO ? `<p class="pg-sub">Tre anni di contratto. Puoi anche non vendere il nome.</p>${r.namO.map((o, i) => this.sponCard(tid, o, i, 1)).join('')}` : '<div class="bx mu">Per ora nessuno vuole dare il suo nome al palazzetto. Se ne riparla in estate.</div>'}`;
  },
  /* Sala dei trofei */
  vcShirt: (t, num) => `<svg class="vc-sh" viewBox="0 0 84 90" aria-hidden="true"><path d="M22 4h10c3 16 17 16 20 0h10c0 16 5 24 14 28v54H8V32C17 28 22 20 22 4Z" fill="${t.color}" stroke="#1d1530" stroke-width="3" stroke-linejoin="round"/><text x="42" y="66" text-anchor="middle" fill="${contrastOn(t.color, t.color2)}">${num}</text></svg>`,
  prTrof(tid) {
    const t = S.teams[tid], r = pres(tid), T = r.titles || [], eu = isEuT(t), miss = (eu ? [lgName(t.lg), EU_CUP] : ['Campioni della lega']).filter(w => !T.some(x => x.w === w)), A = retAble(tid), g = S.lifeG || {};
    return `<h2 class="pg">Sala dei trofei</h2><p class="pg-sub">Da quando ci sei tu.</p>
      <div class="bx"><h3>Bacheca</h3><div class="vc-tr">${T.map(x => `<div>${ic('trophy')}<b>${esc(x.w)}</b><small class="mu">${x.season}</small></div>`).join('')}${miss.map(w => `<div class="off">${ic('trophy')}<b>${esc(w)}</b><small>manca</small></div>`).join('')}</div></div>
      <div class="bx" id="vc-ret"><h3>Maglie ritirate</h3><div class="vc-tr">${(r.ret || []).map(x => `<div>${this.vcShirt(t, x.num)}<b>${esc(x.n)}</b></div>`).join('')}<div class="vc-nx"><b>La prossima</b><small class="mu">${A.length ? 'scegli tu chi' : 'non c\'è ancora'}</small></div></div>
        ${A.slice(0, 6).map(x => `<div class="ln"><span>${esc(x.n)}, numero ${x.num} <small class="mu">${x.s} stagioni con te${x.ti ? `, ${x.ti} titol${x.ti > 1 ? 'i' : 'o'}` : ''}</small></span><button class="btn vc-rt" ${r.retS === S.season || r.cash < retCost(tid) ? 'disabled' : ''} onclick="UI.presDo(retDo(${tid},${x.id}),'Maglia ritirata')">Ritira</button></div>`).join('')}
        <p class="mu">${A.length ? `La cerimonia costa ${fmt$(retCost(tid))} e il numero non lo indossa più nessuno. ${r.retS === S.season ? 'Quest\'anno l\'avete già fatta.' : 'Una all\'anno.'}` : 'Si ritira il numero di chi ha giocato da voi almeno cinque stagioni con te presidente, o tre con un titolo, e adesso non c\'è più.'}</p></div>
      <div class="bx"><h3>Traguardi</h3>${LIFE_GOALS.map(x => { const v = Math.min(x.to, x.v()); return `<div class="vc-gl"><div class="ln"><span>${x.n}</span><b>${g[x.k] ? ic('check') : `${v} / ${x.to}`}</b></div>${this.prBar(g[x.k] ? 100 : v / x.to * 100, g[x.k] ? '#2e9e57' : '#4b2c83')}</div>`; }).join('')}<p class="mu">Valgono tutte le squadre di cui sei stato presidente. Ogni traguardo fa crescere la tua reputazione.</p></div>
      ${this.rivBox(tid)}`;
  },
};
Object.assign(PresUI, LifeUI);
