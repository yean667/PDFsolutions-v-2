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

  const dragCounterRef = useRef(0);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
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
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`group relative border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center cursor-pointer transition-all duration-200 ease-out select-none outline-none focus-visible:ring-2 focus-visible:ring-[#6756D9]/40 ${
          isDragging
            ? 'border-[#6756D9] bg-[#EAE5FF]/75 scale-[1.008] shadow-[0_12px_30px_-8px_rgba(103,86,217,0.18)] ring-4 ring-[#6756D9]/10'
            : 'border-[#E5E1F0] bg-white hover:border-[#6756D9]/60 hover:bg-[#F5F3FF]/85 hover:shadow-[0_8px_24px_-6px_rgba(103,86,217,0.10)] active:scale-[0.996]'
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
          className={`relative w-12 h-12 mx-auto rounded-2xl bg-[#EAE5FF] border border-[#6756D9]/20 flex items-center justify-center text-[#6756D9] mb-4 shadow-2xs transition-all duration-200 ease-out ${
            isDragging
              ? 'scale-110 -translate-y-1 bg-[#6756D9] text-white shadow-md shadow-[#6756D9]/25'
              : 'group-hover:scale-105 group-hover:-translate-y-0.5 group-hover:bg-[#E2DCFF]'
          }`}
        >
          <Upload
            className={`w-5 h-5 transition-colors duration-200 ${
              isDragging
                ? 'text-white animate-upload-float'
                : 'text-[#6756D9]'
            }`}
            strokeWidth={2}
          />
        </div>

        {/* Primary Call to Action Button */}
        <div className="inline-flex items-center justify-center h-10 px-5 bg-[#6756D9] group-hover:bg-[#5544C5] group-hover:-translate-y-0.5 group-active:translate-y-0 group-active:scale-[0.98] text-white font-medium text-sm rounded-xl mb-2 transition-all duration-180 shadow-xs group-hover:shadow-md group-hover:shadow-[#6756D9]/25">
          {isDragging ? 'Drop file to upload' : label}
        </div>

        <p className="text-xs text-[#69677D] font-normal transition-colors group-hover:text-[#242239]">
          {isDragging ? 'Release mouse button to load into browser memory' : sublabel}
        </p>

        {helperText && (
          <p className="text-[11px] text-[#89869C] mt-3 font-normal">
            {helperText}
          </p>
        )}
      </div>
    </div>
  );
}
