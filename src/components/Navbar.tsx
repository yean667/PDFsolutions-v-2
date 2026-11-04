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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-15 flex items-center justify-between">
        
        {/* Left: Brand Logo & Creator Badge */}
        <div className="flex items-center gap-3">
          <a 
            href="/"
            onClick={(e) => { e.preventDefault(); onNavigate('home'); }}
            className="flex items-center gap-2.5 cursor-pointer group select-none"
            aria-label="PDFSolutions Home"
          >
            <div className="w-8 h-8 rounded-lg bg-[#6756D9] flex items-center justify-center text-white shadow-xs transition-transform duration-150 group-hover:scale-105">
              <FileText className="w-4.5 h-4.5" strokeWidth={2.2} />
            </div>
            <span className="font-semibold text-base sm:text-lg tracking-tight text-[#242239]">
              PDF<span className="text-[#6756D9]">Solutions</span>
            </span>
          </a>

          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#EAE5FF] text-[#6756D9] border border-[#6756D9]/20 select-none">
            Built with <span className="text-rose-500 mx-0.5">♥</span> by Aru
          </span>
        </div>

        {/* Center: Compact Clean Navigation Links */}
        <nav className="hidden md:flex items-center gap-1.5" aria-label="Main Navigation">
          <a
            href="/"
            onClick={(e) => { e.preventDefault(); onNavigate('home'); }}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors duration-150 ${
              currentView === 'home'
                ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold'
                : 'text-[#69677D] hover:text-[#242239] hover:bg-[#EFEDFA]'
            }`}
          >
            Home
          </a>

          <a
            href="/tools"
            onClick={(e) => { e.preventDefault(); onNavigate('tools'); }}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors duration-150 ${
              currentView === 'tools' || currentView.startsWith('tools-')
                ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold'
                : 'text-[#69677D] hover:text-[#242239] hover:bg-[#EFEDFA]'
            }`}
          >
            All Tools
          </a>

          <a
            href="/blog"
            onClick={(e) => { e.preventDefault(); onNavigate('blog'); }}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors duration-150 ${
              currentView.startsWith('blog')
                ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold'
                : 'text-[#69677D] hover:text-[#242239] hover:bg-[#EFEDFA]'
            }`}
          >
            Blog
          </a>

          <a
            href="/about"
            onClick={(e) => { e.preventDefault(); onNavigate('about'); }}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors duration-150 ${
              currentView === 'about'
                ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold'
                : 'text-[#69677D] hover:text-[#242239] hover:bg-[#EFEDFA]'
            }`}
          >
            About
          </a>

          <a
            href="/contact"
            onClick={(e) => { e.preventDefault(); onNavigate('contact'); }}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors duration-150 ${
              currentView === 'contact'
                ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold'
                : 'text-[#69677D] hover:text-[#242239] hover:bg-[#EFEDFA]'
            }`}
          >
            Contact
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
                ? 'bg-[#EAE5FF] border-[#6756D9]/40 text-[#6756D9]'
                : 'bg-white hover:bg-[#EFEDFA] border-[#E5E1F0] hover:border-[#6756D9]/40 text-[#69677D] hover:text-[#242239]'
            }`}
            aria-label="Search tools"
            aria-expanded={isSearchOpen}
            aria-haspopup="dialog"
          >
            <Search className="w-3.5 h-3.5 text-[#69677D]" strokeWidth={1.75} />
            <span className="font-medium">Search tools</span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono text-[#69677D] bg-[#F5F3FF] border border-[#E5E1F0] rounded">
              ⌘K
            </kbd>
          </button>

          {/* Mobile Hamburger Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden w-8 h-8 rounded-lg flex items-center justify-center bg-white border border-[#E5E1F0] text-[#242239] hover:bg-[#EFEDFA] cursor-pointer shadow-2xs"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E5E1F0] bg-[#F5F3FF] px-4 py-3 space-y-2 max-h-[80vh] overflow-y-auto animate-in fade-in duration-150">
          <div className="flex justify-center pb-1">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-medium bg-[#EAE5FF] text-[#6756D9] border border-[#6756D9]/20">
              Built with <span className="text-rose-500">♥</span> by Aru
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <a
              href="/"
              onClick={(e) => { e.preventDefault(); onNavigate('home'); setMobileMenuOpen(false); }}
              className={`p-2 rounded-lg text-center text-xs sm:text-sm font-medium block transition-colors ${
                currentView === 'home' ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold' : 'text-[#242239] bg-white border border-[#E5E1F0] hover:bg-[#EFEDFA]'
              }`}
            >
              Home
            </a>
            <a
              href="/tools"
              onClick={(e) => { e.preventDefault(); onNavigate('tools'); setMobileMenuOpen(false); }}
              className={`p-2 rounded-lg text-center text-xs sm:text-sm font-medium block transition-colors ${
                currentView === 'tools' || currentView.startsWith('tools-') ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold' : 'text-[#242239] bg-white border border-[#E5E1F0] hover:bg-[#EFEDFA]'
              }`}
            >
              All Tools
            </a>
            <a
              href="/blog"
              onClick={(e) => { e.preventDefault(); onNavigate('blog'); setMobileMenuOpen(false); }}
              className={`p-2 rounded-lg text-center text-xs sm:text-sm font-medium block transition-colors ${
                currentView.startsWith('blog') ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold' : 'text-[#242239] bg-white border border-[#E5E1F0] hover:bg-[#EFEDFA]'
              }`}
            >
              Blog
            </a>
            <a
              href="/about"
              onClick={(e) => { e.preventDefault(); onNavigate('about'); setMobileMenuOpen(false); }}
              className={`p-2 rounded-lg text-center text-xs sm:text-sm font-medium block transition-colors ${
                currentView === 'about' ? 'bg-[#EAE5FF] text-[#6756D9] font-semibold' : 'text-[#242239] bg-white border border-[#E5E1F0] hover:bg-[#EFEDFA]'
              }`}
            >
              About
            </a>
            <a
              href="/contact"
              onClick={(e) => { e.preventDefault(); onNavigate('contact'); setMobileMenuOpen(false); }}
              className={`col-span-2 p-2 rounded-lg text-center text-xs sm:text-sm font-medium block transition-colors ${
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
