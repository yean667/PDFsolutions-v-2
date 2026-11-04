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

import * as pdfjsLibNamespace from 'pdfjs-dist';
import {
  PDFDocument,
  PDFParser,
  PDFObjectStreamParser,
  PDFXRefStreamParser,
  PDFInvalidObject,
  PDFCatalog,
  PDFPageTree,
  PDFPageLeaf,
  PDFDict,
  PDFArray,
  PDFName,
  PDFRef,
  PDFHeader,
} from 'pdf-lib';

// ============================================================================
// Global pdf-lib Parser Resilience & Auto-Recovery Patch
// Prevents PDFInvalidObjectParsingError on truncated/damaged indirect objects
// and automatically reconstructs missing/damaged /Root Catalog and /Pages trees.
// ============================================================================
(function applyPdfLibResiliencePatches() {
  const parserProto = PDFParser.prototype as any;
  if (parserProto.__resiliencePatched) return;
  parserProto.__resiliencePatched = true;

  const KW_ENDOBJ = [101, 110, 100, 111, 98, 106]; // "endobj"
  const KW_XREF = [120, 114, 101, 102]; // "xref"
  const KW_TRAILER = [116, 114, 97, 105, 108, 101, 114]; // "trailer"
  const KW_STARTXREF = [115, 116, 97, 114, 116, 120, 114, 101, 102]; // "startxref"

  // 1. Resilient header parser: fall back to %PDF-1.7 if header is missing/corrupted
  const origParseHeader = parserProto.parseHeader;
  parserProto.parseHeader = function () {
    const startOffset = this.bytes.offset();
    try {
      return origParseHeader.call(this);
    } catch {
      this.bytes.moveTo(startOffset);
      return PDFHeader.forVersion(1, 7);
    }
  };

  // 2. Resilient invalid indirect object handler: never throw PDFInvalidObjectParsingError
  parserProto.tryToParseInvalidIndirectObject = function () {
    let ref: PDFRef | undefined;
    try {
      ref = this.parseIndirectObjectHeader();
    } catch {
      // Not a valid `<int> <int> obj` header (e.g. stray digits or corrupted xref line)
      if (!this.bytes.done()) {
        this.bytes.next();
      }
      if (typeof this.skipJibberish === 'function') {
        this.skipJibberish();
      }
      return undefined;
    }

    this.skipWhitespaceAndComments();
    const start = this.bytes.offset();
    let end = start;

    while (!this.bytes.done()) {
      const curOffset = this.bytes.offset();
      if (this.matchKeyword(KW_ENDOBJ)) {
        end = curOffset;
        break;
      }
      // Stop before consuming subsequent valid indirect objects or trailer sections
      const byte = this.bytes.peek();
      if (byte >= 32 && byte <= 126) {
        if (
          this.matchKeyword(KW_XREF) ||
          this.matchKeyword(KW_TRAILER) ||
          this.matchKeyword(KW_STARTXREF) ||
          this.matchIndirectObjectHeader()
        ) {
          this.bytes.moveTo(curOffset);
          end = curOffset;
          break;
        }
      }
      this.bytes.next();
      end = this.bytes.offset();
    }

    const slice = this.bytes.slice(start, Math.max(start, end));
    const object = PDFInvalidObject.of(slice);
    if (ref) {
      this.context.assign(ref, object);
    }
    return ref;
  };

  // 3. Resilient document section parser: tolerate damaged xref/trailer sections without stalling
  parserProto.parseDocumentSection = async function () {
    const sectionStart = this.bytes.offset();
    await this.parseIndirectObjects();

    try {
      this.maybeParseCrossRefSection();
    } catch {
      if (!this.bytes.done()) this.bytes.next();
    }

    try {
      this.maybeParseTrailerDict();
    } catch {
      if (!this.bytes.done()) this.bytes.next();
    }

    try {
      this.maybeParseTrailer();
    } catch {
      if (!this.bytes.done()) this.bytes.next();
    }

    try {
      this.skipJibberish();
    } catch {
      if (!this.bytes.done()) this.bytes.next();
    }

    // Guarantee forward progress to prevent StalledParserError
    if (!this.bytes.done() && this.bytes.offset() === sectionStart) {
      this.bytes.next();
    }
  };

  // 4. Resilient ObjectStream & XRefStream parsers
  const objStmProto = PDFObjectStreamParser.prototype as any;
  const origObjStmParse = objStmProto.parseIntoContext;
  objStmProto.parseIntoContext = async function () {
    if (this.alreadyParsed) return;
    try {
      const offsetsAndNums = this.parseOffsetsAndObjectNumbers();
      this.alreadyParsed = true;
      for (let i = 0; i < offsetsAndNums.length; i++) {
        const { objectNumber, offset } = offsetsAndNums[i];
        try {
          this.bytes.moveTo(this.firstOffset + offset);
          const obj = this.parseObject();
          const ref = PDFRef.of(objectNumber, 0);
          this.context.assign(ref, obj);
        } catch {
          // Skip individual damaged object inside ObjStm while preserving all others
        }
      }
    } catch {
      try {
        await origObjStmParse.call(this);
      } catch {}
    }
  };

  const xrefStmProto = PDFXRefStreamParser.prototype as any;
  const origXrefStmParse = xrefStmProto.parseIntoContext;
  xrefStmProto.parseIntoContext = function () {
    const prevRoot = this.context?.trailerInfo?.Root;
    const prevEncrypt = this.context?.trailerInfo?.Encrypt;
    const prevInfo = this.context?.trailerInfo?.Info;
    const prevId = this.context?.trailerInfo?.ID;
    try {
      const res = origXrefStmParse.call(this);
      if (this.context && this.context.trailerInfo) {
        this.context.trailerInfo.Root = this.context.trailerInfo.Root || prevRoot;
        this.context.trailerInfo.Encrypt = this.context.trailerInfo.Encrypt || prevEncrypt;
        this.context.trailerInfo.Info = this.context.trailerInfo.Info || prevInfo;
        this.context.trailerInfo.ID = this.context.trailerInfo.ID || prevId;
      }
      return res;
    } catch {
      if (this.context) {
        this.context.trailerInfo = {
          Root: this.dict?.get(PDFName.of('Root')) || prevRoot,
          Encrypt: this.dict?.get(PDFName.of('Encrypt')) || prevEncrypt,
          Info: this.dict?.get(PDFName.of('Info')) || prevInfo,
          ID: this.dict?.get(PDFName.of('ID')) || prevId,
        };
      }
      return [];
    }
  };

  // 5. Resilient Root Catalog & PageTree recovery
  const origMaybeRecoverRoot = parserProto.maybeRecoverRoot;
  parserProto.maybeRecoverRoot = function () {
    try {
      origMaybeRecoverRoot.call(this);
    } catch {}

    const ctx = this.context;
    if (!ctx) return;

    // Collect all valid /Type /Page leaf objects across the context
    const indirectObjects: [PDFRef, any][] = ctx.enumerateIndirectObjects();
    const discoveredLeafRefs: PDFRef[] = [];

    for (let i = 0; i < indirectObjects.length; i++) {
      const [ref, obj] = indirectObjects[i];
      if (obj instanceof PDFPageLeaf) {
        if (!obj.get(PDFName.of('MediaBox'))) {
          obj.set(PDFName.of('MediaBox'), ctx.obj([0, 0, 612, 792]));
        }
        discoveredLeafRefs.push(ref);
      } else if (
        obj instanceof PDFDict &&
        obj.lookup(PDFName.of('Type')) === PDFName.of('Page')
      ) {
        const upgradedLeaf = PDFPageLeaf.fromMapWithContext((obj as any).dict, ctx);
        if (!upgradedLeaf.get(PDFName.of('MediaBox'))) {
          upgradedLeaf.set(PDFName.of('MediaBox'), ctx.obj([0, 0, 612, 792]));
        }
        ctx.assign(ref, upgradedLeaf);
        discoveredLeafRefs.push(ref);
      }
    }

    // Check if existing Catalog and Pages tree are intact and traversable
    let catalog = ctx.lookup(ctx.trailerInfo?.Root);
    let validTraversableLeaves = 0;
    let treeIsHealthy = false;

    if (catalog instanceof PDFDict) {
      if (!(catalog instanceof PDFCatalog)) {
        catalog = PDFCatalog.fromMapWithContext((catalog as any).dict, ctx);
        if (ctx.trailerInfo?.Root instanceof PDFRef) {
          ctx.assign(ctx.trailerInfo.Root, catalog);
        }
      }
      try {
        const pagesObj = (catalog as PDFCatalog).Pages();
        if (pagesObj instanceof PDFDict) {
          let pageTree = pagesObj;
          if (!(pageTree instanceof PDFPageTree)) {
            pageTree = PDFPageTree.fromMapWithContext((pagesObj as any).dict, ctx);
            const pagesRef = catalog.get(PDFName.of('Pages'));
            if (pagesRef instanceof PDFRef) {
              ctx.assign(pagesRef, pageTree);
            }
          }
          const visited: PDFPageLeaf[] = [];
          let hasBrokenKid = false;
          (pageTree as PDFPageTree).traverse((node: any) => {
            if (node instanceof PDFPageLeaf) {
              if (!node.get(PDFName.of('MediaBox'))) {
                node.set(PDFName.of('MediaBox'), ctx.obj([0, 0, 612, 792]));
              }
              visited.push(node);
            } else if (!(node instanceof PDFPageTree)) {
              hasBrokenKid = true;
            }
          });
          validTraversableLeaves = visited.length;
          if (validTraversableLeaves > 0 && !hasBrokenKid) {
            treeIsHealthy = true;
          }
        }
      } catch {
        treeIsHealthy = false;
      }
    }

    // If the Catalog or PageTree is missing, damaged, or lost pages, rebuild it cleanly
    if (!treeIsHealthy) {
      const rebuiltTree = PDFPageTree.withContext(ctx);
      const rebuiltTreeRef = ctx.register(rebuiltTree);

      if (discoveredLeafRefs.length > 0) {
        for (const leafRef of discoveredLeafRefs) {
          const leaf = ctx.lookup(leafRef);
          if (leaf instanceof PDFDict) {
            leaf.set(PDFName.of('Parent'), rebuiltTreeRef);
          }
          rebuiltTree.pushLeafNode(leafRef);
        }
      } else {
        // Fallback single blank page if the file had no intact page dictionaries
        const fallbackPage = PDFPageLeaf.withContextAndParent(ctx, rebuiltTreeRef);
        fallbackPage.set(PDFName.of('MediaBox'), ctx.obj([0, 0, 612, 792]));
        const fallbackRef = ctx.register(fallbackPage);
        rebuiltTree.pushLeafNode(fallbackRef);
      }

      if (catalog instanceof PDFCatalog && ctx.trailerInfo?.Root instanceof PDFRef) {
        catalog.set(PDFName.of('Pages'), rebuiltTreeRef);
      } else {
        const rebuiltCatalog = PDFCatalog.withContextAndPages(ctx, rebuiltTreeRef);
        const rebuiltCatalogRef = ctx.register(rebuiltCatalog);
        ctx.trailerInfo = {
          ...ctx.trailerInfo,
          Root: rebuiltCatalogRef,
        };
      }
    }
  };
})();

/**
 * Repairs a damaged or truncated PDF byte buffer into a clean, standard-compliant PDF
 * with a valid /Root Catalog, /Pages tree, and XRef table so PDF.js can render it.
 */
export async function repairPdfBytesForViewer(rawBytes: Uint8Array): Promise<Uint8Array> {
  const copy = new Uint8Array(rawBytes.byteLength);
  copy.set(rawBytes);
  const pdfDoc = await PDFDocument.load(copy, {
    ignoreEncryption: true,
    updateMetadata: false,
  });
  return await pdfDoc.save({ useObjectStreams: false });
}

// Guarantee exact API and Worker version parity
export const PDFJS_VERSION = pdfjsLibNamespace.version;
export const CMAP_URL = `https://unpkg.com/pdfjs-dist@${pdfjsLibNamespace.version}/cmaps/`;
export const CMAP_PACKED = true;

// Resolve worker URL universally across both browser and runtime environments
let resolvedWorkerUrl = '';
try {
  resolvedWorkerUrl = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
} catch {
  resolvedWorkerUrl = `https://unpkg.com/pdfjs-dist@${pdfjsLibNamespace.version}/build/pdf.worker.min.mjs`;
}

if (typeof window !== 'undefined') {
  pdfjsLibNamespace.GlobalWorkerOptions.workerSrc =
    resolvedWorkerUrl || `https://unpkg.com/pdfjs-dist@${pdfjsLibNamespace.version}/build/pdf.worker.min.mjs`;
}

// Wrap pdfjsLib.getDocument so that if PDF.js fails with "Invalid Root reference."
// or XRef/trailer corruption, it automatically repairs the PDF bytes and retries.
const origGetDocument = pdfjsLibNamespace.getDocument.bind(pdfjsLibNamespace);

function getDocumentWithAutoRepair(src: any): ReturnType<typeof origGetDocument> {
  let backupBytes: Uint8Array | null = null;

  if (src && typeof src === 'object') {
    const rawData = src.data;
    if (rawData instanceof Uint8Array && rawData.byteLength > 0) {
      backupBytes = new Uint8Array(rawData.byteLength);
      backupBytes.set(rawData);
    } else if (rawData instanceof ArrayBuffer && rawData.byteLength > 0) {
      backupBytes = new Uint8Array(rawData.byteLength);
      backupBytes.set(new Uint8Array(rawData));
    }
  } else if (src instanceof Uint8Array && src.byteLength > 0) {
    backupBytes = new Uint8Array(src.byteLength);
    backupBytes.set(src);
  } else if (src instanceof ArrayBuffer && src.byteLength > 0) {
    backupBytes = new Uint8Array(src.byteLength);
    backupBytes.set(new Uint8Array(src));
  }

  const loadingTask = origGetDocument(src);
  const origPromise = loadingTask.promise;

  const resilientPromise = origPromise.catch(async (err: any) => {
    if (
      err?.name === 'PasswordException' ||
      err?.name === 'RenderingCancelledException' ||
      !backupBytes
    ) {
      throw err;
    }

    // Attempt automatic structural repair via pdf-lib and retry PDF.js loading
    const repairedBytes = await repairPdfBytesForViewer(backupBytes);
    const retryParams =
      src && typeof src === 'object' && !(src instanceof Uint8Array) && !(src instanceof ArrayBuffer)
        ? { ...src, data: repairedBytes }
        : { data: repairedBytes, cMapUrl: CMAP_URL, cMapPacked: CMAP_PACKED };

    const retryTask = origGetDocument(retryParams);
    return await retryTask.promise;
  });

  try {
    Object.defineProperty(loadingTask, 'promise', {
      get: () => resilientPromise,
      configurable: true,
    });
  } catch {
    (loadingTask as any).promise = resilientPromise;
  }

  return loadingTask;
}

export const pdfjsLib: typeof pdfjsLibNamespace = new Proxy(pdfjsLibNamespace, {
  get(target, prop, receiver) {
    if (prop === 'getDocument') {
      return getDocumentWithAutoRepair;
    }
    return Reflect.get(target, prop, receiver);
  },
});

export namespace pdfjsLib {
  export type PDFDocumentProxy = pdfjsLibNamespace.PDFDocumentProxy;
  export type PDFPageProxy = pdfjsLibNamespace.PDFPageProxy;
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
export function cleanupPdfDocument(doc: pdfjsLibNamespace.PDFDocumentProxy | null | undefined): void {
  if (!doc) return;
  try {
    doc.cleanup();
  } catch {}
  try {
    (doc as any).destroy?.();
  } catch {}
}

export default pdfjsLib;
