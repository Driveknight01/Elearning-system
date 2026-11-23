import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';

function ToggleSwitch({ checked, onChange, disabled = false, ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
      } ${
        checked
          ? 'bg-[#4255FF]'
          : 'bg-[#A8B1C7] dark:bg-[#3A4366]'
      }`}
    >
      <span
        className="inline-block rounded-full bg-white shadow-sm transition-transform duration-200"
        style={{
          width: 18,
          height: 18,
          transform: checked ? 'translateX(23px)' : 'translateX(3px)',
        }}
      />
    </button>
  );
}

const SORTING_MODES = [
  {
    key: 'browsing',
    title: 'Xem lướt (Browsing)',
    shortLabel: 'Browsing',
    description: 'Lật thẻ tiêu chuẩn. Tuyệt vời để làm quen với các thuật ngữ.',
  },
  {
    key: 'basic',
    title: 'Phân loại cơ bản (Basic sorting)',
    shortLabel: 'Basic sorting',
    description: 'Phân loại thẻ truyền thống. Phù hợp để học từ mới và ôn cấp tốc.',
  },
  {
    key: 'fsrs',
    title: 'Lặp lại ngắt quãng (Spaced repetition sorting)',
    shortLabel: 'Spaced repetition sorting',
    description: 'Sắp xếp khoa học bằng FSRS-4.5 & DKT. Tối ưu cho học dài hạn và tiết kiệm thời gian.',
  },
];

export default function FlashcardOptionsModal({
  open,
  onClose,
  sortingMode,
  onChangeSortingMode,
  studyStarredOnly,
  onChangeStudyStarredOnly,
  starredCount = 0,
  frontSide,
  onChangeFrontSide,
  showBothSides,
  onChangeShowBothSides,
  autoPlayTts,
  onChangeAutoPlayTts,
  newCardsPerDay = 100,
  onChangeNewCardsPerDay,
  onRestart,
  isAuthenticated,
}) {
  const isFsrsMode = sortingMode === 'fsrs';
  const [sortingExpanded, setSortingExpanded] = useState(!isFsrsMode);
  const [shortcutsExpanded, setShortcutsExpanded] = useState(false);
  const [showNewCardsTip, setShowNewCardsTip] = useState(false);

  // Sync default sorting accordion state whenever modal opens or mode changes
  useEffect(() => {
    if (open) {
      setSortingExpanded(sortingMode !== 'fsrs');
      setShowNewCardsTip(false);
    }
  }, [open, sortingMode]);

  const activeSortingLabel =
    SORTING_MODES.find((m) => m.key === sortingMode)?.shortLabel || 'Browsing';

  // Lock background page scroll while modal is open so there is strictly ONE scrollbar on the right
  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div className="min-h-full flex items-start justify-center p-4 sm:py-10">
        {/* Expanded ~3% wider each side (from 600px -> 652px) matching user request */}
        <div
          className="w-full max-w-[652px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-8 pt-6 pb-2">
            <h2 className="text-[28px] font-extrabold tracking-tight text-[#282E3E] dark:text-white">
              Tùy chọn
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng tùy chọn"
              className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A4366] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-8 pb-7 divide-y divide-[#EDEFF4] dark:divide-[#2E3856]">
            {/* 1. Flashcard sorting accordion */}
            <div className="py-5">
              <button
                type="button"
                onClick={() => setSortingExpanded((prev) => !prev)}
                className="w-full flex items-center justify-between gap-4 text-left py-0.5 cursor-pointer"
              >
                <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                  Chế độ sắp xếp thẻ (Flashcard sorting)
                </span>
                <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF] shrink-0">
                  {isFsrsMode && <span>{activeSortingLabel}</span>}
                  {sortingExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>

              {sortingExpanded && (
                <div className="mt-4 space-y-4">
                  {SORTING_MODES.map((mode) => {
                    const active = sortingMode === mode.key;
                    const requiresLogin = mode.key === 'fsrs' && !isAuthenticated;
                    return (
                      <button
                        key={mode.key}
                        type="button"
                        onClick={() => onChangeSortingMode(mode.key)}
                        className="w-full flex items-start justify-between gap-4 text-left group cursor-pointer"
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            {/* Muted gray mode title matching Image 2 */}
                            <span className="text-[15px] font-bold text-[#586380] dark:text-[#C4CBE0] group-hover:text-[#4255FF] dark:group-hover:text-[#8E9BFF] transition">
                              {mode.title}
                            </span>
                            {mode.key === 'fsrs' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ECEFFF] text-[#4255FF] dark:bg-[#2E3856] dark:text-[#8E9BFF]">
                                AI + FSRS
                              </span>
                            )}
                            {requiresLogin && (
                              <span className="text-[12px] font-medium text-[#D97706]">
                                (Cần đăng nhập)
                              </span>
                            )}
                          </div>
                          <p className="text-[13px] font-normal text-[#7B839B] dark:text-[#A8B1D1] mt-0.5 leading-relaxed">
                            {mode.description}
                          </p>
                        </div>
                        <span
                          className={`mt-1 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                            active
                              ? 'border-[#282E3E] dark:border-white'
                              : 'border-[#586380] dark:border-[#6B7280]'
                          }`}
                        >
                          {active && (
                            <span className="w-2.5 h-2.5 rounded-full bg-[#282E3E] dark:bg-white" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {isFsrsMode ? (
              <>
                {/* 2 (FSRS). New cards per day */}
                <div className="py-5 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                      Số thẻ mới mỗi ngày
                    </div>
                    <div className="text-[13px] font-normal text-[#7B839B] dark:text-[#A8B1D1] mt-0.5">
                      Thêm nhiều thẻ mới sẽ kéo dài các phiên ôn tập sau.{' '}
                      <button
                        type="button"
                        onClick={() => setShowNewCardsTip((prev) => !prev)}
                        className="font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:underline cursor-pointer"
                      >
                        Tìm hiểu thêm
                      </button>
                    </div>
                    {showNewCardsTip && (
                      <p className="mt-2 text-xs text-[#586380] dark:text-[#A8B1D1] bg-[#F6F7FB] dark:bg-[#2E3856]/70 px-3 py-2 rounded-xl">
                        Giới hạn số thẻ mới đưa vào phiên FSRS-4.5 mỗi ngày để cân bằng khối lượng ôn tập dài hạn.
                      </p>
                    )}
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={newCardsPerDay}
                    onChange={(e) => {
                      const nextVal = Math.max(1, Math.min(500, Number(e.target.value) || 1));
                      if (onChangeNewCardsPerDay) onChangeNewCardsPerDay(nextVal);
                    }}
                    aria-label="Số thẻ mới mỗi ngày"
                    className="w-24 h-11 px-3.5 rounded-xl bg-[#F1F3F8] dark:bg-[#2E3856] border border-transparent focus:border-[#4255FF] text-[15px] font-bold text-[#282E3E] dark:text-white focus:outline-none tabular-nums"
                  />
                </div>

                {/* 3 (FSRS). Text to speech */}
                <div className="py-5 flex items-center justify-between gap-4">
                  <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                    Chuyển văn bản thành giọng nói
                  </span>
                  <ToggleSwitch
                    checked={autoPlayTts}
                    onChange={onChangeAutoPlayTts}
                    ariaLabel="Tự động phát âm TTS"
                  />
                </div>

                {/* 4 (FSRS). Front side selector */}
                <div className="py-5 flex items-center justify-between gap-4">
                  <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                    Mặt trước
                  </span>
                  <select
                    value={frontSide}
                    onChange={(e) => onChangeFrontSide(e.target.value)}
                    aria-label="Chọn mặt trước"
                    className="h-9 px-3 rounded-lg bg-transparent hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF] focus:outline-none cursor-pointer"
                  >
                    <option value="term">Thuật ngữ</option>
                    <option value="definition">Định nghĩa</option>
                  </select>
                </div>
              </>
            ) : (
              <>
                {/* 2. Study only starred terms */}
                <div className="py-5 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                      Chỉ học các thuật ngữ có gắn sao
                    </div>
                    {starredCount === 0 && (
                      <div className="text-[13px] font-normal text-[#939BB4] mt-0.5">
                        Chưa có thẻ nào được gắn sao ★ trong bộ này
                      </div>
                    )}
                  </div>
                  <ToggleSwitch
                    checked={studyStarredOnly}
                    onChange={onChangeStudyStarredOnly}
                    disabled={starredCount === 0 && !studyStarredOnly}
                    ariaLabel="Chỉ học thuật ngữ gắn sao"
                  />
                </div>

                {/* 3. Front side selector */}
                <div className="py-5 flex items-center justify-between gap-4">
                  <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                    Mặt trước
                  </span>
                  <select
                    value={frontSide}
                    onChange={(e) => onChangeFrontSide(e.target.value)}
                    className="h-10 px-4 rounded-full bg-[#F6F7FB] dark:bg-[#2E3856] border border-[#EDEFF4] dark:border-[#3A4366] text-[14px] font-semibold text-[#586380] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4255FF]/30 cursor-pointer"
                  >
                    <option value="term">Thuật ngữ (Term)</option>
                    <option value="definition">Định nghĩa (Definition)</option>
                  </select>
                </div>

                {/* 4. Show both sides of cards */}
                <div className="py-5 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                      Hiển thị cả 2 mặt thẻ
                    </div>
                    <div className="text-[13px] font-normal text-[#586380] dark:text-[#A8B1D1] mt-0.5">
                      Hiển thị đồng thời thuật ngữ và định nghĩa trên cùng một mặt
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={showBothSides}
                    onChange={onChangeShowBothSides}
                    ariaLabel="Hiển thị cả 2 mặt thẻ"
                  />
                </div>
              </>
            )}

            {/* 5. Keyboard shortcuts accordion */}
            <div className="py-5">
              <button
                type="button"
                onClick={() => setShortcutsExpanded((prev) => !prev)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                  Phím tắt
                </span>
                <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF]">
                  <span>{shortcutsExpanded ? 'Ẩn' : 'Xem'}</span>
                  {shortcutsExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>

              {shortcutsExpanded && (
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px] font-normal text-[#586380] dark:text-[#A8B1D1]">
                  <div className="flex items-center justify-between bg-[#F6F7FB] dark:bg-[#2E3856]/60 px-3 py-2 rounded-xl">
                    <span>Lật thẻ</span>
                    <kbd className="px-2 py-0.5 rounded bg-white dark:bg-[#202140] border border-[#D9DDE8] dark:border-[#3A4366] font-mono text-xs">
                      Space
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between bg-[#F6F7FB] dark:bg-[#2E3856]/60 px-3 py-2 rounded-xl">
                    <span>Phát âm</span>
                    <kbd className="px-2 py-0.5 rounded bg-white dark:bg-[#202140] border border-[#D9DDE8] dark:border-[#3A4366] font-mono text-xs">
                      A
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between bg-[#F6F7FB] dark:bg-[#2E3856]/60 px-3 py-2 rounded-xl">
                    <span>Gắn sao thẻ</span>
                    <kbd className="px-2 py-0.5 rounded bg-white dark:bg-[#202140] border border-[#D9DDE8] dark:border-[#3A4366] font-mono text-xs">
                      S
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between bg-[#F6F7FB] dark:bg-[#2E3856]/60 px-3 py-2 rounded-xl">
                    <span>Hoàn tác</span>
                    <kbd className="px-2 py-0.5 rounded bg-white dark:bg-[#202140] border border-[#D9DDE8] dark:border-[#3A4366] font-mono text-xs">
                      Z
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between bg-[#F6F7FB] dark:bg-[#2E3856]/60 px-3 py-2 rounded-xl sm:col-span-2">
                    <span>
                      {sortingMode === 'fsrs'
                        ? 'Đánh giá FSRS (Repeat / Hard / Okay / Easy)'
                        : sortingMode === 'basic'
                          ? 'Phân loại Đang học (← / 1) · Đã biết (→ / 2)'
                          : 'Chuyển thẻ Trước / Tiếp theo'}
                    </span>
                    <kbd className="px-2 py-0.5 rounded bg-white dark:bg-[#202140] border border-[#D9DDE8] dark:border-[#3A4366] font-mono text-xs">
                      {sortingMode === 'fsrs' ? '1 2 3 4' : '← / →'}
                    </kbd>
                  </div>
                </div>
              )}
            </div>

            {/* 6. Text to speech (Browsing/Basic position; FSRS renders TTS above Front matching screenshot) */}
            {!isFsrsMode && (
              <div className="py-5 flex items-center justify-between gap-4">
                <div>
                  <div className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                    Chuyển văn bản thành giọng nói
                  </div>
                  <div className="text-[13px] font-normal text-[#586380] dark:text-[#A8B1D1] mt-0.5">
                    Tự động phát âm khi chuyển thẻ hoặc lật thẻ
                  </div>
                </div>
                <ToggleSwitch
                  checked={autoPlayTts}
                  onChange={onChangeAutoPlayTts}
                  ariaLabel="Tự động phát âm TTS"
                />
              </div>
            )}

            {/* 7 & 8. Restart / Reset & Privacy Footer */}
            {isFsrsMode ? (
              <div className="pt-5 pb-1 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:underline cursor-pointer"
                >
                  Chính sách bảo mật
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRestart();
                    onClose();
                  }}
                  className="text-[14px] font-bold text-[#E11D48] hover:text-[#BE123C] transition cursor-pointer"
                >
                  Đặt lại Lặp lại ngắt quãng
                </button>
              </div>
            ) : (
              <>
                <div className="py-5">
                  <button
                    type="button"
                    onClick={() => {
                      onRestart();
                      onClose();
                    }}
                    className="text-[15px] font-bold text-[#E11D48] hover:text-[#BE123C] transition cursor-pointer"
                  >
                    Học lại từ đầu (Restart Flashcards)
                  </button>
                </div>

                <div className="pt-5 pb-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:underline cursor-pointer"
                  >
                    Chính sách bảo mật
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
