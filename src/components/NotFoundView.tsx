import React from 'react';
import { FileQuestion, ArrowRight, Home, Grid, Search } from 'lucide-react';
import { TOOLS } from '../data/toolsData';

interface NotFoundViewProps {
  onNavigateHome: () => void;
  onNavigateTools: () => void;
  onSelectTool: (slug: string) => void;
}

export function NotFoundView({ onNavigateHome, onNavigateTools, onSelectTool }: NotFoundViewProps) {
  // Suggest the 6 most popular tools to help the user recover quickly
  const suggestedTools = TOOLS.filter((t) => t.popular).slice(0, 6);

  return (
    <div className="min-h-[70vh] py-12 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto flex flex-col items-center text-center">
      {/* 404 Visual Icon Badge */}
      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#EDF3FF] border border-[#3867C8]/25 flex items-center justify-center text-[#3867C8] mb-6 shadow-2xs">
        <FileQuestion className="w-8 h-8 sm:w-10 sm:h-10 text-[#3867C8]" strokeWidth={1.75} />
      </div>

      {/* Pill Badge */}
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F0F1ED] border border-[#DFE2DF] text-xs font-semibold text-[#667085] uppercase tracking-wider mb-4">
        <span>404 Error</span>
        <span className="text-[#3867C8]">•</span>
        <span>Page Not Found</span>
      </div>

      {/* Main Title & Description */}
      <h1 className="text-3xl sm:text-4xl font-bold text-[#202938] tracking-tight mb-3">
        We couldn&apos;t find that page or tool
      </h1>
      <p className="text-base sm:text-lg text-[#667085] max-w-xl mx-auto mb-8 font-normal">
        The link you followed may be broken, the tool URL might have changed, or the address was entered incorrectly.
      </p>

      {/* Primary Action Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-3 mb-14">
        <a
          href="/tools"
          onClick={(e) => {
            e.preventDefault();
            onNavigateTools();
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#3867C8] hover:bg-[#2E57AD] text-white text-sm font-medium transition-all shadow-2xs cursor-pointer"
        >
          <Grid className="w-4 h-4" strokeWidth={2} />
          <span>Explore All 29 Tools</span>
          <ArrowRight className="w-4 h-4" strokeWidth={2} />
        </a>

        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigateHome();
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white hover:bg-[#F0F1ED] border border-[#DFE2DF] text-[#202938] text-sm font-medium transition-colors shadow-2xs cursor-pointer"
        >
          <Home className="w-4 h-4 text-[#667085]" strokeWidth={2} />
          <span>Return to Homepage</span>
        </a>
      </div>

      {/* Suggested Popular Tools Grid */}
      <div className="w-full pt-10 border-t border-[#DFE2DF]">
        <div className="flex items-center justify-between mb-5 max-w-4xl mx-auto">
          <h2 className="text-sm font-semibold text-[#202938] uppercase tracking-wider text-left">
            Popular PDF Utilities
          </h2>
          <a
            href="/tools"
            onClick={(e) => {
              e.preventDefault();
              onNavigateTools();
            }}
            className="text-xs font-medium text-[#3867C8] hover:underline cursor-pointer"
          >
            View all 29 tools →
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-w-4xl mx-auto text-left">
          {suggestedTools.map((tool) => (
            <a
              key={tool.id}
              href={`/${tool.slug}`}
              onClick={(e) => {
                e.preventDefault();
                onSelectTool(tool.slug);
              }}
              className="group p-4 bg-white hover:bg-[#F8FAFC] border border-[#DFE2DF] hover:border-[#3867C8]/40 rounded-xl transition-all shadow-2xs block cursor-pointer"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-semibold text-[#202938] group-hover:text-[#3867C8] transition-colors">
                  {tool.name}
                </span>
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: tool.accentColor }}
                />
              </div>
              <p className="text-xs text-[#667085] line-clamp-2 leading-relaxed">
                {tool.shortDesc}
              </p>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
