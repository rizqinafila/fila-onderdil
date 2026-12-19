type LogLevel = 'INFO' | 'WARN' | 'ERROR';

const SENSITIVE_KEYS = new Set([
  'pin',
  'pinhash',
  'pinbaru',
  'password',
  'katasandi',
  'katasandibaru',
  'otp',
  'otpcode',
  'simulatedotpcode',
  'kontakwa',
  'alamat',
  'pelanggan',
  'phone',
  'nowa',
]);

function sanitizeMeta(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(sanitizeMeta);
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        out[k] = '[TERLINDUNGI]';
      } else {
        out[k] = sanitizeMeta(v);
      }
    }
    return out;
  }
  return value;
}

function writeLog(level: LogLevel, message: string, meta?: unknown): void {
  const isDev =
    typeof import.meta !== 'undefined' &&
    Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);
  if (!isDev) return;

  const ts = new Date().toISOString();
  const formatted = `[${ts}] - [${level}] - ${message}`;
  const safeMeta = meta !== undefined ? sanitizeMeta(meta) : undefined;

  if (level === 'ERROR') {
    if (safeMeta !== undefined) console.error(formatted, safeMeta);
    else console.error(formatted);
  } else if (level === 'WARN') {
    if (safeMeta !== undefined) console.warn(formatted, safeMeta);
    else console.warn(formatted);
  } else {
    if (safeMeta !== undefined) console.info(formatted, safeMeta);
    else console.info(formatted);
  }
}

export const logger = {
  info: (message: string, meta?: unknown) => writeLog('INFO', message, meta),
  warn: (message: string, meta?: unknown) => writeLog('WARN', message, meta),
  error: (message: string, meta?: unknown) => writeLog('ERROR', message, meta),
};

