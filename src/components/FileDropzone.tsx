import React, { useState, useRef } from 'react';
import { Upload } from 'lucide-react';
import { FileUploadProgress, ErrorStateAnimation } from './ui/LoadingAnimations';
import { validateFileList } from '../lib/fileValidation';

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

    // Strict client-side validation: MIME, magic-bytes, file size & batch limits
    const validation = await validateFileList(filesArray, accept, maxSizeMB);
    if (!validation.valid) {
      setErrorMessage(validation.error || 'Invalid file selected.');
      if (inputRef.current) {
        inputRef.current.value = '';
      }
      return;
    }

    const verifiedFiles = validation.validFiles;
    const primaryFile = verifiedFiles[0];
    const totalBytes = verifiedFiles.reduce((sum, f) => sum + f.size, 0);

    // Show smooth file upload progress state while loading into browser memory
    setUploadingFile({
      name:
        verifiedFiles.length > 1
          ? `${primaryFile.name} (+${verifiedFiles.length - 1} more)`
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
      await onFilesSelected(verifiedFiles);
    } catch (err: any) {
      setErrorMessage(err?.message || 'An error occurred while loading the file.');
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
        className={`group relative border-2 border-dashed rounded-[20px] p-8 sm:p-11 text-center cursor-pointer transition-all duration-200 ease-out select-none outline-none focus-visible:ring-2 focus-visible:ring-[#2f4bff]/40 ${
          isDragging
            ? 'border-[#2f4bff] bg-white scale-[1.015] shadow-[0_20px_50px_-20px_rgba(47,75,255,0.35)]'
            : 'border-[#dde1f0] bg-white hover:border-[#2f4bff] hover:shadow-[0_20px_50px_-20px_rgba(16,25,54,0.12)] active:scale-[0.997]'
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

        {/* Upload Icon Container */}
        <div
          className={`relative w-12 h-12 mx-auto rounded-[12px] border flex items-center justify-center mb-4 transition-all duration-200 ease-out ${
            isDragging
              ? 'scale-110 -translate-y-1 bg-[#ffd84d] border-[#ffd84d] text-[#101936]'
              : 'bg-[#f6f7fb] border-[#dde1f0] text-[#101936] group-hover:bg-[#ffd84d] group-hover:border-[#ffd84d]'
          }`}
        >
          <Upload
            className={`w-5 h-5 transition-colors duration-200 text-[#101936] ${
              isDragging ? 'animate-upload-float' : ''
            }`}
            strokeWidth={2}
          />
        </div>

        {/* Primary Call to Action Button */}
        <div className="btn-pill mb-2.5">
          {isDragging ? 'Drop file to upload' : label}
        </div>

        <p className="text-[14px] text-[#56608a] font-normal transition-colors group-hover:text-[#101936]">
          {isDragging ? 'Release mouse button to load into browser memory' : sublabel}
        </p>

        {helperText && (
          <p className="text-xs text-[#56608a]/80 mt-3 font-normal">
            {helperText}
          </p>
        )}
      </div>
    </div>
  );
}
