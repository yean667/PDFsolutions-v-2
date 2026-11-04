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
    toolSlugs: ['edit-pdf', 'page-numbers', 'watermark-pdf', 'pdf-forms'],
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
  onNavigateHome: _onNavigateHome,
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
        title: 'All 29 PDF Tools - Free, Private & In-Browser | PDFSolutions',
        description: 'Explore the complete collection of 29 browser-based PDF utilities: compress, merge, split, convert, rotate, sign, edit, and organize documents.',
        path: '/',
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 font-sans animate-fade-in">
      
      {/* Compact Top Bar: Clean heading, category filters, and search aligned right */}
      <div className="mb-4 sm:mb-5 space-y-3">
        
        {/* Row 1: Small Clean Heading */}
        <div className="flex items-center justify-between">
          <h1 className="text-xl sm:text-2xl font-semibold text-[#202938] tracking-tight">
            All PDF Tools
          </h1>
          <span className="text-xs text-[#667085] font-medium hidden sm:inline">
            {displayedTools.length} {displayedTools.length === 1 ? 'tool' : 'tools'}
          </span>
        </div>

        {/* Row 2: Category Filter Bar on Left + Search Input on Right */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
          
          {/* Category Filter Buttons */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
            {FILTER_CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;

              return (
                <button
                  key={cat.id}
                  onClick={() => handleCategoryClick(cat.id)}
                  className={`h-8 px-3 rounded-lg text-xs whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-[#3867C8] text-white shadow-xs font-semibold'
                      : 'bg-white border border-[#DFE2DF] text-[#667085] hover:bg-[#E8EDF5] hover:border-[#3867C8]/30 hover:text-[#202938] font-medium'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Search Input Aligned to Right on Desktop */}
          <div className="relative min-w-[200px] md:w-64 shrink-0">
            <Search 
              className="w-3.5 h-3.5 text-[#98A2B3] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" 
              strokeWidth={1.75} 
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={activeCategory === 'all' ? "Search all tools..." : `Search in ${activeCategoryLabel}...`}
              aria-label="Search PDF tools"
              className="w-full h-8 pl-8 pr-7 bg-white border border-[#DFE2DF] rounded-lg text-xs text-[#202938] placeholder-[#98A2B3] focus:border-[#3867C8] focus:ring-1 focus:ring-[#3867C8] outline-none transition-colors shadow-2xs"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#98A2B3] hover:text-[#202938] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

        </div>

      </div>

      {/* Single Continuous Responsive Grid for All Tools (No category headings) */}
      {displayedTools.length === 0 ? (
        <div className="py-12 text-center bg-white rounded-xl border border-[#DFE2DF] p-6 shadow-2xs max-w-sm mx-auto my-6 animate-fade-in">
          <div className="w-9 h-9 rounded-lg bg-[#EDF3FF] border border-[#3867C8]/20 flex items-center justify-center text-[#3867C8] mx-auto mb-2.5">
            <Filter className="w-4 h-4 text-[#3867C8]" strokeWidth={1.75} />
          </div>
          <h3 className="text-sm font-semibold text-[#202938]">No tools found</h3>
          <p className="text-xs text-[#667085] mt-1 leading-relaxed">
            {searchQuery 
              ? `No tools matched "${searchQuery}". Try different keywords or clear your search.`
              : 'No tools in this category.'}
          </p>
          <button
            onClick={() => {
              setActiveCategory('all');
              setSearchQuery('');
            }}
            className="mt-3.5 h-7.5 px-3.5 bg-[#3867C8] hover:bg-[#2E57AD] text-white text-xs font-medium rounded-lg transition-colors cursor-pointer shadow-2xs"
          >
            Show All 29 Tools
          </button>
        </div>
      ) : (
        <div
          key={activeCategory}
          className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-3.5 animate-fade-in"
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
