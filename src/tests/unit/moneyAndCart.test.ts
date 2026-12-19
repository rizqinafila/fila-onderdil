import { describe, expect, it } from 'vitest';
import {
  calculateCartTotals,
  getEffectiveUnitPrice,
  validateCartItemQuantity,
} from '../../domain/cart';
import {
  computeChange,
  computeQuickCashOptions,
  formatRupiah,
  parseRupiahInput,
} from '../../domain/money';

describe('domain/money', () => {
  it('formats Rupiah in id-ID integer style without decimals', () => {
    expect(formatRupiah(85000)).toBe('Rp 85.000');
    expect(formatRupiah(0)).toBe('Rp 0');
    expect(formatRupiah(-15000)).toBe('-Rp 15.000');
  });

  it('parses formatted Rupiah strings cleanly', () => {
    expect(parseRupiahInput('Rp 125.000')).toBe(125000);
    expect(parseRupiahInput('')).toBe(0);
  });

  it('computes cash change and rejects underpayment', () => {
    expect(computeChange(100000, 85000)).toEqual({ valid: true, kembalian: 15000, kurang: 0 });
    expect(computeChange(50000, 85000)).toEqual({ valid: false, kembalian: 0, kurang: 35000 });
  });

  it('generates deduplicated quick cash options >= total with max 5 options', () => {
    const opts = computeQuickCashOptions(43000);
    expect(opts[0]).toBe(43000);
    expect(opts.length).toBeLessThanOrEqual(5);
    expect(new Set(opts).size).toBe(opts.length);
    expect(opts.every((v) => v >= 43000)).toBe(true);
  });
});

describe('domain/cart', () => {
  it('applies wholesale price automatically when qty >= minQtyGrosir (Q-002)', () => {
    expect(getEffectiveUnitPrice(95000, 3, 88000, 4)).toEqual({
      unitPrice: 95000,
      isGrosir: false,
    });
    expect(getEffectiveUnitPrice(95000, 4, 88000, 4)).toEqual({
      unitPrice: 88000,
      isGrosir: true,
    });
  });

  it('computes integer subtotal, nominal/percent discount clamped to subtotal, and optional tax', () => {
    const items = [
      { hargaJual: 95000, hargaGrosir: 88000, minQtyGrosir: 4, qty: 4 }, // 352.000
      { hargaJual: 32000, qty: 1 }, // 32.000 -> subtotal 384.000
    ];

    const resNominal = calculateCartTotals(items, { type: 'nominal', value: 500000 });
    expect(resNominal.subtotal).toBe(384000);
    expect(resNominal.diskon).toBe(384000);
    expect(resNominal.total).toBe(0);

    const resPercent = calculateCartTotals(
      items,
      { type: 'persen', value: 10 },
      { aktif: true, persen: 11 },
    );
    expect(resPercent.diskon).toBe(38400);
    // afterDiscount = 345600; 11% = 38016
    expect(resPercent.pajak).toBe(38016);
    expect(resPercent.total).toBe(383616);
  });

  it('validates cart item stock unless admin override is granted', () => {
    expect(validateCartItemQuantity(0, 5).ok).toBe(false);
    expect(validateCartItemQuantity(4, 3).ok).toBe(false);
    expect(validateCartItemQuantity(1, 0, false).ok).toBe(false);
    expect(validateCartItemQuantity(1, 0, true).ok).toBe(true);
  });
});

