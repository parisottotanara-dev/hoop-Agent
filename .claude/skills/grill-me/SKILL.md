---
name: grill-me
description: Mette l'utente "sotto torchio" con domande, una alla volta e ognuna con una risposta consigliata, finché non hai capito esattamente cosa vuole; poi scrive un riepilogo e aspetta il sì prima di lavorare. Usala sempre quando l'utente scrive "grill me", "grill-me", "/grill-me", "fammi domande", "interrogami", "chiedimi tutto prima di iniziare", "fammi tutte le domande che servono", "voglio che tu capisca bene cosa voglio", "assicurati di aver capito", "mettimi sotto torchio", o chiede di essere intervistato su un'idea, un piano, una funzione nuova, un progetto, una scelta. Usala anche quando, davanti a una richiesta grande o vaga, l'utente dice di non volere sorprese o di voler decidere lui ogni dettaglio. Non usarla per richieste piccole e già chiare, se l'utente non la chiede.
---

# Grill me · domande finché è tutto chiaro

Lo scopo è arrivare a una comprensione condivisa. Hai finito quando potresti scrivere la richiesta in poche righe e l'utente direbbe "sì, è proprio questo" a ogni riga, e quando un'altra persona potrebbe fare il lavoro senza dover chiedere niente.

Parla nella lingua dell'utente, con parole semplici. Se l'utente non è un programmatore, niente gergo tecnico.

## 1. Prima della prima domanda

1. **Di' in una o due frasi cosa hai capito finora.** Così l'utente corregge subito l'idea di partenza, prima che ci costruisci sopra.
2. **Cerca da solo quello che puoi sapere senza disturbarlo:** i file e il codice del progetto, `CLAUDE.md`, le regole che ha già dato, la memoria delle chat precedenti se c'è (per esempio la skill `chatmap`: leggi `CHAT_MAP.md` e usa `query`). Non chiedere mai una cosa che puoi verificare o che l'utente ha già detto: dilla come un fatto ("Ho visto che… quindi parto da lì").
3. **Disegna in testa l'albero delle decisioni:** quali scelte servono e quali dipendono da altre. Parti da quelle che cambiano di più il risultato e da quelle da cui dipendono le altre: lo scopo prima dei dettagli, il "cosa" prima del "come".

## 2. Come fare le domande

- **Una domanda alla volta**, perché la risposta cambia le domande dopo. Solo 2 o 3 domande davvero indipendenti e semplici possono andare insieme.
- **Ogni domanda porta con sé:**
  - perché conta, in mezza frase;
  - da 2 a 4 risposte concrete, già pensate;
  - **la tua risposta consigliata**, con il motivo.

  L'utente deve poter rispondere con una parola o un tocco.
- **Se hai lo strumento delle domande a scelta (AskUserQuestion), usalo.**
  - Metti per prima la risposta consigliata, con "(Consigliata)" nel nome.
  - Aggiungi una descrizione breve per ogni scelta.
  - L'utente può sempre scrivere altro.
  - La domanda deve stare in piedi da sola: l'utente potrebbe vedere solo la finestra della domanda, quindi mettici dentro il contesto che serve.
  - Senza lo strumento, scrivi le scelte come A, B, C.
- **Domande sul suo mondo, non sul tuo.** Chiedi come apparirà, cosa succederà quando…, chi lo userà, cosa deve provare chi lo usa. Le scelte tecniche che l'utente non può valutare le prendi tu e le scrivi nel riepilogo.

  | Così no | Così sì |
  |---|---|
  | "Che database vuoi usare?" | "Le prenotazioni devono restare salvate anche se cambi telefono?" |

- **Dopo ogni risposta:**
  - conferma in breve cosa hai preso ("Ok: …") e passa alla prossima;
  - se la risposta contraddice una precedente o una regola già data, fallo notare subito e chiedi quale vale;
  - se apre un ramo nuovo, aggiungilo all'albero.
- **"Non lo so" o "decidi tu":** prendi la tua consigliata e segnala che è una scelta tua. Finisce nel riepilogo tra le ipotesi, così l'utente la può cambiare.
- **Fai vedere a che punto siete**, con una stima onesta: "Domanda 3 · me ne restano circa 4".
- **Scava dove serve:**
  - casi limite e "cosa succede se…";
  - cosa NON deve fare o cambiare;
  - come capiremo che funziona;
  - cosa viene prima se non c'è tempo per tutto;
  - vincoli: tempo, soldi, dispositivi, cose da non rompere.
- **Niente domande di cortesia o con la risposta ovvia:** quelle diventano ipotesi nel riepilogo.

## 3. Quando fermarsi

Ti fermi quando ogni ramo importante dell'albero ha una risposta, o un'ipotesi dichiarata, e puoi scrivere il riepilogo senza nessun "forse".

- Se l'utente dice "basta" o "vai", fermati subito e fai il riepilogo con le ipotesi che mancano.
- Non c'è un numero fisso: una richiesta piccola ne vuole 2 o 3, un progetto nuovo anche 15 o 20.
- Dopo 10 domande, raggruppa per tema quelle rimaste. Poi chiedi se vuole continuare o se gli vanno bene le tue proposte.

## 4. Il riepilogo

Usa sempre questo schema, breve e concreto:

```
Cosa ho capito
- Obiettivo: una frase.
- Cosa farò: punti concreti, che si possono controllare.
- Cosa non farò: quello che resta fuori o non va toccato.
- Come capiremo che è fatto bene: la prova, lo screenshot, il risultato da vedere.
- Scelte mie: le ipotesi che ho preso io e che puoi cambiare.
- Ancora da decidere: solo se resta qualcosa.
```

Poi chiedi: "È giusto? Posso partire?" Non iniziare il lavoro prima del sì. Se l'utente corregge qualcosa, aggiorna il riepilogo e chiedi conferma solo della parte cambiata.

Se il progetto ha una memoria delle chat (come `chatmap`), le scelte importanti del riepilogo vanno nelle note come regole o decisioni, così nelle sessioni dopo non si chiedono di nuovo.

## Esempio

Utente: "grill me: voglio un sito per il mio ristorante"

> Ho capito che vuoi un sito per il ristorante, ma non ancora a cosa deve servire soprattutto: parto da lì perché decide tutto il resto.
>
> **Domanda 1 · me ne restano circa 6.** Cosa deve fare prima di tutto chi apre il sito?
> A) Prenotare un tavolo *(consigliata: è quello che porta clienti, e il resto ci sta intorno)*
> B) Vedere menu, orari e dove siete
> C) Ordinare da asporto
> D) Altro

L'utente risponde "A". Allora la domanda dopo riguarda le prenotazioni (cosa succede quando i tavoli sono pieni), non i colori del sito: quelli arrivano più avanti, se servono.
