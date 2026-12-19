export type ErrorCode =
  | 'VALIDASI'
  | 'STOK_KURANG'
  | 'BARCODE_ASING'
  | 'PIN_SALAH'
  | 'AKUN_TERKUNCI'
  | 'QRIS_GAGAL'
  | 'TRANSFER_GAGAL'
  | 'OFFLINE'
  | 'FORBIDDEN'
  | 'SESI_HABIS'
  | 'TIDAK_TERDUGA';

export interface ServiceErrorShape {
  code: ErrorCode;
  message: string;
  field?: string;
}

export class AppError extends Error implements ServiceErrorShape {
  code: ErrorCode;
  field?: string;

  constructor(code: ErrorCode, message: string, field?: string) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.field = field;
  }
}

export const DEFAULT_ERROR_MESSAGES: Record<ErrorCode, string> = {
  VALIDASI: 'Jumlah harus angka minimal 1.',
  STOK_KURANG: 'Stok tidak cukup. Kurangi jumlah atau pilih barang lain.',
  BARCODE_ASING: 'Kode tidak dikenal. Coba scan ulang atau cari lewat nama.',
  PIN_SALAH: 'Username atau kata sandi salah. Periksa kembali lalu coba lagi.',
  AKUN_TERKUNCI: 'Akun terkunci sementara. Hubungi admin untuk atur ulang kata sandi.',
  QRIS_GAGAL: 'Pembayaran QRIS belum berhasil. Coba lagi atau pilih metode lain.',
  TRANSFER_GAGAL:
    'Pembayaran transfer belum berhasil atau dana belum masuk. Coba lagi atau pilih metode lain.',
  OFFLINE: 'Tidak ada internet. Transaksi tetap tersimpan dan dikirim otomatis nanti.',
  FORBIDDEN: 'Anda tidak punya akses ke halaman atau tindakan ini.',
  SESI_HABIS: 'Sesi berakhir. Masukkan kata sandi untuk lanjut.',
  TIDAK_TERDUGA: 'Terjadi masalah. Coba lagi. Jika tetap terjadi, hubungi admin.',
};

export function toFriendlyError(err: unknown): ServiceErrorShape {
  if (err instanceof AppError) {
    return { code: err.code, message: err.message, field: err.field };
  }
  if (err && typeof err === 'object' && 'code' in err && 'message' in err) {
    const candidate = err as { code: unknown; message: unknown; field?: unknown };
    if (typeof candidate.code === 'string' && typeof candidate.message === 'string') {
      return {
        code: candidate.code as ErrorCode,
        message: candidate.message,
        field: typeof candidate.field === 'string' ? candidate.field : undefined,
      };
    }
  }
  return {
    code: 'TIDAK_TERDUGA',
    message: DEFAULT_ERROR_MESSAGES.TIDAK_TERDUGA,
  };
}

