import type { Context } from 'hono';
import { AppError } from './errors.ts';

interface Bucket {
  count: number;
  resetAt: number;
}

const stores = new Map<string, Map<string, Bucket>>();

function clientIp(c: Context): string {
  const fwd = c.req.header('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return c.req.header('cf-connecting-ip') || c.req.header('x-real-ip') || 'unknown';
}

/**
 * Lightweight per-isolate rate limiter for Supabase Edge Functions.
 */
export function checkRateLimit(
  c: Context,
  bucketName: string,
  maxRequests: number,
  windowMs: number,
  messageAr: string
): void {
  let store = stores.get(bucketName);
  if (!store) {
    store = new Map();
    stores.set(bucketName, store);
  }

  const key = clientIp(c);
  const now = Date.now();
  const existing = store.get(key);

  if (!existing || now > existing.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  if (existing.count >= maxRequests) {
    throw new AppError(429, messageAr, 'RATE_LIMITED');
  }

  existing.count += 1;
}
