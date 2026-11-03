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
    <section className="py-14 sm:py-18 bg-[#F0F1ED] border-t border-[#DFE2DF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#667085] mb-2">
            <span>Workflow</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#3867C8] font-semibold">Simple Execution</span>
          </div>
          <h2 className="text-[24px] sm:text-[28px] font-semibold text-[#202938] tracking-tight">
            How it works in 4 simple steps
          </h2>
          <p className="mt-2 text-sm text-[#667085] font-normal leading-relaxed">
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
                className="bg-white border border-[#DFE2DF] rounded-xl p-5 flex flex-col justify-between hover:border-[#3867C8]/40 hover:shadow-2xs transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-9 h-9 rounded-lg bg-[#F0F1ED] border border-[#DFE2DF] flex items-center justify-center text-[#3867C8] shadow-2xs">
                      <Icon className="w-4.5 h-4.5 text-[#3867C8]" strokeWidth={2} />
                    </div>
                    <span className="font-mono text-xs font-bold text-[#3867C8]">
                      {step.num}
                    </span>
                  </div>
                  <h3 className="text-[15px] font-semibold text-[#202938]">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-[13px] text-[#667085] font-normal leading-relaxed">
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
