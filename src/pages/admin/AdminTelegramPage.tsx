import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Send,
  CheckCircle2,
  Megaphone,
  MessageSquare,
  Settings2,
  Sparkles,
  ExternalLink,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Image as ImageIcon,
  Link2,
  Package,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ApiError,
  apiFetch,
  type TelegramOverviewDTO,
  type TelegramSendResultDTO,
  type TelegramSettingsDTO,
} from '../../lib/api';
import { useSiteConfig } from '../../context/SiteConfigContext';

type AudienceType =
  | 'BOT_ALL'
  | 'BOT_VISITORS'
  | 'LINKED_ALL'
  | 'LINKED_ACTIVE'
  | 'LINKED_BUYERS';
type ActiveTab = 'broadcast' | 'direct' | 'settings';

function buildQuickTemplates(storeName: string) {
  return [
    {
      label: 'عرض خاص',
      title: `عرض خاص من ${storeName} ✨`,
      message: `استمتع بخصومات مختارة لفترة محدودة على تشكيلة العطور والأناقة والمنزل في متجر ${storeName}.\n\nالكميات محدودة — تصفح العروض الآن قبل نفادها.`,
      buttonText: 'تصفح العروض',
      buttonUrl: '/products',
    },
    {
      label: 'وصول جديد',
      title: 'وصلتنا تشكيلة جديدة 🌿',
      message: `أضفنا للتو قطعاً جديدة بعناية بهوية ${storeName} الهادئة وجودة منتقاة تناسب ذوقك.\n\nكن أول من يكتشفها ويطلبها مباشرة من المتجر.`,
      buttonText: 'اكتشف الجديد',
      buttonUrl: '/products',
    },
    {
      label: 'شحن مجاني',
      title: 'تذكير: الشحن المجاني متاح 🚚',
      message:
        'اطلب الآن واستفد من التوصيل المنظم إلى باب منزلك مع متابعة لحظية لحالة طلبك هنا في تيليجرام.',
      buttonText: 'تسوق الآن',
      buttonUrl: '/products',
    },
  ];
}

const AUDIENCE_LABELS: Record<string, string> = {
  BOT_ALL: 'كل من دخل البوت (عملاء + زوار)',
  BOT_VISITORS: 'زوار البوت غير المسجّلين',
  LINKED_ALL: 'جميع العملاء المربوطين',
  LINKED_ACTIVE: 'العملاء المفعّلون فقط',
  LINKED_BUYERS: 'أصحاب الطلبات السابقة',
};

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('ar-YE', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function AdminTelegramPage() {
  const { settings: siteSettings } = useSiteConfig();
  const storeName = siteSettings.storeNameAr || 'المتجر';
  const quickTemplates = useMemo(() => buildQuickTemplates(storeName), [storeName]);
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const preselectedUserId = searchParams.get('userId') ?? '';

  const [tab, setTab] = useState<ActiveTab>(preselectedUserId ? 'direct' : 'broadcast');

  // Broadcast form
  const [audience, setAudience] = useState<AudienceType>('BOT_ALL');
  const [bcTitle, setBcTitle] = useState('');
  const [bcMessage, setBcMessage] = useState('');
  const [bcImageUrl, setBcImageUrl] = useState('');
  const [bcButtonText, setBcButtonText] = useState('');
  const [bcButtonUrl, setBcButtonUrl] = useState('/products');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  // Direct message form
  const [directUserId, setDirectUserId] = useState(preselectedUserId);
  const [directTitle, setDirectTitle] = useState('');
  const [directMessage, setDirectMessage] = useState('');
  const [directButtonText, setDirectButtonText] = useState('');
  const [directButtonUrl, setDirectButtonUrl] = useState('');
  const [sendingDirect, setSendingDirect] = useState(false);

  // Settings form
  const [settingsForm, setSettingsForm] = useState<TelegramSettingsDTO>({
    telegramAdminChatId: '',
    telegramNotifyCustomerOrders: true,
    telegramNotifyAdminNewOrders: true,
    telegramNotifyAdminLowStock: true,
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [testingAdmin, setTestingAdmin] = useState(false);

  const { data, isLoading, isFetching, refetch } = useQuery<TelegramOverviewDTO>({
    queryKey: ['admin-telegram-overview'],
    queryFn: () => apiFetch('/api/admin/telegram/overview'),
  });

  useEffect(() => {
    if (data?.settings) {
      setSettingsForm(data.settings);
    }
  }, [data?.settings]);

  useEffect(() => {
    if (preselectedUserId) {
      setDirectUserId(preselectedUserId);
      setTab('direct');
    }
  }, [preselectedUserId]);

  const audienceCount = useMemo(() => {
    if (!data) return 0;
    if (audience === 'BOT_ALL') return data.stats.botAllCount;
    if (audience === 'BOT_VISITORS') return data.stats.botVisitorsCount;
    if (audience === 'LINKED_ACTIVE') return data.stats.linkedActiveCount;
    if (audience === 'LINKED_BUYERS') return data.stats.linkedBuyersCount;
    return data.stats.linkedAllCount;
  }, [data, audience]);

  const recipientUnitLabel =
    audience === 'BOT_ALL' || audience === 'BOT_VISITORS' ? 'مشترك' : 'عميل';

  const selectedCustomer = useMemo(
    () => data?.linkedCustomers.find((c) => c.id === directUserId) ?? null,
    [data?.linkedCustomers, directUserId]
  );

  const handleProductPick = (productId: string) => {
    if (!productId || !data?.quickProducts) return;
    const product = data.quickProducts.find((p) => p.id === productId);
    if (!product) return;
    setBcTitle(`✨ ${product.nameAr}`);
    setBcMessage(
      `اكتشف «${product.nameAr}» الآن في متجر ${storeName} بسعر ${Math.round(product.priceYer).toLocaleString('en-US')} ر.ي فقط.\n\nاطلبه الآن مباشرة من المتجر واستمتع بتجربة توصيل سريعة وموثّقة.`
    );
    setBcImageUrl(product.primaryImageUrl ?? '');
    setBcButtonText('عرض المنتج');
    setBcButtonUrl(`/products/${product.slug}`);
    toast.success('تم تعبئة بيانات المنتج في الرسالة');
  };

  const handleBroadcastSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bcMessage.trim()) {
      toast.error('يرجى كتابة نص الرسالة');
      return;
    }
    if (audienceCount === 0) {
      toast.error('لا يوجد مستلمون ضمن هذه الشريحة حالياً');
      return;
    }
    const ok = window.confirm(
      `هل أنت متأكد من إرسال هذه الرسالة إلى ${audienceCount} ${recipientUnitLabel} عبر بوت تيليجرام؟`
    );
    if (!ok) return;

    setSendingBroadcast(true);
    try {
      const res = await apiFetch<TelegramSendResultDTO>('/api/admin/telegram/broadcast', {
        method: 'POST',
        body: JSON.stringify({
          audience,
          title: bcTitle.trim(),
          message: bcMessage.trim(),
          imageUrl: bcImageUrl.trim() || null,
          buttonText: bcButtonText.trim(),
          buttonUrl: bcButtonText.trim() ? bcButtonUrl.trim() || '/products' : null,
        }),
      });
      toast.success(
        `تم إرسال البث الجماعي: نجح ${res.sentCount} من أصل ${res.totalRecipients}` +
          (res.failedCount > 0 ? ` (تعذّر ${res.failedCount})` : '')
      );
      setBcTitle('');
      setBcMessage('');
      setBcImageUrl('');
      setBcButtonText('');
      await queryClient.invalidateQueries({ queryKey: ['admin-telegram-overview'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'تعذّر إرسال البث الجماعي');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleDirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directUserId) {
      toast.error('يرجى اختيار العميل أولاً');
      return;
    }
    if (!directMessage.trim()) {
      toast.error('يرجى كتابة نص الرسالة');
      return;
    }
    setSendingDirect(true);
    try {
      await apiFetch<TelegramSendResultDTO>('/api/admin/telegram/direct', {
        method: 'POST',
        body: JSON.stringify({
          userId: directUserId,
          title: directTitle.trim(),
          message: directMessage.trim(),
          buttonText: directButtonText.trim(),
          buttonUrl: directButtonText.trim() ? directButtonUrl.trim() || '/account/orders' : null,
        }),
      });
      toast.success(`تم إرسال الرسالة إلى ${selectedCustomer?.name || 'العميل'} بنجاح`);
      setDirectTitle('');
      setDirectMessage('');
      setDirectButtonText('');
      if (preselectedUserId) {
        const next = new URLSearchParams(searchParams);
        next.delete('userId');
        setSearchParams(next);
      }
      await queryClient.invalidateQueries({ queryKey: ['admin-telegram-overview'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'تعذّر إرسال الرسالة');
    } finally {
      setSendingDirect(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await apiFetch('/api/admin/telegram/settings', {
        method: 'PUT',
        body: JSON.stringify(settingsForm),
      });
      toast.success('تم حفظ إعدادات إشعارات تيليجرام');
      await queryClient.invalidateQueries({ queryKey: ['admin-telegram-overview'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'تعذّر حفظ الإعدادات');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestAdmin = async () => {
    setTestingAdmin(true);
    try {
      const res = await apiFetch<TelegramSendResultDTO>('/api/admin/telegram/test-admin', {
        method: 'POST',
      });
      toast.success(`وصلت رسالة الاختبار بنجاح (${res.sentCount}/${res.totalRecipients})`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'تعذّر إرسال رسالة الاختبار');
    } finally {
      setTestingAdmin(false);
    }
  };

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-16 animate-pulse rounded-2xl bg-sand-card" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl sm:rounded-2xl bg-sand-card" />
          ))}
        </div>
        <div className="h-96 animate-pulse rounded-3xl bg-sand-card" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-olive-deep tracking-tight">
              رسائل وبث تيليجرام
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                data.botConfigured
                  ? 'bg-emerald-100 text-emerald-900'
                  : 'bg-amber-200 text-amber-950'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  data.botConfigured ? 'bg-emerald-600' : 'bg-amber-600'
                }`}
              />
              {data.botConfigured ? 'البوت متصل' : 'البوت غير مهيأ'}
            </span>
          </div>
          <p className="text-sm text-ink-soft mt-1">
            أرسل عروضاً وإشعارات جماعية لكل من دخل البوت (عملاء وزوار)، أو راسل عملاءك مباشرةً.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {data.botUsername && (
            <a
              href={`https://t.me/${data.botUsername}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:text-sm btn-outline-olive"
            >
              <ExternalLink className="h-4 w-4 text-olive" />
              فتح @{data.botUsername}
            </a>
          )}
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:text-sm btn-outline-olive cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 text-olive ${isFetching ? 'animate-spin' : ''}`} />
            تحديث
          </button>
        </div>
      </div>

      {/* Migration Notice */}
      {data.migrationRequired && (
        <div className="rounded-2xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold">يتطلب تشغيل تحديث قاعدة البيانات لمرة واحدة</div>
            <p className="text-xs leading-relaxed">
              لتفعيل حفظ إعدادات الإشعارات وسجل الحملات، نفّذ ملف الهجرة{' '}
              <code dir="ltr" className="rounded bg-amber-200/70 px-1.5 py-0.5 font-mono">
                supabase/migrations/0004_telegram_notifications.sql
              </code>{' '}
              في Supabase SQL Editor.
            </p>
          </div>
        </div>
      )}

      {/* Number-First 2x2 Mobile KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="surface-glass rounded-xl sm:rounded-2xl border-r-[3px] border-r-olive p-3.5 sm:p-5 flex flex-col justify-between min-w-0">
          <span className="text-[11px] sm:text-xs font-bold text-ink-soft leading-snug">
            إجمالي مشتركي البوت
          </span>
          <div className="mt-2 sm:mt-3 text-2xl sm:text-4xl font-extrabold text-olive-deep tabular-nums tracking-tight">
            {data.stats.botAllCount}
          </div>
          <p className="mt-1.5 text-[10px] sm:text-xs text-olive font-semibold tabular-nums truncate">
            زوار غير مسجّلين: {data.stats.botVisitorsCount}
          </p>
        </div>

        <div className="surface-glass rounded-xl sm:rounded-2xl border-r-[3px] border-r-emerald-600 p-3.5 sm:p-5 flex flex-col justify-between min-w-0">
          <span className="text-[11px] sm:text-xs font-bold text-ink-soft leading-snug">
            العملاء المربوطون
          </span>
          <div className="mt-2 sm:mt-3 text-2xl sm:text-4xl font-extrabold text-olive-deep tabular-nums tracking-tight">
            {data.stats.linkedAllCount}
          </div>
          <p className="mt-1.5 text-[10px] sm:text-xs text-ink-soft tabular-nums truncate">
            مفعّلون: {data.stats.linkedActiveCount}
          </p>
        </div>

        <div className="surface-glass rounded-xl sm:rounded-2xl border-r-[3px] border-r-sun p-3.5 sm:p-5 flex flex-col justify-between min-w-0">
          <span className="text-[11px] sm:text-xs font-bold text-ink-soft leading-snug">
            الحملات والرسائل
          </span>
          <div className="mt-2 sm:mt-3 text-2xl sm:text-4xl font-extrabold text-olive-deep tabular-nums tracking-tight">
            {data.stats.campaignsCount}
          </div>
          <p className="mt-1.5 text-[10px] sm:text-xs text-ink-soft truncate">سجل آخر 30 حملة</p>
        </div>

        <div className="surface-glass rounded-xl sm:rounded-2xl border-r-[3px] border-r-sky-600 p-3.5 sm:p-5 flex flex-col justify-between min-w-0">
          <span className="text-[11px] sm:text-xs font-bold text-ink-soft leading-snug">
            إجمالي الرسائل المرسلة
          </span>
          <div className="mt-2 sm:mt-3 text-2xl sm:text-4xl font-extrabold text-olive-deep tabular-nums tracking-tight">
            {data.stats.totalMessagesSent}
          </div>
          <p className="mt-1.5 text-[10px] sm:text-xs text-olive font-semibold tabular-nums truncate">
            {data.stats.blockedCount > 0
              ? `محظورون مستبعدون: ${data.stats.blockedCount}`
              : `إدارة مربوطة: ${data.linkedAdminsCount}`}
          </p>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div
        className="surface-glass rounded-2xl p-1.5 grid grid-cols-3 gap-1.5"
        role="tablist"
        aria-label="أقسام تيليجرام"
      >
        {(
          [
            { id: 'broadcast', label: 'بث جماعي', icon: Megaphone },
            { id: 'direct', label: 'رسالة فردية', icon: MessageSquare },
            { id: 'settings', label: 'التنبيهات', icon: Settings2 },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs sm:text-sm font-bold cursor-pointer transition-all ${
              tab === id
                ? 'bg-olive text-sand-white shadow-xs'
                : 'text-olive-deep hover:bg-sand-light'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {/* ==================== BROADCAST TAB ==================== */}
      {tab === 'broadcast' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleBroadcastSubmit}
            className="lg:col-span-7 surface-glass rounded-[1.75rem] p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-olive/10 pb-3.5">
              <div className="border-r-[3px] border-r-sun pr-2.5">
                <h2 className="text-base sm:text-lg font-bold text-olive-deep">إنشاء بث جماعي</h2>
                <p className="text-xs text-ink-soft">أرسل إعلاناً أو عرضاً لجميع مشتركي بوت تيليجرام</p>
              </div>
              <span className="rounded-full bg-olive/12 px-3 py-1 text-xs font-bold text-olive-deep tabular-nums">
                المستلمون: {audienceCount}
              </span>
            </div>

            {/* Quick Templates & 1-Click Product Picker */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
              <div className="sm:col-span-6 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-ink-soft">
                  <Sparkles className="h-3.5 w-3.5 text-olive" />
                  قوالب سريعة:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickTemplates.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => {
                        setBcTitle(tpl.title);
                        setBcMessage(tpl.message);
                        setBcButtonText(tpl.buttonText);
                        setBcButtonUrl(tpl.buttonUrl);
                      }}
                      className="rounded-full border border-olive/20 bg-sand-white px-3 py-1.5 text-xs font-bold text-olive-deep hover:border-olive hover:bg-sun/25 cursor-pointer"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              {data.quickProducts && data.quickProducts.length > 0 && (
                <div className="sm:col-span-6 space-y-1.5">
                  <label
                    htmlFor="telegram-product-picker"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-olive-deep"
                  >
                    <Package className="h-3.5 w-3.5 text-olive" />
                    ترويج منتج من المتجر
                  </label>
                  <select
                    id="telegram-product-picker"
                    defaultValue=""
                    onChange={(e) => {
                      handleProductPick(e.target.value);
                      e.target.value = '';
                    }}
                    className="input-paradise py-2 text-xs font-semibold cursor-pointer"
                  >
                    <option value="">— اختر منتجاً لتعبئة العرض تلقائياً —</option>
                    {data.quickProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nameAr} — {Math.round(p.priceYer).toLocaleString('en-US')} ر.ي
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* 4-Card Audience Selector */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-olive-deep block">الفئة المستهدفة</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(
                  [
                    { id: 'BOT_ALL', label: 'كل من دخل البوت', count: data.stats.botAllCount },
                    { id: 'BOT_VISITORS', label: 'زوار غير مسجّلين', count: data.stats.botVisitorsCount },
                    { id: 'LINKED_ACTIVE', label: 'المسجّلون المفعّلون', count: data.stats.linkedActiveCount },
                    { id: 'LINKED_BUYERS', label: 'أصحاب الطلبات', count: data.stats.linkedBuyersCount },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAudience(item.id)}
                    className={`rounded-xl border p-3 text-right cursor-pointer transition-all ${
                      audience === item.id
                        ? 'border-olive bg-olive text-sand-white shadow-xs'
                        : 'border-olive/18 bg-sand-white/85 text-olive-deep hover:border-olive'
                    }`}
                  >
                    <div className="text-[11px] font-bold leading-snug">{item.label}</div>
                    <div
                      className={`text-xl font-extrabold tabular-nums mt-1 ${
                        audience === item.id ? 'text-sun' : 'text-olive'
                      }`}
                    >
                      {item.count}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-olive-deep block">عنوان الرسالة (اختياري — يظهر بخط عريض)</label>
              <input
                type="text"
                value={bcTitle}
                onChange={(e) => setBcTitle(e.target.value)}
                placeholder={`مثال: تخفيضات نهاية الأسبوع في ${storeName}`}
                className="input-paradise"
                maxLength={120}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-olive-deep block">نص الرسالة *</label>
              <textarea
                rows={5}
                required
                value={bcMessage}
                onChange={(e) => setBcMessage(e.target.value)}
                placeholder="اكتب رسالتك هنا..."
                className="input-paradise resize-y leading-relaxed"
                maxLength={3500}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-olive-deep">
                  <ImageIcon className="h-3.5 w-3.5 text-olive" />
                  رابط صورة العرض (اختياري)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={bcImageUrl}
                  onChange={(e) => setBcImageUrl(e.target.value)}
                  placeholder="https://res.cloudinary.com/... أو /demo-products/01-paradise-sands-perfume.jpg"
                  className="input-paradise text-left"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-olive-deep block">نص زر الرابط (اختياري)</label>
                <input
                  type="text"
                  value={bcButtonText}
                  onChange={(e) => setBcButtonText(e.target.value)}
                  placeholder="مثال: تسوق الآن"
                  className="input-paradise"
                  maxLength={40}
                />
              </div>

              <div className="space-y-1.5">
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-olive-deep">
                  <Link2 className="h-3.5 w-3.5 text-olive" />
                  رابط الزر
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={bcButtonUrl}
                  onChange={(e) => setBcButtonUrl(e.target.value)}
                  placeholder="/products"
                  className="input-paradise text-left"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={sendingBroadcast || !data.botConfigured || audienceCount === 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 px-6 text-sm sm:text-base btn-sun cursor-pointer disabled:opacity-55"
            >
              {sendingBroadcast ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Send className="h-5 w-5" />
              )}
              {sendingBroadcast
                ? 'جاري إرسال البث...'
                : `إرسال البث إلى ${audienceCount} ${recipientUnitLabel}`}
            </button>
          </form>

          {/* Live Telegram Preview */}
          <aside className="lg:col-span-5 surface-plinth rounded-[1.75rem] p-5 sm:p-6 space-y-4 lg:sticky lg:top-24">
            <h3 className="text-sm font-bold text-olive-deep">معاينة شكل الرسالة في تيليجرام</h3>
            <div className="rounded-2xl bg-[#E8EFF5] p-4 border border-slate-200">
              <div className="max-w-sm ml-auto rounded-2xl rounded-tr-sm bg-white shadow-sm overflow-hidden border border-slate-100">
                {bcImageUrl.trim() && (
                  <img
                    src={bcImageUrl.trim()}
                    alt="معاينة"
                    className="w-full h-44 object-cover bg-sand-light"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                )}
                <div className="p-3.5 space-y-2 text-right text-slate-900">
                  {bcTitle.trim() && (
                    <div className="text-sm font-bold leading-snug">{bcTitle.trim()}</div>
                  )}
                  <p className="text-xs leading-relaxed whitespace-pre-line text-slate-700">
                    {bcMessage.trim() || 'سيظهر نص رسالتك هنا كما سيشاهده المشترك داخل بوت تيليجرام.'}
                  </p>
                </div>
                {bcButtonText.trim() && (
                  <div className="border-t border-slate-100 px-3 py-2 text-center text-xs font-bold text-sky-700 bg-sky-50/70">
                    {bcButtonText.trim()}
                  </div>
                )}
              </div>
            </div>
            <p className="text-[11px] text-ink-soft leading-relaxed">
              تُرسل الرسائل على دفعات محكومة لاحترام حدود Telegram Bot API. يتم استبعاد من أوقفوا البوت تلقائياً من الحملات القادمة.
            </p>
          </aside>
        </div>
      )}

      {/* ==================== DIRECT MESSAGE TAB ==================== */}
      {tab === 'direct' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleDirectSubmit}
            className="lg:col-span-7 surface-glass rounded-[1.75rem] p-5 sm:p-6 space-y-4"
          >
            <div className="border-r-[3px] border-r-sky-600 pr-2.5 border-b border-b-olive/10 pb-3.5">
              <h2 className="text-base sm:text-lg font-bold text-olive-deep">إرسال رسالة فردية لعميل</h2>
              <p className="text-xs text-ink-soft">تواصل مباشر مع أي عميل مربوط حسابه ببوت تيليجرام</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-olive-deep block">اختر العميل *</label>
              <select
                required
                value={directUserId}
                onChange={(e) => setDirectUserId(e.target.value)}
                className="input-paradise"
              >
                <option value="">— اختر عميلاً مربوطاً بتيليجرام —</option>
                {data.linkedCustomers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.phone}
                    {c.telegramUsername ? ` (@${c.telegramUsername})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-olive-deep block">العنوان (اختياري)</label>
              <input
                type="text"
                value={directTitle}
                onChange={(e) => setDirectTitle(e.target.value)}
                placeholder={`مثال: رسالة من إدارة ${storeName}`}
                className="input-paradise"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-olive-deep block">نص الرسالة *</label>
              <textarea
                rows={5}
                required
                value={directMessage}
                onChange={(e) => setDirectMessage(e.target.value)}
                placeholder="اكتب رسالتك المباشرة للعميل..."
                className="input-paradise resize-y"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-olive-deep block">نص زر (اختياري)</label>
                <input
                  type="text"
                  value={directButtonText}
                  onChange={(e) => setDirectButtonText(e.target.value)}
                  placeholder="مثال: عرض طلباتي"
                  className="input-paradise"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-olive-deep block">رابط الزر</label>
                <input
                  type="text"
                  dir="ltr"
                  value={directButtonUrl}
                  onChange={(e) => setDirectButtonUrl(e.target.value)}
                  placeholder="/account/orders"
                  className="input-paradise text-left"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={sendingDirect || !data.botConfigured || !directUserId}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 px-6 text-sm btn-sun cursor-pointer disabled:opacity-55"
            >
              {sendingDirect ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {sendingDirect ? 'جاري الإرسال...' : 'إرسال الرسالة الآن'}
            </button>
          </form>

          {/* Quick Linked Customers List */}
          <aside className="lg:col-span-5 surface-glass rounded-[1.75rem] p-5 sm:p-6 space-y-3">
            <h3 className="text-sm font-bold text-olive-deep">
              العملاء المربوطون ({data.linkedCustomers.length})
            </h3>
            {data.linkedCustomers.length === 0 ? (
              <p className="text-xs text-ink-soft py-6 text-center">
                لا يوجد عملاء مربوطون بتيليجرام حتى الآن.
              </p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto pl-1">
                {data.linkedCustomers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setDirectUserId(c.id)}
                    className={`w-full rounded-xl border p-3 text-right cursor-pointer transition-all ${
                      directUserId === c.id
                        ? 'border-olive bg-olive/10'
                        : 'border-olive/12 bg-sand-white/80 hover:border-olive/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-olive-deep truncate">{c.name}</span>
                      <span className="text-[10px] font-bold text-olive tabular-nums shrink-0">
                        {c.ordersCount} طلب
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-ink-soft">
                      <span dir="ltr" className="tabular-nums">{c.phone}</span>
                      {c.telegramUsername && (
                        <span dir="ltr" className="text-sky-800 font-semibold">@{c.telegramUsername}</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* ==================== SETTINGS TAB ==================== */}
      {tab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="surface-glass rounded-[1.75rem] p-5 sm:p-6 space-y-5 max-w-3xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-olive/10 pb-3.5">
            <div className="border-r-[3px] border-r-olive pr-2.5">
              <h2 className="text-base sm:text-lg font-bold text-olive-deep">إعدادات الإشعارات التلقائية</h2>
              <p className="text-xs text-ink-soft">تحكّم في التنبيهات التي يرسلها البوت للعملاء وللإدارة</p>
            </div>
            <button
              type="button"
              onClick={handleTestAdmin}
              disabled={testingAdmin || !data.botConfigured}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs btn-outline-olive cursor-pointer disabled:opacity-55"
            >
              {testingAdmin ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4 text-olive" />}
              إرسال رسالة تجريبية للإدارة
            </button>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-olive-deep block">
              معرّف محادثة / مجموعة الإدارة (Admin Chat ID)
            </label>
            <input
              type="text"
              dir="ltr"
              value={settingsForm.telegramAdminChatId}
              onChange={(e) =>
                setSettingsForm((s) => ({ ...s, telegramAdminChatId: e.target.value }))
              }
              placeholder="مثال: 123456789 أو -1001234567890"
              className="input-paradise text-left tabular-nums"
            />
            <p className="text-[11px] text-ink-soft leading-relaxed">
              تصل تنبيهات الإدارة تلقائياً لأي حساب أدمن شارك رقمه مع البوت ({data.linkedAdminsCount} مربوط حالياً)،
              ويمكنك إضافة Chat ID شخصي أو لمجموعة فريقك هنا لاستقبال كل التنبيهات عليها أيضاً.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {[
              {
                key: 'telegramNotifyCustomerOrders' as const,
                title: 'إشعارات الطلبات للعملاء',
                desc: 'إرسال رسالة تلقائية للعميل عند إنشاء الطلب، قبول/رفض الإيصال، التجهيز، الشحن، والتوصيل.',
              },
              {
                key: 'telegramNotifyAdminNewOrders' as const,
                title: 'تنبيهات الإدارة للطلبات الجديدة والإيصالات',
                desc: 'تنبيه فوري للإدارة عند وصول طلب جديد أو إعادة رفع إيصال تحويل.',
              },
              {
                key: 'telegramNotifyAdminLowStock' as const,
                title: 'تنبيهات انخفاض المخزون',
                desc: 'تنبيه تلقائي للإدارة عند وصول مخزون منتج أو خيار إلى الحد الأدنى أو نفاده بعد الطلب.',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-start justify-between gap-4 rounded-2xl border border-olive/14 bg-sand-white/85 p-4 cursor-pointer hover:border-olive/40"
              >
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-olive-deep">{item.title}</div>
                  <div className="text-xs text-ink-soft leading-relaxed">{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={settingsForm[item.key]}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, [item.key]: e.target.checked }))
                  }
                  className="mt-1 h-5 w-5 rounded accent-olive cursor-pointer shrink-0"
                />
              </label>
            ))}
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm btn-sun cursor-pointer disabled:opacity-55"
          >
            {savingSettings ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            حفظ الإعدادات
          </button>
        </form>
      )}

      {/* ==================== CAMPAIGNS LOG ==================== */}
      <section className="surface-glass rounded-[1.75rem] overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-5 sm:px-6 py-4 border-b border-olive/10">
          <div className="border-r-[3px] border-r-olive pr-2.5">
            <h2 className="text-base font-bold text-olive-deep">سجل الحملات والرسائل المرسلة</h2>
          </div>
          <span className="text-xs font-bold text-ink-soft tabular-nums">{data.campaigns.length}</span>
        </div>

        {data.campaigns.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-soft">
            لم تُرسل أي حملات بث أو رسائل فردية من هنا بعد.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-sand-light/70 border-b border-olive/12 text-xs text-ink-soft">
                <tr>
                  <th className="py-3 pr-5 pl-3 font-bold">النوع</th>
                  <th className="py-3 px-3 font-bold">الرسالة</th>
                  <th className="py-3 px-3 font-bold">الشريحة / المستلم</th>
                  <th className="py-3 px-3 font-bold">التسليم</th>
                  <th className="py-3 pl-5 pr-3 font-bold">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-olive/10">
                {data.campaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-sand-white/70">
                    <td className="py-3 pr-5 pl-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          c.type === 'BROADCAST'
                            ? 'bg-sun/45 text-ink-deep'
                            : 'bg-sky-100 text-sky-900'
                        }`}
                      >
                        {c.type === 'BROADCAST' ? 'بث جماعي' : 'فردية'}
                      </span>
                    </td>
                    <td className="py-3 px-3 max-w-xs">
                      {c.title && (
                        <div className="font-bold text-olive-deep text-xs truncate">{c.title}</div>
                      )}
                      <div className="text-xs text-ink-soft truncate">{c.message}</div>
                    </td>
                    <td className="py-3 px-3 text-xs font-semibold text-olive-deep whitespace-nowrap">
                      {AUDIENCE_LABELS[c.audience] || c.audience.replace(/^USER:/, '')}
                    </td>
                    <td className="py-3 px-3 tabular-nums whitespace-nowrap text-xs">
                      <span className="font-bold text-emerald-800">{c.sentCount}</span>
                      <span className="text-ink-soft"> / {c.totalRecipients}</span>
                      {c.failedCount > 0 && (
                        <span className="mr-1.5 text-rose-700 font-bold">({c.failedCount} فشل)</span>
                      )}
                    </td>
                    <td className="py-3 pl-5 pr-3 text-xs text-ink-soft whitespace-nowrap tabular-nums">
                      {formatDate(c.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
