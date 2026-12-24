import type { Context } from 'hono';
import { getCookie } from 'hono/cookie';
import { getEnv } from '../config/env.ts';
import { AUTH_COOKIE_NAME } from './auth.ts';
import { AppError } from './errors.ts';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const EXEMPT_PATHS = new Set(['/auth/telegram/webhook']);

function extractOrigin(urlStr: string): string | null {
  try {
    return new URL(urlStr).origin;
  } catch {
    return null;
  }
}

function isOriginAllowed(origin: string, reqHost: string | undefined, allowedOrigins: string[]): boolean {
  if (allowedOrigins.includes(origin)) return true;
  // Allow same-origin requests behind Vercel rewrite proxy when host matches
  if (reqHost) {
    const cleanHost = reqHost.split(',')[0].trim();
    try {
      if (new URL(origin).host === cleanHost) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function enforceCsrf(c: Context, normalizedPath: string): void {
  if (!MUTATING_METHODS.has(c.req.method)) return;
  if (EXEMPT_PATHS.has(normalizedPath)) return;

  const env = getEnv();
  const reqHost = c.req.header('x-forwarded-host') || c.req.header('host');

  const originHeader = c.req.header('origin');
  if (originHeader) {
    if (!isOriginAllowed(originHeader, reqHost, env.allowedOrigins)) {
      throw new AppError(403, 'تم رفض الطلب لأسباب أمنية (CSRF Origin)', 'CSRF_ORIGIN_DENIED');
    }
  } else {
    const refererHeader = c.req.header('referer');
    if (refererHeader) {
      const refOrigin = extractOrigin(refererHeader);
      if (!refOrigin || !isOriginAllowed(refOrigin, reqHost, env.allowedOrigins)) {
        throw new AppError(403, 'تم رفض الطلب لأسباب أمنية (CSRF Referer)', 'CSRF_ORIGIN_DENIED');
      }
    }
  }

  if (getCookie(c, AUTH_COOKIE_NAME)) {
    const hasCustomHeader = Boolean(c.req.header('x-requested-with'));
    const contentType = c.req.header('content-type') ?? '';
    const isJson = contentType.toLowerCase().includes('application/json');
    if (!hasCustomHeader && !isJson) {
      throw new AppError(403, 'تم رفض الطلب لغياب ترويسة الحماية الأمنية', 'CSRF_HEADER_REQUIRED');
    }
  }
}
