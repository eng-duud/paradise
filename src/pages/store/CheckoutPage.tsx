import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  UploadCloud,
  Copy,
  Check,
  CheckCircle2,
  Building2,
  Wallet,
  ShieldCheck,
  ArrowLeft,
  ImageIcon,
  Lock,
  AlertTriangle,
  ShoppingBag,
} from 'lucide-react';
import { toast } from 'sonner';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useAuth } from '../../context/AuthContext';
import { useCartStore } from '../../store/cartStore';
import { ApiError, apiFetch, type OrderDTO } from '../../lib/api';

import { usePageSeo } from '../../lib/seo';

export function CheckoutPage() {
  const { settings, shippingZones, paymentAccounts, fmtYer, fmtSar, toSar } = useSiteConfig();
  usePageSeo({
    title: `إتمام الطلب | ${settings.storeNameAr}`,
    description: `إتمام الطلب في ${settings.storeNameAr}`,
    canonicalPath: '/checkout',
    noIndex: true,
  });
  const { user, isLoading: authLoading, isActiveUser, isPendingApproval } = useAuth();
  const { items, getSubtotalYer, clearCart, syncWithServer } = useCartStore();
  const navigate = useNavigate();

  const [customerName, setCustomerName] = useState(user?.name ?? '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone ?? '');
  const [shippingZoneId, setShippingZoneId] = useState('');
  const [addressDetails, setAddressDetails] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [paymentAccountId, setPaymentAccountId] = useState('');
  const [senderName, setSenderName] = useState('');
  const [transferReference, setTransferReference] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<OrderDTO | null>(null);

  useEffect(() => {
    if (user) {
      if (!customerName) setCustomerName(user.name);
      if (!customerPhone) setCustomerPhone(user.phone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Sync cart prices and stock from the server on mount
  useEffect(() => {
    if (items.length === 0) return;
    void syncWithServer().then((res) => {
      if (res.removedCount > 0) {
        toast.warning(`تمت إزالة ${res.removedCount} منتج غير متوفر حالياً من السلة`);
      } else if (res.adjustedCount > 0 || res.priceChangedCount > 0) {
        toast.info('تم تحديث الأسعار أو الكميات المتاحة في سلتك وفق آخر بيانات المخزون');
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!shippingZoneId && shippingZones.length > 0) setShippingZoneId(shippingZones[0].id);
  }, [shippingZones, shippingZoneId]);

  useEffect(() => {
    return () => {
      if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    };
  }, [receiptPreview]);

  const subtotalYer = getSubtotalYer();
  const selectedZone = shippingZones.find((z) => z.id === shippingZoneId);
  const selectedPayment = paymentAccounts.find((p) => p.id === paymentAccountId);

  const threshold = settings.freeShippingThresholdYer;
  const qualifiesFree = threshold !== null && threshold > 0 && subtotalYer >= threshold;
  const shippingFeeYer = selectedZone ? (qualifiesFree ? 0 : selectedZone.feeYer) : 0;
  const totalYer = subtotalYer + shippingFeeYer;
  const totalSar = toSar(totalYer);

  const handleCopyAccount = async (id: string, number: string) => {
    try {
      await navigator.clipboard.writeText(number);
      setCopiedId(id);
      toast.success('تم نسخ رقم الحساب');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error('تعذر النسخ التلقائي، انسخه يدوياً');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > Math.floor(3.8 * 1024 * 1024)) {
      toast.error('حجم صورة الإيصال يجب ألا يتجاوز 3.8 ميجابايت');
      return;
    }
    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    setReceiptFile(file);
    setReceiptPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/auth?redirect=/checkout');
      return;
    }
    if (!isActiveUser) {
      navigate('/activate-account?redirect=/checkout');
      return;
    }
    if (items.length === 0) {
      toast.error('سلتك فارغة');
      return;
    }
    if (!paymentAccountId || !selectedPayment) {
      toast.error('يرجى اختيار وسيلة الدفع (البنك أو المحفظة) أولاً');
      return;
    }
    if (!receiptFile) {
      toast.error('يرجى إرفاق صورة إيصال التحويل البنكي أو المحفظة');
      return;
    }

    setSubmitting(true);
    try {
      const form = new FormData();
      form.set('customerName', customerName.trim());
      form.set('customerPhone', customerPhone.trim());
      form.set('shippingZoneId', shippingZoneId);
      form.set('addressDetails', addressDetails.trim());
      form.set('customerNotes', customerNotes.trim());
      form.set('paymentAccountId', paymentAccountId);
      form.set('senderName', senderName.trim());
      form.set('transferReference', transferReference.trim());
      form.set(
        'items',
        JSON.stringify(
          items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
          }))
        )
      );
      form.set('receipt', receiptFile);

      const res = await apiFetch<{ order: OrderDTO }>('/api/orders', {
        method: 'POST',
        body: form,
      });

      clearCart();
      setCreatedOrder(res.order);
      toast.success('تم إرسال طلبك بنجاح وهو الآن قيد مراجعة الدفع');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ACCOUNT_PENDING_APPROVAL') {
        toast.error(err.message);
        navigate('/activate-account?redirect=/checkout');
        return;
      }
      toast.error(err instanceof ApiError ? err.message : 'تعذر إرسال الطلب، تحقق من البيانات');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:py-16">
        <div className="surface-plinth rounded-[2rem] p-8 sm:p-10 text-center space-y-6">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-olive text-sun shadow-card">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-olive-deep">تم استلام طلبك بنجاح!</h1>
            <p className="text-sm text-ink-soft leading-relaxed max-w-md mx-auto">
              تم حجز الكميات مؤقتاً وإرفاق إيصال التحويل لمراجعته من فريق {settings.storeNameAr}. احتفظ برقم الطلب لمتابعة حالته.
            </p>
          </div>

          <div className="rounded-2xl bg-sand-white border border-olive/15 p-5 space-y-3 text-sm shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-ink-soft">رقم الطلب</span>
              <span className="font-latin font-extrabold text-lg text-olive-deep select-all">
                {createdOrder.orderNumber}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-soft">الإجمالي باليمني</span>
              <span className="font-bold text-olive-deep tabular-nums">{fmtYer(createdOrder.totalYer)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-soft">المقابل بالسعودي (مثبّت)</span>
              <span className="font-bold text-olive tabular-nums">
                {fmtSar(createdOrder.totalSarSnapshot, createdOrder.sarRoundingModeSnapshot)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-ink-soft border-t border-olive/10 pt-2.5">
              <span>سعر الصرف وقت الطلب</span>
              <span className="tabular-nums font-semibold">1 ر.س = {createdOrder.exchangeRateSnapshot} ر.ي</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              to={`/track-order?order=${encodeURIComponent(createdOrder.orderNumber)}`}
              className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm btn-sun"
            >
              تتبع حالة الطلب
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Link to="/products" className="rounded-xl px-6 py-3 text-sm btn-outline-olive">
              مواصلة التسوق
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="h-72 rounded-[2rem] skeleton-shimmer" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="surface-plinth rounded-[2rem] p-8 sm:p-10 text-center space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-olive text-sun shadow-card">
            <Lock className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-olive-deep">سجّل الدخول لإتمام طلبك</h1>
            <p className="text-sm text-ink-soft leading-relaxed">
              لضمان أمان طلباتك وموثوقيتها، يتطلب إتمام الطلب وجود حساب مسجّل ومفعّل. سلتك محفوظة كما هي ولن تفقد أي منتج.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link to="/auth?redirect=/checkout" className="rounded-xl px-6 py-3 text-sm btn-sun">
              تسجيل الدخول
            </Link>
            <Link
              to="/auth?mode=register&redirect=/checkout"
              className="rounded-xl px-6 py-3 text-sm btn-outline-olive"
            >
              إنشاء حساب جديد
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isPendingApproval) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="surface-plinth rounded-[2rem] p-8 sm:p-10 text-center space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 border border-amber-300 text-amber-900 shadow-xs">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-olive-deep">حسابك بانتظار التفعيل</h1>
            <p className="text-sm text-ink-soft leading-relaxed">
              قبل إتمام الطلب، فعّل حسابك خلال لحظات عبر <strong>بوت تيليجرام التلقائي</strong> أو{' '}
              <strong>كود واتساب المتجر</strong>. سلتك محفوظة بالكامل.
            </p>
          </div>
          <Link
            to="/activate-account?redirect=/checkout"
            className="inline-flex items-center gap-2 rounded-xl px-7 py-3 text-sm btn-sun"
          >
            الانتقال لتفعيل الحساب
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="surface-plinth rounded-[2rem] p-10 space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-olive/10 text-olive">
            <ShoppingBag className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-olive-deep">سلتك فارغة</h1>
          <p className="text-sm text-ink-soft">أضف منتجات أولاً قبل الانتقال لصفحة الدفع.</p>
          <Link to="/products" className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm btn-sun">
            تصفح المنتجات
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10 sm:px-6 space-y-6">
      {/* Header + Compact Step Strip */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1">
          <span className="section-eyebrow">الدفع الآمن</span>
          <h1 className="section-title text-2xl sm:text-3xl">إتمام الطلب</h1>
          <p className="text-sm text-ink-soft">
            سيتم ربط هذا الطلب مباشرةً بحسابك الموثّق ({user.name}).
          </p>
        </div>

        <ol className="flex flex-wrap items-center gap-2 text-xs font-bold text-olive-deep">
          <li className="inline-flex items-center gap-1.5 rounded-full bg-sand-white/85 border border-olive/15 px-3 py-1.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-olive text-[11px] text-sun">1</span>
            التوصيل
          </li>
          <li className="inline-flex items-center gap-1.5 rounded-full bg-sand-white/85 border border-olive/15 px-3 py-1.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-olive text-[11px] text-sun">2</span>
            الحساب البنكي
          </li>
          <li className="inline-flex items-center gap-1.5 rounded-full bg-sand-white/85 border border-olive/15 px-3 py-1.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-olive text-[11px] text-sun">3</span>
            الإيصال
          </li>
        </ol>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Customer & Shipping Info */}
          <section className="surface-glass rounded-[1.75rem] p-6 sm:p-7 space-y-5">
            <h2 className="text-lg font-extrabold text-olive-deep flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-olive text-xs font-bold text-sun shadow-xs">
                1
              </span>
              بيانات المستلم والتوصيل
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-olive-deep">الاسم الكامل *</label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="مثال: أحمد محمد"
                  className="input-paradise"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-olive-deep">رقم الهاتف للتواصل عند التوصيل *</label>
                <input
                  required
                  dir="ltr"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="77XXXXXXX / 05XXXXXXX"
                  className="input-paradise text-right tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-olive-deep">المدينة / منطقة الشحن *</label>
              <select
                required
                value={shippingZoneId}
                onChange={(e) => setShippingZoneId(e.target.value)}
                className="input-paradise font-semibold cursor-pointer"
              >
                {shippingZones.length === 0 && (
                  <option value="">لا توجد مناطق شحن مضافة بعد</option>
                )}
                {shippingZones.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.nameAr} — {qualifiesFree ? 'مجاني' : fmtYer(zone.feeYer)} ({zone.estimatedDaysAr})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-olive-deep">العنوان التفصيلي *</label>
              <textarea
                required
                rows={2}
                value={addressDetails}
                onChange={(e) => setAddressDetails(e.target.value)}
                placeholder="الحي، الشارع، أقرب معلم واضح..."
                className="input-paradise"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-olive-deep">ملاحظات إضافية (اختياري)</label>
              <input
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                placeholder="أي تعليمات إضافية للتوصيل..."
                className="input-paradise"
              />
            </div>
          </section>

          {/* 2. Payment Account Selection */}
          <section className="surface-glass rounded-[1.75rem] p-6 sm:p-7 space-y-5">
            <h2 className="text-lg font-extrabold text-olive-deep flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-olive text-xs font-bold text-sun shadow-xs">
                2
              </span>
              اختر حساب التحويل البنكي أو المحفظة
            </h2>

            {paymentAccounts.length === 0 ? (
              <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 text-sm text-amber-950">
                لم يتم تهيئة حسابات الدفع بعد من لوحة الإدارة.
              </div>
            ) : (
              <div className="space-y-4">
                <div
                  role="radiogroup"
                  aria-label="اختر وسيلة الدفع"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  {paymentAccounts.map((acc) => {
                    const active = acc.id === paymentAccountId;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setPaymentAccountId(acc.id)}
                        className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-3.5 sm:p-4 text-right cursor-pointer transition-all ${
                          active
                            ? 'border-olive bg-sand-white shadow-sm ring-2 ring-sun/55'
                            : 'border-olive/15 bg-sand-white/70 hover:border-olive/45 hover:bg-sand-white'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                              active ? 'bg-olive text-sun' : 'bg-olive/10 text-olive'
                            }`}
                          >
                            {acc.type === 'BANK' ? <Building2 className="h-5 w-5" /> : <Wallet className="h-5 w-5" />}
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-olive-deep truncate">{acc.nameAr}</div>
                            <div className="text-[11px] text-ink-soft">
                              {acc.type === 'BANK' ? 'حساب بنكي' : 'محفظة إلكترونية'} •{' '}
                              {acc.currency === 'YER' ? 'ريال يمني' : 'ريال سعودي'}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                            active ? 'border-olive bg-olive text-sun' : 'border-olive/30 bg-transparent'
                          }`}
                        >
                          {active && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {!selectedPayment ? (
                  <div className="rounded-2xl border border-dashed border-olive/25 bg-sand-white/55 px-4 py-5 text-center text-xs sm:text-sm font-medium text-ink-soft">
                    اختر وسيلة الدفع المناسبة أعلاه لعرض رقم الحساب وتعليمات التحويل.
                  </div>
                ) : (
                  <div className="rounded-2xl border-2 border-olive bg-sand-white p-4 sm:p-5 space-y-3.5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-olive text-sun">
                          {selectedPayment.type === 'BANK' ? (
                            <Building2 className="h-5 w-5" />
                          ) : (
                            <Wallet className="h-5 w-5" />
                          )}
                        </span>
                        <div>
                          <div className="font-bold text-sm text-olive-deep">{selectedPayment.nameAr}</div>
                          <div className="text-xs text-ink-soft">باسم: {selectedPayment.accountHolder}</div>
                        </div>
                      </div>
                      <span className="rounded-full bg-olive/10 px-3 py-1 text-[11px] font-bold text-olive-deep tabular-nums">
                        {selectedPayment.currency === 'YER'
                          ? `تحويل باليمني (${fmtYer(totalYer)})`
                          : `تحويل بالسعودي (${fmtSar(totalSar)})`}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl bg-sand-light/90 px-4 py-3 border border-olive/12">
                      <div>
                        <span className="text-[11px] text-ink-soft block">رقم الحساب / المحفظة</span>
                        <span
                          dir="ltr"
                          className="font-latin font-bold text-base text-olive-deep tabular-nums tracking-wide"
                        >
                          {selectedPayment.accountNumber}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyAccount(selectedPayment.id, selectedPayment.accountNumber)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-sand-white px-3.5 py-2 text-xs font-bold text-olive-deep border border-olive/20 hover:bg-sun hover:border-sun cursor-pointer"
                      >
                        {copiedId === selectedPayment.id ? (
                          <Check className="h-3.5 w-3.5 text-olive" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedId === selectedPayment.id ? 'تم النسخ' : 'نسخ'}
                      </button>
                    </div>

                    {selectedPayment.instructionsAr && (
                      <p className="rounded-xl bg-olive/5 border border-olive/10 px-3.5 py-2.5 text-xs text-ink-soft leading-relaxed">
                        {selectedPayment.instructionsAr}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 3. Receipt Upload */}
          <section className="surface-glass rounded-[1.75rem] p-6 sm:p-7 space-y-5">
            <h2 className="text-lg font-extrabold text-olive-deep flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-olive text-xs font-bold text-sun shadow-xs">
                3
              </span>
              رفع صورة إيصال التحويل
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-olive-deep">اسم المحوِّل / المرسل (اختياري)</label>
                <input
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="كما يظهر في الإيصال"
                  className="input-paradise"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-olive-deep">رقم العملية / المرجع (اختياري)</label>
                <input
                  dir="ltr"
                  value={transferReference}
                  onChange={(e) => setTransferReference(e.target.value)}
                  placeholder="Reference #"
                  className="input-paradise text-right tabular-nums"
                />
              </div>
            </div>

            <label className="block cursor-pointer">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
              <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-olive/30 bg-sand-white/80 p-7 text-center hover:border-olive hover:bg-sand-white transition-colors">
                {receiptPreview ? (
                  <div className="space-y-3 w-full">
                    <img
                      src={receiptPreview}
                      alt="معاينة الإيصال"
                      className="mx-auto max-h-56 rounded-xl object-contain shadow-sm border border-olive/15"
                    />
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-olive">
                      <ImageIcon className="h-4 w-4" />
                      {receiptFile?.name} — اضغط لتغيير الصورة
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-olive/10 text-olive">
                      <UploadCloud className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-bold text-olive-deep">اضغط لاختيار صورة إيصال التحويل *</p>
                    <p className="mt-1 text-xs text-ink-soft">JPG, PNG, WebP — بحد أقصى 5 ميجابايت (تُحفظ بأمان وخصوصية تامة)</p>
                  </>
                )}
              </div>
            </label>
          </section>
        </div>

        {/* Sticky Order Summary */}
        <aside className="lg:col-span-5">
          <div className="surface-plinth rounded-[1.75rem] p-6 sm:p-7 space-y-5 sticky top-24">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-olive-deep">ملخص الطلب</h2>
              <span className="rounded-full bg-olive/10 px-2.5 py-0.5 text-xs font-bold text-olive-deep tabular-nums">
                {items.reduce((s, i) => s + i.quantity, 0)} قطعة
              </span>
            </div>

            <ul className="divide-y divide-olive/10 max-h-72 overflow-y-auto pl-1">
              {items.map((item) => (
                <li key={item.key} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-bold text-olive-deep truncate">{item.nameAr}</p>
                    <p className="text-xs text-ink-soft tabular-nums">
                      {item.variantLabelAr ? `${item.variantLabelAr} • ` : ''}الكمية: {item.quantity}
                    </p>
                  </div>
                  <div className="text-left shrink-0 tabular-nums">
                    <div className="font-bold text-olive-deep">{fmtYer(item.unitPriceYer * item.quantity)}</div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="space-y-2.5 border-y border-olive/12 py-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-ink-soft">المجموع الفرعي</span>
                <span className="font-bold tabular-nums">{fmtYer(subtotalYer)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-soft">الشحن ({selectedZone?.nameAr || '—'})</span>
                <span className="font-bold text-olive tabular-nums">
                  {qualifiesFree ? 'مجاني' : fmtYer(shippingFeeYer)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 text-base font-extrabold text-olive-deep">
                <span>الإجمالي بالريال اليمني</span>
                <span className="text-xl tabular-nums">{fmtYer(totalYer)}</span>
              </div>
              {(settings.showSarEquivalent || selectedPayment?.currency === 'SAR') && (
                <div className="pt-1 space-y-2">
                  <div className="flex items-center justify-between rounded-xl bg-olive text-sand-white px-4 py-3 shadow-xs">
                    <span className="text-xs font-semibold">المقابل بالريال السعودي</span>
                    <span className="text-lg font-extrabold text-sun tabular-nums">{fmtSar(totalSar)}</span>
                  </div>
                  <p className="text-[11px] text-ink-soft text-center tabular-nums">
                    محتسب بسعر صرف 1 {settings.secondaryCurrencyLabel} = {settings.exchangeRateYerPerSar}{' '}
                    {settings.primaryCurrencyLabel} (يُثبّت لحظة إرسال الطلب)
                  </p>
                </div>
              )}
            </div>

            {selectedPayment && (
              <div className="rounded-xl bg-sand-white/85 border border-olive/12 px-3.5 py-2.5 text-xs text-ink-soft flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-olive shrink-0" />
                <span>
                  الدفع عبر <strong>{selectedPayment.nameAr}</strong> بعملة{' '}
                  <strong>{selectedPayment.currency === 'YER' ? 'الريال اليمني' : 'الريال السعودي'}</strong>
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || shippingZones.length === 0 || paymentAccounts.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl py-4 text-base btn-sun disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
            >
              {submitting ? 'جاري إرسال الطلب وحجز المخزون...' : 'تأكيد وإرسال الطلب مع الإيصال'}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}
