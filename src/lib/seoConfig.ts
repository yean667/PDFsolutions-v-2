/**
 * Centralized SEO & Domain Configuration for PDFSolutions.
 * 
 * DOMAIN INTEGRATION INSTRUCTIONS:
 * -------------------------------------------------------------
 * When you purchase and connect your custom domain (e.g. https://pdfsolutions.com):
 * 1. Set VITE_SITE_URL in your hosting environment variables or .env file:
 *    VITE_SITE_URL="https://pdfsolutions.com"
 * 2. That's it! All canonical tags, Open Graph og:url properties, Twitter card tags,
 *    and sitemap generation endpoints will automatically use this permanent URL.
 * -------------------------------------------------------------
 */

const CANONICAL_PRODUCTION_ORIGIN = 'https://www.pdfsolution.space';

function normalizeProductionOrigin(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, '');
  if (/^https?:\/\/(www\.)?pdfsolution\.space$/i.test(trimmed)) {
    return CANONICAL_PRODUCTION_ORIGIN;
  }
  return trimmed;
}

export function getSiteUrl(): string {
  // 1. Explicit Vite environment variable (custom domain)
  const envUrl = typeof import.meta !== 'undefined' && import.meta.env?.VITE_SITE_URL;
  if (envUrl && typeof envUrl === 'string' && envUrl.trim().length > 0) {
    return normalizeProductionOrigin(envUrl);
  }

  // 2. Server-side environment variable (e.g. Cloud Run / Express APP_URL)
  if (typeof process !== 'undefined' && process.env?.APP_URL && !process.env.APP_URL.includes('MY_APP_URL') && !process.env.APP_URL.includes('run.app')) {
    return normalizeProductionOrigin(process.env.APP_URL);
  }

  // 3. Client runtime browser origin (always normalized to https://www.pdfsolution.space)
  if (typeof window !== 'undefined' && window.location?.origin && window.location.origin.includes('pdfsolution.space')) {
    return CANONICAL_PRODUCTION_ORIGIN;
  }

  return CANONICAL_PRODUCTION_ORIGIN;
}

export function getCanonicalUrl(path: string): string {
  const base = getSiteUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!base) return normalizedPath;
  if (normalizedPath === '/') {
    return `${base}/`;
  }
  return `${base}${normalizedPath.replace(/\/+$/, '')}`;
}

export interface SeoMetadataOptions {
  title: string;
  description: string;
  path: string;
  ogType?: 'website' | 'article';
  image?: string;
  articlePublishedTime?: string;
  articleModifiedTime?: string;
  articleAuthor?: string;
  articleSection?: string;
  noIndex?: boolean;
}

/**
 * Dynamically updates document title, meta description, canonical link,
 * and Open Graph / Twitter Card tags in client-side runtime.
 */
export function updateSeoTags(options: SeoMetadataOptions): void {
  if (typeof document === 'undefined') return;

  const {
    title,
    description,
    path,
    ogType = 'website',
    image = '/logo.png',
    articlePublishedTime,
    articleModifiedTime,
    articleAuthor,
    articleSection,
  } = options;

  const canonicalUrl = getCanonicalUrl(path);
  const imageUrl = image.startsWith('http') ? image : `${getSiteUrl()}${image.startsWith('/') ? image : `/${image}`}`;

  // 1. Page Title
  document.title = title;

  // 2. Meta Description
  setMetaTag('name', 'description', description);

  // 3. Canonical Link
  let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.setAttribute('href', canonicalUrl);

  // 4. Open Graph Tags
  setMetaTag('property', 'og:title', title);
  setMetaTag('property', 'og:description', description);
  setMetaTag('property', 'og:url', canonicalUrl);
  setMetaTag('property', 'og:type', ogType);
  setMetaTag('property', 'og:site_name', 'PDFSolutions');
  setMetaTag('property', 'og:image', imageUrl);

  if (ogType === 'article') {
    if (articlePublishedTime) setMetaTag('property', 'article:published_time', articlePublishedTime);
    if (articleModifiedTime) setMetaTag('property', 'article:modified_time', articleModifiedTime);
    if (articleAuthor) setMetaTag('property', 'article:author', articleAuthor);
    if (articleSection) setMetaTag('property', 'article:section', articleSection);
  } else {
    removeMetaTag('property', 'article:published_time');
    removeMetaTag('property', 'article:modified_time');
    removeMetaTag('property', 'article:author');
    removeMetaTag('property', 'article:section');
  }

  // 5. Twitter Card Tags
  setMetaTag('name', 'twitter:card', 'summary_large_image');
  setMetaTag('name', 'twitter:title', title);
  setMetaTag('name', 'twitter:description', description);
  setMetaTag('name', 'twitter:image', imageUrl);

  // 6. Robots directive for 404 or non-indexable pages
  if (options.noIndex) {
    setMetaTag('name', 'robots', 'noindex, follow');
  } else {
    removeMetaTag('name', 'robots');
  }
}

function setMetaTag(attrName: 'name' | 'property', attrValue: string, content: string): void {
  let element = document.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attrName, attrValue);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function removeMetaTag(attrName: 'name' | 'property', attrValue: string): void {
  const element = document.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (element) {
    element.remove();
  }
}
