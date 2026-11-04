import { useState } from 'react';
import { Code, Download, RotateCcw, FileText, Eye, Upload } from 'lucide-react';
import { convertHtmlToPdf } from '../../services/htmlToPdfService';
import { triggerDownload } from '../../lib/pdfUtils';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';

const SAMPLE_HTML = `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #202938; }
    h1 { color: #3867C8; border-bottom: 2px solid #DFE2DF; padding-bottom: 8px; font-size: 22px; }
    p { line-height: 1.6; font-size: 13px; color: #4b5563; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
    th, td { border: 1px solid #DFE2DF; padding: 8px 12px; text-align: left; }
    th { background-color: #F0F1ED; color: #202938; }
  </style>
</head>
<body>
  <h1>Quarterly Business Summary</h1>
  <p>This report highlights key operational milestones, team growth, and financial performance for the current fiscal period.</p>
  <table>
    <tr><th>Metric</th><th>Q1 Actual</th><th>Target</th></tr>
    <tr><td>Active Users</td><td>45,200</td><td>40,000</td></tr>
    <tr><td>Retention Rate</td><td>94.2%</td><td>92.0%</td></tr>
    <tr><td>Net Revenue</td><td>$182,500</td><td>$175,000</td></tr>
  </table>
</body>
</html>`;

export function HtmlToPdfTool() {
  const [htmlContent, setHtmlContent] = useState<string>(SAMPLE_HTML);
  const [pageSize, setPageSize] = useState<'a4' | 'letter'>('a4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const text = await e.target.files[0].text();
      setHtmlContent(text);
    }
  };

  const handleConvert = async () => {
    if (!htmlContent.trim()) {
      setError('Please provide HTML content to convert.');
      return;
    }
    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const out = await convertHtmlToPdf(htmlContent, pageSize, orientation);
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
    return <ProcessingStatus statusMessage="Rendering HTML elements and formatting PDF vector pages..." />;
  }

  if (outputBuffer) {
    return (
      <DownloadCard
        fileName="converted-document.pdf"
        fileSize={outputBuffer.byteLength}
        onDownload={() => triggerDownload(outputBuffer, 'converted-document.pdf')}
        onReset={handleReset}
        downloadLabel="Download Rendered PDF"
        customDetails={[
          { label: 'Paper Size', value: pageSize.toUpperCase() },
          { label: 'Orientation', value: orientation === 'portrait' ? 'Portrait' : 'Landscape' },
        ]}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-sans">
      {/* Left: Code Editor & Upload */}
      <div className="lg:col-span-7 space-y-4">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-[#202938] flex items-center gap-1.5">
            <Code className="w-3.5 h-3.5 text-[#3867C8]" />
            <span>HTML & CSS Source Code</span>
          </label>
          <label className="text-xs font-medium text-[#3867C8] hover:underline cursor-pointer flex items-center gap-1">
            <Upload className="w-3.5 h-3.5" />
            <span>Upload .html file</span>
            <input type="file" accept=".html,.htm" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        <textarea
          value={htmlContent}
          onChange={(e) => setHtmlContent(e.target.value)}
          rows={14}
          placeholder="Paste or write HTML code with <style> tags here..."
          className="w-full p-4 rounded-xl bg-white border border-[#DFE2DF] font-mono text-xs text-[#202938] focus:border-[#3867C8] outline-none shadow-2xs"
        />

        {/* Live sandboxed iframe preview */}
        <div className="p-4 rounded-xl bg-white border border-[#DFE2DF] shadow-2xs">
          <div className="flex items-center gap-2 mb-2 text-xs font-semibold text-[#667085]">
            <Eye className="w-3.5 h-3.5 text-[#3867C8]" />
            <span>Live Document Render Sandbox</span>
          </div>
          <iframe
            srcDoc={htmlContent}
            title="Preview"
            sandbox="allow-same-origin"
            className="w-full h-44 rounded-lg border border-[#DFE2DF] bg-white"
          />
        </div>
      </div>

      {/* Right: Page Settings */}
      <div className="lg:col-span-5 bg-white border border-[#DFE2DF] rounded-xl p-6 space-y-6 shadow-2xs">
        <div>
          <h3 className="text-base font-semibold text-[#202938]">
            PDF Page Settings
          </h3>
          <p className="text-xs text-[#667085] mt-0.5">Configure layout, paper dimensions and orientation.</p>
        </div>

        <div>
          <label className="text-xs font-semibold text-[#202938] block mb-2">
            Paper Size
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setPageSize('a4')}
              className={`p-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                pageSize === 'a4'
                  ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                  : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
              }`}
            >
              A4 Standard
            </button>
            <button
              type="button"
              onClick={() => setPageSize('letter')}
              className={`p-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                pageSize === 'letter'
                  ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                  : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
              }`}
            >
              US Letter
            </button>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-[#202938] block mb-2">
            Orientation
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setOrientation('portrait')}
              className={`p-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                orientation === 'portrait'
                  ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                  : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
              }`}
            >
              Portrait
            </button>
            <button
              type="button"
              onClick={() => setOrientation('landscape')}
              className={`p-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-all ${
                orientation === 'landscape'
                  ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                  : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
              }`}
            >
              Landscape
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <button
          onClick={handleConvert}
          className="w-full h-11 bg-[#3867C8] hover:bg-[#2E57AD] text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
        >
          <Download className="w-4 h-4" />
          <span>Convert HTML to PDF</span>
        </button>
      </div>
    </div>
  );
}
