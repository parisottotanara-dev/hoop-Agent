// Reel "Sedicenne": si parte dal ragazzo appena trovato (16 anni, potenziale alto), firma lampo,
// tre stagioni dopo vale 80 (19 anni). Chiude con una domanda. Seed 7 come "Lo scopritore".
module.exports = {
  seed: 7,
  async setup(R) {
    await R.pg.fill('#f-agent', 'Gigi'); await R.pg.fill('#f-agency', 'Hoop');
    await R.pg.click('form button'); await R.wait(900);
    await R.js(() => {
      Tutorial.end(); S.missionsDone = true; hideToast();
      createEvent(EVENTS.find(x => x.id === 'osservatore'), null); UI.go('home');
    });
    await R.wait(300);
    await R.pg.click('.evs .choices button'); await R.wait(400);
    await R.pg.click('#ev-go'); await R.wait(700);
    const k = await R.js(() => { const id = Math.max(...Object.keys(S.players).map(Number)), p = S.players[id]; window.KID = id; return { name: p.name, age: p.age, ovr: p.ovr, pot: p.pot }; });
    console.log('ragazzo', JSON.stringify(k));
  },
  scenes: [
    { cap: 'Ha *16 anni*. Potenziale *89*.', capCls: 'big foot',
      say: '[excited] Sedici anni! Potenziale ottantanove!',
      run: async R => { await R.wait(900); await R.tap('#modal-body [onclick^="UI.pitchModal"]', { pause: 250 }); } },
    { cap: 'Arriva *prima degli altri*',
      say: '[excited] Arriva prima degli altri e fallo firmare!',
      run: async R => {
        await R.js(() => { missionEasy = KID; });
        await R.tap('#modal-body [onclick^="UI.doStartTalk"]', { pause: 100 });
        await R.wait(250); await R.tap('#modal-body [onclick^="UI.doTalkAccept"]', { pause: 100 });
      } },
    { cap: '3 stagioni dopo: *80!*', capCls: 'big foot',
      say: '[excited] Tre stagioni dopo? Ottanta!',
      run: async R => {
        await R.cut(async () => {
          const r = await R.js(() => {
            hideToast(); window.toast = () => {}; UI.showWeek = f => f && f(); UI.autoPo = true; S.watchCup = false; S.lgOpen = false;
            UI.openCup = () => {}; UI.showCup = () => {}; UI.showDraft = () => {};
            const s0 = S.season; let g = 0;
            while (S.season < s0 + 3 && g++ < 200) { S.inbox = []; S.events = []; try { advance(); } catch (e) { return 'err ' + e.message; } }
            const p = S.players[KID];
            return { season: S.season - s0, phase: S.phase, week: S.week, age: p.age, ovr: p.ovr, pot: p.pot, client: S.clients.includes(KID), team: p.team, eclub: p.eclub, sal: p.salary };
          });
          console.log('dopo', JSON.stringify(r));
          await R.js(() => { UI.closeModal(); scrollTo(0, 0); UI.go('clients'); UI.player(KID); });
          await R.wait(400);
        });
      } },
    { cap: 'Tu lo avresti *firmato?*', capCls: 'big',
      say: '[excited] E tu, lo avresti firmato?' },
    { say: '[excited] Hoop Agent! Gratis, sul telefono!',
      run: async R => { await R.end('Scopri talenti. Tratta. Crea campioni.', 'hoopagent.it'); } },
  ],
};
