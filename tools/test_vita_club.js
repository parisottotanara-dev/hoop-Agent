// La vita del club (club_life.js): lavori, sponsor, giovanili, Draft del presidente, derby, imprevisti, trofei, maglie ritirate, traguardi.
// Uso: node tools/test_vita_club.js   (circa mezzo minuto; controlla anche che ogni pagina stia in 320 px)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 320, height: 568 } }), p = await ctx.newPage(), errs = []; let bad = 0;
  p.on('pageerror', e => errs.push(e.message));
  const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'ok  ' : 'NO  ') + n + (v || x == null ? '' : ' → ' + JSON.stringify(x))); };
  await p.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await p.fill('#f-agent', 'T'); await p.fill('#f-agency', 'Sim'); await p.click('form button'); await p.waitForTimeout(1200);
  await p.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; S.lgOpen = true; UI.autoPo = true;
    for (const k of ['showWeek', 'showCup', 'openCup', 'showDraft', 'showAwards']) UI[k] = f => f && f();
    window.EU = S.teams.find(t => t.abbr === 'NAP').id; window.US = S.teams.find(t => t.abbr === 'CHA').id;
    S.stakes = { [EU]: 100, [US]: 100 }; for (const id of [EU, US]) { pres(id).cash *= 10; }
    window.go = () => { S.inbox = []; S.cash = 5e7; S.over = false; advance(); };
    window.to = (ph, w) => { for (let i = 0; i < 80 && !(S.phase === ph && (!w || S.week === w)); i++) go(); };
  });
  const T = f => p.evaluate(f);

  // lavori
  let r = await T(() => { const r = pres(EU), c = r.cash, s0 = presSeats(EU), no = workWhy(EU, 'anello'); workStart(EU, 'curva'); const paid = c - r.cash === workCost(EU, 'curva'), less = presSeats(EU) < s0, two = workWhy(EU, 'bar'); for (let i = 0; i < 8; i++) go(); return { no, paid, less, two, done: workHas(EU, 'curva'), more: presSeats(EU) > s0, an: workWhy(EU, 'anello') }; });
  ok('la curva si paga, toglie posti durante i lavori e poi ne aggiunge', r.paid && r.less && r.done && r.more, r);
  ok('un cantiere alla volta, il secondo anello solo dopo la curva', /curva/.test(r.no) && r.two === 'Un cantiere alla volta.' && r.an === '', r);
  // sponsor
  r = await T(() => { to('fa', 1); const r = pres(EU), pay = kitPay(EU, r.kitO[3]), f0 = fanTarget(EU); kitSign(EU, 3); const f1 = fanTarget(EU), k = r.kit; nameSign(EU, 0); return { d: Math.abs(k.wk * yearLeft() - pay) < 40, pay: k.v === pay, f: f0 - f1, nm: hallName(EU), again: kitSign(EU, 0).type }; });
  ok('lo sponsor paga in tutto la cifra promessa e i tifosi reagiscono', r.d && r.pay && r.f === 6 && r.again === 'warn', r);
  r = await T(() => { to('reg', 6); return { lv: pres(US).kit && pres(US).kit.lv, n: nameNow(US) }; });
  ok('se non scegli, sulla maglia firma quello serio; il nome del palazzetto resta', r.lv === 0 && !r.n, r);
  // giovanili
  r = await T(() => { to('fa', 1); for (const p of rosterOf(EU).filter(p => !isClient(p)).sort((a, b) => a.ovr - b.ovr).slice(0, 3)) toFA(p); const l = lifeKids(EU).filter(p => p.age >= 17), k = l[0], n = rosterOf(EU).length, f = pres(EU).fans, sal = kidSal(EU, k), why = kidWhy(EU, k), m = kidUp(EU, k.id); return { n: l.length, why, up: k.team === EU && !k.school && k.salary === sal && k.years === 3, one: rosterOf(EU).length === n + 1, f: pres(EU).fans - f, sell: presListWhy(EU, k), m: m.msg }; });
  ok('ogni estate almeno due ragazzi, e quello scelto entra in prima squadra', r.n >= 2 && r.up && r.one && r.f > 0, r);
  // Draft
  r = await T(() => { to('draft'); const out = [], seen = []; for (let g = 0; g < 6 && draftMine(US); g++) { const w = draftMine(US), l = draftLeft(S.dp), me = l[Math.min(3, l.length - 1)]; seen.push(...S.dp.seq); draftTake(US, me.id); out.push([w.n, me.id]); } const seq = [...S.dp.seq]; go(); const pk = S.lastDraft.picks; return { out, same: seq.every((id, i) => pk[i].pid === id), mine: out.map(([n, id]) => [pk[n - 1].pid === id, P(id).team === US]), n: pk.length, uniq: new Set(pk.map(x => x.pid)).size, dp: S.dp }; });
  ok('al Draft tocca a te: chi scegli arriva da voi e resta, e quello che hai visto è quello che succede', r.out.length >= 1 && r.same && r.mine.every(x => x[0] && x[1]) && r.n === r.uniq && r.dp === undefined, r);
  r = await T(() => { to('reg', 2); to('draft'); const w = draftMine(US); go(); return { w: !!w, n: S.lastDraft.picks.length, own: S.lastDraft.picks.some(x => x.tid === US) }; });
  ok('se non scegli, il Draft va avanti da solo', r.w && r.n >= 55 && r.own, r);
  // derby
  r = await T(() => { const o = []; for (const w of DERBY) { to('reg', w); for (const id of [EU, US]) { const v = lifeRival(id), g = S.nextRound[id], back = S.nextRound[v.tid]; o.push(g.opp === v.tid && back.opp === id && g.home !== back.home); } const ids = Object.keys(S.nextRound); o.push(ids.every(k => S.nextRound[S.nextRound[k].opp].opp === +k)); const b4 = [EU, US].map(id => pres(id).riv.w + pres(id).riv.l); go(); [EU, US].forEach((id, i) => o.push(pres(id).riv.w + pres(id).riv.l === b4[i] + 1)); } return { o, h: DERBY.map(w => derbyHome(EU, w)), k: pres(EU).riv.k !== pres(US).riv.k }; });
  ok('due derby l\'anno, uno in casa e uno fuori, contati una volta sola e con il calendario in ordine', r.o.every(Boolean) && r.h[0] !== r.h[1] && r.k, r);
  // imprevisti: ogni scelta funziona, il costo è quello scritto, una scelta è sempre gratis e i racconti ci sono
  r = await T(() => {
    const no = []; to('reg', 3);
    for (const d of PEV) for (let i = 0; i < d.ch.length; i++) for (const res of d.ch[i].p ? [0, 1] : [1]) {
      if (d.ch[i].sell) continue;
      const r = pres(EU), pid = rosterOf(EU)[0].id; r.cash = 5e6; r.fans = 50; P(pid).morale = 50; r.bst = r.push = r.evR = null; r.bet = 0;
      r.ev = { k: d.k, pid: d.cli ? pid : undefined, v: 1e7 }; const card = UI.pevCard(EU, r.ev), c = d.ch[i], cost = pevC(EU, c), ch = Math.random; Math.random = () => res ? 0 : 0.9999; const x = pevDo(EU, i); Math.random = ch;
      const o = res ? c.ok : c.ko, want = 5e6 - cost + (o.m ? lifePc(EU, o.m) : 0);
      if (!x.done || !o.t || /undefined|NaN|\[object/.test(card + r.evR.s + r.evR.t) || Math.abs(r.cash - want) > 1 || (o.f || 0) !== Math.round(r.fans - 50) || (cost && !card.includes(fmt$(cost)))) no.push([d.k, i, res, r.cash, want, r.fans]);
      if (c.p && !card.includes(Math.round(c.p * 100) + '%')) no.push([d.k, i, 'percentuale']);
    }
    for (const d of PEV) if (d.ch[d.d].c || d.ch[d.d].p) no.push([d.k, 'default']);
    pres(EU).ev = pres(EU).evR = null; return no;
  });
  ok('imprevisti: costi, tifosi, percentuali e racconti tornano in tutte le scelte', !r.length, r);
  r = await T(() => { UI.autoPo = false; const r = pres(EU), n = S.turn; UI.tab = 'home'; UI.render(); r.ev = { k: 'pioggia' }; go(); const stop = S.turn === n, tab = UI.tab, card = !!document.getElementById('vc-ev'), btn = document.getElementById('t-adv').textContent; UI.pevGo(EU, 2); go(); const on = S.turn > n; UI.autoPo = true; pres(EU).ev = pres(US).ev = null; return { stop, tab, card, btn, on }; });
  ok('finché non decidi l\'imprevisto non si va avanti, e il gioco ti ci porta', r.stop && r.tab === 'pres' && r.card && /Decidi/.test(r.btn) && r.on, r);
  r = await T(() => { let n = 0; const y0 = S.season, last = {}, gaps = []; let lt = null; while (S.season < y0 + 12) { go(); for (const id of [EU, US]) if (pres(id).ev && pres(id).evT === S.turn) { n++; if (lt != null) gaps.push(S.turn - lt); lt = S.turn; } } return { y: n / 12, min: Math.min(...gaps) }; });
  console.log('    imprevisti da presidente a stagione: ' + r.y.toFixed(1)); ok('gli imprevisti da presidente sono pochi e mai vicini', r.y >= 0.7 && r.y <= 2.3 && r.min >= 8, r);
  await T(() => { to('reg', 3); });
  // cliente in panchina
  r = await T(() => { const l = rosterOf(EU).sort(rotCmp), p = l.filter(x => !x.injury)[9] || l[l.length - 1], m0 = (depthChart(EU).get(p.id) || {}).min || 0; pres(EU).push = { pid: p.id, until: S.turn + 5 }; const m1 = (depthChart(EU).get(p.id) || {}).min || 0; pres(EU).push = null; return { m0, m1 }; });
  ok('chi raccomandi all\'allenatore gioca davvero di più', r.m1 > r.m0, r);
  // maglie ritirate e traguardi
  r = await T(() => { const r = pres(EU), w = rosterOf(EU)[0], num = w.num; r.leg = r.leg || {}; r.leg[99999] = { n: 'Aldo Bandiera', num, s: 6, ti: 1, y: S.season }; const a = retAble(EU).length, m = retDo(EU, 99999), again = retAble(EU).length; go(); go(); r.leg[99998] = { n: 'Ugo Secondo', num: 77, s: 5, ti: 0, y: S.season }; return { a, t: m.type, used: rosterOf(EU).some(x => x.num === num), again, twice: retDo(EU, 99998).type, rep: S.rep }; });
  ok('la maglia ritirata non la indossa più nessuno, una cerimonia l\'anno', r.a >= 1 && r.t === 'goal' && !r.used && r.twice === 'warn', r);
  r = await T(() => { const n = S.rep; pres(EU).full = 30; pres(US).titles = [{ season: 'x', w: 'Campioni della lega' }]; pres(EU).titles = [{ season: 'x', w: EU_CUP }]; lifeGoals(); const a = S.rep; lifeGoals(); return { up: a > n, once: S.rep === a, d: Object.keys(S.lifeG) }; });
  ok('i traguardi si prendono una volta sola e fanno crescere la reputazione', r.up && r.once && r.d.includes('full') && r.d.includes('due'), r);
  // pagine a 320 px
  const wide = () => p.evaluate(() => document.documentElement.scrollWidth > 320 || [...document.querySelectorAll('.pr *')].some(e => { const q = e.getBoundingClientRect(); return q.width && (q.right > 321 || q.left < -1) && !e.closest('svg'); }));
  for (const [n, f] of [['giovanili', () => UI.presGo('giov', EU)], ['trofei', () => UI.presGo('trof', EU)], ['lavori', () => { UI.hallT = 'lav'; UI.presGo('hall', US); }], ['sponsor', () => { pres(EU).kit = pres(EU).nam = null; pres(EU).kitO = sponNew(); pres(EU).namO = sponNew(1); UI.hallT = 'spo'; UI.presGo('hall', EU); }], ['nome', () => { UI.sponT = 1; UI.render(); }], ['derby e imprevisto', () => { pres(EU).ev = { k: 'miliardo', v: 12345000 }; pres(EU).dby = { s: S.season, w: S.week }; UI.presGo('ros', EU); }]]) {
    await p.evaluate(f); await p.waitForTimeout(80); ok('la pagina ' + n + ' sta nello schermo piccolo', !(await wide()));
  }
  // il miliardario
  await p.evaluate(() => { hideToast(); S.inbox = []; });
  await p.evaluate(() => UI.pevGo(EU, 0)); await p.click('#pr-ok');
  r = await T(() => ({ own: presOn(EU), got: S.cash > 5e7 + 1.2e7, buy: buyStake(EU).type, tab: UI.tab, us: presOn(US) }));
  ok('vendere al miliardario: soldi all\'agenzia, squadra persa e non ricomprabile', !r.own && r.got && r.buy === 'warn' && r.us && r.tab === 'pres', r);
  // un salvataggio di prima, senza nessuno dei campi nuovi
  r = await T(() => { const r = pres(US); for (const k of ['works', 'work', 'kit', 'kitO', 'nam', 'namO', 'riv', 'dby', 'ev', 'evR', 'evT', 'evOld', 'leg', 'legS', 'ret', 'lifeS', 'kidW', 'kidSt', 'bst', 'push', 'bet']) delete r[k]; delete S.lifeG; delete S.dp; for (const v of ['ros', 'hall', 'fans', 'trof', 'mkt', 'coach']) UI.presGo(v, US); for (let i = 0; i < 34; i++) go(); return !!pres(US).riv; });
  ok('le partite salvate prima funzionano', r);
  ok('nessun errore in pagina', !errs.length, errs.slice(0, 3));
  await b.close(); console.log(bad ? `${bad} prove fallite` : 'Tutto a posto.'); process.exit(bad ? 1 : 0);
})();
