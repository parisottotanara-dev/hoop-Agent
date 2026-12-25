---
name: chatmap
description: Memoria a grafo delle conversazioni con Claude Code, sul modello di graphify. Trasforma le trascrizioni delle chat in una mappa (CHAT_MAP.md, graph.json, graph.html) con richieste dell'utente, regole e preferenze che ha dato, cose rimaste da fare, temi, commit, file e funzioni toccate, e permette di interrogarla con query, explain e path invece di rileggere tutta la chat. Usala all'inizio di una sessione nuova o dopo una compattazione, ogni volta che serve ricordare cosa l'utente ha chiesto, deciso o rifiutato prima ("cosa avevamo deciso su…", "ricordami…", "l'avevamo già fatto?", "perché è così?"), prima di chiedere all'utente di ripetere qualcosa o di rileggere vecchie trascrizioni, e alla fine di ogni lavoro importante per aggiornare la mappa prima del commit. Usala anche quando l'utente chiede una mappa, un riassunto o un grafo di tutto quello che vi siete detti, o parla di graphify, memoria della chat, chat history, conversation memory.
---

# chatmap · la mappa delle chat

Le trascrizioni di Claude Code sono enormi (in questo progetto ~24 milioni di token con gli strumenti, ~46 mila di solo testo) e spariscono quando il container della sessione viene chiuso. La mappa invece vive nel progetto, in `.claude/chatmap/`, e costa poche migliaia di token: si legge quella e si va a cercare solo il pezzo che serve. È lo stesso principio di graphify (grafo + report + ricerca con budget), applicato alla conversazione invece che al codice.

Lo script è `scripts/chatmap.py` dentro la cartella di questa skill. Nel progetto Hoop Agent:

```bash
CM=.claude/skills/chatmap/scripts/chatmap.py   # solo libreria standard, niente da installare
```

## Cosa c'è nella mappa

| File | Contenuto | Quando leggerlo |
|---|---|---|
| `CHAT_MAP.md` | Regole e decisioni dell'utente ancora valide, cose da fare, temi con le loro richieste, nodi centrali, collegamenti sorprendenti, ultime richieste, domande suggerite | Sempre, per primo (~3-4 mila token) |
| `graph.json` | Tutto: richieste con testo e risposta, commit con file e funzioni, nodi, collegamenti, comunità | Mai a mano: è grande. Usa `query`/`explain` |
| `notes.json` | Le note scritte da Claude: titoli, temi, esiti, decisioni, cose da fare | Quando aggiungi note |
| `graph.html` | Il grafo da esplorare (cerca, tocca un nodo, vedi i collegamenti), funziona anche sul telefono | Da mandare all'utente se vuole vederla |

Ogni richiesta ha un id stabile (`R001`, `R002`…), le regole `D01`…, le cose da fare `A01`…, i temi `T:<id>`, le funzioni `S:<file>#<nome>`, i file `F:<percorso>`, i commit `C:<hash>`.

## 1. Ricordare: leggi la mappa, poi cerca

All'inizio di una sessione, dopo una compattazione, o appena ti serve sapere cosa è successo prima:

0. Se `.claude/chatmap/` non c'è ma il progetto ha `.claude/chatmap.json` con `privata`, la mappa è privata e va scaricata: con lo strumento per gli artifact che hai in questa sessione (si può chiamare `Artifact` con `action: read`, oppure `read_file` di un connettore, chiedendo il file salvato con `paths`) scarica `mappa.json` dall'url scritto lì, poi `python3 $CM privata --importa <file scaricato>`. L'hook di avvio lo ricorda con l'indirizzo giusto.
1. Leggi `.claude/chatmap/CHAT_MAP.md`. Le regole in cima valgono come istruzioni dell'utente: rispettale.
2. Per i dettagli usa i comandi, che stampano solo ciò che serve entro un budget di token:

```bash
python3 $CM query "playoff gara 7"          # richieste, regole e temi pertinenti (budget 1500 token)
python3 $CM query "riquadri" --budget 600   # più corto
python3 $CM explain R052                    # una richiesta: cosa ha chiesto, cosa è stato fatto, codice, commit, collegamenti
python3 $CM explain happiness               # una funzione: tutte le richieste che l'hanno toccata
python3 $CM explain D16                     # una regola: da dove viene, cosa sostituisce
python3 $CM path R009 R065                  # come sono collegate due cose
```

Se la mappa non basta e la trascrizione originale è ancora sul disco (stessa sessione), cerca lì solo il punto preciso, partendo dalla data della richiesta. Non rileggere la chat intera e non chiedere all'utente di ripetere cose che sono nella mappa.

## 2. Aggiornare: alla fine di ogni lavoro, prima del commit

La mappa si aggiorna in due passi, come graphify: uno automatico e uno di comprensione.

**Passo automatico** (nessuna IA, pochi secondi):

```bash
python3 $CM update
```

Legge tutte le trascrizioni del progetto in `~/.claude/projects/` (anche quelle di sessioni aperte in una cartella che contiene il progetto), riconosce le richieste vere (salta comandi, messaggi di sistema, interruzioni; unisce "sì fallo", "continua", "pubblica" alla richiesta a cui rispondono), trova i commit fatti in ogni richiesta e dalla storia git ricava file e funzioni cambiate. Le richieste già in mappa mantengono il loro id; quelle di sessioni non più sul disco restano com'erano. Se non è cambiato niente, esce subito.

**Passo semantico** (lo fai tu, leggendo poco):

```bash
python3 $CM digest            # le richieste ancora senza note, in forma compatta (25 per volta)
```

Per ogni richiesta del digest scrivi una nota in un file JSON e uniscilo:

```bash
python3 $CM annotate note.json    # unisce in notes.json e rigenera la mappa
```

Il formato completo è in `references/formato.md`. In breve:

```json
{
  "temi": {"scambi": {"label": "Scambi e bisogni delle squadre", "kw": ["scamb", "ceduto", "bisogn"], "desc": "…"}},
  "richieste": {
    "R065": {"titolo": "Umore a parole e richiesta di cessione", "temi": ["umore", "scambi"],
             "stato": "fatto", "esito": "Felicissimo … Molto scontento; chi è molto scontento chiede di essere ceduto.",
             "corregge": ["R064"]}
  },
  "decisioni": [{"testo": "L'umore si mostra solo a parole, senza domande", "da": "R065", "temi": ["umore"], "perche": "…"}],
  "aperti": [{"id": "A01", "stato": "chiuso"}]
}
```

Come scrivere note utili:

- **titolo**: cosa è stato chiesto o ottenuto, in 4-8 parole, nella lingua dell'utente. Non il primo pezzo del messaggio.
- **temi**: riusa gli id già definiti (il digest li elenca). Creane uno nuovo solo per un'area davvero nuova, con parole chiave a forma di radice (`scamb` prende scambio, scambi, scambiare): servono al passo automatico per assegnare da solo i temi alle richieste future.
- **stato**: `fatto`, `discusso` (solo parlato o anteprime), `interrotta`, `annullata`, `in corso`.
- **esito**: una o due frasi su cosa è cambiato davvero, con i numeri importanti. È ciò che leggerà la sessione futura.
- **corregge / riprende**: quando una richiesta cambia o completa una precedente. Così si vede la storia di una scelta.
- **decisioni**: solo regole o preferenze che l'utente ha espresso e che devono guidare il lavoro futuro ("niente spiegazioni tecniche nel gioco", "premi non troppo alti"), con il `perche` se c'è. Se una regola nuova ne annulla una vecchia, metti `"stato": "superata"` sulla vecchia e `"sostituisce": "D15"` sulla nuova.
- **niente doppioni**: una regola o una cosa da fare con lo stesso testo di una già presente non viene aggiunta. Per cambiarne una, passa il suo `id`.
- **aperti**: cose da fare rimaste in sospeso, anche quelle che toccano all'utente. Quando sono fatte, chiudile con `"stato": "chiuso"`.

Poi salvala fuori dal container, che prima o poi sparisce insieme alla trascrizione:

- **mappa privata** (c'è `.claude/chatmap.json` con `privata`): `python3 $CM privata --esporta`, poi ripubblica i file che indica sullo stesso url, con lo strumento per gli artifact che hai (`Artifact` con `action: publish`, oppure `publish_files`: la pagina va come `index.html`). Mai il commit di `.claude/chatmap/`.
- **mappa nel repository** (nessuna impostazione): fai il commit di `.claude/chatmap/` insieme al resto del lavoro.

## 3. Sempre attiva (hook)

Nel progetto `.claude/settings.json` collega due hook:

- `PreCompact` → `chatmap.py hook pre-compact`: prima che la chat venga compattata aggiorna da solo il passo automatico, così niente di quello che è successo va perso.
- `SessionStart` → `chatmap.py hook session-start`: all'apertura di una sessione ricorda in una riga dove sta la mappa e quante regole e cose da fare contiene; se è privata e non è ancora stata scaricata, dice come scaricarla.

Gli hook non scrivono note e non fanno commit: quello resta compito tuo, alla fine del lavoro.

## Etichette dei collegamenti

Come in graphify, ogni collegamento dice da dove viene:

- **EXTRACTED**: scritto nella chat o nella storia git (commit, file e funzioni cambiate, conferme).
- **INFERRED**: dedotto, con un grado di fiducia: temi dalle note (0.9) o dalle parole chiave (0.35-0.85), correzioni, regole.
- **AMBIGUOUS**: indizio debole (una sola parola chiave). Non trattarlo come un fatto.

## Riservatezza

La mappa contiene i messaggi dell'utente e le tue risposte. Lo script toglie email, numeri di telefono e chiavi; nelle note non scrivere dati personali dell'utente né contenuti che l'utente ha detto essere riservati. Se il repository è pubblico, chiedi all'utente se vuole la mappa privata **prima** del primo commit: una volta nella storia di git, toglierla del tutto richiede di riscriverla.

Per tenerla privata: `privata --esporta` e pubblica i file in un artifact (privato per definizione), scrivi `{"privata": {"artifact": "<url>"}}` in `.claude/chatmap.json` e aggiungi `.claude/chatmap/` e `.claude/skills/chatmap/evals/` a `.gitignore`. Da lì in poi `update` e `annotate` non partono finché la mappa non è stata scaricata, così una mappa parziale non può sostituire quella completa.

## Comandi

| Comando | A cosa serve |
|---|---|
| `update` (o `build`) | Aggiorna la mappa dalle trascrizioni. `--force` rifà tutto, `--transcript FILE` legge un file preciso, `--all-transcripts` le legge tutte, `--fresh` ignora la mappa esistente (perde le sessioni non più sul disco: quasi mai). |
| `digest` | Richieste senza note, compatte. `--ids R010-R020`, `--all`, `--limit`, `--chars`. |
| `annotate FILE` | Unisce le note (anche `-` per leggere da stdin) e rigenera. |
| `query "…"` | Cerca: nodi più vicini alla domanda e i loro vicini nel grafo, entro `--budget` token (1500). Esce con 4 se non trova niente. |
| `explain X` | Un nodo per id (`R052`, `D16`, `T:playoff`) o per nome (`happiness`). |
| `path A B` | Il percorso più corto tra due nodi, con l'anello più debole. |
| `stats` | Numeri della mappa e quanti token risparmia. |
| `privata` | Mappa privata: senza opzioni dice dove sta; `--importa FILE` unisce il pacchetto scaricato (`mappa.json`, oppure `prove.json` per rimettere i casi di prova); `--esporta` prepara i file da ripubblicare e stampa i parametri per lo strumento degli artifact. |
| `hook pre-compact` / `hook session-start` | Per gli hook di Claude Code. Non falliscono mai. |

Se una trascrizione non viene trovata (sessione aperta in una cartella lontana dal progetto), passala con `--transcript`. Se il repository è stato clonato senza tutta la storia, i commit vecchi restano comunque in `graph.json` dall'analisi precedente.
