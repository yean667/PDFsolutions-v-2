import React, { useState, useRef } from 'react';
import { Upload, AlertCircle } from 'lucide-react';

interface FileDropzoneProps {
  onFilesSelected: (files: File[]) => void;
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
  helperText = 'Client-side processing · No files leave your device'
}: FileDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const validateAndEmit = (fileList: FileList | File[]) => {
    setErrorMessage(null);
    const filesArray = Array.from(fileList);
    if (filesArray.length === 0) return;

    // Check size limit
    const maxSizeBytes = maxSizeMB * 1024 * 1024;
    const oversized = filesArray.find((f) => f.size > maxSizeBytes);
    if (oversized) {
      setErrorMessage(`"${oversized.name}" exceeds the maximum allowed file size of ${maxSizeMB}MB.`);
      return;
    }

    onFilesSelected(filesArray);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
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

  return (
    <div className="w-full">
      {errorMessage && (
        <div className="mb-4 p-3.5 rounded-lg bg-red-50 border border-red-200 text-[#D64545] text-xs sm:text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#D64545]" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-xl p-8 sm:p-12 text-center cursor-pointer transition-all duration-150 select-none ${
          isDragging
            ? 'border-[#3867C8] bg-[#EDF3FF] shadow-sm'
            : 'border-[#DFE2DF] bg-white hover:border-[#3867C8]/50 hover:bg-[#E8EDF5] hover:shadow-2xs'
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
        <div className="w-12 h-12 mx-auto rounded-xl bg-[#EDF3FF] border border-[#3867C8]/15 flex items-center justify-center text-[#3867C8] mb-4 shadow-2xs">
          <Upload className="w-5 h-5 text-[#3867C8]" strokeWidth={2} />
        </div>

        {/* Primary Call to Action Button */}
        <div className="inline-flex items-center justify-center h-10 px-5 bg-[#3867C8] hover:bg-[#2E57AD] text-white font-medium text-sm rounded-lg mb-2 transition-colors duration-150 shadow-xs">
          {label}
        </div>

        <p className="text-xs text-[#667085] font-normal">
          {sublabel}
        </p>

        {helperText && (
          <p className="text-[11px] text-[#98A2B3] mt-3 font-normal">
            {helperText}
          </p>
        )}
      </div>
    </div>
  );
}
