/* Hoop Agent: il weekend dell'All-Star (richiesta dell'utente del 25/12/2026).
   A metà stagione si decidono convocati (12 americani e 12 dal resto del mondo) e invitati alle tre gare. Se un tuo cliente è invitato
   arriva un imprevisto e scegli tu se e come partecipa; a fine settimana si vede il weekend: gara di skill,
   tiro da tre, schiacciate e la partita America contro Mondo. I risultati si decidono tutti in allStar(), le schermate
   (AsUI, unito a UI in fondo a game.js) li raccontano soltanto. Tutto sta in S.asg; il riassunto resta in S.awards. */
'use strict';

const AS_WEEK = 12; // la settimana di stagione regolare che finisce con l'All-Star Weekend
const AS_ORDER = ['sk', 't3', 'dk'];
/* n: quanti partecipano · fin: quanti vanno in finale · low: vince il numero più basso
   win: cosa prende chi vince · lose: cosa succede a chi non vince, per ognuno dei due modi di partecipare */
const AS_C = {
  sk: { t: 'Gara di skill', s: 'Skill', ic: 'target', aw: 'ass', n: 6, fin: 2, low: true, ev: 'gara_skill',
    win: { hype: 12, rep: 0.8, mor: 4, cash: 15 }, lose: [{ hype: 3 }, { hype: -1 }] },
  t3: { t: 'Gara del tiro da tre', s: 'Da tre', ic: 'ball', aw: 'as3', n: 8, fin: 3, ev: 'tiro_da_tre',
    win: { hype: 15, rep: 1, mor: 4, cash: 20 }, lose: [{ hype: 3 }, { hype: -1 }] },
  dk: { t: 'Gara delle schiacciate', s: 'Schiacciate', ic: 'flame', aw: 'asd', n: 4, fin: 2, ev: 'gara_schiacciate',
    win: { hype: 20, rep: 1.5, mor: 4, cash: 25 }, lose: [{ hype: 5 }, { hype: 1 }] },
};
const AS_HURT = { p: 0.005, inj: 2 }; // saltando sopra l'auto non si fa male quasi mai nessuno, come nella realtà (scelta dell'utente del 25/12/2026)
const AS_MVP = { hype: 15, rep: 1.5, mor: 4, cash: 30 };
const AS_SAFE = ['Bimane all\'indietro', 'Giro completo a una mano', 'Mulino a vento', 'Autopassaggio contro il tabellone', 'Palla sotto le gambe', 'Gomito dentro il ferro', 'Schiacciata a due mani dal fondo'];
const AS_WILD = ['Salto sopra la mascotte', 'Bendato, e la benda è vera', 'Stacco dalla linea del tiro libero', 'Salto sopra due compagni in piedi', 'Giro completo con palla sotto le gambe', 'Salto sopra un frigorifero'];
const AS_CAR = 'Salto sopra un\'auto';
const AS_MISS = ['Il pallone finisce in terza fila.', 'Il ferro dice di no.', 'Ci riprova tre volte, poi si accontenta di un appoggio.'];
// la partita: una frase a quarto, sempre vera qualunque sia il punteggio
const AS_LINES = [
  '{A} tira da metà campo. Nessuno lo marca, per educazione.', '{A} e {B} si passano la palla dietro la schiena sei volte. Poi si ricordano del canestro.',
  '{A} alza un pallone al tabellone per {B}. La difesa applaude.', 'Primo fallo della serata: è di {A}, che chiede scusa a tutti.',
  '{A} palleggia tra le gambe di un avversario e gli fa l\'occhiolino.', '{A} schiaccia da solo in contropiede. Gli altri nove stavano salutando il pubblico.',
  '{A} sfida {B} a chi tira da più lontano. L\'allenatore finge di guardare altrove.', 'Qualcuno prova a difendere. {A} lo guarda malissimo.',
];
const AS_END = 'Ultimi minuti: adesso difendono tutti, e {A} si è perfino tolto la felpa.';

const asSum = l => l.reduce((a, b) => a + b, 0);
const asPool = () => Object.values(S.players).filter(p => p.team != null && !p.retired && !isEuT(teamOf(p)));
// America contro Mondo (scelta dell'utente del 25/12/2026): i dodici migliori di ogni parte
const AS_SIDE = { U: 'America', M: 'Mondo' };
const asSide = p => isWorld(p) ? 'M' : 'U';
const asTop = c => asPool().filter(p => asSide(p) === c).sort((a, b) => playerScore(b) - playerScore(a));
// in odore di convocazione: non ha senso che chieda di andare in vacanza
const asLikely = p => { const t = teamOf(p); return !!t && !isEuT(t) && asTop(asSide(p)).slice(0, 12).some(x => x.id === p.id); };

// Quanto è portato per una gara, da 0 a 1: talento suo (fisso, dall'id), ruolo, età e valutazione
function asGift(p, k) {
  const has = x => (p.traits || []).includes(x), h = hashRnd(p.id * 7331 + { sk: 11, t3: 47, dk: 83 }[k])();
  const pos = { sk: { PG: .22, SG: .14, SF: .08, PF: 0, C: -.05 }, t3: { PG: .14, SG: .18, SF: .1, PF: 0, C: -.15 }, dk: { PG: .05, SG: .12, SF: .15, PF: .08, C: -.02 } }[k][p.pos] || 0;
  const v = k === 'dk' ? .5 * h + pos + clamp((29 - p.age) * .025, -.2, .2) + (p.ovr - 70) * .006 + (has('vanitoso') ? .06 : 0) + (has('burlone') ? .04 : 0)
    : k === 't3' ? .5 * h + pos + (p.ovr - 70) * .012 + (has('professionista') ? .06 : 0)
    : .4 * h + pos + (p.ovr - 70) * .01 + Math.min(10, avg(p, 'ast')) * .015;
  return clamp(v, 0, 1);
}

/* ---------- Le gare ---------- */
// Una prova. st: 0 va sul sicuro, 1 rischia
function asTry(k, q, st) {
  if (k === 't3') { // 5 carrelli da 5 più 2 palloni da lontano (i numeri 11 e 18): massimo 40 punti
    const p = .4 + .22 * q; let s = '', v = 0;
    for (let i = 0; i < 27; i++) {
      const w = asBall(i), ok = Math.random() < p + (st ? (w > 1 ? .075 : -.05) : 0);
      s += ok ? 1 : 0; if (ok) v += w;
    }
    return { v, s };
  }
  if (k === 'sk') { // secondi: di corsa si guadagna tempo, ma un errore costa caro
    const err = Math.random() < (st ? .3 : .06);
    return { v: r1(Math.max(21, 37 - 7 * q + gauss() * 1.7 - (st ? 1.4 : 0) + (err ? 4.5 : 0))), err };
  }
  const miss = Math.random() < (st ? .17 : .05);
  return { v: miss ? randi(40, 42) : clamp(Math.round(43.2 + 4.2 * q + (st ? 1.2 : 0) + gauss() * 1.5), 41, 50), miss };
}
// quanto vale il pallone i nella gara da tre: l'ultimo di ogni carrello vale 2, il quarto carrello è tutto da 2, quelli da lontano 3
const asBall = i => { if (i === 10 || i === 16) return 3; const j = i - (i > 10 ? 1 : 0) - (i > 16 ? 1 : 0); return j % 5 === 4 || Math.floor(j / 5) === 3 ? 2 : 1; };
// un turno: nessun pari merito, si rifà la prova come in uno spareggio
function asRound(k, L) {
  const seen = new Set();
  return L.map(e => {
    let r;
    for (let i = 0; i < 40; i++) {
      r = asTry(k, e.q, e.st);
      if (k === 'dk') { const b = asTry(k, e.q, e.st); r = { v: r.v + b.v, d: [r, b] }; }
      if (!seen.has(r.v)) break;
    }
    seen.add(r.v); return { id: e.id, ...r };
  });
}
function asRun(k, L) {
  const C = AS_C[k], sort = l => [...l].sort((a, b) => C.low ? a.v - b.v : b.v - a.v);
  const r1_ = asRound(k, L), top = sort(r1_).slice(0, C.fin).reverse();
  const r2 = asRound(k, top.map(x => L.find(e => e.id === x.id)));
  return { r1: r1_, r2, win: sort(r2)[0].id };
}
// Probabilità vera di vincere: la gara provata duemila volte con gli stessi avversari
function asOdds(k, L, id, st) {
  const l = L.map(e => e.id === id ? { ...e, st } : e); let w = 0;
  for (let i = 0; i < 2000; i++) if (asRun(k, l).win === id) w++;
  return w / 2000;
}
const asEntry = (p, k) => ({ id: p.id, n: p.name, tid: p.team, q: asGift(p, k), st: chance(.4) ? 1 : 0 });
// chi potrebbe essere invitato, dal più adatto. Un bravo procuratore fa girare il nome dei suoi
function asCands(k, out) {
  const min = { sk: 70, t3: 70, dk: 66 }[k];
  return asPool().filter(p => p.ovr >= min && !p.injury && (p.gp || 0) > 5 && !out.has(p.id) && p.asVac !== S.season)
    .map(p => [p, asGift(p, k) + (p.hype || 0) * .003 + Math.random() * .15 + (isClient(p) ? .1 + S.rep * .001 : 0)])
    .sort((a, b) => b[1] - a[1]).map(x => x[0]);
}

/* ---------- Prima del weekend: convocati e inviti ---------- */
// quiet: senza inviti (partite salvate a metà settimana, o recupero)
function asCall(quiet) {
  const host = LT().sort((a, b) => a.id - b.id), A = S.asg = { season: S.season, host: host[(S.season * 7) % host.length].id };
  for (const c of ['U', 'M']) A[c] = asTop(c).slice(0, 12).map(p => p.id);
  const used = new Set();
  for (const k of AS_ORDER) {
    const L = []; let mine = false;
    for (const p of asCands(k, used)) {
      if (L.length >= AS_C[k].n) break;
      if (isClient(p)) { if (mine) continue; mine = true; } // un tuo cliente per gara
      L.push(asEntry(p, k)); used.add(p.id);
    }
    A[k] = { L };
  }
  if (quiet) return;
  const stars = [...A.U, ...A.M].map(P).filter(isClient);
  if (stars.length) addNews(`⭐ Convocati per l'All-Star Game: ${stars.map(p => '<b>' + esc(p.name) + '</b>').join(', ')}. Si gioca a fine settimana.`, 'gold');
  for (const k of AS_ORDER) {
    const x = A[k].L.find(e => isClient(P(e.id))), e = EVENTS.find(v => v.id === AS_C[k].ev);
    if (!x || !e) continue;
    x.st = 0; createEvent(e, P(x.id));
    const d = S.inbox[S.inbox.length - 1].data;
    d.asp = [0, 1].map(st => asOdds(k, A[k].L, x.id, st));
  }
}
// La scelta fatta nell'imprevisto. st: 0 sicuro, 1 rischia, -1 non va
function asJoin(k, st, inst, p) {
  const A = S.asg, L = A && A.season === S.season && !A.done && A[k] && A[k].L, x = L && L.find(e => e.id === p.id);
  if (!x) return;
  if (st < 0) return asSwap(k, x);
  x.st = st; x.cash = gain({ cash: AS_C[k].win.cash }, inst);
}
// al posto di chi rinuncia o si fa male entra il primo degli esclusi
function asSwap(k, x) {
  const A = S.asg, L = A[k].L, p = asCands(k, new Set(AS_ORDER.flatMap(c => A[c].L.map(e => e.id)))).find(q => !isClient(q));
  if (p) L[L.indexOf(x)] = asEntry(p, k); else L.splice(L.indexOf(x), 1);
}
// il testo sotto la scelta: con now è la previsione, senza è quello che resta scritto dopo
function asFxText([k, st], inst, now) {
  if (st < 0) return '';
  if (!now) return 'Si gareggia a fine settimana';
  const C = AS_C[k], pr = inst && inst.data.asp ? inst.data.asp[st] : null;
  return `${pr == null ? 'se vince' : `circa ${Math.round(pr * 100)}% di vincere`}: ${fxText(C.win, inst, now)} · altrimenti: ${fxText(C.lose[st], inst, now)}`;
}

/* ---------- Il weekend ---------- */
function asGame(A) {
  const lineup = c => {
    const l = A[c].map(P).filter(p => p && !p.retired && p.team != null && !isEuT(teamOf(p))), hurt = l.filter(p => p.injury), ok = l.filter(p => !p.injury);
    // chi è infortunato resta All-Star ma non gioca: al suo posto un'altra stella della sua parte
    const subs = asTop(c).filter(p => !p.injury && !A.U.includes(p.id) && !A.M.includes(p.id)).slice(0, 12 - ok.length);
    return { ok: [...ok, ...subs], hurt, all: [...l, ...subs] };
  };
  const T = { U: lineup('U'), M: lineup('M') }, pts = {}, G = { q: [], hurt: [...T.U.hurt, ...T.M.hurt].map(p => p.id), all: [...T.U.all, ...T.M.all].map(p => p.id) };
  const str = c => asSum(T[c].ok.map(p => p.ovr)) / Math.max(1, T[c].ok.length), diff = str('U') - str('M');
  // quanto è in serata: stanotte può esplodere chiunque
  const heat = {}; for (const c of ['U', 'M']) T[c].ok.forEach((p, i) => { heat[p.id] = Math.pow(Math.max(4, p.ovr - 68), 1.1) * (i < 5 ? 1.5 : 1) * rand(.45, 1.6); pts[p.id] = 0; });
  const score = (c, n) => {
    const l = T[c].ok, w = asSum(l.map(p => heat[p.id])); let left = n;
    while (left > 0) {
      const v = left === 1 ? 1 : left === 2 || left === 4 ? 2 : chance(.45) ? 3 : 2;
      let r = Math.random() * w, p = l[l.length - 1]; for (const x of l) { r -= heat[x.id]; if (r <= 0) { p = x; break; } }
      pts[p.id] += v; left -= v;
    }
  };
  const lines = shuffle([...AS_LINES]);
  for (let i = 0; i < 4; i++) {
    const s = { u: Math.round(clamp(43 + diff * .15 + gauss() * 3.5, 30, 58)), m: Math.round(clamp(43 - diff * .15 + gauss() * 3.5, 30, 58)) };
    if (i === 3 && asSum(G.q.map(x => x.u)) + s.u === asSum(G.q.map(x => x.m)) + s.m) s[chance(.5) ? 'u' : 'm'] += 2;
    score('U', s.u); score('M', s.m);
    const c = chance(.5) ? 'U' : 'M', [a, b] = shuffle([...T[c].ok]);
    s.x = (i === 3 ? AS_END : lines[i]).replace('{A}', a ? a.name : 'Uno').replace('{B}', b ? b.name : 'un compagno');
    G.q.push(s);
  }
  G.u = asSum(G.q.map(x => x.u)); G.m = asSum(G.q.map(x => x.m)); G.win = G.u > G.m ? 'U' : 'M';
  for (const c of ['U', 'M']) G[c] = T[c].ok.map(p => ({ id: p.id, n: p.name, tid: p.team, p: pts[p.id] })).sort((a, b) => b.p - a.p);
  G.mvp = G[G.win][0].id;
  return G;
}
// Le gare nelle statistiche del giocatore: quante ne ha fatte e la prova migliore (career.asr)
function asStat(k, r, first) {
  const c = P(r.id).career, o = ((c.asr = c.asr || {})[k] = c.asr[k] || { n: 0, b: null });
  const v = k === 'dk' ? Math.max(...r.d.map(d => d.v)) : r.v;
  if (first) o.n++;
  if (o.b == null || (k === 'sk' ? v < o.b : v > o.b)) o.b = v;
}
const AS_BEST = { sk: b => `miglior tempo ${asVal('sk', b)}`, t3: b => `record ${b} punti su 40`, dk: b => `miglior voto ${b} su 50` };
// le righe nella scheda, in Statistiche
function asCareer(c) {
  const a = c.asr || {}, w = c.aw || {}, L = AS_ORDER.filter(k => a[k]).reverse(); if (!L.length) return '';
  return L.map(k => `<dt>${AS_C[k].t}</dt><dd>${a[k].n} volt${a[k].n > 1 ? 'e' : 'a'}${w[AS_C[k].aw] ? `, ${w[AS_C[k].aw]} vint${w[AS_C[k].aw] > 1 ? 'e' : 'a'}` : ''} · ${AS_BEST[k](a[k].b)}</dd>`).join('');
}
// Fine della settimana dell'All-Star: si gioca tutto e si danno i premi
function allStar() {
  if (!S.asg || S.asg.season !== S.season) asCall(true);
  const A = S.asg; if (A.done) return;
  A.mine = [];
  const prize = (p, k, w, cash) => { // premio a un vincitore
    p.hype = clamp(p.hype + w.hype, 0, 100);
    const c = p.career; c.aw = c.aw || {}; const key = k === 'gm' ? 'asm' : AS_C[k].aw; c.aw[key] = (c.aw[key] || 0) + 1;
    if (!isClient(p)) return;
    const me = (cash ?? Math.round(w.cash * fameMult(p))) * 1000;
    p.morale = clamp(p.morale + w.mor, 0, 100); changeRep(w.rep); earn(me);
    A.mine.push({ pid: p.id, k, me });
    addNews(`🏆 <b>${esc(p.name)}</b> ${k === 'gm' ? 'è l\'MVP dell\'All-Star Game' : `vince la ${AS_C[k].t.toLowerCase()}`}! A te arrivano ${fmt$(me)}.`, 'gold');
  };
  for (const k of AS_ORDER) {
    for (const x of [...A[k].L]) { const p = P(x.id); if (!p || p.retired || p.injury || p.team == null || isEuT(teamOf(p))) { if (p && isClient(p)) addNews(`🚑 ${esc(p.name)} si è fatto male: niente ${AS_C[k].t.toLowerCase()}.`, 'warn'); asSwap(k, x); } }
    if (A[k].L.length < AS_C[k].fin) { A[k] = null; continue; }
    const R = asRun(k, A[k].L), L = A[k].L;
    if (k === 'dk') for (const r of [...R.r1, ...R.r2]) { // il nome di ogni schiacciata, mai due uguali per lo stesso giocatore
      const e = L.find(x => x.id === r.id); e.used = e.used || [];
      for (const d of r.d) {
        const first = e.st && isClient(P(e.id)) && !e.used.length;
        d.n = first ? AS_CAR : pick((e.st ? AS_WILD : AS_SAFE).filter(n => !e.used.includes(n))); e.used.push(d.n);
        if (d.miss) d.m = pick(AS_MISS);
      }
    }
    Object.assign(A[k], R);
    for (const r of [...R.r1, ...R.r2]) asStat(k, r, R.r1.includes(r));
    for (const e of L) {
      const p = P(e.id); e.tid = p.team;
      if (e.id === R.win) prize(p, k, AS_C[k].win, e.cash);
      else if (isClient(p)) { const f = AS_C[k].lose[e.st]; p.hype = clamp(p.hype + (f.hype || 0), 0, 100); if (f.mor) p.morale = clamp(p.morale + f.mor, 0, 100); }
      if (k === 'dk' && e.st && isClient(p) && chance(AS_HURT.p)) {
        applyFx({ inj: AS_HURT.inj }, { data: {} }, p);
        if (p.injury) { A.dk.hurt = [p.id, p.injury]; addNews(`🚑 <b>${esc(p.name)}</b> si è fatto male nella gara delle schiacciate: fermo ${p.injury} settiman${p.injury > 1 ? 'e' : 'a'}.`, 'bad'); }
      }
      delete e.used; delete e.q; delete e.cash;
    }
  }
  const G = A.gm = asGame(A), all = G.all.map(P), mine = all.filter(isClient); delete G.all;
  A.stars = all.map(p => p.id);
  for (const p of all) { p.career.allstar++; p.hype = clamp(p.hype + 12, 0, 100); }
  mine.forEach(() => changeRep(1.2));
  chalUpdate('allstar', mine.length, 'set');
  addNews(`⭐ All-Star Game: ${mine.length ? 'tra i convocati i tuoi ' + mine.map(p => '<b>' + esc(p.name) + '</b>').join(', ') : 'nessun tuo cliente convocato'}. ${G.win === 'U' ? 'L\'America batte il Mondo' : 'Il Mondo batte l\'America'} ${Math.max(G.u, G.m)}-${Math.min(G.u, G.m)}.`, mine.length ? 'gold' : '');
  prize(P(G.mvp), 'gm', AS_MVP);
  if (mine.length) checkGoal('allstar', true);
  ag().allstars = { season: S.season, n: mine.length };
  checkGoal('allstar5', mine.length >= 5);
  A.done = true;
  // il riassunto resta tra i premi dell'anno
  const W = id => { const p = P(id); return { id, n: p.name, tid: p.team, me: isClient(p) }; }, H = awRec().as = { u: G.u, m: G.m, mvp: W(G.mvp) };
  for (const k of AS_ORDER) if (A[k]) H[k] = W(A[k].win);
}
// si vede con la lega americana aperta, o se c'è di mezzo un tuo cliente
const asMineIn = (A, k) => k === 'gm' ? A.stars.filter(id => S.clients.includes(id)) : A[k] ? A[k].L.map(e => e.id).filter(id => S.clients.includes(id)) : [];
const asOn = () => { const A = S.asg; return !!(A && A.done && A.season === S.season && (lgOpen() || [...AS_ORDER, 'gm'].some(k => asMineIn(A, k).length))); };

/* ================================================================== */
/* Schermate                                                           */
/* ================================================================== */
const asVal = (k, v) => k === 'sk' ? String(v.toFixed ? v.toFixed(1) : v).replace('.', ',') + '"' : String(v);
const AsUI = {
  as: null,
  asBox(html) {
    let box = document.getElementById('weekres');
    if (!box) { box = document.createElement('div'); box.id = 'weekres'; document.body.appendChild(box); }
    box.innerHTML = deEmo(`<div class="wr-panel dn-panel aw-panel as-panel" role="dialog" aria-label="All-Star Weekend">${html}</div>`);
    box.hidden = false;
  },
  showAllStar(after, recap) {
    if (!asOn()) { after && after(); return; }
    hideToast(); clearTimeout(this.as && this.as.t);
    this.as = { after, step: -1 };
    recap ? this.asRecap() : this.asIntro();
  },
  asClose() {
    const a = this.as; if (!a) return;
    clearTimeout(a.t); this.as = null;
    const box = document.getElementById('weekres'); box.hidden = true; box.innerHTML = '';
    a.after && a.after();
  },
  asSteps() { return [...AS_ORDER.filter(k => S.asg[k]), 'gm']; },
  asChips(on) {
    return `<div class="as-steps">${this.asSteps().map((k, i) => `<span class="${k === on ? 'on' : i < this.as.step ? 'ok' : ''}">${k === 'gm' ? 'Partita' : AS_C[k].s}</span>`).join('')}</div>`;
  },
  asIntro() {
    const A = S.asg, by = new Map();
    for (const k of this.asSteps()) for (const id of asMineIn(A, k)) by.set(id, [...(by.get(id) || []), k === 'gm' ? (A.gm.hurt.includes(id) ? 'All-Star, ma infortunato' : 'All-Star Game') : AS_C[k].t]);
    this.asBox(`<div class="wr-title">All-Star Weekend</div>
      <p class="cup-sub">Quest'anno ospitano i ${esc(teamName(S.teams[A.host]))}</p>
      ${by.size ? `<div class="dn-list">${[...by].map(([id, l]) => `<div class="as-row mine tap" role="button" onclick="UI.player(${id})">${avatarSVG(P(id), 44)}<span class="as-n"><b>${esc(P(id).name)}</b><small>${l.join(' · ')}</small></span></div>`).join('')}</div>`
        : '<div class="dn-sum">Nessun tuo cliente invitato quest\'anno. Lo guardi dal divano, come tutti.</div>'}
      <div class="wr-foot as-foot"><button class="btn primary wr-go" id="as-watch" onclick="UI.asNext()">Guarda il weekend</button>
      <button class="btn" id="as-res" onclick="UI.asRecap()">Solo i risultati</button></div>`);
  },
  asNext() {
    const a = this.as; if (!a) return; clearTimeout(a.t); a.step++;
    const k = this.asSteps()[a.step]; if (!k) return this.asRecap();
    a.k = k; a.i = -1;
    if (k === 'gm') return this.asGameStep(0);
    const C = S.asg[k]; a.seq = [...C.r1.map(r => ({ r, f: 0 })), ...C.r2.map(r => ({ r, f: 1 }))];
    this.asTurn();
  },
  // il prossimo a gareggiare; quando sono finiti, la classifica
  asTurn() {
    const a = this.as; if (!a) return; clearTimeout(a.t); a.i++;
    if (a.i >= a.seq.length) return this.asContestEnd();
    const { r, f } = a.seq[a.i], C = AS_C[a.k], e = S.asg[a.k].L.find(x => x.id === r.id), p = P(r.id);
    this.asBox(`${this.asChips(a.k)}<div class="wr-title">${C.t}</div>
      <div class="as-stage as-${a.k}">${this.asHoop(a.k)}
        <span class="as-fin">${f ? 'Finale' : `${a.i + 1} di ${S.asg[a.k].r1.length}`}</span>
        <div class="as-hero">${avatarSVG(p, 92)}</div>
        <div class="as-name ${isClient(p) ? 'mine' : ''}"><b>${esc(e.n)}</b><small>${esc(S.teams[e.tid].name)}</small></div></div>
      ${this.asShow(a.k, r)}
      ${this.asBoard(a.k, a.i)}
      <div class="wr-foot as-foot"><button class="btn primary wr-go" id="as-go" onclick="UI.asTurn()">Avanti ▶</button>
      <button class="btn" id="as-end" onclick="UI.asContestEnd()">Vai alla classifica</button></div>`);
    a.t = setTimeout(() => { if (this.as === a && document.querySelector('.as-stage')) this.asTurn(); }, a.k === 'dk' ? 5600 : 4300);
  },
  asHoop(k) {
    if (k === 'sk') return `<svg class="as-svg" viewBox="0 0 320 130" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${[60, 118, 206, 264].map(x => `<path d="M${x - 9} 118 L${x} 92 L${x + 9} 118Z" fill="#ff5a36" stroke="#1d1530" stroke-width="2"/><path d="M${x - 5} 107H${x + 5}" stroke="#fff6df" stroke-width="3"/>`).join('')}</svg>`;
    return `<svg class="as-svg" viewBox="0 0 320 130" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><rect x="288" y="14" width="9" height="56" rx="2" fill="#fff6df" stroke="#1d1530" stroke-width="2"/><path d="M297 48h12v82" fill="none" stroke="#1d1530" stroke-width="5"/>
      <path d="M256 56l6 26h16l8-26" fill="none" stroke="#fff6df" stroke-width="2"/><path d="M254 56H288" stroke="#ff5a36" stroke-width="5" stroke-linecap="round"/>${k === 't3' ? '<circle class="as-ball" r="8" fill="#ff8a3d" stroke="#1d1530" stroke-width="2"/>' : ''}</svg>`;
  },
  // la prova: palloni, tempo o voti dei giudici
  asShow(k, r) {
    if (k === 't3') {
      let n = 0; const ball = () => { const i = n++, w = asBall(i); return `<i class="${r.s[i] === '1' ? 'in' : ''} w${w}" style="animation-delay:${i * 110}ms"></i>`; };
      const rack = m => `<span class="as-rack">${Array.from({ length: m }, ball).join('')}</span>`;
      return `<div class="as-try"><div class="as-racks">${[5, 5, 1, 5, 1, 5, 5].map(rack).join('')}</div><div class="as-score" style="animation-delay:3s"><b>${r.v}</b><small>punti su 40</small></div></div>`;
    }
    if (k === 'sk') return `<div class="as-try"><div class="as-tasks">${['Slalom', 'Passaggio', 'Tiro da tre', 'Schiacciata'].map((t, i) => `<span class="${r.err && i === 1 + Math.round(r.v * 10) % 2 ? 'err' : ''}" style="animation-delay:${600 + i * 600}ms">${t}</span>`).join('')}</div>
      <div class="as-score" style="animation-delay:3s"><b>${asVal(k, r.v)}</b><small>${r.err ? 'con un errore' : 'percorso pulito'}</small></div></div>`;
    return `<div class="as-try as-dunks">${r.d.map((d, i) => { // cinque giudici, voti che sommano al totale
      const b = Math.floor(d.v / 5), x = d.v % 5, c = Array.from({ length: 5 }, (_, j) => b + (((j * 2 + r.id) % 5) < x ? 1 : 0));
      return `<div class="as-dunk"><span>${d.n}${d.m ? `<small>${d.m}</small>` : ''}</span><div class="as-cards">${c.map((v, j) => `<i style="animation-delay:${900 + i * 2000 + j * 120}ms">${v}</i>`).join('')}<b style="animation-delay:${1600 + i * 2000}ms">${d.v}</b></div></div>`; }).join('')}</div>`;
  },
  // la classifica fin qui: prima di chi sta gareggiando adesso
  asBoard(k, upto) {
    const A = S.asg[k], C = AS_C[k], done = upto == null, n = A.r1.length;
    const sort = l => [...l].sort((x, y) => C.low ? x.v - y.v : y.v - x.v);
    const r1 = done ? A.r1 : A.r1.slice(0, upto), r2 = done ? A.r2 : A.r2.slice(0, Math.max(0, upto - n)), fin = done || upto >= n;
    const inF = fin ? sort(A.r1).slice(0, C.fin).map(x => x.id) : [];
    const L = [...sort(r2), ...sort(r1.filter(x => !r2.some(y => y.id === x.id)))].sort((x, y) => inF.includes(y.id) - inF.includes(x.id));
    if (!L.length) return '';
    return `<div class="dn-list as-board">${L.map((x, i) => { const e = A.L.find(q => q.id === x.id), a = A.r1.find(q => q.id === x.id), b = r2.find(q => q.id === x.id);
      return `<div class="as-row ${S.clients.includes(x.id) ? 'mine' : ''} ${done && x.id === A.win ? 'win' : ''}"><span class="as-p">${i + 1}</span><span class="as-n"><b>${esc(e.n)}</b><small>${esc(S.teams[e.tid].abbr)}${inF.includes(x.id) ? ' · in finale' : ''}</small></span>
        <span class="as-v">${asVal(k, a.v)}</span>${fin ? `<span class="as-v f">${b ? asVal(k, b.v) : ''}</span>` : ''}</div>`; }).join('')}</div>`;
  },
  asMoney(k, id) { const m = S.asg.mine.find(x => x.k === k && x.pid === id); return m ? ` <small>A te arrivano <b>${fmt$(m.me)}</b>.</small>` : ''; },
  asContestEnd() {
    const a = this.as; if (!a) return; clearTimeout(a.t);
    const k = a.k, A = S.asg[k], w = A.L.find(e => e.id === A.win), me = asMineIn(S.asg, k).filter(id => id !== A.win);
    this.asBox(`${this.asChips(k)}<div class="wr-title">${AS_C[k].t}</div>
      <div class="cup-champ as-champ">${avatarSVG(P(w.id), 62)}<div><small>Vince</small><b class="tap" role="button" onclick="UI.player(${w.id})">${esc(w.n)}</b>${this.asMoney(k, w.id)}</div>${ic('trophy')}</div>
      ${me.map(id => `<div class="dn-sum">${ic('star')}<div><b>${esc(P(id).name)}</b> ${A.r2.some(x => x.id === id) ? 'arriva in finale ma non basta.' : 'si ferma al primo turno.'}</div></div>`).join('')}
      ${A.hurt ? `<div class="dn-sum bad">${ic('bandage')}<div><b>${esc(P(A.hurt[0]).name)}</b> è atterrato male: fermo ${A.hurt[1]} settiman${A.hurt[1] > 1 ? 'e' : 'a'}.</div></div>` : ''}
      <div class="as-heads"><span>1º turno</span><span>Finale</span></div>${this.asBoard(k)}
      <div class="wr-foot"><button class="btn primary wr-go" id="as-go" onclick="UI.asNext()">${this.asSteps()[a.step + 1] === 'gm' ? 'Alla partita' : 'Prossima gara'} ▶</button></div>`);
  },
  asScore(G, n) {
    const s = c => asSum(G.q.slice(0, n).map(x => x[c]));
    return `<div class="as-sb"><div class="${n === 4 && G.win === 'U' ? 'w' : ''}"><small>America</small><b>${s('u')}</b></div><span>${n === 4 ? 'Finale' : n ? `${n}º quarto` : 'Si comincia'}</span><div class="${n === 4 && G.win === 'M' ? 'w' : ''}"><small>Mondo</small><b>${s('m')}</b></div></div>`;
  },
  asGameStep(n) {
    const a = this.as; if (!a) return; clearTimeout(a.t);
    const G = S.asg.gm; a.q = n;
    const five = c => S.asg[c].filter(id => G[c].some(x => x.id === id)).slice(0, 5);
    if (n < 4) {
      this.asBox(`${this.asChips('gm')}<div class="wr-title">All-Star Game</div>${this.asScore(G, n)}
        <div class="as-five">${['U', 'M'].map(c => `<div>${five(c).map(id => `<span class="${S.clients.includes(id) ? 'mine' : ''}">${avatarSVG(P(id), 40)}</span>`).join('')}</div>`).join('')}</div>
        <div class="as-feed">${n ? G.q.slice(0, n).map((q, i) => `<p><b>${i + 1}º quarto, ${q.u}-${q.m}.</b> ${esc(q.x)}</p>`).reverse().join('') : '<p>Palla a due. Qualcuno sta ancora firmando autografi.</p>'}</div>
        <div class="wr-foot as-foot"><button class="btn primary wr-go" id="as-go" onclick="UI.asGameStep(${n + 1})">Avanti ▶</button>
        <button class="btn" id="as-end" onclick="UI.asGameStep(4)">Vai al finale</button></div>`);
      a.t = setTimeout(() => { if (this.as === a && document.querySelector('.as-sb')) this.asGameStep(n + 1); }, n ? 4200 : 2200);
      return;
    }
    const m = G[G.win][0], sh = this.asSh || (this.asSh = 'U');
    const mine = ['U', 'M'].flatMap(c => G[c].filter(x => S.clients.includes(x.id)));
    this.asBox(`${this.asChips('gm')}<div class="wr-title">All-Star Game</div>${this.asScore(G, 4)}
      <div class="cup-champ as-champ">${avatarSVG(P(m.id), 62)}<div><small>MVP della partita</small><b class="tap" role="button" onclick="UI.player(${m.id})">${esc(m.n)}</b><span>${m.p} punti</span>${this.asMoney('gm', m.id)}</div>${ic('crown')}</div>
      ${mine.length ? `<div class="dn-head">I tuoi</div><div class="dn-list">${mine.map(x => this.asPt(x)).join('')}</div>` : ''}
      <div class="seg aw-seg">${['U', 'M'].map(c => `<button class="${sh === c ? 'on' : ''}" onclick="UI.asSh='${c}';UI.asKeep(()=>UI.asGameStep(4))">${AS_SIDE[c]}</button>`).join('')}</div>
      <div class="dn-list">${G[sh].map(x => this.asPt(x)).join('')}</div>
      <div class="wr-foot"><button class="btn primary wr-go" id="as-go" onclick="UI.asRecap()">Riassunto ▶</button></div>`);
  },
  asPt(x) { return `<div class="as-row tap ${S.clients.includes(x.id) ? 'mine' : ''}" role="button" onclick="UI.player(${x.id})"><span class="as-n"><b>${esc(x.n)}</b><small>${esc(S.teams[x.tid].name)}</small></span><span class="as-v">${x.p} pt</span></div>`; },
  asKeep(f) { const y = document.querySelector('.as-panel').scrollTop; f(); document.querySelector('.as-panel').scrollTop = y; },
  asRecap() {
    const a = this.as; if (!a) return; clearTimeout(a.t);
    const A = S.asg, tot = asSum(A.mine.map(m => m.me));
    this.asBox(`<div class="wr-title">All-Star Weekend</div>
      ${A.mine.map(m => `<div class="dn-sum good">${ic('trophy')}<div><b>${esc(P(m.pid) ? P(m.pid).name : '')}</b> ${m.k === 'gm' ? 'è l\'MVP dell\'All-Star Game' : `vince la ${AS_C[m.k].t.toLowerCase()}`}. <small>A te arrivano <b>${fmt$(m.me)}</b>.</small></div></div>`).join('')
        || (this.asSteps().some(k => asMineIn(A, k).length) ? '<div class="dn-sum">Nessuna vittoria per i tuoi, ma esserci fa comunque girare il loro nome.</div>' : '')}
      ${A.mine.length > 1 ? `<p class="aw-tot">In tutto a te: <b>${fmt$(tot)}</b></p>` : ''}
      ${this.asHist((S.awards || []).find(r => r.season === seasonLabel()).as)}
      <div class="wr-foot as-foot"><button class="btn primary wr-go" id="as-close" onclick="UI.asClose()">Continua ▶</button></div>`);
  },
  // i vincitori di un anno: nel riassunto e in Lega → Premi
  asHist(H) {
    const row = (l, w, icn) => w ? `<div class="as-row ${w.me ? 'mine' : ''}"><span class="as-ic">${ic(icn)}</span><span class="as-n"><small>${l}</small><b ${S.players[w.id] ? `class="tap" role="button" onclick="UI.player(${w.id})"` : ''}>${esc(w.n)}</b></span><span class="as-t">${esc(S.teams[w.tid] ? S.teams[w.tid].abbr : '')}</span></div>` : '';
    return `<div class="dn-list as-hist">${AS_ORDER.map(k => row(AS_C[k].t, H[k], AS_C[k].ic)).join('')}${row(`All-Star Game, ${H.u > H.m ? `America ${H.u}, Mondo ${H.m}` : `Mondo ${H.m}, America ${H.u}`}. MVP`, H.mvp, 'crown')}</div>`;
  },
  // il riquadro in Lega → Premi
  asYear(R) {
    if (!R.as || !(lgOpen() || [...AS_ORDER, 'mvp'].some(k => R.as[k] && R.as[k].me))) return '';
    const again = asOn() && R.season === seasonLabel();
    return `<div class="aw-page as-page"><div class="dn-head">All-Star Weekend</div>${this.asHist(R.as)}${again ? '<button class="btn" id="as-again" onclick="UI.showAllStar(null)">Riguarda il weekend</button>' : ''}</div>`;
  },
};
