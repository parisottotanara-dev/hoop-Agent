// Prova lo staff del club: assumere, corsi, mandare via, effetti, e come finiscono le proposte senza risposta (con e senza direttore sportivo).
// Uso: node tools/test_staff_club.js [telefono] [cartella foto] (richiede Playwright)
const { chromium, devices } = require('playwright');
const DEV = process.argv[2] || 'iPhone SE', SHOTS = process.argv[3];
(async () => {
  const b = await chromium.launch(), pg = await (await b.newContext({ ...devices[DEV] })).newPage(), bad = [], errs = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  pg.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Staff'); await pg.click('form button'); await pg.waitForTimeout(800);
  const see = async n => {
    const w = await pg.evaluate(() => { const bad = []; for (const e of document.querySelectorAll('main *, #modal *, nav *')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('svg, .seen-chips, .pv-chips, .fg')) bad.push(e.className || e.tagName); } return bad.slice(0, 3); });
    ok(!w.length, n + ' esce dallo schermo: ' + w);
    if (SHOTS) { await pg.waitForTimeout(150); await pg.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: await pg.evaluate(() => document.getElementById('modal').classList.contains('hidden')) }); }
  };
  await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; window.toast = () => {}; UI.autoPo = true; S.lgOpen = true; for (const k of ['showWeek', 'showCup', 'openCup', 'showDraft', 'showAwards']) UI[k] = f => f && f();
    let g = 0; while ((S.phase === 'fa' || S.week < 3) && g++ < 14) { S.inbox = []; S.cash = 1e5; advance(); }
    S.inbox = []; S.cash = 1e6; window.TID = S.teams.find(t => t.abbr === 'NAP').id; S.stakes = { [TID]: 100 };
    const r = pres(TID); r.cash = 3e6; r.coach.k = 'lavagnetta'; UI.presGo('ros');
  });

  // assumere
  await pg.click('#ptab-coach'); await see('st1-staff');
  ok(await pg.locator('.st-row').count() === 5 && await pg.evaluate(() => !pres(TID).staff && clubStaff(TID, 'ds') === null), 'cinque posti, quattro liberi, e i salvataggi senza staff vanno bene');
  await pg.click('#st-ds'); await see('st2-candidati'); await pg.click('.st-hire >> nth=0'); await see('st3-assunto');
  const h = await pg.evaluate(() => { const s = clubStaff(TID, 'ds'); return { s: !!s, sal: s.sal, pay: staffPay(TID), c: staffCands(TID, 'ds').some(x => x.k === s.k) }; });
  ok(h.s && h.sal > 0 && h.pay === h.sal && !h.c, 'assunzione: ' + JSON.stringify(h));

  // valutazione = media delle voci (per l'allenatore la Tattica conta doppio), e lo stipendio la segue
  const calc = await pg.evaluate(() => { const all = Object.entries(CLUB_STAFF).flatMap(([r, l]) => l.map(d => [r, d.v])), t = S.teams[TID]; return { avg: all.every(([r, v]) => staffOvr(r, v) === Math.round((v[0] + v[1] + v[2]) / 3)), coach: COACHES.every(c => staffOvr('coach', c.v) === Math.round((2 * c.v[0] + c.v[1] + c.v[2]) / 4)), three: all.every(([, v]) => v.length === 3), sal: staffSal(t, [90, 90, 90]) > staffSal(t, [60, 60, 60]) }; });
  ok(Object.values(calc).every(Boolean), 'valutazione e stipendio seguono le voci: ' + JSON.stringify(calc));

  // corso: si sceglie la voce, si paga, una volta a stagione, e sale anche la valutazione
  const st = () => pg.evaluate(() => { const s = clubStaff(TID, 'ds'); return { cash: pres(TID).cash, v: s.v, o: staffOvr('ds', s.v), sal: s.sal, cost: courseCost(TID, 'ds') }; });
  const c0 = await st(); await pg.click('.st-up >> nth=2'); await see('st3b-corso'); await pg.click('#pr-ok'); const c1 = await st();
  ok(c1.cash === c0.cash - c0.cost && c1.v[2] === Math.min(95, c0.v[2] + 5) && c1.v[0] === c0.v[0] && c1.o > c0.o && c1.sal >= c0.sal && await pg.locator('.st-up').count() === 0, 'corso: ' + JSON.stringify([c0, c1]));
  await pg.click('#st-back'); await pg.click('#st-coach'); const b0 = await pg.evaluate(() => [presBoost(TID), staffOvr('coach', coachV(pres(TID)))]); await pg.click('.st-up >> nth=0'); await pg.click('#pr-ok');
  const b1 = await pg.evaluate(() => [presBoost(TID), staffOvr('coach', coachV(pres(TID)))]); ok(b1[0] > b0[0] && b1[1] > b0[1], 'corso dell\'allenatore: ' + b0 + ' / ' + b1);
  await see('st4-allenatore'); await pg.click('#st-back');

  // gli altri tre: ogni carattere ha un effetto vero
  for (const role of ['prep', 'med', 'mkt']) {
    await pg.click('#st-' + role); await pg.click('.st-hire >> nth=0'); await see('st5-' + role);
    ok(await pg.evaluate(x => clubFx(TID, x).length === 3 && CLUB_STAFF[x].every(d => { pres(TID).staff[x] = { k: d.k, sal: 5000 }; return clubFx(TID, x).length === 3 && clubFx(TID, x).every(t => !/NaN|undefined/.test(t)); }), role), role + ' deve avere effetti');
    await pg.click('#st-back');
  }
  const fx = await pg.evaluate(() => {
    const r = pres(TID), t = S.teams[TID], kid = rosterOf(TID).find(p => p.age <= 23) || rosterOf(TID)[0], g = () => { const a = kid.age, o = kid.ovr, p = kid.pot; kid.age = 20; kid.pot = o + 10; let n = 0; for (let i = 0; i < 4000; i++) n += staffGrow(kid); kid.age = a; kid.pot = p; return n / 4000; };
    r.staff = {}; const no = [g(), presFill(TID, null, 20).v, fanTarget(TID), staffCare(kid)];
    r.staff = { prep: { k: 'trampolino', v: [95, 95, 95], sal: 0 }, mkt: { k: 'slogan', v: [95, 95, 95], sal: 0 }, med: { k: 'borsafredda', v: [95, 95, 95], sal: 0 } };
    const odds = growOdds(TID, true), si = [g(), presFill(TID, null, 20).v, fanTarget(TID), staffCare(kid)];
    r.staff = {}; return { no, si, odds };
  });
  ok(fx.no[0] === 0 && Math.abs(fx.si[0] - fx.odds) < 0.04 && fx.si[1] > fx.no[1] && fx.si[2] >= fx.no[2] && fx.si[3] < 1 && fx.no[3] === 1, 'effetti: ' + JSON.stringify(fx));

  // proposte senza risposta: senza direttore sportivo cadono, e si racconta
  const lapse = who => pg.evaluate(who => {
    const r = pres(TID), out = []; r.mode = 'ds'; r.staff = who ? { ds: { k: who, v: [95, 80, 80], sal: 5000 } } : {}; r.cash = 3e6; S.teams[TID].budget = payroll(TID) + 3;
    for (const p of rosterOf(TID).filter(x => !isClient(x)).sort((a, b) => a.ovr - b.ovr).slice(0, Math.max(0, rosterOf(TID).length - 11))) toFA(p);
    r.props = []; r.log = []; r.logN = 0; const c = presTargets(TID).find(q => q.p.presNo !== S.season), x = { id: S.nextEv++, k: 'sign', pid: c.p.id, from: c.p.team, sal: c.ask, yrs: 2, say: '', exp: S.turn }; r.props = [x];
    const p = P(x.pid), n = S.news.length; propsWeek(TID);
    return { name: p.name, in: p.team === TID, left: r.props.includes(x), log: r.log[0], no: p.presNo === S.season, n: r.logN, todo: (presTodo(TID) || {}).t };
  }, who);
  const l0 = await lapse(null); ok(!l0.in && !l0.left && l0.log && l0.log.ok === -1 && l0.log.t.includes(l0.name) && l0.n === 1, 'senza nessuno la proposta cade e si racconta: ' + JSON.stringify(l0));
  await pg.evaluate(() => UI.presGo('mkt')); await see('st6-caduta'); ok(await pg.locator('#pr-log').count() === 1 && await pg.evaluate(() => pres(TID).logN === 0), 'il Mercato mostra com\'è finita');
  let yes = 0, no = 0; for (const who of ['primavera', 'doppione', 'bandiera', 'calcolatrice', 'primavera', 'doppione']) { const l = await lapse(who); ok(!l.left && l.log && l.log.by === who && (l.log.ok === 1) === l.in && (l.in || l.no), who + ': la decisione deve essere vera: ' + JSON.stringify(l)); l.in ? yes++ : no++; }
  ok(yes > 0, 'il direttore sportivo deve dire anche dei sì: ' + yes + '/' + no);
  await pg.evaluate(() => UI.presGo('mkt')); await see('st7-deciso');

  // offerte per chi è sul mercato: decide lui, ma mai per un tuo cliente
  const bids = await pg.evaluate(() => {
    const r = pres(TID), go = cli => {
      const p = rosterOf(TID).filter(x => !isClient(x) && x.presIn !== S.season).sort((a, b) => a.ovr - b.ovr)[0], to = euTeams().find(t => t.id !== TID); if (cli) { S.clients.push(p.id); p.agency = null; p.morale = 70; p.comm = 3; p.sponsors = p.sponsors || []; }
      while (rosterOf(TID).length <= presMin(TID)) { const f = Object.values(S.players).find(x => x.team == null && !x.retired && !x.school && !isClient(x)); f.team = TID; f.years = 1; f.salary = 0.1; }
      r.list = { [p.id]: { k: 'sell', no: [] } }; r.bids = [{ id: S.nextEv++, pid: p.id, to: to.id, k: 'sell', fee: 5000, exp: S.turn, up: 0 }]; r.log = []; bidsWeek(TID);
      return { gone: p.team === to.id, log: r.log[0] && r.log[0].t };
    };
    return { a: go(false), c: go(true) };
  });
  ok(bids.a.gone && !bids.c.gone && /decidi solo tu/.test(bids.c.log), 'offerte scadute: ' + JSON.stringify(bids));

  // in America: scambio senza risposta. Poi due stagioni intere e il salvataggio
  const us = await pg.evaluate(() => {
    const id = S.teams.find(t => !isEuT(t)).id; S.stakes = { [id]: 100 }; const r = pres(id); r.staff = { ds: { k: 'doppione', v: [95, 80, 80], sal: 5000 } }; r.cash = 5e7; let g = 0, x; const out = [];
    for (let k = 0; k < 12 && !out.some(o => o.did); k++) { r.props = []; g = 0; while (!(x = r.props.find(q => q.k === 'swap')) && g++ < 80) { r.props = []; presPropose(id); } if (!x) break; r.props = [x]; x.exp = S.turn; const p = P(x.pid), y = P(x.xid); propsWeek(id); out.push({ did: p.team === id && y.team === x.from, ok: r.log[0].ok }); }
    return out;
  });
  ok(us.length && us.every(o => o.did === (o.ok === 1)), 'scambio: ' + JSON.stringify(us));
  const year = await pg.evaluate(() => {
    const id = S.teams.find(t => t.abbr === 'NAP').id; S.stakes = { [id]: 100 }; const r = pres(id); r.cash = 5e6; r.mode = 'ds'; r.log = []; let seen = 0, props = 0, last = null;
    r.staff = {}; for (const k in STAFF_ROLES) r.staff[k] = { k: CLUB_STAFF[k][0].k, sal: 5000 };
    for (let i = 0; i < 60; i++) { S.inbox = []; S.cash = 1e6; S.over = false; const ids = r.props.map(x => x.id); r.log = []; advance(); const gone = ids.filter(q => !r.props.some(x => x.id === q)).length; if (gone > r.log.length) seen++; props += gone; }
    save(); return { silent: seen, props };
  });
  ok(year.props > 1 && year.silent === 0, 'nessuna proposta deve sparire in silenzio: ' + JSON.stringify(year));
  await pg.reload(); await pg.waitForTimeout(500); ok(await pg.evaluate(() => !!S && Object.keys(pres(Object.keys(S.stakes)[0]).staff).length === 4), 'lo staff deve restare nel salvataggio');
  // mandarlo via
  await pg.evaluate(() => { window.TID = +Object.keys(S.stakes)[0]; pres(TID).cash = 5e6; UI.presRole = 'med'; UI.presGo('coach', TID); }); await pg.click('#st-fire'); await pg.click('#pr-ok');
  ok(await pg.evaluate(() => clubStaff(TID, 'med') === null), 'mandato via');
  console.log(`staff del club (${DEV}): ${bad.length || errs.length ? 'ERRORI\n' + [...bad, ...errs].join('\n') : 'nessun errore'} · ${year.props} proposte in due stagioni`);
  await b.close(); process.exit(bad.length || errs.length ? 1 : 0);
})();
