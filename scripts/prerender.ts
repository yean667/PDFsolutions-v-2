import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TOOLS } from '../src/data/toolsData.js';
import { BLOG_POSTS } from '../src/data/blogData.js';
import { PDFTool, BlogPost } from '../src/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const BASE_URL = 'https://www.pdfsolution.space';

if (!fs.existsSync(DIST_DIR)) {
  console.error(`Dist directory not found at ${DIST_DIR}. Run 'vite build' first.`);
  process.exit(1);
}

const templatePath = path.resolve(DIST_DIR, 'index.html');
if (!fs.existsSync(templatePath)) {
  console.error(`index.html template not found at ${templatePath}`);
  process.exit(1);
}

const baseTemplate = fs.readFileSync(templatePath, 'utf-8');

interface RouteMeta {
  path: string;
  title: string;
  description: string;
  canonical: string;
  ogType?: 'website' | 'article';
  schemaJson: object[];
  shellHtml: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderHeader(): string {
  return `
    <header class="border-b border-[#dde1f0] bg-[#f6f7fb]/90 sticky top-0 z-40 backdrop-blur-sm">
      <div class="max-w-[1180px] mx-auto px-4 sm:px-7 h-16 flex items-center justify-between gap-4">
        <a href="/" class="inline-flex items-center gap-2.5 font-bold text-[19px] text-[#101936] no-underline">
          <img src="/logo.png" alt="PDFSolutions" width="28" height="28" fetchpriority="high" class="w-7 h-7 object-contain" />
          <span>PDFSolutions</span>
        </a>
        <nav aria-label="Primary Navigation" class="flex flex-wrap items-center gap-4 text-sm font-medium text-[#56608a]">
          <a href="/tools" class="hover:text-[#101936]">All 30 Tools</a>
          <a href="/compress-pdf" class="hover:text-[#101936]">Compress</a>
          <a href="/merge-pdf" class="hover:text-[#101936]">Merge</a>
          <a href="/split-pdf" class="hover:text-[#101936]">Split</a>
          <a href="/pdf-to-word" class="hover:text-[#101936]">Convert</a>
          <a href="/sign-pdf" class="hover:text-[#101936]">Sign</a>
          <a href="/blog" class="hover:text-[#101936]">Blog</a>
        </nav>
      </div>
    </header>
  `;
}

function renderFooter(): string {
  return `
    <footer class="border-t border-[#dde1f0] py-10 text-sm text-[#56608a] bg-[#f6f7fb]">
      <div class="max-w-[1180px] mx-auto px-4 sm:px-7 flex flex-wrap items-center justify-between gap-4">
        <span>© 2026 PDFSolutions. 100% Client-Side PDF Utilities.</span>
        <nav aria-label="Footer Navigation" class="flex flex-wrap gap-4">
          <a href="/tools" class="hover:text-[#101936]">All Tools</a>
          <a href="/tools/organize-pdf" class="hover:text-[#101936]">Organize PDF</a>
          <a href="/tools/compress-pdf" class="hover:text-[#101936]">Compress PDF</a>
          <a href="/tools/convert-pdf" class="hover:text-[#101936]">Convert PDF</a>
          <a href="/tools/edit-pdf" class="hover:text-[#101936]">Edit PDF</a>
          <a href="/blog" class="hover:text-[#101936]">Blog</a>
          <a href="/about" class="hover:text-[#101936]">About</a>
          <a href="/contact" class="hover:text-[#101936]">Contact</a>
          <a href="/privacy-policy" class="hover:text-[#101936]">Privacy Policy</a>
          <a href="/terms" class="hover:text-[#101936]">Terms</a>
        </nav>
      </div>
    </footer>
  `;
}

function renderToolShell(tool: PDFTool): string {
  const instructionsHtml = tool.instructions && tool.instructions.length > 0
    ? `
      <section class="py-12 border-t border-[#dde1f0]">
        <div class="max-w-[1180px] mx-auto px-4 sm:px-7">
          <h2 class="text-2xl sm:text-3xl font-bold text-[#101936] mb-8 font-['Bricolage_Grotesque']">How to ${escapeHtml(tool.name)}</h2>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
            ${tool.instructions.map((step) => `
              <div class="bg-white border border-[#dde1f0] rounded-[20px] p-6 shadow-sm">
                <div class="w-10 h-10 rounded-full bg-[#ffd84d] text-[#101936] font-bold flex items-center justify-center mb-4">
                  ${step.step}
                </div>
                <h3 class="font-bold text-lg text-[#101936] mb-2">${escapeHtml(step.title)}</h3>
                <p class="text-sm text-[#56608a] leading-relaxed">${escapeHtml(step.desc)}</p>
              </div>
            `).join('')}
          </div>
        </div>
      </section>
    `
    : '';

  const featuresHtml = tool.features && tool.features.length > 0
    ? `
      <section class="py-12 border-t border-[#dde1f0] bg-white">
        <div class="max-w-[1180px] mx-auto px-4 sm:px-7">
          <h2 class="text-2xl sm:text-3xl font-bold text-[#101936] mb-6 font-['Bricolage_Grotesque']">Key Features & Security</h2>
          <ul class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            ${tool.features.map((feat) => `
              <li class="flex items-start gap-3 text-sm text-[#313b5e]">
                <span class="text-emerald-500 font-bold">✓</span>
                <span>${escapeHtml(feat)}</span>
              </li>
            `).join('')}
          </ul>
        </div>
      </section>
    `
    : '';

  const faqsHtml = tool.faqs && tool.faqs.length > 0
    ? `
      <section class="py-12 border-t border-[#dde1f0]">
        <div class="max-w-[1180px] mx-auto px-4 sm:px-7">
          <h2 class="text-2xl sm:text-3xl font-bold text-[#101936] mb-8 font-['Bricolage_Grotesque']">Frequently Asked Questions</h2>
          <div class="space-y-4 max-w-3xl">
            ${tool.faqs.map((faq) => `
              <div class="bg-white border border-[#dde1f0] rounded-[18px] p-6">
                <h3 class="font-bold text-base text-[#101936] mb-2">${escapeHtml(faq.question)}</h3>
                <p class="text-sm text-[#56608a] leading-relaxed">${escapeHtml(faq.answer)}</p>
              </div>
            `).join('')}
          </div>
        </div>
      </section>
    `
    : '';

  return `
    <div id="initial-seo-shell" class="min-h-screen flex flex-col bg-[#f6f7fb] text-[#101936]">
      ${renderHeader()}
      <main class="flex-1">
        <!-- Breadcrumbs -->
        <nav aria-label="Breadcrumb" class="max-w-[1180px] mx-auto px-4 sm:px-7 pt-6 text-xs text-[#56608a]">
          <ol class="flex items-center gap-2">
            <li><a href="/" class="hover:text-[#101936]">Home</a></li>
            <li>/</li>
            <li><a href="/tools" class="hover:text-[#101936]">Tools</a></li>
            <li>/</li>
            <li><a href="/tools/${escapeHtml(tool.category)}-pdf" class="hover:text-[#101936]">${escapeHtml(tool.categoryLabel || tool.category)}</a></li>
            <li>/</li>
            <li class="font-semibold text-[#101936]">${escapeHtml(tool.name)}</li>
          </ol>
        </nav>

        <!-- Tool Hero -->
        <section class="pt-8 pb-12 sm:pt-12 sm:pb-16">
          <div class="max-w-[1180px] mx-auto px-4 sm:px-7 text-center">
            <h1 class="text-3xl sm:text-4xl md:text-5xl font-bold text-[#101936] tracking-[-0.025em] font-['Bricolage_Grotesque'] mb-4">
              ${escapeHtml(tool.h1 || tool.name)}
            </h1>
            <p class="text-base sm:text-lg text-[#56608a] max-w-2xl mx-auto leading-relaxed mb-8">
              ${escapeHtml(tool.fullDesc || tool.shortDesc)}
            </p>
            <div class="inline-flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-3.5 py-1.5 rounded-full font-medium mb-6">
              <span>🔒 100% Client-Side WebAssembly Processing — Zero Files Uploaded to Any Server</span>
            </div>
            <!-- Interactive Workspace Mounting Fallback Container -->
            <div class="max-w-2xl mx-auto bg-white border-2 border-dashed border-[#dde1f0] rounded-[24px] p-8 sm:p-12 shadow-sm">
              <div class="w-14 h-14 rounded-[16px] bg-[#ffd84d] text-[#101936] flex items-center justify-center mx-auto mb-4 font-bold text-xl">
                📄
              </div>
              <h2 class="text-lg font-bold text-[#101936] mb-1.5">Loading ${escapeHtml(tool.name)} Workspace...</h2>
              <p class="text-xs sm:text-sm text-[#56608a]">Select or drop your documents to start processing in your browser.</p>
            </div>
          </div>
        </section>

        ${instructionsHtml}
        ${featuresHtml}
        ${faqsHtml}
      </main>
      ${renderFooter()}
    </div>
  `;
}

function renderBlogShell(post: BlogPost): string {
  return `
    <div id="initial-seo-shell" class="min-h-screen flex flex-col bg-[#f6f7fb] text-[#101936]">
      ${renderHeader()}
      <main class="flex-1 py-8 sm:py-12">
        <article class="max-w-[820px] mx-auto px-4 sm:px-7">
          <!-- Breadcrumb -->
          <nav aria-label="Breadcrumb" class="text-xs text-[#56608a] mb-6">
            <ol class="flex items-center gap-2">
              <li><a href="/" class="hover:text-[#101936]">Home</a></li>
              <li>/</li>
              <li><a href="/blog" class="hover:text-[#101936]">Blog</a></li>
              <li>/</li>
              <li class="font-semibold text-[#101936] truncate max-w-[280px]">${escapeHtml(post.title)}</li>
            </ol>
          </nav>

          <header class="mb-8">
            <span class="inline-block bg-[#ffd84d]/30 text-[#101936] text-xs font-semibold px-3 py-1 rounded-full mb-3">
              ${escapeHtml(post.category)}
            </span>
            <h1 class="text-3xl sm:text-4xl font-bold text-[#101936] tracking-[-0.025em] font-['Bricolage_Grotesque'] leading-tight mb-4">
              ${escapeHtml(post.h1 || post.title)}
            </h1>
            <div class="flex items-center gap-4 text-xs text-[#56608a]">
              <span>By ${escapeHtml(post.author.name)}</span>
              <span>•</span>
              <time datetime="2026-11-06">${escapeHtml(post.date)}</time>
              <span>•</span>
              <span>${escapeHtml(post.readTime)}</span>
            </div>
          </header>

          <div class="bg-white border border-[#dde1f0] rounded-[22px] p-6 sm:p-10 shadow-sm prose prose-slate max-w-none">
            <p class="text-base sm:text-lg text-[#313b5e] font-medium leading-relaxed mb-6">
              ${escapeHtml(post.excerpt)}
            </p>

            ${post.sections.map((sec) => `
              <section id="${escapeHtml(sec.id)}" class="mt-8 pt-6 border-t border-[#f0f2f8]">
                <h2 class="text-xl sm:text-2xl font-bold text-[#101936] mb-4 font-['Bricolage_Grotesque']">
                  ${escapeHtml(sec.heading)}
                </h2>
                ${sec.paragraphs.map((p) => `<p class="text-sm sm:text-base text-[#56608a] leading-relaxed mb-4">${escapeHtml(p)}</p>`).join('')}
                ${sec.tips && sec.tips.length > 0 ? `
                  <div class="bg-amber-50 border-l-4 border-[#ffd84d] p-4 rounded-r-lg my-4 text-xs sm:text-sm text-amber-900">
                    <p class="font-bold mb-1">Helpful Tips:</p>
                    <ul class="list-disc pl-5 space-y-1">
                      ${sec.tips.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
                    </ul>
                  </div>
                ` : ''}
              </section>
            `).join('')}
          </div>
        </article>
      </main>
      ${renderFooter()}
    </div>
  `;
}

function renderCategoryShell(title: string, desc: string, categoryFilter?: string): string {
  const tools = categoryFilter
    ? TOOLS.filter((t) => t.category === categoryFilter || (categoryFilter === 'edit' && t.category === 'advanced'))
    : TOOLS;

  return `
    <div id="initial-seo-shell" class="min-h-screen flex flex-col bg-[#f6f7fb] text-[#101936]">
      ${renderHeader()}
      <main class="flex-1 py-10 sm:py-14">
        <div class="max-w-[1180px] mx-auto px-4 sm:px-7">
          <nav aria-label="Breadcrumb" class="text-xs text-[#56608a] mb-6">
            <ol class="flex items-center gap-2">
              <li><a href="/" class="hover:text-[#101936]">Home</a></li>
              <li>/</li>
              <li><a href="/tools" class="hover:text-[#101936]">Tools</a></li>
              ${categoryFilter ? `<li>/</li><li class="font-semibold text-[#101936]">${escapeHtml(title)}</li>` : ''}
            </ol>
          </nav>

          <div class="mb-10">
            <h1 class="text-3xl sm:text-4xl font-bold text-[#101936] tracking-[-0.025em] font-['Bricolage_Grotesque'] mb-3">
              ${escapeHtml(title)}
            </h1>
            <p class="text-base text-[#56608a] max-w-2xl leading-relaxed">
              ${escapeHtml(desc)}
            </p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            ${tools.map((tool) => `
              <a href="/${escapeHtml(tool.slug)}" class="block bg-white border border-[#dde1f0] rounded-[20px] p-6 hover:shadow-md transition-shadow no-underline">
                <h2 class="text-lg font-bold text-[#101936] mb-2 font-['Bricolage_Grotesque']">${escapeHtml(tool.name)}</h2>
                <p class="text-xs sm:text-sm text-[#56608a] leading-relaxed mb-4">${escapeHtml(tool.shortDesc)}</p>
                <span class="text-xs font-bold text-[#101936] inline-flex items-center gap-1">Open Tool →</span>
              </a>
            `).join('')}
          </div>
        </div>
      </main>
      ${renderFooter()}
    </div>
  `;
}

function renderBlogIndexShell(): string {
  return `
    <div id="initial-seo-shell" class="min-h-screen flex flex-col bg-[#f6f7fb] text-[#101936]">
      ${renderHeader()}
      <main class="flex-1 py-10 sm:py-14">
        <div class="max-w-[1180px] mx-auto px-4 sm:px-7">
          <nav aria-label="Breadcrumb" class="text-xs text-[#56608a] mb-6">
            <ol class="flex items-center gap-2">
              <li><a href="/" class="hover:text-[#101936]">Home</a></li>
              <li>/</li>
              <li class="font-semibold text-[#101936]">Blog</li>
            </ol>
          </nav>

          <div class="mb-10">
            <h1 class="text-3xl sm:text-4xl font-bold text-[#101936] tracking-[-0.025em] font-['Bricolage_Grotesque'] mb-3">
              PDF Guides, Workflows & Tutorials
            </h1>
            <p class="text-base text-[#56608a] max-w-2xl leading-relaxed">
              Learn how to manage, convert, organize, and secure your documents with private in-browser tools.
            </p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            ${BLOG_POSTS.map((post) => `
              <article class="bg-white border border-[#dde1f0] rounded-[22px] p-6 sm:p-7 hover:shadow-md transition-shadow">
                <span class="inline-block bg-[#ffd84d]/30 text-[#101936] text-xs font-semibold px-2.5 py-0.5 rounded-full mb-3">
                  ${escapeHtml(post.category)}
                </span>
                <h2 class="text-xl font-bold text-[#101936] mb-2 font-['Bricolage_Grotesque'] leading-snug">
                  <a href="/blog/${escapeHtml(post.slug)}" class="hover:underline text-[#101936] no-underline">
                    ${escapeHtml(post.title)}
                  </a>
                </h2>
                <p class="text-xs sm:text-sm text-[#56608a] leading-relaxed mb-4">${escapeHtml(post.excerpt)}</p>
                <div class="flex items-center justify-between text-xs text-[#56608a] pt-3 border-t border-[#f0f2f8]">
                  <span>${escapeHtml(post.date)}</span>
                  <span>${escapeHtml(post.readTime)}</span>
                </div>
              </article>
            `).join('')}
          </div>
        </div>
      </main>
      ${renderFooter()}
    </div>
  `;
}

function renderStaticShell(title: string, bodyContent: string): string {
  return `
    <div id="initial-seo-shell" class="min-h-screen flex flex-col bg-[#f6f7fb] text-[#101936]">
      ${renderHeader()}
      <main class="flex-1 py-10 sm:py-14">
        <div class="max-w-[820px] mx-auto px-4 sm:px-7">
          <nav aria-label="Breadcrumb" class="text-xs text-[#56608a] mb-6">
            <ol class="flex items-center gap-2">
              <li><a href="/" class="hover:text-[#101936]">Home</a></li>
              <li>/</li>
              <li class="font-semibold text-[#101936]">${escapeHtml(title)}</li>
            </ol>
          </nav>
          <div class="bg-white border border-[#dde1f0] rounded-[22px] p-6 sm:p-10 shadow-sm prose prose-slate max-w-none">
            <h1 class="text-3xl font-bold text-[#101936] mb-6 font-['Bricolage_Grotesque']">${escapeHtml(title)}</h1>
            <div class="text-sm sm:text-base text-[#56608a] leading-relaxed space-y-4">
              ${bodyContent}
            </div>
          </div>
        </div>
      </main>
      ${renderFooter()}
    </div>
  `;
}

function render404Shell(): string {
  return `
    <div id="initial-seo-shell" class="min-h-screen flex flex-col bg-[#f6f7fb] text-[#101936]">
      ${renderHeader()}
      <main class="flex-1 py-16 sm:py-24 flex items-center justify-center">
        <div class="max-w-md w-full mx-auto px-4 text-center">
          <div class="w-16 h-16 rounded-[20px] bg-[#ffd84d] text-[#101936] font-bold text-2xl flex items-center justify-center mx-auto mb-4">
            404
          </div>
          <h1 class="text-2xl sm:text-3xl font-bold text-[#101936] font-['Bricolage_Grotesque'] mb-2">Page Not Found</h1>
          <p class="text-sm text-[#56608a] mb-8">The PDF tool or page you requested does not exist or has moved.</p>
          <div class="flex flex-wrap justify-center gap-3">
            <a href="/" class="inline-flex items-center justify-center bg-[#101936] text-white px-5 py-2.5 rounded-full font-bold text-xs no-underline">
              Return Home
            </a>
            <a href="/tools" class="inline-flex items-center justify-center bg-white border border-[#dde1f0] text-[#101936] px-5 py-2.5 rounded-full font-bold text-xs no-underline">
              Browse All 30 Tools
            </a>
          </div>
        </div>
      </main>
      ${renderFooter()}
    </div>
  `;
}

function assembleHtml(template: string, meta: RouteMeta): string {
  let html = template;

  // Replace Title
  html = html.replace(/<title>.*?<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`);

  // Replace Meta Description
  html = html.replace(
    /<meta\s+name=["']description["']\s+content=["'].*?["']\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`
  );

  // Replace Canonical Link
  html = html.replace(
    /<link\s+rel=["']canonical["']\s+href=["'].*?["']\s*\/?>/i,
    `<link rel="canonical" href="${meta.canonical}" />`
  );

  // Replace OpenGraph
  html = html.replace(
    /<meta\s+property=["']og:title["']\s+content=["'].*?["']\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:description["']\s+content=["'].*?["']\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:url["']\s+content=["'].*?["']\s*\/?>/i,
    `<meta property="og:url" content="${meta.canonical}" />`
  );
  html = html.replace(
    /<meta\s+property=["']og:type["']\s+content=["'].*?["']\s*\/?>/i,
    `<meta property="og:type" content="${meta.ogType || 'website'}" />`
  );

  // Replace Twitter
  html = html.replace(
    /<meta\s+name=["']twitter:title["']\s+content=["'].*?["']\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+name=["']twitter:description["']\s+content=["'].*?["']\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`
  );

  // Replace / Inject Schema.org
  const schemasHtml = meta.schemaJson
    .map((s) => `    <script type="application/ld+json">\n${JSON.stringify(s, null, 2)}\n    </script>`)
    .join('\n');

  html = html.replace(
    /<script\s+type=["']application\/ld\+json["']>[\s\S]*?<\/script>/i,
    schemasHtml
  );

  // Replace initial-seo-shell inside <div id="root">
  // Match <div id="initial-seo-shell" ... </div> and subsequent hide script
  const shellRegex = /<div id="initial-seo-shell"[\s\S]*?<\/div>\s*<script>[\s\S]*?<\/script>/i;
  if (shellRegex.test(html)) {
    html = html.replace(shellRegex, meta.shellHtml);
  } else {
    // Fallback: replace root contents if shell not cleanly matched
    html = html.replace(/<div id="root">[\s\S]*?<\/div>\s*<script type="module"/i, `<div id="root">\n${meta.shellHtml}\n    </div>\n    <script type="module"`);
  }

  return html;
}

function writePage(routePath: string, html: string): void {
  const cleanPath = routePath.replace(/^\//, '').replace(/\/+$/, '');
  const targetDir = cleanPath ? path.resolve(DIST_DIR, cleanPath) : DIST_DIR;
  fs.mkdirSync(targetDir, { recursive: true });
  const targetFile = path.resolve(targetDir, 'index.html');
  fs.writeFileSync(targetFile, html, 'utf-8');
  console.log(`✓ Pre-rendered: /${cleanPath || ''} -> ${path.relative(process.cwd(), targetFile)}`);
}

function runPrerender(): void {
  console.log('🚀 Starting PDFSolutions Static Site Generation (SSG) Pre-render...');

  let count = 0;

  // 1. Tool Pages (30 tools)
  for (const tool of TOOLS) {
    const route = `/${tool.slug}`;
    const canonical = `${BASE_URL}${route}`;

    const toolSchema = {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      'name': `PDFSolutions ${tool.name}`,
      'url': canonical,
      'image': `${BASE_URL}/logo.png`,
      'applicationCategory': 'UtilitiesApplication',
      'operatingSystem': 'All',
      'browserRequirements': 'Requires WebAssembly and modern browser',
      'offers': {
        '@type': 'Offer',
        'price': '0',
        'priceCurrency': 'USD'
      },
      'featureList': tool.features || [],
      'description': tool.fullDesc || tool.shortDesc
    };

    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      'itemListElement': [
        { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': `${BASE_URL}/` },
        { '@type': 'ListItem', 'position': 2, 'name': 'Tools', 'item': `${BASE_URL}/tools` },
        { '@type': 'ListItem', 'position': 3, 'name': tool.categoryLabel || tool.category, 'item': `${BASE_URL}/tools/${tool.category}-pdf` },
        { '@type': 'ListItem', 'position': 4, 'name': tool.name, 'item': canonical }
      ]
    };

    const html = assembleHtml(baseTemplate, {
      path: route,
      title: tool.metaTitle || `${tool.name} Online - Free & Private | PDFSolutions`,
      description: tool.metaDesc || tool.shortDesc,
      canonical,
      ogType: 'website',
      schemaJson: [toolSchema, breadcrumbSchema],
      shellHtml: renderToolShell(tool)
    });

    writePage(route, html);
    count++;
  }

  // 2. Blog Posts (7 articles)
  for (const post of BLOG_POSTS) {
    const route = `/blog/${post.slug}`;
    const canonical = `${BASE_URL}${route}`;

    const blogSchema = {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      'mainEntityOfPage': canonical,
      'headline': post.h1 || post.title,
      'description': post.metaDesc || post.excerpt,
      'datePublished': '2026-10-28T00:00:00Z',
      'dateModified': '2026-11-06T00:00:00Z',
      'author': {
        '@type': 'Organization',
        'name': post.author.name
      },
      'publisher': {
        '@type': 'Organization',
        'name': 'PDFSolutions',
        'logo': {
          '@type': 'ImageObject',
          'url': `${BASE_URL}/logo.png`
        }
      }
    };

    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      'itemListElement': [
        { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': `${BASE_URL}/` },
        { '@type': 'ListItem', 'position': 2, 'name': 'Blog', 'item': `${BASE_URL}/blog` },
        { '@type': 'ListItem', 'position': 3, 'name': post.title, 'item': canonical }
      ]
    };

    const html = assembleHtml(baseTemplate, {
      path: route,
      title: post.metaTitle || `${post.title} | PDFSolutions`,
      description: post.metaDesc || post.excerpt,
      canonical,
      ogType: 'article',
      schemaJson: [blogSchema, breadcrumbSchema],
      shellHtml: renderBlogShell(post)
    });

    writePage(route, html);
    count++;
  }

  // 3. Blog Index
  {
    const route = '/blog';
    const canonical = `${BASE_URL}/blog`;
    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      'itemListElement': [
        { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': `${BASE_URL}/` },
        { '@type': 'ListItem', 'position': 2, 'name': 'Blog', 'item': canonical }
      ]
    };

    const html = assembleHtml(baseTemplate, {
      path: route,
      title: 'PDF Workflow Guides, Tips & Tutorials | PDFSolutions',
      description: 'Step-by-step guides for merging, compressing, organizing, converting, and securing PDF files privately in your browser.',
      canonical,
      schemaJson: [breadcrumbSchema],
      shellHtml: renderBlogIndexShell()
    });

    writePage(route, html);
    count++;
  }

  // 4. Category Directories
  const categories = [
    {
      route: '/tools',
      title: 'All 30 PDF Tools — In-Browser Document Suite | PDFSolutions',
      desc: 'Browse our complete catalog of 30 free, private, client-side PDF utilities to organize, convert, compress, edit, and secure documents.'
    },
    {
      route: '/tools/organize-pdf',
      category: 'organize',
      title: 'Organize PDF Tools — Merge, Split, Rotate & Reorder | PDFSolutions',
      desc: 'Free browser-based tools to combine multiple files, extract pages, reorder sheets, and rotate documents with zero cloud uploads.'
    },
    {
      route: '/tools/convert-pdf',
      category: 'convert',
      title: 'Convert PDF Tools — Word, Excel, PPT, JPG & Markdown | PDFSolutions',
      desc: 'High-fidelity document conversion tools running entirely on client-side WebAssembly without transmitting files to remote servers.'
    },
    {
      route: '/tools/compress-pdf',
      category: 'optimize',
      title: 'Compress & Optimize PDF Tools — Reduce File Size | PDFSolutions',
      desc: 'Shrink document file sizes, repair damaged PDFs, and convert to standardized PDF/A format directly in your browser.'
    },
    {
      route: '/tools/edit-pdf',
      category: 'edit',
      title: 'Edit & Annotate PDF Tools — Sign, Redact, Protect & Forms | PDFSolutions',
      desc: 'Add text annotations, draw digital signatures, fill interactive forms, and black out sensitive data with complete confidentiality.'
    }
  ];

  for (const cat of categories) {
    const canonical = `${BASE_URL}${cat.route}`;
    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      'itemListElement': [
        { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': `${BASE_URL}/` },
        { '@type': 'ListItem', 'position': 2, 'name': 'Tools', 'item': `${BASE_URL}/tools` },
        ...(cat.route !== '/tools' ? [{ '@type': 'ListItem', 'position': 3, 'name': cat.title.split('—')[0].trim(), 'item': canonical }] : [])
      ]
    };

    const html = assembleHtml(baseTemplate, {
      path: cat.route,
      title: cat.title,
      description: cat.desc,
      canonical,
      schemaJson: [breadcrumbSchema],
      shellHtml: renderCategoryShell(cat.title.split('—')[0].trim(), cat.desc, cat.category)
    });

    writePage(cat.route, html);
    count++;
  }

  // 5. Static Pages
  const staticPages = [
    {
      route: '/about',
      title: 'About PDFSolutions — 100% Client-Side Privacy Guarantee',
      desc: 'Learn why PDFSolutions was created: fast, secure, browser-native document tools that protect user confidentiality through WebAssembly.',
      content: `
        <p>PDFSolutions was founded on a fundamental security principle: <strong>your documents should never leave your personal computer or smartphone</strong>.</p>
        <p>Traditional online PDF converters upload your confidential legal contracts, medical reports, financial statements, and tax returns to third-party cloud servers where they are queued, processed, and stored.</p>
        <p>PDFSolutions uses modern WebAssembly (WASM), Web Workers, and HTML5 Canvas technology to perform all document compilation, compression, conversion, and editing directly inside your browser tab.</p>
        <p>Once you load the page, you can literally disconnect your internet connection and the tools continue to function flawlessly. That is the ultimate proof of privacy.</p>
      `
    },
    {
      route: '/contact',
      title: 'Contact PDFSolutions — Support & Inquiries',
      desc: 'Get in touch with the PDFSolutions team for technical support, feature suggestions, or security audits.',
      content: `
        <p>Have questions, feedback, or a feature request for PDFSolutions? We would love to hear from you.</p>
        <p>Email our technical team directly at: <a href="mailto:support@pdfsolution.space" class="text-[#101936] font-bold underline">support@pdfsolution.space</a></p>
        <p>All bug reports and feature suggestions are reviewed by our core engineering team.</p>
      `
    },
    {
      route: '/privacy-policy',
      title: 'Privacy Policy — Zero File Storage & Uploads | PDFSolutions',
      desc: 'Our zero-upload privacy commitment: how PDFSolutions guarantees client-side processing without storing or transmitting your files.',
      content: `
        <p><strong>Last Updated: November 2026</strong></p>
        <h2>Zero File Upload Guarantee</h2>
        <p>PDFSolutions operates a 100% client-side architecture. When you select, drag, or drop a document into any of our tools:</p>
        <ul>
          <li>Your files are never transmitted to PDFSolutions servers or third-party cloud storage.</li>
          <li>All computations occur in your device's random access memory (RAM) via WebAssembly.</li>
          <li>Closing or refreshing the browser tab immediately frees the memory and purges all data.</li>
        </ul>
        <h2>Analytics</h2>
        <p>We collect anonymous, aggregated traffic statistics (page views, referrers, device type) via Google Analytics and Vercel Analytics to maintain site performance. We never associate analytics data with document names or file contents.</p>
      `
    },
    {
      route: '/terms',
      title: 'Terms of Service | PDFSolutions',
      desc: 'Terms of Service for using PDFSolutions free client-side PDF utilities.',
      content: `
        <p><strong>Last Updated: November 2026</strong></p>
        <h2>1. Acceptance of Terms</h2>
        <p>By accessing and using PDFSolutions, you agree to these Terms of Service. If you do not agree, please do not use the services.</p>
        <h2>2. Permitted Use</h2>
        <p>You may use PDFSolutions for personal, educational, and commercial document workflows free of charge. You agree not to misuse or attempt to disrupt the web services.</p>
        <h2>3. Disclaimer of Warranty</h2>
        <p>PDFSolutions is provided on an "as-is" and "as-available" basis. While we strive for maximum precision and fidelity across all document formats, users are encouraged to verify output files.</p>
      `
    }
  ];

  for (const page of staticPages) {
    const canonical = `${BASE_URL}${page.route}`;
    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      'itemListElement': [
        { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': `${BASE_URL}/` },
        { '@type': 'ListItem', 'position': 2, 'name': page.title.split('—')[0].trim(), 'item': canonical }
      ]
    };

    const html = assembleHtml(baseTemplate, {
      path: page.route,
      title: page.title,
      description: page.desc,
      canonical,
      schemaJson: [breadcrumbSchema],
      shellHtml: renderStaticShell(page.title.split('—')[0].trim(), page.content)
    });

    writePage(page.route, html);
    count++;
  }

  // 6. Generate genuine 404.html
  {
    const notFoundHtml = assembleHtml(baseTemplate, {
      path: '/404',
      title: 'Page Not Found (404) | PDFSolutions',
      description: 'The requested PDF tool or page could not be found.',
      canonical: `${BASE_URL}/404`,
      schemaJson: [],
      shellHtml: render404Shell()
    });

    // Replace robots in 404 to noindex
    const noIndex404 = notFoundHtml.replace(
      '</head>',
      '    <meta name="robots" content="noindex, follow" />\n  </head>'
    );
    const targetFile = path.resolve(DIST_DIR, '404.html');
    fs.writeFileSync(targetFile, noIndex404, 'utf-8');
    console.log(`✓ Pre-rendered: 404.html -> ${path.relative(process.cwd(), targetFile)}`);
    count++;
  }

  console.log(`\n🎉 Success! Pre-rendered ${count} discrete SEO-optimized pages in ${DIST_DIR}`);
}

runPrerender();
