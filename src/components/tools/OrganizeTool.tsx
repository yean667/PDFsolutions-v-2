import React, { useState, useEffect, useRef } from 'react';
import { 
  RotateCw, 
  Trash2, 
  Copy, 
  RotateCcw, 
  Download, 
  Plus, 
  ArrowLeft, 
  ArrowRight,
  GripVertical,
  CheckCircle2,
  CheckSquare,
  Square,
  Layers,
  Sparkles,
  Eye
} from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { triggerDownload } from '../../lib/pdfUtils';
import { organizePdfPages, PageOrganizeItem } from '../../services/organizeServices';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';
import { useUniversalWorkspace } from '../workspace/UniversalToolWorkspace';

const PdfViewer = React.lazy(() =>
  import('../PdfViewer').then((m) => ({ default: m.PdfViewer }))
);

interface PageItem extends PageOrganizeItem {
  thumbnailUrl: string;
  loading?: boolean;
}

export function OrganizeTool() {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(null);
  const [fileBuffer, setFileBuffer] = useState<ArrayBuffer | null>(null);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<PageItem[][]>([]);
  const [isRendering, setIsRendering] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Drag-and-drop state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Suppress UniversalToolWorkspace's redundant top DocumentPreview because OrganizeTool renders its own interactive thumbnail grid
  useEffect(() => {
    workspace?.setShowPreview(false);
    return () => {
      workspace?.setShowPreview(true);
    };
  }, [workspace]);

  // Sync with workspace if user uploaded via header
  useEffect(() => {
    if (workspace?.uploadedFile && workspace?.uploadedBuffer && !file) {
      loadFile(workspace.uploadedFile, workspace.uploadedBuffer);
    }
  }, [workspace?.uploadedFile, workspace?.uploadedBuffer]);

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadFile = async (selectedFile: File, buffer: ArrayBuffer) => {
    setFile(selectedFile);
    setFileBuffer(buffer);
    setError(null);
    setIsRendering(true);
    setSelectedIds(new Set());

    let pdfDoc: any = null;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { alpha: false });
    let cleanupFn: ((doc: any) => void) | null = null;

    try {
      const { getSafePdfBytes, createPdfLoadingTask, cleanupPdfDocument } = await import('../../lib/pdfjsConfig');
      cleanupFn = cleanupPdfDocument;
      const safeBytes = await getSafePdfBytes(buffer);
      const loadingTask = createPdfLoadingTask(safeBytes);
      pdfDoc = await loadingTask.promise;
      const totalPages = pdfDoc.numPages;

      // Initialize page items immediately with shimmer placeholders so the grid appears right away
      const initialPages: PageItem[] = Array.from({ length: totalPages }, (_, idx) => ({
        id: `p-${idx + 1}-${Math.random().toString(36).substring(2, 7)}`,
        originalPageNumber: idx + 1,
        rotation: 0,
        thumbnailUrl: '',
        loading: true,
      }));
      setPages(initialPages);
      setHistory([initialPages]);
      setIsRendering(false);

      const pendingUpdates = new Map<number, string>();
      const flushUpdates = () => {
        if (pendingUpdates.size === 0 || !isMountedRef.current) return;
        const batch = new Map(pendingUpdates);
        pendingUpdates.clear();
        setPages((prev) =>
          prev.map((p) =>
            batch.has(p.originalPageNumber) && p.loading
              ? { ...p, thumbnailUrl: batch.get(p.originalPageNumber) || '', loading: false }
              : p
          )
        );
        setHistory((prevHist) =>
          prevHist.map((snapshot) =>
            snapshot.map((p) =>
              batch.has(p.originalPageNumber) && p.loading
                ? { ...p, thumbnailUrl: batch.get(p.originalPageNumber) || '', loading: false }
                : p
            )
          )
        );
      };

      for (let i = 1; i <= totalPages; i++) {
        if (!isMountedRef.current) break;
        try {
          const page = await pdfDoc.getPage(i);
          const viewport = page.getViewport({ scale: 0.35 });
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          if (ctx) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvasContext: ctx, viewport }).promise;
            const thumb = canvas.toDataURL('image/jpeg', 0.85);
            pendingUpdates.set(i, thumb);
          } else {
            pendingUpdates.set(i, '');
          }
          try {
            page.cleanup();
          } catch {}
        } catch {
          pendingUpdates.set(i, '');
        }

        if (i <= 4 || i % 4 === 0 || i === totalPages) {
          flushUpdates();
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
        }
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to read PDF pages.');
      setIsRendering(false);
    } finally {
      canvas.width = 0;
      canvas.height = 0;
      if (pdfDoc) {
        if (cleanupFn) cleanupFn(pdfDoc);
        else {
          try {
            pdfDoc.destroy();
          } catch {}
        }
      }
    }
  };

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const selectedFile = files[0];
    try {
      const buffer = await selectedFile.arrayBuffer();
      workspace?.setUploadedPdf(selectedFile, buffer);
      loadFile(selectedFile, buffer);
    } catch (e: any) {
      setError(e?.message || 'Failed to read file.');
    }
  };

  const updatePages = (newPages: PageItem[]) => {
    setHistory((prev) => [...prev, newPages]);
    setPages(newPages);
  };

  const handleUndo = () => {
    if (history.length > 1) {
      const newHistory = history.slice(0, -1);
      setHistory(newHistory);
      setPages(newHistory[newHistory.length - 1]);
    }
  };

  // Selection handlers
  const toggleSelect = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    setSelectedIds(new Set(pages.map((p) => p.id)));
  };

  const deselectAll = () => {
    setSelectedIds(new Set());
  };

  // Single page mutations
  const handleRotatePage = (index: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const next = [...pages];
    next[index] = {
      ...next[index],
      rotation: (next[index].rotation + 90) % 360,
    };
    updatePages(next);
  };

  const handleDeletePage = (index: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (pages.length <= 1) {
      setError('Document must have at least one page.');
      return;
    }
    const targetId = pages[index].id;
    const next = pages.filter((_, i) => i !== index);
    setSelectedIds((prev) => {
      const copy = new Set(prev);
      copy.delete(targetId);
      return copy;
    });
    updatePages(next);
  };

  const handleDuplicatePage = (index: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const item = pages[index];
    const duplicate: PageItem = {
      ...item,
      id: `p-${item.originalPageNumber}-${Math.random().toString(36).slice(2, 7)}`,
    };
    const next = [...pages.slice(0, index + 1), duplicate, ...pages.slice(index + 1)];
    updatePages(next);
  };

  const movePage = (fromIndex: number, toIndex: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (toIndex < 0 || toIndex >= pages.length) return;
    const next = [...pages];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    updatePages(next);
  };

  // Batch actions
  const handleBatchRotate = (delta: number) => {
    if (selectedIds.size === 0) return;
    const next = pages.map((p) => {
      if (selectedIds.has(p.id)) {
        return { ...p, rotation: (p.rotation + delta + 360) % 360 };
      }
      return p;
    });
    updatePages(next);
  };

  const handleBatchDelete = () => {
    if (selectedIds.size === 0) return;
    if (selectedIds.size >= pages.length) {
      setError('Cannot delete all pages. At least one page must remain.');
      return;
    }
    const next = pages.filter((p) => !selectedIds.has(p.id));
    setSelectedIds(new Set());
    updatePages(next);
  };

  // Drag and Drop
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
    movePage(draggedIndex, targetIndex);
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleExport = async () => {
    if (!fileBuffer || pages.length === 0) return;
    setIsProcessing(true);
    setError(null);

    try {
      const output = await organizePdfPages(fileBuffer, pages);
      setOutputBuffer(output);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to organize PDF.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setFileBuffer(null);
    setPages([]);
    setSelectedIds(new Set());
    setOutputBuffer(null);
    setError(null);
    workspace?.setUploadedPdf(null, null);
  };

  if (!file) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        label="Select PDF file"
        sublabel="or drop your document to organize and rearrange pages"
      />
    );
  }

  if (isProcessing) {
    return <ProcessingStatus statusMessage="Reordering and assembling PDF pages..." />;
  }

  if (outputBuffer) {
    return (
      <div className="space-y-6 animate-fade-in font-sans">
        <DownloadCard
          fileName={`organized-${file.name}`}
          fileSize={outputBuffer.byteLength}
          originalSize={fileBuffer?.byteLength}
          onDownload={() => triggerDownload(outputBuffer, `organized-${file.name}`)}
          onReset={handleReset}
          customDetails={[
            { label: 'Total Pages', value: pages.length },
            { label: 'Original Pages', value: history[0]?.length || pages.length }
          ]}
        />

        <div className="bg-white border border-[#dde1f0] rounded-xl p-4 shadow-2xs">
          <h3 className="text-xs uppercase tracking-wider font-semibold text-[#56608a] mb-3 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-[#2f4bff]" />
            <span>Reorganized Document Preview</span>
          </h3>
          <React.Suspense fallback={<div className="h-64 rounded-2xl bg-white border border-[#dde1f0] animate-shimmer" />}>
            <PdfViewer data={outputBuffer} title={`organized-${file.name}`} />
          </React.Suspense>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Workspace Action & Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-white border border-[#dde1f0] shadow-2xs">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-[#101936]">
            {pages.length} {pages.length === 1 ? 'Page' : 'Pages'}
          </span>
          <span className="text-xs text-[#56608a] truncate max-w-[200px] sm:max-w-xs">({file.name})</span>
          {selectedIds.size > 0 && (
            <span className="text-xs font-medium text-[#2f4bff] bg-[#f6f7fb] px-2 py-0.5 rounded-full">
              {selectedIds.size} selected
            </span>
          )}
        </div>

        {/* Action Controls & Batch Options */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Multi-Selection Controls */}
          {selectedIds.size > 0 ? (
            <div className="flex items-center gap-1.5 bg-[#f6f7fb] p-1 rounded-lg border border-[#dde1f0]">
              <button
                onClick={() => handleBatchRotate(90)}
                className="px-2 py-1 text-xs font-medium text-[#101936] hover:bg-white rounded transition-colors cursor-pointer flex items-center gap-1"
                title="Rotate selected pages 90 degrees clockwise"
              >
                <RotateCw className="w-3.5 h-3.5 text-[#2f4bff]" />
                <span>Rotate ({selectedIds.size})</span>
              </button>
              <button
                onClick={handleBatchDelete}
                className="px-2 py-1 text-xs font-medium text-red-600 hover:bg-white rounded transition-colors cursor-pointer flex items-center gap-1"
                title="Delete selected pages"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete ({selectedIds.size})</span>
              </button>
              <button
                onClick={deselectAll}
                className="px-2 py-1 text-xs font-medium text-[#56608a] hover:text-[#101936] hover:bg-white rounded transition-colors cursor-pointer"
              >
                Deselect
              </button>
            </div>
          ) : (
            <button
              onClick={selectAll}
              className="px-2.5 py-1.5 text-xs font-medium bg-[#f6f7fb] hover:bg-[#f6f7fb] border border-[#dde1f0] text-[#101936] rounded-lg transition-colors cursor-pointer"
            >
              Select All
            </button>
          )}

          <button
            onClick={handleUndo}
            disabled={history.length <= 1}
            className="px-3 py-1.5 rounded-lg border border-[#dde1f0] bg-white text-xs font-medium text-[#101936] hover:bg-[#f6f7fb] disabled:opacity-40 flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
            title="Undo last change"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#56608a]" />
            <span>Undo</span>
          </button>

          <button
            onClick={handleExport}
            disabled={pages.length === 0}
            className="px-5 py-2 rounded-lg bg-[#101936] hover:bg-[#2f4bff] disabled:opacity-50 text-white text-xs sm:text-sm font-medium flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Save & Export PDF</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      )}

      {/* Pages Grid with Drag & Drop */}
      {isRendering ? (
        <div className="py-20 text-center bg-white rounded-xl border border-[#dde1f0]">
          <div className="w-8 h-8 border-3 border-[#2f4bff] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-medium text-[#101936]">Loading page previews with PDF.js...</p>
          <p className="text-[11px] text-[#56608a] mt-0.5">Generating high-fidelity thumbnails directly in your browser</p>
        </div>
      ) : (
        <div>
          <p className="text-xs text-[#56608a] mb-3 px-1">
            Drag cards to reorder. Click a card to select for batch rotation or removal.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4">
            {pages.map((page, index) => {
              const isSelected = selectedIds.has(page.id);
              const isBeingDragged = draggedIndex === index;
              const isDragTarget = dragOverIndex === index;

              return (
                <div
                  key={page.id}
                  draggable
                  onDragStart={(e) => handleDragStart(index, e)}
                  onDragOver={(e) => handleDragOver(index, e)}
                  onDragEnd={handleDragEnd}
                  onDrop={(e) => handleDrop(index, e)}
                  onClick={() => toggleSelect(page.id)}
                  className={`group relative bg-white border rounded-xl p-2.5 shadow-2xs transition-all cursor-move select-none flex flex-col justify-between ${
                    isSelected
                      ? 'border-[#2f4bff] ring-2 ring-[#2f4bff]/25 bg-[#f6f7fb]/30'
                      : 'border-[#dde1f0] hover:border-[#2f4bff]/50 hover:shadow-xs'
                  } ${isDragTarget ? 'border-[#2f4bff] ring-2 ring-[#2f4bff]/40 bg-[#f6f7fb]' : ''} ${
                    isBeingDragged ? 'opacity-30 scale-95 border-dashed border-[#2f4bff]' : ''
                  }`}
                >
                  {/* Thumbnail Container */}
                  <div className="relative aspect-[1/1.3] bg-[#dde1f0] rounded-lg overflow-hidden flex items-center justify-center border border-[#dde1f0] mb-2 shadow-2xs">
                    {page.thumbnailUrl ? (
                      <img
                        src={page.thumbnailUrl}
                        alt={`Page ${index + 1}`}
                        className="max-h-full max-w-full object-contain transition-transform duration-200 pointer-events-none animate-fade-in"
                        style={{ transform: `rotate(${page.rotation}deg)` }}
                      />
                    ) : page.loading ? (
                      <div className="w-full h-full animate-shimmer flex items-center justify-center">
                        <span className="text-[10px] font-mono text-[#56608a]">Page {page.originalPageNumber}</span>
                      </div>
                    ) : (
                      <span className="text-xs font-mono text-[#56608a]">Page {page.originalPageNumber}</span>
                    )}

                    {/* Drag Handle Icon on Hover */}
                    <div className="absolute top-2 right-2 p-1 rounded bg-black/40 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                      <GripVertical className="w-3.5 h-3.5" />
                    </div>

                    {/* Page Number Badge & Select Checkbox */}
                    <div className="absolute top-2 left-2 flex items-center gap-1.5">
                      <div className="px-1.5 py-0.5 rounded bg-[#101936]/80 text-white text-[10px] font-mono font-semibold">
                        {index + 1}
                      </div>
                      <button
                        onClick={(e) => toggleSelect(page.id, e)}
                        className={`w-5 h-5 rounded flex items-center justify-center transition-colors cursor-pointer ${
                          isSelected ? 'bg-[#2f4bff] text-white shadow-2xs' : 'bg-white/90 text-[#56608a] hover:bg-white'
                        }`}
                      >
                        {isSelected ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    {page.rotation > 0 && (
                      <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/60 text-white text-[9px] font-mono">
                        +{page.rotation}°
                      </div>
                    )}
                  </div>

                  {/* Action buttons per page */}
                  <div className="flex items-center justify-between pt-1 border-t border-[#dde1f0]">
                    <div className="flex items-center gap-0.5">
                      <button
                        onClick={(e) => movePage(index, index - 1, e)}
                        disabled={index === 0}
                        className="p-1 rounded text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb] disabled:opacity-20 transition-colors cursor-pointer"
                        title="Move Left"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => movePage(index, index + 1, e)}
                        disabled={index === pages.length - 1}
                        className="p-1 rounded text-[#56608a] hover:text-[#101936] hover:bg-[#f6f7fb] disabled:opacity-20 transition-colors cursor-pointer"
                        title="Move Right"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-0.5">
                      <button
                        onClick={(e) => handleRotatePage(index, e)}
                        className="p-1 rounded text-[#56608a] hover:text-[#2f4bff] hover:bg-[#f6f7fb] transition-colors cursor-pointer"
                        title="Rotate 90°"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => handleDuplicatePage(index, e)}
                        className="p-1 rounded text-[#56608a] hover:text-[#2f4bff] hover:bg-[#f6f7fb] transition-colors cursor-pointer"
                        title="Duplicate Page"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => handleDeletePage(index, e)}
                        className="p-1 rounded text-[#56608a] hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                        title="Delete Page"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
