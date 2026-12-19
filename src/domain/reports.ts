import { DEAD_STOCK_DAYS, RESTOCK_TOP_PERCENT } from '../lib/constants';
import { getStockStatus } from './stock';
import type {
  AnalyticsPeriod,
  Barang,
  BarangMasuk,
  Kategori,
  PaymentMethod,
  Pemasok,
  ProductSalesRank,
  ReportDaily,
  ReportMonthly,
  Transaksi,
  Varian,
} from './types';

function toLocalDateStr(isoString: string): string {
  const d = new Date(isoString);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildDailyReport(
  dateStr: string,
  transactions: Transaksi[],
): ReportDaily {
  const completed = transactions.filter(
    (t) => t.status === 'selesai' && toLocalDateStr(t.createdAt) === dateStr,
  );

  const omzet = completed.reduce((sum, t) => sum + t.total, 0);
  const jumlahTransaksi = completed.length;
  const rataRataTransaksi = jumlahTransaksi > 0 ? Math.round(omzet / jumlahTransaksi) : 0;

  const itemMap = new Map<
    string,
    { barangId: string; varianId: string; nama: string; varianLabel: string; qty: number; omzet: number }
  >();
  const metodeMap = new Map<PaymentMethod, { jumlahTransaksi: number; total: number }>([
    ['tunai', { jumlahTransaksi: 0, total: 0 }],
    ['qris', { jumlahTransaksi: 0, total: 0 }],
    ['transfer', { jumlahTransaksi: 0, total: 0 }],
  ]);
  const kasirMap = new Map<string, { kasirId: string; kasirNama: string; jumlahTransaksi: number; total: number }>();
  const jamMap = new Map<string, { jumlahTransaksi: number; omzet: number }>();

  for (const trx of completed) {
    const mEntry = metodeMap.get(trx.metode) ?? { jumlahTransaksi: 0, total: 0 };
    mEntry.jumlahTransaksi += 1;
    mEntry.total += trx.total;
    metodeMap.set(trx.metode, mEntry);

    const kEntry = kasirMap.get(trx.kasirId) ?? {
      kasirId: trx.kasirId,
      kasirNama: trx.kasirNama,
      jumlahTransaksi: 0,
      total: 0,
    };
    kEntry.jumlahTransaksi += 1;
    kEntry.total += trx.total;
    kasirMap.set(trx.kasirId, kEntry);

    const hour = new Date(trx.createdAt).getHours();
    const jamKey = `${String(hour).padStart(2, '0')}:00`;
    const jEntry = jamMap.get(jamKey) ?? { jumlahTransaksi: 0, omzet: 0 };
    jEntry.jumlahTransaksi += 1;
    jEntry.omzet += trx.total;
    jamMap.set(jamKey, jEntry);

    for (const item of trx.items) {
      const existing = itemMap.get(item.varianId) ?? {
        barangId: item.barangId,
        varianId: item.varianId,
        nama: item.namaBarang,
        varianLabel: item.varianLabel,
        qty: 0,
        omzet: 0,
      };
      existing.qty += item.qty;
      existing.omzet += item.subtotal;
      itemMap.set(item.varianId, existing);
    }
  }

  return {
    tanggal: dateStr,
    omzet,
    jumlahTransaksi,
    rataRataTransaksi,
    perBarang: Array.from(itemMap.values()).sort((a, b) => b.qty - a.qty || b.omzet - a.omzet),
    perMetode: Array.from(metodeMap.entries()).map(([metode, v]) => ({
      metode,
      jumlahTransaksi: v.jumlahTransaksi,
      total: v.total,
    })),
    perKasir: Array.from(kasirMap.values()).sort((a, b) => b.total - a.total),
    perJam: Array.from(jamMap.entries())
      .map(([jam, v]) => ({ jam, jumlahTransaksi: v.jumlahTransaksi, omzet: v.omzet }))
      .sort((a, b) => a.jam.localeCompare(b.jam)),
  };
}

export function buildMonthlyReport(params: {
  tahun: number;
  bulan: number; // 1..12
  transactions: Transaksi[];
  barangMasuk: BarangMasuk[];
  categories: Kategori[];
  products: Barang[];
  variants: Varian[];
  nowDate?: Date;
}): ReportMonthly {
  const { tahun, bulan, transactions, barangMasuk, categories, products, variants } = params;
  const now = params.nowDate ?? new Date();
  const isInProgress = now.getFullYear() === tahun && now.getMonth() + 1 === bulan;

  const prevMonth = bulan === 1 ? 12 : bulan - 1;
  const prevYear = bulan === 1 ? tahun - 1 : tahun;

  const productMap = new Map(products.map((p) => [p.id, p]));
  const variantMap = new Map(variants.map((v) => [v.id, v]));
  const catMap = new Map(categories.map((c) => [c.id, c.nama]));

  const currentTrxs = transactions.filter((t) => {
    if (t.status !== 'selesai') return false;
    const d = new Date(t.createdAt);
    return d.getFullYear() === tahun && d.getMonth() + 1 === bulan;
  });

  const prevTrxs = transactions.filter((t) => {
    if (t.status !== 'selesai') return false;
    const d = new Date(t.createdAt);
    return d.getFullYear() === prevYear && d.getMonth() + 1 === prevMonth;
  });

  const daysInMonth = new Date(tahun, bulan, 0).getDate();
  const dailyBuckets = new Map<number, { omzet: number; jumlahTransaksi: number }>();
  for (let day = 1; day <= daysInMonth; day++) {
    dailyBuckets.set(day, { omzet: 0, jumlahTransaksi: 0 });
  }

  let omzet = 0;
  let totalHargaModal = 0;

  const catBuckets = new Map<
    string,
    { kategoriId: string; kategoriNama: string; qty: number; omzet: number; laba: number }
  >();

  for (const trx of currentTrxs) {
    omzet += trx.total;
    const day = new Date(trx.createdAt).getDate();
    const dBucket = dailyBuckets.get(day);
    if (dBucket) {
      dBucket.omzet += trx.total;
      dBucket.jumlahTransaksi += 1;
    }

    for (const item of trx.items) {
      const variant = variantMap.get(item.varianId);
      const product = productMap.get(item.barangId);
      const hargaBeli = item.hargaBeliSnapshot ?? variant?.hargaBeli ?? 0;
      const modalItem = hargaBeli * item.qty;
      totalHargaModal += modalItem;

      if (product) {
        const catId = product.kategoriId;
        const catName = catMap.get(catId) ?? 'Lainnya';
        const cEntry = catBuckets.get(catId) ?? {
          kategoriId: catId,
          kategoriNama: catName,
          qty: 0,
          omzet: 0,
          laba: 0,
        };
        cEntry.qty += item.qty;
        cEntry.omzet += item.subtotal;
        cEntry.laba += item.subtotal - modalItem;
        catBuckets.set(catId, cEntry);
      }
    }
  }

  const omzetBulanLalu = prevTrxs.reduce((sum, t) => sum + t.total, 0);
  const selisihNominal = omzet - omzetBulanLalu;
  let selisihPersen: number | null = null;
  if (omzetBulanLalu > 0) {
    selisihPersen = Math.round(((omzet - omzetBulanLalu) / omzetBulanLalu) * 1000) / 10;
  } else if (omzet === 0) {
    selisihPersen = 0;
  }

  const totalPembelian = barangMasuk
    .filter((bm) => {
      const d = new Date(bm.tanggal);
      return d.getFullYear() === tahun && d.getMonth() + 1 === bulan;
    })
    .reduce((sum, bm) => sum + bm.totalNilai, 0);

  const trenHarian = Array.from(dailyBuckets.entries()).map(([hari, v]) => ({
    tanggal: `${tahun}-${String(bulan).padStart(2, '0')}-${String(hari).padStart(2, '0')}`,
    hari,
    omzet: v.omzet,
    jumlahTransaksi: v.jumlahTransaksi,
  }));

  return {
    tahun,
    bulan,
    isInProgress,
    omzet,
    jumlahTransaksi: currentTrxs.length,
    totalPembelian,
    totalHargaModal,
    labaKotor: omzet - totalHargaModal,
    pembandingBulanLalu: {
      omzetBulanLalu,
      selisihNominal,
      selisihPersen,
    },
    trenHarian,
    perKategori: Array.from(catBuckets.values()).sort((a, b) => b.omzet - a.omzet),
  };
}

function getPeriodCutoffMs(period: AnalyticsPeriod, nowDate: Date): number {
  const end = nowDate.getTime();
  switch (period) {
    case 'hari': {
      const start = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
      return start.getTime();
    }
    case 'minggu':
      return end - 7 * 24 * 60 * 60 * 1000;
    case 'bulan':
      return end - 30 * 24 * 60 * 60 * 1000;
    case 'tahun':
      return end - 365 * 24 * 60 * 60 * 1000;
  }
}

export function isDeadStock(
  aktif: boolean,
  createdAt: string,
  lastSoldAt: string | undefined,
  nowDate = new Date(),
): { isDead: boolean; daysSinceLastSold: number | null; ageDays: number } {
  const nowMs = nowDate.getTime();
  const createdMs = Date.parse(createdAt);
  const ageDays = Number.isNaN(createdMs)
    ? 0
    : Math.max(0, Math.floor((nowMs - createdMs) / (24 * 60 * 60 * 1000)));

  let daysSinceLastSold: number | null = null;
  if (lastSoldAt) {
    const soldMs = Date.parse(lastSoldAt);
    if (!Number.isNaN(soldMs)) {
      daysSinceLastSold = Math.max(0, Math.floor((nowMs - soldMs) / (24 * 60 * 60 * 1000)));
    }
  }

  if (!aktif) {
    return { isDead: false, daysSinceLastSold, ageDays };
  }

  // Rule 13.4 & FR-017: new product (< 60 days since created) is NOT marked dead stock
  if (daysSinceLastSold !== null) {
    return {
      isDead: daysSinceLastSold > DEAD_STOCK_DAYS,
      daysSinceLastSold,
      ageDays,
    };
  }
  return {
    isDead: ageDays > DEAD_STOCK_DAYS,
    daysSinceLastSold: null,
    ageDays,
  };
}

export function buildProductSalesAnalytics(params: {
  products: Barang[];
  variants: Varian[];
  categories: Kategori[];
  transactions: Transaksi[];
  suppliers: Pemasok[];
  supplierLinks: { pemasokId: string; varianId: string }[];
  period: AnalyticsPeriod;
  nowDate?: Date;
}): {
  terlaris: ProductSalesRank[];
  kurangLaku: ProductSalesRank[];
  tidakLaku: ProductSalesRank[];
} {
  const nowDate = params.nowDate ?? new Date();
  const cutoffMs = getPeriodCutoffMs(params.period, nowDate);
  const cutoff30Ms = nowDate.getTime() - 30 * 24 * 60 * 60 * 1000;

  const productMap = new Map(params.products.map((p) => [p.id, p]));
  const catMap = new Map(params.categories.map((c) => [c.id, c.nama]));
  const supplierMap = new Map(params.suppliers.map((s) => [s.id, s]));
  const varianToSupplier = new Map<string, Pemasok>();
  for (const link of params.supplierLinks) {
    if (!varianToSupplier.has(link.varianId)) {
      const sup = supplierMap.get(link.pemasokId);
      if (sup) varianToSupplier.set(link.varianId, sup);
    }
  }

  const periodStats = new Map<string, { qty: number; omzet: number; laba: number }>();
  const last30Qty = new Map<string, number>();

  for (const trx of params.transactions) {
    if (trx.status !== 'selesai') continue;
    const tMs = Date.parse(trx.createdAt);
    if (Number.isNaN(tMs)) continue;

    for (const item of trx.items) {
      if (tMs >= cutoff30Ms) {
        last30Qty.set(item.varianId, (last30Qty.get(item.varianId) ?? 0) + item.qty);
      }
      if (tMs >= cutoffMs) {
        const entry = periodStats.get(item.varianId) ?? { qty: 0, omzet: 0, laba: 0 };
        const modal = (item.hargaBeliSnapshot ?? 0) * item.qty;
        entry.qty += item.qty;
        entry.omzet += item.subtotal;
        entry.laba += item.subtotal - modal;
        periodStats.set(item.varianId, entry);
      }
    }
  }

  // Determine top 25% threshold from 30-day qty sold across active variants
  const activeVarians = params.variants.filter((v) => productMap.get(v.barangId)?.aktif);
  const sorted30 = activeVarians
    .map((v) => last30Qty.get(v.id) ?? 0)
    .sort((a, b) => b - a);
  const topCount = Math.max(1, Math.ceil(sorted30.length * RESTOCK_TOP_PERCENT));
  const minLarisQty = sorted30.length > 0 ? Math.max(1, sorted30[topCount - 1] ?? 1) : 1;

  const ranks: ProductSalesRank[] = [];

  for (const variant of activeVarians) {
    const product = productMap.get(variant.barangId);
    if (!product) continue;
    const stat = periodStats.get(variant.id) ?? { qty: 0, omzet: 0, laba: 0 };
    const statusStok = getStockStatus(variant.stok, product.batasMinStok);
    const deadInfo = isDeadStock(product.aktif, product.createdAt, product.lastSoldAt, nowDate);
    const qty30 = last30Qty.get(variant.id) ?? 0;
    const isLaris = qty30 >= minLarisQty;
    const isPerluRestok = isLaris && (statusStok === 'menipis' || statusStok === 'habis');

    let sup = varianToSupplier.get(variant.id);
    if (!sup) {
      sup = params.suppliers.find((s) =>
        s.kategoriDipasok.includes(catMap.get(product.kategoriId) ?? ''),
      );
    }

    ranks.push({
      barangId: product.id,
      varianId: variant.id,
      kodeBarang: product.kodeBarang,
      namaBarang: product.nama,
      varianLabel: variant.label,
      kategoriNama: catMap.get(product.kategoriId) ?? 'Lainnya',
      stok: variant.stok,
      batasMinStok: product.batasMinStok,
      statusStok,
      qtyTerjual: stat.qty,
      omzet: stat.omzet,
      laba: stat.laba,
      lastSoldAt: product.lastSoldAt,
      daysSinceLastSold: deadInfo.daysSinceLastSold,
      ageDays: deadInfo.ageDays,
      isTidakLaku: deadInfo.isDead,
      isPerluRestok,
      pemasokUtama: sup ? { id: sup.id, nama: sup.nama, kontakWA: sup.kontakWA } : undefined,
    });
  }

  const terlaris = [...ranks].sort((a, b) => b.qtyTerjual - a.qtyTerjual || b.omzet - a.omzet);
  const kurangLaku = [...ranks].sort((a, b) => a.qtyTerjual - b.qtyTerjual || a.omzet - b.omzet);
  const tidakLaku = ranks
    .filter((r) => r.isTidakLaku)
    .sort((a, b) => (b.daysSinceLastSold ?? b.ageDays) - (a.daysSinceLastSold ?? a.ageDays));

  return { terlaris, kurangLaku, tidakLaku };
}

