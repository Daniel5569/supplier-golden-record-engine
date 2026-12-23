# supplier-golden-record-engine

Mette insieme i dati dello stesso fornitore quando arrivano da più elenchi diversi, e ne ricava una scheda sola.

È una dimostrazione con dati inventati e tre fonti simulate. Non c'è una demo online.

![Elenco dei fornitori con record letti, duplicati uniti e conflitti da rivedere](docs/screenshots/dashboard.png)

## Come funziona

1. Entrano tre elenchi: il gestionale, un fornitore di dati esterno e una raccolta manuale.
2. Il programma riconosce i doppioni con la partita IVA o, se manca, con nome e indirizzo simili.
3. Quando due fonti dicono cose diverse, regole fisse decidono su partita IVA e numero di dipendenti.
4. Sugli altri campi propone un valore. Se è poco sicuro, lo mette in una coda e decide una persona.
5. Ogni dato conserva la sua storia: da quale fonte arriva, quando e perché è stato scelto.

## Come provarlo

Servono Docker e Node 18 o successivo.

```bash
cp .env.example .env
docker compose up -d --build
node seed/seed.mjs
```

Poi apri `http://localhost:5173`. Il comando `seed` crea circa 350 fornitori inventati.

## Fatto con

NestJS, TypeScript, React, PostgreSQL, DynamoDB e SQS simulati con LocalStack, Claude API, Docker Compose.

## Cosa funziona e cosa no

- Funzionano: unione dei doppioni, regole fisse, coda di revisione, storia di ogni campo, caricamento di un CSV.
- Il modello di IA (Claude) viene chiamato solo se imposti una chiave, e solo per indirizzo, PEC, codice ATECO e ragione sociale. Senza chiave, questi casi vanno tutti in revisione.
- La sicurezza di ogni proposta la dichiara il modello stesso: non è stata misurata.
- I test automatici sono ancora da scrivere: c'è solo quello di esempio di NestJS.
- Se la lettura di una riga fallisce, non viene ritentata.
- Non c'è un accesso con password e non separa i dati di aziende diverse.

Altro: [dettagli tecnici](docs/DETTAGLI.md).
