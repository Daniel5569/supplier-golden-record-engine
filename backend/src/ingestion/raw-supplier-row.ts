export type IngestionSource = 'erp_csv' | 'data_provider' | 'scraped';

export interface RawSupplierRow {
  ragione_sociale: string;
  piva?: string;
  indirizzo?: string;
  citta?: string;
  cap?: string;
  numero_dipendenti?: number | string;
  pec?: string;
  codice_ateco?: string;
  /** ISO timestamp representing when the source observed this data (defaults to now). */
  timestamp?: string;
}
