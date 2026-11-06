import { 
  CheckCircle2, 
  HelpCircle, 
  ShieldCheck, 
  FileCheck, 
  ArrowRight,
  Cpu,
  Lock,
  Layers,
} from 'lucide-react';
import { PDFTool } from '../types';
import { TOOLS } from '../data/toolsData';

interface ToolSeoContentProps {
  tool: PDFTool;
  onSelectTool: (slug: string) => void;
}

export function ToolSeoContent({ tool, onSelectTool }: ToolSeoContentProps) {
  const relatedTools = (tool.relatedSlugs && tool.relatedSlugs.length > 0)
    ? tool.relatedSlugs.map((slug) => TOOLS.find((t) => t.slug === slug)).filter(Boolean) as PDFTool[]
    : TOOLS.filter((t) => t.category === tool.category && t.slug !== tool.slug).slice(0, 4);

  return (
    <div className="mt-10 pt-7 border-t border-[#dde1f0] space-y-12">
      {/* Reference .nav2 Quick Tool Switcher Pills across all 30 tools */}
      <nav data-reveal aria-label="Quick tool switcher" className="pb-4 border-b border-[#dde1f0]">
        <p className="text-xs font-bold text-[#56608a] uppercase tracking-wider mb-3">
          Switch to another PDF tool
        </p>
        <div className="flex flex-wrap gap-1.5">
          {TOOLS.map((t) => {
            const isCurrent = t.slug === tool.slug;
            return (
              <a
                key={t.id}
                href={`/${t.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onSelectTool(t.slug);
                }}
                className={`text-[12px] font-medium px-3 py-1.5 rounded-full border transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-[#101936] text-[#f6f7fb] border-[#101936] font-semibold'
                    : 'bg-white border-[#dde1f0] text-[#56608a] hover:bg-[#ffd84d] hover:border-[#ffd84d] hover:text-[#101936]'
                }`}
              >
                {t.name}
              </a>
            );
          })}
        </div>
      </nav>

      {/* 1. How to use this tool (Numbered steps) */}
      {tool.instructions && tool.instructions.length > 0 && (
        <section data-reveal aria-labelledby="how-to-use-heading">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#101936] bg-[#ffd84d] px-3 py-1 rounded-full mb-3">
            <span>Step-by-Step Guide</span>
          </div>
          <h2 id="how-to-use-heading" className="font-['Bricolage_Grotesque'] text-[24px] sm:text-[30px] font-bold text-[#101936] tracking-[-0.02em] mb-5">
            How to use {tool.name}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px]">
            {tool.instructions.map((step) => (
              <div 
                key={step.step}
                data-reveal
                className="group bg-white p-6 rounded-[18px] border border-[#dde1f0] hover:border-[#2f4bff] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:shadow-[0_18px_36px_-18px_rgba(16,25,54,0.22)] flex flex-col justify-between"
              >
                <div>
                  <div className="w-8 h-8 rounded-[10px] bg-[#f6f7fb] group-hover:bg-[#ffd84d] text-[#101936] font-['Bricolage_Grotesque'] font-bold text-xs flex items-center justify-center mb-3.5 transition-colors">
                    {step.step}
                  </div>
                  <h3 className="font-['Bricolage_Grotesque'] text-[17px] font-bold text-[#101936] mb-1.5">
                    {step.title}
                  </h3>
                  <p className="text-[13.5px] text-[#56608a] leading-[1.5] font-normal">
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
        <section data-reveal aria-labelledby="features-heading">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#101936] bg-[#ffd84d] px-3 py-1 rounded-full mb-3">
            <span>Capabilities &amp; Specs</span>
          </div>
          <h2 id="features-heading" className="font-['Bricolage_Grotesque'] text-[24px] sm:text-[30px] font-bold text-[#101936] tracking-[-0.02em] mb-5">
            Key Features of {tool.name}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-[14px]">
            {tool.features.map((feat, idx) => (
              <div 
                key={idx}
                data-reveal
                className="group flex items-start gap-3 p-5 rounded-[18px] bg-white border border-[#dde1f0] hover:border-[#2f4bff] transition-all duration-200"
              >
                <div className="w-6 h-6 rounded-[8px] bg-[#ffd84d] flex items-center justify-center text-[#101936] shrink-0 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#101936]" strokeWidth={2.2} />
                </div>
                <span className="text-[13.5px] text-[#101936] font-normal leading-relaxed">
                  {feat}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Supported File Formats & Compatibility */}
      <section data-reveal aria-labelledby="formats-heading" className="bg-white p-6 sm:p-7 rounded-[22px] border border-[#dde1f0]">
        <h2 id="formats-heading" className="font-['Bricolage_Grotesque'] text-[20px] font-bold text-[#101936] tracking-[-0.015em] mb-2.5 flex items-center gap-2">
          <FileCheck className="w-5 h-5 text-[#2f4bff]" strokeWidth={2} />
          <span>Supported File Formats &amp; Compatibility</span>
        </h2>
        <p className="text-[14px] text-[#56608a] leading-relaxed mb-4">
          All processing strictly follows standard ISO 32000 PDF specifications, ensuring that output documents render identically across Adobe Acrobat, Google Chrome, Apple Preview, and mobile operating systems.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="p-4 bg-[#f6f7fb] rounded-[14px] border border-[#dde1f0]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#56608a] block mb-2">
              Input Formats Supported
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(tool.supportedFormats?.input || ['.pdf']).map((fmt) => (
                <span key={fmt} className="px-2.5 py-0.5 bg-white border border-[#dde1f0] text-xs font-mono font-semibold text-[#101936] rounded-full">
                  {fmt}
                </span>
              ))}
            </div>
          </div>
          <div className="p-4 bg-[#f6f7fb] rounded-[14px] border border-[#dde1f0]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#56608a] block mb-2">
              Export / Output Formats
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(tool.supportedFormats?.output || ['.pdf']).map((fmt) => (
                <span key={fmt} className="px-2.5 py-0.5 bg-[#ffd84d] text-xs font-mono font-bold text-[#101936] rounded-full">
                  {fmt}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Privacy & Security Explanation */}
      <section data-reveal aria-labelledby="security-heading" className="bg-[#101936] text-[#f6f7fb] p-6 sm:p-7 rounded-[22px]">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-[12px] bg-[#ffd84d] flex items-center justify-center text-[#101936] shrink-0 mt-0.5">
            <ShieldCheck className="w-5 h-5 text-[#101936]" strokeWidth={2.2} />
          </div>
          <div>
            <h2 id="security-heading" className="font-['Bricolage_Grotesque'] text-[20px] font-bold text-[#f6f7fb] tracking-[-0.015em]">
              100% Client-Side Privacy Guarantee
            </h2>
            <p className="mt-1.5 text-[14px] text-[#cfd5ee] leading-relaxed font-normal">
              {tool.privacyNote || 'Your documents are never uploaded to an external server. All document processing takes place directly in your web browser through WebAssembly and HTML5 canvas APIs. The files remain exclusively on your device.'}
            </p>
            <div className="mt-3.5 flex flex-wrap items-center gap-4 text-xs font-semibold text-[#ffd84d]">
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
        <section data-reveal aria-labelledby="faqs-heading">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#101936] bg-[#ffd84d] px-3 py-1 rounded-full mb-3">
            <span>Common Questions</span>
          </div>
          <h2 id="faqs-heading" className="font-['Bricolage_Grotesque'] text-[24px] sm:text-[30px] font-bold text-[#101936] tracking-[-0.02em] mb-5 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#2f4bff]" strokeWidth={2} />
            <span>Frequently Asked Questions</span>
          </h2>
          <div className="space-y-3">
            {tool.faqs.map((faq, idx) => (
              <div 
                key={idx}
                data-reveal
                className="p-5 sm:p-6 rounded-[18px] bg-white border border-[#dde1f0] hover:border-[#2f4bff] transition-colors duration-150"
              >
                <h3 className="font-['Bricolage_Grotesque'] text-[16px] font-bold text-[#101936]">
                  {faq.question}
                </h3>
                <p className="text-[13.5px] text-[#56608a] mt-2 leading-[1.6] font-normal">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. Curated Related PDF Tools (Internal Linking) */}
      {relatedTools.length > 0 && (
        <section data-reveal aria-labelledby="related-heading" className="pt-2">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 id="related-heading" className="font-['Bricolage_Grotesque'] text-[22px] font-bold text-[#101936] tracking-[-0.015em]">
                Related PDF Tools
              </h2>
              <p className="text-xs text-[#56608a] mt-0.5">
                Complementary utilities frequently used alongside {tool.name}.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[14px]">
            {relatedTools.map((relTool) => (
              <a
                key={relTool.id}
                href={`/${relTool.slug}`}
                data-reveal
                onClick={(e) => {
                  e.preventDefault();
                  onSelectTool(relTool.slug);
                }}
                className="p-5 rounded-[18px] bg-white border border-[#dde1f0] hover:border-[#2f4bff] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:shadow-[0_18px_36px_-18px_rgba(16,25,54,0.22)] group flex flex-col justify-between block"
              >
                <div>
                  <span className="inline-block text-[10px] font-bold text-[#101936] bg-[#ffd84d] px-2.5 py-0.5 rounded-full uppercase tracking-wider mb-2">
                    {relTool.categoryLabel}
                  </span>
                  <h3 className="font-['Bricolage_Grotesque'] text-[16px] font-bold text-[#101936]">
                    {relTool.name}
                  </h3>
                  <p className="text-xs text-[#56608a] mt-1 line-clamp-2 leading-relaxed">
                    {relTool.shortDesc}
                  </p>
                </div>
                <div className="mt-3.5 pt-2.5 border-t border-[#dde1f0] flex items-center justify-between text-xs font-semibold text-[#2f4bff]">
                  <span>Open Tool</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1.5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]" />
                </div>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
