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
  // ordine dei clienti
  await pg.evaluate(() => { UI.closeModal(); Object.values(S.players).filter(p => p.team != null && !isClient(p)).sort((a, b) => a.id - b.id).filter((p, i) => i % 40 === 0).slice(0, 10).forEach(p => { p.agency = null; S.clients.push(p.id); }); });
  const n = await pg.evaluate(() => { UI.tab = 'clients'; UI.sub.clients = 'all'; UI.render(); return clients().length; });
  ok(n > 5, 'servono clienti per la prova: ' + n);
  const key = { ovr: 'p=>-p.ovr', pos: 'p=>POS_LIST.indexOf(p.pos)', pot: 'p=>-p.pot', age: 'p=>p.age', sal: 'p=>p.team!=null?-p.salary:0', end: 'p=>p.team!=null?p.years:99', rel: 'p=>p.morale' };
  for (const [k, f] of Object.entries(key)) {
    await pg.selectOption('#cl-sort', k);
    const v = await pg.evaluate(f => [...document.querySelectorAll('main .fg')].map(e => eval(f)(P(+e.getAttribute('onclick').match(/\d+/)[0]))), f);
    ok(v.length === Math.min(n, k === 'pos' ? n : 12) && v.every((x, i) => !i || v[i - 1] <= x), `ordine "${k}" sbagliato: ${v}`);
    if (k === 'pos' || k === 'pot') await see('r2-clienti-' + k);
  }
  ok(await pg.evaluate(() => JSON.parse(localStorage.getItem(SAVE_KEY)).clSort) === 'rel', 'l\'ordine scelto va ricordato');
  console.log(bad.length ? 'PROBLEMI:\n' + bad.join('\n') : `ROSA E CLIENTI OK (${DEV})`);
  await b.close(); process.exit(bad.length ? 1 : 0);
})();
