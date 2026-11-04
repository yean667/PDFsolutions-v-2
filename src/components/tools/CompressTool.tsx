import { useState } from 'react';
import { 
  Minimize2, 
  Download, 
  CheckCircle, 
  RotateCcw, 
  ShieldCheck, 
  AlertCircle,
  Sliders,
  FileCheck,
  ChevronRight,
  Eye,
  Copy,
  Check
} from 'lucide-react';
import { compressPdfDocument, type CompressResult, formatBytes, triggerDownload, getPdfPageCount } from '../../lib/pdfUtils';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { PdfProcessingAnimation, ErrorStateAnimation } from '../ui/LoadingAnimations';

import { ToolSeoContent } from '../ToolSeoContent';
import { TOOLS } from '../../data/toolsData';

interface CompressToolProps {
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateTools: () => void;
  onSelectTool?: (slug: string) => void;
}

export function CompressTool({ onBack: _onBack, onNavigateHome, onNavigateTools, onSelectTool }: CompressToolProps) {
  const toolData = TOOLS.find((t) => t.slug === 'compress-pdf')!;
  const [file, setFile] = useState<File | null>(null);
  const [arrayBuffer, setArrayBuffer] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [level, setLevel] = useState<'recommended' | 'extreme' | 'less'>('recommended');
  const [isProcessing, setIsProcessing] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showPreview, setShowPreview] = useState(true);

  const [result, setResult] = useState<CompressResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFilesSelected = async (files: File[]) => {
    const selectedFile = files[0];
    if (!selectedFile) return;

    if (!selectedFile.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a valid PDF file (.pdf).');
      return;
    }

    setError(null);
    setResult(null);
    setFile(selectedFile);

    try {
      const buffer = await selectedFile.arrayBuffer();
      setArrayBuffer(buffer);
      const count = await getPdfPageCount(buffer);
      setPageCount(count);
    } catch (err: unknown) {
      console.error(err);
      setError('Error reading PDF document. Verify the file is not corrupted.');
    }
  };

  const handleCompress = async () => {
    if (!arrayBuffer) return;

    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const compressResult = await compressPdfDocument(arrayBuffer, level);
      setResult(compressResult);
    } catch (err: unknown) {
      console.error(err);
      setError('An error occurred during compression. Make sure the document is not password-protected.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!result || !file) return;
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    triggerDownload(result.outputBuffer, `${baseName}-compressed.pdf`);
  };

  const handleKeepOriginal = () => {
    if (!arrayBuffer || !file) return;
    triggerDownload(arrayBuffer, file.name);
  };

  const handleReset = () => {
    setFile(null);
    setArrayBuffer(null);
    setResult(null);
    setError(null);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-7 py-10 sm:py-12 animate-fade-in">
      {/* Reference .back link & Share bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <a
          href="/tools"
          onClick={(e) => { e.preventDefault(); onNavigateTools(); }}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#56608a] hover:text-[#101936] transition-colors cursor-pointer"
        >
          <span>← Back to all tools</span>
        </a>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyLink}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#dde1f0] text-xs font-semibold text-[#101936] hover:bg-[#ffd84d] hover:border-[#ffd84d] transition-colors cursor-pointer"
          >
            {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedUrl ? 'Link Copied' : 'Share Tool'}</span>
          </button>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#dde1f0] text-xs font-semibold text-[#101936]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#2f4bff]" strokeWidth={2.2} />
            <span>100% Client-Side</span>
          </div>
        </div>
      </div>

      {/* Reference .tp Header */}
      <div className="mb-7">
        <h1 className="font-['Bricolage_Grotesque'] text-[34px] sm:text-[46px] font-extrabold text-[#101936] tracking-[-0.025em] leading-[1.05]">
          {toolData.h1 || 'Compress PDF Online - Reduce PDF File Size'}
        </h1>
        <p className="mt-2.5 text-[16px] text-[#56608a] max-w-[58ch] font-normal leading-[1.55]">
          Reduce PDF file size without sacrificing legibility or document layout. 100% in-browser processing.
        </p>
      </div>

      {/* Error notification */}
      {error && (
        <div className="mb-6">
          <ErrorStateAnimation message={error} onDismiss={() => setError(null)} />
        </div>
      )}

      {/* Workspace States */}
      {!file ? (
        <FileDropzone
          onFilesSelected={handleFilesSelected}
          label="Choose PDF file"
          sublabel="or drag and drop your document here"
          helperText="Supported: .pdf · Up to 100MB"
        />
      ) : isProcessing ? (
        <PdfProcessingAnimation
          statusMessage="Compressing PDF..."
          subMessage="Optimizing embedded images and compressing PDF object streams locally in your browser."
        />
      ) : result ? (
        /* Completed Result Card */
        <div className="space-y-6">
          {!result.alreadyOptimized ? (
            /* Genuine Reduction Achieved */
            <div className="bg-white border border-[#dde1f0] rounded-xl p-6 sm:p-8 shadow-sm text-center">
              <div className="w-11 h-11 mx-auto rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#16845B] mb-3.5">
                <CheckCircle className="w-6 h-6" strokeWidth={2} />
              </div>
              <h2 className="text-[20px] font-semibold text-[#101936] tracking-tight">
                PDF Compressed Successfully
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#56608a] max-w-lg mx-auto">
                {result.message}
              </p>

              {/* Size Comparison Card */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto my-5 p-4 bg-[#f6f7fb] rounded-xl border border-[#dde1f0]">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#56608a] block mb-1">Original Size</span>
                  <span className="text-sm font-mono font-medium text-[#56608a] tabular-nums block">{formatBytes(result.originalSize)}</span>
                  <span className="text-[10px] font-mono text-[#56608a] tabular-nums">{result.originalSize.toLocaleString()} B</span>
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#56608a] block mb-1">Compressed Size</span>
                  <span className="text-sm font-mono font-semibold text-[#101936] tabular-nums block">{formatBytes(result.outputSize)}</span>
                  <span className="text-[10px] font-mono text-[#56608a] tabular-nums">{result.outputSize.toLocaleString()} B</span>
                </div>
                <div className="pt-2 sm:pt-0 border-t sm:border-t-0 border-[#dde1f0]">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#56608a] block mb-1">Space Saved</span>
                  <span className="text-sm font-mono font-semibold text-[#16845B] tabular-nums block">{formatBytes(result.bytesSaved)}</span>
                  <span className="text-[10px] font-mono text-[#16845B] tabular-nums">{result.bytesSaved.toLocaleString()} B</span>
                </div>
                <div className="pt-2 sm:pt-0 border-t sm:border-t-0 border-[#dde1f0]">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#56608a] block mb-1">Saved (%)</span>
                  <span className="text-sm font-mono font-semibold text-[#16845B] tabular-nums">-{result.percentageReduced}%</span>
                </div>
              </div>

              {result.diagnostics && (
                <div className="max-w-2xl mx-auto mb-5 p-3.5 bg-[#f6f7fb] border border-[#dde1f0] rounded-xl text-left text-xs text-[#56608a]">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-[#dde1f0]">
                    <span className="font-semibold text-[#101936]">Compression Engine Diagnostics</span>
                    <span className="font-mono text-[11px] text-[#56608a]">
                      Duration: {result.diagnostics.processingDurationMs} ms
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <span className="text-[#56608a] block">Method Used</span>
                      <span className="font-medium text-[#101936]">{result.diagnostics.compressionMethod}</span>
                    </div>
                    <div>
                      <span className="text-[#56608a] block">Embedded Images</span>
                      <span className="font-mono font-medium text-[#101936]">
                        {result.diagnostics.imagesRecompressed} / {result.diagnostics.imagesDetected} recompressed
                      </span>
                    </div>
                    <div>
                      <span className="text-[#56608a] block">Byte Delta</span>
                      <span className="font-mono font-medium text-[#16845B]">
                        -{result.bytesSaved.toLocaleString()} bytes
                      </span>
                    </div>
                  </div>
                  {result.diagnostics.imageDimensions.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-[#dde1f0] space-y-1 max-h-28 overflow-y-auto font-mono text-[10px]">
                      {result.diagnostics.imageDimensions.map((img, idx) => (
                        <div key={idx} className="flex items-center justify-between text-[#56608a]">
                          <span>
                            Image #{idx + 1} (Obj {img.objectRef}): {img.originalWidth}×{img.originalHeight} → {img.optimizedWidth}×{img.optimizedHeight} ({img.filterUsed})
                          </span>
                          <span className="text-[#16845B]">
                            {img.originalBytes.toLocaleString()} B → {img.optimizedBytes.toLocaleString()} B
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-6">
                <button
                  onClick={handleDownload}
                  className="w-full sm:w-auto h-10 px-5 bg-[#101936] hover:bg-[#2f4bff] text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
                >
                  <Download className="w-4 h-4" strokeWidth={1.75} />
                  <span>Download Compressed PDF</span>
                </button>
                <button
                  onClick={handleReset}
                  className="w-full sm:w-auto h-10 px-4 bg-white hover:bg-[#f6f7fb] text-[#101936] font-medium text-sm rounded-lg border border-[#dde1f0] flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#56608a]" strokeWidth={1.75} />
                  <span>Compress Another</span>
                </button>
              </div>
            </div>
          ) : (
            /* Honest Screen When PDF Is Already Optimized (Same or Larger Size) */
            <div className="bg-white border border-[#dde1f0] rounded-xl p-6 sm:p-8 shadow-sm text-center">
              <div className="w-11 h-11 mx-auto rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-[#D68A22] mb-3.5">
                <AlertCircle className="w-6 h-6" strokeWidth={2} />
              </div>
              <h2 className="text-[20px] font-semibold text-[#101936] tracking-tight">
                PDF Is Already Optimized
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-[#56608a] max-w-lg mx-auto">
                {result.outputSize > result.originalSize
                  ? `This PDF is already optimized. Re-encoding streams increased the file size by ${(result.outputSize - result.originalSize).toLocaleString()} bytes, so we recommend keeping your original file.`
                  : 'This PDF is already optimized. Further compression could not reduce its size.'}
              </p>

              {/* Size Comparison Card */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg mx-auto my-5 p-4 bg-[#f6f7fb] rounded-xl border border-[#dde1f0]">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#56608a] block mb-1">Original Size</span>
                  <span className="text-sm font-mono font-semibold text-[#101936] tabular-nums block">{formatBytes(result.originalSize)}</span>
                  <span className="text-[10px] font-mono text-[#56608a] tabular-nums">{result.originalSize.toLocaleString()} B</span>
                </div>
                <div className="pt-2 sm:pt-0 border-t sm:border-t-0 border-[#dde1f0]">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#56608a] block mb-1">Resulting Size</span>
                  <span className="text-sm font-mono font-medium text-[#56608a] tabular-nums block">{formatBytes(result.outputSize)}</span>
                  <span className="text-[10px] font-mono text-[#56608a] tabular-nums">{result.outputSize.toLocaleString()} B</span>
                </div>
                <div className="pt-2 sm:pt-0 border-t sm:border-t-0 border-[#dde1f0]">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#56608a] block mb-1">Savings</span>
                  <span className="text-sm font-mono font-medium text-[#56608a] tabular-nums block">0% (0 B)</span>
                  <span className="text-[10px] font-mono text-[#56608a] tabular-nums">
                    {result.outputSize > result.originalSize
                      ? `+${(result.outputSize - result.originalSize).toLocaleString()} B larger`
                      : '0 B difference'}
                  </span>
                </div>
              </div>

              {result.diagnostics && (
                <div className="max-w-lg mx-auto mb-5 p-3 bg-[#f6f7fb] border border-[#dde1f0] rounded-xl text-left text-[11px] text-[#56608a]">
                  <div className="flex items-center justify-between">
                    <span>Images Detected: <strong>{result.diagnostics.imagesDetected}</strong> (Recompressed: <strong>{result.diagnostics.imagesRecompressed}</strong>)</span>
                    <span className="font-mono">{result.diagnostics.processingDurationMs} ms</span>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-6">
                <button
                  onClick={handleKeepOriginal}
                  className="w-full sm:w-auto h-10 px-5 bg-[#101936] hover:bg-[#2f4bff] text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
                >
                  <Download className="w-4 h-4" strokeWidth={1.75} />
                  <span>Keep Original ({formatBytes(result.originalSize)})</span>
                </button>
                <button
                  onClick={handleDownload}
                  className="w-full sm:w-auto h-10 px-4 bg-white hover:bg-[#f6f7fb] text-[#101936] font-medium text-sm rounded-lg border border-[#dde1f0] flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-2xs"
                >
                  <Download className="w-4 h-4 text-[#56608a]" strokeWidth={1.75} />
                  <span>Download Optimized Result ({formatBytes(result.outputSize)})</span>
                </button>
                <button
                  onClick={handleReset}
                  className="w-full sm:w-auto h-10 px-4 bg-white hover:bg-[#f6f7fb] text-[#101936] font-medium text-sm rounded-lg border border-[#dde1f0] flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#56608a]" strokeWidth={1.75} />
                  <span>Compress Another</span>
                </button>
              </div>
            </div>
          )}

          {/* Document Live Preview */}
          <div className="mt-6">
            <h3 className="text-sm font-semibold text-[#101936] mb-2.5 flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#2f4bff]" strokeWidth={2} />
              <span>Preview Resulting Document</span>
            </h3>
            <PdfViewer data={result.outputBuffer} title={`${file.name} (Processed)`} />
          </div>
        </div>
      ) : (
        /* Compression Settings & Live Preview */
        <div className="space-y-5">
          {/* Active File Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-[#dde1f0] shadow-2xs">
            <div className="flex items-center gap-3 min-w-0 pr-2">
              <div className="w-9 h-9 rounded-lg bg-[#f6f7fb] border border-[#2f4bff]/15 flex items-center justify-center text-[#2f4bff] shrink-0">
                <FileCheck className="w-5 h-5 text-[#2f4bff]" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#101936] truncate">
                  {file.name}
                </h3>
                <p className="text-xs text-[#56608a] flex items-center gap-2 mt-0.5">
                  <span className="tabular-nums font-medium">{formatBytes(file.size)}</span>
                  <span>·</span>
                  <span>{pageCount} {pageCount === 1 ? 'Page' : 'Pages'}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowPreview(!showPreview)}
                className="px-3 py-1.5 text-xs font-medium bg-[#f6f7fb] hover:bg-[#f6f7fb] border border-[#dde1f0] hover:border-[#2f4bff]/30 text-[#101936] rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#2f4bff]" strokeWidth={1.75} />
                <span>{showPreview ? 'Hide Preview' : 'Show Preview'}</span>
              </button>
              <button
                onClick={handleReset}
                className="px-2.5 py-1.5 text-xs font-medium text-[#56608a] hover:text-[#D64545] rounded-lg transition-colors cursor-pointer"
              >
                Change File
              </button>
            </div>
          </div>

          {/* Optional Document Preview */}
          {showPreview && arrayBuffer && (
            <div className="animate-in fade-in duration-150">
              <PdfViewer data={arrayBuffer} title={file.name} />
            </div>
          )}

          {/* Compression Level Selector */}
          <div className="bg-white border border-[#dde1f0] rounded-xl p-5 shadow-2xs">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#101936] mb-3.5">
              <Sliders className="w-4 h-4 text-[#2f4bff]" strokeWidth={2} />
              <span>Select Compression Strength</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Preset 1: Low Compression / High Quality */}
              <div
                onClick={() => setLevel('less')}
                className={`p-4 rounded-xl border cursor-pointer transition-all duration-150 ${
                  level === 'less'
                    ? 'border-[#2f4bff] bg-[#f6f7fb] shadow-xs'
                    : 'border-[#dde1f0] bg-white hover:border-[#2f4bff]/40 hover:bg-[#f6f7fb]'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-semibold text-xs sm:text-sm text-[#101936]">Low Compression</span>
                  <span className="text-[10px] font-mono uppercase text-[#56608a]">
                    High Quality
                  </span>
                </div>
                <p className="text-xs text-[#56608a] font-normal leading-relaxed">
                  Prioritizes visual fidelity with gentle image optimization and stream cleanup.
                </p>
              </div>

              {/* Preset 2: Recommended */}
              <div
                onClick={() => setLevel('recommended')}
                className={`p-4 rounded-xl border cursor-pointer transition-all duration-150 ${
                  level === 'recommended'
                    ? 'border-[#2f4bff] bg-[#f6f7fb] shadow-xs'
                    : 'border-[#dde1f0] bg-white hover:border-[#2f4bff]/40 hover:bg-[#f6f7fb]'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-semibold text-xs sm:text-sm text-[#101936]">Recommended</span>
                  <span className="text-[10px] font-mono uppercase text-[#16845B] font-semibold bg-emerald-50 px-1.5 py-0.2 rounded">
                    Balanced
                  </span>
                </div>
                <p className="text-xs text-[#56608a] font-normal leading-relaxed">
                  Balanced compression and visual quality. Recompresses images, streams, and unused objects.
                </p>
              </div>

              {/* Preset 3: High Compression (Extreme) */}
              <div
                onClick={() => setLevel('extreme')}
                className={`p-4 rounded-xl border cursor-pointer transition-all duration-150 ${
                  level === 'extreme'
                    ? 'border-[#2f4bff] bg-[#f6f7fb] shadow-xs'
                    : 'border-[#dde1f0] bg-white hover:border-[#2f4bff]/40 hover:bg-[#f6f7fb]'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-semibold text-xs sm:text-sm text-[#101936]">High Compression</span>
                  <span className="text-[10px] font-mono uppercase text-[#D68A22] font-semibold bg-amber-50 px-1.5 py-0.2 rounded">
                    Max Reduction
                  </span>
                </div>
                <p className="text-xs text-[#56608a] font-normal leading-relaxed">
                  Stronger image downsampling and recompression for maximum file size reduction.
                </p>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[#dde1f0] flex items-center justify-between">
              <span className="text-xs text-[#56608a]">
                Ready to optimize document
              </span>
              <button
                onClick={handleCompress}
                disabled={isProcessing}
                className="h-10 px-6 bg-[#101936] hover:bg-[#2f4bff] disabled:opacity-50 text-white font-medium text-sm rounded-lg flex items-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                {isProcessing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Compressing...</span>
                  </>
                ) : (
                  <>
                    <Minimize2 className="w-4 h-4" strokeWidth={2} />
                    <span>Compress PDF</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Phase 3 SEO Content & Phase 4 Internal Linking */}
      <ToolSeoContent tool={toolData} onSelectTool={onSelectTool || (() => {})} />
    </div>
  );
}
