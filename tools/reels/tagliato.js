// Pezzo di gioco per la storia "Tagliato" (video con scene fatte con l'IA e voce del narratore,
// montato a parte con tools/reels/storia.sh). Niente voce qui: le durate seguono il racconto.
// Seed 7: lo scout trova Rayan Dubois, 16 anni, potenziale 89; tre stagioni dopo vale 80.
module.exports = {
  seed: 7,
  tail: 0.2,
  async setup(R) {
    await R.pg.fill('#f-agent', 'Gigi'); await R.pg.fill('#f-agency', 'Hoop');
    await R.pg.click('form button'); await R.wait(900);
    await R.js(() => {
      Tutorial.end(); S.missionsDone = true; hideToast();
      createEvent(EVENTS.find(x => x.id === 'osservatore'), null); UI.go('home'); scrollTo(0, 0);
    });
    await R.wait(300);
  },
  scenes: [
    // "Quella notte, al buio, aprì un gioco sul telefono. E capì una cosa." (5,4 s)
    { run: async R => { await R.wait(1800); await R.scroll(260, 1600); await R.wait(1900); } },
    // "Non era il più forte in campo... ma sapeva vedere chi lo sarebbe diventato." (5,2 s)
    { run: async R => {
        await R.cut(async () => { await R.js(() => { window.REP0 = S.rep; S.rep = 99; S.lgOpen = true; UI.sort = 'ovr'; UI.zone = 'L'; UI.go('market'); UI.open('market', 'pro'); scrollTo(0, 260); }); });
        await R.scroll(1500, 4800); await R.wait(300);
      } },
    // "Un ragazzino di sedici anni. Sconosciuto. Potenziale ottantanove." (7 s con la pausa)
    { cap: 'Potenziale *89*', capCls: 'foot',
      run: async R => {
        await R.cut(async () => { await R.js(() => { S.rep = REP0; S.lgOpen = false; UI.zone = ''; UI.go('home'); scrollTo(0, 0); const e = document.querySelector('.evs'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 205); }); await R.wait(200);
          await R.pg.click('.evs .choices button'); await R.wait(400); await R.pg.click('#ev-go'); await R.wait(600); });
        await R.wait(6800);
      } },
    // "Tre stagioni dopo, valeva ottanta." (2,2 s)
    { cap: '3 stagioni dopo: *80*', capCls: 'foot',
      run: async R => {
        await R.cut(async () => {
          await R.js(() => {
            const KID = Math.max(...Object.keys(S.players).map(Number)); missionEasy = KID; startTalk(KID); talkAcceptAsk(KID);
            hideToast(); window.toast = () => {}; UI.showWeek = f => f && f(); UI.autoPo = true; S.watchCup = false; S.lgOpen = false;
            UI.openCup = () => {}; UI.showCup = () => {}; UI.showDraft = () => {};
            const s0 = S.season; let g = 0;
            while (S.season < s0 + 3 && g++ < 200) { S.inbox = []; S.events = []; advance(); }
            UI.closeModal(); scrollTo(0, 0); UI.go('clients'); UI.player(KID);
          });
          await R.wait(400);
        });
        await R.wait(2100);
      } },
  ],
};
