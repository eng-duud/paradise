import type {
  AccountStatus,
  AuthUserDTO,
  BannerDTO,
  CategoryDTO,
  OrderStatus,
  ProductDTO,
  PublicSitePayload,
  ReceiptStatus,
  SarRoundingMode,
  SetupChecklistItem,
  ShippingZoneDTO,
  SiteConfigDTO,
  PaymentAccountDTO,
  TelegramPairingCipherDTO,
  VerificationMethod,
} from '@paradise/shared';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '';

export function apiUrl(path: string): string {
  if (!path) return path;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  // Only prefix VITE_API_URL for backend /api routes so frontend public assets stay on the frontend origin.
  if (path === '/api' || path.startsWith('/api/')) {
    return `${API_BASE}${path}`;
  }
  return path;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, message: string, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isFormData = init.body instanceof FormData;
  const headers = new Headers(init.headers);
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'ParadiseClient');
  }
  if (!isFormData && !headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(apiUrl(path), {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const errObj = (data ?? {}) as { error?: string; code?: string; details?: unknown };
    throw new ApiError(
      res.status,
      errObj.error || 'حدث خطأ أثناء الاتصال بالخادم',
      errObj.code || 'REQUEST_FAILED',
      errObj.details
    );
  }

  return data as T;
}

export interface OrderItemDTO {
  id: string;
  productId: string | null;
  variantId: string | null;
  productNameAr: string;
  variantLabelAr: string | null;
  imageUrl: string | null;
  sku: string | null;
  unitPriceYer: number;
  unitPriceSar: number;
  quantity: number;
  lineTotalYer: number;
  lineTotalSar: number;
}

export interface PaymentReceiptDTO {
  id: string;
  status: ReceiptStatus;
  rejectionReason: string;
  senderName: string;
  transferReference: string;
  uploadedAt: string;
  reviewedAt: string | null;
  signedUrl: string | null;
}

export interface OrderStatusHistoryDTO {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string;
  createdAt: string;
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  cityNameSnapshot: string;
  addressDetails: string;
  customerNotes: string;
  subtotalYer: number;
  shippingFeeYer: number;
  totalYer: number;
  exchangeRateSnapshot: number;
  sarRoundingModeSnapshot: SarRoundingMode;
  subtotalSarSnapshot: number;
  shippingFeeSarSnapshot: number;
  totalSarSnapshot: number;
  paymentMethodNameSnapshot: string;
  paymentAccountSnapshot: string;
  paymentCurrencySnapshot: 'YER' | 'SAR';
  stockRestored: boolean;
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItemDTO[];
  receipts: PaymentReceiptDTO[];
  statusHistory: OrderStatusHistoryDTO[];
}

export interface AdminOrdersResponse {
  orders: OrderDTO[];
  statusCounts: {
    total: number;
    byStatus: Record<OrderStatus, number>;
  };
}

export interface DashboardSalesPointDTO {
  date: string;
  label: string;
  revenueYer: number;
  revenueSar: number;
  ordersCount: number;
}

export interface DashboardStatusCountDTO {
  status: OrderStatus;
  count: number;
}

export interface DashboardCategoryRevenueDTO {
  categoryId: string;
  nameAr: string;
  revenueYer: number;
  revenueSar: number;
  unitsSold: number;
}

export interface DashboardTopProductDTO {
  productId: string | null;
  nameAr: string;
  imageUrl: string | null;
  unitsSold: number;
  revenueYer: number;
}

export interface AdminDashboardDTO {
  windowDays?: 7 | 30;
  stats: {
    pendingReviewCount: number;
    retryCount: number;
    totalOrdersCount: number;
    confirmedOrdersCount: number;
    cancelledOrdersCount: number;
    revenueYer: number;
    revenueSar: number;
    averageOrderValueYer: number;
    averageOrderValueSar: number;
    customersCount: number;
    registeredCustomersCount?: number;
    guestBuyersCount?: number;
    pendingUsersCount?: number;
    repeatCustomersCount: number;
    lowStockCount: number;
    activeProductsCount: number;
    categoriesCount: number;
    activeBannersCount: number;
  };
  salesSeries: DashboardSalesPointDTO[];
  ordersByStatus: DashboardStatusCountDTO[];
  revenueByCategory: DashboardCategoryRevenueDTO[];
  topProducts: DashboardTopProductDTO[];
  storageDriver: 'cloudinary' | 'local';
  setupChecklist: SetupChecklistItem[];
  setupProgress: { completed: number; total: number };
  lowStockProducts: ProductDTO[];
  recentOrders: OrderDTO[];
}

export interface AdminCustomerDTO {
  id: string | null;
  name: string;
  phone: string;
  isRegistered: boolean;
  status: AccountStatus | null;
  verificationMethod: VerificationMethod;
  verifiedAt: string | null;
  telegramLinked: boolean;
  telegramUsername: string | null;
  whatsappVerificationCode: string | null;
  ordersCount: number;
  totalSpentYer: number;
  totalSpentSar: number;
  lastOrderAt: string | null;
  createdAt: string | null;
}

export interface AdminCustomersResponse {
  customers: AdminCustomerDTO[];
}

export interface ProductListResponse {
  products: ProductDTO[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface CartValidatedItemDTO {
  productId: string;
  variantId: string | null;
  slug?: string;
  nameAr?: string;
  variantLabelAr?: string | null;
  imageUrl?: string | null;
  isAvailable: boolean;
  unitPriceYer: number;
  unitPriceSar: number;
  maxStock: number;
  reason: string | null;
}

export interface TelegramCampaignDTO {
  id: string;
  type: 'BROADCAST' | 'DIRECT' | string;
  audience: string;
  targetUserId: string | null;
  title: string;
  message: string;
  imageUrl: string | null;
  buttonText: string | null;
  buttonUrl: string | null;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  createdAt: string;
}

export interface TelegramLinkedCustomerDTO {
  id: string;
  name: string;
  phone: string;
  status: string;
  telegramUsername: string | null;
  ordersCount: number;
}

export interface TelegramSettingsDTO {
  telegramAdminChatId: string;
  telegramNotifyCustomerOrders: boolean;
  telegramNotifyAdminNewOrders: boolean;
  telegramNotifyAdminLowStock: boolean;
}

export interface TelegramQuickProductDTO {
  id: string;
  nameAr: string;
  slug: string;
  priceYer: number;
  primaryImageUrl: string | null;
}

export interface TelegramOverviewDTO {
  botConfigured: boolean;
  webhookEnabled: boolean;
  botUsername: string | null;
  envAdminChatIdConfigured: boolean;
  linkedAdminsCount: number;
  migrationRequired: boolean;
  stats: {
    botAllCount: number;
    botVisitorsCount: number;
    blockedCount: number;
    linkedAllCount: number;
    linkedActiveCount: number;
    linkedBuyersCount: number;
    campaignsCount: number;
    totalMessagesSent: number;
  };
  settings: TelegramSettingsDTO;
  linkedCustomers: TelegramLinkedCustomerDTO[];
  quickProducts: TelegramQuickProductDTO[];
  campaigns: TelegramCampaignDTO[];
}

export interface TelegramSendResultDTO {
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  savedToHistory?: boolean;
}

export type {
  AccountStatus,
  AuthUserDTO,
  BannerDTO,
  CategoryDTO,
  ProductDTO,
  PublicSitePayload,
  SarRoundingMode,
  SetupChecklistItem,
  ShippingZoneDTO,
  SiteConfigDTO,
  PaymentAccountDTO,
  TelegramPairingCipherDTO,
  VerificationMethod,
};
