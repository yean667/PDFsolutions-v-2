import { useState, useEffect } from 'react';
import { Search, ChevronRight, Filter, X } from 'lucide-react';
import { TOOLS, CATEGORIES } from '../data/toolsData';
import { ToolCard } from './ToolCard';
import { ToolCategory } from '../types';
import { updateSeoTags } from '../lib/seoConfig';

interface AllToolsViewProps {
  initialCategory?: ToolCategory | 'all';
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
  const [activeCategory, setActiveCategory] = useState<ToolCategory | 'all'>(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');

  // Sync category state when initialCategory prop changes
  useEffect(() => {
    setActiveCategory(initialCategory);
  }, [initialCategory]);

  // Sync SEO metadata based on active category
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
    } else if (activeCategory === 'convert') {
      updateSeoTags({
        title: 'Convert PDF Tools - Office, Images & Web Pages | PDFSolutions',
        description: 'Convert PDFs to Word, Excel, PowerPoint, JPG, and Markdown. Transform DOCX, PPTX, XLSX, and images back into PDFs.',
        path: '/tools/convert-pdf',
      });
    } else if (activeCategory === 'edit') {
      updateSeoTags({
        title: 'Edit & Protect PDF Tools - Sign, Watermark & Encrypt | PDFSolutions',
        description: 'Add text, shapes, digital signatures, watermark stamps, passwords, redaction, and form field inputs directly in your browser.',
        path: '/tools/edit-pdf',
      });
    } else {
      updateSeoTags({
        title: 'All 29 PDF Tools - Free, Private & In-Browser | PDFSolutions',
        description: 'Explore the complete collection of 29 browser-based PDF utilities: compress, merge, split, convert, rotate, sign, edit, and organize documents.',
        path: '/tools',
      });
    }
  }, [activeCategory]);

  const handleCategoryClick = (catId: ToolCategory | 'all') => {
    setActiveCategory(catId);
    if (onNavigateCategory) {
      onNavigateCategory(catId);
    }
  };

  const filteredTools = TOOLS.filter((tool) => {
    const matchesCategory = activeCategory === 'all' || tool.category === activeCategory;
    const matchesQuery = 
      tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.shortDesc.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.categoryLabel.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  const categoryGroups: { category: ToolCategory; label: string; slug: string }[] = [
    { category: 'organize', label: 'Organize PDF', slug: '/tools/organize-pdf' },
    { category: 'optimize', label: 'Compress & Optimize', slug: '/tools/compress-pdf' },
    { category: 'convert', label: 'Convert PDF', slug: '/tools/convert-pdf' },
    { category: 'edit', label: 'Edit & Protect', slug: '/tools/edit-pdf' },
    { category: 'advanced', label: 'Advanced Tools', slug: '/tools' },
  ];

  const getCategoryH1 = () => {
    switch (activeCategory) {
      case 'organize': return 'Organize PDF Tools';
      case 'optimize': return 'Compress & Optimize PDF Tools';
      case 'convert': return 'Convert PDF Tools';
      case 'edit': return 'Edit & Protect PDF Tools';
      case 'advanced': return 'Advanced PDF Tools';
      default: return 'All PDF Tools';
    }
  };

  const getCategoryDescription = () => {
    switch (activeCategory) {
      case 'organize':
        return 'Reorder, combine, extract, rotate, and trim PDF document pages in exact sequence.';
      case 'optimize':
        return 'Reduce PDF file sizes for email limits, rebuild damaged files, and convert to ISO PDF/A archives.';
      case 'convert':
        return 'Seamlessly transform PDFs to editable Word, Excel, PowerPoint, JPG, and Markdown files with zero server exposure.';
      case 'edit':
        return 'Annotate, sign, watermark, encrypt, redact sensitive data, and fill out interactive PDF forms.';
      case 'advanced':
        return 'Perform OCR text extraction, camera document scanning, and word-by-word document comparison.';
      default:
        return 'Comprehensive suite of 29 browser-based utilities. Convert, edit, compress, sign, and organize documents with 100% privacy and zero file uploads.';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 animate-fade-in font-sans">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#667085] mb-5">
        <a href="/" onClick={(e) => { e.preventDefault(); onNavigateHome(); }} className="hover:text-[#202938] transition-colors">
          Home
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
        {activeCategory === 'all' ? (
          <span className="text-[#202938] font-medium" aria-current="page">All Tools</span>
        ) : (
          <>
            <a 
              href="/tools" 
              onClick={(e) => { e.preventDefault(); handleCategoryClick('all'); }} 
              className="hover:text-[#202938] transition-colors"
            >
              All Tools
            </a>
            <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
            <span className="text-[#202938] font-medium" aria-current="page">{getCategoryH1()}</span>
          </>
        )}
      </nav>

      {/* Header Banner with Single Clear H1 */}
      <div className="max-w-3xl mb-8">
        <div className="flex items-center gap-2 text-xs font-medium text-[#667085] mb-2">
          <span className="text-[#3867C8] font-semibold">Directory</span>
          <span aria-hidden="true">·</span>
          <span>{activeCategory === 'all' ? 'Complete 29-Tool Suite' : 'Category Directory'}</span>
          <span aria-hidden="true">·</span>
          <span>In-Browser Processing</span>
        </div>
        <h1 className="text-[28px] sm:text-[34px] font-semibold text-[#202938] tracking-tight leading-tight">
          {getCategoryH1()}
        </h1>
        <p className="mt-1.5 text-[15px] text-[#667085] font-normal leading-relaxed">
          {getCategoryDescription()}
        </p>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 mb-8">
        {/* Category Controls with Crawlable URLs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {CATEGORIES.map((cat) => {
            const href = cat.id === 'all' ? '/tools' : `/${cat.slug}`;
            const isActive = activeCategory === cat.id;
            return (
              <a
                key={cat.id}
                href={href}
                onClick={(e) => {
                  e.preventDefault();
                  handleCategoryClick(cat.id);
                }}
                className={`h-9 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-[#3867C8] text-white shadow-xs'
                    : 'bg-white border border-[#DFE2DF] text-[#667085] hover:bg-[#E8EDF5] hover:text-[#202938]'
                }`}
              >
                <span>{cat.label}</span>
                <span className={`text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded ${
                  isActive 
                    ? 'bg-white/20 text-white' 
                    : 'bg-[#F0F1ED] text-[#667085]'
                }`}>
                  {cat.count}
                </span>
              </a>
            );
          })}
        </div>

        {/* Search Input Bar */}
        <div className="relative min-w-[220px] md:w-64">
          <Search className="w-3.5 h-3.5 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tools..."
            aria-label="Search PDF tools"
            className="w-full h-9 pl-8 pr-7 bg-white border border-[#DFE2DF] rounded-lg text-xs text-[#202938] placeholder-[#98A2B3] focus:border-[#3867C8] focus:ring-1 focus:ring-[#3867C8] outline-none transition-colors shadow-2xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#98A2B3] hover:text-[#202938] cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Grid Content */}
      {filteredTools.length === 0 ? (
        <div className="py-14 text-center bg-white rounded-xl border border-[#DFE2DF] p-8 shadow-2xs">
          <Filter className="w-6 h-6 text-[#98A2B3] mx-auto mb-2 opacity-50" strokeWidth={1.75} />
          <h3 className="text-sm font-semibold text-[#202938]">No tools matched your search</h3>
          <p className="text-xs text-[#667085] mt-1 max-w-sm mx-auto">
            Try adjusting your search query or reset the filter to view all 29 tools.
          </p>
          <button
            onClick={() => { handleCategoryClick('all'); setSearchQuery(''); }}
            className="mt-3.5 h-8 px-3.5 bg-white hover:bg-[#E8EDF5] border border-[#DFE2DF] text-[#202938] text-xs font-medium rounded-lg transition-colors cursor-pointer shadow-2xs"
          >
            Reset Filters
          </button>
        </div>
      ) : activeCategory === 'all' && !searchQuery ? (
        <div className="space-y-8">
          {categoryGroups.map((group) => {
            const groupTools = TOOLS.filter((t) => t.category === group.category);
            return (
              <div key={group.category} className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#DFE2DF] pb-2">
                  <a
                    href={group.slug}
                    onClick={(e) => {
                      e.preventDefault();
                      handleCategoryClick(group.category);
                    }}
                    className="text-[12px] font-semibold uppercase tracking-wider text-[#98A2B3] hover:text-[#3867C8] flex items-center gap-1.5 transition-colors"
                  >
                    <span>{group.label}</span>
                    <span className="text-[11px] font-normal font-mono normal-case">
                      ({groupTools.length})
                    </span>
                  </a>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                  {groupTools.map((tool) => (
                    <ToolCard
                      key={tool.id}
                      tool={tool}
                      variant="compact"
                      onClick={() => onSelectTool(tool.slug)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {filteredTools.map((tool) => (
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
