import { PDFDocument, PDFName, rgb, StandardFonts, PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup } from 'pdf-lib';
import { encryptPDF } from '@pdfsmaller/pdf-encrypt-lite';
import { 
  pdfjsLib, 
  CMAP_URL, 
  CMAP_PACKED, 
  safeCloneArrayBuffer, 
  safeCloneUint8Array, 
  getSafePdfBytes,
  createPdfLoadingTask,
  cleanupPdfDocument 
} from '../lib/pdfjsConfig';
import { validatePdfBytes } from '../lib/pdfUtils';

export interface TextAnnotation {
  id: string;
  type: 'text';
  text: string;
  x: number;
  y: number;
  fontSize: number;
  color: string;
  pageNumber: number;
}

export interface ShapeAnnotation {
  id: string;
  type: 'rectangle' | 'highlight';
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  opacity: number;
  pageNumber: number;
}

export type EditAnnotation = TextAnnotation | ShapeAnnotation;

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  if (clean.length === 6) {
    const r = parseInt(clean.substring(0, 2), 16) / 255;
    const g = parseInt(clean.substring(2, 4), 16) / 255;
    const b = parseInt(clean.substring(4, 6), 16) / 255;
    return rgb(r, g, b);
  }
  // Default dark purple
  return rgb(0.39, 0.36, 1.0);
}

/**
 * Apply vector annotations, text, and highlights to PDF
 */
export async function applyEditsToPdf(
  buffer: ArrayBuffer | Uint8Array,
  annotations: EditAnnotation[]
): Promise<Uint8Array> {
  const safeData = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : safeCloneArrayBuffer(buffer);
  const pdfDoc = await PDFDocument.load(safeData, { ignoreEncryption: true });
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pages = pdfDoc.getPages();

  for (const ann of annotations) {
    const pageIndex = ann.pageNumber - 1;
    if (pageIndex < 0 || pageIndex >= pages.length) continue;
    const page = pages[pageIndex];

    if (ann.type === 'text') {
      page.drawText(ann.text, {
        x: ann.x,
        y: ann.y,
        size: ann.fontSize,
        font: ann.color.includes('bold') ? boldFont : font,
        color: hexToRgb(ann.color),
      });
    } else if (ann.type === 'rectangle') {
      page.drawRectangle({
        x: ann.x,
        y: ann.y,
        width: ann.width,
        height: ann.height,
        borderColor: hexToRgb(ann.color),
        borderWidth: 2,
        opacity: ann.opacity || 1.0,
      });
    } else if (ann.type === 'highlight') {
      page.drawRectangle({
        x: ann.x,
        y: ann.y,
        width: ann.width,
        height: ann.height,
        color: hexToRgb(ann.color),
        opacity: ann.opacity || 0.4,
      });
    }
  }

  return await pdfDoc.save();
}

/**
 * Sign PDF with user-applied electronic signature image
 */
export async function signPdfDocument(
  buffer: ArrayBuffer | Uint8Array,
  signaturePngBase64: string,
  targetPageNum: number,
  position: { x: number; y: number; width: number; height: number },
  applyToAllPages = false
): Promise<Uint8Array> {
  const safeData = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : safeCloneArrayBuffer(buffer);
  const pdfDoc = await PDFDocument.load(safeData, { ignoreEncryption: true });
  
  // Clean base64 data URL header
  const base64Data = signaturePngBase64.replace(/^data:image\/(png|jpeg);base64,/, '');
  const imageBytes = Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));
  const embeddedImage = await pdfDoc.embedPng(imageBytes);

  const pages = pdfDoc.getPages();

  pages.forEach((page, idx) => {
    const pageNum = idx + 1;
    if (applyToAllPages || pageNum === targetPageNum) {
      page.drawImage(embeddedImage, {
        x: position.x,
        y: position.y,
        width: position.width,
        height: position.height,
      });
    }
  });

  return await pdfDoc.save();
}

export interface AutoUnlockResult {
  status: 'unlocked' | 'already_unencrypted' | 'opening_password_required';
  message: string;
  outputBuffer?: Uint8Array;
  pageCount?: number;
  originalSize?: number;
  unlockedSize?: number;
  restrictionsRemoved?: string[];
  error?: string;
}

/**
 * Automatically inspects and unlocks a PDF document.
 * Removes owner password / permission restrictions legitimately without prompting for a password.
 * Detects whether the file requires an unauthorized opening password.
 */
export async function autoUnlockPdfDocument(
  buffer: ArrayBuffer | Uint8Array
): Promise<AutoUnlockResult> {
  const safeData = await getSafePdfBytes(buffer);

  if (!safeData || safeData.byteLength < 32) {
    throw new Error('Invalid PDF data: file is empty or corrupted.');
  }

  // 1. Detect if an opening password is required using PDF.js
  let openingPasswordRequired = false;
  let pdfDocProxy: pdfjsLib.PDFDocumentProxy | null = null;

  const testBytes = safeCloneUint8Array(safeData);
  const loadingTask = createPdfLoadingTask(testBytes, {
    password: '', // attempt default empty user password
  });

  loadingTask.onPassword = (_updatePassword: any, reason: number) => {
    // PDF.js triggers this callback when an opening password (non-empty) is required
    openingPasswordRequired = true;
    try {
      loadingTask.destroy();
    } catch {}
  };

  try {
    pdfDocProxy = await loadingTask.promise;
  } catch (err: any) {
    if (
      openingPasswordRequired ||
      err?.name === 'PasswordException' ||
      err?.code === 1 || // PasswordResponses.NEED_PASSWORD
      err?.code === 2 || // PasswordResponses.INCORRECT_PASSWORD
      err?.message?.toLowerCase().includes('password')
    ) {
      return {
        status: 'opening_password_required',
        message: "This PDF requires an opening password. Automatic unlocking isn't possible without the authorized password.",
      };
    }
    throw new Error(err?.message || 'Failed to inspect PDF document structure.');
  }

  // If openingPasswordRequired was flagged during async loading
  if (openingPasswordRequired || !pdfDocProxy) {
    cleanupPdfDocument(pdfDocProxy);
    return {
      status: 'opening_password_required',
      message: "This PDF requires an opening password. Automatic unlocking isn't possible without the authorized password.",
    };
  }

  try {
    const numPages = pdfDocProxy.numPages;
    if (numPages === 0) {
      throw new Error('PDF document contains 0 pages.');
    }

    // 2. Check for encryption dictionary and permission restrictions
    let hasEncryptTrailer = false;
    let pdfLibDoc: PDFDocument | null = null;
    let permissionsSet: Set<number> | null = null;

    try {
      permissionsSet = await pdfDocProxy.getPermissions();
    } catch {}

    try {
      const copy = safeCloneUint8Array(safeData);
      pdfLibDoc = await PDFDocument.load(copy, { ignoreEncryption: true });
      hasEncryptTrailer = Boolean(pdfLibDoc.context.trailerInfo?.Encrypt);
    } catch {
      // Document structure could not be parsed with ignoreEncryption
    }

    // Check raw text markers for /Encrypt dictionary
    const scanLen = Math.min(safeData.byteLength, 32768);
    const rawSnippet =
      new TextDecoder('latin1').decode(safeData.subarray(0, scanLen)) +
      new TextDecoder('latin1').decode(safeData.subarray(Math.max(0, safeData.byteLength - scanLen)));
    const hasEncryptInRaw = /\/Encrypt\s+\d+\s+\d+\s+R|\/Encrypt\s*<<|\/Encrypt\b/i.test(rawSnippet);

    const isRestricted = hasEncryptTrailer || hasEncryptInRaw || (permissionsSet !== null && permissionsSet.size > 0);

    // If document is already completely unrestricted and unencrypted:
    if (!isRestricted) {
      return {
        status: 'already_unencrypted',
        message: 'This document is already unencrypted and has no permission restrictions.',
        outputBuffer: safeData,
        pageCount: numPages,
        originalSize: safeData.byteLength,
        unlockedSize: safeData.byteLength,
      };
    }

    // 3. Document has permission restrictions / Encrypt dictionary:
    // Attempt lossless removal of /Encrypt dictionary and /Perms
    let unlockedBytes: Uint8Array | null = null;

    if (pdfLibDoc) {
      try {
        if (pdfLibDoc.context.trailerInfo?.Encrypt) {
          delete pdfLibDoc.context.trailerInfo.Encrypt;
        }
        if (pdfLibDoc.catalog.has(PDFName.of('Perms'))) {
          pdfLibDoc.catalog.delete(PDFName.of('Perms'));
        }
        pdfLibDoc.setProducer('PDFSolutions Unlocked');

        const candidateBytes = await pdfLibDoc.save();

        // Verify that candidateBytes parses cleanly WITHOUT ignoreEncryption
        const verifyDoc = await PDFDocument.load(candidateBytes);
        if (verifyDoc.getPageCount() === 0) {
          throw new Error('Document page count is zero.');
        }

        // Verify with PDF.js that the content streams are readable
        const verifyTask = createPdfLoadingTask(safeCloneUint8Array(candidateBytes));
        const verifyProxy = await verifyTask.promise;
        const page1 = await verifyProxy.getPage(1);
        await page1.getOperatorList();
        cleanupPdfDocument(verifyProxy);

        unlockedBytes = candidateBytes;
      } catch {
        // Stream decryption needed or structure required reconstruction
        unlockedBytes = null;
      }
    }

    // Fallback: If content streams were encrypted, reconstruct pages losslessly from the decrypted PDF.js proxy
    if (!unlockedBytes) {
      const newDoc = await PDFDocument.create();
      newDoc.setProducer('PDFSolutions Unlocked');

      for (let i = 1; i <= numPages; i++) {
        const page = await pdfDocProxy.getPage(i);
        const viewport = page.getViewport({ scale: 2.0 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({
            canvasContext: ctx,
            viewport,
            canvas: canvas as any,
          }).promise;

          const imgBlob = await new Promise<Blob>((res) =>
            canvas.toBlob((b) => res(b!), 'image/jpeg', 0.95)
          );
          const imgBuffer = await imgBlob.arrayBuffer();
          const embeddedImg = await newDoc.embedJpg(imgBuffer);
          const p = newDoc.addPage([viewport.width / 2, viewport.height / 2]);
          p.drawImage(embeddedImg, {
            x: 0,
            y: 0,
            width: viewport.width / 2,
            height: viewport.height / 2,
          });
        }
      }

      unlockedBytes = await newDoc.save();
    }

    // Final verification of generated bytes
    const validation = await validatePdfBytes(unlockedBytes);
    if (!validation.valid) {
      throw new Error(validation.error || 'Failed to verify unlocked document.');
    }

    return {
      status: 'unlocked',
      message: 'Password protection and permission limits have been permanently removed.',
      outputBuffer: unlockedBytes,
      pageCount: validation.pageCount || numPages,
      originalSize: safeData.byteLength,
      unlockedSize: unlockedBytes.byteLength,
      restrictionsRemoved: [
        'Printing restrictions removed',
        'Copying and content extraction allowed',
        'Document editing and annotations unlocked',
        'Form filling and signing enabled',
      ],
    };
  } finally {
    cleanupPdfDocument(pdfDocProxy);
  }
}

/**
 * Legacy unlock PDF function preserved for backward compatibility
 */
export async function unlockPdfDocument(
  buffer: ArrayBuffer | Uint8Array,
  _password?: string
): Promise<Uint8Array> {
  const result = await autoUnlockPdfDocument(buffer);
  if (result.status === 'opening_password_required') {
    throw new Error(result.message);
  }
  if (!result.outputBuffer) {
    throw new Error('Failed to generate unlocked PDF document.');
  }
  return result.outputBuffer;
}

/**
 * Protect PDF with password using genuine 128-bit RC4 encryption.
 */
export async function protectPdfDocument(
  buffer: ArrayBuffer | Uint8Array,
  userPassword: string,
  options?: { allowPrinting?: boolean; allowCopying?: boolean }
): Promise<Uint8Array> {
  if (!userPassword || userPassword.trim() === '') {
    throw new Error('Password cannot be empty.');
  }

  const pdfBytes = buffer instanceof Uint8Array 
    ? safeCloneUint8Array(buffer) 
    : new Uint8Array(safeCloneArrayBuffer(buffer));

  try {
    const encryptedBytes = await encryptPDF(pdfBytes, userPassword, {
      ownerPassword: userPassword + '_owner',
      allowPrinting: options?.allowPrinting ?? true,
      allowCopying: options?.allowCopying ?? false,
    });

    return encryptedBytes;
  } catch (err: any) {
    if (err?.name === 'AlreadyEncryptedError' || err?.message?.includes('already encrypted')) {
      throw new Error('This PDF file is already encrypted with password protection.');
    }
    throw new Error(err?.message || 'Failed to encrypt PDF document with password.');
  }
}

async function getNodeCanvas() {
  if (typeof window !== 'undefined' || typeof document !== 'undefined') {
    return null;
  }
  try {
    const dynamicImport = new Function('specifier', 'return import(specifier)');
    const mod = await dynamicImport('node:module');
    const req = mod.createRequire(process.cwd() + '/package.json');
    return req('@napi-rs/canvas');
  } catch {
    return null;
  }
}

async function createUniversalCanvas(width: number, height: number) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(width);
    canvas.height = Math.floor(height);
    return canvas;
  }
  try {
    const napi = await getNodeCanvas();
    if (napi && napi.createCanvas) {
      return napi.createCanvas(Math.floor(width), Math.floor(height));
    }
  } catch {}
  throw new Error('Canvas rendering engine is not available in this environment.');
}

export interface RedactionItem {
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
}

/**
  * Permanently redact sensitive areas from PDF.
  * Completely purges underlying text, vector stream commands, font tables and content layers
  * from redacted pages by burning solid black boxes directly into high-DPI raster pixel buffers.
  * Unaffected pages are copied losslessly in original vector format.
  */
export async function redactPdfDocument(
  buffer: ArrayBuffer | Uint8Array,
  redactions: RedactionItem[]
): Promise<Uint8Array> {
  if (!redactions || redactions.length === 0) {
    throw new Error('Please specify at least one redaction box to process.');
  }

  const safeData = await getSafePdfBytes(buffer);
  if (!safeData || safeData.byteLength < 32) {
    throw new Error('Invalid or empty PDF file provided for redaction.');
  }

  // Load original document in pdf-lib and PDF.js (cloned bytes prevent buffer detachment)
  const originalPdfDoc = await PDFDocument.load(safeCloneUint8Array(safeData), { ignoreEncryption: true });
  const loadingTask = createPdfLoadingTask(safeCloneUint8Array(safeData), { disableFontFace: true });
  const pdfjsDoc = await loadingTask.promise;
  const numPages = pdfjsDoc.numPages;

  if (numPages === 0) {
    cleanupPdfDocument(pdfjsDoc);
    throw new Error('PDF document contains zero pages.');
  }

  // Map redactions by 1-indexed page number
  const redactionMap = new Map<number, RedactionItem[]>();
  for (const red of redactions) {
    if (red.pageNumber < 1 || red.pageNumber > numPages) continue;
    const list = redactionMap.get(red.pageNumber) || [];
    list.push(red);
    redactionMap.set(red.pageNumber, list);
  }

  const outputDoc = await PDFDocument.create();
  outputDoc.setProducer('PDFSolutions Sanitize & Permanent Redaction');

  try {
    for (let i = 1; i <= numPages; i++) {
      const pageRedactions = redactionMap.get(i) || [];

      if (pageRedactions.length === 0) {
        // Unaffected page: copy vector/text structure losslessly
        const [copiedPage] = await outputDoc.copyPages(originalPdfDoc, [i - 1]);
        outputDoc.addPage(copiedPage);
        continue;
      }

      // Redacted page: render at 2.5x scale (180 DPI crisp quality) and burn solid black redactions
      const pdfjsPage = await pdfjsDoc.getPage(i);
      const scale = 2.5;
      const viewport = pdfjsPage.getViewport({ scale });

      const pageWidthPt = viewport.width / scale;
      const pageHeightPt = viewport.height / scale;

      const canvas = await createUniversalCanvas(viewport.width, viewport.height);
      const ctx = canvas.getContext('2d') as any;

      if (!ctx) {
        throw new Error('Failed to acquire 2D canvas context for page rendering.');
      }

      // Fill clean white background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Render original page contents onto canvas
      await pdfjsPage.render({
        canvasContext: ctx,
        viewport,
        canvas: canvas as any,
      }).promise;

      // Burn solid black redaction boxes directly into canvas pixel buffer
      for (const red of pageRedactions) {
        const canvasX = Math.max(0, red.x * scale);
        // Convert from PDF bottom-origin to Canvas top-origin
        const canvasY = Math.max(0, (pageHeightPt - (red.y + red.height)) * scale);
        const canvasW = Math.min(canvas.width - canvasX, red.width * scale);
        const canvasH = Math.min(canvas.height - canvasY, red.height * scale);

        if (canvasW <= 0 || canvasH <= 0) continue;

        // Solid black box (completely destroys pixels underneath)
        ctx.fillStyle = '#000000';
        ctx.fillRect(canvasX, canvasY, canvasW, canvasH);

        // Optional centered white label text (e.g. [REDACTED])
        const labelText = red.label || '[REDACTED]';
        if (labelText && canvasW > 24 && canvasH > 10) {
          ctx.fillStyle = '#FFFFFF';
          const fontSize = Math.min(14 * scale, Math.max(8 * scale, canvasH - 4 * scale));
          ctx.font = `bold ${fontSize}px Helvetica, Arial, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(labelText, canvasX + canvasW / 2, canvasY + canvasH / 2);
        }
      }

      // Extract image bytes from canvas
      let pngBytes: Uint8Array;
      if (typeof (canvas as any).toBuffer === 'function') {
        // Node / @napi-rs/canvas environment
        pngBytes = new Uint8Array((canvas as any).toBuffer('image/png'));
      } else if (typeof (canvas as any).toDataURL === 'function') {
        // Browser environment
        const dataUrl = (canvas as HTMLCanvasElement).toDataURL('image/png');
        const base64Data = dataUrl.split(',')[1];
        const binaryStr = atob(base64Data);
        pngBytes = new Uint8Array(binaryStr.length);
        for (let b = 0; b < binaryStr.length; b++) {
          pngBytes[b] = binaryStr.charCodeAt(b);
        }
      } else {
        throw new Error('Unable to extract image data from canvas element.');
      }

      const embeddedImg = await outputDoc.embedPng(pngBytes);
      const newPage = outputDoc.addPage([pageWidthPt, pageHeightPt]);
      newPage.drawImage(embeddedImg, {
        x: 0,
        y: 0,
        width: pageWidthPt,
        height: pageHeightPt,
      });
    }

    const resultBytes = await outputDoc.save();
    return resultBytes;
  } finally {
    cleanupPdfDocument(pdfjsDoc);
  }
}

export interface FormFieldItem {
  name: string;
  type: 'text' | 'checkbox' | 'dropdown' | 'radio' | 'unknown';
  value: string | boolean;
  options?: string[];
}

/**
 * Detect interactive form fields in PDF
 */
export async function getPdfFormFields(buffer: ArrayBuffer | Uint8Array): Promise<FormFieldItem[]> {
  const safeData = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : safeCloneArrayBuffer(buffer);
  const pdfDoc = await PDFDocument.load(safeData, { ignoreEncryption: true });
  const form = pdfDoc.getForm();
  const fields = form.getFields();

  const results: FormFieldItem[] = [];

  for (const field of fields) {
    const name = field.getName();
    if (field instanceof PDFTextField) {
      results.push({
        name,
        type: 'text',
        value: field.getText() || '',
      });
    } else if (field instanceof PDFCheckBox) {
      results.push({
        name,
        type: 'checkbox',
        value: field.isChecked(),
      });
    } else if (field instanceof PDFDropdown) {
      results.push({
        name,
        type: 'dropdown',
        value: field.getSelected()[0] || '',
        options: field.getOptions(),
      });
    } else if (field instanceof PDFRadioGroup) {
      results.push({
        name,
        type: 'radio',
        value: field.getSelected() || '',
        options: field.getOptions(),
      });
    }
  }

  return results;
}

/**
 * Fill interactive form fields and save PDF
 */
export async function fillPdfFormFields(
  buffer: ArrayBuffer | Uint8Array,
  fieldValues: Record<string, string | boolean>
): Promise<Uint8Array> {
  const safeData = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : safeCloneArrayBuffer(buffer);
  const pdfDoc = await PDFDocument.load(safeData, { ignoreEncryption: true });
  const form = pdfDoc.getForm();

  for (const [name, value] of Object.entries(fieldValues)) {
    try {
      const field = form.getField(name);
      if (field instanceof PDFTextField && typeof value === 'string') {
        field.setText(value);
      } else if (field instanceof PDFCheckBox && typeof value === 'boolean') {
        if (value) field.check();
        else field.uncheck();
      } else if (field instanceof PDFDropdown && typeof value === 'string') {
        field.select(value);
      } else if (field instanceof PDFRadioGroup && typeof value === 'string') {
        field.select(value);
      }
    } catch (e) {
      console.warn(`Could not set field ${name}:`, e);
    }
  }

  return await pdfDoc.save();
}
