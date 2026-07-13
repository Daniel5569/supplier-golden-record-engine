# supplier-golden-record-engine

Un'azienda che prova ad automatizzare qualsiasi processo sui propri fornitori eredita, prima ancora del problema di automazione, un problema di dati: lo stesso fornitore arriva da un export ERP, da un data provider esterno e da una raccolta manuale, ciascuno con la propria versione della verità. Questo motore ingerisce le tre fonti, deduplica i fornitori, isola i conflitti campo per campo, li fa risolvere a un agente con un punteggio di confidenza esplicito, e produce un "golden record" per fornitore con la provenienza di ogni singolo campo tracciata nel tempo. Sotto la soglia di confidenza, il merge finisce in una coda di revisione umana invece di essere applicato alla cieca.

Non è un prodotto di discovery o qualificazione fornitori: è lo strato di dati puliti che qualsiasi automazione seria su quei dati deve poter dare per scontato.

## Architettura

```mermaid
flowchart TD
    subgraph Sources["3 fonti simulate"]
        A1[Export ERP - CSV]
        A2[Data provider - push JSON]
        A3[Batch scraping]
    end

    A1 --> ING[Ingestion API - NestJS]
    A2 --> ING
    A3 --> ING

    ING -->|append-only| DDB[(DynamoDB raw_events\nvia LocalStack)]
    ING -->|enqueue| SQS[[SQS normalization-queue\nvia LocalStack]]

    SQS --> NORM[Normalization worker\nchecksum P.IVA, indirizzi, ragione sociale]
    NORM --> MATCH[Matching engine\nP.IVA esatta + fuzzy trigram pg_trgm]
    MATCH --> CONFLICT{Conflitto sul campo?}

    CONFLICT -->|no| PG[(PostgreSQL\ngolden record + provenienza)]
    CONFLICT -->|campo volatile / identificativo| RULES[Regole deterministiche\nrecency-wins / source-authority]
    CONFLICT -->|ambiguo| AGENT[Agente LLM - Claude API\nvalore + confidenza + ragionamento]

    RULES --> PG
    AGENT -->|confidenza >= 0.7| PG
    AGENT -->|confidenza < 0.7| REVIEW[Coda di revisione umana]
    REVIEW -->|accetta / modifica| PG

    PG --> FE[Frontend React\nDashboard, Dettaglio, Coda, Ingestion live]
```

## Perché DynamoDB qui, Postgres là

- **DynamoDB** ospita `raw_events`: il log grezzo e immutabile di tutto ciò che arriva dalle fonti, con chiave `sourceId + timestamp`. È un carico di sola scrittura, ad alto volume, senza join e senza bisogno di query relazionali: il caso d'uso da manuale per una tabella NoSQL append-only.
- **PostgreSQL** ospita il golden record consolidato (`suppliers`, `supplier_fields`, `review_queue_items`): dati che vengono interrogati, filtrati, aggregati per la dashboard e collegati fra loro (fornitore -> campi -> revisioni). Query relazionali su dati consolidati sono esattamente il terreno di un database SQL.
- La separazione non è decorativa: se il log grezzo finisse in Postgres crescerebbe senza controllo e senza un motivo relazionale per stare lì; se il golden record finisse in DynamoDB perderemmo la possibilità di fare ricerca full-text/trigram e aggregazioni sul completeness score senza reinventare un motore di query.

## Stack

- **Backend**: NestJS (TypeScript), API REST
- **Codeasincrone**: AWS SQS via LocalStack (`normalization-queue`)
- **DynamoDB** via LocalStack: `raw_events`, log immutabile di ingestion
- **PostgreSQL** (+ `pg_trgm`): golden record, matching fuzzy, coda di revisione
- **Frontend**: React + Vite + React Router DOM, Mantine + Tailwind, Zustand
- **LLM**: Claude API per la risoluzione dei conflitti ambigui, output JSON strutturato
- **Deploy**: `docker-compose` per l'intero stack in locale

## Come si esegue

```bash
cp .env.example .env
# opzionale: incolla una ANTHROPIC_API_KEY in .env per l'agente reale.
# senza chiave il sistema gira comunque in "demo mode": le regole deterministiche
# funzionano normalmente, i casi ambigui usano un fallback euristico a bassa
# confidenza che finisce sempre in coda di revisione (nessun comportamento nascosto).

docker compose up -d --build
# backend  -> http://localhost:3000
# frontend -> http://localhost:5173
# LocalStack -> http://localhost:4566 (DynamoDB + SQS)
# Postgres  -> localhost:5432

node seed/seed.mjs
# popola ~350 fornitori sintetici con duplicati/conflitti iniettati (~30%)
# e scrive seed/fixtures/demo-upload.csv per la demo di ingestion live.
```

Poi apri `http://localhost:5173`: la dashboard si popola man mano che la coda drena gli eventi, la pagina "Ingestion live" permette di caricare `seed/fixtures/demo-upload.csv` e vedere la pipeline lavorare in tempo reale via SSE.

Per girare il backend fuori da Docker durante lo sviluppo: `cd backend && npm run start:dev` (richiede comunque Postgres e LocalStack in piedi, es. `docker compose up -d postgres localstack`).

## Cosa farei al secondo giro

1. **Matching probabilistico multi-segnale**: oggi la fuzzy match combina similarità del nome e dell'indirizzo con pesi fissi (0.7/0.3) e soglie statiche. Con più dati reali passerei a un modello di scoring pesato/allenato (o almeno a soglie calibrate su un dataset etichettato), invece di costanti scelte a mano.
2. **Multi-tenancy**: lo schema attuale assume un solo "spazio dati" globale. Multi-tenant vero richiederebbe una colonna tenant su ogni tabella, isolamento a livello di query (o schema-per-tenant), e la stessa attenzione sulle code SQS e sulle tabelle DynamoDB.
3. **Backpressure e retry sulla coda**: il consumer SQS attuale fa un long-poll semplice e cancella il messaggio dopo il tentativo, riuscito o no. In produzione servirebbero una dead-letter queue, retry con backoff, e un limite di concorrenza per non saturare Postgres durante un import massivo.

## Scope volutamente escluso

Niente auth, niente multi-tenant reale (vedi sopra), niente discovery o qualificazione di nuovi fornitori, niente invio email: questo repo dimostra lo strato di dati puliti, non un prodotto di prospecting.
