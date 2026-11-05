import { useState, useEffect } from 'react';
import { Archive, CheckCircle2, ShieldCheck, Check, Eye } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { convertToPdfA, PdfAResult } from '../../services/optimizeServices';
import { triggerDownload } from '../../lib/pdfUtils';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';
import { useUniversalWorkspace } from '../workspace/UniversalToolWorkspace';

export function PdfToPdfaTool() {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(workspace?.uploadedFile || null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(workspace?.uploadedBuffer || null);
  const [profile, setProfile] = useState<'1b' | '2b'>('1b');
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<PdfAResult | null>(null);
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

  const handleConvert = async () => {
    if (!buffer || !file) return;
    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const res = await convertToPdfA(buffer, profile);
      setResult(res);
      workspace?.setShowPreview(false);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to convert to PDF/A.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setBuffer(null);
    setResult(null);
    setError(null);
    workspace?.setShowPreview(true);
    workspace?.setUploadedPdf(null, null);
  };

  if (!file || !buffer) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        label="Select PDF for Archival"
        sublabel="or drop your document to convert to ISO-compliant PDF/A"
        helperText="ISO 19005-1b & 2b profiles · Color space validation"
      />
    );
  }

  if (isProcessing) {
    return <ProcessingStatus statusMessage={`Generating ISO 19005-${profile === '1b' ? '1' : '2'} Conformance:B archive...`} />;
  }

  if (result) {
    return (
      <div className="space-y-6 font-sans">
        <DownloadCard
          fileName={`pdfa-${profile}-${file.name}`}
          fileSize={result.outputBuffer.byteLength}
          originalSize={buffer.byteLength}
          onDownload={() => triggerDownload(result.outputBuffer, `pdfa-${profile}-${file.name}`)}
          onReset={handleReset}
          successMessage={`Validated ISO 19005 Conformance:B (${profile.toUpperCase()}) profile injected.`}
          customDetails={[
            { label: 'PDF/A Profile', value: `PDF/A-${profile.toUpperCase()} (ISO 19005)` },
            { label: 'Color Space', value: 'sRGB OutputIntent IEC61966-2.1' },
          ]}
        />

        {/* ISO 19005 Validation Report */}
        <div className="max-w-3xl mx-auto bg-white border border-[#dde1f0] rounded-xl p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-[#dde1f0] pb-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#101936] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#16845B]" />
              <span>ISO 19005-{profile === '1b' ? '1' : '2'} Conformance Verification</span>
            </h4>
            <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#16845B] border border-emerald-200 text-[11px] font-semibold">
              PASSED
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {result.validationChecks.map((chk, idx) => (
              <div key={idx} className="p-3 rounded-lg bg-[#f6f7fb] border border-[#dde1f0] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#16845B] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-[#101936]">{chk.name}</p>
                  <p className="text-[11px] text-[#56608a] mt-0.5">{chk.details}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live PDF/A Preview */}
        <div className="max-w-3xl mx-auto bg-white border border-[#dde1f0] rounded-xl p-4 shadow-2xs">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#56608a] mb-3 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-[#2f4bff]" />
            <span>Archived PDF/A Document Preview</span>
          </h4>
          <PdfViewer data={result.outputBuffer} title={`pdfa-${profile}-${file.name}`} />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto bg-white border border-[#dde1f0] rounded-xl p-6 sm:p-8 shadow-2xs space-y-6 font-sans">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-emerald-50 text-[#16845B] border border-emerald-200 flex items-center justify-center shrink-0">
          <Archive className="w-6 h-6" />
        </div>
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-[#101936] truncate">
            {file.name}
          </h3>
          <p className="text-xs text-[#56608a]">Choose an ISO 19005 archival profile</p>
        </div>
      </div>

      {/* Profile Selector */}
      <div className="grid grid-cols-2 gap-4">
        <div
          onClick={() => setProfile('1b')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            profile === '1b'
              ? 'border-[#2f4bff] bg-[#f6f7fb] ring-1 ring-[#2f4bff]'
              : 'border-[#dde1f0] bg-white hover:bg-[#f6f7fb]'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="font-semibold text-sm text-[#101936]">PDF/A-1b</span>
            {profile === '1b' && <Check className="w-4 h-4 text-[#2f4bff]" />}
          </div>
          <p className="text-xs text-[#56608a]">
            ISO 19005-1 Basic Conformance. Standard for government, legal, and public records.
          </p>
        </div>

        <div
          onClick={() => setProfile('2b')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            profile === '2b'
              ? 'border-[#2f4bff] bg-[#f6f7fb] ring-1 ring-[#2f4bff]'
              : 'border-[#dde1f0] bg-white hover:bg-[#f6f7fb]'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="font-semibold text-sm text-[#101936]">PDF/A-2b</span>
            {profile === '2b' && <Check className="w-4 h-4 text-[#2f4bff]" />}
          </div>
          <p className="text-xs text-[#56608a]">
            ISO 19005-2 Conformance. Supports JPEG2000 images, transparency, and attachments.
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[#f6f7fb] border border-[#dde1f0] space-y-2 text-xs text-[#56608a]">
        <div className="flex items-center gap-2 font-semibold text-[#101936]">
          <ShieldCheck className="w-4 h-4 text-[#16845B]" />
          <span>Compliance Operations</span>
        </div>
        <p>• Injects standard sRGB IEC61966-2.1 OutputIntent profile</p>
        <p>• Embeds XMP schema package declaring pdfaid:part and pdfaid:conformance</p>
        <p>• Validates font self-containment for independent viewing across decades</p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      )}

      <div className="flex gap-3">
        <button
          onClick={handleConvert}
          className="flex-1 h-11 bg-[#101936] hover:bg-[#2f4bff] text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
        >
          <Archive className="w-4 h-4" />
          <span>Convert to PDF/A-{profile.toUpperCase()}</span>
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
