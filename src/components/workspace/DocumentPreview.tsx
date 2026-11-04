import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  pdfjsLib,
  CMAP_URL,
  CMAP_PACKED,
  getSafePdfBytes,
  cleanupPdfDocument,
} from '../../lib/pdfjsConfig';
import { formatBytes } from '../../lib/formatUtils';
import { LoadingSpinner } from '../ui/LoadingAnimations';
import {
  LayoutGrid,
  Columns,
  ZoomIn,
  ZoomOut,
  FileText,
  ChevronLeft,
  ChevronRight,
  X,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Eye,
  Layers,
  AlertTriangle,
  RotateCw,
} from 'lucide-react';

export interface DocumentPreviewProps {
  data: ArrayBuffer | Uint8Array | Blob | File;
  file?: File | null;
  title?: string;
  className?: string;
  onClose?: () => void;
  initialCollapsed?: boolean;
  onSelectPage?: (pageNumber: number) => void;
}

interface PageMeta {
  pageNum: number;
  width: number;
  height: number;
  isLandscape: boolean;
  aspectRatio: number;
}

// Subcomponent: Individual Page Thumbnail Card with IntersectionObserver progressive rendering
const ThumbnailCard = React.memo(function ThumbnailCard({
  pdfDoc,
  meta,
  size,
  onInspect,
  isSelected,
}: {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  meta: PageMeta;
  size: 'compact' | 'normal' | 'large';
  onInspect: () => void;
  isSelected?: boolean;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [shouldRender, setShouldRender] = useState(meta.pageNum <= 6);
  const [rendered, setRendered] = useState(false);
  const [renderError, setRenderError] = useState(false);
  const [dims, setDims] = useState<{ w: number; h: number }>({
    w: Math.round(meta.width),
    h: Math.round(meta.height),
  });
  const renderTaskRef = useRef<any>(null);

  const scaleMap = {
    compact: 0.22,
    normal: 0.3,
    large: 0.42,
  };

  // Observe visibility so offscreen pages in large PDFs render progressively on scroll
  useEffect(() => {
    if (shouldRender) return;
    const el = cardRef.current;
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
      { rootMargin: '240px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldRender]);

  useEffect(() => {
    if (!shouldRender) return;
    let active = true;

    async function renderPage() {
      try {
        setRenderError(false);
        // Stagger beyond the first 4 pages slightly so main thread stays responsive
        if (meta.pageNum > 4) {
          await new Promise<void>((r) =>
            setTimeout(r, Math.min((meta.pageNum - 4) * 12, 120))
          );
        }
        if (!active) return;

        const page = await pdfDoc.getPage(meta.pageNum);
        if (!active || !canvasRef.current) return;

        const baseViewport = page.getViewport({ scale: 1.0 });
        if (active) {
          setDims({
            w: Math.round(baseViewport.width),
            h: Math.round(baseViewport.height),
          });
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetScale = scaleMap[size] * dpr;
        const viewport = page.getViewport({ scale: targetScale });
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

        if (active) setRendered(true);
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException') {
          console.warn(`Thumbnail render failed for page ${meta.pageNum}:`, err);
          if (active) setRenderError(true);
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
  }, [pdfDoc, meta.pageNum, size, shouldRender]);

  const sizeClasses = {
    compact: 'w-24 sm:w-28',
    normal: 'w-36 sm:w-40',
    large: 'w-48 sm:w-56',
  };

  return (
    <div
      ref={cardRef}
      onClick={onInspect}
      className={`group relative flex flex-col items-center p-2 rounded-xl border bg-white cursor-pointer transition-all duration-150 select-none ${
        sizeClasses[size]
      } ${
        isSelected
          ? 'border-[#6756D9] ring-2 ring-[#6756D9]/20 bg-[#EAE5FF]/35 shadow-xs'
          : 'border-[#E5E1F0] hover:border-[#6756D9]/50 hover:-translate-y-0.5 hover:shadow-xs'
      }`}
    >
      {/* Thumbnail Canvas Frame */}
      <div className="relative w-full aspect-[1/1.33] bg-[#F5F3FF] rounded-lg border border-[#E5E1F0] flex items-center justify-center overflow-hidden shadow-2xs group-hover:border-[#6756D9]/30 transition-colors">
        <canvas
          ref={canvasRef}
          className={`max-w-full max-h-full object-contain transition-opacity duration-200 ${
            rendered ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Progressive Shimmer Skeleton Placeholder */}
        {!rendered && !renderError && (
          <div className="absolute inset-0 animate-shimmer flex flex-col justify-between p-2.5">
            <div className="h-1.5 w-1/3 rounded bg-[#6756D9]/15" />
            <div className="space-y-1.5 my-auto">
              <div className="h-1.5 w-full rounded bg-[#6756D9]/12" />
              <div className="h-1.5 w-4/5 rounded bg-[#6756D9]/12" />
              <div className="h-1.5 w-2/3 rounded bg-[#6756D9]/12" />
            </div>
            <span className="text-[10px] font-mono text-[#69677D] self-center">
              p. {meta.pageNum}
            </span>
          </div>
        )}

        {renderError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center text-[10px] text-amber-600">
            <AlertTriangle className="w-3.5 h-3.5 mx-auto mb-1" />
            <span>Error</span>
          </div>
        )}

        {/* Hover overlay button */}
        <div className="absolute inset-0 bg-[#242239]/35 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-1.5 backdrop-blur-[0.5px]">
          <span className="px-2.5 py-1 rounded-lg bg-white text-[#242239] text-[11px] font-medium shadow-xs flex items-center gap-1 transform scale-95 group-hover:scale-100 transition-transform duration-200">
            <Eye className="w-3 h-3 text-[#6756D9]" />
            Inspect
          </span>
        </div>
      </div>

      {/* Page meta footer */}
      <div className="mt-2 w-full flex items-center justify-between text-[11px] px-0.5">
        <span className="font-semibold text-[#242239] font-mono text-[11px]">
          Page {meta.pageNum}
        </span>
        <span className="text-[10px] text-[#89869C] font-mono tabular-nums">
          {dims.w}×{dims.h}
        </span>
      </div>
    </div>
  );
});

// Subcomponent: High-Resolution Page Inspector Modal
function PageInspectorModal({
  pdfDoc,
  initialPage,
  numPages,
  onClose,
}: {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  initialPage: number;
  numPages: number;
  onClose: () => void;
}) {
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [zoom, setZoom] = useState(1.0);
  const [rotation, setRotation] = useState(0);
  const [isRendering, setIsRendering] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<any>(null);

  const renderPage = useCallback(async () => {
    try {
      setIsRendering(true);
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
          await renderTaskRef.current.promise.catch(() => {});
        } catch {}
        renderTaskRef.current = null;
      }

      const page = await pdfDoc.getPage(currentPage);
      if (!canvasRef.current) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const viewport = page.getViewport({ scale: zoom * dpr, rotation });
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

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
      setIsRendering(false);
    } catch (err: any) {
      if (err?.name !== 'RenderingCancelledException') {
        console.warn('Inspector render failed:', err);
      }
      setIsRendering(false);
    }
  }, [pdfDoc, currentPage, zoom, rotation]);

  useEffect(() => {
    renderPage();
    return () => {
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
      }
    };
  }, [renderPage]);

  // Keyboard navigation
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        setCurrentPage((p) => Math.min(p + 1, numPages));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        setCurrentPage((p) => Math.max(p - 1, 1));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [numPages, onClose]);

  return (
    <div className="fixed inset-0 z-50 bg-[#242239]/55 backdrop-blur-xs flex flex-col items-center justify-center p-3 sm:p-6 animate-fade-in">
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[#E5E1F0] animate-scale-in">
        {/* Modal Top Bar */}
        <div className="px-5 py-3.5 border-b border-[#E5E1F0] flex items-center justify-between gap-3 bg-[#F5F3FF]">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm text-[#242239]">
              Page Inspector
            </span>
            <span className="text-[#89869C]">·</span>
            <span className="text-xs text-[#69677D] font-mono">
              Page {currentPage} of {numPages}
            </span>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage <= 1}
              className="p-1.5 rounded-lg border border-[#E5E1F0] bg-white hover:bg-[#EFEDFA] disabled:opacity-40 text-[#242239] transition-colors cursor-pointer"
              title="Previous Page (Left Arrow)"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono font-medium px-2 text-[#242239]">
              {currentPage} / {numPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, numPages))}
              disabled={currentPage >= numPages}
              className="p-1.5 rounded-lg border border-[#E5E1F0] bg-white hover:bg-[#EFEDFA] disabled:opacity-40 text-[#242239] transition-colors cursor-pointer"
              title="Next Page (Right Arrow)"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="h-4 w-px bg-[#E5E1F0] mx-1" />

            <button
              onClick={() => setZoom((z) => Math.max(0.5, z - 0.2))}
              className="p-1.5 rounded-lg border border-[#E5E1F0] bg-white hover:bg-[#EFEDFA] text-[#242239] transition-colors cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono px-1.5 text-[#69677D]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(2.5, z + 0.2))}
              className="p-1.5 rounded-lg border border-[#E5E1F0] bg-white hover:bg-[#EFEDFA] text-[#242239] transition-colors cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <button
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="p-1.5 rounded-lg border border-[#E5E1F0] bg-white hover:bg-[#EFEDFA] text-[#242239] transition-colors cursor-pointer"
              title="Rotate Page"
            >
              <RotateCw className="w-4 h-4" />
            </button>

            <div className="h-4 w-px bg-[#E5E1F0] mx-1" />

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#69677D] hover:text-[#242239] hover:bg-[#EFEDFA] transition-colors cursor-pointer"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body Canvas */}
        <div className="flex-1 overflow-auto p-6 bg-[#EFEDFA] flex items-center justify-center relative min-h-[380px]">
          <div className="relative inline-block rounded border border-[#E5E1F0] bg-white shadow-xl">
            <canvas ref={canvasRef} className="block" />
            {isRendering && (
              <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] flex items-center justify-center">
                <LoadingSpinner size="md" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function DocumentPreview({
  data,
  file,
  title,
  className = '',
  onClose,
  initialCollapsed = false,
  onSelectPage,
}: DocumentPreviewProps) {
  const [numPages, setNumPages] = useState<number>(0);
  const [pagesMeta, setPagesMeta] = useState<PageMeta[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'filmstrip'>('grid');
  const [thumbSize, setThumbSize] = useState<'compact' | 'normal' | 'large'>('normal');
  const [isCollapsed, setIsCollapsed] = useState<boolean>(initialCollapsed);
  const [inspectedPage, setInspectedPage] = useState<number | null>(null);
  const [activePageIndex, setActivePageIndex] = useState<number>(1);
  const [docSize, setDocSize] = useState<number>(file?.size || 0);

  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const isMountedRef = useRef<boolean>(true);

  // Fast, non-blocking PDF loading with PDF.js
  useEffect(() => {
    isMountedRef.current = true;
    let active = true;

    async function loadDocument() {
      setIsLoading(true);
      setLoadError(null);

      if (pdfDocRef.current) {
        cleanupPdfDocument(pdfDocRef.current);
        pdfDocRef.current = null;
      }

      try {
        const safeData = await getSafePdfBytes(data);
        if (data instanceof ArrayBuffer) {
          setDocSize(data.byteLength);
        } else if (data instanceof Uint8Array) {
          setDocSize(data.byteLength);
        } else if (data instanceof Blob) {
          setDocSize(data.size);
        }

        const task = pdfjsLib.getDocument({
          data: safeData,
          cMapUrl: CMAP_URL,
          cMapPacked: CMAP_PACKED,
        });

        const doc = await task.promise;
        if (!active || !isMountedRef.current) {
          cleanupPdfDocument(doc);
          return;
        }

        pdfDocRef.current = doc;
        setNumPages(doc.numPages);

        // Fetch ONLY Page 1 dimensions upfront so preview unlocks immediately
        let defaultW = 595;
        let defaultH = 842;
        try {
          const firstPage = await doc.getPage(1);
          const view = firstPage.getViewport({ scale: 1.0 });
          defaultW = view.width;
          defaultH = view.height;
        } catch {}

        const initialMetas: PageMeta[] = Array.from(
          { length: doc.numPages },
          (_, idx) => ({
            pageNum: idx + 1,
            width: defaultW,
            height: defaultH,
            isLandscape: defaultW > defaultH,
            aspectRatio: defaultW / defaultH,
          })
        );

        if (active && isMountedRef.current) {
          setPagesMeta(initialMetas);
          setIsLoading(false);
        }
      } catch (err: any) {
        if (!active || !isMountedRef.current) return;
        console.warn('Failed to parse document for thumbnail preview:', err);
        setLoadError(
          err?.name === 'PasswordException'
            ? 'This document is encrypted with a password. Please unlock it to generate thumbnails.'
            : err?.message || 'Could not parse document data.'
        );
        setIsLoading(false);
      }
    }

    loadDocument();

    return () => {
      active = false;
      if (pdfDocRef.current) {
        cleanupPdfDocument(pdfDocRef.current);
        pdfDocRef.current = null;
      }
    };
  }, [data]);

  const documentName = title || file?.name || 'Document Preview';

  return (
    <div
      className={`bg-white border border-[#E5E1F0] rounded-2xl shadow-2xs overflow-hidden transition-all duration-150 ${className}`}
    >
      {/* Top Header / Metadata Bar */}
      <div className="px-4 sm:px-6 py-3.5 bg-[#F5F3FF] border-b border-[#E5E1F0] flex flex-wrap items-center justify-between gap-3">
        {/* Left: Document Info */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#EAE5FF] border border-[#6756D9]/20 flex items-center justify-center shrink-0 text-[#6756D9]">
            <FileText className="w-4 h-4 text-[#6756D9]" strokeWidth={2} />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-[#242239] truncate max-w-[200px] sm:max-w-xs md:max-w-md">
                {documentName}
              </h3>
              <span className="text-[10px] font-semibold text-[#6756D9] bg-[#EAE5FF] px-2 py-0.5 rounded-full uppercase tracking-wider">
                PDF
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#69677D] mt-0.5">
              <span>
                {numPages > 0
                  ? `${numPages} ${numPages === 1 ? 'page' : 'pages'}`
                  : 'Preparing preview...'}
              </span>
              {docSize > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatBytes(docSize)}</span>
                </>
              )}
              <span aria-hidden="true" className="hidden sm:inline">
                ·
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 text-[#16845B]">
                <ShieldCheck className="w-3 h-3 text-[#16845B]" />
                PDF.js In-Browser Sandbox
              </span>
            </div>
          </div>
        </div>

        {/* Right: Viewport Controls */}
        <div className="flex items-center gap-1.5">
          {/* View Mode Toggle (Grid vs Filmstrip) */}
          <div className="flex items-center bg-white border border-[#E5E1F0] rounded-lg p-0.5 shadow-2xs">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#EAE5FF] text-[#6756D9]'
                  : 'text-[#69677D] hover:text-[#242239]'
              }`}
              title="Grid View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('filmstrip')}
              className={`p-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'filmstrip'
                  ? 'bg-[#EAE5FF] text-[#6756D9]'
                  : 'text-[#69677D] hover:text-[#242239]'
              }`}
              title="Filmstrip View"
            >
              <Columns className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Thumbnail Size Selector (Compact / Normal / Large) */}
          <div className="hidden md:flex items-center bg-white border border-[#E5E1F0] rounded-lg p-0.5 text-xs text-[#69677D]">
            <button
              onClick={() => setThumbSize('compact')}
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                thumbSize === 'compact'
                  ? 'bg-[#EAE5FF] text-[#6756D9]'
                  : 'hover:text-[#242239]'
              }`}
            >
              S
            </button>
            <button
              onClick={() => setThumbSize('normal')}
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                thumbSize === 'normal'
                  ? 'bg-[#EAE5FF] text-[#6756D9]'
                  : 'hover:text-[#242239]'
              }`}
            >
              M
            </button>
            <button
              onClick={() => setThumbSize('large')}
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                thumbSize === 'large'
                  ? 'bg-[#EAE5FF] text-[#6756D9]'
                  : 'hover:text-[#242239]'
              }`}
            >
              L
            </button>
          </div>

          {/* Collapse/Expand Toggle */}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="px-2.5 py-1.5 rounded-lg border border-[#E5E1F0] bg-white hover:bg-[#EFEDFA] text-xs font-medium text-[#242239] flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
            title={
              isCollapsed
                ? 'Expand thumbnail preview'
                : 'Collapse thumbnail preview'
            }
          >
            <span>{isCollapsed ? 'Show Thumbnails' : 'Hide'}</span>
            {isCollapsed ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Close / Dismiss */}
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#69677D] hover:text-[#D64545] hover:bg-[#EFEDFA] transition-colors cursor-pointer"
              title="Remove or change file"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Thumbnail Gallery Viewport */}
      {!isCollapsed && (
        <div className="p-4 sm:p-6 bg-white animate-fade-in">
          {isLoading ? (
            <div className="py-10 flex flex-col items-center justify-center">
              <LoadingSpinner
                size="md"
                label="Preparing PDF preview..."
                sublabel="Rendering document pages progressively in browser memory"
              />
            </div>
          ) : loadError ? (
            <div className="p-6 text-center max-w-md mx-auto bg-amber-50/60 border border-amber-200/80 rounded-xl text-xs text-amber-800">
              <AlertTriangle className="w-5 h-5 mx-auto mb-2 text-amber-600" />
              <p className="font-semibold text-sm mb-1">Preview Notice</p>
              <p className="text-amber-700 leading-relaxed">{loadError}</p>
            </div>
          ) : (
            <div>
              {/* Header Sub-bar: Instructions & Quick Stats */}
              <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#69677D] pb-3 border-b border-[#E5E1F0]">
                <div className="flex items-center gap-2">
                  <Layers className="w-3.5 h-3.5 text-[#6756D9]" />
                  <span>
                    Click any thumbnail to inspect high-resolution page content before processing.
                  </span>
                </div>
                <div className="text-[11px] font-mono text-[#89869C]">
                  {numPages} page thumbnail{numPages === 1 ? '' : 's'} ready
                </div>
              </div>

              {/* View Mode: Grid */}
              {viewMode === 'grid' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4 max-h-[460px] overflow-y-auto p-1 scrollbar-thin">
                  {pagesMeta.map((meta) => (
                    <ThumbnailCard
                      key={meta.pageNum}
                      pdfDoc={pdfDocRef.current!}
                      meta={meta}
                      size={thumbSize}
                      isSelected={activePageIndex === meta.pageNum}
                      onInspect={() => {
                        setActivePageIndex(meta.pageNum);
                        setInspectedPage(meta.pageNum);
                        onSelectPage?.(meta.pageNum);
                      }}
                    />
                  ))}
                </div>
              )}

              {/* View Mode: Horizontal Filmstrip */}
              {viewMode === 'filmstrip' && (
                <div className="flex items-center gap-3.5 overflow-x-auto pb-3 pt-1 px-1 scrollbar-thin">
                  {pagesMeta.map((meta) => (
                    <div key={meta.pageNum} className="shrink-0">
                      <ThumbnailCard
                        pdfDoc={pdfDocRef.current!}
                        meta={meta}
                        size={thumbSize}
                        isSelected={activePageIndex === meta.pageNum}
                        onInspect={() => {
                          setActivePageIndex(meta.pageNum);
                          setInspectedPage(meta.pageNum);
                          onSelectPage?.(meta.pageNum);
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* High-Resolution Page Inspector Lightbox Modal */}
      {inspectedPage !== null && pdfDocRef.current && (
        <PageInspectorModal
          pdfDoc={pdfDocRef.current}
          initialPage={inspectedPage}
          numPages={numPages}
          onClose={() => setInspectedPage(null)}
        />
      )}
    </div>
  );
}
