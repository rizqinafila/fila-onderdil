import type { ReturDisposition } from '../domain/voidRetur';
import type {
  AnalyticsPeriod,
  BarangAdminView,
  BarangKasirView,
  BarangMasuk,
  CartItem,
  DiscountInput,
  HargaPemasok,
  HeldOrder,
  JadwalShift,
  Kategori,
  KoreksiStok,
  LogAktivitas,
  PaymentMethod,
  Pemasok,
  PengajuanVoidRetur,
  ProductSalesRank,
  ReportDaily,
  ReportMonthly,
  RestockSupplierGroup,
  RiwayatStok,
  Role,
  Shift,
  ShiftNama,
  StoreSettings,
  SyncStatus,
  Transaksi,
  UserAdminView,
  UserPublic,
  VarianKasirView,
} from '../domain/types';

export interface ServiceContext {
  actorUserId?: string;
  actorRole?: Role;
  actorName?: string;
  isOffline?: boolean;
  simulateLatency?: boolean;
  simulateError?: boolean;
  simulateQrisFail?: boolean;
  simulateTransferFail?: boolean;
}

export interface VerifyPinResult {
  user: UserPublic;
  sesi: {
    token: string;
    expiresAt: string;
  };
  todaySchedule: JadwalShift | null;
  outsideSchedule: boolean;
}

export interface OtpRequestResult {
  challengeId: string;
  maskedEmail: string;
  emailTujuan: string;
  expiresAt: string;
  simulatedOtpCode: string;
}

export interface ForgotPasswordOtpResult extends OtpRequestResult {
  userNama: string;
  userRole: Role;
}

export interface AuthService {
  listKaryawanAktif(): Promise<UserPublic[]>;
  login(username: string, kataSandi: string): Promise<VerifyPinResult>;
  requestAccountOtp(dto: {
    nama: string;
    username: string;
    email: string;
    kataSandi: string;
  }): Promise<OtpRequestResult>;
  register(dto: {
    nama: string;
    username: string;
    email: string;
    kataSandi: string;
    otpChallengeId: string;
    otpCode: string;
  }): Promise<UserPublic>;
  requestForgotPasswordOtp(username: string): Promise<ForgotPasswordOtpResult>;
  confirmForgotPassword(dto: {
    username: string;
    kataSandiBaru: string;
    otpChallengeId: string;
    otpCode: string;
  }): Promise<void>;
  verifyAdminOverride(username: string, kataSandi: string): Promise<{ admin: UserPublic }>;
  resetPassword(ctx: ServiceContext, userId: string, kataSandiBaru: string): Promise<void>;
}

export interface UpsertBarangDTO {
  id?: string;
  kodeBarang: string;
  barcode?: string;
  nama: string;
  merek: string;
  kategoriId: string;
  fotoUrl: string;
  satuan: string;
  batasMinStok: number;
  lokasiRak?: string;
  varians: {
    id?: string;
    label: string;
    catatanKompatibilitas?: string;
    hargaBeli: number;
    hargaJual: number;
    hargaGrosir?: number;
    minQtyGrosir?: number;
    stok: number;
    barcode?: string;
  }[];
}

export interface CatalogService {
  listCategories(): Promise<Kategori[]>;
  searchForKasir(
    ctx: ServiceContext,
    q: string,
    opts?: { kategoriId?: string; page?: number; pageSize?: number },
  ): Promise<{ items: BarangKasirView[]; total: number }>;
  listForAdmin(
    ctx: ServiceContext,
    q?: string,
    opts?: { kategoriId?: string; includeInactive?: boolean; page?: number; pageSize?: number },
  ): Promise<{ items: BarangAdminView[]; total: number }>;
  getByBarcode(ctx: ServiceContext, code: string): Promise<{
    barang: BarangKasirView;
    varian: VarianKasirView;
  } | null>;
  upsertBarang(ctx: ServiceContext, dto: UpsertBarangDTO): Promise<BarangAdminView>;
  nonaktifkan(ctx: ServiceContext, id: string, aktif: boolean): Promise<void>;
  importCsv(ctx: ServiceContext, csvText: string): Promise<{ imported: number; errors: string[] }>;
}

export interface BarangMasukDTO {
  pemasokId: string;
  tanggal: string;
  catatan?: string;
  items: { varianId: string; qty: number; hargaBeli: number }[];
}

export interface KoreksiStokDTO {
  tanggal: string;
  alasan: string;
  items: { varianId: string; stokFisik: number }[];
}

export interface StockService {
  masuk(ctx: ServiceContext, dto: BarangMasukDTO): Promise<BarangMasuk>;
  koreksi(ctx: ServiceContext, dto: KoreksiStokDTO): Promise<KoreksiStok>;
  riwayat(
    ctx: ServiceContext,
    filter?: { varianId?: string; jenis?: RiwayatStok['jenis']; limit?: number },
  ): Promise<RiwayatStok[]>;
  listMenipis(ctx: ServiceContext): Promise<BarangAdminView[]>;
}

export interface CreateTransactionDTO {
  shiftId: string;
  items: CartItem[];
  diskon: DiscountInput;
  metode: PaymentMethod;
  channelTransfer?: string;
  dibayar?: number;
  pelanggan?: string;
  catatan?: string;
}

export interface SalesService {
  buatTransaksi(ctx: ServiceContext, dto: CreateTransactionDTO): Promise<Transaksi>;
  tahan(
    ctx: ServiceContext,
    dto: { label: string; items: CartItem[]; diskon: DiscountInput; catatan?: string; pelanggan?: string },
  ): Promise<HeldOrder>;
  listTertahan(ctx: ServiceContext): Promise<HeldOrder[]>;
  hapusTertahan(ctx: ServiceContext, id: string): Promise<void>;
  riwayatHariIni(ctx: ServiceContext, shiftId?: string): Promise<Transaksi[]>;
}

export interface VoidService {
  ajukan(
    ctx: ServiceContext,
    dto: { transaksiId: string; jenis: 'void' | 'retur'; alasan: string; catatan?: string },
  ): Promise<PengajuanVoidRetur>;
  listMenunggu(ctx: ServiceContext): Promise<PengajuanVoidRetur[]>;
  listSemua(ctx: ServiceContext): Promise<PengajuanVoidRetur[]>;
  putuskan(
    ctx: ServiceContext,
    id: string,
    setuju: boolean,
    opts?: { returDisposition?: ReturDisposition; alasanPenolakan?: string },
  ): Promise<PengajuanVoidRetur>;
}

export interface ShiftService {
  buka(ctx: ServiceContext, userId: string, kasAwal: number, scheduledShiftId?: string): Promise<Shift>;
  tutup(ctx: ServiceContext, shiftId: string, kasAkhirDihitung: number): Promise<Shift>;
  aktifUntuk(userId: string): Promise<Shift | null>;
  listBerjalan(ctx: ServiceContext): Promise<Shift[]>;
  ringkasanTutupShift(
    ctx: ServiceContext,
    shiftId: string,
  ): Promise<{
    shift: Shift;
    transactions: Transaksi[];
    perMetode: Record<PaymentMethod, number>;
    kasSeharusnya: number;
    tunaiPenjualanKotor: number;
    tunaiVoidRetur: number;
    heldOrdersCount: number;
    unsyncedCount: number;
  }>;
}

export interface ScheduleService {
  list(rentang: { start: string; end: string }, userId?: string): Promise<JadwalShift[]>;
  upsert(
    ctx: ServiceContext,
    jadwal: { id?: string; userId: string; tanggal: string; namaShift: ShiftNama; mulai: string; selesai: string },
  ): Promise<JadwalShift>;
  hapus(ctx: ServiceContext, id: string): Promise<void>;
}

export interface ReportService {
  dashboardAdmin(ctx: ServiceContext): Promise<{
    omzetHariIni: number;
    jumlahTransaksiHariIni: number;
    terlarisHariIni: { nama: string; varianLabel: string; qty: number; omzet: number }[];
    jumlahBarangMenipis: number;
    perJamHariIni: { jam: string; omzet: number; jumlahTransaksi: number }[];
    voidMenungguCount: number;
    shiftBerjalan: Shift[];
  }>;
  harian(ctx: ServiceContext, tanggal: string): Promise<ReportDaily>;
  bulanan(ctx: ServiceContext, tahun: number, bulan: number): Promise<ReportMonthly>;
  barangLaku(
    ctx: ServiceContext,
    period: AnalyticsPeriod,
  ): Promise<{
    terlaris: ProductSalesRank[];
    kurangLaku: ProductSalesRank[];
    tidakLaku: ProductSalesRank[];
  }>;
  restock(ctx: ServiceContext): Promise<RestockSupplierGroup[]>;
}

export interface UpsertSupplierDTO {
  id?: string;
  nama: string;
  kategoriDipasok: string[];
  kontakWA: string;
  alamat: {
    jalan: string;
    kota: string;
    provinsi: string;
    kodePos: string;
  };
  petaUrl?: string;
  leadTimeHari: number;
  syaratBayar: string;
  catatanKualitas?: string;
  aktif: boolean;
}

export interface SupplierService {
  list(ctx: ServiceContext): Promise<Pemasok[]>;
  detail(
    ctx: ServiceContext,
    id: string,
  ): Promise<{
    pemasok: Pemasok;
    barangDipasok: {
      barangId: string;
      varianId: string;
      kodeBarang: string;
      namaBarang: string;
      varianLabel: string;
      hargaBeli: number;
      stok: number;
    }[];
    riwayatMasuk: BarangMasuk[];
    totalPembelian: number;
    hargaPemasok: HargaPemasok[];
  }>;
  upsert(ctx: ServiceContext, dto: UpsertSupplierDTO): Promise<Pemasok>;
  toggleAktif(ctx: ServiceContext, id: string, aktif: boolean): Promise<void>;
}

export interface UserService {
  listAll(ctx: ServiceContext): Promise<UserAdminView[]>;
  create(
    ctx: ServiceContext,
    dto: {
      nama: string;
      username: string;
      email: string;
      kataSandi: string;
      otpChallengeId: string;
      otpCode: string;
    },
  ): Promise<UserAdminView>;
  toggleAktif(ctx: ServiceContext, userId: string, aktif: boolean): Promise<void>;
  unlockAccount(ctx: ServiceContext, userId: string): Promise<void>;
  listLogs(ctx: ServiceContext, limit?: number): Promise<LogAktivitas[]>;
}

export interface SettingsService {
  get(): Promise<StoreSettings>;
  update(ctx: ServiceContext, patch: Partial<Omit<StoreSettings, 'id'>>): Promise<StoreSettings>;
}

export interface SyncService {
  pendingCount(): Promise<number>;
  flush(ctx: ServiceContext): Promise<{ synced: number; failed: number; status: SyncStatus | 'online' }>;
}

