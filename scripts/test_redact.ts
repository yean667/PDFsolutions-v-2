if (typeof Map !== 'undefined' && !(Map.prototype as any).getOrInsertComputed) {
  (Map.prototype as any).getOrInsertComputed = function (key: any, computeFn: any) {
    if (this.has(key)) {
      return this.get(key);
    }
    const val = computeFn(key);
    this.set(key, val);
    return val;
  };
}

if (typeof WeakMap !== 'undefined' && !(WeakMap.prototype as any).getOrInsertComputed) {
  (WeakMap.prototype as any).getOrInsertComputed = function (key: any, computeFn: any) {
    if (this.has(key)) {
      return this.get(key);
    }
    const val = computeFn(key);
    this.set(key, val);
    return val;
  };
}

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

import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { createCanvas } from '@napi-rs/canvas';
import fs from 'node:fs';

async function createTestPdf(): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Page 1: Sensitive info
  const page1 = pdfDoc.addPage([612, 792]);
  page1.drawText('CONFIDENTIAL FINANCIAL STATEMENT', { x: 50, y: 720, size: 16, font, color: rgb(0, 0, 0) });
  page1.drawText('Account Number: TEST_ACCOUNT_123456', { x: 50, y: 650, size: 12, font, color: rgb(0, 0, 0) });
  page1.drawText('Contact Email: PRIVATE_EMAIL_TEST', { x: 50, y: 600, size: 12, font, color: rgb(0, 0, 0) });
  page1.drawText('Ref Code: CONFIDENTIAL_REFERENCE_987', { x: 50, y: 550, size: 12, font, color: rgb(0, 0, 0) });
  page1.drawText('This statement is strictly private and confidential.', { x: 50, y: 450, size: 10, font, color: rgb(0.3, 0.3, 0.3) });

  // Page 2: Unaffected public page
  const page2 = pdfDoc.addPage([612, 792]);
  page2.drawText('PUBLIC DOCUMENT SECTION - PAGE 2', { x: 50, y: 720, size: 16, font, color: rgb(0, 0, 0) });
  page2.drawText('This text on Page 2 must remain 100% vector text.', { x: 50, y: 650, size: 12, font, color: rgb(0, 0, 0) });

  return await pdfDoc.save();
}

async function extractTextFromPdf(pdfBytes: Uint8Array): Promise<string[]> {
  const loadingTask = pdfjsLib.getDocument({
    data: pdfBytes.slice(),
    cMapUrl: 'https://unpkg.com/pdfjs-dist@' + pdfjsLib.version + '/cmaps/',
    cMapPacked: true,
    useSystemFonts: true,
    disableFontFace: true,
  });
  const doc = await loadingTask.promise;
  const pageTexts: string[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items.map((item: any) => item.str).join(' ');
    pageTexts.push(text);
  }

  return pageTexts;
}

import { redactPdfDocument, RedactionItem } from '../src/services/editServices';

async function main() {
  console.log('--- 1. Creating sample PDF with sensitive strings ---');
  const originalBytes = await createTestPdf();
  console.log(`Created PDF size: ${originalBytes.byteLength} bytes`);

  const initialTexts = await extractTextFromPdf(originalBytes);
  console.log('Page 1 extracted text:', initialTexts[0]);
  console.log('Page 2 extracted text:', initialTexts[1]);

  const hasSecret1Before = initialTexts[0].includes('TEST_ACCOUNT_123456');
  const hasSecret2Before = initialTexts[0].includes('PRIVATE_EMAIL_TEST');
  const hasSecret3Before = initialTexts[0].includes('CONFIDENTIAL_REFERENCE_987');

  console.log('Secret detection BEFORE redaction:', { hasSecret1Before, hasSecret2Before, hasSecret3Before });

  if (!hasSecret1Before || !hasSecret2Before || !hasSecret3Before) {
    throw new Error('Test setup failed: secrets not present in original PDF');
  }

  console.log('\n--- 2. Applying permanent redaction on Page 1 ---');
  // Redact Page 1 sensitive area covering y=500 to y=700 (all secrets)
  const redactions: RedactionItem[] = [
    { pageNumber: 1, x: 40, y: 530, width: 450, height: 140, label: '[REDACTED]' }
  ];

  const redactedBytes = await redactPdfDocument(originalBytes, redactions);
  console.log(`Redacted PDF size: ${redactedBytes.byteLength} bytes`);

  console.log('\n--- 3. Verifying text extraction on Redacted PDF ---');
  const redactedTexts = await extractTextFromPdf(redactedBytes);
  console.log('Page 1 redacted extracted text:', JSON.stringify(redactedTexts[0]));
  console.log('Page 2 redacted extracted text:', JSON.stringify(redactedTexts[1]));

  const hasSecret1After = redactedTexts[0].includes('TEST_ACCOUNT_123456');
  const hasSecret2After = redactedTexts[0].includes('PRIVATE_EMAIL_TEST');
  const hasSecret3After = redactedTexts[0].includes('CONFIDENTIAL_REFERENCE_987');

  const rawDecoded = new TextDecoder('latin1').decode(redactedBytes);
  const rawSecret1 = rawDecoded.includes('TEST_ACCOUNT_123456');
  const rawSecret2 = rawDecoded.includes('PRIVATE_EMAIL_TEST');
  const rawSecret3 = rawDecoded.includes('CONFIDENTIAL_REFERENCE_987');

  console.log('Secret detection AFTER redaction in PDF text layer:', {
    hasSecret1After,
    hasSecret2After,
    hasSecret3After,
  });

  console.log('Secret detection AFTER redaction in raw file bytes:', {
    rawSecret1,
    rawSecret2,
    rawSecret3,
  });

  if (hasSecret1After || hasSecret2After || hasSecret3After || rawSecret1 || rawSecret2 || rawSecret3) {
    throw new Error('CRITICAL SECURITY FAILURE: Sensitive text still recoverable from redacted PDF!');
  }

  // Verify Page 2 vector text is intact
  const page2Intact = redactedTexts[1].includes('PUBLIC DOCUMENT SECTION - PAGE 2') &&
                      redactedTexts[1].includes('100% vector text');
  console.log('Page 2 vector text intactness:', page2Intact);

  if (!page2Intact) {
    throw new Error('FAIL: Page 2 text vector stream was unexpectedly corrupted or lost.');
  }

  console.log('\nSUCCESS: All security and integrity checks passed! Permanent redaction verified.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
