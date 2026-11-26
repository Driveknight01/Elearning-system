import React, { useEffect, useRef } from 'react';
import { Copy, List, Pencil, Shuffle, Star, Volume2 } from 'lucide-react';

function ToggleSwitch({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
        checked ? 'bg-[#4255FF]' : 'bg-[#939BB4]/60 dark:bg-[#2E3856]'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
          checked ? 'translate-x-5' : 'translate-x-0'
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
    'h-14 rounded-full flex items-center justify-center border-[1.5px] transition-all duration-150';

  return (
    <div
      ref={popoverRef}
      className="absolute right-0 top-12 z-40 w-[370px] rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_40px_rgba(15,23,42,0.16)] p-5 space-y-4"
    >
      {/* Top 3 Icon Pills: Shuffle, Study Starred, Sound */}
      <div className="grid grid-cols-3 gap-3">
        <button
          type="button"
          onClick={onToggleShuffle}
          title="Trộn thẻ"
          className={`${pillBase} ${
            shuffle
              ? 'border-[#4255FF] bg-white text-[#4255FF] hover:bg-[#ECEFFF]/50 dark:bg-[#2E3856] dark:text-[#8E9BFF]'
              : 'border-transparent bg-[#F6F7FB] text-[#282E3E] hover:bg-[#ECEFFF]/70 hover:border-[#8E9BFF] dark:bg-[#131432] dark:text-[#A8B1D1]'
          }`}
        >
          <Shuffle className="w-5 h-5" />
        </button>

        <button
          type="button"
          disabled={!hasStarredCards}
          onClick={onToggleStudyStarred}
          title={hasStarredCards ? 'Chỉ học thẻ gắn sao' : 'Chưa có thẻ gắn sao'}
          className={`${pillBase} disabled:opacity-45 disabled:cursor-not-allowed ${
            studyStarred
              ? 'border-[#4255FF] bg-white text-[#4255FF] hover:bg-[#ECEFFF]/50 dark:bg-[#2E3856] dark:text-[#8E9BFF]'
              : 'border-transparent bg-[#F6F7FB] text-[#586380] enabled:hover:bg-[#ECEFFF]/70 enabled:hover:border-[#8E9BFF] dark:bg-[#131432] dark:text-[#A8B1D1]'
          }`}
        >
          <Star className={`w-5 h-5 ${studyStarred ? 'fill-current' : ''}`} />
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          title="Hiệu ứng âm thanh & TTS"
          className={`${pillBase} ${
            soundEnabled
              ? 'border-[#4255FF] bg-white text-[#4255FF] hover:bg-[#ECEFFF]/50 dark:bg-[#2E3856] dark:text-[#8E9BFF]'
              : 'border-transparent bg-[#F6F7FB] text-[#282E3E] hover:bg-[#ECEFFF]/70 hover:border-[#8E9BFF] dark:bg-[#131432] dark:text-[#A8B1D1]'
          }`}
        >
          <Volume2 className="w-5 h-5" />
        </button>
      </div>

      {/* Question Types Section */}
      <div className="rounded-2xl bg-[#F6F7FB] dark:bg-[#131432] p-5 space-y-3.5">
        <p className="text-[14px] font-bold text-[#282E3E] dark:text-white pb-0.5">
          Loại câu hỏi
        </p>

        {[
          { key: 'MULTIPLE_CHOICE', label: 'Trắc nghiệm', icon: List },
          { key: 'WRITTEN', label: 'Tự luận', icon: Pencil },
          { key: 'FLASHCARD_KNOW', label: 'Thẻ ghi nhớ', icon: Copy },
        ].map(({ key, label, icon: Icon }) => (
          <div
            key={key}
            onClick={() => onToggleQuestionType(key)}
            className="flex items-center justify-between py-1.5 px-2.5 -mx-2.5 rounded-xl hover:bg-[#EDEFF4]/75 dark:hover:bg-[#202140]/70 cursor-pointer transition-colors duration-150"
          >
            <div className="flex items-center gap-3 text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
              <Icon className="w-[18px] h-[18px] text-[#586380] dark:text-[#A8B1D1]" />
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

      {/* View All Options */}
      <button
        type="button"
        onClick={() => {
          onClose();
          onOpenAllOptions();
        }}
        className="w-full py-2 rounded-xl text-center text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:bg-[#ECEFFF]/60 dark:hover:bg-[#2E3856]/50 transition-colors duration-150"
      >
        Xem tất cả tùy chọn
      </button>
    </div>
  );
}
