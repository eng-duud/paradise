---
name: paradise-release-verify
description: >-
  Runs Paradise Store build, typecheck, tests, Supabase migration/Edge Function
  deployment checks, and live Vercel + OG metadata verification. Use when
  deploying or verifying changes to the Paradise store. Don't use for unrelated
  repositories or pure UI prototyping.
---

# Paradise Store — Release & Live Verification

Follow this checklist in order before declaring a release complete. Never overwrite live `SiteSettings`, `PaymentAccount`, or `ShippingZone` records during verification.

## 1. Local Quality Gates
Run from `/home/antigravity/eng-duud/paradise`:

```bash
npm run typecheck && npm run build && npm test
```

Check `git status` and review `dist/assets/` bundle sizes when storefront routes or 3D code changed.

## 2. Backend & Migration Alignment (Supabase)
- **Edge Function (`api`)**: Changes under `supabase/functions/**`, `supabase/config.toml`, or `.github/workflows/deploy-supabase.yml` auto-deploy on push to `main` via GitHub Actions using:
  `npx --yes supabase@3.8.0 functions deploy api --remote="$PROJECT_REF" --no-verify-jwt --yes`
  Verify the latest workflow run succeeded with `gh run list --limit 5`.
- **SQL Migrations (`supabase/migrations/*.sql`)**: Migrations are **NOT** auto-pushed on normal git push. Confirm every new table enables Row Level Security (`ENABLE ROW LEVEL SECURITY`), and remind/trigger the manual `workflow_dispatch` option (`run_migrations: true`, requires `SUPABASE_DB_PASSWORD`) or push via Supabase CLI when new `.sql` files were added.

## 3. Live Site Config Verification
Verify the production public config endpoint returns HTTP 200 and live `SiteSettings`:

```bash
curl -sS -o /dev/null -w "%{http_code}\n" https://paradise-opal.vercel.app/api/public/site-config
curl -sS https://paradise-opal.vercel.app/api/public/site-config | jq '{storeNameAr, storeNameEn, hasLogo: (.logoUrl != null), hasFavicon: (.faviconUrl != null), hasOg: (.ogImageUrl != null)}'
```

## 4. Dynamic OG Share Metadata Verification (Crawler UA)
Verify Vercel Edge `middleware.ts` injects live Open Graph tags for social crawlers on both `/` and a real product URL `/products/<slug>`:

```bash
curl -sS -A "WhatsApp/2" https://paradise-opal.vercel.app/ | grep -E 'property="og:|name="twitter:'
curl -sS -A "WhatsApp/2" https://paradise-opal.vercel.app/products/<slug> | grep -E 'property="og:|name="twitter:'
```

Confirm:
- `og:title`, `og:description`, and `og:image` match the live `SiteSettings` / product data (never stale or hardcoded placeholders).
- Product pages return product-specific title, description, and image.

## 5. Manual Sanity Reminders
- Checkout shows payment details only after selecting a method (select-first).
- Navigating to `/products/<slug>` lands immediately at scroll position `0` with no downward flash.
- Admin login/logout preserves Telegram 2FA OTP challenge flow.
- Keep `VITE_ADMIN_PATH` absent from all public responses and links.
