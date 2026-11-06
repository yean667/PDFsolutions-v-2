import { FileQuestion, ArrowRight, Home, Grid } from 'lucide-react';
import { TOOLS } from '../data/toolsData';

interface NotFoundViewProps {
  onNavigateHome: () => void;
  onNavigateTools: () => void;
  onSelectTool: (slug: string) => void;
}

export function NotFoundView({ onNavigateHome, onNavigateTools, onSelectTool }: NotFoundViewProps) {
  const suggestedTools = TOOLS.filter((t) => t.popular).slice(0, 6);

  return (
    <div className="min-h-[70vh] py-12 sm:py-20 px-4 sm:px-7 max-w-[920px] mx-auto flex flex-col items-center text-center animate-fade-in">
      {/* 404 Visual Icon Badge */}
      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-[20px] bg-[#ffd84d] flex items-center justify-center text-[#101936] mb-5">
        <FileQuestion className="w-8 h-8 sm:w-10 sm:h-10 text-[#101936]" strokeWidth={2} />
      </div>

      {/* Pill Badge */}
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#dde1f0] text-xs font-semibold text-[#56608a] uppercase tracking-wider mb-4">
        <span>404 Error</span>
        <span className="text-[#2f4bff]">•</span>
        <span>Page Not Found</span>
      </div>

      {/* Main Title & Description */}
      <h1 className="font-['Bricolage_Grotesque'] text-[32px] sm:text-[44px] font-extrabold text-[#101936] tracking-[-0.025em] leading-[1.06] mb-3">
        We couldn&apos;t find that page or tool.
      </h1>
      <p className="text-[16px] text-[#56608a] max-w-xl mx-auto mb-8 font-normal leading-relaxed">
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
          className="btn-pill cursor-pointer"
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
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-[#ffd84d] border border-[#dde1f0] hover:border-[#ffd84d] text-[#101936] text-sm font-semibold transition-colors cursor-pointer"
        >
          <Home className="w-4 h-4 text-[#101936]" strokeWidth={2} />
          <span>Return to Homepage</span>
        </a>
      </div>

      {/* Suggested Popular Tools Grid */}
      <div className="w-full pt-10 border-t border-[#dde1f0]">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-['Bricolage_Grotesque'] text-sm font-bold text-[#101936] uppercase tracking-wider text-left">
            Popular PDF Utilities
          </h2>
          <a
            href="/tools"
            onClick={(e) => {
              e.preventDefault();
              onNavigateTools();
            }}
            className="text-xs font-semibold text-[#2f4bff] hover:text-[#101936] hover:underline cursor-pointer"
          >
            View all 29 tools →
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[14px] text-left">
          {suggestedTools.map((tool) => (
            <a
              key={tool.id}
              href={`/${tool.slug}`}
              onClick={(e) => {
                e.preventDefault();
                onSelectTool(tool.slug);
              }}
              className="group p-5 bg-white border border-[#dde1f0] hover:border-[#2f4bff] rounded-[18px] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:shadow-[0_18px_36px_-18px_rgba(16,25,54,0.22)] block cursor-pointer"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-['Bricolage_Grotesque'] text-[16px] font-bold text-[#101936]">
                  {tool.name}
                </span>
                <span className="w-2.5 h-2.5 rounded-full bg-[#ffd84d]" />
              </div>
              <p className="text-[13px] text-[#56608a] line-clamp-2 leading-relaxed">
                {tool.shortDesc}
              </p>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
