import React, { useEffect, useState } from 'react';
import { ArrowRight, CalendarClock, Compass, Layers, X } from 'lucide-react';

const SORT_MODES = [
  {
    key: 'browse',
    title: 'Xem lướt (Browsing)',
    description: 'Lật thẻ tiêu chuẩn. Tuyệt vời để làm quen với các thuật ngữ.',
    icon: Compass,
  },
  {
    key: 'basic',
    title: 'Phân loại cơ bản (Basic sorting)',
    description:
      'Phân loại thẻ truyền thống. Phù hợp để học từ mới và ôn cấp tốc.',
    icon: Layers,
  },
  {
    key: 'spaced',
    title: 'Lặp lại ngắt quãng (Spaced repetition sorting)',
    isNew: true,
    description:
      'Sắp xếp khoa học bằng FSRS-4.5 & DKT. Tối ưu cho học dài hạn và tiết kiệm thời gian.',
    icon: CalendarClock,
  },
];

/**
 * Quizlet-style "Choose card sorting" modal matching Detail page screenshots.
 */
export default function SortFlashcardsModal({
  open,
  currentMode = 'browse',
  onClose,
  onStart,
}) {
  const [selected, setSelected] = useState(currentMode);

  useEffect(() => {
    if (open) setSelected(currentMode);
  }, [open, currentMode]);

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onEsc);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[780px] bg-white dark:bg-[#202140] rounded-3xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-2xl overflow-hidden animate-slide-next">
        {/* Header */}
        <div className="px-8 pt-7 pb-4 flex items-center justify-between gap-4">
          <h2 className="text-2xl sm:text-[30px] font-bold text-[#282E3E] dark:text-white tracking-tight">
            Chọn cách sắp xếp thẻ
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-10 h-10 rounded-full hover:bg-[#F1F3F8] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Options */}
        <div className="px-8 pb-4 space-y-3.5">
          {SORT_MODES.map((mode) => {
            const Icon = mode.icon;
            const active = selected === mode.key;
            return (
              <button
                key={mode.key}
                type="button"
                onClick={() => setSelected(mode.key)}
                className={`w-full px-6 py-5 rounded-2xl border-2 text-left flex items-center gap-4 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#EEF2FF]/85 border-[#4255FF] ring-2 ring-[#4255FF]/25 dark:bg-[#2E3856] dark:border-[#8E9BFF] dark:ring-[#8E9BFF]/25'
                    : 'bg-[#F6F7FB] border-transparent hover:bg-[#EEF2FF]/50 hover:border-[#6B82FF] hover:ring-2 hover:ring-[#4255FF]/20 dark:bg-[#171936] dark:hover:bg-[#2E3856]/70 dark:hover:border-[#8E9BFF]'
                }`}
              >
                <Icon className="w-5 h-5 text-[#586380] dark:text-[#A8B1D1] shrink-0" />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                      {mode.title}
                    </span>
                    {mode.isNew && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#86E8FF] text-[#0D2B45]">
                        Mới
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[13px] font-normal text-[#586380] dark:text-[#A8B1D1] leading-snug">
                    {mode.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-8 pt-4 pb-7 flex justify-end">
          <button
            type="button"
            onClick={() => {
              onStart?.(selected);
              onClose();
            }}
            className="h-12 px-7 rounded-full bg-[#4255FF] hover:bg-[#3446E1] text-white text-sm sm:text-[15px] font-bold inline-flex items-center gap-2 shadow-sm transition cursor-pointer"
          >
            <span>Bắt đầu</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
