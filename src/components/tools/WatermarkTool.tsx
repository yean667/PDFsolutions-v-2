import { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Droplet, 
  Download, 
  RotateCcw, 
  ShieldCheck, 
  FileCheck,
  ChevronRight,
  ChevronLeft,
  Sliders,
  Eye,
  Type,
  Image as ImageIcon,
  Trash2,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Move,
  Lock,
  Unlock,
  Layers,
  Sparkles,
  Upload
} from 'lucide-react';
import { 
  watermarkPdfDocument, 
  formatBytes, 
  triggerDownload, 
  getPdfPageCount, 
  parsePageRangeString,
  WatermarkOptions 
} from '../../lib/pdfUtils';
import { getSafePdfBytes, createPdfLoadingTask, cleanupPdfDocument } from '../../lib/pdfjsConfig';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { PdfProcessingAnimation, DownloadReadyState, ErrorStateAnimation } from '../ui/LoadingAnimations';
import { ToolSeoContent } from '../ToolSeoContent';
import { TOOLS } from '../../data/toolsData';

interface WatermarkToolProps {
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateTools: () => void;
  onSelectTool?: (slug: string) => void;
}

const TEXT_PRESETS = [
  'CONFIDENTIAL',
  'DRAFT',
  'DO NOT COPY',
  'SAMPLE',
  'APPROVED',
  'TOP SECRET',
  'COPY',
  'ORIGINAL',
  'URGENT',
  'FINAL'
];

const FONT_FAMILIES = [
  { name: 'Sans-Serif', value: 'Inter, sans-serif' },
  { name: 'Serif', value: 'Georgia, serif' },
  { name: 'Monospace', value: 'Courier New, monospace' },
  { name: 'Cursive (Great Vibes)', value: '"Great Vibes", cursive' },
  { name: 'Cursive (Dancing Script)', value: '"Dancing Script", cursive' },
  { name: 'Handwritten (Caveat)', value: '"Caveat", cursive' },
  { name: 'Handwritten (Pacifico)', value: '"Pacifico", cursive' },
  { name: 'Script (Alex Brush)', value: '"Alex Brush", cursive' },
  { name: 'Script (Satisfy)', value: '"Satisfy", cursive' }
];

const COLOR_SWATCHES = [
  { id: 'slate', name: 'Slate', hex: '#334155' },
  { id: 'red', name: 'Red', hex: '#DC2626' },
  { id: 'blue', name: 'Blue', hex: '#2563EB' },
  { id: 'purple', name: 'Violet', hex: '#7C3AED' },
  { id: 'emerald', name: 'Emerald', hex: '#059669' },
  { id: 'black', name: 'Black', hex: '#000000' },
  { id: 'white', name: 'White', hex: '#FFFFFF' }
];

export function WatermarkTool({ onBack: _onBack, onNavigateHome, onNavigateTools, onSelectTool }: WatermarkToolProps) {
  const toolData = TOOLS.find((t) => t.slug === 'watermark-pdf')!;
  const [file, setFile] = useState<File | null>(null);
  const [arrayBuffer, setArrayBuffer] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [zoomScale, setZoomScale] = useState<number>(1.0);
  const [isLoadingPages, setIsLoadingPages] = useState<boolean>(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Watermark Configuration State
  const [watermarkType, setWatermarkType] = useState<'text' | 'image'>('text');
  
  // Text Watermark
  const [text, setText] = useState<string>('CONFIDENTIAL');
  const [fontFamily, setFontFamily] = useState<string>('Inter, sans-serif');
  const [fontSize, setFontSize] = useState<number>(36);
  const [textColor, setTextColor] = useState<string>('#DC2626');
  const [bold, setBold] = useState<boolean>(true);
  const [italic, setItalic] = useState<boolean>(false);

  // Image Watermark
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<'image/png' | 'image/jpeg'>('image/png');
  const [lockAspectRatio, setLockAspectRatio] = useState<boolean>(true);
  const [imageAspectRatio, setImageAspectRatio] = useState<number>(2.0); // width/height

  // Common Placement & Page Options
  // Normalized coordinates (0..1) relative to PDF visual page
  const [normX, setNormX] = useState<number>(0.1);
  const [normY, setNormY] = useState<number>(0.35);
  const [normW, setNormW] = useState<number>(0.8);
  const [normH, setNormH] = useState<number>(0.3);
  const [rotation, setRotation] = useState<number>(-45);
  const [opacity, setOpacity] = useState<number>(0.35);

  const [targetPages, setTargetPages] = useState<'all' | 'first' | 'odd' | 'even' | 'custom'>('all');
  const [customPagesText, setCustomPagesText] = useState<string>('1, 2, 3');

  // Canvas PDF Page Renderer Ref
  const pageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const previewAreaRef = useRef<HTMLDivElement | null>(null);
  const [pageDisplaySize, setPageDisplaySize] = useState<{ width: number; height: number }>({ width: 440, height: 620 });

  // Interaction State (Dragging / Resizing / Rotating)
  const [isDragging, setIsDragging] = useState(false);
  const [dragMode, setDragMode] = useState<'move' | 'nw' | 'ne' | 'se' | 'sw' | 'n' | 's' | 'e' | 'w' | 'rotate' | null>(null);
  const [dragStart, setDragStart] = useState<{ mouseX: number; mouseY: number; normX: number; normY: number; normW: number; normH: number; rotation: number } | null>(null);

  // Render Page preview via PDF.js whenever file or currentPage changes
  const renderPdfPage = useCallback(async () => {
    if (!arrayBuffer || currentPage < 1) return;
    setIsLoadingPages(true);

    let pdfProxy: any = null;
    try {
      const safeBytes = await getSafePdfBytes(arrayBuffer);
      const loadingTask = createPdfLoadingTask(safeBytes);
      pdfProxy = await loadingTask.promise;

      if (pdfProxy.numPages > 0) {
        setPageCount(pdfProxy.numPages);
      }

      const validPageNum = Math.min(Math.max(1, currentPage), pdfProxy.numPages);
      const page = await pdfProxy.getPage(validPageNum);

      const baseViewport = page.getViewport({ scale: 1.0 });
      const containerWidth = previewAreaRef.current?.clientWidth || 520;
      const isMobile = containerWidth < 640;
      const fitWidth = Math.min(Math.max(isMobile ? 220 : 280, containerWidth - (isMobile ? 24 : 48)), 520);
      const baseScale = fitWidth / Math.max(1, baseViewport.width);
      const effectiveScale = baseScale * zoomScale;
      const displayW = Math.round(baseViewport.width * effectiveScale);
      const displayH = Math.round(baseViewport.height * effectiveScale);
      setPageDisplaySize({ width: displayW, height: displayH });

      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.75 : 2);
      const viewport = page.getViewport({ scale: effectiveScale * dpr });

      const canvas = pageCanvasRef.current;
      if (canvas) {
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${displayW}px`;
        canvas.style.height = `${displayH}px`;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          await page.render({
            canvasContext: ctx,
            viewport,
            canvas: canvas as any,
          }).promise;
          try {
            page.cleanup();
          } catch {}
        }
      }
    } catch (err) {
      console.error('Failed to render PDF page preview:', err);
    } finally {
      cleanupPdfDocument(pdfProxy);
      setIsLoadingPages(false);
    }
  }, [arrayBuffer, currentPage, zoomScale]);

  useEffect(() => {
    if (arrayBuffer) {
      renderPdfPage();
    }
  }, [arrayBuffer, currentPage, zoomScale, renderPdfPage]);

  // Handle File Upload
  const handleFilesSelected = async (files: File[]) => {
    const selectedFile = files[0];
    if (!selectedFile) return;

    if (!selectedFile.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a valid PDF document (.pdf).');
      return;
    }

    setError(null);
    setOutputBuffer(null);
    setFile(selectedFile);
    setCurrentPage(1);

    try {
      const buffer = await selectedFile.arrayBuffer();
      setArrayBuffer(buffer);

      const count = await getPdfPageCount(buffer);
      setPageCount(count > 0 ? count : 1);
    } catch (err) {
      console.error('Failed to load PDF file:', err);
      setError('Could not open PDF document. Please verify the file is not corrupted.');
      setFile(null);
      setArrayBuffer(null);
    }
  };

  // Handle Image Watermark Upload
  const handleImageSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const imgFile = e.target.files?.[0];
    if (!imgFile) return;

    const mime = imgFile.type.includes('png') ? 'image/png' : 'image/jpeg';
    setImageFile(imgFile);
    setImageMimeType(mime);

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setImageDataUrl(dataUrl);
        // Determine image natural aspect ratio
        const img = new Image();
        img.onload = () => {
          const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
          setImageAspectRatio(aspect);
          // Set sensible initial size in normalized coordinates
          setNormW(0.35);
          setNormH(0.35 / aspect);
          setNormX(0.325);
          setNormY(0.5 - (0.35 / aspect) / 2);
          setWatermarkType('image');
        };
        img.src = dataUrl;
      }
    };
    reader.readAsDataURL(imgFile);
  };

  // Preset Position Shortcuts
  const applyPresetPosition = (pos: 'diagonal' | 'center' | 'top' | 'bottom') => {
    if (pos === 'diagonal') {
      setNormX(0.1);
      setNormY(0.35);
      setNormW(0.8);
      setNormH(0.3);
      setRotation(-45);
    } else if (pos === 'center') {
      setNormX(0.15);
      setNormY(0.38);
      setNormW(0.7);
      setNormH(0.24);
      setRotation(0);
    } else if (pos === 'top') {
      setNormX(0.15);
      setNormY(0.04);
      setNormW(0.7);
      setNormH(0.14);
      setRotation(0);
    } else if (pos === 'bottom') {
      setNormX(0.15);
      setNormY(0.82);
      setNormW(0.7);
      setNormH(0.14);
      setRotation(0);
    }
  };

  // Mouse & Touch Pointer Interaction Handlers for Drag-and-Drop, Resizing & Rotating
  const handlePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    mode: 'move' | 'nw' | 'ne' | 'se' | 'sw' | 'n' | 's' | 'e' | 'w' | 'rotate'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      previewAreaRef.current?.setPointerCapture(e.pointerId);
    } catch {}

    setIsDragging(true);
    setDragMode(mode);
    setDragStart({
      mouseX: e.clientX,
      mouseY: e.clientY,
      normX,
      normY,
      normW,
      normH,
      rotation,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStart || !previewContainerRef.current) return;

    const containerRect = previewContainerRef.current.getBoundingClientRect();
    if (containerRect.width === 0 || containerRect.height === 0) return;

    const deltaX = (e.clientX - dragStart.mouseX) / containerRect.width;
    const deltaY = (e.clientY - dragStart.mouseY) / containerRect.height;

    if (dragMode === 'move') {
      const newX = Math.max(0, Math.min(1 - normW, dragStart.normX + deltaX));
      const newY = Math.max(0, Math.min(1 - normH, dragStart.normY + deltaY));
      setNormX(newX);
      setNormY(newY);
    } else if (dragMode === 'rotate') {
      const centerX = containerRect.left + (dragStart.normX + dragStart.normW / 2) * containerRect.width;
      const centerY = containerRect.top + (dragStart.normY + dragStart.normH / 2) * containerRect.height;
      const rad = Math.atan2(e.clientY - centerY, e.clientX - centerX);
      let deg = Math.round((rad * 180) / Math.PI) + 90; // offset top angle
      if (deg > 180) deg -= 360;
      if (deg < -180) deg += 360;
      setRotation(deg);
    } else if (dragMode) {
      // Resize modes
      let newX = dragStart.normX;
      let newY = dragStart.normY;
      let newW = dragStart.normW;
      let newH = dragStart.normH;

      const dm: string = dragMode;

      if (dm.includes('e')) {
        newW = Math.max(0.08, dragStart.normW + deltaX);
      }
      if (dm.includes('s')) {
        newH = Math.max(0.05, dragStart.normH + deltaY);
      }
      if (dm.includes('w')) {
        const possibleW = dragStart.normW - deltaX;
        if (possibleW >= 0.08) {
          newW = possibleW;
          newX = dragStart.normX + deltaX;
        }
      }
      if (dm.includes('n')) {
        const possibleH = dragStart.normH - deltaY;
        if (possibleH >= 0.05) {
          newH = possibleH;
          newY = dragStart.normY + deltaY;
        }
      }

      // Lock aspect ratio for image mode if enabled
      if (watermarkType === 'image' && lockAspectRatio && imageAspectRatio > 0) {
        if (dm === 'se' || dm === 'sw' || dm === 'ne' || dm === 'nw') {
          newH = newW / imageAspectRatio;
        }
      }

      setNormX(Math.max(0, Math.min(1 - newW, newX)));
      setNormY(Math.max(0, Math.min(1 - newH, newY)));
      setNormW(Math.min(1, newW));
      setNormH(Math.min(1, newH));
    }
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    setDragMode(null);
    setDragStart(null);
  };

  // Process and Stamp Watermark
  const handleApply = async () => {
    if (!arrayBuffer) {
      setError('Please select a PDF document first.');
      return;
    }

    if (watermarkType === 'text' && !text.trim()) {
      setError('Please enter watermark text.');
      return;
    }

    if (watermarkType === 'image' && !imageDataUrl) {
      setError('Please select an image or logo file for the watermark.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));

      let parsedCustomPages: number[] | undefined = undefined;
      if (targetPages === 'custom') {
        parsedCustomPages = parsePageRangeString(customPagesText, pageCount);
        if (parsedCustomPages.length === 0) {
          throw new Error('No valid pages specified in custom page range.');
        }
      }

      const opts: WatermarkOptions = {
        type: watermarkType,
        text: text.trim(),
        fontFamily,
        fontSize,
        color: textColor,
        bold,
        italic,
        imageDataUrl: imageDataUrl || undefined,
        mimeType: imageMimeType,
        x: normX,
        y: normY,
        width: normW,
        height: normH,
        rotation,
        opacity,
        targetPages,
        customPages: parsedCustomPages,
      };

      const result = await watermarkPdfDocument(arrayBuffer, opts);
      setOutputBuffer(result);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to apply watermark.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!outputBuffer || !file) return;
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    triggerDownload(outputBuffer, `${baseName}-watermarked.pdf`);
  };

  const handleReset = () => {
    setFile(null);
    setArrayBuffer(null);
    setOutputBuffer(null);
    setError(null);
    setCurrentPage(1);
    setImageFile(null);
    setImageDataUrl(null);
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-7 py-10 sm:py-12 animate-fade-in font-sans">
      {/* Reference .back link & badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <a
          href="/tools"
          onClick={(e) => { e.preventDefault(); onNavigateTools(); }}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#56608a] hover:text-[#101936] transition-colors cursor-pointer"
        >
          <span>← Back to all tools</span>
        </a>

        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#dde1f0] text-xs font-semibold text-[#101936]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#2f4bff]" strokeWidth={2.2} />
          <span>100% Client-Side</span>
        </div>
      </div>

      {/* Reference .tp Header */}
      <div className="mb-7">
        <h1 className="font-['Bricolage_Grotesque'] text-[34px] sm:text-[46px] font-extrabold text-[#101936] tracking-[-0.025em] leading-[1.05]">
          {toolData.h1 || 'Add Watermark to PDF Online'}
        </h1>
        <p className="mt-2.5 text-[16px] text-[#56608a] max-w-[58ch] font-normal leading-[1.55]">
          Interactive drag-and-drop watermark editor. Stamp custom text, confidential notices, or corporate logo images directly onto PDF pages.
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
          label="Choose PDF file to watermark"
          sublabel="or drag and drop your document here"
          helperText="Supports multi-page PDFs, text & image logos, drag-and-drop positioning"
        />
      ) : isProcessing ? (
        <PdfProcessingAnimation
          statusMessage="Stamping watermark onto PDF document..."
          subMessage={`Applying ${watermarkType === 'text' ? `text "${text}"` : 'logo image'} across ${targetPages === 'all' ? `all ${pageCount} pages` : targetPages}.`}
        />
      ) : outputBuffer ? (
        /* Result Screen */
        <div className="space-y-6 animate-fade-in">
          <DownloadReadyState
            fileName={`${file.name.replace(/\.[^/.]+$/, '')}-watermarked.pdf`}
            fileSize={outputBuffer.byteLength}
            originalSize={file.size}
            onDownload={handleDownload}
            onReset={handleReset}
            downloadLabel="Download Watermarked PDF"
            resetLabel="Watermark Another PDF"
            successMessage={`Watermark successfully applied to ${file.name}.`}
            customDetails={[
              { label: 'Watermark Type', value: watermarkType === 'text' ? 'Custom Text' : 'Image / Logo' },
              { label: 'Target Pages', value: targetPages === 'all' ? `All (${pageCount} pages)` : targetPages },
              { label: 'Opacity', value: `${Math.round(opacity * 100)}%` }
            ]}
          />

          <div className="mt-6">
            <h3 className="text-xs uppercase tracking-wider font-semibold text-[#56608a] mb-3 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-[#2f4bff]" />
              <span>Preview Watermarked Document</span>
            </h3>
            <PdfViewer data={outputBuffer} title={`${file.name} (Watermarked)`} />
          </div>
        </div>
      ) : (
        /* Interactive Watermark Editor Workspace */
        <div className="space-y-6">
          {/* File bar */}
          <div className="bg-white border border-[#dde1f0] rounded-xl p-4 flex items-center justify-between gap-4 shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#f6f7fb] border border-[#dde1f0] flex items-center justify-center text-[#2f4bff] shrink-0">
                <FileCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#101936] truncate">
                  {file.name}
                </h3>
                <p className="text-xs text-[#56608a] flex items-center gap-2 mt-0.5">
                  <span className="tabular-nums font-mono">{formatBytes(file.size)}</span>
                  <span>·</span>
                  <span className="font-medium text-[#101936]">{pageCount} total {pageCount === 1 ? 'page' : 'pages'} detected</span>
                </p>
              </div>
            </div>

            <button
              onClick={handleReset}
              className="h-8 px-3 text-xs text-[#56608a] hover:text-red-600 rounded-lg transition-colors cursor-pointer border border-[#dde1f0] bg-white hover:bg-[#f6f7fb]"
            >
              Change File
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Left Controls Column (5 cols) */}
            <div className="lg:col-span-5 space-y-5">
              
              {/* Type Switcher: Text vs Image */}
              <div className="bg-white border border-[#dde1f0] rounded-xl p-4 shadow-2xs space-y-4">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-[#56608a]">
                  <Layers className="w-3.5 h-3.5 text-[#2f4bff]" />
                  <span>Watermark Type</span>
                </div>

                <div className="grid grid-cols-2 gap-2 bg-[#f6f7fb] p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setWatermarkType('text')}
                    className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      watermarkType === 'text'
                        ? 'bg-white text-[#2f4bff] shadow-xs'
                        : 'text-[#56608a] hover:text-[#101936]'
                    }`}
                  >
                    <Type className="w-3.5 h-3.5" />
                    <span>Text Watermark</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setWatermarkType('image')}
                    className={`py-2 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      watermarkType === 'image'
                        ? 'bg-white text-[#2f4bff] shadow-xs'
                        : 'text-[#56608a] hover:text-[#101936]'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Logo / Image</span>
                  </button>
                </div>

                {/* Text Watermark Controls */}
                {watermarkType === 'text' ? (
                  <div className="space-y-3.5 pt-1">
                    <div>
                      <label className="text-xs font-semibold text-[#101936] block mb-1">
                        Watermark Text
                      </label>
                      <input
                        type="text"
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder="e.g. CONFIDENTIAL"
                        className="w-full h-9 px-3 bg-[#f6f7fb] border border-[#dde1f0] rounded-lg text-xs font-medium text-[#101936] focus:border-[#2f4bff] focus:bg-white outline-none transition-colors"
                      />
                      {/* Presets */}
                      <div className="flex flex-wrap gap-1 mt-2">
                        {TEXT_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setText(preset)}
                            className={`px-2 py-0.5 text-[10px] font-medium rounded border transition-colors cursor-pointer ${
                              text === preset
                                ? 'bg-[#f6f7fb] border-[#2f4bff] text-[#2f4bff]'
                                : 'bg-white border-[#dde1f0] text-[#56608a] hover:bg-[#f6f7fb]'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-[#101936] block mb-1">
                        Font Family
                      </label>
                      <select
                        value={fontFamily}
                        onChange={(e) => setFontFamily(e.target.value)}
                        className="w-full h-9 px-3 bg-[#f6f7fb] border border-[#dde1f0] rounded-lg text-xs font-medium text-[#101936] focus:border-[#2f4bff] focus:bg-white outline-none cursor-pointer"
                      >
                        {FONT_FAMILIES.map((f) => (
                          <option key={f.name} value={f.value} style={{ fontFamily: f.value }}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <div className="flex justify-between text-xs font-medium text-[#56608a] mb-1">
                          <span>Font Size</span>
                          <span className="text-[#2f4bff] font-mono font-semibold">{fontSize}pt</span>
                        </div>
                        <input
                          type="range"
                          min="14"
                          max="90"
                          step="2"
                          value={fontSize}
                          onChange={(e) => setFontSize(parseInt(e.target.value, 10))}
                          className="w-full accent-[#2f4bff] cursor-pointer"
                        />
                      </div>

                      <div className="flex items-end gap-2">
                        <button
                          type="button"
                          onClick={() => setBold(!bold)}
                          className={`h-9 px-3 rounded-lg border text-xs font-bold transition-all cursor-pointer flex-1 ${
                            bold ? 'bg-[#f6f7fb] border-[#2f4bff] text-[#2f4bff]' : 'bg-white border-[#dde1f0] text-[#56608a]'
                          }`}
                        >
                          Bold
                        </button>
                        <button
                          type="button"
                          onClick={() => setItalic(!italic)}
                          className={`h-9 px-3 rounded-lg border text-xs italic font-serif transition-all cursor-pointer flex-1 ${
                            italic ? 'bg-[#f6f7fb] border-[#2f4bff] text-[#2f4bff]' : 'bg-white border-[#dde1f0] text-[#56608a]'
                          }`}
                        >
                          Italic
                        </button>
                      </div>
                    </div>

                    {/* Color selection */}
                    <div>
                      <label className="text-xs font-semibold text-[#101936] block mb-1.5">
                        Font Color
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={textColor}
                          onChange={(e) => setTextColor(e.target.value)}
                          className="w-8 h-8 rounded-lg border border-[#dde1f0] cursor-pointer p-0.5 bg-white shrink-0"
                        />
                        <div className="flex flex-wrap gap-1.5 flex-1">
                          {COLOR_SWATCHES.map((swatch) => (
                            <button
                              key={swatch.id}
                              type="button"
                              onClick={() => setTextColor(swatch.hex)}
                              title={swatch.name}
                              className={`w-6 h-6 rounded-full border transition-all cursor-pointer ${
                                textColor.toLowerCase() === swatch.hex.toLowerCase()
                                  ? 'ring-2 ring-[#2f4bff] ring-offset-1 scale-110'
                                  : 'border-[#dde1f0] hover:scale-105'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Image / Logo Watermark Controls */
                  <div className="space-y-3.5 pt-1">
                    <div>
                      <label className="text-xs font-semibold text-[#101936] block mb-1">
                        Select Watermark Image / Logo
                      </label>
                      
                      {imageDataUrl ? (
                        <div className="bg-[#f6f7fb] border border-[#dde1f0] rounded-xl p-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={imageDataUrl}
                              alt="Watermark Logo Preview"
                              className="w-12 h-12 object-contain bg-white rounded-lg border border-[#dde1f0] p-1 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#101936] truncate">
                                {imageFile?.name || 'Watermark Logo'}
                              </p>
                              <p className="text-[11px] text-[#56608a] uppercase font-mono">
                                {imageMimeType.replace('image/', '')}
                              </p>
                            </div>
                          </div>

                          <label className="h-7 px-2.5 text-[11px] font-medium text-[#2f4bff] bg-white border border-[#dde1f0] hover:bg-[#f6f7fb] rounded-md flex items-center gap-1 cursor-pointer transition-colors">
                            <Upload className="w-3 h-3" />
                            <span>Change</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={handleImageSelected}
                              className="hidden"
                            />
                          </label>
                        </div>
                      ) : (
                        <label className="border-2 border-dashed border-[#dde1f0] hover:border-[#2f4bff] bg-[#f6f7fb] hover:bg-[#f6f7fb] rounded-xl p-5 flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors group text-center">
                          <Upload className="w-6 h-6 text-[#56608a] group-hover:text-[#2f4bff]" />
                          <div>
                            <span className="text-xs font-semibold text-[#101936] group-hover:text-[#2f4bff]">
                              Upload PNG / JPG Logo
                            </span>
                            <p className="text-[11px] text-[#56608a] mt-0.5">
                              Supports transparent PNGs & high-res branding logos
                            </p>
                          </div>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleImageSelected}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs font-medium text-[#56608a]">Maintain Aspect Ratio</span>
                      <button
                        type="button"
                        onClick={() => setLockAspectRatio(!lockAspectRatio)}
                        className={`px-2.5 py-1 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                          lockAspectRatio
                            ? 'bg-[#f6f7fb] border-[#2f4bff] text-[#2f4bff]'
                            : 'bg-white border-[#dde1f0] text-[#56608a]'
                        }`}
                      >
                        {lockAspectRatio ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                        <span>{lockAspectRatio ? 'Locked' : 'Unlocked'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Shared Options: Opacity, Angle, Presets, Target Pages */}
              <div className="bg-white border border-[#dde1f0] rounded-xl p-4 shadow-2xs space-y-4">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-[#56608a]">
                  <Sliders className="w-3.5 h-3.5 text-[#2f4bff]" />
                  <span>Position & Page Scope</span>
                </div>

                {/* Opacity & Rotation */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between text-xs font-medium text-[#56608a] mb-1">
                      <span>Opacity</span>
                      <span className="text-[#2f4bff] font-mono font-semibold">{Math.round(opacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.05"
                      max="1.0"
                      step="0.05"
                      value={opacity}
                      onChange={(e) => setOpacity(parseFloat(e.target.value))}
                      className="w-full accent-[#2f4bff] cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-[#56608a] mb-1">
                      <span>Rotation</span>
                      <span className="text-[#2f4bff] font-mono font-semibold">{rotation}°</span>
                    </div>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      step="5"
                      value={rotation}
                      onChange={(e) => setRotation(parseInt(e.target.value, 10))}
                      className="w-full accent-[#2f4bff] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Preset Location Buttons */}
                <div>
                  <label className="text-xs font-semibold text-[#101936] block mb-1.5">
                    Quick Position Presets
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { id: 'diagonal', label: 'Diagonal' },
                      { id: 'center', label: 'Center' },
                      { id: 'top', label: 'Top Header' },
                      { id: 'bottom', label: 'Bottom Footer' }
                    ].map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => applyPresetPosition(pos.id as any)}
                        className="py-1.5 text-[11px] font-medium text-[#56608a] bg-white hover:bg-[#f6f7fb] hover:text-[#2f4bff] hover:border-[#2f4bff] border border-[#dde1f0] rounded-md transition-all cursor-pointer text-center"
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Target Pages */}
                <div>
                  <label className="text-xs font-semibold text-[#101936] block mb-1.5">
                    Apply To Pages
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 mb-2">
                    {[
                      { id: 'all', label: 'All Pages' },
                      { id: 'first', label: 'First Page' },
                      { id: 'odd', label: 'Odd Pages' },
                      { id: 'even', label: 'Even Pages' },
                      { id: 'custom', label: 'Custom' },
                    ].map((scope) => (
                      <button
                        key={scope.id}
                        type="button"
                        onClick={() => setTargetPages(scope.id as any)}
                        className={`py-1.5 px-2 text-center text-xs font-medium rounded-md border transition-all cursor-pointer ${
                          targetPages === scope.id
                            ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] font-semibold'
                            : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]'
                        }`}
                      >
                        {scope.label}
                      </button>
                    ))}
                  </div>

                  {targetPages === 'custom' && (
                    <input
                      type="text"
                      value={customPagesText}
                      onChange={(e) => setCustomPagesText(e.target.value)}
                      placeholder="e.g. 1, 3, 5-8"
                      className="w-full h-8 px-3 bg-[#f6f7fb] border border-[#dde1f0] rounded-lg text-xs font-mono text-[#101936] focus:border-[#2f4bff] focus:bg-white outline-none"
                    />
                  )}
                </div>
              </div>

              {/* Action Button */}
              <button
                onClick={handleApply}
                disabled={isProcessing || (watermarkType === 'text' && !text.trim()) || (watermarkType === 'image' && !imageDataUrl)}
                className="w-full h-11 bg-[#101936] hover:bg-[#2f4bff] disabled:opacity-40 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                {isProcessing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Processing Document...</span>
                  </>
                ) : (
                  <>
                    <Droplet className="w-4 h-4" />
                    <span>Apply Watermark to PDF</span>
                  </>
                )}
              </button>
            </div>

            {/* Right Column: Interactive Canvas Page Preview (7 cols) */}
            <div className="lg:col-span-7 space-y-3">
              
              {/* Preview Bar Controls: Page Navigation & Zoom */}
              <div className="bg-white border border-[#dde1f0] rounded-xl px-4 py-2.5 flex items-center justify-between gap-4 shadow-2xs">
                {/* Page Navigation */}
                <div className="flex items-center gap-2 text-xs">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage <= 1}
                    className="p-1 rounded-md border border-[#dde1f0] hover:bg-[#f6f7fb] disabled:opacity-30 cursor-pointer"
                    title="Previous Page"
                  >
                    <ChevronLeft className="w-4 h-4 text-[#101936]" />
                  </button>

                  <span className="font-medium text-[#101936] text-xs">
                    Page <span className="font-semibold">{currentPage}</span> of {pageCount}
                  </span>

                  <button
                    onClick={() => setCurrentPage((p) => Math.min(pageCount, p + 1))}
                    disabled={currentPage >= pageCount}
                    className="p-1 rounded-md border border-[#dde1f0] hover:bg-[#f6f7fb] disabled:opacity-30 cursor-pointer"
                    title="Next Page"
                  >
                    <ChevronRight className="w-4 h-4 text-[#101936]" />
                  </button>
                </div>

                {/* Zoom controls */}
                <div className="flex items-center gap-2 text-xs">
                  <button
                    onClick={() => setZoomScale((z) => Math.max(0.6, z - 0.15))}
                    className="p-1 rounded-md border border-[#dde1f0] hover:bg-[#f6f7fb] cursor-pointer"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5 text-[#101936]" />
                  </button>

                  <span className="font-mono text-[11px] text-[#56608a] min-w-[40px] text-center">
                    {Math.round(zoomScale * 100)}%
                  </span>

                  <button
                    onClick={() => setZoomScale((z) => Math.min(2.0, z + 0.15))}
                    className="p-1 rounded-md border border-[#dde1f0] hover:bg-[#f6f7fb] cursor-pointer"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5 text-[#101936]" />
                  </button>
                </div>
              </div>

              {/* Interactive PDF Page Preview Container */}
              <div
                ref={previewAreaRef}
                className="bg-[#f6f7fb] border border-[#dde1f0] rounded-xl p-4 sm:p-6 flex items-center justify-center min-h-[460px] max-h-[640px] overflow-auto relative shadow-inner select-none scrollbar-thin"
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
              >
                {isLoadingPages && (
                  <div className="absolute inset-0 bg-white/70 backdrop-blur-2xs z-20 flex items-center justify-center gap-2 text-xs font-semibold text-[#2f4bff]">
                    <div className="w-4 h-4 border-2 border-[#2f4bff] border-t-transparent rounded-full animate-spin" />
                    <span>Loading Page {currentPage}...</span>
                  </div>
                )}

                {/* PDF Canvas with Drag-and-Drop Watermark Overlay */}
                <div
                  ref={previewContainerRef}
                  className="relative bg-white shadow-md rounded border border-[#dde1f0] inline-block shrink-0"
                  style={{
                    width: pageDisplaySize.width ? `${pageDisplaySize.width}px` : 'auto',
                    height: pageDisplaySize.height ? `${pageDisplaySize.height}px` : 'auto',
                  }}
                >
                  {/* PDF Page Canvas */}
                  <canvas ref={pageCanvasRef} className="block pointer-events-none" />

                  {/* Drag-and-Drop Watermark Overlay Bounding Box */}
                  <div
                    onPointerDown={(e) => handlePointerDown(e, 'move')}
                    className="absolute cursor-move touch-none border-2 border-[#2f4bff] group rounded transition-colors"
                    style={{
                      left: `${normX * 100}%`,
                      top: `${normY * 100}%`,
                      width: `${normW * 100}%`,
                      height: `${normH * 100}%`,
                      transform: `rotate(${rotation}deg)`,
                      transformOrigin: 'center center',
                    }}
                  >
                    {/* Watermark Content Rendering inside box */}
                    <div
                      className="w-full h-full flex items-center justify-center overflow-hidden pointer-events-none p-1"
                      style={{ opacity }}
                    >
                      {watermarkType === 'text' ? (
                        <div
                          className="text-center font-bold tracking-wider leading-tight w-full break-words select-none"
                          style={{
                            fontFamily,
                            fontSize: `${Math.round(fontSize * (pageDisplaySize.width / 595.28))}px`,
                            color: textColor,
                            fontWeight: bold ? '700' : '400',
                            fontStyle: italic ? 'italic' : 'normal',
                          }}
                        >
                          {text || 'WATERMARK'}
                        </div>
                      ) : imageDataUrl ? (
                        <img
                          src={imageDataUrl}
                          alt="Watermark Logo"
                          className="max-w-full max-h-full object-contain pointer-events-none"
                        />
                      ) : (
                        <div className="text-xs text-[#2f4bff] font-semibold flex items-center gap-1 bg-white/80 px-2 py-1 rounded">
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Upload Image Logo</span>
                        </div>
                      )}
                    </div>

                    {/* Rotation Handle Top Center */}
                    <div
                      onPointerDown={(e) => handlePointerDown(e, 'rotate')}
                      className="absolute -top-7 left-1/2 -translate-x-1/2 w-5 h-5 max-sm:w-6 max-sm:h-6 rounded-full bg-[#2f4bff] text-white flex items-center justify-center cursor-grab active:cursor-grabbing touch-none shadow-sm hover:scale-110 transition-transform"
                      title="Drag to Rotate Angle"
                    >
                      <RotateCw className="w-3 h-3" />
                      {/* Connecting Line */}
                      <div className="absolute top-5 left-1/2 -translate-x-1/2 w-0.5 h-2 bg-[#2f4bff]" />
                    </div>

                    {/* Resize Corner Handles */}
                    <div
                      onPointerDown={(e) => handlePointerDown(e, 'nw')}
                      className="absolute -top-1.5 -left-1.5 w-3 h-3 max-sm:w-5 max-sm:h-5 max-sm:-top-2.5 max-sm:-left-2.5 bg-white border-2 border-[#2f4bff] rounded-full cursor-nwse-resize touch-none shadow-xs"
                    />
                    <div
                      onPointerDown={(e) => handlePointerDown(e, 'ne')}
                      className="absolute -top-1.5 -right-1.5 w-3 h-3 max-sm:w-5 max-sm:h-5 max-sm:-top-2.5 max-sm:-right-2.5 bg-white border-2 border-[#2f4bff] rounded-full cursor-nesw-resize touch-none shadow-xs"
                    />
                    <div
                      onPointerDown={(e) => handlePointerDown(e, 'se')}
                      className="absolute -bottom-1.5 -right-1.5 w-3 h-3 max-sm:w-5 max-sm:h-5 max-sm:-bottom-2.5 max-sm:-right-2.5 bg-white border-2 border-[#2f4bff] rounded-full cursor-nwse-resize touch-none shadow-xs"
                    />
                    <div
                      onPointerDown={(e) => handlePointerDown(e, 'sw')}
                      className="absolute -bottom-1.5 -left-1.5 w-3 h-3 max-sm:w-5 max-sm:h-5 max-sm:-bottom-2.5 max-sm:-left-2.5 bg-white border-2 border-[#2f4bff] rounded-full cursor-nesw-resize touch-none shadow-xs"
                    />

                    {/* Resize Edge Handles */}
                    <div
                      onPointerDown={(e) => handlePointerDown(e, 'n')}
                      className="absolute -top-1 left-1/2 -translate-x-1/2 w-4 h-2 max-sm:w-6 max-sm:h-3.5 max-sm:-top-2 bg-white border border-[#2f4bff] rounded-xs cursor-ns-resize touch-none"
                    />
                    <div
                      onPointerDown={(e) => handlePointerDown(e, 's')}
                      className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-2 max-sm:w-6 max-sm:h-3.5 max-sm:-bottom-2 bg-white border border-[#2f4bff] rounded-xs cursor-ns-resize touch-none"
                    />
                    <div
                      onPointerDown={(e) => handlePointerDown(e, 'w')}
                      className="absolute top-1/2 -left-1 -translate-y-1/2 w-2 h-4 max-sm:w-3.5 max-sm:h-6 max-sm:-left-2 bg-white border border-[#2f4bff] rounded-xs cursor-ew-resize touch-none"
                    />
                    <div
                      onPointerDown={(e) => handlePointerDown(e, 'e')}
                      className="absolute top-1/2 -right-1 -translate-y-1/2 w-2 h-4 max-sm:w-3.5 max-sm:h-6 max-sm:-right-2 bg-white border border-[#2f4bff] rounded-xs cursor-ew-resize touch-none"
                    />
                  </div>
                </div>
              </div>

              {/* Helper Bar below Preview */}
              <div className="flex items-center justify-between text-xs text-[#56608a] px-1">
                <div className="flex items-center gap-1.5">
                  <Move className="w-3.5 h-3.5 text-[#2f4bff]" />
                  <span>Click and drag watermark box to position anywhere on page. Use top handle to rotate.</span>
                </div>
                <div className="tabular-nums font-mono text-[11px]">
                  Pos: {Math.round(normX * 100)}%, {Math.round(normY * 100)}%
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SEO Content & Navigation */}
      <ToolSeoContent tool={toolData} onSelectTool={onSelectTool || (() => {})} />
    </div>
  );
}
