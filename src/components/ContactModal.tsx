import React, { useState } from 'react';
import { X, Send, CheckCircle2, MessageSquare } from 'lucide-react';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ContactModal({ isOpen, onClose }: ContactModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !message.trim()) return;

    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setSubmitted(true);
    }, 450);
  };

  const handleReset = () => {
    setName('');
    setEmail('');
    setMessage('');
    setSubmitted(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101936]/45 backdrop-blur-xs animate-in fade-in duration-100" onClick={onClose}>
      <div 
        className="w-full max-w-md bg-white border border-[#dde1f0] rounded-[22px] shadow-[0_24px_60px_-20px_rgba(16,25,54,0.3)] overflow-hidden p-6 sm:p-7 relative animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {submitted ? (
          <div className="text-center py-6">
            <div className="w-11 h-11 mx-auto rounded-[12px] bg-[#ffd84d] flex items-center justify-center text-[#101936] mb-3.5">
              <CheckCircle2 className="w-6 h-6" strokeWidth={2.2} />
            </div>
            <h3 className="font-['Bricolage_Grotesque'] text-[20px] font-bold text-[#101936]">
              Message Received
            </h3>
            <p className="mt-1.5 text-xs text-[#56608a] max-w-xs mx-auto leading-relaxed">
              Thank you for sharing your feedback with the PDFSolutions team. We appreciate your input.
            </p>
            <button
              onClick={handleReset}
              className="mt-5 btn-pill text-xs px-5 py-2 cursor-pointer"
            >
              Close
            </button>
          </div>
        ) : (
          <div>
            <div className="flex items-center gap-2.5 mb-1.5">
              <div className="w-9 h-9 rounded-[10px] bg-[#ffd84d] flex items-center justify-center text-[#101936]">
                <MessageSquare className="w-4.5 h-4.5 text-[#101936]" strokeWidth={2} />
              </div>
              <h2 className="font-['Bricolage_Grotesque'] text-[19px] font-bold text-[#101936]">
                Send Feedback or Request Tool
              </h2>
            </div>
            <p className="text-xs text-[#56608a] mb-4">
              Have a feature request or encountered an issue with a PDF document?
            </p>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[#56608a] block mb-1">
                  Name (Optional)
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full h-10 px-3.5 bg-[#f6f7fb] border border-[#dde1f0] rounded-[12px] text-xs sm:text-sm text-[#101936] outline-none focus:border-[#2f4bff] focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[#56608a] block mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full h-10 px-3.5 bg-[#f6f7fb] border border-[#dde1f0] rounded-[12px] text-xs sm:text-sm text-[#101936] outline-none focus:border-[#2f4bff] focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[#56608a] block mb-1">
                  Message
                </label>
                <textarea
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your feedback, request, or issue..."
                  className="w-full p-3 bg-[#f6f7fb] border border-[#dde1f0] rounded-[12px] text-xs sm:text-sm text-[#101936] outline-none focus:border-[#2f4bff] focus:bg-white resize-none transition-colors"
                />
              </div>

              <div className="pt-1 flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting || !email.trim() || !message.trim()}
                  className="btn-pill disabled:opacity-50 text-xs sm:text-sm cursor-pointer"
                >
                  {isSubmitting ? (
                    <span>Sending...</span>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Message</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
