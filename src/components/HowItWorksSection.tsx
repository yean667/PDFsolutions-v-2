import { MousePointerClick, UploadCloud, SlidersHorizontal, Download } from 'lucide-react';

export function HowItWorksSection() {
  const steps = [
    {
      num: '01',
      icon: MousePointerClick,
      title: 'Select your PDF tool',
      desc: 'Choose from Compress, Merge, Split, Convert, Rotate, Sign, or Edit based on your immediate task.'
    },
    {
      num: '02',
      icon: UploadCloud,
      title: 'Drop your document',
      desc: 'Drag your file into the browser workspace. Your data stays entirely in local memory.'
    },
    {
      num: '03',
      icon: SlidersHorizontal,
      title: 'Adjust settings',
      desc: 'Fine-tune options with instant live visual preview — compression ratio, rotation angles, or redactions.'
    },
    {
      num: '04',
      icon: Download,
      title: 'Download result',
      desc: 'Save your ready document instantly to your local disk. Fast, private, and zero watermark.'
    }
  ];

  return (
    <section className="py-14 sm:py-18 bg-[#f6f7fb] border-t border-[#dde1f0]">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-7">
        
        {/* Section Heading */}
        <div data-reveal className="max-w-2xl mb-9">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#101936] bg-[#ffd84d] px-3 py-1 rounded-full mb-3">
            <span>4-Step Workflow</span>
          </div>
          <h2 className="font-['Bricolage_Grotesque'] text-[28px] sm:text-[36px] font-bold text-[#101936] tracking-[-0.025em] leading-[1.1]">
            How it works in 4 simple steps.
          </h2>
          <p className="mt-2.5 text-[15px] text-[#56608a] font-normal leading-relaxed">
            No installation, no account creation, and no server queues. Everything executes instantly inside this tab.
          </p>
        </div>

        {/* Steps Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[14px]">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div
                key={idx}
                data-reveal
                className="group bg-white border border-[#dde1f0] rounded-[18px] p-6 flex flex-col justify-between hover:border-[#2f4bff] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:shadow-[0_18px_36px_-18px_rgba(16,25,54,0.22)]"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-[38px] h-[38px] rounded-[10px] bg-[#f6f7fb] group-hover:bg-[#ffd84d] flex items-center justify-center text-[#101936] transition-colors duration-200">
                      <Icon className="w-4.5 h-4.5 text-[#101936]" strokeWidth={2} />
                    </div>
                    <span className="font-['Bricolage_Grotesque'] text-xs font-bold text-[#101936] px-2.5 py-1 rounded-full bg-[#f6f7fb] group-hover:bg-[#ffd84d] transition-colors">
                      {step.num}
                    </span>
                  </div>
                  <h3 className="font-['Bricolage_Grotesque'] text-[18px] font-bold text-[#101936] tracking-[-0.015em]">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] text-[#56608a] font-normal leading-[1.45]">
                    {step.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
