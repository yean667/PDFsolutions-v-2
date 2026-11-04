import React from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Download,
  RotateCcw,
  FileText,
  X,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { formatBytes } from '../../lib/formatUtils';

/**
 * 1. Reusable Loading Spinner Component
 */
export interface LoadingSpinnerProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  label?: string;
  sublabel?: string;
  className?: string;
}

export function LoadingSpinner({
  size = 'md',
  label,
  sublabel,
  className = '',
}: LoadingSpinnerProps) {
  const sizeDims = {
    xs: 'w-3.5 h-3.5 border-[1.75px]',
    sm: 'w-4 h-4 border-2',
    md: 'w-6 h-6 border-2',
    lg: 'w-8 h-8 border-[2.5px]',
  }[size];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex flex-col items-center justify-center gap-2 ${className}`}
    >
      <div
        className={`${sizeDims} rounded-full border-[#6756D9]/25 border-t-[#6756D9] animate-spin`}
      />
      {label && (
        <span className="text-xs sm:text-sm font-medium text-[#242239]">{label}</span>
      )}
      {sublabel && (
        <span className="text-[11px] text-[#69677D]">{sublabel}</span>
      )}
    </div>
  );
}

/**
 * 2. Reusable File Upload Progress Component
 */
export interface FileUploadProgressProps {
  fileName: string;
  fileSize?: number;
  statusLabel?: string;
  progressPercent?: number | null; // 0-100 when measurable; omit for smooth indeterminate progress
  onCancel?: () => void;
}

export function FileUploadProgress({
  fileName,
  fileSize,
  statusLabel = 'Reading file into browser sandbox...',
  progressPercent,
  onCancel,
}: FileUploadProgressProps) {
  const isDeterminate =
    typeof progressPercent === 'number' && !Number.isNaN(progressPercent);
  const clampedPercent = isDeterminate
    ? Math.min(100, Math.max(4, Math.round(progressPercent!)))
    : undefined;

  return (
    <div
      role="status"
      aria-live="polite"
      className="w-full max-w-lg mx-auto bg-white border border-[#E5E1F0] rounded-2xl p-5 sm:p-6 shadow-xs animate-scale-in"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#EAE5FF] border border-[#6756D9]/20 flex items-center justify-center text-[#6756D9] shrink-0">
            <FileText className="w-5 h-5" strokeWidth={1.9} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#242239] truncate">
              {fileName}
            </p>
            <div className="flex items-center gap-2 text-xs text-[#69677D] mt-0.5">
              {fileSize !== undefined && fileSize > 0 && (
                <>
                  <span className="font-mono tabular-nums">
                    {formatBytes(fileSize)}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="text-[#6756D9] font-medium truncate">
                {statusLabel}
              </span>
            </div>
          </div>
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-[#89869C] hover:text-[#D64545] hover:bg-[#F5F3FF] transition-colors cursor-pointer"
            title="Cancel upload"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Progress Track */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-[11px] text-[#69677D] mb-1.5">
          <span>Preparing local document buffer</span>
          {isDeterminate && (
            <span className="font-mono font-semibold text-[#6756D9] tabular-nums">
              {clampedPercent}%
            </span>
          )}
        </div>
        <div className="w-full h-2 bg-[#EFEDFA] rounded-full overflow-hidden">
          {isDeterminate ? (
            <div
              className="relative h-full bg-[#6756D9] rounded-full transition-all duration-200 ease-out overflow-hidden"
              style={{ width: `${clampedPercent}%` }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-progress-shine" />
            </div>
          ) : (
            <div className="h-full w-full bg-[#6756D9] rounded-full animate-progress-indeterminate" />
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * 3. Reusable PDF Processing Animation Component
 * Displays an animated PDF document illustration with a subtle scanning line & moving document lines,
 * current operation title, sub-message, and real measurable progress (or honest indeterminate bar).
 */
export interface PdfProcessingAnimationProps {
  statusMessage?: string;
  subMessage?: string;
  progressPercent?: number | null; // 0 to 100 when measurable
  currentStep?: string;
  onCancel?: () => void;
  compact?: boolean;
}

export function PdfProcessingAnimation({
  statusMessage = 'Processing your PDF...',
  subMessage = 'Running locally in your browser sandbox — your files never leave your device.',
  progressPercent,
  currentStep,
  onCancel,
  compact = false,
}: PdfProcessingAnimationProps) {
  const isDeterminate =
    typeof progressPercent === 'number' && !Number.isNaN(progressPercent);
  const clampedPercent = isDeterminate
    ? Math.min(100, Math.max(4, Math.round(progressPercent!)))
    : undefined;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`bg-white border border-[#E5E1F0] rounded-2xl ${
        compact ? 'p-5 sm:p-6' : 'p-6 sm:p-8'
      } text-center max-w-md mx-auto shadow-xs animate-scale-in`}
    >
      {/* Animated PDF Document Illustration */}
      <div className="relative w-16 h-20 mx-auto mb-5 flex items-center justify-center select-none">
        {/* Soft ambient card shadow */}
        <div className="absolute inset-0 rounded-2xl bg-[#EAE5FF]/70 rotate-3 scale-95 transition-transform" />

        {/* Main Document Sheet */}
        <div className="relative w-14 h-18 rounded-xl bg-white border-2 border-[#6756D9]/35 shadow-xs overflow-hidden flex flex-col justify-between p-2.5">
          {/* Top PDF Header Pill */}
          <div className="flex items-center justify-between">
            <span className="px-1.5 py-0.2 rounded bg-[#EAE5FF] text-[#6756D9] font-mono font-bold text-[8px] tracking-wider uppercase">
              PDF
            </span>
            <Sparkles className="w-2.5 h-2.5 text-[#6756D9]" />
          </div>

          {/* Animated Document Content Lines */}
          <div className="space-y-1.5 my-auto">
            <div className="h-1.5 w-full rounded-full bg-[#6756D9]/30 animate-pdf-line-1" />
            <div className="h-1.5 w-4/5 rounded-full bg-[#6756D9]/25 animate-pdf-line-2" />
            <div className="h-1.5 w-11/12 rounded-full bg-[#6756D9]/20 animate-pdf-line-3" />
            <div className="h-1.5 w-3/5 rounded-full bg-[#6756D9]/25 animate-pdf-line-1" />
          </div>

          {/* Subtle Vertical Scanning Beam */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-[#6756D9]/0 via-[#6756D9]/20 to-[#6756D9]/0 border-b border-[#6756D9]/45 animate-pdf-scan"
          />
        </div>
      </div>

      {/* Operation Title */}
      <h3 className="text-base sm:text-lg font-semibold text-[#242239] tracking-tight">
        {statusMessage}
      </h3>

      {currentStep && (
        <p className="text-xs font-medium text-[#6756D9] mt-1 animate-fade-in">{currentStep}</p>
      )}

      <p className="text-xs text-[#69677D] mt-1.5 max-w-xs mx-auto leading-relaxed">
        {subMessage}
      </p>

      {/* Progress Bar (Determinate when measurable, Honest Indeterminate otherwise) */}
      <div className="mt-5 max-w-xs mx-auto">
        <div className="flex items-center justify-between text-xs text-[#69677D] mb-1.5 font-medium">
          <span>{isDeterminate ? 'Progress' : 'Processing in browser'}</span>
          {isDeterminate && (
            <span className="font-mono tabular-nums text-[#6756D9] font-semibold">
              {clampedPercent}%
            </span>
          )}
        </div>
        <div className="w-full bg-[#EFEDFA] h-2 rounded-full overflow-hidden">
          {isDeterminate ? (
            <div
              className="relative bg-[#6756D9] h-full rounded-full transition-all duration-200 ease-out overflow-hidden"
              style={{ width: `${clampedPercent}%` }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-progress-shine" />
            </div>
          ) : (
            <div className="bg-[#6756D9] h-full w-full rounded-full animate-progress-indeterminate" />
          )}
        </div>
      </div>

      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="mt-5 inline-flex items-center gap-1.5 text-xs text-[#69677D] hover:text-[#D64545] transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span>Cancel operation</span>
        </button>
      )}
    </div>
  );
}

/**
 * 4. Reusable Skeleton Loader & PDF Page Skeleton Components
 */
export interface SkeletonLoaderProps {
  className?: string;
  lines?: number;
}

export function SkeletonLoader({ className = 'h-4 w-full', lines = 1 }: SkeletonLoaderProps) {
  if (lines <= 1) {
    return <div className={`rounded-lg animate-shimmer ${className}`} aria-hidden="true" />;
  }
  return (
    <div className="space-y-2" aria-hidden="true">
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className={`rounded-lg animate-shimmer ${className} ${
            idx === lines - 1 ? 'w-3/4' : 'w-full'
          }`}
        />
      ))}
    </div>
  );
}

export interface PdfPageSkeletonProps {
  pageNumber?: number;
  size?: 'compact' | 'normal' | 'large';
  className?: string;
}

export function PdfPageSkeleton({
  pageNumber,
  size = 'normal',
  className = '',
}: PdfPageSkeletonProps) {
  const sizeClasses = {
    compact: 'w-24 sm:w-28',
    normal: 'w-36 sm:w-40',
    large: 'w-48 sm:w-56',
  }[size];

  return (
    <div
      className={`flex flex-col items-center p-2 rounded-xl border border-[#E5E1F0] bg-white select-none ${sizeClasses} ${className}`}
      aria-hidden="true"
    >
      <div className="relative w-full aspect-[1/1.33] rounded-lg border border-[#E5E1F0] overflow-hidden animate-shimmer flex flex-col justify-between p-3">
        <div className="h-2 w-1/3 rounded bg-[#6756D9]/10" />
        <div className="space-y-1.5 my-auto">
          <div className="h-1.5 w-full rounded bg-[#6756D9]/10" />
          <div className="h-1.5 w-5/6 rounded bg-[#6756D9]/10" />
          <div className="h-1.5 w-4/6 rounded bg-[#6756D9]/10" />
        </div>
        {pageNumber !== undefined && (
          <span className="text-[10px] font-mono text-[#89869C] self-center">
            p. {pageNumber}
          </span>
        )}
      </div>
      <div className="mt-2 w-full flex items-center justify-between px-0.5">
        <div className="h-3 w-12 rounded animate-shimmer" />
        <div className="h-2.5 w-10 rounded animate-shimmer" />
      </div>
    </div>
  );
}

/**
 * 5. Reusable Success Animation Component
 */
export interface SuccessAnimationProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function SuccessAnimation({ size = 'md', className = '' }: SuccessAnimationProps) {
  const boxDims = {
    sm: 'w-9 h-9 rounded-xl',
    md: 'w-12 h-12 rounded-2xl',
    lg: 'w-14 h-14 rounded-2xl',
  }[size];

  const iconDims = {
    sm: 'w-5 h-5',
    md: 'w-6 h-6',
    lg: 'w-7 h-7',
  }[size];

  return (
    <div
      className={`relative ${boxDims} bg-emerald-50 border border-emerald-200/90 text-[#16845B] flex items-center justify-center shadow-2xs animate-check-pop ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${boxDims} border-2 border-emerald-400/50 animate-success-ring`}
      />
      <CheckCircle2 className={iconDims} strokeWidth={2.1} />
    </div>
  );
}

/**
 * 6. Reusable Error State Component
 */
export interface ErrorStateAnimationProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorStateAnimation({
  title = 'Unable to Process File',
  message,
  onRetry,
  onDismiss,
  retryLabel = 'Try Another File',
  className = '',
}: ErrorStateAnimationProps) {
  return (
    <div
      role="alert"
      className={`p-4 sm:p-5 rounded-2xl bg-red-50/90 border border-red-200/90 text-[#242239] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 animate-scale-in ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-red-100 border border-red-200 text-[#D64545] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
          <AlertCircle className="w-5 h-5" strokeWidth={2} />
        </div>
        <div>
          <h4 className="text-xs sm:text-sm font-semibold text-[#991B1B]">
            {title}
          </h4>
          <p className="text-xs text-[#B91C1C] mt-0.5 leading-relaxed">
            {message}
          </p>
        </div>
      </div>

      {(onRetry || onDismiss) && (
        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-red-50 text-[#991B1B] border border-red-200 text-xs font-medium transition-colors cursor-pointer shadow-2xs"
            >
              {retryLabel}
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="p-1.5 rounded-lg text-[#991B1B]/70 hover:text-[#991B1B] hover:bg-red-100/60 transition-colors cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * 7. Reusable Download-Ready State Component
 * Shown strictly after the output file is generated and verified.
 */
export interface DownloadReadyStateProps {
  fileName: string;
  fileSize?: number;
  originalSize?: number;
  onDownload: () => void;
  onReset: () => void;
  title?: string;
  successMessage?: string;
  downloadLabel?: string;
  resetLabel?: string;
  fileExtension?: string;
  customDetails?: { label: string; value: string | number }[];
}

export function DownloadReadyState({
  fileName,
  fileSize,
  originalSize,
  onDownload,
  onReset,
  title = 'Document Ready for Download',
  successMessage = 'Your file has been processed locally and is ready to save.',
  downloadLabel = 'Download PDF',
  resetLabel = 'Process Another File',
  fileExtension = 'PDF',
  customDetails = [],
}: DownloadReadyStateProps) {
  const bytesSaved =
    originalSize && fileSize && originalSize > fileSize
      ? originalSize - fileSize
      : 0;
  const percentageReduced =
    originalSize && originalSize > 0 && bytesSaved > 0
      ? Math.round((bytesSaved / originalSize) * 100)
      : 0;

  return (
    <div className="bg-white border border-[#E5E1F0] rounded-2xl p-6 sm:p-8 text-center max-w-lg mx-auto shadow-xs animate-scale-in">
      {/* Animated Checkmark Badge */}
      <SuccessAnimation size="md" className="mx-auto mb-3.5" />

      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[#16845B] text-[11px] font-semibold mb-2">
        <ShieldCheck className="w-3.5 h-3.5" />
        <span>Ready to Download</span>
      </div>

      <h3 className="text-[20px] font-semibold text-[#242239] tracking-tight">
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-[#69677D] mt-1 max-w-sm mx-auto leading-relaxed">
        {successMessage}
      </p>

      {/* Output Document Metadata Card */}
      <div className="my-5 p-4 rounded-xl bg-[#F5F3FF] border border-[#E5E1F0] text-left">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white border border-[#E5E1F0] flex items-center justify-center text-[#6756D9] shrink-0 font-mono font-bold text-xs uppercase shadow-2xs">
            {fileExtension}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-[#242239] truncate">
              {fileName}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#69677D] mt-0.5">
              {fileSize !== undefined && (
                <span className="font-mono tabular-nums font-medium text-[#242239]">
                  {formatBytes(fileSize)}
                </span>
              )}
              {percentageReduced > 0 && (
                <span className="font-mono text-[#16845B] font-semibold bg-emerald-50 border border-emerald-200/70 px-1.5 py-0.5 rounded animate-check-pop">
                  -{percentageReduced}% smaller
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Custom Details Grid */}
        {customDetails.length > 0 && (
          <div className="mt-3 pt-3 border-t border-[#E5E1F0] grid grid-cols-2 gap-2 text-xs">
            {customDetails.map((detail, idx) => (
              <div key={idx} className="flex flex-col">
                <span className="text-[#89869C] text-[11px]">{detail.label}</span>
                <span className="font-medium text-[#242239] font-mono tabular-nums truncate">
                  {detail.value}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Primary & Secondary Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <button
          type="button"
          onClick={onDownload}
          className="w-full sm:w-auto h-10 px-5 bg-[#6756D9] hover:bg-[#5544C5] text-white font-medium text-sm rounded-xl flex items-center justify-center gap-2 btn-primary-lift shadow-xs cursor-pointer"
        >
          <Download className="w-4 h-4" strokeWidth={1.9} />
          <span>{downloadLabel}</span>
        </button>

        <button
          type="button"
          onClick={onReset}
          className="w-full sm:w-auto h-10 px-4 bg-white hover:bg-[#EFEDFA] border border-[#E5E1F0] text-[#242239] font-medium text-sm rounded-xl flex items-center justify-center gap-1.5 transition-all duration-150 shadow-2xs cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#69677D]" strokeWidth={1.9} />
          <span>{resetLabel}</span>
        </button>
      </div>
    </div>
  );
}
