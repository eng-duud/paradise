const raw = (import.meta.env.VITE_ADMIN_PATH as string | undefined)?.trim() ?? '';

function normalizeBasePath(input: string): string | null {
  if (!input) return null;
  const cleaned = input.replace(/^\/+|\/+$/g, '').trim();
  if (!cleaned) return null;
  return `/${cleaned}`;
}

/**
 * Secret admin dashboard route configured via `VITE_ADMIN_PATH` in environment variables.
 * When unset, the admin route is not mounted at all and `/admin` returns 404.
 */
export const ADMIN_BASE_PATH = normalizeBasePath(raw);

export function adminPath(subPath = ''): string {
  const base = ADMIN_BASE_PATH ?? '/__admin_disabled__';
  const clean = subPath.replace(/^\/+/, '').replace(/^admin\/?/, '');
  return clean ? `${base}/${clean}` : base;
}
