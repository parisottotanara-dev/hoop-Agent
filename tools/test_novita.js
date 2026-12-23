// Novità del 04/12/2026: cose avanzate che si sbloccano un po' alla volta, prima stagione con più emozioni,
// Mercato con prima chi ti ascolta, avviso sulle spese dello staff, consiglio che vale una volta sola,
// rivali che puntano i campioni di chi è in cima, traguardi da leggenda, Hall of Fame e record dell'agenzia.
// Uso: node tools/test_novita.js (richiede Playwright)
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ ...devices['iPhone SE'] })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Novita'); await pg.click('form button');
  await pg.waitForTimeout(400);
  const r = await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; UI.showWeek = a => a && a(); UI.showDraft = a => a && a(); UI.showCup = a => a && a(); UI.autoPo = true;
    const out = {}, txt = () => document.getElementById('modal-body').innerText;
    const week = () => { for (const e of [...S.inbox]) resolveEvent(e.id, 0); advance(); };
    const vet = clients().find(p => !p.school), kid = P(S.first.kid);
    // 1. all'inizio solo l'essenziale
    const free = Object.values(S.players).find(p => !isClient(p) && p.team == null && !p.school && openChance(p) > 0);
    UI.pitchModal(free.id); out.lussoAllInizio = /Incontro di lusso/.test(txt());
    UI.player(vet.id); out.inizio = { scambio: /Scambio/.test(txt()), camp: /Camp/.test(txt()), cura: /Cura e immagine/.test(txt()) };
    UI.closeModal(); UI.go('staff'); UI.open('staff', 'str');
    out.staffAllInizio = document.querySelectorAll('#main .grid .card, main .grid .card').length;
    out.rigaSpese = (document.body.innerText.match(/Dopo questo acquisto spendi [^\n]+/) || [''])[0];
    UI.go('staff'); out.investimentiAllInizio = /Investimenti/.test(document.body.innerText);
    UI.go('market'); out.informatoreAllInizio = /informatore/i.test(document.body.innerText);
    out.sfide = S.chal.list.map(c => c.id + (c.big ? ' (speciale)' : ''));
    UI.go('home'); out.cosaFareOra = document.getElementById('t-next').innerText.replace(/\s+/g, ' ');
    // 2. Mercato: prima chi ti ascolta, poi i lucchetti
    UI.go('market'); UI.open('market', 'pro');
    const cards = [...document.querySelectorAll('.al-cards .fg')].map(e => e.classList.contains('locked'));
    out.mercatoOrdine = cards.indexOf(true) === -1 ? 'nessun lucchetto nelle prime 12' : cards.slice(cards.indexOf(true)).every(Boolean) ? 'lucchetti in fondo' : 'MESCOLATI';
    // 3. consiglio alle squadre: la spinta vale una volta sola
    const pr = Object.values(S.players).find(p => p.school && !isClient(p) && draftReady(p));
    const t1 = LT().map(t => t.id).sort((a, b) => recChance(pr, b) - recChance(pr, a));
    let n = 0; const b0 = pr.draftBoost || 0;
    for (const tid of t1) { if (pr.recBoost && n > 4) break; pr.lastRec = -1; recommend(pr.id, tid); n++; }
    for (const tid of t1.slice(0, 6)) { pr.lastRec = -1; recommend(pr.id, tid); }
    out.spintaConsigli = (pr.draftBoost || 0) - b0;
    // 4. prima stagione: esplosione del ragazzo, colpo di scena, novità
    const kid0 = kid.ovr; let rare = null, boom = null;
    const unlAt = {};
    for (let i = 0; i < 80; i++) {
      if (S.inbox.some(e => e.rare) && rare == null) rare = S.turn;
      if (kid.ovr > kid0 && boom == null) boom = `turno ${S.turn} (${S.phase} sett. ${S.week}) ${kid0} → ${kid.ovr}`;
      week();
      for (const k of Object.keys(S.unl)) if (!unlAt[k]) unlAt[k] = `${S.season} ${S.phase} ${S.week}`;
      if (S.season > 2026 && S.phase === 'reg') break;
    }
    out.colpoDiScenaAlTurno = rare; out.esplosione = boom; out.sbloccati = unlAt;
    UI.go('home'); out.cardGigi = (document.querySelector('.gigi-new') || {}).innerText?.split('\n').slice(0, 3).join(' | ') || 'assente';
    UI.unlSeen(); out.cardDopoHoCapito = !!document.querySelector('.gigi-new');
    const cl2 = clients().find(p => p.team != null && !p.school) || vet;
    UI.player(cl2.id); out.dopo = { scambio: /Scambio/.test(txt()), camp: /Camp/.test(txt()), cura: /Cura e immagine/.test(txt()) };
    // un altro svincolato: quello di prima nel frattempo può aver firmato o essersi ritirato
    const free2 = Object.values(S.players).find(p => !isClient(p) && p.team == null && !p.school && !p.retired && openChance(p) > 0 && !S.talks[p.id])
      || Object.values(S.players).find(p => !isClient(p) && !p.retired && openChance(p) > 0 && !S.talks[p.id]);
    UI.pitchModal(free2.id); out.lussoDopo = /Incontro di lusso/.test(txt());
    // 5. rivali che puntano i campioni di chi è in cima
    S.rep = 85; S.unl.assalti = true; S.phase = 'reg'; S.week = 6; S.inbox = [];
    const star = clients().find(p => !p.school) ; star.ovr = 86; star.team = star.team ?? 0; star.years = 1; star.assault = null; star.morale = 70;
    let k = 0; while (!S.inbox.some(e => e.ev === 'assalto') && k++ < 200) { star.assault = S.assaultS = S.poachT = null; rivalAssaultWeek(); }
    // uno solo a stagione: con tanti campioni in scadenza non ne arrivano altri
    { const n = S.inbox.length; for (let i = 0; i < 200; i++) rivalAssaultWeek(); out.assaltiInPiu = S.inbox.length - n; if (out.assaltiInPiu) throw new Error('troppi assalti dei rivali'); }
    const ev = S.inbox.find(e => e.ev === 'assalto');
    out.assalto = ev ? { titolo: ev.title, tentativi: k, scelte: EVENTS.find(e => e.id === 'assalto').choices.map(ch => ch.label + ': ' + choiceHint(ch, ev, star)) } : 'MAI';
    if (ev) { resolveEvent(ev.id, 0); out.dopoAssalto = { cliente: isClient(star), commissione: star.comm }; }
    // 6. traguardi da leggenda, Hall of Fame e record
    S.unl.traguardi = true;
    const old = clients().find(p => !p.school && p.id !== star.id) || star;
    Object.assign(old.career, { allstar: 4, mvp: 1, titles: 2 }); hofCheck(old);
    agRecords({ income: 5e6, stars: 3, allstars: 2, clients: 9 });
    UI.goalsModal(); const g = txt();
    out.obiettivi = { traguardi: /Traguardi da leggenda/.test(g), hallOfFame: g.includes(old.name), record: /Record dell'agenzia/.test(g), goalHof: !!S.goals.hof };
    UI.closeModal();
    // 7. salvataggio vecchio: niente S.unl, si vede tutto
    // (lo scambio si vede per chi gioca nella lega americana)
    if (!vet.team || isEuT(teamOf(vet))) { vet.team = LT()[0].id; vet.years = 2; }
    delete S.unl; UI.player(vet.id); out.vecchioSalvataggio = { scambio: /Scambio|Cerca squadra|Consiglia/.test(txt()), camp: /Camp/.test(txt()) };
    UI.closeModal();
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  console.log('errori JS:', errs);
  await b.close();
})();
