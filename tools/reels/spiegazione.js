// Reel "Spiegazione": il video da fissare in cima al profilo. Gigi si presenta e racconta il gioco in modo simpatico:
// sei un procuratore, scopri ragazzi, li fai firmare, sopravvivi agli imprevisti, li porti a vincere. Circa 30 secondi.
module.exports = {
  seed: 11,
  async setup(R) {
    await R.pg.fill('#f-agent', 'Gigi'); await R.pg.fill('#f-agency', 'Hoop');
    await R.pg.click('form button'); await R.wait(900);
    await R.js(() => { Tutorial.end(); S.missionsDone = true; hideToast(); UI.go('home'); scrollTo(0, 0); });
  },
  scenes: [
    { cap: 'Qui non tiri. *Scegli chi tira.*', capCls: 'big foot',
      say: '[excited] Qui non si tira a canestro! Qui scegli chi tira!',
      run: async R => { await R.wait(300); await R.scroll(260, 900); } },
    { cap: 'Sei un *procuratore*. Parti con 50 mila dollari.',
      say: '[excited] Io sono Coach Gigi, e tu sei un procuratore! Parti dall\'Europa con cinquantamila dollari e tanta faccia tosta!',
      run: async R => { await R.wait(400); await R.scroll(0, 900); } },
    { cap: 'Scopri ragazzi che *nessuno guarda*',
      say: '[excited] Scopri ragazzini che nessuno guarda!',
      run: async R => {
        await R.cut(async () => { await R.js(() => { S.rep = 99; S.lgOpen = true; UI.sort = 'pot'; UI.go('market'); UI.open('market', 'prospect'); scrollTo(0, 260); }); });
        await R.scroll(1500, 1700);
      } },
    { cap: 'Convincili a *firmare con te*',
      say: '[excited] Convincili a firmare con te!',
      run: async R => {
        await R.cut(async () => { await R.js(() => {
          UI.closeModal(); S.rep = 5; S.cash += 100000; const p = Object.values(S.players).filter(p => !p.retired && p.team == null && !p.school && openChance(p) > 0).sort((a, b) => b.pot - a.pot)[0];
          missionEasy = p.id; startTalk(p.id); scrollTo(0, 0); UI.go('market'); UI.pitchModal(p.id);
        }); });
        await R.wait(150); await R.tap('#modal-body [onclick^="UI.doTalkAccept"]', { pause: 120 });
      } },
    { cap: 'Sopravvivi agli imprevisti. *Tipo un leone.*',
      say: '[excited] Sopravvivi agli imprevisti! Sì, anche al leone in giardino!',
      run: async R => {
        await R.cut(async () => { await R.js(() => {
          UI.closeModal(); hideToast(); const pid = S.clients[S.clients.length - 1];
          createEvent(EVENTS.find(x => x.id === 'animali'), P(pid)); UI.go('home');
          const e = document.querySelector('.evs'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 205);
        }); });
        await R.wait(1600);
      } },
    { cap: 'E portalo a *vincere tutto!*', capCls: 'low',
      say: '[excited] E portalo a vincere tutto!',
      run: async R => {
        await R.cut(async () => {
          await R.js(() => { hideToast(); S.inbox = []; S.lgOpen = false; window.toast = () => {}; UI.showWeek = f => f && f(); let g = 0;
            while (S.phase === 'fa' && g++ < 10) { S.inbox = []; advance(); }
            while (S.phase === 'reg' && S.week < REG_WEEKS && g++ < 40) { S.inbox = []; advance(); }
            S.inbox = []; UI.render(); advance(); });
          await R.wait(400); await R.pg.click('#cup-w0'); await R.wait(5200);
        });
      } },
    { say: '[excited] Hoop Agent! Gratis, sul telefono. Provalo!',
      run: async R => { await R.end('Scopri talenti. Tratta. Crea campioni.', 'hoopagent.it'); } },
  ],
};
