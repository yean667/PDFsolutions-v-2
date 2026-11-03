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
import { createPdfLoadingTask, cleanupPdfDocument } from '../../lib/pdfjsConfig';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';

import { ToolSeoContent } from '../ToolSeoContent';
import { TOOLS } from '../../data/toolsData';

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

  // Generate page thumbnails using PDF.js
  const renderThumbnails = async (buffer: ArrayBuffer, total: number) => {
    let pdfDoc: any = null;
    try {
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

      // Render thumbnails progressively
      for (let i = 1; i <= total; i++) {
        if (!isMountedRef.current) break;
        try {
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 0.35 });
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          canvas.width = viewport.width;
          canvas.height = viewport.height;

          if (context) {
            await (page.render as any)({ canvasContext: context, viewport, canvas }).promise;
            const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
            if (isMountedRef.current) {
              setThumbnails((prev) =>
                prev.map((item) =>
                  item.pageNumber === i ? { ...item, dataUrl, loading: false } : item
                )
              );
            }
          }
        } catch (e) {
          console.warn(`Failed rendering thumbnail for page ${i}:`, e);
          if (isMountedRef.current) {
            setThumbnails((prev) =>
              prev.map((item) =>
                item.pageNumber === i ? { ...item, loading: false } : item
              )
            );
          }
        }
      }
    } catch (err) {
      console.warn('Could not render PDF thumbnails:', err);
    } finally {
      if (pdfDoc) cleanupPdfDocument(pdfDoc);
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
      await new Promise((r) => setTimeout(r, 300));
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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in font-sans">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#667085] mb-5">
        <a href="/" onClick={(e) => { e.preventDefault(); onNavigateHome(); }} className="hover:text-[#202938] transition-colors">
          Home
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
        <a href="/tools" onClick={(e) => { e.preventDefault(); onNavigateTools(); }} className="hover:text-[#202938] transition-colors">
          All Tools
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
        <span className="text-[#202938] font-medium" aria-current="page">Split PDF</span>
      </nav>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 mb-8 pb-5 border-b border-[#DFE2DF]">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-[#DFE2DF] flex items-center justify-center text-[#3867C8] shadow-2xs">
              <Scissors className="w-5 h-5 text-[#3867C8]" strokeWidth={1.75} />
            </div>
            <h1 className="text-2xl sm:text-[30px] font-semibold text-[#202938] tracking-tight">
              {toolData.h1 || 'Split PDF Online - Extract Pages'}
            </h1>
          </div>
          <p className="mt-2 text-sm text-[#667085] max-w-2xl">
            Extract selected pages or custom ranges into a new document or separate individual files.
          </p>
        </div>

        <div className="text-xs text-[#667085] flex items-center gap-1.5 shrink-0 self-start sm:self-auto bg-white px-3 py-1.5 rounded-lg border border-[#DFE2DF]">
          <ShieldCheck className="w-4 h-4 text-[#16845B]" />
          <span>Local browser processing · 100% private</span>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2.5 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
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
      ) : outputBuffer || zipBlob ? (
        /* Result Screen */
        <div className="space-y-6">
          <div className="bg-white border border-[#DFE2DF] rounded-xl p-8 text-center max-w-xl mx-auto shadow-sm">
            <div className="w-12 h-12 mx-auto rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#16845B] mb-3.5">
              <CheckCircle2 className="w-6 h-6" strokeWidth={2} />
            </div>
            <h2 className="text-xl font-semibold text-[#202938]">
              Pages Extracted Successfully
            </h2>
            <p className="mt-1.5 text-xs text-[#667085]">
              {extractMode === 'single' ? (
                <>Created single PDF with {selectedPages.length} {selectedPages.length === 1 ? 'page' : 'pages'} (Pages: {selectedPages.join(', ')}) · <span className="tabular-nums font-mono">{outputBuffer ? formatBytes(outputBuffer.byteLength) : ''}</span></>
              ) : (
                <>Packed {selectedPages.length} separate single-page PDF files into a ZIP archive · <span className="tabular-nums font-mono">{zipBlob ? formatBytes(zipBlob.size) : ''}</span></>
              )}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-6">
              <button
                onClick={handleDownload}
                className="w-full sm:w-auto h-10 px-6 bg-[#3867C8] hover:bg-[#2E57AD] text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer shadow-xs"
              >
                {extractMode === 'single' ? <Download className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
                <span>{extractMode === 'single' ? 'Download Extracted PDF' : 'Download ZIP Archive'}</span>
              </button>
              <button
                onClick={handleReset}
                className="w-full sm:w-auto h-10 px-5 bg-white hover:bg-[#E8EDF5] text-[#202938] text-sm font-medium rounded-lg border border-[#DFE2DF] flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-[#667085]" />
                <span>Split Another Document</span>
              </button>
            </div>
          </div>

          {/* Extracted Document Live Preview if single PDF */}
          {outputBuffer && (
            <div className="mt-6">
              <h3 className="text-xs uppercase tracking-wider font-semibold text-[#667085] mb-3 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[#3867C8]" />
                <span>Preview Extracted Document</span>
              </h3>
              <PdfViewer data={outputBuffer} title={`${file.name} (Extracted)`} />
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* File Overview Bar */}
          <div className="bg-white border border-[#DFE2DF] rounded-xl p-4 flex items-center justify-between gap-4 shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#F0F1ED] border border-[#DFE2DF] flex items-center justify-center text-[#3867C8] shrink-0">
                <FileCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[#202938] truncate">
                  {file.name}
                </h3>
                <p className="text-xs text-[#667085] flex items-center gap-2 mt-0.5">
                  <span className="tabular-nums font-mono">{formatBytes(file.size)}</span>
                  <span>·</span>
                  <span>{pageCount} total {pageCount === 1 ? 'page' : 'pages'}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowDocPreview(!showDocPreview)}
                className="h-8 px-3 text-xs font-medium bg-white hover:bg-[#E8EDF5] border border-[#DFE2DF] text-[#202938] rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#667085]" />
                <span>{showDocPreview ? 'Hide Viewer' : 'View Full PDF'}</span>
              </button>
              <button
                onClick={handleReset}
                className="h-8 px-2.5 text-xs text-[#667085] hover:text-red-600 rounded-lg transition-colors cursor-pointer"
              >
                Change File
              </button>
            </div>
          </div>

          {/* Full Document Viewer if toggled */}
          {showDocPreview && arrayBuffer && (
            <div className="animate-in fade-in duration-150">
              <PdfViewer data={arrayBuffer} title={file.name} />
            </div>
          )}

          {/* Controls: Extraction Mode + Range + Selection Buttons */}
          <div className="bg-white border border-[#DFE2DF] rounded-xl p-5 space-y-5 shadow-2xs">
            
            {/* Extraction Format Choice */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DFE2DF]">
              <div>
                <label className="text-xs font-semibold text-[#202938] block">
                  Extraction Output
                </label>
                <p className="text-xs text-[#667085] mt-0.5">
                  Choose how extracted pages should be saved
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExtractMode('single')}
                  className={`h-9 px-3.5 text-xs font-medium rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 ${
                    extractMode === 'single'
                      ? 'bg-[#EDF3FF] border-[#3867C8] text-[#3867C8] font-semibold shadow-2xs'
                      : 'bg-white border-[#DFE2DF] text-[#667085] hover:bg-[#E8EDF5]'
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
                      ? 'bg-[#EDF3FF] border-[#3867C8] text-[#3867C8] font-semibold shadow-2xs'
                      : 'bg-white border-[#DFE2DF] text-[#667085] hover:bg-[#E8EDF5]'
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
                  <label className="text-xs font-semibold text-[#202938] block mb-1">
                    Page Range String
                  </label>
                  <input
                    type="text"
                    value={rangeInput}
                    onChange={handleRangeInputChange}
                    placeholder="e.g. 1-3, 5, 8-10"
                    className="w-full h-9 px-3 bg-[#F0F1ED] border border-[#DFE2DF] rounded-lg text-xs font-mono text-[#202938] focus:border-[#3867C8] focus:bg-white outline-none transition-colors"
                  />
                </div>

                {/* Quick Selection Buttons */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    onClick={selectAllPages}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white border border-[#DFE2DF] text-[#202938] rounded-md hover:bg-[#E8EDF5] transition-colors cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    onClick={selectOddPages}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white border border-[#DFE2DF] text-[#202938] rounded-md hover:bg-[#E8EDF5] transition-colors cursor-pointer"
                  >
                    Odd Pages
                  </button>
                  <button
                    onClick={selectEvenPages}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white border border-[#DFE2DF] text-[#202938] rounded-md hover:bg-[#E8EDF5] transition-colors cursor-pointer"
                  >
                    Even Pages
                  </button>
                  <button
                    onClick={invertSelection}
                    className="px-2.5 py-1.5 text-xs font-medium bg-white border border-[#DFE2DF] text-[#202938] rounded-md hover:bg-[#E8EDF5] transition-colors cursor-pointer"
                  >
                    Invert
                  </button>
                  <button
                    onClick={clearSelection}
                    className="px-2 py-1.5 text-xs text-[#667085] hover:text-red-600 transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
            </div>

            {/* Visual Thumbnail Grid */}
            <div className="pt-2">
              <div className="flex items-center justify-between text-xs text-[#667085] mb-2.5">
                <span>Click thumbnail cards to toggle page selection:</span>
                <span className="font-medium text-[#202938]">
                  {selectedPages.length} of {pageCount} pages chosen
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 max-h-[360px] overflow-y-auto p-1 bg-[#F0F1ED] rounded-xl border border-[#DFE2DF]">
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
                          ? 'border-[#3867C8] bg-white ring-2 ring-[#3867C8] shadow-xs'
                          : 'border-[#DFE2DF] bg-white/70 hover:bg-white hover:border-[#3867C8]/40'
                      }`}
                    >
                      {/* Checkbox badge */}
                      <div className="w-full flex items-center justify-between mb-1.5">
                        <span className="font-mono text-[11px] font-semibold text-[#202938]">
                          p. {pageNum}
                        </span>
                        {isSelected ? (
                          <CheckSquare className="w-3.5 h-3.5 text-[#3867C8]" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-[#98A2B3] group-hover:text-[#667085]" />
                        )}
                      </div>

                      {/* Thumbnail view */}
                      <div className="w-full aspect-[1/1.25] rounded bg-[#E7E9E7] flex items-center justify-center overflow-hidden border border-[#DFE2DF] mb-1.5">
                        {thumb?.dataUrl ? (
                          <img
                            src={thumb.dataUrl}
                            alt={`Page ${pageNum}`}
                            className="w-full h-full object-contain"
                          />
                        ) : thumb?.loading ? (
                          <div className="w-4 h-4 border-2 border-[#3867C8] border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Layers className="w-4 h-4 text-[#98A2B3]" />
                        )}
                      </div>

                      {/* Status label */}
                      <span
                        className={`w-full text-center text-[10px] font-medium py-0.5 rounded ${
                          isSelected
                            ? 'bg-[#EDF3FF] text-[#3867C8]'
                            : 'text-[#98A2B3]'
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
            <div className="p-3 bg-[#F0F1ED] rounded-lg border border-[#DFE2DF] flex items-center justify-between text-xs text-[#667085]">
              <span>
                Ready to extract: <strong className="text-[#202938] font-semibold">{selectedPages.length} {selectedPages.length === 1 ? 'page' : 'pages'}</strong>
              </span>
              <span className="font-mono text-[#3867C8] font-medium">
                {selectedPages.length > 0 ? selectedPages.join(', ') : 'None selected'}
              </span>
            </div>
          </div>

          {/* Action Trigger */}
          <div className="flex justify-end pt-1">
            <button
              onClick={handleSplit}
              disabled={isProcessing || selectedPages.length === 0}
              className="w-full sm:w-auto h-10 px-6 bg-[#3867C8] hover:bg-[#2E57AD] disabled:opacity-40 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer shadow-xs"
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
