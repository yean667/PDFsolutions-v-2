interface HeroIllustrationProps {
  onSelectTool?: (slug: string) => void;
}

export function HeroIllustration({ onSelectTool }: HeroIllustrationProps) {
  return (
    <div className="relative w-full max-w-[480px] sm:max-w-[520px] aspect-[5/4.2] sm:aspect-[5/4.1] mx-auto flex items-center justify-center select-none overflow-visible">
      {/* Soft Ambient Sky & Professional Blue Atmospheric Glow */}
      <div
        aria-hidden="true"
        className="absolute w-72 sm:w-88 h-72 sm:h-88 rounded-full bg-gradient-to-tr from-[#3867C8]/10 via-[#EDF3FF] to-transparent blur-3xl -z-10 pointer-events-none"
      />

      {/* Elegant Ethereal Orbital Strands */}
      <svg
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none -z-5 overflow-visible"
        viewBox="0 0 520 420"
        fill="none"
      >
        {/* Orbital Loop 1 */}
        <path
          d="M 90 120 C 170 50, 360 65, 430 135 C 490 195, 475 310, 395 360 C 310 410, 140 400, 85 320 C 45 260, 40 160, 90 120"
          stroke="#3867C8"
          strokeOpacity="0.2"
          strokeWidth="1.5"
        />
        {/* Orbital Loop 2 */}
        <path
          d="M 125 210 C 105 125, 220 75, 335 105 C 430 130, 455 235, 420 315 C 380 395, 230 405, 155 365 C 105 335, 135 265, 125 210"
          stroke="#2E57AD"
          strokeOpacity="0.14"
          strokeWidth="1.25"
          strokeDasharray="4 4"
        />
      </svg>

      {/* Natural Ground Drop Shadow Beneath the Floating Document */}
      <div
        aria-hidden="true"
        className="absolute bottom-6 sm:bottom-8 w-44 sm:w-56 h-6 sm:h-8 rounded-[100%] bg-[#202938]/12 blur-xl animate-hero-shadow pointer-events-none"
      />

      {/* ======================================================== */}
      {/* CENTRAL 3D FLOATING PDF DOCUMENT (Light Theme)          */}
      {/* ======================================================== */}
      <div className="relative z-10 animate-hero-doc flex items-center justify-center">
        {/* Subtle Second Page Layer Behind to Establish Depth */}
        <div
          aria-hidden="true"
          className="absolute -left-3 sm:-left-4 top-2 sm:top-2.5 w-44 sm:w-52 h-60 sm:h-70 bg-[#E7E9E7] rounded-2xl sm:rounded-3xl shadow-sm shadow-[#202938]/8 -rotate-[5.5deg] border border-[#DFE2DF] pointer-events-none"
        />

        {/* Main Floating Crisp White Document */}
        <div className="relative w-44 sm:w-52 h-60 sm:h-70 bg-white rounded-2xl sm:rounded-3xl shadow-[0_20px_40px_-15px_rgba(32,41,56,0.12),0_4px_12px_-2px_rgba(32,41,56,0.06)] border border-[#DFE2DF] flex flex-col items-center pt-8 sm:pt-10 px-5 overflow-hidden">
          
          {/* Classic Top-Right Folded Dog-Ear Flap */}
          <div className="absolute top-0 right-0 w-10 sm:w-12 h-10 sm:h-12 overflow-hidden pointer-events-none">
            {/* Soft inner shadow under the fold */}
            <div className="absolute inset-0 bg-gradient-to-bl from-black/8 via-black/3 to-transparent" />
            {/* The folded corner tab */}
            <div className="absolute -top-10 sm:-top-12 -right-10 sm:-right-12 w-20 sm:w-24 h-20 sm:h-24 bg-[#E7E9E7] rounded-bl-xl border-l border-b border-[#DFE2DF] shadow-[1px_2px_4px_rgba(32,41,56,0.06)]" />
          </div>

          {/* Red PDF Label Badge Near Top */}
          <div className="relative w-20 sm:w-24 h-11 sm:h-13 bg-gradient-to-b from-[#EA4335] to-[#D93025] rounded-xl sm:rounded-2xl shadow-sm shadow-red-500/20 flex items-center justify-center">
            <span className="text-white font-extrabold text-sm sm:text-base tracking-wider font-mono">
              PDF
            </span>
          </div>

          {/* Subtle Document Text Placeholder Lines */}
          <div className="w-full mt-6 sm:mt-7 flex flex-col items-start gap-2.5 sm:gap-3 px-1 sm:px-2">
            <div className="w-full h-2.5 sm:h-3 rounded-full bg-[#DFE2DF]" />
            <div className="w-4/5 h-2.5 sm:h-3 rounded-full bg-[#DFE2DF]" />
            <div className="w-3/5 h-2.5 sm:h-3 rounded-full bg-[#DFE2DF]" />
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 6 FLOATING UTILITY ICON CARDS (Light Theme Design)       */}
      {/* ======================================================== */}

      {/* 1. TOP-LEFT: COMPRESS */}
      <div className="absolute left-[3%] sm:left-[6%] top-[10%] sm:top-[9%] z-20 animate-float-1">
        <button
          type="button"
          onClick={() => onSelectTool?.('compress-pdf')}
          className="group w-20 h-19 sm:w-24 sm:h-22 rounded-2xl bg-white border border-[#DFE2DF] hover:border-[#6756D9]/45 shadow-[0_10px_25px_-5px_rgba(32,41,56,0.08),0_2px_6px_-1px_rgba(32,41,56,0.04)] hover:shadow-[0_12px_28px_-6px_rgba(103,86,217,0.16)] hover:-translate-y-0.5 flex flex-col items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer"
        >
          {/* Compress Icon */}
          <svg
            className="w-5 h-5 sm:w-6 sm:h-6 text-[#3867C8] group-hover:text-[#6756D9] group-hover:scale-110 transition-all duration-200"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 12h16" />
            <path d="M12 4v4.5" />
            <path d="M9 6.5l3 2.5 3-2.5" />
            <path d="M12 20v-4.5" />
            <path d="M9 17.5l3-2.5 3 2.5" />
          </svg>
          <span className="text-[11px] sm:text-xs font-medium text-[#202938] group-hover:text-[#6756D9] tracking-tight transition-colors">
            Compress
          </span>
        </button>
      </div>

      {/* 2. MIDDLE-LEFT: MERGE */}
      <div className="absolute left-[0%] sm:left-[2%] top-[43%] sm:top-[42%] z-20 animate-float-2">
        <button
          type="button"
          onClick={() => onSelectTool?.('merge-pdf')}
          className="group w-20 h-19 sm:w-24 sm:h-22 rounded-2xl bg-white border border-[#DFE2DF] hover:border-[#6756D9]/45 shadow-[0_10px_25px_-5px_rgba(32,41,56,0.08),0_2px_6px_-1px_rgba(32,41,56,0.04)] hover:shadow-[0_12px_28px_-6px_rgba(103,86,217,0.16)] hover:-translate-y-0.5 flex flex-col items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer"
        >
          {/* Merge Icon */}
          <svg
            className="w-5 h-5 sm:w-6 sm:h-6 text-[#3867C8] group-hover:text-[#6756D9] group-hover:scale-110 transition-all duration-200"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="8" y="8" width="12" height="12" rx="2.5" />
            <path d="M4 16V6a2 2 0 0 1 2-2h10" />
          </svg>
          <span className="text-[11px] sm:text-xs font-medium text-[#202938] group-hover:text-[#6756D9] tracking-tight transition-colors">
            Merge
          </span>
        </button>
      </div>

      {/* 3. BOTTOM-LEFT: CONVERT */}
      <div className="absolute left-[3%] sm:left-[6%] top-[74%] sm:top-[74%] z-20 animate-float-3">
        <button
          type="button"
          onClick={() => onSelectTool?.('pdf-to-word')}
          className="group w-20 h-19 sm:w-24 sm:h-22 rounded-2xl bg-white border border-[#DFE2DF] hover:border-[#6756D9]/45 shadow-[0_10px_25px_-5px_rgba(32,41,56,0.08),0_2px_6px_-1px_rgba(32,41,56,0.04)] hover:shadow-[0_12px_28px_-6px_rgba(103,86,217,0.16)] hover:-translate-y-0.5 flex flex-col items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer"
        >
          {/* Convert Icon */}
          <svg
            className="w-5 h-5 sm:w-6 sm:h-6 text-[#3867C8] group-hover:text-[#6756D9] group-hover:scale-110 transition-all duration-200"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 7.5H7.5a4.5 4.5 0 0 0-4.5 4.5" />
            <path d="m17.5 4 3.5 3.5-3.5 3.5" />
            <path d="M3 16.5h13.5a4.5 4.5 0 0 0 4.5-4.5" />
            <path d="m6.5 20-3.5-3.5 3.5-3.5" />
          </svg>
          <span className="text-[11px] sm:text-xs font-medium text-[#202938] group-hover:text-[#6756D9] tracking-tight transition-colors">
            Convert
          </span>
        </button>
      </div>

      {/* 4. TOP-RIGHT: SPLIT */}
      <div className="absolute right-[3%] sm:right-[6%] top-[10%] sm:top-[9%] z-20 animate-float-4">
        <button
          type="button"
          onClick={() => onSelectTool?.('split-pdf')}
          className="group w-20 h-19 sm:w-24 sm:h-22 rounded-2xl bg-white border border-[#DFE2DF] hover:border-[#6756D9]/45 shadow-[0_10px_25px_-5px_rgba(32,41,56,0.08),0_2px_6px_-1px_rgba(32,41,56,0.04)] hover:shadow-[0_12px_28px_-6px_rgba(103,86,217,0.16)] hover:-translate-y-0.5 flex flex-col items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer"
        >
          {/* Split Icon */}
          <svg
            className="w-5 h-5 sm:w-6 sm:h-6 text-[#3867C8] group-hover:text-[#6756D9] group-hover:scale-110 transition-all duration-200"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="6" cy="6" r="3" />
            <circle cx="18" cy="6" r="3" />
            <line x1="12" y1="21" x2="12" y2="13" />
            <path d="m8.5 8.5 7 9" />
            <path d="m15.5 8.5-7 9" />
          </svg>
          <span className="text-[11px] sm:text-xs font-medium text-[#202938] group-hover:text-[#6756D9] tracking-tight transition-colors">
            Split
          </span>
        </button>
      </div>

      {/* 5. MIDDLE-RIGHT: EDIT */}
      <div className="absolute right-[0%] sm:right-[2%] top-[43%] sm:top-[42%] z-20 animate-float-5">
        <button
          type="button"
          onClick={() => onSelectTool?.('edit-pdf')}
          className="group w-20 h-19 sm:w-24 sm:h-22 rounded-2xl bg-white border border-[#DFE2DF] hover:border-[#6756D9]/45 shadow-[0_10px_25px_-5px_rgba(32,41,56,0.08),0_2px_6px_-1px_rgba(32,41,56,0.04)] hover:shadow-[0_12px_28px_-6px_rgba(103,86,217,0.16)] hover:-translate-y-0.5 flex flex-col items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer"
        >
          {/* Edit Icon */}
          <svg
            className="w-5 h-5 sm:w-6 sm:h-6 text-[#3867C8] group-hover:text-[#6756D9] group-hover:scale-110 transition-all duration-200"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
            <path d="m15 5 4 4" />
          </svg>
          <span className="text-[11px] sm:text-xs font-medium text-[#202938] group-hover:text-[#6756D9] tracking-tight transition-colors">
            Edit
          </span>
        </button>
      </div>

      {/* 6. BOTTOM-RIGHT: PROTECT */}
      <div className="absolute right-[3%] sm:right-[6%] top-[74%] sm:top-[74%] z-20 animate-float-6">
        <button
          type="button"
          onClick={() => onSelectTool?.('protect-pdf')}
          className="group w-20 h-19 sm:w-24 sm:h-22 rounded-2xl bg-white border border-[#DFE2DF] hover:border-[#6756D9]/45 shadow-[0_10px_25px_-5px_rgba(32,41,56,0.08),0_2px_6px_-1px_rgba(32,41,56,0.04)] hover:shadow-[0_12px_28px_-6px_rgba(103,86,217,0.16)] hover:-translate-y-0.5 flex flex-col items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer"
        >
          {/* Protect Icon */}
          <svg
            className="w-5 h-5 sm:w-6 sm:h-6 text-[#3867C8] group-hover:text-[#6756D9] group-hover:scale-110 transition-all duration-200"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="4" y="11" width="16" height="11" rx="2.5" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            <circle cx="12" cy="16.5" r="1.2" fill="currentColor" />
          </svg>
          <span className="text-[11px] sm:text-xs font-medium text-[#202938] group-hover:text-[#6756D9] tracking-tight transition-colors">
            Protect
          </span>
        </button>
      </div>
    </div>
  );
}
