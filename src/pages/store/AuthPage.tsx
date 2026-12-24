import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../lib/api';
import { BrandLogo } from '../../components/common/BrandLogo';

function safeRedirect(raw: string | null): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return null;
  return raw;
}

export function AuthPage() {
  const { user, isLoading, login, register } = useAuth();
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const loggedUser = await login(phone, password);
        if (loggedUser.status === 'PENDING_APPROVAL' && loggedUser.role !== 'ADMIN') {
          toast.info('يرجى تفعيل حسابك عبر تيليجرام أو واتساب');
          const target = redirectTarget
            ? `/activate-account?redirect=${encodeURIComponent(redirectTarget)}`
            : '/activate-account';
          navigate(target, { replace: true });
          return;
        }
        toast.success(`مرحباً ${loggedUser.name}`);
        navigate(redirectTarget ?? '/account/orders', {
          replace: true,
        });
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
          <span>بياناتك محمية ومشفّرة بالكامل</span>
        </div>
      </div>
    </div>
  );
}
