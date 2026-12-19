const idNumberFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});

/** Format integer Rupiah as `Rp 85.000`. */
export function formatRupiah(amount: number): string {
  const safeInt = Math.round(Number.isFinite(amount) ? amount : 0);
  const absFormatted = idNumberFormatter.format(Math.abs(safeInt));
  return safeInt < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

export function formatNumberId(value: number): string {
  return idNumberFormatter.format(Math.round(Number.isFinite(value) ? value : 0));
}

export function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isSafeInteger(parsed) ? parsed : 0;
}

export function computeChange(dibayar: number, total: number): {
  valid: boolean;
  kembalian: number;
  kurang: number;
} {
  const paid = Math.round(dibayar);
  const due = Math.round(total);
  if (paid < due) {
    return { valid: false, kembalian: 0, kurang: due - paid };
  }
  return { valid: true, kembalian: paid - due, kurang: 0 };
}

/**
 * Generates quick cash buttons:
 * Uang Pas + nearest multiples of 5k / 10k / 20k / 50k / 100k >= total,
 * deduplicated and capped at 5 options.
 */
export function computeQuickCashOptions(total: number): number[] {
  const safeTotal = Math.max(0, Math.round(total));
  if (safeTotal === 0) return [0];

  const options: number[] = [safeTotal];
  const steps = [5_000, 10_000, 20_000, 50_000, 100_000];

  for (const step of steps) {
    const candidate = Math.ceil(safeTotal / step) * step;
    if (candidate >= safeTotal && !options.includes(candidate)) {
      options.push(candidate);
    }
    const nextCandidate = candidate === safeTotal ? safeTotal + step : candidate;
    if (nextCandidate >= safeTotal && !options.includes(nextCandidate)) {
      options.push(nextCandidate);
    }
  }

  return options.sort((a, b) => a - b).slice(0, 5);
}

