// Quanto è semplice il gioco: tocchi per le azioni principali (con tocchi veri, su un iPhone SE), pulsanti e parole
// per schermata, testi più lunghi, cose nuove da capire nelle prime 3 settimane.
// Uso: node tools/semplicita.js [file.json] [telefono, per esempio "iPhone 13"] (richiede Playwright)
const { chromium, devices } = require('playwright');
const OUT = process.argv[2] || null;
(async () => {
  const b = await chromium.launch();
  const DEV = process.argv[3] || 'iPhone SE';
  const pg = await (await b.newContext({ ...devices[DEV] })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Semplice'); await pg.click('form button');
  await pg.waitForTimeout(500);
  const R = { tocchi: {}, schermate: [], testi: {}, concetti: {}, errs };

  /* ---------- 1. Testi: tutorial, missioni, imprevisti, spiegazioni ---------- */
  R.testi = await pg.evaluate(() => {
    const w = h => (String(h).replace(/<[^>]+>/g, ' ').replace(/\{[A-Z]\}/g, 'X').match(/[\p{L}\d']+/gu) || []).length;
    const tut = Tutorial.steps.map(s => w(s.h + ' ' + s.x));
    const mis = Object.values(Mission.M).flatMap(m => m.steps.map(s => w(s.h + ' ' + (s.x || ''))));
    const ev = EVENTS.map(e => ({ id: e.id, w: w(e.title + ' ' + e.text + ' ' + e.choices.map(c => c.label).join(' ')), ch: e.choices.length }));
    const evSorted = [...ev].sort((a, b) => b.w - a.w);
    const nba = EVENTS.filter(e => /NBA/.test(e.title + e.text + e.choices.map(c => c.label).join(' '))).length;
    return { tutorial: { passi: tut.length, parole: tut.reduce((a, b) => a + b, 0), max: Math.max(...tut) },
      missioni: { passi: mis.length, parole: mis.reduce((a, b) => a + b, 0), max: Math.max(...mis) },
      imprevisti: { n: ev.length, media: Math.round(ev.reduce((a, b) => a + b.w, 0) / ev.length), oltre60: ev.filter(e => e.w > 60).length, piuLunghi: evSorted.slice(0, 5), scelte: ev.reduce((a, b) => a + b.ch, 0) / ev.length, conNBA: nba } };
  });

  /* ---------- 2. Cose nuove nelle prime 3 settimane: tutorial, missioni e 3 settimane di gioco ---------- */
  const CONCETTI = { reputazione: /reputazion/i, commissione: /commission/i, 'bonus alla firma': /bonus alla firma/i, promesse: /promess/i, legame: /legame|coltiva/i,
    osservare: /osserva/i, prospetti: /prospett/i, Draft: /\bDraft\b/, 'Free Agency': /Free Agency/i, 'monte ingaggi': /monte ingaggi|tetto salariale|salary cap/i,
    'valore di mercato': /valore/i, valutazione: /valutazion/i, 'rarità e colori': /colore dice|bollino/i, umore: /umore|scontent|felice/i, imprevisti: /imprevist/i,
    sponsor: /sponsor/i, scambi: /scambi/i, 'scelte al Draft': /scelt[ae] al Draft|giro \d{4}/i, sondaggio: /senti fino|sondagg|squadre scelte/i, proposta: /proponi tu|proposta/i,
    asta: /cita questa offerta|\basta\b|bluff/i, staff: /\bstaff\b/i, 'posti in agenzia': /posti in agenzia|posti/i, prestito: /prestit/i, camp: /\bcamp\b/i,
    informatore: /informator|soffiat/i, rivali: /rival/i, accademia: /accademia/i, quote: /quot[ae] (delle|dei|societ)/i, 'incontro di lusso': /lusso|jet privato/i,
    'anni di contratto': /\banni\b/i, conference: /conference|Est e Ovest/i, playoff: /playoff/i, 'power ranking': /power ranking/i, infortuni: /infortun/i, potenziale: /potenzial/i };
  const seen = {}, collect = async (where) => {
    const txt = await pg.evaluate(() => document.body.innerText);
    for (const [k, re] of Object.entries(CONCETTI)) if (re.test(txt) && !seen[k]) seen[k] = where;
  };
  // tutorial: un passo alla volta
  const n = await pg.evaluate(() => Tutorial.steps.length);
  for (let i = 0; i < n; i++) { await pg.waitForTimeout(250); await collect('tutorial'); await pg.click('#tut-bubble .next'); }
  // missioni: come un giocatore, tocca solo quello che indica Gigi; contiamo i tocchi veri (gli "Avanti" di Gigi a parte)
  const mis = { first: 0, team: 0, avanti: 0 };
  await pg.waitForTimeout(500);
  for (let k = 0; k < 40 && await pg.evaluate(() => !!Mission.on); k++) {
    await pg.waitForTimeout(350);
    await collect('missioni');
    const st = await pg.evaluate(() => { const s = Mission.step(), t = s.t && s.t(); if (t) t.scrollIntoView({ block: 'center' }); return { m: Mission.on, i: Mission.i, h: s.h, next: !!s.next, t: !!t }; });
    if (st.next) { mis.avanti++; await pg.click('#tut-bubble .next'); continue; }
    if (!st.t) break;
    await pg.waitForTimeout(600); // Gigi si sposta dopo lo scorrimento
    // tocca il centro del bersaglio; se il fumetto lo copre, la parte che si vede (come farebbe una persona)
    const box = await pg.evaluate(() => { const t = Mission.step().t(), r = t.getBoundingClientRect();
      const pts = []; for (let fx = 0.5; fx > 0; fx -= 0.1) for (const fy of [0.5, 0.25, 0.75]) pts.push([r.left + r.width * fx, r.top + r.height * fy]);
      const okp = pts.find(([x, y]) => { const e = document.elementFromPoint(x, y); return e && t.contains(e); });
      return { p: okp || pts[0], covered: !okp ? 'tutto' : okp === pts[0] ? '' : 'in parte' }; });
    if (box.covered) R.coperti = [...new Set([...(R.coperti || []), `${st.m} ${st.i + 1}. ${st.h}: bersaglio coperto ${box.covered} dal fumetto`])];
    if (box.covered === 'tutto') await pg.evaluate(() => Mission.step().t().click()); // bloccato: lo premiamo noi per misurare il resto
    else await pg.mouse.click(box.p[0], box.p[1]);
    mis[st.m]++;
    await pg.waitForTimeout(300);
  }
  R.tocchi['Firma il primo cliente (missione)'] = mis.first;
  R.tocchi['Trova una squadra (missione)'] = mis.team;
  R.missioniAvanti = mis.avanti;
  // tre settimane di gioco: Home, notizie e imprevisti
  for (let w = 0; w < 3; w++) {
    await pg.evaluate(() => { UI.closeModal(); UI.go('home'); }); await collect('settimane 1-3');
    await pg.evaluate(() => { for (const e of [...S.inbox]) resolveEvent(e.id, 0); advance(); });
    await pg.waitForTimeout(300); await collect('settimane 1-3');
  }
  R.concetti = seen;
  // da qui in poi si misurano tocchi e schermate di chi ha già sbloccato tutto (scambi, camp, asta, promesse...)
  await pg.evaluate(() => { if (S.unl) for (const u of UNLOCKS) S.unl[u.k] = true; S.unlNew = []; });

  /* ---------- 3. Tocchi veri per le altre azioni ---------- */
  await pg.evaluate(() => { S.cash = 5e6; S.rep = 60; UI.closeModal(); UI.go('home'); document.getElementById('toast').style.display = 'none'; });
  let count = 0;
  const tap = async (pat) => {
    const ok = await pg.evaluate(src => {
      const re = new RegExp(src);
      const el = [...document.querySelectorAll('[onclick], [onchange], button, a')].find(e => (re.test(e.getAttribute('onclick') || '') || re.test(e.getAttribute('onchange') || '') || re.test(e.id || '')) && e.getClientRects().length && !e.disabled && !e.closest('.hidden'));
      if (!el) return false; el.scrollIntoView({ block: 'center' }); el.setAttribute('data-tap', '1'); return true;
    }, pat);
    if (!ok) throw new Error('manca: ' + pat);
    await pg.click('[data-tap="1"]', { force: true }); await pg.evaluate(() => document.querySelectorAll('[data-tap]').forEach(e => e.removeAttribute('data-tap')));
    count++; await pg.waitForTimeout(150);
  };
  const home = async () => { await pg.evaluate(() => { UI.closeModal(); UI.go('home'); }); count = 0; };
  const path = async (name, steps, prep) => {
    await home(); if (prep) await pg.evaluate(prep);
    try { for (const s of steps) await tap(typeof s === 'function' ? await pg.evaluate(s) : s); R.tocchi[name] = count; } catch (e) { R.tocchi[name] = 'NON RIUSCITO (' + e.message + ')'; }
  };
  // prepara: un cliente con squadra, un prospetto da osservare, un cliente svincolato
  const ids = await pg.evaluate(() => {
    const pro = Object.values(S.players).find(p => !p.retired && !isClient(p) && p.school && !exact(p));
    const inTeam = clients().find(p => p.team != null && !p.school) || (() => { const p = Object.values(S.players).filter(x => !x.retired && !isClient(x) && x.team != null && x.ovr >= 70)[0]; p.agency = S.agency; p.comm = 3; S.clients.push(p.id); return p; })();
    const fa = Object.values(S.players).filter(x => !x.retired && !isClient(x) && x.team == null && !x.school)[0]; fa.agency = S.agency; fa.comm = 3; S.clients.push(fa.id);
    S.offers = S.offers.filter(o => o.pid !== fa.id);
    return { pro: pro.id, team: inTeam.id, fa: fa.id };
  });
  await path('Firma uno svincolato (senza Gigi)', ['tab-market', 't-mk-fa', 'UI\\.player\\(', 'UI\\.pitchModal', 'UI\\.doStartTalk\\(\\d+\\)$', 'UI\\.doTalkAccept'],
    () => { for (const p of Object.values(S.players)) if (p.team == null && !p.school && !isClient(p)) { p.refusals = 0; p.lastPitch = -1; } missionEasy = null; S.staff.office = 3; window._rnd = Math.random; Math.random = () => 0.01; });
  await pg.evaluate(() => { Math.random = window._rnd; });
  await path('Cerca squadra a uno svincolato', ['tab-clients', 't-cl-free', 'UI\\.player\\(' + ids.fa + '\\)', 'UI\\.recModal', 'UI\\.doSurvey', 'UI\\.negotiation\\(', 'UI\\.doAccept']);
  await path('Osserva un prospetto', ['tab-market', "UI\\.open\\('market','prospect'\\)", () => [...document.querySelectorAll('.fg[onclick]')].map(e => +(e.getAttribute('onclick').match(/\d+/) || [])[0]).filter(id => P(id) && !exact(P(id))).map(id => 'UI\\.player\\(' + id + '\\)')[0] || 'nessuno', 'UI\\.doScout']);
  await path('Coltiva un prospetto', ['tab-market', "UI\\.open\\('market','prospect'\\)", () => [...document.querySelectorAll('.fg[onclick]')].map(e => +(e.getAttribute('onclick').match(/\d+/) || [])[0]).filter(id => P(id) && !exact(P(id))).map(id => 'UI\\.player\\(' + id + '\\)')[0] || 'nessuno', 'UI\\.doCultivate']);
  await path('Proponi uno scambio', ['tab-clients', 't-cl-team', 'UI\\.player\\(' + ids.team + '\\)', 'UI\\.recModal', 'UI\\.tradeModal\\(\\d+, \\d+\\)', () => { const p = P(UI.trd.pid), c = tradeCands(p, UI.trd.tid).find(c => c.x); return c ? "UI\\.trdToggle\\('x', " + c.x.id + ',' : 'UI\\.doTrade'; }, 'UI\\.doTrade'],
    // gli scambi si fanno solo nella lega americana: se il cliente gioca in Europa lo si porta in una squadra della lega
    new Function(`S.phase = 'fa'; S.lgOpen = true; const p = P(${ids.team}); if (isEuT(teamOf(p))) { const t = LT().filter(t => rosterOf(t.id).length < 15).sort((a, b) => payroll(a.id) - payroll(b.id))[0]; p.team = t.id; p.salary = Math.max(p.salary, MIN_SAL); } UI.render();`));
  await path('Camp con una leggenda', ['tab-clients', 't-cl-team', 'UI\\.player\\(' + ids.team + '\\)', 'UI\\.campModal', 'UI\\.doCamp']);
  await path('Regalo a un cliente', ['tab-clients', 't-cl-team', 'UI\\.player\\(' + ids.team + '\\)', 'UI\\.giftModal', 'UI\\.doGift']);
  await path('Potenzia lo staff', ['tab-staff', 't-st-str', "UI\\.upgrade\\('office'\\)"], () => { S.cash = 9e6; S.rep = 70; });
  await path('Chiedi un prestito', ['tab-staff', "UI\\.open\\('staff','bank'\\)", 'UI\\.loanModal', 'UI\\.doLoan']);
  await path('Decidi un imprevisto', ['tab-week', 'resolveEvent\\('], () => { genWeeklyEvents(); if (!S.inbox.length) { const e = EVENTS.find(x => !x.cond); S.inbox.push({ id: S.nextEv++, ev: e.id, pid: clients()[0].id, title: e.title, text: e.text, ico: e.ico, data: {} }); } UI.render(); });
  await path('Gioca la settimana', ['t-adv'], () => { S.inbox = []; UI.render(); });

  /* ---------- 4. Schermate: pulsanti e parole (in tutta la pagina e nel primo schermo) ---------- */
  const measure = async (name) => {
    await pg.waitForTimeout(200);
    const m = await pg.evaluate(() => {
      const modal = !document.getElementById('modal').classList.contains('hidden');
      const root = modal ? document.getElementById('modal-body') : document.querySelector('main') || document.body;
      const vis = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
      const els = [...root.querySelectorAll('button, a[href], input, select, [onclick]')].filter(vis).filter((e, i, a) => !a.some(o => o !== e && o.contains(e) && o.matches('[onclick], button')));
      const top = modal ? root.getBoundingClientRect().top : 0;
      const first = els.filter(e => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }).length;
      const words = (root.innerText.match(/[\p{L}\d']+/gu) || []).length;
      const firstWords = (() => { let n = 0; const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (tw.nextNode()) { const r = document.createRange(); r.selectNodeContents(tw.currentNode); const b = r.getBoundingClientRect(); if (b.bottom > 0 && b.top < innerHeight && b.height) n += (tw.currentNode.textContent.match(/[\p{L}\d']+/gu) || []).length; } return n; })();
      const h = modal ? document.getElementById('modal-body').scrollHeight : document.documentElement.scrollHeight;
      return { pulsanti: els.length, primoSchermo: first, parole: words, paroleSchermo: firstWords, schermi: +(h / innerHeight).toFixed(1) };
    });
    R.schermate.push({ name, ...m });
  };
  const go = async (js, name) => { await pg.evaluate(js); await pg.evaluate(() => window.scrollTo(0, 0)); await measure(name); };
  await pg.evaluate(() => { S.cash = 2e6; UI.closeModal(); for (let i = 0; i < 2; i++) { for (const e of [...S.inbox]) resolveEvent(e.id, 0); advance(); } });
  await go(() => { UI.closeModal(); UI.go('home'); }, 'Home');
  await go(() => { UI.closeModal(); UI.go('week'); }, 'Settimana');
  await go(() => { UI.go('market'); }, 'Mercato (caselle)');
  for (const k of ['prospect', 'fa', 'pro']) await go(new Function(`UI.go('market'); UI.open('market','${k}')`), 'Mercato: ' + k);
  await go(() => { UI.go('clients'); }, 'Clienti (caselle)');
  await go(() => { UI.go('clients'); UI.open('clients', 'all'); }, 'Clienti: tutti');
  await go(() => { UI.go('league'); }, 'Lega (caselle)');
  for (const k of ['cls', 'top', 'rec', 'ag', 'sp']) await go(new Function(`UI.go('league'); UI.open('league','${k}')`), 'Lega: ' + k);
  await go(() => { UI.go('staff'); }, 'Staff (caselle)');
  for (const k of ['str', 'bank', 'inv']) await go(new Function(`UI.go('staff'); UI.open('staff','${k}')`), 'Staff: ' + k);
  await go(new Function(`UI.go('clients'); UI.player(${ids.team})`), 'Scheda di un cliente');
  await go(new Function(`UI.player(${ids.pro})`), 'Scheda di un prospetto');
  await go(new Function(`UI.pitchModal(${ids.pro})`), 'Proponi agenzia');
  await go(new Function(`S.phase='fa'; UI.tradeModal(${ids.team})`), 'Scambio: scegli la squadra');
  await go(new Function(`const t = S.teams.find(t => t.id !== P(${ids.team}).team && tradeCands(P(${ids.team}), t.id).length); UI.trd = null; UI.tradeModal(${ids.team}, t.id)`), 'Scambio: componi');
  await go(new Function(`UI.teamModal(0)`), 'Rosa di una squadra');
  await go(() => { UI.closeModal(); UI.go('market'); UI.open('market', 'help'); }, 'Mercato: come funziona');
  const fa2 = await pg.evaluate(() => { const p = Object.values(S.players).filter(x => !x.retired && !isClient(x) && x.team == null && !x.school)[0]; p.agency = S.agency; p.comm = 3; S.clients.push(p.id); S.phase = 'fa'; return p.id; });
  await go(new Function(`UI.svModal(${fa2})`), 'Cerca squadra (sondaggio)');
  await go(new Function(`UI.doSurvey(${fa2})`), 'Cerca squadra (risposte)');
  await go(new Function(`UI.negotiation(${fa2})`), 'Offerte delle squadre');
  R.errs = [...new Set(errs)];
  if (OUT) require('fs').writeFileSync(OUT, JSON.stringify(R, null, 1));
  else console.log(JSON.stringify(R, null, 1));
  await b.close();
})();
