// Un'offerta accettata si firma sempre: tante settimane con tanti clienti, ogni offerta aperta deve essere coperta
// dai soldi della squadra, accettare o trattare non deve mai farla saltare per lo spazio salariale.
// Uso: node tools/test_offerte.js [partite=4] [stagioni=6] (richiede Playwright)
const { chromium } = require('playwright');
const GAMES = +process.argv[2] || 4, SEASONS = +process.argv[3] || 6;
function play(SEASONS) {
  Tutorial.end(); S.missionsDone = true; UI.render = () => {}; UI.autoPo = true; UI.gameOver = () => {};
  for (const k of ['showWeek', 'showCup', 'showDraft', 'showAwards']) UI[k] = a => a && a();
  window.save = () => {}; window.toast = () => {};
  S.lgOpen = true; S.rep = 70;
  const out = { viste: 0, scoperte: 0, firmate: 0, trattate: 0, saltate: 0, scaduteMale: 0, esempi: [] };
  const bad = (k, x) => { out[k]++; if (out.esempi.length < 5) out.esempi.push(k + ': ' + x); };
  const signed = (p, o, sal) => p.team === o.teamId && Math.abs(p.salary - sal) < 0.06;
  for (let w = 0; w < TURNS_PER_YEAR * SEASONS; w++) {
    S.cash = 5e7; S.over = null;
    while (clients().length < 18) {
      const c = pick(Object.values(S.players).filter(p => !p.retired && !p.school && !isClient(p) && (p.team == null || p.years === 1) && p.ovr > 55)); if (!c) break;
      c.agency = S.agency; c.comm = 3; c.morale = 70; S.clients.push(c.id);
    }
    for (const p of clients()) if (svOpen(p) && !S.offers.some(o => o.pid === p.id)) survey(p.id, shuffle(S.teams.map(t => t.id)).slice(0, 5));
    for (const o of S.offers) {
      if (o.ext) continue;
      out.viste++;
      const p = P(o.pid), room = Math.max(roomFor(p, o.teamId), salMin(o.teamId));
      if (o.max > room + 0.06) /* arrotondamenti degli stipendi */ bad('scoperte', `${S.phase}${S.week} ${S.teams[o.teamId].abbr} max ${o.max} spazio ${room}`);
      if (S.phase === 'fa' && S.week + weeksLeft(o) - 1 > FA_WEEKS) bad('scaduteMale', `settimana ${S.week}, dice ancora ${weeksLeft(o)}`);
    }
    for (const o of [...S.offers]) {
      if (!S.offers.includes(o)) continue;
      const p = P(o.pid), sal = o.salary;
      if (chance(0.12)) { acceptOffer(o.id); signed(p, o, sal) ? out.firmate++ : bad('saltate', 'accettata ' + p.name); }
      else if (chance(0.12)) { const ask = rs(o.salary * 1.05, o.teamId), r = negotiate(o.id, ask, o.years); out.trattate++; if (/spazio/.test(r.msg) || (/Accordo|bluff/.test(r.msg) && !signed(p, o, ask))) bad('saltate', r.msg); }
    }
    S.inbox = []; advance();
  }
  out.montePiuAlto = Math.round(Math.max(...LT().map(t => payroll(t.id))));
  return out;
}
// gli altri "sì" che non devono finire nel nulla
function casi() {
  Tutorial.end(); S.missionsDone = true; UI.render = () => {}; UI.autoPo = true; window.save = () => {}; window.toast = () => {};
  const ko = [], ok = (n, v) => { if (!v) ko.push(n); };
  S.lgOpen = true; S.rep = 90; S.cash = 1e9;
  const mine = p => { p.agency = S.agency; p.comm = 3; p.morale = 70; S.clients.push(p.id); return p; };
  // agenzia piena: lo dice prima di trattare e la trattativa resta aperta
  const q = Object.values(S.players).find(p => p.team == null && !p.school && !p.retired && !isClient(p));
  S.talks[q.id] = { ask: { comm: 2, bonus: 5 }, want: { comm: 3, bonus: 5 }, patience: 3, max: 3, log: [] };
  S.staff.office = 0; while (clients().length < capacity()) mine(Object.values(S.players).find(x => x.team != null && isEuT(teamOf(x)) && !isClient(x)));
  ok('agenzia piena, offerta', /posti/.test(talkOffer(q.id, 2, 5).msg) && !!S.talks[q.id] && !isClient(q));
  ok('agenzia piena, accetta', /posti/.test(talkAcceptAsk(q.id).msg) && !!S.talks[q.id]);
  S.staff.office = 10; talkAcceptAsk(q.id); ok('con un posto libero firma', isClient(q));
  // cambia squadra: il rinnovo proposto dalla vecchia non vale più
  const p = mine(Object.values(S.players).find(x => x.team != null && !isEuT(teamOf(x)) && !isClient(x)));
  p.years = 1; makeOffersFor(p, 1, p.team); ok('rinnovo proposto', S.offers.some(o => o.pid === p.id && o.ext));
  tradePlayer(p, false); ok('rinnovo sparito dopo lo scambio', !S.offers.some(o => o.pid === p.id));
  // un'offerta blocca i soldi: un altro cliente vede solo quello che avanza, lui no
  const [a, b2] = Object.values(S.players).filter(x => x.team == null && !x.school && !x.retired && !isClient(x)).slice(0, 2).map(mine);
  S.offers = []; const t = LT().find(x => CAP - payroll(x.id) > 3) || LT()[0], r0 = roomFor(a, t.id), r1b = roomFor(b2, t.id);
  S.offers.push({ id: S.nextEv++, pid: a.id, teamId: t.id, salary: 1.5, max: 2, years: 1, patience: 3, pmax: 3, ext: false, expires: S.turn + 1 });
  ok('i soldi promessi non si contano due volte', Math.abs(roomFor(a, t.id) - r0) < 0.01 && Math.abs(roomFor(b2, t.id) - (r1b - 2)) < 0.01);
  // presidente: se il club non può pagare lo dice prima, senza chiedere al giocatore
  const club = euTeams()[0].id; S.stakes = { [club]: 95 }; S.offers.push({ id: S.nextEv++, pid: b2.id, teamId: club, salary: 0.2, max: 0.2, years: 1, patience: 3, pmax: 3, ext: false, expires: S.turn + 1 });
  buyStake(club); ok('squadra comprata: niente più offerte da sola', !S.offers.some(o => o.teamId === club));
  pres(club).cash = 1000; const m = b2.morale, r = presCliOffer(club, b2.id, EU_MAX, 2);
  ok('presidente senza soldi: ' + r.msg, r.type === 'warn' && !r.done && b2.morale === m && b2.team == null);
  return ko;
}
(async () => {
  const b = await chromium.launch(); let ko = 0;
  await Promise.all(Array.from({ length: GAMES }, async () => {
    const pg = await (await b.newContext()).newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
    await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Offerte'); await pg.click('form button'); await pg.waitForTimeout(400);
    const r = await pg.evaluate(play, SEASONS);
    ko += r.scoperte + r.saltate + r.scaduteMale + errs.length;
    console.log(JSON.stringify(r), errs.length ? errs : '');
  }));
  {
    const pg = await (await b.newContext()).newPage();
    await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
    await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Casi'); await pg.click('form button'); await pg.waitForTimeout(400);
    const k = await pg.evaluate(casi); ko += k.length; console.log(k.length ? 'casi sbagliati: ' + k.join(' | ') : 'altri casi: tutto a posto');
  }
  console.log(ko ? `PROBLEMI: ${ko}` : 'OK: ogni offerta accettata si firma');
  await b.close(); process.exit(ko ? 1 : 0);
})();
