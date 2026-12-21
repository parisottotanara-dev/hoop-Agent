// Reel "Spiegazione": il video da fissare in cima al profilo. Si parte con una promessa in positivo e una figurina
// da stella (mai una negazione, richiesta dell'utente del 21/12/2026), poi Gigi si presenta e racconta il gioco. Circa 25 secondi.
module.exports = {
  seed: 11,
  async setup(R) {
    await R.pg.fill('#f-agent', 'Gigi'); await R.pg.fill('#f-agency', 'Hoop');
    await R.pg.click('form button'); await R.wait(900);
    const k = await R.js(() => { Tutorial.end(); S.missionsDone = true; hideToast(); S.rep = 99; S.lgOpen = true; UI.sort = 'pot'; UI.go('market'); UI.open('market', 'prospect'); scrollTo(0, 230);
      const p = Object.values(S.players).filter(p => p.school && !p.retired).sort((a, b) => b.pot - a.pot)[0]; return { n: p.name, a: p.age, o: p.ovr, pot: p.pot }; });
    console.log('ragazzo', JSON.stringify(k));
  },
  scenes: [
    { cap: 'Trova un ragazzo sconosciuto. *Fallo diventare una stella.*', capCls: 'big foot',
      say: '[excited] Trova un ragazzo che nessuno conosce, e fallo diventare una stella!',
      run: async R => { await R.wait(300); await R.tap('.fg', { pause: 500 }); } },
    { cap: 'Il *procuratore* sei tu. Parti con 50 mila dollari.',
      say: '[excited] Io sono Coach Gigi, e qui il procuratore sei tu! Parti dall\'Europa con cinquantamila dollari e tanta faccia tosta!',
      run: async R => {
        await R.cut(async () => { await R.js(() => { UI.closeModal(); S.rep = 5; UI.go('home'); scrollTo(0, 0); }); });
        await R.wait(400); await R.scroll(260, 1400);
      } },
    { cap: 'Scova i talenti *prima degli altri*',
      say: '[excited] Scova i talenti prima degli altri!',
      run: async R => {
        await R.cut(async () => { await R.js(() => { S.rep = 99; UI.go('market'); UI.open('market', 'prospect'); scrollTo(0, 900); }); });
        await R.scroll(2400, 1700);
      } },
    { cap: 'Strappa il *contratto migliore*',
      say: '[excited] Strappa il contratto migliore!',
      run: async R => {
        await R.cut(async () => { await R.js(() => {
          UI.closeModal(); S.rep = 5; S.cash += 100000; const p = Object.values(S.players).filter(p => !p.retired && p.team == null && !p.school && openChance(p) > 0).sort((a, b) => b.pot - a.pot)[0];
          missionEasy = p.id; startTalk(p.id); scrollTo(0, 0); UI.go('market'); UI.pitchModal(p.id);
        }); });
        await R.wait(1100); await R.tap('#modal-body [onclick^="UI.doTalkAccept"]', { pause: 300 });
      } },
    { cap: 'Gestisci gli imprevisti. *Anche un leone.*',
      say: '[excited] Gestisci gli imprevisti più assurdi, sì, anche il leone in giardino!',
      run: async R => {
        await R.cut(async () => { await R.js(() => {
          UI.closeModal(); hideToast(); const pid = S.clients[S.clients.length - 1];
          createEvent(EVENTS.find(x => x.id === 'animali'), P(pid)); UI.go('home');
          const e = document.querySelector('.evs'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 205);
        }); });
        await R.wait(1600);
      } },
    { cap: 'E portali a *vincere tutto!*', capCls: 'low',
      say: '[excited] E porta i tuoi ragazzi a vincere tutto!',
      run: async R => {
        await R.cut(async () => {
          await R.js(() => { hideToast(); S.inbox = []; S.lgOpen = false; window.toast = () => {}; UI.showWeek = f => f && f(); let g = 0;
            while (S.phase === 'fa' && g++ < 10) { S.inbox = []; advance(); }
            while (S.phase === 'reg' && S.week < REG_WEEKS && g++ < 40) { S.inbox = []; advance(); }
            S.inbox = []; UI.render(); advance(); });
          await R.wait(400); await R.pg.click('#cup-w0'); await R.wait(5200);
        });
      } },
    { say: '[excited] Hoop Agent. Gratis, sul telefono. Il tuo primo campione ti aspetta!',
      run: async R => { await R.end('Scopri talenti. Tratta. Crea campioni.', 'hoopagent.it'); } },
  ],
};
