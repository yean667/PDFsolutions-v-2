import { ShieldCheck, Zap, Lock, Smartphone, HeartHandshake, EyeOff } from 'lucide-react';

export function WhyUsSection() {
  const benefits = [
    {
      icon: EyeOff,
      title: '100% Client-Side Privacy',
      desc: 'Your files are processed directly inside your browser window. Zero bytes ever leave your device or reach remote servers.'
    },
    {
      icon: Zap,
      title: 'Instant Execution',
      desc: 'No uploading or downloading delays. WebAssembly and high-performance JavaScript deliver instant results without network lag.'
    },
    {
      icon: HeartHandshake,
      title: 'Completely Free Forever',
      desc: 'No credit card, no daily quotas, and no unwanted watermark stamps forced onto your exported documents.'
    },
    {
      icon: Lock,
      title: 'No Account or Signup',
      desc: 'Jump straight into your task without filling out registration forms, verifying emails, or dealing with newsletters.'
    },
    {
      icon: Smartphone,
      title: 'Works on Any Device',
      desc: 'Seamlessly works across Mac, Windows, Linux, iOS, and Android mobile browsers with touch-friendly responsive layouts.'
    },
    {
      icon: ShieldCheck,
      title: 'Enterprise Standards',
      desc: 'Outputs 100% compliant PDF 1.7 and 2.0 files that open perfectly in Adobe Acrobat, Apple Preview, and modern browser readers.'
    }
  ];

  return (
    <section className="py-14 sm:py-18 border-t border-[#E5E1F0] bg-[#F5F3FF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#69677D] mb-2">
            <span>Security &amp; Architecture</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#6756D9] font-semibold">Why PDFSolutions</span>
          </div>
          <h2 className="text-[24px] sm:text-[28px] font-semibold text-[#242239] tracking-tight">
            Designed for privacy, speed, and simplicity
          </h2>
          <p className="mt-2 text-sm text-[#69677D] font-normal leading-relaxed">
            Traditional PDF web tools make you upload sensitive files to remote servers. PDFSolutions executes entirely inside your browser sandbox.
          </p>
        </div>

        {/* Benefits Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {benefits.map((item, index) => {
            const Icon = item.icon;
            return (
              <div
                key={index}
                className="interactive-card group p-5 rounded-2xl bg-white border border-[#E5E1F0] hover:border-[#6756D9]/40"
              >
                <div className="w-9 h-9 rounded-xl bg-[#EAE5FF] border border-[#6756D9]/20 flex items-center justify-center mb-3.5 text-[#6756D9] transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-2">
                  <Icon className="w-4.5 h-4.5 text-[#6756D9]" strokeWidth={2} />
                </div>
                <h3 className="text-[15px] font-semibold text-[#242239] group-hover:text-[#6756D9] transition-colors duration-150">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-[13px] text-[#69677D] font-normal leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

