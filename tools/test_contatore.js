// Contatore delle visite: ogni giorno conta l'apertura (icona o browser), chi gioca davvero e chi torna.
// Il sito e GoatCounter sono finti: non arriva niente al contatore vero.
// Uso: node tools/test_contatore.js   (COUNT_JS=/percorso/count.js per usare lo script vero di GoatCounter)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const STUB = `window.goatcounter = { count(v) { v = v || {}; navigator.sendBeacon('https://hoop-agent.goatcounter.com/count?p=' + encodeURIComponent(v.path || '/') + '&q=' + encodeURIComponent(location.search)); } }; goatcounter.count();`;
let fail = 0;
const ok = (c, t) => { console.log((c ? 'ok   ' : 'ERRORE ') + t); if (!c) fail++; };

(async () => {
  const b = await chromium.launch();
  for (const icon of [false, true]) {
    console.log(icon ? "Dall'icona sul telefono" : 'Dal browser');
    const ctx = await b.newContext({ serviceWorkers: 'block' });
    const hits = [], errs = [];
    await ctx.route('**/*', async r => {
      const u = new URL(r.request().url());
      if (u.hostname === 'hoop-agent.goatcounter.com') { hits.push(u.searchParams); return r.fulfill({ status: 200, body: '' }); }
      if (u.hostname === 'gc.zgo.at') {
        await new Promise(s => setTimeout(s, 4000)); // connessione lenta: gli eventi non devono perdersi
        return r.fulfill({ contentType: 'text/javascript', body: process.env.COUNT_JS ? fs.readFileSync(process.env.COUNT_JS, 'utf8') : STUB });
      }
      const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : u.pathname);
      if (u.hostname !== 'hoopagent.it' || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      return r.fulfill({ contentType: MIME[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { navigator.serviceWorker.register = () => new Promise(() => {}); }); // qui il service worker non serve
    if (icon) await p.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    const n = name => hits.filter(h => h.get('p') === name).length;
    const resume = async () => { await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(500); };
    await p.goto('https://hoopagent.it/?ref=instagram');
    await p.waitForTimeout(8000);
    const mine = icon ? 'evento/aperto-da-icona' : 'evento/aperto-dal-browser', other = icon ? 'evento/aperto-dal-browser' : 'evento/aperto-da-icona';
    ok(n('/') === 1, 'una visita');
    ok(hits.some(h => (h.get('q') || '').includes('ref=instagram')), 'si vede da dove arriva');
    ok(n('evento/prima-visita') === 1 && n(mine) === 1 && n(other) === 0, 'prima visita e modo di apertura, anche con il contatore lento');
    await resume();
    ok(n('/') === 1 && n(mine) === 1, 'riaprire lo stesso giorno non conta due volte');
    ok(n('evento/ha-giocato') === 0, 'chi apre soltanto non risulta come giocatore');
    await p.evaluate(() => { newGame('Prova', 'Prova'); S.inbox = []; advance(); S.inbox = []; advance(); });
    await p.waitForTimeout(500);
    ok(n('evento/ha-giocato') === 1, 'chi gioca conta una volta al giorno');
    await p.evaluate(() => { const k = 'superAgenteNBA.visite', v = JSON.parse(localStorage.getItem(k)), d = new Date(Date.now() - 864e5).toISOString().slice(0, 10); v.first = v.last = v.play = d; localStorage.setItem(k, JSON.stringify(v)); });
    await resume();
    ok(n('/') === 2 && n(mine) === 2 && n('evento/ritorno-giorno-dopo') === 1, "app rimasta aperta e ripresa il giorno dopo: conta come ritorno");
    await p.evaluate(() => { S.inbox = []; advance(); });
    await p.waitForTimeout(500);
    ok(n('evento/ha-giocato') === 2, 'e se gioca conta di nuovo');
    ok(!errs.length, 'nessun errore ' + errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(fail ? fail + ' controlli falliti' : 'Tutto a posto');
  process.exit(fail ? 1 : 0);
})();
