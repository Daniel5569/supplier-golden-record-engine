# supplier-golden-record-engine: dettagli

Testo completo. La versione breve è nel [README](../README.md).

**Un golden record per fornitore, con la provenienza di ogni campo tracciata nel tempo.**

![NestJS](https://img.shields.io/badge/Backend-NestJS-E0234E?logo=nestjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/Frontend-React-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![DynamoDB](https://img.shields.io/badge/DynamoDB-4053D6?logo=amazondynamodb&logoColor=white)
![SQS](https://img.shields.io/badge/AWS%20SQS-FF9900?logo=amazonsqs&logoColor=white)
![Claude](https://img.shields.io/badge/LLM-Claude%20API-D97757)
![Docker](https://img.shields.io/badge/Docker%20Compose-2496ED?logo=docker&logoColor=white)

---

> **Stato:** dimostrazione con dati inventati e tre fonti simulate. Il modello (Claude) viene chiamato solo se si imposta una chiave, e solo per i campi ambigui: indirizzo, PEC, ATECO, ragione sociale. P.IVA e numero dipendenti seguono regole fisse. La confidenza la dichiara il modello stesso: non è stata misurata. **I test automatici sono ancora da scrivere** (c'è solo quello di esempio di NestJS).

## Il problema

Un'azienda che prova ad automatizzare qualsiasi processo sui propri fornitori eredita, prima ancora del problema di automazione, un problema di dati. Lo stesso fornitore arriva da un export ERP, da un data provider esterno e da una raccolta manuale, ciascuno con la propria versione della verità: P.IVA uguale ma indirizzi diversi, numero dipendenti che non torna, ragione sociale scritta in tre modi.

Questo motore ingerisce le tre fonti, deduplica i fornitori, isola i conflitti campo per campo, li fa risolvere a un agente con un punteggio di confidenza esplicito, e produce un **golden record** per fornitore con la provenienza di ogni singolo campo tracciata nel tempo. Sotto la soglia di confidenza, il merge finisce in una coda di revisione umana invece di essere applicato alla cieca.

Non è un prodotto di discovery o qualificazione fornitori: è lo strato di dati puliti che qualsiasi automazione seria su quei dati deve poter dare per scontato.

## Cosa si vede in 2 minuti

| Vista | Cosa mostra |
|---|---|
| **Dashboard** | Fornitori con punteggio di completezza e confidenza media, metriche aggregate (record ingeriti, duplicati collassati, conflitti risolti auto vs in revisione) |
| **Dettaglio fornitore** | Timeline di provenienza campo per campo: quale fonte ha detto cosa, quando, con quale confidenza e perché ha vinto |
| **Coda di revisione** | I merge a bassa confidenza in attesa di un umano, con accetta / rifiuta / modifica e audit trail |
| **Ingestion live** | Carichi un CSV e guardi la pipeline lavorare in tempo reale via SSE: i duplicati che collassano, i conflitti che si risolvono |

**Dashboard** — 499 record ingeriti, 364 golden record, 27% di duplicati collassati:

![Dashboard fornitori](screenshots/dashboard.png)

**Coda di revisione** — conflitti ambigui con il ragionamento dell'agente e le fonti a confronto:

![Coda di revisione](screenshots/review-queue.png)

**Ingestion live** — feed SSE connesso, pronto a mostrare la pipeline lavorare in tempo reale:

![Ingestion live](screenshots/ingestion-live.png)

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

Non è una scelta decorativa: ogni database fa il lavoro per cui è stato pensato.

- **DynamoDB** ospita `raw_events`: il log grezzo e immutabile di tutto ciò che arriva dalle fonti, chiave `sourceId + timestamp`. Carico di sola scrittura, alto volume, zero join, zero query relazionali: il caso d'uso da manuale per una tabella NoSQL append-only.
- **PostgreSQL** ospita il golden record consolidato (`suppliers`, `supplier_fields`, `review_queue_items`): dati interrogati, filtrati, aggregati per la dashboard e collegati fra loro (fornitore → campi → revisioni), più ricerca fuzzy via `pg_trgm`. Query relazionali su dati consolidati sono esattamente il terreno di un database SQL.
- Se il log grezzo finisse in Postgres crescerebbe senza controllo e senza un motivo relazionale per stare lì. Se il golden record finisse in DynamoDB perderemmo la ricerca full-text/trigram e le aggregazioni sul completeness score senza reinventare un motore di query.

## Stack

| Livello | Tecnologia |
|---|---|
| Backend | NestJS (TypeScript), API REST |
| Code asincrone | AWS SQS via LocalStack (`normalization-queue`) |
| Log grezzo | DynamoDB via LocalStack (`raw_events`) |
| Golden record | PostgreSQL + `pg_trgm` |
| Frontend | React + Vite + React Router DOM, Mantine + Tailwind, Zustand |
| Risoluzione conflitti | Regole deterministiche + Claude API (output JSON strutturato) |
| Deploy | Docker Compose, stack completo in locale |

## Come si esegue

Serve solo Docker e Node 18+.

```bash
cp .env.example .env
# opzionale: incolla una ANTHROPIC_API_KEY in .env per l'agente reale.
# senza chiave il sistema gira comunque in "demo mode": le regole deterministiche
# funzionano normalmente, i casi ambigui usano un fallback euristico a bassa
# confidenza che finisce sempre in coda di revisione (nessun comportamento nascosto).

docker compose up -d --build
# backend    -> http://localhost:3000
# frontend   -> http://localhost:5173
# LocalStack -> http://localhost:4566 (DynamoDB + SQS)
# Postgres   -> localhost:5432

node seed/seed.mjs
# popola ~350 fornitori sintetici con duplicati/conflitti iniettati (~30%)
# e scrive seed/fixtures/demo-upload.csv per la demo di ingestion live.
```

Poi apri `http://localhost:5173`: la dashboard si popola man mano che la coda drena gli eventi, la pagina "Ingestion live" permette di caricare `seed/fixtures/demo-upload.csv` e vedere la pipeline lavorare in tempo reale via SSE.

Per girare il backend fuori da Docker durante lo sviluppo: `cd backend && npm run start:dev` (richiede comunque Postgres e LocalStack in piedi, es. `docker compose up -d postgres localstack`).

## Cosa farei al secondo giro

1. **Matching probabilistico multi-segnale**: oggi la fuzzy match combina similarità del nome e dell'indirizzo con pesi fissi (0.7/0.3) e soglie statiche. Con più dati reali passerei a uno scoring pesato/allenato, o almeno a soglie calibrate su un dataset etichettato, invece di costanti scelte a mano.
2. **Multi-tenancy**: lo schema attuale assume un solo spazio dati globale. Multi-tenant vero richiederebbe una colonna tenant su ogni tabella, isolamento a livello di query (o schema-per-tenant), e la stessa attenzione su code SQS e tabelle DynamoDB.
3. **Backpressure e retry sulla coda**: il consumer SQS attuale fa un long-poll semplice e cancella il messaggio dopo il tentativo, riuscito o no. In produzione servirebbero una dead-letter queue, retry con backoff, e un limite di concorrenza per non saturare Postgres durante un import massivo.

## Scope volutamente escluso

Niente auth, niente multi-tenant reale (vedi sopra), niente discovery o qualificazione di nuovi fornitori, niente invio email: questo repo dimostra lo strato di dati puliti, non un prodotto di prospecting.
