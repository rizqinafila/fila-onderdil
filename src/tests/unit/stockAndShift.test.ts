import { describe, expect, it } from 'vitest';
import {
  calculateCashVariance,
  calculateDenominationTotal,
  calculateExpectedCash,
} from '../../domain/shift';
import {
  getProductStockSummary,
  getStockStatus,
  validateStockAdjustment,
} from '../../domain/stock';

describe('domain/stock', () => {
  it('classifies habis, menipis, and aman accurately', () => {
    expect(getStockStatus(0, 5)).toBe('habis');
    expect(getStockStatus(5, 5)).toBe('menipis');
    expect(getStockStatus(6, 5)).toBe('aman');
  });

  it('summarizes total stock across variants', () => {
    expect(getProductStockSummary([{ stok: 0 }, { stok: 3 }], 5)).toEqual({
      totalStok: 3,
      statusStok: 'menipis',
    });
    expect(getProductStockSummary([{ stok: 0 }, { stok: 0 }], 5)).toEqual({
      totalStok: 0,
      statusStok: 'habis',
    });
  });

  it('rejects negative physical stock adjustments', () => {
    expect(validateStockAdjustment(-1).ok).toBe(false);
    expect(validateStockAdjustment(0).ok).toBe(true);
  });
});

describe('domain/shift', () => {
  it('calculates total cash from Indonesian denominations', () => {
    const total = calculateDenominationTotal({
      100000: 2,
      50000: 1,
      20000: 2,
      5000: 3,
      500: 4,
    });
    expect(total).toBe(200000 + 50000 + 40000 + 15000 + 2000);
  });

  it('calculates kasSeharusnya accounting for cash sales and approved cash void/retur', () => {
    const res = calculateExpectedCash(250000, [
      { metode: 'tunai', status: 'selesai', total: 100000 },
      { metode: 'tunai', status: 'void', total: 40000 },
      { metode: 'qris', status: 'selesai', total: 80000 }, // non-cash excluded
    ]);
    expect(res.tunaiPenjualanKotor).toBe(140000);
    expect(res.tunaiVoidRetur).toBe(40000);
    expect(res.kasSeharusnya).toBe(350000);
  });

  it('computes cash variance labels (Pas / Lebih / Kurang)', () => {
    expect(calculateCashVariance(350000, 350000)).toEqual({
      selisih: 0,
      status: 'pas',
      label: 'Pas',
    });
    expect(calculateCashVariance(365000, 350000)).toEqual({
      selisih: 15000,
      status: 'lebih',
      label: 'Lebih',
    });
    expect(calculateCashVariance(330000, 350000)).toEqual({
      selisih: -20000,
      status: 'kurang',
      label: 'Kurang',
    });
  });
});

