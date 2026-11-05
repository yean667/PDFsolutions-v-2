import { useState, useRef, useEffect } from 'react';
import { Camera, Download, RotateCw, Trash2, Image } from 'lucide-react';
import { compileScanPagesToPdf, ScanPageItem } from '../../services/advancedServices';
import { triggerDownload } from '../../lib/pdfUtils';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';
import { validateUploadedFile } from '../../lib/fileValidation';

export function ScanToPdfTool() {
  const [pages, setPages] = useState<ScanPageItem[]>([]);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<'original' | 'bw' | 'grayscale'>('bw');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Guarantee device camera tracks are powered down immediately on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        try {
          streamRef.current.getTracks().forEach((track) => track.stop());
        } catch {}
        streamRef.current = null;
      }
    };
  }, []);

  const startCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
      setIsCameraActive(true);
    } catch (err: any) {
      console.error(err);
      setError('Unable to access device camera. Please check camera permissions in your browser or upload photos directly.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((track) => track.stop());
      } catch {}
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.95);

    // Release canvas memory immediately
    canvas.width = 0;
    canvas.height = 0;

    const newPage: ScanPageItem = {
      id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dataUrl,
      filter: selectedFilter,
      rotation: 0,
    };

    setPages((prev) => [...prev, newPage]);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      for (const f of files) {
        const validation = await validateUploadedFile(f, 'image/*,.jpg,.jpeg,.png,.webp', 50);
        if (!validation.valid) {
          setError(validation.error || 'Please select valid image files.');
          continue;
        }

        const reader = new FileReader();
        reader.onload = () => {
          setPages((prev) => [
            ...prev,
            {
              id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              dataUrl: reader.result as string,
              filter: selectedFilter,
              rotation: 0,
            },
          ]);
        };
        reader.readAsDataURL(f);
      }
      e.target.value = '';
    }
  };

  const handleRotatePage = (index: number) => {
    const next = [...pages];
    next[index] = { ...next[index], rotation: (next[index].rotation + 90) % 360 };
    setPages(next);
  };

  const handleDeletePage = (index: number) => {
    setPages(pages.filter((_, i) => i !== index));
  };

  const handleCompile = async () => {
    if (pages.length === 0) {
      setError('Capture or upload at least one page to generate a PDF.');
      return;
    }

    stopCamera();
    setIsProcessing(true);
    setError(null);

    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const out = await compileScanPagesToPdf(pages);
      setOutputBuffer(out);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to compile scans into PDF.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    stopCamera();
    setPages([]);
    setOutputBuffer(null);
    setError(null);
  };

  if (isProcessing) {
    return <ProcessingStatus statusMessage="Enhancing scan contrast and compiling PDF document..." />;
  }

  if (outputBuffer) {
    return (
      <DownloadCard
        fileName="scanned-document.pdf"
        fileSize={outputBuffer.byteLength}
        onDownload={() => triggerDownload(outputBuffer, 'scanned-document.pdf')}
        onReset={handleReset}
        downloadLabel="Download Scanned PDF"
        successMessage="Your paper pages have been scanned, enhanced, and compiled into PDF."
        customDetails={[
          { label: 'Scanned Pages', value: pages.length },
          { label: 'Enhancement Filter', value: selectedFilter === 'bw' ? 'B&W Document' : selectedFilter === 'grayscale' ? 'Grayscale' : 'Original' }
        ]}
      />
    );
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Top Controls Bar */}
      <div className="p-4 sm:p-5 bg-white border border-[#dde1f0] rounded-xl flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-center gap-3">
          {!isCameraActive ? (
            <button
              onClick={startCamera}
              className="px-4 h-10 bg-[#101936] hover:bg-[#2f4bff] text-white font-medium text-xs sm:text-sm rounded-lg flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
            >
              <Camera className="w-4 h-4" />
              <span>Open Device Camera</span>
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={capturePhoto}
                className="px-5 h-10 bg-[#16845B] hover:bg-[#13714E] text-white font-medium text-xs sm:text-sm rounded-lg flex items-center gap-2 cursor-pointer shadow-xs"
              >
                <Camera className="w-4 h-4" />
                <span>Snap Page ({pages.length + 1})</span>
              </button>
              <button
                onClick={stopCamera}
                className="px-3 h-10 bg-white border border-[#dde1f0] text-xs font-medium text-[#101936] hover:bg-[#f6f7fb] rounded-lg cursor-pointer transition-colors"
              >
                Close Camera
              </button>
            </div>
          )}

          {/* Upload fallback button */}
          <label className="px-4 h-10 bg-white border border-[#dde1f0] hover:bg-[#f6f7fb] text-xs font-medium text-[#101936] rounded-lg flex items-center gap-2 cursor-pointer transition-colors">
            <Image className="w-4 h-4 text-[#2f4bff]" />
            <span>Upload Photos</span>
            <input type="file" accept="image/*,.jpg,.jpeg,.png,.webp" multiple onChange={handleImageUpload} className="hidden" />
          </label>
        </div>

        {/* Filter selection */}
        <div className="flex items-center gap-1 bg-[#f6f7fb] p-1 rounded-lg border border-[#dde1f0]">
          {[
            { id: 'bw', label: 'B&W Scan' },
            { id: 'grayscale', label: 'Grayscale' },
            { id: 'original', label: 'Color' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setSelectedFilter(f.id as any)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                selectedFilter === f.id
                  ? 'bg-white text-[#2f4bff] font-semibold shadow-2xs'
                  : 'text-[#56608a] hover:text-[#101936]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Camera Viewport */}
      {isCameraActive && (
        <div className="max-w-2xl mx-auto rounded-xl overflow-hidden border border-[#dde1f0] shadow-md relative bg-black aspect-[4/3] flex items-center justify-center">
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
            <button
              onClick={capturePhoto}
              className="w-14 h-14 rounded-full bg-white text-[#2f4bff] flex items-center justify-center shadow-lg ring-4 ring-white/50 cursor-pointer active:scale-95 transition-transform"
            >
              <div className="w-10 h-10 rounded-full border-2 border-[#2f4bff] flex items-center justify-center">
                <Camera className="w-5 h-5" />
              </div>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      )}

      {/* Captured Pages Gallery */}
      {pages.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[#dde1f0] pb-2">
            <h3 className="text-sm font-semibold text-[#101936]">
              Captured Pages ({pages.length})
            </h3>
            <button
              onClick={handleCompile}
              className="px-4 h-9 bg-[#101936] hover:bg-[#2f4bff] text-white font-medium text-xs rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Compile into PDF</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {pages.map((p, idx) => (
              <div
                key={p.id}
                className="bg-white border border-[#dde1f0] rounded-xl p-2.5 shadow-2xs flex flex-col justify-between"
              >
                <div className="relative aspect-[3/4] bg-[#dde1f0] rounded-lg overflow-hidden flex items-center justify-center mb-2">
                  <img
                    src={p.dataUrl}
                    alt={`Scan ${idx + 1}`}
                    className="max-h-full max-w-full object-contain"
                    style={{
                      transform: `rotate(${p.rotation}deg)`,
                      filter: selectedFilter === 'grayscale' ? 'grayscale(100%)' : selectedFilter === 'bw' ? 'contrast(200%) grayscale(100%)' : 'none',
                    }}
                  />
                  <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/60 text-white text-[10px] font-mono">
                    #{idx + 1}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-[#dde1f0]">
                  <button
                    onClick={() => handleRotatePage(idx)}
                    className="p-1 text-[#56608a] hover:text-[#2f4bff] cursor-pointer transition-colors"
                    title="Rotate"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDeletePage(idx)}
                    className="p-1 text-[#56608a] hover:text-red-600 cursor-pointer transition-colors"
                    title="Remove"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
