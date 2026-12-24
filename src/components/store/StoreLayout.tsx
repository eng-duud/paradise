import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Search,
  User,
  Menu,
  X,
  PackageSearch,
  MapPin,
  Phone,
  Mail,
  Clock,
  MessageCircle,
  Home,
  LayoutGrid,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { BrandLogo } from '../common/BrandLogo';
import { CartDrawer } from './CartDrawer';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useAuth } from '../../context/AuthContext';
import { useCartStore } from '../../store/cartStore';

function isExternalHref(href: string): boolean {
  return href.startsWith('http://') || href.startsWith('https://');
}

function buildWaDigits(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (/^7[01378]\d{7}$/.test(digits)) return `967${digits}`;
  if (/^07[01378]\d{7}$/.test(digits)) return `967${digits.slice(1)}`;
  if (/^05\d{8}$/.test(digits)) return `966${digits.slice(1)}`;
  return digits;
}

export function StoreLayout() {
  const { settings } = useSiteConfig();
  const { user, isPendingApproval } = useAuth();
  const openDrawer = useCartStore((s) => s.openDrawer);
  const totalCount = useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/products?search=${encodeURIComponent(q)}` : '/products');
    setMobileMenuOpen(false);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 text-sm font-semibold px-3.5 py-2 rounded-xl transition-all ${
      isActive
        ? 'bg-olive text-sand-white shadow-xs'
        : 'text-olive-deep/90 hover:bg-sand-white/75 hover:text-olive-deep'
    }`;

  const socialEntries = Object.entries(settings.socialLinks ?? {}).filter(
    ([, url]) => typeof url === 'string' && url.trim().length > 0
  );

  const socialLabels: Record<string, string> = {
    instagram: 'إنستغرام',
    facebook: 'فيسبوك',
    tiktok: 'تيك توك',
    x: 'إكس (X)',
    snapchat: 'سناب شات',
    telegram: 'تيليجرام',
    youtube: 'يوتيوب',
  };

  const accountHref = user
    ? isPendingApproval
      ? '/activate-account'
      : '/account/orders'
    : '/auth';

  const whatsappDigits = settings.contactWhatsappDisplay
    ? buildWaDigits(settings.contactWhatsappDisplay)
    : '';

  const hasContactInfo = Boolean(
    settings.contactPhone ||
      settings.contactWhatsappDisplay ||
      settings.contactEmail ||
      settings.addressAr ||
      settings.workingHoursAr
  );
  const hasPolicies = Boolean(settings.shippingPolicyAr || settings.returnPolicyAr);

  return (
    <div className="flex min-h-screen flex-col">
      {/* Announcement Bar (configured from Admin Settings) */}
      {settings.announcementEnabled && settings.announcementText && (
        <div className="bg-olive-deep text-sand-light text-xs sm:text-[13px] font-medium py-2.5 px-4 text-center border-b border-white/10">
          {settings.announcementLink ? (
            isExternalHref(settings.announcementLink) ? (
              <a
                href={settings.announcementLink}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-sun transition-colors inline-flex items-center justify-center gap-2"
              >
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-sun shrink-0" />
                <span>{settings.announcementText}</span>
              </a>
            ) : (
              <Link
                to={settings.announcementLink}
                className="hover:text-sun transition-colors inline-flex items-center justify-center gap-2"
              >
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-sun shrink-0" />
                <span>{settings.announcementText}</span>
              </Link>
            )
          ) : (
            <span>{settings.announcementText}</span>
          )}
        </div>
      )}

      {/* Sticky Glass Header */}
      <header className="sticky top-0 z-40 border-b border-white/60 bg-sand-light/85 backdrop-blur-xl shadow-[0_6px_24px_-14px_rgba(38,40,24,0.18)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 sm:gap-5 px-4 py-3 sm:px-6">
          {/* Right Zone: Mobile Trigger + Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand-white/80 border border-olive/15 text-olive-deep hover:bg-sand-white lg:hidden cursor-pointer"
              aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link to="/" aria-label={settings.storeNameAr} className="shrink-0">
              <BrandLogo />
            </Link>
          </div>

          {/* Center Zone: Primary Navigation */}
          <nav className="hidden lg:flex items-center gap-1 rounded-2xl bg-sand-white/55 border border-white/70 p-1" aria-label="التنقل الرئيسي">
            <NavLink to="/" end className={navLinkClass}>
              الرئيسية
            </NavLink>
            <NavLink to="/products" className={navLinkClass}>
              المنتجات
            </NavLink>
            <NavLink to="/track-order" className={navLinkClass}>
              تتبع الطلب
            </NavLink>
          </nav>

          {/* Search Bar */}
          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-xs items-center relative">
            <Search className="absolute right-3.5 h-4 w-4 text-olive/65 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن منتج..."
              aria-label="ابحث عن منتج"
              className="w-full rounded-xl border border-olive/18 bg-sand-white/90 py-2.5 pr-10 pl-3.5 text-sm text-ink outline-none placeholder:text-ink-soft/50 focus:border-olive focus:bg-sand-white focus:ring-3 focus:ring-sun/30"
            />
          </form>

          {/* Left Zone: Exchange Rate, Account, Cart */}
          <div className="flex items-center gap-2 shrink-0">
            {settings.showSarEquivalent && (
              <span
                className="hidden xl:inline-flex items-center rounded-xl bg-sand-white/85 border border-olive/15 px-3 py-2 text-[11px] font-semibold text-olive-deep tabular-nums"
                title="سعر الصرف المعتمد"
              >
                1 {settings.secondaryCurrencyLabel} = {settings.exchangeRateYerPerSar} {settings.primaryCurrencyLabel}
              </span>
            )}

            <Link
              to={accountHref}
              className={`flex h-10 items-center gap-2 rounded-xl border px-3 sm:px-3.5 text-sm font-semibold ${
                isPendingApproval
                  ? 'bg-amber-100 border-amber-400/80 text-amber-950 hover:bg-amber-200'
                  : 'bg-sand-white/85 border-olive/15 text-olive-deep hover:bg-sand-white hover:border-olive/35'
              }`}
              title={
                user
                  ? isPendingApproval
                    ? 'حسابك بانتظار التفعيل — اضغط للمتابعة'
                    : user.name
                  : 'تسجيل الدخول'
              }
            >
              <User className="h-4 w-4 text-olive shrink-0" />
              <span className="hidden sm:inline max-w-[110px] truncate">
                {user ? (isPendingApproval ? 'تفعيل الحساب' : user.name.split(' ')[0]) : 'حسابي'}
              </span>
            </Link>

            <button
              type="button"
              onClick={openDrawer}
              className="relative flex h-10 items-center gap-2 rounded-xl px-3.5 sm:px-4 text-sm btn-sun cursor-pointer"
              aria-label="فتح سلة التسوق"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">السلة</span>
              {totalCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-olive-deep px-1.5 text-[11px] font-bold text-sun tabular-nums">
                  {totalCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Editorial Luxury Footer powered by Admin Site Settings */}
      <footer className="mt-20 bg-gradient-to-b from-olive to-olive-dark text-sand-light border-t border-white/10">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-16">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
            {/* Brand & About */}
            <div className="lg:col-span-4 space-y-4">
              <BrandLogo inverted />
              {(settings.footerAboutAr || settings.descriptionAr) && (
                <p className="text-sm leading-relaxed text-sand-light/85 max-w-sm">
                  {settings.footerAboutAr || settings.descriptionAr}
                </p>
              )}
              {socialEntries.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {socialEntries.map(([key, url]) => (
                    <a
                      key={key}
                      href={url!}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-xl bg-white/10 border border-white/10 px-3 py-1.5 text-xs font-semibold text-sand-white hover:bg-sun hover:text-ink-deep hover:border-sun"
                    >
                      {socialLabels[key] ?? key}
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Links */}
            <div className="lg:col-span-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-sun mb-4">روابط سريعة</h3>
              <ul className="space-y-2.5 text-sm text-sand-light/85">
                <li>
                  <Link to="/" className="hover:text-sun transition-colors">
                    الرئيسية
                  </Link>
                </li>
                <li>
                  <Link to="/products" className="hover:text-sun transition-colors">
                    جميع المنتجات
                  </Link>
                </li>
                <li>
                  <Link to="/track-order" className="inline-flex items-center gap-1.5 hover:text-sun transition-colors">
                    <PackageSearch className="h-4 w-4 text-sun/90" />
                    تتبع الطلب
                  </Link>
                </li>
                <li>
                  <Link to={accountHref} className="hover:text-sun transition-colors">
                    {user ? (isPendingApproval ? 'تفعيل الحساب' : 'طلباتي') : 'تسجيل الدخول'}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact Info */}
            {hasContactInfo && (
              <div className="lg:col-span-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-sun mb-4">التواصل</h3>
                <ul className="space-y-3 text-sm text-sand-light/85">
                  {settings.contactPhone && (
                    <li className="flex items-center gap-2.5">
                      <Phone className="h-4 w-4 text-sun shrink-0" />
                      <span dir="ltr" className="tabular-nums">
                        {settings.contactPhone}
                      </span>
                    </li>
                  )}
                  {settings.contactWhatsappDisplay && whatsappDigits && (
                    <li className="flex items-center gap-2.5">
                      <MessageCircle className="h-4 w-4 text-sun shrink-0" />
                      <a
                        href={`https://wa.me/${whatsappDigits}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        dir="ltr"
                        className="hover:text-sun tabular-nums"
                      >
                        {settings.contactWhatsappDisplay}
                      </a>
                    </li>
                  )}
                  {settings.contactEmail && (
                    <li className="flex items-center gap-2.5">
                      <Mail className="h-4 w-4 text-sun shrink-0" />
                      <span className="truncate">{settings.contactEmail}</span>
                    </li>
                  )}
                  {settings.addressAr && (
                    <li className="flex items-start gap-2.5">
                      <MapPin className="h-4 w-4 text-sun shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{settings.addressAr}</span>
                    </li>
                  )}
                  {settings.workingHoursAr && (
                    <li className="flex items-center gap-2.5">
                      <Clock className="h-4 w-4 text-sun shrink-0" />
                      <span>{settings.workingHoursAr}</span>
                    </li>
                  )}
                </ul>
              </div>
            )}

            {/* Policies */}
            {hasPolicies && (
              <div className="lg:col-span-3 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-sun mb-4">السياسات</h3>
                {settings.shippingPolicyAr && (
                  <p className="text-xs leading-relaxed text-sand-light/80">{settings.shippingPolicyAr}</p>
                )}
                {settings.returnPolicyAr && (
                  <p className="text-xs leading-relaxed text-sand-light/80 border-t border-white/15 pt-3">
                    {settings.returnPolicyAr}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="mt-12 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-white/15 pt-6 text-xs text-sand-light/75">
            <p>{settings.copyrightText || `© ${new Date().getFullYear()} ${settings.storeNameAr}`}</p>
            {settings.showSarEquivalent && (
              <p className="rounded-lg bg-white/8 px-3 py-1.5 font-medium tabular-nums">
                1 {settings.secondaryCurrencyLabel} = {settings.exchangeRateYerPerSar} {settings.primaryCurrencyLabel}
              </p>
            )}
          </div>
        </div>
      </footer>

      {/* Mobile RTL Slide-In Side Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-50 bg-olive-deep/45 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 340, damping: 34 }}
              className="fixed inset-y-0 right-0 z-50 flex w-[84vw] max-w-xs flex-col bg-sand-card shadow-2xl border-l border-white/70 lg:hidden"
              role="dialog"
              aria-modal="true"
              aria-label="القائمة الرئيسية"
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-olive/12 bg-sand-white/75 px-5 py-4">
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={settings.storeNameAr}
                  className="shrink-0"
                >
                  <BrandLogo />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-olive/15 bg-sand-white text-olive-deep hover:bg-sand-light cursor-pointer"
                  aria-label="إغلاق القائمة"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Drawer Body */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
                <form onSubmit={handleSearch} className="relative flex items-center">
                  <Search className="absolute right-3.5 h-4 w-4 text-olive/70 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث عن منتج..."
                    aria-label="ابحث عن منتج"
                    className="input-paradise pr-10 py-2.5 text-sm"
                  />
                </form>

                <nav className="flex flex-col gap-1.5" aria-label="قائمة الجوال">
                  {[
                    { to: '/', label: 'الرئيسية', icon: Home, end: true },
                    { to: '/products', label: 'المنتجات', icon: LayoutGrid },
                    { to: '/track-order', label: 'تتبع الطلب', icon: PackageSearch },
                  ].map(({ to, label, icon: Icon, end }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={end}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-bold transition-all ${
                          isActive
                            ? 'bg-olive text-sand-white shadow-xs'
                            : 'text-olive-deep/90 hover:bg-sand-white/85'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{label}</span>
                    </NavLink>
                  ))}

                  <NavLink
                    to="/cart"
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-bold transition-all ${
                        isActive
                          ? 'bg-olive text-sand-white shadow-xs'
                          : 'text-olive-deep/90 hover:bg-sand-white/85'
                      }`
                    }
                  >
                    <ShoppingBag className="h-4 w-4 shrink-0" />
                    <span>سلة التسوق</span>
                    {totalCount > 0 && (
                      <span className="mr-auto rounded-full bg-sun px-2 py-0.5 text-[11px] font-bold text-ink-deep tabular-nums">
                        {totalCount}
                      </span>
                    )}
                  </NavLink>

                  <NavLink
                    to={accountHref}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-bold transition-all ${
                        isActive
                          ? 'bg-olive text-sand-white shadow-xs'
                          : isPendingApproval
                            ? 'bg-amber-100/90 text-amber-950 border border-amber-300/70'
                            : 'text-olive-deep/90 hover:bg-sand-white/85'
                      }`
                    }
                  >
                    <User className="h-4 w-4 shrink-0" />
                    <span className="truncate">
                      {user ? (isPendingApproval ? 'تفعيل الحساب' : user.name) : 'حسابي / تسجيل الدخول'}
                    </span>
                  </NavLink>
                </nav>
              </div>

              {/* Drawer Footer */}
              {(settings.showSarEquivalent || whatsappDigits) && (
                <div className="border-t border-olive/12 bg-sand-white/70 p-4 space-y-2.5">
                  {settings.showSarEquivalent && (
                    <div className="rounded-xl bg-sand-card border border-olive/12 px-3 py-2 text-xs font-semibold text-olive-deep tabular-nums text-center">
                      1 {settings.secondaryCurrencyLabel} = {settings.exchangeRateYerPerSar}{' '}
                      {settings.primaryCurrencyLabel}
                    </div>
                  )}
                  {whatsappDigits && (
                    <a
                      href={`https://wa.me/${whatsappDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2.5 text-xs font-bold text-white shadow-xs"
                    >
                      <MessageCircle className="h-4 w-4" />
                      تواصل عبر واتساب
                    </a>
                  )}
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <CartDrawer />
    </div>
  );
}
