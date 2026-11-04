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
    <section className="py-14 sm:py-18 bg-[#EFEDFA] border-t border-[#E5E1F0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#69677D] mb-2">
            <span>Workflow</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#6756D9] font-semibold">Simple Execution</span>
          </div>
          <h2 className="text-[24px] sm:text-[28px] font-semibold text-[#242239] tracking-tight">
            How it works in 4 simple steps
          </h2>
          <p className="mt-2 text-sm text-[#69677D] font-normal leading-relaxed">
            No installation, no account creation, and no server queues. Everything executes instantly.
          </p>
        </div>

        {/* Steps Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div
                key={idx}
                className="interactive-card group bg-white border border-[#E5E1F0] rounded-2xl p-5 flex flex-col justify-between hover:border-[#6756D9]/40"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-9 h-9 rounded-xl bg-[#EAE5FF] border border-[#6756D9]/20 flex items-center justify-center text-[#6756D9] shadow-2xs transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-2">
                      <Icon className="w-4.5 h-4.5 text-[#6756D9]" strokeWidth={2} />
                    </div>
                    <span className="font-mono text-xs font-bold text-[#6756D9] px-2 py-0.5 rounded-md bg-[#F5F3FF] group-hover:bg-[#EAE5FF] transition-colors">
                      {step.num}
                    </span>
                  </div>
                  <h3 className="text-[15px] font-semibold text-[#242239] group-hover:text-[#6756D9] transition-colors duration-150">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-[13px] text-[#69677D] font-normal leading-relaxed">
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
