import type { Context } from 'hono';
import { ZodError } from 'zod';
import { isPgNotFoundOrFk, isPgUniqueViolation } from '../config/db.ts';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, message: string, code = 'APP_ERROR', details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function handleApiError(err: unknown, c: Context) {
  if (err instanceof AppError) {
    return c.json(
      {
        error: err.message,
        code: err.code,
        details: err.details,
      },
      err.statusCode as 400 | 401 | 403 | 404 | 409 | 429 | 500
    );
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0]?.message ?? 'بيانات الإدخال غير صالحة';
    return c.json(
      {
        error: firstIssue,
        code: 'VALIDATION_ERROR',
        details: err.flatten().fieldErrors,
      },
      400
    );
  }

  if (isPgUniqueViolation(err)) {
    return c.json(
      {
        error: 'هذه القيمة مستخدمة مسبقاً (حقل فريد)',
        code: 'UNIQUE_CONSTRAINT',
      },
      409
    );
  }

  const pgCode = isPgNotFoundOrFk(err);
  if (pgCode === '23503') {
    return c.json(
      {
        error: 'السجل المرتبط غير موجود أو لا يمكن حذفه لارتباطه ببيانات أخرى',
        code: 'FOREIGN_KEY_CONSTRAINT',
      },
      400
    );
  }

  console.error('Unhandled API error:', err);
  return c.json(
    {
      error: 'حدث خطأ غير متوقع في الخادم',
      code: 'INTERNAL_SERVER_ERROR',
    },
    500
  );
}
