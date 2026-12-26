// Infortuni per tutti (richiesta del 26/12/2026): controlla le regole, poi misura quanti sono e quanto conta il medico del club.
// Uso: node tools/test_infortuni.js [telefono=iPhone SE] [cartella foto] [stagioni=6]
const { chromium, devices } = require('playwright'), path = require('path');
const PHONE = process.argv[2] || 'iPhone SE', DIR = process.argv[3], YEARS = +process.argv[4] || 6, bad = [];
const ok = (c, t, x = '') => { if (!c) bad.push(t + ' ' + x); };
async function open(b, o = {}) {
  const pg = await (await b.newContext(o)).newPage(); pg.on('pageerror', e => bad.push('errore JS ' + e.message));
  await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html')); await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Prova'); await pg.click('form button'); await pg.waitForTimeout(200);
  await pg.evaluate(() => { Tutorial.end(); S.missionsDone = true; S.lgOpen = true; UI.autoPo = true; for (const k of ['showWeek', 'showCup', 'openCup', 'showDraft', 'showAwards', 'showAllStar']) UI[k] = f => f && f(); window.toast = window.hideToast = () => {}; });
  return pg;
}
const measure = ([V, YEARS]) => {
  UI.render = () => {}; UI.gameOver = () => {}; window.save = () => {};
  const id = S.teams.find(t => t.abbr === 'NAP').id, us = S.teams.find(t => t.abbr === 'CHA').id; S.stakes = { [id]: 100, [us]: 100 };
  const o = { hurt: 0, long: 0, out: 0, n: 0, st: 0, stN: 0, min: 99, neg: 0, mineOut: 0, mineN: 0, lost: 0, mineHurt: 0 }, lg = new Set(LT().map(t => t.id)), was = hurtPlayer;
  hurtPlayer = (p, w, y) => { const r = was(p, w, y); if (r) { if (lg.has(p.team) && !presOn(p.team)) { o.hurt++; if (r >= 18) o.long++; } if (presOn(p.team)) o.mineHurt++; } return r; };
  const top = l => { const w = [1.5, 1.35, 1.2, 1.05, 0.95, 0.75, 0.6, 0.5]; l = l.sort((a, b) => b - a).slice(0, 8); return l.reduce((s, x, i) => s + x * w[i], 0) / l.reduce((s, x, i) => s + w[i], 0); };
  for (let i = 0; i < TURNS_PER_YEAR * YEARS; i++) {
    S.inbox = []; S.cash = 1e9; S.over = false;
    for (const t of [id, us]) { const r = pres(t); r.cash = 1e8; r.staff = V ? { med: { k: 'brodo', v: V, sal: 1 } } : {}; for (const x of [...r.props]) presAnswer(t, x.id, true); }
    if (S.phase === 'reg') for (const t of S.teams) {
      const r = rosterOf(t.id), h = r.filter(p => p.injury); o.min = Math.min(o.min, r.length - h.length);
      if (presOn(t.id)) { o.mineOut += h.length; o.mineN++; o.lost += top(r.map(p => p.ovr + (p.injDebt || 0))) - top(r.filter(p => !p.injury).map(p => p.ovr)); }
      else if (lg.has(t.id)) { o.out += h.length; o.n++; const d = depthChart(t.id, false); for (const p of r) if (d.get(p.id).slot === 'start') { o.stN++; if (p.injury) o.st++; } }
    }
    advance();
  }
  o.neg = Object.values(S.players).filter(p => p.injury < 0 || p.injDebt < 0).length; o.teams = lg.size - 1;
  return o;
};
(async () => {
  const b = await chromium.launch(), pg = await open(b, devices[PHONE]);
  const r = await pg.evaluate(() => {
    const out = [], ok = (c, t, x) => { if (!c) out.push(t + ' ' + (x ?? '')); }, t = S.teams.find(x => x.abbr === 'NAP'), id = t.id; S.stakes = { [id]: 100 }; const R = pres(id);
    S.phase = 'reg'; S.week = 6; for (const p of Object.values(S.players)) p.injury = 0;
    // capita a tutti: stelle, panchinari, America, Europa, clienti
    const who = new Set(), cl = rosterOf(LT()[0].id)[3]; S.clients.push(cl.id); const N = S.news.length;
    for (let i = 0; i < 400; i++) { hurtWeek(); for (const p of Object.values(S.players)) if (p.injury) { who.add(p.id); p.ovr += p.injDebt || 0; p.injDebt = 0; p.injury = 0; } }
    const all = Object.values(S.players).filter(p => p.team != null); ok(who.size > all.length * 0.98, 'qualcuno non si fa mai male', `${who.size}/${all.length}`);
    ok(who.has(cl.id), 'il cliente non si fa mai male'); ok(S.news.some(n => n.text.includes(esc(cl.name)) && /fatto male/.test(n.text)), 'infortunio del cliente senza notizia');
    // mai meno di otto sani
    for (const p of rosterOf(id)) p.injury = 0; for (let i = 0; i < 300; i++) hurtWeek([t]); ok(rosterOf(id).filter(p => !p.injury).length === HURT_FIT, 'troppi fermi', rosterOf(id).filter(p => !p.injury).length);
    for (const p of rosterOf(id)) { p.injury = 0; p.ovr += p.injDebt || 0; p.injDebt = 0; }
    // la prevenzione è quella scritta
    const p = rosterOf(id).find(x => !isClient(x)), cnt = () => { let n = 0; for (let i = 0; i < 6000; i++) { if (hurtPlayer(p, 1)) n++; p.injury = 0; } return n / 6000; };
    R.staff = {}; ok(cnt() === 1, 'senza medico non deve evitarne'); R.staff = { med: { k: 'brodo', v: [90, 90, 90], sal: 1 } }; const c = cnt(); ok(Math.abs(c - staffSafe(p)) < 0.03, 'prevenzione diversa da quella scritta', `${c} ${staffSafe(p)}`);
    ok(clubFx(id, 'med')[0].startsWith('Infortuni in squadra'), 'testo del medico');
    // avviso al presidente e infermeria
    const s5 = [...depthChart(id, false)].filter(([, e]) => e.slot === 'start').map(([k]) => P(k)), a = s5[0]; a.injury = 5; a.injWhy = 'uno stiramento'; R.hurt = { turn: S.turn, ids: [a.id] }; R.props = []; R.bids = [];
    ok(presTodo(id) && presTodo(id).v === 'ros', 'nessun avviso al presidente', JSON.stringify(presTodo(id)));
    const z = s5[1]; z.injury = 1; z.injWhy = null; UI.presGo('ros', id); const box = document.getElementById('pr-inf');
    ok(box && box.textContent.includes('Uno stiramento') && box.textContent.includes('In quintetto va') && box.textContent.includes('1 settimana') && box.textContent.includes('5 settimane'), 'infermeria', box && box.textContent);
    ok(!hurtNew(id).length, 'l\'avviso resta dopo averlo visto'); ok(document.documentElement.scrollWidth <= innerWidth, 'la pagina esce di lato');
    // ai playoff si rientra e ci si ferma
    a.injury = 5; S.phase = 'po'; poInit(); poHurt(); ok(a.injury === 3, 'ai playoff non si guarisce', a.injury);
    return out;
  });
  bad.push(...r);
  if (bad.length) console.log(bad.join('\n'));
  if (DIR && !bad.length) { await pg.evaluate(() => { S.phase = 'reg'; delete S.po; UI.presGo('ros'); }); await pg.evaluate(() => document.getElementById('pr-inf').scrollIntoView({ block: 'center' })); await pg.screenshot({ path: path.join(DIR, 'infermeria.png') }); }
  await Promise.all([null, [70, 70, 70], [90, 90, 90]].map(async V => {
    const o = await (await open(b)).evaluate(measure, [V, YEARS]), f = x => x.toFixed(2);
    ok(o.neg === 0, 'infortuni negativi', o.neg); ok(o.min >= 5, 'squadra senza giocatori', o.min); ok(o.out / o.n > 0.5 && o.out / o.n < 1.3, 'fermi per squadra', f(o.out / o.n));
    console.log(`medico ${V ? V[0] : 'nessuno'} · lega: ${f(o.hurt / o.teams / YEARS)} infortuni a squadra a stagione, ${f(o.out / o.n)} fermi in media, titolari fermi ${f(o.st / o.stN * 100)}% del tempo, ${f(o.long / YEARS)} da stagione finita · tue squadre: ${f(o.mineHurt / 2 / YEARS)} a stagione, ${f(o.mineOut / o.mineN)} fermi, forza persa ${f(o.lost / o.mineN)} punti`);
  }));
  await b.close(); console.log(bad.length ? bad.map(x => 'ERRORE ' + x).join('\n') : `Infortuni: tutto a posto (${PHONE})`); process.exitCode = bad.length ? 1 : 0;
})();
