import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { FAQS } from '../data/toolsData';

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleItem = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section className="py-14 sm:py-20 border-t border-[#E5E1F0] bg-[#F5F3FF]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="text-center max-w-xl mx-auto mb-10">
          <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#69677D] mb-2">
            <span>Knowledge Base</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#6756D9] font-semibold">Frequently Asked Questions</span>
          </div>
          <h2 className="text-[24px] sm:text-[28px] font-semibold text-[#242239] tracking-tight">
            Frequently Asked Questions
          </h2>
          <p className="mt-2 text-sm text-[#69677D] font-normal leading-relaxed">
            Common questions regarding client-side processing, device memory, and format support.
          </p>
        </div>

        {/* Accordions */}
        <div className="space-y-3">
          {FAQS.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={index}
                className="bg-white border border-[#E5E1F0] rounded-2xl overflow-hidden shadow-2xs transition-colors duration-150"
              >
                <button
                  onClick={() => toggleItem(index)}
                  className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-[#EFEDFA] transition-colors duration-150"
                  aria-expanded={isOpen}
                >
                  <span className={`text-[15px] font-semibold transition-colors ${isOpen ? 'text-[#6756D9]' : 'text-[#242239]'}`}>
                    {faq.question}
                  </span>
                  <div className={`w-5 h-5 flex items-center justify-center shrink-0 transition-transform duration-150 ${isOpen ? 'rotate-180 text-[#6756D9]' : 'text-[#89869C]'}`}>
                    <ChevronDown className="w-4 h-4" strokeWidth={2} />
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-0 text-sm text-[#69677D] font-normal leading-relaxed border-t border-[#E5E1F0]">
                    <div className="pt-3">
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
