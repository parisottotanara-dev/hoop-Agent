// Chi vuole giocare in Europa deve poterci andare, anche se è americano e vale più di 80.
// Uso: node tools/test_torna_europa.js [telefono] [cartella foto] (richiede Playwright)
const { chromium, devices } = require('playwright');
const [, , phone = 'iPhone 15', dir] = process.argv;
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ ...devices[phone] })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const ok = (c, m) => { console.log((c ? 'ok  ' : 'NO  ') + m); if (!c) errs.push(m); };
  const foto = async n => { await pg.waitForTimeout(300); if (dir) await pg.screenshot({ path: `${dir}/${n}.png` }); };
  await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Europa'); await pg.click('form button');
  await pg.waitForTimeout(400);
  const id = await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; S.unl = null; S.lgOpen = true; UI.autoPo = true;
    S.phase = 'reg'; S.week = 10;
    const p = Object.values(S.players).find(x => x.team != null && !isEuT(S.teams[x.team]) && x.nat === 'USA' && !x.euLoyal && x.fz !== 'E' && !isClient(x));
    Object.assign(p, { agency: S.agency, comm: 4, ovr: 84, pot: 93, age: 21, salary: 11, years: 1, morale: 32, pref: 'europa', tradeReq: null });
    S.clients.push(p.id);
    // compagni più forti: poco spazio in campo, così è molto scontento (lo stipendio basso da solo non conta più)
    for (const x of rosterOf(p.team)) if (x.id !== p.id) x.ovr = Math.max(x.ovr, 90);
    tradeRequests(); UI.player(p.id);
    return p.id;
  });
  const st = () => pg.evaluate(id => ({ treq: (document.querySelector('.treq') || {}).textContent || '', eu: !!document.getElementById('t-eu'), grid: (document.getElementById('t-buyout') || {}).textContent || '', dis: (document.getElementById('t-buyout') || {}).disabled }), id);
  let r = await st();
  ok(/vuole tornare in Europa/.test(r.treq) && r.eu && !/scambio/.test(r.treq), 'riquadro rosso con "Torna in Europa"');
  ok(/Torna in Europa/.test(r.grid) && !r.dis, 'pulsante tra le azioni della scheda');
  await foto('1-scheda');
  // mercato europeo chiuso: niente pulsante, c'è il motivo
  await pg.evaluate(id => { S.week = 20; UI.player(id); }, id); r = await st();
  ok(!r.eu && /riapre|estate/.test(r.treq) && r.dis, 'a mercato chiuso il motivo al posto del pulsante');
  await foto('2-mercato-chiuso');
  // chi non vuole l'Europa ha lo scambio, e i club europei un campione così non lo guardano
  const altro = await pg.evaluate(id => { const p = P(id); S.week = 10; p.pref = 'vincere'; const o = { b: buyoutable(p), i: Math.max(...euTeams().map(t => svInterest(p, t.id))) }; p.pref = 'europa'; UI.player(id); return o; }, id);
  ok(!altro.b && altro.i <= 0.03, 'chi non la vuole resta come prima');
  await pg.click('#t-eu'); await foto('3-penale');
  ok(/2,2|2\.2/.test(await pg.textContent('.modal-box')), 'penale di 2,2 milioni');
  await pg.click('#buyout-go'); await pg.waitForTimeout(300);
  ok(await pg.evaluate(id => P(id).team == null && !P(id).tradeReq && !!document.querySelector('.sv-pick'), id), 'libero, si apre "Cerca squadra"');
  const s = await pg.evaluate(id => {
    const p = P(id), c = euTeams().map(t => [t.id, svInterest(p, t.id)]).sort((a, b) => b[1] - a[1]);
    survey(id, c.slice(0, 5).map(x => x[0])); UI.svModal(id);
    return { interessati: c.filter(x => x[1] >= 0.32).length, offerte: S.offers.filter(o => o.pid === id).map(o => [isEuT(S.teams[o.teamId]), o.salary]) };
  }, id);
  console.log('    ', JSON.stringify(s));
  ok(s.interessati > 5 && s.offerte.length && s.offerte.every(o => o[0]), 'i club europei fanno offerte');
  ok(s.offerte.some(o => o[1] > 1.5) && s.offerte.every(o => o[1] <= 5), 'per un campione offrono più di prima, mai oltre 5 milioni');
  const v = await pg.evaluate(() => [70, 76, 80, 84, 90, 95].map(o => [o, euValue({ ovr: o, pot: o, age: 27, appeal: 0, hype: 25 })]));
  console.log('     valore in Europa', JSON.stringify(v));
  ok(v[1][1] <= 1.15 && v[5][1] === 5 && v[2][1] < v[3][1], 'solo i campioni sopra $1,15M, al massimo $5M');
  await foto('4-offerte');
  ok(await pg.evaluate(id => { acceptOffer(S.offers.find(o => o.pid === id).id); const p = P(id); return p.team != null && isEuT(teamOf(p)) && moodOf(happiness(p).tot)[2] !== 'bad'; }, id), 'firma in Europa e non è più scontento');
  // a contratto scaduto, senza rescindere: anche così l'Europa risponde
  ok(await pg.evaluate(id => { const p = P(id); toFA(p); p.fz = 'L'; p.euOnly = null; S.phase = 'fa'; S.offers = []; return Math.max(...euTeams().map(t => svInterest(p, t.id))) > 0.32 && (UI.svFor = null, UI.svModal(id), UI.svZone === 'E'); }, id), 'anche alla scadenza del contratto');
  console.log(errs.length ? 'ERRORI: ' + errs.join(' | ') : 'Tutto a posto'); await b.close(); process.exit(errs.length ? 1 : 0);
})();
