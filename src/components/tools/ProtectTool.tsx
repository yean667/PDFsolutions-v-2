import { useState, useEffect } from 'react';
import { Lock, Eye, EyeOff, ShieldCheck, Download, Check } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { protectPdfDocument } from '../../services/editServices';
import { triggerDownload } from '../../lib/pdfUtils';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';
import { useUniversalWorkspace } from '../workspace/UniversalToolWorkspace';

export function ProtectTool() {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(workspace?.uploadedFile || null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(workspace?.uploadedBuffer || null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [allowPrinting, setAllowPrinting] = useState(true);
  const [allowCopying, setAllowCopying] = useState(false);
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

  const getPasswordStrength = () => {
    if (!password) return null;
    if (password.length < 6) return { label: 'Weak', color: 'text-red-600', bg: 'bg-red-500', width: 'w-1/4' };
    if (password.length < 10) return { label: 'Moderate', color: 'text-amber-600', bg: 'bg-amber-500', width: 'w-2/4' };
    return { label: 'Strong', color: 'text-emerald-600', bg: 'bg-emerald-500', width: 'w-full' };
  };

  const handleProtect = async () => {
    if (!buffer || !file) return;
    if (!password) {
      setError('Please enter an opening password.');
      return;
    }
    if (password.length < 4) {
      setError('Password must be at least 4 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please verify your entries.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const out = await protectPdfDocument(buffer, password, {
        allowPrinting,
        allowCopying,
      });
      setOutputBuffer(out);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to encrypt PDF document.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setBuffer(null);
    setPassword('');
    setConfirmPassword('');
    setOutputBuffer(null);
    setError(null);
    workspace?.setUploadedPdf(null, null);
  };

  if (!file || !buffer) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        label="Select PDF to Protect"
        sublabel="or drop your document to encrypt with custom access credentials"
        helperText="Standard encryption · Client-side processing"
      />
    );
  }

  if (isProcessing) {
    return <ProcessingStatus statusMessage="Encrypting document and setting permission security..." />;
  }

  if (outputBuffer) {
    return (
      <DownloadCard
        fileName={`protected-${file.name}`}
        fileSize={outputBuffer.byteLength}
        originalSize={buffer.byteLength}
        onDownload={() => triggerDownload(outputBuffer, `protected-${file.name}`)}
        onReset={handleReset}
        downloadLabel="Download Protected PDF"
        successMessage="Your PDF is now encrypted with your password."
        customDetails={[
          { label: 'Security', value: 'Password Encrypted' },
          { label: 'Print Allowed', value: allowPrinting ? 'Yes' : 'No' },
          { label: 'Copy Allowed', value: allowCopying ? 'Yes' : 'No' }
        ]}
      />
    );
  }

  const strength = getPasswordStrength();

  return (
    <div className="max-w-md mx-auto bg-white border border-[#DFE2DF] rounded-xl p-6 sm:p-7 shadow-2xs space-y-5 font-sans">
      <div className="text-center">
        <div className="w-10 h-10 rounded-xl bg-[#F0F1ED] border border-[#DFE2DF] text-[#3867C8] flex items-center justify-center mx-auto mb-3">
          <Lock className="w-4 h-4" />
        </div>
        <h3 className="text-lg font-semibold text-[#202938]">
          Password Protect PDF
        </h3>
        <p className="text-xs text-[#667085] mt-1 truncate px-2">{file.name}</p>
      </div>

      <div className="space-y-3.5">
        <div>
          <label className="text-xs font-semibold text-[#202938] block mb-1">
            Set Opening Password
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password..."
              className="w-full h-10 px-3 bg-[#F0F1ED] border border-[#DFE2DF] rounded-lg text-xs font-medium text-[#202938] outline-none focus:border-[#3867C8] focus:bg-white pr-9 transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#202938] cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {strength && (
            <div className="mt-1.5 flex items-center justify-between text-[11px]">
              <div className="h-1 flex-1 bg-[#E7E9E7] rounded-full overflow-hidden mr-2">
                <div className={`h-full ${strength.bg} ${strength.width} transition-all duration-200`} />
              </div>
              <span className={`font-medium ${strength.color}`}>{strength.label}</span>
            </div>
          )}
        </div>

        <div>
          <label className="text-xs font-semibold text-[#202938] block mb-1">
            Confirm Password
          </label>
          <input
            type={showPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-type password..."
            className="w-full h-10 px-3 bg-[#F0F1ED] border border-[#DFE2DF] rounded-lg text-xs font-medium text-[#202938] outline-none focus:border-[#3867C8] focus:bg-white transition-colors"
          />
        </div>

        {/* Permissions */}
        <div className="pt-2 border-t border-[#DFE2DF] space-y-2">
          <label className="text-xs font-semibold text-[#667085] block">
            Permissions & Access Rules
          </label>
          <div className="space-y-1.5 text-xs text-[#667085]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowPrinting}
                onChange={(e) => setAllowPrinting(e.target.checked)}
                className="rounded accent-[#3867C8]"
              />
              <span className="text-[#202938]">Allow document printing</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowCopying}
                onChange={(e) => setAllowCopying(e.target.checked)}
                className="rounded accent-[#3867C8]"
              />
              <span className="text-[#202938]">Allow copying text and graphics</span>
            </label>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <button
            onClick={handleProtect}
            className="flex-1 h-10 bg-[#3867C8] hover:bg-[#2E57AD] text-white font-medium text-xs rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-xs"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Protect PDF</span>
          </button>
          <button
            onClick={handleReset}
            className="h-10 px-4 bg-white hover:bg-[#E8EDF5] text-[#202938] border border-[#DFE2DF] rounded-lg text-xs font-medium cursor-pointer transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
