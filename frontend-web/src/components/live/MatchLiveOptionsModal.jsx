import React, { useState } from 'react';
import { Check, ChevronDown, Volume2, VolumeX, X } from 'lucide-react';

export const DEFAULT_MATCH_LIVE_OPTIONS = {
  hiddenCards: false, // false = Normal Match, true = Memory Mode (face-down cards)
  numberOfWinners: 1, // 1 | 2 | 3
  mascotTheme: 'ANIMALS', // 'ANIMALS' | 'SPACE' | 'NATURE'
  numberOfRounds: 3, // 1 | 3 | 5
  playerAudio: true,
};

function MatchOptionPillDropdown({
  value,
  options,
  openKey,
  id,
  setOpenKey,
  onChange,
  alignUp = false,
}) {
  const isOpen = openKey === id;
  const selected = options.find((opt) => String(opt.value) === String(value)) || options[0];

  return (
    <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpenKey(isOpen ? null : id)}
        className={`h-[42px] px-4 rounded-full text-[14px] font-bold inline-flex items-center gap-2 transition cursor-pointer ${
          isOpen
            ? 'bg-[#ECEFFF] text-[#4255FF] dark:bg-[#2E3856] dark:text-white'
            : 'bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#171936] text-[#454F6B] dark:text-[#D9DDE8]'
        }`}
      >
        <span>{selected?.label}</span>
        <ChevronDown
          className={`w-4 h-4 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[#4255FF]' : 'text-[#586380] dark:text-[#A8B1D1]'
          }`}
        />
      </button>

      {isOpen && (
        <div
          className={`absolute right-0 ${
            alignUp ? 'bottom-full mb-2' : 'top-full mt-2'
          } min-w-[165px] rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_32px_rgba(40,46,62,0.14)] py-2 z-40`}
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
                className={`w-full px-4 py-2.5 text-left text-[14px] font-bold flex items-center justify-between gap-3 transition cursor-pointer ${
                  active
                    ? 'text-[#4255FF] bg-[#ECEFFF]/60 dark:bg-[#2E3856] dark:text-white'
                    : 'text-[#454F6B] dark:text-[#D9DDE8] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856]'
                }`}
              >
                <span>{opt.label}</span>
                {active && <Check className="w-4 h-4 shrink-0" strokeWidth={2.6} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Quizlet-faithful Multiplayer Match Game Options modal matching Blast Live's modal dimensions & typography.
 * Rows:
 * 1. Ẩn thẻ (Hidden cards — Memory Mode toggle)
 * 2. Số người chiến thắng (Number of winners)
 * 3. Chủ đề linh vật (Mascot theme)
 * 4. Số vòng chơi (Number of rounds: 1 | 3 | 5)
 * 5. Âm thanh người chơi (Player audio toggle)
 * 6. Âm thanh (Audio volume slider)
 */
export default function MatchLiveOptionsModal({
  initialOptions = DEFAULT_MATCH_LIVE_OPTIONS,
  initialVolume = 65,
  onClose,
  onApply,
}) {
  const [draft, setDraft] = useState({
    ...DEFAULT_MATCH_LIVE_OPTIONS,
    ...initialOptions,
  });
  const [vol, setVol] = useState(initialVolume);
  const [openDropdown, setOpenDropdown] = useState(null);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A082D]/45 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative max-w-[764px] w-full max-h-[490px] h-[490px] rounded-[20px] bg-white dark:bg-[#202140] shadow-[0_24px_60px_rgba(10,8,45,0.28)] overflow-hidden flex flex-col animate-modal-drop-in"
        onClick={(e) => {
          e.stopPropagation();
          if (openDropdown) setOpenDropdown(null);
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-5 z-20 w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] text-[#586380] dark:text-[#D9DDE8] flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-5 h-5" strokeWidth={2.2} />
        </button>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto modal-soft-scrollbar px-8 sm:px-9 pt-8 pb-8">
          <h2 className="text-[26px] sm:text-[28px] font-extrabold text-[#282E3E] dark:text-white tracking-tight leading-tight">
            Tùy chọn trò chơi
          </h2>

          <div className="mt-7 space-y-7">
            {/* Row 1: Hidden cards (Memory Mode) */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[16px] font-semibold text-[#282E3E] dark:text-white">
                  Ẩn thẻ (Chế độ Ghi nhớ)
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(draft.hiddenCards)}
                onClick={() => setDraft((prev) => ({ ...prev, hiddenCards: !prev.hiddenCards }))}
                className={`relative w-[34px] h-[16px] rounded-full transition-colors inline-flex items-center shrink-0 cursor-pointer focus:outline-none ${
                  draft.hiddenCards ? 'bg-[#C8CEFF] dark:bg-[#3A466B]' : 'bg-[#D9DDE8] dark:bg-[#2E3856]'
                }`}
              >
                <span
                  className={`pointer-events-none w-[22px] h-[22px] rounded-full transition-all duration-200 ${
                    draft.hiddenCards
                      ? 'translate-x-[15px] bg-[#4255FF] shadow-[0_2px_6px_rgba(66,85,255,0.45)]'
                      : '-translate-x-[3px] bg-white border border-[#C8CEDE] shadow-[0_1px_4px_rgba(40,46,62,0.18)]'
                  }`}
                />
              </button>
            </div>

            {/* Row 2: Number of winners */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[16px] font-semibold text-[#282E3E] dark:text-white">
                  Số người chiến thắng
                </p>
                <p className="mt-1 text-[14.5px] font-normal text-[#586380] dark:text-[#9AA3BE]">
                  Số lượng người chiến thắng trước khi kết thúc trò chơi
                </p>
              </div>
              <MatchOptionPillDropdown
                id="numberOfWinners"
                value={draft.numberOfWinners}
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                options={[
                  { value: 1, label: '1' },
                  { value: 2, label: '2' },
                  { value: 3, label: '3' },
                ]}
                onChange={(val) => setDraft((prev) => ({ ...prev, numberOfWinners: Number(val) }))}
              />
            </div>

            {/* Row 3: Mascot theme */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[16px] font-semibold text-[#282E3E] dark:text-white">
                  Chủ đề linh vật
                </p>
                <p className="mt-1 text-[14.5px] font-normal text-[#586380] dark:text-[#9AA3BE]">
                  Khi bắt đầu trò chơi, chọn chủ đề biểu tượng cho người chơi
                </p>
              </div>
              <MatchOptionPillDropdown
                id="mascotTheme"
                value={draft.mascotTheme}
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                options={[
                  { value: 'ANIMALS', label: 'Động vật' },
                  { value: 'SPACE', label: 'Không gian' },
                  { value: 'NATURE', label: 'Thiên nhiên' },
                ]}
                onChange={(val) => setDraft((prev) => ({ ...prev, mascotTheme: val }))}
              />
            </div>

            {/* Row 4: Number of rounds (1, 3, 5) */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[16px] font-semibold text-[#282E3E] dark:text-white">
                  Số vòng chơi
                </p>
              </div>
              <MatchOptionPillDropdown
                id="numberOfRounds"
                value={draft.numberOfRounds}
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                alignUp
                options={[
                  { value: 1, label: '1' },
                  { value: 3, label: '3' },
                  { value: 5, label: '5' },
                ]}
                onChange={(val) => setDraft((prev) => ({ ...prev, numberOfRounds: Number(val) }))}
              />
            </div>

            {/* Row 5: Player audio */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[16px] font-semibold text-[#282E3E] dark:text-white">
                  Âm thanh người chơi
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(draft.playerAudio)}
                onClick={() => setDraft((prev) => ({ ...prev, playerAudio: !prev.playerAudio }))}
                className={`relative w-[34px] h-[16px] rounded-full transition-colors inline-flex items-center shrink-0 cursor-pointer focus:outline-none ${
                  draft.playerAudio ? 'bg-[#C8CEFF] dark:bg-[#3A466B]' : 'bg-[#D9DDE8] dark:bg-[#2E3856]'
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

            {/* Row 6: Audio Volume */}
            <div className="flex items-center justify-between gap-4">
              <p className="text-[16px] font-semibold text-[#282E3E] dark:text-white">
                Âm thanh
              </p>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setVol((v) => (v > 0 ? 0 : 65))}
                  aria-label={vol > 0 ? 'Tắt âm thanh' : 'Bật âm thanh'}
                  className="text-[#586380] dark:text-[#A8B1D1] hover:text-[#282E3E] dark:hover:text-white transition cursor-pointer"
                >
                  {vol > 0 ? <Volume2 className="w-[18px] h-[18px]" /> : <VolumeX className="w-[18px] h-[18px]" />}
                </button>
                <div className="relative w-[140px] h-5 flex items-center">
                  <div className="w-full h-[9px] rounded-full bg-[#DCE1FF] dark:bg-[#2E3856] overflow-hidden">
                    <div
                      className="h-full bg-[#4255FF] rounded-full"
                      style={{ width: `${vol}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={vol}
                    onChange={(e) => setVol(Number(e.target.value))}
                    aria-label="Âm lượng"
                    className="absolute inset-0 w-full opacity-0 cursor-pointer"
                  />
                  <span
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[18px] h-[18px] rounded-full bg-white border border-[#D9DDE8] shadow-sm"
                    style={{ left: `${vol}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-7 py-3.5 border-t border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] flex items-center justify-end">
          <button
            type="button"
            onClick={() => onApply?.(draft, vol)}
            className="h-11 px-7 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14.5px] font-bold transition cursor-pointer shadow-sm"
          >
            Lưu
          </button>
        </div>
      </div>
    </div>
  );
}
