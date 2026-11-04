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
    <div className="mt-14 pt-10 border-t border-[#E5E1F0] space-y-12">
      {/* 1. How to use this tool (Numbered steps) */}
      {tool.instructions && tool.instructions.length > 0 && (
        <section aria-labelledby="how-to-use-heading">
          <div className="flex items-center gap-2 text-xs font-medium text-[#69677D] mb-2">
            <span className="text-[#6756D9] font-semibold">User Guide</span>
            <span aria-hidden="true">·</span>
            <span>Step-by-step workflow</span>
          </div>
          <h2 id="how-to-use-heading" className="text-xl sm:text-2xl font-semibold text-[#242239] tracking-tight mb-5">
            How to use {tool.name}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {tool.instructions.map((step) => (
              <div 
                key={step.step} 
                className="interactive-card group bg-white p-5 rounded-2xl border border-[#E5E1F0] shadow-2xs flex flex-col justify-between"
              >
                <div>
                  <div className="w-7 h-7 rounded-lg bg-[#EAE5FF] text-[#6756D9] font-mono font-semibold text-xs flex items-center justify-center mb-3 transition-transform duration-200 group-hover:scale-105">
                    {step.step}
                  </div>
                  <h3 className="text-sm font-semibold text-[#242239] group-hover:text-[#6756D9] transition-colors mb-1.5">
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#69677D] leading-relaxed font-normal">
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
          <div className="flex items-center gap-2 text-xs font-medium text-[#69677D] mb-2">
            <span className="text-[#6756D9] font-semibold">Capabilities</span>
            <span aria-hidden="true">·</span>
            <span>Document specifications</span>
          </div>
          <h2 id="features-heading" className="text-xl sm:text-2xl font-semibold text-[#242239] tracking-tight mb-5">
            Key Features of {tool.name}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {tool.features.map((feat, idx) => (
              <div 
                key={idx}
                className="interactive-card group flex items-start gap-3 p-4 rounded-2xl bg-white border border-[#E5E1F0] shadow-2xs"
              >
                <div className="w-5 h-5 rounded-md bg-[#EAE5FF] flex items-center justify-center text-[#6756D9] shrink-0 mt-0.5 transition-transform duration-200 group-hover:scale-110">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#6756D9]" strokeWidth={2.2} />
                </div>
                <span className="text-xs sm:text-[13px] text-[#242239] font-normal leading-relaxed">
                  {feat}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Supported File Formats & Compatibility */}
      <section aria-labelledby="formats-heading" className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E5E1F0] shadow-2xs">
        <h2 id="formats-heading" className="text-base sm:text-lg font-semibold text-[#242239] tracking-tight mb-3 flex items-center gap-2">
          <FileCheck className="w-4 h-4 text-[#6756D9]" strokeWidth={2} />
          <span>Supported File Formats &amp; Compatibility</span>
        </h2>
        <p className="text-xs sm:text-sm text-[#69677D] leading-relaxed mb-4">
          All processing strictly follows standard ISO 32000 PDF specifications, ensuring that output documents render identically across Adobe Acrobat, Google Chrome, Apple Preview, and mobile operating systems.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 bg-[#EFEDFA] rounded-xl border border-[#E5E1F0]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#69677D] block mb-1.5">
              Input Formats Supported
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(tool.supportedFormats?.input || ['.pdf']).map((fmt) => (
                <span key={fmt} className="px-2 py-0.5 bg-white border border-[#E5E1F0] text-xs font-mono font-medium text-[#242239] rounded">
                  {fmt}
                </span>
              ))}
            </div>
          </div>
          <div className="p-3 bg-[#EFEDFA] rounded-xl border border-[#E5E1F0]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#69677D] block mb-1.5">
              Export / Output Formats
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(tool.supportedFormats?.output || ['.pdf']).map((fmt) => (
                <span key={fmt} className="px-2 py-0.5 bg-white border border-[#6756D9]/30 text-xs font-mono font-medium text-[#6756D9] rounded">
                  {fmt}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Privacy & Security Explanation */}
      <section aria-labelledby="security-heading" className="bg-emerald-50/60 border border-emerald-200/80 p-5 sm:p-6 rounded-2xl">
        <div className="flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-100/80 border border-emerald-300/60 flex items-center justify-center text-[#16845B] shrink-0 mt-0.5">
            <ShieldCheck className="w-5 h-5 text-[#16845B]" strokeWidth={2} />
          </div>
          <div>
            <h2 id="security-heading" className="text-base sm:text-lg font-semibold text-[#242239] tracking-tight">
              100% Client-Side Privacy Guarantee
            </h2>
            <p className="mt-1 text-xs sm:text-[13px] text-[#242239]/85 leading-relaxed font-normal">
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
          <div className="flex items-center gap-2 text-xs font-medium text-[#69677D] mb-2">
            <span className="text-[#6756D9] font-semibold">Answers</span>
            <span aria-hidden="true">·</span>
            <span>Common questions about {tool.name}</span>
          </div>
          <h2 id="faqs-heading" className="text-xl sm:text-2xl font-semibold text-[#242239] tracking-tight mb-5 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#6756D9]" strokeWidth={2} />
            <span>Frequently Asked Questions</span>
          </h2>
          <div className="space-y-3">
            {tool.faqs.map((faq, idx) => (
              <div 
                key={idx}
                className="p-5 rounded-2xl bg-white border border-[#E5E1F0] hover:border-[#6756D9]/30 transition-colors duration-150 shadow-2xs"
              >
                <h3 className="text-sm font-semibold text-[#242239]">
                  {faq.question}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#69677D] mt-2 leading-relaxed font-normal">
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
              <h2 id="related-heading" className="text-lg font-semibold text-[#242239] tracking-tight">
                Related PDF Tools
              </h2>
              <p className="text-xs text-[#69677D] mt-0.5">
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
                className="interactive-card p-4 rounded-2xl bg-white border border-[#E5E1F0] hover:border-[#6756D9]/40 group flex flex-col justify-between block"
              >
                <div>
                  <span className="text-[11px] font-semibold text-[#6756D9] uppercase tracking-wider block mb-1">
                    {relTool.categoryLabel}
                  </span>
                  <h3 className="text-sm font-semibold text-[#242239] group-hover:text-[#6756D9] transition-colors">
                    {relTool.name}
                  </h3>
                  <p className="text-xs text-[#69677D] mt-1 line-clamp-2 leading-relaxed">
                    {relTool.shortDesc}
                  </p>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#E5E1F0] flex items-center justify-between text-xs font-medium text-[#6756D9]">
                  <span>Open Tool</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform duration-200" />
                </div>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
