import { useState, useEffect } from 'react';
import { Wrench, CheckCircle2, AlertTriangle, Download, RotateCcw, FileText, Check } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { repairPdfDocument, RepairResult } from '../../services/optimizeServices';
import { triggerDownload } from '../../lib/pdfUtils';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';
import { useUniversalWorkspace } from '../workspace/UniversalToolWorkspace';

export function RepairTool() {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(workspace?.uploadedFile || null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(workspace?.uploadedBuffer || null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<RepairResult | null>(null);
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

  const handleRepair = async () => {
    if (!buffer || !file) return;
    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const rep = await repairPdfDocument(buffer);
      setResult(rep);
      setIsProcessing(false);
    } catch (err: any) {
      console.warn(err);
      setError(err?.message || 'Unable to salvage damaged PDF structures. File may be completely empty or non-PDF data.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setBuffer(null);
    setResult(null);
    setError(null);
    workspace?.setUploadedPdf(null, null);
  };

  if (!file || !buffer) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        label="Select Damaged PDF"
        sublabel="or drop your unreadable or corrupted PDF to recover"
        helperText="Cross-reference table rebuilding · Client-side diagnosis"
      />
    );
  }

  if (isProcessing) {
    return <ProcessingStatus statusMessage="Analyzing cross-reference tables and recovering intact pages..." />;
  }

  if (result) {
    return (
      <DownloadCard
        fileName={`repaired-${file.name}`}
        fileSize={result.outputBuffer.byteLength}
        originalSize={buffer.byteLength}
        onDownload={() => triggerDownload(result.outputBuffer, `repaired-${file.name}`)}
        onReset={handleReset}
        successMessage="Corrupt document structure successfully rebuilt and sanitized."
        customDetails={[
          { label: 'Recovered Pages', value: result.recoveredPages },
          { label: 'Status', value: 'Repaired & Linearized' }
        ]}
      />
    );
  }

  return (
    <div className="max-w-2xl mx-auto bg-white border border-[#dde1f0] rounded-xl p-6 sm:p-8 shadow-2xs space-y-6 font-sans">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
          <Wrench className="w-6 h-6" />
        </div>
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-[#101936] truncate">
            {file.name}
          </h3>
          <p className="text-xs text-[#56608a]">Ready for diagnostic scan & structure repair</p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[#f6f7fb] border border-[#dde1f0] space-y-2.5 text-xs text-[#56608a]">
        <div className="flex items-center gap-2 text-[#101936] font-semibold">
          <AlertTriangle className="w-4 h-4 text-amber-600" />
          <span>Diagnostic Checklist</span>
        </div>
        <p>• Scans document stream markers for intact page objects</p>
        <p>• Reconstructs broken cross-reference (xref) indices</p>
        <p>• Strips unreferenced circular objects and corrupted trailers</p>
        <p>• Exports clean, sanitized PDF conforming to standard viewers</p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      )}

      <div className="flex gap-3">
        <button
          onClick={handleRepair}
          className="flex-1 h-11 bg-[#101936] hover:bg-[#2f4bff] text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
        >
          <Wrench className="w-4 h-4" />
          <span>Run Repair & Recover Pages</span>
        </button>
        <button
          onClick={handleReset}
          className="px-4 h-11 border border-[#dde1f0] rounded-lg text-xs font-medium text-[#101936] hover:bg-[#f6f7fb] cursor-pointer transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
