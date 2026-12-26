// Scambi con scelte al Draft: pacchetto con fino a 3 giocatori e scelte, scelte che cambiano proprietario,
// Draft che le usa per chi le possiede, scambi tra squadre fatte da sole. Uso: node tools/test_scelte.js (richiede Playwright)
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ ...devices['iPhone SE'] })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Scelte'); await pg.click('form button');
  await pg.waitForTimeout(400);
  const r = await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; UI.showWeek = a => a && a(); UI.autoPo = true; S.cash = 3e6; if (S.unl) S.unl.scambi = true;
    const out = {};
    out.sceltePerSquadra = teamPicks(0).length;
    out.esempio = teamPicks(0).slice(0, 2).map(k => pickLabel(k));
    // un cliente sotto contratto
    const p = Object.values(S.players).filter(x => !x.retired && !isClient(x) && x.team != null && x.ovr >= 72).sort((a, b) => b.ovr - a.ovr)[10];
    p.agency = S.agency; p.comm = 3; S.clients.push(p.id);
    const tid = S.teams.map(t => t.id).find(t => t !== p.team && tradeLegalPkg(p, [], t)) ?? S.teams.find(t => t.id !== p.team).id;
    // schermata di composizione
    UI.tradeModal(p.id, tid);
    const x = rosterOf(tid).filter(y => !isClient(y) && tradeLegalPkg(p, [y], tid)).sort((u, v) => Math.abs(tradeVal(u) - tradeVal(p)) - Math.abs(tradeVal(v) - tradeVal(p)))[0];
    UI.trd.xs = []; UI.trdToggle('x', x.id); const bp = teamPicks(tid)[0]; UI.trdToggle('bp', bp); const sum = document.querySelector('#modal .tr-sum').textContent; UI.sxPickFrom('b');
    out.schermata = { giocatori: document.querySelectorAll('#modal .sv-pick').length, sceltePropriete: document.querySelectorAll('#modal .pks .pk').length, riepilogo: sum.replace(/\s+/g, ' ').trim() };
    // più scelte loro = meno probabile che dicano sì; più scelte nostre = più probabile
    out.probBase = Math.round(tradeOddsPkg(p, [x], tid).pB * 100);
    out.probConLoroScelta = Math.round(tradeOddsPkg(p, [x], tid, [bp]).pB * 100);
    out.probConNostraScelta = Math.round(tradeOddsPkg(p, [x], tid, [], [teamPicks(p.team)[0]]).pB * 100);
    // proviamo finché lo scambio riesce (le probabilità sono vere)
    const a = p.team; let res = null;
    for (let i = 0; i < 400; i++) { S.rel && (S.rel[tid] = 50); p.lastRec = null; p.tradeDone = null; res = proposeTrade(p.id, tid, [x.id], [bp], []); if (p.team === tid) break; }
    out.scambio = res.msg;
    out.sceltaPassata = pickOwner(...Object.values(pickParse(bp))) === a;
    // al Draft la usa chi la possiede
    const pk = pickParse(bp);
    let guard = 0;
    while (!(S.lastDraft && S.lastDraft.year === pk.season + 1) && guard++ < 80) { for (const e of [...S.inbox]) resolveEvent(e.id, 0); S.inbox = []; advance(); }
    if (S.lastDraft && pk.season === S.lastDraft.year - 1) {
      const used = S.lastDraft.picks.find(q => q.round === pk.round && (q.via === pk.orig || (q.tid === pk.orig && q.via == null)));
      out.draft = used ? `scelta #${used.n}: l'ha usata ${S.teams[used.tid].abbr}${used.via != null ? ' (scelta dei ' + S.teams[used.via].abbr + ')' : ''}` : 'NON TROVATA';
      out.giusta = used ? used.tid === a : false;
    } else out.draft = 'scelta di un Draft futuro (' + (pk.season + 1) + ')';
    // scambi tra squadre da sole: contiamo su altre due stagioni
    let ai = 0; const seen = new Set();
    for (let w = 0; w < 60; w++) { for (const e of [...S.inbox]) resolveEvent(e.id, 0); S.inbox = []; advance(); for (const n of S.news) if (/Scambio in lega/.test(n.text) && !seen.has(n.text + n.when)) { seen.add(n.text + n.when); ai++; } }
    out.scambiTraSquadreIn2Stagioni = ai;
    out.esempioScambio = [...seen][0] || '-';
    out.scelteVecchieRipulite = Object.keys(S.picks || {}).every(k => pickParse(k).season >= S.season);
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  console.log('errori JS:', errs);
  await b.close();
})();
