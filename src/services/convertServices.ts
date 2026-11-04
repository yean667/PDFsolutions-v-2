import { pdfjsLib, getSafePdfBytes, createPdfLoadingTask, safeCloneArrayBuffer, safeCloneUint8Array, cleanupPdfDocument } from '../lib/pdfjsConfig';
import { Document, Paragraph, TextRun, HeadingLevel, Packer } from 'docx';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import JSZip from 'jszip';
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
  const pages = await extractPdfStructuredPages(buffer);
  const docxParagraphs: Paragraph[] = [];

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
  const pages = await extractPdfStructuredPages(buffer);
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
export async function convertPdfToPowerPoint(buffer: ArrayBuffer): Promise<Blob> {
  const pages = await extractPdfStructuredPages(buffer);
  const zip = new JSZip();

  // Root content types
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${pages.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('\n')}
</Types>`
  );

  // Root relationships
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );

  // Presentation slides XML
  const slideRels = pages
    .map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`)
    .join('');

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst/>
  <p:sldIdLst>${slideRels}</p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000" type="screen16x9"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
  );

  // Presentation relationships
  const presRels = pages
    .map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`)
    .join('');

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${presRels}
</Relationships>`
  );

  // Slides
  pages.forEach((page, i) => {
    const pageNum = i + 1;
    const titleText = page.items[0]?.str || `Slide ${pageNum}`;
    const bodyLines = page.items.slice(1, 15).map((item) => item.str.trim()).filter(Boolean);

    const bodyParagraphs = bodyLines.length > 0
      ? bodyLines.map((line) => `<a:p><a:r><a:rPr lang="en-US" sz="1800"/><a:t>${escapeXml(line)}</a:t></a:r></a:p>`).join('')
      : `<a:p><a:r><a:rPr lang="en-US" sz="1800"/><a:t>Page ${pageNum} Content</a:t></a:r></a:p>`;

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
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" b="1" sz="3200"/><a:t>${escapeXml(titleText)}</a:t></a:r></a:p></p:txBody>
      </p:sp>
      <!-- Body Content Box -->
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Body"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="838200" y="1981200"/><a:ext cx="10515600" cy="4114800"/></a:xfrm></p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/>${bodyParagraphs}</p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrLst/></p:clrMapOvr>
</p:sld>`;

    zip.file(`ppt/slides/slide${pageNum}.xml`, slideXml);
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
 * Word to PDF (DOCX -> PDF)
 */
export async function convertWordToPdf(buffer: ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  const safeData = (buffer instanceof Uint8Array ? safeCloneUint8Array(buffer).buffer : safeCloneArrayBuffer(buffer)) as ArrayBuffer;
  const result = await mammoth.extractRawText({ arrayBuffer: safeData });
  const text = result.value || '';
  const lines = text.split('\n');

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

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      y -= 12; // paragraph break
      if (y < margin) addNewPage();
      continue;
    }

    const isHeading = trimmed.length < 50 && (rawLine === rawLine.toUpperCase() || trimmed.endsWith(':'));
    const activeFont = isHeading ? boldFont : font;
    const fontSize = isHeading ? 14 : 10;
    const lineHeight = fontSize + 4;

    // Word wrapping with Unicode-safe measurement and drawing
    const words = trimmed.split(' ');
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
          color: isHeading ? rgb(0.1, 0.1, 0.15) : rgb(0.2, 0.2, 0.25),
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
        color: isHeading ? rgb(0.1, 0.1, 0.15) : rgb(0.2, 0.2, 0.25),
      });
      y -= lineHeight;
    }
  }

  return await pdfDoc.save();
}

/**
 * Excel to PDF (XLSX -> PDF)
 */
export async function convertExcelToPdf(
  buffer: ArrayBuffer | Uint8Array,
  orientation: 'portrait' | 'landscape' = 'landscape'
): Promise<Uint8Array> {
  const safeData = buffer instanceof Uint8Array ? safeCloneUint8Array(buffer).buffer : safeCloneArrayBuffer(buffer);
  const workbook = XLSX.read(safeData, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[firstSheetName];
  const data: (string | number)[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = orientation === 'landscape' ? 841.89 : 595.28;
  const pageHeight = orientation === 'landscape' ? 595.28 : 841.89;
  const margin = 36;
  const usableWidth = pageWidth - margin * 2;

  // Determine max columns
  let maxCols = 1;
  data.forEach((r) => {
    if (r.length > maxCols) maxCols = r.length;
  });
  maxCols = Math.min(maxCols, 12); // cap columns per page
  const colWidth = usableWidth / maxCols;

  let currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const rowHeight = 22;

  // Title
  currentPage.drawText(`Spreadsheet: ${firstSheetName}`, {
    x: margin,
    y: y - 8,
    size: 14,
    font: boldFont,
    color: rgb(0.1, 0.1, 0.15),
  });
  y -= 28;

  data.slice(0, 200).forEach((row, rowIdx) => {
    if (y - rowHeight < margin) {
      currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }

    const isHeader = rowIdx === 0;

    // Draw row background for header or alternating stripes
    if (isHeader) {
      currentPage.drawRectangle({
        x: margin,
        y: y - rowHeight + 4,
        width: usableWidth,
        height: rowHeight,
        color: rgb(0.94, 0.94, 0.98),
      });
    } else if (rowIdx % 2 === 1) {
      currentPage.drawRectangle({
        x: margin,
        y: y - rowHeight + 4,
        width: usableWidth,
        height: rowHeight,
        color: rgb(0.98, 0.98, 0.99),
      });
    }

    for (let colIdx = 0; colIdx < maxCols; colIdx++) {
      const cellVal = row[colIdx] !== undefined ? String(row[colIdx]) : '';
      const cellText = cellVal.length > 20 ? cellVal.slice(0, 18) + '…' : cellVal;

      safeDrawText(currentPage, cellText, {
        x: margin + colIdx * colWidth + 4,
        y: y - 12,
        size: isHeader ? 9 : 8.5,
        font: isHeader ? boldFont : font,
        color: isHeader ? rgb(0.15, 0.15, 0.25) : rgb(0.3, 0.3, 0.35),
      });
    }

    // Gridline
    currentPage.drawLine({
      start: { x: margin, y: y - rowHeight + 4 },
      end: { x: margin + usableWidth, y: y - rowHeight + 4 },
      thickness: 0.5,
      color: rgb(0.9, 0.9, 0.93),
    });

    y -= rowHeight;
  });

  return await pdfDoc.save();
}

/**
 * PowerPoint to PDF (PPTX -> PDF)
 */
export async function convertPowerPointToPdf(buffer: ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  const safeData = (buffer instanceof Uint8Array ? safeCloneUint8Array(buffer).buffer : safeCloneArrayBuffer(buffer)) as ArrayBuffer;
  const zip = await JSZip.loadAsync(safeData);
  const slideFiles: { name: string; content: string }[] = [];

  zip.folder('ppt/slides')?.forEach((relativePath, file) => {
    if (relativePath.endsWith('.xml') && relativePath.startsWith('slide')) {
      slideFiles.push({ name: relativePath, content: '' });
    }
  });

  // Sort slides sequentially (slide1.xml, slide2.xml, etc.)
  slideFiles.sort((a, b) => {
    const numA = parseInt(a.name.replace(/\D/g, ''), 10) || 0;
    const numB = parseInt(b.name.replace(/\D/g, ''), 10) || 0;
    return numA - numB;
  });

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 841.89; // Landscape 16:9
  const pageHeight = 595.28;
  const margin = 50;

  for (let i = 0; i < (slideFiles.length > 0 ? slideFiles.length : 1); i++) {
    const page = pdfDoc.addPage([pageWidth, pageHeight]);
    let title = `Slide ${i + 1}`;
    const bulletTexts: string[] = [];

    if (slideFiles[i]) {
      const file = zip.file(`ppt/slides/${slideFiles[i].name}`);
      if (file) {
        const textXml = await file.async('text');
        // Extract text inside <a:t> tags
        const matches = textXml.match(/<a:t[^>]*>(.*?)<\/a:t>/g);
        if (matches && matches.length > 0) {
          const extracted = matches.map((m) => m.replace(/<\/?[^>]+(>|$)/g, '').trim()).filter(Boolean);
          if (extracted[0]) title = extracted[0];
          extracted.slice(1, 8).forEach((b) => bulletTexts.push(b));
        }
      }
    }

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
    safeDrawText(page, title, {
      x: margin + 40,
      y: pageHeight - margin - 60,
      size: 24,
      font: boldFont,
      color: rgb(0.1, 0.1, 0.2),
    });

    // Draw bullets
    let y = pageHeight - margin - 120;
    bulletTexts.forEach((item) => {
      safeDrawText(page, `*  ${item}`, {
        x: margin + 40,
        y,
        size: 14,
        font,
        color: rgb(0.25, 0.25, 0.3),
      });
      y -= 28;
    });

    // Page indicator
    safeDrawText(page, `${i + 1}`, {
      x: pageWidth - margin - 50,
      y: margin + 30,
      size: 11,
      font,
      color: rgb(0.5, 0.5, 0.6),
    });
  }

  return await pdfDoc.save();
}

/**
 * HTML to PDF
 */
export async function convertHtmlToPdf(
  htmlContent: string,
  pageSize: 'a4' | 'letter' = 'a4',
  orientation: 'portrait' | 'landscape' = 'portrait'
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let pageWidth = pageSize === 'a4' ? 595.28 : 612.0;
  let pageHeight = pageSize === 'a4' ? 841.89 : 792.0;

  if (orientation === 'landscape') {
    const temp = pageWidth;
    pageWidth = pageHeight;
    pageHeight = temp;
  }

  const margin = 48;
  const maxLineWidth = pageWidth - margin * 2;
  let currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const addNewPage = () => {
    currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;
  };

  // Strip scripts and extract text nodes/paragraphs
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = htmlContent;

  const elements = Array.from(tempDiv.querySelectorAll('h1, h2, h3, p, li, td, th, div'));
  const linesToDraw: { text: string; isHeading: boolean; size: number }[] = [];

  if (elements.length > 0) {
    elements.forEach((el) => {
      const text = el.textContent?.trim();
      if (!text) return;
      const tagName = el.tagName.toLowerCase();
      const isHeading = tagName.startsWith('h');
      const size = tagName === 'h1' ? 20 : tagName === 'h2' ? 16 : tagName === 'h3' ? 13 : 10;
      linesToDraw.push({ text, isHeading, size });
    });
  } else {
    const raw = tempDiv.textContent || htmlContent;
    raw.split('\n').forEach((l) => {
      if (l.trim()) linesToDraw.push({ text: l.trim(), isHeading: false, size: 10 });
    });
  }

  for (const item of linesToDraw) {
    const activeFont = item.isHeading ? boldFont : font;
    const lineHeight = item.size + 4;

    const words = item.text.split(' ');
    let currentLine = '';

    for (const word of words) {
      const test = currentLine ? `${currentLine} ${word}` : word;
      const w = safeWidthOfText(activeFont, test, item.size);

      if (w > maxLineWidth && currentLine) {
        if (y - lineHeight < margin) addNewPage();
        safeDrawText(currentPage, currentLine, {
          x: margin,
          y,
          size: item.size,
          font: activeFont,
          color: item.isHeading ? rgb(0.1, 0.1, 0.18) : rgb(0.2, 0.2, 0.28),
        });
        y -= lineHeight;
        currentLine = word;
      } else {
        currentLine = test;
      }
    }

    if (currentLine) {
      if (y - lineHeight < margin) addNewPage();
      safeDrawText(currentPage, currentLine, {
        x: margin,
        y,
        size: item.size,
        font: activeFont,
        color: item.isHeading ? rgb(0.1, 0.1, 0.18) : rgb(0.2, 0.2, 0.28),
      });
      y -= lineHeight + (item.isHeading ? 6 : 2);
    }
  }

  return await pdfDoc.save();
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
