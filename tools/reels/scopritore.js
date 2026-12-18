// Reel "Lo scopritore": lo scout trova un ragazzino, lo vai a conoscere, trattate e firma.
// "say" è la frase di Coach Gigi (voce in tools/reels/voce/scopritore-N.mp3, generata con i tag di eleven_v3 davanti),
// "cap" la scritta grande (*parola* = in rosso). Con seed 7 il ragazzo è sempre lo stesso: 16 anni, 58 oggi, potenziale 89,
// chiede l'1,5% e $15k alla firma, poi fa la controfferta 2% e $10k. Se cambi il gioco, controlla che i numeri tornino.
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
    // l'imprevisto appena sotto la scritta
    await R.js(() => { const e = document.querySelector('.evs'); scrollTo(0, e.getBoundingClientRect().top + scrollY - 205); });
  },
  scenes: [
    { cap: 'Il tuo scout giura di aver trovato *un fenomeno*',
      say: '[excited] [raspy] Il tuo scout giura di aver trovato un fenomeno. Vuole solo i soldi per il viaggio.' },
    { cap: 'Gli paghi il viaggio...',
      say: '[raspy] E va bene, paghiamogli il viaggio...',
      run: async R => { await R.tap('.evs .choices button'); } },
    { cap: '16 anni. Oggi vale 58. *Può arrivare a 89.*',
      say: '[excited] [raspy] Sedici anni. Oggi vale cinquantotto, ma può arrivare a ottantanove!',
      run: async R => { await R.wait(300); await R.tap('#ev-go'); } },
    { cap: 'Nessuno lo conosce ancora. *Tu sì.*',
      say: '[raspy] Nessuno lo conosce ancora. Tu sì. Vai a parlarci, prima degli altri.',
      run: async R => {
        await R.wait(700); await R.tap('#modal-body [onclick^="UI.pitchModal"]');
        // come nella missione di Gigi: la firma arriva alla seconda offerta, così il video racconta sempre la stessa storia
        await R.js(() => { missionEasy = Math.max(...Object.keys(S.players).map(Number)); });
        await R.wait(300); await R.tap('#modal-body [onclick^="UI.doStartTalk"]');
      } },
    { cap: 'Ti lascia l\'1,5%. *Tu chiedi il 2.*',
      say: '[happy] [raspy] Lui ti lascia l\'uno e mezzo per cento. Tu chiedi il due. [chuckles] Si tratta.',
      run: async R => {
        await R.wait(600);
        await R.set('tk-c', 2); await R.set('tk-b', 0);
        await R.tap('#modal-body [onclick^="UI.doTalkOffer"]');
      } },
    { cap: 'Va bene il 2%, ma vuole *10 mila alla firma*',
      say: '[raspy] Il due per cento gli sta bene, ma vuole diecimila dollari alla firma. Affare fatto.',
      run: async R => { await R.wait(1400); await R.tap('#modal-body [onclick^="UI.doTalkAccept"]'); } },
    { cap: '*Firmato!* Ora fallo diventare un campione',
      say: '[laughs] [excited] Firmato! Adesso fallo diventare un campione. Prima che te lo rubino gli altri agenti.',
      run: async R => { await R.wait(800); await R.js(() => { const r = document.getElementById('t-pls'); if (r) r.scrollIntoView({ block: 'end', behavior: 'smooth' }); }); } },
    { say: '[excited] [raspy] Hoop Agent. Gratis, sul telefono.',
      run: async R => { await R.end('Scopri talenti. Tratta. Crea campioni.', 'hoopagent.it'); } },
  ],
};
