import { FileText, ChevronRight, ShieldCheck } from 'lucide-react';

interface TermsViewProps {
  onBackToHome: () => void;
  onExploreTools: () => void;
}

export function TermsView({ onBackToHome, onExploreTools }: TermsViewProps) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 animate-fade-in font-sans">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#667085] mb-6">
        <a href="/" onClick={(e) => { e.preventDefault(); onBackToHome(); }} className="hover:text-[#202938] transition-colors">
          Home
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
        <span className="text-[#202938] font-medium" aria-current="page">Terms of Service</span>
      </nav>

      {/* Header with single clear H1 */}
      <div className="max-w-2xl mb-8">
        <div className="flex items-center gap-2 text-xs font-medium text-[#667085] mb-2">
          <span className="text-[#3867C8] font-semibold">Legal & Usage Agreement</span>
          <span aria-hidden="true">·</span>
          <span>Last Updated: November 2, 2026</span>
        </div>
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#202938] tracking-tight leading-tight">
          Terms of Service
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#667085] leading-relaxed">
          Please review the terms and conditions governing the use of the PDFSolutions website and browser utilities.
        </p>
      </div>

      <div className="bg-white border border-[#DFE2DF] rounded-2xl p-6 sm:p-10 shadow-2xs space-y-8 text-sm sm:text-[15px] text-[#202938] leading-relaxed">
        <section>
          <h2 className="text-lg font-semibold text-[#202938] mb-2.5">
            1. Acceptance of Terms
          </h2>
          <p className="text-xs sm:text-sm text-[#667085] leading-relaxed">
            By accessing or using PDFSolutions, you agree to be bound by these Terms of Service. If you do not agree with any part of these terms, you should discontinue use of the platform.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-[#202938] mb-2.5">
            2. License & Client-Side Execution
          </h2>
          <p className="text-xs sm:text-sm text-[#667085] leading-relaxed">
            PDFSolutions grants you a personal, worldwide, royalty-free, non-exclusive license to use the tools provided on this website for both personal and commercial document manipulation purposes. All processing executes locally in your browser sandbox.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-[#202938] mb-2.5">
            3. User Responsibilities & Lawful Use
          </h2>
          <p className="text-xs sm:text-sm text-[#667085] leading-relaxed mb-3">
            You represent and warrant that:
          </p>
          <ul className="space-y-1.5 text-xs sm:text-sm text-[#202938] list-disc pl-5">
            <li>You hold the legal right or authorization to process, convert, unlock, or sign any documents submitted into the software.</li>
            <li>You will not attempt to exploit, reverse engineer, or deploy malicious scripts through the platform.</li>
            <li>You will not use the tools to forge deceptive signatures or circumvent lawful digital copyrights.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-[#202938] mb-2.5">
            4. Disclaimer of Warranties
          </h2>
          <p className="text-xs sm:text-sm text-[#667085] leading-relaxed">
            PDFSolutions is provided on an "as is" and "as available" basis without warranties of any kind, whether express or implied. While our engine is engineered to maintain high document fidelity, users should always verify converted or edited documents before final commercial submission.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-[#202938] mb-2.5">
            5. Limitation of Liability
          </h2>
          <p className="text-xs sm:text-sm text-[#667085] leading-relaxed">
            In no event shall PDFSolutions or its contributors be liable for any direct, indirect, incidental, or consequential damages resulting from document loss, data corruption, or inability to access the services.
          </p>
        </section>
      </div>
    </div>
  );
}
