// "Cosa fare ora" deve indicare solo giocatori con cui si può davvero trattare. Uso: node tools/test_consigli.js [telefono] [cartella foto]
// Controlla: chi osservare a varie reputazioni con la lega chiusa e aperta, chi ha chiuso la porta, niente soldi, i rivali e la stella europea.
const { chromium, devices } = require('playwright');
const DEV = process.argv[2] || 'iPhone SE', DIR = process.argv[3];
(async () => {
  const b = await chromium.launch(), bad = [], ok = (c, msg) => { if (!c) bad.push(msg); };
  for (let g = 0; g < 5; g++) {
    const pg = await (await b.newContext({ ...devices[DEV] })).newPage();
    pg.on('pageerror', e => bad.push('errore: ' + e.message));
    await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
    await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Prova'); await pg.click('form button');
    await pg.waitForTimeout(900);
    const r = await pg.evaluate(() => {
      const out = [], say = (c, m) => { if (!c) out.push(m); };
      Tutorial.end(); S.missionsDone = true; S.inbox = []; S.offers = []; S.chal = null; S.turn = 6; S.phase = 'reg'; S.week = 3;
      for (const p of clients()) if (p.team == null && !p.school) { p.team = euTeams()[0].id; p.salary = 0.1; p.years = 2; }
      const rep0 = S.rep, open0 = S.lgOpen, target = () => { const m = UI.nextMove().match(/Osserva [\s\S]*UI\.player|UI\.player\((\d+)\)[\s\S]*?<b>Osserva/); return m && m[1] ? P(+m[1]) : null; };
      let tips = 0;
      for (const open of [false, true]) {
        S.lgOpen = open;
        for (const rep of [rep0, 15, 30, 60]) {
          S.rep = rep; const p = target();
          if (!p) continue;
          tips++;
          say(openChance(p) >= 0.3 && !lgLocked(p), `reputazione ${rep}, lega ${open ? 'aperta' : 'chiusa'}: consiglia ${p.name}, probabilità ${openChance(p)}`);
        }
      }
      S.lgOpen = open0; S.rep = rep0;
      say(tips >= 6, `consigli trovati solo ${tips} su 8`);
      // chi ti ha chiuso la porta non si consiglia più
      S.rep = 30; const a = target(); say(a, 'nessuno da osservare a reputazione 30');
      if (a) { a.lockedUntil = S.season + 1; const c = target(); say(!c || c.id !== a.id, 'consiglia chi non vuole più sentirti'); a.lockedUntil = 0; }
      // senza soldi non si manda lo scout
      const cash = S.cash; S.cash = 100; say(!target(), 'consiglia di osservare senza soldi'); S.cash = cash;
      // un rivale su un ragazzo che non ti risponde: niente consiglio né pallino
      S.rep = rep0;
      const far = Object.values(S.players).find(p => p.school && lgLocked(p)), n = UI.chasedN();
      far.bond = 40; far.agency = null; far.rivalDeadline = S.turn + 3; far.rivalWho = RIVALS[0];
      say(!UI.nextMove().includes(`UI.player(${far.id})`), 'rivale su un ragazzo che non risponde'); say(UI.chasedN() === n, 'pallino del Mercato per un ragazzo che non risponde');
      far.rivalDeadline = null; far.bond = 0;
      // la stella europea: sì se si può incontrare, no se ha chiuso la porta
      const s = Object.values(S.players).find(p => p.team != null && !isClient(p) && inEu(p)); s.wantsYou = S.season; S.euStar = { pid: s.id, season: S.season };
      say(UI.nextMove().includes(`UI.player(${s.id})`), 'la stella europea non è indicata');
      s.lockedUntil = S.season + 1; say(!UI.nextMove().includes(`UI.player(${s.id})`), 'indica la stella che ha chiuso la porta');
      s.lockedUntil = 0; s.wantsYou = 0; S.euStar = null;
      UI.go('home'); return out;
    });
    r.forEach(x => bad.push(`partita ${g + 1}: ${x}`));
    if (g === 0) {
      ok(!(await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'la Home esce dallo schermo');
      if (DIR) { await pg.waitForTimeout(400); await pg.screenshot({ path: `${DIR}/consiglio-home.png` });
        const id = await pg.evaluate(() => scoutTip().id); await pg.evaluate(id => UI.pitchModal(id), id); await pg.waitForTimeout(400); await pg.screenshot({ path: `${DIR}/consiglio-incontro.png` }); }
    }
  }
  await b.close();
  console.log(bad.length ? 'ERRORI:\n' + bad.join('\n') : 'Consigli: tutto a posto.'); process.exit(bad.length ? 1 : 0);
})();
