/** Format integer Rupiah amount into Indonesian currency display (e.g. Rp5.000.000). */
export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = new Intl.NumberFormat('id-ID').format(Math.abs(safe));
  return safe < 0 ? `-Rp${formatted}` : `Rp${formatted}`;
}

/**
 * Parse currency strings (e.g. "Rp 5.000.000", "5,000,000", "5.000.000") or numbers
 * into a non-negative integer Rupiah value, returning null when invalid.
 */
export function parseRupiahInput(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;

  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val < 0) return null;
    return Math.round(val);
  }

  const raw = String(val).trim();
  if (!raw) return null;
  if (raw.startsWith('-')) return null;

  // Strip currency symbol and spaces
  let cleaned = raw.replace(/rp/gi, '').replace(/\s+/g, '');

  // Handle decimal suffix like ",00" or ".00"
  cleaned = cleaned.replace(/[,.]00$/, '');

  // Remove thousand separators
  cleaned = cleaned.replace(/[.,]/g, '');

  if (!/^\d+$/.test(cleaned)) return null;

  const parsed = Number.parseInt(cleaned, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return null;

  return parsed;
}

/** Derive payment status label from initial, paid, and remaining amounts. */
export function getArrearStatus(
  initial: number,
  paid: number,
  remaining: number
): 'Lunas' | 'Cicilan' | 'Belum Lunas' {
  if (remaining <= 0) return 'Lunas';
  if (paid > 0 && remaining < initial) return 'Cicilan';
  return 'Belum Lunas';
}
