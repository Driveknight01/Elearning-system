import React, { useEffect, useState } from 'react';
import { ArrowRight, CalendarClock, Compass, Layers, X } from 'lucide-react';

const SORT_MODES = [
  {
    key: 'browse',
    title: 'Duyệt tìm',
    description: 'Duyệt thẻ theo cách thông thường. Phù hợp để làm quen với các thuật ngữ.',
    icon: Compass,
  },
  {
    key: 'basic',
    title: 'Phân loại cơ bản',
    description:
      'Phân loại thẻ ghi nhớ theo cách truyền thống. Hiệu quả để học các thuật ngữ mới nhanh chóng.',
    icon: Layers,
  },
  {
    key: 'spaced',
    title: 'Phân loại với lặp lại ngắt quãng',
    isNew: true,
    description:
      'Phân loại theo khoa học. Tối ưu hóa cho việc học lâu dài và hiệu quả về mặt thời gian.',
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
      <div className="w-full max-w-[780px] h-[496px] max-h-[84vh] bg-white dark:bg-[#202140] rounded-3xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-2xl overflow-hidden flex flex-col relative animate-slide-next">
        {/* Scrollable Body (title & options shifted down +9px -> pt-[37px]) */}
        <div className="flex-1 overflow-y-auto modal-soft-scrollbar px-8 pt-[37px] pb-7">
          {/* Header */}
          <div className="pb-[26px] flex items-center justify-between gap-4">
            <h2 className="font-hurme text-2xl sm:text-[30px] font-bold text-[#282E3E] dark:text-white tracking-tight">
              Chọn cách phân loại thẻ
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="w-10 h-10 rounded-full hover:bg-[#F1F3F8] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Options (CRUD-style crisp periwinkle border when selected) */}
          <div className="space-y-4 pb-2">
            {SORT_MODES.map((mode) => {
              const Icon = mode.icon;
              const active = selected === mode.key;
              return (
                <button
                  key={mode.key}
                  type="button"
                  onClick={() => setSelected(mode.key)}
                  className={`w-full px-6 py-6 rounded-2xl border-2 text-left flex items-center gap-4 transition cursor-pointer focus:outline-none ${
                    active
                      ? 'bg-[#DCE4FF]/65 border-[#8B98FF] dark:bg-[#2E3856] dark:border-[#94A1FF]'
                      : 'bg-[#F6F7FB] border-transparent hover:bg-[#ECEFF5] dark:bg-[#171936] dark:hover:bg-[#262B4D]'
                  }`}
                >
                  <Icon className="w-5 h-5 text-[#586380] dark:text-[#A8B1D1] shrink-0" />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[15.5px] font-bold text-[#282E3E] dark:text-white">
                        {mode.title}
                      </span>
                      {mode.isNew && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#86E8FF] text-[#0D2B45]">
                          Mới
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[13.5px] font-normal text-[#586380] dark:text-[#A8B1D1] leading-snug">
                      {mode.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer with crisp divider line above Start button (+4px down, +4px right) */}
        <div className="pl-8 pr-[28px] pt-[15px] pb-[20px] border-t border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] flex justify-end shrink-0">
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
