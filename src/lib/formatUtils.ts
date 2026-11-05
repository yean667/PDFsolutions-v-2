/**
 * Lightweight file size & download utilities with zero heavy PDF library dependencies.
 */

export function formatBytes(bytes: number, decimals = 1): string {
  if (!bytes || bytes <= 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function triggerDownload(
  data: Uint8Array | ArrayBuffer | Blob | { outputBuffer: Uint8Array },
  filename: string,
  mimeType = 'application/pdf'
): void {
  let raw: any = data;
  if (raw && typeof raw === 'object' && 'outputBuffer' in raw) {
    raw = raw.outputBuffer;
  }

  let blob: Blob;
  if (raw instanceof Blob) {
    blob = raw;
  } else if (raw instanceof Uint8Array) {
    const copy = new Uint8Array(raw.byteLength);
    copy.set(raw);
    blob = new Blob([copy], { type: mimeType });
  } else if (raw instanceof ArrayBuffer) {
    const copy = raw.slice(0);
    blob = new Blob([copy], { type: mimeType });
  } else {
    throw new Error('Cannot download: invalid binary output.');
  }

  if (blob.size === 0) {
    throw new Error('Generated output file is empty (0 bytes).');
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();

  setTimeout(() => {
    try {
      if (document.body.contains(link)) {
        document.body.removeChild(link);
      }
      URL.revokeObjectURL(url);
    } catch {}
  }, 60000);
}
