import React, { createContext, useContext, useState, useRef, useEffect } from 'react';
import { 
  ChevronRight, 
  ShieldCheck, 
  FileText,
  Eye
} from 'lucide-react';
import { PDFTool } from '../../types';
import { DocumentPreview } from './DocumentPreview';
import { ToolSeoContent } from '../ToolSeoContent';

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

  // Sync props if provided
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
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#667085] mb-5">
          <a 
            href="/"
            onClick={(e) => { e.preventDefault(); onNavigateHome(); }} 
            className="hover:text-[#202938] transition-colors"
          >
            Home
          </a>
          <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
          <a 
            href="/tools"
            onClick={(e) => { e.preventDefault(); onNavigateTools(); }} 
            className="hover:text-[#202938] transition-colors"
          >
            All Tools
          </a>
          <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
          <span className="text-[#202938] font-medium truncate" aria-current="page">
            {tool.name}
          </span>
        </nav>

        {/* 2. Tool Header with Single Clear H1 */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#EDF3FF] border border-[#3867C8]/20 flex items-center justify-center shrink-0 text-[#3867C8]">
              <FileText className="w-5 h-5 text-[#3867C8]" strokeWidth={2} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-[26px] sm:text-[32px] font-semibold text-[#202938] tracking-tight leading-tight">
                  {tool.h1 || tool.name}
                </h1>
                {tool.isNew && (
                  <span className="text-[11px] font-semibold text-[#3867C8] bg-[#EDF3FF] px-2 py-0.5 rounded-full">
                    New
                  </span>
                )}
              </div>
              <p className="text-[14px] sm:text-[15px] text-[#667085] mt-1 max-w-2xl font-normal leading-relaxed">
                {tool.fullDesc}
              </p>
            </div>
          </div>

          {/* Action buttons & Security reassurance badge */}
          <div className="self-start md:self-auto flex items-center gap-2.5 flex-wrap shrink-0">
            {!uploadedFile ? (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EDF3FF] hover:bg-[#DCE7FD] text-[#3867C8] font-medium text-xs border border-[#3867C8]/20 transition-colors cursor-pointer shadow-2xs"
                title="Upload PDF to preview thumbnails before processing"
              >
                <Eye className="w-3.5 h-3.5 text-[#3867C8]" />
                <span>Preview Document</span>
              </button>
            ) : (
              <button
                onClick={() => setShowPreview(!showPreview)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#E8EDF5] text-[#202938] font-medium text-xs border border-[#DFE2DF] transition-colors cursor-pointer shadow-2xs"
              >
                <Eye className="w-3.5 h-3.5 text-[#3867C8]" />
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

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#DFE2DF] text-xs text-[#202938] shadow-2xs">
              <ShieldCheck className="w-4 h-4 text-[#16845B]" strokeWidth={2} />
              <span className="font-medium">100% In-Browser Sandbox</span>
            </div>
          </div>
        </div>

        {/* 3. Integrated Document Preview Component */}
        {uploadedFile && uploadedBuffer && showPreview && (
          <div className="mb-8 animate-fade-in">
            <DocumentPreview
              file={uploadedFile}
              data={uploadedBuffer}
              title={uploadedFile.name}
              onClose={() => setUploadedPdf(null, null)}
            />
          </div>
        )}

        {/* 4. Main Tool Workspace Area (Interactive Component) */}
        <div className="mb-8">
          {children}
        </div>

        {/* 5. Comprehensive Phase 3 SEO Content & Phase 4 Internal Linking */}
        <ToolSeoContent tool={tool} onSelectTool={onSelectTool} />
      </div>
    </UniversalWorkspaceContext.Provider>
  );
}
