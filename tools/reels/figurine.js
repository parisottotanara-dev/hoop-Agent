// Reel "Figurine": le figurine più rare dell'album, una dopo l'altra, poi "quale vuoi?". 10-15 secondi.
module.exports = {
  seed: 11,
  async setup(R) {
    await R.pg.fill('#f-agent', 'Gigi'); await R.pg.fill('#f-agency', 'Hoop');
    await R.pg.click('form button'); await R.wait(900);
    const r = await R.js(() => {
      Tutorial.end(); S.missionsDone = true; hideToast(); S.lgOpen = true; S.rep = 99;
      UI.sort = 'ovr'; UI.zone = 'L'; UI.go('market'); UI.open('market', 'pro');
      const f = document.querySelector('.fg'); scrollTo(0, f.getBoundingClientRect().top + scrollY - 190);
      const n = {}; Object.values(S.players).filter(p => !p.retired && !p.school).forEach(p => { const k = rarity(p.ovr); n[k] = (n[k] || 0) + 1; });
      return { n, top: [...document.querySelectorAll('.fg')].slice(0, 6).map(x => x.innerText.replace(/\n/g, ' ')) };
    });
    console.log('figurine', JSON.stringify(r));
  },
  scenes: [
    { cap: '*97!* Una delle più rare', capCls: 'foot',
      say: 'Novantasette! Una delle figurine più rare dell\'album!',
      run: async R => { await R.wait(900); await R.js(() => 0); await R.scroll(await R.js(() => scrollY + 120), 1100); await R.scroll(await R.js(() => scrollY - 120), 600); } },
    { cap: 'Opale, diamante, *rubino*', capCls: 'foot',
      say: '[excited] Opale! Diamante! Rubino!',
      run: async R => { await R.scroll(await R.js(() => scrollY + 1150), 1600); } },
    { cap: 'Chi vuoi *nella tua agenzia?*', capCls: 'foot',
      say: 'E tu, chi vuoi nella tua agenzia?',
      run: async R => { await R.scroll(await R.js(() => document.querySelector('.fg').getBoundingClientRect().top + scrollY - 190), 900); } },
    { say: '[excited] Hoop Agent! Gratis, sul telefono!',
      run: async R => { await R.end('Scopri talenti. Tratta. Crea campioni.', 'hoopagent.it'); } },
  ],
};
