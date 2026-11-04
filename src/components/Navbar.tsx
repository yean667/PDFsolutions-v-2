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
    const props = { className: "w-3.5 h-3.5 text-[#56608a] group-hover:text-[#2f4bff] transition-colors", strokeWidth: 1.85 };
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
    <header className="sticky top-0 z-40 bg-[#f6f7fb]/95 backdrop-blur-md border-b border-[#dde1f0] transition-colors font-sans">
      <div className="max-w-[1120px] mx-auto px-5 sm:px-6 h-[72px] flex items-center justify-between gap-4">
        
        {/* Left: Brand Logo & Creator Badge */}
        <div className="flex items-center gap-3 shrink-0 lg:flex-1 min-w-0">
          <a 
            href="/"
            onClick={(e) => { e.preventDefault(); onNavigate('home'); }}
            className="inline-flex items-center gap-2.5 cursor-pointer group select-none shrink-0"
            aria-label="PDFSolutions Home"
          >
            <i className="redesign-logo-mark transition-transform duration-200 group-hover:scale-105" aria-hidden="true" />
            <span className="font-display font-extrabold text-[20px] leading-none tracking-[-0.02em] text-[#101936]">
              PDFSolutions
            </span>
          </a>

          <span className="hidden sm:inline-flex items-center gap-1 h-6 px-2.5 rounded-full text-[11px] font-semibold leading-none bg-[#ffd84d]/35 text-[#101936] border border-[#101936]/15 select-none shrink-0">
            Built with <span className="text-rose-600 mx-0.5 leading-none">♥</span> by Aru
          </span>
        </div>

        {/* Center: Evenly Spaced Navigation Links (Blog intentionally omitted from header) */}
        <nav className="hidden md:flex items-center justify-center gap-6 lg:gap-7 shrink-0" aria-label="Main Navigation">
          <a
            href="/"
            onClick={(e) => { e.preventDefault(); onNavigate('home'); }}
            className={`text-[16px] leading-none transition-colors duration-150 py-1.5 ${
              currentView === 'home'
                ? 'text-[#101936] font-bold border-b-2 border-[#2f4bff]'
                : 'text-[#56608a] font-medium hover:text-[#101936]'
            }`}
          >
            Home
          </a>

          <a
            href="/tools"
            onClick={(e) => { e.preventDefault(); onNavigate('tools'); }}
            className={`text-[16px] leading-none transition-colors duration-150 py-1.5 ${
              currentView === 'tools' || currentView.startsWith('tools-')
                ? 'text-[#101936] font-bold border-b-2 border-[#2f4bff]'
                : 'text-[#56608a] font-medium hover:text-[#101936]'
            }`}
          >
            All Tools
          </a>

          <a
            href="/about"
            onClick={(e) => { e.preventDefault(); onNavigate('about'); }}
            className={`text-[16px] leading-none transition-colors duration-150 py-1.5 ${
              currentView === 'about'
                ? 'text-[#101936] font-bold border-b-2 border-[#2f4bff]'
                : 'text-[#56608a] font-medium hover:text-[#101936]'
            }`}
          >
            About
          </a>

          <a
            href="/contact"
            onClick={(e) => { e.preventDefault(); onNavigate('contact'); }}
            className={`text-[16px] leading-none transition-colors duration-150 py-1.5 ${
              currentView === 'contact'
                ? 'text-[#101936] font-bold border-b-2 border-[#2f4bff]'
                : 'text-[#56608a] font-medium hover:text-[#101936]'
            }`}
          >
            Contact
          </a>
        </nav>

        {/* Right: Search Tools Field, Open Tools Pill & Mobile Menu Trigger */}
        <div className="flex items-center justify-end gap-2.5 shrink-0 lg:flex-1">
          {/* Quick Search Button */}
          <button
            id="search-tools-trigger"
            onClick={onOpenSearch}
            className={`h-10 px-3.5 inline-flex items-center gap-2 border rounded-full text-xs leading-none transition-all duration-200 cursor-pointer ${
              isSearchOpen
                ? 'bg-[#eef1ff] border-[#2f4bff] text-[#101936] font-semibold'
                : 'bg-white hover:bg-[#eef1ff]/60 border-[#dde1f0] hover:border-[#2f4bff] text-[#56608a] hover:text-[#101936] font-medium'
            }`}
            aria-label="Search tools"
            aria-expanded={isSearchOpen}
            aria-haspopup="dialog"
          >
            <Search className="w-3.5 h-3.5 text-[#56608a] shrink-0" strokeWidth={2} />
            <span className="whitespace-nowrap">Search</span>
            <kbd className="hidden xl:inline-flex items-center justify-center h-5 px-1.5 text-[10px] font-mono leading-none text-[#56608a] bg-[#f6f7fb] border border-[#dde1f0] rounded-full">
              ⌘K
            </kbd>
          </button>

          {/* Reference Primary Pill CTA */}
          <a
            href="/tools"
            onClick={(e) => { e.preventDefault(); onNavigate('tools'); }}
            className="hidden sm:inline-flex items-center justify-center h-10 px-4.5 rounded-full bg-[#101936] hover:bg-[#2f4bff] text-[#f6f7fb] hover:text-white font-bold text-sm leading-none transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
          >
            Open tools
          </a>

          {/* Mobile Hamburger Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden w-10 h-10 rounded-full flex items-center justify-center bg-white border border-[#dde1f0] text-[#101936] hover:border-[#2f4bff] cursor-pointer shrink-0"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#dde1f0] bg-[#f6f7fb] px-4 py-4 space-y-3.5 max-h-[82vh] overflow-y-auto animate-slide-down">
          <div className="flex justify-center sm:hidden pb-0.5">
            <span className="inline-flex items-center gap-1 h-6 px-3 rounded-full text-[11px] font-semibold leading-none bg-[#ffd84d]/40 text-[#101936] border border-[#101936]/15">
              Built with <span className="text-rose-600">♥</span> by Aru
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a
              href="/"
              onClick={(e) => { e.preventDefault(); onNavigate('home'); setMobileMenuOpen(false); }}
              className={`h-10 px-3 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                currentView === 'home' ? 'bg-[#101936] text-[#f6f7fb]' : 'text-[#101936] bg-white border border-[#dde1f0] hover:border-[#2f4bff]'
              }`}
            >
              Home
            </a>
            <a
              href="/tools"
              onClick={(e) => { e.preventDefault(); onNavigate('tools'); setMobileMenuOpen(false); }}
              className={`h-10 px-3 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                currentView === 'tools' || currentView.startsWith('tools-') ? 'bg-[#101936] text-[#f6f7fb]' : 'text-[#101936] bg-white border border-[#dde1f0] hover:border-[#2f4bff]'
              }`}
            >
              All Tools
            </a>
            <a
              href="/about"
              onClick={(e) => { e.preventDefault(); onNavigate('about'); setMobileMenuOpen(false); }}
              className={`h-10 px-3 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                currentView === 'about' ? 'bg-[#101936] text-[#f6f7fb]' : 'text-[#101936] bg-white border border-[#dde1f0] hover:border-[#2f4bff]'
              }`}
            >
              About
            </a>
            <a
              href="/contact"
              onClick={(e) => { e.preventDefault(); onNavigate('contact'); setMobileMenuOpen(false); }}
              className={`h-10 px-3 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                currentView === 'contact' ? 'bg-[#101936] text-[#f6f7fb]' : 'text-[#101936] bg-white border border-[#dde1f0] hover:border-[#2f4bff]'
              }`}
            >
              Contact
            </a>
          </div>

          <div className="pt-2 border-t border-[#dde1f0]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#56608a] mb-2 px-1">
              Quick Open Tools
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
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-white hover:bg-[#eef1ff] border border-[#dde1f0] hover:border-[#2f4bff] text-xs font-semibold text-[#101936] hover:text-[#2f4bff] transition-colors truncate group"
                >
                  <div className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 bg-[#f6f7fb] border border-[#dde1f0]">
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
