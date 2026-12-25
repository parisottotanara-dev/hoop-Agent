# Nota: pubblicazione

- **Progetto:** GitHub `parisottotanara-dev/hoop-Agent`, pubblico. Prima si chiamava `Agente-nba`.
- **Sito:** https://hoopagent.it/ (GitHub Pages; prima https://parisottotanara-dev.github.io/hoop-Agent/, che ora porta lì).
- **Ramo:** il sito viene pubblicato dal ramo `claude/nba-agent-game-6bdwpp`, quello predefinito. Tutto quello che arriva lì va online da solo in circa un minuto: si lavora su un altro ramo e si unisce la PR solo dopo il "Pubblica" dell'utente.
- **Nome del sito:** l'utente ha comprato **hoopagent.it** su Register.it (09/12/2026). Titolo, descrizione, anteprima per i social (`icons/og.png`, 1200×630), dati per Google, `robots.txt`, `sitemap.xml`, `privacy.html` e `gioco.html` (la pagina "Come si gioca" per Google, con le domande frequenti: dice che è un videogioco e non un'app per il fantasy, perché la panoramica IA di Google lo confondeva con altri prodotti dal nome simile) puntano già a https://hoopagent.it/. Dal 09/12/2026 il sito è collegato al nome: c'è il file `CNAME` con `hoopagent.it` e i DNS su Register.it puntano a GitHub (A 185.199.108.153/109/110/111, CNAME www → parisottotanara-dev.github.io.; su Register.it il valore va scritto con il punto finale). Non togliere il file `CNAME`. Il vecchio indirizzo github.io porta da solo al nuovo. Cambiando indirizzo i salvataggi non passano da soli: chi gioca deve esportare e reimportare.
- **Nomi:** non rinominare il progetto né il ramo senza dirlo all'utente. Cambierebbe l'indirizzo, e chi ha installato l'app la perderebbe.
- **Copia nella chat:** c'è anche una copia privata dentro claude.ai, https://claude.ai/artifact/HK9QifuLeLSMqDC6nJ3BWB, solo per l'utente, con il salvataggio nel suo account Claude.
  - Per aggiornarla: `python3 tools/build_artifact.py /percorso/hoop-agent.html`, poi pubblica con lo strumento Artifact passando quell'URL come `url`.
  - Ai tester si dà sempre il link del sito, non questo.
- **itch.io: sospeso** (scelta dell'utente del 25/12/2026: non lo conosce e non l'ha mai provato). Non preparare lo zip e non proporlo finché non lo chiede. Quello che segue resta solo per riprenderlo, se vorrà. Prima idea del 10/12/2026, per farsi trovare: il gioco si può giocare anche dentro la pagina di itch.io dell'utente. Lo zip si crea con `python3 tools/build_itch.py /percorso/hoop-agent-itch.zip` (niente service worker; l'account si spegne da solo sugli indirizzi di itch, `Acct.enabled`, e la partita resta nel browser). Dopo un rilascio importante l'utente carica lo zip nuovo da "Edit game" → Uploads. La descrizione su itch rimanda a https://hoopagent.it/ per l'account e l'app.
## Servizi collegati
- **Modulo dei pareri:** https://tally.so/r/GezAle in `FEEDBACK_URL` in `game.js`.
   - Campi nascosti già inviati dal gioco: `versione`, `stagione`, `stagioni_giocate`, `clienti`, `dispositivo`.
- **Account GoatCounter:** creato dall'utente il 09/12/2026 (nome account hoop-agent). Se la sua pagina non è hoop-agent.goatcounter.com, cambiare l'indirizzo nello script in `index.html`.
- **Google Search Console:** sito verificato (tag in `index.html`), sitemap inviata il 09/12/2026.

## Da fare
- **Test con persone vere** (2-4 settimane): leggere i pareri e le statistiche, soprattutto i ritorni del giorno dopo.
- **Prima degli store:**
   - **Proprietà intellettuale:** deciso con l'utente l'08/12/2026: i giocatori veri hanno nomi più lontani dai reali (stesse iniziali, ruolo, nazionalità e record); squadre, celebrità e sponsor restano parodie, perché secondo l'utente non sono un problema reale. La parola "NBA" è già sparita dai testi (04/12/2026): si dice "la lega"; resta solo nei commenti del codice e nella chiave del salvataggio, che non va cambiata.
   - **Pacchetti per gli store:** Google Play con TWA/PWABuilder, App Store con Capacitor e build nel cloud (l'utente non ha un Mac).
   - **Materiale richiesto:** pagina della privacy, icona 1024 px, screenshot, descrizione.
   - **Account:** Google Play Console (25 $) e Apple Developer (99 $/anno). Per gli account nuovi Google chiede un test chiuso con almeno 12 tester per 14 giorni.
