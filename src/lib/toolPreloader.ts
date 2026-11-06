const preloadedSlugs = new Set<string>();

export function preloadToolBySlug(slug: string): void {
  if (!slug || preloadedSlugs.has(slug)) return;
  preloadedSlugs.add(slug);

  // Fire-and-forget chunk prefetch on hover/focus
  switch (slug) {
    case 'compress-pdf':
      import('../components/tools/CompressTool').catch(() => {});
      break;
    case 'merge-pdf':
      import('../components/tools/MergeTool').catch(() => {});
      break;
    case 'split-pdf':
      import('../components/tools/SplitTool').catch(() => {});
      break;
    case 'pdf-to-jpg':
      import('../components/tools/PdfToJpgTool').catch(() => {});
      break;
    case 'jpg-to-pdf':
      import('../components/tools/JpgToPdfTool').catch(() => {});
      break;
    case 'rotate-pdf':
      import('../components/tools/RotateTool').catch(() => {});
      break;
    case 'watermark-pdf':
    case 'add-watermark':
      import('../components/tools/WatermarkTool').catch(() => {});
      break;
    case 'page-numbers':
    case 'add-page-numbers':
      import('../components/tools/PageNumbersTool').catch(() => {});
      break;
    case 'organize-pdf':
    case 'remove-pages':
    case 'extract-pages':
      import('../components/tools/OrganizeTool').catch(() => {});
      break;
    case 'crop-pdf':
      import('../components/tools/CropTool').catch(() => {});
      break;
    case 'repair-pdf':
      import('../components/tools/RepairTool').catch(() => {});
      break;
    case 'pdf-to-pdfa':
      import('../components/tools/PdfToPdfaTool').catch(() => {});
      break;
    case 'pdf-to-word':
    case 'pdf-to-powerpoint':
    case 'pdf-to-excel':
    case 'pdf-to-markdown':
      import('../components/tools/ConvertOfficeTool').catch(() => {});
      break;
    case 'word-to-pdf':
    case 'powerpoint-to-pdf':
    case 'excel-to-pdf':
      import('../components/tools/OfficeToPdfTool').catch(() => {});
      break;
    case 'html-to-pdf':
      import('../components/tools/HtmlToPdfTool').catch(() => {});
      break;
    case 'edit-pdf':
      import('../components/tools/EditPdfTool').catch(() => {});
      break;
    case 'sign-pdf':
      import('../components/tools/SignPdfTool').catch(() => {});
      break;
    case 'unlock-pdf':
      import('../components/tools/UnlockTool').catch(() => {});
      break;
    case 'protect-pdf':
      import('../components/tools/ProtectTool').catch(() => {});
      break;
    case 'redact-pdf':
      import('../components/tools/RedactTool').catch(() => {});
      break;
    case 'pdf-forms':
      import('../components/tools/PdfFormsTool').catch(() => {});
      break;
    case 'scan-to-pdf':
      import('../components/tools/ScanToPdfTool').catch(() => {});
      break;
    case 'ocr-pdf':
      import('../components/tools/OcrTool').catch(() => {});
      break;
    case 'compare-pdf':
      import('../components/tools/CompareTool').catch(() => {});
      break;
    case 'invert-pdf':
      import('../components/tools/InvertPdfTool').catch(() => {});
      break;
  }
}
