import type { Transaksi } from './types';

export type DenominationCounts = Record<number, number>;

export function calculateDenominationTotal(counts: DenominationCounts): number {
  let total = 0;
  for (const [nominalStr, count] of Object.entries(counts)) {
    const nominal = Number(nominalStr);
    const qty = Math.max(0, Math.floor(count || 0));
    if (Number.isFinite(nominal) && nominal > 0) {
      total += nominal * qty;
    }
  }
  return Math.round(total);
}

/**
 * Rule 13.3:
 * kasSeharusnya = kasAwal + Σ tunai transaksi selesai − Σ tunai dikembalikan (void/retur tunai disetujui)
 * Note: approved void/retur changes transaksi.status to 'void' | 'retur', so:
 *   - completed cash sales = sum(total) where metode==='tunai' && status==='selesai'
 *   - returned cash from approved cash voids/returs = sum(total) where metode==='tunai' && (status==='void' || status==='retur')
 *   Because a voided transaction was originally paid in cash and then refunded in cash,
 *   net cash from transactions in the shift = sum(selesai tunai).
 *   Wait: if we also accept explicit gross cash sales + refunds, both yield the exact same value:
 *   kasAwal + (grossCashSales - cashRefunds) = kasAwal + completedCashSales.
 *   To support both direct shift-transaction calculation and explicit refund deductions cleanly,
 *   we model `calculateExpectedCash(kasAwal, shiftTransactions)`.
 */
export function calculateExpectedCash(
  kasAwal: number,
  shiftTransactions: Pick<Transaksi, 'metode' | 'status' | 'total'>[],
): {
  kasAwal: number;
  tunaiPenjualanKotor: number;
  tunaiVoidRetur: number;
  tunaiBersih: number;
  kasSeharusnya: number;
} {
  let tunaiPenjualanKotor = 0;
  let tunaiVoidRetur = 0;

  for (const trx of shiftTransactions) {
    if (trx.metode !== 'tunai') continue;
    // Every cash transaction originally added cash to drawer, and void/retur refunded it.
    tunaiPenjualanKotor += Math.round(trx.total);
    if (trx.status === 'void' || trx.status === 'retur') {
      tunaiVoidRetur += Math.round(trx.total);
    }
  }

  const tunaiBersih = tunaiPenjualanKotor - tunaiVoidRetur;
  const kasSeharusnya = Math.round(kasAwal) + tunaiBersih;

  return {
    kasAwal: Math.round(kasAwal),
    tunaiPenjualanKotor,
    tunaiVoidRetur,
    tunaiBersih,
    kasSeharusnya,
  };
}

export type CashVarianceStatus = 'pas' | 'lebih' | 'kurang';

export function calculateCashVariance(
  kasAkhirDihitung: number,
  kasSeharusnya: number,
): {
  selisih: number;
  status: CashVarianceStatus;
  label: string;
} {
  const selisih = Math.round(kasAkhirDihitung) - Math.round(kasSeharusnya);
  if (selisih > 0) {
    return { selisih, status: 'lebih', label: 'Lebih' };
  }
  if (selisih < 0) {
    return { selisih, status: 'kurang', label: 'Kurang' };
  }
  return { selisih: 0, status: 'pas', label: 'Pas' };
}

