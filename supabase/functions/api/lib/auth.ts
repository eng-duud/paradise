import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { jwtVerify, SignJWT } from 'jose';
import type { AccountStatus, AuthUserDTO, VerificationMethod } from '../../_shared/index.ts';
import { getSql, toIso } from '../config/db.ts';
import { getEnv } from '../config/env.ts';
import { AppError } from './errors.ts';

export const AUTH_COOKIE_NAME = 'paradise_session';
const DEFAULT_COOKIE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export interface AuthenticatedUser {
  id: string;
  name: string;
  phone: string;
  role: 'CUSTOMER' | 'ADMIN';
  status: AccountStatus;
  verificationMethod: VerificationMethod;
  verifiedAt: Date | string | null;
  telegramUserId: string | null;
  whatsappVerificationCode: string | null;
  createdAt: Date | string;
}

function parseDurationSeconds(spec: string, fallback = DEFAULT_COOKIE_MAX_AGE_SECONDS): number {
  const match = /^(\d+)\s*(ms|s|m|h|d)?$/i.exec(spec.trim());
  if (!match) return fallback;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return fallback;
  const unit = (match[2] ?? 's').toLowerCase();
  switch (unit) {
    case 'ms':
      return Math.max(1, Math.floor(amount / 1000));
    case 's':
      return amount;
    case 'm':
      return amount * 60;
    case 'h':
      return amount * 60 * 60;
    case 'd':
      return amount * 24 * 60 * 60;
    default:
      return fallback;
  }
}

export function mapAuthUser(user: AuthenticatedUser): AuthUserDTO {
  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    role: user.role,
    status: user.status,
    verificationMethod: user.verificationMethod,
    verifiedAt: user.verifiedAt ? toIso(user.verifiedAt) : null,
    telegramLinked: Boolean(user.telegramUserId),
    whatsappVerificationCode: user.whatsappVerificationCode,
    createdAt: toIso(user.createdAt),
  };
}

export async function signAuthToken(userId: string, role: 'CUSTOMER' | 'ADMIN'): Promise<string> {
  const env = getEnv();
  const secret = new TextEncoder().encode(env.JWT_SECRET);
  const maxAge = parseDurationSeconds(env.JWT_EXPIRES_IN);
  return new SignJWT({ sub: userId, role })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + maxAge)
    .sign(secret);
}

export function setAuthCookie(c: Context, token: string): void {
  const env = getEnv();
  setCookie(c, AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAMESITE,
    maxAge: parseDurationSeconds(env.JWT_EXPIRES_IN),
    path: '/',
  });
}

export function clearAuthCookie(c: Context): void {
  const env = getEnv();
  deleteCookie(c, AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAMESITE,
    path: '/',
  });
}

function extractToken(c: Context): string | null {
  const cookieToken = getCookie(c, AUTH_COOKIE_NAME);
  if (cookieToken) return cookieToken;
  const authHeader = c.req.header('authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return null;
}

export async function resolveUserFromContext(c: Context): Promise<AuthenticatedUser | null> {
  const token = extractToken(c);
  if (!token) return null;

  let userId = '';
  try {
    const secret = new TextEncoder().encode(getEnv().JWT_SECRET);
    const { payload } = await jwtVerify(token, secret, { algorithms: ['HS256'] });
    if (typeof payload.sub === 'string' && payload.sub) {
      userId = payload.sub;
    }
  } catch {
    return null;
  }

  if (!userId) return null;

  const sql = getSql();
  const rows = await sql<AuthenticatedUser[]>`
    SELECT
      "id", "name", "phone", "role", "status", "verificationMethod",
      "verifiedAt", "telegramUserId", "whatsappVerificationCode", "createdAt"
    FROM "User"
    WHERE "id" = ${userId}
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function getOptionalUser(c: Context): Promise<AuthenticatedUser | null> {
  const user = await resolveUserFromContext(c);
  if (user && user.status === 'SUSPENDED') {
    clearAuthCookie(c);
    return null;
  }
  return user;
}

export async function requireAuthUser(c: Context): Promise<AuthenticatedUser> {
  const user = await resolveUserFromContext(c);
  if (!user) {
    throw new AppError(401, 'يرجى تسجيل الدخول للمتابعة', 'UNAUTHORIZED');
  }
  if (user.status === 'SUSPENDED') {
    clearAuthCookie(c);
    throw new AppError(403, 'تم إيقاف هذا الحساب من قبل الإدارة', 'ACCOUNT_SUSPENDED');
  }
  return user;
}

export function assertActiveUser(user: AuthenticatedUser): void {
  if (user.status === 'SUSPENDED') {
    throw new AppError(403, 'تم إيقاف هذا الحساب من قبل الإدارة', 'ACCOUNT_SUSPENDED');
  }
  if (user.role !== 'ADMIN' && user.status !== 'ACTIVE') {
    throw new AppError(
      403,
      'حسابك بانتظار التفعيل. يرجى توثيق حسابك عبر بوت تيليجرام أو واتساب المتجر للمتابعة.',
      'ACCOUNT_PENDING_APPROVAL'
    );
  }
}

export async function requireAdminUser(c: Context): Promise<AuthenticatedUser> {
  const user = await requireAuthUser(c);
  if (user.role !== 'ADMIN') {
    throw new AppError(403, 'غير مصرح لك بالوصول إلى لوحة الإدارة', 'FORBIDDEN');
  }
  return user;
}
