import { Cpu, Heart, CheckCircle2, ChevronRight, Lock } from 'lucide-react';

interface AboutViewProps {
  onBackToHome: () => void;
  onExploreTools: () => void;
}

export function AboutView({ onBackToHome, onExploreTools }: AboutViewProps) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 animate-fade-in">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-[#667085] mb-5">
        <button onClick={onBackToHome} className="hover:text-[#202938] transition-colors cursor-pointer">Home</button>
        <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
        <span className="text-[#202938] font-medium">About PDFSolutions</span>
      </nav>

      {/* Hero Header */}
      <div className="mb-10">
        <div className="flex items-center gap-2 text-xs font-medium text-[#667085] mb-2">
          <span className="text-[#3867C8] font-semibold">Mission</span>
          <span aria-hidden="true">·</span>
          <span>Zero-Server Architecture</span>
          <span aria-hidden="true">·</span>
          <span>Privacy First</span>
        </div>
        <h1 className="text-[28px] sm:text-[34px] font-semibold text-[#202938] tracking-tight leading-tight">
          Every PDF problem. One simple solution.
        </h1>
        <p className="mt-2 text-[15px] sm:text-[16px] text-[#667085] leading-relaxed font-normal">
          PDFSolutions was engineered to eliminate the compromise between powerful document utilities and data privacy. We believe nobody should have to upload sensitive bank statements or contracts to external servers just to merge or compress a file.
        </p>
      </div>

      {/* Core Principles */}
      <div className="space-y-4">
        <div className="p-5 sm:p-6 rounded-xl bg-white border border-[#DFE2DF] shadow-2xs">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-lg bg-[#EDF3FF] border border-[#3867C8]/15 flex items-center justify-center text-[#3867C8]">
              <Cpu className="w-4.5 h-4.5 text-[#3867C8]" strokeWidth={2} />
            </div>
            <h2 className="text-[17px] font-semibold text-[#202938]">
              Browser-First Engineering
            </h2>
          </div>
          <p className="text-sm text-[#667085] leading-relaxed font-normal">
            Every tool in PDFSolutions runs entirely client-side using WebAssembly and pure TypeScript execution (<code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#F0F1ED] border border-[#DFE2DF] text-[#202938]">pdf-lib</code> and <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#F0F1ED] border border-[#DFE2DF] text-[#202938]">PDF.js</code>). Processing happens on your machine using your CPU cores. There is no cloud storage, no database logging, and no telemetry.
          </p>
        </div>

        <div className="p-5 sm:p-6 rounded-xl bg-white border border-[#DFE2DF] shadow-2xs">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-lg bg-[#EDF3FF] border border-[#3867C8]/15 flex items-center justify-center text-[#3867C8]">
              <Lock className="w-4.5 h-4.5 text-[#3867C8]" strokeWidth={2} />
            </div>
            <h2 className="text-[17px] font-semibold text-[#202938]">
              Zero-Trust Architecture
            </h2>
          </div>
          <p className="text-sm text-[#667085] leading-relaxed font-normal">
            Unlike other web converters that operate behind vague claims of &ldquo;files deleted within 2 hours&rdquo;, we don&apos;t need deletion timers because your documents never touch a server in the first place.
          </p>
          <ul className="mt-3.5 space-y-2 text-xs sm:text-[13px] text-[#202938]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#16845B] shrink-0" strokeWidth={2} />
              <span>Full confidentiality for legal, financial, and healthcare documents</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#16845B] shrink-0" strokeWidth={2} />
              <span>Instant operations without network upload bottlenecks</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#16845B] shrink-0" strokeWidth={2} />
              <span>No signup, login, or personal details requested</span>
            </li>
          </ul>
        </div>

        <div className="p-5 sm:p-6 rounded-xl bg-white border border-[#DFE2DF] shadow-2xs">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-lg bg-[#EDF3FF] border border-[#3867C8]/15 flex items-center justify-center text-[#3867C8]">
              <Heart className="w-4.5 h-4.5 text-[#3867C8]" strokeWidth={2} />
            </div>
            <h2 className="text-[17px] font-semibold text-[#202938]">
              Free and Honest
            </h2>
          </div>
          <p className="text-sm text-[#667085] leading-relaxed font-normal">
            We reject the bloated patterns of modern utility websites: no countdown timers, no fake compression percentages, no paid watermarks, and no deceptive ads. PDFSolutions is clean software built with care.
          </p>
        </div>
      </div>

      <div className="mt-8 text-center">
        <button
          onClick={onExploreTools}
          className="h-10 px-5 bg-[#3867C8] hover:bg-[#2E57AD] text-white font-medium text-sm rounded-lg transition-colors cursor-pointer shadow-xs"
        >
          Explore All PDF Tools
        </button>
      </div>
    </div>
  );
}
