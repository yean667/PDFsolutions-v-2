import { PDFDocument, degrees } from 'pdf-lib';
import { safeCloneArrayBuffer, safeCloneUint8Array } from '../lib/pdfjsConfig';

export interface PageOrganizeItem {
  id: string;
  originalPageNumber: number; // 1-indexed
  rotation: number; // 0, 90, 180, 270
}

/**
 * Reorder, duplicate, rotate, and delete pages to create updated PDF
 */
export async function organizePdfPages(
  buffer: ArrayBuffer | Uint8Array,
  pageItems: PageOrganizeItem[]
): Promise<Uint8Array> {
  if (pageItems.length === 0) {
    throw new Error('Organized document must contain at least one page.');
  }

  const safeData = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : safeCloneArrayBuffer(buffer);
  const sourcePdf = await PDFDocument.load(safeData, { ignoreEncryption: true });
  const newPdf = await PDFDocument.create();

  // Extract 0-indexed page indices in the requested new order
  const indicesToCopy = pageItems.map((item) => item.originalPageNumber - 1);
  const copiedPages = await newPdf.copyPages(sourcePdf, indicesToCopy);

  // Add copied pages and apply their specific rotations
  copiedPages.forEach((page, index) => {
    const item = pageItems[index];
    const currentAngle = page.getRotation().angle;
    const finalAngle = (currentAngle + (item.rotation || 0)) % 360;
    page.setRotation(degrees(finalAngle));
    newPdf.addPage(page);
  });

  return await newPdf.save();
}

/**
 * Crop PDF margins
 */
export async function cropPdfDocument(
  buffer: ArrayBuffer | Uint8Array,
  margins: { top: number; bottom: number; left: number; right: number },
  applyTo: 'all' | 'first' | number[] = 'all'
): Promise<Uint8Array> {
  const safeData = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : safeCloneArrayBuffer(buffer);
  const pdfDoc = await PDFDocument.load(safeData, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();

  pages.forEach((page, idx) => {
    const pageNum = idx + 1;
    let shouldCrop = false;
    if (applyTo === 'all') shouldCrop = true;
    else if (applyTo === 'first' && pageNum === 1) shouldCrop = true;
    else if (Array.isArray(applyTo) && applyTo.includes(pageNum)) shouldCrop = true;

    if (shouldCrop) {
      const { width, height } = page.getSize();
      // Ensure bounds remain positive
      const newWidth = Math.max(50, width - (margins.left + margins.right));
      const newHeight = Math.max(50, height - (margins.top + margins.bottom));
      const newX = Math.min(margins.left, width - 50);
      const newY = Math.min(margins.bottom, height - 50);

      page.setCropBox(newX, newY, newWidth, newHeight);
      page.setMediaBox(newX, newY, newWidth, newHeight);
    }
  });

  return await pdfDoc.save();
}
