# Nota: file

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
| `map_data.js` | Confini di paesi e Stati americani per la Mappa dei clienti (`MAP_WORLD`, `MAP_US`, `MAP_CITY`, `MAP_LBL`). Si rigenera con `tools/build_map.mjs`, che usa pacchetti npm installati a parte (vedi l'inizio del file) |
| `president.js` | L'ufficio del presidente: regole (allenatori, cassa, tifosi, biglietti, mercato della squadra) e schermate (`PresUI`, unito a `UI` in fondo a `game.js`) |
| `club_staff.js` | Lo staff del club: ruoli, caratteri, livelli, corsi, decisioni del direttore sportivo e "Com'è finita" (subito dopo `president.js`) |
| `trades.js` | Il tavolo dello scambio, per procuratore e presidente (subito dopo `club_staff.js`) |
| `club_life.js` | La vita del club del presidente: lavori, sponsor, giovanili, Draft, derby, imprevisti, trofei (subito dopo `trades.js`) |
| `allstar.js` | L'All-Star Weekend: convocati, inviti, gare, partita e schermate (`AsUI`, unito a `UI` in fondo a `game.js`) |
| `game.js` | Tutta la logica e l'interfaccia (oggetto `UI`, tutorial `Tutorial`) |
| `sw.js` | Service worker: prima la rete, poi la copia salvata; l'app si aggiorna da sola |
| `manifest.webmanifest`, `icons/` | Nome e icone dell'app. L'icona nei risultati di Google e nelle schede del browser è il solo pallone, senza scritta (`favicon.ico` nella cartella principale, `icons/favicon.svg`, `favicon-96.png`, `favicon-192.png`), perché a 16-48 px la scritta non si legge |
| `img/hero/` | Il giocatore che schiaccia in Home a livelli, fatti una volta con l'IA (ElevenLabs, seedream-5.5) in grigio: `corpo.webp` (calvo e senza barba), `palla.webp` (il pallone stretto nelle mani, che sta già nel corpo: questo livello lo colora d'arancio senza le dita), `canestro.webp` (tabellone, ferro e retina, a colori), `divisa.webp` (solo maglia e pantaloncini) e un livello per caratteristica (capelli `short`, `buzz`, `afro`, `dreads`, `cornrows`, `wavy`, `mohawk`, `long`; barbe `stubble`, `full`, `longbeard`, `goatee`, `mustache`; `tatarm`, `tatface`, `headband`, `sun`, `goggles`, `mask`, `chain`). Anche nella lista `APP` di `sw.js`; `tools/build_artifact.py` li mette dentro la copia nella chat (`HERO_IMG`), `tools/build_itch.py` nello zip. Base, immagini dell'IA e script per rifarli in project-files/figurine-realistiche/sorgente/strada-b |
| `voice/` | La voce di Coach Gigi: un mp3 per ogni fumetto del tutorial (`t1`-`t7`) e delle missioni (`first1`-`first8`, `team1`-`team9`). Anche nella lista `APP` di `sw.js`; `tools/build_artifact.py` li mette dentro la copia nella chat (`VOICE_DATA`) |
| `tools/` | Test e simulazioni (nota `prove.md`) |
| `.claude/chatmap/` | Copia di lavoro della mappa privata delle chat (`CHAT_MAP.md`, `graph.json`, `notes.json`, `graph.html`). Git la ignora: non va mai nel repository |
| `.claude/chatmap.json` | Nome del progetto e indirizzo della pagina privata con la mappa |
| `.claude/skills/chatmap/` | La skill che costruisce e interroga la mappa (sul modello di graphify) |
| `.claude/skills/grill-me/` | La skill "grill me": domande una alla volta, ognuna con una risposta consigliata, finché la richiesta è chiara; poi un riepilogo da confermare prima di lavorare |
| `.claude/settings.json` | Hook: aggiornano la mappa prima della compattazione e all'avvio ricordano come scaricarla |

**Ordine degli script** in `index.html` e in `tools/build_artifact.py`: names, nations, events, events_extra, traits, tuning, records_data, art, map_data, president, allstar, game. Se aggiungi un file JS, mettilo in tutti e due i posti e anche nella lista `APP` di `sw.js`.
