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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 font-sans">
      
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

        {/* Row 2: Category Filter Bar on Left + Search Input on Right (desktop) */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
          
          {/* Category Filter Buttons */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
            {CATEGORY_FILTERS.map((cat) => {
              const isActive = selectedCategory === cat.id;

              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`h-8 px-3 rounded-lg text-xs whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-[#3867C8] text-white shadow-2xs font-semibold'
                      : 'bg-white border border-[#DFE2DF] text-[#667085] hover:bg-[#E8EDF5] hover:text-[#202938] font-medium'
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
              placeholder={selectedCategory === 'all' ? "Search all tools..." : `Search in ${activeCategoryLabel}...`}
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
        <div className="py-12 text-center bg-white rounded-xl border border-[#DFE2DF] p-6 shadow-2xs max-w-sm mx-auto my-6">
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
              setSelectedCategory('all');
              setSearchQuery('');
            }}
            className="mt-3.5 h-7.5 px-3.5 bg-[#3867C8] hover:bg-[#2E57AD] text-white text-xs font-medium rounded-lg transition-colors cursor-pointer shadow-2xs"
          >
            Show All 29 Tools
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-3.5">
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
