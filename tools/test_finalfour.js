// Prova la Final Four europea da guardare e i playoff nascosti finché la lega è chiusa.
// Uso: node tools/test_finalfour.js [telefono] [cartella foto] (richiede Playwright)
// Controlla: con la lega chiusa niente schermata dei playoff né serata del Draft, "Fine stagione" ed "Estate" al posto
// di Playoff e Draft; a fine stagione si apre la Final Four con semifinali e finale, la diretta finisce con lo stesso
// punteggio della partita, "Solo il risultato", il campione, "Rivedi" dalla Lega, l'interruttore nelle Impostazioni.
const { chromium, devices } = require('playwright');
const DEV = process.argv[2] || 'iPhone SE', SHOTS = process.argv[3];
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ ...devices[DEV] })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Coppa'); await pg.click('form button');
  await pg.waitForTimeout(1200);
  const bad = [], ok = (c, msg) => { if (!c) bad.push(msg); };
  const wide = () => pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  const shot = async n => { if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${n}.png` }); };

  // fino all'ultima settimana di stagione, con il veterano in una squadra della Coppa
  await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; window.toast = () => {}; UI.showWeek = f => f && f();
    let g = 0;
    while (S.phase === 'fa' && g++ < 10) { S.inbox = []; advance(); }
    const vet = clients().find(p => teamOf(p) && isEuT(teamOf(p)));
    const top = cupStandings()[0];
    if (vet && vet.team !== top) { const old = vet.team; vet.team = top; S.teams[old].roster = (S.teams[old].roster || []).filter(id => id !== vet.id); }
    while (S.phase === 'reg' && S.week < REG_WEEKS && g++ < 40) { S.inbox = []; advance(); }
    S.inbox = []; UI.render();
  });
  // l'ultima settimana: si apre la Final Four
  await pg.evaluate(() => advance());
  await pg.waitForTimeout(400);
  ok(await pg.locator('#poview .po-title').first().textContent() === 'Final Four', 'a fine stagione deve aprirsi la Final Four');
  ok(await pg.locator('#cup-w0').count() === 1, 'manca "Guarda in diretta" per la prima semifinale');
  ok(await pg.locator('#poview.cup-mode').count() === 1, 'la Final Four deve avere il suo sfondo, diverso dai playoff');
  ok(await pg.getByText('tra le vincenti delle semifinali').count() === 1, 'la finale non deve dire chi gioca prima delle semifinali');
  ok(!(await wide()), 'la Final Four esce dallo schermo');
  await shot('ff1-inizio');

  // prima semifinale in diretta, poi "Vai alla fine": il punteggio deve essere quello vero
  await pg.click('#cup-w0'); await pg.waitForTimeout(1500);
  await shot('ff2-diretta');
  ok(!(await wide()), 'la diretta esce dallo schermo');
  await pg.click('#pl-end'); await pg.waitForTimeout(300);
  const r1 = await pg.evaluate(() => ({ hs: +document.getElementById('pl-hs').textContent, as: +document.getElementById('pl-as').textContent, g: S.cup.ff.semis[0] }));
  ok(r1.hs === r1.g.sa && r1.as === r1.g.sb, `la diretta finisce ${r1.hs}-${r1.as} ma la partita è ${r1.g.sa}-${r1.g.sb}`);
  ok(r1.g.sa >= 60 && r1.g.sa <= 110 && r1.g.sb >= 60 && r1.g.sb <= 110, 'punteggi da partita europea: ' + r1.g.sa + '-' + r1.g.sb);
  await shot('ff3-fine-diretta');
  await pg.getByText('Torna alla Final Four').click(); await pg.waitForTimeout(200);
  // seconda semifinale: solo il risultato
  await pg.getByText('Solo il risultato').click(); await pg.waitForTimeout(200);
  ok(await pg.locator('#cup-w2').count() === 1, 'dopo le semifinali deve potersi guardare la finale');
  await shot('ff4-finale-pronta');
  await pg.click('#cup-w2'); await pg.waitForTimeout(800); await pg.click('#pl-end'); await pg.waitForTimeout(300);
  ok(await pg.getByText("campione d'Europa!").count() > 0, 'alla fine della finale va detto chi è campione');
  await pg.getByText('Torna alla Final Four').click(); await pg.waitForTimeout(200);
  await pg.click('#cup-end'); await pg.waitForTimeout(300);
  ok(await pg.locator('#cup-go').isVisible(), 'dopo la Final Four deve arrivare la festa del campione');
  await shot('ff5-campione');
  await pg.click('#cup-go'); await pg.waitForTimeout(300);

  // Rivedi dalla Lega, prima dell'estate
  await pg.evaluate(() => { UI.go('league'); UI.open('league', 'eu'); UI.euTab = 'CUP'; UI.render(); });
  ok(await pg.locator('#cup-again').count() === 1, 'nella Coppa serve "Rivedi la Final Four"');
  await pg.click('#cup-again'); await pg.waitForTimeout(200);
  ok(await pg.locator('#poview button', { hasText: 'Rivedi' }).count() >= 1, 'rivedendola le partite si possono riguardare');
  await shot('ff7-rivedi');
  await pg.evaluate(() => { UI.cupEnd(); UI.go('home'); });

  // lega chiusa: niente playoff né Draft
  const h = await pg.evaluate(() => ({ open: lgOpen(), phase: S.phase, adv: document.getElementById('t-adv') && document.getElementById('t-adv').textContent,
    banner: document.querySelectorAll('.po-banner').length, lbl: phaseLabel() }));
  ok(!h.open, 'la lega doveva essere ancora chiusa');
  ok(h.phase === 'po' && h.lbl === 'Fine stagione', 'con la lega chiusa la fase si chiama Fine stagione: ' + h.lbl);
  ok(!/playoff/i.test(h.adv || ''), 'il pulsante non deve parlare di playoff: ' + h.adv);
  ok(h.banner === 0, 'in Home non deve esserci il riquadro dei playoff');
  await pg.evaluate(() => { UI.go('league'); });
  ok(await pg.locator('.po-banner').count() === 0, 'nella Lega non deve esserci il riquadro dei playoff');
  await shot('ff6-lega');
  await pg.evaluate(() => { UI.go('home'); S.inbox = []; advance(); });
  await pg.waitForTimeout(900);
  const d = await pg.evaluate(() => ({ phase: S.phase, po: !document.getElementById('poview') || document.getElementById('poview').hidden, lbl: phaseLabel() }));
  ok(d.phase === 'draft' && d.lbl === 'Estate', 'dopo la fine stagione viene l\'Estate: ' + d.phase + ' ' + d.lbl);
  ok(d.po, 'la schermata dei playoff non deve aprirsi con la lega chiusa');
  let drafted = false;
  await pg.evaluate(() => { window.__dn = 0; const r = UI.showDraft.bind(UI); UI.showDraft = f => { window.__dn++; r(f); }; S.inbox = []; advance(); });
  await pg.waitForTimeout(900);
  drafted = await pg.evaluate(() => window.__dn);
  ok(!drafted, 'la serata del Draft non deve aprirsi con la lega chiusa');
  ok(await pg.evaluate(() => S.phase) === 'fa', 'dopo l\'estate si torna al mercato');

  // Impostazioni: interruttore e riepilogo veloce
  await pg.evaluate(() => { UI.go('home'); UI.settingsModal(); });
  ok(await pg.locator('#set-cup').isChecked(), 'la Final Four da guardare deve essere accesa all\'inizio');
  await shot('ff8-impostazioni');
  await pg.click('label[for=set-cup]'); await pg.waitForTimeout(100);
  const off = await pg.evaluate(() => {
    UI.closeModal(); let used = '';
    const o = UI.openCup.bind(UI), c = UI.showCup.bind(UI);
    UI.openCup = f => { used = 'diretta'; o(f); }; UI.showCup = f => { used = used || 'riepilogo'; c(f); };
    let g = 0; while (!(S.phase === 'reg' && S.week === REG_WEEKS) && g++ < 60) { S.inbox = []; advance(); }
    S.inbox = []; advance();
    return { w: S.watchCup, used };
  });
  ok(off.w === false && off.used === 'riepilogo', 'spenta, la Final Four deve mostrare solo il riepilogo: ' + JSON.stringify(off));

  // salvataggio vecchio: Final Four senza partite registrate
  const old = await pg.evaluate(() => { delete S.watchCup; for (const g of [...S.cup.ff.semis, S.cup.ff.fin]) delete g.G; let u = ''; const c = UI.showCup.bind(UI); UI.showCup = f => { u = 'riepilogo'; c(f); }; UI.openCup(null); return u; });
  ok(old === 'riepilogo', 'un salvataggio vecchio deve mostrare il riepilogo');

  ok(!errs.length, 'errori: ' + errs.join(' | '));
  console.log(bad.length ? 'PROBLEMI:\n- ' + bad.join('\n- ') : 'Tutto ok: Final Four da guardare, playoff e Draft nascosti con la lega chiusa');
  await b.close(); process.exit(bad.length ? 1 : 0);
})();
