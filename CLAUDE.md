# Hoop Agent — istruzioni per continuare lo sviluppo

Claude Code legge questo file da solo all'inizio di ogni sessione su questo progetto. Tienilo aggiornato quando cambia qualcosa di importante.

## Il progetto in breve
- **Hoop Agent** è un gioco manageriale a turni, in italiano: sei il procuratore di giocatori di basket in una lega americana parodia.
- **Tecnologia:** HTML, CSS e JavaScript semplici, senza framework e senza build. Si installa sul telefono come app (PWA).
- **Proprietario:** l'utente parla italiano e non è un programmatore. Rispondigli in italiano, in modo semplice, senza gergo tecnico. Prima di chiudere un lavoro, provalo: ogni volta che è possibile mostragli screenshot e risultati dei test.
- **Obiettivo finale:** pubblicarlo su App Store e Google Play. La fase attuale è il test con persone vere (vedi "Cose da fare").

## Memoria delle chat precedenti (chatmap)
- Tutte le richieste dell'utente dall'inizio del progetto, con le sue regole e preferenze, le cose rimaste da fare e i temi, stanno in una mappa. **La mappa è privata** (scelta dell'utente, 01/12/2026): non sta nel repository, che è pubblico, ma in una pagina privata del suo account Claude, https://claude.ai/artifact/5rzEzL6G39Y425umv8YHuv.
- **Prima di tutto scaricala**: strumento Artifact, `action: read`, quell'url e `path: mappa.json`; poi `python3 .claude/skills/chatmap/scripts/chatmap.py privata --importa <file scaricato>`. Finisce in `.claude/chatmap/`, che git ignora. Poi leggi `.claude/chatmap/CHAT_MAP.md`: costa pochi token, la chat originale non c'è più.
- Per i dettagli usa `python3 .claude/skills/chatmap/scripts/chatmap.py query "parole"` (oppure `explain R052`, `explain D16`, `path A B`). Non chiedere all'utente di ripetere cose che sono nella mappa.
- Come funziona: skill `chatmap` (`.claude/skills/chatmap/SKILL.md`). Gli hook in `.claude/settings.json` aggiornano la mappa prima di ogni compattazione e all'avvio ricordano come scaricarla. L'indirizzo della pagina privata sta in `.claude/chatmap.json`.

## Dove sta e come si pubblica
- **Progetto:** GitHub `parisottotanara-dev/hoop-Agent`, pubblico. Prima si chiamava `Agente-nba`.
- **Sito:** https://parisottotanara-dev.github.io/hoop-Agent/ (GitHub Pages).
- **Ramo:** il sito viene pubblicato dal ramo `claude/nba-agent-game-6bdwpp`, l'unico e quello predefinito. Ogni push su quel ramo va online da solo in circa un minuto. Lavora e fai push su quel ramo.
- **Nomi:** non rinominare il progetto né il ramo senza dirlo all'utente. Cambierebbe l'indirizzo, e chi ha installato l'app la perderebbe.
- **Copia nella chat:** c'è anche una copia privata dentro claude.ai, https://claude.ai/artifact/HK9QifuLeLSMqDC6nJ3BWB, solo per l'utente, con il salvataggio nel suo account Claude.
  - Per aggiornarla: `python3 tools/build_artifact.py /percorso/hoop-agent.html`, poi pubblica con lo strumento Artifact passando quell'URL come `url`.
  - Ai tester si dà sempre il link del sito, non questo.

## File principali
| File | Cosa contiene |
|---|---|
| `index.html` | Pagina, ordine degli script, registrazione del service worker, contatore GoatCounter |
| `style.css` | Tutto lo stile. In fondo c'è il tema "album di figurine anni '90" scelto dall'utente: fondo verde acqua, fascia viola, caselle color crema con bordo d'inchiostro e ombra piena, figurine dei giocatori |
| `fonts/` | I caratteri Barlow e Barlow Condensed (licenza libera), anche nella lista `APP` di `sw.js`; `tools/build_artifact.py` li mette dentro la copia nella chat |
| `names.js` | Squadre, sponsor, celebrità e star parodia (`STARS`, `CELEBS`, `TEAMS`…), più `RENAMED`, la mappa dei nomi cambiati |
| `nations.js` | Nazionalità: nomi, città, frasi sulle origini (`NATIONS`, `STAR_NAT`, `CLUB_NAT`) |
| `events.js`, `events_extra.js` | Gli oltre 110 imprevisti, compresi quelli rari e quelli dei prospetti |
| `traits.js` | Caratteri dei giocatori, storie, imprevisti legati al carattere |
| `tuning.js` | Frequenze degli imprevisti |
| `records_data.js` | Record reali di partenza e leggende |
| `art.js` | Grafica in SVG: avatar, illustrazione della Home, icone (`ic(nome)`) |
| `game.js` | Tutta la logica e l'interfaccia (oggetto `UI`, tutorial `Tutorial`) |
| `sw.js` | Service worker: prima la rete, poi la copia salvata; l'app si aggiorna da sola |
| `manifest.webmanifest`, `icons/` | Nome e icone dell'app |
| `tools/` | Test e simulazioni (vedi sotto) |
| `.claude/chatmap/` | Copia di lavoro della mappa privata delle chat (`CHAT_MAP.md`, `graph.json`, `notes.json`, `graph.html`). Git la ignora: non va mai nel repository |
| `.claude/chatmap.json` | Nome del progetto e indirizzo della pagina privata con la mappa |
| `.claude/skills/chatmap/` | La skill che costruisce e interroga la mappa (sul modello di graphify) |
| `.claude/skills/grill-me/` | La skill "grill me": domande una alla volta, ognuna con una risposta consigliata, finché la richiesta è chiara; poi un riepilogo da confermare prima di lavorare |
| `.claude/settings.json` | Hook: aggiornano la mappa prima della compattazione e all'avvio ricordano come scaricarla |

**Ordine degli script** in `index.html` e in `tools/build_artifact.py`: names, nations, events, events_extra, traits, tuning, records_data, art, game. Se aggiungi un file JS, mettilo in tutti e due i posti e anche nella lista `APP` di `sw.js`.

## Regole da rispettare sempre
0. **Prima di ogni push aggiorna la mappa della chat e ripubblicala nella pagina privata**: `chatmap.py update`, poi `digest` e le note delle richieste nuove con `annotate` (vedi la skill `chatmap`), poi `chatmap.py privata --esporta` e pubblica con lo strumento Artifact come dice, sullo stesso url. **Mai fare il commit di `.claude/chatmap/`**: il repository è pubblico e l'utente vuole la mappa privata. Se non la ripubblichi, quello che l'utente ha chiesto in questa sessione si perde quando il container viene chiuso.
1. **Ad ogni rilascio** cambia il numero di `CACHE` in `sw.js` (ora `hoop-agent-v53`), così i telefoni scaricano la versione nuova.
2. **I salvataggi vecchi devono continuare a funzionare.**
   - Lo stato è l'oggetto globale `S`, salvato in localStorage con la chiave `SAVE_KEY = 'superAgenteNBA.save.v2'`. Non cambiare la chiave.
   - Ogni campo nuovo va gestito anche quando manca, nella riga `if (S) { ... }` in fondo a `game.js` e/o con valori predefiniti (`|| 0`).
   - Lo verifica `tools/test_phases.js` con il "salvataggio vecchio".
3. **Niente spiegazioni tecniche dentro il gioco.**
   - Il giocatore deve sapere come si gioca, non come funziona il motore. Niente frasi del tipo "+3% di probabilità" o "se ha 4 punti in più ruba minuti". Le cose si raccontano come nella realtà.
   - Eccezioni volute dall'utente: le **probabilità** e gli **effetti** delle scelte negli imprevisti, nell'incontro con un giocatore e nei consigli alle squadre restano in numeri.
4. **Scrivi come una persona, non come un'IA.**
   - Niente elenchi con emoji e grassetti a inizio riga, niente lineette lunghe (—), niente frasi a effetto vuote.
   - Il tono del gioco è ironico e scanzonato, ma i testi di presentazione devono far venire voglia di giocare e parlare del cuore del gioco: scoprire talenti, trattare, creare campioni.
5. **Niente emoji come icone nell'interfaccia.** Usa le icone SVG di `art.js` (`ic('nome')`). La funzione `deEmo()` toglie le emoji rimaste nei testi.
6. **Telefono prima di tutto.**
   - Tutto deve stare nello schermo di un iPhone SE (320 px) e di un iPhone 15. Lo controlla `tools/test_overflow.js`.
   - Lo zoom è disattivato. I campi di testo devono avere almeno 16 px, altrimenti iPhone ingrandisce da solo.
7. **Le cifre** si inseriscono con i pulsanti − e + oppure scrivendole a mano. Usa la funzione `stepper()`.
8. **Nomi parodia** con giochi di parole veri, non "aggiungi una o" (es. Wilt Ciambellano, Kyrie Eleison, Jalen Brunchson). Le celebrità non devono mai comparire negli imprevisti insieme a se stesse.

## Grafica (scelta dall'utente il 02/12/2026, sostituisce i riquadri del 24/11)
- **Album di figurine anni '90**, perché la grafica di prima "si vedeva che era fatta da Claude". Colori: fondo verde acqua `#13878a`, fascia viola `#4b2c83` con bordo acqua, caselle crema `#fbecc6` con bordo d'inchiostro e ombra piena, pulsante principale arancio-rosso. Niente nero e arancione, niente bianco e blu. Caratteri: Barlow Condensed corsivo per titoli e nomi, Barlow per il testo.
- **Caselle prima, poi figurine**: Mercato, Clienti, Lega e Staff mostrano poche caselle per tema (`UI.caselle`, `UI.casella`); toccandone una si apre la sua schermata con il tasto per tornare (`UI.sub[scheda]`, `UI.open(scheda, chiave)`, `UI.backBar`). Toccare una scheda in basso torna sempre alle caselle (`UI.go`). Le classifiche restano tabelle; playoff e Draft hanno la stessa organizzazione di prima.
- **Figurine** (`UI.figura`, `UI.figure` con "Mostra altri"): bordo con i due colori della squadra; dentro, colore e bollino seguono la valutazione (`rarity`: bronzo <60, argento 60-69, oro 70-77, smeraldo 78-83, rubino 84-88, diamante 89-93, opale 94+). Nel bollino solo il numero, mai la scritta. Prospetti non osservati: bollino a righe con la stima (~). Osserva, Coltiva e Proponi stanno nella scheda del giocatore.
- **Cosa fare ora** in Home (`UI.nextMove`) e **pallini** con il numero sulle caselle e sulle schede in basso dove c'è qualcosa da fare.
- **Poche informazioni per pagina** resta la regola: il resto va dietro caselle o pulsanti. Per i grandi cambi di grafica prima si mandano anteprime e l'utente sceglie.

## Come provare le modifiche
Servono Node e Playwright (`require('playwright')`). Ogni script si lancia da solo, per esempio `node tools/test_phases.js`.
- `tools/test_phases.js`: apre tutte le schermate per 2 stagioni e carica un salvataggio vecchio. **Da lanciare sempre.**
- `tools/test_tutorial.js [telefono]`: ogni passo del tutorial e delle missioni deve indicare qualcosa di visibile, senza che il fumetto lo copra. Da provare anche con "iPhone SE".
- `tools/test_novita.js`: novità che si sbloccano, prima stagione (esplosione del ragazzo, colpo di scena, sfida facile), Mercato con i lucchetti in fondo, riga delle spese nello Staff, consiglio che vale una volta, assalto dei rivali, traguardi da leggenda, Hall of Fame e record, salvataggio vecchio con tutto visibile.
- `tools/test_overflow.js`: nessuna schermata deve uscire dai bordi.
- `tools/test_save.js`: esporta e reimporta il salvataggio.
- `tools/test_trade.js`: lista delle squadre con i bisogni, proposta di scambio, rose aggiornate e giudizio dopo 8 settimane.
- `tools/test_scelte.js`: scambio a pacchetto con scelte al Draft, scelta usata da chi la possiede, scambi tra squadre da sole.
- `tools/test_svincolati.js`: sondaggio di 5 squadre, giudizio del giocatore, affondo, firma, mercato aperto nelle prime settimane di stagione.
- `tools/test_playoff.js`: tabellone, partita in diretta (il risultato della telecronaca deve tornare con il tabellino), simulazioni e campioni.
- `tools/audit.js 50`: simula 50 stagioni e controlla che la lega resti sana (stipendi, rose, talento, promesse mantenibili). **Da lanciare dopo ogni cambio di bilanciamento.**
- `tools/exploit.js 12 [strategia]`: 11 bot con strategie diverse (camp, accademia, prestiti, bluff, avidità, investimenti, spendaccione…) cercano meccaniche troppo forti. I risultati cambiano molto da una partita all'altra: guarda le tendenze, non il singolo numero.
- `tools/simula.js <profilo> [partite] [stagioni] [file.json]`: tante partite con un tipo di giocatore. I profili sono `principiante` (segue "Cosa fare ora"), `impaziente` (compra subito tutto lo staff) ed `esperto`, più 13 cercatori di trucchi (affondo, sondaggio, scambi, camp, accademia, prestiti, avido, bonus, bluff, consigli, quote, imprevisti, lusso).
  - Misura quando arriva il primo cliente da 80, 85 e 90+, i fallimenti, cassa e reputazione per stagione, le settimane senza niente da fare, i momenti forti, da dove arrivano soldi e reputazione.
  - Non disegna la pagina e non salva a ogni settimana: 20 stagioni durano 10-20 secondi. Per tante partite lancia più processi in parallelo, con 4 alla volta.
- `tools/semplicita.js [file.json] [telefono]`: misura la semplicità.
  - Conta i tocchi veri per le azioni principali, i pulsanti e le parole di ogni schermata e le cose nuove da capire nelle prime 3 settimane.
  - Controlla che il fumetto di Gigi non copra il pulsante da toccare. Da provare con "iPhone SE" e "iPhone 15".

## Sistemi principali (per orientarsi in `game.js`)
- **Novità che si sbloccano** (proposta 2 del collaudo, scelta dell'utente del 04/12/2026): si parte con l'essenziale e il resto arriva strada facendo (`UNLOCKS`, `unl(k)`, `S.unl`, `checkUnlocks` a fine settimana, `seasonsDone`). Coach Gigi presenta ogni novità con due righe in una casella in Home sopra "Cosa fare ora" (`UI.unlCard`, `S.unlNew`, "Ho capito" con `UI.unlSeen`). Ordine: scambi dalla 3ª settimana di stagione (o se un cliente chiede di essere ceduto); asta, affondo, camp e "Cura e immagine" alla seconda Free Agency; promesse e incontro di lusso all'inizio della seconda stagione; sede a reputazione 20, informatore a 25, centro di allenamento a 40, accademia a 45; investimenti con $1,5M in cassa o dopo 3 stagioni; traguardi da leggenda a reputazione 60 o dopo 6 stagioni; assalti dei rivali quando sei tra le prime due agenzie o a reputazione 80. Si nasconde solo l'interfaccia, i meccanismi restano. I salvataggi senza `S.unl` vedono tutto. Le missioni non parlano più di promesse, asta e affondo.
- **Prima stagione con più emozioni** (`S.first`): a metà stagione (settimana 8) il ragazzo con cui si comincia esplode di qualche punto con la festa "è cresciuto!" (`firstBoom`); un colpo di scena è garantito entro la 9ª settimana (`S.first.rareAt` in `genWeeklyEvents`); una delle tre sfide è facile, trovare il primo sponsor, con premio speciale (`CHAL_BIG`, `c.big`) e "Cosa fare ora" la suggerisce.
- **In cima tira vento** (`rivalAssaultWeek`): se sei tra le prime due agenzie o hai reputazione 80, le rivali puntano i tuoi clienti da 80+ con il contratto in scadenza. Arriva l'imprevisto `assalto` (in `events_extra.js`, `manual: true`, non esce a caso): abbassare la commissione di mezzo punto, bonus fedeltà che costa in base alla fama (`scale: true` nel costo) o fidarsi. Uno a settimana, al massimo uno a stagione per cliente (`p.assault`).
- **Traguardi da leggenda e storia dell'agenzia** (`LONG_GOALS`, `ag()` in `S.ag`): Hall of Fame dell'agenzia per chi si ritira da tuo cliente con almeno 3 All-Star, un MVP o 2 titoli (`hofCheck`), dinastia (cliente campione tre stagioni di fila), 5 All-Star nella stessa stagione, 10 clienti da 85+, $10M in una stagione, 3 MVP, 5 titoli, 5 nella Hall of Fame. Record dell'agenzia festeggiati a fine stagione dalla 4ª in poi (`agRecords`, `AG_RECORDS`). Tutto nel riquadro Obiettivi; titoli nuovi Re delle dinastie e Casa dei campioni.
- **Tutorial e missioni di Coach Gigi:** il tutorial (`Tutorial.steps`) è di 7 passi brevi; finito, partono due missioni guidate nella partita vera (`Mission`): "Firma il primo cliente" (Mercato, Svincolati, figurina, Proponi, incontro, trattativa) e "Trova una squadra" (Clienti, Senza squadra, figurina, Cerca squadra, sondaggio, offerte, Accetta). Durante una missione si tocca solo quello che indica Gigi (`Mission.guard`), c'è sempre "Salta la missione"; la prima firma è garantita (`missionEasy`, in `startTalk` e `talkOffer`). Solo la prima volta è vera: rifatte dal pulsante ? sono un ripasso (`Mission.practice`) e alla fine la partita torna com'era, così non si prendono giocatori gratis. `tools/test_tutorial.js` le percorre tutte come un giocatore. Il fumetto va dove c'è spazio e, se copre il pulsante, la pagina scorre quel tanto che basta (`Mission.unhide`); sui telefoni piccoli è più compatto (CSS `max-width: 340px`).
- **Stagione:** free agency (3 settimane), stagione regolare (20), playoff, Draft. Ogni "Avanza" è una settimana con 4 partite.
- **Classifiche:** conference Est e Ovest (`EAST`, `confOf`, `confStandings`, `confRank`) e power ranking (`powerScore`, `powerSnapshot` salva la posizione della settimana prima). `t.last` tiene le ultime 10 partite.
- **Playoff:** sono l'evento finale e si giocano nella loro schermata (`UI.openPlayoffs`). Play-in (7ª-10ª), poi serie al meglio delle 7 con fattore campo. Lo stato sta in `S.po` (serie, teste di serie, statistiche, campioni, MVP delle Finali). Si può guardare una partita in diretta con telecronaca (`UI.poWatch`, `playByPlay`), simulare la giornata, il turno o saltare fino al campione (`UI.poSim`). Gare 7 evidenziate, record dei playoff in `S.records.po` (`poRecGame`). Premi e reputazione a fine playoff in `poFinish`. Nei test e nei bot `UI.autoPo = true` fa simulare i playoff senza schermata.
- **Soldi:** le commissioni sugli stipendi sono divise su tutte le 25 settimane dell'anno (`weeklyComm`, `TURNS_PER_YEAR`), anche quelle di mercato: d'estate non si va in rosso come se non si avessero giocatori (scelta dell'utente del 02/12/2026). Gli sponsor arrivano tutto l'anno e all'agente ne va il 30% (`SPONSOR_CUT`, era il 15%: scelta dell'utente del 04/12/2026). In Home si mostra quanto entra questa settimana. Nello Staff, sotto ogni reparto, una riga dice quanto spenderesti e incasseresti a settimana dopo l'acquisto, in rosso se vai sotto.
- **Trattative con i giocatori:** incontro (`openChance`, `startTalk`, con l'opzione incontro di lusso `luxChance`), commissione dal 2 al 4%, bonus alla firma (quello in eccesso compensa fino a mezzo punto di commissione), promesse da mantenere.
- **Reputazione che apre le porte:** ogni giocatore pretende una reputazione minima (`repNeeded`: cresce con la sua forza, il legame con un prospetto e la sede la abbassano). Fino a 14 punti sotto la probabilità d'incontro cala, oltre non ti risponde (`REP_GAP_MAX`); l'incontro di lusso concede 6 punti. Anche i livelli dello staff chiedono reputazione (`STAFF_REP`, `staffRepReq`). Con queste soglie il bot base arriva ai clienti 85+ dopo 6-9 stagioni.
- **Umore dei clienti:** `happiness(p)` per chi è sotto contratto: minuti (rispetto a quanti se ne aspetta, `expMin`), stipendio (rispetto al valore di mercato) e squadra (vittorie o città, secondo `prefOf`). L'utente vuole solo la parola dell'umore, senza domande: Felicissimo, Felice, Neutro, Scontento, Molto scontento (`MOODS`, `moodOf`), più "Per lui conta: …" come in trattativa. Chi è molto scontento in stagione chiede di essere ceduto con il motivo (`tradeRequests`, `p.tradeReq`, `moodReason`): perde 1 di rapporto a settimana finché non lo scambi o non torna almeno neutro. Si vede nella scheda (`UI.happyBox`) e nei Clienti.
- **Giocatori sempre toccabili:** nei playoff (diretta, risultati, campioni, note), nei risultati della settimana e nella serata del Draft i nomi aprono la scheda, che sta sopra queste schermate (`.modal` z-index 38). Le squadre del tabellone aprono la rosa.
- **Bisogni e scambi:** `teamNeeds(tid)` dice in quali ruoli una squadra ha più bisogno (confronto di titolare e riserva con il resto della lega); si vede quando consigli un giocatore. Per i clienti sotto contratto c'è lo scambio (`UI.tradeModal`, `tradeCands`, `tradeOdds`, `proposeTrade`): scegli squadra e contropartita, devono dire sì tutte e due, con tetto salariale rispettato. Mercato aperto in Free Agency e fino alla settimana 14. Uno scambio riuscito a stagione per giocatore. Dopo 8 settimane `tradeWeek` giudica: la squadra che ci ha guadagnato paga un premio (`tradeFee`, max 60k) e il rapporto sale; quella che ci ha perso abbassa il rapporto.
- **Scelte al Draft e scambi a pacchetto** (scelta dell'utente del 02/12/2026): ogni squadra ha le scelte del 1º e 2º giro dei prossimi 3 Draft (`PICK_YEARS`); `S.picks` registra solo quelle passate di mano (chiave `stagione:giro:squadra d'origine` → proprietario, `pickOwner`, `teamPicks`, `pickLabel` con "oggi #N" o "stima #N", `pickVal`, ripulite da `prunePicks`). Nello scambio (`UI.tradeModal` con una squadra scelta, stato `UI.trd`, `UI.trdToggle`) componi tu: fino a 3 giocatori loro, le loro scelte e quelle della squadra del tuo cliente; probabilità e tetto salariale in diretta (`tradeOddsPkg`, `pkgVal`, `tradeLegalPkg`, `proposeTrade(pid, tid, xids, bp, ap)`). Al Draft (`runDraft`) sceglie chi possiede la scelta (`via` nella serata del Draft). Le squadre si scambiano anche da sole giocatori e scelte (`aiTradeWeek`, circa 4-6 a stagione, mai i tuoi clienti). Si vedono nella rosa di ogni squadra. Lo prova `tools/test_scelte.js`.
- **Trattative con le squadre:** forbice di valore, preferenze del giocatore, scadenze, asta e bluff, salary cap e apron.
- **Cercare una squadra a uno svincolato** (scelta dell'utente del 02/12/2026): dalla scheda del cliente "Cerca squadra" (`UI.svModal`). Si sondano fino a 5 squadre alla volta (`survey`, `SV_MAX`), senza limite di settimane ma ogni squadra una volta a settimana (`p.svT`). Per ognuna: interesse (`svInterest`, `svLevel`: alto offre subito il massimo, medio offre subito ma il 10-25% in meno, basso per ora no) e **giudizio del giocatore** secondo quello che conta per lui (`playerJudge`, `JUDGE`). Con chi è tiepido si **affonda** (`UI.pushModal`, `pushChance`, `pushOffer`): proponi stipendio e anni, più chiedi poco più dicono sì, e puoi pagare una cena con il GM (`pushCost`, ~1% dello stipendio, min 10k); se dicono no il rapporto cala. Le offerte poi si fanno concorrenza con asta e bluff. Chi resta senza squadra può firmare anche nelle prime `SV_REG_WEEKS` (6) settimane di stagione, con offerte che calano del 5% a settimana (`fsMarketMult`, `svOpen`). Lo prova `tools/test_svincolati.js`.
- **Ruoli e minuti:** gerarchie per ruolo (`depthChart`): titolare, riserva, terzo. Le riserve forti giocano anche nel ruolo vicino, e gli infortuni fanno salire il sostituto dello stesso ruolo.
- **Carriera:** potenziale legato all'età (`potRoom`, `capPot`), crescita e declino (`developPlayer`), infortuni (`injuryHit`, `careFactor`). A fine estate `devNews` dà la notizia di chi è salito (festa, avviso "Sono cresciuti!") e di chi è sceso (avviso "In calo"); `p.dev` mette la freccia ↑/↓ accanto alla valutazione per tutta la stagione. Gli infortuni lunghi avvisano del calo di forma e del ritorno al top.
- **Concorrenza sui prospetti:** `rivalCourtWeek` fa corteggiare dalle agenzie rivali i primi 30 del Draft, sempre più spesso verso fine stagione (al Draft ne restano liberi circa 2-5 dei primi 10). Dopo 2-4 settimane `rivalDeadlines` decide: con legame 60+ il ragazzo dice sempre no, altrimenti firma con il rivale con probabilità 0,85 meno il legame.
- **Soffiate dell'informatore:** `S.intel` con tipo (`rival`, `bond`, `pot`). Scadono da sole (`intelValid`, `pruneIntel`): spariscono quando firmi il ragazzo, quando firma con un rivale, quando passa la scadenza o dopo il Draft. Per i rivali il testo si aggiorna ogni settimana (`intelText`) con tre livelli (`rivalStage`): ancora agli inizi, in contatto ravvicinato, questione di firme.
- **Osservare i prospetti:** `scout(pid)` costa 7k (12k all'estero), ogni livello della rete di scout toglie il 12%, massimo 4 a settimana (`SCOUT_MAX`, `scoutsLeft`).
- **Mercato:** prima le figurine di chi accetterebbe di parlarti, poi quelle con il lucchetto di chi vuole più reputazione (`.fg.locked`).
- **Consiglia un prospetto a una squadra:** la spinta nelle previsioni del Draft e il legame arrivano solo la prima volta che una squadra ti ascolta (`p.recBoost`); dopo si può solo spostarlo da un'altra squadra.
- **Rosa delle squadre:** nella Lega i nomi delle squadre aprono `UI.teamModal(tid)` con i giocatori ruolo per ruolo, i bisogni e i conti.
- **Draft:** proiezione che si muove ogni settimana (`prospectWeek`, `draftBoard`), notizie sui prospetti, schermata della serata del Draft (`UI.showDraft`), ogni squadra con la sua lista.
- **Modi di spendere:** regali ai clienti (`GIFTS`), camp con leggende (`CAMPS`, rispettano il potenziale), staff e sede, accademia (serve reputazione 45), centro di allenamento, staff personale, campagne d'immagine, prestiti con rata ad ammortamento, quote delle squadre fino al 100%, fondazione.
- **Pareri e statistiche:** `FEEDBACK_URL` (in cima alla sezione "Pareri" di `game.js`), `track(evento)` per GoatCounter, `exportSave` / `copySaveCode` / `readSave` / `applyImport`.

## Cose da fare (al 23/11/2026)
1. **Link del modulo dei pareri:** l'utente deve creare un modulo su tally.so e mandare il link, da mettere in `FEEDBACK_URL` in `game.js`.
   - Campi nascosti già inviati dal gioco: `versione`, `stagione`, `stagioni_giocate`, `clienti`, `dispositivo`.
2. **Account GoatCounter:** l'utente deve crearlo con il codice **hoop-agent**. Lo script è già in `index.html`.
3. **Test con persone vere** (2-4 settimane): leggere i pareri e le statistiche, soprattutto i ritorni del giorno dopo.
4. **Prima degli store:**
   - **Proprietà intellettuale:** Apple e Google rifiutano spesso i giochi che richiamano persone e squadre reali. Vanno resi del tutto inventati star, squadre, celebrità e sponsor e i record reali vanno trasformati in record della lega con leggende inventate. Va discusso con l'utente prima di farlo. La parola "NBA" è già sparita dai testi (04/12/2026): si dice "la lega"; resta solo nei commenti del codice e nella chiave del salvataggio, che non va cambiata.
   - **Pacchetti per gli store:** Google Play con TWA/PWABuilder, App Store con Capacitor e build nel cloud (l'utente non ha un Mac).
   - **Materiale richiesto:** pagina della privacy, icona 1024 px, screenshot, descrizione.
   - **Account:** Google Play Console (25 $) e Apple Developer (99 $/anno). Per gli account nuovi Google chiede un test chiuso con almeno 12 tester per 14 giorni.
5. **Idee rimaste aperte:** riscrivere gli imprevisti con un tono più vario e ironico, e magari un tema grafico meno "da IA" del nero e arancione. L'utente non ha ancora deciso.
