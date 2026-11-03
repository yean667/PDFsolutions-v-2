import { useState, useEffect, useRef, useCallback } from 'react';
import { 
  pdfjsLib, 
  CMAP_URL, 
  CMAP_PACKED, 
  getSafePdfBytes,
  cleanupPdfDocument 
} from '../lib/pdfjsConfig';
import { 
  ChevronLeft, 
  ChevronRight, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  RotateCw, 
  LayoutGrid, 
  FileText,
  AlertTriangle
} from 'lucide-react';

interface PdfViewerProps {
  data: ArrayBuffer | Uint8Array | Blob | File;
  title?: string;
  className?: string;
  initialPage?: number;
}

// Subcomponent to render real page thumbnails safely
function PdfThumbnailItem({
  pdfDoc,
  pageNum,
  isSelected,
  onClick,
}: {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNum: number;
  isSelected: boolean;
  onClick: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rendered, setRendered] = useState(false);
  const renderTaskRef = useRef<any>(null);

  useEffect(() => {
    let active = true;

    async function renderThumb() {
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (!active || !canvasRef.current) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: 0.28 * dpr });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx || !active) return;

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const task = page.render({
          canvasContext: ctx,
          viewport: viewport,
          canvas: canvas as unknown as HTMLCanvasElement,
        });
        renderTaskRef.current = task;
        await task.promise;

        if (active) setRendered(true);
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException') {
          // Thumbnail cancelled or failed
        }
      }
    }

    renderThumb();

    return () => {
      active = false;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
      }
    };
  }, [pdfDoc, pageNum]);

  return (
    <button
      onClick={onClick}
      className={`w-full p-1.5 rounded-lg text-left border transition-all duration-150 cursor-pointer ${
        isSelected
          ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] shadow-2xs ring-1 ring-[#3867C8]/30'
          : 'border-[#DFE2DF] bg-white text-[#667085] hover:border-[#3867C8]/40 hover:bg-[#E8EDF5]'
      }`}
    >
      <div className="aspect-[1/1.3] rounded bg-white border border-[#DFE2DF] flex items-center justify-center mb-1 overflow-hidden shadow-2xs">
        <canvas
          ref={canvasRef}
          className={`max-w-full max-h-full object-contain ${rendered ? 'block' : 'hidden'}`}
        />
        {!rendered && <span className="text-[10px] font-mono text-[#98A2B3]">p. {pageNum}</span>}
      </div>
      <span className="text-[11px] font-medium block text-center font-mono">
        p. {pageNum}
      </span>
    </button>
  );
}

export function PdfViewer({ data, title = 'Document Preview', className = '', initialPage = 1 }: PdfViewerProps) {
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(initialPage);
  const [scale, setScale] = useState<number>(1.0);
  const [rotation, setRotation] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showThumbnails, setShowThumbnails] = useState<boolean>(false);
  const [isPageRendering, setIsPageRendering] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<any>(null);
  const renderSeqRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);

  // Component unmount teardown
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
      }
      if (pdfDocRef.current) {
        cleanupPdfDocument(pdfDocRef.current);
        pdfDocRef.current = null;
      }
    };
  }, []);

  // Safe document loading pipeline
  useEffect(() => {
    let active = true;

    async function loadPdf() {
      setIsLoading(true);
      setLoadError(null);

      // Cancel any existing rendering operation before loading new document
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
          await renderTaskRef.current.promise.catch(() => {});
        } catch {}
        renderTaskRef.current = null;
      }

      // Destroy previous document proxy
      if (pdfDocRef.current) {
        cleanupPdfDocument(pdfDocRef.current);
        pdfDocRef.current = null;
      }

      try {
        // Guarantee safe, independent copy of binary data.
        // PDF.js worker transfer will NEVER detach the parent component's buffer!
        const safeData = await getSafePdfBytes(data);

        const loadingTask = pdfjsLib.getDocument({
          data: safeData,
          cMapUrl: CMAP_URL,
          cMapPacked: CMAP_PACKED,
        });

        const doc = await loadingTask.promise;

        if (!active || !isMountedRef.current) {
          cleanupPdfDocument(doc);
          return;
        }

        pdfDocRef.current = doc;
        setNumPages(doc.numPages);
        setCurrentPage((prev) => Math.min(Math.max(1, prev), doc.numPages));
        setIsLoading(false);
      } catch (err: any) {
        if (!active || !isMountedRef.current) return;
        console.error('Failed to load PDF document:', err);
        setLoadError(err?.message || 'Could not parse document data.');
        setIsLoading(false);
      }
    }

    loadPdf();

    return () => {
      active = false;
    };
  }, [data]);

  // Synchronized canvas page renderer: Prevents concurrent renders on the same canvas
  const renderCurrentPage = useCallback(async () => {
    if (!pdfDocRef.current || !canvasRef.current || !isMountedRef.current) return;

    const currentSeq = ++renderSeqRef.current;

    try {
      setIsPageRendering(true);

      // 1. If previous render task is active, cancel it AND wait for it to cleanly abort
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
          await renderTaskRef.current.promise.catch(() => {});
        } catch {}
        renderTaskRef.current = null;
      }

      // Check if a newer render request overtook while awaiting cancel
      if (currentSeq !== renderSeqRef.current || !isMountedRef.current) {
        return;
      }

      const page = await pdfDocRef.current.getPage(currentPage);
      if (currentSeq !== renderSeqRef.current || !canvasRef.current) return;

      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (!context) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      // High-resolution viewport directly scaled by device pixel ratio for ultra-crisp typography
      const viewport = page.getViewport({ scale: scale * dpr, rotation });

      // Physical canvas pixel buffer
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);

      // CSS display size (1x coordinates)
      canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
      canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

      // Fill pure white background
      context.fillStyle = '#FFFFFF';
      context.fillRect(0, 0, canvas.width, canvas.height);

      const renderContext = {
        canvasContext: context,
        viewport: viewport,
        canvas: canvas as unknown as HTMLCanvasElement,
      };

      const task = page.render(renderContext);
      renderTaskRef.current = task;
      await task.promise;

      if (currentSeq === renderSeqRef.current) {
        renderTaskRef.current = null;
      }
    } catch (err: any) {
      if (err?.name !== 'RenderingCancelledException') {
        console.error('Error rendering PDF page:', err);
      }
    } finally {
      if (currentSeq === renderSeqRef.current && isMountedRef.current) {
        setIsPageRendering(false);
      }
    }
  }, [currentPage, scale, rotation]);

  // Trigger render when ready
  useEffect(() => {
    if (!isLoading && pdfDocRef.current) {
      renderCurrentPage();
    }
  }, [isLoading, renderCurrentPage]);

  // Zoom handlers
  const handleZoomIn = () => setScale((prev) => Math.min(prev + 0.25, 3.0));
  const handleZoomOut = () => setScale((prev) => Math.max(prev - 0.25, 0.4));
  const handleResetZoom = () => setScale(1.0);
  const handleRotate = () => setRotation((prev) => (prev + 90) % 360);

  const handleFitWidth = () => {
    if (containerRef.current && pdfDocRef.current) {
      pdfDocRef.current.getPage(currentPage).then((page) => {
        const unscaledViewport = page.getViewport({ scale: 1.0, rotation });
        const availableWidth = containerRef.current!.clientWidth - (showThumbnails ? 160 : 64);
        if (unscaledViewport.width > 0 && availableWidth > 50) {
          const newScale = Math.max(0.4, Math.min(availableWidth / unscaledViewport.width, 2.5));
          setScale(parseFloat(newScale.toFixed(2)));
        }
      }).catch(() => {});
    }
  };

  // Page navigation
  const goToNextPage = () => setCurrentPage((p) => Math.min(p + 1, numPages));
  const goToPrevPage = () => setCurrentPage((p) => Math.max(p - 1, 1));

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        goToNextPage();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        goToPrevPage();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [numPages]);

  return (
    <div className={`flex flex-col bg-white border border-[#DFE2DF] rounded-xl overflow-hidden shadow-xs ${className}`}>
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#F0F1ED] border-b border-[#DFE2DF] text-xs select-none">
        
        {/* Left: Document Title & Page Count */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-md bg-[#EDF3FF] flex items-center justify-center shrink-0">
            <FileText className="w-3.5 h-3.5 text-[#3867C8]" strokeWidth={2} />
          </div>
          <span className="font-semibold text-[#202938] truncate max-w-[160px] sm:max-w-[240px]">
            {title}
          </span>
          <span className="text-[#98A2B3] hidden sm:inline">·</span>
          <span className="text-[#667085] font-mono tabular-nums whitespace-nowrap text-[11px]">
            {numPages > 0 ? `${numPages} ${numPages === 1 ? 'page' : 'pages'}` : 'Loading...'}
          </span>
        </div>

        {/* Center: Page Controls */}
        <div className="flex items-center gap-1 bg-white px-1.5 py-0.5 rounded-lg border border-[#DFE2DF]">
          <button
            onClick={goToPrevPage}
            disabled={currentPage <= 1 || isLoading}
            className="p-1 rounded text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5] disabled:opacity-30 transition-colors cursor-pointer"
            title="Previous Page (Left Arrow)"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <span className="text-xs font-mono font-medium text-[#202938] px-1.5 tabular-nums">
            {currentPage} / {numPages || 1}
          </span>

          <button
            onClick={goToNextPage}
            disabled={currentPage >= numPages || isLoading}
            className="p-1 rounded text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5] disabled:opacity-30 transition-colors cursor-pointer"
            title="Next Page (Right Arrow)"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Zoom & Layout Controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowThumbnails((prev) => !prev)}
            className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
              showThumbnails
                ? 'bg-[#EDF3FF] border-[#3867C8]/40 text-[#3867C8]'
                : 'bg-white border-[#DFE2DF] text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5]'
            }`}
            title="Toggle Thumbnails"
          >
            <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <button
            onClick={handleZoomOut}
            disabled={scale <= 0.4}
            className="p-1.5 rounded-lg bg-white border border-[#DFE2DF] text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5] disabled:opacity-30 cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <button
            onClick={handleResetZoom}
            className="px-2 py-1 rounded-lg bg-white border border-[#DFE2DF] text-[11px] font-mono text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5] cursor-pointer"
            title="Reset Zoom (100%)"
          >
            {Math.round(scale * 100)}%
          </button>

          <button
            onClick={handleZoomIn}
            disabled={scale >= 3.0}
            className="p-1.5 rounded-lg bg-white border border-[#DFE2DF] text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5] disabled:opacity-30 cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <button
            onClick={handleFitWidth}
            className="hidden sm:inline-flex p-1.5 rounded-lg bg-white border border-[#DFE2DF] text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5] cursor-pointer"
            title="Fit to Width"
          >
            <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <button
            onClick={handleRotate}
            className="p-1.5 rounded-lg bg-white border border-[#DFE2DF] text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5] cursor-pointer"
            title="Rotate Page"
          >
            <RotateCw className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Main Viewport + Thumbnails Drawer with Professional Canvas Workspace */}
      <div className="flex relative h-[480px] sm:h-[560px] overflow-hidden bg-[#E7E9E7]" ref={containerRef}>
        
        {/* Thumbnails Sidebar */}
        {showThumbnails && numPages > 0 && pdfDocRef.current && (
          <div className="w-32 sm:w-36 bg-white border-r border-[#DFE2DF] p-2.5 overflow-y-auto space-y-2 shrink-0 z-10 shadow-xs">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#98A2B3] mb-1.5 px-1">
              Pages ({numPages})
            </p>
            {Array.from({ length: numPages }, (_, i) => i + 1).map((pNum) => (
              <PdfThumbnailItem
                key={pNum}
                pdfDoc={pdfDocRef.current!}
                pageNum={pNum}
                isSelected={currentPage === pNum}
                onClick={() => setCurrentPage(pNum)}
              />
            ))}
          </div>
        )}

        {/* Scrollable Canvas Viewport */}
        <div className="flex-1 overflow-auto p-4 sm:p-8 flex items-center justify-center relative">
          {isLoading ? (
            <div className="flex flex-col items-center gap-2 text-xs text-[#667085]">
              <div className="w-6 h-6 border-2 border-[#3867C8] border-t-transparent rounded-full animate-spin" />
              <span>Loading document...</span>
            </div>
          ) : loadError ? (
            <div className="text-center p-5 max-w-sm text-xs text-red-600 bg-white border border-red-200 rounded-lg shadow-xs">
              <AlertTriangle className="w-5 h-5 mx-auto mb-1.5 text-red-500" />
              <p className="font-semibold mb-1">Preview Unavailable</p>
              <p className="text-[#667085]">{loadError}</p>
            </div>
          ) : (
            <div className="relative inline-block rounded-xs overflow-hidden border border-[#D1D5DB] bg-white shadow-[0_6px_25px_rgba(32,41,56,0.14),0_1px_4px_rgba(32,41,56,0.06)] transition-transform">
              <canvas ref={canvasRef} className="block max-w-none" />
              {isPageRendering && (
                <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] flex items-center justify-center transition-opacity">
                  <div className="w-5 h-5 border-2 border-[#3867C8] border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
