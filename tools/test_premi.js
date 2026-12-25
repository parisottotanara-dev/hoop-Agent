// Premi di fine anno: quintetti, MVP, difensore, soldi al cliente e all'agente, serata dei premi, Lega → Premi, salvataggio vecchio.
// node tools/test_premi.js [telefono] [cartella foto]
const { chromium, devices } = require('playwright');
const path = require('path');
const dev = process.argv[2] || 'iPhone 15', out = process.argv[3];
(async () => {
  const b = await chromium.launch(), pg = await (await b.newContext({ ...devices[dev] })).newPage();
  pg.setDefaultTimeout(5000);
  const bad = []; const ok = (c, m) => { if (!c) bad.push(m); };
  pg.on('pageerror', e => bad.push('errore: ' + e.message));
  const shot = async n => { if (out) await pg.screenshot({ path: path.join(out, `${n}-${dev.replace(/ /g, '')}.png`) }); };
  const wide = () => pg.evaluate(() => { const p = document.querySelector('.aw-panel') || document.documentElement; return p.scrollWidth - p.clientWidth; });
  // cambiando quintetto (o Lega/Europa) la pagina non si deve muovere: si guarda ogni fotogramma per mezzo secondo
  const still = (sel, dove) => pg.evaluate(async ([sel, dove]) => {
    const e = [], root = document.querySelector(sel), panel = root.closest('.aw-panel');
    const pos = () => { const el = document.querySelector(sel), r = el.getBoundingClientRect(), c = document.querySelector('.aw-court').getBoundingClientRect();
      return [r.left, r.top, r.width, r.height, c.top, c.height, panel ? el.scrollTop : 0, scrollY].map(x => Math.round(x * 10) / 10).join(); };
    if (panel) panel.scrollTop = 200; else document.querySelector('.aw-chips').scrollIntoView();
    const fig = document.querySelector('.aw-two');
    for (const q of ['.aw-chips button', '.aw-seg button']) for (let i = 0, n = document.querySelectorAll(q).length; i < n; i++) {
      const a = pos(), who = document.querySelector('.aw-court').innerText;
      const b = document.querySelectorAll(q)[i], on = b.classList.contains('on'); b.click();
      for (const t0 = performance.now(); performance.now() - t0 < 500;) {
        const p = pos(); if (p !== a) { e.push(`${dove}: la pagina si muove toccando ${b.innerText} (${a} → ${p})`); break; }
        await new Promise(requestAnimationFrame);
      }
      if (document.querySelector(sel) !== root) e.push(dove + ': la pagina viene ridisegnata da capo');
      if (!document.querySelectorAll(q)[i].classList.contains('on')) e.push(dove + ': la scelta toccata non si accende');
      if (!on && document.querySelector('.aw-court').innerText === who) e.push(dove + ': il quintetto non cambia');
      if (q.startsWith('.aw-chips') && document.querySelector('.aw-two') !== fig) e.push(dove + ': MVP e difensore vengono ridisegnati');
    }
    return e;
  }, [sel, dove]);
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await pg.evaluate(() => { try { localStorage.setItem('hoopAgent.benvenuto', '1'); } catch (e) {} }); await pg.reload();
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Premi'); await pg.click('form button'); await pg.waitForTimeout(1200);
  // prima stagione, lega chiusa: due clienti europei fortissimi, uno nella squadra che vincerà la Coppa
  const eu = await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; UI.showWeek = a => a && a(); UI.openCup = a => UI.showCup(a); window.trackPlay = () => {};
    genWeeklyEvents = () => {};
    const go = ph => { let i = 0; while (S.phase !== ph && i++ < 60) { S.inbox = []; S.cash = 1e6; advance(); } };
    go('reg');
    const top = [...S.cup.teams].sort((a, b) => teamStrength(b) - teamStrength(a))[0];
    const l = rosterOf(top).sort((a, b) => b.ovr - a.ovr).slice(0, 2);
    for (const p of l) { S.clients.push(p.id); p.agency = S.agency; p.comm = 3; p.ovr = 90; p.pot = 92; p.morale = 60; }
    window.ids = l.map(p => p.id);
    let cup = null; const sc = UI.showCup.bind(UI); UI.showCup = a => { sc(a); cup = document.querySelector('.cup-panel').innerText; document.getElementById('cup-go').click(); };
    go('po');
    window.before = l.map(p => ({ m: p.morale, h: p.hype }));
    const won = l.filter(p => p.team === S.cup.champ).length, cupPaid = S.awards && S.awards[0].mine.filter(m => m.k === 'cup').length;
    window.inc = S.seasonIncome; S.inbox = []; advance();
    return { won, cupPaid, cup };
  });
  if (eu.won) { ok(eu.cupPaid === eu.won, 'la Coppa deve pagare un premio a ogni cliente campione'); ok(/a te/.test(eu.cup), 'la festa della Coppa deve dire quanto arriva a te'); }
  else ok(!eu.cupPaid, 'nessun premio di Coppa a chi non vince');
  await pg.waitForTimeout(300);
  ok(await pg.locator('.aw-panel').isVisible(), 'dopo la stagione si apre la serata dei premi');
  ok(await pg.locator('.aw-seg').count() === 0, 'con la lega chiusa si vedono solo i premi europei');
  ok(await wide() <= 0, 'la serata dei premi esce dai bordi');
  await shot('1-serata-europa');
  const chk = await pg.evaluate(() => {
    const R = S.awards[0], e = [], full = z => ['q1', 'q2', 'd1', 'd2'].every(k => R[z][k].map(x => x.pos).join() === 'PG,SG,SF,PF,C');
    if (!full('eu') || !full('lg')) e.push('ogni quintetto deve avere un giocatore per ruolo');
    for (const z of ['eu', 'lg']) {
      if (!R[z].q1.some(x => x.id === R[z].mvp.id)) e.push('MVP fuori dal primo quintetto ' + z);
      if (!R[z].d1.some(x => x.id === R[z].def.id)) e.push('miglior difensore fuori dal primo quintetto difensivo ' + z);
      if (new Set([...R[z].q1, ...R[z].q2].map(x => x.id)).size !== 10) e.push('giocatore doppio nei quintetti ' + z);
      if (R[z].q1.some(x => isEuT(S.teams[x.tid]) !== (z === 'eu'))) e.push('zona sbagliata ' + z);
    }
    if (!isClient(P(R.eu.mvp.id))) e.push('un 90 in Europa deve essere MVP');
    ids.forEach((id, i) => { const p = P(id), w = R.mine.filter(m => m.pid === id && m.k !== 'cup'); if (w.length && p.morale < Math.min(100, before[i].m + 4)) e.push('il rapporto deve salire'); });
    if (R.mine.some(m => Math.abs(m.me - m.him * AWARD_CUT) > 100 || m.me <= 0)) e.push('la parte dell\'agente non torna');
    const paid = R.mine.filter(m => m.k !== 'cup').reduce((t, m) => t + m.me, 0); if (S.seasonIncome - inc < paid) e.push('i premi non sono arrivati in cassa');
    return e;
  });
  bad.push(...chk);
  await pg.locator('.aw-chips button').nth(2).click(); await pg.waitForTimeout(150);
  ok(await pg.locator('.aw-court .aw-p').count() === 5, 'il quintetto difensivo ha cinque giocatori');
  await pg.evaluate(() => { const p = document.querySelector('.aw-panel'); p.scrollTop = 1e5; }); await shot('2-quintetto-difensivo');
  const cover = await pg.evaluate(() => { const r = [...document.querySelectorAll('.aw-p')].map(x => x.getBoundingClientRect()); return r.some((a, i) => r.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)); });
  ok(!cover, 'i giocatori del quintetto si coprono');
  await pg.locator('.aw-court .aw-p').first().click(); await pg.waitForTimeout(200);
  ok(await pg.locator('.modal-box').isVisible(), 'toccando un giocatore si apre la scheda');
  await pg.evaluate(() => UI.closeModal());
  await pg.click('#aw-go'); await pg.waitForTimeout(200);
  ok(!(await pg.locator('#weekres').isVisible()), 'Continua chiude la serata dei premi');
  // lega aperta: un cliente fuori scala vince MVP e titolo
  const lg = await pg.evaluate(() => {
    const go = ph => { let i = 0; while (S.phase !== ph && i++ < 60) { S.inbox = []; S.cash = 1e6; advance(); const g = document.getElementById('dn-go'); if (g) g.click(); } };
    S.lgOpen = true; go('reg');
    const p = rosterOf(LT().sort((a, b) => teamStrength(b.id) - teamStrength(a.id))[0].id).sort((a, b) => b.ovr - a.ovr)[0];
    S.clients.push(p.id); p.agency = S.agency; p.comm = 3; p.ovr = 99; p.pot = 99; p.salary = 40;
    go('po'); const m0 = p.career.mvp; poSimAll(); S.inbox = []; advance();
    const R = S.awards[1], e = [], t = R.mine.find(m => m.k === 'title' && m.pid === p.id);
    if (R.lg.mvp.id === p.id && p.career.mvp !== m0 + 1) e.push('MVP non contato nel palmarès');
    if ((p.team === S.po.champ) !== !!t) e.push('premio per il titolo sbagliato');
    if (t && (t.him !== 2400000 || t.me !== 240000)) e.push('cifre del titolo sbagliate');
    UI.player(p.id); return e;
  });
  bad.push(...lg);
  await pg.evaluate(() => UI.closeModal()); await pg.waitForTimeout(200);
  ok(await pg.locator('.aw-seg button').count() === 2, 'con la lega aperta si vedono Lega americana ed Europa');
  ok(await wide() <= 0, 'la serata dei premi esce dai bordi (lega)');
  await pg.evaluate(() => { document.querySelector('.aw-panel').scrollTop = 0; }); await shot('3-serata-lega');
  await pg.waitForTimeout(500); bad.push(...await still('.aw-panel', 'serata'));
  await pg.click('#aw-go'); await pg.waitForTimeout(200);
  await pg.evaluate(() => { document.querySelectorAll('#dn-go').forEach(x => x.click()); S.inbox = []; S.cash = 1e6; advance(); }); await pg.waitForTimeout(300);
  await pg.evaluate(() => { document.querySelectorAll('#dn-go').forEach(x => x.click()); hideToast(); UI.go('league'); }); await shot('4-lega-caselle');
  await pg.evaluate(() => { UI.awI = null; UI.open('league', 'aw'); }); await pg.waitForTimeout(200);
  ok(await pg.locator('.aw-page .aw-court').isVisible(), 'Lega → Premi mostra i premi'); ok(await wide() <= 0, 'Lega → Premi esce dai bordi');
  await shot('5-lega-premi');
  bad.push(...await still('.aw-page', 'Lega → Premi'));  await shot('6-lega-quintetto');
  await pg.locator('.eu-tabs button').nth(1).click(); ok(await pg.locator('.aw-old').count() === 2, 'si rivedono i premi dell\'anno prima');
  // salvataggio vecchio, senza premi
  await pg.evaluate(() => { delete S.awards; for (const p of Object.values(S.players)) delete p.career.aw; UI.render(); for (const p of clients()) UI.player(p.id); UI.closeModal(); });
  ok(/primi premi/i.test(await pg.locator('main, #app').first().innerText()), 'senza premi ci vuole una riga che lo dice');
  console.log(dev, '·', bad.length ? bad : 'premi di fine anno: tutto a posto');
  await b.close(); process.exit(bad.length ? 1 : 0);
})();
