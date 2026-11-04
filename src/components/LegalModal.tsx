import { X, ShieldCheck, FileText } from 'lucide-react';

interface LegalModalProps {
  type: 'privacy' | 'terms' | null;
  onClose: () => void;
}

export function LegalModal({ type, onClose }: LegalModalProps) {
  if (!type) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101936]/45 backdrop-blur-xs animate-in fade-in duration-100" onClick={onClose}>
      <div 
        className="w-full max-w-xl bg-white border border-[#dde1f0] rounded-[22px] shadow-[0_24px_60px_-20px_rgba(16,25,54,0.3)] overflow-hidden p-6 sm:p-7 max-h-[85vh] flex flex-col relative animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 rounded-[10px] bg-[#ffd84d] flex items-center justify-center text-[#101936]">
            {type === 'privacy' ? <ShieldCheck className="w-4.5 h-4.5 text-[#101936]" strokeWidth={2} /> : <FileText className="w-4.5 h-4.5 text-[#101936]" strokeWidth={2} />}
          </div>
          <div>
            <h2 className="font-['Bricolage_Grotesque'] text-[19px] font-bold text-[#101936]">
              {type === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
            </h2>
            <p className="text-[11px] text-[#56608a]">
              PDFSolutions · Last updated November 2026
            </p>
          </div>
        </div>

        <div className="overflow-y-auto pr-2 space-y-3 text-xs sm:text-[13px] text-[#56608a] leading-relaxed border-t border-b border-[#dde1f0] py-4 my-2">
          {type === 'privacy' ? (
            <>
              <h4 className="font-['Bricolage_Grotesque'] font-bold text-[#101936] text-sm">1. Zero Document Storage</h4>
              <p>
                PDFSolutions operates on an entirely client-side architecture. When you compress, merge, split, convert, rotate, watermark, or number PDF files, all processing occurs within your browser environment on your device. Your document contents are never transmitted across the network to our servers.
              </p>

              <h4 className="font-['Bricolage_Grotesque'] font-bold text-[#101936] text-sm">2. Cookies and Tracking</h4>
              <p>
                We do not track user identities or sell personal data. The app runs client-side without storing tracking cookies.
              </p>

              <h4 className="font-['Bricolage_Grotesque'] font-bold text-[#101936] text-sm">3. Device Security</h4>
              <p>
                Because files remain on your device, standard browser sandbox security protects your memory. Closing your tab purges all temporary memory buffers.
              </p>
            </>
          ) : (
            <>
              <h4 className="font-['Bricolage_Grotesque'] font-bold text-[#101936] text-sm">1. Terms of Use</h4>
              <p>
                By accessing and using PDFSolutions, you agree to these Terms. The software is provided as a free utility to assist you with document workflows.
              </p>

              <h4 className="font-['Bricolage_Grotesque'] font-bold text-[#101936] text-sm">2. Permitted Use</h4>
              <p>
                You may use PDFSolutions for personal, educational, or commercial purposes. You agree not to attempt to reverse-engineer or abuse the service for unlawful purposes.
              </p>

              <h4 className="font-['Bricolage_Grotesque'] font-bold text-[#101936] text-sm">3. Disclaimer of Warranties</h4>
              <p>
                PDFSolutions is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis. While we use standard, reliable PDF libraries, we recommend maintaining local backups of critical files.
              </p>
            </>
          )}
        </div>

        <div className="pt-2 flex justify-end">
          <button
            onClick={onClose}
            className="btn-pill text-xs px-5 py-2 cursor-pointer"
          >
            I Understand
          </button>
        </div>
      </div>
    </div>
  );
}
