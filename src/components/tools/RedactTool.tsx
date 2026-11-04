import { useState, useEffect } from 'react';
import { Square, ShieldAlert, Download, RotateCcw, Plus, Trash2, Check } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { redactPdfDocument } from '../../services/editServices';
import { triggerDownload } from '../../lib/pdfUtils';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';
import { useUniversalWorkspace } from '../workspace/UniversalToolWorkspace';

interface RedactionItem {
  id: string;
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
}

export function RedactTool() {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(workspace?.uploadedFile || null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(workspace?.uploadedBuffer || null);
  const [redactions, setRedactions] = useState<RedactionItem[]>([]);
  
  // New redaction parameters
  const [targetPage, setTargetPage] = useState(1);
  const [posX, setPosX] = useState(80);
  const [posY, setPosY] = useState(650);
  const [boxWidth, setBoxWidth] = useState(200);
  const [boxHeight, setBoxHeight] = useState(24);
  const [label, setLabel] = useState('[REDACTED]');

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
      setError(e?.message || 'Failed to read file.');
    }
  };

  const handleAddRedaction = () => {
    const newItem: RedactionItem = {
      id: `red-${Date.now()}`,
      pageNumber: targetPage,
      x: posX,
      y: posY,
      width: boxWidth,
      height: boxHeight,
      label,
    };
    setRedactions([...redactions, newItem]);
    setPosY((prev) => Math.max(50, prev - 35));
  };

  const removeRedaction = (id: string) => {
    setRedactions(redactions.filter((r) => r.id !== id));
  };

  const handleApplyRedactions = async () => {
    if (!buffer || !file) return;
    if (redactions.length === 0) {
      setError('Please add at least one redaction box.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const out = await redactPdfDocument(buffer, redactions);
      setOutputBuffer(out);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to redact PDF.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setBuffer(null);
    setRedactions([]);
    setOutputBuffer(null);
    setError(null);
    workspace?.setUploadedPdf(null, null);
  };

  if (!file || !buffer) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        label="Select PDF to Redact"
        sublabel="or drop your document to permanently sanitize and remove sensitive data"
        helperText="True vector sanitization · Client-side processing"
      />
    );
  }

  if (isProcessing) {
    return <ProcessingStatus statusMessage="Sanitizing document stream and burning solid redactions..." />;
  }

  if (outputBuffer) {
    return (
      <DownloadCard
        fileName={`redacted-${file.name}`}
        fileSize={outputBuffer.byteLength}
        originalSize={buffer.byteLength}
        onDownload={() => triggerDownload(outputBuffer, `redacted-${file.name}`)}
        onReset={handleReset}
        downloadLabel="Download Redacted PDF"
        successMessage="Sensitive content has been permanently removed and sanitized."
        customDetails={[
          { label: 'Redacted Elements', value: redactions.length },
          { label: 'Sanitization', value: 'Permanent & Irreversible' }
        ]}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-sans">
      {/* Left: Document View */}
      <div className="lg:col-span-7">
        <div className="bg-white border border-[#DFE2DF] rounded-xl p-3 shadow-2xs">
          <PdfViewer data={buffer} title={file.name} />
        </div>
      </div>

      {/* Right: Redaction Controls */}
      <div className="lg:col-span-5 bg-white border border-[#DFE2DF] rounded-xl p-5 space-y-5 shadow-2xs">
        <div>
          <h3 className="text-base font-semibold text-[#202938] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-600" />
            <span>Permanent PDF Redaction</span>
          </h3>
          <p className="text-xs text-[#667085] mt-0.5">
            Black out and strip confidential names, numbers, or private sentences.
          </p>
        </div>

        {/* Position & Size */}
        <div className="p-4 rounded-xl bg-[#F0F1ED] border border-[#DFE2DF] space-y-3">
          <h4 className="text-xs font-semibold text-[#202938]">
            Configure Redaction Box
          </h4>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-[#667085] block mb-1">X Coordinate ({posX}pt)</label>
              <input
                type="range"
                min="20"
                max="400"
                value={posX}
                onChange={(e) => setPosX(Number(e.target.value))}
                className="w-full accent-[#3867C8]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#667085] block mb-1">Y Coordinate ({posY}pt)</label>
              <input
                type="range"
                min="20"
                max="750"
                value={posY}
                onChange={(e) => setPosY(Number(e.target.value))}
                className="w-full accent-[#3867C8]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#667085] block mb-1">Width ({boxWidth}pt)</label>
              <input
                type="range"
                min="50"
                max="450"
                value={boxWidth}
                onChange={(e) => setBoxWidth(Number(e.target.value))}
                className="w-full accent-[#3867C8]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#667085] block mb-1">Height ({boxHeight}pt)</label>
              <input
                type="range"
                min="12"
                max="100"
                value={boxHeight}
                onChange={(e) => setBoxHeight(Number(e.target.value))}
                className="w-full accent-[#3867C8]"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] text-[#667085] block mb-1">Redaction Label</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. [REDACTED] or leave blank for solid black"
              className="w-full h-8 px-3 bg-white border border-[#DFE2DF] rounded-lg text-xs outline-none focus:border-[#3867C8]"
            />
          </div>

          <button
            type="button"
            onClick={handleAddRedaction}
            className="w-full py-2 bg-white border border-[#DFE2DF] hover:bg-[#E8EDF5] text-[#202938] font-medium text-xs rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-[#3867C8]" />
            <span>Add Redaction Box</span>
          </button>
        </div>

        {/* Redaction entries list */}
        {redactions.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-[#202938] mb-2 flex items-center justify-between">
              <span>Marked Redactions ({redactions.length})</span>
              <button onClick={() => setRedactions([])} className="text-red-600 hover:underline font-normal text-[11px] cursor-pointer">
                Clear all
              </button>
            </h4>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {redactions.map((r, i) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between p-2 rounded-lg bg-[#F0F1ED] border border-[#DFE2DF] text-xs"
                >
                  <span className="font-mono text-[11px] text-[#202938]">
                    Box {i + 1}: {r.width}x{r.height}pt at ({r.x}, {r.y})
                  </span>
                  <button
                    onClick={() => removeRedaction(r.id)}
                    className="text-[#667085] hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <button
          onClick={handleApplyRedactions}
          className="w-full h-11 bg-red-600 hover:bg-red-700 text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
        >
          <Square className="w-4 h-4 fill-white" />
          <span>Apply Permanent Redactions</span>
        </button>
      </div>
    </div>
  );
}
