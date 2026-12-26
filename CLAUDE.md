# Hoop Agent: istruzioni per Claude

Questo file si legge a ogni sessione, quindi resta sotto le 200 righe. I dettagli di ogni parte del gioco stanno in `note/`: apri solo la nota che serve (tabella in fondo). Quando cambi un sistema aggiorna la sua nota, non questo file.

## Obiettivo
- Gioco manageriale a turni in italiano: sei il procuratore di giocatori di basket in una lega americana parodia. HTML, CSS e JavaScript semplici, senza framework e senza build; si installa sul telefono (PWA).
- Traguardo: App Store e Google Play. Fase attuale: prove con persone vere e far conoscere il gioco sui social.
- L'utente parla italiano e non è un programmatore. Rispondigli in modo semplice, senza gergo, e mostragli screenshot e risultati delle prove.

## Regole che proteggono

**Pubblicare solo con il suo ok**
- Il sito https://hoopagent.it/ esce dal ramo `claude/nba-agent-game-6bdwpp`: quello che arriva lì è online in circa un minuto. Lavora su un altro ramo, apri una PR verso quello e uniscila solo quando l'utente scrive "Pubblica".
- Quando: a ogni modifica. Perché: un errore arriva subito a chi gioca.

**Non rompere i salvataggi**
- Non cambiare `SAVE_KEY` (`superAgenteNBA.save.v2`). Ogni campo nuovo di `S` deve funzionare anche quando manca (riga `if (S) { ... }` in fondo a `game.js`, oppure `|| 0`).
- Quando: ogni volta che aggiungi o cambi dati salvati. Perché: chi gioca perderebbe la partita.

**Indirizzo e nomi del progetto**
- Non togliere il file `CNAME`. Non rinominare progetto o ramo senza dirlo all'utente.
- Quando: sempre. Perché: cambia l'indirizzo, e chi ha installato l'app perde app e partita.

**Mappa delle chat privata**
- Mai il commit di `.claude/chatmap/`, mai copiarne il contenuto nel repository.
- Quando: a ogni commit. Perché: il repository è pubblico e l'utente ha scelto di tenerla privata.

**Account dei giocatori e sicurezza**
- Ogni servizio esterno nuovo va aggiunto alla Content-Security-Policy di `index.html`, `gioco.html` e `privacy.html`, o il browser lo blocca.
- Se `Acct.push` cambia i campi salvati online (`d`, `t`, `s`, `a`, `v`), vanno cambiate anche le regole di Firestore: le cambia l'utente, tu gli dai la guida.
- Quando: se tocchi account, salvataggio online o servizi esterni. Perché: lì ci sono i dati di chi gioca.

**Soldi dell'utente**
- Prima di generare più immagini o voci a pagamento (ElevenLabs e simili) di' quanto costa e aspetta il sì.
- Quando: ogni generazione oltre una prova singola. Perché: è già successo di spendere circa 1.700 crediti senza chiedere.

**Messaggi e post**
- Post social, email e caricamenti su itch.io escono solo con l'ok dell'utente. Ai tester si dà il link del sito, mai la copia nella chat.
- Quando: ogni volta che qualcosa esce dal progetto. Perché: parla a nome suo e non si ritira.

## Memoria delle chat (chatmap)
- All'inizio: la mappa è in una pagina privata, https://claude.ai/artifact/5rzEzL6G39Y425umv8YHuv, file `mappa.json`. Scaricalo con lo strumento per gli artifact che hai (qui il nome cambia da una sessione all'altra), poi `python3 .claude/skills/chatmap/scripts/chatmap.py privata --importa <file>`.
- Per ricordare: `chatmap.py query "parole"`, `explain R052`. `CHAT_MAP.md` è lunga: leggi le regole in cima, il resto cercalo. Non chiedere all'utente cose che sono già lì.
- Prima di ogni push: `update`, `digest`, `annotate`, `privata --esporta`, poi ripubblica sullo stesso indirizzo. Passi nella skill `chatmap`.
- Perché: quando la sessione si chiude la chat sparisce, e resta solo quello che è nella mappa.

## Come deve essere il gioco

**Testi**
- Si racconta come nella realtà, senza spiegare il motore ("+3% di probabilità" no). Quando: ogni testo visibile. Perché: chi gioca deve sapere come si gioca, non come è fatto. Eccezioni volute: numeri veri per probabilità ed effetti delle scelte (imprevisti, incontri, consigli alle squadre) e per lo Staff (`staffFx` va aggiornato con l'effetto).
- Italiano naturale e tono ironico: "direttore sportivo" non GM, "valutazione" non OVR, "mercato estivo" non Free Agency, "la lega" non NBA, "Proponi tu" non "affondo". Niente lineette lunghe, elenchi con emoji o frasi a effetto vuote. Quando: ogni testo. Perché: l'utente non vuole che sembri tradotto o scritto da un'IA.
- Un testo oltre due righe va dietro "? Come funziona" (`qh()`). Quando: ogni spiegazione. Perché: "troppe scritte danno noia".
- Percentuali mostrate sempre vere. Quando: ogni probabilità a schermo. Perché: prima erano ritoccate e l'utente l'ha fatto togliere.

**Nomi**
- Parodie con giochi di parole veri. I giocatori veri tengono iniziali, ruolo, nazionalità e numeri, ma il cognome è lontano dall'originale. Quando: ogni nome nuovo. Perché: rischio legale negli store.
- Nome cambiato: aggiungi il vecchio in `RENAMED` e alza `namesV` in `fixNames`. Perché: altrimenti resta quello vecchio nelle partite salvate.
- Una celebrità non compare in un imprevisto con se stessa.

**Aspetto**
- Stile album di figurine anni '90 (nota `grafica.md`). Niente nero e arancione, niente bianco e blu. Quando: ogni schermata. Perché: la grafica di prima "si vedeva che era fatta da Claude".
- Poche informazioni per pagina: caselle, poi figurine. Per i grandi cambi di grafica manda prima le anteprime e fai scegliere.
- Icone solo da `art.js` (`ic('nome')`), mai emoji.
- Tutto deve stare in un iPhone SE (320 px) e in un iPhone 15; campi di testo da almeno 16 px. Perché: si gioca dal telefono, e sotto i 16 px iPhone ingrandisce da solo.
- Cifre con `stepper()`, importi con `fmt$`/`fmtM` (da 1000k in su in milioni). Menu con `dropdown()`, mai `<select>`: sul telefono aprirebbe il menu di iPhone o Android.

**Equilibrio**
- Inizio povero e crescita lenta: chi gioca normale trova il primo cliente da 85+ dopo la 10ª stagione, chi gioca bene non prima dell'8ª, e chi segue i consigli non fallisce. Quando: se tocchi soldi, reputazione, staff o mercato. Come: misura con `simula.js` prima e dopo.

## Errori già successi, da non rifare
- **Un sì è un sì.** Soldi, posti, tetto e mercato aperto si controllano prima di chiedere una risposta, mai dopo. Per i soldi di una squadra usa `roomFor(p, tid)` o `capFree(tid)`, non il solo monte ingaggi. È successo: offerte accettate che saltavano. Quando: offerte, scambi, firme, presidente.
- **Un imprevisto esce solo se è vero in quel momento per quel giocatore.** Condizioni in fondo a `tuning.js`; se parla di partite va in `play`. È successo: 23 errori di logica (infortunati in campo, eventi fuori stagione, nomi doppi). Quando: ogni imprevisto nuovo.
- **Se un imprevisto racconta un fatto, il fatto deve accadere** nel gioco e portare alla scheda del giocatore. Nessuna scelta deve essere la migliore in tutto.
- **Il prezzo nel nome di una scelta** ("($120k)") deve essere uguale a `-fx.cash`.
- **Mai far calare il rapporto per una cosa che l'utente non può risolvere** (è successo con lo stipendio dei rookie).
- **Dopo un cambio di squadra** chiama `fixNums`; per un'agenzia rivale usa `pickRival()`, mai `pick(RIVALS)`.
- **Un file JS nuovo** va in tre posti: `index.html`, `tools/build_artifact.py` e la lista `APP` di `sw.js`, nello stesso ordine (names, nations, events, events_extra, traits, tuning, records_data, art, map_data, president, club_staff, trades, allstar, game). Se manca, l'app installata si rompe senza internet.
- **Il testo di un fumetto di Gigi** cambiato vuol dire rigenerare la sua voce (nota `tutorial-e-voce.md`).
- **Una parentesi nel nome di una scuola** fa credere al gioco che sia un club europeo (`isEuYouth`).

## Comandi
Servono Node e Playwright. L'elenco completo, con quando usare ogni prova, è in `note/prove.md`.

| Quando | Comando |
|---|---|
| Sempre | `node tools/test_phases.js` |
| Una schermata è cambiata | `node tools/test_overflow.js` |
| Tutorial o missioni | `node tools/test_tutorial.js "iPhone SE"` |
| Imprevisti, infortuni, mercato, nomi | `node tools/test_logica.js` |
| Offerte, mercato, scambi | `node tools/test_offerte.js` |
| Bilanciamento | `node tools/audit.js 50` e `node tools/simula.js principiante` (poi `esperto`) |
| Conti del club | `node tools/severo_presidente.js tutte` |
| Un sistema con la sua prova | `node tools/test_<nome>.js` |

## Rilascio
1. Nella PR: alza il numero di `CACHE` in `sw.js`. Perché: senza, i telefoni restano alla versione vecchia.
2. Dopo "Pubblica": unisci la PR e controlla che il sito sia aggiornato.
3. Copia nella chat: `python3 tools/build_artifact.py <file.html>`, poi ripubblica su https://claude.ai/artifact/HK9QifuLeLSMqDC6nJ3BWB.
4. itch.io: `python3 tools/build_itch.py <file.zip>` e dai lo zip all'utente, che lo carica lui.

## Ancora da fare
- Leggere pareri (https://tally.so/r/GezAle) e statistiche (GoatCounter), soprattutto chi torna il giorno dopo.
- Seconda parte del presidente: in attesa del via dell'utente (nota `presidente.md`).
- Store: pacchetti, materiale e account (nota `pubblicazione.md`). L'utente non ha un Mac.

## Dove sono i dettagli
Prima di toccare una parte leggi la sua nota in `note/`. Contiene funzioni, numeri misurati e scelte dell'utente con la data.

| Nota | Quando leggerla |
|---|---|
| `file.md` | cerchi in quale file sta qualcosa |
| `pubblicazione.md` | sito, DNS, itch.io, Google, store |
| `account-e-statistiche.md` | accesso, partita online, sicurezza, contatore |
| `testi.md` | scrivi testi o nomi |
| `grafica.md` | schermate, figurine, giocatore della Home, tabelloni, mappa |
| `tutorial-e-voce.md` | Coach Gigi, missioni, novità che si sbloccano |
| `prove.md` | scegli quali prove lanciare |
| `economia.md` | soldi, staff, sponsor, quote, rivali, obiettivi |
| `europa.md` | club europei, Coppa, porta della lega, ritorno in Europa |
| `mercato.md` | trattative, offerte, scambi, svincolati, umore |
| `stagione.md` | calendario, playoff, Draft, carriera, premi |
| `imprevisti.md` | imprevisti e coerenza con la realtà |
| `presidente.md` | ufficio del presidente |
