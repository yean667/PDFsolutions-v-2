import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Crop,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Eye,
  EyeOff,
  Trash2,
  Copy,
  Check,
  MousePointerClick,
  Layers,
  FileText,
  AlertTriangle,
} from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import {
  cropPdfDocument,
  NormalizedCropBox,
  CropScopeMode,
} from '../../services/organizeServices';
import {
  pdfjsLib,
  CMAP_URL,
  CMAP_PACKED,
  getSafePdfBytes,
  cleanupPdfDocument,
} from '../../lib/pdfjsConfig';
import { triggerDownload } from '../../lib/pdfUtils';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';
import { useUniversalWorkspace } from '../workspace/UniversalToolWorkspace';

type DragInteractionMode =
  | 'none'
  | 'draw'
  | 'move'
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w';

interface DragState {
  mode: DragInteractionMode;
  startX: number; // normalized 0..1
  startY: number; // normalized 0..1
  initialCrop: NormalizedCropBox | null;
}

const DEFAULT_CROP: NormalizedCropBox = {
  x: 0.08,
  y: 0.08,
  width: 0.84,
  height: 0.84,
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function parsePageRangeInput(input: string, maxPages: number): number[] {
  const result = new Set<number>();
  const parts = input
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-').map((s) => s.trim());
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      if (!isNaN(start) && !isNaN(end)) {
        const low = Math.max(1, Math.min(start, end));
        const high = Math.min(maxPages, Math.max(start, end));
        for (let i = low; i <= high; i++) {
          result.add(i);
        }
      }
    } else {
      const num = parseInt(part, 10);
      if (!isNaN(num) && num >= 1 && num <= maxPages) {
        result.add(num);
      }
    }
  }

  return Array.from(result).sort((a, b) => a - b);
}

export function CropTool() {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(workspace?.uploadedFile || null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(workspace?.uploadedBuffer || null);

  // PDF document & rendering state
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.0);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [isRenderingPage, setIsRenderingPage] = useState<boolean>(false);
  const [pageSizePt, setPageSizePt] = useState<{ width: number; height: number }>({
    width: 612,
    height: 792,
  });
  const [canvasDisplaySize, setCanvasDisplaySize] = useState<{ width: number; height: number }>({
    width: 612,
    height: 792,
  });

  // Crop state
  const [scopeMode, setScopeMode] = useState<CropScopeMode>('all');
  const [sharedCrop, setSharedCrop] = useState<NormalizedCropBox | null>(DEFAULT_CROP);
  const [perPageCrops, setPerPageCrops] = useState<Record<number, NormalizedCropBox>>({
    1: DEFAULT_CROP,
  });
  const [selectedPages, setSelectedPages] = useState<number[]>([1]);
  const [pageRangeText, setPageRangeText] = useState<string>('1');
  const [previewCroppedMode, setPreviewCroppedMode] = useState<boolean>(false);

  // Processing & output state
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Refs for PDF.js and interactive canvas
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewCropCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const viewportContainerRef = useRef<HTMLDivElement>(null);
  const renderTaskRef = useRef<any>(null);
  const renderSeqRef = useRef<number>(0);
  const dragStateRef = useRef<DragState>({
    mode: 'none',
    startX: 0,
    startY: 0,
    initialCrop: null,
  });
  const [activeDragMode, setActiveDragMode] = useState<DragInteractionMode>('none');

  // Suppress UniversalToolWorkspace's redundant top DocumentPreview because CropTool renders its own interactive crop canvas
  useEffect(() => {
    workspace?.setShowPreview(false);
    return () => {
      workspace?.setShowPreview(true);
    };
  }, [workspace]);

  // Sync from UniversalToolWorkspace
  useEffect(() => {
    if (workspace?.uploadedFile && workspace?.uploadedBuffer && !file) {
      setFile(workspace.uploadedFile);
      setBuffer(workspace.uploadedBuffer);
    }
  }, [workspace?.uploadedFile, workspace?.uploadedBuffer, file]);

  // Active crop box for the currently viewed page
  const activeCrop: NormalizedCropBox | null =
    scopeMode === 'all'
      ? sharedCrop
      : perPageCrops[currentPage] ?? (scopeMode !== 'individual' ? sharedCrop : null);

  // Update active crop helper based on current scopeMode
  const updateActiveCrop = useCallback(
    (newCrop: NormalizedCropBox | null) => {
      if (newCrop === null) {
        if (scopeMode === 'all') {
          setSharedCrop(null);
        } else if (scopeMode === 'individual') {
          setPerPageCrops((prev) => {
            const next = { ...prev };
            delete next[currentPage];
            return next;
          });
        } else {
          setSharedCrop(null);
          setPerPageCrops((prev) => {
            const next = { ...prev };
            delete next[currentPage];
            return next;
          });
        }
        return;
      }

      const normalized: NormalizedCropBox = {
        x: clamp(newCrop.x, 0, 0.98),
        y: clamp(newCrop.y, 0, 0.98),
        width: clamp(newCrop.width, 0.02, 1 - clamp(newCrop.x, 0, 0.98)),
        height: clamp(newCrop.height, 0.02, 1 - clamp(newCrop.y, 0, 0.98)),
      };

      setSharedCrop(normalized);
      setPerPageCrops((prev) => ({
        ...prev,
        [currentPage]: normalized,
      }));
    },
    [scopeMode, currentPage]
  );

  // Load PDF document via PDF.js
  useEffect(() => {
    if (!buffer) return;
    let active = true;

    async function loadPdf() {
      setIsLoadingDoc(true);
      setError(null);

      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
        renderTaskRef.current = null;
      }

      if (pdfDocRef.current) {
        cleanupPdfDocument(pdfDocRef.current);
        pdfDocRef.current = null;
      }

      try {
        const safeBytes = await getSafePdfBytes(buffer!);
        const loadingTask = pdfjsLib.getDocument({
          data: safeBytes,
          cMapUrl: CMAP_URL,
          cMapPacked: CMAP_PACKED,
        });
        const doc = await loadingTask.promise;

        if (!active) {
          cleanupPdfDocument(doc);
          return;
        }

        pdfDocRef.current = doc;
        setNumPages(doc.numPages);
        setCurrentPage(1);

        // Default selected pages to all pages initially
        const allPageNums = Array.from({ length: doc.numPages }, (_, i) => i + 1);
        setSelectedPages(allPageNums);
        setPageRangeText(doc.numPages > 1 ? `1-${doc.numPages}` : '1');

        // Auto-fit initial scale based on page 1 dimensions
        const firstPage = await doc.getPage(1);
        const unscaledVp = firstPage.getViewport({ scale: 1.0 });
        setPageSizePt({
          width: Math.round(unscaledVp.width * 100) / 100,
          height: Math.round(unscaledVp.height * 100) / 100,
        });

        if (viewportContainerRef.current) {
          const cw = viewportContainerRef.current.clientWidth;
          const isMobile = cw < 640;
          const availW = Math.max(isMobile ? 220 : 320, cw - (isMobile ? 24 : 64));
          const availH = 500;
          const fitScale = Math.min(availW / unscaledVp.width, availH / unscaledVp.height, 1.25);
          setScale(Number(Math.max(isMobile ? 0.25 : 0.45, fitScale).toFixed(2)));
        }

        setIsLoadingDoc(false);
      } catch (err: any) {
        if (!active) return;
        console.warn('Failed to load PDF for cropping:', err);
        setError(err?.message || 'Could not load PDF document for cropping.');
        setIsLoadingDoc(false);
      }
    }

    loadPdf();

    return () => {
      active = false;
    };
  }, [buffer]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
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

  // Render current PDF page onto main canvas
  const renderPageToCanvas = useCallback(async () => {
    if (!pdfDocRef.current || !canvasRef.current) return;
    const seq = ++renderSeqRef.current;

    try {
      setIsRenderingPage(true);

      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
          await renderTaskRef.current.promise.catch(() => {});
        } catch {}
        renderTaskRef.current = null;
      }

      if (seq !== renderSeqRef.current) return;

      const page = await pdfDocRef.current.getPage(currentPage);
      if (seq !== renderSeqRef.current || !canvasRef.current) return;

      const unscaledViewport = page.getViewport({ scale: 1.0 });
      setPageSizePt({
        width: Math.round(unscaledViewport.width * 100) / 100,
        height: Math.round(unscaledViewport.height * 100) / 100,
      });

      const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.75 : 2.5);
      const viewport = page.getViewport({ scale: scale * dpr });

      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const displayW = Math.round(viewport.width / dpr);
      const displayH = Math.round(viewport.height / dpr);

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${displayW}px`;
      canvas.style.height = `${displayH}px`;

      setCanvasDisplaySize({ width: displayW, height: displayH });

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const task = page.render({
        canvasContext: ctx,
        viewport,
        canvas: canvas as unknown as HTMLCanvasElement,
      });
      renderTaskRef.current = task;
      await task.promise;

      if (seq === renderSeqRef.current) {
        renderTaskRef.current = null;
      }
    } catch (err: any) {
      if (err?.name !== 'RenderingCancelledException') {
        console.warn('Error rendering crop page:', err);
      }
    } finally {
      if (seq === renderSeqRef.current) {
        setIsRenderingPage(false);
      }
    }
  }, [currentPage, scale]);

  useEffect(() => {
    if (!isLoadingDoc && pdfDocRef.current) {
      renderPageToCanvas();
    }
  }, [isLoadingDoc, renderPageToCanvas]);

  // Render live cropped preview canvas when previewCroppedMode is active
  useEffect(() => {
    if (!previewCroppedMode || !canvasRef.current || !previewCropCanvasRef.current) return;
    const srcCanvas = canvasRef.current;
    const dstCanvas = previewCropCanvasRef.current;
    const ctx = dstCanvas.getContext('2d');
    if (!ctx || srcCanvas.width === 0 || srcCanvas.height === 0) return;

    const crop = activeCrop ?? { x: 0, y: 0, width: 1, height: 1 };
    const sx = Math.floor(crop.x * srcCanvas.width);
    const sy = Math.floor(crop.y * srcCanvas.height);
    const sw = Math.max(1, Math.floor(crop.width * srcCanvas.width));
    const sh = Math.max(1, Math.floor(crop.height * srcCanvas.height));

    const dpr = srcCanvas.width / Math.max(1, canvasDisplaySize.width);
    dstCanvas.width = sw;
    dstCanvas.height = sh;
    dstCanvas.style.width = `${Math.round(sw / dpr)}px`;
    dstCanvas.style.height = `${Math.round(sh / dpr)}px`;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, sw, sh);
    ctx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
  }, [previewCroppedMode, activeCrop, isRenderingPage, canvasDisplaySize]);

  // Helper to convert pointer clientX/clientY to normalized [0..1] page coordinates
  const getNormalizedPointerCoords = (e: React.PointerEvent): { x: number; y: number } => {
    const el = overlayRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const x = clamp((e.clientX - rect.left) / width, 0, 1);
    const y = clamp((e.clientY - rect.top) / height, 0, 1);
    return { x, y };
  };

  // Start drawing, moving, or resizing crop selection
  const startInteraction = (
    e: React.PointerEvent,
    mode: DragInteractionMode
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    e.preventDefault();

    const overlayEl = overlayRef.current;
    if (overlayEl) {
      try {
        overlayEl.setPointerCapture(e.pointerId);
      } catch {}
    }

    const pt = getNormalizedPointerCoords(e);
    dragStateRef.current = {
      mode,
      startX: pt.x,
      startY: pt.y,
      initialCrop: activeCrop ? { ...activeCrop } : null,
    };
    setActiveDragMode(mode);

    if (mode === 'draw') {
      // Begin drawing a new selection rectangle at the pointer point
      updateActiveCrop({
        x: pt.x,
        y: pt.y,
        width: 0.02,
        height: 0.02,
      });
    }
  };

  // Handle pointer move for drawing, moving, or resizing
  const handlePointerMove = (e: React.PointerEvent) => {
    const state = dragStateRef.current;
    if (state.mode === 'none') return;
    e.preventDefault();

    const pt = getNormalizedPointerCoords(e);
    const dx = pt.x - state.startX;
    const dy = pt.y - state.startY;
    const minSize = 0.02; // Minimum 2% of page dimension

    if (state.mode === 'draw') {
      const left = clamp(Math.min(state.startX, pt.x), 0, 1 - minSize);
      const top = clamp(Math.min(state.startY, pt.y), 0, 1 - minSize);
      const right = clamp(Math.max(state.startX, pt.x), left + minSize, 1);
      const bottom = clamp(Math.max(state.startY, pt.y), top + minSize, 1);

      updateActiveCrop({
        x: left,
        y: top,
        width: right - left,
        height: bottom - top,
      });
      return;
    }

    const init = state.initialCrop;
    if (!init) return;

    if (state.mode === 'move') {
      const newX = clamp(init.x + dx, 0, 1 - init.width);
      const newY = clamp(init.y + dy, 0, 1 - init.height);
      updateActiveCrop({
        x: newX,
        y: newY,
        width: init.width,
        height: init.height,
      });
      return;
    }

    // Handle 8-direction resize (nw, n, ne, e, se, s, sw, w)
    let left = init.x;
    let top = init.y;
    let right = init.x + init.width;
    let bottom = init.y + init.height;

    if (state.mode.includes('w')) {
      left = clamp(init.x + dx, 0, right - minSize);
    }
    if (state.mode.includes('e')) {
      right = clamp(init.x + init.width + dx, left + minSize, 1);
    }
    if (state.mode.includes('n')) {
      top = clamp(init.y + dy, 0, bottom - minSize);
    }
    if (state.mode.includes('s')) {
      bottom = clamp(init.y + init.height + dy, top + minSize, 1);
    }

    updateActiveCrop({
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
    });
  };

  // End pointer interaction
  const handlePointerUp = (e: React.PointerEvent) => {
    const state = dragStateRef.current;
    if (state.mode === 'none') return;

    const overlayEl = overlayRef.current;
    if (overlayEl) {
      try {
        if (overlayEl.hasPointerCapture(e.pointerId)) {
          overlayEl.releasePointerCapture(e.pointerId);
        }
      } catch {}
    }

    // If user clicked without dragging in 'draw' mode, restore previous crop if drag was tiny
    if (state.mode === 'draw') {
      const pt = getNormalizedPointerCoords(e);
      const dist = Math.hypot(pt.x - state.startX, pt.y - state.startY);
      if (dist < 0.015 && state.initialCrop) {
        updateActiveCrop(state.initialCrop);
      }
    }

    dragStateRef.current = {
      mode: 'none',
      startX: 0,
      startY: 0,
      initialCrop: null,
    };
    setActiveDragMode('none');
  };

  // File upload handler
  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const f = files[0];
    setFile(f);
    setOutputBuffer(null);
    setError(null);
    try {
      const b = await f.arrayBuffer();
      setBuffer(b);
      setSharedCrop(DEFAULT_CROP);
      setPerPageCrops({ 1: DEFAULT_CROP });
      workspace?.setUploadedPdf(f, b);
    } catch (e: any) {
      setError(e?.message || 'Failed to read PDF file.');
    }
  };

  // Zoom controls
  const handleZoomIn = () => setScale((s) => Math.min(2.5, Number((s + 0.2).toFixed(2))));
  const handleZoomOut = () => setScale((s) => Math.max(0.25, Number((s - 0.2).toFixed(2))));
  const handleFitPage = async () => {
    if (!pdfDocRef.current || !viewportContainerRef.current) return;
    try {
      const page = await pdfDocRef.current.getPage(currentPage);
      const vp = page.getViewport({ scale: 1.0 });
      const cw = viewportContainerRef.current.clientWidth;
      const isMobile = cw < 640;
      const availW = Math.max(isMobile ? 220 : 280, cw - (isMobile ? 24 : 64));
      const availH = 500;
      const fit = Math.min(availW / vp.width, availH / vp.height, 1.5);
      setScale(Number(Math.max(isMobile ? 0.25 : 0.4, fit).toFixed(2)));
    } catch {}
  };

  // Reset / Clear selection actions
  const handleClearSelection = () => {
    updateActiveCrop(null);
    setPreviewCroppedMode(false);
  };

  const handleResetDefaultCrop = () => {
    updateActiveCrop(DEFAULT_CROP);
  };

  const handleSelectFullPage = () => {
    updateActiveCrop({ x: 0, y: 0, width: 1, height: 1 });
  };

  const handleCopyCurrentCropToAllPages = () => {
    if (!activeCrop) return;
    const nextMap: Record<number, NormalizedCropBox> = {};
    for (let i = 1; i <= numPages; i++) {
      nextMap[i] = { ...activeCrop };
    }
    setPerPageCrops(nextMap);
    setSharedCrop({ ...activeCrop });
  };

  // Toggle page selection for 'selected' mode
  const toggleSelectedPage = (pageNum: number) => {
    setSelectedPages((prev) => {
      const exists = prev.includes(pageNum);
      const next = exists ? prev.filter((p) => p !== pageNum) : [...prev, pageNum].sort((a, b) => a - b);
      setPageRangeText(next.join(', '));
      return next;
    });
  };

  const handlePageRangeTextChange = (val: string) => {
    setPageRangeText(val);
    const parsed = parsePageRangeInput(val, numPages || 1);
    if (parsed.length > 0) {
      setSelectedPages(parsed);
    }
  };

  // Numeric point adjustment handlers (kept in sync with mouse selection)
  const cropPoints = activeCrop
    ? {
        x: Math.round(activeCrop.x * pageSizePt.width),
        y: Math.round(activeCrop.y * pageSizePt.height),
        width: Math.round(activeCrop.width * pageSizePt.width),
        height: Math.round(activeCrop.height * pageSizePt.height),
        topMargin: Math.round(activeCrop.y * pageSizePt.height),
        bottomMargin: Math.round((1 - activeCrop.y - activeCrop.height) * pageSizePt.height),
        leftMargin: Math.round(activeCrop.x * pageSizePt.width),
        rightMargin: Math.round((1 - activeCrop.x - activeCrop.width) * pageSizePt.width),
      }
    : null;

  const handlePointBoxChange = (field: 'x' | 'y' | 'width' | 'height', valuePt: number) => {
    const base = activeCrop ?? { x: 0, y: 0, width: 1, height: 1 };
    const wPt = Math.max(1, pageSizePt.width);
    const hPt = Math.max(1, pageSizePt.height);

    let nx = base.x;
    let ny = base.y;
    let nw = base.width;
    let nh = base.height;

    if (field === 'x') {
      nx = clamp(valuePt / wPt, 0, 1 - nw);
    } else if (field === 'y') {
      ny = clamp(valuePt / hPt, 0, 1 - nh);
    } else if (field === 'width') {
      nw = clamp(valuePt / wPt, 0.02, 1 - nx);
    } else if (field === 'height') {
      nh = clamp(valuePt / hPt, 0.02, 1 - ny);
    }

    updateActiveCrop({ x: nx, y: ny, width: nw, height: nh });
  };

  // Execute PDF Crop
  const handleCropPdf = async () => {
    if (!buffer) return;
    setError(null);

    if (scopeMode === 'selected' && selectedPages.length === 0) {
      setError('Please select at least one page to crop.');
      return;
    }

    if (
      (scopeMode === 'all' || scopeMode === 'current') &&
      !activeCrop
    ) {
      setError('Please click and drag on the PDF preview to select a crop area first.');
      return;
    }

    if (
      scopeMode === 'individual' &&
      Object.keys(perPageCrops).length === 0
    ) {
      setError('Please draw a crop selection on at least one page before exporting.');
      return;
    }

    setIsProcessing(true);
    try {
      const croppedBytes = await cropPdfDocument(buffer, {
        mode: scopeMode,
        currentPage,
        sharedCrop: activeCrop ?? sharedCrop,
        perPageCrops,
        selectedPages,
      });
      setOutputBuffer(croppedBytes);
      setIsProcessing(false);
    } catch (err: any) {
      console.warn('Failed to crop PDF:', err);
      setError(err?.message || 'Failed to crop PDF document.');
      setIsProcessing(false);
    }
  };

  const handleResetTool = () => {
    setFile(null);
    setBuffer(null);
    setOutputBuffer(null);
    setError(null);
    setPreviewCroppedMode(false);
    workspace?.setUploadedPdf(null, null);
  };

  if (!file || !buffer) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        label="Select PDF to crop"
        sublabel="Click and drag directly on any page to select the exact area to keep"
        helperText="Interactive mouse & touch cropping · Permanent PDF page boundary adjustment"
      />
    );
  }

  if (isProcessing) {
    return (
      <ProcessingStatus statusMessage="Applying crop boundaries and recalibrating PDF page boxes..." />
    );
  }

  if (outputBuffer) {
    const scopeSummary =
      scopeMode === 'all'
        ? `All Pages (${numPages})`
        : scopeMode === 'current'
        ? `Page ${currentPage} Only`
        : scopeMode === 'individual'
        ? `${Object.keys(perPageCrops).length} Custom Page(s)`
        : `Pages: ${selectedPages.join(', ')}`;

    const dimSummary = cropPoints
      ? `${cropPoints.width} × ${cropPoints.height} pt`
      : 'Custom per-page dimensions';

    return (
      <div className="space-y-6 font-sans">
        <DownloadCard
          fileName={`cropped-${file.name}`}
          fileSize={outputBuffer.byteLength}
          originalSize={buffer.byteLength}
          onDownload={() => triggerDownload(outputBuffer, `cropped-${file.name}`)}
          onReset={handleResetTool}
          customDetails={[
            { label: 'Cropped Area', value: dimSummary },
            { label: 'Pages Cropped', value: scopeSummary },
          ]}
        />

        {/* Cropped Output Preview */}
        <div className="bg-white border border-[#dde1f0] rounded-xl p-4 shadow-2xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-[#101936]">
                Cropped PDF Document Preview
              </h4>
              <p className="text-xs text-[#56608a]">
                Verify the permanently adjusted PDF page boundaries before or after downloading.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOutputBuffer(null)}
              className="px-3 py-1.5 rounded-lg border border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] hover:bg-[#f6f7fb] text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Crop className="w-3.5 h-3.5" />
              <span>Adjust Crop Selection</span>
            </button>
          </div>
          <PdfViewer data={outputBuffer} title={`cropped-${file.name}`} initialPage={currentPage} />
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-sans">
      {/* Left Column: Interactive Mouse/Touch Crop Canvas */}
      <div className="lg:col-span-8 space-y-3">
        <div className="bg-white border border-[#dde1f0] rounded-xl overflow-hidden shadow-2xs">
          {/* Interactive Crop Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#f6f7fb] border-b border-[#dde1f0] text-xs select-none">
            {/* Document & Page Navigation */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                <div className="w-6 h-6 rounded-md bg-[#f6f7fb] flex items-center justify-center shrink-0">
                  <FileText className="w-3.5 h-3.5 text-[#2f4bff]" />
                </div>
                <span className="font-semibold text-[#101936] truncate max-w-[140px] sm:max-w-[200px]">
                  {file.name}
                </span>
              </div>

              <div className="flex items-center gap-1 bg-white px-1.5 py-0.5 rounded-lg border border-[#dde1f0]">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1 || isLoadingDoc}
                  className="p-1 rounded text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb] disabled:opacity-30 cursor-pointer"
                  title="Previous Page"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-mono font-medium text-[#101936] px-1.5 tabular-nums">
                  Page {currentPage} / {numPages || 1}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
                  disabled={currentPage >= numPages || isLoadingDoc}
                  className="p-1 rounded text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb] disabled:opacity-30 cursor-pointer"
                  title="Next Page"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Center/Right: Preview Mode & Zoom Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewCroppedMode((prev) => !prev)}
                disabled={!activeCrop}
                className={`px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 ${
                  previewCroppedMode
                    ? 'bg-[#2f4bff] border-[#2f4bff] text-white'
                    : 'bg-white border-[#dde1f0] text-[#101936] hover:bg-[#f6f7fb]'
                }`}
                title="Preview how the cropped page will look"
              >
                {previewCroppedMode ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Exit Crop Preview</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5 text-[#2f4bff]" />
                    <span>Preview Crop Result</span>
                  </>
                )}
              </button>

              {activeCrop && (
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="px-2 py-1 rounded-lg bg-white border border-[#dde1f0] text-red-600 hover:bg-red-50 text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors"
                  title="Remove crop selection"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Clear</span>
                </button>
              )}

              <div className="flex items-center gap-1 ml-1">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={scale <= 0.4}
                  className="p-1.5 rounded-lg bg-white border border-[#dde1f0] text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb] disabled:opacity-30 cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 py-1 rounded-lg bg-white border border-[#dde1f0] text-[11px] font-mono text-[#101936] tabular-nums">
                  {Math.round(scale * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={scale >= 2.5}
                  className="p-1.5 rounded-lg bg-white border border-[#dde1f0] text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb] disabled:opacity-30 cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleFitPage}
                  className="p-1.5 rounded-lg bg-white border border-[#dde1f0] text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb] cursor-pointer"
                  title="Fit Page to View"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Multi-page Quick Selector Bar (when document has > 1 page) */}
          {numPages > 1 && (
            <div className="flex items-center gap-1.5 px-3.5 py-2 bg-[#f6f7fb] border-b border-[#dde1f0] overflow-x-auto">
              <span className="text-[11px] font-semibold text-[#56608a] shrink-0 mr-1">
                Pages:
              </span>
              {Array.from({ length: numPages }, (_, i) => i + 1).map((pNum) => {
                const hasCustomCrop = Boolean(perPageCrops[pNum]);
                const isSelectedPage = currentPage === pNum;
                return (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => setCurrentPage(pNum)}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono flex items-center gap-1 shrink-0 border transition-all cursor-pointer ${
                      isSelectedPage
                        ? 'bg-[#2f4bff] text-white border-[#2f4bff] font-semibold shadow-2xs'
                        : 'bg-white text-[#101936] border-[#dde1f0] hover:bg-[#f6f7fb] hover:border-[#2f4bff]/40'
                    }`}
                  >
                    <span>p.{pNum}</span>
                    {scopeMode === 'individual' && hasCustomCrop && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelectedPage ? 'bg-white' : 'bg-[#2f4bff]'
                        }`}
                        title="Custom crop set for this page"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Canvas Viewport Container */}
          <div
            ref={viewportContainerRef}
            className="relative min-h-[480px] max-h-[640px] overflow-auto bg-[#dde1f0] p-4 sm:p-8 flex items-center justify-center select-none"
          >
            {isLoadingDoc ? (
              <div className="flex flex-col items-center gap-2 text-xs text-[#56608a]">
                <div className="w-6 h-6 border-2 border-[#2f4bff] border-t-transparent rounded-full animate-spin" />
                <span>Loading PDF page for interactive cropping...</span>
              </div>
            ) : (
              <>
                {/* Cropped Result Live Preview Canvas */}
                {previewCroppedMode && activeCrop ? (
                  <div className="flex flex-col items-center gap-3">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#101936]/85 text-white text-xs font-medium shadow-xs">
                      <Eye className="w-3.5 h-3.5 text-[#7BA4F8]" />
                      <span>
                        Cropped Result Preview — {cropPoints?.width} × {cropPoints?.height} pt
                      </span>
                    </div>
                    <div className="relative inline-block bg-white border border-[#D1D5DB] shadow-[0_8px_28px_rgba(32,41,56,0.18)]">
                      <canvas ref={previewCropCanvasRef} className="block max-w-none" />
                    </div>
                  </div>
                ) : null}

                {/* Interactive Editor Canvas & Pointer Overlay */}
                <div
                  className={`relative inline-block bg-white shadow-[0_6px_25px_rgba(32,41,56,0.16)] border border-[#D1D5DB] ${
                    previewCroppedMode && activeCrop ? 'hidden' : 'block'
                  }`}
                >
                  <canvas ref={canvasRef} className="block max-w-none pointer-events-none" />

                  {/* Interactive Mouse & Touch Crop Overlay */}
                  <div
                    ref={overlayRef}
                    onPointerDown={(e) => startInteraction(e, 'draw')}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    className="absolute inset-0 cursor-crosshair touch-none select-none"
                    style={{
                      width: `${canvasDisplaySize.width}px`,
                      height: `${canvasDisplaySize.height}px`,
                    }}
                  >
                    {activeCrop && (
                      <>
                        {/* 4 Surrounding Semi-Transparent Mask Regions (keeps interior 100% clear & unobstructed) */}
                        {/* Top Mask */}
                        <div
                          className="absolute left-0 right-0 top-0 bg-[#111827]/45 pointer-events-none"
                          style={{
                            height: `${activeCrop.y * 100}%`,
                          }}
                        />
                        {/* Bottom Mask */}
                        <div
                          className="absolute left-0 right-0 bottom-0 bg-[#111827]/45 pointer-events-none"
                          style={{
                            height: `${Math.max(0, (1 - activeCrop.y - activeCrop.height) * 100)}%`,
                          }}
                        />
                        {/* Left Mask */}
                        <div
                          className="absolute left-0 bg-[#111827]/45 pointer-events-none"
                          style={{
                            top: `${activeCrop.y * 100}%`,
                            height: `${activeCrop.height * 100}%`,
                            width: `${activeCrop.x * 100}%`,
                          }}
                        />
                        {/* Right Mask */}
                        <div
                          className="absolute right-0 bg-[#111827]/45 pointer-events-none"
                          style={{
                            top: `${activeCrop.y * 100}%`,
                            height: `${activeCrop.height * 100}%`,
                            width: `${Math.max(0, (1 - activeCrop.x - activeCrop.width) * 100)}%`,
                          }}
                        />

                        {/* Interactive Crop Box */}
                        <div
                          onPointerDown={(e) => startInteraction(e, 'move')}
                          className="absolute border-2 border-[#2f4bff] shadow-[0_0_0_1px_rgba(255,255,255,0.85)_inset] cursor-move touch-none"
                          style={{
                            left: `${activeCrop.x * 100}%`,
                            top: `${activeCrop.y * 100}%`,
                            width: `${activeCrop.width * 100}%`,
                            height: `${activeCrop.height * 100}%`,
                          }}
                        >
                          {/* Subtle Rule-of-Thirds Grid Lines while dragging/resizing */}
                          {activeDragMode !== 'none' && (
                            <div className="absolute inset-0 pointer-events-none">
                              <div className="absolute left-1/3 top-0 bottom-0 border-l border-dashed border-[#2f4bff]/60" />
                              <div className="absolute left-2/3 top-0 bottom-0 border-l border-dashed border-[#2f4bff]/60" />
                              <div className="absolute top-1/3 left-0 right-0 border-t border-dashed border-[#2f4bff]/60" />
                              <div className="absolute top-2/3 left-0 right-0 border-t border-dashed border-[#2f4bff]/60" />
                            </div>
                          )}

                          {/* Live Crop Dimension Readout Badge */}
                          {cropPoints && (
                            <div
                              className={`absolute left-1.5 ${
                                activeCrop.y > 0.07 ? '-top-7' : 'top-1.5'
                              } px-2 py-0.5 rounded bg-[#101936]/90 text-white text-[11px] font-mono whitespace-nowrap pointer-events-none shadow-xs`}
                            >
                              {cropPoints.width} × {cropPoints.height} pt (
                              {(cropPoints.width / 72).toFixed(1)}&quot; ×{' '}
                              {(cropPoints.height / 72).toFixed(1)}&quot;)
                            </div>
                          )}

                          {/* Corner Handles (NW, NE, SW, SE) */}
                          <div
                            onPointerDown={(e) => startInteraction(e, 'nw')}
                            className="absolute -top-2 -left-2 max-sm:-top-2.5 max-sm:-left-2.5 w-4 h-4 max-sm:w-5 max-sm:h-5 bg-white border-2 border-[#2f4bff] rounded-xs cursor-nwse-resize shadow-xs touch-none"
                            title="Resize Top-Left"
                          />
                          <div
                            onPointerDown={(e) => startInteraction(e, 'ne')}
                            className="absolute -top-2 -right-2 max-sm:-top-2.5 max-sm:-right-2.5 w-4 h-4 max-sm:w-5 max-sm:h-5 bg-white border-2 border-[#2f4bff] rounded-xs cursor-nesw-resize shadow-xs touch-none"
                            title="Resize Top-Right"
                          />
                          <div
                            onPointerDown={(e) => startInteraction(e, 'sw')}
                            className="absolute -bottom-2 -left-2 max-sm:-bottom-2.5 max-sm:-left-2.5 w-4 h-4 max-sm:w-5 max-sm:h-5 bg-white border-2 border-[#2f4bff] rounded-xs cursor-nesw-resize shadow-xs touch-none"
                            title="Resize Bottom-Left"
                          />
                          <div
                            onPointerDown={(e) => startInteraction(e, 'se')}
                            className="absolute -bottom-2 -right-2 max-sm:-bottom-2.5 max-sm:-right-2.5 w-4 h-4 max-sm:w-5 max-sm:h-5 bg-white border-2 border-[#2f4bff] rounded-xs cursor-nwse-resize shadow-xs touch-none"
                            title="Resize Bottom-Right"
                          />

                          {/* Edge Handles (N, S, W, E) */}
                          <div
                            onPointerDown={(e) => startInteraction(e, 'n')}
                            className="absolute -top-2 left-1/2 -translate-x-1/2 w-6 h-3.5 max-sm:w-7 max-sm:h-4 bg-white border-2 border-[#2f4bff] rounded-xs cursor-ns-resize shadow-xs touch-none"
                            title="Resize Top Edge"
                          />
                          <div
                            onPointerDown={(e) => startInteraction(e, 's')}
                            className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-6 h-3.5 max-sm:w-7 max-sm:h-4 bg-white border-2 border-[#2f4bff] rounded-xs cursor-ns-resize shadow-xs touch-none"
                            title="Resize Bottom Edge"
                          />
                          <div
                            onPointerDown={(e) => startInteraction(e, 'w')}
                            className="absolute top-1/2 -left-2 -translate-y-1/2 w-3.5 h-6 max-sm:w-4 max-sm:h-7 bg-white border-2 border-[#2f4bff] rounded-xs cursor-ew-resize shadow-xs touch-none"
                            title="Resize Left Edge"
                          />
                          <div
                            onPointerDown={(e) => startInteraction(e, 'e')}
                            className="absolute top-1/2 -right-2 -translate-y-1/2 w-3.5 h-6 max-sm:w-4 max-sm:h-7 bg-white border-2 border-[#2f4bff] rounded-xs cursor-ew-resize shadow-xs touch-none"
                            title="Resize Right Edge"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  {isRenderingPage && (
                    <div className="absolute inset-0 bg-white/40 flex items-center justify-center pointer-events-none">
                      <div className="w-5 h-5 border-2 border-[#2f4bff] border-t-transparent rounded-full animate-spin" />
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Helper Footer Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#56608a]">
          <div className="flex items-center gap-1.5">
            <MousePointerClick className="w-3.5 h-3.5 text-[#2f4bff]" />
            <span>
              Click and drag on the page to draw a crop box · Drag inside to move · Drag handles to resize
            </span>
          </div>
          <div className="font-mono text-[11px]">
            Original Page: {Math.round(pageSizePt.width)} × {Math.round(pageSizePt.height)} pt
          </div>
        </div>
      </div>

      {/* Right Column: Crop Scope, Coordinates & Export Controls */}
      <div className="lg:col-span-4 bg-white border border-[#dde1f0] rounded-xl p-5 space-y-5 shadow-2xs">
        <div className="flex items-center justify-between border-b border-[#dde1f0] pb-3">
          <div>
            <h3 className="text-base font-semibold text-[#101936] flex items-center gap-2">
              <Crop className="w-4 h-4 text-[#2f4bff]" />
              <span>Crop Settings</span>
            </h3>
            <p className="text-xs text-[#56608a] mt-0.5">
              Draw crop area on the preview or refine exact dimensions below.
            </p>
          </div>
        </div>

        {/* 1. Page Selection Scope */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-[#101936] flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#2f4bff]" />
            <span>Pages to Crop</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'all', label: 'All Pages (Same)' },
              { id: 'current', label: `Current Page (p.${currentPage})` },
              { id: 'individual', label: 'Individual Per-Page' },
              { id: 'selected', label: 'Specific Pages' },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setScopeMode(option.id as CropScopeMode)}
                className={`py-2 px-2.5 rounded-lg border text-xs font-medium transition-all cursor-pointer text-left flex items-center justify-between ${
                  scopeMode === option.id
                    ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] font-semibold'
                    : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]'
                }`}
              >
                <span className="truncate">{option.label}</span>
                {scopeMode === option.id && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            ))}
          </div>

          {/* Individual per-page mode helper */}
          {scopeMode === 'individual' && (
            <div className="p-3 rounded-lg bg-[#f6f7fb] border border-[#dde1f0] space-y-2 text-xs">
              <div className="flex items-center justify-between text-[#101936]">
                <span className="font-medium">
                  Pages with custom crop: {Object.keys(perPageCrops).length} / {numPages}
                </span>
                {activeCrop && numPages > 1 && (
                  <button
                    type="button"
                    onClick={handleCopyCurrentCropToAllPages}
                    className="text-[#2f4bff] hover:underline font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy to all</span>
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#56608a]">
                Switch pages using the toolbar above and draw a custom crop rectangle for each page you want to crop.
              </p>
            </div>
          )}

          {/* Specific pages mode selector */}
          {scopeMode === 'selected' && (
            <div className="p-3 rounded-lg bg-[#f6f7fb] border border-[#dde1f0] space-y-2.5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-[#101936] mb-1">
                  Page Range (e.g. 1, 3-5)
                </label>
                <input
                  type="text"
                  value={pageRangeText}
                  onChange={(e) => handlePageRangeTextChange(e.target.value)}
                  placeholder="1, 2, 4-6"
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#dde1f0] rounded-md font-mono text-[#101936] focus:outline-none focus:border-[#2f4bff]"
                />
              </div>
              {numPages > 1 && (
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-0.5">
                  {Array.from({ length: numPages }, (_, i) => i + 1).map((pNum) => {
                    const checked = selectedPages.includes(pNum);
                    return (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => toggleSelectedPage(pNum)}
                        className={`px-2 py-1 rounded text-[11px] font-mono border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[#2f4bff] text-white border-[#2f4bff]'
                            : 'bg-white text-[#56608a] border-[#dde1f0] hover:bg-[#f6f7fb]'
                        }`}
                      >
                        p.{pNum}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2. Selection Reset & Quick Presets */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-[#101936]">
              Selection Actions & Presets
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetDefaultCrop}
                className="text-[11px] text-[#2f4bff] hover:underline flex items-center gap-1 cursor-pointer font-medium"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Box</span>
              </button>
              {activeCrop && (
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="text-[11px] text-red-600 hover:underline flex items-center gap-1 cursor-pointer font-medium"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => updateActiveCrop({ x: 0.05, y: 0.05, width: 0.9, height: 0.9 })}
              className="py-1.5 px-2 bg-[#f6f7fb] hover:bg-[#f6f7fb] border border-[#dde1f0] rounded-lg text-xs font-medium text-[#101936] transition-colors cursor-pointer text-center"
            >
              5% Trim
            </button>
            <button
              type="button"
              onClick={() => updateActiveCrop({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 })}
              className="py-1.5 px-2 bg-[#f6f7fb] hover:bg-[#f6f7fb] border border-[#dde1f0] rounded-lg text-xs font-medium text-[#101936] transition-colors cursor-pointer text-center"
            >
              10% Trim
            </button>
            <button
              type="button"
              onClick={handleSelectFullPage}
              className="py-1.5 px-2 bg-[#f6f7fb] hover:bg-[#f6f7fb] border border-[#dde1f0] rounded-lg text-xs font-medium text-[#101936] transition-colors cursor-pointer text-center"
            >
              Full Page
            </button>
          </div>
        </div>

        {/* 3. Synchronized Crop Coordinates (Points) */}
        <div className="space-y-2.5 pt-1 border-t border-[#dde1f0]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#101936]">
              Crop Box Coordinates (pt)
            </span>
            <span className="text-[11px] font-mono text-[#56608a]">
              1 inch = 72 pt
            </span>
          </div>

          {cropPoints ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#56608a] mb-1">
                  Left Offset (X)
                </label>
                <input
                  type="number"
                  min={0}
                  max={Math.round(pageSizePt.width - 15)}
                  value={cropPoints.x}
                  onChange={(e) => handlePointBoxChange('x', Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#f6f7fb] border border-[#dde1f0] rounded-lg text-[#101936] focus:outline-none focus:border-[#2f4bff]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#56608a] mb-1">
                  Top Offset (Y)
                </label>
                <input
                  type="number"
                  min={0}
                  max={Math.round(pageSizePt.height - 15)}
                  value={cropPoints.y}
                  onChange={(e) => handlePointBoxChange('y', Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#f6f7fb] border border-[#dde1f0] rounded-lg text-[#101936] focus:outline-none focus:border-[#2f4bff]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#56608a] mb-1">
                  Crop Width
                </label>
                <input
                  type="number"
                  min={15}
                  max={Math.round(pageSizePt.width - cropPoints.x)}
                  value={cropPoints.width}
                  onChange={(e) => handlePointBoxChange('width', Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#f6f7fb] border border-[#dde1f0] rounded-lg text-[#101936] focus:outline-none focus:border-[#2f4bff]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#56608a] mb-1">
                  Crop Height
                </label>
                <input
                  type="number"
                  min={15}
                  max={Math.round(pageSizePt.height - cropPoints.y)}
                  value={cropPoints.height}
                  onChange={(e) => handlePointBoxChange('height', Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#f6f7fb] border border-[#dde1f0] rounded-lg text-[#101936] focus:outline-none focus:border-[#2f4bff]"
                />
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-[#f6f7fb] border border-dashed border-[#dde1f0] text-center text-xs text-[#56608a]">
              No crop region selected on Page {currentPage}. Click and drag on the page preview to draw a selection.
            </div>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Primary Action Buttons */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={handleCropPdf}
            className="w-full h-11 bg-[#101936] hover:bg-[#2f4bff] text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
          >
            <Crop className="w-4 h-4" />
            <span>Crop PDF Document</span>
          </button>

          <button
            type="button"
            onClick={handleResetTool}
            className="w-full py-2 text-xs font-medium text-[#56608a] hover:text-[#101936] cursor-pointer transition-colors"
          >
            Choose a different PDF file
          </button>
        </div>
      </div>
    </div>
  );
}
