// Un rookie che vale più di quanto prende non si intristisce: aspetta la scadenza e poi prova il mercato.
// Uso: node tools/test_rookie.js [telefono] [cartella foto] (richiede Playwright)
const { chromium, devices } = require('playwright');
const [, , phone = 'iPhone 15', dir] = process.argv;
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ ...devices[phone] })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const ok = (c, m) => { console.log((c ? 'ok  ' : 'NO  ') + m); if (!c) errs.push(m); };
  const foto = async n => { await pg.waitForTimeout(300); if (dir) await pg.screenshot({ path: `${dir}/${n}.png` }); };
  await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Rookie'); await pg.click('form button');
  await pg.waitForTimeout(400);
  const id = await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; S.unl = null; S.lgOpen = true; UI.autoPo = true;
    S.phase = 'reg'; S.week = 10;
    // titolare fisso in una squadra che vince: l'unica cosa che non va è lo stipendio
    const best = LT().slice().sort((a, b) => teamStrength(b.id) - teamStrength(a.id))[0];
    const p = rosterOf(best.id).filter(x => !isClient(x)).sort((a, b) => b.ovr - a.ovr)[0];
    Object.assign(p, { agency: S.agency, comm: 4, ovr: 88, pot: 92, age: 21, salary: 5, years: 3, morale: 60, pref: 'soldi', tradeReq: null, injury: 0, rookieSeason: S.season - 1 });
    for (const x of rosterOf(best.id)) if (x.id !== p.id) x.ovr = Math.min(x.ovr, 82);
    best.w = 25; best.l = 5;
    S.clients.push(p.id);
    return p.id;
  });
  const r = await pg.evaluate(id => {
    const p = P(id), h = happiness(p); tradeRequests(); tradeRequests();
    return { mood: moodOf(h.tot), pay: h.rows.find(x => x.k === 'pay'), wish: h.wish, tip: moodTip(p), treq: p.tradeReq, wants: wantsMarket(p),
      news: S.news.filter(n => /vedere quanto posso prendere/.test(JSON.stringify(n))).length };
  }, id);
  console.log('    ', JSON.stringify(r));
  ok(r.wants && r.pay.v === 0 && r.mood[2] !== 'bad' && !r.tip, 'pagato pochissimo ma non è scontento');
  ok(!r.treq, 'non chiede di essere ceduto');
  ok(r.news === 1, 'lo dice una volta sola');
  ok(/tra 3 anni/.test(r.wish), 'il consiglio dice quando scade');
  await pg.evaluate(id => UI.player(id), id);
  ok(/vedere quanto posso prendere/.test(await pg.textContent('.happy')), 'la frase è nella scheda');
  await pg.evaluate(() => document.querySelector('.happy').scrollIntoView({ block: 'center' })); await foto('1-scheda');
  // un contratto giusto non fa dire niente
  ok(await pg.evaluate(id => { const p = P(id), s = p.salary; p.salary = marketValue(p, p.team); const w = wantsMarket(p); p.salary = s; return !w; }, id), 'chi è pagato il giusto non lo dice');
  // minuti e squadra contano ancora
  ok(await pg.evaluate(id => { const p = P(id), o = p.ovr, t = p.team; const w = LT().slice().sort((a, b) => teamStrength(a.id) - teamStrength(b.id))[0]; p.pref = 'vincere'; p.team = w.id; w.w = 0; w.l = 30; const v = happiness(p).rows.find(x => x.k === 'place').v; p.team = t; p.pref = 'soldi'; return v < 0; }, id), 'una squadra che perde lo scontenta ancora');
  // vale anche per un veterano: stesso rapporto, che sia pagato poco o il giusto
  const vet = await pg.evaluate(id => {
    const p = P(id), c = { ...p }; p.age = 30; p.pot = p.ovr; p.rookieSeason = null; p.years = 4;
    const giro = sal => { p.salary = sal; p.morale = 60; for (let i = 0; i < 10; i++) { tradeRequests(); moraleDrift(); } return p.morale; };
    const mv = marketValue(p, p.team), o = { poco: giro(mv * 0.3), giusto: giro(mv), treq: p.tradeReq };
    Object.assign(p, c); return o;
  }, id);
  console.log('    ', JSON.stringify(vet));
  ok(vet.poco === vet.giusto && !vet.treq, 'un veterano pagato poco non perde rapporto');
  // l'imprevisto dell'aumento: nessuna scelta toglie rapporto, nemmeno se la squadra dice no
  const ev = await pg.evaluate(id => {
    const e = EVENTS.find(x => x.id === 'rinegozia'), out = [];
    for (let n = 0; n < 30; n++) for (let i = 0; i < e.choices.length; i++) {
      const p = P(id), c = { ...p }; p.morale = 60;
      S.inbox = [{ id: 99999, ev: e.id, pid: id, ico: e.ico, title: e.title, text: e.text, data: { mult: 1, P: p.name, T: 'x', tid: p.team, team: p.team } }];
      resolveEvent(99999, i); out.push(p.morale - 60); Object.assign(p, c);
    }
    S.evDone = []; return Math.min(...out);
  }, id);
  ok(ev >= 0, 'chiedere un aumento impossibile non peggiora il rapporto');
  // salvataggio vecchio con la richiesta per i soldi
  await pg.evaluate(id => { const p = P(id); p.tradeReq = { season: S.season, why: 'vuole i soldi che pensa di meritare' }; delete p.mktSay; p.years = 1; save(); }, id);
  await pg.reload(); await pg.waitForTimeout(500);
  ok(await pg.evaluate(id => !P(id).tradeReq, id), 'salvataggio vecchio: la richiesta per i soldi sparisce');
  // alla scadenza va davvero sul mercato
  const fine = await pg.evaluate(id => {
    UI.autoPo = true; const s = S.season;
    for (let i = 0; i < 40 && S.season === s; i++) { S.inbox = []; S.offers = []; advance(); }
    const p = P(id); return { nuova: S.season > s, libero: p.team == null, val: marketValue(p) };
  }, id);
  console.log('    ', JSON.stringify(fine));
  ok(fine.nuova && fine.libero, 'a contratto scaduto è svincolato');
  await b.close();
  console.log(errs.length ? 'ERRORI: ' + errs.join(' | ') : 'TUTTO OK'); process.exit(errs.length ? 1 : 0);
})();
