import React from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Download,
  RotateCcw,
  FileText,
  X,
  ShieldCheck,
} from 'lucide-react';
import { formatBytes } from '../../lib/formatUtils';

/**
 * Signature Lightweight Animated PDF Document Illustration
 * Inspired by PDFSolutions – Redesign.html:
 * - Deep navy (#101936) ink border & folded corner
 * - Off-white (#f6f7fb) & pure white (#ffffff) paper sheet
 * - Muted blue (#56608a / #dde1f0) document lines
 * - Restrained yellow (#ffd84d) highlight sweeping across the document
 */
export function PdfDocumentIllustration({
  size = 'md',
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const dims = {
    sm: 'w-11 h-14',
    md: 'w-14 h-[72px]',
    lg: 'w-16 h-20',
  }[size];

  return (
    <div
      aria-hidden="true"
      className={`relative ${dims} mx-auto flex items-center justify-center select-none animate-pdf-sheet-breath ${className}`}
    >
      {/* Subtle offset back-sheet in off-white / yellow tint */}
      <div className="absolute inset-0 rounded-[10px] bg-[#ffd84d]/45 border border-[#101936]/15 translate-x-1.5 translate-y-1.5 -rotate-3" />

      {/* Main PDF Sheet */}
      <div className="relative w-full h-full rounded-[10px] bg-white border-2 border-[#101936] shadow-[0_10px_24px_-10px_rgba(16,25,54,0.28)] overflow-hidden flex flex-col justify-between p-2.5">
        {/* Top-Right Page Fold Corner */}
        <svg
          viewBox="0 0 20 20"
          className="absolute top-0 right-0 w-4 h-4 text-[#101936] animate-pdf-corner-fold"
          fill="none"
        >
          <path d="M0 0L20 20H4C1.79086 20 0 18.2091 0 16V0Z" fill="#f6f7fb" />
          <path
            d="M0 0V15C0 17.7614 2.23858 20 5 20H20"
            stroke="#101936"
            strokeWidth="2"
          />
        </svg>

        {/* PDF Badge Header */}
        <div className="flex items-center">
          <span className="px-1.5 py-0.5 rounded-[4px] bg-[#101936] text-[#ffd84d] font-mono font-bold text-[7.5px] leading-none tracking-wider uppercase">
            PDF
          </span>
        </div>

        {/* Document Content Lines with Sweeping Yellow Highlight */}
        <div className="space-y-1.5 my-auto pr-1">
          <div className="h-[5px] w-3/5 rounded-full bg-[#101936]/85" />
          <div className="h-[4px] w-full rounded-full bg-[#dde1f0]" />
          <div className="relative h-[6px] w-11/12 rounded-[3px] bg-[#eef1f8] overflow-hidden">
            <div className="absolute inset-0 bg-[#ffd84d] rounded-[3px] animate-pdf-highlight-sweep" />
          </div>
          <div className="h-[4px] w-4/5 rounded-full bg-[#dde1f0]" />
        </div>

        {/* Subtle Bottom Progress Accent */}
        <div className="h-[3px] w-full rounded-full bg-[#eef1f8] overflow-hidden">
          <div className="h-full w-full bg-[#2f4bff] rounded-full animate-progress-indeterminate" />
        </div>
      </div>
    </div>
  );
}

/**
 * 1. Reusable Loading Spinner & Contextual Loader Component
 */
export interface LoadingSpinnerProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  label?: string;
  sublabel?: string;
  className?: string;
}

export const LoadingSpinner = React.memo(function LoadingSpinner({
  size = 'md',
  label,
  sublabel,
  className = '',
}: LoadingSpinnerProps) {
  // Compact inline spinner for buttons and badges
  if (size === 'xs' || size === 'sm') {
    const sizeDims =
      size === 'xs'
        ? 'w-3.5 h-3.5 border-[1.75px]'
        : 'w-4 h-4 border-2';

    return (
      <div
        role="status"
        aria-live="polite"
        className={`inline-flex items-center justify-center gap-2 ${className}`}
      >
        <div
          className={`${sizeDims} rounded-full border-[#dde1f0] border-t-[#2f4bff] animate-spin shrink-0`}
        />
        {label && (
          <span className="text-xs font-bold text-[#101936]">{label}</span>
        )}
      </div>
    );
  }

  // Medium / Large contextual document loader
  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex flex-col items-center justify-center text-center gap-2.5 ${className}`}
    >
      <PdfDocumentIllustration size={size === 'lg' ? 'lg' : 'md'} />
      {label && (
        <span className="font-display text-sm sm:text-base font-bold text-[#101936] tracking-[-0.015em] mt-1">
          {label}
        </span>
      )}
      {sublabel && (
        <span className="text-xs text-[#56608a] max-w-xs leading-relaxed">
          {sublabel}
        </span>
      )}
    </div>
  );
});

/**
 * 2. Reusable File Upload / File Reading Progress Component
 */
export interface FileUploadProgressProps {
  fileName: string;
  fileSize?: number;
  statusLabel?: string;
  progressPercent?: number | null; // 0-100 when measurable; omit for honest indeterminate progress
  onCancel?: () => void;
}

export const FileUploadProgress = React.memo(function FileUploadProgress({
  fileName,
  fileSize,
  statusLabel = 'Reading PDF...',
  progressPercent,
  onCancel,
}: FileUploadProgressProps) {
  const isDeterminate =
    typeof progressPercent === 'number' && !Number.isNaN(progressPercent);
  const clampedPercent = isDeterminate
    ? Math.min(100, Math.max(2, Math.round(progressPercent!)))
    : undefined;

  return (
    <div
      role="status"
      aria-live="polite"
      className="w-full max-w-lg mx-auto bg-white border border-[#dde1f0] rounded-[20px] p-5 sm:p-6 shadow-xs animate-scale-in"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#f6f7fb] border border-[#dde1f0] flex items-center justify-center text-[#101936] shrink-0">
            <FileText className="w-5 h-5" strokeWidth={1.9} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#101936] truncate">
              {fileName}
            </p>
            <div className="flex items-center gap-2 text-xs text-[#56608a] mt-0.5">
              {fileSize !== undefined && fileSize > 0 && (
                <>
                  <span className="font-mono tabular-nums">
                    {formatBytes(fileSize)}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="text-[#2f4bff] font-semibold truncate">
                {statusLabel}
              </span>
            </div>
          </div>
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-[#56608a] hover:text-[#d6336c] hover:bg-[#f6f7fb] transition-colors cursor-pointer"
            title="Cancel upload"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Reference .bar Progress Track */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-[11px] text-[#56608a] mb-1.5">
          <span>Preparing your document...</span>
          {isDeterminate && (
            <span className="font-mono font-bold text-[#101936] tabular-nums">
              {clampedPercent}%
            </span>
          )}
        </div>
        <div className="w-full h-2 bg-[#dde1f0] rounded-full overflow-hidden">
          {isDeterminate ? (
            <div
              className="relative h-full bg-[#ffd84d] rounded-full transition-all duration-200 ease-out overflow-hidden"
              style={{ width: `${clampedPercent}%` }}
            />
          ) : (
            <div className="h-full w-full bg-[#ffd84d] rounded-full animate-progress-indeterminate" />
          )}
        </div>
      </div>
    </div>
  );
});

/**
 * 3. Reusable PDF Processing Animation Component
 */
export interface PdfProcessingAnimationProps {
  statusMessage?: string;
  subMessage?: string;
  progressPercent?: number | null; // 0 to 100 when measurable
  currentStep?: string;
  onCancel?: () => void;
  compact?: boolean;
}

export const PdfProcessingAnimation = React.memo(function PdfProcessingAnimation({
  statusMessage = 'Processing your PDF...',
  subMessage = 'Running locally in your browser — your files never leave your device.',
  progressPercent,
  currentStep,
  onCancel,
  compact = false,
}: PdfProcessingAnimationProps) {
  const isDeterminate =
    typeof progressPercent === 'number' && !Number.isNaN(progressPercent);
  const clampedPercent = isDeterminate
    ? Math.min(100, Math.max(2, Math.round(progressPercent!)))
    : undefined;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`bg-white border border-[#dde1f0] rounded-[20px] ${
        compact ? 'p-5 sm:p-6' : 'p-6 sm:p-8'
      } text-center max-w-md mx-auto shadow-xs animate-scale-in`}
    >
      {/* Signature Animated PDF Document Illustration */}
      <PdfDocumentIllustration size="lg" className="mb-5" />

      {/* Contextual Operation Title */}
      <h3 className="font-display text-lg sm:text-xl font-bold text-[#101936] tracking-[-0.02em]">
        {statusMessage}
      </h3>

      {currentStep && (
        <p className="text-xs font-semibold text-[#2f4bff] mt-1 animate-fade-in">
          {currentStep}
        </p>
      )}

      <p className="text-xs sm:text-sm text-[#56608a] mt-1.5 max-w-xs mx-auto leading-relaxed">
        {subMessage}
      </p>

      {/* Honest Determinate or Indeterminate Progress Bar */}
      <div className="mt-5 max-w-xs mx-auto">
        <div className="flex items-center justify-between text-xs text-[#56608a] mb-1.5 font-medium">
          <span>
            {isDeterminate
              ? clampedPercent! >= 95
                ? 'Almost ready...'
                : 'Progress'
              : 'Working in browser'}
          </span>
          {isDeterminate && (
            <span className="font-mono tabular-nums text-[#101936] font-bold">
              {clampedPercent}%
            </span>
          )}
        </div>
        <div className="w-full bg-[#dde1f0] h-2 rounded-full overflow-hidden">
          {isDeterminate ? (
            <div
              className="bg-[#ffd84d] h-full rounded-full transition-all duration-200 ease-out"
              style={{ width: `${clampedPercent}%` }}
            />
          ) : (
            <div className="bg-[#ffd84d] h-full w-full rounded-full animate-progress-indeterminate" />
          )}
        </div>
      </div>

      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="mt-5 inline-flex items-center gap-1.5 text-xs text-[#56608a] hover:text-[#d6336c] transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span>Cancel operation</span>
        </button>
      )}
    </div>
  );
});

/**
 * 4. Reusable Skeleton Loader & PDF Page Skeleton Components
 */
export interface SkeletonLoaderProps {
  className?: string;
  lines?: number;
}

export const SkeletonLoader = React.memo(function SkeletonLoader({
  className = 'h-4 w-full',
  lines = 1,
}: SkeletonLoaderProps) {
  if (lines <= 1) {
    return (
      <div
        className={`rounded-lg animate-shimmer ${className}`}
        aria-hidden="true"
      />
    );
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
});

export interface PdfPageSkeletonProps {
  pageNumber?: number;
  size?: 'compact' | 'normal' | 'large';
  className?: string;
}

export const PdfPageSkeleton = React.memo(function PdfPageSkeleton({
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
      className={`flex flex-col items-center p-2 rounded-xl border border-[#dde1f0] bg-white select-none ${sizeClasses} ${className}`}
      aria-hidden="true"
    >
      <div className="relative w-full aspect-[1/1.33] rounded-lg border border-[#dde1f0] overflow-hidden animate-shimmer flex flex-col justify-between p-3">
        <div className="h-2 w-1/3 rounded bg-[#101936]/10" />
        <div className="space-y-1.5 my-auto">
          <div className="h-1.5 w-full rounded bg-[#101936]/10" />
          <div className="h-1.5 w-5/6 rounded bg-[#ffd84d]/50" />
          <div className="h-1.5 w-4/6 rounded bg-[#101936]/10" />
        </div>
        {pageNumber !== undefined && (
          <span className="text-[10px] font-mono text-[#56608a] self-center">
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
});

/**
 * 5. Reusable Success Animation Component
 */
export interface SuccessAnimationProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const SuccessAnimation = React.memo(function SuccessAnimation({
  size = 'md',
  className = '',
}: SuccessAnimationProps) {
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
      className={`relative ${boxDims} bg-[#ffd84d] border border-[#101936]/15 text-[#101936] flex items-center justify-center shadow-2xs animate-check-pop ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${boxDims} border-2 border-[#ffd84d] animate-success-ring`}
      />
      <CheckCircle2 className={iconDims} strokeWidth={2.2} />
    </div>
  );
});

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

export const ErrorStateAnimation = React.memo(function ErrorStateAnimation({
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
      className={`p-4 sm:p-5 rounded-[18px] bg-[#fff0f5] border border-[#d6336c]/30 text-[#101936] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 animate-scale-in ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-[#d6336c]/15 text-[#d6336c] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
          <AlertCircle className="w-5 h-5" strokeWidth={2} />
        </div>
        <div>
          <h4 className="text-xs sm:text-sm font-bold text-[#d6336c]">
            {title}
          </h4>
          <p className="text-xs sm:text-sm text-[#101936] font-medium mt-0.5 leading-relaxed">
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
              className="px-3.5 py-1.5 rounded-full bg-[#101936] hover:bg-[#2f4bff] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {retryLabel}
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="p-1.5 rounded-lg text-[#d6336c] hover:bg-[#d6336c]/10 transition-colors cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
});

/**
 * 7. Reusable Download-Ready State Component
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

export const DownloadReadyState = React.memo(function DownloadReadyState({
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
    <div className="bg-white border border-[#dde1f0] rounded-[20px] p-6 sm:p-8 text-center max-w-xl mx-auto shadow-xs animate-scale-in">
      <SuccessAnimation size="md" className="mx-auto mb-3.5" />

      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#eef1ff] border border-[#2f4bff]/20 text-[#2f4bff] text-[11px] font-bold mb-2">
        <ShieldCheck className="w-3.5 h-3.5" />
        <span>Ready in Browser</span>
      </div>

      <h3 className="font-display text-[22px] sm:text-[26px] font-bold text-[#101936] tracking-[-0.02em]">
        {title}
      </h3>
      <p className="text-sm text-[#56608a] mt-1.5 max-w-md mx-auto leading-relaxed">
        {successMessage}
      </p>

      {/* Reference .res Yellow Result Banner */}
      <div className="my-5 rounded-[14px] bg-[#ffd84d] text-[#101936] px-4.5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left font-bold">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#101936] text-[#ffd84d] flex items-center justify-center shrink-0 font-mono font-bold text-xs uppercase">
            {fileExtension}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#101936] truncate">
              {fileName}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#101936]/80">
              {fileSize !== undefined && (
                <span className="font-mono tabular-nums font-bold text-[#101936]">
                  Done:{' '}
                  {originalSize && originalSize > fileSize
                    ? `${formatBytes(originalSize)} → ${formatBytes(fileSize)}`
                    : formatBytes(fileSize)}
                </span>
              )}
              {percentageReduced > 0 && (
                <span className="font-mono text-[11px] font-bold bg-[#101936] text-[#ffd84d] px-2 py-0.5 rounded-full">
                  -{percentageReduced}% smaller
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onDownload}
          className="px-4 py-2 rounded-full bg-[#101936] hover:bg-[#2f4bff] text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all duration-200 cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" strokeWidth={2.2} />
          <span>Download</span>
        </button>
      </div>

      {/* Custom Details Grid */}
      {customDetails.length > 0 && (
        <div className="mb-5 p-3.5 rounded-xl bg-[#f6f7fb] border border-[#dde1f0] grid grid-cols-2 gap-2 text-xs text-left">
          {customDetails.map((detail, idx) => (
            <div key={idx} className="flex flex-col">
              <span className="text-[#56608a] text-[11px]">{detail.label}</span>
              <span className="font-bold text-[#101936] font-mono tabular-nums truncate">
                {detail.value}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Primary & Secondary Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <button
          type="button"
          onClick={onDownload}
          className="w-full sm:w-auto btn-pill"
        >
          <Download className="w-4 h-4" strokeWidth={2} />
          <span>{downloadLabel}</span>
        </button>

        <button
          type="button"
          onClick={onReset}
          className="w-full sm:w-auto h-11 px-5 bg-white hover:bg-[#f6f7fb] border border-[#dde1f0] hover:border-[#2f4bff] text-[#101936] font-bold text-sm rounded-full flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#56608a]" strokeWidth={2} />
          <span>{resetLabel}</span>
        </button>
      </div>
    </div>
  );
});
