# Formato della mappa

## Indice
1. notes.json: le note scritte da Claude
2. graph.json: la mappa completa
3. Tipi di nodo
4. Tipi di collegamento
5. Come vengono fatte le comunità, i nodi centrali e i collegamenti sorprendenti
6. Mappa privata

## 1. notes.json

È l'unico file da scrivere a mano, ma conviene farlo con `chatmap.py annotate note.json`: il file di note può contenere solo le parti nuove, che vengono unite a quelle già presenti (un campo `null` non cancella niente).

```json
{
  "temi": {
    "<id_tema>": {
      "label": "Nome leggibile del tema",
      "kw": ["radice", "altra radice", "frase intera"],
      "desc": "Una frase su cosa comprende"
    }
  },
  "richieste": {
    "R052": {
      "titolo": "Est/Ovest, power ranking e playoff come evento finale",
      "temi": ["playoff"],
      "stato": "fatto",
      "esito": "Cosa è cambiato davvero, in una o due frasi.",
      "corregge": ["R050"],
      "riprende": ["R046"]
    }
  },
  "decisioni": [
    {
      "id": "D14",
      "testo": "La regola o preferenza, come la direbbe l'utente",
      "da": "R052",
      "temi": ["playoff"],
      "perche": "Il motivo, se l'utente l'ha dato",
      "stato": "attiva",
      "sostituisce": "D09"
    }
  ],
  "aperti": [
    {"id": "A01", "testo": "Cosa resta da fare", "da": "R045", "temi": ["test_utenti"], "stato": "aperto"}
  ]
}
```

Regole:

- **id delle richieste**: quelli della mappa (`R001`…). Se ne usi uno sconosciuto, `annotate` avvisa.
- **temi**: id brevi in minuscolo (`playoff`, `test_utenti`). Le parole chiave (`kw`) sono confrontate senza accenti e senza maiuscole, all'inizio di una parola: `scamb` trova "scambio" e "scambiare", non "riscambio". Servono al passo automatico per dare un tema alle richieste che non hanno ancora note.
- **stato** delle richieste: `fatto`, `discusso`, `interrotta`, `annullata`, `in corso`. Senza note vale `fatto` se c'è un commit, altrimenti `discusso`.
- **decisioni** e **aperti**: senza `id` ne viene assegnato uno nuovo (`D23`, `A07`); con un `id` esistente si aggiornano solo i campi scritti. Per chiudere una cosa da fare basta `{"id": "A02", "stato": "chiuso"}`. Per superare una regola: `{"id": "D15", "stato": "superata"}` più la nuova con `"sostituisce": "D15"`.

## 2. graph.json

```json
{
  "meta": {"version": 1, "project": "agente-nba", "updated": "…", "signature": "…", "sessions": ["f0934a2e"],
           "sources": ["-home-user/<sessione>.jsonl"], "n_requests": 66, "n_commits": 55,
           "chat_tokens": 46432, "transcript_tokens": 23946034, "map_tokens": 3420, "hubs": ["F:game.js"]},
  "requests": [{"id": "R052", "uuid": "…", "ts": "2026-11-23T…Z", "session": "f0934a2e", "kind": "richiesta",
                "text": "messaggio dell'utente (ripulito)", "reply": "risposta finale di Claude", "attach": ["video"],
                "interrupted": true, "commits": ["oggetto del commit"], "commit_hashes": ["<hash completo>"],
                "writes": ["game.js"], "runs": ["tools/test_playoff.js"], "skills": [], "tools": {"Bash": 40},
                "symbols": {"game.js#poPlay": 31}, "chars": 12345}],
  "commits": {"<hash completo>": {"hash": "a56beb5", "date": "…", "subject": "…", "files": {"game.js": 812},
                                  "symbols": {"game.js#poPlay": 31}, "created": [], "schema": 2}},
  "nodes": [{"id": "R052", "type": "richiesta", "label": "…", "community": 12, "degree": 40, "n_req": 1, "…": "…"}],
  "edges": [{"source": "R052", "target": "S:game.js#poPlay", "relation": "modifica", "tag": "EXTRACTED",
             "confidence": 1.0, "lines": 31}],
  "communities": [{"id": 12, "name": "Lega, classifiche e playoff · Draft e prospetti", "requests": ["R052"],
                   "themes": ["T:playoff"], "symbols": ["S:game.js#UI.poWatch"]}]
}
```

`requests` e `commits` sono la memoria vera: si conservano da una sessione all'altra. `nodes`, `edges` e `communities` vengono ricalcolati a ogni `update` da `requests`, `commits` e `notes.json`.

## 3. Tipi di nodo

| Tipo | Id | Da dove viene |
|---|---|---|
| richiesta | `R052` | un messaggio vero dell'utente |
| conferma | `R053` | "sì fallo", "continua", "pubblica"…: unita alla richiesta precedente |
| tema | `T:playoff` | notes.json |
| decisione | `D:D14` | notes.json (si cerca anche come `D14`) |
| da_fare | `A:A01` | notes.json |
| funzione | `S:game.js#poPlay` | storia git: funzioni, metodi e costanti dove cadono le righe cambiate |
| file | `F:game.js` | storia git e strumenti di scrittura |
| commit | `C:a56beb5` | comandi `git commit` nella chat, ritrovati nella storia git |

## 4. Tipi di collegamento

| Relazione | Da → a | Etichetta |
|---|---|---|
| conferma | conferma → richiesta | EXTRACTED |
| commit | richiesta → commit | EXTRACTED |
| cambia | commit → file | EXTRACTED |
| modifica | richiesta → file / funzione | EXTRACTED |
| sta_in | funzione → file | EXTRACTED |
| verificata_con | richiesta → script di test | EXTRACTED |
| riguarda | richiesta / regola / da fare → tema | INFERRED (note 0.9, parole chiave 0.35-0.85) o AMBIGUOUS (0.3) |
| corregge, riprende | richiesta → richiesta precedente | INFERRED |
| decisa_in | regola → richiesta | INFERRED |
| sostituisce | regola → regola superata | INFERRED |
| nata_da | da fare → richiesta | INFERRED |

## 5. Comunità, nodi centrali, collegamenti sorprendenti

- **Comunità**: algoritmo di Louvain (modularità) sul grafo di richieste, temi, regole e funzioni, scritto in Python puro. File e commit restano fuori; restano fuori anche i nodi toccati da più del 30% delle richieste (per esempio `game.js` o la costante della cache), che altrimenti incollerebbero tutto in un solo gruppo. Il nome di una comunità viene dai due temi più presenti tra le sue richieste.
- **Nodi centrali**: temi, funzioni, file e regole collegati a più richieste.
- **Collegamenti sorprendenti**: funzioni, temi o regole che uniscono richieste di comunità diverse e lontane nel tempo; più sono specifici (poche richieste), più contano.
- **Ricerca**: le parole della domanda (senza accenti, ridotte alla radice di 6 lettere, camelCase diviso) vengono pesate per rarità; i nodi migliori fanno da semi e il punteggio si propaga ai vicini fino a `--depth` passi, dimezzando a ogni passo. Funzioni e file contano poco se la domanda non parla di codice. L'uscita si ferma al budget di token.

## 6. Mappa privata

`.claude/chatmap.json`, nel repository: `{"nome": "Hoop Agent", "privata": {"artifact": "https://claude.ai/artifact/…"}}`. `nome` va nei titoli; `privata` dice dove sta la mappa. Con `privata`, `.claude/chatmap/` è solo una copia di lavoro ignorata da git.

`privata --esporta` scrive in `.claude/chatmap/pubblica/`:

| File | Contenuto |
|---|---|
| `pagina.html` | la pagina del grafo senza la cornice html/head/body, che aggiunge chi pubblica; legge i dati da `grafo.json` |
| `grafo.json` | i dati della pagina: un array con un record per riga, `{"k": "m"}` intestazione, `{"k": "n"}` nodo, `{"k": "e"}` collegamento |
| `mappa.json` | la memoria: `{"tipo": "chatmap-mappa", "versione": 1, "esportata": "…", "graph": <graph.json>, "notes": <notes.json>}` |
| `prove.json` | i casi di prova della skill, se ci sono: `{"tipo": "chatmap-prove", "file": {"<percorso>": "<testo>"}}` |

`privata --importa mappa.json` scrive `graph.json` e `notes.json` e poi fa `update`, che unisce le chat di questo computer.
