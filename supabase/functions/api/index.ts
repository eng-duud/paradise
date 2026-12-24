import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { getEnv } from './config/env.ts';
import { enforceCsrf } from './lib/csrf.ts';
import { handleApiError } from './lib/errors.ts';
import { adminRoutes } from './routes/admin.routes.ts';
import { authRoutes } from './routes/auth.routes.ts';
import { publicRoutes } from './routes/public.routes.ts';

function normalizeApiPath(pathname: string): string {
  // Handle direct Supabase URL (/functions/v1/api/...), proxied URL (/api/...), or bare (/...)
  let p = pathname;
  if (p.startsWith('/functions/v1/api')) {
    p = p.slice('/functions/v1/api'.length);
  } else if (p === '/api' || p.startsWith('/api/')) {
    p = p.slice('/api'.length);
  }
  if (!p.startsWith('/')) p = `/${p}`;
  if (p.length > 1) p = p.replace(/\/+$/, '');
  return p;
}

const app = new Hono();

app.use(
  '*',
  secureHeaders({
    crossOriginResourcePolicy: 'cross-origin',
  })
);

app.use(
  '*',
  cors({
    origin: (origin) => {
      if (!origin) return null;
      try {
        const env = getEnv();
        return env.allowedOrigins.includes(origin) ? origin : null;
      } catch {
        return null;
      }
    },
    credentials: true,
    allowHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);

app.use('*', async (c, next) => {
  const normalizedPath = normalizeApiPath(new URL(c.req.url).pathname);
  enforceCsrf(c, normalizedPath);
  await next();
});

app.route('/auth', authRoutes);
app.route('/admin', adminRoutes);
app.route('/', publicRoutes);

app.notFound((c) => {
  return c.json({ error: 'المسار غير موجود', code: 'ROUTE_NOT_FOUND' }, 404);
});

app.onError((err, c) => handleApiError(err, c));

export function handleRequest(req: Request): Promise<Response> | Response {
  const url = new URL(req.url);
  const normalizedPath = normalizeApiPath(url.pathname);
  if (normalizedPath !== url.pathname) {
    url.pathname = normalizedPath;
    const rewritten = new Request(url.toString(), req);
    return app.fetch(rewritten);
  }
  return app.fetch(req);
}

const denoRuntime = (globalThis as { Deno?: { serve(handler: (req: Request) => Response | Promise<Response>): void } }).Deno;
if (denoRuntime) {
  denoRuntime.serve(handleRequest);
}
