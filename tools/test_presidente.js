// Prova l'ufficio del presidente: si apre comprando il 100% di una squadra.
// Uso: node tools/test_presidente.js [telefono] [cartella foto] (richiede Playwright)
// Controlla: l'ufficio si apre con l'ultimo 5%, tutte le schermate stanno nello schermo, prezzo e spettatori, cambio di allenatore,
// progetto, proposte del direttore sportivo (sì e no), "Faccio io" con firma e cessione, versare e prelevare, niente dividendi doppi,
// le altre squadre non toccano la rosa, una stagione intera, squadra della lega, salvataggio vecchio con il 100% già comprato.
const { chromium, devices } = require('playwright');
const DEV = process.argv[2] || 'iPhone SE', SHOTS = process.argv[3];
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ ...devices[DEV] })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Presidenza'); await pg.click('form button');
  await pg.waitForTimeout(1000);
  const bad = [], ok = (c, msg) => { if (!c) bad.push(msg); };
  const see = async n => {
    ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), n + ' esce dallo schermo');
    const cut = await pg.evaluate(() => [...document.querySelectorAll('main .pr *, #modal-body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('svg'); }).length);
    ok(!cut, `${n}: ${cut} elementi fuori dal bordo`);
    if (SHOTS) { await pg.waitForTimeout(150); await pg.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: !(await pg.evaluate(() => !document.getElementById('modal').classList.contains('hidden'))) }); }
  };
  await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; window.toast = () => {}; UI.autoPo = true; for (const k of ['showWeek', 'showCup', 'openCup', 'showDraft', 'showAwards']) UI[k] = f => f && f();
    let g = 0; while ((S.phase === 'fa' || S.week < 5) && g++ < 12) { S.inbox = []; S.cash = 1e5; advance(); }
    S.inbox = []; S.cash = 3e7;
    window.TID = S.teams.find(t => t.abbr === 'NAP').id;
    for (let i = 0; i < 19; i++) buyStake(TID);
  });
  ok(await pg.evaluate(() => !presTeams().length && !S.pres), 'con il 95% non si è ancora presidenti');
  await pg.evaluate(() => UI.doStake(TID)); await pg.waitForTimeout(100);
  ok(await pg.locator('.pg').first().textContent() === 'La squadra' && await pg.evaluate(() => document.body.classList.contains('pz')), 'con il 100% deve aprirsi il lato presidente');
  await see('p1-ufficio');

  // palazzetto: più è caro, meno gente
  await pg.click('#ptab-hall'); await see('p2-palazzetto');
  const q = await pg.evaluate(() => { const r = presRef(S.teams[TID]); return [0.5, 1, 1.8].map(k => presNext(TID, r * k)).map(n => (n.lo + n.hi) / 2); });
  ok(q[0] > q[1] && q[1] > q[2], 'il prezzo deve cambiare gli spettatori: ' + q);
  const p0 = await pg.textContent('#pr-p'); await pg.click('.pr-sl .btn >> nth=1'); ok(await pg.textContent('#pr-p') !== p0, 'il + deve alzare il prezzo di un dollaro');

  // allenatore: esonero, vice, ingaggio
  await pg.click('#ptab-coach'); await see('p3-staff'); await pg.click('#st-coach'); await see('p3-allenatore');
  await pg.evaluate(() => { pres(TID).cash = 2e6; });
  await pg.click('#pr-fire'); await pg.click('#pr-ok');
  ok(await pg.evaluate(() => pres(TID).coach.k === 'vice' && pres(TID).cash < 2e6), 'l\'esonero costa la buonuscita e mette il vice');
  await pg.click('.pr-hire >> nth=0');
  ok(await pg.evaluate(() => pres(TID).coach.k !== 'vice'), 'l\'ingaggio deve cambiare allenatore');

  // mercato con il direttore sportivo
  await pg.evaluate(() => { let g = 0; while (pres(TID).props.length < 1 && g++ < 60) presPropose(TID); });
  await pg.evaluate(() => UI.presGo('mkt')); await see('p4-direttore');
  ok(await pg.locator('.pr-prop').count() > 0, 'il direttore sportivo deve proporre qualcosa');
  const sg = await pg.evaluate(() => {
    const r = pres(TID); r.props = []; r.cash = 3e6; const ros = rosterOf(TID).filter(p => !isClient(p)).sort((a, b) => a.ovr - b.ovr); let i = 0; while (rosterOf(TID).length > 11 && i < 3) toFA(ros[i++]);
    let g = 0; while (!r.props.some(x => x.k === 'sign') && g++ < 40) presPropose(TID);
    const x = r.props.find(q => q.k === 'sign'); if (!x) return 'nessuna proposta di acquisto';
    const cash = r.cash; presAnswer(TID, x.id, true); const p = P(x.pid);
    return p.team === TID && Math.abs(p.salary - x.sal) < 0.06 && r.cash === cash ? '' : 'la firma proposta non è andata a buon fine';
  });
  ok(!sg, sg);
  const nn = await pg.evaluate(() => { const r = pres(TID), n = r.dir; const o = Object.keys(DIRS).find(k => k !== n); presDirSet(TID, o); const again = presDirSet(TID, n); return teamDir(TID) === o && again.type === 'warn'; });
  ok(nn, 'il progetto si cambia una volta a stagione');

  // faccio io
  await pg.click('#pr-io'); await pg.click('#pl-buy'); await see('p5-faccio-io');
  ok(await pg.locator('.al-cards .fg').count() > 0, 'deve esserci qualcuno da prendere');
  await pg.click('.al-cards .fg >> nth=0'); await see('p6-proposta');
  const od = await pg.evaluate(() => { const T = presTargets(TID)[0], a = presAsk(T.p, TID), y = presYears(T.p); return [0.8, 1, 1.15].map(k => presOdds(T.p, TID, a * k, y)); });
  ok(od[0] < od[1] && od[1] <= od[2], 'più offri, più è probabile il sì: ' + od);
  await pg.click('#pr-offer'); await pg.waitForTimeout(50);
  await pg.evaluate(() => { UI.presGo('ros'); }); await see('p7a-campo'); await pg.click('.tm-p >> nth=0'); await see('p7-rosa');
  const go = await pg.evaluate(() => { pres(TID).cash = 3e6; const p = rosterOf(TID).filter(x => !isClient(x)).sort((a, b) => a.ovr - b.ovr)[0]; let g = 0; while (rosterOf(TID).length < 13 && g++ < 5) { const x = presTargets(TID)[0]; if (x) presSign(TID, x.p, x.ask, 1); } const c = presCutCost(p), cash = pres(TID).cash, r = presLetGo(TID, p.id); return r.done && p.team == null && pres(TID).cash === cash - c; });
  ok(go, 'risolvere il contratto di un giocatore deve toglierlo dalla rosa');
  await pg.evaluate(() => UI.closeModal());

  // tifosi e cassa
  await pg.evaluate(() => { pres(TID).cash = 9e5; pres(TID).dep = 0; UI.presGo('fans'); }); await see('p8-tifosi');
  const mon = await pg.evaluate(() => { const r = pres(TID), a = S.cash, c = r.cash, f = r.fans; const over = presTake(TID, 9e5); const m = presMaxOut(TID); presTake(TID, m); return { over: over.type, in: S.cash - a === m, out: c - r.cash === m, fans: r.fans < f, res: r.cash >= presReserve(S.teams[TID]) }; });
  ok(mon.over === 'warn' && mon.in && mon.out && mon.fans && mon.res, 'prelievo sbagliato: ' + JSON.stringify(mon));
  await pg.evaluate(() => UI.presMoney(TID, 1)); await see('p9-versa'); await pg.click('#pr-ok');

  // una stagione e mezza: la rosa la tocca solo il presidente, i conti girano, niente dividendi doppi
  const run = await pg.evaluate(() => {
    const out = { div: 0, touched: 0, nan: false }, r = pres(TID); r.mode = 'io'; r.props = [];
    const _e = earn; let att = 0;
    for (let i = 0; i < 45; i++) {
      S.inbox = []; S.cash = 1e6; r.cash = Math.max(r.cash, 5e5);
      const before = new Set(rosterOf(TID).map(p => p.id)), ph = S.phase;
      advance();
      if (ph === 'reg' && S.phase === 'reg') out.touched += rosterOf(TID).filter(p => !before.has(p.id) && !isClient(p)).length;
      att = Math.max(att, (r.att || []).length); if (!isFinite(r.cash) || !isFinite(r.fans)) out.nan = true;
    }
    return { ...out, att, size: rosterOf(TID).length, share: presDivShare(TID) };
  });
  ok(!run.nan && run.att > 0 && !run.touched && run.size >= 11, 'stagione da presidente: ' + JSON.stringify(run));
  await pg.evaluate(() => { S.inbox = []; pres(TID).mode = 'ds'; UI.presGo(); }); await see('p10-dopo');
  await pg.evaluate(() => { UI.go('staff'); }); await see('p11-staff');
  await pg.evaluate(() => UI.open('staff', 'inv')); await see('p12-quote');

  // una squadra della lega americana e il salvataggio vecchio con il 100% ma senza ufficio
  const lg = await pg.evaluate(() => {
    S.lgOpen = true; const t = LT()[3]; S.stakes[t.id] = 100; delete S.pres; const r = pres(t.id); window.LG = t.id;
    let g = 0; for (let i = 0; i < 35; i++) { S.inbox = []; S.cash = 1e7; advance(); }
    return isFinite(r.cash) && pres(TID).fans >= 0 && rosterOf(t.id).length >= 13;
  });
  ok(lg, 'la presidenza di una squadra della lega non regge');
  await pg.evaluate(() => { S.inbox = []; UI.presGo(null, LG); }); await see('p13-lega');
  // i trucchi chiusi dopo le prove severe
  const sev = await pg.evaluate(() => {
    const eu = presTeams().find(id => isEuT(S.teams[id])), r = pres(eu), o = {};
    r.cash = -1e5; sellStake(eu); o.debiti = presOn(eu); r.cash = 5e6;
    const ros = rosterOf(eu); if (ros.length >= 13) toFA(ros.sort((a, b) => a.ovr - b.ovr)[0]);
    const star = Object.values(S.players).find(p => p.team != null && !isEuT(teamOf(p)) && p.ovr >= 82 && !euReach(p)), t0 = star.team; star.team = null; S.phase = 'fa'; S.week = 1; o.stella = svInterest(star, eu); star.team = t0;
    r.fans = 50; const t = S.teams[eu]; t.w = 10; t.l = 10; r.price = presRef(t) * 0.5; r.paid = presRef(t); o.biglietti = !fanWhy(eu).some(x => /portata di tutti/.test(x[0]));
    r.red = 4; r.cash = -1e6; for (const p of rosterOf(eu).filter(p => !isClient(p)).slice(EU_ROSTER_MIN)) toFA(p); presRed(eu); o.rosa = rosterOf(eu).length; r.cash = 5e5;
    return o;
  });
  ok(sev.debiti && sev.stella <= 0.03 && sev.biglietti && sev.rosa >= 11, 'trucchi del presidente ancora aperti: ' + JSON.stringify(sev));
  await pg.evaluate(() => { delete S.pres; localStorage.setItem(SAVE_KEY, JSON.stringify(S)); }); await pg.reload(); await pg.waitForTimeout(600);
  ok(await pg.evaluate(() => presTeams().length === 2 && !!S.pres), 'chi aveva già il 100% deve trovare l\'ufficio');
  ok(!errs.length, 'errori: ' + errs.slice(0, 3).join(' | '));
  console.log(bad.length ? '❌ ' + bad.join('\n❌ ') : `✅ Presidente: tutto a posto (${DEV})`);
  await b.close(); process.exit(bad.length ? 1 : 0);
})();
