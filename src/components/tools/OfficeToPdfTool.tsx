import { useState } from 'react';
import { FileInput, Tv, FileSpreadsheet, Download, RotateCcw, FileCheck, Check } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { convertWordToPdf, convertPowerPointToPdf, convertExcelToPdf } from '../../services/convertServices';
import { triggerDownload } from '../../lib/pdfUtils';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';

interface OfficeToPdfToolProps {
  sourceType: 'word' | 'powerpoint' | 'excel';
}

export function OfficeToPdfTool({ sourceType }: OfficeToPdfToolProps) {
  const [file, setFile] = useState<File | null>(null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(null);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  const config = {
    word: {
      name: 'Word to PDF',
      accept: '.docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      desc: 'Convert Word DOCX documents into clean, standardized PDF files',
      icon: FileInput,
      defaultOrientation: 'portrait' as const,
    },
    powerpoint: {
      name: 'PowerPoint to PDF',
      accept: '.pptx,.ppt,application/vnd.openxmlformats-officedocument.presentationml.presentation',
      desc: 'Convert PowerPoint presentations into widescreen PDF slides',
      icon: Tv,
      defaultOrientation: 'landscape' as const,
    },
    excel: {
      name: 'Excel to PDF',
      accept: '.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      desc: 'Convert Excel spreadsheets into cleanly structured PDF tables',
      icon: FileSpreadsheet,
      defaultOrientation: 'landscape' as const,
    },
  }[sourceType];

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const f = files[0];
    setFile(f);
    setOrientation(config.defaultOrientation);
    try {
      const b = await f.arrayBuffer();
      setBuffer(b);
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
      let out: Uint8Array;
      if (sourceType === 'word') {
        out = await convertWordToPdf(buffer);
      } else if (sourceType === 'powerpoint') {
        out = await convertPowerPointToPdf(buffer);
      } else {
        out = await convertExcelToPdf(buffer, orientation);
      }
      setOutputBuffer(out);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || `Failed to convert document to PDF.`);
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setBuffer(null);
    setOutputBuffer(null);
    setError(null);
  };

  if (!file || !buffer) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        accept={config.accept}
        label={`Select ${config.name.split(' ')[0]} File`}
        sublabel={config.desc}
        helperText="DOCX, PPTX, XLSX · 100% private in-browser conversion"
      />
    );
  }

  if (isProcessing) {
    return <ProcessingStatus statusMessage={`Converting ${file.name} to PDF...`} />;
  }

  if (outputBuffer) {
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    return (
      <DownloadCard
        fileName={`${baseName}.pdf`}
        fileSize={outputBuffer.byteLength}
        originalSize={buffer.byteLength}
        onDownload={() => triggerDownload(outputBuffer, `${baseName}.pdf`)}
        onReset={handleReset}
        downloadLabel="Download Converted PDF"
        fileExtension="PDF"
        customDetails={[
          { label: 'Source File', value: file.name },
          { label: 'Orientation', value: orientation === 'portrait' ? 'Portrait (A4)' : 'Landscape (16:9)' },
        ]}
      />
    );
  }

  const IconComp = config.icon;

  return (
    <div className="max-w-2xl mx-auto bg-white border border-[#DFE2DF] rounded-xl p-6 sm:p-8 shadow-2xs space-y-6 font-sans">
      <div className="flex items-center gap-4">
        <div className="w-11 h-11 rounded-xl bg-[#EDF3FF] border border-[#3867C8]/20 text-[#3867C8] flex items-center justify-center shrink-0">
          <IconComp className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-[#202938] truncate">
            {file.name}
          </h3>
          <p className="text-xs text-[#667085]">Ready for conversion into standard PDF</p>
        </div>
      </div>

      {sourceType === 'excel' && (
        <div>
          <label className="text-xs font-semibold text-[#202938] block mb-2">
            Page Orientation
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setOrientation('landscape')}
              className={`p-3 rounded-lg border text-xs font-medium flex items-center justify-center gap-2 cursor-pointer transition-all ${
                orientation === 'landscape'
                  ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                  : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
              }`}
            >
              Landscape (Best for tables)
            </button>
            <button
              type="button"
              onClick={() => setOrientation('portrait')}
              className={`p-3 rounded-lg border text-xs font-medium flex items-center justify-center gap-2 cursor-pointer transition-all ${
                orientation === 'portrait'
                  ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                  : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
              }`}
            >
              Portrait (Standard)
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      )}

      <div className="flex gap-3">
        <button
          onClick={handleConvert}
          className="flex-1 h-11 bg-[#3867C8] hover:bg-[#2E57AD] text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
        >
          <Download className="w-4 h-4" />
          <span>Convert to PDF</span>
        </button>
        <button
          onClick={handleReset}
          className="px-4 h-11 border border-[#DFE2DF] rounded-lg text-xs font-medium text-[#202938] hover:bg-[#E8EDF5] cursor-pointer transition-colors"
        >
          Change File
        </button>
      </div>
    </div>
  );
}
