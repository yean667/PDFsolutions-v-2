# Performance & Core Web Vitals Specialist Findings: pdfsolution.space

## Target
- **URL**: https://www.pdfsolution.space/
- **Audit Date**: 2026-11-14
- **Category Score**: 82 / 100
- **Weight**: 10%

---

## 1. Executive Summary

PDFSolutions achieves high lab performance metrics due to its serverless Vercel edge deployment and lean asset footprint. The server response time (TTFB) is outstanding (~118ms), and heavy client-side dependencies (WebAssembly binaries, Tesseract OCR language models, and PDF parsing engines) are properly partitioned into dynamic chunks via `lazyWithRetry`.

Core Web Vitals opportunities center around modern browser prefetching, speculative prerendering, and LCP element hints.

---

## 2. Evidence & Audit Data

### Transport & Server Response
- **TTFB (Time to First Byte)**: 118.4 ms (Vercel Edge, Mumbai `bom1`)
- **Protocol**: HTTP/2 with TLS 1.3
- **HTML Document Size**: 19.99 KB (Raw), ~4.6 KB (gzipped)
- **Asset Optimization**:
  - Hashed bundles in `/assets/` have immutable caching headers (`Cache-Control: public, max-age=31536000, immutable`).
  - Font assets in `/fonts/` have 1-year immutable caching.
  - CSS is extracted into a single bundle (`index-DCCv3n0W.css`).

### Preload & Speculation Audit (`preload_check.py`)
- **Score**: 50 / 100
- **Speculation Rules**: Header/Inline block absent.
- **Preload Hints**: 0
- **bfcache Signals**:
  - `Cache-Control: no-store`: False (Eligible for bfcache)
  - `unload` listener: Absent (Safe)
  - `beforeunload` listener: Absent (Safe)
- **LCP Resource Hints**:
  - `fetchpriority="high"` on hero element: Not declared.

---

## 3. Prioritized Findings

### Finding PERF-01: Missing Speculation Rules for High-Intent User Flows
- **Severity**: Medium
- **Evidence**: `preload_check.py` detected 0 speculation rules.
- **Impact**: When a user lands on the homepage with high intent to use a core tool (e.g., Merge, Compress, Split), they incur the full network roundtrip for script chunks upon click.
- **Recommendation**: Add a `<script type="speculationrules">` block to prefetch or prerender the top 5 high-traffic tool bundles when the homepage finishes idle rendering:
```html
<script type="speculationrules">
{
  "prefetch": [
    {
      "source": "list",
      "urls": ["/merge-pdf", "/compress-pdf", "/split-pdf", "/pdf-to-word", "/tools"],
      "eagerness": "moderate"
    }
  ]
}
</script>
```

### Finding PERF-02: Missing `fetchpriority="high"` on Above-the-Fold Brand Assets
- **Severity**: Low
- **Evidence**: In `index.html`, the navbar logo `<img src="/logo.png" ...>` lacks a priority hint.
- **Recommendation**: Add `fetchpriority="high"` to prioritize initial paint of above-the-fold brand elements.

### Finding PERF-03: Edge Compression Algorithm
- **Severity**: Low
- **Evidence**: The Vercel edge returned `Content-Encoding: gzip` rather than Brotli (`br`).
- **Recommendation**: Ensure Vercel project settings or HTTP client requests advertise `br` in `Accept-Encoding` to shave ~15-20% off transfer size.
