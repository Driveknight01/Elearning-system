import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { QUIZLET_POPUP_BACKDROP_CLASS } from '../common/modalStyles';

// Material pill switch matching DeckOptionsModal & CRUD suggestion switch
function OptionSwitch({ checked, onChange, disabled = false, ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => !disabled && onChange?.(!checked)}
      className={`relative w-[34px] h-[16px] rounded-full transition-colors inline-flex items-center shrink-0 focus:outline-none ${
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
      } ${
        checked
          ? 'bg-[#C8CEFF] dark:bg-[#3A466B]'
          : 'bg-[#D9DDE8] dark:bg-[#2E3856]'
      }`}
    >
      <span
        className={`w-[22px] h-[22px] rounded-full transition-all duration-200 ${
          checked
            ? 'translate-x-[15px] bg-[#4255FF] shadow-[0_2px_6px_rgba(66,85,255,0.45)]'
            : '-translate-x-[3px] bg-white border border-[#C8CEDE] shadow-[0_1px_4px_rgba(40,46,62,0.18)]'
        }`}
      />
    </button>
  );
}

const SORTING_MODES = [
  {
    key: 'browsing',
    title: 'Duyệt tìm',
    shortLabel: 'Duyệt tìm',
    description: 'Duyệt thẻ theo cách thông thường. Phù hợp để làm quen với các thuật ngữ.',
  },
  {
    key: 'basic',
    title: 'Phân loại cơ bản',
    shortLabel: 'Phân loại cơ bản',
    description: 'Phân loại thẻ ghi nhớ theo cách truyền thống. Hiệu quả để học các thuật ngữ mới nhanh chóng.',
  },
  {
    key: 'fsrs',
    title: 'Phân loại với lặp lại ngắt quãng',
    shortLabel: 'Phân loại với lặp lại ngắt quãng',
    description: 'Phân loại theo khoa học. Tối ưu hóa cho việc học lâu dài và hiệu quả về mặt thời gian.',
  },
];

const LEFT_SHORTCUTS = [
  { label: 'Đã biết', keyLabel: '→' },
  { label: 'Đang học', keyLabel: '←' },
  { label: 'Lật', keyLabel: 'Phím cách', multiline: true },
  { label: 'Gắn sao', keyLabel: 'S' },
  { label: 'Sửa', keyLabel: 'E' },
];

const RIGHT_SHORTCUTS = [
  { label: 'Trộn thẻ', keyLabel: 'H' },
  { label: 'Âm thanh', keyLabel: 'A' },
  { label: 'Trả lời bằng thuật ngữ', keyLabel: 'T' },
  { label: 'Trả lời bằng định nghĩa', keyLabel: 'D' },
];

const FSRS_SHORTCUTS = [
  { label: 'Thẻ lật', keyLabel: 'Phím cách', wide: true },
  { label: 'Xem lại', keyLabel: '1' },
  { label: 'Khó', keyLabel: '2' },
  { label: 'Ổn', keyLabel: '3' },
  { label: 'Dễ', keyLabel: '4' },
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
  const [frontMenuOpen, setFrontMenuOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [showNewCardsTip, setShowNewCardsTip] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const frontMenuRef = useRef(null);

  useEffect(() => {
    if (open) {
      setSortingExpanded(sortingMode !== 'fsrs');
      setShowNewCardsTip(false);
      setFrontMenuOpen(false);
      setPrivacyOpen(false);
      setResetConfirmOpen(false);
    }
  }, [open, sortingMode]);

  const activeSortingLabel =
    SORTING_MODES.find((m) => m.key === sortingMode)?.shortLabel || 'Duyệt tìm';

  // Lock background page scroll so only one outer scrollbar exists
  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (resetConfirmOpen) {
          setResetConfirmOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, resetConfirmOpen, onClose]);

  useEffect(() => {
    if (!frontMenuOpen) return undefined;
    const handleOutside = (e) => {
      if (frontMenuRef.current && !frontMenuRef.current.contains(e.target)) {
        setFrontMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [frontMenuOpen]);

  if (!open) return null;

  // Reset Spaced Repetition Confirmation Popup (matching DeleteSetConfirmModal style & Screenshot 5)
  if (resetConfirmOpen) {
    return (
      <div
        className={QUIZLET_POPUP_BACKDROP_CLASS}
        onClick={(e) => {
          if (e.target === e.currentTarget) setResetConfirmOpen(false);
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Đặt lại tiến độ lặp lại ngắt quãng"
          className="relative w-full max-w-[774px] bg-white dark:bg-[#202140] rounded-2xl shadow-[0_20px_60px_rgba(15,23,42,0.26)] px-8 pt-[41px] pb-7 quizlet-popup-drop-in"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setResetConfirmOpen(false)}
            aria-label="Đóng"
            className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#CBD5E1] flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-[18px] h-[18px]" strokeWidth={2.2} />
          </button>

          <h2 className="font-hurme text-[28px] font-bold tracking-tight text-[#1A1D28] dark:text-white pr-10 leading-tight">
            Bạn có muốn đặt lại tiến độ lặp lại ngắt quãng?
          </h2>

          <p className="mt-4 text-[16.5px] leading-relaxed text-[#282E3E] dark:text-[#E2E8F0]">
            Thao tác này sẽ xóa mọi tiến độ đã đạt được. Bạn có chắc chắn muốn làm vậy?
          </p>

          <div className="mt-[52px] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setResetConfirmOpen(false)}
              className="h-11 px-6 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[14px] font-bold text-[#586380] dark:text-[#E2E8F0] transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => {
                setResetConfirmOpen(false);
                onRestart?.();
                onClose();
              }}
              className="h-11 px-7 rounded-full bg-[#C81E32] hover:bg-[#A91829] text-white text-[14px] font-bold transition cursor-pointer"
            >
              Đặt lại tiến độ
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isFsrsMode) {
    /* SPACED REPETITION OPTIONS LAYOUT — Internal Scrollbar inside Popup (Matches Screenshots 1, 2, 3, 4) */
    return (
      <div
        style={{ backgroundColor: 'rgba(40, 46, 62, 0.56)' }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 quizlet-popup-backdrop"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tùy chọn lặp lại ngắt quãng"
          className="relative w-full max-w-[740px] max-h-[min(540px,calc(100vh-120px))] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-2xl overflow-hidden flex flex-col quizlet-popup-drop-in"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Floating top-right Close (X) stays anchored while inner content scrolls */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tùy chọn"
            className="absolute top-4 right-5 z-20 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A4366] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Inner Scrollable Area */}
          <div className="flex-1 overflow-y-auto quizlet-modal-scroll px-8 pt-7 pb-6">
            <h2 className="font-hurme text-[30px] font-bold tracking-tight text-[#282E3E] dark:text-white pr-12 pb-2">
              Tùy chọn
            </h2>

            <div className="divide-y divide-[#EDEFF4] dark:divide-[#2E3856]">
              {/* 1. Sắp xếp thẻ ghi nhớ */}
              <div className="py-[22px]">
                <button
                  type="button"
                  onClick={() => setSortingExpanded((prev) => !prev)}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                    Sắp xếp thẻ ghi nhớ
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF] shrink-0">
                    {!sortingExpanded && <span>{activeSortingLabel}</span>}
                    {sortingExpanded ? (
                      <ChevronUp className="w-4 h-4 text-[#282E3E] dark:text-white" strokeWidth={2.3} />
                    ) : (
                      <ChevronDown className="w-4 h-4" strokeWidth={2.3} />
                    )}
                  </span>
                </button>

                {sortingExpanded && (
                  <div className="mt-5 space-y-5">
                    {SORTING_MODES.map((mode) => {
                      const active = sortingMode === mode.key;
                      return (
                        <button
                          key={mode.key}
                          type="button"
                          onClick={() => onChangeSortingMode(mode.key)}
                          className="w-full flex items-center justify-between gap-4 text-left group cursor-pointer"
                        >
                          <div className="flex-1">
                            <span className="text-[15px] font-bold text-[#586380] dark:text-[#C4CBE0] group-hover:text-[#282E3E] dark:group-hover:text-white transition">
                              {mode.title}
                            </span>
                            <p className="text-[12px] font-normal text-[#7B839B] dark:text-[#A8B1D1] mt-1 leading-relaxed">
                              {mode.description}
                            </p>
                          </div>
                          <span
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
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

              {/* 2. Thẻ mới mỗi ngày */}
              <div className="py-[22px] flex items-center justify-between gap-6">
                <div className="min-w-0">
                  <div className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                    Thẻ mới mỗi ngày
                  </div>
                  <div className="text-[12px] font-normal text-[#586380] dark:text-[#A8B1D1] mt-1 leading-relaxed">
                    Thêm nhiều thẻ hơn sẽ khiến các phiên ôn tập sau này lâu hơn.{' '}
                    <button
                      type="button"
                      onClick={() => setShowNewCardsTip((prev) => !prev)}
                      className="font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:underline cursor-pointer"
                    >
                      Tìm hiểu thêm
                    </button>
                  </div>
                  {showNewCardsTip && (
                    <p className="mt-2.5 text-[12px] text-[#586380] dark:text-[#A8B1D1] bg-[#F6F7FB] dark:bg-[#2E3856]/70 px-3 py-2 rounded-xl">
                      Giới hạn số lượng thẻ mới học mỗi ngày giúp duy trì khối lượng ôn tập vừa phải cho các ngày tiếp theo.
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
                  aria-label="Thẻ mới mỗi ngày"
                  className="w-[112px] h-[44px] px-4 rounded-xl bg-[#F6F7FB] dark:bg-[#2E3856] border-2 border-transparent focus:border-[#94A1FF] text-[15px] font-bold text-[#282E3E] dark:text-white focus:outline-none tabular-nums shrink-0"
                />
              </div>

              {/* 3. Chuyển văn bản thành lời nói */}
              <div className="py-[22px] flex items-center justify-between gap-6">
                <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                  Chuyển văn bản thành lời nói
                </span>
                <div className="pr-1">
                  <OptionSwitch
                    checked={Boolean(autoPlayTts)}
                    onChange={onChangeAutoPlayTts}
                    ariaLabel="Chuyển văn bản thành lời nói"
                  />
                </div>
              </div>

              {/* 4. Mặt trước (blue text dropdown matching Screenshot 4) */}
              <div className="py-[22px] flex items-center justify-between gap-6">
                <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                  Mặt trước
                </span>
                <div className="relative" ref={frontMenuRef}>
                  <button
                    type="button"
                    onClick={() => setFrontMenuOpen((p) => !p)}
                    className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#4255FF] hover:text-[#3446E1] dark:text-[#8E9BFF] transition cursor-pointer"
                  >
                    <span>{frontSide === 'definition' ? 'Định nghĩa' : 'Thuật ngữ'}</span>
                    <ChevronDown className="w-4 h-4" strokeWidth={2.3} />
                  </button>

                  {frontMenuOpen && (
                    <div className="absolute right-0 mt-2.5 w-48 rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_10px_32px_rgba(40,46,62,0.14)] py-2 z-30">
                      <button
                        type="button"
                        onClick={() => {
                          onChangeFrontSide('term');
                          setFrontMenuOpen(false);
                        }}
                        className={`w-full px-4 py-2.5 text-left text-[14px] font-semibold hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors cursor-pointer ${
                          frontSide === 'term'
                            ? 'bg-[#F3F4F9] dark:bg-[#2E3856] text-[#282E3E] dark:text-white'
                            : 'text-[#586380] dark:text-[#A8B1D1]'
                        }`}
                      >
                        Thuật ngữ
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onChangeFrontSide('definition');
                          setFrontMenuOpen(false);
                        }}
                        className={`w-full px-4 py-2.5 text-left text-[14px] font-semibold hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors cursor-pointer ${
                          frontSide === 'definition'
                            ? 'bg-[#F3F4F9] dark:bg-[#2E3856] text-[#282E3E] dark:text-white'
                            : 'text-[#586380] dark:text-[#A8B1D1]'
                        }`}
                      >
                        Định nghĩa
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* 5. Phím tắt bàn phím (single-column FSRS table matching Screenshot 4) */}
              <div className="py-[22px]">
                <button
                  type="button"
                  onClick={() => setShortcutsExpanded((prev) => !prev)}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                    Phím tắt bàn phím
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF]">
                    <span>{shortcutsExpanded ? 'Ẩn' : 'Xem'}</span>
                    {shortcutsExpanded ? (
                      <ChevronUp className="w-4 h-4" strokeWidth={2.3} />
                    ) : (
                      <ChevronDown className="w-4 h-4" strokeWidth={2.3} />
                    )}
                  </span>
                </button>

                {shortcutsExpanded && (
                  <div className="mt-4 divide-y divide-[#F1F3F8] dark:divide-[#2E3856]">
                    {FSRS_SHORTCUTS.map((item) => (
                      <div
                        key={item.label}
                        className="py-3.5 flex items-center justify-between gap-4"
                      >
                        <span className="text-[14px] font-medium text-[#282E3E] dark:text-white">
                          {item.label}
                        </span>
                        <kbd
                          className={`inline-flex items-center justify-center h-[29px] rounded-[5px] bg-white dark:bg-[#171936] border-2 border-[#B8C0D6] dark:border-[#4B5884] text-[12px] font-semibold text-[#646E8C] dark:text-[#CBD5E1] shrink-0 ${
                            item.wide ? 'px-2.5' : 'min-w-[29px] px-1.5'
                          }`}
                        >
                          {item.keyLabel}
                        </kbd>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 6. Footer: Privacy (left) & Reset Spaced Repetition (right) matching Screenshot 2 */}
              <div className="pt-[22px] pb-1">
                <div className="flex items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => setPrivacyOpen((p) => !p)}
                    className="text-[14.5px] font-bold text-[#4255FF] hover:text-[#3446E1] dark:text-[#8E9BFF] transition cursor-pointer"
                  >
                    Chính sách quyền riêng tư
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetConfirmOpen(true)}
                    className="text-[14.5px] font-bold text-[#C81E32] hover:text-[#A91829] dark:text-[#FF725B] transition cursor-pointer"
                  >
                    Đặt lại Lặp lại ngắt quãng
                  </button>
                </div>
                {privacyOpen && (
                  <p className="mt-2.5 text-[12.5px] text-[#586380] dark:text-[#A8B1D1] leading-relaxed">
                    Tiến độ học tập và dữ liệu phân loại thẻ của bạn chỉ được sử dụng để cá nhân hóa lộ trình ôn tập trên ELearner và không chia sẻ cho bên thứ ba.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{ backgroundColor: 'rgba(40, 46, 62, 0.56)' }}
      className="fixed inset-0 z-50 overflow-y-auto quizlet-popup-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="min-h-full flex items-start justify-center p-4 sm:py-[70px]"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          className="w-full max-w-[652px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-2xl overflow-visible quizlet-popup-drop-in"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-8 pt-[32px] pb-3 gap-4">
            <h2 className="font-hurme text-[30px] font-bold tracking-tight text-[#282E3E] dark:text-white translate-y-[3px]">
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

          {/* BROWSING & BASIC SORTING OPTIONS LAYOUT */}
          <div className="px-8 pb-8 divide-y divide-[#EDEFF4] dark:divide-[#2E3856]">
              <div className="pt-5 pb-[32px] space-y-7">
                <div>
                  <button
                    type="button"
                    onClick={() => setSortingExpanded((prev) => !prev)}
                    className="w-full flex items-center justify-between gap-4 text-left py-0.5 cursor-pointer"
                  >
                    <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                      Sắp xếp thẻ ghi nhớ
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#282E3E] dark:text-[#CBD5E1] shrink-0">
                      {sortingExpanded ? (
                        <ChevronUp className="w-5 h-5" strokeWidth={2.2} />
                      ) : (
                        <ChevronDown className="w-5 h-5" strokeWidth={2.2} />
                      )}
                    </span>
                  </button>

                  {sortingExpanded && (
                    <div className="mt-5 space-y-5">
                      {SORTING_MODES.map((mode) => {
                        const active = sortingMode === mode.key;
                        const requiresLogin = mode.key === 'fsrs' && !isAuthenticated;
                        return (
                          <button
                            key={mode.key}
                            type="button"
                            onClick={() => onChangeSortingMode(mode.key)}
                            className="w-full flex items-center justify-between gap-4 text-left group cursor-pointer"
                          >
                            <div className="flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[15px] font-bold text-[#586380] dark:text-[#C4CBE0] group-hover:text-[#282E3E] dark:group-hover:text-white transition">
                                  {mode.title}
                                </span>
                                {requiresLogin && (
                                  <span className="text-[12px] font-medium text-[#D97706]">
                                    (Cần đăng nhập)
                                  </span>
                                )}
                              </div>
                              <p className="text-[12px] font-normal text-[#7B839B] dark:text-[#A8B1D1] mt-1 leading-relaxed">
                                {mode.description}
                              </p>
                            </div>
                            <span
                              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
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

                <div className="flex items-center justify-between gap-6">
                  <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                    Chỉ học thuật ngữ có gắn sao
                  </span>
                  <div className="pr-1">
                    <OptionSwitch
                      checked={Boolean(studyStarredOnly)}
                      onChange={onChangeStudyStarredOnly}
                      disabled={starredCount === 0 && !studyStarredOnly}
                      ariaLabel="Chỉ học thuật ngữ có gắn sao"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-6">
                  <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                    Mặt trước
                  </span>
                  <div className="relative" ref={frontMenuRef}>
                    <button
                      type="button"
                      onClick={() => setFrontMenuOpen((p) => !p)}
                      className="h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A4366] text-[14px] font-bold text-[#282E3E] dark:text-white inline-flex items-center gap-2 transition cursor-pointer"
                    >
                      <span>{frontSide === 'definition' ? 'Định nghĩa' : 'Thuật ngữ'}</span>
                      <ChevronDown className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1]" />
                    </button>

                    {frontMenuOpen && (
                      <div className="absolute right-0 mt-2 w-44 rounded-xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(40,46,62,0.12)] py-1.5 z-30">
                        <button
                          type="button"
                          onClick={() => {
                            onChangeFrontSide('term');
                            setFrontMenuOpen(false);
                          }}
                          className={`w-full px-4 py-2 text-left text-[14px] font-semibold hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors ${
                            frontSide === 'term'
                              ? 'bg-[#F3F4F9] dark:bg-[#2E3856] text-[#282E3E] dark:text-white'
                              : 'text-[#586380] dark:text-[#A8B1D1]'
                          }`}
                        >
                          Thuật ngữ
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onChangeFrontSide('definition');
                            setFrontMenuOpen(false);
                          }}
                          className={`w-full px-4 py-2 text-left text-[14px] font-semibold hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors ${
                            frontSide === 'definition'
                              ? 'bg-[#F3F4F9] dark:bg-[#2E3856] text-[#282E3E] dark:text-white'
                              : 'text-[#586380] dark:text-[#A8B1D1]'
                          }`}
                        >
                          Định nghĩa
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-6">
                  <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                    Hiển thị cả hai mặt của thẻ
                  </span>
                  <div className="pr-1">
                    <OptionSwitch
                      checked={Boolean(showBothSides)}
                      onChange={onChangeShowBothSides}
                      ariaLabel="Hiển thị cả hai mặt của thẻ"
                    />
                  </div>
                </div>
              </div>

              <div className="py-[36px]">
                <button
                  type="button"
                  onClick={() => setShortcutsExpanded((prev) => !prev)}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                    Phím tắt bàn phím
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
                  <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-8">
                    <div>
                      {LEFT_SHORTCUTS.map((item, idx) => (
                        <div
                          key={item.label}
                          className={`py-3.5 flex items-center justify-between gap-3 ${
                            idx < LEFT_SHORTCUTS.length - 1
                              ? 'border-b border-[#F1F3F8] dark:border-[#2E3856]'
                              : ''
                          }`}
                        >
                          <span className="text-[14px] font-medium text-[#282E3E] dark:text-white">
                            {item.label}
                          </span>
                          {item.multiline ? (
                            <kbd className="inline-flex flex-col items-center justify-center px-3 py-1 rounded-[5px] bg-white dark:bg-[#171936] border-2 border-[#B8C0D6] dark:border-[#4B5884] text-[11.5px] font-semibold text-[#646E8C] dark:text-[#CBD5E1] leading-[1.15] text-center shrink-0">
                              <span>Phím</span>
                              <span>cách</span>
                            </kbd>
                          ) : (
                            <kbd className="inline-flex items-center justify-center min-w-[29px] h-[29px] px-1.5 rounded-[5px] bg-white dark:bg-[#171936] border-2 border-[#B8C0D6] dark:border-[#4B5884] text-[12px] font-semibold text-[#646E8C] dark:text-[#CBD5E1] shrink-0">
                              {item.keyLabel}
                            </kbd>
                          )}
                        </div>
                      ))}
                    </div>

                    <div>
                      {RIGHT_SHORTCUTS.map((item, idx) => (
                        <div
                          key={item.label}
                          className={`py-3.5 flex items-center justify-between gap-3 ${
                            idx < RIGHT_SHORTCUTS.length - 1
                              ? 'border-b border-[#F1F3F8] dark:border-[#2E3856]'
                              : ''
                          }`}
                        >
                          <span className="text-[14px] font-medium text-[#282E3E] dark:text-white leading-snug">
                            {item.label}
                          </span>
                          <kbd className="inline-flex items-center justify-center min-w-[29px] h-[29px] px-1.5 rounded-[5px] bg-white dark:bg-[#171936] border-2 border-[#B8C0D6] dark:border-[#4B5884] text-[12px] font-semibold text-[#646E8C] dark:text-[#CBD5E1] shrink-0">
                            {item.keyLabel}
                          </kbd>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="py-[36px] flex items-center justify-between gap-6">
                <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                  Chuyển văn bản thành lời nói
                </span>
                <div className="pr-1">
                  <OptionSwitch
                    checked={Boolean(autoPlayTts)}
                    onChange={onChangeAutoPlayTts}
                    ariaLabel="Chuyển văn bản thành lời nói"
                  />
                </div>
              </div>

              <div className="py-[36px]">
                <button
                  type="button"
                  onClick={() => {
                    onRestart();
                    onClose();
                  }}
                  className="text-[15px] font-bold text-[#E0433E] hover:text-[#C5302B] dark:text-[#FF725B] transition cursor-pointer"
                >
                  Khởi động lại Thẻ ghi nhớ
                </button>
              </div>

              <div className="pt-[36px] pb-1">
                <button
                  type="button"
                  onClick={() => setPrivacyOpen((p) => !p)}
                  className="text-[15px] font-bold text-[#4255FF] hover:text-[#3446E1] dark:text-[#8E9BFF] transition cursor-pointer"
                >
                  Chính sách quyền riêng tư
                </button>
                {privacyOpen && (
                  <p className="mt-2.5 text-[13px] text-[#586380] dark:text-[#A8B1D1] leading-relaxed">
                    Tiến độ học tập và dữ liệu phân loại thẻ của bạn chỉ được sử dụng để cá nhân hóa lộ trình ôn tập trên ELearner và không chia sẻ cho bên thứ ba.
                  </p>
                )}
              </div>
            </div>
        </div>
      </div>
    </div>
  );
}
