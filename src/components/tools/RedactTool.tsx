import { useState, useEffect, useRef } from 'react';
import { Square, ShieldAlert, Download, RotateCcw, Plus, Trash2, Check, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { redactPdfDocument } from '../../services/editServices';
import { triggerDownload } from '../../lib/pdfUtils';
import { getSafePdfBytes, createPdfLoadingTask, cleanupPdfDocument } from '../../lib/pdfjsConfig';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';
import { useUniversalWorkspace } from '../workspace/UniversalToolWorkspace';

interface RedactionItem {
  id: string;
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
}

export function RedactTool() {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(workspace?.uploadedFile || null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(workspace?.uploadedBuffer || null);
  const [redactions, setRedactions] = useState<RedactionItem[]>([]);
  
  // New redaction parameters
  const [targetPage, setTargetPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [posX, setPosX] = useState(80);
  const [posY, setPosY] = useState(650);
  const [boxWidth, setBoxWidth] = useState(200);
  const [boxHeight, setBoxHeight] = useState(24);
  const [label, setLabel] = useState('[REDACTED]');

  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Interactive page preview state
  const [pageImageUrl, setPageImageUrl] = useState<string | null>(null);
  const [pageSizePt, setPageSizePt] = useState<{ width: number; height: number }>({ width: 595.28, height: 841.89 });
  const [isRenderingPage, setIsRenderingPage] = useState(false);
  const [dragDrawRect, setDragDrawRect] = useState<{
    startXPt: number;
    startYTopPt: number;
    curXPt: number;
    curYTopPt: number;
  } | null>(null);
  const pdfDocRef = useRef<any>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  // Suppress UniversalToolWorkspace's redundant top DocumentPreview
  useEffect(() => {
    workspace?.setShowPreview(false);
    return () => {
      workspace?.setShowPreview(true);
      if (pdfDocRef.current) {
        cleanupPdfDocument(pdfDocRef.current);
        pdfDocRef.current = null;
      }
    };
  }, [workspace]);

  useEffect(() => {
    if (workspace?.uploadedFile && workspace?.uploadedBuffer && !file) {
      setFile(workspace.uploadedFile);
      setBuffer(workspace.uploadedBuffer);
    }
  }, [workspace?.uploadedFile, workspace?.uploadedBuffer, file]);

  // Load PDF document for interactive redaction canvas
  useEffect(() => {
    let cancelled = false;
    if (!buffer) {
      if (pdfDocRef.current) {
        cleanupPdfDocument(pdfDocRef.current);
        pdfDocRef.current = null;
      }
      setPageImageUrl(null);
      return;
    }

    (async () => {
      try {
        setIsRenderingPage(true);
        const safeBytes = await getSafePdfBytes(buffer);
        const task = createPdfLoadingTask(safeBytes);
        const doc = await task.promise;
        if (cancelled) {
          cleanupPdfDocument(doc);
          return;
        }
        if (pdfDocRef.current) {
          cleanupPdfDocument(pdfDocRef.current);
        }
        pdfDocRef.current = doc;
        setPageCount(doc.numPages);
        setTargetPage(1);
        await renderPageCanvas(doc, 1, () => cancelled);
      } catch (e) {
        console.warn('RedactTool preview warning:', e);
      } finally {
        if (!cancelled) setIsRenderingPage(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [buffer]);

  // Re-render page when targetPage changes
  useEffect(() => {
    let cancelled = false;
    if (!pdfDocRef.current || !buffer) return;
    (async () => {
      setIsRenderingPage(true);
      await renderPageCanvas(pdfDocRef.current, targetPage, () => cancelled);
      if (!cancelled) setIsRenderingPage(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [targetPage]);

  const renderPageCanvas = async (doc: any, pageNum: number, isCancelled: () => boolean) => {
    try {
      const safePage = Math.max(1, Math.min(doc.numPages, pageNum));
      const page = await doc.getPage(safePage);
      if (isCancelled()) return;
      const baseVp = page.getViewport({ scale: 1.0 });
      const scale = 1.5;
      const scaledVp = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(scaledVp.width);
      canvas.height = Math.floor(scaledVp.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: scaledVp }).promise;
      if (isCancelled()) return;

      setPageSizePt({ width: baseVp.width, height: baseVp.height });
      setPageImageUrl(canvas.toDataURL('image/jpeg', 0.9));
    } catch (e) {
      console.warn('Failed to render redaction page preview:', e);
    }
  };

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const f = files[0];
    setFile(f);
    setRedactions([]);
    setOutputBuffer(null);
    try {
      const b = await f.arrayBuffer();
      setBuffer(b);
      workspace?.setUploadedPdf(f, b);
    } catch (e: any) {
      setError(e?.message || 'Failed to read file.');
    }
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const container = previewContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const xPt = ((e.clientX - rect.left) / rect.width) * pageSizePt.width;
    const yTopPt = ((e.clientY - rect.top) / rect.height) * pageSizePt.height;

    setDragDrawRect({
      startXPt: xPt,
      startYTopPt: yTopPt,
      curXPt: xPt,
      curYTopPt: yTopPt,
    });
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragDrawRect) return;
    const container = previewContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const xPt = Math.max(0, Math.min(pageSizePt.width, ((e.clientX - rect.left) / rect.width) * pageSizePt.width));
    const yTopPt = Math.max(0, Math.min(pageSizePt.height, ((e.clientY - rect.top) / rect.height) * pageSizePt.height));

    setDragDrawRect((prev) => (prev ? { ...prev, curXPt: xPt, curYTopPt: yTopPt } : null));
  };

  const handleCanvasTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const container = previewContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const touch = e.touches[0];
    const xPt = ((touch.clientX - rect.left) / rect.width) * pageSizePt.width;
    const yTopPt = ((touch.clientY - rect.top) / rect.height) * pageSizePt.height;

    setDragDrawRect({
      startXPt: xPt,
      startYTopPt: yTopPt,
      curXPt: xPt,
      curYTopPt: yTopPt,
    });
  };

  const handleCanvasTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!dragDrawRect || e.touches.length !== 1) return;
    const container = previewContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const touch = e.touches[0];
    const xPt = Math.max(0, Math.min(pageSizePt.width, ((touch.clientX - rect.left) / rect.width) * pageSizePt.width));
    const yTopPt = Math.max(0, Math.min(pageSizePt.height, ((touch.clientY - rect.top) / rect.height) * pageSizePt.height));

    setDragDrawRect((prev) => (prev ? { ...prev, curXPt: xPt, curYTopPt: yTopPt } : null));
  };

  const handleCanvasMouseUp = () => {
    if (!dragDrawRect) return;
    const minX = Math.min(dragDrawRect.startXPt, dragDrawRect.curXPt);
    const maxX = Math.max(dragDrawRect.startXPt, dragDrawRect.curXPt);
    const minYTop = Math.min(dragDrawRect.startYTopPt, dragDrawRect.curYTopPt);
    const maxYTop = Math.max(dragDrawRect.startYTopPt, dragDrawRect.curYTopPt);

    const drawnW = Math.round(maxX - minX);
    const drawnH = Math.round(maxYTop - minYTop);

    if (drawnW >= 12 && drawnH >= 8) {
      // User dragged a box: update sliders and automatically add redaction box
      const x = Math.round(minX);
      const y = Math.round(Math.max(0, pageSizePt.height - (minYTop + drawnH)));
      setPosX(x);
      setPosY(y);
      setBoxWidth(drawnW);
      setBoxHeight(drawnH);

      const newItem: RedactionItem = {
        id: `red-${Date.now()}`,
        pageNumber: targetPage,
        x,
        y,
        width: drawnW,
        height: drawnH,
        label,
      };
      setRedactions((prev) => [...prev, newItem]);
    } else {
      // Simple click: move the draft redaction box to clicked position
      const x = Math.round(Math.max(10, Math.min(pageSizePt.width - boxWidth, minX)));
      const y = Math.round(Math.max(10, Math.min(pageSizePt.height - boxHeight, pageSizePt.height - minYTop - boxHeight / 2)));
      setPosX(x);
      setPosY(y);
    }

    setDragDrawRect(null);
  };

  const handleAddRedaction = () => {
    const newItem: RedactionItem = {
      id: `red-${Date.now()}`,
      pageNumber: targetPage,
      x: posX,
      y: posY,
      width: boxWidth,
      height: boxHeight,
      label,
    };
    setRedactions([...redactions, newItem]);
    setPosY((prev) => Math.max(50, prev - 35));
  };

  const removeRedaction = (id: string) => {
    setRedactions(redactions.filter((r) => r.id !== id));
  };

  const handleApplyRedactions = async () => {
    if (!buffer || !file) return;
    if (redactions.length === 0) {
      setError('Please add at least one redaction box.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const out = await redactPdfDocument(buffer, redactions);
      setOutputBuffer(out);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to redact PDF.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setBuffer(null);
    setRedactions([]);
    setOutputBuffer(null);
    setError(null);
    workspace?.setUploadedPdf(null, null);
  };

  if (!file || !buffer) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        label="Select PDF to Redact"
        sublabel="or drop your document to permanently sanitize and remove sensitive data"
        helperText="True vector sanitization · Client-side processing"
      />
    );
  }

  if (isProcessing) {
    return <ProcessingStatus statusMessage="Sanitizing document stream and burning solid redactions..." />;
  }

  if (outputBuffer) {
    return (
      <div className="space-y-6 animate-fade-in font-sans">
        <DownloadCard
          fileName={`redacted-${file.name}`}
          fileSize={outputBuffer.byteLength}
          originalSize={buffer.byteLength}
          onDownload={() => triggerDownload(outputBuffer, `redacted-${file.name}`)}
          onReset={handleReset}
          downloadLabel="Download Redacted PDF"
          successMessage="Sensitive content has been permanently removed and sanitized."
          customDetails={[
            { label: 'Redacted Elements', value: redactions.length },
            { label: 'Sanitization', value: 'Permanent & Irreversible' }
          ]}
        />

        <div className="bg-white border border-[#dde1f0] rounded-xl p-4 shadow-2xs">
          <h3 className="text-xs uppercase tracking-wider font-semibold text-[#56608a] mb-3 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-[#2f4bff]" />
            <span>Sanitized Redacted PDF Preview</span>
          </h3>
          <PdfViewer data={outputBuffer} title={`redacted-${file.name}`} />
        </div>
      </div>
    );
  }

  const currentPageRedactions = redactions.filter((r) => r.pageNumber === targetPage);

  // Draft box top-left percentage on page
  const draftTopPt = Math.max(0, pageSizePt.height - (posY + boxHeight));
  const draftLeftPct = (posX / pageSizePt.width) * 100;
  const draftTopPct = (draftTopPt / pageSizePt.height) * 100;
  const draftWidthPct = (boxWidth / pageSizePt.width) * 100;
  const draftHeightPct = (boxHeight / pageSizePt.height) * 100;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-sans">
      {/* Left: Interactive Redaction Page Preview */}
      <div className="lg:col-span-7">
        <div className="bg-white border border-[#dde1f0] rounded-xl p-4 shadow-2xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#dde1f0]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#101936] flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-red-600" />
                <span>Interactive Redaction Canvas</span>
              </span>
              <span className="text-[11px] text-[#56608a] bg-[#f6f7fb] px-2 py-0.5 rounded-md border border-[#dde1f0]">
                Click & drag over sensitive text to draw redaction box
              </span>
            </div>

            {pageCount > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTargetPage((p) => Math.max(1, p - 1))}
                  disabled={targetPage <= 1}
                  className="w-7 h-7 rounded-lg border border-[#dde1f0] bg-[#f6f7fb] hover:bg-[#f6f7fb] disabled:opacity-40 flex items-center justify-center text-[#101936] cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-mono font-medium text-[#101936] px-1.5">
                  Page {targetPage} / {pageCount}
                </span>
                <button
                  type="button"
                  onClick={() => setTargetPage((p) => Math.min(pageCount, p + 1))}
                  disabled={targetPage >= pageCount}
                  className="w-7 h-7 rounded-lg border border-[#dde1f0] bg-[#f6f7fb] hover:bg-[#f6f7fb] disabled:opacity-40 flex items-center justify-center text-[#101936] cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="bg-[#f6f7fb] rounded-xl p-3 sm:p-4 border border-[#dde1f0] flex items-center justify-center overflow-auto">
            <div
              ref={previewContainerRef}
              onMouseDown={handleCanvasMouseDown}
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
              onMouseLeave={handleCanvasMouseUp}
              onTouchStart={handleCanvasTouchStart}
              onTouchMove={handleCanvasTouchMove}
              onTouchEnd={handleCanvasMouseUp}
              className="relative w-full max-w-[540px] bg-white shadow-sm border border-[#dde1f0] select-none touch-none cursor-crosshair overflow-hidden"
              style={{ aspectRatio: `${pageSizePt.width} / ${pageSizePt.height}` }}
            >
              {pageImageUrl ? (
                <img
                  src={pageImageUrl}
                  alt={`Page ${targetPage}`}
                  className="w-full h-full object-contain pointer-events-none select-none"
                />
              ) : (
                <div className="w-full h-full min-h-[420px] flex flex-col items-center justify-center text-xs text-[#56608a]">
                  {isRenderingPage ? (
                    <>
                      <div className="w-6 h-6 border-2 border-red-600 border-t-transparent rounded-full animate-spin mb-2" />
                      <span>Rendering page {targetPage}...</span>
                    </>
                  ) : (
                    <span>Page {targetPage}</span>
                  )}
                </div>
              )}

              {/* Draft / Slider Position Preview Box (Dashed Red) */}
              {!dragDrawRect && (
                <div
                  style={{
                    left: `${draftLeftPct}%`,
                    top: `${draftTopPct}%`,
                    width: `${draftWidthPct}%`,
                    height: `${draftHeightPct}%`,
                  }}
                  className="absolute border-2 border-dashed border-red-500 bg-red-600/20 pointer-events-none flex items-center justify-center overflow-hidden"
                >
                  <span className="text-[9px] font-mono font-bold text-red-900 truncate px-1">
                    {label || 'DRAFT'}
                  </span>
                </div>
              )}

              {/* Active Drag-to-Draw Box */}
              {dragDrawRect && (
                <div
                  style={{
                    left: `${(Math.min(dragDrawRect.startXPt, dragDrawRect.curXPt) / pageSizePt.width) * 100}%`,
                    top: `${(Math.min(dragDrawRect.startYTopPt, dragDrawRect.curYTopPt) / pageSizePt.height) * 100}%`,
                    width: `${(Math.abs(dragDrawRect.curXPt - dragDrawRect.startXPt) / pageSizePt.width) * 100}%`,
                    height: `${(Math.abs(dragDrawRect.curYTopPt - dragDrawRect.startYTopPt) / pageSizePt.height) * 100}%`,
                  }}
                  className="absolute border-2 border-red-600 bg-black/75 pointer-events-none flex items-center justify-center"
                >
                  <span className="text-[9px] font-mono font-bold text-white truncate px-1">
                    {label || '[REDACTED]'}
                  </span>
                </div>
              )}

              {/* Committed Redaction Boxes on Current Page */}
              {currentPageRedactions.map((red) => {
                const topPt = Math.max(0, pageSizePt.height - (red.y + red.height));
                return (
                  <div
                    key={red.id}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    style={{
                      left: `${(red.x / pageSizePt.width) * 100}%`,
                      top: `${(topPt / pageSizePt.height) * 100}%`,
                      width: `${(red.width / pageSizePt.width) * 100}%`,
                      height: `${(red.height / pageSizePt.height) * 100}%`,
                    }}
                    className="group absolute bg-black border border-red-500 flex items-center justify-center overflow-hidden shadow-xs"
                    title="Committed redaction box"
                  >
                    <span className="text-[9px] font-mono font-bold text-white truncate px-1 pointer-events-none">
                      {red.label || '[REDACTED]'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeRedaction(red.id);
                      }}
                      className="absolute top-0 right-0 bg-red-600 text-white p-0.5 opacity-0 max-sm:opacity-100 group-hover:opacity-100 transition-opacity cursor-pointer"
                      title="Remove redaction box"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Redaction Controls */}
      <div className="lg:col-span-5 bg-white border border-[#dde1f0] rounded-xl p-5 space-y-5 shadow-2xs">
        <div>
          <h3 className="text-base font-semibold text-[#101936] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-600" />
            <span>Permanent PDF Redaction</span>
          </h3>
          <p className="text-xs text-[#56608a] mt-0.5">
            Drag directly across sensitive text on the page preview, or fine-tune coordinates below.
          </p>
        </div>

        {/* Position & Size */}
        <div className="p-4 rounded-xl bg-[#f6f7fb] border border-[#dde1f0] space-y-3">
          <h4 className="text-xs font-semibold text-[#101936]">
            Configure Redaction Box (Page {targetPage})
          </h4>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-[#56608a] block mb-1">X Coordinate ({posX}pt)</label>
              <input
                type="range"
                min="10"
                max={Math.round(Math.max(400, pageSizePt.width - 30))}
                value={posX}
                onChange={(e) => setPosX(Number(e.target.value))}
                className="w-full accent-[#2f4bff]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#56608a] block mb-1">Y Coordinate ({posY}pt)</label>
              <input
                type="range"
                min="10"
                max={Math.round(Math.max(750, pageSizePt.height - 20))}
                value={posY}
                onChange={(e) => setPosY(Number(e.target.value))}
                className="w-full accent-[#2f4bff]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#56608a] block mb-1">Width ({boxWidth}pt)</label>
              <input
                type="range"
                min="20"
                max="500"
                value={boxWidth}
                onChange={(e) => setBoxWidth(Number(e.target.value))}
                className="w-full accent-[#2f4bff]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#56608a] block mb-1">Height ({boxHeight}pt)</label>
              <input
                type="range"
                min="10"
                max="200"
                value={boxHeight}
                onChange={(e) => setBoxHeight(Number(e.target.value))}
                className="w-full accent-[#2f4bff]"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] text-[#56608a] block mb-1">Redaction Label</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. [REDACTED] or leave blank for solid black"
              className="w-full h-8 px-3 bg-white border border-[#dde1f0] rounded-lg text-xs outline-none focus:border-[#2f4bff]"
            />
          </div>

          <button
            type="button"
            onClick={handleAddRedaction}
            className="w-full py-2 bg-white border border-[#dde1f0] hover:bg-[#f6f7fb] text-[#101936] font-medium text-xs rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-[#2f4bff]" />
            <span>Add Redaction Box</span>
          </button>
        </div>

        {/* Redaction entries list */}
        {redactions.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-[#101936] mb-2 flex items-center justify-between">
              <span>Marked Redactions ({redactions.length})</span>
              <button onClick={() => setRedactions([])} className="text-red-600 hover:underline font-normal text-[11px] cursor-pointer">
                Clear all
              </button>
            </h4>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {redactions.map((r, i) => (
                <div
                  key={r.id}
                  onClick={() => setTargetPage(r.pageNumber)}
                  className="flex items-center justify-between p-2 rounded-lg bg-[#f6f7fb] border border-[#dde1f0] text-xs cursor-pointer hover:bg-white transition-colors"
                >
                  <span className="font-mono text-[11px] text-[#101936]">
                    p.{r.pageNumber} · Box {i + 1}: {r.width}×{r.height}pt at ({r.x}, {r.y})
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeRedaction(r.id);
                    }}
                    className="text-[#56608a] hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <button
          onClick={handleApplyRedactions}
          className="w-full h-11 bg-red-600 hover:bg-red-700 text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
        >
          <Square className="w-4 h-4 fill-white" />
          <span>Apply Permanent Redactions</span>
        </button>
      </div>
    </div>
  );
}
