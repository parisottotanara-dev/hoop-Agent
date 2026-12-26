// Settimana di Natale: partite di cartello, sponsor delle feste, imprevisti, premio, colori e neve, salvataggio vecchio.
// node tools/test_natale.js [telefono] [cartella foto]
const { chromium, devices } = require('playwright');
const path = require('path');
const dev = process.argv[2] || 'iPhone 15', out = process.argv[3];
(async () => {
  const b = await chromium.launch(), pg = await (await b.newContext({ ...devices[dev] })).newPage();
  pg.setDefaultTimeout(5000);
  const bad = []; const ok = (c, m) => { if (!c) bad.push(m); };
  pg.on('pageerror', e => bad.push('errore: ' + e.message));
  const shot = async n => { if (out) { await pg.evaluate(() => hideToast()); await pg.waitForTimeout(400); await pg.screenshot({ path: path.join(out, `${n}-${dev.replace(/ /g, '')}.png`) }); } };
  const wide = () => pg.evaluate(() => { const p = document.querySelector('#weekres:not([hidden]) .wr-panel') || document.documentElement; return p.scrollWidth - p.clientWidth; });
  await pg.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await pg.evaluate(() => { try { localStorage.setItem('hoopAgent.benvenuto', '1'); } catch (e) {} }); await pg.reload();
  await pg.fill('#f-agent', 'T'); await pg.fill('#f-agency', 'Natale'); await pg.click('form button'); await pg.waitForTimeout(1200);
  // prima stagione, lega chiusa: niente partite di Natale, ma colori e imprevisti sì
  bad.push(...await pg.evaluate(() => {
    const e = []; Tutorial.end(); S.missionsDone = true; window.trackPlay = () => {};
    window.sw = UI.showWeek; UI.showWeek = a => a && a(); UI.autoPo = true; UI.showAwards = UI.showDraft = UI.openCup = a => a && a();
    window.go = (ph, w) => { let i = 0; do { S.inbox = []; S.offers = []; S.cash = 5e6; S.over = false; S.debtWeeks = 0; advance(); } while (!(S.phase === ph && S.week === w) && i++ < 80); };
    go('reg', 9); if (document.body.classList.contains('nat')) e.push('neve prima di Natale');
    go('reg', 10);
    if (S.xmas.games.length) e.push('con la lega chiusa e nessuno in America non ci sono partite');
    if (S.inbox.some(x => /scarpe|spot|canzone/.test(x.ev) && /^natale/.test(x.ev))) e.push('sponsor di Natale con la lega chiusa');
    if (!document.body.classList.contains('nat')) e.push('mancano i colori di Natale');
    if (document.querySelector('.nat-box')) e.push('riquadro delle partite con la lega chiusa');
    go('reg', 11); if (document.body.classList.contains('nat')) e.push('i colori restano dopo Natale');
    // ogni scelta incerta ha il racconto, ogni prezzo nel nome è quello vero
    for (const v of EVENTS.filter(x => /^natale_/.test(x.id))) for (const c of v.choices) {
      if ((c.fx.odds || c.ask) && !(c.ok && c.ko)) e.push('manca il racconto: ' + v.id);
      const m = c.label.match(/\$(\d+)k/); if ((m ? +m[1] : 0) !== Math.max(0, -(c.fx.cash || 0))) e.push('prezzo sbagliato: ' + v.id);
    }
    return e;
  }));
  // lega aperta: molte stagioni, si controlla tutto a ogni Natale
  const many = await pg.evaluate(() => {
    const e = [], n = { natali: 0, sponsor: 0, soldi: [], premi: 0, bene: 0, male: 0, giocate: 0, teams: new Set() };
    S.lgOpen = true;
    const sample = () => { for (const p of clients()) p.agency = null; S.clients = []; for (const p of shuffle(Object.values(S.players).filter(p => p.team != null && !p.retired && !isEuT(teamOf(p)) && p.ovr >= 70)).slice(0, 12)) { S.clients.push(p.id); p.agency = S.agency; p.comm = 3; p.morale = 60; } };
    const r0 = UI.render; UI.render = () => {}; const sv = window.save;
    for (let k = 0; k < 10; k++) {
      go('reg', 9); sample(); go('reg', 10); n.natali++;
      const G = S.xmas.games, ids = G.flatMap(g => [g.h, g.a]); ids.forEach(i => n.teams.add(i));
      if (G.length !== 3 || new Set(ids).size !== 6 || ids.some(i => isEuT(S.teams[i]))) e.push('partite di Natale sbagliate');
      const m = S.nextRound; for (const t of LT()) if (!m[t.id] || m[m[t.id].opp].opp !== t.id || m[m[t.id].opp].home === m[t.id].home) e.push('calendario rotto: ' + t.name);
      if (S.inbox.length > 2) e.push('troppi imprevisti insieme');
      const ad = S.inbox.find(x => x.data.fee);
      if (ad) {
        n.sponsor++; const p = P(ad.pid);
        if (!xmasTeam(p.team) || p.injury) e.push('sponsor a chi non gioca a Natale');
        const c0 = S.cash; resolveEvent(ad.id, 0); const got = S.cash - c0;
        if (got !== Math.round(ad.data.fee * SPONSOR_CUT / 100) * 100) e.push('compenso sbagliato ' + got);
        if (!S.xmas.deal || S.xmas.deal.pid !== p.id) e.push('contratto non ricordato');
        n.soldi.push(got / 1000 | 0);
      }
      const team = Object.fromEntries(clients().map(p => [p.id, p.team]));
      S.inbox = []; advance();
      if (G.some(g => g.sh == null)) e.push('manca un risultato');
      for (const p of clients()) if (p.week) { const g = p.week.filter(x => x.xmas); if (g.length !== (ids.includes(team[p.id]) ? 1 : 0)) e.push('partita di Natale di ' + p.name); if (g.length) n.giocate++; }
      for (const r of S.evDone.filter(x => x.ico === '🎄')) { if (/\{\w/.test(r.story)) e.push('segnaposto: ' + r.story); if (/premio/.test(r.fx)) n.premi++; if (r.good) n.bene++; if (r.good === false) n.male++; }
    }
    UI.render = r0; n.teams = n.teams.size; return { e, n };
  });
  bad.push(...new Set(many.e)); console.log(JSON.stringify(many.n));
  ok(many.n.sponsor >= 4 && many.n.teams > 6, 'le partite o gli sponsor non cambiano mai');
  // le schermate: un campione sicuro a Natale, con lo sponsor, che gioca benissimo
  bad.push(...await pg.evaluate(() => {
    const e = []; go('reg', 9); S.clients.forEach(id => P(id).agency = null); S.clients = [];
    const t = LT().sort((a, b) => teamStrength(b.id) - teamStrength(a.id)).slice(0, 2);
    for (const x of t) { const p = rosterOf(x.id).filter(p => !p.injury).sort((a, b) => b.ovr - a.ovr)[0]; S.clients.push(p.id); p.agency = S.agency; p.comm = 3; p.morale = 60; p.hype = 60; p.sponsors = []; }
    const wd = xmasDraw; xmasDraw = x => t.includes(x) ? 1e4 : wd(x); const ch = window.chance; go('reg', 10); xmasDraw = wd;
    if (!S.inbox.some(x => x.data.fee)) e.push('un campione in campo a Natale deve avere la proposta');
    S.inbox = S.inbox.filter(x => x.data.fee); UI.go('week'); return e;
  }));
  ok(await pg.locator('.nat-box').isVisible(), 'manca il riquadro delle partite di Natale'); ok(await wide() <= 0, 'la Home di Natale esce dai bordi');
  ok(await pg.evaluate(() => getComputedStyle(document.body, '::after').pointerEvents) === 'none', 'la neve blocca i tocchi');
  await pg.evaluate(() => window.scrollTo(0, 0)); await shot('1-home');
  await pg.evaluate(() => document.querySelector('.nat-box').scrollIntoView()); await pg.evaluate(() => window.scrollBy(0, -150)); await shot('2-partite');
  await pg.evaluate(() => document.querySelector('.ev .choices').scrollIntoView({ block: 'end' })); await shot('3-sponsor');
  await pg.locator('.choices button').first().click();
  await pg.evaluate(() => { UI.showWeek = window.sw; const p = P(S.xmas.deal.pid); p.pts = p.gp * 8; p.reb = p.gp; p.ast = p.gp; window.c0 = S.seasonIncome; advance(); });
  await pg.waitForTimeout(400);
  ok(await pg.locator('.nat-wr .nat-g').count() === 3, 'i risultati di Natale nella schermata della settimana'); ok(await wide() <= 0, 'i risultati di Natale escono dai bordi');
  await shot('4-risultati'); await pg.click('#wr-go'); await pg.waitForTimeout(300);
  const card = await pg.locator('.ev-res').first().innerText();
  ok(/Il Natale di/.test(card) && /premio di/.test(card) && !/Hai scelto/.test(card), 'esito di Natale: ' + card);
  await pg.evaluate(() => document.querySelector('.ev-res').scrollIntoView({ block: 'center' })); await shot('5-esito');
  // la home segnala il racconto finché non lo leggi (nasce fuori dalla home e sparisce alla settimana dopo)
  const pip = () => pg.evaluate(() => { UI.go('home'); return [+(document.querySelector('#tab-week .hm-pip')?.textContent || 0), document.querySelector('#tab-week').innerText.replace(/\s+/g, ' ')]; });
  const [n1, t1] = await pip(); ok(/Natale com'è andato/.test(t1), 'la home non segnala il racconto di Natale: ' + t1); await shot('6-home-avviso');
  await pg.click('#tab-week'); ok(await pg.locator('.ev-res').first().isVisible(), 'dalla casella Settimana non si arriva al racconto');
  const tales = await pg.evaluate(() => { const l = UI.hmTales(); l.forEach(d => UI.evSeen(d.id)); return l.length; });
  const [n2, t2] = await pip(); ok(tales > 0 && n1 - n2 === tales && !/com'è andato/.test(t2), 'letto il racconto, l\'avviso deve sparire');
  // salvataggio vecchio, aperto proprio nella settimana di Natale
  await pg.evaluate(() => { document.querySelectorAll('.modal').forEach(() => UI.closeModal()); go('reg', 10); delete S.xmas; UI.render(); S.inbox = []; UI.showWeek = a => a && a(); advance(); save(); });
  await pg.reload(); await pg.waitForTimeout(500); ok(await pg.locator('.hero').isVisible(), 'il salvataggio si riapre');
  console.log(dev, '·', bad.length ? bad : 'Natale: tutto a posto');
  await b.close(); process.exit(bad.length ? 1 : 0);
})();
