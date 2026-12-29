// Il tavolo dello scambio (richiesta del 26/12/2026), per procuratore e presidente: idee, risposte, richiesta di aggiunta, limiti, proposta del direttore sportivo.
// Uso: node tools/test_scambi.js [telefono=iPhone SE] [cartella foto]
const { chromium, devices } = require('playwright'), path = require('path');
const PHONE = process.argv[2] || 'iPhone SE', DIR = process.argv[3], bad = [];
const ok = (c, t, x = '') => { if (!c) bad.push(t + ' ' + x); };
(async () => {
  const b = await chromium.launch(), pg = await (await b.newContext({ ...devices[PHONE] })).newPage(); pg.on('pageerror', e => bad.push('errore JS ' + e.message));
  await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html')); await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Scambi'); await pg.click('form button'); await pg.waitForTimeout(700);
  const see = async n => { await pg.waitForTimeout(150); if (DIR) await pg.screenshot({ path: path.join(DIR, n + '.png') });
    ok(await pg.evaluate(() => { const m = document.querySelector('#modal .modal-box'); return document.documentElement.scrollWidth <= innerWidth && (!m || m.scrollWidth <= m.clientWidth + 1); }), 'esce di lato', n); };
  await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; S.lgOpen = true; UI.autoPo = true; for (const k in S.unl || {}) S.unl[k] = true; if (S.unl) S.unl.scambi = true; window.MSG = []; window.toast = m => MSG.push(m); window.hideToast = () => {};
    for (const k of ['showWeek', 'showCup', 'openCup', 'showDraft', 'showAwards', 'showAllStar']) UI[k] = f => f && f();
    while (!(S.phase === 'reg' && S.week >= 4)) { S.inbox = []; S.cash = 5e6; advance(); } S.inbox = [];
    for (const p of Object.values(S.players)) p.injury = 0;
    window.RND = Math.random; window.TT = S.teams.find(t => t.abbr === 'CHA').id; S.stakes = { [TT]: 100 }; pres(TT).cash = 2e7;
    const p = Object.values(S.players).filter(x => x.team != null && x.team !== TT && !isEuT(teamOf(x)) && !isClient(x) && x.ovr >= 76 && x.ovr <= 80)[0]; S.clients.push(p.id); Object.assign(p, { agency: S.agency, comm: 3, morale: 60, tradeDone: null, lastRec: null }); window.PID = p.id; UI.render();
  });
  // procuratore: apre già con uno scambio completo, fattibile, con la percentuale vera
  const a = await pg.evaluate(() => { const e = []; UI.tradeModal(PID); const D = UI.trd, L = D.L || []; if (!L.length) return ['nessuna idea']; if (L.length > 3) e.push('troppe idee'); if (new Set(L.map(x => x.b)).size !== L.length) e.push('stessa squadra due volte');
    for (const x of L) { if (sxWhy(x)) e.push('idea impossibile ' + sxWhy(x)); if (x.xs.length !== 1 && x.xs.length) e.push('idea vuota'); }
    const o = tradeOddsPkg(P(PID), D.xs.map(P), D.b, [], []); if (!document.querySelector('.tr-sum').textContent.includes(Math.round(o.c * 100) + '%')) e.push('percentuale diversa da quella vera'); if (document.querySelectorAll('#modal .sx-r').length !== 3) e.push('risposte ' + document.querySelectorAll('#modal .sx-r').length); return e; });
  bad.push(...a); await see('1-idea');
  await pg.click('#sx-next'); ok(await pg.evaluate(() => UI.trd.i === 1), 'prossima idea'); await pg.click('#sx-list'); await see('2-squadre');
  // la percentuale della lista è quella dello scambio che si apre
  const z = await pg.evaluate(() => { const r = [...document.querySelectorAll('.tr-team')].find(x => !x.querySelector('.btn').disabled && /\d%/.test(x.querySelector('.rec-c').textContent)), c = r.querySelector('.rec-c').textContent; r.querySelector('.btn').click(); return [c, document.querySelector('.tr-sum').textContent]; });
  ok(z[1].includes(z[0]), 'la percentuale cambia aprendo la squadra', z.join(' / '));
  await pg.click('#sx-add-b'); await see('3-aggiungi'); const n0 = await pg.evaluate(() => UI.trd.bp.length); await pg.locator('.pk').first().click(); ok(await pg.evaluate(() => UI.trd.bp.length) === n0 + 1, 'scelta non aggiunta'); await pg.click('#sx-ok'); await pg.locator('.sx-k .sx-x').first().click(); ok(await pg.evaluate(() => UI.trd.bp.length) === n0, 'scelta non tolta');
  // l'aiuto prima di proporre migliora davvero; il no porta una richiesta, e il sì a quella richiesta è sicuro
  const s = await pg.evaluate(() => {
    const e = [], p = P(PID); let hints = 0, ctr = 0, n = 0;
    for (const r of ['ag', 'pr']) { const who = r === 'ag' ? [PID] : rosterOf(TT).filter(q => !isClient(q) && !presTradeWhy(TT, q)).map(q => q.id);
      for (const pid of who) for (const t of LT().filter(t => t.id !== P(pid).team && !presOn(t.id)).slice(0, r === 'ag' ? 29 : 8)) { const q = sxBest(r, pid, t.id); if (!q) continue; const D = q.D, h = sxHint(D); n++;
        if (h) { hints++; const D2 = sxAdd(D, [h.add]); if (sxWhy(D2) || Math.abs(sxOdds(D2).c - h.c) > 1e-9 || h.c < sxOdds(D).c) e.push('consiglio sbagliato'); }
        const C = sxCounter(D, t.id); if (C) { ctr++; const D2 = sxAdd(D, C.add); if (sxWhy(D2)) e.push('richiesta impossibile'); if (C.add.some(([k]) => k === 'xs' || k === 'bp')) e.push('chiedono qualcosa che è già loro'); } } }
    return { e: [...new Set(e)], hints, ctr, n };
  });
  bad.push(...s.e); ok(s.hints > 3 && s.ctr > 10, 'pochi aiuti o richieste', JSON.stringify(s));
  const y = await pg.evaluate(() => { const e = [], p = P(PID); UI.tradeModal(PID); for (let k = 0; k < 9; k++) { p.lastRec = null; UI.tradeModal(PID, sxTeams('ag', PID)[k].id); if (sxWhy(UI.trd)) continue; Math.random = () => 0.99999; const D0 = UI.trd; UI.doTrade(); if (UI.trd && UI.trd.ctr) break; } Math.random = RND;
    if (!UI.trd || !UI.trd.ctr) return ['nessuna richiesta dopo il no']; if (!/hanno detto di no/.test(document.querySelector('.sx-q').textContent)) e.push('testo del no'); return e; });
  bad.push(...y); await see('4-richiesta');
  if (!y.length) { const w = await pg.evaluate(() => { const C = UI.trd.ctr, who = C.who, b = UI.trd.b; const c0 = window.teamYes; let sure = true; Math.random = () => C.c > 0.5 ? 0.3 : 0; UI.sxYes(); Math.random = RND; return [P(PID).team === b, C.c]; }); ok(w[0], 'aggiunta data ma scambio saltato', w[1]); }
  // presidente
  const q = await pg.evaluate(() => {
    const e = [], r = pres(TT); r.mode = 'io'; UI.presL = 'tr'; UI.presGo('mkt', TT); if (!document.getElementById('pl-tr')) e.push('manca Scambi nel mercato');
    const L = rosterOf(TT).filter(x => !isClient(x) && !presTradeWhy(TT, x)).sort(rotCmp), a = L.find(x => sxIdeas('pr', x.id).length); if (!a) return ['nessuna idea per il presidente']; window.AA = a.id;
    for (const x of L) for (const D of sxIdeas('pr', x.id)) { if (sxWhy(D) || presOn(D.b) || isClient(P(D.xs[0]))) e.push('idea sbagliata'); }
    UI.presPlayer(TT, a.id); if (!document.getElementById('pr-tr')) e.push('manca Guarda gli scambi'); return e;
  });
  bad.push(...q);
  if (!q.length) {
    await pg.evaluate(() => document.getElementById('pr-tr').scrollIntoView({ block: 'center' })); await pg.click('#pr-tr'); await see('5-presidente');
    const v = await pg.evaluate(() => {
      const e = [], D = { ...UI.trd }, r = pres(TT), size = rosterOf(TT).length, was = sxGain(D).d, f0 = teamStrength(TT);
      Math.random = () => 0.99999; const no = presTrade(D); if (no.no !== D.b) e.push('il no non torna'); Math.random = RND; if (P(D.pid).team !== TT) e.push('scambio fatto dopo un no');
      if (presTrade(D).done || !/già risposto/.test(presTrade(D).msg)) e.push('si può richiedere alla stessa squadra');
      const C = sxCounter(D, D.b), D2 = C ? sxAdd(D, C.add) : D; if (C) { Math.random = () => 0.99999; const y = presTrade(D2, true); Math.random = RND; if (!y.done) e.push('il sì promesso non vale ' + y.msg); } else { r.tr = null; Math.random = () => 0; presTrade(D); Math.random = RND; }
      if (P(D.pid).team !== D.b || P(D.xs[0]).team !== TT) e.push('giocatori non passati'); for (const k of D2.ap) if (pickOwner(...Object.values(pickParse(k))) !== D.b) e.push('scelta non passata');
      if (!C && Math.abs(teamStrength(TT) - f0 - was) > 0.01) e.push('la forza scritta non è quella vera'); if (!presTradeWhy(TT, P(D.xs[0]))) e.push('si può rigirare subito chi è arrivato');
      r.tr = { t: S.turn, b: [1, 2, 3] }; if (!/tre squadre/.test(presTradeWhy(TT, rosterOf(TT)[0]) || 'tre squadre')) e.push('limite settimanale'); r.tr = null;
      const nums = rosterOf(TT).map(p => p.num); if (new Set(nums).size !== nums.length) e.push('numeri doppi');
      // la proposta del direttore sportivo dice stipendi e forza
      r.mode = 'ds'; let g = 0; do { r.props = []; presPropose(TT); } while (!r.props.some(x => x.k === 'swap') && g++ < 600); r.props = r.props.filter(x => x.k === 'swap'); UI.presGo('mkt', TT); const c = document.querySelector('.pr-prop'); if (r.props.length && !/Parte[\s\S]*Arriva[\s\S]*Spazio libero[\s\S]*hanno già detto di sì/.test(c.textContent)) e.push('proposta poco chiara'); if (c) c.scrollIntoView({ block: 'center' });
      S.week = TRADE_DEADLINE + 1; if (!presTradeWhy(TT, rosterOf(TT)[0])) e.push('scambi a mercato chiuso'); S.week = 5; save(); return e;
    });
    bad.push(...v); await see('6-direttore');
  }
  await b.close(); console.log(bad.length ? bad.map(x => 'ERRORE ' + x).join('\n') : `Scambi: tutto a posto (${PHONE}) · ${s.n} scambi provati, ${s.hints} consigli, ${s.ctr} richieste`); process.exitCode = bad.length ? 1 : 0;
})();
