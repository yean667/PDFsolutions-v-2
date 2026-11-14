# Technical SEO Specialist Findings: pdfsolution.space

## Target
- **URL**: https://www.pdfsolution.space/
- **Audit Date**: 2026-11-14
- **Category Score**: 62 / 100
- **Weight**: 22%

---

## 1. Executive Summary

PDFSolutions demonstrates excellent edge performance and transport security: it achieves an A+ TLS grade, strictly enforces HSTS with preload directives, configures HTTP-to-HTTPS permanent redirects, and hosts assets on a globally fast CDN.

However, the architecture suffers from a **Critical SPA Indexation Hazard**:
Because Vite outputs a single static `index.html` and Vercel applies a blanket wildcard rewrite (`"source": "/((?!api/|_vercel/|assets/|fonts/|.*\\.[a-zA-Z0-9]+$).*)", "destination": "/index.html"`), the server delivers identical raw HTML for all 48 routes. Every single tool (`/merge-pdf`, `/compress-pdf`) and blog post receives a raw `<link rel="canonical" href="https://www.pdfsolution.space/" />` pointing directly back to the homepage. This leads search crawlers and AI indexers to view subpages as duplicate homepage clones. Furthermore, all non-existent URLs return HTTP 200 OK, creating a soft-404 vulnerability.

---

## 2. Evidence & Audit Data

### Transport & Security
- **Protocol**: HTTP/2, TLS 1.3 (`TLS_AES_128_GCM_SHA256`)
- **Certificate**: Let's Encrypt (valid for `*.pdfsolution.space` and `pdfsolution.space`, expires in 78 days)
- **HSTS**: `max-age=31536000; includeSubDomains; preload` (Preload compliant)
- **Security Headers**:
  - `X-Content-Type-Options: nosniff` (Active)
  - `X-Frame-Options: SAMEORIGIN` (Active)
  - `Referrer-Policy: strict-origin-when-cross-origin` (Active)
  - `Permissions-Policy: camera=(self), microphone=(), geolocation=()` (Active)
  - `Content-Security-Policy`: Present (`script-src` includes `'unsafe-inline'` and `'unsafe-eval'`)
- **TTFB**: ~118.4 ms (Vercel Mumbai PoP `bom1`)

### Crawlability & Canonicalization
- **Robots.txt**: Accessible at `https://www.pdfsolution.space/robots.txt` (HTTP 200)
  - Allows `/`, `/assets/`, `/fonts/`, `/logo.png`, `/favicon.ico`
  - References sitemap: `https://www.pdfsolution.space/sitemap.xml`
- **Sitemap**: Valid XML with 48 URLs (1 homepage, 5 directories/categories, 30 tools, 1 blog index, 7 blog articles, 4 static pages)
  - Issue: All `<lastmod>` values are hardcoded to `2026-11-06`.

### The SPA Routing Collision Test
Direct server probing (`test_raw_head.py`) proves:
```
URL: https://www.pdfsolution.space/merge-pdf
  HTTP Status: 200
  Title: PDFSolutions — Fast, private PDF tools in your browser
  Canonical: https://www.pdfsolution.space/
  OG URL: https://www.pdfsolution.space/

URL: https://www.pdfsolution.space/blog/how-to-merge-pdf-files
  HTTP Status: 200
  Title: PDFSolutions — Fast, private PDF tools in your browser
  Canonical: https://www.pdfsolution.space/
  OG URL: https://www.pdfsolution.space/

URL: https://www.pdfsolution.space/claude-seo-404-probe-cd973809
  HTTP Status: 200 (Soft 404)
  Canonical: https://www.pdfsolution.space/
```

---

## 3. Prioritized Technical Findings

### Finding TECH-01: Universal SPA Rewrite Leads to Homepage Canonical Collision on All Subpages
- **Severity**: Critical
- **Evidence**: `test_raw_head.py` verified that fetching `/merge-pdf`, `/compress-pdf`, or any blog URL outputs `<link rel="canonical" href="https://www.pdfsolution.space/" />` in the initial server response.
- **Root Cause**: Vite builds a single `dist/index.html` with static tags. Client-side script `updateSeoTags()` in `src/lib/seoConfig.ts` runs only after JavaScript execution in the browser.
- **Impact**: Googlebot, Bingbot, and AI fetchers treat the canonical tag as an authoritative directive to ignore the subpage URL in favor of the homepage, blocking individual tool ranking.
- **Recommendation**: Implement static pre-rendering (SSG) at build time via a build script (e.g. generating individual `dist/merge-pdf/index.html` files with exact `<title>`, `<meta description>`, and `<link rel="canonical" href="https://www.pdfsolution.space/merge-pdf" />`), or utilize a lightweight Edge Function / Serverless handler on Vercel to inject route-specific head tags before streaming.

### Finding TECH-02: Soft 404 Returned for Non-Existent Routes
- **Severity**: High
- **Evidence**: Probing `https://www.pdfsolution.space/claude-seo-404-probe-cd973809` returned `HTTP 200 OK` with 19,992 bytes of HTML.
- **Root Cause**: `vercel.json` rewrites all non-asset paths to `/index.html`. While `server.ts` has `isValidAppRoute()`, `server.ts` does not execute on Vercel's static edge hosting.
- **Impact**: Search engines waste crawl budget, index duplicate garbage paths, and flag the site for soft-404 penalties.
- **Recommendation**: Create an explicit list of valid routes in `vercel.json` or deploy an Edge Middleware / 404 handler that validates the route and issues a genuine `404 Not Found` status for unmapped paths.

### Finding TECH-03: Lack of Route-Specific Pre-rendered Primary Content
- **Severity**: High
- **Evidence**: `index.html` contains an inline `#initial-seo-shell` that renders homepage hero text and tool cards. When visiting `/merge-pdf`, the shell is hidden via client-side JS (`s.style.display = 'none'`), leaving zero server-rendered content for crawlers that do not execute client JS.
- **Impact**: AI search engines and fast crawlers index blank content or homepage content for deep tool pages.
- **Recommendation**: Generate discrete HTML files for each of the 30 tools and 7 blog posts during `npm run build`, baking the H1, features, and FAQ content directly into the static HTML.

### Finding TECH-04: Static Sitemap `<lastmod>` Stamps
- **Severity**: Low
- **Evidence**: `public/sitemap.xml` has static `<lastmod>2026-11-06</lastmod>` for all 48 entries.
- **Recommendation**: Automate sitemap generation during build so `<lastmod>` accurately reflects git commit dates or release dates.
