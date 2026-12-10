// Account: schermata di benvenuto, accesso con email, partita online ritrovata su un secondo telefono,
// partita più nuova presa da sola, scelta tra due partite diverse, uscita e cancellazione.
// Firebase è finto (stessi indirizzi e risposte), il gioco gira su un piccolo server locale.
// Uso: node tools/test_account.js [telefono] [cartella foto]   (richiede Playwright)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const DEV = process.argv[2] || 'iPhone SE', SHOTS = process.argv[3] || require('os').tmpdir();
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
// Firebase finto, condiviso dai due telefoni
const users = {}, docs = {}; let n = 0, offline = false;
const json = (route, status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const err = (route, m) => json(route, 400, { error: { code: 400, message: m } });
async function fake(route) {
  if (offline) return route.abort('internetdisconnected');
  const req = route.request(), url = new URL(req.url());
  if (url.hostname === 'identitytoolkit.googleapis.com') {
    const op = url.pathname.split(':')[1], b = JSON.parse(req.postData() || '{}');
    const ok = u => json(route, 200, { localId: u.uid, email: u.email, idToken: 'tok-' + u.uid, refreshToken: 'ref-' + u.uid, expiresIn: '3600' });
    if (op === 'signUp') { if (!/@/.test(b.email)) return err(route, 'INVALID_EMAIL'); if (users[b.email]) return err(route, 'EMAIL_EXISTS'); if ((b.password || '').length < 6) return err(route, 'WEAK_PASSWORD : Password should be at least 6 characters'); users[b.email] = { uid: 'u' + (++n), email: b.email, pw: b.password }; return ok(users[b.email]); }
    if (op === 'signInWithPassword') { const u = users[b.email]; if (!u || u.pw !== b.password) return err(route, 'INVALID_LOGIN_CREDENTIALS'); return ok(u); }
    if (op === 'signInWithIdp') { const t = new URLSearchParams(b.postBody).get('id_token'), pl = JSON.parse(Buffer.from(t.split('.')[1], 'base64url')); const u = users[pl.email] = users[pl.email] || { uid: 'u' + (++n), email: pl.email }; return ok(u); }
    if (op === 'sendOobCode') return json(route, 200, { email: b.email });
    if (op === 'delete') { for (const k in users) if ('tok-' + users[k].uid === b.idToken) delete users[k]; return json(route, 200, {}); }
    return err(route, 'UNKNOWN');
  }
  if (url.hostname === 'firestore.googleapis.com') {
    const uid = url.pathname.split('/').pop(), auth = req.headers()['authorization'];
    if (auth !== 'Bearer tok-' + uid) return json(route, 403, { error: { status: 'PERMISSION_DENIED' } });
    if (req.method() === 'GET') return docs[uid] ? json(route, 200, { fields: docs[uid] }) : json(route, 404, { error: { status: 'NOT_FOUND' } });
    if (req.method() === 'PATCH') { docs[uid] = JSON.parse(req.postData()).fields; return json(route, 200, { fields: docs[uid] }); }
    if (req.method() === 'DELETE') { delete docs[uid]; return json(route, 200, {}); }
  }
  return route.abort();
}
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'NO   ') + what); if (!ok) fails++; };
(async () => {
  await new Promise(r => srv.listen(0, r));
  const URL0 = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch();
  const phone = async () => {
    const ctx = await b.newContext({ ...devices[DEV], serviceWorkers: 'block' });
    await ctx.route(/googleapis\.com|gc\.zgo\.at/, fake);
    const pg = await ctx.newPage(); pg.errs = []; pg.on('pageerror', e => pg.errs.push(e.message));
    await pg.goto(URL0); await pg.waitForTimeout(400); return pg;
  };
  const wide = pg => pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const week = (pg, k = 1) => pg.evaluate(k => { Tutorial.end(); UI.showWeek = a => a && a(); UI.autoPo = true; for (let t = 0; t < k; t++) { for (const e of [...S.inbox]) resolveEvent(e.id, 0); S.inbox = []; advance(); } UI.closeModal(); UI.go('home'); }, k);
  const stamp = pg => pg.evaluate(() => S && `${S.agency} ${S.season} ${S.phase} ${S.week}`);

  // telefono A: benvenuto
  const A = await phone();
  check(await A.isVisible('#w-email') && await A.isVisible('#w-guest'), 'A: alla prima apertura c\'è la schermata di benvenuto');
  const gid = await A.evaluate(() => FB.gClient);
  await A.evaluate(() => { FB.gClient = ''; UI.render(); });
  check(!(await A.isVisible('#w-google')), 'A: senza il codice di Google il pulsante Google non c\'è');
  await A.evaluate(g => { FB.gClient = g || 'prova.apps.googleusercontent.com'; UI.render(); }, gid);
  check(await A.isVisible('#w-google') && await wide(A), 'A: con il codice di Google compaiono tre pulsanti e niente esce dallo schermo');
  await A.screenshot({ path: path.join(SHOTS, 'acct-1-benvenuto.png') });
  await A.evaluate(() => { FB.gClient = ''; UI.render(); });
  // crea l'account
  await A.click('#w-email'); await A.click('#a-new');
  await A.fill('#a-email', 'gigi@prova.it'); await A.fill('#a-pw', '123'); await A.evaluate(() => UI.acctGo('up')); await A.waitForTimeout(300);
  check(/6 caratteri/.test(await A.textContent('#a-err')), 'A: password troppo corta → "' + (await A.textContent('#a-err')) + '"');
  await A.screenshot({ path: path.join(SHOTS, 'acct-2-email.png') });
  await A.fill('#a-pw', 'segreta1'); await A.click('#a-go'); await A.waitForTimeout(600);
  check(await A.isVisible('#f-agency'), 'A: dopo l\'account si fonda l\'agenzia');
  await A.fill('#f-agent', 'Gigi'); await A.fill('#f-agency', 'Canestro Spa'); await A.click('form button'); await A.waitForTimeout(1300);
  await week(A, 3); await A.waitForTimeout(4600);
  check(!!docs.u1 && docs.u1.a.stringValue === 'Canestro Spa', 'A: la partita è arrivata online da sola (' + (docs.u1 ? Math.round(docs.u1.d.stringValue.length / 1024) + ' KB' : 'niente') + ')');
  const sA = await stamp(A);

  // telefono B: entra con la stessa email e ritrova la partita
  const B = await phone();
  await B.click('#w-email'); await B.fill('#a-email', 'gigi@prova.it'); await B.fill('#a-pw', 'sbagliata'); await B.click('#a-go'); await B.waitForTimeout(300);
  check(/sbagliate/.test(await B.textContent('#a-err')), 'B: password sbagliata → "' + (await B.textContent('#a-err')) + '"');
  await B.fill('#a-pw', 'segreta1'); await B.click('#a-go'); await B.waitForLoadState('load'); await B.waitForTimeout(1200);
  check(await stamp(B) === sA, 'B: dopo l\'accesso c\'è la stessa partita di A (' + (await stamp(B)) + ')');
  check(/ritrovata/i.test(await B.textContent('body')), 'B: il gioco dice che la partita è stata ritrovata');
  await B.screenshot({ path: path.join(SHOTS, 'acct-3-ritrovata.png') });
  // B gioca, A riapre e prende da solo la partita più nuova
  await week(B, 2); await B.waitForTimeout(4600);
  const sB = await stamp(B);
  await A.reload(); await A.waitForTimeout(800); await A.waitForLoadState('load'); await A.waitForTimeout(800);
  check(await stamp(A) === sB, 'A: riaprendo prende da solo la partita più nuova di B (' + (await stamp(A)) + ')');

  // due partite diverse: A gioca senza internet, B gioca online
  offline = true; await week(A, 1); await A.waitForTimeout(4600); offline = false;
  await week(B, 3); await B.waitForTimeout(4600);
  const sB2 = await stamp(B);
  await A.reload(); await A.waitForTimeout(1200);
  check(await A.isVisible('#a-remote') && await A.isVisible('#a-local'), 'A: con due partite diverse il gioco chiede quale tenere');
  check(await wide(A), 'A: la scelta sta nello schermo');
  await A.screenshot({ path: path.join(SHOTS, 'acct-4-due-partite.png') });
  await A.click('#a-remote'); await A.waitForLoadState('load'); await A.waitForTimeout(1200);
  check(await stamp(A) === sB2, 'A: scelta la partita online, è quella di B');

  // Impostazioni, uscita e cancellazione
  await A.evaluate(() => UI.settingsModal());
  check(/gigi@prova\.it/.test(await A.textContent('#set-acct')), 'A: nelle Impostazioni c\'è l\'account');
  await A.screenshot({ path: path.join(SHOTS, 'acct-5-impostazioni.png') });
  await A.click('#set-acct >> text=Esci'); await A.waitForTimeout(300);
  await A.evaluate(() => UI.settingsModal());
  check(/Entra per salvare/.test(await A.textContent('#set-acct')) && await A.evaluate(() => !!S), 'A: uscito, la partita resta sul telefono');
  await A.evaluate(() => UI.closeModal());
  await B.evaluate(() => UI.settingsModal()); await B.click('text=Cancella l\'account'); await B.click('#a-go'); await B.waitForTimeout(500);
  check(!docs.u1 && !users['gigi@prova.it'], 'B: account e partita online cancellati');
  check(await B.evaluate(() => !!S && !Acct.user), 'B: la partita resta sul telefono');

  // telefono C: senza account
  const C = await phone();
  await C.click('#w-guest');
  check(await C.isVisible('#f-agency') && /Hai un account\? Entra/.test(await C.textContent('body')), 'C: "Gioca senza account" porta alla fondazione, con "Hai un account? Entra"');
  await C.reload(); await C.waitForTimeout(400);
  check(!(await C.isVisible('#w-guest')), 'C: riaprendo il benvenuto non torna');

  // telefono D: ritorno dalla pagina di Google con il lasciapassare nell'indirizzo
  const D = await phone();
  check(await D.isVisible('#w-google'), 'D: il pulsante "Entra con Google" c\'è');
  const jwt = 'x.' + Buffer.from(JSON.stringify({ email: 'gigi.g@gmail.com', nonce: 'N1' })).toString('base64url') + '.y';
  await D.evaluate(() => localStorage.setItem('hoopAgent.google', JSON.stringify({ state: 'S1', nonce: 'N1' })));
  await D.goto('about:blank'); await D.goto(URL0 + '#id_token=' + jwt + '&state=S1'); await D.waitForTimeout(1200);
  check(await D.evaluate(() => Acct.user && Acct.user.email) === 'gigi.g@gmail.com' && !/id_token/.test(await D.evaluate(() => location.href)), 'D: tornato da Google è dentro, e il lasciapassare sparisce dall\'indirizzo');
  check(await D.isVisible('#f-agency'), 'D: senza partita online si fonda l\'agenzia');
  await D.evaluate(() => { Acct.signOut(true); localStorage.setItem('hoopAgent.google', JSON.stringify({ state: 'S2', nonce: 'N2' })); });
  await D.goto('about:blank'); await D.goto(URL0 + '#id_token=' + jwt + '&state=S2'); await D.waitForTimeout(1000);
  check(!(await D.evaluate(() => Acct.user)), 'D: un lasciapassare non suo (nonce diverso) viene rifiutato');
  for (const [k, pg] of [['A', A], ['B', B], ['C', C], ['D', D]]) check(!pg.errs.length, k + ': nessun errore' + (pg.errs.length ? ' → ' + pg.errs.join(' | ') : ''));
  console.log(fails ? `\n${fails} controlli non passati` : '\ntutto a posto');
  await b.close(); srv.close(); process.exit(fails ? 1 : 0);
})();
