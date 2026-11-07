import katex from 'katex';

export interface HtmlToPdfOptions {
  pageSize?: 'a4' | 'letter';
  orientation?: 'portrait' | 'landscape';
  marginMm?: number;
  cleanPrintMode?: boolean;
}

/**
 * Interactive CBT UI selectors that should be hidden in print/PDF output
 * unless they contain actual question content.
 */
const CBT_CHROME_SELECTORS = [
  '.no-print',
  '.noprint',
  '.print-hide',
  '.hide-on-print',
  '.screen-only',
  '[data-no-print]',
  '#timer',
  '.timer',
  '.exam-timer',
  '.timer-box',
  '.timer-container',
  '.countdown',
  '#countdown',
  '.time-left',
  '.time-remaining',
  '#question-palette',
  '.question-palette',
  '.palette-panel',
  '.palette-container',
  '.palette-sidebar',
  '.nav-palette',
  '.q-palette',
  '.question-nav',
  '.question-grid-nav',
  '.sidebar-palette',
  '.cbt-sidebar',
  '.status-legend',
  '.palette-legend',
  '.cbt-controls',
  '.exam-controls',
  '.cbt-footer',
  '.action-footer',
  '.review-controls',
  '.bottom-controls',
  '.question-controls-bar',
  '.answer-controls-bar',
  '.modal-backdrop',
  '.overlay-backdrop',
].join(', ');

/**
 * Regex matching standalone interactive CBT control button labels
 * (never matches answer options like "(A) ...", "1", etc.)
 */
const CBT_ACTION_BUTTON_REGEX =
  /^(save\s*(&|and)\s*next|mark\s*for\s*review(\s*(&|and)\s*next)?|clear\s*(response|selection|answer)|reset\s*answer|submit\s*(test|exam|paper|quiz)?|end\s*(test|exam)|finish\s*(test|exam)|prev(ious)?(\s*question)?|next(\s*question)?|question\s*paper|instructions|profile|print(\s*paper|\s*pdf)?|download\s*pdf|export\s*pdf|pause(\s*test)?|resume(\s*test)?|report\s*(issue|error))$/i;

/**
 * Base print & layout normalization CSS injected into both the Live Preview (in Print Layout mode)
 * and the PDF Export iframe so preview and PDF output match visually.
 *
 * Includes full support for mathematical notation (MathJax, KaTeX, MathML, LaTeX),
 * chemical formulas, and scientific typography.
 */
export function getPrintNormalizationCss(cleanPrintMode: boolean = true): string {
  return `
    <link rel="stylesheet" href="/fonts/katex/katex.min.css" />
    <style id="pdfsolutions-print-normalization">
      html, body {
        margin: 0;
        padding: 0;
        background-color: #ffffff;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
        color-adjust: exact !important;
        height: auto !important;
        min-height: 0 !important;
        max-height: none !important;
        overflow: visible !important;
      }
      *, *::before, *::after {
        box-sizing: border-box;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      /* Prevent assistive MathML / raw annotations in KaTeX / MathJax / MathML from rendering duplicate text */
      .katex-mathml,
      .MJX_Assistive_MathML,
      mjx-assistive-mml,
      .MathJax_Preview,
      math annotation,
      math annotation-xml,
      .sr-only,
      .visually-hidden {
        display: none !important;
      }
      /* Ensure mathematical expressions remain sharp and never overflow or clip */
      .katex {
        font-size: 1.05em;
        text-rendering: auto;
        white-space: nowrap;
      }
      .katex-display {
        overflow-x: auto;
        overflow-y: hidden;
        padding: 0.35em 0;
        margin: 0.5em 0;
        text-align: center;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      .katex-display > .katex {
        white-space: normal;
        text-align: initial;
      }
      mjx-container {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      mjx-container[display="true"] {
        margin: 0.5em 0 !important;
        overflow-x: auto !important;
        overflow-y: hidden !important;
      }
      /* Keep chemical formulas and subscripts/superscripts properly aligned on their text baseline */
      sub, sup {
        font-size: 75%;
        line-height: 0;
        position: relative;
        vertical-align: baseline;
      }
      sup {
        top: -0.45em;
      }
      sub {
        bottom: -0.22em;
      }
      /* Font fallback for mathematical symbols, Greek letters, and Unicode sub/superscripts */
      body, .katex, .MathJax, mjx-container, sub, sup, .math {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", "Arial", "Liberation Sans", "DejaVu Sans", "STIX Two Math", "Cambria Math", "Noto Sans", sans-serif;
      }
      /* Prevent flex and grid items from overflowing page width while preserving original display mode */
      .flex > *,
      .grid > *,
      .options-list > *,
      .option-list > *,
      .options-grid > *,
      .choices-grid > *,
      .card-grid > * {
        min-width: 0;
      }
      /* Keep question cards, diagrams, figures, options, and table rows intact across page breaks */
      .question,
      .question-card,
      .question-container,
      .question-block,
      .question-box,
      .question-item,
      .question-wrapper,
      .q-card,
      .q-item,
      .q-block,
      .q-container,
      .mcq,
      .mcq-card,
      .mcq-item,
      .problem,
      .problem-card,
      .section-box,
      .diagram-box,
      .figure-box,
      .option-item,
      .option,
      .choice,
      .katex-display,
      .MathJax_Display,
      mjx-container[display="true"],
      [data-question],
      [data-question-id],
      blockquote,
      figure,
      tr {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
        -webkit-column-break-inside: avoid !important;
      }
      /* Contain floated diagrams inside question and option blocks so they never overlap subsequent elements */
      .question,
      .question-card,
      .question-container,
      .question-block,
      .question-box,
      .question-item,
      .q-item,
      .q-card,
      .options,
      .options-list,
      .option-list,
      .choices {
        display: flow-root;
      }
      .question::after,
      .question-card::after,
      .question-container::after,
      .question-block::after,
      .question-box::after,
      .question-item::after,
      .q-item::after,
      .q-card::after,
      .options::after,
      .options-list::after,
      .option-list::after,
      .choices::after {
        content: "";
        display: table;
        clear: both;
      }
      .options, .options-list, .option-list, .choices {
        clear: both;
      }
      /* Ensure non-math images and canvas figures never overflow container bounds */
      img:not(.katex img):not([class*="katex"] img) {
        max-width: 100%;
        height: auto;
        object-fit: contain;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      canvas, figure {
        max-width: 100%;
        overflow: visible;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      table {
        max-width: 100%;
        border-collapse: collapse;
        page-break-inside: auto;
      }
      thead {
        display: table-header-group;
      }
      ${
        cleanPrintMode
          ? `
      /* Hide non-printable interactive CBT chrome */
      ${CBT_CHROME_SELECTORS} {
        display: none !important;
      }
      `
          : ''
      }
    </style>
  `;
}

/**
 * Extracts CSS rules inside @media print { ... } from raw CSS text
 * so they apply consistently in both the preview iframe and html2canvas export.
 */
function extractMediaPrintRulesFromCssText(cssText: string): string {
  const extracted: string[] = [];
  const regex = /@media\s+[^{]*\bprint\b[^{]*\{/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(cssText)) !== null) {
    const startIdx = match.index + match[0].length;
    let depth = 1;
    let i = startIdx;
    while (i < cssText.length && depth > 0) {
      if (cssText[i] === '{') depth++;
      else if (cssText[i] === '}') depth--;
      i++;
    }
    if (depth === 0) {
      const innerRules = cssText.slice(startIdx, i - 1).trim();
      if (innerRules) {
        extracted.push(innerRules);
      }
    }
  }
  return extracted.join('\n');
}

/**
 * Builds the synchronized HTML string used by BOTH the Live Preview iframe and the PDF Export iframe.
 */
export function buildSynchronizedDocumentHtml(
  htmlContent: string,
  cleanPrintMode: boolean = true
): string {
  if (!htmlContent || !htmlContent.trim()) return '';

  // Extract any @media print blocks from inline <style> tags so print rules are active
  let mediaPrintActivatedCss = '';
  if (cleanPrintMode) {
    const styleTagRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
    let styleMatch: RegExpExecArray | null;
    const printBlocks: string[] = [];
    while ((styleMatch = styleTagRegex.exec(htmlContent)) !== null) {
      const extracted = extractMediaPrintRulesFromCssText(styleMatch[1]);
      if (extracted) printBlocks.push(extracted);
    }
    if (printBlocks.length > 0) {
      mediaPrintActivatedCss = `<style id="pdfsolutions-activated-media-print">\n${printBlocks.join('\n')}\n</style>`;
    }
  }

  const injectedStyles = `${getPrintNormalizationCss(cleanPrintMode)}\n${mediaPrintActivatedCss}`;

  const hasHtmlTag = /<html[\s>]/i.test(htmlContent);
  if (!hasHtmlTag) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  ${injectedStyles}
</head>
<body style="padding: 20px;">
  ${htmlContent}
</body>
</html>`;
  }

  if (/<\/head>/i.test(htmlContent)) {
    return htmlContent.replace(/<\/head>/i, `${injectedStyles}\n</head>`);
  }
  if (/<body[\s>]/i.test(htmlContent)) {
    return htmlContent.replace(/<body/i, `${injectedStyles}\n<body`);
  }
  return `${injectedStyles}\n${htmlContent}`;
}

/**
 * Converts any modern CSS color string (oklch, oklab, color-mix, lch, lab, color)
 * into a standard rgb()/rgba() string supported by html2canvas.
 */
function createColorNormalizer(): (cssText: string) => string {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  const resolveColor = (rawColor: string): string => {
    if (!ctx) return '#1e293b';
    try {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = '#000000';
      ctx.fillStyle = rawColor;
      const computed = ctx.fillStyle;
      if (computed && !computed.startsWith('okl') && !computed.startsWith('color')) {
        return computed;
      }
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      if (a === 0) return 'transparent';
      if (a === 255) return `rgb(${r}, ${g}, ${b})`;
      return `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
    } catch {
      return '#1e293b';
    }
  };

  const modernColorRegex = /\b(?:oklch|oklab|lch|lab|hwb|color-mix|color)\s*\([^)]+\)/gi;
  return (cssText: string) => {
    if (!modernColorRegex.test(cssText)) return cssText;
    modernColorRegex.lastIndex = 0;
    return cssText.replace(modernColorRegex, (match) => resolveColor(match));
  };
}

// Map Greek letters to LaTeX tokens
const GREEK_MAP: Record<string, string> = {
  'α': '\\alpha', 'β': '\\beta', 'γ': '\\gamma', 'δ': '\\delta', 'ε': '\\epsilon',
  'ζ': '\\zeta', 'η': '\\eta', 'θ': '\\theta', 'ι': '\\iota', 'κ': '\\kappa',
  'λ': '\\lambda', 'μ': '\\mu', 'ν': '\\nu', 'ξ': '\\xi', 'π': '\\pi',
  'ρ': '\\rho', 'σ': '\\sigma', 'τ': '\\tau', 'υ': '\\upsilon', 'φ': '\\phi',
  'χ': '\\chi', 'ψ': '\\psi', 'ω': '\\omega',
  'Γ': '\\Gamma', 'Δ': '\\Delta', 'Θ': '\\Theta', 'Λ': '\\Lambda', 'Ξ': '\\Xi',
  'Π': '\\Pi', 'Σ': '\\Sigma', 'Υ': '\\Upsilon', 'Φ': '\\Phi', 'Ψ': '\\Psi', 'Ω': '\\Omega'
};

// Map mathematical operators and special symbols to LaTeX tokens
const MATH_OP_MAP: Record<string, string> = {
  '∑': '\\sum', '∫': '\\int', '∬': '\\iint', '∮': '\\oint', '∏': '\\prod',
  '±': '\\pm', '∓': '\\mp', '×': '\\times', '÷': '\\div', '·': '\\cdot',
  '≤': '\\le', '≥': '\\ge', '≠': '\\neq', '≈': '\\approx', '≡': '\\equiv',
  '∞': '\\infty', '∂': '\\partial', '∇': '\\nabla',
  '→': '\\to', '←': '\\leftarrow', '↔': '\\leftrightarrow',
  '⇒': '\\Rightarrow', '⇐': '\\Leftarrow', '⇔': '\\Leftrightarrow',
  '∈': '\\in', '∉': '\\notin', '⊂': '\\subset', '⊆': '\\subseteq',
  '∪': '\\cup', '∩': '\\cap', '∀': '\\forall', '∃': '\\exists', '√': '\\sqrt'
};

const MATH_FUNCTIONS = new Set([
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc',
  'arcsin', 'arccos', 'arctan',
  'sinh', 'cosh', 'tanh',
  'log', 'ln', 'exp', 'det', 'dim', 'ker',
  'lim', 'max', 'min', 'sup', 'inf', 'gcd', 'deg'
]);

/**
 * Converts a MathML DOM element tree into clean LaTeX markup.
 */
export function mathMlToLatex(node: Node | null): string {
  if (!node) return '';
  if (node.nodeType === 3) { // Text node
    return (node.nodeValue || '').trim();
  }
  if (node.nodeType !== 1) return '';

  const el = node as Element;
  const tag = el.tagName.toLowerCase().replace(/^m:/, '');

  if (tag === 'annotation' || tag === 'annotation-xml') return '';
  if (tag === 'semantics') {
    const ann = Array.from(el.children).find((c) => {
      const enc = (c.getAttribute('encoding') || '').toLowerCase();
      return enc.includes('tex') || enc.includes('latex');
    });
    if (ann && ann.textContent?.trim()) {
      return ann.textContent.trim();
    }
    const firstVisual = Array.from(el.children).find((c) => {
      const t = c.tagName.toLowerCase().replace(/^m:/, '');
      return t !== 'annotation' && t !== 'annotation-xml';
    });
    return firstVisual ? mathMlToLatex(firstVisual) : '';
  }

  const children = Array.from(el.childNodes).filter(
    (n) => n.nodeType === 1 || (n.nodeType === 3 && (n.nodeValue || '').trim())
  );

  if (tag === 'math') {
    return children.map(mathMlToLatex).join(' ');
  }
  if (tag === 'mrow' || tag === 'mstyle' || tag === 'mpadded' || tag === 'mphantom') {
    return '{' + children.map(mathMlToLatex).join(' ') + '}';
  }
  if (tag === 'mfrac') {
    const num = mathMlToLatex(children[0]) || '1';
    const den = mathMlToLatex(children[1]) || '1';
    return `\\frac{${num}}{${den}}`;
  }
  if (tag === 'msup') {
    const base = mathMlToLatex(children[0]);
    const exp = mathMlToLatex(children[1]);
    return `{${base}}^{${exp}}`;
  }
  if (tag === 'msub') {
    const base = mathMlToLatex(children[0]);
    const sub = mathMlToLatex(children[1]);
    return `{${base}}_{${sub}}`;
  }
  if (tag === 'msubsup') {
    const base = mathMlToLatex(children[0]);
    const sub = mathMlToLatex(children[1]);
    const sup = mathMlToLatex(children[2]);
    return `{${base}}_{${sub}}^{${sup}}`;
  }
  if (tag === 'msqrt') {
    return `\\sqrt{${children.map(mathMlToLatex).join(' ')}}`;
  }
  if (tag === 'mroot') {
    const base = mathMlToLatex(children[0]);
    const index = mathMlToLatex(children[1]);
    return `\\sqrt[${index}]{${base}}`;
  }
  if (tag === 'munderover') {
    const base = mathMlToLatex(children[0]);
    const under = mathMlToLatex(children[1]);
    const over = mathMlToLatex(children[2]);
    return `${base}_{${under}}^{${over}}`;
  }
  if (tag === 'munder') {
    const base = mathMlToLatex(children[0]);
    const under = mathMlToLatex(children[1]);
    return `${base}_{${under}}`;
  }
  if (tag === 'mover') {
    const base = mathMlToLatex(children[0]);
    const over = children[1]?.textContent?.trim() || '';
    if (over === '→' || over === '\\to' || over === '&#8594;' || over === '&#x2192;') {
      return `\\vec{${base}}`;
    }
    if (over === '¯' || over === '-' || over === '&#xAF;' || over === '&#175;') {
      return `\\overline{${base}}`;
    }
    if (over === '^' || over === '&#x5E;' || over === '&#94;') {
      return `\\hat{${base}}`;
    }
    return `\\overset{${mathMlToLatex(children[1])}}{${base}}`;
  }
  if (tag === 'mtable') {
    const rows = children
      .filter((c) => (c as Element).tagName && (c as Element).tagName.toLowerCase().endsWith('tr'))
      .map((r) => {
        const cells = Array.from((r as Element).childNodes).filter(
          (c) => c.nodeType === 1 && (c as Element).tagName && (c as Element).tagName.toLowerCase().endsWith('td')
        );
        return cells.map(mathMlToLatex).join(' & ');
      });
    return `\\begin{matrix} ${rows.join(' \\\\ ')} \\end{matrix}`;
  }
  if (tag === 'mfenced') {
    const open = el.getAttribute('open') || '(';
    const close = el.getAttribute('close') || ')';
    const leftBracket = open === '{' ? '\\{' : open;
    const rightBracket = close === '}' ? '\\}' : close;
    return `\\left${leftBracket} ${children.map(mathMlToLatex).join(' ')} \\right${rightBracket}`;
  }
  if (tag === 'mi') {
    const txt = el.textContent?.trim() || '';
    if (GREEK_MAP[txt]) return GREEK_MAP[txt];
    if (MATH_OP_MAP[txt]) return MATH_OP_MAP[txt];
    if (MATH_FUNCTIONS.has(txt.toLowerCase())) {
      return `\\${txt.toLowerCase()}`;
    }
    return txt.length > 1 ? `\\mathrm{${txt}}` : txt;
  }
  if (tag === 'mo') {
    const txt = el.textContent?.trim() || '';
    if (MATH_OP_MAP[txt]) return MATH_OP_MAP[txt];
    if (txt === '&lt;' || txt === '<') return '<';
    if (txt === '&gt;' || txt === '>') return '>';
    if (txt === '&amp;' || txt === '&') return '&';
    return txt;
  }
  if (tag === 'mn') {
    return el.textContent?.trim() || '';
  }
  if (tag === 'mtext') {
    return `\\text{${el.textContent || ''}}`;
  }
  if (tag === 'mspace') {
    return '\\quad ';
  }
  return children.map(mathMlToLatex).join(' ');
}

/**
 * Checks whether an element is part of a KaTeX, MathJax, or MathML mathematical expression.
 */
export function isMathElement(el: Element | null): boolean {
  if (!el) return false;
  return Boolean(
    el.closest(
      '.katex, .katex-html, .katex-display, .MathJax, mjx-container, .mjx-chtml, .mjx-svg, math, .math, .latex, .equation, [data-mml-node]'
    ) || (el as any).id?.startsWith?.('MJX')
  );
}

/**
 * Checks whether an SVG is a KaTeX radical/bracket/arrow or MathJax glyph.
 */
function isMathSvg(svg: SVGElement): boolean {
  if (isMathElement(svg)) return true;
  const id = svg.getAttribute('id') || '';
  const cls = `${svg.getAttribute('class') || ''} ${svg.parentElement?.className || ''}`;
  return /^MJX/i.test(id) || /mjx|katex/i.test(cls);
}

/**
 * Renders raw LaTeX delimiters ($...$, $$...$$, \(...\), \[...\]) found in text nodes.
 */
function renderRawLatexInTextNodes(doc: Document): void {
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const textNode = node as Text;
    const val = textNode.nodeValue || '';
    if (
      (val.includes('$') || val.includes('\\(') || val.includes('\\[')) &&
      !textNode.parentElement?.closest(
        'script, style, textarea, pre, code, .katex, .MathJax, mjx-container, math'
      )
    ) {
      textNodes.push(textNode);
    }
  }

  // Regex matching:
  // 1. $$...$$ (Display)
  // 2. \[...\] (Display)
  // 3. \(...\) (Inline)
  // 4. $...$ (Inline, avoiding currency like $5 or $10.99)
  const mathRegex = /(\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$([^\$\s](?:[^\$]*?[^\$\s])?)\$)/g;

  for (const textNode of textNodes) {
    const val = textNode.nodeValue || '';
    if (!mathRegex.test(val)) continue;
    mathRegex.lastIndex = 0;

    const parent = textNode.parentNode;
    if (!parent) continue;

    const fragment = doc.createDocumentFragment();
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = mathRegex.exec(val)) !== null) {
      if (match.index > lastIndex) {
        fragment.appendChild(doc.createTextNode(val.slice(lastIndex, match.index)));
      }

      const isDisplay = Boolean(match[2] || match[3]);
      const latex = match[2] || match[3] || match[4] || match[5] || '';

      try {
        const rendered = katex.renderToString(latex.trim(), {
          displayMode: isDisplay,
          throwOnError: false,
        });
        const temp = doc.createElement('span');
        temp.innerHTML = rendered;
        fragment.appendChild(temp.firstElementChild || temp);
      } catch {
        fragment.appendChild(doc.createTextNode(match[0]));
      }

      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < val.length) {
      fragment.appendChild(doc.createTextNode(val.slice(lastIndex)));
    }

    parent.replaceChild(fragment, textNode);
  }
}

/**
 * Ensures all mathematical notation (MathJax, KaTeX, MathML, LaTeX) is fully rendered,
 * typeset, and settled before capturing the page.
 */
export async function renderMathInDocument(doc: Document, win: Window): Promise<void> {
  // 1. If MathJax is present in the iframe, wait for its typesetting engine to complete
  if ((win as any).MathJax) {
    try {
      if ((win as any).MathJax.startup?.promise) {
        await (win as any).MathJax.startup.promise;
      }
      if (typeof (win as any).MathJax.typesetPromise === 'function') {
        await (win as any).MathJax.typesetPromise();
      }
      if ((win as any).MathJax.Hub && typeof (win as any).MathJax.Hub.Queue === 'function') {
        await new Promise<void>((resolve) => {
          (win as any).MathJax.Hub.Queue(() => resolve());
        });
      }
    } catch (e) {
      console.warn('MathJax typesetting wait warning:', e);
    }
  }

  // 2. If KaTeX auto-render is present, invoke it
  if (typeof (win as any).renderMathInElement === 'function') {
    try {
      (win as any).renderMathInElement(doc.body, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\[', right: '\\]', display: true },
          { left: '\\(', right: '\\)', display: false },
        ],
        throwOnError: false,
      });
    } catch (e) {
      console.warn('KaTeX auto-render warning:', e);
    }
  }

  // 3. Process native <math> elements not already rendered by KaTeX or MathJax
  const mathElements = Array.from(doc.querySelectorAll('math')).filter(
    (el) => !el.closest('.katex-mathml, .MJX_Assistive_MathML, mjx-assistive-mml')
  );

  for (const mathEl of mathElements) {
    const isDisplay = mathEl.getAttribute('display') === 'block';
    const latex = mathMlToLatex(mathEl);
    if (latex && latex.trim()) {
      try {
        const rendered = katex.renderToString(latex, {
          displayMode: isDisplay,
          throwOnError: false,
        });
        const wrapper = doc.createElement('span');
        wrapper.innerHTML = rendered;
        mathEl.parentNode?.replaceChild(wrapper.firstElementChild || wrapper, mathEl);
      } catch {
        // Keep native element if KaTeX fails
      }
    }
  }

  // 4. Render any raw LaTeX delimiters ($...$, $$...$$) if no external math engine ran
  if (!(win as any).MathJax && typeof (win as any).renderMathInElement !== 'function') {
    renderRawLatexInTextNodes(doc);
  }

  // 5. Await web fonts ready so KaTeX, MathJax, STIX, and Cambria Math fonts are fully loaded
  if (doc.fonts) {
    try {
      await doc.fonts.ready;
    } catch {}
  }
}

const QUESTION_CARD_SELECTOR =
  '.question, .question-card, .question-container, .question-block, .question-box, .question-slide, .question-item, .question-wrapper, .q-item, .q-card, .q-block, .q-container, .mcq, .mcq-card, .mcq-item, .problem, .problem-card, [data-question-id], [data-question]';

/**
 * Computes a normalized text signature for a question block so duplicate
 * rendering of the same question (e.g., active CBT player + full print paper) can be detected.
 */
function getQuestionTextSignature(el: HTMLElement): string {
  const raw = (el.textContent || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  const stripped = raw.replace(
    /^(?:question\s*\d+|q\s*\.?\s*\d+|\d+\s*[.)])\s*(?:\([+-]?\d+[^)]*\))?\s*/i,
    ''
  );
  return (stripped || raw).slice(0, 140);
}

/**
 * Expands any diagram `<svg>`'s viewBox to encompass its true `getBBox()` graphical bounds plus padding
 * so chemical functional groups (-OH, -COOH, -CH3), bond lines, arrowheads, and labels near edges
 * are never clipped.
 *
 * NOTE: Strictly skips all KaTeX/MathJax mathematical SVGs so formula radicals, brackets, and glyphs
 * remain 100% intact.
 */
function normalizeSvgElements(
  doc: Document,
  win: Window,
  normalizeColors: (css: string) => string
): void {
  const svgs = Array.from(doc.querySelectorAll('svg'));
  for (const svg of svgs) {
    // NEVER normalize or tamper with mathematical SVGs (KaTeX square roots, MathJax glyphs)
    if (isMathSvg(svg)) continue;

    const cs = win.getComputedStyle(svg);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;

    svg.style.setProperty('overflow', 'visible', 'important');

    const rect = svg.getBoundingClientRect();
    const attrW = parseFloat(svg.getAttribute('width') || '') || 0;
    const attrH = parseFloat(svg.getAttribute('height') || '') || 0;

    let vbX = 0;
    let vbY = 0;
    let vbW = attrW || rect.width || 300;
    let vbH = attrH || rect.height || 150;
    let hasViewBox = false;

    const rawViewBox = svg.getAttribute('viewBox');
    if (rawViewBox) {
      const parts = rawViewBox
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      if (parts.length === 4 && parts.every((n) => !Number.isNaN(n)) && parts[2] > 0 && parts[3] > 0) {
        [vbX, vbY, vbW, vbH] = parts;
        hasViewBox = true;
      }
    }

    try {
      const bbox = svg.getBBox();
      if (bbox && bbox.width > 0 && bbox.height > 0) {
        const padX = Math.max(6, Math.ceil(bbox.width * 0.035));
        const padY = Math.max(6, Math.ceil(bbox.height * 0.045));

        if (hasViewBox) {
          const minX = Math.min(vbX, Math.floor(bbox.x - padX));
          const minY = Math.min(vbY, Math.floor(bbox.y - padY));
          const maxX = Math.max(vbX + vbW, Math.ceil(bbox.x + bbox.width + padX));
          const maxY = Math.max(vbY + vbH, Math.ceil(bbox.y + bbox.height + padY));
          vbX = minX;
          vbY = minY;
          vbW = maxX - minX;
          vbH = maxY - minY;
        } else {
          const minX = Math.min(0, Math.floor(bbox.x - padX));
          const minY = Math.min(0, Math.floor(bbox.y - padY));
          const baseW = attrW > 0 ? attrW : bbox.x + bbox.width;
          const baseH = attrH > 0 ? attrH : bbox.y + bbox.height;
          const maxX = Math.max(baseW, Math.ceil(bbox.x + bbox.width + padX));
          const maxY = Math.max(baseH, Math.ceil(bbox.y + bbox.height + padY));
          vbX = minX;
          vbY = minY;
          vbW = maxX - minX;
          vbH = maxY - minY;
        }
      }
    } catch {
      // Fallback to existing viewBox or rect dimensions
    }

    if (vbW > 0 && vbH > 0) {
      svg.setAttribute('viewBox', `${vbX} ${vbY} ${vbW} ${vbH}`);
      if (!svg.getAttribute('preserveAspectRatio')) {
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      }

      let availableW = rect.width || vbW;
      const parent = svg.parentElement;
      if (parent) {
        const parentCs = win.getComputedStyle(parent);
        const padL = parseFloat(parentCs.paddingLeft) || 0;
        const padR = parseFloat(parentCs.paddingRight) || 0;
        const parentContentW = parent.getBoundingClientRect().width - padL - padR;
        if (parentContentW > 24) {
          availableW = parentContentW;
        }
      }

      const trueAspect = vbW / vbH;
      const initialW = rect.width > 0 ? rect.width : vbW;
      const targetW = Math.max(16, Math.round(Math.min(initialW, availableW)));
      const targetH = Math.max(16, Math.round(targetW / trueAspect));

      svg.setAttribute('width', `${targetW}`);
      svg.setAttribute('height', `${targetH}`);
      svg.style.setProperty('width', `${targetW}px`, 'important');
      svg.style.setProperty('height', `${targetH}px`, 'important');
      svg.style.setProperty('max-width', '100%', 'important');
    }

    const svgLeafNodes = Array.from(
      svg.querySelectorAll('path, line, rect, circle, ellipse, polygon, polyline, text, tspan')
    );
    const svgProps = [
      'fill',
      'fill-opacity',
      'stroke',
      'stroke-width',
      'stroke-dasharray',
      'stroke-linecap',
      'stroke-linejoin',
      'opacity',
      'font-family',
      'font-size',
      'font-weight',
      'text-anchor',
      'dominant-baseline',
    ];
    for (const leaf of svgLeafNodes) {
      const leafCs = win.getComputedStyle(leaf);
      const el = leaf as SVGElement;
      for (const prop of svgProps) {
        const val = leafCs.getPropertyValue(prop);
        if (val && val !== 'none' && val !== 'normal' && val !== '0px' && val !== '1') {
          el.style.setProperty(prop, normalizeColors(val));
        } else if (prop === 'fill' && val === 'none') {
          el.style.setProperty('fill', 'none');
        }
      }
    }
  }
}

/**
 * Rasterizes diagram <svg> elements using the browser's native SVG engine at 3x resolution
 * so html2canvas never clips complex chemical diagrams or drops marker arrowheads.
 *
 * NOTE: Strictly skips all KaTeX/MathJax mathematical SVGs so math stays inline and sharp.
 */
async function rasterizeDiagramSvgs(doc: Document): Promise<void> {
  const svgs = Array.from(doc.querySelectorAll('svg'));
  if (svgs.length === 0) return;

  const serializer = new XMLSerializer();

  await Promise.all(
    svgs.map(async (svg) => {
      // NEVER rasterize math SVGs (e.g. KaTeX square root symbols, MathJax equations) into <img> elements
      if (isMathSvg(svg)) return;

      try {
        const rect = svg.getBoundingClientRect();
        if (rect.width < 20 || rect.height < 20) return;
        if (svg.querySelector('image')) return;

        const w = Math.round(rect.width);
        const h = Math.round(rect.height);
        if (w <= 0 || h <= 0) return;

        if (!svg.getAttribute('xmlns')) {
          svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        }

        const svgMarkup = serializer.serializeToString(svg);
        const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;

        const tempImg = new Image();
        tempImg.crossOrigin = 'anonymous';
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('SVG decode timeout')), 2000);
          tempImg.onload = () => {
            clearTimeout(timer);
            resolve();
          };
          tempImg.onerror = (err) => {
            clearTimeout(timer);
            reject(err);
          };
          tempImg.src = encoded;
        });

        const dpr = 3;
        const canvas = doc.createElement('canvas');
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.scale(dpr, dpr);
        ctx.drawImage(tempImg, 0, 0, w, h);

        const pngUrl = canvas.toDataURL('image/png');
        const img = doc.createElement('img');
        img.src = pngUrl;
        img.width = w;
        img.height = h;
        img.className = svg.getAttribute('class') || '';
        img.style.cssText = svg.style.cssText;
        img.style.setProperty('width', `${w}px`, 'important');
        img.style.setProperty('height', `${h}px`, 'important');
        img.style.setProperty('max-width', '100%', 'important');
        img.style.setProperty('object-fit', 'contain', 'important');
        img.style.setProperty('display', 'inline-block', 'important');
        img.style.setProperty('vertical-align', 'middle', 'important');

        svg.parentNode?.replaceChild(img, svg);
      } catch {
        // Keep normalized inline <svg> in place if serialization fails
      }
    })
  );
}

/**
 * Preserves the exact intrinsic aspect ratio of non-math <img> elements.
 */
function normalizeImageElements(doc: Document, win: Window): void {
  const imgs = Array.from(doc.querySelectorAll('img'));
  for (const img of imgs) {
    if (isMathElement(img)) continue;

    const cs = win.getComputedStyle(img);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;

    let parent = img.parentElement;
    for (let depth = 0; depth < 3 && parent && parent !== doc.body; depth++) {
      const pcs = win.getComputedStyle(parent);
      if (pcs.overflow === 'hidden' || pcs.overflowX === 'hidden' || pcs.overflowY === 'hidden') {
        parent.style.setProperty('overflow', 'visible', 'important');
      }
      if (pcs.maxHeight && pcs.maxHeight !== 'none') {
        parent.style.setProperty('max-height', 'none', 'important');
      }
      parent = parent.parentElement;
    }

    const rect = img.getBoundingClientRect();
    const natW = img.naturalWidth;
    const natH = img.naturalHeight;

    let availableW = rect.width || natW || 300;
    let containerEl = img.parentElement;
    while (containerEl && containerEl !== doc.body) {
      const ccs = win.getComputedStyle(containerEl);
      if (ccs.display !== 'inline') {
        const padL = parseFloat(ccs.paddingLeft) || 0;
        const padR = parseFloat(ccs.paddingRight) || 0;
        const cw = containerEl.getBoundingClientRect().width - padL - padR;
        if (cw > 24) {
          availableW = cw;
          break;
        }
      }
      containerEl = containerEl.parentElement;
    }

    if (natW > 0 && natH > 0) {
      const naturalAspect = natW / natH;
      let boxW = rect.width > 0 ? rect.width : natW;
      let boxH = rect.height > 0 ? rect.height : natH;

      if (boxW > availableW) {
        const ratio = availableW / boxW;
        boxW = availableW;
        boxH = boxH * ratio;
      }

      const renderedAspect = boxH > 0 ? boxW / boxH : naturalAspect;
      let finalW = boxW;
      let finalH = boxH;

      if (Math.abs(renderedAspect - naturalAspect) / naturalAspect > 0.02) {
        const hasExplicitHeight =
          Boolean(img.style.height && img.style.height !== 'auto') ||
          Boolean(img.getAttribute('height')) ||
          (cs.maxHeight && cs.maxHeight !== 'none');

        if (hasExplicitHeight && boxH > 0) {
          const fitScale = Math.min(boxW / natW, boxH / natH, availableW / natW);
          finalW = natW * fitScale;
          finalH = natH * fitScale;
        } else {
          finalW = Math.min(boxW, availableW);
          finalH = finalW / naturalAspect;
        }
      } else {
        finalH = finalW / naturalAspect;
      }

      finalW = Math.max(1, Math.round(finalW));
      finalH = Math.max(1, Math.round(finalH));

      img.style.setProperty('width', `${finalW}px`, 'important');
      img.style.setProperty('height', `${finalH}px`, 'important');
      img.style.setProperty('max-width', '100%', 'important');
      img.style.setProperty('max-height', 'none', 'important');
      img.style.setProperty('object-fit', 'contain', 'important');
    } else {
      img.style.setProperty('max-width', '100%', 'important');
      img.style.setProperty('height', 'auto', 'important');
      img.style.setProperty('object-fit', 'contain', 'important');
    }
  }
}

/**
 * Normalizes the live iframe DOM for print/PDF export:
 * - Unwraps print rules from external stylesheets
 * - Hides non-printable interactive CBT chrome (timers, palettes, action buttons)
 * - Expands hidden questions in CBT decks and deduplicates repeated questions
 * - Converts fixed/sticky headers to document flow
 * - Preserves math notation, formulas, SVG diagrams, and images
 */
export function normalizeIframeDomForPrint(
  doc: Document,
  win: Window,
  cleanPrintMode: boolean = true
): void {
  const normalizeColors = createColorNormalizer();

  // 1. Sanitize modern CSS colors
  Array.from(doc.querySelectorAll('style')).forEach((styleEl) => {
    if (styleEl.textContent) {
      styleEl.textContent = normalizeColors(styleEl.textContent);
    }
  });

  if (cleanPrintMode && doc.styleSheets) {
    const extractedPrintCss: string[] = [];
    for (const sheet of Array.from(doc.styleSheets)) {
      const ownerNode = sheet.ownerNode as HTMLElement | null;
      if (ownerNode && ownerNode.tagName === 'STYLE') {
        continue;
      }
      try {
        const rules = sheet.cssRules;
        if (!rules) continue;
        for (const rule of Array.from(rules)) {
          if ((rule as any).type === 4 || (rule as CSSMediaRule).media !== undefined) {
            const mediaText = (rule as CSSMediaRule).media?.mediaText || '';
            if (/\bprint\b/i.test(mediaText)) {
              for (const innerRule of Array.from((rule as CSSMediaRule).cssRules || [])) {
                extractedPrintCss.push(innerRule.cssText);
              }
            }
          }
        }
      } catch {
        // Cross-origin stylesheet; ignore
      }
    }
    if (extractedPrintCss.length > 0 && !doc.getElementById('pdfsolutions-cssom-print')) {
      const printStyle = doc.createElement('style');
      printStyle.id = 'pdfsolutions-cssom-print';
      printStyle.textContent = normalizeColors(extractedPrintCss.join('\n'));
      doc.head.appendChild(printStyle);
    }
  }

  // 2. Hide interactive screen-only containers if a dedicated print view exists
  if (cleanPrintMode) {
    const dedicatedPrintContainers = Array.from(
      doc.querySelectorAll<HTMLElement>(
        '#print-view, .print-view, #print-area, .print-area, .print-only, #print-paper, #paper-print, #printable-area'
      )
    ).filter((el) => (el.textContent || '').trim().length > 100);

    if (dedicatedPrintContainers.length > 0) {
      for (const printEl of dedicatedPrintContainers) {
        printEl.style.setProperty('display', 'block', 'important');
        printEl.classList.remove('hidden');
      }
      const screenContainers = Array.from(
        doc.querySelectorAll<HTMLElement>(
          '#cbt-app, .cbt-app, #exam-screen, .exam-screen, #test-interface, .test-interface, #quiz-app, .screen-only'
        )
      );
      for (const screenEl of screenContainers) {
        if (!dedicatedPrintContainers.some((p) => screenEl.contains(p) || p.contains(screenEl))) {
          screenEl.style.setProperty('display', 'none', 'important');
          screenEl.setAttribute('data-html2canvas-ignore', 'true');
        }
      }
    }
  }

  // 3. Expand hidden sibling question cards in multi-question CBT decks and deduplicate
  const allQuestionNodes = Array.from(doc.querySelectorAll<HTMLElement>(QUESTION_CARD_SELECTOR)).filter(
    (qEl) => {
      if (qEl.closest('[data-html2canvas-ignore="true"], .no-print, .noprint, .print-hide')) {
        return false;
      }
      const parentQ = qEl.parentElement?.closest(QUESTION_CARD_SELECTOR);
      return !parentQ;
    }
  );

  if (allQuestionNodes.length > 1) {
    const byParent = new Map<HTMLElement, HTMLElement[]>();
    for (const qEl of allQuestionNodes) {
      const parent = qEl.parentElement || doc.body;
      const list = byParent.get(parent) || [];
      list.push(qEl);
      byParent.set(parent, list);
    }

    for (const [parent, group] of byParent.entries()) {
      const parentCs = win.getComputedStyle(parent);
      if (parentCs.display === 'none' && byParent.size > 1) {
        continue;
      }
      if (group.length > 1) {
        for (const qEl of group) {
          const qcs = win.getComputedStyle(qEl);
          if (
            qEl.style.display === 'none' ||
            qcs.display === 'none' ||
            qEl.classList.contains('hidden') ||
            qEl.classList.contains('d-none') ||
            qcs.visibility === 'hidden' ||
            qcs.opacity === '0'
          ) {
            qEl.style.setProperty('display', 'block', 'important');
            qEl.style.setProperty('visibility', 'visible', 'important');
            qEl.style.setProperty('opacity', '1', 'important');
            qEl.classList.remove('hidden', 'd-none', 'inactive');
          }
          if (win.getComputedStyle(qEl).position === 'absolute') {
            qEl.style.setProperty('position', 'relative', 'important');
            qEl.style.setProperty('top', 'auto', 'important');
            qEl.style.setProperty('left', 'auto', 'important');
            qEl.style.setProperty('right', 'auto', 'important');
            qEl.style.setProperty('bottom', 'auto', 'important');
            qEl.style.setProperty('transform', 'none', 'important');
          }
          const mb = parseFloat(win.getComputedStyle(qEl).marginBottom) || 0;
          if (mb < 12) {
            qEl.style.marginBottom = '20px';
          }
        }
      }
    }

    const seenSignatures = new Map<string, HTMLElement>();
    const sortedParents = Array.from(byParent.entries()).sort((a, b) => b[1].length - a[1].length);
    for (const [, group] of sortedParents) {
      for (const qEl of group) {
        if (win.getComputedStyle(qEl).display === 'none') continue;
        const sig = getQuestionTextSignature(qEl);
        if (sig.length >= 20) {
          if (seenSignatures.has(sig)) {
            qEl.style.setProperty('display', 'none', 'important');
            qEl.setAttribute('data-html2canvas-ignore', 'true');
          } else {
            seenSignatures.set(sig, qEl);
          }
        }
      }
    }
  }

  if (cleanPrintMode) {
    // 4. Hide standalone interactive CBT navigation/review/submit buttons
    const buttons = Array.from(
      doc.querySelectorAll<HTMLElement>(
        'button, input[type="button"], input[type="submit"], input[type="reset"], a.btn, .btn'
      )
    );
    for (const btn of buttons) {
      if (btn.closest('.options, .options-list, .option-list, .options-grid, .choices, .choices-grid')) {
        continue;
      }
      const label = (btn instanceof HTMLInputElement ? btn.value : btn.textContent || '')
        .replace(/\s+/g, ' ')
        .trim();

      if (label.length > 0 && label.length <= 45 && CBT_ACTION_BUTTON_REGEX.test(label)) {
        btn.style.setProperty('display', 'none', 'important');
        btn.setAttribute('data-html2canvas-ignore', 'true');
      }
    }

    // 5. Hide interactive question number palettes
    const candidateSidebars = Array.from(
      doc.querySelectorAll<HTMLElement>(
        'aside, [class*="palette" i], [id*="palette" i], [class*="sidebar" i], [id*="sidebar" i], [class*="timer" i], .modal, [class*="modal-backdrop" i]'
      )
    );
    for (const panel of candidateSidebars) {
      const hasVisibleQuestions = Array.from(panel.querySelectorAll<HTMLElement>(QUESTION_CARD_SELECTOR)).some(
        (q) => win.getComputedStyle(q).display !== 'none'
      );
      if (hasVisibleQuestions) {
        continue;
      }
      panel.style.setProperty('display', 'none', 'important');
      panel.setAttribute('data-html2canvas-ignore', 'true');
    }
  }

  // 6. Convert fixed/sticky headers & bars
  let convertedTopFixedHeaderHeight = 0;
  const allElements = Array.from(doc.body.querySelectorAll<HTMLElement>('*'));

  for (const el of allElements) {
    const cs = win.getComputedStyle(el);
    if (cs.display === 'none') continue;

    if (cs.position === 'fixed' || cs.position === 'sticky') {
      const rect = el.getBoundingClientRect();
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (
        cleanPrintMode &&
        (rect.top > win.innerHeight * 0.55 ||
          (rect.width >= win.innerWidth * 0.8 && rect.height >= win.innerHeight * 0.8) ||
          CBT_ACTION_BUTTON_REGEX.test(text) ||
          (/time\s*left|remaining\s*time|question\s*palette/i.test(text) && text.length < 180))
      ) {
        el.style.setProperty('display', 'none', 'important');
        el.setAttribute('data-html2canvas-ignore', 'true');
        continue;
      }
      if (rect.top <= 20 && rect.height > 20 && rect.height < 160) {
        convertedTopFixedHeaderHeight = Math.max(convertedTopFixedHeaderHeight, rect.height);
      }
      el.style.setProperty('position', 'relative', 'important');
      el.style.setProperty('top', 'auto', 'important');
      el.style.setProperty('bottom', 'auto', 'important');
      el.style.setProperty('left', 'auto', 'important');
      el.style.setProperty('right', 'auto', 'important');
      el.style.setProperty('z-index', 'auto', 'important');
      el.style.setProperty('width', '100%', 'important');
    }

    if (
      cs.transform &&
      cs.transform !== 'none' &&
      !el.closest('svg, .katex, .MathJax, mjx-container, .math')
    ) {
      el.style.setProperty('transform', 'none', 'important');
    }

    if (cleanPrintMode && (cs.display === 'flex' || cs.display === 'grid')) {
      const children = Array.from(el.children) as HTMLElement[];
      if (children.length >= 2) {
        const visibleChildren = children.filter((c) => win.getComputedStyle(c).display !== 'none');
        const hiddenSidebarChildren = children.filter((c) => {
          if (win.getComputedStyle(c).display !== 'none') return false;
          const cls = `${c.className || ''} ${c.id || ''}`;
          return /palette|sidebar|timer|nav|controls|aside/i.test(cls) || c.tagName === 'ASIDE';
        });
        if (visibleChildren.length === 1 && hiddenSidebarChildren.length >= 1) {
          if (cs.display === 'grid') {
            el.style.setProperty('grid-template-columns', '1fr', 'important');
          }
          visibleChildren[0].style.setProperty('width', '100%', 'important');
          visibleChildren[0].style.setProperty('max-width', '100%', 'important');
          visibleChildren[0].style.setProperty('flex', '1 1 100%', 'important');
        }
      }
    }
  }

  if (convertedTopFixedHeaderHeight > 0) {
    const bodyCs = win.getComputedStyle(doc.body);
    const bodyPt = parseFloat(bodyCs.paddingTop) || 0;
    if (bodyPt >= convertedTopFixedHeaderHeight * 0.7 && bodyPt <= convertedTopFixedHeaderHeight + 40) {
      doc.body.style.setProperty('padding-top', '0px', 'important');
    }
    for (const child of Array.from(doc.body.children) as HTMLElement[]) {
      const ccs = win.getComputedStyle(child);
      const mt = parseFloat(ccs.marginTop) || 0;
      if (mt >= convertedTopFixedHeaderHeight * 0.7 && mt <= convertedTopFixedHeaderHeight + 40) {
        child.style.setProperty('margin-top', '0px', 'important');
      }
    }
  }

  // 7. Convert canvas diagrams into images
  const canvases = Array.from(doc.querySelectorAll('canvas'));
  for (const c of canvases) {
    try {
      if (c.width > 0 && c.height > 0) {
        const dataUrl = c.toDataURL('image/png');
        const img = doc.createElement('img');
        img.src = dataUrl;
        img.style.cssText = c.style.cssText;
        img.className = c.className;
        const rect = c.getBoundingClientRect();
        const w = Math.round(rect.width || c.clientWidth || c.width);
        const h = Math.round(rect.height || c.clientHeight || c.height);
        img.width = w;
        img.height = h;
        img.style.setProperty('width', `${w}px`, 'important');
        img.style.setProperty('height', `${h}px`, 'important');
        img.style.setProperty('max-width', '100%', 'important');
        img.style.setProperty('object-fit', 'contain', 'important');
        c.parentNode?.replaceChild(img, c);
      }
    } catch {
      // Ignore
    }
  }

  // 8. Normalize SVG diagrams (ignoring math SVGs)
  normalizeSvgElements(doc, win, normalizeColors);

  // 9. Normalize non-math <img> elements
  normalizeImageElements(doc, win);

  // 10. Bottom-up pass to unlock fixed-height and overflow-clipped containers
  const nonReplacedTags = new Set([
    'DIV', 'SECTION', 'MAIN', 'ARTICLE', 'ASIDE', 'HEADER', 'FOOTER',
    'NAV', 'FORM', 'FIELDSET', 'UL', 'OL', 'LI', 'DL', 'DD',
    'FIGURE', 'FIGCAPTION', 'BLOCKQUOTE', 'P', 'LABEL',
  ]);

  const postOrderElements = Array.from(doc.body.querySelectorAll<HTMLElement>('*')).reverse();
  for (const el of postOrderElements) {
    if (!nonReplacedTags.has(el.tagName)) continue;
    if (el.closest('svg, .katex, .MathJax, mjx-container, math')) continue;

    const cs = win.getComputedStyle(el);
    if (cs.display === 'none') continue;

    const overflowX = cs.overflowX;
    const overflowY = cs.overflowY;
    const isOverflowingVertically = el.scrollHeight > el.clientHeight + 3;
    const isOverflowingHorizontally = el.scrollWidth > el.clientWidth + 3;

    if (
      isOverflowingVertically ||
      overflowY === 'auto' ||
      overflowY === 'scroll' ||
      overflowY === 'hidden' ||
      el.style.height === '100vh' ||
      el.style.maxHeight === '100vh' ||
      (cs.maxHeight && cs.maxHeight !== 'none')
    ) {
      el.style.setProperty('height', 'auto', 'important');
      el.style.setProperty('max-height', 'none', 'important');
      el.style.setProperty('overflow-y', 'visible', 'important');
      el.style.setProperty('overflow', 'visible', 'important');
    }

    if (isOverflowingHorizontally || overflowX === 'hidden' || overflowX === 'auto' || overflowX === 'scroll') {
      el.style.setProperty('overflow-x', 'visible', 'important');
      el.style.setProperty('overflow', 'visible', 'important');
    }
  }
}

interface VerticalInterval {
  top: number;
  bottom: number;
}

interface PaginationModel {
  explicitBreaks: number[];
  questionUnits: VerticalInterval[];
  atomicSubUnits: VerticalInterval[];
}

function mergeOverlappingIntervals(intervals: VerticalInterval[], minGap = 1): VerticalInterval[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.top - b.top || a.bottom - b.bottom);
  const merged: VerticalInterval[] = [{ ...sorted[0] }];

  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i];
    const last = merged[merged.length - 1];
    if (cur.top <= last.bottom - minGap) {
      last.bottom = Math.max(last.bottom, cur.bottom);
    } else {
      merged.push({ ...cur });
    }
  }
  return merged;
}

/**
 * Collects exact vertical bounding intervals for Question Units, Display Equations,
 * Diagrams, and Atomic Sub-Units to ensure clean page pagination.
 */
function collectPaginationModel(doc: Document, win: Window): PaginationModel {
  const bodyRect = doc.body.getBoundingClientRect();
  const getTopBottom = (el: Element): VerticalInterval | null => {
    const r = el.getBoundingClientRect();
    if (r.height <= 1 || r.width <= 1) return null;
    const top = Math.max(0, r.top - bodyRect.top);
    const bottom = Math.max(top, r.bottom - bodyRect.top);
    return { top, bottom };
  };

  const explicitBreaks: number[] = [];
  const questionUnits: VerticalInterval[] = [];
  const rawSubUnits: VerticalInterval[] = [];

  // 1. Explicit page breaks
  const allEls = Array.from(doc.body.querySelectorAll<HTMLElement>('*'));
  for (const el of allEls) {
    const cs = win.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const inlineBreak = el.style.pageBreakBefore || (el.style as any).breakBefore;
    if (
      el.classList.contains('page-break') ||
      el.classList.contains('page-break-before') ||
      inlineBreak === 'always' ||
      inlineBreak === 'page' ||
      cs.pageBreakBefore === 'always' ||
      cs.breakBefore === 'page'
    ) {
      const y = Math.max(0, el.getBoundingClientRect().top - bodyRect.top);
      if (y > 16) explicitBreaks.push(y);
    }
  }

  // 2. Level 1 Question Units
  const wrappedQuestions = Array.from(doc.body.querySelectorAll<HTMLElement>(QUESTION_CARD_SELECTOR)).filter(
    (el) => {
      const cs = win.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      const parentQ = el.parentElement?.closest(QUESTION_CARD_SELECTOR);
      return !parentQ;
    }
  );

  for (const qEl of wrappedQuestions) {
    const box = getTopBottom(qEl);
    if (!box) continue;

    const prev = qEl.previousElementSibling as HTMLElement | null;
    if (
      prev &&
      (/^H[1-6]$/.test(prev.tagName) ||
        /\b(section-header|section-title|part-header|question-header|q-header)\b/i.test(prev.className || ''))
    ) {
      const prevBox = getTopBottom(prev);
      if (prevBox && box.top - prevBox.bottom >= -4 && box.top - prevBox.bottom <= 48) {
        box.top = Math.min(box.top, prevBox.top);
      }
    }

    let next = qEl.nextElementSibling as HTMLElement | null;
    while (
      next &&
      !next.matches(QUESTION_CARD_SELECTOR) &&
      /\b(options|options-list|option-list|options-grid|choices|choices-grid|diagram|diagram-box|figure-box)\b/i.test(
        next.className || ''
      )
    ) {
      const nextBox = getTopBottom(next);
      if (nextBox && nextBox.top - box.bottom <= 40) {
        box.bottom = Math.max(box.bottom, nextBox.bottom);
      }
      next = next.nextElementSibling as HTMLElement | null;
    }

    questionUnits.push(box);
  }

  if (questionUnits.length === 0) {
    const candidateContainers = Array.from(
      doc.body.querySelectorAll<HTMLElement>('main, .question-area, .paper-body, .container, .content, body')
    );
    const questionStartRegex = /^(?:question\s*\.?\s*\d+|q\s*\.?\s*\d+|problem\s+\d+|\d+\s*[.)]\s+\S)/i;

    for (const container of candidateContainers) {
      const children = Array.from(container.children) as HTMLElement[];
      if (children.length < 3) continue;

      let currentGroup: VerticalInterval | null = null;
      for (const child of children) {
        const cs = win.getComputedStyle(child);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const box = getTopBottom(child);
        if (!box) continue;

        const text = (child.textContent || '').trim();
        const isQuestionHeader =
          /\b(question-header|q-header|question-title|q-title|q-num)\b/i.test(child.className || '') ||
          (questionStartRegex.test(text) && box.bottom - box.top < 260);

        if (isQuestionHeader) {
          if (currentGroup) {
            questionUnits.push(currentGroup);
          }
          currentGroup = { ...box };
        } else if (currentGroup && box.top - currentGroup.bottom <= 48) {
          currentGroup.bottom = Math.max(currentGroup.bottom, box.bottom);
        }
      }
      if (currentGroup) {
        questionUnits.push(currentGroup);
      }
      if (questionUnits.length >= 2) break;
    }
  }

  // 3. Level 2 Atomic Sub-Units (including standalone display equations, matrices, diagrams, options)
  const subUnitSelector = [
    'img',
    'svg',
    'canvas',
    'figure',
    'blockquote',
    'pre',
    'tr',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    '.diagram-box',
    '.figure-box',
    '.image-box',
    '.question-header',
    '.q-header',
    '.option',
    '.option-item',
    '.choice',
    '.mcq-option',
    '.katex-display',
    '.MathJax_Display',
    'mjx-container[display="true"]',
    '.display-math',
    '.equation',
    '.formula-display',
    'mtable',
  ].join(', ');

  const subUnitEls = Array.from(doc.body.querySelectorAll<HTMLElement>(subUnitSelector));
  for (const el of subUnitEls) {
    const cs = win.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const box = getTopBottom(el);
    if (!box) continue;

    if (/^H[1-6]$/.test(el.tagName) || /\b(question-header|q-header)\b/i.test(el.className || '')) {
      rawSubUnits.push({ top: Math.max(0, box.top - 2), bottom: box.bottom + 36 });
    } else {
      rawSubUnits.push({ top: Math.max(0, box.top - 2), bottom: box.bottom + 2 });
    }
  }

  try {
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const range = doc.createRange();
    let textNode: Node | null;
    while ((textNode = walker.nextNode())) {
      if (!textNode.nodeValue || !textNode.nodeValue.trim()) continue;
      const parentEl = textNode.parentElement;
      if (!parentEl) continue;
      const pcs = win.getComputedStyle(parentEl);
      if (pcs.display === 'none' || pcs.visibility === 'hidden') continue;

      range.selectNodeContents(textNode);
      const rects = range.getClientRects();
      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        if (r.height > 2 && r.width > 2) {
          const top = Math.max(0, r.top - bodyRect.top - 1);
          const bottom = Math.max(top, r.bottom - bodyRect.top + 1);
          rawSubUnits.push({ top, bottom });
        }
      }
    }
  } catch {
    // Ignore Range errors
  }

  return {
    explicitBreaks: explicitBreaks.sort((a, b) => a - b),
    questionUnits: questionUnits.sort((a, b) => a.top - b.top),
    atomicSubUnits: mergeOverlappingIntervals(rawSubUnits, 0.5),
  };
}

/**
 * Finds the cleanest horizontal row of background/whitespace pixels within `[minCanvasY, maxCanvasY]`
 * near `preferredCanvasY`.
 */
function findCleanSliceYInBand(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  preferredCanvasY: number,
  minCanvasY: number,
  maxCanvasY: number
): number {
  const startY = Math.max(1, Math.min(canvasHeight - 1, Math.floor(minCanvasY)));
  const endY = Math.max(startY, Math.min(canvasHeight - 1, Math.ceil(maxCanvasY)));
  const prefY = Math.max(startY, Math.min(endY, Math.round(preferredCanvasY)));
  const bandHeight = endY - startY + 1;

  if (bandHeight <= 2) return prefY;

  try {
    const imgData = ctx.getImageData(0, startY, canvasWidth, bandHeight).data;
    const stepX = Math.max(1, Math.floor(canvasWidth / 250));

    let bestY = prefY;
    let bestScore = Infinity;

    for (let offset = endY - startY; offset >= 0; offset--) {
      const y = startY + offset;
      const rowBase = offset * canvasWidth * 4;

      let transitions = 0;
      let prevR = imgData[rowBase];
      let prevG = imgData[rowBase + 1];
      let prevB = imgData[rowBase + 2];

      for (let x = stepX; x < canvasWidth; x += stepX) {
        const idx = rowBase + x * 4;
        const r = imgData[idx];
        const g = imgData[idx + 1];
        const b = imgData[idx + 2];
        if (Math.abs(r - prevR) + Math.abs(g - prevG) + Math.abs(b - prevB) > 16) {
          transitions++;
        }
        prevR = r;
        prevG = g;
        prevB = b;
      }

      const distPenalty = Math.abs(y - prefY) * 0.02;
      const score = transitions * 10 + distPenalty;

      if (score < bestScore) {
        bestScore = score;
        bestY = y;
      }
    }

    return bestY;
  } catch {
    return prefY;
  }
}

/**
 * Computes the next page slice coordinate using DOM-bounding-box geometry.
 */
function computeNextPageCutCanvasY(
  ctx: CanvasRenderingContext2D | null,
  canvasWidth: number,
  effectiveCanvasHeight: number,
  currentCanvasY: number,
  nominalSliceHeightCanvasPx: number,
  scale: number,
  model: PaginationModel
): number {
  const remaining = effectiveCanvasHeight - currentCanvasY;
  if (remaining <= nominalSliceHeightCanvasPx + Math.round(6 * scale)) {
    return effectiveCanvasHeight;
  }

  const currentCssY = currentCanvasY / scale;
  const pageHeightCssPx = nominalSliceHeightCanvasPx / scale;
  const nominalEndCssY = currentCssY + pageHeightCssPx;

  // 1. Respect explicit page breaks
  for (const brkY of model.explicitBreaks) {
    if (brkY > currentCssY + 24 && brkY <= nominalEndCssY) {
      return Math.round(brkY * scale);
    }
  }

  // 2. Keep complete question units intact
  const straddlingQuestion = model.questionUnits.find(
    (q) => q.top < nominalEndCssY - 2 && q.bottom > nominalEndCssY + 2
  );

  if (straddlingQuestion) {
    const questionHeight = straddlingQuestion.bottom - straddlingQuestion.top;
    const contentAboveQuestion = straddlingQuestion.top - currentCssY;

    if (
      contentAboveQuestion >= pageHeightCssPx * 0.15 &&
      questionHeight <= pageHeightCssPx * 0.96
    ) {
      let gapTopCssY = Math.max(currentCssY + 16, straddlingQuestion.top - 24);
      for (const q of model.questionUnits) {
        if (q.bottom <= straddlingQuestion.top + 1 && q.bottom > gapTopCssY) {
          gapTopCssY = q.bottom;
        }
      }
      const gapBottomCssY = straddlingQuestion.top;
      const midGapCssY =
        gapBottomCssY > gapTopCssY
          ? (gapTopCssY + gapBottomCssY) / 2
          : Math.max(currentCssY + 16, straddlingQuestion.top - 6);

      if (ctx) {
        return findCleanSliceYInBand(
          ctx,
          canvasWidth,
          effectiveCanvasHeight,
          midGapCssY * scale,
          Math.min(gapTopCssY, gapBottomCssY - 2) * scale,
          gapBottomCssY * scale
        );
      }
      return Math.round(midGapCssY * scale);
    }
  }

  // 3. Keep Level 2 Atomic Sub-Units (equations, matrices, diagrams, options, text lines) intact
  const minAllowedCssY = currentCssY + pageHeightCssPx * 0.25;
  let candidateCssY = nominalEndCssY;

  for (let iter = 0; iter < 50; iter++) {
    const hit = model.atomicSubUnits.find(
      (u) => u.top < candidateCssY - 0.5 && u.bottom > candidateCssY + 0.5
    );
    if (!hit) break;
    if (hit.top <= minAllowedCssY) {
      break;
    }
    candidateCssY = hit.top - 2;
  }

  let prevSubBottomCssY = Math.max(minAllowedCssY, candidateCssY - 24);
  for (const u of model.atomicSubUnits) {
    if (u.bottom <= candidateCssY + 1 && u.bottom > prevSubBottomCssY) {
      prevSubBottomCssY = u.bottom;
    }
  }

  const preferredCssY =
    candidateCssY > prevSubBottomCssY
      ? (prevSubBottomCssY + candidateCssY) / 2
      : candidateCssY;

  if (ctx) {
    return findCleanSliceYInBand(
      ctx,
      canvasWidth,
      effectiveCanvasHeight,
      preferredCssY * scale,
      Math.max(minAllowedCssY, prevSubBottomCssY) * scale,
      Math.min(nominalEndCssY, candidateCssY + 4) * scale
    );
  }

  return Math.round(preferredCssY * scale);
}

/**
 * Trims trailing whitespace at the very bottom of the rendered canvas.
 */
function getEffectiveCanvasContentHeight(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number
): number {
  try {
    const stepX = Math.max(1, Math.floor(canvasWidth / 150));
    const stepY = 4;
    for (let y = canvasHeight - 1; y > 40; y -= stepY) {
      const row = ctx.getImageData(0, y, canvasWidth, 1).data;
      for (let x = 0; x < canvasWidth; x += stepX) {
        const idx = x * 4;
        const r = row[idx];
        const g = row[idx + 1];
        const b = row[idx + 2];
        const a = row[idx + 3];
        if (a > 10 && (r < 250 || g < 250 || b < 250)) {
          return Math.min(canvasHeight, y + 20);
        }
      }
    }
  } catch {
    // Fallback
  }
  return canvasHeight;
}

/**
 * Converts HTML source into a high-resolution multi-page PDF that accurately preserves
 * layout, styling, images, diagrams, aspect ratios, chemical formulas, and mathematical notation.
 */
export async function convertHtmlToPdf(
  htmlContent: string,
  pageSize: 'a4' | 'letter' = 'a4',
  orientation: 'portrait' | 'landscape' = 'portrait',
  marginMm: number = 8,
  cleanPrintMode: boolean = true
): Promise<Uint8Array> {
  if (!htmlContent || !htmlContent.trim()) {
    throw new Error('HTML content is empty. Please provide HTML source to convert.');
  }

  // 1. Paper geometry in mm
  let pdfWidthMm = pageSize === 'a4' ? 210 : 215.9;
  let pdfHeightMm = pageSize === 'a4' ? 297 : 279.4;

  if (orientation === 'landscape') {
    const tmp = pdfWidthMm;
    pdfWidthMm = pdfHeightMm;
    pdfHeightMm = tmp;
  }

  const contentWidthMm = Math.max(40, pdfWidthMm - marginMm * 2);
  const contentHeightMm = Math.max(40, pdfHeightMm - marginMm * 2);

  let targetWidthPx =
    orientation === 'portrait'
      ? pageSize === 'a4'
        ? 960
        : 980
      : pageSize === 'a4'
      ? 1280
      : 1220;

  let pageHeightPx = Math.floor(targetWidthPx * (contentHeightMm / contentWidthMm));

  // Headless Node.js fallback for CLI test scripts (browser runtime uses the iframe + html2canvas pipeline)
  if (typeof document === 'undefined') {
    const { jsPDF } = await import('jspdf');
    const synchronizedHtml = buildSynchronizedDocumentHtml(htmlContent, cleanPrintMode);
    const pdf = new jsPDF({
      unit: 'mm',
      format: pageSize,
      orientation,
      compress: true,
    });
    const plainLines = synchronizedHtml
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const wrapped = pdf.splitTextToSize(plainLines || 'Document', contentWidthMm);
    let y = marginMm + 10;
    for (const line of wrapped) {
      if (y > pdfHeightMm - marginMm) {
        pdf.addPage(pageSize, orientation);
        y = marginMm + 10;
      }
      pdf.text(line, marginMm, y);
      y += 6;
    }
    return new Uint8Array(pdf.output('arraybuffer'));
  }

  // 2. Create an isolated iframe matching the printable viewport width
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  iframe.style.width = `${targetWidthPx}px`;
  iframe.style.height = `${pageHeightPx}px`;
  iframe.style.border = 'none';
  iframe.style.visibility = 'hidden';
  iframe.style.backgroundColor = '#ffffff';

  document.body.appendChild(iframe);

  try {
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    const win = iframe.contentWindow;
    if (!doc || !win) {
      throw new Error('Unable to initialize isolated HTML rendering frame.');
    }

    const synchronizedHtml = buildSynchronizedDocumentHtml(htmlContent, cleanPrintMode);

    doc.open();
    doc.write(synchronizedHtml);
    doc.close();

    // 3. Wait for external stylesheets, images, web fonts, and MathJax/KaTeX to finish loading
    const waitForAssets = async () => {
      const styleLinks = Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'));
      const images = Array.from(doc.querySelectorAll<HTMLImageElement>('img'));

      await Promise.all([
        doc.fonts ? doc.fonts.ready.catch(() => {}) : Promise.resolve(),
        ...styleLinks.map(
          (link) =>
            new Promise<void>((resolve) => {
              if (link.sheet) return resolve();
              const timer = setTimeout(resolve, 3500);
              link.onload = () => {
                clearTimeout(timer);
                resolve();
              };
              link.onerror = () => {
                clearTimeout(timer);
                resolve();
              };
            })
        ),
        ...images.map(
          (img) =>
            new Promise<void>((resolve) => {
              if (img.complete && img.naturalWidth > 0) {
                if (typeof img.decode === 'function') {
                  img.decode().then(resolve).catch(resolve);
                } else {
                  resolve();
                }
                return;
              }
              const timer = setTimeout(resolve, 4500);
              img.onload = () => {
                clearTimeout(timer);
                if (typeof img.decode === 'function') {
                  img.decode().then(resolve).catch(resolve);
                } else {
                  resolve();
                }
              };
              img.onerror = () => {
                clearTimeout(timer);
                resolve();
              };
            })
        ),
      ]);
    };

    await waitForAssets();

    // 4. Render and typeset all mathematical expressions (MathJax, KaTeX, MathML, LaTeX)
    await renderMathInDocument(doc, win);

    // Allow browser layout, Flexbox/Grid, and web fonts to settle
    await new Promise((r) => setTimeout(r, 200));

    // 5. Normalize DOM for print (CBT controls, scroll containers, SVG/Image dimensions)
    normalizeIframeDomForPrint(doc, win, cleanPrintMode);

    // Rasterize complex diagram <svg> elements (ignoring math SVGs)
    await rasterizeDiagramSvgs(doc);

    // Wait for any newly unhidden images or rasterized SVG data URLs to decode
    await waitForAssets();

    // Remove all <script> tags so html2canvas's DocumentCloner never re-executes scripts
    Array.from(doc.querySelectorAll('script')).forEach((scriptEl) => {
      scriptEl.parentNode?.removeChild(scriptEl);
    });

    // Expand viewport if wide tables or diagrams exceed targetWidthPx
    const naturalScrollWidth = Math.max(
      doc.body.scrollWidth,
      doc.documentElement.scrollWidth,
      targetWidthPx
    );
    if (naturalScrollWidth > targetWidthPx && naturalScrollWidth <= 1440) {
      targetWidthPx = naturalScrollWidth;
      pageHeightPx = Math.floor(targetWidthPx * (contentHeightMm / contentWidthMm));
      iframe.style.width = `${targetWidthPx}px`;
    }

    // Expand iframe height to full document scrollHeight before capture
    const fullScrollHeight = Math.max(
      doc.body.scrollHeight,
      doc.documentElement.scrollHeight,
      doc.body.offsetHeight,
      doc.documentElement.offsetHeight
    );
    iframe.style.height = `${fullScrollHeight + 48}px`;
    await new Promise((r) => setTimeout(r, 100));

    // 6. Collect exact DOM bounding intervals for questions, equations, diagrams, and text lines
    const paginationModel = collectPaginationModel(doc, win);

    // 7. Dynamically import html2canvas and jsPDF only when converting
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import('html2canvas'),
      import('jspdf'),
    ]);

    // Render isolated iframe body via html2canvas
    const scale = 2;
    const canvas = await html2canvas(doc.body, {
      scale,
      useCORS: true,
      allowTaint: true,
      logging: false,
      backgroundColor: '#ffffff',
      width: targetWidthPx,
      windowWidth: targetWidthPx,
      x: 0,
      y: 0,
      scrollX: 0,
      scrollY: 0,
    });

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const effectiveCanvasHeight = ctx
      ? getEffectiveCanvasContentHeight(ctx, canvas.width, canvas.height)
      : canvas.height;

    const nominalSliceHeightCanvasPx = Math.floor((canvas.width * contentHeightMm) / contentWidthMm);

    // 8. Slice into multi-page PDF using DOM-Bounding-Box-Guided Canvas Slicing
    const pdf = new jsPDF({
      unit: 'mm',
      format: pageSize,
      orientation,
      compress: true,
    });

    let currentY = 0;
    let pageIndex = 0;

    while (currentY < effectiveCanvasHeight - Math.round(6 * scale)) {
      const nextY = computeNextPageCutCanvasY(
        ctx,
        canvas.width,
        effectiveCanvasHeight,
        currentY,
        nominalSliceHeightCanvasPx,
        scale,
        paginationModel
      );

      const sliceHeightPx = Math.max(1, nextY - currentY);

      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = sliceHeightPx;
      const pageCtx = pageCanvas.getContext('2d');

      if (pageCtx) {
        pageCtx.fillStyle = '#ffffff';
        pageCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        pageCtx.drawImage(
          canvas,
          0,
          currentY,
          canvas.width,
          sliceHeightPx,
          0,
          0,
          canvas.width,
          sliceHeightPx
        );

        const sliceHeightMm = (sliceHeightPx * contentWidthMm) / canvas.width;
        const imgData = pageCanvas.toDataURL('image/jpeg', 0.96);

        if (pageIndex > 0) {
          pdf.addPage(pageSize, orientation);
        }

        pdf.addImage(
          imgData,
          'JPEG',
          marginMm,
          marginMm,
          contentWidthMm,
          sliceHeightMm,
          undefined,
          'FAST'
        );
        pageIndex++;
      }

      pageCanvas.width = 0;
      pageCanvas.height = 0;

      if (nextY <= currentY) {
        currentY += nominalSliceHeightCanvasPx;
      } else {
        currentY = nextY;
      }
    }

    canvas.width = 0;
    canvas.height = 0;

    const arrayBuffer = pdf.output('arraybuffer');
    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      throw new Error('Generated PDF document is empty.');
    }

    return new Uint8Array(arrayBuffer);
  } finally {
    if (document.body.contains(iframe)) {
      document.body.removeChild(iframe);
    }
  }
}
