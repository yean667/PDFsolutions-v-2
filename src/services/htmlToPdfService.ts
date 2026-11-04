import { PDFDocument } from 'pdf-lib';

export async function convertHtmlToPdf(
  htmlContent: string,
  pageSize: 'a4' | 'letter' = 'a4',
  orientation: 'portrait' | 'landscape' = 'portrait'
): Promise<Uint8Array> {
  // 1. Create a sandboxed hidden container for rendering the HTML with full CSS styles
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = orientation === 'portrait' ? '794px' : '1123px'; // A4 dimensions at 96 DPI
  container.style.backgroundColor = '#FFFFFF';
  container.style.boxSizing = 'border-box';
  container.innerHTML = htmlContent;
  document.body.appendChild(container);

  try {
    // 2. Wait for fonts and images to load inside container
    const images = Array.from(container.querySelectorAll('img'));
    await Promise.all(
      images.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((resolve) => {
          img.onload = resolve;
          img.onerror = resolve;
        });
      })
    );

    // Give a brief moment for layout/fonts to settle
    await new Promise((r) => setTimeout(r, 150));

    // 3. Render HTML container to high-resolution canvas using html2canvas
    const { default: html2canvas } = await import('html2canvas');
    const canvas = await html2canvas(container, {
      scale: 2, // 2x scale for crisp high-DPI text and graphics
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#FFFFFF',
      logging: false,
    });

    // 4. Calculate dimensions for PDF
    let pageWidth = pageSize === 'a4' ? 595.28 : 612.0;
    let pageHeight = pageSize === 'a4' ? 841.89 : 792.0;

    if (orientation === 'landscape') {
      const temp = pageWidth;
      pageWidth = pageHeight;
      pageHeight = temp;
    }

    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    const pdfDoc = await PDFDocument.create();
    pdfDoc.setProducer('PDFSolutions HTML Renderer');

    let heightLeft = imgHeight;
    let position = 0;

    const imgDataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const binaryStr = atob(imgDataUrl.split(',')[1]);
    const imgBytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      imgBytes[i] = binaryStr.charCodeAt(i);
    }

    const embeddedImage = await pdfDoc.embedJpg(imgBytes);

    // 5. Multi-page slicing
    while (heightLeft > 0) {
      const page = pdfDoc.addPage([pageWidth, pageHeight]);
      const currentSliceHeight = Math.min(pageHeight, heightLeft);

      page.drawImage(embeddedImage, {
        x: 0,
        y: pageHeight - position - currentSliceHeight,
        width: imgWidth,
        height: imgHeight,
      });

      heightLeft -= pageHeight;
      position += pageHeight;
    }

    return await pdfDoc.save();
  } finally {
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
}
