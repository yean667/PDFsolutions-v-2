import { useState, useEffect } from 'react';
import { 
  FileText, 
  Presentation, 
  Table, 
  FileCode, 
  Download, 
  RotateCcw, 
  Check, 
  Copy,
  Sparkles
} from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { 
  convertPdfToWordDocx, 
  convertPdfToPowerPoint, 
  convertPdfToExcel, 
  convertPdfToMarkdown 
} from '../../services/convertServices';
import { triggerDownload } from '../../lib/pdfUtils';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';
import { useUniversalWorkspace } from '../workspace/UniversalToolWorkspace';

interface ConvertOfficeToolProps {
  targetFormat: 'word' | 'powerpoint' | 'excel' | 'markdown';
}

export function ConvertOfficeTool({ targetFormat }: ConvertOfficeToolProps) {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(workspace?.uploadedFile || null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(workspace?.uploadedBuffer || null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [markdownContent, setMarkdownContent] = useState<string | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (workspace?.uploadedFile && workspace?.uploadedBuffer && !file) {
      setFile(workspace.uploadedFile);
      setBuffer(workspace.uploadedBuffer);
    }
  }, [workspace?.uploadedFile, workspace?.uploadedBuffer, file]);

  const formatConfig = {
    word: {
      name: 'PDF to Word',
      ext: 'docx',
      mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      desc: 'Convert into an editable Microsoft Word document (.docx)',
      icon: FileText,
      accentColor: '#2563EB',
    },
    powerpoint: {
      name: 'PDF to PowerPoint',
      ext: 'pptx',
      mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      desc: 'Convert into editable Microsoft PowerPoint presentation slides (.pptx)',
      icon: Presentation,
      accentColor: '#EA580C',
    },
    excel: {
      name: 'PDF to Excel',
      ext: 'xlsx',
      mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      desc: 'Extract tables and structured numbers into an Excel spreadsheet (.xlsx)',
      icon: Table,
      accentColor: '#059669',
    },
    markdown: {
      name: 'PDF to Markdown',
      ext: 'md',
      mime: 'text/markdown',
      desc: 'Extract clean headings, paragraphs, and tables into GitHub-flavored Markdown (.md)',
      icon: FileCode,
      accentColor: '#3867C8',
    },
  }[targetFormat];

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const f = files[0];
    setFile(f);
    try {
      const b = await f.arrayBuffer();
      setBuffer(b);
      workspace?.setUploadedPdf(f, b);
    } catch (e: any) {
      setError(e?.message || 'Failed to read PDF file.');
    }
  };

  const handleConvert = async () => {
    if (!buffer || !file) return;
    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      if (targetFormat === 'word') {
        const blob = await convertPdfToWordDocx(buffer);
        setOutputBlob(blob);
      } else if (targetFormat === 'powerpoint') {
        const blob = await convertPdfToPowerPoint(buffer);
        setOutputBlob(blob);
      } else if (targetFormat === 'excel') {
        const blob = await convertPdfToExcel(buffer);
        setOutputBlob(blob);
      } else if (targetFormat === 'markdown') {
        const mdText = await convertPdfToMarkdown(buffer);
        setMarkdownContent(mdText);
        setOutputBlob(new Blob([mdText], { type: 'text/markdown' }));
      }
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || `Failed to convert PDF to ${formatConfig.ext.toUpperCase()}.`);
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!outputBlob || !file) return;
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    const filename = `${baseName}.${formatConfig.ext}`;
    triggerDownload(outputBlob, filename, formatConfig.mime);
  };

  const handleCopyMarkdown = () => {
    if (markdownContent) {
      navigator.clipboard.writeText(markdownContent);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 2000);
    }
  };

  const handleReset = () => {
    setFile(null);
    setBuffer(null);
    setOutputBlob(null);
    setMarkdownContent(null);
    setError(null);
    workspace?.setUploadedPdf(null, null);
  };

  if (!file || !buffer) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        label={`Select PDF for ${formatConfig.name}`}
        sublabel={formatConfig.desc}
        helperText="DOCX · PPTX · XLSX · Markdown client-side conversion"
      />
    );
  }

  if (isProcessing) {
    return (
      <ProcessingStatus
        statusMessage={`Converting PDF to ${formatConfig.ext.toUpperCase()}...`}
        subMessage="Extracting structured text, layout components, and data geometry."
      />
    );
  }

  if (outputBlob) {
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    return (
      <div className="space-y-6 font-sans">
        <DownloadCard
          fileName={`${baseName}.${formatConfig.ext}`}
          fileSize={outputBlob.size}
          originalSize={buffer.byteLength}
          onDownload={handleDownload}
          onReset={handleReset}
          downloadLabel={`Download .${formatConfig.ext.toUpperCase()}`}
          fileExtension={formatConfig.ext}
          customDetails={[
            { label: 'Target Format', value: `Microsoft ${formatConfig.ext.toUpperCase()}` },
            { label: 'Processing', value: 'Client-Side Export' },
          ]}
        />

        {/* Live preview for Markdown */}
        {markdownContent && (
          <div className="max-w-3xl mx-auto bg-white border border-[#DFE2DF] rounded-xl p-6 shadow-2xs">
            <div className="flex items-center justify-between mb-4 border-b border-[#DFE2DF] pb-3">
              <h4 className="text-sm font-semibold text-[#202938]">
                Extracted Markdown Preview
              </h4>
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="px-3 py-1.5 rounded-lg bg-[#F0F1ED] hover:bg-[#E8EDF5] border border-[#DFE2DF] text-xs font-medium text-[#202938] flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {copiedMd ? <Check className="w-3.5 h-3.5 text-[#16845B]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedMd ? 'Copied to Clipboard' : 'Copy Text'}</span>
              </button>
            </div>
            <pre className="text-xs font-mono text-[#202938] whitespace-pre-wrap max-h-96 overflow-y-auto p-4 bg-[#F0F1ED] rounded-lg border border-[#DFE2DF]">
              {markdownContent}
            </pre>
          </div>
        )}
      </div>
    );
  }

  const IconComp = formatConfig.icon;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-sans">
      {/* Left: Document Preview */}
      <div className="lg:col-span-7">
        <div className="bg-white border border-[#DFE2DF] rounded-xl p-3 shadow-2xs">
          <PdfViewer data={buffer} title={file.name} />
        </div>
      </div>

      {/* Right: Conversion Settings */}
      <div className="lg:col-span-5 bg-white border border-[#DFE2DF] rounded-xl p-6 space-y-6 shadow-2xs">
        <div className="flex items-center gap-3">
          <div 
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${formatConfig.accentColor}15`, color: formatConfig.accentColor }}
          >
            <IconComp className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[#202938]">
              {formatConfig.name}
            </h3>
            <p className="text-xs text-[#667085] mt-0.5">{formatConfig.desc}</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#F0F1ED] border border-[#DFE2DF] space-y-2 text-xs text-[#667085]">
          <p className="font-semibold text-[#202938]">Conversion Details</p>
          <p>• Output Format: <span className="font-mono text-[#3867C8] font-medium">.{formatConfig.ext}</span></p>
          <p>• Retains paragraphs, headings, and formatting</p>
          <p>• 100% private in-browser generation</p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <button
          onClick={handleConvert}
          className="w-full h-11 bg-[#3867C8] hover:bg-[#2E57AD] text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
        >
          <Download className="w-4 h-4" />
          <span>Convert to {formatConfig.ext.toUpperCase()}</span>
        </button>
      </div>
    </div>
  );
}
