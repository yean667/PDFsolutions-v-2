import { useState, useRef, useEffect } from 'react';
import { 
  FileSignature, 
  PenTool, 
  Type, 
  Upload, 
  Download, 
  RotateCcw, 
  Check, 
  Trash2,
  ShieldCheck
} from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { signPdfDocument } from '../../services/editServices';
import { triggerDownload } from '../../lib/pdfUtils';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';
import { useUniversalWorkspace } from '../workspace/UniversalToolWorkspace';

export function SignPdfTool() {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(workspace?.uploadedFile || null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(workspace?.uploadedBuffer || null);
  const [signMode, setSignMode] = useState<'draw' | 'type' | 'upload'>('draw');
  
  // Typed signature state
  const [typedName, setTypedName] = useState('Alex Mercer');
  const [signatureStyle, setSignatureStyle] = useState<'cursive' | 'serif' | 'italic'>('cursive');
  
  // Canvas signature state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  // Uploaded signature state
  const [uploadedSigUrl, setUploadedSigUrl] = useState<string | null>(null);

  // Position on document
  const [targetPage, setTargetPage] = useState(1);
  const [posX, setPosX] = useState(100);
  const [posY, setPosY] = useState(120);
  const [sigWidth, setSigWidth] = useState(180);
  const [sigHeight, setSigHeight] = useState(60);
  const [applyToAll, setApplyToAll] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (workspace?.uploadedFile && workspace?.uploadedBuffer && !file) {
      setFile(workspace.uploadedFile);
      setBuffer(workspace.uploadedBuffer);
    }
  }, [workspace?.uploadedFile, workspace?.uploadedBuffer, file]);

  // Canvas drawing handlers
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    setHasDrawn(true);
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    ctx.beginPath();
    ctx.moveTo(clientX - rect.left, clientY - rect.top);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#202938';
    ctx.lineTo(clientX - rect.left, clientY - rect.top);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const f = files[0];
    setFile(f);
    try {
      const b = await f.arrayBuffer();
      setBuffer(b);
      workspace?.setUploadedPdf(f, b);
    } catch (e: any) {
      setError(e?.message || 'Failed to read file.');
    }
  };

  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        setUploadedSigUrl(reader.result as string);
      };
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  const getSignatureDataUrl = (): string => {
    if (signMode === 'upload' && uploadedSigUrl) {
      return uploadedSigUrl;
    }

    if (signMode === 'draw') {
      const canvas = canvasRef.current;
      return canvas ? canvas.toDataURL('image/png') : '';
    }

    // Render typed signature to offscreen canvas
    const offCanvas = document.createElement('canvas');
    offCanvas.width = 400;
    offCanvas.height = 120;
    const ctx = offCanvas.getContext('2d')!;

    ctx.fillStyle = '#202938';
    ctx.font = signatureStyle === 'cursive' 
      ? 'italic 44px "Brush Script MT", "Segoe Script", cursive' 
      : signatureStyle === 'serif' 
      ? 'italic 36px Georgia, serif' 
      : '36px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(typedName || 'Alex Mercer', 200, 60);

    return offCanvas.toDataURL('image/png');
  };

  const handleSign = async () => {
    if (!buffer || !file) return;
    const sigUrl = getSignatureDataUrl();
    if (!sigUrl) {
      setError('Please draw, type, or upload a signature first.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const out = await signPdfDocument(
        buffer,
        sigUrl,
        targetPage,
        { x: posX, y: posY, width: sigWidth, height: sigHeight },
        applyToAll
      );
      setOutputBuffer(out);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to sign PDF.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setBuffer(null);
    setOutputBuffer(null);
    setUploadedSigUrl(null);
    setError(null);
    workspace?.setUploadedPdf(null, null);
  };

  if (!file || !buffer) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        label="Select Document to Sign"
        sublabel="or drop your contract, agreement, or form to electronically sign"
        helperText="Draw, type, or upload signature image · In-browser vector stamping"
      />
    );
  }

  if (isProcessing) {
    return <ProcessingStatus statusMessage="Embedding electronic signature into document..." />;
  }

  if (outputBuffer) {
    return (
      <DownloadCard
        fileName={`signed-${file.name}`}
        fileSize={outputBuffer.byteLength}
        originalSize={buffer.byteLength}
        onDownload={() => triggerDownload(outputBuffer, `signed-${file.name}`)}
        onReset={handleReset}
        downloadLabel="Download Signed PDF"
        successMessage="Your electronic signature has been stamped."
        customDetails={[
          { label: 'Signature Mode', value: signMode === 'draw' ? 'Hand-Drawn' : signMode === 'type' ? 'Stylized Type' : 'Uploaded Stamp' },
          { label: 'Signed Pages', value: applyToAll ? 'All Pages' : `Page ${targetPage}` }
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

      {/* Right: Signature Creation & Placement */}
      <div className="lg:col-span-5 bg-white border border-[#DFE2DF] rounded-xl p-5 space-y-4 shadow-2xs">
        <div>
          <h3 className="text-sm font-semibold text-[#202938] flex items-center gap-2">
            <FileSignature className="w-4 h-4 text-[#3867C8]" />
            <span>Create Electronic Signature</span>
          </h3>
          <p className="text-xs text-[#667085] mt-0.5">Draw with mouse/touch, type cursive, or upload PNG.</p>
        </div>

        {/* Mode selector */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => setSignMode('draw')}
            className={`py-2 px-2 rounded-lg border flex flex-col items-center gap-1 text-xs font-medium cursor-pointer transition-all ${
              signMode === 'draw'
                ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Draw</span>
          </button>

          <button
            type="button"
            onClick={() => setSignMode('type')}
            className={`py-2 px-2 rounded-lg border flex flex-col items-center gap-1 text-xs font-medium cursor-pointer transition-all ${
              signMode === 'type'
                ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            <span>Type</span>
          </button>

          <button
            type="button"
            onClick={() => setSignMode('upload')}
            className={`py-2 px-2 rounded-lg border flex flex-col items-center gap-1 text-xs font-medium cursor-pointer transition-all ${
              signMode === 'upload'
                ? 'border-[#3867C8] bg-[#EDF3FF] text-[#3867C8] font-semibold'
                : 'border-[#DFE2DF] bg-white text-[#667085] hover:bg-[#E8EDF5]'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload</span>
          </button>
        </div>

        {/* Draw Mode */}
        {signMode === 'draw' && (
          <div className="space-y-2">
            <div className="border border-[#DFE2DF] rounded-xl bg-white p-1 overflow-hidden">
              <canvas
                ref={canvasRef}
                width={360}
                height={140}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
                className="w-full h-36 bg-[#F0F1ED] rounded-lg cursor-crosshair touch-none"
              />
            </div>
            <button
              type="button"
              onClick={clearCanvas}
              className="text-xs text-[#667085] hover:text-red-600 font-medium flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Canvas</span>
            </button>
          </div>
        )}

        {/* Type Mode */}
        {signMode === 'type' && (
          <div className="space-y-2.5">
            <input
              type="text"
              value={typedName}
              onChange={(e) => setTypedName(e.target.value)}
              placeholder="Enter your full name..."
              className="w-full h-9 px-3 bg-[#F0F1ED] border border-[#DFE2DF] rounded-lg text-xs font-medium text-[#202938] outline-none focus:border-[#3867C8] focus:bg-white transition-colors"
            />
            <div className="p-4 rounded-xl bg-[#F0F1ED] border border-[#DFE2DF] text-center">
              <span className="font-serif italic text-2xl text-[#202938]">
                {typedName || 'Alex Mercer'}
              </span>
            </div>
          </div>
        )}

        {/* Upload Mode */}
        {signMode === 'upload' && (
          <div>
            <label className="block p-5 rounded-xl border border-dashed border-[#DFE2DF] bg-[#F0F1ED] text-center cursor-pointer hover:border-[#3867C8] transition-colors">
              <Upload className="w-5 h-5 text-[#3867C8] mx-auto mb-1.5" />
              <span className="text-xs font-medium text-[#202938]">
                {uploadedSigUrl ? 'Replace signature image' : 'Upload PNG or JPG signature'}
              </span>
              <input type="file" accept="image/png,image/jpeg" onChange={handleSignatureUpload} className="hidden" />
            </label>
            {uploadedSigUrl && (
              <div className="mt-2.5 p-2.5 bg-white rounded-lg border border-[#DFE2DF] flex items-center justify-center">
                <img src={uploadedSigUrl} alt="Uploaded signature" className="max-h-16 object-contain" />
              </div>
            )}
          </div>
        )}

        {/* Signature Placement Controls */}
        <div className="space-y-2.5 pt-2.5 border-t border-[#DFE2DF]">
          <h4 className="text-xs font-semibold text-[#202938]">Placement on Page</h4>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] text-[#667085] block mb-1">X Offset ({posX}pt)</label>
              <input
                type="range"
                min="20"
                max="400"
                value={posX}
                onChange={(e) => setPosX(Number(e.target.value))}
                className="w-full accent-[#3867C8]"
              />
            </div>
            <div>
              <label className="text-[11px] text-[#667085] block mb-1">Y Offset ({posY}pt from bottom)</label>
              <input
                type="range"
                min="20"
                max="700"
                value={posY}
                onChange={(e) => setPosY(Number(e.target.value))}
                className="w-full accent-[#3867C8]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-0.5">
            <input
              type="checkbox"
              id="applyAll"
              checked={applyToAll}
              onChange={(e) => setApplyToAll(e.target.checked)}
              className="rounded accent-[#3867C8]"
            />
            <label htmlFor="applyAll" className="text-xs text-[#667085] cursor-pointer">
              Apply signature to every page of the document
            </label>
          </div>
        </div>

        <div className="p-2.5 rounded-lg bg-[#F0F1ED] border border-[#DFE2DF] text-[11px] text-[#667085] flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-[#16845B] shrink-0" />
          <span>Electronic signature stamped locally into vector layer</span>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <button
          onClick={handleSign}
          className="w-full h-10 bg-[#3867C8] hover:bg-[#2E57AD] text-white font-medium text-xs rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-xs"
        >
          <FileSignature className="w-3.5 h-3.5" />
          <span>Sign Document & Export</span>
        </button>
      </div>
    </div>
  );
}
