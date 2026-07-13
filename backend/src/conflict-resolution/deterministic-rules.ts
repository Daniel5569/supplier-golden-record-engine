/** Fields that legitimately change over time; freshest source wins, no LLM needed. */
export const VOLATILE_FIELDS = new Set(['numero_dipendenti']);

/** Identity fields where a designated authoritative source should always win on conflict. */
export const IDENTITY_FIELDS = new Set(['piva']);

/**
 * erp_csv = the company's own system of record (authoritative for identity).
 * data_provider = external registry feed (trusted but secondary).
 * scraped = unverified, lowest authority.
 */
export const SOURCE_AUTHORITY: Record<string, number> = {
  erp_csv: 3,
  data_provider: 2,
  scraped: 1,
};

export type FieldBucket = 'volatile' | 'identity' | 'ambiguous';

export function classifyField(fieldName: string): FieldBucket {
  if (VOLATILE_FIELDS.has(fieldName)) return 'volatile';
  if (IDENTITY_FIELDS.has(fieldName)) return 'identity';
  return 'ambiguous';
}

export interface DeterministicOutcome {
  value: string;
  confidence: number;
  reasoning: string;
}

export function resolveVolatileByRecency(
  oldValue: string,
  oldTimestamp: Date,
  oldSource: string,
  newValue: string,
  newTimestamp: Date,
  newSource: string,
): DeterministicOutcome {
  const newerIsIncoming = newTimestamp.getTime() >= oldTimestamp.getTime();
  const winner = newerIsIncoming
    ? { value: newValue, timestamp: newTimestamp, source: newSource }
    : { value: oldValue, timestamp: oldTimestamp, source: oldSource };
  const loser = newerIsIncoming
    ? { source: oldSource, timestamp: oldTimestamp }
    : { source: newSource, timestamp: newTimestamp };

  return {
    value: winner.value,
    confidence: 0.9,
    reasoning: `Regola deterministica per campi volatili: fonte "${winner.source}" (${winner.timestamp.toISOString()}) e' piu' recente di "${loser.source}" (${loser.timestamp.toISOString()}), quindi vince.`,
  };
}

export function resolveIdentityByAuthority(
  oldValue: string,
  oldSource: string,
  newValue: string,
  newSource: string,
): DeterministicOutcome {
  const oldAuthority = SOURCE_AUTHORITY[oldSource] ?? 0;
  const newAuthority = SOURCE_AUTHORITY[newSource] ?? 0;
  const incomingWins = newAuthority >= oldAuthority;
  const winner = incomingWins ? { value: newValue, source: newSource } : { value: oldValue, source: oldSource };
  const loserSource = incomingWins ? oldSource : newSource;

  return {
    value: winner.value,
    confidence: 0.95,
    reasoning: `Regola deterministica per campi identificativi: fonte "${winner.source}" e' considerata piu' autorevole di "${loserSource}" su questo campo.`,
  };
}
