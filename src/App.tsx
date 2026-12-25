import { Suspense, lazy, useLayoutEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { SiteConfigProvider } from './context/SiteConfigContext';
import { AuthProvider } from './context/AuthContext';
import { StoreLayout } from './components/store/StoreLayout';
import { HomePage } from './pages/store/HomePage';
import { CatalogPage } from './pages/store/CatalogPage';
import { ProductDetailPage } from './pages/store/ProductDetailPage';
import { CartPage } from './pages/store/CartPage';
import { CheckoutPage } from './pages/store/CheckoutPage';
import { TrackOrderPage } from './pages/store/TrackOrderPage';
import { AuthPage } from './pages/store/AuthPage';
import { ActivateAccountPage } from './pages/store/ActivateAccountPage';
import { AccountOrdersPage } from './pages/store/AccountOrdersPage';
import { ADMIN_BASE_PATH } from './lib/adminPath';

// Lazy-loaded standalone Invoice page
const OrderInvoicePage = lazy(() =>
  import('./pages/common/OrderInvoicePage').then((m) => ({ default: m.OrderInvoicePage }))
);

// Lazy-loaded Admin bundle so shoppers never download admin code
const AdminLayout = lazy(() =>
  import('./components/admin/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminOrdersPage = lazy(() =>
  import('./pages/admin/AdminOrdersPage').then((m) => ({ default: m.AdminOrdersPage }))
);
const AdminOrderDetailPage = lazy(() =>
  import('./pages/admin/AdminOrderDetailPage').then((m) => ({ default: m.AdminOrderDetailPage }))
);
const AdminCustomersPage = lazy(() =>
  import('./pages/admin/AdminCustomersPage').then((m) => ({ default: m.AdminCustomersPage }))
);
const AdminProductsPage = lazy(() =>
  import('./pages/admin/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage }))
);
const AdminProductFormPage = lazy(() =>
  import('./pages/admin/AdminProductFormPage').then((m) => ({ default: m.AdminProductFormPage }))
);
const AdminCategoriesPage = lazy(() =>
  import('./pages/admin/AdminCategoriesPage').then((m) => ({ default: m.AdminCategoriesPage }))
);
const AdminBannersPage = lazy(() =>
  import('./pages/admin/AdminBannersPage').then((m) => ({ default: m.AdminBannersPage }))
);
const AdminSettingsPage = lazy(() =>
  import('./pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage }))
);
const AdminTelegramPage = lazy(() =>
  import('./pages/admin/AdminTelegramPage').then((m) => ({ default: m.AdminTelegramPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function AdminFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-sand-soft">
      <div className="surface-glass rounded-2xl px-8 py-6 text-sm font-bold text-olive-deep">
        جاري التحميل...
      </div>
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="flex min-h-[65vh] items-center justify-center px-4">
      <div className="surface-plinth max-w-sm w-full rounded-[2rem] p-8 text-center space-y-4">
        <div className="font-latin text-5xl font-extrabold text-olive-deep tabular-nums">404</div>
        <h1 className="text-lg font-bold text-olive-deep">الصفحة غير موجودة</h1>
        <Link to="/" className="inline-flex rounded-xl px-6 py-2.5 text-sm btn-sun">
          الرئيسية
        </Link>
      </div>
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    const html = document.documentElement;
    const prevScrollBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    html.scrollTop = 0;
    document.body.scrollTop = 0;
    html.style.scrollBehavior = prevScrollBehavior;
  }, [pathname]);

  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SiteConfigProvider>
        <AuthProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Routes>
              {/* Public Storefront */}
              <Route element={<StoreLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/products" element={<CatalogPage />} />
                <Route path="/products/:slug" element={<ProductDetailPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/track-order" element={<TrackOrderPage />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/activate-account" element={<ActivateAccountPage />} />
                <Route path="/account/orders" element={<AccountOrdersPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>

              {/* Standalone Printable Invoice */}
              <Route
                path="/orders/:orderNumber/invoice"
                element={
                  <Suspense fallback={<AdminFallback />}>
                    <OrderInvoicePage />
                  </Suspense>
                }
              />

              {/* Secret Admin Dashboard — mounted strictly at VITE_ADMIN_PATH */}
              {ADMIN_BASE_PATH && (
                <Route
                  path={ADMIN_BASE_PATH}
                  element={
                    <Suspense fallback={<AdminFallback />}>
                      <AdminLayout />
                    </Suspense>
                  }
                >
                  <Route index element={<AdminDashboardPage />} />
                  <Route path="orders" element={<AdminOrdersPage />} />
                  <Route path="orders/:id" element={<AdminOrderDetailPage />} />
                  <Route path="customers" element={<AdminCustomersPage />} />
                  <Route path="telegram" element={<AdminTelegramPage />} />
                  <Route path="products" element={<AdminProductsPage />} />
                  <Route path="products/:id" element={<AdminProductFormPage />} />
                  <Route path="categories" element={<AdminCategoriesPage />} />
                  <Route path="banners" element={<AdminBannersPage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                </Route>
              )}
            </Routes>
          </BrowserRouter>
          <Toaster
            position="top-center"
            dir="rtl"
            richColors
            toastOptions={{
              style: {
                fontFamily: '"IBM Plex Sans Arabic", sans-serif',
              },
            }}
          />
        </AuthProvider>
      </SiteConfigProvider>
    </QueryClientProvider>
  );
}
