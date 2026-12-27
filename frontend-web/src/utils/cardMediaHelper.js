/**
 * Shared helper for resolving flashcard images on BOTH `term` and `definition` faces,
 * local `/uploads/...` URL resolution, and hiding placeholder `'...'` text on image-only faces
 * without changing the database schema.
 *
 * Storage convention inside the single `flashcards.image_url` TEXT column:
 * - Only definition image (default): plain URL `"https://..."` or `"/uploads/..."`
 * - Only term image: `"https://...#side=term"` (harmless URL fragment ignored by browsers/CDNs)
 * - Both term AND definition images (or data-URI on term): JSON `{"term":"...","definition":"..."}`
 */

const SIDE_HASH_RE = /#side=(term|definition)$/i;

function getBackendOrigin() {
  const apiBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1').trim();
  try {
    return new URL(apiBase).origin;
  } catch {
    return 'http://localhost:8080';
  }
}

export function isPlaceholderCardText(text) {
  const trimmed = (text || '').trim();
  return !trimmed || trimmed === '...';
}

export function stripImageSideFragment(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  return rawUrl.trim().replace(SIDE_HASH_RE, '');
}

export function resolveCardMediaUrl(rawUrl) {
  const clean = stripImageSideFragment(rawUrl);
  if (!clean) return '';
  if (
    clean.startsWith('http://') ||
    clean.startsWith('https://') ||
    clean.startsWith('data:') ||
    clean.startsWith('blob:')
  ) {
    return clean;
  }
  if (clean.startsWith('/')) {
    return `${getBackendOrigin()}${clean}`;
  }
  return clean;
}

/**
 * Encodes `termImageUrl` and `defImageUrl` into a single string for `flashcards.image_url`.
 */
export function encodeCardImages(termImageUrl = '', defImageUrl = '') {
  const cleanTerm = stripImageSideFragment(termImageUrl);
  const cleanDef = stripImageSideFragment(defImageUrl);

  if (cleanTerm && cleanDef) {
    return JSON.stringify({ term: cleanTerm, definition: cleanDef });
  }
  if (cleanTerm) {
    if (cleanTerm.startsWith('data:') || cleanTerm.startsWith('blob:')) {
      return JSON.stringify({ term: cleanTerm, definition: '' });
    }
    return `${cleanTerm}#side=term`;
  }
  if (cleanDef) {
    return cleanDef;
  }
  return '';
}

/**
 * Legacy 1-image encoder (kept for backward compatibility).
 */
export function encodeCardImageUrl(rawUrl, imageSide = 'definition') {
  return imageSide === 'term'
    ? encodeCardImages(rawUrl, '')
    : encodeCardImages('', rawUrl);
}

/**
 * Parses a card object (from Backend API or Editor draft state) into clean display metadata
 * for both `term` and `definition` faces.
 */
export function parseCardMedia(card) {
  const rawTerm = (card?.term || '').trim();
  const rawDef = (card?.definition || '').trim();

  let rawTermImg = (card?.termImageUrl || '').trim();
  let rawDefImg = (card?.defImageUrl || '').trim();

  if (!rawTermImg && !rawDefImg) {
    const rawUrl = (card?.imageUrl || '').trim();
    if (rawUrl) {
      if (rawUrl.startsWith('{') && rawUrl.endsWith('}')) {
        try {
          const parsed = JSON.parse(rawUrl);
          if (parsed && typeof parsed === 'object') {
            rawTermImg = (parsed.term || '').trim();
            rawDefImg = (parsed.definition || '').trim();
          }
        } catch {
          rawDefImg = rawUrl;
        }
      } else {
        let side = 'definition';
        if (card?.imageSide === 'term' || card?.imageSide === 'definition') {
          side = card.imageSide;
        } else {
          const match = rawUrl.match(SIDE_HASH_RE);
          if (match) {
            side = match[1].toLowerCase();
          } else if (isPlaceholderCardText(rawTerm) && !isPlaceholderCardText(rawDef)) {
            side = 'term';
          }
        }
        if (side === 'term') rawTermImg = rawUrl;
        else rawDefImg = rawUrl;
      }
    }
  }

  const termImageUrl = resolveCardMediaUrl(rawTermImg);
  const defImageUrl = resolveCardMediaUrl(rawDefImg);
  const imageSide = termImageUrl && !defImageUrl ? 'term' : 'definition';
  const imageUrl = defImageUrl || termImageUrl || '';

  const hasTermText = termImageUrl ? !isPlaceholderCardText(rawTerm) : Boolean(rawTerm);
  const hasDefText = defImageUrl ? !isPlaceholderCardText(rawDef) : Boolean(rawDef);

  return {
    imageUrl,
    imageSide,
    termImageUrl,
    defImageUrl,
    termText: hasTermText ? rawTerm : '',
    defText: hasDefText ? rawDef : '',
    hasTermText,
    hasDefText,
  };
}

/**
 * Sanitizes lightweight rich-text HTML from contentEditable (allowing only bold, italic,
 * underline, line breaks, and safe background-color highlights).
 */
export function sanitizeCardRichHtml(rawHtml) {
  if (!rawHtml || typeof rawHtml !== 'string') return '';
  if (typeof document === 'undefined') return '';
  const container = document.createElement('div');
  container.innerHTML = rawHtml;

  const cleanNode = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return document.createTextNode('');
    }
    const tag = node.tagName.toLowerCase();
    if (tag === 'br') {
      return document.createElement('br');
    }
    if (tag === 'div' || tag === 'p') {
      const frag = document.createDocumentFragment();
      if (node.previousSibling) {
        frag.appendChild(document.createElement('br'));
      }
      Array.from(node.childNodes).forEach((child) => frag.appendChild(cleanNode(child)));
      return frag;
    }

    let outEl = null;
    if (tag === 'b' || tag === 'strong') {
      outEl = document.createElement('strong');
    } else if (tag === 'i' || tag === 'em') {
      outEl = document.createElement('em');
    } else if (tag === 'u') {
      outEl = document.createElement('u');
    } else if (tag === 'span' || tag === 'mark' || tag === 'font') {
      const bg = (node.style?.backgroundColor || '').trim();
      const fw = (node.style?.fontWeight || '').trim();
      const fs = (node.style?.fontStyle || '').trim();
      const td = (node.style?.textDecoration || node.style?.textDecorationLine || '').trim();
      if (bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)') {
        outEl = document.createElement('span');
        outEl.style.backgroundColor = bg;
        outEl.style.borderRadius = '3px';
        outEl.style.padding = '0 2px';
      } else if (tag === 'mark') {
        outEl = document.createElement('span');
        outEl.style.backgroundColor = '#FFF8DC';
        outEl.style.borderRadius = '3px';
        outEl.style.padding = '0 2px';
      } else if (fw === 'bold' || Number(fw) >= 600) {
        outEl = document.createElement('strong');
      } else if (fs === 'italic') {
        outEl = document.createElement('em');
      } else if (td.includes('underline')) {
        outEl = document.createElement('u');
      }
    }

    if (outEl) {
      Array.from(node.childNodes).forEach((child) => outEl.appendChild(cleanNode(child)));
      return outEl;
    }
    const frag = document.createDocumentFragment();
    Array.from(node.childNodes).forEach((child) => frag.appendChild(cleanNode(child)));
    return frag;
  };

  const out = document.createElement('div');
  Array.from(container.childNodes).forEach((child) => out.appendChild(cleanNode(child)));
  return out.innerHTML;
}

const RICH_HTML_STORAGE_PREFIX = 'smartflash_card_rich_html_';

export function loadSetRichHtmlMap(setId) {
  if (!setId || typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${RICH_HTML_STORAGE_PREFIX}${setId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCardRichHtml(setId, cardId, termHtml, defHtml) {
  if (!setId || !cardId || typeof window === 'undefined') return;
  try {
    const map = loadSetRichHtmlMap(setId);
    map[String(cardId)] = {
      termHtml: sanitizeCardRichHtml(termHtml),
      defHtml: sanitizeCardRichHtml(defHtml),
    };
    window.localStorage.setItem(`${RICH_HTML_STORAGE_PREFIX}${setId}`, JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}

const NON_SPEAKABLE_LANG_CODES = new Set([
  'math',
  'math_formula',
  'formula',
  'chem',
  'chemistry',
  'physics',
  'symbols',
  'ipa',
]);

const FORMULA_SYMBOLS_RE = /[∫∑∏√∛∜±≠≤≥≈≡∞∂∇∆ΔΩωλμθφπ→⇌⇄₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹]/;

/**
 * Returns true if the face is a math/chemistry formula (by language code or formula symbols)
 * where Text-to-Speech should be hidden.
 */
export function isFormulaFace(text = '', lang = '') {
  const normalizedLang = (lang || '').trim().toLowerCase();
  if (NON_SPEAKABLE_LANG_CODES.has(normalizedLang)) return true;
  if (normalizedLang.includes('math') || normalizedLang.includes('chem') || normalizedLang.includes('formula')) {
    return true;
  }
  const clean = (text || '').trim();
  if (!clean) return false;
  if (FORMULA_SYMBOLS_RE.test(clean)) return true;
  // Detect pure chemical/math equation patterns like "H2O + CO2 = H2CO3" or "F = m * a"
  if (/^[A-Za-z0-9\s()[\]{}+\-*/=^_.,<>|]+$/.test(clean) && /[=<>^]/.test(clean)) {
    return true;
  }
  return false;
}
