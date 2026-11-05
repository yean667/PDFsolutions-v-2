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
  Eye
} from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { 
  convertPdfToWordDocx, 
  convertPdfToPowerPoint, 
  convertPdfToExcel, 
  convertPdfToMarkdown,
  extractPdfStructuredPages,
  ExtractedPageData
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
  const [extractedPages, setExtractedPages] = useState<ExtractedPageData[] | null>(null);
  const [activePreviewPage, setActivePreviewPage] = useState<number>(0);
  const [copiedMd, setCopiedMd] = useState(false);
  const [conversionMode, setConversionMode] = useState<'editable' | 'exact'>('editable');
  const [error, setError] = useState<string | null>(null);

  // Suppress UniversalToolWorkspace's redundant top DocumentPreview because ConvertOfficeTool renders its own side-by-side PdfViewer
  useEffect(() => {
    workspace?.setShowPreview(false);
    return () => {
      workspace?.setShowPreview(true);
    };
  }, [workspace]);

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
      accentColor: '#2f4bff',
    },
  }[targetFormat];

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const f = files[0];
    setFile(f);
    setOutputBlob(null);
    setMarkdownContent(null);
    setExtractedPages(null);
    setActivePreviewPage(0);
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
      const pagesPromise = extractPdfStructuredPages(buffer.slice(0), {
        renderPageImages: conversionMode === 'exact',
      }).catch(() => [] as ExtractedPageData[]);

      if (targetFormat === 'word') {
        const [blob, pages] = await Promise.all([
          convertPdfToWordDocx(buffer, { mode: conversionMode }),
          pagesPromise,
        ]);
        setExtractedPages(pages);
        setOutputBlob(blob);
      } else if (targetFormat === 'powerpoint') {
        const [blob, pages] = await Promise.all([
          convertPdfToPowerPoint(buffer, { mode: conversionMode }),
          pagesPromise,
        ]);
        setExtractedPages(pages);
        setOutputBlob(blob);
      } else if (targetFormat === 'excel') {
        const [blob, pages] = await Promise.all([convertPdfToExcel(buffer), pagesPromise]);
        setExtractedPages(pages);
        setOutputBlob(blob);
      } else if (targetFormat === 'markdown') {
        const mdText = await convertPdfToMarkdown(buffer);
        setMarkdownContent(mdText);
        setOutputBlob(new Blob([mdText], { type: 'text/markdown' }));
      }
      setActivePreviewPage(0);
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
    setExtractedPages(null);
    setActivePreviewPage(0);
    setError(null);
    workspace?.setUploadedPdf(null, null);
  };

  // Helper to group page items into lines for Word/PowerPoint preview
  const getPageLines = (page: ExtractedPageData) => {
    if (page.lines && page.lines.length > 0) {
      return page.lines.map((l) => ({
        y: l.y,
        fontSize: l.fontSize,
        text: l.text,
      }));
    }
    const lines: { y: number; fontSize: number; text: string }[] = [];
    let currentLine: { y: number; fontSize: number; text: string } | null = null;
    for (const item of page.items) {
      if (!currentLine) {
        currentLine = { y: item.y, fontSize: item.fontSize, text: item.str };
      } else if (Math.abs(currentLine.y - item.y) < 4) {
        currentLine.text += ' ' + item.str;
        currentLine.fontSize = Math.max(currentLine.fontSize, item.fontSize);
      } else {
        lines.push(currentLine);
        currentLine = { y: item.y, fontSize: item.fontSize, text: item.str };
      }
    }
    if (currentLine) lines.push(currentLine);
    return lines;
  };

  // Helper to group page items into aligned table rows for Excel preview
  const getExcelRows = (page: ExtractedPageData) => {
    if (page.lines && page.lines.length > 0) {
      const multiSegLines = page.lines.filter((l) => l.segments.length >= 2);
      const sourceLines = multiSegLines.length > 0 ? multiSegLines : page.lines;
      const rawXs: number[] = [];
      for (const l of sourceLines) {
        for (const seg of l.segments) rawXs.push(seg.x);
      }
      rawXs.sort((a, b) => a - b);
      const colAnchors: number[] = [];
      for (const xVal of rawXs) {
        if (colAnchors.length === 0 || Math.abs(xVal - colAnchors[colAnchors.length - 1]) > 28) {
          colAnchors.push(xVal);
        } else {
          colAnchors[colAnchors.length - 1] = (colAnchors[colAnchors.length - 1] * 2 + xVal) / 3;
        }
      }
      if (colAnchors.length === 0) colAnchors.push(48);
      const numCols = Math.min(colAnchors.length, 16);

      return page.lines.map((line) => {
        if (line.segments.length === 1 && numCols > 1 && line.segments[0].x <= colAnchors[0] + 35) {
          return [line.segments[0].text];
        }
        const row = new Array(numCols).fill('');
        for (const seg of line.segments) {
          let bestCol = 0;
          let bestDist = Math.abs(seg.x - colAnchors[0]);
          for (let c = 1; c < numCols; c++) {
            const dist = Math.abs(seg.x - colAnchors[c]);
            if (dist < bestDist) {
              bestDist = dist;
              bestCol = c;
            }
          }
          row[bestCol] = row[bestCol] ? `${row[bestCol]} ${seg.text}` : seg.text;
        }
        return row;
      });
    }

    const rowsMap = new Map<number, { x: number; text: string }[]>();
    for (const item of page.items) {
      const rowKey = Math.round(item.y / 8) * 8;
      if (!rowsMap.has(rowKey)) rowsMap.set(rowKey, []);
      rowsMap.get(rowKey)!.push({ x: item.x, text: item.str.trim() });
    }
    const sortedKeys = Array.from(rowsMap.keys()).sort((a, b) => b - a);
    return sortedKeys.map((k) => {
      const items = rowsMap.get(k)!;
      items.sort((a, b) => a.x - b.x);
      return items.map((c) => c.text);
    });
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
    const activePageData = extractedPages?.[activePreviewPage] || extractedPages?.[0];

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
            ...(targetFormat === 'powerpoint' || targetFormat === 'word'
              ? [{ label: 'Conversion Mode', value: conversionMode === 'exact' ? 'Exact Layout' : 'Editable Elements' }]
              : []),
            { label: 'Processing', value: 'Client-Side Export' },
          ]}
        />

        {/* Live preview for Markdown */}
        {markdownContent && (
          <div className="max-w-3xl mx-auto bg-white border border-[#dde1f0] rounded-xl p-6 shadow-2xs">
            <div className="flex items-center justify-between mb-4 border-b border-[#dde1f0] pb-3">
              <h4 className="text-sm font-semibold text-[#101936] flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-[#2f4bff]" />
                <span>Extracted Markdown Preview</span>
              </h4>
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="px-3 py-1.5 rounded-lg bg-[#f6f7fb] hover:bg-[#f6f7fb] border border-[#dde1f0] text-xs font-medium text-[#101936] flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {copiedMd ? <Check className="w-3.5 h-3.5 text-[#16845B]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedMd ? 'Copied to Clipboard' : 'Copy Text'}</span>
              </button>
            </div>
            <pre className="text-xs font-mono text-[#101936] whitespace-pre-wrap max-h-96 overflow-y-auto p-4 bg-[#f6f7fb] rounded-lg border border-[#dde1f0]">
              {markdownContent}
            </pre>
          </div>
        )}

        {/* Live preview for Word (.docx) */}
        {targetFormat === 'word' && extractedPages && extractedPages.length > 0 && (
          <div className="max-w-3xl mx-auto bg-white border border-[#dde1f0] rounded-xl p-6 shadow-2xs">
            <div className="flex items-center justify-between mb-4 border-b border-[#dde1f0] pb-3">
              <h4 className="text-sm font-semibold text-[#101936] flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-[#2f4bff]" />
                <span>
                  Extracted Word Document Preview ({extractedPages.length} {extractedPages.length === 1 ? 'Page' : 'Pages'} · {conversionMode === 'exact' ? 'Exact Layout' : 'Editable'})
                </span>
              </h4>
              <span className="text-xs font-mono text-[#56608a]">{baseName}.docx</span>
            </div>
            <div className="max-h-96 overflow-y-auto p-5 bg-[#f6f7fb] rounded-xl border border-[#dde1f0] space-y-4">
              {extractedPages.map((pg) => (
                <div key={pg.pageNumber} className="bg-white p-4 rounded-lg border border-[#dde1f0] space-y-2.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#56608a] border-b border-[#dde1f0] pb-1 flex items-center justify-between">
                    <span>Page {pg.pageNumber}</span>
                    <span>{Math.round(pg.width)} × {Math.round(pg.height)} pt</span>
                  </div>
                  {pg.blocks && pg.blocks.length > 0 ? (
                    pg.blocks.map((block, bIdx) => {
                      if (block.type === 'table' && block.table) {
                        return (
                          <div key={bIdx} className="overflow-x-auto border border-[#dde1f0] rounded-lg my-2">
                            <table className="w-full border-collapse text-left text-[11px]">
                              <tbody>
                                {block.table.rows.map((r, rIdx) => (
                                  <tr key={rIdx} className={rIdx === 0 ? 'bg-[#f6f7fb] font-semibold text-[#101936]' : 'bg-white'}>
                                    {r.cells.map((c, cIdx) => (
                                      <td key={cIdx} className="border border-[#dde1f0] px-2 py-1 text-[#101936]">
                                        {c.text}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        );
                      }
                      if (block.type === 'paragraph' && block.paragraph) {
                        const p = block.paragraph;
                        return (
                          <p
                            key={bIdx}
                            className={
                              p.headingLevel === 1
                                ? 'text-base font-bold text-[#101936]'
                                : p.headingLevel === 2
                                ? 'text-sm font-semibold text-[#101936]'
                                : p.isBold
                                ? 'text-xs font-semibold text-[#101936]'
                                : 'text-xs text-[#56608a] leading-relaxed'
                            }
                          >
                            {p.text}
                          </p>
                        );
                      }
                      return null;
                    })
                  ) : (
                    <p className="text-xs text-[#56608a] italic">Full-page visual graphic embedded in DOCX.</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Live preview for PowerPoint (.pptx) */}
        {targetFormat === 'powerpoint' && extractedPages && extractedPages.length > 0 && (
          <div className="max-w-3xl mx-auto bg-white border border-[#dde1f0] rounded-xl p-6 shadow-2xs">
            <div className="flex items-center justify-between mb-4 border-b border-[#dde1f0] pb-3">
              <h4 className="text-sm font-semibold text-[#101936] flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-[#2f4bff]" />
                <span>
                  Generated Slide Deck Preview ({extractedPages.length} {extractedPages.length === 1 ? 'Slide' : 'Slides'} · {conversionMode === 'exact' ? 'Exact Layout Mode' : 'Editable Mode'})
                </span>
              </h4>
              <span className="text-xs font-mono text-[#56608a]">{baseName}.pptx</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-96 overflow-y-auto p-1">
              {extractedPages.map((pg) => {
                const lines = getPageLines(pg);
                const slideTitle = lines[0]?.text || `Slide ${pg.pageNumber}`;
                const bullets = lines.slice(1, 8).map((l) => l.text);
                return (
                  <div
                    key={pg.pageNumber}
                    className="aspect-[16/9] bg-[#f6f7fb] border border-[#dde1f0] rounded-xl p-4 flex flex-col justify-between shadow-2xs"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="inline-block px-2 py-0.5 rounded bg-white border border-[#dde1f0] text-[#2f4bff] text-[10px] font-mono font-semibold">
                          Slide {pg.pageNumber}
                        </span>
                        <span className="text-[10px] text-[#56608a]">
                          {conversionMode === 'exact' ? 'High-DPI Visual Slide' : `${pg.blocks?.length || lines.length} Editable Shapes`}
                        </span>
                      </div>
                      <h5 className="text-xs sm:text-sm font-bold text-[#101936] line-clamp-1 mb-1.5">
                        {slideTitle}
                      </h5>
                      {bullets.length > 0 ? (
                        <ul className="space-y-1 text-[11px] text-[#56608a] list-disc list-inside">
                          {bullets.map((b, i) => (
                            <li key={i} className="truncate">
                              {b}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-[11px] text-[#56608a] italic">Full-slide visual layout embedded</p>
                      )}
                    </div>
                    <div className="text-right text-[10px] font-mono text-[#56608a]">
                      {pg.pageNumber} / {extractedPages.length}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Live preview for Excel (.xlsx) */}
        {targetFormat === 'excel' && extractedPages && extractedPages.length > 0 && activePageData && (
          <div className="max-w-3xl mx-auto bg-white border border-[#dde1f0] rounded-xl p-6 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-[#dde1f0] pb-3">
              <h4 className="text-sm font-semibold text-[#101936] flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-[#2f4bff]" />
                <span>Extracted Spreadsheet Preview</span>
              </h4>
              <span className="text-xs font-mono text-[#56608a]">{baseName}.xlsx</span>
            </div>

            {extractedPages.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {extractedPages.map((pg, idx) => (
                  <button
                    key={pg.pageNumber}
                    type="button"
                    onClick={() => setActivePreviewPage(idx)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
                      idx === activePreviewPage
                        ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#2f4bff] font-semibold'
                        : 'border-[#dde1f0] bg-[#f6f7fb] text-[#56608a] hover:bg-white'
                    }`}
                  >
                    Sheet: Page {pg.pageNumber}
                  </button>
                ))}
              </div>
            )}

            <div className="max-h-80 overflow-auto border border-[#dde1f0] rounded-xl bg-white">
              {(() => {
                const rows = getExcelRows(activePageData);
                if (rows.length === 0) {
                  return (
                    <div className="py-8 text-center text-xs text-[#56608a]">
                      No structured rows found on Page {activePageData.pageNumber}.
                    </div>
                  );
                }
                const maxCols = Math.min(12, rows.reduce((m, r) => Math.max(m, r.length), 1));
                return (
                  <table className="w-full border-collapse text-left text-[11px]">
                    <tbody>
                      {rows.slice(0, 35).map((r, rIdx) => (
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
                          {Array.from({ length: maxCols }, (_, cIdx) => (
                            <td
                              key={cIdx}
                              className="border border-[#dde1f0] px-2.5 py-1.5 text-[#101936] max-w-[180px] truncate"
                            >
                              {r[cIdx] ?? ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                );
              })()}
            </div>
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
        <div className="bg-white border border-[#dde1f0] rounded-xl p-3 shadow-2xs">
          <PdfViewer data={buffer} title={file.name} />
        </div>
      </div>

      {/* Right: Conversion Settings */}
      <div className="lg:col-span-5 bg-white border border-[#dde1f0] rounded-xl p-6 space-y-6 shadow-2xs">
        <div className="flex items-center gap-3">
          <div 
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${formatConfig.accentColor}15`, color: formatConfig.accentColor }}
          >
            <IconComp className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[#101936]">
              {formatConfig.name}
            </h3>
            <p className="text-xs text-[#56608a] mt-0.5">{formatConfig.desc}</p>
          </div>
        </div>

        {(targetFormat === 'powerpoint' || targetFormat === 'word') && (
          <div className="space-y-2">
            <label className="text-xs font-semibold text-[#101936] block">
              Conversion Mode
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConversionMode('editable')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  conversionMode === 'editable'
                    ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#101936] ring-1 ring-[#2f4bff]/20'
                    : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]'
                }`}
              >
                <div className="text-xs font-semibold text-[#101936] flex items-center justify-between">
                  <span>Editable Mode</span>
                  {conversionMode === 'editable' && <Check className="w-3.5 h-3.5 text-[#2f4bff]" />}
                </div>
                <p className="text-[11px] text-[#56608a] mt-1 leading-snug">
                  {targetFormat === 'powerpoint'
                    ? 'Editable text boxes, tables & positioned shapes'
                    : 'Editable paragraphs, headings, lists & Word tables'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setConversionMode('exact')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  conversionMode === 'exact'
                    ? 'border-[#2f4bff] bg-[#f6f7fb] text-[#101936] ring-1 ring-[#2f4bff]/20'
                    : 'border-[#dde1f0] bg-white text-[#56608a] hover:bg-[#f6f7fb]'
                }`}
              >
                <div className="text-xs font-semibold text-[#101936] flex items-center justify-between">
                  <span>Exact Layout</span>
                  {conversionMode === 'exact' && <Check className="w-3.5 h-3.5 text-[#2f4bff]" />}
                </div>
                <p className="text-[11px] text-[#56608a] mt-1 leading-snug">
                  {targetFormat === 'powerpoint'
                    ? 'High-DPI slide renders preserving 100% visual layout'
                    : 'Pixel-accurate page layout snapshots inside DOCX'}
                </p>
              </button>
            </div>
          </div>
        )}

        <div className="p-4 rounded-xl bg-[#f6f7fb] border border-[#dde1f0] space-y-2 text-xs text-[#56608a]">
          <p className="font-semibold text-[#101936]">Conversion Details</p>
          <p>• Output Format: <span className="font-mono text-[#2f4bff] font-medium">.{formatConfig.ext}</span></p>
          <p>• Retains paragraphs, headings, tables, and formatting</p>
          <p>• 100% private in-browser generation</p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <button
          onClick={handleConvert}
          className="w-full h-11 bg-[#101936] hover:bg-[#2f4bff] text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
        >
          <Download className="w-4 h-4" />
          <span>Convert to {formatConfig.ext.toUpperCase()}</span>
        </button>
      </div>
    </div>
  );
}
