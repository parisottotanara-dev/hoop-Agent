/* Errori "sciocchi" di logica (richiesta dell'utente del 23/12/2026): nomi e numeri doppi, partite d'estate,
   infortunati in campo, offerte e cessioni a mercato chiuso, promesse, presidente che tratta con se stesso…
   Uso: node tools/test_logica.js [stagioni] */
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const seasons = +process.argv[2] || 3, b = await chromium.launch(), pg = await b.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  const URL0 = 'file://' + path.join(__dirname, '..', 'index.html');
  await pg.goto(URL0);
  await pg.fill('#f-agent', 'A'); await pg.fill('#f-agency', 'B'); await pg.click('form button');
  const r = await pg.evaluate(seasons => {
    Tutorial.end(); S.missionsDone = true; UI.render = () => {}; UI.showWeek = UI.showCup = UI.showDraft = UI.showAwards = a => a && a();
    UI.autoPo = true; UI.gameOver = () => {}; window.save = () => {}; window.toast = () => {};
    const bad = {}, n = { imprevisti: 0, offerte: 0, richieste: 0 };
    const no = (k, t) => { (bad[k] = bad[k] || []).push(t); };
    const E = id => EVENTS.find(e => e.id === id), ok = (cond, k, t) => { if (!cond) no(k, t); };
    const take = p => { if (!isClient(p)) { p.agency = S.agency; p.comm = 3; p.morale = 60; S.clients.push(p.id); } return p; };
    const rich = () => { S.cash = 2e7; S.rep = 70; S.over = false; S.debtWeeks = 0; S.lgOpen = true; };
    const dup = () => {
      const m = {}; for (const p of Object.values(S.players)) if (!p.retired) m[p.name] = (m[p.name] || 0) + 1;
      for (const k in m) if (m[k] > 1) no('1 nomi doppi', k);
      for (const t of S.teams) { const l = rosterOf(t.id).map(p => p.num); if (new Set(l).size < l.length || l.includes(undefined)) no('2 numeri doppi', `${t.name} ${S.phase}${S.week}`); }
    };
    dup();
    const PLAY = EVENTS.filter(e => e.cond && e.cond.play), seenO = {}, seenE = new Set();
    let evs = 0;
    for (let i = 0; i < TURNS_PER_YEAR * seasons; i++) {
      rich(); S.staff.office = 10;
      const pool = shuffle(Object.values(S.players).filter(p => !p.retired && !isClient(p) && (p.team != null || p.school)));
      while (clients().length < 16 && pool.length) take(pool.pop());
      if (S.phase === 'reg' && S.week === 5) for (const p of clients().filter(p => p.team != null).slice(0, 4)) toFA(p); // qualcuno senza squadra
      const was = S.phase, inj = clients().filter(p => p.injury).map(p => [p, p.injury]);
      advance(); dup();
      if (was === 'fa') for (const [p, w] of inj) ok(p.injury === w - 1, '5 non guarisce d\'estate', `${p.name} ${w} -> ${p.injury}`);
      for (const o of S.offers) if (!o.ext && S.phase === 'reg' && !seenO[o.id]) { seenO[o.id] = 1; n.offerte++; }
      for (const o of S.offers) if (!o.ext) ok(tMktOpen(o.teamId), '7 offerta a mercato chiuso', `${S.teams[o.teamId].name} sett. ${S.week}`);
      for (const p of clients()) if (p.tradeReq && !seenE.has(p.id + '-' + p.tradeReq.season)) { seenE.add(p.id + '-' + p.tradeReq.season); n.richieste++; ok(canMove(p), '13 chiede la cessione a mercato chiuso', p.name + ' ' + S.week); }
      for (const p of clients()) for (const e of PLAY) if (condOk(e, p)) ok(S.phase === 'reg' && !p.injury && p.team != null && p.gp > 0, '3-4 partita impossibile', e.id);
      for (const e of S.inbox) {
        n.imprevisti++; const p = e.pid != null && P(e.pid);
        ok(!/\{\w+\}/.test(e.title + e.text), 'segnaposto', e.text);
        if (p && ['rivalita', 'aiuta_rivale', 'offeso'].includes(e.ev)) { const N = Object.values(S.players).find(x => x.name === e.data.n); ok(!N || (N.team !== p.team && isEuT(teamOf(N)) === isEuT(teamOf(p))), '18 avversario sbagliato', e.data.n); }
      }
      for (const e of [...S.inbox]) resolveEvent(e.id, randi(0, E(e.ev).choices.length - 1));
    }
    // --- casi preparati uno per uno, a stagione in corso
    const to = (ph, w) => { let k = 0; while (!(S.phase === ph && S.week === w) && k++ < 70) { rich(); S.inbox = []; advance(); } S.inbox = []; };
    const lgP = () => take(shuffle(Object.values(S.players)).find(p => p.team != null && !isEuT(teamOf(p)) && p.ovr >= 72 && p.ovr <= 78 && p.age < 29 && p.gp > 3 && !p.injury && !p.star && !p.vip));
    to('reg', 10);
    let p = lgP(), t = teamOf(p); t.w = 3; t.l = 20;
    const dc = depthChart(t.id).get(p.id);
    ok(condOk(E('panchina'), p) === (dc.min <= 14), '9 panchina', dc.min);
    ok(condOk(E('scambio'), p), '8 cessione a mercato aperto', 'deve poter uscire');
    ok(condOk(E('vacanza'), p), '12 All-Star', 'alla 10ª settimana deve poter uscire');
    p.injury = 4; for (const e of PLAY) ok(!condOk(e, p), '4 infortunato in campo', e.id); p.injury = 0;
    p.exAg = null; ok(!condOk(E('causa'), p), '23 ex agente', 'mai avuto'); p.exAg = 'X'; ok(condOk(E('causa'), p), '23 ex agente', 'avuto');
    p.look = { ...p.look, tattoo: 'face', hair: 'bald' }; ok(!condOk(E('tatuaggio_faccia'), p) && !condOk(E('rasato'), p), '15 look già fatto', '');
    p.morale = 20; p.comm = 1; ok(!condOk(E('rivale'), p), '16 commissione al minimo', '1%'); p.comm = 3; ok(condOk(E('rivale'), p), '16 commissione', '3%');
    const g = p.gp, q = p.pts; p.gp = 25; p.pts = 25 * 18.6; ok(condOk(E('clausola'), p), '17 bonus', '18,6');
    S.inbox = []; createEvent(E('clausola'), p); ok(S.inbox[0].text.includes('18,6'), '17 bonus', S.inbox[0].text); S.inbox = [];
    p.pts = 25 * 14; ok(!condOk(E('clausola'), p), '17 bonus', '14'); p.gp = g; p.pts = q;
    p.sponsors = []; createEvent(E('antidoping'), p); S.inbox[0].data.sp = 0; const rnd = Math.random; Math.random = () => 0.999; resolveEvent(S.inbox[0].id, 0); Math.random = rnd;
    ok(!/sponsor/.test(JSON.stringify(S.evDone.at(-1))), '21 sponsor che non ha', JSON.stringify(S.evDone.at(-1))); p.injury = 0; p.ovr = Math.max(p.ovr, 72);
    S.clients = S.clients.slice(0, 5); take(p); ok(condOk(E('gemello'), p), '14 gemello', 'la prima volta'); makeTwin(p);
    const tw = Object.values(S.players).find(x => x.twin === p.id); ok(tw && !condOk(E('gemello'), p) && !condOk(E('gemello'), tw), '14 gemello', 'una volta sola');
    const it = euTeams('ITA')[0], ip = take(rosterOf(it.id).find(x => !x.injury)); ip.ovr = 72; ok(!condOk(E('cucina'), ip) && !condOk(E('sfilata'), ip), '19 volo per l\'Italia', it.name);
    // 10: promessa in Europa
    for (const [i, want] of [[0, true], [11, false]]) { const c = euStandings('ESP')[i], x = take(rosterOf(c.id)[0]); x.morale = 50; x.promises = [{ k: 'contender', season: S.season, base: 0 }]; ok(/primi quattro/.test(promLabel(x, 'contender')), '10 promessa', 'testo'); const o = clients().filter(y => y !== x).map(y => [y, y.promises]); o.forEach(([y]) => { y.promises = []; }); checkPromises(); o.forEach(([y, v]) => { y.promises = v; }); ok((x.morale > 50) === want, '10 promessa', `${i + 1}º posto: ${x.morale}`); }
    // 11 e 22: presidente
    const ct = euTeams('GRC')[3], cp = take(rosterOf(ct.id).find(x => !x.injury)); cp.ovr = 73; S.cash = 1e9; S.unl.investimenti = true; ct.w = 1; ct.l = 12;
    ok(condOk(E('scambio'), cp), '11 presidente', 'prima dell\'acquisto deve poter uscire'); createEvent(E('scambio'), cp);
    S.news = []; for (let i = 0; i < 20; i++) buyStake(ct.id);
    ok(presOn(ct.id), '11 presidente', 'acquisto'); ok(!S.inbox.some(e => e.ev === 'scambio'), '11 presidente', 'imprevisto già in Home');
    for (const id of ['scambio', 'panchina', 'coach_lite', 'capitano', 'figlio', 'ruolo']) ok(!condOk(E(id), cp), '11 presidente', id);
    ok(!S.news.some(x => /nello Staff/.test(x.text)), '22 ufficio nello Staff', '');
    // 13: scontentissimo a mercato aperto lo chiede, a mercato chiuso aspetta e non se la prende
    const hp = happiness, sad = x => { const h = hp(x); return h && { ...h, tot: -0.9 }; };
    to('reg', 12); p = lgP(); p.tradeReq = null; p.tradeDone = null; p.pref = 'vincere'; happiness = sad; tradeRequests(); ok(p.tradeReq, '13 richiesta', 'a mercato aperto deve chiederlo');
    S.week = 18; const m0 = p.morale; tradeRequests(); ok(p.morale === m0, '13 richiesta', 'il rapporto cala a mercato chiuso'); p.tradeReq = null; tradeRequests(); ok(!p.tradeReq, '13 richiesta', 'a mercato chiuso'); happiness = hp; S.week = 12;
    // 8 e 12: dopo la chiusura
    to('reg', 20); p = lgP(); t = teamOf(p); t.w = 5; t.l = 60;
    ok(!condOk(E('scambio'), p), '8 cessione a mercato chiuso', ''); for (const id of ['vacanza', 'gara_schiacciate', 'tiro_da_tre']) ok(!condOk(E(id), p), '12 All-Star fuori tempo', id);
    // 6: crociato a fine stagione
    p.age = 25; p.years = 3; applyFx({ inj: 30 }, { data: {} }, p); const w0 = p.injury; to('fa', 1);
    ok(p.injury > 0 && p.injury < w0, '6 crociato guarito', `${w0} -> ${p.injury}`); const w1 = p.injury; to('fa', 3); ok(p.injury === w1 - 2, '5 estate', `${w1} -> ${p.injury}`);
    // 3 e 20: estate e Olimpiadi
    for (const x of clients()) for (const id of ['vacanza', 'panchina', 'hater', 'matrimonio', 'cucina', 'chiede_camp']) ok(!condOk(E(id), x), '3 d\'estate', id);
    const y = take(shuffle(Object.values(S.players)).find(x => x.ovr >= 79 && x.team != null)), s0 = S.season;
    S.season = 2028; const a = condOk(E('olimpiadi'), y); S.season = 2027; const c = condOk(E('olimpiadi'), y); S.season = s0; ok(a && !c, '20 Olimpiadi', `${a} ${c}`);
    // salvataggio vecchio con omonimi e numeri doppi
    const l = Object.values(S.players).filter(x => x.team != null && !isClient(x) && !x.star && !x.vip).slice(0, 4), cl = clients().find(x => x.team != null);
    l[0].name = l[1].name = cl.name; l[2].num = l[3].num = 7; for (const x of Object.values(S.players)) { delete x.numT; delete x.evOnce; delete x.exAg; }
    const save = JSON.stringify(S);
    return { bad, n, save, nome: cl.name, id: cl.id, tot: Object.keys(S.players).length };
  }, seasons);
  // si ricarica come farebbe un telefono con la partita di prima
  await pg.evaluate(s => { localStorage.setItem(SAVE_KEY, s); window.onbeforeunload = null; }, r.save);
  await pg.goto(URL0);
  const old = await pg.evaluate(({ id, nome }) => {
    const m = {}; for (const p of Object.values(S.players)) if (!p.retired) m[p.name] = (m[p.name] || 0) + 1;
    return { cliente: P(id).name === nome, doppi: Object.values(m).filter(x => x > 1).length,
      numeri: S.teams.filter(t => { const l = rosterOf(t.id).map(p => p.num); return new Set(l).size < l.length; }).length };
  }, r);
  if (!old.cliente || old.doppi || old.numeri) r.bad['salvataggio vecchio'] = [JSON.stringify(old)];
  console.log(`${seasons} stagioni: ${r.n.imprevisti} imprevisti, ${r.n.offerte} offerte in stagione, ${r.n.richieste} richieste di cessione, ${r.tot} giocatori`);
  for (const [k, v] of Object.entries(r.bad)) console.log(`❌ ${k}: ${v.length} volte, per esempio ${v.slice(0, 3).join(' | ')}`);
  if (errs.length) console.log('Errori JS:', [...new Set(errs)].slice(0, 5));
  console.log(Object.keys(r.bad).length || errs.length ? 'NON SUPERATO' : '✅ Nessun errore di logica');
  await b.close(); process.exit(Object.keys(r.bad).length || errs.length ? 1 : 0);
})();
