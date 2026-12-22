// Reel "Era un bluff": la squadra dice "ultima offerta", tu insisti e cedono. 10-15 secondi.
module.exports = {
  seed: 11,
  async setup(R) {
    await R.pg.fill('#f-agent', 'Gigi'); await R.pg.fill('#f-agency', 'Hoop');
    await R.pg.click('form button'); await R.wait(900);
    const r = await R.js(() => {
      Tutorial.end(); S.missionsDone = true; hideToast(); S.lgOpen = true; S.rep = 90; S.cash += 1e6; S.unl = undefined;
      // un tuo cliente forte, svincolato, con un'offerta della lega
      const p = Object.values(S.players).filter(p => !p.retired && p.team == null && !p.school && lgWants(p)).sort((a, b) => b.ovr - a.ovr)[0];
      p.agency = null; S.clients.push(p.id); p.comm = 3; p.rel = 70;
      for (let g = 0; g < 40 && !S.offers.some(o => o.pid === p.id && !isEuT(S.teams[o.teamId])); g++) makeOffersFor(p, 1);
      S.offers = S.offers.filter(o => o.pid === p.id && !isEuT(S.teams[o.teamId])).slice(0, 1);
      const o = S.offers[0]; o.final = true; o.bluff = true; o.patience = 2;
      window.PID = p.id; window.OID = o.id; UI.negotiation(p.id);
      return { name: p.name, ovr: p.ovr, team: teamName(S.teams[o.teamId]), sal: o.salary, max: o.max, y: o.years, cli: isClient(p), ask: document.getElementById('ask').value };
    });
    console.log('offerta', JSON.stringify(r));
  },
  scenes: [
    { cap: '"È la nostra *ultima offerta*"', capCls: 'foot',
      say: 'Ultima offerta, ti dicono!',
      run: async R => { await R.wait(700); } },
    { cap: 'Tu chiedi *di più*', capCls: 'foot',
      say: 'E tu? Chiedi ancora di più!',
      run: async R => {
        await R.js(() => { let c = window.chance; window.chance = x => x === 0.55 ? true : c(x); });
        await R.tap('#modal-body [onclick^="UI.doCounter"]', { pause: 200 });
        console.log('esito', await R.js(() => JSON.stringify({ t: document.body.innerText.match(/Era un bluff[^\n]*/), sal: P(PID).salary, team: P(PID).team, y: P(PID).years })));
      } },
    { cap: '*Era un bluff!* +600 mila l\'anno', capCls: 'low',
      say: 'Era un bluff! Seicentomila in più all\'anno!',
      run: async R => { await R.wait(900); } },
    { cap: 'Tu avresti *rischiato?*', capCls: 'low',
      say: '[excited] Tu avresti rischiato?' },
    { say: '[excited] Hoop Agent! Gratis, sul telefono!',
      run: async R => { await R.end('Scopri talenti. Tratta. Crea campioni.', 'hoopagent.it'); } },
  ],
};
