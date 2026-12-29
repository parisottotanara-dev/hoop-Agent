// Il riquadro "in che settimana siamo e se il mercato è aperto" (richiesta del 29/12/2026): deve dire sempre il vero, settimana per settimana.
// Uso: node tools/test_mercato_aperto.js [telefono=iPhone SE] [cartella foto]
const { chromium, devices } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), pg = await (await b.newContext({ ...devices[process.argv[2] || 'iPhone SE'] })).newPage(), bad = [], DIR = process.argv[3]; pg.on('pageerror', e => bad.push('errore JS ' + e.message));
  await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html')); await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Mercato'); await pg.click('form button'); await pg.waitForTimeout(600);
  const r = await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; UI.autoPo = true; S.lgOpen = true; window.toast = window.hideToast = () => {}; for (const k of ['showWeek', 'showCup', 'openCup', 'showDraft', 'showAwards', 'showAllStar']) UI[k] = f => f && f();
    const e = [], eu = euTeams()[0].id, am = LT()[0].id, log = [];
    for (let i = 0; i < TURNS_PER_YEAR * 2 + 3; i++) {
      S.inbox = []; S.cash = 5e6; S.over = false;
      const box = tid => { const d = document.createElement('div'); d.innerHTML = UI.mktBox(tid); return [d.querySelector('.mk-wk').textContent, ...[...d.querySelectorAll('.mk-r')].map(x => [!!x.querySelector('i.on'), x.querySelector('small').textContent])]; };
      const all = box(); if (all.length !== 4) e.push('righe ' + all.length); if (S.phase === 'reg' && !all[0].includes(`Settimana ${S.week} di ${REG_WEEKS}`)) e.push('settimana sbagliata');
      if (box(eu).length !== 2 || box(am).length !== 3) e.push('righe della squadra');
      log.push({ t: [euMktOpen(), lgMktOpen(), tradeOpen()], rows: all.slice(1) }); advance();
    }
    // stato vero e conto alla rovescia vero
    log.forEach((x, i) => x.rows.forEach(([on, s], k) => { if (on !== x.t[k]) e.push(`stato falso, settimana ${i}, riga ${k}`);
      let n = 1; while (i + n < log.length && log[i + n].t[k] === x.t[k]) n++; if (i + n >= log.length) return;
      const m = /ultima|dalla prossima/.test(s) ? 1 : +s.match(/\d+/)[0]; if (m !== n) e.push(`dice ${s}, ma ne mancano ${n} (settimana ${i}, riga ${k})`); }));
    S.lgOpen = false; const d = document.createElement('div'); d.innerHTML = UI.mktBox(); if (d.querySelectorAll('.mk-r').length !== 1) e.push('lega chiusa: si vede l\'America'); S.lgOpen = true;
    while (!(S.phase === 'reg' && S.week === 9)) { S.inbox = []; advance(); } S.stakes = { [am]: 100, [eu]: 100 }; pres(am); pres(eu); UI.go('market'); return e.slice(0, 6);
  });
  bad.push(...r);
  const see = async n => { await pg.waitForTimeout(150); if (!await pg.locator('#mk-w').first().isVisible()) bad.push('non si vede in ' + n); if (await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad.push('esce di lato ' + n); if (DIR) await pg.screenshot({ path: path.join(DIR, `mk-${n}.png`) }); };
  await see('agente'); for (const [n, k] of [['europa', 1], ['america', 0]]) { await pg.evaluate(k => UI.presGo('mkt', presTeams().find(t => isEuT(S.teams[t]) === !!k)), k); await see(n); }
  await b.close(); console.log(bad.length ? bad.map(x => 'ERRORE ' + x).join('\n') : 'Mercato aperto o chiuso: tutto a posto'); process.exitCode = bad.length ? 1 : 0;
})();
