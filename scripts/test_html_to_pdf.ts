import {
  convertHtmlToPdf,
  buildSynchronizedDocumentHtml,
} from '../src/services/htmlToPdfService';
import { validatePdfBytes } from '../src/lib/pdfUtils';
import { PDFDocument } from 'pdf-lib';

const CBT_QUESTION_PAPER_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>JEE / CBT Physics & Mathematics Question Paper</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      margin: 0;
      padding: 0;
      background-color: #f8fafc;
      color: #0f172a;
    }
    .cbt-top-bar {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      background: #1e3a8a;
      color: #ffffff;
      padding: 12px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      z-index: 50;
    }
    .timer-badge {
      background: #dc2626;
      color: #fff;
      padding: 6px 12px;
      border-radius: 6px;
      font-weight: bold;
    }
    .cbt-layout {
      display: flex;
      height: 100vh;
      overflow: hidden;
      margin-top: 56px;
    }
    .question-area {
      width: 72%;
      height: 100%;
      overflow-y: auto;
      padding: 24px;
      background: #ffffff;
    }
    .question-palette {
      width: 28%;
      background: #f1f5f9;
      border-left: 1px solid #cbd5e1;
      padding: 16px;
    }
    .question-card {
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 20px;
      margin-bottom: 24px;
      background: #ffffff;
    }
    .question-header {
      display: flex;
      justify-content: space-between;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 10px;
      margin-bottom: 14px;
      font-weight: bold;
      color: #1e3a8a;
    }
    .diagram-box {
      margin: 16px 0;
      padding: 12px;
      background: #f8fafc;
      border: 1px dashed #94a3b8;
      border-radius: 8px;
      text-align: center;
    }
    .options-list {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-top: 16px;
    }
    .option-item {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px 14px;
      background: #f8fafc;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .cbt-controls {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      background: #ffffff;
      border-top: 1px solid #cbd5e1;
      padding: 12px 24px;
      display: flex;
      gap: 12px;
    }
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 12px;
    }
    table.data-table th, table.data-table td {
      border: 1px solid #94a3b8;
      padding: 8px 12px;
      text-align: left;
    }
    table.data-table th {
      background: #e2e8f0;
    }
    @media print {
      .cbt-top-bar { position: static; background: #1e3a8a; }
      .question-palette, .cbt-controls, .timer-badge { display: none !important; }
      .question-area { width: 100% !important; overflow: visible !important; height: auto !important; }
    }
  </style>
</head>
<body>
  <div class="cbt-top-bar">
    <div><strong>All India CBT Examination — Physics &amp; Mathematics</strong></div>
    <div id="timer" class="timer-badge">Time Left: 02:45:19</div>
  </div>

  <div class="cbt-layout">
    <div class="question-area">
      <!-- Question 1 with MathML + SVG diagram -->
      <div class="question-card">
        <div class="question-header">
          <span>Question 1</span>
          <span>+4.0 / -1.0 Marks</span>
        </div>
        <p>
          A block of mass <strong>m = 5 kg</strong> rests on a rough inclined plane of inclination <strong>&theta; = 30&deg;</strong> as shown in the figure below. The kinetic energy is given by:
          <math xmlns="http://www.w3.org/1998/Math/MathML">
            <mrow>
              <mi>K</mi>
              <mo>=</mo>
              <mfrac>
                <mrow><mn>1</mn></mrow>
                <mrow><mn>2</mn></mrow>
              </mfrac>
              <mi>m</mi>
              <msup><mi>v</mi><mn>2</mn></msup>
              <mo>+</mo>
              <msqrt><mrow><mn>2</mn><mi>g</mi><mi>h</mi></mrow></msqrt>
            </mrow>
          </math>
        </p>

        <div class="diagram-box">
          <svg width="280" height="140" viewBox="0 0 280 140" xmlns="http://www.w3.org/2000/svg">
            <polygon points="20,120 240,120 240,30" fill="#e0f2fe" stroke="#0284c7" stroke-width="2" />
            <rect x="115" y="58" width="44" height="28" transform="rotate(-22 137 72)" fill="#1e3a8a" stroke="#0f172a" stroke-width="1.5" />
            <text x="55" y="112" font-size="13" fill="#0f172a">&theta; = 30&deg;</text>
            <text x="125" y="45" font-size="13" font-weight="bold" fill="#1e3a8a">m = 5 kg</text>
          </svg>
        </div>

        <div class="options-list">
          <div class="option-item"><strong>(A)</strong> <span>24.5 N</span></div>
          <div class="option-item"><strong>(B)</strong> <span>49.0 N</span></div>
          <div class="option-item"><strong>(C)</strong> <span>12.25 N</span></div>
          <div class="option-item"><strong>(D)</strong> <span>98.0 N</span></div>
        </div>
      </div>

      <!-- Question 2 with Table + KaTeX-like markup -->
      <div class="question-card">
        <div class="question-header">
          <span>Question 2</span>
          <span>+4.0 / -1.0 Marks</span>
        </div>
        <p>
          Match the physical quantities in Column I with their dimensional formulas in Column II, where
          <span class="katex">
            <span class="katex-mathml">F = G m1 m2 / r^2</span>
            <span class="katex-html">F = G &middot; m<sub>1</sub>m<sub>2</sub> / r<sup>2</sup></span>
          </span>:
        </p>

        <table class="data-table">
          <thead>
            <tr>
              <th>Column I (Quantity)</th>
              <th>Column II (Dimensional Formula)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>(P) Gravitational Constant (G)</td>
              <td>[M<sup>-1</sup> L<sup>3</sup> T<sup>-2</sup>]</td>
            </tr>
            <tr>
              <td>(Q) Planck's Constant (h)</td>
              <td>[M<sup>1</sup> L<sup>2</sup> T<sup>-1</sup>]</td>
            </tr>
          </tbody>
        </table>

        <div class="options-list">
          <div class="option-item"><strong>(A)</strong> <span>P-1, Q-2</span></div>
          <div class="option-item"><strong>(B)</strong> <span>P-2, Q-1</span></div>
          <div class="option-item"><strong>(C)</strong> <span>P-1, Q-1</span></div>
          <div class="option-item"><strong>(D)</strong> <span>P-2, Q-2</span></div>
        </div>
      </div>
    </div>

    <div class="question-palette">
      <h4>Question Palette</h4>
      <button>1</button>
      <button>2</button>
      <button>Submit Test</button>
    </div>
  </div>

  <div class="cbt-controls">
    <button>Save &amp; Next</button>
    <button>Mark for Review &amp; Next</button>
    <button>Clear Response</button>
  </div>
</body>
</html>`;

async function main() {
  console.log('--- 1. Verifying synchronized HTML document builder ---');
  const syncedHtml = buildSynchronizedDocumentHtml(CBT_QUESTION_PAPER_HTML, true);
  if (!syncedHtml.includes('id="pdfsolutions-print-normalization"')) {
    throw new Error('Synchronized HTML is missing print normalization stylesheet!');
  }
  if (!syncedHtml.includes('Question 1') || !syncedHtml.includes('Question 2')) {
    throw new Error('Synchronized HTML lost CBT questions!');
  }
  console.log('Synchronized HTML verified successfully.');

  console.log('--- 2. Converting CBT Question Paper HTML to PDF ---');
  const pdfBytes = await convertHtmlToPdf(CBT_QUESTION_PAPER_HTML, 'a4', 'portrait', 8, true);
  console.log(`Generated PDF size: ${pdfBytes.byteLength} bytes`);

  console.log('--- 3. Validating generated PDF ---');
  const validation = await validatePdfBytes(pdfBytes);
  console.log('Validation result:', validation);

  if (!validation.valid || (validation.pageCount || 0) < 1) {
    throw new Error('PDF validation failed or page count is invalid!');
  }

  const pdfDoc = await PDFDocument.load(pdfBytes);
  const pageCount = pdfDoc.getPageCount();
  console.log(`Verified page count: ${pageCount}`);

  console.log('\nSUCCESS: HTML to PDF visual rendering, CBT print normalization, and pagination verified!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

