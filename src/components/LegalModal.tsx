import { X, ShieldCheck, FileText } from 'lucide-react';

interface LegalModalProps {
  type: 'privacy' | 'terms' | null;
  onClose: () => void;
}

export function LegalModal({ type, onClose }: LegalModalProps) {
  if (!type) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202938]/40 backdrop-blur-xs animate-in fade-in duration-100" onClick={onClose}>
      <div 
        className="w-full max-w-xl bg-white border border-[#DFE2DF] rounded-xl shadow-2xl overflow-hidden p-6 max-h-[85vh] flex flex-col relative animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#98A2B3] hover:text-[#202938] hover:bg-[#E8EDF5] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 mb-3">
          <div className="w-8 h-8 rounded-lg bg-[#EDF3FF] border border-[#3867C8]/20 flex items-center justify-center text-[#3867C8]">
            {type === 'privacy' ? <ShieldCheck className="w-4 h-4 text-[#3867C8]" strokeWidth={2} /> : <FileText className="w-4 h-4 text-[#3867C8]" strokeWidth={2} />}
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#202938]">
              {type === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
            </h2>
            <p className="text-[11px] text-[#667085]">
              PDFSolutions · Last updated November 2026
            </p>
          </div>
        </div>

        <div className="overflow-y-auto pr-2 space-y-3 text-xs sm:text-[13px] text-[#667085] leading-relaxed border-t border-b border-[#DFE2DF] py-3.5 my-2">
          {type === 'privacy' ? (
            <>
              <h4 className="font-semibold text-[#202938] text-xs sm:text-sm">1. Zero Document Storage</h4>
              <p>
                PDFSolutions operates on an entirely client-side architecture. When you compress, merge, split, convert, rotate, watermark, or number PDF files, all processing occurs within your browser environment on your device. Your document contents are never transmitted across the network to our servers.
              </p>

              <h4 className="font-semibold text-[#202938] text-xs sm:text-sm">2. Cookies and Tracking</h4>
              <p>
                We do not track user identities or sell personal data. The app runs client-side without storing tracking cookies.
              </p>

              <h4 className="font-semibold text-[#202938] text-xs sm:text-sm">3. Device Security</h4>
              <p>
                Because files remain on your device, standard browser sandbox security protects your memory. Closing your tab purges all temporary memory buffers.
              </p>
            </>
          ) : (
            <>
              <h4 className="font-semibold text-[#202938] text-xs sm:text-sm">1. Terms of Use</h4>
              <p>
                By accessing and using PDFSolutions, you agree to these Terms. The software is provided as a free utility to assist you with document workflows.
              </p>

              <h4 className="font-semibold text-[#202938] text-xs sm:text-sm">2. Permitted Use</h4>
              <p>
                You may use PDFSolutions for personal, educational, or commercial purposes. You agree not to attempt to reverse-engineer or abuse the service for unlawful purposes.
              </p>

              <h4 className="font-semibold text-[#202938] text-xs sm:text-sm">3. Disclaimer of Warranties</h4>
              <p>
                PDFSolutions is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis. While we use standard, reliable PDF libraries, we recommend maintaining local backups of critical files.
              </p>
            </>
          )}
        </div>

        <div className="pt-2 flex justify-end">
          <button
            onClick={onClose}
            className="h-8 px-4 bg-[#3867C8] hover:bg-[#2E57AD] text-white text-xs font-medium rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            I Understand
          </button>
        </div>
      </div>
    </div>
  );
}
