import {
  convertHtmlToPdf,
  buildSynchronizedDocumentHtml,
  mathMlToLatex,
  isMathElement,
} from '../src/services/htmlToPdfService';
import { validatePdfBytes } from '../src/lib/pdfUtils';
import { PDFDocument } from 'pdf-lib';
import katex from 'katex';
import { JSDOM } from 'jsdom';

const MATH_AND_SCIENCE_EXAM_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Advanced Mathematics & Physical Chemistry Examination</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      margin: 0;
      padding: 24px;
      background-color: #ffffff;
      color: #0f172a;
    }
    .exam-header {
      border-bottom: 2px solid #1e3a8a;
      padding-bottom: 12px;
      margin-bottom: 24px;
    }
    .question-card {
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 20px;
      margin-bottom: 24px;
      background: #ffffff;
    }
    .question-header {
      font-weight: bold;
      color: #1e3a8a;
      margin-bottom: 12px;
    }
    .options-list {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-top: 16px;
    }
    .option {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px 14px;
      background: #f8fafc;
    }
  </style>
</head>
<body>
  <div class="exam-header">
    <h2>National Science Olympiad — Mathematics &amp; Chemistry</h2>
  </div>

  <!-- Question 1: Chemical Formulas, Subscripts, Powers, and Greek Letters -->
  <div class="question-card">
    <div class="question-header">Question 1 (Chemical Equilibrium &amp; Kinetics)</div>
    <p>
      Consider the esterification of acetic acid with ethanol in the presence of concentrated
      <strong>H<sub>2</sub>SO<sub>4</sub></strong> catalyst:
      <br/>
      <strong>CH<sub>3</sub>COOH + C<sub>2</sub>H<sub>5</sub>OH &harr; CH<sub>3</sub>COOC<sub>2</sub>H<sub>5</sub> + H<sub>2</sub>O</strong>
    </p>
    <p>
      Also consider the reaction of hydrocarbon <strong>C<sub>6</sub>H<sub>10</sub></strong> with ozone.
      The rate constant follows the Arrhenius equation:
      <br/>
      <strong>k = A &middot; e<sup>-E<sub>a</sub> / (R &middot; T)</sup></strong> where activation energy is &Delta;H&deg; + &alpha;&Delta;S&deg;.
    </p>
    <div class="options-list">
      <div class="option"><strong>(A)</strong> Rate increases as [H<sub>2</sub>SO<sub>4</sub>] doubles</div>
      <div class="option"><strong>(B)</strong> Rate constant k &prop; T<sup>2</sup> &middot; e<sup>-&Delta;G&deg;/RT</sup></div>
      <div class="option"><strong>(C)</strong> C<sub>6</sub>H<sub>10</sub> has degree of unsaturation DU = 2</div>
      <div class="option"><strong>(D)</strong> Both (A) and (C) are correct</div>
    </div>
  </div>

  <!-- Question 2: Calculus with Limits, Integrals, and Summations -->
  <div class="question-card">
    <div class="question-header">Question 2 (Calculus &amp; Analysis)</div>
    <p>
      Evaluate the definite integral and the limit:
    </p>
    <div class="equation">
      <math xmlns="http://www.w3.org/1998/Math/MathML" display="block">
        <mrow>
          <mi>I</mi>
          <mo>=</mo>
          <munderover>
            <mo>&int;</mo>
            <mn>0</mn>
            <mi>&infin;</mi>
          </munderover>
          <msup>
            <mi>x</mi>
            <mn>2</mn>
          </msup>
          <msup>
            <mi>e</mi>
            <mrow>
              <mo>-</mo>
              <mi>x</mi>
            </mrow>
          </msup>
          <mi>d</mi>
          <mi>x</mi>
          <mspace width="2em" />
          <mtext>and</mtext>
          <mspace width="2em" />
          <munder>
            <mo>lim</mo>
            <mrow>
              <mi>x</mi>
              <mo>&rarr;</mo>
              <mn>0</mn>
            </mrow>
          </munder>
          <mfrac>
            <mrow>
              <mo>sin</mo>
              <mo>(</mo>
              <mi>x</mi>
              <mo>)</mo>
            </mrow>
            <mi>x</mi>
          </mfrac>
          <mo>=</mo>
          <mn>1</mn>
        </mrow>
      </math>
    </div>
    <p>
      And find the sum of squares formula:
      <math xmlns="http://www.w3.org/1998/Math/MathML" display="block">
        <mrow>
          <munderover>
            <mo>&sum;</mo>
            <mrow>
              <mi>k</mi>
              <mo>=</mo>
              <mn>1</mn>
            </mrow>
            <mi>n</mi>
          </munderover>
          <msup>
            <mi>k</mi>
            <mn>2</mn>
          </msup>
          <mo>=</mo>
          <mfrac>
            <mrow>
              <mi>n</mi>
              <mo>(</mo>
              <mi>n</mi>
              <mo>+</mo>
              <mn>1</mn>
              <mo>)</mo>
              <mo>(</mo>
              <mn>2</mn>
              <mi>n</mi>
              <mo>+</mo>
              <mn>1</mn>
              <mo>)</mo>
            </mrow>
            <mn>6</mn>
          </mfrac>
        </mrow>
      </math>
    </p>
    <div class="options-list">
      <div class="option"><strong>(A)</strong> I = 2 and &Gamma;(3) = 2</div>
      <div class="option"><strong>(B)</strong> I = 1 and &Gamma;(3) = 6</div>
      <div class="option"><strong>(C)</strong> I = &radic;&pi; / 2</div>
      <div class="option"><strong>(D)</strong> Diverges to &infin;</div>
    </div>
  </div>

  <!-- Question 3: Linear Algebra with Matrices and Vectors -->
  <div class="question-card">
    <div class="question-header">Question 3 (Linear Algebra &amp; Vectors)</div>
    <p>
      Given matrix <strong>A</strong> and vector <strong>v&#8407;</strong> in &reals;<sup>2</sup>:
    </p>
    <div class="equation">
      <math xmlns="http://www.w3.org/1998/Math/MathML" display="block">
        <mrow>
          <mi>A</mi>
          <mo>=</mo>
          <mfenced open="[" close="]">
            <mtable>
              <mtr>
                <mtd><mn>4</mn></mtd>
                <mtd><mn>1</mn></mtd>
              </mtr>
              <mtr>
                <mtd><mn>2</mn></mtd>
                <mtd><mn>3</mn></mtd>
              </mtr>
            </mtable>
          </mfenced>
          <mspace width="2em" />
          <mover>
            <mi>v</mi>
            <mo>&rarr;</mo>
          </mover>
          <mo>=</mo>
          <mfenced open="[" close="]">
            <mtable>
              <mtr><mtd><mn>1</mn></mtd></mtr>
              <mtr><mtd><mn>1</mn></mtd></mtr>
            </mtable>
          </mfenced>
        </mrow>
      </math>
    </div>
    <p>
      Find the eigenvalue &lambda; such that <em>A v&#8407; = &lambda; v&#8407;</em>.
    </p>
    <div class="options-list">
      <div class="option"><strong>(A)</strong> &lambda; = 5</div>
      <div class="option"><strong>(B)</strong> &lambda; = 2</div>
      <div class="option"><strong>(C)</strong> &lambda; = &radic;10</div>
      <div class="option"><strong>(D)</strong> &lambda; = &plusmn;3</div>
    </div>
  </div>
</body>
</html>`;

async function main() {
  console.log('=== TEST 1: MathML to LaTeX comprehensive conversion ===');
  const mathmlSamples = [
    {
      name: 'Fraction and square root',
      mathml: '<math><mfrac><mrow><mo>-</mo><mi>b</mi><mo>&plusmn;</mo><msqrt><mrow><msup><mi>b</mi><mn>2</mn></msup><mo>-</mo><mn>4</mn><mi>a</mi><mi>c</mi></mrow></msqrt></mrow><mrow><mn>2</mn><mi>a</mi></mrow></mfrac></math>',
      expectedLatexContains: ['\\frac', '\\sqrt', 'b}^{2', '4'],
    },
    {
      name: 'Summation with limits',
      mathml: '<math><munderover><mo>&sum;</mo><mrow><mi>i</mi><mo>=</mo><mn>1</mn></mrow><mi>n</mi></munderover><msup><mi>i</mi><mn>2</mn></msup></math>',
      expectedLatexContains: ['\\sum', 'i = 1', 'n', 'i}^{2'],
    },
    {
      name: 'Definite Integral',
      mathml: '<math><munderover><mo>&int;</mo><mn>0</mn><mi>&infin;</mi></munderover><msup><mi>e</mi><mrow><mo>-</mo><mi>x</mi></mrow></msup><mi>d</mi><mi>x</mi></math>',
      expectedLatexContains: ['\\int', '0', '\\infty', '{- x}'],
    },
    {
      name: 'Matrix with brackets',
      mathml: '<math><mfenced open="[" close="]"><mtable><mtr><mtd><mn>1</mn></mtd><mtd><mn>0</mn></mtd></mtr><mtr><mtd><mn>0</mn></mtd><mtd><mn>1</mn></mtd></mtr></mtable></mfenced></math>',
      expectedLatexContains: ['\\left[', '\\begin{matrix}', '1 & 0', '0 & 1', '\\end{matrix}', '\\right]'],
    },
    {
      name: 'Nth root',
      mathml: '<math><mroot><mi>x</mi><mn>3</mn></mroot></math>',
      expectedLatexContains: ['\\sqrt[3]{x}'],
    },
    {
      name: 'Vector and limit',
      mathml: '<math><mover><mi>F</mi><mo>&rarr;</mo></mover><mo>=</mo><mi>m</mi><mover><mi>a</mi><mo>&rarr;</mo></mover></math>',
      expectedLatexContains: ['\\vec{F}', '\\vec{a}'],
    },
    {
      name: 'Greek letters and constants',
      mathml: '<math><mi>&alpha;</mi><mo>+</mo><mi>&beta;</mi><mo>=</mo><mi>&pi;</mi></math>',
      expectedLatexContains: ['\\alpha', '\\beta', '\\pi'],
    },
  ];

  for (const s of mathmlSamples) {
    const dom = new JSDOM(s.mathml);
    const mathEl = dom.window.document.querySelector('math');
    const latex = mathMlToLatex(mathEl);
    console.log(`[PASS] ${s.name}:`);
    console.log(`       LaTeX -> ${latex}`);
    for (const substr of s.expectedLatexContains) {
      if (!latex.includes(substr)) {
        throw new Error(`Expected LaTeX to contain "${substr}" for test "${s.name}", got "${latex}"`);
      }
    }
    const rendered = katex.renderToString(latex, { throwOnError: false });
    if (!rendered || !rendered.includes('katex')) {
      throw new Error(`KaTeX render failed for "${s.name}"`);
    }
  }

  console.log('\n=== TEST 2: Synchronized HTML builder includes KaTeX and print normalization ===');
  const syncedHtml = buildSynchronizedDocumentHtml(MATH_AND_SCIENCE_EXAM_HTML, true);
  if (!syncedHtml.includes('/fonts/katex/katex.min.css')) {
    throw new Error('Synchronized HTML missing KaTeX CSS link!');
  }
  if (!syncedHtml.includes('id="pdfsolutions-print-normalization"')) {
    throw new Error('Synchronized HTML missing print normalization stylesheet!');
  }
  if (!syncedHtml.includes('H<sub>2</sub>SO<sub>4</sub>') || !syncedHtml.includes('C<sub>6</sub>H<sub>10</sub>')) {
    throw new Error('Chemical formulas were lost!');
  }
  console.log('[PASS] Synchronized HTML correctly configured with KaTeX CSS & print normalization.');

  console.log('\n=== TEST 3: Converting Math & Chemistry Exam to PDF ===');
  const pdfBytes = await convertHtmlToPdf(MATH_AND_SCIENCE_EXAM_HTML, 'a4', 'portrait', 8, true);
  console.log(`Generated PDF size: ${pdfBytes.byteLength} bytes`);

  const validation = await validatePdfBytes(pdfBytes);
  console.log('Validation result:', validation);

  if (!validation.valid || (validation.pageCount || 0) < 1) {
    throw new Error('PDF validation failed or page count is invalid!');
  }

  const pdfDoc = await PDFDocument.load(pdfBytes);
  const pageCount = pdfDoc.getPageCount();
  console.log(`[PASS] Verified page count: ${pageCount}`);

  console.log('\nSUCCESS: All mathematical and scientific notation tests PASSED!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
