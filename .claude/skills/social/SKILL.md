---
name: social
description: La "squadra social" di Hoop Agent. Scrive i copioni dei video per TikTok, Instagram Reels e YouTube Shorts, genera la voce di Coach Gigi, registra il gioco vero in verticale con tools/reel.js e prepara testo e hashtag. Usala quando l'utente scrive "settimana social", "fai un video", "nuovo reel", "TikTok", "post per Instagram", chiede le statistiche dei video o come far conoscere il gioco sui social.
---

# Squadra social di Hoop Agent

Il piano completo (pubblico, i 5 tipi di video, calendario, statistiche) è nel documento privato dell'utente
https://claude.ai/artifact/8Jf2E7xjXNt9ESdHAPDUGb (leggilo con lo strumento Claude Docs). Qui c'è come si lavora.

## Regole che non cambiano
- **Solo il gioco vero.** Le immagini sono sempre il gioco registrato da `tools/reel.js`, mai video o immagini fatti dall'IA (scelta dell'utente).
- **Voce:** Coach Gigi, voice_id `HJIsFdNFtu2TIOop41YG` (verificalo con `creative_list_voices`, cerca "Coach Gigi"), modello `eleven_v3`, **una sola versione per frase** (`generations_count: 1`). Gigi deve sembrare **entusiasta**, mai triste o stanco (richiesta dell'utente del 18/12/2026): tag `[excited]` davanti a ogni frase, `[excited] [shouting]` per il momento più forte; niente `[raspy]`, che lo rende cupo (la voce è già roca di suo). Frasi brevissime con il punto esclamativo, senza puntini di sospensione (rallentano). Stesso tono in tutte le frasi, senza salti: la frase del gancio va veloce (atempo 1,28, pause tagliate a 0,1 s) e, se è più bassa delle altre, alzala di 3 dB.
- **Ogni video esce solo con l'ok dell'utente.** Prima lo mandi, poi, se dice sì, lo metti in programma (Metricool) o lo carica lui.
- **Tono:** quello del gioco, ironico e scanzonato. Frasi brevi, italiano naturale, niente frasi da pubblicità o da IA, niente lineette lunghe. Si dice "la lega" o "lega americana", non NBA. Niente "affondo".
- **Corti e da vedere, non da spiegare** (richiesta dell'utente del 18/12/2026): 15-20 secondi, 4-5 scene. Niente spiegazioni di come si gioca (ci pensa il tutorial): si mostra quello che fa venire voglia di giocare, cioè contratti milionari, figurine rare (opale, diamante, rubino), la firma, la diretta della Final Four o dei playoff, le feste.
- **Gancio:** nei primi 2 secondi una cosa che si muove (un dito che tocca una figurina, una pagina che scorre) e una scritta grande che incuriosisce (es. "Un contratto da *48 milioni*. E il 3% è tuo."). Mai un'immagine ferma per più di 2 secondi.
- **Arco moderno** (consiglio approvato dall'utente il 18/12/2026): si parte già nel pieno dell'azione (supplementare della finale, contratto milionario, sedicenne da 89), ogni scena è un piccolo picco, e si chiude con una domanda a chi guarda ("Tu lo avresti firmato?") prima della schermata finale.
- **Reel di prova:** per ogni video si fanno 2-3 versioni con ganci diversi (`milioni.js`, `finale.js`, `sedicenne.js`); l'utente le carica come Reel di prova su Instagram e si tiene quella che trattiene di più.
- **Scritte:** massimo 8-9 parole, la parola chiave tra asterischi (`*così*`) diventa rossa. Classe `foot` o `low` quando la scritta coprirebbe il punteggio o il numero importante.
- **Stacchi:** con `R.cut(funzione)` quello che succede dentro (una stagione che passa, la schermata che cambia) non finisce nel video; la scritta della scena torna da sola dopo lo stacco.
- **Numeri veri:** quello che dicono Gigi e le scritte deve coincidere con quello che si vede nel gioco (età, valutazione, percentuali, soldi).

## Come si scrivono i testi (studio del 21/12/2026)
Fonti: [TikTok, consigli per i giochi di simulazione](https://ads.tiktok.com/business/creativecenter/quicktok/online/creative-tips-for-simulation-games/pc/en), [Admiral Media, ganci per le app](https://admiral.media/video-ad-hooks-mobile-apps/), [Buffer, anatomia di un gancio](https://buffer.com/resources/good-hooks/).
- **Mai partire con una negazione** (richiesta dell'utente: "Qui non tiri..." fa l'opposto). La prima frase dice cosa puoi fare, in positivo, e fa venire voglia: un verbo all'imperativo e un risultato desiderabile ("Trova un ragazzo che nessuno conosce e fallo diventare una stella!").
- **Gancio = promessa + immagine che la mostra.** Nel primo fotogramma il gioco è già in azione (un dito che tocca una figurina rara), mai un logo o una schermata ferma. La scritta in alto dice la stessa promessa, perché molti guardano senza audio.
- **Tipi di gancio che funzionano per noi:** risultato mostrato subito (la figurina da 89), identità ("Se sogni di scoprire il prossimo campione..."), curiosità con una domanda concreta, numero preciso (i numeri precisi sono più credibili).
- **Struttura:** gancio (0-3 s), corpo con il gioco e 3-4 cose belle dette con verbi d'azione (scova, strappa, gestisci, porta), chiusura semplice con il nome del gioco e un invito positivo ("Il tuo primo campione ti aspetta!").
- **Ogni frase è una spinta verso il gioco:** verbi attivi, seconda persona, emozione (orgoglio, sfida, curiosità, sorriso). Niente "non", "senza", "basta con" nelle prime due frasi.
- **Promettere solo quello che il gioco dà davvero**, con i numeri veri.
- **Provare più ganci:** per lo stesso video si cambia solo l'inizio (scritta, prima immagine, prima frase) e si tiene il resto uguale, così si vede quale gancio trattiene di più.
- **Voce di Gigi** (dal 21/12/2026): stesso ritmo del narratore della storia di Luca, cioè `eleven_v4`, tag `[excited]`, tutto il testo in una sola registrazione, poi `taglia_voce.py <nome>`.

## Fare un video
1. **Copione** in `tools/reels/<nome>.js` (modello: `tools/reels/milioni.js`, quello corto; `scopritore.js` è il primo, troppo lungo). Ogni scena ha `cap` (scritta), `say` (frase di Gigi con i tag) e `run` (cosa fare nel gioco con gli aiuti `R.tap(selettore)`, `R.set(id, valore)`, `R.js(funzione)`, `R.wait(ms)`, `R.scroll(y)`, `R.end(sottotitolo, sito)`). `setup` prepara la partita. Preferisci selettori stabili come `#modal-body [onclick^="UI.doTalkOffer"]`.
2. **Prova muta:** `node tools/reel.js tools/reels/<nome>.js /tmp/<nome>.mp4`. Senza voci ogni scena dura il tempo di leggere. Se una scena non riesce, la foto è in `/tmp/reel-errore.png`.
3. **Controlla i numeri:** con lo stesso `seed` la partita è sempre uguale. Leggi dal gioco i valori veri (aggiungi un `console.log(await R.js(...))` nella scena) e scrivi le frasi con quelli.
4. **Guarda i fotogrammi:** `ffmpeg -i video.mp4 -vf "fps=1/2.5,scale=270:-1" st/s%02d.jpg` e poi `tile=7x3 -frames:v 1`: la scritta non deve coprire la cosa importante, il dito deve toccare il pulsante giusto.
5. **Voce fluida** (richiesta dell'utente del 18/12/2026: con una frase per scena Gigi sembrava robotico, con pause inutili): si genera **tutto il testo del video in una sola registrazione** (`[excited]` davanti, frasi separate da "!" o "?"), poi `tools/reels/taglia_voce.py` la divide tra le scene usando i tempi delle parole e accorcia le pause oltre 0,22 s, senza toccare le parole. Il vecchio metodo qui sotto (una frase per scena con `silenceremove` stretto) spezza la voce: non usarlo più. Se una scena dura più della sua frase, accorcia le attese nel copione, perché altrimenti resta un buco di silenzio.
5b. **Voce (vecchio metodo):** una `creative_generate_speech` per frase, tutte nello stesso flow (`creative_create_flow`). Poi `creative_get_flow_run_status` e scarica dal `fallback_download_url` (storage.googleapis.com; elevenlabsusercontent.com è bloccato). Comprimi in `tools/reels/voce/<nome>-<n>.mp3` con
   `ffmpeg -i raw.mp3 -af "silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.25:stop_threshold=-45dB,atempo=1.1" -ac 1 -ar 44100 -b:a 96k <nome>-<n>.mp3`
   (atempo 1,1 rende Gigi un po' più svelto senza snaturarlo). Se cambi una frase del copione, rigenera solo quella.
6. **Video finale:** rilancia `tools/reel.js`. La durata segue la voce. Obiettivo: 15-20 secondi.
7. **Consegna:** copia in `/mnt/project-files/social/reel-<n>-<nome>.mp4`, mandalo all'utente come allegato con il testo del post (2-3 righe, una domanda per far commentare, hoopagent.it) e 5 hashtag (#basket #pallacanestro #giochimanageriali #indiegame #basketball, più uno legato al tema). Ricorda la musica: un suono di tendenza a volume basso, da aggiungere nell'app.

## "Settimana social" (ogni lunedì)
1. Se Metricool è collegato, leggi le statistiche dei video della settimana prima (visualizzazioni, chi guarda oltre i 3 secondi, fino alla fine, condivisioni, salvataggi, commenti); altrimenti chiedi uno screenshot. Guarda anche le visite su GoatCounter.
2. Scrivi in 3-4 righe cosa ha funzionato e cosa no. Il video migliore si rifà con un gancio diverso; il tipo peggiore per due settimane esce dal calendario.
3. Prepara i video della settimana (calendario nel piano: lun imprevisti, mer scopritore o carriera, ven trattativa, dom "Tu cosa faresti?") e mandali tutti insieme per l'ok.
4. Aggiorna la tabella "Le prime 2 settimane" (o quella della settimana) nel piano con lo stato di ogni video.
