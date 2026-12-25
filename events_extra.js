/* Hoop Agent — imprevisti speciali.
   rare: true    → capitano raramente, ma possono cambiare una carriera (in bene o in male).
   college: true → solo per i prospetti al college, prima del Draft.
   {TD} = una squadra della lega che segue il prospetto. */
'use strict';

EVENTS.push(
  /* ===================== RARI: CAMBIANO UNA CARRIERA ===================== */
  { id: 'paternita', rare: true, ico: '⚖️', title: 'Causa di paternità contro {P}',
    text: 'Una donna sostiene che {P} sia il padre di suo figlio e lo ha denunciato. I giornalisti sono già sotto casa sua.', cond: { invented: true, minAge: 21 },
    choices: [
      { label: 'Test del DNA e massima discrezione ($20k)', fx: { cash: -20, odds: [0.5, { rep: 1, mor: 5 }, { hype: -10, rep: -2, mor: -8 }] },
        ok: 'Il test parla chiaro: non è suo. La storia finisce in una riga a pagina 40.',
        ko: 'Il test dice che è suo. E ora lo sanno anche i giornali.' },
      { label: 'Accordo riservato ($150k)', fx: { cash: -150, mor: 4, rep: -1 } },
      { label: 'Riconosca il bambino e se ne prenda cura', fx: { rep: 2, hype: -6, mor: -4, dropSponsor: true }, risk: { p: 0.35, fx: { hype: 15 }, note: 'il pubblico potrebbe apprezzarlo' } },
    ] },
  { id: 'crociato', rare: true, ico: '🦵', title: '{P}: rottura del legamento crociato',
    text: 'Brutta caduta in partita. La diagnosi è la peggiore: stagione finita e carriera a rischio.', cond: { team: true, healthy: true },
    choices: [
      { label: 'Il miglior chirurgo del mondo ($120k)', fx: { cash: -120, inj: 22, ovr: -1, mor: 10 } },
      { label: 'Operazione standard', fx: { inj: 30, ovr: -3 } },
      { label: 'Terapia sperimentale in Germania ($60k)', fx: { cash: -60, odds: [0.4, { inj: 14 }, { inj: 34, ovr: -5 }] },
        ok: 'La terapia ha funzionato: {P} torna ad allenarsi in tempi da record. I medici tedeschi ci scrivono un articolo.',
        ko: 'La terapia non ha funzionato. Dovrà ricominciare da capo, con un\'operazione vera.' },
    ] },
  { id: 'antidoping', rare: true, ico: '🧪', title: '{P} positivo all\'antidoping',
    text: 'Colpa di un integratore contaminato, giura lui. La lega parla di 10 settimane di squalifica.', cond: { invented: true, team: true },
    choices: [
      { label: 'Ricorso con i migliori avvocati ($80k)', fx: { cash: -80, odds: [0.5, { rep: 1, mor: 8 }, { inj: 10, rep: -3, dropSponsor: true }] },
        ok: 'Il laboratorio ha trovato l\'integratore contaminato: squalifica cancellata e scuse ufficiali.',
        ko: 'Ricorso respinto. Squalifica confermata, e uno sponsor ha già tolto le foto di {P} dal sito.',
        koNo: 'Ricorso respinto. Squalifica confermata: {P} guarda le partite dalla tribuna, con il cappellino calato.' },
      { label: 'Accetta la squalifica e chiedi scusa', fx: { inj: 10, rep: -1, hype: -12, mor: -5 } },
    ] },
  { id: 'truffa', rare: true, ico: '💸', title: 'Il consulente finanziario di {P} è sparito',
    text: 'Con lui sono spariti quasi tutti i risparmi di {P}. È disperato e pensa di cambiare tutto, agente compreso.', cond: { ovr: 65, minAge: 21 },
    choices: [
      { label: 'Prestagli i soldi per ripartire ($200k)', fx: { cash: -200, mor: 30, rep: 1 } },
      { label: 'Pagagli gli avvocati ($50k)', fx: { cash: -50, odds: [0.5, { mor: 20 }, { mor: -5 }] },
        ok: 'Gli avvocati hanno ritrovato il consulente su una spiaggia. Parte dei soldi torna a casa.',
        ko: 'Il consulente è sparito di nuovo, insieme ai soldi. {P} apprezza lo sforzo, ma è a terra.' },
      { label: 'Non è affar tuo', fx: { mor: -25 } },
    ] },
  { id: 'erede', rare: true, ico: '👑', title: 'Una leggenda sceglie {P} come erede',
    text: 'Una leggenda del basket dice in TV che {P} è "il suo erede" e lo allenerà per tutta l\'estate.', cond: { young: true, team: true },
    choices: [
      { label: 'Accetta con gratitudine', fx: { ovr: 4, pot: 3, hype: 25, mor: 12 } },
      { label: 'Accetta, ma con le telecamere', fx: { ovr: 3, pot: 2, hype: 35, cash: 80 } },
    ] },
  { id: 'crescita', rare: true, ico: '📏', title: '{P} è cresciuto di 5 centimetri!',
    text: 'A {age} anni ha avuto un ultimo scatto di crescita. I preparatori non credono ai loro occhi.',
    cond: { maxAge: 21 },
    choices: [
      { label: 'Programma di allenamento su misura ($30k)', fx: { cash: -30, ovr: 4, pot: 7, height: 5 } },
      { label: 'Lascia fare alla natura', fx: { ovr: 2, pot: 5, height: 5 } },
    ] },
  { id: 'contratto_vita', rare: true, ico: '💎', title: '{B} offre un contratto a vita a {P}',
    text: 'Un accordo storico: il marchio vuole legarsi a {P} per sempre, come le grandi leggende.', cond: { ovr: 84 },
    choices: [
      { label: 'Firma subito', fx: { sponsor: 4, hype: 20, rep: 3 }, br: 10 },
      { label: 'Fai un\'asta tra i marchi', ask: 'brand', fx: { odds: [0.5, { sponsor: 6, hype: 25, rep: 4 }, { sponsor: 2.5 }] }, br: -5,
        ok: 'Tre marchi si sono sfidati per {P}. Ha vinto {B}, con un\'offerta che nessuno credeva possibile.',
        ko: 'Gli altri marchi si sono tirati indietro e {B} si è offeso. Il contratto resta, ma molto più piccolo.' },
    ] },
  { id: 'olimpiadi', rare: true, ico: '🥇', title: '{P} convocato per le Olimpiadi',
    text: 'La nazionale vuole {P} titolare ai Giochi. Il sogno di una vita, un mese lontano da casa e un\'estate senza vacanze.', cond: { ovr: 78, minAge: 20 },
    choices: [
      { label: 'Vai a prenderti l\'oro', fx: { odds: [0.45, { hype: 30, rep: 5, mor: 15 }, { hype: 10, rep: 1 }] }, risk: { p: 0.12, fx: { inj: 4 }, note: 'infortunio durante il torneo' },
        ok: 'Medaglia d\'oro al collo e inno nazionale: {P} piange come un bambino, e anche tu.',
        ko: 'Eliminati ai quarti. Però {P} è stato il migliore dei suoi, e l\'hanno visto tutti.' },
      { label: 'Rinuncia: estate in palestra', fx: { mor: -6, hype: -5, ovr: 2 } },
    ] },
  { id: 'hollywood', rare: true, celeb: 'actor', ico: '🎬', title: '{P} protagonista a Hollywood',
    text: 'Un grande studio vuole {P} come protagonista di un film sul basket, accanto a {C}.', cond: { ovr: 76 },
    choices: [
      { label: 'Accetta il ruolo', fx: { cash: 180, hype: 30 }, risk: { p: 0.5, fx: { ovr: -1, mor: -5 }, note: 'le riprese potrebbero distrarlo dal campo' } },
      { label: 'Prima il basket', fx: { rep: 1, mor: -3, ovr: 1 } },
    ] },
  { id: 'premio_umanitario', rare: true, ico: '🕊️', title: '{P} premiato per l\'impegno sociale',
    text: 'La lega assegna a {P} il premio per l\'impegno sociale dell\'anno. Con la statuetta arriva anche un assegno, e {P} ti chiede cosa farne.', cond: { team: true, minAge: 22 },
    choices: [
      { label: 'Dona il premio in beneficenza', fx: { rep: 5, hype: 12, mor: 10 } },
      { label: 'Tieni l\'assegno', fx: { cash: 50, rep: 1, hype: 8, mor: 6 } },
    ] },

  /* ===================== COLLEGE: PRIMA DEL DRAFT ===================== */
  { id: 'provino', college: true, ico: '🏟️', title: 'Provino privato con i {TD}',
    text: 'I {TD} vogliono vedere {P} in un allenamento privato prima del Draft. Porte chiuse, tre allenatori con il cronometro e un direttore sportivo che non sorride mai.',
    choices: [
      { label: 'Accetta il provino', fx: { odds: [0.55, { draftBoost: 5, hype: 6 }, { draftBoost: -3 }] },
        ok: 'Al provino ha messo dentro tutto. Il direttore sportivo dei {TD} ha sorriso, per la prima volta in dieci anni.',
        ko: 'Provino storto: due palle perse e un tiro finito in tribuna. I {TD} lo hanno cancellato dalla lista.' },
      { label: 'Rifiuta: vuole tenersi libero', fx: { hype: 2, mor: 3 } },
    ] },
  { id: 'final_four', college: true, ico: '🏀', title: '{P} trascina il college alle Final Four',
    text: 'Torneo universitario da sogno: {P} ha portato il suo college alle Final Four. Gli osservatori parlano solo di lui, e i giornalisti hanno scoperto anche il nome del suo cane.', cond: { ncaa: true },
    choices: [
      { label: 'Lascialo godere il momento', fx: { hype: 15, draftBoost: 3, mor: 8 } },
      { label: 'Interviste ovunque, finché se ne parla', fx: { hype: 25, draftBoost: 4, mor: -3 } },
    ] },
  { id: 'college_infortunio', college: true, ico: '🩹', title: 'Infortunio al college',
    text: '{P} si è fatto male alla spalla in allenamento. Gli osservatori delle squadre fanno finta di niente, ma prendono appunti.',
    choices: [
      { label: 'Visite specialistiche e comunicato ($10k)', fx: { cash: -10, draftBoost: -1 } },
      { label: 'Nascondi tutto', fx: { odds: [0.6, {}, { draftBoost: -6, rep: -1 }] },
        ok: 'Nessuno se n\'è accorto. La spalla guarisce da sola, il segreto resta.',
        ko: 'Un medico ha parlato. Ora tutti sanno della spalla, e anche che l\'avevate nascosta.' },
    ] },
  { id: 'resta_college', college: true, ico: '🎓', title: '{P} pensa di restare un altro anno al college',
    text: 'La famiglia di {P} vuole che si laurei prima di diventare professionista. La madre ha già comprato il vestito per la cerimonia.', cond: { maxAge: 21 },
    choices: [
      { label: 'Convincilo a dichiararsi per il Draft', ask: 'player', fx: { draftBoost: 2, mor: -2 },
        ok: '{P} si dichiara per il Draft. La madre ti saluta con educazione, ma fredda.',
        ko: '{P} ha ascoltato, poi ha scelto la famiglia: resta al college. E non l\'ha presa benissimo.' },
      { label: 'Sostieni la famiglia: resta un anno', fx: { stayCollege: true, mor: 8, pot: 2 } },
    ] },
  { id: 'combine', college: true, ico: '📏', title: '{P} alla Combine',
    text: 'Tre giorni di test davanti a tutte le squadre della lega: salto, velocità, misure e colloqui. Molti prospetti saltano le prove atletiche per non rischiare.', cond: { phases: ['po'] },
    choices: [
      { label: 'Fa tutti i test', fx: { odds: [0.55, { draftBoost: 4, hype: 6 }, { draftBoost: -3, inj: 1 }] },
        ok: 'Salto da record e scatto da velocista: i dirigenti prendono appunti in fretta.',
        ko: 'È inciampato nella prova di velocità e si è stirato. Il video gira, e qualcuno ride.' },
      { label: 'Solo misure e colloqui', fx: { draftBoost: 1 } },
    ] },
  { id: 'colloquio_gm', college: true, ico: '🗣️', title: 'Colloquio con il direttore sportivo dei {TD}',
    text: 'Il direttore sportivo dei {TD} vuole parlare a quattr\'occhi con {P}. Le domande saranno su famiglia, carattere e serate.', cond: { phases: ['po', 'draft'] },
    choices: [
      { label: 'Preparalo con un consulente ($8k)', fx: { cash: -8, draftBoost: 3 } },
      { label: 'Che sia se stesso', fx: { odds: [0.6, { draftBoost: 2, hype: 2 }, { draftBoost: -4, hype: -3 }] },
        ok: 'Sincero, simpatico, con le idee chiare: il direttore sportivo lo ha accompagnato alla porta di persona.',
        ko: 'Alla domanda sulle serate ha risposto «quali, quelle di questa settimana?». Silenzio in sala.' },
    ] },
  { id: 'vecchi_post', college: true, ico: '📱', title: 'Tornano a galla vecchi post di {P}',
    text: 'Qualcuno ha ripescato frasi pesanti che {P} scriveva sui social a 15 anni. I giornali sportivi ne parlano.',
    choices: [
      { label: 'Scuse pubbliche, subito', fx: { draftBoost: -1, rep: 0.5, mor: -3 } },
      { label: 'Silenzio e aspetta che passi', fx: { odds: [0.5, {}, { draftBoost: -5, hype: -6 }] },
        ok: 'La storia si è sgonfiata in due giorni. Internet ha già trovato qualcun altro.',
        ko: 'Il silenzio è sembrato arroganza. Ora i giornali ne parlano ancora di più.' },
    ] },
  { id: 'nil', college: true, ico: '🚗', title: 'Un concessionario vuole {P} in uno spot',
    text: 'Le regole del college ora permettono ai giocatori di guadagnare con la loro immagine. Un concessionario della città offre un contratto.',
    cond: { phases: ['fa', 'reg'], ncaa: true },
    choices: [
      { label: 'Accetta, con la tua commissione', fx: { cash: 4, hype: 5, mor: 4 } },
      { label: 'Rifiuta: prima il basket', fx: { draftBoost: 1, mor: -2 } },
    ] },
  { id: 'trasferimento', college: true, ico: '🔀', title: 'Un college più grande vuole {P}',
    text: 'Un ateneo da prima pagina gli offre un posto da titolare e le partite in TV. Il suo allenatore attuale non la prende bene.', cond: { phases: ['fa'], ncaa: true },
    choices: [
      { label: 'Si trasferisce: più visibilità', fx: { newSchool: true, odds: [0.6, { hype: 8, draftBoost: 3 }, { draftBoost: -2, mor: -6 }] },
        ok: 'Nel college nuovo {P} parte titolare e va in TV ogni sabato.',
        ko: 'Nel college nuovo c\'è già un titolare nel suo ruolo. Prima panchina della sua vita.' },
      { label: 'Resta dov\'è', fx: { mor: 4 } },
    ] },
  { id: 'nuovo_coach', college: true, ico: '📋', title: 'Cambia l\'allenatore di {P}',
    text: 'La sua squadra ha licenziato il coach. Quello nuovo gioca lento e tiene {P} in panchina nei finali.', cond: { phases: ['reg'] },
    choices: [
      { label: 'Chiama il nuovo coach', fx: { odds: [0.5, { mor: 6 }, { mor: -4, draftBoost: -2 }] },
        ok: 'Il nuovo coach ha capito: da stasera {P} gioca anche nei finali.',
        ko: 'Il nuovo coach non ha gradito la telefonata. Ora {P} gioca ancora meno.' },
      { label: 'Digli di far parlare il campo', fx: { odds: [0.5, { draftBoost: 2 }, { draftBoost: -2 }] },
        ok: 'Ha fatto parlare il campo e il campo ha parlato forte: titolare nei finali.',
        ko: 'Il campo ha parlato poco. Il coach non ha cambiato idea.' },
    ] },
  { id: 'partitona_tv', college: true, ico: '📺', title: '{P} contro il numero uno del Draft',
    text: 'Sabato in diretta nazionale c\'è la sfida con il prospetto più atteso del paese. Tutti i dirigenti saranno davanti alla TV.', cond: { phases: ['reg'] },
    choices: [
      { label: 'Caricalo: è la sua occasione', fx: { odds: [0.45, { draftBoost: 5, hype: 10 }, { draftBoost: -3, hype: -2 }] },
        ok: 'Ha dominato la sfida in diretta nazionale. Tutti i dirigenti hanno cerchiato il suo nome.',
        ko: 'Troppo carico: falli, tiri forzati e un tecnico. Il numero uno ha vinto la sfida.' },
      { label: 'Digli di giocare tranquillo', fx: { draftBoost: 1 } },
    ] },
  { id: 'antidoping_college', college: true, ico: '🧪', title: '{P} positivo a un controllo',
    text: 'Positivo alla cannabis in un controllo a sorpresa: tre partite di squalifica. La notizia è già uscita.', cond: { phases: ['reg'], invented: true, minAge: 19 },
    choices: [
      { label: 'Scuse e programma di recupero', fx: { draftBoost: -2, rep: -0.5, mor: -3 } },
      { label: 'Contesta il test', fx: { odds: [0.3, { draftBoost: 1 }, { draftBoost: -6, rep: -1 }] },
        ok: 'Il controllo era sbagliato: test annullato e scuse del college.',
        ko: 'Il secondo test conferma il primo. Contestarlo è sembrato peggio della positività.' },
    ] },
  { id: 'booster', college: true, ico: '💸', title: 'Un tifoso ricco offre soldi a {P}',
    text: 'Un sostenitore del college gli ha offerto una macchina "in prestito". È vietato, e se si viene a sapere sono guai per tutti.', cond: { ncaa: true },
    choices: [
      { label: 'Fagli rifiutare e avvisa l\'università', fx: { rep: 1, draftBoost: 1, mor: -4 } },
      { label: 'Fai finta di non sapere niente', fx: { mor: 8, odds: [0.75, {}, { draftBoost: -6, rep: -2 }] },
        ok: 'Nessuno se n\'è accorto. {P} gira in città con la macchina «in prestito» e un sorriso enorme.',
        ko: 'L\'università ha scoperto tutto. Macchina restituita, giornalisti sotto il dormitorio e dirigenti che storcono il naso.' },
    ] },
  { id: 'apertura_alare', college: true, ico: '📏', title: 'Le misure di {P} sorprendono tutti',
    text: 'Alla Combine misurano un\'apertura di braccia di 8 centimetri più lunga della sua altezza. Alcune squadre lo rivalutano.', cond: { phases: ['po'] },
    choices: [
      { label: 'Fai girare il video della misurazione', fx: { draftBoost: 3, hype: 5 } },
      { label: 'Fallo misurare di nuovo davanti ai dirigenti', fx: { odds: [0.6, { draftBoost: 5 }, { draftBoost: 1, mor: -3 }] },
        ok: 'Seconda misurazione, stesso risultato: i dirigenti guardano le sue braccia come un\'opera d\'arte.',
        ko: 'Alla seconda misurazione era rigido e ha perso tre centimetri. Il metro non mente, ma a volte esagera.' },
    ] },
  { id: 'mock_draft', college: true, ico: '📊', title: '{P} nelle previsioni del Draft',
    text: 'Un famoso esperto mette {P} tra i primi 10 della sua lista per il Draft. Un altro esperto, famoso uguale, dice di no. Litigano in TV da tre giorni.',
    choices: [
      { label: 'Fai girare la notizia', fx: { hype: 8, draftBoost: 2 } },
      { label: 'Tieni un profilo basso', fx: { mor: 2 } },
    ] },
  { id: 'esami', college: true, ico: '📚', title: 'Esami di fine semestre',
    text: 'Se {P} non passa gli esami di fine semestre, il college lo esclude dalle partite per un mese. La materia è statistica: conosce a memoria le sue percentuali al tiro, ma non sa cos\'è una media.', cond: { ncaa: true },
    choices: [
      { label: 'Paga un tutor ($5k)', fx: { cash: -5, mor: 3 } },
      { label: 'Ce la farà da solo', fx: { odds: [0.6, { mor: 4 }, { draftBoost: -3, mor: -5 }] },
        ok: 'Ha passato l\'esame con un voto che non dice a nessuno, ma l\'ha passato.',
        ko: 'Bocciato. Un mese a guardare le partite dalla tribuna, con il libro in mano.' },
    ] },
);

// Imprevisti "normali" che hanno senso anche per un ragazzo al college
const COLLEGE_OK = new Set(['tiktok', 'meme', 'tatuaggio_faccia', 'capelli_colore', 'cresta', 'rasato', 'treccine', 'fascia',
  'cane', 'scacchi', 'cucina', 'fan_tatuaggio', 'bambino', 'hater', 'hackerato', 'fake_news', 'gemello', 'alieni',
  'superstizione', 'robot', 'dieta', 'sonno', 'yoga', 'scuola', 'abbigliamento', 'baffi', 'catena', 'paparazzi', 'podcast']);

// Età minime perché un imprevisto sia credibile
const AGE_RULES = { matrimonio: 23, figlio: 22, immobili: 21, auto: 21, pizzeria: 22, autobiografia: 25, fondazione: 23,
  ambiente: 21, asta: 21, documentario: 21, capitano: 22, mentore: 0, cripto: 20, app: 20 };
for (const [id, a] of Object.entries(AGE_RULES)) {
  const e = EVENTS.find(x => x.id === id);
  if (e && a) e.cond = { ...(e.cond || {}), minAge: a };
}
// In cima tira vento: un'agenzia rivale punta un tuo campione con il contratto in scadenza.
// manual: true → non esce a caso, lo lancia il gioco (rivalAssaultWeek in game.js) quando sei tra le agenzie più forti.
EVENTS.push({ id: 'assalto', manual: true, ico: '🦈', title: '{R} punta {P}',
  text: 'Sei l\'agenzia da battere e {R} lo sa: ha invitato {P} sul suo yacht e gli ha promesso una commissione da saldo. Il suo contratto scade a fine stagione e lui ci sta pensando.',
  choices: [
    { label: 'Abbassagli la commissione di mezzo punto', fx: { comm: -0.5, mor: 15 } },
    { label: 'Bonus fedeltà', ask: 'player', fx: { cash: -150, scale: true, odds: [0.75, { mor: 15 }, { leave: true }] },
      ok: '{P} ha incassato il bonus e ti ha abbracciato. {R} si è tenuta lo yacht.',
      ko: '{P} ha preso il bonus e poi ha firmato con {R}. Lo yacht era davvero bello, a quanto pare.' },
    { label: 'Fidati di lui', ask: 'player', fx: { odds: [0.45, { mor: 5 }, { leave: true }] },
      ok: '{P} è tornato dallo yacht abbronzato: «Tranquillo, resto con te».',
      ko: '{P} è sceso dallo yacht con un contratto firmato. Non con te.' },
  ] });

// Imprevisti che hanno senso solo per chi gioca in una squadra
for (const id of ['vacanza', 'trasferta', 'immobili', 'allenamento_estivo', 'gara_schiacciate', 'tiro_da_tre', 'gara_skill', 'copertina']) {
  const e = EVENTS.find(x => x.id === id);
  if (e) e.cond = { ...(e.cond || {}), team: true };
}

/* ===================== NATALE =====================
   manual: true → li lancia il gioco nella settimana di Natale (xmasWeek in game.js), mai a caso.
   I primi tre sono dello sponsor, per chi gioca il 25: xmas è la quota del compenso (data.fee, lo calcola il gioco).
   Gli altri quattro valgono per tutti, anche in Europa. */
const XMAS_CHOICES = (no, ok, ko) => [
  { label: 'Firma', br: 5, fx: { xmas: 1, hype: 4, mor: -3 } },
  { label: 'Chiedi di più', ask: 'brand', br: -3, fx: { odds: [0.55, { xmas: 1.7, hype: 4, mor: -3 }, { mor: -2 }] }, ok, ko },
  { label: no, br: -3, fx: { mor: 6, rep: 0.3 } },
];
EVENTS.push(
  { id: 'natale_scarpe', manual: true, ico: '🎄', title: '{B} vuole {P} sotto l\'albero', cond: { lg: true },
    text: '{P} gioca il giorno di Natale e {B} gli ha preparato delle scarpe rosse e verdi, con i campanelli veri. Vuole anche un pomeriggio di foto, proprio la Vigilia. Se poi fa una gran partita, c\'è un premio in più.',
    choices: XMAS_CHOICES('No: la Vigilia è della famiglia',
      '{B} ha pagato senza fiatare e ha aggiunto un campanello per scarpa.',
      '{B} ha dato le scarpe a un altro. {P} le ha viste in vetrina e ha sospirato.') },
  { id: 'natale_spot', manual: true, ico: '🎄', title: 'Lo spot di Natale di {B}', cond: { lg: true },
    text: '{B} vuole {P} nello spot che andrà in onda durante la sua partita del 25: scende dal camino con il pallone in mano e resta incastrato. Si gira la Vigilia. Se poi fa una gran partita, c\'è un premio in più.',
    choices: XMAS_CHOICES('No: la Vigilia si sta a casa',
      '{B} ha alzato la cifra e allargato il camino.',
      '{B} ha preso un attore più basso, che dal camino ci passa.') },
  { id: 'natale_canzone', manual: true, ico: '🎄', title: '{B} fa cantare {P}', cond: { lg: true },
    text: '{B} vuole che {P} canti "Jingle Bells" in una pubblicità da mandare in onda prima della sua partita di Natale. Lui è convinto di essere intonato. Se poi fa una gran partita, c\'è un premio in più.',
    choices: XMAS_CHOICES('No: canti solo in famiglia',
      '{B} ha pagato di più. Il fonico ha chiesto l\'aumento anche lui.',
      '{B} ha sentito il provino e ha scelto un coro di bambini.') },
  { id: 'natale_babbo', manual: true, ico: '🎅', title: 'Babbo Natale in allenamento', cond: { play: true },
    text: '{P} si è presentato in palestra vestito da Babbo Natale, barba compresa, e non vuole cambiarsi. Al fischio del coach ha risposto "oh oh oh".',
    choices: [
      { label: 'Portalo così dai bambini in ospedale, con i regali ($8k)', tr: -2, fx: { cash: -8, rep: 0.5, hype: 5 } },
      { label: 'Digli di cambiarsi subito', tr: 4, fx: { mor: -3 } },
      { label: 'Fagli distribuire i regali ai compagni', fx: { odds: [0.6, { mor: 5, hype: 3 }, { mor: -2, hype: -2 }] },
        ok: 'Regali azzeccati e foto di gruppo: per un giorno anche il coach ha sorriso.',
        ko: 'Ha regalato a tutti la sua autobiografia. Che non ha ancora scritto: erano quaderni.' },
    ] },
  { id: 'natale_aereo', manual: true, ico: '🎅', title: '{P} ha perso l\'aereo per il cenone', cond: { team: true, healthy: true },
    text: '{P} doveva tornare a casa per la Vigilia, ma era puntualissimo nell\'aeroporto sbagliato. Sua madre ha già chiamato te.',
    choices: [
      { label: 'Trovagli un volo privato ($20k)', fx: { cash: -20, mor: 9 } },
      { label: 'Invitalo a cena da te', fx: { odds: [0.65, { mor: 6 }, { mor: -3 }] },
        ok: 'Ha mangiato per quattro e ha insegnato a tua zia il passo e tiro.',
        ko: 'Tua zia gli ha chiesto per tre ore quando si trova un lavoro vero.' },
      { label: 'Videochiamata con tutta la famiglia', fx: { mor: -2, hype: 4 } },
    ] },
  { id: 'natale_regalo', manual: true, ico: '🎅', title: 'Il regalo per il coach', cond: { play: true },
    text: 'Nello spogliatoio si fanno i regali a sorteggio e {P} ha pescato il coach. Ha già incartato un libro: "Allenare per principianti".',
    choices: [
      { label: 'Lascialo fare', fx: { odds: [0.5, { hype: 8, mor: 4 }, { mor: -3, tr: -6 }] },
        ok: 'Il coach ha riso fino alle lacrime e lo ha letto ad alta voce a tutta la squadra.',
        ko: 'Il coach ha ringraziato, ha messo il libro in borsa e ha raddoppiato gli scatti.' },
      { label: 'Compra tu un regalo serio ($4k)', fx: { cash: -4, tr: 5 } },
      { label: 'Fagli scambiare il bigliettino con un compagno', fx: { mor: 2 } },
    ] },
  { id: 'natale_maglione', manual: true, ico: '🎅', title: 'Il maglione della nonna', cond: { play: true },
    text: 'La nonna di {P} gli ha fatto un maglione con una renna che si illumina. Lui vuole entrarci al palazzetto, davanti a tutti i fotografi.',
    choices: [
      { label: 'Che entri a testa alta', fx: { odds: [0.6, { hype: 9, mor: 2 }, { hype: -4, mor: 2 }] },
        ok: 'La foto con la renna accesa ha fatto il giro del mondo. La nonna ha chiesto i diritti.',
        ko: 'La renna è andata in cortocircuito nel tunnel. I fotografi erano prontissimi.' },
      { label: 'Meglio un abito elegante', tr: 2, fx: { mor: -3, rep: 0.4 } },
      { label: 'Metti in vendita i maglioni ($10k)', fx: { cash: -10, odds: [0.55, { cash: 30, hype: 3 }, { mor: -2 }] },
        ok: 'Esauriti in due giorni. La nonna adesso ha dodici dipendenti.',
        ko: 'Ne avete venduti nove, tutti a parenti.' },
    ] },
);
