import { LOCKOUT_MINUTES, MAX_PIN_ATTEMPTS } from '../lib/constants';

export type LoginState =
  | { status: 'idle' }
  | { status: 'verifying' }
  | { status: 'wrong'; remainingAttempts: number; message: string }
  | { status: 'locked'; terkunciSampai: string; message: string }
  | { status: 'authenticated' };

export type LoginEvent =
  | { type: 'SELECT_USER'; terkunciSampai?: string; nowMs?: number }
  | { type: 'SUBMIT_PIN' }
  | { type: 'PIN_SUCCESS' }
  | { type: 'PIN_WRONG'; remainingAttempts: number; message?: string }
  | { type: 'ACCOUNT_LOCKED'; terkunciSampai: string; message?: string }
  | { type: 'UNLOCK_EXPIRED' }
  | { type: 'RESET' };

export function isAccountLocked(terkunciSampai?: string, nowMs = Date.now()): boolean {
  if (!terkunciSampai) return false;
  const unlockAt = Date.parse(terkunciSampai);
  if (Number.isNaN(unlockAt)) return false;
  return unlockAt > nowMs;
}

export function formatLockoutTime(terkunciSampai: string): string {
  const date = new Date(terkunciSampai);
  if (Number.isNaN(date.getTime())) return '--:--';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}.${mm}`;
}

export function getRemainingLockoutSeconds(terkunciSampai: string, nowMs = Date.now()): number {
  const unlockAt = Date.parse(terkunciSampai);
  if (Number.isNaN(unlockAt)) return 0;
  return Math.max(0, Math.ceil((unlockAt - nowMs) / 1000));
}

export function evaluatePinFailure(
  currentFailures: number,
  nowMs = Date.now(),
  maxAttempts = MAX_PIN_ATTEMPTS,
  lockoutMinutes = LOCKOUT_MINUTES,
): {
  gagalPin: number;
  locked: boolean;
  remainingAttempts: number;
  terkunciSampai?: string;
  message: string;
} {
  const nextFailures = currentFailures + 1;
  if (nextFailures >= maxAttempts) {
    const unlockDate = new Date(nowMs + lockoutMinutes * 60 * 1000);
    const terkunciSampai = unlockDate.toISOString();
    const jam = formatLockoutTime(terkunciSampai);
    return {
      gagalPin: nextFailures,
      locked: true,
      remainingAttempts: 0,
      terkunciSampai,
      message: `Akun terkunci sampai ${jam}. Hubungi admin untuk atur ulang kata sandi.`,
    };
  }

  const remainingAttempts = maxAttempts - nextFailures;
  return {
    gagalPin: nextFailures,
    locked: false,
    remainingAttempts,
    message: `Username atau kata sandi salah. Sisa ${remainingAttempts} percobaan. Periksa kembali lalu coba lagi.`,
  };
}

export function loginReducer(state: LoginState, event: LoginEvent): LoginState {
  switch (event.type) {
    case 'SELECT_USER': {
      if (isAccountLocked(event.terkunciSampai, event.nowMs) && event.terkunciSampai) {
        return {
          status: 'locked',
          terkunciSampai: event.terkunciSampai,
          message: `Akun terkunci sampai ${formatLockoutTime(event.terkunciSampai)}. Hubungi admin untuk atur ulang kata sandi.`,
        };
      }
      return { status: 'idle' };
    }
    case 'SUBMIT_PIN':
      if (state.status === 'locked') return state;
      return { status: 'verifying' };
    case 'PIN_SUCCESS':
      return { status: 'authenticated' };
    case 'PIN_WRONG':
      return {
        status: 'wrong',
        remainingAttempts: event.remainingAttempts,
        message:
          event.message ??
          `Username atau kata sandi salah. Sisa ${event.remainingAttempts} percobaan. Periksa kembali lalu coba lagi.`,
      };
    case 'ACCOUNT_LOCKED':
      return {
        status: 'locked',
        terkunciSampai: event.terkunciSampai,
        message:
          event.message ??
          `Akun terkunci sampai ${formatLockoutTime(event.terkunciSampai)}. Hubungi admin untuk atur ulang kata sandi.`,
      };
    case 'UNLOCK_EXPIRED':
    case 'RESET':
      return { status: 'idle' };
    default:
      return state;
  }
}

