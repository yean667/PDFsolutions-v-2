import { TOOLS } from '../data/toolsData';

interface FooterProps {
  onNavigate: (view: string) => void;
  onOpenContact: () => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
}

export function Footer({ 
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
    <footer className="bg-[#F5F3FF] border-t border-[#E5E1F0] transition-colors font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 lg:gap-10">
          
          {/* Brand Info (2 cols on md) */}
          <div className="col-span-2">
            <a 
              href="/"
              onClick={(e) => { e.preventDefault(); onNavigate('home'); }}
              className="flex items-center gap-2.5 cursor-pointer group select-none mb-3 inline-flex"
            >
              <div className="w-7 h-7 rounded-lg bg-[#6756D9] flex items-center justify-center text-white shadow-2xs">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
              </div>
              <span className="text-[16px] font-semibold tracking-tight text-[#242239]">
                PDF<span className="text-[#6756D9]">Solutions</span>
              </span>
            </a>

            <p className="text-[13px] text-[#69677D] font-normal leading-relaxed max-w-sm">
              Every PDF problem. One simple solution. A comprehensive, free suite of 29 client-side PDF utilities running directly in your browser.
            </p>

            <div className="mt-4 flex items-center gap-2 text-xs text-[#89869C]">
              <span>Client-side WebAssembly</span>
              <span aria-hidden="true">·</span>
              <span>100% Private by Design</span>
            </div>
          </div>

          {/* Column 1: Organize & Optimize */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#242239] mb-3">
              <a href="/tools/organize-pdf" onClick={(e) => { e.preventDefault(); onNavigate('tools-organize'); }} className="hover:text-[#6756D9]">
                Organize & Optimize
              </a>
            </h4>
            <ul className="space-y-1.5 text-[13px]">
              {organizeTools.map((t) => (
                <li key={t.id}>
                  <a
                    href={`/${t.slug}`}
                    onClick={(e) => { e.preventDefault(); onNavigate(`tool-${t.slug}`); }}
                    className="text-[#69677D] hover:text-[#6756D9] transition-colors duration-150 block"
                  >
                    {t.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 2: Convert PDF */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#242239] mb-3">
              <a href="/tools/convert-pdf" onClick={(e) => { e.preventDefault(); onNavigate('tools-convert'); }} className="hover:text-[#6756D9]">
                Convert PDF
              </a>
            </h4>
            <ul className="space-y-1.5 text-[13px]">
              {convertTools.map((t) => (
                <li key={t.id}>
                  <a
                    href={`/${t.slug}`}
                    onClick={(e) => { e.preventDefault(); onNavigate(`tool-${t.slug}`); }}
                    className="text-[#69677D] hover:text-[#6756D9] transition-colors duration-150 block"
                  >
                    {t.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Edit & Advanced */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#242239] mb-3">
              <a href="/tools/edit-pdf" onClick={(e) => { e.preventDefault(); onNavigate('tools-edit'); }} className="hover:text-[#6756D9]">
                Edit & Protect
              </a>
            </h4>
            <ul className="space-y-1.5 text-[13px]">
              {editAndAdvancedTools.map((t) => (
                <li key={t.id}>
                  <a
                    href={`/${t.slug}`}
                    onClick={(e) => { e.preventDefault(); onNavigate(`tool-${t.slug}`); }}
                    className="text-[#69677D] hover:text-[#6756D9] transition-colors duration-150 block"
                  >
                    {t.name}
                  </a>
                </li>
              ))}
              <li className="pt-1">
                <a
                  href="/tools"
                  onClick={(e) => { e.preventDefault(); onNavigate('tools'); }}
                  className="font-medium text-[#6756D9] hover:text-[#5544C5] hover:underline block"
                >
                  View All 29 Tools →
                </a>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom bar */}
        <div className="mt-10 pt-6 border-t border-[#E5E1F0] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#69677D]">
          <p>© {currentYear} PDFSolutions. All rights reserved.</p>
          <div className="flex items-center gap-5 flex-wrap justify-center sm:justify-end">
            <a href="/tools" onClick={(e) => { e.preventDefault(); onNavigate('tools'); }} className="hover:text-[#6756D9] transition-colors">All Tools</a>
            <a href="/blog" onClick={(e) => { e.preventDefault(); onNavigate('blog'); }} className="hover:text-[#6756D9] transition-colors">Blog</a>
            <a href="/about" onClick={(e) => { e.preventDefault(); onNavigate('about'); }} className="hover:text-[#6756D9] transition-colors">About</a>
            <a href="/privacy-policy" onClick={(e) => { e.preventDefault(); onNavigate('privacy-policy'); }} className="hover:text-[#6756D9] transition-colors">Privacy</a>
            <a href="/terms" onClick={(e) => { e.preventDefault(); onNavigate('terms'); }} className="hover:text-[#6756D9] transition-colors">Terms</a>
            <a href="/contact" onClick={(e) => { e.preventDefault(); onNavigate('contact'); }} className="hover:text-[#6756D9] transition-colors">Contact</a>
          </div>
        </div>

        {/* Creator credit */}
        <div className="mt-6 pt-5 border-t border-[#E5E1F0] flex items-center justify-center">
          <p className="text-[11.5px] sm:text-xs text-[#69677D] font-normal tracking-wide text-center select-none">
            Built with <span className="text-rose-500 mx-0.5 inline-block text-[11px]" aria-label="love">♥</span> by Aru
          </p>
        </div>
      </div>
    </footer>
  );
}
