import { Suspense, lazy, useLayoutEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { SiteConfigProvider } from './context/SiteConfigContext';
import { AuthProvider } from './context/AuthContext';
import { StoreLayout } from './components/store/StoreLayout';
import { HomePage } from './pages/store/HomePage';
import { ADMIN_BASE_PATH } from './lib/adminPath';

// Lazy-loaded storefront routes to shrink initial JS bundle
const CatalogPage = lazy(() =>
  import('./pages/store/CatalogPage').then((m) => ({ default: m.CatalogPage }))
);
const ProductDetailPage = lazy(() =>
  import('./pages/store/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const CartPage = lazy(() =>
  import('./pages/store/CartPage').then((m) => ({ default: m.CartPage }))
);
const CheckoutPage = lazy(() =>
  import('./pages/store/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const TrackOrderPage = lazy(() =>
  import('./pages/store/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage }))
);
const AuthPage = lazy(() =>
  import('./pages/store/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const ActivateAccountPage = lazy(() =>
  import('./pages/store/ActivateAccountPage').then((m) => ({ default: m.ActivateAccountPage }))
);
const AccountOrdersPage = lazy(() =>
  import('./pages/store/AccountOrdersPage').then((m) => ({ default: m.AccountOrdersPage }))
);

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

function PageFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 text-center">
      <div className="inline-flex items-center gap-2 rounded-2xl surface-glass px-6 py-3 text-sm font-bold text-olive-deep">
        جاري التحميل...
      </div>
    </div>
  );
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
                <Route
                  path="/products"
                  element={
                    <Suspense fallback={<PageFallback />}>
                      <CatalogPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/category/:slug"
                  element={
                    <Suspense fallback={<PageFallback />}>
                      <CatalogPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/products/:slug"
                  element={
                    <Suspense fallback={<PageFallback />}>
                      <ProductDetailPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/cart"
                  element={
                    <Suspense fallback={<PageFallback />}>
                      <CartPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/checkout"
                  element={
                    <Suspense fallback={<PageFallback />}>
                      <CheckoutPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/track-order"
                  element={
                    <Suspense fallback={<PageFallback />}>
                      <TrackOrderPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/auth"
                  element={
                    <Suspense fallback={<PageFallback />}>
                      <AuthPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/activate-account"
                  element={
                    <Suspense fallback={<PageFallback />}>
                      <ActivateAccountPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/account/orders"
                  element={
                    <Suspense fallback={<PageFallback />}>
                      <AccountOrdersPage />
                    </Suspense>
                  }
                />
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
