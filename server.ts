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

// All 30 PDF Tool slugs for sitemap and route validation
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
  'invert-pdf',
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

const VALID_STATIC_PATHS = new Set<string>([
  '/',
  '/about',
  '/contact',
  '/privacy-policy',
  '/terms',
  '/blog',
  '/add-watermark',
  '/add-page-numbers',
  ...CATEGORY_PATHS,
  ...TOOL_SLUGS.map((s) => `/${s}`),
  ...BLOG_SLUGS.map((s) => `/blog/${s}`),
]);

function isValidAppRoute(pathname: string): boolean {
  const clean = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  return VALID_STATIC_PATHS.has(clean);
}

function resolveBaseUrl(req: express.Request): string {
  const envUrl =
    process.env.VITE_SITE_URL ||
    (process.env.APP_URL &&
    !process.env.APP_URL.includes('MY_APP_URL') &&
    !process.env.APP_URL.includes('run.app')
      ? process.env.APP_URL
      : null);
  if (envUrl && envUrl.trim().length > 0) {
    const trimmed = envUrl.trim().replace(/\/+$/, '');
    if (/^https?:\/\/(www\.)?pdfsolution\.space$/i.test(trimmed)) {
      return 'https://www.pdfsolution.space';
    }
    return trimmed;
  }
  const host = req.headers['x-forwarded-host'] || req.get('host');
  if (host && typeof host === 'string' && host.includes('pdfsolution.space')) {
    return 'https://www.pdfsolution.space';
  }
  return 'https://www.pdfsolution.space';
}

async function startServer() {
  const app = express();
  const PORT = parseInt(process.env.PORT || '3000', 10);

  // Security & Resource Headers Middleware
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    if (req.path.startsWith('/assets/') || req.path.startsWith('/fonts/') || req.path === '/logo.png') {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://ssl.google-analytics.com https://va.vercel-scripts.com https://unpkg.com https://cdn.jsdelivr.net blob:",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https://www.pdfsolution.space https://pdfsolution.space https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://stats.g.doubleclick.net",
        "connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://www.googletagmanager.com https://*.googletagmanager.com https://stats.g.doubleclick.net https://va.vercel-scripts.com https://vitals.vercel-insights.com https://fonts.googleapis.com https://fonts.gstatic.com https://unpkg.com https://cdn.jsdelivr.net https://tessdata.projectnaptha.com blob: data:",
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

  // --- Canonical 301 Permanent Redirects for legacy/duplicate URLs ---
  app.get('/index.html', (_req, res) => {
    res.redirect(301, '/');
  });
  app.get('/add-watermark', (_req, res) => {
    res.redirect(301, '/watermark-pdf');
  });
  app.get('/add-page-numbers', (_req, res) => {
    res.redirect(301, '/page-numbers');
  });

  // --- API & SEO Resource Routes ---

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // No-op fallback for Vercel Analytics script when running outside Vercel edge
  app.get('/_vercel/insights/script.js', (_req, res) => {
    res.type('application/javascript').send('/* Vercel Web Analytics local fallback */');
  });

  // Google Search Console verification file
  app.get('/google63867837d7919cb3.html', (_req, res) => {
    const publicFile = path.resolve(__dirname, 'public', 'google63867837d7919cb3.html');
    const distFile = path.resolve(__dirname, 'dist', 'google63867837d7919cb3.html');
    const targetFile = fs.existsSync(publicFile) ? publicFile : distFile;
    res.type('text/html').sendFile(targetFile);
  });

  // Serve robots.txt
  app.get('/robots.txt', (req, res) => {
    const publicRobots = path.resolve(__dirname, 'public', 'robots.txt');
    if (fs.existsSync(publicRobots)) {
      res.type('text/plain').sendFile(publicRobots);
      return;
    }
    const baseUrl = resolveBaseUrl(req);
    const robots = [
      'User-agent: *',
      'Allow: /',
      'Allow: /assets/',
      'Allow: /fonts/',
      'Allow: /logo.png',
      'Allow: /favicon.ico',
      '',
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ].join('\n');

    res.type('text/plain').send(robots);
  });

  // Serve canonical sitemap.xml
  app.get('/sitemap.xml', (_req, res) => {
    const publicSitemap = path.resolve(__dirname, 'public', 'sitemap.xml');
    const distSitemap = path.resolve(__dirname, 'dist', 'sitemap.xml');
    if (fs.existsSync(publicSitemap)) {
      res.type('application/xml').sendFile(publicSitemap);
      return;
    }
    if (fs.existsSync(distSitemap)) {
      res.type('application/xml').sendFile(distSitemap);
      return;
    }
    res.status(404).end();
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
    // Serve production static build with immutable caching for hashed assets and fonts
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      '/assets',
      express.static(path.resolve(distPath, 'assets'), {
        immutable: true,
        maxAge: '1y',
        fallthrough: false,
      })
    );
    app.use(
      '/fonts',
      express.static(path.resolve(distPath, 'fonts'), {
        immutable: true,
        maxAge: '1y',
        fallthrough: false,
      })
    );
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders(res, filePath) {
          if (filePath.endsWith('logo.png')) {
            res.setHeader('Cache-Control', 'public, max-age=86400, must-revalidate');
          } else if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      // Return genuine 404 for missing static file paths or extensions instead of serving index.html
      if (
        req.path.startsWith('/assets/') ||
        req.path.startsWith('/fonts/') ||
        /\.(png|jpg|jpeg|gif|svg|ico|webp|woff|woff2|ttf|eot|css|js|mjs|map|json|xml|txt|webmanifest|html)$/i.test(req.path)
      ) {
        res.status(404).type('text/plain').send('Not Found');
        return;
      }
      const statusCode = isValidAppRoute(req.path) ? 200 : 404;
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      res.status(statusCode).sendFile(path.resolve(distPath, 'index.html'));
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
