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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202938]/40 backdrop-blur-xs animate-in fade-in duration-100" onClick={onClose}>
      <div 
        className="w-full max-w-md bg-white border border-[#DFE2DF] rounded-xl shadow-2xl overflow-hidden p-6 relative animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#98A2B3] hover:text-[#202938] hover:bg-[#E8EDF5] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {submitted ? (
          <div className="text-center py-6">
            <div className="w-11 h-11 mx-auto rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#16845B] mb-3.5">
              <CheckCircle2 className="w-6 h-6" strokeWidth={2} />
            </div>
            <h3 className="text-base font-semibold text-[#202938]">
              Message Received
            </h3>
            <p className="mt-1.5 text-xs text-[#667085] max-w-xs mx-auto leading-relaxed">
              Thank you for sharing your feedback with the PDFSolutions team. We appreciate your input.
            </p>
            <button
              onClick={handleReset}
              className="mt-5 h-9 px-4 bg-[#3867C8] hover:bg-[#2E57AD] text-white text-xs font-medium rounded-lg transition-colors cursor-pointer shadow-xs"
            >
              Close
            </button>
          </div>
        ) : (
          <div>
            <div className="flex items-center gap-2.5 mb-1.5">
              <div className="w-8 h-8 rounded-lg bg-[#EDF3FF] border border-[#3867C8]/20 flex items-center justify-center text-[#3867C8]">
                <MessageSquare className="w-4 h-4 text-[#3867C8]" strokeWidth={2} />
              </div>
              <h2 className="text-base font-semibold text-[#202938]">
                Send Feedback or Request Tool
              </h2>
            </div>
            <p className="text-xs text-[#667085] mb-4">
              Have a feature request or encountered an issue with a PDF document?
            </p>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[#98A2B3] block mb-1">
                  Name (Optional)
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full h-9 px-3 bg-white border border-[#DFE2DF] rounded-lg text-xs sm:text-sm text-[#202938] outline-none focus:border-[#3867C8] focus:ring-1 focus:ring-[#3867C8] transition-colors shadow-2xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[#98A2B3] block mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full h-9 px-3 bg-white border border-[#DFE2DF] rounded-lg text-xs sm:text-sm text-[#202938] outline-none focus:border-[#3867C8] focus:ring-1 focus:ring-[#3867C8] transition-colors shadow-2xs"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[#98A2B3] block mb-1">
                  Message
                </label>
                <textarea
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your feedback, request, or issue..."
                  className="w-full p-2.5 bg-white border border-[#DFE2DF] rounded-lg text-xs sm:text-sm text-[#202938] outline-none focus:border-[#3867C8] focus:ring-1 focus:ring-[#3867C8] resize-none transition-colors shadow-2xs"
                />
              </div>

              <div className="pt-1 flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting || !email.trim() || !message.trim()}
                  className="h-9 px-4 bg-[#3867C8] hover:bg-[#2E57AD] disabled:opacity-50 text-white font-medium text-xs sm:text-sm rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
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
