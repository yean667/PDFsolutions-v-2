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
      className: `${sizeClass} text-[#6756D9] group-hover:text-[#5544C5] transition-colors`,
      strokeWidth: 1.85,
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
        onMouseEnter={handlePrefetch}
        onFocus={handlePrefetch}
        onClick={(e) => {
          e.preventDefault();
          onClick();
        }}
        className="group relative flex items-center justify-between p-4 bg-white border border-[#E5E1F0] rounded-2xl hover:border-[#6756D9]/50 interactive-card cursor-pointer block"
      >
        <div className="flex items-center gap-3.5 min-w-0 pr-2">
          {/* Restrained Accent Icon Frame */}
          <div className="w-10 h-10 rounded-xl bg-[#EAE5FF] border border-[#6756D9]/15 flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:-rotate-2 group-hover:bg-[#E2DCFF] transition-all duration-200 ease-out">
            {renderIcon('w-5 h-5')}
          </div>

          {/* Text information */}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="text-[15px] font-semibold text-[#242239] group-hover:text-[#6756D9] transition-colors duration-150 truncate">
                {tool.name}
              </h3>
              {tool.isNew && (
                <span className="text-[10px] font-semibold text-[#6756D9] bg-[#EAE5FF] px-1.5 py-0.5 rounded">
                  New
                </span>
              )}
            </div>
            <p className="text-[13px] text-[#69677D] font-normal line-clamp-1 mt-0.5">
              {tool.shortDesc}
            </p>
          </div>
        </div>

        {/* Trailing arrow indicator */}
        <div className="w-7 h-7 rounded-lg flex items-center justify-center text-[#89869C] group-hover:text-[#6756D9] group-hover:bg-[#EAE5FF] group-hover:translate-x-0.5 transition-all duration-200 shrink-0">
          <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
        </div>
      </a>
    );
  }

  // Standard / Compact variant for All Tools grid
  return (
    <a
      href={`/${tool.slug}`}
      onMouseEnter={handlePrefetch}
      onFocus={handlePrefetch}
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
      className="group relative flex flex-col justify-between p-4 bg-white border border-[#E5E1F0] rounded-2xl hover:border-[#6756D9]/45 interactive-card cursor-pointer h-full min-h-[148px] block"
    >
      <div>
        {/* Top: Icon + Optional "New" label */}
        <div className="flex items-center justify-between mb-3">
          <div className="w-9 h-9 rounded-xl bg-[#EAE5FF] border border-[#6756D9]/15 flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:-rotate-2 group-hover:bg-[#E2DCFF] transition-all duration-200 ease-out">
            {renderIcon('w-4.5 h-4.5')}
          </div>

          {tool.isNew ? (
            <span className="text-[10.5px] font-semibold text-[#6756D9] bg-[#EAE5FF] px-1.5 py-0.5 rounded">
              New
            </span>
          ) : (
            <span className="text-[#89869C] group-hover:text-[#6756D9] opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all duration-200">
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </span>
          )}
        </div>

        {/* Tool Name */}
        <h3 className="text-[15px] font-semibold text-[#242239] group-hover:text-[#6756D9] transition-colors duration-150 leading-tight line-clamp-1">
          {tool.name}
        </h3>

        {/* Short Description */}
        <p className="text-[13px] text-[#69677D] font-normal line-clamp-2 mt-1 leading-snug">
          {tool.shortDesc}
        </p>
      </div>

      {/* Category hint at bottom */}
      <div className="pt-2.5 mt-2.5 border-t border-[#E5E1F0] group-hover:border-[#6756D9]/20 transition-colors duration-150 flex items-center justify-between text-[11px] text-[#89869C]">
        <span className="font-medium">{tool.categoryLabel.split(' ')[0]}</span>
        <span className="opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 text-[#6756D9] font-medium transition-all duration-200">
          Open tool →
        </span>
      </div>
    </a>
  );
});
