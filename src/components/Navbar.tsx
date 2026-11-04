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
    const props = { className: "w-3.5 h-3.5 text-[#69677D] group-hover:text-[#6756D9] transition-colors", strokeWidth: 1.75 };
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
    <header className="sticky top-0 z-40 bg-[#F5F3FF]/95 backdrop-blur-md border-b border-[#E5E1F0] transition-colors font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        
        {/* Left: Brand Logo & Creator Badge */}
        <div className="flex items-center gap-3 shrink-0 lg:flex-1 min-w-0">
          <a 
            href="/"
            onClick={(e) => { e.preventDefault(); onNavigate('home'); }}
            className="inline-flex items-center gap-2.5 cursor-pointer group select-none shrink-0"
            aria-label="PDFSolutions Home"
          >
            <img 
              src="/logo.png" 
              alt="PDFSolutions Logo" 
              className="w-8 h-8 rounded-lg object-contain transition-transform duration-150 group-hover:scale-105 shrink-0" 
            />
            <span className="font-semibold text-base sm:text-[17px] leading-none tracking-tight text-[#242239]">
              PDF<span className="text-[#6756D9]">Solutions</span>
            </span>
          </a>

          <span className="hidden sm:inline-flex items-center gap-1 h-6 px-2.5 rounded-full text-[11px] font-medium leading-none bg-[#EAE5FF] text-[#6756D9] border border-[#6756D9]/20 select-none shrink-0">
            Built with <span className="text-rose-500 mx-0.5 leading-none">♥</span> by Aru
          </span>
        </div>

        {/* Center: Evenly Spaced Navigation Links */}
        <nav className="hidden md:flex items-center justify-center gap-1 lg:gap-2 shrink-0" aria-label="Main Navigation">
          <a
            href="/"
            onClick={(e) => { e.preventDefault(); onNavigate('home'); }}
            className={`h-9 px-3.5 inline-flex items-center justify-center text-sm leading-none rounded-lg transition-colors duration-150 ${
              currentView === 'home'
                ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold'
                : 'text-[#69677D] font-medium hover:text-[#242239] hover:bg-[#EFEDFA]'
            }`}
          >
            Home
          </a>

          <a
            href="/tools"
            onClick={(e) => { e.preventDefault(); onNavigate('tools'); }}
            className={`h-9 px-3.5 inline-flex items-center justify-center text-sm leading-none rounded-lg transition-colors duration-150 ${
              currentView === 'tools' || currentView.startsWith('tools-')
                ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold'
                : 'text-[#69677D] font-medium hover:text-[#242239] hover:bg-[#EFEDFA]'
            }`}
          >
            All Tools
          </a>

          <a
            href="/about"
            onClick={(e) => { e.preventDefault(); onNavigate('about'); }}
            className={`h-9 px-3.5 inline-flex items-center justify-center text-sm leading-none rounded-lg transition-colors duration-150 ${
              currentView === 'about'
                ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold'
                : 'text-[#69677D] font-medium hover:text-[#242239] hover:bg-[#EFEDFA]'
            }`}
          >
            About
          </a>

          <a
            href="/contact"
            onClick={(e) => { e.preventDefault(); onNavigate('contact'); }}
            className={`h-9 px-3.5 inline-flex items-center justify-center text-sm leading-none rounded-lg transition-colors duration-150 ${
              currentView === 'contact'
                ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold'
                : 'text-[#69677D] font-medium hover:text-[#242239] hover:bg-[#EFEDFA]'
            }`}
          >
            Contact
          </a>
        </nav>

        {/* Right: Search Tools Field & Mobile Menu Trigger */}
        <div className="flex items-center justify-end gap-2 shrink-0 lg:flex-1">
          {/* Quick Search Button */}
          <button
            id="search-tools-trigger"
            onClick={onOpenSearch}
            className={`h-9 px-3.5 inline-flex items-center gap-2.5 border rounded-lg text-xs leading-none transition-all duration-150 cursor-pointer shadow-2xs ${
              isSearchOpen
                ? 'bg-[#EAE5FF] border-[#6756D9]/40 text-[#6756D9]'
                : 'bg-white hover:bg-[#EFEDFA] border-[#E5E1F0] hover:border-[#6756D9]/40 text-[#69677D] hover:text-[#242239]'
            }`}
            aria-label="Search tools"
            aria-expanded={isSearchOpen}
            aria-haspopup="dialog"
          >
            <Search className="w-3.5 h-3.5 text-[#69677D] shrink-0" strokeWidth={1.75} />
            <span className="font-medium whitespace-nowrap">Search tools</span>
            <kbd className="hidden sm:inline-flex items-center justify-center h-5 px-1.5 text-[10px] font-mono leading-none text-[#69677D] bg-[#F5F3FF] border border-[#E5E1F0] rounded">
              ⌘K
            </kbd>
          </button>

          {/* Mobile Hamburger Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden w-9 h-9 rounded-lg flex items-center justify-center bg-white border border-[#E5E1F0] text-[#242239] hover:bg-[#EFEDFA] cursor-pointer shadow-2xs shrink-0"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E5E1F0] bg-[#F5F3FF] px-4 py-3.5 space-y-3 max-h-[80vh] overflow-y-auto animate-slide-down">
          <div className="flex justify-center sm:hidden pb-0.5">
            <span className="inline-flex items-center gap-1 h-6 px-3 rounded-full text-[11px] font-medium leading-none bg-[#EAE5FF] text-[#6756D9] border border-[#6756D9]/20">
              Built with <span className="text-rose-500">♥</span> by Aru
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a
              href="/"
              onClick={(e) => { e.preventDefault(); onNavigate('home'); setMobileMenuOpen(false); }}
              className={`h-9 px-3 rounded-lg flex items-center justify-center text-xs sm:text-sm font-medium transition-colors ${
                currentView === 'home' ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold' : 'text-[#242239] bg-white border border-[#E5E1F0] hover:bg-[#EFEDFA]'
              }`}
            >
              Home
            </a>
            <a
              href="/tools"
              onClick={(e) => { e.preventDefault(); onNavigate('tools'); setMobileMenuOpen(false); }}
              className={`h-9 px-3 rounded-lg flex items-center justify-center text-xs sm:text-sm font-medium transition-colors ${
                currentView === 'tools' || currentView.startsWith('tools-') ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold' : 'text-[#242239] bg-white border border-[#E5E1F0] hover:bg-[#EFEDFA]'
              }`}
            >
              All Tools
            </a>
            <a
              href="/about"
              onClick={(e) => { e.preventDefault(); onNavigate('about'); setMobileMenuOpen(false); }}
              className={`h-9 px-3 rounded-lg flex items-center justify-center text-xs sm:text-sm font-medium transition-colors ${
                currentView === 'about' ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold' : 'text-[#242239] bg-white border border-[#E5E1F0] hover:bg-[#EFEDFA]'
              }`}
            >
              About
            </a>
            <a
              href="/contact"
              onClick={(e) => { e.preventDefault(); onNavigate('contact'); setMobileMenuOpen(false); }}
              className={`h-9 px-3 rounded-lg flex items-center justify-center text-xs sm:text-sm font-medium transition-colors ${
                currentView === 'contact' ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold' : 'text-[#242239] bg-white border border-[#E5E1F0] hover:bg-[#EFEDFA]'
              }`}
            >
              Contact
            </a>
          </div>

          <div className="pt-2 border-t border-[#E5E1F0]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#89869C] mb-2 px-1">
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
                  className="flex items-center gap-2 p-2 rounded-lg bg-white hover:bg-[#EFEDFA] border border-[#E5E1F0] hover:border-[#6756D9]/30 text-xs font-medium text-[#242239] hover:text-[#6756D9] transition-colors shadow-2xs truncate"
                >
                  <div className="w-5 h-5 rounded flex items-center justify-center shrink-0 bg-[#F5F3FF] border border-[#E5E1F0]">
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
