import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Send,
  MessageCircle,
  Copy,
  Check,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  AlertTriangle,
  ArrowLeft,
  LogOut,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import { ApiError, apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useCartStore } from '../../store/cartStore';

function buildWhatsAppDigits(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (/^7[01378]\d{7}$/.test(digits)) return `967${digits}`;
  if (/^07[01378]\d{7}$/.test(digits)) return `967${digits.slice(1)}`;
  if (/^05\d{8}$/.test(digits)) return `966${digits.slice(1)}`;
  return digits;
}

function safeRedirect(raw: string | null, fallback: string): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return fallback;
  return raw;
}

export function ActivateAccountPage() {
  const { user, isLoading, isActiveUser, telegramEnabled, telegramBotUsername, refreshUser, logout } =
    useAuth();
  const { settings } = useSiteConfig();
  const cartCount = useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const redirectTarget = safeRedirect(
    searchParams.get('redirect'),
    cartCount > 0 ? '/checkout' : '/account/orders'
  );

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [waCode, setWaCode] = useState<string>(user?.whatsappVerificationCode ?? '');

  useEffect(() => {
    if (user?.whatsappVerificationCode) {
      setWaCode(user.whatsappVerificationCode);
    }
  }, [user?.whatsappVerificationCode]);

  // Redirect once activated
  useEffect(() => {
    if (!isLoading && user && isActiveUser) {
      toast.success('حسابك مفعّل وجاهز للتسوق وإتمام الطلبات!');
      navigate(redirectTarget, { replace: true });
    }
  }, [isLoading, user, isActiveUser, navigate, redirectTarget]);

  // Ensure WhatsApp fallback verification code exists for manual activation
  useEffect(() => {
    if (!user || isActiveUser || user.whatsappVerificationCode) return;
    let cancelled = false;

    const ensureWaCode = async () => {
      try {
        const res = await apiFetch<{ whatsappVerificationCode: string }>(
          '/api/auth/activation/whatsapp-code',
          { method: 'POST', body: JSON.stringify({ regenerate: false }) }
        );
        if (!cancelled) setWaCode(res.whatsappVerificationCode);
      } catch {
        // Ignore; user can still use Telegram instant activation
      }
    };

    void ensureWaCode();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, isActiveUser, user?.whatsappVerificationCode]);

  // Poll every 3 seconds so Telegram activation redirects the customer immediately
  useEffect(() => {
    if (!user || isActiveUser) return;
    const timer = window.setInterval(() => {
      void refreshUser().catch(() => undefined);
    }, 3_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, isActiveUser]);

  const copyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(`تم نسخ ${label}`);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      toast.error('تعذّر النسخ التلقائي، يمكنك النسخ يدوياً');
    }
  };

  const handleCheckStatusNow = async () => {
    setCheckingStatus(true);
    try {
      const fresh = await refreshUser();
      if (fresh && fresh.status === 'ACTIVE') {
        toast.success('تم تفعيل حسابك بنجاح!');
        navigate(redirectTarget, { replace: true });
      } else {
        toast.info('الحساب لا يزال بانتظار التفعيل — شارك رقمك في بوت تيليجرام أو أرسل رسالة التوثيق عبر واتساب');
      }
    } catch {
      toast.error('تعذّر التحقق من حالة الحساب الآن');
    } finally {
      setCheckingStatus(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 space-y-6">
        <div className="h-44 animate-pulse rounded-[2rem] bg-sand-light/80" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-96 animate-pulse rounded-[1.75rem] bg-sand-light/70" />
          <div className="h-96 animate-pulse rounded-[1.75rem] bg-sand-light/70" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <div className="surface-plinth rounded-[2rem] p-8 space-y-4">
          <h1 className="text-2xl font-bold text-olive-deep">يرجى تسجيل الدخول أولاً</h1>
          <p className="text-sm text-ink-soft leading-relaxed">
            أنشئ حساباً أو سجّل الدخول لتفعيل حسابك وإتمام طلباتك.
          </p>
          <Link
            to={`/auth?redirect=${encodeURIComponent(`/activate-account?redirect=${redirectTarget}`)}`}
            className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm btn-sun"
          >
            تسجيل الدخول / حساب جديد
          </Link>
        </div>
      </div>
    );
  }

  const storeWaRaw = settings.contactWhatsappDisplay || settings.contactPhone || '';
  const storeWaDigits = buildWhatsAppDigits(storeWaRaw);
  const waMessage =
    `مرحباً إدارة متجر ${settings.storeNameAr}،\n` +
    `أرغب بتوثيق وتفعيل حسابي:\n` +
    `الاسم: ${user.name}\n` +
    `رقم الهاتف المسجّل: ${user.phone}\n` +
    `كود التوثيق: ${waCode || '—'}`;
  const waLink =
    storeWaDigits && waCode
      ? `https://wa.me/${storeWaDigits}?text=${encodeURIComponent(waMessage)}`
      : null;

  const botUsername = telegramBotUsername.trim();
  const botAvailable = telegramEnabled && Boolean(botUsername);
  const botDeepLink = botAvailable
    ? `https://t.me/${encodeURIComponent(botUsername)}?start=verify`
    : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12 sm:px-6 space-y-6">
      {/* Header Banner */}
      <header className="surface-plinth rounded-[2rem] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-2 rounded-full bg-sun-soft border border-sun-hover/40 px-3.5 py-1 text-xs font-bold text-olive-deep">
            <AlertTriangle className="h-3.5 w-3.5 text-olive" />
            حسابك بانتظار التفعيل
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-olive-deep tracking-tight">
            توثيق وتفعيل الحساب
          </h1>
          <p className="text-sm text-ink-soft leading-relaxed max-w-2xl">
            لحماية حسابات العملاء ومنع الطلبات الوهمية، فعّل حسابك المسجّل بالرقم{' '}
            <strong
              dir="ltr"
              className="inline-block rounded-lg bg-sand-white/90 border border-olive/15 px-2 py-0.5 font-latin tabular-nums text-olive-deep"
            >
              {user.phone}
            </strong>{' '}
            خلال ثوانٍ عبر تيليجرام، أو عبر واتساب المتجر.
          </p>
        </div>

        <div className="shrink-0 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={checkingStatus}
            onClick={() => void handleCheckStatusNow()}
            className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs btn-outline-olive cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${checkingStatus ? 'animate-spin' : ''}`} />
            تحقق من حالة التفعيل الآن
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                await logout();
                toast.success('تم تسجيل الخروج');
                navigate('/auth', { replace: true });
              } catch (err) {
                toast.error(err instanceof ApiError ? err.message : 'تعذّر تسجيل الخروج حالياً');
              }
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-rose-900 bg-rose-50/90 border border-rose-200 hover:bg-rose-100 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            تسجيل الخروج
          </button>
        </div>
      </header>

      {/* Balanced 2-Column Activation Methods */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Method 1: Instant Telegram Activation */}
        <section className="surface-glass rounded-[1.75rem] p-6 sm:p-7 flex flex-col gap-5 border-2 border-olive/25 relative overflow-hidden">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-olive text-sand-white shadow-sm">
                <Send className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-olive-deep">التفعيل الفوري عبر تيليجرام</h2>
                <p className="text-xs font-semibold text-olive">تلقائي وفوري بمشاركة رقم هاتفك فقط</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-sun text-ink-deep px-3 py-1 text-[11px] font-bold shadow-xs shrink-0">
              <Sparkles className="h-3 w-3" />
              الأسرع
            </span>
          </div>

          {/* Clear 2-Step Flow */}
          <div className="space-y-3">
            <div className="flex items-start gap-3.5 rounded-2xl bg-sand-white/90 border border-olive/15 p-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-olive text-sand-white text-xs font-bold font-latin">
                1
              </span>
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold text-olive-deep">افتح بوت تيليجرام</h3>
                <p className="text-xs text-ink-soft leading-relaxed">
                  اضغط على الزر بالأسفل للانتقال مباشرةً إلى بوت متجر {settings.storeNameAr} الرسمي في تيليجرام.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl bg-sand-white/90 border border-olive/15 p-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-olive text-sand-white text-xs font-bold font-latin">
                2
              </span>
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold text-olive-deep">اضغط «مشاركة رقم هاتفي»</h3>
                <p className="text-xs text-ink-soft leading-relaxed">
                  بمجرد مشاركة رقمك الموثّق في تيليجرام، سيتحقق البوت من مطابقته لحسابك ويُفعّله تلقائياً وتتحدث هذه الصفحة فوراً.
                </p>
              </div>
            </div>
          </div>

          {/* Registered Phone Match Hint */}
          <div className="rounded-2xl bg-olive-tint/70 border border-olive/15 px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-olive-deep">
              <Smartphone className="h-4 w-4 text-olive shrink-0" />
              <span>تأكد أن حسابك في تيليجرام يحمل نفس الرقم:</span>
            </div>
            <span
              dir="ltr"
              className="font-latin text-xs font-bold tabular-nums text-olive-deep bg-sand-white px-2.5 py-1 rounded-lg border border-olive/15 shrink-0"
            >
              {user.phone}
            </span>
          </div>

          {/* Primary CTA + Live Polling Status */}
          <div className="mt-auto space-y-3 pt-1">
            {botAvailable && botDeepLink ? (
              <a
                href={botDeepLink}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3.5 px-5 text-sm btn-sun"
              >
                <Send className="h-4 w-4" />
                فتح بوت تيليجرام للتفعيل الفوري
                <ExternalLink className="h-3.5 w-3.5 opacity-75" />
              </a>
            ) : (
              <div className="rounded-xl bg-amber-50 border border-amber-300/70 px-4 py-3 text-xs text-amber-950 leading-relaxed">
                بوت تيليجرام غير مفعّل من إعدادات الخادم حالياً. يمكنك استخدام{' '}
                <strong>طريقة واتساب</strong> المجاورة لتفعيل حسابك مباشرةً من الإدارة.
              </div>
            )}

            <button
              type="button"
              disabled={checkingStatus}
              onClick={() => void handleCheckStatusNow()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs btn-outline-olive cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkingStatus ? 'animate-spin' : ''}`} />
              تحقق من حالة التفعيل الآن
            </button>

            <div className="flex items-center justify-center gap-2 rounded-xl bg-sand-white/80 border border-olive/10 px-3.5 py-2.5 text-xs text-ink-soft">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600" />
              </span>
              <span>فحص تلقائي مباشر كل 3 ثوانٍ — ستُحوَّل تلقائياً فور التفعيل</span>
            </div>
          </div>
        </section>

        {/* Method 2: WhatsApp Manual Verification */}
        <section className="surface-glass rounded-[1.75rem] p-6 sm:p-7 flex flex-col gap-5 border-2 border-olive/15">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-sm">
                <MessageCircle className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-olive-deep">التفعيل اليدوي عبر واتساب</h2>
                <p className="text-xs font-semibold text-emerald-800">مطابقة سريعة من إدارة المتجر</p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-100/90 border border-emerald-300 text-emerald-900 px-3 py-1 text-[11px] font-bold shrink-0">
              بديل يدوي
            </span>
          </div>

          <ol className="space-y-2 text-xs text-ink-soft leading-relaxed list-decimal list-inside">
            <li>
              تأكد من إرسال الرسالة من <strong>نفس رقم واتساب المسجّل</strong> ({' '}
              <span dir="ltr" className="font-latin font-bold tabular-nums text-olive-deep">
                {user.phone}
              </span>{' '}
              ).
            </li>
            <li>اضغط زر واتساب بالأسفل لإرسال رسالة جاهزة تحتوي على اسمك ورقمك وكود التوثيق.</li>
            <li>تطابق الإدارة الرقم المرسِل مع الكود وتفعّل حسابك (وتتحدث هذه الصفحة تلقائياً).</li>
          </ol>

          <div className="rounded-2xl bg-sand-white border border-olive/15 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-ink-soft">
              <span>كود توثيق واتساب الخاص بك</span>
              <span className="font-semibold text-emerald-800">مرتبط برقمك المسجّل</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span
                dir="ltr"
                className="font-latin text-xl font-bold tracking-wider text-olive-deep tabular-nums select-all"
              >
                {waCode || '—'}
              </span>
              {waCode && (
                <button
                  type="button"
                  onClick={() => void copyText('wa', waCode, 'كود توثيق واتساب')}
                  className="inline-flex items-center gap-1 rounded-lg bg-sand-light px-3 py-1.5 text-xs font-bold text-olive-deep border border-olive/20 hover:bg-sun-soft cursor-pointer"
                >
                  {copiedKey === 'wa' ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === 'wa' ? 'تم' : 'نسخ'}
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-sand-white/80 border border-olive/10 p-3.5 text-xs text-ink-soft space-y-1">
            <div className="font-bold text-olive-deep">نص الرسالة الجاهزة:</div>
            <pre className="whitespace-pre-wrap font-sans leading-relaxed text-[11px]">{waMessage}</pre>
          </div>

          <div className="mt-auto space-y-2.5 pt-1">
            {waLink ? (
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3.5 px-5 text-sm font-bold bg-emerald-700 text-white hover:bg-emerald-800 shadow-sm"
              >
                <MessageCircle className="h-4 w-4" />
                إرسال رسالة التوثيق عبر واتساب
              </a>
            ) : (
              <div className="rounded-xl bg-amber-50 border border-amber-300/70 px-3.5 py-2.5 text-xs text-amber-950">
                لم يُضف رقم واتساب المتجر بعد في إعدادات الموقع — يمكنك نسخ الكود ومشاركته مع إدارة المتجر.
              </div>
            )}

            <button
              type="button"
              onClick={() => void copyText('waMsg', waMessage, 'رسالة التوثيق الكاملة')}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs btn-outline-olive cursor-pointer"
            >
              {copiedKey === 'waMsg' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedKey === 'waMsg' ? 'تم نسخ الرسالة' : 'نسخ نص الرسالة الكامل'}
            </button>
          </div>
        </section>
      </div>

      {/* Footer Strip */}
      <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sand-card/85 border border-olive/15 px-5 py-3.5 text-xs text-ink-soft">
        <span className="inline-flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-olive shrink-0" />
          توثيق رقم الهاتف يتم لمرة واحدة فقط لضمان أمان حسابك وسرعة تجهيز طلباتك.
        </span>
        <Link to="/products" className="inline-flex items-center gap-1 font-bold text-olive hover:text-olive-deep">
          متابعة تصفح المنتجات
          <ArrowLeft className="h-3.5 w-3.5" />
        </Link>
      </footer>
    </div>
  );
}
