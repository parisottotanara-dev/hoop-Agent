// Prova i due lati del gioco, procuratore e presidente: interruttore, offerta a un proprio cliente, tifosi, mandarlo via.
// Uso: node tools/test_interruttore.js [telefono] [cartella foto] (richiede Playwright)
const { chromium, devices } = require('playwright');
const DEV = process.argv[2] || 'iPhone 15', SHOTS = process.argv[3];
(async () => {
  const b = await chromium.launch(), pg = await (await b.newContext({ ...devices[DEV] })).newPage();
  const errs = [], bad = []; pg.on('pageerror', e => errs.push(e.message));
  const ok = (c, m) => { if (!c) bad.push(m); };
  const see = async n => {
    const w = await pg.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); ok(w[0] <= w[1], `${n}: esce dallo schermo ${w}`);
    const cut = await pg.evaluate(() => [...document.querySelectorAll('.hat button, nav.tabs button span:not(.badge)')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)); ok(!cut.length, `${n}: scritte tagliate ${cut}`);
    if (SHOTS) { await pg.waitForTimeout(150); await pg.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true }); }
  };
  await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Prova'); await pg.click('form button'); await pg.waitForTimeout(500);
  await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; window.toast = () => {}; UI.autoPo = true; for (const k of ['showWeek', 'showCup', 'openCup', 'showDraft', 'showAwards']) UI[k] = f => f && f();
    S.inbox = []; UI.go('home');
  });
  ok(!await pg.locator('.hat').count(), 'senza una squadra l\'interruttore non deve esserci');
  await pg.evaluate(() => {
    window.TID = S.teams.find(t => t.abbr === 'NAP').id; S.stakes = { [TID]: 100 }; const r = pres(TID); r.cash = 4e6; r.mode = 'io';
    // due posti in rosa e due clienti: uno svincolato e uno in un altro club europeo
    for (const p of rosterOf(TID).filter(x => !isClient(x)).sort((a, b) => a.ovr - b.ovr).slice(0, 4)) if (rosterOf(TID).length > 9) toFA(p);
    const [a, c] = Object.values(S.players).filter(p => p.team != null && p.team !== TID && isEuT(teamOf(p)) && !isClient(p) && p.ovr >= 62 && p.ovr <= 68 && p.age < 28).slice(0, 2);
    for (const p of [a, c]) { S.clients.push(p.id); p.agency = null; p.comm = 3; p.morale = 70; p.sponsors = []; p.pref = 'citta'; p.euLoyal = false; }
    toFA(a); c.years = 1; window.A = a.id; window.C = c.id; UI.go('home');
  });
  await see('i1-procuratore');
  await pg.click('#hat-pr'); await see('i2-squadra');
  ok(await pg.evaluate(() => document.body.classList.contains('pz') && document.getElementById('t-cash2').textContent === fmtM(presRoom(TID))), 'da presidente si vede lo spazio salariale');
  for (const k of ['mkt', 'coach', 'hall', 'fans']) { await pg.click('#ptab-' + k); await see('i3-' + k); }
  await pg.click('#hat-ag'); ok(await pg.evaluate(() => UI.tab === 'home' && !document.body.classList.contains('pz')), 'l\'interruttore deve riportare al procuratore');
  await pg.evaluate(() => UI.go('staff')); ok(!await pg.getByText('Ufficio del presidente').count(), 'l\'ufficio non sta più nello Staff');

  // offerta al cliente
  await pg.click('#hat-pr'); await pg.click('#ptab-mkt'); await pg.click('#pl-cli'); await see('i4-clienti');
  await pg.evaluate(() => UI.presCli(A, TID)); await pg.waitForTimeout(50); await see('i5-offerta');
  const od = await pg.evaluate(() => { const p = P(A), a = presAsk(p, TID), y = presYears(p); return [0.6, 0.8, 1, 1.3].map(k => presOdds(p, TID, a * k, y)); });
  ok(od.every((v, i) => !i || v >= od[i - 1]) && od[0] < 0.2, 'più offri, più è probabile il sì: ' + od);
  const s0 = await pg.textContent('#pr-odds'); await pg.click('.stepper button >> nth=0'); await pg.click('.stepper button >> nth=0'); await pg.waitForTimeout(50);
  ok(await pg.textContent('#pr-odds') !== s0, 'la probabilità deve cambiare con la cifra');
  const no = await pg.evaluate(() => {
    const c = Math.random; Math.random = () => 0.999; const p = P(A), m = p.morale, b = presBase(p, TID), a0 = presTalk(TID, p).ask, o = rs(b * 0.9, TID), r = presCliOffer(TID, A, o, 2), t = presTalk(TID, p), m1 = p.morale, same = presCliOffer(TID, A, o, 2), pat = t.pat, giu = t.ask <= a0 && t.ask > o;
    t.pat = 1; t.ask = r2(t.last + 0.2); const e = presCliOffer(TID, A, r2(t.last + 0.05), 2); Math.random = c;
    return { giu: p.morale < m && m1 === m, casa: p.team, r: r.talk && giu, same: same.type === 'warn' && t.pat <= pat, fine: e.type, again: presCliOffer(TID, A, 1, 2).type };
  });
  ok(no.giu && no.casa == null && no.r && no.same && no.fine === 'bad' && no.again === 'warn', 'rilancio, poi se la trattativa salta il rapporto cala e bisogna aspettare: ' + JSON.stringify(no));
  const yes = await pg.evaluate(() => {
    const c = Math.random; Math.random = () => 0.0001; const p = P(A), r = pres(TID); p.presT = null; p.presNoN = 0; p.morale = 70; S.teams[TID].budget = 6; r.cash = 4e6; const f = r.fans, cash = r.cash, mv = marketValue(p, TID);
    const o = presCliOffer(TID, A, mv * 2.2, 2); Math.random = c;
    return { o: o.type, casa: p.team === TID, comm: Math.abs(weeklyComm(p) - p.salary * 1e6 * 0.03 / 30) < 1, fans: r.fans < f - 4, over: p.over && p.over.v > 0, why: fanWhy(TID).some(x => /gonfiati/.test(x[0])), cassa: r.cash <= cash };
  });
  ok(yes.o === 'good' && yes.casa && yes.comm && yes.fans && yes.over && yes.why && yes.cassa, 'cliente strapagato: commissione piena e tifosi arrabbiati: ' + JSON.stringify(yes));
  await pg.evaluate(() => UI.presCli(C, TID)); await pg.waitForTimeout(50); await see('i6-altro-club');
  const cl = await pg.evaluate(() => { const p = P(C), r = pres(TID), a = presTalk(TID, p).ask, cash = r.cash, b = xferAmt(p, TID, a), room = presRoom(TID); const o = presCliOffer(TID, C, a, presYears(p)); return { o: o.type, ok: p.team === TID && Math.abs(p.salary - a) < 0.001 && Math.abs(cash - b - r.cash) < 1500, a, room }; });
  ok(cl.o === 'good' && cl.ok, 'se accetti la sua richiesta firma sempre, e paghi solo lo stipendio: ' + JSON.stringify(cl));
  await pg.evaluate(() => UI.player(C)); ok(await pg.locator('#t-pres').count() === 1 && !await pg.locator('#t-mkt').count(), 'nella scheda del cliente si decide da presidente'); await pg.evaluate(() => UI.closeModal());

  // mandarlo via
  const out = await pg.evaluate(() => {
    const p = P(C); p.presIn = null; p.presOut = null; p.morale = 90; p.salary = Math.min(p.salary, marketValue(p, TID)); p.years = 2; for (const t of euTeams()) if (t.id !== TID) t.budget += 4;
    for (const t of euTeams().filter(t => t.id !== TID).slice(0, 40)) { const l = rosterOf(t.id).filter(x => !isClient(x)).sort((a, b) => a.ovr - b.ovr); if (l.length >= 13) toFA(l[0]); }
    while (rosterOf(TID).length <= presMin(TID)) Object.values(S.players).filter(q => q.team == null && !q.school && !q.retired && !isClient(q) && q.ovr < 60)[0].team = TID;
    const f = [1, 0.3, 0, -1, null].map(x => presSendHit(p, x)); pres(TID).cash = 2e6; pres(TID).clauseS = S.season; const l = presList(TID, C, 'sell'); let g = 0; while ((pres(TID).bids || []).filter(b => b.pid === C).length < 2 && g++ < 60) presMarketWeek(TID); return { n: pres(TID).bids.filter(b => b.pid === C).length, f, l: l.msg };
  });
  ok(out.n > 1 && out.f.every((v, i) => v > 0 && (!i || v > out.f[i - 1])), 'il danno deve crescere se la squadra non gli piace: ' + JSON.stringify(out));
  await pg.evaluate(() => UI.presOut(C)); await see('i7-via'); await pg.evaluate(() => UI.presGo('mkt')); await see('i7b-offerte');
  const o1 = await pg.evaluate(() => { window.O = pres(TID).bids[0]; return { m: P(C).morale, cash: pres(TID).cash }; });
  await pg.click('.pr-bid .pr-yes >> nth=0');
  ok(await pg.evaluate(o => P(C).team === O.to && pres(TID).cash === o.cash + O.fee && P(C).morale < o.m, o1), 'mandarlo via: squadra nuova, rapporto giù');
  ok(await pg.evaluate(() => /mandato via/.test(presCliWhy(P(C), TID))), 'chi è stato mandato via non torna subito');
  const free = await pg.evaluate(() => { const p = P(A), m = p.morale; const x = Object.values(S.players).filter(q => q.team == null && !q.school && !q.retired && !isClient(q) && q.ovr < 60).slice(0, 2); for (const q of x) q.team = TID; pres(TID).cash = 9e6; const r = presSend(TID, A, null); return { r: r.done, via: p.team == null, giu: m - p.morale }; });
  ok(free.r && free.via && free.giu >= 20, 'lasciarlo libero è il danno più grande: ' + JSON.stringify(free));

  // con la cassa in rosso il club non paga la commissione, e i debiti fanno partire anche i tuoi clienti
  const red = await pg.evaluate(() => { const p = P(A); if (!isClient(p)) S.clients.push(p.id); p.team = TID; p.salary = 3; p.years = 2; const r = pres(TID); r.cash = -5e5; const c = weeklyComm(p); r.red = 4; presRed(TID); return { c, via: p.team == null }; });
  ok(red.c === 0 && red.via, 'debiti: niente commissione e il più pagato parte: ' + JSON.stringify(red));
  // stagione intera, salvataggio e vendita della squadra
  const run = await pg.evaluate(() => { for (let i = 0; i < 32; i++) { S.inbox = []; S.cash = 1e6; pres(TID).cash = Math.max(5e5, pres(TID).cash); advance(); } S.inbox = []; save(); return isFinite(pres(TID).cash) && isFinite(S.cash); });
  ok(run, 'una stagione intera deve reggere');
  await pg.reload(); await pg.waitForTimeout(500);
  ok(await pg.locator('.hat').count() === 1, 'dopo la ricarica l\'interruttore resta');
  await pg.evaluate(() => { window.TID = presTeams()[0]; UI.presGo('mkt'); sellStake(TID); UI.render(); });
  ok(await pg.evaluate(() => UI.tab === 'staff' && !document.querySelector('.hat') && !document.body.classList.contains('pz')), 'venduta la squadra si torna procuratore');
  ok(!errs.length, 'errori: ' + errs.slice(0, 3).join(' | '));
  console.log(bad.length ? '❌ ' + bad.join('\n❌ ') : `✅ Procuratore e presidente: tutto a posto (${DEV})`);
  await b.close(); process.exit(bad.length ? 1 : 0);
})();
