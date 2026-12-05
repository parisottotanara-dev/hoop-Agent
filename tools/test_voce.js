// La voce di Coach Gigi: ogni fumetto del tutorial e delle missioni fa partire la sua frase,
// i file esistono, l'altoparlante la spegne e il gioco se lo ricorda. Uso: node tools/test_voce.js [telefono] [cartella foto]
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const DEV = process.argv[2] || 'iPhone SE', OUT = process.argv[3];
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK  ' : 'NO  ') + m); if (!c) fail++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices[DEV] }); const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.addInitScript(() => {
    window.__played = [];
    const A = window.Audio;
    window.Audio = function (src) { const a = new A(src); window.__played.push(src); a.play = () => Promise.resolve(); return a; };
  });
  await pg.goto('file://' + path.resolve(__dirname, '../index.html'));
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Voce Agency'); await pg.click('form button');
  await pg.waitForTimeout(1200);
  const n = await pg.evaluate(() => Tutorial.steps.length);
  for (let i = 1; i <= n; i++) {
    const last = await pg.evaluate(() => window.__played[window.__played.length - 1]);
    ok(last === `voice/t${i}.mp3`, `tutorial passo ${i}: parla (${last})`);
    const vis = await pg.evaluate(() => { const r = document.getElementById('vox').getBoundingClientRect(); return r.width >= 30 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; });
    ok(vis, `tutorial passo ${i}: altoparlante visibile e toccabile`);
    if (i === 1 && OUT) await pg.screenshot({ path: `${OUT}/voce_tutorial.png` });
    if (i === 2) {
      await pg.click('#vox'); const c = await pg.evaluate(() => window.__played.length);
      ok(await pg.evaluate(() => !Voice.on() && document.getElementById('vox').getAttribute('aria-label') === 'Metti la voce'), 'muto: voce spenta, icona cambiata');
      if (OUT) await pg.screenshot({ path: `${OUT}/voce_muta.png` });
      await pg.click('.bubble .next'); await pg.waitForTimeout(300);
      ok(await pg.evaluate(c => window.__played.length === c, c), 'muto: il passo dopo non parla');
      await pg.click('#vox'); await pg.waitForTimeout(200);
      ok(await pg.evaluate(() => Voice.on() && window.__played[window.__played.length - 1] === 'voice/t3.mp3'), 'voce rimessa: riparte la frase del fumetto');
      i++;
    }
    await pg.click('.bubble .next'); await pg.waitForTimeout(400);
  }
  // prima missione: la voce del primo passo
  ok(await pg.evaluate(() => Mission.on === 'first' && window.__played[window.__played.length - 1] === 'voice/first1.mp3'), 'missione 1: Gigi parla al primo passo');
  if (OUT) await pg.screenshot({ path: `${OUT}/voce_missione.png` });
  // tutti i passi delle missioni hanno il loro file
  const ids = await pg.evaluate(() => Object.keys(Mission.M).flatMap(k => Mission.M[k].steps.map((s, i) => k + (i + 1))).concat(Tutorial.steps.map((s, i) => 't' + (i + 1))));
  const miss = ids.filter(id => !fs.existsSync(path.resolve(__dirname, `../voice/${id}.mp3`)));
  ok(!miss.length, `un file per ogni fumetto (${ids.length}) ${miss.join(' ')}`);
  const sw = fs.readFileSync(path.resolve(__dirname, '../sw.js'), 'utf8');
  ok(ids.every(id => sw.includes(`./voice/${id}.mp3`)), 'tutti i file nella copia offline (sw.js)');
  // la scelta del muto resta dopo aver ricaricato
  await pg.evaluate(() => { Mission.end(false); Voice.toggle(); });
  await pg.reload(); await pg.waitForTimeout(800);
  ok(await pg.evaluate(() => !Voice.on()), 'il muto resta dopo aver riaperto il gioco');
  await pg.evaluate(() => Tutorial.start()); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => !window.__played.length), 'col muto il tutorial rifatto non parla');
  ok(!errs.length, 'nessun errore ' + errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fail ? `FALLITI ${fail}` : 'TUTTO OK'); process.exit(fail ? 1 : 0);
})();
