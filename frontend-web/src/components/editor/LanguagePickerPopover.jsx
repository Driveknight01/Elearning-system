import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';

const YOUR_LANGUAGES_STORAGE_KEY = 'smartflash_your_languages';

export const ALL_CARD_LANGUAGES = [
  { code: 'en', label: 'Tiếng Anh' },
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'ja', label: 'Tiếng Nhật' },
  { code: 'zh', label: 'Tiếng Trung' },
  { code: 'ko', label: 'Tiếng Hàn' },
  { code: 'fr', label: 'Tiếng Pháp' },
  { code: 'de', label: 'Tiếng Đức' },
  { code: 'es', label: 'Tiếng Tây Ban Nha' },
  { code: 'math', label: 'Ký hiệu toán học' },
  { code: 'chem', label: 'Ký hiệu hóa học' },
];

const VALID_CODES = new Set(ALL_CARD_LANGUAGES.map((l) => l.code));

export function getLanguageLabel(code) {
  return ALL_CARD_LANGUAGES.find((l) => l.code === code)?.label || '';
}

function loadSavedYourLanguages() {
  try {
    const raw = localStorage.getItem(YOUR_LANGUAGES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((c) => VALID_CODES.has(c));
  } catch {
    return [];
  }
}

export function rememberSelectedLanguage(code) {
  if (!code || !VALID_CODES.has(code)) return loadSavedYourLanguages();
  const prev = loadSavedYourLanguages();
  const next = [code, ...prev.filter((c) => c !== code)];
  try {
    localStorage.setItem(YOUR_LANGUAGES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export default function LanguagePickerPopover({
  selectedCode,
  activeLanguages = [],
  align = 'left',
  onSelect,
  onClose,
}) {
  const [search, setSearch] = useState('');
  const [savedCodes, setSavedCodes] = useState(() => loadSavedYourLanguages());
  const containerRef = useRef(null);

  // Sync any currently selected language(s) into "Ngôn ngữ của bạn"
  useEffect(() => {
    const incoming = [selectedCode, ...activeLanguages].filter((c) => c && VALID_CODES.has(c));
    if (incoming.length === 0) return;
    setSavedCodes((prev) => {
      const merged = [...prev];
      let changed = false;
      for (const code of incoming) {
        if (!merged.includes(code)) {
          merged.push(code);
          changed = true;
        }
      }
      if (changed) {
        try {
          localStorage.setItem(YOUR_LANGUAGES_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // Ignore storage errors
        }
        return merged;
      }
      return prev;
    });
  }, [selectedCode, activeLanguages]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        onClose?.();
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [onClose]);

  const q = search.trim().toLowerCase();

  const yourLanguageSet = useMemo(() => new Set(savedCodes), [savedCodes]);

  const filteredUserLangs = useMemo(() => {
    const list = savedCodes
      .map((code) => ALL_CARD_LANGUAGES.find((l) => l.code === code))
      .filter(Boolean);
    return list.filter(
      (l) => !q || l.label.toLowerCase().includes(q) || l.code.includes(q)
    );
  }, [savedCodes, q]);

  const filteredOtherLangs = useMemo(
    () =>
      ALL_CARD_LANGUAGES.filter((l) => !yourLanguageSet.has(l.code)).filter(
        (l) => !q || l.label.toLowerCase().includes(q) || l.code.includes(q)
      ),
    [yourLanguageSet, q]
  );

  const handleChoose = (code) => {
    const updated = rememberSelectedLanguage(code);
    setSavedCodes(updated);
    onSelect?.(code);
    onClose?.();
  };

  return (
    <div
      ref={containerRef}
      data-no-drag="true"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className={`absolute top-full mt-1.5 w-72 rounded-2xl bg-white dark:bg-[#171836] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_32px_rgba(40,46,62,0.16)] overflow-hidden z-40 ${
        align === 'right' ? 'right-[6px]' : 'left-0'
      }`}
    >
      {/* Search Input (no autoFocus; matches Term/Definition textbox border, radius & placeholder font) */}
      <div className="p-3 pb-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm ngôn ngữ"
          className="w-full h-11 px-3.5 rounded-[8px] bg-[#F6F7FB] hover:bg-[#F1F3F9] focus:bg-white dark:bg-[#202140] dark:focus:bg-[#171836] border-2 border-transparent focus:border-[#94A1FF] text-[15px] font-semibold leading-snug text-[#1A1D28] dark:text-white placeholder:font-semibold placeholder:text-[#939BB4] dark:placeholder:text-[#7E87A3] outline-none transition-all"
        />
      </div>

      {/* Scrollable Language Groups */}
      <div className="max-h-72 overflow-y-auto pb-2">
        {filteredUserLangs.length > 0 && (
          <div className="pt-1 pb-2">
            <p className="px-4 py-1.5 text-[13px] font-extrabold text-[#1A1D28] dark:text-white">
              Ngôn ngữ của bạn
            </p>
            {filteredUserLangs.map((lang) => {
              const isSelected = selectedCode === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => handleChoose(lang.code)}
                  className={`w-full text-left px-4 py-2 text-[14px] font-bold flex items-center justify-between gap-2 transition ${
                    isSelected
                      ? 'bg-[#EDEFF4] text-[#4255FF] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                      : 'text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] dark:hover:bg-[#202140]'
                  }`}
                >
                  <span>{lang.label}</span>
                  {isSelected && (
                    <Check
                      className="w-[17px] h-[17px] text-[#4255FF] dark:text-[#8E9BFF] shrink-0"
                      strokeWidth={2.6}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {filteredUserLangs.length > 0 && filteredOtherLangs.length > 0 && (
          <div className="mx-3 my-1 border-t border-[#EDEFF4] dark:border-[#2E3856]" />
        )}

        {filteredOtherLangs.length > 0 && (
          <div className="pt-1">
            <p className="px-4 py-1.5 text-[13px] font-extrabold text-[#586380] dark:text-[#CBD5E1]">
              Các ngôn ngữ phổ biến nhất
            </p>
            {filteredOtherLangs.map((lang) => {
              const isSelected = selectedCode === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => handleChoose(lang.code)}
                  className={`w-full text-left px-4 py-2 text-[14px] font-bold flex items-center justify-between gap-2 transition ${
                    isSelected
                      ? 'bg-[#EDEFF4] text-[#4255FF] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                      : 'text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] dark:hover:bg-[#202140]'
                  }`}
                >
                  <span>{lang.label}</span>
                  {isSelected && (
                    <Check
                      className="w-[17px] h-[17px] text-[#4255FF] dark:text-[#8E9BFF] shrink-0"
                      strokeWidth={2.6}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {filteredUserLangs.length === 0 && filteredOtherLangs.length === 0 && (
          <p className="px-4 py-4 text-center text-xs font-semibold text-[#939BB4]">
            Không tìm thấy ngôn ngữ phù hợp.
          </p>
        )}
      </div>
    </div>
  );
}
