import { useState, useEffect } from 'react';
import { 
  PenTool, 
  Type, 
  Square, 
  Highlighter, 
  RotateCcw, 
  Download, 
  Trash2, 
  Plus,
  Check
} from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { applyEditsToPdf, EditAnnotation } from '../../services/editServices';
import { triggerDownload } from '../../lib/pdfUtils';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';
import { useUniversalWorkspace } from '../workspace/UniversalToolWorkspace';

export function EditPdfTool() {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(workspace?.uploadedFile || null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(workspace?.uploadedBuffer || null);
  const [activeTool, setActiveTool] = useState<'text' | 'rectangle' | 'highlight'>('text');
  
  // Annotation properties
  const [textInput, setTextInput] = useState('Approved Note');
  const [fontSize, setFontSize] = useState(14);
  const [color, setColor] = useState('#202938');
  const [highlightColor, setHighlightColor] = useState('#FACC15');
  const [targetPage, setTargetPage] = useState(1);
  
  const [annotations, setAnnotations] = useState<EditAnnotation[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (workspace?.uploadedFile && workspace?.uploadedBuffer && !file) {
      setFile(workspace.uploadedFile);
      setBuffer(workspace.uploadedBuffer);
    }
  }, [workspace?.uploadedFile, workspace?.uploadedBuffer, file]);

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const f = files[0];
    setFile(f);
    try {
      const b = await f.arrayBuffer();
      setBuffer(b);
      workspace?.setUploadedPdf(f, b);
    } catch (e: any) {
      setError(e?.message || 'Failed to read PDF.');
    }
  };

  const handleAddAnnotation = () => {
    if (activeTool === 'text') {
      if (!textInput.trim()) return;
      const newAnn: EditAnnotation = {
        id: `ann-${Date.now()}`,
        type: 'text',
        text: textInput,
        x: 60,
        y: 720 - annotations.length * 25,
        fontSize,
        color,
        pageNumber: targetPage,
      };
      setAnnotations([...annotations, newAnn]);
    } else if (activeTool === 'rectangle') {
      const newAnn: EditAnnotation = {
        id: `ann-${Date.now()}`,
        type: 'rectangle',
        x: 50,
        y: 500,
        width: 200,
        height: 60,
        color,
        opacity: 1.0,
        pageNumber: targetPage,
      };
      setAnnotations([...annotations, newAnn]);
    } else if (activeTool === 'highlight') {
      const newAnn: EditAnnotation = {
        id: `ann-${Date.now()}`,
        type: 'highlight',
        x: 50,
        y: 600,
        width: 300,
        height: 24,
        color: highlightColor,
        opacity: 0.45,
        pageNumber: targetPage,
      };
      setAnnotations([...annotations, newAnn]);
    }
  };

  const removeAnnotation = (id: string) => {
    setAnnotations(annotations.filter((a) => a.id !== id));
  };

  const handleSaveEdits = async () => {
    if (!buffer || !file) return;
    if (annotations.length === 0) {
      setError('Please add at least one text, shape, or highlight annotation.');
      return;
    }
    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const out = await applyEditsToPdf(buffer, annotations);
      setOutputBuffer(out);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to apply edits to PDF.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setBuffer(null);
    setAnnotations([]);
    setOutputBuffer(null);
    setError(null);
    workspace?.setUploadedPdf(null, null);
  };

  if (!file || !buffer) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        label="Select PDF to Edit"
        sublabel="or drop your document to add text notes, shapes, highlights and stamps"
        helperText="In-browser client vector annotation"
      />
    );
  }

  if (isProcessing) {
    return <ProcessingStatus statusMessage="Burning annotations into PDF document streams..." />;
  }

  if (outputBuffer) {
    return (
      <DownloadCard
        fileName={`edited-${file.name}`}
        fileSize={outputBuffer.byteLength}
        originalSize={buffer.byteLength}
        onDownload={() => triggerDownload(outputBuffer, `edited-${file.name}`)}
        onReset={handleReset}
        downloadLabel="Download Edited PDF"
        customDetails={[
          { label: 'Annotations Applied', value: annotations.length },
          { label: 'Target Page', value: `Page ${targetPage}` }
        ]}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-sans">
      {/* Left: Document View */}
      <div className="lg:col-span-7">
        <div className="bg-white border border-[#DFE2DF] rounded-xl p-3 shadow-2xs">
          <PdfViewer data={buffer} title={file.name} />
        </div>
      </div>

      {/* Right: Annotation Editor Panel */}
      <div className="lg:col-span-5 bg-white border border-[#DFE2DF] rounded-xl p-5 space-y-4 shadow-2xs">
        <div>
          <h3 className="text-sm font-semibold text-[#202938] flex items-center gap-2">
            <PenTool className="w-4 h-4 text-[#3867C8]" />
            <span>PDF Annotation Tools</span>
          </h3>
          <p className="text-xs text-[#667085] mt-0.5">Choose an element to stamp onto your document.</p>
        </div>

        {/* Tool selector */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTool('text')}
            className={`py-2 px-2 rounded-lg border flex flex-col items-center gap-1 text-xs font-medium cursor-pointer transition-all ${
              activeTool === 'text'
                ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            <span>Add Text</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTool('highlight')}
            className={`py-2 px-2 rounded-lg border flex flex-col items-center gap-1 text-xs font-medium cursor-pointer transition-all ${
              activeTool === 'highlight'
                ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
            }`}
          >
            <Highlighter className="w-3.5 h-3.5" />
            <span>Highlight</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTool('rectangle')}
            className={`py-2 px-2 rounded-lg border flex flex-col items-center gap-1 text-xs font-medium cursor-pointer transition-all ${
              activeTool === 'rectangle'
                ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
            }`}
          >
            <Square className="w-3.5 h-3.5" />
            <span>Rectangle</span>
          </button>
        </div>

        {/* Tool specific options */}
        {activeTool === 'text' && (
          <div className="space-y-2.5 p-3.5 bg-[#F0F1ED] rounded-lg border border-[#DFE2DF]">
            <div>
              <label className="text-xs font-semibold text-[#202938] block mb-1">
                Text Content
              </label>
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                className="w-full h-9 px-3 bg-white border border-[#DFE2DF] rounded-lg text-xs font-medium text-[#202938] outline-none focus:border-[#3867C8]"
                placeholder="Enter text to stamp on page..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[#667085] block mb-1">Font Size ({fontSize}pt)</label>
                <input
                  type="range"
                  min="8"
                  max="36"
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-full accent-[#3867C8] cursor-pointer"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[#667085] block mb-1">Text Color</label>
                <div className="flex gap-1.5 pt-0.5">
                  {['#202938', '#3867C8', '#DC2626', '#059669'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`w-5 h-5 rounded-full border-2 cursor-pointer ${color === c ? 'border-[#3867C8] ring-1 ring-[#3867C8]' : 'border-transparent'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTool === 'highlight' && (
          <div className="p-3.5 bg-[#F0F1ED] rounded-lg border border-[#DFE2DF]">
            <label className="text-xs font-semibold text-[#202938] block mb-2">Highlighter Color</label>
            <div className="flex gap-2">
              {[
                { name: 'Yellow', color: '#FACC15' },
                { name: 'Green', color: '#4ADE80' },
                { name: 'Cyan', color: '#38BDF8' },
                { name: 'Pink', color: '#F472B6' },
              ].map((hl) => (
                <button
                  key={hl.name}
                  type="button"
                  onClick={() => setHighlightColor(hl.color)}
                  className={`flex-1 py-1 px-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                    highlightColor === hl.color ? 'ring-1 ring-[#3867C8] border-[#3867C8] font-semibold' : 'border-[#DFE2DF] bg-white'
                  }`}
                  style={{ backgroundColor: `${hl.color}35`, color: '#202938' }}
                >
                  {hl.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTool === 'rectangle' && (
          <div className="p-3.5 bg-[#F0F1ED] rounded-lg border border-[#DFE2DF]">
            <label className="text-xs font-semibold text-[#202938] block mb-2">Border Color</label>
            <div className="flex gap-2">
              {['#202938', '#3867C8', '#DC2626', '#059669'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`flex-1 py-1.5 rounded-lg border cursor-pointer flex items-center justify-center gap-1 ${color === c ? 'border-[#3867C8] bg-white' : 'border-[#DFE2DF]'}`}
                >
                  <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: c }} />
                </button>
              ))}
            </div>
          </div>
        )}

        <button
          onClick={handleAddAnnotation}
          className="w-full h-9 bg-[#EDF3FF] hover:bg-[#3867C8] text-[#3867C8] hover:text-white font-medium text-xs rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add {activeTool === 'text' ? 'Text Box' : activeTool === 'highlight' ? 'Highlight Bar' : 'Rectangle'}</span>
        </button>

        {/* Applied annotations list */}
        {annotations.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-[#202938] mb-1.5 flex items-center justify-between">
              <span>Applied Elements ({annotations.length})</span>
              <button onClick={() => setAnnotations([])} className="text-red-600 hover:underline font-normal text-xs cursor-pointer">
                Clear all
              </button>
            </h4>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {annotations.map((ann) => (
                <div
                  key={ann.id}
                  className="flex items-center justify-between p-2 rounded-lg bg-[#F0F1ED] border border-[#DFE2DF] text-xs"
                >
                  <span className="font-medium text-[#202938] truncate max-w-[200px]">
                    {ann.type === 'text' ? `Text: "${ann.text}"` : ann.type === 'highlight' ? 'Highlight Bar' : 'Rectangle Shape'}
                  </span>
                  <button
                    onClick={() => removeAnnotation(ann.id)}
                    className="text-[#667085] hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <button
          onClick={handleSaveEdits}
          className="w-full h-10 bg-[#3867C8] hover:bg-[#2E57AD] text-white font-medium text-xs rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-xs"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Save Changes & Export PDF</span>
        </button>
      </div>
    </div>
  );
}
