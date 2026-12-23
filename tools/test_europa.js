// Prova l'Europa e la Mappa dei clienti. Uso: node tools/test_europa.js [telefono] (richiede Playwright)
// Controlla: partenza in Europa con la lega chiusa, cinque campionati da 12, giocatori della lega che non rispondono,
// stagione con Coppa e Final Four, porta della lega che si apre, mappa (mondo, Europa, Stati Uniti, origini),
// classifiche europee nella Lega e niente che esca dallo schermo.
const { chromium, devices } = require('playwright');
const DEV = process.argv[2] || 'iPhone SE';
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ ...devices[DEV] })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Europa'); await pg.click('form button');
  await pg.waitForTimeout(1200);
  const bad = [];
  const ok = (c, msg) => { if (!c) bad.push(msg); };
  const wide = () => pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);

  // 1. la partenza
  const a = await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; window.toast = () => {};
    const eu = euTeams(), byLg = EU_LEAGUES.map(([lg]) => euTeams(lg).length);
    const lgPlayer = Object.values(S.players).find(p => p.team != null && !isEuT(teamOf(p)) && p.ovr < 70);
    const euFa = Object.values(S.players).find(p => p.team == null && !p.school && inEu(p) && p.ovr <= 62 && openChance(p) > 0);
    return { open: lgOpen(), eu: eu.length, byLg, vet: clients().some(p => teamOf(p) && isEuT(teamOf(p))), kid: clients().some(p => p.school && isEuYouth(p)),
      lockedChance: openChance(lgPlayer), lockMsg: startTalk(lgPlayer.id).msg, euOk: !!euFa, euSal: Math.max(...eu.flatMap(t => rosterOf(t.id).map(p => p.salary))), euLow: (a => a.filter(p => p.salary < MIN_SAL).length / a.length)(eu.flatMap(t => rosterOf(t.id))) };
  });
  ok(!a.open, 'la lega americana dovrebbe essere chiusa all\'inizio');
  ok(a.eu === 60 && a.byLg.every(n => n === 12), 'servono 5 campionati da 12 squadre: ' + a.byLg);
  ok(a.vet && a.kid, 'i due clienti iniziali devono essere in Europa');
  ok(a.lockedChance === 0 && /Europa/.test(a.lockMsg), 'un giocatore della lega non deve rispondere: ' + a.lockMsg);
  ok(a.euOk, 'serve almeno uno svincolato europeo disponibile');
  // dal 22/12/2026 i campioni in Europa possono arrivare a 5 milioni, tutti gli altri restano sotto il minimo della lega
  ok(a.euSal <= 5 && a.euLow >= 0.95, 'in Europa massimo 5 milioni, e quasi tutti sotto il minimo della lega: ' + a.euSal + ' ' + a.euLow);

  // 2. Mercato con il filtro dei paesi e la nota sulla lega chiusa
  await pg.evaluate(() => { UI.go('market'); UI.open('market', 'fa'); });
  ok(await pg.locator('#f-zone').count() === 1, 'manca il filtro dei paesi nel Mercato');
  ok(await pg.getByText('Lega americana (chiusa)').count() > 0, 'il filtro deve dire che la lega è chiusa');
  ok(!(await wide()), 'il Mercato esce dallo schermo');

  // 3. una stagione: campionati, Coppa, Final Four
  const s = await pg.evaluate(() => {
    UI.showWeek = f => f && f(); UI.showDraft = f => f && f(); UI.autoPo = true;
    let shown = false; const real = UI.showCup.bind(UI);
    UI.showCup = f => { shown = true; real(f); document.getElementById('cup-go').click(); };
    UI.openCup = f => UI.showCup(f); // la Final Four da guardare la prova tools/test_finalfour.js
    // un cliente in un club di Coppa, così la serata si vede di sicuro
    let g = 0;
    while (S.phase === 'fa' && g++ < 10) { for (const e of [...S.inbox]) resolveEvent(e.id, 0); S.inbox = []; advance(); }
    const cupT = S.cup.teams.length, w = euTeams().map(t => t.w + t.l);
    while (S.phase === 'reg' && g++ < 40) { for (const e of [...S.inbox]) resolveEvent(e.id, 0); S.inbox = []; advance(); }
    return { cupT, shown, games: euTeams().map(t => t.w + t.l), champ: S.cup && S.cup.champ != null, hist: (S.euHist || []).length, ff: !!(S.cup && S.cup.ff), phase: S.phase, lg: LT().map(t => t.w + t.l) };
  });
  ok(s.cupT === 16, 'la Coppa deve avere 16 squadre: ' + s.cupT);
  ok(s.games.every(n => n === 24), 'ogni squadra europea gioca 24 partite di campionato: ' + [...new Set(s.games)]);
  ok(s.lg.every(n => n === 82), 'nella lega si giocano 82 partite: ' + [...new Set(s.lg)]);
  ok(s.champ && s.ff && s.hist === 1, 'a fine stagione servono campione d\'Europa, Final Four e albo d\'oro');
  ok(s.phase === 'po', 'dopo la stagione regolare tocca ai playoff: ' + s.phase);

  // 4. Lega: casella Europa con classifiche, Coppa e albo d'oro
  for (const tab of ['CUP', 'ESP', 'ITA', 'HIST']) {
    await pg.evaluate(t => { UI.closeModal(); UI.go('league'); UI.open('league', 'eu'); UI.euTab = t; UI.render(); }, tab);
    ok(!(await wide()), `Lega Europa (${tab}) esce dallo schermo`);
  }
  ok(await pg.getByText('Coppa d\'Europa:').count() > 0, 'l\'albo d\'oro deve mostrare la Coppa');

  // 5. la porta della lega si apre con la reputazione
  const d = await pg.evaluate(() => { S.rep = LEAGUE_REP + 1; checkLeagueDoor(); return { open: lgOpen(), unl: !!(S.unl && S.unl.lega) || (S.unlNew || []).includes('lega') }; });
  ok(d.open, 'con la reputazione giusta la lega deve aprirsi');

  // 6. Mappa dei clienti: clienti finti in posti diversi
  await pg.evaluate(() => {
    const add = p => { if (p && !isClient(p)) { S.clients.push(p.id); p.agency = null; p.comm = 3; } };
    const free = Object.values(S.players).filter(p => !p.retired && !isClient(p) && p.team != null);
    add(free.find(p => teamOf(p).city === 'Los Angeles')); add(free.find(p => teamOf(p).city === 'Toronto'));
    for (const lg of ['ITA', 'ESP', 'GRC']) add(free.find(p => isEuT(teamOf(p)) && teamOf(p).lg === lg));
    S.staff.office = 3; UI.go('clients'); UI.open('clients', 'map');
  });
  await pg.waitForTimeout(500);
  const m = await pg.evaluate(() => ({ paths: document.querySelectorAll('#mp-svg path').length, badges: document.querySelectorAll('#mp-svg .mp-b').length,
    colored: document.querySelectorAll('#mp-svg path.has').length }));
  ok(m.paths > 150 && m.badges >= 3 && m.colored >= 4, 'mappa del mondo incompleta: ' + JSON.stringify(m));
  ok(!(await wide()), 'la mappa esce dallo schermo');
  // tocco sull'Italia: si ingrandisce e mostra la lista
  const box = await pg.evaluate(() => { const el = document.querySelector('#mp-svg path[data-k="ITA"]'); el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await pg.mouse.click(box[0], box[1]); await pg.waitForTimeout(600);
  const it = await pg.evaluate(() => ({ sel: UI.mapSel, h: (document.querySelector('.mp-list h3') || {}).textContent || '', vb: document.getElementById('mp-svg').getAttribute('viewBox') }));
  ok(it.sel === 'ITA' && /Italia/.test(it.h), 'toccando l\'Italia deve aprirsi la sua lista: ' + JSON.stringify(it));
  ok(+it.vb.split(' ')[2] < 300, 'toccando l\'Italia la mappa deve ingrandirsi: ' + it.vb);
  // dalla lista si apre la scheda del giocatore
  await pg.locator('.mp-list .mp-row').first().click(); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => !document.getElementById('modal').classList.contains('hidden')), 'toccando un nome deve aprirsi la scheda');
  await pg.evaluate(() => UI.closeModal());
  // Stati Uniti: dal mondo si passa agli Stati
  const us = await pg.evaluate(() => { UI.mapSetView('W'); UI.mapPick('USA'); return { view: UI.mapView, n: document.querySelectorAll('#mp-svg path').length, ca: !!document.querySelector('#mp-svg path.has[data-k="California"]') }; });
  ok(us.view === 'US' && us.n >= 50 && us.ca, 'la mappa degli Stati Uniti non va: ' + JSON.stringify(us));
  ok(!(await wide()), 'la mappa degli Stati Uniti esce dallo schermo');
  // origini
  const fr = await pg.evaluate(() => { UI.mapSetMode('from'); return { view: UI.mapView, has: document.querySelectorAll('#mp-svg path.has').length }; });
  ok(fr.view !== 'US' && fr.has >= 1, 'la mappa delle origini non va: ' + JSON.stringify(fr));
  await pg.evaluate(() => UI.mapSetView('EU'));
  ok(!(await wide()), 'la mappa dell\'Europa esce dallo schermo');

  console.log(DEV, '· problemi:', bad.length ? bad : 'nessuno');
  console.log('errori JS:', errs.slice(0, 6));
  await b.close();
  process.exitCode = bad.length || errs.length ? 1 : 0;
})();
