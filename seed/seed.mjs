#!/usr/bin/env node
/**
 * Seeds the running backend with 300-400 synthetic Italian suppliers spread
 * across the three ingestion sources, with ~30% deliberate duplicates and
 * conflicts (address wording, employee counts, PEC, ATECO code) so the
 * dashboard/detail/review-queue views have something real to show.
 *
 * Usage: node seed/seed.mjs [--base-url http://localhost:3000] [--count 350]
 */

const args = process.argv.slice(2);
function argValue(name, fallback) {
  const idx = args.indexOf(`--${name}`);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

const BASE_URL = argValue('base-url', process.env.SEED_BASE_URL ?? 'http://localhost:3000');
const SUPPLIER_COUNT = Number(argValue('count', 350));

const LAST_NAMES = [
  'Rossi', 'Bianchi', 'Verdi', 'Ferrari', 'Esposito', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco',
  'Bruno', 'Gallo', 'Conti', 'Mancini', 'Costa', 'Giordano', 'Rizzo', 'Lombardi', 'Moretti', 'Barbieri',
  'Fontana', 'Santoro', 'Mariani', 'Rinaldi', 'Caruso', 'Ferrara', 'Galli', 'Martini', 'Leone', 'Longo',
  'Gentile', 'Martinelli', 'Vitale', 'Serra', 'Coppola', 'Marchetti', 'Cattaneo', 'Villa', 'Ferraro', 'Farina',
];

const BUSINESS_WORDS = [
  'Meccanica', 'Logistica', 'Costruzioni', 'Elettronica', 'Forniture Industriali', 'Impianti', 'Trasporti',
  'Packaging', 'Componentistica', 'Servizi Industriali', 'Automazione', 'Utensileria', 'Termoidraulica',
  'Metalli', 'Materie Plastiche', 'Tessile', 'Alimentare', 'Chimica Industriale', 'Ceramica', 'Lavorazioni Vetro',
];

const LEGAL_FORMS = ['S.r.l.', 'Srl', 'S.R.L.', 'S.p.A.', 'SpA', 'S.p.a.', 'S.n.c.', 'S.a.s.'];

const CITIES = [
  { city: 'Milano', cap: '20100' }, { city: 'Torino', cap: '10100' }, { city: 'Bergamo', cap: '24100' },
  { city: 'Brescia', cap: '25100' }, { city: 'Bologna', cap: '40100' }, { city: 'Modena', cap: '41100' },
  { city: 'Vicenza', cap: '36100' }, { city: 'Verona', cap: '37100' }, { city: 'Padova', cap: '35100' },
  { city: 'Treviso', cap: '31100' }, { city: 'Firenze', cap: '50100' }, { city: 'Prato', cap: '59100' },
  { city: 'Napoli', cap: '80100' }, { city: 'Bari', cap: '70100' }, { city: 'Roma', cap: '00100' },
  { city: 'Genova', cap: '16100' }, { city: 'Parma', cap: '43100' }, { city: 'Reggio Emilia', cap: '42100' },
  { city: 'Cuneo', cap: '12100' }, { city: 'Varese', cap: '21100' },
];

const STREET_NAMES = [
  'Europa', 'Roma', 'della Repubblica', 'Vittorio Emanuele', 'Garibaldi', 'della Liberta\'', 'Marconi',
  'Aldo Moro', 'del Lavoro', 'dell\'Industria', 'delle Officine', 'Gramsci', 'Mazzini', 'Verdi', 'Manzoni',
];

const STREET_PREFIXES = ['Via', 'V.', 'Viale', 'V.le', 'Corso', 'C.so', 'Piazza', 'P.zza'];

const ATECO_CODES = [
  '25.62.00', '28.99.00', '46.90.00', '52.29.21', '43.22.01', '22.29.09',
  '20.14.00', '27.90.00', '13.92.00', '10.71.00', '23.61.00', '33.12.00',
];

const SOURCES = ['erp_csv', 'data_provider', 'scraped'];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** Same checksum used by backend/src/common/piva.util.ts, run in reverse to mint valid numbers. */
function computeCheckDigit(base10) {
  let oddSum = 0;
  let evenSum = 0;
  for (let i = 0; i < 10; i++) {
    const digit = Number(base10[i]);
    if (i % 2 === 0) {
      oddSum += digit;
    } else {
      const doubled = digit * 2;
      evenSum += doubled > 9 ? doubled - 9 : doubled;
    }
  }
  return (10 - ((oddSum + evenSum) % 10)) % 10;
}

function generatePiva() {
  let base = '';
  for (let i = 0; i < 10; i++) base += randomInt(0, 9);
  return base + computeCheckDigit(base);
}

function daysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

function makeSupplier() {
  const { city, cap } = pick(CITIES);
  const legalForm = pick(LEGAL_FORMS);
  const ragioneSociale = `${pick(LAST_NAMES)} ${pick(BUSINESS_WORDS)} ${legalForm}`;
  const streetPrefix = pick(STREET_PREFIXES);
  const streetName = pick(STREET_NAMES);
  const civico = randomInt(1, 200);
  return {
    ragione_sociale: ragioneSociale,
    piva: generatePiva(),
    indirizzo: `${streetPrefix} ${streetName} ${civico}`,
    citta: city,
    cap,
    numero_dipendenti: randomInt(3, 400),
    pec: `${ragioneSociale.split(' ')[0].toLowerCase()}${randomInt(1, 999)}@pec.it`,
    codice_ateco: pick(ATECO_CODES),
  };
}

function withEmployeeConflict(base, timestamp) {
  const delta = randomInt(10, 150) * (Math.random() > 0.5 ? 1 : -1);
  return { ...base, numero_dipendenti: Math.max(1, base.numero_dipendenti + delta), timestamp };
}

function withAddressConflict(base, timestamp) {
  const streetPrefix = pick(STREET_PREFIXES);
  const streetName = pick(STREET_NAMES);
  return { ...base, indirizzo: `${streetPrefix} ${streetName} ${randomInt(1, 200)}`, timestamp };
}

function withPecConflict(base, timestamp) {
  return { ...base, pec: `${base.ragione_sociale.split(' ')[0].toLowerCase()}.amministrazione@pec.it`, timestamp };
}

function withAtecoConflict(base, timestamp) {
  return { ...base, codice_ateco: pick(ATECO_CODES), timestamp };
}

function withNameSpellingVariant(base, timestamp) {
  const parts = base.ragione_sociale.split(' ');
  const stem = parts.slice(0, -1).join(' ');
  return { ...base, ragione_sociale: `${stem} ${pick(LEGAL_FORMS)}`, piva: undefined, timestamp };
}

async function post(path, body, isForm = false) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: isForm ? undefined : { 'Content-Type': 'application/json' },
    body: isForm ? body : JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`POST ${path} -> ${res.status}: ${text}`);
  }
  return res.json();
}

function csvEscape(value) {
  const str = String(value ?? '');
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function rowsToCsv(rows) {
  const columns = ['ragione_sociale', 'piva', 'indirizzo', 'citta', 'cap', 'numero_dipendenti', 'pec', 'codice_ateco', 'timestamp'];
  const lines = [columns.join(',')];
  for (const row of rows) {
    lines.push(columns.map((c) => csvEscape(row[c])).join(','));
  }
  return lines.join('\n');
}

async function sendCsvBatch(rows) {
  if (!rows.length) return;
  const csv = rowsToCsv(rows);
  const form = new FormData();
  form.append('file', new Blob([csv], { type: 'text/csv' }), 'batch.csv');
  await post('/ingestion/csv', form, true);
}

async function sendProviderBatch(rows) {
  if (!rows.length) return;
  await post('/ingestion/provider', rows);
}

async function sendScrapedBatch(rows) {
  if (!rows.length) return;
  await post('/ingestion/scraped', { rows });
}

async function main() {
  console.log(`Seeding ${SUPPLIER_COUNT} synthetic Italian suppliers against ${BASE_URL} ...`);

  const trueSuppliers = Array.from({ length: SUPPLIER_COUNT }, makeSupplier);

  const bySource = { erp_csv: [], data_provider: [], scraped: [] };

  for (const supplier of trueSuppliers) {
    const primaryTimestamp = daysAgo(randomInt(1, 60));
    const primarySource = pick(SOURCES);
    bySource[primarySource].push({ ...supplier, timestamp: primaryTimestamp });

    // ~30% of suppliers get 1-2 conflicting duplicates from other sources.
    if (Math.random() < 0.3) {
      const conflictCount = randomInt(1, 2);
      const remainingSources = SOURCES.filter((s) => s !== primarySource);

      for (let i = 0; i < conflictCount; i++) {
        const conflictSource = pick(remainingSources);
        const conflictTimestamp = daysAgo(randomInt(0, 60));
        const conflictType = pick(['employees', 'address', 'pec', 'ateco', 'name']);

        let variant;
        switch (conflictType) {
          case 'employees':
            variant = withEmployeeConflict(supplier, conflictTimestamp);
            break;
          case 'address':
            variant = withAddressConflict(supplier, conflictTimestamp);
            break;
          case 'pec':
            variant = withPecConflict(supplier, conflictTimestamp);
            break;
          case 'ateco':
            variant = withAtecoConflict(supplier, conflictTimestamp);
            break;
          default:
            variant = withNameSpellingVariant(supplier, conflictTimestamp);
        }
        bySource[conflictSource].push(variant);
      }
    }
  }

  console.log(
    `Batches -> erp_csv: ${bySource.erp_csv.length}, data_provider: ${bySource.data_provider.length}, scraped: ${bySource.scraped.length}`,
  );

  const CHUNK = 25;
  for (let i = 0; i < bySource.erp_csv.length; i += CHUNK) {
    await sendCsvBatch(bySource.erp_csv.slice(i, i + CHUNK));
  }
  for (let i = 0; i < bySource.data_provider.length; i += CHUNK) {
    await sendProviderBatch(bySource.data_provider.slice(i, i + CHUNK));
  }
  for (let i = 0; i < bySource.scraped.length; i += CHUNK) {
    await sendScrapedBatch(bySource.scraped.slice(i, i + CHUNK));
  }

  console.log('Seed ingestion requests sent. The backend queue drains asynchronously in the background.');

  // Demo CSV for the Loom: some brand-new suppliers plus fresh duplicates of
  // already-seeded ones, so the "live ingestion" view has visible collapses.
  const freshSuppliers = Array.from({ length: 15 }, makeSupplier).map((s) => ({ ...s, timestamp: new Date().toISOString() }));
  const knownDuplicates = trueSuppliers
    .sort(() => Math.random() - 0.5)
    .slice(0, 35)
    .map((s) => withAddressConflict(s, new Date().toISOString()));

  const demoRows = [...freshSuppliers, ...knownDuplicates].sort(() => Math.random() - 0.5);
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const url = await import('node:url');
  const dir = path.dirname(url.fileURLToPath(import.meta.url));
  const fixturesDir = path.join(dir, 'fixtures');
  await fs.mkdir(fixturesDir, { recursive: true });
  const demoPath = path.join(fixturesDir, 'demo-upload.csv');
  await fs.writeFile(demoPath, rowsToCsv(demoRows));
  console.log(`Demo CSV for the Loom written to ${demoPath} (${demoRows.length} rows, upload it from the "Ingestion live" page).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
