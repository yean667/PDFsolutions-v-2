import React, { useState, useRef } from 'react';
import { Upload } from 'lucide-react';
import { FileUploadProgress, ErrorStateAnimation } from './ui/LoadingAnimations';

interface FileDropzoneProps {
  onFilesSelected: (files: File[]) => void | Promise<void>;
  accept?: string;
  multiple?: boolean;
  maxSizeMB?: number;
  label?: string;
  sublabel?: string;
  helperText?: string;
}

export function FileDropzone({
  onFilesSelected,
  accept = '.pdf,application/pdf',
  multiple = false,
  maxSizeMB = 100,
  label = 'Choose PDF file',
  sublabel = 'or drag and drop here',
  helperText = 'Client-side processing · No files leave your device',
}: FileDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState<{
    name: string;
    size: number;
    progress: number;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const validateAndEmit = async (fileList: FileList | File[]) => {
    setErrorMessage(null);
    const filesArray = Array.from(fileList);
    if (filesArray.length === 0) return;

    // Check size limit
    const maxSizeBytes = maxSizeMB * 1024 * 1024;
    const oversized = filesArray.find((f) => f.size > maxSizeBytes);
    if (oversized) {
      setErrorMessage(
        `"${oversized.name}" exceeds the maximum allowed file size of ${maxSizeMB}MB.`
      );
      return;
    }

    const primaryFile = filesArray[0];
    const totalBytes = filesArray.reduce((sum, f) => sum + f.size, 0);

    // Show smooth file upload progress state while loading into browser memory
    setUploadingFile({
      name:
        filesArray.length > 1
          ? `${primaryFile.name} (+${filesArray.length - 1} more)`
          : primaryFile.name,
      size: totalBytes,
      progress: 35,
    });

    try {
      // Allow UI to paint the upload progress feedback before heavy parsing starts
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => {
          setUploadingFile((prev) => (prev ? { ...prev, progress: 85 } : null));
          requestAnimationFrame(() => resolve());
        })
      );
      await onFilesSelected(filesArray);
    } finally {
      setUploadingFile(null);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndEmit(e.dataTransfer.files);
    }
  };

  if (uploadingFile) {
    return (
      <FileUploadProgress
        fileName={uploadingFile.name}
        fileSize={uploadingFile.size}
        progressPercent={uploadingFile.progress}
        statusLabel="Loading file into local sandbox..."
      />
    );
  }

  return (
    <div className="w-full animate-fade-in">
      {errorMessage && (
        <ErrorStateAnimation
          title="Upload Validation Notice"
          message={errorMessage}
          onDismiss={() => setErrorMessage(null)}
          className="mb-4"
        />
      )}

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`group relative border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center cursor-pointer transition-all duration-200 select-none ${
          isDragging
            ? 'border-[#6756D9] bg-[#EAE5FF]/70 scale-[1.005] shadow-sm'
            : 'border-[#E5E1F0] bg-white hover:border-[#6756D9]/55 hover:bg-[#F5F3FF]/70 hover:shadow-xs'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={(e) => e.target.files && validateAndEmit(e.target.files)}
          className="hidden"
        />

        {/* Refined Upload Icon Container */}
        <div
          className={`w-12 h-12 mx-auto rounded-2xl bg-[#EAE5FF] border border-[#6756D9]/20 flex items-center justify-center text-[#6756D9] mb-4 shadow-2xs transition-transform duration-200 ${
            isDragging ? 'scale-110 -translate-y-0.5' : 'group-hover:scale-105'
          }`}
        >
          <Upload className="w-5 h-5 text-[#6756D9]" strokeWidth={2} />
        </div>

        {/* Primary Call to Action Button */}
        <div className="inline-flex items-center justify-center h-10 px-5 bg-[#6756D9] group-hover:bg-[#5544C5] group-active:scale-[0.98] text-white font-medium text-sm rounded-xl mb-2 transition-all duration-150 shadow-xs">
          {label}
        </div>

        <p className="text-xs text-[#69677D] font-normal">{sublabel}</p>

        {helperText && (
          <p className="text-[11px] text-[#89869C] mt-3 font-normal">
            {helperText}
          </p>
        )}
      </div>
    </div>
  );
}
