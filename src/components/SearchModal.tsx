import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  X, 
  ArrowRight, 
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
  FileText, 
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
  Languages,
  Contrast
} from 'lucide-react';
import { TOOLS } from '../data/toolsData';
import { PDFTool } from '../types';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTool: (toolSlug: string) => void;
}

export function SearchModal({ isOpen, onClose, onSelectTool }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const pointerDownOnBackdropRef = useRef(false);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);

  const q = query.trim().toLowerCase();
  const filteredTools = TOOLS.filter(
    (tool) =>
      tool.name.toLowerCase().includes(q) ||
      tool.shortDesc.toLowerCase().includes(q) ||
      tool.fullDesc.toLowerCase().includes(q) ||
      tool.categoryLabel.toLowerCase().includes(q) ||
      tool.features.some((f) => f.toLowerCase().includes(q))
  );

  // Focus management and keyboard focus restoration
  useEffect(() => {
    if (isOpen) {
      previousActiveElementRef.current = (document.activeElement as HTMLElement) || null;
      const timer = setTimeout(() => inputRef.current?.focus(), 50);
      setSelectedIndex(0);
      return () => clearTimeout(timer);
    } else {
      setQuery('');
      const targetElem = previousActiveElementRef.current || document.getElementById('search-tools-trigger');
      if (targetElem && typeof targetElem.focus === 'function') {
        setTimeout(() => targetElem.focus(), 0);
      }
    }
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Global escape key listener to reliably close modal from anywhere
  useEffect(() => {
    if (!isOpen) return;
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown, true);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown, true);
  }, [isOpen, onClose]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % (filteredTools.length || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredTools.length) % (filteredTools.length || 1));
    } else if (e.key === 'Enter' && filteredTools[selectedIndex]) {
      e.preventDefault();
      onSelectTool(filteredTools[selectedIndex].slug);
      onClose();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const handleBackdropPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target === backdropRef.current) {
      pointerDownOnBackdropRef.current = true;
    } else {
      pointerDownOnBackdropRef.current = false;
    }
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === backdropRef.current && pointerDownOnBackdropRef.current) {
      onClose();
    }
    pointerDownOnBackdropRef.current = false;
  };

  if (!isOpen) return null;

  const renderIcon = (tool: PDFTool) => {
    const props = { className: "w-4 h-4 text-[#101936]", strokeWidth: 2 };
    switch (tool.iconName) {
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
      case 'Contrast': return <Contrast {...props} />;
      default: return <FileText {...props} />;
    }
  };

  return (
    <div 
      ref={backdropRef}
      onClick={handleBackdropClick}
      onPointerDown={handleBackdropPointerDown}
      className="fixed inset-0 z-50 bg-[#101936]/45 backdrop-blur-xs flex items-start justify-center p-4 pt-16 sm:pt-24 animate-fade-in"
    >
      <div 
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white border border-[#dde1f0] rounded-[22px] shadow-[0_24px_60px_-20px_rgba(16,25,54,0.3)] overflow-hidden animate-scale-in"
        onKeyDown={handleKeyDown}
        role="dialog"
        aria-modal="true"
        aria-label="Search tools"
      >
        {/* Input Bar */}
        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-[#dde1f0]">
          <Search className="w-4 h-4 text-[#56608a] shrink-0" strokeWidth={2} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search all 30 tools..."
            className="flex-1 bg-transparent text-sm text-[#101936] placeholder-[#56608a] outline-none font-medium min-w-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="text-[#56608a] hover:text-[#101936] p-1 rounded-full hover:bg-[#f6f7fb] transition-colors cursor-pointer"
              aria-label="Clear search input"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <span className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-semibold text-[#56608a] bg-[#f6f7fb] border border-[#dde1f0] rounded-full">
            ESC
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d] rounded-full transition-colors cursor-pointer ml-0.5"
            aria-label="Close search"
            title="Close search modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-[360px] overflow-y-auto p-2 space-y-1">
          {filteredTools.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#56608a]">
              No tools found matching &ldquo;<span className="font-semibold text-[#101936]">{query}</span>&rdquo;
            </div>
          ) : (
            filteredTools.map((tool, index) => {
              const isSelected = index === selectedIndex;
              return (
                <div
                  key={tool.id}
                  onClick={() => {
                    onSelectTool(tool.slug);
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`flex items-center justify-between p-2.5 rounded-[14px] cursor-pointer transition-colors duration-150 ${
                    isSelected
                      ? 'bg-[#f6f7fb] text-[#101936]'
                      : 'text-[#101936] hover:bg-[#f6f7fb]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 transition-colors ${isSelected ? 'bg-[#ffd84d]' : 'bg-[#f6f7fb]'}`}>
                      {renderIcon(tool)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-['Bricolage_Grotesque'] text-[14px] font-bold flex items-center gap-1.5 text-[#101936]">
                        <span className="truncate">{tool.name}</span>
                        {tool.isNew && (
                          <span className="text-[10px] font-bold text-[#101936] bg-[#ffd84d] px-2 py-0.5 rounded-full">
                            New
                          </span>
                        )}
                        <span className="font-sans text-[11px] text-[#56608a] hidden sm:inline font-normal">
                          · {tool.categoryLabel}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#56608a] truncate font-normal">
                        {tool.shortDesc}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className={`w-4 h-4 shrink-0 transition-transform ${isSelected ? 'translate-x-0.5 text-[#2f4bff]' : 'text-[#56608a] opacity-40'}`} strokeWidth={2} />
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#f6f7fb] border-t border-[#dde1f0] text-[11px] text-[#56608a]">
          <span>Use ↑ ↓ to navigate, Enter to open</span>
          <span className="font-semibold text-[#101936]">{filteredTools.length} tools</span>
        </div>
      </div>
    </div>
  );
}
