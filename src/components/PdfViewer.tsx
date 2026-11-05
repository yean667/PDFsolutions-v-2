import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  pdfjsLib,
  CMAP_URL,
  CMAP_PACKED,
  getSafePdfBytes,
  cleanupPdfDocument,
} from '../lib/pdfjsConfig';
import { LoadingSpinner } from './ui/LoadingAnimations';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  RotateCw,
  LayoutGrid,
  FileText,
  AlertTriangle,
  ChevronDown,
} from 'lucide-react';

export interface PdfViewerProps {
  data: ArrayBuffer | Uint8Array | Blob | File;
  title?: string;
  className?: string;
  initialPage?: number;
  onPageChange?: (page: number) => void;
  defaultFitMode?: 'width' | 'page' | 'custom';
  maxHeight?: string;
  renderPageOverlay?: (
    pageNum: number,
    dimensions: { width: number; height: number; scale: number }
  ) => React.ReactNode;
}

interface PageMeta {
  pageNum: number;
  width: number;
  height: number;
}

// -----------------------------------------------------------------------------
// Subcomponent: Individual Continuous Page View with Lazy Viewport Rendering
// -----------------------------------------------------------------------------
const ContinuousPageView = React.memo(function ContinuousPageView({
  doc,
  meta,
  scale,
  rotation,
  scrollContainerRef,
  onVisibleChange,
  renderOverlay,
}: {
  doc: pdfjsLib.PDFDocumentProxy;
  meta: PageMeta;
  scale: number;
  rotation: number;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  onVisibleChange: (pageNum: number, ratio: number) => void;
  renderOverlay?: (
    pageNum: number,
    dimensions: { width: number; height: number; scale: number }
  ) => React.ReactNode;
}) {
  const pageContainerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [shouldRender, setShouldRender] = useState(meta.pageNum <= 3);
  const [isRendered, setIsRendered] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [renderError, setRenderError] = useState(false);
  const renderTaskRef = useRef<any>(null);

  // Account for 90/270 deg rotation swapping width and height
  const isRotated90or270 = (rotation % 180) !== 0;
  const pageWidth = isRotated90or270 ? meta.height : meta.width;
  const pageHeight = isRotated90or270 ? meta.width : meta.height;

  const displayWidth = Math.max(10, Math.round(pageWidth * scale));
  const displayHeight = Math.max(10, Math.round(pageHeight * scale));

  // IntersectionObserver for lazy-rendering & active page detection
  useEffect(() => {
    const el = pageContainerRef.current;
    const root = scrollContainerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldRender(true);
      return;
    }

    // 1. Visibility tracking for toolbar page indicator
    const visibilityObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          onVisibleChange(meta.pageNum, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
      },
      {
        root,
        threshold: [0, 0.25, 0.5, 0.75, 1.0],
      }
    );

    // 2. Render-trigger observer with generous pre-render margins
    const renderObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShouldRender(true);
          } else if (entry.boundingClientRect.top > (root ? root.clientHeight + 800 : 1600) ||
                     entry.boundingClientRect.bottom < -800) {
            // Far offscreen: release canvas memory
            setShouldRender(false);
          }
        }
      },
      {
        root,
        rootMargin: '400px 0px 400px 0px',
      }
    );

    visibilityObserver.observe(el);
    renderObserver.observe(el);

    return () => {
      visibilityObserver.disconnect();
      renderObserver.disconnect();
    };
  }, [meta.pageNum, scrollContainerRef, onVisibleChange]);

  // Actual canvas render loop
  useEffect(() => {
    if (!shouldRender) {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
        renderTaskRef.current = null;
      }
      if (canvasRef.current) {
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
      }
      setIsRendered(false);
      setIsRendering(false);
      return;
    }

    let active = true;

    async function renderPage() {
      try {
        setIsRendering(true);
        setRenderError(false);

        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
            await renderTaskRef.current.promise.catch(() => {});
          } catch {}
          renderTaskRef.current = null;
        }

        const page = await doc.getPage(meta.pageNum);
        if (!active || !canvasRef.current) return;

        const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
        const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.75 : 2.5);
        const viewport = page.getViewport({ scale: scale * dpr, rotation });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx || !active) return;

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${displayWidth}px`;
        canvas.style.height = `${displayHeight}px`;

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const task = page.render({
          canvasContext: ctx,
          viewport,
          canvas: canvas as unknown as HTMLCanvasElement,
        });

        renderTaskRef.current = task;
        await task.promise;

        try {
          page.cleanup();
        } catch {}

        if (active) {
          setIsRendered(true);
          setIsRendering(false);
        }
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException') {
          console.warn(`Render error on page ${meta.pageNum}:`, err);
          if (active) {
            setRenderError(true);
            setIsRendering(false);
          }
        }
      }
    }

    renderPage();

    return () => {
      active = false;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
      }
    };
  }, [doc, meta.pageNum, scale, rotation, shouldRender, displayWidth, displayHeight]);

  return (
    <div
      ref={pageContainerRef}
      id={`pdf-page-${meta.pageNum}`}
      data-page-number={meta.pageNum}
      style={{
        width: `${displayWidth}px`,
        height: `${displayHeight}px`,
      }}
      className="relative shrink-0 bg-white rounded-[3px] border border-[#dde1f0] shadow-[0_8px_24px_rgba(16,25,54,0.08),0_1px_3px_rgba(16,25,54,0.05)] transition-shadow select-none group"
    >
      {/* Canvas */}
      <canvas
        ref={canvasRef}
        className={`block w-full h-full object-contain transition-opacity duration-150 ${
          isRendered ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Placeholder / Shimmer while loading */}
      {!isRendered && !renderError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 bg-white animate-shimmer">
          <div className="w-10 h-10 rounded-lg bg-[#f6f7fb] border border-[#dde1f0] flex items-center justify-center text-[#56608a] mb-2 font-mono text-xs font-semibold">
            {meta.pageNum}
          </div>
          <span className="text-xs text-[#56608a] font-mono">Page {meta.pageNum}</span>
        </div>
      )}

      {/* Rendering Spinner Badge */}
      {isRendering && isRendered && (
        <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-[#101936]/75 backdrop-blur-xs text-[10px] text-white font-mono flex items-center gap-1.5 shadow-xs pointer-events-none">
          <div className="w-2.5 h-2.5 border border-white border-t-transparent rounded-full animate-spin" />
          <span>Updating...</span>
        </div>
      )}

      {/* Render Error */}
      {renderError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-xs text-[#d6336c]">
          <AlertTriangle className="w-5 h-5 mx-auto mb-1 text-[#d6336c]" />
          <span>Could not render page {meta.pageNum}</span>
        </div>
      )}

      {/* Optional Editing Overlay Layer */}
      {renderOverlay && (
        <div className="absolute inset-0 overflow-visible pointer-events-auto">
          {renderOverlay(meta.pageNum, {
            width: displayWidth,
            height: displayHeight,
            scale,
          })}
        </div>
      )}

      {/* Bottom Page Number Tag on Hover */}
      <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-[#101936]/70 backdrop-blur-xs text-[10px] font-mono text-white opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
        Page {meta.pageNum}
      </div>
    </div>
  );
});

// -----------------------------------------------------------------------------
// Subcomponent: Thumbnail Item in Drawer
// -----------------------------------------------------------------------------
const SidebarThumbnail = React.memo(function SidebarThumbnail({
  doc,
  meta,
  isActive,
  onClick,
}: {
  doc: pdfjsLib.PDFDocumentProxy;
  meta: PageMeta;
  isActive: boolean;
  onClick: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    let active = true;
    async function draw() {
      try {
        const page = await doc.getPage(meta.pageNum);
        if (!active || !canvasRef.current) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const vp = page.getViewport({ scale: 0.22 * dpr });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx || !active) return;

        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        canvas.style.width = `${Math.floor(vp.width / dpr)}px`;
        canvas.style.height = `${Math.floor(vp.height / dpr)}px`;

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp, canvas: canvas as any }).promise;
        try { page.cleanup(); } catch {}
        if (active) setRendered(true);
      } catch {}
    }
    draw();
    return () => {
      active = false;
      if (canvasRef.current) {
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
      }
    };
  }, [doc, meta.pageNum]);

  return (
    <button
      onClick={onClick}
      className={`w-full p-1.5 rounded-[10px] text-left border transition-all duration-150 cursor-pointer ${
        isActive
          ? 'border-[#2f4bff] bg-[#f6f7fb] ring-2 ring-[#2f4bff]/20 font-bold'
          : 'border-[#dde1f0] bg-white hover:border-[#2f4bff] hover:bg-[#f6f7fb]'
      }`}
    >
      <div className="relative aspect-[1/1.33] rounded bg-[#f6f7fb] border border-[#dde1f0] flex items-center justify-center overflow-hidden mb-1">
        <canvas
          ref={canvasRef}
          className={`max-w-full max-h-full object-contain transition-opacity duration-200 ${
            rendered ? 'opacity-100' : 'opacity-0'
          }`}
        />
        {!rendered && (
          <span className="text-[10px] font-mono text-[#56608a]">p. {meta.pageNum}</span>
        )}
      </div>
      <span className="text-[11px] font-mono text-center block text-[#101936]">
        Page {meta.pageNum}
      </span>
    </button>
  );
});

// -----------------------------------------------------------------------------
// Main Redesigned Continuous Vertical PDF Viewer
// -----------------------------------------------------------------------------
export function PdfViewer({
  data,
  title = 'Document Preview',
  className = '',
  initialPage = 1,
  onPageChange,
  defaultFitMode = 'width',
  maxHeight = '620px',
  renderPageOverlay,
}: PdfViewerProps) {
  const [numPages, setNumPages] = useState<number>(0);
  const [pagesMeta, setPagesMeta] = useState<PageMeta[]>([]);
  const [visiblePage, setVisiblePage] = useState<number>(initialPage);
  const [scale, setScale] = useState<number>(1.0);
  const [fitMode, setFitMode] = useState<'width' | 'page' | 'custom'>(defaultFitMode);
  const [rotation, setRotation] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showThumbnails, setShowThumbnails] = useState<boolean>(false);
  const [isJumpOpen, setIsJumpOpen] = useState<boolean>(false);
  const [jumpPageInput, setJumpPageInput] = useState<string>('1');

  const containerRef = useRef<HTMLDivElement>(null);
  const scrollViewportRef = useRef<HTMLDivElement>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const pageVisibilityMapRef = useRef<Map<number, number>>(new Map());

  // Mount/Unmount lifecycle
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (pdfDocRef.current) {
        cleanupPdfDocument(pdfDocRef.current);
        pdfDocRef.current = null;
      }
    };
  }, []);

  // 1. Load PDF Document and extract page geometry
  useEffect(() => {
    let active = true;

    async function loadPdf() {
      setIsLoading(true);
      setLoadError(null);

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

        // Fetch page dimension metadata
        let defaultW = 595.28;
        let defaultH = 841.89;
        try {
          const p1 = await doc.getPage(1);
          const v1 = p1.getViewport({ scale: 1.0 });
          defaultW = v1.width;
          defaultH = v1.height;
        } catch {}

        const metas: PageMeta[] = [];
        const inspectCount = Math.min(doc.numPages, 30);
        for (let i = 1; i <= inspectCount; i++) {
          try {
            const p = await doc.getPage(i);
            const vp = p.getViewport({ scale: 1.0 });
            metas.push({ pageNum: i, width: vp.width, height: vp.height });
          } catch {
            metas.push({ pageNum: i, width: defaultW, height: defaultH });
          }
        }
        for (let i = inspectCount + 1; i <= doc.numPages; i++) {
          metas.push({ pageNum: i, width: defaultW, height: defaultH });
        }

        if (active && isMountedRef.current) {
          setPagesMeta(metas);
          setIsLoading(false);
        }
      } catch (err: any) {
        if (!active || !isMountedRef.current) return;
        console.warn('Failed to load PDF for continuous viewer:', err);
        setLoadError(err?.message || 'Could not parse document data.');
        setIsLoading(false);
      }
    }

    loadPdf();

    return () => {
      active = false;
    };
  }, [data]);

  // Max unscaled dimensions across document pages
  const maxDimensions = useMemo(() => {
    if (pagesMeta.length === 0) return { width: 595.28, height: 841.89 };
    return pagesMeta.reduce(
      (acc, p) => ({
        width: Math.max(acc.width, p.width),
        height: Math.max(acc.height, p.height),
      }),
      { width: 0, height: 0 }
    );
  }, [pagesMeta]);

  // 2. Intelligent Auto-Fit Calculation
  const calculateAutoFitScale = useCallback(
    (mode: 'width' | 'page') => {
      const scrollEl = scrollViewportRef.current;
      if (!scrollEl || pagesMeta.length === 0) return 1.0;

      const isRotated = (rotation % 180) !== 0;
      const refWidth = isRotated ? maxDimensions.height : maxDimensions.width;
      const refHeight = isRotated ? maxDimensions.width : maxDimensions.height;

      // Available container viewport width minus padding
      const containerW = scrollEl.clientWidth;
      const containerH = scrollEl.clientHeight;

      const isMobile = containerW < 640;
      const paddingX = containerW > 640 ? 48 : 20;
      const availW = Math.max(160, containerW - paddingX - (showThumbnails ? 144 : 0));
      const minAutoScale = isMobile ? 0.22 : 0.35;

      if (mode === 'width') {
        const rawScale = availW / Math.max(1, refWidth);
        // Clamp scale within comfortable limits
        return Math.max(minAutoScale, Math.min(parseFloat(rawScale.toFixed(2)), 2.0));
      } else {
        // Fit Page: fit both width and height inside the viewport
        const paddingY = isMobile ? 24 : 40;
        const availH = Math.max(160, containerH - paddingY);
        const scaleW = availW / Math.max(1, refWidth);
        const scaleH = availH / Math.max(1, refHeight);
        const rawScale = Math.min(scaleW, scaleH);
        return Math.max(isMobile ? 0.2 : 0.3, Math.min(parseFloat(rawScale.toFixed(2)), 1.8));
      }
    },
    [pagesMeta, maxDimensions, rotation, showThumbnails]
  );

  // Two-finger pinch-to-zoom support on mobile touchscreens
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1.0);

  const handleViewportTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDistRef.current = Math.hypot(dx, dy);
        pinchStartScaleRef.current = scale;
      }
    },
    [scale]
  );

  const handleViewportTouchMove = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartDistRef.current && pinchStartDistRef.current > 10) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / pinchStartDistRef.current;
      const nextScale = parseFloat(
        Math.min(2.5, Math.max(0.22, pinchStartScaleRef.current * ratio)).toFixed(2)
      );
      setFitMode('custom');
      setScale(nextScale);
    }
  }, []);

  const handleViewportTouchEnd = useCallback(() => {
    pinchStartDistRef.current = null;
  }, []);

  // Apply auto-fit when fitMode, rotation, or document loads
  useEffect(() => {
    if (isLoading || pagesMeta.length === 0) return;
    if (fitMode === 'width' || fitMode === 'page') {
      const newScale = calculateAutoFitScale(fitMode);
      setScale(newScale);
    }
  }, [isLoading, pagesMeta, fitMode, rotation, calculateAutoFitScale]);

  // Recalculate auto-fit when viewer container resizes
  useEffect(() => {
    const el = scrollViewportRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    let resizeTimer: any = null;
    const observer = new ResizeObserver(() => {
      if (fitMode === 'width' || fitMode === 'page') {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          if (isMountedRef.current) {
            setScale(calculateAutoFitScale(fitMode));
          }
        }, 60);
      }
    });

    observer.observe(el);
    return () => {
      observer.disconnect();
      clearTimeout(resizeTimer);
    };
  }, [fitMode, calculateAutoFitScale]);

  // 3. Track which page is currently most visible in viewport as user scrolls
  const handlePageVisibilityChange = useCallback(
    (pageNum: number, ratio: number) => {
      pageVisibilityMapRef.current.set(pageNum, ratio);

      // Find page with the highest visible intersection ratio
      let maxRatio = 0;
      let dominantPage = visiblePage;
      for (const [p, r] of pageVisibilityMapRef.current.entries()) {
        if (r > maxRatio) {
          maxRatio = r;
          dominantPage = p;
        }
      }

      if (maxRatio > 0.15 && dominantPage !== visiblePage) {
        setVisiblePage(dominantPage);
        setJumpPageInput(String(dominantPage));
        onPageChange?.(dominantPage);
      }
    },
    [visiblePage, onPageChange]
  );

  // Smooth scroll to a specific page
  const scrollToPage = useCallback((pageNum: number) => {
    const targetEl = document.getElementById(`pdf-page-${pageNum}`);
    if (targetEl && scrollViewportRef.current) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setVisiblePage(pageNum);
      setJumpPageInput(String(pageNum));
      setIsJumpOpen(false);
      onPageChange?.(pageNum);
    }
  }, [onPageChange]);

  // Initial page jump if specified
  useEffect(() => {
    if (!isLoading && initialPage > 1 && numPages >= initialPage) {
      const timer = setTimeout(() => scrollToPage(initialPage), 150);
      return () => clearTimeout(timer);
    }
  }, [isLoading, initialPage, numPages, scrollToPage]);

  // Toolbar actions
  const handleZoomIn = () => {
    setFitMode('custom');
    setScale((prev) => Math.min(parseFloat((prev + 0.15).toFixed(2)), 2.5));
  };

  const handleZoomOut = () => {
    setFitMode('custom');
    setScale((prev) => Math.max(parseFloat((prev - 0.15).toFixed(2)), 0.22));
  };

  const handleToggleFitWidth = () => {
    setFitMode('width');
    setScale(calculateAutoFitScale('width'));
  };

  const handleToggleFitPage = () => {
    setFitMode('page');
    setScale(calculateAutoFitScale('page'));
  };

  const handleResetZoom100 = () => {
    setFitMode('custom');
    setScale(1.0);
  };

  const handleRotate = () => {
    setRotation((r) => (r + 90) % 360);
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseInt(jumpPageInput, 10);
    if (!isNaN(p) && p >= 1 && p <= numPages) {
      scrollToPage(p);
    } else {
      setJumpPageInput(String(visiblePage));
      setIsJumpOpen(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`flex flex-col bg-white border border-[#dde1f0] rounded-[18px] overflow-hidden shadow-2xs ${className}`}
    >
      {/* ----------------------------------------------------------------- */}
      {/* Pinned Minimal Top Toolbar                                        */}
      {/* ----------------------------------------------------------------- */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2.5 px-3.5 sm:px-4 py-2.5 bg-[#f6f7fb]/95 backdrop-blur-md border-b border-[#dde1f0] text-xs select-none">
        {/* Left: Document Info & Dynamic Visible Page Counter */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-6 h-6 rounded-[6px] bg-[#ffd84d] flex items-center justify-center shrink-0 text-[#101936]">
            <FileText className="w-3.5 h-3.5 text-[#101936]" strokeWidth={2} />
          </div>

          <span className="font-['Bricolage_Grotesque'] font-bold text-[#101936] truncate max-w-[130px] sm:max-w-[220px]">
            {title}
          </span>

          <span className="text-[#56608a] hidden sm:inline">·</span>

          {/* Interactive Page Indicator Badge (Page X of Y) */}
          <div className="relative">
            <button
              onClick={() => setIsJumpOpen(!isJumpOpen)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#dde1f0] hover:border-[#2f4bff] text-[#101936] font-mono font-semibold text-[11px] transition-colors cursor-pointer"
              title="Click to jump to a page"
            >
              <span>Page {visiblePage}</span>
              <span className="text-[#56608a] font-normal">/ {numPages || 1}</span>
              <ChevronDown className="w-3 h-3 text-[#56608a]" />
            </button>

            {/* Quick Page Jump Dropdown */}
            {isJumpOpen && numPages > 0 && (
              <div className="absolute top-full left-0 mt-1.5 w-44 p-2 bg-white rounded-xl border border-[#dde1f0] shadow-xl z-30 animate-scale-in">
                <form onSubmit={handleJumpSubmit} className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#56608a] block">
                    Jump to Page (1-{numPages})
                  </span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={1}
                      max={numPages}
                      value={jumpPageInput}
                      onChange={(e) => setJumpPageInput(e.target.value)}
                      autoFocus
                      className="w-full h-7 px-2 bg-[#f6f7fb] border border-[#dde1f0] rounded text-xs font-mono font-semibold text-[#101936] outline-none focus:border-[#2f4bff]"
                    />
                    <button
                      type="submit"
                      className="h-7 px-2.5 rounded bg-[#101936] hover:bg-[#2f4bff] text-white text-xs font-semibold cursor-pointer"
                    >
                      Go
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Right: Modern Toolbar Controls (Zoom Out / In, Fit Width, Fit Page, Rotate, Thumbnails) */}
        <div className="flex items-center gap-1.5">
          {/* Thumbnails Drawer Toggle */}
          <button
            onClick={() => setShowThumbnails((prev) => !prev)}
            className={`p-1.5 rounded-full border transition-colors cursor-pointer ${
              showThumbnails
                ? 'bg-[#101936] border-[#101936] text-[#f6f7fb]'
                : 'bg-white border-[#dde1f0] text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d]'
            }`}
            title="Toggle Page Thumbnails"
          >
            <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>

          <div className="h-4 w-px bg-[#dde1f0] mx-0.5 hidden sm:block" />

          {/* Zoom Controls */}
          <div className="flex items-center bg-white border border-[#dde1f0] rounded-full p-0.5">
            <button
              onClick={handleZoomOut}
              disabled={scale <= 0.35}
              className="p-1 rounded-full text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d] disabled:opacity-30 transition-colors cursor-pointer"
              title="Zoom Out (-)"
            >
              <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>

            <button
              onClick={handleResetZoom100}
              className="px-2 text-[11px] font-mono text-[#56608a] hover:text-[#101936] font-medium transition-colors cursor-pointer"
              title="Reset Zoom to 100%"
            >
              {Math.round(scale * 100)}%
            </button>

            <button
              onClick={handleZoomIn}
              disabled={scale >= 2.5}
              className="p-1 rounded-full text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d] disabled:opacity-30 transition-colors cursor-pointer"
              title="Zoom In (+)"
            >
              <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>

          {/* Fit Width Button */}
          <button
            onClick={handleToggleFitWidth}
            className={`px-2.5 py-1 rounded-full border text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
              fitMode === 'width'
                ? 'bg-[#101936] border-[#101936] text-white shadow-2xs'
                : 'bg-white border-[#dde1f0] text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d]'
            }`}
            title="Fit to Width (Fills preview width naturally)"
          >
            <Maximize2 className="w-3 h-3" />
            <span className="hidden sm:inline">Fit Width</span>
          </button>

          {/* Fit Page Button */}
          <button
            onClick={handleToggleFitPage}
            className={`px-2.5 py-1 rounded-full border text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
              fitMode === 'page'
                ? 'bg-[#101936] border-[#101936] text-white shadow-2xs'
                : 'bg-white border-[#dde1f0] text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d]'
            }`}
            title="Fit Page (Fits entire page inside viewport)"
          >
            <Minimize2 className="w-3 h-3" />
            <span className="hidden sm:inline">Fit Page</span>
          </button>

          {/* Rotate View Button */}
          <button
            onClick={handleRotate}
            className="p-1.5 rounded-full bg-white border border-[#dde1f0] text-[#56608a] hover:text-[#101936] hover:bg-[#ffd84d] transition-colors cursor-pointer"
            title="Rotate Document View (90°)"
          >
            <RotateCw className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* Main Continuous Document Viewport + Optional Thumbnails Drawer     */}
      {/* ----------------------------------------------------------------- */}
      <div className="flex relative bg-[#f6f7fb] overflow-hidden" style={{ height: maxHeight }}>
        {/* Thumbnails Sidebar */}
        {showThumbnails && numPages > 0 && pdfDocRef.current && (
          <div className="w-32 sm:w-36 bg-white border-r border-[#dde1f0] p-2.5 overflow-y-auto space-y-2 shrink-0 z-10 animate-fade-in scrollbar-thin">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#56608a] mb-1.5 px-1">
              Pages ({numPages})
            </p>
            {pagesMeta.map((meta) => (
              <SidebarThumbnail
                key={meta.pageNum}
                doc={pdfDocRef.current!}
                meta={meta}
                isActive={visiblePage === meta.pageNum}
                onClick={() => scrollToPage(meta.pageNum)}
              />
            ))}
          </div>
        )}

        {/* Independent Continuous Vertical Scroll Area */}
        <div
          ref={scrollViewportRef}
          onTouchStart={handleViewportTouchStart}
          onTouchMove={handleViewportTouchMove}
          onTouchEnd={handleViewportTouchEnd}
          className="flex-1 overflow-y-auto overflow-x-auto p-4 sm:p-7 overscroll-contain scrollbar-thin flex flex-col items-center gap-5 sm:gap-6 relative"
        >
          {isLoading ? (
            <div className="my-auto py-12 flex flex-col items-center justify-center">
              <LoadingSpinner
                size="md"
                label="Reading PDF..."
                sublabel="Rendering continuous document preview"
              />
            </div>
          ) : loadError ? (
            <div className="my-auto text-center p-6 max-w-sm text-xs text-[#d6336c] bg-white border border-[#d6336c]/30 rounded-[16px] shadow-xs">
              <AlertTriangle className="w-5 h-5 mx-auto mb-2 text-[#d6336c]" />
              <p className="font-bold mb-1">Preview Unavailable</p>
              <p className="text-[#56608a]">{loadError}</p>
            </div>
          ) : (
            pagesMeta.map((meta) => (
              <ContinuousPageView
                key={meta.pageNum}
                doc={pdfDocRef.current!}
                meta={meta}
                scale={scale}
                rotation={rotation}
                scrollContainerRef={scrollViewportRef}
                onVisibleChange={handlePageVisibilityChange}
                renderOverlay={renderPageOverlay}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
