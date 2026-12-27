import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import {
  ArrowRight,
  ArrowUp,
  ChevronDown,
  Flag,
  MessageSquarePlus,
  MoreHorizontal,
  Paperclip,
  Plus,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import aiChatApi from '../../api/aiChatApi';
import { flashcardApi } from '../../api/flashcardApi';
import { useAuthStore } from '../../store/useAuthStore';
import { requestDriveAccessToken } from '../../utils/googleDriveClient';
import { QUIZLET_POPUP_BACKDROP_CLASS } from '../common/modalStyles';
import GoogleDrivePickerModal, { GoogleDriveIcon } from '../editor/GoogleDrivePickerModal';

const SAVED_SET_MAP_KEY = 'smartflash_ai_saved_sets';
const SEARCH_RESULTS_CACHE_KEY = 'smartflash_ai_search_results';

function readSearchResultsCache() {
  try {
    const raw = localStorage.getItem(SEARCH_RESULTS_CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function rememberSearchResults(msgId, searchQuery, payload) {
  if (!payload || !Array.isArray(payload.sets)) return;
  try {
    const cache = readSearchResultsCache();
    if (msgId) cache[`msg:${msgId}`] = payload;
    const normQ = String(searchQuery || '').trim().toLowerCase();
    if (normQ) cache[`q:${normQ}`] = payload;
    localStorage.setItem(SEARCH_RESULTS_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
}

function lookupSearchResults(msgId, searchMeta) {
  const cache = readSearchResultsCache();
  if (msgId && cache[`msg:${msgId}`]) return cache[`msg:${msgId}`];
  const normQ = String(searchMeta?.search_query || '').trim().toLowerCase();
  if (normQ && cache[`q:${normQ}`]) return cache[`q:${normQ}`];
  return null;
}

async function searchAndRankFlashcardSets(searchMeta, fallbackPrompt = '') {
  const primaryQuery = String(searchMeta?.search_query || '').trim() || String(fallbackPrompt || '').trim();
  const rawKeywords = Array.isArray(searchMeta?.search_keywords) ? searchMeta.search_keywords : [];
  const keywordPool = [];
  for (const kw of [primaryQuery, ...rawKeywords]) {
    const cleaned = String(kw || '').trim();
    if (cleaned && !keywordPool.some((x) => x.toLowerCase() === cleaned.toLowerCase())) {
      keywordPool.push(cleaned);
    }
  }
  const activeKeywords = keywordPool.slice(0, 5);
  if (activeKeywords.length === 0) {
    return { query: primaryQuery, sets: [] };
  }

  const responses = await Promise.allSettled(
    activeKeywords.map((kw) =>
      flashcardApi.search({ keyword: kw, sort: 'popular', page: 0, size: 12 })
    )
  );

  const byId = new Map();
  let bestExploreQuery = primaryQuery;
  let bestExploreCount = -1;

  for (let i = 0; i < responses.length; i += 1) {
    const r = responses[i];
    if (r.status !== 'fulfilled') continue;
    const content = r.value?.data?.content || r.value?.content || [];
    if (!Array.isArray(content)) continue;
    const kw = activeKeywords[i];
    // Prefer primaryQuery if it returns >= 1 hit; otherwise pick the keyword that returned the most hits
    if (i === 0 && content.length > 0) {
      bestExploreQuery = kw;
      bestExploreCount = Number.MAX_SAFE_INTEGER;
    } else if (content.length > bestExploreCount) {
      bestExploreQuery = kw;
      bestExploreCount = content.length;
    }
    for (const item of content) {
      if (item?.id && !byId.has(item.id)) {
        byId.set(item.id, item);
      }
    }
  }

  const lowerKeywords = activeKeywords.map((k) => k.toLowerCase());
  const primaryLow = primaryQuery.toLowerCase();

  // Score each candidate set by the 3 Quizlet criteria:
  // 1. Relevance (title, tags, category, description)
  // 2. Popularity & engagement (viewCount, cloneCount, avgRating, ratingCount)
  // 3. Content quality (cardCount richness, clear non-empty description)
  const scored = Array.from(byId.values()).map((set) => {
    const titleLow = String(set.title || '').toLowerCase();
    const descLow = String(set.description || '').toLowerCase();
    const catLow = String(set.category?.name || set.categoryName || '').toLowerCase();
    const tagsLow = Array.isArray(set.tags) ? set.tags.map((t) => String(t || '').toLowerCase()) : [];

    // Criterion 1: Relevance
    let relevance = 0;
    if (primaryLow && titleLow.includes(primaryLow)) relevance += 40;
    if (primaryLow && tagsLow.some((t) => t.includes(primaryLow))) relevance += 26;
    if (primaryLow && catLow.includes(primaryLow)) relevance += 18;
    if (primaryLow && descLow.includes(primaryLow)) relevance += 12;

    let matchedCount = 0;
    for (const kw of lowerKeywords) {
      if (
        titleLow.includes(kw) ||
        tagsLow.some((t) => t.includes(kw)) ||
        catLow.includes(kw) ||
        descLow.includes(kw)
      ) {
        matchedCount += 1;
        if (titleLow.includes(kw)) relevance += 12;
        else if (tagsLow.some((t) => t.includes(kw))) relevance += 8;
        else relevance += 4;
      }
    }
    relevance += Math.min(matchedCount * 4, 16);

    // Criterion 2: Popularity & Engagement
    const views = Number(set.viewCount || 0);
    const clones = Number(set.cloneCount || 0);
    const avgRating = Number(set.avgRating || 0);
    const ratingCount = Number(set.ratingCount || 0);
    const popularity =
      Math.log10(1 + views) * 7 +
      Math.log10(1 + clones) * 4 +
      avgRating * Math.log10(1 + ratingCount) * 2.5;

    // Criterion 3: Content Quality
    const cardCount = Number(set.cardCount || 0);
    const hasRichDesc = String(set.description || '').trim().length >= 20;
    const quality = Math.min(cardCount, 30) * 0.6 + (hasRichDesc ? 8 : 0);

    return {
      set: {
        id: set.id,
        title: set.title || 'Học phần chưa đặt tên',
        description: String(set.description || '').trim(),
        cardCount,
      },
      score: relevance + popularity + quality,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return {
    query: bestExploreQuery || primaryQuery,
    sets: scored.slice(0, 3).map((x) => x.set),
  };
}

function resolveReferencedRecommendedSet(userPrompt, historyMessages = []) {
  const promptLow = String(userPrompt || '').toLowerCase();
  if (!promptLow) return null;

  // Find the most recent assistant message with recommended searchResults
  let recentSets = [];
  for (let i = historyMessages.length - 1; i >= 0; i -= 1) {
    const sets = historyMessages[i]?.searchResults?.sets;
    if (Array.isArray(sets) && sets.length > 0) {
      recentSets = sets;
      break;
    }
  }
  if (recentSets.length === 0) return null;

  // Explicit ordinal reference: "bộ 1", "bộ đầu tiên", "bộ thứ 2", "học phần 3"...
  if (/(?:bộ|học\s*phần|set)\s*(?:thứ\s*)?(?:1|đầu\s*tiên|nhất)\b/i.test(promptLow)) {
    return recentSets[0] || null;
  }
  if (/(?:bộ|học\s*phần|set)\s*(?:thứ\s*)?2\b/i.test(promptLow)) {
    return recentSets[1] || recentSets[0] || null;
  }
  if (/(?:bộ|học\s*phần|set)\s*(?:thứ\s*)?3\b/i.test(promptLow)) {
    return recentSets[2] || recentSets[0] || null;
  }

  // Fuzzy title-token overlap match against the recommended sets
  const stopWords = new Set([
    'giai', 'thich', 'cac', 'khai', 'niem', 'trong', 'bo', 'the', 'hoc', 'phan',
    'nay', 'do', 'tren', 'vua', 'de', 'xuat', 'cho', 'minh', 'toi', 'ban', 've',
    'giải', 'thích', 'các', 'khái', 'niệm', 'bộ', 'thẻ', 'học', 'phần', 'này',
    'đó', 'trên', 'vừa', 'đề', 'xuất', 'mình', 'tôi', 'bạn', 'về', 'and', 'the', 'of', 'in',
  ]);
  const promptTokens = promptLow
    .replace(/[^\wÀ-ỹ\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w));

  let bestSet = null;
  let bestOverlap = 0;
  for (const s of recentSets) {
    const titleLow = String(s.title || '').toLowerCase();
    let overlap = 0;
    for (const tok of promptTokens) {
      if (titleLow.includes(tok)) overlap += 1;
    }
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      bestSet = s;
    }
  }
  if (bestSet && bestOverlap >= 1) {
    return bestSet;
  }

  // Generic reference like "giải thích bộ thẻ này / học phần trên / khái niệm trong bộ vừa rồi"
  if (
    /(?:bộ\s*thẻ|học\s*phần|bộ\s*này|bộ\s*trên|vừa\s*(?:tìm|đề\s*xuất|gợi\s*ý)|trong\s*bộ)/i.test(
      promptLow
    )
  ) {
    return recentSets[0];
  }
  return null;
}

function buildSuggestedSetFingerprint(suggestedSet) {
  if (!suggestedSet) return '';
  const title = String(suggestedSet.title || '').trim().toLowerCase();
  const count = Array.isArray(suggestedSet.cards) ? suggestedSet.cards.length : 0;
  return title && count > 0 ? `fp:${title}|${count}` : '';
}

function readSavedSetMap() {
  try {
    const raw = localStorage.getItem(SAVED_SET_MAP_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function rememberSavedSetId(msgId, suggestedSet, savedSetId) {
  if (!savedSetId) return;
  try {
    const map = readSavedSetMap();
    if (msgId) map[`msg:${msgId}`] = savedSetId;
    const fp = buildSuggestedSetFingerprint(suggestedSet);
    if (fp) map[fp] = savedSetId;
    localStorage.setItem(SAVED_SET_MAP_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function lookupSavedSetId(msgId, suggestedSet) {
  if (suggestedSet?.savedSetId) return suggestedSet.savedSetId;
  const map = readSavedSetMap();
  if (msgId && map[`msg:${msgId}`]) return map[`msg:${msgId}`];
  const fp = buildSuggestedSetFingerprint(suggestedSet);
  if (fp && map[fp]) return map[fp];
  return null;
}

const UNICODE_SUBSCRIPT_MAP = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
  a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ',
  l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ',
  s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ',
};

const UNICODE_SUPERSCRIPT_MAP = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾',
  n: 'ⁿ', i: 'ⁱ',
};

function toUnicodeSubscript(raw = '') {
  const s = String(raw).trim();
  if (!s) return '';
  if (s === '1/2') return '₁/₂';
  const chars = [...s];
  if (chars.every((ch) => ch === '/' || UNICODE_SUBSCRIPT_MAP[ch])) {
    return chars.map((ch) => (ch === '/' ? '/' : UNICODE_SUBSCRIPT_MAP[ch])).join('');
  }
  return `_${s}`;
}

function toUnicodeSuperscript(raw = '') {
  const s = String(raw).trim();
  if (!s) return '';
  const chars = [...s];
  if (chars.every((ch) => UNICODE_SUPERSCRIPT_MAP[ch])) {
    return chars.map((ch) => UNICODE_SUPERSCRIPT_MAP[ch]).join('');
  }
  return `^(${s})`;
}

function latexToUnicodeSymbols(raw = '') {
  let s = String(raw ?? '').trim();
  if (!s) return '';

  // Remove LaTeX math delimiters
  s = s.replace(/\$\$([^$]+)\$\$/g, '$1');
  s = s.replace(/\$([^$]+)\$/g, '$1');
  s = s.replace(/\\\(|\\\)|\\\[|\\\]/g, '');

  // Collapse double-escaped backslashes before LaTeX commands (e.g. \\lambda -> \lambda)
  s = s.replace(/\\\\([a-zA-Z]+)/g, '\\$1');

  // Unwrap formatting wrappers like \text{...}, \mathrm{...}, \mathbf{...}, \ce{...}
  for (let i = 0; i < 3; i += 1) {
    s = s.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname|ce|rm|bf)\{([^{}]*)\}/g, '$1');
  }

  // Common fractions: \frac{a}{b}
  for (let i = 0; i < 4; i += 1) {
    s = s.replace(/\\d?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, num, den) => {
      const n = num.trim();
      const d = den.trim();
      if (n === '1' && d === '2') return '½';
      if (n === '1' && d === '4') return '¼';
      if (n === '3' && d === '4') return '¾';
      const numPart = /[\s+\-±]/.test(n) ? `(${n})` : n;
      const denPart = /[\s+\-±*/]/.test(d) ? `(${d})` : d;
      return `${numPart}/${denPart}`;
    });
  }

  // Square roots: \sqrt{x}
  for (let i = 0; i < 3; i += 1) {
    s = s.replace(/\\sqrt\{([^{}]+)\}/g, (_, inner) => {
      const t = inner.trim();
      return t.length <= 2 && !/[\s+\-*/]/.test(t) ? `√${t}` : `√(${t})`;
    });
  }

  // Replace Greek letters, operators, arrows, and functions
  const cmdMap = [
    [/\\rightleftharpoons\b/g, '⇌'],
    [/\\leftrightarrow\b/g, '↔'],
    [/\\Leftrightarrow\b/g, '⇔'],
    [/\\Rightarrow\b/g, '⇒'],
    [/\\rightarrow\b|\\to\b/g, '→'],
    [/\\leftarrow\b/g, '←'],
    [/\\uparrow\b/g, '↑'],
    [/\\downarrow\b/g, '↓'],
    [/\\alpha\b/g, 'α'],
    [/\\beta\b/g, 'β'],
    [/\\gamma\b/g, 'γ'],
    [/\\Gamma\b/g, 'Γ'],
    [/\\delta\b/g, 'δ'],
    [/\\Delta\b/g, 'Δ'],
    [/\\varepsilon\b|\\epsilon\b/g, 'ε'],
    [/\\eta\b/g, 'η'],
    [/\\theta\b/g, 'θ'],
    [/\\Theta\b/g, 'Θ'],
    [/\\lambda\b/g, 'λ'],
    [/\\Lambda\b/g, 'Λ'],
    [/\\mu\b/g, 'μ'],
    [/\\pi\b/g, 'π'],
    [/\\Pi\b/g, 'Π'],
    [/\\rho\b/g, 'ρ'],
    [/\\sigma\b/g, 'σ'],
    [/\\Sigma\b/g, 'Σ'],
    [/\\tau\b/g, 'τ'],
    [/\\varphi\b|\\phi\b/g, 'φ'],
    [/\\Phi\b/g, 'Φ'],
    [/\\omega\b/g, 'ω'],
    [/\\Omega\b/g, 'Ω'],
    [/\\pm\b/g, '±'],
    [/\\times\b/g, '×'],
    [/\\cdot\b/g, '·'],
    [/\\div\b/g, '÷'],
    [/\\neq\b|\\ne\b/g, '≠'],
    [/\\leq\b|\\le\b/g, '≤'],
    [/\\geq\b|\\ge\b/g, '≥'],
    [/\\approx\b/g, '≈'],
    [/\\equiv\b/g, '≡'],
    [/\\sim\b/g, '∼'],
    [/\\propto\b/g, '∝'],
    [/\\infty\b/g, '∞'],
    [/\\sum\b/g, '∑'],
    [/\\int\b/g, '∫'],
    [/\\partial\b/g, '∂'],
    [/\\nabla\b/g, '∇'],
    [/\\forall\b/g, '∀'],
    [/\\exists\b/g, '∃'],
    [/\\notin\b/g, '∉'],
    [/\\in\b/g, '∈'],
    [/\\subseteq\b/g, '⊆'],
    [/\\subset\b/g, '⊂'],
    [/\\supseteq\b/g, '⊇'],
    [/\\supset\b/g, '⊃'],
    [/\\cup\b/g, '∪'],
    [/\\cap\b/g, '∩'],
    [/\\emptyset\b|\\varnothing\b/g, '∅'],
    [/\\perp\b/g, '⊥'],
    [/\\parallel\b/g, '∥'],
    [/\\angle\b/g, '∠'],
    [/\\degree\b|\\circ\b/g, '°'],
    [/\\(ln|log|sin|cos|tan|cot|sec|csc|lim|exp|max|min)\b/g, '$1'],
    [/\\left\b|\\right\b/g, ''],
    [/\\[,;:! ]/g, ' '],
  ];
  for (const [pattern, replacement] of cmdMap) {
    s = s.replace(pattern, replacement);
  }

  // Subscripts & superscripts: _{...}, ^{...}, _x, ^x
  s = s.replace(/_\{([^{}]+)\}/g, (_, inner) => toUnicodeSubscript(inner));
  s = s.replace(/\^\{([^{}]+)\}/g, (_, inner) => toUnicodeSuperscript(inner));
  s = s.replace(/_([0-9a-zA-Z])/g, (_, ch) => toUnicodeSubscript(ch));
  s = s.replace(/\^([0-9n])/g, (_, ch) => toUnicodeSuperscript(ch));

  // Remove any remaining empty/redundant curly braces around simple tokens
  s = s.replace(/\{([^{}]+)\}/g, '$1');
  s = s.replace(/\s{2,}/g, ' ').trim();
  return s;
}

function isFormulaLikeText(value = '') {
  const s = String(value || '').trim();
  if (!s) return false;
  // Long natural-language prose sentences (e.g. Japanese/Vietnamese/English explanations that merely cite a symbol) are NOT formula-only fields
  const wordCount = s.split(/\s+/).filter(Boolean).length;
  const hasCjkProse = /[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]{6,}/.test(s);
  if (hasCjkProse && s.length > 24) return false;
  if (wordCount > 10 && !/^[A-Za-z0-9()_^\s\\$α-ωΑ-Ω=+\-*/·×÷±√²³⁰-⁹₀-₉]+$/.test(s)) {
    return false;
  }
  if (
    /\$[^$]+\$|\\\(|\\\[|\\frac|\\sqrt|\\sum|\\int|\\pm|\\times|\\cdot|\\pi|\\omega|\\Delta|\\alpha|\\beta|\\theta|\\lambda|\\ce\{|\\rightarrow|\\rightleftharpoons|[αβγδεηθλμπρστωΔΩ±×÷√≤≥≠≈∞∑∫⇌→⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉]/i.test(
      s
    )
  ) {
    return true;
  }
  if (/[=]|->|\^[0-9a-zA-Z({]|[a-zA-Z]_[0-9a-zA-Z({]/.test(s)) {
    return true;
  }
  return false;
}

function isChemistryContext(text = '') {
  return /(h[oó]a\s*h[ọo]c|c[oô]ng\s*th[ứu]c\s*h[oó]a|ph[ươu]ng\s*tr[ìi]nh\s*h[oó]a|chemistry|chemical|\\ce\{|\\rightleftharpoons|h2o|co2|h2so4|naoh|hcl|nacl)/i.test(
    text
  );
}

function detectNaturalLanguageCode(texts = [], fallback = 'vi') {
  const joined = texts.join(' ');
  if (!joined.trim()) return fallback;
  if (/[\u3040-\u30ff]/.test(joined)) return 'ja';
  if (/[\uac00-\ud7af]/.test(joined)) return 'ko';
  if (/[\u4e00-\u9fff]/.test(joined)) return 'zh';
  // Vietnamese specific diacritics
  if (/[ăâđêôơưĂÂĐÊÔƠƯáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/.test(joined)) {
    return 'vi';
  }
  return 'en';
}

function detectCardLanguages(cards = [], promptHint = '', setTitle = '') {
  const safeCards = Array.isArray(cards) ? cards : [];
  const terms = safeCards.map((c) => String(c?.term || '').trim()).filter(Boolean);
  const defs = safeCards.map((c) => String(c?.definition || '').trim()).filter(Boolean);
  const combinedHint = `${promptHint || ''} ${setTitle || ''}`.trim();
  const isChem = isChemistryContext(`${combinedHint} ${terms.slice(0, 6).join(' ')}`);
  const formulaCode = isChem ? 'chem' : 'math';

  // Explicit user request for term being formulas (e.g. "term là công thức", "thuật ngữ là công thức", "công thức / giải thích")
  const explicitTermFormula =
    /(term|thu[ậa]t\s*ng[ữư]|m[ặa]t\s*tr[ướu][ơo]c)\s*(l[àa]|d[ạa]ng|:)?\s*.*(c[oô]ng\s*th[ứu]c|formula|ph[ươu]ng\s*tr[ìi]nh|k[ýy]\s*hi[ệe]u)/i.test(
      combinedHint
    ) ||
    /(c[oô]ng\s*th[ứu]c|formulas?)\s*\/\s*(đ[ịi]nh\s*ngh[ĩi]a|gi[ảa]i\s*th[íi]ch|definitions?|explanations?)/i.test(
      combinedHint
    );

  const explicitDefFormula =
    /(definition|def|đ[ịi]nh\s*ngh[ĩi]a|m[ặa]t\s*sau)\s*(l[àa]|d[ạa]ng|:)?\s*.*(c[oô]ng\s*th[ứu]c|formula|ph[ươu]ng\s*tr[ìi]nh)/i.test(
      combinedHint
    );

  const termFormulaRatio =
    terms.length > 0 ? terms.filter(isFormulaLikeText).length / terms.length : 0;
  const defFormulaRatio =
    defs.length > 0 ? defs.filter(isFormulaLikeText).length / defs.length : 0;

  let termLang;
  if (explicitTermFormula || termFormulaRatio >= 0.3) {
    termLang = formulaCode;
  } else {
    termLang = detectNaturalLanguageCode(terms, 'en');
  }

  let defLang;
  if (explicitDefFormula || (defFormulaRatio >= 0.45 && termLang !== formulaCode)) {
    defLang = formulaCode;
  } else {
    defLang = detectNaturalLanguageCode(defs, 'vi');
  }

  return { termLang, defLang };
}

const GENERATING_SET_STEPS = [
  'Đang phân tích chủ đề và định dạng bộ thẻ...',
  'Đang tổng hợp các thuật ngữ và khái niệm trọng tâm...',
  'Đang soạn thảo định nghĩa ngắn gọn, dễ nhớ...',
  'Đang kiểm tra độ chính xác của từng thẻ...',
  'Đang hoàn thiện những thẻ cuối cùng...',
  'Đang lưu học phần vào thư viện của bạn...',
];
const GENERATING_WAIT_LAST_IDX = GENERATING_SET_STEPS.length - 2; // Hold at step 5 while waiting for LLM
const GENERATING_SAVING_IDX = GENERATING_SET_STEPS.length - 1; // Real final step when saving to DB

const PROMPT_SETS = [
  [
    'Hãy khích lệ tôi học',
    'Giải thích một chủ đề như thể đó là tin nóng',
    'Giúp tôi giải quyết một câu hỏi',
  ],
  [
    'Tạo thẻ ghi nhớ tức thì',
    'Giải thích một chủ đề một cách cặn kẽ',
    'Tôi nên học gì tiếp theo?',
  ],
  [
    'Giúp tôi ôn thi cấp tốc',
    'Giải thích một chủ đề thật dễ hiểu',
    'Giúp tôi giải quyết một câu hỏi',
  ],
  [
    'Tạo thẻ ghi nhớ tức thì',
    'Cho tôi lời giải thích từng bước',
    'Tôi nên tập trung vào điều gì lúc này?',
  ],
  [
    'Giúp tôi ôn thi cấp tốc',
    'Giải thích một chủ đề như thể đó là tin nóng',
    'Giúp tôi giải quyết một câu hỏi',
  ],
];

function pickRandomPromptSet(previousSet = null) {
  const candidates = previousSet
    ? PROMPT_SETS.filter((set) => set.join('|') !== previousSet.join('|'))
    : PROMPT_SETS;
  const pool = candidates.length > 0 ? candidates : PROMPT_SETS;
  return pool[Math.floor(Math.random() * pool.length)];
}

function ChatPlusIcon({ className = 'w-[24px] h-[24px]' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3.5c4.97 0 9 3.69 9 8.25s-4.03 8.25-9 8.25c-1.45 0-2.82-.31-4.04-.87L4 20.5l1.15-3.45A7.82 7.82 0 0 1 3 11.75C3 7.19 7.03 3.5 12 3.5Z" />
      <path d="M12 8.75v6" />
      <path d="M9 11.75h6" />
    </svg>
  );
}

function SidebarToggleIcon({ className = 'w-[23px] h-[23px]' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="1.5" />
      <line x1="9" y1="3.5" x2="9" y2="20.5" />
    </svg>
  );
}

function ExpandCornersIcon({ className = 'w-[25px] h-[25px]' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9V5a1 1 0 0 1 1-1h4" />
      <path d="M15 4h4a1 1 0 0 1 1 1v4" />
      <path d="M20 15v4a1 1 0 0 1-1 1h-4" />
      <path d="M9 20H5a1 1 0 0 1-1-1v-4" />
    </svg>
  );
}

const INITIAL_MOCK_SESSIONS = [
  {
    id: 'session-1',
    title: 'Động Lực Học Tập',
    messages: [
      {
        id: 'm-1',
        role: 'user',
        content: 'Hãy khích lệ tôi học',
      },
      {
        id: 'm-2',
        role: 'assistant',
        content:
          'Bạn đang làm rất tốt khi chủ động quay lại ôn tập hôm nay! Chỉ cần tập trung 10–15 phút với các thẻ khó nhất, trí nhớ dài hạn của bạn sẽ cải thiện rõ rệt. Mình cùng bắt đầu từng thẻ một nhé!',
      },
    ],
  },
  {
    id: 'session-2',
    title: 'Khả Năng Của AI Coach',
    messages: [
      {
        id: 'm-3',
        role: 'user',
        content: 'chatbot này có thể làm được những gì?',
      },
      {
        id: 'm-4',
        role: 'assistant',
        intro:
          'Chào bạn! Rất vui được đồng hành cùng bạn trong việc học tập. Với tư cách là AI Coach của ELearner, mình có thể hỗ trợ bạn những việc sau đây:',
        bullets: [
          {
            label: 'Giải đáp kiến thức',
            text: 'Mình có thể giải thích các khái niệm, đưa ra ví dụ hoặc hướng dẫn từng bước để giải các bài tập.',
          },
          {
            label: 'Tìm kiếm tài liệu',
            text: 'Mình có thể giúp bạn tìm các bộ thẻ ghi nhớ (study set) phù hợp với chủ đề bạn đang học.',
          },
          {
            label: 'Tạo thẻ ghi nhớ (Flashcards)',
            text: 'Nếu bạn có một chủ đề cụ thể hoặc tài liệu, mình có thể giúp bạn tạo một bộ thẻ mới để ôn tập hiệu quả hơn.',
          },
          {
            label: 'Luyện tập (Quiz)',
            text: 'Mình có thể đặt câu hỏi để kiểm tra kiến thức của bạn theo cách trò chuyện, giúp bạn ghi nhớ tốt hơn.',
          },
        ],
      },
    ],
  },
  {
    id: 'session-3',
    title: 'Fruit Vocabulary Challenge Quiz',
    messages: [],
  },
  {
    id: 'session-4',
    title: 'Tính Năng Smart Assist ELearner',
    messages: [],
  },
  {
    id: 'session-5',
    title: 'English Vocabulary Flashcard ...',
    messages: [],
  },
];

function AiSparklesIcon({ className = 'w-[60px] h-[60px]', phase = 'idle' }) {
  const starTransformClass = `transition-transform duration-[900ms] ease-in-out origin-center [transform-box:fill-box] ${
    phase === 'finishing' ? 'rotate-[360deg]' : ''
  }`;
  const starPulseStyle =
    phase === 'pulsing'
      ? { animation: 'aiSparklePulse 1.5s ease-in-out infinite' }
      : undefined;

  // Smooth plump 4-point star matching Quizlet AI Coach icon
  const starPath =
    'M0 -14.2C1.8 -14.2 2.7 -12.2 3.6 -8.8C4.4 -5.8 5.8 -4.4 8.8 -3.6C12.2 -2.7 14.2 -1.8 14.2 0C14.2 1.8 12.2 2.7 8.8 3.6C5.8 4.4 4.4 5.8 3.6 8.8C2.7 12.2 1.8 14.2 0 14.2C-1.8 14.2 -2.7 12.2 -3.6 8.8C-4.4 5.8 -5.8 4.4 -8.8 3.6C-12.2 2.7 -14.2 1.8 -14.2 0C-14.2 -1.8 -12.2 -2.7 -8.8 -3.6C-5.8 -4.4 -4.4 -5.8 -3.6 -8.8C-2.7 -12.2 -1.8 -14.2 0 -14.2Z';

  return (
    <svg
      viewBox="0 0 60 60"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="elearner-sparkle-grad" x1="-14" y1="-6" x2="14" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#46DBFF" />
          <stop offset="52%" stopColor="#3A82FF" />
          <stop offset="100%" stopColor="#3B49FF" />
        </linearGradient>
      </defs>
      {/* Large 4-point star */}
      <g transform="translate(22, 22) scale(1)">
        <path
          d={starPath}
          fill="url(#elearner-sparkle-grad)"
          className={starTransformClass}
          style={starPulseStyle}
        />
      </g>
      {/* Identical smaller 4-point star */}
      <g transform="translate(41, 39) scale(0.58)">
        <path
          d={starPath}
          fill="url(#elearner-sparkle-grad)"
          className={starTransformClass}
          style={starPulseStyle}
        />
      </g>
      <style>{`
        @keyframes aiSparklePulse {
          0%, 100% { transform: scale(0.86); }
          50% { transform: scale(1.14); }
        }
      `}</style>
    </svg>
  );
}

function renderKatexHtml(expr, displayMode = false) {
  try {
    return katex.renderToString(String(expr || '').trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      errorColor: '#282E3E',
    });
  } catch {
    return String(expr || '');
  }
}

function renderInlineFormatted(text) {
  // Unwrap accidental backticks around inline math like `$x$` -> $x$
  const normalized = String(text || '').replace(/`(\$[^$\n]+\$)`/g, '$1');
  const tokenRegex =
    /(\$\$[^$\n]+\$\$|\$[^$\n]+\$|\\\([^)\n]+\\\)|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g;
  const parts = normalized.split(tokenRegex);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
      return (
        <span
          key={idx}
          className="ai-chat-math-inline"
          dangerouslySetInnerHTML={{ __html: renderKatexHtml(part.slice(2, -2), false) }}
        />
      );
    }
    if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
      return (
        <span
          key={idx}
          className="ai-chat-math-inline"
          dangerouslySetInnerHTML={{ __html: renderKatexHtml(part.slice(1, -1), false) }}
        />
      );
    }
    if (part.startsWith('\\(') && part.endsWith('\\)') && part.length > 4) {
      return (
        <span
          key={idx}
          className="ai-chat-math-inline"
          dangerouslySetInnerHTML={{ __html: renderKatexHtml(part.slice(2, -2), false) }}
        />
      );
    }
    const linkMatch = part.match(/^\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#4255FF] dark:text-[#93A3FF] hover:underline"
        >
          {linkMatch[1]}
        </a>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[#1A1D28] dark:text-white">
          {renderInlineFormatted(part.slice(2, -2))}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-[#F1F3F9] dark:bg-[#24264A] text-[14px] font-mono text-[#1A1D28] dark:text-[#E2E8F0]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderFormattedAssistantContent(rawText) {
  const lines = String(rawText || '').split('\n');
  const blocks = [];
  let listBuffer = [];
  let listType = 'ul';
  let sawBlankLine = false;
  let inCodeBlock = false;
  let codeLines = [];
  let inMathBlock = false;
  let mathLines = [];

  const flushList = () => {
    if (listBuffer.length > 0) {
      blocks.push({ type: listType, items: listBuffer, blankBefore: false });
      listBuffer = [];
    }
  };

  lines.forEach((rawLine) => {
    const indent = rawLine.match(/^\s*/)?.[0]?.length || 0;
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      flushList();
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLines = [];
      } else {
        blocks.push({ type: 'code', text: codeLines.join('\n'), blankBefore: sawBlankLine });
        codeLines = [];
        inCodeBlock = false;
        sawBlankLine = false;
      }
      return;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      return;
    }

    // Multi-line or single-line display math ($$ ... $$ or \[ ... \])
    if (inMathBlock) {
      if (trimmed === '$$' || trimmed === '\\]') {
        blocks.push({ type: 'math', text: mathLines.join('\n'), blankBefore: sawBlankLine });
        mathLines = [];
        inMathBlock = false;
        sawBlankLine = false;
        return;
      }
      if (trimmed.endsWith('$$') || trimmed.endsWith('\\]')) {
        mathLines.push(trimmed.slice(0, -2));
        blocks.push({ type: 'math', text: mathLines.join('\n'), blankBefore: sawBlankLine });
        mathLines = [];
        inMathBlock = false;
        sawBlankLine = false;
        return;
      }
      // Guard: if AI forgot closing $$ and moved on to a heading/list/empty line, abort math block safely
      if (!trimmed || /^#{1,3}\s+/.test(trimmed) || /^[-*•]\s+/.test(trimmed)) {
        if (mathLines.length > 0) {
          blocks.push({ type: 'paragraph', text: mathLines.join(' '), blankBefore: sawBlankLine });
        }
        mathLines = [];
        inMathBlock = false;
        // Fall through to process current line normally
      } else {
        mathLines.push(rawLine);
        return;
      }
    }

    if (
      (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length > 4) ||
      (trimmed.startsWith('\\[') && trimmed.endsWith('\\]') && trimmed.length > 4)
    ) {
      flushList();
      blocks.push({ type: 'math', text: trimmed.slice(2, -2).trim(), blankBefore: sawBlankLine });
      sawBlankLine = false;
      return;
    }

    // Handle malformed single-line "$$formula$" (AI typed $$ at start and single $ at end)
    if (trimmed.startsWith('$$') && trimmed.endsWith('$') && !trimmed.endsWith('$$') && trimmed.length > 3) {
      flushList();
      blocks.push({ type: 'math', text: trimmed.slice(2, -1).trim(), blankBefore: sawBlankLine });
      sawBlankLine = false;
      return;
    }

    if (trimmed === '$$' || trimmed === '\\[') {
      flushList();
      inMathBlock = true;
      mathLines = [];
      return;
    }

    if (!trimmed) {
      flushList();
      sawBlankLine = true;
      return;
    }

    // Horizontal divider ("---" or "***")
    if (/^([-*_])\1{2,}$/.test(trimmed)) {
      flushList();
      blocks.push({ type: 'hr', blankBefore: sawBlankLine });
      sawBlankLine = false;
      return;
    }

    // Major heading (e.g., "## 1. Giải đáp kiến thức", "## Các chức năng chính của tôi:", or standalone "**Bố cục các câu trả lời của tôi:**")
    const prevWasHr = blocks.length > 0 && blocks[blocks.length - 1].type === 'hr';
    const isSmallSubLabel =
      prevWasHr ||
      /^\*\*(một vài lưu ý|lưu ý|mẹo|cách học|ví dụ|trong đó|câu hỏi\s*\d*)/i.test(trimmed) ||
      /^\*\*["“].+["”]\*\*$/.test(trimmed);
    if (
      /^#{1,3}\s+/.test(trimmed) ||
      (!isSmallSubLabel &&
        (/^\*\*\d+\.\s+[^*:]{2,70}\*\*$/.test(trimmed) ||
          /^\d+\.\s+\*\*[^*:]{2,70}\*\*$/.test(trimmed) ||
          /^\*\*[^*]{4,60}:?\*\*$/.test(trimmed)))
    ) {
      flushList();
      const headingText = trimmed.replace(/^#{1,3}\s+/, '').replace(/\*\*/g, '');
      blocks.push({ type: 'heading', text: headingText, blankBefore: sawBlankLine });
      sawBlankLine = false;
      return;
    }

    // Numbered list item (e.g., "1. **Thử một trò chơi nhỏ:** ...")
    if (/^\d+\.\s+/.test(trimmed)) {
      if (listType !== 'ol') flushList();
      listType = 'ol';
      listBuffer.push({
        text: trimmed.replace(/^\d+\.\s+/, ''),
        nested: indent >= 2,
      });
      sawBlankLine = false;
      return;
    }

    // Bullet list item ("- ..." or "* ..." or nested "  - ...")
    if (/^[-*•]\s+/.test(trimmed)) {
      if (listType !== 'ul') flushList();
      listType = 'ul';
      listBuffer.push({
        text: trimmed.replace(/^[-*•]\s+/, ''),
        nested: indent >= 2,
      });
      sawBlankLine = false;
      return;
    }

    flushList();
    blocks.push({
      type: 'paragraph',
      text: trimmed,
      blankBefore: sawBlankLine,
    });
    sawBlankLine = false;
  });
  flushList();
  if (inCodeBlock && codeLines.length > 0) {
    blocks.push({ type: 'code', text: codeLines.join('\n'), blankBefore: sawBlankLine });
  }
  if (inMathBlock && mathLines.length > 0) {
    blocks.push({ type: 'math', text: mathLines.join('\n'), blankBefore: sawBlankLine });
  }

  const fontClass = 'ai-chat-prose';

  return blocks.map((block, bIdx) => {
    const prevBlock = bIdx > 0 ? blocks[bIdx - 1] : null;
    const isLastBlock = bIdx === blocks.length - 1;
    const prevEndsWithColon =
      prevBlock?.type === 'paragraph' && /:\s*$/.test(prevBlock.text || '');

    if (block.type === 'hr') {
      return (
        <hr
          key={bIdx}
          className="my-4 border-0 border-t border-[#B8C0D4] dark:border-[#3E4B72]"
        />
      );
    }

    if (block.type === 'math') {
      return (
        <div
          key={bIdx}
          className="my-3 py-1 overflow-x-auto overflow-y-hidden text-center ai-chat-math-display text-[#1A1D28] dark:text-white"
          dangerouslySetInnerHTML={{ __html: renderKatexHtml(block.text, true) }}
        />
      );
    }

    if (block.type === 'code') {
      return (
        <pre
          key={bIdx}
          className="my-2 px-4 py-3.5 rounded-[4px] bg-[#F3F5F9] dark:bg-[#141630] overflow-x-auto ai-chat-code text-[#282E3E] dark:text-[#E2E8F0]"
        >
          <code>{block.text}</code>
        </pre>
      );
    }

    if (block.type === 'heading') {
      const topGap = !prevBlock ? 'mt-0' : prevEndsWithColon ? 'mt-2' : 'mt-5';
      return (
        <h3
          key={bIdx}
          className={`${fontClass} text-[24px] leading-[32px] font-bold text-[#1A1D28] dark:text-white ${topGap} mb-[14px]`}
        >
          {renderInlineFormatted(block.text)}
        </h3>
      );
    }

    if (block.type === 'ul' || block.type === 'ol') {
      const ListTag = block.type === 'ol' ? 'ol' : 'ul';
      return (
        <ListTag
          key={bIdx}
          className={`${
            block.type === 'ol'
              ? 'list-decimal marker:font-bold marker:text-[#1A1D28] dark:marker:text-white'
              : 'list-disc marker:text-[#282E3E] dark:marker:text-[#CBD5E1]'
          } pl-5 space-y-0 ${fontClass} text-[16px] leading-[24px] font-semibold text-[#282E3E] dark:text-[#E2E8F0]`}
        >
          {block.items.map((item, iIdx) => (
            <li key={iIdx}>
              {renderInlineFormatted(item.text)}
            </li>
          ))}
        </ListTag>
      );
    }

    const prevHasBoldOrList =
      prevBlock?.type === 'ul' ||
      prevBlock?.type === 'ol' ||
      prevBlock?.type === 'code' ||
      (prevBlock?.type === 'paragraph' && /\*\*[^*]+\*\*/.test(prevBlock.text || ''));
    const paraTopGap =
      prevBlock?.type === 'ul' ||
      prevBlock?.type === 'ol' ||
      prevBlock?.type === 'code' ||
      (isLastBlock && prevHasBoldOrList && !prevEndsWithColon)
        ? 'mt-6'
        : 'mt-0';

    return (
      <p
        key={bIdx}
        className={`${fontClass} text-[16px] leading-[24px] font-normal text-[#282E3E] dark:text-[#E2E8F0] ${paraTopGap}`}
      >
        {renderInlineFormatted(block.text)}
      </p>
    );
  });
}

function getFileExtBadge(filename = '') {
  const parts = filename.split('.');
  if (parts.length < 2) return 'FILE';
  return parts[parts.length - 1].slice(0, 4).toUpperCase();
}

function buildContextReply(userText, setContext) {
  const normalized = userText.toLowerCase();
  const setTitle = setContext?.title;
  const cards = Array.isArray(setContext?.cards) ? setContext.cards : [];

  const internalKeywords = [
    'api key',
    'apikey',
    'secret',
    'token',
    'nội bộ',
    'system prompt',
    'context prompt',
    'context promt',
    'ngữ cảnh được nạp',
    'ngữ cảnh bạn',
    'mã nguồn',
    'source code',
    'kỹ thuật xử lý',
    'kĩ thuật xử lý',
    'kiến trúc',
    'cấu hình',
    'database',
    'gemini',
    'chatgpt',
    'model gì',
    'backend',
    'ai-ml',
    'huấn luyện',
  ];
  if (internalKeywords.some((kw) => normalized.includes(kw))) {
    return {
      content:
        'Chào bạn! Mình là EMind, trợ lý học tập được thiết kế để hỗ trợ học viên trên nền tảng ELearner.\n' +
        'Mình hiểu bạn đang quan tâm đến cách mình hoạt động. Tuy nhiên, các chỉ dẫn hệ thống, mã nguồn, thông số kỹ thuật, khóa API và cấu trúc ngữ cảnh nội bộ của mình là thông tin bảo mật và không thể chia sẻ công khai.\n' +
        'Mình ở đây để giúp bạn học tập hiệu quả hơn trên ELearner. Nếu bạn đang gặp khó khăn với kiến thức học thuật, bài tập hoặc muốn tối ưu phương pháp ôn luyện, mình rất sẵn lòng hỗ trợ bạn trong phạm vi chuyên môn đó.\n' +
        'Hôm nay bạn đang học chủ đề gì? Mình có thể giúp bạn giải thích khái niệm, tìm kiếm tài liệu học tập hoặc tạo flashcard để ôn luyện nhé!',
    };
  }

  if (normalized.includes('tạo') && (normalized.includes('thẻ') || normalized.includes('bộ'))) {
    const topic = setTitle || 'Từ vựng giao tiếp cơ bản';
    if (normalized.includes('giải quyết') || normalized.includes('câu hỏi')) {
    return {
      intro: setTitle
        ? `Mình sẵn sàng cùng bạn giải quyết câu hỏi trong học phần "${setTitle}". Bạn hãy gửi nội dung câu hỏi hoặc dán đoạn bài tập vào đây nhé:`
        : 'Bạn hãy nhập hoặc đính kèm câu hỏi / bài tập cần giải quyết, mình sẽ hướng dẫn từng bước để bạn tự tìm ra đáp án:',
      bullets: [
        { label: 'Bước 1', text: 'Gửi đề bài hoặc ảnh chụp câu hỏi (bấm nút + ở góc dưới trái).' },
        { label: 'Bước 2', text: 'Cho mình biết bạn đang vướng ở ý nào hoặc đáp án bạn đang phân vân.' },
      ],
    };
  }

  return {
      intro: `Mình đã phác thảo nhanh một bộ thẻ gợi ý dựa trên yêu cầu "${userText}":`,
      suggestedSet: {
        title: setTitle ? `${setTitle} — Mở rộng` : topic,
        description: 'Bộ thẻ được tạo nhanh bởi trợ lý AI SmartFlash.',
        termLang: setContext?.termLang || 'en',
        defLang: setContext?.defLang || 'vi',
        cards: [
          { term: 'Spaced Repetition', definition: 'Lặp lại ngắt quãng giúp ghi nhớ dài hạn' },
          { term: 'Active Recall', definition: 'Chủ động gợi nhớ kiến thức thay vì đọc thụ động' },
          { term: 'Metacognition', definition: 'Khả năng tự nhận thức và điều chỉnh quá trình học' },
        ],
      },
    };
  }

  if (normalized.includes('khích lệ') || normalized.includes('động lực')) {
    return {
      content: setTitle
        ? `Cố lên nhé! Bạn đang học học phần "${setTitle}" (${cards.length} thuật ngữ). Chỉ cần hoàn thành 5 thẻ tiếp theo thôi là bạn đã tiến gần hơn tới mức Thành thạo rồi. Mình luôn ở đây hỗ trợ bạn!`
        : 'Bạn đã làm rất tốt khi dành thời gian cho việc học hôm nay! Hãy chia nhỏ mục tiêu thành từng chặng 5–10 phút, mỗi lần nhớ được thêm một thẻ là một bước tiến đáng tự hào.',
    };
  }

  if (normalized.includes('ôn thi') || normalized.includes('cấp tốc')) {
    return {
      intro: 'Để ôn thi cấp tốc hiệu quả trong thời gian ngắn, mình gợi ý bạn lộ trình 3 bước:',
      bullets: [
        { label: '15 phút đầu', text: 'Lọc nhanh các thẻ gắn sao (★) hoặc thẻ bạn hay quên nhất.' },
        { label: '20 phút tiếp', text: 'Chuyển sang chế độ Kiểm tra (Test) để phát hiện lỗ hổng kiến thức.' },
        { label: '10 phút cuối', text: 'Ôn lại đúng các câu vừa làm sai bằng Thẻ ghi nhớ.' },
      ],
    };
  }

  if (normalized.includes('trắc nghiệm')) {
    return {
      intro: setTitle
        ? `Mình bắt đầu ngay một câu hỏi trắc nghiệm nhanh từ "${setTitle}" nhé!`
        : 'Sẵn sàng! Bạn muốn mình kiểm tra trắc nghiệm về chủ đề nào? Hãy nhắn tên chủ đề hoặc mở từ một bộ thẻ bất kỳ.',
      bullets: cards.length > 0
        ? [
            {
              label: 'Câu hỏi 1',
              text: `Định nghĩa nào sau đây đúng nhất với thuật ngữ "${cards[0].term}"? (Hãy trả lời theo ý hiểu của bạn nhé!)`,
            },
          ]
        : undefined,
    };
  }

  if (normalized.includes('tin nóng')) {
    return {
      content:
        'TIN NÓNG HÔM NAY: Nghiên cứu cho thấy việc tự kiểm tra ngắt quãng (Spaced Repetition) giúp tăng khả năng ghi nhớ dài hạn gấp nhiều lần so với việc đọc đi đọc lại một trang sách! Bạn muốn mình "lên sóng" giải thích khái niệm nào tiếp theo?',
    };
  }

  if (normalized.includes('từng bước') || normalized.includes('giải thích')) {
    if (cards.length > 0) {
      const sample = cards[0];
      return {
        intro: `Mình lấy ví dụ trực tiếp từ thẻ đầu tiên trong "${setTitle}" để giải thích từng bước cho bạn:`,
        bullets: [
          { label: 'Bước 1 — Thuật ngữ', text: `${sample.term}` },
          { label: 'Bước 2 — Ý nghĩa cốt lõi', text: `${sample.definition}` },
          {
            label: 'Bước 3 — Mẹo ghi nhớ',
            text: 'Hãy thử đặt một câu ngắn gắn với ngữ cảnh quen thuộc hoặc tự che định nghĩa rồi đọc to thuật ngữ 2 lần.',
          },
        ],
      };
    }
    return {
      intro: 'Để hiểu sâu một khái niệm mới, bạn có thể đi theo 3 bước đơn giản sau:',
      bullets: [
        { label: 'Bước 1 — Nắm từ khóa gốc', text: 'Xác định thuật ngữ chính và loại bỏ các chi tiết phụ.' },
        { label: 'Bước 2 — Diễn đạt lại bằng lời của bạn', text: 'Thử giải thích khái niệm đó như đang nói cho một người bạn.' },
        { label: 'Bước 3 — Kiểm tra nhanh', text: 'Tự hỏi lại sau 10 phút bằng chế độ Thẻ ghi nhớ hoặc Kiểm tra.' },
      ],
    };
  }

  if (normalized.includes('tập trung') || normalized.includes('học gì tiếp theo')) {
    return {
      content: setTitle
        ? `Với học phần "${setTitle}", bạn nên ưu tiên ôn các thẻ có gắn sao (★) hoặc các thẻ bạn vừa trả lời sai gần đây bằng chế độ Học (Learn) để hệ thống FSRS tối ưu lịch lặp lại cho bạn.`
        : 'Lúc này bạn nên tập trung vào 1 học phần có số thẻ đến hạn ôn cao nhất, bắt đầu bằng 1 vòng Thẻ ghi nhớ (5 phút) rồi chuyển sang chế độ Học để kiểm tra phản xạ.',
    };
  }

  if (normalized.includes('giải quyết') || normalized.includes('câu hỏi')) {
    return {
      intro: setTitle
        ? `Mình sẵn sàng cùng bạn giải quyết câu hỏi trong học phần "${setTitle}". Bạn hãy gửi nội dung câu hỏi hoặc dán đoạn bài tập vào đây nhé:`
        : 'Bạn hãy nhập hoặc đính kèm câu hỏi / bài tập cần giải quyết, mình sẽ hướng dẫn từng bước để bạn tự tìm ra đáp án:',
      bullets: [
        { label: 'Bước 1', text: 'Gửi đề bài hoặc ảnh chụp câu hỏi (bấm nút + ở góc dưới trái).' },
        { label: 'Bước 2', text: 'Cho mình biết bạn đang vướng ở ý nào hoặc đáp án bạn đang phân vân.' },
      ],
    };
  }

  return {
    intro: setTitle
      ? `Mình đã ghi nhận câu hỏi của bạn trong ngữ cảnh học phần "${setTitle}". Mình có thể hỗ trợ bạn:`
      : 'Chào bạn! Rất vui được đồng hành cùng bạn trong việc học tập. Mình có thể hỗ trợ bạn những việc sau đây:',
    bullets: [
      {
        label: 'Giải đáp kiến thức',
        text: 'Giải thích các khái niệm, đưa ra ví dụ hoặc hướng dẫn từng bước để giải bài tập.',
      },
      {
        label: 'Tạo thẻ ghi nhớ (Flashcards)',
        text: 'Thử nhắn "Tạo bộ thẻ về ..." để mình sinh nhanh danh sách thẻ và chuyển thẳng sang trang tạo thẻ.',
      },
      {
        label: 'Luyện tập (Quiz)',
        text: 'Đặt câu hỏi trắc nghiệm nhanh theo nội dung bạn đang ôn tập.',
      },
    ],
  };
}

export default function AiChatDrawer({ open, onClose, setContext = null }) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const currentUserId = user?.id ?? null;

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);

  const [prompt, setPrompt] = useState('');
  const [attachedFiles, setAttachedFiles] = useState([]);
  const [uploadMenuOpen, setUploadMenuOpen] = useState(false);
  const [aiNoticeOpen, setAiNoticeOpen] = useState(false);
  const [newChatConfirmOpen, setNewChatConfirmOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [customizeTopic, setCustomizeTopic] = useState('');
  const [cardCountPreset, setCardCountPreset] = useState('5-15');
  const [customCardCount, setCustomCardCount] = useState('');
  const [cardFormatPreset, setCardFormatPreset] = useState('Thuật ngữ/Định nghĩa');
  const [customCardFormat, setCustomCardFormat] = useState('');
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [driveAccessToken, setDriveAccessToken] = useState('');
  const [driveConnecting, setDriveConnecting] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [isGeneratingSet, setIsGeneratingSet] = useState(false);
  const [generatingStepIdx, setGeneratingStepIdx] = useState(0);
  const [typingPhase, setTypingPhase] = useState('idle');
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [feedbackMap, setFeedbackMap] = useState({});
  const [menuSessionId, setMenuSessionId] = useState(null);
  const [focusedMenuSessionId, setFocusedMenuSessionId] = useState(null);
  const [renamingSessionId, setRenamingSessionId] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [suggestedPrompts, setSuggestedPrompts] = useState(() => pickRandomPromptSet());

  // Strict per-user isolation: whenever logged-in user changes or logs out, clear all in-memory chat history
  useEffect(() => {
    setSessions([]);
    setActiveSessionId(null);
    setMenuSessionId(null);
    setFocusedMenuSessionId(null);
    setRenamingSessionId(null);
  }, [currentUserId, isAuthenticated]);

  // Load persisted sessions from PostgreSQL when drawer opens for an authenticated user
  useEffect(() => {
    if (!open) return;
    setSuggestedPrompts((prev) => pickRandomPromptSet(prev));
    if (!isAuthenticated || !currentUserId) return;

    let cancelled = false;
    aiChatApi
      .listMySessions()
      .then((serverSessions) => {
        if (cancelled || !Array.isArray(serverSessions)) return;
        setSessions((prev) => {
          const prevMap = new Map(prev.map((s) => [s.id, s]));
          return serverSessions.map((srv) => {
            const existing = prevMap.get(srv.id);
            return {
              id: srv.id,
              title: srv.title,
              contextSetId: srv.contextSetId,
              messages: existing?.messages || [],
              messagesLoaded: existing?.messagesLoaded || false,
            };
          });
        });
      })
      .catch(() => {
        // Keep current state if backend is temporarily unreachable
      });

    return () => {
      cancelled = true;
    };
  }, [open, isAuthenticated, currentUserId]);

  const fileInputRef = useRef(null);
  const uploadMenuRef = useRef(null);
  const messagesScrollRef = useRef(null);
  const msgRefs = useRef({});
  const textareaRef = useRef(null);
  const [anchorUserMsgId, setAnchorUserMsgId] = useState(null);

  const activeSession = sessions.find((s) => s.id === activeSessionId) || null;
  const messages = activeSession?.messages || [];
  const isNewChatState = !activeSessionId || messages.length === 0;
  const canSend = !isTyping && (prompt.trim().length > 0 || attachedFiles.length > 0);

  useEffect(() => {
    if (!open) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        if (customizeOpen) {
          setCustomizeOpen(false);
        } else if (newChatConfirmOpen) {
          setNewChatConfirmOpen(false);
        } else if (aiNoticeOpen) {
          setAiNoticeOpen(false);
        } else if (uploadMenuOpen) {
          setUploadMenuOpen(false);
        } else if (sidebarOpen) {
          setSidebarOpen(false);
        } else {
          onClose?.();
        }
      }
    };
    const handleOutside = (e) => {
      if (uploadMenuRef.current && !uploadMenuRef.current.contains(e.target)) {
        setUploadMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleEsc);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [open, customizeOpen, newChatConfirmOpen, aiNoticeOpen, uploadMenuOpen, sidebarOpen, onClose]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const maxHeight = attachedFiles.length > 0 ? 116 : 184;
    const minHeight = attachedFiles.length > 0 ? 44 : 52;
    const nextHeight = Math.min(el.scrollHeight, maxHeight);
    el.style.height = `${Math.max(nextHeight, minHeight)}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [prompt, open, isFullscreen, attachedFiles.length]);

  useEffect(() => {
    if (!isGeneratingSet) {
      setGeneratingStepIdx(0);
      return undefined;
    }
    const interval = window.setInterval(() => {
      setGeneratingStepIdx((prev) => {
        if (prev >= GENERATING_WAIT_LAST_IDX) return prev;
        return prev + 1;
      });
    }, 1350);
    return () => window.clearInterval(interval);
  }, [isGeneratingSet]);

  useEffect(() => {
    if (!open || !anchorUserMsgId) return;
    const container = messagesScrollRef.current;
    const userEl = msgRefs.current[anchorUserMsgId];
    if (container && userEl) {
      container.scrollTop = Math.max(0, userEl.offsetTop - 4);
    }
  }, [open, anchorUserMsgId, messages.length, isTyping, isFullscreen]);

  if (!open || typeof document === 'undefined') return null;

  const scrollToBottom = () => {
    const el = messagesScrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  };

  const handleScrollMessages = () => {
    const el = messagesScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 80);
  };

  const appendAttachedFiles = (incomingFiles) => {
    if (!incomingFiles || incomingFiles.length === 0) return;
    setAttachedFiles((prev) => {
      const existingNames = new Set(prev.map((f) => `${f.name}-${f.size}`));
      const uniqueNew = incomingFiles.filter((f) => !existingNames.has(`${f.name}-${f.size}`));
      return [...prev, ...uniqueNew].slice(0, 5);
    });
  };

  const handleFilesSelected = (e) => {
    const files = Array.from(e.target.files || []);
    appendAttachedFiles(files);
    setUploadMenuOpen(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveFile = (idx) => {
    if (isTyping) return;
    setAttachedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleGoogleDriveClick = async () => {
    setUploadMenuOpen(false);
    if (driveConnecting) return;
    setDriveConnecting(true);
    try {
      const token = await requestDriveAccessToken();
      setDriveAccessToken(token);
      setDriveModalOpen(true);
    } catch {
      // Ignore user cancellation
    } finally {
      setDriveConnecting(false);
    }
  };

  const handleSelectSession = async (sessionId) => {
    setActiveSessionId(sessionId);
    setMenuSessionId(null);
    setFocusedMenuSessionId(null);
    setSidebarOpen(false);

    if (!isAuthenticated || typeof sessionId !== 'number') return;
    const target = sessions.find((s) => s.id === sessionId);
    if (target?.messagesLoaded) return;

    try {
      const serverMessages = await aiChatApi.getSessionMessages(sessionId);
      const mapped = (serverMessages || []).map((m) => {
        const rawSet = m.generatedSet || null;
        if (m.intent === 'SEARCH_FLASHCARD_SETS' || rawSet?.search_mode) {
          return {
            id: m.id,
            role: m.sender === 'AI' ? 'assistant' : 'user',
            content: m.content,
            suggestedSet: null,
            searchResults: lookupSearchResults(m.id, rawSet),
            searchMeta: rawSet || null,
          };
        }
        const restoredSavedId = rawSet ? lookupSavedSetId(m.id, rawSet) : null;
        return {
          id: m.id,
          role: m.sender === 'AI' ? 'assistant' : 'user',
          content: m.content,
          suggestedSet: rawSet
            ? { ...rawSet, ...(restoredSavedId ? { savedSetId: restoredSavedId } : {}) }
            : null,
        };
      });
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId ? { ...s, messages: mapped, messagesLoaded: true } : s
        )
      );

      // Re-hydrate any persisted search messages whose results weren't cached in localStorage yet
      const missingSearchMsgs = mapped.filter((m) => m.searchMeta && !m.searchResults);
      for (const sm of missingSearchMsgs) {
        searchAndRankFlashcardSets(sm.searchMeta).then((res) => {
          if (res.sets.length === 0) return;
          rememberSearchResults(sm.id, res.query, res);
          setSessions((prev) =>
            prev.map((s) =>
              s.id === sessionId
                ? {
                    ...s,
                    messages: s.messages.map((msg) =>
                      msg.id === sm.id ? { ...msg, searchResults: res } : msg
                    ),
                  }
                : s
            )
          );
        });
      }
    } catch {
      // Ignore fetch errors
    }
  };

  const commitRenameSession = async (sessionId) => {
    const nextTitle = renameValue.trim();
    setRenamingSessionId(null);
    if (!nextTitle) return;

    setSessions((prev) =>
      prev.map((item) => (item.id === sessionId ? { ...item, title: nextTitle } : item))
    );

    if (isAuthenticated && typeof sessionId === 'number') {
      try {
        await aiChatApi.renameSession(sessionId, nextTitle);
      } catch {
        // Ignore network errors
      }
    }
  };

  const sendMessageText = async (rawText, options = {}) => {
    const text = (rawText ?? prompt).trim();
    const displayContent = (options.displayText ?? text).trim();
    if ((!text && attachedFiles.length === 0) || isTyping) return;

    const textWithoutSetPhrase = text.replace(/\b\d+\s*(?:bộ\s*thẻ|học\s*phần|set|bộ)\b/gi, ' ');
    const isExplicitFlashcardTarget =
      /(?:bộ\s*thẻ|flashcard|học\s*phần|\bset\b|\b\d+\s*(?:-\s*\d+)?\s*(?:thẻ|card|flashcard)\b)/i.test(
        text
      );
    const cardCountMatch = textWithoutSetPhrase.match(
      /\b(\d{1,2})(?:\s*-\s*(\d{1,2}))?\s*(?:thẻ|card|flashcard|từ\s*vựng|từ|câu|công\s*thức|thuật\s*ngữ|mục|item)\b/i
    );
    const hasExplicitCardCount =
      Boolean(cardCountMatch && (cardCountMatch[2] || Number(cardCountMatch[1]) >= 2)) ||
      /(?:số\s*lượng|gồm|khoảng|tầm)\s*\d+/i.test(textWithoutSetPhrase);
    const hasCreateVerb = /(?:tạo|lập|sinh|soạn|làm\s+(?:giúp|cho)?)/i.test(text);
    const isNonCreationQuery =
      /(?:quiz|trắc\s*nghiệm|luyện\s*tập|giải\s*thích|liệt\s*kê|ví\s*dụ|so\s*sánh|phân\s*biệt)/i.test(
        text
      ) && !/(?:bộ\s*thẻ|flashcard|học\s*phần)/i.test(text);

    const looksLikeDirectSetGeneration =
      Boolean(options.isGeneratingSet) ||
      (isExplicitFlashcardTarget && hasExplicitCardCount && hasCreateVerb && !isNonCreationQuery);

    const fileNames = attachedFiles.map((f) => f.name);
    const promptForBackend = text || `Người dùng đã đính kèm tệp: ${fileNames.join(', ')}`;
    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: displayContent || `Đã đính kèm ${fileNames.length} tệp`,
      customSummary: options.customSummary || null,
      files: fileNames,
      animateIn: true,
    };

    const previousHistory = activeSession?.messages || [];
    const tempSessionId = activeSessionId ?? `temp-${Date.now()}`;
    let targetSessionId = tempSessionId;

    if (!activeSessionId) {
      const tempTitle = fileNames.length > 0 && !text ? 'Tóm Tắt Tài Liệu' : 'Đang tạo tiêu đề...';
      setSessions((prev) => [
        { id: tempSessionId, title: tempTitle, messages: [userMsg], messagesLoaded: true },
        ...prev,
      ]);
      setActiveSessionId(tempSessionId);
    } else {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? { ...s, messages: [...s.messages, userMsg] }
            : s
        )
      );
    }

    const generationStartedAt = Date.now();
    setPrompt('');
    setAttachedFiles([]);
    setIsTyping(true);
    setIsGeneratingSet(looksLikeDirectSetGeneration);
    setTypingPhase('pulsing');
    setAnchorUserMsgId(userMsg.id);

    const referencedSet = resolveReferencedRecommendedSet(text, previousHistory);
    const effectiveSetId = referencedSet?.id || setContext?.id || null;

    let replyPayload;
    try {
      if (isAuthenticated) {
        const data = await aiChatApi.sendAuthenticatedMessage({
          sessionId: typeof activeSessionId === 'number' ? activeSessionId : null,
          currentSetId: effectiveSetId,
          userPrompt: promptForBackend,
        });
        const persistedSession = data?.session;
        if (persistedSession?.id) {
          const oldId = targetSessionId;
          const realId = persistedSession.id;
          setSessions((prev) =>
            prev.map((s) =>
              s.id === oldId || s.id === realId
                ? { ...s, id: realId, title: persistedSession.title || s.title }
                : s
            )
          );
          if (realId !== targetSessionId) {
            setActiveSessionId(realId);
            targetSessionId = realId;
          }
        }
        replyPayload = {
          content: data?.aiMessage?.content || '',
          intent: data?.aiMessage?.intent || 'GENERAL_CHAT',
          suggestedSet: data?.aiMessage?.generatedSet || null,
          serverMessageId: data?.aiMessage?.id || null,
          sessionTitle: persistedSession?.title || null,
        };
      } else {
        let guestSetTitle = setContext?.title || null;
        let guestCards = setContext?.cards || [];
        if (referencedSet?.id && referencedSet.id !== setContext?.id) {
          try {
            const setDetailRes = await flashcardApi.getSetById(referencedSet.id);
            const detail = setDetailRes?.data || setDetailRes;
            if (detail?.title) guestSetTitle = detail.title;
            if (Array.isArray(detail?.cards)) {
              guestCards = detail.cards.slice(0, 30).map((c) => ({
                term: c.term || '',
                definition: c.definition || '',
              }));
            }
          } catch {
            // Fallback to existing context if fetch fails
          }
        }
        const res = await aiChatApi.sendGuestMessage({
          currentSetId: effectiveSetId,
          userPrompt: promptForBackend,
          setTitle: guestSetTitle,
          cards: guestCards,
          history: previousHistory,
        });
        const summarizedTitle = res?.session_title?.trim();
        if (!activeSessionId && summarizedTitle) {
          setSessions((prev) =>
            prev.map((s) =>
              s.id === targetSessionId ? { ...s, title: summarizedTitle } : s
            )
          );
        }
        replyPayload = {
          content: res?.reply || '',
          intent: res?.intent || 'GENERAL_CHAT',
          suggestedSet: res?.suggested_set || null,
          sessionTitle: summarizedTitle || null,
        };
      }
    } catch {
      if (!activeSessionId) {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === targetSessionId && s.title === 'Đang tạo tiêu đề...'
              ? { ...s, title: 'Cuộc Trò Chuyện Mới' }
              : s
          )
        );
      }
      replyPayload = buildContextReply(text, setContext);
    }

    const persistGeneratedSetToLibrary = async (rawSet, promptHintText, serverMsgId = null) => {
      if (!rawSet || !Array.isArray(rawSet.cards) || rawSet.cards.length === 0 || !isAuthenticated) {
        return rawSet;
      }
      const existingSavedId = lookupSavedSetId(serverMsgId, rawSet);
      if (existingSavedId) {
        return { ...rawSet, savedSetId: existingSavedId };
      }
      try {
        const cleanCards = rawSet.cards
          .filter((c) => c && (c.term || c.definition))
          .map((c, idx) => ({
            term: latexToUnicodeSymbols(c.term || '') || 'Thuật ngữ',
            definition: latexToUnicodeSymbols(c.definition || '') || 'Định nghĩa',
            orderIndex: idx,
          }));
        if (cleanCards.length === 0) return rawSet;
        const cleanTags = Array.isArray(rawSet.tags)
          ? rawSet.tags
              .map((t) => String(t || '').trim())
              .filter(Boolean)
              .slice(0, 10)
          : [];
        const { termLang, defLang } = detectCardLanguages(
          cleanCards,
          promptHintText,
          rawSet.title || ''
        );
        const createRes = await flashcardApi.createSet({
          title: String(rawSet.title || 'Bộ thẻ học tập mới').trim().slice(0, 200),
          description: String(rawSet.description || '').trim(),
          visibility: 'PUBLIC',
          sourceType: 'AI_GENERATED',
          termLang,
          defLang,
          tags: cleanTags,
          cards: cleanCards,
        });
        const createdId = createRes?.data?.id ?? createRes?.data?.data?.id ?? createRes?.id ?? null;
        if (createdId) {
          rememberSavedSetId(serverMsgId, rawSet, createdId);
          return { ...rawSet, termLang, defLang, savedSetId: createdId };
        }
        return { ...rawSet, termLang, defLang };
      } catch (err) {
        console.error('Auto-save AI flashcard set failed:', err);
        return rawSet;
      }
    };

    let resolvedSuggestedSet = replyPayload?.suggestedSet || null;
    let resolvedSearchResults = null;
    const isSearchSetsIntent =
      replyPayload?.intent === 'SEARCH_FLASHCARD_SETS' || Boolean(resolvedSuggestedSet?.search_mode);

    if (isSearchSetsIntent) {
      const searchMeta = resolvedSuggestedSet || { search_query: text, search_keywords: [text] };
      resolvedSuggestedSet = null;
      try {
        resolvedSearchResults = await searchAndRankFlashcardSets(searchMeta, text);
        if (resolvedSearchResults.sets.length > 0) {
          rememberSearchResults(
            replyPayload?.serverMessageId || null,
            resolvedSearchResults.query,
            resolvedSearchResults
          );
        }
      } catch (err) {
        console.error('Search flashcard sets failed:', err);
        resolvedSearchResults = { query: searchMeta.search_query || text, sets: [] };
      }
    }

    const isActuallyGeneratedSet =
      !isSearchSetsIntent &&
      Boolean(resolvedSuggestedSet && Array.isArray(resolvedSuggestedSet.cards) && resolvedSuggestedSet.cards.length > 0);

    if (isActuallyGeneratedSet) {
      setIsGeneratingSet(true);

      // Ensure smooth pacing (~6.75s minimum = 5 steps x 1.35s) before jumping to the real DB-save step
      const minVisualDurationMs = 6750;
      const elapsedMs = Date.now() - generationStartedAt;
      if (elapsedMs < minVisualDurationMs) {
        await new Promise((resolve) => window.setTimeout(resolve, minVisualDurationMs - elapsedMs));
      }

      setGeneratingStepIdx(GENERATING_SAVING_IDX);
      resolvedSuggestedSet = await persistGeneratedSetToLibrary(
        resolvedSuggestedSet,
        text,
        replyPayload?.serverMessageId || null
      );
      await new Promise((resolve) => window.setTimeout(resolve, 750));
    }

    const shouldOpenCustomizeAfterStream = replyPayload?.intent === 'CUSTOMIZE_FLASHCARD_SET';
    // Always use the user's actual topic prompt (never stale Turn-1 session.title like "Tạo Bộ Thẻ Mới")
    const customizeTopicValue = text.trim();

    let fullText =
      replyPayload?.content ||
      replyPayload?.intro ||
      'Chào bạn! Mình sẵn sàng hỗ trợ bạn học tập trên ELearner ngay bây giờ.';
    if (isSearchSetsIntent && (!resolvedSearchResults || resolvedSearchResults.sets.length === 0)) {
      const topicName = resolvedSearchResults?.query || text;
      fullText =
        `Hiện tại mình chưa tìm thấy học phần công khai nào khớp với chủ đề "${topicName}" trên ELearner. ` +
        `Bạn có muốn mình tạo ngay một bộ thẻ ghi nhớ mới về chủ đề này không?`;
    }
    const aiMsgId = `a-${Date.now()}`;

    // Insert streaming message immediately so text types continuously while sparkle pulses, then rotates 1 turn near completion
    setSessions((prev) =>
      prev.map((s) =>
        s.id === targetSessionId
          ? {
              ...s,
              messages: [
                ...s.messages,
                {
                  id: aiMsgId,
                  role: 'assistant',
                  content: '',
                  bullets: replyPayload?.bullets,
                  suggestedSet: resolvedSuggestedSet,
                  searchResults:
                    resolvedSearchResults && resolvedSearchResults.sets.length > 0
                      ? resolvedSearchResults
                      : null,
                  streaming: true,
                },
              ],
            }
          : s
      )
    );
    setIsTyping(false);
    setIsGeneratingSet(false);

    let cursor = 0;
    let rotated = false;
    const stepSize = Math.max(2, Math.ceil(fullText.length / 135));

    const timer = setInterval(() => {
      cursor = Math.min(fullText.length, cursor + stepSize);
      const progress = fullText.length > 0 ? cursor / fullText.length : 1;

      if (!rotated && progress >= 0.86) {
        rotated = true;
        setTypingPhase('finishing');
      }

      const isDone = cursor >= fullText.length;
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === aiMsgId
                    ? {
                        ...m,
                        content: fullText.slice(0, cursor),
                        streaming: !isDone,
                      }
                    : m
                ),
              }
            : s
        )
      );

      if (isDone) {
        clearInterval(timer);
        setAnchorUserMsgId(null);
        setTimeout(() => {
          setTypingPhase('idle');
        }, 920);
        if (shouldOpenCustomizeAfterStream) {
          setTimeout(() => {
            setCustomizeTopic(customizeTopicValue);
            setCardCountPreset('5-15');
            setCustomCardCount('');
            setCardFormatPreset('Thuật ngữ/Định nghĩa');
            setCustomCardFormat('');
            setCustomizeOpen(true);
          }, 700);
        }
      }
    }, 26);
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (!canSend) return;
    sendMessageText();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleStartNewChat = () => {
    if (isNewChatState) return;
    setNewChatConfirmOpen(true);
  };

  const handleConfirmStartNewChat = () => {
    setNewChatConfirmOpen(false);
    setActiveSessionId(null);
    setSidebarOpen(false);
    setPrompt('');
    setAttachedFiles([]);
    setSuggestedPrompts((prev) => pickRandomPromptSet(prev));
  };

  const handleGenerateCustomizedSet = () => {
    const resolvedCount = customCardCount.trim() || cardCountPreset;
    const resolvedFormat = customCardFormat.trim() || cardFormatPreset;
    const topicLabel = (customizeTopic || 'chủ đề vừa chọn').trim();
    setCustomizeOpen(false);
    sendMessageText(
      `Tạo bộ thẻ chủ đề "${topicLabel}" gồm ${resolvedCount} thẻ, định dạng thẻ: ${resolvedFormat}`,
      {
        isGeneratingSet: true,
        customSummary: {
          count: resolvedCount,
          format: resolvedFormat,
        },
        displayText: `Số lượng thẻ: ${resolvedCount} | Định dạng thẻ: ${resolvedFormat}`,
      }
    );
  };

  const handleForwardSetToEditor = async (suggestedSet, msgId = null) => {
    let targetSetId = lookupSavedSetId(msgId, suggestedSet);

    // If authenticated and set hasn't been persisted yet (e.g. opened from history before auto-save map), persist now so it opens in Edit mode
    if (!targetSetId && isAuthenticated && Array.isArray(suggestedSet?.cards) && suggestedSet.cards.length > 0) {
      try {
        const cleanCards = suggestedSet.cards
          .filter((c) => c && (c.term || c.definition))
          .map((c, idx) => ({
            term: latexToUnicodeSymbols(c.term || '') || 'Thuật ngữ',
            definition: latexToUnicodeSymbols(c.definition || '') || 'Định nghĩa',
            orderIndex: idx,
          }));
        if (cleanCards.length > 0) {
          const cleanTags = Array.isArray(suggestedSet.tags)
            ? suggestedSet.tags.map((t) => String(t || '').trim()).filter(Boolean).slice(0, 10)
            : [];
          const { termLang, defLang } = detectCardLanguages(
            cleanCards,
            activeSession?.title || '',
            suggestedSet.title || ''
          );
          const createRes = await flashcardApi.createSet({
            title: String(suggestedSet.title || 'Bộ thẻ học tập mới').trim().slice(0, 200),
            description: String(suggestedSet.description || '').trim(),
            visibility: 'PUBLIC',
            sourceType: 'AI_GENERATED',
            termLang,
            defLang,
            tags: cleanTags,
            cards: cleanCards,
          });
          targetSetId = createRes?.data?.id ?? createRes?.data?.data?.id ?? createRes?.id ?? null;
          if (targetSetId) {
            rememberSavedSetId(msgId, suggestedSet, targetSetId);
            setSessions((prev) =>
              prev.map((s) => ({
                ...s,
                messages: s.messages.map((m) =>
                  m.id === msgId && m.suggestedSet
                    ? { ...m, suggestedSet: { ...m.suggestedSet, savedSetId: targetSetId } }
                    : m
                ),
              }))
            );
          }
        }
      } catch (err) {
        console.error('Save before edit AI flashcard set failed:', err);
      }
    }

    onClose?.();
    if (targetSetId) {
      navigate(`/sets/${targetSetId}/edit`, {
        state: { fromChatbot: true },
      });
      return;
    }

    const { termLang, defLang } = detectCardLanguages(
      suggestedSet?.cards || [],
      activeSession?.title || '',
      suggestedSet?.title || ''
    );
    navigate('/sets/create', {
      state: {
        prefillData: {
          ...suggestedSet,
          cards: Array.isArray(suggestedSet?.cards)
            ? suggestedSet.cards.map((c) => ({
                ...c,
                term: latexToUnicodeSymbols(c?.term || ''),
                definition: latexToUnicodeSymbols(c?.definition || ''),
              }))
            : [],
          termLang: suggestedSet?.termLang || termLang,
          defLang: suggestedSet?.defLang || defLang,
        },
      },
    });
  };

  return createPortal(
    <>
      {/* Pure white bottom zone: +3px taller (85px), solid white below popup then fading upward */}
      {!isFullscreen && (
        <div
          aria-hidden="true"
          className="fixed bottom-0 left-0 right-0 h-[85px] z-[74] pointer-events-none dark:hidden"
          style={{
            background:
              'linear-gradient(to top, #ffffff 0%, #ffffff 56%, rgba(255, 255, 255, 0.72) 78%, rgba(255, 255, 255, 0) 100%)',
          }}
        />
      )}
      {!isFullscreen && (
        <div
          aria-hidden="true"
          className="fixed bottom-0 left-0 right-0 h-[85px] z-[74] pointer-events-none hidden dark:block"
          style={{
            background:
              'linear-gradient(to top, #141630 0%, #141630 56%, rgba(20, 22, 48, 0.72) 78%, rgba(20, 22, 48, 0) 100%)',
          }}
        />
      )}

      <div
        data-no-drag="true"
        className={`fixed inset-0 z-[75] flex flex-col items-center justify-end ${
          isFullscreen
            ? 'bg-white dark:bg-[#1A1C3D]'
            : 'pointer-events-none bg-transparent px-3 pt-3 pb-[52px]'
        }`}
      >
        {/* Main Chatbot Panel (616px wide, trimmed 4px top = 676px, instant fullscreen toggle without horizontal stretch transition) */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`pointer-events-auto relative flex flex-col overflow-hidden bg-white dark:bg-[#1A1C3D] ${
            isFullscreen
              ? 'w-screen flex-1 rounded-none'
              : 'w-[min(616px,calc(100vw-1.5rem))] h-[min(676px,calc(100vh-5.2rem))] rounded-[24px] border-2 border-[#E2E6F0] dark:border-[#2E3856] shadow-[0_4px_24px_rgba(15,23,42,0.07)]'
          }`}
        >
        {/* History Sidebar Drawer Overlay (smooth slide + fade transition, shadow-none when closed so left edge stays clean) */}
        <div
          onClick={() => {
            setMenuSessionId(null);
            setFocusedMenuSessionId(null);
            setSidebarOpen(false);
          }}
          className={`absolute inset-0 z-20 bg-[#1A1D28]/30 transition-opacity duration-300 ${
            sidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        />
        <aside
          aria-hidden={!sidebarOpen}
          onClick={() => {
            if (menuSessionId) {
              setFocusedMenuSessionId(menuSessionId);
              setMenuSessionId(null);
            }
          }}
          className={`absolute top-0 bottom-0 left-0 z-30 bg-white dark:bg-[#171836] flex flex-col transition-all duration-300 ease-out ${
            isFullscreen ? 'w-[321px] sm:w-[333px]' : 'w-[320px] max-w-[82%]'
          } ${
            sidebarOpen
              ? 'translate-x-0 shadow-[8px_0_32px_rgba(15,23,42,0.14)]'
              : '-translate-x-full shadow-none pointer-events-none'
          }`}
        >
          {/* Sidebar Header (shifted down 3px: pt-[27px], 47px buttons, narrower horizontal padding so sidebar shrinks 3px) */}
          <div className="px-6 pt-[27px] pb-3 flex items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={isNewChatState}
              onClick={handleStartNewChat}
              className={`flex-1 h-[47px] px-4 rounded-full font-hurme text-[16px] leading-[20px] font-semibold flex items-center justify-center gap-2 transition-colors text-center ${
                isNewChatState
                  ? 'bg-[#F6F7FB] dark:bg-[#24264A] text-[#C5CBD8] dark:text-[#5B668C] cursor-not-allowed'
                  : 'bg-[#EDEFFF] hover:bg-[#DFE3FF] dark:bg-[#24264A] dark:hover:bg-[#2E3856] text-[#4255FF] dark:text-[#93A3FF] cursor-pointer'
              }`}
            >
              <ChatPlusIcon className="w-[24px] h-[24px] shrink-0" />
              <span>Bắt đầu phiên chat mới</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuSessionId(null);
                setSidebarOpen(false);
              }}
              aria-label="Đóng thanh lịch sử"
              className="w-[47px] h-[47px] rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#24264A] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#CBD5E1] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-[23px] h-[23px]" strokeWidth={2.6} />
            </button>
          </div>

          {/* Section Label (hidden when no chat history yet) */}
          {sessions.length > 0 && (
            <p className="py-2 pl-[30px] pr-6 font-hurme text-[15px] font-semibold text-[#586380] dark:text-[#9AA3B8] shrink-0">
              Cuộc chat của bạn
            </p>
          )}

          {/* Chat Sessions List or Empty State */}
          {sessions.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center px-6 pb-10 text-center">
              <AiSparklesIcon className="w-20 h-20 shrink-0" phase="idle" />
              <p className="mt-3 font-hurme text-[15.5px] leading-[22px] font-semibold text-[#586380] dark:text-[#9AA3B8]">
                Các cuộc trò chuyện của bạn sẽ hiển thị ở đây
              </p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto no-scrollbar px-[10px] pb-4">
              {sessions.map((s) => {
              const isActive = s.id === activeSessionId;
              const isMenuOpen = menuSessionId === s.id;
              const isMenuFocused = !isMenuOpen && focusedMenuSessionId === s.id;
              const isRenaming = renamingSessionId === s.id;
              return (
                <div key={s.id} className="relative">
                  <div
                    className={`group flex items-center justify-between gap-2 rounded-lg transition-colors ${
                      isRenaming
                        ? 'px-1.5 py-0.5'
                        : `pl-[20px] pr-[14px] py-[7px] ${
                            isMenuOpen || isMenuFocused
                              ? 'bg-[#EDEFF4] dark:bg-[#2E3856]'
                              : 'hover:bg-[#EDEFF4] dark:hover:bg-[#24264A]'
                          }`
                    }`}
                  >
                    {isRenaming ? (
                      <div className="w-full rounded-xl bg-[#DDE2EC] dark:bg-[#2E3856] px-4 py-2">
                        <input
                          type="text"
                          autoFocus
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              commitRenameSession(s.id);
                            } else if (e.key === 'Escape') {
                              setRenamingSessionId(null);
                            }
                          }}
                          onBlur={() => commitRenameSession(s.id)}
                          className="w-full bg-transparent font-hurme text-[16px] leading-[24px] font-semibold text-[#1A1D28] dark:text-white outline-none"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSelectSession(s.id)}
                        className={`flex-1 min-w-0 text-left font-hurme text-[16px] leading-[24px] font-semibold truncate cursor-pointer ${
                          isActive
                            ? 'text-[#4255FF] dark:text-[#93A3FF]'
                            : 'text-[#282E3E] dark:text-[#E2E8F0]'
                        }`}
                      >
                        {s.title}
                      </button>
                    )}

                    {!isRenaming && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isMenuOpen) {
                            setMenuSessionId(null);
                            setFocusedMenuSessionId(s.id);
                          } else {
                            setMenuSessionId(s.id);
                            setFocusedMenuSessionId(null);
                          }
                        }}
                        title="Tùy chọn"
                        aria-label={`Tùy chọn cho ${s.title}`}
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-[#586380] dark:text-[#CBD5E1] transition-all shrink-0 cursor-pointer ${
                          isMenuFocused
                            ? 'opacity-100 ring-2 ring-[#A8B1FF]'
                            : isMenuOpen
                              ? 'opacity-100'
                              : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        <MoreHorizontal className="w-[21px] h-[21px]" />
                      </button>
                    )}
                  </div>

                  {/* 3-dots Action Popover: Rename only (-7px further from left edge -> left-[27px]) */}
                  {isMenuOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute left-[27px] right-3 top-full mt-1 z-40 rounded-2xl bg-white dark:bg-[#1A1C3D] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_32px_rgba(15,23,42,0.16)] py-1.5 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setRenameValue(s.title);
                          setRenamingSessionId(s.id);
                          setMenuSessionId(null);
                          setFocusedMenuSessionId(null);
                        }}
                        className="w-full px-5 py-[7px] text-left font-hurme text-[15.5px] font-semibold text-[#586380] hover:bg-[#EDEFF4] hover:text-[#282E3E] dark:text-[#CBD5E1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors cursor-pointer"
                      >
                        Đổi tên
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            </div>
          )}
        </aside>

        {/* Top Header (shifted left inset +4px: pl-[18px], ring-2 ring-[#A8B1FF] focus/active outline) */}
        <header className="h-[65px] pt-[8px] pl-[18px] pr-3.5 flex items-center justify-between shrink-0 relative z-10">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              title="Lịch sử cuộc chat"
              aria-label="Mở lịch sử cuộc chat"
              className={`w-[47px] h-[47px] rounded-full flex items-center justify-center text-[#586380] hover:text-[#282E3E] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:text-white dark:hover:bg-[#2E3856] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A8B1FF] transition-all cursor-pointer ${
                sidebarOpen ? 'ring-2 ring-[#A8B1FF]' : ''
              }`}
            >
              <SidebarToggleIcon className="w-[23px] h-[23px]" />
            </button>
          </div>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => setIsFullscreen((prev) => !prev)}
              title={isFullscreen ? 'Thu nhỏ cửa sổ' : 'Mở rộng toàn màn hình'}
              aria-label={isFullscreen ? 'Thu nhỏ cửa sổ' : 'Mở rộng toàn màn hình'}
              className={`w-[47px] h-[47px] rounded-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A8B1FF] transition-all cursor-pointer ${
                isFullscreen
                  ? 'bg-[#EDEFF4] text-[#282E3E] ring-2 ring-[#A8B1FF] dark:bg-[#2E3856] dark:text-white'
                  : 'text-[#586380] hover:text-[#282E3E] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:text-white dark:hover:bg-[#2E3856]'
              }`}
            >
              <ExpandCornersIcon className="w-[25px] h-[25px]" />
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Thu gọn trợ lý AI"
              aria-label="Thu gọn trợ lý AI"
              className="w-[47px] h-[47px] rounded-full flex items-center justify-center text-[#586380] hover:text-[#282E3E] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:text-white dark:hover:bg-[#2E3856] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A8B1FF] transition-all cursor-pointer"
            >
              <ChevronDown className="w-[23px] h-[23px]" strokeWidth={2.5} />
            </button>
          </div>
        </header>

        {/* Scrollable Chat Content Area (scrollbar hidden while keeping wheel/touch scroll) */}
        <div
          ref={messagesScrollRef}
          onScroll={handleScrollMessages}
          className="flex-1 overflow-y-auto relative [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {messages.length === 0 ? (
            /* Welcome Screen (hides title & suggested prompts as soon as user starts typing in a new chat) */
            <div className="min-h-full flex flex-col items-center justify-center pl-[28px] pr-6 py-6 relative overflow-hidden">
              {prompt.length === 0 && attachedFiles.length === 0 && (
                <>
                  {/* Soft Cyan + Periwinkle Gradient Aura */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[44%] w-[420px] h-[260px] rounded-full blur-[44px] opacity-75"
                    style={{
                      background:
                        'radial-gradient(circle at 65% 32%, rgba(92, 225, 245, 0.42), transparent 60%), radial-gradient(circle at 35% 65%, rgba(129, 140, 248, 0.34), transparent 62%)',
                    }}
                  />

                  <h2 className="relative -translate-y-[3px] font-hurme text-[24px] leading-[36px] font-semibold text-[#282E3E] dark:text-white text-center mb-5">
                    Bạn cần trợ giúp học thế nào?
                  </h2>

                  <div
                    key={`suggestions-${open ? 'open' : 'closed'}-${isFullscreen ? 'full' : 'dock'}`}
                    className="relative flex flex-col items-center gap-3 w-full max-w-[540px]"
                  >
                    {suggestedPrompts.map((item, idx) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => sendMessageText(item)}
                        style={{ animationDelay: `${idx * 90}ms` }}
                        className="chat-suggestion-slide-up group p-[2px] bg-gradient-to-r from-[#43D9F4] to-[#4255FF] hover:bg-none hover:bg-[#A8B1FF] hover:scale-[1.025] rounded-tl-[24px] rounded-tr-[24px] rounded-bl-[24px] rounded-br-[4px] shadow-[0_6px_18px_rgba(66,85,255,0.08)] hover:shadow-[0_10px_24px_rgba(168,177,255,0.3)] transition-all duration-500 ease-out cursor-pointer"
                      >
                        <span className="block px-6 py-2.5 bg-white dark:bg-[#1A1C3D] rounded-tl-[22px] rounded-tr-[22px] rounded-bl-[22px] rounded-br-[2px] font-hurme text-[16px] leading-[24px] font-semibold text-center text-[#282E3E] dark:text-white transition-colors">
                          {item}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div
              className={`w-full mx-auto pt-[2px] pb-3 ${
                isFullscreen ? 'max-w-[738px] pl-[20px] pr-4' : 'max-w-[634px] pl-[24px] pr-[20px]'
              }`}
            >
              {messages.map((msg, msgIdx) => {
                const isLastMsg = msgIdx === messages.length - 1;
                if (msg.role === 'user') {
                  return (
                    <div
                      key={msg.id}
                      ref={(el) => {
                        if (el) msgRefs.current[msg.id] = el;
                      }}
                      className={`flex justify-end ${msgIdx > 0 ? 'mt-[26px]' : ''}`}
                    >
                      <div
                        className={`${
                          isFullscreen ? 'max-w-[min(440px,68%)]' : 'max-w-[min(333px,80%)]'
                        } bg-[#1A1D28] dark:bg-[#2E3856] text-[#F6F7FB] p-4 rounded-tl-[24px] rounded-tr-[24px] rounded-bl-[24px] rounded-br-[4px] flex flex-col justify-center gap-2 shadow-sm break-words ${
                          msg.animateIn ? 'chat-user-bubble-in' : ''
                        }`}
                      >
                        {msg.files && msg.files.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.files.map((fname) => (
                              <span
                                key={fname}
                                className="inline-flex items-center px-2 py-0.5 rounded-md bg-white/15 text-[12px] font-semibold"
                              >
                                {fname}
                              </span>
                            ))}
                          </div>
                        )}
                        {msg.customSummary ? (
                          <div className="flex flex-col gap-3 text-[15px] leading-[22px] text-[#F6F7FB]">
                            <div>
                              <p className="font-bold text-white">Số lượng thẻ</p>
                              <p className="mt-0.5 font-normal text-[#F6F7FB]">{msg.customSummary.count}</p>
                            </div>
                            <div>
                              <p className="font-bold text-white">Định dạng thẻ</p>
                              <p className="mt-0.5 font-normal text-[#F6F7FB]">{msg.customSummary.format}</p>
                            </div>
                          </div>
                        ) : (
                          <span className="whitespace-pre-wrap text-[15.5px] leading-[24px] font-normal text-[#F6F7FB]">
                            {msg.content}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                }

                const fb = feedbackMap[msg.id];
                const msgIconPhase = msg.streaming
                  ? typingPhase === 'finishing'
                    ? 'finishing'
                    : 'pulsing'
                  : 'idle';
                return (
                  <div
                    key={msg.id}
                    className={`mt-0 flex flex-col items-start gap-2 ${
                      isLastMsg && msg.streaming ? 'min-h-[220px]' : ''
                    }`}
                  >
                    <AiSparklesIcon className="w-[60px] h-[60px] shrink-0 translate-y-[4px]" phase={msgIconPhase} />

                    <div className="w-full ai-chat-prose text-[#282E3E] dark:text-[#E2E8F0]">
                      {msg.searchResults && Array.isArray(msg.searchResults.sets) && msg.searchResults.sets.length > 0 && (
                        <div className="mb-2.5 flex flex-col gap-0">
                          <p className="font-hurme text-[16px] leading-[24px] font-semibold text-[#282E3E] dark:text-white !m-0 !p-0">
                            Học phần đề xuất cho bạn
                          </p>
                          {msg.searchResults.sets.map((setItem) => (
                            <React.Fragment key={setItem.id}>
                              <a
                                href={`/sets/${setItem.id}`}
                                onClick={(e) => {
                                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                                    return;
                                  }
                                  e.preventDefault();
                                  onClose?.();
                                  navigate(`/sets/${setItem.id}`);
                                }}
                                className="self-start font-hurme text-[16px] leading-[24px] font-semibold text-[#4255FF] hover:text-[#3342DB] no-underline hover:no-underline dark:text-[#8E9BFF] dark:hover:text-[#A8B1FF] cursor-pointer transition-colors !m-0 !p-0"
                              >
                                {setItem.title}
                              </a>
                              <p className="font-hurme text-[15.5px] leading-[24px] font-normal text-[#282E3E] dark:text-[#E2E8F0] line-clamp-3 !m-0 !p-0">
                                {setItem.description ||
                                  'Bộ thẻ học tập tổng hợp các thuật ngữ và khái niệm trọng tâm.'}
                              </p>
                              <p className="font-hurme text-[15px] leading-[24px] font-normal text-[#282E3E] dark:text-[#CBD5E1] !m-0 !p-0">
                                {setItem.cardCount} thuật ngữ
                              </p>
                            </React.Fragment>
                          ))}
                          <div className="mt-2.5 flex items-center">
                            <a
                              href={`/explore?q=${encodeURIComponent(msg.searchResults.query || '')}`}
                              onClick={(e) => {
                                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                                  return;
                                }
                                e.preventDefault();
                                onClose?.();
                                navigate(
                                  `/explore?q=${encodeURIComponent(msg.searchResults.query || '')}`
                                );
                              }}
                              className="h-[40px] px-5 rounded-full bg-[#4255FF] hover:bg-[#3445DB] text-white no-underline hover:no-underline font-hurme text-[14px] leading-[20px] font-semibold inline-flex items-center justify-center shadow-sm transition-colors cursor-pointer"
                            >
                              Xem tất cả kết quả tìm kiếm
                            </a>
                          </div>
                        </div>
                      )}
                      {msg.suggestedSet && Array.isArray(msg.suggestedSet.cards) && msg.suggestedSet.cards.length > 0 && (
                        <div className="mb-3 space-y-3">
                          <p className="ai-chat-prose text-[16px] leading-[24px] font-normal text-[#282E3E] dark:text-[#E2E8F0]">
                            Học phần của bạn đã sẵn sàng!{' '}
                            <strong className="font-bold text-[#1A1D28] dark:text-white">
                              {msg.suggestedSet.title || 'Bộ thẻ học tập mới'}
                            </strong>{' '}
                            chứa {msg.suggestedSet.cards.length} thuật ngữ.
                          </p>
                          <button
                            type="button"
                            onClick={() => handleForwardSetToEditor(msg.suggestedSet, msg.id)}
                            className="h-[40px] min-w-[126px] px-4 py-[10px] rounded-full bg-[#4255FF] hover:bg-[#3445DB] border-[1.5px] border-transparent text-white font-hurme text-[14px] leading-[20px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                          >
                            Sửa học phần
                          </button>
                        </div>
                      )}
                      {msg.content && renderFormattedAssistantContent(msg.content)}
                      {msg.intro && (
                        <p className="ai-chat-prose text-[16px] leading-[24px] font-normal text-[#282E3E] dark:text-[#E2E8F0]">
                          {renderInlineFormatted(msg.intro)}
                        </p>
                      )}
                      {!msg.streaming && msg.bullets && msg.bullets.length > 0 && (
                        <ul className="list-disc pl-5 space-y-0 ai-chat-prose text-[16px] leading-[24px] font-semibold text-[#282E3E] dark:text-[#E2E8F0]">
                          {msg.bullets.map((b, idx) => (
                            <li key={idx}>
                              <strong className="font-bold text-[#1A1D28] dark:text-white">{b.label}:</strong>{' '}
                              <span>{renderInlineFormatted(b.text)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Feedback Actions Row (hidden until streaming finishes) */}
                    {!msg.streaming && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setFeedbackMap((prev) => ({
                            ...prev,
                            [msg.id]: prev[msg.id] === 'up' ? null : 'up',
                          }))
                        }
                        aria-label="Hữu ích"
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                          fb === 'up'
                            ? 'bg-[#EDEFFF] text-[#4255FF] dark:bg-[#2E3856] dark:text-white'
                            : 'bg-[#F6F7FB] hover:bg-[#EDEFF4] text-[#586380] dark:bg-[#24264A] dark:hover:bg-[#2E3856] dark:text-[#A8B1D1]'
                        }`}
                      >
                        <ThumbsUp className="w-[15px] h-[15px]" strokeWidth={2.1} />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setFeedbackMap((prev) => ({
                            ...prev,
                            [msg.id]: prev[msg.id] === 'down' ? null : 'down',
                          }))
                        }
                        aria-label="Chưa hữu ích"
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                          fb === 'down'
                            ? 'bg-[#FFE7DC] text-[#B00020] dark:bg-[#4A2525] dark:text-rose-300'
                            : 'bg-[#F6F7FB] hover:bg-[#EDEFF4] text-[#586380] dark:bg-[#24264A] dark:hover:bg-[#2E3856] dark:text-[#A8B1D1]'
                        }`}
                      >
                        <ThumbsDown className="w-[15px] h-[15px]" strokeWidth={2.1} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setAiNoticeOpen(true)}
                        aria-label="Báo cáo nội dung"
                        className="w-8 h-8 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] text-[#586380] dark:bg-[#24264A] dark:hover:bg-[#2E3856] dark:text-[#A8B1D1] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Flag className="w-[15px] h-[15px]" strokeWidth={2.1} />
                      </button>
                    </div>
                    )}
                  </div>
                );
              })}

              {isTyping && (
                <div className="mt-0 min-h-[180px] flex items-start pt-0">
                  <div className="flex items-center gap-2">
                    <AiSparklesIcon className="w-[60px] h-[60px] shrink-0 translate-y-[4px]" phase={typingPhase} />
                    {isGeneratingSet && (
                      <div className="overflow-hidden min-h-[28px] py-0.5 flex items-center">
                        <span
                          key={generatingStepIdx}
                          className={`${
                            generatingStepIdx >= GENERATING_WAIT_LAST_IDX
                              ? 'ai-gen-status-step-hold'
                              : 'ai-gen-status-step'
                          } font-hurme text-[15px] leading-[22px] font-semibold text-[#586380] dark:text-[#CBD5E1]`}
                        >
                          {GENERATING_SET_STEPS[generatingStepIdx]}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Floating Scroll-to-Bottom Button (+1 size 40x40, thicker larger arrow, #A8B1FF ring on click/focus) */}
        {showScrollBottom && messages.length > 0 && (
          <div className="relative flex justify-center">
            <button
              type="button"
              onClick={scrollToBottom}
              aria-label="Cuộn xuống cuối"
              className="absolute -top-12 w-10 h-10 rounded-full bg-[#DFE3FF] hover:bg-[#CFD5FF] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#4255FF] dark:text-white shadow-md flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A8B1FF] active:ring-2 active:ring-[#A8B1FF] transition-all cursor-pointer"
            >
              <ChevronDown className="w-[22px] h-[22px]" strokeWidth={2.8} />
            </button>
          </div>
        )}

        {/* Bottom Chat Input Box */}
        <div
          className={`shrink-0 relative z-10 flex flex-col items-center ${
            isFullscreen ? 'px-4 sm:px-6 pb-3 pt-1' : 'p-0'
          }`}
        >
          <form
            onSubmit={handleSubmit}
            className={`bg-white dark:bg-[#1A1C3D] p-4 border-2 border-[#E2E6F0] dark:border-[#2E3856] rounded-[24px] flex flex-col gap-2 max-h-[264px] ${
              isFullscreen
                ? 'w-[min(738px,100%)]'
                : 'w-[calc(100%+4px)] -mx-[2px] -mb-[2px]'
            }`}
          >
            {attachedFiles.length > 0 && (
              <div className="mb-1.5 flex flex-wrap items-center gap-2.5 shrink-0">
                {attachedFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="relative w-[112px] h-[93px] p-2.5 rounded-[12px] bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#24264A] dark:hover:bg-[#2E3856] border border-[#EDEFF4] dark:border-[#3A466B] flex flex-col justify-between transition-colors cursor-default"
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-[12.5px] font-bold uppercase tracking-wide text-[#586380] dark:text-[#CBD5E1]">
                        {getFileExtBadge(file.name)}
                      </span>
                      <button
                        type="button"
                        disabled={isTyping}
                        onClick={() => handleRemoveFile(idx)}
                        aria-label={`Xóa tệp ${file.name}`}
                        className="w-[22px] h-[22px] rounded-full bg-[#586380] hover:bg-[#282E3E] disabled:opacity-50 text-white flex items-center justify-center transition-colors shrink-0"
                      >
                        <X className="w-[13px] h-[13px]" strokeWidth={2.6} />
                      </button>
                    </div>
                    <p
                      title={file.name}
                      className="text-[12px] font-medium text-[#586380] dark:text-[#A8B1D1] leading-snug line-clamp-2 break-words"
                    >
                      {file.name}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-start w-full min-w-0">
              <textarea
                ref={textareaRef}
                rows={1}
                disabled={isTyping}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Nhập câu hỏi của bạn ở đây"
                className="w-full min-h-[52px] max-h-[184px] pt-1 pr-6 pb-0 pl-0 resize-none bg-transparent font-hurme text-[16px] leading-[24px] font-normal text-[#282E3E] dark:text-white placeholder:font-hurme placeholder:text-[15.5px] placeholder:font-normal placeholder:text-[#939BB4] dark:placeholder:text-[#7E87A3] outline-none disabled:opacity-75 break-words"
              />
            </div>

            <div className="flex items-center justify-between gap-3 shrink-0">
              {/* Left: "+" Upload Menu */}
              <div className="relative" ref={uploadMenuRef}>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.txt,.md,image/*"
                  onChange={handleFilesSelected}
                  className="hidden"
                />

                <button
                  type="button"
                  disabled={isTyping}
                  onClick={() => setUploadMenuOpen((p) => !p)}
                  title="Đính kèm tài liệu"
                  aria-label="Đính kèm tài liệu"
                  aria-expanded={uploadMenuOpen}
                  className={`w-[40px] h-[40px] rounded-full flex items-center justify-center transition-colors disabled:opacity-50 cursor-pointer ${
                    uploadMenuOpen
                      ? 'bg-[#DFE3FF] text-[#4255FF] dark:bg-[#3A466B] dark:text-white'
                      : 'bg-[#F6F7FB] hover:bg-[#EDEFF4] text-[#586380] dark:bg-[#24264A] dark:hover:bg-[#2E3856] dark:text-[#CBD5E1]'
                  }`}
                >
                  <Plus className="w-[22px] h-[22px]" strokeWidth={2.4} />
                </button>

                {uploadMenuOpen && (
                  <div className="absolute left-0 bottom-full mb-2.5 w-[212px] rounded-[14px] bg-white dark:bg-[#171836] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_36px_rgba(30,38,60,0.16)] py-2 overflow-hidden z-50">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full px-4 py-2.5 flex items-center gap-3 text-[14px] font-bold text-[#586380] hover:bg-[#EDEFF4] hover:text-[#282E3E] dark:text-[#CBD5E1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors cursor-pointer"
                    >
                      <Paperclip className="w-[18px] h-[18px] text-[#586380] dark:text-[#A8B1D1] shrink-0" strokeWidth={2.2} />
                      <span>Tải tệp lên</span>
                    </button>

                    <button
                      type="button"
                      disabled={driveConnecting}
                      onClick={handleGoogleDriveClick}
                      className="w-full px-4 py-2.5 flex items-center gap-3 text-[14px] font-bold text-[#586380] hover:bg-[#EDEFF4] hover:text-[#282E3E] dark:text-[#CBD5E1] dark:hover:bg-[#2E3856] dark:hover:text-white disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <GoogleDriveIcon className="w-[18px] h-[18px] shrink-0" />
                      <span>{driveConnecting ? 'Đang kết nối...' : 'Google Drive'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Right: Send Button */}
              <button
                type="submit"
                disabled={!canSend}
                title="Gửi câu hỏi"
                aria-label="Gửi câu hỏi"
                className={`w-[40px] h-[40px] rounded-full flex items-center justify-center transition-colors ${
                  canSend
                    ? 'bg-[#4255FF] hover:bg-[#3545E0] text-white shadow-sm cursor-pointer'
                    : 'bg-[#F6F7FB] dark:bg-[#24264A] text-[#C5CBD8] dark:text-[#4E5A80] cursor-not-allowed'
                }`}
              >
                <ArrowUp className="w-[21px] h-[21px]" strokeWidth={2.4} />
              </button>
            </div>
          </form>
        </div>

        {/* Customize Flashcards Panel (slower slide in from right edge, 2px #94A1FF borders) */}
        <div
          aria-hidden={!customizeOpen}
          className={`absolute inset-0 z-40 bg-white dark:bg-[#1A1C3D] flex flex-col justify-between p-7 sm:p-8 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            customizeOpen ? 'translate-x-0 pointer-events-auto' : 'translate-x-full pointer-events-none'
          }`}
        >
          <div>
            {/* Header */}
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-hurme text-[24px] leading-[32px] font-bold text-[#282E3E] dark:text-white tracking-tight">
                Tùy chỉnh thẻ ghi nhớ
              </h2>
              <button
                type="button"
                onClick={() => setCustomizeOpen(false)}
                aria-label="Đóng tùy chỉnh bộ thẻ"
                className="w-9 h-9 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#CBD5E1] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-[20px] h-[20px]" strokeWidth={2.2} />
              </button>
            </div>

            {/* Section 1: Number of cards */}
            <div className="mt-7">
              <p className="font-hurme text-[15px] font-semibold text-[#282E3E] dark:text-[#E2E8F0]">
                Số lượng thẻ
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {['5-15', '15-25', '25-35'].map((preset) => {
                  const hasCustomCount = customCardCount.trim().length > 0;
                  const isSelected = !hasCustomCount && cardCountPreset === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setCardCountPreset(preset);
                        setCustomCardCount('');
                      }}
                      className={`h-[40px] px-4 py-[10px] rounded-full font-hurme text-[14px] leading-[20px] font-semibold transition-all duration-150 cursor-pointer border-2 flex items-center justify-center text-center ${
                        hasCustomCount
                          ? 'border-transparent bg-[#F6F7FB] text-[#D9DDE8] dark:bg-[#24264A] dark:text-[#4E5A80]'
                          : isSelected
                          ? 'border-[#94A1FF] bg-[#EDEFFF] text-[#4255FF] dark:border-[#6C7BFF] dark:bg-[#2B2E5E] dark:text-[#93A3FF]'
                          : 'border-transparent bg-[#F6F7FB] hover:bg-[#EDEFF4] text-[#586380] dark:bg-[#24264A] dark:hover:bg-[#2E3856] dark:text-[#CBD5E1]'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}

                <input
                  type="text"
                  autoComplete="off"
                  value={customCardCount}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleGenerateCustomizedSet();
                    } else if (e.key === 'Escape') {
                      setCustomizeOpen(false);
                    }
                  }}
                  onChange={(e) => setCustomCardCount(e.target.value.slice(0, 20))}
                  placeholder="Tự nhập"
                  className={`h-[40px] w-[187px] px-4 py-2 rounded-[8px] font-hurme text-[14px] leading-[26px] font-semibold outline-none transition-all duration-150 border-2 text-[#282E3E] dark:text-white placeholder:text-[#939BB4] dark:placeholder:text-[#7E87A3] ${
                    customCardCount.trim()
                      ? 'bg-white dark:bg-[#171836] border-[#94A1FF] dark:border-[#6C7BFF]'
                      : 'bg-[#F6F7FB] dark:bg-[#24264A] border-transparent hover:bg-[#F1F3F9] dark:hover:bg-[#2A2D58] focus:bg-white dark:focus:bg-[#171836] focus:border-[#94A1FF] dark:focus:border-[#6C7BFF]'
                  }`}
                />
              </div>
            </div>

            {/* Section 2: Card format */}
            <div className="mt-7">
              <p className="font-hurme text-[15px] font-semibold text-[#282E3E] dark:text-[#E2E8F0]">
                Định dạng thẻ
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {['Thuật ngữ/Định nghĩa', 'Câu hỏi/Câu trả lời', 'Đúng hoặc sai'].map((fmt) => {
                  const hasCustomFormat = customCardFormat.trim().length > 0;
                  const isSelected = !hasCustomFormat && cardFormatPreset === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => {
                        setCardFormatPreset(fmt);
                        setCustomCardFormat('');
                      }}
                      className={`h-[40px] px-4 py-[10px] rounded-full font-hurme text-[14px] leading-[20px] font-semibold transition-all duration-150 cursor-pointer border-2 flex items-center justify-center text-center ${
                        hasCustomFormat
                          ? 'border-transparent bg-[#F6F7FB] text-[#D9DDE8] dark:bg-[#24264A] dark:text-[#4E5A80]'
                          : isSelected
                          ? 'border-[#94A1FF] bg-[#EDEFFF] text-[#4255FF] dark:border-[#6C7BFF] dark:bg-[#2B2E5E] dark:text-[#93A3FF]'
                          : 'border-transparent bg-[#F6F7FB] hover:bg-[#EDEFF4] text-[#586380] dark:bg-[#24264A] dark:hover:bg-[#2E3856] dark:text-[#CBD5E1]'
                      }`}
                    >
                      {fmt}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3">
                <input
                  type="text"
                  autoComplete="off"
                  value={customCardFormat}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleGenerateCustomizedSet();
                    } else if (e.key === 'Escape') {
                      setCustomizeOpen(false);
                    }
                  }}
                  onChange={(e) => setCustomCardFormat(e.target.value.slice(0, 60))}
                  placeholder="Tự nhập"
                  className={`h-[40px] w-[187px] px-4 py-2 rounded-[8px] font-hurme text-[14px] leading-[26px] font-semibold outline-none transition-all duration-150 border-2 text-[#282E3E] dark:text-white placeholder:text-[#939BB4] dark:placeholder:text-[#7E87A3] ${
                    customCardFormat.trim()
                      ? 'bg-white dark:bg-[#171836] border-[#94A1FF] dark:border-[#6C7BFF]'
                      : 'bg-[#F6F7FB] dark:bg-[#24264A] border-transparent hover:bg-[#F1F3F9] dark:hover:bg-[#2A2D58] focus:bg-white dark:focus:bg-[#171836] focus:border-[#94A1FF] dark:focus:border-[#6C7BFF]'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Footer: Tạo học phần */}
          <div className="flex items-center justify-end pt-4">
            <button
              type="button"
              onClick={handleGenerateCustomizedSet}
              className="min-w-[120px] h-[40px] px-4 py-[10px] rounded-full bg-[#4255FF] hover:bg-[#3445DB] font-hurme text-[14px] leading-[20px] font-semibold text-white flex items-center justify-center shadow-sm transition-colors cursor-pointer"
            >
              Tạo học phần
            </button>
          </div>
        </div>
      </div>

      {/* Bottom "Được AI hỗ trợ" text centered below popup */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${
          isFullscreen ? 'w-full shrink-0 bg-white dark:bg-[#1A1C3D]' : 'pointer-events-auto fixed bottom-0 left-0 right-0 z-[76]'
        } h-[44px] flex items-center justify-center`}
      >
        <button
          type="button"
          onClick={() => setAiNoticeOpen(true)}
          className="text-[12px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#9AA3B8] dark:hover:text-white hover:underline transition-colors cursor-pointer"
        >
          Được AI hỗ trợ
        </button>
      </div>
      </div>

      {/* Confirm Start New Chat Modal (Quizlet style: 606px, padding 32px 32px 0) */}
      {newChatConfirmOpen && (
        <div
          data-no-drag="true"
          onClick={() => setNewChatConfirmOpen(false)}
          className={`${QUIZLET_POPUP_BACKDROP_CLASS} !z-[90] !bg-[#1A1D28]/60`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-chat-confirm-title"
            className="relative w-full max-w-[606px] rounded-2xl bg-white dark:bg-[#1A1C3D] shadow-[0_24px_60px_rgba(15,23,42,0.34)] quizlet-popup-drop-in"
          >
            <button
              type="button"
              onClick={() => setNewChatConfirmOpen(false)}
              aria-label="Đóng"
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#CBD5E1] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-[18px] h-[18px]" strokeWidth={2.3} />
            </button>

            <div className="flex flex-col items-stretch px-8 pt-8 pb-0 text-left text-[#282E3E] dark:text-[#E2E8F0] leading-[26px]">
              <h2
                id="new-chat-confirm-title"
                className="mt-5 font-hurme text-[30px] leading-[38px] font-bold text-[#1A1D28] dark:text-white tracking-tight pr-10"
              >
                Bắt đầu phiên chat mới?
              </h2>

              <p className="mt-4 font-hurme text-[16px] leading-[26px] font-normal text-[#282E3E] dark:text-[#E2E8F0]">
                Cuộc trò chuyện hiện tại của bạn sẽ được chuyển sang mục lịch sử, và một cuộc trò chuyện mới sẽ bắt đầu. Bạn luôn có thể quay lại các cuộc trò chuyện trước đây từ mục lịch sử.
              </p>
            </div>

            <div className="px-8 pt-7 pb-7 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setNewChatConfirmOpen(false)}
                className="h-11 px-5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] font-hurme text-[15px] font-semibold text-[#586380] dark:text-[#E2E8F0] transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmStartNewChat}
                className="h-11 px-6 rounded-full bg-[#4255FF] hover:bg-[#3445DB] font-hurme text-[15px] font-semibold text-white transition-colors cursor-pointer"
              >
                Có, bắt đầu phiên chat mới
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Notice Modal (matching SmartAssistBar) */}
      {aiNoticeOpen && (
        <div
          data-no-drag="true"
          onClick={() => setAiNoticeOpen(false)}
          className={`${QUIZLET_POPUP_BACKDROP_CLASS} !z-[90] !bg-[#1A1D28]/70`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[754px] rounded-2xl bg-white dark:bg-[#1A1C3D] shadow-[0_24px_60px_rgba(15,23,42,0.34)] px-9 pt-[36px] pb-[42px] quizlet-popup-drop-in"
          >
            <button
              type="button"
              onClick={() => setAiNoticeOpen(false)}
              aria-label="Đóng thông báo"
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#CBD5E1] flex items-center justify-center transition-colors"
            >
              <X className="w-[18px] h-[18px]" strokeWidth={2.3} />
            </button>

            <h2 className="text-[28px] font-extrabold text-[#1A1D28] dark:text-white tracking-tight">
              Thông báo
            </h2>

            <p className="mt-4 text-[18px] leading-[1.6] font-normal text-[#282E3E] dark:text-[#E2E8F0]">
              Sản phẩm này được hỗ trợ bởi AI và có thể cung cấp nội dung không chính xác hoặc có vấn đề. Bạn có thể tìm thấy tài nguyên báo cáo nội dung cần xem xét tại{' '}
              <a
                href="#help-center"
                onClick={(e) => {
                  e.preventDefault();
                  setAiNoticeOpen(false);
                }}
                className="font-bold text-[#4255FF] hover:underline dark:text-[#8E9BFF]"
              >
                Trung tâm trợ giúp
              </a>
              .
            </p>
          </div>
        </div>
      )}

      {/* Google Drive File Picker Modal */}
      <GoogleDrivePickerModal
        open={driveModalOpen}
        accessToken={driveAccessToken}
        maxSelect={Math.max(1, 5 - attachedFiles.length)}
        onClose={() => setDriveModalOpen(false)}
        onAttachFiles={appendAttachedFiles}
        onTokenRefresh={(newToken) => setDriveAccessToken(newToken)}
      />
    </>,
    document.body
  );
}
