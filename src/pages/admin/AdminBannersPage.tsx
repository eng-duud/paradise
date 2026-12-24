import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit3, Trash2, UploadCloud, Image as ImageIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError, apiFetch, apiUrl, type BannerDTO } from '../../lib/api';

interface BannerDraft {
  id?: string;
  titleAr: string;
  subtitleAr: string;
  badgeAr: string;
  ctaTextAr: string;
  ctaLink: string;
  sortOrder: number;
  isActive: boolean;
  currentImageUrl: string | null;
}

export function AdminBannersPage() {
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement | null>(null);

  const { data, isLoading } = useQuery<{ banners: BannerDTO[] }>({
    queryKey: ['admin-banners'],
    queryFn: () => apiFetch('/api/admin/banners'),
  });

  const [draft, setDraft] = useState<BannerDraft | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const invalidateBanners = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-banners'] }),
      queryClient.invalidateQueries({ queryKey: ['banners'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] }),
    ]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.id && !imageFile) {
      toast.error('يرجى اختيار صورة للبانر الجديد');
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.set('titleAr', draft.titleAr);
      fd.set('subtitleAr', draft.subtitleAr);
      fd.set('badgeAr', draft.badgeAr);
      fd.set('ctaTextAr', draft.ctaTextAr);
      fd.set('ctaLink', draft.ctaLink);
      fd.set('sortOrder', String(draft.sortOrder));
      fd.set('isActive', String(draft.isActive));
      if (imageFile) fd.set('image', imageFile);

      if (draft.id) {
        await apiFetch(`/api/admin/banners/${draft.id}`, { method: 'PUT', body: fd });
      } else {
        await apiFetch('/api/admin/banners', { method: 'POST', body: fd });
      }

      setDraft(null);
      setImageFile(null);
      await invalidateBanners();
      toast.success('تم حفظ البانر الترويجي');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'تعذر حفظ البانر');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (banner: BannerDTO) => {
    setTogglingId(banner.id);
    const nextVal = !banner.isActive;
    try {
      await apiFetch(`/api/admin/banners/${banner.id}/toggle`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: nextVal }),
      });
      await invalidateBanners();
      toast.success(
        nextVal ? `تم تفعيل بانر "${banner.titleAr}"` : `تم إخفاء بانر "${banner.titleAr}"`
      );
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'تعذر تغيير حالة البانر');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا البانر؟')) return;
    try {
      await apiFetch(`/api/admin/banners/${id}`, { method: 'DELETE' });
      await invalidateBanners();
      toast.success('تم حذف البانر');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'تعذر الحذف');
    }
  };

  const openEditForm = (b: BannerDTO) => {
    setImageFile(null);
    setDraft({
      id: b.id,
      titleAr: b.titleAr,
      subtitleAr: b.subtitleAr,
      badgeAr: b.badgeAr,
      ctaTextAr: b.ctaTextAr,
      ctaLink: b.ctaLink ?? '/products',
      sortOrder: b.sortOrder,
      isActive: b.isActive,
      currentImageUrl: b.imageUrl,
    });
    window.setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 30);
  };

  const banners = data?.banners ?? [];
  const formImageSrc =
    previewUrl ?? (draft?.currentImageUrl ? apiUrl(draft.currentImageUrl) : null);

  return (
    <div className="space-y-6">
      {/* Consistent Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-olive-deep tracking-tight">
              البانرات والعروض
            </h1>
            <span className="rounded-full bg-olive/12 px-2.5 py-0.5 text-xs font-bold text-olive-deep tabular-nums">
              {banners.length}
            </span>
          </div>
          <p className="text-sm text-ink-soft mt-1">
            تحكّم في الشرائح الترويجية وعروض الواجهة الرئيسية وترتيبها.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setImageFile(null);
            setDraft({
              titleAr: '',
              subtitleAr: '',
              badgeAr: 'عرض خاص',
              ctaTextAr: 'اكتشف الآن',
              ctaLink: '/products',
              sortOrder: banners.length + 1,
              isActive: true,
              currentImageUrl: null,
            });
          }}
          className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm btn-sun cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          إضافة بانر
        </button>
      </div>

      {draft && (
        <form
          ref={formRef}
          onSubmit={(e) => void handleSave(e)}
          className="surface-plinth rounded-[1.75rem] p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-olive/12 pb-3.5">
            <h2 className="text-base sm:text-lg font-bold text-olive-deep">
              {draft.id ? 'تعديل البانر' : 'إضافة بانر جديد'}
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Image preview column */}
            <div className="lg:col-span-4 space-y-2.5">
              <div className="relative h-48 w-full overflow-hidden rounded-2xl border border-olive/20 bg-sand-light flex items-center justify-center">
                {formImageSrc ? (
                  <img
                    src={formImageSrc}
                    alt={draft.titleAr || 'معاينة البانر'}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1.5 text-olive/45 text-xs">
                    <ImageIcon className="h-7 w-7" />
                    <span>اختر صورة للبانر</span>
                  </div>
                )}
                {previewUrl && (
                  <span className="absolute top-2 right-2 rounded-full bg-sun px-2 py-0.5 text-[10px] font-bold text-ink-deep shadow-xs">
                    جديدة
                  </span>
                )}
                {!previewUrl && draft.currentImageUrl && (
                  <span className="absolute top-2 right-2 rounded-full bg-olive/90 px-2 py-0.5 text-[10px] font-bold text-sand-white shadow-xs">
                    الصورة الحالية
                  </span>
                )}
              </div>
              <label className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs btn-olive cursor-pointer">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
                <UploadCloud className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {imageFile
                    ? imageFile.name
                    : draft.id
                      ? 'تغيير الصورة (اختياري)'
                      : 'اختيار صورة البانر *'}
                </span>
              </label>
            </div>

            {/* Fields column */}
            <div className="lg:col-span-8 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-olive-deep">عنوان البانر *</label>
                  <input
                    required
                    placeholder="عنوان البانر"
                    value={draft.titleAr}
                    onChange={(e) => setDraft({ ...draft, titleAr: e.target.value })}
                    className="input-paradise"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-olive-deep">شارة صغيرة</label>
                  <input
                    placeholder="مثال: إصدار حصري"
                    value={draft.badgeAr}
                    onChange={(e) => setDraft({ ...draft, badgeAr: e.target.value })}
                    className="input-paradise"
                  />
                </div>
                <div className="md:col-span-2 space-y-1.5">
                  <label className="block text-xs font-bold text-olive-deep">النص الفرعي</label>
                  <input
                    placeholder="النص الفرعي"
                    value={draft.subtitleAr}
                    onChange={(e) => setDraft({ ...draft, subtitleAr: e.target.value })}
                    className="input-paradise"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-olive-deep">نص الزر</label>
                  <input
                    placeholder="نص الزر"
                    value={draft.ctaTextAr}
                    onChange={(e) => setDraft({ ...draft, ctaTextAr: e.target.value })}
                    className="input-paradise"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2 space-y-1.5">
                    <label className="block text-xs font-bold text-olive-deep">رابط الزر</label>
                    <input
                      dir="ltr"
                      placeholder="/products"
                      value={draft.ctaLink}
                      onChange={(e) => setDraft({ ...draft, ctaLink: e.target.value })}
                      className="input-paradise text-left font-latin"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-olive-deep">الترتيب</label>
                    <input
                      type="number"
                      min="0"
                      value={draft.sortOrder}
                      onChange={(e) =>
                        setDraft({ ...draft, sortOrder: Number(e.target.value) })
                      }
                      className="input-paradise tabular-nums text-center"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-olive/12 pt-3">
                <label className="inline-flex items-center gap-2 text-sm font-bold text-olive-deep cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.isActive}
                    onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
                    className="h-4 w-4 accent-olive"
                  />
                  نشط
                </label>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl px-5 py-2.5 text-sm btn-sun cursor-pointer disabled:opacity-50"
                  >
                    {saving ? 'جاري الحفظ...' : 'حفظ البانر'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(null);
                      setImageFile(null);
                    }}
                    className="rounded-xl px-5 py-2.5 text-sm btn-outline-olive cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl bg-sand-card" />
          ))}
        </div>
      ) : banners.length === 0 ? (
        <div className="surface-glass rounded-[1.75rem] p-12 text-center space-y-3">
          <ImageIcon className="h-10 w-10 text-olive/35 mx-auto" />
          <p className="text-sm font-bold text-olive-deep">لا توجد بانرات ترويجية بعد</p>
          <p className="text-xs text-ink-soft">أضف أول بانر ترويجي لإبراز العروض والمجموعات الجديدة.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {banners.map((b) => (
            <div
              key={b.id}
              className={`surface-glass rounded-2xl overflow-hidden flex flex-col transition-all hover:-translate-y-0.5 ${
                !b.isActive ? 'opacity-80' : ''
              }`}
            >
              <div className="relative h-52 bg-sand-light overflow-hidden">
                <img
                  src={apiUrl(b.imageUrl)}
                  alt={b.titleAr}
                  className={`h-full w-full object-cover ${!b.isActive ? 'grayscale-[25%]' : ''}`}
                />
                {b.badgeAr && (
                  <span className="absolute top-3 right-3 rounded-full bg-sun px-3 py-1 text-xs font-bold text-ink-deep shadow-xs">
                    {b.badgeAr}
                  </span>
                )}
                <span className="absolute top-3 left-3 rounded-full bg-ink-deep/65 backdrop-blur-xs px-2.5 py-1 text-[11px] font-bold text-sand-white tabular-nums">
                  ترتيب #{b.sortOrder}
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col gap-2">
                <h3 className="text-lg font-bold text-olive-deep">{b.titleAr}</h3>
                {b.subtitleAr && <p className="text-xs text-ink-soft leading-relaxed">{b.subtitleAr}</p>}
                {b.ctaLink && (
                  <span
                    dir="ltr"
                    className="inline-block rounded-lg bg-sand-light/80 px-2.5 py-1 text-[11px] text-olive font-latin font-semibold text-right truncate max-w-full"
                  >
                    {b.ctaTextAr ? `${b.ctaTextAr} → ` : ''}
                    {b.ctaLink}
                  </span>
                )}

                <div className="mt-auto pt-3.5 border-t border-olive/10 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={b.isActive}
                    aria-label={b.isActive ? `إخفاء بانر ${b.titleAr}` : `تفعيل بانر ${b.titleAr}`}
                    disabled={togglingId === b.id}
                    onClick={() => void handleToggleActive(b)}
                    className="inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <span
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                        b.isActive
                          ? 'bg-olive border-olive-dark'
                          : 'bg-sand-border/60 border-olive/20'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 rounded-full bg-sand-white shadow-xs transition-transform ${
                          b.isActive ? '-translate-x-[18px]' : '-translate-x-0.5'
                        }`}
                      />
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        b.isActive ? 'text-olive-deep' : 'text-ink-soft'
                      }`}
                    >
                      {b.isActive ? 'نشط' : 'مخفي'}
                    </span>
                  </button>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => openEditForm(b)}
                      className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs btn-outline-olive cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(b.id)}
                      aria-label={`حذف بانر ${b.titleAr}`}
                      className="rounded-xl p-2 bg-rose-100 text-rose-800 hover:bg-rose-200 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
