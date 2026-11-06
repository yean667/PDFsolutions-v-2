import { Cpu, Heart, CheckCircle2, Lock } from 'lucide-react';

interface AboutViewProps {
  onBackToHome: () => void;
  onExploreTools: () => void;
}

export function AboutView({ onBackToHome, onExploreTools }: AboutViewProps) {
  return (
    <div className="max-w-[920px] mx-auto px-4 sm:px-7 py-10 sm:py-14 animate-fade-in">
      {/* Back link */}
      <button
        onClick={onBackToHome}
        className="inline-flex items-center gap-1.5 text-[13px] text-[#56608a] hover:text-[#101936] font-medium mb-4 cursor-pointer transition-colors"
      >
        <span>← Back to all tools</span>
      </button>

      {/* Hero Header */}
      <div className="mb-10">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#101936] bg-[#ffd84d] px-3 py-1 rounded-full mb-3">
          <span>Zero-Server Architecture · Privacy First</span>
        </div>
        <h1 className="font-['Bricolage_Grotesque'] text-[34px] sm:text-[46px] font-extrabold text-[#101936] tracking-[-0.025em] leading-[1.06]">
          Every PDF job, done in your browser.
        </h1>
        <p className="mt-3 text-[16px] text-[#56608a] leading-[1.6] font-normal max-w-[60ch]">
          PDFSolutions was engineered to eliminate the compromise between powerful document utilities and data privacy. We believe nobody should have to upload sensitive bank statements or contracts to external servers just to merge or compress a file.
        </p>
      </div>

      {/* Core Principles */}
      <div className="space-y-4">
        <div data-reveal className="p-6 sm:p-8 rounded-[22px] bg-white border border-[#dde1f0]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#ffd84d] flex items-center justify-center text-[#101936]">
              <Cpu className="w-5 h-5 text-[#101936]" strokeWidth={2} />
            </div>
            <h2 className="font-['Bricolage_Grotesque'] text-[20px] font-bold text-[#101936] tracking-[-0.015em]">
              Browser-First Engineering
            </h2>
          </div>
          <p className="text-[14.5px] text-[#56608a] leading-[1.6] font-normal">
            Every tool in PDFSolutions runs entirely client-side using WebAssembly and pure TypeScript execution (<code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#f6f7fb] border border-[#dde1f0] text-[#101936]">pdf-lib</code> and <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#f6f7fb] border border-[#dde1f0] text-[#101936]">PDF.js</code>). Processing happens on your machine using your CPU cores. There is no cloud storage, no database logging, and no telemetry.
          </p>
        </div>

        <div data-reveal className="p-6 sm:p-8 rounded-[22px] bg-white border border-[#dde1f0]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#ffd84d] flex items-center justify-center text-[#101936]">
              <Lock className="w-5 h-5 text-[#101936]" strokeWidth={2} />
            </div>
            <h2 className="font-['Bricolage_Grotesque'] text-[20px] font-bold text-[#101936] tracking-[-0.015em]">
              Zero-Trust Architecture
            </h2>
          </div>
          <p className="text-[14.5px] text-[#56608a] leading-[1.6] font-normal">
            Unlike other web converters that operate behind vague claims of &ldquo;files deleted within 2 hours&rdquo;, we don&apos;t need deletion timers because your documents never touch a server in the first place.
          </p>
          <ul className="mt-4 space-y-2.5 text-[14px] text-[#101936] font-medium">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4.5 h-4.5 text-[#2f4bff] shrink-0" strokeWidth={2.2} />
              <span>Full confidentiality for legal, financial, and healthcare documents</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4.5 h-4.5 text-[#2f4bff] shrink-0" strokeWidth={2.2} />
              <span>Instant operations without network upload bottlenecks</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4.5 h-4.5 text-[#2f4bff] shrink-0" strokeWidth={2.2} />
              <span>No signup, login, or personal details requested</span>
            </li>
          </ul>
        </div>

        <div data-reveal className="p-6 sm:p-8 rounded-[22px] bg-white border border-[#dde1f0]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#ffd84d] flex items-center justify-center text-[#101936]">
              <Heart className="w-5 h-5 text-[#101936]" strokeWidth={2} />
            </div>
            <h2 className="font-['Bricolage_Grotesque'] text-[20px] font-bold text-[#101936] tracking-[-0.015em]">
              Free and Honest
            </h2>
          </div>
          <p className="text-[14.5px] text-[#56608a] leading-[1.6] font-normal">
            We reject the bloated patterns of modern utility websites: no countdown timers, no fake compression percentages, no paid watermarks, and no deceptive ads. PDFSolutions is clean software built with care.
          </p>
        </div>
      </div>

      <div data-reveal className="mt-9">
        <button
          onClick={onExploreTools}
          className="btn-pill cursor-pointer"
        >
          Explore All 30 PDF Tools →
        </button>
      </div>
    </div>
  );
}
