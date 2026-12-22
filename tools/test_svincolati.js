// Cercare una squadra a un cliente svincolato: sondaggio di 5 squadre, giudizio del giocatore, proposta di contratto, offerte, firma,
// e mercato aperto anche nelle prime settimane di stagione. Uso: node tools/test_svincolati.js (richiede Playwright)
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ ...devices['iPhone SE'] })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Sonda'); await pg.click('form button');
  await pg.waitForTimeout(400);
  const r = await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; UI.showWeek = a => a && a(); UI.autoPo = true; S.cash = 2e6;
    const out = {};
    // un cliente svincolato
    const p = Object.values(S.players).filter(x => !x.retired && !isClient(x) && x.team == null && !x.school).sort((a, b) => b.ovr - a.ovr)[3];
    p.agency = S.agency; p.comm = 3; S.clients.push(p.id); S.offers = S.offers.filter(o => o.pid !== p.id);
    UI.svModal(p.id);
    out.preselezionate = document.querySelectorAll('.sv-c:checked').length;
    // scelte in due paesi diversi: la prima resta scelta quando si cambia paese
    const zoneBtns = () => [...document.querySelectorAll('.sv-zones button')];
    const tick = n => { for (let i = 0; i < n; i++) { const c = document.querySelector('.sv-c:not(:disabled):not(:checked)'); if (!c) break; c.checked = true; c.dispatchEvent(new Event('change')); } };
    // l'Europa è una lista sola divisa per nazione; il filtro "quanto gli piace" non cancella le scelte
    out.zone = zoneBtns().map(b => b.textContent).join(', ') || 'solo Europa (lega chiusa)';
    out.nazioni = [...document.querySelectorAll('.sv-nat')].map(e => e.textContent.replace(/\s+/g, ' ').trim());
    out.rigaSquadra = (document.querySelector('.sv-pick .sv-t') || {}).textContent.replace(/\s+/g, ' ').trim();
    tick(3);
    const likeBtns = () => [...document.querySelectorAll('.sv-like button')];
    likeBtns()[1].click(); out.conFiltro = document.querySelectorAll('.sv-pick').length;
    likeBtns()[0].click(); out.senzaFiltro = document.querySelectorAll('.sv-pick').length;
    tick(2); out.scelteDuePaesi = UI.svSel.size; out.ancoraScelte = document.querySelector('.sv-sel') ? document.querySelector('.sv-sel').textContent : '';
    out.bottone = document.getElementById('sv-n').textContent;
    out.giudizi = [...new Set([...document.querySelectorAll('.sv-pick .sv-j')].map(e => e.textContent))];
    UI.doSurvey(p.id);
    const res = svRes(p);
    out.sondate = Object.keys(res).length;
    out.livelli = Object.values(res).map(x => x.lvl + ' ' + x.c + '%');
    out.offerte = S.offers.filter(o => o.pid === p.id).map(o => o.salary);
    out.risultatiVisibili = document.querySelectorAll('.sv-res .sv-row').length;
    // ogni squadra una volta a settimana
    out.ripetere = survey(p.id, Object.keys(res).map(Number)).msg;
    // proposta a una tiepida, con prezzo basso e cena: deve dare una probabilità e un esito
    const tiep = Object.entries(res).find(([, x]) => x.lvl !== 'alto');
    if (tiep) {
      const tid = +tiep[0], val = marketValue(p), room = affordable(tid, p) - pendingOffers(tid, tiep[1].oid);
      out.spazioTiepida = fmtM(room) + ' (valore ' + fmtM(val) + ')';
      out.probBassa = Math.round(pushChance(p, tid, r1(Math.min(room, val * 0.6)), 2, true) * 100);
      out.probAlta = Math.round(pushChance(p, tid, r1(Math.min(room, val)), 2, false) * 100);
      UI.pushModal(p.id, tid);
      out.calcoloSchermata = document.getElementById('pu-c').textContent;
      out.affondo = pushOffer(p.id, tid, r1(Math.min(room, val * 0.6)), 2, true).msg;
      out.secondoAffondo = pushOffer(p.id, tid, r1(Math.min(room, val * 0.6)), 2, true).msg;
    }
    // firma con la migliore
    const best = S.offers.filter(o => o.pid === p.id).sort((a, b) => b.salary - a.salary)[0];
    if (best) { acceptOffer(best.id); out.firmato = p.team != null ? teamName(S.teams[p.team]) + ' ' + fmtM(p.salary) : 'NO'; }
    // un altro svincolato resta libero fino alla stagione: può ancora trovare squadra nelle prime settimane, per meno
    const q = Object.values(S.players).filter(x => !x.retired && !isClient(x) && x.team == null && !x.school).sort((a, b) => b.ovr - a.ovr)[0];
    q.agency = S.agency; q.comm = 3; S.clients.push(q.id);
    while (S.phase === 'fa') { for (const e of [...S.inbox]) resolveEvent(e.id, 0); S.inbox = []; S.offers = S.offers.filter(o => o.pid !== q.id); advance(); }
    if (q.team == null) {
      out.inStagione = svOpen(q) ? 'aperto alla settimana ' + S.week : 'CHIUSO';
      out.moltStagione = fsMarketMult(0); out.moltEuropa = fsMarketMult(S.teams.find(isEuT).id);
      survey(q.id, S.teams.map(t => t.id).slice(0, 5));
      out.offerteStagione = S.offers.filter(o => o.pid === q.id).length;
      while (S.phase === 'reg' && S.week <= SV_REG_WEEKS) {  for (const e of [...S.inbox]) resolveEvent(e.id, 0); S.inbox = []; advance(); }
      out.dopoSettimana6 = svOpen(q) ? 'APERTO' : 'chiuso';
      out.lgSettimana8 = svInterest(q, S.teams.find(t => !isEuT(t)).id) === 0 ? 'lega chiusa' : 'LEGA APERTA';
      while (S.phase === 'reg' && S.week <= EU_REG_WEEKS) { for (const e of [...S.inbox]) resolveEvent(e.id, 0); S.inbox = []; advance(); if (S.week === EU_REG_WEEKS) out.europaSett18 = svOpen(q) || q.team != null ? 'aperto' : 'CHIUSO'; }
      out.dopoSettimana18 = q.team == null && svOpen(q) ? 'APERTO' : 'chiuso';
    }
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  await pg.screenshot({ path: require('os').tmpdir() + '/sv.png' });
  console.log('errori JS:', errs);
  await b.close();
})();
