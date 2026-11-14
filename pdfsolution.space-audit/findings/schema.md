# Schema & Structured Data Specialist Findings: pdfsolution.space

## Target
- **URL**: https://www.pdfsolution.space/
- **Audit Date**: 2026-11-14
- **Category Score**: 45 / 100
- **Weight**: 10%

---

## 1. Executive Summary

PDFSolutions includes a valid, clean `WebApplication` schema block in `index.html`. However, structured data implementation is currently static and monolithic:
1. Secondary tool pages do not publish dedicated `SoftwareApplication` / `WebApplication` schema blocks describing their specific input/output formats and features.
2. Blog articles lack `BlogPosting` or `Article` structured data.
3. Top-level site entities (`Organization`, `WebSite`) are missing.
4. Breadcrumb schema (`BreadcrumbList`) is completely absent.

---

## 2. Current Implementation Analysis

### Homepage JSON-LD
```json
{
  "@context": "https://schema.org",
  "@type": "WebApplication",
  "name": "PDFSolutions",
  "url": "https://www.pdfsolution.space/",
  "image": "https://www.pdfsolution.space/logo.png",
  "headline": "Every PDF job, done in your browser.",
  "applicationCategory": "UtilitiesApplication",
  "operatingSystem": "All",
  "offers": {
    "@type": "Offer",
    "price": "0",
    "priceCurrency": "USD"
  },
  "description": "Free, private, in-browser PDF utilities: compress, merge, split, convert, edit, sign, OCR, and organize documents."
}
```
- **Validation**: 100% valid Schema.org syntax; no missing required fields for WebApplication.

---

## 3. Prioritized Findings

### Finding SCHEMA-01: Absence of Per-Tool `SoftwareApplication` Schema
- **Severity**: High
- **Evidence**: On tool pages like `/compress-pdf`, only the root `WebApplication` is delivered.
- **Recommendation**: Deploy specialized JSON-LD for each tool. Example for `/compress-pdf`:
```json
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "PDFSolutions Compress PDF",
  "url": "https://www.pdfsolution.space/compress-pdf",
  "applicationCategory": "UtilitiesApplication",
  "operatingSystem": "All",
  "browserRequirements": "Requires WebAssembly and modern browser",
  "offers": {
    "@type": "Offer",
    "price": "0",
    "priceCurrency": "USD"
  },
  "featureList": [
    "Extreme, recommended, and light compression presets",
    "Real-time file size comparison",
    "Zero file uploads to cloud servers"
  ],
  "description": "Reduce PDF file size in seconds directly inside your browser."
}
```

### Finding SCHEMA-02: Missing `BlogPosting` / `Article` Schema on Blog Articles
- **Severity**: High
- **Evidence**: The 7 published blog articles have zero article-level schema markup.
- **Recommendation**: Inject `BlogPosting` schema on all `/blog/*` articles:
```json
{
  "@context": "https://schema.org",
  "@type": "BlogPosting",
  "mainEntityOfPage": "https://www.pdfsolution.space/blog/how-to-merge-pdf-files",
  "headline": "How to Merge Multiple PDF Files into One Document",
  "description": "Learn how to combine multiple PDF documents into one organized file online for free with zero software installation.",
  "datePublished": "2026-10-28T00:00:00Z",
  "dateModified": "2026-11-02T00:00:00Z",
  "author": {
    "@type": "Organization",
    "name": "PDFSolutions Editorial Team"
  },
  "publisher": {
    "@type": "Organization",
    "name": "PDFSolutions",
    "logo": {
      "@type": "ImageObject",
      "url": "https://www.pdfsolution.space/logo.png"
    }
  }
}
```

### Finding SCHEMA-03: Missing `BreadcrumbList` Schema
- **Severity**: Medium
- **Evidence**: No breadcrumb markup found on any page.
- **Recommendation**: Add standard `BreadcrumbList` schema to all directory, tool, and blog pages.

### Finding SCHEMA-04: Note on Google FAQ Schema Retirement (May 7, 2026)
- **Severity**: Info
- **Notice**: Google officially retired FAQ rich results for all websites globally on May 7, 2026. While each tool contains FAQ content, do not rely on `FAQPage` schema to obtain expandable SERP dropdowns in Google Search. Instead, structure the FAQ content with clean semantic HTML for AI search summaries (Perplexity, ChatGPT, AI Overviews).
