export type Role = 'admin' | 'kasir';

export interface User {
  id: string;
  nama: string;
  username: string;
  email?: string;
  role: Role;
  pinHash: string;
  pinSalt: string;
  aktif: boolean;
  gagalPin: number;
  terkunciSampai?: string;
  createdAt: string;
}

export type UserPublic = Pick<User, 'id' | 'nama' | 'username' | 'role'>;

export interface UserAdminView {
  id: string;
  nama: string;
  username: string;
  email?: string;
  role: Role;
  aktif: boolean;
  gagalPin: number;
  terkunciSampai?: string;
  createdAt: string;
}

export interface Kategori {
  id: string;
  nama: string;
}

export interface Barang {
  id: string;
  kodeBarang: string;
  barcode?: string;
  nama: string;
  merek: string;
  kategoriId: string;
  fotoUrl: string;
  satuan: string;
  aktif: boolean;
  batasMinStok: number;
  lokasiRak?: string;
  createdAt: string;
  lastSoldAt?: string;
}

export interface Varian {
  id: string;
  barangId: string;
  label: string;
  catatanKompatibilitas?: string;
  hargaBeli: number; // ADMIN ONLY — stripped before reaching kasir!
  hargaJual: number;
  hargaGrosir?: number;
  minQtyGrosir?: number;
  stok: number;
  barcode?: string;
}

export type VarianKasirView = Omit<Varian, 'hargaBeli'>;

export interface BarangKasirView extends Barang {
  kategoriNama: string;
  varians: VarianKasirView[];
  totalStok: number;
  statusStok: StockStatus;
}

export interface BarangAdminView extends Barang {
  kategoriNama: string;
  varians: Varian[];
  totalStok: number;
  statusStok: StockStatus;
}

export type StockStatus = 'aman' | 'menipis' | 'habis';

export interface AlamatPemasok {
  jalan: string;
  kota: string;
  provinsi: string;
  kodePos: string;
}

export interface Pemasok {
  id: string;
  nama: string;
  kategoriDipasok: string[];
  kontakWA: string;
  alamat: AlamatPemasok;
  petaUrl?: string;
  leadTimeHari: number;
  syaratBayar: string;
  catatanKualitas?: string;
  aktif: boolean;
}

export interface HargaPemasok {
  id: string;
  pemasokId: string;
  varianId: string;
  hargaBeli: number;
  updatedAt: string;
}

export interface BarangMasukItem {
  varianId: string;
  qty: number;
  hargaBeli: number;
}

export interface BarangMasuk {
  id: string;
  pemasokId: string;
  tanggal: string;
  items: BarangMasukItem[];
  totalNilai: number;
  dicatatOleh: string;
  catatan?: string;
  createdAt: string;
}

export interface KoreksiStokItem {
  varianId: string;
  stokSistem: number;
  stokFisik: number;
  selisih: number;
}

export interface KoreksiStok {
  id: string;
  tanggal: string;
  items: KoreksiStokItem[];
  alasan: string;
  dicatatOleh: string;
  createdAt: string;
}

export interface RiwayatStok {
  id: string;
  waktu: string;
  varianId: string;
  barangId: string;
  barangNama: string;
  varianLabel: string;
  jenis: 'masuk' | 'keluar' | 'koreksi' | 'void' | 'retur' | 'override';
  perubahan: number;
  stokSebelum: number;
  stokSesudah: number;
  referensiId?: string;
  keterangan: string;
  olehUserId: string;
  olehNama: string;
}

export type ShiftNama = 'Pagi' | 'Siang' | 'Sore' | 'Custom';

export interface JadwalShift {
  id: string;
  userId: string;
  tanggal: string; // YYYY-MM-DD
  namaShift: ShiftNama;
  mulai: string; // HH:mm
  selesai: string; // HH:mm
}

export interface Shift {
  id: string;
  userId: string;
  userName: string;
  scheduledShiftId?: string;
  bukaAt: string;
  kasAwal: number;
  tutupAt?: string;
  kasAkhirDihitung?: number;
  kasSeharusnya?: number;
  selisih?: number;
}

export interface ItemTrx {
  varianId: string;
  barangId: string;
  kodeBarang: string;
  namaBarang: string;
  varianLabel: string;
  qty: number;
  hargaSatuan: number;
  hargaBeliSnapshot?: number; // internal/admin only, omitted from kasir views
  isGrosir: boolean;
  subtotal: number;
  overrideAdminId?: string;
}

export type PaymentMethod = 'tunai' | 'qris' | 'transfer';
export type TransactionStatus = 'selesai' | 'void' | 'retur';
export type SyncStatus = 'tersinkron' | 'menunggu' | 'gagal';

export interface Transaksi {
  id: string;
  nomor: string;
  shiftId: string;
  kasirId: string;
  kasirNama: string;
  items: ItemTrx[];
  diskon: number;
  pajak: number;
  subtotal: number;
  total: number;
  metode: PaymentMethod;
  channelTransfer?: string;
  dibayar?: number;
  kembalian?: number;
  status: TransactionStatus;
  returDisposition?: 'kembalikan' | 'rusak';
  syncStatus: SyncStatus;
  pelanggan?: string;
  catatan?: string;
  createdAt: string;
}

export type VoidReturJenis = 'void' | 'retur';
export type VoidReturStatus = 'menunggu' | 'disetujui' | 'ditolak';

export interface PengajuanVoidRetur {
  id: string;
  transaksiId: string;
  transaksiNomor: string;
  transaksiTotal: number;
  metodeBayar: PaymentMethod;
  jenis: VoidReturJenis;
  alasan: string;
  catatan?: string;
  diajukanOleh: string;
  diajukanOlehNama: string;
  diajukanAt: string;
  status: VoidReturStatus;
  returDisposition?: 'kembalikan' | 'rusak';
  alasanPenolakan?: string;
  diputuskanOleh?: string;
  diputuskanOlehNama?: string;
  diputuskanAt?: string;
}

export interface LogAktivitas {
  id: string;
  waktu: string;
  userId: string;
  userNama: string;
  aksi: string;
  target: string;
  sebelum?: string;
  sesudah?: string;
}

export interface CartItem {
  varianId: string;
  barangId: string;
  kodeBarang: string;
  namaBarang: string;
  varianLabel: string;
  fotoUrl: string;
  satuan: string;
  hargaJual: number;
  hargaGrosir?: number;
  minQtyGrosir?: number;
  stokTersedia: number;
  qty: number;
  overrideAdminId?: string;
}

export interface DiscountInput {
  type: 'nominal' | 'persen';
  value: number;
}

export interface HeldOrder {
  id: string;
  label: string;
  kasirId: string;
  items: CartItem[];
  diskon: DiscountInput;
  catatan?: string;
  pelanggan?: string;
  createdAt: string;
}

export interface OfflineQueueItem {
  id: string;
  type: 'transaksi';
  payloadId: string;
  label: string;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

export interface StoreSettings {
  id: string;
  namaToko: string;
  alamatToko: string;
  teleponToko: string;
  emailPemilik: string;
  headerStruk: string;
  footerStruk: string;
  pajakAktif: boolean;
  pajakPersen: number;
  metodeAktif: {
    tunai: boolean;
    qris: boolean;
    transfer: boolean;
  };
}

export interface OtpChallenge {
  id: string;
  emailTujuan: string;
  codeHash: string;
  codeSalt: string;
  purpose: 'daftar_akun' | 'lupa_sandi';
  targetSummary: string;
  expiresAt: string;
  attempts: number;
  used: boolean;
  createdAt: string;
}

export interface ReportDaily {
  tanggal: string;
  omzet: number;
  jumlahTransaksi: number;
  rataRataTransaksi: number;
  perBarang: {
    barangId: string;
    varianId: string;
    nama: string;
    varianLabel: string;
    qty: number;
    omzet: number;
  }[];
  perMetode: {
    metode: PaymentMethod;
    jumlahTransaksi: number;
    total: number;
  }[];
  perKasir: {
    kasirId: string;
    kasirNama: string;
    jumlahTransaksi: number;
    total: number;
  }[];
  perJam: {
    jam: string;
    jumlahTransaksi: number;
    omzet: number;
  }[];
}

export interface ReportMonthly {
  tahun: number;
  bulan: number; // 1-12
  isInProgress: boolean;
  omzet: number;
  jumlahTransaksi: number;
  totalPembelian: number;
  totalHargaModal: number;
  labaKotor: number;
  pembandingBulanLalu: {
    omzetBulanLalu: number;
    selisihNominal: number;
    selisihPersen: number | null; // null when prev month is 0 and current > 0
  };
  trenHarian: {
    tanggal: string;
    hari: number;
    omzet: number;
    jumlahTransaksi: number;
  }[];
  perKategori: {
    kategoriId: string;
    kategoriNama: string;
    qty: number;
    omzet: number;
    laba: number;
  }[];
}

export type AnalyticsPeriod = 'hari' | 'minggu' | 'bulan' | 'tahun';

export interface ProductSalesRank {
  barangId: string;
  varianId: string;
  kodeBarang: string;
  namaBarang: string;
  varianLabel: string;
  kategoriNama: string;
  stok: number;
  batasMinStok: number;
  statusStok: StockStatus;
  qtyTerjual: number;
  omzet: number;
  laba: number;
  lastSoldAt?: string;
  daysSinceLastSold: number | null;
  ageDays: number;
  isTidakLaku: boolean;
  isPerluRestok: boolean;
  pemasokUtama?: {
    id: string;
    nama: string;
    kontakWA: string;
  };
}

export interface RestockItemRecommendation {
  barangId: string;
  varianId: string;
  kodeBarang: string;
  namaBarang: string;
  varianLabel: string;
  stok: number;
  batasMinStok: number;
  statusStok: StockStatus;
  qty30Hari: number;
  rataHarian30Hari: number;
  saranQty: number;
  hargaBeliTerakhir: number;
}

export interface RestockSupplierGroup {
  pemasok: Pemasok;
  items: RestockItemRecommendation[];
  estimasiTotal: number;
}

