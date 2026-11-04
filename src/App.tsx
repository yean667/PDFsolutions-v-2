import React, { useState, useEffect, lazy, Suspense, Component, ErrorInfo } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { 
  Zap, 
  ShieldCheck, 
  Layers, 
  ArrowRight, 
  Clock,
  AlertCircle
} from 'lucide-react';
import { TOOLS, BLOG_POSTS } from './data/toolsData';
import { PDFTool, ToolCategory } from './types';
import { Navbar } from './components/Navbar';
import { HeroIllustration } from './components/HeroIllustration';
import { ToolCard } from './components/ToolCard';
import { WhyUsSection } from './components/WhyUsSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { FaqSection } from './components/FaqSection';
import { Footer } from './components/Footer';
import { LoadingSpinner } from './components/ui/LoadingAnimations';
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

// Lazily load full views & modals for superior Core Web Vitals (LCP, INP, CLS)
const AllToolsView = lazyWithRetry(() => import('./components/AllToolsView').then((m) => ({ default: m.AllToolsView })));
const NotFoundView = lazyWithRetry(() => import('./components/NotFoundView').then((m) => ({ default: m.NotFoundView })));
const SearchModal = lazyWithRetry(() => import('./components/SearchModal').then((m) => ({ default: m.SearchModal })));
const ContactModal = lazyWithRetry(() => import('./components/ContactModal').then((m) => ({ default: m.ContactModal })));
const LegalModal = lazyWithRetry(() => import('./components/LegalModal').then((m) => ({ default: m.LegalModal })));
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
  if (!clean) return 'home';
  if (clean === 'tools') return 'tools';
  if (clean === 'tools/organize-pdf') return 'tools-organize';
  if (clean === 'tools/convert-pdf') return 'tools-convert';
  if (clean === 'tools/compress-pdf') return 'tools-compress';
  if (clean === 'tools/edit-pdf') return 'tools-edit';
  if (clean === 'blog') return 'blog';
  if (clean.startsWith('blog/')) {
    const slug = clean.replace('blog/', '');
    const foundBlog = BLOG_POSTS.find((b) => b.slug === slug);
    if (foundBlog) return `blog-${slug}`;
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

function ToolLoadingFallback() {
  return (
    <div className="min-h-[420px] flex items-center justify-center p-8 animate-fade-in">
      <div className="bg-white border border-[#E5E1F0] rounded-2xl px-8 py-7 shadow-2xs">
        <LoadingSpinner
          size="md"
          label="Loading workspace..."
          sublabel="Preparing local client-side tool environment"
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
    let title = 'PDFSolutions — Premium Online PDF Toolkit';
    let description = 'Every PDF problem. One simple solution. A complete suite of 29 private, browser-based PDF tools to compress, merge, split, convert, rotate, watermark, and edit your documents.';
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
      title = 'PDFSolutions — Premium Online PDF Toolkit';
      description = 'Every PDF problem. One simple solution. A complete suite of 29 private, browser-based PDF tools to compress, merge, split, convert, rotate, watermark, and edit your documents.';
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

  const scrollToPopular = () => {
    const el = document.getElementById('popular-tools-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    } else {
      setCurrentView('home');
      setTimeout(() => {
        document.getElementById('popular-tools-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  };

  // 8 Popular tools shown on homepage
  const popularTools = [
    TOOLS.find((t) => t.slug === 'compress-pdf')!,
    TOOLS.find((t) => t.slug === 'merge-pdf')!,
    TOOLS.find((t) => t.slug === 'split-pdf')!,
    TOOLS.find((t) => t.slug === 'pdf-to-jpg')!,
    TOOLS.find((t) => t.slug === 'jpg-to-pdf')!,
    TOOLS.find((t) => t.slug === 'edit-pdf')!,
    TOOLS.find((t) => t.slug === 'watermark-pdf')!,
    TOOLS.find((t) => t.slug === 'protect-pdf')!,
  ].filter(Boolean);

  // Get current active tool model
  const activeToolSlug = currentView.startsWith('tool-') ? currentView.replace('tool-', '') : '';
  const currentToolData = TOOLS.find((t) => t.slug === activeToolSlug);

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F3FF] text-[#242239] selection:bg-[#EAE5FF] selection:text-[#6756D9]">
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
            <section className="relative overflow-hidden pt-10 pb-14 sm:pt-16 sm:pb-20">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
                  
                  {/* Hero Left: Copy & CTAs */}
                  <div className="lg:col-span-7 space-y-5">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#69677D]">
                      <span className="text-[#6756D9] font-semibold">PDFSolutions</span>
                      <span aria-hidden="true">·</span>
                      <span>29 Client-Side PDF Utilities</span>
                      <span aria-hidden="true">·</span>
                      <span>100% Private</span>
                    </div>

                    <h1 className="text-3xl sm:text-4xl lg:text-[50px] font-semibold tracking-tight leading-[1.12] text-[#242239]">
                      Every PDF problem.<br />
                      One <span className="text-[#6756D9]">simple solution.</span>
                    </h1>

                    <p className="text-[15px] sm:text-base text-[#69677D] max-w-xl font-normal leading-relaxed">
                      A complete set of 29 PDF tools to convert, edit, compress, merge, sign, and manage your documents — private, fast, and running entirely inside your browser.
                    </p>

                    <div className="flex flex-wrap items-center gap-5 pt-1 text-[13px] text-[#242239] font-normal">
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded-md bg-[#EAE5FF] border border-[#6756D9]/20 flex items-center justify-center text-[#6756D9]">
                          <Zap className="w-3 h-3 text-[#6756D9]" strokeWidth={2} />
                        </div>
                        <span>Fast &amp; Local</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded-md bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#16845B]">
                          <ShieldCheck className="w-3 h-3 text-[#16845B]" strokeWidth={2} />
                        </div>
                        <span>Private &amp; In-Browser</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded-md bg-white border border-[#E5E1F0] flex items-center justify-center text-[#69677D]">
                          <Layers className="w-3 h-3 text-[#69677D]" strokeWidth={2} />
                        </div>
                        <span>No Account Required</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <a
                        href="/tools"
                        onClick={(e) => { e.preventDefault(); setCurrentView('tools'); }}
                        className="btn-primary-lift group h-11 px-6 bg-[#6756D9] hover:bg-[#5544C5] text-white font-medium text-sm rounded-xl flex items-center gap-2 transition-all duration-150 shadow-xs cursor-pointer inline-flex"
                      >
                        <span>Explore All 29 Tools</span>
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" strokeWidth={1.75} />
                      </a>

                      <button
                        onClick={scrollToPopular}
                        className="h-11 px-6 bg-white hover:bg-[#EFEDFA] border border-[#E5E1F0] hover:border-[#6756D9]/40 text-[#242239] font-medium text-sm rounded-xl transition-all duration-150 shadow-2xs cursor-pointer"
                      >
                        Popular Tools
                      </button>
                    </div>
                  </div>

                  {/* Hero Right: Interactive Visual Illustration */}
                  <div className="lg:col-span-5 flex justify-center">
                    <HeroIllustration onSelectTool={handleSelectTool} />
                  </div>

                </div>
              </div>
            </section>

            {/* POPULAR TOOLS SECTION */}
            <section id="popular-tools-section" className="py-12 sm:py-16 bg-[#EFEDFA] border-y border-[#E5E1F0]">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                
                {/* Recently Used Bar */}
                {recentSlugs.length > 0 && (
                  <div className="mb-6 p-2.5 sm:p-3 bg-white border border-[#E5E1F0] rounded-xl flex items-center justify-between gap-3 shadow-2xs">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#69677D]">
                      <Clock className="w-3.5 h-3.5 text-[#6756D9]" strokeWidth={2} />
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
                            className="px-2.5 py-1 bg-[#F5F3FF] hover:bg-[#EAE5FF] border border-[#E5E1F0] hover:border-[#6756D9]/50 text-xs font-medium text-[#242239] hover:text-[#6756D9] rounded-lg transition-colors duration-150 whitespace-nowrap shadow-2xs block"
                          >
                            {tool.name}
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Section Header */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                  <div>
                    <h2 className="text-[23px] sm:text-2xl font-semibold text-[#242239] tracking-tight">
                      Popular PDF Tools
                    </h2>
                    <p className="mt-1 text-sm text-[#69677D] font-normal">
                      The most frequently used document utilities, ready in your browser.
                    </p>
                  </div>

                  <a
                    href="/tools"
                    onClick={(e) => { e.preventDefault(); setCurrentView('tools'); }}
                    className="inline-flex items-center gap-1 text-sm font-medium text-[#6756D9] hover:text-[#5544C5] hover:underline self-start sm:self-auto cursor-pointer"
                  >
                    <span>View all 29 tools</span>
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </a>
                </div>

                {/* Popular Tool Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-8">
                  {popularTools.map((tool) => (
                    <ToolCard
                      key={tool.id}
                      tool={tool}
                      variant="popular"
                      onClick={() => handleSelectTool(tool.slug)}
                    />
                  ))}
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          </Suspense>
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
              onExploreTools={() => setCurrentView('tools')}
            />
          </Suspense>
        )}

        {/* CONTACT VIEW */}
        {currentView === 'contact' && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <ContactView 
              onBackToHome={() => setCurrentView('home')} 
              onExploreTools={() => setCurrentView('tools')}
            />
          </Suspense>
        )}

        {/* PRIVACY POLICY VIEW */}
        {currentView === 'privacy-policy' && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <PrivacyPolicyView 
              onBackToHome={() => setCurrentView('home')} 
              onExploreTools={() => setCurrentView('tools')}
            />
          </Suspense>
        )}

        {/* TERMS OF SERVICE VIEW */}
        {currentView === 'terms' && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <TermsView 
              onBackToHome={() => setCurrentView('home')} 
              onExploreTools={() => setCurrentView('tools')}
            />
          </Suspense>
        )}

        {/* 404 NOT FOUND VIEW */}
        {currentView === 'not-found' && (
          <Suspense fallback={<ToolLoadingFallback />}>
            <NotFoundView
              onNavigateHome={() => setCurrentView('home')}
              onNavigateTools={() => setCurrentView('tools')}
              onSelectTool={handleSelectTool}
            />
          </Suspense>
        )}

        {/* ========================================== */}
        {/* 29 INDIVIDUAL TOOL WORKSPACES               */}
        {/* ========================================== */}
        <ToolErrorBoundary toolName={currentToolData?.name} onReset={() => setCurrentView('tools')}>

        {/* 1. Merge PDF */}
        {currentView === 'tool-merge-pdf' && (
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
          <Suspense fallback={<ToolLoadingFallback />}>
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
