import { useState, useEffect, useRef } from 'react';
import { 
  FileText, 
  ChevronDown, 
  Search, 
  Menu, 
  X,
  Minimize2,
  Files,
  Scissors,
  Image,
  FileImage,
  RotateCw,
  Droplet,
  Binary,
  ArrowRight,
  LayoutGrid,
  Crop,
  Wrench,
  Archive,
  Presentation,
  Table,
  FileInput,
  Tv,
  FileSpreadsheet,
  Code,
  FileCode,
  PenTool,
  FileSignature,
  Unlock,
  Lock,
  Square,
  CheckSquare,
  Camera,
  ScanText,
  SplitSquareVertical,
  Sparkles,
  Languages
} from 'lucide-react';
import { TOOLS, CATEGORIES } from '../data/toolsData';

interface NavbarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  onOpenSearch: () => void;
}

export function Navbar({ 
  currentView, 
  onNavigate, 
  onOpenSearch
}: NavbarProps) {
  const [toolsDropdownOpen, setToolsDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setToolsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getToolIcon = (name: string) => {
    const props = { className: "w-3.5 h-3.5 text-[#667085] group-hover:text-[#3867C8] transition-colors", strokeWidth: 1.75 };
    switch (name) {
      case 'Minimize2': return <Minimize2 {...props} />;
      case 'Files': return <Files {...props} />;
      case 'Scissors': return <Scissors {...props} />;
      case 'Image': return <Image {...props} />;
      case 'FileImage': return <FileImage {...props} />;
      case 'RotateCw': return <RotateCw {...props} />;
      case 'Droplet': return <Droplet {...props} />;
      case 'Binary': return <Binary {...props} />;
      case 'LayoutGrid': return <LayoutGrid {...props} />;
      case 'Crop': return <Crop {...props} />;
      case 'Wrench': return <Wrench {...props} />;
      case 'Archive': return <Archive {...props} />;
      case 'FileText': return <FileText {...props} />;
      case 'Presentation': return <Presentation {...props} />;
      case 'Table': return <Table {...props} />;
      case 'FileInput': return <FileInput {...props} />;
      case 'Tv': return <Tv {...props} />;
      case 'FileSpreadsheet': return <FileSpreadsheet {...props} />;
      case 'Code': return <Code {...props} />;
      case 'FileCode': return <FileCode {...props} />;
      case 'PenTool': return <PenTool {...props} />;
      case 'FileSignature': return <FileSignature {...props} />;
      case 'Unlock': return <Unlock {...props} />;
      case 'Lock': return <Lock {...props} />;
      case 'Square': return <Square {...props} />;
      case 'CheckSquare': return <CheckSquare {...props} />;
      case 'Camera': return <Camera {...props} />;
      case 'ScanText': return <ScanText {...props} />;
      case 'SplitSquareVertical': return <SplitSquareVertical {...props} />;
      case 'Sparkles': return <Sparkles {...props} />;
      case 'Languages': return <Languages {...props} />;
      default: return <FileText {...props} />;
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F0F1ED]/95 backdrop-blur-md border-b border-[#DFE2DF] transition-colors font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-15 flex items-center justify-between">
        
        {/* Left: Brand Logo */}
        <a 
          href="/"
          onClick={(e) => { e.preventDefault(); onNavigate('home'); }}
          className="flex items-center gap-2.5 cursor-pointer group select-none"
        >
          <div className="w-8 h-8 rounded-lg bg-[#3867C8] flex items-center justify-center text-white shadow-xs transition-transform duration-150 group-hover:scale-105">
            <FileText className="w-4.5 h-4.5" strokeWidth={2.2} />
          </div>
          <span className="font-semibold text-base sm:text-lg tracking-tight text-[#202938]">
            PDF<span className="text-[#3867C8]">Solutions</span>
          </span>
        </a>

        {/* Center: Desktop Navigation Links with crawlable <a> tags */}
        <nav className="hidden md:flex items-center gap-1" aria-label="Main Navigation">
          <a
            href="/"
            onClick={(e) => { e.preventDefault(); onNavigate('home'); }}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors duration-150 ${
              currentView === 'home'
                ? 'bg-[#EDF3FF] text-[#3867C8]'
                : 'text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5]'
            }`}
          >
            Home
          </a>

          {/* All Tools Mega Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setToolsDropdownOpen(!toolsDropdownOpen)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg transition-colors duration-150 cursor-pointer ${
                currentView.startsWith('tools') || currentView.startsWith('tool-') || toolsDropdownOpen
                  ? 'bg-[#EDF3FF] text-[#3867C8]'
                  : 'text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5]'
              }`}
            >
              <span>All Tools</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-150 ${toolsDropdownOpen ? 'rotate-180 text-[#3867C8]' : 'text-[#667085]'}`} />
            </button>

            {/* Mega Dropdown Menu */}
            {toolsDropdownOpen && (
              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-[640px] max-h-[500px] overflow-y-auto bg-white border border-[#DFE2DF] rounded-xl shadow-xl p-4 grid grid-cols-3 gap-4 z-50 animate-in fade-in zoom-in-95 duration-100">
                {CATEGORIES.filter(c => c.id !== 'all').map((cat) => {
                  const categoryTools = TOOLS.filter(t => t.category === cat.id);
                  return (
                    <div key={cat.id} className="space-y-1">
                      <a
                        href={`/${cat.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(cat.id === 'organize' ? 'tools-organize' : cat.id === 'optimize' ? 'tools-compress' : cat.id === 'convert' ? 'tools-convert' : 'tools-edit');
                          setToolsDropdownOpen(false);
                        }}
                        className="text-[11px] font-semibold uppercase tracking-wider text-[#98A2B3] hover:text-[#3867C8] px-1 pb-1 border-b border-[#DFE2DF] block transition-colors"
                      >
                        {cat.label}
                      </a>
                      <div className="space-y-0.5 pt-0.5">
                        {categoryTools.map((tool) => (
                          <a
                            key={tool.id}
                            href={`/${tool.slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigate(`tool-${tool.slug}`);
                              setToolsDropdownOpen(false);
                            }}
                            className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[#E8EDF5] transition-colors duration-150 group block"
                          >
                            <div className="w-5 h-5 rounded-md flex items-center justify-center shrink-0 bg-[#F0F1ED] border border-[#DFE2DF] group-hover:border-[#3867C8]/30">
                              {getToolIcon(tool.iconName)}
                            </div>
                            <span className="text-[13px] font-medium text-[#202938] group-hover:text-[#3867C8] transition-colors truncate">
                              {tool.name}
                            </span>
                          </a>
                        ))}
                      </div>
                    </div>
                  );
                })}

                <div className="col-span-3 pt-2.5 border-t border-[#DFE2DF] flex items-center justify-between text-xs">
                  <span className="text-[#667085]">29 client-side PDF utilities</span>
                  <a
                    href="/tools"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('tools');
                      setToolsDropdownOpen(false);
                    }}
                    className="font-medium text-[#3867C8] hover:text-[#2E57AD] hover:underline flex items-center gap-1"
                  >
                    <span>View all 29 tools</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            )}
          </div>

          <a
            href="/blog"
            onClick={(e) => { e.preventDefault(); onNavigate('blog'); }}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors duration-150 ${
              currentView.startsWith('blog')
                ? 'bg-[#EDF3FF] text-[#3867C8]'
                : 'text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5]'
            }`}
          >
            Blog
          </a>

          <a
            href="/about"
            onClick={(e) => { e.preventDefault(); onNavigate('about'); }}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors duration-150 ${
              currentView === 'about'
                ? 'bg-[#EDF3FF] text-[#3867C8]'
                : 'text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5]'
            }`}
          >
            About
          </a>
        </nav>

        {/* Right: Search Tools Field & Mobile Menu Trigger */}
        <div className="flex items-center gap-2">
          {/* Quick Search Button */}
          <button
            onClick={onOpenSearch}
            className="flex items-center gap-2.5 px-3 py-1.5 bg-white hover:bg-[#E8EDF5] border border-[#DFE2DF] hover:border-[#3867C8]/40 rounded-lg text-xs text-[#667085] hover:text-[#202938] transition-all duration-150 cursor-pointer shadow-2xs"
            aria-label="Search tools"
          >
            <Search className="w-3.5 h-3.5 text-[#667085]" strokeWidth={1.75} />
            <span className="hidden sm:inline font-medium">Search tools</span>
            <kbd className="hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono text-[#667085] bg-[#F0F1ED] border border-[#DFE2DF] rounded">
              ⌘K
            </kbd>
          </button>

          {/* Mobile Hamburger Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden w-8 h-8 rounded-lg flex items-center justify-center bg-white border border-[#DFE2DF] text-[#202938] hover:bg-[#E8EDF5] cursor-pointer shadow-2xs"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#DFE2DF] bg-[#F0F1ED] px-4 py-3 space-y-2 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-1.5">
            <a
              href="/"
              onClick={(e) => { e.preventDefault(); onNavigate('home'); setMobileMenuOpen(false); }}
              className={`p-2 rounded-lg text-left text-sm font-medium block ${currentView === 'home' ? 'bg-[#EDF3FF] text-[#3867C8]' : 'text-[#202938] hover:bg-[#E8EDF5]'}`}
            >
              Home
            </a>
            <a
              href="/tools"
              onClick={(e) => { e.preventDefault(); onNavigate('tools'); setMobileMenuOpen(false); }}
              className={`p-2 rounded-lg text-left text-sm font-medium block ${currentView === 'tools' ? 'bg-[#EDF3FF] text-[#3867C8]' : 'text-[#202938] hover:bg-[#E8EDF5]'}`}
            >
              All Tools
            </a>
            <a
              href="/blog"
              onClick={(e) => { e.preventDefault(); onNavigate('blog'); setMobileMenuOpen(false); }}
              className={`p-2 rounded-lg text-left text-sm font-medium block ${currentView.startsWith('blog') ? 'bg-[#EDF3FF] text-[#3867C8]' : 'text-[#202938] hover:bg-[#E8EDF5]'}`}
            >
              Blog
            </a>
            <a
              href="/about"
              onClick={(e) => { e.preventDefault(); onNavigate('about'); setMobileMenuOpen(false); }}
              className={`p-2 rounded-lg text-left text-sm font-medium block ${currentView === 'about' ? 'bg-[#EDF3FF] text-[#3867C8]' : 'text-[#202938] hover:bg-[#E8EDF5]'}`}
            >
              About
            </a>
          </div>

          <div className="pt-2 border-t border-[#DFE2DF]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#98A2B3] mb-2 px-1">
              Popular Tools
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {TOOLS.filter(t => t.popular).map((tool) => (
                <a
                  key={tool.id}
                  href={`/${tool.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`tool-${tool.slug}`);
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-2 p-2 rounded-lg bg-white hover:bg-[#E8EDF5] border border-[#DFE2DF] hover:border-[#3867C8]/30 text-xs font-medium text-[#202938] hover:text-[#3867C8] transition-colors shadow-2xs block truncate"
                >
                  <span className="truncate">{tool.name}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
