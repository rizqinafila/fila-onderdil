import { describe, expect, it } from 'vitest';
import {
  buildDailyReport,
  buildMonthlyReport,
  isDeadStock,
} from '../../domain/reports';
import {
  buildRestockWhatsAppMessage,
  computeRestockRecommendations,
  computeSuggestedOrderQty,
} from '../../domain/restock';
import type { Barang, Kategori, Pemasok, Transaksi, Varian } from '../../domain/types';

describe('domain/reports', () => {
  it('marks dead stock only when > 60 days unsold AND not a brand-new product (< 60 days)', () => {
    const now = new Date('2026-11-24T12:00:00Z');

    // Old item last sold 65 days ago -> dead stock
    expect(isDeadStock(true, '2026-06-01T00:00:00Z', '2026-09-19T00:00:00Z', now).isDead).toBe(
      true,
    );

    // Old item never sold (>60 days old) -> dead stock
    expect(isDeadStock(true, '2026-08-01T00:00:00Z', undefined, now).isDead).toBe(true);

    // Brand new item (15 days old), never sold -> NOT dead stock (FR-017)
    expect(isDeadStock(true, '2026-11-09T00:00:00Z', undefined, now).isDead).toBe(false);

    // Inactive item -> NOT dead stock
    expect(isDeadStock(false, '2026-01-01T00:00:00Z', undefined, now).isDead).toBe(false);
  });

  it('builds daily and monthly reports including MoM comparison when previous month = 0', () => {
    const cats: Kategori[] = [{ id: 'c1', nama: 'Ban dan Ban Dalam' }];
    const products: Barang[] = [
      {
        id: 'b1',
        kodeBarang: 'BAN-1',
        nama: 'Ban Luar',
        merek: 'Kenda',
        kategoriId: 'c1',
        fotoUrl: '',
        satuan: 'pcs',
        aktif: true,
        batasMinStok: 5,
        createdAt: '2026-01-01T00:00:00Z',
      },
    ];
    const variants: Varian[] = [
      {
        id: 'v1',
        barangId: 'b1',
        label: '27.5',
        hargaBeli: 70000,
        hargaJual: 100000,
        stok: 10,
      },
    ];
    const trxs: Transaksi[] = [
      {
        id: 't1',
        nomor: 'TRX-0001',
        shiftId: 's1',
        kasirId: 'k1',
        kasirNama: 'Budi',
        items: [
          {
            varianId: 'v1',
            barangId: 'b1',
            kodeBarang: 'BAN-1',
            namaBarang: 'Ban Luar',
            varianLabel: '27.5',
            qty: 2,
            hargaSatuan: 100000,
            hargaBeliSnapshot: 70000,
            isGrosir: false,
            subtotal: 200000,
          },
        ],
        diskon: 0,
        pajak: 0,
        subtotal: 200000,
        total: 200000,
        metode: 'tunai',
        status: 'selesai',
        syncStatus: 'tersinkron',
        createdAt: '2026-11-24T10:00:00.000Z',
      },
    ];

    const daily = buildDailyReport('2026-11-24', trxs);
    expect(daily.omzet).toBe(200000);
    expect(daily.jumlahTransaksi).toBe(1);

    const monthly = buildMonthlyReport({
      tahun: 2026,
      bulan: 11,
      transactions: trxs,
      barangMasuk: [],
      categories: cats,
      products,
      variants,
      nowDate: new Date('2026-11-24T12:00:00Z'),
    });

    expect(monthly.isInProgress).toBe(true);
    expect(monthly.omzet).toBe(200000);
    expect(monthly.totalHargaModal).toBe(140000);
    expect(monthly.labaKotor).toBe(60000);
    expect(monthly.pembandingBulanLalu.omzetBulanLalu).toBe(0);
    expect(monthly.pembandingBulanLalu.selisihNominal).toBe(200000);
    expect(monthly.pembandingBulanLalu.selisihPersen).toBeNull();
  });
});

describe('domain/restock', () => {
  it('computes saranQty using 30-day average * (leadTime + 7) - stock', () => {
    // 30 sold in 30 days -> avg 1/day; leadTime 3 + 7 = 10 -> target 10; stok 2 -> saran 8
    expect(computeSuggestedOrderQty(30, 3, 2)).toBe(8);
    expect(computeSuggestedOrderQty(1, 2, 10)).toBe(1);
  });

  it('flags top-25% selling low-stock items grouped by supplier and builds WA message', () => {
    const now = new Date('2026-11-24T12:00:00Z');
    const categories: Kategori[] = [{ id: 'c1', nama: 'Ban dan Ban Dalam' }];
    const suppliers: Pemasok[] = [
      {
        id: 'sup1',
        nama: 'CV Roda Jaya',
        kategoriDipasok: ['Ban dan Ban Dalam'],
        kontakWA: '081234567890',
        alamat: { jalan: 'Jl A', kota: 'Bandung', provinsi: 'Jawa Barat', kodePos: '40123' },
        leadTimeHari: 2,
        syaratBayar: 'COD',
        aktif: true,
      },
    ];
    const products: Barang[] = [
      {
        id: 'b1',
        kodeBarang: 'BAN-1',
        nama: 'Ban Luar',
        merek: 'Kenda',
        kategoriId: 'c1',
        fotoUrl: '',
        satuan: 'pcs',
        aktif: true,
        batasMinStok: 5,
        createdAt: '2026-01-01T00:00:00Z',
      },
    ];
    const variants: Varian[] = [
      { id: 'v1', barangId: 'b1', label: '27.5', hargaBeli: 70000, hargaJual: 100000, stok: 2 },
    ];
    const transactions: Transaksi[] = [
      {
        id: 't1',
        nomor: 'TRX-1',
        shiftId: 's1',
        kasirId: 'k1',
        kasirNama: 'Budi',
        items: [
          {
            varianId: 'v1',
            barangId: 'b1',
            kodeBarang: 'BAN-1',
            namaBarang: 'Ban Luar',
            varianLabel: '27.5',
            qty: 15,
            hargaSatuan: 100000,
            isGrosir: false,
            subtotal: 1500000,
          },
        ],
        diskon: 0,
        pajak: 0,
        subtotal: 1500000,
        total: 1500000,
        metode: 'tunai',
        status: 'selesai',
        syncStatus: 'tersinkron',
        createdAt: '2026-11-20T10:00:00Z',
      },
    ];

    const groups = computeRestockRecommendations({
      products,
      variants,
      categories,
      transactions,
      suppliers,
      supplierPrices: [{ id: 'hp1', pemasokId: 'sup1', varianId: 'v1', hargaBeli: 70000, updatedAt: '2026-11-01' }],
      nowDate: now,
    });

    expect(groups).toHaveLength(1);
    expect(groups[0].items[0].saranQty).toBeGreaterThanOrEqual(1);
    const msg = buildRestockWhatsAppMessage('CV Roda Jaya', 'Toko Maju Jaya', groups[0].items);
    expect(msg).toContain('Ban Luar (27.5)');
  });
});

