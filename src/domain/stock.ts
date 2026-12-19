import type { StockStatus } from './types';

export function getStockStatus(stok: number, batasMinStok: number): StockStatus {
  if (stok <= 0) return 'habis';
  if (stok <= batasMinStok) return 'menipis';
  return 'aman';
}

export function getProductStockSummary(
  varians: { stok: number }[],
  batasMinStok: number,
): { totalStok: number; statusStok: StockStatus } {
  const totalStok = varians.reduce((sum, v) => sum + Math.max(0, v.stok), 0);
  return {
    totalStok,
    statusStok: getStockStatus(totalStok, batasMinStok),
  };
}

export function validateStockAdjustment(stokFisik: number): { ok: boolean; error?: string } {
  if (!Number.isFinite(stokFisik) || !Number.isInteger(stokFisik) || stokFisik < 0) {
    return { ok: false, error: 'Stok fisik tidak boleh kurang dari 0 dan harus bilangan bulat.' };
  }
  return { ok: true };
}

