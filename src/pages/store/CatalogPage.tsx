import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  Check,
  X,
  Grid2x2,
  LayoutGrid,
  PackageOpen,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import { buildJsonLdGraph, normalizeSeoDescription, normalizeSeoTitle } from '@paradise/shared';
import { apiFetch, type CategoryDTO, type ProductListResponse } from '../../lib/api';
import { usePageSeo } from '../../lib/seo';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { ProductCard3D } from '../../components/store/ProductCard3D';

const GRID_STORAGE_KEY = 'paradise_product_grid_cols';

const SORT_OPTIONS = [
  { value: 'newest', label: 'الأحدث' },
  { value: 'featured', label: 'الأكثر تميزاً' },
  { value: 'price_asc', label: 'السعر: من الأقل للأعلى' },
  { value: 'price_desc', label: 'السعر: من الأعلى للأقل' },
] as const;

function readInitialGridCols(): 2 | 4 {
  try {
    return window.localStorage.getItem(GRID_STORAGE_KEY) === '4' ? 4 : 2;
  } catch {
    return 2;
  }
}

export function CatalogPage() {
  const { settings, shippingZones } = useSiteConfig();
  const navigate = useNavigate();
  const { slug: routeCategorySlug } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlSearch = searchParams.get('search') ?? '';
  const urlCategory = routeCategorySlug ?? searchParams.get('category') ?? '';
  const urlSort = searchParams.get('sort') ?? 'newest';
  const urlInStock = searchParams.get('inStock') === 'true';
  const urlMin = searchParams.get('minPrice') ?? '';
  const urlMax = searchParams.get('maxPrice') ?? '';
  const urlPage = Number(searchParams.get('page')) || 1;

  const [searchDraft, setSearchDraft] = useState(urlSearch);
  const [minDraft, setMinDraft] = useState(urlMin);
  const [maxDraft, setMaxDraft] = useState(urlMax);
  const [inStockDraft, setInStockDraft] = useState(urlInStock);
  const [gridCols, setGridCols] = useState<2 | 4>(readInitialGridCols);

  const [searchOpen, setSearchOpen] = useState(Boolean(urlSearch));
  const [sortOpen, setSortOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const sortMenuRef = useRef<HTMLDivElement>(null);

  const handleGridColsChange = (cols: 2 | 4) => {
    setGridCols(cols);
    try {
      window.localStorage.setItem(GRID_STORAGE_KEY, String(cols));
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    setSearchDraft(urlSearch);
    if (urlSearch) setSearchOpen(true);
  }, [urlSearch]);

  useEffect(() => {
    setMinDraft(urlMin);
    setMaxDraft(urlMax);
    setInStockDraft(urlInStock);
  }, [urlMin, urlMax, urlInStock]);

  useEffect(() => {
    if (searchOpen) {
      const id = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(id);
    }
  }, [searchOpen]);

  // Close sort popover on click outside or Escape
  useEffect(() => {
    if (!sortOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSortOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [sortOpen]);

  // Close filter drawer on Escape and lock body scroll while open
  useEffect(() => {
    if (!filterOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [filterOpen]);

  const updateParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([k, v]) => {
      if (!v) next.delete(k);
      else next.set(k, v);
    });
    if (!('page' in updates)) next.delete('page');
    setSearchParams(next);
  };

  // Debounced search update
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchDraft.trim() !== urlSearch) {
        updateParams({ search: searchDraft.trim() || null });
      }
    }, 320);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

  const { data: categoriesData } = useQuery<{ categories: CategoryDTO[] }>({
    queryKey: ['categories'],
    queryFn: () => apiFetch('/api/categories'),
  });

  const apiParams = new URLSearchParams(searchParams);
  if (routeCategorySlug) apiParams.set('category', routeCategorySlug);
  const queryString = apiParams.toString();
  const { data, isLoading } = useQuery<ProductListResponse>({
    queryKey: ['products-catalog', queryString],
    queryFn: () => apiFetch(`/api/products?${queryString}`),
  });

  const categories = categoriesData?.categories ?? [];
  const products = data?.products ?? [];
  const pagination = data?.pagination;
  const activeCategoryObj = categories.find((c) => c.slug === urlCategory);

  const hasFacetedParams = Boolean(urlSearch || urlInStock || urlMin || urlMax || (urlSort && urlSort !== 'newest') || urlPage > 1);
  const canonicalPath =
    urlCategory && !hasFacetedParams ? `/category/${encodeURIComponent(urlCategory)}` : '/products';
  const catalogTitle = normalizeSeoTitle(
    activeCategoryObj
      ? `${activeCategoryObj.nameAr} | ${settings.storeNameAr}`
      : `جميع المنتجات | ${settings.storeNameAr}`
  );
  const catalogDesc = normalizeSeoDescription(
    [
      activeCategoryObj?.descriptionAr,
      `تصفح ${activeCategoryObj ? `منتجات ${activeCategoryObj.nameAr}` : 'جميع المنتجات'} في متجر ${settings.storeNameAr} مع عرض السعر بالريال اليمني والسعودي وشحن لجميع المحافظات.`,
    ],
    settings.storeNameAr
  );
  const catalogJsonLd = useMemo(
    () =>
      buildJsonLdGraph({
        origin: typeof window !== 'undefined' ? window.location.origin : 'https://paradise-opal.vercel.app',
        canonicalUrl: `${typeof window !== 'undefined' ? window.location.origin : 'https://paradise-opal.vercel.app'}${canonicalPath}`,
        pageType: activeCategoryObj ? 'category' : 'catalog',
        settings,
        shippingZones,
        category: activeCategoryObj
          ? { slug: activeCategoryObj.slug, nameAr: activeCategoryObj.nameAr, descriptionAr: activeCategoryObj.descriptionAr }
          : null,
        listProducts: products.map((p) => ({
          slug: p.slug,
          nameAr: p.nameAr,
          priceYer: p.priceYer,
          primaryImageUrl: p.primaryImageUrl,
          inStock: p.totalAvailableStock > 0,
        })),
      }),
    [activeCategoryObj, canonicalPath, products, settings, shippingZones]
  );

  usePageSeo({
    title: catalogTitle,
    description: catalogDesc,
    canonicalPath,
    ogType: 'website',
    ogImage: activeCategoryObj?.imageUrl || settings.ogImageUrl || settings.logoUrl,
    ogImageAlt: activeCategoryObj?.nameAr || settings.storeNameAr,
    jsonLd: catalogJsonLd,
  });

  const activeFilterCount = (urlMin ? 1 : 0) + (urlMax ? 1 : 0) + (urlInStock ? 1 : 0);
  const hasChipFilters = Boolean(urlSearch || urlInStock || urlMin || urlMax);

  const clearFilters = () => {
    setSearchDraft('');
    setMinDraft('');
    setMaxDraft('');
    setInStockDraft(false);
    setSearchOpen(false);
    setFilterOpen(false);
    navigate('/products');
  };

  const applyDrawerFilters = (e: React.FormEvent) => {
    e.preventDefault();
    const minVal = minDraft ? Number(minDraft) : null;
    const maxVal = maxDraft ? Number(maxDraft) : null;
    if (minVal !== null && maxVal !== null && minVal > maxVal) {
      toast.warning('الحد الأدنى للسعر يجب أن يكون أقل من أو يساوي الحد الأعلى');
      return;
    }
    updateParams({
      minPrice: minDraft || null,
      maxPrice: maxDraft || null,
      inStock: inStockDraft ? 'true' : null,
    });
    setFilterOpen(false);
  };

  const resetDrawerFilters = () => {
    setMinDraft('');
    setMaxDraft('');
    setInStockDraft(false);
    updateParams({
      minPrice: null,
      maxPrice: null,
      inStock: null,
    });
  };

  const gridClass =
    gridCols === 4
      ? 'grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4'
      : 'grid grid-cols-2 gap-3.5 sm:gap-5 lg:gap-6';

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8 sm:px-6 space-y-5 sm:space-y-6">
      {/* Compact Single-Row Toolbar */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          {/* Right: Title + Count Pill */}
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <h1 className="section-title text-xl sm:text-3xl truncate">
                {activeCategoryObj ? activeCategoryObj.nameAr : 'جميع المنتجات'}
              </h1>
              {pagination && (
                <span className="shrink-0 rounded-full bg-olive/10 px-2.5 py-0.5 text-[11px] sm:text-xs font-bold text-olive-deep tabular-nums">
                  {pagination.total} منتج
                </span>
              )}
            </div>
            {activeCategoryObj?.descriptionAr && (
              <p className="text-xs sm:text-sm text-ink-soft max-w-2xl line-clamp-2">
                {activeCategoryObj.descriptionAr}
              </p>
            )}
          </div>

          {/* Left: Icon Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Search Toggle Icon */}
            <button
              type="button"
              onClick={() => {
                if (searchOpen && !searchDraft.trim()) {
                  setSearchOpen(false);
                } else {
                  setSearchOpen(true);
                  setSortOpen(false);
                }
              }}
              aria-expanded={searchOpen}
              aria-label="بحث في المنتجات"
              title="بحث"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-all cursor-pointer ${
                searchOpen || urlSearch
                  ? 'bg-olive text-sand-white border-olive shadow-xs'
                  : 'bg-sand-white text-olive-deep border-olive/18 hover:border-olive/50'
              }`}
            >
              <Search className="h-[18px] w-[18px]" />
            </button>

            {/* Sort Icon + Popover */}
            <div className="relative" ref={sortMenuRef}>
              <button
                type="button"
                onClick={() => setSortOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={sortOpen}
                aria-label="ترتيب المنتجات"
                title="ترتيب"
                className={`relative flex h-10 w-10 items-center justify-center rounded-xl border transition-all cursor-pointer ${
                  sortOpen || urlSort !== 'newest'
                    ? 'bg-olive text-sand-white border-olive shadow-xs'
                    : 'bg-sand-white text-olive-deep border-olive/18 hover:border-olive/50'
                }`}
              >
                <ArrowUpDown className="h-[18px] w-[18px]" />
                {urlSort !== 'newest' && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 left-1.5 h-2 w-2 rounded-full bg-sun ring-2 ring-olive"
                  />
                )}
              </button>

              <AnimatePresence>
                {sortOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                    transition={{ duration: 0.16 }}
                    role="menu"
                    aria-label="خيارات الترتيب"
                    className="absolute left-0 top-full mt-2 w-56 rounded-2xl surface-glass border border-olive/15 p-1.5 shadow-xl z-30"
                  >
                    {SORT_OPTIONS.map((opt) => {
                      const active = urlSort === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          onClick={() => {
                            updateParams({ sort: opt.value === 'newest' ? null : opt.value });
                            setSortOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-bold text-right transition-colors cursor-pointer ${
                            active
                              ? 'bg-olive/12 text-olive-deep'
                              : 'text-ink-deep hover:bg-sand-light'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {active && <Check className="h-4 w-4 text-olive shrink-0" />}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Filter Icon + Badge */}
            <button
              type="button"
              onClick={() => {
                setSortOpen(false);
                setFilterOpen(true);
              }}
              aria-label="تصفية المنتجات"
              title="تصفية"
              className={`relative flex h-10 w-10 items-center justify-center rounded-xl border transition-all cursor-pointer ${
                activeFilterCount > 0
                  ? 'bg-olive text-sand-white border-olive shadow-xs'
                  : 'bg-sand-white text-olive-deep border-olive/18 hover:border-olive/50'
              }`}
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" />
              {activeFilterCount > 0 && (
                <span className="absolute -top-1.5 -left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-sun px-1 text-[10px] font-extrabold text-ink-deep tabular-nums shadow-xs">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Grid Column Switcher (default ×2, toggleable ×4 on tablet/desktop) */}
            <div
              role="group"
              aria-label="تخطيط شبكة المنتجات"
              className="hidden md:inline-flex items-center rounded-xl bg-sand-white/95 border border-olive/18 p-1 shadow-xs"
            >
              <button
                type="button"
                onClick={() => handleGridColsChange(2)}
                aria-pressed={gridCols === 2}
                title="شبكة ×2"
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold cursor-pointer ${
                  gridCols === 2
                    ? 'bg-olive text-sand-white shadow-xs'
                    : 'text-olive-deep hover:bg-olive/10'
                }`}
              >
                <Grid2x2 className="h-3.5 w-3.5" />
                <span className="tabular-nums">×2</span>
              </button>
              <button
                type="button"
                onClick={() => handleGridColsChange(4)}
                aria-pressed={gridCols === 4}
                title="شبكة ×4"
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold cursor-pointer ${
                  gridCols === 4
                    ? 'bg-olive text-sand-white shadow-xs'
                    : 'text-olive-deep hover:bg-olive/10'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span className="tabular-nums">×4</span>
              </button>
            </div>
          </div>
        </div>

        {/* Expandable Inline Search Bar */}
        <AnimatePresence initial={false}>
          {searchOpen && (
            <motion.div
              key="catalog-search-bar"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="relative pt-1">
                <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-olive/70 pointer-events-none mt-0.5" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchDraft}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      if (searchDraft) {
                        setSearchDraft('');
                        updateParams({ search: null });
                      } else {
                        setSearchOpen(false);
                      }
                    }
                  }}
                  placeholder="ابحث باسم المنتج أو الوصف..."
                  aria-label="ابحث في المنتجات"
                  className="input-paradise pr-10 pl-10 py-2.5 text-sm shadow-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (searchDraft.trim() || urlSearch) {
                      setSearchDraft('');
                      updateParams({ search: null });
                      searchInputRef.current?.focus();
                    } else {
                      setSearchOpen(false);
                    }
                  }}
                  aria-label={searchDraft ? 'مسح البحث' : 'إغلاق البحث'}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 mt-0.5 flex h-7 w-7 items-center justify-center rounded-lg text-ink-soft hover:bg-olive/10 hover:text-olive-deep cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Horizontal Category Pills Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => {
              const next = new URLSearchParams(searchParams);
              next.delete('category');
              next.delete('page');
              const qs = next.toString();
              navigate(qs ? `/products?${qs}` : '/products');
            }}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-bold border transition-all cursor-pointer ${
              !urlCategory
                ? 'bg-olive text-sand-white border-olive shadow-xs'
                : 'bg-sand-white/90 text-olive-deep border-olive/15 hover:border-olive/45'
            }`}
          >
            الكل
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                next.delete('category');
                next.delete('page');
                const qs = next.toString();
                navigate(qs ? `/category/${encodeURIComponent(cat.slug)}?${qs}` : `/category/${encodeURIComponent(cat.slug)}`);
              }}
              className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-bold border transition-all cursor-pointer ${
                urlCategory === cat.slug
                  ? 'bg-olive text-sand-white border-olive shadow-xs'
                  : 'bg-sand-white/90 text-olive-deep border-olive/15 hover:border-olive/45'
              }`}
            >
              {cat.nameAr}
            </button>
          ))}
        </div>

        {/* Active Filter Chips */}
        {hasChipFilters && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {urlSearch && (
              <button
                type="button"
                onClick={() => {
                  setSearchDraft('');
                  updateParams({ search: null });
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-sand-white border border-olive/20 px-3 py-1 text-[11px] font-bold text-olive-deep hover:border-olive cursor-pointer"
              >
                <span>بحث: {urlSearch}</span>
                <X className="h-3 w-3 text-olive" />
              </button>
            )}
            {urlMin && (
              <button
                type="button"
                onClick={() => {
                  setMinDraft('');
                  updateParams({ minPrice: null });
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-sand-white border border-olive/20 px-3 py-1 text-[11px] font-bold text-olive-deep hover:border-olive tabular-nums cursor-pointer"
              >
                <span>من {Number(urlMin).toLocaleString('en-US')} ر.ي</span>
                <X className="h-3 w-3 text-olive" />
              </button>
            )}
            {urlMax && (
              <button
                type="button"
                onClick={() => {
                  setMaxDraft('');
                  updateParams({ maxPrice: null });
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-sand-white border border-olive/20 px-3 py-1 text-[11px] font-bold text-olive-deep hover:border-olive tabular-nums cursor-pointer"
              >
                <span>إلى {Number(urlMax).toLocaleString('en-US')} ر.ي</span>
                <X className="h-3 w-3 text-olive" />
              </button>
            )}
            {urlInStock && (
              <button
                type="button"
                onClick={() => {
                  setInStockDraft(false);
                  updateParams({ inStock: null });
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100 cursor-pointer"
              >
                <span>المتوفر فقط</span>
                <X className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={clearFilters}
              className="text-[11px] font-bold text-rose-800 hover:underline px-1.5 cursor-pointer"
            >
              مسح الكل
            </button>
          </div>
        )}
      </div>

      {/* Product Grid / States */}
      {isLoading ? (
        <div className={gridClass}>
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-[1.25rem] sm:rounded-[1.5rem] bg-sand-white border border-white/70 shadow-card"
            >
              <div className="aspect-square w-full skeleton-shimmer" />
              <div className="p-3 sm:p-4 space-y-2.5">
                <div className="h-3 w-1/3 rounded-full skeleton-shimmer" />
                <div className="h-4 w-4/5 rounded-full skeleton-shimmer" />
                <div className="h-5 w-1/2 rounded-full skeleton-shimmer mt-3" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="surface-plinth rounded-[2rem] p-12 sm:p-16 text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-olive/10 text-olive">
            <PackageOpen className="h-8 w-8" />
          </div>
          <div className="space-y-1.5">
            <p className="text-lg font-extrabold text-olive-deep">لم نجد منتجات تطابق بحثك</p>
            <p className="text-sm text-ink-soft max-w-md mx-auto">
              جرّب تغيير الكلمات المفتاحية أو مسح الفلاتر لعرض جميع المنتجات المتوفرة.
            </p>
          </div>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-2 rounded-xl px-6 py-2.5 text-sm btn-sun cursor-pointer"
          >
            عرض جميع المنتجات
          </button>
        </div>
      ) : (
        <>
          <div className={gridClass}>
            {products.map((product) => (
              <ProductCard3D key={product.id} product={product} />
            ))}
          </div>

          {pagination && pagination.totalPages > 1 && (
            <nav
              aria-label="التنقل بين الصفحات"
              className="flex items-center justify-center gap-2 pt-6"
            >
              <button
                type="button"
                disabled={urlPage <= 1}
                onClick={() => updateParams({ page: String(urlPage - 1) })}
                aria-label="الصفحة السابقة"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand-white border border-olive/15 text-olive-deep hover:border-olive disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              {Array.from({ length: pagination.totalPages }).map((_, idx) => {
                const pageNum = idx + 1;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => updateParams({ page: String(pageNum) })}
                    aria-current={pageNum === urlPage ? 'page' : undefined}
                    className={`h-10 min-w-10 rounded-xl px-3 text-sm font-bold tabular-nums cursor-pointer border ${
                      pageNum === urlPage
                        ? 'bg-olive text-sand-white border-olive shadow-xs'
                        : 'bg-sand-white text-olive-deep border-olive/15 hover:border-olive/40'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={urlPage >= pagination.totalPages}
                onClick={() => updateParams({ page: String(urlPage + 1) })}
                aria-label="الصفحة التالية"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand-white border border-olive/15 text-olive-deep hover:border-olive disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </nav>
          )}
        </>
      )}

      {/* Filter Bottom Sheet (Mobile) / Side Drawer (Desktop) */}
      <AnimatePresence>
        {filterOpen && (
          <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="تصفية المنتجات">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setFilterOpen(false)}
              className="fixed inset-0 bg-ink-deep/45 backdrop-blur-xs"
            />
            <motion.form
              onSubmit={applyDrawerFilters}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 40 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="fixed inset-x-0 bottom-0 sm:inset-y-0 sm:left-0 sm:right-auto sm:w-96 rounded-t-[1.75rem] sm:rounded-none sm:rounded-r-[1.75rem] bg-sand-white border border-olive/15 shadow-2xl p-5 sm:p-6 flex flex-col max-h-[85vh] sm:max-h-none"
            >
              {/* Mobile drag handle */}
              <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-olive/20 sm:hidden" />

              <div className="flex items-center justify-between border-b border-olive/10 pb-3.5">
                <h2 className="text-lg font-extrabold text-olive-deep">تصفية المنتجات</h2>
                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  aria-label="إغلاق نافذة التصفية"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-olive-deep hover:bg-olive/10 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto py-5 space-y-6">
                {/* Price Range */}
                <div className="space-y-3">
                  <div className="text-xs font-bold text-olive-deep">نطاق السعر (ر.ي)</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="filter-min-price" className="text-[11px] font-semibold text-ink-soft">
                        الحد الأدنى
                      </label>
                      <input
                        id="filter-min-price"
                        type="number"
                        min="0"
                        value={minDraft}
                        onChange={(e) => setMinDraft(e.target.value)}
                        placeholder="من"
                        className="input-paradise tabular-nums text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="filter-max-price" className="text-[11px] font-semibold text-ink-soft">
                        الحد الأعلى
                      </label>
                      <input
                        id="filter-max-price"
                        type="number"
                        min="0"
                        value={maxDraft}
                        onChange={(e) => setMaxDraft(e.target.value)}
                        placeholder="إلى"
                        className="input-paradise tabular-nums text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* In-Stock Toggle Card */}
                <label className="flex items-center justify-between gap-4 rounded-2xl border border-olive/15 bg-sand-light/45 p-4 cursor-pointer hover:border-olive/40">
                  <div>
                    <div className="text-sm font-bold text-olive-deep">المتوفر فقط</div>
                    <div className="text-xs text-ink-soft mt-0.5">إخفاء المنتجات التي نفدت كميتها</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={inStockDraft}
                    onChange={(e) => setInStockDraft(e.target.checked)}
                    className="h-5 w-5 rounded accent-olive cursor-pointer shrink-0"
                  />
                </label>
              </div>

              <div className="flex items-center gap-2.5 border-t border-olive/10 pt-4">
                <button type="submit" className="flex-1 rounded-xl py-3 text-sm btn-olive cursor-pointer">
                  تطبيق الفلاتر
                </button>
                <button
                  type="button"
                  onClick={resetDrawerFilters}
                  className="rounded-xl px-4 py-3 text-sm btn-outline-olive cursor-pointer"
                >
                  إعادة ضبط
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
