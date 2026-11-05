import { useState, useEffect } from 'react';
import { ScanText, Download, Copy, Check, RotateCcw, FileText, Globe } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { performOcrOnPdf, OcrProgress } from '../../services/advancedServices';
import { triggerDownload } from '../../lib/pdfUtils';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { useUniversalWorkspace } from '../workspace/UniversalToolWorkspace';

export function OcrTool() {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(workspace?.uploadedFile || null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(workspace?.uploadedBuffer || null);
  const [language, setLanguage] = useState('eng');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    workspace?.setShowPreview(false);
    return () => {
      workspace?.setShowPreview(true);
    };
  }, [workspace]);

  useEffect(() => {
    if (workspace?.uploadedFile && workspace?.uploadedBuffer && !file) {
      setFile(workspace.uploadedFile);
      setBuffer(workspace.uploadedBuffer);
    }
  }, [workspace?.uploadedFile, workspace?.uploadedBuffer, file]);

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const f = files[0];
    setFile(f);
    try {
      const b = await f.arrayBuffer();
      setBuffer(b);
      workspace?.setUploadedPdf(f, b);
    } catch (e: any) {
      setError(e?.message || 'Failed to read file.');
    }
  };

  const handleRunOcr = async () => {
    if (!buffer || !file) return;
    setIsProcessing(true);
    setError(null);

    try {
      const res = await performOcrOnPdf(buffer, language, (p) => setProgress(p));
      setExtractedText(res.text);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to complete OCR extraction.');
      setIsProcessing(false);
    }
  };

  const handleCopy = () => {
    if (extractedText) {
      navigator.clipboard.writeText(extractedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadTxt = () => {
    if (!extractedText || !file) return;
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    const blob = new Blob([extractedText], { type: 'text/plain;charset=utf-8' });
    triggerDownload(blob, `${baseName}-ocr.txt`, 'text/plain');
  };

  const handleReset = () => {
    setFile(null);
    setBuffer(null);
    setExtractedText(null);
    setProgress(null);
    setError(null);
    workspace?.setUploadedPdf(null, null);
  };

  if (!file || !buffer) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        label="Select Document for OCR"
        sublabel="or drop your scanned PDF or photo to extract editable text"
        helperText="In-browser WebAssembly Tesseract · 8+ languages"
      />
    );
  }

  if (isProcessing) {
    return (
      <ProcessingStatus
        statusMessage={progress?.status || 'Extracting characters with in-browser OCR...'}
        progressPercent={progress ? Math.round(progress.progress * 100) : 10}
        subMessage="Powered by client-side WebAssembly recognition engine."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-sans">
      {/* Left: Document View */}
      <div className="lg:col-span-6">
        <div className="bg-white border border-[#dde1f0] rounded-xl p-3 shadow-2xs">
          <PdfViewer data={buffer} title={file.name} />
        </div>
      </div>

      {/* Right: OCR Controls or Extracted Output */}
      <div className="lg:col-span-6 bg-white border border-[#dde1f0] rounded-xl p-6 space-y-6 shadow-2xs">
        {!extractedText ? (
          <>
            <div>
              <h3 className="text-base font-semibold text-[#101936] flex items-center gap-2">
                <ScanText className="w-4 h-4 text-[#2f4bff]" />
                <span>Optical Character Recognition (OCR)</span>
              </h3>
              <p className="text-xs text-[#56608a] mt-0.5">
                Convert scanned book pages, invoices, receipts, and images into selectable text.
              </p>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#101936] block mb-2 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#2f4bff]" />
                <span>Document Primary Language</span>
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full h-10 px-3 bg-[#f6f7fb] border border-[#dde1f0] rounded-lg text-xs outline-none focus:border-[#2f4bff] focus:bg-white text-[#101936] transition-colors"
              >
                <option value="eng">English</option>
                <option value="spa">Spanish (Español)</option>
                <option value="fra">French (Français)</option>
                <option value="deu">German (Deutsch)</option>
                <option value="ita">Italian (Italiano)</option>
                <option value="por">Portuguese (Português)</option>
                <option value="chi_sim">Chinese Simplified (中文)</option>
                <option value="jpn">Japanese (日本語)</option>
              </select>
            </div>

            <div className="p-4 rounded-xl bg-[#f6f7fb] border border-[#dde1f0] text-xs text-[#56608a] space-y-1.5">
              <p className="font-semibold text-[#101936]">OCR Specifications</p>
              <p>• Runs 100% locally in your browser using WebAssembly</p>
              <p>• High-DPI page rendering (300 DPI equivalent) for sharp recognition</p>
              <p>• Retains paragraph and line structure</p>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {error}
              </div>
            )}

            <button
              onClick={handleRunOcr}
              className="w-full h-11 bg-[#101936] hover:bg-[#2f4bff] text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
            >
              <ScanText className="w-4 h-4" />
              <span>Start OCR Recognition</span>
            </button>
          </>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#dde1f0] pb-3">
              <div>
                <h3 className="text-base font-semibold text-[#101936]">
                  Extracted Text Result
                </h3>
                <p className="text-xs text-[#56608a]">Ready for editing, copying, or text file export</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-3 h-8 rounded-lg bg-[#f6f7fb] hover:bg-[#f6f7fb] border border-[#dde1f0] text-xs font-medium text-[#101936] flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#16845B]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="px-3 h-8 rounded-lg bg-[#2f4bff] text-white text-xs font-medium hover:bg-[#2f4bff] flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .TXT</span>
                </button>
              </div>
            </div>

            <textarea
              value={extractedText}
              onChange={(e) => setExtractedText(e.target.value)}
              rows={14}
              className="w-full p-4 rounded-xl bg-[#f6f7fb] border border-[#dde1f0] font-mono text-xs text-[#101936] outline-none focus:border-[#2f4bff] focus:bg-white transition-colors"
            />

            <button
              type="button"
              onClick={handleReset}
              className="w-full h-9 border border-[#dde1f0] text-xs font-medium text-[#101936] rounded-lg hover:bg-[#f6f7fb] cursor-pointer transition-colors"
            >
              Scan another document
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
