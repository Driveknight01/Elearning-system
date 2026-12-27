import React, { useEffect, useRef } from 'react';
import { Star, Volume2 } from 'lucide-react';

export function QuizletShuffleIcon({ className = 'w-[21px] h-[21px]' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {/* Diagonal bottom-left to top-right arrow */}
      <path
        d="M5 19L19 5M14.5 5H19V9.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Diagonal top-left to bottom-right arrow with subtle crossing gap */}
      <path
        d="M5 5L9.5 9.5M14.5 14.5L19 19M19 14.5V19H14.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function QuizletMultipleChoiceIcon({ className = 'w-[20px] h-[20px]' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="4.5" cy="6.5" r="1.5" fill="currentColor" />
      <circle cx="4.5" cy="12" r="1.5" fill="currentColor" />
      <circle cx="4.5" cy="17.5" r="1.5" fill="currentColor" />
      <path
        d="M9.2 6.5H20M9.2 12H20M9.2 17.5H20"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function QuizletWrittenIcon({ className = 'w-[20px] h-[20px]' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {/* Solid diagonal pencil body + sharp bottom-left tip */}
      <path
        d="M4.2 19.8L5.3 15.1L14.4 6L18 9.6L8.9 18.7L4.2 19.8Z"
        fill="currentColor"
      />
      {/* Separated rounded eraser cap at top-right */}
      <path
        d="M15.8 4.6L17.3 3.1C17.9 2.5 18.9 2.5 19.5 3.1L20.9 4.5C21.5 5.1 21.5 6.1 20.9 6.7L19.4 8.2L15.8 4.6Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function QuizletFlashcardsIcon({ className = 'w-[20px] h-[20px]' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {/* Front horizontal landscape flashcard */}
      <rect
        x="3"
        y="4.5"
        width="14.5"
        height="10.5"
        rx="2"
        stroke="currentColor"
        strokeWidth="2.1"
      />
      {/* Back stacked landscape flashcard edge at bottom-right */}
      <path
        d="M7.5 19H19.5C20.3284 19 21 18.3284 21 17.5V9.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ToggleSwitch({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={`relative w-[34px] h-[16px] rounded-full transition-colors inline-flex items-center shrink-0 cursor-pointer focus:outline-none ${
        checked ? 'bg-[#C8CEFF] dark:bg-[#3A466B]' : 'bg-[#D9DDE8] dark:bg-[#2E3856]'
      }`}
    >
      <span
        className={`pointer-events-none w-[22px] h-[22px] rounded-full transition-all duration-200 ${
          checked
            ? 'translate-x-[15px] bg-[#4255FF] shadow-[0_2px_6px_rgba(66,85,255,0.45)]'
            : '-translate-x-[3px] bg-white border border-[#C8CEDE] shadow-[0_1px_4px_rgba(40,46,62,0.18)]'
        }`}
      />
    </button>
  );
}

/**
 * Compact Quizlet-style quick options popover anchored to the gear button.
 */
export default function LearnOptionsPopover({
  open,
  onClose,
  shuffle,
  onToggleShuffle,
  studyStarred,
  hasStarredCards,
  onToggleStudyStarred,
  soundEnabled,
  onToggleSound,
  enabledTypes,
  onToggleQuestionType,
  onOpenAllOptions,
}) {
  const popoverRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open, onClose]);

  if (!open) return null;

  const pillBase =
    'h-[54px] rounded-full flex items-center justify-center border-[2px] transition-all duration-150 cursor-pointer';

  return (
    <div
      ref={popoverRef}
      className="absolute right-0 top-12 z-40 w-[380px] rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_40px_rgba(15,23,42,0.16)] px-5 pt-5 pb-[30px] space-y-4"
    >
      {/* Top 3 Icon Pills: Shuffle, Study Starred, Sound (matched crisp #7B8CFF border + #F2F4FF fill) */}
      <div className="grid grid-cols-3 gap-3">
        <button
          type="button"
          onClick={onToggleShuffle}
          title="Trộn thẻ"
          className={`${pillBase} ${
            shuffle
              ? 'border-[#7B8CFF] bg-[#F2F4FF] text-[#4255FF] hover:bg-[#E7EBFF] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
              : 'border-transparent bg-[#F6F7FB] text-[#586380] hover:bg-[#EDEFF4] hover:border-[#7B8CFF] dark:bg-[#131432] dark:text-[#A8B1D1]'
          }`}
        >
          <QuizletShuffleIcon className="w-[21px] h-[21px]" />
        </button>

        <button
          type="button"
          disabled={!hasStarredCards}
          onClick={onToggleStudyStarred}
          title={hasStarredCards ? 'Chỉ học thẻ gắn sao' : 'Chưa có thẻ gắn sao'}
          className={`${pillBase} disabled:opacity-45 disabled:cursor-not-allowed ${
            studyStarred
              ? 'border-[#7B8CFF] bg-[#F2F4FF] text-[#4255FF] hover:bg-[#E7EBFF] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
              : 'border-transparent bg-[#F6F7FB] text-[#586380] enabled:hover:bg-[#EDEFF4] enabled:hover:border-[#7B8CFF] dark:bg-[#131432] dark:text-[#A8B1D1]'
          }`}
        >
          <Star className={`w-[21px] h-[21px] ${studyStarred ? 'fill-current' : ''}`} strokeWidth={2} />
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          title="Hiệu ứng âm thanh & TTS"
          className={`${pillBase} ${
            soundEnabled
              ? 'border-[#7B8CFF] bg-[#F2F4FF] text-[#4255FF] hover:bg-[#E7EBFF] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
              : 'border-transparent bg-[#F6F7FB] text-[#586380] hover:bg-[#EDEFF4] hover:border-[#7B8CFF] dark:bg-[#131432] dark:text-[#A8B1D1]'
          }`}
        >
          <Volume2 className="w-[21px] h-[21px]" strokeWidth={2.1} />
        </button>
      </div>

      {/* Question Types Section (+8px vertical height -> pb-[36px], +9px under heading) */}
      <div className="rounded-2xl bg-[#F6F7FB] dark:bg-[#131432] px-5 pt-5 pb-[36px] space-y-[17px]">
        <p className="font-hurme text-[15px] font-bold text-[#282E3E] dark:text-white pb-[9px]">
          Loại câu hỏi
        </p>

        {[
          { key: 'MULTIPLE_CHOICE', label: 'Trắc nghiệm', icon: QuizletMultipleChoiceIcon },
          { key: 'WRITTEN', label: 'Tự luận', icon: QuizletWrittenIcon },
          { key: 'FLASHCARD_KNOW', label: 'Thẻ ghi nhớ', icon: QuizletFlashcardsIcon },
        ].map(({ key, label, icon: Icon }) => (
          <div
            key={key}
            onClick={() => onToggleQuestionType(key)}
            className="flex items-center justify-between py-1.5 px-2.5 -mx-2.5 rounded-xl hover:bg-[#EDEFF4]/75 dark:hover:bg-[#202140]/70 cursor-pointer transition-colors duration-150"
          >
            <div className="flex items-center gap-3 font-hurme text-[15px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
              <Icon className="w-[20px] h-[20px] text-[#586380] dark:text-[#A8B1D1] shrink-0" />
              <span>{label}</span>
            </div>
            <div onClick={(e) => e.stopPropagation()}>
              <ToggleSwitch
                checked={enabledTypes.includes(key)}
                onChange={() => onToggleQuestionType(key)}
              />
            </div>
          </div>
        ))}
      </div>

      {/* View All Options (shifted +8px down) */}
      <button
        type="button"
        onClick={() => {
          onClose();
          onOpenAllOptions();
        }}
        className="mt-2 translate-y-[8px] w-full py-2 rounded-xl text-center font-hurme text-[15px] font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:bg-[#ECEFFF]/60 dark:hover:bg-[#2E3856]/50 transition-colors duration-150 cursor-pointer"
      >
        Xem tất cả tùy chọn
      </button>
    </div>
  );
}
