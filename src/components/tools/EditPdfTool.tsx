import { useState, useEffect, useRef } from 'react';
import { 
  PenTool, 
  Type, 
  Square, 
  Highlighter, 
  RotateCcw, 
  Download, 
  Trash2, 
  Plus,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Move
} from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { applyEditsToPdf, EditAnnotation } from '../../services/editServices';
import { triggerDownload } from '../../lib/pdfUtils';
import { getSafePdfBytes, createPdfLoadingTask, cleanupPdfDocument } from '../../lib/pdfjsConfig';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';
import { useUniversalWorkspace } from '../workspace/UniversalToolWorkspace';

export function EditPdfTool() {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(workspace?.uploadedFile || null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(workspace?.uploadedBuffer || null);
  const [activeTool, setActiveTool] = useState<'text' | 'rectangle' | 'highlight'>('text');
  
  // Annotation properties
  const [textInput, setTextInput] = useState('Approved Note');
  const [fontSize, setFontSize] = useState(14);
  const [color, setColor] = useState('#101936');
  const [highlightColor, setHighlightColor] = useState('#FACC15');
  const [targetPage, setTargetPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  
  const [annotations, setAnnotations] = useState<EditAnnotation[]>([]);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Interactive page preview state
  const [pageImageUrl, setPageImageUrl] = useState<string | null>(null);
  const [pageSizePt, setPageSizePt] = useState<{ width: number; height: number }>({ width: 595.28, height: 841.89 });
  const [isRenderingPage, setIsRenderingPage] = useState(false);
  const pdfDocRef = useRef<any>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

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

  // Load PDF document for interactive page canvas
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
        console.warn('EditPdfTool preview warning:', e);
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
      console.warn('Failed to render page preview:', e);
    }
  };

  // Dragging annotations on the live page preview (Mouse & Touch)
  useEffect(() => {
    const updateDragPosition = (clientX: number, clientY: number) => {
      const drag = draggingRef.current;
      const container = previewContainerRef.current;
      if (!drag || !container) return;

      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dxPt = ((clientX - drag.startClientX) / rect.width) * pageSizePt.width;
      const dyPt = ((clientY - drag.startClientY) / rect.height) * pageSizePt.height;

      setAnnotations((prev) =>
        prev.map((a) => {
          if (a.id !== drag.id) return a;
          const nextX = Math.round(Math.max(8, Math.min(pageSizePt.width - 40, drag.origX + dxPt)));
          const nextY = Math.round(Math.max(8, Math.min(pageSizePt.height - 20, drag.origY - dyPt)));
          return { ...a, x: nextX, y: nextY };
        })
      );
    };

    const handleMouseMove = (e: MouseEvent) => {
      updateDragPosition(e.clientX, e.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!draggingRef.current || e.touches.length === 0) return;
      e.preventDefault();
      updateDragPosition(e.touches[0].clientX, e.touches[0].clientY);
    };

    const handleEnd = () => {
      draggingRef.current = null;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleEnd);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, [pageSizePt]);

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const f = files[0];
    setFile(f);
    setAnnotations([]);
    setSelectedAnnId(null);
    setOutputBuffer(null);
    try {
      const b = await f.arrayBuffer();
      setBuffer(b);
      workspace?.setUploadedPdf(f, b);
    } catch (e: any) {
      setError(e?.message || 'Failed to read PDF.');
    }
  };

  const addAnnotationAt = (customX?: number, customY?: number) => {
    const pageAnns = annotations.filter((a) => a.pageNumber === targetPage);
    if (activeTool === 'text') {
      if (!textInput.trim()) return;
      const newAnn: EditAnnotation = {
        id: `ann-${Date.now()}`,
        type: 'text',
        text: textInput,
        x: customX ?? 60,
        y: customY ?? Math.max(60, Math.round(pageSizePt.height - 100 - pageAnns.length * 28)),
        fontSize,
        color,
        pageNumber: targetPage,
      };
      setAnnotations((prev) => [...prev, newAnn]);
      setSelectedAnnId(newAnn.id);
    } else if (activeTool === 'rectangle') {
      const w = 180;
      const h = 56;
      const newAnn: EditAnnotation = {
        id: `ann-${Date.now()}`,
        type: 'rectangle',
        x: customX ?? 60,
        y: customY ?? Math.max(60, Math.round(pageSizePt.height - 180 - pageAnns.length * 30)),
        width: w,
        height: h,
        color,
        opacity: 1.0,
        pageNumber: targetPage,
      };
      setAnnotations((prev) => [...prev, newAnn]);
      setSelectedAnnId(newAnn.id);
    } else if (activeTool === 'highlight') {
      const w = 240;
      const h = 22;
      const newAnn: EditAnnotation = {
        id: `ann-${Date.now()}`,
        type: 'highlight',
        x: customX ?? 60,
        y: customY ?? Math.max(60, Math.round(pageSizePt.height - 140 - pageAnns.length * 28)),
        width: w,
        height: h,
        color: highlightColor,
        opacity: 0.45,
        pageNumber: targetPage,
      };
      setAnnotations((prev) => [...prev, newAnn]);
      setSelectedAnnId(newAnn.id);
    }
  };

  const handlePageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (draggingRef.current) return;
    const container = previewContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const clickXPt = Math.round(((e.clientX - rect.left) / rect.width) * pageSizePt.width);
    const clickYFromTopPt = ((e.clientY - rect.top) / rect.height) * pageSizePt.height;
    const pdfY = Math.round(Math.max(16, pageSizePt.height - clickYFromTopPt));

    addAnnotationAt(Math.max(12, Math.min(pageSizePt.width - 80, clickXPt)), pdfY);
  };

  const removeAnnotation = (id: string) => {
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    if (selectedAnnId === id) setSelectedAnnId(null);
  };

  const handleSaveEdits = async () => {
    if (!buffer || !file) return;
    if (annotations.length === 0) {
      setError('Please add at least one text, shape, or highlight annotation.');
      return;
    }
    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const out = await applyEditsToPdf(buffer, annotations);
      setOutputBuffer(out);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to apply edits to PDF.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setBuffer(null);
    setAnnotations([]);
    setSelectedAnnId(null);
    setOutputBuffer(null);
    setError(null);
    workspace?.setUploadedPdf(null, null);
  };

  if (!file || !buffer) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        label="Select PDF to Edit"
        sublabel="or drop your document to add text notes, shapes, highlights and stamps"
        helperText="In-browser client vector annotation"
      />
    );
  }

  if (isProcessing) {
    return <ProcessingStatus statusMessage="Burning annotations into PDF document streams..." />;
  }

  if (outputBuffer) {
    return (
      <div className="space-y-6 animate-fade-in font-sans">
        <DownloadCard
          fileName={`edited-${file.name}`}
          fileSize={outputBuffer.byteLength}
          originalSize={buffer.byteLength}
          onDownload={() => triggerDownload(outputBuffer, `edited-${file.name}`)}
          onReset={handleReset}
          downloadLabel="Download Edited PDF"
          customDetails={[
            { label: 'Annotations Applied', value: annotations.length },
            { label: 'Total Pages', value: `${pageCount} ${pageCount === 1 ? 'Page' : 'Pages'}` }
          ]}
        />

        <div className="bg-white border border-[#dde1f0] rounded-xl p-4 shadow-2xs">
          <h3 className="text-xs uppercase tracking-wider font-semibold text-[#56608a] mb-3 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-[#2f4bff]" />
            <span>Edited PDF Preview</span>
          </h3>
          <PdfViewer data={outputBuffer} title={`edited-${file.name}`} />
        </div>
      </div>
    );
  }

  const currentPageAnnotations = annotations.filter((a) => a.pageNumber === targetPage);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-sans">
      {/* Left: Interactive Live Annotation Preview Canvas */}
      <div className="lg:col-span-7">
        <div className="bg-white border border-[#dde1f0] rounded-xl p-4 shadow-2xs space-y-3">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#dde1f0]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#101936] flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[#2f4bff]" />
                <span>Interactive Page Canvas</span>
              </span>
              <span className="text-[11px] text-[#56608a] bg-[#f6f7fb] px-2 py-0.5 rounded-md border border-[#dde1f0]">
                Click anywhere on page to place · Drag to reposition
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

          {/* Interactive Page Container */}
          <div className="bg-[#f6f7fb] rounded-xl p-3 sm:p-4 border border-[#dde1f0] flex items-center justify-center overflow-auto">
            <div
              ref={previewContainerRef}
              onClick={handlePageClick}
              className="relative w-full max-w-[540px] bg-white shadow-sm border border-[#dde1f0] select-none cursor-crosshair overflow-hidden"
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
                      <div className="w-6 h-6 border-2 border-[#2f4bff] border-t-transparent rounded-full animate-spin mb-2" />
                      <span>Rendering page {targetPage}...</span>
                    </>
                  ) : (
                    <span>Page {targetPage}</span>
                  )}
                </div>
              )}

              {/* Live Annotation Overlays */}
              {currentPageAnnotations.map((ann) => {
                const isSelected = selectedAnnId === ann.id;
                const leftPct = (ann.x / pageSizePt.width) * 100;

                if (ann.type === 'text') {
                  const topPt = Math.max(0, pageSizePt.height - ann.y - ann.fontSize);
                  const topPct = (topPt / pageSizePt.height) * 100;
                  return (
                    <div
                      key={ann.id}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setSelectedAnnId(ann.id);
                        draggingRef.current = {
                          id: ann.id,
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          origX: ann.x,
                          origY: ann.y,
                        };
                      }}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        if (e.touches.length === 0) return;
                        setSelectedAnnId(ann.id);
                        draggingRef.current = {
                          id: ann.id,
                          startClientX: e.touches[0].clientX,
                          startClientY: e.touches[0].clientY,
                          origX: ann.x,
                          origY: ann.y,
                        };
                      }}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        left: `${leftPct}%`,
                        top: `${topPct}%`,
                        color: ann.color,
                        fontSize: `${Math.max(10, Math.round(ann.fontSize * 0.9))}px`,
                      }}
                      className={`absolute px-1.5 py-0.5 rounded cursor-move touch-none whitespace-nowrap font-sans font-medium flex items-center gap-1 transition-shadow ${
                        isSelected
                          ? 'ring-2 ring-[#2f4bff] bg-white/90 shadow-xs'
                          : 'hover:ring-1 hover:ring-[#2f4bff]/60 bg-white/60'
                      }`}
                      title="Drag to move text annotation"
                    >
                      <Move className="w-2.5 h-2.5 text-[#2f4bff] opacity-70 shrink-0" />
                      <span>{ann.text}</span>
                    </div>
                  );
                }

                const topPt = Math.max(0, pageSizePt.height - (ann.y + ann.height));
                const topPct = (topPt / pageSizePt.height) * 100;
                const widthPct = (ann.width / pageSizePt.width) * 100;
                const heightPct = (ann.height / pageSizePt.height) * 100;

                return (
                  <div
                    key={ann.id}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setSelectedAnnId(ann.id);
                      draggingRef.current = {
                        id: ann.id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origX: ann.x,
                        origY: ann.y,
                      };
                    }}
                    onTouchStart={(e) => {
                      e.stopPropagation();
                      if (e.touches.length === 0) return;
                      setSelectedAnnId(ann.id);
                      draggingRef.current = {
                        id: ann.id,
                        startClientX: e.touches[0].clientX,
                        startClientY: e.touches[0].clientY,
                        origX: ann.x,
                        origY: ann.y,
                      };
                    }}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      width: `${widthPct}%`,
                      height: `${heightPct}%`,
                      backgroundColor: ann.type === 'highlight' ? ann.color : 'transparent',
                      opacity: ann.type === 'highlight' ? ann.opacity : 1,
                      borderColor: ann.type === 'rectangle' ? ann.color : undefined,
                      borderWidth: ann.type === 'rectangle' ? '2px' : undefined,
                      borderStyle: ann.type === 'rectangle' ? 'solid' : undefined,
                    }}
                    className={`absolute cursor-move touch-none rounded-xs ${
                      isSelected ? 'ring-2 ring-[#2f4bff]' : 'hover:ring-1 hover:ring-[#2f4bff]/60'
                    }`}
                    title="Drag to reposition annotation"
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Annotation Editor Panel */}
      <div className="lg:col-span-5 bg-white border border-[#dde1f0] rounded-xl p-5 space-y-4 shadow-2xs">
        <div>
          <h3 className="text-sm font-semibold text-[#101936] flex items-center gap-2">
            <PenTool className="w-4 h-4 text-[#2f4bff]" />
            <span>PDF Annotation Tools</span>
          </h3>
          <p className="text-xs text-[#56608a] mt-0.5">
            Select a tool below, then click directly on the PDF preview (or click Add) and drag to position.
          </p>
        </div>

        {/* Tool selector */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTool('text')}
            className={`py-2 px-2 rounded-lg border flex flex-col items-center gap-1 text-xs font-medium cursor-pointer transition-all ${
              activeTool === 'text'
                ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] font-semibold'
                : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            <span>Add Text</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTool('highlight')}
            className={`py-2 px-2 rounded-lg border flex flex-col items-center gap-1 text-xs font-medium cursor-pointer transition-all ${
              activeTool === 'highlight'
                ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] font-semibold'
                : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]'
            }`}
          >
            <Highlighter className="w-3.5 h-3.5" />
            <span>Highlight</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTool('rectangle')}
            className={`py-2 px-2 rounded-lg border flex flex-col items-center gap-1 text-xs font-medium cursor-pointer transition-all ${
              activeTool === 'rectangle'
                ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] font-semibold'
                : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]'
            }`}
          >
            <Square className="w-3.5 h-3.5" />
            <span>Rectangle</span>
          </button>
        </div>

        {/* Tool specific options */}
        {activeTool === 'text' && (
          <div className="space-y-2.5 p-3.5 bg-[#f6f7fb] rounded-lg border border-[#dde1f0]">
            <div>
              <label className="text-xs font-semibold text-[#101936] block mb-1">
                Text Content
              </label>
              <input
                type="text"
                value={textInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setTextInput(val);
                  if (selectedAnnId) {
                    setAnnotations((prev) =>
                      prev.map((a) => (a.id === selectedAnnId && a.type === 'text' ? { ...a, text: val } : a))
                    );
                  }
                }}
                className="w-full h-9 px-3 bg-white border border-[#dde1f0] rounded-lg text-xs font-medium text-[#101936] outline-none focus:border-[#2f4bff]"
                placeholder="Enter text to stamp on page..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[#56608a] block mb-1">Font Size ({fontSize}pt)</label>
                <input
                  type="range"
                  min="8"
                  max="36"
                  value={fontSize}
                  onChange={(e) => {
                    const sz = Number(e.target.value);
                    setFontSize(sz);
                    if (selectedAnnId) {
                      setAnnotations((prev) =>
                        prev.map((a) => (a.id === selectedAnnId && a.type === 'text' ? { ...a, fontSize: sz } : a))
                      );
                    }
                  }}
                  className="w-full accent-[#2f4bff] cursor-pointer"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[#56608a] block mb-1">Text Color</label>
                <div className="flex gap-1.5 pt-0.5">
                  {['#101936', '#2f4bff', '#DC2626', '#059669'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setColor(c);
                        if (selectedAnnId) {
                          setAnnotations((prev) =>
                            prev.map((a) => (a.id === selectedAnnId && a.type === 'text' ? { ...a, color: c } : a))
                          );
                        }
                      }}
                      className={`w-5 h-5 rounded-full border-2 cursor-pointer ${color === c ? 'border-[#2f4bff] ring-1 ring-[#2f4bff]' : 'border-transparent'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTool === 'highlight' && (
          <div className="p-3.5 bg-[#f6f7fb] rounded-lg border border-[#dde1f0]">
            <label className="text-xs font-semibold text-[#101936] block mb-2">Highlighter Color</label>
            <div className="flex gap-2">
              {[
                { name: 'Yellow', color: '#FACC15' },
                { name: 'Green', color: '#4ADE80' },
                { name: 'Cyan', color: '#38BDF8' },
                { name: 'Pink', color: '#F472B6' },
              ].map((hl) => (
                <button
                  key={hl.name}
                  type="button"
                  onClick={() => setHighlightColor(hl.color)}
                  className={`flex-1 py-1 px-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                    highlightColor === hl.color ? 'ring-1 ring-[#2f4bff] border-[#2f4bff] font-semibold' : 'border-[#dde1f0] bg-white'
                  }`}
                  style={{ backgroundColor: `${hl.color}35`, color: '#101936' }}
                >
                  {hl.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTool === 'rectangle' && (
          <div className="p-3.5 bg-[#f6f7fb] rounded-lg border border-[#dde1f0]">
            <label className="text-xs font-semibold text-[#101936] block mb-2">Border Color</label>
            <div className="flex gap-2">
              {['#101936', '#2f4bff', '#DC2626', '#059669'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`flex-1 py-1.5 rounded-lg border cursor-pointer flex items-center justify-center gap-1 ${color === c ? 'border-[#2f4bff] bg-white' : 'border-[#dde1f0]'}`}
                >
                  <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: c }} />
                </button>
              ))}
            </div>
          </div>
        )}

        <button
          onClick={() => addAnnotationAt()}
          className="w-full h-9 bg-[#f6f7fb] hover:bg-[#2f4bff] text-[#2f4bff] hover:text-white font-medium text-xs rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add {activeTool === 'text' ? 'Text Box' : activeTool === 'highlight' ? 'Highlight Bar' : 'Rectangle'} to Page {targetPage}</span>
        </button>

        {/* Applied annotations list */}
        {annotations.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-[#101936] mb-1.5 flex items-center justify-between">
              <span>Applied Elements ({annotations.length})</span>
              <button onClick={() => { setAnnotations([]); setSelectedAnnId(null); }} className="text-red-600 hover:underline font-normal text-xs cursor-pointer">
                Clear all
              </button>
            </h4>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {annotations.map((ann) => (
                <div
                  key={ann.id}
                  onClick={() => {
                    setSelectedAnnId(ann.id);
                    setTargetPage(ann.pageNumber);
                  }}
                  className={`flex items-center justify-between p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                    selectedAnnId === ann.id
                      ? 'bg-[#f6f7fb] border-[#2f4bff]'
                      : 'bg-[#f6f7fb] border-[#dde1f0] hover:bg-white'
                  }`}
                >
                  <span className="font-medium text-[#101936] truncate max-w-[210px]">
                    p.{ann.pageNumber} · {ann.type === 'text' ? `"${ann.text}"` : ann.type === 'highlight' ? 'Highlight Bar' : 'Rectangle'} ({ann.x}, {ann.y})
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeAnnotation(ann.id);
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
          onClick={handleSaveEdits}
          className="w-full h-10 bg-[#101936] hover:bg-[#2f4bff] text-white font-medium text-xs rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-xs"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Save Changes & Export PDF</span>
        </button>
      </div>
    </div>
  );
}
