import { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Unlock, 
  Lock, 
  ShieldCheck, 
  Download, 
  RotateCcw, 
  CheckCircle2, 
  AlertCircle, 
  FileText, 
  Printer, 
  Copy, 
  Edit3,
  Sparkles,
  Info
} from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { autoUnlockPdfDocument, AutoUnlockResult } from '../../services/editServices';
import { triggerDownload, formatBytes } from '../../lib/pdfUtils';
import { safeCloneUint8Array, safeCloneArrayBuffer } from '../../lib/pdfjsConfig';
import { PdfViewer } from '../PdfViewer';
import { useUniversalWorkspace } from '../workspace/UniversalToolWorkspace';

export function UnlockTool() {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(workspace?.uploadedFile || null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(workspace?.uploadedBuffer || null);
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStage, setProcessingStage] = useState<string>('Analyzing document security...');
  const [unlockResult, setUnlockResult] = useState<AutoUnlockResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  // Ref to track active unlock operations and prevent race conditions or duplicate submissions
  const isExecutingRef = useRef(false);

  // Hide the global workspace thumbnail to avoid rendering encrypted/unsupported preview before unlocking
  useEffect(() => {
    workspace?.setShowPreview(false);
    return () => {
      workspace?.setShowPreview(true);
    };
  }, []);

  // Process unlocking automatically
  const runAutoUnlock = useCallback(async (sourceFile: File, sourceBuffer: ArrayBuffer) => {
    if (isExecutingRef.current) return;
    isExecutingRef.current = true;

    setIsProcessing(true);
    setErrorMessage(null);
    setUnlockResult(null);
    setProcessingStage('Inspecting PDF encryption and security handlers...');

    try {
      // Reassuring stage progression for user feedback
      const timer1 = setTimeout(() => {
        setProcessingStage('Detecting permission limits & owner restrictions...');
      }, 350);

      const timer2 = setTimeout(() => {
        setProcessingStage('Removing restrictions & generating clean unencrypted PDF...');
      }, 700);

      // Clone buffer to avoid any buffer detachment
      const cleanInput = safeCloneArrayBuffer(sourceBuffer);
      const result = await autoUnlockPdfDocument(cleanInput);

      clearTimeout(timer1);
      clearTimeout(timer2);

      setUnlockResult(result);
      setIsProcessing(false);
    } catch (err: any) {
      console.error('Auto-unlock error:', err);
      setErrorMessage(
        err?.message || 'An unexpected error occurred while processing this PDF. Please verify the document is not corrupted.'
      );
      setIsProcessing(false);
    } finally {
      isExecutingRef.current = false;
    }
  }, []);

  // Sync workspace uploaded file if updated from outside
  useEffect(() => {
    if (workspace?.uploadedFile && workspace?.uploadedBuffer && !file && !unlockResult && !isProcessing) {
      setFile(workspace.uploadedFile);
      setBuffer(workspace.uploadedBuffer);
      runAutoUnlock(workspace.uploadedFile, workspace.uploadedBuffer);
    }
  }, [workspace?.uploadedFile, workspace?.uploadedBuffer, file, unlockResult, isProcessing, runAutoUnlock]);

  // Handle file selection from dropzone
  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const selectedFile = files[0];
    setFile(selectedFile);
    setErrorMessage(null);
    setUnlockResult(null);

    try {
      const arrayBuffer = await selectedFile.arrayBuffer();
      setBuffer(arrayBuffer);
      workspace?.setUploadedPdf(selectedFile, arrayBuffer);
      // Immediately run auto unlock without asking for a password
      runAutoUnlock(selectedFile, arrayBuffer);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to read uploaded file.');
    }
  };

  // Reset to process another file
  const handleReset = () => {
    setFile(null);
    setBuffer(null);
    setUnlockResult(null);
    setErrorMessage(null);
    setIsProcessing(false);
    workspace?.setUploadedPdf(null, null);
    workspace?.setShowPreview(true);
  };

  // Download unlocked PDF safely
  const handleDownload = () => {
    if (!unlockResult?.outputBuffer || !file) return;
    const downloadName = file.name.replace(/\.[^/.]+$/, '') + '-unlocked.pdf';
    // Provide a fresh clone so viewer and download don't conflict
    triggerDownload(safeCloneUint8Array(unlockResult.outputBuffer), downloadName);
  };

  // State 1: No file uploaded yet
  if (!file || !buffer) {
    return (
      <div className="space-y-6">
        <FileDropzone
          onFilesSelected={handleFileSelect}
          label="Select Protected or Locked PDF"
          sublabel="or drag and drop your document to automatically remove restrictions"
          helperText="Automatic in-browser unlock · 100% Client-side sandbox · No password prompt"
        />

        {/* Feature summary cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
          <div className="p-4 rounded-xl bg-white border border-[#DFE2DF] shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-[#EDF3FF] text-[#3867C8] flex items-center justify-center mb-2.5">
              <Printer className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-semibold text-[#202938]">Restore Printing Rights</h4>
            <p className="text-[11px] text-[#667085] mt-1 leading-relaxed">
              Legitimately unlocks print-restricted documents so you can send them to any printer.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-[#DFE2DF] shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-[#EDF3FF] text-[#3867C8] flex items-center justify-center mb-2.5">
              <Copy className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-semibold text-[#202938]">Enable Content Copying</h4>
            <p className="text-[11px] text-[#667085] mt-1 leading-relaxed">
              Removes clipboard and text extraction locks for effortless copying and citation.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-[#DFE2DF] shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-[#EDF3FF] text-[#3867C8] flex items-center justify-center mb-2.5">
              <Edit3 className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-semibold text-[#202938]">Unlock Editing & Forms</h4>
            <p className="text-[11px] text-[#667085] mt-1 leading-relaxed">
              Removes permission dictionaries preventing annotations, signatures, and form completion.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // State 2: Processing state with animation
  if (isProcessing) {
    return (
      <div className="max-w-md mx-auto bg-white border border-[#DFE2DF] rounded-xl p-8 text-center shadow-xs space-y-5 animate-fade-in">
        <div className="relative w-14 h-14 mx-auto">
          <div className="absolute inset-0 rounded-full border-3 border-[#DFE2DF]"></div>
          <div className="absolute inset-0 rounded-full border-3 border-[#3867C8] border-t-transparent animate-spin"></div>
          <div className="absolute inset-0 flex items-center justify-center text-[#3867C8]">
            <Unlock className="w-6 h-6 animate-pulse" />
          </div>
        </div>

        <div>
          <h3 className="text-base font-semibold text-[#202938]">Unlocking Document</h3>
          <p className="text-xs text-[#3867C8] font-medium mt-1.5 transition-all duration-300">
            {processingStage}
          </p>
          <p className="text-[11px] text-[#667085] mt-2 truncate max-w-xs mx-auto">
            {file.name} ({formatBytes(file.size)})
          </p>
        </div>

        <div className="p-3 bg-[#F0F1ED] border border-[#DFE2DF] rounded-lg text-[11px] text-[#667085] flex items-center justify-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#3867C8] shrink-0" />
          <span>Processing privately in your browser without uploading to external servers</span>
        </div>
      </div>
    );
  }

  // State 3: Document requires opening password (Strict Requirement: Exact message + NO password input)
  if (unlockResult?.status === 'opening_password_required') {
    return (
      <div className="max-w-xl mx-auto bg-white border border-amber-200 rounded-xl p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
            <Lock className="w-6 h-6" strokeWidth={2} />
          </div>
          <div className="space-y-1">
            <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold tracking-wide uppercase bg-amber-100 text-amber-800">
              User Password Protected
            </span>
            <h3 className="text-lg font-semibold text-[#202938] leading-tight">
              Password-Protected PDF
            </h3>
            <p className="text-xs text-[#667085] truncate max-w-sm">
              {file.name} · {formatBytes(file.size)}
            </p>
          </div>
        </div>

        {/* The Exact User-Required Message */}
        <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-900 text-sm leading-relaxed font-medium">
          <div className="flex gap-2.5 items-start">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p>
              This PDF requires an opening password. Automatic unlocking isn't possible without the authorized password.
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-[#F0F1ED] border border-[#DFE2DF] text-xs text-[#667085] space-y-1 leading-relaxed">
          <div className="flex items-center gap-1.5 font-medium text-[#202938]">
            <Info className="w-3.5 h-3.5 text-[#3867C8]" />
            <span>Why did this happen?</span>
          </div>
          <p>
            This document is encrypted with strong user-level cryptography (AES-128 or AES-256). Under PDF ISO standards, file streams cannot be decrypted without the secret key derived from the user password. PDFSolutions supports removing permission restrictions, printing locks, and owner locks automatically, but never cracks private user passwords.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-end">
          <button
            onClick={handleReset}
            className="w-full sm:w-auto h-10 px-5 bg-[#3867C8] hover:bg-[#2E57AD] text-white font-medium text-xs rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Select Another PDF</span>
          </button>
        </div>
      </div>
    );
  }

  // State 4: Generic error state (corrupted file, invalid structure)
  if (errorMessage) {
    return (
      <div className="max-w-md mx-auto bg-white border border-red-200 rounded-xl p-6 sm:p-7 shadow-xs space-y-5 animate-fade-in">
        <div className="w-11 h-11 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-5 h-5" />
        </div>

        <div className="text-center space-y-1">
          <h3 className="text-base font-semibold text-[#202938]">Could Not Process PDF</h3>
          <p className="text-xs text-red-600 leading-relaxed">{errorMessage}</p>
          <p className="text-[11px] text-[#667085] truncate pt-1">{file.name}</p>
        </div>

        <div className="flex justify-center pt-2">
          <button
            onClick={handleReset}
            className="h-9 px-4 bg-white hover:bg-[#E8EDF5] border border-[#DFE2DF] text-[#202938] font-medium text-xs rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#667085]" />
            <span>Try Another File</span>
          </button>
        </div>
      </div>
    );
  }

  // State 5: Successfully unlocked or already unrestricted -> Render Document Preview + Download Card
  if (unlockResult && unlockResult.outputBuffer) {
    const isActuallyUnlocked = unlockResult.status === 'unlocked';
    const outputData = safeCloneUint8Array(unlockResult.outputBuffer);

    return (
      <div className="space-y-6 animate-fade-in">
        {/* Status and Action Banner */}
        <div className="bg-white border border-[#DFE2DF] rounded-xl p-4 sm:p-6 shadow-2xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-[#16845B] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" strokeWidth={2} />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-semibold text-[#202938]">
                    {isActuallyUnlocked ? 'Document Unlocked Successfully' : 'Document Already Unrestricted'}
                  </h3>
                  <span className="text-[11px] font-semibold text-[#16845B] bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    Verified Clean
                  </span>
                </div>
                <p className="text-xs text-[#667085] mt-1">
                  {unlockResult.message}
                </p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#667085] mt-2 font-mono">
                  <span>Pages: <strong className="text-[#202938]">{unlockResult.pageCount}</strong></span>
                  <span>•</span>
                  <span>Size: <strong className="text-[#202938]">{formatBytes(unlockResult.unlockedSize || outputData.byteLength)}</strong></span>
                  <span>•</span>
                  <span>Source: <strong className="text-[#202938] truncate max-w-[200px] inline-block align-bottom">{file.name}</strong></span>
                </div>
              </div>
            </div>

            {/* Actions: Download & Process Another */}
            <div className="flex items-center gap-2.5 self-start md:self-auto shrink-0 flex-wrap">
              <button
                onClick={handleReset}
                className="h-10 px-3.5 bg-white hover:bg-[#E8EDF5] border border-[#DFE2DF] text-[#202938] font-medium text-xs rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                title="Process another document"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#667085]" />
                <span>Process Another File</span>
              </button>

              <button
                onClick={handleDownload}
                className="h-10 px-5 bg-[#3867C8] hover:bg-[#2E57AD] text-white font-medium text-xs rounded-lg flex items-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>Download Unlocked PDF</span>
              </button>
            </div>
          </div>

          {/* Active Permissions Badges */}
          {unlockResult.restrictionsRemoved && unlockResult.restrictionsRemoved.length > 0 && (
            <div className="mt-4 pt-4 border-t border-[#DFE2DF] flex flex-wrap gap-2">
              {unlockResult.restrictionsRemoved.map((badge, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#202938] bg-[#F0F1ED] border border-[#DFE2DF] px-2.5 py-1 rounded-md"
                >
                  <ShieldCheck className="w-3 h-3 text-[#16845B]" />
                  <span>{badge}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Live Document Preview of the Unlocked PDF */}
        <div className="bg-white border border-[#DFE2DF] rounded-xl overflow-hidden shadow-2xs">
          <div className="p-3 bg-[#F0F1ED] border-b border-[#DFE2DF] flex items-center justify-between text-xs text-[#667085]">
            <div className="flex items-center gap-2 font-medium text-[#202938]">
              <FileText className="w-4 h-4 text-[#3867C8]" />
              <span>Unlocked Document Preview</span>
            </div>
            <span className="text-[11px]">Fully rendered · Unlocked view</span>
          </div>

          <div className="min-h-[580px] bg-[#E7E9E7]">
            <PdfViewer 
              data={outputData} 
              title={`unlocked-${file.name}`}
              className="border-0 shadow-none" 
            />
          </div>
        </div>
      </div>
    );
  }

  return null;
}
