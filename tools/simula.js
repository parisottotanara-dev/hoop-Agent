// Simula tante partite con giocatori di tipo diverso e misura equilibrio e divertimento.
// Uso: node tools/simula.js <profilo> [partite=5] [stagioni=15] [file.json]
// Profili:
//   principiante  segue "Cosa fare ora" (anche il prestito quando è in rosso), tocca la prima figurina, accetta la prima richiesta e la prima offerta
//   impaziente    gioca da esperto ma compra subito tutto lo staff che può
//   esperto       osserva e coltiva i prospetti, tratta, sonda, affonda, scambia, staff, camp, accademia, con una riserva di cassa
//   e i cercatori di trucchi, che partono dall'esperto e spingono una cosa sola fino in fondo:
//   affondo (affonda sempre a prezzo alto), sondaggio (sente tutte le squadre ogni settimana e fa l'asta),
//   scambi (scambia ogni cliente ogni stagione per incassare i premi), camp, accademia, prestiti, avido,
//   bonus, bluff, consigli, quote, imprevisti, lusso,
//   presidente (compra squadre intere e le gestisce, prelevando a fine stagione), favori (come presidente, ma mette i suoi clienti nelle sue squadre)
// Senza file stampa un riassunto; con il file salva tutti i numeri per il rapporto.
const { chromium } = require('playwright');
const PROF = process.argv[2] || 'principiante';
const GAMES = +process.argv[3] || 5;
const SEASONS = +process.argv[4] || 15;
const OUT = process.argv[5] || null;

function play([PROF, SEASONS]) {
  /* ---------- più veloce: niente disegno della pagina né salvataggi a ogni settimana ---------- */
  Tutorial.end(); S.missionsDone = true;
  UI.render = () => {}; UI.showWeek = a => a && a(); UI.showDraft = a => a && a(); UI.showCup = a => a && a(); UI.autoPo = true; UI.gameOver = () => {};
  UI.focusEvents = () => {}; window.save = () => {}; window.toast = () => {}; window.hideToast = () => {};

  const EXP = PROF !== 'principiante', OWNER = PROF === 'presidente' || PROF === 'favori';
  const M = { // tutto quello che misuriamo
    prof: PROF, over: null, seasons: [], weeks: 0, empty: 0, nm: {}, acts: {}, inc: {}, out: {}, rep: {},
    first80: null, first85: null, first90: null, lgOpen: null, firstLg: null, signs: [], survey: { n: 0, offers: 0, push: 0, pushOk: 0, overVal: [] },
    trades: { tried: 0, ok: 0, fees: 0 }, talk: { tried: 0, met: 0, signed: 0 }, lowCash: 0, pickHoard: 0, aiTrades: 0,
    moodWeeks: { bad: 0, tot: 0 }, tradeReqWeeks: 0, eventsPerSeason: [], idleCash: null, repCap: null,
  };
  const act = k => { M.acts[k] = (M.acts[k] || 0) + 1; };
  // da dove arrivano e dove vanno soldi e reputazione (chi ha chiamato earn/spend/changeRep)
  const caller = () => { const l = (new Error().stack.split('\n')[3] || '').trim().split(' ')[1] || '?'; return l.replace(/^Object\./, 'UI.'); };
  let commWeek = 0, sponWeek = 0;
  const _earn = earn; window.earn = (v, w) => { const c = caller(); if (c !== 'advance') M.inc[c] = (M.inc[c] || 0) + v; _earn(v, w); };
  const _spend = spend; window.spend = v => { const c = caller(); M.out[c] = (M.out[c] || 0) + v; _spend(v); };
  const _rep = changeRep; window.changeRep = d => { const c = caller(); M.rep[c] = (M.rep[c] || 0) + d; _rep(d); };
  const _ts = talkSign; window.talkSign = (pid, ...a) => { const p = P(pid), was = isClient(p), r = _ts(pid, ...a); if (!was && isClient(p)) { p.signedOvr = p.ovr; p.signedAt = seasonsDone() + 1; p.signedSchool = !!p.school; } return r; };
  const _sign = signContract; window.signContract = (p, tid, sal, yrs) => {
    if (isClient(p) && !p.school) M.signs.push({ ovr: p.ovr, sal: +sal.toFixed(2), val: +marketValue(p).toFixed(2), ph: S.phase });
    return _sign(p, tid, sal, yrs);
  };

  /* ---------- scelte comuni ---------- */
  const evValue = (ch, inst, p) => { // valore atteso di una scelta in un imprevisto, per chi fa i conti
    const v = f => !f ? 0 : (f.cash || 0) * 1000 + (f.rep || 0) * 60000 + (f.mor || 0) * 4000 * (f.all ? clients().length : 1)
      + (f.xmas || 0) * (inst.data.fee || 0) * SPONSOR_CUT + (f.tr || 0) * 6000 + (f.br || 0) * 5000 + (f.ovr || 0) * 250000 + (f.pot || 0) * 100000 - (f.inj || 0) * 60000 + (f.comm || 0) * 300000;
    const pr = choiceProb(ch, inst, p), f = { ...ch.fx };
    if (f.odds) { const [, w, b] = f.odds; delete f.odds; return v(f) + pr * v(w) + (1 - pr) * v(b); }
    if (ch.ask) return pr * v(f) + (1 - pr) * Math.min(0, (f.cash || 0) * 1000) - (1 - pr) * 15000;
    return v(f) - (ch.risk ? ch.risk.p * Math.abs(v(ch.risk.fx)) : 0);
  };
  function doEvents() {
    let n = 0;
    for (const inst of [...S.inbox]) {
      const d = EVENTS.find(x => x.id === inst.ev); if (!d) { S.inbox = S.inbox.filter(x => x !== inst); continue; }
      const p = inst.pid != null ? P(inst.pid) : null;
      const can = d.choices.map((c, i) => [c, i]).filter(([c]) => Math.max(0, -(c.fx.cash || 0)) * 1000 <= S.cash);
      let ci;
      if (PROF === 'principiante') ci = (can.length ? can[Math.floor(Math.random() * can.length)] : [null, 0])[1];
      else if (PROF === 'imprevisti') { let bv = -1e12; for (const [c, i] of can) { const f = c.fx, v = (f.cash || 0) + (f.odds ? f.odds[0] * ((f.odds[1].cash) || 0) + (1 - f.odds[0]) * ((f.odds[2].cash) || 0) : 0); if (v > bv) { bv = v; ci = i; } } }
      else { let bv = -1e12; for (const [c, i] of can) { const v = evValue(c, inst, p); if (v > bv) { bv = v; ci = i; } } }
      resolveEvent(inst.id, ci ?? 0); if (S.inbox.includes(inst)) resolveEvent(inst.id, 0);
      if (S.inbox.includes(inst)) S.inbox = S.inbox.filter(x => x !== inst);
      act('imprevisto'); n++;
      if (inst.rare) act('imprevisto raro');
    }
    return n;
  }
  // offerte delle squadre ai clienti
  function doOffers() {
    for (const pid of [...new Set(S.offers.map(o => o.pid))]) {
      const offs = S.offers.filter(o => o.pid === pid); if (!offs.length || !isClient(P(pid))) continue;
      const p = P(pid);
      if (PROF === 'principiante') { const o = offs.sort((a, b) => b.salary - a.salary)[0]; acceptOffer(o.id); act('accetta offerta'); continue; }
      // l'esperto aspetta in Free Agency se è presto e ha poco, gioca l'asta se ha più offerte, poi chiede un po' di più
      if (S.phase === 'fa' && S.week < 2 && offs.length < 2 && !offs[0].ext && PROF !== 'avido') continue;
      if (offs.length >= 2 || PROF === 'bluff') {
        const sorted = offs.sort((a, b) => b.salary - a.salary);
        for (const o of sorted) { if (o.lev || o.final || !S.offers.includes(o)) continue;
          const real = Math.max(0, ...S.offers.filter(x => x.pid === pid && x.id !== o.id).map(x => x.salary));
          const claim = PROF === 'bluff' ? o.salary * 1.5 : PROF === 'sondaggio' ? real * 1.02 : real;
          if (claim > o.salary) { leverage(o.id, claim); act(PROF === 'bluff' ? 'bluff' : 'asta'); } }
      }
      const o = S.offers.filter(x => x.pid === pid).sort((a, b) => b.salary - a.salary)[0]; if (!o) continue;
      if (!o.final) { const r = negotiate(o.id, o.salary * (PROF === 'avido' ? 1.2 : 1.06), o.years); act('tratta stipendio'); if (r.done) continue; }
      if (S.offers.includes(o)) { acceptOffer(o.id); act('accetta offerta'); }
    }
  }
  // cerca una squadra per i clienti svincolati: sondaggio e, per l'esperto, affondo
  const svPre = p => { const lg = lgOpen() && (!inEu(p) || p.ovr >= 68);
    return S.teams.filter(t => (lg ? !isEuT(t) : isEuT(t)) && !svDone(p, t.id)).map(t => ({ t, need: needOf(t.id, p.pos).lvl, room: roomFor(p, t.id), j: playerJudge(p, t.id) }))
    .sort((a, b) => b.need - a.need || (b.room >= salMin(b.t.id)) - (a.room >= salMin(a.t.id)) || b.j.f - a.j.f || b.room - a.room)
    .filter(x => x.room >= salMin(x.t.id)).map(x => x.t.id); };
  function doFree() {
    // i cercatori di trucchi sondano e affondano anche quando le offerte sono già arrivate da sole
    const TRICK = PROF === 'sondaggio' || PROF === 'affondo';
    for (const p of clients().filter(p => svOpen(p) && (TRICK || !S.offers.some(o => o.pid === p.id)))) {
      const rounds = PROF === 'sondaggio' ? 6 : PROF === 'affondo' ? 3 : EXP ? 2 : 1;
      for (let k = 0; k < rounds && (TRICK || !S.offers.some(o => o.pid === p.id && o.salary >= marketValue(p, o.teamId) * 0.95 * fsMarketMult(o.teamId))); k++) {
        const tids = svPre(p).slice(0, SV_MAX); if (!tids.length) break;
        const had = Object.values(svRes(p)).filter(r => r.oid).length;
        survey(p.id, tids); act('sondaggio'); M.survey.n++;
        M.survey.offers += Object.values(svRes(p)).filter(r => r.oid).length - had;
        if (!EXP) break;
        // affondo con chi è tiepido
        const tiep = Object.entries(svRes(p)).filter(([, r]) => (r.lvl === 'medio' || (PROF === 'affondo' && r.lvl === 'basso')) && !r.pushed).sort((a, b) => b[1].c - a[1].c);
        for (const [tid] of tiep.slice(0, PROF === 'affondo' ? 5 : 1)) {
          const val = marketValue(p, +tid) * fsMarketMult(+tid), room = roomFor(p, +tid);
          const sal = rs(Math.max(salMin(+tid), Math.min(room, val * (PROF === 'affondo' ? 1.25 : 0.95), salMax(+tid))), +tid);
          const lav = PROF === 'affondo' || S.cash > pushCost(p, +tid) * 20;
          if (!pushChance(p, +tid, sal, preferredYears(p), lav)) continue;
          const r = pushOffer(p.id, +tid, sal, preferredYears(p), lav); act('affondo'); M.survey.push++;
          if (r.ok) { M.survey.pushOk++; M.survey.overVal.push(+(sal / marketValue(p, +tid)).toFixed(2)); }
        }
      }
    }
  }
  // da presidente: ascolta il direttore sportivo, sistema il prezzo, preleva a fine stagione
  function presidency() {
    for (const tid of presTeams()) {
      const r = pres(tid), t = S.teams[tid];
      for (const x of [...r.props]) { presAnswer(tid, x.id, true); act('proposta del direttore sportivo'); }
      if (S.turn % 3 === 0) { let b = 0, bp = r.price; for (let k = 0.6; k < 1.5; k += 0.1) { const p = Math.round(presRef(t) * k), n = presNext(tid, p), v = p * (n.lo + n.hi); if (v > b) { b = v; bp = p; } } r.price = bp; }
      const m = presMaxOut(tid); if (S.phase === 'draft' && m > 0) { presTake(tid, m); M.taken = (M.taken || 0) + m; }
    }
    if (PROF !== 'favori') return;
    for (const p of clients().filter(p => p.team == null && !p.school || euMktable(p) && !presOn(p.team))) {
      const tid = presTeams().filter(id => id !== p.team && !presCliSwap(p, id) && !presCliWhy(p, id)).sort((a, b) => presRoom(b) - presRoom(a))[0];
      if (tid == null || !presCanTry(p) || p.ovr < 60) continue;
      const r = presCliOffer(tid, p.id, Math.min(Math.max(presRoom(tid), salMin(tid)), salMax(tid), presAsk(p, tid) * 1.5), 3); act('offerta in casa'); // li strapaga finché può
      if (p.team === tid) { act('cliente in casa'); M.home = (M.home || 0) + 1; M.homeTop = Math.max(M.homeTop || 0, p.ovr); }
    }
  }
  // clienti che chiedono di essere ceduti: scambio
  function doTrades() {
    if (!tradeOpen()) return;
    const who = PROF === 'scambi' ? clients().filter(p => p.team != null && !p.school && p.tradeDone !== S.season)
      : clients().filter(p => p.tradeReq && p.team != null);
    for (const p of who) {
      if (tradeBlock(p) || isEuT(teamOf(p))) continue;
      if (PROF === 'principiante' && Math.random() < 0.5) continue; // a volte non ci pensa
      let best = null;
      const teams = LT().filter(t => t.id !== p.team).map(t => ({ tid: t.id, fit: teamFit(p, t.id, p.salary)[0], need: needOf(t.id, p.pos).lvl }))
        .sort((a, b) => EXP ? b.fit - a.fit : b.need - a.need).slice(0, EXP ? 10 : 1);
      for (const { tid, fit } of teams) {
        const opts = tradeCands(p, tid).map(c => ({ xs: c.x ? [c.x] : [], bp: [], ap: [] }));
        if (EXP) { const myPk = teamPicks(p.team).filter(k => pickParse(k).round === 2).slice(0, 1); for (const o of [...opts]) opts.push({ ...o, ap: myPk }); }
        for (const o of opts) { if (!tradeLegalPkg(p, o.xs, tid)) continue; const c = tradeOddsPkg(p, o.xs, tid, o.bp, o.ap).c + (EXP ? fit * 0.05 : 0);
          if (!best || c > best.c) best = { tid, c, ...o }; }
      }
      if (!best || (EXP && best.c < 0.25 && PROF !== 'scambi')) continue;
      const r = proposeTrade(p.id, best.tid, best.xs.map(x => x.id), best.bp, best.ap);
      M.trades.tried++; act('proposta di scambio'); if (r.type === 'good') M.trades.ok++;
    }
  }
  // trovare clienti nuovi
  function recruit() {
    if (clients().length >= capacity()) return;
    const pool = Object.values(S.players).filter(p => !p.retired && !isClient(p) && p.lastPitch !== S.turn && p.lockedUntil <= S.season);
    let cands;
    if (PROF === 'principiante') {
      // apre il Mercato, Svincolati (o Prospetti/Altri se non trova), tocca le prime figurine in ordine di valutazione
      const tab = S.phase === 'fa' || chance(0.5) ? pool.filter(p => p.team == null && !p.school) : chance(0.5) ? pool.filter(p => p.school) : pool.filter(p => p.team != null);
      cands = tab.sort((a, b) => (openChance(b) > 0) - (openChance(a) > 0) || shownOvr(b) - shownOvr(a)).slice(0, 4);
    } else {
      const lim = S.cash * 0.2;
      cands = pool.filter(p => openChance(p) > 0.25 || (luxChance(p) > 0.4 && luxCost(p) < lim && PROF !== 'principiante'))
        .map(p => ({ p, v: (p.school ? Math.max(shownOvr(p), (shownOvr(p) + shownPot(p)) / 2 + (exact(p) ? 2 : -2)) : p.ovr) + (p.age <= 23 ? 3 : 0) - (p.age >= 31 ? 6 : 0) + (p.bond || 0) / 20 }))
        .sort((a, b) => b.v - a.v).slice(0, 4).map(x => x.p);
    }
    for (const c of cands) {
      if (clients().length >= capacity()) break;
      const lux = EXP && !openChance(c) && luxChance(c) > 0.4 && luxCost(c) < S.cash * 0.2;
      if (!lux && !openChance(c)) { act('figurina chiusa'); continue; }
      if ((lux ? luxCost(c) : pitchCost(c)) > S.cash * (EXP ? 0.25 : 0.5)) continue;
      M.talk.tried++; act(lux ? 'incontro di lusso' : 'incontro');
      startTalk(c.id, lux); const tk = S.talks[c.id];
      if (!tk) continue;
      M.talk.met++;
      if (PROF === 'avido') { for (let k = 0; k < 4 && S.talks[c.id]; k++) talkOffer(c.id, 4, 0, []); }
      else if (PROF === 'bonus') { talkOffer(c.id, Math.min(4, tk.ask.comm + 0.5), Math.min(Math.round(S.cash / 2000), tk.ask.bonus * 3), []); if (S.talks[c.id]) talkAcceptAsk(c.id); }
      else if (EXP) { const pr = c.school ? ['camp'] : []; talkOffer(c.id, tk.ask.comm + 0.5, tk.ask.bonus, pr);
        const yearComm = (c.team != null ? c.salary : marketValue(c)) * 1e6 * tk.ask.comm / 100;
        if (S.talks[c.id] && (PROF === 'impaziente' || tk.ask.bonus * 1000 < Math.max(yearComm * 1.5, 30000) || c.school)) talkAcceptAsk(c.id); }
      else talkAcceptAsk(c.id);
      if (S.talks[c.id]) delete S.talks[c.id];
      if (isClient(c)) { M.talk.signed++; act('firma cliente'); }
      if (!EXP) break; // il principiante ne prova uno a settimana
    }
  }
  // prospetti: osservare e coltivare
  function prospects() {
    const pros = Object.values(S.players).filter(p => p.school && !p.retired && !isClient(p) && !p.agency);
    if (PROF === 'principiante') {
      // "Cosa fare ora" gli suggerisce di osservare: lo fa se ha posti liberi
      const t = pros.filter(p => !exact(p)).sort((a, b) => shownPot(b) - shownPot(a))[0];
      if (t && clients().length < capacity() && scoutsLeft() > 0 && S.cash > scoutCost(t) * 6) { scout(t.id); act('osserva'); }
      const ch = pros.find(p => (p.bond || 0) >= 30 && p.rivalDeadline != null);
      if (ch && ch.lastBond !== S.turn && S.cash > cultivateCost(ch) * 5) { cultivate(ch.id); act('coltiva'); }
      return;
    }
    const reserve = PROF === 'impaziente' ? 0 : weeklyCost() * 15 + 100000;
    for (const p of pros.filter(p => !exact(p)).sort((a, b) => shownPot(b) - shownPot(a)).slice(0, PROF === 'impaziente' ? 4 : 2))
      if (scoutsLeft() > 0 && S.cash > scoutCost(p) * 10 + reserve) { scout(p.id); act('osserva'); }
    const targets = pros.filter(p => exact(p) && p.pot >= 80).sort((a, b) => (b.rivalDeadline != null) - (a.rivalDeadline != null) || b.pot - a.pot).slice(0, 2);
    for (const p of targets) if (p.lastBond !== S.turn && (p.bond || 0) < 75 && S.cash > cultivateCost(p) * 15 + reserve) { cultivate(p.id); act('coltiva'); }
  }
  // spese
  function spending() {
    const buffer = PROF === 'impaziente' ? weeklyCost() * 20 + 100000 : weeklyCost() * 30 + 250000;
    // in rosso: chi segue "Cosa fare ora" chiede un prestito, come gli suggerisce il gioco
    if (S.cash < 0 && !S.loan) { const { max } = loanOffer(); const need = Math.max(50, Math.ceil((-S.cash + weeklyCost() * 6) / 50000) * 50) * 1000;
      if (max > 0) { takeLoan(Math.min(max, need), 3); act('prestito'); } }
    const up = k => { const c = upgradeCost(S.staff[k] || 0, k); if ((S.staff[k] || 0) < STAFF_MAX && S.rep >= staffRepReq(k) && S.cash > c + buffer) { spend(c); S.staff[k] = (S.staff[k] || 0) + 1; act('staff ' + k); return true; } return false; };
    if (PROF === 'principiante') {
      // "Cosa fare ora" gli suggerisce di ampliare gli uffici quando l'agenzia è piena
      if (clients().length >= capacity() && officeTip()) { spend(upgradeCost(S.staff.office, 'office')); S.staff.office++; act('staff office'); }
      for (const p of clients()) if (p.team != null && moodOf(happiness(p).tot)[2] === 'bad' && p.lastContact !== S.turn && S.cash > giftCost(p, 0) * 10) { giveGift(p.id, 0); act('regalo'); }
      return;
    }
    if (clients().length >= capacity() - 1) up('office');
    for (const k of ['scout', 'marketing', 'legal', 'informer', 'hq']) if (S.cash > upgradeCost(S.staff[k] || 0, k) * (PROF === 'impaziente' ? 4 : 6)) up(k);
    if (PROF === 'accademia' || (S.rep >= ACADEMY_REP && S.cash > 8e6)) up('academy');
    if (PROF === 'lusso' && S.cash > upgradeCost(S.staff.center || 0, 'center') + 3e6) up('center');
    for (const p of clients()) if (p.lastContact !== S.turn && p.morale < 50) { giveGift(p.id, S.cash > 5e6 ? 1 : 0); act('regalo'); }
    // camp: ai giovani con margine (il cercatore di trucchi lo dà a tutti)
    if (S.phase === 'fa' || S.phase === 'reg') for (const p of clients()) {
      if (p.campSeason === S.season || p.school) continue;
      const ok = PROF === 'camp' ? S.cash > 1e6 : p.age <= 25 && p.pot - p.ovr >= 4 && S.cash > CAMPS[1].cost * 1000 * 8;
      if (ok) { legendCamp(p.id, PROF === 'camp' ? 2 : 1); act('camp'); }
    }
    if (PROF === 'prestiti' && !S.loan) { const { max } = loanOffer(); if (max > 0) { takeLoan(max, 5); act('prestito'); } }
    if (PROF === 'prestiti') for (const k of ['academy', 'hq', 'marketing', 'legal']) up(k);
    if (PROF === 'quote' || OWNER) { const t = S.teams.filter(x => stakeOpen(x) && stakeOf(x.id) < 100).sort((a, b) => stakeOf(b.id) - stakeOf(a.id) || stakePrice(a) - stakePrice(b))[0]; while (t && S.cash > stakePrice(t) + 300000 && stakeOf(t.id) < 100) { buyStake(t.id); act('quota'); } }
    if (PROF === 'lusso') {
      for (const p of clients()) { if (!p.pstaff && p.salary >= 15 && S.cash > 3e6) { togglePstaff(p.id); act('staff personale'); } if (p.ovr >= 80 && p.campaignSeason !== S.season && S.cash > 3e6) { imageCampaign(p.id); act('campagna'); } }
      if (S.cash > 40e6) { const t = [...LT()].sort((a, b) => stakeOf(b.id) - stakeOf(a.id) || stakePrice(a) - stakePrice(b))[0]; if (stakeOf(t.id) < 100) { buyStake(t.id); act('quota'); } }
    }
    if (PROF === 'consigli' && S.phase !== 'draft') for (const p of clients().filter(p => p.school && p.lastRec !== S.turn)) {
      if (!draftReady(p)) continue;
      const t = [...LT()].sort((a, b) => draftSlot(a.id) - draftSlot(b.id))[0]; recommend(p.id, t.id); act('consiglio');
    }
    // i ragazzi dell'accademia
    for (const p of Object.values(S.players).filter(p => p.academy && !isClient(p) && p.school && p.lastPitch !== S.turn))
      if (clients().length < capacity() && S.cash > 30000) { startTalk(p.id); if (S.talks[p.id]) talkAcceptAsk(p.id); if (S.talks[p.id]) delete S.talks[p.id]; }
  }

  /* ---------- la partita ---------- */
  const NM = h => { const t = (h.match(/<b>(.*?)<\/b>/) || [])[1] || '';
    return /imprevist/.test(t) ? 'imprevisto' : /rosso/.test(t) ? 'in rosso' : /offerta/.test(t) ? 'offerta' : /Cerca una squadra/.test(t) ? 'cerca squadra'
      : /ceduto/.test(t) ? 'vuole andarsene' : /rivale/.test(t) ? 'rivale' : /Osserva/.test(t) ? 'osserva' : /Amplia/.test(t) ? 'uffici' : /cliente|posti/.test(t) ? 'trova cliente' : 'avanza'; };
  const STRONG = [/è campione!/, /All-Star Game: tra i convocati/, /🌟/, /Obiettivo raggiunto/, /Sfida completata/, /talento generazionale/, /RECORD DEI PLAYOFF/, /MVP/, /è il tuo nuovo assistito/];
  let seen = new Set(S.news.map(n => n.text + n.when));
  for (let season = 0; season < SEASONS && !S.over; season++) {
    const s0 = S.season, sn = { s: season + 1, ev: 0, strong: 0, strongK: {}, bad: 0, emptyWeeks: 0, weeks: 0, acts: 0 };
    const acts0 = Object.values(M.acts).reduce((a, b) => a + b, 0);
    for (let t = 0; t < 40 && S.season === s0 && !S.over; t++) {
      const nm = NM(UI.nextMove()); M.nm[nm] = (M.nm[nm] || 0) + 1;
      const before = Object.values(M.acts).reduce((a, b) => a + b, 0);
      sn.ev += doEvents();
      if (PROF === 'affondo' || PROF === 'sondaggio') doFree(); // prima cercano di più, poi accettano
      if (OWNER) presidency();
      doOffers(); doFree(); doOffers(); doTrades(); recruit(); prospects(); spending(); doOffers();
      for (const p of clients().filter(p => p.team != null && !p.school)) { M.moodWeeks.tot++; if (moodOf(happiness(p).tot)[2] === 'bad') M.moodWeeks.bad++; if (p.tradeReq) M.tradeReqWeeks++; }
      if (S.cash < 50000) M.lowCash++;
      // pagina vuota: nessun consiglio da seguire e nessuna decisione presa
      const did = Object.values(M.acts).reduce((a, b) => a + b, 0) - before;
      if (nm === 'avanza' && !did) { sn.emptyWeeks++; M.empty++; }
      sn.weeks++; M.weeks++;
      commWeek += clients().reduce((s, p) => s + weeklyComm(p), 0);
      sponWeek += clients().reduce((s, p) => s + p.sponsors.reduce((a, sp) => a + sp.value * 1e6 * SPONSOR_CUT / TURNS_PER_YEAR, 0), 0);
      advance();
      if (S.inbox.length === 0 && S.phase === 'po') advance();
      for (const n of S.news) { const k = n.text + n.when; if (seen.has(k)) continue; seen.add(k);
        const hit = STRONG.find(r => r.test(n.text));
        if (hit && (!/MVP/.test(n.text) || clients().some(p => n.text.includes(p.name)))) { sn.strong++; const key = hit.source.replace(/\\/g, ''); sn.strongK[key] = (sn.strongK[key] || 0) + 1; }
        if (/Scambio in lega/.test(n.text)) M.aiTrades++;
        if (/Hai perso|ritirano l'offerta|si è stancato|chiuso la trattativa|vuole essere ceduto|chiede di essere ceduto/.test(n.text)) sn.bad++;
      }
      if (S.over) { M.over = `${season + 1}ª stagione, ${S.phase} ${S.week}`; break; }
    }
    const cl = clients().filter(p => !p.retired), top = Math.max(0, ...cl.map(p => p.ovr));
    if (lgOpen() && M.lgOpen == null) M.lgOpen = season + 1;
    if (cl.some(p => p.team != null && !isEuT(teamOf(p))) && M.firstLg == null) M.firstLg = season + 1;
    if (top >= 80 && M.first80 == null) M.first80 = season + 1;
    if (top >= 85 && M.first85 == null) { M.first85 = season + 1; const b = cl.find(p => p.ovr >= 85); M.how85 = b ? { ovr: b.ovr, age: b.age, signedOvr: b.signedOvr, signedAt: b.signedAt, school: b.signedSchool, academy: !!b.academy } : null; }
    if (top >= 90 && M.first90 == null) M.first90 = season + 1;
    if (S.rep >= 95 && M.repCap == null) M.repCap = season + 1;
    if (M.idleCash == null && S.cash > 20e6 && S.cash > (S.history.at(-1) ? S.history.at(-1).income : 0) * 3) M.idleCash = season + 1;
    sn.acts = Object.values(M.acts).reduce((a, b) => a + b, 0) - acts0;
    Object.assign(sn, { cash: Math.round(S.cash / 1e3), rep: Math.round(S.rep), cl: cl.length, lgCl: cl.filter(p => p.team != null && !isEuT(teamOf(p))).length, open: lgOpen(), cap: capacity(), top, n85: cl.filter(p => p.ovr >= 85).length,
      inc: Math.round((S.history.at(-1) || {}).income / 1e3 || 0), exp: Math.round((S.history.at(-1) || {}).expense / 1e3 || 0), weekly: Math.round(weeklyCost() / 1e3),
      staff: Object.values(S.staff).reduce((a, b) => a + (b || 0), 0),
      own: Object.values(S.stakes || {}).filter(x => x >= 100).length, titles: Object.values(S.pres || {}).reduce((a, r) => a + (r.titles || []).length, 0), debt: Object.values(S.pres || {}).filter(r => r.cash < 0).length });
    M.seasons.push(sn);
  }
  M.inc.commissioni = commWeek; M.inc.sponsor = sponWeek;
  // salute della lega: squadre senza più prime scelte, squadre che ne accumulano tante
  const firsts = S.teams.map(t => teamPicks(t.id).filter(k => pickParse(k).round === 1).length);
  const med = a => a.sort((x, y) => x - y)[Math.floor(a.length / 2)] || 0, reg = ts => med(ts.flatMap(t => rosterOf(t.id).map(p => p.ovr)));
  M.health = { lega: reg(LT()), europa: reg(euTeams()), stipLega: Math.round(LT().reduce((s, t) => s + payroll(t.id), 0) / LT().length), stipEu: r2(euTeams().reduce((s, t) => s + payroll(t.id), 0) / euTeams().length), kb: Math.round(JSON.stringify(S).length / 1024) };
  M.pickHoard = { zero: firsts.filter(n => n === 0).length, max: Math.max(...firsts) };
  return M;
}

(async () => {
  const b = await chromium.launch();
  const all = [];
  for (let g = 0; g < GAMES; g++) {
    const ctx = await b.newContext(); const pg = await ctx.newPage();
    const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
    await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Sim'); await pg.click('form button');
    await pg.waitForTimeout(300);
    const t0 = Date.now();
    let r;
    try { r = await pg.evaluate(play, [PROF, SEASONS]); } catch (e) { r = { prof: PROF, crash: String(e.message).slice(0, 300) }; }
    r.errs = [...new Set(errs)].slice(0, 3); r.sec = Math.round((Date.now() - t0) / 1000);
    all.push(r);
    if (!OUT) console.log(`${PROF} #${g + 1}: ${r.crash || (r.over ? 'FALLITO ' + r.over : 'ok')} · lega aperta ${r.lgOpen ?? '-'} · primo nella lega ${r.firstLg ?? '-'} · 80+ ${r.first80 ?? '-'} · 85+ alla stagione ${r.first85 ?? '-'} · cassa finale ${r.seasons ? r.seasons.at(-1).cash : '-'}k · ${r.sec}s`);
    await ctx.close();
  }
  if (OUT) require('fs').writeFileSync(OUT, JSON.stringify(all));
  await b.close();
})();
