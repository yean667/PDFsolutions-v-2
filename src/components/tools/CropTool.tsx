import { useState, useEffect } from 'react';
import { Crop, Download, RotateCcw, Sliders, Check, Link2, Unlink } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { cropPdfDocument } from '../../services/organizeServices';
import { triggerDownload } from '../../lib/pdfUtils';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';
import { useUniversalWorkspace } from '../workspace/UniversalToolWorkspace';

export function CropTool() {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(workspace?.uploadedFile || null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(workspace?.uploadedBuffer || null);
  const [margins, setMargins] = useState({ top: 30, bottom: 30, left: 30, right: 30 });
  const [linkAll, setLinkAll] = useState(true);
  const [applyTo, setApplyTo] = useState<'all' | 'first'>('all');
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      setError(e?.message || 'Failed to read PDF.');
    }
  };

  const handleMarginChange = (side: 'top' | 'bottom' | 'left' | 'right', val: number) => {
    if (linkAll) {
      setMargins({ top: val, bottom: val, left: val, right: val });
    } else {
      setMargins((prev) => ({ ...prev, [side]: val }));
    }
  };

  const handleCrop = async () => {
    if (!buffer) return;
    setIsProcessing(true);
    setError(null);

    try {
      await new Promise((r) => setTimeout(r, 400));
      const output = await cropPdfDocument(buffer, margins, applyTo);
      setOutputBuffer(output);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to crop PDF.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setBuffer(null);
    setOutputBuffer(null);
    setError(null);
    workspace?.setUploadedPdf(null, null);
  };

  if (!file || !buffer) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        label="Select PDF to crop"
        sublabel="or drop your document to trim margins, borders, or header white space"
        helperText="Adjust individual or linked margins · Client-side processing"
      />
    );
  }

  if (isProcessing) {
    return <ProcessingStatus statusMessage="Cropping PDF margins and recalibrating bounding boxes..." />;
  }

  if (outputBuffer) {
    return (
      <DownloadCard
        fileName={`cropped-${file.name}`}
        fileSize={outputBuffer.byteLength}
        originalSize={buffer.byteLength}
        onDownload={() => triggerDownload(outputBuffer, `cropped-${file.name}`)}
        onReset={handleReset}
        customDetails={[
          { label: 'Crop Margins', value: `${margins.top}pt T/B, ${margins.left}pt L/R` },
          { label: 'Pages Cropped', value: applyTo === 'all' ? 'All Pages' : 'Page 1 Only' }
        ]}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-sans">
      {/* Left: Document Preview */}
      <div className="lg:col-span-7 space-y-2">
        <div className="bg-white border border-[#DFE2DF] rounded-xl p-3 shadow-2xs">
          <PdfViewer data={buffer} title={file.name} />
        </div>
        <div className="text-center text-xs text-[#667085]">
          Original document preview · Crop boundary: {margins.top}pt Top, {margins.bottom}pt Bottom, {margins.left}pt Left, {margins.right}pt Right
        </div>
      </div>

      {/* Right: Crop Controls */}
      <div className="lg:col-span-5 bg-white border border-[#DFE2DF] rounded-xl p-5 space-y-5 shadow-2xs">
        <div className="flex items-center justify-between border-b border-[#DFE2DF] pb-3">
          <div>
            <h3 className="text-base font-semibold text-[#202938] flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#3867C8]" />
              <span>Crop Margins (Points)</span>
            </h3>
            <p className="text-xs text-[#667085] mt-0.5">
              Specify margin width to trim from each page boundary.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setLinkAll(!linkAll)}
            title={linkAll ? 'Margins are linked together' : 'Margins adjust individually'}
            className={`p-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              linkAll ? 'bg-[#EDF3FF] border-[#3867C8] text-[#3867C8]' : 'bg-[#F0F1ED] border-[#DFE2DF] text-[#667085]'
            }`}
          >
            {linkAll ? <Link2 className="w-3.5 h-3.5" /> : <Unlink className="w-3.5 h-3.5" />}
            <span className="text-[11px]">{linkAll ? 'Linked' : 'Separate'}</span>
          </button>
        </div>

        {/* Quick Presets */}
        <div>
          <label className="text-xs font-semibold text-[#202938] block mb-1.5">
            Quick Margin Presets
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: '20pt Light', top: 20, lr: 20 },
              { label: '36pt (0.5")', top: 36, lr: 36 },
              { label: '54pt Deep', top: 54, lr: 54 },
            ].map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setMargins({ top: preset.top, bottom: preset.top, left: preset.lr, right: preset.lr })}
                className="py-1.5 px-2 bg-[#F0F1ED] hover:bg-[#E8EDF5] border border-[#DFE2DF] rounded-lg text-xs font-medium text-[#202938] transition-colors cursor-pointer text-center"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Individual margin sliders */}
        <div className="grid grid-cols-2 gap-4 pt-1">
          <div>
            <div className="flex justify-between text-xs font-semibold text-[#202938] mb-1">
              <span>Top</span>
              <span className="font-mono text-[#3867C8]">{margins.top}pt</span>
            </div>
            <input
              type="range"
              min="0"
              max="150"
              value={margins.top}
              onChange={(e) => handleMarginChange('top', Number(e.target.value))}
              className="w-full accent-[#3867C8] cursor-pointer"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs font-semibold text-[#202938] mb-1">
              <span>Bottom</span>
              <span className="font-mono text-[#3867C8]">{margins.bottom}pt</span>
            </div>
            <input
              type="range"
              min="0"
              max="150"
              value={margins.bottom}
              onChange={(e) => handleMarginChange('bottom', Number(e.target.value))}
              className="w-full accent-[#3867C8] cursor-pointer"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs font-semibold text-[#202938] mb-1">
              <span>Left</span>
              <span className="font-mono text-[#3867C8]">{margins.left}pt</span>
            </div>
            <input
              type="range"
              min="0"
              max="150"
              value={margins.left}
              onChange={(e) => handleMarginChange('left', Number(e.target.value))}
              className="w-full accent-[#3867C8] cursor-pointer"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs font-semibold text-[#202938] mb-1">
              <span>Right</span>
              <span className="font-mono text-[#3867C8]">{margins.right}pt</span>
            </div>
            <input
              type="range"
              min="0"
              max="150"
              value={margins.right}
              onChange={(e) => handleMarginChange('right', Number(e.target.value))}
              className="w-full accent-[#3867C8] cursor-pointer"
            />
          </div>
        </div>

        {/* Scope selector */}
        <div>
          <label className="text-xs font-semibold text-[#202938] block mb-1.5">
            Apply Margins To
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setApplyTo('all')}
              className={`py-2 px-3 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                applyTo === 'all'
                  ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                  : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
              }`}
            >
              All Pages
            </button>
            <button
              type="button"
              onClick={() => setApplyTo('first')}
              className={`py-2 px-3 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                applyTo === 'first'
                  ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                  : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
              }`}
            >
              First Page Only
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <button
          onClick={handleCrop}
          className="w-full h-11 bg-[#3867C8] hover:bg-[#2E57AD] text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
        >
          <Crop className="w-4 h-4" />
          <span>Crop PDF Document</span>
        </button>
      </div>
    </div>
  );
}
