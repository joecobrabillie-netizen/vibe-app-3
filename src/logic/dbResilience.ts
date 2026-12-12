const TRANSIENT_PG_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EPIPE',
  'ENOTFOUND',
  '57P01', // admin_shutdown
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now (database starting up)
  '08000', // connection_exception
  '08001', // sqlclient_unable_to_establish_sqlconnection
  '08003', // connection_does_not_exist
  '08004', // sqlserver_rejected_establishment_of_sqlconnection
  '08006', // connection_failure
]);

const TRANSIENT_MESSAGE_FRAGMENTS = [
  'connection terminated',
  'connection ended',
  'terminating connection due to administrator command',
  'the database system is starting up',
  'socket hang up',
  'client has encountered a connection error',
  'connection reset by peer',
];

function extractErrorFields(err: unknown): { message: string; code: string; cause?: unknown } {
  if (!err || typeof err !== 'object') {
    return { message: typeof err === 'string' ? err : '', code: '' };
  }
  const obj = err as { message?: unknown; code?: unknown; cause?: unknown };
  return {
    message: typeof obj.message === 'string' ? obj.message : '',
    code: typeof obj.code === 'string' ? obj.code : '',
    cause: obj.cause,
  };
}

export function isTransientPgError(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current; depth += 1) {
    const { message, code, cause } = extractErrorFields(current);
    if (code && TRANSIENT_PG_CODES.has(code)) {
      return true;
    }
    const lower = message.toLowerCase();
    if (lower && TRANSIENT_MESSAGE_FRAGMENTS.some((frag) => lower.includes(frag))) {
      return true;
    }
    current = cause;
  }
  return false;
}

export function formatSafePgError(error: unknown): string {
  const { message, code } = extractErrorFields(error);
  const cleanMsg = (message || String(error ?? 'Unknown SQL error'))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
  return code ? `[${code}] ${cleanMsg}` : cleanMsg;
}

export async function withDbRetry<T>(
  operation: () => Promise<T>,
  options: { maxAttempts?: number; baseDelayMs?: number } = {}
): Promise<T> {
  const maxAttempts = Math.max(1, options.maxAttempts ?? 3);
  const baseDelayMs = Math.max(0, options.baseDelayMs ?? 150);

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt >= maxAttempts || !isTransientPgError(error)) {
        throw error;
      }
      const delay = baseDelayMs * attempt;
      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
}
