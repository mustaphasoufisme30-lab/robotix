import { useEffect } from 'react';
import type { AppLang } from '../utils/i18n';
import {
  SUPPORTED_SEO_LANGS,
  buildPathForRouteAndLang,
  buildStructuredDataJsonLd,
  getPublicRouteDefinition,
  type PublicRouteId,
} from '../utils/seoConfig';

interface UseSeoMetadataOptions {
  routeId: PublicRouteId | null;
  lang: AppLang;
  isPrivate: boolean;
  isNotFound: boolean;
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function removeHreflangAndJsonLd(): void {
  document.head
    .querySelectorAll('link[rel="alternate"][hreflang]')
    .forEach((node) => node.remove());
  document.getElementById('robotix-jsonld')?.remove();
}

export function useSeoMetadata({
  routeId,
  lang,
  isPrivate,
  isNotFound,
}: UseSeoMetadataOptions): void {
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const origin = window.location.origin;

    if (isPrivate || isNotFound || !routeId) {
      const title = isNotFound
        ? 'Page introuvable (404) | ROBOTIX'
        : 'Espace privé | ROBOTIX';
      const desc = isNotFound
        ? 'La page demandée est introuvable sur la plateforme éducative ROBOTIX.'
        : 'Espace authentifié réservé aux élèves, parents et professeurs de ROBOTIX.';

      document.title = title;
      upsertMetaTag('name', 'description', desc);
      upsertMetaTag('name', 'robots', 'noindex, nofollow, noarchive');
      upsertMetaTag('property', 'og:title', title);
      upsertMetaTag('property', 'og:description', desc);
      document.head.querySelector('link[rel="canonical"]')?.remove();
      removeHreflangAndJsonLd();
      return;
    }

    const def = getPublicRouteDefinition(routeId);
    const meta = def.meta[lang];
    const canonicalUrl = `${origin}${buildPathForRouteAndLang(def.id, lang)}`;
    const ogImageUrl = `${origin}${def.ogImagePath}`;
    const ogLocale = lang === 'ar' ? 'ar_MA' : lang === 'en' ? 'en_US' : 'fr_MA';

    document.title = meta.title;
    upsertMetaTag('name', 'description', meta.description);
    upsertMetaTag('name', 'keywords', meta.keywords);
    upsertMetaTag('name', 'robots', 'index, follow, max-image-preview:large, max-snippet:-1');
    upsertCanonicalLink(canonicalUrl);

    // Refresh hreflang alternates cleanly
    document.head
      .querySelectorAll('link[rel="alternate"][hreflang]')
      .forEach((node) => node.remove());

    for (const altLang of SUPPORTED_SEO_LANGS) {
      const link = document.createElement('link');
      link.setAttribute('rel', 'alternate');
      link.setAttribute('hreflang', altLang);
      link.setAttribute('href', `${origin}${buildPathForRouteAndLang(def.id, altLang)}`);
      document.head.appendChild(link);
    }

    const xDefault = document.createElement('link');
    xDefault.setAttribute('rel', 'alternate');
    xDefault.setAttribute('hreflang', 'x-default');
    xDefault.setAttribute('href', `${origin}${buildPathForRouteAndLang(def.id, 'fr')}`);
    document.head.appendChild(xDefault);

    upsertMetaTag('property', 'og:type', 'website');
    upsertMetaTag('property', 'og:site_name', 'ROBOTIX');
    upsertMetaTag('property', 'og:locale', ogLocale);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('property', 'og:title', meta.ogTitle);
    upsertMetaTag('property', 'og:description', meta.ogDescription);
    upsertMetaTag('property', 'og:image', ogImageUrl);

    upsertMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertMetaTag('name', 'twitter:title', meta.ogTitle);
    upsertMetaTag('name', 'twitter:description', meta.ogDescription);
    upsertMetaTag('name', 'twitter:image', ogImageUrl);

    let jsonLdScript = document.getElementById('robotix-jsonld') as HTMLScriptElement | null;
    if (!jsonLdScript) {
      jsonLdScript = document.createElement('script');
      jsonLdScript.id = 'robotix-jsonld';
      jsonLdScript.type = 'application/ld+json';
      document.head.appendChild(jsonLdScript);
    }
    jsonLdScript.textContent = JSON.stringify(buildStructuredDataJsonLd(def.id, lang, origin));
  }, [routeId, lang, isPrivate, isNotFound]);
}
