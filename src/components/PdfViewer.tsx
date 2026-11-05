import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  pdfjsLib,
  CMAP_URL,
  CMAP_PACKED,
  getSafePdfBytes,
  cleanupPdfDocument,
} from '../lib/pdfjsConfig';
import { LoadingSpinner } from './ui/LoadingAnimations';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCw,
  LayoutGrid,
  FileText,
  AlertTriangle,
} from 'lucide-react';

interface PdfViewerProps {
  data: ArrayBuffer | Uint8Array | Blob | File;
  title?: string;
  className?: string;
  initialPage?: number;
}

const PdfThumbnailItem = React.memo(function PdfThumbnailItem({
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
  const btnRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [shouldRender, setShouldRender] = useState(pageNum <= 5);
  const [rendered, setRendered] = useState(false);
  const renderTaskRef = useRef<any>(null);

  useEffect(() => {
    if (shouldRender) return;
    const el = btnRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldRender(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldRender(true);
          observer.disconnect();
        }
      },
      { rootMargin: '180px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldRender]);

  useEffect(() => {
    if (!shouldRender) return;
    let active = true;

    async function renderThumb() {
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (!active || !canvasRef.current) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: 0.28 * dpr });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d', { alpha: false });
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
        try {
          page.cleanup();
        } catch {}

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
      if (canvasRef.current) {
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
      }
    };
  }, [pdfDoc, pageNum, shouldRender]);

  return (
    <button
      ref={btnRef}
      onClick={onClick}
      className={`w-full p-1.5 rounded-[10px] text-left border transition-all duration-150 cursor-pointer ${
        isSelected
          ? 'border-[#2f4bff] bg-[#ffd84d] text-[#101936] font-bold'
          : 'border-[#dde1f0] bg-white text-[#56608a] hover:border-[#2f4bff] hover:bg-[#f6f7fb]'
      }`}
    >
      <div className="relative aspect-[1/1.3] rounded bg-white border border-[#dde1f0] flex items-center justify-center mb-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          className={`max-w-full max-h-full object-contain transition-opacity duration-200 ${
            rendered ? 'opacity-100 block' : 'opacity-0 hidden'
          }`}
        />
        {!rendered && (
          <div className="absolute inset-0 animate-shimmer flex items-center justify-center">
            <span className="text-[10px] font-mono text-[#56608a]">
              p. {pageNum}
            </span>
          </div>
        )}
      </div>
      <span className="text-[11px] font-semibold block text-center font-mono">
        p. {pageNum}
      </span>
    </button>
  );
});

export function PdfViewer({
  data,
  title = 'Document Preview',
  className = '',
  initialPage = 1,
}: PdfViewerProps) {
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

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
      }
      if (canvasRef.current) {
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
      }
      if (pdfDocRef.current) {
        cleanupPdfDocument(pdfDocRef.current);
        pdfDocRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadPdf() {
      setIsLoading(true);
      setLoadError(null);

      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
          await renderTaskRef.current.promise.catch(() => {});
        } catch {}
        renderTaskRef.current = null;
      }

      if (pdfDocRef.current) {
        cleanupPdfDocument(pdfDocRef.current);
        pdfDocRef.current = null;
      }

      try {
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
        console.warn('Failed to load PDF document:', err);
        setLoadError(err?.message || 'Could not parse document data.');
        setIsLoading(false);
      }
    }

    loadPdf();

    return () => {
      active = false;
    };
  }, [data]);

  const renderCurrentPage = useCallback(async () => {
    if (!pdfDocRef.current || !canvasRef.current || !isMountedRef.current)
      return;

    const currentSeq = ++renderSeqRef.current;

    try {
      setIsPageRendering(true);

      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
          await renderTaskRef.current.promise.catch(() => {});
        } catch {}
        renderTaskRef.current = null;
      }

      if (currentSeq !== renderSeqRef.current || !isMountedRef.current) {
        return;
      }

      const page = await pdfDocRef.current.getPage(currentPage);
      if (currentSeq !== renderSeqRef.current || !canvasRef.current) return;

      const canvas = canvasRef.current;
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const viewport = page.getViewport({ scale: scale * dpr, rotation });

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
      canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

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
      try {
        page.cleanup();
      } catch {}

      if (currentSeq === renderSeqRef.current) {
        renderTaskRef.current = null;
      }
    } catch (err: any) {
      if (err?.name !== 'RenderingCancelledException') {
        console.warn('Error rendering PDF page:', err);
      }
    } finally {
      if (currentSeq === renderSeqRef.current && isMountedRef.current) {
        setIsPageRendering(false);
      }
    }
  }, [currentPage, scale, rotation]);

  useEffect(() => {
    if (!isLoading && pdfDocRef.current) {
      renderCurrentPage();
    }
  }, [isLoading, renderCurrentPage]);

  const handleZoomIn = () => setScale((prev) => Math.min(prev + 0.25, 3.0));
  const handleZoomOut = () => setScale((prev) => Math.max(prev - 0.25, 0.4));
  const handleResetZoom = () => setScale(1.0);
  const handleRotate = () => setRotation((prev) => (prev + 90) % 360);

  const handleFitWidth = () => {
    if (containerRef.current && pdfDocRef.current) {
      pdfDocRef.current
        .getPage(currentPage)
        .then((page) => {
          const unscaledViewport = page.getViewport({ scale: 1.0, rotation });
          const availableWidth =
            containerRef.current!.clientWidth - (showThumbnails ? 160 : 64);
          if (unscaledViewport.width > 0 && availableWidth > 50) {
            const newScale = Math.max(
              0.4,
              Math.min(availableWidth / unscaledViewport.width, 2.5)
            );
            setScale(parseFloat(newScale.toFixed(2)));
          }
        })
        .catch(() => {});
    }
  };

  const goToNextPage = () => setCurrentPage((p) => Math.min(p + 1, numPages));
  const goToPrevPage = () => setCurrentPage((p) => Math.max(p - 1, 1));

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName))
        return;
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
    <div
      className={`flex flex-col bg-white border border-[#dde1f0] rounded-[18px] overflow-hidden ${className}`}
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#f6f7fb] border-b border-[#dde1f0] text-xs select-none">
        {/* Left: Document Title & Page Count */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-[6px] bg-[#ffd84d] flex items-center justify-center shrink-0">
            <FileText className="w-3.5 h-3.5 text-[#101936]" strokeWidth={2} />
          </div>
          <span className="font-['Bricolage_Grotesque'] font-bold text-[#101936] truncate max-w-[160px] sm:max-w-[240px]">
            {title}
          </span>
          <span className="text-[#56608a] hidden sm:inline">·</span>
          <span className="text-[#56608a] font-mono tabular-nums whitespace-nowrap text-[11px]">
            {numPages > 0
              ? `${numPages} ${numPages === 1 ? 'page' : 'pages'}`
              : 'Preparing...'}
          </span>
        </div>

        {/* Center: Page Controls */}
        <div className="flex items-center gap-1 bg-white px-2 py-0.5 rounded-full border border-[#dde1f0]">
          <button
            onClick={goToPrevPage}
            disabled={currentPage <= 1 || isLoading}
            className="p-1 rounded-full text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d] disabled:opacity-30 transition-colors cursor-pointer"
            title="Previous Page (Left Arrow)"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <span className="text-xs font-mono font-semibold text-[#101936] px-1.5 tabular-nums">
            {currentPage} / {numPages || 1}
          </span>

          <button
            onClick={goToNextPage}
            disabled={currentPage >= numPages || isLoading}
            className="p-1 rounded-full text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d] disabled:opacity-30 transition-colors cursor-pointer"
            title="Next Page (Right Arrow)"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right: Zoom & Layout Controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowThumbnails((prev) => !prev)}
            className={`p-1.5 rounded-full border transition-colors cursor-pointer ${
              showThumbnails
                ? 'bg-[#101936] border-[#101936] text-[#f6f7fb]'
                : 'bg-white border-[#dde1f0] text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d]'
            }`}
            title="Toggle Thumbnails"
          >
            <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <button
            onClick={handleZoomOut}
            disabled={scale <= 0.4}
            className="p-1.5 rounded-full bg-white border border-[#dde1f0] text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d] disabled:opacity-30 cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <button
            onClick={handleResetZoom}
            className="px-2.5 py-1 rounded-full bg-white border border-[#dde1f0] text-[11px] font-mono text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d] cursor-pointer"
            title="Reset Zoom (100%)"
          >
            {Math.round(scale * 100)}%
          </button>

          <button
            onClick={handleZoomIn}
            disabled={scale >= 3.0}
            className="p-1.5 rounded-full bg-white border border-[#dde1f0] text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d] disabled:opacity-30 cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <button
            onClick={handleFitWidth}
            className="hidden sm:inline-flex p-1.5 rounded-full bg-white border border-[#dde1f0] text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d] cursor-pointer"
            title="Fit to Width"
          >
            <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <button
            onClick={handleRotate}
            className="p-1.5 rounded-full bg-white border border-[#dde1f0] text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d] cursor-pointer"
            title="Rotate Page"
          >
            <RotateCw className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Main Viewport + Thumbnails Drawer */}
      <div
        className="flex relative h-[480px] sm:h-[560px] overflow-hidden bg-[#f6f7fb]"
        ref={containerRef}
      >
        {/* Thumbnails Sidebar */}
        {showThumbnails && numPages > 0 && pdfDocRef.current && (
          <div className="w-32 sm:w-36 bg-white border-r border-[#dde1f0] p-2.5 overflow-y-auto space-y-2 shrink-0 z-10 animate-fade-in">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#56608a] mb-1.5 px-1">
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
            <LoadingSpinner
              size="md"
              label="Reading PDF..."
              sublabel="Preparing document preview in browser"
            />
          ) : loadError ? (
            <div className="text-center p-5 max-w-sm text-xs text-[#d6336c] bg-white border border-[#d6336c]/30 rounded-[16px]">
              <AlertTriangle className="w-5 h-5 mx-auto mb-1.5 text-[#d6336c]" />
              <p className="font-bold mb-1">Preview Unavailable</p>
              <p className="text-[#56608a]">{loadError}</p>
            </div>
          ) : (
            <div className="relative inline-block rounded-[6px] overflow-hidden border border-[#dde1f0] bg-white shadow-[0_14px_30px_-12px_rgba(16,25,54,0.18)] transition-all duration-200">
              <canvas
                ref={canvasRef}
                className={`block max-w-none transition-opacity duration-150 ${
                  isPageRendering ? 'opacity-80' : 'opacity-100'
                }`}
              />
              {isPageRendering && (
                <div className="absolute inset-0 bg-white/45 backdrop-blur-[1px] flex items-center justify-center animate-fade-in">
                  <LoadingSpinner size="sm" label="Rendering page..." />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
