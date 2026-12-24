# متجر بارادايس | Paradise Store

متجر إلكتروني عربي (`RTL`) بتصميم `3D` عصري وهوية لونية قائمة على قاعدة **60 / 30 / 10**:
- الأساسي (60%): `#D8C3A0` (رملي دافئ)
- الثانوي (30%): `#5B5E3C` (زيتوني داكن)
- الملفت للنظر (10%): `#FFD21F` (ذهبي مشرق)

## المعمارية (بدون Monorepo — مشروع واحد بسيط)
- **الواجهة الأمامية (`Vercel`):** React 19 + Vite + TypeScript + Tailwind CSS v4 + Three.js / React Three Fiber + Framer Motion + TanStack Query + Zustand (`src/` + `public/` + `index.html`).
- **الباك إند بالكامل (`Supabase`):**
  - قاعدة البيانات: **PostgreSQL** (`supabase/migrations/0001_init.sql` + `0002_rls.sql` مع تفعيل **RLS** لإغلاق الوصول العام المباشر).
  - الخادم / API: **Supabase Edge Function** واحدة (`supabase/functions/api/`) مبنية على **Hono** + `postgres.js` (Transactions ذرية للمخزون والطلبات) + `jose` (JWT) + `bcryptjs`.
- **الصور والإيصالات (`Cloudinary`):** رفع الصور العامة والإيصالات الخاصة الموقّعة (`authenticated`) عبر Cloudinary REST API + Web Crypto.
- **الأنواع والمخططات المشتركة (`supabase/functions/_shared/`):** مصدر واحد لـ Zod schemas، تحويل العملات (`YER -> SAR`)، تطبيع أرقام الهواتف، وآلة حالات الطلب — مشترك مباشرة بين الواجهة وEdge Function.

---

## خطوات النشر (Vercel + Supabase + Cloudinary)

### 1. إعداد Supabase (قاعدة البيانات + الباك إند)
1. أنشئ مشروعاً جديداً على [Supabase](https://supabase.com) واحفظ:
   - `PROJECT_REF` (موجود في رابط المشروع: `https://<PROJECT_REF>.supabase.co`).
   - كلمة مرور قاعدة البيانات (`DB_PASSWORD`).
2. اربط المشروع وطبّق مخطط الجداول وسياسات الأمان (RLS):
   ```bash
   npx supabase login
   npx supabase link --project-ref <YOUR_PROJECT_REF>
   npx supabase db push
   ```
   *(ملاحظة: عدّل `project_id` في `supabase/config.toml` أيضاً إذا أردت.)*
3. أضف البيانات الأولية وحساب الأدمن (مرة واحدة فقط):
   ```bash
   DATABASE_URL="postgresql://postgres:<DB_PASSWORD>@db.<YOUR_PROJECT_REF>.supabase.co:5432/postgres?sslmode=require" \
   ADMIN_SEED_PHONE="+967770000000" \
   ADMIN_SEED_PASSWORD="StrongPassword123!" \
   npm run db:seed
   ```
4. اضبط أسرار (Secrets) دالة الـ API في Supabase:
   ```bash
   npx supabase secrets set \
     NODE_ENV=production \
     JWT_SECRET="$(openssl rand -hex 32)" \
     CLIENT_ORIGIN="https://your-store.vercel.app" \
     COOKIE_SAMESITE=lax \
     COOKIE_SECURE=true \
     CLOUDINARY_CLOUD_NAME="your_cloud_name" \
     CLOUDINARY_API_KEY="your_api_key" \
     CLOUDINARY_API_SECRET="your_api_secret" \
     CLOUDINARY_FOLDER="paradise-store" \
     TELEGRAM_MODE=disabled
   ```
   *(لتفعيل بوت تيليجرام التلقائي: اضبط `TELEGRAM_MODE=webhook` و`TELEGRAM_BOT_TOKEN` و`TELEGRAM_BOT_USERNAME` و`TELEGRAM_WEBHOOK_SECRET` ثم سجّل الـ Webhook على `https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/api/auth/telegram/webhook`.)*
5. انشر دالة الـ API (**مع `--no-verify-jwt`** لأن التطبيق يدير المصادقة بنفسه):
   ```bash
   npx supabase functions deploy api --no-verify-jwt
   ```

### 2. إعداد Vercel (الواجهة الأمامية فقط)
1. افتح ملف `vercel.json` في جذر المستودع واستبدل `YOUR_PROJECT_REF` بمعرّف مشروعك في Supabase:
   ```json
   {
     "source": "/api/:path*",
     "destination": "https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/api/:path*"
   }
   ```
2. ارفع المشروع إلى GitHub واستورده في **Vercel**:
   - **Root Directory:** اتركه فارغاً (الجذر `.`).
   - **Framework Preset:** `Vite`.
   - **Output Directory:** `dist`.
   - **Environment Variables:**
     - `VITE_ADMIN_PATH`: مسار سري للوحة التحكم بعد الدومين (مثال: `/cp-9x7k`). عند تركه فارغاً تُعطَّل لوحة التحكم، وأي مسار `/admin` يرجع `404`.
     - `VITE_API_URL`: اتركه فارغاً (البروكسي في `vercel.json` يجعل `/api/*` على نفس النطاق لتفادي حجب الكوكيز).
3. بعد النشر تحقق من:
   - `https://your-store.vercel.app/api/health` ← يجب أن يرجع `{"status":"ok","storageDriver":"cloudinary",...}`.
   - `https://your-store.vercel.app/api/site` ← يجب أن يرجع إعدادات المتجر من Supabase.

> **ملاحظة:** الخطة المجانية في Supabase تُوقف المشروع تلقائياً بعد 7 أيام من عدم النشاط. كما يُحدَّد حجم رفع كل صورة أو إيصال بـ **`3.8 MB`** لضمان استقرار الدالة السحابية، وتُرفع صور المنتج المتعددة تلقائياً صورةً تلو الأخرى.

---

## التشغيل والاختبار محلياً
```bash
npm install
npm run typecheck
npm run test
npm run build
npm run dev
```
لتشغيل دالة الباك إند محلياً مع الواجهة:
```bash
npx supabase start
npx supabase functions serve api --no-verify-jwt --env-file .env
```
