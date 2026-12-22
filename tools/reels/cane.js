// Reel "Il cane ha mangiato il contratto": imprevisto assurdo, scelta, esito, domanda. 10-15 secondi.
module.exports = {
  seed: 11,
  async setup(R) {
    await R.pg.fill('#f-agent', 'Gigi'); await R.pg.fill('#f-agency', 'Hoop');
    await R.pg.click('form button'); await R.wait(900);
    const r = await R.js(() => {
      Tutorial.end(); S.missionsDone = true; hideToast(); window.toast = () => {};
      // un cliente già in squadra, con il suo primo sponsor
      const p = Object.values(S.players).filter(p => !p.retired && !p.school && p.team != null && !isEuT(teamOf(p)) && p.ovr >= 74 && p.ovr <= 77).sort((a, b) => a.id - b.id)[0];
      S.lgOpen = true; p.agency = null; S.clients.unshift(p.id); p.comm = 3; p.rel = 70; p.sponsors = [];
      p.sponsors.push({ brand: BRANDS[0], value: 40, years: 2 });
      S.inbox = []; S.unlNew = []; createEvent(EVENTS.find(x => x.id === 'cane'), p); UI.go('home');
      const e = document.querySelector('.evs'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 200);
      return { name: p.name, age: p.age, sp: p.sponsors, h: scrollY };
    });
    console.log('cliente', JSON.stringify(r));
  },
  scenes: [
    { cap: 'Il cane ha mangiato *il contratto!*', capCls: 'foot',
      say: '[excited] Il cane del tuo giocatore ha mangiato il contratto!',
      run: async R => { await R.wait(200); await R.scroll(await R.js(() => scrollY + 14), 900); } },
    { cap: 'E tu lo fai diventare *una star*', capCls: 'foot',
      say: 'E tu che fai? Lo fai diventare una star dei social!',
      run: async R => { await R.tap('.evs .choices button:nth-of-type(2)', { pause: 250 }); await R.js(() => { const e = document.querySelector('.ev-res'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 200); }); } },
    { cap: 'Tu cosa *avresti fatto?*', capCls: 'low',
      say: '[excited] Tu cosa avresti fatto?' },
    { say: '[excited] Hoop Agent! Gratis, sul telefono!',
      run: async R => { await R.end('Scopri talenti. Tratta. Crea campioni.', 'hoopagent.it'); } },
  ],
};
