// Reel "Finale": si parte dall'ultimo minuto del supplementare della finale di Coppa (seed 17: Valencia Paellas
// batte Fenerbabà 83-81 dopo un supplementare), il tuo cliente alza la Coppa, poi la domanda.
// Il cliente è il migliore della squadra che vince, messo in agenzia prima di guardare la partita.
module.exports = {
  seed: 17,
  async setup(R) {
    await R.pg.fill('#f-agent', 'Gigi'); await R.pg.fill('#f-agency', 'Hoop');
    await R.pg.click('form button'); await R.wait(900);
    const r = await R.js(() => {
      Tutorial.end(); S.missionsDone = true; hideToast(); window.toast = () => {}; UI.showWeek = f => f && f(); S.lgOpen = false; let g = 0;
      while (S.phase === 'fa' && g++ < 10) { S.inbox = []; advance(); }
      while (S.phase === 'reg' && S.week < REG_WEEKS && g++ < 40) { S.inbox = []; advance(); }
      S.inbox = []; UI.render(); advance();
      const G = S.cup.ff.fin.G, w = G.hs > G.as ? 'h' : 'a';
      const best = [...G.box[w]].sort((x, y) => y.pts - x.pts)[0], p = S.players[best.pid];
      p.agency = S.agency; p.comm = 3; S.clients.push(p.id);
      return { w: S.teams[G[w]].name, score: G.hs + '-' + G.as, ot: G.ot, cli: p.name, pts: best.pts };
    });
    console.log('finale', JSON.stringify(r));
    await R.wait(300);
    await R.pg.click('.po-acts2 button:nth-child(2)'); await R.wait(200);
    await R.pg.click('.po-acts2 button:nth-child(2)'); await R.wait(200);
    await R.pg.click('#cup-w2'); await R.wait(100);
    await R.js(() => { UI.poSpeed = 2; });
    // corre fino al supplementare, poi rallenta: si parte a 2 minuti dalla fine
    const until = lim => R.pg.waitForFunction(lim => { const c = document.getElementById('pl-clk').textContent; const m = c.match(/suppl.* (\d+):(\d+)/i); return (m ? +m[1] * 60 + +m[2] : 999) <= lim; }, lim, { timeout: 30000, polling: 'raf' });
    await until(998);
    await R.js(() => { UI.poSpeed = 1; });
    await until(125);
    await R.js(() => { UI.poSpeed = 0; });
  },
  scenes: [
    { cap: 'Finale di Coppa. *Supplementare.*', capCls: 'big foot',
      say: '[excited] Finale di Coppa! Supplementare!' },
    { cap: 'Il tuo cliente *alza la Coppa!*',
      say: '[excited] [shouting] E il tuo cliente alza la Coppa!',
      run: async R => { await R.wait(600); } },
    { cap: 'Tu chi porteresti *in finale?*', capCls: 'big',
      say: '[excited] E tu, chi porteresti in finale?' },
    { say: '[excited] Hoop Agent! Gratis, sul telefono!',
      run: async R => { await R.end('Scopri talenti. Tratta. Crea campioni.', 'hoopagent.it'); } },
  ],
};
