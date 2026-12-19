import { describe, expect, it } from 'vitest';
import {
  evaluateOtpCheck,
  generateOtpCode,
  getOtpRemainingSeconds,
  isOtpExpired,
  isValidEmail,
  maskEmail,
  OTP_MAX_ATTEMPTS,
} from '../../domain/otp';

describe('domain/otp', () => {
  it('generates 6-digit numeric OTP codes', () => {
    for (let i = 0; i < 20; i++) {
      const code = generateOtpCode();
      expect(code).toMatch(/^\d{6}$/);
    }
  });

  it('validates and masks store owner email cleanly', () => {
    expect(isValidEmail('pemilik@tokosepedamajujaya.id')).toBe(true);
    expect(isValidEmail('bukan-email')).toBe(false);
    expect(maskEmail('pemilik@tokosepedamajujaya.id')).toBe('pe***@tokosepedamajujaya.id');
    expect(maskEmail('ab@toko.id')).toBe('a***@toko.id');
  });

  it('tracks OTP expiry and remaining seconds', () => {
    const now = Date.UTC(2026, 10, 27, 13, 0, 0);
    const expiresAt = new Date(now + 120_000).toISOString();
    expect(isOtpExpired(expiresAt, now)).toBe(false);
    expect(getOtpRemainingSeconds(expiresAt, now)).toBe(120);
    expect(isOtpExpired(expiresAt, now + 120_000)).toBe(true);
    expect(getOtpRemainingSeconds(expiresAt, now + 130_000)).toBe(0);
  });

  it('enforces single-use, expiry, max attempts, and wrong code feedback', () => {
    const now = Date.UTC(2026, 10, 27, 13, 0, 0);
    const validExp = new Date(now + 300_000).toISOString();

    expect(
      evaluateOtpCheck({ used: true, expiresAt: validExp, attempts: 0, isCodeMatch: true, nowMs: now }).ok,
    ).toBe(false);

    expect(
      evaluateOtpCheck({
        used: false,
        expiresAt: new Date(now - 1000).toISOString(),
        attempts: 0,
        isCodeMatch: true,
        nowMs: now,
      }).ok,
    ).toBe(false);

    const wrongRes = evaluateOtpCheck({
      used: false,
      expiresAt: validExp,
      attempts: 1,
      isCodeMatch: false,
      nowMs: now,
    });
    expect(wrongRes.ok).toBe(false);
    if (!wrongRes.ok) {
      expect(wrongRes.nextAttempts).toBe(2);
      expect(wrongRes.message).toContain(`Sisa ${OTP_MAX_ATTEMPTS - 2} percobaan`);
    }

    expect(
      evaluateOtpCheck({
        used: false,
        expiresAt: validExp,
        attempts: OTP_MAX_ATTEMPTS,
        isCodeMatch: true,
        nowMs: now,
      }).ok,
    ).toBe(false);

    expect(
      evaluateOtpCheck({
        used: false,
        expiresAt: validExp,
        attempts: 0,
        isCodeMatch: true,
        nowMs: now,
      }),
    ).toEqual({ ok: true });
  });
});

