import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { FAQS } from '../data/toolsData';

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleItem = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section className="py-14 sm:py-20 border-t border-[#dde1f0] bg-[#f6f7fb]">
      <div className="max-w-[820px] mx-auto px-4 sm:px-7">
        
        {/* Section Heading */}
        <div data-reveal className="mb-9">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#101936] bg-[#ffd84d] px-3 py-1 rounded-full mb-3">
            <span>Frequently Asked Questions</span>
          </div>
          <h2 className="font-['Bricolage_Grotesque'] text-[28px] sm:text-[36px] font-bold text-[#101936] tracking-[-0.025em] leading-[1.1]">
            Common questions, answered.
          </h2>
          <p className="mt-2 text-[15px] text-[#56608a] font-normal leading-relaxed">
            Everything you need to know about client-side processing, device memory, and format support.
          </p>
        </div>

        {/* Accordions */}
        <div className="space-y-3">
          {FAQS.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={index}
                data-reveal
                className={`bg-white border rounded-[18px] overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  isOpen
                    ? 'border-[#2f4bff] shadow-[0_14px_30px_-18px_rgba(16,25,54,0.16)]'
                    : 'border-[#dde1f0] hover:border-[#2f4bff]'
                }`}
              >
                <button
                  onClick={() => toggleItem(index)}
                  className="w-full p-5 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-[#f6f7fb]/60 transition-colors duration-200"
                  aria-expanded={isOpen}
                >
                  <span className="font-['Bricolage_Grotesque'] text-[16px] sm:text-[17px] font-bold text-[#101936] tracking-[-0.01em]">
                    {faq.question}
                  </span>
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${isOpen ? 'rotate-180 bg-[#ffd84d] text-[#101936]' : 'bg-[#f6f7fb] text-[#56608a]'}`}>
                    <ChevronDown className="w-4 h-4" strokeWidth={2.2} />
                  </div>
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-0 text-[14.5px] text-[#56608a] font-normal leading-[1.6] border-t border-[#dde1f0] animate-slide-down">
                    <div className="pt-3.5">
                      {faq.answer}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
