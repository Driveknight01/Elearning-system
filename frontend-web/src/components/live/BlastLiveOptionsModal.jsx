import React, { useState } from 'react';
import { Check, ChevronDown, Volume2, VolumeX, X } from 'lucide-react';

export const DEFAULT_BLAST_LIVE_OPTIONS = {
  promptSide: 'DEFINITION', // 'DEFINITION' | 'TERM'
  playerAudio: true,
  asteroidSpeed: 'NORMAL', // 'SLOW' | 'NORMAL' | 'FAST'
  numberOfAnswers: 4, // 3 | 4 | 5 | 6
  gameDurationSec: 60, // 30 | 60 | 90 | 120 | 180
};

function BlastOptionPillDropdown({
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
 * Quizlet-faithful Blast Live Game Options modal matching Classic Live's modal dimensions & typography.
 * Rows:
 * 1. Đặt câu hỏi bằng (Prompt with)
 * 2. Trả lời bằng (Answer with)
 * 3. Âm thanh người chơi (Player audio toggle)
 * 4. Âm thanh (Audio volume slider)
 * 5. Tốc độ thiên thạch (Asteroid speed)
 * 6. Số lượng đáp án (Number of answers)
 * 7. Thời lượng trò chơi (Game duration)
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

        {/* Scrollable Options Body — matching Classic Live spacing & typography */}
        <div className="relative flex-1 overflow-y-auto modal-soft-scrollbar px-8 pt-[34px] pb-8">
          <h2 className="text-[28px] font-extrabold text-[#282E3E] dark:text-white tracking-tight">
            Tùy chọn trò chơi
          </h2>

          <div className="mt-7 space-y-9">
            {/* 1. Prompt with */}
            <div className="flex items-center justify-between gap-4">
              <p className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-snug">
                Đặt câu hỏi bằng
              </p>
              <BlastOptionPillDropdown
                id="promptSide"
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                value={draft.promptSide}
                options={[
                  { value: 'DEFINITION', label: 'Định nghĩa' },
                  { value: 'TERM', label: 'Thuật ngữ' },
                ]}
                onChange={(val) => setDraft((prev) => ({ ...prev, promptSide: val }))}
              />
            </div>

            {/* 2. Answer with */}
            <div className="flex items-center justify-between gap-4">
              <p className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-snug">
                Trả lời bằng
              </p>
              <BlastOptionPillDropdown
                id="answerSide"
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                value={answerSideValue}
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

            {/* 3. Player audio */}
            <div className="flex items-center justify-between gap-4">
              <p className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-snug">
                Âm thanh người chơi
              </p>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(draft.playerAudio)}
                onClick={() =>
                  setDraft((prev) => ({ ...prev, playerAudio: !prev.playerAudio }))
                }
                className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer shrink-0 flex items-center ${
                  draft.playerAudio
                    ? 'bg-[#D8DEFF] dark:bg-[#3A467A]'
                    : 'bg-[#D9DDE8] dark:bg-[#2E3856]'
                }`}
              >
                <span
                  className={`w-[22px] h-[22px] rounded-full shadow-md transition-transform ${
                    draft.playerAudio
                      ? 'translate-x-[19px] bg-[#4255FF]'
                      : 'translate-x-0 bg-white border border-[#B0B7C8]'
                  }`}
                />
              </button>
            </div>

            {/* 4. Audio custom sleek volume slider */}
            <div className="flex items-center justify-between gap-4">
              <p className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-snug">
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

            {/* 5. Asteroid speed */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-snug">
                  Tốc độ thiên thạch
                </p>
                <p className="mt-1 text-[13.5px] font-normal text-[#454F6B] dark:text-[#B4BCD6] leading-snug">
                  Thay đổi tốc độ bay của các thiên thạch
                </p>
              </div>
              <BlastOptionPillDropdown
                id="asteroidSpeed"
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                alignUp
                value={draft.asteroidSpeed}
                options={[
                  { value: 'SLOW', label: 'Chậm' },
                  { value: 'NORMAL', label: 'Bình thường' },
                  { value: 'FAST', label: 'Nhanh' },
                ]}
                onChange={(val) => setDraft((prev) => ({ ...prev, asteroidSpeed: val }))}
              />
            </div>

            {/* 6. Number of answers */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-snug">
                  Số lượng đáp án
                </p>
                <p className="mt-1 text-[13.5px] font-normal text-[#454F6B] dark:text-[#B4BCD6] leading-snug">
                  Chọn số lượng phương án trả lời hiển thị cùng lúc
                </p>
              </div>
              <BlastOptionPillDropdown
                id="numberOfAnswers"
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                alignUp
                value={draft.numberOfAnswers}
                options={[3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, numberOfAnswers: Number(val) }))
                }
              />
            </div>

            {/* 7. Game duration */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-snug">
                  Thời lượng trò chơi
                </p>
                <p className="mt-1 text-[13.5px] font-normal text-[#454F6B] dark:text-[#B4BCD6] leading-snug">
                  Quyết định khoảng thời gian bạn có để ghi điểm
                </p>
              </div>
              <BlastOptionPillDropdown
                id="gameDurationSec"
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                alignUp
                value={draft.gameDurationSec}
                options={[
                  { value: 30, label: '30s' },
                  { value: 60, label: '60s' },
                  { value: 90, label: '90s' },
                  { value: 120, label: '120s' },
                  { value: 180, label: '180s' },
                ]}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, gameDurationSec: Number(val) }))
                }
              />
            </div>
          </div>
        </div>

        {/* Sticky Bottom Footer with soft top fade */}
        <div className="relative px-8 py-3.5 bg-white dark:bg-[#202140] flex items-center justify-end shrink-0 before:content-[''] before:pointer-events-none before:absolute before:-top-7 before:inset-x-0 before:h-7 before:bg-gradient-to-t before:from-white before:to-transparent dark:before:from-[#202140]">
          <button
            type="button"
            onClick={() => onApply?.(draft, vol)}
            className="h-[42px] px-7 rounded-full bg-[#4255FF] hover:bg-[#3142E6] text-white text-[15px] font-bold transition cursor-pointer"
          >
            Lưu
          </button>
        </div>
      </div>
    </div>
  );
}
