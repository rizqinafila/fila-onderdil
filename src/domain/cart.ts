import type { CartItem, DiscountInput } from './types';

export interface EffectivePriceResult {
  unitPrice: number;
  isGrosir: boolean;
}

export function getEffectiveUnitPrice(
  hargaJual: number,
  qty: number,
  hargaGrosir?: number,
  minQtyGrosir?: number,
): EffectivePriceResult {
  const cleanQty = Math.max(0, Math.floor(qty));
  if (
    hargaGrosir !== undefined &&
    hargaGrosir > 0 &&
    minQtyGrosir !== undefined &&
    minQtyGrosir > 0 &&
    cleanQty >= minQtyGrosir
  ) {
    return { unitPrice: Math.round(hargaGrosir), isGrosir: true };
  }
  return { unitPrice: Math.round(hargaJual), isGrosir: false };
}

export interface CartTotals {
  subtotal: number;
  diskon: number;
  pajak: number;
  total: number;
  totalQty: number;
}

export interface TaxConfig {
  aktif: boolean;
  persen: number;
}

export function calculateCartTotals(
  items: Pick<CartItem, 'hargaJual' | 'hargaGrosir' | 'minQtyGrosir' | 'qty'>[],
  discount: DiscountInput,
  tax: TaxConfig = { aktif: false, persen: 0 },
): CartTotals {
  let subtotal = 0;
  let totalQty = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.qty));
    const { unitPrice } = getEffectiveUnitPrice(
      item.hargaJual,
      qty,
      item.hargaGrosir,
      item.minQtyGrosir,
    );
    subtotal += qty * unitPrice;
    totalQty += qty;
  }

  let rawDiscount = 0;
  if (discount.type === 'persen') {
    const pct = Math.max(0, Math.min(100, discount.value));
    rawDiscount = Math.round((subtotal * pct) / 100);
  } else {
    rawDiscount = Math.max(0, Math.round(discount.value));
  }

  const diskon = Math.min(subtotal, rawDiscount);
  const afterDiscount = subtotal - diskon;
  const pajak = tax.aktif && tax.persen > 0 ? Math.round((afterDiscount * tax.persen) / 100) : 0;
  const total = afterDiscount + pajak;

  return { subtotal, diskon, pajak, total, totalQty };
}

export function validateCartItemQuantity(
  requestedQty: number,
  availableStock: number,
  allowOverride = false,
): { ok: boolean; error?: string } {
  const qty = Math.floor(requestedQty);
  if (!Number.isFinite(qty) || qty < 1) {
    return { ok: false, error: 'Jumlah harus angka minimal 1.' };
  }
  if (!allowOverride) {
    if (availableStock <= 0) {
      return {
        ok: false,
        error: 'Stok barang habis. Minta izin admin untuk menjual barang habis.',
      };
    }
    if (qty > availableStock) {
      return {
        ok: false,
        error: `Stok tinggal ${availableStock}. Kurangi jumlah.`,
      };
    }
  }
  return { ok: true };
}

