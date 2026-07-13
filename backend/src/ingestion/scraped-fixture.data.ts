import { RawSupplierRow } from './raw-supplier-row';

/**
 * Default payload for POST /ingestion/scraped when no body is supplied —
 * simulates a batch picked up by a scraping job (no clean upstream schema,
 * looser formatting than the ERP export or the data provider feed).
 */
export const SCRAPED_FIXTURE: RawSupplierRow[] = [
  {
    ragione_sociale: 'Rossi Meccanica S.r.l.',
    piva: '01234567897',
    indirizzo: 'v.le Europa 12, Bergamo',
    numero_dipendenti: 45,
    pec: 'rossimeccanica@pec.it',
    codice_ateco: '25.62.00',
  },
  {
    ragione_sociale: 'Bianchi Logistica Srl',
    piva: '07654321098',
    indirizzo: 'c.so Vittorio Emanuele 88, Torino',
    numero_dipendenti: 12,
    pec: 'bianchilogistica@pec.it',
    codice_ateco: '52.29.21',
  },
];
