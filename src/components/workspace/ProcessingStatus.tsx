import { Loader2, X } from 'lucide-react';

interface ProcessingStatusProps {
  statusMessage?: string;
  progressPercent?: number; // 0 to 100
  onCancel?: () => void;
  subMessage?: string;
}

export function ProcessingStatus({
  statusMessage = 'Processing document...',
  progressPercent,
  onCancel,
  subMessage = 'Running locally in your browser sandbox with zero network latency.'
}: ProcessingStatusProps) {
  return (
    <div className="bg-white border border-[#DFE2DF] rounded-xl p-6 sm:p-8 text-center max-w-md mx-auto shadow-sm">
      <div className="w-10 h-10 mx-auto mb-4 flex items-center justify-center text-[#3867C8]">
        <Loader2 className="w-6 h-6 animate-spin text-[#3867C8]" strokeWidth={2.2} />
      </div>

      <h3 className="text-base sm:text-lg font-semibold text-[#202938]">
        {statusMessage}
      </h3>
      <p className="text-xs text-[#667085] mt-1.5 max-w-xs mx-auto leading-relaxed">
        {subMessage}
      </p>

      {/* Progress Bar */}
      {progressPercent !== undefined && (
        <div className="mt-5 max-w-xs mx-auto">
          <div className="flex items-center justify-between text-xs text-[#667085] mb-1.5 font-medium">
            <span>Progress</span>
            <span className="font-mono tabular-nums text-[#3867C8] font-semibold">{Math.round(progressPercent)}%</span>
          </div>
          <div className="w-full bg-[#DFE2DF] h-2 rounded-full overflow-hidden">
            <div 
              className="bg-[#3867C8] h-full rounded-full transition-all duration-200 ease-out"
              style={{ width: `${Math.min(100, Math.max(5, progressPercent))}%` }}
            />
          </div>
        </div>
      )}

      {onCancel && (
        <button
          onClick={onCancel}
          className="mt-5 inline-flex items-center gap-1.5 text-xs text-[#667085] hover:text-[#D64545] transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span>Cancel operation</span>
        </button>
      )}
    </div>
  );
}
