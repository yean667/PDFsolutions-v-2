import React, { useState, useEffect, useRef } from 'react';
import { 
  Scissors, 
  Download, 
  CheckCircle2, 
  RotateCcw, 
  ShieldCheck, 
  AlertCircle,
  FileCheck,
  ChevronRight,
  Eye,
  Check,
  CheckSquare,
  Square,
  Archive,
  Layers,
  FileText
} from 'lucide-react';
import { 
  splitPdfDocument, 
  formatBytes, 
  triggerDownload, 
  getPdfPageCount, 
  parsePageRangeString,
  createZipBundle
} from '../../lib/pdfUtils';
import { FileDropzone } from '../FileDropzone';
import { PdfProcessingAnimation, DownloadReadyState, ErrorStateAnimation } from '../ui/LoadingAnimations';

import { ToolSeoContent } from '../ToolSeoContent';
import { TOOLS } from '../../data/toolsData';

const PdfViewer = React.lazy(() =>
  import('../PdfViewer').then((m) => ({ default: m.PdfViewer }))
);

interface SplitToolProps {
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateTools: () => void;
  onSelectTool?: (slug: string) => void;
}

interface PageThumbnail {
  pageNumber: number;
  dataUrl: string | null;
  loading: boolean;
}

export function SplitTool({ onBack: _onBack, onNavigateHome, onNavigateTools, onSelectTool }: SplitToolProps) {
  const toolData = TOOLS.find((t) => t.slug === 'split-pdf')!;
  const [file, setFile] = useState<File | null>(null);
  const [arrayBuffer, setArrayBuffer] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [selectedPages, setSelectedPages] = useState<number[]>([1]);
  const [rangeInput, setRangeInput] = useState<string>('1');
  const [extractMode, setExtractMode] = useState<'single' | 'zip'>('single');
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [zipBlob, setZipBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showDocPreview, setShowDocPreview] = useState(false);
  const [thumbnails, setThumbnails] = useState<PageThumbnail[]>([]);

  // Cancel token to prevent memory leak/unneeded renders
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Generate page thumbnails using PDF.js with batched state updates and canvas memory reuse
  const renderThumbnails = async (buffer: ArrayBuffer, total: number) => {
    let pdfDoc: any = null;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { alpha: false });
    let cleanupFn: ((doc: any) => void) | null = null;

    try {
      const { createPdfLoadingTask, cleanupPdfDocument } = await import('../../lib/pdfjsConfig');
      cleanupFn = cleanupPdfDocument;
      const loadingTask = createPdfLoadingTask(new Uint8Array(buffer.slice(0)));
      const pdf = await loadingTask.promise;
      pdfDoc = pdf;

      // Initialize placeholders
      const initial: PageThumbnail[] = Array.from({ length: total }, (_, i) => ({
        pageNumber: i + 1,
        dataUrl: null,
        loading: true,
      }));
      setThumbnails(initial);

      const pendingUpdates = new Map<number, string | null>();
      const flushUpdates = () => {
        if (pendingUpdates.size === 0 || !isMountedRef.current) return;
        const batch = new Map(pendingUpdates);
        pendingUpdates.clear();
        setThumbnails((prev) =>
          prev.map((item) =>
            batch.has(item.pageNumber)
              ? { ...item, dataUrl: batch.get(item.pageNumber) ?? null, loading: false }
              : item
          )
        );
      };

      // Render thumbnails progressively with main-thread yields
      for (let i = 1; i <= total; i++) {
        if (!isMountedRef.current) break;
        try {
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 0.35 });
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);

          if (context) {
            context.fillStyle = '#FFFFFF';
            context.fillRect(0, 0, canvas.width, canvas.height);
            await (page.render as any)({ canvasContext: context, viewport, canvas }).promise;
            const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
            pendingUpdates.set(i, dataUrl);
          } else {
            pendingUpdates.set(i, null);
          }
          try {
            page.cleanup();
          } catch {}
        } catch (e) {
          console.warn(`Failed rendering thumbnail for page ${i}:`, e);
          pendingUpdates.set(i, null);
        }

        if (i <= 4 || i % 4 === 0 || i === total) {
          flushUpdates();
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
        }
      }
    } catch (err) {
      console.warn('Could not render PDF thumbnails:', err);
    } finally {
      canvas.width = 0;
      canvas.height = 0;
      if (pdfDoc && cleanupFn) cleanupFn(pdfDoc);
    }
  };

  const handleFilesSelected = async (files: File[]) => {
    const selectedFile = files[0];
    if (!selectedFile) return;

    if (!selectedFile.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a valid PDF file (.pdf).');
      return;
    }
    setError(null);
    setOutputBuffer(null);
    setZipBlob(null);
    setFile(selectedFile);

    try {
      const buffer = await selectedFile.arrayBuffer();
      setArrayBuffer(buffer);
      const count = await getPdfPageCount(buffer);
      setPageCount(count);

      const defaultPages = count > 1 ? [1, 2] : [1];
      const defaultRange = count > 1 ? `1-2` : '1';
      setSelectedPages(defaultPages);
      setRangeInput(defaultRange);

      // Trigger thumbnail generation
      renderThumbnails(buffer, count);
    } catch (err: unknown) {
      console.error(err);
      setError('Failed to open PDF document. It may be encrypted or corrupted.');
      setFile(null);
      setArrayBuffer(null);
    }
  };

  const handleRangeInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setRangeInput(val);
    if (pageCount > 0) {
      const parsed = parsePageRangeString(val, pageCount);
      setSelectedPages(parsed);
    }
  };

  const togglePageSelection = (pageNum: number) => {
    let updated: number[];
    if (selectedPages.includes(pageNum)) {
      updated = selectedPages.filter((p) => p !== pageNum);
    } else {
      updated = [...selectedPages, pageNum].sort((a, b) => a - b);
    }
    setSelectedPages(updated);
    setRangeInput(updated.join(', '));
  };

  const selectAllPages = () => {
    const all = Array.from({ length: pageCount }, (_, i) => i + 1);
    setSelectedPages(all);
    setRangeInput(`1-${pageCount}`);
  };

  const selectOddPages = () => {
    const odds = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p % 2 !== 0);
    setSelectedPages(odds);
    setRangeInput(odds.join(', '));
  };

  const selectEvenPages = () => {
    const evens = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p % 2 === 0);
    setSelectedPages(evens);
    setRangeInput(evens.join(', '));
  };

  const invertSelection = () => {
    const inverted = Array.from({ length: pageCount }, (_, i) => i + 1).filter(
      (p) => !selectedPages.includes(p)
    );
    setSelectedPages(inverted);
    setRangeInput(inverted.join(', '));
  };

  const clearSelection = () => {
    setSelectedPages([]);
    setRangeInput('');
  };

  const handleSplit = async () => {
    if (!arrayBuffer || selectedPages.length === 0 || !file) {
      setError('Please select at least one page to extract.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const baseName = file.name.replace(/\.[^/.]+$/, '');

      if (extractMode === 'single') {
        // Combined single PDF
        const result = await splitPdfDocument(arrayBuffer, selectedPages);
        setOutputBuffer(result);
        setZipBlob(null);
      } else {
        // Each page as separate PDF packed into a ZIP
        const zipFiles: { name: string; blob: Blob }[] = [];
        for (const pageNum of selectedPages) {
          const singlePagePdf = await splitPdfDocument(arrayBuffer, [pageNum]);
          zipFiles.push({
            name: `${baseName}-page-${pageNum}.pdf`,
            blob: new Blob([singlePagePdf as any], { type: 'application/pdf' }),
          });
        }
        const zip = await createZipBundle(zipFiles);
        setZipBlob(zip);
        setOutputBuffer(null);
      }
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to extract selected pages.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!file) return;
    const baseName = file.name.replace(/\.[^/.]+$/, '');

    if (extractMode === 'single' && outputBuffer) {
      triggerDownload(outputBuffer, `${baseName}-extracted.pdf`);
    } else if (extractMode === 'zip' && zipBlob) {
      triggerDownload(zipBlob, `${baseName}-pages.zip`, 'application/zip');
    }
  };

  const handleReset = () => {
    setFile(null);
    setArrayBuffer(null);
    setOutputBuffer(null);
    setZipBlob(null);
    setError(null);
    setRangeInput('1');
    setSelectedPages([]);
    setThumbnails([]);
    setShowDocPreview(false);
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
          {toolData.h1 || 'Split PDF Online - Extract Pages'}
        </h1>
        <p className="mt-2.5 text-[16px] text-[#56608a] max-w-[58ch] font-normal leading-[1.55]">
          Extract selected pages or custom ranges into a new document or separate individual files.
        </p>
      </div>

      {error && (
        <div className="mb-6">
          <ErrorStateAnimation message={error} onDismiss={() => setError(null)} />
        </div>
      )}

      {/* Workspace */}
      {!file ? (
        <FileDropzone
          onFilesSelected={handleFilesSelected}
          label="Choose PDF file to split"
          sublabel="or drag and drop your document here"
          helperText="Select page ranges, pick visual thumbnails, or extract all to ZIP"
        />
      ) : isProcessing ? (
        <PdfProcessingAnimation
          statusMessage="Splitting PDF pages..."
          subMessage={
            extractMode === 'single'
              ? `Extracting ${selectedPages.length} ${selectedPages.length === 1 ? 'page' : 'pages'} into a new PDF document...`
              : `Extracting ${selectedPages.length} ${selectedPages.length === 1 ? 'page' : 'pages'} into separate PDFs and bundling ZIP...`
          }
        />
      ) : outputBuffer || zipBlob ? (
        /* Result Screen */
        <div className="space-y-6 animate-fade-in">
          <DownloadReadyState
            fileName={
              extractMode === 'single'
                ? `${file.name.replace(/\.[^/.]+$/, '')}-extracted.pdf`
                : `${file.name.replace(/\.[^/.]+$/, '')}-pages.zip`
            }
            fileSize={outputBuffer ? outputBuffer.byteLength : zipBlob ? zipBlob.size : 0}
            originalSize={file.size}
            onDownload={handleDownload}
            onReset={handleReset}
            downloadLabel={extractMode === 'single' ? 'Download Extracted PDF' : 'Download ZIP Archive'}
            resetLabel="Split Another Document"
            successMessage={
              extractMode === 'single'
                ? `Created single PDF with ${selectedPages.length} ${selectedPages.length === 1 ? 'page' : 'pages'} (Pages: ${selectedPages.join(', ')}).`
                : `Packed ${selectedPages.length} separate single-page PDF files into a ZIP archive.`
            }
            customDetails={[
              { label: 'Extracted Pages', value: selectedPages.length },
              { label: 'Output Format', value: extractMode === 'single' ? 'Combined PDF' : 'ZIP Archive' },
            ]}
          />

          {/* Extracted Document Live Preview if single PDF */}
          {outputBuffer && (
            <div className="mt-6">
              <h3 className="text-xs uppercase tracking-wider font-semibold text-[#56608a] mb-3 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[#2f4bff]" />
                <span>Preview Extracted Document</span>
              </h3>
              <React.Suspense fallback={<div className="h-64 rounded-2xl bg-white border border-[#dde1f0] animate-shimmer" />}>
                <PdfViewer data={outputBuffer} title={`${file.name} (Extracted)`} />
              </React.Suspense>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* File Overview Bar */}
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
                  <span>{pageCount} total {pageCount === 1 ? 'page' : 'pages'}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowDocPreview(!showDocPreview)}
                className="h-8 px-3 text-xs font-medium bg-white hover:bg-[#f6f7fb] border border-[#dde1f0] text-[#101936] rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#56608a]" />
                <span>{showDocPreview ? 'Hide Viewer' : 'View Full PDF'}</span>
              </button>
              <button
                onClick={handleReset}
                className="h-8 px-2.5 text-xs text-[#56608a] hover:text-red-600 rounded-lg transition-colors cursor-pointer"
              >
                Change File
              </button>
            </div>
          </div>

          {/* Full Document Viewer if toggled */}
          {showDocPreview && arrayBuffer && (
            <div className="animate-in fade-in duration-150">
              <React.Suspense fallback={<div className="h-64 rounded-2xl bg-white border border-[#dde1f0] animate-shimmer" />}>
                <PdfViewer data={arrayBuffer} title={file.name} />
              </React.Suspense>
            </div>
          )}

          {/* Controls: Extraction Mode + Range + Selection Buttons */}
          <div className="bg-white border border-[#dde1f0] rounded-xl p-5 space-y-5 shadow-2xs">
            
            {/* Extraction Format Choice */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#dde1f0]">
              <div>
                <label className="text-xs font-semibold text-[#101936] block">
                  Extraction Output
                </label>
                <p className="text-xs text-[#56608a] mt-0.5">
                  Choose how extracted pages should be saved
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExtractMode('single')}
                  className={`h-9 px-3.5 text-xs font-medium rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 ${
                    extractMode === 'single'
                      ? 'bg-[#f6f7fb] border-[#2f4bff] text-[#2f4bff] font-semibold shadow-2xs'
                      : 'bg-white border-[#dde1f0] text-[#56608a] hover:bg-[#f6f7fb]'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Single PDF (Combined)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExtractMode('zip')}
                  className={`h-9 px-3.5 text-xs font-medium rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 ${
                    extractMode === 'zip'
                      ? 'bg-[#f6f7fb] border-[#2f4bff] text-[#2f4bff] font-semibold shadow-2xs'
                      : 'bg-white border-[#dde1f0] text-[#56608a] hover:bg-[#f6f7fb]'
                  }`}
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Separate Files (ZIP)</span>
                </button>
              </div>
            </div>

            {/* Range Input and Quick selection buttons */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="flex-1 max-w-md">
                  <label className="text-xs font-semibold text-[#101936] block mb-1">
                    Page Range String
                  </label>
                  <input
                    type="text"
                    value={rangeInput}
                    onChange={handleRangeInputChange}
                    placeholder="e.g. 1-3, 5, 8-10"
                    className="w-full h-9 px-3 bg-[#f6f7fb] border border-[#dde1f0] rounded-lg text-xs font-mono text-[#101936] focus:border-[#2f4bff] focus:bg-white outline-none transition-colors"
                  />
                </div>

                {/* Quick Selection Buttons */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    onClick={selectAllPages}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white border border-[#dde1f0] text-[#101936] rounded-md hover:bg-[#f6f7fb] transition-colors cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    onClick={selectOddPages}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white border border-[#dde1f0] text-[#101936] rounded-md hover:bg-[#f6f7fb] transition-colors cursor-pointer"
                  >
                    Odd Pages
                  </button>
                  <button
                    onClick={selectEvenPages}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white border border-[#dde1f0] text-[#101936] rounded-md hover:bg-[#f6f7fb] transition-colors cursor-pointer"
                  >
                    Even Pages
                  </button>
                  <button
                    onClick={invertSelection}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white border border-[#dde1f0] text-[#101936] rounded-md hover:bg-[#f6f7fb] transition-colors cursor-pointer"
                  >
                    Invert
                  </button>
                  <button
                    onClick={clearSelection}
                    className="px-2 py-1.5 text-xs text-[#56608a] hover:text-red-600 transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
            </div>

            {/* Visual Thumbnail Grid */}
            <div className="pt-2">
              <div className="flex items-center justify-between text-xs text-[#56608a] mb-2.5">
                <span>Click thumbnail cards to toggle page selection:</span>
                <span className="font-medium text-[#101936]">
                  {selectedPages.length} of {pageCount} pages chosen
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 max-h-[360px] overflow-y-auto p-1 bg-[#f6f7fb] rounded-xl border border-[#dde1f0]">
                {Array.from({ length: pageCount }, (_, i) => i + 1).map((pageNum) => {
                  const isSelected = selectedPages.includes(pageNum);
                  const thumb = thumbnails.find((t) => t.pageNumber === pageNum);

                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => togglePageSelection(pageNum)}
                      className={`relative p-2 rounded-lg border flex flex-col items-center justify-between transition-all duration-150 cursor-pointer group text-left ${
                        isSelected
                          ? 'border-[#2f4bff] bg-white ring-2 ring-[#2f4bff] shadow-xs'
                          : 'border-[#dde1f0] bg-white/70 hover:bg-white hover:border-[#2f4bff]/40'
                      }`}
                    >
                      {/* Checkbox badge */}
                      <div className="w-full flex items-center justify-between mb-1.5">
                        <span className="font-mono text-[11px] font-semibold text-[#101936]">
                          p. {pageNum}
                        </span>
                        {isSelected ? (
                          <CheckSquare className="w-3.5 h-3.5 text-[#2f4bff]" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-[#56608a] group-hover:text-[#56608a]" />
                        )}
                      </div>

                      {/* Thumbnail view */}
                      <div className="w-full aspect-[1/1.25] rounded bg-[#dde1f0] flex items-center justify-center overflow-hidden border border-[#dde1f0] mb-1.5 relative">
                        {thumb?.dataUrl ? (
                          <img
                            src={thumb.dataUrl}
                            alt={`Page ${pageNum}`}
                            className="w-full h-full object-contain animate-fade-in"
                          />
                        ) : thumb?.loading ? (
                          <div className="w-full h-full animate-shimmer flex items-center justify-center">
                            <span className="text-[10px] font-mono text-[#56608a]">p.{pageNum}</span>
                          </div>
                        ) : (
                          <Layers className="w-4 h-4 text-[#56608a]" />
                        )}
                      </div>

                      {/* Status label */}
                      <span
                        className={`w-full text-center text-[10px] font-medium py-0.5 rounded ${
                          isSelected
                            ? 'bg-[#f6f7fb] text-[#2f4bff]'
                            : 'text-[#56608a]'
                        }`}
                      >
                        {isSelected ? 'Extract' : 'Skip'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Extracted summary banner */}
            <div className="p-3 bg-[#f6f7fb] rounded-lg border border-[#dde1f0] flex items-center justify-between text-xs text-[#56608a]">
              <span>
                Ready to extract: <strong className="text-[#101936] font-semibold">{selectedPages.length} {selectedPages.length === 1 ? 'page' : 'pages'}</strong>
              </span>
              <span className="font-mono text-[#2f4bff] font-medium">
                {selectedPages.length > 0 ? selectedPages.join(', ') : 'None selected'}
              </span>
            </div>
          </div>

          {/* Action Trigger */}
          <div className="flex justify-end pt-1">
            <button
              onClick={handleSplit}
              disabled={isProcessing || selectedPages.length === 0}
              className="w-full sm:w-auto h-10 px-6 bg-[#101936] hover:bg-[#2f4bff] disabled:opacity-40 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer shadow-xs"
            >
              {isProcessing ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Extracting Pages...</span>
                </>
              ) : (
                <>
                  <Scissors className="w-4 h-4" />
                  <span>
                    Extract {selectedPages.length} {selectedPages.length === 1 ? 'Page' : 'Pages'}
                    {extractMode === 'zip' ? ' (as ZIP)' : ''}
                  </span>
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
