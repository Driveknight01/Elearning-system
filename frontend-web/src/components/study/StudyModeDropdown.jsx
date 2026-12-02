import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import {
  FlashcardsModeIcon,
  LearnModeIcon,
  TestModeIcon,
} from '../sets/StudyModeSelector';

export function BlocksModeIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="4" width="4.5" height="4.5" rx="1" fill="#A5F3FC" />
      <rect x="9.8" y="4" width="4.5" height="4.5" rx="1" fill="#67E8F9" />
      <rect x="15.5" y="4" width="4.5" height="4.5" rx="1" fill="#38BDF8" />
      <rect x="4" y="9.8" width="4.5" height="4.5" rx="1" fill="#60A5FA" />
      <rect x="9.8" y="9.8" width="4.5" height="4.5" rx="1" fill="#4255FF" />
      <rect x="15.5" y="9.8" width="4.5" height="4.5" rx="1" fill="#93C5FD" />
      <rect x="4" y="15.5" width="4.5" height="4.5" rx="1" fill="#4255FF" />
      <rect x="9.8" y="15.5" width="4.5" height="4.5" rx="1" fill="#4255FF" />
      <rect x="15.5" y="15.5" width="4.5" height="4.5" rx="1" fill="#6366F1" />
    </svg>
  );
}

export function BlastModeIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M14.5 4.5c2.8 0 4.5 1.7 4.5 4.5 0 3.7-3.4 7.3-7.6 8.8l-3.2-3.2C9.7 10.4 13.3 4.5 14.5 4.5Z"
        fill="#4255FF"
      />
      <circle cx="14.2" cy="9.4" r="1.7" fill="#BAE6FD" />
      <path d="M8.5 13.5 5.5 14l2.2-3 1.8.8-1 1.7Z" fill="#7DD3FC" />
      <path d="M11 16 10.5 19l3-2.2-.8-1.8L11 16Z" fill="#7DD3FC" />
      <path d="M6.2 17.8 4.2 19.8l1.2-2.8 1.4.2-.6.6Z" fill="#38BDF8" />
    </svg>
  );
}

export function MatchModeIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="5" width="11" height="8.5" rx="2" fill="#4255FF" />
      <path d="M6 8.2h6M6 10.8h4" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="9.5" y="10.5" width="11" height="8.5" rx="2" fill="#7DD3FC" />
      <path d="M12.5 15.5h5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function GemsModeIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4.5" y="4.5" width="15" height="15" rx="3.5" fill="#4255FF" />
      <path d="M12 6.5 17.5 12 12 17.5 6.5 12 12 6.5Z" fill="#BAE6FD" />
      <path d="M12 8.8 15.2 12 12 15.2 8.8 12 12 8.8Z" fill="#E0F2FE" />
    </svg>
  );
}

const ALL_MODES = [
  { key: 'flashcards', label: 'Thẻ ghi nhớ', icon: FlashcardsModeIcon, phaseNote: 'Phase 5 (T5.4)' },
  { key: 'learn', label: 'Học', icon: LearnModeIcon, phaseNote: 'Phase 6 (T6.4)' },
  { key: 'test', label: 'Kiểm tra', icon: TestModeIcon, phaseNote: 'Phase 6 (T6.4)' },
  { key: 'blocks', label: 'Khối hộp', icon: BlocksModeIcon, phaseNote: 'Phase 6 (T6.6)' },
  { key: 'blast', label: 'Bắn thiên thạch', icon: BlastModeIcon, phaseNote: 'Phase 6 (T6.5)' },
  { key: 'match', label: 'Ghép thẻ', icon: MatchModeIcon, phaseNote: 'Phase 6 (T6.5)' },
  { key: 'gems', label: 'Đá quý', icon: GemsModeIcon, phaseNote: 'Phase 6 (T6.6)' },
];

export default function StudyModeDropdown({ currentMode = 'flashcards', onSelectMode }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const currentMeta = ALL_MODES.find((m) => m.key === currentMode) || ALL_MODES[0];
  const CurrentIcon = currentMeta.icon;
  const menuModes = ALL_MODES.filter((m) => m.key !== currentMode);

  return (
    <div className="relative justify-self-start" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-2.5 h-11 px-4 rounded-full bg-[#EDEFF4] hover:bg-[#E2E5EE] dark:bg-[#202140] dark:hover:bg-[#2E3856] transition cursor-pointer"
      >
        <CurrentIcon className="w-6 h-6 shrink-0" />
        <span className="text-[15px] font-bold text-[#586380] dark:text-[#A8B1D1]">
          {currentMeta.label}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#586380] dark:text-[#A8B1D1] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 mt-2 w-[236px] rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_32px_rgba(40,46,62,0.14)] py-2 z-50">
          {menuModes.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setOpen(false);
                  onSelectMode?.(item);
                }}
                className="w-full px-4 py-2.5 flex items-center gap-3.5 text-[15px] font-semibold text-[#586380] dark:text-[#C4CBE0] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] hover:text-[#282E3E] dark:hover:text-white transition text-left cursor-pointer"
              >
                <Icon className="w-6 h-6 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="my-1.5 border-t border-[#EDEFF4] dark:border-[#2E3856]" />

          <Link
            to="/"
            onClick={() => setOpen(false)}
            className="block w-full px-4 py-2.5 text-[14.5px] font-semibold text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] hover:text-[#282E3E] dark:hover:text-white transition"
          >
            Trang chủ
          </Link>
          <Link
            to="/explore"
            onClick={() => setOpen(false)}
            className="block w-full px-4 py-2.5 text-[14.5px] font-semibold text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] hover:text-[#282E3E] dark:hover:text-white transition"
          >
            Tìm kiếm
          </Link>
        </div>
      )}
    </div>
  );
}
