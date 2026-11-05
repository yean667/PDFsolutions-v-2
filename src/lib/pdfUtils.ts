import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';
import { 
  pdfjsLib, 
  CMAP_URL, 
  CMAP_PACKED, 
  isBufferDetached, 
  safeCloneArrayBuffer, 
  safeCloneUint8Array, 
  getSafePdfBytes,
  createPdfLoadingTask,
  cleanupPdfDocument 
} from './pdfjsConfig';
import { safeDrawText, safeWidthOfText, sanitizeForWinAnsi } from './unicodePdf';

/**
 * Format raw bytes into human-readable string (KB, MB, GB)
 */
export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

/**
 * Validates PDF binary data for integrity.
 * Ensures valid %PDF- magic bytes, %%EOF trailer, and parseable document structure.
 */
export async function validatePdfBytes(
  data: Uint8Array | ArrayBuffer | Blob | { outputBuffer: Uint8Array }
): Promise<{ valid: boolean; error?: string; pageCount?: number }> {
  try {
    let raw: any = data;
    if (raw && typeof raw === 'object' && 'outputBuffer' in raw) {
      raw = raw.outputBuffer;
    }

    let bytes: Uint8Array;
    if (raw instanceof Uint8Array) {
      if (isBufferDetached(raw)) {
        return { valid: false, error: 'Document data buffer is detached or empty.' };
      }
      bytes = raw;
    } else if (raw instanceof ArrayBuffer) {
      if (isBufferDetached(raw)) {
        return { valid: false, error: 'Document data ArrayBuffer is detached.' };
      }
      bytes = new Uint8Array(raw);
    } else if (raw instanceof Blob) {
      const buffer = await raw.arrayBuffer();
      bytes = new Uint8Array(buffer);
    } else {
      return { valid: false, error: 'Input is not a valid binary buffer or Blob.' };
    }

    if (bytes.length < 32) {
      return { valid: false, error: 'File size too small to be a valid PDF document.' };
    }

    // Check for %PDF- header in the first 1024 bytes
    const headerLimit = Math.min(bytes.length, 1024);
    let hasHeader = false;
    for (let i = 0; i <= headerLimit - 5; i++) {
      if (
        bytes[i] === 0x25 && // %
        bytes[i + 1] === 0x50 && // P
        bytes[i + 2] === 0x44 && // D
        bytes[i + 3] === 0x46 && // F
        bytes[i + 4] === 0x2d // -
      ) {
        hasHeader = true;
        break;
      }
    }

    if (!hasHeader) {
      return { valid: false, error: 'Document missing standard %PDF- magic signature.' };
    }

    // Check for %%EOF marker in the last 2048 bytes
    const eofStart = Math.max(0, bytes.length - 2048);
    let hasEof = false;
    for (let i = eofStart; i <= bytes.length - 5; i++) {
      if (
        bytes[i] === 0x25 && // %
        bytes[i + 1] === 0x25 && // %
        bytes[i + 2] === 0x45 && // E
        bytes[i + 3] === 0x4f && // O
        bytes[i + 4] === 0x46 // F
      ) {
        hasEof = true;
        break;
      }
    }

    if (!hasEof) {
      return { valid: false, error: 'Document missing standard %%EOF trailer signature.' };
    }

    // Structural validation via PDFDocument using safe copy
    const safeCopy = bytes.slice(0);
    const pdfDoc = await PDFDocument.load(safeCopy, { ignoreEncryption: true });
    const pageCount = pdfDoc.getPageCount();

    return { valid: true, pageCount };
  } catch (err: any) {
    return { valid: false, error: err?.message || 'Failed to parse PDF document structure.' };
  }
}

/**
 * Downloads a binary PDF or file in the browser with guaranteed binary safety.
 * Protects against truncated streams, offset corruption, detached buffers, and MIME issues.
 */
export async function triggerDownload(
  data: Uint8Array | ArrayBuffer | Blob | { outputBuffer: Uint8Array },
  filename: string,
  mimeType = 'application/pdf'
) {
  // Automatically unwrap result objects that hold outputBuffer
  let raw: any = data;
  if (raw && typeof raw === 'object' && 'outputBuffer' in raw && !(raw instanceof Uint8Array) && !(raw instanceof ArrayBuffer) && !(raw instanceof Blob)) {
    raw = raw.outputBuffer;
  }

  if (!raw) {
    throw new Error('Download failed: No binary data provided.');
  }

  if (isBufferDetached(raw)) {
    throw new Error('Download failed: Cannot download a detached or invalidated ArrayBuffer.');
  }

  let blob: Blob;
  if (raw instanceof Blob) {
    blob = raw.type === mimeType ? raw : new Blob([raw], { type: mimeType });
  } else if (raw instanceof Uint8Array) {
    if (raw.byteLength === 0) {
      throw new Error('Download failed: Generated document is 0 bytes.');
    }
    const cleanBytes = new Uint8Array(raw.byteLength);
    cleanBytes.set(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
    blob = new Blob([cleanBytes], { type: mimeType });
  } else if (raw instanceof ArrayBuffer) {
    if (raw.byteLength === 0) {
      throw new Error('Download failed: Generated document is 0 bytes.');
    }
    const cleanBytes = new Uint8Array(raw.byteLength);
    cleanBytes.set(new Uint8Array(raw));
    blob = new Blob([cleanBytes], { type: mimeType });
  } else {
    throw new Error('Unsupported binary data type for download.');
  }

  // If PDF, validate binary integrity first
  if (mimeType === 'application/pdf') {
    const validation = await validatePdfBytes(blob);
    if (!validation.valid) {
      console.warn('PDF validation warning before download:', validation.error);
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();

  // Allow download manager plenty of time to finish reading the Blob before revoking
  setTimeout(() => {
    try {
      if (document.body.contains(a)) {
        document.body.removeChild(a);
      }
      URL.revokeObjectURL(url);
    } catch (_) {}
  }, 60000);
}

/**
 * Parse page count from PDF ArrayBuffer or Uint8Array
 */
export async function getPdfPageCount(buffer: ArrayBuffer | Uint8Array): Promise<number> {
  const safeData = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : safeCloneArrayBuffer(buffer);
  const pdfDoc = await PDFDocument.load(safeData, { ignoreEncryption: true });
  return pdfDoc.getPageCount();
}

/**
 * Render a single PDF page thumbnail to data URL for visual previews
 */
export async function renderPdfPageThumbnail(
  buffer: ArrayBuffer | Uint8Array,
  pageNumber = 1,
  scale = 0.5
): Promise<string> {
  let pdf: pdfjsLib.PDFDocumentProxy | null = null;
  try {
    const safeData = await getSafePdfBytes(buffer);
    const loadingTask = createPdfLoadingTask(safeData);
    pdf = await loadingTask.promise;
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not get canvas context');

    canvas.height = Math.floor(viewport.height);
    canvas.width = Math.floor(viewport.width);

    // Pre-fill clean white background
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: context,
      viewport: viewport,
      canvas: canvas as unknown as HTMLCanvasElement,
    }).promise;

    return canvas.toDataURL('image/jpeg', 0.85);
  } catch (err) {
    console.error('Error rendering page thumbnail:', err);
    return '';
  } finally {
    cleanupPdfDocument(pdf);
  }
}

/**
 * Render all or selected PDF pages to images (PDF to JPG)
 */
export interface ConvertedPage {
  pageNumber: number;
  dataUrl: string;
  blob: Blob;
  width: number;
  height: number;
}

export async function convertPdfToImages(
  buffer: ArrayBuffer | Uint8Array,
  selectedPages?: number[],
  onProgress?: (current: number, total: number) => void,
  quality: 'high' | 'medium' = 'high'
): Promise<ConvertedPage[]> {
  let pdf: pdfjsLib.PDFDocumentProxy | null = null;
  try {
    const safeData = await getSafePdfBytes(buffer);
    const loadingTask = createPdfLoadingTask(safeData);
    pdf = await loadingTask.promise;
    const totalPages = pdf.numPages;
    const pagesToProcess =
      selectedPages && selectedPages.length > 0
        ? selectedPages.filter((p) => p >= 1 && p <= totalPages)
        : Array.from({ length: totalPages }, (_, i) => i + 1);

    const results: ConvertedPage[] = [];
    const renderScale = quality === 'medium' ? 1.5 : 2.0;
    const jpegQuality = quality === 'medium' ? 0.8 : 0.92;

    for (let idx = 0; idx < pagesToProcess.length; idx++) {
      const pageNum = pagesToProcess[idx];
      if (onProgress) onProgress(idx + 1, pagesToProcess.length);

      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: renderScale });
      const canvasWidth = Math.max(1, Math.floor(viewport.width));
      const canvasHeight = Math.max(1, Math.floor(viewport.height));

      let renderedInBrowser = false;

      if (typeof document !== 'undefined') {
        try {
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          if (context) {
            canvas.width = canvasWidth;
            canvas.height = canvasHeight;

            context.fillStyle = '#FFFFFF';
            context.fillRect(0, 0, canvas.width, canvas.height);

            await page.render({
              canvasContext: context,
              viewport: viewport,
              canvas: canvas as unknown as HTMLCanvasElement,
            }).promise;

            const dataUrl = canvas.toDataURL('image/jpeg', jpegQuality);
            if (dataUrl && dataUrl.startsWith('data:image/jpeg')) {
              const blob = await new Promise<Blob>((resolve) => {
                if (typeof canvas.toBlob === 'function') {
                  canvas.toBlob(
                    (b) => {
                      if (b && b.size > 0) {
                        resolve(b);
                      } else {
                        const b64 = dataUrl.split(',')[1] || '';
                        const bin = atob(b64);
                        const arr = new Uint8Array(bin.length);
                        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
                        resolve(new Blob([arr], { type: 'image/jpeg' }));
                      }
                    },
                    'image/jpeg',
                    jpegQuality
                  );
                } else {
                  const b64 = dataUrl.split(',')[1] || '';
                  const bin = atob(b64);
                  const arr = new Uint8Array(bin.length);
                  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
                  resolve(new Blob([arr], { type: 'image/jpeg' }));
                }
              });

              results.push({
                pageNumber: pageNum,
                dataUrl,
                blob,
                width: canvasWidth,
                height: canvasHeight,
              });
              renderedInBrowser = true;
              canvas.width = 0;
              canvas.height = 0;
            }
          }
        } catch {
          // Fall back to Node canvas below if in headless test environment
        }
      }

      if (!renderedInBrowser) {
        const napi = await getNodeCanvas();
        if (napi && typeof napi.createCanvas === 'function') {
          const canvas = napi.createCanvas(canvasWidth, canvasHeight);
          const context = canvas.getContext('2d');
          context.fillStyle = '#FFFFFF';
          context.fillRect(0, 0, canvasWidth, canvasHeight);

          await page.render({
            canvasContext: context as any,
            viewport: viewport,
            canvas: canvas as any,
          }).promise;

          const jpgBuf: Uint8Array = canvas.toBuffer('image/jpeg', Math.round(jpegQuality * 100));
          const jpgBytes = new Uint8Array(jpgBuf);
          const b64 = Buffer.from(jpgBytes).toString('base64');
          const dataUrl = `data:image/jpeg;base64,${b64}`;
          const blob = new Blob([jpgBytes], { type: 'image/jpeg' });

          results.push({
            pageNumber: pageNum,
            dataUrl,
            blob,
            width: canvasWidth,
            height: canvasHeight,
          });
        }
      }
      try {
        page.cleanup();
      } catch {}
    }

    return results;
  } finally {
    cleanupPdfDocument(pdf);
  }
}

/**
 * Bundle multiple blobs into a ZIP file
 */
export async function createZipBundle(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  files.forEach((f) => {
    zip.file(f.name, f.blob);
  });
  return await zip.generateAsync({ type: 'blob' });
}

import { compressPdfEngine, type CompressResult, type CompressionLevel } from './pdfCompressor';
export type { CompressResult, CompressionLevel };

export async function compressPdfDocument(
  buffer: ArrayBuffer | Uint8Array,
  level: CompressionLevel = 'recommended'
): Promise<CompressResult> {
  return compressPdfEngine(buffer, level);
}

/**
 * Merge multiple PDF documents into one
 * Supports input files as:
 * - { buffer: ArrayBuffer | Uint8Array; name?: string }
 * - ArrayBuffer
 * - Uint8Array
 */
export async function mergePdfDocuments(
  files: (ArrayBuffer | Uint8Array | { buffer: ArrayBuffer | Uint8Array; name?: string })[],
  onProgress?: (current: number, total: number) => void
): Promise<Uint8Array> {
  if (files.length === 0) throw new Error('At least one PDF file is required to merge');
  const mergedPdf = await PDFDocument.create();

  for (let i = 0; i < files.length; i++) {
    if (onProgress) onProgress(i + 1, files.length);
    const item = files[i];
    const rawBuffer = item && typeof item === 'object' && 'buffer' in item && !(item instanceof Uint8Array) && !(item instanceof ArrayBuffer)
      ? item.buffer
      : (item as ArrayBuffer | Uint8Array);

    const safeData = rawBuffer instanceof Uint8Array ? safeCloneUint8Array(rawBuffer) : safeCloneArrayBuffer(rawBuffer);
    try {
      const sourcePdf = await PDFDocument.load(safeData, { ignoreEncryption: true });
      const copiedPages = await mergedPdf.copyPages(sourcePdf, sourcePdf.getPageIndices());
      copiedPages.forEach((page) => mergedPdf.addPage(page));
    } catch (err: any) {
      const itemName = (item && typeof item === 'object' && 'name' in item && item.name) ? item.name : `Document #${i + 1}`;
      throw new Error(`Failed to merge "${itemName}": ${err?.message || 'corrupted or encrypted PDF'}`);
    }
  }

  return await mergedPdf.save();
}

/**
 * Split PDF: Extract specified page ranges
 * (e.g. ranges: [1, 2, 5] -> 1-indexed page numbers)
 */
export async function splitPdfDocument(
  buffer: ArrayBuffer | Uint8Array,
  selectedPageNumbers: number[]
): Promise<Uint8Array> {
  if (selectedPageNumbers.length === 0) throw new Error('Select at least one page to extract');
  const safeData = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : safeCloneArrayBuffer(buffer);
  const sourcePdf = await PDFDocument.load(safeData, { ignoreEncryption: true });
  const totalPages = sourcePdf.getPageCount();

  const validPages = selectedPageNumbers
    .filter((p) => p >= 1 && p <= totalPages)
    .map((p) => p - 1); // convert to 0-indexed

  if (validPages.length === 0) throw new Error('No valid pages found in range');

  const newPdf = await PDFDocument.create();
  const copiedPages = await newPdf.copyPages(sourcePdf, validPages);
  copiedPages.forEach((page) => newPdf.addPage(page));

  return await newPdf.save();
}

/**
 * Parse page range string (e.g., "1-3, 5, 8-10") into array of numbers
 */
export function parsePageRangeString(rangeStr: string, totalPages: number): number[] {
  const pages = new Set<number>();
  const parts = rangeStr.split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-');
      const start = parseInt(startStr, 10);
      const end = parseInt(endStr, 10);
      if (!isNaN(start) && !isNaN(end)) {
        const min = Math.max(1, Math.min(start, end));
        const max = Math.min(totalPages, Math.max(start, end));
        for (let i = min; i <= max; i++) {
          pages.add(i);
        }
      }
    } else {
      const num = parseInt(part, 10);
      if (!isNaN(num) && num >= 1 && num <= totalPages) {
        pages.add(num);
      }
    }
  }

  return Array.from(pages).sort((a, b) => a - b);
}

/**
 * Rotate PDF pages by 90, 180, or 270 degrees
 * pageRotations is a map of 1-indexed pageNumber -> additional angle to add
 */
export async function rotatePdfDocument(
  buffer: ArrayBuffer | Uint8Array,
  pageRotations: Record<number, number>
): Promise<Uint8Array> {
  const safeData = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : safeCloneArrayBuffer(buffer);
  const pdfDoc = await PDFDocument.load(safeData, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();

  pages.forEach((page, index) => {
    const pageNum = index + 1;
    const addedAngle = pageRotations[pageNum] || 0;
    if (addedAngle !== 0) {
      const currentAngle = page.getRotation().angle;
      const newAngle = (currentAngle + addedAngle) % 360;
      page.setRotation(degrees(newAngle));
    }
  });

  return await pdfDoc.save();
}

/**
 * Add Watermark to PDF
 */
export interface WatermarkOptions {
  type?: 'text' | 'image';
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  color?: string; // hex color e.g. "#DC2626" or "slate" | "red" | "blue" | "purple"
  bold?: boolean;
  italic?: boolean;

  // Image watermark options
  imageDataUrl?: string;
  mimeType?: 'image/png' | 'image/jpeg';

  // Normalized placement coordinates (0..1 relative to page bounds)
  x?: number;
  y?: number;
  width?: number;
  height?: number;

  opacity: number; // 0.0 to 1.0
  rotation: number; // in degrees e.g. -45, 0, 45, 90
  position?: 'center' | 'top' | 'bottom' | 'diagonal' | 'custom';
  targetPages: 'all' | 'first' | 'odd' | 'even' | 'custom';
  customPages?: number[];
}

/**
 * Render typed text watermark into a high-DPI transparent PNG canvas buffer
 */
async function renderTextWatermarkToPngBytes(
  text: string,
  widthPt: number,
  heightPt: number,
  fontFamily?: string,
  fontSizePt?: number,
  color?: string,
  bold?: boolean,
  italic?: boolean
): Promise<Uint8Array | null> {
  try {
    if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
      await (document as any).fonts.ready.catch(() => {});
    }

    const dpr = 4; // 288 DPI high resolution
    const safeW = Math.max(16, Math.round(widthPt * dpr));
    const safeH = Math.max(12, Math.round(heightPt * dpr));

    const canvas = document.createElement('canvas');
    canvas.width = safeW;
    canvas.height = safeH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, safeW, safeH);
    ctx.save();
    ctx.scale(dpr, dpr);

    const fSize = Math.max(10, fontSizePt || 36);
    const fontStyle = italic ? 'italic' : 'normal';
    const fontWeight = bold ? '700' : '400';
    const fontFam = fontFamily || 'Inter, sans-serif';

    ctx.font = `${fontStyle} ${fontWeight} ${fSize}px ${fontFam}`;

    let fillColor = color || '#334155';
    if (color === 'slate') fillColor = '#334155';
    if (color === 'blue') fillColor = '#2563EB';
    if (color === 'red') fillColor = '#DC2626';
    if (color === 'purple') fillColor = '#7C3AED';

    ctx.fillStyle = fillColor;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';

    const lines = (text || 'WATERMARK').split(/\r?\n/);
    const lineHeight = fSize * 1.2;
    const totalHeight = lines.length * lineHeight;
    const startY = (heightPt - totalHeight) / 2 + lineHeight / 2;

    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], widthPt / 2, startY + i * lineHeight);
    }

    ctx.restore();

    const dataUrl = canvas.toDataURL('image/png');
    const base64 = dataUrl.split(',')[1];
    const binaryStr = atob(base64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    return bytes;
  } catch (err) {
    console.error('Failed to render text watermark to PNG:', err);
    return null;
  }
}

export async function watermarkPdfDocument(
  buffer: ArrayBuffer | Uint8Array,
  options: WatermarkOptions
): Promise<Uint8Array> {
  const safeData = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : safeCloneArrayBuffer(buffer);
  const pdfDoc = await PDFDocument.load(safeData, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();

  if (pages.length === 0) {
    throw new Error('PDF document contains no pages.');
  }

  // Pre-decode image or render text
  let cachedEmbeddedImg: any = null;

  for (let index = 0; index < pages.length; index++) {
    const pageNum = index + 1;

    // Filter target pages
    if (options.targetPages === 'first' && pageNum !== 1) continue;
    if (options.targetPages === 'odd' && pageNum % 2 === 0) continue;
    if (options.targetPages === 'even' && pageNum % 2 !== 0) continue;
    if (options.targetPages === 'custom' && Array.isArray(options.customPages) && !options.customPages.includes(pageNum)) continue;

    const page = pages[index];

    // Page visual dimensions and orientation
    const baseBox = page.getCropBox() ?? page.getMediaBox();
    const boxX = baseBox.x;
    const boxY = baseBox.y;
    const boxW = baseBox.width;
    const boxH = baseBox.height;
    const pageRotation = ((page.getRotation().angle % 360) + 360) % 360;
    const isSideways = pageRotation === 90 || pageRotation === 270;
    const visualW = isSideways ? boxH : boxW;
    const visualH = isSideways ? boxW : boxH;

    // Normalized bounds (0..1)
    let normX = options.x ?? 0.15;
    let normY = options.y ?? 0.4;
    let normW = options.width ?? 0.7;
    let normH = options.height ?? 0.2;
    let rotationAngle = options.rotation ?? 0;

    if (options.position === 'top') {
      normX = options.x ?? 0.15;
      normY = options.y ?? 0.05;
      normW = options.width ?? 0.7;
      normH = options.height ?? 0.12;
      rotationAngle = options.rotation ?? 0;
    } else if (options.position === 'bottom') {
      normX = options.x ?? 0.15;
      normY = options.y ?? 0.83;
      normW = options.width ?? 0.7;
      normH = options.height ?? 0.12;
      rotationAngle = options.rotation ?? 0;
    } else if (options.position === 'diagonal' && options.x === undefined) {
      normX = 0.1;
      normY = 0.35;
      normW = 0.8;
      normH = 0.3;
      rotationAngle = options.rotation ?? -45;
    }

    const wPt = Math.max(10, normW * visualW);
    const hPt = Math.max(10, normH * visualH);

    // Embed content image
    if (!cachedEmbeddedImg) {
      if (options.type === 'image' && options.imageDataUrl) {
        const trimmed = options.imageDataUrl.trim();
        const isJpegHeader = /^data:image\/jpe?g/i.test(trimmed);
        const base64Data = trimmed.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
        const binaryStr = atob(base64Data);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);

        const isPngMagic = bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
        cachedEmbeddedImg = (isPngMagic || (!isJpegHeader && options.mimeType === 'image/png'))
          ? await pdfDoc.embedPng(bytes)
          : await pdfDoc.embedJpg(bytes);
      } else {
        const textPng = await renderTextWatermarkToPngBytes(
          options.text || 'WATERMARK',
          wPt,
          hPt,
          options.fontFamily,
          options.fontSize,
          options.color,
          options.bold,
          options.italic
        );
        if (textPng) {
          cachedEmbeddedImg = await pdfDoc.embedPng(textPng);
        }
      }
    }

    if (cachedEmbeddedImg) {
      // Calculate rotated visual center in PDF point space
      const cxVis = (normX + normW / 2) * visualW;
      const cyVis = (normY + normH / 2) * visualH;

      let cxPdf: number;
      let cyPdf: number;

      if (pageRotation === 90) {
        cxPdf = boxX + cyVis;
        cyPdf = boxY + cxVis;
      } else if (pageRotation === 180) {
        cxPdf = boxX + (boxW - cxVis);
        cyPdf = boxY + cyVis;
      } else if (pageRotation === 270) {
        cxPdf = boxX + (boxW - cyVis);
        cyPdf = boxY + (boxH - cxVis);
      } else {
        cxPdf = boxX + cxVis;
        cyPdf = boxY + (boxH - cyVis);
      }

      const totalClockwiseDeg = rotationAngle + pageRotation;
      const ccwDeg = -totalClockwiseDeg;
      const rad = (ccwDeg * Math.PI) / 180;

      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      const drawX = cxPdf - ((wPt / 2) * cos - (hPt / 2) * sin);
      const drawY = cyPdf - ((wPt / 2) * sin + (hPt / 2) * cos);

      const clampedOpacity = Math.max(0.01, Math.min(1, options.opacity ?? 0.35));

      page.drawImage(cachedEmbeddedImg, {
        x: drawX,
        y: drawY,
        width: wPt,
        height: hPt,
        rotate: degrees(ccwDeg),
        opacity: clampedOpacity,
      });
    } else {
      // Fallback: draw vector text directly via pdf-lib if canvas image failed
      const font = await pdfDoc.embedFont(options.bold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica);
      let colorRgb = rgb(0.2, 0.2, 0.25);
      if (options.color === 'slate') colorRgb = rgb(0.2, 0.2, 0.25);
      if (options.color === 'red') colorRgb = rgb(0.86, 0.15, 0.15);
      if (options.color === 'blue') colorRgb = rgb(0.14, 0.38, 0.92);
      if (options.color === 'purple') colorRgb = rgb(0.48, 0.22, 0.93);

      const cleanText = sanitizeForWinAnsi(options.text || 'WATERMARK', font);
      const fSize = options.fontSize || 36;
      const textWidth = safeWidthOfText(font, cleanText, fSize);
      const textHeight = font.heightAtSize(fSize);

      const x = (normX + normW / 2) * visualW - textWidth / 2;
      const y = visualH - ((normY + normH / 2) * visualH) - textHeight / 2;

      safeDrawText(page, cleanText, {
        x,
        y,
        size: fSize,
        font,
        color: colorRgb,
        opacity: options.opacity ?? 0.35,
        rotate: degrees(-rotationAngle),
      });
    }
  }

  return await pdfDoc.save();
}

/**
 * Add Page Numbers to PDF
 */
export interface PageNumberOptions {
  position: 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-right' | 'top-center';
  format: '1' | 'Page 1' | 'Page 1 of N' | '- 1 -';
  startNumber: number;
  fontSize: number;
  margin: number;
  skipFirstPage: boolean;
}

export async function addPageNumbersToPdf(
  buffer: ArrayBuffer | Uint8Array,
  options: PageNumberOptions
): Promise<Uint8Array> {
  const safeData = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : safeCloneArrayBuffer(buffer);
  const pdfDoc = await PDFDocument.load(safeData, { ignoreEncryption: true });
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  pages.forEach((page, index) => {
    const pageNum = index + 1;
    if (options.skipFirstPage && pageNum === 1) return;

    const currentNumber = options.startNumber + (options.skipFirstPage ? index - 1 : index);
    const totalCount = options.skipFirstPage ? totalPages - 1 : totalPages;

    let text = `${currentNumber}`;
    if (options.format === 'Page 1') text = `Page ${currentNumber}`;
    else if (options.format === 'Page 1 of N') text = `Page ${currentNumber} of ${totalCount}`;
    else if (options.format === '- 1 -') text = `- ${currentNumber} -`;

    const { width, height } = page.getSize();
    const cleanText = sanitizeForWinAnsi(text, font);
    const textWidth = safeWidthOfText(font, cleanText, options.fontSize);
    const textHeight = font.heightAtSize(options.fontSize);

    let x = width / 2 - textWidth / 2;
    let y = options.margin;

    switch (options.position) {
      case 'bottom-center':
        x = width / 2 - textWidth / 2;
        y = options.margin;
        break;
      case 'bottom-right':
        x = width - options.margin - textWidth;
        y = options.margin;
        break;
      case 'bottom-left':
        x = options.margin;
        y = options.margin;
        break;
      case 'top-center':
        x = width / 2 - textWidth / 2;
        y = height - options.margin - textHeight;
        break;
      case 'top-right':
        x = width - options.margin - textWidth;
        y = height - options.margin - textHeight;
        break;
    }

    safeDrawText(page, cleanText, {
      x,
      y,
      size: options.fontSize,
      font,
      color: rgb(0.2, 0.2, 0.25),
    });
  });

  return await pdfDoc.save();
}

async function getNodeCanvas() {
  try {
    const dynamicImport = new Function('specifier', 'return import(specifier)');
    const mod = await dynamicImport('node:module');
    const req = mod.createRequire(process.cwd() + '/package.json');
    return req('@napi-rs/canvas');
  } catch {
    return null;
  }
}

/**
 * Inspect image binary magic bytes to determine true format regardless of file extension or MIME header
 */
function detectImageMagicFormat(bytes: Uint8Array): 'jpg' | 'png' | 'webp' | 'other' {
  if (bytes.byteLength >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpg';
  }
  if (
    bytes.byteLength >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'png';
  }
  if (
    bytes.byteLength >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp';
  }
  return 'other';
}

/**
 * Decodes, rotates, and re-encodes any browser/Node supported image format (JPG, PNG, WebP, etc.)
 * into a clean PNG or JPEG binary buffer suitable for pdf-lib embedding.
 */
export async function prepareImageForPdf(
  inputBuffer: ArrayBuffer | Uint8Array,
  mimeType: string,
  rotation = 0
): Promise<{ buffer: Uint8Array; format: 'jpg' | 'png' }> {
  const normRotation = ((rotation % 360) + 360) % 360;
  const rawBytes = inputBuffer instanceof Uint8Array ? inputBuffer : new Uint8Array(inputBuffer);
  const magicFormat = detectImageMagicFormat(rawBytes);
  const isPng = magicFormat === 'png' || (magicFormat === 'other' && mimeType.toLowerCase().includes('png'));

  // If verified magic bytes are standard JPG or PNG AND rotation is 0, use raw buffer directly for lossless speed
  if (normRotation === 0 && (magicFormat === 'jpg' || magicFormat === 'png')) {
    return {
      buffer: rawBytes,
      format: magicFormat,
    };
  }

  // 1. Browser environment using HTMLImageElement and Canvas
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const cleanBytes = safeCloneUint8Array(rawBytes);
    const blob = new Blob([cleanBytes.buffer as ArrayBuffer], { type: mimeType || 'image/jpeg' });
    const objectUrl = URL.createObjectURL(blob);

    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to decode image file. The file may be corrupted or unsupported.'));
        img.src = objectUrl;
      });

      const origWidth = img.naturalWidth || img.width;
      const origHeight = img.naturalHeight || img.height;

      if (!origWidth || !origHeight) {
        throw new Error('Could not determine image dimensions.');
      }

      const swapDimensions = normRotation === 90 || normRotation === 270;
      const canvasWidth = swapDimensions ? origHeight : origWidth;
      const canvasHeight = swapDimensions ? origWidth : origHeight;

      const canvas = document.createElement('canvas');
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Failed to acquire 2D canvas context.');

      // Pre-fill clean white background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);

      // Translate to canvas center and rotate
      ctx.translate(canvasWidth / 2, canvasHeight / 2);
      ctx.rotate((normRotation * Math.PI) / 180);
      ctx.drawImage(img, -origWidth / 2, -origHeight / 2);

      const exportFormat: 'jpg' | 'png' = isPng ? 'png' : 'jpg';
      const mimeExport = exportFormat === 'png' ? 'image/png' : 'image/jpeg';

      const dataUrl = canvas.toDataURL(mimeExport, 0.95);
      const base64 = dataUrl.split(',')[1];
      const binaryStr = atob(base64);
      const outputBytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        outputBytes[i] = binaryStr.charCodeAt(i);
      }

      return { buffer: outputBytes, format: exportFormat };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  // 2. Node.js environment fallback (using @napi-rs/canvas)
  try {
    const napi = await getNodeCanvas();
    if (napi && napi.loadImage && napi.createCanvas) {
      const rawBytes = inputBuffer instanceof Uint8Array ? inputBuffer : new Uint8Array(inputBuffer);
      const img = await napi.loadImage(Buffer.from(rawBytes));

      const origWidth = img.width;
      const origHeight = img.height;

      const swapDimensions = normRotation === 90 || normRotation === 270;
      const canvasWidth = swapDimensions ? origHeight : origWidth;
      const canvasHeight = swapDimensions ? origWidth : origHeight;

      const canvas = napi.createCanvas(canvasWidth, canvasHeight);
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);

      ctx.translate(canvasWidth / 2, canvasHeight / 2);
      ctx.rotate((normRotation * Math.PI) / 180);
      ctx.drawImage(img, -origWidth / 2, -origHeight / 2);

      const exportFormat: 'jpg' | 'png' = isPng ? 'png' : 'jpg';
      const outputBuffer = exportFormat === 'png'
        ? canvas.toBuffer('image/png')
        : canvas.toBuffer('image/jpeg');

      return { buffer: new Uint8Array(outputBuffer), format: exportFormat };
    }
  } catch (e: any) {
    throw new Error(e?.message || 'Failed to process image in Node environment.');
  }

  throw new Error('Image decoding engine is not available.');
}

export interface ImageInputItem {
  buffer: ArrayBuffer | Uint8Array | ArrayBufferLike;
  type: string;
  name: string;
  rotation?: number;
}

export interface ImageToPdfOptions {
  pageSize: 'fit' | 'a4-portrait' | 'a4-landscape' | 'letter-portrait' | 'letter-landscape';
  margin: 'none' | 'small' | 'normal';
}

export async function convertImagesToPdf(
  images: ImageInputItem[],
  options: ImageToPdfOptions,
  onProgress?: (current: number, total: number) => void
): Promise<Uint8Array> {
  if (!images || images.length === 0) {
    throw new Error('Please select at least one image file.');
  }

  const pdfDoc = await PDFDocument.create();

  const marginValues = {
    none: 0,
    small: 18,
    normal: 36,
  };
  const pad = marginValues[options.margin] || 0;

  for (let i = 0; i < images.length; i++) {
    if (onProgress) onProgress(i + 1, images.length);
    const imgData = images[i];

    // Decode, rotate, and prepare image binary
    const { buffer: processedBytes, format } = await prepareImageForPdf(
      imgData.buffer as ArrayBuffer | Uint8Array,
      imgData.type,
      imgData.rotation || 0
    );

    let embeddedImage;
    if (format === 'png') {
      embeddedImage = await pdfDoc.embedPng(processedBytes);
    } else {
      embeddedImage = await pdfDoc.embedJpg(processedBytes);
    }

    let pageWidth: number;
    let pageHeight: number;

    if (options.pageSize === 'a4-portrait') {
      pageWidth = 595.28;
      pageHeight = 841.89;
    } else if (options.pageSize === 'a4-landscape') {
      pageWidth = 841.89;
      pageHeight = 595.28;
    } else if (options.pageSize === 'letter-portrait') {
      pageWidth = 612.0;
      pageHeight = 792.0;
    } else if (options.pageSize === 'letter-landscape') {
      pageWidth = 792.0;
      pageHeight = 612.0;
    } else {
      pageWidth = embeddedImage.width + pad * 2;
      pageHeight = embeddedImage.height + pad * 2;
    }

    const page = pdfDoc.addPage([pageWidth, pageHeight]);

    const maxWidth = Math.max(1, pageWidth - pad * 2);
    const maxHeight = Math.max(1, pageHeight - pad * 2);
    const scale =
      options.pageSize === 'fit'
        ? 1
        : Math.min(maxWidth / embeddedImage.width, maxHeight / embeddedImage.height);

    const drawWidth = embeddedImage.width * scale;
    const drawHeight = embeddedImage.height * scale;

    const x = pad + (maxWidth - drawWidth) / 2;
    const y = pad + (maxHeight - drawHeight) / 2;

    page.drawImage(embeddedImage, {
      x,
      y,
      width: drawWidth,
      height: drawHeight,
    });
  }

  return await pdfDoc.save();
}
