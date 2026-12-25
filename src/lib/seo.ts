import { useEffect } from 'react';
import { apiUrl } from './api';

export interface PageSeoOptions {
  title: string;
  description: string;
  canonicalPath: string;
  ogType?: 'website' | 'product';
  ogImage?: string | null;
  ogImageAlt?: string;
  noIndex?: boolean;
  jsonLd?: Record<string, unknown> | null;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(data: Record<string, unknown> | null | undefined) {
  const id = 'paradise-jsonld';
  let script = document.getElementById(id) as HTMLScriptElement | null;
  if (!data) {
    script?.remove();
    return;
  }
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function usePageSeo({
  title,
  description,
  canonicalPath,
  ogType = 'website',
  ogImage,
  ogImageAlt,
  noIndex = false,
  jsonLd,
}: PageSeoOptions) {
  const jsonLdSerialized = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const origin = window.location.origin;
    const canonicalUrl = canonicalPath.startsWith('http')
      ? canonicalPath
      : `${origin}${canonicalPath.startsWith('/') ? '' : '/'}${canonicalPath}`;

    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta(
      'name',
      'robots',
      noIndex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    upsertCanonical(canonicalUrl);

    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);

    if (ogImage) {
      const absImg = apiUrl(ogImage);
      upsertMeta('property', 'og:image', absImg);
      upsertMeta('property', 'og:image:secure_url', absImg);
      upsertMeta('name', 'twitter:image', absImg);
      if (ogImageAlt) {
        upsertMeta('property', 'og:image:alt', ogImageAlt);
      }
    }

    if (jsonLdSerialized) {
      try {
        upsertJsonLd(JSON.parse(jsonLdSerialized) as Record<string, unknown>);
      } catch {
        upsertJsonLd(null);
      }
    } else if (noIndex) {
      upsertJsonLd(null);
    }
  }, [title, description, canonicalPath, ogType, ogImage, ogImageAlt, noIndex, jsonLdSerialized]);
}
