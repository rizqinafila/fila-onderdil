import type { ItemTrx, VoidReturJenis } from './types';

export type ReturDisposition = 'kembalikan' | 'rusak';

export interface StockRestorationDelta {
  varianId: string;
  deltaQty: number;
  reason: 'void' | 'retur_kembalikan' | 'retur_rusak';
}

/**
 * Q-004 rule:
 * - Void -> stock automatically returns.
 * - Retur -> admin chooses 'kembalikan' (returns to sellable stock) or 'rusak' (no sellable stock return).
 */
export function computeVoidReturStockEffects(
  items: Pick<ItemTrx, 'varianId' | 'qty'>[],
  jenis: VoidReturJenis,
  returDisposition: ReturDisposition = 'kembalikan',
): StockRestorationDelta[] {
  if (jenis === 'void') {
    return items.map((item) => ({
      varianId: item.varianId,
      deltaQty: item.qty,
      reason: 'void',
    }));
  }

  if (returDisposition === 'kembalikan') {
    return items.map((item) => ({
      varianId: item.varianId,
      deltaQty: item.qty,
      reason: 'retur_kembalikan',
    }));
  }

  return items.map((item) => ({
    varianId: item.varianId,
    deltaQty: 0,
    reason: 'retur_rusak',
  }));
}

