import { useState, useEffect, useRef } from 'react';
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
import { getSafePdfBytes, createPdfLoadingTask } from '../../lib/pdfjsConfig';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { PdfProcessingAnimation, DownloadReadyState, ErrorStateAnimation } from '../ui/LoadingAnimations';

import { ToolSeoContent } from '../ToolSeoContent';
import { TOOLS } from '../../data/toolsData';

interface PageThumbnail {
  pageNum: number;
  dataUrl: string | null;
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
    try {
      const buffer = await selectedFile.arrayBuffer();
      setArrayBuffer(buffer);

      const safeBytes = await getSafePdfBytes(buffer);
      const loadingTask = createPdfLoadingTask(safeBytes);
      pdfDoc = await loadingTask.promise;
      const count = pdfDoc.numPages;
      setPageCount(count);

      // Initialize skeleton placeholders immediately so the grid is interactive right away
      const initialPlaceholders: PageThumbnail[] = Array.from({ length: count }, (_, idx) => ({
        pageNum: idx + 1,
        dataUrl: null,
        loading: true,
      }));
      setThumbnails(initialPlaceholders);
      setIsRenderingThumbs(false);

      // Render thumbnails progressively without blocking the UI
      for (let i = 1; i <= count; i++) {
        if (!isMountedRef.current) break;
        try {
          const page = await pdfDoc.getPage(i);
          const viewport = page.getViewport({ scale: 0.3 });
          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvasContext: ctx, viewport }).promise;
            const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
            if (isMountedRef.current) {
              setThumbnails((prev) =>
                prev.map((item) =>
                  item.pageNum === i ? { ...item, dataUrl, loading: false } : item
                )
              );
            }
          }
          if (i % 3 === 0) {
            await new Promise<void>((r) => requestAnimationFrame(() => r()));
          }
        } catch {
          if (isMountedRef.current) {
            setThumbnails((prev) =>
              prev.map((item) =>
                item.pageNum === i ? { ...item, loading: false } : item
              )
            );
          }
        }
      }
    } catch (err: unknown) {
      console.error(err);
      setError('Could not open PDF file. Ensure it is not encrypted or corrupted.');
      setFile(null);
      setArrayBuffer(null);
      setIsRenderingThumbs(false);
    } finally {
      if (pdfDoc) {
        try {
          pdfDoc.destroy();
        } catch {}
      }
    }
  };

  const rotateSinglePage = (pageNum: number, delta: number) => {
    setRotations((prev) => {
      const current = prev[pageNum] || 0;
      const next = (current + delta + 360) % 360;
      return { ...prev, [pageNum]: next };
    });
  };

  const rotateAllPages = (delta: number) => {
    setRotations((prev) => {
      const updated: Record<number, number> = {};
      for (let i = 1; i <= pageCount; i++) {
        const current = prev[i] || 0;
        updated[i] = (current + delta + 360) % 360;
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
        updated[pageNum] = (current + delta + 360) % 360;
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
  };

  const handleSave = async () => {
    if (!arrayBuffer) return;
    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const result = await rotatePdfDocument(arrayBuffer, rotations);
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
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const hasModifications = Object.values(rotations).some((angle) => angle !== 0);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 animate-fade-in font-sans">
      {/* Breadcrumbs & Share */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#667085]">
          <a href="/" onClick={(e) => { e.preventDefault(); onNavigateHome(); }} className="hover:text-[#202938] transition-colors">Home</a>
          <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
          <a href="/tools" onClick={(e) => { e.preventDefault(); onNavigateTools(); }} className="hover:text-[#202938] transition-colors">All Tools</a>
          <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
          <span className="text-[#202938] font-medium" aria-current="page">Rotate PDF</span>
        </nav>

        <button
          onClick={handleCopyLink}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#DFE2DF] text-xs font-medium text-[#667085] hover:text-[#202938] hover:border-[#3867C8]/40 hover:bg-[#E8EDF5] transition-colors cursor-pointer shadow-2xs"
        >
          {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#16845B]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedUrl ? 'Link Copied' : 'Share Tool'}</span>
        </button>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#EDF3FF] border border-[#3867C8]/20 flex items-center justify-center text-[#3867C8] shrink-0">
            <RotateCw className="w-5 h-5 text-[#3867C8]" strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-[26px] sm:text-[32px] font-semibold text-[#202938] tracking-tight leading-tight">
              {toolData.h1 || 'Rotate PDF Online - Fix Upside Down Pages'}
            </h1>
            <p className="mt-1 text-sm text-[#667085] font-normal leading-relaxed">
              Rotate specific pages or entire documents permanently. Preview orientation with live thumbnails.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#DFE2DF] text-xs text-[#202938] shadow-2xs shrink-0 self-start sm:self-center">
          <ShieldCheck className="w-4 h-4 text-[#16845B]" strokeWidth={2} />
          <span className="font-medium">Local Browser Processing</span>
        </div>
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
              { label: 'Rotated Pages', value: Object.values(rotations).filter((a) => a !== 0).length },
            ]}
          />

          {/* Rotated Document Live Preview */}
          <div className="mt-6">
            <h3 className="text-sm font-semibold text-[#202938] mb-2.5 flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#3867C8]" strokeWidth={2} />
              <span>Preview Rotated Document</span>
            </h3>
            <PdfViewer data={outputBuffer} title={`${file.name} (Rotated)`} />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* File Bar & Batch Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-[#DFE2DF] shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#EDF3FF] border border-[#3867C8]/15 flex items-center justify-center text-[#3867C8] shrink-0">
                <FileCheck className="w-5 h-5 text-[#3867C8]" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#202938] truncate">
                  {file.name}
                </h3>
                <p className="text-xs text-[#667085] flex items-center gap-2 mt-0.5 font-mono">
                  <span className="tabular-nums font-medium">{formatBytes(file.size)}</span>
                  <span>·</span>
                  <span>{pageCount} total {pageCount === 1 ? 'page' : 'pages'}</span>
                </p>
              </div>
            </div>

            {/* Quick Batch Rotation Controls */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {selectedPages.size > 0 ? (
                <div className="flex items-center gap-1 bg-[#F0F1ED] p-1 rounded-lg border border-[#DFE2DF]">
                  <button
                    onClick={() => rotateSelectedPages(90)}
                    className="h-7 px-2.5 text-xs font-medium text-[#202938] hover:bg-white rounded transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <RotateCw className="w-3.5 h-3.5 text-[#3867C8]" />
                    <span>Rotate Selected ({selectedPages.size})</span>
                  </button>
                  <button
                    onClick={deselectAllPages}
                    className="h-7 px-2 text-xs font-medium text-[#667085] hover:text-[#202938] hover:bg-white rounded transition-colors cursor-pointer"
                  >
                    Deselect
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1 bg-[#F0F1ED] p-1 rounded-lg border border-[#DFE2DF]">
                  <button
                    onClick={() => rotateAllPages(90)}
                    className="h-7 px-2.5 text-xs font-medium text-[#202938] hover:bg-white rounded transition-colors cursor-pointer flex items-center gap-1"
                    title="Rotate all pages +90 degrees"
                  >
                    <RotateCw className="w-3.5 h-3.5 text-[#3867C8]" />
                    <span>All +90°</span>
                  </button>
                  <button
                    onClick={() => rotateAllPages(-90)}
                    className="h-7 px-2.5 text-xs font-medium text-[#202938] hover:bg-white rounded transition-colors cursor-pointer flex items-center gap-1"
                    title="Rotate all pages -90 degrees"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#3867C8]" />
                    <span>All -90°</span>
                  </button>
                  <button
                    onClick={() => rotateAllPages(180)}
                    className="h-7 px-2 text-xs font-medium text-[#202938] hover:bg-white rounded transition-colors cursor-pointer"
                    title="Rotate all pages 180 degrees"
                  >
                    180°
                  </button>
                </div>
              )}

              {hasModifications && (
                <button
                  onClick={resetAllRotations}
                  className="h-8 px-2.5 text-xs font-medium text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5] rounded-lg border border-[#DFE2DF] flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}

              <button
                onClick={handleReset}
                className="h-8 px-2.5 text-xs font-medium text-[#667085] hover:text-[#D64545] rounded-lg transition-colors cursor-pointer"
              >
                Change File
              </button>
            </div>
          </div>

          {/* Sub toolbar */}
          <div className="flex items-center justify-between text-xs text-[#667085] px-1">
            <div className="flex items-center gap-3">
              <span>Click rotate on any thumbnail card or select cards for batch rotation:</span>
              <button
                onClick={selectedPages.size === pageCount ? deselectAllPages : selectAllPages}
                className="font-medium text-[#3867C8] hover:underline cursor-pointer"
              >
                {selectedPages.size === pageCount ? 'Deselect All' : 'Select All'}
              </button>
            </div>

            <button
              onClick={() => setShowDocPreview(!showDocPreview)}
              className="font-medium text-[#3867C8] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{showDocPreview ? 'Hide Full Viewer' : 'Open Full Viewer'}</span>
            </button>
          </div>

          {showDocPreview && arrayBuffer && (
            <div className="animate-in fade-in duration-150">
              <PdfViewer data={arrayBuffer} title={file.name} />
            </div>
          )}

          {/* Grid of Interactive Page Thumbnails */}
          {isRenderingThumbs ? (
            <div className="py-20 text-center bg-white rounded-xl border border-[#DFE2DF]">
              <div className="w-8 h-8 border-3 border-[#3867C8] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-xs font-medium text-[#202938]">Rendering document page thumbnails...</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4">
              {Array.from({ length: pageCount }, (_, i) => i + 1).map((pageNum) => {
                const currentAngle = rotations[pageNum] || 0;
                const isSelected = selectedPages.has(pageNum);
                const thumb = thumbnails.find((t) => t.pageNum === pageNum);

                return (
                  <div
                    key={pageNum}
                    onClick={() => togglePageSelect(pageNum)}
                    className={`bg-white border rounded-xl p-2.5 flex flex-col justify-between shadow-2xs transition-all cursor-pointer select-none group ${
                      isSelected
                        ? 'border-[#3867C8] ring-2 ring-[#3867C8]/25 bg-[#EDF3FF]/30'
                        : currentAngle !== 0
                        ? 'border-[#3867C8]/60 bg-[#EDF3FF]/15'
                        : 'border-[#DFE2DF] hover:border-[#3867C8]/40'
                    }`}
                  >
                    {/* Thumbnail Canvas Frame */}
                    <div className="relative aspect-[1/1.3] bg-[#E7E9E7] border border-[#DFE2DF] rounded-lg overflow-hidden flex items-center justify-center p-1 mb-2 shadow-2xs">
                      {thumb?.dataUrl ? (
                        <img
                          src={thumb.dataUrl}
                          alt={`Page ${pageNum}`}
                          className="max-h-full max-w-full object-contain pointer-events-none transition-transform duration-200 animate-fade-in"
                          style={{ transform: `rotate(${currentAngle}deg)` }}
                        />
                      ) : thumb?.loading ? (
                        <div className="w-full h-full animate-shimmer rounded flex items-center justify-center">
                          <span className="text-[10px] font-mono text-[#69677D]">p. {pageNum}</span>
                        </div>
                      ) : (
                        <span className="text-xs font-mono text-[#667085]">p. {pageNum}</span>
                      )}

                      {/* Header tags: page number + selection checkbox */}
                      <div className="absolute top-1.5 left-1.5 flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-[#202938]/80 text-white text-[10px] font-mono font-semibold">
                          p. {pageNum}
                        </span>
                        <div
                          onClick={(e) => { e.stopPropagation(); togglePageSelect(pageNum); }}
                          className={`w-4 h-4 rounded flex items-center justify-center transition-colors ${
                            isSelected ? 'bg-[#3867C8] text-white' : 'bg-white/80 text-[#667085]'
                          }`}
                        >
                          {isSelected ? <CheckSquare className="w-3 h-3" /> : <Square className="w-3 h-3" />}
                        </div>
                      </div>

                      {currentAngle !== 0 && (
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#3867C8] text-white text-[10px] font-mono font-medium shadow-xs">
                          +{currentAngle}°
                        </span>
                      )}
                    </div>

                    {/* Rotation buttons */}
                    <div className="flex items-center justify-between pt-1 border-t border-[#DFE2DF]">
                      <button
                        onClick={(e) => { e.stopPropagation(); rotateSinglePage(pageNum, -90); }}
                        className="p-1 rounded text-[#667085] hover:text-[#3867C8] hover:bg-[#E8EDF5] transition-colors cursor-pointer"
                        title="Rotate -90° (Counter-clockwise)"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>

                      <span className="text-[11px] font-mono font-medium text-[#202938]">
                        {currentAngle}°
                      </span>

                      <button
                        onClick={(e) => { e.stopPropagation(); rotateSinglePage(pageNum, 90); }}
                        className="p-1 rounded text-[#667085] hover:text-[#3867C8] hover:bg-[#E8EDF5] transition-colors cursor-pointer"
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
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#DFE2DF]">
            <span className="text-xs text-[#667085]">
              {hasModifications ? 'Modified pages ready to save.' : 'Select rotation degrees above to apply.'}
            </span>

            <button
              onClick={handleSave}
              disabled={isProcessing || !hasModifications}
              className="w-full sm:w-auto h-10 px-6 bg-[#3867C8] hover:bg-[#2E57AD] disabled:opacity-50 text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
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
