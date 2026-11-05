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
 */
export function getPrintNormalizationCss(cleanPrintMode: boolean = true): string {
  return `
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
        overflow-x: hidden !important;
      }
      *, *::before, *::after {
        box-sizing: border-box;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      /* Prevent assistive MathML in KaTeX / MathJax from rendering duplicate overlapping text */
      .katex-mathml,
      .MJX_Assistive_MathML,
      mjx-assistive-mml,
      .MathJax_Preview,
      .sr-only,
      .visually-hidden {
        display: none !important;
      }
      /* 1. Ensure CSS Grid and Flexbox layouts used in HTML preview are inherited in print/PDF */
      .flex,
      .d-flex,
      .question-header,
      .option-item,
      .option,
      .choice,
      [style*="display: flex"],
      [style*="display:flex"] {
        display: flex !important;
      }
      .inline-flex,
      .d-inline-flex,
      [style*="display: inline-flex"],
      [style*="display:inline-flex"] {
        display: inline-flex !important;
      }
      .grid,
      .d-grid,
      .options-list,
      .option-list,
      .options-grid,
      .choices-grid,
      .card-grid,
      [style*="display: grid"],
      [style*="display:grid"] {
        display: grid !important;
      }
      .inline-grid,
      [style*="display: inline-grid"],
      [style*="display:inline-grid"] {
        display: inline-grid !important;
      }
      .flex > *,
      .grid > *,
      .options-list > *,
      .option-list > *,
      .options-grid > *,
      .card-grid > * {
        min-width: 0;
      }
      /* 2. Explicitly prevent card-based question containers from splitting across pages */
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
      .card,
      .section-box,
      .diagram-box,
      .figure-box,
      .option-item,
      .option,
      .choice,
      [data-question],
      [data-question-id],
      blockquote,
      figure,
      tr {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
        -webkit-column-break-inside: avoid !important;
      }
      /* 3. Ensure all images and logos have max-width: 100% and height: auto to prevent overflow */
      img,
      .logo,
      .logo-img,
      [class*="logo"],
      [id*="logo"],
      header img,
      .header img,
      figure img,
      .diagram-box img,
      .question img,
      .question-card img {
        max-width: 100% !important;
        height: auto !important;
        object-fit: contain;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      svg, canvas, figure {
        max-width: 100% !important;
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
      @media print {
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
        .card,
        .section-box,
        .diagram-box,
        .figure-box,
        .option-item,
        .option,
        .choice,
        [data-question],
        [data-question-id] {
          break-inside: avoid !important;
          page-break-inside: avoid !important;
          -webkit-column-break-inside: avoid !important;
        }
        img,
        .logo,
        .logo-img,
        [class*="logo"],
        [id*="logo"] {
          max-width: 100% !important;
          height: auto !important;
        }
      }
      /* Clearfix on question & option blocks so floated diagrams never overlap options or next question */
      .question::after,
      .question-card::after,
      .question-container::after,
      .question-block::after,
      .question-box::after,
      .question-item::after,
      .q-item::after,
      .q-card::after,
      .options::after,
      .option-list::after,
      .choices::after {
        content: "";
        display: table;
        clear: both;
      }
      .options, .option-list, .choices {
        clear: both;
      }
      /* Converted MathML helper styles */
      .pdf-math-inline {
        display: inline-flex;
        align-items: center;
        vertical-align: middle;
        gap: 1px;
        font-family: "Cambria Math", "Times New Roman", Times, serif;
      }
      .pdf-math-frac {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        vertical-align: middle;
        margin: 0 3px;
        line-height: 1.1;
        font-size: 0.92em;
      }
      .pdf-math-frac-num {
        border-bottom: 1px solid currentColor;
        padding: 0 3px 1px 3px;
        text-align: center;
      }
      .pdf-math-frac-den {
        padding: 1px 3px 0 3px;
        text-align: center;
      }
      .pdf-math-sqrt {
        display: inline-flex;
        align-items: baseline;
        vertical-align: middle;
      }
      .pdf-math-sqrt-stem {
        font-size: 1.1em;
        line-height: 1;
        margin-right: 1px;
      }
      .pdf-math-sqrt-body {
        border-top: 1px solid currentColor;
        padding-top: 1px;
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

  const injectedStyles = `${mediaPrintActivatedCss}\n${getPrintNormalizationCss(cleanPrintMode)}`;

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

/**
 * Converts native <math> (MathML) elements into standard HTML spans/flexboxes
 * so html2canvas renders fractions, superscripts, subscripts, and roots properly.
 */
function convertMathMlToHtml(doc: Document): void {
  const mathElements = Array.from(doc.querySelectorAll('math'));
  if (mathElements.length === 0) return;

  const transformNode = (node: Node): Node => {
    if (node.nodeType === Node.TEXT_NODE) {
      return doc.createTextNode(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return doc.createTextNode('');
    }
    const el = node as Element;
    const tag = el.tagName.toLowerCase().replace(/^m:/, '');
    const children = Array.from(el.childNodes).map(transformNode);

    const appendAll = (target: HTMLElement, nodes: Node[]) => {
      nodes.forEach((n) => target.appendChild(n));
    };

    if (tag === 'mfrac') {
      const wrap = doc.createElement('span');
      wrap.className = 'pdf-math-frac';
      const num = doc.createElement('span');
      num.className = 'pdf-math-frac-num';
      const den = doc.createElement('span');
      den.className = 'pdf-math-frac-den';
      if (children[0]) num.appendChild(children[0]);
      if (children[1]) den.appendChild(children[1]);
      wrap.appendChild(num);
      wrap.appendChild(den);
      return wrap;
    }

    if (tag === 'msup') {
      const wrap = doc.createElement('span');
      if (children[0]) wrap.appendChild(children[0]);
      const sup = doc.createElement('sup');
      if (children[1]) sup.appendChild(children[1]);
      wrap.appendChild(sup);
      return wrap;
    }

    if (tag === 'msub') {
      const wrap = doc.createElement('span');
      if (children[0]) wrap.appendChild(children[0]);
      const sub = doc.createElement('sub');
      if (children[1]) sub.appendChild(children[1]);
      wrap.appendChild(sub);
      return wrap;
    }

    if (tag === 'msubsup') {
      const wrap = doc.createElement('span');
      if (children[0]) wrap.appendChild(children[0]);
      const sub = doc.createElement('sub');
      if (children[1]) sub.appendChild(children[1]);
      const sup = doc.createElement('sup');
      if (children[2]) sup.appendChild(children[2]);
      wrap.appendChild(sub);
      wrap.appendChild(sup);
      return wrap;
    }

    if (tag === 'msqrt') {
      const wrap = doc.createElement('span');
      wrap.className = 'pdf-math-sqrt';
      const stem = doc.createElement('span');
      stem.className = 'pdf-math-sqrt-stem';
      stem.textContent = '√';
      const body = doc.createElement('span');
      body.className = 'pdf-math-sqrt-body';
      appendAll(body, children);
      wrap.appendChild(stem);
      wrap.appendChild(body);
      return wrap;
    }

    const span = doc.createElement('span');
    if (tag === 'mi') {
      span.style.fontStyle = (el.textContent?.trim().length || 0) === 1 ? 'italic' : 'normal';
    } else if (tag === 'mo') {
      span.style.margin = '0 2px';
    }
    appendAll(span, children);
    return span;
  };

  for (const mathEl of mathElements) {
    // Skip if inside KaTeX/MathJax assistive container (already hidden)
    if (mathEl.closest('.katex-mathml, .MJX_Assistive_MathML, mjx-assistive-mml')) {
      continue;
    }
    const replacement = doc.createElement('span');
    replacement.className = 'pdf-math-inline';
    Array.from(mathEl.childNodes).forEach((child) => {
      replacement.appendChild(transformNode(child));
    });
    mathEl.parentNode?.replaceChild(replacement, mathEl);
  }
}

/**
 * Normalizes the live iframe DOM for print/PDF export:
 * - Unwraps @media print rules from loaded stylesheets
 * - Hides interactive CBT controls (timers, palettes, action buttons) without touching questions/options
 * - Unlocks scrollable containers (100vh / overflow: auto) and expands question columns
 * - Unhides non-active question slides in multi-question CBT decks
 * - Converts fixed/sticky headers to relative flow so nothing overlaps question text
 * - Locks rendered dimensions and computed styles on <svg> and <img> diagrams
 */
export function normalizeIframeDomForPrint(
  doc: Document,
  win: Window,
  cleanPrintMode: boolean = true
): void {
  const normalizeColors = createColorNormalizer();

  // 1. Activate @media print rules from CSSOM stylesheets and sanitize any unsupported oklch colors
  const extractedPrintCss: string[] = [];
  Array.from(doc.querySelectorAll('style')).forEach((styleEl) => {
    if (styleEl.textContent) {
      styleEl.textContent = normalizeColors(styleEl.textContent);
    }
  });

  if (cleanPrintMode && doc.styleSheets) {
    for (const sheet of Array.from(doc.styleSheets)) {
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
        // Cross-origin stylesheet; ignore CSSOM security exception
      }
    }
    if (extractedPrintCss.length > 0 && !doc.getElementById('pdfsolutions-cssom-print')) {
      const printStyle = doc.createElement('style');
      printStyle.id = 'pdfsolutions-cssom-print';
      printStyle.textContent = normalizeColors(extractedPrintCss.join('\n'));
      doc.head.appendChild(printStyle);
    }
  }

  // 2. If a CBT deck hides inactive questions via inline display:none on sibling question cards, unhide them
  const questionSelectors =
    '.question, .question-card, .question-block, .question-box, .question-slide, .question-item, .q-item, .q-card, [data-question-id], [data-question]';
  const questionNodes = Array.from(doc.querySelectorAll<HTMLElement>(questionNodesSelector(questionSelectors)));
  if (questionNodes.length > 1) {
    questionNodes.forEach((qEl) => {
      if (qEl.style.display === 'none' || qEl.classList.contains('hidden')) {
        qEl.style.display = 'block';
        qEl.classList.remove('hidden');
      }
    });
  }

  if (cleanPrintMode) {
    // 3. Hide standalone interactive CBT navigation/review/submit buttons (preserving answer options)
    const buttons = Array.from(
      doc.querySelectorAll<HTMLElement>('button, input[type="button"], input[type="submit"], input[type="reset"], a.btn, .btn')
    );
    for (const btn of buttons) {
      const label = (
        btn instanceof HTMLInputElement ? btn.value : btn.textContent || ''
      )
        .replace(/\s+/g, ' ')
        .trim();

      if (label.length > 0 && label.length <= 45 && CBT_ACTION_BUTTON_REGEX.test(label)) {
        btn.style.setProperty('display', 'none', 'important');
        btn.setAttribute('data-html2canvas-ignore', 'true');
      }
    }

    // 4. Hide interactive question number palettes (grids of small numbered buttons 1..N with no question text)
    const candidateSidebars = Array.from(
      doc.querySelectorAll<HTMLElement>('aside, nav, [class*="palette" i], [id*="palette" i], [class*="sidebar" i], [id*="sidebar" i], [class*="timer" i]')
    );
    for (const panel of candidateSidebars) {
      // Never hide if it actually contains multiple full question blocks
      if (panel.querySelectorAll('.question, .question-card, .question-block, .question-text').length > 0) {
        continue;
      }
      panel.style.setProperty('display', 'none', 'important');
      panel.setAttribute('data-html2canvas-ignore', 'true');
    }
  }

  // 5. Unlock scrollable containers (100vh, overflow: auto/hidden/scroll) and convert fixed/sticky elements
  const allElements = Array.from(doc.body.querySelectorAll<HTMLElement>('*'));
  for (const el of allElements) {
    const cs = win.getComputedStyle(el);
    if (cs.display === 'none') continue;

    // Handle fixed or sticky bars so they never float over and overlap questions
    if (cs.position === 'fixed' || cs.position === 'sticky') {
      const rect = el.getBoundingClientRect();
      const text = (el.textContent || '').trim();
      // If it's a bottom toolbar or empty floating overlay, hide it in print mode
      if (
        cleanPrintMode &&
        (rect.top > win.innerHeight * 0.6 ||
           CBT_ACTION_BUTTON_REGEX.test(text) ||
          /time\s*left|remaining\s*time|question\s*palette/i.test(text) && text.length < 180)
      ) {
        el.style.setProperty('display', 'none', 'important');
        el.setAttribute('data-html2canvas-ignore', 'true');
        continue;
      }
      // Otherwise convert top header banner to relative flow so it doesn't overlap content
      el.style.setProperty('position', 'relative', 'important');
      el.style.setProperty('top', 'auto', 'important');
      el.style.setProperty('bottom', 'auto', 'important');
      el.style.setProperty('left', 'auto', 'important');
      el.style.setProperty('right', 'auto', 'important');
      el.style.setProperty('width', '100%', 'important');
    }

    // Unlock scroll containers that clip multi-page content
    const overflowY = cs.overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'hidden') &&
      el.scrollHeight > el.clientHeight + 10 &&
      el.clientHeight > 80
    ) {
      el.style.setProperty('height', 'auto', 'important');
      el.style.setProperty('max-height', 'none', 'important');
      el.style.setProperty('overflow', 'visible', 'important');
      el.style.setProperty('overflow-y', 'visible', 'important');
    }

    // If a layout container had a fixed 100vh height, allow it to grow with content
    if (
      el.style.height === '100vh' ||
      el.style.maxHeight === '100vh' ||
      (cs.height === `${win.innerHeight}px` && el.scrollHeight > el.clientHeight + 10)
    ) {
      el.style.setProperty('height', 'auto', 'important');
      el.style.setProperty('max-height', 'none', 'important');
      el.style.setProperty('overflow', 'visible', 'important');
    }

    // Preserve CSS Grid and Flexbox layouts from the HTML preview explicitly for the PDF print engine
    if (
      cs.display === 'flex' ||
      cs.display === 'inline-flex' ||
      cs.display === 'grid' ||
      cs.display === 'inline-grid'
    ) {
      el.style.setProperty('display', cs.display, 'important');
      if (cs.display === 'flex' || cs.display === 'inline-flex') {
        if (cs.flexDirection) el.style.flexDirection = cs.flexDirection;
        if (cs.flexWrap) el.style.flexWrap = cs.flexWrap;
        if (cs.alignItems && cs.alignItems !== 'normal') el.style.alignItems = cs.alignItems;
        if (cs.justifyContent && cs.justifyContent !== 'normal') {
          el.style.justifyContent = cs.justifyContent;
        }
        if (cs.gap && cs.gap !== 'normal') el.style.gap = cs.gap;
      } else if (cs.display === 'grid' || cs.display === 'inline-grid') {
        if (cs.gridTemplateColumns && cs.gridTemplateColumns !== 'none') {
          el.style.gridTemplateColumns = cs.gridTemplateColumns;
        }
        if (cs.gap && cs.gap !== 'normal') el.style.gap = cs.gap;
      }
    }

    // If a flex/grid parent had a sidebar child that is now display:none, expand the remaining visible main child
    if (cleanPrintMode && (cs.display === 'flex' || cs.display === 'grid')) {
      const children = Array.from(el.children) as HTMLElement[];
      if (children.length >= 2) {
        const visibleChildren = children.filter((c) => win.getComputedStyle(c).display !== 'none');
        const hiddenChildren = children.filter((c) => win.getComputedStyle(c).display === 'none');
        if (visibleChildren.length === 1 && hiddenChildren.length >= 1) {
          visibleChildren[0].style.setProperty('width', '100%', 'important');
          visibleChildren[0].style.setProperty('max-width', '100%', 'important');
          visibleChildren[0].style.setProperty('flex', '1 1 100%', 'important');
        }
      }
    }
  }

  // 6. Convert native <math> (MathML) nodes into styled HTML spans
  convertMathMlToHtml(doc);

  // 7. Convert any <canvas> charts/diagrams into <img> elements so they serialize cleanly
  const canvases = Array.from(doc.querySelectorAll('canvas'));
  for (const c of canvases) {
    try {
      if (c.width > 0 && c.height > 0) {
        const dataUrl = c.toDataURL('image/png');
        const img = doc.createElement('img');
        img.src = dataUrl;
        img.style.cssText = c.style.cssText;
        img.className = c.className;
        img.width = c.clientWidth || c.width;
        img.height = c.clientHeight || c.height;
        img.style.maxWidth = '100%';
        img.style.height = 'auto';
        c.parentNode?.replaceChild(img, c);
      }
    } catch {
      // Ignore tainted canvas
    }
  }

  // 8. Lock computed dimensions and inline presentation styles on <svg> diagrams
  const svgs = Array.from(doc.querySelectorAll('svg'));
  for (const svg of svgs) {
    const rect = svg.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (!svg.getAttribute('viewBox')) {
        const attrW = parseFloat(svg.getAttribute('width') || '') || w;
        const attrH = parseFloat(svg.getAttribute('height') || '') || h;
        svg.setAttribute('viewBox', `0 0 ${attrW} ${attrH}`);
      }
      svg.setAttribute('width', `${w}`);
      svg.setAttribute('height', `${h}`);
      svg.style.width = `${w}px`;
      svg.style.height = `${h}px`;
      svg.style.maxWidth = '100%';
    }

    // Inline computed stroke/fill/font properties on SVG child nodes so XMLSerializer preserves them
    const svgChildren = Array.from(
      svg.querySelectorAll('path, line, rect, circle, ellipse, polygon, polyline, text, tspan, g, marker')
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
    for (const child of svgChildren) {
      const cs = win.getComputedStyle(child);
      const el = child as SVGElement;
      for (const prop of svgProps) {
        const val = cs.getPropertyValue(prop);
        if (val && val !== 'none' && val !== 'normal' && val !== '0px' && val !== '1') {
          el.style.setProperty(prop, normalizeColors(val));
        } else if (prop === 'fill' && val === 'none') {
          el.style.setProperty('fill', 'none');
        }
      }
    }
  }

  // 9. Enforce max-width: 100% and height: auto on all <img> and logo elements to prevent overflow during PDF rendering
  const imgs = Array.from(doc.querySelectorAll('img'));
  for (const img of imgs) {
    img.style.setProperty('max-width', '100%', 'important');
    img.style.setProperty('height', 'auto', 'important');
    const rect = img.getBoundingClientRect();
    const parentWidth = img.parentElement?.getBoundingClientRect().width || rect.width;
    if (rect.width > 0 && rect.height > 0) {
      const clampedW = Math.round(Math.min(rect.width, parentWidth > 0 ? parentWidth : rect.width));
      img.style.width = `${clampedW}px`;
    }
  }
}

function questionNodesSelector(sel: string): string {
  return sel;
}

/**
 * Inserts clean page-break spacers in the live iframe DOM before capturing
 * so questions, options, table rows, images, diagrams, and headings are never cut across page boundaries.
 */
function applySmartDomPagination(doc: Document, win: Window, pageHeightPx: number): void {
  if (pageHeightPx <= 100) return;

  const getRelTop = (el: Element): number => {
    const bodyRect = doc.body.getBoundingClientRect();
    return el.getBoundingClientRect().top - bodyRect.top;
  };

  const insertPageSpacer = (el: HTMLElement, spacerHeightPx: number) => {
    if (spacerHeightPx <= 1) return;
    if (el.tagName === 'TR') {
      // For table rows, increase paddingTop on cells or marginTop on parent table if first row
      const cells = Array.from(el.children) as HTMLElement[];
      cells.forEach((cell) => {
        const currentPad = parseFloat(win.getComputedStyle(cell).paddingTop) || 0;
        cell.style.paddingTop = `${Math.round(currentPad + spacerHeightPx)}px`;
      });
    } else {
      const spacer = doc.createElement('div');
      spacer.className = 'pdfsolutions-page-spacer';
      spacer.style.height = `${Math.ceil(spacerHeightPx)}px`;
      spacer.style.width = '100%';
      spacer.style.clear = 'both';
      spacer.style.pointerEvents = 'none';
      el.parentNode?.insertBefore(spacer, el);
    }
  };

  const isExplicitBreakBefore = (el: HTMLElement, cs: CSSStyleDeclaration): boolean => {
    if (el.classList.contains('page-break') || el.classList.contains('page-break-before')) {
      return true;
    }
    const inlineBreak = el.style.pageBreakBefore || (el.style as any).breakBefore;
    if (inlineBreak === 'always' || inlineBreak === 'page') return true;
    return cs.pageBreakBefore === 'always' || cs.breakBefore === 'page';
  };

  const atomicClassRegex =
    /\b(question|question-card|question-block|question-box|question-item|q-item|q-card|q-block|mcq|problem|option|option-item|choice|card|section-box|avoid-break|diagram|figure-box)\b/i;

  const isAtomicElement = (el: HTMLElement, cs: CSSStyleDeclaration): boolean => {
    const tag = el.tagName;
    if (
      tag === 'TR' ||
      tag === 'IMG' ||
      tag === 'SVG' ||
      tag === 'FIGURE' ||
      tag === 'BLOCKQUOTE' ||
      tag === 'H1' ||
      tag === 'H2' ||
      tag === 'H3' ||
      tag === 'H4' ||
      tag === 'H5' ||
      tag === 'H6'
    ) {
      return true;
    }
    if (atomicClassRegex.test(el.className || '')) {
      return true;
    }
    if (
      el.style.pageBreakInside === 'avoid' ||
      (el.style as any).breakInside === 'avoid' ||
      cs.breakInside === 'avoid' ||
      cs.pageBreakInside === 'avoid'
    ) {
      return true;
    }
    if ((tag === 'LI' || tag === 'P') && el.getBoundingClientRect().height < pageHeightPx * 0.35) {
      return true;
    }
    return false;
  };

  const traverse = (root: HTMLElement) => {
    const children = Array.from(root.children) as HTMLElement[];
    for (const el of children) {
      if (el.classList.contains('pdfsolutions-page-spacer')) continue;
      const cs = win.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'absolute') {
        continue;
      }

      const rect = el.getBoundingClientRect();
      const relTop = getRelTop(el);
      const height = rect.height;

      // 1. Explicit page break (.page-break, page-break-before: always)
      if (isExplicitBreakBefore(el, cs)) {
        const currentPage = Math.floor(Math.max(0, relTop) / pageHeightPx);
        const offsetInPage = relTop - currentPage * pageHeightPx;
        if (offsetInPage > 8) {
          const push = (currentPage + 1) * pageHeightPx - relTop;
          insertPageSpacer(el, push);
        }
        if (height === 0) continue;
      }

      if (height <= 2) continue;

      const updatedRelTop = getRelTop(el);
      const updatedHeight = el.getBoundingClientRect().height;
      const updatedRelBottom = updatedRelTop + updatedHeight;

      const startPage = Math.floor(Math.max(0, updatedRelTop) / pageHeightPx);
      const endPage = Math.floor(Math.max(0, updatedRelBottom - 2) / pageHeightPx);

      // 2. Keep headings (h1-h6) from being stranded at the very bottom of a page
      if (/^H[1-6]$/.test(el.tagName)) {
        const spaceRemainingOnPage = (startPage + 1) * pageHeightPx - updatedRelBottom;
        if (startPage !== endPage || spaceRemainingOnPage < 48) {
          const push = (startPage + 1) * pageHeightPx - updatedRelTop;
          if (push > 0 && push < pageHeightPx * 0.4) {
            insertPageSpacer(el, push);
            continue;
          }
        }
      }

      // 3. Atomic element straddling a page boundary
      if (isAtomicElement(el, cs) && updatedHeight <= pageHeightPx * 0.82) {
        if (startPage !== endPage) {
          const push = (startPage + 1) * pageHeightPx - updatedRelTop;
          if (push > 0 && push < pageHeightPx * 0.75) {
            insertPageSpacer(el, push);
            // Once this atomic element is pushed to the top of the next page, it fits wholly on that page
            continue;
          }
        } else {
          // Fits wholly on the current page; no need to split its inner children
          continue;
        }
      }

      // 4. Descend into larger containers
      if (el.children.length > 0 && el.tagName !== 'SVG' && el.tagName !== 'TABLE') {
        traverse(el);
      } else if (el.tagName === 'TABLE') {
        for (const section of Array.from(el.children) as HTMLElement[]) {
          if (section.tagName === 'TBODY' || section.tagName === 'THEAD' || section.tagName === 'TFOOT') {
            traverse(section);
          }
        }
      }
    }
  };

  traverse(doc.body);
}

/**
 * Finds the cleanest horizontal row of background/whitespace pixels near targetY
 * so multi-page canvas slicing never cuts through a line of text or diagram border.
 */
function findCleanSliceY(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  nominalY: number,
  minY: number,
  scale: number
): number {
  if (nominalY >= canvasHeight) return canvasHeight;

  const searchUp = Math.min(Math.round(36 * scale), Math.max(0, nominalY - minY - Math.round(40 * scale)));
  const searchDown = Math.min(Math.round(8 * scale), canvasHeight - nominalY);
  const startY = Math.max(minY + 10, nominalY - searchUp);
  const endY = Math.min(canvasHeight - 1, nominalY + searchDown);
  const bandHeight = endY - startY + 1;

  if (bandHeight <= 2) return nominalY;

  try {
    const imgData = ctx.getImageData(0, startY, canvasWidth, bandHeight).data;
    const stepX = Math.max(1, Math.floor(canvasWidth / 200));

    let bestRowOffset = nominalY - startY;
    let lowestVariance = Infinity;

    // Scan from nominalY upwards to prefer cutting just above a text line
    for (let offset = nominalY - startY; offset >= 0; offset--) {
      const rowBase = offset * canvasWidth * 4;
      const r0 = imgData[rowBase];
      const g0 = imgData[rowBase + 1];
      const b0 = imgData[rowBase + 2];

      let diffCount = 0;
      for (let x = 0; x < canvasWidth; x += stepX) {
        const idx = rowBase + x * 4;
        const dr = Math.abs(imgData[idx] - r0);
        const dg = Math.abs(imgData[idx + 1] - g0);
        const db = Math.abs(imgData[idx + 2] - b0);
        if (dr + dg + db > 18) {
          diffCount++;
        }
      }

      if (diffCount === 0) {
        return startY + offset;
      }
      if (diffCount < lowestVariance) {
        lowestVariance = diffCount;
        bestRowOffset = offset;
      }
    }

    return startY + bestRowOffset;
  } catch {
    return nominalY;
  }
}

/**
 * Trims trailing whitespace at the very bottom of the rendered canvas
 * so an extra blank page is never appended to the PDF.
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
        // Any non-white / non-transparent pixel marks the bottom of actual content
        if (a > 10 && (r < 250 || g < 250 || b < 250)) {
          return Math.min(canvasHeight, y + 16);
        }
      }
    }
  } catch {
    // Fallback to full canvas height
  }
  return canvasHeight;
}

/**
 * Converts HTML source into a visual PDF that matches the live preview.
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

  // 1. Paper geometry in mm and CSS pixels @ 96 DPI
  let pdfWidthMm = pageSize === 'a4' ? 210 : 215.9;
  let pdfHeightMm = pageSize === 'a4' ? 297 : 279.4;

  if (orientation === 'landscape') {
    const tmp = pdfWidthMm;
    pdfWidthMm = pdfHeightMm;
    pdfHeightMm = tmp;
  }

  const contentWidthMm = Math.max(40, pdfWidthMm - marginMm * 2);
  const contentHeightMm = Math.max(40, pdfHeightMm - marginMm * 2);

  const targetWidthPx =
    orientation === 'portrait'
      ? pageSize === 'a4'
        ? 794
        : 816
      : pageSize === 'a4'
      ? 1123
      : 1056;

  const pageHeightPx = Math.floor(targetWidthPx * (contentHeightMm / contentWidthMm));

  // Headless Node.js fallback for CLI test scripts (browser runtime always uses the iframe + html2canvas pipeline below)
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

  // 2. Create an isolated iframe matching the exact printable viewport width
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
    const styleLinks = Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'));
    const images = Array.from(doc.querySelectorAll<HTMLImageElement>('img'));

    await Promise.all([
      doc.fonts ? doc.fonts.ready.catch(() => {}) : Promise.resolve(),
      ...styleLinks.map(
        (link) =>
          new Promise<void>((resolve) => {
            if (link.sheet) return resolve();
            const timer = setTimeout(resolve, 3000);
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
            const timer = setTimeout(resolve, 4000);
            img.onload = () => {
              clearTimeout(timer);
              resolve();
            };
            img.onerror = () => {
              clearTimeout(timer);
              resolve();
            };
          })
      ),
    ]);

    // If MathJax is loaded inside the iframe, wait for its typesetting promise
    if ((win as any).MathJax && typeof (win as any).MathJax.typesetPromise === 'function') {
      try {
        await (win as any).MathJax.typesetPromise();
      } catch {
        // Ignore MathJax errors
      }
    }

    // Allow browser layout, Flexbox/Grid, and web fonts to settle
    await new Promise((r) => setTimeout(r, 250));

    // 4. Normalize DOM for print (CBT controls, scroll containers, MathML, SVG/Image dimensions)
    normalizeIframeDomForPrint(doc, win, cleanPrintMode);

    // Wait one animation frame for normalized layout to reflow
    await new Promise((r) => setTimeout(r, 80));

    // 5. Run smart DOM pagination so questions, options, table rows, and diagrams aren't split across pages
    applySmartDomPagination(doc, win, pageHeightPx);

    // Expand iframe height to full document scrollHeight before capture so nothing is viewport-clipped
    const fullScrollHeight = Math.max(
      doc.body.scrollHeight,
      doc.documentElement.scrollHeight,
      doc.body.offsetHeight,
      doc.documentElement.offsetHeight
    );
    iframe.style.height = `${fullScrollHeight + 40}px`;
    await new Promise((r) => setTimeout(r, 80));

    // 6. Dynamically import html2canvas and jsPDF only when converting
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import('html2canvas'),
      import('jspdf'),
    ]);

    // Render isolated iframe body directly via html2canvas (preserving 100% of <head><style>)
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

    // 7. Slice into multi-page PDF using whitespace-aware page boundaries
    const pdf = new jsPDF({
      unit: 'mm',
      format: pageSize,
      orientation,
      compress: true,
    });

    let currentY = 0;
    let pageIndex = 0;

    while (currentY < effectiveCanvasHeight - 4) {
      const remainingHeight = effectiveCanvasHeight - currentY;
      let nextY: number;

      if (remainingHeight <= nominalSliceHeightCanvasPx + 6) {
        nextY = effectiveCanvasHeight;
      } else {
        const targetCutY = currentY + nominalSliceHeightCanvasPx;
        nextY = ctx
          ? findCleanSliceY(ctx, canvas.width, effectiveCanvasHeight, targetCutY, currentY, scale)
          : targetCutY;
      }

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

      // Release slice canvas backing store immediately
      pageCanvas.width = 0;
      pageCanvas.height = 0;

      currentY = nextY;
    }

    // Release full-page canvas backing store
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


