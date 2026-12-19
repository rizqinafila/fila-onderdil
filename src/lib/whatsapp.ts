export const INDONESIAN_WA_REGEX = /^(\+?62|0)8[1-9][0-9]{6,11}$/;

export function cleanPhoneDigits(phone: string): string {
  return phone.replace(/[\s\-().]/g, '');
}

export function isValidIndonesianWhatsApp(phone: string): boolean {
  const cleaned = cleanPhoneDigits(phone);
  return INDONESIAN_WA_REGEX.test(cleaned);
}

export function normalizeIndonesianWhatsApp(phone: string): string {
  const cleaned = cleanPhoneDigits(phone).replace(/^\+/, '');
  if (cleaned.startsWith('0')) {
    return `62${cleaned.slice(1)}`;
  }
  return cleaned;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizeIndonesianWhatsApp(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

