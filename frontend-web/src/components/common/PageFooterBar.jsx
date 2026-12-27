import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

const DEFAULT_LANGUAGES = ['Tiếng Việt', 'English (USA)', 'English (UK)'];

export default function PageFooterBar({
  onPrivacyClick,
  onTermsClick,
  languages = DEFAULT_LANGUAGES,
  defaultLanguage = 'Tiếng Việt',
  onLanguageChange,
  className = '',
}) {
  const [language, setLanguage] = useState(defaultLanguage);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langMenuRef = useRef(null);

  useEffect(() => {
    if (!langMenuOpen) return undefined;
    const handleClickOutside = (e) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target)) {
        setLangMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setLangMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [langMenuOpen]);

  const handleSelectLanguage = (lang) => {
    setLanguage(lang);
    setLangMenuOpen(false);
    onLanguageChange?.(lang);
  };

  return (
    <footer
      className={`mt-4 h-[56px] bg-white dark:bg-[#0A082D] flex items-center justify-between px-1 ${className}`}
    >
      <div className="flex items-center gap-6">
        <button
          type="button"
          onClick={onPrivacyClick}
          className="text-[13.5px] font-semibold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition-colors"
        >
          Privacy
        </button>
        <button
          type="button"
          onClick={onTermsClick}
          className="text-[13.5px] font-semibold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition-colors"
        >
          Terms
        </button>
      </div>

      <div className="relative" ref={langMenuRef}>
        <button
          type="button"
          onClick={() => setLangMenuOpen((prev) => !prev)}
          aria-expanded={langMenuOpen}
          aria-haspopup="listbox"
          className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition-colors"
        >
          <span>{language}</span>
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-150 ${
              langMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {langMenuOpen && (
          <div
            role="listbox"
            className="absolute right-0 bottom-full mb-2 w-40 bg-white dark:bg-[#202140] rounded-xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-lg py-1 z-30"
          >
            {languages.map((lang) => (
              <button
                key={lang}
                type="button"
                role="option"
                aria-selected={language === lang}
                onClick={() => handleSelectLanguage(lang)}
                className={`w-full text-left px-3.5 py-2 text-[13px] font-semibold transition-colors ${
                  language === lang
                    ? 'text-[#4255FF] bg-[#EDEFFF]/60 dark:bg-[#2E3856] dark:text-white'
                    : 'text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        )}
      </div>
    </footer>
  );
}
