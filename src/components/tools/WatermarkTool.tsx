import { useState } from 'react';
import { 
  Droplet, 
  Download, 
  CheckCircle2, 
  RotateCcw, 
  ShieldCheck, 
  AlertCircle,
  FileCheck,
  ChevronRight,
  Sliders,
  Eye,
  Check
} from 'lucide-react';
import { watermarkPdfDocument, formatBytes, triggerDownload, getPdfPageCount, WatermarkOptions } from '../../lib/pdfUtils';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';

import { ToolSeoContent } from '../ToolSeoContent';
import { TOOLS } from '../../data/toolsData';

interface WatermarkToolProps {
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateTools: () => void;
  onSelectTool?: (slug: string) => void;
}

export function WatermarkTool({ onBack: _onBack, onNavigateHome, onNavigateTools, onSelectTool }: WatermarkToolProps) {
  const toolData = TOOLS.find((t) => t.slug === 'watermark-pdf')!;
  const [file, setFile] = useState<File | null>(null);
  const [arrayBuffer, setArrayBuffer] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Watermark parameters
  const [options, setOptions] = useState<WatermarkOptions>({
    text: 'CONFIDENTIAL',
    fontSize: 42,
    opacity: 0.35,
    rotation: -45,
    position: 'diagonal',
    color: 'slate',
    targetPages: 'all'
  });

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
    if (!arrayBuffer || !options.text.trim()) {
      setError('Please enter a watermark text.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      await new Promise((r) => setTimeout(r, 400));
      const result = await watermarkPdfDocument(arrayBuffer, options);
      setOutputBuffer(result);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to apply watermark.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!outputBuffer || !file) return;
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    triggerDownload(outputBuffer, `${baseName}-watermarked.pdf`);
  };

  const handleReset = () => {
    setFile(null);
    setArrayBuffer(null);
    setOutputBuffer(null);
    setError(null);
  };

  const colorStyles: Record<string, { bg: string; text: string }> = {
    slate: { bg: '#475569', text: '#334155' },
    blue: { bg: '#3867C8', text: '#2563EB' },
    red: { bg: '#DC2626', text: '#DC2626' },
    purple: { bg: '#7C3AED', text: '#7C3AED' },
    green: { bg: '#059669', text: '#059669' },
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
        <span className="text-[#202938] font-medium" aria-current="page">Watermark PDF</span>
      </nav>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 mb-8 pb-5 border-b border-[#DFE2DF]">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-[#DFE2DF] flex items-center justify-center text-[#3867C8] shadow-2xs">
              <Droplet className="w-5 h-5 text-[#3867C8]" strokeWidth={1.75} />
            </div>
            <h1 className="text-2xl sm:text-[30px] font-semibold text-[#202938] tracking-tight">
              {toolData.h1 || 'Add Watermark to PDF Online'}
            </h1>
          </div>
          <p className="mt-2 text-sm text-[#667085] max-w-2xl">
            Stamp custom text, confidentiality labels, or copyright notices with live visual angle and opacity feedback.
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
          label="Choose PDF file to watermark"
          sublabel="or drag and drop your document here"
          helperText="Custom text, diagonal angles, opacity sliders & color presets"
        />
      ) : outputBuffer ? (
        /* Result Screen with Watermarked PDF Preview */
        <div className="space-y-6">
          <div className="bg-white border border-[#DFE2DF] rounded-xl p-8 text-center max-w-xl mx-auto shadow-sm">
            <div className="w-12 h-12 mx-auto rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#16845B] mb-3.5">
              <CheckCircle2 className="w-6 h-6" strokeWidth={2} />
            </div>
            <h2 className="text-xl font-semibold text-[#202938]">
              Watermark Stamped Successfully
            </h2>
            <p className="mt-1.5 text-xs text-[#667085]">
              Watermark &ldquo;{options.text}&rdquo; applied across {options.targetPages === 'all' ? `all ${pageCount} pages` : options.targetPages} · <span className="tabular-nums font-mono">{formatBytes(outputBuffer.byteLength)}</span>
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-6">
              <button
                onClick={handleDownload}
                className="w-full sm:w-auto h-10 px-6 bg-[#3867C8] hover:bg-[#2E57AD] text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>Download Watermarked PDF</span>
              </button>
              <button
                onClick={handleReset}
                className="w-full sm:w-auto h-10 px-5 bg-white hover:bg-[#E8EDF5] text-[#202938] text-sm font-medium rounded-lg border border-[#DFE2DF] flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-[#667085]" />
                <span>Watermark Another PDF</span>
              </button>
            </div>
          </div>

          {/* Watermarked Document Live Preview */}
          <div className="mt-6">
            <h3 className="text-xs uppercase tracking-wider font-semibold text-[#667085] mb-3 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-[#3867C8]" />
              <span>Preview Watermarked Document</span>
            </h3>
            <PdfViewer data={outputBuffer} title={`${file.name} (Watermarked)`} />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* File bar */}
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

          {/* Configuration Grid + Live Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            
            {/* Left: Watermark Controls (7 cols) */}
            <div className="lg:col-span-7 bg-white border border-[#DFE2DF] rounded-xl p-5 space-y-4 shadow-2xs">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-[#667085] border-b border-[#DFE2DF] pb-3">
                <Sliders className="w-3.5 h-3.5 text-[#3867C8]" />
                <span>Watermark Configuration</span>
              </div>

              {/* Text Input */}
              <div>
                <label className="text-xs font-semibold text-[#202938] block mb-1.5">
                  Watermark Text
                </label>
                <input
                  type="text"
                  value={options.text}
                  onChange={(e) => setOptions({ ...options, text: e.target.value })}
                  placeholder="e.g. CONFIDENTIAL, DRAFT, COPY..."
                  className="w-full h-10 px-3 bg-[#F0F1ED] border border-[#DFE2DF] rounded-lg text-xs font-medium text-[#202938] focus:border-[#3867C8] focus:bg-white outline-none transition-colors"
                />
                {/* Preset suggestions */}
                <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                  {['CONFIDENTIAL', 'DRAFT', 'DO NOT COPY', 'SAMPLE', 'APPROVED', 'ORIGINAL'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setOptions({ ...options, text: preset })}
                      className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                        options.text === preset
                          ? 'bg-[#EDF3FF] border-[#3867C8] text-[#3867C8]'
                          : 'bg-white border-[#DFE2DF] text-[#667085] hover:bg-[#E8EDF5]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Opacity & Font Size sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <div className="flex justify-between text-xs font-medium text-[#667085] mb-1.5">
                    <span>Opacity</span>
                    <span className="text-[#3867C8] font-mono font-semibold">{Math.round(options.opacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.05"
                    value={options.opacity}
                    onChange={(e) => setOptions({ ...options, opacity: parseFloat(e.target.value) })}
                    className="w-full accent-[#3867C8] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-medium text-[#667085] mb-1.5">
                    <span>Font Size</span>
                    <span className="text-[#3867C8] font-mono font-semibold">{options.fontSize}pt</span>
                  </div>
                  <input
                    type="range"
                    min="18"
                    max="80"
                    step="2"
                    value={options.fontSize}
                    onChange={(e) => setOptions({ ...options, fontSize: parseInt(e.target.value, 10) })}
                    className="w-full accent-[#3867C8] cursor-pointer"
                  />
                </div>
              </div>

              {/* Position and Color Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="text-xs font-semibold text-[#202938] block mb-1.5">
                    Position & Angle
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'diagonal', label: 'Diagonal (-45°)' },
                      { id: 'center', label: 'Center (0°)' },
                      { id: 'top', label: 'Top Header' },
                      { id: 'bottom', label: 'Bottom Footer' }
                    ].map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => setOptions({ ...options, position: pos.id as any })}
                        className={`py-1.5 px-2 text-center text-xs font-medium rounded-md border transition-all cursor-pointer ${
                          options.position === pos.id
                            ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                            : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#202938] block mb-1.5">
                    Watermark Color
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { id: 'slate', label: 'Slate', bg: '#475569' },
                      { id: 'blue', label: 'Blue', bg: '#3867C8' },
                      { id: 'red', label: 'Red', bg: '#DC2626' },
                      { id: 'purple', label: 'Violet', bg: '#7C3AED' }
                    ].map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setOptions({ ...options, color: c.id as any })}
                        className={`py-1.5 rounded-md border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                          options.color === c.id
                            ? 'border-[#3867C8] bg-[#EDF3FF] ring-1 ring-[#3867C8]'
                            : 'border-[#DFE2DF] bg-white hover:bg-[#E8EDF5]'
                        }`}
                      >
                        <div className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: c.bg }} />
                        <span className="text-[10px] text-[#667085] font-medium">{c.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Real-time Live Page Preview (5 cols) */}
            <div className="lg:col-span-5 bg-white border border-[#DFE2DF] rounded-xl p-5 flex flex-col items-center justify-center shadow-2xs">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#667085] mb-4">
                <Eye className="w-3.5 h-3.5 text-[#3867C8]" />
                <span>Live Interactive Sheet Preview</span>
              </div>

              {/* Preview Sheet */}
              <div className="relative w-52 aspect-[1/1.3] bg-[#E7E9E7] rounded-lg border border-[#DFE2DF] p-4 flex items-center justify-center overflow-hidden shadow-xs">
                {/* Background placeholder text lines simulating document body */}
                <div className="absolute inset-x-4 top-6 space-y-1.5 pointer-events-none opacity-25">
                  <div className="h-1.5 w-3/4 bg-[#202938] rounded" />
                  <div className="h-1.5 w-full bg-[#202938] rounded" />
                  <div className="h-1.5 w-5/6 bg-[#202938] rounded" />
                  <div className="h-1.5 w-4/6 bg-[#202938] rounded" />
                  <div className="h-1.5 w-full bg-[#202938] rounded" />
                  <div className="h-1.5 w-3/5 bg-[#202938] rounded" />
                </div>

                {/* Overlaid dynamic watermark */}
                <div
                  className="font-bold select-none pointer-events-none text-center transition-all duration-150 tracking-wider"
                  style={{
                    color: colorStyles[options.color]?.text || '#334155',
                    opacity: options.opacity,
                    fontSize: `${Math.max(13, Math.round(options.fontSize * 0.42))}px`,
                    transform: options.position === 'diagonal' ? 'rotate(-45deg)' : 'none',
                    position: options.position === 'top' ? 'absolute' : options.position === 'bottom' ? 'absolute' : 'relative',
                    top: options.position === 'top' ? '18px' : undefined,
                    bottom: options.position === 'bottom' ? '18px' : undefined,
                  }}
                >
                  {options.text || 'WATERMARK'}
                </div>
              </div>

              <span className="text-[11px] text-[#667085] mt-3">
                Will be stamped across all {pageCount} pages
              </span>
            </div>
          </div>

          {/* Action Trigger */}
          <div className="flex justify-end pt-1">
            <button
              onClick={handleApply}
              disabled={isProcessing || !options.text.trim()}
              className="w-full sm:w-auto h-10 px-6 bg-[#3867C8] hover:bg-[#2E57AD] disabled:opacity-40 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer shadow-xs"
            >
              {isProcessing ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Stamping Watermark...</span>
                </>
              ) : (
                <>
                  <Droplet className="w-4 h-4" />
                  <span>Apply Watermark to PDF</span>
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
