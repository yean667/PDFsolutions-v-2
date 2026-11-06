import { useState } from 'react';
import { Mail, Copy, Check, HelpCircle, ExternalLink } from 'lucide-react';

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
    <div className="max-w-[920px] mx-auto px-4 sm:px-7 py-10 sm:py-14 font-sans animate-fade-in">
      {/* Back link */}
      <button
        onClick={onBackToHome}
        className="inline-flex items-center gap-1.5 text-[13px] text-[#56608a] hover:text-[#101936] font-medium mb-4 cursor-pointer transition-colors"
      >
        <span>← Back to all tools</span>
      </button>

      {/* Hero Header */}
      <div data-reveal className="mb-8">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#101936] bg-[#ffd84d] px-3 py-1 rounded-full mb-3">
          <span>Support &amp; Inquiries</span>
        </div>
        <h1 className="font-['Bricolage_Grotesque'] text-[34px] sm:text-[46px] font-extrabold text-[#101936] tracking-[-0.025em] leading-[1.06]">
          Contact PDFSolutions
        </h1>
        <p className="mt-2.5 text-[16px] text-[#56608a] font-normal leading-[1.6] max-w-[54ch]">
          Have a question, feedback, or business inquiry? Get in touch directly with our support team.
        </p>
      </div>

      {/* MAIN CONTACT PANEL */}
      <div data-reveal className="bg-white border border-[#dde1f0] rounded-[22px] p-6 sm:p-9">
        <div className="bg-[#f6f7fb] border border-[#dde1f0] rounded-[18px] p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-[12px] bg-[#ffd84d] flex items-center justify-center text-[#101936]">
              <Mail className="w-5 h-5" strokeWidth={2} />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#2f4bff]">
                Support &amp; Business Inquiries
              </p>
              <h2 className="font-['Bricolage_Grotesque'] text-[20px] font-bold text-[#101936]">
                Direct Official Email
              </h2>
            </div>
          </div>

          {/* Selectable Email Box */}
          <div className="bg-white border border-[#dde1f0] rounded-[14px] p-4 flex items-center justify-between gap-3">
            <a
              href={gmailComposeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-sm sm:text-base font-semibold text-[#101936] hover:text-[#2f4bff] select-all truncate transition-colors cursor-pointer"
              title="Open in Gmail"
            >
              {contactEmail}
            </a>
            <button
              onClick={handleCopyEmail}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#ffd84d] hover:bg-[#101936] text-[#101936] hover:text-[#f6f7fb] rounded-full text-xs font-semibold transition-colors duration-150 shrink-0 cursor-pointer"
              title="Copy email to clipboard"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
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

          {/* Direct Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href={gmailComposeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-pill cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              <span>Send Email directly</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>

            <button
              onClick={handleCopyEmail}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white hover:bg-[#ffd84d] border border-[#dde1f0] hover:border-[#ffd84d] text-[#101936] font-semibold text-sm rounded-full transition-colors cursor-pointer"
            >
              <Copy className="w-4 h-4 text-[#101936]" />
              <span>{copied ? 'Email Copied' : 'Copy Email Address'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Helper Bar */}
      <div data-reveal className="mt-6 flex flex-col sm:flex-row items-center justify-between p-4 bg-white border border-[#dde1f0] rounded-[16px] gap-3 text-[13px] text-[#56608a]">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-[#2f4bff]" />
          <span>Need immediate document tools?</span>
        </div>
        <button
          onClick={onExploreTools}
          className="font-semibold text-[#2f4bff] hover:text-[#101936] hover:underline cursor-pointer"
        >
          Explore all 29 tools →
        </button>
      </div>
    </div>
  );
}
