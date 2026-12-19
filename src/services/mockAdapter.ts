import { calculateCartTotals, getEffectiveUnitPrice } from '../domain/cart';
import { parseCatalogCsv } from '../domain/csvImport';
import { computeChange, formatRupiah } from '../domain/money';
import {
  evaluateOtpCheck,
  generateOtpCode,
  isValidEmail,
  maskEmail,
  OTP_EXPIRY_MINUTES,
} from '../domain/otp';
import { evaluatePinFailure, formatLockoutTime, isAccountLocked } from '../domain/pin';
import {
  buildDailyReport,
  buildMonthlyReport,
  buildProductSalesAnalytics,
} from '../domain/reports';
import { computeRestockRecommendations } from '../domain/restock';
import {
  findTodaySchedule,
  hasScheduleConflict,
  toLocalDateKey,
  validateScheduleTimes,
} from '../domain/schedule';
import { calculateCashVariance, calculateExpectedCash } from '../domain/shift';
import { getProductStockSummary, validateStockAdjustment } from '../domain/stock';
import type {
  Barang,
  BarangAdminView,
  BarangKasirView,
  BarangMasuk,
  HargaPemasok,
  HeldOrder,
  ItemTrx,
  JadwalShift,
  KoreksiStok,
  KoreksiStokItem,
  LogAktivitas,
  OtpChallenge,
  Pemasok,
  PengajuanVoidRetur,
  Shift,
  StoreSettings,
  Transaksi,
  UserAdminView,
  UserPublic,
  Varian,
  VarianKasirView,
} from '../domain/types';
import { computeVoidReturStockEffects } from '../domain/voidRetur';
import { SESSION_TIMEOUT_MINUTES, SHIFT_PRESETS } from '../lib/constants';
import { AppError, DEFAULT_ERROR_MESSAGES } from '../lib/errors';
import { logger } from '../lib/logger';
import { isValidIndonesianWhatsApp } from '../lib/whatsapp';
import { hashPin, verifyPinHash } from './crypto';
import type {
  AuthService,
  BarangMasukDTO,
  CatalogService,
  CreateTransactionDTO,
  ForgotPasswordOtpResult,
  KoreksiStokDTO,
  OtpRequestResult,
  ReportService,
  SalesService,
  ScheduleService,
  ServiceContext,
  SettingsService,
  ShiftService,
  StockService,
  SupplierService,
  SyncService,
  UpsertBarangDTO,
  UpsertSupplierDTO,
  UserService,
  VerifyPinResult,
  VoidService,
} from './contracts';
import { db, type KasirSepedaDB } from './db';
import { seedDatabase } from './seed';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function stripVarianForKasir(v: Varian): VarianKasirView {
  const { hargaBeli: _omit, ...rest } = v;
  return rest;
}

export class MockServiceAdapter {
  private database: KasirSepedaDB;
  private seededPromise: Promise<void> | null = null;

  constructor(database: KasirSepedaDB = db) {
    this.database = database;
  }

  async ensureSeeded(): Promise<void> {
    if (!this.seededPromise) {
      this.seededPromise = seedDatabase(this.database).catch((err) => {
        this.seededPromise = null;
        throw err;
      });
    }
    return this.seededPromise;
  }

  async resetSeed(): Promise<void> {
    this.seededPromise = seedDatabase(this.database, true);
    return this.seededPromise;
  }

  private async simulateHooks(ctx?: ServiceContext): Promise<void> {
    await this.ensureSeeded();
    if (ctx?.simulateLatency) {
      const delay = 150 + Math.floor(Math.random() * 250);
      await new Promise((r) => setTimeout(r, delay));
    }
    if (ctx?.simulateError) {
      throw new AppError('TIDAK_TERDUGA', DEFAULT_ERROR_MESSAGES.TIDAK_TERDUGA);
    }
  }

  private requireAdmin(ctx: ServiceContext): void {
    if (ctx.actorRole !== 'admin') {
      throw new AppError('FORBIDDEN', DEFAULT_ERROR_MESSAGES.FORBIDDEN);
    }
  }

  private requireAuthenticated(ctx: ServiceContext): void {
    if (!ctx.actorUserId || !ctx.actorRole) {
      throw new AppError('SESI_HABIS', DEFAULT_ERROR_MESSAGES.SESI_HABIS);
    }
  }

  private async appendLog(params: {
    userId: string;
    userNama: string;
    aksi: string;
    target: string;
    sebelum?: string;
    sesudah?: string;
  }): Promise<void> {
    const entry: LogAktivitas = {
      id: makeId('log'),
      waktu: new Date().toISOString(),
      userId: params.userId,
      userNama: params.userNama,
      aksi: params.aksi,
      target: params.target,
      sebelum: params.sebelum,
      sesudah: params.sesudah,
    };
    await this.database.activityLogs.put(entry);
  }

  private async validateNewAccountDto(dto: {
    nama: string;
    username: string;
    email: string;
    kataSandi: string;
  }): Promise<{ cleanNama: string; cleanUsername: string; cleanEmail: string }> {
    const cleanNama = dto.nama.trim();
    if (!cleanNama) {
      throw new AppError('VALIDASI', 'Nama lengkap wajib diisi.');
    }
    const cleanUsername = dto.username.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,24}$/.test(cleanUsername)) {
      throw new AppError(
        'VALIDASI',
        'Username harus 3–24 karakter (huruf kecil, angka, titik, garis bawah, atau strip).',
      );
    }
    const cleanEmail = dto.email.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      throw new AppError(
        'VALIDASI',
        'Email kasir wajib diisi dengan format yang valid (contoh: rina@gmail.com).',
      );
    }
    if (dto.kataSandi.trim().length < 6) {
      throw new AppError('VALIDASI', 'Kata sandi minimal 6 karakter.');
    }

    const existingAll = await this.database.users.toArray();
    if (existingAll.some((u) => u.username.toLowerCase() === cleanUsername)) {
      throw new AppError('VALIDASI', `Username "${cleanUsername}" sudah dipakai akun lain.`);
    }
    if (existingAll.some((u) => (u.email ?? '').toLowerCase() === cleanEmail)) {
      throw new AppError('VALIDASI', `Email "${cleanEmail}" sudah terdaftar pada akun lain.`);
    }
    return { cleanNama, cleanUsername, cleanEmail };
  }

  private async verifyAndConsumeOtp(
    challengeId: string,
    otpCode: string,
    expectedPurpose?: OtpChallenge['purpose'],
    recipientLabel = 'email tujuan',
  ): Promise<OtpChallenge> {
    if (!challengeId || !otpCode.trim()) {
      throw new AppError(
        'VALIDASI',
        `Kode OTP dari ${recipientLabel} wajib dimasukkan.`,
      );
    }
    const challenge = await this.database.otpChallenges.get(challengeId);
    if (!challenge) {
      throw new AppError(
        'VALIDASI',
        'Permintaan OTP tidak ditemukan atau sudah kedaluwarsa. Kirim ulang kode OTP.',
      );
    }
    if (expectedPurpose && challenge.purpose !== expectedPurpose) {
      throw new AppError(
        'VALIDASI',
        'Kode OTP ini tidak sesuai dengan jenis permintaan yang dipilih. Kirim ulang kode OTP.',
      );
    }

    const cleanCode = otpCode.trim();
    const isCodeMatch = /^\d{6}$/.test(cleanCode)
      ? await verifyPinHash(cleanCode, challenge.codeSalt, challenge.codeHash)
      : false;

    const evalRes = evaluateOtpCheck({
      used: challenge.used,
      expiresAt: challenge.expiresAt,
      attempts: challenge.attempts,
      isCodeMatch,
      recipientLabel,
    });

    if (!evalRes.ok) {
      await this.database.otpChallenges.update(challenge.id, {
        attempts: evalRes.nextAttempts,
      });
      throw new AppError('VALIDASI', evalRes.message);
    }

    await this.database.otpChallenges.update(challenge.id, { used: true });
    return challenge;
  }

  // ==================== AUTH SERVICE ====================
  auth: AuthService = {
    listKaryawanAktif: async (): Promise<UserPublic[]> => {
      await this.ensureSeeded();
      const all = await this.database.users.toArray();
      return all
        .filter((u) => u.aktif)
        .map(({ id, nama, username, role }) => ({ id, nama, username, role }));
    },

    login: async (username: string, kataSandi: string): Promise<VerifyPinResult> => {
      await this.ensureSeeded();
      const cleanUsername = username.trim().toLowerCase();
      if (!cleanUsername || !kataSandi) {
        throw new AppError('VALIDASI', 'Username dan kata sandi wajib diisi.');
      }

      const allUsers = await this.database.users.toArray();
      const user = allUsers.find((u) => u.username.toLowerCase() === cleanUsername);
      if (!user || !user.aktif) {
        throw new AppError(
          'PIN_SALAH',
          'Username atau kata sandi salah. Periksa kembali lalu coba lagi.',
        );
      }

      const nowMs = Date.now();
      if (isAccountLocked(user.terkunciSampai, nowMs) && user.terkunciSampai) {
        throw new AppError(
          'AKUN_TERKUNCI',
          `Akun terkunci sampai ${formatLockoutTime(user.terkunciSampai)}. Hubungi admin untuk atur ulang kata sandi.`,
        );
      }

      // Reset lockout counter if previous lock has expired
      const currentFailures =
        user.terkunciSampai && !isAccountLocked(user.terkunciSampai, nowMs) ? 0 : user.gagalPin;

      const valid = await verifyPinHash(kataSandi, user.pinSalt, user.pinHash);
      if (!valid) {
        const fail = evaluatePinFailure(currentFailures, nowMs);
        await this.database.users.update(user.id, {
          gagalPin: fail.gagalPin,
          terkunciSampai: fail.terkunciSampai,
        });
        if (fail.locked) {
          await this.appendLog({
            userId: user.id,
            userNama: user.nama,
            aksi: 'AKUN_TERKUNCI',
            target: user.nama,
            sesudah: `Terkunci sampai ${formatLockoutTime(fail.terkunciSampai!)}`,
          });
          throw new AppError('AKUN_TERKUNCI', fail.message);
        }
        throw new AppError('PIN_SALAH', fail.message);
      }

      await this.database.users.update(user.id, {
        gagalPin: 0,
        terkunciSampai: undefined,
      });

      let schedules = await this.database.schedules.where('userId').equals(user.id).toArray();
      const nowDate = new Date(nowMs);
      let todaySchedule = findTodaySchedule(schedules, user.id, nowDate);

      // Pastikan akun demo Budi & Siti tetap punya jadwal hari ini bila kalender berganti hari
      if (!todaySchedule && (user.id === 'usr-kasir-1' || user.id === 'usr-kasir-2')) {
        const todayKey = toLocalDateKey(nowDate);
        const autoShift =
          user.id === 'usr-kasir-1'
            ? { namaShift: 'Pagi' as const, ...SHIFT_PRESETS.Pagi }
            : { namaShift: 'Siang' as const, ...SHIFT_PRESETS.Siang };
        const createdSch: JadwalShift = {
          id: `sch-auto-${user.id}-${todayKey}`,
          userId: user.id,
          tanggal: todayKey,
          ...autoShift,
        };
        await this.database.schedules.put(createdSch);
        schedules = [...schedules, createdSch];
        todaySchedule = createdSch;
      }

      // Kasir yang memang memiliki jadwal pada hari ini dapat langsung masuk tanpa peringatan luar jadwal;
      // kasir tanpa jadwal hari ini (mis. Pak Hendra) tetap mendapat peringatan konfirmasi.
      const outsideSchedule = user.role === 'kasir' ? !todaySchedule : false;

      const expiresAt = new Date(nowMs + SESSION_TIMEOUT_MINUTES * 60 * 1000).toISOString();
      logger.info('Login berhasil', { userId: user.id, role: user.role });

      return {
        user: { id: user.id, nama: user.nama, username: user.username, role: user.role },
        sesi: {
          token: makeId('sesi'),
          expiresAt,
        },
        todaySchedule,
        outsideSchedule,
      };
    },

    requestAccountOtp: async (dto): Promise<OtpRequestResult> => {
      await this.ensureSeeded();
      const { cleanNama, cleanUsername, cleanEmail } = await this.validateNewAccountDto(dto);
      const settings = await this.settings.get();
      const emailPemilik = settings.emailPemilik?.trim() || 'pemilik@tokosepedamajujaya.id';
      if (!isValidEmail(emailPemilik)) {
        throw new AppError(
          'VALIDASI',
          'Email pemilik toko belum valid. Minta Admin memperbarui Email Pemilik di Pengaturan.',
        );
      }

      const code = generateOtpCode();
      const salt = makeId('otpsalt');
      const codeHash = await hashPin(code, salt);
      const nowMs = Date.now();
      const expiresAt = new Date(nowMs + OTP_EXPIRY_MINUTES * 60 * 1000).toISOString();

      const challenge: OtpChallenge = {
        id: makeId('otp'),
        emailTujuan: emailPemilik,
        codeHash,
        codeSalt: salt,
        purpose: 'daftar_akun',
        targetSummary: `${cleanNama} (@${cleanUsername}, kasir, ${maskEmail(cleanEmail)})`,
        expiresAt,
        attempts: 0,
        used: false,
        createdAt: new Date(nowMs).toISOString(),
      };
      await this.database.otpChallenges.put(challenge);

      await this.appendLog({
        userId: 'system-otp',
        userNama: 'Sistem OTP',
        aksi: 'KIRIM_OTP_DAFTAR_AKUN',
        target: challenge.targetSummary,
        sesudah: `Dikirim ke ${maskEmail(emailPemilik)}`,
      });

      return {
        challengeId: challenge.id,
        maskedEmail: maskEmail(emailPemilik),
        emailTujuan: emailPemilik,
        expiresAt,
        simulatedOtpCode: code,
      };
    },

    register: async (dto): Promise<UserPublic> => {
      await this.ensureSeeded();
      const { cleanNama, cleanUsername, cleanEmail } = await this.validateNewAccountDto(dto);
      await this.verifyAndConsumeOtp(
        dto.otpChallengeId,
        dto.otpCode,
        'daftar_akun',
        'email pemilik toko',
      );

      const salt = makeId('salt');
      const pinHash = await hashPin(dto.kataSandi, salt);
      const newUser = {
        id: makeId('usr'),
        nama: cleanNama,
        username: cleanUsername,
        email: cleanEmail,
        role: 'kasir' as const,
        pinSalt: salt,
        pinHash,
        aktif: true,
        gagalPin: 0,
        createdAt: new Date().toISOString(),
      };
      await this.database.users.put(newUser);

      const todayKey = toLocalDateKey(new Date());
      await this.database.schedules.put({
        id: makeId('sch'),
        userId: newUser.id,
        tanggal: todayKey,
        namaShift: 'Pagi',
        mulai: SHIFT_PRESETS.Pagi.mulai,
        selesai: SHIFT_PRESETS.Pagi.selesai,
      });

      await this.appendLog({
        userId: newUser.id,
        userNama: newUser.nama,
        aksi: 'DAFTAR_AKUN',
        target: `${newUser.nama} (@${newUser.username}, kasir, ${maskEmail(cleanEmail)})`,
        sesudah: 'Disetujui lewat OTP email pemilik toko',
      });

      return {
        id: newUser.id,
        nama: newUser.nama,
        username: newUser.username,
        role: newUser.role,
      };
    },

    requestForgotPasswordOtp: async (username: string): Promise<ForgotPasswordOtpResult> => {
      await this.ensureSeeded();
      const cleanUsername = username.trim().toLowerCase();
      if (!cleanUsername) {
        throw new AppError('VALIDASI', 'Username wajib diisi.');
      }

      const allUsers = await this.database.users.toArray();
      const user = allUsers.find((u) => u.username.toLowerCase() === cleanUsername);
      if (!user) {
        throw new AppError(
          'VALIDASI',
          'Username tidak ditemukan. Periksa kembali penulisan username Anda.',
        );
      }
      if (!user.aktif) {
        throw new AppError(
          'VALIDASI',
          'Akun ini sedang dinonaktifkan. Hubungi pemilik toko untuk mengaktifkan kembali.',
        );
      }

      let recipientEmail = user.email?.trim().toLowerCase() ?? '';
      if (user.role === 'admin' && !recipientEmail) {
        const settings = await this.settings.get();
        recipientEmail = settings.emailPemilik?.trim().toLowerCase() ?? '';
      }
      if (!isValidEmail(recipientEmail)) {
        throw new AppError(
          'VALIDASI',
          'Akun ini belum memiliki email terdaftar. Hubungi pemilik toko untuk mengatur ulang kata sandi.',
        );
      }

      const code = generateOtpCode();
      const salt = makeId('otpsalt');
      const codeHash = await hashPin(code, salt);
      const nowMs = Date.now();
      const expiresAt = new Date(nowMs + OTP_EXPIRY_MINUTES * 60 * 1000).toISOString();

      const challenge: OtpChallenge = {
        id: makeId('otp'),
        emailTujuan: recipientEmail,
        codeHash,
        codeSalt: salt,
        purpose: 'lupa_sandi',
        targetSummary: `${user.nama} (@${user.username}, ${user.role})`,
        expiresAt,
        attempts: 0,
        used: false,
        createdAt: new Date(nowMs).toISOString(),
      };
      await this.database.otpChallenges.put(challenge);

      await this.appendLog({
        userId: 'system-otp',
        userNama: 'Sistem OTP',
        aksi: 'KIRIM_OTP_LUPA_SANDI',
        target: challenge.targetSummary,
        sesudah: `Dikirim ke email akun (${maskEmail(recipientEmail)})`,
      });

      return {
        challengeId: challenge.id,
        maskedEmail: maskEmail(recipientEmail),
        emailTujuan: recipientEmail,
        expiresAt,
        simulatedOtpCode: code,
        userNama: user.nama,
        userRole: user.role,
      };
    },

    confirmForgotPassword: async (dto): Promise<void> => {
      await this.ensureSeeded();
      const cleanUsername = dto.username.trim().toLowerCase();
      if (!cleanUsername) {
        throw new AppError('VALIDASI', 'Username wajib diisi.');
      }
      if (dto.kataSandiBaru.trim().length < 6) {
        throw new AppError('VALIDASI', 'Kata sandi baru minimal 6 karakter.');
      }

      const allUsers = await this.database.users.toArray();
      const user = allUsers.find((u) => u.username.toLowerCase() === cleanUsername);
      if (!user) {
        throw new AppError(
          'VALIDASI',
          'Username tidak ditemukan. Periksa kembali penulisan username Anda.',
        );
      }
      if (!user.aktif) {
        throw new AppError(
          'VALIDASI',
          'Akun ini sedang dinonaktifkan. Hubungi pemilik toko untuk mengaktifkan kembali.',
        );
      }

      const challenge = await this.verifyAndConsumeOtp(
        dto.otpChallengeId,
        dto.otpCode,
        'lupa_sandi',
        'email akun',
      );
      if (!challenge.targetSummary.includes(`(@${user.username},`)) {
        throw new AppError(
          'VALIDASI',
          'Kode OTP ini tidak cocok dengan username yang dimasukkan. Kirim ulang kode OTP.',
        );
      }

      const newSalt = makeId('salt');
      const newHash = await hashPin(dto.kataSandiBaru, newSalt);
      await this.database.users.update(user.id, {
        pinSalt: newSalt,
        pinHash: newHash,
        gagalPin: 0,
        terkunciSampai: undefined,
      });

      await this.appendLog({
        userId: user.id,
        userNama: user.nama,
        aksi: 'PERBARUI_KATA_SANDI_OTP',
        target: `${user.nama} (@${user.username})`,
        sesudah: `Diverifikasi lewat OTP email akun (${maskEmail(challenge.emailTujuan)})`,
      });
    },

    verifyAdminOverride: async (
      username: string,
      kataSandi: string,
    ): Promise<{ admin: UserPublic }> => {
      await this.ensureSeeded();
      const cleanUsername = username.trim().toLowerCase();
      if (!cleanUsername || !kataSandi) {
        throw new AppError('VALIDASI', 'Username dan kata sandi admin wajib diisi.');
      }

      const admins = (await this.database.users.where('role').equals('admin').toArray()).filter(
        (u) => u.aktif && u.username.toLowerCase() === cleanUsername,
      );
      for (const admin of admins) {
        if (isAccountLocked(admin.terkunciSampai)) continue;
        const ok = await verifyPinHash(kataSandi, admin.pinSalt, admin.pinHash);
        if (ok) {
          return {
            admin: {
              id: admin.id,
              nama: admin.nama,
              username: admin.username,
              role: admin.role,
            },
          };
        }
      }
      throw new AppError(
        'PIN_SALAH',
        'Username atau kata sandi admin salah. Minta admin memasukkan kredensial yang benar.',
      );
    },

    resetPassword: async (
      ctx: ServiceContext,
      userId: string,
      kataSandiBaru: string,
    ): Promise<void> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      if (kataSandiBaru.trim().length < 6) {
        throw new AppError('VALIDASI', 'Kata sandi baru minimal 6 karakter.');
      }
      const target = await this.database.users.get(userId);
      if (!target) {
        throw new AppError('VALIDASI', 'Pengguna tidak ditemukan.');
      }
      const newSalt = makeId('salt');
      const newHash = await hashPin(kataSandiBaru, newSalt);
      await this.database.users.update(userId, {
        pinSalt: newSalt,
        pinHash: newHash,
        gagalPin: 0,
        terkunciSampai: undefined,
      });

      await this.appendLog({
        userId: ctx.actorUserId!,
        userNama: ctx.actorName ?? 'Admin',
        aksi: 'ATUR_ULANG_KATA_SANDI',
        target: target.nama,
      });
    },
  };

  // ==================== CATALOG SERVICE ====================
  catalog: CatalogService = {
    listCategories: async () => {
      await this.ensureSeeded();
      return this.database.categories.toArray();
    },

    searchForKasir: async (
      ctx: ServiceContext,
      q: string,
      opts?: { kategoriId?: string; page?: number; pageSize?: number },
    ): Promise<{ items: BarangKasirView[]; total: number }> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);

      const [products, variants, categories] = await Promise.all([
        this.database.products.toArray(),
        this.database.variants.toArray(),
        this.database.categories.toArray(),
      ]);

      const catMap = new Map(categories.map((c) => [c.id, c.nama]));
      const variantByBarang = new Map<string, Varian[]>();
      for (const v of variants) {
        const arr = variantByBarang.get(v.barangId) ?? [];
        arr.push(v);
        variantByBarang.set(v.barangId, arr);
      }

      const query = q.trim().toLowerCase();
      const filtered = products
        .filter((p) => p.aktif)
        .filter((p) => !opts?.kategoriId || p.kategoriId === opts.kategoriId)
        .map((p): BarangKasirView => {
          const pVars = (variantByBarang.get(p.id) ?? []).map(stripVarianForKasir);
          const { totalStok, statusStok } = getProductStockSummary(pVars, p.batasMinStok);
          return {
            ...p,
            kategoriNama: catMap.get(p.kategoriId) ?? 'Lainnya',
            varians: pVars,
            totalStok,
            statusStok,
          };
        })
        .filter((p) => {
          if (!query) return true;
          if (
            p.nama.toLowerCase().includes(query) ||
            p.kodeBarang.toLowerCase().includes(query) ||
            p.merek.toLowerCase().includes(query) ||
            (p.barcode && p.barcode.toLowerCase().includes(query))
          ) {
            return true;
          }
          return p.varians.some(
            (v) =>
              v.label.toLowerCase().includes(query) ||
              (v.barcode && v.barcode.toLowerCase().includes(query)),
          );
        });

      const page = opts?.page ?? 1;
      const pageSize = opts?.pageSize ?? 200;
      const start = (page - 1) * pageSize;
      return {
        items: filtered.slice(start, start + pageSize),
        total: filtered.length,
      };
    },

    listForAdmin: async (
      ctx: ServiceContext,
      q = '',
      opts?: { kategoriId?: string; includeInactive?: boolean; page?: number; pageSize?: number },
    ): Promise<{ items: BarangAdminView[]; total: number }> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      const [products, variants, categories] = await Promise.all([
        this.database.products.toArray(),
        this.database.variants.toArray(),
        this.database.categories.toArray(),
      ]);

      const catMap = new Map(categories.map((c) => [c.id, c.nama]));
      const variantByBarang = new Map<string, Varian[]>();
      for (const v of variants) {
        const arr = variantByBarang.get(v.barangId) ?? [];
        arr.push(v);
        variantByBarang.set(v.barangId, arr);
      }

      const query = q.trim().toLowerCase();
      const filtered = products
        .filter((p) => (opts?.includeInactive ? true : p.aktif))
        .filter((p) => !opts?.kategoriId || p.kategoriId === opts.kategoriId)
        .map((p): BarangAdminView => {
          const pVars = variantByBarang.get(p.id) ?? [];
          const { totalStok, statusStok } = getProductStockSummary(pVars, p.batasMinStok);
          return {
            ...p,
            kategoriNama: catMap.get(p.kategoriId) ?? 'Lainnya',
            varians: pVars,
            totalStok,
            statusStok,
          };
        })
        .filter((p) => {
          if (!query) return true;
          return (
            p.nama.toLowerCase().includes(query) ||
            p.kodeBarang.toLowerCase().includes(query) ||
            p.merek.toLowerCase().includes(query) ||
            p.varians.some((v) => v.label.toLowerCase().includes(query))
          );
        });

      const page = opts?.page ?? 1;
      const pageSize = opts?.pageSize ?? 200;
      const start = (page - 1) * pageSize;
      return {
        items: filtered.slice(start, start + pageSize),
        total: filtered.length,
      };
    },

    getByBarcode: async (ctx: ServiceContext, code: string) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      const clean = code.trim().toLowerCase();
      if (!clean) return null;

      const [variants, products, categories] = await Promise.all([
        this.database.variants.toArray(),
        this.database.products.toArray(),
        this.database.categories.toArray(),
      ]);
      const catMap = new Map(categories.map((c) => [c.id, c.nama]));
      const productMap = new Map(products.map((p) => [p.id, p]));

      const matchedVariant = variants.find((v) => {
        const p = productMap.get(v.barangId);
        if (!p || !p.aktif) return false;
        return (
          (v.barcode && v.barcode.toLowerCase() === clean) ||
          (p.barcode && p.barcode.toLowerCase() === clean) ||
          p.kodeBarang.toLowerCase() === clean
        );
      });

      if (!matchedVariant) return null;
      const prod = productMap.get(matchedVariant.barangId)!;
      const allVars = variants
        .filter((v) => v.barangId === prod.id)
        .map(stripVarianForKasir);
      const { totalStok, statusStok } = getProductStockSummary(allVars, prod.batasMinStok);

      return {
        barang: {
          ...prod,
          kategoriNama: catMap.get(prod.kategoriId) ?? 'Lainnya',
          varians: allVars,
          totalStok,
          statusStok,
        },
        varian: stripVarianForKasir(matchedVariant),
      };
    },

    upsertBarang: async (ctx: ServiceContext, dto: UpsertBarangDTO): Promise<BarangAdminView> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      if (!dto.nama.trim() || !dto.kodeBarang.trim() || dto.varians.length === 0) {
        throw new AppError('VALIDASI', 'Nama barang, Kode Barang, dan minimal 1 varian wajib diisi.');
      }

      const isEdit = Boolean(dto.id);
      const barangId = dto.id ?? makeId('brg');
      const existing = isEdit ? await this.database.products.get(barangId) : undefined;
      const existingVarians = isEdit
        ? await this.database.variants.where('barangId').equals(barangId).toArray()
        : [];

      const barang: Barang = {
        id: barangId,
        kodeBarang: dto.kodeBarang.trim(),
        barcode: dto.barcode?.trim() || dto.varians[0]?.barcode?.trim() || undefined,
        nama: dto.nama.trim(),
        merek: dto.merek.trim() || 'Umum',
        kategoriId: dto.kategoriId,
        fotoUrl: dto.fotoUrl || `category:${dto.kategoriId}`,
        satuan: dto.satuan.trim() || 'pcs',
        aktif: existing?.aktif ?? true,
        batasMinStok: Math.max(0, Math.floor(dto.batasMinStok)),
        lokasiRak: dto.lokasiRak?.trim() || undefined,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        lastSoldAt: existing?.lastSoldAt,
      };

      const savedVarians: Varian[] = dto.varians.map((v) => ({
        id: v.id ?? makeId('var'),
        barangId,
        label: v.label.trim(),
        catatanKompatibilitas: v.catatanKompatibilitas?.trim() || undefined,
        hargaBeli: Math.max(0, Math.round(v.hargaBeli)),
        hargaJual: Math.max(0, Math.round(v.hargaJual)),
        hargaGrosir: v.hargaGrosir && v.hargaGrosir > 0 ? Math.round(v.hargaGrosir) : undefined,
        minQtyGrosir:
          v.minQtyGrosir && v.minQtyGrosir > 0 ? Math.floor(v.minQtyGrosir) : undefined,
        stok: Math.max(0, Math.floor(v.stok)),
        barcode: v.barcode?.trim() || undefined,
      }));

      await this.database.transaction(
        'rw',
        [this.database.products, this.database.variants, this.database.activityLogs],
        async () => {
          await this.database.products.put(barang);
          if (isEdit) {
            const keepIds = new Set(savedVarians.map((v) => v.id));
            for (const oldV of existingVarians) {
              if (!keepIds.has(oldV.id)) {
                await this.database.variants.delete(oldV.id);
              }
            }
          }
          await this.database.variants.bulkPut(savedVarians);

          // Log selling price changes explicitly (FR-013)
          if (isEdit) {
            for (const nv of savedVarians) {
              const ov = existingVarians.find((x) => x.id === nv.id);
              if (ov && ov.hargaJual !== nv.hargaJual) {
                await this.appendLog({
                  userId: ctx.actorUserId!,
                  userNama: ctx.actorName ?? 'Admin',
                  aksi: 'UBAH_HARGA',
                  target: `${barang.nama} (${nv.label})`,
                  sebelum: formatRupiah(ov.hargaJual),
                  sesudah: formatRupiah(nv.hargaJual),
                });
              }
            }
          } else {
            await this.appendLog({
              userId: ctx.actorUserId!,
              userNama: ctx.actorName ?? 'Admin',
              aksi: 'TAMBAH_BARANG',
              target: `${barang.kodeBarang} - ${barang.nama}`,
            });
          }
        },
      );

      const cat = await this.database.categories.get(barang.kategoriId);
      const { totalStok, statusStok } = getProductStockSummary(savedVarians, barang.batasMinStok);
      return {
        ...barang,
        kategoriNama: cat?.nama ?? 'Lainnya',
        varians: savedVarians,
        totalStok,
        statusStok,
      };
    },

    nonaktifkan: async (ctx: ServiceContext, id: string, aktif: boolean): Promise<void> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      const prod = await this.database.products.get(id);
      if (!prod) throw new AppError('VALIDASI', 'Barang tidak ditemukan.');

      await this.database.products.update(id, { aktif });
      await this.appendLog({
        userId: ctx.actorUserId!,
        userNama: ctx.actorName ?? 'Admin',
        aksi: aktif ? 'AKTIFKAN_BARANG' : 'NONAKTIFKAN_BARANG',
        target: `${prod.kodeBarang} - ${prod.nama}`,
      });
    },

    importCsv: async (ctx: ServiceContext, csvText: string) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      const { rows, errors } = parseCatalogCsv(csvText);
      const categories = await this.database.categories.toArray();
      let imported = 0;

      for (const row of rows) {
        const cat =
          categories.find((c) => c.nama.toLowerCase() === row.kategori.toLowerCase()) ??
          categories[0];
        await this.catalog.upsertBarang(ctx, {
          kodeBarang: row.kodeBarang,
          barcode: row.barcode,
          nama: row.nama,
          merek: row.merek,
          kategoriId: cat.id,
          fotoUrl: `category:${cat.id}`,
          satuan: row.satuan,
          batasMinStok: row.batasMinStok,
          lokasiRak: row.lokasiRak,
          varians: [
            {
              label: row.varianLabel,
              catatanKompatibilitas: row.catatanKompatibilitas,
              hargaBeli: row.hargaBeli,
              hargaJual: row.hargaJual,
              hargaGrosir: row.hargaGrosir,
              minQtyGrosir: row.minQtyGrosir,
              stok: row.stok,
              barcode: row.barcode,
            },
          ],
        });
        imported += 1;
      }
      return { imported, errors };
    },
  };

  // ==================== STOCK SERVICE ====================
  stock: StockService = {
    masuk: async (ctx: ServiceContext, dto: BarangMasukDTO): Promise<BarangMasuk> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      if (!dto.pemasokId || dto.items.length === 0) {
        throw new AppError('VALIDASI', 'Pilih pemasok dan minimal 1 barang.');
      }

      const supplier = await this.database.suppliers.get(dto.pemasokId);
      if (!supplier) throw new AppError('VALIDASI', 'Pemasok tidak ditemukan.');
      if (!supplier.aktif) {
        throw new AppError(
          'VALIDASI',
          'Pemasok ini sedang nonaktif. Aktifkan kembali di Data Pemasok sebelum mencatat Barang Masuk.',
        );
      }

      let totalNilai = 0;
      for (const item of dto.items) {
        if (!Number.isInteger(item.qty) || item.qty < 1) {
          throw new AppError('VALIDASI', 'Jumlah barang masuk minimal 1.');
        }
        if (item.hargaBeli < 0) {
          throw new AppError('VALIDASI', 'Harga beli tidak boleh negatif.');
        }
        totalNilai += item.qty * Math.round(item.hargaBeli);
      }

      const record: BarangMasuk = {
        id: makeId('bm'),
        pemasokId: dto.pemasokId,
        tanggal: dto.tanggal,
        items: dto.items.map((i) => ({
          varianId: i.varianId,
          qty: Math.floor(i.qty),
          hargaBeli: Math.round(i.hargaBeli),
        })),
        totalNilai,
        dicatatOleh: ctx.actorName ?? 'Admin',
        catatan: dto.catatan?.trim() || undefined,
        createdAt: new Date().toISOString(),
      };

      await this.database.transaction(
        'rw',
        [
          this.database.barangMasuk,
          this.database.variants,
          this.database.products,
          this.database.supplierPrices,
          this.database.stockHistory,
          this.database.activityLogs,
        ],
        async () => {
          await this.database.barangMasuk.put(record);
          const nowIso = new Date().toISOString();

          for (const item of record.items) {
            const variant = await this.database.variants.get(item.varianId);
            if (!variant) continue;
            const product = await this.database.products.get(variant.barangId);
            const stokSebelum = variant.stok;
            const stokSesudah = stokSebelum + item.qty;

            await this.database.variants.update(variant.id, {
              stok: stokSesudah,
              hargaBeli: item.hargaBeli,
            });

            // Update HargaPemasok
            const existingPrices = await this.database.supplierPrices
              .where('varianId')
              .equals(variant.id)
              .toArray();
            const matchHp = existingPrices.find((p) => p.pemasokId === dto.pemasokId);
            const hp: HargaPemasok = {
              id: matchHp?.id ?? makeId('hp'),
              pemasokId: dto.pemasokId,
              varianId: variant.id,
              hargaBeli: item.hargaBeli,
              updatedAt: nowIso,
            };
            await this.database.supplierPrices.put(hp);

            await this.database.stockHistory.put({
              id: makeId('sh'),
              waktu: nowIso,
              varianId: variant.id,
              barangId: variant.barangId,
              barangNama: product?.nama ?? 'Barang',
              varianLabel: variant.label,
              jenis: 'masuk',
              perubahan: item.qty,
              stokSebelum,
              stokSesudah,
              referensiId: record.id,
              keterangan: `Barang Masuk dari ${supplier.nama}`,
              olehUserId: ctx.actorUserId!,
              olehNama: ctx.actorName ?? 'Admin',
            });
          }

          await this.appendLog({
            userId: ctx.actorUserId!,
            userNama: ctx.actorName ?? 'Admin',
            aksi: 'BARANG_MASUK',
            target: `${supplier.nama} (${record.items.length} jenis barang)`,
            sesudah: formatRupiah(record.totalNilai),
          });
        },
      );

      return record;
    },

    koreksi: async (ctx: ServiceContext, dto: KoreksiStokDTO): Promise<KoreksiStok> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      if (!dto.alasan.trim() || dto.items.length === 0) {
        throw new AppError('VALIDASI', 'Alasan koreksi stok dan minimal 1 barang wajib diisi.');
      }

      for (const item of dto.items) {
        const check = validateStockAdjustment(item.stokFisik);
        if (!check.ok) {
          throw new AppError('VALIDASI', check.error!);
        }
      }

      const korItems: KoreksiStokItem[] = [];
      const nowIso = new Date().toISOString();

      await this.database.transaction(
        'rw',
        [
          this.database.koreksiStok,
          this.database.variants,
          this.database.products,
          this.database.stockHistory,
          this.database.activityLogs,
        ],
        async () => {
          const korId = makeId('kor');
          for (const item of dto.items) {
            const variant = await this.database.variants.get(item.varianId);
            if (!variant) continue;
            const product = await this.database.products.get(variant.barangId);
            const stokSistem = variant.stok;
            const stokFisik = Math.floor(item.stokFisik);
            const selisih = stokFisik - stokSistem;
            korItems.push({ varianId: variant.id, stokSistem, stokFisik, selisih });

            if (selisih !== 0) {
              await this.database.variants.update(variant.id, { stok: stokFisik });
              await this.database.stockHistory.put({
                id: makeId('sh'),
                waktu: nowIso,
                varianId: variant.id,
                barangId: variant.barangId,
                barangNama: product?.nama ?? 'Barang',
                varianLabel: variant.label,
                jenis: 'koreksi',
                perubahan: selisih,
                stokSebelum: stokSistem,
                stokSesudah: stokFisik,
                referensiId: korId,
                keterangan: `Koreksi Stok: ${dto.alasan}`,
                olehUserId: ctx.actorUserId!,
                olehNama: ctx.actorName ?? 'Admin',
              });
            }
          }

          const record: KoreksiStok = {
            id: korId,
            tanggal: dto.tanggal,
            items: korItems,
            alasan: dto.alasan.trim(),
            dicatatOleh: ctx.actorName ?? 'Admin',
            createdAt: nowIso,
          };
          await this.database.koreksiStok.put(record);

          await this.appendLog({
            userId: ctx.actorUserId!,
            userNama: ctx.actorName ?? 'Admin',
            aksi: 'KOREKSI_STOK',
            target: `${korItems.length} varian`,
            sesudah: dto.alasan.trim(),
          });
        },
      );

      return {
        id: makeId('kor'),
        tanggal: dto.tanggal,
        items: korItems,
        alasan: dto.alasan.trim(),
        dicatatOleh: ctx.actorName ?? 'Admin',
        createdAt: nowIso,
      };
    },

    riwayat: async (ctx: ServiceContext, filter) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      const all = await this.database.stockHistory.orderBy('waktu').reverse().toArray();
      return all
        .filter((h) => !filter?.varianId || h.varianId === filter.varianId)
        .filter((h) => !filter?.jenis || h.jenis === filter.jenis)
        .slice(0, filter?.limit ?? 200);
    },

    listMenipis: async (ctx: ServiceContext): Promise<BarangAdminView[]> => {
      const { items } = await this.catalog.listForAdmin(ctx, '', { pageSize: 500 });
      return items.filter(
        (b) =>
          b.statusStok === 'menipis' ||
          b.statusStok === 'habis' ||
          b.varians.some((v) => v.stok <= b.batasMinStok),
      );
    },
  };

  // ==================== SALES SERVICE ====================
  sales: SalesService = {
    buatTransaksi: async (ctx: ServiceContext, dto: CreateTransactionDTO): Promise<Transaksi> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);

      if (dto.items.length === 0) {
        throw new AppError('VALIDASI', 'Keranjang masih kosong.');
      }

      const shift = await this.database.shifts.get(dto.shiftId);
      if (!shift || shift.tutupAt) {
        throw new AppError('VALIDASI', 'Shift belum dibuka atau sudah ditutup.');
      }

      if (dto.metode === 'qris' && ctx.simulateQrisFail) {
        throw new AppError('QRIS_GAGAL', DEFAULT_ERROR_MESSAGES.QRIS_GAGAL);
      }
      if (dto.metode === 'transfer' && ctx.simulateTransferFail) {
        throw new AppError('TRANSFER_GAGAL', DEFAULT_ERROR_MESSAGES.TRANSFER_GAGAL);
      }

      const settings = (await this.database.settings.get('default')) ?? {
        id: 'default',
        namaToko: 'Toko Sepeda',
        alamatToko: '',
        teleponToko: '',
        headerStruk: '',
        footerStruk: '',
        pajakAktif: false,
        pajakPersen: 0,
        metodeAktif: { tunai: true, qris: true, transfer: true },
      };

      const totals = calculateCartTotals(dto.items, dto.diskon, {
        aktif: settings.pajakAktif,
        persen: settings.pajakPersen,
      });

      let dibayar = totals.total;
      let kembalian = 0;
      if (dto.metode === 'tunai') {
        dibayar = Math.round(dto.dibayar ?? 0);
        const changeRes = computeChange(dibayar, totals.total);
        if (!changeRes.valid) {
          throw new AppError(
            'VALIDASI',
            `Nominal tunai kurang ${formatRupiah(changeRes.kurang)}.`,
          );
        }
        kembalian = changeRes.kembalian;
      }

      const nowIso = new Date().toISOString();
      const existingTrxCount = await this.database.transactions.count();
      const nomor = `TRX-${String(existingTrxCount + 1).padStart(4, '0')}`;
      const isOffline = Boolean(ctx.isOffline);

      let savedTrx!: Transaksi;

      await this.database.transaction(
        'rw',
        [
          this.database.variants,
          this.database.products,
          this.database.transactions,
          this.database.stockHistory,
          this.database.offlineQueue,
          this.database.activityLogs,
        ],
        async () => {
          const itemTrxs: ItemTrx[] = [];

          for (const cartItem of dto.items) {
            const variant = await this.database.variants.get(cartItem.varianId);
            const product = await this.database.products.get(cartItem.barangId);
            if (!variant || !product) {
              throw new AppError('VALIDASI', `Barang ${cartItem.namaBarang} tidak ditemukan.`);
            }
            if (!cartItem.overrideAdminId && cartItem.qty > variant.stok) {
              throw new AppError(
                'STOK_KURANG',
                `Stok ${cartItem.namaBarang} (${cartItem.varianLabel}) tinggal ${variant.stok}. Kurangi jumlah atau pilih barang lain.`,
              );
            }

            const { unitPrice, isGrosir } = getEffectiveUnitPrice(
              variant.hargaJual,
              cartItem.qty,
              variant.hargaGrosir,
              variant.minQtyGrosir,
            );

            const stokSebelum = variant.stok;
            const stokSesudah = Math.max(0, stokSebelum - cartItem.qty);
            await this.database.variants.update(variant.id, { stok: stokSesudah });
            await this.database.products.update(product.id, { lastSoldAt: nowIso });

            itemTrxs.push({
              varianId: variant.id,
              barangId: product.id,
              kodeBarang: product.kodeBarang,
              namaBarang: product.nama,
              varianLabel: variant.label,
              qty: cartItem.qty,
              hargaSatuan: unitPrice,
              hargaBeliSnapshot: variant.hargaBeli,
              isGrosir,
              subtotal: cartItem.qty * unitPrice,
              overrideAdminId: cartItem.overrideAdminId,
            });

            await this.database.stockHistory.put({
              id: makeId('sh'),
              waktu: nowIso,
              varianId: variant.id,
              barangId: product.id,
              barangNama: product.nama,
              varianLabel: variant.label,
              jenis: cartItem.overrideAdminId ? 'override' : 'keluar',
              perubahan: -cartItem.qty,
              stokSebelum,
              stokSesudah,
              referensiId: nomor,
              keterangan: cartItem.overrideAdminId
                ? `Penjualan ${nomor} dengan izin admin (stok habis)`
                : `Penjualan ${nomor}`,
              olehUserId: ctx.actorUserId!,
              olehNama: ctx.actorName ?? 'Kasir',
            });

            if (cartItem.overrideAdminId) {
              await this.appendLog({
                userId: cartItem.overrideAdminId,
                userNama: 'Admin (Override PIN)',
                aksi: 'IZIN_JUAL_HABIS',
                target: `${product.nama} (${variant.label}) x${cartItem.qty}`,
                sesudah: `Disetujui untuk kasir ${ctx.actorName ?? ''} pada ${nomor}`,
              });
            }
          }

          savedTrx = {
            id: makeId('trx'),
            nomor,
            shiftId: dto.shiftId,
            kasirId: ctx.actorUserId!,
            kasirNama: ctx.actorName ?? 'Kasir',
            items: itemTrxs,
            diskon: totals.diskon,
            pajak: totals.pajak,
            subtotal: totals.subtotal,
            total: totals.total,
            metode: dto.metode,
            channelTransfer: dto.channelTransfer,
            dibayar,
            kembalian,
            status: 'selesai',
            syncStatus: isOffline ? 'menunggu' : 'tersinkron',
            pelanggan: dto.pelanggan?.trim() || undefined,
            catatan: dto.catatan?.trim() || undefined,
            createdAt: nowIso,
          };

          await this.database.transactions.put(savedTrx);

          if (isOffline) {
            await this.database.offlineQueue.put({
              id: makeId('oq'),
              type: 'transaksi',
              payloadId: savedTrx.id,
              label: `${savedTrx.nomor} (${formatRupiah(savedTrx.total)})`,
              createdAt: nowIso,
              attempts: 0,
            });
          }
        },
      );

      // Strip hargaBeliSnapshot before returning to kasir
      if (ctx.actorRole === 'kasir') {
        return {
          ...savedTrx,
          items: savedTrx.items.map(({ hargaBeliSnapshot: _omit, ...rest }) => rest),
        };
      }
      return savedTrx;
    },

    tahan: async (ctx, dto): Promise<HeldOrder> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);

      if (dto.items.length === 0) {
        throw new AppError('VALIDASI', 'Keranjang kosong tidak bisa ditahan.');
      }

      const held: HeldOrder = {
        id: makeId('hold'),
        label: dto.label.trim() || `Pesanan ${new Date().toLocaleTimeString('id-ID')}`,
        kasirId: ctx.actorUserId!,
        items: dto.items,
        diskon: dto.diskon,
        catatan: dto.catatan,
        pelanggan: dto.pelanggan,
        createdAt: new Date().toISOString(),
      };
      await this.database.heldOrders.put(held);
      return held;
    },

    listTertahan: async (ctx: ServiceContext): Promise<HeldOrder[]> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      return this.database.heldOrders.orderBy('createdAt').reverse().toArray();
    },

    hapusTertahan: async (ctx: ServiceContext, id: string): Promise<void> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      await this.database.heldOrders.delete(id);
    },

    riwayatHariIni: async (ctx: ServiceContext, shiftId?: string): Promise<Transaksi[]> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      const todayKey = toLocalDateKey(new Date());
      const all = await this.database.transactions.orderBy('createdAt').reverse().toArray();
      const filtered = all.filter((t) => {
        if (shiftId) return t.shiftId === shiftId;
        return toLocalDateKey(new Date(t.createdAt)) === todayKey;
      });

      if (ctx.actorRole === 'kasir') {
        return filtered.map((t) => ({
          ...t,
          items: t.items.map(({ hargaBeliSnapshot: _omit, ...rest }) => rest),
        }));
      }
      return filtered;
    },
  };

  // ==================== VOID / RETUR SERVICE ====================
  voids: VoidService = {
    ajukan: async (ctx, dto): Promise<PengajuanVoidRetur> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);

      if (!dto.alasan.trim()) {
        throw new AppError('VALIDASI', 'Alasan wajib diisi untuk membatalkan atau retur transaksi.');
      }
      const trx = await this.database.transactions.get(dto.transaksiId);
      if (!trx) {
        throw new AppError('VALIDASI', 'Transaksi tidak ditemukan.');
      }
      if (trx.status !== 'selesai') {
        throw new AppError('VALIDASI', 'Transaksi ini sudah dibatalkan atau diretur sebelumnya.');
      }

      const existing = await this.database.voidRequests
        .where('transaksiId')
        .equals(trx.id)
        .toArray();
      if (existing.some((r) => r.status === 'menunggu')) {
        throw new AppError('VALIDASI', 'Pengajuan untuk transaksi ini sedang menunggu persetujuan admin.');
      }

      const req: PengajuanVoidRetur = {
        id: makeId('vr'),
        transaksiId: trx.id,
        transaksiNomor: trx.nomor,
        transaksiTotal: trx.total,
        metodeBayar: trx.metode,
        jenis: dto.jenis,
        alasan: dto.alasan.trim(),
        catatan: dto.catatan?.trim() || undefined,
        diajukanOleh: ctx.actorUserId!,
        diajukanOlehNama: ctx.actorName ?? 'Kasir',
        diajukanAt: new Date().toISOString(),
        status: 'menunggu',
      };
      await this.database.voidRequests.put(req);

      await this.appendLog({
        userId: ctx.actorUserId!,
        userNama: ctx.actorName ?? 'Kasir',
        aksi: dto.jenis === 'void' ? 'AJUKAN_BATAL_TRANSAKSI' : 'AJUKAN_RETUR',
        target: `${trx.nomor} (${formatRupiah(trx.total)})`,
        sesudah: dto.alasan.trim(),
      });

      return req;
    },

    listMenunggu: async (ctx) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      if (ctx.actorRole === 'kasir') {
        // Kasir only sees their own requests' status
        const all = await this.database.voidRequests.orderBy('diajukanAt').reverse().toArray();
        return all.filter((r) => r.status === 'menunggu' && r.diajukanOleh === ctx.actorUserId);
      }
      return (await this.database.voidRequests.orderBy('diajukanAt').reverse().toArray()).filter(
        (r) => r.status === 'menunggu',
      );
    },

    listSemua: async (ctx) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      const all = await this.database.voidRequests.orderBy('diajukanAt').reverse().toArray();
      if (ctx.actorRole === 'kasir') {
        return all.filter((r) => r.diajukanOleh === ctx.actorUserId);
      }
      return all;
    },

    putuskan: async (ctx, id, setuju, opts) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      const req = await this.database.voidRequests.get(id);
      if (!req) throw new AppError('VALIDASI', 'Pengajuan tidak ditemukan.');
      if (req.status !== 'menunggu') {
        throw new AppError('VALIDASI', 'Pengajuan ini sudah diputuskan sebelumnya.');
      }

      const nowIso = new Date().toISOString();
      const updatedReq: PengajuanVoidRetur = {
        ...req,
        status: setuju ? 'disetujui' : 'ditolak',
        returDisposition: setuju && req.jenis === 'retur' ? opts?.returDisposition ?? 'kembalikan' : undefined,
        alasanPenolakan: !setuju ? opts?.alasanPenolakan?.trim() || undefined : undefined,
        diputuskanOleh: ctx.actorUserId!,
        diputuskanOlehNama: ctx.actorName ?? 'Admin',
        diputuskanAt: nowIso,
      };

      await this.database.transaction(
        'rw',
        [
          this.database.voidRequests,
          this.database.transactions,
          this.database.variants,
          this.database.products,
          this.database.stockHistory,
          this.database.activityLogs,
        ],
        async () => {
          await this.database.voidRequests.put(updatedReq);

          if (setuju) {
            const trx = await this.database.transactions.get(req.transaksiId);
            if (trx) {
              const disposition = opts?.returDisposition ?? 'kembalikan';
              await this.database.transactions.update(trx.id, {
                status: req.jenis,
                returDisposition: req.jenis === 'retur' ? disposition : undefined,
              });

              const effects = computeVoidReturStockEffects(trx.items, req.jenis, disposition);
              for (const eff of effects) {
                if (eff.deltaQty <= 0) continue;
                const variant = await this.database.variants.get(eff.varianId);
                if (!variant) continue;
                const product = await this.database.products.get(variant.barangId);
                const stokSebelum = variant.stok;
                const stokSesudah = stokSebelum + eff.deltaQty;
                await this.database.variants.update(variant.id, { stok: stokSesudah });
                await this.database.stockHistory.put({
                  id: makeId('sh'),
                  waktu: nowIso,
                  varianId: variant.id,
                  barangId: variant.barangId,
                  barangNama: product?.nama ?? 'Barang',
                  varianLabel: variant.label,
                  jenis: req.jenis,
                  perubahan: eff.deltaQty,
                  stokSebelum,
                  stokSesudah,
                  referensiId: trx.nomor,
                  keterangan:
                    req.jenis === 'void'
                      ? `Pembatalan transaksi ${trx.nomor} disetujui`
                      : `Retur transaksi ${trx.nomor} (stok dikembalikan)`,
                  olehUserId: ctx.actorUserId!,
                  olehNama: ctx.actorName ?? 'Admin',
                });
              }
            }
          }

          await this.appendLog({
            userId: ctx.actorUserId!,
            userNama: ctx.actorName ?? 'Admin',
            aksi: setuju ? 'SETUJUI_VOID_RETUR' : 'TOLAK_VOID_RETUR',
            target: `${req.transaksiNomor} (${req.jenis === 'void' ? 'Batalkan Transaksi' : 'Retur'})`,
            sesudah: setuju
              ? req.jenis === 'retur'
                ? `Disetujui (${updatedReq.returDisposition === 'rusak' ? 'Barang Rusak' : 'Kembali ke Stok'})`
                : 'Disetujui (Stok kembali)'
              : `Ditolak${updatedReq.alasanPenolakan ? `: ${updatedReq.alasanPenolakan}` : ''}`,
          });
        },
      );

      return updatedReq;
    },
  };

  // ==================== SHIFT SERVICE ====================
  shift: ShiftService = {
    buka: async (ctx, userId, kasAwal, scheduledShiftId) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);

      const existing = await this.shift.aktifUntuk(userId);
      if (existing) {
        return existing;
      }

      if (kasAwal < 0 || !Number.isFinite(kasAwal)) {
        throw new AppError('VALIDASI', 'Kas awal tidak boleh negatif.');
      }

      const user = await this.database.users.get(userId);
      if (!user) throw new AppError('VALIDASI', 'Karyawan tidak ditemukan.');

      const newShift: Shift = {
        id: makeId('shf'),
        userId,
        userName: user.nama,
        scheduledShiftId,
        bukaAt: new Date().toISOString(),
        kasAwal: Math.round(kasAwal),
      };

      await this.database.shifts.put(newShift);
      await this.appendLog({
        userId,
        userNama: user.nama,
        aksi: 'BUKA_SHIFT',
        target: `Shift ${user.nama}`,
        sesudah: `Kas Awal ${formatRupiah(newShift.kasAwal)}`,
      });
      return newShift;
    },

    aktifUntuk: async (userId: string): Promise<Shift | null> => {
      await this.ensureSeeded();
      const userShifts = await this.database.shifts.where('userId').equals(userId).toArray();
      return userShifts.find((s) => !s.tutupAt) ?? null;
    },

    listBerjalan: async (ctx: ServiceContext): Promise<Shift[]> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);
      const all = await this.database.shifts.toArray();
      return all.filter((s) => !s.tutupAt);
    },

    ringkasanTutupShift: async (ctx, shiftId) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      const shift = await this.database.shifts.get(shiftId);
      if (!shift) throw new AppError('VALIDASI', 'Shift tidak ditemukan.');

      const trxs = await this.database.transactions.where('shiftId').equals(shiftId).toArray();
      const perMetode = { tunai: 0, qris: 0, transfer: 0 };
      for (const t of trxs) {
        if (t.status === 'selesai') {
          perMetode[t.metode] += t.total;
        }
      }

      const cashCalc = calculateExpectedCash(shift.kasAwal, trxs);
      const heldOrdersCount = await this.database.heldOrders.count();
      const unsyncedCount = await this.database.offlineQueue.count();

      return {
        shift,
        transactions: trxs,
        perMetode,
        kasSeharusnya: cashCalc.kasSeharusnya,
        tunaiPenjualanKotor: cashCalc.tunaiPenjualanKotor,
        tunaiVoidRetur: cashCalc.tunaiVoidRetur,
        heldOrdersCount,
        unsyncedCount,
      };
    },

    tutup: async (ctx, shiftId, kasAkhirDihitung) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);

      const shift = await this.database.shifts.get(shiftId);
      if (!shift) throw new AppError('VALIDASI', 'Shift tidak ditemukan.');
      if (shift.tutupAt) throw new AppError('VALIDASI', 'Shift ini sudah ditutup.');
      if (shift.userId !== ctx.actorUserId && ctx.actorRole !== 'admin') {
        throw new AppError('FORBIDDEN', 'Anda hanya dapat menutup shift milik sendiri.');
      }

      const trxs = await this.database.transactions.where('shiftId').equals(shiftId).toArray();
      const { kasSeharusnya } = calculateExpectedCash(shift.kasAwal, trxs);
      const variance = calculateCashVariance(kasAkhirDihitung, kasSeharusnya);

      const closed: Shift = {
        ...shift,
        tutupAt: new Date().toISOString(),
        kasAkhirDihitung: Math.round(kasAkhirDihitung),
        kasSeharusnya,
        selisih: variance.selisih,
      };
      await this.database.shifts.put(closed);

      await this.appendLog({
        userId: ctx.actorUserId!,
        userNama: ctx.actorName ?? shift.userName,
        aksi: 'TUTUP_SHIFT',
        target: `Shift ${shift.userName}`,
        sesudah: `Kas Dihitung ${formatRupiah(closed.kasAkhirDihitung ?? 0)} | Selisih ${variance.label} (${formatRupiah(variance.selisih)})`,
      });
      return closed;
    },
  };

  // ==================== SCHEDULE SERVICE ====================
  schedule: ScheduleService = {
    list: async (rentang, userId) => {
      await this.ensureSeeded();
      const all = await this.database.schedules.toArray();
      return all
        .filter((s) => s.tanggal >= rentang.start && s.tanggal <= rentang.end)
        .filter((s) => !userId || s.userId === userId)
        .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.mulai.localeCompare(b.mulai));
    },

    upsert: async (ctx, jadwal) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      const timeCheck = validateScheduleTimes(jadwal.mulai, jadwal.selesai);
      if (!timeCheck.ok) {
        throw new AppError('VALIDASI', timeCheck.error!);
      }

      const existingAll = await this.database.schedules.toArray();
      const conflict = hasScheduleConflict(existingAll, jadwal);
      if (conflict) {
        throw new AppError(
          'VALIDASI',
          `Jadwal bentrok dengan shift ${conflict.namaShift} (${conflict.mulai}–${conflict.selesai}) pada tanggal tersebut.`,
        );
      }

      const saved: JadwalShift = {
        id: jadwal.id ?? makeId('sch'),
        userId: jadwal.userId,
        tanggal: jadwal.tanggal,
        namaShift: jadwal.namaShift,
        mulai: jadwal.mulai,
        selesai: jadwal.selesai,
      };
      await this.database.schedules.put(saved);

      const emp = await this.database.users.get(jadwal.userId);
      await this.appendLog({
        userId: ctx.actorUserId!,
        userNama: ctx.actorName ?? 'Admin',
        aksi: jadwal.id ? 'UBAH_JADWAL_SHIFT' : 'BUAT_JADWAL_SHIFT',
        target: `${emp?.nama ?? jadwal.userId} (${jadwal.tanggal})`,
        sesudah: `${jadwal.namaShift} ${jadwal.mulai}–${jadwal.selesai}`,
      });
      return saved;
    },

    hapus: async (ctx, id) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      const existing = await this.database.schedules.get(id);
      if (!existing) return;
      await this.database.schedules.delete(id);

      await this.appendLog({
        userId: ctx.actorUserId!,
        userNama: ctx.actorName ?? 'Admin',
        aksi: 'HAPUS_JADWAL_SHIFT',
        target: `${existing.tanggal} ${existing.mulai}–${existing.selesai}`,
      });
    },
  };

  // ==================== REPORT SERVICE ====================
  reports: ReportService = {
    dashboardAdmin: async (ctx) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      const todayKey = toLocalDateKey(new Date());
      const [transactions, products, variants, voidReqs, shifts] = await Promise.all([
        this.database.transactions.toArray(),
        this.database.products.toArray(),
        this.database.variants.toArray(),
        this.database.voidRequests.toArray(),
        this.database.shifts.toArray(),
      ]);

      const daily = buildDailyReport(todayKey, transactions);
      const varByProd = new Map<string, Varian[]>();
      for (const v of variants) {
        const list = varByProd.get(v.barangId) ?? [];
        list.push(v);
        varByProd.set(v.barangId, list);
      }

      const jumlahBarangMenipis = products
        .filter((p) => p.aktif)
        .filter((p) => {
          const pVars = varByProd.get(p.id) ?? [];
          const summary = getProductStockSummary(pVars, p.batasMinStok);
          return (
            summary.statusStok !== 'aman' || pVars.some((v) => v.stok <= p.batasMinStok)
          );
        }).length;

      return {
        omzetHariIni: daily.omzet,
        jumlahTransaksiHariIni: daily.jumlahTransaksi,
        terlarisHariIni: daily.perBarang.slice(0, 5),
        jumlahBarangMenipis,
        perJamHariIni: daily.perJam,
        voidMenungguCount: voidReqs.filter((r) => r.status === 'menunggu').length,
        shiftBerjalan: shifts.filter((s) => !s.tutupAt),
      };
    },

    harian: async (ctx, tanggal) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);
      const transactions = await this.database.transactions.toArray();
      return buildDailyReport(tanggal, transactions);
    },

    bulanan: async (ctx, tahun, bulan) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);
      const [transactions, barangMasuk, categories, products, variants] = await Promise.all([
        this.database.transactions.toArray(),
        this.database.barangMasuk.toArray(),
        this.database.categories.toArray(),
        this.database.products.toArray(),
        this.database.variants.toArray(),
      ]);
      return buildMonthlyReport({
        tahun,
        bulan,
        transactions,
        barangMasuk,
        categories,
        products,
        variants,
      });
    },

    barangLaku: async (ctx, period) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      const [products, variants, categories, transactions, suppliers, supplierPrices] =
        await Promise.all([
          this.database.products.toArray(),
          this.database.variants.toArray(),
          this.database.categories.toArray(),
          this.database.transactions.toArray(),
          this.database.suppliers.toArray(),
          this.database.supplierPrices.toArray(),
        ]);

      return buildProductSalesAnalytics({
        products,
        variants,
        categories,
        transactions,
        suppliers,
        supplierLinks: supplierPrices,
        period,
      });
    },

    restock: async (ctx) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      const [products, variants, categories, transactions, suppliers, supplierPrices] =
        await Promise.all([
          this.database.products.toArray(),
          this.database.variants.toArray(),
          this.database.categories.toArray(),
          this.database.transactions.toArray(),
          this.database.suppliers.toArray(),
          this.database.supplierPrices.toArray(),
        ]);

      return computeRestockRecommendations({
        products,
        variants,
        categories,
        transactions,
        suppliers,
        supplierPrices,
      });
    },
  };

  // ==================== SUPPLIER SERVICE ====================
  suppliers: SupplierService = {
    list: async (ctx) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);
      return this.database.suppliers.toArray();
    },

    detail: async (ctx, id) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      const pemasok = await this.database.suppliers.get(id);
      if (!pemasok) throw new AppError('VALIDASI', 'Pemasok tidak ditemukan.');

      const [prices, variants, products, barangMasukAll] = await Promise.all([
        this.database.supplierPrices.where('pemasokId').equals(id).toArray(),
        this.database.variants.toArray(),
        this.database.products.toArray(),
        this.database.barangMasuk.where('pemasokId').equals(id).toArray(),
      ]);

      const varMap = new Map(variants.map((v) => [v.id, v]));
      const prodMap = new Map(products.map((p) => [p.id, p]));

      const barangDipasok = prices
        .map((hp) => {
          const v = varMap.get(hp.varianId);
          const p = v ? prodMap.get(v.barangId) : undefined;
          if (!v || !p) return null;
          return {
            barangId: p.id,
            varianId: v.id,
            kodeBarang: p.kodeBarang,
            namaBarang: p.nama,
            varianLabel: v.label,
            hargaBeli: hp.hargaBeli,
            stok: v.stok,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const riwayatMasuk = barangMasukAll.sort((a, b) => b.tanggal.localeCompare(a.tanggal));
      const totalPembelian = riwayatMasuk.reduce((sum, bm) => sum + bm.totalNilai, 0);

      return {
        pemasok,
        barangDipasok,
        riwayatMasuk,
        totalPembelian,
        hargaPemasok: prices,
      };
    },

    upsert: async (ctx, dto: UpsertSupplierDTO): Promise<Pemasok> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      if (!dto.nama.trim()) {
        throw new AppError('VALIDASI', 'Nama pemasok wajib diisi.');
      }
      if (!isValidIndonesianWhatsApp(dto.kontakWA)) {
        throw new AppError(
          'VALIDASI',
          'Nomor WhatsApp harus format Indonesia yang valid (contoh 0812... atau 62812...).',
          'kontakWA',
        );
      }
      if (
        !dto.alamat.jalan.trim() ||
        !dto.alamat.kota.trim() ||
        !dto.alamat.provinsi.trim() ||
        !dto.alamat.kodePos.trim()
      ) {
        throw new AppError(
          'VALIDASI',
          'Alamat lengkap pemasok (jalan, kota, provinsi, kode pos) wajib diisi.',
          'alamat',
        );
      }

      const saved: Pemasok = {
        id: dto.id ?? makeId('sup'),
        nama: dto.nama.trim(),
        kategoriDipasok: dto.kategoriDipasok,
        kontakWA: dto.kontakWA.trim(),
        alamat: {
          jalan: dto.alamat.jalan.trim(),
          kota: dto.alamat.kota.trim(),
          provinsi: dto.alamat.provinsi.trim(),
          kodePos: dto.alamat.kodePos.trim(),
        },
        petaUrl: dto.petaUrl?.trim() || undefined,
        leadTimeHari: Math.max(1, Math.floor(dto.leadTimeHari)),
        syaratBayar: dto.syaratBayar.trim() || 'Tunai',
        catatanKualitas: dto.catatanKualitas?.trim() || undefined,
        aktif: dto.aktif,
      };
      await this.database.suppliers.put(saved);

      await this.appendLog({
        userId: ctx.actorUserId!,
        userNama: ctx.actorName ?? 'Admin',
        aksi: dto.id ? 'UBAH_PEMASOK' : 'TAMBAH_PEMASOK',
        target: saved.nama,
      });
      return saved;
    },

    toggleAktif: async (ctx, id, aktif) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);
      const target = await this.database.suppliers.get(id);
      if (!target) throw new AppError('VALIDASI', 'Pemasok tidak ditemukan.');
      await this.database.suppliers.update(id, { aktif });
      await this.appendLog({
        userId: ctx.actorUserId!,
        userNama: ctx.actorName ?? 'Admin',
        aksi: aktif ? 'AKTIFKAN_PEMASOK' : 'NONAKTIFKAN_PEMASOK',
        target: target.nama,
        sebelum: target.aktif ? 'Aktif' : 'Nonaktif',
        sesudah: aktif ? 'Aktif' : 'Nonaktif',
      });
    },
  };

  // ==================== USER SERVICE ====================
  users: UserService = {
    listAll: async (ctx): Promise<UserAdminView[]> => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);
      const all = await this.database.users.toArray();
      return all.map(({ pinHash: _h, pinSalt: _s, ...rest }) => rest);
    },

    create: async (ctx, dto) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);

      const { cleanNama, cleanUsername, cleanEmail } = await this.validateNewAccountDto(dto);
      await this.verifyAndConsumeOtp(
        dto.otpChallengeId,
        dto.otpCode,
        'daftar_akun',
        'email pemilik toko',
      );

      const salt = makeId('salt');
      const pinHash = await hashPin(dto.kataSandi, salt);
      const user = {
        id: makeId('usr'),
        nama: cleanNama,
        username: cleanUsername,
        email: cleanEmail,
        role: 'kasir' as const,
        pinSalt: salt,
        pinHash,
        aktif: true,
        gagalPin: 0,
        createdAt: new Date().toISOString(),
      };
      await this.database.users.put(user);

      await this.appendLog({
        userId: ctx.actorUserId!,
        userNama: ctx.actorName ?? 'Admin',
        aksi: 'TAMBAH_PENGGUNA',
        target: `${user.nama} (@${user.username}, kasir, ${maskEmail(cleanEmail)})`,
        sesudah: 'Disetujui lewat OTP email pemilik toko',
      });

      const { pinHash: _h, pinSalt: _s, ...view } = user;
      return view;
    },

    toggleAktif: async (ctx, userId, aktif) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);
      if (userId === ctx.actorUserId && !aktif) {
        throw new AppError('VALIDASI', 'Anda tidak bisa menonaktifkan akun yang sedang dipakai.');
      }
      const target = await this.database.users.get(userId);
      if (!target) throw new AppError('VALIDASI', 'Pengguna tidak ditemukan.');
      await this.database.users.update(userId, { aktif });
      await this.appendLog({
        userId: ctx.actorUserId!,
        userNama: ctx.actorName ?? 'Admin',
        aksi: aktif ? 'AKTIFKAN_PENGGUNA' : 'NONAKTIFKAN_PENGGUNA',
        target: target.nama,
      });
    },

    unlockAccount: async (ctx, userId) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);
      const target = await this.database.users.get(userId);
      if (!target) throw new AppError('VALIDASI', 'Pengguna tidak ditemukan.');
      await this.database.users.update(userId, { gagalPin: 0, terkunciSampai: undefined });
      await this.appendLog({
        userId: ctx.actorUserId!,
        userNama: ctx.actorName ?? 'Admin',
        aksi: 'BUKA_KUNCI_AKUN',
        target: target.nama,
      });
    },

    listLogs: async (ctx, limit = 200) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);
      return this.database.activityLogs.orderBy('waktu').reverse().limit(limit).toArray();
    },
  };

  // ==================== SETTINGS SERVICE ====================
  settings: SettingsService = {
    get: async () => {
      await this.ensureSeeded();
      const s = await this.database.settings.get('default');
      if (s) {
        return {
          ...s,
          emailPemilik: s.emailPemilik || 'pemilik@tokosepedamajujaya.id',
        };
      }
      return {
        id: 'default',
        namaToko: 'Toko Onderdil Sepeda Maju Jaya',
        alamatToko: 'Jl. Ahmad Yani No. 142, Bandung',
        teleponToko: '0812-3456-7890',
        emailPemilik: 'pemilik@tokosepedamajujaya.id',
        headerStruk: 'Suku Cadang Sepeda Lengkap',
        footerStruk: 'Terima kasih sudah berbelanja!',
        pajakAktif: false,
        pajakPersen: 11,
        metodeAktif: { tunai: true, qris: true, transfer: true },
      };
    },

    update: async (ctx, patch) => {
      await this.simulateHooks(ctx);
      this.requireAuthenticated(ctx);
      this.requireAdmin(ctx);
      if (patch.emailPemilik !== undefined && !isValidEmail(patch.emailPemilik)) {
        throw new AppError(
          'VALIDASI',
          'Format email pemilik toko tidak valid (contoh: pemilik@toko.id).',
          'emailPemilik',
        );
      }
      const current = await this.settings.get();
      const updated: StoreSettings = { ...current, ...patch, id: 'default' };
      await this.database.settings.put(updated);
      await this.appendLog({
        userId: ctx.actorUserId!,
        userNama: ctx.actorName ?? 'Admin',
        aksi: 'UBAH_PENGATURAN',
        target: updated.namaToko,
      });
      return updated;
    },
  };

  // ==================== SYNC SERVICE ====================
  sync: SyncService = {
    pendingCount: async () => {
      await this.ensureSeeded();
      return this.database.offlineQueue.count();
    },

    flush: async (ctx) => {
      await this.ensureSeeded();
      if (ctx.isOffline) {
        return { synced: 0, failed: 0, status: 'menunggu' };
      }

      const queued = await this.database.offlineQueue.orderBy('createdAt').toArray();
      if (queued.length === 0) {
        return { synced: 0, failed: 0, status: 'online' };
      }

      if (ctx.simulateError) {
        for (const q of queued) {
          await this.database.offlineQueue.update(q.id, {
            attempts: q.attempts + 1,
            lastError: 'Simulasi gagal sinkron',
          });
          await this.database.transactions.update(q.payloadId, { syncStatus: 'gagal' });
        }
        return { synced: 0, failed: queued.length, status: 'gagal' };
      }

      let synced = 0;
      for (const q of queued) {
        await this.database.transactions.update(q.payloadId, { syncStatus: 'tersinkron' });
        await this.database.offlineQueue.delete(q.id);
        synced += 1;
      }
      return { synced, failed: 0, status: 'online' };
    },
  };
}

export const api = new MockServiceAdapter();
