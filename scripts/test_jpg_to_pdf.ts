if (typeof Promise !== 'undefined' && !(Promise as any).try) {
  (Promise as any).try = function <T>(fn: (...args: any[]) => T, ...args: any[]): Promise<T> {
    return new Promise((resolve) => resolve(fn(...args)));
  };
}

if (typeof Uint8Array !== 'undefined' && !(Uint8Array.prototype as any).toHex) {
  (Uint8Array.prototype as any).toHex = function (): string {
    return Array.from(this as Uint8Array)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  };
}

import { createCanvas } from '@napi-rs/canvas';
import { validatePdfBytes } from '../src/lib/pdfUtils';
import { PDFDocument } from 'pdf-lib';

async function generateSampleImages() {
  // 1. Create a 200x100 red JPG
  const canvas1 = createCanvas(200, 100);
  const ctx1 = canvas1.getContext('2d');
  ctx1.fillStyle = '#FF0000';
  ctx1.fillRect(0, 0, 200, 100);
  ctx1.fillStyle = '#FFFFFF';
  ctx1.font = '20px sans-serif';
  ctx1.fillText('JPG Sample', 20, 50);
  const jpgBuffer = canvas1.toBuffer('image/jpeg');

  // 2. Create a 150x150 blue PNG
  const canvas2 = createCanvas(150, 150);
  const ctx2 = canvas2.getContext('2d');
  ctx2.fillStyle = '#0000FF';
  ctx2.fillRect(0, 0, 150, 150);
  ctx2.fillStyle = '#FFFFFF';
  ctx2.font = '20px sans-serif';
  ctx2.fillText('PNG Sample', 10, 80);
  const pngBuffer = canvas2.toBuffer('image/png');

  // 3. Create a 100x200 green WebP
  const canvas3 = createCanvas(100, 200);
  const ctx3 = canvas3.getContext('2d');
  ctx3.fillStyle = '#00FF00';
  ctx3.fillRect(0, 0, 100, 200);
  ctx3.fillStyle = '#000000';
  ctx3.font = '20px sans-serif';
  ctx3.fillText('WebP Sample', 10, 100);
  const webpBuffer = canvas3.toBuffer('image/webp');

  return { jpgBuffer, pngBuffer, webpBuffer };
}

import { convertImagesToPdf } from '../src/lib/pdfUtils';

async function main() {
  console.log('--- 1. Generating test images (JPG, PNG, WebP) ---');
  const { jpgBuffer, pngBuffer, webpBuffer } = await generateSampleImages();

  console.log('--- 2. Converting images with various rotation angles ---');
  const testItems = [
    { buffer: jpgBuffer.buffer, type: 'image/jpeg', name: 'sample-jpg.jpg', rotation: 90 },
    { buffer: pngBuffer.buffer, type: 'image/png', name: 'sample-png.png', rotation: 180 },
    { buffer: webpBuffer.buffer, type: 'image/webp', name: 'sample-webp.webp', rotation: 270 },
    { buffer: jpgBuffer.buffer, type: 'image/jpeg', name: 'sample-jpg-0.jpg', rotation: 0 },
  ];

  const pdfBytes = await convertImagesToPdf(testItems, { pageSize: 'fit', margin: 'none' });
  console.log(`Generated PDF size: ${pdfBytes.byteLength} bytes`);

  console.log('--- 3. Validating generated PDF ---');
  const validation = await validatePdfBytes(pdfBytes);
  console.log('Validation result:', validation);

  if (!validation.valid || validation.pageCount !== 4) {
    throw new Error('PDF validation failed or page count mismatch!');
  }

  // Inspect page dimensions to verify 90 and 270 degree rotation dimension swapping
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const pages = pdfDoc.getPages();

  // Item 0: original JPG 200x100, rotated 90° -> page size should be 100x200
  const page1Size = pages[0].getSize();
  console.log('Page 1 size (JPG 200x100 rotated 90°):', page1Size);
  if (Math.round(page1Size.width) !== 100 || Math.round(page1Size.height) !== 200) {
    throw new Error(`FAIL: Page 1 expected 100x200, got ${page1Size.width}x${page1Size.height}`);
  }

  // Item 1: original PNG 150x150, rotated 180° -> page size should be 150x150
  const page2Size = pages[1].getSize();
  console.log('Page 2 size (PNG 150x150 rotated 180°):', page2Size);
  if (Math.round(page2Size.width) !== 150 || Math.round(page2Size.height) !== 150) {
    throw new Error(`FAIL: Page 2 expected 150x150, got ${page2Size.width}x${page2Size.height}`);
  }

  // Item 2: original WebP 100x200, rotated 270° -> page size should be 200x100
  const page3Size = pages[2].getSize();
  console.log('Page 3 size (WebP 100x200 rotated 270°):', page3Size);
  if (Math.round(page3Size.width) !== 200 || Math.round(page3Size.height) !== 100) {
    throw new Error(`FAIL: Page 3 expected 200x100, got ${page3Size.width}x${page3Size.height}`);
  }

  console.log('\nSUCCESS: WebP conversion & image rotation 100% verified!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
