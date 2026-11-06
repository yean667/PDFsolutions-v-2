import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense, Component, ErrorInfo } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { 
  ArrowRight, 
  Clock,
  AlertCircle
} from 'lucide-react';
import { TOOLS, BLOG_SLUGS } from './data/toolsData';
import { PDFTool, ToolCategory } from './types';
import { Navbar } from './components/Navbar';
import { HeroIllustration } from './components/HeroIllustration';
import { ToolCard } from './components/ToolCard';
import { Footer } from './components/Footer';
import { LoadingSpinner } from './components/ui/LoadingAnimations';
import { updateSeoTags, getCanonicalUrl } from './lib/seoConfig';
import { useScrollReveal } from './lib/useScrollReveal';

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
          <div className="max-w-md w-full bg-white border border-[#dde1f0] rounded-[22px] p-6 sm:p-8 text-center">
            <div className="w-11 h-11 rounded-[12px] bg-[#ffd84d] text-[#101936] flex items-center justify-center mx-auto mb-3.5">
              <AlertCircle className="w-5 h-5" strokeWidth={2} />
            </div>
            <h3 className="text-base sm:text-lg font-bold font-['Bricolage_Grotesque'] text-[#101936]">
              Unable to load {this.props.toolName || 'tool workspace'}
            </h3>
            <p className="text-xs sm:text-[13px] text-[#56608a] mt-1.5 leading-relaxed">
              The tool module could not be loaded due to a temporary network interruption or updated server asset.
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                onClick={this.handleRetry}
                className="btn-pill text-xs px-4 py-2 cursor-pointer"
              >
                Retry Loading
              </button>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-[#f6f7fb] hover:bg-[#ffd84d] text-[#101936] text-xs font-semibold rounded-full transition-colors cursor-pointer border border-[#dde1f0]"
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

// Synchronously import core layout sections & SEO views so all page content renders immediately for Googlebot WRS
import { WhyUsSection } from './components/WhyUsSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { FaqSection } from './components/FaqSection';
import { UniversalToolWorkspace } from './components/workspace/UniversalToolWorkspace';
import { ToolSeoContent } from './components/ToolSeoContent';
import { AllToolsView } from './components/AllToolsView';
import { NotFoundView } from './components/NotFoundView';
import { BlogView } from './components/BlogView';
import { AboutView } from './components/AboutView';
import { ContactView } from './components/ContactView';
import { PrivacyPolicyView } from './components/PrivacyPolicyView';
import { TermsView } from './components/TermsView';

// Lazily load modals on demand
const SearchModal = lazyWithRetry(() => import('./components/SearchModal').then((m) => ({ default: m.SearchModal })));
const ContactModal = lazyWithRetry(() => import('./components/ContactModal').then((m) => ({ default: m.ContactModal })));
const LegalModal = lazyWithRetry(() => import('./components/LegalModal').then((m) => ({ default: m.LegalModal })));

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
const InvertPdfTool = lazyWithRetry(() => import('./components/tools/InvertPdfTool').then((m) => ({ default: m.InvertPdfTool })));

function parseCurrentPath(path: string): string {
  const clean = path.replace(/^\//, '').replace(/\/+$/, '');
  if (!clean) return 'home';
  if (clean === 'tools') return 'tools';
  if (clean === 'tools/organize-pdf') return 'tools-organize';
  if (clean === 'tools/convert-pdf') return 'tools-convert';
  if (clean === 'tools/compress-pdf') return 'tools-compress';
  if (clean === 'tools/edit-pdf') return 'tools-edit';
  if (clean === 'blog') return 'blog';
  if (clean.startsWith('blog/')) {
    const slug = clean.replace('blog/', '');
    if (BLOG_SLUGS.includes(slug)) return `blog-${slug}`;
    return 'not-found';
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

  return 'not-found';
}

function ToolLoadingFallback({
  label = 'Preparing your workspace...',
  tool,
  onSelectTool,
}: {
  label?: string;
  tool?: PDFTool;
  onSelectTool?: (slug: string) => void;
}) {
  if (tool && onSelectTool) {
    return (
      <div className="max-w-[1040px] mx-auto px-4 sm:px-7 py-10 sm:py-12 animate-fade-in">
        <div className="mb-7">
          <h1 className="font-['Bricolage_Grotesque'] text-[34px] sm:text-[46px] font-extrabold text-[#101936] tracking-[-0.025em] leading-[1.05]">
            {tool.h1 || tool.name}
          </h1>
          <p className="text-[16px] text-[#56608a] mt-2.5 max-w-[58ch] font-normal leading-[1.55]">
            {tool.fullDesc}
          </p>
        </div>
        <div className="mb-8 min-h-[340px] flex items-center justify-center bg-white border border-[#dde1f0] rounded-[22px] p-8 shadow-xs">
          <LoadingSpinner
            size="md"
            label={label}
            sublabel="Initializing local in-browser PDF environment"
          />
        </div>
        <ToolSeoContent tool={tool} onSelectTool={onSelectTool} />
      </div>
    );
  }

  return (
    <div className="min-h-[420px] flex items-center justify-center p-8 animate-fade-in">
      <div className="bg-white border border-[#dde1f0] rounded-[22px] px-8 py-7 shadow-xs">
        <LoadingSpinner
          size="md"
          label={label}
          sublabel="Initializing local in-browser PDF environment"
        />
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
  const [isHeroDragging, setIsHeroDragging] = useState(false);
  const [compressInView, setCompressInView] = useState(false);

  // Subtle viewport scroll-reveal (14px upward fade-in, triggers once per element)
  useScrollReveal(currentView);

  // Animate wide Compress card Before/After bar when scrolled into view
  useEffect(() => {
    if (currentView !== 'home') {
      setCompressInView(false);
      return;
    }
    const el = document.getElementById('wide-compress-card');
    if (!el || typeof IntersectionObserver === 'undefined') {
      setCompressInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setCompressInView(true);
        });
      },
      { threshold: 0.3 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [currentView]);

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
    let title = 'PDFSolutions — Fast, private PDF tools in your browser';
    let description = 'Every PDF job, done in your browser. A complete suite of 29 private, browser-based PDF tools to compress, merge, split, convert, rotate, watermark, and edit your documents.';
    let currentTool: PDFTool | undefined;

    if (currentView.startsWith('tool-')) {
      const slug = currentView.replace('tool-', '');
      currentTool = TOOLS.find((t) => t.slug === slug || (slug === 'add-watermark' && t.slug === 'watermark-pdf') || (slug === 'add-page-numbers' && t.slug === 'page-numbers'));
      if (currentTool) {
        targetPath = `/${currentTool.slug}`;
        title = currentTool.metaTitle;
        description = currentTool.metaDesc;
      }
    } else if (currentView === 'home') {
      targetPath = '/';
      title = 'PDFSolutions — Fast, private PDF tools in your browser';
      description = 'Every PDF job, done in your browser. A complete suite of 29 private, browser-based PDF tools to compress, merge, split, convert, rotate, watermark, and edit your documents.';
    } else if (currentView === 'tools') {
      targetPath = '/tools';
      title = 'All 29 PDF Tools - Free, Private & In-Browser | PDFSolutions';
      description = 'Explore our complete suite of 29 online PDF tools. 100% private, free, and secure client-side document processing.';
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
    } else if (currentView === 'not-found') {
      targetPath = window.location.pathname;
      title = 'Page Not Found (404) | PDFSolutions';
      description = 'The page or tool you are looking for does not exist on PDFSolutions. Explore our complete suite of 29 free, browser-based PDF tools.';
    }

    const isNotFound = currentView === 'not-found';

    // Sync HTML Title, Meta Description, Canonical Link, Open Graph & Twitter Cards
    if (!currentView.startsWith('blog-')) {
      updateSeoTags({
        title,
        description,
        path: targetPath,
        ogType: 'website',
        noIndex: isNotFound,
      });
    }

    // Update URL history state without full page reload (keep requested path on 404)
    if (!isNotFound && window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
      try {
        const w = window as any;
        if (typeof w.gtag === 'function') {
          w.gtag('event', 'page_view', {
            page_title: title,
            page_path: targetPath,
            page_location: getCanonicalUrl(targetPath),
            send_to: 'G-BWHY0NC7DC',
          });
        }
      } catch {}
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
                item: getCanonicalUrl('/tools'),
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

  const handleSelectTool = useCallback((slug: string) => {
    const canonicalSlug = slug === 'add-watermark' ? 'watermark-pdf' : slug === 'add-page-numbers' ? 'page-numbers' : slug;
    setCurrentView(`tool-${canonicalSlug}`);
    setRecentSlugs((prev) => {
      const next = [canonicalSlug, ...prev.filter((s) => s !== canonicalSlug)].slice(0, 4);
      try {
        localStorage.setItem('pdfsolutions_recent_tools', JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  // Popular tools shown in the Bento grid alongside the wide Compress card
  const bentoTools = useMemo(
    () =>
      [
        TOOLS.find((t) => t.slug === 'merge-pdf')!,
        TOOLS.find((t) => t.slug === 'split-pdf')!,
        TOOLS.find((t) => t.slug === 'pdf-to-word')!,
        TOOLS.find((t) => t.slug === 'sign-pdf')!,
        TOOLS.find((t) => t.slug === 'edit-pdf')!,
        TOOLS.find((t) => t.slug === 'invert-pdf')!,
        TOOLS.find((t) => t.slug === 'pdf-to-jpg')!,
        TOOLS.find((t) => t.slug === 'jpg-to-pdf')!,
        TOOLS.find((t) => t.slug === 'watermark-pdf')!,
        TOOLS.find((t) => t.slug === 'protect-pdf')!,
        TOOLS.find((t) => t.slug === 'rotate-pdf')!,
      ].filter(Boolean),
    []
  );

  // Get current active tool model
  const activeToolSlug = currentView.startsWith('tool-') ? currentView.replace('tool-', '') : '';
  const currentToolData = TOOLS.find((t) => t.slug === activeToolSlug);

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f7fb] text-[#101936] selection:bg-[#ffd84d] selection:text-[#101936]">
      <Analytics />
      
      {/* Top Navigation Bar */}
      <Navbar
        currentView={currentView}
        onNavigate={(view) => setCurrentView(view)}
        onOpenSearch={() => setIsSearchOpen((prev) => !prev)}
        isSearchOpen={isSearchOpen}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {currentView === 'home' && (
          <div className="animate-fade-in">
            {/* HERO SECTION */}
            <section className="pt-12 pb-12 sm:pt-[72px] sm:pb-14">
              <div className="max-w-[1180px] mx-auto px-4 sm:px-7">
                <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-9 lg:gap-12 items-center">
                  
                  {/* Hero Left: Copy & Interactive Dropzone */}
                  <div data-reveal>
                    <h1 className="font-['Bricolage_Grotesque'] font-extrabold tracking-[-0.03em] leading-[1.03] text-[38px] sm:text-[52px] lg:text-[62px] text-[#101936]">
                      Every PDF job, done in your browser.
                    </h1>

                    <p className="mt-5 text-[17px] sm:text-[18px] text-[#56608a] max-w-[52ch] leading-[1.6]">
                      Merge, compress, split, sign and convert across 29 tools — with zero uploads. Your files never leave your device.
                    </p>

                    {/* Reference Hero Dropzone */}
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsHeroDragging(true);
                      }}
                      onDragLeave={() => setIsHeroDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsHeroDragging(false);
                        handleSelectTool('compress-pdf');
                      }}
                      onClick={() => handleSelectTool('compress-pdf')}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectTool('compress-pdf');
                        }
                      }}
                      className={`mt-7 bg-white border-2 border-dashed rounded-[20px] p-6 sm:p-7 transition-all duration-200 cursor-pointer select-none ${
                        isHeroDragging
                          ? 'border-[#2f4bff] scale-[1.015] shadow-[0_20px_50px_-20px_rgba(47,75,255,0.35)]'
                          : 'border-[#dde1f0] hover:border-[#2f4bff] hover:shadow-[0_20px_50px_-20px_rgba(16,25,54,0.12)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <strong className="block font-['Bricolage_Grotesque'] text-[18px] font-bold text-[#101936] tracking-[-0.01em]">
                            Drop a PDF here to start
                          </strong>
                          <span className="text-[14px] text-[#56608a]">
                            or pick a tool below — works offline after load
                          </span>
                        </div>
                        <span className="btn-pill shrink-0">Choose PDF</span>
                      </div>

                      <div
                        className="mt-[18px] pt-4 border-t border-[#dde1f0] flex flex-wrap items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {[
                          { label: 'Merge', slug: 'merge-pdf' },
                          { label: 'Compress', slug: 'compress-pdf' },
                          { label: 'Split', slug: 'split-pdf' },
                          { label: 'Sign', slug: 'sign-pdf' },
                          { label: 'PDF → Word', slug: 'pdf-to-word' },
                        ].map((chip) => (
                          <a
                            key={chip.slug}
                            href={`/${chip.slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              handleSelectTool(chip.slug);
                            }}
                            className="text-[13px] font-medium px-3 py-1.5 rounded-full bg-[#f6f7fb] text-[#101936] hover:bg-[#ffd84d] transition-colors cursor-pointer"
                          >
                            {chip.label}
                          </a>
                        ))}
                        <a
                          href="/tools"
                          onClick={(e) => {
                            e.preventDefault();
                            setCurrentView('tools');
                          }}
                          className="text-[13px] font-semibold px-3 py-1.5 rounded-full bg-[#f6f7fb] text-[#101936] hover:bg-[#ffd84d] transition-colors cursor-pointer"
                        >
                          All 29 tools →
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Hero Right: 3-Files-Fold-Into-1 Stage Animation */}
                  <div data-reveal className="flex justify-center">
                    <HeroIllustration onSelectTool={handleSelectTool} />
                  </div>

                </div>
              </div>
            </section>

            {/* TOOLS BENTO SECTION */}
            <section id="popular-tools-section" className="py-12 sm:py-16">
              <div className="max-w-[1180px] mx-auto px-4 sm:px-7">
                
                {/* Recently Used Bar */}
                {recentSlugs.length > 0 && (
                  <div className="mb-7 p-3 bg-white border border-[#dde1f0] rounded-[16px] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#56608a]">
                      <Clock className="w-3.5 h-3.5 text-[#2f4bff]" strokeWidth={2} />
                      <span>Recently Used:</span>
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                      {recentSlugs.map((slug) => {
                        const tool = TOOLS.find((t) => t.slug === slug);
                        if (!tool) return null;
                        return (
                          <a
                            key={slug}
                            href={`/${slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              handleSelectTool(slug);
                            }}
                            className="px-3 py-1 bg-[#f6f7fb] hover:bg-[#ffd84d] text-xs font-medium text-[#101936] rounded-full transition-colors duration-150 whitespace-nowrap block"
                          >
                            {tool.name}
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Section Header */}
                <div data-reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
                  <div>
                    <h2 className="font-['Bricolage_Grotesque'] text-[30px] sm:text-[38px] font-bold text-[#101936] tracking-[-0.025em] leading-[1.1]">
                      Pick the job. Get the file.
                    </h2>
                    <p className="mt-1.5 text-[14px] text-[#56608a]">
                      No watermarks · No file size tricks · Works offline after load
                    </p>
                  </div>

                  <a
                    href="/tools"
                    onClick={(e) => { e.preventDefault(); setCurrentView('tools'); }}
                    className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#2f4bff] hover:text-[#101936] transition-colors self-start sm:self-auto cursor-pointer"
                  >
                    <span>View all 30 tools</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]" strokeWidth={2} />
                  </a>
                </div>

                {/* 6-Column Bento Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-[14px]">
                  {/* Featured Wide Dark-Ink Compress Card (4 columns on lg) */}
                  <a
                    id="wide-compress-card"
                    data-reveal
                    href="/compress-pdf"
                    onClick={(e) => {
                      e.preventDefault();
                      handleSelectTool('compress-pdf');
                    }}
                    className="group lg:col-span-4 md:col-span-2 bg-[#101936] text-[#f6f7fb] border border-[#101936] hover:border-[#ffd84d] rounded-[18px] p-6 grid grid-cols-1 md:grid-cols-[1.1fr_1fr] gap-6 items-center transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:shadow-[0_18px_36px_-18px_rgba(16,25,54,0.22)] cursor-pointer no-underline"
                  >
                    <div className="flex flex-col gap-2.5">
                      <div className="w-[38px] h-[38px] rounded-[10px] bg-white/10 text-[#ffd84d] group-hover:bg-[#ffd84d] group-hover:text-[#101936] flex items-center justify-center font-['Bricolage_Grotesque'] font-bold text-[15px] transition-colors">
                        ↘
                      </div>
                      <h3 className="font-['Bricolage_Grotesque'] text-[22px] font-bold tracking-[-0.015em] text-[#f6f7fb] mt-1">
                        Compress PDF
                      </h3>
                      <p className="text-[14px] text-[#b4bce0] leading-[1.45]">
                        Shrink huge PDFs by up to 80% while keeping text razor-sharp. Great for email attachments and portals with strict upload caps.
                      </p>
                    </div>

                    <div className="bg-white/6 rounded-[12px] p-4 text-[12px]">
                      <div className="flex justify-between text-[#cfd5ee]">
                        <span>Before</span>
                        <strong>24.8 MB</strong>
                      </div>
                      <div className="h-2 rounded-full bg-white/12 overflow-hidden my-2">
                        <i className="block h-full w-full bg-white/35 rounded-full" />
                      </div>
                      <div className="flex justify-between text-[#cfd5ee] mt-2.5">
                        <span>After</span>
                        <strong className="text-[#ffd84d]">3.1 MB · −87%</strong>
                      </div>
                      <div className="h-2 rounded-full bg-white/12 overflow-hidden mt-2">
                        <i className={`compress-after-bar ${compressInView ? 'in-view' : ''}`} />
                      </div>
                    </div>
                  </a>

                  {/* Remaining Popular Tool Cards (2 columns each on lg) */}
                  {bentoTools.map((tool) => (
                    <div key={tool.id} className="lg:col-span-2">
                      <ToolCard
                        tool={tool}
                        variant="popular"
                        onClick={() => handleSelectTool(tool.slug)}
                      />
                    </div>
                  ))}
                </div>

              </div>
            </section>

            {/* PRIVACY SECTION (Exact Reference Match) */}
            <section id="privacy" className="py-16 sm:py-20 border-t border-[#dde1f0]">
              <div className="max-w-[1180px] mx-auto px-4 sm:px-7">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-9 lg:gap-12 items-center">
                  <div data-reveal>
                    <h2 className="font-['Bricolage_Grotesque'] text-[30px] sm:text-[40px] font-bold text-[#101936] tracking-[-0.025em] leading-[1.08] mb-3.5">
                      Your files never leave your device.
                    </h2>
                    <p className="text-[#56608a] text-[16px] leading-[1.65] max-w-[48ch]">
                      Every tool runs on WebAssembly inside this tab. Disconnect your Wi-Fi after the page loads and keep working — that's how you know we're not uploading anything.
                    </p>
                  </div>

                  <div data-reveal className="bg-white border border-[#dde1f0] rounded-[18px] p-5 sm:p-6 grid grid-cols-3 gap-2.5 text-center items-center">
                    <div className="p-3 sm:p-3.5 rounded-[12px] bg-[#f6f7fb] font-semibold text-[13px] text-[#101936]">
                      1. Your device
                      <small className="block font-normal text-[#56608a] text-[11px] mt-1">
                        PDF opened here
                      </small>
                    </div>
                    <div className="p-3 sm:p-3.5 rounded-[12px] bg-[#f6f7fb] font-semibold text-[13px] text-[#56608a] line-through opacity-55">
                      2. Server
                      <small className="block font-normal text-[#56608a] text-[11px] mt-1">
                        Skipped
                      </small>
                    </div>
                    <div className="p-3 sm:p-3.5 rounded-[12px] bg-[#f6f7fb] font-semibold text-[13px] text-[#101936]">
                      3. Your device
                      <small className="block font-normal text-[#56608a] text-[11px] mt-1">
                        Saved straight back
                      </small>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <WhyUsSection />
            <HowItWorksSection />
            <FaqSection />
          </div>
        )}

        {/* ALL TOOLS & CATEGORY DIRECTORY */}
        {(currentView === 'tools' || currentView.startsWith('tools-')) && (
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
              if (cat === 'all') setCurrentView('tools');
              else if (cat === 'organize') setCurrentView('tools-organize');
              else if (cat === 'optimize') setCurrentView('tools-compress');
              else if (cat === 'convert') setCurrentView('tools-convert');
              else if (cat === 'edit') setCurrentView('tools-edit');
            }}
          />
        )}

        {/* BLOG VIEW (Articles & Listing) */}
        {currentView.startsWith('blog') && (
          <BlogView 
            currentSlug={currentView.startsWith('blog-') ? currentView.replace('blog-', '') : undefined}
            onNavigateBlog={(slug?: string) => {
              if (slug) setCurrentView(`blog-${slug}`);
              else setCurrentView('blog');
            }}
            onBackToHome={() => setCurrentView('home')}
            onSelectTool={handleSelectTool}
          />
        )}

        {/* ABOUT VIEW */}
        {currentView === 'about' && (
          <AboutView 
            onBackToHome={() => setCurrentView('home')} 
            onExploreTools={() => setCurrentView('tools')}
          />
        )}

        {/* CONTACT VIEW */}
        {currentView === 'contact' && (
          <ContactView 
            onBackToHome={() => setCurrentView('home')} 
            onExploreTools={() => setCurrentView('tools')}
          />
        )}

        {/* PRIVACY POLICY VIEW */}
        {currentView === 'privacy-policy' && (
          <PrivacyPolicyView 
            onBackToHome={() => setCurrentView('home')} 
            onExploreTools={() => setCurrentView('tools')}
          />
        )}

        {/* TERMS OF SERVICE VIEW */}
        {currentView === 'terms' && (
          <TermsView 
            onBackToHome={() => setCurrentView('home')} 
            onExploreTools={() => setCurrentView('tools')}
          />
        )}

        {/* 404 NOT FOUND VIEW */}
        {currentView === 'not-found' && (
          <NotFoundView
            onNavigateHome={() => setCurrentView('home')}
            onNavigateTools={() => setCurrentView('tools')}
            onSelectTool={handleSelectTool}
          />
        )}

        {/* ========================================== */}
        {/* 29 INDIVIDUAL TOOL WORKSPACES               */}
        {/* ========================================== */}
        <ToolErrorBoundary toolName={currentToolData?.name} onReset={() => setCurrentView('tools')}>

        {/* 1. Merge PDF */}
        {currentView === 'tool-merge-pdf' && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <MergeTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 2. Split PDF */}
        {currentView === 'tool-split-pdf' && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <SplitTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 3. Organize PDF */}
        {currentView === 'tool-organize-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <OrganizeTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 4. Rotate PDF */}
        {currentView === 'tool-rotate-pdf' && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <RotateTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 5. Crop PDF */}
        {currentView === 'tool-crop-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <CropTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 6. Compress PDF */}
        {currentView === 'tool-compress-pdf' && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <CompressTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 7. Repair PDF */}
        {currentView === 'tool-repair-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <RepairTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 8. PDF to PDF/A */}
        {currentView === 'tool-pdf-to-pdfa' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <PdfToPdfaTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 9. PDF to Word */}
        {currentView === 'tool-pdf-to-word' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <ConvertOfficeTool targetFormat="word" />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 10. PDF to PowerPoint */}
        {currentView === 'tool-pdf-to-powerpoint' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <ConvertOfficeTool targetFormat="powerpoint" />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 11. PDF to Excel */}
        {currentView === 'tool-pdf-to-excel' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <ConvertOfficeTool targetFormat="excel" />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 12. Word to PDF */}
        {currentView === 'tool-word-to-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <OfficeToPdfTool sourceType="word" />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 13. PowerPoint to PDF */}
        {currentView === 'tool-powerpoint-to-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <OfficeToPdfTool sourceType="powerpoint" />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 14. Excel to PDF */}
        {currentView === 'tool-excel-to-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <OfficeToPdfTool sourceType="excel" />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 15. PDF to JPG */}
        {currentView === 'tool-pdf-to-jpg' && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <PdfToJpgTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 16. JPG to PDF */}
        {currentView === 'tool-jpg-to-pdf' && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <JpgToPdfTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 17. HTML to PDF */}
        {currentView === 'tool-html-to-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <HtmlToPdfTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 18. PDF to Markdown */}
        {currentView === 'tool-pdf-to-markdown' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <ConvertOfficeTool targetFormat="markdown" />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 19. Edit PDF */}
        {currentView === 'tool-edit-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <EditPdfTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 20. Sign PDF */}
        {currentView === 'tool-sign-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <SignPdfTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 21. Watermark PDF */}
        {(currentView === 'tool-watermark-pdf' || currentView === 'tool-add-watermark') && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <WatermarkTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 22. Unlock PDF */}
        {currentView === 'tool-unlock-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <UnlockTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 23. Protect PDF */}
        {currentView === 'tool-protect-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <ProtectTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 24. Add Page Numbers */}
        {(currentView === 'tool-page-numbers' || currentView === 'tool-add-page-numbers') && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <PageNumbersTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* 25. Redact PDF */}
        {currentView === 'tool-redact-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <RedactTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 26. PDF Forms */}
        {currentView === 'tool-pdf-forms' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <PdfFormsTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 27. Scan to PDF */}
        {currentView === 'tool-scan-to-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <ScanToPdfTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 28. OCR PDF */}
        {currentView === 'tool-ocr-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <OcrTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 29. Compare PDF */}
        {currentView === 'tool-compare-pdf' && currentToolData && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <UniversalToolWorkspace
              tool={currentToolData}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            >
              <CompareTool />
            </UniversalToolWorkspace>
          </Suspense>
        )}

        {/* 30. Invert PDF */}
        {currentView === 'tool-invert-pdf' && (
          <Suspense fallback={<ToolLoadingFallback tool={currentToolData} onSelectTool={handleSelectTool} />}>
            <InvertPdfTool
              onBack={() => setCurrentView('home')}
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            />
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

      {/* Modals & Overlays (Lazy-loaded on demand) */}
      {isSearchOpen && (
        <Suspense fallback={null}>
          <SearchModal
            isOpen={isSearchOpen}
            onClose={() => setIsSearchOpen(false)}
            onSelectTool={handleSelectTool}
          />
        </Suspense>
      )}

      {isContactOpen && (
        <Suspense fallback={null}>
          <ContactModal
            isOpen={isContactOpen}
            onClose={() => setIsContactOpen(false)}
          />
        </Suspense>
      )}

      {legalModalType && (
        <Suspense fallback={null}>
          <LegalModal
            type={legalModalType}
            onClose={() => setLegalModalType(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
