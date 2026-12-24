import { useState } from 'react';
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

        {/* Animated Mobile Menu */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-olive/12 bg-sand-card/98 backdrop-blur-xl lg:hidden"
            >
              <div className="px-4 py-4 space-y-4">
                <form onSubmit={handleSearch} className="relative flex items-center">
                  <Search className="absolute right-3.5 h-4 w-4 text-olive/70 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث عن منتج..."
                    className="input-paradise pr-10 py-2.5 text-sm"
                  />
                </form>

                <nav className="grid grid-cols-1 gap-1.5" aria-label="قائمة الجوال">
                  <NavLink to="/" end onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
                    <Home className="h-4 w-4" />
                    الرئيسية
                  </NavLink>
                  <NavLink to="/products" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
                    <LayoutGrid className="h-4 w-4" />
                    المنتجات
                  </NavLink>
                  <NavLink to="/track-order" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
                    <PackageSearch className="h-4 w-4" />
                    تتبع الطلب
                  </NavLink>
                  <NavLink to="/cart" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
                    <ShoppingBag className="h-4 w-4" />
                    سلة التسوق
                    {totalCount > 0 && (
                      <span className="mr-auto rounded-full bg-sun px-2 py-0.5 text-[11px] font-bold text-ink-deep tabular-nums">
                        {totalCount}
                      </span>
                    )}
                  </NavLink>
                </nav>

                {settings.showSarEquivalent && (
                  <div className="rounded-xl bg-sand-white/80 border border-olive/12 px-3.5 py-2 text-xs font-semibold text-olive-deep tabular-nums text-center">
                    سعر الصرف المعتمد: 1 {settings.secondaryCurrencyLabel} = {settings.exchangeRateYerPerSar}{' '}
                    {settings.primaryCurrencyLabel}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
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

      <CartDrawer />
    </div>
  );
}
