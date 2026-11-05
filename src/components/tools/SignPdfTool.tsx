import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  FileSignature,
  PenTool,
  Type,
  Upload,
  RotateCcw,
  RotateCw,
  Trash2,
  Copy,
  Layers,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Bold,
  Italic,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Plus,
  Lock,
  Unlock,
  Check,
  Sparkles,
  FileText,
  Undo2,
  Eye,
  Move,
  Sliders,
  AlertTriangle,
} from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import {
  signPdfWithElements,
  SignaturePlacementElement,
  SignatureElementType,
  SignaturePageScope,
  SignatureTextAlign,
  DrawStrokePath,
} from '../../services/editServices';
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
import { LoadingSpinner } from '../ui/LoadingAnimations';

type InteractionHandle =
  | 'none'
  | 'move'
  | 'rotate'
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w';

interface ActiveInteractionState {
  handle: InteractionHandle;
  elementId: string;
  startClientX: number;
  startClientY: number;
  initialElement: SignaturePlacementElement;
}

export interface SignatureFontOption {
  id: string;
  label: string;
  category: string;
  fontFamily: string;
}

export const SIGNATURE_FONT_OPTIONS: SignatureFontOption[] = [
  {
    id: 'great-vibes',
    label: 'Great Vibes',
    category: 'Calligraphy',
    fontFamily: '"Great Vibes", cursive',
  },
  {
    id: 'dancing-script',
    label: 'Dancing Script',
    category: 'Flowing Cursive',
    fontFamily: '"Dancing Script", cursive',
  },
  {
    id: 'alex-brush',
    label: 'Alex Brush',
    category: 'Executive Script',
    fontFamily: '"Alex Brush", cursive',
  },
  {
    id: 'sacramento',
    label: 'Sacramento',
    category: 'Monoline Pen',
    fontFamily: '"Sacramento", cursive',
  },
  {
    id: 'caveat',
    label: 'Caveat',
    category: 'Handwritten',
    fontFamily: '"Caveat", cursive',
  },
  {
    id: 'pacifico',
    label: 'Pacifico',
    category: 'Brush Signature',
    fontFamily: '"Pacifico", cursive',
  },
  {
    id: 'playfair',
    label: 'Playfair Display',
    category: 'Classic Serif',
    fontFamily: '"Playfair Display", Georgia, serif',
  },
  {
    id: 'inter',
    label: 'Inter Sans',
    category: 'Modern Sans',
    fontFamily: '"Inter", sans-serif',
  },
];

const INK_COLOR_PRESETS = [
  { label: 'Midnight Ink', value: '#1E293B' },
  { label: 'Royal Blue', value: '#1D4ED8' },
  { label: 'Fountain Navy', value: '#0F172A' },
  { label: 'Violet Ink', value: '#6756D9' },
  { label: 'Crimson Stamp', value: '#B91C1C' },
  { label: 'Emerald Ink', value: '#15803D' },
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function parseCustomPagesInput(input: string, maxPages: number): number[] {
  const result = new Set<number>();
  const parts = input
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [s, e] = part.split('-').map((x) => parseInt(x.trim(), 10));
      if (!isNaN(s) && !isNaN(e)) {
        const low = Math.max(1, Math.min(s, e));
        const high = Math.min(maxPages, Math.max(s, e));
        for (let i = low; i <= high; i++) result.add(i);
      }
    } else {
      const n = parseInt(part, 10);
      if (!isNaN(n) && n >= 1 && n <= maxPages) result.add(n);
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

/**
 * Render vector stroke paths onto an offscreen transparent PNG data URL
 */
function renderStrokesToDataUrl(
  strokes: DrawStrokePath[],
  strokeColor: string,
  strokeWidth: number,
  padWidth = 440,
  padHeight = 160
): string {
  if (typeof document === 'undefined' || strokes.length === 0) return '';
  const dpr = 3;
  const canvas = document.createElement('canvas');
  canvas.width = padWidth * dpr;
  canvas.height = padHeight * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.scale(dpr, dpr);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = strokeColor || '#1E293B';
  ctx.lineWidth = strokeWidth || 3;

  for (const path of strokes) {
    if (!path.points || path.points.length === 0) continue;
    ctx.beginPath();
    const first = path.points[0];
    ctx.moveTo(first.x * padWidth, first.y * padHeight);

    if (path.points.length === 1) {
      ctx.arc(first.x * padWidth, first.y * padHeight, (strokeWidth || 3) / 2, 0, Math.PI * 2);
      ctx.fillStyle = strokeColor || '#1E293B';
      ctx.fill();
    } else {
      for (let i = 1; i < path.points.length; i++) {
        const prev = path.points[i - 1];
        const curr = path.points[i];
        const midX = ((prev.x + curr.x) / 2) * padWidth;
        const midY = ((prev.y + curr.y) / 2) * padHeight;
        ctx.quadraticCurveTo(prev.x * padWidth, prev.y * padHeight, midX, midY);
      }
      const last = path.points[path.points.length - 1];
      ctx.lineTo(last.x * padWidth, last.y * padHeight);
      ctx.stroke();
    }
  }

  return canvas.toDataURL('image/png');
}

/**
 * Render typed signature / text configuration to a high-DPI PNG data URL
 */
function renderTypedSignatureToDataUrl(params: {
  text: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  bold: boolean;
  italic: boolean;
  textAlign: SignatureTextAlign;
  widthPt: number;
  heightPt: number;
}): string {
  if (typeof document === 'undefined') return '';
  const dpr = 3;
  const wPt = Math.max(40, params.widthPt);
  const hPt = Math.max(20, params.heightPt);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(wPt * dpr);
  canvas.height = Math.round(hPt * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(dpr, dpr);

  const fontStyle = params.italic ? 'italic' : 'normal';
  const fontWeight = params.bold ? '700' : '400';
  const fontSize = Math.max(8, params.fontSize || 32);
  ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${params.fontFamily}`;
  ctx.fillStyle = params.color || '#1E293B';
  ctx.textBaseline = 'middle';
  ctx.textAlign = params.textAlign || 'center';

  const padX = 6;
  const textX =
    params.textAlign === 'left'
      ? padX
      : params.textAlign === 'right'
      ? Math.max(padX, wPt - padX)
      : wPt / 2;

  const lines = (params.text.trim() || 'Signature').split(/\r?\n/);
  const lineHeight = fontSize * 1.2;
  const totalHeight = lines.length * lineHeight;
  const startY = (hPt - totalHeight) / 2 + lineHeight / 2;

  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], textX, startY + i * lineHeight);
  }

  return canvas.toDataURL('image/png');
}

export function SignPdfTool() {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(workspace?.uploadedFile || null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(workspace?.uploadedBuffer || null);

  // PDF Document & Interactive Canvas State
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.0);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [isRenderingPage, setIsRenderingPage] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageSizePt, setPageSizePt] = useState<{ width: number; height: number }>({
    width: 612,
    height: 792,
  });
  const [canvasDisplaySize, setCanvasDisplaySize] = useState<{ width: number; height: number }>({
    width: 612,
    height: 792,
  });

  // Active Creation Tab ('type' | 'draw' | 'upload')
  const [signMode, setSignMode] = useState<SignatureElementType>('type');

  // Placed interactive elements across the PDF document
  const [elements, setElements] = useState<SignaturePlacementElement[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeHandle, setActiveHandle] = useState<InteractionHandle>('none');

  // Creator State: Type Mode
  const [typedText, setTypedText] = useState<string>('Alex Mercer');
  const [selectedFont, setSelectedFont] = useState<string>(SIGNATURE_FONT_OPTIONS[0].fontFamily);
  const [textFontSize, setTextFontSize] = useState<number>(36);
  const [textColor, setTextColor] = useState<string>('#1E293B');
  const [textBold, setTextBold] = useState<boolean>(false);
  const [textItalic, setTextItalic] = useState<boolean>(false);
  const [textAlign, setTextAlign] = useState<SignatureTextAlign>('center');

  // Creator State: Draw Mode
  const drawPadRef = useRef<HTMLCanvasElement>(null);
  const [isDrawingPad, setIsDrawingPad] = useState<boolean>(false);
  const [drawStrokes, setDrawStrokes] = useState<DrawStrokePath[]>([]);
  const currentStrokeRef = useRef<DrawStrokePath | null>(null);
  const [strokeColor, setStrokeColor] = useState<string>('#1E293B');
  const [strokeWidth, setStrokeWidth] = useState<number>(3);

  // Creator State: Upload Mode
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadedMimeType, setUploadedMimeType] = useState<'image/png' | 'image/jpeg'>('image/png');
  const [uploadedAspect, setUploadedAspect] = useState<number>(3);

  // Custom page range input text for selected element
  const [customPageInput, setCustomPageInput] = useState<string>('1');

  // Processing & Export State
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Refs for PDF.js and interactive overlay
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const viewportContainerRef = useRef<HTMLDivElement>(null);
  const renderTaskRef = useRef<any>(null);
  const renderSeqRef = useRef<number>(0);
  const interactionRef = useRef<ActiveInteractionState | null>(null);
  const hasInitializedDefaultRef = useRef<boolean>(false);

  // Suppress UniversalToolWorkspace's redundant top DocumentPreview because SignPdfTool renders its own interactive signature canvas
  useEffect(() => {
    workspace?.setShowPreview(false);
    return () => {
      workspace?.setShowPreview(true);
    };
  }, [workspace]);

  // Sync with UniversalToolWorkspace
  useEffect(() => {
    if (workspace?.uploadedFile && workspace?.uploadedBuffer && !file) {
      setFile(workspace.uploadedFile);
      setBuffer(workspace.uploadedBuffer);
    }
  }, [workspace?.uploadedFile, workspace?.uploadedBuffer, file]);

  // Currently selected element
  const selectedElement = useMemo(
    () => elements.find((el) => el.id === selectedId) || null,
    [elements, selectedId]
  );

  // Visible elements on the current page
  const currentPageElements = useMemo(() => {
    return elements.filter((el) => {
      if (el.pageScope === 'all') return true;
      if (el.pageScope === 'custom') return el.customPages.includes(currentPage);
      return el.pageNumber === currentPage;
    });
  }, [elements, currentPage]);

  // Load PDF document via PDF.js
  useEffect(() => {
    if (!buffer) return;
    let active = true;

    async function loadPdf() {
      setIsLoadingDoc(true);
      setLoadError(null);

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

        // Inspect page 1 dimensions and fit width sensibly
        const firstPage = await doc.getPage(1);
        const unscaledVp = firstPage.getViewport({ scale: 1.0 });
        const ptW = unscaledVp.width || 612;
        const ptH = unscaledVp.height || 792;
        setPageSizePt({ width: ptW, height: ptH });

        if (viewportContainerRef.current) {
          const cw = viewportContainerRef.current.clientWidth;
          const isMobile = cw < 640;
          const availW = Math.max(isMobile ? 220 : 320, cw - (isMobile ? 24 : 48));
          const fitScale = clamp(Number((availW / ptW).toFixed(2)), isMobile ? 0.25 : 0.55, 1.35);
          setScale(fitScale);
        }

        // Place an initial live draggable signature element on page 1 so the user can immediately drag/resize/customize
        if (!hasInitializedDefaultRef.current) {
          hasInitializedDefaultRef.current = true;
          const initWidthNorm = 0.34;
          const initHeightNorm = clamp((72 / ptH), 0.07, 0.16);
          const initWpt = initWidthNorm * ptW;
          const initHpt = initHeightNorm * ptH;
          const initialFont = SIGNATURE_FONT_OPTIONS[0].fontFamily;
          const initialDataUrl = renderTypedSignatureToDataUrl({
            text: 'Alex Mercer',
            fontFamily: initialFont,
            fontSize: 36,
            color: '#1E293B',
            bold: false,
            italic: false,
            textAlign: 'center',
            widthPt: initWpt,
            heightPt: initHpt,
          });

          const initialEl: SignaturePlacementElement = {
            id: `sig-${Date.now()}`,
            type: 'type',
            x: 0.54,
            y: 0.76,
            width: initWidthNorm,
            height: initHeightNorm,
            rotation: 0,
            opacity: 1,
            aspectRatio: initWpt / initHpt,
            lockAspectRatio: false,
            pageScope: 'current',
            pageNumber: 1,
            customPages: [1],
            dataUrl: initialDataUrl,
            text: 'Alex Mercer',
            fontFamily: initialFont,
            fontSize: 36,
            color: '#1E293B',
            bold: false,
            italic: false,
            textAlign: 'center',
          };

          setElements([initialEl]);
          setSelectedId(initialEl.id);
        }

        setIsLoadingDoc(false);
      } catch (err: any) {
        if (!active) return;
        console.warn('Error loading PDF in SignPdfTool:', err);
        setLoadError(err?.message || 'Unable to load PDF preview.');
        setIsLoadingDoc(false);
      }
    }

    loadPdf();

    return () => {
      active = false;
    };
  }, [buffer]);

  // Teardown PDF.js on unmount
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

  // Render active PDF page to canvas and sync overlay dimensions
  const renderPageToCanvas = useCallback(async () => {
    if (!pdfDocRef.current || !pdfCanvasRef.current) return;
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
      if (seq !== renderSeqRef.current || !pdfCanvasRef.current) return;

      const baseVp = page.getViewport({ scale: 1.0 });
      const ptW = baseVp.width || 612;
      const ptH = baseVp.height || 792;
      setPageSizePt({ width: ptW, height: ptH });

      const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.75 : 2.5);
      const viewport = page.getViewport({ scale: scale * dpr });

      const canvas = pdfCanvasRef.current;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const cssWidth = Math.floor(viewport.width / dpr);
      const cssHeight = Math.floor(viewport.height / dpr);

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;

      setCanvasDisplaySize({ width: cssWidth, height: cssHeight });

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
        console.warn('Page render warning:', err);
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

  // Synchronize creator controls when user selects an element on the PDF preview
  useEffect(() => {
    if (!selectedElement) return;
    setCustomPageInput(selectedElement.customPages.join(', ') || String(selectedElement.pageNumber));

    if (selectedElement.type === 'type') {
      setSignMode('type');
      setTypedText(selectedElement.text ?? 'Alex Mercer');
      setSelectedFont(selectedElement.fontFamily || SIGNATURE_FONT_OPTIONS[0].fontFamily);
      setTextFontSize(selectedElement.fontSize || 36);
      setTextColor(selectedElement.color || '#1E293B');
      setTextBold(Boolean(selectedElement.bold));
      setTextItalic(Boolean(selectedElement.italic));
      setTextAlign(selectedElement.textAlign || 'center');
    } else if (selectedElement.type === 'draw') {
      setSignMode('draw');
      if (selectedElement.strokeColor) setStrokeColor(selectedElement.strokeColor);
      if (selectedElement.strokeWidth) setStrokeWidth(selectedElement.strokeWidth);
      if (selectedElement.strokes) setDrawStrokes(selectedElement.strokes);
    } else if (selectedElement.type === 'upload') {
      setSignMode('upload');
      setUploadedPreviewUrl(selectedElement.dataUrl);
      setUploadedFileName(selectedElement.fileName || 'Uploaded image');
    }
  }, [selectedElement?.id]);

  // Helper to update a specific element by ID
  const updateElementById = useCallback(
    (id: string, updater: (prev: SignaturePlacementElement) => SignaturePlacementElement) => {
      setElements((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const updated = updater(item);
          // Re-render dataUrl if it is a typed signature so export & fallback stay synced
          if (updated.type === 'type') {
            const wPt = updated.width * pageSizePt.width;
            const hPt = updated.height * pageSizePt.height;
            updated.dataUrl = renderTypedSignatureToDataUrl({
              text: updated.text ?? 'Signature',
              fontFamily: updated.fontFamily || SIGNATURE_FONT_OPTIONS[0].fontFamily,
              fontSize: updated.fontSize || 36,
              color: updated.color || '#1E293B',
              bold: Boolean(updated.bold),
              italic: Boolean(updated.italic),
              textAlign: updated.textAlign || 'center',
              widthPt: wPt,
              heightPt: hPt,
            });
          }
          return updated;
        })
      );
    },
    [pageSizePt]
  );

  // Redraw the Draw Pad canvas whenever drawStrokes, strokeColor, or strokeWidth changes
  useEffect(() => {
    const canvas = drawPadRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle baseline guide
    ctx.save();
    ctx.strokeStyle = '#dde1f0';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(24, h * 0.74);
    ctx.lineTo(w - 24, h * 0.74);
    ctx.stroke();
    ctx.restore();

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeWidth;

    for (const path of drawStrokes) {
      if (!path.points || path.points.length === 0) continue;
      ctx.beginPath();
      const first = path.points[0];
      ctx.moveTo(first.x * w, first.y * h);

      if (path.points.length === 1) {
        ctx.arc(first.x * w, first.y * h, strokeWidth / 2, 0, Math.PI * 2);
        ctx.fillStyle = strokeColor;
        ctx.fill();
      } else {
        for (let i = 1; i < path.points.length; i++) {
          const prev = path.points[i - 1];
          const curr = path.points[i];
          const midX = ((prev.x + curr.x) / 2) * w;
          const midY = ((prev.y + curr.y) / 2) * h;
          ctx.quadraticCurveTo(prev.x * w, prev.y * h, midX, midY);
        }
        const last = path.points[path.points.length - 1];
        ctx.lineTo(last.x * w, last.y * h);
        ctx.stroke();
      }
    }
  }, [drawStrokes, strokeColor, strokeWidth, signMode]);

  // Draw Pad Mouse & Touch Handlers
  const getPadPoint = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const canvas = drawPadRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    return {
      x: clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1),
      y: clamp((clientY - rect.top) / Math.max(1, rect.height), 0, 1),
    };
  };

  const syncDrawStrokesToActiveElement = (
    nextStrokes: DrawStrokePath[],
    nextColor: string,
    nextWidth: number
  ) => {
    if (nextStrokes.length === 0) return;
    const dataUrl = renderStrokesToDataUrl(nextStrokes, nextColor, nextWidth);
    if (!dataUrl) return;

    if (selectedElement && selectedElement.type === 'draw') {
      updateElementById(selectedElement.id, (el) => ({
        ...el,
        dataUrl,
        strokes: nextStrokes,
        strokeColor: nextColor,
        strokeWidth: nextWidth,
      }));
    }
  };

  const handlePadStart = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const pt = getPadPoint(e);
    const newPath: DrawStrokePath = { points: [pt] };
    currentStrokeRef.current = newPath;
    setIsDrawingPad(true);
    setDrawStrokes((prev) => [...prev, newPath]);
  };

  const handlePadMove = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    if (!isDrawingPad || !currentStrokeRef.current) return;
    const pt = getPadPoint(e);
    const updatedStroke: DrawStrokePath = {
      points: [...currentStrokeRef.current.points, pt],
    };
    currentStrokeRef.current = updatedStroke;
    setDrawStrokes((prev) => {
      if (prev.length === 0) return [updatedStroke];
      return [...prev.slice(0, -1), updatedStroke];
    });
  };

  const handlePadEnd = () => {
    if (!isDrawingPad) return;
    setIsDrawingPad(false);
    currentStrokeRef.current = null;

    setDrawStrokes((latestStrokes) => {
      if (latestStrokes.length > 0) {
        const dataUrl = renderStrokesToDataUrl(latestStrokes, strokeColor, strokeWidth);
        if (selectedElement && selectedElement.type === 'draw') {
          updateElementById(selectedElement.id, (el) => ({
            ...el,
            dataUrl,
            strokes: latestStrokes,
            strokeColor,
            strokeWidth,
          }));
        }
      }
      return latestStrokes;
    });
  };

  const handleUndoStroke = () => {
    setDrawStrokes((prev) => {
      const next = prev.slice(0, -1);
      if (next.length > 0) {
        syncDrawStrokesToActiveElement(next, strokeColor, strokeWidth);
      }
      return next;
    });
  };

  const handleClearPad = () => {
    setDrawStrokes([]);
  };

  // Add a new Drawn Signature element to the current PDF page
  const handleAddDrawnSignatureToPage = () => {
    if (drawStrokes.length === 0) {
      setError('Please draw your signature on the pad first.');
      return;
    }
    setError(null);
    const dataUrl = renderStrokesToDataUrl(drawStrokes, strokeColor, strokeWidth);
    const normW = 0.32;
    const normH = clamp((normW * pageSizePt.width) / (2.75 * pageSizePt.height), 0.06, 0.25);
    const offset = (elements.length % 4) * 0.025;

    const newEl: SignaturePlacementElement = {
      id: `draw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'draw',
      x: clamp(0.52 + offset, 0.05, 1 - normW - 0.02),
      y: clamp(0.72 + offset, 0.05, 1 - normH - 0.02),
      width: normW,
      height: normH,
      rotation: 0,
      opacity: 1,
      aspectRatio: (normW * pageSizePt.width) / (normH * pageSizePt.height),
      lockAspectRatio: true,
      pageScope: 'current',
      pageNumber: currentPage,
      customPages: [currentPage],
      dataUrl,
      strokeColor,
      strokeWidth,
      strokes: drawStrokes,
    };

    setElements((prev) => [...prev, newEl]);
    setSelectedId(newEl.id);
  };

  // Add a new Typed Signature / Text element to the current PDF page
  const handleAddTypedElementToPage = () => {
    setError(null);
    const cleanText = typedText.trim() || 'Alex Mercer';
    const normW = clamp(Math.max(0.28, Math.min(0.65, (cleanText.length * textFontSize * 0.55) / pageSizePt.width)), 0.24, 0.7);
    const normH = clamp((textFontSize * 1.9) / pageSizePt.height, 0.06, 0.28);
    const wPt = normW * pageSizePt.width;
    const hPt = normH * pageSizePt.height;
    const offset = (elements.length % 4) * 0.025;

    const dataUrl = renderTypedSignatureToDataUrl({
      text: cleanText,
      fontFamily: selectedFont,
      fontSize: textFontSize,
      color: textColor,
      bold: textBold,
      italic: textItalic,
      textAlign,
      widthPt: wPt,
      heightPt: hPt,
    });

    const newEl: SignaturePlacementElement = {
      id: `type-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'type',
      x: clamp(0.35 + offset, 0.04, 1 - normW - 0.02),
      y: clamp(0.7 + offset, 0.04, 1 - normH - 0.02),
      width: normW,
      height: normH,
      rotation: 0,
      opacity: 1,
      aspectRatio: wPt / hPt,
      lockAspectRatio: false,
      pageScope: 'current',
      pageNumber: currentPage,
      customPages: [currentPage],
      dataUrl,
      text: cleanText,
      fontFamily: selectedFont,
      fontSize: textFontSize,
      color: textColor,
      bold: textBold,
      italic: textItalic,
      textAlign,
    };

    setElements((prev) => [...prev, newEl]);
    setSelectedId(newEl.id);
  };

  // Handle PNG/JPG Image or Logo Upload
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;

    const isPng = uploadedFile.type === 'image/png' || /\.png$/i.test(uploadedFile.name);
    const isJpg =
      uploadedFile.type === 'image/jpeg' ||
      uploadedFile.type === 'image/jpg' ||
      /\.jpe?g$/i.test(uploadedFile.name);

    if (!isPng && !isJpg) {
      setError('Please upload a valid PNG or JPG image.');
      return;
    }

    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const natW = Math.max(1, img.naturalWidth || 300);
        const natH = Math.max(1, img.naturalHeight || 120);
        const ratio = natW / natH;

        setUploadedPreviewUrl(dataUrl);
        setUploadedFileName(uploadedFile.name);
        setUploadedMimeType(isPng ? 'image/png' : 'image/jpeg');
        setUploadedAspect(ratio);

        // Compute normalized size on current PDF page preserving exact aspect ratio
        let wPt = Math.min(pageSizePt.width * 0.3, 190);
        let hPt = wPt / ratio;
        if (hPt > pageSizePt.height * 0.25) {
          hPt = pageSizePt.height * 0.25;
          wPt = hPt * ratio;
        }

        const normW = clamp(wPt / pageSizePt.width, 0.06, 0.85);
        const normH = clamp(hPt / pageSizePt.height, 0.04, 0.85);
        const offset = (elements.length % 4) * 0.025;

        const newEl: SignaturePlacementElement = {
          id: `upload-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'upload',
          x: clamp(0.5 + offset, 0.04, 1 - normW - 0.02),
          y: clamp(0.7 + offset, 0.04, 1 - normH - 0.02),
          width: normW,
          height: normH,
          rotation: 0,
          opacity: 1,
          aspectRatio: ratio,
          lockAspectRatio: true,
          pageScope: 'current',
          pageNumber: currentPage,
          customPages: [currentPage],
          dataUrl,
          fileName: uploadedFile.name,
          mimeType: isPng ? 'image/png' : 'image/jpeg',
        };

        setElements((prev) => [...prev, newEl]);
        setSelectedId(newEl.id);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(uploadedFile);
    e.target.value = '';
  };

  // Live updates when editing Type controls
  const handleTypePropChange = (
    changes: Partial<{
      text: string;
      fontFamily: string;
      fontSize: number;
      color: string;
      bold: boolean;
      italic: boolean;
      textAlign: SignatureTextAlign;
    }>
  ) => {
    const nextText = changes.text !== undefined ? changes.text : typedText;
    const nextFont = changes.fontFamily !== undefined ? changes.fontFamily : selectedFont;
    const nextSize = changes.fontSize !== undefined ? changes.fontSize : textFontSize;
    const nextColor = changes.color !== undefined ? changes.color : textColor;
    const nextBold = changes.bold !== undefined ? changes.bold : textBold;
    const nextItalic = changes.italic !== undefined ? changes.italic : textItalic;
    const nextAlign = changes.textAlign !== undefined ? changes.textAlign : textAlign;

    if (changes.text !== undefined) setTypedText(nextText);
    if (changes.fontFamily !== undefined) setSelectedFont(nextFont);
    if (changes.fontSize !== undefined) setTextFontSize(nextSize);
    if (changes.color !== undefined) setTextColor(nextColor);
    if (changes.bold !== undefined) setTextBold(nextBold);
    if (changes.italic !== undefined) setTextItalic(nextItalic);
    if (changes.textAlign !== undefined) setTextAlign(nextAlign);

    if (selectedElement && selectedElement.type === 'type') {
      updateElementById(selectedElement.id, (el) => {
        // Ensure box height/width accommodates larger font sizes without clipping
        const minHeightNorm = clamp((nextSize * 1.65) / pageSizePt.height, 0.04, 0.6);
        const newHeight = changes.fontSize !== undefined ? Math.max(el.height, minHeightNorm) : el.height;
        const newY = clamp(el.y, 0, Math.max(0, 1 - newHeight));
        return {
          ...el,
          y: newY,
          height: newHeight,
          text: nextText,
          fontFamily: nextFont,
          fontSize: nextSize,
          color: nextColor,
          bold: nextBold,
          italic: nextItalic,
          textAlign: nextAlign,
        };
      });
    }
  };

  // Duplicate selected element
  const handleDuplicateSelected = () => {
    if (!selectedElement) return;
    const copy: SignaturePlacementElement = {
      ...selectedElement,
      id: `${selectedElement.type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x: clamp(selectedElement.x + 0.03, 0, Math.max(0, 1 - selectedElement.width)),
      y: clamp(selectedElement.y + 0.03, 0, Math.max(0, 1 - selectedElement.height)),
      pageNumber: currentPage,
    };
    setElements((prev) => [...prev, copy]);
    setSelectedId(copy.id);
  };

  // Delete selected element
  const handleDeleteSelected = () => {
    if (!selectedId) return;
    setElements((prev) => prev.filter((el) => el.id !== selectedId));
    setSelectedId(null);
  };

  // Keyboard shortcuts for deleting or nudging selected element
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!selectedId) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        setElements((prev) => prev.filter((el) => el.id !== selectedId));
        setSelectedId(null);
      } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 0.015 : 0.003;
        const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
        updateElementById(selectedId, (el) => ({
          ...el,
          x: clamp(el.x + dx, 0, Math.max(0, 1 - el.width)),
          y: clamp(el.y + dy, 0, Math.max(0, 1 - el.height)),
        }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, updateElementById]);

  // Direct Mouse & Touch Drag / Resize / Rotate Interaction on PDF Overlay
  const startElementInteraction = (
    e: React.MouseEvent | React.TouchEvent,
    element: SignaturePlacementElement,
    handle: InteractionHandle
  ) => {
    e.stopPropagation();
    if ('button' in e && e.button !== 0) return;

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    setSelectedId(element.id);
    setActiveHandle(handle);

    interactionRef.current = {
      handle,
      elementId: element.id,
      startClientX: clientX,
      startClientY: clientY,
      initialElement: { ...element },
    };
  };

  useEffect(() => {
    if (activeHandle === 'none') return;

    const handleMove = (clientX: number, clientY: number) => {
      const state = interactionRef.current;
      const overlay = overlayRef.current;
      if (!state || !overlay) return;

      const rect = overlay.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const { handle, elementId, startClientX, startClientY, initialElement } = state;

      // 1. Move interaction
      if (handle === 'move') {
        const dx = (clientX - startClientX) / rect.width;
        const dy = (clientY - startClientY) / rect.height;

        const nextX = clamp(initialElement.x + dx, 0, Math.max(0, 1 - initialElement.width));
        const nextY = clamp(initialElement.y + dy, 0, Math.max(0, 1 - initialElement.height));

        updateElementById(elementId, (el) => ({
          ...el,
          x: Number(nextX.toFixed(4)),
          y: Number(nextY.toFixed(4)),
        }));
        return;
      }

      // 2. Rotate interaction around element center
      if (handle === 'rotate') {
        const centerX = rect.left + (initialElement.x + initialElement.width / 2) * rect.width;
        const centerY = rect.top + (initialElement.y + initialElement.height / 2) * rect.height;
        const angleRad = Math.atan2(clientY - centerY, clientX - centerX);
        let deg = Math.round((angleRad * 180) / Math.PI + 90);
        deg = ((deg + 540) % 360) - 180;

        // Magnetic snap to 0, ±45, ±90, ±135, ±180 within 3 degrees
        const snapAngles = [-180, -135, -90, -45, 0, 45, 90, 135, 180];
        for (const snap of snapAngles) {
          if (Math.abs(deg - snap) <= 3) {
            deg = snap === -180 ? 180 : snap;
            break;
          }
        }

        updateElementById(elementId, (el) => ({
          ...el,
          rotation: deg,
        }));
        return;
      }

      // 3. Resize interaction (corner & edge handles, accounting for element rotation)
      const deltaPxX = clientX - startClientX;
      const deltaPxY = clientY - startClientY;
      const rad = ((initialElement.rotation || 0) * Math.PI) / 180;
      const localPxX = deltaPxX * Math.cos(rad) + deltaPxY * Math.sin(rad);
      const localPxY = -deltaPxX * Math.sin(rad) + deltaPxY * Math.cos(rad);

      const dx = localPxX / rect.width;
      const dy = localPxY / rect.height;

      const minW = 0.04;
      const minH = 0.025;

      let newX = initialElement.x;
      let newY = initialElement.y;
      let newW = initialElement.width;
      let newH = initialElement.height;

      const isCorner = handle === 'nw' || handle === 'ne' || handle === 'sw' || handle === 'se';
      const shouldLockRatio =
        initialElement.lockAspectRatio || (isCorner && initialElement.type !== 'type');

      if (handle.includes('e')) {
        newW = clamp(initialElement.width + dx, minW, 1 - initialElement.x);
      }
      if (handle.includes('w')) {
        const maxLeftDelta = initialElement.width - minW;
        const clampedDx = clamp(dx, -initialElement.x, maxLeftDelta);
        newX = initialElement.x + clampedDx;
        newW = initialElement.width - clampedDx;
      }
      if (handle.includes('s')) {
        newH = clamp(initialElement.height + dy, minH, 1 - initialElement.y);
      }
      if (handle.includes('n')) {
        const maxTopDelta = initialElement.height - minH;
        const clampedDy = clamp(dy, -initialElement.y, maxTopDelta);
        newY = initialElement.y + clampedDy;
        newH = initialElement.height - clampedDy;
      }

      if (shouldLockRatio && initialElement.aspectRatio > 0) {
        // Maintain visual point aspect ratio: (newW * pageSizePt.width) / (newH * pageSizePt.height) = aspectRatio
        const normRatio =
          initialElement.aspectRatio * (pageSizePt.height / Math.max(1, pageSizePt.width));

        if (handle === 'n' || handle === 's') {
          newW = clamp(newH * normRatio, minW, 1 - newX);
          newH = newW / normRatio;
        } else {
          newH = clamp(newW / normRatio, minH, 1 - newY);
          newW = newH * normRatio;
        }

        if (handle.includes('n')) {
          newY = clamp(initialElement.y + (initialElement.height - newH), 0, 1 - newH);
        }
        if (handle.includes('w')) {
          newX = clamp(initialElement.x + (initialElement.width - newW), 0, 1 - newW);
        }
      }

      updateElementById(elementId, (el) => {
        let nextFontSize = el.fontSize;
        if (el.type === 'type' && isCorner && initialElement.fontSize) {
          const scaleFactor = newH / Math.max(0.01, initialElement.height);
          nextFontSize = Math.round(clamp(initialElement.fontSize * scaleFactor, 10, 110));
          setTextFontSize(nextFontSize);
        }
        return {
          ...el,
          x: Number(newX.toFixed(4)),
          y: Number(newY.toFixed(4)),
          width: Number(newW.toFixed(4)),
          height: Number(newH.toFixed(4)),
          fontSize: nextFontSize,
        };
      });
    };

    const onMouseMove = (e: MouseEvent) => handleMove(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        e.preventDefault();
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onEnd = () => {
      interactionRef.current = null;
      setActiveHandle('none');
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onEnd);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onEnd);
    };
  }, [activeHandle, pageSizePt, updateElementById]);

  // File drop handler
  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const f = files[0];
    setFile(f);
    setOutputBuffer(null);
    setError(null);
    hasInitializedDefaultRef.current = false;
    try {
      const b = await f.arrayBuffer();
      setBuffer(b);
      workspace?.setUploadedPdf(f, b);
    } catch (e: any) {
      setError(e?.message || 'Failed to read PDF file.');
    }
  };

  // Zoom controls
  const handleZoomIn = () => setScale((prev) => clamp(Number((prev + 0.2).toFixed(2)), 0.25, 2.6));
  const handleZoomOut = () => setScale((prev) => clamp(Number((prev - 0.2).toFixed(2)), 0.25, 2.6));
  const handleFitWidth = () => {
    if (!viewportContainerRef.current) return;
    const cw = viewportContainerRef.current.clientWidth;
    const isMobile = cw < 640;
    const availW = Math.max(isMobile ? 220 : 300, cw - (isMobile ? 24 : 48));
    const fitScale = clamp(Number((availW / Math.max(1, pageSizePt.width)).toFixed(2)), isMobile ? 0.25 : 0.45, 2.0);
    setScale(fitScale);
  };

  // Export Signed PDF
  const handleExportSignedPdf = async () => {
    if (!buffer || !file) return;
    if (elements.length === 0) {
      setError('Please add at least one signature, text, or image to the document before exporting.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const signedBytes = await signPdfWithElements(buffer, elements);
      setOutputBuffer(signedBytes);
      setIsProcessing(false);
    } catch (err: any) {
      console.error('Failed to sign PDF:', err);
      setError(err?.message || 'Failed to apply signatures to PDF.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setBuffer(null);
    setOutputBuffer(null);
    setElements([]);
    setSelectedId(null);
    setError(null);
    hasInitializedDefaultRef.current = false;
    workspace?.setUploadedPdf(null, null);
  };

  if (!file || !buffer) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        label="Select PDF Document to Sign"
        sublabel="or drop your contract, agreement, invoice, or form to sign visually"
        helperText="Drag-and-drop signatures, cursive text & stamps directly on the page · 100% private in-browser processing"
      />
    );
  }

  if (isProcessing) {
    return <ProcessingStatus statusMessage="Applying signatures, fonts, and stamps to your PDF..." />;
  }

  if (outputBuffer) {
    return (
      <DownloadCard
        fileName={`signed-${file.name}`}
        fileSize={outputBuffer.byteLength}
        originalSize={buffer.byteLength}
        onDownload={() => triggerDownload(outputBuffer, `signed-${file.name}`)}
        onReset={handleReset}
        downloadLabel="Download Signed PDF"
        successMessage="Your document has been signed and exported with exact layout fidelity."
        customDetails={[
          { label: 'Elements Applied', value: `${elements.length} ${elements.length === 1 ? 'Element' : 'Elements'}` },
          { label: 'Document Pages', value: `${numPages} ${numPages === 1 ? 'Page' : 'Pages'}` },
        ]}
      />
    );
  }

  // Screen pixel to PDF point ratio for accurate live typography scaling
  const pxPerPt = canvasDisplaySize.width / Math.max(1, pageSizePt.width);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-sans select-none">
      {/* Left / Main Workspace: Interactive PDF Preview Canvas (7 cols on lg) */}
      <div className="lg:col-span-7 xl:col-span-8 flex flex-col bg-white border border-[#dde1f0] rounded-2xl overflow-hidden shadow-xs">
        {/* Top Canvas Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#f6f7fb] border-b border-[#dde1f0] text-xs">
          {/* Document Info & Page Switcher */}
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#f6f7fb] flex items-center justify-center shrink-0">
              <FileText className="w-3.5 h-3.5 text-[#2f4bff]" />
            </div>
            <span className="font-semibold text-[#101936] truncate max-w-[150px] sm:max-w-[210px]">
              {file.name}
            </span>

            <div className="flex items-center gap-1 bg-white px-1.5 py-0.5 rounded-lg border border-[#dde1f0] ml-1">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1 || isLoadingDoc}
                className="p-1 rounded text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb] disabled:opacity-30 cursor-pointer transition-colors"
                title="Previous Page"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-mono font-semibold text-[#101936] px-1.5 tabular-nums">
                Page {currentPage} / {numPages || 1}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
                disabled={currentPage >= numPages || isLoadingDoc}
                className="p-1 rounded text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb] disabled:opacity-30 cursor-pointer transition-colors"
                title="Next Page"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={scale <= 0.45}
              className="p-1.5 rounded-lg bg-white border border-[#dde1f0] text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb] disabled:opacity-30 cursor-pointer transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setScale(1.0)}
              className="px-2 py-1 rounded-lg bg-white border border-[#dde1f0] text-[11px] font-mono font-medium text-[#101936] hover:bg-[#f6f7fb] cursor-pointer transition-colors"
              title="Reset Zoom to 100%"
            >
              {Math.round(scale * 100)}%
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={scale >= 2.5}
              className="p-1.5 rounded-lg bg-white border border-[#dde1f0] text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb] disabled:opacity-30 cursor-pointer transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleFitWidth}
              className="p-1.5 rounded-lg bg-white border border-[#dde1f0] text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb] cursor-pointer transition-colors"
              title="Fit to Width"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Instruction Subbar */}
        <div className="px-4 py-2 bg-white border-b border-[#dde1f0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#56608a]">
          <div className="flex items-center gap-1.5">
            <Move className="w-3.5 h-3.5 text-[#2f4bff]" />
            <span>
              Drag any signature, text, or logo on the page · Grab handles to resize or rotate
            </span>
          </div>
          <span className="font-mono text-[#2f4bff] font-medium">
            {currentPageElements.length} {currentPageElements.length === 1 ? 'item' : 'items'} on Page {currentPage}
          </span>
        </div>

        {/* Scrollable Interactive PDF Canvas Viewport */}
        <div
          ref={viewportContainerRef}
          onMouseDown={() => setSelectedId(null)}
          className="relative flex-1 min-h-[520px] max-h-[740px] overflow-auto bg-[#f6f7fb] p-4 sm:p-8 flex items-start justify-center"
        >
          {isLoadingDoc ? (
            <div className="my-auto">
              <LoadingSpinner
                size="md"
                label="Loading interactive PDF workspace..."
                sublabel="Preparing high-resolution page canvas"
              />
            </div>
          ) : loadError ? (
            <div className="my-auto text-center p-6 max-w-sm text-xs text-red-600 bg-white border border-red-200 rounded-xl shadow-xs">
              <AlertTriangle className="w-6 h-6 mx-auto mb-2 text-red-500" />
              <p className="font-semibold mb-1">Preview Unavailable</p>
              <p className="text-[#56608a]">{loadError}</p>
            </div>
          ) : (
            <div
              className="relative inline-block bg-white shadow-[0_10px_30px_rgba(36,34,57,0.14),0_2px_6px_rgba(36,34,57,0.06)] border border-[#dde1f0] rounded-xs"
              style={{
                width: `${canvasDisplaySize.width}px`,
                height: `${canvasDisplaySize.height}px`,
              }}
            >
              {/* Rendered PDF Page Canvas */}
              <canvas ref={pdfCanvasRef} className="block pointer-events-none" />

              {/* Interactive Direct-Manipulation Overlay Layer */}
              <div
                ref={overlayRef}
                className="absolute inset-0 overflow-visible"
                style={{
                  width: `${canvasDisplaySize.width}px`,
                  height: `${canvasDisplaySize.height}px`,
                }}
              >
                {currentPageElements.map((el) => {
                  const isSelected = el.id === selectedId;
                  const leftPx = el.x * canvasDisplaySize.width;
                  const topPx = el.y * canvasDisplaySize.height;
                  const widthPx = el.width * canvasDisplaySize.width;
                  const heightPx = el.height * canvasDisplaySize.height;
                  const scaledFontSizePx = Math.max(8, (el.fontSize || 36) * pxPerPt);

                  return (
                    <div
                      key={el.id}
                      onMouseDown={(e) => startElementInteraction(e, el, 'move')}
                      onTouchStart={(e) => startElementInteraction(e, el, 'move')}
                      style={{
                        position: 'absolute',
                        left: `${leftPx}px`,
                        top: `${topPx}px`,
                        width: `${widthPx}px`,
                        height: `${heightPx}px`,
                        transform: `rotate(${el.rotation || 0}deg)`,
                        transformOrigin: 'center center',
                        zIndex: isSelected ? 30 : 10,
                      }}
                      className={`group cursor-move touch-none transition-shadow ${
                        isSelected
                          ? 'ring-2 ring-[#2f4bff] bg-[#2f4bff]/[0.04] shadow-sm'
                          : 'hover:ring-1 hover:ring-[#2f4bff]/60 hover:bg-[#2f4bff]/[0.02]'
                      }`}
                    >
                      {/* Element Visual Content */}
                      <div
                        className="w-full h-full flex items-center overflow-hidden pointer-events-none select-none"
                        style={{
                          opacity: el.opacity ?? 1,
                          justifyContent:
                            el.type === 'type'
                              ? el.textAlign === 'left'
                                ? 'flex-start'
                                : el.textAlign === 'right'
                                ? 'flex-end'
                                : 'center'
                              : 'center',
                        }}
                      >
                        {el.type === 'type' ? (
                          <div
                            className="w-full px-1.5 whitespace-pre-wrap break-words leading-[1.2]"
                            style={{
                              fontFamily: el.fontFamily || SIGNATURE_FONT_OPTIONS[0].fontFamily,
                              fontSize: `${scaledFontSizePx}px`,
                              color: el.color || '#1E293B',
                              fontWeight: el.bold ? 700 : 400,
                              fontStyle: el.italic ? 'italic' : 'normal',
                              textAlign: el.textAlign || 'center',
                            }}
                          >
                            {el.text || 'Signature'}
                          </div>
                        ) : (
                          <img
                            src={el.dataUrl}
                            alt={el.type === 'draw' ? 'Drawn signature' : el.fileName || 'Uploaded image'}
                            draggable={false}
                            className={`w-full h-full ${
                              el.lockAspectRatio ? 'object-contain' : 'object-fill'
                            }`}
                          />
                        )}
                      </div>

                      {/* Selection Bounding Box Handles & Rotation Control */}
                      {isSelected && (
                        <>
                          {/* Top Rotation Stem & Handle */}
                          <div className="absolute left-1/2 -top-8 -translate-x-1/2 flex flex-col items-center">
                            <div
                              onMouseDown={(e) => startElementInteraction(e, el, 'rotate')}
                              onTouchStart={(e) => startElementInteraction(e, el, 'rotate')}
                              title="Drag to rotate"
                              className="w-6 h-6 rounded-full bg-white border-2 border-[#2f4bff] text-[#2f4bff] shadow-md flex items-center justify-center cursor-grab active:cursor-grabbing hover:bg-[#2f4bff] hover:text-white transition-colors"
                            >
                              <RotateCw className="w-3 h-3" />
                            </div>
                            <div className="w-0.5 h-2 bg-[#2f4bff]" />
                          </div>

                          {/* Live Rotation Degree Pill while rotating */}
                          {activeHandle === 'rotate' && (
                            <div className="absolute left-1/2 -top-14 -translate-x-1/2 px-2 py-0.5 rounded bg-[#101936] text-white text-[10px] font-mono whitespace-nowrap shadow-md">
                              {el.rotation}°
                            </div>
                          )}

                          {/* 4 Corner Handles (Touch-friendly 24x24 hit targets around 12x12 visual nodes) */}
                          {(
                            [
                              { id: 'nw', pos: '-top-3 -left-3 cursor-nwse-resize' },
                              { id: 'ne', pos: '-top-3 -right-3 cursor-nesw-resize' },
                              { id: 'sw', pos: '-bottom-3 -left-3 cursor-nesw-resize' },
                              { id: 'se', pos: '-bottom-3 -right-3 cursor-nwse-resize' },
                            ] as const
                          ).map((h) => (
                            <div
                              key={h.id}
                              onMouseDown={(e) => startElementInteraction(e, el, h.id)}
                              onTouchStart={(e) => startElementInteraction(e, el, h.id)}
                              className={`absolute ${h.pos} w-6 h-6 flex items-center justify-center z-20`}
                            >
                              <div className="w-3.5 h-3.5 rounded-full bg-white border-2 border-[#2f4bff] shadow-xs hover:scale-110 transition-transform" />
                            </div>
                          ))}

                          {/* 4 Edge Handles (n, s, e, w) */}
                          <div
                            onMouseDown={(e) => startElementInteraction(e, el, 'n')}
                            onTouchStart={(e) => startElementInteraction(e, el, 'n')}
                            className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-7 h-5 flex items-center justify-center cursor-ns-resize z-20"
                          >
                            <div className="w-4 h-1.5 rounded-full bg-white border border-[#2f4bff] shadow-2xs" />
                          </div>
                          <div
                            onMouseDown={(e) => startElementInteraction(e, el, 's')}
                            onTouchStart={(e) => startElementInteraction(e, el, 's')}
                            className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 w-7 h-5 flex items-center justify-center cursor-ns-resize z-20"
                          >
                            <div className="w-4 h-1.5 rounded-full bg-white border border-[#2f4bff] shadow-2xs" />
                          </div>
                          <div
                            onMouseDown={(e) => startElementInteraction(e, el, 'w')}
                            onTouchStart={(e) => startElementInteraction(e, el, 'w')}
                            className="absolute top-1/2 -left-2.5 -translate-y-1/2 w-5 h-7 flex items-center justify-center cursor-ew-resize z-20"
                          >
                            <div className="w-1.5 h-4 rounded-full bg-white border border-[#2f4bff] shadow-2xs" />
                          </div>
                          <div
                            onMouseDown={(e) => startElementInteraction(e, el, 'e')}
                            onTouchStart={(e) => startElementInteraction(e, el, 'e')}
                            className="absolute top-1/2 -right-2.5 -translate-y-1/2 w-5 h-7 flex items-center justify-center cursor-ew-resize z-20"
                          >
                            <div className="w-1.5 h-4 rounded-full bg-white border border-[#2f4bff] shadow-2xs" />
                          </div>

                          {/* Floating Quick Action Bar below element */}
                          <div
                            onMouseDown={(e) => e.stopPropagation()}
                            onTouchStart={(e) => e.stopPropagation()}
                            style={{
                              transform: `rotate(${-(el.rotation || 0)}deg)`,
                            }}
                            className="absolute left-1/2 -bottom-11 -translate-x-1/2 flex items-center gap-1 bg-[#101936] text-white px-2 py-1 rounded-lg shadow-lg text-[11px] whitespace-nowrap z-40"
                          >
                            <button
                              type="button"
                              onClick={handleDuplicateSelected}
                              className="p-1 rounded hover:bg-white/15 cursor-pointer transition-colors"
                              title="Duplicate Element"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateElementById(el.id, (item) => ({
                                  ...item,
                                  rotation: ((item.rotation || 0) + 45 + 540) % 360 - 180,
                                }))
                              }
                              className="p-1 rounded hover:bg-white/15 cursor-pointer transition-colors"
                              title="Rotate +45°"
                            >
                              <RotateCw className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateElementById(el.id, (item) => ({
                                  ...item,
                                  pageScope: item.pageScope === 'all' ? 'current' : 'all',
                                }))
                              }
                              className={`px-1.5 py-0.5 rounded text-[10px] font-medium cursor-pointer transition-colors ${
                                el.pageScope === 'all'
                                  ? 'bg-[#2f4bff] text-white'
                                  : 'hover:bg-white/15 text-white/85'
                              }`}
                              title="Toggle Apply to All Pages"
                            >
                              {el.pageScope === 'all' ? 'All Pages' : '1 Page'}
                            </button>
                            <div className="w-px h-3.5 bg-white/20 mx-0.5" />
                            <button
                              type="button"
                              onClick={handleDeleteSelected}
                              className="p-1 rounded text-red-300 hover:bg-red-500/25 hover:text-red-200 cursor-pointer transition-colors"
                              title="Delete Element"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              {isRenderingPage && (
                <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] flex items-center justify-center pointer-events-none">
                  <LoadingSpinner size="sm" />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Studio Panel: Signature Creation + Contextual Element Properties (5 cols on lg) */}
      <div className="lg:col-span-5 xl:col-span-4 space-y-4">
        {/* Card 1: Create or Edit Signature / Text / Logo */}
        <div className="bg-white border border-[#dde1f0] rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#101936] flex items-center gap-2">
                <FileSignature className="w-4 h-4 text-[#2f4bff]" />
                <span>Signature & Stamp Studio</span>
              </h3>
              <p className="text-[11px] text-[#56608a] mt-0.5">
                Type cursive, draw by hand, or upload a PNG/JPG logo
              </p>
            </div>
          </div>

          {/* Mode Tabs: Type | Draw | Upload */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#f6f7fb] border border-[#dde1f0] rounded-xl">
            <button
              type="button"
              onClick={() => setSignMode('type')}
              className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer transition-all ${
                signMode === 'type'
                  ? 'bg-[#2f4bff] text-white shadow-2xs'
                  : 'text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb]/60'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>Type</span>
            </button>
            <button
              type="button"
              onClick={() => setSignMode('draw')}
              className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer transition-all ${
                signMode === 'draw'
                  ? 'bg-[#2f4bff] text-white shadow-2xs'
                  : 'text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb]/60'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Draw</span>
            </button>
            <button
              type="button"
              onClick={() => setSignMode('upload')}
              className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer transition-all ${
                signMode === 'upload'
                  ? 'bg-[#2f4bff] text-white shadow-2xs'
                  : 'text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb]/60'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload</span>
            </button>
          </div>

          {/* ==================== TYPE MODE ==================== */}
          {signMode === 'type' && (
            <div className="space-y-3.5">
              {/* Signature Text Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-[#101936]">
                    Signature or Custom Text
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        handleTypePropChange({
                          text: new Date().toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          }),
                        })
                      }
                      className="text-[10px] px-1.5 py-0.5 rounded bg-[#f6f7fb] text-[#2f4bff] hover:bg-[#f6f7fb] font-medium cursor-pointer"
                    >
                      + Today's Date
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={typedText}
                  onChange={(e) => handleTypePropChange({ text: e.target.value })}
                  placeholder="Type your signature or text..."
                  className="w-full h-9 px-3 bg-[#f6f7fb] border border-[#dde1f0] rounded-xl text-xs font-medium text-[#101936] outline-none focus:border-[#2f4bff] focus:bg-white transition-colors"
                />
              </div>

              {/* Font Family Grid (Cursive, Handwritten, Serif, Sans) */}
              <div>
                <label className="text-[11px] font-semibold text-[#101936] block mb-1.5">
                  Font Style
                </label>
                <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
                  {SIGNATURE_FONT_OPTIONS.map((font) => {
                    const isActive = selectedFont === font.fontFamily;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() => handleTypePropChange({ fontFamily: font.fontFamily })}
                        className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                          isActive
                            ? 'border-[#2f4bff] bg-[#f6f7fb] ring-1 ring-[#2f4bff]/30'
                            : 'border-[#dde1f0] bg-white hover:border-[#2f4bff]/40 hover:bg-[#f6f7fb]/50'
                        }`}
                      >
                        <div
                          className="text-base truncate leading-tight text-[#101936]"
                          style={{
                            fontFamily: font.fontFamily,
                            color: isActive ? textColor : '#101936',
                          }}
                        >
                          {typedText.trim() || 'Alex Mercer'}
                        </div>
                        <div className="text-[9px] text-[#56608a] mt-0.5 flex items-center justify-between">
                          <span>{font.label}</span>
                          <span className="text-[#2f4bff] font-medium">{font.category}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Font Size, Bold/Italic, and Alignment */}
              <div className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-5">
                  <label className="text-[11px] font-semibold text-[#101936] block mb-1">
                    Font Size ({textFontSize}pt)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="range"
                      min={12}
                      max={84}
                      value={textFontSize}
                      onChange={(e) => handleTypePropChange({ fontSize: Number(e.target.value) })}
                      className="w-full accent-[#2f4bff] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Bold & Italic Toggles */}
                <div className="col-span-3 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleTypePropChange({ bold: !textBold })}
                    className={`flex-1 h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                      textBold
                        ? 'bg-[#2f4bff] border-[#2f4bff] text-white'
                        : 'bg-white border-[#dde1f0] text-[#56608a] hover:bg-[#f6f7fb]'
                    }`}
                    title="Bold"
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTypePropChange({ italic: !textItalic })}
                    className={`flex-1 h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                      textItalic
                        ? 'bg-[#2f4bff] border-[#2f4bff] text-white'
                        : 'bg-white border-[#dde1f0] text-[#56608a] hover:bg-[#f6f7fb]'
                    }`}
                    title="Italic"
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Text Alignment: Left, Center, Right */}
                <div className="col-span-4 flex items-center gap-1">
                  {(
                    [
                      { align: 'left', icon: AlignLeft, label: 'Align Left' },
                      { align: 'center', icon: AlignCenter, label: 'Align Center' },
                      { align: 'right', icon: AlignRight, label: 'Align Right' },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = textAlign === item.align;
                    return (
                      <button
                        key={item.align}
                        type="button"
                        onClick={() => handleTypePropChange({ textAlign: item.align })}
                        className={`flex-1 h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#2f4bff] border-[#2f4bff] text-white'
                            : 'bg-white border-[#dde1f0] text-[#56608a] hover:bg-[#f6f7fb]'
                        }`}
                        title={item.label}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Text Color Picker + Presets */}
              <div>
                <label className="text-[11px] font-semibold text-[#101936] block mb-1.5">
                  Text Color
                </label>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {INK_COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => handleTypePropChange({ color: preset.value })}
                        title={preset.label}
                        className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                          textColor.toLowerCase() === preset.value.toLowerCase()
                            ? 'scale-110 ring-2 ring-[#2f4bff] ring-offset-1 border-white'
                            : 'border-black/15 hover:scale-105'
                        }`}
                        style={{ backgroundColor: preset.value }}
                      />
                    ))}
                  </div>
                  <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f6f7fb] border border-[#dde1f0] text-[11px] font-mono text-[#101936] cursor-pointer hover:border-[#2f4bff]">
                    <input
                      type="color"
                      value={textColor}
                      onChange={(e) => handleTypePropChange({ color: e.target.value })}
                      className="w-4 h-4 rounded border-0 cursor-pointer bg-transparent"
                    />
                    <span>{textColor.toUpperCase()}</span>
                  </label>
                </div>
              </div>

              {/* Add Another Typed Signature Button */}
              <button
                type="button"
                onClick={handleAddTypedElementToPage}
                className="w-full h-9 rounded-xl bg-[#f6f7fb] hover:bg-[#f6f7fb] text-[#2f4bff] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Typed Signature to Page {currentPage}</span>
              </button>
            </div>
          )}

          {/* ==================== DRAW MODE ==================== */}
          {signMode === 'draw' && (
            <div className="space-y-3.5">
              <div className="relative border border-[#dde1f0] rounded-xl bg-[#f6f7fb] p-1 overflow-hidden">
                <canvas
                  ref={drawPadRef}
                  width={440}
                  height={160}
                  onMouseDown={handlePadStart}
                  onMouseMove={handlePadMove}
                  onMouseUp={handlePadEnd}
                  onMouseLeave={handlePadEnd}
                  onTouchStart={handlePadStart}
                  onTouchMove={handlePadMove}
                  onTouchEnd={handlePadEnd}
                  className="w-full h-36 bg-white rounded-lg cursor-crosshair touch-none"
                />
                {drawStrokes.length === 0 && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-xs text-[#56608a]">
                    Sign here with mouse or touch
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={handleUndoStroke}
                  disabled={drawStrokes.length === 0}
                  className="text-[#56608a] hover:text-[#101936] disabled:opacity-35 font-medium flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>Undo Stroke</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearPad}
                  disabled={drawStrokes.length === 0}
                  className="text-[#56608a] hover:text-red-600 disabled:opacity-35 font-medium flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Pad</span>
                </button>
              </div>

              {/* Ink Color & Stroke Width */}
              <div className="space-y-2.5 pt-1 border-t border-[#dde1f0]">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-[#101936]">Ink Color</label>
                  <div className="flex items-center gap-1.5">
                    {INK_COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => {
                          setStrokeColor(preset.value);
                          syncDrawStrokesToActiveElement(drawStrokes, preset.value, strokeWidth);
                        }}
                        title={preset.label}
                        className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                          strokeColor.toLowerCase() === preset.value.toLowerCase()
                            ? 'scale-110 ring-2 ring-[#2f4bff] ring-offset-1 border-white'
                            : 'border-black/15 hover:scale-105'
                        }`}
                        style={{ backgroundColor: preset.value }}
                      />
                    ))}
                    <input
                      type="color"
                      value={strokeColor}
                      onChange={(e) => {
                        setStrokeColor(e.target.value);
                        syncDrawStrokesToActiveElement(drawStrokes, e.target.value, strokeWidth);
                      }}
                      className="w-5 h-5 rounded border-0 cursor-pointer bg-transparent"
                      title="Custom Ink Color"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-semibold text-[#101936]">Stroke Thickness</span>
                    <span className="font-mono text-[#56608a]">{strokeWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={1.5}
                    max={8}
                    step={0.5}
                    value={strokeWidth}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setStrokeWidth(val);
                      syncDrawStrokesToActiveElement(drawStrokes, strokeColor, val);
                    }}
                    className="w-full accent-[#2f4bff] cursor-pointer"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddDrawnSignatureToPage}
                className="w-full h-9 rounded-xl bg-[#f6f7fb] hover:bg-[#f6f7fb] text-[#2f4bff] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Drawn Signature to Page {currentPage}</span>
              </button>
            </div>
          )}

          {/* ==================== UPLOAD MODE ==================== */}
          {signMode === 'upload' && (
            <div className="space-y-3">
              <label className="block p-5 rounded-xl border-2 border-dashed border-[#dde1f0] bg-[#f6f7fb] text-center cursor-pointer hover:border-[#2f4bff] hover:bg-[#f6f7fb]/40 transition-colors">
                <Upload className="w-6 h-6 text-[#2f4bff] mx-auto mb-1.5" />
                <span className="text-xs font-semibold text-[#101936] block">
                  Upload Signature, Stamp, or Logo
                </span>
                <span className="text-[11px] text-[#56608a] mt-0.5 block">
                  Supports PNG (transparent) & JPG · Preserves aspect ratio
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/jpg"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>

              {uploadedPreviewUrl && (
                <div className="p-3 bg-[#f6f7fb] rounded-xl border border-[#dde1f0] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-14 h-10 bg-white rounded-lg border border-[#dde1f0] p-1 flex items-center justify-center shrink-0">
                      <img
                        src={uploadedPreviewUrl}
                        alt="Uploaded preview"
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#101936] truncate">
                        {uploadedFileName || 'Uploaded image'}
                      </p>
                      <p className="text-[10px] text-[#56608a]">Placed on PDF preview</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      let wPt = Math.min(pageSizePt.width * 0.3, 190);
                      let hPt = wPt / uploadedAspect;
                      if (hPt > pageSizePt.height * 0.25) {
                        hPt = pageSizePt.height * 0.25;
                        wPt = hPt * uploadedAspect;
                      }
                      const normW = clamp(wPt / pageSizePt.width, 0.06, 0.85);
                      const normH = clamp(hPt / pageSizePt.height, 0.04, 0.85);
                      const newEl: SignaturePlacementElement = {
                        id: `upload-${Date.now()}`,
                        type: 'upload',
                        x: 0.38,
                        y: 0.68,
                        width: normW,
                        height: normH,
                        rotation: 0,
                        opacity: 1,
                        aspectRatio: uploadedAspect,
                        lockAspectRatio: true,
                        pageScope: 'current',
                        pageNumber: currentPage,
                        customPages: [currentPage],
                        dataUrl: uploadedPreviewUrl,
                        fileName: uploadedFileName,
                        mimeType: uploadedMimeType,
                      };
                      setElements((prev) => [...prev, newEl]);
                      setSelectedId(newEl.id);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#2f4bff] text-white text-[11px] font-semibold hover:bg-[#2f4bff] cursor-pointer shrink-0"
                  >
                    + Add Again
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Card 2: Selected Element Inspector (Rotation, Opacity, Aspect Lock, Page Scope) */}
        {selectedElement && (
          <div className="bg-white border border-[#dde1f0] rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#2f4bff]" />
                <h4 className="text-xs font-bold text-[#101936] uppercase tracking-wider">
                  Selected Element Settings
                </h4>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleDuplicateSelected}
                  className="p-1.5 rounded-lg bg-[#f6f7fb] text-[#2f4bff] hover:bg-[#f6f7fb] cursor-pointer transition-colors"
                  title="Duplicate Selected Element"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer transition-colors"
                  title="Delete Selected Element"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Opacity Slider (0% - 100%) */}
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="font-semibold text-[#101936]">Opacity</span>
                <span className="font-mono text-[#2f4bff] font-semibold">
                  {Math.round((selectedElement.opacity ?? 1) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                value={Math.round((selectedElement.opacity ?? 1) * 100)}
                onChange={(e) => {
                  const val = Number(e.target.value) / 100;
                  updateElementById(selectedElement.id, (el) => ({
                    ...el,
                    opacity: val,
                  }));
                }}
                className="w-full accent-[#2f4bff] cursor-pointer"
              />
            </div>

            {/* Rotation Slider & Quick Rotate Buttons */}
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="font-semibold text-[#101936]">Rotation Angle</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateElementById(selectedElement.id, (el) => ({
                        ...el,
                        rotation: ((el.rotation || 0) - 90 + 540) % 360 - 180,
                      }))
                    }
                    className="px-1.5 py-0.5 rounded bg-[#f6f7fb] text-[#56608a] hover:text-[#101936] text-[10px] font-mono cursor-pointer"
                  >
                    -90°
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateElementById(selectedElement.id, (el) => ({
                        ...el,
                        rotation: 0,
                      }))
                    }
                    className="px-1.5 py-0.5 rounded bg-[#f6f7fb] text-[#2f4bff] font-semibold text-[10px] font-mono cursor-pointer"
                  >
                    {selectedElement.rotation || 0}°
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateElementById(selectedElement.id, (el) => ({
                        ...el,
                        rotation: ((el.rotation || 0) + 90 + 540) % 360 - 180,
                      }))
                    }
                    className="px-1.5 py-0.5 rounded bg-[#f6f7fb] text-[#56608a] hover:text-[#101936] text-[10px] font-mono cursor-pointer"
                  >
                    +90°
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                value={selectedElement.rotation || 0}
                onChange={(e) => {
                  const deg = Number(e.target.value);
                  updateElementById(selectedElement.id, (el) => ({
                    ...el,
                    rotation: deg,
                  }));
                }}
                className="w-full accent-[#2f4bff] cursor-pointer"
              />
            </div>

            {/* Aspect Ratio Lock Toggle */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] font-semibold text-[#101936]">
                Preserve Aspect Ratio on Resize
              </span>
              <button
                type="button"
                onClick={() =>
                  updateElementById(selectedElement.id, (el) => ({
                    ...el,
                    lockAspectRatio: !el.lockAspectRatio,
                    aspectRatio:
                      (el.width * pageSizePt.width) / Math.max(1, el.height * pageSizePt.height),
                  }))
                }
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                  selectedElement.lockAspectRatio
                    ? 'bg-[#f6f7fb] border-[#2f4bff]/40 text-[#2f4bff]'
                    : 'bg-white border-[#dde1f0] text-[#56608a]'
                }`}
              >
                {selectedElement.lockAspectRatio ? (
                  <>
                    <Lock className="w-3 h-3" />
                    <span>Locked</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3 h-3" />
                    <span>Free</span>
                  </>
                )}
              </button>
            </div>

            {/* Page Scope Selector: Current Page | All Pages | Specific Pages */}
            <div className="pt-2 border-t border-[#dde1f0] space-y-2">
              <label className="text-[11px] font-semibold text-[#101936] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#2f4bff]" />
                <span>Apply Element to Pages</span>
              </label>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'current', label: `Page ${selectedElement.pageNumber}` },
                    { id: 'all', label: 'All Pages' },
                    { id: 'custom', label: 'Specific Pages' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      updateElementById(selectedElement.id, (el) => ({
                        ...el,
                        pageScope: opt.id,
                        customPages:
                          opt.id === 'custom' && el.customPages.length === 0
                            ? [currentPage]
                            : el.customPages,
                      }))
                    }
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold cursor-pointer transition-all ${
                      selectedElement.pageScope === opt.id
                        ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff]'
                        : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]/50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {selectedElement.pageScope === 'custom' && (
                <div className="space-y-2 pt-1">
                  <input
                    type="text"
                    value={customPageInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomPageInput(val);
                      const parsed = parseCustomPagesInput(val, Math.max(1, numPages));
                      if (parsed.length > 0) {
                        updateElementById(selectedElement.id, (el) => ({
                          ...el,
                          customPages: parsed,
                        }));
                      }
                    }}
                    placeholder="e.g. 1, 3-5"
                    className="w-full h-8 px-2.5 bg-[#f6f7fb] border border-[#dde1f0] rounded-lg text-xs font-mono text-[#101936] outline-none focus:border-[#2f4bff]"
                  />
                  {numPages > 1 && numPages <= 24 && (
                    <div className="flex flex-wrap gap-1">
                      {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => {
                        const included = selectedElement.customPages.includes(p);
                        return (
                          <button
                            key={p}
                            type="button"
                            onClick={() => {
                              const nextPages = included
                                ? selectedElement.customPages.filter((x) => x !== p)
                                : [...selectedElement.customPages, p].sort((a, b) => a - b);
                              const safeNext = nextPages.length > 0 ? nextPages : [p];
                              setCustomPageInput(safeNext.join(', '));
                              updateElementById(selectedElement.id, (el) => ({
                                ...el,
                                customPages: safeNext,
                              }));
                            }}
                            className={`w-6 h-6 rounded text-[10px] font-mono font-semibold border cursor-pointer transition-colors ${
                              included
                                ? 'bg-[#2f4bff] border-[#2f4bff] text-white'
                                : 'bg-white border-[#dde1f0] text-[#56608a] hover:bg-[#f6f7fb]'
                            }`}
                          >
                            {p}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Card 3: Placed Elements List & Export Button */}
        <div className="bg-white border border-[#dde1f0] rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-xs">
          {elements.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#56608a]">
                <span>Placed Elements ({elements.length})</span>
                <span>Click to select</span>
              </div>
              <div className="max-h-32 overflow-y-auto space-y-1 pr-0.5">
                {elements.map((el, idx) => {
                  const isSel = el.id === selectedId;
                  const label =
                    el.type === 'type'
                      ? `Text: "${(el.text || 'Signature').slice(0, 18)}"`
                      : el.type === 'draw'
                      ? `Drawn Signature #${idx + 1}`
                      : `Image: ${(el.fileName || 'Logo').slice(0, 16)}`;
                  const scopeBadge =
                    el.pageScope === 'all'
                      ? 'All pages'
                      : el.pageScope === 'custom'
                      ? `Pages ${el.customPages.join(',')}`
                      : `Page ${el.pageNumber}`;

                  return (
                    <div
                      key={el.id}
                      onClick={() => {
                        setSelectedId(el.id);
                        if (
                          el.pageScope === 'current' &&
                          el.pageNumber !== currentPage
                        ) {
                          setCurrentPage(el.pageNumber);
                        } else if (
                          el.pageScope === 'custom' &&
                          el.customPages.length > 0 &&
                          !el.customPages.includes(currentPage)
                        ) {
                          setCurrentPage(el.customPages[0]);
                        }
                      }}
                      className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                        isSel
                          ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#101936] font-semibold'
                          : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]/50'
                      }`}
                    >
                      <span className="truncate">{label}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#f6f7fb] text-[#2f4bff]">
                          {scopeBadge}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setElements((prev) => prev.filter((item) => item.id !== el.id));
                            if (selectedId === el.id) setSelectedId(null);
                          }}
                          className="text-[#56608a] hover:text-red-600 p-0.5 cursor-pointer"
                          title="Remove"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleExportSignedPdf}
            className="w-full h-11 bg-[#101936] hover:bg-[#2f4bff] text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all shadow-xs"
          >
            <FileSignature className="w-4 h-4" />
            <span>Sign Document & Export PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
