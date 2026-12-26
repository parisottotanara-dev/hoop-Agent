// Quanto pesa davvero lo staff del club: stessa gestione, cambia solo una persona alla volta. Le voci sono fisse per tutta la prova.
// Uso: node tools/impatto_staff.js [ripetizioni=6] [stagioni=6] [club=NAP,CHA] [casi separati da virgola]
// Il paragone è "nessuno": allenatore nella media (70 in tutto) e gli altri quattro posti liberi. Lo stipendio si paga sempre.
const { chromium } = require('playwright'), path = require('path');
const REP = +process.argv[2] || 6, YEARS = +process.argv[3] || 6, CLUBS = (process.argv[4] || 'NAP,CHA').split(',');
const M = [70, 70, 70], X = [90, 90, 90], CASES = {
  nessuno: { coach: M }, 'allenatore 90': { coach: X }, 'allenatore 50': { coach: [50, 50, 50] },
  'preparatore 70': { coach: M, prep: M }, 'preparatore 90': { coach: M, prep: X }, 'medico 90': { coach: M, med: X }, 'marketing 90': { coach: M, mkt: X },
  'direttore 90': { coach: M, ds: X }, 'tutti 70': { coach: M, ds: M, prep: M, med: M, mkt: M }, 'tutti 90': { coach: X, ds: X, prep: X, med: X, mkt: X },
  'delega senza direttore': { coach: M, quiet: 1 }, 'delega direttore 55': { coach: M, ds: [55, 55, 55], quiet: 1 }, 'delega direttore 90': { coach: M, ds: X, quiet: 1 },
};
const NAMES = process.argv[5] ? process.argv[5].split(',') : Object.keys(CASES);
function run([A, c, YEARS]) {
  Tutorial.end(); S.missionsDone = true; UI.autoPo = true; UI.render = () => {}; UI.gameOver = () => {}; window.toast = window.hideToast = window.save = () => {};
  for (const k of ['showWeek', 'showCup', 'openCup', 'showDraft', 'showAwards']) UI[k] = f => f && f();
  S.lgOpen = true;
  const t = S.teams.find(x => x.abbr === A), id = t.id; S.stakes = { [id]: 100 }; const V = presVal(t), r = pres(id), cash0 = r.cash, WHO = { ds: 'calcolatrice', prep: 'fiatolungo', med: 'brodo', mkt: 'slogan' };
  let w = 0, g = 0, fans = 0, out = 0, str = 0; const top = () => rosterOf(id).map(p => p.ovr).sort((a, b) => b - a).slice(0, 8).reduce((s, x) => s + x, 0) / 8;
  const best = () => { let b = 0, bp = r.price; for (let k = 0.6; k < 1.5; k += 0.1) { const p = Math.round(presRef(t) * k), n = presNext(id, p), v = p * (n.lo + n.hi); if (v > b) { b = v; bp = p; } } return bp; };
  for (let y = 0; y < YEARS; y++) for (let i = 0; i < TURNS_PER_YEAR; i++) {
    S.inbox = []; S.cash = 1e9; S.over = false;
    r.coach.k = 'cronometro'; r.coach.v = c.coach; r.coach.until = S.season + 2; r.coach.sal = coachSal(t, 'cronometro', c.coach); // cronometro non ha preferenze né effetti sui tifosi
    r.staff = {}; for (const k in WHO) if (c[k]) r.staff[k] = { k: WHO[k], v: c[k], sal: staffSal(t, c[k]) };
    if (!c.quiet) { for (const x of [...r.props]) presAnswer(id, x.id, true); for (const b of [...(r.bids || [])]) if (b.k === 'clause') presBidKeep(id, b.id); }
    r.price = best();
    const m = presMaxOut(id); if (m > 0 && S.phase === 'draft') { presTake(id, m); out += m; }
    if (S.phase === 'po') { w += t.w; g += t.w + t.l; fans += r.fans; str += top(); }
    advance();
  }
  return { win: w / g * 100, tit: (r.titles || []).length / YEARS * 100, util: (r.cash - cash0 + out) / V / YEARS * 100, fans: fans / YEARS, str: str / YEARS };
}
(async () => {
  const b = await chromium.launch(), jobs = [], res = {}; for (let i = 0; i < REP; i++) for (const n of NAMES) for (const a of CLUBS) jobs.push([n, a]);
  await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) {
    const ctx = await b.newContext(), pg = await ctx.newPage(); pg.on('pageerror', e => console.log('ERR', j, e.message));
    await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html')); await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Sim'); await pg.click('form button'); await pg.waitForTimeout(150);
    try { (res[j[1] + '|' + j[0]] = res[j[1] + '|' + j[0]] || []).push(await pg.evaluate(run, [j[1], CASES[j[0]], YEARS])); } catch (e) { console.log('ERR', j, e.message.slice(0, 300)); } await ctx.close();
  } }));
  await b.close();
  for (const a of CLUBS) for (const n of NAMES) { const l = res[a + '|' + n] || [], av = k => l.reduce((s, x) => s + x[k], 0) / l.length, se = k => Math.sqrt(l.reduce((s, x) => s + (x[k] - av(k)) ** 2, 0) / Math.max(1, l.length - 1) / l.length), f = k => `${av(k).toFixed(1)}±${se(k).toFixed(1)}`;
    console.log(`${a} ${n.padEnd(24)} vittorie ${f('win')}% · titoli ${f('tit')}% · utile ${f('util')}% · tifosi ${f('fans')} · primi 8 ${f('str')} (${l.length} partite)`); }
})();
