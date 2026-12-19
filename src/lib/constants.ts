export const PRODUCT_CATEGORIES = [
  'Ban dan Ban Dalam',
  'Rantai dan Gir',
  'Rem',
  'Setang dan Handle',
  'Sadel dan Seatpost',
  'Pedal',
  'Lampu dan Aksesori',
  'Perkakas',
  'Pelumas',
] as const;

export type ProductCategoryName = (typeof PRODUCT_CATEGORIES)[number];

export const RUPIAH_DENOMINATIONS = [
  100_000,
  50_000,
  20_000,
  10_000,
  5_000,
  2_000,
  1_000,
  500,
] as const;

export const MAX_PIN_ATTEMPTS = 5;
export const LOCKOUT_MINUTES = 15;
export const DEAD_STOCK_DAYS = 60;
export const RESTOCK_TOP_PERCENT = 0.25;
export const RESTOCK_SAFETY_DAYS = 7;
export const SESSION_TIMEOUT_MINUTES = 30;

export const UI_TERMS = {
  kodeBarang: 'Kode Barang',
  barangMasuk: 'Barang Masuk',
  barangTerjual: 'Barang Terjual',
  koreksiStok: 'Koreksi Stok',
  pesananTertahan: 'Pesanan Tertahan',
  batalkanTransaksi: 'Batalkan Transaksi',
  kasAwal: 'Kas Awal',
  stokMenipis: 'Stok Menipis',
  perluRestok: 'Perlu Restok',
  barangTidakLaku: 'Barang Tidak Laku',
} as const;

export const VOID_REASONS = [
  'Salah input barang atau jumlah',
  'Pelanggan membatalkan pembelian',
  'Barang rusak / cacat saat serah terima',
  'Salah ukuran / tidak cocok di sepeda pelanggan',
  'Lainnya',
] as const;

export const SHIFT_PRESETS = {
  Pagi: { mulai: '08:00', selesai: '14:00' },
  Siang: { mulai: '13:00', selesai: '19:00' },
  Sore: { mulai: '15:00', selesai: '21:00' },
  Custom: { mulai: '09:00', selesai: '17:00' },
} as const;

