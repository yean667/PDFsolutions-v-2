import { useState } from 'react';
import { 
  FileText, 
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
import { TOOLS } from '../data/toolsData';

interface NavbarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  onOpenSearch: () => void;
  isSearchOpen?: boolean;
}

export function Navbar({ 
  currentView, 
  onNavigate, 
  onOpenSearch,
  isSearchOpen = false
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const isHomeOrTools = currentView === 'home' || currentView === 'tools' || currentView.startsWith('tools-');

  return (
    <header className="sticky top-0 z-40 bg-[#F0F1ED]/95 backdrop-blur-md border-b border-[#DFE2DF] transition-colors font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-15 flex items-center justify-between">
        
        {/* Left: Brand Logo */}
        <a 
          href="/"
          onClick={(e) => { e.preventDefault(); onNavigate('home'); }}
          className="flex items-center gap-2.5 cursor-pointer group select-none"
          aria-label="PDFSolutions Home"
        >
          <div className="w-8 h-8 rounded-lg bg-[#3867C8] flex items-center justify-center text-white shadow-xs transition-transform duration-150 group-hover:scale-105">
            <FileText className="w-4.5 h-4.5" strokeWidth={2.2} />
          </div>
          <span className="font-semibold text-base sm:text-lg tracking-tight text-[#202938]">
            PDF<span className="text-[#3867C8]">Solutions</span>
          </span>
        </a>

        {/* Center: Compact Clean Navigation Links */}
        <nav className="hidden md:flex items-center gap-1.5" aria-label="Main Navigation">
          <a
            href="/"
            onClick={(e) => { e.preventDefault(); onNavigate('home'); }}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors duration-150 ${
              currentView === 'home'
                ? 'bg-[#EDF3FF] text-[#3867C8] font-semibold'
                : 'text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5]'
            }`}
          >
            Home
          </a>

          <a
            href="/tools"
            onClick={(e) => { e.preventDefault(); onNavigate('tools'); }}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors duration-150 ${
              currentView === 'tools' || currentView.startsWith('tools-')
                ? 'bg-[#EDF3FF] text-[#3867C8] font-semibold'
                : 'text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5]'
            }`}
          >
            All Tools
          </a>

          <a
            href="/blog"
            onClick={(e) => { e.preventDefault(); onNavigate('blog'); }}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors duration-150 ${
              currentView.startsWith('blog')
                ? 'bg-[#EDF3FF] text-[#3867C8] font-semibold'
                : 'text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5]'
            }`}
          >
            Blog
          </a>

          <a
            href="/about"
            onClick={(e) => { e.preventDefault(); onNavigate('about'); }}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors duration-150 ${
              currentView === 'about'
                ? 'bg-[#EDF3FF] text-[#3867C8] font-semibold'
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
            id="search-tools-trigger"
            onClick={onOpenSearch}
            className={`flex items-center gap-2.5 px-3 py-1.5 border rounded-lg text-xs transition-all duration-150 cursor-pointer shadow-2xs ${
              isSearchOpen
                ? 'bg-[#EDF3FF] border-[#3867C8]/40 text-[#3867C8]'
                : 'bg-white hover:bg-[#E8EDF5] border-[#DFE2DF] hover:border-[#3867C8]/40 text-[#667085] hover:text-[#202938]'
            }`}
            aria-label="Search tools"
            aria-expanded={isSearchOpen}
            aria-haspopup="dialog"
          >
            <Search className="w-3.5 h-3.5 text-[#667085]" strokeWidth={1.75} />
            <span className="font-medium">Search tools</span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono text-[#667085] bg-[#F0F1ED] border border-[#DFE2DF] rounded">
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
        <div className="md:hidden border-t border-[#DFE2DF] bg-[#F0F1ED] px-4 py-3 space-y-2 max-h-[80vh] overflow-y-auto animate-in fade-in duration-150">
          <div className="grid grid-cols-2 gap-1.5">
            <a
              href="/"
              onClick={(e) => { e.preventDefault(); onNavigate('home'); setMobileMenuOpen(false); }}
              className={`p-2 rounded-lg text-center text-xs sm:text-sm font-medium block transition-colors ${
                currentView === 'home' ? 'bg-[#EDF3FF] text-[#3867C8] font-semibold' : 'text-[#202938] bg-white border border-[#DFE2DF] hover:bg-[#E8EDF5]'
              }`}
            >
              Home
            </a>
            <a
              href="/tools"
              onClick={(e) => { e.preventDefault(); onNavigate('tools'); setMobileMenuOpen(false); }}
              className={`p-2 rounded-lg text-center text-xs sm:text-sm font-medium block transition-colors ${
                currentView === 'tools' || currentView.startsWith('tools-') ? 'bg-[#EDF3FF] text-[#3867C8] font-semibold' : 'text-[#202938] bg-white border border-[#DFE2DF] hover:bg-[#E8EDF5]'
              }`}
            >
              All Tools
            </a>
            <a
              href="/blog"
              onClick={(e) => { e.preventDefault(); onNavigate('blog'); setMobileMenuOpen(false); }}
              className={`p-2 rounded-lg text-center text-xs sm:text-sm font-medium block transition-colors ${
                currentView.startsWith('blog') ? 'bg-[#EDF3FF] text-[#3867C8] font-semibold' : 'text-[#202938] bg-white border border-[#DFE2DF] hover:bg-[#E8EDF5]'
              }`}
            >
              Blog
            </a>
            <a
              href="/about"
              onClick={(e) => { e.preventDefault(); onNavigate('about'); setMobileMenuOpen(false); }}
              className={`p-2 rounded-lg text-center text-xs sm:text-sm font-medium block transition-colors ${
                currentView === 'about' ? 'bg-[#EDF3FF] text-[#3867C8] font-semibold' : 'text-[#202938] bg-white border border-[#DFE2DF] hover:bg-[#E8EDF5]'
              }`}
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
                  className="flex items-center gap-2 p-2 rounded-lg bg-white hover:bg-[#E8EDF5] border border-[#DFE2DF] hover:border-[#3867C8]/30 text-xs font-medium text-[#202938] hover:text-[#3867C8] transition-colors shadow-2xs truncate"
                >
                  <div className="w-5 h-5 rounded flex items-center justify-center shrink-0 bg-[#F0F1ED] border border-[#DFE2DF]">
                    {getToolIcon(tool.iconName)}
                  </div>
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
