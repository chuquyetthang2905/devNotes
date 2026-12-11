const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 5;

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

interface GlobalWithRateLimit {
  __devnotesLoginRateLimit?: Map<string, RateLimitRecord>;
}

const globalForRateLimit = globalThis as unknown as GlobalWithRateLimit;

function getStore(): Map<string, RateLimitRecord> {
  if (!globalForRateLimit.__devnotesLoginRateLimit) {
    globalForRateLimit.__devnotesLoginRateLimit = new Map<string, RateLimitRecord>();
  }
  return globalForRateLimit.__devnotesLoginRateLimit;
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const store = getStore();
  const now = Date.now();
  const record = store.get(ip);

  if (!record) {
    return { allowed: true, retryAfterSec: 0 };
  }

  if (now >= record.resetAt) {
    store.delete(ip);
    return { allowed: true, retryAfterSec: 0 };
  }

  if (record.count >= MAX_FAILED_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((record.resetAt - now) / 1000),
    };
  }

  return { allowed: true, retryAfterSec: 0 };
}

export function recordFailedLoginAttempt(ip: string): void {
  const store = getStore();
  const now = Date.now();
  const existing = store.get(ip);

  if (!existing || now >= existing.resetAt) {
    store.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    store.set(ip, { count: existing.count + 1, resetAt: existing.resetAt });
  }
}

export function clearLoginRateLimit(ip: string): void {
  getStore().delete(ip);
}
