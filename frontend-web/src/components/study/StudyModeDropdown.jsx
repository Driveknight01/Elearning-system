import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import modeFlashcardsIcon from '../../assets/modes/mode-flashcards.png';
import modeLearnIcon from '../../assets/modes/mode-learn.png';
import modeTestIcon from '../../assets/modes/mode-test.png';
import modeBlocksIcon from '../../assets/modes/mode-blocks.png';
import modeBlastIcon from '../../assets/modes/mode-blast.png';
import modeMatchIcon from '../../assets/modes/mode-match.png';
import modeGemsIcon from '../../assets/modes/mode-gems.png';

function ModeImageIcon({ src, alt = '', className = 'w-6 h-6' }) {
  return (
    <img
      src={src}
      alt={alt}
      className={`${className} object-contain shrink-0 select-none pointer-events-none`}
    />
  );
}

export function FlashcardsModeImgIcon({ className = 'w-6 h-6' }) {
  return <ModeImageIcon src={modeFlashcardsIcon} className={className} />;
}

export function LearnModeImgIcon({ className = 'w-6 h-6' }) {
  return <ModeImageIcon src={modeLearnIcon} className={className} />;
}

export function TestModeImgIcon({ className = 'w-6 h-6' }) {
  return <ModeImageIcon src={modeTestIcon} className={className} />;
}

export function BlocksModeIcon({ className = 'w-6 h-6' }) {
  return <ModeImageIcon src={modeBlocksIcon} className={className} />;
}

export function BlastModeIcon({ className = 'w-6 h-6' }) {
  return <ModeImageIcon src={modeBlastIcon} className={className} />;
}

export function MatchModeIcon({ className = 'w-6 h-6' }) {
  return <ModeImageIcon src={modeMatchIcon} className={className} />;
}

export function GemsModeIcon({ className = 'w-6 h-6' }) {
  return <ModeImageIcon src={modeGemsIcon} className={className} />;
}

const ALL_MODES = [
  { key: 'flashcards', label: 'Thẻ ghi nhớ', icon: FlashcardsModeImgIcon, phaseNote: 'Phase 5 (T5.4)' },
  { key: 'learn', label: 'Học', icon: LearnModeImgIcon, phaseNote: 'Phase 6 (T6.4)' },
  { key: 'test', label: 'Kiểm tra', icon: TestModeImgIcon, phaseNote: 'Phase 6 (T6.4)' },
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
    <div className="font-hurme relative justify-self-start" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="font-hurme inline-flex items-center gap-2.5 h-11 px-2.5 rounded-full bg-transparent hover:bg-[#F6F7FB] dark:hover:bg-[#202140]/70 transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A8B1FF]"
      >
        <CurrentIcon className="w-6 h-6 shrink-0" />
        <span className="font-hurme text-[15px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1]">
          {currentMeta.label}
        </span>
        <ChevronDown
          strokeWidth={2.5}
          className={`w-4 h-4 text-[#586380] dark:text-[#A8B1D1] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="font-hurme absolute left-0 mt-2 w-[240px] rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(40,46,62,0.12)] overflow-hidden z-50">
          <div className="py-2">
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
                  className="font-hurme w-full h-[40px] pl-6 pr-4 flex items-center gap-4 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#C4CBE0] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition text-left cursor-pointer"
                >
                  <Icon className="w-6 h-6 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="border-t border-[#EDEFF4] dark:border-[#2E3856] py-2">
            <Link
              to="/"
              onClick={() => setOpen(false)}
              className="font-hurme w-full h-[40px] pl-6 pr-4 flex items-center text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition"
            >
              Trang chủ
            </Link>
            <Link
              to="/explore"
              onClick={() => setOpen(false)}
              className="font-hurme w-full h-[40px] pl-6 pr-4 flex items-center text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition"
            >
              Tìm kiếm
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
