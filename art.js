/* Hoop Agent — grafica: aspetto dei giocatori, avatar e illustrazione della Home (SVG). */
'use strict';

const SKINS = ['#f1c7a0', '#e0ac7e', '#c68642', '#a0662f', '#7a4a2a', '#5c3920'];
const HAIR_COLORS = ['#1a1a1a', '#1a1a1a', '#2b1d14', '#4a3020', '#c8862f', '#8a3b12'];
const NUMBERS = [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20, 21, 22, 23, 24, 25, 30, 32, 33, 34, 35, 41, 44, 55, 77];

function genLook() {
  const r = Math.random();
  return {
    skin: SKINS[Math.floor(Math.random() * SKINS.length)],
    hair: r < .3 ? 'short' : r < .5 ? 'buzz' : r < .65 ? 'afro' : r < .78 ? 'braids' : r < .9 ? 'bald' : 'short',
    hairColor: HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)],
    beard: Math.random() < .3 ? 'short' : Math.random() < .06 ? 'long' : Math.random() < .1 ? 'goatee' : null,
    headband: Math.random() < .1,
  };
}

// Colore leggibile sopra un altro (per il numero di maglia)
function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
  return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
}
function contrastOn(bg, pref) {
  const a = lum(bg), b = lum(pref);
  const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  return ratio >= 2.2 ? pref : a > .35 ? '#111111' : '#ffffff';
}
function kitOf(p) {
  const t = p && p.team != null && typeof S !== 'undefined' && S ? S.teams[p.team] : null;
  const main = t ? t.color : '#ff7a1a', second = t ? t.color2 : '#ffffff';
  return { main, num: contrastOn(main, second), shorts: second === '#ffffff' || second === '#c4ced4' ? main : second };
}

/* Testa disegnata in uno spazio con raggio 20 centrato in (0,0). */
function headSVG(look) {
  const L = look || {}, skin = L.skin || '#c68642', hc = L.hairColor || '#1a1a1a';
  let back = '', hair = '', face = '', top = '';
  if (L.hair === 'afro') back = `<circle cx="0" cy="-5" r="27" fill="${hc}"/>`;
  if (L.hair === 'braids') back = [-17, -10, 10, 17].map(x => `<path d="M${x} -8 Q${x * 1.15} 8 ${x * 1.1} 22" stroke="${hc}" stroke-width="4" fill="none" stroke-linecap="round"/>`).join('');
  const ears = `<circle cx="-20" cy="3" r="4.5" fill="${skin}"/><circle cx="20" cy="3" r="4.5" fill="${skin}"/>`;
  const head = `<circle r="20" fill="${skin}"/>`;
  switch (L.hair) {
    case 'short': case 'braids': hair = `<path d="M-20 -3 Q-21 -25 0 -25 Q21 -25 20 -3 Q11 -14 0 -14 Q-11 -14 -20 -3Z" fill="${hc}"/>`; break;
    case 'buzz': hair = `<path d="M-19 -7 Q-16 -22 0 -22 Q16 -22 19 -7 Q0 -15 -19 -7Z" fill="${hc}" opacity=".85"/>`; break;
    case 'afro': hair = `<path d="M-20 -4 Q-20 -22 0 -22 Q20 -22 20 -4 Q10 -12 0 -12 Q-10 -12 -20 -4Z" fill="${hc}"/>`; break;
    case 'mohawk': hair = `<path d="M-5 -17 Q-3 -40 0 -42 Q3 -40 5 -17 Z" fill="${hc}"/>`; break;
    case 'bald': hair = `<ellipse cx="-7" cy="-12" rx="5" ry="3" fill="#fff" opacity=".22"/>`; break;
  }
  if (L.tattoo === 'face') face += `<g stroke="#1b2a4a" stroke-width="1.3" fill="none" stroke-linecap="round"><path d="M5 9 l2 3 l2 -3 l2 3"/><path d="M-13 -4 l-2 2 m0 -2 l2 2"/><circle cx="12" cy="13" r="1.2" fill="#1b2a4a"/></g>`;
  face += `<path d="M-11 -5 h7 M4 -5 h7" stroke="${hc}" stroke-width="2" stroke-linecap="round"/>`;
  face += `<circle cx="-7" cy="1" r="2.5" fill="#111"/><circle cx="7" cy="1" r="2.5" fill="#111"/>`;
  if (L.glasses === 'sun') face += `<g fill="#111"><rect x="-14" y="-3" width="11" height="7" rx="2"/><rect x="3" y="-3" width="11" height="7" rx="2"/></g><path d="M-3 0 h6 M-14 0 l-6 -1 M14 0 l6 -1" stroke="#111" stroke-width="1.5"/>`;
  if (L.glasses === 'goggles') face += `<path d="M-20 0 h40" stroke="#222" stroke-width="2.5"/><g fill="rgba(170,215,255,.45)" stroke="#e8eef5" stroke-width="1.6"><rect x="-15" y="-4" width="12" height="9" rx="4"/><rect x="3" y="-4" width="12" height="9" rx="4"/></g>`;
  if (L.mask) face += `<path d="M-15 -3 Q0 -8 15 -3 L13 9 Q0 13 -13 9Z" fill="rgba(255,255,255,.28)" stroke="rgba(255,255,255,.85)" stroke-width="1.2"/>`;
  if (L.beard === 'short') face += `<path d="M-18 5 Q-16 23 0 23 Q16 23 18 5 Q12 15 0 15 Q-12 15 -18 5Z" fill="${hc}" opacity=".92"/>`;
  if (L.beard === 'long') face += `<path d="M-18 4 Q-18 34 0 36 Q18 34 18 4 Q12 15 0 15 Q-12 15 -18 4Z" fill="${hc}"/>`;
  if (L.beard === 'mustache') face += `<path d="M-10 8 Q0 3 10 8 Q5 11 0 9 Q-5 11 -10 8Z" fill="${hc}"/>`;
  face += `<path d="M-7 10 Q0 17 7 10 Z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/>`;
  if (L.tooth) face += `<rect x="0.5" y="10.4" width="2.6" height="2.8" fill="#111"/>`;
  if (L.headband) top += `<path d="M-20 -8 Q0 -17 20 -8 L20 -2 Q0 -11 -20 -2Z" fill="#fff"/>`;
  return back + ears + head + hair + face + top;
}

/* Avatar tondo (testa e spalle) per liste e schede: lo stesso ritratto delle figurine, inquadrato più stretto. */
function avatarSVG(p, size = 64) {
  const r = portraitParts(p, size < 60);
  return `<svg class="avatar" width="${size}" height="${size}" viewBox="28 34 144 144" aria-hidden="true"><defs>${r.defs}<clipPath id="${r.id}c"><circle cx="100" cy="106" r="72"/></clipPath></defs>
    <circle cx="100" cy="106" r="72" fill="var(--panel2)"/><g clip-path="url(#${r.id}c)">${r.art}</g></svg>`;
}

/* Illustrazione della Home: il cliente più pagato che schiaccia nel palazzetto. */
/* Il giocatore che schiaccia in Home (scelta dell'utente del 21/12/2026, strada B: stile animato con proporzioni vere).
   Ripreso da sotto il canestro, un po' di lato. Tutto viene da immagini in grigio fatte una volta con l'IA
   (img/hero/): il corpo calvo e senza barba (corpo.webp), la divisa (divisa.webp) e un livello per ogni
   caratteristica (capelli, barbe, tatuaggi, fascia, occhiali, maschera, catenina); il pallone stretto nelle mani
   è dentro il corpo e palla.webp lo colora d'arancio senza le dita. Il canestro (canestro.webp) è già a colori. Il gioco mette solo i livelli
   del suo aspetto e li colora con un filtro (feComponentTransfer, dal grigio al colore con ombre e luci):
   pelle per corpo e tatuaggi, colore dei capelli per capelli e barba, colore della squadra per la divisa.
   HERO_L: posizione e misure di ogni livello nell'immagine da 640 px, più il grigio medio per il filtro. */
const HERO_L = {"corpo":[2,2,408,609,.34],"palla":[2,2,191,189,.66],"divisa":[141,419,238,192,.93],"afro":[233,123,280,277,.54],"buzz":[311,238,87,115,.44],"chain":[179,378,193,160,.55],"cornrows":[310,235,93,144,.6],"dreads":[304,224,134,194,.47],"full":[252,295,112,72,.53],"goatee":[259,298,49,59,.57],"goggles":[264,255,133,73,0],"headband":[279,238,121,107,0],"long":[287,226,150,230,.65],"longbeard":[248,295,115,82,.53],"mask":[263,248,131,94,0],"mohawk":[311,208,98,151,.81],"mustache":[258,295,57,29,.66],"short":[306,221,98,137,.65],"stubble":[261,299,99,63,.31],"sun":[266,261,128,74,0],"tatarm":[114,165,281,315,.34],"tatface":[316,284,24,20,.34],"wavy":[273,213,152,176,.35]};
// Il canestro, già a colori: posizione e misure nella scena. Sta davanti a tutto, il giocatore è dall'altra parte del ferro
const HERO_HOOP = [-0.2, -34.2, 163.5, 154.5];
const heroSrc = n => (typeof HERO_IMG !== 'undefined' && HERO_IMG[n]) || `img/hero/${n}.webp`;
let HERO_N = 0;
function heroRamp(hex, mid) { // tabella grigio → colore: nero-colore fino a mid, poi verso il chiaro
  const c = hx(hex), out = [[], [], []];
  for (let i = 0; i <= 40; i++) {
    const l = i / 40;
    for (let j = 0; j < 3; j++) {
      const v = c[j], dark = v * .18;
      const y = l < mid ? dark + (v - dark) * l / mid : v + (Math.min(255, v * 1.35 + 40) - v) * ((l - mid) / (1 - mid)) * .45;
      out[j].push((Math.max(0, Math.min(255, y)) / 255).toFixed(3));
    }
  }
  return out.map(a => a.join(' '));
}
function heroFilter(id, hex, mid) {
  const [r, g, b] = heroRamp(hex, mid);
  return `<filter id="${id}" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="table" tableValues="${r}"/><feFuncG type="table" tableValues="${g}"/><feFuncB type="table" tableValues="${b}"/></feComponentTransfer></filter>`;
}
// Quali livelli servono per l'aspetto di un giocatore, nell'ordine in cui si disegnano, con il colore del filtro
function heroLayers(P) {
  const L = P.look || {}, F = faceOf(P), skin = L.skin || '#7a4a2a', hc = L.hairColor || '#1a1a1a';
  const light = lum(skin) > .35, out = [['corpo', skin], ['palla', '#e2691d'], ['divisa', 'kit']];
  if (L.tattoo === 'arm') out.push(['tatarm', skin]);
  if (L.tattoo === 'face') out.push(['tatface', skin]);
  const bd = L.beard === 'short' ? (F.alt < .45 ? 'stubble' : 'full') : L.beard === 'long' ? 'longbeard' : L.beard;
  if (HERO_L[bd]) out.push([bd, hc]);
  let hair = L.hair || 'short';
  if (hair === 'braids') hair = F.alt < .5 ? 'dreads' : 'cornrows';
  if (hair === 'short' && light && F.alt > .6) hair = 'wavy';
  if (hair !== 'bald') out.push([HERO_L[hair] ? hair : 'short', hc]);
  if (L.headband) out.push(['headband']);
  if (L.glasses === 'sun' || L.glasses === 'goggles') out.push([L.glasses]);
  if (L.mask) out.push(['mask']);
  if (L.chain) out.push(['chain', '#d4a531']);
  return out;
}
function heroSVG(p) {
  const P = p || { id: 7, num: 0, look: { skin: '#7a4a2a', hair: 'short', hairColor: '#1a1a1a', headband: true } };
  const k = kitOf(p), id = 'hr' + (HERO_N++);
  const s = .28, x0 = 112, y0 = -32, f = s * 880 / 640;
  const lay = heroLayers(P);
  let defs = '', imgs = '';
  lay.forEach(([n, col], i) => {
    const [x, y, w, h, mid] = HERO_L[n], c = col === 'kit' ? k.main : col;
    if (c) defs += heroFilter(`${id}f${i}`, c, mid);
    imgs += `<image href="${heroSrc(n)}" x="${(x0 + x * f).toFixed(2)}" y="${(y0 + y * f).toFixed(2)}" width="${(w * f).toFixed(2)}" height="${(h * f).toFixed(2)}"${c ? ` filter="url(#${id}f${i})"` : ''}/>`;
    if (n === 'divisa') imgs += `<text transform="translate(${x0 + 318 * s} ${y0 + 668 * s}) rotate(-8)" text-anchor="middle" font-family="BarlowC,Arial Narrow,sans-serif" font-style="italic" font-weight="800" font-size="26" fill="${k.num}" opacity=".95">${P.num ?? ''}</text>`;
  });
  let crowd = '';
  for (let row = 0; row < 6; row++) for (let x = (row % 2) * 9; x < 370; x += 18) {
    const c = ['#251c45', '#2f2457', '#1c1638', '#3a2d66'][(x * 7 + row) % 4], y = 200 - row * 15;
    crowd += `<circle cx="${x}" cy="${y - 8}" r="6" fill="${c}"/><rect x="${x - 7}" y="${y - 3}" width="14" height="12" rx="6" fill="${c}"/>`;
  }
  let fl = '';
  for (let i = 0; i < 16; i++) fl += `<circle cx="${(i * 61) % 360}" cy="${120 + ((i * 29) % 70)}" r="${1 + (i % 3)}" fill="#fff" opacity="${.3 + (i % 4) * .15}"/>`;
  return `<svg viewBox="0 -34 360 234" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${p ? esc(p.name) : 'Giocatore'} schiaccia a canestro">
  <defs>
    <linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05070f"/><stop offset=".55" stop-color="${mixC(k.main, '#120c26', .78)}"/><stop offset="1" stop-color="#1a1233"/></linearGradient>
    <radialGradient id="${id}lt" cx=".35" cy="0" r=".8"><stop offset="0" stop-color="#fff6d8" stop-opacity=".5"/><stop offset="1" stop-color="#fff6d8" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}sp"><stop offset="0" stop-color="#fffbe8"/><stop offset=".25" stop-color="#fffbe8" stop-opacity=".8"/><stop offset="1" stop-color="#fffbe8" stop-opacity="0"/></radialGradient>
    <filter id="${id}bl"><feGaussianBlur stdDeviation="2.2"/></filter>
    ${defs}
  </defs>
  <rect y="-34" width="360" height="234" fill="url(#${id}sky)"/>
  <g stroke="#2b2f45" stroke-width="2" opacity=".7"><line x1="0" y1="10" x2="360" y2="-30"/><line x1="0" y1="40" x2="360" y2="0"/><line x1="60" y1="-34" x2="0" y2="60"/><line x1="200" y1="-34" x2="140" y2="60"/><line x1="330" y1="-34" x2="280" y2="60"/></g>
  ${[[300, -20], [350, 20], [250, -28], [20, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="18" fill="url(#${id}sp)"/>`).join('')}
  <g filter="url(#${id}bl)" opacity=".85">${crowd}${fl}</g>
  <polygon points="40,-34 260,-34 330,200 -40,200" fill="url(#${id}lt)"/>
  ${imgs}
  <image href="${heroSrc('canestro')}" x="${HERO_HOOP[0]}" y="${HERO_HOOP[1]}" width="${HERO_HOOP[2]}" height="${HERO_HOOP[3]}"/>
</svg>`;
}

/* Coach Gigi, la guida del tutorial. */
const COACH_SVG = `<svg width="74" height="90" viewBox="0 0 74 90" aria-hidden="true">
  <path d="M8 90 Q8 62 37 62 Q66 62 66 90Z" fill="#1d2b5c"/><path d="M30 62 L37 76 L44 62" fill="#fff"/>
  <circle cx="37" cy="38" r="20" fill="#f1c7a0"/>
  <path d="M15 32 Q37 6 59 32 Z" fill="#ff7a1a"/><rect x="34" y="28" width="34" height="6" rx="3" fill="#ff7a1a"/>
  <circle cx="30" cy="40" r="2.2"/><circle cx="44" cy="40" r="2.2"/>
  <path d="M27 49 Q37 44 47 49" stroke="#8a5a3a" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M30 52 Q37 57 44 52" stroke="#111" stroke-width="1.8" fill="none"/>
  <path d="M37 66 L37 78" stroke="#999"/><rect x="33" y="78" width="9" height="5" rx="2" fill="#c0c0c0"/></svg>`;

/* Oggetti grandi sulle caselle: i primi quattro stanno anche nella home (Mercato, Lega, Staff, Obiettivi), gli altri nelle pagine interne. */
function homeArt(k) {
  const st = 'stroke="#1d1530" stroke-width="3" stroke-linejoin="round"', tr = st + ' stroke-linecap="round"';
  const G = {
    cartella: `<g transform="rotate(8 62 26)"><rect x="40" y="2" width="42" height="50" fill="#fff" ${st}/><rect x="46" y="8" width="30" height="36" fill="#2f4a8a"/><text x="61" y="38" text-anchor="middle" font-family="BarlowC" font-weight="800" font-style="italic" font-size="34" fill="#fff">?</text></g><path d="M8 40a4 4 0 0 1 4-4h24l7 8h45a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4Z" fill="#e2b45c" ${st}/>`,
    coppa: `<path d="M27 12H11c0 17 7 25 20 27M73 12h16c0 17-7 25-20 27" fill="none" stroke="#1d1530" stroke-width="9"/><path d="M27 12H11c0 17 7 25 20 27M73 12h16c0 17-7 25-20 27" fill="none" stroke="#f2c230" stroke-width="4"/><path d="M25 4h50v20c0 16-10 27-25 27S25 40 25 24Z" fill="#f2c230" ${st}/><path d="M33 8v17c0 8 3 13 7 16" fill="none" stroke="#fff3a8" stroke-width="4"/><path d="M45 51h10v12H45Z" fill="#b07a00" ${st}/><rect x="30" y="63" width="40" height="14" rx="2" fill="#4b2c83" ${st}/>`,
    chiavi: `<g ${st}><path d="M58 32 86 62l-2 10-10 0-3-8-8-1-2-8-8-1-7-14Z" fill="#cfd6dc"/><path d="M46 36 46 72l-8 7-8-7 3-7-6-5 4-7-5-6 4-13Z" fill="#f2c230"/></g><circle cx="46" cy="21" r="16" fill="none" stroke="#1d1530" stroke-width="10"/><circle cx="46" cy="21" r="16" fill="none" stroke="#fbecc6" stroke-width="4.500"/>`,
    medaglia: `<g ${st}><path d="M24 2h20l10 30H36Z" fill="#ff5a36"/><path d="M76 2H56L42 32h18Z" fill="#4b2c83"/></g><circle cx="50" cy="52" r="26" fill="#f2c230" ${st}/><path d="M50 35l5.300 10.800 12 1.700-8.700 8.400 2.100 11.900L50 62.200l-10.700 5.600 2.100-11.900-8.700-8.400 12-1.700Z" fill="#a06c00"/>`,
    busta: `<g ${tr}><rect x="12" y="16" width="76" height="52" rx="3" fill="#fffaf0"/><path d="M13 66 40 42M87 66 60 42" fill="none"/><path d="M13 18 50 50 87 18Z" fill="#fbecc6"/><circle cx="50" cy="46" r="10" fill="#ff5a36"/></g>`,
    cuore: `<g ${tr}><path d="M50 74C16 50 10 36 14 22 19 6 42 6 50 22 58 6 81 6 86 22 90 36 84 50 50 74Z" fill="#ff5a36"/><path d="M50 22 42 36 56 44 47 58" fill="none" stroke-width="5"/></g>`,
    canotta: `<g ${tr}><path d="M28 6h10c2 14 22 14 24 0h10c0 14 4 20 12 24v46H16V30c8-4 12-10 12-24Z" fill="#2f4a8a"/><path d="M16 66h68v10H16Z" fill="#f2c230"/></g><text x="50" y="60" text-anchor="middle" font-family="BarlowC" font-weight="800" font-style="italic" font-size="32" fill="#fff">23</text>`,
    valigia: `<g ${tr}><path d="M36 22V10h28v12" fill="none" stroke-width="6"/><rect x="10" y="22" width="80" height="52" rx="6" fill="#b5562e"/><path d="M26 22v52M74 22v52" stroke-width="5"/><rect x="42" y="40" width="16" height="13" fill="#f2c230"/></g>`,
    tocco: `<g ${tr}><path d="M28 42v20c10 10 34 10 44 0V42" fill="#4b2c83"/><path d="M50 14 92 34 50 54 8 34Z" fill="#2f4a8a"/><path d="M50 34 80 42v18" fill="none" stroke="#f2c230" stroke-width="4"/><path d="M75 58h10l2 16H73Z" fill="#f2c230"/></g>`,
    mondo: `<g ${tr}><path d="M50 66v8M30 77h40" stroke-width="6"/><circle cx="50" cy="36" r="30" fill="#4aa3df"/><path d="M33 14c10-4 16 2 12 8s-2 8-10 8-6 8-13 4c0-9 5-16 11-20ZM56 34c8-6 18-2 22 4-2 12-8 18-14 21-6-4-2-10-6-14s-6-8-2-11Z" fill="#5fb04a" stroke-width="2.200"/></g>`,
    bersaglio: `<g ${tr}><circle cx="48" cy="42" r="34" fill="#fffaf0"/><circle cx="48" cy="42" r="23" fill="#ff5a36"/><circle cx="48" cy="42" r="11" fill="#fffaf0"/><path d="M48 42 80 12" stroke-width="5"/><path d="M76 4v12h13l-8 8H70V11Z" fill="#f2c230"/></g>`,
    contratto: `<g ${tr}><path d="M18 5h42l14 14v58H18Z" fill="#fffaf0"/><path d="M60 5v14h14" fill="#fbecc6"/><path d="M28 28h34M28 39h34M28 50h18" stroke-width="3.500"/><path d="M88 34 58 64l-5 13 13-5 30-30Z" fill="#f2c230"/></g>`,
    binocolo: `<g ${tr}><path d="M22 16h16l6 42H8ZM62 16h16l14 42H56Z" fill="#4b2c83"/><rect x="40" y="26" width="20" height="16" fill="#f2c230"/><circle cx="26" cy="60" r="16" fill="#2fd1c5"/><circle cx="74" cy="60" r="16" fill="#2fd1c5"/></g>`,
    libro: `<g ${tr}><path d="M50 18C38 8 22 8 8 12v56c14-4 30-4 42 6 12-10 28-10 42-6V12C78 8 62 8 50 18Z" fill="#fffaf0"/><path d="M50 18v56"/></g><text x="29" y="54" text-anchor="middle" font-family="BarlowC" font-weight="800" font-style="italic" font-size="38" fill="#ff5a36">?</text><path d="M60 28h22M60 40h22M60 52h16" stroke="#1d1530" stroke-width="3.500" stroke-linecap="round"/>`,
    podio: `<g ${tr}><rect x="8" y="46" width="28" height="32" fill="#cfd6dc"/><rect x="64" y="54" width="28" height="24" fill="#c9793f"/><rect x="36" y="30" width="28" height="48" fill="#f2c230"/><path d="M50 2l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z" fill="#ff5a36"/></g><text x="50" y="66" text-anchor="middle" font-family="BarlowC" font-weight="800" font-style="italic" font-size="32" fill="#1d1530">1</text>`,
    palla: `<g ${tr}><circle cx="50" cy="42" r="34" fill="#f08a34"/><path d="M50 8v68M16 42h68M25 18c14 12 14 36 0 48M75 18c-14 12-14 36 0 48" fill="none"/></g>`,
    crono: `<g ${tr}><path d="M43 3h14v10H43Z" fill="#f2c230"/><path d="M76 14l8 8" stroke-width="7"/><circle cx="50" cy="46" r="32" fill="#4b2c83"/><circle cx="50" cy="46" r="23" fill="#fffaf0"/><path d="M50 46V30M50 46l11 7" stroke-width="5"/></g>`,
    palazzo: `<g ${tr}><rect x="12" y="34" width="30" height="44" fill="#cf6a45"/><rect x="38" y="6" width="46" height="72" fill="#4b2c83"/><path d="M48 18h8M66 18h8M48 32h8M66 32h8M48 46h8M66 46h8M22 46h8M22 58h8" stroke="#f2c230" stroke-width="8" stroke-linecap="butt"/><rect x="54" y="58" width="14" height="20" fill="#fbecc6"/></g>`,
    cartellone: `<g ${tr}><path d="M30 54v24M70 54v24" stroke-width="6"/><rect x="6" y="8" width="88" height="48" rx="3" fill="#2fd1c5"/><path d="M18 42 40 20l8 10 10-8 24 20Z" fill="#fffaf0" stroke-width="2.500"/></g><circle cx="76" cy="20" r="6" fill="#f2c230"/>`,
    cassa: `<g ${tr}><path d="M20 74v6M80 74v6" stroke-width="7"/><rect x="10" y="6" width="80" height="68" rx="5" fill="#5d6b7a"/><rect x="19" y="15" width="62" height="50" rx="3" fill="#8b9aa8"/><circle cx="46" cy="40" r="15" fill="#f2c230"/><path d="M46 29v22M35 40h22"/><path d="M72 32v16" stroke-width="6"/></g>`,
    grafico: `<g ${tr}><rect x="10" y="6" width="80" height="70" rx="4" fill="#fffaf0"/><rect x="20" y="48" width="13" height="20" fill="#2fd1c5"/><rect x="42" y="36" width="13" height="32" fill="#f2c230"/><rect x="64" y="22" width="13" height="46" fill="#ff5a36"/><path d="M20 36 40 22 52 26 74 12" fill="none" stroke-width="4"/></g>`,
  };
  return `<svg class="hm-o" viewBox="0 0 100 82" aria-hidden="true">${G[k]}</svg>`;
}

/* ---------- Icone del gioco (disegnate a mano, al posto delle emoji) ----------
   Tratto unico, angoli smussati, colore preso dal testo intorno. */
const ICON_PATHS = {
  home: 'M3 11.5 12 4l9 7.5M5.5 9.5V20h4.5v-5.5h4V20h4.5V9.5',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c.6-3.6 3.2-6 6.5-6s5.9 2.4 6.5 6M16 4.3a3.5 3.5 0 0 1 0 6.6M18.5 14.4c1.7.9 2.8 2.9 3 5.6',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 21 21',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H3.5c0 3 1.5 4.5 3.8 4.8M17 6h3.5c0 3-1.5 4.5-3.8 4.8M12 14v3.5M8 20.5h8M9.5 17.5h5v3h-5z',
  building: 'M4 20.5V5.5L12 3v17.5M12 8.5l8 2.5v9.5M2.5 20.5h19M7 8h2M7 11.5h2M7 15h2M15 13.5h2M15 17h2',
  ball: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3v18M5.6 5.6c2.6 2.4 3.7 4 3.7 6.4s-1.1 4-3.7 6.4M18.4 5.6c-2.6 2.4-3.7 4-3.7 6.4s1.1 4 3.7 6.4',
  coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM14.8 8.6c-.5-.9-1.6-1.4-2.8-1.4-1.6 0-2.8.8-2.8 2.1 0 3 5.8 1.6 5.8 4.6 0 1.4-1.3 2.3-3 2.3-1.3 0-2.5-.6-3-1.6M12 5.5v1.7M12 16.2v2',
  alert: 'M12 3.5 21.5 20h-19L12 3.5ZM12 10v4.5M12 17.4v.1',
  check: 'M4.5 12.5 9.5 17.5 19.5 6.5',
  x: 'M6 6l12 12M18 6 6 18',
  phone: 'M6.5 3.5h3l1.5 4.5-2.2 1.4a11 11 0 0 0 5.8 5.8l1.4-2.2 4.5 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2Z',
  megaphone: 'M3.5 10v4h3l9 5V5l-9 5h-3ZM6.5 14l1.5 6h2.5l-1-5.4M19 9.5c1 .7 1.5 1.5 1.5 2.5s-.5 1.8-1.5 2.5',
  dumbbell: 'M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  deal: 'M3 11.5 7 7.5l3 1.5 3-2 3.5 1L21 11.5M3 11.5l5.5 5.5c.8.8 2 .8 2.8 0M11.5 9l4 4c.8.8.8 2 0 2.8s-2 .8-2.8 0L10 13M16.5 16l1.5 1.5',
  star: 'M12 3.5 14.6 9l5.9.6-4.4 4 1.3 5.9L12 16.4 6.6 19.5l1.3-5.9-4.4-4L9.4 9 12 3.5Z',
  lock: 'M5.5 10.5h13v10h-13zM8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5',
  gem: 'M6.5 4h11l4 5.5L12 20.5 2.5 9.5 6.5 4ZM2.5 9.5h19M9.5 4 8 9.5l4 11 4-11L14.5 4',
  cap: 'M2 9.5 12 5l10 4.5-10 4.5L2 9.5ZM6.5 11.5v4.5c1.5 1.5 3.3 2.2 5.5 2.2s4-.7 5.5-2.2v-4.5M21 10v5',
  news: 'M4 5.5h13v13a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2v-13ZM17 9.5h3v9a2 2 0 0 1-2 2M7.5 9h6M7.5 12.5h6M7.5 16h4',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM12 12.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1Z',
  medal: 'M8 3l4 7 4-7M6.5 3h3M14.5 3h3M12 21a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11ZM12 13.3l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3 1-2Z',
  chart: 'M3.5 20.5h17M6.5 17v-5M11 17V7M15.5 17v-7.5M20 17V4.5',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1',
  calendar: 'M4 6h16v14.5H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8',
  shield: 'M12 3l8 3v6c0 5-3.4 8-8 9.5C7.4 20 4 17 4 12V6l8-3ZM8.5 11.5l2.5 2.5 4.5-4.5',
  crown: 'M3.5 18.5h17L21.5 7l-5 4L12 4.5 7.5 11l-5-4 1 11.5Z',
  ring: 'M12 21a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM9 8.5 7.5 4.5h9L15 8.5M10 4.5 12 8l2-3.5',
  bandage: 'M4.4 14.6 14.6 4.4a3 3 0 0 1 4.2 0l.8.8a3 3 0 0 1 0 4.2L9.4 19.6a3 3 0 0 1-4.2 0l-.8-.8a3 3 0 0 1 0-4.2ZM10 10l4 4M11.5 8.5l1 1M8.5 11.5l1 1',
  spark: 'M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5M5.3 5.3l3.2 3.2M15.5 15.5l3.2 3.2M5.3 18.7l3.2-3.2M15.5 8.5l3.2-3.2',
  mic: 'M9 3.5h6v9a3 3 0 0 1-6 0v-9ZM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7',
  heart: 'M12 20s-8.5-5-8.5-11A4.5 4.5 0 0 1 12 6.6 4.5 4.5 0 0 1 20.5 9c0 6-8.5 11-8.5 11Z',
  party: 'M3.5 20.5 8 7.5l8.5 8.5L3.5 20.5ZM13 3.5c.5 1.5 0 3-1.5 3.5M17 8.5c1.5-1.5 3.5-1.5 4.5-.5M15.5 3.5v1M20.5 12.5h-1M18.5 5.5l.7-.7',
  swap: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  door: 'M5.5 20.5V3.5h10v17M3 20.5h15.5M12.5 12.5v.1M15.5 6h3.5v14.5',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.5 2',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4v.8M12 16.8v.1',
  pen: 'M15.5 4.5l4 4L8 20H4v-4L15.5 4.5ZM13 7l4 4',
  flame: 'M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-4.6 4.5-6.3 4.5-11.3 2.5 1.5 4.5 4 4.5 6.5 1-.6 1.5-1.6 1.6-2.7 1.6 1.6 2.4 4 2.4 6.3 0 4-2.7 7.4-6.5 7.4Z',
  play: 'M7 4.5v15l12-7.5-12-7.5Z',
  chat: 'M4.5 5.5h15v10h-8l-4.5 3.5v-3.5h-2.5zM8.5 9.5h7M8.5 12.5h4',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9M12 3c-2.4 2.5-3.6 5.5-3.6 9s1.2 6.5 3.6 9',
  map: 'M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20ZM9 4v13.5M15 6.5V20',
  pin: 'M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  sound: 'M3.5 9.5h3.5L11.5 5.5v13l-4.5-4H3.5ZM15 9a4 4 0 0 1 0 6M17.8 6.5a7.5 7.5 0 0 1 0 11',
  mute: 'M3.5 9.5h3.5L11.5 5.5v13l-4.5-4H3.5ZM15.5 9.5l5 5M20.5 9.5l-5 5',
  mail: 'M3.5 6h17v12h-17zM3.5 6.5 12 13l8.5-6.5',
  tree: 'M12 3 7.5 9H10l-4 5h3l-4 5h14l-4-5h3l-4-5h2.5L12 3ZM12 19v2.5',
  google: 'M20 12.2h-8M20 12.2A8 8 0 1 1 17.6 6.4',
};
function ic(name, cls = '') {
  const d = ICON_PATHS[name] || ICON_PATHS.spark;
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
}
// Icone degli imprevisti e delle notizie: le emoji del testo diventano una famiglia di icone
const EMO_CAT = [
  ['tree', '🎄🎅'],
  ['mic', '🎤📺🎬🎙🗞🎥📱📸📲🖼🎨📖📢📣🗣🗯🪧©💻📜📰'],
  ['chart', '📈📉📊'],
  ['coin', '💼🪙💸💵🔐🎲🔨🍕💰🏦'],
  ['bandage', '🚑🤒🦴🧊🦷🦵🩹🏥🧪💧🥗🧘🏋😴🥽⏰🍔'],
  ['heart', '💍👶🐶❤🧒💛🤲🕊🎗🏠🏫🌱🧓🎁👨💚'],
  ['party', '🎮🛋😂🐭👗👟🥣🏎🍦🖋🦔🪒🧔💇🦸🥸🔢📿📦🏝♟🍝🪑🚀🥂👽👯🧦🎩🤖🦊🪩🎉🎈🪞😾🦁'],
  ['alert', '😤⚔🥊🟥🟨🚪🤦😬👎🦈🥶🔀⚠☠💔❌😕✂'],
  ['trophy', '🏆🏅🥇🎯🔥🏀🏟🔭🎓📚📏🌍🇮✈👑💎⚡🧢🧑⚖🌟⭐🎖'],
  ['deal', '🤝✍🖊📨📋'],
  ['swap', '🔁'],
  ['calendar', '📅'],
  ['check', '✅'],
];
function emoIcon(e) {
  const ch = [...String(e || '')][0] || '';
  for (const [n, set] of EMO_CAT) if (ch && set.includes(ch)) return n;
  return 'spark';
}

/* ===== Ritratti realistici (figurine cromate, scelta dell'utente del 21/12/2026) =====
   Ogni giocatore ha una delle 9 forme di viso (FACE_SHAPES) più piccole differenze sue
   (larghezze, mento, occhi, naso, bocca, orecchie): due giocatori non hanno mai la stessa faccia.
   Il viso nasce dall'id del giocatore (faceOf), così anche i salvataggi vecchi lo hanno senza cambiare nulla;
   se look.face c'è (il gemello) vale quello. Disegno in uno spazio 200×240. */
const FACE_SHAPES = {
  // larghezza zigomi, fronte, mascella, altezza mento, cima della testa, mascella con gli angoli, mento piatto
  square: [35, 35, 17, 157, 48, 1, 0], round: [37, 36, 19, 155, 46, 0, 5], wide: [39, 38, 18, 155, 49, 1, 0],
  heart: [34, 39, 9, 159, 45, 0, 0], oval: [31, 30, 13, 162, 44, 0, 0], pear: [32, 23, 23, 157, 50, 1, 0],
  rect: [32, 32, 18, 165, 41, 1, 0], chubby: [40, 37, 25, 155, 47, 0, 11], long: [27, 27, 10, 167, 40, 0, 0],
};
const FACE_KEYS = Object.keys(FACE_SHAPES);
function hashRnd(seed) { let x = (seed * 2654435761) >>> 0; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
function faceOf(p) {
  const L = (p && p.look) || {};
  if (L.face) return L.face;
  const r = hashRnd(((p && p.id) || 0) * 7919 + 17), j = a => +((r() * 2 - 1) * a).toFixed(1);
  for (let i = 0; i < 3; i++) r();
  return { s: FACE_KEYS[Math.floor(r() * FACE_KEYS.length)], cw: j(2), fw: j(2.5), jw: j(2.5), cy: j(2.5), ty: j(2.5),
    ex: j(1.6), ey: j(1.5), es: j(.5), nw: j(2.5), nl: j(3), mw: j(2.5), lp: j(1), bw: j(.8), ba: j(2), ear: j(1.5), nk: j(3),
    eye: r(), seed: 1 + Math.floor(r() * 3), alt: r() };
}
function hx(h) { const n = parseInt(String(h).replace('#', '').padEnd(6, '0').slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mixC(a, b, t) { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
const dkC = (c, t) => mixC(c, '#000000', t), ltC = (c, t) => mixC(c, '#ffffff', t);
// filtri comuni a tutti i ritratti: una volta sola nella pagina
function rtDefs() {
  if (typeof document === 'undefined' || !document.body || document.getElementById('rt-defs')) return;
  const tex = s => `<filter id="rt-t${s}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="${s}"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.05"/><feComposite in2="SourceGraphic" operator="in"/></filter>`;
  document.body.insertAdjacentHTML('afterbegin', `<svg id="rt-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${tex(1)}${tex(2)}${tex(3)}
    <filter id="rt-c" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="5"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
    <filter id="rt-s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter></defs></svg>`);
}
let RT_N = 0;
const EYE_COLS = ['#3a2416', '#3a2416', '#2b1a10', '#4a2f1c', '#4a6b8a', '#5d7f3a', '#6b5a3a'];
/* Il ritratto: spalle, canotta della squadra, viso con luci e ombre. Restituisce il contenuto e i defs. */
function portraitParts(p, lite) {
  rtDefs();
  const L = (p && p.look) || {}, F = faceOf(p), k = kitOf(p), id = 'rt' + (RT_N++);
  const s = L.skin || '#c68642', h = L.hairColor || '#151210', sh = dkC(s, .32), hi = ltC(s, .22), lip = mixC(dkC(s, .28), '#8a3a3a', .25);
  const base = FACE_SHAPES[F.s] || FACE_SHAPES.square;
  const cw = base[0] + F.cw, fw = base[1] + F.fw, jw = Math.max(7, base[2] + F.jw), cy = base[3] + F.cy, ty = base[4] + F.ty, ang = base[5], cf = base[6];
  const fx = 100 - cw, fx2 = 100 + cw, jx = 100 - jw, jx2 = 100 + jw, f1 = 100 - fw, f2 = 100 + fw;
  const tp = `M${fx},98 C${f1 - 1},${ty + 20} 82,${ty} 100,${ty} C118,${ty} ${f2 + 1},${ty + 20} ${fx2},98`;
  const face = ang ? `${tp} C${fx2 + 1},118 ${fx2},${cy - 28} ${100 + jw + 7},${cy - 13} L${jx2},${cy - 3} Q100,${cy + 1} ${jx},${cy - 3} L${100 - jw - 7},${cy - 13} C${fx},${cy - 28} ${fx - 1},118 ${fx},98Z`
    : `${tp} C${fx2},124 ${fx2 - 3},${cy - 18} ${jx2},${cy - 5} C${100 + cf + 5},${cy + 1} ${100 - cf - 5},${cy + 1} ${jx},${cy - 5} C${fx + 3},${cy - 18} ${fx},124 ${fx},98Z`;
  const w = cw - 32, blur = lite ? '' : ' filter="url(#rt-s)"', tex = lite ? '' : ` filter="url(#rt-t${F.seed || 1})"`, curl = lite ? '' : ' filter="url(#rt-c)"';
  const light = lum(s) > .35, eyeC = light && F.eye > .55 ? EYE_COLS[4 + Math.floor((F.eye - .55) / .15) % 3] : EYE_COLS[Math.floor(F.eye * 4)];
  // senza squadra: maglia da allenamento grigia; al college i colori del college (come la figurina)
  const tm = p && p.team != null && typeof S !== 'undefined' && S && S.teams[p.team];
  const kit = tm ? { main: k.main, trim: k.num, num: k.num } : p && p.school ? { main: '#2f4a8a', trim: '#ffd23f', num: '#ffd23f' } : { main: '#5d6470', trim: '#cfc9b8', num: '#e8e4d8' };
  const defs = `<radialGradient id="${id}f" cx=".38" cy=".35" r=".75"><stop offset="0" stop-color="${hi}"/><stop offset=".55" stop-color="${s}"/><stop offset="1" stop-color="${sh}"/></radialGradient>
   <linearGradient id="${id}n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dkC(s, .45)}"/><stop offset=".5" stop-color="${dkC(s, .15)}"/><stop offset="1" stop-color="${s}"/></linearGradient>
   <radialGradient id="${id}b" cx=".35" cy=".2" r="1"><stop offset="0" stop-color="${hi}"/><stop offset=".5" stop-color="${s}"/><stop offset="1" stop-color="${sh}"/></radialGradient>
   <linearGradient id="${id}j" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${ltC(kit.main, .18)}"/><stop offset=".6" stop-color="${kit.main}"/><stop offset="1" stop-color="${dkC(kit.main, .35)}"/></linearGradient>
   <clipPath id="${id}k"><path d="${face}"/></clipPath>`;
  const nk = 14 + F.nk / 2;
  const body = `<path d="M8,240 C10,205 30,186 62,180 L${100 - nk},170 L${100 + nk},170 L138,180 C170,186 190,205 192,240Z" fill="url(#${id}b)"/>
   <path d="M30,206 C36,196 48,189 60,186" stroke="${hi}" stroke-width="3" fill="none" opacity=".35" stroke-linecap="round"/>
   <path d="M${100 - nk},140 L${100 - nk - 2},178 Q100,190 ${100 + nk + 2},178 L${100 + nk},140Z" fill="url(#${id}n)"/>
   <path d="M90,168 Q100,176 110,168" stroke="${dkC(s, .3)}" stroke-width="1.5" fill="none" opacity=".6"/>`;
  const jersey = `<path d="M52,240 L56,196 C60,188 66,184 72,182 C78,198 122,198 128,182 C134,184 140,188 144,196 L148,240Z" fill="url(#${id}j)"/>
   <path d="M72,182 C78,200 122,200 128,182 M56,196 C60,188 66,184 72,182 M144,196 C140,188 134,184 128,182" stroke="${kit.trim}" stroke-width="5" fill="none"/>
   <path d="M60,200 L62,240 M140,200 L138,240" stroke="${dkC(kit.main, .3)}" stroke-width="2" opacity=".5"/>
   <text x="100" y="236" text-anchor="middle" font-family="BarlowC,Arial Narrow,sans-serif" font-style="italic" font-weight="800" font-size="34" fill="${kit.num}">${p && p.num != null ? p.num : ''}</text>
   <path d="M56,196 L148,240 L52,240Z" fill="#000" opacity=".08"/>`;
  // capelli: quelli di prima diventano più veri (treccine = dreadlock o treccine strette, a caso ma sempre le stesse)
  let hair = L.hair || 'short';
  if (hair === 'braids') hair = F.alt < .5 ? 'dreads' : 'cornrows';
  if (hair === 'short' && light && F.alt > .6) hair = 'wavy';
  let back = '', top = '', hairS = '';
  if (hair === 'afro') back = `<g${curl}><ellipse cx="100" cy="${ty + 24}" rx="${46 + w}" ry="40" fill="${h}"/><ellipse cx="88" cy="${ty + 6}" rx="22" ry="12" fill="${ltC(h, .12)}" opacity=".5"/></g>`;
  if (hair === 'dreads') back = `<g stroke="${h}" stroke-width="7" stroke-linecap="round" fill="none">${[-36, -28, -20, 20, 28, 36].map(x => `<path d="M${100 + x * cw / 34},70 Q${100 + x * 1.12 * cw / 34},120 ${100 + x * 1.05 * cw / 34},${150 + Math.abs(x) / 3}"/>`).join('')}</g>`;
  const cap = `M${fx - 1},92 C${f1 - 3},${ty + 10} 80,${ty - 6} 100,${ty - 6} C120,${ty - 6} ${f2 + 3},${ty + 10} ${fx2 + 1},92 C${fx2 - 4},74 ${fx2 - 12},66 118,64 C106,62 94,62 82,64 C${fx + 12},66 ${fx + 4},74 ${fx - 1},92Z`;
  if (hair === 'buzz') hairS = `<path d="${cap}" fill="${h}" opacity=".9"${tex}/>`;
  if (hair === 'short') hairS = `<path d="M${fx - 2},94 C${f1 - 5},${ty + 4} 80,${ty - 12} 100,${ty - 12} C122,${ty - 12} ${f2 + 5},${ty + 4} ${fx2 + 2},94 C${fx2 - 3},72 ${fx2 - 12},62 118,60 C106,57 94,57 82,60 C${fx + 12},62 ${fx + 3},72 ${fx - 2},94Z" fill="${h}"/>
     <path d="M80,${ty - 6} Q100,${ty - 16} 122,${ty - 6}" stroke="${ltC(h, .25)}" stroke-width="3" fill="none" opacity=".5"${curl}/>`;
  if (hair === 'afro') hairS = `<path d="M${fx - 2},96 C${f1 - 4},${ty + 14} 80,${ty + 2} 100,${ty + 2} C120,${ty + 2} ${f2 + 4},${ty + 14} ${fx2 + 2},96 C${fx2 - 4},74 ${fx2 - 12},64 118,62 C106,59 94,59 82,62 C${fx + 12},64 ${fx + 4},74 ${fx - 2},96Z" fill="${h}"${curl}/>`;
  if (hair === 'dreads') hairS = `<path d="${cap}" fill="${h}"/>${[-24, -12, 0, 12, 24].map(x => `<path d="M${100 + x},${ty} Q${100 + x * 1.1},${ty + 14} ${100 + x * 1.25},${ty + 26}" stroke="${ltC(h, .18)}" stroke-width="2" fill="none"/>`).join('')}`;
  if (hair === 'cornrows') hairS = `<path d="${cap}" fill="${h}"/>${[-22, -11, 0, 11, 22].map(x => `<path d="M${100 + x * .6},${ty - 2} Q${100 + x},${ty + 12} ${100 + x * 1.3},${ty + 26}" stroke="${ltC(h, .3)}" stroke-width="1.4" stroke-dasharray="3 2" fill="none"/>`).join('')}`;
  if (hair === 'wavy') hairS = `<path d="M${fx - 4},100 C${f1 - 8},${ty + 4} 78,${ty - 14} 102,${ty - 12} C128,${ty - 12} ${f2 + 8},${ty + 8} ${fx2 + 3},98 C${fx2 - 2},76 ${fx2 - 6},64 120,58 C110,66 92,64 78,60 C${fx + 6},66 ${fx + 2},80 ${fx - 4},100Z" fill="${h}"/>
     <path d="M80,${ty} Q96,${ty - 8} 116,${ty - 2} M84,${ty + 8} Q100,${ty + 2} 120,${ty + 8}" stroke="${ltC(h, .3)}" stroke-width="2.5" fill="none" opacity=".55"/>`;
  if (hair === 'mohawk') hairS = `<path d="M92,${ty + 4} Q94,${ty - 22} 100,${ty - 26} Q106,${ty - 22} 108,${ty + 4} Q100,${ty} 92,${ty + 4}Z" fill="${h}"${curl}/><path d="${cap}" fill="${h}" opacity=".35"${tex}/>`;
  if (hair === 'bald') hairS = `<ellipse cx="88" cy="${ty + 10}" rx="12" ry="6" fill="#fff" opacity=".28"${blur}/>`;
  if (L.headband) top += `<path d="M${fx - 1},74 Q100,62 ${fx2 + 1},74 L${fx2 + 1},83 Q100,71 ${fx - 1},83Z" fill="#f4f4f4"/><path d="M${fx},78 Q100,67 ${fx2},78" stroke="#000" opacity=".1" stroke-width="2" fill="none"/>`;
  const ears = `<g fill="url(#${id}f)"><ellipse cx="${fx + 1}" cy="110" rx="${7 + F.ear / 3}" ry="${12 + F.ear}"/><ellipse cx="${fx2 - 1}" cy="110" rx="${7 + F.ear / 3}" ry="${12 + F.ear}"/></g>
   <path d="M${fx + 1},104 q-3,6 1,12 M${fx2 - 1},104 q3,6 -1,12" stroke="${sh}" stroke-width="1.6" fill="none"/>`;
  const shade = `<g clip-path="url(#${id}k)">
    <path d="M118,44 C140,60 ${fx2 + 4},110 ${jx2},160 L140,170 L140,40Z" fill="${sh}" opacity="${lite ? .22 : .35}"${blur}/>
    ${lite ? '' : `<ellipse cx="86" cy="80" rx="16" ry="10" fill="${hi}" opacity=".35"${blur}/>
    <path d="M${fx + 4},118 Q80,132 92,130" stroke="${sh}" stroke-width="5" opacity=".25" fill="none"${blur}/>
    <path d="M${fx2 - 4},118 Q120,132 108,130" stroke="${sh}" stroke-width="6" opacity=".35" fill="none"${blur}/>
    <ellipse cx="100" cy="${cy - 1}" rx="${jw + 8}" ry="6" fill="${sh}" opacity=".35"${blur}/>
    <path d="M${fx2 - 2},60 C${fx2 + 4},80 ${fx2 + 2},120 ${jx2 + 2},150" stroke="#a9dcff" stroke-width="4" opacity=".4" fill="none"${blur}/>`}
  </g>`;
  const ey = 104 + F.ey, es = 14 + F.ex, er = 3.6 + F.es / 2;
  const eyes = [100 - es, 100 + es].map((x, i) => {
    const d = i ? 1 : -1;
    return `<path d="M${x - 9},${ey} Q${x},${ey - 6} ${x + 9},${ey} Q${x},${ey + 4} ${x - 9},${ey}Z" fill="#f3ece2"/>
    <circle cx="${x + d * .5}" cy="${ey - .4}" r="${er}" fill="${eyeC}"/><circle cx="${x + d * .5}" cy="${ey - .4}" r="1.7" fill="#0c0806"/>
    <circle cx="${x - 1}" cy="${ey - 1.7}" r=".9" fill="#fff"/>
    <path d="M${x - 9.5},${ey} Q${x},${ey - 6.5} ${x + 9.5},${ey}" stroke="${dkC(s, .6)}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M${x - 7},${ey + 3.5} Q${x},${ey + 5.5} ${x + 7},${ey + 3.5}" stroke="${sh}" stroke-width=".9" fill="none" opacity=".7"/>
    <path d="M${x - 8},${ey - 5} Q${x},${ey - 9} ${x + 8},${ey - 5}" stroke="${sh}" stroke-width="2" fill="none" opacity=".35"/>`;
  }).join('');
  const by = ey - 9, bw = 3.2 + F.bw, ba = F.ba;
  const brows = `<path d="M${100 - es - 11},${by} Q${100 - es - 1},${by - 6 - ba} ${100 - es + 9},${by - 1}" stroke="${h}" stroke-width="${bw}" fill="none" stroke-linecap="round"/>
    <path d="M${100 + es + 11},${by} Q${100 + es + 1},${by - 6 - ba} ${100 + es - 9},${by - 1}" stroke="${h}" stroke-width="${bw}" fill="none" stroke-linecap="round"/>`;
  const nw = F.nw, ny = 126 + F.nl / 2;
  const nose = `<path d="M96,${ey} C95,${ey + 10} 92,${ny - 6} ${91 - nw},${ny}" stroke="${sh}" stroke-width="1.4" fill="none" opacity=".55"/>
    <path d="M104,${ey} C106,${ey + 10} 109,${ny - 5} ${110 + nw},${ny}" stroke="${sh}" stroke-width="2.4" fill="none" opacity=".45"/>
    <path d="M${90 - nw},${ny + 1} Q${92 - nw},${ny + 6} 96,${ny + 5} Q100,${ny + 8} 104,${ny + 5} Q${108 + nw},${ny + 6} ${110 + nw},${ny + 1}" stroke="${dkC(s, .45)}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <ellipse cx="100" cy="${ny - 1}" rx="4" ry="2.5" fill="${hi}" opacity=".45"/>`;
  const my = Math.min(143 + F.nl / 3, cy - 12), mw = 12 + F.mw, lp = F.lp;
  const lips = `<path d="M${100 - mw},${my} Q94,${my - 4 - lp} 100,${my - 2} Q106,${my - 4 - lp} ${100 + mw},${my} Q100,${my + 2} ${100 - mw},${my}Z" fill="${lip}"/>
    <path d="M${100 - mw},${my} Q100,${my + 9 + lp} ${100 + mw},${my} Q100,${my + 3} ${100 - mw},${my}Z" fill="${ltC(lip, .12)}"/>
    <path d="M${100 - mw - 1},${my} Q100,${my + 1.5} ${100 + mw + 1},${my}" stroke="${dkC(lip, .45)}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
  let beard = '';
  const bp = `M${fx + 2},112 C${fx + 4},136 ${jx - 2},${cy - 4} ${jx},${cy - 4} C94,${cy + 5} 106,${cy + 5} ${jx2},${cy - 4} C${jx2 + 2},${cy - 4} ${fx2 - 4},136 ${fx2 - 2},112 C${fx2 - 6},130 118,${my - 5} 112,${my - 7} C106,${my - 9} 94,${my - 9} 88,${my - 7} C82,${my - 5} ${fx + 6},130 ${fx + 2},112Z`;
  const bd = L.beard === 'short' ? (F.alt < .45 ? 'stubble' : 'full') : L.beard;
  if (bd === 'stubble') beard = `<path d="${bp}" fill="${h}" opacity="${lite ? .3 : .55}"${tex}/>`;
  if (bd === 'full') beard = `<path d="${bp}" fill="${h}"${curl}/>`;
  if (bd === 'long') beard = `<path d="${bp.replace(`C94,${cy + 5} 106,${cy + 5}`, `C92,${cy + 26} 108,${cy + 26}`)}" fill="${h}"${curl}/>`;
  if (bd === 'mustache') beard = `<path d="M${100 - mw - 1},${my - 2} Q100,${my - 9} ${100 + mw + 1},${my - 2} Q100,${my - 5} ${100 - mw - 1},${my - 2}Z" fill="${h}"/>`;
  if (bd === 'goatee') beard = `<path d="M90,${my + 5} Q100,${cy + 4} 110,${my + 5} Q100,${my + 11} 90,${my + 5}Z" fill="${h}"${curl}/>`;
  let extra = '';
  if (L.tattoo === 'face') extra += `<g stroke="#1b2a4a" stroke-width="1.3" fill="none" stroke-linecap="round"><path d="M${100 + es + 2},${ey + 10} l2 3 l2 -3 l2 3"/><circle cx="${100 + es + 4}" cy="${ey + 18}" r="1.2" fill="#1b2a4a"/></g>`;
  if (L.glasses === 'sun') extra += `<g fill="#111"><rect x="${100 - es - 11}" y="${ey - 6}" width="22" height="12" rx="4"/><rect x="${100 + es - 11}" y="${ey - 6}" width="22" height="12" rx="4"/></g><path d="M${100 - es + 11},${ey - 2} H${100 + es - 11} M${fx},${ey - 3} h${100 - es - 11 - fx} M${fx2},${ey - 3} h${-(fx2 - (100 + es + 11))}" stroke="#111" stroke-width="2"/>`;
  if (L.glasses === 'goggles') extra += `<path d="M${fx - 2},${ey} H${fx2 + 2}" stroke="#222" stroke-width="4"/><g fill="rgba(170,215,255,.45)" stroke="#e8eef5" stroke-width="2.4"><rect x="${100 - es - 11}" y="${ey - 7}" width="22" height="14" rx="6"/><rect x="${100 + es - 11}" y="${ey - 7}" width="22" height="14" rx="6"/></g>`;
  if (L.mask) extra += `<path d="M${fx + 6},${ey - 8} Q100,${ey - 14} ${fx2 - 6},${ey - 8} L${fx2 - 8},${ny + 4} Q100,${ny + 10} ${fx + 8},${ny + 4}Z" fill="rgba(255,255,255,.25)" stroke="rgba(255,255,255,.85)" stroke-width="2"/>`;
  const chain = L.chain ? `<path d="M80,178 Q100,206 120,178" stroke="#e8c45a" stroke-width="2.5" fill="none"/><circle cx="100" cy="198" r="3.5" fill="#e8c45a"/>` : '';
  const art = `${body}${jersey}${chain}${back}${ears}<path d="${face}" fill="url(#${id}f)"/>${shade}${beard}${eyes}${brows}${nose}${lips}${extra}${hairS}${top}`;
  return { defs, art, id };
}
/* Figurina: ritratto intero (200×240) */
function portraitSVG(p) {
  const r = portraitParts(p, false);
  return `<svg class="rt" viewBox="0 0 200 240" aria-hidden="true"><defs>${r.defs}</defs>${r.art}</svg>`;
}
