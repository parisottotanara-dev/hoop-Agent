'use strict';
/* Il tavolo dello scambio (richiesta dell'utente del 26/12/2026: "gli scambi fatti così non si capiscono").
   Uguale per procuratore e presidente: chi parte e chi arriva uno di fronte all'altro, tre risposte con il perché,
   e se non basta gli altri dicono cosa vogliono in più. Sta dopo president.js e club_staff.js, prima di game.js.
   Un affare D: { r: 'ag' (procuratore) | 'pr' (presidente), a: la squadra di pid, b: l'altra, pid, ys: altri tuoi giocatori (solo presidente),
   xs: giocatori loro, bp: scelte loro, ap: scelte della squadra a }. */
const SX_PL = 3, SX_PK = 4, SX_WEEK = 3; // giocatori e scelte per parte; quante squadre il presidente può sentire in una settimana
const sxOuts = D => [D.pid, ...(D.ys || [])].map(P).filter(Boolean), sxIns = D => D.xs.map(P).filter(Boolean);
const sxPay = l => l.reduce((s, p) => s + p.salary, 0);
// ai campioni nessuno rinuncia volentieri: sopra gli 80 ogni punto pesa di più. Vale solo quando tratti da presidente
const sxVal = p => { const v = tradeVal(p); return v + Math.max(0, Math.max(v, p.ovr) - 80) * 0.7; };
// quanto vale per gli altri quello che offre il presidente: un pugno di riserve o di scelte non fa un campione
function sxGive(ps, picks) {
  const v = ps.map(sxVal).sort((a, b) => b - a);
  return (v.length ? v[0] : 64) + v.slice(1).reduce((s, w) => s + Math.max(0, w - 66) * 0.2, 0) + picks.map(pickVal).sort((a, b) => b - a).reduce((s, w, i) => s + w * [1, 0.7, 0.5, 0.3][Math.min(i, 3)], 0);
}
const sxDone = tid => { const h = pres(tid).trS; return h && h.s === S.season ? h.n : 0; }; // scambi già fatti in stagione: chi rifà la squadra ogni settimana paga di più
const sxTop = l => [...l].sort((x, y) => tradeVal(y) - tradeVal(x))[0] || null;
function sxOdds(D) {
  if (D.r === 'ag') return tradeOddsPkg(P(D.pid), sxIns(D), D.b, D.bp, D.ap);
  const outs = sxOuts(D), ins = sxIns(D), need = needBonus(D.b, sxTop(outs), sxTop(ins)), top = sxTop(ins);
  // quanto gli serve il tuo giocatore conta, ma non fa sparire la differenza di valore
  const d = sxGive(outs, D.ap) + clamp(need * 0.35, -2, 1.2) - pkgVal(ins, D.bp) - (top ? sxVal(top) - tradeVal(top) : 0);
  const pB = 1 / (1 + Math.exp(-(d - 1 - sxDone(D.a) * 0.6 + (teamRel(D.b) - 50) / 25) / 1.2)); // nella tua squadra decidi tu: conta solo il loro sì
  return { pA: 1, pB, c: pB };
}
// vuoto se lo scambio rispetta posti e tetto salariale, altrimenti il perché
function sxWhy(D) {
  const outs = sxOuts(D), ins = sxIns(D), nm = id => esc(S.teams[id].name), up = D.r === 'pr' ? 'Voi' : `I ${nm(D.a)}`;
  if (rosterOf(D.b).length + outs.length - ins.length > 15) return `I ${nm(D.b)} non hanno posto in rosa: devono dare qualcun altro.`;
  if (rosterOf(D.a).length - outs.length + ins.length > 15) return `${up} non ${D.r === 'pr' ? 'avete' : 'hanno'} posto in rosa.`;
  if (D.r === 'pr' && rosterOf(D.a).length - outs.length + ins.length < Math.min(presMin(D.a), rosterOf(D.a).length)) return 'Restereste in pochi: serve qualcuno in cambio.';
  const o = sxPay(outs), i = sxPay(ins), hi = Math.max(o, i), lo = Math.min(o, i);
  if (ins.length && hi <= lo * 1.25 + 2) return '';
  const recv = o > i ? D.b : D.a, room = Math.max(0, capFree(recv));
  if (room >= hi - lo) return '';
  const who = recv === D.a && D.r === 'pr' ? ['Voi prendereste', 'avete'] : [`I ${nm(recv)} prenderebbero`, 'hanno'];
  return `${who[0]} ${fmtM(r2(hi - lo))} di stipendi in più e ${who[1]} ${room > 0 ? `solo ${fmtM(r2(room))} liberi` : 'lo spazio finito'}.`;
}
// cosa può mettere sul tavolo una parte: [lato, chiave]
function sxAssets(D, side) {
  const own = side === 'a', pk = teamPicks(own ? D.a : D.b), used = own ? D.ap : D.bp, out = used.length < SX_PK ? pk.filter(k => !used.includes(k)).map(k => [own ? 'ap' : 'bp', k]) : [];
  if (own && D.r === 'ag') return out; // il procuratore non dispone degli altri giocatori
  const l = own ? D.ys : D.xs; if (l.length >= (own ? SX_PL - 1 : SX_PL)) return out;
  return [...out, ...sxFree(D, side).filter(p => !l.includes(p.id)).map(p => [own ? 'ys' : 'xs', p.id])];
}
const sxFree = (D, side) => rosterOf(side === 'a' ? D.a : D.b).filter(p => p.id !== D.pid && !isClient(p) && !p.injury && (D.r === 'ag' || p.tradeDone !== S.season && p.presIn !== S.season)).sort(rotCmp);
const sxAdd = (D, l) => { const n = { ...D, ys: [...D.ys], xs: [...D.xs], bp: [...D.bp], ap: [...D.ap] }; for (const [k, v] of l) n[k].push(v); return n; };
const sxCost = ([k, v]) => k === 'ap' || k === 'bp' ? pickVal(v) : Math.max(0.2, (tradeVal(P(v)) - 60) * 0.35);
const sxName = ([k, v]) => { if (k === 'ys' || k === 'xs') return esc(P(v).name); const p = pickParse(v); return `la scelta del ${p.round}º giro ${p.season + 1}${p.orig !== UI.trd?.a && p.orig !== UI.trd?.b ? ` dei ${esc(S.teams[p.orig].name)}` : ''}`; };
// il ritocco che aiuta di più prima di proporre: { add, c } oppure niente
function sxHint(D) {
  const why = sxWhy(D), o = sxOdds(D); if (!why && o.c >= 0.6) return null;
  const sides = why || D.r === 'ag' ? ['a', 'b'] : ['a'];
  const l = sides.flatMap(s => sxAssets(D, s)).map(a => { const n = sxAdd(D, [a]); return sxWhy(n) ? null : { add: a, c: sxOdds(n).c, k: sxCost(a) }; }).filter(Boolean);
  if (why) return l.sort((x, y) => y.c - x.c)[0] || null;
  const up = l.filter(x => x.c >= o.c + 0.08), good = up.filter(x => x.c >= 0.6);
  return (good.length ? good.sort((x, y) => x.k - y.k) : up.sort((x, y) => y.c - x.c))[0] || null;
}
// chi ha detto no dice cosa vuole in più. Se glielo dai, il suo sì è sicuro: un sì è un sì
function sxCounter(D, who) {
  const giver = who === D.a ? 'b' : 'a', yes = n => { const o = sxOdds(n); return who === D.a ? o.pA : o.pB; }, other = n => { const o = sxOdds(n); return who === D.a ? o.pB : o.pA; };
  const A = sxAssets(D, giver).sort((x, y) => sxCost(x) - sxCost(y)), opt = [];
  const want = 0.6, test = l => { const n = sxAdd(D, l); if (n.ys.length > SX_PL - 1 || n.xs.length > SX_PL || n.ap.length > SX_PK || n.bp.length > SX_PK) return; if (yes(n) >= want && !sxWhy(n)) opt.push({ add: l, c: other(n), k: l.reduce((s, x) => s + sxCost(x), 0) }); };
  for (const x of A) test([x]);
  if (!opt.length) for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) if (A[i][0].length === 2) test([A[i], A[j]]);
  return opt.sort((x, y) => y.c - x.c > 0.05 ? 1 : x.c - y.c > 0.05 ? -1 : x.k - y.k)[0] || null;
}

/* ---------- Il presidente che scambia ---------- */
const sxNew = (r, pid, b, xs = []) => ({ r, pid, a: P(pid).team, b, ys: [], xs, bp: [], ap: [] });
const sxSeen = tid => { const h = pres(tid).tr; return h && h.t === S.turn ? h.b : []; }; // squadre già sentite questa settimana
function presTradeWhy(tid, p) {
  if (!tradeOpen()) return S.phase === 'reg' ? `Il mercato degli scambi ha chiuso dopo la settimana ${TRADE_DEADLINE}. Riapre in estate.` : 'Adesso le squadre non fanno scambi: riprova d\'estate o a stagione in corso.';
  if (p && p.injury) return 'È infortunato: finché non rientra non lo prende nessuno.';
  if (p && (p.tradeDone === S.season || p.presIn === S.season)) return 'È arrivato in questa stagione: dagli il tempo di disfare le valigie.';
  if (sxSeen(tid).length >= SX_WEEK) return 'Questa settimana avete già sentito tre squadre. Alla prossima.';
  return '';
}
// di quanto cambia la forza della squadra dopo lo scambio
function sxGain(D) {
  const outs = sxOuts(D), ins = sxIns(D), was = teamStrength(D.a);
  for (const p of outs) p.team = D.b; for (const p of ins) p.team = D.a;
  const now = teamStrength(D.a), dc = depthChart(D.a), role = Object.fromEntries(ins.map(p => [p.id, roleLabel(dc.get(p.id), p)]));
  for (const p of outs) p.team = D.a; for (const p of ins) p.team = D.b;
  return { d: now - was, role };
}
function presTrade(D, sure = false) {
  const tid = D.a, r = pres(tid), B = S.teams[D.b], outs = sxOuts(D), ins = sxIns(D), t = S.teams[tid];
  const bad = !presOn(tid) || isEuT(t) || isEuT(B) || presOn(D.b) || outs.some(p => p.team !== tid || isClient(p)) || ins.some(p => p.team !== D.b || isClient(p)) || D.ap.some(k => pickOwner(...Object.values(pickParse(k))) !== tid) || D.bp.some(k => pickOwner(...Object.values(pickParse(k))) !== D.b);
  if (bad) return { msg: 'Qualcosa è cambiato: questo scambio non si può più fare.', type: 'warn' };
  const why = sure && tradeOpen() ? '' : outs.map(p => presTradeWhy(tid, p)).find(Boolean) || (sxSeen(tid).includes(D.b) ? `I ${B.name} vi hanno già risposto questa settimana.` : '');
  const no = why || sxWhy(D); if (no) return { msg: no, type: 'warn' };
  if (!sure) {
    r.tr = { t: S.turn, b: [...sxSeen(tid), D.b] };
    if (!chance(sxOdds(D).c)) { changeTeamRel(D.b, -2); return { msg: `I ${B.name} hanno detto di no.`, type: 'bad', no: D.b }; }
  }
  const fans = Math.round(clamp((Math.max(...ins.map(p => p.ovr), 60) - Math.max(...outs.map(p => p.ovr))) * 1.2, -9, 5));
  for (const p of outs) { p.team = D.b; p.tradeDone = S.season; } for (const p of ins) { p.team = tid; p.tradeDone = p.presIn = S.season; }
  r.trS = { s: S.season, n: sxDone(tid) + 1 };
  S.picks = S.picks || {}; for (const k of D.bp) S.picks[k] = tid; for (const k of D.ap) S.picks[k] = D.b;
  fixNums();
  const ids = [...outs, ...ins].map(p => p.id); r.props = r.props.filter(q => !ids.includes(q.pid) && !ids.includes(q.xid));
  const side = (l, ks) => [...l.map(p => `<b>${esc(p.name)}</b> (${p.ovr})`), ...ks.map(k => pickLabel(k).split(' ·')[0])].join(', ');
  addNews(`🔁 Scambio: i tuoi ${esc(teamName(t))} prendono ${side(ins, D.bp)} e danno ${side(outs, D.ap)} ai ${esc(teamName(B))}.`, 'good');
  changeTeamRel(D.b, 1);
  if (fans) fanAct(tid, ins.length ? `Scambio: arriva ${sxTop(ins).name}, parte ${sxTop(outs).name}` : `Se n'è andato ${sxTop(outs).name}`, fans);
  return { msg: `Affare fatto con i ${B.name}${ins.length ? `: arriva ${ins.map(p => p.name).join(' e ')}` : ''}.`, type: 'good', done: true };
}
// lo scambio migliore con una squadra, e i tre migliori in tutta la lega
function sxBest(r, pid, b) {
  const p = P(pid);
  if (r === 'ag') { const c = tradeCands(p, b)[0]; if (!c) return null; return { D: sxNew('ag', pid, b, c.x ? [c.x.id] : []), c: c.c, v: c.c + teamFit(p, b, p.salary)[0] * 0.2 }; }
  const l = rosterOf(b).filter(x => !isClient(x) && !x.injury && x.tradeDone !== S.season && Math.abs(x.ovr - p.ovr) <= 7).map(x => { const D = sxNew('pr', pid, b, [x.id]); return sxWhy(D) ? null : { D, x, c: sxOdds(D).c }; }).filter(Boolean);
  const ok = l.filter(q => q.c >= 0.15); if (!ok.length) return l.sort((q, w) => w.c - q.c)[0] || null;
  // un'idea è buona se serve: più forza subito, o un giocatore che vale di più nel tempo
  for (const q of ok) { q.use = sxGain(q.D).d * 1.2 + (tradeVal(q.x) - tradeVal(p)) * 0.12; q.v = q.use + dirFit(q.x, p.team, p)[0] * 0.3 + q.c * 0.5; }
  return ok.sort((q, w) => w.v - q.v)[0];
}
const sxTeams = (r, pid) => LT().filter(t => t.id !== P(pid).team && (r === 'ag' || !presOn(t.id) && !sxSeen(P(pid).team).includes(t.id)));
const sxIdeas = (r, pid) => sxTeams(r, pid).map(t => sxBest(r, pid, t.id)).filter(q => q && q.v != null && q.c >= 0.05 && (q.use == null || q.use > 0.08)).sort((x, y) => y.v - x.v).slice(0, 3).map(q => q.D);

/* ---------- Le schermate ---------- */
const TradeUI = {
  trd: null,
  // senza squadra: i tre scambi già pronti. Con la squadra: il migliore con quella, da ritoccare
  tradeModal(pid, tid = null, r = 'ag') {
    const L = tid == null ? sxIdeas(r, pid) : null, one = tid == null ? null : sxBest(r, pid, tid);
    this.trd = L ? (L[0] ? { ...L[0], L, i: 0 } : { ...sxNew(r, pid, null), none: true }) : one ? { ...one.D } : sxNew(r, pid, tid);
    this.sxShow();
  },
  presSwapFor(pid) { this.tradeModal(pid, null, 'pr'); },
  sxStop(D) { return D.r === 'pr' ? presTradeWhy(D.a, P(D.pid)) || (D.b != null && sxSeen(D.a).includes(D.b) ? `I ${esc(S.teams[D.b].name)} vi hanno già risposto questa settimana.` : '') : tradeWhyNot(P(D.pid)); },
  sxItem(p, x) {
    return `<div class="sx-p">${x ? `<button class="sx-x" onclick="${x}" aria-label="Togli ${esc(p.name)}">×</button>` : ''}<button class="sx-go" onclick="UI.player(${p.id})" aria-label="Apri la scheda di ${esc(p.name)}">${avatarSVG(p, 52)}<b>${esc(p.name)}</b></button><span class="ovb t-${ovrTier(p)}">${p.ovr}</span><small>${POS_NAME[p.pos]}, ${p.age} anni</small><small>${fmtM(p.salary)} · ${p.years} ann${p.years > 1 ? 'i' : 'o'}</small></div>`;
  },
  sxPick: (k, x) => { const p = pickParse(k); return `<div class="sx-k">${x ? `<button class="sx-x" onclick="${x}" aria-label="Togli la scelta">×</button>` : ''}<b>${p.round}º giro ${p.season + 1}</b><small>Draft · ${esc(S.teams[p.orig].name)}</small></div>`; },
  // le due parti una di fronte all'altra
  sxSides(D, edit = true) {
    const x = (k, v) => edit ? `UI.trdToggle('${k}',${typeof v === 'number' ? v : `'${v}'`})` : '', nm = id => esc(S.teams[id].name);
    const more = (s, t) => edit ? `<button class="sx-add" id="sx-add-${s}" onclick="UI.sxPickFrom('${s}')">${t}</button>` : '';
    const nada = '<p class="sx-0">Ancora niente</p>';
    const L = sxOuts(D).map((p, i) => this.sxItem(p, i ? x('ys', p.id) : '')).join('') + D.ap.map(k => this.sxPick(k, x('ap', k))).join(''), R = sxIns(D).map(p => this.sxItem(p, x('xs', p.id))).join('') + D.bp.map(k => this.sxPick(k, x('bp', k))).join('');
    return `<div class="sx"><div class="sx-s"><em>${D.r === 'pr' ? 'Parte' : `Va ai ${nm(D.b)}`}</em>${L}${more('a', D.r === 'pr' ? '+ Aggiungi' : '+ Scelta al Draft')}</div><div class="sx-m">${ic('swap')}</div><div class="sx-s"><em>${D.r === 'pr' ? 'Arriva' : `Va ai ${nm(D.a)}`}</em>${R || nada}${more('b', '+ Aggiungi')}</div></div>`;
  },
  sxRow: (v, b, s) => `<div class="sx-r ${v}"><i>${v === 'g' ? '✓' : v === 'm' ? '?' : '!'}</i><span><b>${b}</b><small>${s}</small></span></div>`,
  sxUp: s => s ? s[0].toUpperCase() + s.slice(1) : '',
  // cosa ne pensa una squadra: v 'g' ci sta, 'm' ci pensa, 'n' non è convinta
  sxSay(D, id, c) {
    if (D.ctr && D.ctr.who === id) return ''; // la sua risposta è scritta sotto
    const to = id === D.b, nm = esc(S.teams[id].name), inP = to ? sxTop(sxOuts(D)) : sxTop(sxIns(D)), outP = to ? sxTop(sxIns(D)) : sxTop(sxOuts(D));
    if (D.r === 'ag' && stakeOf(id) >= 100) return this.sxRow('g', `Nei ${nm} decidi tu`, 'La squadra è tua: diranno di sì.');
    const v = c >= 0.6 ? 'g' : c >= 0.3 ? 'm' : 'n', [f, why] = inP ? dirFit(inP, id, outP) : [-1, ''], n = inP ? esc(inP.name) : '';
    const s = !inP ? 'Perdono un giocatore e in cambio non arriva nessuno' : v === 'g' ? (f > 0.15 ? `${n}: ${why.replace(/^stanno ricostruendo: /, 'ricostruiscono e ')}` : 'Per loro è un buon affare') : f < 0 ? `${n}: ${why.replace(/^stanno ricostruendo: /, 'ricostruiscono e ')}` : `${esc(outP ? outP.name : 'Chi parte')} per loro vale di più`;
    return this.sxRow(v, v === 'g' ? `I ${nm} ci stanno` : v === 'm' ? `I ${nm} ci pensano` : `I ${nm} non sono convinti`, s);
  },
  sxRows(D, o, why) {
    const p = P(D.pid), out = [];
    if (D.r === 'pr') {
      const g = sxGain(D), x = sxTop(sxIns(D)), kid = x && x.age <= 24 && x.pot - x.ovr >= 4;
      out.push(this.sxRow(g.d >= 0.15 ? 'g' : g.d > -0.15 || kid ? 'm' : 'n', g.d >= 0.15 ? 'La squadra è più forte' : g.d > -0.15 ? 'La squadra resta forte uguale' : 'Oggi la squadra è più debole', x ? `${esc(x.name)} sarebbe ${g.role[x.id]}${kid ? ', e può ancora crescere molto' : ''}` : 'Al suo posto non arriva nessuno'));
      const a = presRoom(D.a), b = presRoom(D.a, { free: r2(sxPay(sxOuts(D)) - sxPay(sxIns(D))) });
      out.push(why ? this.sxRow('n', 'Così non si può fare', why) : this.sxRow('g', 'Gli stipendi ci stanno', Math.abs(a - b) < 0.05 ? `Spazio libero ${fmtM(a)}, come adesso` : `Spazio libero ${fmtM(a)} → ${b > 0 ? fmtM(b) : 'niente'}`));
      if (!why && o) out.push(this.sxSay(D, D.b, o.pB));
    } else {
      const [f, w] = teamFit(p, D.b, p.salary);
      out.push(this.sxRow(f > 0.2 ? 'g' : f < -0.2 ? 'n' : 'm', `${/^a/i.test(p.name) ? 'Ad' : 'A'} ${esc(p.name)} ${f > 0.2 ? 'piace' : f < -0.2 ? 'non piace molto' : 'va bene'}`, `${this.sxUp(esc(w))}${prefOf(p) === 'minuti' ? '' : `. Sarebbe ${roleTxt(p, D.b)}`}`));
      if (why) out.push(this.sxRow('n', 'Così non si può fare', why));
      else out.push(this.sxSay(D, D.b, o.pB), this.sxSay(D, D.a, o.pA));
    }
    return out.join('');
  },
  sxShow() {
    const D = this.trd, p = P(D.pid), pr = D.r === 'pr', stop = this.sxStop(D), pc = c => Math.round(c * 100) + '%';
    const help = qh(`Tocca <b>Aggiungi</b> per mettere sul tavolo giocatori e scelte al Draft. Gli stipendi che partono e quelli che arrivano devono somigliarsi, oppure chi ne prende di più deve avere spazio. Se dicono di no ti fanno sapere cosa manca: se glielo dai, il loro sì è sicuro.${pr ? ' In una settimana si sentono al massimo tre squadre, e più scambi fate in una stagione, più gli altri alzano il prezzo.' : ` Dopo ${TRADE_EVAL} settimane le due squadre tirano le somme: chi ci ha guadagnato ti manda un premio (fino a ${fmt$(tradeFee(p))} per uno come lui), chi ci ha perso se lo ricorda.`}`);
    if (D.none) return this.openModal(`<h3>Scambio per ${esc(p.name)}</h3><p>${stop || (pr ? 'Adesso nessuno vi darebbe un giocatore più utile di lui.' : 'Adesso nessuna squadra lo prenderebbe così com\'è.')}</p><div class="actions">${stop ? '' : '<button class="btn primary" onclick="UI.sxList()">Scegli tu la squadra</button>'}<button class="btn" onclick="UI.closeModal()">Chiudi</button></div>`);
    const why = sxWhy(D), o = why ? null : sxOdds(D), C = D.ctr, h = C || stop ? null : sxHint(D), due = !pr && !why && xferDue(p, D.a, D.b);
    const nm = l => l.map(sxName).join(' e '), add = h && nm([h.add]);
    const say = C ? `<div class="tr-sum sx-q"><b>I ${esc(S.teams[C.who].name)} hanno detto di no, ma…</b><span>"${pick(['Ci stiamo solo se aggiungete', 'Manca ancora qualcosa. Per esempio', 'Ne parliamo volentieri, se arriva anche'])} ${nm(C.add)}."</span></div>`
      : `<div class="tr-sum">${why ? `<span>Lo scambio non si può ancora proporre.${h ? ` Con <b>${add}</b> sì, e la probabilità sarebbe del ${pc(h.c)}.` : ''}</span>` : `<span>Probabilità che si faccia: <b class="${o.c >= 0.6 ? 'good' : o.c < 0.3 ? 'bad' : ''}">${pc(o.c)}</b>${h ? `. Con ${add}: <b>${pc(h.c)}</b>` : ''}</span>`}${due ? `<span>Se si fa, i ${esc(S.teams[D.b].name)} ti pagano <b class="good">${fmt$(xferAmt(p, D.b))}</b> di bonus trasferimento.</span>` : ''}</div>`;
    const btn = C ? `<button class="btn primary" id="sx-ctr" onclick="UI.sxYes()">Va bene, ${C.add.length > 1 ? 'aggiungi' : C.add[0][0] === 'ys' || C.add[0][0] === 'xs' ? 'aggiungilo' : 'aggiungila'}${C.c < 0.995 ? ` · ${pc(C.c)}` : ''}</button><button class="btn" onclick="UI.closeModal()">Lascia perdere</button>`
      : stop ? `<p class="warn">${stop}</p><button class="btn" onclick="UI.closeModal()">Chiudi</button>`
        : `<button class="btn primary" id="sx-go" onclick="UI.doTrade()" ${why ? 'disabled' : ''}>Proponi lo scambio</button>${h ? `<button class="btn" id="sx-hint" onclick="UI.sxUse()">Aggiungi ${add}</button>` : ''}${D.L && D.L.length > 1 ? `<button class="btn" id="sx-next" onclick="UI.sxNext()">Prossima idea ›</button>` : ''}<button class="btn" id="sx-list" onclick="UI.sxList()">Scegli tu la squadra</button>`;
    D.h = h;
    this.openModal(`<div class="sxx"><h3>${pr ? `Scambio con i ${esc(S.teams[D.b].name)}` : `${esc(p.name)} ai ${esc(S.teams[D.b].name)}`}</h3><p class="small muted">${D.L ? `Idea ${D.i + 1} di ${D.L.length} · ` : ''}${esc(teamName(S.teams[D.b]))} · ${DIRS[teamDir(D.b)][0].toLowerCase()}</p>
      ${this.sxSides(D, !C && !stop)}${this.sxRows(D, o, why)}${say}<div class="sx-b">${btn}</div>${C || stop ? '' : help}</div>`);
    const m = document.querySelector('#modal .modal-box'); m.scrollTop = 0; if (C) m.scrollTop = 9999; // la risposta sta in fondo
  },
  sxNext() { const { L, i } = this.trd, n = (i + 1) % L.length; this.trd = { ...L[n], L, i: n }; this.sxShow(); },
  sxUse() { const D = this.trd; this.trd = { ...sxAdd(D, [D.h.add]), L: null, ctr: null }; this.sxShow(); },
  trdToggle(side, key, el) {
    const D = this.trd; if (!D) return;
    const k = side === 'x' ? 'xs' : side === 'y' ? 'ys' : side, a = D[k], i = a.indexOf(key), pl = k === 'xs' || k === 'ys', max = pl ? (k === 'ys' ? SX_PL - 1 : SX_PL) : SX_PK;
    if (i >= 0) a.splice(i, 1);
    else if (a.length >= max) { if (el) el.checked = false; return toast(`Al massimo ${SX_PL} giocatori e ${SX_PK} scelte per parte.`, 'info'); }
    else a.push(key);
    D.L = null;
    if (D.pick) { const m = document.querySelector('#modal .modal-box'), sc = m.scrollTop; this.sxPickFrom(D.pick); m.scrollTop = sc; } else this.sxShow();
  },
  // la lista da cui aggiungere: giocatori e scelte di una parte
  sxPickFrom(s) {
    const D = this.trd, own = s === 'a', tid = own ? D.a : D.b, k = own ? 'ys' : 'xs', q = own ? 'ap' : 'bp', to = own ? D.b : D.a, l = own && D.r === 'ag' ? [] : sxFree(D, s), pk = teamPicks(tid);
    D.pick = s;
    this.openModal(`<div class="sxx"><h3>${own && D.r === 'pr' ? 'Cosa aggiungete' : `Cosa danno i ${esc(S.teams[tid].name)}`}</h3>
      ${l.length ? `<div class="sv-list">${l.map(x => `<label class="sv-pick"><input type="checkbox" ${D[k].includes(x.id) ? 'checked' : ''} onchange="UI.trdToggle('${k}', ${x.id}, this)"><span class="sv-t"><b>${esc(x.name)} <span class="ovb t-${ovrTier(x)}">${x.ovr}</span></b><small>${POS_NAME[x.pos]} · ${x.age} anni · ${fmtM(x.salary)} · ${D.r === 'pr' && !own ? 'da voi' : `ai ${esc(S.teams[to].name)}`} ${roleLabel(depthChart(to, true, x).get(x.id), x)}</small></span></label>`).join('')}</div>` : ''}
      <b class="sv-h">Scelte al Draft</b><div class="pks">${pk.map(x => `<button class="pk ${D[q].includes(x) ? 'on' : ''}" onclick="UI.trdToggle('${q}', '${x}')">${pickLabel(x)}</button>`).join('') || '<small class="muted">Non ne hanno più.</small>'}</div>
      <div class="actions sv-go"><button class="btn primary" id="sx-ok" onclick="UI.trd.pick=null;UI.sxShow()">Fatto</button></div></div>`);
  },
  // tutte le squadre, con lo scambio migliore per ognuna
  sxList() {
    const D = this.trd, p = P(D.pid), stop = this.sxStop({ ...D, b: null }), rows = sxTeams(D.r, D.pid).map(t => ({ t, b: sxBest(D.r, D.pid, t.id), n: needOf(t.id, p.pos) })).sort((x, y) => y.n.lvl - x.n.lvl || (y.b ? y.b.c : -1) - (x.b ? x.b.c : -1));
    this.openModal(`<h3>Con chi trattare per ${esc(p.name)}</h3><p class="small">Prima chi cerca proprio ${POS_ART[p.pos]}. La percentuale è per il cambio scritto sotto: poi lo ritocchi tu.</p>${stop ? `<p class="warn">${stop}</p>` : ''}
      <div class="tr-list">${rows.map(({ t, b }) => { const x = b && sxTop(sxIns(b.D)); return `<div class="rec tr-team"><span class="rec-t"><b>${esc(teamName(t))}</b><span class="needs">${needChips(t.id, p.pos)}</span><small>${b ? x ? `In cambio di ${esc(x.name)} (${x.ovr})` : 'Senza niente in cambio' : 'Da comporre: gli stipendi non tornano con nessuno'}</small></span>
        <span class="rec-c ${b && b.c > 0.5 ? 'good' : b && b.c > 0.25 ? 'warn' : 'bad'}">${b ? Math.round(b.c * 100) + '%' : '-'}</span><button class="btn sm primary" onclick="UI.tradeModal(${p.id}, ${t.id}, '${D.r}')" ${stop ? 'disabled' : ''}>Scegli</button></div>`; }).join('')}</div>`);
  },
  doTrade(sure = null) {
    const D = this.trd, r = D.r === 'pr' ? presTrade(D, sure != null) : proposeTrade(D.pid, D.b, D.xs, D.bp, D.ap, sure);
    if (r.no != null && sure == null) { const c = sxCounter(D, r.no); if (c) { this.trd = { ...D, L: null, ctr: { ...c, who: r.no } }; save(); this.render(); return this.sxShow(); } }
    this.trd = null; save(); this.closeModal(); this.render(); toast(r.msg, r.type, r.type === 'good' ? 'Scambio fatto!' : r.type === 'bad' ? 'Niente da fare' : undefined);
  },
  sxYes() { const D = this.trd, C = D.ctr; this.trd = { ...sxAdd(D, C.add), ctr: null }; this.doTrade(C.who); },
};
Object.assign(PresUI, TradeUI);
