import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Volume2, VolumeX, X } from 'lucide-react';

export const DEFAULT_BLAST_LIVE_OPTIONS = {
  promptSide: 'DEFINITION', // 'DEFINITION' | 'TERM'
  playerAudio: true,
  asteroidSpeed: 'NORMAL', // 'SLOW' | 'NORMAL' | 'FAST'
  numberOfAnswers: 4, // 3 | 4 | 5 | 6
  gameDurationSec: 60, // 30 | 60 | 90 | 120 | 150 | 180
};

function BlastOptionPillDropdown({
  value,
  options,
  openKey,
  id,
  setOpenKey,
  onChange,
  minWidthClass = 'min-w-[112px]',
  menuWidthClass = 'w-[241px]',
  alignUp = false,
}) {
  const isOpen = openKey === id;
  const triggerRef = useRef(null);
  const [menuPos, setMenuPos] = useState(null);
  const selected = options.find((opt) => String(opt.value) === String(value)) || options[0];

  useEffect(() => {
    if (!isOpen || !triggerRef.current) {
      setMenuPos(null);
      return undefined;
    }
    const updatePosition = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const approxHeight = options.length * 44 + 16;
      const shouldOpenUp =
        alignUp || rect.bottom + 8 + approxHeight > window.innerHeight - 16;
      setMenuPos({
        left: Math.min(rect.left, window.innerWidth - 268),
        top: shouldOpenUp ? rect.top - 8 : rect.bottom + 8,
        openUp: shouldOpenUp,
      });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, alignUp, options.length]);

  return (
    <div className="relative inline-flex items-center shrink-0" onClick={(e) => e.stopPropagation()}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpenKey(isOpen ? null : id)}
        className={`font-hurme h-[40px] px-[16px] ${minWidthClass} rounded-full border-[1.64px] text-[14px] font-semibold leading-[20px] inline-flex items-center justify-center gap-[8px] transition cursor-pointer select-none whitespace-nowrap ${
          isOpen
            ? 'bg-[#EDEFFF] border-[#A8B1FF] text-[#4255FF] dark:bg-[#272B5E] dark:border-[#6366F1] dark:text-[#A5B4FC]'
            : 'bg-[#F6F7FB] hover:bg-[#EDEFF4] border-transparent text-[#586380] dark:bg-[#171936] dark:hover:bg-[#2E3856] dark:text-[#C4CBE0]'
        }`}
      >
        <span>{selected?.label}</span>
        <ChevronDown
          className={`w-[16px] h-[16px] shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[#4255FF]' : 'text-[#586380] dark:text-[#A8B1D1]'
          }`}
          strokeWidth={2.2}
        />
      </button>

      {isOpen &&
        menuPos &&
        createPortal(
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: `${menuPos.left}px`,
              top: `${menuPos.top}px`,
              transform: menuPos.openUp ? 'translateY(-100%)' : 'none',
            }}
            className={`${menuWidthClass} rounded-[16px] bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(40,46,62,0.14)] py-[6px] z-[70]`}
          >
            {options.map((opt) => {
              const active = String(opt.value) === String(value);
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpenKey(null);
                  }}
                  className={`font-hurme w-full pl-[21px] pr-[20px] py-[10px] text-left text-[14px] font-semibold leading-[20px] transition cursor-pointer ${
                    active
                      ? 'bg-[#F6F7FB] text-[#586380] dark:bg-[#2E3856] dark:text-[#C4CBE0]'
                      : 'text-[#586380] hover:bg-[#F6F7FB] dark:text-[#C4CBE0] dark:hover:bg-[#2E3856]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}

/**
 * Blast Live Game Options modal styled to exact reference pixel measurements.
 */
export default function BlastLiveOptionsModal({
  initialOptions = DEFAULT_BLAST_LIVE_OPTIONS,
  initialVolume = 65,
  onClose,
  onApply,
}) {
  const [draft, setDraft] = useState({
    ...DEFAULT_BLAST_LIVE_OPTIONS,
    ...initialOptions,
  });
  const [vol, setVol] = useState(initialVolume);
  const [openDropdown, setOpenDropdown] = useState(null);

  const answerSideValue = draft.promptSide === 'TERM' ? 'DEFINITION' : 'TERM';

  return (
    <div
      className="quizlet-popup-backdrop fixed inset-0 z-50 bg-[#282E3E]/60 flex items-start justify-center pt-[80px] pb-[90px] px-4"
      onClick={() => {
        setOpenDropdown(null);
        onClose?.();
      }}
    >
      <div
        className="quizlet-popup-drop-in font-hurme relative max-w-[784px] w-full max-h-[calc(100vh-170px)] rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_24px_60px_rgba(10,8,45,0.28)] overflow-hidden flex flex-col"
        onClick={(e) => {
          e.stopPropagation();
          if (openDropdown) setOpenDropdown(null);
        }}
      >
        <button
          type="button"
          onClick={() => {
            setOpenDropdown(null);
            onClose?.();
          }}
          aria-label="Đóng"
          className="absolute top-5 right-6 z-20 w-10 h-10 rounded-full bg-[#F6F7FB]/90 hover:bg-[#EDEFF4] dark:bg-[#2E3856]/80 dark:hover:bg-[#3A466B] text-[#586380] hover:text-[#2E3856] dark:text-[#A8B1D1] dark:hover:text-white flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-6 h-6" strokeWidth={2.05} />
        </button>

        {/* Scrollable Options Body */}
        <div className="relative flex-1 overflow-y-auto modal-soft-scrollbar px-[32px] pt-[48px] pb-6">
          <h2 className="font-hurme text-[32px] font-bold leading-[40px] text-[#282E3E] dark:text-white text-left">
            Tùy chọn trò chơi
          </h2>

          <div className="mt-[28px] space-y-[24px]">
            {/* 1. Hỏi bằng */}
            <div className="min-h-[40px] flex items-center justify-between gap-4">
              <p className="font-hurme text-[16px] font-normal leading-[26px] text-[#282E3E] dark:text-white text-left">
                Hỏi bằng
              </p>
              <BlastOptionPillDropdown
                id="promptSide"
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                value={draft.promptSide}
                minWidthClass="min-w-[130px]"
                menuWidthClass="w-[241px]"
                options={[
                  { value: 'DEFINITION', label: 'Định nghĩa' },
                  { value: 'TERM', label: 'Thuật ngữ' },
                ]}
                onChange={(val) => setDraft((prev) => ({ ...prev, promptSide: val }))}
              />
            </div>

            {/* 2. Trả lời bằng */}
            <div className="min-h-[40px] flex items-center justify-between gap-4">
              <p className="font-hurme text-[16px] font-normal leading-[26px] text-[#282E3E] dark:text-white text-left">
                Trả lời bằng
              </p>
              <BlastOptionPillDropdown
                id="answerSide"
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                value={answerSideValue}
                minWidthClass="min-w-[130px]"
                menuWidthClass="w-[241px]"
                options={[
                  { value: 'TERM', label: 'Thuật ngữ' },
                  { value: 'DEFINITION', label: 'Định nghĩa' },
                ]}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    promptSide: val === 'TERM' ? 'DEFINITION' : 'TERM',
                  }))
                }
              />
            </div>

            {/* 3. Âm thanh của người chơi */}
            <div className="min-h-[40px] flex items-center justify-between gap-4">
              <p className="font-hurme text-[16px] font-normal leading-[26px] text-[#282E3E] dark:text-white text-left">
                Âm thanh của người chơi
              </p>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(draft.playerAudio)}
                onClick={() =>
                  setDraft((prev) => ({ ...prev, playerAudio: !prev.playerAudio }))
                }
                className={`relative w-[34px] h-[16px] rounded-full transition-colors inline-flex items-center shrink-0 cursor-pointer focus:outline-none ${
                  draft.playerAudio
                    ? 'bg-[#C8CEFF] dark:bg-[#3A466B]'
                    : 'bg-[#D9DDE8] dark:bg-[#2E3856]'
                }`}
              >
                <span
                  className={`pointer-events-none w-[22px] h-[22px] rounded-full transition-all duration-200 ${
                    draft.playerAudio
                      ? 'translate-x-[15px] bg-[#4255FF] shadow-[0_2px_6px_rgba(66,85,255,0.45)]'
                      : '-translate-x-[3px] bg-white border border-[#C8CEDE] shadow-[0_1px_4px_rgba(40,46,62,0.18)]'
                  }`}
                />
              </button>
            </div>

            {/* 4. Âm thanh */}
            <div className="min-h-[40px] flex items-center justify-between gap-4">
              <p className="font-hurme text-[16px] font-normal leading-[26px] text-[#282E3E] dark:text-white text-left">
                Âm thanh
              </p>
              <div className="flex items-center gap-3.5 w-[184px]">
                <button
                  type="button"
                  onClick={() => setVol((prev) => (prev === 0 ? 65 : 0))}
                  aria-label={vol === 0 ? 'Bật âm thanh' : 'Tắt âm thanh'}
                  className="text-[#586380] hover:text-[#4255FF] dark:text-[#A8B1D1] transition cursor-pointer shrink-0"
                >
                  {vol === 0 ? (
                    <VolumeX className="w-[18px] h-[18px]" strokeWidth={2.2} />
                  ) : (
                    <Volume2 className="w-[18px] h-[18px] text-[#4255FF]" strokeWidth={2.2} />
                  )}
                </button>
                <div className="relative flex-1 h-6 flex items-center">
                  <div className="w-full h-[6px] rounded-full bg-[#DCE2FF] dark:bg-[#2E3856] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#4255FF] transition-all duration-75"
                      style={{ width: `${vol}%` }}
                    />
                  </div>
                  <div
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[18px] h-[18px] rounded-full bg-white border-2 border-[#4255FF] shadow-[0_2px_6px_rgba(66,85,255,0.28)] transition-all duration-75"
                    style={{ left: `${vol}%` }}
                  />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={vol}
                    onChange={(e) => setVol(Number(e.target.value))}
                    aria-label="Âm lượng"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* 5. Tốc độ tiểu hành tinh */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-hurme text-[16px] font-normal leading-[26px] text-[#282E3E] dark:text-white text-left">
                  Tốc độ tiểu hành tinh
                </p>
                <p className="mt-[6px] font-hurme text-[14px] font-normal leading-[20px] text-[#282E3E] dark:text-[#D9DDE8] text-left">
                  Thay đổi tốc độ di chuyển của các tiểu hành tinh
                </p>
              </div>
              <BlastOptionPillDropdown
                id="asteroidSpeed"
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                minWidthClass="min-w-[112px]"
                menuWidthClass="w-[241px]"
                alignUp
                value={draft.asteroidSpeed}
                options={[
                  { value: 'SLOW', label: 'Chậm' },
                  { value: 'NORMAL', label: 'Thường' },
                  { value: 'FAST', label: 'Nhanh' },
                ]}
                onChange={(val) => setDraft((prev) => ({ ...prev, asteroidSpeed: val }))}
              />
            </div>

            {/* 6. Số câu trả lời */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-hurme text-[16px] font-normal leading-[26px] text-[#282E3E] dark:text-white text-left">
                  Số câu trả lời
                </p>
                <p className="mt-[6px] font-hurme text-[14px] font-normal leading-[20px] text-[#282E3E] dark:text-[#D9DDE8] text-left">
                  Chọn số phương án trả lời để hiển thị cùng một lúc
                </p>
              </div>
              <BlastOptionPillDropdown
                id="numberOfAnswers"
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                minWidthClass="min-w-[68px]"
                menuWidthClass="w-[241px]"
                alignUp
                value={draft.numberOfAnswers}
                options={[3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, numberOfAnswers: Number(val) }))
                }
              />
            </div>

            {/* 7. Thời lượng trò chơi */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-hurme text-[16px] font-normal leading-[26px] text-[#282E3E] dark:text-white text-left">
                  Thời lượng trò chơi
                </p>
                <p className="mt-[6px] font-hurme text-[14px] font-normal leading-[20px] text-[#282E3E] dark:text-[#D9DDE8] text-left">
                  Chọn xem bạn có bao nhiêu thời gian để ghi điểm
                </p>
              </div>
              <BlastOptionPillDropdown
                id="gameDurationSec"
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                minWidthClass="min-w-[84px]"
                menuWidthClass="w-[241px]"
                alignUp
                value={draft.gameDurationSec}
                options={[
                  { value: 30, label: '30s' },
                  { value: 60, label: '60s' },
                  { value: 90, label: '90s' },
                  { value: 120, label: '120 giây' },
                  { value: 150, label: '150 giây' },
                  { value: 180, label: '180 giây' },
                ]}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, gameDurationSec: Number(val) }))
                }
              />
            </div>
          </div>
        </div>

        {/* Sticky Bottom Footer */}
        <div className="relative px-[32px] pt-[16px] pb-[16px] border-t border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={() => {
              setOpenDropdown(null);
              onApply?.(draft, vol);
            }}
            className="font-hurme h-[40px] px-[20px] rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-semibold transition cursor-pointer"
          >
            Lưu
          </button>
        </div>
      </div>
    </div>
  );
}
