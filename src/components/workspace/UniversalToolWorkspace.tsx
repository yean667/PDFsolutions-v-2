import React, { createContext, useContext, useState, useRef, useEffect, lazy, Suspense } from 'react';
import {
  ChevronRight,
  ShieldCheck,
  FileText,
  Eye,
} from 'lucide-react';
import { PDFTool } from '../../types';
import { ToolSeoContent } from '../ToolSeoContent';
import { LoadingSpinner } from '../ui/LoadingAnimations';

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
  onNavigateHome,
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
      try {
        const b = await f.arrayBuffer();
        setUploadedPdf(f, b);
        setShowPreview(true);
      } catch (err) {
        console.error('Failed to read uploaded PDF:', err);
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
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 animate-fade-in">
        {/* 1. Breadcrumb navigation with crawler-crawlable links */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#69677D] mb-5">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome();
            }}
            className="hover:text-[#242239] transition-colors"
          >
            Home
          </a>
          <ChevronRight className="w-3.5 h-3.5 text-[#89869C]" />
          <a
            href="/tools"
            onClick={(e) => {
              e.preventDefault();
              onNavigateTools();
            }}
            className="hover:text-[#242239] transition-colors"
          >
            All Tools
          </a>
          <ChevronRight className="w-3.5 h-3.5 text-[#89869C]" />
          <span className="text-[#242239] font-medium truncate" aria-current="page">
            {tool.name}
          </span>
        </nav>

        {/* 2. Tool Header with Single Clear H1 */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#EAE5FF] border border-[#6756D9]/20 flex items-center justify-center shrink-0 text-[#6756D9] shadow-2xs">
              <FileText className="w-5 h-5 text-[#6756D9]" strokeWidth={2} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-[26px] sm:text-[32px] font-semibold text-[#242239] tracking-tight leading-tight">
                  {tool.h1 || tool.name}
                </h1>
                {tool.isNew && (
                  <span className="text-[11px] font-semibold text-[#6756D9] bg-[#EAE5FF] px-2 py-0.5 rounded-full">
                    New
                  </span>
                )}
              </div>
              <p className="text-[14px] sm:text-[15px] text-[#69677D] mt-1 max-w-2xl font-normal leading-relaxed">
                {tool.fullDesc}
              </p>
            </div>
          </div>

          {/* Action buttons & Security reassurance badge */}
          <div className="self-start md:self-auto flex items-center gap-2.5 flex-wrap shrink-0">
            {!uploadedFile ? (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EAE5FF] hover:bg-[#6756D9] active:scale-[0.98] text-[#6756D9] hover:text-white font-medium text-xs border border-[#6756D9]/20 transition-all duration-150 cursor-pointer shadow-2xs"
                title="Upload PDF to preview thumbnails before processing"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview Document</span>
              </button>
            ) : (
              <button
                onClick={() => setShowPreview(!showPreview)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#EFEDFA] active:scale-[0.98] text-[#242239] font-medium text-xs border border-[#E5E1F0] transition-all duration-150 cursor-pointer shadow-2xs"
              >
                <Eye className="w-3.5 h-3.5 text-[#6756D9]" />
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

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#E5E1F0] text-xs text-[#242239] shadow-2xs">
              <ShieldCheck className="w-4 h-4 text-[#16845B]" strokeWidth={2} />
              <span className="font-medium">100% In-Browser Sandbox</span>
            </div>
          </div>
        </div>

        {/* 3. Integrated Document Preview Component (Lazy-loaded on demand) */}
        {uploadedFile && uploadedBuffer && showPreview && (
          <div className="mb-8 animate-fade-in">
            <Suspense
              fallback={
                <div className="bg-white border border-[#E5E1F0] rounded-2xl p-8 flex items-center justify-center shadow-2xs">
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

        {/* 4. Main Tool Workspace Area (Interactive Component) */}
        <div className="mb-8">{children}</div>

        {/* 5. Comprehensive Phase 3 SEO Content & Phase 4 Internal Linking */}
        <ToolSeoContent tool={tool} onSelectTool={onSelectTool} />
      </div>
    </UniversalWorkspaceContext.Provider>
  );
}
