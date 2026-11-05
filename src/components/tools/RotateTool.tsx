import React, { useState, useEffect, useRef } from 'react';
import { 
  RotateCw, 
  Download, 
  CheckCircle, 
  RotateCcw, 
  ShieldCheck, 
  AlertCircle,
  FileCheck,
  ChevronRight,
  Layers,
  Undo2,
  Eye,
  Copy,
  Check,
  CheckSquare,
  Square
} from 'lucide-react';
import { rotatePdfDocument, formatBytes, triggerDownload } from '../../lib/pdfUtils';
import { FileDropzone } from '../FileDropzone';
import { PdfProcessingAnimation, DownloadReadyState, ErrorStateAnimation } from '../ui/LoadingAnimations';

import { ToolSeoContent } from '../ToolSeoContent';
import { TOOLS } from '../../data/toolsData';

const PdfViewer = React.lazy(() =>
  import('../PdfViewer').then((m) => ({ default: m.PdfViewer }))
);

interface PageThumbnail {
  pageNum: number;
  dataUrl: string | null;
  width: number;
  height: number;
  loading?: boolean;
}

interface RotateToolProps {
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateTools: () => void;
  onSelectTool?: (slug: string) => void;
}

export function RotateTool({ onBack: _onBack, onNavigateHome, onNavigateTools, onSelectTool }: RotateToolProps) {
  const toolData = TOOLS.find((t) => t.slug === 'rotate-pdf')!;
  const [file, setFile] = useState<File | null>(null);
  const [arrayBuffer, setArrayBuffer] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [thumbnails, setThumbnails] = useState<PageThumbnail[]>([]);
  const [isRenderingThumbs, setIsRenderingThumbs] = useState(false);
  const [rotations, setRotations] = useState<Record<number, number>>({});
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showDocPreview, setShowDocPreview] = useState(false);
  const [previewDocBuffer, setPreviewDocBuffer] = useState<Uint8Array | null>(null);
  const [previewKey, setPreviewKey] = useState<string>('0');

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
    setError(null);
    setOutputBuffer(null);
    setFile(selectedFile);
    setIsRenderingThumbs(true);
    setThumbnails([]);
    setRotations({});
    setSelectedPages(new Set());

    let pdfDoc: any = null;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { alpha: false });
    let cleanupFn: ((doc: any) => void) | null = null;

    try {
      const buffer = await selectedFile.arrayBuffer();
      setArrayBuffer(buffer);

      const { getSafePdfBytes, createPdfLoadingTask, cleanupPdfDocument } = await import('../../lib/pdfjsConfig');
      cleanupFn = cleanupPdfDocument;
      const safeBytes = await getSafePdfBytes(buffer);
      const loadingTask = createPdfLoadingTask(safeBytes);
      pdfDoc = await loadingTask.promise;
      const count = pdfDoc.numPages;
      setPageCount(count);

      // Initialize skeleton placeholders immediately so the grid is interactive right away
      const initialPlaceholders: PageThumbnail[] = Array.from({ length: count }, (_, idx) => ({
        pageNum: idx + 1,
        dataUrl: null,
        width: 595,
        height: 842,
        loading: true,
      }));
      setThumbnails(initialPlaceholders);
      setIsRenderingThumbs(false);

      const pendingUpdates = new Map<number, { dataUrl: string | null; width: number; height: number }>();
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
                  dataUrl: update.dataUrl,
                  width: update.width,
                  height: update.height,
                  loading: false,
                }
              : item;
          })
        );
      };

      // Render thumbnails progressively without blocking the UI
      for (let i = 1; i <= count; i++) {
        if (!isMountedRef.current) break;
        try {
          const page = await pdfDoc.getPage(i);
          const baseViewport = page.getViewport({ scale: 1.0 });
          const pageWidth = Math.round(baseViewport.width) || 595;
          const pageHeight = Math.round(baseViewport.height) || 842;

          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const targetScale = Math.min(320 / Math.max(pageWidth, pageHeight), 0.45) * dpr;
          const viewport = page.getViewport({ scale: targetScale });

          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          if (ctx) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvasContext: ctx, viewport }).promise;
            const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
            pendingUpdates.set(i, { dataUrl, width: pageWidth, height: pageHeight });
          } else {
            pendingUpdates.set(i, { dataUrl: null, width: pageWidth, height: pageHeight });
          }
          try {
            page.cleanup();
          } catch {}
        } catch {
          pendingUpdates.set(i, { dataUrl: null, width: 595, height: 842 });
        }

        if (i <= 4 || i % 4 === 0 || i === count) {
          flushUpdates();
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
        }
      }
    } catch (err: unknown) {
      console.error(err);
      setError('Could not open PDF file. Ensure it is not encrypted or corrupted.');
      setFile(null);
      setArrayBuffer(null);
      setIsRenderingThumbs(false);
    } finally {
      canvas.width = 0;
      canvas.height = 0;
      if (pdfDoc) {
        if (cleanupFn) cleanupFn(pdfDoc);
        else {
          try {
            pdfDoc.destroy();
          } catch {}
        }
      }
    }
  };

  const getNormalizedRotations = (rawRotations: Record<number, number>) => {
    const normalized: Record<number, number> = {};
    for (const [key, val] of Object.entries(rawRotations)) {
      const pageNum = Number(key);
      const norm = ((val % 360) + 360) % 360;
      if (norm !== 0) {
        normalized[pageNum] = norm;
      }
    }
    return normalized;
  };

  const rotateSinglePage = (pageNum: number, delta: number) => {
    setRotations((prev) => {
      const current = prev[pageNum] || 0;
      return { ...prev, [pageNum]: current + delta };
    });
  };

  const rotateAllPages = (delta: number) => {
    setRotations((prev) => {
      const updated: Record<number, number> = {};
      for (let i = 1; i <= pageCount; i++) {
        const current = prev[i] || 0;
        updated[i] = current + delta;
      }
      return updated;
    });
  };

  const rotateSelectedPages = (delta: number) => {
    if (selectedPages.size === 0) return;
    setRotations((prev) => {
      const updated = { ...prev };
      selectedPages.forEach((pageNum) => {
        const current = prev[pageNum] || 0;
        updated[pageNum] = current + delta;
      });
      return updated;
    });
  };

  const togglePageSelect = (pageNum: number) => {
    setSelectedPages((prev) => {
      const next = new Set(prev);
      if (next.has(pageNum)) next.delete(pageNum);
      else next.add(pageNum);
      return next;
    });
  };

  const selectAllPages = () => {
    setSelectedPages(new Set(Array.from({ length: pageCount }, (_, i) => i + 1)));
  };

  const deselectAllPages = () => {
    setSelectedPages(new Set());
  };

  const resetAllRotations = () => {
    setRotations({});
    setPreviewDocBuffer(null);
    setPreviewKey('0');
  };

  // Synchronize Full Viewer preview with live rotations
  useEffect(() => {
    if (!showDocPreview || !arrayBuffer) return;

    const normRotations = getNormalizedRotations(rotations);
    const hasMods = Object.keys(normRotations).length > 0;
    const currentKey = Object.entries(normRotations)
      .map(([k, v]) => `${k}:${v}`)
      .join(',');

    if (!hasMods) {
      setPreviewDocBuffer(null);
      setPreviewKey('0');
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      try {
        const rotatedBytes = await rotatePdfDocument(arrayBuffer, normRotations);
        if (active) {
          setPreviewDocBuffer(rotatedBytes);
          setPreviewKey(currentKey);
        }
      } catch (err) {
        console.warn('Failed to update live preview rotated PDF:', err);
      }
    }, 60);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [showDocPreview, rotations, arrayBuffer]);

  const handleSave = async () => {
    if (!arrayBuffer) return;
    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const normRotations = getNormalizedRotations(rotations);
      const result = await rotatePdfDocument(arrayBuffer, normRotations);
      setOutputBuffer(result);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to rotate pages.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!outputBuffer || !file) return;
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    triggerDownload(outputBuffer, `${baseName}-rotated.pdf`);
  };

  const handleReset = () => {
    setFile(null);
    setArrayBuffer(null);
    setOutputBuffer(null);
    setError(null);
    setThumbnails([]);
    setRotations({});
    setSelectedPages(new Set());
    setPreviewDocBuffer(null);
    setPreviewKey('0');
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const hasModifications = Object.values(rotations).some(
    (angle) => ((angle % 360) + 360) % 360 !== 0
  );

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-7 py-10 sm:py-12 animate-fade-in font-sans">
      {/* Reference .back link & Share */}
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
          {toolData.h1 || 'Rotate PDF Online - Fix Upside Down Pages'}
        </h1>
        <p className="mt-2.5 text-[16px] text-[#56608a] max-w-[58ch] font-normal leading-[1.55]">
          Rotate specific pages or entire documents permanently. Preview orientation with live thumbnails.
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
          label="Choose PDF to rotate"
          sublabel="or drag and drop your document here"
          helperText="Rotate individual sheets or all pages simultaneously"
        />
      ) : isProcessing ? (
        <PdfProcessingAnimation
          statusMessage="Rotating PDF pages..."
          subMessage="Applying permanent page rotation transformations to your PDF document."
        />
      ) : outputBuffer ? (
        /* Completed Screen */
        <div className="space-y-6 animate-fade-in">
          <DownloadReadyState
            fileName={`${file.name.replace(/\.[^/.]+$/, '')}-rotated.pdf`}
            fileSize={outputBuffer.byteLength}
            originalSize={file.size}
            onDownload={handleDownload}
            onReset={handleReset}
            downloadLabel="Download Rotated PDF"
            resetLabel="Rotate Another Document"
            successMessage="Your PDF page orientations have been permanently updated."
            customDetails={[
              { label: 'Total Pages', value: pageCount },
              { label: 'Rotated Pages', value: Object.values(rotations).filter((a) => ((a % 360) + 360) % 360 !== 0).length },
            ]}
          />

          {/* Rotated Document Live Preview */}
          <div className="mt-6">
            <h3 className="text-sm font-semibold text-[#101936] mb-2.5 flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#2f4bff]" strokeWidth={2} />
              <span>Preview Rotated Document</span>
            </h3>
            <React.Suspense fallback={<div className="h-64 rounded-2xl bg-white border border-[#dde1f0] animate-shimmer" />}>
              <PdfViewer data={outputBuffer} title={`${file.name} (Rotated)`} />
            </React.Suspense>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* File Bar & Batch Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-[#dde1f0] shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#f6f7fb] border border-[#2f4bff]/15 flex items-center justify-center text-[#2f4bff] shrink-0">
                <FileCheck className="w-5 h-5 text-[#2f4bff]" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#101936] truncate">
                  {file.name}
                </h3>
                <p className="text-xs text-[#56608a] flex items-center gap-2 mt-0.5 font-mono">
                  <span className="tabular-nums font-medium">{formatBytes(file.size)}</span>
                  <span>·</span>
                  <span>{pageCount} total {pageCount === 1 ? 'page' : 'pages'}</span>
                </p>
              </div>
            </div>

            {/* Quick Batch Rotation Controls */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {selectedPages.size > 0 ? (
                <div className="flex items-center gap-1 bg-[#f6f7fb] p-1 rounded-lg border border-[#dde1f0]">
                  <button
                    onClick={() => rotateSelectedPages(90)}
                    className="h-7 px-2.5 text-xs font-medium text-[#101936] hover:bg-white rounded transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <RotateCw className="w-3.5 h-3.5 text-[#2f4bff]" />
                    <span>Rotate Selected ({selectedPages.size})</span>
                  </button>
                  <button
                    onClick={deselectAllPages}
                    className="h-7 px-2 text-xs font-medium text-[#56608a] hover:text-[#101936] hover:bg-white rounded transition-colors cursor-pointer"
                  >
                    Deselect
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1 bg-[#f6f7fb] p-1 rounded-lg border border-[#dde1f0]">
                  <button
                    onClick={() => rotateAllPages(90)}
                    className="h-7 px-2.5 text-xs font-medium text-[#101936] hover:bg-white rounded transition-colors cursor-pointer flex items-center gap-1"
                    title="Rotate all pages +90 degrees"
                  >
                    <RotateCw className="w-3.5 h-3.5 text-[#2f4bff]" />
                    <span>All +90°</span>
                  </button>
                  <button
                    onClick={() => rotateAllPages(-90)}
                    className="h-7 px-2.5 text-xs font-medium text-[#101936] hover:bg-white rounded transition-colors cursor-pointer flex items-center gap-1"
                    title="Rotate all pages -90 degrees"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#2f4bff]" />
                    <span>All -90°</span>
                  </button>
                  <button
                    onClick={() => rotateAllPages(180)}
                    className="h-7 px-2 text-xs font-medium text-[#101936] hover:bg-white rounded transition-colors cursor-pointer"
                    title="Rotate all pages 180 degrees"
                  >
                    180°
                  </button>
                </div>
              )}

              {hasModifications && (
                <button
                  onClick={resetAllRotations}
                  className="h-8 px-2.5 text-xs font-medium text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb] rounded-lg border border-[#dde1f0] flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}

              <button
                onClick={handleReset}
                className="h-8 px-2.5 text-xs font-medium text-[#56608a] hover:text-[#D64545] rounded-lg transition-colors cursor-pointer"
              >
                Change File
              </button>
            </div>
          </div>

          {/* Sub toolbar */}
          <div className="flex items-center justify-between text-xs text-[#56608a] px-1">
            <div className="flex items-center gap-3">
              <span>Click rotate on any thumbnail card or select cards for batch rotation:</span>
              <button
                onClick={selectedPages.size === pageCount ? deselectAllPages : selectAllPages}
                className="font-medium text-[#2f4bff] hover:underline cursor-pointer"
              >
                {selectedPages.size === pageCount ? 'Deselect All' : 'Select All'}
              </button>
            </div>

            <button
              onClick={() => setShowDocPreview(!showDocPreview)}
              className="font-medium text-[#2f4bff] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{showDocPreview ? 'Hide Full Viewer' : 'Open Full Viewer'}</span>
            </button>
          </div>

          {showDocPreview && arrayBuffer && (
            <div className="animate-in fade-in duration-150">
              <React.Suspense fallback={<div className="h-64 rounded-2xl bg-white border border-[#dde1f0] animate-shimmer" />}>
                <PdfViewer
                  key={previewDocBuffer ? `rotated-${previewKey}` : 'original'}
                  data={previewDocBuffer || arrayBuffer}
                  title={`${file.name}${hasModifications ? ' (Rotated Preview)' : ''}`}
                />
              </React.Suspense>
            </div>
          )}

          {/* Grid of Interactive Page Thumbnails */}
          {isRenderingThumbs ? (
            <div className="py-20 text-center bg-white rounded-xl border border-[#dde1f0]">
              <div className="w-8 h-8 border-3 border-[#2f4bff] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-xs font-medium text-[#101936]">Rendering document page thumbnails...</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4">
              {Array.from({ length: pageCount }, (_, i) => i + 1).map((pageNum) => {
                const rawAngle = rotations[pageNum] || 0;
                const normalizedAngle = ((rawAngle % 360) + 360) % 360;
                const isSelected = selectedPages.has(pageNum);
                const thumb = thumbnails.find((t) => t.pageNum === pageNum);
                const width = thumb?.width || 595;
                const height = thumb?.height || 842;
                const pageAspect = width / height;

                // Frame aspect ratio: 1 / 1.25 = 0.8
                const Rbox = 0.8;
                const isRotated90or270 = Math.abs(rawAngle) % 180 !== 0;
                let scaleFactor = 1;
                if (isRotated90or270) {
                  if (pageAspect <= Rbox) {
                    scaleFactor = Rbox;
                  } else {
                    scaleFactor = Math.min(1, pageAspect, 1 / Rbox);
                  }
                }

                return (
                  <div
                    key={pageNum}
                    onClick={() => togglePageSelect(pageNum)}
                    className={`bg-white border rounded-xl p-2.5 flex flex-col justify-between shadow-2xs transition-all cursor-pointer select-none group ${
                      isSelected
                        ? 'border-[#2f4bff] ring-2 ring-[#2f4bff]/25 bg-[#f6f7fb]/30'
                        : normalizedAngle !== 0
                        ? 'border-[#2f4bff]/60 bg-[#f6f7fb]/15'
                        : 'border-[#dde1f0] hover:border-[#2f4bff]/40'
                    }`}
                  >
                    {/* Thumbnail Canvas Frame */}
                    <div className="relative aspect-[1/1.25] bg-[#f6f7fb] border border-[#dde1f0] rounded-xl overflow-hidden flex items-center justify-center p-2 mb-2 shadow-2xs">
                      {thumb?.dataUrl ? (
                        <div className="w-full h-full flex items-center justify-center pointer-events-none">
                          <img
                            src={thumb.dataUrl}
                            alt={`Page ${pageNum}`}
                            className="max-h-full max-w-full object-contain pointer-events-none shadow-xs border border-[#dde1f0]/80 rounded-[2px] bg-white select-none"
                            style={{
                              transform: `rotate(${rawAngle}deg) scale(${isRotated90or270 ? scaleFactor : 1})`,
                              transition: 'transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1)',
                              transformOrigin: 'center center',
                              willChange: 'transform',
                            }}
                          />
                        </div>
                      ) : thumb?.loading ? (
                        <div className="w-full h-full animate-shimmer rounded flex items-center justify-center">
                          <span className="text-[10px] font-mono text-[#56608a]">p. {pageNum}</span>
                        </div>
                      ) : (
                        <span className="text-xs font-mono text-[#56608a]">p. {pageNum}</span>
                      )}

                      {/* Header tags: page number + selection checkbox */}
                      <div className="absolute top-1.5 left-1.5 flex items-center gap-1.5 z-10">
                        <span className="px-1.5 py-0.5 rounded bg-[#101936]/80 text-white text-[10px] font-mono font-semibold">
                          p. {pageNum}
                        </span>
                        <div
                          onClick={(e) => { e.stopPropagation(); togglePageSelect(pageNum); }}
                          className={`w-4 h-4 rounded flex items-center justify-center transition-colors cursor-pointer ${
                            isSelected ? 'bg-[#2f4bff] text-white' : 'bg-white/90 text-[#56608a] border border-[#dde1f0]'
                          }`}
                        >
                          {isSelected ? <CheckSquare className="w-3 h-3" /> : <Square className="w-3 h-3" />}
                        </div>
                      </div>

                      {normalizedAngle !== 0 && (
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#2f4bff] text-white text-[10px] font-mono font-semibold shadow-xs z-10">
                          +{normalizedAngle}°
                        </span>
                      )}
                    </div>

                    {/* Rotation buttons */}
                    <div className="flex items-center justify-between pt-1 border-t border-[#dde1f0]">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); rotateSinglePage(pageNum, -90); }}
                        className="p-1 rounded text-[#56608a] hover:text-[#2f4bff] hover:bg-[#f6f7fb] transition-colors cursor-pointer"
                        title="Rotate -90° (Counter-clockwise)"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>

                      <span className="text-[11px] font-mono font-semibold text-[#101936]">
                        {normalizedAngle}°
                      </span>

                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); rotateSinglePage(pageNum, 90); }}
                        className="p-1 rounded text-[#56608a] hover:text-[#2f4bff] hover:bg-[#f6f7fb] transition-colors cursor-pointer"
                        title="Rotate +90° (Clockwise)"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Action Trigger */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#dde1f0]">
            <span className="text-xs text-[#56608a]">
              {hasModifications ? 'Modified pages ready to save.' : 'Select rotation degrees above to apply.'}
            </span>

            <button
              onClick={handleSave}
              disabled={isProcessing || !hasModifications}
              className="w-full sm:w-auto h-10 px-6 bg-[#101936] hover:bg-[#2f4bff] disabled:opacity-50 text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
            >
              {isProcessing ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Applying Rotation...</span>
                </>
              ) : (
                <>
                  <RotateCw className="w-4 h-4" />
                  <span>Save Rotated PDF</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Phase 3 SEO Content & Phase 4 Internal Linking */}
      <ToolSeoContent tool={toolData} onSelectTool={onSelectTool || (() => {})} />
    </div>
  );
}
