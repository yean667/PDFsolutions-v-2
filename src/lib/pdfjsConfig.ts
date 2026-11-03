// Polyfill ESNext features required by pdfjs-dist v6.5+ across all browsers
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

import * as pdfjsLib from 'pdfjs-dist';

// Guarantee exact API and Worker version parity
export const PDFJS_VERSION = pdfjsLib.version;
export const CMAP_URL = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/cmaps/`;
export const CMAP_PACKED = true;

// Resolve worker URL universally across both browser and runtime environments
let resolvedWorkerUrl = '';
try {
  resolvedWorkerUrl = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
} catch {
  resolvedWorkerUrl = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    resolvedWorkerUrl || `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

/**
 * Check whether an ArrayBuffer is detached (i.e. transferred or destroyed).
 */
export function isBufferDetached(data: ArrayBuffer | Uint8Array | null | undefined): boolean {
  if (!data) return true;
  const buffer = data instanceof Uint8Array ? data.buffer : data;
  if (!buffer) return true;
  if (typeof (buffer as any).detached === 'boolean') {
    return (buffer as any).detached;
  }
  return buffer.byteLength === 0;
}

/**
 * Safely create an independent copy of a Uint8Array backed by its own new ArrayBuffer.
 * This guarantees that if PDF.js transfers the returned buffer to its worker,
 * the original source buffer is 100% untouched and NEVER detached.
 */
export function safeCloneUint8Array(source: Uint8Array): Uint8Array {
  if (!source || isBufferDetached(source)) {
    throw new Error('Cannot clone detached or empty ArrayBuffer.');
  }
  const copy = new Uint8Array(source.byteLength);
  copy.set(new Uint8Array(source.buffer, source.byteOffset, source.byteLength));
  return copy;
}

/**
 * Safely create an independent copy of an ArrayBuffer.
 */
export function safeCloneArrayBuffer(source: ArrayBuffer): ArrayBuffer {
  if (!source || isBufferDetached(source)) {
    throw new Error('Cannot clone detached or empty ArrayBuffer.');
  }
  return source.slice(0);
}

/**
 * Convert any supported PDF binary source into a safe, independent Uint8Array
 * ready for PDF.js or pdf-lib consumption without mutating or detaching original caller state.
 */
export async function getSafePdfBytes(
  data: ArrayBuffer | Uint8Array | Blob | File
): Promise<Uint8Array> {
  if (data instanceof Blob) {
    const buffer = await data.arrayBuffer();
    return new Uint8Array(buffer);
  }
  if (data instanceof Uint8Array) {
    return safeCloneUint8Array(data);
  }
  if (data instanceof ArrayBuffer) {
    if (isBufferDetached(data)) {
      throw new Error('Cannot process detached ArrayBuffer.');
    }
    const copy = new Uint8Array(data.byteLength);
    copy.set(new Uint8Array(data));
    return copy;
  }
  throw new Error('Unsupported binary data type.');
}

/**
 * Helper to build standard getDocument parameters with matching worker & cMaps.
 */
export function createPdfLoadingTask(
  safeData: Uint8Array,
  additionalOptions: Record<string, any> = {}
) {
  return pdfjsLib.getDocument({
    data: safeData,
    cMapUrl: CMAP_URL,
    cMapPacked: CMAP_PACKED,
    ...additionalOptions,
  });
}

/**
 * Safely clean up PDF.js document resources
 */
export function cleanupPdfDocument(doc: pdfjsLib.PDFDocumentProxy | null | undefined): void {
  if (!doc) return;
  try {
    doc.cleanup();
  } catch {}
  try {
    (doc as any).destroy?.();
  } catch {}
}

export { pdfjsLib };
export default pdfjsLib;
