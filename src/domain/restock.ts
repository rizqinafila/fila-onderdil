import { RESTOCK_SAFETY_DAYS, RESTOCK_TOP_PERCENT } from '../lib/constants';
import { getStockStatus } from './stock';
import type {
  Barang,
  HargaPemasok,
  Kategori,
  Pemasok,
  RestockItemRecommendation,
  RestockSupplierGroup,
  Transaksi,
  Varian,
} from './types';

export function computeSuggestedOrderQty(
  qty30Hari: number,
  leadTimeHari: number,
  currentStok: number,
  safetyDays = RESTOCK_SAFETY_DAYS,
): number {
  const rataHarian = qty30Hari / 30;
  const target = Math.ceil(rataHarian * (leadTimeHari + safetyDays));
  return Math.max(target - Math.max(0, currentStok), 1);
}

export function computeRestockRecommendations(params: {
  products: Barang[];
  variants: Varian[];
  categories: Kategori[];
  transactions: Transaksi[];
  suppliers: Pemasok[];
  supplierPrices: HargaPemasok[];
  nowDate?: Date;
}): RestockSupplierGroup[] {
  const nowDate = params.nowDate ?? new Date();
  const cutoff30Ms = nowDate.getTime() - 30 * 24 * 60 * 60 * 1000;

  const productMap = new Map(params.products.map((p) => [p.id, p]));
  const catMap = new Map(params.categories.map((c) => [c.id, c.nama]));
  const supplierMap = new Map(params.suppliers.filter((s) => s.aktif).map((s) => [s.id, s]));

  const priceByVarian = new Map<string, HargaPemasok>();
  for (const hp of params.supplierPrices) {
    const existing = priceByVarian.get(hp.varianId);
    if (!existing || hp.updatedAt > existing.updatedAt) {
      priceByVarian.set(hp.varianId, hp);
    }
  }

  const qty30Map = new Map<string, number>();
  for (const trx of params.transactions) {
    if (trx.status !== 'selesai') continue;
    const ms = Date.parse(trx.createdAt);
    if (Number.isNaN(ms) || ms < cutoff30Ms) continue;
    for (const item of trx.items) {
      qty30Map.set(item.varianId, (qty30Map.get(item.varianId) ?? 0) + item.qty);
    }
  }

  const activeVarians = params.variants.filter((v) => productMap.get(v.barangId)?.aktif);
  if (activeVarians.length === 0) return [];

  const sorted30 = activeVarians.map((v) => qty30Map.get(v.id) ?? 0).sort((a, b) => b - a);
  const topCount = Math.max(1, Math.ceil(sorted30.length * RESTOCK_TOP_PERCENT));
  const minLarisQty = Math.max(1, sorted30[topCount - 1] ?? 1);

  const grouped = new Map<string, { pemasok: Pemasok; items: RestockItemRecommendation[] }>();

  for (const variant of activeVarians) {
    const product = productMap.get(variant.barangId);
    if (!product) continue;

    const qty30 = qty30Map.get(variant.id) ?? 0;
    const isLaris = qty30 >= minLarisQty;
    const statusStok = getStockStatus(variant.stok, product.batasMinStok);

    if (!isLaris || (statusStok !== 'menipis' && statusStok !== 'habis')) {
      continue;
    }

    const hp = priceByVarian.get(variant.id);
    let supplier = hp ? supplierMap.get(hp.pemasokId) : undefined;
    if (!supplier) {
      const catName = catMap.get(product.kategoriId) ?? '';
      supplier =
        params.suppliers.find((s) => s.aktif && s.kategoriDipasok.includes(catName)) ??
        params.suppliers.find((s) => s.aktif);
    }
    if (!supplier) continue;

    const saranQty = computeSuggestedOrderQty(qty30, supplier.leadTimeHari, variant.stok);
    const hargaBeliTerakhir = hp?.hargaBeli ?? variant.hargaBeli;

    const group = grouped.get(supplier.id) ?? { pemasok: supplier, items: [] };
    group.items.push({
      barangId: product.id,
      varianId: variant.id,
      kodeBarang: product.kodeBarang,
      namaBarang: product.nama,
      varianLabel: variant.label,
      stok: variant.stok,
      batasMinStok: product.batasMinStok,
      statusStok,
      qty30Hari: qty30,
      rataHarian30Hari: Math.round((qty30 / 30) * 10) / 10,
      saranQty,
      hargaBeliTerakhir,
    });
    grouped.set(supplier.id, group);
  }

  return Array.from(grouped.values())
    .map((g) => ({
      pemasok: g.pemasok,
      items: g.items.sort((a, b) => a.stok - b.stok || b.qty30Hari - a.qty30Hari),
      estimasiTotal: g.items.reduce((sum, i) => sum + i.saranQty * i.hargaBeliTerakhir, 0),
    }))
    .sort((a, b) => b.items.length - a.items.length);
}

export function buildRestockWhatsAppMessage(
  supplierName: string,
  storeName: string,
  items: Pick<RestockItemRecommendation, 'namaBarang' | 'varianLabel' | 'saranQty'>[],
): string {
  const lines = items.map(
    (item, idx) => `${idx + 1}. ${item.namaBarang} (${item.varianLabel}) — ${item.saranQty} pcs`,
  );
  return [
    `Halo ${supplierName},`,
    `Kami dari ${storeName} ingin memesan stok barang berikut:`,
    ...lines,
    '',
    'Mohon konfirmasi ketersediaan dan estimasi pengiriman. Terima kasih.',
  ].join('\n');
}

