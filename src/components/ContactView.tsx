import { useState } from 'react';
import { Mail, Copy, Check, ChevronRight, HelpCircle, ExternalLink, Sparkles } from 'lucide-react';

interface ContactViewProps {
  onBackToHome: () => void;
  onExploreTools: () => void;
}

export function ContactView({ onBackToHome, onExploreTools }: ContactViewProps) {
  const [copied, setCopied] = useState(false);

  const contactEmail = 'pdfsolution67@gmail.com';
  const gmailComposeUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(contactEmail)}`;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(contactEmail);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="min-h-[calc(100vh-60px)] bg-[#F5F3FF] py-10 sm:py-16 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
        
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#69677D]">
          <a
            href="/"
            onClick={(e) => { e.preventDefault(); onBackToHome(); }}
            className="hover:text-[#242239] transition-colors"
          >
            Home
          </a>
          <ChevronRight className="w-3.5 h-3.5 text-[#89869C]" />
          <span className="text-[#242239] font-medium" aria-current="page">Contact Us</span>
        </nav>

        {/* Hero Banner Header */}
        <div className="text-center max-w-xl mx-auto space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider text-[#6756D9] bg-[#EAE5FF] border border-[#6756D9]/20">
            <Sparkles className="w-3.5 h-3.5" />
            <span>GET IN TOUCH</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#242239] tracking-tight leading-tight">
            Contact PDFSolutions
          </h1>
          <p className="text-sm sm:text-base text-[#69677D] font-normal leading-relaxed">
            Have a question, feedback, or business inquiry? Get in touch directly with our support team.
          </p>
        </div>

        {/* MAIN CENTERED CONTACT CARD */}
        <div className="bg-white border border-[#E5E1F0] rounded-3xl p-6 sm:p-10 shadow-sm max-w-2xl mx-auto">
          
          {/* Support & Business Inquiries Banner */}
          <div className="bg-[#EFEDFA] border border-[#E5E1F0] rounded-2xl p-6 sm:p-8 text-center space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-[#EAE5FF] border border-[#6756D9]/20 flex items-center justify-center text-[#6756D9] mx-auto shadow-2xs">
              <Mail className="w-6 h-6" strokeWidth={2} />
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#6756D9] mb-1">
                SUPPORT &amp; BUSINESS INQUIRIES
              </p>
              <h2 className="text-lg sm:text-xl font-semibold text-[#242239]">
                Direct Official Email
              </h2>
            </div>

            {/* Selectable Email Box */}
            <div className="bg-white border border-[#E5E1F0] rounded-xl p-3.5 flex items-center justify-between gap-3 shadow-2xs group">
              <a
                href={gmailComposeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-sm sm:text-base font-semibold text-[#242239] hover:text-[#6756D9] select-all truncate pl-1 transition-colors cursor-pointer"
                title="Open in Gmail"
              >
                {contactEmail}
              </a>
              <button
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#EAE5FF] hover:bg-[#6756D9] text-[#6756D9] hover:text-white rounded-lg text-xs font-medium transition-all duration-150 shrink-0 cursor-pointer"
                title="Copy email to clipboard"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 group-hover:text-white" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            {/* Direct Mailto Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <a
                href={gmailComposeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto h-11 px-6 bg-[#6756D9] hover:bg-[#5544C5] text-white font-medium text-sm rounded-xl flex items-center justify-center gap-2 transition-colors duration-150 shadow-xs cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                <span>Send Email directly</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>

              <button
                onClick={handleCopyEmail}
                className="w-full sm:w-auto h-11 px-5 bg-white hover:bg-[#F5F3FF] border border-[#E5E1F0] text-[#242239] font-medium text-sm rounded-xl flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer"
              >
                <Copy className="w-4 h-4 text-[#6756D9]" />
                <span>{copied ? 'Email Copied' : 'Copy Email Address'}</span>
              </button>
            </div>
          </div>

        </div>

        {/* Bottom Helper Bar */}
        <div className="max-w-2xl mx-auto flex flex-col sm:flex-row items-center justify-between p-4 bg-white border border-[#E5E1F0] rounded-2xl gap-3 text-xs text-[#69677D]">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#6756D9]" />
            <span>Need immediate document tools?</span>
          </div>
          <button
            onClick={onExploreTools}
            className="font-semibold text-[#6756D9] hover:text-[#5544C5] hover:underline cursor-pointer"
          >
            Explore all 29 tools →
          </button>
        </div>

      </div>
    </div>
  );
}


