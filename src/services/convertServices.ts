import { pdfjsLib, getSafePdfBytes, createPdfLoadingTask, safeCloneArrayBuffer, safeCloneUint8Array, cleanupPdfDocument } from '../lib/pdfjsConfig';
import type { Paragraph as DocxParagraph } from 'docx';
import type * as XLSXTypes from 'xlsx';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { safeDrawText, safeWidthOfText, sanitizeForWinAnsi } from '../lib/unicodePdf';

export interface ExtractedTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
}

export interface ExtractedPageData {
  pageNumber: number;
  width: number;
  height: number;
  items: ExtractedTextItem[];
  rawText: string;
}

/**
 * Extract structured text items with coordinates from PDF
 */
export async function extractPdfStructuredPages(buffer: ArrayBuffer | Uint8Array): Promise<ExtractedPageData[]> {
  let pdf: pdfjsLib.PDFDocumentProxy | null = null;
  try {
    const safeData = await getSafePdfBytes(buffer);
    const loadingTask = createPdfLoadingTask(safeData);
    pdf = await loadingTask.promise;
    const numPages = pdf.numPages;
    const pages: ExtractedPageData[] = [];

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1.0 });
    const textContent = await page.getTextContent();

    const items: ExtractedTextItem[] = [];
    const textPieces: string[] = [];

    for (const item of textContent.items as any[]) {
      if (!item.str || item.str.trim() === '') continue;
      const tx = item.transform;
      // In PDF coordinate space, tx[4] is X, tx[5] is Y
      const x = tx[4];
      const y = tx[5];
      const fontSize = Math.abs(tx[0]) || Math.abs(tx[3]) || 12;

      items.push({
        str: item.str,
        x,
        y,
        width: item.width || 0,
        height: item.height || fontSize,
        fontSize,
      });
      textPieces.push(item.str);
    }

    // Sort items top-to-bottom (PDF Y goes up, so descending Y), then left-to-right (ascending X)
    items.sort((a, b) => {
      const yDiff = Math.abs(a.y - b.y);
      if (yDiff < 4) {
        return a.x - b.x;
      }
      return b.y - a.y;
    });

      pages.push({
        pageNumber: i,
        width: viewport.width,
        height: viewport.height,
        items,
        rawText: textPieces.join(' '),
      });
    }

    return pages;
  } finally {
    cleanupPdfDocument(pdf);
  }
}

/**
 * PDF to Word (DOCX)
 */
export async function convertPdfToWordDocx(buffer: ArrayBuffer): Promise<Blob> {
  const [{ Document, Paragraph, TextRun, HeadingLevel, Packer }, pages] = await Promise.all([
    import('docx'),
    extractPdfStructuredPages(buffer),
  ]);
  const docxParagraphs: DocxParagraph[] = [];

  for (const page of pages) {
    if (page.pageNumber > 1) {
      docxParagraphs.push(
        new Paragraph({
          children: [new TextRun({ text: '', break: 1 })],
          pageBreakBefore: true,
        })
      );
    }

    // Group items into lines
    const lines: { y: number; fontSize: number; text: string }[] = [];
    let currentLine: { y: number; fontSize: number; text: string } | null = null;

    for (const item of page.items) {
      if (!currentLine) {
        currentLine = { y: item.y, fontSize: item.fontSize, text: item.str };
      } else {
        const yDiff = Math.abs(currentLine.y - item.y);
        if (yDiff < 4) {
          currentLine.text += ' ' + item.str;
          currentLine.fontSize = Math.max(currentLine.fontSize, item.fontSize);
        } else {
          lines.push(currentLine);
          currentLine = { y: item.y, fontSize: item.fontSize, text: item.str };
        }
      }
    }
    if (currentLine) lines.push(currentLine);

    // Group lines into paragraphs & headings
    for (const line of lines) {
      const trimmed = line.text.trim();
      if (!trimmed) continue;

      if (line.fontSize >= 18) {
        docxParagraphs.push(
          new Paragraph({
            text: trimmed,
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 240, after: 120 },
          })
        );
      } else if (line.fontSize >= 14) {
        docxParagraphs.push(
          new Paragraph({
            text: trimmed,
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 180, after: 80 },
          })
        );
      } else if (trimmed.startsWith('•') || trimmed.startsWith('-')) {
        docxParagraphs.push(
          new Paragraph({
            text: trimmed.replace(/^[-•]\s*/, ''),
            bullet: { level: 0 },
            spacing: { after: 60 },
          })
        );
      } else {
        docxParagraphs.push(
          new Paragraph({
            children: [
              new TextRun({
                text: trimmed,
                size: Math.round(line.fontSize * 2), // docx uses half-points
              }),
            ],
            spacing: { after: 120 },
          })
        );
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: docxParagraphs.length > 0 ? docxParagraphs : [new Paragraph({ text: 'No text found in PDF.' })],
      },
    ],
  });

  return await Packer.toBlob(doc);
}

/**
 * PDF to Excel (XLSX)
 */
export async function convertPdfToExcel(buffer: ArrayBuffer): Promise<Blob> {
  const [XLSX, pages] = await Promise.all([
    import('xlsx'),
    extractPdfStructuredPages(buffer),
  ]);
  const workbook = XLSX.utils.book_new();

  pages.forEach((page, idx) => {
    // Group page items into table rows by Y coordinate
    const rowsMap = new Map<number, { x: number; text: string }[]>();

    for (const item of page.items) {
      // Quantize Y coordinate to snap to 6pt row bands
      const rowKey = Math.round(item.y / 8) * 8;
      if (!rowsMap.has(rowKey)) {
        rowsMap.set(rowKey, []);
      }
      rowsMap.get(rowKey)!.push({ x: item.x, text: item.str.trim() });
    }

    // Sort rows descending by Y (top of page first)
    const sortedRowKeys = Array.from(rowsMap.keys()).sort((a, b) => b - a);

    const sheetData: (string | number)[][] = [];

    for (const rowKey of sortedRowKeys) {
      const rowItems = rowsMap.get(rowKey)!;
      // Sort columns left-to-right
      rowItems.sort((a, b) => a.x - b.x);

      const rowValues = rowItems.map((col) => {
        const val = col.text;
        // Clean currency or commas to parse numbers where applicable
        const numClean = val.replace(/[$,]/g, '');
        if (!isNaN(Number(numClean)) && numClean !== '') {
          return Number(numClean);
        }
        return val;
      });

      if (rowValues.length > 0) {
        sheetData.push(rowValues);
      }
    }

    const worksheet = XLSX.utils.aoa_to_sheet(sheetData.length > 0 ? sheetData : [['No structured data found']]);
    XLSX.utils.book_append_sheet(workbook, worksheet, `Page ${idx + 1}`);
  });

  const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  return new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/**
 * PDF to PowerPoint (PPTX)
 * Constructs a valid ECMA-376 PresentationML package with slides
 */
/**
 * PDF to PowerPoint (PPTX)
 * Constructs a valid ECMA-376 PresentationML package with slides, extracted images, and full text without truncation.
 */
export async function convertPdfToPowerPoint(buffer: ArrayBuffer | Uint8Array): Promise<Blob> {
  const safeBytes = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : new Uint8Array(safeCloneArrayBuffer(buffer));
  const safeData = await getSafePdfBytes(safeBytes);
  const loadingTask = createPdfLoadingTask(safeData);
  const pdf = await loadingTask.promise;
  const numPages = pdf.numPages;

  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const slideEntries: {
    title: string;
    lines: string[];
    imageBytes?: Uint8Array;
  }[] = [];

  try {
    for (let i = 1; i <= numPages; i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 1.5 });

      // 1. Render page to canvas to capture all embedded images, graphics, charts, and layout
      let imageBytes: Uint8Array | undefined;
      if (typeof document !== 'undefined') {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            await page.render({ canvasContext: ctx, canvas: canvas as unknown as HTMLCanvasElement, viewport }).promise;
            const dataUrl = canvas.toDataURL('image/png', 0.92);
            const base64 = dataUrl.split(',')[1];
            const binaryStr = atob(base64);
            const bytes = new Uint8Array(binaryStr.length);
            for (let b = 0; b < binaryStr.length; b++) {
              bytes[b] = binaryStr.charCodeAt(b);
            }
            imageBytes = bytes;
          }
        } catch (e) {
          console.warn('Failed to render PDF page to image:', e);
        }
      }

      // 2. Extract all text content without any truncation limit
      const textContent = await page.getTextContent();
      const rawLines: string[] = [];
      for (const item of textContent.items as any[]) {
        if (item.str && item.str.trim() !== '') {
          rawLines.push(item.str.trim());
        }
      }

      const title = rawLines[0] || `Page ${i}`;
      const bodyLines = rawLines.slice(1);

      // Chunk body lines into groups of 16 lines max per slide to prevent truncation and overflow
      const chunkSize = 16;
      if (bodyLines.length === 0) {
        slideEntries.push({
          title,
          lines: [`Page ${i} Content`],
          imageBytes,
        });
      } else {
        for (let c = 0; c < bodyLines.length; c += chunkSize) {
          const chunk = bodyLines.slice(c, c + chunkSize);
          const chunkTitle = c === 0 ? title : `${title} (Cont. ${Math.floor(c / chunkSize) + 1})`;
          slideEntries.push({
            title: chunkTitle,
            lines: chunk,
            imageBytes: c === 0 ? imageBytes : undefined, // attach rendered page graphic to the first slide of the page
          });
        }
      }
    }
  } finally {
    cleanupPdfDocument(pdf);
  }

  const totalSlides = slideEntries.length;

  // Root Content Types
  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${slideEntries.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('\n')}
</Types>`;
  zip.file('[Content_Types].xml', contentTypesXml);

  // Root rels
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );

  // Presentation XML
  const slideRelsLst = slideEntries
    .map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`)
    .join('');

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst/>
  <p:sldIdLst>${slideRelsLst}</p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000" type="screen16x9"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
  );

  // Presentation rels
  const presRels = slideEntries
    .map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`)
    .join('');

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${presRels}
</Relationships>`
  );

  // Generate slides and slide rels
  let imageCounter = 1;
  slideEntries.forEach((entry, i) => {
    const slideNum = i + 1;
    const bodyParagraphs = entry.lines
      .map((line) => `<a:p><a:r><a:rPr lang="en-US" sz="1600"/><a:t>${escapeXml(line)}</a:t></a:r></a:p>`)
      .join('');

    let imageShapeXml = '';
    let slideRelsXml = '';

    if (entry.imageBytes) {
      const imgName = `image${imageCounter}.png`;
      zip.file(`ppt/media/${imgName}`, entry.imageBytes);

      slideRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${imgName}"/>
</Relationships>`;
      zip.file(`ppt/slides/_rels/slide${slideNum}.xml.rels`, slideRelsXml);

      imageShapeXml = `
      <!-- Page/Image Render -->
      <p:pic>
        <p:nvPr><p:cNvPr id="4" name="Page Image"/><p:cNvPicPr/><p:nvPr/></p:nvPr>
        <p:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
        <p:spPr><a:xfrm><a:off x="6500000" y="1500000"/><a:ext cx="5200000" cy="4800000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
      </p:pic>`;

      imageCounter++;
    }

    const textWidth = entry.imageBytes ? '5200000' : '10515600';

    const slideXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <!-- Title Box -->
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="838200" y="533400"/><a:ext cx="10515600" cy="1143000"/></a:xfrm></p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" b="1" sz="2800"/><a:t>${escapeXml(entry.title)}</a:t></a:r></a:p></p:txBody>
      </p:sp>
      <!-- Body Content Box -->
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Body"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="838200" y="1981200"/><a:ext cx="${textWidth}" cy="4114800"/></a:xfrm></p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/>${bodyParagraphs}</p:txBody>
      </p:sp>
      ${imageShapeXml}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrLst/></p:clrMapOvr>
</p:sld>`;

    zip.file(`ppt/slides/slide${slideNum}.xml`, slideXml);
  });

  return await zip.generateAsync({ type: 'blob' });
}

function escapeXml(unsafe: string): string {
  // Strip XML 1.0 illegal control characters (\x00-\x08, \x0B, \x0C, \x0E-\x1F)
  const cleaned = unsafe.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
  return cleaned.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&apos;';
      case '"': return '&quot;';
      default: return c;
    }
  });
}

/**
 * Decode common XML/HTML entities into readable characters
 */
function decodeXmlEntities(str: string): string {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

/**
 * Extract readable text from legacy binary .doc, .ppt, .rtf, or XML/HTML files
 * without requiring Node Buffer or the 6MB officeparser bundle.
 */
export function extractLegacyBinaryOfficeText(bytes: Uint8Array): string {
  const decoderUtf8 = new TextDecoder('utf-8', { fatal: false });
  const rawUtf8 = decoderUtf8.decode(bytes);

  // 1. Check if RTF format ({\rtf...)
  if (rawUtf8.trimStart().startsWith('{\\rtf')) {
    const cleaned = rawUtf8
      .replace(/\\par\b/g, '\n')
      .replace(/\\line\b/g, '\n')
      .replace(/\\tab\b/g, '  ')
      .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
      .replace(/\\u(-?\d+)\??/g, (_, dec) => {
        const c = parseInt(dec, 10);
        return String.fromCharCode(c < 0 ? c + 65536 : c);
      })
      .replace(/\{\\(?:fonttbl|colortbl|stylesheet|info|pict|object|header|footer)[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/gi, '')
      .replace(/\\[a-zA-Z]+-?\d*\s?/g, '')
      .replace(/[{}]/g, '');
    return cleaned.trim();
  }

  // 2. Check if HTML or Word XML format
  if (/<(?:html|body|w:document|w:wordDocument|p|div|table)\b/i.test(rawUtf8)) {
    const withBreaks = rawUtf8
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<\/(?:p|div|h[1-6]|tr|li|w:p|w:tr)>/gi, '\n')
      .replace(/<(?:br|w:br)\b[^>]*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ');
    return decodeXmlEntities(withBreaks)
      .split('\n')
      .map((l) => l.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n');
  }

  // 3. Binary OLE2 (.doc / .ppt) or plain text: extract UTF-16LE and ASCII text runs
  const ignoredTokens = new Set([
    'Root Entry',
    'WordDocument',
    'SummaryInformation',
    'DocumentSummaryInformation',
    'CompObj',
    '1Table',
    '0Table',
    'Data',
    'ObjectPool',
    'Microsoft Word',
    'MSWordDoc',
    'Word.Document.8',
    'Normal.dotm',
    'Normal.dot',
    'Times New Roman',
    'Calibri',
    'Arial',
    'Cambria',
    'PowerPoint Document',
    'Current User',
  ]);

  const chunks: string[] = [];

  // Extract UTF-16LE runs (used by Word 97-2003 for Unicode text streams)
  let currentUtf16 = '';
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    const code = bytes[i] | (bytes[i + 1] << 8);
    if (
      (code >= 32 && code <= 126) ||
      code === 9 ||
      code === 10 ||
      code === 13 ||
      (code >= 0x00a0 && code <= 0x024f) ||
      (code >= 0x2010 && code <= 0x2027)
    ) {
      currentUtf16 += code === 13 ? '\n' : String.fromCharCode(code);
    } else {
      const trimmed = currentUtf16.trim();
      if (trimmed.length >= 6 && !ignoredTokens.has(trimmed) && /[a-zA-Z0-9]{2,}/.test(trimmed)) {
        chunks.push(trimmed);
      }
      currentUtf16 = '';
    }
  }
  if (currentUtf16.trim().length >= 6) {
    chunks.push(currentUtf16.trim());
  }

  // Extract ASCII / Latin1 runs (used by Word 97-2003 compressed 8-bit text streams)
  let currentAscii = '';
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if ((b >= 32 && b <= 126) || b === 9 || b === 10 || b === 13) {
      currentAscii += b === 13 ? '\n' : String.fromCharCode(b);
    } else {
      const trimmed = currentAscii.trim();
      if (
        trimmed.length >= 8 &&
        !ignoredTokens.has(trimmed) &&
        !/^[A-Za-z0-9+/=]{32,}$/.test(trimmed) &&
        /[a-zA-Z]{3,}/.test(trimmed) &&
        !trimmed.startsWith('http://schemas.') &&
        !trimmed.startsWith('<?xml')
      ) {
        chunks.push(trimmed);
      }
      currentAscii = '';
    }
  }
  if (currentAscii.trim().length >= 8) {
    chunks.push(currentAscii.trim());
  }

  return chunks.join('\n').trim();
}

/**
 * Extract all readable text and embedded images from a .docx ZIP archive
 */
export async function extractDocxContentFromZip(
  safeBytes: Uint8Array
): Promise<{ text: string; images: { data: Uint8Array; isPng: boolean }[] }> {
  const images: { data: Uint8Array; isPng: boolean }[] = [];
  const paragraphs: string[] = [];

  try {
    const { default: JSZip } = await import('jszip');
    const ab = safeBytes.buffer.slice(
      safeBytes.byteOffset,
      safeBytes.byteOffset + safeBytes.byteLength
    ) as ArrayBuffer;
    const zip = await JSZip.loadAsync(ab);

    // Collect all relevant XML parts inside word/
    const xmlPaths: string[] = [];
    zip.forEach((relativePath) => {
      if (
        /^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/i.test(
          relativePath
        )
      ) {
        xmlPaths.push(relativePath);
      }
    });

    // Ensure word/document.xml is processed first after headers
    xmlPaths.sort((a, b) => {
      const rank = (p: string) =>
        p.includes('header') ? 0 : p.includes('document.xml') ? 1 : 2;
      return rank(a) - rank(b);
    });

    for (const xmlPath of xmlPaths) {
      const file = zip.file(xmlPath);
      if (!file) continue;
      const xml = await file.async('text');

      // Split by paragraph or table row tags to preserve document structure
      const blocks = xml.split(/<\/(?:w:p|w:tr|a:p)>/i);
      for (const block of blocks) {
        const textMatches = block.match(/<(?:w:t|a:t|w:instrText)\b[^>]*>([\s\S]*?)<\/(?:w:t|a:t|w:instrText)>/gi);
        if (textMatches && textMatches.length > 0) {
          const line = textMatches
            .map((m) => decodeXmlEntities(m.replace(/<[^>]+>/g, '')))
            .join('')
            .replace(/\s+/g, ' ')
            .trim();
          if (line) paragraphs.push(line);
        } else if (/<v:textpath\b[^>]*string="([^"]+)"/i.test(block)) {
          const m = block.match(/<v:textpath\b[^>]*string="([^"]+)"/i);
          if (m && m[1]) paragraphs.push(decodeXmlEntities(m[1]).trim());
        }
      }
    }

    // Collect embedded images in word/media/*
    const mediaEntries: { path: string; isPng: boolean }[] = [];
    zip.forEach((relativePath) => {
      const lower = relativePath.toLowerCase();
      if (lower.startsWith('word/media/')) {
        if (lower.endsWith('.png')) {
          mediaEntries.push({ path: relativePath, isPng: true });
        } else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
          mediaEntries.push({ path: relativePath, isPng: false });
        }
      }
    });

    for (const entry of mediaEntries.slice(0, 25)) {
      const mediaFile = zip.file(entry.path);
      if (mediaFile) {
        const imgBytes = await mediaFile.async('uint8array');
        if (imgBytes.byteLength > 0) {
          images.push({ data: imgBytes, isPng: entry.isPng });
        }
      }
    }
  } catch {
    // Not a valid ZIP/DOCX archive; caller will fall back to binary/RTF parser
  }

  return {
    text: paragraphs.join('\n').trim(),
    images,
  };
}

/**
 * Word to PDF (.doc and .docx -> PDF)
 */
export async function convertWordToPdf(buffer: ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  const safeBytes = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : new Uint8Array(safeCloneArrayBuffer(buffer));
  
  if (safeBytes.byteLength < 16) {
    throw new Error('Invalid Word document: file is empty or corrupted.');
  }

  let text = '';
  let embeddedImages: { data: Uint8Array; isPng: boolean }[] = [];

  // 1. Try parsing as .docx using mammoth first
  try {
    const { default: mammoth } = await import('mammoth');
    const ab = safeBytes.buffer.slice(safeBytes.byteOffset, safeBytes.byteOffset + safeBytes.byteLength) as ArrayBuffer;
    const result = await mammoth.extractRawText({ arrayBuffer: ab.slice(0) });
    text = (result.value || '').trim();

    if (!text) {
      const htmlRes = await mammoth.convertToHtml({ arrayBuffer: ab.slice(0) });
      if (htmlRes.value) {
        const stripped = decodeXmlEntities(
          htmlRes.value
            .replace(/<\/(?:p|div|h[1-6]|tr|li)>/gi, '\n')
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<[^>]+>/g, ' ')
        )
          .split('\n')
          .map((l) => l.replace(/\s+/g, ' ').trim())
          .filter(Boolean)
          .join('\n');
        if (stripped) text = stripped;
      }
    }
  } catch {
    // Proceed to JSZip / legacy binary fallbacks
  }

  // 2. Inspect .docx ZIP structure directly for headers/footers/tables/textboxes and embedded media images
  const zipExtracted = await extractDocxContentFromZip(safeBytes);
  if (!text && zipExtracted.text) {
    text = zipExtracted.text;
  }
  if (zipExtracted.images.length > 0) {
    embeddedImages = zipExtracted.images;
  }

  // 3. Fallback to legacy binary .doc / .rtf / HTML / UTF-16LE / ASCII text extractor
  if (!text && embeddedImages.length === 0) {
    text = extractLegacyBinaryOfficeText(safeBytes);
  }

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const margin = 48;
  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const maxLineWidth = pageWidth - margin * 2;

  let currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const addNewPage = () => {
    currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;
  };

  if (text.trim()) {
    const lines = text.split('\n');

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        y -= 12; // paragraph break
        if (y < margin) addNewPage();
        continue;
      }

      const isHeading = trimmed.length < 60 && (rawLine === rawLine.toUpperCase() || trimmed.endsWith(':'));
      const activeFont = isHeading ? boldFont : font;
      const fontSize = isHeading ? 14 : 10.5;
      const lineHeight = fontSize + 4.5;

      // Word wrapping with Unicode-safe measurement and drawing
      const words = trimmed.split(/\s+/);
      let currentLine = '';

      for (const word of words) {
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        const testWidth = safeWidthOfText(activeFont, testLine, fontSize);

        if (testWidth > maxLineWidth && currentLine) {
          if (y - lineHeight < margin) addNewPage();
          safeDrawText(currentPage, currentLine, {
            x: margin,
            y,
            size: fontSize,
            font: activeFont,
            color: isHeading ? rgb(0.06, 0.1, 0.21) : rgb(0.18, 0.2, 0.28),
          });
          y -= lineHeight;
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      }

      if (currentLine) {
        if (y - lineHeight < margin) addNewPage();
        safeDrawText(currentPage, currentLine, {
          x: margin,
          y,
          size: fontSize,
          font: activeFont,
          color: isHeading ? rgb(0.06, 0.1, 0.21) : rgb(0.18, 0.2, 0.28),
        });
        y -= lineHeight;
      }
    }
  }

  // Embed any extracted images from word/media/*
  for (const imgEntry of embeddedImages) {
    try {
      const pdfImg = imgEntry.isPng
        ? await pdfDoc.embedPng(imgEntry.data)
        : await pdfDoc.embedJpg(imgEntry.data);
      const maxImgW = pageWidth - margin * 2;
      const maxImgH = pageHeight - margin * 2 - 40;
      const scale = Math.min(1, maxImgW / pdfImg.width, maxImgH / pdfImg.height);
      const drawW = pdfImg.width * scale;
      const drawH = pdfImg.height * scale;

      if (y - drawH < margin) {
        addNewPage();
      }
      currentPage.drawImage(pdfImg, {
        x: margin + (maxImgW - drawW) / 2,
        y: y - drawH,
        width: drawW,
        height: drawH,
      });
      y -= drawH + 18;
    } catch {
      // Skip unsupported image stream
    }
  }

  return await pdfDoc.save();
}

/**
 * Excel to PDF (XLSX / XLS -> PDF)
 * Supports all worksheets, unlimited rows and columns, horizontal & vertical pagination,
 * repeating column headers, multi-line cell wrapping, dates, currency, formulas, and merged cells.
 */
export async function convertExcelToPdf(
  buffer: ArrayBuffer | Uint8Array,
  orientation: 'portrait' | 'landscape' = 'landscape'
): Promise<Uint8Array> {
  const safeBytes = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : new Uint8Array(safeCloneArrayBuffer(buffer));
  if (safeBytes.byteLength < 16) {
    throw new Error('Invalid Excel file: file is empty or corrupted.');
  }

  const XLSX = await import('xlsx');
  let workbook: XLSXTypes.WorkBook;
  try {
    const safeData = safeBytes.buffer.slice(safeBytes.byteOffset, safeBytes.byteOffset + safeBytes.byteLength);
    workbook = XLSX.read(safeData, {
      type: 'array',
      cellDates: true,
      cellNF: true,
      cellStyles: true,
      cellFormula: true,
    });
  } catch (err: any) {
    throw new Error(err?.message || 'Failed to parse spreadsheet. The file may be corrupted or in an unsupported format.');
  }

  if (!workbook || !workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('The spreadsheet contains no worksheets.');
  }

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = orientation === 'landscape' ? 841.89 : 595.28;
  const pageHeight = orientation === 'landscape' ? 595.28 : 841.89;
  const margin = 32;
  const usableWidth = pageWidth - margin * 2;
  const footerHeight = 18;

  // Helper to wrap text into multiple lines within a given pixel width
  const wrapCellText = (text: string, maxWidth: number, activeFont: any, fontSize: number): string[] => {
    if (!text) return [''];
    const clean = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const paragraphs = clean.split('\n');
    const lines: string[] = [];

    for (const para of paragraphs) {
      const trimmed = para.trim();
      if (!trimmed) {
        lines.push('');
        continue;
      }
      const words = trimmed.split(/\s+/);
      let currentLine = '';

      for (const word of words) {
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        if (safeWidthOfText(activeFont, testLine, fontSize) <= maxWidth) {
          currentLine = testLine;
        } else {
          if (currentLine) {
            lines.push(currentLine);
          }
          // If a single word is wider than maxWidth, break it character by character
          if (safeWidthOfText(activeFont, word, fontSize) > maxWidth) {
            let charChunk = '';
            for (const ch of word) {
              const testChunk = charChunk + ch;
              if (safeWidthOfText(activeFont, testChunk, fontSize) <= maxWidth) {
                charChunk = testChunk;
              } else {
                if (charChunk) lines.push(charChunk);
                charChunk = ch;
              }
            }
            currentLine = charChunk;
          } else {
            currentLine = word;
          }
        }
      }
      if (currentLine) {
        lines.push(currentLine);
      }
    }
    return lines.length > 0 ? lines : [''];
  };

  // Format a single SheetJS cell preserving formatted strings, dates, numbers, and calculated formula values
  const formatCellValue = (cell: XLSXTypes.CellObject | undefined): { text: string; isNumeric: boolean; isBold?: boolean; bgHex?: string } => {
    if (!cell || (cell.v === undefined && cell.w === undefined && !cell.f)) {
      return { text: '', isNumeric: false };
    }
    const isNumeric = cell.t === 'n';
    let text = '';

    if (cell.w !== undefined && String(cell.w).trim() !== '') {
      text = String(cell.w);
    } else if (cell.v instanceof Date) {
      text = cell.v.toISOString().split('T')[0];
    } else if (cell.v !== undefined && cell.v !== null) {
      text = String(cell.v);
    } else if (cell.f) {
      text = `=${cell.f}`;
    }

    const style = (cell as any).s;
    const isBold = Boolean(style?.font?.bold);
    const bgHex = style?.fill?.fgColor?.rgb || style?.fgColor?.rgb;

    return { text, isNumeric, isBold, bgHex };
  };

  let totalRenderedSheets = 0;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;

    // Extract sheet grid using sheet_to_json as baseline + cell-level inspection for merges/styles
    const rawRows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });

    // Trim trailing completely empty rows
    let lastNonEmptyRow = -1;
    let maxColIndex = -1;

    for (let r = 0; r < rawRows.length; r++) {
      const row = rawRows[r] || [];
      let rowHasValue = false;
      for (let c = 0; c < row.length; c++) {
        const cellAddr = XLSX.utils.encode_cell({ r, c });
        const cellObj = sheet[cellAddr];
        const val = row[c] !== undefined && row[c] !== '' ? String(row[c]) : formatCellValue(cellObj).text;
        if (val.trim() !== '') {
          rowHasValue = true;
          if (c > maxColIndex) maxColIndex = c;
        }
      }
      if (rowHasValue) {
        lastNonEmptyRow = r;
      }
    }

    // Account for merged cells expanding the grid
    const merges: XLSXTypes.Range[] = sheet['!merges'] || [];
    for (const m of merges) {
      const topLeftAddr = XLSX.utils.encode_cell({ r: m.s.r, c: m.s.c });
      const topLeftVal = formatCellValue(sheet[topLeftAddr]).text;
      if (topLeftVal.trim() !== '') {
        if (m.e.r > lastNonEmptyRow) lastNonEmptyRow = m.e.r;
        if (m.e.c > maxColIndex) maxColIndex = m.e.c;
      }
    }

    if (lastNonEmptyRow < 0 || maxColIndex < 0) {
      continue;
    }

    totalRenderedSheets++;
    const numRows = lastNonEmptyRow + 1;
    const numCols = maxColIndex + 1;

    // Build normalized 2D matrix of cell descriptors
    interface CellItem {
      text: string;
      isNumeric: boolean;
      isBold: boolean;
      colSpan: number;
      skip: boolean;
    }

    const grid: CellItem[][] = Array.from({ length: numRows }, (_, r) =>
      Array.from({ length: numCols }, (__, c) => {
        const addr = XLSX.utils.encode_cell({ r, c });
        const info = formatCellValue(sheet[addr]);
        const fallbackText = rawRows[r]?.[c] !== undefined && rawRows[r]?.[c] !== '' ? String(rawRows[r][c]) : '';
        return {
          text: info.text || fallbackText,
          isNumeric: info.isNumeric,
          isBold: Boolean(info.isBold || r === 0),
          colSpan: 1,
          skip: false,
        };
      })
    );

    // Apply horizontal merge spans
    for (const m of merges) {
      if (m.s.r < numRows && m.s.c < numCols) {
        const spanCols = Math.min(m.e.c, numCols - 1) - m.s.c + 1;
        grid[m.s.r][m.s.c].colSpan = Math.max(1, spanCols);
        for (let r = m.s.r; r <= Math.min(m.e.r, numRows - 1); r++) {
          for (let c = m.s.c; c <= Math.min(m.e.c, numCols - 1); c++) {
            if (r === m.s.r && c === m.s.c) continue;
            if (r === m.s.r) {
              grid[r][c].skip = true;
            }
          }
        }
      }
    }

    // Determine optimal column widths based on content and sheet['!cols']
    const fontSize = numCols > 10 ? 8 : 8.5;
    const headerFontSize = numCols > 10 ? 8.5 : 9;
    const cellPadX = 4;

    const colWidths: number[] = new Array(numCols).fill(50);
    const sheetCols = sheet['!cols'] || [];

    for (let c = 0; c < numCols; c++) {
      let maxContentW = 42;
      // Sample up to 250 rows for fast column width estimation
      const sampleStep = Math.max(1, Math.floor(numRows / 250));
      for (let r = 0; r < numRows; r += sampleStep) {
        const cell = grid[r][c];
        if (!cell || cell.skip || cell.colSpan > 1 || !cell.text) continue;
        const lines = cell.text.split('\n');
        for (const l of lines) {
          const w = safeWidthOfText(r === 0 ? boldFont : font, l, r === 0 ? headerFontSize : fontSize) + cellPadX * 2 + 4;
          if (w > maxContentW) maxContentW = w;
        }
      }
      // Also check row 0 explicitly
      if (grid[0]?.[c]?.text) {
        const w0 = safeWidthOfText(boldFont, grid[0][c].text, headerFontSize) + cellPadX * 2 + 4;
        if (w0 > maxContentW) maxContentW = w0;
      }
      const colWpx = sheetCols[c]?.wpx;
      const excelW = colWpx ? colWpx * 0.75 : 0;
      colWidths[c] = Math.min(Math.max(maxContentW, excelW, 44), 190);
    }

    // Split columns into horizontal page groups (bands) that fit within usableWidth
    const colBands: { startCol: number; endCol: number; widths: number[] }[] = [];
    let bandStart = 0;
    while (bandStart < numCols) {
      let sumW = 0;
      let bandEnd = bandStart;
      while (bandEnd < numCols) {
        const nextW = colWidths[bandEnd];
        if (sumW + nextW > usableWidth && bandEnd > bandStart) {
          break;
        }
        sumW += nextW;
        bandEnd++;
      }
      const rawBandWidths = colWidths.slice(bandStart, bandEnd);
      const bandTotal = rawBandWidths.reduce((a, b) => a + b, 0) || 1;
      // Scale band widths proportionally to fill usableWidth cleanly
      const scale = usableWidth / bandTotal;
      const scaledWidths = rawBandWidths.map((w) => w * scale);

      colBands.push({
        startCol: bandStart,
        endCol: bandEnd - 1,
        widths: scaledWidths,
      });
      bandStart = bandEnd;
    }

    // Pre-wrap text and compute row heights per horizontal band so multi-line cells are never clipped
    for (let bandIdx = 0; bandIdx < colBands.length; bandIdx++) {
      const band = colBands[bandIdx];
      const bandColCount = band.endCol - band.startCol + 1;

      const drawRowOnPage = (
        page: any,
        rowIdx: number,
        topY: number,
        isHeaderStyle: boolean
      ): number => {
        const rowCells = grid[rowIdx];
        const fSize = isHeaderStyle ? headerFontSize : fontSize;
        const lineH = fSize + 2.5;

        // Wrap cells and determine row height
        const wrappedCells: { lines: string[]; x: number; width: number; isNumeric: boolean; isBold: boolean }[] = [];
        let maxLines = 1;

        let curX = margin;
        for (let offset = 0; offset < bandColCount; offset++) {
          const c = band.startCol + offset;
          const cell = rowCells[c];
          const w = band.widths[offset];

          if (cell.skip) {
            curX += w;
            continue;
          }

          // Compute effective width for merged cells within this band
          let spanW = w;
          const maxSpanOffset = Math.min(bandColCount - 1, offset + cell.colSpan - 1);
          for (let s = offset + 1; s <= maxSpanOffset; s++) {
            spanW += band.widths[s];
          }

          const activeFont = isHeaderStyle || cell.isBold ? boldFont : font;
          const lines = wrapCellText(cell.text, Math.max(16, spanW - cellPadX * 2), activeFont, fSize);
          if (lines.length > maxLines) maxLines = lines.length;

          wrappedCells.push({
            lines,
            x: curX,
            width: spanW,
            isNumeric: cell.isNumeric && !isHeaderStyle,
            isBold: isHeaderStyle || cell.isBold,
          });

          curX += w;
        }

        const rowHeight = Math.max(18, maxLines * lineH + 7);
        const bottomY = topY - rowHeight;

        // Row background fill
        if (isHeaderStyle) {
          page.drawRectangle({
            x: margin,
            y: bottomY,
            width: usableWidth,
            height: rowHeight,
            color: rgb(0.92, 0.94, 0.98),
          });
        } else if (rowIdx % 2 === 1) {
          page.drawRectangle({
            x: margin,
            y: bottomY,
            width: usableWidth,
            height: rowHeight,
            color: rgb(0.98, 0.98, 0.99),
          });
        }

        // Draw cell borders & wrapped text
        for (const wc of wrappedCells) {
          page.drawRectangle({
            x: wc.x,
            y: bottomY,
            width: wc.width,
            height: rowHeight,
            borderColor: rgb(0.84, 0.86, 0.9),
            borderWidth: 0.5,
          });

          const activeFont = wc.isBold ? boldFont : font;
          let textY = topY - fSize - 3;

          for (const line of wc.lines) {
            let textX = wc.x + cellPadX;
            if (wc.isNumeric) {
              const lw = safeWidthOfText(activeFont, line, fSize);
              textX = Math.max(wc.x + cellPadX, wc.x + wc.width - lw - cellPadX);
            }
            safeDrawText(page, line, {
              x: textX,
              y: textY,
              size: fSize,
              font: activeFont,
              color: isHeaderStyle ? rgb(0.1, 0.12, 0.22) : rgb(0.2, 0.22, 0.26),
            });
            textY -= lineH;
          }
        }

        return rowHeight;
      };

      const startNewBandPage = (includeRepeatHeader: boolean) => {
        const page = pdfDoc.addPage([pageWidth, pageHeight]);
        let curY = pageHeight - margin;

        const bandLabel =
          colBands.length > 1
            ? `Spreadsheet: ${sheetName} (Columns ${band.startCol + 1}–${band.endCol + 1} of ${numCols})`
            : `Spreadsheet: ${sheetName}`;

        safeDrawText(page, bandLabel, {
          x: margin,
          y: curY - 10,
          size: 12,
          font: boldFont,
          color: rgb(0.1, 0.12, 0.2),
        });
        curY -= 20;

        if (includeRepeatHeader && numRows > 1) {
          const usedH = drawRowOnPage(page, 0, curY, true);
          curY -= usedH;
        }

        return { page, curY };
      };

      let { page: currentPage, curY: y } = startNewBandPage(false);

      for (let r = 0; r < numRows; r++) {
        // Estimate required height for row r
        const fSize = r === 0 ? headerFontSize : fontSize;
        const lineH = fSize + 2.5;
        let estMaxLines = 1;
        for (let offset = 0; offset < bandColCount; offset++) {
          const c = band.startCol + offset;
          const cell = grid[r][c];
          if (cell.skip || !cell.text) continue;
          let spanW = band.widths[offset];
          const maxSpanOffset = Math.min(bandColCount - 1, offset + cell.colSpan - 1);
          for (let s = offset + 1; s <= maxSpanOffset; s++) spanW += band.widths[s];
          const activeFont = r === 0 || cell.isBold ? boldFont : font;
          const lines = wrapCellText(cell.text, Math.max(16, spanW - cellPadX * 2), activeFont, fSize);
          if (lines.length > estMaxLines) estMaxLines = lines.length;
        }
        const estRowHeight = Math.max(18, estMaxLines * lineH + 7);

        if (y - estRowHeight < margin + footerHeight && r > 0) {
          const next = startNewBandPage(true);
          currentPage = next.page;
          y = next.curY;
        }

        const actualH = drawRowOnPage(currentPage, r, y, r === 0);
        y -= actualH;
      }
    }
  }

  if (totalRenderedSheets === 0) {
    const page = pdfDoc.addPage([pageWidth, pageHeight]);
    safeDrawText(page, 'Spreadsheet contains no populated data cells.', {
      x: margin,
      y: pageHeight - margin - 20,
      size: 12,
      font,
      color: rgb(0.3, 0.3, 0.35),
    });
  }

  // Stamp page numbers across all generated pages
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;
  pages.forEach((p, idx) => {
    const { width } = p.getSize();
    const label = `Page ${idx + 1} of ${totalPages}`;
    const lw = safeWidthOfText(font, label, 8.5);
    safeDrawText(p, label, {
      x: width - margin - lw,
      y: margin - 14,
      size: 8.5,
      font,
      color: rgb(0.45, 0.47, 0.52),
    });
  });

  return await pdfDoc.save();
}

/**
 * PowerPoint to PDF (.ppt and .pptx -> PDF)
 */
export async function convertPowerPointToPdf(buffer: ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  const safeBytes = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer) : new Uint8Array(safeCloneArrayBuffer(buffer));
  
  if (safeBytes.byteLength < 32) {
    throw new Error('Invalid presentation file: file is empty or corrupted.');
  }

  let slideTexts: { title: string; bullets: string[] }[] = [];

  // 1. Try parsing as .pptx via JSZip
  try {
    const { default: JSZip } = await import('jszip');
    const safeData = safeBytes.buffer.slice(safeBytes.byteOffset, safeBytes.byteOffset + safeBytes.byteLength) as ArrayBuffer;
    const zip = await JSZip.loadAsync(safeData);
    const slideFiles: { name: string }[] = [];

    zip.folder('ppt/slides')?.forEach((relativePath) => {
      if (relativePath.endsWith('.xml') && relativePath.startsWith('slide')) {
        slideFiles.push({ name: relativePath });
      }
    });

    slideFiles.sort((a, b) => {
      const numA = parseInt(a.name.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.name.replace(/\D/g, ''), 10) || 0;
      return numA - numB;
    });

    for (let i = 0; i < slideFiles.length; i++) {
      let title = `Slide ${i + 1}`;
      const bulletTexts: string[] = [];
      const file = zip.file(`ppt/slides/${slideFiles[i].name}`);
      if (file) {
        const textXml = await file.async('text');
        const matches = textXml.match(/<a:t[^>]*>(.*?)<\/a:t>/g);
        if (matches && matches.length > 0) {
          const extracted = matches.map((m) => m.replace(/<\/?[^>]+(>|$)/g, '').trim()).filter(Boolean);
          if (extracted[0]) title = extracted[0];
          extracted.slice(1, 12).forEach((b) => bulletTexts.push(b));
        }
      }
      slideTexts.push({ title, bullets: bulletTexts });
    }
  } catch {
    // 2. Fallback to browser-native binary extractor for legacy .ppt files
    const fullText = extractLegacyBinaryOfficeText(safeBytes);
    if (fullText.trim()) {
      const lines = fullText.split('\n').map((l) => l.trim()).filter(Boolean);
      let currentTitle = 'Slide 1';
      let currentBullets: string[] = [];
      let slideIndex = 1;

      for (let i = 0; i < lines.length; i++) {
        if (i > 0 && i % 8 === 0) {
          slideTexts.push({ title: currentTitle, bullets: currentBullets });
          slideIndex++;
          currentTitle = lines[i] || `Slide ${slideIndex}`;
          currentBullets = [];
        } else if (i === 0) {
          currentTitle = lines[i];
        } else {
          currentBullets.push(lines[i]);
        }
      }
      if (currentBullets.length > 0 || slideTexts.length === 0) {
        slideTexts.push({ title: currentTitle, bullets: currentBullets });
      }
    }
  }

  if (slideTexts.length === 0) {
    slideTexts.push({ title: 'Presentation', bullets: ['No readable slides or content found.'] });
  }

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 841.89; // Landscape 16:9
  const pageHeight = 595.28;
  const margin = 50;

  for (let i = 0; i < slideTexts.length; i++) {
    const slide = slideTexts[i];
    const page = pdfDoc.addPage([pageWidth, pageHeight]);

    // Draw slide background card
    page.drawRectangle({
      x: margin,
      y: margin,
      width: pageWidth - margin * 2,
      height: pageHeight - margin * 2,
      color: rgb(0.98, 0.98, 1.0),
      borderColor: rgb(0.85, 0.85, 0.95),
      borderWidth: 1,
    });

    // Draw Slide Title
    safeDrawText(page, slide.title, {
      x: margin + 40,
      y: pageHeight - margin - 60,
      size: 22,
      font: boldFont,
      color: rgb(0.1, 0.1, 0.2),
    });

    // Draw bullets
    let y = pageHeight - margin - 120;
    slide.bullets.forEach((item) => {
      if (y > margin + 50) {
        safeDrawText(page, `•  ${item}`, {
          x: margin + 40,
          y,
          size: 13,
          font,
          color: rgb(0.25, 0.25, 0.3),
        });
        y -= 26;
      }
    });

    // Page indicator
    safeDrawText(page, `${i + 1} / ${slideTexts.length}`, {
      x: pageWidth - margin - 60,
      y: margin + 30,
      size: 11,
      font,
      color: rgb(0.5, 0.5, 0.6),
    });
  }

  return await pdfDoc.save();
}

/**
 * HTML to PDF (delegates to isolated iframe renderer in htmlToPdfService)
 */
export async function convertHtmlToPdf(
  htmlContent: string,
  pageSize: 'a4' | 'letter' = 'a4',
  orientation: 'portrait' | 'landscape' = 'portrait'
): Promise<Uint8Array> {
  const { convertHtmlToPdf: renderHtmlToPdf } = await import('./htmlToPdfService');
  return renderHtmlToPdf(htmlContent, pageSize, orientation);
}

/**
 * PDF to Markdown
 */
export async function convertPdfToMarkdown(buffer: ArrayBuffer): Promise<string> {
  const pages = await extractPdfStructuredPages(buffer);
  const mdLines: string[] = [];

  pages.forEach((page) => {
    mdLines.push(`\n<!-- Page ${page.pageNumber} -->\n`);

    // Group items into lines
    const lines: { y: number; fontSize: number; text: string }[] = [];
    let curLine: { y: number; fontSize: number; text: string } | null = null;

    for (const item of page.items) {
      if (!curLine) {
        curLine = { y: item.y, fontSize: item.fontSize, text: item.str };
      } else {
        if (Math.abs(curLine.y - item.y) < 4) {
          curLine.text += ' ' + item.str;
          curLine.fontSize = Math.max(curLine.fontSize, item.fontSize);
        } else {
          lines.push(curLine);
          curLine = { y: item.y, fontSize: item.fontSize, text: item.str };
        }
      }
    }
    if (curLine) lines.push(curLine);

    for (const line of lines) {
      const str = line.text.trim();
      if (!str) continue;

      if (line.fontSize >= 20) {
        mdLines.push(`# ${str}\n`);
      } else if (line.fontSize >= 15) {
        mdLines.push(`## ${str}\n`);
      } else if (line.fontSize >= 13) {
        mdLines.push(`### ${str}\n`);
      } else if (str.startsWith('•') || str.startsWith('-')) {
        mdLines.push(`- ${str.replace(/^[-•]\s*/, '')}`);
      } else {
        mdLines.push(`${str}\n`);
      }
    }
  });

  return mdLines.join('\n');
}
