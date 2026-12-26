// Prova la rosa disegnata sul campo e l'ordine dei clienti.
// Uso: node tools/test_rosa.js [telefono] [cartella foto] (richiede Playwright)
const { chromium, devices } = require('playwright');
const DEV = process.argv[2] || 'iPhone SE', SHOTS = process.argv[3];
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ ...devices[DEV] })).newPage();
  const bad = [], ok = (c, msg) => { if (!c) bad.push(msg); };
  pg.on('pageerror', e => bad.push(e.message));
  await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Rosa'); await pg.click('form button'); await pg.waitForTimeout(800);
  const see = async n => {
    const cut = await pg.evaluate(() => [...document.querySelectorAll('main *, #modal-body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('svg') && !e.closest('.fg'); }).length);
    ok(!cut, `${n}: ${cut} elementi fuori dal bordo`);
    if (SHOTS) { await pg.waitForTimeout(200); await pg.screenshot({ path: `${SHOTS}/${n}.png` }); }
  };
  await pg.evaluate(() => { Tutorial.end(); S.missionsDone = true; S.inbox = []; UI.render(); });
  // tutte le squadre: cinque titolari diversi, nessuno ripetuto, tutti presenti una volta
  const all = await pg.evaluate(() => S.teams.map(t => {
    UI.teamModal(t.id); const m = document.getElementById('modal');
    const ids = [...m.querySelectorAll('.rc-p[onclick], .tm-p')].map(e => e.getAttribute('onclick'));
    return m.querySelectorAll('.rc-court button.rc-p').length === 5 && new Set(ids).size === ids.length && ids.length === rosterOf(t.id).length ? '' : t.name;
  }).filter(Boolean));
  ok(!all.length, 'rosa sbagliata: ' + all);
  const lg = await pg.evaluate(() => { const t = LT()[0], p = rosterOf(t.id).sort(rotCmp)[0]; window.T1 = t.id; UI.teamModal(t.id); return p.id; });
  await pg.locator('.rc-court').scrollIntoViewIfNeeded(); await see('r1-lega');
  // le scritte sul campo non si coprono
  const over = await pg.evaluate(() => { const r = [...document.querySelectorAll('.rc-p')].map(e => e.getBoundingClientRect()); return r.some((a, i) => r.some((c, j) => j > i && a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1)); });
  ok(!over, 'due titolari si sovrappongono sul campo');
  // un titolare infortunato esce dal campo e un altro prende il suo posto
  const inj = await pg.evaluate(id => { P(id).injury = 4; UI.teamModal(T1); const c = document.querySelector('.rc-court'); const r = !c.innerHTML.includes(`player(${id})`) && c.querySelectorAll('button').length === 5 && document.getElementById('modal').textContent.includes('Infortunati'); return r; }, lg);
  ok(inj, 'l\'infortunato deve uscire dal campo');
  await pg.click('.rc-court button >> nth=0'); ok(await pg.evaluate(() => !document.querySelector('#modal .rc-court')), 'toccando un titolare si apre la sua scheda');
  // rosa cortissima: posto vuoto senza errori
  const sh = await pg.evaluate(() => { const r = rosterOf(T1).filter(p => !p.injury); r.slice(4).forEach(p => p.injury = 3); UI.teamModal(T1); const n = document.querySelectorAll('.rc-p.none').length; r.slice(4).forEach(p => p.injury = 0); return n; });
  ok(sh === 1, 'con quattro sani deve restare un posto vuoto: ' + sh);
  // la lista: tutta la rosa in fila, ogni ordine giusto, ritoccando si capovolge, e la scelta resta
  await pg.click('#rv-m .rv-list'); await see('r6-lista');
  const LK = { ovr: 'p=>-p.ovr', pot: 'p=>-p.pot', sal: 'p=>-p.salary', age: 'p=>p.age', pos: 'p=>POS_LIST.indexOf(p.pos)', end: 'p=>p.years', min: 'p=>-((depthChart(T1,true).get(p.id)||{}).min||0)', pts: "p=>p.gp?-avg(p,'pts'):1" };
  const vals = f => pg.evaluate(f => [...document.querySelectorAll('#rv-m .rv-r')].map(e => eval(f)(P(+e.dataset.id))), f), rn = await pg.evaluate(() => rosterOf(T1).length);
  await pg.evaluate(() => rosterOf(T1).forEach((p, i) => { if (i % 3) { p.gp = 4; p.stats = p.stats || {}; } }));
  for (const [k, f] of Object.entries(LK)) {
    if (await pg.inputValue('#rv-by-m') !== k) { await pg.click('#rv-by-m-dd .dd-b'); if (k === 'pot') await see('r7-lista-menu'); await pg.click(`#rv-by-m-dd [data-v=${k}]`); }
    const v = await vals(f); ok(v.length === rn && v.every((x, i) => !i || v[i - 1] <= x), `lista, ordine "${k}" sbagliato: ${v}`);
    ok(!/NaN|undefined/.test(await pg.textContent('#rv-m')), 'lista, numeri strani con ' + k);
    if (k === 'min' || k === 'sal') await see('r8-lista-' + k);
  }
  await pg.click('#rv-m .rv-h button >> nth=2'); await pg.click('#rv-m .rv-h button >> nth=2');
  const rv = await vals('p=>p.ovr'); ok(rv.every((x, i) => !i || rv[i - 1] <= x), 'ritoccando la colonna l\'ordine si capovolge: ' + rv);
  const cutN = await pg.evaluate(() => [...document.querySelectorAll('.rv-r > span:not(.rv-n), .rv-h button')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)); ok(!cutN.length, 'cifre tagliate nella lista: ' + cutN);
  ok(await pg.evaluate(() => { UI.teamModal(LT()[1].id); return !!document.querySelector('#rv-m .rv-t') && JSON.parse(localStorage.getItem(SAVE_KEY)).rv.list === 1; }), 'la lista va ricordata anche sulle altre squadre');
  await pg.evaluate(() => { S.lgOpen = true; window.EU = S.teams.find(t => t.abbr === 'NAP').id; UI.closeModal(); S.stakes = { [EU]: 100 }; UI.presGo('ros'); }); await see('r9-lista-presidente'); await pg.locator('#rv-p').evaluate(e => scrollTo(0, e.getBoundingClientRect().top + scrollY - document.querySelector('header').offsetHeight - 8)); await see('r10-lista-presidente');
  ok(await pg.locator('#rv-p .rv-r').count() === await pg.evaluate(() => rosterOf(EU).length), 'la lista del presidente mostra tutta la rosa');
  ok(!(await pg.evaluate(() => [...document.querySelectorAll('.rv-r > span:not(.rv-n)')].some(e => e.scrollWidth > e.clientWidth + 1))), 'cifre tagliate nella lista del presidente');
  await pg.click('#rv-p .rv-r >> nth=0'); ok(await pg.locator('#modal .pr').count() === 1, 'toccando un giocatore si apre la sua pagina da presidente');
  await pg.evaluate(() => { UI.closeModal(); UI.rvSet('p', { list: 0 }); }); ok(await pg.locator('#rv-p .rc-court').count() === 1, 'si torna alla formazione');
  await pg.evaluate(() => { S.stakes = {}; S.lgOpen = false; UI.go('home'); });
  // ordine dei clienti
  await pg.evaluate(() => { UI.closeModal(); Object.values(S.players).filter(p => p.team != null && !isClient(p)).sort((a, b) => a.id - b.id).filter((p, i) => i % 40 === 0).slice(0, 10).forEach(p => { p.agency = null; S.clients.push(p.id); }); });
  const n = await pg.evaluate(() => { UI.tab = 'clients'; UI.sub.clients = 'all'; UI.render(); return clients().length; });
  ok(n > 5, 'servono clienti per la prova: ' + n);
  const key = { ovr: 'p=>-p.ovr', pos: 'p=>POS_LIST.indexOf(p.pos)', pot: 'p=>-p.pot', age: 'p=>p.age', sal: 'p=>p.team!=null?-p.salary:0', end: 'p=>p.team!=null?p.years:99', rel: 'p=>p.morale' };
  for (const [k, f] of Object.entries(key)) {
    if (await pg.inputValue('#cl-sort') !== k) { await pg.click('#cl-sort-dd .dd-b'); if (k === 'pos') await see('r3-menu'); await pg.click(`#cl-sort-dd [data-v=${k}]`); }
    const v = await pg.evaluate(f => [...document.querySelectorAll('main .fg')].map(e => eval(f)(P(+e.getAttribute('onclick').match(/\d+/)[0]))), f);
    ok(v.length === Math.min(n, k === 'pos' ? n : 12) && v.every((x, i) => !i || v[i - 1] <= x), `ordine "${k}" sbagliato: ${v}`);
    if (k === 'pos' || k === 'pot') await see('r2-clienti-' + k);
  }
  ok(await pg.evaluate(() => JSON.parse(localStorage.getItem(SAVE_KEY)).clSort) === 'rel', 'l\'ordine scelto va ricordato');
  // il menu: si chiude toccando fuori e con le altre schermate (Mercato, trattativa, prestito)
  await pg.click('#cl-sort-dd .dd-b'); await pg.click('.pg'); ok(!(await pg.locator('.dd.open').count()), 'toccando fuori il menu si chiude');
  await pg.evaluate(() => { UI.tab = 'market'; UI.sub.market = 'fa'; UI.render(); });
  if (!(await pg.locator('#f-zone-dd').count())) bad.push('manca il menu del Mercato');
  else { ok(await pg.evaluate(() => [...document.querySelectorAll('.dd-b span')].every(e => e.scrollWidth <= e.clientWidth + 1)), 'nel Mercato la scritta di un menu è tagliata');
    await pg.click('#f-zone-dd .dd-b'); await see('r4-mercato'); await pg.click('#f-zone-dd [data-v=E]'); ok(await pg.evaluate(() => UI.zone) === 'E', 'la zona del Mercato deve cambiare'); }
  await pg.evaluate(() => { S.rep = 40; UI.loanModal(); }); await pg.click('#loan-y-dd .dd-b'); await see('r5-prestito');
  const s0 = await pg.textContent('#loan-sum'); await pg.click('#loan-y-dd [data-v="5"]');
  ok(await pg.inputValue('#loan-y') === '5' && await pg.textContent('#loan-sum') !== s0, 'cambiando le stagioni deve cambiare la rata');
  ok(!(await pg.locator('select').count()), 'nel gioco non devono restare menu del telefono');
  console.log(bad.length ? 'PROBLEMI:\n' + bad.join('\n') : `ROSA E CLIENTI OK (${DEV})`);
  await b.close(); process.exit(bad.length ? 1 : 0);
})();
