// Prova che gli imprevisti facciano succedere davvero quello che raccontano. Uso: node tools/test_imprevisti.js [telefono] [cartella foto]
// Controlla: lo scout che trova un ragazzo (in Europa e nella lega americana) e l'esito, scritto al posto dell'imprevisto, che porta alla sua scheda,
// il gemello che diventa cliente, la cessione con la squadra nuova, il cambio di college, gli imprevisti sugli sponsor
// solo per chi ne ha uno, il racconto di com'è andata per ogni scelta di ogni imprevisto, e niente che esca dallo schermo.
const { chromium, devices } = require('playwright');
const DEV = process.argv[2] || 'iPhone SE', DIR = process.argv[3];
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ ...devices[DEV] })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Prova'); await pg.click('form button');
  await pg.waitForTimeout(1200);
  const bad = [];
  const ok = (c, msg) => { if (!c) bad.push(msg); };
  const wide = () => pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  const shot = async n => { if (DIR) await pg.screenshot({ path: `${DIR}/${n}.png` }); };
  await pg.evaluate(() => {
    Tutorial.end(); S.missionsDone = true; S.cash = 5e6; window.TOASTS = []; window.toast = m => TOASTS.push(m); UI.go('week');
    window.card = () => { const c = [...document.querySelectorAll('.ev-res')].pop(); return c ? c.innerText : ''; };
    window.fire = (id, pid, ci) => { const e = EVENTS.find(x => x.id === id); createEvent(e, pid == null ? null : P(pid)); const inst = S.inbox[S.inbox.length - 1]; resolveEvent(inst.id, ci); return inst; };
  });

  // 1. lo scout in Europa, con la lega chiusa
  const g1 = await pg.evaluate(() => {
    const before = new Set(Object.keys(S.players)); fire('osservatore', null, 0);
    const g = Object.values(S.players).find(p => !before.has(String(p.id)));
    const t0 = S.turn; S.turn = Math.max(S.turn, 6); const mv = g && UI.nextMove().includes(g.name); S.turn = t0;
    return g && { id: g.id, mv, eu: inEu(g), school: g.school, ch: openChance(g), card: card(), go: !!document.getElementById('ev-go') };
  });
  ok(g1, 'lo scout non ha trovato nessuno');
  ok(g1 && g1.eu, 'con la lega chiusa il ragazzo deve stare in Europa: ' + (g1 && g1.school));
  ok(g1 && g1.ch > 0.9, 'il ragazzo trovato deve accettare di incontrarti: ' + (g1 && g1.ch));
  ok(g1 && g1.go && /trovato/i.test(g1.card), 'dopo il viaggio l\'esito deve restare in Home con "Vai al giocatore": ' + (g1 && g1.card));
  ok(!(await wide()), 'l\'esito dello scout esce dallo schermo');
  ok(g1 && g1.mv, '"Cosa fare ora" deve indicare il ragazzo trovato dallo scout');
  await shot('1-scout-finestra');
  await pg.click('#ev-go'); await pg.waitForTimeout(300);
  const sheet = await pg.evaluate(id => document.getElementById('modal-body').innerText.includes(P(id).name), g1.id);
  ok(sheet, '"Vai al giocatore" deve aprire la scheda del ragazzo');
  await shot('2-scout-scheda');
  const talk = await pg.evaluate(id => { const r = startTalk(id); UI.closeModal(); return r; }, g1.id);
  ok(talk && (talk.ok || /no/i.test(talk.msg || '')) && !/non risponde/.test(talk.msg || ''), 'l\'incontro con il ragazzo deve partire: ' + JSON.stringify(talk));

  // 2. lo scout con la lega aperta: un liceo americano, ma raggiungibile
  const g2 = await pg.evaluate(() => {
    S.lgOpen = true; const before = new Set(Object.keys(S.players)); fire('osservatore', null, 0); UI.closeModal();
    const g = Object.values(S.players).find(p => !before.has(String(p.id)));
    return g && { eu: inEu(g), school: g.school, ch: openChance(g) };
  });
  ok(g2 && !g2.eu && /Ohio/.test(g2.school) && g2.ch > 0.9, 'con la lega aperta il ragazzo sta in un liceo americano e ti risponde: ' + JSON.stringify(g2));

  // 3. il gemello diventa cliente, con lo stesso cognome
  const tw = await pg.evaluate(() => {
    const p = clients().find(x => x.team != null), n = clients().length; fire('gemello', p.id, 0);
    const t = clients().find(x => x.twin === p.id);
    return { n0: n, n1: clients().length, name: t && t.name, of: p.name, mv: UI.nextMove ? UI.nextMove().includes(t ? t.name : '§') : false };
  });
  ok(tw.n1 === tw.n0 + 1 && tw.name && tw.name.split(' ').slice(1).join(' ') === tw.of.split(' ').slice(1).join(' '), 'il gemello deve diventare cliente con lo stesso cognome: ' + JSON.stringify(tw));
  ok(!tw.mv, '"Cosa fare ora" non deve insistere a cercare squadra al gemello');
  await shot('3-gemello');
  await pg.evaluate(() => UI.closeModal());

  // 4. la cessione: si vede dove va
  const tr = await pg.evaluate(() => {
    const p = clients().find(x => x.team != null && x.twin == null), from = p.team, _r = Math.random;
    Math.random = () => 0.01; fire('scambio', p.id, 0); Math.random = _r;
    return { moved: p.team !== from, txt: card(), team: teamName(teamOf(p)) };
  });
  ok(tr.moved && tr.txt.includes(tr.team), 'dopo la cessione l\'esito deve dire la squadra nuova: ' + tr.txt.slice(0, 120));
  ok(!(await wide()), 'l\'esito della cessione esce dallo schermo');
  await shot('4-cessione');
  await pg.evaluate(() => UI.closeModal());

  // 5. il cambio di college cambia davvero il college
  const co = await pg.evaluate(() => {
    const p = newPlayer('prospect'); p.school = US_SCHOOLS.find(s => !/G-League/.test(s)); p.eclub = null; p.agency = S.agency; S.players[p.id] = p; S.clients.push(p.id);
    const from = p.school; TOASTS = []; fire('trasferimento', p.id, 0);
    return { from, to: p.school, toast: card() };
  });
  ok(co.to !== co.from && co.toast.includes(co.to), 'il ragazzo deve passare a un altro college e il messaggio deve dirlo: ' + JSON.stringify(co));

  // 6. gli imprevisti sugli sponsor solo per chi ne ha uno
  const sp = await pg.evaluate(() => {
    const p = clients().find(x => !x.sponsors.length);
    return { cane: condOk(EVENTS.find(e => e.id === 'cane'), p), txt: EVENTS.find(e => e.id === 'sponsor').text };
  });
  ok(!sp.cane, 'il cane non può mangiare un contratto di sponsor che non c\'è');
  ok(sp.txt.includes(Math.round(0.3 * 100) + '%'), 'il testo dello sponsor deve dire la quota vera: ' + sp.txt);

  // 7. ogni scelta di ogni imprevisto racconta com'è andata a finire, anche un rifiuto
  const end = await pg.evaluate(() => {
    const out = [], base = clients().find(x => x.team != null && x.twin == null);
    for (const e of EVENTS) e.choices.forEach((ch, i) => {
      const w = `${e.id} ${i}`, sure = !ch.fx.odds && !ch.ask;
      const txt = [].concat(ch.end || [], ch.endRisk || [], ch.ok || [], ch.ko || []);
      if (sure ? !ch.end : !(ch.ok && ch.ko)) out.push(w + ': manca il racconto');
      if (ch.risk && !ch.endRisk) out.push(w + ': manca il racconto del rischio');
      if (!sure && ch.end) out.push(w + ': "end" non si legge mai, la scelta è incerta');
      if (Array.isArray(ch.end) && ch.end.length !== 3) out.push(w + ': "end" deve essere [probabilità, frase, frase]');
      if (txt.some(t => /—/.test(t))) out.push(w + ': lineetta lunga');
      for (const r of [0.001, 0.999]) {
        const keep = JSON.stringify(S), _r = Math.random;
        S.cash = 5e6; const p = P(base.id);
        if (!p.sponsors.length) p.sponsors.push({ brand: BRANDS[0], value: 1, years: 2 });
        createEvent(e, p); const inst = S.inbox[S.inbox.length - 1];
        Math.random = () => r; try { resolveEvent(inst.id, i); } finally { Math.random = _r; }
        const d = S.evDone[S.evDone.length - 1];
        if (!d || d.id !== inst.id) out.push(w + ': non si chiude');
        else if (!d.story || /\{\w|\bundefined\b|\bnull\b/.test(d.story) || /^(Ha accettato!|È andata bene!)$|non ha accettato\.$|come speravi\.$/.test(d.story)) out.push(`${w}: racconto vuoto o generico (${d.story})`);
        S = JSON.parse(keep);
      }
    });
    UI.render(); return out;
  });
  ok(!end.length, 'racconti degli imprevisti:\n  ' + end.join('\n  '));
  await pg.evaluate(() => { S.evDone = []; S.inbox = []; fire('cripto', clients()[0].id, 0); document.querySelector('.ev-res').scrollIntoView({ block: 'center' }); });
  ok(!(await wide()), 'l\'esito di DunkCoin esce dallo schermo');
  await shot('5-dunkcoin');

  ok(!errs.length, 'errori: ' + errs.join(' | '));
  console.log(bad.length ? 'PROBLEMI:\n- ' + bad.join('\n- ') : 'Imprevisti collegati: tutto a posto');
  await b.close();
  process.exit(bad.length ? 1 : 0);
})();
