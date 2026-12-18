// Reel "Milioni": 15 secondi veloci. Gancio con il contratto di una stella, poi l'album delle figurine,
// una firma, la Final Four in diretta e la chiusura. Gigi entusiasta, frasi brevi.
module.exports = {
  seed: 11,
  async setup(R) {
    await R.pg.fill('#f-agent', 'Gigi'); await R.pg.fill('#f-agency', 'Hoop');
    await R.pg.click('form button'); await R.wait(900);
    const star = await R.js(() => {
      Tutorial.end(); S.missionsDone = true; hideToast(); S.lgOpen = true;
      const p = Object.values(S.players).filter(p => !p.retired && p.team != null).sort((a, b) => b.ovr - a.ovr)[0];
      S.rep = 99; UI.sort = 'ovr'; UI.zone = 'L'; UI.go('market'); UI.open('market', 'pro');
      return { name: p.name, ovr: p.ovr, sal: p.salary, yrs: p.years, ag: p.agency };
    });
    console.log('stella', JSON.stringify(star));
  },
  scenes: [
    { cap: 'Un contratto da *48 milioni*. E il 3% è tuo.', capCls: 'big foot',
      run: async R => { await R.wait(500); await R.tap('.fg', { pause: 300 }); },
      say: '[excited] Quarantotto milioni di contratto... e il tre per cento è tuo!' },
    { cap: 'Scopri i talenti di *mezzo mondo*',
      say: '[excited] Scopri i talenti di mezzo mondo!',
      run: async R => {
        await R.cut(async () => { await R.js(() => { UI.closeModal(); scrollTo(0, 260); }); });
        await R.scroll(1700, 2300);
      } },
    { cap: 'Tratta. *Firma.*',
      say: '[excited] Tratta... e fallo firmare!',
      run: async R => {
        await R.cut(async () => { await R.js(() => {
          UI.zone = ''; S.rep = 5; S.cash += 100000; const p = Object.values(S.players).filter(p => !p.retired && p.team == null && !p.school && openChance(p) > 0).sort((a, b) => b.pot - a.pot)[0];
          missionEasy = p.id; startTalk(p.id); scrollTo(0, 0); UI.go('market'); UI.pitchModal(p.id);
        }); });
        await R.wait(500); await R.tap('#modal-body [onclick^="UI.doTalkAccept"]', { pause: 300 });
      } },
    { cap: 'E portalo a *vincere tutto!*', capCls: 'low',
      say: '[excited] E portalo a vincere tutto!',
      run: async R => {
        await R.cut(async () => {
          await R.js(() => { hideToast(); S.lgOpen = false; window.toast = () => {}; UI.showWeek = f => f && f(); let g = 0;
            while (S.phase === 'fa' && g++ < 10) { S.inbox = []; advance(); }
            while (S.phase === 'reg' && S.week < REG_WEEKS && g++ < 40) { S.inbox = []; advance(); }
            S.inbox = []; UI.render(); advance(); });
          await R.wait(400); await R.pg.click('#cup-w0'); await R.wait(5200);
        });
      } },
    { cap: 'Tu chi firmeresti *per primo?*', capCls: 'low',
      say: '[excited] E tu, chi firmeresti per primo?' },
    { say: '[excited] Hoop Agent! Gratis, sul telefono!',
      run: async R => { await R.end('Scopri talenti. Tratta. Crea campioni.', 'hoopagent.it'); } },
  ],
};
