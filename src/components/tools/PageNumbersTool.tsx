import { useState, useEffect, useRef } from 'react';
import { 
  Binary, 
  Download, 
  CheckCircle2, 
  RotateCcw, 
  ShieldCheck, 
  AlertCircle,
  FileCheck,
  ChevronRight,
  ChevronLeft,
  Sliders,
  Eye,
  Check
} from 'lucide-react';
import { addPageNumbersToPdf, formatBytes, triggerDownload, getPdfPageCount, PageNumberOptions } from '../../lib/pdfUtils';
import { getSafePdfBytes, createPdfLoadingTask, cleanupPdfDocument } from '../../lib/pdfjsConfig';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { PdfProcessingAnimation, DownloadReadyState, ErrorStateAnimation } from '../ui/LoadingAnimations';

import { ToolSeoContent } from '../ToolSeoContent';
import { TOOLS } from '../../data/toolsData';

interface PageNumbersToolProps {
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateTools: () => void;
  onSelectTool?: (slug: string) => void;
}

export function PageNumbersTool({ onBack: _onBack, onNavigateHome, onNavigateTools, onSelectTool }: PageNumbersToolProps) {
  const toolData = TOOLS.find((t) => t.slug === 'page-numbers')!;
  const [file, setFile] = useState<File | null>(null);
  const [arrayBuffer, setArrayBuffer] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Numbering settings
  const [verticalPos, setVerticalPos] = useState<'bottom' | 'top'>('bottom');
  const [horizontalPos, setHorizontalPos] = useState<'center' | 'right' | 'left'>('center');
  const [format, setFormat] = useState<PageNumberOptions['format']>('Page 1 of N');
  const [startNumber, setStartNumber] = useState<number>(1);
  const [fontSize, setFontSize] = useState<number>(10);
  const [skipFirstPage, setSkipFirstPage] = useState<boolean>(false);

  // Live PDF page preview state
  const [previewPage, setPreviewPage] = useState<number>(1);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [previewPageAspect, setPreviewPageAspect] = useState<number>(1 / 1.414);
  const [isRenderingPreview, setIsRenderingPreview] = useState<boolean>(false);
  const pdfDocRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      if (pdfDocRef.current) {
        cleanupPdfDocument(pdfDocRef.current);
        pdfDocRef.current = null;
      }
    };
  }, []);

  // Load PDF document proxy when arrayBuffer changes
  useEffect(() => {
    let cancelled = false;
    if (!arrayBuffer) {
      if (pdfDocRef.current) {
        cleanupPdfDocument(pdfDocRef.current);
        pdfDocRef.current = null;
      }
      setPreviewImageUrl(null);
      return;
    }

    (async () => {
      try {
        setIsRenderingPreview(true);
        const safeBytes = await getSafePdfBytes(arrayBuffer);
        const task = createPdfLoadingTask(safeBytes);
        const doc = await task.promise;
        if (cancelled) {
          cleanupPdfDocument(doc);
          return;
        }
        if (pdfDocRef.current) {
          cleanupPdfDocument(pdfDocRef.current);
        }
        pdfDocRef.current = doc;
        setPreviewPage(1);
        await renderPageToDataUrl(doc, 1, () => cancelled);
      } catch (e) {
        console.warn('Preview render warning:', e);
      } finally {
        if (!cancelled) setIsRenderingPreview(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [arrayBuffer]);

  // Re-render when previewPage changes
  useEffect(() => {
    let cancelled = false;
    if (!pdfDocRef.current || !arrayBuffer) return;
    (async () => {
      setIsRenderingPreview(true);
      await renderPageToDataUrl(pdfDocRef.current, previewPage, () => cancelled);
      if (!cancelled) setIsRenderingPreview(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [previewPage]);

  const renderPageToDataUrl = async (doc: any, pageNum: number, isCancelled: () => boolean) => {
    try {
      const safePage = Math.max(1, Math.min(doc.numPages, pageNum));
      const page = await doc.getPage(safePage);
      if (isCancelled()) return;
      const viewport = page.getViewport({ scale: 1.0 });
      const targetWidth = 420;
      const scale = targetWidth / Math.max(1, viewport.width);
      const scaledViewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(scaledViewport.width);
      canvas.height = Math.floor(scaledViewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: scaledViewport }).promise;
      if (isCancelled()) return;

      setPreviewPageAspect(scaledViewport.width / Math.max(1, scaledViewport.height));
      setPreviewImageUrl(canvas.toDataURL('image/jpeg', 0.88));
    } catch (e) {
      console.warn('Could not render preview page:', e);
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
    setFile(selectedFile);

    try {
      const buffer = await selectedFile.arrayBuffer();
      setArrayBuffer(buffer);
      const count = await getPdfPageCount(buffer);
      setPageCount(count);
    } catch (err: unknown) {
      console.error(err);
      setError('Could not open PDF file. Ensure it is not encrypted or damaged.');
      setFile(null);
      setArrayBuffer(null);
    }
  };

  const handleApply = async () => {
    if (!arrayBuffer) return;
    setIsProcessing(true);
    setError(null);

    const computedPos = `${verticalPos}-${horizontalPos}` as PageNumberOptions['position'];

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const result = await addPageNumbersToPdf(arrayBuffer, {
        position: computedPos,
        format,
        startNumber,
        fontSize,
        margin: 28,
        skipFirstPage
      });
      setOutputBuffer(result);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to apply page numbering.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!outputBuffer || !file) return;
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    triggerDownload(outputBuffer, `${baseName}-numbered.pdf`);
  };

  const handleReset = () => {
    setFile(null);
    setArrayBuffer(null);
    setOutputBuffer(null);
    setPreviewImageUrl(null);
    setPreviewPage(1);
    setError(null);
  };

  const getPreviewText = (forPage: number = previewPage) => {
    if (skipFirstPage && forPage === 1) return '';
    const effectiveIndex = skipFirstPage ? forPage - 2 : forPage - 1;
    const currentNum = startNumber + Math.max(0, effectiveIndex);
    const totalNumbered = skipFirstPage ? Math.max(1, pageCount - 1) : Math.max(1, pageCount);
    const maxDisplayTotal = startNumber + totalNumbered - 1;
    if (format === 'Page 1') return `Page ${currentNum}`;
    if (format === 'Page 1 of N') return `Page ${currentNum} of ${maxDisplayTotal}`;
    if (format === '- 1 -') return `— ${currentNum} —`;
    return `${currentNum}`;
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
        <span className="text-[#202938] font-medium" aria-current="page">Add Page Numbers</span>
      </nav>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 mb-8 pb-5 border-b border-[#DFE2DF]">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-[#DFE2DF] flex items-center justify-center text-[#3867C8] shadow-2xs">
              <Binary className="w-5 h-5 text-[#3867C8]" strokeWidth={1.75} />
            </div>
            <h1 className="text-2xl sm:text-[30px] font-semibold text-[#202938] tracking-tight">
              {toolData.h1 || 'Add Page Numbers to PDF Online'}
            </h1>
          </div>
          <p className="mt-2 text-sm text-[#667085] max-w-2xl">
            Insert sequential page numbers with customized position, format, font size, and cover page exclusions.
          </p>
        </div>

        <div className="text-xs text-[#667085] flex items-center gap-1.5 shrink-0 self-start sm:self-auto bg-white px-3 py-1.5 rounded-lg border border-[#DFE2DF]">
          <ShieldCheck className="w-4 h-4 text-[#16845B]" />
          <span>Local browser processing · 100% private</span>
        </div>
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
          label="Choose PDF file to number"
          sublabel="or drag and drop your document here"
          helperText="Header / Footer placements · Custom formats · Skip cover page"
        />
      ) : isProcessing ? (
        <PdfProcessingAnimation
          statusMessage="Adding page numbers to PDF..."
          subMessage={`Inserting sequential page labels (${format}) across ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}.`}
        />
      ) : outputBuffer ? (
        /* Result Screen with Numbered PDF Preview */
        <div className="space-y-6 animate-fade-in">
          <DownloadReadyState
            fileName={`${file.name.replace(/\.[^/.]+$/, '')}-numbered.pdf`}
            fileSize={outputBuffer.byteLength}
            originalSize={file.size}
            onDownload={handleDownload}
            onReset={handleReset}
            downloadLabel="Download Numbered PDF"
            resetLabel="Number Another PDF"
            successMessage="Sequential page numbers have been embedded across your PDF document."
            customDetails={[
              { label: 'Format', value: format },
              { label: 'Placement', value: `${verticalPos} ${horizontalPos}` },
            ]}
          />

          {/* Numbered Document Live Preview */}
          <div className="mt-6">
            <h3 className="text-xs uppercase tracking-wider font-semibold text-[#667085] mb-3 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-[#3867C8]" />
              <span>Preview Numbered Document</span>
            </h3>
            <PdfViewer data={outputBuffer} title={`${file.name} (Numbered)`} />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* File summary */}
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

            <button
              onClick={handleReset}
              className="h-8 px-2.5 text-xs text-[#667085] hover:text-red-600 rounded-lg transition-colors cursor-pointer"
            >
              Change File
            </button>
          </div>

          {/* Options Grid + Live Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            
            {/* Options Panel (7 cols) */}
            <div className="lg:col-span-7 bg-white border border-[#DFE2DF] rounded-xl p-5 space-y-4 shadow-2xs">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-[#667085] border-b border-[#DFE2DF] pb-3">
                <Sliders className="w-3.5 h-3.5 text-[#3867C8]" />
                <span>Numbering Settings</span>
              </div>

              {/* Placement: Top / Bottom + Alignment */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#202938] block mb-1.5">
                    Vertical Position
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setVerticalPos('bottom')}
                      className={`py-1.5 px-3 text-center text-xs font-medium rounded-md border transition-all cursor-pointer ${
                        verticalPos === 'bottom'
                          ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                          : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
                      }`}
                    >
                      Bottom Footer
                    </button>
                    <button
                      type="button"
                      onClick={() => setVerticalPos('top')}
                      className={`py-1.5 px-3 text-center text-xs font-medium rounded-md border transition-all cursor-pointer ${
                        verticalPos === 'top'
                          ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                          : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
                      }`}
                    >
                      Top Header
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#202938] block mb-1.5">
                    Horizontal Alignment
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['left', 'center', 'right'] as const).map((align) => (
                      <button
                        key={align}
                        type="button"
                        onClick={() => setHorizontalPos(align)}
                        className={`py-1.5 px-2 text-center text-xs font-medium rounded-md border capitalize transition-all cursor-pointer ${
                          horizontalPos === align
                            ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                            : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
                        }`}
                      >
                        {align}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Number Format */}
              <div>
                <label className="text-xs font-semibold text-[#202938] block mb-1.5">
                  Number Format
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(['Page 1 of N', 'Page 1', '1', '- 1 -'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setFormat(fmt)}
                      className={`py-1.5 px-2.5 rounded-md border text-center text-xs font-medium transition-all cursor-pointer ${
                        format === fmt
                          ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                          : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Starting Number, Font Size & Skip Cover */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div>
                  <label className="text-xs font-semibold text-[#202938] block mb-1.5">
                    Start At
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    value={startNumber}
                    onChange={(e) => setStartNumber(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-full h-9 px-3 bg-[#F0F1ED] border border-[#DFE2DF] rounded-lg text-xs font-mono text-[#202938] focus:border-[#3867C8] focus:bg-white outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#202938] block mb-1.5">
                    Font Size
                  </label>
                  <select
                    value={fontSize}
                    onChange={(e) => setFontSize(parseInt(e.target.value, 10))}
                    className="w-full h-9 px-2.5 bg-[#F0F1ED] border border-[#DFE2DF] rounded-lg text-xs font-medium text-[#202938] focus:border-[#3867C8] focus:bg-white outline-none cursor-pointer"
                  >
                    <option value={9}>Small (9pt)</option>
                    <option value={10}>Standard (10pt)</option>
                    <option value={12}>Medium (12pt)</option>
                    <option value={14}>Large (14pt)</option>
                  </select>
                </div>

                <div className="flex flex-col justify-end">
                  <label className="flex items-center gap-2 h-9 px-3 rounded-lg bg-[#F0F1ED] border border-[#DFE2DF] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={skipFirstPage}
                      onChange={(e) => setSkipFirstPage(e.target.checked)}
                      className="accent-[#3867C8] w-3.5 h-3.5 rounded cursor-pointer"
                    />
                    <span className="text-xs font-medium text-[#202938]">
                      Skip Cover Page
                    </span>
                  </label>
                </div>
              </div>
            </div>

            {/* Live Placement Preview (5 cols) */}
            <div className="lg:col-span-5 bg-white border border-[#DFE2DF] rounded-xl p-5 flex flex-col items-center justify-between shadow-2xs">
              <div className="w-full flex items-center justify-between mb-3 pb-2.5 border-b border-[#DFE2DF]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#667085]">
                  <Eye className="w-3.5 h-3.5 text-[#3867C8]" />
                  <span>Live Page Preview</span>
                </div>

                {pageCount > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                      disabled={previewPage <= 1}
                      className="w-6 h-6 rounded border border-[#DFE2DF] bg-[#F0F1ED] hover:bg-[#E8EDF5] disabled:opacity-40 flex items-center justify-center text-[#202938] cursor-pointer"
                      title="Previous page"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[11px] font-mono text-[#202938] px-1">
                      {previewPage} / {pageCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewPage((p) => Math.min(pageCount, p + 1))}
                      disabled={previewPage >= pageCount}
                      className="w-6 h-6 rounded border border-[#DFE2DF] bg-[#F0F1ED] hover:bg-[#E8EDF5] disabled:opacity-40 flex items-center justify-center text-[#202938] cursor-pointer"
                      title="Next page"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Actual PDF Sheet Preview with Live Overlay */}
              <div
                className="relative w-full max-w-[260px] bg-white rounded-lg border border-[#DFE2DF] overflow-hidden shadow-xs flex items-center justify-center"
                style={{ aspectRatio: `${previewPageAspect}` }}
              >
                {previewImageUrl ? (
                  <img
                    src={previewImageUrl}
                    alt={`Page ${previewPage} preview`}
                    className="w-full h-full object-contain select-none pointer-events-none"
                  />
                ) : (
                  <div className="w-full h-full min-h-[260px] flex flex-col items-center justify-center bg-[#F0F1ED] text-xs text-[#667085]">
                    {isRenderingPreview ? (
                      <>
                        <div className="w-5 h-5 border-2 border-[#3867C8] border-t-transparent rounded-full animate-spin mb-2" />
                        <span>Rendering page {previewPage}...</span>
                      </>
                    ) : (
                      <span>Page {previewPage}</span>
                    )}
                  </div>
                )}

                {/* Live Page Number Overlay */}
                {skipFirstPage && previewPage === 1 ? (
                  <div className="absolute inset-x-3 bottom-3 bg-[#202938]/85 text-white text-[10px] font-medium px-2.5 py-1.5 rounded-md text-center shadow-xs">
                    Cover page skipped — numbering starts on Page 2
                  </div>
                ) : (
                  <div
                    className={`absolute inset-x-3 flex items-center pointer-events-none ${
                      verticalPos === 'top' ? 'top-2.5' : 'bottom-2.5'
                    } ${
                      horizontalPos === 'left'
                        ? 'justify-start'
                        : horizontalPos === 'right'
                        ? 'justify-end'
                        : 'justify-center'
                    }`}
                  >
                    <span
                      className="px-2 py-0.5 rounded bg-[#EDF3FF]/95 border border-[#3867C8]/40 text-[#202938] font-mono font-semibold shadow-2xs transition-all"
                      style={{
                        fontSize: `${Math.max(9, Math.min(15, fontSize))}px`,
                      }}
                    >
                      {getPreviewText(previewPage)}
                    </span>
                  </div>
                )}
              </div>

              <span className="text-[11px] text-[#667085] mt-3 text-center">
                {skipFirstPage
                  ? `Cover Page 1 skipped · ${pageCount > 1 ? 'Use arrows above to inspect Page 2' : 'Single-page PDF'}`
                  : `Live preview on Page ${previewPage} of ${pageCount}`}
              </span>
            </div>
          </div>

          {/* Action Trigger */}
          <div className="flex justify-end pt-1">
            <button
              onClick={handleApply}
              disabled={isProcessing}
              className="w-full sm:w-auto h-10 px-6 bg-[#3867C8] hover:bg-[#2E57AD] disabled:opacity-40 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer shadow-xs"
            >
              {isProcessing ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Adding Page Numbers...</span>
                </>
              ) : (
                <>
                  <Binary className="w-4 h-4" />
                  <span>Add Page Numbers to PDF</span>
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
