const LEGAL_SUFFIXES: Array<[RegExp, string]> = [
  [/\bs\.?p\.?a\.?\b/gi, 'SPA'],
  [/\bs\.?r\.?l\.?\s*(u\.?)?\b/gi, 'SRL'],
  [/\bs\.?n\.?c\.?\b/gi, 'SNC'],
  [/\bs\.?a\.?s\.?\b/gi, 'SAS'],
];

const STREET_PREFIXES: Array<[RegExp, string]> = [
  [/\bv\.le\b\.?/gi, 'VIALE'],
  [/\bv\.\s*(?=[A-Z])/gi, 'VIA '],
  [/\bvia\b/gi, 'VIA'],
  [/\bp\.zza\b\.?/gi, 'PIAZZA'],
  [/\bp\.za\b\.?/gi, 'PIAZZA'],
  [/\bpiazza\b/gi, 'PIAZZA'],
  [/\bc\.so\b\.?/gi, 'CORSO'],
  [/\bcorso\b/gi, 'CORSO'],
];

/** Canonicalizes a ragione sociale so different spellings of the same legal entity collapse to one key. */
export function canonicalizeCompanyName(name: string): string {
  let out = name.trim().toUpperCase();
  for (const [pattern, replacement] of LEGAL_SUFFIXES) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/\s+/g, ' ').trim();
}

/** Normalizes free-text Italian addresses: via/v. spelled out, extra whitespace collapsed, casing unified. */
export function normalizeAddress(address: string): string {
  let out = address.trim().toUpperCase();
  for (const [pattern, replacement] of STREET_PREFIXES) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').trim();
}
