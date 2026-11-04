import { useState, useEffect, useRef } from 'react';
import { 
  Image as ImageIcon, 
  Download, 
  CheckCircle2, 
  RotateCcw, 
  ShieldCheck, 
  AlertCircle,
  FileCheck,
  ChevronRight,
  Archive,
  Sliders,
  Check,
  CheckSquare,
  Square,
  Eye,
  X
} from 'lucide-react';
import { convertPdfToImages, createZipBundle, formatBytes, triggerDownload, getPdfPageCount, ConvertedPage } from '../../lib/pdfUtils';
import { getSafePdfBytes, createPdfLoadingTask, cleanupPdfDocument } from '../../lib/pdfjsConfig';
import { FileDropzone } from '../FileDropzone';
import { PdfProcessingAnimation, ErrorStateAnimation } from '../ui/LoadingAnimations';

import { ToolSeoContent } from '../ToolSeoContent';
import { TOOLS } from '../../data/toolsData';

interface PdfToJpgToolProps {
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateTools: () => void;
  onSelectTool?: (slug: string) => void;
}

export function PdfToJpgTool({ onBack: _onBack, onNavigateHome, onNavigateTools, onSelectTool }: PdfToJpgToolProps) {
  const toolData = TOOLS.find((t) => t.slug === 'pdf-to-jpg')!;
  const [file, setFile] = useState<File | null>(null);
  const [arrayBuffer, setArrayBuffer] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [pageThumbnails, setPageThumbnails] = useState<Record<number, string>>({});
  const [inspectModal, setInspectModal] = useState<{ pageNumber: number; url: string } | null>(null);
  const [quality, setQuality] = useState<'high' | 'medium'>('high');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [convertedPages, setConvertedPages] = useState<ConvertedPage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      if (convertedPages) {
        convertedPages.forEach((p) => {
          if (p.dataUrl && p.dataUrl.startsWith('blob:')) {
            URL.revokeObjectURL(p.dataUrl);
          }
        });
      }
    };
  }, [convertedPages]);

  // Render page thumbnails progressively when arrayBuffer loads
  useEffect(() => {
    if (!arrayBuffer) {
      setPageThumbnails({});
      return;
    }

    let cancelled = false;
    let pdfDoc: any = null;

    (async () => {
      try {
        const safeBytes = await getSafePdfBytes(arrayBuffer);
        const loadingTask = createPdfLoadingTask(safeBytes);
        pdfDoc = await loadingTask.promise;
        const total = pdfDoc.numPages;

        for (let i = 1; i <= total; i++) {
          if (cancelled || !isMountedRef.current) break;
          try {
            const page = await pdfDoc.getPage(i);
            const viewport = page.getViewport({ scale: 0.35 });
            const canvas = document.createElement('canvas');
            canvas.width = Math.floor(viewport.width);
            canvas.height = Math.floor(viewport.height);
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              await page.render({ canvasContext: ctx, viewport }).promise;
              const thumbUrl = canvas.toDataURL('image/jpeg', 0.82);
              if (!cancelled && isMountedRef.current) {
                setPageThumbnails((prev) => ({ ...prev, [i]: thumbUrl }));
              }
            }
            if (i % 3 === 0) {
              await new Promise<void>((r) => requestAnimationFrame(() => r()));
            }
          } catch {
            // Ignore single page thumbnail error
          }
        }
      } catch (e) {
        console.warn('Could not generate page thumbnails:', e);
      } finally {
        if (pdfDoc) {
          cleanupPdfDocument(pdfDoc);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [arrayBuffer]);

  const handleFilesSelected = async (files: File[]) => {
    const selectedFile = files[0];
    if (!selectedFile) return;

    if (!selectedFile.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a valid PDF file (.pdf).');
      return;
    }
    setError(null);
    setConvertedPages(null);
    setPageThumbnails({});
    setFile(selectedFile);

    try {
      const buffer = await selectedFile.arrayBuffer();
      setArrayBuffer(buffer);
      const count = await getPdfPageCount(buffer);
      setPageCount(count);
      setSelectedPages(Array.from({ length: count }, (_, i) => i + 1));
    } catch (err: unknown) {
      console.error(err);
      setError('Failed to open PDF document. It may be encrypted or corrupted.');
      setFile(null);
      setArrayBuffer(null);
    }
  };

  const togglePageSelection = (p: number) => {
    if (selectedPages.includes(p)) {
      setSelectedPages(selectedPages.filter((x) => x !== p));
    } else {
      setSelectedPages([...selectedPages, p].sort((a, b) => a - b));
    }
  };

  const selectAll = () => setSelectedPages(Array.from({ length: pageCount }, (_, i) => i + 1));
  const selectOdd = () => setSelectedPages(Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p % 2 !== 0));
  const selectEven = () => setSelectedPages(Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p % 2 === 0));
  const invert = () => setSelectedPages(Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => !selectedPages.includes(p)));
  const clear = () => setSelectedPages([]);

  const handleConvert = async () => {
    if (!arrayBuffer) return;
    if (selectedPages.length === 0) {
      setError('Please select at least one page to convert.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const pages = await convertPdfToImages(
        arrayBuffer,
        selectedPages,
        (current, total) => setProgress({ current, total })
      );
      setConvertedPages(pages);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to convert PDF pages into JPG images.');
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  const downloadSinglePage = (page: ConvertedPage) => {
    if (!file) return;
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    triggerDownload(page.blob, `${baseName}-page-${page.pageNumber}.jpg`, 'image/jpeg');
  };

  const downloadAllAsZip = async () => {
    if (!convertedPages || !file) return;
    setIsZipping(true);
    try {
      const baseName = file.name.replace(/\.[^/.]+$/, '');
      const filesForZip = convertedPages.map((p) => ({
        name: `${baseName}-page-${p.pageNumber}.jpg`,
        blob: p.blob
      }));
      const zipBlob = await createZipBundle(filesForZip);
      triggerDownload(zipBlob, `${baseName}-images.zip`, 'application/zip');
    } catch (err) {
      console.error(err);
      setError('Failed to bundle ZIP archive.');
    } finally {
      setIsZipping(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setArrayBuffer(null);
    setConvertedPages(null);
    setPageThumbnails({});
    setInspectModal(null);
    setError(null);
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
        <span className="text-[#202938] font-medium" aria-current="page">PDF to JPG</span>
      </nav>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 mb-8 pb-5 border-b border-[#DFE2DF]">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-[#DFE2DF] flex items-center justify-center text-[#3867C8] shadow-2xs">
              <ImageIcon className="w-5 h-5 text-[#3867C8]" strokeWidth={1.75} />
            </div>
            <h1 className="text-2xl sm:text-[30px] font-semibold text-[#202938] tracking-tight">
              {toolData.h1 || 'Convert PDF Pages to JPG Images Online'}
            </h1>
          </div>
          <p className="mt-2 text-sm text-[#667085] max-w-2xl">
            Render PDF pages into crisp high-resolution JPEG images. Download individual photos or bundle all in a ZIP file.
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

      {/* Workspace */}
      {!file ? (
        <FileDropzone
          onFilesSelected={handleFilesSelected}
          label="Choose PDF file to convert"
          sublabel="or drag and drop your document here"
          helperText="High-DPI 2x clarity · Export single pages or entire book"
        />
      ) : isProcessing ? (
        <PdfProcessingAnimation
          statusMessage="Converting PDF pages to JPG..."
          subMessage={
            progress
              ? `Rendering high-resolution image for page ${progress.current} of ${progress.total}`
              : `Rendering ${selectedPages.length} ${selectedPages.length === 1 ? 'page' : 'pages'} at high DPI`
          }
          progressPercent={progress && progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : null}
        />
      ) : convertedPages ? (
        /* Results View */
        <div className="space-y-6 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-[#DFE2DF] shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#16845B] shrink-0">
                <CheckCircle2 className="w-5 h-5" strokeWidth={2} />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#202938]">
                  Converted {convertedPages.length} {convertedPages.length === 1 ? 'Page' : 'Pages'} to JPG
                </h3>
                <p className="text-xs text-[#667085] mt-0.5">
                  Rendered at high resolution with {quality === 'high' ? '92%' : '80%'} quality
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                onClick={downloadAllAsZip}
                disabled={isZipping}
                className="h-9 px-4 bg-[#3867C8] hover:bg-[#2E57AD] disabled:opacity-40 text-white font-medium text-xs rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>{isZipping ? 'Creating ZIP...' : 'Download All as ZIP'}</span>
              </button>
              <button
                onClick={handleReset}
                className="h-9 px-3.5 bg-white hover:bg-[#E8EDF5] text-[#202938] text-xs font-medium rounded-lg border border-[#DFE2DF] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#667085]" />
                <span>Convert Another</span>
              </button>
            </div>
          </div>

          {/* Grid of Converted Pages */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {convertedPages.map((page) => (
              <div
                key={page.pageNumber}
                className="bg-white border border-[#DFE2DF] rounded-xl p-3.5 flex flex-col justify-between hover:border-[#3867C8]/50 transition-colors shadow-2xs group"
              >
                <div className="relative aspect-[1/1.25] rounded-lg overflow-hidden bg-[#E7E9E7] border border-[#DFE2DF] mb-3 flex items-center justify-center p-2">
                  <img
                    src={page.dataUrl}
                    alt={`Page ${page.pageNumber}`}
                    className="max-h-full max-w-full object-contain shadow-xs rounded bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setInspectModal({ pageNumber: page.pageNumber, url: page.dataUrl })}
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-[#202938]/75 hover:bg-[#202938] text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    title={`Inspect Page ${page.pageNumber}`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-[#DFE2DF]">
                  <div>
                    <span className="text-xs font-semibold text-[#202938]">
                      Page {page.pageNumber}
                    </span>
                    <p className="text-[11px] font-mono text-[#667085]">
                      {page.width} × {page.height}px · {formatBytes(page.blob.size)}
                    </p>
                  </div>

                  <button
                    onClick={() => downloadSinglePage(page)}
                    className="h-7 px-2.5 bg-[#EDF3FF] hover:bg-[#3867C8] text-[#3867C8] hover:text-white text-xs font-medium rounded-md flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Setup Screen: Select Pages + Image Quality */
        <div className="space-y-6">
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
                  <span>{pageCount} pages available</span>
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

          {/* Quality & Page Selection Controls */}
          <div className="bg-white border border-[#DFE2DF] rounded-xl p-5 space-y-4 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs uppercase tracking-wider font-semibold text-[#667085] flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-[#3867C8]" />
                  <span>Image Quality & Page Selection</span>
                </h3>
                <p className="text-xs text-[#667085] mt-0.5">
                  Click any page thumbnail below to select or deselect pages for JPG export.
                </p>
              </div>

              {/* Quality Preset Toggle */}
              <div className="flex items-center gap-1 p-0.5 bg-[#F0F1ED] rounded-lg border border-[#DFE2DF]">
                <button
                  type="button"
                  onClick={() => setQuality('high')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer ${
                    quality === 'high'
                      ? 'bg-white text-[#3867C8] font-semibold shadow-2xs'
                      : 'text-[#667085] hover:text-[#202938]'
                  }`}
                >
                  High (2x DPI)
                </button>
                <button
                  type="button"
                  onClick={() => setQuality('medium')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer ${
                    quality === 'medium'
                      ? 'bg-white text-[#3867C8] font-semibold shadow-2xs'
                      : 'text-[#667085] hover:text-[#202938]'
                  }`}
                >
                  Standard (1x DPI)
                </button>
              </div>
            </div>

            {/* Page selection buttons */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-[#667085] pt-2 border-t border-[#DFE2DF] gap-2">
              <span>Selected for export: <strong className="text-[#202938] font-semibold">{selectedPages.length} of {pageCount}</strong></span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={selectAll}
                  className="px-2 py-1 bg-white border border-[#DFE2DF] rounded text-xs text-[#202938] font-medium hover:bg-[#E8EDF5] cursor-pointer"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={selectOdd}
                  className="px-2 py-1 bg-white border border-[#DFE2DF] rounded text-xs text-[#202938] font-medium hover:bg-[#E8EDF5] cursor-pointer"
                >
                  Odd
                </button>
                <button
                  type="button"
                  onClick={selectEven}
                  className="px-2 py-1 bg-white border border-[#DFE2DF] rounded text-xs text-[#202938] font-medium hover:bg-[#E8EDF5] cursor-pointer"
                >
                  Even
                </button>
                <button
                  type="button"
                  onClick={invert}
                  className="px-2 py-1 bg-white border border-[#DFE2DF] rounded text-xs text-[#202938] font-medium hover:bg-[#E8EDF5] cursor-pointer"
                >
                  Invert
                </button>
                <button
                  type="button"
                  onClick={clear}
                  className="px-2 py-1 text-xs text-[#667085] hover:text-red-600 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Visual Page Thumbnail Selection Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 max-h-[420px] overflow-y-auto p-3 bg-[#F0F1ED] rounded-xl border border-[#DFE2DF]">
              {Array.from({ length: pageCount }, (_, i) => i + 1).map((pNum) => {
                const isSelected = selectedPages.includes(pNum);
                const thumbUrl = pageThumbnails[pNum];
                return (
                  <div
                    key={pNum}
                    onClick={() => togglePageSelection(pNum)}
                    className={`group relative rounded-xl border p-2 transition-all flex flex-col justify-between cursor-pointer select-none ${
                      isSelected
                        ? 'border-[#3867C8] bg-white ring-2 ring-[#3867C8]/25 shadow-2xs'
                        : 'border-[#DFE2DF] bg-white/75 opacity-75 hover:opacity-100 hover:bg-white'
                    }`}
                  >
                    <div className="relative aspect-[1/1.3] rounded-lg overflow-hidden bg-[#E7E9E7] border border-[#DFE2DF] mb-2 flex items-center justify-center">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={`Page ${pNum}`}
                          className="max-h-full max-w-full object-contain pointer-events-none"
                        />
                      ) : (
                        <div className="w-full h-full animate-shimmer flex items-center justify-center">
                          <span className="text-[10px] font-mono text-[#667085]">Page {pNum}</span>
                        </div>
                      )}

                      {thumbUrl && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectModal({ pageNumber: pNum, url: thumbUrl });
                          }}
                          className="absolute top-1.5 right-1.5 p-1 rounded bg-[#202938]/75 hover:bg-[#202938] text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          title={`Preview Page ${pNum}`}
                        >
                          <Eye className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center justify-between px-0.5 text-xs font-mono">
                      <span className={isSelected ? 'text-[#3867C8] font-semibold' : 'text-[#667085]'}>
                        Page {pNum}
                      </span>
                      {isSelected ? (
                        <CheckSquare className="w-3.5 h-3.5 text-[#3867C8]" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-[#98A2B3]" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Trigger */}
          <div className="flex justify-end pt-1">
            <button
              onClick={handleConvert}
              disabled={isProcessing || selectedPages.length === 0}
              className="w-full sm:w-auto h-10 px-6 bg-[#3867C8] hover:bg-[#2E57AD] disabled:opacity-40 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer shadow-xs"
            >
              {isProcessing ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Converting {progress ? `Page ${progress.current} of ${progress.total}` : 'pages'}...</span>
                </>
              ) : (
                <>
                  <ImageIcon className="w-4 h-4" />
                  <span>Convert {selectedPages.length} {selectedPages.length === 1 ? 'Page' : 'Pages'} to JPG</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Quick Page Inspect Modal */}
      {inspectModal && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setInspectModal(null)}
        >
          <div
            className="bg-white rounded-2xl border border-[#DFE2DF] max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#DFE2DF]">
              <span className="text-sm font-semibold text-[#202938]">
                Page {inspectModal.pageNumber} Preview
              </span>
              <button
                type="button"
                onClick={() => setInspectModal(null)}
                className="p-1 rounded-lg text-[#667085] hover:text-[#202938] hover:bg-[#F0F1ED] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-[#F0F1ED] overflow-auto flex items-center justify-center max-h-[80vh]">
              <img
                src={inspectModal.url}
                alt={`Page ${inspectModal.pageNumber}`}
                className="max-h-[72vh] w-auto object-contain rounded shadow-sm bg-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* Phase 3 SEO Content & Phase 4 Internal Linking */}
      <ToolSeoContent tool={toolData} onSelectTool={onSelectTool || (() => {})} />
    </div>
  );
}
