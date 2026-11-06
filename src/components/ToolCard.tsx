import React from 'react';
import {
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
  Contrast,
} from 'lucide-react';
import { PDFTool } from '../types';
import { preloadToolBySlug } from '../lib/toolPreloader';

interface ToolCardProps {
  tool: PDFTool;
  onClick: () => void;
  variant?: 'compact' | 'popular';
}

export const ToolCard = React.memo(function ToolCard({
  tool,
  onClick,
  variant = 'compact',
}: ToolCardProps) {
  const renderIcon = (sizeClass = 'w-4.5 h-4.5') => {
    const props = {
      className: `${sizeClass} text-[#101936] group-hover:text-[#2f4bff] transition-colors`,
      strokeWidth: 1.9,
    };
    switch (tool.iconName) {
      case 'Minimize2':
        return <Minimize2 {...props} />;
      case 'Files':
        return <Files {...props} />;
      case 'Scissors':
        return <Scissors {...props} />;
      case 'Image':
        return <Image {...props} />;
      case 'FileImage':
        return <FileImage {...props} />;
      case 'RotateCw':
        return <RotateCw {...props} />;
      case 'Droplet':
        return <Droplet {...props} />;
      case 'Binary':
        return <Binary {...props} />;
      case 'LayoutGrid':
        return <LayoutGrid {...props} />;
      case 'Crop':
        return <Crop {...props} />;
      case 'Wrench':
        return <Wrench {...props} />;
      case 'Archive':
        return <Archive {...props} />;
      case 'FileText':
        return <FileText {...props} />;
      case 'Presentation':
        return <Presentation {...props} />;
      case 'Table':
        return <Table {...props} />;
      case 'FileInput':
        return <FileInput {...props} />;
      case 'Tv':
        return <Tv {...props} />;
      case 'FileSpreadsheet':
        return <FileSpreadsheet {...props} />;
      case 'Code':
        return <Code {...props} />;
      case 'FileCode':
        return <FileCode {...props} />;
      case 'PenTool':
        return <PenTool {...props} />;
      case 'FileSignature':
        return <FileSignature {...props} />;
      case 'Unlock':
        return <Unlock {...props} />;
      case 'Lock':
        return <Lock {...props} />;
      case 'Square':
        return <Square {...props} />;
      case 'CheckSquare':
        return <CheckSquare {...props} />;
      case 'Camera':
        return <Camera {...props} />;
      case 'ScanText':
        return <ScanText {...props} />;
      case 'SplitSquareVertical':
        return <SplitSquareVertical {...props} />;
      case 'Sparkles':
        return <Sparkles {...props} />;
      case 'Languages':
        return <Languages {...props} />;
      case 'Contrast':
        return <Contrast {...props} />;
      default:
        return <FileText {...props} />;
    }
  };

  const handlePrefetch = () => {
    preloadToolBySlug(tool.slug);
  };

  if (variant === 'popular') {
    return (
      <a
        href={`/${tool.slug}`}
        data-reveal
        onMouseEnter={handlePrefetch}
        onFocus={handlePrefetch}
        onClick={(e) => {
          e.preventDefault();
          onClick();
        }}
        className="group relative flex flex-col justify-between p-6 bg-white border border-[#dde1f0] rounded-[18px] hover:border-[#2f4bff] interactive-card cursor-pointer min-h-[168px] block"
      >
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-display text-[22px] font-bold text-[#101936] group-hover:text-[#2f4bff] transition-colors duration-200 tracking-[-0.02em] leading-tight">
              {tool.name}
            </h3>
            <div className="w-9 h-9 rounded-xl bg-[#f6f7fb] border border-[#dde1f0] flex items-center justify-center shrink-0 group-hover:bg-[#ffd84d] group-hover:border-[#ffd84d] transition-all duration-200">
              {renderIcon('w-4.5 h-4.5')}
            </div>
          </div>

          <p className="text-[15px] text-[#56608a] font-normal leading-relaxed line-clamp-2">
            {tool.shortDesc}
          </p>
        </div>

        <div className="pt-3 mt-3 flex items-center justify-between text-xs font-semibold text-[#56608a] group-hover:text-[#2f4bff] transition-colors">
          <span>{tool.categoryLabel}</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]" strokeWidth={2} />
        </div>
      </a>
    );
  }

  // Standard / Compact variant for All Tools grid matching .tool from Reference
  return (
    <a
      href={`/${tool.slug}`}
      data-reveal
      onMouseEnter={handlePrefetch}
      onFocus={handlePrefetch}
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
      className="group relative flex flex-col justify-between p-5 bg-white border border-[#dde1f0] rounded-[18px] hover:border-[#2f4bff] interactive-card cursor-pointer h-full min-h-[160px] block"
    >
      <div>
        {/* Top: Icon + Optional "New" label */}
        <div className="flex items-center justify-between mb-3">
          <div className="w-9 h-9 rounded-xl bg-[#f6f7fb] border border-[#dde1f0] flex items-center justify-center shrink-0 group-hover:bg-[#ffd84d] group-hover:border-[#ffd84d] transition-all duration-200">
            {renderIcon('w-4.5 h-4.5')}
          </div>

          {tool.isNew ? (
            <span className="text-[11px] font-bold text-[#101936] bg-[#ffd84d] px-2 py-0.5 rounded-full">
              New
            </span>
          ) : (
            <span className="text-[#56608a] group-hover:text-[#2f4bff] opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]">
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </span>
          )}
        </div>

        {/* Tool Name */}
        <h3 className="font-display text-[19px] font-bold text-[#101936] group-hover:text-[#2f4bff] transition-colors duration-150 leading-tight line-clamp-1 tracking-[-0.02em]">
          {tool.name}
        </h3>

        {/* Short Description */}
        <p className="text-[14.5px] text-[#56608a] font-normal line-clamp-2 mt-1.5 leading-snug">
          {tool.shortDesc}
        </p>
      </div>

      {/* Category hint at bottom */}
      <div className="pt-3 mt-3 border-t border-[#dde1f0] group-hover:border-[#2f4bff]/25 transition-colors duration-150 flex items-center justify-between text-[12px] text-[#56608a]">
        <span className="font-medium">{tool.categoryLabel.split(' ')[0]}</span>
        <span className="opacity-0 group-hover:opacity-100 group-hover:translate-x-1 text-[#2f4bff] font-bold transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]">
          Open →
        </span>
      </div>
    </a>
  );
});
