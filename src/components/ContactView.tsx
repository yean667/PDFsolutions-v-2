import { useState } from 'react';
import { Mail, MessageSquare, Send, CheckCircle2, ChevronRight, HelpCircle } from 'lucide-react';

interface ContactViewProps {
  onBackToHome: () => void;
  onExploreTools: () => void;
}

export function ContactView({ onBackToHome, onExploreTools }: ContactViewProps) {
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: 'General Question',
    message: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) return;
    setSubmitted(true);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 animate-fade-in font-sans">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#667085] mb-6">
        <a href="/" onClick={(e) => { e.preventDefault(); onBackToHome(); }} className="hover:text-[#202938] transition-colors">
          Home
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
        <span className="text-[#202938] font-medium" aria-current="page">Contact Support</span>
      </nav>

      {/* Header with single clear H1 */}
      <div className="max-w-2xl mb-8">
        <div className="flex items-center gap-2 text-xs font-medium text-[#667085] mb-2">
          <span className="text-[#3867C8] font-semibold">Help & Inquiries</span>
          <span aria-hidden="true">·</span>
          <span>Fast Technical Support</span>
        </div>
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#202938] tracking-tight leading-tight">
          Contact PDFSolutions
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#667085] leading-relaxed">
          Have a question about browser-based PDF processing, need technical assistance, or want to report an issue? We're here to help.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        {/* Form Container */}
        <div className="md:col-span-7 bg-white border border-[#DFE2DF] rounded-2xl p-6 sm:p-8 shadow-2xs">
          {submitted ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-[#16845B] border border-emerald-200 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6 text-[#16845B]" />
              </div>
              <h2 className="text-lg font-semibold text-[#202938]">Message Received</h2>
              <p className="text-xs sm:text-sm text-[#667085] max-w-sm mx-auto leading-relaxed">
                Thank you for reaching out. Because all document processing runs client-side in your browser, no uploaded files were associated with this request. We typically respond within 24 hours.
              </p>
              <button
                onClick={() => setSubmitted(false)}
                className="mt-4 h-9 px-4 bg-[#F0F1ED] hover:bg-[#E8EDF5] text-[#202938] text-xs font-medium rounded-lg transition-colors cursor-pointer"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#202938] mb-1.5">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Jane Doe"
                  className="w-full h-10 px-3 bg-white border border-[#DFE2DF] rounded-lg text-xs sm:text-sm text-[#202938] placeholder-[#98A2B3] focus:border-[#3867C8] focus:ring-1 focus:ring-[#3867C8] outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#202938] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="e.g. jane@example.com"
                  className="w-full h-10 px-3 bg-white border border-[#DFE2DF] rounded-lg text-xs sm:text-sm text-[#202938] placeholder-[#98A2B3] focus:border-[#3867C8] focus:ring-1 focus:ring-[#3867C8] outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#202938] mb-1.5">
                  Topic / Subject
                </label>
                <select
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  className="w-full h-10 px-3 bg-white border border-[#DFE2DF] rounded-lg text-xs sm:text-sm text-[#202938] focus:border-[#3867C8] focus:ring-1 focus:ring-[#3867C8] outline-none transition-colors"
                >
                  <option value="General Question">General Question</option>
                  <option value="Bug / Error Report">Bug / Error Report</option>
                  <option value="Feature Request">Feature Request</option>
                  <option value="Privacy & Security Question">Privacy & Security Question</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#202938] mb-1.5">
                  Message
                </label>
                <textarea
                  required
                  rows={4}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder="Describe your question or feedback..."
                  className="w-full p-3 bg-white border border-[#DFE2DF] rounded-lg text-xs sm:text-sm text-[#202938] placeholder-[#98A2B3] focus:border-[#3867C8] focus:ring-1 focus:ring-[#3867C8] outline-none transition-colors resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full h-10 bg-[#3867C8] hover:bg-[#2E57AD] text-white text-xs sm:text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit Message</span>
              </button>
            </form>
          )}
        </div>

        {/* Sidebar Info */}
        <div className="md:col-span-5 space-y-4">
          <div className="bg-white border border-[#DFE2DF] rounded-2xl p-6 shadow-2xs">
            <h2 className="text-sm font-semibold text-[#202938] mb-2 flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#3867C8]" />
              <span>Direct Support</span>
            </h2>
            <p className="text-xs text-[#667085] leading-relaxed">
              Prefer emailing directly? Reach our core engineering team at:
            </p>
            <p className="mt-2 text-xs font-mono font-medium text-[#3867C8]">
              support@pdfsolutions.app
            </p>
          </div>

          <div className="bg-white border border-[#DFE2DF] rounded-2xl p-6 shadow-2xs">
            <h2 className="text-sm font-semibold text-[#202938] mb-2 flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#3867C8]" />
              <span>Looking for PDF Tools?</span>
            </h2>
            <p className="text-xs text-[#667085] leading-relaxed mb-3">
              Explore our full directory of 29 free client-side PDF utilities with zero upload queues.
            </p>
            <button
              onClick={onExploreTools}
              className="text-xs font-medium text-[#3867C8] hover:underline cursor-pointer"
            >
              Browse all 29 tools →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
