import { useState, useRef } from 'react';
import { 
  Files, 
  Download, 
  CheckCircle, 
  RotateCcw, 
  ShieldCheck, 
  AlertCircle,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  FileCheck,
  ChevronRight,
  Eye,
  Copy,
  Check,
  GripVertical,
  Info
} from 'lucide-react';
import { mergePdfDocuments, formatBytes, triggerDownload, getPdfPageCount } from '../../lib/pdfUtils';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';

import { ToolSeoContent } from '../ToolSeoContent';
import { TOOLS } from '../../data/toolsData';

interface MergeFileItem {
  id: string;
  file: File;
  buffer: ArrayBuffer;
  pages: number;
}

interface MergeToolProps {
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateTools: () => void;
  onSelectTool?: (slug: string) => void;
}

export function MergeTool({ onBack: _onBack, onNavigateHome, onNavigateTools, onSelectTool }: MergeToolProps) {
  const toolData = TOOLS.find((t) => t.slug === 'merge-pdf')!;
  const [items, setItems] = useState<MergeFileItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [mergedBuffer, setMergedBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFilesAdded = async (fileList: FileList | File[]) => {
    setError(null);
    setNotification(null);
    const incomingFiles = Array.from(fileList);
    const validFiles = incomingFiles.filter((f) => f.name.toLowerCase().endsWith('.pdf'));

    if (validFiles.length === 0) {
      setError('Please select valid PDF files (.pdf).');
      return;
    }

    // Duplicate detection: check if existing items already contain the file
    const existingKeys = new Set(items.map((i) => `${i.file.name}-${i.file.size}`));
    const nonDuplicates = validFiles.filter((f) => !existingKeys.has(`${f.name}-${f.size}`));
    const duplicateCount = validFiles.length - nonDuplicates.length;

    if (nonDuplicates.length === 0) {
      setNotification('All selected files are already in the merge list.');
      return;
    }

    if (duplicateCount > 0) {
      setNotification(`${duplicateCount} duplicate ${duplicateCount === 1 ? 'file was' : 'files were'} omitted.`);
    }

    try {
      const newItems: MergeFileItem[] = [];
      for (const file of nonDuplicates) {
        const buffer = await file.arrayBuffer();
        const pages = await getPdfPageCount(buffer);
        newItems.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          file,
          buffer,
          pages
        });
      }
      setItems((prev) => [...prev, ...newItems]);
      setMergedBuffer(null);
    } catch (err: unknown) {
      console.error(err);
      setError('Error parsing some PDF files. Ensure they are not password protected.');
    }
  };

  // HTML5 Drag-and-Drop Handlers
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

    setItems((prev) => {
      const copy = [...prev];
      const [draggedItem] = copy.splice(draggedIndex, 1);
      copy.splice(targetIndex, 0, draggedItem);
      return copy;
    });

    setDraggedIndex(null);
    setDragOverIndex(null);
    setMergedBuffer(null);
  };

  // Quick Sorting helpers
  const sortAlphabetical = (ascending = true) => {
    setItems((prev) => {
      const copy = [...prev];
      copy.sort((a, b) => {
        const cmp = a.file.name.localeCompare(b.file.name, undefined, { numeric: true, sensitivity: 'base' });
        return ascending ? cmp : -cmp;
      });
      return copy;
    });
    setMergedBuffer(null);
  };

  const sortByPages = () => {
    setItems((prev) => {
      const copy = [...prev];
      copy.sort((a, b) => b.pages - a.pages);
      return copy;
    });
    setMergedBuffer(null);
  };

  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    setItems((prev) => {
      const copy = [...prev];
      const temp = copy[index - 1];
      copy[index - 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
    setMergedBuffer(null);
  };

  const handleMoveDown = (index: number) => {
    if (index >= items.length - 1) return;
    setItems((prev) => {
      const copy = [...prev];
      const temp = copy[index + 1];
      copy[index + 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
    setMergedBuffer(null);
  };

  const handleRemove = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    setMergedBuffer(null);
  };

  const handleMerge = async () => {
    if (items.length < 2) {
      setError('Please add at least 2 PDF files to merge.');
      return;
    }

    setIsProcessing(true);
    setError(null);
    setNotification(null);
    setProgress({ current: 0, total: items.length });

    try {
      const filesToMerge = items.map((i) => ({ buffer: i.buffer, name: i.file.name }));
      const output = await mergePdfDocuments(filesToMerge, (current, total) => {
        setProgress({ current, total });
      });

      setMergedBuffer(output);
    } catch (err: unknown) {
      console.error(err);
      setError('Failed to merge PDF files. Some documents might contain protected or corrupted structures.');
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  const handleDownload = () => {
    if (!mergedBuffer) return;
    const baseName = items[0]?.file.name.replace(/\.[^/.]+$/, '') || 'document';
    triggerDownload(mergedBuffer, `${baseName}-merged.pdf`);
  };

  const handleReset = () => {
    setItems([]);
    setMergedBuffer(null);
    setError(null);
    setNotification(null);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const totalPages = items.reduce((sum, item) => sum + item.pages, 0);
  const totalSize = items.reduce((sum, item) => sum + item.file.size, 0);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 animate-fade-in">
      {/* Breadcrumbs & Utility bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#667085]">
          <a href="/" onClick={(e) => { e.preventDefault(); onNavigateHome(); }} className="hover:text-[#202938] transition-colors">Home</a>
          <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
          <a href="/tools" onClick={(e) => { e.preventDefault(); onNavigateTools(); }} className="hover:text-[#202938] transition-colors">All Tools</a>
          <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
          <span className="text-[#202938] font-medium" aria-current="page">Merge PDF</span>
        </nav>

        <button
          onClick={handleCopyLink}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#DFE2DF] text-xs font-medium text-[#667085] hover:text-[#202938] hover:border-[#3867C8]/40 hover:bg-[#E8EDF5] transition-colors cursor-pointer shadow-2xs"
        >
          {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#16845B]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedUrl ? 'Link Copied' : 'Share Tool'}</span>
        </button>
      </div>

      {/* Header with single H1 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#EDF3FF] border border-[#3867C8]/20 flex items-center justify-center text-[#3867C8] shrink-0">
            <Files className="w-5 h-5 text-[#3867C8]" strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-[26px] sm:text-[32px] font-semibold text-[#202938] tracking-tight leading-tight">
              {toolData.h1 || 'Merge PDF Files Online'}
            </h1>
            <p className="mt-1 text-sm text-[#667085] font-normal leading-relaxed">
              Combine multiple PDF documents into a single, perfectly sequenced file in seconds.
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

      {/* Workspace States */}
      {items.length === 0 ? (
        <FileDropzone
          onFilesSelected={handleFilesAdded}
          multiple={true}
          label="Choose PDF files"
          sublabel="or drag and drop multiple documents here"
          helperText="Select 2 or more PDF files to combine"
        />
      ) : mergedBuffer ? (
        /* Completed Result Card */
        <div className="space-y-6">
          <div className="bg-white border border-[#DFE2DF] rounded-xl p-6 sm:p-8 shadow-sm text-center">
            <div className="w-11 h-11 mx-auto rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#16845B] mb-3.5">
              <CheckCircle className="w-6 h-6" strokeWidth={2} />
            </div>
            <h2 className="text-[20px] font-semibold text-[#202938] tracking-tight">
              PDFs Merged Successfully
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#667085]">
              Combined {items.length} files into one unified document ({totalPages} total pages · {formatBytes(mergedBuffer.byteLength)}).
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-6">
              <button
                onClick={handleDownload}
                className="w-full sm:w-auto h-10 px-5 bg-[#3867C8] hover:bg-[#2E57AD] text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <Download className="w-4 h-4" strokeWidth={1.75} />
                <span>Download Merged PDF</span>
              </button>
              <button
                onClick={handleReset}
                className="w-full sm:w-auto h-10 px-4 bg-white hover:bg-[#E8EDF5] text-[#202938] font-medium text-sm rounded-lg border border-[#DFE2DF] flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#667085]" strokeWidth={1.75} />
                <span>Merge More Files</span>
              </button>
            </div>
          </div>

          {/* Merged Document Live Preview */}
          <div className="mt-6">
            <h3 className="text-sm font-semibold text-[#202938] mb-2.5 flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#3867C8]" strokeWidth={2} />
              <span>Preview Merged Document</span>
            </h3>
            <PdfViewer data={mergedBuffer} title="PDFSolutions Merged Document" />
          </div>
        </div>
      ) : (
        /* Reorderable Files List */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-[#DFE2DF] shadow-2xs">
            <div className="text-xs sm:text-sm">
              <span className="font-semibold text-[#202938]">{items.length} files queued</span>
              <span className="text-[#667085] ml-2">({totalPages} total pages · {formatBytes(totalSize)})</span>
              <p className="text-[11px] text-[#667085] mt-0.5">Drag cards to arrange your desired document sequence.</p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 bg-[#F0F1ED] p-1 rounded-lg border border-[#DFE2DF]">
                <button
                  onClick={() => sortAlphabetical(true)}
                  className="px-2 py-1 text-[11px] font-medium text-[#667085] hover:text-[#202938] hover:bg-white rounded transition-colors cursor-pointer"
                  title="Sort A to Z"
                >
                  A→Z
                </button>
                <button
                  onClick={() => sortAlphabetical(false)}
                  className="px-2 py-1 text-[11px] font-medium text-[#667085] hover:text-[#202938] hover:bg-white rounded transition-colors cursor-pointer"
                  title="Sort Z to A"
                >
                  Z→A
                </button>
                <button
                  onClick={sortByPages}
                  className="px-2 py-1 text-[11px] font-medium text-[#667085] hover:text-[#202938] hover:bg-white rounded transition-colors cursor-pointer"
                  title="Sort by Page Count"
                >
                  Pages
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf"
                multiple
                onChange={(e) => e.target.files && handleFilesAdded(e.target.files)}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 text-xs font-medium bg-[#F0F1ED] hover:bg-[#E8EDF5] border border-[#DFE2DF] hover:border-[#3867C8]/30 text-[#202938] hover:text-[#3867C8] rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#3867C8]" strokeWidth={2} />
                <span>Add PDFs</span>
              </button>
              <button
                onClick={handleReset}
                className="px-2.5 py-1.5 text-xs font-medium text-[#667085] hover:text-[#D64545] rounded-lg transition-colors cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>

          {/* List of files with native drag-and-drop & buttons */}
          <div className="space-y-2">
            {items.map((item, index) => {
              const isBeingDragged = draggedIndex === index;
              const isDragTarget = dragOverIndex === index;
              return (
                <div
                  key={item.id}
                  draggable
                  onDragStart={(e) => handleDragStart(index, e)}
                  onDragOver={(e) => handleDragOver(index, e)}
                  onDragEnd={handleDragEnd}
                  onDrop={(e) => handleDrop(index, e)}
                  className={`flex items-center justify-between p-3.5 bg-white border rounded-xl shadow-2xs transition-all cursor-move select-none ${
                    isDragTarget
                      ? 'border-[#3867C8] ring-2 ring-[#3867C8]/25 bg-[#EDF3FF]/40'
                      : 'border-[#DFE2DF] hover:border-[#3867C8]/40'
                  } ${isBeingDragged ? 'opacity-40 scale-[0.99] border-dashed border-[#3867C8]' : ''}`}
                >
                  <div className="flex items-center gap-3 min-w-0 pr-2">
                    <div 
                      className="text-[#98A2B3] hover:text-[#202938] cursor-grab active:cursor-grabbing p-0.5"
                      title="Drag to reorder"
                    >
                      <GripVertical className="w-4 h-4" />
                    </div>
                    <div className="w-6 h-6 rounded-md bg-[#EDF3FF] text-[#3867C8] flex items-center justify-center text-[11px] font-mono font-semibold shrink-0 tabular-nums">
                      {index + 1}
                    </div>
                    <div className="w-8 h-8 rounded-lg bg-[#F0F1ED] border border-[#DFE2DF] flex items-center justify-center text-[#3867C8] shrink-0">
                      <FileCheck className="w-4 h-4 text-[#3867C8]" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-[#202938] truncate max-w-sm sm:max-w-md">
                        {item.file.name}
                      </p>
                      <p className="text-[11px] text-[#667085] flex items-center gap-2 mt-0.5 font-mono">
                        <span className="tabular-nums font-medium">{formatBytes(item.file.size)}</span>
                        <span>·</span>
                        <span>{item.pages} {item.pages === 1 ? 'Page' : 'Pages'}</span>
                      </p>
                    </div>
                  </div>

                  {/* Ordering buttons fallback & removal */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={(e) => { e.stopPropagation(); handleMoveUp(index); }}
                      disabled={index === 0}
                      title="Move up"
                      className="p-1.5 rounded-lg text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5] disabled:opacity-20 cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleMoveDown(index); }}
                      disabled={index === items.length - 1}
                      title="Move down"
                      className="p-1.5 rounded-lg text-[#667085] hover:text-[#202938] hover:bg-[#E8EDF5] disabled:opacity-20 cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleRemove(item.id); }}
                      title="Remove from queue"
                      className="p-1.5 rounded-lg text-[#667085] hover:text-[#D64545] hover:bg-red-50 cursor-pointer ml-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Merge Execution Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3">
            <span className="text-xs text-[#667085]">
              Output will contain {totalPages} pages across {items.length} documents.
            </span>
            <button
              onClick={handleMerge}
              disabled={isProcessing || items.length < 2}
              className="w-full sm:w-auto h-10 px-6 bg-[#3867C8] hover:bg-[#2E57AD] disabled:opacity-50 text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
            >
              {isProcessing ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Merging {progress ? `${progress.current}/${progress.total}` : ''}...</span>
                </>
              ) : (
                <>
                  <Files className="w-4 h-4" strokeWidth={2} />
                  <span>Merge {items.length} Documents</span>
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

export default MergeTool;
