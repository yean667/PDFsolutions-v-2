import express from 'express';
import http from 'http';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// All 29 PDF Tool slugs for sitemap generation
const TOOL_SLUGS = [
  'merge-pdf',
  'split-pdf',
  'organize-pdf',
  'rotate-pdf',
  'crop-pdf',
  'compress-pdf',
  'repair-pdf',
  'pdf-to-pdfa',
  'pdf-to-word',
  'pdf-to-powerpoint',
  'pdf-to-excel',
  'word-to-pdf',
  'powerpoint-to-pdf',
  'excel-to-pdf',
  'pdf-to-jpg',
  'jpg-to-pdf',
  'html-to-pdf',
  'pdf-to-markdown',
  'edit-pdf',
  'sign-pdf',
  'watermark-pdf',
  'unlock-pdf',
  'protect-pdf',
  'page-numbers',
  'redact-pdf',
  'pdf-forms',
  'scan-to-pdf',
  'ocr-pdf',
  'compare-pdf'
];

const CATEGORY_PATHS = [
  '/tools',
  '/tools/organize-pdf',
  '/tools/convert-pdf',
  '/tools/compress-pdf',
  '/tools/edit-pdf'
];

const BLOG_SLUGS = [
  'how-to-merge-pdf-files',
  'how-to-compress-pdf',
  'how-to-convert-jpg-to-pdf',
  'how-to-split-pdf',
  'how-to-organize-pdf-pages',
  'how-to-convert-pdf-to-word',
  'why-client-side-pdf-tools-matter'
];

function resolveBaseUrl(req: express.Request): string {
  const envUrl = process.env.VITE_SITE_URL || (process.env.APP_URL && !process.env.APP_URL.includes('MY_APP_URL') && !process.env.APP_URL.includes('run.app') ? process.env.APP_URL : null);
  if (envUrl && envUrl.trim().length > 0) {
    return envUrl.replace(/\/+$/, '');
  }
  const host = req.headers['x-forwarded-host'] || req.get('host');
  if (host && typeof host === 'string' && host.includes('pdfsolution.space')) {
    const protocol = req.headers['x-forwarded-proto'] || 'https';
    return `${protocol}://${host}`.replace(/\/+$/, '');
  }
  return 'https://www.pdfsolution.space';
}

async function startServer() {
  const app = express();
  const PORT = parseInt(process.env.PORT || '3000', 10);

  // Security Headers Middleware
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://unpkg.com https://cdn.jsdelivr.net blob:",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https://www.pdfsolution.space https://www.googletagmanager.com",
        "connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://unpkg.com https://cdn.jsdelivr.net https://tessdata.projectnaptha.com blob: data:",
        "worker-src 'self' blob:",
        "frame-src 'self' blob: data:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ')
    );
    next();
  });

  // Limit body payload
  app.use(express.json({ limit: '25mb' }));

  // --- API Routes ---

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Google Search Console verification file
  app.get('/google63867837d7919cb3.html', (_req, res) => {
    const publicFile = path.resolve(__dirname, 'public', 'google63867837d7919cb3.html');
    const distFile = path.resolve(__dirname, 'dist', 'google63867837d7919cb3.html');
    const targetFile = fs.existsSync(publicFile) ? publicFile : distFile;
    res.type('text/html').sendFile(targetFile);
  });

  // Dynamic robots.txt
  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolveBaseUrl(req);
    const robots = [
      'User-agent: *',
      'Allow: /',
      '',
      `Sitemap: ${baseUrl}/sitemap.xml`
    ].join('\n');

    res.type('text/plain').send(robots);
  });

  // Dynamic sitemap.xml
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolveBaseUrl(req);
    const today = new Date().toISOString().split('T')[0];

    const entries: { loc: string; changefreq: string; priority: string; lastmod?: string }[] = [];

    // Homepage
    entries.push({ loc: `${baseUrl}/`, changefreq: 'daily', priority: '1.0', lastmod: today });

    // Category Directory Pages
    CATEGORY_PATHS.forEach((catPath) => {
      entries.push({ loc: `${baseUrl}${catPath}`, changefreq: 'daily', priority: '0.9', lastmod: today });
    });

    // 29 PDF Tools
    TOOL_SLUGS.forEach((slug) => {
      entries.push({ loc: `${baseUrl}/${slug}`, changefreq: 'weekly', priority: '0.8', lastmod: today });
    });

    // Blog Index
    entries.push({ loc: `${baseUrl}/blog`, changefreq: 'weekly', priority: '0.7', lastmod: today });

    // Blog Articles
    BLOG_SLUGS.forEach((bSlug) => {
      entries.push({ loc: `${baseUrl}/blog/${bSlug}`, changefreq: 'monthly', priority: '0.7', lastmod: today });
    });

    // Static Pages
    entries.push({ loc: `${baseUrl}/about`, changefreq: 'monthly', priority: '0.6', lastmod: today });
    entries.push({ loc: `${baseUrl}/contact`, changefreq: 'monthly', priority: '0.6', lastmod: today });
    entries.push({ loc: `${baseUrl}/privacy-policy`, changefreq: 'monthly', priority: '0.5', lastmod: today });
    entries.push({ loc: `${baseUrl}/terms`, changefreq: 'monthly', priority: '0.5', lastmod: today });

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...entries.map((entry) => `  <url>
    <loc>${entry.loc}</loc>
    <lastmod>${entry.lastmod || today}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`),
      '</urlset>'
    ].join('\n');

    res.type('application/xml').send(xml);
  });

  const httpServer = http.createServer(app);

  // Mount Vite middleware in development and bind HMR WebSocket upgrades to the same HTTP server
  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled
          ? false
          : {
              server: httpServer,
            },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve production static build
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`PDFSolutions server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
