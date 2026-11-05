# PDF Solution Space 📄🔒

[![Production Website](https://img.shields.io/badge/Production-pdfsolution.space-2563eb?style=flat&logo=safari)](https://www.pdfsolution.space)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat&logo=typescript)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19.0-61dafb?style=flat&logo=react)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8.3-646cff?style=flat&logo=vite)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-v4.0-38bdf8?style=flat&logo=tailwindcss)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

**PDF Solution Space** is a zero-server-upload, privacy-first PDF utility platform providing 29 fast, browser-based tools for organizing, converting, optimizing, editing, and securing documents. All document parsing, rendering, and manipulation executes entirely client-side via WebAssembly, Web Workers, and HTML5 Canvas.

---

## 📑 Table of Contents

- [Key Capabilities & Tool Catalog](#-key-capabilities--tool-catalog)
- [Architecture & Tech Stack](#-architecture--tech-stack)
- [Security & Privacy Model](#-security--privacy-model)
- [Repository Structure](#-repository-structure)
- [Local Development Guide](#-local-development-guide)
- [Testing & Quality Assurance](#-testing--quality-assurance)
- [Production Deployment](#-production-deployment)
  - [Vercel](#1-vercel)
  - [Netlify / Cloudflare Pages](#2-netlify--cloudflare-pages)
  - [Docker / Express Node Server](#3-docker--express-node-server)
- [SEO & Discoverability](#-seo--discoverability)

---

## 🛠 Key Capabilities & Tool Catalog

PDF Solution Space offers 29 dedicated client-side tools across 4 categories:

| Category | Tools | Capabilities |
| :--- | :--- | :--- |
| **Organize** | `Merge`, `Split`, `Organize`, `Rotate`, `Crop` | Drag-and-drop page reordering, multi-angle rotation, visual crop boundaries, and document merging. |
| **Convert** | `PDF to Word`, `PDF to Excel`, `PDF to PowerPoint`, `Word to PDF`, `Excel to PDF`, `PowerPoint to PDF`, `PDF to JPG`, `JPG to PDF`, `HTML to PDF`, `PDF to Markdown` | Vector-preserving bi-directional Office & image conversions, CBT print paper layouts, and structured markdown extraction. |
| **Optimize** | `Compress PDF`, `Repair PDF`, `PDF to PDF/A`, `OCR PDF` | Lossless/lossy raster downscaling, corrupt stream recovery, ISO archival normalization, and client-side Tesseract.js OCR. |
| **Security & Edit** | `Edit PDF`, `Sign PDF`, `Watermark PDF`, `Unlock PDF`, `Protect PDF`, `Page Numbers`, `Redact PDF`, `PDF Forms`, `Scan to PDF`, `Compare PDF` | Permanent pixel & text vector redaction, AES encryption, digital signatures, optical document scanning via webcam, and visual visual diff comparison. |

---

## 🏗 Architecture & Tech Stack

```
   ┌─────────────────────────────────────────────────────────────┐
   │                   Web Browser / Client UI                   │
   │           React 19 • Tailwind CSS v4 • Lucide React          │
   └──────────────────────────────┬──────────────────────────────┘
                                  │ (Zero Uploads / In-Memory)
                                  ▼
   ┌─────────────────────────────────────────────────────────────┐
   │            Client-Side Processing & Validation              │
   ├──────────────────────────────┬──────────────────────────────┤
   │ Security Validation Engine   │ Magic-Byte Sniffing (MIME)   │
   │ File Limit Protection        │ 100 MB File / 300 MB Batch   │
   ├──────────────────────────────┼──────────────────────────────┤
   │ PDF Engine                   │ pdf-lib (Creation / Edit)    │
   │                              │ pdfjs-dist (Canvas Render)   │
   │ Office Engine                │ docx, xlsx, mammoth, jszip   │
   │ Image & Canvas Engine        │ jspdf, html2canvas           │
   │ OCR Engine                   │ tesseract.js (WASM / Worker) │
   └─────────────────────────────────────────────────────────────┘
```

- **Core Framework:** React 19, TypeScript 5.8, Vite 8 (Rolldown architecture).
- **Styling & UI:** Tailwind CSS v4, Lucide React icons.
- **PDF Manipulation:**
  - [`pdf-lib`](https://pdf-lib.js.org/): High-performance PDF generation, page manipulation, encryption, vector annotations, and metadata management.
  - [`pdfjs-dist`](https://mozilla.github.io/pdf.js/): Mozilla PDF.js rendering pipeline backed by dedicated Web Workers (`pdf.worker.min.mjs`).
- **Office Processing:** `docx` (Word generation), `xlsx` (Excel generation/parsing), `mammoth` (DOCX extraction), and `jszip` (OpenXML packaging).
- **Client OCR:** `tesseract.js` WebAssembly neural network OCR running in dedicated worker threads.
- **Security Validation:** `fileValidation.ts` client-side magic-byte inspection (verifies genuine `%PDF-`, JFIF, PNG, WebP headers; blocks executable `MZ`/`ELF` injection).

---

## 🔒 Security & Privacy Model

1. **100% Client-Side In-Memory Execution:**
   - Documents **never leave the user's browser**. No PDF or image data is ever sent to an external server or cloud bucket.
   - All processing occurs in browser RAM or WebAssembly workers and is garbage collected upon session completion or tab closure.
2. **Defensive File Validation & DoS Prevention:**
   - Every file drop or selection passes through `validateUploadedFile` or `validateFileList`.
   - Magic-byte signatures are sniffed before passing buffers to WebAssembly or canvas renderers to reject disguised executables or malformed payloads.
   - Strict size caps prevent memory exhaustion attacks: `100 MB` per file, `300 MB` batch limit, max `50 files` per batch.
3. **Hardware & Canvas Resource Teardown:**
   - Canvas elements explicitly reset `width = 0; height = 0;` immediately after buffer extraction to prevent GPU memory retention.
   - PDF.js page handles invoke `page.cleanup()` across all loops.
   - Webcam media streams (`ScanToPdfTool`) stop all hardware tracks on unmount, extinguishing camera indicator lights.
4. **Hardened HTTP Headers:**
   - Enforced across Express (`server.ts`), Vercel (`vercel.json`), and static edge (`public/_headers`):
     - `Content-Security-Policy`: Disallows unauthorized origins and scripts.
     - `X-Frame-Options: SAMEORIGIN`: Defends against clickjacking.
     - `X-Content-Type-Options: nosniff`: Enforces strict MIME sniffing prevention.
     - `Strict-Transport-Security`: HSTS 1-year preload policy.
     - `Permissions-Policy: camera=(self), microphone=(), geolocation=()`: Limits device access strictly to local scanning.

---

## 📂 Repository Structure

```
PDFsolutions-v-2/
├── public/                     # Static production assets
│   ├── _headers                # Edge security headers (Netlify / Cloudflare)
│   ├── favicon.svg             # Application vector icon
│   ├── robots.txt              # Production search engine directives
│   ├── sitemap.xml             # Complete 47-route XML sitemap
│   └── google*.html            # Search Console verification token
├── src/
│   ├── components/
│   │   ├── layout/             # Header, Footer, Navbar, NavDropdown
│   │   ├── tools/              # 29 interactive PDF tool interfaces
│   │   │   ├── MergeTool.tsx
│   │   │   ├── SplitTool.tsx
│   │   │   ├── CompressTool.tsx
│   │   │   ├── ScanToPdfTool.tsx
│   │   │   └── ... (25 additional tools)
│   │   ├── ui/                 # Reusable UI primitives (Buttons, Modals, Cards)
│   │   ├── workspace/          # UniversalToolWorkspace wrapper
│   │   └── FileDropzone.tsx    # Drag-and-drop file selector with validation
│   ├── lib/
│   │   ├── fileValidation.ts   # Magic-byte detection, size & DoS guards
│   │   ├── pdfUtils.ts         # Core pdf-lib utilities & merge/split handlers
│   │   ├── pdfjsConfig.ts      # Mozilla PDF.js worker setup
│   │   ├── formatUtils.ts      # Unit formatting & sanitized blob download helper
│   │   ├── seoConfig.ts        # Dynamic title/meta, OpenGraph, JSON-LD schema
│   │   └── toolsData.ts        # Metadata registry for all 29 tools
│   ├── services/
│   │   ├── advancedServices.ts # OCR, PDF/A conversion, and document diffing
│   │   ├── convertServices.ts  # Office & image conversion engines
│   │   ├── editServices.ts     # True vector/pixel redaction & form handling
│   │   ├── optimizeServices.ts # Compression & corrupt stream repair
│   │   └── organizeServices.ts # Page rotation, extraction & reordering
│   ├── App.tsx                 # Root application router & view switcher
│   └── main.tsx                # React DOM entry point
├── scripts/                    # Test & integration verification suites
│   ├── test_html_to_pdf.ts
│   ├── test_jpg_to_pdf.ts
│   ├── test_redact.ts
│   └── test_word_to_pdf.ts
├── server.ts                   # Express server with dynamic sitemaps & CSP
├── vercel.json                 # Vercel SPA rewrites & security headers
├── vite.config.ts              # Vite 8 config with optimized vendor chunks
├── tsconfig.json               # TypeScript compiler configuration
└── package.json                # Project manifest & dependency lock
```

---

## 💻 Local Development Guide

### Prerequisites
- **Node.js:** v18.0.0 or higher (v20+ recommended)
- **Package Manager:** `npm` (v9+) or `pnpm`

### 1. Installation
Clone the repository and install dependencies:
```bash
git clone https://github.com/your-username/PDFsolutions-v-2.git
cd PDFsolutions-v-2
npm install
```

### 2. Environment Variables
Create a `.env` file in the project root (optional for standard client development):
```env
PORT=3000
VITE_SITE_URL=https://www.pdfsolution.space
```

### 3. Start Development Server
```bash
npm run dev
```
The application will launch at `http://localhost:5173`.

### 4. Production Build & Preview
To create an optimized production bundle and preview it locally:
```bash
npm run build
npm run preview
```

---

## 🧪 Testing & Quality Assurance

The repository includes a TypeScript-based integration test suite validating PDF generation, conversion pipelines, and permanent vector redaction:

```bash
# Run static TypeScript type checks
npm run lint

# Run all automated integration tests
npm test
```

### Test Coverage Highlights:
- **`test_html_to_pdf.ts`:** Verifies CBT print paper formatting, pagination, and multi-page layout.
- **`test_jpg_to_pdf.ts`:** Verifies WebP/JPG/PNG decoding, dynamic page orientation, and multi-angle rotation.
- **`test_redact.ts`:** Verifies permanent black-box redaction, ensuring redacted secrets are stripped from both the visual canvas and raw binary streams.
- **`test_word_to_pdf.ts`:** Verifies DOCX parsing, table layouts, and graceful fallback for corrupt files.

---

## 🚀 Production Deployment

### 1. Vercel
The repository includes a ready-to-deploy [`vercel.json`](./vercel.json) configured with:
- SPA client routing (`/(.*) -> /index.html`).
- Production security headers (CSP, HSTS, X-Frame-Options, Permissions-Policy).

To deploy:
```bash
npx vercel --prod
```

### 2. Netlify / Cloudflare Pages
The [`public/_headers`](./public/_headers) file is automatically copied to the `dist/` directory during build, applying the complete security header suite to all static and edge requests.
- **Build Command:** `npm run build`
- **Publish Directory:** `dist`

### 3. Docker / Express Node Server
For self-hosted containers or standard Linux VMs, build and run the included Express server:
```bash
# Build frontend assets
npm run build

# Start production Express server
NODE_ENV=production tsx server.ts
```

---

## 🔍 SEO & Discoverability

- **Sitemap:** Dynamic XML sitemap at `/sitemap.xml` listing all 47 routes (homepage, categories, 29 tools, blog articles).
- **Robots Directives:** Fully compliant `robots.txt` pointing to `https://www.pdfsolution.space/sitemap.xml`.
- **Search Verification:** Integrated Google Search Console token file (`google63867837d7919cb3.html`).
- **Structured Data:** Automated `WebApplication` and `SoftwareApplication` JSON-LD schemas generated via `src/lib/seoConfig.ts` for rich Google search results.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
