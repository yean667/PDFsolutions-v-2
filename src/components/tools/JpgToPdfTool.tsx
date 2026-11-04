import { useState, useRef, useEffect } from 'react';
import { 
  FileImage, 
  Download, 
  CheckCircle, 
  RotateCcw, 
  ShieldCheck, 
  AlertCircle,
  Plus, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  ChevronRight, 
  Sliders, 
  Eye, 
  Copy, 
  Check,
  GripVertical,
  RotateCw,
  Info
} from 'lucide-react';
import { convertImagesToPdf, formatBytes, triggerDownload, ImageToPdfOptions } from '../../lib/pdfUtils';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { PdfProcessingAnimation, DownloadReadyState, ErrorStateAnimation } from '../ui/LoadingAnimations';

import { ToolSeoContent } from '../ToolSeoContent';
import { TOOLS } from '../../data/toolsData';

interface ImageItem {
  id: string;
  file: File;
  previewUrl: string;
  buffer: ArrayBuffer;
  rotation: number;
}

interface JpgToPdfToolProps {
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateTools: () => void;
  onSelectTool?: (slug: string) => void;
}

export function JpgToPdfTool({ onBack: _onBack, onNavigateHome, onNavigateTools, onSelectTool }: JpgToPdfToolProps) {
  const toolData = TOOLS.find((t) => t.slug === 'jpg-to-pdf')!;
  const [images, setImages] = useState<ImageItem[]>([]);
  const [paperFormat, setPaperFormat] = useState<'fit' | 'a4' | 'letter'>('a4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [margin, setMargin] = useState<ImageToPdfOptions['margin']>('small');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [outputPdf, setOutputPdf] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Drag and drop state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    };
  }, []);

  const handleFilesAdded = async (fileList: FileList | File[]) => {
    setError(null);
    setNotification(null);
    const validFiles = Array.from(fileList).filter((f) => 
      f.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(f.name)
    );

    if (validFiles.length === 0) {
      setError('Please select valid image files (JPG, PNG, WebP).');
      return;
    }

    // Duplicate detection
    const existingKeys = new Set(images.map((i) => `${i.file.name}-${i.file.size}`));
    const nonDuplicates = validFiles.filter((f) => !existingKeys.has(`${f.name}-${f.size}`));
    const duplicateCount = validFiles.length - nonDuplicates.length;

    if (nonDuplicates.length === 0) {
      setNotification('All selected images are already in the list.');
      return;
    }

    if (duplicateCount > 0) {
      setNotification(`${duplicateCount} duplicate ${duplicateCount === 1 ? 'image was' : 'images were'} omitted.`);
    }

    try {
      const newItems: ImageItem[] = [];
      for (const file of nonDuplicates) {
        const buffer = await file.arrayBuffer();
        const previewUrl = URL.createObjectURL(file);
        newItems.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          file,
          previewUrl,
          buffer,
          rotation: 0
        });
      }
      setImages((prev) => [...prev, ...newItems]);
      setOutputPdf(null);
    } catch (err: unknown) {
      console.error(err);
      setError('Failed to process some image files.');
    }
  };

  // Drag-and-drop
  const handleDragStart = (index: number, e: React.DragEvent) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', `${index}`);
  };

  const handleDragOver = (index: number, e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDrop = (targetIndex: number, e: React.DragEvent) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    setImages((prev) => {
      const copy = [...prev];
      const [draggedItem] = copy.splice(draggedIndex, 1);
      copy.splice(targetIndex, 0, draggedItem);
      return copy;
    });

    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const moveImage = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const rotateImage = (index: number) => {
    setImages((prev) => {
      const copy = [...prev];
      copy[index] = {
        ...copy[index],
        rotation: (copy[index].rotation + 90) % 360
      };
      return copy;
    });
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((img) => img.id !== id);
    });
  };

  const handleConvert = async () => {
    if (images.length === 0) {
      setError('Please add at least one image to convert.');
      return;
    }

    setIsProcessing(true);
    setError(null);
    setNotification(null);
    setProgress({ current: 1, total: images.length });

    let finalPageSize: ImageToPdfOptions['pageSize'] = 'fit';
    if (paperFormat === 'a4') {
      finalPageSize = orientation === 'portrait' ? 'a4-portrait' : 'a4-landscape';
    } else if (paperFormat === 'letter') {
      finalPageSize = orientation === 'portrait' ? 'letter-portrait' : 'letter-landscape';
    }

    try {
      const pdfBytes = await convertImagesToPdf(
        images.map((img) => ({
          buffer: img.buffer,
          type: img.file.type,
          name: img.file.name,
          rotation: img.rotation
        })),
        { pageSize: finalPageSize, margin },
        (current, total) => setProgress({ current, total })
      );
      setOutputPdf(pdfBytes);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to generate PDF from images.');
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  const handleDownload = () => {
    if (!outputPdf) return;
    triggerDownload(outputPdf, 'PDFSolutions-images.pdf');
  };

  const handleReset = () => {
    images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    setImages([]);
    setOutputPdf(null);
    setError(null);
    setNotification(null);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-7 py-10 sm:py-12 animate-fade-in font-sans">
      {/* Reference .back link & Share */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <a
          href="/tools"
          onClick={(e) => { e.preventDefault(); onNavigateTools(); }}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#56608a] hover:text-[#101936] transition-colors cursor-pointer"
        >
          <span>← Back to all tools</span>
        </a>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyLink}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#dde1f0] text-xs font-semibold text-[#101936] hover:bg-[#ffd84d] hover:border-[#ffd84d] transition-colors cursor-pointer"
          >
            {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedUrl ? 'Link Copied' : 'Share Tool'}</span>
          </button>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#dde1f0] text-xs font-semibold text-[#101936]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#2f4bff]" strokeWidth={2.2} />
            <span>100% Client-Side</span>
          </div>
        </div>
      </div>

      {/* Reference .tp Header */}
      <div className="mb-7">
        <h1 className="font-['Bricolage_Grotesque'] text-[34px] sm:text-[46px] font-extrabold text-[#101936] tracking-[-0.025em] leading-[1.05]">
          {toolData.h1 || 'Convert JPG Images to PDF Online'}
        </h1>
        <p className="mt-2.5 text-[16px] text-[#56608a] max-w-[58ch] font-normal leading-[1.55]">
          Convert multiple photos and graphic files into a single, clean PDF document.
        </p>
      </div>

      {error && (
        <div className="mb-6">
          <ErrorStateAnimation message={error} onDismiss={() => setError(null)} />
        </div>
      )}

      {notification && (
        <div className="mb-6 p-3.5 rounded-lg bg-[#f6f7fb] border border-[#2f4bff]/25 text-[#2f4bff] flex items-center gap-2.5 text-xs sm:text-sm">
          <Info className="w-4 h-4 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Main Workspace */}
      {images.length === 0 ? (
        <FileDropzone
          onFilesSelected={handleFilesAdded}
          multiple
          accept="image/*,.jpg,.jpeg,.png,.webp"
          label="Choose images to convert"
          sublabel="or drag and drop JPG, PNG, or WebP files here"
          helperText="Combine multiple images into one organized PDF"
        />
      ) : isProcessing ? (
        <PdfProcessingAnimation
          statusMessage="Converting images to PDF..."
          subMessage={
            progress
              ? `Embedding image ${progress.current} of ${progress.total} (${paperFormat.toUpperCase()} ${orientation})`
              : `Embedding ${images.length} ${images.length === 1 ? 'image' : 'images'} into PDF`
          }
          progressPercent={progress && progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : null}
        />
      ) : outputPdf ? (
        /* Completed Screen with PDF Live Preview */
        <div className="space-y-6 animate-fade-in">
          <DownloadReadyState
            fileName="PDFSolutions-images.pdf"
            fileSize={outputPdf.byteLength}
            onDownload={handleDownload}
            onReset={handleReset}
            downloadLabel="Download Generated PDF"
            resetLabel="Convert More Images"
            successMessage={`Combined ${images.length} ${images.length === 1 ? 'image' : 'images'} into a single PDF document.`}
            customDetails={[
              { label: 'Total Images', value: images.length },
              { label: 'Page Layout', value: `${paperFormat.toUpperCase()} (${orientation})` },
            ]}
          />

          {/* Generated Document Live Preview */}
          <div className="mt-6">
            <h3 className="text-sm font-semibold text-[#101936] mb-2.5 flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#2f4bff]" strokeWidth={2} />
              <span>Preview Generated Document</span>
            </h3>
            <PdfViewer data={outputPdf} title="PDFSolutions Converted Images" />
          </div>
        </div>
      ) : (
        /* Image List + Options */
        <div className="space-y-6">
          {/* Top Bar with Add button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-[#dde1f0] shadow-2xs">
            <div className="text-xs sm:text-sm text-[#56608a]">
              <strong className="text-[#101936] font-semibold">{images.length} {images.length === 1 ? 'image' : 'images'} queued</strong>
              <span className="ml-2">· Drag cards to change page sequence</span>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.jpg,.jpeg,.png,.webp"
                multiple
                onChange={(e) => e.target.files && handleFilesAdded(e.target.files)}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-1.5 text-xs font-medium bg-[#f6f7fb] hover:bg-[#f6f7fb] border border-[#dde1f0] text-[#101936] hover:text-[#2f4bff] rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#2f4bff]" strokeWidth={2} />
                <span>Add More Images</span>
              </button>
              <button
                onClick={handleReset}
                className="px-2.5 py-1.5 text-xs font-medium text-[#56608a] hover:text-[#D64545] rounded-lg transition-colors cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>

          {/* Options: Dimensions, Orientation, Margins */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white p-5 rounded-xl border border-[#dde1f0] shadow-2xs">
            {/* Paper Size */}
            <div>
              <label className="text-xs font-semibold text-[#101936] flex items-center gap-1.5 mb-2">
                <Sliders className="w-3.5 h-3.5 text-[#2f4bff]" />
                <span>Page Size</span>
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'a4', label: 'A4' },
                  { id: 'letter', label: 'Letter' },
                  { id: 'fit', label: 'Fit to Image' }
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setPaperFormat(item.id as any)}
                    className={`h-8 px-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      paperFormat === item.id
                        ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] shadow-2xs'
                        : 'border-[#dde1f0] bg-white text-[#56608a] hover:border-[#2f4bff]/40 hover:bg-[#f6f7fb]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Orientation */}
            <div>
              <label className="text-xs font-semibold text-[#101936] flex items-center gap-1.5 mb-2">
                <Sliders className="w-3.5 h-3.5 text-[#2f4bff]" />
                <span>Orientation</span>
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'portrait', label: 'Portrait' },
                  { id: 'landscape', label: 'Landscape' }
                ].map((item) => (
                  <button
                    key={item.id}
                    disabled={paperFormat === 'fit'}
                    onClick={() => setOrientation(item.id as any)}
                    className={`h-8 px-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer disabled:opacity-40 ${
                      orientation === item.id && paperFormat !== 'fit'
                        ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] shadow-2xs'
                        : 'border-[#dde1f0] bg-white text-[#56608a] hover:border-[#2f4bff]/40 hover:bg-[#f6f7fb]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Margins */}
            <div>
              <label className="text-xs font-semibold text-[#101936] flex items-center gap-1.5 mb-2">
                <Sliders className="w-3.5 h-3.5 text-[#2f4bff]" />
                <span>Margins</span>
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'none', label: 'None' },
                  { id: 'small', label: 'Compact' },
                  { id: 'normal', label: 'Standard' }
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setMargin(item.id as any)}
                    className={`h-8 px-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      margin === item.id
                        ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] shadow-2xs'
                        : 'border-[#dde1f0] bg-white text-[#56608a] hover:border-[#2f4bff]/40 hover:bg-[#f6f7fb]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Grid of Preview Cards with Drag & Drop and Rotate */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
            {images.map((img, index) => {
              const isBeingDragged = draggedIndex === index;
              const isDragTarget = dragOverIndex === index;

              return (
                <div
                  key={img.id}
                  draggable
                  onDragStart={(e) => handleDragStart(index, e)}
                  onDragOver={(e) => handleDragOver(index, e)}
                  onDragEnd={handleDragEnd}
                  onDrop={(e) => handleDrop(index, e)}
                  className={`bg-white border rounded-xl p-2.5 flex flex-col justify-between shadow-2xs transition-all cursor-move select-none group ${
                    isDragTarget
                      ? 'border-[#2f4bff] ring-2 ring-[#2f4bff]/25 bg-[#f6f7fb]/40'
                      : 'border-[#dde1f0] hover:border-[#2f4bff]/40'
                  } ${isBeingDragged ? 'opacity-30 scale-95 border-dashed border-[#2f4bff]' : ''}`}
                >
                  <div className="relative aspect-square rounded-lg overflow-hidden bg-[#dde1f0] border border-[#dde1f0] mb-2 flex items-center justify-center p-1 shadow-2xs">
                    <img
                      src={img.previewUrl}
                      alt={img.file.name}
                      className="max-h-full max-w-full object-contain pointer-events-none transition-transform duration-150"
                      style={{ transform: `rotate(${img.rotation}deg)` }}
                    />
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#101936]/80 text-white text-[10px] font-mono font-semibold">
                      #{index + 1}
                    </span>

                    <button
                      onClick={(e) => { e.stopPropagation(); rotateImage(index); }}
                      className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-white/90 hover:bg-white text-[#101936] shadow-xs transition-colors cursor-pointer"
                      title="Rotate 90° clockwise"
                    >
                      <RotateCw className="w-3.5 h-3.5 text-[#2f4bff]" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-[#dde1f0]">
                    <span className="text-xs font-semibold text-[#101936] truncate max-w-[85px] sm:max-w-[100px]">
                      {img.file.name}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <button
                        onClick={(e) => { e.stopPropagation(); moveImage(index, 'up'); }}
                        disabled={index === 0}
                        className="p-1 rounded text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb] disabled:opacity-20 cursor-pointer"
                        title="Move Earlier"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); moveImage(index, 'down'); }}
                        disabled={index === images.length - 1}
                        className="p-1 rounded text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb] disabled:opacity-20 cursor-pointer"
                        title="Move Later"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); removeImage(img.id); }}
                        className="p-1 rounded text-[#56608a] hover:text-[#D64545] hover:bg-red-50 cursor-pointer"
                        title="Remove Image"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Action Trigger */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <span className="text-xs text-[#56608a]">
              Output format: {paperFormat.toUpperCase()} ({orientation}) · {images.length} {images.length === 1 ? 'page' : 'pages'}
            </span>
            <button
              onClick={handleConvert}
              disabled={isProcessing || images.length === 0}
              className="w-full sm:w-auto h-10 px-6 bg-[#101936] hover:bg-[#2f4bff] disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
            >
              {isProcessing ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Converting {progress ? `Image ${progress.current} of ${progress.total}` : 'images'}...</span>
                </>
              ) : (
                <>
                  <FileImage className="w-4 h-4" />
                  <span>Convert {images.length} {images.length === 1 ? 'Image' : 'Images'} to PDF</span>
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
