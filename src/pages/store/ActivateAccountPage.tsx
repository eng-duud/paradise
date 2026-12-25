import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Send,
  MessageCircle,
  Copy,
  Check,
  RefreshCw,
  ShieldCheck,
  ChevronDown,
  LogOut,
  ArrowLeft,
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

import { usePageSeo } from '../../lib/seo';

export function ActivateAccountPage() {
  const { user, isLoading, isActiveUser, telegramEnabled, telegramBotUsername, refreshUser, logout } =
    useAuth();
  const { settings } = useSiteConfig();
  usePageSeo({
    title: `تفعيل الحساب | ${settings.storeNameAr}`,
    description: `تفعيل حسابك في ${settings.storeNameAr}`,
    canonicalPath: '/activate-account',
    noIndex: true,
  });
  const cartCount = useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const redirectTarget = safeRedirect(
    searchParams.get('redirect'),
    cartCount > 0 ? '/checkout' : '/account/orders'
  );

  const [copied, setCopied] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [showWhatsapp, setShowWhatsapp] = useState(false);
  const [waCode, setWaCode] = useState<string>(user?.whatsappVerificationCode ?? '');

  useEffect(() => {
    if (user?.whatsappVerificationCode) {
      setWaCode(user.whatsappVerificationCode);
    }
  }, [user?.whatsappVerificationCode]);

  // Auto-redirect once activated
  useEffect(() => {
    if (!isLoading && user && isActiveUser) {
      toast.success('تم تفعيل حسابك بنجاح!');
      navigate(redirectTarget, { replace: true });
    }
  }, [isLoading, user, isActiveUser, navigate, redirectTarget]);

  // Ensure WhatsApp fallback code exists when opened
  useEffect(() => {
    if (!user || isActiveUser || user.whatsappVerificationCode) return;
    let cancelled = false;
    void apiFetch<{ whatsappVerificationCode: string }>('/api/auth/activation/whatsapp-code', {
      method: 'POST',
      body: JSON.stringify({ regenerate: false }),
    })
      .then((res) => {
        if (!cancelled) setWaCode(res.whatsappVerificationCode);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, isActiveUser, user?.whatsappVerificationCode]);

  // Poll every 3 seconds so Telegram activation updates automatically
  useEffect(() => {
    if (!user || isActiveUser) return;
    const timer = window.setInterval(() => {
      void refreshUser().catch(() => undefined);
    }, 3_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, isActiveUser]);

  const handleCopyCode = async () => {
    if (!waCode) return;
    try {
      await navigator.clipboard.writeText(waCode);
      setCopied(true);
      toast.success('تم نسخ كود التوثيق');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('تعذّر النسخ التلقائي');
    }
  };

  const handleCheckNow = async () => {
    setCheckingStatus(true);
    try {
      const fresh = await refreshUser();
      if (fresh && fresh.status === 'ACTIVE') {
        toast.success('تم تفعيل حسابك بنجاح!');
        navigate(redirectTarget, { replace: true });
      } else {
        toast.info('الحساب لا يزال بانتظار التفعيل');
      }
    } catch {
      toast.error('تعذّر التحقق الآن');
    } finally {
      setCheckingStatus(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="h-80 rounded-[2rem] skeleton-shimmer" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="surface-plinth rounded-[2rem] p-8 space-y-4">
          <h1 className="text-xl font-bold text-olive-deep">يرجى تسجيل الدخول أولاً</h1>
          <Link
            to={`/auth?redirect=${encodeURIComponent(`/activate-account?redirect=${redirectTarget}`)}`}
            className="inline-flex items-center justify-center rounded-xl px-6 py-3 text-sm btn-sun"
          >
            تسجيل الدخول
          </Link>
        </div>
      </div>
    );
  }

  const storeWaDigits = buildWhatsAppDigits(
    settings.contactWhatsappDisplay || settings.contactPhone || ''
  );
  const waMessage = `تفعيل حساب ${settings.storeNameAr} | ${user.name} | ${user.phone} | الكود: ${waCode || '—'}`;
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
    <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
      <div className="surface-plinth rounded-[2rem] p-7 sm:p-8 space-y-6 text-center">
        {/* Compact Header */}
        <div className="space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-olive text-sun shadow-sm">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <span className="inline-flex items-center rounded-full bg-sun-soft border border-sun-hover/40 px-3 py-0.5 text-[11px] font-bold text-olive-deep">
              بانتظار التفعيل
            </span>
            <h1 className="text-2xl font-extrabold text-olive-deep">تفعيل الحساب</h1>
            <p className="text-xs text-ink-soft leading-relaxed">
              فعّل رقمك{' '}
              <strong
                dir="ltr"
                className="inline-block font-latin tabular-nums text-olive-deep bg-sand-white border border-olive/15 px-2 py-0.5 rounded-lg"
              >
                {user.phone}
              </strong>{' '}
              في ثوانٍ لتبدأ الطلب.
            </p>
          </div>
        </div>

        {/* Primary CTA: Instant Telegram Activation */}
        <div className="space-y-3">
          {botAvailable && botDeepLink ? (
            <>
              <a
                href={botDeepLink}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 px-5 text-sm btn-sun"
              >
                <Send className="h-4 w-4" />
                التفعيل الفوري عبر تيليجرام
              </a>
              <p className="text-[11px] text-ink-soft leading-relaxed">
                افتح البوت واضغط <strong>«مشاركة رقم هاتفي»</strong>، وسيُفعَّل حسابك تلقائياً.
              </p>
            </>
          ) : (
            <div className="rounded-xl bg-amber-50 border border-amber-300/70 px-4 py-3 text-xs text-amber-950">
              بوت تيليجرام غير مفعّل حالياً — استخدم التفعيل عبر واتساب بالأسفل.
            </div>
          )}

          {/* Live Polling Bar + Small Icon Refresh */}
          <div className="flex items-center justify-between gap-2 rounded-xl bg-sand-white/85 border border-olive/12 px-3.5 py-2 text-[11px] text-ink-soft">
            <span className="inline-flex items-center gap-2">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
              </span>
              جارٍ التحقق تلقائياً...
            </span>
            <button
              type="button"
              disabled={checkingStatus}
              onClick={() => void handleCheckNow()}
              aria-label="التحقق من حالة التفعيل الآن"
              title="تحديث الحالة"
              className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-olive/10 text-olive-deep cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkingStatus ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Collapsible WhatsApp Fallback */}
        <div className="border-t border-olive/10 pt-4 text-right">
          <button
            type="button"
            onClick={() => setShowWhatsapp((v) => !v)}
            aria-expanded={showWhatsapp}
            className="w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-bold text-olive-deep hover:bg-sand-white/70 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-emerald-700" />
              لا تستخدم تيليجرام؟ فعّل عبر واتساب
            </span>
            <ChevronDown
              className={`h-4 w-4 text-olive transition-transform ${showWhatsapp ? 'rotate-180' : ''}`}
            />
          </button>

          {showWhatsapp && (
            <div className="mt-3 space-y-3 rounded-2xl bg-sand-white/90 border border-olive/12 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="block text-[11px] text-ink-soft">كود التوثيق</span>
                  <span
                    dir="ltr"
                    className="font-latin text-lg font-extrabold tracking-wider text-olive-deep tabular-nums select-all"
                  >
                    {waCode || '—'}
                  </span>
                </div>
                {waCode && (
                  <button
                    type="button"
                    onClick={() => void handleCopyCode()}
                    className="inline-flex items-center gap-1 rounded-lg bg-sand-light px-3 py-1.5 text-xs font-bold text-olive-deep border border-olive/15 hover:bg-sun-soft cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'تم' : 'نسخ'}
                  </button>
                )}
              </div>

              {waLink ? (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-800 shadow-xs"
                >
                  <MessageCircle className="h-4 w-4" />
                  إرسال عبر واتساب
                </a>
              ) : (
                <p className="text-[11px] text-amber-900">
                  انسخ الكود وأرسله لإدارة المتجر من نفس رقمك المسجّل.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Minimal Footer Actions */}
        <div className="flex items-center justify-between gap-3 border-t border-olive/10 pt-4 text-xs">
          <Link
            to="/products"
            className="inline-flex items-center gap-1 font-semibold text-olive hover:text-olive-deep"
          >
            متابعة التصفح
            <ArrowLeft className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={async () => {
              try {
                await logout();
                toast.success('تم تسجيل الخروج');
                navigate('/auth', { replace: true });
              } catch (err) {
                toast.error(err instanceof ApiError ? err.message : 'تعذّر تسجيل الخروج');
              }
            }}
            className="inline-flex items-center gap-1 font-semibold text-rose-800 hover:text-rose-950 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            خروج
          </button>
        </div>
      </div>
    </div>
  );
}
