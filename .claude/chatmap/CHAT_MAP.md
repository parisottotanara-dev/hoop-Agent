# Mappa della chat · agente-nba

Aggiornata il 01/12/2026 · 62 richieste (+4 conferme) in 1 sessioni, dal 10/11/2026 al 01/12/2026 · 55 commit.
La chat originale pesa circa 46.741 token di solo testo (24.947.053 con gli strumenti); questa pagina circa 3.420.

Come usarla: leggi questa pagina all'inizio, poi cerca solo quello che serve:
`python3 .claude/skills/chatmap/scripts/chatmap.py query "parole"` · `explain R012` · `path R012 R040`.
Etichette: EXTRACTED = scritto nella chat o nella storia git · INFERRED = dedotto (con fiducia) · AMBIGUOUS = incerto.

## Regole e decisioni dell'utente (valgono ancora)
- **D01** Rispondere in italiano, in modo semplice e senza gergo: l'utente non è un programmatore. Mostrare screenshot e risultati dei test. (R001, 10/11)
- **D02** Niente spiegazioni tecniche dentro il gioco: si racconta come nella realtà. (R031, 18/11)
- **D03** Probabilità ed effetti delle scelte restano in numeri (imprevisti, incontri, consigli alle squadre). (R032, 18/11)
- **D04** Scrivere come una persona, non come un'IA: niente elenchi con emoji e grassetti, niente frasi a effetto. (R032, 18/11)
- **D05** I testi di presentazione fanno venire voglia di giocare e parlano del cuore del gioco: scoprire talenti, trattare, creare campioni. (R033, 18/11)
- **D06** Niente emoji come icone: icone disegnate. (R025, 17/11)
- **D07** Nomi parodia con veri giochi di parole; una celebrità non compare mai con se stessa negli imprevisti. (R025, 17/11)
- **D08** Le cifre si regolano con − e + oppure scrivendole a mano; zoom disattivato. (R027, 18/11)
- **D09** Il gioco si chiama Hoop Agent, ovunque. (R047, 18/11)
- **D10** Ruoli per posizione: se si rompe il centro gioca il centro di riserva, non un play. (R029, 18/11)
- **D11** Il giocatore deve poter creare grandi campioni: non togliere del tutto l'inflazione di talento dell'accademia. (R021, 17/11)
- **D12** Ogni meccanica nuova va tenuta in equilibrio e provata con simulazioni e bot. (R042, 18/11)
- **D13** Commissioni normali anche per i campioni: il difficile è arrivare a trattare con loro. Il gioco deve reggere molte stagioni. (R019, 17/11)
- **D14** I playoff sono l'evento finale e un'esperienza importante: tabellone, partite in diretta, gara 7 evidenziata, record. (R052, 23/11)
- **D16** Grafica a riquadri ben separati, illustrazione in Home, poche informazioni per pagina e il resto dietro pulsanti. (R062, 24/11)
- **D17** Per i grandi cambi di grafica prima si mandano anteprime e l'utente sceglie, poi si pubblica. (R061, 24/11)
- **D18** L'umore dei clienti si mostra solo a parole (Felicissimo, Felice, Neutro, Scontento, Molto scontento), senza domande; chi è molto scontento chiede di essere ceduto e dice il motivo. (R065, 26/11)
- **D19** I premi degli scambi non devono essere troppo alti, per non rompere l'economia. (R055, 23/11)
- **D20** La reputazione deve aprire le porte: i giocatori forti vogliono agenti con un nome. (R060, 24/11)
- **D21** I record partono da quelli reali della NBA, con i nomi storpiati. (R023, 17/11)
- **D22** Obiettivo finale: pubblicare su App Store e Google Play. (R049, 20/11)
- **D23** Non rileggere tutta la chat: per ricordare le sessioni precedenti si usa la mappa della chat (CHAT_MAP.md, query, explain), che va aggiornata e salvata con ogni push. (R066, 01/12)
- Superate: D15 Avvisi in stile arcade da sala giochi.

## Cose rimaste da fare
- **A01** Collegare il modulo dei pareri: serve il link Tally dall'utente (FEEDBACK_URL in game.js). (da R045)
- **A02** L'utente deve creare l'account GoatCounter con il codice hoop-agent. (da R045)
- **A03** Test con persone vere per 2-4 settimane, poi leggere pareri e statistiche. (da R049)
- **A04** Prima degli store: star, squadre, celebrità, sponsor e record del tutto inventati e via 'NBA' dai testi, compresi nomi generati a caso uguali a persone vere (es. 'Kobe Bryant'). Da decidere con l'utente. (da R049)
- **A05** App per gli store rimasta in sospeso (R054): scegliere Android o iPhone, account Google Play e Apple Developer, pacchetti TWA o Capacitor. (da R054)
- **A06** Idea non ancora decisa: riscrivere gli imprevisti con un tono più vario e ironico. (da R035)

## Temi (comunità del grafo)
### 1. App sul telefono e sito · Nascita del gioco e progetto GitHub · 13 richieste
- R016 17/11 Creami l'app: installabile sull'iPhone [fatto]
- R024 17/11 Riassunto del gioco per la chat del marketing [fatto]
- R039 18/11 Le schede in alto non stanno nello schermo [fatto]
- R040 18/11 La pagina tornava su e nascondeva Academy [fatto]
- R041 18/11 Spazio vuoto in chat e app che non si aggiornava [fatto]
- R050 20/11 Errore 404 dopo il cambio di nome [fatto]
- R051 23/11 CLAUDE.md per continuare in un'altra chat [fatto]
- R066 01/12 Skill chatmap: la mappa della chat come graphify [fatto]
- … e altre 5: R001, R002, R003, R004, R005
  Codice: UI.installHint, UI.startScreen
### 2. Equilibrio e simulazioni · Crescita, potenziale e infortuni · 7 richieste
- R017 17/11 Tutorial fermo e potenziale realistico con l'età [fatto]
- R018 17/11 Le trattative sono equilibrate? [discusso]
- R019 17/11 Commissioni normali per i campioni e gioco lungo [fatto]
- R020 17/11 Promesse mantenibili e 50 stagioni simulate [fatto]
- R021 17/11 Poter creare grandi campioni con l'accademia [fatto]
- R042 18/11 Meccaniche rotte: 10 bot, camp e accademia [fatto]
- R059 24/11 Notizie quando un cliente sale o scende [fatto]
  Codice: legendCamp, offseason, advance, CAMPS, academyClass, developPlayer
### 3. Test con persone vere · App sul telefono e sito · 5 richieste
- R045 18/11 Pronto per i tester: parere, statistiche, salvataggio [fatto]
- R046 18/11 Nomi alternativi ad Agente NBA [discusso]
- R047 18/11 Il gioco si chiama Hoop Agent [fatto]
- R049 20/11 Recap verso lo store [discusso]
- R054 23/11 Fammi l'app per gli store [interrotta]
  Codice: exportSave, UI.importText, saveFileName, UI.startScreen, copySaveCode, trackVisit
### 4. Imprevisti · Tutorial · 5 richieste
- R006 16/11 Tutorial, imprevisti frequenti e Home più bella [discusso]
- R007 16/11 Home con il cliente più pagato e 100 imprevisti da leggere [discusso]
- R009 16/11 Celebrità mai con se stesse negli imprevisti [fatto]
- R012 16/11 Carattere e storia dei giocatori [fatto]
- R013 17/11 Aggiornare il tutorial [fatto]
  Codice: Tutorial, applyFx, fxText, genWeeklyEvents, createEvent, UI.eventCard
### 5. Testi e tono · Trattative e contratti · 5 richieste
- R026 18/11 Bonus con pulsanti − e +, niente zoom [fatto]
- R027 18/11 Cifre con − e + o scritte a mano; peso del bonus [fatto]
- R031 18/11 Niente spiegazioni tecniche nel gioco [fatto]
- R032 18/11 Probabilità in numeri, testi non da IA [fatto]
- R033 18/11 Testo iniziale da marketing [fatto]
  Codice: UI.pitchModal, stepBy, stepTimer, Tutorial, UI.startScreen, teamRel
### 6. Draft e prospetti · Grafica e schermate · 5 richieste
- R011 16/11 Home con prossima partita, classifica e medie [fatto]
- R036 18/11 Proiezione del Draft che si muove e imprevisti dei prospetti [fatto]
- R038 18/11 Schermata della serata del Draft [fatto]
- R057 23/11 Concorrenza delle agenzie rivali sui prospetti [fatto]
- R058 24/11 Soffiate che scadono e livelli di contatto [fatto]
  Codice: advance, runDraft, UI.clientRow, talkSign, draftProjection, condOk
### 7. Grafica e schermate · Draft e prospetti · 4 richieste
- R010 16/11 Avvisi in stile arcade e informatore [fatto]
- R025 17/11 Correzioni dalla chat marketing: nomi, caratteri, emoji, banner [fatto]
- R061 24/11 Anteprime di una grafica più ordinata [discusso]
- R062 24/11 Grafica a riquadri, poche informazioni per pagina [fatto]
  Codice: UI.v_market, UI.intelBox, UI.v_home, UI.mkCard, advance, toast
### 8. Soldi, spese e prestiti · Carattere, storie e nazionalità · 4 richieste
- R034 18/11 Prestiti a lungo termine quando sei in rosso [fatto]
- R035 18/11 Seconda revisione della chat marketing [fatto]
- R037 18/11 Nazionalità dei giocatori [fatto]
- R048 18/11 Cifra settimanale sbagliata e modifiche dopo l'uscita [fatto]
  Codice: repayLoan, UI.v_staff, UI.loanModal, takeLoan, payLoanWeek, loanOffer
### 9. Soldi, spese e prestiti · Reputazione · 4 richieste
- R015 17/11 Ricompense per gli obiettivi [fatto]
- R043 18/11 Regali al posto di Contatta, potenziamenti più cari [fatto]
- R044 18/11 Tutte le idee per spendere [fatto]
- R060 24/11 La reputazione deve contare [fatto]
  Codice: Tutorial, GOAL_REWARDS, GOALS, UPGRADE_COSTS, UI.playerCard, UI.pitchModal
### 10. Scambi e bisogni delle squadre · Umore e rapporto con i clienti · 3 richieste
- R055 23/11 Scambi con bisogni delle squadre e premi [fatto]
- R064 26/11 Contentezza dei clienti e giocatori sempre toccabili [fatto]
- R065 26/11 Umore a parole e richiesta di cessione [fatto]
  Codice: proposeTrade, advance, happiness, UI.happyBox, UI.playerCard, UI.tradeModal
### 11. Partite, statistiche e record · Nomi parodia e nome del gioco · 3 richieste
- R014 17/11 Risultati delle partite attivabili e disattivabili [fatto]
- R022 17/11 Altezza, peso, minuti giocati e record [fatto]
- R023 17/11 Record reali come punto di partenza [fatto]
  Codice: UI.showWeek, advance, UI.v_records, simWeekGames, recRetire, recGame
### 12. Ruoli e minuti · Trattative e contratti · 2 richieste
- R028 18/11 Ruolo in squadra nelle offerte [fatto]
- R029 18/11 Gerarchie per ruolo: centro di riserva, play di riserva [fatto]
  Codice: roleTxt, rotationNews, simWeekGames, teamFit, talkOffer, rotIndex
### 13. Lega, classifiche e playoff · Draft e prospetti · 2 richieste
- R052 23/11 Est/Ovest, power ranking e playoff come evento finale [fatto]
- R056 23/11 Osservazioni a pagamento e rosa delle squadre [fatto]
  Codice: UI.v_power, UI.v_conf, UI.poWatch, UI.poDraw, playByPlay, poNextRound

## Nodi centrali
- funzione **advance** · 18 richieste
- file **README.md** · 15 richieste
- tema **App sul telefono e sito** · 15 richieste
- file **index.html** · 14 richieste
- funzione **Tutorial** · 14 richieste
- tema **Grafica e schermate** · 13 richieste
- file **CLAUDE.md** · 12 richieste
- file **tools/test_phases.js** · 12 richieste
- Toccati quasi sempre (fuori dalle comunità): game.js, sw.js, style.css, CACHE

## Collegamenti sorprendenti
- funzione **UI.player** unisce «Imprevisti · Tutorial» (R007, R012) e «Draft e prospetti · Grafica e schermate» (R011, R036) e «Equilibrio e simulazioni · Crescita, potenziale e infortuni» (R017)
- funzione **advance** unisce «Imprevisti · Tutorial» (R007) e «Grafica e schermate · Draft e prospetti» (R010, R025) e «Draft e prospetti · Grafica e schermate» (R011, R036, R038)
- funzione **UI.mkCard** unisce «Grafica e schermate · Draft e prospetti» (R010, R025) e «Imprevisti · Tutorial» (R012) e «Equilibrio e simulazioni · Crescita, potenziale e infortuni» (R021)
- funzione **UI.playerCard** unisce «Imprevisti · Tutorial» (R012) e «Equilibrio e simulazioni · Crescita, potenziale e infortuni» (R017, R020) e «Partite, statistiche e record · Nomi parodia e nome del gioco» (R022)
- funzione **UI.v_home** unisce «Imprevisti · Tutorial» (R007, R013) e «Grafica e schermate · Draft e prospetti» (R010, R025, R062) e «Draft e prospetti · Grafica e schermate» (R011)

## Ultime richieste
- R052 23/11 Est/Ovest, power ranking e playoff come evento finale → Classifiche Est e Ovest, power ranking, play-in, serie al meglio delle 7, partite in diretta con telecronaca,…
- R054 23/11 Fammi l'app per gli store → Domanda su Android o iPhone e sui nomi reali rifiutata dall'utente: richiesta lasciata in sospeso.
- R055 23/11 Scambi con bisogni delle squadre e premi → Bisogni per ruolo, scambi con contropartita, premio o calo del rapporto dopo 8 settimane, mercato chiuso dopo…
- R056 23/11 Osservazioni a pagamento e rosa delle squadre → Osservare costa 7-12k, massimo 4 a settimana; nella Lega si apre la rosa di ogni squadra.
- R057 23/11 Concorrenza delle agenzie rivali sui prospetti → Le agenzie rivali corteggiano i migliori prospetti, sempre di più verso il Draft; il legame protegge.
- R058 24/11 Soffiate che scadono e livelli di contatto → Le soffiate spariscono quando non valgono più; tre livelli: ancora agli inizi, in contatto ravvicinato, quest…
- R059 24/11 Notizie quando un cliente sale o scende → Avvisi di festa per chi cresce, di calo per chi scende, freccia accanto alla valutazione.
- R060 24/11 La reputazione deve contare → Ogni giocatore pretende una reputazione minima; anche i livelli dello staff la chiedono.
- R061 24/11 Anteprime di una grafica più ordinata → Tre proposte (Essenziale, Chiaro, Tabellone) confrontate con la grafica attuale.
- R062 24/11 Grafica a riquadri, poche informazioni per pagina → Sezioni in riquadri separati, illustrazione in Home, il resto dietro pulsanti; pubblicata dopo l'ok.
- R064 26/11 Contentezza dei clienti e giocatori sempre toccabili → Minuti, stipendio e squadra nella scheda del cliente; i nomi aprono la scheda anche nei playoff, nei risultat…
- R065 26/11 Umore a parole e richiesta di cessione → Felicissimo, Felice, Neutro, Scontento, Molto scontento; chi è molto scontento chiede di essere ceduto e dice…
- R066 01/12 Skill chatmap: la mappa della chat come graphify → Skill chatmap in .claude/skills/chatmap: dalle trascrizioni costruisce un grafo di richieste, regole, cose da…

## Domande suggerite
- `query "App sul telefono e sito"` (com'è fatto e cosa è cambiato nel tempo)
- `query "Equilibrio e simulazioni"` (com'è fatto e cosa è cambiato nel tempo)
- `query "Test con persone vere"` (com'è fatto e cosa è cambiato nel tempo)
- `explain D01` (da dove viene questa regola)
- `explain D02` (da dove viene questa regola)
- `explain "advance"` (tutte le richieste che hanno toccato questa funzione)
