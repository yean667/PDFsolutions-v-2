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
          name: img.file.name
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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 animate-fade-in font-sans">
      {/* Breadcrumbs & Share */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#667085]">
          <a href="/" onClick={(e) => { e.preventDefault(); onNavigateHome(); }} className="hover:text-[#202938] transition-colors">Home</a>
          <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
          <a href="/tools" onClick={(e) => { e.preventDefault(); onNavigateTools(); }} className="hover:text-[#202938] transition-colors">All Tools</a>
          <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
          <span className="text-[#202938] font-medium" aria-current="page">JPG to PDF</span>
        </nav>

        <button
          onClick={handleCopyLink}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#DFE2DF] text-xs font-medium text-[#667085] hover:text-[#202938] hover:border-[#3867C8]/40 hover:bg-[#E8EDF5] transition-colors cursor-pointer shadow-2xs"
        >
          {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#16845B]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedUrl ? 'Link Copied' : 'Share Tool'}</span>
        </button>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#EDF3FF] border border-[#3867C8]/20 flex items-center justify-center text-[#3867C8] shrink-0">
            <FileImage className="w-5 h-5 text-[#3867C8]" strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-[26px] sm:text-[32px] font-semibold text-[#202938] tracking-tight leading-tight">
              {toolData.h1 || 'Convert JPG Images to PDF Online'}
            </h1>
            <p className="mt-1 text-sm text-[#667085] font-normal leading-relaxed">
              Convert multiple photos and graphic files into a single, clean PDF document.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#DFE2DF] text-xs text-[#202938] shadow-2xs shrink-0 self-start sm:self-center">
          <ShieldCheck className="w-4 h-4 text-[#16845B]" strokeWidth={2} />
          <span className="font-medium">Local Browser Processing</span>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-3.5 rounded-lg bg-red-50 border border-red-200 text-[#D64545] flex items-center gap-2.5 text-xs sm:text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notification && (
        <div className="mb-6 p-3.5 rounded-lg bg-[#EDF3FF] border border-[#3867C8]/25 text-[#3867C8] flex items-center gap-2.5 text-xs sm:text-sm">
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
      ) : outputPdf ? (
        /* Completed Screen with PDF Live Preview */
        <div className="space-y-6">
          <div className="bg-white border border-[#DFE2DF] rounded-xl p-6 sm:p-8 text-center shadow-sm">
            <div className="w-11 h-11 mx-auto rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#16845B] mb-3.5">
              <CheckCircle className="w-6 h-6" strokeWidth={2} />
            </div>
            <h2 className="text-[20px] font-semibold text-[#202938] tracking-tight">
              PDF Created Successfully
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#667085]">
              Combined {images.length} images into a single document · <span className="tabular-nums font-mono">{formatBytes(outputPdf.byteLength)}</span>
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-6">
              <button
                onClick={handleDownload}
                className="w-full sm:w-auto h-10 px-5 bg-[#3867C8] hover:bg-[#2E57AD] text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <Download className="w-4 h-4" strokeWidth={1.75} />
                <span>Download Generated PDF</span>
              </button>
              <button
                onClick={handleReset}
                className="w-full sm:w-auto h-10 px-4 bg-white hover:bg-[#E8EDF5] text-[#202938] text-sm font-medium rounded-lg border border-[#DFE2DF] flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#667085]" strokeWidth={1.75} />
                <span>Convert More Images</span>
              </button>
            </div>
          </div>

          {/* Generated Document Live Preview */}
          <div className="mt-6">
            <h3 className="text-sm font-semibold text-[#202938] mb-2.5 flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#3867C8]" strokeWidth={2} />
              <span>Preview Generated Document</span>
            </h3>
            <PdfViewer data={outputPdf} title="PDFSolutions Converted Images" />
          </div>
        </div>
      ) : (
        /* Image List + Options */
        <div className="space-y-6">
          {/* Top Bar with Add button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-[#DFE2DF] shadow-2xs">
            <div className="text-xs sm:text-sm text-[#667085]">
              <strong className="text-[#202938] font-semibold">{images.length} {images.length === 1 ? 'image' : 'images'} queued</strong>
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
                className="px-3.5 py-1.5 text-xs font-medium bg-[#F0F1ED] hover:bg-[#E8EDF5] border border-[#DFE2DF] text-[#202938] hover:text-[#3867C8] rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#3867C8]" strokeWidth={2} />
                <span>Add More Images</span>
              </button>
              <button
                onClick={handleReset}
                className="px-2.5 py-1.5 text-xs font-medium text-[#667085] hover:text-[#D64545] rounded-lg transition-colors cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>

          {/* Options: Dimensions, Orientation, Margins */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white p-5 rounded-xl border border-[#DFE2DF] shadow-2xs">
            {/* Paper Size */}
            <div>
              <label className="text-xs font-semibold text-[#202938] flex items-center gap-1.5 mb-2">
                <Sliders className="w-3.5 h-3.5 text-[#3867C8]" />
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
                        ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] shadow-2xs'
                        : 'border-[#DFE2DF] bg-white text-[#667085] hover:border-[#3867C8]/40 hover:bg-[#E8EDF5]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Orientation */}
            <div>
              <label className="text-xs font-semibold text-[#202938] flex items-center gap-1.5 mb-2">
                <Sliders className="w-3.5 h-3.5 text-[#3867C8]" />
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
                        ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] shadow-2xs'
                        : 'border-[#DFE2DF] bg-white text-[#667085] hover:border-[#3867C8]/40 hover:bg-[#E8EDF5]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Margins */}
            <div>
              <label className="text-xs font-semibold text-[#202938] flex items-center gap-1.5 mb-2">
                <Sliders className="w-3.5 h-3.5 text-[#3867C8]" />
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
                        ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] shadow-2xs'
                        : 'border-[#DFE2DF] bg-white text-[#667085] hover:border-[#3867C8]/40 hover:bg-[#E8EDF5]'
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
                      ? 'border-[#3867C8] ring-2 ring-[#3867C8]/25 bg-[#EDF3FF]/40'
                      : 'border-[#DFE2DF] hover:border-[#3867C8]/40'
                  } ${isBeingDragged ? 'opacity-30 scale-95 border-dashed border-[#3867C8]' : ''}`}
                >
                  <div className="relative aspect-square rounded-lg overflow-hidden bg-[#E7E9E7] border border-[#DFE2DF] mb-2 flex items-center justify-center p-1 shadow-2xs">
                    <img
                      src={img.previewUrl}
                      alt={img.file.name}
                      className="max-h-full max-w-full object-contain pointer-events-none transition-transform duration-150"
                      style={{ transform: `rotate(${img.rotation}deg)` }}
                    />
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#202938]/80 text-white text-[10px] font-mono font-semibold">
                      #{index + 1}
                    </span>

                    <button
                      onClick={(e) => { e.stopPropagation(); rotateImage(index); }}
                      className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-white/90 hover:bg-white text-[#202938] shadow-xs transition-colors cursor-pointer"
                      title="Rotate 90° clockwise"
                    >
                      <RotateCw className="w-3.5 h-3.5 text-[#3867C8]" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-[#DFE2DF]">
                    <span className="text-xs font-semibold text-[#202938] truncate max-w-[85px] sm:max-w-[100px]">
                      {img.file.name}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <button
                        onClick={(e) => { e.stopPropagation(); moveImage(index, 'up'); }}
                        disabled={index === 0}
                        className="p-1 rounded text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5] disabled:opacity-20 cursor-pointer"
                        title="Move Earlier"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); moveImage(index, 'down'); }}
                        disabled={index === images.length - 1}
                        className="p-1 rounded text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5] disabled:opacity-20 cursor-pointer"
                        title="Move Later"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); removeImage(img.id); }}
                        className="p-1 rounded text-[#667085] hover:text-[#D64545] hover:bg-red-50 cursor-pointer"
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
            <span className="text-xs text-[#667085]">
              Output format: {paperFormat.toUpperCase()} ({orientation}) · {images.length} {images.length === 1 ? 'page' : 'pages'}
            </span>
            <button
              onClick={handleConvert}
              disabled={isProcessing || images.length === 0}
              className="w-full sm:w-auto h-10 px-6 bg-[#3867C8] hover:bg-[#2E57AD] disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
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
