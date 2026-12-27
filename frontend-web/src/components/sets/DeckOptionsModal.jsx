import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';

function OptionSwitch({ checked, onChange, disabled = false, ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => !disabled && onChange?.()}
      className={`inline-flex items-center select-none focus:outline-none ${
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <span
        className={`relative w-[34px] h-[16px] rounded-full transition-colors inline-flex items-center ${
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
      </span>
    </button>
  );
}

const LEFT_SHORTCUTS = [
  { label: 'Đã biết', keyLabel: '→' },
  { label: 'Đang học', keyLabel: '←' },
  { label: 'Lật', keyLabel: 'Phím\ncách', multiline: true },
  { label: 'Gắn sao', keyLabel: 'S' },
  { label: 'Sửa', keyLabel: 'E' },
];

const RIGHT_SHORTCUTS = [
  { label: 'Trộn thẻ', keyLabel: 'H' },
  { label: 'Âm thanh', keyLabel: 'A' },
  { label: 'Trả lời bằng thuật ngữ', keyLabel: 'T' },
  { label: 'Trả lời bằng định nghĩa', keyLabel: 'D' },
];

/**
 * Quizlet-style Flashcard Deck Options Modal ("Tùy chọn") for SetDetailPage,
 * using page-level outer scroll (single scrollbar) matching Images 3, 4 & 5.
 */
export default function DeckOptionsModal({
  open,
  autoSpeak,
  onToggleAutoSpeak,
  startWithDef,
  onToggleStartWithDef,
  trackProgress = false,
  onToggleTrackProgress,
  studyStarredOnly = false,
  onToggleStudyStarredOnly,
  starredCount = 0,
  onResetDeck,
  onClose,
}) {
  const [frontMenuOpen, setFrontMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const frontMenuRef = useRef(null);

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

  useEffect(() => {
    if (!open) {
      setFrontMenuOpen(false);
      setShortcutsOpen(false);
      setPrivacyOpen(false);
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="min-h-full flex items-start justify-center p-4 sm:py-[60px]"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          className="w-full max-w-[624px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-2xl overflow-visible animate-slide-next"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header (+5px down -> pt-[29px], title +1 size -> 30px) */}
          <div className="px-8 pt-[29px] pb-3 flex items-center justify-between gap-4">
            <h2 className="font-hurme text-[30px] font-bold tracking-tight text-[#282E3E] dark:text-white">
              Tùy chọn
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A4366] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-8 pb-8 divide-y divide-[#EDEFF4] dark:divide-[#2E3856]">
            {/* 1. Track progress + Starred only + Front side */}
            <div className="pt-5 pb-[30px] space-y-7">
              {/* Theo dõi tiến độ */}
              <div className="flex items-start justify-between gap-6">
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                    Theo dõi tiến độ
                  </p>
                  <p className="mt-1.5 text-[13.5px] font-normal text-[#586380] dark:text-[#A8B1D1] leading-relaxed">
                    Sắp xếp các thẻ ghi nhớ của bạn để theo dõi những gì bạn đã biết và những gì đang học. Tắt tính năng theo dõi tiến độ nếu bạn muốn nhanh chóng ôn lại các thẻ ghi nhớ.
                  </p>
                </div>
                <div className="pt-1 pr-1">
                  <OptionSwitch
                    checked={Boolean(trackProgress)}
                    onChange={onToggleTrackProgress}
                    ariaLabel="Theo dõi tiến độ"
                  />
                </div>
              </div>

              {/* Chỉ học thuật ngữ có gắn sao */}
              <div className="flex items-center justify-between gap-6">
                <p className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                  Chỉ học thuật ngữ có gắn sao
                </p>
                <div className="pr-1">
                  <OptionSwitch
                    checked={Boolean(studyStarredOnly)}
                    disabled={starredCount === 0 && !studyStarredOnly}
                    onChange={onToggleStudyStarredOnly}
                    ariaLabel="Chỉ học thuật ngữ có gắn sao"
                  />
                </div>
              </div>

              {/* Mặt trước */}
              <div className="flex items-center justify-between gap-6">
                <p className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                  Mặt trước
                </p>

                <div className="relative" ref={frontMenuRef}>
                  <button
                    type="button"
                    onClick={() => setFrontMenuOpen((p) => !p)}
                    className="h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A4366] text-[14px] font-bold text-[#282E3E] dark:text-white inline-flex items-center gap-2 transition cursor-pointer"
                  >
                    <span>{startWithDef ? 'Định nghĩa' : 'Thuật ngữ'}</span>
                    <ChevronDown className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1]" />
                  </button>

                  {frontMenuOpen && (
                    <div className="absolute right-0 mt-2 w-44 rounded-xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(40,46,62,0.12)] py-1.5 z-30">
                      <button
                        type="button"
                        onClick={() => {
                          if (startWithDef) onToggleStartWithDef?.();
                          setFrontMenuOpen(false);
                        }}
                        className={`w-full px-4 py-2 text-left text-[14px] font-semibold hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors ${
                          !startWithDef
                            ? 'bg-[#F3F4F9] dark:bg-[#2E3856] text-[#282E3E] dark:text-white'
                            : 'text-[#586380] dark:text-[#A8B1D1]'
                        }`}
                      >
                        Thuật ngữ
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!startWithDef) onToggleStartWithDef?.();
                          setFrontMenuOpen(false);
                        }}
                        className={`w-full px-4 py-2 text-left text-[14px] font-semibold hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors ${
                          startWithDef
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
            </div>

            {/* 2. Phím tắt bàn phím (+10px more divider spacing -> py-[36px], dark text + thick gray keycap borders) */}
            <div className="py-[36px]">
              <button
                type="button"
                onClick={() => setShortcutsOpen((p) => !p)}
                className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
              >
                <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                  Phím tắt bàn phím
                </span>
                <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF]">
                  <span>{shortcutsOpen ? 'Ẩn' : 'Xem'}</span>
                  {shortcutsOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>

              {shortcutsOpen && (
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-8">
                  {/* Left Column */}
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

                  {/* Right Column */}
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

            {/* 3. Chuyển văn bản thành lời nói (+10px more divider spacing -> py-[36px]) */}
            <div className="py-[36px] flex items-center justify-between gap-6">
              <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                Chuyển văn bản thành lời nói
              </span>
              <div className="pr-1">
                <OptionSwitch
                  checked={Boolean(autoSpeak)}
                  onChange={onToggleAutoSpeak}
                  ariaLabel="Chuyển văn bản thành lời nói"
                />
              </div>
            </div>

            {/* 4. Khởi động lại Thẻ ghi nhớ (+10px more divider spacing -> py-[36px]) */}
            <div className="py-[36px]">
              <button
                type="button"
                onClick={() => {
                  onResetDeck?.();
                  onClose();
                }}
                className="text-[15px] font-bold text-[#E0433E] hover:text-[#C5302B] dark:text-[#FF725B] transition cursor-pointer"
              >
                Khởi động lại Thẻ ghi nhớ
              </button>
            </div>

            {/* 5. Chính sách quyền riêng tư */}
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
