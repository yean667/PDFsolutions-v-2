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
    <section className="py-14 sm:py-18 border-t border-[#dde1f0] bg-[#f6f7fb]">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-7">
        
        {/* Section Heading */}
        <div data-reveal className="max-w-2xl mb-9">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#101936] bg-[#ffd84d] px-3 py-1 rounded-full mb-3">
            <span>Why PDFSolutions</span>
          </div>
          <h2 className="font-['Bricolage_Grotesque'] text-[28px] sm:text-[36px] font-bold text-[#101936] tracking-[-0.025em] leading-[1.1]">
            Designed for privacy, speed, and simplicity.
          </h2>
          <p className="mt-2.5 text-[15px] text-[#56608a] font-normal leading-relaxed">
            Traditional PDF web tools make you upload sensitive files to remote servers. PDFSolutions executes entirely inside your browser sandbox.
          </p>
        </div>

        {/* Benefits Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[14px]">
          {benefits.map((item, index) => {
            const Icon = item.icon;
            return (
              <div
                key={index}
                data-reveal
                className="group p-6 rounded-[18px] bg-white border border-[#dde1f0] hover:border-[#2f4bff] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:shadow-[0_18px_36px_-18px_rgba(16,25,54,0.22)]"
              >
                <div className="w-[38px] h-[38px] rounded-[10px] bg-[#f6f7fb] group-hover:bg-[#ffd84d] flex items-center justify-center mb-4 text-[#101936] transition-colors duration-200">
                  <Icon className="w-4.5 h-4.5 text-[#101936]" strokeWidth={2} />
                </div>
                <h3 className="font-['Bricolage_Grotesque'] text-[18px] font-bold text-[#101936] tracking-[-0.015em]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-[13.5px] text-[#56608a] font-normal leading-[1.45]">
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
