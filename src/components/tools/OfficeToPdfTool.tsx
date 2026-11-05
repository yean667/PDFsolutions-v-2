import { useState, useEffect, lazy, Suspense } from 'react';
import { FileInput, Tv, FileSpreadsheet, Download, RotateCcw, FileCheck, Check, Eye, Layers } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import {
  convertWordToPdf,
  convertPowerPointToPdf,
  convertExcelToPdf,
  extractDocxContentFromZip,
  extractLegacyBinaryOfficeText,
} from '../../services/convertServices';
import { triggerDownload, formatBytes } from '../../lib/pdfUtils';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';
import { LoadingSpinner } from '../ui/LoadingAnimations';

const PdfViewer = lazy(() => import('../PdfViewer').then((m) => ({ default: m.PdfViewer })));

interface OfficeToPdfToolProps {
  sourceType: 'word' | 'powerpoint' | 'excel';
}

interface ParsedSlidePreview {
  slideNumber: number;
  title: string;
  bullets: string[];
}

interface ParsedSheetPreview {
  name: string;
  rows: string[][];
  totalRows: number;
  totalCols: number;
}

export function OfficeToPdfTool({ sourceType }: OfficeToPdfToolProps) {
  const [file, setFile] = useState<File | null>(null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(null);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Pre-conversion source preview states
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [wordHtmlPreview, setWordHtmlPreview] = useState<string | null>(null);
  const [wordTextPreview, setWordTextPreview] = useState<string | null>(null);
  const [slidesPreview, setSlidesPreview] = useState<ParsedSlidePreview[]>([]);
  const [sheetsPreview, setSheetsPreview] = useState<ParsedSheetPreview[]>([]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);

  const config = {
    word: {
      name: 'Word to PDF',
      accept:
        '.docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword',
      desc: 'Convert Word DOCX documents into clean, standardized PDF files',
      icon: FileInput,
      defaultOrientation: 'portrait' as const,
    },
    powerpoint: {
      name: 'PowerPoint to PDF',
      accept:
        '.pptx,.ppt,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.ms-powerpoint',
      desc: 'Convert PowerPoint presentations into widescreen PDF slides',
      icon: Tv,
      defaultOrientation: 'landscape' as const,
    },
    excel: {
      name: 'Excel to PDF',
      accept:
        '.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel',
      desc: 'Convert Excel spreadsheets into cleanly structured PDF tables',
      icon: FileSpreadsheet,
      defaultOrientation: 'landscape' as const,
    },
  }[sourceType];

  // Parse uploaded Office file for live preview
  useEffect(() => {
    if (!buffer || !file) {
      setWordHtmlPreview(null);
      setWordTextPreview(null);
      setSlidesPreview([]);
      setSheetsPreview([]);
      setActiveSheetIdx(0);
      return;
    }

    let cancelled = false;
    setIsLoadingPreview(true);

    (async () => {
      try {
        const cloned = buffer.slice(0);
        if (sourceType === 'word') {
          try {
            const { default: mammoth } = await import('mammoth');
            const [htmlRes, textRes] = await Promise.all([
              mammoth.convertToHtml({ arrayBuffer: cloned.slice(0) }).catch(() => ({ value: '' })),
              mammoth.extractRawText({ arrayBuffer: cloned.slice(0) }).catch(() => ({ value: '' })),
            ]);
            let htmlVal = htmlRes.value?.trim() || null;
            let textVal = textRes.value?.trim() || null;

            if (!htmlVal && !textVal) {
              const safeBytes = new Uint8Array(cloned.slice(0));
              const zipExtracted = await extractDocxContentFromZip(safeBytes);
              if (zipExtracted.text) {
                textVal = zipExtracted.text;
              } else if (zipExtracted.images.length > 0) {
                textVal = `Document contains ${zipExtracted.images.length} embedded image${zipExtracted.images.length === 1 ? '' : 's'} ready for PDF conversion.`;
              } else {
                const legacyText = extractLegacyBinaryOfficeText(safeBytes);
                textVal = legacyText || 'Document loaded and ready for PDF conversion.';
              }
            }

            if (!cancelled) {
              setWordHtmlPreview(htmlVal);
              setWordTextPreview(textVal);
            }
          } catch {
            if (!cancelled) {
              setWordHtmlPreview(null);
              setWordTextPreview('Document loaded and ready for conversion.');
            }
          }
        } else if (sourceType === 'powerpoint') {
          const parsedSlides: ParsedSlidePreview[] = [];
          try {
            const { default: JSZip } = await import('jszip');
            const zip = await JSZip.loadAsync(cloned);
            const slideFiles: { name: string }[] = [];
            zip.folder('ppt/slides')?.forEach((relPath) => {
              if (relPath.endsWith('.xml') && relPath.startsWith('slide')) {
                slideFiles.push({ name: relPath });
              }
            });
            slideFiles.sort((a, b) => {
              const numA = parseInt(a.name.replace(/\D/g, ''), 10) || 0;
              const numB = parseInt(b.name.replace(/\D/g, ''), 10) || 0;
              return numA - numB;
            });

            for (let i = 0; i < slideFiles.length; i++) {
              let title = `Slide ${i + 1}`;
              const bullets: string[] = [];
              const slideEntry = zip.file(`ppt/slides/${slideFiles[i].name}`);
              if (slideEntry) {
                const xml = await slideEntry.async('text');
                const pMatches = xml.match(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/gi) || [];
                const paragraphs: string[] = [];
                for (const pBlock of pMatches) {
                  const tMatches = pBlock.match(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/gi) || [];
                  const combined = tMatches
                    .map((m) => m.replace(/<\/?[^>]+(>|$)/g, ''))
                    .join('')
                    .replace(/\s+/g, ' ')
                    .trim();
                  if (combined) paragraphs.push(combined);
                }
                if (paragraphs.length > 0) {
                  title = paragraphs[0];
                  paragraphs.slice(1).forEach((b) => bullets.push(b));
                }
              }
              parsedSlides.push({ slideNumber: i + 1, title, bullets });
            }
          } catch {
            // Fallback if binary .ppt
          }
          if (!cancelled) {
            setSlidesPreview(parsedSlides);
          }
        } else if (sourceType === 'excel') {
          const parsedSheets: ParsedSheetPreview[] = [];
          try {
            const XLSX = await import('xlsx');
            const wb = XLSX.read(cloned, { type: 'array', cellDates: true, cellNF: true });
            for (const sheetName of wb.SheetNames) {
              const sheet = wb.Sheets[sheetName];
              if (!sheet) continue;
              const rawRows: any[][] = XLSX.utils.sheet_to_json(sheet, {
                header: 1,
                raw: false,
                defval: '',
              });
              const nonEmptyRows = rawRows.filter((r) =>
                Array.isArray(r) && r.some((cell) => String(cell ?? '').trim() !== '')
              );
              const maxCols = nonEmptyRows.reduce((acc, r) => Math.max(acc, r.length), 0);
              const previewCols = Math.min(maxCols, 12);
              const previewRows = nonEmptyRows.slice(0, 40).map((r) =>
                Array.from({ length: previewCols }, (_, c) => String(r[c] ?? ''))
              );
              parsedSheets.push({
                name: sheetName,
                rows: previewRows,
                totalRows: nonEmptyRows.length,
                totalCols: maxCols,
              });
            }
          } catch {
            // Ignore preview parse failure
          }
          if (!cancelled) {
            setSheetsPreview(parsedSheets);
            setActiveSheetIdx(0);
          }
        }
      } finally {
        if (!cancelled) setIsLoadingPreview(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [buffer, file, sourceType]);

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const f = files[0];
    setFile(f);
    setOutputBuffer(null);
    setError(null);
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
      <div className="space-y-6 animate-fade-in font-sans">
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

        {/* Converted PDF Live Preview */}
        <div className="bg-white border border-[#dde1f0] rounded-xl p-4 shadow-2xs">
          <h3 className="text-xs uppercase tracking-wider font-semibold text-[#56608a] mb-3 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-[#2f4bff]" />
            <span>Converted PDF Preview</span>
          </h3>
          <Suspense fallback={<div className="py-8 flex justify-center"><LoadingSpinner size="md" label="Rendering PDF preview..." /></div>}>
            <PdfViewer data={outputBuffer} title={`${baseName}.pdf`} />
          </Suspense>
        </div>
      </div>
    );
  }

  const IconComp = config.icon;
  const activeSheet = sheetsPreview[activeSheetIdx] || sheetsPreview[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-sans">
      {/* Left: Uploaded Office Document Live Content Preview (7 cols) */}
      <div className="lg:col-span-7 bg-white border border-[#dde1f0] rounded-xl p-5 shadow-2xs space-y-3">
        <div className="flex items-center justify-between border-b border-[#dde1f0] pb-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#56608a]">
            <Eye className="w-3.5 h-3.5 text-[#2f4bff]" />
            <span>Source Document Preview</span>
          </div>
          <span className="text-xs font-mono text-[#56608a]">{formatBytes(file.size)}</span>
        </div>

        {isLoadingPreview ? (
          <div className="py-16 flex flex-col items-center justify-center text-xs text-[#56608a]">
            <div className="w-6 h-6 border-2 border-[#2f4bff] border-t-transparent rounded-full animate-spin mb-2" />
            <span>Extracting document preview...</span>
          </div>
        ) : sourceType === 'word' ? (
          <div className="max-h-[460px] overflow-y-auto bg-[#f6f7fb] border border-[#dde1f0] rounded-xl p-6 text-sm text-[#101936] leading-relaxed">
            {wordHtmlPreview ? (
              <div
                className="prose prose-sm max-w-none space-y-2 [&_h1]:text-lg [&_h1]:font-bold [&_h2]:text-base [&_h2]:font-semibold [&_p]:text-xs [&_p]:leading-relaxed [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-[#dde1f0] [&_td]:p-1.5 [&_th]:border [&_th]:border-[#dde1f0] [&_th]:p-1.5 [&_th]:bg-[#f6f7fb]"
                dangerouslySetInnerHTML={{ __html: wordHtmlPreview }}
              />
            ) : wordTextPreview ? (
              <pre className="text-xs font-sans whitespace-pre-wrap text-[#101936]">{wordTextPreview}</pre>
            ) : (
              <p className="text-xs text-[#56608a] text-center py-8">
                Word document loaded ({file.name}). Click Convert to PDF to generate your PDF document.
              </p>
            )}
          </div>
        ) : sourceType === 'powerpoint' ? (
          <div className="max-h-[460px] overflow-y-auto space-y-3 pr-1">
            {slidesPreview.length > 0 ? (
              slidesPreview.map((slide) => (
                <div
                  key={slide.slideNumber}
                  className="aspect-[16/9] bg-[#f6f7fb] border border-[#dde1f0] rounded-xl p-5 flex flex-col justify-between shadow-2xs"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="px-2 py-0.5 rounded bg-[#f6f7fb] text-[#2f4bff] text-[10px] font-mono font-semibold">
                        Slide {slide.slideNumber} of {slidesPreview.length}
                      </span>
                    </div>
                    <h4 className="text-sm sm:text-base font-bold text-[#101936] mb-2">{slide.title}</h4>
                    {slide.bullets.length > 0 ? (
                      <ul className="space-y-1 text-xs text-[#56608a] list-disc list-inside">
                        {slide.bullets.map((b, idx) => (
                          <li key={idx} className="truncate">
                            {b}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-[#56608a] italic">Visual slide content</p>
                    )}
                  </div>
                  <div className="text-right text-[10px] font-mono text-[#56608a]">
                    {slide.slideNumber} / {slidesPreview.length}
                  </div>
                </div>
              ))
            ) : (
              <div className="py-12 text-center text-xs text-[#56608a] bg-[#f6f7fb] rounded-xl border border-[#dde1f0]">
                Presentation loaded ({file.name}). Ready to convert slides to PDF.
              </div>
            )}
          </div>
        ) : (
          /* Excel Spreadsheet Table Preview */
          <div className="space-y-3">
            {sheetsPreview.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {sheetsPreview.map((sh, idx) => (
                  <button
                    key={sh.name}
                    type="button"
                    onClick={() => setActiveSheetIdx(idx)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
                      idx === activeSheetIdx
                        ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] font-semibold'
                        : 'border-[#dde1f0] bg-[#f6f7fb] text-[#56608a] hover:bg-white'
                    }`}
                  >
                    {sh.name} ({sh.totalRows} rows)
                  </button>
                ))}
              </div>
            )}

            {activeSheet && activeSheet.rows.length > 0 ? (
              <div className="max-h-[400px] overflow-auto border border-[#dde1f0] rounded-xl bg-white">
                <table className="w-full border-collapse text-left text-[11px]">
                  <tbody>
                    {activeSheet.rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className={
                          rIdx === 0
                            ? 'bg-[#f6f7fb] font-semibold text-[#101936] sticky top-0'
                            : rIdx % 2 === 1
                            ? 'bg-[#f6f7fb]'
                            : 'bg-white'
                        }
                      >
                        <td className="border border-[#dde1f0] px-2 py-1 text-[10px] font-mono text-[#56608a] bg-[#f6f7fb] text-center w-8">
                          {rIdx + 1}
                        </td>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="border border-[#dde1f0] px-2.5 py-1.5 text-[#101936] max-w-[180px] truncate"
                            title={cell}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {activeSheet.totalRows > 40 && (
                  <div className="px-3 py-2 bg-[#f6f7fb] border-t border-[#dde1f0] text-[11px] text-[#56608a] text-center">
                    Showing first 40 of {activeSheet.totalRows} rows ({activeSheet.totalCols} columns) — all rows will be included in the PDF.
                  </div>
                )}
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-[#56608a] bg-[#f6f7fb] rounded-xl border border-[#dde1f0]">
                Spreadsheet loaded ({file.name}). Ready to convert to PDF.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Conversion Controls (5 cols) */}
      <div className="lg:col-span-5 bg-white border border-[#dde1f0] rounded-xl p-6 shadow-2xs space-y-6">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#f6f7fb] border border-[#2f4bff]/20 text-[#2f4bff] flex items-center justify-center shrink-0">
            <IconComp className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-[#101936] truncate">
              {file.name}
            </h3>
            <p className="text-xs text-[#56608a]">
              {sourceType === 'word' && 'Word Document · Ready for PDF export'}
              {sourceType === 'powerpoint' &&
                `${slidesPreview.length || 1} ${slidesPreview.length === 1 ? 'slide' : 'slides'} detected · Widescreen PDF`}
              {sourceType === 'excel' &&
                `${sheetsPreview.length || 1} ${sheetsPreview.length === 1 ? 'worksheet' : 'worksheets'} detected · Auto-paginated table PDF`}
            </p>
          </div>
        </div>

        {sourceType === 'excel' && (
          <div>
            <label className="text-xs font-semibold text-[#101936] block mb-2">
              Page Orientation
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setOrientation('landscape')}
                className={`p-3 rounded-lg border text-xs font-medium flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  orientation === 'landscape'
                    ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] font-semibold'
                    : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]'
                }`}
              >
                Landscape (Best for tables)
              </button>
              <button
                type="button"
                onClick={() => setOrientation('portrait')}
                className={`p-3 rounded-lg border text-xs font-medium flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  orientation === 'portrait'
                    ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] font-semibold'
                    : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]'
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

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            onClick={handleConvert}
            className="flex-1 h-11 bg-[#101936] hover:bg-[#2f4bff] text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>Convert to PDF</span>
          </button>
          <button
            onClick={handleReset}
            className="px-4 h-11 border border-[#dde1f0] rounded-lg text-xs font-medium text-[#101936] hover:bg-[#f6f7fb] cursor-pointer transition-colors"
          >
            Change File
          </button>
        </div>
      </div>
    </div>
  );
}
