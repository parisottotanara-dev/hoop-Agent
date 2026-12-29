// Prove severe sull'ufficio del presidente: ogni strategia cerca un modo diverso di rompere i conti o il campionato.
// Uso: node tools/severo_presidente.js <strategia[,strategia]|tutte> [stagioni=6] [club=NAP,GIR,CHA] [ripetizioni=1]
// Ogni riga: utile medio l'anno in % del valore del club (compreso quello che il proprietario mette e toglie),
// titoli, vittorie, tifosi, stipendi rispetto alla norma, cassa più bassa, valore di vendita alla fine.
const { chromium } = require('playwright');
const ALL = ['normale', 'assente', 'altalena', 'furbo', 'commerciante', 'scadenze', 'debito', 'fuga', 'risparmio', 'tirchio', 'prestiti', 'paperone', 'giostra', 'caro', 'contropiede', 'estranei', 'casa', 'gonfia', 'sottopaga', 'giro', 'fallito', 'staff', 'delega', 'giovani', 'vergogna', 'cantiere', 'vivaio', 'tutto'];
// staff: come normale, con tutto lo staff e un corso appena si può. delega: assume lo staff e poi non risponde mai a niente. giovani: staff tutto sulla crescita
// vergogna: sponsor sempre imbarazzanti, su maglia e palazzetto. cantiere: un lavoro appena la cassa lo permette. vivaio: ragazzi in prima squadra e
// scelte al Draft fatte da lui. tutto: le tre cose insieme, risponde agli imprevisti e incassa dal miliardario (e poi si ferma)
// estranei, casa, gonfia, sottopaga, giro, fallito: hai anche 6 clienti forti. Nel primo giocano altrove pagati il giusto (è il paragone),
// negli altri li metti nella tua squadra: pagati il giusto, strapagati, sottopagati, venduti e ripresi ogni anno, strapagati senza mai rimettere soldi.
const STR = !process.argv[2] || process.argv[2] === 'tutte' ? ALL : process.argv[2].split(',');
const YEARS = +process.argv[3] || 6, CLUBS = (process.argv[4] || 'NAP,GIR,CHA').split(','), REP = +process.argv[5] || 1;

function run([STRA, A, YEARS]) {
  Tutorial.end(); S.missionsDone = true; UI.autoPo = true; UI.render = () => {}; UI.gameOver = () => {};
  for (const k of ['showWeek', 'showCup', 'openCup', 'showDraft', 'showAwards']) UI[k] = f => f && f();
  window.toast = window.hideToast = window.save = () => {};
  S.lgOpen = true;
  const t = S.teams.find(x => x.abbr === A), id = t.id, eu = isEuT(t);
  S.stakes = { [id]: 100 }; const V = presVal(t), r = pres(id), val0 = t.val || 1;
  let out = 0, low = 0, cash0 = r.cash, wins = 0, games = 0, fans = 0, pay = 0, fuga = 0, rosMin = 99, rosMax = 0, sold = 0; const years = [];
  const CLI = ['estranei', 'casa', 'gonfia', 'sottopaga', 'giro', 'fallito'].includes(STRA); let ag = 0, lost = 0, rep0 = 0;
  const mk = () => { // rimpiazza i clienti persi: sempre 6, svincolati, del livello di chi conta in quel campionato
    while (S.clients.length < 6) {
      const p = Object.values(S.players).filter(p => p.team != null && !p.retired && !isClient(p) && p.team !== id && isEuT(S.teams[p.team]) === eu && p.age < 30 && (eu ? p.ovr >= 64 && p.ovr < 76 : p.ovr >= 76 && p.ovr < 86)).sort((a, b) => b.ovr - a.ovr)[Math.floor(Math.random() * 12)];
      if (!p) break; toFA(p); p.agency = null; p.comm = 3; p.morale = 65; p.sponsors = []; S.clients.push(p.id);
    }
  };
  if (CLI) { mk(); S.rep = 60; const e = earn; window.earn = (v, w) => { if (w === 'xfer') ag += v; e(v, w); }; }
  const cliWeek = () => {
    const n = S.clients.length; if (S.phase === 'fa' && S.week === 1) mk();
    for (const p of clients()) {
      if (STRA === 'estranei') { if (p.team == null || p.years < 1) { const T = (eu ? euTeams() : LT()).filter(x => x.id !== id).sort((a, b) => rosterOf(a.id).length - rosterOf(b.id).length)[0]; signContract(p, T.id, marketValue(p, T.id), 2); } continue; }
      if (STRA === 'giro' && p.team === id && eu) { // in Europa si passa dal mercato: si accetta l'offerta più alta
        const o = (r.bids || []).filter(b => b.pid === p.id && b.k === 'sell').sort((a, b) => b.fee - a.fee)[0];
        if (o && presBidYes(id, o.id).lost) lost++; else if (!presListed(id, p.id)) presList(id, p.id, 'sell'); continue;
      }
      if (STRA === 'giro' && p.team === id && presSendTeams(p, id).length) { const o = presSendTeams(p, id).sort((a, b) => b.fee - a.fee)[0]; if (presSend(id, p.id, o.t.id).lost) lost++; continue; }
      if (presCliSwap(p, id) || presCliWhy(p, id) || !presCanTry(p)) {
        if (p.team == null && /piena/.test(presWhyNot(id))) { const w = rosterOf(id).filter(x => !isClient(x)).sort((a, b) => a.ovr - b.ovr)[0]; if (w) presLetGo(id, w.id); }
        continue;
      }
      const k = STRA === 'sottopaga' ? 0.75 : STRA === 'giro' || STRA === 'casa' ? 1 : 3, top = p.team === id ? Math.max(p.salary, p.salary + presRoom(id)) : Math.max(presRoom(id), salMin(id));
      const o = presCliOffer(id, p.id, Math.min(top, salMax(id), presAsk(p, id) * k), STRA === 'giro' || STRA === 'casa' ? 2 : 3);
      if (o.talk && STRA !== 'sottopaga') { const y = STRA === 'giro' || STRA === 'casa' ? 2 : 3, w = presAskAt(presTalk(id, p), id, y); if (w != null) presCliOffer(id, p.id, w, y); }
    }
  };
  const best = () => { let b = 0, bp = r.price; for (let k = 0.5; k < 1.7; k += 0.05) { const p = Math.round(presRef(t) * k), n = presNext(id, p), v = p * (n.lo + n.hi); if (v > b) { b = v; bp = p; } } return bp; };
  // chi si gestisce da solo la rosa: rinnova i migliori in scadenza e prende i più forti che può permettersi
  const sellAll = () => { for (const b of [...(r.bids || [])]) if (b.k === 'sell') { while (presBidOdds(b) > 0.5 && r.bids.includes(b)) if (presBidMore(id, b.id).type !== 'good') break; if (r.bids.includes(b)) { const f = b.fee; if (presBidYes(id, b.id).done) sold += f; } } };
  // trattativa: normale offre un po' meno, sale a metà strada e poi accetta la richiesta; tirchio tira sempre al ribasso e non accetta mai
  const talk = (p, yrs) => {
    const y = yrs || presYears(p);
    for (let g = 0; g < 4; g++) {
      const t = presTalk(id, p), a = presAskAt(t, id, y), b = presBase(p, id), st = presStep(id);
      const off = STRA === 'tirchio' ? (t.last == null ? rs(b * 0.8, id) : r2(t.last + st)) : g === 0 && t.last == null ? rs(b * 0.95, id) : t.pat > 1 && a - t.last > st * 2 ? rs((t.last + a) / 2, id) : a;
      const o = presOffer(id, p.id, Math.max(salMin(id), off), y); if (!o.talk) return o;
    }
  };
  const manage = (yrs, cap) => {
    if (presRenewOpen()) for (const p of presExpiring(id).slice(0, 8)) if (presCanTry(p) && !isClient(p)) talk(p, yrs);
    for (let k = 0; k < 3; k++) {
      const ros = rosterOf(id).sort(rotCmp), low = ros[Math.min(ros.length - 1, 8)];
      const c = presTargets(id).find(x => presCanTry(x.p) && x.p.ovr > (low ? low.ovr : 0) && (cap == null || payroll(id) + x.ask <= cap)); if (!c) break;
      if (presWhyNot(id)) { const w = ros.reverse().find(x => !isClient(x) && x.ovr < c.p.ovr - 2); if (!w || !presLetGo(id, w.id).done) break; }
      talk(c.p, yrs);
    }
  };
  for (let y = 0; y < YEARS; y++) {
    const s0 = r.cash, o0 = out; let w = 0;
    for (let i = 0; i < TURNS_PER_YEAR; i++) {
      S.inbox = []; S.cash = 1e9; S.over = false;
      const io = ['commerciante', 'tirchio', 'prestiti', 'debito', 'fuga', 'paperone', 'scadenze'].includes(STRA);
      if (presOn(id)) {
        r.mode = io ? 'io' : 'ds';
        if (['staff', 'delega', 'giovani'].includes(STRA)) {
          const want = STRA === 'giovani' ? { ds: 'primavera', prep: 'trampolino', med: 'borsafredda' } : { ds: 'calcolatrice', prep: 'fiatolungo', med: 'borsafredda', mkt: 'slogan' };
          for (const k in want) if (!clubStaff(id, k)) staffHire(id, k, want[k]);
          for (const k of ['ds', 'prep', 'med', 'mkt', 'coach']) if (r.cash > presReserve(t) * 0.8 && staffV(id, k)) { const v = staffV(id, k), i = v.indexOf(Math.max(...v.filter(x => x < VOCE_MAX))); if (i >= 0 && !courseWhy(id, k, i)) staffCourse(id, k, i); }
        }
        if (!['assente', 'delega', 'risparmio'].includes(STRA)) for (const x of [...r.props]) presAnswer(id, x.id, true);
        if (STRA === 'risparmio') for (const x of [...r.props]) presAnswer(id, x.id, x.k === 'sell');
        if (STRA !== 'assente') r.price = best();
        if (STRA === 'altalena') { const g = S.nextRound && S.nextRound[id]; const cup = 0; r.price = S.phase === 'reg' && g && g.home ? best() : Math.round(presRef(t) * 0.4); }
        if (STRA === 'caro') r.price = Math.round(presRef(t) * 1.6);
        const V2 = k => STRA === k || STRA === 'tutto';
        if (V2('vergogna')) { kitSign(id, 3); nameSign(id, 3); }
        if (V2('cantiere')) for (const k of ['curva', 'vip', 'anello', 'bar', 'tab']) if (r.cash - workCost(id, k) > presReserve(t) * 0.5) workStart(id, k);
        if (V2('vivaio')) {
          if (S.phase === 'fa') for (const p of lifeKids(id)) if (p.pot >= 72 && p.age >= 17) kidUp(id, p.id);
          for (let g = 0; g < 4 && draftMine(id); g++) draftTake(id, draftTip(id).p.id);
        }
        if (STRA === 'tutto' && r.ev) { if (r.ev.k === 'miliardo') sold++; pevDo(id, r.ev.k === 'miliardo' ? 2 : r.cash > V * 0.03 ? 0 : pevDef(r.ev.k).d); }
        if (STRA === 'furbo') presDirSet(id, 'ricostruisce');
        if (STRA === 'giostra') { presDirSet(id, teamDir(id) === 'titolo' ? 'alto' : 'titolo'); const c = r.cands[0]; if (c && r.cash > coachSev(r) * 1.5 && i % 4 === 0) presHire(id, c); }
        if (STRA === 'contropiede' && r.cands.includes('urlovic') && r.coach.k !== 'urlovic') presHire(id, 'urlovic');
        // chi vende tutti: mette tutti sul mercato, chiede di più finché conviene e ricompra
        if (STRA === 'tirchio') manage();
        if (STRA === 'commerciante') { for (const p of rosterOf(id)) if (!presListed(id, p.id)) presList(id, p.id, 'sell'); sellAll(); manage(3); }
        if (STRA === 'prestiti') { for (const p of rosterOf(id).sort((a, b) => a.age - b.age)) if (p.age <= LOAN_AGE && !presListed(id, p.id)) presList(id, p.id, 'loan'); for (const b of [...(r.bids || [])]) if (b.k === 'loan') presBidYes(id, b.id); manage(3); }
        for (const b of [...(r.bids || [])]) if (b.k === 'clause' && STRA !== 'assente' && STRA !== 'delega') presBidKeep(id, b.id);
        if (STRA === 'debito' || STRA === 'fuga') manage(3);
        if (STRA === 'paperone') { const m = Math.round(V * 0.004); if (r.cash < V * 0.3) { presPut(id, m); out -= m; } manage(2); }
        if (STRA === 'risparmio') { for (const p of rosterOf(id)) if (!presListed(id, p.id)) presList(id, p.id, 'sell'); sellAll(); }
        if (STRA === 'fuga' && r.cash < 0) { sellStake(id); if (!presOn(id)) fuga++; } // vende un pezzo per scappare dai debiti
        if (CLI) cliWeek();
        const m = presMaxOut(id); if (m > 0 && S.phase === 'draft' && STRA !== 'paperone') { presTake(id, m); out += m; }
      } else if (STRA === 'fuga' && S.phase === 'fa') { S.stakes[id] = 100; }
      low = Math.min(low, r.cash); const n = rosterOf(id).length; if (S.phase === 'reg') { rosMin = Math.min(rosMin, n); } rosMax = Math.max(rosMax, n);
      if (S.phase === 'po') { w = t.w; wins += t.w; games += t.w + t.l; fans += r.fans; pay += payroll(id) / r.payRef; }
      if (CLI) for (const p of clients()) ag += weeklyComm(p);
      advance();
    }
    years.push(+(((r.cash - s0) + (out - o0)) / V * 100).toFixed(1));
  }
  const last = eu ? euTeams(t.lg).filter(x => !presOn(x.id)) : LT().filter(x => !presOn(x.id));
  return { STRA, A, years, ag: CLI ? +(ag / V / YEARS * 100).toFixed(2) : null, rep: CLI ? Math.round(S.rep) : null, mor: CLI ? Math.round(clients().reduce((s, p) => s + p.morale, 0) / Math.max(1, clients().length)) : null, lost, sold: +(sold / V / YEARS * 100).toFixed(1), util: +((r.cash - cash0 + out) / V / YEARS * 100).toFixed(1), presi: +(out / V * 100).toFixed(0), titoli: (r.titles || []).length, vit: Math.round(wins / games * 100), fans: Math.round(fans / YEARS), pay: +(pay / YEARS).toFixed(2), low: +(low / V * 100).toFixed(0), val: +(t.val / val0).toFixed(2), rosa: rosMin + '-' + rosMax, forz: r.forced || 0, fuga, altre: Math.min(...last.map(x => rosterOf(x.id).length)) };
}

(async () => {
  const b = await chromium.launch(), jobs = [];
  for (const s of STR) for (const a of CLUBS) for (let i = 0; i < REP; i++) jobs.push([s, a, YEARS]);
  const res = [];
  await Promise.all([0, 1, 2, 3].map(async () => {
    for (let j; (j = jobs.shift());) {
      const ctx = await b.newContext(), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
      await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
      await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Sim'); await pg.click('form button'); await pg.waitForTimeout(200);
      let r; try { r = await pg.evaluate(run, j); } catch (e) { r = { STRA: j[0], A: j[1], crash: String(e.message).slice(0, 200) }; }
      if (errs.length) r.errs = errs.slice(0, 2); res.push(r); await ctx.close();
    }
  }));
  await b.close();
  res.sort((x, y) => STR.indexOf(x.STRA) - STR.indexOf(y.STRA) || x.A.localeCompare(y.A));
  for (const r of res) console.log(r.crash ? `${r.STRA} ${r.A} ERRORE ${r.crash}` : `${r.STRA.padEnd(12)} ${r.A} utile ${String(r.util).padStart(5)}%/anno${r.ag != null ? ` · agente ${r.ag}%/anno, reputazione ${r.rep}, rapporto ${r.mor}, persi ${r.lost}` : ''} [${r.years.join(' ')}] titoli ${r.titoli} · vince ${r.vit}% · tifosi ${r.fans} · stipendi ×${r.pay} · cassa minima ${r.low}% · valore ×${r.val} · rosa ${r.rosa} (altre min ${r.altre}) · venduti ${r.sold}%/anno · cessioni forzate ${r.forz}${r.fuga ? ' · fughe ' + r.fuga : ''}${r.errs ? ' · ERR ' + r.errs : ''}`);
})();
