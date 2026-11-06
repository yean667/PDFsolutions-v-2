interface TermsViewProps {
  onBackToHome: () => void;
  onExploreTools: () => void;
}

export function TermsView({ onBackToHome }: TermsViewProps) {
  return (
    <div className="max-w-[920px] mx-auto px-4 sm:px-7 py-10 sm:py-14 animate-fade-in font-sans">
      {/* Back link */}
      <button
        onClick={onBackToHome}
        className="inline-flex items-center gap-1.5 text-[13px] text-[#56608a] hover:text-[#101936] font-medium mb-4 cursor-pointer transition-colors"
      >
        <span>← Back to all tools</span>
      </button>

      {/* Header */}
      <div data-reveal className="max-w-2xl mb-8">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#101936] bg-[#ffd84d] px-3 py-1 rounded-full mb-3">
          <span>Legal &amp; Usage Agreement · Last Updated: November 2, 2026</span>
        </div>
        <h1 className="font-['Bricolage_Grotesque'] text-[34px] sm:text-[46px] font-extrabold text-[#101936] tracking-[-0.025em] leading-[1.06]">
          Terms of Service
        </h1>
        <p className="mt-2.5 text-[16px] text-[#56608a] leading-[1.6]">
          Please review the terms and conditions governing the use of the PDFSolutions website and browser utilities.
        </p>
      </div>

      <div data-reveal className="bg-white border border-[#dde1f0] rounded-[22px] p-6 sm:p-10 space-y-8 text-sm sm:text-[15px] text-[#101936] leading-relaxed">
        <section data-reveal>
          <h2 className="font-['Bricolage_Grotesque'] text-[20px] font-bold text-[#101936] mb-2.5">
            1. Acceptance of Terms
          </h2>
          <p className="text-xs sm:text-sm text-[#56608a] leading-relaxed">
            By accessing or using PDFSolutions, you agree to be bound by these Terms of Service. If you do not agree with any part of these terms, you should discontinue use of the platform.
          </p>
        </section>

        <section data-reveal>
          <h2 className="font-['Bricolage_Grotesque'] text-[20px] font-bold text-[#101936] mb-2.5">
            2. License &amp; Client-Side Execution
          </h2>
          <p className="text-xs sm:text-sm text-[#56608a] leading-relaxed">
            PDFSolutions grants you a personal, worldwide, royalty-free, non-exclusive license to use the tools provided on this website for both personal and commercial document manipulation purposes. All processing executes locally in your browser sandbox.
          </p>
        </section>

        <section data-reveal>
          <h2 className="font-['Bricolage_Grotesque'] text-[20px] font-bold text-[#101936] mb-2.5">
            3. User Responsibilities &amp; Lawful Use
          </h2>
          <p className="text-xs sm:text-sm text-[#56608a] leading-relaxed mb-3">
            You represent and warrant that:
          </p>
          <ul className="space-y-1.5 text-xs sm:text-sm text-[#101936] list-disc pl-5">
            <li>You hold the legal right or authorization to process, convert, unlock, or sign any documents submitted into the software.</li>
            <li>You will not attempt to exploit, reverse engineer, or deploy malicious scripts through the platform.</li>
            <li>You will not use the tools to forge deceptive signatures or circumvent lawful digital copyrights.</li>
          </ul>
        </section>

        <section data-reveal>
          <h2 className="font-['Bricolage_Grotesque'] text-[20px] font-bold text-[#101936] mb-2.5">
            4. Disclaimer of Warranties
          </h2>
          <p className="text-xs sm:text-sm text-[#56608a] leading-relaxed">
            PDFSolutions is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis without warranties of any kind, whether express or implied. While our engine is engineered to maintain high document fidelity, users should always verify converted or edited documents before final commercial submission.
          </p>
        </section>

        <section data-reveal>
          <h2 className="font-['Bricolage_Grotesque'] text-[20px] font-bold text-[#101936] mb-2.5">
            5. Limitation of Liability
          </h2>
          <p className="text-xs sm:text-sm text-[#56608a] leading-relaxed">
            In no event shall PDFSolutions or its contributors be liable for any direct, indirect, incidental, or consequential damages resulting from document loss, data corruption, or inability to access the services.
          </p>
        </section>
      </div>
    </div>
  );
}
