import { CheckCircle2, Download, RotateCcw } from 'lucide-react';
import { formatBytes } from '../../lib/pdfUtils';

interface DownloadCardProps {
  fileName: string;
  fileSize?: number;
  originalSize?: number;
  onDownload: () => void;
  onReset: () => void;
  successMessage?: string;
  downloadLabel?: string;
  fileExtension?: string;
  customDetails?: { label: string; value: string | number }[];
}

export function DownloadCard({
  fileName,
  fileSize,
  originalSize,
  onDownload,
  onReset,
  successMessage = 'Your document has been processed successfully.',
  downloadLabel = 'Download PDF',
  fileExtension = 'PDF',
  customDetails = []
}: DownloadCardProps) {
  const bytesSaved = originalSize && fileSize ? originalSize - fileSize : 0;
  const percentageReduced = originalSize && originalSize > 0 && bytesSaved > 0 
    ? Math.round((bytesSaved / originalSize) * 100) 
    : 0;

  return (
    <div className="bg-white border border-[#DFE2DF] rounded-xl p-6 sm:p-8 text-center max-w-lg mx-auto shadow-sm">
      {/* Calm Success Icon */}
      <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-[#16845B] flex items-center justify-center mx-auto mb-3.5">
        <CheckCircle2 className="w-6 h-6" strokeWidth={2} />
      </div>

      <h3 className="text-[20px] font-semibold text-[#202938] tracking-tight">
        Document Ready
      </h3>
      <p className="text-xs sm:text-sm text-[#667085] mt-1 max-w-sm mx-auto leading-relaxed">
        {successMessage}
      </p>

      {/* Output Document Metadata Box */}
      <div className="my-5 p-4 rounded-xl bg-[#F0F1ED] border border-[#DFE2DF] text-left">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-white border border-[#DFE2DF] flex items-center justify-center text-[#3867C8] shrink-0 font-mono font-bold text-xs uppercase shadow-2xs">
            {fileExtension}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-[#202938] truncate">
              {fileName}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#667085] mt-0.5">
              {fileSize !== undefined && (
                <span className="font-mono tabular-nums">
                  {formatBytes(fileSize)}
                </span>
              )}
              {percentageReduced > 0 && (
                <span className="font-mono text-[#16845B] font-medium bg-emerald-50 px-1.5 py-0.5 rounded">
                  -{percentageReduced}% reduction
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Custom details */}
        {customDetails.length > 0 && (
          <div className="mt-3 pt-3 border-t border-[#DFE2DF] grid grid-cols-2 gap-2 text-xs">
            {customDetails.map((detail, idx) => (
              <div key={idx} className="flex flex-col">
                <span className="text-[#667085]">{detail.label}</span>
                <span className="font-medium text-[#202938] font-mono tabular-nums">{detail.value}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* CTA Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <button
          onClick={onDownload}
          className="w-full sm:w-auto h-10 px-5 bg-[#3867C8] hover:bg-[#2E57AD] text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 transition-colors duration-150 shadow-xs cursor-pointer"
        >
          <Download className="w-4 h-4" strokeWidth={1.75} />
          <span>{downloadLabel}</span>
        </button>

        <button
          onClick={onReset}
          className="w-full sm:w-auto h-10 px-4 bg-white hover:bg-[#E8EDF5] border border-[#DFE2DF] text-[#202938] font-medium text-sm rounded-lg flex items-center justify-center gap-1.5 transition-colors duration-150 shadow-2xs cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#667085]" strokeWidth={1.75} />
          <span>Process Another</span>
        </button>
      </div>
    </div>
  );
}
