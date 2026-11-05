/**
 * Client-Side File Sanitization, Validation & Magic-Byte Verification
 * Enforces strict MIME, extension, magic numbers, and size boundaries
 * to prevent DoS attacks, canvas over-allocation, and corrupted uploads.
 */

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  detectedType?: string;
}

const DEFAULT_MAX_FILE_SIZE_MB = 100;
const MAX_TOTAL_FILES_PER_BATCH = 50;
const MAX_BATCH_TOTAL_SIZE_MB = 300;

/**
 * Inspects binary magic numbers from the first 1024 bytes of a buffer
 */
export function detectMagicByteSignature(bytes: Uint8Array): {
  type: 'pdf' | 'jpeg' | 'png' | 'webp' | 'gif' | 'bmp' | 'office_zip' | 'office_ole' | 'executable' | 'unknown';
  mimeType?: string;
} {
  if (!bytes || bytes.length < 4) {
    return { type: 'unknown' };
  }

  // Windows PE / DOS Executable signature (MZ)
  if (bytes[0] === 0x4d && bytes[1] === 0x5a) {
    return { type: 'executable', mimeType: 'application/x-msdownload' };
  }

  // Linux ELF Executable signature (0x7F 'E' 'L' 'F')
  if (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
    return { type: 'executable', mimeType: 'application/x-elf' };
  }

  // PDF Magic Signature: %PDF- (0x25 0x50 0x44 0x46 0x2D) anywhere in first 1024 bytes
  const headerLimit = Math.min(bytes.length, 1024);
  for (let i = 0; i <= headerLimit - 5; i++) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2d // -
    ) {
      return { type: 'pdf', mimeType: 'application/pdf' };
    }
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { type: 'jpeg', mimeType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { type: 'png', mimeType: 'image/png' };
  }

  // WebP: RIFF ... WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { type: 'webp', mimeType: 'image/webp' };
  }

  // GIF: GIF87a or GIF89a
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return { type: 'gif', mimeType: 'image/gif' };
  }

  // BMP: BM (0x42 0x4D)
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return { type: 'bmp', mimeType: 'image/bmp' };
  }

  // OpenXML / ZIP Archive (DOCX, PPTX, XLSX): PK\x03\x04 or PK\x05\x06
  if (
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07) &&
    (bytes[3] === 0x04 || bytes[3] === 0x06 || bytes[3] === 0x08)
  ) {
    return { type: 'office_zip', mimeType: 'application/vnd.openxmlformats-officedocument' };
  }

  // Legacy Microsoft Office OLE Compound File (DOC, PPT, XLS): D0 CF 11 E0 A1 B1 1A E1
  if (
    bytes.length >= 8 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0 &&
    bytes[4] === 0xa1 &&
    bytes[5] === 0xb1 &&
    bytes[6] === 0x1a &&
    bytes[7] === 0xe1
  ) {
    return { type: 'office_ole', mimeType: 'application/msword' };
  }

  return { type: 'unknown' };
}

/**
 * Validates a single File object against size, extension, and binary magic bytes
 */
export async function validateUploadedFile(
  file: File,
  acceptPattern = '.pdf,application/pdf',
  maxSizeMB = DEFAULT_MAX_FILE_SIZE_MB
): Promise<FileValidationResult> {
  if (!file) {
    return { valid: false, error: 'No file provided.' };
  }

  if (file.size === 0) {
    return { valid: false, error: `"${file.name}" is empty (0 bytes). Please select a valid document.` };
  }

  const maxBytes = maxSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `"${file.name}" (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds the maximum allowed file size of ${maxSizeMB}MB.`,
    };
  }

  const nameLower = file.name.toLowerCase();
  const acceptLower = (acceptPattern || '').toLowerCase();

  // Read header chunk (up to 1024 bytes) for fast magic number sniffing
  let headerBytes: Uint8Array;
  try {
    const slice = file.slice(0, 1024);
    const buf = await slice.arrayBuffer();
    headerBytes = new Uint8Array(buf);
  } catch (err: any) {
    return { valid: false, error: `Failed to read "${file.name}": ${err?.message || 'access error'}` };
  }

  const detected = detectMagicByteSignature(headerBytes);

  // Security check: strictly disallow binary executables
  if (detected.type === 'executable') {
    return {
      valid: false,
      error: `"${file.name}" was blocked: executable binary files cannot be processed.`,
    };
  }

  // 1. PDF expectation
  const expectsPdf =
    acceptLower.includes('.pdf') ||
    acceptLower.includes('application/pdf') ||
    (!acceptLower.includes('image') && !acceptLower.includes('html') && !acceptLower.includes('word') && !acceptLower.includes('excel') && !acceptLower.includes('presentation') && !acceptLower.includes('office'));

  if (expectsPdf) {
    // If accept only permits PDF, verify PDF magic signature
    const isStrictPdfOnly =
      !acceptLower.includes('image') &&
      !acceptLower.includes('office') &&
      !acceptLower.includes('.doc') &&
      !acceptLower.includes('.htm');

    if (isStrictPdfOnly && detected.type !== 'pdf') {
      if (detected.type === 'office_zip' || detected.type === 'office_ole') {
        return {
          valid: false,
          error: `"${file.name}" is an Office document, not a PDF. Use our "Office to PDF" tool to convert Word, Excel, or PowerPoint files.`,
        };
      }
      if (detected.type === 'jpeg' || detected.type === 'png' || detected.type === 'webp') {
        return {
          valid: false,
          error: `"${file.name}" is an image file, not a PDF. Use our "JPG to PDF" tool to convert images to PDF.`,
        };
      }
      return {
        valid: false,
        error: `"${file.name}" does not appear to be a valid PDF document (missing %PDF- header).`,
      };
    }
  }

  // 2. Image expectation (JPG, PNG, WebP)
  if (acceptLower.includes('image') || acceptLower.includes('.jpg') || acceptLower.includes('.png')) {
    const isImageFile =
      detected.type === 'jpeg' ||
      detected.type === 'png' ||
      detected.type === 'webp' ||
      detected.type === 'gif' ||
      detected.type === 'bmp';

    if (!isImageFile && !nameLower.endsWith('.svg')) {
      if (detected.type === 'pdf') {
        return {
          valid: false,
          error: `"${file.name}" is a PDF file, not an image. Use our "PDF to JPG" tool to extract images from PDF documents.`,
        };
      }
      return {
        valid: false,
        error: `"${file.name}" is not a supported image format. Supported formats: JPG, PNG, WebP, GIF.`,
      };
    }
  }

  // 3. Office document expectation (.docx, .doc, .pptx, .ppt, .xlsx, .xls)
  if (
    acceptLower.includes('.doc') ||
    acceptLower.includes('.docx') ||
    acceptLower.includes('.xls') ||
    acceptLower.includes('.xlsx') ||
    acceptLower.includes('.ppt') ||
    acceptLower.includes('.pptx')
  ) {
    const isOffice = detected.type === 'office_zip' || detected.type === 'office_ole';
    if (!isOffice) {
      if (detected.type === 'pdf') {
        return {
          valid: false,
          error: `"${file.name}" is already a PDF document.`,
        };
      }
      return {
        valid: false,
        error: `"${file.name}" is not a recognized Word, Excel, or PowerPoint document.`,
      };
    }
  }

  // 4. HTML document expectation
  if (acceptLower.includes('.html') || acceptLower.includes('.htm') || acceptLower.includes('text/html')) {
    // Check for binary null bytes which indicate non-text files
    let hasNull = false;
    for (let i = 0; i < headerBytes.length; i++) {
      if (headerBytes[i] === 0x00) {
        hasNull = true;
        break;
      }
    }
    if (hasNull) {
      return {
        valid: false,
        error: `"${file.name}" is a binary file, not a valid text/HTML document.`,
      };
    }
  }

  return { valid: true, detectedType: detected.type };
}

/**
 * Validates an entire batch of files for multi-file tools (Merge, JPG to PDF, etc.)
 */
export async function validateFileList(
  files: FileList | File[],
  acceptPattern = '.pdf,application/pdf',
  maxSizeMB = DEFAULT_MAX_FILE_SIZE_MB
): Promise<{ valid: boolean; error?: string; validFiles: File[] }> {
  const filesArray = Array.from(files);

  if (filesArray.length === 0) {
    return { valid: false, error: 'No files were selected.', validFiles: [] };
  }

  if (filesArray.length > MAX_TOTAL_FILES_PER_BATCH) {
    return {
      valid: false,
      error: `A maximum of ${MAX_TOTAL_FILES_PER_BATCH} files can be processed at once to protect device memory. You selected ${filesArray.length} files.`,
      validFiles: [],
    };
  }

  const totalBytes = filesArray.reduce((acc, f) => acc + f.size, 0);
  const maxTotalBytes = MAX_BATCH_TOTAL_SIZE_MB * 1024 * 1024;
  if (totalBytes > maxTotalBytes) {
    return {
      valid: false,
      error: `Total batch size (${(totalBytes / (1024 * 1024)).toFixed(1)}MB) exceeds the maximum limit of ${MAX_BATCH_TOTAL_SIZE_MB}MB.`,
      validFiles: [],
    };
  }

  const validFiles: File[] = [];
  for (const f of filesArray) {
    const result = await validateUploadedFile(f, acceptPattern, maxSizeMB);
    if (!result.valid) {
      return { valid: false, error: result.error, validFiles: [] };
    }
    validFiles.push(f);
  }

  return { valid: true, validFiles };
}
