import Dexie, { type Table } from 'dexie';
import type {
  Barang,
  BarangMasuk,
  CartItem,
  DiscountInput,
  HargaPemasok,
  HeldOrder,
  JadwalShift,
  Kategori,
  KoreksiStok,
  LogAktivitas,
  OfflineQueueItem,
  OtpChallenge,
  Pemasok,
  PengajuanVoidRetur,
  RiwayatStok,
  Shift,
  StoreSettings,
  Transaksi,
  User,
  Varian,
} from '../domain/types';

export interface CartDraftRecord {
  id: string; // 'active'
  items: CartItem[];
  diskon: DiscountInput;
  catatan: string;
  pelanggan: string;
  updatedAt: string;
}

export class KasirSepedaDB extends Dexie {
  users!: Table<User, string>;
  categories!: Table<Kategori, string>;
  products!: Table<Barang, string>;
  variants!: Table<Varian, string>;
  suppliers!: Table<Pemasok, string>;
  supplierPrices!: Table<HargaPemasok, string>;
  barangMasuk!: Table<BarangMasuk, string>;
  koreksiStok!: Table<KoreksiStok, string>;
  stockHistory!: Table<RiwayatStok, string>;
  schedules!: Table<JadwalShift, string>;
  shifts!: Table<Shift, string>;
  transactions!: Table<Transaksi, string>;
  voidRequests!: Table<PengajuanVoidRetur, string>;
  activityLogs!: Table<LogAktivitas, string>;
  heldOrders!: Table<HeldOrder, string>;
  offlineQueue!: Table<OfflineQueueItem, string>;
  cartDraft!: Table<CartDraftRecord, string>;
  settings!: Table<StoreSettings, string>;
  otpChallenges!: Table<OtpChallenge, string>;

  constructor(name = 'KasirSepedaDB') {
    super(name);
    this.version(1).stores({
      users: 'id, role, aktif',
      categories: 'id, nama',
      products: 'id, kodeBarang, barcode, kategoriId, aktif',
      variants: 'id, barangId, barcode, stok',
      suppliers: 'id, aktif',
      supplierPrices: 'id, pemasokId, varianId',
      barangMasuk: 'id, pemasokId, tanggal',
      koreksiStok: 'id, tanggal',
      stockHistory: 'id, waktu, varianId, barangId, jenis',
      schedules: 'id, userId, tanggal',
      shifts: 'id, userId, bukaAt, tutupAt',
      transactions: 'id, nomor, shiftId, kasirId, status, syncStatus, createdAt',
      voidRequests: 'id, transaksiId, status, diajukanAt',
      activityLogs: 'id, waktu, userId, aksi',
      heldOrders: 'id, kasirId, createdAt',
      offlineQueue: 'id, createdAt',
      cartDraft: 'id',
      settings: 'id',
    });
    this.version(2).stores({
      users: 'id, username, role, aktif',
    });
    this.version(3).stores({
      otpChallenges: 'id, expiresAt, used',
    });
    this.version(4).stores({
      users: 'id, username, email, role, aktif',
    });
  }
}

export const db = new KasirSepedaDB();

