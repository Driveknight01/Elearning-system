import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';

function ToggleSwitch({ checked, disabled = false, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      disabled={disabled}
      aria-checked={checked}
      onClick={onChange}
      className={`relative w-[34px] h-[16px] rounded-full transition-colors inline-flex items-center shrink-0 focus:outline-none ${
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
      } ${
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

export default function WriteOptionsModal({
  open,
  onClose,
  initialSettings,
  hasStarredCards = false,
  onSave,
  onRestartWrite,
  modeLabel = 'Viết',
}) {
  const normalizeInit = (s) => ({
    studyStarred: Boolean(s?.studyStarred),
    // promptSide === 'DEFINITION' means question shows Definition -> user answers with Term
    answerWith: s?.promptSide === 'DEFINITION' ? 'TERM' : 'DEFINITION',
    gradingMode: s?.gradingMode || 'moderate',
    autoTts: Boolean(s?.autoTts),
  });

  const [draft, setDraft] = useState(() => normalizeInit(initialSettings));
  const [answerMenuOpen, setAnswerMenuOpen] = useState(false);
  const [gradingOpen, setGradingOpen] = useState(false);
  const [hideForRestart, setHideForRestart] = useState(false);
  const [showRestartConfirm, setShowRestartConfirm] = useState(false);
  const [restartExiting, setRestartExiting] = useState(false);
  const answerMenuRef = useRef(null);

  useEffect(() => {
    if (open) {
      setDraft(normalizeInit(initialSettings));
      setAnswerMenuOpen(false);
      setHideForRestart(false);
      setShowRestartConfirm(false);
      setRestartExiting(false);
    }
  }, [open, initialSettings]);

  useEffect(() => {
    if (!answerMenuOpen) return undefined;
    const onOutside = (e) => {
      if (answerMenuRef.current && !answerMenuRef.current.contains(e.target)) {
        setAnswerMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [answerMenuOpen]);

  if (!open) return null;

  const baseNormalized = normalizeInit(initialSettings);
  const isDirty = JSON.stringify(draft) !== JSON.stringify(baseNormalized);

  const gradingChoices = [
    {
      key: 'relaxed',
      title: 'Linh hoạt',
      desc: 'Ý nghĩa chung của câu trả lời được chấp nhận là đúng. Từ đồng nghĩa, diễn đạt lại và lỗi gõ nhẹ cũng được chấp nhận.',
    },
    {
      key: 'moderate',
      title: 'Trung bình',
      desc: 'Yêu cầu khớp chính xác, nhưng chấp nhận lỗi chính tả nhẹ (ví dụ: dấu câu, thiếu chữ cái).',
    },
    {
      key: 'strict',
      title: 'Chặt chẽ',
      desc: 'Yêu cầu khớp chính xác tuyệt đối. Chỉ chấp nhận khác biệt rất nhỏ (viết hoa, dấu câu hoặc nội dung trong ngoặc).',
    },
  ];

  const handleSave = () => {
    onSave({
      ...initialSettings,
      studyStarred: draft.studyStarred,
      promptSide: draft.answerWith === 'TERM' ? 'DEFINITION' : 'TERM',
      gradingMode: draft.gradingMode,
      smartGrading: draft.gradingMode !== 'strict',
      autoTts: draft.autoTts,
      soundEnabled: draft.autoTts ? true : initialSettings.soundEnabled,
    });
    onClose();
  };

  const handleCancelRestart = () => {
    setRestartExiting(true);
    setTimeout(() => {
      setRestartExiting(false);
      setShowRestartConfirm(false);
      setHideForRestart(false);
    }, 220);
  };

  return (
    <>
      {!hideForRestart && (
        <div className="fixed inset-0 z-50 bg-[#0A092D]/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#202140] rounded-2xl w-full max-w-[600px] max-h-[84vh] shadow-[0_20px_60px_rgba(15,23,42,0.28)] flex flex-col overflow-hidden relative animate-modal-drop-in">
            {/* Close X button */}
            <button
              type="button"
              onClick={onClose}
              className="absolute top-5 right-5 z-10 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] transition"
              aria-label="Đóng"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-8 pt-8 pb-6">
              <h2 className="text-[26px] font-extrabold text-[#282E3E] dark:text-white mb-4">
                Tùy chọn
              </h2>

              <div className="divide-y divide-[#EDEFF4] dark:divide-[#2E3856]">
                {/* 1. Study only starred terms + 2. Answer with */}
                <div className="py-6 space-y-7">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                      Chỉ học thuật ngữ có gắn sao
                    </span>
                    <ToggleSwitch
                      checked={draft.studyStarred}
                      disabled={!hasStarredCards && !draft.studyStarred}
                      onChange={() =>
                        setDraft((p) => ({ ...p, studyStarred: !p.studyStarred }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                      Trả lời bằng
                    </span>
                    <div className="relative" ref={answerMenuRef}>
                      <button
                        type="button"
                        onClick={() => setAnswerMenuOpen((p) => !p)}
                        className="px-4 py-2 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] inline-flex items-center gap-2 text-[14px] font-bold text-[#282E3E] dark:text-white transition"
                      >
                        <span>
                          {draft.answerWith === 'TERM' ? 'Thuật ngữ' : 'Định nghĩa'}
                        </span>
                        <ChevronDown className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1]" />
                      </button>

                      {answerMenuOpen && (
                        <div className="absolute right-0 mt-2 w-40 rounded-xl bg-white dark:bg-[#1B1D3B] border border-[#EDEFF4] dark:border-[#2E3856] shadow-lg py-1.5 z-20">
                          <button
                            type="button"
                            onClick={() => {
                              setDraft((p) => ({ ...p, answerWith: 'TERM' }));
                              setAnswerMenuOpen(false);
                            }}
                            className={`w-full px-4 py-2 text-left text-[14px] font-semibold transition ${
                              draft.answerWith === 'TERM'
                                ? 'text-[#4255FF] bg-[#F6F7FB] dark:bg-[#272A54]'
                                : 'text-[#282E3E] dark:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#272A54]'
                            }`}
                          >
                            Thuật ngữ
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDraft((p) => ({ ...p, answerWith: 'DEFINITION' }));
                              setAnswerMenuOpen(false);
                            }}
                            className={`w-full px-4 py-2 text-left text-[14px] font-semibold transition ${
                              draft.answerWith === 'DEFINITION'
                                ? 'text-[#4255FF] bg-[#F6F7FB] dark:bg-[#272A54]'
                                : 'text-[#282E3E] dark:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#272A54]'
                            }`}
                          >
                            Định nghĩa
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. Grading options */}
                <div className="py-7">
                  <button
                    type="button"
                    onClick={() => setGradingOpen((p) => !p)}
                    className="w-full flex items-center justify-between gap-4 text-left"
                  >
                    <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                      Tùy chọn chấm điểm
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF]">
                      <span>{gradingOpen ? 'Ẩn' : 'Xem'}</span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          gradingOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </span>
                  </button>

                  {gradingOpen && (
                    <div className="mt-6 space-y-6">
                      {gradingChoices.map((opt) => {
                        const selected = draft.gradingMode === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setDraft((p) => ({ ...p, gradingMode: opt.key }))}
                            className="w-full flex items-start justify-between gap-4 text-left"
                          >
                            <div className="space-y-1">
                              <p className="text-[14px] font-bold text-[#282E3E] dark:text-white">
                                {opt.title}
                              </p>
                              <p className="text-[13px] leading-relaxed text-[#586380] dark:text-[#A8B1D1]">
                                {opt.desc}
                              </p>
                            </div>
                            <span
                              className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                                selected
                                  ? 'border-[#282E3E] dark:border-white'
                                  : 'border-[#586380] dark:border-[#A8B1D1]'
                              }`}
                            >
                              {selected && (
                                <span className="w-2.5 h-2.5 rounded-full bg-[#282E3E] dark:bg-white" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 4. Text to speech */}
                <div className="py-7 flex items-center justify-between gap-4">
                  <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                    Tự động đọc văn bản
                  </span>
                  <ToggleSwitch
                    checked={draft.autoTts}
                    onChange={() => setDraft((p) => ({ ...p, autoTts: !p.autoTts }))}
                  />
                </div>

                {/* 5. Privacy Policy */}
                <div className="pt-7 pb-2">
                  <a
                    href="#privacy-policy"
                    onClick={(e) => e.preventDefault()}
                    className="text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:underline"
                  >
                    Chính sách bảo mật
                  </a>
                </div>
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="border-t border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] px-8 py-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setHideForRestart(true);
                  setShowRestartConfirm(true);
                }}
                className="text-[14px] font-bold text-rose-600 dark:text-rose-400 hover:underline"
              >
                Khởi động lại {modeLabel}
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] text-[14px] font-bold text-[#282E3E] dark:text-[#A8B1D1] transition"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={!isDirty}
                  onClick={handleSave}
                  className={`px-6 py-2.5 rounded-full text-[14px] font-bold transition ${
                    isDirty
                      ? 'bg-[#4255FF] hover:bg-[#3445E0] text-white'
                      : 'bg-[#F6F7FB] dark:bg-[#131432] text-[#939BB4] cursor-not-allowed'
                  }`}
                >
                  Lưu
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Restart Write Confirmation Modal */}
      {showRestartConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-start justify-center pt-16 sm:pt-24 p-4">
          <div
            className={`bg-white dark:bg-[#202140] rounded-2xl max-w-[640px] w-full p-7 sm:p-8 shadow-[0_20px_60px_rgba(15,23,42,0.28)] relative transition-all duration-200 ease-in ${
              restartExiting ? '-translate-y-8 opacity-0' : 'animate-modal-drop-in'
            }`}
          >
            <button
              type="button"
              onClick={handleCancelRestart}
              className="absolute top-5 right-5 w-9 h-9 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] transition"
              aria-label="Đóng"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-[24px] sm:text-[26px] font-extrabold text-[#282E3E] dark:text-white pr-8">
              Khởi động lại chế độ {modeLabel}?
            </h3>

            <p className="mt-3.5 text-[15px] leading-[1.6] text-[#282E3E]/85 dark:text-[#A8B1D1]">
              Toàn bộ tiến độ hiện tại trong chế độ {modeLabel} sẽ được đặt lại từ đầu để bạn luyện lại tất cả các thuật ngữ.
            </p>

            <div className="mt-8 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleCancelRestart}
                className="px-5 py-2.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] text-[14px] font-bold text-[#282E3E] dark:text-[#D9DDE8] transition"
              >
                Không, học tiếp
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowRestartConfirm(false);
                  setHideForRestart(false);
                  onClose();
                  onRestartWrite();
                }}
                className="px-6 py-2.5 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[14px] font-bold transition shadow-sm"
              >
                Có, khởi động lại
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
