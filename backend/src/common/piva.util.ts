/**
 * Validates an Italian Partita IVA using the official checksum algorithm
 * (a Luhn-style check over 11 digits, last digit is the check digit).
 */
export function isValidPartitaIva(rawPiva: string): boolean {
  const piva = (rawPiva ?? '').replace(/\D/g, '');
  if (piva.length !== 11) return false;

  let oddSum = 0;
  let evenSum = 0;
  for (let i = 0; i < 10; i++) {
    const digit = Number(piva[i]);
    if (i % 2 === 0) {
      oddSum += digit;
    } else {
      const doubled = digit * 2;
      evenSum += doubled > 9 ? doubled - 9 : doubled;
    }
  }
  const checkDigit = (10 - ((oddSum + evenSum) % 10)) % 10;
  return checkDigit === Number(piva[10]);
}

export function normalizePartitaIva(rawPiva: string | null | undefined): string | null {
  if (!rawPiva) return null;
  const digits = rawPiva.replace(/\D/g, '');
  return digits.length === 11 ? digits : null;
}
