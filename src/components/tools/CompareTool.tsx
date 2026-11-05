import { useState } from 'react';
import { SplitSquareVertical, FileText, ArrowRight } from 'lucide-react';
import { comparePdfDocuments, CompareResult } from '../../services/advancedServices';
import { PdfViewer } from '../PdfViewer';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { validateUploadedFile } from '../../lib/fileValidation';

export function CompareTool() {
  const [fileA, setFileA] = useState<File | null>(null);
  const [fileB, setFileB] = useState<File | null>(null);
  const [bufferA, setBufferA] = useState<ArrayBuffer | null>(null);
  const [bufferB, setBufferB] = useState<ArrayBuffer | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [compareResult, setCompareResult] = useState<CompareResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSelectA = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const f = e.target.files[0];
      const validation = await validateUploadedFile(f, '.pdf,application/pdf', 100);
      if (!validation.valid) {
        setError(validation.error || 'Please select a valid PDF file for Document A.');
        e.target.value = '';
        return;
      }
      try {
        setFileA(f);
        const b = await f.arrayBuffer();
        setBufferA(b);
        setError(null);
      } catch (err: any) {
        setError(err?.message || 'Failed to read Document A.');
      } finally {
        e.target.value = '';
      }
    }
  };

  const handleSelectB = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const f = e.target.files[0];
      const validation = await validateUploadedFile(f, '.pdf,application/pdf', 100);
      if (!validation.valid) {
        setError(validation.error || 'Please select a valid PDF file for Document B.');
        e.target.value = '';
        return;
      }
      try {
        setFileB(f);
        const b = await f.arrayBuffer();
        setBufferB(b);
        setError(null);
      } catch (err: any) {
        setError(err?.message || 'Failed to read Document B.');
      } finally {
        e.target.value = '';
      }
    }
  };

  const handleRunCompare = async () => {
    if (!bufferA || !bufferB || !fileA || !fileB) {
      setError('Please upload both Document A and Document B to compare.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      await new Promise((r) => setTimeout(r, 450));
      const res = await comparePdfDocuments(bufferA, bufferB, fileA.name, fileB.name);
      setCompareResult(res);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to compare documents.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFileA(null);
    setFileB(null);
    setBufferA(null);
    setBufferB(null);
    setCompareResult(null);
    setError(null);
  };

  if (isProcessing) {
    return <ProcessingStatus statusMessage="Analyzing and calculating word-level differences between documents..." />;
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Upload Zone for Two Documents */}
      {!compareResult ? (
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Document A (Original) */}
            <div className="bg-white border-2 border-dashed border-[#dde1f0] rounded-xl p-8 text-center shadow-2xs hover:border-[#2f4bff]/50 transition-colors">
              <div className="w-12 h-12 rounded-xl bg-[#f6f7fb] text-[#2f4bff] flex items-center justify-center mx-auto mb-4 border border-[#2f4bff]/20">
                <FileText className="w-6 h-6" />
              </div>
              <h3 className="font-semibold text-sm text-[#101936] mb-1">
                Document A (Original)
              </h3>
              <p className="text-xs text-[#56608a] mb-4 truncate px-2">
                {fileA ? fileA.name : 'Select the base document'}
              </p>
              <label className="inline-block px-4 py-2 bg-[#f6f7fb] hover:bg-[#2f4bff] text-[#2f4bff] hover:text-white text-xs font-medium rounded-lg cursor-pointer transition-colors shadow-2xs">
                <span>{fileA ? 'Change Document A' : 'Choose Document A'}</span>
                <input type="file" accept=".pdf,application/pdf" onChange={handleSelectA} className="hidden" />
              </label>
            </div>

            {/* Document B (Modified) */}
            <div className="bg-white border-2 border-dashed border-[#dde1f0] rounded-xl p-8 text-center shadow-2xs hover:border-[#2f4bff]/50 transition-colors">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-[#16845B] flex items-center justify-center mx-auto mb-4 border border-emerald-200">
                <FileText className="w-6 h-6" />
              </div>
              <h3 className="font-semibold text-sm text-[#101936] mb-1">
                Document B (Modified)
              </h3>
              <p className="text-xs text-[#56608a] mb-4 truncate px-2">
                {fileB ? fileB.name : 'Select the modified revision'}
              </p>
              <label className="inline-block px-4 py-2 bg-emerald-50 hover:bg-[#16845B] text-[#16845B] hover:text-white text-xs font-medium rounded-lg cursor-pointer transition-colors shadow-2xs">
                <span>{fileB ? 'Change Document B' : 'Choose Document B'}</span>
                <input type="file" accept=".pdf,application/pdf" onChange={handleSelectB} className="hidden" />
              </label>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs text-center">
              {error}
            </div>
          )}

          <div className="text-center">
            <button
              onClick={handleRunCompare}
              disabled={!bufferA || !bufferB}
              className="px-8 h-11 bg-[#101936] hover:bg-[#2f4bff] text-white font-medium text-sm rounded-lg shadow-xs inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-40"
            >
              <SplitSquareVertical className="w-4 h-4" />
              <span>Compare Documents Side by Side</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Difference Summary Header */}
          <div className="p-4 sm:p-6 bg-white border border-[#dde1f0] rounded-xl flex flex-wrap items-center justify-between gap-4 shadow-2xs">
            <div className="flex items-center gap-4 sm:gap-6">
              <div>
                <span className="text-xs text-[#56608a]">Document A</span>
                <p className="font-semibold text-xs sm:text-sm text-[#101936] truncate max-w-xs">
                  {compareResult.docAName}
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#56608a]" />
              <div>
                <span className="text-xs text-[#56608a]">Document B</span>
                <p className="font-semibold text-xs sm:text-sm text-[#101936] truncate max-w-xs">
                  {compareResult.docBName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[#16845B] font-semibold text-xs">
                +{compareResult.totalAdditions} Added
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-700 font-semibold text-xs">
                -{compareResult.totalDeletions} Removed
              </span>
              <button
                onClick={handleReset}
                className="px-3 py-1.5 border border-[#dde1f0] rounded-lg text-xs font-medium text-[#101936] hover:bg-[#f6f7fb] cursor-pointer transition-colors"
              >
                New Comparison
              </button>
            </div>
          </div>

          {/* Highlighted Differences View */}
          <div className="bg-white border border-[#dde1f0] rounded-xl p-5 shadow-2xs">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#56608a] mb-3">
              Word-by-Word Difference Flow (Green = Inserted, Red = Deleted)
            </h4>
            <div className="p-4 rounded-lg bg-[#f6f7fb] border border-[#dde1f0] text-xs leading-relaxed max-h-96 overflow-y-auto">
              {compareResult.diffParts.map((part, idx) => {
                if (part.type === 'added') {
                  return (
                    <span key={idx} className="bg-emerald-100 text-[#16845B] px-1 py-0.5 rounded font-semibold mx-0.5">
                      {part.text}{' '}
                    </span>
                  );
                }
                if (part.type === 'removed') {
                  return (
                    <span key={idx} className="bg-red-100 text-red-700 line-through px-1 py-0.5 rounded font-semibold mx-0.5">
                      {part.text}{' '}
                    </span>
                  );
                }
                return <span key={idx} className="text-[#101936]">{part.text} </span>;
              })}
            </div>
          </div>

          {/* Side-by-side Viewers */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {bufferA && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-[#101936]">Original: {fileA?.name}</h4>
                <div className="bg-white border border-[#dde1f0] rounded-xl p-2.5 shadow-2xs">
                  <PdfViewer data={bufferA} title={fileA?.name} />
                </div>
              </div>
            )}
            {bufferB && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-[#101936]">Modified: {fileB?.name}</h4>
                <div className="bg-white border border-[#dde1f0] rounded-xl p-2.5 shadow-2xs">
                  <PdfViewer data={bufferB} title={fileB?.name} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
