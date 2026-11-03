import React, { useState, useEffect, lazy, Suspense, Component, ErrorInfo } from 'react';
import { AlertCircle } from 'lucide-react';
import { TOOLS } from './data/toolsData';
import { PDFTool, ToolCategory } from './types';
import { Navbar } from './components/Navbar';
import { HomeToolDirectory } from './components/HomeToolDirectory';
import { AllToolsView } from './components/AllToolsView';
import { SearchModal } from './components/SearchModal';
import { ContactModal } from './components/ContactModal';
import { LegalModal } from './components/LegalModal';
import { Footer } from './components/Footer';
import { updateSeoTags, getCanonicalUrl } from './lib/seoConfig';

// Universal Workspace Container
import { UniversalToolWorkspace } from './components/workspace/UniversalToolWorkspace';

// Resilient dynamic module import with automated retry for transient network interruptions
function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T } | any>,
  retries = 2,
  interval = 350
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    let lastError: any;
    for (let i = 0; i <= retries; i++) {
      try {
        const mod = await factory();
        if (mod && mod.default) {
          return { default: mod.default };
        }
        return { default: mod };
      } catch (err) {
        lastError = err;
        console.warn(`Dynamic import retry attempt ${i + 1}/${retries}:`, err);
        if (i < retries) {
          await new Promise((resolve) => setTimeout(resolve, interval * (i + 1)));
        }
      }
    }
    throw lastError;
  });
}

// Error boundary to catch any chunk loading failures gracefully
interface ToolErrorBoundaryProps {
  children: React.ReactNode;
  toolName?: string;
  onReset?: () => void;
}

interface ToolErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ToolErrorBoundary extends Component<ToolErrorBoundaryProps, ToolErrorBoundaryState> {
  constructor(props: ToolErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ToolErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ToolErrorBoundary caught dynamic import error:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[420px] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#DFE2DF] rounded-2xl p-6 sm:p-8 text-center shadow-2xs">
            <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-3.5">
              <AlertCircle className="w-5 h-5" strokeWidth={2} />
            </div>
            <h3 className="text-base sm:text-lg font-semibold text-[#202938]">
              Unable to load {this.props.toolName || 'tool workspace'}
            </h3>
            <p className="text-xs sm:text-[13px] text-[#667085] mt-1.5 leading-relaxed">
              The tool module could not be loaded due to a temporary network interruption or updated server asset.
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                onClick={this.handleRetry}
                className="px-4 py-2 bg-[#3867C8] hover:bg-[#2E57AD] text-white text-xs font-medium rounded-lg transition-colors cursor-pointer shadow-2xs"
              >
                Retry Loading
              </button>
              <button
                onClick={() => window.location.reload()}
                className="px-3.5 py-2 bg-[#F0F1ED] hover:bg-[#E8EDF5] text-[#202938] text-xs font-medium rounded-lg transition-colors cursor-pointer border border-[#DFE2DF]"
              >
                Refresh Page
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Lazily load full views for superior Core Web Vitals (LCP, INP, CLS)
const BlogView = lazyWithRetry(() => import('./components/BlogView').then((m) => ({ default: m.BlogView })));
const AboutView = lazyWithRetry(() => import('./components/AboutView').then((m) => ({ default: m.AboutView })));
const ContactView = lazyWithRetry(() => import('./components/ContactView').then((m) => ({ default: m.ContactView })));
const PrivacyPolicyView = lazyWithRetry(() => import('./components/PrivacyPolicyView').then((m) => ({ default: m.PrivacyPolicyView })));
const TermsView = lazyWithRetry(() => import('./components/TermsView').then((m) => ({ default: m.TermsView })));

// Lazily load heavy tools so homepage never bundles Tesseract, docx, mammoth, xlsx
const CompressTool = lazyWithRetry(() => import('./components/tools/CompressTool').then((m) => ({ default: m.CompressTool })));
const MergeTool = lazyWithRetry(() => import('./components/tools/MergeTool').then((m) => ({ default: (m as any).MergeTool || (m as any).default })));
const SplitTool = lazyWithRetry(() => import('./components/tools/SplitTool').then((m) => ({ default: m.SplitTool })));
const PdfToJpgTool = lazyWithRetry(() => import('./components/tools/PdfToJpgTool').then((m) => ({ default: m.PdfToJpgTool })));
const JpgToPdfTool = lazyWithRetry(() => import('./components/tools/JpgToPdfTool').then((m) => ({ default: m.JpgToPdfTool })));
const RotateTool = lazyWithRetry(() => import('./components/tools/RotateTool').then((m) => ({ default: m.RotateTool })));
const WatermarkTool = lazyWithRetry(() => import('./components/tools/WatermarkTool').then((m) => ({ default: m.WatermarkTool })));
const PageNumbersTool = lazyWithRetry(() => import('./components/tools/PageNumbersTool').then((m) => ({ default: m.PageNumbersTool })));

const OrganizeTool = lazyWithRetry(() => import('./components/tools/OrganizeTool').then((m) => ({ default: m.OrganizeTool })));
const CropTool = lazyWithRetry(() => import('./components/tools/CropTool').then((m) => ({ default: m.CropTool })));
const RepairTool = lazyWithRetry(() => import('./components/tools/RepairTool').then((m) => ({ default: m.RepairTool })));
const PdfToPdfaTool = lazyWithRetry(() => import('./components/tools/PdfToPdfaTool').then((m) => ({ default: m.PdfToPdfaTool })));
const ConvertOfficeTool = lazyWithRetry(() => import('./components/tools/ConvertOfficeTool').then((m) => ({ default: m.ConvertOfficeTool })));
const OfficeToPdfTool = lazyWithRetry(() => import('./components/tools/OfficeToPdfTool').then((m) => ({ default: m.OfficeToPdfTool })));
const HtmlToPdfTool = lazyWithRetry(() => import('./components/tools/HtmlToPdfTool').then((m) => ({ default: m.HtmlToPdfTool })));
const EditPdfTool = lazyWithRetry(() => import('./components/tools/EditPdfTool').then((m) => ({ default: m.EditPdfTool })));
const SignPdfTool = lazyWithRetry(() => import('./components/tools/SignPdfTool').then((m) => ({ default: m.SignPdfTool })));
const UnlockTool = lazyWithRetry(() => import('./components/tools/UnlockTool').then((m) => ({ default: m.UnlockTool })));
const ProtectTool = lazyWithRetry(() => import('./components/tools/ProtectTool').then((m) => ({ default: m.ProtectTool })));
const RedactTool = lazyWithRetry(() => import('./components/tools/RedactTool').then((m) => ({ default: m.RedactTool })));
const PdfFormsTool = lazyWithRetry(() => import('./components/tools/PdfFormsTool').then((m) => ({ default: m.PdfFormsTool })));
const ScanToPdfTool = lazyWithRetry(() => import('./components/tools/ScanToPdfTool').then((m) => ({ default: m.ScanToPdfTool })));
const OcrTool = lazyWithRetry(() => import('./components/tools/OcrTool').then((m) => ({ default: m.OcrTool })));
const CompareTool = lazyWithRetry(() => import('./components/tools/CompareTool').then((m) => ({ default: m.CompareTool })));

function parseCurrentPath(path: string): string {
  const clean = path.replace(/^\//, '').replace(/\/+$/, '');
  if (!clean || clean === 'tools') return 'home';
  if (clean === 'tools/organize-pdf') return 'tools-organize';
  if (clean === 'tools/convert-pdf') return 'tools-convert';
  if (clean === 'tools/compress-pdf') return 'tools-compress';
  if (clean === 'tools/edit-pdf') return 'tools-edit';
  if (clean === 'blog') return 'blog';
  if (clean.startsWith('blog/')) {
    const slug = clean.replace('blog/', '');
    return `blog-${slug}`;
  }
  if (clean === 'about') return 'about';
  if (clean === 'contact') return 'contact';
  if (clean === 'privacy-policy') return 'privacy-policy';
  if (clean === 'terms') return 'terms';

  // Check 29 PDF Tools
  const found = TOOLS.find((t) => t.slug === clean);
  if (found) return `tool-${found.slug}`;
  if (clean === 'add-watermark') return 'tool-watermark-pdf';
  if (clean === 'add-page-numbers') return 'tool-page-numbers';

  return 'home';
}

function ToolLoadingFallback() {
  return (
    <div className="min-h-[400px] flex items-center justify-center p-8">
      <div className="flex items-center gap-2.5 px-4 py-2 bg-white border border-[#DFE2DF] rounded-xl text-xs font-medium text-[#667085] shadow-2xs">
        <div className="w-4 h-4 border-2 border-[#3867C8] border-t-transparent rounded-full animate-spin" />
        <span>Loading workspace...</span>
      </div>
    </div>
  );
}

export default function App() {
  const [currentView, setCurrentView] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return parseCurrentPath(window.location.pathname);
    }
    return 'home';
  });

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [legalModalType, setLegalModalType] = useState<'privacy' | 'terms' | null>(null);

  // Global Ctrl + K / Cmd + K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Browser history popstate handler
  useEffect(() => {
    const handlePopState = () => {
      setCurrentView(parseCurrentPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Centralized SEO Update Effect (Titles, Descriptions, Canonical, OG, Twitter, Schema.org)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });

    let targetPath = '/';
    let title = 'PDFSolutions — All 29 Online PDF Tools | Free, Private & In-Browser';
    let description = 'Every PDF problem. One simple solution. A complete suite of 29 free, browser-based PDF tools to convert, edit, compress, merge, split, sign, and organize documents.';
    let currentTool: PDFTool | undefined;

    if (currentView.startsWith('tool-')) {
      const slug = currentView.replace('tool-', '');
      currentTool = TOOLS.find((t) => t.slug === slug || (slug === 'add-watermark' && t.slug === 'watermark-pdf') || (slug === 'add-page-numbers' && t.slug === 'page-numbers'));
      if (currentTool) {
        targetPath = `/${currentTool.slug}`;
        title = currentTool.metaTitle;
        description = currentTool.metaDesc;
      }
    } else if (currentView === 'tools' || currentView === 'home') {
      targetPath = '/';
      title = 'PDFSolutions — All 29 Online PDF Tools | Free, Private & In-Browser';
      description = 'Every PDF problem. One simple solution. A complete suite of 29 free, browser-based PDF tools to convert, edit, compress, merge, split, sign, and organize documents.';
    } else if (currentView === 'tools-organize') {
      targetPath = '/tools/organize-pdf';
      title = 'Organize PDF Tools - Merge, Split, Reorder & Rotate | PDFSolutions';
      description = 'Rearrange, combine, extract, rotate, and crop PDF document pages with zero file uploads. 100% client-side privacy.';
    } else if (currentView === 'tools-compress') {
      targetPath = '/tools/compress-pdf';
      title = 'Compress & Optimize PDF Tools - Reduce File Size | PDFSolutions';
      description = 'Compress, repair corrupted documents, and convert PDFs to ISO standard PDF/A archives in your web browser.';
    } else if (currentView === 'tools-convert') {
      targetPath = '/tools/convert-pdf';
      title = 'Convert PDF Tools - Office, Images & Web Pages | PDFSolutions';
      description = 'Convert PDFs to Word, Excel, PowerPoint, JPG, and Markdown. Transform DOCX, PPTX, XLSX, and images back into PDFs.';
    } else if (currentView === 'tools-edit') {
      targetPath = '/tools/edit-pdf';
      title = 'Edit & Protect PDF Tools - Sign, Watermark & Encrypt | PDFSolutions';
      description = 'Add text, shapes, digital signatures, watermark stamps, passwords, redaction, and form field inputs directly in your browser.';
    } else if (currentView === 'blog') {
      targetPath = '/blog';
      title = 'PDF Guides & Document Insights Blog | PDFSolutions';
      description = 'Expert guides on document security, WebAssembly in-browser processing, and PDF productivity.';
    } else if (currentView.startsWith('blog-')) {
      const blogSlug = currentView.replace('blog-', '');
      targetPath = `/blog/${blogSlug}`;
      // BlogView updates its own article-specific SEO tags and schema
    } else if (currentView === 'about') {
      targetPath = '/about';
      title = 'About PDFSolutions — 100% Client-Side PDF Tools';
      description = 'Learn why PDFSolutions was created: fast, secure, free PDF utilities running entirely inside your web browser.';
    } else if (currentView === 'contact') {
      targetPath = '/contact';
      title = 'Contact PDFSolutions — Inquiries & Technical Support';
      description = 'Get in touch with the PDFSolutions team for technical inquiries, bug reports, feature requests, or security feedback.';
    } else if (currentView === 'privacy-policy') {
      targetPath = '/privacy-policy';
      title = 'Privacy Policy — 100% Client-Side Security | PDFSolutions';
      description = 'Read our privacy guarantee: all PDF documents are processed strictly within your web browser via WebAssembly with zero server uploads.';
    } else if (currentView === 'terms') {
      targetPath = '/terms';
      title = 'Terms of Service — Legal & Usage Agreement | PDFSolutions';
      description = 'Review the terms and conditions governing the use of the PDFSolutions website and browser utilities.';
    }

    // Sync HTML Title, Meta Description, Canonical Link, Open Graph & Twitter Cards
    if (!currentView.startsWith('blog-')) {
      updateSeoTags({
        title,
        description,
        path: targetPath,
        ogType: 'website',
      });
    }

    // Update URL history state without full page reload
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }

    // Inject tool JSON-LD structured data
    const existingJsonLd = document.getElementById('tool-schema-jsonld');
    if (existingJsonLd) existingJsonLd.remove();

    if (currentTool) {
      const script = document.createElement('script');
      script.id = 'tool-schema-jsonld';
      script.type = 'application/ld+json';
      
      const structuredData: any = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebApplication',
            name: currentTool.name,
            url: getCanonicalUrl(`/${currentTool.slug}`),
            description: currentTool.metaDesc,
            applicationCategory: 'UtilitiesApplication',
            operatingSystem: 'All',
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'USD',
            },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Home',
                item: getCanonicalUrl('/'),
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'All Tools',
                item: getCanonicalUrl('/'),
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: currentTool.name,
                item: getCanonicalUrl(`/${currentTool.slug}`),
              },
            ],
          },
        ],
      };

      if (currentTool.faqs && currentTool.faqs.length > 0) {
        structuredData['@graph'].push({
          '@type': 'FAQPage',
          mainEntity: currentTool.faqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: f.answer,
            },
          })),
        });
      }

      script.text = JSON.stringify(structuredData);
      document.head.appendChild(script);
    } else if (currentView === 'home' || currentView === 'tools') {
      const script = document.createElement('script');
      script.id = 'tool-schema-jsonld';
      script.type = 'application/ld+json';
      const homeSchema = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebApplication',
            name: 'PDFSolutions',
            url: getCanonicalUrl('/'),
            description: 'A complete suite of 29 online tools to merge, split, compress, convert, edit, sign, and organize documents directly in your web browser with 100% privacy.',
            applicationCategory: 'UtilitiesApplication',
            operatingSystem: 'All',
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'USD',
            },
          },
          {
            '@type': 'ItemList',
            name: 'All 29 PDF Tools',
            description: 'Complete directory of free client-side PDF utilities.',
            itemListElement: TOOLS.map((t, idx) => ({
              '@type': 'ListItem',
              position: idx + 1,
              name: t.name,
              url: getCanonicalUrl(`/${t.slug}`),
            })),
          },
        ],
      };
      script.text = JSON.stringify(homeSchema);
      document.head.appendChild(script);
    }
  }, [currentView]);

  // Recently used tools tracking
  const [recentSlugs, setRecentSlugs] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('pdfsolutions_recent_tools');
        return stored ? JSON.parse(stored) : [];
      } catch {
        return [];
      }
    }
    return [];
  });

  const handleSelectTool = (slug: string) => {
    const canonicalSlug = slug === 'add-watermark' ? 'watermark-pdf' : slug === 'add-page-numbers' ? 'page-numbers' : slug;
    setCurrentView(`tool-${canonicalSlug}`);
    setRecentSlugs((prev) => {
      const next = [canonicalSlug, ...prev.filter((s) => s !== canonicalSlug)].slice(0, 4);
      try {
        localStorage.setItem('pdfsolutions_recent_tools', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Get current active tool model
  const activeToolSlug = currentView.startsWith('tool-') ? currentView.replace('tool-', '') : '';
  const currentToolData = TOOLS.find((t) => t.slug === activeToolSlug);

  return (
    <div className="min-h-screen flex flex-col bg-[#F0F1ED] text-[#202938] selection:bg-[#EDF3FF] selection:text-[#3867C8]">
      
      {/* Top Navigation Bar */}
      <Navbar
        currentView={currentView}
        onNavigate={(view) => setCurrentView(view)}
        onOpenSearch={() => setIsSearchOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {currentView === 'home' && (
          <HomeToolDirectory
            onSelectTool={handleSelectTool}
            recentSlugs={recentSlugs}
          />
        )}

        {/* CATEGORY DIRECTORY */}
        {currentView.startsWith('tools-') && (
          <AllToolsView
            initialCategory={
              currentView === 'tools-organize' ? 'organize' :
              currentView === 'tools-compress' ? 'optimize' :
              currentView === 'tools-convert' ? 'convert' :
              currentView === 'tools-edit' ? 'edit' : 'all'
            }
            onSelectTool={handleSelectTool}
            onNavigateHome={() => setCurrentView('home')}
            onNavigateCategory={(cat: ToolCategory | 'all') => {
              if (cat === 'all') setCurrentView('home');
              else if (cat === 'organize') setCurrentView('tools-organize');
              else if (cat === 'optimize') setCurrentView('tools-compress');
              else if (cat === 'convert') setCurrentView('tools-convert');
              else if (cat === 'edit') setCurrentView('tools-edit');
            }}
          />
        )}

        {/* BLOG VIEW (Articles & Listing) */}
        {currentView.startsWith('blog') && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <BlogView 
              currentSlug={currentView.startsWith('blog-') ? currentView.replace('blog-', '') : undefined}
              onNavigateBlog={(slug?: string) => {
                if (slug) setCurrentView(`blog-${slug}`);
                else setCurrentView('blog');
              }}
              onBackToHome={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* ABOUT VIEW */}
        {currentView === 'about' && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <AboutView 
              onBackToHome={() => setCurrentView('home')} 
              onExploreTools={() => setCurrentView('home')}
            />
          </Suspense>
        )}

        {/* CONTACT VIEW */}
        {currentView === 'contact' && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <ContactView 
              onBackToHome={() => setCurrentView('home')} 
              onExploreTools={() => setCurrentView('home')}
            />
          </Suspense>
        )}

        {/* PRIVACY POLICY VIEW */}
        {currentView === 'privacy-policy' && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <PrivacyPolicyView 
              onBackToHome={() => setCurrentView('home')} 
              onExploreTools={() => setCurrentView('home')}
            />
          </Suspense>
        )}

        {/* TERMS OF SERVICE VIEW */}
        {currentView === 'terms' && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <TermsView 
              onBackToHome={() => setCurrentView('home')} 
              onExploreTools={() => setCurrentView('home')}
            />
          </Suspense>
        )}

        {/* ========================================== */}
        {/* 29 INDIVIDUAL TOOL WORKSPACES               */}
        {/* ========================================== */}
        <ToolErrorBoundary toolName={currentToolData?.name} onReset={() => setCurrentView('home')}>

        {/* 1. Merge PDF */}
        {currentView === 'tool-merge-pdf' && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <MergeTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 2. Split PDF */}
        {currentView === 'tool-split-pdf' && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <SplitTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 3. Organize PDF */}
        {currentView === 'tool-organize-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <OrganizeTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 4. Rotate PDF */}
        {currentView === 'tool-rotate-pdf' && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <RotateTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 5. Crop PDF */}
        {currentView === 'tool-crop-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <CropTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 6. Compress PDF */}
        {currentView === 'tool-compress-pdf' && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <CompressTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 7. Repair PDF */}
        {currentView === 'tool-repair-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <RepairTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 8. PDF to PDF/A */}
        {currentView === 'tool-pdf-to-pdfa' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <PdfToPdfaTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 9. PDF to Word */}
        {currentView === 'tool-pdf-to-word' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <ConvertOfficeTool targetFormat="word" />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 10. PDF to PowerPoint */}
        {currentView === 'tool-pdf-to-powerpoint' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <ConvertOfficeTool targetFormat="powerpoint" />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 11. PDF to Excel */}
        {currentView === 'tool-pdf-to-excel' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <ConvertOfficeTool targetFormat="excel" />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 12. Word to PDF */}
        {currentView === 'tool-word-to-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <OfficeToPdfTool sourceType="word" />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 13. PowerPoint to PDF */}
        {currentView === 'tool-powerpoint-to-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <OfficeToPdfTool sourceType="powerpoint" />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 14. Excel to PDF */}
        {currentView === 'tool-excel-to-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <OfficeToPdfTool sourceType="excel" />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 15. PDF to JPG */}
        {currentView === 'tool-pdf-to-jpg' && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <PdfToJpgTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 16. JPG to PDF */}
        {currentView === 'tool-jpg-to-pdf' && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <JpgToPdfTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 17. HTML to PDF */}
        {currentView === 'tool-html-to-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <HtmlToPdfTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 18. PDF to Markdown */}
        {currentView === 'tool-pdf-to-markdown' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <ConvertOfficeTool targetFormat="markdown" />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 19. Edit PDF */}
        {currentView === 'tool-edit-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <EditPdfTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 20. Sign PDF */}
        {currentView === 'tool-sign-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <SignPdfTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 21. Watermark PDF */}
        {(currentView === 'tool-watermark-pdf' || currentView === 'tool-add-watermark') && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <WatermarkTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 22. Unlock PDF */}
        {currentView === 'tool-unlock-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <UnlockTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 23. Protect PDF */}
        {currentView === 'tool-protect-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <ProtectTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 24. Add Page Numbers */}
        {(currentView === 'tool-page-numbers' || currentView === 'tool-add-page-numbers') && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <PageNumbersTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 25. Redact PDF */}
        {currentView === 'tool-redact-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <RedactTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 26. PDF Forms */}
        {currentView === 'tool-pdf-forms' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <PdfFormsTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 27. Scan to PDF */}
        {currentView === 'tool-scan-to-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <ScanToPdfTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 28. OCR PDF */}
        {currentView === 'tool-ocr-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <OcrTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 29. Compare PDF */}
        {currentView === 'tool-compare-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('home')}
              onSelectTool={handleSelectTool}
            >
              <CompareTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}
        </ToolErrorBoundary>
      </main>

      {/* Global Footer */}
      <Footer
        onNavigate={(view) => setCurrentView(view)}
        onOpenContact={() => setCurrentView('contact')}
        onOpenPrivacy={() => setCurrentView('privacy-policy')}
        onOpenTerms={() => setCurrentView('terms')}
      />

      {/* Modals & Overlays */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectTool={handleSelectTool}
      />

      <ContactModal
        isOpen={isContactOpen}
        onClose={() => setIsContactOpen(false)}
      />

      <LegalModal
        type={legalModalType}
        onClose={() => setLegalModalType(null)}
      />
    </div>
  );
}
