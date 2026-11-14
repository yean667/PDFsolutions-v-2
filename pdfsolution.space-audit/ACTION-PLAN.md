# SEO Action Plan: pdfsolution.space

**Audit Date**: 2026-11-14  
**Target Domain**: [https://www.pdfsolution.space/](https://www.pdfsolution.space/)  
**Overall SEO Health Score**: 66 / 100  
**Business Type**: SaaS / Client-Side Web Utility Application  

---

## 1. Overview & Strategy

PDFSolutions has exceptional product foundations: 30 client-side utilities built on WebAssembly, clean code, fast TTFB (~118ms), A+ security headers, and high-density, slop-free editorial content.

However, organic growth is currently constrained by an architectural blocker: **the Vite single-page application (SPA) rewrite on Vercel serves the homepage canonical tag, title, and shell for all 48 routes in the raw HTML payload**. Solving this single architectural bottleneck will unlock indexation across all 30 tools and 7 blog guides.

---

## 2. Prioritized Implementation Roadmap

### Phase 1: Critical Fixes (Week 1 — Days 1 to 7)

#### 1. Implement Static Site Generation (SSG) / Prerendering for All 48 Routes
- **Priority**: Critical (P0)
- **Effort**: 3 days
- **Dependencies**: None
- **Problem**: When Googlebot, Bingbot, or AI indexers crawl `/merge-pdf` or `/blog/how-to-merge-pdf-files`, they receive raw HTML with `<link rel="canonical" href="https://www.pdfsolution.space/" />` and the homepage title. Search engines interpret this as an instruction to treat subpages as duplicate homepage clones.
- **Implementation**:
  - Add a prerender build script (e.g. `scripts/prerender.ts`) that runs during `npm run build`.
  - For each of the 48 URLs declared in `sitemap.xml`, generate a discrete `dist/<slug>/index.html` file.
  - In each generated file, inject route-accurate `<title>`, `<meta name="description">`, `<link rel="canonical">`, OpenGraph tags, and the static HTML markup for headings and instructions.
- **Falsifiability Check (ACCEPT)**: Run `curl.exe -s https://www.pdfsolution.space/merge-pdf | findstr /i "canonical"` and verify the returned tag is `<link rel="canonical" href="https://www.pdfsolution.space/merge-pdf" />`.
- **Leading Indicator (GROW)**: Google Search Console "Indexed, not submitted in sitemap" and "Duplicate without user-selected canonical" counts drop to 0 within 14 days of re-crawl.

#### 2. Eliminate Soft-404 Vulnerability
- **Priority**: High (P1)
- **Effort**: 1 day
- **Dependencies**: Prerendering setup
- **Problem**: In `vercel.json`, the wildcard rewrite serves `index.html` with HTTP 200 OK for every non-existent URL (e.g. `/unknown-probe-path`).
- **Implementation**:
  - Update `vercel.json` rewrites or add a lightweight Vercel Edge Middleware function that checks incoming paths against `VALID_STATIC_PATHS`.
  - Return a genuine `404 Not Found` response with a dedicated 404 page for unmapped routes.
- **Falsifiability Check (ACCEPT)**: `curl.exe -I https://www.pdfsolution.space/random-non-existent-url` returns `HTTP/1.1 404 Not Found`.

#### 3. Publish `llms.txt` and `Content-Signal`
- **Priority**: High (P1)
- **Effort**: 2 hours
- **Dependencies**: None
- **Problem**: AI search engines (Perplexity, ChatGPT, Claude) lack a token-efficient index of available tools and cannot verify client-side privacy guarantees.
- **Implementation**:
  - Create `public/llms.txt` detailing the 30 tools and WebAssembly offline privacy architecture.
  - Update `public/robots.txt` to include `Content-Signal: search=yes, ai-input=yes, ai-train=yes`.
- **Falsifiability Check (ACCEPT)**: `curl.exe -I https://www.pdfsolution.space/llms.txt` returns `HTTP/1.1 200 OK` with `Content-Type: text/plain`.

---

### Phase 2: High-Impact Improvements (Weeks 2-3 — Days 8 to 21)

#### 4. Route-Level Structured Data (Schema.org)
- **Priority**: High (P1)
- **Effort**: 2 days
- **Dependencies**: Prerendering build script
- **Implementation**:
  - **Tool Pages**: Inject `SoftwareApplication` JSON-LD with `applicationCategory: "UtilitiesApplication"`, `browserRequirements: "Requires WebAssembly"`, and unique `featureList`.
  - **Blog Pages**: Inject `BlogPosting` JSON-LD with `headline`, `datePublished`, `dateModified`, `author: { "@type": "Organization", "name": "PDFSolutions" }`, and `publisher`.
  - **Breadcrumbs**: Inject `BreadcrumbList` on all subpages.
- **Falsifiability Check (ACCEPT)**: Test tool and blog URLs with Google Rich Results Test; 0 syntax errors, valid `SoftwareApplication` and `BlogPosting` detected.

#### 5. Expand Category Hub Content
- **Priority**: High (P1)
- **Effort**: 3 days
- **Dependencies**: None
- **Problem**: `/tools/organize-pdf`, `/tools/convert-pdf`, `/tools/compress-pdf`, and `/tools/edit-pdf` act only as card grids, risking thin-content classifications.
- **Implementation**:
  - Add 350-500 words of technical guidance per category page explaining tool selection, resolution preservation, vector rendering vs rasterization, and offline security.
- **Falsifiability Check (ACCEPT)**: `content_quality.py` on category pages passes with >500 unique words and zero thin-content flags.

#### 6. Speculation Rules & Modern Preload
- **Priority**: Medium (P2)
- **Effort**: 2 hours
- **Dependencies**: None
- **Implementation**:
  - Add `<script type="speculationrules">` to `index.html` prefetching top tool routes (`/merge-pdf`, `/compress-pdf`, `/split-pdf`, `/pdf-to-word`) when the homepage is idle.
  - Add `fetchpriority="high"` to the navbar logo `<img>`.
- **Falsifiability Check (ACCEPT)**: `preload_check.py https://www.pdfsolution.space/` score improves from 50 to 90+.

---

### Phase 3: Content & Authority (Month 2 — Days 22 to 45)

#### 7. Named Author Profiles & Editorial Policy (E-E-A-T)
- **Priority**: Medium (P2)
- **Effort**: 2 days
- **Implementation**:
  - Add an `/about` section or individual author pages highlighting document security engineers and developers.
  - Detail testing methodology and client-side isolation proof.

#### 8. Competitor Comparison Landing Pages
- **Priority**: Medium (P2)
- **Effort**: 4 days
- **Implementation**:
  - Build programmatic comparison landing pages:
    - *"Private PDF Merger: PDFSolutions vs Adobe Acrobat Online"*
    - *"In-Browser PDF Compression vs Cloud Upload Converters"*
  - Target high-intent queries searching for secure, confidential document tools.

#### 9. Dynamic OpenGraph Social Preview Cards
- **Priority**: Medium (P2)
- **Effort**: 2 days
- **Implementation**:
  - Generate 1200x630 cards for each tool and blog guide, replacing the static 28x28 logo on social platforms.

---

### Phase 4: Monitoring & Continuous Iteration (Ongoing)

#### 10. Search Console & Drift Monitoring
- **Priority**: Low (P3)
- **Cadence**: Weekly / Per Release
- **Implementation**:
  - Track indexed URLs in Google Search Console to verify all 48 pages remain indexed.
  - Run `drift_baseline.py` on release branches to catch accidental canonical or title regressions before pushing to production.
