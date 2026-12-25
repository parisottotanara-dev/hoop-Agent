// Prova il mercato del club europeo visto dal presidente: lo spazio salariale libero, la trattativa con il giocatore,
// giocatori messi sul mercato, offerte (accetta, rifiuta, chiedi di più), prestito con ritorno, clausola pagata da un altro club.
// Uso: node tools/test_mercato_club.js [telefono] [cartella foto] (richiede Playwright)
const { chromium, devices } = require('playwright');
const DEV = process.argv[2] || 'iPhone SE', SHOTS = process.argv[3];
(async () => {
  const b = await chromium.launch(), pg = await (await b.newContext({ ...devices[DEV] })).newPage(), bad = [], errs = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  pg.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Mercato'); await pg.click('form button'); await pg.waitForTimeout(800);
  const see = async n => {
    const w = await pg.evaluate(() => { const bad = []; for (const e of document.querySelectorAll('main *, #modal *')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('svg, .seen-chips, .pv-chips, .fg')) bad.push(e.className || e.tagName); } return bad.slice(0, 3); });
    ok(!w.length, n + ' esce dallo schermo: ' + w);
    if (SHOTS) { await pg.waitForTimeout(150); await pg.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: await pg.evaluate(() => document.getElementById('modal').classList.contains('hidden')) }); }
  };
  await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; window.toast = () => {}; UI.autoPo = true; for (const k of ['showWeek', 'showCup', 'openCup', 'showDraft', 'showAwards']) UI[k] = f => f && f();
    let g = 0; while ((S.phase === 'fa' || S.week < 3) && g++ < 12) { S.inbox = []; S.cash = 1e5; advance(); }
    S.inbox = []; S.cash = 1e6; window.TID = S.teams.find(t => t.abbr === 'NAP').id; S.stakes = { [TID]: 100 };
    const r = pres(TID); r.mode = 'io'; r.cash = 2e6; UI.presGo('mkt');
  });
  // un numero solo: lo spazio salariale libero, senza clausole né cassa
  const mon = await pg.evaluate(() => ({ room: fmtM(presRoom(TID)), box: document.querySelectorAll('.pr-money').length, txt: document.querySelector('.pr-money').textContent, pill: document.getElementById('t-cash2').textContent }));
  ok(mon.box === 1 && mon.txt.includes('Spazio salariale libero' + mon.room) && mon.pill === mon.room, 'spazio salariale: ' + JSON.stringify(mon));
  const plain = async n => { const x = await pg.evaluate(() => (document.getElementById('modal').classList.contains('hidden') ? document.querySelector('main') : document.getElementById('modal')).innerText.match(/clausol\w*|in cassa|budget/i)); ok(!x, n + ' parla ancora di ' + x); };
  await see('m1-mercato'); await plain('mercato');

  // comprare: trattativa con il giocatore, con rilanci, pazienza e richiesta che scende
  await pg.evaluate(() => {
    for (const p of rosterOf(TID).sort((a, b) => a.ovr - b.ovr).slice(0, 2)) toFA(p); S.teams[TID].budget = payroll(TID) + 3;
    window.X = presTargets(TID).find(x => x.p.team != null && x.p.years > 1 && x.ask >= 0.4 && x.ask < 1.2).p.id; UI.presPlayer(TID, X);
  });
  await see('m2-trattativa'); await plain('trattativa');
  const t0 = await pg.evaluate(() => ({ ask: presTalk(TID, P(X)).ask, base: presBase(P(X), TID), more: presAsk(P(X), TID) > marketValue(P(X), TID) * 1.05 }));
  ok(t0.ask > t0.base && t0.more, 'parte alto, e chi ha un contratto chiede di più: ' + JSON.stringify(t0));
  await pg.evaluate(() => { window._r = Math.random; Math.random = () => 0.999; }); await pg.click('#pr-offer');
  const t1 = await pg.evaluate(() => { const p = P(X), t = presTalk(TID, p); return { ask: t.ask, last: t.last, pat: t.pat, open: !document.getElementById('modal').classList.contains('hidden'), same: presOdds(p, TID, t.last, t.yrs), up: presOdds(p, TID, r2((t.last + t.ask) / 2), t.yrs), yes: presOdds(p, TID, t.ask, t.yrs), again: presOffer(TID, X, t.last, t.yrs).type, pat2: presTalk(TID, p).pat }; });
  ok(t1.open && t1.ask < t0.ask && t1.ask > t1.last && t1.pat === 2 && t1.same === 0 && t1.up > 0 && t1.up < 1 && t1.yes === 1 && t1.again === 'warn' && t1.pat2 === 2, 'rilancio: ' + JSON.stringify(t1));
  await see('m3-rilancio');
  const c0 = await pg.evaluate(() => pres(TID).cash); await pg.click('#pr-accept');
  const got = await pg.evaluate(() => { Math.random = _r; return { t: P(X).team === TID, sal: P(X).salary, cash: pres(TID).cash, clean: !(pres(TID).talks || {})[X] }; });
  ok(got.t && Math.abs(got.sal - t1.ask) < 0.001 && got.cash === c0 && got.clean, 'se accetti la sua richiesta firma sempre, senza altri costi: ' + JSON.stringify(got));
  const no = await pg.evaluate(() => {
    const p = presTargets(TID).find(x => x.ask >= 0.3).p; Math.random = () => 0.999; const b = presBase(p, TID), out = []; let g = 0, r;
    do { const t = presTalk(TID, p); if (t.last) t.ask = r2(t.last + 0.2); r = presOffer(TID, p.id, t.last == null ? rs(b * 0.85, TID) : r2(t.last + 0.05), t.yrs); out.push(r.talk ? 'rilancia' : r.type); } while (r.talk && g++ < 6);
    const wait = presOffer(TID, p.id, 5, 2).type, q = presTargets(TID).find(x => x.ask >= 0.3 && x.p.id !== p.id).p; presOffer(TID, q.id, salMin(TID), presYears(q)); const low = presTalk(TID, q).pat, big = presOffer(TID, q.id, 99, 1); Math.random = _r;
    return { out, wait, low, big: big.type };
  });
  ok(no.out.join() === 'rilancia,rilancia,bad' && no.wait === 'warn' && no.low === 1 && no.big === 'warn', 'pazienza finita, offerta offensiva e soldi che non ci sono: ' + JSON.stringify(no));
  ok((await pg.evaluate(() => presList(TID, X, 'sell'))).type === 'warn', 'chi è appena arrivato non si rivende');

  // vendere: sul mercato, offerte, rilancio, sì
  await pg.evaluate(() => { for (const t of euTeams()) if (t.id !== TID) { t.budget += 3; const l = rosterOf(t.id).filter(x => !isClient(x)).sort((a, b) => a.ovr - b.ovr); if (l.length >= 13) toFA(l[0]); }
    window.V = rosterOf(TID).filter(p => p.id !== X && !isClient(p) && p.presIn !== S.season).sort((a, b) => b.ovr - a.ovr)[0]; V.years = 2; V.salary = Math.min(V.salary, marketValue(V, TID)); UI.presPlayer(TID, V.id); });
  await see('m5-vendere'); await pg.click('#pr-list');
  const L = await pg.evaluate(() => { let g = 0; while (pres(TID).bids.filter(b => b.pid === V.id).length < 2 && g++ < 60) presMarketWeek(TID); UI.presGo('mkt'); const B = pres(TID).bids; return { n: B.length, F: presFee(V), fee: B.map(b => b.fee), held: B.every(b => roomFor(V, b.to) >= -0.01), two: new Set(B.map(b => b.to)).size, home: presTodo(TID).t }; });
  ok(L.n >= 2 && L.two === L.n && L.fee.every(f => f > 0 && f <= L.F) && L.held && /offert/.test(L.home), 'offerte: ' + JSON.stringify(L)); await see('m6-offerte'); await plain('offerte');
  const up = await pg.evaluate(() => { const r = pres(TID), b = r.bids[0], f = b.fee; b.fee = Math.min(f, presFee(V) * 0.6); const f0 = b.fee; Math.random = () => 0.0001; const a = presBidMore(TID, b.id); Math.random = _r; const c = r.bids[1]; presBidNo(TID, c.id); return { a: a.type, up: b.fee > f0, max: b.fee <= presFee(V), no: !r.bids.includes(c) && r.list[V.id].no.includes(c.to) }; });
  ok(up.a === 'good' && up.up && up.max && up.no, 'rilancio e rifiuto: ' + JSON.stringify(up));
  const sale = await pg.evaluate(() => { while (rosterOf(TID).length <= presMin(TID)) signContract(presTargets(TID).find(x => x.p.team == null).p, TID, 0.1, 1); const b = pres(TID).bids.find(b => b.pid === V.id), c = pres(TID).cash, will = presBidRoom(TID, b); for (const o of Object.values(S.players).filter(p => p.team == null && !p.school && !p.retired && p.ovr < 58).slice(0, Math.max(0, EU_ROSTER - rosterOf(b.to).length))) o.team = b.to; const r = presBidYes(TID, b.id); return { r: r.type, ok: V.team === b.to && pres(TID).cash === c + b.fee && Math.abs(presRoom(TID) - will) < 0.02, will, n: rosterOf(b.to).length <= EU_ROSTER, clean: !pres(TID).list[V.id] && !pres(TID).bids.some(x => x.pid === V.id) }; });
  ok(sale.r === 'good' && sale.ok && sale.n && sale.clean, 'un sì è un sì, anche se intanto la rosa si è riempita: ' + JSON.stringify(sale));

  // prestito di un giovane, con ritorno
  const ln = await pg.evaluate(() => {
    const p = rosterOf(TID).filter(x => !isClient(x) && x.id !== X)[0]; window.Y = p; p.age = 20; p.years = 3; p.salary = 0.1; const old = rosterOf(TID).find(x => x.id !== p.id && x.age > 23);
    const o = presList(TID, old.id, 'loan').type; presList(TID, p.id, 'loan'); let g = 0; while (!pres(TID).bids.some(b => b.pid === p.id) && g++ < 80) presMarketWeek(TID); UI.presGo('mkt'); return { o, b: pres(TID).bids.some(b => b.pid === p.id && b.k === 'loan') };
  });
  ok(ln.o === 'warn' && ln.b, 'prestito: solo i giovani: ' + JSON.stringify(ln)); await see('m7-prestito');
  const go = await pg.evaluate(() => { while (rosterOf(TID).length <= presMin(TID)) signContract(presTargets(TID).find(x => x.p.team == null).p, TID, 0.1, 1); const n = presCount(TID), pay = presPay(TID), b = pres(TID).bids.find(b => b.pid === Y.id); presBidYes(TID, b.id); return { via: Y.team === b.to && Y.loan.from === TID, n: presCount(TID) === n, pay: Math.abs(presPay(TID) - pay) < 0.01 }; });
  ok(go.via && go.n && go.pay, 'in prestito, con posto e stipendio prenotati: ' + JSON.stringify(go)); await pg.evaluate(() => UI.presGo('ros')); await see('m8-squadra');

  // un altro club paga la clausola
  await pg.evaluate(() => { const r = pres(TID), p = rosterOf(TID).filter(x => !isClient(x)).sort((a, b) => b.ovr - a.ovr)[0]; window.K = p; const to = euTeams().find(t => t.id !== TID); r.bids.push({ id: S.nextEv++, pid: p.id, to: to.id, k: 'clause', fee: presFee(p), keep: r2(p.salary + 0.1), exp: S.turn + 2, up: 0 }); UI.presGo('mkt'); });
  await see('m9-clausola'); await pg.click('.pr-keep');
  ok(await pg.evaluate(() => K.team === TID && !pres(TID).bids.some(b => b.k === 'clause')), 'con l\'aumento resta');
  ok(await pg.evaluate(() => { const r = pres(TID), to = euTeams().find(t => t.id !== TID), c = r.cash, f = presFee(K); r.bids.push({ id: S.nextEv++, pid: K.id, to: to.id, k: 'clause', fee: f, keep: 9, exp: S.turn, up: 0 }); presMarketWeek(TID); return K.team === to.id && r.cash === c + f && rosterOf(TID).length >= EU_ROSTER_MIN; }), 'se non rispondi parte e il club incassa la clausola');

  // fine stagione: il prestito torna, il mercato si svuota, il salvataggio regge
  const end = await pg.evaluate(() => { let g = 0; while (S.phase !== 'fa' && g++ < 40) { S.inbox = []; S.cash = 1e6; pres(TID).cash = Math.max(pres(TID).cash, 1e6); advance(); } save(); return { back: Y.team === TID && !Y.loan, n: rosterOf(TID).length <= EU_ROSTER, nan: !isFinite(pres(TID).cash) }; });
  ok(end.back && end.n && !end.nan, 'il prestito finisce a fine stagione: ' + JSON.stringify(end));
  await pg.evaluate(() => { const r = pres(TID); delete r.list; delete r.bids; delete r.talks; delete r.ex; delete r.exS; r.deals = { 1: { from: 2, fee: 5, exp: 9 } }; localStorage.setItem(SAVE_KEY, JSON.stringify(S)); }); await pg.reload(); await pg.waitForTimeout(500);
  await pg.evaluate(() => { S.inbox = []; UI.presGo('mkt'); UI.presGo('ros'); UI.presPlayer(presTeams()[0], rosterOf(presTeams()[0]).find(p => !isClient(p)).id); UI.closeModal(); UI.presL = 'buy'; UI.presGo('mkt'); });
  await see('m10-da-prendere');
  ok(!errs.length, 'errori: ' + errs.slice(0, 3).join(' | '));
  console.log(bad.length ? '❌ ' + bad.join('\n❌ ') : `✅ Mercato del club: tutto a posto (${DEV})`);
  await b.close(); process.exit(bad.length ? 1 : 0);
})();
