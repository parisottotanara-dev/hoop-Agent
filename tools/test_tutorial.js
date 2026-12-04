// Controlla che ogni passo del tutorial indichi qualcosa di visibile e che il fumetto non lo copra.
// Uso: node tools/test_tutorial.js [telefono, per esempio "iPhone SE"] (richiede Playwright; senza telefono usa iPhone 13)
const { chromium, devices } = require('playwright');
const OUT = require('os').tmpdir() + '/hoop-tut/';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ ...devices[process.argv[2] || 'iPhone 13'] })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + require('path').resolve(__dirname, '..', 'index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Miami beach'); await pg.click('form button');
  await pg.waitForTimeout(700);
  const n = await pg.evaluate(() => Tutorial.steps.length);
  for (let i = 0; i < n; i++) {
    await pg.waitForTimeout(450);
    const info = await pg.evaluate(() => {
      const st = Tutorial.steps[Tutorial.i], sp = document.getElementById('tut-spot').getBoundingClientRect();
      const bub = document.getElementById('tut-coach').getBoundingClientRect();
      const inView = !st.t || (sp.top >= 0 && sp.bottom <= innerHeight + 1 && sp.left >= 0 && sp.right <= innerWidth + 1 && sp.height > 10);
      const overlap = st.t ? Math.max(0, Math.min(sp.bottom, bub.bottom) - Math.max(sp.top, bub.top)) : 0;
      const target = st.t ? !!document.getElementById(st.t) : true;
      return `${Tutorial.i + 1}. ${st.h} — bersaglio ${st.t || '-'} ${target ? '' : 'MANCANTE'} · in vista ${inView ? 'sì' : 'NO'} · sovrapposizione col fumetto ${Math.round(overlap)}px`;
    });
    console.log(info);
    await pg.screenshot({ path: OUT + String(i + 1).padStart(2, '0') + '.png' });
    if (i < n - 1) await pg.click('#tut-bubble .next');
  }
  await pg.click('#tut-bubble .next');
  console.log('tutorial chiuso:', await pg.evaluate(() => S.tutorialDone), '· parte la missione:', await pg.evaluate(() => Mission.on));
  // le missioni: si tocca solo quello che indica Gigi, come farebbe un giocatore vero
  await pg.waitForTimeout(500);
  await pg.click('#tab-clients', { force: true }).catch(() => {});
  console.log('tocco fuori percorso bloccato:', await pg.evaluate(() => UI.tab === 'home'));
  for (let k = 0; k < 30 && await pg.evaluate(() => !!Mission.on); k++) {
    await pg.waitForTimeout(500);
    const st = await pg.evaluate(() => {
      const s = Mission.step(), t = s.t && s.t(); let cover = '';
      if (t) { t.scrollIntoView({ block: 'center' }); const r = t.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); cover = e && !t.contains(e) ? (e.closest('#tut-coach') ? 'coperto dal fumetto' : 'coperto') : ''; }
      return { m: Mission.on, i: Mission.i, h: s.h, next: !!s.next, t: !!t, cover };
    });
    console.log(`missione ${st.m} ${st.i + 1}. ${st.h} · bersaglio ${st.next ? '(pulsante Avanti)' : st.t ? 'sì' : 'MANCANTE'} ${st.cover}`);
    await pg.screenshot({ path: OUT + 'm-' + st.m + '-' + String(st.i + 1).padStart(2, '0') + '.png' });
    if (st.next) { await pg.click('#tut-bubble .next'); continue; }
    if (!st.t) break;
    const box = await pg.evaluate(() => { const r = Mission.step().t().getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await pg.mouse.click(box[0], box[1]);
    await pg.waitForTimeout(400);
  }
  const fine = await pg.evaluate(() => { const p = P(Mission.pid); return { on: Mission.on, cliente: isClient(p), squadra: p.team != null ? teamName(S.teams[p.team]) : null }; });
  console.log('fine missioni:', JSON.stringify(fine));
  // il ripasso dal pulsante ?: si gioca uguale, ma alla fine la partita torna com'era (niente giocatori gratis)
  const prima = await pg.evaluate(() => { Mission.start('first'); return JSON.stringify({ c: clients().length, cash: S.cash }); });
  for (let k = 0; k < 30 && await pg.evaluate(() => !!Mission.on); k++) {
    await pg.waitForTimeout(350);
    const st = await pg.evaluate(() => { const s = Mission.step(), t = s.t && s.t(); if (t) t.scrollIntoView({ block: 'center' }); return { next: !!s.next, t: !!t }; });
    if (st.next) { await pg.click('#tut-bubble .next'); continue; }
    if (!st.t) break;
    const box = await pg.evaluate(() => { const r = Mission.step().t().getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await pg.mouse.click(box[0], box[1]); await pg.waitForTimeout(300);
  }
  const dopo = await pg.evaluate(() => JSON.stringify({ c: clients().length, cash: S.cash }));
  console.log('ripasso: prima', prima, 'dopo', dopo, dopo === prima ? '· tutto come prima' : '· CAMBIATO', '| errori:', errs);
  await b.close();
})();
