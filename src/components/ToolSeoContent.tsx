import { 
  CheckCircle2, 
  HelpCircle, 
  ShieldCheck, 
  FileCheck, 
  ArrowRight,
  Cpu,
  Lock,
  Layers,
  Sparkles
} from 'lucide-react';
import { PDFTool } from '../types';
import { TOOLS } from '../data/toolsData';

interface ToolSeoContentProps {
  tool: PDFTool;
  onSelectTool: (slug: string) => void;
}

export function ToolSeoContent({ tool, onSelectTool }: ToolSeoContentProps) {
  // Find curated related tools based on relatedSlugs or fallback to same category
  const relatedTools = (tool.relatedSlugs && tool.relatedSlugs.length > 0)
    ? tool.relatedSlugs.map((slug) => TOOLS.find((t) => t.slug === slug)).filter(Boolean) as PDFTool[]
    : TOOLS.filter((t) => t.category === tool.category && t.slug !== tool.slug).slice(0, 4);

  return (
    <div className="mt-14 pt-10 border-t border-[#DFE2DF] space-y-12">
      {/* 1. How to use this tool (Numbered steps) */}
      {tool.instructions && tool.instructions.length > 0 && (
        <section aria-labelledby="how-to-use-heading">
          <div className="flex items-center gap-2 text-xs font-medium text-[#667085] mb-2">
            <span className="text-[#3867C8] font-semibold">User Guide</span>
            <span aria-hidden="true">·</span>
            <span>Step-by-step workflow</span>
          </div>
          <h2 id="how-to-use-heading" className="text-xl sm:text-2xl font-semibold text-[#202938] tracking-tight mb-5">
            How to use {tool.name}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {tool.instructions.map((step) => (
              <div 
                key={step.step} 
                className="bg-white p-5 rounded-xl border border-[#DFE2DF] shadow-2xs flex flex-col justify-between"
              >
                <div>
                  <div className="w-7 h-7 rounded-lg bg-[#EDF3FF] text-[#3867C8] font-mono font-semibold text-xs flex items-center justify-center mb-3">
                    {step.step}
                  </div>
                  <h3 className="text-sm font-semibold text-[#202938] mb-1.5">
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#667085] leading-relaxed font-normal">
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2. Key Features & Specifications */}
      {tool.features && tool.features.length > 0 && (
        <section aria-labelledby="features-heading">
          <div className="flex items-center gap-2 text-xs font-medium text-[#667085] mb-2">
            <span className="text-[#3867C8] font-semibold">Capabilities</span>
            <span aria-hidden="true">·</span>
            <span>Document specifications</span>
          </div>
          <h2 id="features-heading" className="text-xl sm:text-2xl font-semibold text-[#202938] tracking-tight mb-5">
            Key Features of {tool.name}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {tool.features.map((feat, idx) => (
              <div 
                key={idx}
                className="flex items-start gap-3 p-4 rounded-xl bg-white border border-[#DFE2DF] shadow-2xs"
              >
                <div className="w-5 h-5 rounded-md bg-[#EDF3FF] flex items-center justify-center text-[#3867C8] shrink-0 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#3867C8]" strokeWidth={2.2} />
                </div>
                <span className="text-xs sm:text-[13px] text-[#202938] font-normal leading-relaxed">
                  {feat}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Supported File Formats & Compatibility */}
      <section aria-labelledby="formats-heading" className="bg-white p-5 sm:p-6 rounded-xl border border-[#DFE2DF] shadow-2xs">
        <h2 id="formats-heading" className="text-base sm:text-lg font-semibold text-[#202938] tracking-tight mb-3 flex items-center gap-2">
          <FileCheck className="w-4 h-4 text-[#3867C8]" strokeWidth={2} />
          <span>Supported File Formats & Compatibility</span>
        </h2>
        <p className="text-xs sm:text-sm text-[#667085] leading-relaxed mb-4">
          All processing strictly follows standard ISO 32000 PDF specifications, ensuring that output documents render identically across Adobe Acrobat, Google Chrome, Apple Preview, and mobile operating systems.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 bg-[#F0F1ED] rounded-lg border border-[#DFE2DF]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#667085] block mb-1.5">
              Input Formats Supported
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(tool.supportedFormats?.input || ['.pdf']).map((fmt) => (
                <span key={fmt} className="px-2 py-0.5 bg-white border border-[#DFE2DF] text-xs font-mono font-medium text-[#202938] rounded">
                  {fmt}
                </span>
              ))}
            </div>
          </div>
          <div className="p-3 bg-[#F0F1ED] rounded-lg border border-[#DFE2DF]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#667085] block mb-1.5">
              Export / Output Formats
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(tool.supportedFormats?.output || ['.pdf']).map((fmt) => (
                <span key={fmt} className="px-2 py-0.5 bg-white border border-[#3867C8]/30 text-xs font-mono font-medium text-[#3867C8] rounded">
                  {fmt}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Privacy & Security Explanation */}
      <section aria-labelledby="security-heading" className="bg-emerald-50/60 border border-emerald-200/80 p-5 sm:p-6 rounded-xl">
        <div className="flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-lg bg-emerald-100/80 border border-emerald-300/60 flex items-center justify-center text-[#16845B] shrink-0 mt-0.5">
            <ShieldCheck className="w-5 h-5 text-[#16845B]" strokeWidth={2} />
          </div>
          <div>
            <h2 id="security-heading" className="text-base sm:text-lg font-semibold text-[#202938] tracking-tight">
              100% Client-Side Privacy Guarantee
            </h2>
            <p className="mt-1 text-xs sm:text-[13px] text-[#202938]/85 leading-relaxed font-normal">
              {tool.privacyNote || 'Your documents are never uploaded to an external server. All document processing takes place directly in your web browser through WebAssembly and HTML5 canvas APIs. The files remain exclusively on your device.'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-medium text-[#16845B]">
              <span className="flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5" /> Zero Server Uploads
              </span>
              <span className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> Local Browser Memory
              </span>
              <span className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" /> No Account Required
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Tool-Specific Frequently Asked Questions */}
      {tool.faqs && tool.faqs.length > 0 && (
        <section aria-labelledby="faqs-heading">
          <div className="flex items-center gap-2 text-xs font-medium text-[#667085] mb-2">
            <span className="text-[#3867C8] font-semibold">Answers</span>
            <span aria-hidden="true">·</span>
            <span>Common questions about {tool.name}</span>
          </div>
          <h2 id="faqs-heading" className="text-xl sm:text-2xl font-semibold text-[#202938] tracking-tight mb-5 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#3867C8]" strokeWidth={2} />
            <span>Frequently Asked Questions</span>
          </h2>
          <div className="space-y-3">
            {tool.faqs.map((faq, idx) => (
              <div 
                key={idx}
                className="p-5 rounded-xl bg-white border border-[#DFE2DF] shadow-2xs"
              >
                <h3 className="text-sm font-semibold text-[#202938]">
                  {faq.question}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#667085] mt-2 leading-relaxed font-normal">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. Curated Related PDF Tools (Internal Linking) */}
      {relatedTools.length > 0 && (
        <section aria-labelledby="related-heading" className="pt-4">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 id="related-heading" className="text-lg font-semibold text-[#202938] tracking-tight">
                Related PDF Tools
              </h2>
              <p className="text-xs text-[#667085] mt-0.5">
                Complementary utilities frequently used alongside {tool.name}.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {relatedTools.map((relTool) => (
              <a
                key={relTool.id}
                href={`/${relTool.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onSelectTool(relTool.slug);
                }}
                className="p-4 rounded-xl bg-white border border-[#DFE2DF] hover:border-[#3867C8]/40 hover:shadow-sm transition-all group flex flex-col justify-between block"
              >
                <div>
                  <span className="text-[11px] font-semibold text-[#3867C8] uppercase tracking-wider block mb-1">
                    {relTool.categoryLabel}
                  </span>
                  <h3 className="text-sm font-semibold text-[#202938] group-hover:text-[#3867C8] transition-colors">
                    {relTool.name}
                  </h3>
                  <p className="text-xs text-[#667085] mt-1 line-clamp-2 leading-relaxed">
                    {relTool.shortDesc}
                  </p>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#DFE2DF] flex items-center justify-between text-xs font-medium text-[#3867C8]">
                  <span>Open Tool</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
