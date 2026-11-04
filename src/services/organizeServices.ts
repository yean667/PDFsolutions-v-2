import { PDFDocument, PDFPage, degrees } from 'pdf-lib';
import { safeCloneArrayBuffer, safeCloneUint8Array } from '../lib/pdfjsConfig';

export interface PageOrganizeItem {
  id: string;
  originalPageNumber: number; // 1-indexed
  rotation: number; // 0, 90, 180, 270
}

/**
 * Normalized crop rectangle in visual top-left coordinates [0..1]
 */
export interface NormalizedCropBox {
  x: number;      // 0..1 from visual left edge
  y: number;      // 0..1 from visual top edge
  width: number;  // 0..1 fraction of visual page width
  height: number; // 0..1 fraction of visual page height
}

/**
 * Crop rectangle in visual top-left PDF points (1 pt = 1/72 inch)
 */
export interface PointCropBox {
  x: number;      // points from visual left edge
  y: number;      // points from visual top edge
  width: number;  // width in points
  height: number; // height in points
}

export type CropScopeMode = 'current' | 'all' | 'individual' | 'selected';

export interface CropPdfConfig {
  mode: CropScopeMode;
  currentPage?: number; // 1-indexed
  sharedCrop?: NormalizedCropBox | null;
  perPageCrops?: Record<number, NormalizedCropBox>; // 1-indexed page number -> crop box
  selectedPages?: number[]; // 1-indexed list of pages when mode === 'selected'
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Convert mouse/pointer selection coordinates (in CSS pixels on the rendered preview canvas)
 * into a NormalizedCropBox [0..1] and PointCropBox (in PDF points), accounting for preview scaling,
 * zoom level, page dimensions, and device pixel ratio.
 */
export function convertPreviewRectToCrop(
  rectPx: { x: number; y: number; width: number; height: number },
  canvasDisplaySize: { width: number; height: number },
  pageSizePt: { width: number; height: number }
): { normalized: NormalizedCropBox; points: PointCropBox } {
  const displayW = Math.max(1, canvasDisplaySize.width);
  const displayH = Math.max(1, canvasDisplaySize.height);

  const nx = clamp(rectPx.x / displayW, 0, 1);
  const ny = clamp(rectPx.y / displayH, 0, 1);
  const nw = clamp(rectPx.width / displayW, 0, 1 - nx);
  const nh = clamp(rectPx.height / displayH, 0, 1 - ny);

  const normalized: NormalizedCropBox = {
    x: nx,
    y: ny,
    width: nw,
    height: nh,
  };

  const points: PointCropBox = {
    x: Number((nx * pageSizePt.width).toFixed(2)),
    y: Number((ny * pageSizePt.height).toFixed(2)),
    width: Number((nw * pageSizePt.width).toFixed(2)),
    height: Number((nh * pageSizePt.height).toFixed(2)),
  };

  return { normalized, points };
}

/**
 * Convert a NormalizedCropBox (visual top-left origin) into PDF coordinate space
 * (bottom-left origin, respecting existing MediaBox/CropBox origin offset and page rotation).
 */
export function computePdfPageCropBox(
  page: PDFPage,
  crop: NormalizedCropBox
): { x: number; y: number; width: number; height: number } {
  const baseBox = page.getCropBox() ?? page.getMediaBox();
  const boxX = baseBox.x;
  const boxY = baseBox.y;
  const boxW = baseBox.width;
  const boxH = baseBox.height;

  const minFraction = 0.01;
  const nx = clamp(crop.x, 0, 1 - minFraction);
  const ny = clamp(crop.y, 0, 1 - minFraction);
  const nw = clamp(crop.width, minFraction, 1 - nx);
  const nh = clamp(crop.height, minFraction, 1 - ny);

  const rotation = ((page.getRotation().angle % 360) + 360) % 360;

  let pdfX: number;
  let pdfY: number;
  let pdfW: number;
  let pdfH: number;

  if (rotation === 90) {
    pdfX = boxX + ny * boxW;
    pdfW = nh * boxW;
    pdfY = boxY + nx * boxH;
    pdfH = nw * boxH;
  } else if (rotation === 180) {
    pdfX = boxX + (1 - nx - nw) * boxW;
    pdfW = nw * boxW;
    pdfY = boxY + ny * boxH;
    pdfH = nh * boxH;
  } else if (rotation === 270) {
    pdfX = boxX + (1 - ny - nh) * boxW;
    pdfW = nh * boxW;
    pdfY = boxY + (1 - nx - nw) * boxH;
    pdfH = nw * boxH;
  } else {
    // Standard 0 degree rotation (bottom-left origin)
    pdfX = boxX + nx * boxW;
    pdfY = boxY + (1 - ny - nh) * boxH;
    pdfW = nw * boxW;
    pdfH = nh * boxH;
  }

  // Enforce a safe minimum dimension of 10pt so PDF viewers never reject the page box
  pdfW = Math.max(10, Math.min(boxW, pdfW));
  pdfH = Math.max(10, Math.min(boxH, pdfH));
  pdfX = clamp(pdfX, boxX, boxX + boxW - pdfW);
  pdfY = clamp(pdfY, boxY, boxY + boxH - pdfH);

  return {
    x: Number(pdfX.toFixed(3)),
    y: Number(pdfY.toFixed(3)),
    width: Number(pdfW.toFixed(3)),
    height: Number(pdfH.toFixed(3)),
  };
}

/**
 * Permanently apply a normalized visual crop box to a single PDFPage
 */
function applyNormalizedCropToPage(page: PDFPage, crop: NormalizedCropBox): void {
  const { x, y, width, height } = computePdfPageCropBox(page, crop);
  page.setCropBox(x, y, width, height);
  page.setMediaBox(x, y, width, height);
  page.setTrimBox(x, y, width, height);
  page.setBleedBox(x, y, width, height);
  page.setArtBox(x, y, width, height);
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
 * Crop PDF pages using either interactive normalized crop boxes (CropPdfConfig)
 * or legacy margin offsets ({ top, bottom, left, right }).
 */
export async function cropPdfDocument(
  buffer: ArrayBuffer | Uint8Array,
  cropOrMargins:
    | CropPdfConfig
    | { top: number; bottom: number; left: number; right: number },
  applyTo: 'all' | 'first' | number[] = 'all'
): Promise<Uint8Array> {
  const safeData = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : safeCloneArrayBuffer(buffer);
  const pdfDoc = await PDFDocument.load(safeData, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();

  if (pages.length === 0) {
    throw new Error('The PDF document contains no pages.');
  }

  // Interactive box-based crop configuration
  if ('mode' in cropOrMargins) {
    const config = cropOrMargins;
    const { mode, currentPage = 1, sharedCrop, perPageCrops = {}, selectedPages = [] } = config;

    let croppedCount = 0;

    pages.forEach((page, idx) => {
      const pageNum = idx + 1;
      let targetCrop: NormalizedCropBox | null | undefined = null;

      if (mode === 'current') {
        if (pageNum === currentPage) {
          targetCrop = perPageCrops[pageNum] ?? sharedCrop;
        }
      } else if (mode === 'all') {
        targetCrop = sharedCrop ?? perPageCrops[currentPage];
      } else if (mode === 'individual') {
        targetCrop = perPageCrops[pageNum] ?? null;
      } else if (mode === 'selected') {
        if (selectedPages.includes(pageNum)) {
          targetCrop = perPageCrops[pageNum] ?? sharedCrop;
        }
      }

      if (targetCrop && targetCrop.width > 0 && targetCrop.height > 0) {
        applyNormalizedCropToPage(page, targetCrop);
        croppedCount++;
      }
    });

    if (croppedCount === 0) {
      throw new Error('No crop selection was found for the target pages. Please draw a crop area on the page first.');
    }

    return await pdfDoc.save();
  }

  // Legacy margin-based crop fallback
  const margins = cropOrMargins;
  pages.forEach((page, idx) => {
    const pageNum = idx + 1;
    let shouldCrop = false;
    if (applyTo === 'all') shouldCrop = true;
    else if (applyTo === 'first' && pageNum === 1) shouldCrop = true;
    else if (Array.isArray(applyTo) && applyTo.includes(pageNum)) shouldCrop = true;

    if (shouldCrop) {
      const baseBox = page.getCropBox() ?? page.getMediaBox();
      const width = baseBox.width;
      const height = baseBox.height;
      const newWidth = Math.max(10, width - (margins.left + margins.right));
      const newHeight = Math.max(10, height - (margins.top + margins.bottom));
      const newX = baseBox.x + Math.min(margins.left, width - 10);
      const newY = baseBox.y + Math.min(margins.bottom, height - 10);

      page.setCropBox(newX, newY, newWidth, newHeight);
      page.setMediaBox(newX, newY, newWidth, newHeight);
      page.setTrimBox(newX, newY, newWidth, newHeight);
      page.setBleedBox(newX, newY, newWidth, newHeight);
      page.setArtBox(newX, newY, newWidth, newHeight);
    }
  });

  return await pdfDoc.save();
}
