export interface NormalizedSupplierData {
  source: string;
  sourceTimestamp: Date;
  rawEventSourceId: string;
  ragioneSociale: string;
  ragioneSocialeCanonical: string;
  piva: string | null;
  pivaValid: boolean;
  indirizzo?: string;
  numeroDipendenti?: number;
  pec?: string;
  codiceAteco?: string;
}
