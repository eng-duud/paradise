import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Settings,
  ShoppingCart,
  Users,
  Package,
  FolderTree,
  Image as ImageIcon,
  ExternalLink,
  LogOut,
  Menu,
  X,
  Plus,
  ShieldCheck,
  ChevronLeft,
  Send,
} from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { adminPath } from '../../lib/adminPath';

interface NavGroup {
  title: string;
  items: {
    to: string;
    label: string;
    icon: typeof LayoutDashboard;
    end?: boolean;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'الرئيسية',
    items: [
      { to: adminPath(), label: 'نظرة عامة', icon: LayoutDashboard, end: true },
    ],
  },
  {
    title: 'المبيعات والعملاء',
    items: [
      { to: adminPath('orders'), label: 'الطلبات والإيصالات', icon: ShoppingCart },
      { to: adminPath('customers'), label: 'العملاء والتوثيق', icon: Users },
      { to: adminPath('telegram'), label: 'رسائل وبث تيليجرام', icon: Send },
    ],
  },
  {
    title: 'الكتالوج والمحتوى',
    items: [
      { to: adminPath('products'), label: 'المنتجات والمخزون', icon: Package },
      { to: adminPath('categories'), label: 'الأقسام', icon: FolderTree },
      { to: adminPath('banners'), label: 'البانرات والعروض', icon: ImageIcon },
    ],
  },
  {
    title: 'النظام',
    items: [
      { to: adminPath('settings'), label: 'تهيئة الموقع', icon: Settings },
    ],
  },
];

function getRouteMeta(pathname: string): { section: string; title: string } {
  const base = adminPath().replace(/\/+$/, '');
  const rel = pathname.startsWith(base) ? pathname.slice(base.length).replace(/^\/+/, '') : '';

  if (!rel) return { section: 'لوحة التحكم', title: 'نظرة عامة' };
  if (rel === 'orders') return { section: 'المبيعات والعملاء', title: 'الطلبات والإيصالات' };
  if (rel.startsWith('orders/')) return { section: 'الطلبات والإيصالات', title: 'تفاصيل الطلب' };
  if (rel.startsWith('customers')) return { section: 'المبيعات والعملاء', title: 'العملاء والتوثيق' };
  if (rel.startsWith('telegram')) return { section: 'المبيعات والعملاء', title: 'رسائل وبث تيليجرام' };
  if (rel === 'products') return { section: 'الكتالوج والمحتوى', title: 'المنتجات والمخزون' };
  if (rel === 'products/new') return { section: 'المنتجات والمخزون', title: 'إضافة منتج جديد' };
  if (rel.startsWith('products/')) return { section: 'الكتالوج والمحتوى', title: 'تعديل المنتج' };
  if (rel.startsWith('categories')) return { section: 'الكتالوج والمحتوى', title: 'الأقسام' };
  if (rel.startsWith('banners')) return { section: 'الكتالوج والمحتوى', title: 'البانرات والعروض' };
  if (rel.startsWith('settings')) return { section: 'النظام', title: 'تهيئة الموقع' };
  return { section: 'لوحة التحكم', title: 'الإدارة' };
}

function getInitials(name?: string | null): string {
  if (!name) return 'م';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'م';
  if (parts.length === 1) return parts[0].slice(0, 1);
  return `${parts[0].slice(0, 1)}${parts[1].slice(0, 1)}`;
}

export function AdminLayout() {
  const { user, isAdmin, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="surface-glass rounded-3xl px-8 py-6 flex items-center gap-3 text-sm font-bold text-olive-deep">
          <span className="h-2.5 w-2.5 rounded-full bg-olive animate-pulse" />
          جاري التحقق من صلاحيات الإدارة...
        </div>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="surface-plinth max-w-md w-full rounded-[2rem] p-8 text-center space-y-5">
          <div className="flex justify-center">
            <BrandLogo />
          </div>
          <div className="space-y-1.5">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-olive/10 text-olive">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h1 className="text-xl font-bold text-olive-deep">دخول الإدارة</h1>
            <p className="text-xs text-ink-soft">
              يرجى تسجيل الدخول بحساب إداري مصرّح للوصول إلى لوحة التحكم.
            </p>
          </div>
          <div className="flex justify-center gap-3 pt-1">
            <Link
              to={`/auth?redirect=${encodeURIComponent(adminPath())}`}
              className="rounded-xl px-5 py-2.5 text-sm btn-sun"
            >
              تسجيل الدخول
            </Link>
            <Link to="/" className="rounded-xl px-5 py-2.5 text-sm btn-outline-olive">
              المتجر
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const routeMeta = getRouteMeta(location.pathname);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
      isActive
        ? 'bg-sun text-ink-deep shadow-sm'
        : 'text-sand-light/85 hover:bg-white/10 hover:text-sand-white'
    }`;

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-gradient-to-b from-olive via-olive to-olive-dark text-sand-white">
      {/* Top Brand & Nav */}
      <div className="flex-1 overflow-y-auto px-4 pt-5 pb-4 space-y-6">
        <div className="flex items-center justify-between gap-2 px-1">
          <Link
            to={adminPath()}
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5 min-w-0"
          >
            <BrandLogo inverted />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="إغلاق القائمة"
            className="lg:hidden rounded-xl p-2 text-sand-light/90 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="التنقل الإداري" className="space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1.5">
              <div className="px-3 text-[11px] font-bold tracking-wide text-sand-light/55">
                {group.title}
              </div>
              <div className="space-y-1">
                {group.items.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    onClick={() => setSidebarOpen(false)}
                    className={linkClass}
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute -right-4 top-2 bottom-2 w-1 rounded-l-full bg-sun"
                          />
                        )}
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-ink-deep' : 'text-sand-light/70 group-hover:text-sun'
                          }`}
                        />
                        <span className="truncate">{label}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Profile & Actions */}
      <div className="border-t border-white/12 bg-olive-deep/25 p-4 space-y-2.5">
        <div className="flex items-center gap-3 rounded-xl bg-white/8 px-3 py-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sun text-xs font-bold text-ink-deep shadow-xs">
            {getInitials(user.name)}
          </span>
          <div className="min-w-0 flex-1 text-xs">
            <div className="font-bold text-sand-white truncate">{user.name}</div>
            <div dir="ltr" className="text-[11px] text-sand-light/75 text-right tabular-nums truncate">
              {user.phone}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Link
            to="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-white/8 px-3 py-2 text-xs font-semibold text-sand-light hover:bg-white/15 hover:text-sand-white"
          >
            <ExternalLink className="h-3.5 w-3.5 text-sun shrink-0" />
            <span>المتجر</span>
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span>خروج</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-sand-soft/65">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-72 shrink-0 sticky top-0 h-screen shadow-float z-20 border-l border-olive-deep/15">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="القائمة الإدارية">
          <div className="w-72 max-w-[85vw] h-full shadow-float">{sidebarContent}</div>
          <button
            type="button"
            aria-label="إغلاق القائمة"
            className="flex-1 bg-olive-deep/55 backdrop-blur-xs cursor-default"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Unified Top Context Bar */}
        <header className="sticky top-0 z-30 border-b border-olive/12 bg-sand-card/88 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-olive text-sun shadow-xs cursor-pointer"
                aria-label="فتح القائمة"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-soft">
                  <Link to={adminPath()} className="hover:text-olive transition-colors">
                    الإدارة
                  </Link>
                  <ChevronLeft className="h-3 w-3 text-olive/50 shrink-0" />
                  <span className="truncate">{routeMeta.section}</span>
                </div>
                <div className="text-sm sm:text-base font-bold text-olive-deep truncate">
                  {routeMeta.title}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                to={adminPath('products/new')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs btn-sun"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>منتج جديد</span>
              </Link>
              <Link
                to={adminPath('orders')}
                className="hidden md:inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs btn-outline-olive"
              >
                <ShoppingCart className="h-3.5 w-3.5 text-olive" />
                <span>الطلبات</span>
              </Link>
              <Link
                to="/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-olive-deep bg-sand-white/85 border border-olive/18 hover:border-olive"
              >
                <ExternalLink className="h-3.5 w-3.5 text-olive" />
                <span className="hidden sm:inline">معاينة المتجر</span>
                <span className="sm:hidden">المتجر</span>
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
