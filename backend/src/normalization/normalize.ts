import { RawSupplierRow } from '../ingestion/raw-supplier-row';
import { canonicalizeCompanyName, normalizeAddress } from '../common/normalize.util';
import { isValidPartitaIva, normalizePartitaIva } from '../common/piva.util';
import { NormalizedSupplierData } from './normalized-supplier-data';

export function normalizeRow(
  row: RawSupplierRow,
  source: string,
  sourceTimestamp: Date,
  rawEventSourceId: string,
): NormalizedSupplierData {
  const piva = normalizePartitaIva(row.piva);
  const addressParts = [row.indirizzo, row.citta, row.cap].filter(Boolean).join(', ');

  return {
    source,
    sourceTimestamp,
    rawEventSourceId,
    ragioneSociale: (row.ragione_sociale ?? '').trim(),
    ragioneSocialeCanonical: canonicalizeCompanyName(row.ragione_sociale ?? ''),
    piva,
    pivaValid: piva ? isValidPartitaIva(piva) : false,
    indirizzo: addressParts ? normalizeAddress(addressParts) : undefined,
    numeroDipendenti: row.numero_dipendenti !== undefined ? Number(row.numero_dipendenti) : undefined,
    pec: row.pec ? row.pec.trim().toLowerCase() : undefined,
    codiceAteco: row.codice_ateco ? row.codice_ateco.trim() : undefined,
  };
}
