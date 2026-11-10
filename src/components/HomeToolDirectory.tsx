import { useState, useMemo, useRef } from 'react';
import { Search, X, Filter } from 'lucide-react';
import { TOOLS } from '../data/toolsData';
import { PDFTool } from '../types';
import { ToolCard } from './ToolCard';

export interface CategoryFilterItem {
  id: string;
  label: string;
  toolSlugs: string[];
}

export const CATEGORY_FILTERS: CategoryFilterItem[] = [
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

interface HomeToolDirectoryProps {
  onSelectTool: (slug: string) => void;
  recentSlugs?: string[];
}

export function HomeToolDirectory({ onSelectTool }: HomeToolDirectoryProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Filter tools based on active category and search query
  const displayedTools = useMemo(() => {
    // 1. Get eligible tool slugs based on category filter
    const activeFilter = CATEGORY_FILTERS.find((c) => c.id === selectedCategory);
    const eligibleSlugs = activeFilter ? activeFilter.toolSlugs : CATEGORY_FILTERS[0].toolSlugs;

    // Map to tool objects preserving clean order
    let list = eligibleSlugs
      .map((slug) => TOOLS.find((t) => t.slug === slug))
      .filter(Boolean) as PDFTool[];

    // 2. Filter by search query if present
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
  }, [selectedCategory, searchQuery]);

  const activeCategoryObj = CATEGORY_FILTERS.find((c) => c.id === selectedCategory);
  const activeCategoryLabel = activeCategoryObj?.label || 'All Tools';

  return (
    <div className="max-w-[1160px] mx-auto px-6 py-8 font-sans">
      
      {/* Compact Top Bar: Clean heading, category filters, and search aligned right */}
      <div className="mb-6 space-y-4">
        
        {/* Row 1: Small Clean Heading */}
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#101936] tracking-[-0.03em]">
            All PDF Tools
          </h1>
          <span className="text-[13px] text-[#56608a] font-bold hidden sm:inline">
            {displayedTools.length} {displayedTools.length === 1 ? 'tool' : 'tools'}
          </span>
        </div>

        {/* Row 2: Category Filter Bar on Left + Search Input on Right (desktop) */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          
          {/* Category Filter Buttons */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
            {CATEGORY_FILTERS.map((cat) => {
              const isActive = selectedCategory === cat.id;

              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`h-9 px-3.5 rounded-full text-[13px] whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer font-bold ${
                    isActive
                      ? 'bg-[#101936] text-white'
                      : 'bg-white border border-[#dde1f0] text-[#56608a] hover:border-[#2f4bff] hover:text-[#101936]'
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
              className="w-4 h-4 text-[#56608a] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" 
              strokeWidth={2} 
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={selectedCategory === 'all' ? "Search all tools..." : `Search in ${activeCategoryLabel}...`}
              aria-label="Search PDF tools"
              className="w-full h-9 pl-9 pr-8 bg-white border border-[#dde1f0] rounded-full text-[13px] text-[#101936] placeholder-[#56608a] focus:border-[#2f4bff] outline-none transition-colors font-medium"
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

      {/* Single Continuous Responsive Grid for All Tools (No category headings) */}
      {displayedTools.length === 0 ? (
        <div className="py-12 text-center bg-white rounded-[18px] border border-[#dde1f0] p-8 max-w-sm mx-auto my-6">
          <div className="w-10 h-10 rounded-[10px] bg-[#edf0ff] border border-[#dde1f0] flex items-center justify-center text-[#2f4bff] mx-auto mb-3">
            <Filter className="w-4 h-4 text-[#2f4bff]" strokeWidth={2} />
          </div>
          <h3 className="font-display text-[17px] font-bold text-[#101936]">No tools found</h3>
          <p className="text-[13.5px] text-[#56608a] mt-1 leading-relaxed">
            {searchQuery 
              ? `No tools matched "${searchQuery}". Try different keywords or clear your search.`
              : 'No tools in this category.'}
          </p>
          <button
            onClick={() => {
              setSelectedCategory('all');
              setSearchQuery('');
            }}
            className="mt-4 btn-pill btn-pill-primary text-[13px]"
          >
            Show All 30 Tools
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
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
