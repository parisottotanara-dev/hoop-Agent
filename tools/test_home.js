// La home a caselle: porta dappertutto, sta in uno schermo, le scritte non sono tagliate, il telefono dice cosa c'è da fare.
// node tools/test_home.js [telefono] [cartella foto]
const { chromium, devices } = require('playwright');
const path = require('path'), dev = process.argv[2] || 'iPhone 15', out = process.argv[3];
(async () => {
  const b = await chromium.launch(), pg = await (await b.newContext({ ...devices[dev] })).newPage(), bad = [], ok = (c, m) => { if (!c) bad.push(m); };
  pg.setDefaultTimeout(5000); pg.on('pageerror', e => bad.push('errore: ' + e.message)); await pg.route('**gc.zgo.at**', r => r.abort());
  const shot = async n => { if (out) { await pg.evaluate(() => hideToast()); await pg.waitForTimeout(400); await pg.screenshot({ path: path.join(out, `${n}-${dev.replace(/ /g, '')}.png`) }); } };
  // fuori dai bordi, scritte importanti tagliate, caselle schiacciate, cose coperte dalla barra in fondo
  const look = (n, one = true) => pg.evaluate(([n, one]) => {
    const e = [], q = s => [...document.querySelectorAll(s)];
    if (document.documentElement.scrollWidth > innerWidth) e.push('esce dai bordi');
    if (one && document.documentElement.scrollHeight > innerHeight + 1) e.push('non sta in uno schermo: ' + document.documentElement.scrollHeight + ' su ' + innerHeight);
    for (const x of q('.hm-l b, .hm-n b, .hm-n small, .hm-bar #t-adv, .hm-hero .hero-txt h1')) if (x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline') e.push('scritta tagliata: ' + x.textContent);
    for (const x of q('.hm-n')) if (x.getBoundingClientRect().height < 30) e.push('notifica troppo bassa');
    for (const x of q('.hm-v svg')) if (x.getBoundingClientRect().height < 48) e.push('viso troppo piccolo: ' + x.getBoundingClientRect().height);
    for (const x of q('.hm-o')) if (x.getBoundingClientRect().height < 30) e.push('oggetto troppo piccolo');
    return e.map(x => n + ': ' + x);
  }, [n, one]).then(r => bad.push(...r));
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Agenzia dal nome lungo'); await pg.click('form button'); await pg.waitForTimeout(900);
  await pg.evaluate(() => { Tutorial.end(); S.missionsDone = true; UI.showWeek = UI.showCup = UI.showDraft = UI.openCup = UI.showAwards = UI.showAllStar = a => a && a(); UI.autoPo = true; });
  await pg.evaluate(() => UI.go('home')); await look('inizio'); await shot('1-inizio');
  // ogni casella porta al suo posto e da lì si torna
  for (const [id, tab] of [['tab-clients', 'clients'], ['tab-week', 'week'], ['tab-market', 'market'], ['tab-league', 'league'], ['tab-staff', 'staff']]) {
    await pg.click('#' + id); ok(await pg.evaluate(t => UI.tab === t, tab), id + ' non porta a ' + tab);
    ok(await pg.locator('nav.tabs').isVisible() && await pg.locator('#t-adv').isVisible(), tab + ': mancano le schede o il pulsante per andare avanti');
    // tutto come la home: barra in fondo sempre in vista, ogni casella col suo oggetto o le sue figurine, niente schiacciato
    const [top, low] = await pg.evaluate(() => { const r = document.querySelector('.in-bar').getBoundingClientRect(); return [r.top, r.bottom]; });
    ok(Math.abs(low - await pg.evaluate(() => innerHeight)) < 1 && top > 300, tab + ': la barra non sta in fondo');
    ok(await pg.evaluate(() => [...document.querySelectorAll('.hm-t.in .hm-a')].every(a => a.querySelector('.hm-o, .hm-f') && !a.innerHTML.includes('undefined'))), tab + ': una casella è senza oggetto');
    await look(tab, false);
    if (tab === 'week') { ok(await pg.locator('#tab-home.on').count() === 1, 'in Settimana la scheda accesa è Home'); await shot('2-settimana'); }
    await pg.click('#tab-home'); ok(await pg.locator('nav.tabs').count() === 0, 'in home non ci sono le schede');
  }
  await pg.click('#t-goals'); ok(await pg.locator('#modal .goals').first().isVisible(), 'Obiettivi non si apre'); await pg.evaluate(() => UI.closeModal());
  await pg.click('#t-gear'); ok(await pg.locator('.settings').isVisible(), 'Impostazioni non si aprono'); await pg.evaluate(() => UI.closeModal());
  // un imprevisto: la home lo dice, il pulsante porta a decidere, dopo la scelta l'esito resta lì
  await pg.evaluate(() => { S.inbox = []; S.evDone = []; createEvent(EVENTS.find(e => e.id === 'osservatore'), null); UI.go('home'); });
  ok(/Imprevisto/.test(await pg.locator('#tab-week').innerText()) && await pg.locator('#tab-week .hm-pip').innerText() === '1', 'il telefono non segnala l\'imprevisto'); await look('imprevisto'); await shot('3-imprevisto');
  await pg.click('#t-adv'); ok(await pg.evaluate(() => UI.tab === 'week') && await pg.locator('.choices button').first().isVisible(), 'il pulsante non porta all\'imprevisto');
  await pg.evaluate(() => hideToast()); await pg.locator('.choices button').first().click(); ok(await pg.evaluate(() => UI.tab === 'week' && !S.inbox.length) && await pg.locator('.ev-res').count() === 1, 'l\'esito non resta in Settimana');
  // tante settimane, con sempre più clienti: ogni home deve stare in piedi
  await pg.evaluate(() => { S.lgOpen = true; S.staff.office = 6; });
  for (let w = 0; w < 64; w++) {
    await pg.evaluate(w => {
      for (const e of [...S.inbox]) resolveEvent(e.id, 0); S.inbox = []; S.over = false; S.debtWeeks = 0; S.cash = w % 9 === 4 ? -20000 : 2.4e6;
      if (w % 6 === 0) { const p = Object.values(S.players).filter(p => !p.retired && !isClient(p) && !p.school && p.ovr >= 60 + w / 3).sort((a, b) => a.id - b.id)[w]; if (p) { p.agency = S.agency; p.comm = 3; S.clients.push(p.id); } }
      advance(); UI.go('home');
    }, w); await look(`giro ${w}, ` + await pg.evaluate(() => phaseLabel()));
  }
  await shot('4-avanti');
  // due mestieri e un rivale alle porte: può scorrere, ma niente si schiaccia
  await pg.evaluate(() => { const id = S.teams.find(t => t.abbr === 'NAP').id; S.stakes = { [id]: 100 }; pres(id); const k = Object.values(S.players).find(p => p.school && !isClient(p)); k.bond = 50; k.agency = null; k.rivalWho = RIVALS[0]; k.rivalDeadline = S.turn + 3; UI.go('home'); });
  ok(await pg.locator('.hat').isVisible(), 'manca l\'interruttore dei due mestieri');
  await look('due mestieri', false); await shot('5-due-mestieri');
  // nessun cliente
  await pg.evaluate(() => { S.stakes = {}; S.clients = []; S.offers = []; S.inbox = []; S.cash = 5e4; UI.go('home'); }); await look('senza clienti'); await shot('6-senza-clienti');
  ok(await pg.locator('.hm-f.no').count() === 2, 'senza clienti si vedono due posti liberi');
  console.log(dev, bad.length ? [...new Set(bad)].slice(0, 25).join('\n') : 'tutto a posto'); await b.close(); process.exit(bad.length ? 1 : 0);
})();
