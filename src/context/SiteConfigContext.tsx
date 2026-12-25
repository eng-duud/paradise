import React, { createContext, useContext, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  convertYerToSar,
  formatSar,
  formatYer,
  type PaymentAccountDTO,
  type PublicSitePayload,
  type SarRoundingMode,
  type ShippingZoneDTO,
  type SiteConfigDTO,
} from '@paradise/shared';
import { apiFetch, apiUrl } from '../lib/api';

const DEFAULT_SETTINGS: SiteConfigDTO = {
  id: 1,
  storeNameAr: 'بارادايس',
  storeNameEn: 'Paradise',
  taglineAr: '',
  descriptionAr: '',
  logoUrl: null,
  faviconUrl: null,
  ogImageUrl: null,
  announcementEnabled: false,
  announcementText: '',
  announcementLink: null,
  contactPhone: '',
  contactWhatsappDisplay: '',
  contactEmail: '',
  addressAr: '',
  workingHoursAr: '',
  socialLinks: {},
  footerAboutAr: '',
  copyrightText: '© بارادايس',
  shippingPolicyAr: '',
  returnPolicyAr: '',
  exchangeRateYerPerSar: 140,
  sarRoundingMode: 'CEIL_INT',
  showSarEquivalent: true,
  primaryCurrencyLabel: 'ر.ي',
  secondaryCurrencyLabel: 'ر.س',
  freeShippingThresholdYer: null,
  seoTitle: 'بارادايس | Paradise',
  seoDescription: '',
  heroBadgeAr: '',
  heroTitleAr: 'بارادايس',
  heroSubtitleAr: '',
  heroCtaTextAr: 'تسوق الآن',
  heroCtaLink: '/products',
  updatedAt: new Date().toISOString(),
};

interface SiteConfigContextValue {
  settings: SiteConfigDTO;
  shippingZones: ShippingZoneDTO[];
  paymentAccounts: PaymentAccountDTO[];
  isLoading: boolean;
  refetchSite: () => Promise<void>;
  toSar: (amountYer: number) => number;
  fmtYer: (amountYer: number) => string;
  fmtSar: (amountSar: number, roundingModeOverride?: SarRoundingMode) => string;
  fmtYerAsSar: (amountYer: number) => string;
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let meta = document.querySelector(`meta[${attr}="${key}"]`);
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(attr, key);
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', content);
}

const SiteConfigContext = createContext<SiteConfigContextValue | null>(null);

export function SiteConfigProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery<PublicSitePayload>({
    queryKey: ['site-config'],
    queryFn: () => apiFetch<PublicSitePayload>('/api/site'),
    staleTime: 30_000,
  });

  const settings = data?.settings ?? DEFAULT_SETTINGS;
  const shippingZones = data?.shippingZones ?? [];
  const paymentAccounts = data?.paymentAccounts ?? [];

  // Keep document title, meta description, OpenGraph/Twitter tags, and favicon synced live with Admin Settings
  useEffect(() => {
    if (!data?.settings) return;
    const title = settings.seoTitle || `${settings.storeNameAr} | ${settings.storeNameEn}`;
    const desc = settings.seoDescription || settings.descriptionAr || settings.taglineAr || settings.storeNameAr;
    document.title = title;

    upsertMetaTag('name', 'description', desc);
    upsertMetaTag('property', 'og:site_name', settings.storeNameAr);
    upsertMetaTag('property', 'og:title', title);
    upsertMetaTag('property', 'og:description', desc);
    upsertMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertMetaTag('name', 'twitter:title', title);
    upsertMetaTag('name', 'twitter:description', desc);

    const ogImg = settings.ogImageUrl || settings.logoUrl;
    if (ogImg) {
      const absOg = apiUrl(ogImg);
      upsertMetaTag('property', 'og:image', absOg);
      upsertMetaTag('property', 'og:image:secure_url', absOg);
      upsertMetaTag('name', 'twitter:image', absOg);
    }

    if (settings.faviconUrl) {
      const favHref = apiUrl(settings.faviconUrl);
      let link = document.querySelector('link[rel="icon"]');
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'icon');
        document.head.appendChild(link);
      }
      link.removeAttribute('type');
      link.setAttribute('href', favHref);

      let apple = document.querySelector('link[rel="apple-touch-icon"]');
      if (!apple) {
        apple = document.createElement('link');
        apple.setAttribute('rel', 'apple-touch-icon');
        document.head.appendChild(apple);
      }
      apple.setAttribute('href', favHref);
    }
  }, [
    data?.settings,
    settings.seoTitle,
    settings.seoDescription,
    settings.storeNameAr,
    settings.storeNameEn,
    settings.descriptionAr,
    settings.taglineAr,
    settings.faviconUrl,
    settings.ogImageUrl,
    settings.logoUrl,
  ]);

  const toSar = (amountYer: number) =>
    convertYerToSar(amountYer, settings.exchangeRateYerPerSar, settings.sarRoundingMode);

  const fmtYer = (amountYer: number) => formatYer(amountYer, settings.primaryCurrencyLabel);
  const fmtSar = (amountSar: number, roundingModeOverride?: SarRoundingMode) =>
    formatSar(
      amountSar,
      settings.secondaryCurrencyLabel,
      roundingModeOverride ?? settings.sarRoundingMode
    );
  const fmtYerAsSar = (amountYer: number) => fmtSar(toSar(amountYer));

  const refetchSite = async () => {
    await queryClient.invalidateQueries({ queryKey: ['site-config'] });
  };

  return (
    <SiteConfigContext.Provider
      value={{
        settings,
        shippingZones,
        paymentAccounts,
        isLoading,
        refetchSite,
        toSar,
        fmtYer,
        fmtSar,
        fmtYerAsSar,
      }}
    >
      {children}
    </SiteConfigContext.Provider>
  );
}

export function useSiteConfig(): SiteConfigContextValue {
  const ctx = useContext(SiteConfigContext);
  if (!ctx) throw new Error('useSiteConfig must be used inside SiteConfigProvider');
  return ctx;
}
