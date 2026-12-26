// All-Star Weekend: inviti, scelte, gare, partita, premi, Lega → Premi, salvataggio vecchio.
// node tools/test_allstar.js [telefono] [cartella foto]
const { chromium, devices } = require('playwright');
const path = require('path');
const dev = process.argv[2] || 'iPhone 15', out = process.argv[3];
(async () => {
  const b = await chromium.launch(), pg = await (await b.newContext({ ...devices[dev] })).newPage();
  pg.setDefaultTimeout(6000);
  const bad = []; const ok = (c, m) => { if (!c) bad.push(m); };
  pg.on('pageerror', e => bad.push('errore: ' + e.message));
  const shot = async n => { if (out) await pg.screenshot({ path: path.join(out, `${n}-${dev.replace(/ /g, '')}.png`) }); };
  const fits = async n => ok(await pg.evaluate(() => { const p = document.querySelector('.as-panel') || document.documentElement; return p.scrollWidth <= p.clientWidth && document.documentElement.scrollWidth <= innerWidth; }), n + ': esce dai bordi');
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await pg.evaluate(() => { try { localStorage.setItem('hoopAgent.benvenuto', '1'); } catch (e) {} }); await pg.reload();
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Stelle'); await pg.click('form button'); await pg.waitForTimeout(1200);
  await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; S.lgOpen = true; UI.showWeek = a => a && a(); window.trackPlay = () => {}; genWeeklyEvents = () => {}; rivalAssaultWeek = () => {};
    window.go = (ph, w) => { let i = 0; while (!(S.phase === ph && (!w || S.week === w)) && i++ < 70) { S.inbox = []; S.cash = 1e6; advance(); } };
    window.take = p => { if (!S.clients.includes(p.id)) S.clients.push(p.id); Object.assign(p, { agency: S.agency, comm: 3, morale: 60, injury: 0 }); return p; };
    go('reg', 11);
    // quattro clienti fatti apposta: una stella, un tiratore, uno schiacciatore e un play
    const best = k => asPool().filter(p => !isClient(p) && p.ovr >= 74 && !p.injury).sort((a, b) => asGift(b, k) - asGift(a, k))[0];
    window.star = take(asTop('U').find(p => !isClient(p))).id;
    for (const k of AS_ORDER) take(best(k)).hype = 100;
    S.inbox = []; S.cash = 1e6; advance();
  });
  const inv = await pg.evaluate(() => {
    const A = S.asg, e = [];
    if (S.week !== 12) e.push('settimana ' + S.week);
    if (A.U.length !== 12 || A.M.length !== 12 || A.U.some(i => P(i).nat !== 'USA') || A.M.some(i => P(i).nat === 'USA')) e.push('dodici americani e dodici dal resto del mondo');
    for (const k of AS_ORDER) { if (A[k].L.length !== AS_C[k].n) e.push('partecipanti ' + k); if (A[k].L.filter(x => S.clients.includes(x.id)).length > 1) e.push('più di un cliente in ' + k); }
    const ids = AS_ORDER.flatMap(k => A[k].L.map(x => x.id)); if (new Set(ids).size !== ids.length) e.push('lo stesso giocatore in due gare');
    if (S.inbox.length !== 3) e.push('tre inviti attesi, arrivati ' + S.inbox.map(x => x.ev));
    // la percentuale scritta è quella vera
    for (const x of S.inbox) { const k = AS_ORDER.find(c => AS_C[c].ev === x.ev); for (const st of [0, 1]) { let w = 0; const L = A[k].L.map(q => q.id === x.pid ? { ...q, st } : q); for (let i = 0; i < 4000; i++) if (asRun(k, L).win === x.pid) w++; if (Math.abs(w / 4000 - x.data.asp[st]) > 0.05) e.push(`probabilità ${k} ${w / 4000} ${x.data.asp[st]}`); } }
    if (condOk(EVENTS.find(x => x.id === 'vacanza'), P(star))) e.push('una stella non va alle Maldive durante l\'All-Star');
    UI.go('week'); return { e, asp: S.inbox.map(x => [x.ev, ...x.data.asp]) };
  });
  bad.push(...inv.e); console.log(JSON.stringify(inv.asp));
  await pg.waitForTimeout(300); await pg.evaluate(() => { hideToast(); document.querySelector('.ev').scrollIntoView(); }); await shot('1-inviti'); await fits('inviti');
  // rinuncia alla gara di skill, gli altri partecipano rischiando
  await pg.evaluate(() => {
    const of = id => S.inbox.find(x => x.ev === id);
    window.quit = of('gara_skill').pid; window.dunk = of('gara_schiacciate').pid; window.three = of('tiro_da_tre').pid;
    resolveEvent(of('gara_skill').id, 2); resolveEvent(of('gara_schiacciate').id, 1); resolveEvent(of('tiro_da_tre').id, 0);
  });
  ok(await pg.evaluate(() => S.asg.sk.L.length === 6 && !S.asg.sk.L.some(x => x.id === quit)), 'chi rinuncia viene sostituito');
  await shot('2-scelte');
  await pg.evaluate(() => { window.before = { c: S.seasonIncome, a: P(star).career.allstar }; P(star).injury = 3; for (const id of [dunk, three]) P(id).injury = 0; simWeekGames = () => {}; hurtWeek = () => {}; AS_HURT.p = 0; advance(); });
  await pg.waitForTimeout(500);
  ok(await pg.locator('#as-watch').isVisible(), 'si apre il weekend'); await fits('apertura'); await shot('3-apertura');
  const res = await pg.evaluate(() => {
    const A = S.asg, G = A.gm, e = [];
    if (P(star).career.allstar !== before.a + 1) e.push('un infortunato resta All-Star');
    if ([...G.U, ...G.M].some(x => x.id === star)) e.push('un infortunato non gioca la partita');
    if (G.U.length !== 12 || G.M.length !== 12) e.push('dodici in campo per parte');
    if (G.U.reduce((t, x) => t + x.p, 0) !== G.u || G.M.reduce((t, x) => t + x.p, 0) !== G.m) e.push('i punti non tornano');
    if (G.u === G.m || (G.u > G.m ? 'U' : 'M') !== G.win || !G[G.win].some(x => x.id === G.mvp)) e.push('vincitore o MVP sbagliato');
    for (const k of AS_ORDER) { const s = [...A[k].r2].sort((a, b) => k === 'sk' ? a.v - b.v : b.v - a.v); if (s[0].id !== A[k].win || (s[1] && s[1].v === s[0].v)) e.push('vincitore ' + k); }
    for (const r of [...A.t3.r1, ...A.t3.r2]) if ([...r.s].reduce((t, c, i) => t + (+c ? asBall(i) : 0), 0) !== r.v || r.v > 40) e.push('punti da tre');
    if ([...'1'.repeat(27)].reduce((t, c, i) => t + asBall(i), 0) !== 40) e.push('il massimo da tre è 40');
    for (const r of A.dk.r1) if (r.d[0].v + r.d[1].v !== r.v || r.d[0].n === r.d[1].n) e.push('schiacciate');
    if (A.dk.r1.find(x => x.id === dunk).d[0].n !== AS_CAR) e.push('l\'auto promessa');
    { const c = P(three).career.asr.t3, b = Math.max(...[...A.t3.r1, ...A.t3.r2].filter(x => x.id === three).map(x => x.v)); if (c.n !== 1 || c.b !== b) e.push('statistiche delle gare'); }
    for (const m of A.mine) if (m.me <= 0 || !P(m.pid).career.aw) e.push('premio');
    return e;
  });
  bad.push(...res);
  await pg.click('#as-watch'); await pg.waitForTimeout(3600); await fits('skill'); await shot('4-skill');
  await pg.click('#as-end'); await pg.waitForTimeout(1700); await fits('classifica skill'); await shot('5-classifica-skill');
  ok(await pg.locator('.as-board .as-row').count() === 6, 'sei in classifica');
  await pg.click('#as-go'); await pg.click('#as-go'); await pg.click('#as-go'); await pg.click('#as-go'); await pg.waitForTimeout(3500); await fits('tre'); await shot('6-tre');
  await pg.click('#as-end'); await pg.waitForTimeout(1700); await fits('classifica tre'); await shot('7-classifica-tre'); await pg.click('#as-go');
  const at = await pg.evaluate(() => S.asg.dk.r1.findIndex(r => r.id === dunk)); for (let i = 0; i < at; i++) await pg.click('#as-go');
  await pg.waitForTimeout(1250); await shot('8-schiacciate-volo'); await pg.waitForTimeout(3000); await fits('schiacciate'); await shot('8-schiacciate');
  const sums = await pg.evaluate(() => [...document.querySelectorAll('.as-cards')].every(c => [...c.querySelectorAll('i')].reduce((t, x) => t + +x.textContent, 0) === +c.querySelector('b').textContent)); ok(sums, 'i voti dei giudici sommano al totale');
  await pg.waitForTimeout(2200); ok(await pg.evaluate(() => UI.as.i) >= at + 1 || await pg.locator('.as-champ').count(), 'si va avanti da soli');
  if (await pg.locator('#as-end').count()) await pg.click('#as-end'); await pg.click('#as-go');
  for (let i = 0; i < 3; i++) await pg.click('#as-go'); await pg.waitForTimeout(300); await fits('partita'); await shot('9-partita');
  await pg.click('#as-end'); await pg.waitForTimeout(1700); await fits('finale'); await shot('10-finale');
  await pg.locator('.as-champ .tap').click(); await pg.waitForTimeout(200); ok(await pg.locator('.modal-box').isVisible(), 'l\'MVP apre la scheda'); await pg.evaluate(() => UI.closeModal());
  await pg.click('#as-go'); await pg.waitForTimeout(500); await fits('riassunto'); await shot('11-riassunto');
  await pg.click('#as-close'); ok(await pg.locator('#weekres').isHidden(), 'Continua chiude'); ok(!(await pg.evaluate(() => UI.advancing)), 'il gioco riprende');
  await pg.evaluate(() => { UI.go('league'); UI.awI = null; UI.open('league', 'aw'); }); await pg.waitForTimeout(200);
  ok(await pg.locator('.as-hist').isVisible(), 'Lega → Premi mostra il weekend'); await fits('premi'); await shot('12-lega-premi');
  await pg.evaluate(() => { UI.player(three, 'car'); document.querySelector('.modal-box dl')?.scrollIntoView(); }); await pg.waitForTimeout(200);
  ok(/record \d+ punti su 40/.test(await pg.locator('.modal-box').innerText()), 'le gare nella scheda'); await shot('13-scheda'); await pg.evaluate(() => UI.closeModal());
  // gli stranieri nella lega devono restare circa uno su quattro
  const fs = await pg.evaluate(() => foreignShare()); ok(fs > 0.16 && fs < 0.35, 'stranieri nella lega: ' + fs);
  await pg.click('#as-again'); ok(await pg.locator('#as-res').isVisible(), 'si può riguardare'); await pg.click('#as-res'); await pg.click('#as-close');
  // salvataggio vecchio, fermo alla 12ª settimana senza convocati; poi lega chiusa senza clienti in America
  const old = await pg.evaluate(() => {
    const e = []; UI.autoPo = true; go('po'); go('reg', 12); S.asg = undefined; S.awards = undefined; S.inbox = []; UI.autoPo = false; advance();
    if (!S.asg || !S.asg.done) e.push('un salvataggio vecchio deve giocare il weekend'); UI.asClose();
    UI.autoPo = true; go('po'); go('reg', 12); UI.autoPo = false; checkLeagueDoor = () => {}; S.lgOpen = false; S.clients = []; S.inbox = []; advance();
    if (UI.as || asOn()) e.push('con la lega chiusa e nessun cliente non si vede nulla');
    if (JSON.stringify(S.asg).length > 14000) e.push('salvataggio troppo pesante: ' + JSON.stringify(S.asg).length);
    return e;
  });
  bad.push(...old);
  console.log(dev, '·', bad.length ? bad : 'All-Star Weekend: tutto a posto');
  await b.close(); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
