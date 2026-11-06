import React, { createContext, useContext, useState, useRef, useEffect, lazy, Suspense } from 'react';
import {
  ShieldCheck,
  Eye,
} from 'lucide-react';
import { PDFTool } from '../../types';
import { ToolSeoContent } from '../ToolSeoContent';
import { LoadingSpinner } from '../ui/LoadingAnimations';
import { validateUploadedFile } from '../../lib/fileValidation';

// Lazy-load DocumentPreview so PDF.js is only loaded when a PDF preview is actually rendered
const DocumentPreview = lazy(() =>
  import('./DocumentPreview').then((m) => ({ default: m.DocumentPreview }))
);

export interface UniversalWorkspaceContextType {
  uploadedFile: File | null;
  uploadedBuffer: ArrayBuffer | null;
  setUploadedPdf: (file: File | null, buffer?: ArrayBuffer | null) => void;
  showPreview: boolean;
  setShowPreview: (show: boolean) => void;
}

export const UniversalWorkspaceContext = createContext<UniversalWorkspaceContextType | null>(null);

export function useUniversalWorkspace() {
  return useContext(UniversalWorkspaceContext);
}

interface UniversalToolWorkspaceProps {
  tool: PDFTool;
  onNavigateHome: () => void;
  onNavigateTools: () => void;
  onSelectTool: (slug: string) => void;
  children: React.ReactNode;
  uploadedFile?: File | null;
  uploadedBuffer?: ArrayBuffer | null;
}

export function UniversalToolWorkspace({
  tool,
  onNavigateHome: _onNavigateHome,
  onNavigateTools,
  onSelectTool,
  children,
  uploadedFile: initialFile = null,
  uploadedBuffer: initialBuffer = null,
}: UniversalToolWorkspaceProps) {
  const [uploadedFile, setUploadedFileState] = useState<File | null>(initialFile);
  const [uploadedBuffer, setUploadedBufferState] = useState<ArrayBuffer | null>(initialBuffer);
  const [showPreview, setShowPreview] = useState<boolean>(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialFile) setUploadedFileState(initialFile);
    if (initialBuffer) setUploadedBufferState(initialBuffer);
  }, [initialFile, initialBuffer]);

  const setUploadedPdf = (file: File | null, buffer?: ArrayBuffer | null) => {
    setUploadedFileState(file);
    if (buffer !== undefined) {
      setUploadedBufferState(buffer);
    } else if (file) {
      file.arrayBuffer().then((b) => setUploadedBufferState(b)).catch(() => {});
    } else {
      setUploadedBufferState(null);
    }
  };

  const handleHeaderFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const f = e.target.files[0];
      const validation = await validateUploadedFile(f, '.pdf,application/pdf', 100);
      if (!validation.valid) {
        alert(validation.error || 'Please select a valid PDF file.');
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }
      try {
        const b = await f.arrayBuffer();
        setUploadedPdf(f, b);
        setShowPreview(true);
      } catch (err) {
        console.error('Failed to read uploaded PDF:', err);
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    }
  };

  const contextValue: UniversalWorkspaceContextType = {
    uploadedFile,
    uploadedBuffer,
    setUploadedPdf,
    showPreview,
    setShowPreview,
  };

  return (
    <UniversalWorkspaceContext.Provider value={contextValue}>
      <div className="max-w-[1040px] mx-auto px-4 sm:px-7 py-10 sm:py-12 animate-fade-in">
        {/* 1. Reference .back link */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <a
            href="/tools"
            onClick={(e) => {
              e.preventDefault();
              onNavigateTools();
            }}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#56608a] hover:text-[#101936] transition-colors cursor-pointer"
          >
            <span>← Back to all tools</span>
          </a>

          <div className="flex items-center gap-2 flex-wrap">
            {![
              'word-to-pdf',
              'powerpoint-to-pdf',
              'excel-to-pdf',
              'html-to-pdf',
              'scan-to-pdf',
              'compare-pdf',
              'organize-pdf',
              'crop-pdf',
              'edit-pdf',
              'sign-pdf',
              'redact-pdf',
              'pdf-forms',
              'ocr-pdf',
              'unlock-pdf',
            ].includes(tool.slug) && (
              <>
                {!uploadedFile ? (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-[#ffd84d] text-[#101936] font-semibold text-xs border border-[#dde1f0] hover:border-[#ffd84d] transition-colors cursor-pointer"
                    title="Upload PDF to preview thumbnails before processing"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview Document</span>
                  </button>
                ) : (
                  <button
                    onClick={() => setShowPreview(!showPreview)}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#ffd84d] text-[#101936] font-semibold text-xs border border-[#ffd84d] transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{showPreview ? 'Hide Preview' : 'Show Thumbnails'}</span>
                  </button>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={handleHeaderFileUpload}
                />
              </>
            )}

            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#dde1f0] text-xs font-semibold text-[#101936]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#2f4bff]" strokeWidth={2.2} />
              <span>100% Client-Side</span>
            </div>
          </div>
        </div>

        {/* 2. Reference .tp Heading & Lead */}
        <div className="mb-7">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-['Bricolage_Grotesque'] text-[34px] sm:text-[46px] font-extrabold text-[#101936] tracking-[-0.025em] leading-[1.05]">
              {tool.h1 || tool.name}
            </h1>
            {tool.isNew && (
              <span className="text-[11px] font-bold text-[#101936] bg-[#ffd84d] px-2.5 py-0.5 rounded-full">
                New
              </span>
            )}
          </div>
          <p className="text-[16px] text-[#56608a] mt-2.5 max-w-[58ch] font-normal leading-[1.55]">
            {tool.fullDesc}
          </p>
        </div>

        {/* 3. Integrated Document Preview Component */}
        {uploadedFile && uploadedBuffer && showPreview && (
          <div className="mb-8 animate-fade-in">
            <Suspense
              fallback={
                <div className="bg-white border border-[#dde1f0] rounded-[22px] p-8 flex items-center justify-center">
                  <LoadingSpinner
                    size="md"
                    label="Preparing PDF preview..."
                    sublabel="Loading local document renderer"
                  />
                </div>
              }
            >
              <DocumentPreview
                file={uploadedFile}
                data={uploadedBuffer}
                title={uploadedFile.name}
                onClose={() => setUploadedPdf(null, null)}
              />
            </Suspense>
          </div>
        )}

        {/* 4. Main Tool Workspace Area (.panel) */}
        <div className="mb-8">
          <Suspense
            fallback={
              <div className="min-h-[340px] flex items-center justify-center bg-white border border-[#dde1f0] rounded-[22px] p-8 shadow-xs">
                <LoadingSpinner
                  size="md"
                  label="Preparing your workspace..."
                  sublabel="Initializing local in-browser PDF environment"
                />
              </div>
            }
          >
            {children}
          </Suspense>
        </div>

        {/* 5. Quick Tool Switcher (.nav2) & Comprehensive SEO Content */}
        <ToolSeoContent tool={tool} onSelectTool={onSelectTool} />
      </div>
    </UniversalWorkspaceContext.Provider>
  );
}
