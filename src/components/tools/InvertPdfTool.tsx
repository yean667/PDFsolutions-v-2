import React, { useState, useEffect, useRef } from 'react';
import {
  Contrast,
  Download,
  RotateCcw,
  ShieldCheck,
  FileCheck,
  Undo2,
  Eye,
  Copy,
  Check,
  CheckSquare,
  Square,
  Info,
  X,
  ZoomIn,
  Layers,
  SlidersHorizontal
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import {
  formatBytes,
  triggerDownload,
  parsePageRangeString
} from '../../lib/pdfUtils';
import {
  getSafePdfBytes,
  createPdfLoadingTask,
  cleanupPdfDocument,
  safeCloneArrayBuffer
} from '../../lib/pdfjsConfig';
import { FileDropzone } from '../FileDropzone';
import {
  PdfProcessingAnimation,
  DownloadReadyState,
  ErrorStateAnimation
} from '../ui/LoadingAnimations';
import { ToolSeoContent } from '../ToolSeoContent';
import { TOOLS } from '../../data/toolsData';

const PdfViewer = React.lazy(() =>
  import('../PdfViewer').then((m) => ({ default: m.PdfViewer }))
);

interface PageThumbnail {
  pageNum: number;
  originalUrl: string | null;
  invertedUrl: string | null;
  width: number;
  height: number;
  loading?: boolean;
}

interface InvertToolProps {
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateTools: () => void;
  onSelectTool?: (slug: string) => void;
}

/**
 * Performs true pixel-level complementary color inversion on a 2D canvas context:
 * R' = 255 - R, G' = 255 - G, B' = 255 - B (Alpha preserved at 255)
 */
function invertCanvasPixels(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 255 - data[i];
    data[i + 1] = 255 - data[i + 1];
    data[i + 2] = 255 - data[i + 2];
  }
  ctx.putImageData(imageData, 0, 0);
}

export function InvertPdfTool({
  onBack: _onBack,
  onNavigateHome: _onNavigateHome,
  onNavigateTools,
  onSelectTool
}: InvertToolProps) {
  const toolData = TOOLS.find((t) => t.slug === 'invert-pdf')!;
  const [file, setFile] = useState<File | null>(null);
  const [arrayBuffer, setArrayBuffer] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [thumbnails, setThumbnails] = useState<PageThumbnail[]>([]);
  const [isRenderingThumbs, setIsRenderingThumbs] = useState(false);

  // Set of 1-indexed page numbers marked for color inversion
  const [invertedPages, setInvertedPages] = useState<Set<number>>(new Set());
  const [rangeInput, setRangeInput] = useState<string>('');

  // Preview mode toggle: 'result' shows each page according to its inversion state, 'original' shows original, 'compare' shows side-by-side
  const [previewMode, setPreviewMode] = useState<'result' | 'original'>('result');
  const [qualityPreset, setQualityPreset] = useState<'high' | 'standard'>('high');

  // Inspect modal for single page before/after comparison
  const [inspectPage, setInspectPage] = useState<number | null>(null);
  const [inspectViewMode, setInspectViewMode] = useState<'split' | 'inverted' | 'original'>('split');

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showDocPreview, setShowDocPreview] = useState(false);

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleFilesSelected = async (files: File[]) => {
    const selectedFile = files[0];
    if (!selectedFile) return;

    if (!selectedFile.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a valid PDF file (.pdf).');
      return;
    }

    if (selectedFile.size === 0) {
      setError('The selected PDF file is empty (0 bytes). Please choose a valid PDF document.');
      return;
    }

    setError(null);
    setOutputBuffer(null);
    setFile(selectedFile);
    setIsRenderingThumbs(true);
    setThumbnails([]);
    setInvertedPages(new Set());
    setRangeInput('');
    setPreviewMode('result');
    setInspectPage(null);

    let pdfDoc: any = null;
    const origCanvas = document.createElement('canvas');
    const origCtx = origCanvas.getContext('2d', { willReadFrequently: true, alpha: false });
    const invCanvas = document.createElement('canvas');
    const invCtx = invCanvas.getContext('2d', { willReadFrequently: true, alpha: false });

    try {
      const buffer = await selectedFile.arrayBuffer();
      const headerBytes = new Uint8Array(buffer.slice(0, Math.min(1024, buffer.byteLength)));
      const headerStr = new TextDecoder('latin1').decode(headerBytes);
      if (!headerStr.includes('%PDF-')) {
        throw new Error('INVALID_PDF_HEADER');
      }

      setArrayBuffer(buffer);

      const safeBytes = await getSafePdfBytes(buffer);
      const loadingTask = createPdfLoadingTask(safeBytes);
      pdfDoc = await loadingTask.promise;
      const count = pdfDoc.numPages;

      if (!count || count < 1) {
        throw new Error('NO_PAGES');
      }

      setPageCount(count);

      // Default: invert all pages immediately so the user sees the inverted preview right away
      const allPageNums = Array.from({ length: count }, (_, idx) => idx + 1);
      setInvertedPages(new Set(allPageNums));
      setRangeInput(count === 1 ? '1' : `1-${count}`);

      // Initialize skeleton placeholders so the workspace is interactive immediately
      const initialPlaceholders: PageThumbnail[] = allPageNums.map((pageNum) => ({
        pageNum,
        originalUrl: null,
        invertedUrl: null,
        width: 595,
        height: 842,
        loading: true
      }));
      setThumbnails(initialPlaceholders);
      setIsRenderingThumbs(false);

      const pendingUpdates = new Map<
        number,
        { originalUrl: string | null; invertedUrl: string | null; width: number; height: number }
      >();

      const flushUpdates = () => {
        if (pendingUpdates.size === 0 || !isMountedRef.current) return;
        const batch = new Map(pendingUpdates);
        pendingUpdates.clear();
        setThumbnails((prev) =>
          prev.map((item) => {
            const update = batch.get(item.pageNum);
            return update
              ? {
                  ...item,
                  originalUrl: update.originalUrl,
                  invertedUrl: update.invertedUrl,
                  width: update.width,
                  height: update.height,
                  loading: false
                }
              : item;
          })
        );
      };

      // Render both Original and Pixel-Inverted thumbnails progressively
      for (let i = 1; i <= count; i++) {
        if (!isMountedRef.current) break;
        try {
          const page = await pdfDoc.getPage(i);
          const baseViewport = page.getViewport({ scale: 1.0 });
          const pageWidth = Math.round(baseViewport.width) || 595;
          const pageHeight = Math.round(baseViewport.height) || 842;

          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const targetScale = Math.min(340 / Math.max(pageWidth, pageHeight), 0.5) * dpr;
          const viewport = page.getViewport({ scale: targetScale });

          const w = Math.max(1, Math.floor(viewport.width));
          const h = Math.max(1, Math.floor(viewport.height));

          origCanvas.width = w;
          origCanvas.height = h;
          invCanvas.width = w;
          invCanvas.height = h;

          if (origCtx && invCtx) {
            // 1. Render original page with clean white paper background
            origCtx.fillStyle = '#FFFFFF';
            origCtx.fillRect(0, 0, w, h);
            await page.render({
              canvasContext: origCtx,
              viewport,
              canvas: origCanvas as unknown as HTMLCanvasElement
            }).promise;
            const originalUrl = origCanvas.toDataURL('image/jpeg', 0.88);

            // 2. Copy to inverted canvas and perform true pixel-level color inversion
            invCtx.drawImage(origCanvas, 0, 0);
            invertCanvasPixels(invCtx, w, h);
            const invertedUrl = invCanvas.toDataURL('image/jpeg', 0.88);

            pendingUpdates.set(i, {
              originalUrl,
              invertedUrl,
              width: pageWidth,
              height: pageHeight
            });
          } else {
            pendingUpdates.set(i, {
              originalUrl: null,
              invertedUrl: null,
              width: pageWidth,
              height: pageHeight
            });
          }

          try {
            page.cleanup();
          } catch {}
        } catch {
          pendingUpdates.set(i, {
            originalUrl: null,
            invertedUrl: null,
            width: 595,
            height: 842
          });
        }

        if (i <= 4 || i % 4 === 0 || i === count) {
          flushUpdates();
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
        }
      }
    } catch (err: any) {
      console.error('Error loading PDF for color inversion:', err);
      const errName = err?.name || '';
      const errMsg = err?.message || '';
      if (errName === 'PasswordException' || errMsg.toLowerCase().includes('password')) {
        setError(
          'This PDF is password-protected. Please unlock it first using our Unlock PDF tool before inverting colors.'
        );
      } else if (errMsg === 'INVALID_PDF_HEADER') {
        setError('Invalid PDF file. The selected file is not a valid PDF document.');
      } else {
        setError(
          'Could not open PDF file. The file may be corrupted, encrypted, or unsupported.'
        );
      }
      setFile(null);
      setArrayBuffer(null);
      setIsRenderingThumbs(false);
    } finally {
      origCanvas.width = 0;
      origCanvas.height = 0;
      invCanvas.width = 0;
      invCanvas.height = 0;
      if (pdfDoc) {
        cleanupPdfDocument(pdfDoc);
      }
    }
  };

  // Toggle inversion state for a single page
  const togglePageInvert = (pageNum: number) => {
    setInvertedPages((prev) => {
      const next = new Set(prev);
      if (next.has(pageNum)) {
        next.delete(pageNum);
      } else {
        next.add(pageNum);
      }
      const sorted = Array.from(next).sort((a, b) => a - b);
      setRangeInput(sorted.join(', '));
      return next;
    });
  };

  const invertAllPages = () => {
    const all = Array.from({ length: pageCount }, (_, i) => i + 1);
    setInvertedPages(new Set(all));
    setRangeInput(pageCount === 1 ? '1' : `1-${pageCount}`);
    setPreviewMode('result');
  };

  const invertOddPages = () => {
    const odds = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p % 2 !== 0);
    setInvertedPages(new Set(odds));
    setRangeInput(odds.join(', '));
    setPreviewMode('result');
  };

  const invertEvenPages = () => {
    const evens = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p % 2 === 0);
    setInvertedPages(new Set(evens));
    setRangeInput(evens.join(', '));
    setPreviewMode('result');
  };

  const resetToOriginal = () => {
    setInvertedPages(new Set());
    setRangeInput('');
  };

  const handleRangeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setRangeInput(val);
    if (pageCount > 0) {
      const parsed = parsePageRangeString(val, pageCount);
      setInvertedPages(new Set(parsed));
    }
  };

  // Generate final inverted PDF using high-resolution canvas pixel inversion & pdf-lib
  const handleApplyInvert = async () => {
    if (!arrayBuffer || !file) return;
    if (invertedPages.size === 0) {
      setError('Please select at least one page to invert colors.');
      return;
    }

    setIsProcessing(true);
    setError(null);
    setProgress({ current: 0, total: pageCount });

    let pdfJsDoc: any = null;
    const renderCanvas = document.createElement('canvas');
    const renderCtx = renderCanvas.getContext('2d', {
      willReadFrequently: true,
      alpha: false
    });

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));

      const safeSourceBytes = await getSafePdfBytes(arrayBuffer);
      const loadingTask = createPdfLoadingTask(safeSourceBytes);
      pdfJsDoc = await loadingTask.promise;

      // Also load source via pdf-lib so any un-inverted pages preserve 100% original vector streams
      const sourceCopy = safeCloneArrayBuffer(arrayBuffer);
      const sourcePdfDoc = await PDFDocument.load(sourceCopy, { ignoreEncryption: true });
      const outPdfDoc = await PDFDocument.create();

      // Determine high-DPI render scale while protecting browser canvas memory limits on huge pages
      const baseScale = qualityPreset === 'high' ? 2.0 : 1.5;
      const jpegQuality = qualityPreset === 'high' ? 0.92 : 0.85;
      const MAX_CANVAS_DIM = 4096;

      for (let i = 1; i <= pageCount; i++) {
        if (!isMountedRef.current) break;
        setProgress({ current: i, total: pageCount });

        const shouldInvert = invertedPages.has(i);

        if (!shouldInvert) {
          // Preserve untouched page directly from source PDF (exact dimensions, rotation & vectors)
          const [copiedPage] = await outPdfDoc.copyPages(sourcePdfDoc, [i - 1]);
          outPdfDoc.addPage(copiedPage);
        } else {
          const page = await pdfJsDoc.getPage(i);
          // Viewport at scale 1.0 automatically accounts for intrinsic page rotation and CropBox
          const baseViewport = page.getViewport({ scale: 1.0 });
          const ptWidth = baseViewport.width || 595.28;
          const ptHeight = baseViewport.height || 841.89;

          // Cap scale if page is extraordinarily large so browser memory never overflows
          const maxSide = Math.max(ptWidth, ptHeight);
          const safeScale = Math.min(baseScale, MAX_CANVAS_DIM / Math.max(1, maxSide));
          const renderViewport = page.getViewport({ scale: safeScale });

          const cWidth = Math.max(1, Math.floor(renderViewport.width));
          const cHeight = Math.max(1, Math.floor(renderViewport.height));

          renderCanvas.width = cWidth;
          renderCanvas.height = cHeight;

          if (!renderCtx) {
            throw new Error('Browser canvas context unavailable. Insufficient graphics memory.');
          }

          // Fill white background so transparent PDF backdrops become pure black (0,0,0) when inverted
          renderCtx.fillStyle = '#FFFFFF';
          renderCtx.fillRect(0, 0, cWidth, cHeight);

          await page.render({
            canvasContext: renderCtx,
            viewport: renderViewport,
            canvas: renderCanvas as unknown as HTMLCanvasElement
          }).promise;

          // Pixel-level complementary color inversion
          invertCanvasPixels(renderCtx, cWidth, cHeight);

          const blob = await new Promise<Blob | null>((resolve) =>
            renderCanvas.toBlob((b) => resolve(b), 'image/jpeg', jpegQuality)
          );

          if (!blob) {
            throw new Error(`Failed to encode inverted image on page ${i}.`);
          }

          const imgArrayBuffer = await blob.arrayBuffer();
          const embeddedJpg = await outPdfDoc.embedJpg(imgArrayBuffer);

          // Add page with exact original PDF point dimensions and draw inverted content edge-to-edge
          const newPage = outPdfDoc.addPage([ptWidth, ptHeight]);
          newPage.drawImage(embeddedJpg, {
            x: 0,
            y: 0,
            width: ptWidth,
            height: ptHeight
          });

          try {
            page.cleanup();
          } catch {}
        }

        // Yield to browser UI thread every page to keep progress animation smooth
        await new Promise<void>((r) => setTimeout(r, 0));
      }

      const finalBytes = await outPdfDoc.save();
      if (isMountedRef.current) {
        setOutputBuffer(finalBytes);
      }
    } catch (err: any) {
      console.error('Invert PDF processing failed:', err);
      const msg = err?.message || '';
      if (msg.toLowerCase().includes('memory') || msg.toLowerCase().includes('allocation')) {
        setError(
          'Insufficient browser memory to process this document at High DPI. Try switching to Standard quality or closing unused tabs.'
        );
      } else {
        setError(msg || 'Failed to invert PDF colors. Please verify the file is not corrupted.');
      }
    } finally {
      renderCanvas.width = 0;
      renderCanvas.height = 0;
      if (pdfJsDoc) {
        cleanupPdfDocument(pdfJsDoc);
      }
      if (isMountedRef.current) {
        setIsProcessing(false);
        setProgress(null);
      }
    }
  };

  const handleDownload = () => {
    if (!outputBuffer || !file) return;
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    triggerDownload(outputBuffer, `${baseName}-inverted.pdf`);
  };

  const handleReset = () => {
    setFile(null);
    setArrayBuffer(null);
    setOutputBuffer(null);
    setError(null);
    setThumbnails([]);
    setInvertedPages(new Set());
    setRangeInput('');
    setInspectPage(null);
    setPreviewMode('result');
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const inspectedThumb = inspectPage
    ? thumbnails.find((t) => t.pageNum === inspectPage)
    : null;

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-7 py-10 sm:py-12 animate-fade-in font-sans">
      {/* Top Navigation & Share Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <a
          href="/tools"
          onClick={(e) => {
            e.preventDefault();
            onNavigateTools();
          }}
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

      {/* Tool Header */}
      <div className="mb-7">
        <h1 className="font-['Bricolage_Grotesque'] text-[34px] sm:text-[46px] font-extrabold text-[#101936] tracking-[-0.025em] leading-[1.05]">
          {toolData?.h1 || 'Invert PDF Colors Online - Dark Mode PDF Converter'}
        </h1>
        <p className="mt-2.5 text-[16px] text-[#56608a] max-w-[62ch] font-normal leading-[1.55]">
          Invert all colors across your PDF document — turning white pages black, black text white, and every color into its complementary shade for comfortable dark-mode reading.
        </p>
      </div>

      {error && (
        <div className="mb-6">
          <ErrorStateAnimation message={error} onDismiss={() => setError(null)} />
        </div>
      )}

      {/* Main Workspace */}
      {!file ? (
        <FileDropzone
          onFilesSelected={handleFilesSelected}
          label="Choose PDF to invert colors"
          sublabel="or drag and drop your PDF document here"
          helperText="Inverts text, backgrounds, diagrams, photos & graphics — 100% private in your browser"
        />
      ) : isProcessing ? (
        <PdfProcessingAnimation
          statusMessage={
            progress
              ? `Inverting PDF colors (Page ${progress.current} of ${progress.total})...`
              : 'Inverting PDF colors...'
          }
          subMessage="Performing high-resolution pixel-level color inversion across selected pages."
        />
      ) : outputBuffer ? (
        /* Completed Download & Live Preview Screen */
        <div className="space-y-6 animate-fade-in">
          <DownloadReadyState
            fileName={`${file.name.replace(/\.[^/.]+$/, '')}-inverted.pdf`}
            fileSize={outputBuffer.byteLength}
            originalSize={file.size}
            onDownload={handleDownload}
            onReset={handleReset}
            downloadLabel="Download Inverted PDF"
            resetLabel="Invert Another PDF"
            successMessage="Your PDF colors have been permanently inverted and compiled."
            customDetails={[
              { label: 'Total Pages', value: pageCount },
              { label: 'Inverted Pages', value: `${invertedPages.size} of ${pageCount}` },
              { label: 'Resolution', value: qualityPreset === 'high' ? 'High DPI (2x)' : 'Standard (1.5x)' }
            ]}
          />

          {/* Edit Selection Again Button */}
          <div className="flex justify-center">
            <button
              onClick={() => setOutputBuffer(null)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#dde1f0] text-xs font-semibold text-[#101936] hover:bg-[#ffd84d] hover:border-[#ffd84d] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Adjust Inverted Page Selection</span>
            </button>
          </div>

          {/* Full Inverted Document Preview */}
          <div className="mt-6">
            <h3 className="text-sm font-semibold text-[#101936] mb-2.5 flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#2f4bff]" strokeWidth={2} />
              <span>Preview Inverted Document</span>
            </h3>
            <React.Suspense
              fallback={
                <div className="h-64 rounded-2xl bg-white border border-[#dde1f0] animate-shimmer" />
              }
            >
              <PdfViewer data={outputBuffer} title={`${file.name} (Inverted)`} />
            </React.Suspense>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* File Info & Primary Controls Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-[#dde1f0] shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#101936] text-[#ffd84d] flex items-center justify-center shrink-0">
                <Contrast className="w-5 h-5" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#101936] truncate">{file.name}</h3>
                <p className="text-xs text-[#56608a] flex items-center gap-2 mt-0.5 font-mono">
                  <span className="tabular-nums font-medium">{formatBytes(file.size)}</span>
                  <span>·</span>
                  <span>
                    {pageCount} {pageCount === 1 ? 'page' : 'pages'}
                  </span>
                  <span>·</span>
                  <span className="text-[#2f4bff] font-semibold">
                    {invertedPages.size} selected for inversion
                  </span>
                </p>
              </div>
            </div>

            {/* Quick Batch Selection & Preview Mode Toggle */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Original vs Inverted Preview Toggle */}
              <div
                className="inline-flex items-center bg-[#f6f7fb] p-1 rounded-lg border border-[#dde1f0]"
                role="group"
                aria-label="Preview toggle"
              >
                <button
                  type="button"
                  onClick={() => setPreviewMode('original')}
                  className={`h-7 px-3 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
                    previewMode === 'original'
                      ? 'bg-white text-[#101936] shadow-2xs border border-[#dde1f0]'
                      : 'text-[#56608a] hover:text-[#101936]'
                  }`}
                >
                  <span>Original</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('result')}
                  className={`h-7 px-3 text-xs font-semibold rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
                    previewMode === 'result'
                      ? 'bg-[#101936] text-[#ffd84d] shadow-2xs'
                      : 'text-[#56608a] hover:text-[#101936]'
                  }`}
                >
                  <Contrast className="w-3.5 h-3.5" />
                  <span>Inverted Preview</span>
                </button>
              </div>

              {/* Batch Selection Buttons */}
              <div className="flex items-center gap-1 bg-[#f6f7fb] p-1 rounded-lg border border-[#dde1f0]">
                <button
                  type="button"
                  onClick={invertAllPages}
                  className={`h-7 px-2.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    invertedPages.size === pageCount
                      ? 'bg-white text-[#2f4bff] font-semibold shadow-2xs'
                      : 'text-[#101936] hover:bg-white'
                  }`}
                >
                  Invert All
                </button>
                {pageCount > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={invertOddPages}
                      className="h-7 px-2 text-xs font-medium text-[#101936] hover:bg-white rounded transition-colors cursor-pointer"
                    >
                      Odd
                    </button>
                    <button
                      type="button"
                      onClick={invertEvenPages}
                      className="h-7 px-2 text-xs font-medium text-[#101936] hover:bg-white rounded transition-colors cursor-pointer"
                    >
                      Even
                    </button>
                  </>
                )}
                {invertedPages.size > 0 && (
                  <button
                    type="button"
                    onClick={resetToOriginal}
                    className="h-7 px-2.5 text-xs font-medium text-[#56608a] hover:text-[#101936] hover:bg-white rounded transition-colors cursor-pointer flex items-center gap-1"
                    title="Reset all pages to original colors"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="h-8 px-2.5 text-xs font-medium text-[#56608a] hover:text-[#D64545] rounded-lg transition-colors cursor-pointer"
              >
                Change File
              </button>
            </div>
          </div>

          {/* Secondary Configuration Bar: Page Range Input & Resolution Selector */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-white p-3.5 rounded-xl border border-[#dde1f0]">
            <div className="md:col-span-7 flex flex-col sm:flex-row sm:items-center gap-2">
              <label
                htmlFor="invert-page-range"
                className="text-xs font-semibold text-[#101936] shrink-0 flex items-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5 text-[#2f4bff]" />
                <span>Pages to Invert:</span>
              </label>
              <input
                id="invert-page-range"
                type="text"
                value={rangeInput}
                onChange={handleRangeChange}
                placeholder={`e.g. 1-${pageCount} or 1, 3, 5-8`}
                className="flex-1 h-8 px-3 rounded-lg bg-[#f6f7fb] border border-[#dde1f0] text-xs font-mono text-[#101936] placeholder-[#56608a]/60 focus:border-[#2f4bff] outline-none"
              />
            </div>

            <div className="md:col-span-5 flex items-center justify-between sm:justify-end gap-2.5">
              <span className="text-xs font-semibold text-[#101936] flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#2f4bff]" />
                <span>Render Quality:</span>
              </span>
              <div className="inline-flex items-center bg-[#f6f7fb] p-0.5 rounded-lg border border-[#dde1f0]">
                <button
                  type="button"
                  onClick={() => setQualityPreset('high')}
                  className={`h-7 px-2.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    qualityPreset === 'high'
                      ? 'bg-white text-[#101936] font-semibold shadow-2xs'
                      : 'text-[#56608a] hover:text-[#101936]'
                  }`}
                >
                  High DPI (Sharpest)
                </button>
                <button
                  type="button"
                  onClick={() => setQualityPreset('standard')}
                  className={`h-7 px-2.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    qualityPreset === 'standard'
                      ? 'bg-white text-[#101936] font-semibold shadow-2xs'
                      : 'text-[#56608a] hover:text-[#101936]'
                  }`}
                >
                  Standard (Faster)
                </button>
              </div>
            </div>
          </div>

          {/* Sub-toolbar with Full Viewer & Helper Instruction */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#56608a] px-1">
            <span>
              Click any page card to toggle color inversion on or off. Click the magnifier to compare Before &amp; After.
            </span>

            <button
              type="button"
              onClick={() => setShowDocPreview(!showDocPreview)}
              className="font-medium text-[#2f4bff] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{showDocPreview ? 'Hide Original Viewer' : 'Inspect Original in Full Viewer'}</span>
            </button>
          </div>

          {showDocPreview && arrayBuffer && (
            <div className="animate-in fade-in duration-150">
              <React.Suspense
                fallback={
                  <div className="h-64 rounded-2xl bg-white border border-[#dde1f0] animate-shimmer" />
                }
              >
                <PdfViewer data={arrayBuffer} title={`${file.name} (Original)`} />
              </React.Suspense>
            </div>
          )}

          {/* Grid of Interactive Page Thumbnails */}
          {isRenderingThumbs ? (
            <div className="py-20 text-center bg-white rounded-xl border border-[#dde1f0]">
              <div className="w-8 h-8 border-3 border-[#2f4bff] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-xs font-medium text-[#101936]">
                Rendering PDF pages &amp; computing inverted color previews...
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4">
              {Array.from({ length: pageCount }, (_, i) => i + 1).map((pageNum) => {
                const isInverted = invertedPages.has(pageNum);
                const showInvertedThumb = previewMode === 'result' && isInverted;
                const thumb = thumbnails.find((t) => t.pageNum === pageNum);
                const displayUrl = showInvertedThumb ? thumb?.invertedUrl : thumb?.originalUrl;

                return (
                  <div
                    key={pageNum}
                    onClick={() => togglePageInvert(pageNum)}
                    className={`bg-white border rounded-xl p-2.5 flex flex-col justify-between shadow-2xs transition-all cursor-pointer select-none group ${
                      isInverted
                        ? 'border-[#101936] ring-2 ring-[#101936]/15 bg-[#f6f7fb]/40'
                        : 'border-[#dde1f0] hover:border-[#2f4bff]/40 opacity-85 hover:opacity-100'
                    }`}
                  >
                    {/* Thumbnail Frame */}
                    <div
                      className={`relative aspect-[1/1.3] border rounded-lg overflow-hidden flex items-center justify-center p-2 mb-2 transition-colors ${
                        showInvertedThumb
                          ? 'bg-[#101936] border-[#101936]'
                          : 'bg-[#f6f7fb] border-[#dde1f0]'
                      }`}
                    >
                      {displayUrl ? (
                        <img
                          src={displayUrl}
                          alt={`Page ${pageNum} ${showInvertedThumb ? 'Inverted' : 'Original'}`}
                          className="max-h-full max-w-full object-contain pointer-events-none shadow-xs rounded-[2px] select-none"
                        />
                      ) : thumb?.loading ? (
                        <div className="w-full h-full animate-shimmer rounded flex items-center justify-center">
                          <span className="text-[10px] font-mono text-[#56608a]">p. {pageNum}</span>
                        </div>
                      ) : (
                        <span className="text-xs font-mono text-[#56608a]">p. {pageNum}</span>
                      )}

                      {/* Top-left Page Number + Checkbox */}
                      <div className="absolute top-1.5 left-1.5 flex items-center gap-1.5 z-10">
                        <span className="px-1.5 py-0.5 rounded bg-[#101936]/85 text-white text-[10px] font-mono font-semibold">
                          p. {pageNum}
                        </span>
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            togglePageInvert(pageNum);
                          }}
                          className={`w-4 h-4 rounded flex items-center justify-center transition-colors cursor-pointer ${
                            isInverted
                              ? 'bg-[#ffd84d] text-[#101936]'
                              : 'bg-white/95 text-[#56608a] border border-[#dde1f0]'
                          }`}
                        >
                          {isInverted ? (
                            <CheckSquare className="w-3 h-3" />
                          ) : (
                            <Square className="w-3 h-3" />
                          )}
                        </div>
                      </div>

                      {/* Top-right Compare / Magnify Button */}
                      {thumb?.originalUrl && thumb?.invertedUrl && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectPage(pageNum);
                            setInspectViewMode('split');
                          }}
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-white/90 hover:bg-[#ffd84d] text-[#101936] border border-[#dde1f0] flex items-center justify-center shadow-xs transition-colors cursor-pointer z-10"
                          title="Compare Original vs Inverted"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Status Pill at bottom right */}
                      <span
                        className={`absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded text-[10px] font-mono font-semibold shadow-xs z-10 ${
                          isInverted
                            ? 'bg-[#ffd84d] text-[#101936]'
                            : 'bg-white/90 text-[#56608a] border border-[#dde1f0]'
                        }`}
                      >
                        {isInverted ? 'Inverted' : 'Original'}
                      </span>
                    </div>

                    {/* Card Footer */}
                    <div className="flex items-center justify-between pt-1 border-t border-[#dde1f0] text-[11px]">
                      <span className="font-medium text-[#101936]">Page {pageNum}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          togglePageInvert(pageNum);
                        }}
                        className={`font-semibold cursor-pointer ${
                          isInverted ? 'text-[#2f4bff]' : 'text-[#56608a] hover:text-[#101936]'
                        }`}
                      >
                        {isInverted ? 'Keep Inverted' : 'Invert Page'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Transparency Disclosure Note */}
          <div className="bg-[#f6f7fb] border border-[#dde1f0] rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-[#56608a]">
            <Info className="w-4 h-4 text-[#2f4bff] shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <strong className="text-[#101936] font-semibold">Full-Page Pixel Color Inversion:</strong>{' '}
              To guarantee that all backgrounds, embedded photographs, vector diagrams, tables, and text invert identically across every PDF viewer, inverted pages are rendered at high resolution ({qualityPreset === 'high' ? '2x High DPI' : '1.5x Standard DPI'}). Text on inverted pages is flattened into the page image and may no longer be selectable; un-inverted pages retain their original selectable text.
            </div>
          </div>

          {/* Bottom Action Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#dde1f0]">
            <span className="text-xs text-[#56608a]">
              {invertedPages.size > 0
                ? `Ready to invert ${invertedPages.size} of ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}.`
                : 'Select at least one page above to invert colors.'}
            </span>

            <button
              type="button"
              onClick={handleApplyInvert}
              disabled={isProcessing || invertedPages.size === 0}
              className="w-full sm:w-auto h-10 px-6 bg-[#101936] hover:bg-[#2f4bff] disabled:opacity-50 text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
            >
              <Contrast className="w-4 h-4" />
              <span>
                Invert Colors &amp; Generate PDF ({invertedPages.size}/{pageCount})
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Before / After Comparison Modal */}
      {inspectPage !== null && inspectedThumb && (
        <div
          onClick={() => setInspectPage(null)}
          className="fixed inset-0 z-50 bg-[#101936]/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#dde1f0] rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl animate-scale-in"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-[#dde1f0] bg-[#f6f7fb]">
              <div className="flex items-center gap-2">
                <Contrast className="w-4 h-4 text-[#2f4bff]" />
                <h3 className="font-['Bricolage_Grotesque'] font-bold text-sm text-[#101936]">
                  Page {inspectPage} — Before &amp; After Color Comparison
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center bg-white p-0.5 rounded-lg border border-[#dde1f0] text-xs">
                  <button
                    type="button"
                    onClick={() => setInspectViewMode('split')}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      inspectViewMode === 'split'
                        ? 'bg-[#101936] text-white'
                        : 'text-[#56608a] hover:text-[#101936]'
                    }`}
                  >
                    Side by Side
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectViewMode('original')}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      inspectViewMode === 'original'
                        ? 'bg-[#101936] text-white'
                        : 'text-[#56608a] hover:text-[#101936]'
                    }`}
                  >
                    Original
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectViewMode('inverted')}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      inspectViewMode === 'inverted'
                        ? 'bg-[#101936] text-[#ffd84d]'
                        : 'text-[#56608a] hover:text-[#101936]'
                    }`}
                  >
                    Inverted
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setInspectPage(null)}
                  className="p-1.5 rounded-full text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d] transition-colors cursor-pointer"
                  aria-label="Close comparison modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 bg-[#f6f7fb] max-h-[75vh] overflow-y-auto">
              {inspectViewMode === 'split' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-white border border-[#dde1f0] rounded-xl p-3 flex flex-col items-center">
                    <span className="text-[11px] font-mono font-semibold text-[#56608a] mb-2 uppercase tracking-wider">
                      Before (Original Colors)
                    </span>
                    {inspectedThumb.originalUrl && (
                      <img
                        src={inspectedThumb.originalUrl}
                        alt={`Page ${inspectPage} Original`}
                        className="max-h-[52vh] w-auto object-contain rounded border border-[#dde1f0]"
                      />
                    )}
                  </div>

                  <div className="bg-[#101936] border border-[#101936] rounded-xl p-3 flex flex-col items-center">
                    <span className="text-[11px] font-mono font-semibold text-[#ffd84d] mb-2 uppercase tracking-wider">
                      After (Inverted Colors)
                    </span>
                    {inspectedThumb.invertedUrl && (
                      <img
                        src={inspectedThumb.invertedUrl}
                        alt={`Page ${inspectPage} Inverted`}
                        className="max-h-[52vh] w-auto object-contain rounded border border-white/15"
                      />
                    )}
                  </div>
                </div>
              ) : inspectViewMode === 'original' ? (
                <div className="bg-white border border-[#dde1f0] rounded-xl p-4 flex flex-col items-center">
                  {inspectedThumb.originalUrl && (
                    <img
                      src={inspectedThumb.originalUrl}
                      alt={`Page ${inspectPage} Original`}
                      className="max-h-[60vh] w-auto object-contain rounded border border-[#dde1f0]"
                    />
                  )}
                </div>
              ) : (
                <div className="bg-[#101936] border border-[#101936] rounded-xl p-4 flex flex-col items-center">
                  {inspectedThumb.invertedUrl && (
                    <img
                      src={inspectedThumb.invertedUrl}
                      alt={`Page ${inspectPage} Inverted`}
                      className="max-h-[60vh] w-auto object-contain rounded border border-white/15"
                    />
                  )}
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-white border-t border-[#dde1f0] flex items-center justify-between text-xs">
              <span className="text-[#56608a]">
                Page {inspectPage} is currently{' '}
                <strong className="text-[#101936]">
                  {invertedPages.has(inspectPage) ? 'set to Invert' : 'kept as Original'}
                </strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => togglePageInvert(inspectPage)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#f6f7fb] hover:bg-[#ffd84d] text-[#101936] font-semibold border border-[#dde1f0] transition-colors cursor-pointer"
                >
                  {invertedPages.has(inspectPage) ? 'Revert Page to Original' : 'Mark Page to Invert'}
                </button>
                <button
                  type="button"
                  onClick={() => setInspectPage(null)}
                  className="px-4 py-1.5 rounded-lg bg-[#101936] text-white font-semibold hover:bg-[#2f4bff] transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SEO Content & Internal Linking */}
      <ToolSeoContent tool={toolData} onSelectTool={onSelectTool || (() => {})} />
    </div>
  );
}

export default InvertPdfTool;
