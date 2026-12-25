import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck, Send, ArrowRight, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import type { AuthUserDTO } from '@paradise/shared';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../lib/api';
import { BrandLogo } from '../../components/common/BrandLogo';
import { usePageSeo } from '../../lib/seo';
import { useSiteConfig } from '../../context/SiteConfigContext';

function safeRedirect(raw: string | null): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return null;
  return raw;
}

function normalizeArabicDigits(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[^\d]/g, '')
    .slice(0, 6);
}

function formatMMSS(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function AuthPage() {
  const { settings } = useSiteConfig();
  usePageSeo({
    title: `تسجيل الدخول | ${settings.storeNameAr}`,
    description: `تسجيل الدخول أو إنشاء حساب جديد في ${settings.storeNameAr}`,
    canonicalPath: '/auth',
    noIndex: true,
  });
  const { user, isLoading, login, verifyLogin2fa, resendLogin2fa, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = safeRedirect(searchParams.get('redirect'));
  const switchAccount = searchParams.get('switch') === '1';

  const [mode, setMode] = useState<'login' | 'register'>(
    searchParams.get('mode') === 'register' ? 'register' : 'login'
  );
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Telegram 2FA OTP step state
  const [otpChallengeId, setOtpChallengeId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpExpiresIn, setOtpExpiresIn] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  // Countdown timers during 2FA step
  useEffect(() => {
    if (!otpChallengeId) return;
    const timer = window.setInterval(() => {
      setOtpExpiresIn((s) => (s > 0 ? s - 1 : 0));
      setResendCooldown((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpChallengeId]);

  // Redirect already authenticated users away from /auth unless explicitly switching accounts
  useEffect(() => {
    if (isLoading || !user || switchAccount) return;
    if (user.role === 'ADMIN') {
      navigate(redirectTarget ?? '/account/orders', { replace: true });
    } else if (user.status === 'PENDING_APPROVAL') {
      const target = redirectTarget
        ? `/activate-account?redirect=${encodeURIComponent(redirectTarget)}`
        : '/activate-account';
      navigate(target, { replace: true });
    } else {
      navigate(redirectTarget ?? '/account/orders', { replace: true });
    }
  }, [isLoading, user, switchAccount, navigate, redirectTarget]);

  const finishAuthenticatedNavigation = (loggedUser: AuthUserDTO, warning?: string) => {
    if (warning) {
      toast.warning(warning, { duration: 7000 });
    }
    if (loggedUser.status === 'PENDING_APPROVAL' && loggedUser.role !== 'ADMIN') {
      toast.info('يرجى تفعيل حسابك عبر تيليجرام أو واتساب');
      const target = redirectTarget
        ? `/activate-account?redirect=${encodeURIComponent(redirectTarget)}`
        : '/activate-account';
      navigate(target, { replace: true });
      return;
    }
    toast.success(`مرحباً ${loggedUser.name}`);
    navigate(redirectTarget ?? '/account/orders', { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await login(phone, password);
        if (res.status === 'requires_2fa') {
          setOtpChallengeId(res.challengeId);
          setOtpCode('');
          setOtpExpiresIn(res.expiresInSeconds);
          setResendCooldown(res.resendAfterSeconds);
          toast.success('تم إرسال كود التحقق إلى حسابك في تيليجرام');
          return;
        }
        finishAuthenticatedNavigation(res.user, res.twoFactorWarning);
      } else {
        await register(name, phone, password);
        toast.success('تم إنشاء الحساب');
        const target = redirectTarget
          ? `/activate-account?redirect=${encodeURIComponent(redirectTarget)}`
          : '/activate-account';
        navigate(target, { replace: true });
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'تعذر إتمام العملية');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallengeId) return;
    if (otpCode.length !== 6) {
      toast.error('يرجى إدخال رمز التحقق المكوّن من 6 أرقام');
      return;
    }
    setSubmitting(true);
    try {
      const loggedUser = await verifyLogin2fa(otpChallengeId, otpCode);
      setOtpChallengeId(null);
      setOtpCode('');
      finishAuthenticatedNavigation(loggedUser);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'كود التحقق غير صحيح');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpChallengeId || resendCooldown > 0 || resending) return;
    setResending(true);
    try {
      const res = await resendLogin2fa(otpChallengeId);
      setOtpExpiresIn(res.expiresInSeconds);
      setResendCooldown(res.resendAfterSeconds);
      setOtpCode('');
      toast.success('تم إرسال كود تحقق جديد إلى تيليجرام');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'تعذّر إعادة إرسال الكود');
    } finally {
      setResending(false);
    }
  };

  if (otpChallengeId) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
        <div className="surface-plinth rounded-[2rem] p-7 sm:p-9 space-y-6">
          <div className="flex flex-col items-center text-center space-y-2.5">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-olive text-sun shadow-sm">
              <Send className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-extrabold text-olive-deep">التحقق بخطوتين عبر تيليجرام</h1>
            <p className="text-xs text-ink-soft leading-relaxed">
              أرسلنا رمز تحقق مكوّن من 6 أرقام إلى تيليجرام. أدخله بالأسفل لإتمام الدخول.
            </p>
          </div>

          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-olive-deep text-center">
                كود التحقق (6 أرقام)
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
                dir="ltr"
                value={otpCode}
                onChange={(e) => setOtpCode(normalizeArabicDigits(e.target.value))}
                placeholder="••••••"
                className="input-paradise text-center font-latin text-2xl font-extrabold tracking-[0.45em] tabular-nums py-3.5"
              />
            </div>

            <div className="flex items-center justify-between text-[11px] font-semibold text-ink-soft tabular-nums px-1">
              <span>
                {otpExpiresIn > 0
                  ? `صلاحية الكود: ${formatMMSS(otpExpiresIn)}`
                  : 'انتهت صلاحية الكود — أعد الإرسال'}
              </span>
              <button
                type="button"
                disabled={resendCooldown > 0 || resending}
                onClick={() => void handleResendOtp()}
                className="inline-flex items-center gap-1 text-olive hover:text-olive-deep disabled:text-ink-soft/60 cursor-pointer disabled:cursor-not-allowed"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
                {resendCooldown > 0 ? `إعادة الإرسال (${resendCooldown}ث)` : 'إعادة إرسال الكود'}
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting || otpCode.length !== 6}
              className="w-full rounded-2xl py-3.5 text-base btn-sun disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'جاري التحقق...' : 'تأكيد الدخول'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              setOtpChallengeId(null);
              setOtpCode('');
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-olive hover:text-olive-deep cursor-pointer"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            العودة لبيانات الدخول
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <div className="surface-plinth rounded-[2rem] p-7 sm:p-9 space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <BrandLogo />
          <p className="text-xs font-medium text-ink-soft pt-1">
            {mode === 'login'
              ? 'سجّل دخولك لمتابعة طلباتك وإتمام مشترياتك بسهولة'
              : 'أنشئ حسابك الجديد خلال ثوانٍ للبدء بالتسوق'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-sand-light p-1 border border-olive/14">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`rounded-xl py-2.5 text-sm font-bold cursor-pointer ${
              mode === 'login' ? 'bg-olive text-sand-white shadow-xs' : 'text-olive-deep hover:bg-sand-white/60'
            }`}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`rounded-xl py-2.5 text-sm font-bold cursor-pointer ${
              mode === 'register' ? 'bg-olive text-sand-white shadow-xs' : 'text-olive-deep hover:bg-sand-white/60'
            }`}
          >
            حساب جديد
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-olive-deep">الاسم الكامل</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: سالم علي"
                className="input-paradise"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-olive-deep">رقم الهاتف (يمني / سعودي / دولي)</label>
            <input
              required
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="77XXXXXXX / 05XXXXXXX"
              className="input-paradise text-right tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-olive-deep">كلمة المرور</label>
            <input
              required
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-paradise"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl py-3.5 text-base btn-sun disabled:opacity-60 cursor-pointer mt-1"
          >
            {submitting ? 'جاري التحقق...' : mode === 'login' ? 'دخول' : 'إنشاء الحساب والمتابعة للتفعيل'}
          </button>
        </form>

        <div className="pt-2 border-t border-olive/10 flex items-center justify-center gap-2 text-[11px] font-medium text-ink-soft">
          <ShieldCheck className="h-4 w-4 text-olive shrink-0" />
          <span>بياناتك محمية بالتحقق بخطوتين عبر تيليجرام</span>
        </div>
      </div>
    </div>
  );
}
