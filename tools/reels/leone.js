// Pezzo di gioco per il profilo "imprevisti che succedono davvero": l'imprevisto del leone in giardino,
// il dito sceglie "Convincilo per un gatto" e si vede l'esito. Poi la schermata finale.
module.exports = {
  seed: 11,
  async setup(R) {
    await R.pg.fill('#f-agent', 'Gigi'); await R.pg.fill('#f-agency', 'Hoop');
    await R.pg.click('form button'); await R.wait(900);
    const c = await R.js(() => {
      Tutorial.end(); S.missionsDone = true; hideToast(); window.toast = () => {};
      const p = Object.values(S.players).filter(p => !p.retired && p.team == null && !p.school && openChance(p) > 0).sort((a, b) => b.pot - a.pot)[0];
      S.cash += 100000; missionEasy = p.id; startTalk(p.id); UI.pitchModal(p.id);
      return p.id;
    });
    await R.wait(300); await R.pg.click('#modal-body [onclick^="UI.doTalkAccept"]'); await R.wait(400);
    const info = await R.js(pid => { UI.closeModal(); hideToast(); S.inbox = []; const p = P(pid);
      createEvent(EVENTS.find(x => x.id === 'animali'), p); UI.go('home');
      const e = document.querySelector('.evs'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 250);
      return { name: p.name, age: p.age, pos: p.pos, nat: p.nat, look: p.look || p.av || null }; }, c);
    console.log('cliente', JSON.stringify(info));
  },
  scenes: [
    { cap: 'Il tuo campione vuole *un leone*',
      run: async R => { await R.wait(1400); } },
    { cap: 'Tu: "Prendi *un gatto*"',
      run: async R => { await R.tap('.evs .choices button', { pause: 400 }); await R.wait(1600); } },
    { run: async R => { await R.end('Scopri talenti. Tratta. Crea campioni.', 'hoopagent.it'); } },
  ],
};
