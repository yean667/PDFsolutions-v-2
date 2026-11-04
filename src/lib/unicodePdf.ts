import { PDFFont, PDFPage, PDFPageDrawTextOptions, rgb } from 'pdf-lib';

/**
 * Universal Unicode-to-WinAnsi transliteration dictionary.
 * Maps common unencodable characters, symbols, currencies, and arrows to clean WinAnsi equivalents.
 */
const SYMBOL_REPLACEMENTS: Record<string, string> = {
  // Warnings and alerts
  '⚠': '[!]',
  '⚠️': '[!]',
  '⚡': '[zap]',
  'ℹ': '[i]',
  '🚨': '[ALERT]',

  // Status and checkmarks
  '✓': '[v]',
  '✔': '[v]',
  '☑': '[v]',
  '✗': '[x]',
  '✘': '[x]',
  '❌': '[x]',
  '☒': '[x]',

  // Stars and ratings
  '★': '*',
  '☆': '*',
  '⭐': '*',

  // Arrows
  '→': '->',
  '←': '<-',
  '↑': '^',
  '↓': 'v',
  '↔': '<->',
  '↕': '^v',
  '⇒': '=>',
  '⇐': '<=',
  '⇔': '<=>',
  '↦': '|->',
  '↵': '<CR>',

  // Mathematical & logic symbols
  '≤': '<=',
  '≥': '>=',
  '≠': '!=',
  '≈': '~',
  '≡': '==',
  '∞': 'inf',
  '∑': 'sum',
  '∏': 'prod',
  '√': 'sqrt',
  '∫': 'int',
  '∂': 'd',
  '∆': 'delta',
  '∈': 'in',
  '∉': 'not in',
  '⊂': 'subset',
  '⊆': 'subset=',
  '∩': 'intersect',
  '∪': 'union',

  // Currencies outside WinAnsi
  '₹': 'INR ',
  '₽': 'RUB ',
  '₺': 'TRY ',
  '₿': 'BTC ',
  '₩': 'KRW ',
  '₪': 'ILS ',
  '₫': 'VND ',
  '₴': 'UAH ',
  '₦': 'NGN ',
  '₱': 'PHP ',

  // Typography & fractions
  '—': '-',
  '–': '-',
  '―': '-',
  '“': '"',
  '”': '"',
  '‘': "'",
  '’': "'",
  '‚': "'",
  '„': '"',
  '…': '...',
  '•': '*',
  '‣': '*',
  '⁃': '-',
  '·': '.',
  '№': 'No.',
  '℃': '°C',
  '℉': '°F',
};

/**
 * Standard WinAnsi valid character test (Windows-1252 code points supported by pdf-lib StandardFonts).
 */
function isEncodableWinAnsi(char: string, font?: PDFFont): boolean {
  if (font) {
    try {
      font.encodeText(char);
      return true;
    } catch {
      return false;
    }
  }

  const code = char.charCodeAt(0);
  // Basic ASCII printable range (32 to 126) and common control tab/newline
  if (code >= 32 && code <= 126) return true;
  if (code === 9 || code === 10 || code === 13) return true;

  // Windows-1252 extended range (160 to 255)
  if (code >= 160 && code <= 255) return true;

  // Selected Windows-1252 standard mapped typography points
  const win1252Mapped = [
    0x20ac, // € Euro
    0x201a, // ‚ Single low-9 quote
    0x0192, // ƒ Latin small letter f with hook
    0x201e, // „ Double low-9 quote
    0x2026, // … Ellipsis
    0x2020, // † Dagger
    0x2021, // ‡ Double dagger
    0x02c6, // ˆ Modifier letter circumflex
    0x2030, // ‰ Per mille
    0x0160, // Š Latin capital S with caron
    0x2039, // ‹ Single left-pointing guillemet
    0x0152, // Œ Latin capital ligature OE
    0x017d, // Ž Latin capital Z with caron
    0x2018, // ‘ Left single quotation mark
    0x2019, // ’ Right single quotation mark
    0x201c, // “ Left double quotation mark
    0x201d, // ” Right double quotation mark
    0x2022, // • Bullet
    0x2013, // – En dash
    0x2014, // — Em dash
    0x02dc, // ˜ Small tilde
    0x2122, // ™ Trade mark sign
    0x0161, // š Latin small s with caron
    0x203a, // › Single right-pointing guillemet
    0x0153, // œ Latin small ligature oe
    0x017e, // ž Latin small z with caron
    0x0178, // Ÿ Latin capital Y with diaeresis
  ];

  return win1252Mapped.includes(code);
}

/**
 * Sanitizes a string so that calling font.drawText() or font.widthOfTextAtSize()
 * with pdf-lib standard fonts will NEVER throw "WinAnsi cannot encode '...' (0x...)".
 */
export function sanitizeForWinAnsi(text: string, font?: PDFFont): string {
  if (!text) return '';

  // 1. Normalize unicode (NFC composes decomposed accented characters)
  let str = text.normalize('NFC');

  // 2. Replace known multi-character / emoji / symbol mappings
  for (const [sym, replacement] of Object.entries(SYMBOL_REPLACEMENTS)) {
    if (str.includes(sym)) {
      str = str.split(sym).join(replacement);
    }
  }

  // 3. Test and sanitize individual characters against WinAnsi
  let sanitized = '';
  // Iterate by code points to correctly consume surrogate pairs (emojis)
  for (const char of str) {
    if (isEncodableWinAnsi(char, font)) {
      sanitized += char;
    } else {
      // For unencodable symbols/emojis, check if font can encode or replace with safe space/placeholder
      if (font) {
        try {
          font.encodeText(char);
          sanitized += char;
          continue;
        } catch {
          // Unencodable
        }
      }
      // Replace unencodable characters with space or question mark
      const cp = char.codePointAt(0) || 0;
      if (cp > 0xffff) {
        // High surrogate / emoji (e.g. 🚀, 🔥) -> skip or space
        sanitized += ' ';
      } else {
        // Unknown symbol -> space
        sanitized += ' ';
      }
    }
  }

  return sanitized;
}

/**
 * Safe text width measurement that will never crash with a WinAnsi encoding error.
 */
export function safeWidthOfText(font: PDFFont, text: string, fontSize: number): number {
  if (!text) return 0;
  const clean = sanitizeForWinAnsi(text, font);
  try {
    return font.widthOfTextAtSize(clean, fontSize);
  } catch {
    // If strict font measurement still throws, fallback to rough ASCII measurement
    const asciiOnly = clean.replace(/[^\x20-\x7E]/g, ' ');
    try {
      return font.widthOfTextAtSize(asciiOnly, fontSize);
    } catch {
      return clean.length * fontSize * 0.55;
    }
  }
}

/**
 * Safe PDFPage.drawText wrapper that sanitizes text and prevents WinAnsi exceptions.
 */
export function safeDrawText(
  page: PDFPage,
  text: string,
  options: PDFPageDrawTextOptions
): void {
  if (!text) return;
  const clean = sanitizeForWinAnsi(text, options.font);
  try {
    page.drawText(clean, { ...options });
  } catch (err: any) {
    console.warn('safeDrawText encountered font encoding issue, falling back to ASCII:', err?.message);
    const asciiOnly = clean.replace(/[^\x20-\x7E]/g, ' ');
    try {
      page.drawText(asciiOnly, { ...options });
    } catch (innerErr) {
      console.error('safeDrawText hard failure:', innerErr);
    }
  }
}
