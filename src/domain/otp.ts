export const OTP_LENGTH = 6;
export const OTP_EXPIRY_MINUTES = 5;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 30;

export function generateOtpCode(): string {
  const num = 100_000 + Math.floor(Math.random() * 900_000);
  return String(num);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0) return trimmed;
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  if (local.length <= 2) {
    return `${local[0] ?? '*'}***@${domain}`;
  }
  return `${local.slice(0, 2)}***@${domain}`;
}

export function isOtpExpired(expiresAt: string, nowMs = Date.now()): boolean {
  const expMs = Date.parse(expiresAt);
  if (Number.isNaN(expMs)) return true;
  return nowMs >= expMs;
}

export function getOtpRemainingSeconds(expiresAt: string, nowMs = Date.now()): number {
  const expMs = Date.parse(expiresAt);
  if (Number.isNaN(expMs)) return 0;
  return Math.max(0, Math.ceil((expMs - nowMs) / 1000));
}

export function evaluateOtpCheck(params: {
  used: boolean;
  expiresAt: string;
  attempts: number;
  isCodeMatch: boolean;
  recipientLabel?: string;
  nowMs?: number;
}):
  | { ok: true }
  | { ok: false; nextAttempts: number; message: string } {
  const nowMs = params.nowMs ?? Date.now();
  const targetLabel = params.recipientLabel ?? 'email tujuan';

  if (params.used) {
    return {
      ok: false,
      nextAttempts: params.attempts,
      message: `Kode OTP sudah digunakan. Minta kirim ulang kode OTP baru ke ${targetLabel}.`,
    };
  }

  if (isOtpExpired(params.expiresAt, nowMs)) {
    return {
      ok: false,
      nextAttempts: params.attempts,
      message: `Kode OTP sudah kedaluwarsa. Minta kirim ulang kode OTP baru ke ${targetLabel}.`,
    };
  }

  if (params.attempts >= OTP_MAX_ATTEMPTS) {
    return {
      ok: false,
      nextAttempts: params.attempts,
      message: `Batas percobaan OTP tercapai. Minta kirim ulang kode OTP baru ke ${targetLabel}.`,
    };
  }

  if (!params.isCodeMatch) {
    const nextAttempts = params.attempts + 1;
    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts);
    if (remaining === 0) {
      return {
        ok: false,
        nextAttempts,
        message: `Kode OTP salah dan batas percobaan habis. Kirim ulang kode OTP baru ke ${targetLabel}.`,
      };
    }
    return {
      ok: false,
      nextAttempts,
      message: `Kode OTP salah. Sisa ${remaining} percobaan. Periksa kode dari ${targetLabel}.`,
    };
  }

  return { ok: true };
}

