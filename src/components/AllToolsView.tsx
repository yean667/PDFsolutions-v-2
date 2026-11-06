import { useState, useEffect, useMemo, useRef } from 'react';
import { Search, Filter, X } from 'lucide-react';
import { TOOLS } from '../data/toolsData';
import { ToolCard } from './ToolCard';
import { PDFTool, ToolCategory } from '../types';
import { updateSeoTags } from '../lib/seoConfig';

export interface FilterCategory {
  id: string;
  label: string;
  toolSlugs: string[];
}

export const FILTER_CATEGORIES: FilterCategory[] = [
  {
    id: 'all',
    label: 'All Tools',
    toolSlugs: TOOLS.map((t) => t.slug),
  },
  {
    id: 'organize',
    label: 'Organize',
    toolSlugs: ['merge-pdf', 'split-pdf', 'organize-pdf', 'rotate-pdf', 'crop-pdf'],
  },
  {
    id: 'optimize',
    label: 'Optimize',
    toolSlugs: ['compress-pdf', 'repair-pdf', 'pdf-to-pdfa'],
  },
  {
    id: 'convert-to',
    label: 'Convert to PDF',
    toolSlugs: ['jpg-to-pdf', 'word-to-pdf', 'powerpoint-to-pdf', 'excel-to-pdf', 'html-to-pdf'],
  },
  {
    id: 'convert-from',
    label: 'Convert from PDF',
    toolSlugs: ['pdf-to-jpg', 'pdf-to-word', 'pdf-to-powerpoint', 'pdf-to-excel', 'pdf-to-markdown'],
  },
  {
    id: 'edit',
    label: 'Edit',
    toolSlugs: ['edit-pdf', 'invert-pdf', 'page-numbers', 'watermark-pdf', 'pdf-forms'],
  },
  {
    id: 'security',
    label: 'Security',
    toolSlugs: ['sign-pdf', 'unlock-pdf', 'protect-pdf', 'redact-pdf'],
  },
  {
    id: 'other',
    label: 'Other',
    toolSlugs: ['scan-to-pdf', 'ocr-pdf', 'compare-pdf'],
  },
];

interface AllToolsViewProps {
  initialCategory?: ToolCategory | 'all' | string;
  onSelectTool: (slug: string) => void;
  onNavigateHome: () => void;
  onNavigateCategory?: (category: ToolCategory | 'all') => void;
}

export function AllToolsView({ 
  initialCategory = 'all', 
  onSelectTool, 
  onNavigateHome,
  onNavigateCategory 
}: AllToolsViewProps) {
  const normalizeCategory = (cat: string): string => {
    if (cat === 'organize') return 'organize';
    if (cat === 'optimize') return 'optimize';
    if (cat === 'convert' || cat === 'convert-to') return 'convert-to';
    if (cat === 'convert-from') return 'convert-from';
    if (cat === 'edit') return 'edit';
    if (cat === 'security') return 'security';
    if (cat === 'advanced' || cat === 'other') return 'other';
    return 'all';
  };

  const [activeCategory, setActiveCategory] = useState<string>(() => normalizeCategory(initialCategory));
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setActiveCategory(normalizeCategory(initialCategory));
  }, [initialCategory]);

  useEffect(() => {
    if (activeCategory === 'organize') {
      updateSeoTags({
        title: 'Organize PDF Tools - Merge, Split, Reorder & Rotate | PDFSolutions',
        description: 'Rearrange, combine, extract, rotate, and crop PDF document pages with zero file uploads. 100% client-side privacy.',
        path: '/tools/organize-pdf',
      });
    } else if (activeCategory === 'optimize') {
      updateSeoTags({
        title: 'Compress & Optimize PDF Tools - Reduce File Size | PDFSolutions',
        description: 'Compress, repair corrupted documents, and convert PDFs to ISO standard PDF/A archives in your web browser.',
        path: '/tools/compress-pdf',
      });
    } else if (activeCategory === 'convert-to' || activeCategory === 'convert-from') {
      updateSeoTags({
        title: 'Convert PDF Tools - Office, Images & Web Pages | PDFSolutions',
        description: 'Convert PDFs to Word, Excel, PowerPoint, JPG, and Markdown. Transform DOCX, PPTX, XLSX, and images back into PDFs.',
        path: '/tools/convert-pdf',
      });
    } else if (activeCategory === 'edit') {
      updateSeoTags({
        title: 'Edit PDF Tools - Annotate, Sign & Number Pages | PDFSolutions',
        description: 'Add text, shapes, digital signatures, watermark stamps, passwords, redaction, and form field inputs directly in your browser.',
        path: '/tools/edit-pdf',
      });
    } else if (activeCategory === 'security') {
      updateSeoTags({
        title: 'PDF Security Tools - Password, Encrypt, Unlock & Redact | PDFSolutions',
        description: 'Electronically sign, unlock, protect, and permanently redact confidential PDF documents with 100% privacy.',
        path: '/tools/edit-pdf',
      });
    } else if (activeCategory === 'other') {
      updateSeoTags({
        title: 'Advanced PDF Tools - OCR, Scanner & Comparison | PDFSolutions',
        description: 'Perform OCR text extraction, camera document scanning, and word-by-word document comparison.',
        path: '/tools',
      });
    } else {
      updateSeoTags({
        title: 'All 30 PDF Tools - Free, Private & In-Browser | PDFSolutions',
        description: 'Explore the complete collection of 30 browser-based PDF utilities: compress, merge, split, convert, rotate, invert, sign, edit, and organize documents.',
        path: '/tools',
      });
    }
  }, [activeCategory]);

  const handleCategoryClick = (catId: string) => {
    setActiveCategory(catId);
    if (onNavigateCategory) {
      if (catId === 'organize') onNavigateCategory('organize');
      else if (catId === 'optimize') onNavigateCategory('optimize');
      else if (catId === 'convert-to' || catId === 'convert-from') onNavigateCategory('convert');
      else if (catId === 'edit' || catId === 'security') onNavigateCategory('edit');
      else if (catId === 'other') onNavigateCategory('advanced');
      else onNavigateCategory('all');
    }
  };

  const displayedTools = useMemo(() => {
    const activeFilterDef = FILTER_CATEGORIES.find((c) => c.id === activeCategory);
    const eligibleSlugs = activeFilterDef ? activeFilterDef.toolSlugs : FILTER_CATEGORIES[0].toolSlugs;
    
    let list = eligibleSlugs
      .map((slug) => TOOLS.find((t) => t.slug === slug))
      .filter(Boolean) as PDFTool[];

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((tool) => {
        return (
          tool.name.toLowerCase().includes(q) ||
          tool.shortDesc.toLowerCase().includes(q) ||
          tool.fullDesc.toLowerCase().includes(q) ||
          tool.categoryLabel.toLowerCase().includes(q) ||
          tool.features.some((f) => f.toLowerCase().includes(q))
        );
      });
    }

    return list;
  }, [activeCategory, searchQuery]);

  const activeCategoryObj = FILTER_CATEGORIES.find((c) => c.id === activeCategory);
  const activeCategoryLabel = activeCategoryObj?.label || 'All Tools';

  return (
    <div className="max-w-[1180px] mx-auto px-4 sm:px-7 py-10 sm:py-12 font-sans animate-fade-in">
      {/* Back link */}
      <button
        onClick={onNavigateHome}
        className="inline-flex items-center gap-1.5 text-[13px] text-[#56608a] hover:text-[#101936] font-medium mb-4 cursor-pointer transition-colors"
      >
        <span>← Back to homepage</span>
      </button>

      {/* Top Bar: Heading, category filter pills, and search */}
      <div data-reveal className="mb-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-['Bricolage_Grotesque'] text-[34px] sm:text-[44px] font-extrabold text-[#101936] tracking-[-0.025em] leading-[1.06]">
              Pick the job. Get the file.
            </h1>
            <p className="mt-2 text-[15px] text-[#56608a]">
              All 30 client-side PDF tools · Zero uploads · Works offline after load
            </p>
          </div>
          <span className="text-xs font-semibold text-[#101936] bg-[#ffd84d] px-3 py-1 rounded-full self-start sm:self-auto">
            {displayedTools.length} {displayedTools.length === 1 ? 'tool' : 'tools'}
          </span>
        </div>

        {/* Category Filter Bar + Search Input */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
            {FILTER_CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;

              return (
                <button
                  key={cat.id}
                  onClick={() => handleCategoryClick(cat.id)}
                  className={`h-9 px-3.5 rounded-full text-[13px] whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-[#101936] text-[#f6f7fb] font-semibold'
                      : 'bg-white border border-[#dde1f0] text-[#56608a] hover:bg-[#ffd84d] hover:border-[#ffd84d] hover:text-[#101936] font-medium'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="relative min-w-[220px] md:w-72 shrink-0">
            <Search 
              className="w-4 h-4 text-[#56608a] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" 
              strokeWidth={2} 
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={activeCategory === 'all' ? "Search all 30 tools..." : `Search in ${activeCategoryLabel}...`}
              aria-label="Search PDF tools"
              className="w-full h-9 pl-9 pr-8 bg-white border border-[#dde1f0] rounded-full text-[13px] text-[#101936] placeholder-[#56608a] focus:border-[#2f4bff] outline-none transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#56608a] hover:text-[#101936] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tools Grid */}
      {displayedTools.length === 0 ? (
        <div className="py-12 text-center bg-white rounded-[22px] border border-[#dde1f0] p-7 max-w-md mx-auto my-6 animate-fade-in">
          <div className="w-10 h-10 rounded-[12px] bg-[#ffd84d] flex items-center justify-center text-[#101936] mx-auto mb-3">
            <Filter className="w-4.5 h-4.5 text-[#101936]" strokeWidth={2} />
          </div>
          <h3 className="font-['Bricolage_Grotesque'] text-[18px] font-bold text-[#101936]">No tools found</h3>
          <p className="text-[13px] text-[#56608a] mt-1 leading-relaxed">
            {searchQuery 
              ? `No tools matched "${searchQuery}". Try different keywords or clear your search.`
              : 'No tools in this category.'}
          </p>
          <button
            onClick={() => {
              setActiveCategory('all');
              setSearchQuery('');
            }}
            className="mt-4 btn-pill text-xs px-4 py-2 cursor-pointer"
          >
            Show All 30 Tools
          </button>
        </div>
      ) : (
        <div
          key={activeCategory}
          className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-[14px] animate-fade-in"
        >
          {displayedTools.map((tool) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              variant="compact"
              onClick={() => onSelectTool(tool.slug)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
