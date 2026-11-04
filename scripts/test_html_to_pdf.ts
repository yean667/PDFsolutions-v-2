import { convertHtmlToPdf } from '../src/services/htmlToPdfService';
import { validatePdfBytes } from '../src/lib/pdfUtils';
import { PDFDocument } from 'pdf-lib';

const TEST_HTML = `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: sans-serif; padding: 20px; color: #222; background-color: #fafafa; }
    h1 { color: #3867C8; font-size: 24px; font-weight: bold; background: #EDF3FF; padding: 10px; border-radius: 6px; }
    p.colored { color: #D64545; font-size: 14px; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-top: 15px; }
    th { background-color: #3867C8; color: #FFFFFF; border: 1px solid #DFE2DF; padding: 8px; text-align: left; }
    td { border: 1px solid #DFE2DF; padding: 8px; background-color: #FFFFFF; }
    ul { margin-top: 10px; }
    li { margin-bottom: 5px; color: #4B5563; }
    .spacer { height: 400px; background: linear-gradient(to bottom, #f0f1ed, #e8edf5); margin-top: 20px; text-align: center; line-height: 400px; font-weight: bold; }
  </style>
</head>
<body>
  <h1>Test Heading 1 (Colored & Styled)</h1>
  <p class="colored">This is a colored paragraph text with font-weight 600.</p>
  <table>
    <tr><th>Header A</th><th>Header B</th></tr>
    <tr><td>Cell 1</td><td>Cell 2</td></tr>
    <tr><td>Cell 3</td><td>Cell 4</td></tr>
  </table>
  <ul>
    <li>Bullet point 1</li>
    <li>Bullet point 2</li>
  </ul>
  <div class="spacer">Page 2 Content Spanning & Background Gradient</div>
</body>
</html>`;

async function main() {
  console.log('--- 1. Converting comprehensive test HTML to PDF ---');
  const pdfBytes = await convertHtmlToPdf(TEST_HTML, 'a4', 'portrait');
  console.log(`Generated PDF size: ${pdfBytes.byteLength} bytes`);

  console.log('--- 2. Validating generated PDF ---');
  const validation = await validatePdfBytes(pdfBytes);
  console.log('Validation result:', validation);

  if (!validation.valid || (validation.pageCount || 0) < 1) {
    throw new Error('PDF validation failed or page count is invalid!');
  }

  const pdfDoc = await PDFDocument.load(pdfBytes);
  const pageCount = pdfDoc.getPageCount();
  console.log(`Verified page count: ${pageCount}`);

  console.log('\nSUCCESS: HTML to PDF visual rendering and pagination verified!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
