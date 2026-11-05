import { PDFDocument } from 'pdf-lib';
import { 
  pdfjsLib, 
  getSafePdfBytes, 
  createPdfLoadingTask, 
  safeCloneArrayBuffer,
  cleanupPdfDocument 
} from '../lib/pdfjsConfig';

export interface ScanPageItem {
  id: string;
  dataUrl: string;
  filter: 'original' | 'bw' | 'grayscale';
  rotation: number;
}

/**
 * Compile camera scans / images into formatted PDF
 */
export async function compileScanPagesToPdf(pages: ScanPageItem[]): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();

  for (const pageItem of pages) {
    // Process image through HTML canvas to apply filters and rotation
    const img = new Image();
    await new Promise((res, rej) => {
      img.onload = () => res(true);
      img.onerror = rej;
      img.src = pageItem.dataUrl;
    });

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;

    const isRotated90or270 = pageItem.rotation % 180 !== 0;
    canvas.width = isRotated90or270 ? img.height : img.width;
    canvas.height = isRotated90or270 ? img.width : img.height;

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((pageItem.rotation * Math.PI) / 180);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore();

    // Apply document enhancement filter
    if (pageItem.filter === 'grayscale' || pageItem.filter === 'bw') {
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;

      for (let i = 0; i < d.length; i += 4) {
        // Luminance calculation
        const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (pageItem.filter === 'bw') {
          // Adaptive threshold for clean black and white text scan
          const val = gray > 140 ? 255 : 0;
          d[i] = val;
          d[i + 1] = val;
          d[i + 2] = val;
        } else {
          d[i] = gray;
          d[i + 1] = gray;
          d[i + 2] = gray;
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }

    const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/jpeg', 0.92));
    canvas.width = 0;
    canvas.height = 0;
    const buffer = await blob.arrayBuffer();
    const safeBuffer = safeCloneArrayBuffer(buffer);
    const embeddedImg = await pdfDoc.embedJpg(safeBuffer);

    // Standard A4 dimensions
    const a4Width = 595.28;
    const a4Height = 841.89;
    const scale = Math.min((a4Width - 40) / embeddedImg.width, (a4Height - 40) / embeddedImg.height, 1);
    const drawW = embeddedImg.width * scale;
    const drawH = embeddedImg.height * scale;

    const page = pdfDoc.addPage([a4Width, a4Height]);
    page.drawImage(embeddedImg, {
      x: (a4Width - drawW) / 2,
      y: (a4Height - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  return await pdfDoc.save();
}

export interface OcrProgress {
  status: string;
  progress: number; // 0 to 1
  page: number;
  totalPages: number;
}

/**
 * Perform Optical Character Recognition (OCR) on PDF or image
 */
export async function performOcrOnPdf(
  buffer: ArrayBuffer | Uint8Array,
  language = 'eng',
  onProgress?: (progress: OcrProgress) => void
): Promise<{ text: string; pages: { pageNumber: number; text: string }[] }> {
  let pdf: pdfjsLib.PDFDocumentProxy | null = null;
  let worker: any = null;

  try {
    const safeData = await getSafePdfBytes(buffer);
    const loadingTask = createPdfLoadingTask(safeData);
    pdf = await loadingTask.promise;
    const numPages = pdf.numPages;

    const { createWorker } = await import('tesseract.js');
    worker = await createWorker(language);

    const results: { pageNumber: number; text: string }[] = [];
    const fullTextPieces: string[] = [];

    for (let i = 1; i <= numPages; i++) {
      if (onProgress) {
        onProgress({
          status: `Recognizing text on page ${i} of ${numPages}...`,
          progress: (i - 1) / numPages,
          page: i,
          totalPages: numPages,
        });
      }

      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 2.0 }); // 300 DPI equivalent for OCR

      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: ctx,
        viewport,
        canvas: canvas as any,
      }).promise;

      const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/png'));
      canvas.width = 0;
      canvas.height = 0;
      try {
        page.cleanup();
      } catch {}

      const { data: { text } } = await worker.recognize(blob);

      results.push({ pageNumber: i, text: text.trim() });
      fullTextPieces.push(`--- Page ${i} ---\n` + text.trim());
    }

    if (onProgress) {
      onProgress({
        status: 'OCR completed successfully!',
        progress: 1,
        page: numPages,
        totalPages: numPages,
      });
    }

    return {
      text: fullTextPieces.join('\n\n'),
      pages: results,
    };
  } finally {
    if (worker) {
      try {
        await worker.terminate();
      } catch {}
    }
    cleanupPdfDocument(pdf);
  }
}

export interface DiffPart {
  type: 'added' | 'removed' | 'unchanged';
  text: string;
}

export interface CompareResult {
  docAName: string;
  docBName: string;
  pageCountA: number;
  pageCountB: number;
  totalAdditions: number;
  totalDeletions: number;
  diffParts: DiffPart[];
  rawTextA: string;
  rawTextB: string;
}

/**
 * Compare two PDF documents and calculate text differences
 */
export async function comparePdfDocuments(
  bufferA: ArrayBuffer | Uint8Array,
  bufferB: ArrayBuffer | Uint8Array,
  nameA = 'Document A',
  nameB = 'Document B'
): Promise<CompareResult> {
  let docA: pdfjsLib.PDFDocumentProxy | null = null;
  let docB: pdfjsLib.PDFDocumentProxy | null = null;

  try {
    const [safeDataA, safeDataB] = await Promise.all([
      getSafePdfBytes(bufferA),
      getSafePdfBytes(bufferB),
    ]);

    const [taskA, taskB] = await Promise.all([
      createPdfLoadingTask(safeDataA).promise,
      createPdfLoadingTask(safeDataB).promise,
    ]);

    docA = taskA;
    docB = taskB;

    const extractText = async (doc: pdfjsLib.PDFDocumentProxy): Promise<string> => {
      const textPieces: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const textContent = await page.getTextContent();
        const pageStr = (textContent.items as any[]).map((it) => it.str).join(' ');
        textPieces.push(pageStr);
        try {
          page.cleanup();
        } catch {}
      }
      return textPieces.join('\n\n');
    };

    const [textA, textB] = await Promise.all([extractText(docA), extractText(docB)]);

    // Tokenize words
    const wordsA = textA.split(/\s+/).filter(Boolean);
    const wordsB = textB.split(/\s+/).filter(Boolean);

    // Compute difference
    const diffParts: DiffPart[] = [];
    let totalAdditions = 0;
    let totalDeletions = 0;

    let i = 0;
    let j = 0;

    while (i < wordsA.length || j < wordsB.length) {
      if (i < wordsA.length && j < wordsB.length && wordsA[i] === wordsB[j]) {
        diffParts.push({ type: 'unchanged', text: wordsA[i] });
        i++;
        j++;
      } else {
        // Look ahead for resync
        let matchJ = -1;
        let matchI = -1;

        for (let k = 1; k < 12; k++) {
          if (j + k < wordsB.length && wordsA[i] === wordsB[j + k]) {
            matchJ = j + k;
            break;
          }
          if (i + k < wordsA.length && wordsA[i + k] === wordsB[j]) {
            matchI = i + k;
            break;
          }
        }

        if (matchJ !== -1) {
          // Words were added in B
          const addedWords = wordsB.slice(j, matchJ).join(' ');
          diffParts.push({ type: 'added', text: addedWords });
          totalAdditions += matchJ - j;
          j = matchJ;
        } else if (matchI !== -1) {
          // Words were deleted from A
          const deletedWords = wordsA.slice(i, matchI).join(' ');
          diffParts.push({ type: 'removed', text: deletedWords });
          totalDeletions += matchI - i;
          i = matchI;
        } else {
          if (i < wordsA.length) {
            diffParts.push({ type: 'removed', text: wordsA[i] });
            totalDeletions++;
            i++;
          }
          if (j < wordsB.length) {
            diffParts.push({ type: 'added', text: wordsB[j] });
            totalAdditions++;
            j++;
          }
        }
      }
    }

    return {
      docAName: nameA,
      docBName: nameB,
      pageCountA: docA.numPages,
      pageCountB: docB.numPages,
      totalAdditions,
      totalDeletions,
      diffParts,
      rawTextA: textA,
      rawTextB: textB,
    };
  } finally {
    cleanupPdfDocument(docA);
    cleanupPdfDocument(docB);
  }
}
