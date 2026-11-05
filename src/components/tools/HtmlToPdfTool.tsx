import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Code, Download, Eye, FileText, Trash2, Upload, Printer } from 'lucide-react';
import {
  convertHtmlToPdf,
  buildSynchronizedDocumentHtml,
  normalizeIframeDomForPrint,
} from '../../services/htmlToPdfService';
import { triggerDownload } from '../../lib/pdfUtils';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { PdfProcessingAnimation, DownloadReadyState } from '../ui/LoadingAnimations';

export function HtmlToPdfTool() {
  const [htmlContent, setHtmlContent] = useState<string>('');
  const [debouncedHtml, setDebouncedHtml] = useState<string>('');
  const [uploadedFile, setUploadedFile] = useState<{ name: string; size: number } | null>(null);
  const [pageSize, setPageSize] = useState<'a4' | 'letter'>('a4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [marginMm, setMarginMm] = useState<number>(8);
  const [cleanPrintMode, setCleanPrintMode] = useState<boolean>(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCodeInput, setShowCodeInput] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

  // Debounce HTML preview updates by 250ms for smooth, flicker-free typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedHtml(htmlContent);
    }, 250);
    return () => clearTimeout(timer);
  }, [htmlContent]);

  // Build synchronized HTML document for the Live Preview so it uses the exact same CSS & print rules as PDF Export
  const synchronizedPreviewHtml = useMemo(() => {
    if (!debouncedHtml.trim()) return '';
    return buildSynchronizedDocumentHtml(debouncedHtml, cleanPrintMode);
  }, [debouncedHtml, cleanPrintMode]);

  const handlePreviewLoad = () => {
    const iframe = previewIframeRef.current;
    if (!iframe) return;
    try {
      const doc = iframe.contentDocument;
      const win = iframe.contentWindow;
      if (doc && win && doc.body) {
        normalizeIframeDomForPrint(doc, win, cleanPrintMode);
      }
    } catch {
      // Ignore cross-origin frame access if any
    }
  };

  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    try {
      const text = await file.text();
      setHtmlContent(text);
      setUploadedFile({ name: file.name, size: file.size });
      setError(null);
    } catch (err) {
      setError('Failed to read the selected HTML file.');
    }
  };

  const handleClear = () => {
    setHtmlContent('');
    setDebouncedHtml('');
    setUploadedFile(null);
    setError(null);
    setShowCodeInput(false);
  };

  // Enable Tab key indenting inside source textarea without losing focus
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const val = target.value;

      target.value = val.substring(0, start) + '  ' + val.substring(end);
      target.selectionStart = target.selectionEnd = start + 2;
      setHtmlContent(target.value);
    }
  };

  const handleConvert = async () => {
    if (!htmlContent.trim()) {
      setError('Please upload an HTML file or enter HTML source code to convert.');
      return;
    }
    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const out = await convertHtmlToPdf(
        htmlContent,
        pageSize,
        orientation,
        marginMm,
        cleanPrintMode
      );
      setOutputBuffer(out);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to convert HTML to PDF.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setOutputBuffer(null);
    setError(null);
  };

  if (isProcessing) {
    return (
      <PdfProcessingAnimation
        statusMessage="Converting HTML to High-Resolution PDF"
        subMessage="Rendering full document DOM, CSS stylesheets, diagrams, formulas, and multi-page layouts..."
      />
    );
  }

  if (outputBuffer) {
    const outFileName = uploadedFile ? `${uploadedFile.name.replace(/\.[^/.]+$/, '')}.pdf` : 'converted-document.pdf';
    return (
      <div className="space-y-6 font-sans">
        <DownloadReadyState
          fileName={outFileName}
          fileSize={outputBuffer.byteLength}
          onDownload={() => triggerDownload(outputBuffer, outFileName)}
          onReset={handleReset}
          downloadLabel="Download PDF Document"
          customDetails={[
            { label: 'Paper Size', value: pageSize.toUpperCase() },
            { label: 'Orientation', value: orientation === 'portrait' ? 'Portrait' : 'Landscape' },
            { label: 'Margins', value: `${marginMm} mm` },
          ]}
        />

        <div className="max-w-4xl mx-auto bg-white border border-[#dde1f0] rounded-xl p-4 shadow-2xs">
          <h3 className="text-xs uppercase tracking-wider font-semibold text-[#56608a] mb-3 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-[#2f4bff]" />
            <span>Generated PDF Document Preview</span>
          </h3>
          <PdfViewer data={outputBuffer} title={outFileName} />
        </div>
      </div>
    );
  }

  const hasContent = htmlContent.trim().length > 0;

  return (
    <div className="w-full space-y-6 font-sans">
      {!hasContent && !showCodeInput ? (
        <div className="max-w-2xl mx-auto space-y-6">
          <FileDropzone
            onFilesSelected={handleFilesSelected}
            accept=".html,.htm,text/html"
            label="Choose HTML file"
            sublabel="or drag and drop HTML file here"
            helperText="Supports full HTML documents with inline or linked CSS, tables, SVG diagrams, formulas, and images"
          />

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => setShowCodeInput(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#dde1f0] text-xs font-medium text-[#101936] hover:border-[#2f4bff] hover:text-[#2f4bff] transition-all shadow-2xs cursor-pointer"
            >
              <Code className="w-4 h-4 text-[#2f4bff]" />
              <span>Write or paste HTML code directly</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Code Editor & Live Preview */}
          <div className="lg:col-span-7 space-y-4">
            {/* Active file status header */}
            <div className="p-3.5 rounded-xl bg-white border border-[#dde1f0] shadow-2xs flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#f6f7fb] border border-[#2f4bff]/20 flex items-center justify-center text-[#2f4bff] shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-semibold text-[#101936] truncate">
                    {uploadedFile ? uploadedFile.name : 'Pasted HTML Source Buffer'}
                  </h4>
                  <p className="text-[11px] text-[#56608a]">
                    {uploadedFile
                      ? `${(uploadedFile.size / 1024).toFixed(1)} KB`
                      : `${htmlContent.length} characters`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#dde1f0] text-xs font-medium text-[#101936] hover:border-[#2f4bff] hover:text-[#2f4bff] transition-colors cursor-pointer bg-white">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Change File</span>
                  <input
                    type="file"
                    accept=".html,.htm,text/html"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        handleFilesSelected(Array.from(e.target.files));
                      }
                    }}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={handleClear}
                  className="p-1.5 rounded-lg border border-[#dde1f0] text-xs text-[#56608a] hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer"
                  title="Clear Content"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Source Code Editor */}
            <div className="bg-white rounded-xl border border-[#dde1f0] p-4 shadow-2xs space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[#101936]">
                <span className="flex items-center gap-1.5">
                  <Code className="w-3.5 h-3.5 text-[#2f4bff]" />
                  HTML &amp; CSS Source Code
                </span>
                <span className="text-[11px] font-normal text-[#56608a]">
                  Tab key inserts 2 spaces &bull; Preserves formatting &amp; CSS exactly
                </span>
              </div>

              <textarea
                ref={textareaRef}
                value={htmlContent}
                onChange={(e) => setHtmlContent(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={12}
                placeholder="Paste or edit HTML source code here..."
                className="w-full p-3.5 rounded-lg bg-[#1E1E2E] border border-[#2D2D3F] font-mono text-xs text-[#dde1f0] focus:border-[#2f4bff] outline-none shadow-inner resize-y leading-relaxed"
                spellCheck={false}
              />
            </div>

            {/* Live Document Sandbox Preview */}
            <div className="p-4 rounded-xl bg-white border border-[#dde1f0] shadow-2xs space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[#101936]">
                <span className="flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-[#2f4bff]" />
                  Live Document Render Preview
                </span>
                <span className="text-[11px] font-normal text-[#56608a]">
                  {cleanPrintMode
                    ? 'Synchronized Print View (matches exported PDF)'
                    : 'Raw Interactive View'}
                </span>
              </div>

              {synchronizedPreviewHtml ? (
                <iframe
                  ref={previewIframeRef}
                  srcDoc={synchronizedPreviewHtml}
                  onLoad={handlePreviewLoad}
                  title="HTML Live Preview"
                  sandbox="allow-same-origin allow-scripts"
                  className="w-full h-96 rounded-lg border border-[#dde1f0] bg-white shadow-2xs"
                />
              ) : (
                <div className="w-full h-32 rounded-lg border border-dashed border-[#dde1f0] bg-[#f6f7fb] flex flex-col items-center justify-center text-xs text-[#56608a]">
                  <span>No HTML content provided to display in preview</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Page Settings */}
          <div className="lg:col-span-5 bg-white border border-[#dde1f0] rounded-xl p-6 space-y-6 shadow-2xs">
            <div>
              <h3 className="text-base font-semibold text-[#101936]">
                PDF Page Settings
              </h3>
              <p className="text-xs text-[#56608a] mt-0.5">
                Configure document dimensions, orientation, margin spacing, and print normalization.
              </p>
            </div>

            {/* Paper Size */}
            <div>
              <label className="text-xs font-semibold text-[#101936] block mb-2">
                Paper Size
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPageSize('a4')}
                  className={`p-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                    pageSize === 'a4'
                      ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] font-semibold shadow-2xs'
                      : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]'
                  }`}
                >
                  A4 Standard (210 &times; 297 mm)
                </button>
                <button
                  type="button"
                  onClick={() => setPageSize('letter')}
                  className={`p-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                    pageSize === 'letter'
                      ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] font-semibold shadow-2xs'
                      : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]'
                  }`}
                >
                  US Letter (8.5 &times; 11 in)
                </button>
              </div>
            </div>

            {/* Orientation */}
            <div>
              <label className="text-xs font-semibold text-[#101936] block mb-2">
                Orientation
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setOrientation('portrait')}
                  className={`p-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                    orientation === 'portrait'
                      ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] font-semibold shadow-2xs'
                      : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]'
                  }`}
                >
                  Portrait
                </button>
                <button
                  type="button"
                  onClick={() => setOrientation('landscape')}
                  className={`p-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                    orientation === 'landscape'
                      ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] font-semibold shadow-2xs'
                      : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]'
                  }`}
                >
                  Landscape
                </button>
              </div>
            </div>

            {/* Margins */}
            <div>
              <label className="text-xs font-semibold text-[#101936] block mb-2">
                Document Margins
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Standard (8mm)', value: 8 },
                  { label: 'Narrow (4mm)', value: 4 },
                  { label: 'None (0mm)', value: 0 },
                ].map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setMarginMm(m.value)}
                    className={`p-2 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                      marginMm === m.value
                        ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] font-semibold shadow-2xs'
                        : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Print Layout Optimization Toggle */}
            <div className="p-3.5 rounded-xl bg-[#f6f7fb] border border-[#dde1f0] flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#101936]">
                  <Printer className="w-3.5 h-3.5 text-[#2f4bff]" />
                  <span>Print Layout Optimization</span>
                </div>
                <p className="text-[11px] text-[#56608a] leading-relaxed">
                  Applies <code className="font-mono">@media print</code> rules, hides floating timers/question palettes/action bars, and prevents questions or tables from splitting across pages.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={cleanPrintMode}
                onClick={() => setCleanPrintMode((prev) => !prev)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                  cleanPrintMode ? 'bg-[#2f4bff]' : 'bg-[#CBD5E1]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                    cleanPrintMode ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {error}
              </div>
            )}

            <button
              onClick={handleConvert}
              disabled={!htmlContent.trim()}
              className={`w-full h-11 text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 transition-colors shadow-xs ${
                htmlContent.trim()
                  ? 'bg-[#101936] hover:bg-[#2f4bff] cursor-pointer'
                  : 'bg-[#93B4F5] cursor-not-allowed'
              }`}
            >
              <Download className="w-4 h-4" />
              <span>Convert HTML to PDF</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}



