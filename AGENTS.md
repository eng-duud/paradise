# Paradise Store — Workspace Rules

## Brand, Localization & Single Source of Truth
- Storefront identity: **بارادايس | Paradise**, Arabic **RTL** (`dir="rtl"`), palette: Warm Sand, Deep Olive, Sun Gold.
- `SiteSettings` is the single source of truth for store name, tagline, description, contact numbers, hero text, logo, favicon, and OG share image.
- Never hardcode brand strings, contact info, or OG meta tags in JSX, `index.html`, or [`middleware.ts`](middleware.ts) — always read dynamically from `SiteSettings` / public config (with safe neutral fallbacks only when DB is unreachable).

## Storefront & Checkout UX Invariants
- **Checkout payment accounts (select-first)**: Never render full transfer details for all wallets/banks simultaneously. The customer must select one payment method first; only the selected account's transfer details and instructions are revealed.
- **Instant scroll-to-top on navigation**: Keep `ScrollToTop` inside `useLayoutEffect` with `window.history.scrollRestoration = 'manual'` and temporarily set `document.documentElement.style.scrollBehavior = 'auto'` around `window.scrollTo(0, 0)` so pages never flash scrolled down before jumping up.
- **Minimal product share UX**: Keep the product share trigger in `ProductDetailPage.tsx` as a clean icon-only button (`ProductShareButton`) that opens the native share sheet or a clean share modal without verbose copy.
- **Simplified post-signup activation**: Keep `ActivateAccountPage` minimal and focused on a frictionless 1-click Telegram activation flow.

## Security & Database Invariants
- **Admin path isolation**: Never hardcode or expose the secret admin path (`VITE_ADMIN_PATH`) in storefront navigation, public links, sitemaps, or error messages.
- **Mandatory RLS**: Every new PostgreSQL table added under `supabase/migrations/` MUST include `ALTER TABLE "<Table>" ENABLE ROW LEVEL SECURITY;` in the same migration file.
- **Preserve 2FA OTP**: Never bypass or weaken Telegram 2FA OTP verification (`LoginOtpChallenge`) for login/admin sessions.
- **Protect live store data**: Never overwrite, wipe, or seed over live `SiteSettings`, `PaymentAccount`, or `ShippingZone` records during local checks or automated tests.

## Automatic Skill Routing Guardrails
Invoke the matching skill before executing work in its domain:
- SQL, schema, migrations, RLS, indexes, queries → `supabase-postgres-best-practices`
- React/Vite UI, performance, bundle splitting, components → `react-best-practices`, `frontend-ui-engineering`, `web-design-guidelines`
- 3D Hero / Three.js / R3F / WebGL → `threejs-performance` (and `threejs-react-three-fiber`)
- Security headers, CSP, auth, input validation, pre-push review → `security-and-hardening`, `code-review-and-quality`
- Bugs, test failures, unexpected behavior → `systematic-debugging`
- New business logic or helpers → `test-driven-development`
- Release, deployment, and live verification → `paradise-release-verify`

## Mandatory Pre-Push Verification
Before committing or pushing changes, run:
```bash
npm run typecheck && npm run build && npm test
```
