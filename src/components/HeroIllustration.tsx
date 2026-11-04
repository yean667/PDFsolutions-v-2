interface HeroIllustrationProps {
  onSelectTool?: (slug: string) => void;
}

export function HeroIllustration({ onSelectTool }: HeroIllustrationProps) {
  return (
    <div className="w-full flex flex-col items-center justify-center select-none">
      {/* Reference Stage: Three files fold into one with yellow highlighter sweep and blue badge */}
      <div
        className="hero-stage w-full max-w-[420px] mx-auto cursor-pointer group"
        onClick={() => onSelectTool?.('merge-pdf')}
        role="button"
        tabIndex={0}
        aria-label="Open Merge PDF tool"
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectTool?.('merge-pdf');
          }
        }}
      >
        <div className="hero-pg hero-pg-a transition-transform duration-300 group-hover:-translate-x-2 group-hover:-rotate-6">
          <b />
          <b />
          <b />
          <b />
          <b />
        </div>
        <div className="hero-pg hero-pg-b transition-transform duration-300 group-hover:translate-x-2 group-hover:rotate-4">
          <b />
          <b />
          <b />
          <b />
          <b />
        </div>
        <div className="hero-pg hero-pg-c transition-transform duration-300 group-hover:-translate-y-4">
          <b />
          <b />
          <b />
          <b />
          <b />
        </div>
        <div className="hero-tag">
          3 files, 1 PDF
          <span>Merged in 0.4 s</span>
        </div>
      </div>
    </div>
  );
}
