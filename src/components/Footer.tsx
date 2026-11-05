import React from 'react';
import { TOOLS } from '../data/toolsData';

interface FooterProps {
  onNavigate: (view: string) => void;
  onOpenContact: () => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
}

export const Footer = React.memo(function Footer({ 
  onNavigate, 
  onOpenContact: _onOpenContact, 
  onOpenPrivacy: _onOpenPrivacy, 
  onOpenTerms: _onOpenTerms 
}: FooterProps) {
  const currentYear = new Date().getFullYear();

  const organizeTools = TOOLS.filter(t => t.category === 'organize' || t.category === 'optimize');
  const convertTools = TOOLS.filter(t => t.category === 'convert').slice(0, 8);
  const editAndAdvancedTools = TOOLS.filter(t => t.category === 'edit' || t.category === 'advanced').slice(0, 8);

  return (
    <footer className="bg-[#f6f7fb] border-t border-[#dde1f0] transition-colors font-sans">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-7 py-12 sm:py-14">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 lg:gap-10">
          
          {/* Brand Info (2 cols on md) */}
          <div className="col-span-2">
            <a 
              href="/"
              onClick={(e) => { e.preventDefault(); onNavigate('home'); }}
              className="inline-flex items-center gap-2 cursor-pointer group select-none mb-3"
            >
              <img 
                src="/logo.png" 
                alt="PDFSolutions Logo" 
                className="w-[26px] h-[26px] rounded-[6px] object-contain transition-transform duration-200 group-hover:scale-105 shadow-2xs shrink-0"
                width={26}
                height={26}
                loading="lazy"
              />
              <span className="font-['Bricolage_Grotesque'] font-bold text-[18px] tracking-[-0.02em] text-[#101936] leading-none">
                PDFSolutions
              </span>
            </a>

            <p className="text-[13.5px] text-[#56608a] font-normal leading-relaxed max-w-sm">
              Every PDF job, done in your browser. A complete suite of 29 free client-side PDF tools with zero server uploads.
            </p>

            <div className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#101936] bg-[#ffd84d] px-3 py-1 rounded-full">
              <span>Built with ♥ by Aru · 100% client-side</span>
            </div>
          </div>

          {/* Column 1: Organize & Optimize */}
          <div>
            <h4 className="font-['Bricolage_Grotesque'] text-xs font-bold uppercase tracking-wider text-[#101936] mb-3">
              <a href="/tools/organize-pdf" onClick={(e) => { e.preventDefault(); onNavigate('tools-organize'); }} className="hover:text-[#2f4bff]">
                Organize & Optimize
              </a>
            </h4>
            <ul className="space-y-1.5 text-[13px]">
              {organizeTools.map((t) => (
                <li key={t.id}>
                  <a
                    href={`/${t.slug}`}
                    onClick={(e) => { e.preventDefault(); onNavigate(`tool-${t.slug}`); }}
                    className="text-[#56608a] hover:text-[#101936] transition-colors duration-150 block"
                  >
                    {t.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 2: Convert PDF */}
          <div>
            <h4 className="font-['Bricolage_Grotesque'] text-xs font-bold uppercase tracking-wider text-[#101936] mb-3">
              <a href="/tools/convert-pdf" onClick={(e) => { e.preventDefault(); onNavigate('tools-convert'); }} className="hover:text-[#2f4bff]">
                Convert PDF
              </a>
            </h4>
            <ul className="space-y-1.5 text-[13px]">
              {convertTools.map((t) => (
                <li key={t.id}>
                  <a
                    href={`/${t.slug}`}
                    onClick={(e) => { e.preventDefault(); onNavigate(`tool-${t.slug}`); }}
                    className="text-[#56608a] hover:text-[#101936] transition-colors duration-150 block"
                  >
                    {t.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Edit & Advanced */}
          <div>
            <h4 className="font-['Bricolage_Grotesque'] text-xs font-bold uppercase tracking-wider text-[#101936] mb-3">
              <a href="/tools/edit-pdf" onClick={(e) => { e.preventDefault(); onNavigate('tools-edit'); }} className="hover:text-[#2f4bff]">
                Edit & Protect
              </a>
            </h4>
            <ul className="space-y-1.5 text-[13px]">
              {editAndAdvancedTools.map((t) => (
                <li key={t.id}>
                  <a
                    href={`/${t.slug}`}
                    onClick={(e) => { e.preventDefault(); onNavigate(`tool-${t.slug}`); }}
                    className="text-[#56608a] hover:text-[#101936] transition-colors duration-150 block"
                  >
                    {t.name}
                  </a>
                </li>
              ))}
              <li className="pt-1">
                <a
                  href="/tools"
                  onClick={(e) => { e.preventDefault(); onNavigate('tools'); }}
                  className="font-semibold text-[#2f4bff] hover:text-[#101936] hover:underline block"
                >
                  View All 29 Tools →
                </a>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom bar matching Reference Footer */}
        <div className="mt-10 pt-7 border-t border-[#dde1f0] flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-[#56608a]">
          <p>© {currentYear} PDFSolutions · Built with ♥ by Aru · 100% client-side</p>
          <div className="flex items-center gap-5 flex-wrap justify-center sm:justify-end">
            <a href="/tools" onClick={(e) => { e.preventDefault(); onNavigate('tools'); }} className="hover:text-[#101936] transition-colors">All Tools</a>
            <a href="/blog" onClick={(e) => { e.preventDefault(); onNavigate('blog'); }} className="hover:text-[#101936] transition-colors">Blog</a>
            <a href="/about" onClick={(e) => { e.preventDefault(); onNavigate('about'); }} className="hover:text-[#101936] transition-colors">About</a>
            <a href="/privacy-policy" onClick={(e) => { e.preventDefault(); onNavigate('privacy-policy'); }} className="hover:text-[#101936] transition-colors">Privacy</a>
            <a href="/terms" onClick={(e) => { e.preventDefault(); onNavigate('terms'); }} className="hover:text-[#101936] transition-colors">Terms</a>
            <a href="/contact" onClick={(e) => { e.preventDefault(); onNavigate('contact'); }} className="hover:text-[#101936] transition-colors">Contact</a>
          </div>
        </div>
      </div>
    </footer>
  );
});
