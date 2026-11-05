import {
  pdfjsLib,
  getSafePdfBytes,
  createPdfLoadingTask,
  safeCloneArrayBuffer,
  safeCloneUint8Array,
  cleanupPdfDocument,
} from '../lib/pdfjsConfig';
import type * as XLSXTypes from 'xlsx';
import { PDFDocument, rgb, StandardFonts, PDFFont, PDFPage } from 'pdf-lib';
import { safeDrawText, safeWidthOfText } from '../lib/unicodePdf';

export interface ExtractedTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontName?: string;
  isBold?: boolean;
  isItalic?: boolean;
}

export interface LineSegment {
  text: string;
  x: number;
  endX: number;
  width: number;
  fontSize: number;
  isBold: boolean;
  isItalic: boolean;
  runs: {
    text: string;
    fontSize: number;
    isBold: boolean;
    isItalic: boolean;
  }[];
}

export interface ExtractedLine {
  y: number;
  x: number;
  endX: number;
  height: number;
  fontSize: number;
  isBold: boolean;
  isItalic: boolean;
  text: string;
  segments: LineSegment[];
}

export interface ExtractedTable {
  startY: number;
  endY: number;
  colAnchors: number[];
  colWidths: number[];
  rows: {
    y: number;
    cells: {
      text: string;
      isBold: boolean;
      isItalic: boolean;
      fontSize: number;
    }[];
  }[];
}

export interface ExtractedPageBlock {
  type: 'paragraph' | 'table';
  y: number;
  endY: number;
  paragraph?: {
    text: string;
    x: number;
    y: number;
    width: number;
    height: number;
    fontSize: number;
    isBold: boolean;
    isItalic: boolean;
    isHeading: boolean;
    headingLevel: 1 | 2 | 3 | 0;
    isList: boolean;
    alignment: 'left' | 'center' | 'right';
    indentPt: number;
    runs: {
      text: string;
      fontSize: number;
      isBold: boolean;
      isItalic: boolean;
    }[];
  };
  table?: ExtractedTable;
}

export interface ExtractedPageData {
  pageNumber: number;
  width: number;
  height: number;
  items: ExtractedTextItem[];
  lines: ExtractedLine[];
  blocks: ExtractedPageBlock[];
  tables: ExtractedTable[];
  rawText: string;
  hasEmbeddedImages: boolean;
  renderedImageBytes?: Uint8Array;
}

/**
 * Render a PDF.js page to PNG bytes in either Browser (HTMLCanvasElement) or Node (@napi-rs/canvas)
 */
async function renderPdfPageToPngBytes(page: any, scale: number = 1.75): Promise<Uint8Array | undefined> {
  const viewport = page.getViewport({ scale });
  const width = Math.max(1, Math.floor(viewport.width));
  const height = Math.max(1, Math.floor(viewport.height));

  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      try {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          await page.render({
            canvasContext: ctx,
            canvas: canvas as unknown as HTMLCanvasElement,
            viewport,
          }).promise;
          const dataUrl = canvas.toDataURL('image/png');
          const base64 = dataUrl.split(',')[1];
          if (base64) {
            const binaryStr = atob(base64);
            const bytes = new Uint8Array(binaryStr.length);
            for (let i = 0; i < binaryStr.length; i++) {
              bytes[i] = binaryStr.charCodeAt(i);
            }
            return bytes;
          }
        }
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    } catch {
      // Fallback below
    }
  }

  // Node / Headless fallback using @napi-rs/canvas if available
  try {
    const napiCanvasPkg = '@napi-rs/canvas';
    const canvasMod: any = await import(/* @vite-ignore */ napiCanvasPkg);
    if (canvasMod && typeof canvasMod.createCanvas === 'function') {
      const canvas = canvasMod.createCanvas(width, height);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      await page.render({
        canvasContext: ctx as any,
        canvas: canvas as any,
        viewport,
      }).promise;
      const pngBuf: Uint8Array = canvas.toBuffer('image/png');
      return new Uint8Array(pngBuf);
    }
  } catch {
    // Ignore if not in Node or canvas fails
  }

  return undefined;
}

/**
 * Detect bold/italic flags from PDF font name & style metadata
 */
function detectFontFlags(fontName: string, styleFamily?: string): { isBold: boolean; isItalic: boolean } {
  const combined = `${fontName || ''} ${styleFamily || ''}`.toLowerCase();
  const isBold = /bold|black|heavy|demi|semibold|extrabold|ultrabold|\bbd\b|[-_]b\b/.test(combined);
  const isItalic = /italic|oblique|slanted|\bit\b|[-_]i\b/.test(combined);
  return { isBold, isItalic };
}

/**
 * Group sorted text items on a page into structured lines, segments, paragraphs, and tables
 */
function buildLinesAndBlocksFromItems(
  items: ExtractedTextItem[],
  pageWidth: number,
  pageHeight: number
): {
  lines: ExtractedLine[];
  blocks: ExtractedPageBlock[];
  tables: ExtractedTable[];
} {
  if (items.length === 0) {
    return { lines: [], blocks: [], tables: [] };
  }

  // 1. Group items into horizontal lines by Y coordinate
  const rawLineGroups: ExtractedTextItem[][] = [];
  for (const item of items) {
    if (!item.str || item.str.trim() === '') continue;
    let matchedGroup: ExtractedTextItem[] | null = null;
    for (const grp of rawLineGroups) {
      const refY = grp[0].y;
      const refFontSize = grp[0].fontSize || 11;
      const tolerance = Math.max(3.5, Math.min(refFontSize, item.fontSize) * 0.42);
      if (Math.abs(refY - item.y) <= tolerance) {
        matchedGroup = grp;
        break;
      }
    }
    if (matchedGroup) {
      matchedGroup.push(item);
    } else {
      rawLineGroups.push([item]);
    }
  }

  // Sort line groups top-to-bottom (descending Y in PDF coordinate space)
  rawLineGroups.sort((a, b) => b[0].y - a[0].y);

  const lines: ExtractedLine[] = [];

  for (const grp of rawLineGroups) {
    grp.sort((a, b) => a.x - b.x);

    const segments: LineSegment[] = [];
    let curSeg: LineSegment | null = null;

    for (const it of grp) {
      const approxWidth =
        it.width > 0 ? it.width : Math.max(it.fontSize * 0.52 * it.str.length, it.fontSize * 0.4);
      const itemEndX = it.x + approxWidth;
      const isBold = Boolean(it.isBold);
      const isItalic = Boolean(it.isItalic);

      if (!curSeg) {
        curSeg = {
          text: it.str,
          x: it.x,
          endX: itemEndX,
          width: approxWidth,
          fontSize: it.fontSize,
          isBold,
          isItalic,
          runs: [{ text: it.str, fontSize: it.fontSize, isBold, isItalic }],
        };
      } else {
        const gap = it.x - curSeg.endX;
        const avgFont = (curSeg.fontSize + it.fontSize) / 2;
        // A gap larger than 1.45x fontSize (and at least 14pt) indicates a separate column/tab stop
        const colGapThreshold = Math.max(avgFont * 1.45, 14);

        if (gap > colGapThreshold) {
          curSeg.text = curSeg.text.trim();
          if (curSeg.text) segments.push(curSeg);
          curSeg = {
            text: it.str,
            x: it.x,
            endX: itemEndX,
            width: approxWidth,
            fontSize: it.fontSize,
            isBold,
            isItalic,
            runs: [{ text: it.str, fontSize: it.fontSize, isBold, isItalic }],
          };
        } else {
          // Same segment: decide whether to insert a space between items
          const needsSpace =
            gap > avgFont * 0.16 &&
            !curSeg.text.endsWith(' ') &&
            !it.str.startsWith(' ') &&
            !/^[,.;:!?)}\]%]$/.test(it.str.trim()) &&
            !/^[({[$]$/.test(curSeg.text.slice(-1));

          const prefix = needsSpace ? ' ' : '';
          curSeg.text += prefix + it.str;
          curSeg.endX = Math.max(curSeg.endX, itemEndX);
          curSeg.width = curSeg.endX - curSeg.x;
          curSeg.fontSize = Math.max(curSeg.fontSize, it.fontSize);

          const lastRun = curSeg.runs[curSeg.runs.length - 1];
          if (
            lastRun &&
            lastRun.isBold === isBold &&
            lastRun.isItalic === isItalic &&
            Math.abs(lastRun.fontSize - it.fontSize) < 1.5
          ) {
            lastRun.text += prefix + it.str;
          } else {
            curSeg.runs.push({
              text: prefix + it.str,
              fontSize: it.fontSize,
              isBold,
              isItalic,
            });
          }
          curSeg.isBold = curSeg.runs.every((r) => r.isBold);
          curSeg.isItalic = curSeg.runs.every((r) => r.isItalic);
        }
      }
    }

    if (curSeg && curSeg.text.trim()) {
      curSeg.text = curSeg.text.trim();
      segments.push(curSeg);
    }

    if (segments.length === 0) continue;

    const lineY = grp.reduce((acc, i) => acc + i.y, 0) / grp.length;
    const maxFont = Math.max(...segments.map((s) => s.fontSize));
    const maxH = Math.max(...grp.map((i) => i.height || i.fontSize));
    const lineX = segments[0].x;
    const lineEndX = segments[segments.length - 1].endX;
    const allBold = segments.every((s) => s.isBold);
    const allItalic = segments.every((s) => s.isItalic);

    lines.push({
      y: lineY,
      x: lineX,
      endX: lineEndX,
      height: maxH,
      fontSize: maxFont,
      isBold: allBold,
      isItalic: allItalic,
      text: segments.map((s) => s.text).join('   '),
      segments,
    });
  }

  // 2. Identify multi-column table regions vs paragraph regions
  const blocks: ExtractedPageBlock[] = [];
  const tables: ExtractedTable[] = [];

  // Calculate median body font size and left margin
  const fontSizes = lines.map((l) => l.fontSize).sort((a, b) => a - b);
  const bodyFontSize = fontSizes[Math.floor(fontSizes.length / 2)] || 11;
  const leftPositions = lines.map((l) => l.x).sort((a, b) => a - b);
  const baseLeftMargin = leftPositions[Math.floor(leftPositions.length * 0.15)] || 48;

  let i = 0;
  while (i < lines.length) {
    // Check if lines[i...] starts a table region (at least 2 consecutive lines with >=2 segments, or a group where >=2 lines have multiple segments with aligned X coordinates)
    if (lines[i].segments.length >= 2) {
      let tableEndIdx = i;
      while (tableEndIdx + 1 < lines.length) {
        const nextLine = lines[tableEndIdx + 1];
        const prevLine = lines[tableEndIdx];
        const verticalGap = Math.abs(prevLine.y - nextLine.y);
        if (verticalGap > Math.max(prevLine.fontSize * 3.8, 44)) break;

        if (nextLine.segments.length >= 2) {
          tableEndIdx++;
        } else if (
          nextLine.segments.length === 1 &&
          tableEndIdx + 2 < lines.length &&
          lines[tableEndIdx + 2].segments.length >= 2 &&
          Math.abs(nextLine.y - lines[tableEndIdx + 2].y) < 36
        ) {
          // Allow a single-segment continuation or sparse row inside a table
          tableEndIdx++;
        } else {
          break;
        }
      }

      const candidateLines = lines.slice(i, tableEndIdx + 1);
      const multiSegCount = candidateLines.filter((l) => l.segments.length >= 2).length;

      if (multiSegCount >= 2) {
        // Cluster X coordinates of segments across candidateLines to establish column anchors
        const rawXs: number[] = [];
        for (const cl of candidateLines) {
          for (const seg of cl.segments) {
            rawXs.push(seg.x);
          }
        }
        rawXs.sort((a, b) => a - b);

        const colAnchors: number[] = [];
        const clusterTolerance = 26;
        for (const xVal of rawXs) {
          if (colAnchors.length === 0 || Math.abs(xVal - colAnchors[colAnchors.length - 1]) > clusterTolerance) {
            colAnchors.push(xVal);
          } else {
            // Update anchor gently toward cluster center
            colAnchors[colAnchors.length - 1] = (colAnchors[colAnchors.length - 1] * 2 + xVal) / 3;
          }
        }

        if (colAnchors.length >= 2 && colAnchors.length <= 14) {
          const numCols = colAnchors.length;
          const colWidths: number[] = [];
          const maxTableRight = Math.max(...candidateLines.map((l) => l.endX), pageWidth - baseLeftMargin);
          for (let c = 0; c < numCols; c++) {
            const nextX = c + 1 < numCols ? colAnchors[c + 1] : maxTableRight;
            colWidths.push(Math.max(40, nextX - colAnchors[c]));
          }

          const tableRows = candidateLines.map((cl) => {
            const cells = Array.from({ length: numCols }, () => ({
              text: '',
              isBold: false,
              isItalic: false,
              fontSize: cl.fontSize,
            }));

            for (const seg of cl.segments) {
              // Find closest column anchor
              let bestCol = 0;
              let bestDist = Math.abs(seg.x - colAnchors[0]);
              for (let c = 1; c < numCols; c++) {
                const dist = Math.abs(seg.x - colAnchors[c]);
                if (dist < bestDist) {
                  bestDist = dist;
                  bestCol = c;
                }
              }
              if (cells[bestCol].text) {
                cells[bestCol].text += ' ' + seg.text;
                cells[bestCol].isBold = cells[bestCol].isBold && seg.isBold;
              } else {
                cells[bestCol] = {
                  text: seg.text,
                  isBold: seg.isBold,
                  isItalic: seg.isItalic,
                  fontSize: seg.fontSize,
                };
              }
            }

            return { y: cl.y, cells };
          });

          const extractedTable: ExtractedTable = {
            startY: candidateLines[0].y,
            endY: candidateLines[candidateLines.length - 1].y,
            colAnchors,
            colWidths,
            rows: tableRows,
          };

          tables.push(extractedTable);
          blocks.push({
            type: 'table',
            y: extractedTable.startY,
            endY: extractedTable.endY,
            table: extractedTable,
          });

          i = tableEndIdx + 1;
          continue;
        }
      }
    }

    // Otherwise process as a paragraph (merging wrapped lines that belong to the same paragraph)
    const firstLine = lines[i];
    const paraLines: ExtractedLine[] = [firstLine];

    const isBulletLine = (str: string) => /^([•●▪◦\-*+]|\d+[.)]|[a-zA-Z][.)])\s+/.test(str.trim());
    const isHeadingCandidate = (l: ExtractedLine) =>
      l.fontSize >= bodyFontSize * 1.25 || (l.isBold && l.fontSize >= bodyFontSize * 1.1 && l.text.length < 110);

    if (!isHeadingCandidate(firstLine) && !isBulletLine(firstLine.text)) {
      while (i + 1 < lines.length) {
        const prev = paraLines[paraLines.length - 1];
        const next = lines[i + 1];
        if (next.segments.length >= 2) break;
        if (isHeadingCandidate(next) || isBulletLine(next.text)) break;

        const yGap = Math.abs(prev.y - next.y);
        const fontDiff = Math.abs(prev.fontSize - next.fontSize);
        const xDiff = Math.abs(prev.x - next.x);

        // Merge wrapped lines if vertical spacing is normal line-height (< 1.75 * fontSize) and similar X/fontSize
        if (yGap <= prev.fontSize * 1.78 && fontDiff <= 1.5 && xDiff <= 30) {
          paraLines.push(next);
          i++;
        } else {
          break;
        }
      }
    }

    const combinedRuns: { text: string; fontSize: number; isBold: boolean; isItalic: boolean }[] = [];
    paraLines.forEach((pl, idx) => {
      for (const seg of pl.segments) {
        for (const r of seg.runs) {
          combinedRuns.push({ ...r });
        }
      }
      if (idx < paraLines.length - 1) {
        combinedRuns.push({
          text: ' ',
          fontSize: pl.fontSize,
          isBold: pl.isBold,
          isItalic: pl.isItalic,
        });
      }
    });

    const fullText = paraLines.map((pl) => pl.segments.map((s) => s.text).join(' ')).join(' ').trim();
    const maxFont = Math.max(...paraLines.map((pl) => pl.fontSize));
    const minX = Math.min(...paraLines.map((pl) => pl.x));
    const maxEndX = Math.max(...paraLines.map((pl) => pl.endX));
    const boxWidth = Math.max(20, maxEndX - minX);
    const topY = paraLines[0].y;
    const bottomY = paraLines[paraLines.length - 1].y - paraLines[paraLines.length - 1].height;

    // Determine alignment (left / center / right)
    const lineMidX = (minX + maxEndX) / 2;
    const pageMidX = pageWidth / 2;
    let alignment: 'left' | 'center' | 'right' = 'left';
    if (boxWidth < pageWidth * 0.72) {
      if (Math.abs(lineMidX - pageMidX) < 28 && minX > baseLeftMargin + 20) {
        alignment = 'center';
      } else if (pageWidth - maxEndX < 65 && minX > pageWidth * 0.45) {
        alignment = 'right';
      }
    }

    let headingLevel: 1 | 2 | 3 | 0 = 0;
    if (maxFont >= Math.max(17.5, bodyFontSize * 1.55)) {
      headingLevel = 1;
    } else if (maxFont >= Math.max(14, bodyFontSize * 1.28)) {
      headingLevel = 2;
    } else if (maxFont >= Math.max(12.5, bodyFontSize * 1.15) && paraLines[0].isBold && fullText.length < 100) {
      headingLevel = 3;
    }

    const isList = isBulletLine(fullText);
    const indentPt = Math.max(0, minX - baseLeftMargin);

    blocks.push({
      type: 'paragraph',
      y: topY,
      endY: bottomY,
      paragraph: {
        text: fullText,
        x: minX,
        y: topY,
        width: boxWidth,
        height: Math.max(maxFont * 1.3, topY - bottomY),
        fontSize: maxFont,
        isBold: paraLines.every((pl) => pl.isBold),
        isItalic: paraLines.every((pl) => pl.isItalic),
        isHeading: headingLevel > 0,
        headingLevel,
        isList,
        alignment,
        indentPt: alignment === 'left' && indentPt > 12 ? Math.min(indentPt, 180) : 0,
        runs: combinedRuns,
      },
    });

    i++;
  }

  return { lines, blocks, tables };
}

/**
 * Extract structured text items, lines, tables, and optional page renders from PDF
 */
export async function extractPdfStructuredPages(
  buffer: ArrayBuffer | Uint8Array,
  options?: { renderPageImages?: boolean; renderScale?: number }
): Promise<ExtractedPageData[]> {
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
      const stylesMap = (textContent as any).styles || {};

      // Check if page has raster images via operatorList
      let hasEmbeddedImages = false;
      try {
        const opList = await page.getOperatorList();
        const OPS = (pdfjsLib as any).OPS;
        if (OPS && opList?.fnArray) {
          for (const fn of opList.fnArray) {
            if (
              fn === OPS.paintImageXObject ||
              fn === OPS.paintInlineImageXObject ||
              fn === OPS.paintImageXObjectRepeat
            ) {
              hasEmbeddedImages = true;
              break;
            }
          }
        }
      } catch {
        // Ignore operator list inspection errors
      }

      const items: ExtractedTextItem[] = [];
      const textPieces: string[] = [];

      for (const item of textContent.items as any[]) {
        if (!item.str || item.str.trim() === '') continue;
        const tx = item.transform;
        const x = tx[4];
        const y = tx[5];
        const fontSize = Math.hypot(tx[0], tx[1]) || Math.hypot(tx[2], tx[3]) || 12;
        const fontName = item.fontName || '';
        const styleObj = stylesMap[fontName];
        const { isBold, isItalic } = detectFontFlags(fontName, styleObj?.fontFamily);

        items.push({
          str: item.str,
          x,
          y,
          width: item.width || 0,
          height: item.height || fontSize,
          fontSize,
          fontName,
          isBold,
          isItalic,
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

      const { lines, blocks, tables } = buildLinesAndBlocksFromItems(items, viewport.width, viewport.height);

      let renderedImageBytes: Uint8Array | undefined;
      if (options?.renderPageImages || items.length === 0 || hasEmbeddedImages) {
        renderedImageBytes = await renderPdfPageToPngBytes(page, options?.renderScale || 1.75);
      }

      pages.push({
        pageNumber: i,
        width: viewport.width,
        height: viewport.height,
        items,
        lines,
        blocks,
        tables,
        rawText: textPieces.join(' '),
        hasEmbeddedImages,
        renderedImageBytes,
      });
      try {
        page.cleanup();
      } catch {}
    }

    return pages;
  } finally {
    cleanupPdfDocument(pdf);
  }
}

/**
 * PDF to Word (DOCX)
 * Reconstructs headings, bold/italic runs, alignments, indentation, bullet lists, native Word tables,
 * original page dimensions/orientation, and visual page renders when in 'exact' mode or on graphical pages.
 */
export async function convertPdfToWordDocx(
  buffer: ArrayBuffer | Uint8Array,
  options?: { mode?: 'editable' | 'exact' }
): Promise<Blob> {
  const mode = options?.mode || 'editable';
  const [docxPkg, pages] = await Promise.all([
    import('docx'),
    extractPdfStructuredPages(buffer, {
      renderPageImages: mode === 'exact',
      renderScale: mode === 'exact' ? 2.0 : 1.6,
    }),
  ]);

  const {
    Document,
    Paragraph,
    TextRun,
    HeadingLevel,
    Table,
    TableRow,
    TableCell,
    WidthType,
    AlignmentType,
    BorderStyle,
    ImageRun,
    PageOrientation,
    Packer,
  } = docxPkg;

  const sections: any[] = [];

  for (const page of pages) {
    const isLandscape = page.width > page.height;
    // DOCX page size expects portrait width/height in twips (1 pt = 20 twips) and PageOrientation flag
    const shortSideTwips = Math.round(Math.min(page.width, page.height) * 20);
    const longSideTwips = Math.round(Math.max(page.width, page.height) * 20);
    const marginTwips = mode === 'exact' ? 360 : 720; // 0.25 in for exact, 0.5 in for editable

    const sectionChildren: any[] = [];

    if (mode === 'exact' && page.renderedImageBytes) {
      const targetW = Math.round(page.width - 36);
      const targetH = Math.round(page.height - 36);
      sectionChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 120 },
          children: [
            new ImageRun({
              data: page.renderedImageBytes,
              transformation: {
                width: targetW,
                height: targetH,
              },
              type: 'png',
            } as any),
          ],
        })
      );
    } else {
      // Editable structured reconstruction
      for (const block of page.blocks) {
        if (block.type === 'table' && block.table) {
          const tbl = block.table;
          const totalWidthPt = tbl.colWidths.reduce((a, b) => a + b, 0) || 1;
          const usablePageWidthTwips = Math.max(4000, Math.round((page.width - 72) * 20));

          const docxRows = tbl.rows.map((row, rIdx) => {
            const isHeader = rIdx === 0;
            return new TableRow({
              children: row.cells.map((cell, cIdx) => {
                const colFraction = tbl.colWidths[cIdx] / totalWidthPt;
                const cellWidthTwips = Math.max(600, Math.round(usablePageWidthTwips * colFraction));
                return new TableCell({
                  width: { size: cellWidthTwips, type: WidthType.DXA },
                  shading: isHeader ? { fill: 'F1F5F9' } : undefined,
                  margins: { top: 80, bottom: 80, left: 110, right: 110 },
                  borders: {
                    top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                    left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                    right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                  },
                  children: [
                    new Paragraph({
                      spacing: { before: 20, after: 20 },
                      children: [
                        new TextRun({
                          text: cell.text || '',
                          bold: isHeader || cell.isBold,
                          italics: cell.isItalic,
                          size: Math.round(Math.max(8.5, Math.min(cell.fontSize || 10.5, 14)) * 2),
                          font: 'Calibri',
                        }),
                      ],
                    }),
                  ],
                });
              }),
            });
          });

          if (docxRows.length > 0) {
            sectionChildren.push(
              new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: docxRows,
              })
            );
            sectionChildren.push(new Paragraph({ text: '', spacing: { after: 100 } }));
          }
        } else if (block.type === 'paragraph' && block.paragraph) {
          const p = block.paragraph;
          if (!p.text.trim()) continue;

          const alignMap = {
            left: AlignmentType.LEFT,
            center: AlignmentType.CENTER,
            right: AlignmentType.RIGHT,
          };

          if (p.isHeading) {
            const hLevel =
              p.headingLevel === 1
                ? HeadingLevel.HEADING_1
                : p.headingLevel === 2
                  ? HeadingLevel.HEADING_2
                  : HeadingLevel.HEADING_3;

            sectionChildren.push(
              new Paragraph({
                heading: hLevel,
                alignment: alignMap[p.alignment],
                spacing: { before: p.headingLevel === 1 ? 240 : 180, after: 100 },
                children: p.runs.map(
                  (r) =>
                    new TextRun({
                      text: r.text,
                      bold: true,
                      italics: r.isItalic,
                      size: Math.round(r.fontSize * 2),
                      font: 'Calibri',
                      color: '101936',
                    })
                ),
              })
            );
          } else if (p.isList) {
            const cleanedText = p.text.replace(/^([•●▪◦\-*+]|\d+[.)]|[a-zA-Z][.)])\s+/, '');
            sectionChildren.push(
              new Paragraph({
                bullet: { level: 0 },
                spacing: { before: 40, after: 60 },
                children: [
                  new TextRun({
                    text: cleanedText,
                    bold: p.isBold,
                    italics: p.isItalic,
                    size: Math.round(p.fontSize * 2),
                    font: 'Calibri',
                  }),
                ],
              })
            );
          } else {
            sectionChildren.push(
              new Paragraph({
                alignment: alignMap[p.alignment],
                indent: p.indentPt > 0 ? { left: Math.round(p.indentPt * 20) } : undefined,
                spacing: { before: 40, after: 110, line: 276 },
                children: p.runs.map(
                  (r) =>
                    new TextRun({
                      text: r.text,
                      bold: r.isBold,
                      italics: r.isItalic,
                      size: Math.round(r.fontSize * 2),
                      font: 'Calibri',
                    })
                ),
              })
            );
          }
        }
      }

      // If page had embedded graphics/scanned content and little or no text, embed the rendered visual snapshot too
      if ((sectionChildren.length === 0 || (page.hasEmbeddedImages && page.items.length < 15)) && page.renderedImageBytes) {
        const scale = Math.min(1, (page.width - 72) / page.width);
        sectionChildren.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 120 },
            children: [
              new ImageRun({
                data: page.renderedImageBytes,
                transformation: {
                  width: Math.round(page.width * scale * 0.85),
                  height: Math.round(page.height * scale * 0.85),
                },
                type: 'png',
              } as any),
            ],
          })
        );
      }

      if (sectionChildren.length === 0) {
        sectionChildren.push(
          new Paragraph({
            children: [new TextRun({ text: ' ', size: 20 })],
          })
        );
      }
    }

    sections.push({
      properties: {
        page: {
          size: {
            width: shortSideTwips,
            height: longSideTwips,
            orientation: isLandscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
          },
          margin: {
            top: marginTwips,
            right: marginTwips,
            bottom: marginTwips,
            left: marginTwips,
          },
        },
      },
      children: sectionChildren,
    });
  }

  if (sections.length === 0) {
    sections.push({
      properties: {},
      children: [new Paragraph({ text: 'No content found in PDF.' })],
    });
  }

  if (sections.length === 0) {
    sections.push({
      children: [new Paragraph({ children: [new TextRun('No content found in PDF document.')] })],
    });
  }
  const doc = new Document({ sections });
  return await Packer.toBlob(doc);
}

/**
 * PDF to Excel (XLSX)
 * Reconstructs aligned multi-column tables and structured rows with accurate column clustering,
 * typed numbers/currencies/percentages/dates, and automatic column widths.
 */
export async function convertPdfToExcel(buffer: ArrayBuffer | Uint8Array): Promise<Blob> {
  const [XLSX, pages] = await Promise.all([
    import('xlsx'),
    extractPdfStructuredPages(buffer),
  ]);
  const workbook = XLSX.utils.book_new();

  const parseExcelCellValue = (raw: string): string | number => {
    const val = raw.trim();
    if (!val) return '';
    // Currency or comma-formatted numbers: e.g., $1,234.56 or (1,234.56) or -450.20
    if (/^\(?[$€£¥]?\s*-?\d{1,3}(?:,\d{3})*(?:\.\d+)?\)?$/.test(val) || /^-?\d+(?:\.\d+)?$/.test(val)) {
      const isParenNeg = val.startsWith('(') && val.endsWith(')');
      const cleaned = val.replace(/[$€£¥,()\s]/g, '');
      const num = Number(cleaned);
      if (!isNaN(num) && cleaned !== '') {
        return isParenNeg ? -num : num;
      }
    }
    return val;
  };

  if (pages.length === 0) {
    const ws = XLSX.utils.aoa_to_sheet([['No structured data found in document']]);
    XLSX.utils.book_append_sheet(workbook, ws, 'Sheet 1');
  }
  pages.forEach((page, idx) => {
    const lines = page.lines;
    if (lines.length === 0) {
      const ws = XLSX.utils.aoa_to_sheet([['No structured data found on this page']]);
      XLSX.utils.book_append_sheet(workbook, ws, `Page ${idx + 1}`);
      return;
    }

    // Collect X coordinates of all segments across the page to build global column anchors
    const multiSegLines = lines.filter((l) => l.segments.length >= 2);
    const sourceLinesForCols = multiSegLines.length > 0 ? multiSegLines : lines;

    const rawXs: number[] = [];
    for (const l of sourceLinesForCols) {
      for (const seg of l.segments) {
        rawXs.push(seg.x);
      }
    }
    rawXs.sort((a, b) => a - b);

    const colAnchors: number[] = [];
    const clusterTolerance = 28;
    for (const xVal of rawXs) {
      if (colAnchors.length === 0 || Math.abs(xVal - colAnchors[colAnchors.length - 1]) > clusterTolerance) {
        colAnchors.push(xVal);
      } else {
        colAnchors[colAnchors.length - 1] = (colAnchors[colAnchors.length - 1] * 2 + xVal) / 3;
      }
    }

    if (colAnchors.length === 0) {
      colAnchors.push(48);
    }

    const numCols = Math.min(colAnchors.length, 24);
    const sheetData: (string | number)[][] = [];

    for (const line of lines) {
      if (line.segments.length === 1 && numCols > 1 && line.segments[0].x <= colAnchors[0] + 35) {
        // Full-width heading or paragraph line placed in Column A
        sheetData.push([parseExcelCellValue(line.segments[0].text)]);
        continue;
      }

      const row: (string | number)[] = new Array(numCols).fill('');
      for (const seg of line.segments) {
        let bestCol = 0;
        let bestDist = Math.abs(seg.x - colAnchors[0]);
        for (let c = 1; c < numCols; c++) {
          const dist = Math.abs(seg.x - colAnchors[c]);
          if (dist < bestDist) {
            bestDist = dist;
            bestCol = c;
          }
        }
        const existing = row[bestCol];
        const combinedText = existing !== '' ? `${existing} ${seg.text}` : seg.text;
        row[bestCol] = parseExcelCellValue(combinedText);
      }

      // Trim trailing empty cells
      while (row.length > 1 && row[row.length - 1] === '') {
        row.pop();
      }
      if (row.some((c) => c !== '')) {
        sheetData.push(row);
      }
    }

    const worksheet = XLSX.utils.aoa_to_sheet(
      sheetData.length > 0 ? sheetData : [['No structured data found']]
    );

    // Compute optimal column character widths (!cols)
    const maxColsInSheet = sheetData.reduce((m, r) => Math.max(m, r.length), 1);
    const colSpecs: { wch: number }[] = [];
    for (let c = 0; c < maxColsInSheet; c++) {
      let maxLen = 10;
      for (const r of sheetData) {
        if (r[c] !== undefined && r[c] !== '') {
          const strLen = String(r[c]).length;
          if (strLen > maxLen) maxLen = strLen;
        }
      }
      colSpecs.push({ wch: Math.min(Math.max(maxLen + 3, 10), 48) });
    }
    worksheet['!cols'] = colSpecs;

    XLSX.utils.book_append_sheet(workbook, worksheet, `Page ${idx + 1}`);
  });

  const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  return new Blob([wbout], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

/**
 * PDF to PowerPoint (PPTX)
 * Supports two dedicated modes:
 * 1. 'exact' (Exact Layout Mode): Renders each PDF page at high DPI and embeds it on a slide matching the PDF aspect ratio.
 * 2. 'editable' (Editable Mode): Reconstructs positioned DrawingML text boxes, headings, lists, and native tables (<a:tbl>) at their original PDF coordinates, plus background graphics when present.
 * Produces a 100% ECMA-376 valid OpenXML package with slideMaster, slideLayout, theme, and docProps.
 */
export async function convertPdfToPowerPoint(
  buffer: ArrayBuffer | Uint8Array,
  options?: { mode?: 'exact' | 'editable' }
): Promise<Blob> {
  const mode = options?.mode || 'editable';
  const pages = await extractPdfStructuredPages(buffer, {
    renderPageImages: mode === 'exact',
    renderScale: mode === 'exact' ? 2.0 : 1.5,
  });

  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();

  // Determine presentation slide size in EMUs (1 pt = 12,700 EMU)
  // Default to 16:9 widescreen (960x540 pt -> 12192000 x 6858000 EMU), or adapt to first PDF page aspect ratio
  const firstPage = pages[0];
  let slideWidthPt = 960;
  let slideHeightPt = 540;
  if (firstPage && firstPage.width > 0 && firstPage.height > 0) {
    const ratio = firstPage.width / firstPage.height;
    if (ratio >= 1.15) {
      // Landscape PDF
      slideWidthPt = 960;
      slideHeightPt = Math.round(960 / ratio);
    } else {
      // Portrait or square PDF: keep slide size proportional so pages never stretch or crop
      slideHeightPt = 720;
      slideWidthPt = Math.round(720 * ratio);
    }
  }
  const slideCx = Math.round(slideWidthPt * 12700);
  const slideCy = Math.round(slideHeightPt * 12700);

  // Build slides
  const slideXmlList: { xml: string; imageBytes?: Uint8Array }[] = [];

  for (let idx = 0; idx < pages.length; idx++) {
    const page = pages[idx];
    const scaleX = slideWidthPt / (page.width || slideWidthPt);
    const scaleY = slideHeightPt / (page.height || slideHeightPt);
    const scaleFont = Math.min(scaleX, scaleY);

    const shapesXml: string[] = [];
    let shapeIdCounter = 2;
    let slideImageBytes: Uint8Array | undefined;

    if (mode === 'exact' && page.renderedImageBytes) {
      slideImageBytes = page.renderedImageBytes;
      shapesXml.push(`
      <p:pic>
        <p:nvPicPr>
          <p:cNvPr id="${shapeIdCounter++}" name="Page ${page.pageNumber} Visual"/>
          <p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>
          <p:nvPr/>
        </p:nvPicPr>
        <p:blipFill>
          <a:blip r:embed="rIdImg1"/>
          <a:stretch><a:fillRect/></a:stretch>
        </p:blipFill>
        <p:spPr>
          <a:xfrm>
            <a:off x="0" y="0"/>
            <a:ext cx="${slideCx}" cy="${slideCy}"/>
          </a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
        </p:spPr>
      </p:pic>`);
    } else {
      // Editable mode (or fallback if canvas rendering is unavailable in headless environment)
      if ((page.blocks.length === 0 || (page.hasEmbeddedImages && page.items.length < 10)) && page.renderedImageBytes) {
        slideImageBytes = page.renderedImageBytes;
        shapesXml.push(`
      <p:pic>
        <p:nvPicPr>
          <p:cNvPr id="${shapeIdCounter++}" name="Page ${page.pageNumber} Background Graphic"/>
          <p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>
          <p:nvPr/>
        </p:nvPicPr>
        <p:blipFill>
          <a:blip r:embed="rIdImg1"/>
          <a:stretch><a:fillRect/></a:stretch>
        </p:blipFill>
        <p:spPr>
          <a:xfrm>
            <a:off x="0" y="0"/>
            <a:ext cx="${slideCx}" cy="${slideCy}"/>
          </a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
        </p:spPr>
      </p:pic>`);
      }

      for (const block of page.blocks) {
        if (block.type === 'table' && block.table) {
          const tbl = block.table;
          const tblX = Math.max(0, Math.round((tbl.colAnchors[0] || 36) * scaleX * 12700));
          const topPt = page.height - tbl.startY - 14;
          const tblY = Math.max(0, Math.round(topPt * scaleY * 12700));
          const totalWidthEmu = tbl.colWidths.reduce((s, w) => s + Math.round(w * scaleX * 12700), 0);
          const rowHeightEmu = Math.round(24 * scaleY * 12700);
          const totalHeightEmu = Math.max(rowHeightEmu, tbl.rows.length * rowHeightEmu);

          const gridColsXml = tbl.colWidths
            .map((w) => `<a:gridCol w="${Math.max(457200, Math.round(w * scaleX * 12700))}"/>`)
            .join('');

          const rowsXml = tbl.rows
            .map((row, rIdx) => {
              const isHeader = rIdx === 0;
              const cellsXml = row.cells
                .map((cell) => {
                  const fSz = Math.round(Math.max(9, Math.min(cell.fontSize * scaleFont, 18)) * 100);
                  const fillXml = isHeader
                    ? `<a:solidFill><a:srgbClr val="F1F5F9"/></a:solidFill>`
                    : `<a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>`;
                  return `<a:tc>
                    <a:txBody>
                      <a:bodyPr/>
                      <a:lstStyle/>
                      <a:p>
                        <a:r>
                          <a:rPr lang="en-US" sz="${fSz}" b="${isHeader || cell.isBold ? '1' : '0'}" i="${cell.isItalic ? '1' : '0'}">
                            <a:solidFill><a:srgbClr val="101936"/></a:solidFill>
                          </a:rPr>
                          <a:t>${escapeXml(cell.text || ' ')}</a:t>
                        </a:r>
                      </a:p>
                    </a:txBody>
                    <a:tcPr marL="68580" marR="68580" marT="45720" marB="45720">
                      <a:lnL w="6350"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:lnL>
                      <a:lnR w="6350"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:lnR>
                      <a:lnT w="6350"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:lnT>
                      <a:lnB w="6350"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:lnB>
                      ${fillXml}
                    </a:tcPr>
                  </a:tc>`;
                })
                .join('');
              return `<a:tr h="${rowHeightEmu}">${cellsXml}</a:tr>`;
            })
            .join('');

          shapesXml.push(`
      <p:graphicFrame>
        <p:nvGraphicFramePr>
          <p:cNvPr id="${shapeIdCounter++}" name="Table ${shapeIdCounter}"/>
          <p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr>
          <p:nvPr/>
        </p:nvGraphicFramePr>
        <p:xfrm>
          <a:off x="${tblX}" y="${tblY}"/>
          <a:ext cx="${Math.min(slideCx - tblX, totalWidthEmu)}" cy="${totalHeightEmu}"/>
        </p:xfrm>
        <a:graphic>
          <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">
            <a:tbl>
              <a:tblPr firstRow="1" bandRow="1"/>
              <a:tblGrid>${gridColsXml}</a:tblGrid>
              ${rowsXml}
            </a:tbl>
          </a:graphicData>
        </a:graphic>
      </p:graphicFrame>`);
        } else if (block.type === 'paragraph' && block.paragraph) {
          const p = block.paragraph;
          if (!p.text.trim()) continue;

          // Convert PDF bottom-left origin to Slide top-left origin in EMUs
          const topPt = Math.max(8, page.height - p.y - p.fontSize * 0.9);
          const offX = Math.max(127000, Math.round(p.x * scaleX * 12700));
          const offY = Math.max(91440, Math.round(topPt * scaleY * 12700));
          const extCx = Math.min(
            slideCx - offX - 127000,
            Math.max(Math.round((p.width + 36) * scaleX * 12700), 1800000)
          );
          const extCy = Math.max(Math.round((p.height + 14) * scaleY * 12700), 360000);

          const algn = p.alignment === 'center' ? 'ctr' : p.alignment === 'right' ? 'r' : 'l';

          const runsXml = p.runs
            .map((r) => {
              const sz = Math.round(Math.max(8, Math.min(r.fontSize * scaleFont, 44)) * 100);
              const bAttr = r.isBold || p.isHeading ? ' b="1"' : '';
              const iAttr = r.isItalic ? ' i="1"' : '';
              const colorHex = p.isHeading ? '101936' : '1E293B';
              return `<a:r><a:rPr lang="en-US" sz="${sz}"${bAttr}${iAttr} dirty="0"><a:solidFill><a:srgbClr val="${colorHex}"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${escapeXml(r.text)}</a:t></a:r>`;
            })
            .join('');

          shapesXml.push(`
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="${shapeIdCounter++}" name="TextBox ${shapeIdCounter}"/>
          <p:cNvSpPr txBox="1"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm>
            <a:off x="${offX}" y="${offY}"/>
            <a:ext cx="${extCx}" cy="${extCy}"/>
          </a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:noFill/>
        </p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square" lIns="45720" tIns="22860" rIns="45720" bIns="22860">
            <a:spAutoFit/>
          </a:bodyPr>
          <a:lstStyle/>
          <a:p>
            <a:pPr algn="${algn}"/>
            ${runsXml}
          </a:p>
        </p:txBody>
      </p:sp>`);
        }
      }
    }

    if (shapesXml.length === 0) {
      shapesXml.push(`
      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="2" name="Empty Page Notice"/>
          <p:cNvSpPr txBox="1"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="914400" y="914400"/><a:ext cx="8229600" cy="914400"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
        </p:spPr>
        <p:txBody>
          <a:bodyPr/><a:lstStyle/>
          <a:p><a:r><a:rPr lang="en-US" sz="1800"/><a:t>Page ${page.pageNumber}</a:t></a:r></a:p>
        </p:txBody>
      </p:sp>`);
    }

    const slideXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      ${shapesXml.join('\n')}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrLst/></p:clrMapOvr>
</p:sld>`;

    slideXmlList.push({ xml: slideXml, imageBytes: slideImageBytes });
  }

  // 1. [Content_Types].xml
  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  <Override PartName="/ppt/presProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presProps+xml"/>
  <Override PartName="/ppt/viewProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.viewProps+xml"/>
  <Override PartName="/ppt/tableStyles.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.tableStyles+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
  ${slideXmlList.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('\n  ')}
</Types>`;
  zip.file('[Content_Types].xml', contentTypesXml);

  // 2. _rels/.rels
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`
  );

  // 3. docProps/core.xml and docProps/app.xml
  const nowIso = new Date().toISOString();
  zip.file(
    'docProps/core.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>PDFSolutions Presentation</dc:title>
  <dc:creator>PDFSolutions</dc:creator>
  <dcterms:created xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:modified>
</cp:coreProperties>`
  );

  zip.file(
    'docProps/app.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>PDFSolutions</Application>
  <Slides>${slideXmlList.length}</Slides>
  <ScaleCrop>false</ScaleCrop>
</Properties>`
  );

  // 4. ppt/presentation.xml and ppt/_rels/presentation.xml.rels
  const slideIdEntries = slideXmlList
    .map((_, i) => `<p:sldId id="${256 + i}" r:id="rIdSlide${i + 1}"/>`)
    .join('');

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" saveSubsetFonts="1">
  <p:sldMasterIdLst>
    <p:sldMasterId id="2147483648" r:id="rIdMaster1"/>
  </p:sldMasterIdLst>
  <p:sldIdLst>${slideIdEntries}</p:sldIdLst>
  <p:sldSz cx="${slideCx}" cy="${slideCy}"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
  );

  const presSlideRels = slideXmlList
    .map(
      (_, i) =>
        `<Relationship Id="rIdSlide${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
    )
    .join('\n  ');

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdMaster1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  <Relationship Id="rIdTheme1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>
  <Relationship Id="rIdPresProps" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/presProps" Target="presProps.xml"/>
  <Relationship Id="rIdViewProps" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/viewProps" Target="viewProps.xml"/>
  <Relationship Id="rIdTableStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/tableStyles" Target="tableStyles.xml"/>
  ${presSlideRels}
</Relationships>`
  );

  // 5. Supporting presentation parts
  zip.file(
    'ppt/presProps.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentationPr xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>`
  );

  zip.file(
    'ppt/viewProps.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:viewPr xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>`
  );

  zip.file(
    'ppt/tableStyles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>`
  );

  // 6. Theme, SlideMaster, SlideLayout
  zip.file(
    'ppt/theme/theme1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Office Theme">
  <a:themeElements>
    <a:clrScheme name="Office">
      <a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1>
      <a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="101936"/></a:dk2>
      <a:lt2><a:srgbClr val="F6F7FB"/></a:lt2>
      <a:accent1><a:srgbClr val="2F4BFF"/></a:accent1>
      <a:accent2><a:srgbClr val="FFD84D"/></a:accent2>
      <a:accent3><a:srgbClr val="10B981"/></a:accent3>
      <a:accent4><a:srgbClr val="6366F1"/></a:accent4>
      <a:accent5><a:srgbClr val="EC4899"/></a:accent5>
      <a:accent6><a:srgbClr val="F59E0B"/></a:accent6>
      <a:hlink><a:srgbClr val="2F4BFF"/></a:hlink>
      <a:folHlink><a:srgbClr val="4F46E5"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="Office">
      <a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
      <a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="Office">
      <a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
      <a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
      <a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
      <a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>`
  );

  zip.file(
    'ppt/slideMasters/slideMaster1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst>
    <p:sldLayoutId id="2147483649" r:id="rIdLayout1"/>
  </p:sldLayoutIdLst>
</p:sldMaster>`
  );

  zip.file(
    'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdLayout1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rIdTheme1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`
  );

  zip.file(
    'ppt/slideLayouts/slideLayout1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">
  <p:cSld name="Blank">
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrLst/></p:clrMapOvr>
</p:sldLayout>`
  );

  zip.file(
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdMaster1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`
  );

  // 7. Write slides & slide rels
  if (slideXmlList.length === 0) {
    slideXmlList.push({
      xml: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld>
</p:sld>`,
    });
  }
  slideXmlList.forEach((entry, i) => {
    const slideNum = i + 1;
    zip.file(`ppt/slides/slide${slideNum}.xml`, entry.xml);

    let imgRel = '';
    if (entry.imageBytes) {
      const imgFileName = `page${slideNum}.png`;
      zip.file(`ppt/media/${imgFileName}`, entry.imageBytes);
      imgRel = `\n  <Relationship Id="rIdImg1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${imgFileName}"/>`;
    }

    zip.file(
      `ppt/slides/_rels/slide${slideNum}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdLayout1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>${imgRel}
</Relationships>`
    );
  });

  return await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}

function escapeXml(unsafe: string): string {
  const cleaned = unsafe.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
  return cleaned.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '&':
        return '&amp;';
      case "'":
        return '&apos;';
      case '"':
        return '&quot;';
      default:
        return c;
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
 * Parse a 6-digit hex color string into pdf-lib rgb()
 */
function parseHexColorToRgb(hex: string | undefined, fallback = { r: 0.12, g: 0.15, b: 0.22 }) {
  if (!hex) return rgb(fallback.r, fallback.g, fallback.b);
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  const six = clean.length === 8 ? clean.slice(2) : clean;
  if (six.length === 6) {
    const r = parseInt(six.slice(0, 2), 16) / 255;
    const g = parseInt(six.slice(2, 4), 16) / 255;
    const b = parseInt(six.slice(4, 6), 16) / 255;
    if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
      return rgb(r, g, b);
    }
  }
  return rgb(fallback.r, fallback.g, fallback.b);
}

/**
 * Extract readable text from legacy binary .doc, .ppt, .rtf, or XML/HTML files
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
      .replace(
        /\{\\(?:fonttbl|colortbl|stylesheet|info|pict|object|header|footer)[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/gi,
        ''
      )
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

    xmlPaths.sort((a, b) => {
      const rank = (p: string) =>
        p.includes('header') ? 0 : p.includes('document.xml') ? 1 : 2;
      return rank(a) - rank(b);
    });

    for (const xmlPath of xmlPaths) {
      const file = zip.file(xmlPath);
      if (!file) continue;
      const xml = await file.async('text');

      const blocks = xml.split(/<\/(?:w:p|w:tr|a:p)>/i);
      for (const block of blocks) {
        const textMatches = block.match(
          /<(?:w:t|a:t|w:instrText)\b[^>]*>([\s\S]*?)<\/(?:w:t|a:t|w:instrText)>/gi
        );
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
    // Not a valid ZIP/DOCX archive
  }

  return {
    text: paragraphs.join('\n').trim(),
    images,
  };
}

interface DocxRunItem {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  fontSizePt?: number;
  colorHex?: string;
}

interface DocxParagraphBlock {
  type: 'paragraph';
  styleId?: string;
  alignment: 'left' | 'center' | 'right';
  indentLeftPt: number;
  isList: boolean;
  pageBreakBefore: boolean;
  pageBreakAfter: boolean;
  fontSizePt: number;
  isHeading: boolean;
  runs: DocxRunItem[];
  inlineImages: { rId: string; widthPt?: number; heightPt?: number }[];
}

interface DocxTableCellData {
  paragraphs: DocxParagraphBlock[];
  widthPt?: number;
  bgHex?: string;
  colSpan: number;
}

interface DocxTableBlock {
  type: 'table';
  rows: DocxTableCellData[][];
}

type DocxBodyElement = DocxParagraphBlock | DocxTableBlock;

/**
 * Parse a .docx archive into structured paragraphs, runs, inline images, and tables
 */
async function parseStructuredDocx(safeBytes: Uint8Array): Promise<{
  pageWidthPt: number;
  pageHeightPt: number;
  marginPt: { top: number; right: number; bottom: number; left: number };
  elements: DocxBodyElement[];
  mediaByRId: Map<string, { data: Uint8Array; isPng: boolean }>;
} | null> {
  try {
    const { default: JSZip } = await import('jszip');
    const ab = safeBytes.buffer.slice(
      safeBytes.byteOffset,
      safeBytes.byteOffset + safeBytes.byteLength
    ) as ArrayBuffer;
    const zip = await JSZip.loadAsync(ab);

    const docFile = zip.file('word/document.xml');
    if (!docFile) return null;
    const docXml = await docFile.async('text');

    // 1. Parse word/styles.xml for heading/style font sizes & bold flags
    const styleMap = new Map<string, { fontSizePt?: number; bold?: boolean; italic?: boolean; isHeading?: boolean }>();
    const stylesFile = zip.file('word/styles.xml');
    if (stylesFile) {
      const stylesXml = await stylesFile.async('text');
      const styleRegex = /<w:style\b([^>]*)>([\s\S]*?)<\/w:style>/gi;
      let sm: RegExpExecArray | null;
      while ((sm = styleRegex.exec(stylesXml)) !== null) {
        const attrs = sm[1];
        const inner = sm[2];
        const idMatch = attrs.match(/w:styleId="([^"]+)"/i);
        if (!idMatch) continue;
        const styleId = idMatch[1];
        const nameMatch = inner.match(/<w:name\s+w:val="([^"]+)"/i);
        const styleName = (nameMatch?.[1] || styleId).toLowerCase();

        const szMatch = inner.match(/<w:sz\s+w:val="(\d+)"/i);
        let fontSizePt = szMatch ? parseInt(szMatch[1], 10) / 2 : undefined;
        let bold = /<w:b(?:\s+w:val="(?:true|1)")?\s*\/?>/i.test(inner);
        const italic = /<w:i(?:\s+w:val="(?:true|1)")?\s*\/?>/i.test(inner);
        let isHeading = false;

        if (styleName.includes('heading 1') || styleId.toLowerCase() === 'heading1' || styleName === 'title') {
          fontSizePt = fontSizePt || 20;
          bold = true;
          isHeading = true;
        } else if (styleName.includes('heading 2') || styleId.toLowerCase() === 'heading2' || styleName === 'subtitle') {
          fontSizePt = fontSizePt || 15;
          bold = true;
          isHeading = true;
        } else if (styleName.includes('heading 3') || styleId.toLowerCase() === 'heading3') {
          fontSizePt = fontSizePt || 13;
          bold = true;
          isHeading = true;
        } else if (styleName.includes('heading')) {
          fontSizePt = fontSizePt || 12;
          bold = true;
          isHeading = true;
        }

        styleMap.set(styleId, { fontSizePt, bold, italic, isHeading });
      }
    }

    // 2. Parse word/_rels/document.xml.rels to resolve image relationship IDs
    const mediaByRId = new Map<string, { data: Uint8Array; isPng: boolean }>();
    const relsFile = zip.file('word/_rels/document.xml.rels');
    if (relsFile) {
      const relsXml = await relsFile.async('text');
      const relRegex = /<Relationship\b([^>]*)\/?>/gi;
      let rm: RegExpExecArray | null;
      while ((rm = relRegex.exec(relsXml)) !== null) {
        const attrs = rm[1];
        const idM = attrs.match(/Id="([^"]+)"/i);
        const targetM = attrs.match(/Target="([^"]+)"/i);
        if (idM && targetM) {
          const rId = idM[1];
          let target = targetM[1].replace(/^\.\.\//, '');
          if (!target.startsWith('word/')) {
            target = `word/${target.replace(/^\//, '')}`;
          }
          const lower = target.toLowerCase();
          if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
            const mFile = zip.file(target);
            if (mFile) {
              const bytes = await mFile.async('uint8array');
              if (bytes.byteLength > 0) {
                const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
                mediaByRId.set(rId, { data: bytes, isPng });
              }
            }
          }
        }
      }
    }

    // 3. Parse section page size & margins (<w:sectPr>)
    let pageWidthPt = 595.28; // A4 default
    let pageHeightPt = 841.89;
    const marginPt = { top: 48, right: 48, bottom: 48, left: 48 };

    const pgSzMatch = docXml.match(/<w:pgSz\b([^>]*)\/?>/i);
    if (pgSzMatch) {
      const wM = pgSzMatch[1].match(/w:w="(\d+)"/i);
      const hM = pgSzMatch[1].match(/w:h="(\d+)"/i);
      if (wM && hM) {
        const wPt = parseInt(wM[1], 10) / 20;
        const hPt = parseInt(hM[1], 10) / 20;
        if (wPt >= 200 && hPt >= 200) {
          pageWidthPt = wPt;
          pageHeightPt = hPt;
        }
      }
    }

    const pgMarMatch = docXml.match(/<w:pgMar\b([^>]*)\/?>/i);
    if (pgMarMatch) {
      const topM = pgMarMatch[1].match(/w:top="(\d+)"/i);
      const rightM = pgMarMatch[1].match(/w:right="(\d+)"/i);
      const bottomM = pgMarMatch[1].match(/w:bottom="(\d+)"/i);
      const leftM = pgMarMatch[1].match(/w:left="(\d+)"/i);
      if (topM) marginPt.top = Math.min(90, Math.max(28, parseInt(topM[1], 10) / 20));
      if (rightM) marginPt.right = Math.min(90, Math.max(28, parseInt(rightM[1], 10) / 20));
      if (bottomM) marginPt.bottom = Math.min(90, Math.max(28, parseInt(bottomM[1], 10) / 20));
      if (leftM) marginPt.left = Math.min(90, Math.max(28, parseInt(leftM[1], 10) / 20));
    }

    const parseParagraphXml = (pXml: string): DocxParagraphBlock => {
      const pPrMatch = pXml.match(/<w:pPr\b[^>]*>([\s\S]*?)<\/w:pPr>/i);
      const pPr = pPrMatch ? pPrMatch[1] : '';

      const styleMatch = pPr.match(/<w:pStyle\s+w:val="([^"]+)"/i);
      const styleId = styleMatch?.[1];
      const styleInfo = styleId ? styleMap.get(styleId) : undefined;

      const jcMatch = pPr.match(/<w:jc\s+w:val="([^"]+)"/i);
      const jcVal = (jcMatch?.[1] || '').toLowerCase();
      const alignment: 'left' | 'center' | 'right' =
        jcVal === 'center' ? 'center' : jcVal === 'right' || jcVal === 'end' ? 'right' : 'left';

      const indMatch = pPr.match(/<w:ind\b[^>]*w:left="(\d+)"/i);
      const indentLeftPt = indMatch ? Math.min(180, parseInt(indMatch[1], 10) / 20) : 0;

      const isList =
        /<w:numPr\b/i.test(pPr) ||
        (styleId ? /list|bullet/i.test(styleId) : false);

      const pageBreakBefore =
        /<w:pageBreakBefore\b/i.test(pPr) ||
        /<w:br\s+w:type="page"/i.test(pXml);

      const pageBreakAfter = /<w:sectPr\b/i.test(pPr);

      let isHeading = Boolean(styleInfo?.isHeading);
      let defaultFontSizePt = styleInfo?.fontSizePt || 11;
      let defaultBold = Boolean(styleInfo?.bold);
      const defaultItalic = Boolean(styleInfo?.italic);

      if (!isHeading && styleId) {
        const lowerId = styleId.toLowerCase();
        if (lowerId.startsWith('heading1') || lowerId === 'title') {
          isHeading = true;
          defaultFontSizePt = 20;
          defaultBold = true;
        } else if (lowerId.startsWith('heading2') || lowerId === 'subtitle') {
          isHeading = true;
          defaultFontSizePt = 15;
          defaultBold = true;
        } else if (lowerId.startsWith('heading')) {
          isHeading = true;
          defaultFontSizePt = 13;
          defaultBold = true;
        }
      }

      const runs: DocxRunItem[] = [];
      const inlineImages: { rId: string; widthPt?: number; heightPt?: number }[] = [];

      // Extract embedded drawings/pictures inside this paragraph
      const drawingRegex = /<(?:w:drawing|w:pict)\b[^>]*>([\s\S]*?)<\/(?:w:drawing|w:pict)>/gi;
      let dm: RegExpExecArray | null;
      while ((dm = drawingRegex.exec(pXml)) !== null) {
        const dInner = dm[1];
        const blipMatch =
          dInner.match(/r:embed="([^"]+)"/i) ||
          dInner.match(/r:id="([^"]+)"/i);
        if (blipMatch) {
          const rId = blipMatch[1];
          const extMatch = dInner.match(/<wp:extent\b[^>]*cx="(\d+)"[^>]*cy="(\d+)"/i);
          let widthPt: number | undefined;
          let heightPt: number | undefined;
          if (extMatch) {
            widthPt = parseInt(extMatch[1], 10) / 12700;
            heightPt = parseInt(extMatch[2], 10) / 12700;
          }
          inlineImages.push({ rId, widthPt, heightPt });
        }
      }

      // Extract text runs (<w:r>)
      const runRegex = /<w:r\b[^>]*>([\s\S]*?)<\/w:r>/gi;
      let rMatch: RegExpExecArray | null;
      while ((rMatch = runRegex.exec(pXml)) !== null) {
        const rInner = rMatch[1];
        const rPrMatch = rInner.match(/<w:rPr\b[^>]*>([\s\S]*?)<\/w:rPr>/i);
        const rPr = rPrMatch ? rPrMatch[1] : '';

        const isBold =
          defaultBold ||
          /<w:b(?:\s+w:val="(?:true|1|on)")?\s*\/?>/i.test(rPr);
        const isItalic =
          defaultItalic ||
          /<w:i(?:\s+w:val="(?:true|1|on)")?\s*\/?>/i.test(rPr);
        const isUnderline = /<w:u\b(?![^>]*w:val="none")/i.test(rPr);

        const szMatch = rPr.match(/<w:sz\s+w:val="(\d+)"/i);
        const runFontSizePt = szMatch ? parseInt(szMatch[1], 10) / 2 : defaultFontSizePt;

        const colorMatch = rPr.match(/<w:color\s+w:val="([0-9a-fA-F]{6})"/i);
        const colorHex = colorMatch ? colorMatch[1] : undefined;

        // Collect <w:t>, <w:tab/>, <w:br/> inside run
        let runText = '';
        const tokenRegex = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>|<w:tab\s*\/?>|<w:br\b[^>]*\/?>/gi;
        let tm: RegExpExecArray | null;
        while ((tm = tokenRegex.exec(rInner)) !== null) {
          const fullToken = tm[0];
          if (/^<w:tab/i.test(fullToken)) {
            runText += '    ';
          } else if (/^<w:br/i.test(fullToken)) {
            if (!/w:type="page"/i.test(fullToken)) {
              runText += '\n';
            }
          } else if (tm[1] !== undefined) {
            runText += decodeXmlEntities(tm[1]);
          }
        }

        if (runText) {
          runs.push({
            text: runText,
            bold: isBold,
            italic: isItalic,
            underline: isUnderline,
            fontSizePt: runFontSizePt,
            colorHex,
          });
        }
      }

      // Compute max font size of paragraph
      const maxRunFont = runs.reduce((m, r) => Math.max(m, r.fontSizePt || defaultFontSizePt), defaultFontSizePt);
      if (maxRunFont >= 16) {
        isHeading = true;
      }

      return {
        type: 'paragraph',
        styleId,
        alignment,
        indentLeftPt,
        isList,
        pageBreakBefore,
        pageBreakAfter,
        fontSizePt: maxRunFont,
        isHeading,
        runs,
        inlineImages,
      };
    };

    const parseTableXml = (tblXml: string): DocxTableBlock => {
      const rows: DocxTableCellData[][] = [];
      const trRegex = /<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/gi;
      let trM: RegExpExecArray | null;
      while ((trM = trRegex.exec(tblXml)) !== null) {
        const trInner = trM[1];
        const rowCells: DocxTableCellData[] = [];
        const tcRegex = /<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/gi;
        let tcM: RegExpExecArray | null;
        while ((tcM = tcRegex.exec(trInner)) !== null) {
          const tcInner = tcM[1];
          const tcPrMatch = tcInner.match(/<w:tcPr\b[^>]*>([\s\S]*?)<\/w:tcPr>/i);
          const tcPr = tcPrMatch ? tcPrMatch[1] : '';

          const wMatch = tcPr.match(/<w:tcW\b[^>]*w:w="(\d+)"[^>]*w:type="dxa"/i);
          const widthPt = wMatch ? parseInt(wMatch[1], 10) / 20 : undefined;

          const spanMatch = tcPr.match(/<w:gridSpan\s+w:val="(\d+)"/i);
          const colSpan = spanMatch ? Math.max(1, parseInt(spanMatch[1], 10)) : 1;

          const shdMatch = tcPr.match(/<w:shd\b[^>]*w:fill="([0-9a-fA-F]{6})"/i);
          const bgHex = shdMatch && shdMatch[1].toUpperCase() !== 'AUTO' ? shdMatch[1] : undefined;

          const cellParagraphs: DocxParagraphBlock[] = [];
          const pRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/gi;
          let pM: RegExpExecArray | null;
          while ((pM = pRegex.exec(tcInner)) !== null) {
            cellParagraphs.push(parseParagraphXml(pM[0]));
          }

          rowCells.push({
            paragraphs: cellParagraphs,
            widthPt,
            bgHex,
            colSpan,
          });
        }
        if (rowCells.length > 0) {
          rows.push(rowCells);
        }
      }
      return { type: 'table', rows };
    };

    // Walk top-level <w:p> and <w:tbl> inside <w:body> in document order
    const bodyMatch = docXml.match(/<w:body\b[^>]*>([\s\S]*?)<\/w:body>/i);
    const bodyXml = bodyMatch ? bodyMatch[1] : docXml;

    const elements: DocxBodyElement[] = [];
    let pos = 0;
    while (pos < bodyXml.length) {
      const nextP = bodyXml.indexOf('<w:p', pos);
      const nextTbl = bodyXml.indexOf('<w:tbl', pos);

      if (nextP === -1 && nextTbl === -1) break;

      if (nextTbl !== -1 && (nextP === -1 || nextTbl < nextP)) {
        const endTbl = bodyXml.indexOf('</w:tbl>', nextTbl);
        if (endTbl === -1) break;
        const tblSlice = bodyXml.slice(nextTbl, endTbl + 8);
        elements.push(parseTableXml(tblSlice));
        pos = endTbl + 8;
      } else if (nextP !== -1) {
        // Ensure it's <w:p> or <w:p ...> and not <w:pPr>
        const charAfter = bodyXml[nextP + 4];
        if (charAfter !== '>' && charAfter !== ' ' && charAfter !== '/') {
          pos = nextP + 4;
          continue;
        }
        if (charAfter === '/') {
          // Self-closing <w:p/>
          elements.push({
            type: 'paragraph',
            alignment: 'left',
            indentLeftPt: 0,
            isList: false,
            pageBreakBefore: false,
            pageBreakAfter: false,
            fontSizePt: 11,
            isHeading: false,
            runs: [],
            inlineImages: [],
          });
          pos = nextP + 6;
          continue;
        }
        const endP = bodyXml.indexOf('</w:p>', nextP);
        if (endP === -1) break;
        const pSlice = bodyXml.slice(nextP, endP + 6);
        elements.push(parseParagraphXml(pSlice));
        pos = endP + 6;
      }
    }

    return {
      pageWidthPt,
      pageHeightPt,
      marginPt,
      elements,
      mediaByRId,
    };
  } catch {
    return null;
  }
}

/**
 * Word to PDF (.doc and .docx -> PDF)
 * Preserves headings, bold/italic/underline runs, font sizes, text colors, alignments,
 * indentation, bullet lists, inline/anchored images at their exact document position,
 * and bordered multi-column tables (<w:tbl>) with header shading and cell wrapping.
 */
export async function convertWordToPdf(buffer: ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  const safeBytes =
    buffer instanceof Uint8Array
      ? safeCloneUint8Array(buffer)
      : new Uint8Array(safeCloneArrayBuffer(buffer));

  if (safeBytes.byteLength < 16) {
    throw new Error('Invalid Word document: file is empty or corrupted.');
  }

  // 1. First attempt structured OpenXML (.docx) rendering
  const structured = await parseStructuredDocx(safeBytes);
  const hasStructuredContent =
    structured &&
    (structured.elements.some(
      (el) =>
        (el.type === 'paragraph' &&
          (el.runs.some((r) => r.text.trim() !== '') || el.inlineImages.length > 0)) ||
        (el.type === 'table' && el.rows.length > 0)
    ) ||
      structured.mediaByRId.size > 0);

  if (structured && hasStructuredContent) {
    const pdfDoc = await PDFDocument.create();
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);
    const fontBoldItalic = await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique);

    const pickFont = (bold: boolean, italic: boolean): PDFFont => {
      if (bold && italic) return fontBoldItalic;
      if (bold) return fontBold;
      if (italic) return fontItalic;
      return fontRegular;
    };

    const { pageWidthPt: pageWidth, pageHeightPt: pageHeight, marginPt } = structured;
    const usableWidth = pageWidth - marginPt.left - marginPt.right;

    let currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
    let y = pageHeight - marginPt.top;

    const addNewPage = () => {
      currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - marginPt.top;
    };

    // Cache embedded PDFImage objects by rId
    const embeddedImgCache = new Map<string, any>();
    for (const [rId, media] of structured.mediaByRId.entries()) {
      try {
        const img = media.isPng
          ? await pdfDoc.embedPng(media.data)
          : await pdfDoc.embedJpg(media.data);
        embeddedImgCache.set(rId, img);
      } catch {
        // Skip unsupported media stream
      }
    }

    const drawStyledParagraph = (p: DocxParagraphBlock, boxLeftX: number, boxMaxWidth: number) => {
      if (p.pageBreakBefore && y < pageHeight - marginPt.top - 20) {
        addNewPage();
      }

      // Render any inline/anchored images attached to this paragraph
      for (const imgRef of p.inlineImages) {
        const pdfImg = embeddedImgCache.get(imgRef.rId);
        if (pdfImg) {
          const origW = imgRef.widthPt || pdfImg.width;
          const origH = imgRef.heightPt || pdfImg.height;
          const maxW = Math.min(boxMaxWidth, pageWidth - marginPt.left - marginPt.right);
          const maxH = pageHeight - marginPt.top - marginPt.bottom - 36;
          const scale = Math.min(1, maxW / origW, maxH / origH);
          const drawW = origW * scale;
          const drawH = origH * scale;

          if (y - drawH < marginPt.bottom) {
            addNewPage();
          }
          const imgX =
            p.alignment === 'center'
              ? boxLeftX + (boxMaxWidth - drawW) / 2
              : p.alignment === 'right'
                ? boxLeftX + boxMaxWidth - drawW
                : boxLeftX;
          currentPage.drawImage(pdfImg, {
            x: imgX,
            y: y - drawH,
            width: drawW,
            height: drawH,
          });
          y -= drawH + 10;
        }
      }

      const fullParaText = p.runs.map((r) => r.text).join('');
      if (!fullParaText.trim()) {
        if (p.pageBreakAfter && y < pageHeight - marginPt.top - 20) {
          addNewPage();
        } else {
          y -= 6;
        }
        return;
      }

      if (p.isHeading && y < pageHeight - marginPt.top - 10) {
        y -= 6;
      }

      const startX = boxLeftX + p.indentLeftPt + (p.isList ? 14 : 0);
      const availWidth = Math.max(40, boxMaxWidth - p.indentLeftPt - (p.isList ? 14 : 0));
      const baseFontSize = Math.max(8, Math.min(p.fontSizePt || 11, 28));
      const lineHeight = baseFontSize * 1.35;

      // Tokenize runs into words with style metadata so mixed bold/italic runs wrap accurately
      interface WordToken {
        word: string;
        bold: boolean;
        italic: boolean;
        underline: boolean;
        fontSize: number;
        colorHex?: string;
        isNewline?: boolean;
      }

      const tokens: WordToken[] = [];
      for (const run of p.runs) {
        const parts = run.text.split(/(\n|\s+)/);
        for (const part of parts) {
          if (!part) continue;
          if (part === '\n') {
            tokens.push({
              word: '',
              bold: run.bold,
              italic: run.italic,
              underline: run.underline,
              fontSize: run.fontSizePt || baseFontSize,
              colorHex: run.colorHex,
              isNewline: true,
            });
          } else if (/^\s+$/.test(part)) {
            if (tokens.length > 0 && !tokens[tokens.length - 1].isNewline && !tokens[tokens.length - 1].word.endsWith(' ')) {
              tokens[tokens.length - 1].word += ' ';
            }
          } else {
            tokens.push({
              word: part,
              bold: run.bold,
              italic: run.italic,
              underline: run.underline,
              fontSize: run.fontSizePt || baseFontSize,
              colorHex: run.colorHex,
            });
          }
        }
      }

      // Wrap tokens into visual lines
      const wrappedLines: WordToken[][] = [];
      let currentLineTokens: WordToken[] = [];
      let currentLineW = 0;

      for (const tk of tokens) {
        if (tk.isNewline) {
          wrappedLines.push(currentLineTokens);
          currentLineTokens = [];
          currentLineW = 0;
          continue;
        }
        const f = pickFont(tk.bold, tk.italic);
        const tkWidth = safeWidthOfText(f, tk.word, tk.fontSize);
        if (currentLineW + tkWidth > availWidth && currentLineTokens.length > 0) {
          wrappedLines.push(currentLineTokens);
          currentLineTokens = [tk];
          currentLineW = tkWidth;
        } else {
          currentLineTokens.push(tk);
          currentLineW += tkWidth;
        }
      }
      if (currentLineTokens.length > 0) {
        wrappedLines.push(currentLineTokens);
      }

      wrappedLines.forEach((lineTokens, lineIdx) => {
        if (y - lineHeight < marginPt.bottom) {
          addNewPage();
        }

        // Draw bullet on first line of list item
        if (p.isList && lineIdx === 0) {
          safeDrawText(currentPage, '•', {
            x: startX - 11,
            y: y - baseFontSize,
            size: baseFontSize,
            font: fontBold,
            color: rgb(0.12, 0.16, 0.28),
          });
        }

        // Measure total line width for alignment
        const totalW = lineTokens.reduce((sum, tk, idx) => {
          const textToMeasure = idx === lineTokens.length - 1 ? tk.word.trimEnd() : tk.word;
          return sum + safeWidthOfText(pickFont(tk.bold, tk.italic), textToMeasure, tk.fontSize);
        }, 0);

        let curX = startX;
        if (p.alignment === 'center') {
          curX = startX + Math.max(0, (availWidth - totalW) / 2);
        } else if (p.alignment === 'right') {
          curX = startX + Math.max(0, availWidth - totalW);
        }

        const baselineY = y - baseFontSize;

        lineTokens.forEach((tk, idx) => {
          const drawStr = idx === lineTokens.length - 1 ? tk.word.trimEnd() : tk.word;
          if (!drawStr) return;
          const activeFont = pickFont(tk.bold, tk.italic);
          const textColor = tk.colorHex
            ? parseHexColorToRgb(tk.colorHex)
            : p.isHeading
              ? rgb(0.06, 0.1, 0.21)
              : rgb(0.15, 0.18, 0.25);

          safeDrawText(currentPage, drawStr, {
            x: curX,
            y: baselineY,
            size: tk.fontSize,
            font: activeFont,
            color: textColor,
          });

          const w = safeWidthOfText(activeFont, drawStr, tk.fontSize);
          if (tk.underline) {
            currentPage.drawLine({
              start: { x: curX, y: baselineY - 1.5 },
              end: { x: curX + w, y: baselineY - 1.5 },
              thickness: 0.6,
              color: textColor,
            });
          }
          curX += safeWidthOfText(activeFont, tk.word, tk.fontSize);
        });

        y -= lineHeight;
      });

      y -= p.isHeading ? 6 : 4;
      if (p.pageBreakAfter && y < pageHeight - marginPt.top - 20) {
        addNewPage();
      }
    };

    const drawDocxTable = (tbl: DocxTableBlock) => {
      if (tbl.rows.length === 0) return;
      const maxCols = Math.max(...tbl.rows.map((r) => r.reduce((s, c) => s + c.colSpan, 0)), 1);

      // Compute column widths proportional to explicit widthPt or evenly distributed
      const baseColWidths = new Array(maxCols).fill(usableWidth / maxCols);
      const firstRow = tbl.rows[0];
      if (firstRow && firstRow.length === maxCols && firstRow.every((c) => c.widthPt && c.widthPt > 0)) {
        const sumW = firstRow.reduce((s, c) => s + (c.widthPt || 0), 0) || 1;
        for (let c = 0; c < maxCols; c++) {
          baseColWidths[c] = ((firstRow[c].widthPt || 50) / sumW) * usableWidth;
        }
      }

      const cellPadX = 5;
      const cellPadY = 4;
      const cellFontSize = maxCols > 6 ? 8.5 : 9.5;
      const cellLineH = cellFontSize + 3;

      y -= 4;

      for (let rIdx = 0; rIdx < tbl.rows.length; rIdx++) {
        const row = tbl.rows[rIdx];
        const isHeaderRow = rIdx === 0;

        // Wrap cell lines to determine row height
        const renderedCells: {
          x: number;
          width: number;
          bgHex?: string;
          lines: { text: string; bold: boolean }[];
        }[] = [];

        let colCursor = 0;
        let curX = marginPt.left;
        let maxLinesInRow = 1;

        for (const cell of row) {
          const span = Math.min(cell.colSpan, maxCols - colCursor);
          let cellW = 0;
          for (let s = 0; s < span; s++) {
            cellW += baseColWidths[colCursor + s] || usableWidth / maxCols;
          }
          colCursor += span;

          const cellLines: { text: string; bold: boolean }[] = [];
          const maxTextW = Math.max(20, cellW - cellPadX * 2);

          for (const cp of cell.paragraphs) {
            const pText = cp.runs.map((r) => r.text).join('').trim();
            if (!pText) continue;
            const isBold = isHeaderRow || cp.runs.some((r) => r.bold);
            const activeFont = isBold ? fontBold : fontRegular;
            const words = pText.split(/\s+/);
            let curLine = '';
            for (const word of words) {
              const testLine = curLine ? `${curLine} ${word}` : word;
              if (safeWidthOfText(activeFont, testLine, cellFontSize) <= maxTextW) {
                curLine = testLine;
              } else {
                if (curLine) cellLines.push({ text: curLine, bold: isBold });
                curLine = word;
              }
            }
            if (curLine) cellLines.push({ text: curLine, bold: isBold });
          }

          if (cellLines.length > maxLinesInRow) {
            maxLinesInRow = cellLines.length;
          }

          renderedCells.push({
            x: curX,
            width: cellW,
            bgHex: cell.bgHex,
            lines: cellLines,
          });

          curX += cellW;
        }

        const rowHeight = Math.max(20, maxLinesInRow * cellLineH + cellPadY * 2 + 2);
        if (y - rowHeight < marginPt.bottom) {
          addNewPage();
        }

        const bottomY = y - rowHeight;

        for (const rc of renderedCells) {
          const fillColor = rc.bgHex
            ? parseHexColorToRgb(rc.bgHex, { r: 0.95, g: 0.96, b: 0.98 })
            : isHeaderRow
              ? rgb(0.94, 0.96, 0.98)
              : rgb(1, 1, 1);

          currentPage.drawRectangle({
            x: rc.x,
            y: bottomY,
            width: rc.width,
            height: rowHeight,
            color: fillColor,
            borderColor: rgb(0.8, 0.83, 0.88),
            borderWidth: 0.6,
          });

          let textY = y - cellPadY - cellFontSize;
          for (const ln of rc.lines) {
            safeDrawText(currentPage, ln.text, {
              x: rc.x + cellPadX,
              y: textY,
              size: cellFontSize,
              font: ln.bold ? fontBold : fontRegular,
              color: rgb(0.12, 0.15, 0.22),
            });
            textY -= cellLineH;
          }
        }

        y -= rowHeight;
      }

      y -= 8;
    };

    for (const el of structured.elements) {
      if (el.type === 'paragraph') {
        drawStyledParagraph(el, marginPt.left, usableWidth);
      } else if (el.type === 'table') {
        drawDocxTable(el);
      }
    }

    return await pdfDoc.save();
  }

  // 2. Fallback for legacy .doc / .rtf / non-standard files using Mammoth + ZIP + Binary extractors
  let text = '';
  let embeddedImages: { data: Uint8Array; isPng: boolean }[] = [];

  try {
    const { default: mammoth } = await import('mammoth');
    const ab = safeBytes.buffer.slice(
      safeBytes.byteOffset,
      safeBytes.byteOffset + safeBytes.byteLength
    ) as ArrayBuffer;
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

  const zipExtracted = await extractDocxContentFromZip(safeBytes);
  if (!text && zipExtracted.text) {
    text = zipExtracted.text;
  }
  if (zipExtracted.images.length > 0) {
    embeddedImages = zipExtracted.images;
  }

  if (!text && embeddedImages.length === 0) {
    text = extractLegacyBinaryOfficeText(safeBytes);
  }

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const margin = 48;
  const pageWidth = 595.28;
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
        y -= 12;
        if (y < margin) addNewPage();
        continue;
      }

      const isHeading =
        trimmed.length < 60 && (rawLine === rawLine.toUpperCase() || trimmed.endsWith(':'));
      const activeFont = isHeading ? boldFont : font;
      const fontSize = isHeading ? 14 : 10.5;
      const lineHeight = fontSize + 4.5;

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
  const safeBytes =
    buffer instanceof Uint8Array
      ? safeCloneUint8Array(buffer)
      : new Uint8Array(safeCloneArrayBuffer(buffer));
  if (safeBytes.byteLength < 16) {
    throw new Error('Invalid Excel file: file is empty or corrupted.');
  }

  const XLSX = await import('xlsx');
  let workbook: XLSXTypes.WorkBook;
  try {
    const safeData = safeBytes.buffer.slice(
      safeBytes.byteOffset,
      safeBytes.byteOffset + safeBytes.byteLength
    );
    workbook = XLSX.read(safeData, {
      type: 'array',
      cellDates: true,
      cellNF: true,
      cellStyles: true,
      cellFormula: true,
    });
  } catch (err: any) {
    throw new Error(
      err?.message || 'Failed to parse spreadsheet. The file may be corrupted or in an unsupported format.'
    );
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

  const wrapCellText = (
    text: string,
    maxWidth: number,
    activeFont: any,
    fontSize: number
  ): string[] => {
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

  const formatCellValue = (
    cell: XLSXTypes.CellObject | undefined
  ): { text: string; isNumeric: boolean; isBold?: boolean; bgHex?: string } => {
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

    const rawRows: any[][] = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      raw: false,
      defval: '',
    });

    let lastNonEmptyRow = -1;
    let maxColIndex = -1;

    for (let r = 0; r < rawRows.length; r++) {
      const row = rawRows[r] || [];
      let rowHasValue = false;
      for (let c = 0; c < row.length; c++) {
        const cellAddr = XLSX.utils.encode_cell({ r, c });
        const cellObj = sheet[cellAddr];
        const val =
          row[c] !== undefined && row[c] !== ''
            ? String(row[c])
            : formatCellValue(cellObj).text;
        if (val.trim() !== '') {
          rowHasValue = true;
          if (c > maxColIndex) maxColIndex = c;
        }
      }
      if (rowHasValue) {
        lastNonEmptyRow = r;
      }
    }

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

    interface CellItem {
      text: string;
      isNumeric: boolean;
      isBold: boolean;
      bgHex?: string;
      colSpan: number;
      skip: boolean;
    }

    const grid: CellItem[][] = Array.from({ length: numRows }, (_, r) =>
      Array.from({ length: numCols }, (__, c) => {
        const addr = XLSX.utils.encode_cell({ r, c });
        const info = formatCellValue(sheet[addr]);
        const fallbackText =
          rawRows[r]?.[c] !== undefined && rawRows[r]?.[c] !== ''
            ? String(rawRows[r][c])
            : '';
        return {
          text: info.text || fallbackText,
          isNumeric: info.isNumeric,
          isBold: Boolean(info.isBold || r === 0),
          bgHex: info.bgHex,
          colSpan: 1,
          skip: false,
        };
      })
    );

    // Apply horizontal & vertical merge spans
    for (const m of merges) {
      if (m.s.r < numRows && m.s.c < numCols) {
        const spanCols = Math.min(m.e.c, numCols - 1) - m.s.c + 1;
        grid[m.s.r][m.s.c].colSpan = Math.max(1, spanCols);
        for (let r = m.s.r; r <= Math.min(m.e.r, numRows - 1); r++) {
          for (let c = m.s.c; c <= Math.min(m.e.c, numCols - 1); c++) {
            if (r === m.s.r && c === m.s.c) continue;
            if (r === m.s.r) {
              grid[r][c].skip = true;
            } else {
              // Vertically merged continuation cell: clear duplicate text and match horizontal span
              grid[r][c].text = '';
              if (c === m.s.c) {
                grid[r][c].colSpan = Math.max(1, spanCols);
              } else {
                grid[r][c].skip = true;
              }
            }
          }
        }
      }
    }

    const fontSize = numCols > 10 ? 8 : 8.5;
    const headerFontSize = numCols > 10 ? 8.5 : 9;
    const cellPadX = 5;

    const colWidths: number[] = new Array(numCols).fill(54);
    const sheetCols = sheet['!cols'] || [];

    for (let c = 0; c < numCols; c++) {
      let maxContentW = 46;
      const sampleStep = Math.max(1, Math.floor(numRows / 250));
      for (let r = 0; r < numRows; r += sampleStep) {
        const cell = grid[r][c];
        if (!cell || cell.skip || cell.colSpan > 1 || !cell.text) continue;
        const lines = cell.text.split('\n');
        for (const l of lines) {
          const w =
            safeWidthOfText(
              r === 0 ? boldFont : font,
              l,
              r === 0 ? headerFontSize : fontSize
            ) +
            cellPadX * 2 +
            6;
          if (w > maxContentW) maxContentW = w;
        }
      }
      if (grid[0]?.[c]?.text) {
        const w0 =
          safeWidthOfText(boldFont, grid[0][c].text, headerFontSize) +
          cellPadX * 2 +
          6;
        if (w0 > maxContentW) maxContentW = w0;
      }
      const colWpx = sheetCols[c]?.wpx;
      const colWch = sheetCols[c]?.wch;
      const excelW = colWpx ? colWpx * 0.75 : colWch ? colWch * 5.8 : 0;
      colWidths[c] = Math.min(Math.max(maxContentW, excelW, 48), 210);
    }

    const colBands: {
      startCol: number;
      endCol: number;
      widths: number[];
      tableWidth: number;
    }[] = [];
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
      // Avoid stretching narrow 2-3 column tables across the entire landscape page; cap expansion at 1.28x
      const scale =
        bandTotal > usableWidth
          ? usableWidth / bandTotal
          : Math.min(usableWidth / bandTotal, 1.28);
      const scaledWidths = rawBandWidths.map((w) => w * scale);
      const tableWidth = scaledWidths.reduce((a, b) => a + b, 0);

      colBands.push({
        startCol: bandStart,
        endCol: bandEnd - 1,
        widths: scaledWidths,
        tableWidth,
      });
      bandStart = bandEnd;
    }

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

        const wrappedCells: {
          lines: string[];
          x: number;
          width: number;
          isNumeric: boolean;
          isBold: boolean;
          bgHex?: string;
        }[] = [];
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

          let spanW = w;
          const maxSpanOffset = Math.min(
            bandColCount - 1,
            offset + cell.colSpan - 1
          );
          for (let s = offset + 1; s <= maxSpanOffset; s++) {
            spanW += band.widths[s];
          }

          const activeFont = isHeaderStyle || cell.isBold ? boldFont : font;
          const lines = wrapCellText(
            cell.text,
            Math.max(16, spanW - cellPadX * 2),
            activeFont,
            fSize
          );
          if (lines.length > maxLines) maxLines = lines.length;

          wrappedCells.push({
            lines,
            x: curX,
            width: spanW,
            isNumeric: cell.isNumeric && !isHeaderStyle,
            isBold: isHeaderStyle || cell.isBold,
            bgHex: cell.bgHex,
          });

          curX += w;
        }

        const rowHeight = Math.max(18, maxLines * lineH + 7);
        const bottomY = topY - rowHeight;

        if (isHeaderStyle) {
          page.drawRectangle({
            x: margin,
            y: bottomY,
            width: band.tableWidth,
            height: rowHeight,
            color: rgb(0.92, 0.94, 0.98),
          });
        } else if (rowIdx % 2 === 1) {
          page.drawRectangle({
            x: margin,
            y: bottomY,
            width: band.tableWidth,
            height: rowHeight,
            color: rgb(0.98, 0.98, 0.99),
          });
        }

        for (const wc of wrappedCells) {
          if (wc.bgHex && !isHeaderStyle) {
            page.drawRectangle({
              x: wc.x,
              y: bottomY,
              width: wc.width,
              height: rowHeight,
              color: parseHexColorToRgb(wc.bgHex, { r: 0.96, g: 0.97, b: 0.99 }),
            });
          }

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
              textX = Math.max(
                wc.x + cellPadX,
                wc.x + wc.width - lw - cellPadX
              );
            }
            safeDrawText(page, line, {
              x: textX,
              y: textY,
              size: fSize,
              font: activeFont,
              color: isHeaderStyle
                ? rgb(0.1, 0.12, 0.22)
                : rgb(0.2, 0.22, 0.26),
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
        const fSize = r === 0 ? headerFontSize : fontSize;
        const lineH = fSize + 2.5;
        let estMaxLines = 1;
        for (let offset = 0; offset < bandColCount; offset++) {
          const c = band.startCol + offset;
          const cell = grid[r][c];
          if (cell.skip || !cell.text) continue;
          let spanW = band.widths[offset];
          const maxSpanOffset = Math.min(
            bandColCount - 1,
            offset + cell.colSpan - 1
          );
          for (let s = offset + 1; s <= maxSpanOffset; s++)
            spanW += band.widths[s];
          const activeFont = r === 0 || cell.isBold ? boldFont : font;
          const lines = wrapCellText(
            cell.text,
            Math.max(16, spanW - cellPadX * 2),
            activeFont,
            fSize
          );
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
 * Parses slide dimensions (<p:sldSz>), positioned shapes (<p:sp>), pictures (<p:pic> + ppt/media/*),
 * tables (<a:tbl>), paragraph runs (<a:p>/<a:r> grouped cleanly without splitting sentences or truncating),
 * font sizes, bold/italic styles, alignments, and colors.
 */
export async function convertPowerPointToPdf(
  buffer: ArrayBuffer | Uint8Array
): Promise<Uint8Array> {
  const safeBytes =
    buffer instanceof Uint8Array
      ? safeCloneUint8Array(buffer)
      : new Uint8Array(safeCloneArrayBuffer(buffer));

  if (safeBytes.byteLength < 32) {
    throw new Error('Invalid presentation file: file is empty or corrupted.');
  }

  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);
  const fontBoldItalic = await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique);

  const pickFont = (bold: boolean, italic: boolean): PDFFont => {
    if (bold && italic) return fontBoldItalic;
    if (bold) return fontBold;
    if (italic) return fontItalic;
    return fontRegular;
  };

  // 1. Try parsing as .pptx OpenXML archive
  let renderedPptxSlides = 0;
  try {
    const { default: JSZip } = await import('jszip');
    const safeData = safeBytes.buffer.slice(
      safeBytes.byteOffset,
      safeBytes.byteOffset + safeBytes.byteLength
    ) as ArrayBuffer;
    const zip = await JSZip.loadAsync(safeData);

    // Read presentation slide size in EMUs (1 pt = 12700 EMU)
    let slideWidthPt = 960;
    let slideHeightPt = 540;
    const presFile = zip.file('ppt/presentation.xml');
    if (presFile) {
      const presXml = await presFile.async('text');
      const szMatch = presXml.match(/<p:sldSz\b[^>]*cx="(\d+)"[^>]*cy="(\d+)"/i);
      if (szMatch) {
        const cxPt = parseInt(szMatch[1], 10) / 12700;
        const cyPt = parseInt(szMatch[2], 10) / 12700;
        if (cxPt >= 200 && cyPt >= 200) {
          slideWidthPt = cxPt;
          slideHeightPt = cyPt;
        }
      }
    }

    const slideFiles: { name: string }[] = [];
    zip.folder('ppt/slides')?.forEach((relativePath) => {
      if (relativePath.endsWith('.xml') && /^slide\d+\.xml$/i.test(relativePath)) {
        slideFiles.push({ name: relativePath });
      }
    });

    slideFiles.sort((a, b) => {
      const numA = parseInt(a.name.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.name.replace(/\D/g, ''), 10) || 0;
      return numA - numB;
    });

    for (let sIdx = 0; sIdx < slideFiles.length; sIdx++) {
      const slideFileName = slideFiles[sIdx].name;
      const slideFile = zip.file(`ppt/slides/${slideFileName}`);
      if (!slideFile) continue;
      const slideXml = await slideFile.async('text');

      // Load slide relationships for embedded images
      const slideMediaByRId = new Map<string, any>();
      const slideRelsFile = zip.file(`ppt/slides/_rels/${slideFileName}.rels`);
      if (slideRelsFile) {
        const relsXml = await slideRelsFile.async('text');
        const relRegex = /<Relationship\b([^>]*)\/?>/gi;
        let rm: RegExpExecArray | null;
        while ((rm = relRegex.exec(relsXml)) !== null) {
          const attrs = rm[1];
          const idM = attrs.match(/Id="([^"]+)"/i);
          const targetM = attrs.match(/Target="([^"]+)"/i);
          if (idM && targetM) {
            const rId = idM[1];
            let target = targetM[1];
            if (target.startsWith('../')) {
              target = `ppt/${target.slice(3)}`;
            } else if (!target.startsWith('ppt/')) {
              target = `ppt/slides/${target}`;
            }
            const lower = target.toLowerCase();
            if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
              const mFile = zip.file(target);
              if (mFile) {
                const imgBytes = await mFile.async('uint8array');
                if (imgBytes.byteLength > 0) {
                  try {
                    const isPng = imgBytes[0] === 0x89 && imgBytes[1] === 0x50;
                    const pdfImg = isPng
                      ? await pdfDoc.embedPng(imgBytes)
                      : await pdfDoc.embedJpg(imgBytes);
                    slideMediaByRId.set(rId, pdfImg);
                  } catch {
                    // Skip unreadable image
                  }
                }
              }
            }
          }
        }
      }

      const page = pdfDoc.addPage([slideWidthPt, slideHeightPt]);
      renderedPptxSlides++;

      // Check slide background color
      const bgMatch = slideXml.match(/<p:bg\b[\s\S]*?<a:srgbClr\s+val="([0-9a-fA-F]{6})"[\s\S]*?<\/p:bg>/i);
      if (bgMatch) {
        page.drawRectangle({
          x: 0,
          y: 0,
          width: slideWidthPt,
          height: slideHeightPt,
          color: parseHexColorToRgb(bgMatch[1]),
        });
      } else {
        page.drawRectangle({
          x: 0,
          y: 0,
          width: slideWidthPt,
          height: slideHeightPt,
          color: rgb(1, 1, 1),
        });
      }

      // 1A. Draw any <p:pic> image elements first so text shapes layered above remain readable
      const picRegex = /<p:pic\b[^>]*>([\s\S]*?)<\/p:pic>/gi;
      let picM: RegExpExecArray | null;
      while ((picM = picRegex.exec(slideXml)) !== null) {
        const picInner = picM[1];
        const blipM = picInner.match(/<a:blip\b[^>]*r:embed="([^"]+)"/i);
        if (!blipM) continue;
        const pdfImg = slideMediaByRId.get(blipM[1]);
        if (!pdfImg) continue;

        const offM = picInner.match(/<a:off\b[^>]*x="(-?\d+)"[^>]*y="(-?\d+)"/i);
        const extM = picInner.match(/<a:ext\b[^>]*cx="(\d+)"[^>]*cy="(\d+)"/i);

        let xPt = offM ? parseInt(offM[1], 10) / 12700 : slideWidthPt * 0.52;
        let topYPt = offM ? parseInt(offM[2], 10) / 12700 : 72;
        let wPt = extM ? parseInt(extM[1], 10) / 12700 : Math.min(360, pdfImg.width);
        let hPt = extM ? parseInt(extM[2], 10) / 12700 : Math.min(280, pdfImg.height);

        if (wPt <= 0 || hPt <= 0) {
          wPt = Math.min(slideWidthPt * 0.42, pdfImg.width);
          hPt = (wPt / pdfImg.width) * pdfImg.height;
        }

        const pdfY = Math.max(0, slideHeightPt - topYPt - hPt);
        page.drawImage(pdfImg, {
          x: Math.max(0, xPt),
          y: pdfY,
          width: Math.min(slideWidthPt, wPt),
          height: Math.min(slideHeightPt, hPt),
        });
      }

      // 1B. Draw any <a:tbl> tables inside <p:graphicFrame>
      const gfRegex = /<p:graphicFrame\b[^>]*>([\s\S]*?)<\/p:graphicFrame>/gi;
      let gfM: RegExpExecArray | null;
      while ((gfM = gfRegex.exec(slideXml)) !== null) {
        const gfInner = gfM[1];
        if (!/<a:tbl\b/i.test(gfInner)) continue;

        const offM = gfInner.match(/<a:off\b[^>]*x="(-?\d+)"[^>]*y="(-?\d+)"/i);
        const extM = gfInner.match(/<a:ext\b[^>]*cx="(\d+)"[^>]*cy="(\d+)"/i);

        const tblX = offM ? Math.max(24, parseInt(offM[1], 10) / 12700) : 48;
        const tblTopY = offM ? Math.max(24, parseInt(offM[2], 10) / 12700) : 140;
        const tblW = extM ? Math.max(160, parseInt(extM[1], 10) / 12700) : slideWidthPt - tblX * 2;

        // Parse gridCol widths
        const gridCols: number[] = [];
        const gcRegex = /<a:gridCol\b[^>]*w="(\d+)"/gi;
        let gcM: RegExpExecArray | null;
        while ((gcM = gcRegex.exec(gfInner)) !== null) {
          gridCols.push(parseInt(gcM[1], 10) / 12700);
        }

        const rows: { text: string; bold: boolean; bgHex?: string }[][] = [];
        const trRegex = /<a:tr\b[^>]*>([\s\S]*?)<\/a:tr>/gi;
        let trM: RegExpExecArray | null;
        while ((trM = trRegex.exec(gfInner)) !== null) {
          const trInner = trM[1];
          const cells: { text: string; bold: boolean; bgHex?: string }[] = [];
          const tcRegex = /<a:tc\b[^>]*>([\s\S]*?)<\/a:tc>/gi;
          let tcM: RegExpExecArray | null;
          while ((tcM = tcRegex.exec(trInner)) !== null) {
            const tcInner = tcM[1];
            const tMatches = tcInner.match(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/gi) || [];
            const cellText = tMatches
              .map((m) => decodeXmlEntities(m.replace(/<[^>]+>/g, '')))
              .join(' ')
              .replace(/\s+/g, ' ')
              .trim();
            const isBold = /<a:rPr\b[^>]*\bb="1"/i.test(tcInner);
            const tcPrM = tcInner.match(/<a:tcPr\b[^>]*>([\s\S]*?)<\/a:tcPr>/i);
            const fillM = tcPrM ? tcPrM[1].match(/<a:solidFill>\s*<a:srgbClr\s+val="([0-9a-fA-F]{6})"/i) : null;
            cells.push({ text: cellText, bold: isBold, bgHex: fillM?.[1] });
          }
          if (cells.length > 0) rows.push(cells);
        }

        if (rows.length > 0) {
          const numCols = Math.max(...rows.map((r) => r.length), 1);
          const colWidths =
            gridCols.length === numCols
              ? gridCols
              : new Array(numCols).fill(tblW / numCols);
          let curTopY = slideHeightPt - tblTopY;
          const cellFontSize = 10;
          const rowH = 22;

          rows.forEach((rCells, rIdx) => {
            const bottomY = curTopY - rowH;
            let cx = tblX;
            rCells.forEach((cell, cIdx) => {
              const cw = colWidths[cIdx] || tblW / numCols;
              const fill = cell.bgHex
                ? parseHexColorToRgb(cell.bgHex)
                : rIdx === 0
                  ? rgb(0.94, 0.96, 0.98)
                  : rgb(1, 1, 1);
              page.drawRectangle({
                x: cx,
                y: bottomY,
                width: cw,
                height: rowH,
                color: fill,
                borderColor: rgb(0.8, 0.83, 0.88),
                borderWidth: 0.6,
              });
              if (cell.text) {
                safeDrawText(page, cell.text, {
                  x: cx + 5,
                  y: curTopY - cellFontSize - 5,
                  size: cellFontSize,
                  font: rIdx === 0 || cell.bold ? fontBold : fontRegular,
                  color: rgb(0.1, 0.12, 0.2),
                });
              }
              cx += cw;
            });
            curTopY -= rowH;
          });
        }
      }

      // 1C. Draw all <p:sp> text/shape elements with full paragraph & run fidelity
      const spRegex = /<p:sp\b[^>]*>([\s\S]*?)<\/p:sp>/gi;
      let spM: RegExpExecArray | null;
      let autoFlowY = slideHeightPt - 54;

      while ((spM = spRegex.exec(slideXml)) !== null) {
        const spInner = spM[1];
        const phMatch = spInner.match(/<p:ph\b([^>]*)\/?>/i);
        const phType = phMatch ? (phMatch[1].match(/type="([^"]+)"/i)?.[1] || 'body') : '';
        const isTitlePh = phType === 'title' || phType === 'ctrTitle';
        const isSubTitlePh = phType === 'subTitle';

        const spPrMatch = spInner.match(/<p:spPr\b[^>]*>([\s\S]*?)<\/p:spPr>/i);
        const spPr = spPrMatch ? spPrMatch[1] : '';

        const offM = spPr.match(/<a:off\b[^>]*x="(-?\d+)"[^>]*y="(-?\d+)"/i);
        const extM = spPr.match(/<a:ext\b[^>]*cx="(\d+)"[^>]*cy="(\d+)"/i);

        let hasExplicitBox = Boolean(offM && extM);
        let boxX = offM ? parseInt(offM[1], 10) / 12700 : 48;
        let boxTopY = offM ? parseInt(offM[2], 10) / 12700 : slideHeightPt - autoFlowY;
        let boxW = extM ? parseInt(extM[1], 10) / 12700 : slideWidthPt - 96;
        let boxH = extM ? parseInt(extM[2], 10) / 12700 : 120;

        if (boxW <= 10) {
          hasExplicitBox = false;
          boxX = 48;
          boxW = slideWidthPt - 96;
        }
        if (!hasExplicitBox) {
          if (isTitlePh) {
            boxTopY = 38;
            boxH = 72;
          } else {
            boxTopY = Math.max(115, slideHeightPt - autoFlowY);
            boxH = slideHeightPt - boxTopY - 40;
          }
        }

        // Optional shape background fill
        const shapeFillM = spPr.match(/<a:solidFill>\s*<a:srgbClr\s+val="([0-9a-fA-F]{6})"/i);
        if (shapeFillM && hasExplicitBox) {
          page.drawRectangle({
            x: boxX,
            y: Math.max(0, slideHeightPt - boxTopY - boxH),
            width: boxW,
            height: boxH,
            color: parseHexColorToRgb(shapeFillM[1]),
          });
        }

        // Parse paragraphs (<a:p>) inside <p:txBody>
        const txBodyM = spInner.match(/<p:txBody\b[^>]*>([\s\S]*?)<\/p:txBody>/i);
        if (!txBodyM) continue;
        const txBody = txBodyM[1];

        interface SlidePara {
          alignment: 'left' | 'center' | 'right';
          isBullet: boolean;
          runs: {
            text: string;
            bold: boolean;
            italic: boolean;
            fontSizePt: number;
            colorHex?: string;
          }[];
        }

        const paragraphs: SlidePara[] = [];
        const pRegex = /<a:p\b[^>]*>([\s\S]*?)<\/a:p>/gi;
        let pM: RegExpExecArray | null;
        while ((pM = pRegex.exec(txBody)) !== null) {
          const pInner = pM[1];
          const pPrM = pInner.match(/<a:pPr\b([^>]*)>([\s\S]*?)<\/a:pPr>|<a:pPr\b([^>]*)\/>/i);
          const pPrAttrs = (pPrM?.[1] || pPrM?.[3] || '');
          const pPrBody = pPrM?.[2] || '';

          const algnM = pPrAttrs.match(/algn="([^"]+)"/i);
          const algnVal = algnM?.[1] || (isTitlePh && phType === 'ctrTitle' ? 'ctr' : 'l');
          const alignment: 'left' | 'center' | 'right' =
            algnVal === 'ctr' ? 'center' : algnVal === 'r' ? 'right' : 'left';

          const hasNoBullet = /<a:buNone\s*\/?>/i.test(pPrBody);
          const hasExplicitBullet = /<a:buChar\b|<a:buAutoNum\b/i.test(pPrBody);
          const isBullet = hasExplicitBullet || (!hasNoBullet && phType === 'body');

          const runs: SlidePara['runs'] = [];
          const rRegex = /<a:r\b[^>]*>([\s\S]*?)<\/a:r>|<a:fld\b[^>]*>([\s\S]*?)<\/a:fld>|<a:br\b[^>]*\/?>/gi;
          let rM: RegExpExecArray | null;
          while ((rM = rRegex.exec(pInner)) !== null) {
            const fullToken = rM[0];
            if (/^<a:br/i.test(fullToken)) {
              runs.push({
                text: '\n',
                bold: isTitlePh,
                italic: false,
                fontSizePt: isTitlePh ? 24 : isSubTitlePh ? 16 : 14,
              });
              continue;
            }
            const rContent = rM[1] || rM[2] || '';
            const tM = rContent.match(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/i);
            if (!tM) continue;
            const textStr = decodeXmlEntities(tM[1]);
            if (!textStr) continue;

            const rPrM = rContent.match(/<a:rPr\b([^>]*)>([\s\S]*?)<\/a:rPr>|<a:rPr\b([^>]*)\/>/i);
            const rPrAttrs = (rPrM?.[1] || rPrM?.[3] || '');
            const rPrInner = rPrM?.[2] || '';

            const szM = rPrAttrs.match(/\bsz="(\d+)"/i);
            const defaultSz = isTitlePh ? 24 : isSubTitlePh ? 16 : 14;
            const fontSizePt = szM
              ? Math.max(8, Math.min(parseInt(szM[1], 10) / 100, 44))
              : defaultSz;

            const bold = isTitlePh || /\bb="1"/i.test(rPrAttrs);
            const italic = /\bi="1"/i.test(rPrAttrs);
            const clrM = rPrInner.match(/<a:srgbClr\s+val="([0-9a-fA-F]{6})"/i);

            runs.push({
              text: textStr,
              bold,
              italic,
              fontSizePt,
              colorHex: clrM?.[1],
            });
          }

          if (runs.length > 0) {
            paragraphs.push({ alignment, isBullet, runs });
          }
        }

        if (paragraphs.length === 0) continue;

        let cursorY = slideHeightPt - boxTopY - 4;
        const padX = 6;
        const maxTextW = Math.max(40, boxW - padX * 2);

        for (const para of paragraphs) {
          const fullParaStr = para.runs.map((r) => r.text).join('').trim();
          if (!fullParaStr) {
            cursorY -= 8;
            continue;
          }

          const paraFontSize = Math.max(...para.runs.map((r) => r.fontSizePt));
          const lineH = paraFontSize * 1.3;
          const bulletIndent = para.isBullet ? 14 : 0;
          const availLineW = Math.max(30, maxTextW - bulletIndent);

          // Combine runs and wrap words while preserving run styling
          const wordsWithStyle: {
            word: string;
            bold: boolean;
            italic: boolean;
            fontSize: number;
            colorHex?: string;
          }[] = [];

          for (const r of para.runs) {
            const parts = r.text.split(/\s+/);
            parts.forEach((w, idx) => {
              if (!w) return;
              const trailingSpace = idx < parts.length - 1 || r.text.endsWith(' ') ? ' ' : '';
              wordsWithStyle.push({
                word: w + trailingSpace,
                bold: r.bold,
                italic: r.italic,
                fontSize: r.fontSizePt,
                colorHex: r.colorHex,
              });
            });
          }

          const wrappedLines: (typeof wordsWithStyle)[] = [];
          let curLine: typeof wordsWithStyle = [];
          let curW = 0;

          for (const ws of wordsWithStyle) {
            const wf = pickFont(ws.bold, ws.italic);
            const ww = safeWidthOfText(wf, ws.word, ws.fontSize);
            if (curW + ww > availLineW && curLine.length > 0) {
              wrappedLines.push(curLine);
              curLine = [ws];
              curW = ww;
            } else {
              curLine.push(ws);
              curW += ww;
            }
          }
          if (curLine.length > 0) wrappedLines.push(curLine);

          wrappedLines.forEach((lnTokens, lnIdx) => {
            if (cursorY - lineH < 16) return;
            const baselineY = cursorY - paraFontSize;

            if (para.isBullet && lnIdx === 0) {
              safeDrawText(page, '•', {
                x: boxX + padX,
                y: baselineY,
                size: paraFontSize,
                font: fontBold,
                color: rgb(0.18, 0.22, 0.34),
              });
            }

            const totalLineW = lnTokens.reduce((s, tk, idx) => {
              const str = idx === lnTokens.length - 1 ? tk.word.trimEnd() : tk.word;
              return s + safeWidthOfText(pickFont(tk.bold, tk.italic), str, tk.fontSize);
            }, 0);

            let drawX = boxX + padX + bulletIndent;
            if (para.alignment === 'center') {
              drawX = boxX + padX + Math.max(0, (availLineW - totalLineW) / 2);
            } else if (para.alignment === 'right') {
              drawX = boxX + padX + Math.max(0, availLineW - totalLineW);
            }

            lnTokens.forEach((tk, idx) => {
              const str = idx === lnTokens.length - 1 ? tk.word.trimEnd() : tk.word;
              if (!str) return;
              const f = pickFont(tk.bold, tk.italic);
              const clr = tk.colorHex
                ? parseHexColorToRgb(tk.colorHex)
                : isTitlePh
                  ? rgb(0.06, 0.1, 0.21)
                  : rgb(0.16, 0.19, 0.26);

              safeDrawText(page, str, {
                x: drawX,
                y: baselineY,
                size: tk.fontSize,
                font: f,
                color: clr,
              });
              drawX += safeWidthOfText(f, tk.word, tk.fontSize);
            });

            cursorY -= lineH;
          });

          cursorY -= 5;
        }

        if (!hasExplicitBox) {
          autoFlowY = Math.min(autoFlowY, cursorY - 12);
        }
      }
    }

    if (renderedPptxSlides > 0) {
      return await pdfDoc.save();
    }
  } catch {
    // Fallback to legacy binary .ppt extractor below
  }

  // 2. Fallback for legacy binary .ppt files
  const slideTexts: { title: string; bullets: string[] }[] = [];
  const fullText = extractLegacyBinaryOfficeText(safeBytes);
  if (fullText.trim()) {
    const lines = fullText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    let currentTitle = 'Slide 1';
    let currentBullets: string[] = [];
    let slideIndex = 1;

    for (let i = 0; i < lines.length; i++) {
      if (i > 0 && i % 10 === 0) {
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

  if (slideTexts.length === 0) {
    slideTexts.push({
      title: 'Presentation',
      bullets: ['No readable slides or content found.'],
    });
  }

  const pageWidth = 841.89;
  const pageHeight = 595.28;
  const margin = 50;

  for (let i = 0; i < slideTexts.length; i++) {
    const slide = slideTexts[i];
    const page = pdfDoc.addPage([pageWidth, pageHeight]);

    page.drawRectangle({
      x: margin,
      y: margin,
      width: pageWidth - margin * 2,
      height: pageHeight - margin * 2,
      color: rgb(0.98, 0.98, 1.0),
      borderColor: rgb(0.85, 0.85, 0.95),
      borderWidth: 1,
    });

    safeDrawText(page, slide.title, {
      x: margin + 40,
      y: pageHeight - margin - 60,
      size: 22,
      font: fontBold,
      color: rgb(0.1, 0.1, 0.2),
    });

    let y = pageHeight - margin - 110;
    slide.bullets.forEach((item) => {
      if (y > margin + 40) {
        safeDrawText(page, `•  ${item}`, {
          x: margin + 40,
          y,
          size: 13,
          font: fontRegular,
          color: rgb(0.25, 0.25, 0.3),
        });
        y -= 24;
      }
    });

    safeDrawText(page, `${i + 1} / ${slideTexts.length}`, {
      x: pageWidth - margin - 60,
      y: margin + 24,
      size: 10.5,
      font: fontRegular,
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
  orientation: 'portrait' | 'landscape' = 'portrait',
  marginMm: number = 12,
  cleanPrintMode: boolean = true
): Promise<Uint8Array> {
  const { convertHtmlToPdf: renderHtmlToPdf } = await import('./htmlToPdfService');
  return renderHtmlToPdf(htmlContent, pageSize, orientation, marginMm, cleanPrintMode);
}

/**
 * PDF to Markdown
 * Reconstructs GFM Markdown tables (| Col 1 | Col 2 |), preserves **bold** and *italic* inline runs,
 * formats #/##/### headings, bullet/numbered lists, and joins wrapped paragraph lines cleanly.
 */
export async function convertPdfToMarkdown(buffer: ArrayBuffer | Uint8Array): Promise<string> {
  const pages = await extractPdfStructuredPages(buffer);
  const mdSections: string[] = [];

  pages.forEach((page) => {
    const pageLines: string[] = [];
    if (pages.length > 1) {
      pageLines.push(`<!-- Page ${page.pageNumber} -->`);
    }

    for (const block of page.blocks) {
      if (block.type === 'table' && block.table && block.table.rows.length > 0) {
        const tbl = block.table;
        const numCols = tbl.colAnchors.length;
        const formatMdCell = (str: string) =>
          (str || '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();

        const headerCells = tbl.rows[0].cells.map((c) => formatMdCell(c.text) || ' ');
        const separatorCells = Array.from({ length: numCols }, () => '---');

        const tableMd: string[] = [];
        tableMd.push(`| ${headerCells.join(' | ')} |`);
        tableMd.push(`| ${separatorCells.join(' | ')} |`);

        for (let r = 1; r < tbl.rows.length; r++) {
          const rowCells = tbl.rows[r].cells.map((c) => {
            const txt = formatMdCell(c.text);
            if (!txt) return ' ';
            if (c.isBold && c.isItalic) return `***${txt}***`;
            if (c.isBold) return `**${txt}**`;
            if (c.isItalic) return `*${txt}*`;
            return txt;
          });
          tableMd.push(`| ${rowCells.join(' | ')} |`);
        }

        pageLines.push(tableMd.join('\n'));
      } else if (block.type === 'paragraph' && block.paragraph) {
        const p = block.paragraph;
        const rawTrimmed = p.text.trim();
        if (!rawTrimmed) continue;

        if (p.isHeading) {
          const hashes = p.headingLevel === 1 ? '#' : p.headingLevel === 2 ? '##' : '###';
          pageLines.push(`${hashes} ${rawTrimmed}`);
        } else if (p.isList) {
          const orderedMatch = rawTrimmed.match(/^(\d+[.)])\s+(.*)$/);
          if (orderedMatch) {
            pageLines.push(`${orderedMatch[1]} ${orderedMatch[2]}`);
          } else {
            const cleanItem = rawTrimmed.replace(/^([•●▪◦\-*+]|\d+[.)]|[a-zA-Z][.)])\s+/, '');
            pageLines.push(`- ${cleanItem}`);
          }
        } else {
          // Format runs with inline **bold** and *italic*
          const formattedText = p.runs
            .map((r) => {
              const t = r.text;
              if (!t.trim()) return t;
              const leading = t.match(/^\s*/)?.[0] || '';
              const trailing = t.match(/\s*$/)?.[0] || '';
              const core = t.trim();
              if (r.isBold && r.isItalic) return `${leading}***${core}***${trailing}`;
              if (r.isBold) return `${leading}**${core}**${trailing}`;
              if (r.isItalic) return `${leading}*${core}*${trailing}`;
              return t;
            })
            .join('')
            .replace(/\s+/g, ' ')
            .trim();

          pageLines.push(formattedText);
        }
      }
    }

    if (pageLines.length > 0) {
      mdSections.push(pageLines.join('\n\n'));
    }
  });

  return mdSections.join('\n\n---\n\n').trim() + '\n';
}
